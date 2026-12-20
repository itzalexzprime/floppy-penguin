import type { HatId, Mode, SaveData, SkinId } from './types';
import { sanitizeUsername } from './username';

const ALL_HATS: HatId[] = ['beanie', 'crown'];
const ALL_SKINS: SkinId[] = ['classic', 'mint', 'lilac', 'golden'];

export function applyCompletion(save: SaveData, mode: Mode, timeMs: number): SaveData {
  const prev = save.best[mode];
  const best = prev === null || timeMs < prev ? timeMs : prev;
  return {
    ...save,
    hats: ALL_HATS,
    skins: mode === 'hardcore' ? ALL_SKINS : save.skins,
    best: { ...save.best, [mode]: best },
    runs: { ...save.runs, [mode]: null },
  };
}

export function equipHat(save: SaveData, hat: HatId | null): SaveData {
  if (hat !== null && !save.hats.includes(hat)) return save;
  return { ...save, equipped: { ...save.equipped, hat } };
}

export function equipSkin(save: SaveData, skin: SkinId): SaveData {
  if (!save.skins.includes(skin)) return save;
  return { ...save, equipped: { ...save.equipped, skin } };
}

export function lockHint(kind: 'hat' | 'skin'): string {
  return kind === 'hat' ? 'Finish Normal to unlock' : 'Finish Hardcore to unlock';
}

export function rename(save: SaveData, raw: string): SaveData | null {
  const name = sanitizeUsername(raw);
  return name === null ? null : { ...save, username: name };
}
