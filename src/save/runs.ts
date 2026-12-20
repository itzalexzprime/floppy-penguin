import type { Mode, RunSave, SaveData } from './types';

export function saveRun(save: SaveData, mode: Mode, run: RunSave): SaveData {
  return { ...save, runs: { ...save.runs, [mode]: { ...run } } };
}

export function clearRun(save: SaveData, mode: Mode): SaveData {
  return { ...save, runs: { ...save.runs, [mode]: null } };
}

/** Height reached in metres (40 px per metre), as shown by the in-game counter. */
export function runMetres(run: RunSave): number {
  return Math.max(0, Math.round(-run.y / 40));
}
