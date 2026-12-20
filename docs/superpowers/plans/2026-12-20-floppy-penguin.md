# Floppy Penguin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship Floppy Penguin: a 2D belly-sliding mountain climber with single-player, 2-4 player co-op (optional rope), Normal and Hardcore modes, playable on desktop and phone.

**Architecture:** Phaser 3 client (Matter.js physics) built by Vite to static files for GitHub Pages. Pure game logic (jump math, level data, unlock rules, net protocol) lives in small modules with Vitest tests; scenes only wire them together. Co-op rooms run on a Cloudflare Worker with one Durable Object per room code; the first player in the room is host and runs physics, others send inputs, the Durable Object relays.

**Tech Stack:** TypeScript, Vite, Phaser 3 (Matter), Vitest, Cloudflare Workers + Durable Objects (wrangler), GitHub Actions for Pages deploy.

**Spec:** `docs/superpowers/specs/2026-12-20-floppy-penguin-design.md`

## Global Constraints

- Repo `itzalexzprime/floppy-penguin`; Pages URL `https://itzalexzprime.github.io/floppy-penguin/` (Vite `base: '/floppy-penguin/'`).
- No accounts or email; username + unlocks + best times only in `localStorage` (key prefix `fp1:`). Username editable in settings, no uniqueness check.
- Modes: Normal (checkpoints at each zone start, aim-preview arc, wider gaps) and Hardcore (no checkpoints, no arc, tighter gaps, lower ice friction).
- Rewards: Normal = hats `beanie`, `crown`. Hardcore = both hats + skins `mint`, `lilac`, `golden`. Co-op completion counts.
- Co-op: 2-4 players, 4-letter room code, settings = mode + Ropy (on/off). Ropy off: ghost pass-through, per-player checkpoints. Ropy on: chain rope, shared checkpoints.
- Mountain: 6 zones (foothills, shore, ice caves, wind ridge, crystal cliffs, summit); ~10 min Normal, 15+ Hardcore; no empty stretches.
- Mochi design system: snow `#F2F6FC`, ice `#DCEBFA`, ink `#34426B`, pink `#FFB5C8`, butter `#FFE8A3`, penguin `#8FA3D6`; backdrop `#C3CFEE` `#A9B8E6` `#DDE6F7`; 2-3px ink outlines on gameplay objects; Baloo 2 + Nunito; sentence case; no emoji, glow, gradient text.
- All art code-drawn (no raster/audio files). Sound via Web Audio; starts after first input; mute toggle in settings.
- Phone support in v1: portrait and landscape, slingshot drag aim, tap in air = double jump.
- Fixed 60 Hz physics; host snapshots 20 Hz with client interpolation.

## Review Focus

- Username input: empty, whitespace-only, 40+ chars, or HTML like `<img onerror>`: trimmed, capped at 16 chars, rendered as text only, empty rejected with inline message.
- Corrupt or missing `localStorage` JSON (older version, hand-edited): game loads with defaults instead of crashing.
- Tab hidden or phone locked mid-charge/mid-jump: charge cancels, no stuck input, no huge physics step on return (clamp dt to 50 ms).
- Co-op: host disconnects, player joins a full or unknown room, duplicate room code: clear message, remaining players get "host left" and return to menu; no hang.
- Window resize or device rotation mid-run: world scales without teleporting the penguin or breaking touch aim origin.

---

### Task 1: Scaffold, tokens, deploy pipeline

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `src/theme.ts`, `.github/workflows/pages.yml`, `.gitignore`
- Test: `src/theme.test.ts`

**Interfaces:**
- Produces: `theme.ts` exports `COLORS` (snow, ice, ink, pink, butter, penguin, backdrop1-3 as `number` hex), `FONT_DISPLAY = 'Baloo 2'`, `FONT_BODY = 'Nunito'`; `main.ts` boots a Phaser game with a placeholder `BootScene`.

