# Floppy Penguin: design

## Intent
A cute 2D browser game. You are a penguin on its belly, unable to walk. You charge and hop, then slide on ice, to climb an Antarctic mountain. Single-player and 2-4 player co-op. Anyone can open the link and play: no email, no account.

## Goals
- Movement that feels floppy and satisfying: squash-and-stretch, real slide momentum.
- Polished, full mountain: no empty stretches. Every screen has props, life and particles.
- Phone and desktop both work in v1.
- Public on GitHub Pages; co-op rooms on Cloudflare.

## Non-goals / anti-goals
- No accounts, email, global leaderboard, ads, or analytics.
- No generic "AI pastel gradient" look. No glow, no gradient text, no emoji UI.
- Not an endless/procedural game.

## Design system: Mochi (+ paper-cut backdrop)
- Neutrals: snow `#F2F6FC`, ice `#DCEBFA`, ink `#34426B`. Accents: pink `#FFB5C8`, butter `#FFE8A3`, periwinkle penguin `#8FA3D6`.
- Thick soft 2-3px ink outlines on all gameplay objects so platforms read clearly. Backdrop layers (mountains, aurora) have no outline, flat paper-cut tones `#C3CFEE`, `#A9B8E6`, `#DDE6F7`.
- Type: Baloo 2 (headings, HUD), Nunito (body). Sentence case. Short specific copy.
- Motion: squash-and-stretch on the penguin, one easing curve, no looping decoration except ambient snow/aurora.

## Modes
- **Normal**: checkpoints at each zone start, wider gaps, aim-preview dotted arc. Reward: 2 hats (bobble beanie, tiny crown).
- **Hardcore**: same mountain, tighter gaps, lower-friction ice, no checkpoints, no aim arc. Reward: both hats + 3 skins (mint, lilac, golden belly).
- Co-op completion counts as completion.

## Movement
- Hold to charge, aim, release to hop. Landing on ice becomes a slide (Matter.js friction). A second press in the air is a smaller double jump.
- Desktop: mouse drag or hold-and-aim with keys. Phone: drag back from the penguin (slingshot), release to jump, tap anywhere in the air for double jump.

## Mountain (handcrafted, ~10 min Normal, 15+ Hardcore)
Six zones: snowy foothills, frozen shore, ice caves, wind ridge, crystal cliffs, summit. Each zone has its own palette shift, hazards (slippery slopes, breaking ice, wind gusts) and background life (seals, puffins, aurora, ice crystals). Levels are tile data in code, hand-tuned.

## Co-op
- 2-4 players, room code (4 letters), Cloudflare Worker + Durable Object per room.
- Settings: mode (Normal/Hardcore) and Funny Mode Ropy (on/off).
- Ropy off: players pass through each other, per-player checkpoints. Ropy on: players tied in a chain by a physics rope, shared checkpoints.
- Host-authoritative: the room host's browser runs physics; others send inputs. The Durable Object relays messages and holds room state.

## Identity and saves
Username chosen on first visit, editable in settings. Stored in localStorage with unlocks and best times. No uniqueness check.

## Sound
All synthesized with Web Audio: charge squish, landing thump, slide hiss, checkpoint chime, summit fanfare, pentatonic loop. Starts after first input. Mute in settings.

## Art
All code-drawn vector (SVG/canvas), no external packs or raster files.

## Approaches considered
1. **Phaser 3 + Matter.js + TypeScript + Vite** (chosen). Physics, input, scaling built in; static build for Pages.
2. Hand-written canvas + custom physics. More control, much slower, rope and slide tuning costly.
3. Godot web export. Strong tooling, but heavy download, awkward Pages and phone performance.

Multiplayer: Cloudflare Durable Objects (chosen) over peer-to-peer WebRTC (NAT failures, rope desync).

## Constraints
- GitHub Pages is static; repo `itzalexzprime/floppy-penguin`, URL `https://itzalexzprime.github.io/floppy-penguin/`.
- Cloudflare deploy needs the user to run `npx wrangler login`; build and test locally with `wrangler dev` first.

## Builder's calls (not yet confirmed by user)
- Logical game height fixed, scaled to fit, landscape and portrait both supported.
- Fixed 60 Hz physics step; snapshots from host at 20 Hz with client interpolation.
- Hosting: Pages for client, Worker for rooms, single repo with `client/` and `worker/`.
- Tests: Vitest for pure logic (level data validity, unlock rules, room protocol); manual play checks for feel.
