import { describe, it, expect } from 'vitest';
import { ChargeInput } from './input';
import { computeZoom } from './viewport';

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
  it('slingshot aim is the reversed drag vector', () => {
    const c = new ChargeInput();
    c.begin({ x: 100, y: 100 }, 0);
    c.update({ x: 60, y: 130 });
    expect(c.release(300)).toEqual({ chargeMs: 300, aim: { x: 40, y: -30 } });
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
  it('shows at least 900 x 720 world pixels', () => {
    expect(computeZoom(1800, 1440)).toBeCloseTo(2, 5);
    expect(390 / computeZoom(390, 844)).toBeGreaterThanOrEqual(899.99);
    expect(844 / computeZoom(390, 844)).toBeGreaterThanOrEqual(720);
    expect(computeZoom(390, 844)).toBeCloseTo(390 / 900, 5);
  });
  it('is bounded to a sane range', () => {
    expect(computeZoom(0, 0)).toBeGreaterThan(0);
    expect(computeZoom(10000, 10000)).toBeLessThanOrEqual(3);
  });
});
