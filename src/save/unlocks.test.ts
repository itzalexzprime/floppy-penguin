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

import { equipHat, equipSkin, lockHint, rename } from './unlocks';

describe('equipping', () => {
  it('equips an unlocked hat and refuses a locked one', () => {
    const unlocked = applyCompletion(defaultSave(), 'normal', 1);
    expect(equipHat(unlocked, 'crown').equipped.hat).toBe('crown');
    expect(equipHat(defaultSave(), 'crown').equipped.hat).toBeNull();
  });
  it('can remove the hat with null', () => {
    const s = equipHat(applyCompletion(defaultSave(), 'normal', 1), 'beanie');
    expect(equipHat(s, null).equipped.hat).toBeNull();
  });
  it('refuses locked skins, accepts classic', () => {
    expect(equipSkin(defaultSave(), 'mint').equipped.skin).toBe('classic');
    const hc = applyCompletion(defaultSave(), 'hardcore', 1);
    expect(equipSkin(hc, 'golden').equipped.skin).toBe('golden');
  });
  it('explains how to unlock each item', () => {
    expect(lockHint('hat')).toBe('Finish Normal to unlock');
    expect(lockHint('skin')).toBe('Finish Hardcore to unlock');
  });
  it('renames with sanitizing and rejects empty', () => {
    expect(rename(defaultSave(), '  Pip  ')?.username).toBe('Pip');
    expect(rename(defaultSave(), '   ')).toBeNull();
  });
});
