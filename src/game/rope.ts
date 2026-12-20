import type { Point } from './physics-params';

/** Distance in pixels before the rope goes taut. */
export const ROPE_SLACK = 240;
const STIFFNESS = 0.006;
const MAX_PULL = 1;

export function ropePairs(ids: string[]): [string, string][] {
  const out: [string, string][] = [];
  for (let i = 1; i < ids.length; i++) out.push([ids[i - 1]!, ids[i]!]);
  return out;
}

export type RopePull = { a: { dx: number; dy: number }; b: { dx: number; dy: number } };

/** Velocity change per physics step for both ends. A rope only pulls, it never pushes. */
export function ropePull(a: Point, b: Point, slack = ROPE_SLACK): RopePull {
  const zero = { dx: 0, dy: 0 };
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= slack || dist === 0) return { a: zero, b: { ...zero } };
  const pull = Math.min((dist - slack) * STIFFNESS, MAX_PULL);
  const ux = dx / dist;
  const uy = dy / dist;
  return { a: { dx: ux * pull, dy: uy * pull }, b: { dx: -ux * pull, dy: -uy * pull } };
}

/** Points along a hanging rope between two penguins: straight when taut, sagging when slack. */
export function ropeCurve(a: Point, b: Point, segments: number, slack = ROPE_SLACK): Point[] {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const sag = Math.min(Math.max(slack - dist, 0) * 0.35, 90);
  const pts: Point[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    pts.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + sag * 4 * t * (1 - t) });
  }
  pts[0] = { x: a.x, y: a.y };
  pts[segments] = { x: b.x, y: b.y };
  return pts;
}