- [ ] **Step 1:** Write `theme.test.ts` asserting `COLORS.ink === 0x34426b`, `COLORS.pink === 0xffb5c8`, and every value is a number.
- [ ] **Step 2:** Run `npx vitest run src/theme.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3:** `npm init`, install `phaser`, `vite`, `typescript`, `vitest`; implement `theme.ts`; `vite.config.ts` with `base: '/floppy-penguin/'`; `main.ts` creates `Phaser.Game` with Matter physics, `Scale.FIT`, `autoCenter`, `height: 720`. Load fonts via `index.html` Google Fonts link.
- [ ] **Step 4:** Run `npx vitest run` then `npm run build`. Expected: PASS and `dist/` produced.
- [ ] **Step 5:** `pages.yml` builds on push to `main` and deploys `dist` with `actions/deploy-pages`. Commit `chore: scaffold phaser vite project`.

### Task 2: Save store and unlock rules

**Files:**
- Create: `src/save/store.ts`, `src/save/unlocks.ts`, `src/save/username.ts`
- Test: `src/save/store.test.ts`, `src/save/unlocks.test.ts`, `src/save/username.test.ts`

**Interfaces:**
- Produces:
  - `type SaveData = { v: 1; username: string; muted: boolean; hats: HatId[]; skins: SkinId[]; equipped: { hat: HatId | null; skin: SkinId }; best: Record<Mode, number | null> }`
  - `loadSave(storage: Pick<Storage,'getItem'|'setItem'>): SaveData`, `writeSave(storage, data): void`
  - `sanitizeUsername(raw: string): string | null` (trim, collapse spaces, cap 16, null if empty)
  - `applyCompletion(save: SaveData, mode: Mode, timeMs: number): SaveData` (immutable; Normal grants both hats, Hardcore grants hats + 3 skins, updates `best` if faster)
  - `type Mode = 'normal' | 'hardcore'`; `HatId = 'beanie' | 'crown'`; `SkinId = 'classic' | 'mint' | 'lilac' | 'golden'`

- [ ] **Step 1:** Tests: `loadSave` returns defaults for null, invalid JSON, and `{v:99}`; `sanitizeUsername('  ')` is null, `sanitizeUsername('a'.repeat(40))` has length 16, `<img onerror=x>` is kept as literal text; `applyCompletion` normal grants `['beanie','crown']` and no skins; hardcore grants all; faster time replaces best, slower does not; input object not mutated.
- [ ] **Step 2:** Run `npx vitest run src/save`. Expected: FAIL.
- [ ] **Step 3:** Implement the three modules (pure; storage injected).
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: save store, username rules, unlocks`.

### Task 3: Jump and slide math

**Files:**
- Create: `src/game/physics-params.ts`
- Test: `src/game/physics-params.test.ts`

**Interfaces:**
- Produces:
  - `chargeToVelocity(chargeMs: number, aim: { x: number; y: number }): { vx: number; vy: number }` (charge clamped 0..900 ms, min 25% power, aim normalized, upward bias)
  - `doubleJumpVelocity(aim): { vx: number; vy: number }` (60% of full power)
  - `iceFriction(mode: Mode): number` (hardcore lower than normal)
  - `clampDt(ms: number): number` (max 50)
  - `aimArc(start, v, steps): Point[]` (arc preview, used in Normal only)

- [ ] **Step 1:** Tests: charge 0 gives 25% power; charge 5000 equals charge 900; aim `(0,0)` returns a safe default straight up; `iceFriction('hardcore') < iceFriction('normal')`; `clampDt(500) === 50`; `doubleJumpVelocity` magnitude is 0.6 of full.
- [ ] **Step 2:** Run, expect FAIL. **Step 3:** Implement. **Step 4:** Run, expect PASS.
- [ ] **Step 5:** Commit `feat: jump and slide math`.

### Task 4: Level data and reachability validator

**Files:**
- Create: `src/game/level/types.ts`, `src/game/level/zones.ts`, `src/game/level/validate.ts`
- Test: `src/game/level/validate.test.ts`

**Interfaces:**
- Consumes: `chargeToVelocity`, `doubleJumpVelocity`, `iceFriction` (Task 3).
- Produces:
  - `type Platform = { x: number; y: number; w: number; h: number; kind: 'snow'|'ice'|'crumble'|'slope'; angle?: number }`
  - `type Zone = { id: ZoneId; palette: ...; platforms: Platform[]; props: Prop[]; checkpoint: Point; hazards: Hazard[] }`
  - `getLevel(mode: Mode): Zone[]` (Hardcore: same layout, gaps scaled up ~15%, `checkpoint` ignored by game)
  - `validateLevel(zones: Zone[], mode: Mode): string[]` (empty array = valid; reports each platform pair not reachable with one jump plus one double jump, and any vertical stretch longer than 600px with fewer than 3 props)

