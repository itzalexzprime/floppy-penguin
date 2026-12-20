import Phaser from 'phaser';
import { appStorage } from '../save/storage';
import { COLORS, FONT_BODY_STACK, FONT_DISPLAY_STACK, hex } from '../theme';
import type { Mode } from '../save/types';
import { applyCompletion, clearRun, loadSave, saveRun, writeSave, type RunSave } from '../save';
import { getLevel, summitPlatform } from '../game/level/zones';
import { LEVEL_WIDTH } from '../game/level/validate';
import type { Hazard, Platform, Zone } from '../game/level/types';
import { ChargeInput } from '../game/input';
import { Penguin, PENGUIN_H } from '../game/penguin';
import { computeZoom } from '../game/viewport';
import {
  aimArc, chargeToVelocity, doubleJumpVelocity, clampDt, MAX_CHARGE_MS, type Point,
} from '../game/physics-params';
import { drawPlatform } from '../art/platform-art';
import { applySurface } from '../game/level/surface';
import { drawProp } from '../art/props';
import { Backdrop } from '../art/backdrop';
import { skyAt } from '../art/sky';
import { SnowField, Spray } from '../art/particles';
import { placeHud } from '../ui/hud';
import { getSfx, unlockAudio, isMuted, setMuted } from '../audio/hub';
import { createHudButtons, orientationOf, type HudButtons } from '../ui/touch-hud';
import { RunState, zoneIndexAt } from '../game/run-state';
import { ropeCurve, ropePairs, ropePull } from '../game/rope';
import { Interpolator, type PlayerSnapshot } from '../net/interp';
import type { NetClient } from '../net/client';
import type { PlayerInfo, ServerMsg } from '../net/protocol';
import type { WinData } from './WinScene';

export type CoopConfig = { net: NetClient; selfId: string; isHost: boolean; players: PlayerInfo[]; ropy: boolean };
export type GameData = { mode?: Mode; coop?: CoopConfig; resume?: boolean };

const CRUMBLE_DELAY_MS = 400;
const CRUMBLE_FALL_MS = 4000;
const PX_PER_METER = 40;
const SNAPSHOT_MS = 50;
const AUTOSAVE_MS = 2000;
const SOLO_ID = 'me';

const r1 = (n: number) => Math.round(n * 10) / 10;

export class GameScene extends Phaser.Scene {
  private mode: Mode = 'normal';
  private coop: CoopConfig | null = null;
  private zones: Zone[] = [];
  private players = new Map<string, Penguin>();
  private penguin!: Penguin;
  private selfId = SOLO_ID;
  private charge = new ChargeInput();
  private pointerId: number | null = null;
  private keyCharging = false;
  private keys!: Record<'left' | 'right' | 'up' | 'down' | 'a' | 'd' | 'w' | 's', Phaser.Input.Keyboard.Key>;
  private aimGfx!: Phaser.GameObjects.Graphics;
  private ropeGfx!: Phaser.GameObjects.Graphics;
  private heightText!: Phaser.GameObjects.Text;
  private banner: Phaser.GameObjects.Text | null = null;
  private hazards: Hazard[] = [];
  private crumbling = new Set<number>();
  private platformGfx = new Map<number, Phaser.GameObjects.Graphics>();
  private platformIndex = new Map<number, number>();
  private platformBodies: MatterJS.BodyType[] = [];
  private runs = new Map<string, RunState>();
  private summited = new Set<string>();
  private startedAt = 0;
  private won = false;
  private backdrop!: Backdrop;
  private snow!: SnowField;
  private spray!: Spray;
  private cullables: { obj: Phaser.GameObjects.Graphics; y: number }[] = [];
  private topY = 0;
  private lastChargeTick = 0;
  private hud: HudButtons | null = null;
  private lastOrientation: 'portrait' | 'landscape' = 'landscape';
  private tip: Phaser.GameObjects.Text | null = null;
  private interps = new Map<string, Interpolator>();
  private lastSnapshotAt = 0;
  private inputSeq = 0;
  private leaving = false;
  private resume = false;
  private lastSafe: { x: number; y: number } | null = null;
  private lastAutosave = 0;

  constructor() {
    super('Game');
  }

