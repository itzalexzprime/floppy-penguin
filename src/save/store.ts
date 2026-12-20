import type { HatId, RunSave, SaveData, SkinId } from './types';
import { sanitizeUsername } from './username';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export const SAVE_KEY = 'fp1:save';
const HATS: readonly HatId[] = ['beanie', 'crown'];
const SKINS: readonly SkinId[] = ['classic', 'mint', 'lilac', 'golden'];

export function defaultSave(): SaveData {
  return {
    v: 1,
    username: '',
    muted: false,
    hats: [],
    skins: ['classic'],
    equipped: { hat: null, skin: 'classic' },
    best: { normal: null, hardcore: null },
    runs: { normal: null, hardcore: null },
  };
}

const onlyKnown = <T extends string>(value: unknown, known: readonly T[]): T[] =>
  Array.isArray(value) ? known.filter((k) => value.includes(k)) : [];

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function parseRun(v: unknown): RunSave | null {
  if (typeof v !== 'object' || v === null) return null;
  const r = v as Record<string, unknown>;
  if (!num(r.x) || !num(r.y) || !num(r.zone) || !num(r.elapsedMs)) return null;
  if (r.x < 0 || r.x > 1000 || r.y > 0 || r.y < -30000) return null;
  if (!Number.isInteger(r.zone) || r.zone < 0 || r.zone > 5 || r.elapsedMs < 0 || r.elapsedMs > 1e9) return null;
  return { x: r.x, y: r.y, zone: r.zone, elapsedMs: r.elapsedMs };
}

const timeOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);

export function loadSave(storage: StorageLike): SaveData {
  const base = defaultSave();
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return base;
    const data = JSON.parse(raw) as Partial<SaveData> | null;
    if (!data || data.v !== 1) return base;
    const hats = onlyKnown<HatId>(data.hats, HATS);
    const skins = onlyKnown<SkinId>(data.skins, SKINS);
    if (!skins.includes('classic')) skins.unshift('classic');
    const hat = data.equipped?.hat;
    const skin = data.equipped?.skin;
    return {
      v: 1,
      username: typeof data.username === 'string' ? (sanitizeUsername(data.username) ?? '') : '',
      muted: data.muted === true,
      hats,
      skins,
      equipped: {
        hat: hat && hats.includes(hat) ? hat : null,
        skin: skin && skins.includes(skin) ? skin : 'classic',
      },
      best: { normal: timeOrNull(data.best?.normal), hardcore: timeOrNull(data.best?.hardcore) },
      runs: { normal: parseRun(data.runs?.normal), hardcore: parseRun(data.runs?.hardcore) },
    };
  } catch {
    return base;
  }
}

export function writeSave(storage: StorageLike, data: SaveData): void {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // storage blocked or full: game keeps running with in-memory state
  }
}
