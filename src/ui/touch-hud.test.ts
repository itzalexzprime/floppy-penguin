import { describe, it, expect } from 'vitest';
import { layoutHud, orientationOf } from './touch-hud';

const inside = (r: { x: number; y: number; w: number; h: number }, vw: number, vh: number) =>
  r.x >= 0 && r.y >= 0 && r.x + r.w <= vw && r.y + r.h <= vh;

describe('layoutHud', () => {
  for (const [w, h] of [[390, 844], [844, 390], [1280, 720], [320, 568]] as const) {
    it(`keeps buttons inside and at least 44px at ${w}x${h}`, () => {
      const l = layoutHud(w, h, 20);
      for (const r of [l.pauseBtn, l.muteBtn]) {
        expect(inside(r, w, h)).toBe(true);
        expect(r.w).toBeGreaterThanOrEqual(44);
        expect(r.h).toBeGreaterThanOrEqual(44);
      }
    });
  }
  it('does not overlap the two buttons', () => {
    const l = layoutHud(390, 844, 0);
    expect(l.muteBtn.x + l.muteBtn.w).toBeLessThanOrEqual(l.pauseBtn.x);
  });
  it('respects the safe-area inset', () => {
    const l = layoutHud(844, 390, 47);
    expect(l.pauseBtn.y).toBeGreaterThanOrEqual(47);
    expect(l.pauseBtn.x + l.pauseBtn.w).toBeLessThanOrEqual(844 - 47);
  });
});

describe('orientationOf', () => {
  it('detects portrait and landscape', () => {
    expect(orientationOf(390, 844)).toBe('portrait');
    expect(orientationOf(844, 390)).toBe('landscape');
  });
});
