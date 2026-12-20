import { describe, it, expect } from 'vitest';
import { COLORS, FONT_DISPLAY, FONT_BODY } from './theme';

describe('theme', () => {
  it('uses the Mochi ink and pink values', () => {
    expect(COLORS.ink).toBe(0x34426b);
    expect(COLORS.pink).toBe(0xffb5c8);
  });
  it('exposes only numeric colors', () => {
    for (const v of Object.values(COLORS)) expect(typeof v).toBe('number');
  });
  it('names the two fonts', () => {
    expect(FONT_DISPLAY).toBe('Baloo 2');
    expect(FONT_BODY).toBe('Nunito');
  });
});