- [ ] **Step 1:** Tests: `validateLevel(getLevel('normal'),'normal')` equals `[]`; same for hardcore; a handcrafted level with a 2000px gap returns a non-empty error list; a zone with a tall empty stretch reports a prop-density error.
- [ ] **Step 2:** Run, expect FAIL. **Step 3:** Hand-author 6 zones in `zones.ts` (about 12-20 platforms each, climbing ~1800px each, varied platform kinds, props: crystals, drifts, seals, puffins, signposts). Implement reachability by simulating the arc from `chargeToVelocity` at max power. **Step 4:** Run, fix level data until PASS.
- [ ] **Step 5:** Commit `feat: six-zone mountain data with reachability validation`.

### Task 5: Penguin and single-player game scene

**Files:**
- Create: `src/game/penguin.ts`, `src/game/input.ts`, `src/scenes/GameScene.ts`
- Test: `src/game/input.test.ts`

**Interfaces:**
- Consumes: Task 3 math, Task 4 `getLevel`.
- Produces:
  - `class ChargeInput` with `begin(point: Point, now: number)`, `update(point: Point)`, `release(now: number): { chargeMs: number; aim: Point } | null`, `cancel()`; works for mouse drag, touch slingshot (aim = origin minus current point) and keyboard (hold Space, A/D steer aim).
  - `class Penguin` wrapping a Matter body: `jump(v)`, `doubleJump(v)`, `grounded: boolean`, `airJumpUsed: boolean`, squash-and-stretch scale from vertical velocity.
  - `GameScene` builds platforms from `getLevel(mode)`, follows the penguin with the camera, draws aim arc in Normal.

- [ ] **Step 1:** Tests for `ChargeInput`: release without begin is null; `cancel()` then `release()` is null; slingshot aim is the reversed drag vector; `chargeMs` is `now - beginTime`.
- [ ] **Step 2:** Run, expect FAIL. **Step 3:** Implement input and penguin; scene wiring with Matter, platforms as static bodies with per-kind friction, crumble platforms fall 400 ms after touch. Handle `visibilitychange` by calling `cancel()` and use `clampDt`. **Step 4:** Run tests, then `npm run dev` and play the first zone: hop, slide, double jump, camera follow.
- [ ] **Step 5:** Commit `feat: playable penguin with charge-jump and slide`.

### Task 6: Checkpoints, modes, summit

**Files:**
- Create: `src/game/run-state.ts`
- Modify: `src/scenes/GameScene.ts`
- Test: `src/game/run-state.test.ts`

**Interfaces:**
- Produces: `class RunState(mode: Mode, zones: Zone[])` with `reachZone(i)`, `respawnPoint(): Point` (Normal: last reached zone checkpoint; Hardcore: level start), `onSummit(nowMs): { timeMs: number }`, `fell(): void`.

- [ ] **Step 1:** Tests: normal respawn is the latest reached checkpoint; hardcore always returns the start; `onSummit` returns elapsed time; reaching an earlier zone never lowers progress.
- [ ] **Step 2-4:** Fail, implement, pass. Wire into the scene: fall below the camera by 900px triggers `fell()` and respawn; summit shows a win panel and calls `applyCompletion`.
- [ ] **Step 5:** Commit `feat: checkpoints, hardcore rules, summit win`.

### Task 7: Art and polish pass

**Files:**
- Create: `src/art/penguin-art.ts`, `src/art/hats.ts`, `src/art/props.ts`, `src/art/backdrop.ts`, `src/art/particles.ts`
- Test: `src/art/art.test.ts`

**Interfaces:**
- Produces: `drawPenguin(g: Phaser.GameObjects.Graphics, skin: SkinId, hat: HatId | null, squash: number)`; `drawProp(g, kind: PropKind, x, y)`; `createBackdrop(scene, zoneId)` (3 parallax paper-cut layers + aurora in upper zones); `snowParticles(scene)`, `slideSpray(scene, penguin)`.

