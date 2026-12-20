import { GRAVITY, type Point, type Velocity } from './physics-params';
import type { Platform } from './level/types';

const HALF_HEIGHT = 14;
const SIDE_TOLERANCE = 10;

/**
 * Where a jump launched from a body centre will first come down on top of a platform.
 * Returns the point on the platform surface, or null if nothing is in reach.
 */
export function predictLanding(start: Point, v: Velocity, platforms: Platform[], maxSteps = 220): Point | null {
  let prevFeet = start.y + HALF_HEIGHT;
  for (let n = 1; n <= maxSteps; n++) {
    const x = start.x + v.vx * n;
    const y = start.y + v.vy * n + 0.5 * GRAVITY * n * n;
    const vy = v.vy + GRAVITY * n;
    const feet = y + HALF_HEIGHT;
    if (vy > 0) {
      let best: Platform | null = null;
      for (const p of platforms) {
        if (x < p.x - SIDE_TOLERANCE || x > p.x + p.w + SIDE_TOLERANCE) continue;
        if (prevFeet <= p.y + 0.5 && feet >= p.y && (best === null || p.y < best.y)) best = p;
      }
      if (best) return { x, y: best.y };
    }
    prevFeet = feet;
  }
  return null;
}
