import { describe, it, expect } from 'vitest';
import { chargeToVelocity, doubleJumpVelocity, iceFriction, clampDt, aimArc, MAX_SPEED, GRAVITY } from './physics-params';

const mag = (v: { vx: number; vy: number }) => Math.hypot(v.vx, v.vy);

describe('physics params', () => {
  it('charge 0 gives 25% power', () => {
    expect(mag(chargeToVelocity(0, { x: 1, y: -1 }))).toBeCloseTo(MAX_SPEED * 0.25, 5);
  });
  it('charge is clamped at 900 ms', () => {
    expect(chargeToVelocity(5000, { x: 1, y: -1 })).toEqual(chargeToVelocity(900, { x: 1, y: -1 }));
    expect(mag(chargeToVelocity(900, { x: 1, y: -1 }))).toBeCloseTo(MAX_SPEED, 5);
  });
  it('zero aim defaults to straight up', () => {
    const v = chargeToVelocity(900, { x: 0, y: 0 });
    expect(v.vx).toBeCloseTo(0, 5);
    expect(v.vy).toBeLessThan(0);
  });
  it('flat or downward aim is lifted to an upward hop', () => {
    expect(chargeToVelocity(900, { x: 1, y: 0.5 }).vy).toBeLessThan(0);
  });
  it('straight-down or straight-up-screen aims still give a full-strength hop', () => {
    expect(mag(chargeToVelocity(900, { x: 0, y: 1 }))).toBeCloseTo(MAX_SPEED, 5);
    expect(mag(chargeToVelocity(900, { x: 0, y: -1 }))).toBeCloseTo(MAX_SPEED, 5);
    expect(mag(doubleJumpVelocity({ x: 0, y: 1 }))).toBeCloseTo(MAX_SPEED * 0.6, 5);
  });
  it('double jump is 60% of full power', () => {
    expect(mag(doubleJumpVelocity({ x: 1, y: -1 }))).toBeCloseTo(MAX_SPEED * 0.6, 5);
  });
  it('hardcore ice is slipperier than normal', () => {
    expect(iceFriction('hardcore')).toBeLessThan(iceFriction('normal'));
  });
  it('clampDt caps at 50 ms and floors at 0', () => {
    expect(clampDt(500)).toBe(50);
    expect(clampDt(-3)).toBe(0);
    expect(clampDt(16)).toBe(16);
  });
  it('aimArc starts at the origin, rises then falls', () => {
    const pts = aimArc({ x: 0, y: 0 }, { vx: 5, vy: -10 }, 80);
    expect(pts).toHaveLength(81);
    expect(pts[0]).toEqual({ x: 0, y: 0 });
    expect(pts[5]!.y).toBeLessThan(0);
    expect(pts[80]!.y).toBeGreaterThan(pts[30]!.y);
    expect(GRAVITY).toBeGreaterThan(0);
  });
});
