import { describe, it, expect } from 'vitest';
import { Interpolator, type PlayerSnapshot } from './interp';

const snap = (x: number, y = 0): PlayerSnapshot => ({ x, y, vx: 0, vy: 0, facing: 1, grounded: true });

describe('Interpolator', () => {
  it('returns null with no data', () => {
    expect(new Interpolator(100).sample(1000)).toBeNull();
  });
  it('samples the midpoint, rendered 100 ms in the past', () => {
    const i = new Interpolator(100);
    i.push(0, snap(0));
    i.push(100, snap(100));
    expect(i.sample(150)?.x).toBeCloseTo(50, 5);
  });
  it('before the first snapshot returns the first', () => {
    const i = new Interpolator(100);
    i.push(1000, snap(7));
    i.push(1100, snap(9));
    expect(i.sample(1010)?.x).toBe(7);
  });
  it('holds the last snapshot when data is stale (no extrapolation)', () => {
    const i = new Interpolator(100);
    i.push(0, snap(0));
    i.push(50, snap(40));
    expect(i.sample(5000)?.x).toBe(40);
  });
  it('ignores out-of-order snapshots', () => {
    const i = new Interpolator(100);
    i.push(100, snap(100));
    i.push(50, snap(999));
    expect(i.sample(400)?.x).toBe(100);
  });
  it('snaps across teleports instead of sliding', () => {
    const i = new Interpolator(100);
    i.push(0, snap(0));
    i.push(50, snap(2000));
    expect(i.sample(125)?.x).toBe(0);
    expect(i.sample(160)?.x).toBe(2000);
  });
  it('keeps the buffer bounded', () => {
    const i = new Interpolator(100, 8);
    for (let n = 0; n < 100; n++) i.push(n * 50, snap(n));
    expect(i.size).toBeLessThanOrEqual(8);
    expect(i.sample(99 * 50 + 100)?.x).toBe(99);
  });
});
