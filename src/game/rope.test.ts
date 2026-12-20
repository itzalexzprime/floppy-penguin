import { describe, it, expect } from 'vitest';
import { ropePairs, ropePull, ropeCurve, ROPE_SLACK } from './rope';

describe('ropePairs', () => {
  it('chains players in order', () => {
    expect(ropePairs(['a', 'b', 'c'])).toEqual([['a', 'b'], ['b', 'c']]);
  });
  it('is empty for zero or one player', () => {
    expect(ropePairs([])).toEqual([]);
    expect(ropePairs(['a'])).toEqual([]);
  });
  it('re-chains neighbors when a middle player leaves', () => {
    expect(ropePairs(['a', 'c'])).toEqual([['a', 'c']]);
  });
});

describe('ropePull', () => {
  it('does nothing inside the slack', () => {
    const p = ropePull({ x: 0, y: 0 }, { x: ROPE_SLACK - 1, y: 0 });
    expect(p.a).toEqual({ dx: 0, dy: 0 });
    expect(p.b).toEqual({ dx: 0, dy: 0 });
  });
  it('pulls both ends toward each other when stretched', () => {
    const p = ropePull({ x: 0, y: 0 }, { x: ROPE_SLACK + 100, y: 0 });
    expect(p.a.dx).toBeGreaterThan(0);
    expect(p.b.dx).toBeLessThan(0);
    expect(p.a.dx).toBeCloseTo(-p.b.dx, 8);
  });
  it('pulls harder the more it is stretched, but never past the cap', () => {
    const small = ropePull({ x: 0, y: 0 }, { x: ROPE_SLACK + 20, y: 0 }).a.dx;
    const big = ropePull({ x: 0, y: 0 }, { x: ROPE_SLACK + 200, y: 0 }).a.dx;
    const huge = ropePull({ x: 0, y: 0 }, { x: ROPE_SLACK + 99999, y: 0 }).a.dx;
    expect(big).toBeGreaterThan(small);
    expect(huge).toBeLessThanOrEqual(1.2);
  });
  it('handles coincident points without NaN', () => {
    const p = ropePull({ x: 5, y: 5 }, { x: 5, y: 5 });
    expect(Number.isNaN(p.a.dx)).toBe(false);
  });
});

describe('ropeCurve', () => {
  it('starts and ends at the two players', () => {
    const c = ropeCurve({ x: 0, y: 0 }, { x: 100, y: 0 }, 12);
    expect(c[0]).toEqual({ x: 0, y: 0 });
    expect(c[c.length - 1]).toEqual({ x: 100, y: 0 });
    expect(c).toHaveLength(13);
  });
  it('is straight when taut', () => {
    const c = ropeCurve({ x: 0, y: 0 }, { x: ROPE_SLACK + 50, y: 0 }, 8);
    for (const p of c) expect(p.y).toBeCloseTo(0, 8);
  });
  it('sags below the line when slack', () => {
    const c = ropeCurve({ x: 0, y: 0 }, { x: 60, y: 0 }, 8);
    expect(c[4]!.y).toBeGreaterThan(10);
  });
});