  private get isGuest(): boolean {
    return this.coop !== null && !this.coop.isHost;
  }

  private get ropy(): boolean {
    return this.coop?.ropy === true;
  }

  init(data: GameData): void {
    this.mode = data.mode ?? 'normal';
    this.coop = data.coop ?? null;
    this.resume = data.resume === true;
    this.lastSafe = null;
    this.lastAutosave = 0;
    this.selfId = this.coop?.selfId ?? SOLO_ID;
    this.crumbling = new Set();
    this.platformGfx = new Map();
    this.platformIndex = new Map();
    this.platformBodies = [];
    this.players = new Map();
    this.runs = new Map();
    this.summited = new Set();
    this.interps = new Map();
    this.cullables = [];
    this.charge = new ChargeInput();
    this.won = false;
    this.leaving = false;
    this.banner = null;
    this.pointerId = null;
    this.keyCharging = false;
  }

  create(): void {
    this.zones = getLevel(this.mode);
    this.hazards = this.zones.flatMap((z) => z.hazards);
    this.cameras.main.setBackgroundColor(hex(this.zones[0]!.palette.sky));

    const all = this.zones.flatMap((z) => z.platforms);
    all.forEach((p, i) => this.buildPlatform(p, i));
    const top = Math.min(...all.map((p) => p.y));
    this.topY = top;
    this.backdrop = new Backdrop(this, this.zones);
    this.buildProps();
    this.snow = new SnowField(this);
    this.spray = new Spray(this);
    this.buildWalls(top);

    const saved = !this.coop && this.resume ? loadSave(appStorage).runs[this.mode] : null;
    this.spawnPlayers();
    this.startedAt = this.time.now - (saved?.elapsedMs ?? 0);
    this.setupRuns();
    this.startSolo(saved);

    this.ropeGfx = this.add.graphics().setDepth(19);
    this.aimGfx = this.add.graphics().setDepth(15);
    this.heightText = this.add.text(0, 0, '0 m', { fontFamily: FONT_DISPLAY_STACK, fontSize: '28px', color: hex(COLORS.ink) }).setDepth(50);

    const cam = this.cameras.main;
    cam.setBounds(0, top - 900, LEVEL_WIDTH, -top + 900 + 300);
    cam.startFollow(this.penguin.gfx, true, 0.12, 0.12, 0, 90);
    this.applyZoom();
    this.scale.on('resize', this.applyZoom, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.applyZoom, this));

