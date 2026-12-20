import { describe, it, expect } from 'vitest';
import { applyCompletion } from './unlocks';
import { defaultSave } from './store';

describe('applyCompletion', () => {
  it('normal grants both hats and no skins', () => {
    const s = applyCompletion(defaultSave(), 'normal', 600000);
    expect(s.hats).toEqual(['beanie', 'crown']);
    expect(s.skins).toEqual(['classic']);
  });
  it('hardcore grants hats and all skins', () => {
    const s = applyCompletion(defaultSave(), 'hardcore', 900000);
    expect(s.hats).toEqual(['beanie', 'crown']);
    expect(s.skins).toEqual(['classic', 'mint', 'lilac', 'golden']);
  });
  it('faster time replaces best, slower does not', () => {
    const a = applyCompletion(defaultSave(), 'normal', 500);
    expect(applyCompletion(a, 'normal', 400).best.normal).toBe(400);
    expect(applyCompletion(a, 'normal', 600).best.normal).toBe(500);
  });
  it('does not mutate its input', () => {
    const base = defaultSave();
    const snapshot = JSON.stringify(base);
    applyCompletion(base, 'hardcore', 1);
    expect(JSON.stringify(base)).toBe(snapshot);
  });
});