- [ ] **Step 1:** Test that every `SkinId`, `HatId` and `PropKind` used by `zones.ts` has a draw function (iterate and assert none missing).
- [ ] **Step 2-4:** Fail, implement all vector art with 2-3px ink outlines per the design system, pass.
- [ ] **Step 5:** Manual check: play each zone; no screen-height stretch without props, backdrop motion, or particles. Commit `feat: mochi vector art, backdrop, particles`.

### Task 8: Synthesized audio

**Files:**
- Create: `src/audio/synth.ts`
- Test: `src/audio/synth.test.ts`

**Interfaces:**
- Produces: `class Sfx(ctx: AudioContext, getMuted: () => boolean)` with `charge(power: number)`, `land()`, `slide(speed: number)`, `checkpoint()`, `summit()`, `startMusic()`, `stopMusic()`; `pentatonicLoop(bars: number): number[]` (pure note list).

- [ ] **Step 1:** Tests: `pentatonicLoop(4)` only contains notes from the C major pentatonic set; `Sfx` calls create no oscillators while muted (mock `AudioContext`).
- [ ] **Step 2-4:** Fail, implement, pass. Create the `AudioContext` lazily on first pointer or key event.
- [ ] **Step 5:** Commit `feat: web-audio sfx and music`.

### Task 9: Menu, settings, wardrobe, first-run username

**Files:**
- Create: `src/scenes/MenuScene.ts`, `src/scenes/SettingsScene.ts`, `src/scenes/WardrobeScene.ts`, `src/ui/text-input.ts`

**Interfaces:**
- Consumes: Task 2 save and username functions, Task 7 `drawPenguin`.
- Produces: scene flow Boot, (first run: username prompt), Menu with Play Normal, Play Hardcore, Co-op (disabled until Task 12), Wardrobe, Settings. Locked items show requirement text ("Finish Normal to unlock").

- [ ] **Step 1:** Manual test script in the plan's PR notes: fresh storage shows username prompt; empty submit shows "Enter a name"; valid name reaches menu; settings rename persists after reload; mute persists.
- [ ] **Step 2:** Implement `text-input.ts` as a DOM input overlay (so phone keyboards work), always set via `textContent`/`value`, never innerHTML.
- [ ] **Step 3:** Implement scenes with Mochi styling; wardrobe equips only unlocked items.
- [ ] **Step 4:** Run the manual script on desktop. Commit `feat: menu, settings, wardrobe, username onboarding`.

### Task 10: Phone support

**Files:**
- Modify: `src/main.ts`, `src/scenes/GameScene.ts`, `index.html`
- Create: `src/ui/touch-hud.ts`
- Test: `src/ui/touch-hud.test.ts`

**Interfaces:**
- Produces: `layoutHud(viewW: number, viewH: number): { pauseBtn: Rect; muteBtn: Rect; safeInset: number }`; viewport meta with `viewport-fit=cover`, `touch-action: none`, no page scroll or pinch-zoom.

- [ ] **Step 1:** Tests: `layoutHud(390, 844)` and `layoutHud(844, 390)` keep both buttons fully inside the view and at least 44px square.
- [ ] **Step 2-4:** Fail, implement, pass. Handle `Scale.RESIZE` with fixed world height 720 so rotation keeps the penguin in view; slingshot origin is the penguin's screen position recomputed each frame.
- [ ] **Step 5:** Manual: Chrome devtools mobile emulation both orientations, rotate mid-run. Commit `feat: touch controls and responsive layout`.

### Task 11: Net protocol and Cloudflare room

**Files:**
- Create: `src/net/protocol.ts`, `worker/src/index.ts`, `worker/src/room.ts`, `worker/wrangler.toml`, `worker/package.json`
- Test: `src/net/protocol.test.ts`, `worker/src/room.test.ts`

**Interfaces:**
- Produces:
  - `type ClientMsg = { t:'join'; name: string } | { t:'input'; seq: number; ... } | { t:'settings'; mode: Mode; ropy: boolean } | { t:'start' }`
  - `type ServerMsg = { t:'welcome'; id: string; host: boolean; players: PlayerInfo[] } | { t:'players'; players: PlayerInfo[] } | { t:'relay'; from: string; data: unknown } | { t:'host-left' } | { t:'error'; code: 'full'|'not-found'|'bad-msg' }`
  - `parseClientMsg(raw: string): ClientMsg | null` (rejects oversize >2 KB, invalid JSON, unknown `t`, names that sanitize to null)
  - `makeRoomCode(rand: () => number): string` (4 letters A-Z excluding I and O)
  - Worker routes: `GET /room/new` returns `{ code }`; `GET /room/:code` upgrades to WebSocket, 404 if unknown code; room accepts max 4, first is host; host leaving broadcasts `host-left` and closes.

