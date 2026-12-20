import { describe, it, expect } from 'vitest';
import { makeSafeStorage } from './storage';

describe('makeSafeStorage', () => {
  it('uses the real storage when it works', () => {
    const real = new Map<string, string>();
    const s = makeSafeStorage(() => ({ getItem: (k) => real.get(k) ?? null, setItem: (k, v) => void real.set(k, v) }));
    s.setItem('a', '1');
    expect(real.get('a')).toBe('1');
    expect(s.getItem('a')).toBe('1');
  });
  it('falls back to memory when storage access throws', () => {
    const s = makeSafeStorage(() => { throw new Error('SecurityError'); });
    expect(s.getItem('a')).toBeNull();
    s.setItem('a', '1');
    expect(s.getItem('a')).toBe('1');
  });
  it('falls back to memory when setItem throws', () => {
    const s = makeSafeStorage(() => ({ getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); } }));
    expect(() => s.setItem('a', '1')).not.toThrow();
    expect(s.getItem('a')).toBe('1');
  });
});
