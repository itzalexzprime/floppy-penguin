import { chargeToVelocity, GRAVITY, MAX_CHARGE_MS } from '../physics-params';
import type { Mode } from '../../save/types';
import type { Platform, Zone } from './types';

export const LEVEL_WIDTH = 1000;
/** Fraction of full jump power a level may demand from a single hop. */
export const POWER_CAP: Record<Mode, number> = { normal: 0.85, hardcore: 1 };
const MAX_PROP_GAP = 300;

function capToChargeMs(cap: number): number {
  return Math.min(1, Math.max(0, (cap - 0.25) / 0.75)) * MAX_CHARGE_MS;
}

/** True if a single jump from platform a can land on top of platform b. */
export function canReach(a: Platform, b: Platform, powerCap: number): boolean {
  const dirSign = b.x + b.w / 2 >= a.x + a.w / 2 ? 1 : -1;
  const starts = [a.x + a.w / 2, dirSign > 0 ? a.x + a.w - 12 : a.x + 12, dirSign > 0 ? a.x + a.w - 40 : a.x + 40];
  const maxCharge = capToChargeMs(powerCap);
  const lo = b.x + 10;
  const hi = b.x + b.w - 10;
  for (const sx of starts) {
    for (let deg = 16; deg <= 90; deg += 4) {
      const rad = (deg * Math.PI) / 180;
      const aim = { x: dirSign * Math.cos(rad), y: -Math.sin(rad) };
      for (let c = 0; c <= maxCharge + 1; c += maxCharge / 12 || 1) {
        const v = chargeToVelocity(c, aim);
        let px = sx;
        let py = a.y;
        for (let n = 1; n < 500; n++) {
          const nx = sx + v.vx * n;
          const ny = a.y + v.vy * n + 0.5 * GRAVITY * n * n;
          const vyNow = v.vy + GRAVITY * n;
          if (vyNow > 0 && py <= b.y && ny >= b.y && nx >= lo && nx <= hi) return true;
          if (ny > a.y + 600) break;
          px = nx;
          py = ny;
        }
        void px;
      }
    }
  }
  return false;
}

export function validateLevel(zones: Zone[], mode: Mode): string[] {
  const errors: string[] = [];
  const platforms = zones.flatMap((z) => z.platforms);
  const cap = POWER_CAP[mode];

  platforms.forEach((p, i) => {
    if (p.x < 0 || p.x + p.w > LEVEL_WIDTH) errors.push(`platform ${i} out of bounds`);
    if (p.w < 100 && p.kind !== 'ground') errors.push(`platform ${i} too narrow`);
  });

  for (let i = 1; i < platforms.length; i++) {
    const a = platforms[i - 1]!;
    const b = platforms[i]!;
    if (!canReach(a, b, cap)) errors.push(`platform ${i - 1} to ${i} unreachable`);
  }

  const ys = zones
    .flatMap((z) => z.props.map((p) => p.y))
    .sort((a, b) => b - a);
  if (platforms.length > 0) {
    const bottom = Math.max(...platforms.map((p) => p.y));
    const top = Math.min(...platforms.map((p) => p.y));
    const marks = [bottom, ...ys, top];
    for (let i = 1; i < marks.length; i++) {
      if (marks[i - 1]! - marks[i]! > MAX_PROP_GAP) {
        errors.push(`empty stretch ${Math.round(marks[i - 1]!)} to ${Math.round(marks[i]!)}`);
      }
    }
  }
  return errors;
}
