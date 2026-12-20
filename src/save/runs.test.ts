import { describe, it, expect } from 'vitest';
import { defaultSave, loadSave, writeSave } from './store';
import { saveRun, clearRun, runMetres } from './runs';
import { applyCompletion } from './unlocks';

const mem = (initial?: string | null) => {
  let value: string | null = initial ?? null;
  return { getItem: () => value, setItem: (_k: string, v: string) => { value = v; } };
};

const run = { x: 420, y: -3400, zone: 2, elapsedMs: 123456 };

describe('run saves', () => {
  it('start empty', () => {
    expect(defaultSave().runs).toEqual({ normal: null, hardcore: null });
  });
  it('saveRun stores one mode without touching the other or mutating the input', () => {
    const base = defaultSave();
    const next = saveRun(base, 'normal', run);
    expect(next.runs.normal).toEqual(run);
    expect(next.runs.hardcore).toBeNull();
    expect(base.runs.normal).toBeNull();
  });
  it('clearRun removes it', () => {
    expect(clearRun(saveRun(defaultSave(), 'hardcore', run), 'hardcore').runs.hardcore).toBeNull();
  });
  it('round trips through storage', () => {
    const m = mem();
    writeSave(m, saveRun(defaultSave(), 'normal', run));
    expect(loadSave(m).runs.normal).toEqual(run);
  });
  it('loads older saves that have no runs field', () => {
    const { runs: _runs, ...old } = defaultSave();
    expect(loadSave(mem(JSON.stringify(old))).runs).toEqual({ normal: null, hardcore: null });
  });
  it('drops corrupt or out-of-range runs', () => {
    const bad = JSON.stringify({
      ...defaultSave(),
      runs: { normal: { x: 'a', y: -5, zone: 1, elapsedMs: 5 }, hardcore: { x: 5000, y: -10, zone: 1, elapsedMs: 5 } },
    });
    expect(loadSave(mem(bad)).runs).toEqual({ normal: null, hardcore: null });
    const upward = JSON.stringify({ ...defaultSave(), runs: { normal: { x: 500, y: 300, zone: 1, elapsedMs: 5 }, hardcore: null } });
    expect(loadSave(mem(upward)).runs.normal).toBeNull();
  });
  it('finishing a mode clears its saved run', () => {
    const s = saveRun(saveRun(defaultSave(), 'normal', run), 'hardcore', run);
    const done = applyCompletion(s, 'normal', 1000);
    expect(done.runs.normal).toBeNull();
    expect(done.runs.hardcore).toEqual(run);
  });
  it('runMetres converts height at 40 px per metre', () => {
    expect(runMetres(run)).toBe(85);
  });
});