- [ ] **Step 1:** Tests: `parseClientMsg` rejects malformed, oversize, and unknown messages; `makeRoomCode` never emits I or O and is 4 chars; room logic (extract as pure `RoomState` class) refuses a 5th player, promotes none on host leave, emits `host-left`.
- [ ] **Step 2-4:** Fail, implement, pass. Run `npx wrangler dev` in `worker/` and connect with a scripted client.
- [ ] **Step 5:** CORS: allow only `https://itzalexzprime.github.io` and `http://localhost:5173`. Commit `feat: co-op room protocol and durable object`.

### Task 12: Co-op client

**Files:**
- Create: `src/net/client.ts`, `src/net/host-sim.ts`, `src/net/interp.ts`, `src/scenes/LobbyScene.ts`
- Modify: `src/scenes/MenuScene.ts`, `src/scenes/GameScene.ts`
- Test: `src/net/interp.test.ts`

**Interfaces:**
- Produces: `class Interpolator` with `push(t: number, state: PlayerSnapshot)`, `sample(t: number): PlayerSnapshot` (renders 100 ms behind, holds last state if no newer, never extrapolates); `NetClient.connect(code, name)`, `.send(msg)`, `.onMessage(cb)`, auto-reports `host-left` and socket close as one `disconnected` event; `LobbyScene` shows code, players, host-only mode and Ropy toggles, Start.

- [ ] **Step 1:** Tests for `Interpolator`: midpoint sample is the lerp; sample before first snapshot returns first; stale data holds last (no extrapolation).
- [ ] **Step 2-4:** Fail, implement, pass. Host runs Matter for all penguins from received inputs, sends snapshots at 20 Hz. Non-hosts render via `Interpolator`. Ropy off: players have no body collision with each other and own `RunState`.
- [ ] **Step 5:** Manual: two browser tabs against `wrangler dev`, join by code, play a zone. Unknown code and full room show a message. Commit `feat: co-op lobby and host-authoritative play`.

### Task 13: Funny Mode Ropy

**Files:**
- Create: `src/game/rope.ts`
- Modify: `src/net/host-sim.ts`
- Test: `src/game/rope.test.ts`

**Interfaces:**
- Produces: `ropePairs(playerIds: string[]): [string, string][]` (chain order by join order, n-1 links); `RopeConfig = { segments: 8; maxStretch: number }`; shared `RunState` when Ropy on (any fall respawns everyone at latest shared checkpoint).

- [ ] **Step 1:** Tests: `ropePairs(['a','b','c'])` equals `[['a','b'],['b','c']]`; empty and single player return `[]`; removing a middle player re-chains remaining neighbors.
- [ ] **Step 2-4:** Fail, implement with Matter distance constraints between segment bodies, pass. Draw rope as ink-outlined butter segments.
- [ ] **Step 5:** Manual: three tabs, Ropy on, one falls, all respawn; one disconnects, rope re-chains. Commit `feat: funny mode ropy`.

### Task 14: Publish

**Files:**
- Modify: `package.json` (scripts), create `README.md`

- [ ] **Step 1:** Run `npm test`, `npm run build`, `npx tsc --noEmit`. Expected: all green.
- [ ] **Step 2:** Ask the user to confirm publishing. Then `git init`, commit, `gh repo create itzalexzprime/floppy-penguin --public --source . --push`, enable Pages with source GitHub Actions (`gh api -X POST repos/itzalexzprime/floppy-penguin/pages -f build_type=workflow`).
- [ ] **Step 3:** Tell the user to run `npx wrangler login` in `worker/`, then run `npx wrangler deploy`, put the resulting Worker URL in `src/net/config.ts`, push again.
- [ ] **Step 4:** Open the live URL; verify menu, a full Normal climb start, and a co-op room across two devices. Commit `chore: publish`.
