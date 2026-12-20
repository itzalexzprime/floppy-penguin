import { describe, it, expect } from 'vitest';
import { loadSave, writeSave, defaultSave } from './store';

const mem = (initial?: string | null) => {
  let value: string | null = initial ?? null;
  return {
    getItem: () => value,
    setItem: (_k: string, v: string) => { value = v; },
    peek: () => value,
  };
};

describe('save store', () => {
  it('returns defaults for null storage', () => {
    expect(loadSave(mem(null))).toEqual(defaultSave());
  });
  it('returns defaults for invalid json', () => {
    expect(loadSave(mem('{not json'))).toEqual(defaultSave());
  });
  it('returns defaults for a different version', () => {
    expect(loadSave(mem('{"v":99}'))).toEqual(defaultSave());
  });
  it('drops unknown hats and keeps valid ones', () => {
    const raw = JSON.stringify({ ...defaultSave(), hats: ['beanie', 'laser'], username: 'Pip' });
    const s = loadSave(mem(raw));
    expect(s.hats).toEqual(['beanie']);
    expect(s.username).toBe('Pip');
  });
  it('round trips through writeSave', () => {
    const m = mem();
    const s = { ...defaultSave(), username: 'Pip', muted: true };
    writeSave(m, s);
    expect(loadSave(m)).toEqual(s);
  });
  it('survives storage that throws', () => {
    const bad = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(loadSave(bad)).toEqual(defaultSave());
    expect(() => writeSave(bad, defaultSave())).not.toThrow();
  });
});

describe('stored username hygiene', () => {
  it('cleans a hand-edited blank or padded name on load', () => {
    const blank = JSON.stringify({ ...defaultSave(), username: '   ' });
    expect(loadSave(mem(blank)).username).toBe('');
    const padded = JSON.stringify({ ...defaultSave(), username: '  Pip\u0000  ' });
    expect(loadSave(mem(padded)).username).toBe('Pip');
  });
});
