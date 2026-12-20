import Phaser from 'phaser';
import { COLORS, FONT_BODY_STACK, FONT_DISPLAY_STACK, hex } from '../theme';
import type { Mode } from '../save/types';
import { loadSave } from '../save';
import { getLevel } from '../game/level/zones';
import { LEVEL_WIDTH } from '../game/level/validate';
import type { Hazard, Platform, Zone } from '../game/level/types';
import { ChargeInput } from '../game/input';
import { Penguin, PENGUIN_H } from '../game/penguin';
import { computeZoom } from '../game/viewport';
import {
  SNOW_FRICTION, aimArc, chargeToVelocity, doubleJumpVelocity, iceFriction, clampDt, MAX_CHARGE_MS, type Point,
} from '../game/physics-params';
import { drawPlatform } from '../art/platform-art';
import { drawProp } from '../art/props';
import { Backdrop } from '../art/backdrop';
import { skyAt } from '../art/sky';
import { SnowField, Spray } from '../art/particles';
import { placeHud } from '../ui/hud';
import { getSfx, unlockAudio, isMuted, setMuted } from '../audio/hub';
import { createHudButtons, orientationOf, type HudButtons } from '../ui/touch-hud';
import { RunState, zoneIndexAt } from '../game/run-state';
import { applyCompletion, writeSave } from '../save';
import { summitPlatform } from '../game/level/zones';
import type { WinData } from './WinScene';

export type GameData = { mode?: Mode };

const CRUMBLE_DELAY_MS = 400;
const PX_PER_METER = 40;

export class GameScene extends Phaser.Scene {
  private mode: Mode = 'normal';
  private zones: Zone[] = [];
  private penguin!: Penguin;
  private charge = new ChargeInput();
  private pointerId: number | null = null;
  private keyCharging = false;
  private keys!: Record<'left' | 'right' | 'up' | 'down' | 'a' | 'd' | 'w' | 's', Phaser.Input.Keyboard.Key>;
  private aimGfx!: Phaser.GameObjects.Graphics;
  private heightText!: Phaser.GameObjects.Text;
  private hazards: Hazard[] = [];
  private crumbling = new Set<number>();
  private platformGfx = new Map<number, Phaser.GameObjects.Graphics>();
  private run!: RunState;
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

  constructor() {
    super('Game');
  }

  init(data: GameData): void {
    this.mode = data.mode ?? 'normal';
    this.crumbling = new Set();
    this.platformGfx = new Map();
    this.cullables = [];
    this.charge = new ChargeInput();
    this.won = false;
    this.pointerId = null;
    this.keyCharging = false;
  }

  create(): void {
    this.zones = getLevel(this.mode);
    this.hazards = this.zones.flatMap((z) => z.hazards);
    this.cameras.main.setBackgroundColor(hex(this.zones[0]!.palette.sky));

    const all = this.zones.flatMap((z) => z.platforms);
    all.forEach((p) => this.buildPlatform(p));
    const top = Math.min(...all.map((p) => p.y));
    this.topY = top;
    this.backdrop = new Backdrop(this, this.zones);
    this.buildProps();
    this.snow = new SnowField(this);
    this.spray = new Spray(this);
    this.buildWalls(top);

    const save = loadSave(localStorage);
    this.penguin = new Penguin(this, LEVEL_WIDTH / 2, -PENGUIN_H, { skin: save.equipped.skin, hat: save.equipped.hat });

    this.run = new RunState(this.mode, this.zones, this.time.now);
    this.penguin.on('land', (impact: number) => {
      getSfx()?.land(impact);
      if (impact > 0.25) this.spray.emit(this.penguin.x, this.penguin.y + 12, Math.round(4 + impact * 8), 0, 2.2 + impact * 2);
    });
    this.penguin.on('double-jump', () => getSfx()?.jump());
    this.events.on('checkpoint', () => getSfx()?.checkpoint());
    this.events.on('summit', () => getSfx()?.summit());
    this.penguin.on('jump', () => {
      getSfx()?.jump();
      this.spray.emit(this.penguin.x, this.penguin.y + 12, 6, -this.penguin.facing, 2.4);
    });
    this.aimGfx = this.add.graphics().setDepth(15);
    this.heightText = this.add.text(0, 0, '0 m', { fontFamily: FONT_DISPLAY_STACK, fontSize: '28px', color: hex(COLORS.ink) }).setDepth(50);

    const cam = this.cameras.main;
    cam.setBounds(0, top - 900, LEVEL_WIDTH, -top + 900 + 300);
    cam.startFollow(this.penguin.gfx, true, 0.12, 0.12, 0, 90);
    this.applyZoom();
    this.scale.on('resize', this.applyZoom, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.applyZoom, this));

