import Phaser from 'phaser';
import { drawPenguin, type PenguinLook } from '../art/penguin-art';
import type { Velocity } from './physics-params';

import { PENGUIN_W, PENGUIN_H } from './penguin-size';
export { PENGUIN_W, PENGUIN_H };
const GROUND_GRACE_MS = 90;

/** The player's penguin: a Matter body plus a code-drawn, squashy sprite. */
export class Penguin extends Phaser.Events.EventEmitter {
  readonly body: MatterJS.BodyType;
  readonly gfx: Phaser.GameObjects.Graphics;
  look: PenguinLook;
  facing: 1 | -1 = 1;
  airJumpUsed = false;
  private lastGroundAt = -1e9;
  private wasGrounded = false;
  private landSquash = 0;

  constructor(private readonly scene: Phaser.Scene, x: number, y: number, look: PenguinLook) {
    super();
    this.look = look;
    this.body = scene.matter.add.rectangle(x, y, PENGUIN_W, PENGUIN_H, {
      chamfer: { radius: 11 },
      friction: 1,
      frictionStatic: 0,
      frictionAir: 0,
      restitution: 0,
      inertia: Infinity,
      label: 'penguin',
    });
    this.gfx = scene.add.graphics().setDepth(20);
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
    this.scene.matter.body.setVelocity(this.body, { x: v.vx, y: v.vy });
    this.lastGroundAt = -1e9;
    if (v.vx !== 0) this.facing = v.vx > 0 ? 1 : -1;
    this.emit('jump', v);
  }

  doubleJump(v: Velocity): void {
    if (this.airJumpUsed) return;
    this.airJumpUsed = true;
    this.scene.matter.body.setVelocity(this.body, { x: v.vx, y: v.vy });
    if (v.vx !== 0) this.facing = v.vx > 0 ? 1 : -1;
    this.emit('double-jump', v);
  }

  teleport(x: number, y: number): void {
    this.scene.matter.body.setPosition(this.body, { x, y }, false);
    this.scene.matter.body.setVelocity(this.body, { x: 0, y: 0 });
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
    if (Math.abs(this.body.velocity.x) > 0.6) this.facing = this.body.velocity.x > 0 ? 1 : -1;

    this.gfx.setPosition(this.x, this.y + (1 - sy) * 8);
    drawPenguin(this.gfx, this.look, { squashX: sx, squashY: sy, facing: this.facing, charge: chargeFrac });
  }
}
