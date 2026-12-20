import { describe, it, expect } from 'vitest';
import { drawPenguin } from './penguin-art';
import { drawPlatform } from './platform-art';
import { PROP_DRAWERS, drawProp } from './props';
import { skyAt, mixColor } from './sky';
import { getLevel } from '../game/level/zones';
import type { HatId, SkinId } from '../save/types';

type Recorder = { calls: number } & Record<string, unknown>;
const recorder = (): Recorder => {
  const state = { calls: 0 };
  const proxy: unknown = new Proxy(state, {
    get: (t, k) => (k === 'calls' ? t.calls : () => { t.calls++; return proxy; }),
  });
  return proxy as Recorder;
};

const SKINS: SkinId[] = ['classic', 'mint', 'lilac', 'golden'];
const HATS: (HatId | null)[] = [null, 'beanie', 'crown'];

describe('art', () => {
  it('draws every skin and hat combination', () => {
    for (const skin of SKINS) {
      for (const hat of HATS) {
        const r = recorder();
        drawPenguin(r as never, { skin, hat }, { squashX: 1, squashY: 1, facing: 1, charge: 0 });
        expect(r.calls).toBeGreaterThan(10);
      }
    }
  });
  it('has a drawer for every prop kind used by the level', () => {
    const used = new Set(getLevel('normal').flatMap((z) => z.props.map((p) => p.kind)));
    for (const kind of used) expect(Object.keys(PROP_DRAWERS)).toContain(kind);
    for (const kind of Object.keys(PROP_DRAWERS)) {
      const r = recorder();
      drawProp(r as never, kind as never, 10, 10);
      expect(r.calls).toBeGreaterThan(3);
    }
  });
  it('draws every platform kind', () => {
    for (const kind of ['snow', 'ice', 'crumble', 'slope', 'ground'] as const) {
      const r = recorder();
      drawPlatform(r as never, { w: 200, h: 36, kind });
      expect(r.calls).toBeGreaterThan(3);
    }
  });
  it('sky starts at the first zone color and ends at the summit color', () => {
    const zones = getLevel('normal');
    expect(skyAt(zones, 100)).toBe(zones[0]!.palette.sky);
    expect(skyAt(zones, -99999)).toBe(zones[5]!.palette.sky);
  });
  it('sky blends between zones', () => {
    const zones = getLevel('normal');
    const a = zones[1]!.platforms[0]!.y;
    const b = zones[2]!.platforms[0]!.y;
    const mid = skyAt(zones, (a + b) / 2);
    expect(mid).not.toBe(zones[1]!.palette.sky);
    expect(mid).not.toBe(zones[2]!.palette.sky);
    expect(mixColor(0x000000, 0xffffff, 0.5)).toBe(0x808080);
  });
});