    this.matter.world.on('collisionactive', this.onContact, this);
    this.bindInput();
    this.buildHud();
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
    const seen = localStorage.getItem('fp1:tip') === '1';
    if (!seen) {
      const touch = this.sys.game.device.input.touch;
      const msg = touch ? 'Drag back from anywhere, then let go to jump\nTap in the air for a second jump' : 'Hold Space or drag back, then release to jump\nPress again in the air for a second jump';
      this.tip = this.add.text(0, 0, msg, { fontFamily: FONT_BODY_STACK, fontSize: '22px', color: hex(COLORS.ink), align: 'center', wordWrap: { width: Math.min(520, this.scale.width - 64) }, backgroundColor: '#FFFFFFDD', padding: { x: 16, y: 10 } }).setOrigin(0.5).setDepth(60);
      this.layoutHud();
    }
  }

  private pauseGame(): void {
    if (this.won || this.scene.isPaused()) return;
    this.charge.cancel();
    this.pointerId = null;
    this.keyCharging = false;
    this.scene.pause();
    this.scene.launch('Pause', { mode: this.mode });
  }

  private applyZoom(): void {
    const cam = this.cameras.main;
    cam.setZoom(computeZoom(this.scale.width, this.scale.height));
    this.layoutHud();
  }

  private layoutHud(): void {
    if (this.heightText) placeHud(this, this.heightText, 24, 18);
    if (this.tip) placeHud(this, this.tip, this.scale.width / 2, this.scale.height * 0.24);
    this.hud?.place(this.scale.width, this.scale.height);
    const o = orientationOf(this.scale.width, this.scale.height);
    if (o !== this.lastOrientation) {
      this.lastOrientation = o;
      this.charge.cancel();
      this.pointerId = null;
      this.keyCharging = false;
    }
  }

  private buildPlatform(p: Platform): void {
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const slippery = p.kind === 'ice' || p.kind === 'slope' || p.kind === 'crumble';
    const body = this.matter.add.rectangle(cx, cy, p.w, p.h, {
      isStatic: true,
      angle: p.angle ?? 0,
      friction: slippery ? iceFriction(this.mode) : SNOW_FRICTION,
      frictionStatic: slippery ? 0 : 0.8,
      restitution: 0,
      label: `plat:${p.kind}`,
    });
    const g = this.add.graphics().setPosition(cx, cy).setRotation(p.angle ?? 0).setDepth(5);
    drawPlatform(g, p);
    this.platformGfx.set(body.id, g);
  }

  private buildWalls(top: number): void {
    const h = -top + 3000;
    const cy = top / 2;
    const opts = { isStatic: true, friction: 0, frictionStatic: 0, restitution: 0.2, label: 'wall' };
    this.matter.add.rectangle(-30, cy, 60, h, opts);
    this.matter.add.rectangle(LEVEL_WIDTH + 30, cy, 60, h, opts);
  }

  private onContact(event: { pairs: Array<{ bodyA: MatterJS.BodyType; bodyB: MatterJS.BodyType; collision?: { normal: Point } }> }): void {
    const now = this.time.now;
    for (const pair of event.pairs) {
      const a = pair.bodyA.parent ?? pair.bodyA;
      const b = pair.bodyB.parent ?? pair.bodyB;
      const other = a === this.penguin.body ? b : b === this.penguin.body ? a : null;
      if (!other || !other.label.startsWith('plat:')) continue;
      const ny = Math.abs(pair.collision?.normal.y ?? 1);
      if (ny > 0.5 && this.penguin.y < other.position.y) {
        this.penguin.markGroundContact(now);
        if (other.label === 'plat:crumble') this.startCrumble(other);
      }
    }
  }

  private startCrumble(body: MatterJS.BodyType): void {
    if (this.crumbling.has(body.id)) return;
    this.crumbling.add(body.id);
    this.time.delayedCall(CRUMBLE_DELAY_MS, () => {
      this.matter.body.setStatic(body, false);
      this.time.delayedCall(3500, () => {
        this.platformGfx.get(body.id)?.destroy();
        this.platformGfx.delete(body.id);
        this.matter.world.remove(body);
      });
    });
  }

  private bindInput(): void {
    const input = this.input;
    input.addPointer(1);
    input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      unlockAudio();
      if (this.pointerId !== null || this.keyCharging) return;
      this.pointerId = p.id;
      this.charge.begin({ x: p.x, y: p.y }, this.time.now);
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
      if (e.repeat || this.pointerId !== null) return;
      unlockAudio();
      this.keyCharging = true;
      this.charge.begin({ x: 0, y: 0 }, this.time.now);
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
    this.events.once('shutdown', () => this.game.events.off(Phaser.Core.Events.HIDDEN, cancel));
  }

  private keyboardAim(): Point {
    const k = this.keys;
    const dx = (k.right.isDown || k.d.isDown ? 1 : 0) - (k.left.isDown || k.a.isDown ? 1 : 0);
    const dir = dx !== 0 ? dx : this.penguin.facing;
    const elev = k.up.isDown || k.w.isDown ? 80 : k.down.isDown || k.s.isDown ? 40 : 62;
    const rad = (elev * Math.PI) / 180;
    return { x: dir * Math.cos(rad), y: -Math.sin(rad) };
  }

  private resolveAim(aim: Point): Point {
    if (aim.x === 0 && aim.y === 0) return { x: this.penguin.facing * 0.6, y: -0.8 };
    return aim;
  }

  private fire(): void {
    const res = this.charge.release(this.time.now);
    if (!res) return;
    if (this.tip) {
      this.tip.destroy();
      this.tip = null;
      localStorage.setItem('fp1:tip', '1');
    }
    const aim = this.resolveAim(this.keyboardFlag(res.aim));
    if (this.penguin.grounded(this.time.now)) {
      this.penguin.jump(chargeToVelocity(res.chargeMs, aim));
    } else if (!this.penguin.airJumpUsed) {
      this.penguin.doubleJump(doubleJumpVelocity(aim));
    }
  }

  /** Keyboard charges report a synthetic aim (zero drag), so swap in the key-driven aim. */
  private keyboardFlag(aim: Point): Point {
    return aim;
  }

  update(time: number, delta: number): void {
    clampDt(delta);
    const now = this.time.now;
    let chargeFrac = 0;
    this.aimGfx.clear();

    if (this.charge.charging) {
      if (this.keyCharging) {
        const a = this.keyboardAim();
        this.charge.update({ x: -a.x * 100, y: -a.y * 100 });
      }
      chargeFrac = Math.min(this.charge.chargeMs(now) / MAX_CHARGE_MS, 1);
      if (this.penguin.grounded(now) && now - this.lastChargeTick > 130 && chargeFrac < 1) {
        this.lastChargeTick = now;
        getSfx()?.charge(chargeFrac);
      }
      if (this.mode === 'normal' && this.penguin.grounded(now)) this.drawAimArc(chargeFrac);
    }

    this.penguin.update(now, this.penguin.grounded(now) ? chargeFrac : 0);
    this.applyGusts();
    this.heightText.setText(`${Math.max(0, Math.round(-this.penguin.y / PX_PER_METER))} m`);
    this.updateBackground();
    this.updateRun(now);
    this.slideSpray(now);
    this.backdrop.update(now, Phaser.Math.Clamp(-this.penguin.y / -this.topY, 0, 1));
    this.snow.update(this.cameras.main, now, delta);
    this.spray.update(delta);
    this.cull();
    void time;
  }

  private updateRun(now: number): void {
    if (this.won) return;
    const idx = zoneIndexAt(this.zones, this.penguin.y);
    if (this.penguin.grounded(now) && this.run.reachZone(idx)) this.events.emit('checkpoint', idx);
    if (this.run.shouldRespawn(this.penguin.y)) this.respawn();
    const s = summitPlatform(this.zones);
    const onSummit = this.penguin.grounded(now) && this.penguin.x > s.x && this.penguin.x < s.x + s.w && this.penguin.y < s.y;
    if (onSummit) this.finish(now);
  }

  private respawn(): void {
    const p = this.run.respawnPoint();
    this.cameras.main.flash(250, 242, 246, 252);
    this.penguin.teleport(p.x, p.y);
    this.events.emit('respawn');
  }

  private finish(now: number): void {
    const result = this.run.onSummit(now);
    if (!result) return;
    this.won = true;
    const before = loadSave(localStorage);
    const after = applyCompletion(before, this.mode, result.timeMs);
    writeSave(localStorage, after);
    const unlocked = [...after.hats.filter((h) => !before.hats.includes(h)), ...after.skins.filter((s2) => !before.skins.includes(s2))];
    this.events.emit('summit');
    const data: WinData = { mode: this.mode, timeMs: result.timeMs, unlocked };
    this.scene.launch('Win', data);
  }

  private drawAimArc(chargeFrac: number): void {
    const aim = this.resolveAim(this.charge.aim());
    const v = chargeToVelocity(chargeFrac * MAX_CHARGE_MS, aim);
    const pts = aimArc({ x: this.penguin.x, y: this.penguin.y }, v, 45);
    this.aimGfx.fillStyle(COLORS.ink, 0.55);
    for (let i = 3; i < pts.length; i += 3) this.aimGfx.fillCircle(pts[i]!.x, pts[i]!.y, 4);
  }

  private applyGusts(): void {
    if (this.penguin.grounded(this.time.now)) return;
    const { x, y } = this.penguin;
    for (const h of this.hazards) {
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
        this.matter.body.setVelocity(this.penguin.body, { x: this.penguin.body.velocity.x + h.fx, y: this.penguin.body.velocity.y });
      }
    }
  }

  private updateBackground(): void {
    this.cameras.main.setBackgroundColor(hex(skyAt(this.zones, this.penguin.y)));
  }

  private buildProps(): void {
    for (const z of this.zones) {
      for (const prop of z.props) {
        const g = this.add.graphics().setDepth(6);
        drawProp(g, prop.kind, prop.x, prop.y);
        this.cullables.push({ obj: g, y: prop.y - 40 });
      }
    }
    for (const [id, g] of this.platformGfx) {
      void id;
      this.cullables.push({ obj: g, y: g.y });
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
