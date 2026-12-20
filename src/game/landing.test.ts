import { describe, it, expect } from 'vitest';
import { predictLanding } from './landing';
import type { Platform } from './level/types';

const plat = (x: number, y: number, w = 200): Platform => ({ x, y, w, h: 36, kind: 'snow' });

describe('predictLanding', () => {
  it('lands back on the same platform after a straight hop', () => {
    const ground = plat(0, 0, 1000);
    const hit = predictLanding({ x: 500, y: -14 }, { vx: 0, vy: -8 }, [ground]);
    expect(hit).not.toBeNull();
    expect(hit!.x).toBeCloseTo(500, 5);
    expect(hit!.y).toBe(0);
  });
  it('finds the ledge ahead and above', () => {
    const ground = plat(0, 0, 1000);
    const ledge = plat(560, -90, 200);
    const hit = predictLanding({ x: 500, y: -14 }, { vx: 3, vy: -8 }, [ground, ledge]);
    expect(hit?.y).toBe(-90);
    expect(hit!.x).toBeGreaterThanOrEqual(560);
  });
  it('does not land on a platform while still rising through it', () => {
    const ground = plat(0, 0, 1000);
    const ceiling = plat(450, -60, 200);
    const hit = predictLanding({ x: 500, y: -14 }, { vx: 0, vy: -14 }, [ground, ceiling]);
    expect(hit?.y).toBe(-60);
    const slow = predictLanding({ x: 500, y: -14 }, { vx: 0, vy: -3 }, [ground, ceiling]);
    expect(slow?.y).toBe(0);
  });
  it('returns null when there is nothing to land on', () => {
    expect(predictLanding({ x: 500, y: -14 }, { vx: 3, vy: -8 }, [])).toBeNull();
    expect(predictLanding({ x: 500, y: -14 }, { vx: 12, vy: -3 }, [plat(0, 0, 100)])).toBeNull();
  });
  it('ignores platforms it only grazes outside their width', () => {
    const miss = predictLanding({ x: 500, y: -14 }, { vx: 6, vy: -8 }, [plat(0, 0, 300)]);
    expect(miss).toBeNull();
  });
});
