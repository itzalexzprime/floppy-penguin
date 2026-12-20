import { describe, it, expect } from 'vitest';
import { getLevel } from './zones';
import { validateLevel } from './validate';
import type { Zone } from './types';

const zone = (platforms: Zone['platforms'], props: Zone['props'] = []): Zone => ({
  id: 'foothills',
  palette: { sky: 0, far: 0, mid: 0, near: 0 },
  platforms,
  props,
  hazards: [],
  checkpoint: { x: 0, y: 0 },
});

describe('level validation', () => {
  it('normal level is valid', () => {
    expect(validateLevel(getLevel('normal'), 'normal')).toEqual([]);
  });
  it('hardcore level is valid', () => {
    expect(validateLevel(getLevel('hardcore'), 'hardcore')).toEqual([]);
  });
  it('has six zones in order', () => {
    expect(getLevel('normal').map((z) => z.id)).toEqual(['foothills', 'shore', 'caves', 'ridge', 'crystal', 'summit']);
  });
  it('is tall enough for a long climb', () => {
    const zs = getLevel('normal');
    const top = Math.min(...zs.flatMap((z) => z.platforms.map((p) => p.y)));
    expect(top).toBeLessThan(-9000);
  });
  it('is 600 to 700 metres tall in both modes (40 px per metre)', () => {
    for (const mode of ['normal', 'hardcore'] as const) {
      const top = Math.min(...getLevel(mode).flatMap((z) => z.platforms.map((p) => p.y)));
      const metres = -top / 40;
      expect(metres).toBeGreaterThanOrEqual(600);
      expect(metres).toBeLessThanOrEqual(700);
    }
  });
  it('hardcore climbs the same number of platforms with larger gaps', () => {
    const n = getLevel('normal').flatMap((z) => z.platforms);
    const h = getLevel('hardcore').flatMap((z) => z.platforms);
    expect(h.length).toBe(n.length);
  });
  it('reports an unreachable gap', () => {
    const errs = validateLevel(
      [zone([
        { x: 0, y: 0, w: 200, h: 36, kind: 'snow' },
        { x: 900, y: -100, w: 100, h: 36, kind: 'snow' },
      ])],
      'normal',
    );
    expect(errs.some((e) => e.includes('unreachable'))).toBe(true);
  });
  it('reports a tall empty stretch with no props', () => {
    const errs = validateLevel(
      [zone([
        { x: 100, y: 0, w: 200, h: 36, kind: 'snow' },
        { x: 250, y: -100, w: 200, h: 36, kind: 'snow' },
        { x: 100, y: -200, w: 200, h: 36, kind: 'snow' },
        { x: 250, y: -300, w: 200, h: 36, kind: 'snow' },
        { x: 100, y: -400, w: 200, h: 36, kind: 'snow' },
        { x: 250, y: -500, w: 200, h: 36, kind: 'snow' },
      ], [{ kind: 'pine', x: 150, y: 0 }])],
      'normal',
    );
    expect(errs.some((e) => e.includes('empty'))).toBe(true);
  });
  it('reports platforms outside the world width', () => {
    const errs = validateLevel([zone([{ x: -50, y: 0, w: 100, h: 36, kind: 'snow' }])], 'normal');
    expect(errs.some((e) => e.includes('bounds'))).toBe(true);
  });
});
