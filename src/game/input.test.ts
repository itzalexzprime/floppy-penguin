import { describe, it, expect } from 'vitest';
import { ChargeInput } from './input';
import { computeZoom, VIEW_MIN_W, VIEW_MIN_H } from './viewport';

describe('ChargeInput', () => {
  it('release without begin is null', () => {
    expect(new ChargeInput().release(1000)).toBeNull();
  });
  it('cancel then release is null', () => {
    const c = new ChargeInput();
    c.begin({ x: 0, y: 0 }, 0);
    c.cancel();
    expect(c.release(500)).toBeNull();
    expect(c.charging).toBe(false);
  });
  it('aim points from the penguin to the pointer', () => {
    const c = new ChargeInput();
    c.begin({ x: 100, y: 100 }, 0, { x: 100, y: 100 });
    c.update({ x: 140, y: 70 });
    expect(c.release(300)).toEqual({ chargeMs: 300, aim: { x: 40, y: -30 } });
  });
  it('dragging upward aims upward (the old slingshot flattened this to a tiny sideways hop)', () => {
    const c = new ChargeInput();
    c.begin({ x: 500, y: 600 }, 0, { x: 500, y: 600 });
    c.update({ x: 500, y: 400 });
    expect(c.release(100)?.aim).toEqual({ x: 0, y: -200 });
  });
  it('pressing away from the penguin aims at the press point at once', () => {
    const c = new ChargeInput();
    c.begin({ x: 300, y: 50 }, 0, { x: 100, y: 100 });
    expect(c.release(10)?.aim).toEqual({ x: 200, y: -50 });
  });
  it('without a pivot the aim is measured from where you pressed', () => {
    const c = new ChargeInput();
    c.begin({ x: 100, y: 100 }, 0);
    c.update({ x: 130, y: 60 });
    expect(c.release(10)?.aim).toEqual({ x: 30, y: -40 });
  });
  it('follows a moving penguin via setPivot', () => {
    const c = new ChargeInput();
    c.begin({ x: 300, y: 100 }, 0, { x: 100, y: 100 });
    c.setPivot({ x: 200, y: 100 });
    expect(c.aim()).toEqual({ x: 100, y: 0 });
  });
  it('tiny drags count as no aim', () => {
    const c = new ChargeInput();
    c.begin({ x: 100, y: 100 }, 0);
    c.update({ x: 103, y: 104 });
    expect(c.release(100)?.aim).toEqual({ x: 0, y: 0 });
  });
  it('chargeMs is release time minus begin time', () => {
    const c = new ChargeInput();
    c.begin({ x: 0, y: 0 }, 1000);
    expect(c.chargeMs(1450)).toBe(450);
    expect(c.release(1700)?.chargeMs).toBe(700);
  });
  it('a second release returns null', () => {
    const c = new ChargeInput();
    c.begin({ x: 0, y: 0 }, 0);
    c.release(10);
    expect(c.release(20)).toBeNull();
  });
});

describe('computeZoom', () => {
  it('always shows at least the minimum world slice', () => {
    for (const [w, h] of [[390, 844], [844, 390], [1280, 720], [320, 568]] as const) {
      const z = computeZoom(w, h);
      expect(w / z).toBeGreaterThanOrEqual(VIEW_MIN_W - 0.01);
      expect(h / z).toBeGreaterThanOrEqual(VIEW_MIN_H - 0.01);
    }
  });
  it('is bounded to a sane range', () => {
    expect(computeZoom(0, 0)).toBeGreaterThan(0);
    expect(computeZoom(10000, 10000)).toBeLessThanOrEqual(3);
  });
});
