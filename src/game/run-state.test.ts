import { describe, it, expect } from 'vitest';
import { RunState, zoneIndexAt } from './run-state';
import { getLevel } from './level/zones';

const zones = getLevel('normal');

describe('RunState', () => {
  it('normal respawns at the latest reached checkpoint', () => {
    const r = new RunState('normal', zones, 0);
    expect(r.respawnPoint()).toEqual(r.startPoint);
    r.reachZone(2);
    expect(r.respawnPoint()).toEqual(zones[2]!.checkpoint);
  });
  it('hardcore always respawns at the start', () => {
    const r = new RunState('hardcore', zones, 0);
    r.reachZone(3);
    expect(r.respawnPoint()).toEqual(r.startPoint);
  });
  it('reaching an earlier zone never lowers progress', () => {
    const r = new RunState('normal', zones, 0);
    r.reachZone(3);
    r.reachZone(1);
    expect(r.zoneReached).toBe(3);
  });
  it('reachZone reports only a newly reached zone', () => {
    const r = new RunState('normal', zones, 0);
    expect(r.reachZone(1)).toBe(true);
    expect(r.reachZone(1)).toBe(false);
  });
  it('onSummit returns elapsed time once', () => {
    const r = new RunState('normal', zones, 1000);
    expect(r.onSummit(61000)).toEqual({ timeMs: 60000 });
    expect(r.onSummit(99000)).toBeNull();
  });
  it('normal asks to respawn after a long fall below the checkpoint', () => {
    const r = new RunState('normal', zones, 0);
    r.reachZone(2);
    const cp = zones[2]!.checkpoint;
    expect(r.shouldRespawn(cp.y + 100)).toBe(false);
    expect(r.shouldRespawn(cp.y + 900)).toBe(true);
  });
  it('hardcore never asks to respawn', () => {
    const r = new RunState('hardcore', zones, 0);
    expect(r.shouldRespawn(99999)).toBe(false);
  });
  it('zoneIndexAt finds the highest zone started', () => {
    expect(zoneIndexAt(zones, 0)).toBe(0);
    expect(zoneIndexAt(zones, zones[3]!.platforms[0]!.y - 14)).toBe(3);
    expect(zoneIndexAt(zones, zones[3]!.platforms[0]!.y + 200)).toBe(2);
  });
});
