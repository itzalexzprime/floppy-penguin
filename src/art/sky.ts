import type { Zone } from '../game/level/types';

const lerpChannel = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);

export function mixColor(a: number, b: number, t: number): number {
  return (
    (lerpChannel((a >> 16) & 255, (b >> 16) & 255, t) << 16) |
    (lerpChannel((a >> 8) & 255, (b >> 8) & 255, t) << 8) |
    lerpChannel(a & 255, b & 255, t)
  );
}

/** Sky color at a world y: eases from one zone's sky to the next as you climb. */
export function skyAt(zones: Zone[], y: number): number {
  const starts = zones.map((z) => z.platforms[0]!.y);
  if (y >= starts[0]!) return zones[0]!.palette.sky;
  for (let i = 0; i < zones.length - 1; i++) {
    const a = starts[i]!;
    const b = starts[i + 1]!;
    if (y <= a && y > b) {
      const t = (a - y) / (a - b);
      const eased = t * t * (3 - 2 * t);
      return mixColor(zones[i]!.palette.sky, zones[i + 1]!.palette.sky, eased);
    }
  }
  return zones[zones.length - 1]!.palette.sky;
}