    this.matter.world.on('collisionactive', this.onContact, this);
    this.matter.world.on('beforeupdate', this.ropeStep, this);
    this.bindInput();
    this.buildHud();
    this.bindNet();
    const onCheckpoint = () => getSfx()?.checkpoint();
    const onSummit = () => getSfx()?.summit();
    this.events.on('checkpoint', onCheckpoint);
    this.events.on('summit', onSummit);
    this.events.once('shutdown', () => {
      this.events.off('checkpoint', onCheckpoint);
      this.events.off('summit', onSummit);
    });
  }

  // ---- setup -------------------------------------------------------------

  private spawnPlayers(): void {
    const infos: Pick<PlayerInfo, 'id' | 'name' | 'skin' | 'hat'>[] = this.coop
      ? this.coop.players
      : (() => {
          const s = loadSave(appStorage);
          return [{ id: SOLO_ID, name: '', skin: s.equipped.skin, hat: s.equipped.hat }];
        })();
    infos.forEach((info, i) => {
      const x = LEVEL_WIDTH / 2 + (i - (infos.length - 1) / 2) * 70;
      const p = new Penguin(this, x, -PENGUIN_H, { skin: info.skin, hat: info.hat }, { ghost: this.isGuest, name: this.coop ? info.name : undefined });
      p.on('land', (impact: number) => {
        if (p === this.penguin) getSfx()?.land(impact);
        if (impact > 0.25) this.spray.emit(p.x, p.y + 12, Math.round(4 + impact * 8), 0, 2.2 + impact * 2);
      });
      p.on('jump', () => {
        if (p === this.penguin) getSfx()?.jump();
        this.spray.emit(p.x, p.y + 12, 6, -p.facing, 2.4);
      });
      p.on('double-jump', () => {
        if (p === this.penguin) getSfx()?.jump();
      });
      this.players.set(info.id, p);
      if (this.isGuest) this.interps.set(info.id, new Interpolator(100));
    });
    this.penguin = this.players.get(this.selfId)!;
  }

  /** Solo only: pick up a saved climb, or wipe the old save when a new climb starts. */
  private startSolo(saved: RunSave | null): void {
    if (this.coop) return;
    if (saved) {
      this.penguin.teleport(saved.x, saved.y);
      this.runs.get(SOLO_ID)?.reachZone(saved.zone);
      this.lastSafe = { x: saved.x, y: saved.y };
    } else if (!this.resume) {
      writeSave(appStorage, clearRun(loadSave(appStorage), this.mode));
    }
    const flush = () => this.saveNow();
    this.game.events.on(Phaser.Core.Events.HIDDEN, flush);
    window.addEventListener('pagehide', flush);
    this.events.once('shutdown', () => {
      flush();
      this.game.events.off(Phaser.Core.Events.HIDDEN, flush);
      window.removeEventListener('pagehide', flush);
    });
  }

  /** Saves the last spot where the penguin stood still enough to be grounded. */
  private saveNow(): void {
    const run = this.runs.get(SOLO_ID);
    if (this.coop || this.won || !this.lastSafe || !run) return;
    writeSave(appStorage, saveRun(loadSave(appStorage), this.mode, {
      x: this.lastSafe.x,
      y: this.lastSafe.y,
      zone: run.zoneReached,
      elapsedMs: Math.max(0, this.time.now - this.startedAt),
    }));
  }

  private setupRuns(): void {
    if (this.isGuest) return;
    const shared = new RunState(this.mode, this.zones, this.startedAt);
    for (const id of this.players.keys()) this.runs.set(id, this.ropy ? shared : new RunState(this.mode, this.zones, this.startedAt));
  }

  private buildHud(): void {
    this.hud = createHudButtons(
      () => this.pauseGame(),
      () => {
        setMuted(!isMuted());
        if (!isMuted()) unlockAudio();
        this.hud?.setMuted(isMuted());
      },
      isMuted(),
    );
    this.hud.place(this.scale.width, this.scale.height);
    this.events.once('shutdown', () => { this.hud?.destroy(); this.hud = null; });
    this.input.keyboard!.on('keydown-ESC', () => this.pauseGame());
    const seen = appStorage.getItem('fp1:tip') === '1';
    if (!seen) {
      const touch = this.sys.game.device.input.touch;
      const msg = touch ? 'Touch and hold where you want to go, then let go\nTap in the air for a second jump' : 'Hold the mouse (or Space) and aim, then release\nPress again in the air for a second jump';
      this.tip = this.add.text(0, 0, msg, { fontFamily: FONT_BODY_STACK, fontSize: '22px', color: hex(COLORS.ink), align: 'center', wordWrap: { width: Math.min(520, this.scale.width - 64) }, backgroundColor: '#FFFFFFDD', padding: { x: 16, y: 10 } }).setOrigin(0.5).setDepth(60);
      this.layoutHud();
    }
  }

  private pauseGame(): void {
    if (this.won || this.leaving || this.scene.isPaused() || this.scene.isActive('Pause')) return;
    this.charge.cancel();
    this.pointerId = null;
    this.keyCharging = false;
    if (this.coop) {
      this.scene.launch('Pause', { mode: this.mode, coop: true, leave: () => this.leaveRoom() });
    } else {
      this.scene.pause();
      this.scene.launch('Pause', { mode: this.mode });
    }
  }

  private applyZoom(): void {
    const cam = this.cameras.main;
    cam.setZoom(computeZoom(this.scale.width, this.scale.height));
    this.layoutHud();
  }

  private layoutHud(): void {
    if (this.heightText) placeHud(this, this.heightText, 24, 18);
    if (this.tip) placeHud(this, this.tip, this.scale.width / 2, this.scale.height * 0.24);
    if (this.banner) placeHud(this, this.banner, this.scale.width / 2, this.scale.height * 0.14);
    this.hud?.place(this.scale.width, this.scale.height);
    const o = orientationOf(this.scale.width, this.scale.height);
    if (o !== this.lastOrientation) {
      this.lastOrientation = o;
      this.charge.cancel();
      this.pointerId = null;
      this.keyCharging = false;
    }
  }

  private buildPlatform(p: Platform, index: number): void {
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const body = this.matter.add.rectangle(cx, cy, p.w, p.h, {
      isStatic: true,
      angle: p.angle ?? 0,
      restitution: 0,
      label: `plat:${p.kind}`,
    });
    applySurface(body, p.kind, this.mode);
    const g = this.add.graphics().setPosition(cx, cy).setRotation(p.angle ?? 0).setDepth(5);
    drawPlatform(g, p);
    this.platformGfx.set(body.id, g);
    this.platformIndex.set(body.id, index);
    this.platformBodies[index] = body;
  }

  private buildWalls(top: number): void {
    const h = -top + 3000;
    const cy = top / 2;
    const opts = { isStatic: true, friction: 0, frictionStatic: 0, restitution: 0.2, label: 'wall' };
    for (const x of [-30, LEVEL_WIDTH + 30]) {
      const wall = this.matter.add.rectangle(x, cy, 60, h, opts);
      wall.friction = 0;
      wall.frictionStatic = 0;
    }
  }

  private buildProps(): void {
    for (const z of this.zones) {
      for (const prop of z.props) {
        const g = this.add.graphics().setDepth(6);
        drawProp(g, prop.kind, prop.x, prop.y);
        this.cullables.push({ obj: g, y: prop.y - 40 });
      }
    }
    for (const g of this.platformGfx.values()) this.cullables.push({ obj: g, y: g.y });
  }

  // ---- physics callbacks -------------------------------------------------

  private penguinOf(body: MatterJS.BodyType): Penguin | null {
    for (const p of this.players.values()) if (p.sim === body) return p;
    return null;
  }

  private onContact(event: { pairs: Array<{ bodyA: MatterJS.BodyType; bodyB: MatterJS.BodyType; collision?: { normal: Point } }> }): void {
    const now = this.time.now;
    for (const pair of event.pairs) {
      const a = pair.bodyA.parent ?? pair.bodyA;
      const b = pair.bodyB.parent ?? pair.bodyB;
      const pa = this.penguinOf(a);
      const pb = this.penguinOf(b);
      const who = pa ?? pb;
      const other = pa ? b : pb ? a : null;
      if (!who || !other || !other.label.startsWith('plat:')) continue;
      const ny = Math.abs(pair.collision?.normal.y ?? 1);
      if (ny > 0.5 && who.y < other.position.y) {
        who.markGroundContact(now);
        if (other.label === 'plat:crumble') this.startCrumble(other, true);
      }
    }
  }

  /**
   * Crumbling never changes the body to dynamic (Phaser static bodies have infinite mass, so that
   * produces NaN positions). The platform just stops colliding, falls visually, then grows back.
   */
  private startCrumble(body: MatterJS.BodyType, announce: boolean): void {
    if (this.crumbling.has(body.id)) return;
    this.crumbling.add(body.id);
    if (announce && this.coop?.isHost) {
      this.coop.net.send({ t: 'event', name: 'crumble', data: { i: this.platformIndex.get(body.id) } });
    }
    const home = { x: body.position.x, y: body.position.y, angle: body.angle };
    const mask = body.collisionFilter.mask;
    const g = this.platformGfx.get(body.id);
    if (g) this.tweens.add({ targets: g, x: { from: home.x - 2, to: home.x + 2 }, duration: 50, yoyo: true, repeat: 3 });
    this.time.delayedCall(CRUMBLE_DELAY_MS, () => {
      body.collisionFilter.mask = 0;
      if (g) this.tweens.add({ targets: g, y: home.y + 520, alpha: 0, rotation: home.angle + 0.25, duration: 900, ease: 'Quad.easeIn' });
      this.time.delayedCall(CRUMBLE_FALL_MS, () => this.restoreCrumble(body, home, mask));
    });
  }

  /** A crumbled platform grows back so nobody is locked out of the climb. */
  private restoreCrumble(body: MatterJS.BodyType, home: { x: number; y: number; angle: number }, mask: number): void {
    body.collisionFilter.mask = mask;
    const g = this.platformGfx.get(body.id);
    if (g) {
      this.tweens.killTweensOf(g);
      g.setPosition(home.x, home.y).setRotation(home.angle).setAlpha(0);
      this.tweens.add({ targets: g, alpha: 1, duration: 300 });
    }
    this.crumbling.delete(body.id);
  }

  /** Runs every physics step on the host: a rope only pulls, never pushes. */
  private ropeStep(): void {
    if (!this.ropy || this.isGuest) return;
    for (const [aId, bId] of ropePairs([...this.players.keys()])) {
      const a = this.players.get(aId);
      const b = this.players.get(bId);
      if (!a || !b) continue;
      const pull = ropePull({ x: a.x, y: a.y }, { x: b.x, y: b.y });
      a.addVelocity(pull.a.dx, pull.a.dy);
      b.addVelocity(pull.b.dx, pull.b.dy);
    }
  }

  // ---- input -------------------------------------------------------------

  private bindInput(): void {
    const input = this.input;
    input.addPointer(1);
    input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      unlockAudio();
      if (this.pointerId !== null || this.keyCharging || this.scene.isActive('Pause')) return;
      this.pointerId = p.id;
      this.charge.begin({ x: p.x, y: p.y }, this.time.now, this.penguinScreen());
    });
    input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.id === this.pointerId) this.charge.update({ x: p.x, y: p.y });
    });
    const up = (p: Phaser.Input.Pointer) => {
      if (p.id !== this.pointerId) return;
      this.pointerId = null;
      this.fire();
    };
    input.on('pointerup', up);
    input.on('pointerupoutside', up);

    const kb = input.keyboard!;
    this.keys = kb.addKeys({ left: 'LEFT', right: 'RIGHT', up: 'UP', down: 'DOWN', a: 'A', d: 'D', w: 'W', s: 'S' }) as typeof this.keys;
    kb.on('keydown-SPACE', (e: KeyboardEvent) => {
      if (e.repeat || this.pointerId !== null || this.scene.isActive('Pause')) return;
      unlockAudio();
      this.keyCharging = true;
      this.charge.begin({ x: 0, y: 0 }, this.time.now, { x: 0, y: 0 });
    });
    kb.on('keyup-SPACE', () => {
      if (!this.keyCharging) return;
      this.keyCharging = false;
      this.fire();
    });

    const cancel = () => {
      this.charge.cancel();
      this.pointerId = null;
      this.keyCharging = false;
    };
    this.game.events.on(Phaser.Core.Events.HIDDEN, cancel);
    this.game.events.on(Phaser.Core.Events.BLUR, cancel);
    this.events.once('shutdown', () => {
      this.game.events.off(Phaser.Core.Events.HIDDEN, cancel);
      this.game.events.off(Phaser.Core.Events.BLUR, cancel);
    });
  }

  /** Where the penguin is on screen, in the same pixels as pointer positions. */
  private penguinScreen(): Point {
    const cam = this.cameras.main;
    return {
      x: (this.penguin.x - cam.scrollX - cam.width / 2) * cam.zoom + cam.width / 2,
      y: (this.penguin.y - cam.scrollY - cam.height / 2) * cam.zoom + cam.height / 2,
    };
  }

  private keyboardAim(): Point {
    const k = this.keys;
    const dx = (k.right.isDown || k.d.isDown ? 1 : 0) - (k.left.isDown || k.a.isDown ? 1 : 0);
    const dir = dx !== 0 ? dx : this.penguin.facing;
    const elev = k.up.isDown || k.w.isDown ? 80 : k.down.isDown || k.s.isDown ? 40 : 62;
    const rad = (elev * Math.PI) / 180;
    return { x: dir * Math.cos(rad), y: -Math.sin(rad) };
  }

  private resolveAim(p: Penguin, aim: Point): Point {
    if (aim.x === 0 && aim.y === 0) return { x: p.facing * 0.6, y: -0.8 };
    return aim;
  }

  private fire(): void {
    const res = this.charge.release(this.time.now);
    if (!res) return;
    if (this.tip) {
      this.tip.destroy();
      this.tip = null;
      appStorage.setItem('fp1:tip', '1');
    }
    if (this.isGuest) {
      const kind = this.penguin.grounded(this.time.now) ? 'jump' : 'double';
      this.coop!.net.send({ t: 'input', seq: ++this.inputSeq, kind, chargeMs: res.chargeMs, aim: res.aim });
      getSfx()?.jump();
      return;
    }
    this.performJump(this.penguin, res.chargeMs, res.aim);
  }

  private performJump(p: Penguin, chargeMs: number, rawAim: Point): void {
    const aim = this.resolveAim(p, rawAim);
    if (p.grounded(this.time.now)) {
      p.jump(chargeToVelocity(chargeMs, aim));
    } else if (!p.airJumpUsed) {
      p.doubleJump(doubleJumpVelocity(aim));
    }
  }

  // ---- co-op networking --------------------------------------------------

  private bindNet(): void {
    const net = this.coop?.net;
    if (!net) return;
    net.onMessage = (m) => this.onNet(m);
    net.onClose = () => {
      if (!this.won) this.leaveToMenu('Lost the connection to the room');
    };
    this.events.once('shutdown', () => net.close());
  }

  private onNet(m: ServerMsg): void {
    if (this.won) return;
    if (m.t === 'host-left') return this.leaveToMenu('The host left the room');
    if (m.t === 'players') return this.onPlayersChanged(m.players);
    if (m.t !== 'relay') return;
    const data = m.data as { t?: string; [k: string]: unknown };
    if (data.t === 'input' && !this.isGuest) {
      const p = this.players.get(m.from);
      const msg = data as unknown as { kind: 'jump' | 'double'; chargeMs: number; aim: Point };
      if (p) this.performJump(p, msg.chargeMs, msg.aim);
    } else if (data.t === 'snapshot' && this.isGuest) {
      this.pushSnapshot((data.data as { p?: unknown[] } | undefined)?.p);
    } else if (data.t === 'event' && this.isGuest) {
      this.onEvent(String(data.name), data.data as Record<string, unknown> | undefined);
    }
  }

  private onPlayersChanged(list: PlayerInfo[]): void {
    const alive = new Set(list.map((p) => p.id));
    for (const [id, p] of [...this.players]) {
      if (alive.has(id)) continue;
      p.destroy();
      this.players.delete(id);
      this.interps.delete(id);
      this.runs.delete(id);
      this.summited.delete(id);
    }
    this.checkCoopWin();
  }

  private pushSnapshot(rows: unknown[] | undefined): void {
    if (!Array.isArray(rows)) return;
    const t = performance.now();
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < 7) continue;
      const [id, x, y, vx, vy, f, g] = row as [string, number, number, number, number, number, number];
      const interp = this.interps.get(id);
      if (!interp || ![x, y, vx, vy].every(Number.isFinite)) continue;
      interp.push(t, { x, y, vx, vy, facing: f < 0 ? -1 : 1, grounded: g === 1 });
    }
  }

  private onEvent(name: string, data: Record<string, unknown> | undefined): void {
    switch (name) {
      case 'crumble': {
        const body = this.platformBodies[Number(data?.i)];
        if (body) this.startCrumble(body, false);
        break;
      }
      case 'checkpoint':
        if (data?.id === this.selfId) this.events.emit('checkpoint', data.zone);
        break;
      case 'respawn':
        if (data?.id === this.selfId || data?.id === 'all') this.cameras.main.flash(250, 242, 246, 252);
        break;
      case 'summit':
        if (data?.id === this.selfId) this.onSelfSummit();
        break;
      case 'win':
        this.finish(Number(data?.timeMs) || 0);
        break;
      default:
        break;
    }
  }

  private sendEvent(name: string, data?: Record<string, unknown>): void {
    if (this.coop?.isHost) this.coop.net.send({ t: 'event', name, data });
  }

  private sendSnapshot(now: number): void {
    if (!this.coop?.isHost || now - this.lastSnapshotAt < SNAPSHOT_MS) return;
    this.lastSnapshotAt = now;
    const p = [...this.players].map(([id, pg]) => [id, r1(pg.x), r1(pg.y), r1(pg.body.velocity.x), r1(pg.body.velocity.y), pg.facing, pg.grounded(now) ? 1 : 0]);
    this.coop.net.send({ t: 'snapshot', data: { p } });
  }

  private leaveRoom(): void {
    this.leaveToMenu();
  }

  private leaveToMenu(notice?: string): void {
    if (this.leaving) return;
    this.leaving = true;
    this.coop?.net.close();
    this.scene.stop('Pause');
    this.scene.stop('Win');
    this.scene.start('Menu', { notice });
  }

  // ---- frame loop --------------------------------------------------------

  update(time: number, delta: number): void {
    clampDt(delta);
    if (this.leaving) return;
    const now = this.time.now;
    let chargeFrac = 0;
    this.aimGfx.clear();

    if (this.isGuest) {
      const t = performance.now();
      for (const [id, p] of this.players) {
        const s = this.interps.get(id)?.sample(t);
        if (s) p.applySnapshot(s as PlayerSnapshot, now);
      }
    }

    if (this.charge.charging) {
      if (!this.keyCharging) this.charge.setPivot(this.penguinScreen());
      if (this.keyCharging) {
        const a = this.keyboardAim();
        this.charge.update({ x: a.x * 100, y: a.y * 100 });
      }
      chargeFrac = Math.min(this.charge.chargeMs(now) / MAX_CHARGE_MS, 1);
      if (this.penguin.grounded(now) && now - this.lastChargeTick > 130 && chargeFrac < 1) {
        this.lastChargeTick = now;
        getSfx()?.charge(chargeFrac);
      }
      if (this.penguin.grounded(now)) this.drawAimArc(chargeFrac);
    }

    for (const p of this.players.values()) {
      p.update(now, p === this.penguin && p.grounded(now) ? chargeFrac : 0);
    }
    if (!this.coop && !this.won && this.penguin.grounded(now)) {
      this.lastSafe = { x: this.penguin.x, y: this.penguin.y };
      if (now - this.lastAutosave > AUTOSAVE_MS) {
        this.lastAutosave = now;
        this.saveNow();
      }
    }
    if (!this.isGuest) {
      this.applyGusts();
      this.updateRuns(now);
      this.sendSnapshot(now);
    }
    this.drawRope();
    this.heightText.setText(`${Math.max(0, Math.round(-this.penguin.y / PX_PER_METER))} m`);
    this.cameras.main.setBackgroundColor(hex(skyAt(this.zones, this.penguin.y)));
    this.slideSpray(now);
    this.backdrop.update(now, Phaser.Math.Clamp(-this.penguin.y / -this.topY, 0, 1));
    this.snow.update(this.cameras.main, now, delta);
    this.spray.update(delta);
    this.cull();
    void time;
  }

  private drawRope(): void {
    this.ropeGfx.clear();
    if (!this.ropy) return;
    for (const [aId, bId] of ropePairs([...this.players.keys()])) {
      const a = this.players.get(aId);
      const b = this.players.get(bId);
      if (!a || !b) continue;
      const pts = ropeCurve({ x: a.x, y: a.y + 4 }, { x: b.x, y: b.y + 4 }, 14);
      for (const [width, color] of [[9, COLORS.ink], [5, COLORS.butter]] as const) {
        this.ropeGfx.lineStyle(width, color, 1);
        this.ropeGfx.beginPath();
        this.ropeGfx.moveTo(pts[0]!.x, pts[0]!.y);
        for (let i = 1; i < pts.length; i++) this.ropeGfx.lineTo(pts[i]!.x, pts[i]!.y);
        this.ropeGfx.strokePath();
      }
    }
  }

  // ---- run rules (solo and host) -----------------------------------------

  private updateRuns(now: number): void {
    if (this.won) return;
    const s = summitPlatform(this.zones);
    let fallen = false;
    for (const [id, p] of this.players) {
      const run = this.runs.get(id);
      if (!run) continue;
      const idx = zoneIndexAt(this.zones, p.y);
      if (p.grounded(now) && run.reachZone(idx)) {
        if (this.coop) this.sendEvent('checkpoint', { id, zone: idx });
        if (id === this.selfId) this.events.emit('checkpoint', idx);
      }
      if (run.shouldRespawn(p.y)) {
        if (this.ropy) fallen = true;
        else this.respawn(id);
      }
      const onSummit = p.grounded(now) && p.x > s.x && p.x < s.x + s.w && p.y < s.y;
      if (onSummit && !this.summited.has(id)) {
        this.summited.add(id);
        if (!this.coop) this.finish(run.onSummit(now)?.timeMs ?? 0);
        else {
          this.sendEvent('summit', { id });
          if (id === this.selfId) this.onSelfSummit();
        }
      }
    }
    if (fallen) this.respawnAll();
    this.checkCoopWin();
  }

  private respawn(id: string): void {
    const p = this.players.get(id);
    const run = this.runs.get(id);
    if (!p || !run) return;
    const pt = run.respawnPoint();
    p.teleport(pt.x, pt.y);
    if (id === this.selfId) this.cameras.main.flash(250, 242, 246, 252);
    this.sendEvent('respawn', { id });
  }

  private respawnAll(): void {
    const ids = [...this.players.keys()];
    ids.forEach((id, i) => {
      const p = this.players.get(id)!;
      const pt = this.runs.get(id)!.respawnPoint();
      p.teleport(pt.x + (i - (ids.length - 1) / 2) * 60, pt.y);
    });
    this.cameras.main.flash(250, 242, 246, 252);
    this.sendEvent('respawn', { id: 'all' });
  }

  private onSelfSummit(): void {
    getSfx()?.summit();
    if (this.won || this.banner) return;
    this.banner = this.add
      .text(0, 0, 'You made it. Waiting for the others', { fontFamily: FONT_DISPLAY_STACK, fontSize: '26px', color: hex(COLORS.ink), backgroundColor: '#FFE8A3', padding: { x: 18, y: 10 } })
      .setOrigin(0.5)
      .setDepth(60);
    this.layoutHud();
  }

  private checkCoopWin(): void {
    if (!this.coop?.isHost || this.won || this.players.size === 0) return;
    if (![...this.players.keys()].every((id) => this.summited.has(id))) return;
    const timeMs = this.time.now - this.startedAt;
    this.sendEvent('win', { timeMs });
    this.finish(timeMs);
  }

  private finish(timeMs: number): void {
    if (this.won) return;
    this.won = true;
    this.banner?.destroy();
    this.banner = null;
    const before = loadSave(appStorage);
    const after = applyCompletion(before, this.mode, timeMs);
    writeSave(appStorage, after);
    const unlocked = [...after.hats.filter((h) => !before.hats.includes(h)), ...after.skins.filter((s2) => !before.skins.includes(s2))];
    this.events.emit('summit');
    const data: WinData = { mode: this.mode, timeMs, unlocked, coop: this.coop !== null };
    this.scene.launch('Win', data);
  }

  // ---- visuals -----------------------------------------------------------

  /** The dotted arc shows where the jump goes. Both modes have it. */
  private drawAimArc(chargeFrac: number): void {
    const aim = this.resolveAim(this.penguin, this.charge.aim());
    const v = chargeToVelocity(chargeFrac * MAX_CHARGE_MS, aim);
    const pts = aimArc({ x: this.penguin.x, y: this.penguin.y }, v, 45);
    this.aimGfx.fillStyle(COLORS.ink, 0.55);
    for (let i = 3; i < pts.length; i += 3) this.aimGfx.fillCircle(pts[i]!.x, pts[i]!.y, 4);
  }

  private applyGusts(): void {
    const now = this.time.now;
    for (const p of this.players.values()) {
      if (p.grounded(now)) continue;
      for (const h of this.hazards) {
        if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) p.addVelocity(h.fx, 0);
      }
    }
  }

  private slideSpray(now: number): void {
    const v = this.penguin.body.velocity;
    if (this.penguin.grounded(now) && Math.abs(v.x) > 2.5 && Math.floor(now / 60) !== Math.floor((now - 16) / 60)) {
      getSfx()?.slide(Math.abs(v.x));
      this.spray.emit(this.penguin.x - Math.sign(v.x) * 24, this.penguin.y + 12, 2, -Math.sign(v.x) * 0.4, 1.2);
    }
  }

  private cull(): void {
    const cam = this.cameras.main;
    const half = cam.height / cam.zoom / 2 + 300;
    const cy = cam.midPoint.y;
    for (const c of this.cullables) c.obj.setVisible(Math.abs(c.y - cy) < half);
  }
}
