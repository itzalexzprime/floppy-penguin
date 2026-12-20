import type { Mode } from '../save/types';

export type Point = { x: number; y: number };
export type Velocity = { vx: number; vy: number };

/** Matter units: pixels per physics step (60 Hz). Gravity matches Matter default scale 0.001 * y 1.2. */
export const GRAVITY = 1.2 * 0.001 * (1000 / 60) ** 2;
export const MAX_SPEED = 14;
export const MAX_CHARGE_MS = 900;
const MIN_POWER = 0.25;
const MIN_UP = 0.25;
const DOUBLE_JUMP_POWER = 0.6;
export const MAX_DT_MS = 50;

function aimDirection(aim: Point): Point {
  const len = Math.hypot(aim.x, aim.y);
  let d = len === 0 ? { x: 0, y: -1 } : { x: aim.x / len, y: aim.y / len };
  if (d.y > -MIN_UP) {
    const side = Math.sign(d.x) || 1;
    d = { x: side * Math.sqrt(1 - MIN_UP * MIN_UP), y: -MIN_UP };
  }
  return d;
}

export function chargeToVelocity(chargeMs: number, aim: Point): Velocity {
  const t = Math.min(Math.max(chargeMs, 0), MAX_CHARGE_MS) / MAX_CHARGE_MS;
  const power = MIN_POWER + (1 - MIN_POWER) * t;
  const d = aimDirection(aim);
  return { vx: d.x * MAX_SPEED * power, vy: d.y * MAX_SPEED * power };
}

export function doubleJumpVelocity(aim: Point): Velocity {
  const d = aimDirection(aim);
  return { vx: d.x * MAX_SPEED * DOUBLE_JUMP_POWER, vy: d.y * MAX_SPEED * DOUBLE_JUMP_POWER };
}

export function iceFriction(mode: Mode): number {
  return mode === 'hardcore' ? 0.004 : 0.02;
}

export const SNOW_FRICTION = 0.5;

export function clampDt(ms: number): number {
  return Math.min(Math.max(ms, 0), MAX_DT_MS);
}

export function aimArc(start: Point, v: Velocity, steps: number): Point[] {
  const pts: Point[] = [];
  for (let n = 0; n <= steps; n++) {
    pts.push({ x: start.x + v.vx * n, y: start.y + v.vy * n + 0.5 * GRAVITY * n * n });
  }
  return pts;
}
