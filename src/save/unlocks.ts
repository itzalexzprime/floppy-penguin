import type { HatId, Mode, SaveData, SkinId } from './types';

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
  };
}
