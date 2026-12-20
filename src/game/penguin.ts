import Phaser from 'phaser';
import { drawPenguin, type PenguinLook } from '../art/penguin-art';
import type { Velocity } from './physics-params';
import type { PlayerSnapshot } from '../net/interp';
import { PENGUIN_W, PENGUIN_H } from './penguin-size';
import { COLORS, FONT_BODY_STACK, hex } from '../theme';

export { PENGUIN_W, PENGUIN_H };
const GROUND_GRACE_MS = 90;

type Kinematics = { position: { x: number; y: number }; velocity: { x: number; y: number } };
export type PenguinOpts = { ghost?: boolean; name?: string };

/**
 * A penguin. Normally a Matter body plus a squashy code-drawn sprite. A "ghost" has no body:
 * its position comes from host snapshots (used by guests in co-op).
 */
export class Penguin extends Phaser.Events.EventEmitter {
  readonly sim: MatterJS.BodyType | null;
  readonly body: Kinematics;
  readonly gfx: Phaser.GameObjects.Graphics;
  readonly label: Phaser.GameObjects.Text | null;
  look: PenguinLook;
  facing: 1 | -1 = 1;
  airJumpUsed = false;
  private lastGroundAt = -1e9;
  private wasGrounded = false;
  private landSquash = 0;

  constructor(private readonly scene: Phaser.Scene, x: number, y: number, look: PenguinLook, opts: PenguinOpts = {}) {
    super();
    this.look = look;
    if (opts.ghost) {
      this.sim = null;
      this.body = { position: { x, y }, velocity: { x: 0, y: 0 } };
    } else {
      this.sim = scene.matter.add.rectangle(x, y, PENGUIN_W, PENGUIN_H, {
        chamfer: { radius: 11 },
        friction: 1,
        frictionStatic: 0,
        frictionAir: 0,
        restitution: 0,
        inertia: Infinity,
        label: 'penguin',
        collisionFilter: { group: -1 },
      });
      this.body = this.sim;
    }
    this.gfx = scene.add.graphics().setDepth(20);
    this.label = opts.name
      ? scene.add
          .text(x, y, opts.name, { fontFamily: FONT_BODY_STACK, fontSize: '17px', fontStyle: 'bold', color: hex(COLORS.ink), stroke: '#ffffff', strokeThickness: 5 })
          .setOrigin(0.5)
          .setDepth(21)
      : null;
  }

  get x(): number {
    return this.body.position.x;
  }
  get y(): number {
    return this.body.position.y;
  }

  markGroundContact(now: number): void {
    this.lastGroundAt = now;
  }

  grounded(now: number): boolean {
    return now - this.lastGroundAt < GROUND_GRACE_MS;
  }

  jump(v: Velocity): void {
    if (!this.sim) return;
    this.scene.matter.body.setVelocity(this.sim, { x: v.vx, y: v.vy });
    this.lastGroundAt = -1e9;
    if (v.vx !== 0) this.facing = v.vx > 0 ? 1 : -1;
    this.emit('jump', v);
  }

  doubleJump(v: Velocity): void {
    if (!this.sim || this.airJumpUsed) return;
    this.airJumpUsed = true;
    this.scene.matter.body.setVelocity(this.sim, { x: v.vx, y: v.vy });
    if (v.vx !== 0) this.facing = v.vx > 0 ? 1 : -1;
    this.emit('double-jump', v);
  }

  teleport(x: number, y: number): void {
    if (this.sim) {
      this.scene.matter.body.setPosition(this.sim, { x, y }, false);
      this.scene.matter.body.setVelocity(this.sim, { x: 0, y: 0 });
    } else {
      this.body.position.x = x;
      this.body.position.y = y;
      this.body.velocity.x = 0;
      this.body.velocity.y = 0;
    }
  }

  /** Ghost only: adopt an interpolated host snapshot. */
  applySnapshot(s: PlayerSnapshot, now: number): void {
    if (this.sim) return;
    this.body.position.x = s.x;
    this.body.position.y = s.y;
    this.body.velocity.x = s.vx;
    this.body.velocity.y = s.vy;
    this.facing = s.facing;
    if (s.grounded) this.lastGroundAt = now;
  }

  addVelocity(dx: number, dy: number): void {
    if (!this.sim) return;
    this.scene.matter.body.setVelocity(this.sim, { x: this.sim.velocity.x + dx, y: this.sim.velocity.y + dy });
  }

  update(now: number, chargeFrac: number): void {
    const grounded = this.grounded(now);
    if (grounded) this.airJumpUsed = false;
    if (grounded && !this.wasGrounded) {
      const impact = Math.min(Math.abs(this.body.velocity.y), 14) / 14;
      this.landSquash = 0.28 * impact;
      this.emit('land', impact);
    }
    this.wasGrounded = grounded;
    this.landSquash *= 0.85;

    const vy = this.body.velocity.y;
    const stretch = grounded ? 0 : Phaser.Math.Clamp(Math.abs(vy) / 40, 0, 0.22);
    const squash = chargeFrac * 0.22 + this.landSquash;
    const sx = 1 - stretch * 0.6 + squash * 0.9;
    const sy = 1 + stretch - squash;
    if (this.sim && Math.abs(this.body.velocity.x) > 0.6) this.facing = this.body.velocity.x > 0 ? 1 : -1;

    this.gfx.setPosition(this.x, this.y + (1 - sy) * 8);
    drawPenguin(this.gfx, this.look, { squashX: sx, squashY: sy, facing: this.facing, charge: chargeFrac });
    this.label?.setPosition(this.x, this.y - 38);
  }

  destroy(): void {
    this.gfx.destroy();
    this.label?.destroy();
    if (this.sim) this.scene.matter.world.remove(this.sim);
    this.removeAllListeners();
  }
}
