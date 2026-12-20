import { sanitizeUsername } from '../save/username';
import type { HatId, Mode, SkinId } from '../save/types';

export const MAX_MSG_BYTES = 2048;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const MAX_CHARGE_MS = 2000;
const SKINS: readonly SkinId[] = ['classic', 'mint', 'lilac', 'golden'];
const HATS: readonly HatId[] = ['beanie', 'crown'];

export type PlayerInfo = { id: string; name: string; host: boolean; skin: SkinId; hat: HatId | null };
export type Aim = { x: number; y: number };

export type ClientMsg =
  | { t: 'join'; name: string; skin: SkinId; hat: HatId | null }
  | { t: 'input'; seq: number; kind: 'jump' | 'double'; chargeMs: number; aim: Aim }
  | { t: 'settings'; mode: Mode; ropy: boolean }
  | { t: 'start' }
  | { t: 'snapshot'; data: Record<string, unknown> }
  | { t: 'event'; name: string; data?: unknown };

export type ErrorCode = 'full' | 'not-found' | 'bad-msg';

export type ServerMsg =
  | { t: 'welcome'; id: string; host: boolean; players: PlayerInfo[]; mode: Mode; ropy: boolean }
  | { t: 'players'; players: PlayerInfo[] }
  | { t: 'settings'; mode: Mode; ropy: boolean }
  | { t: 'start' }
  | { t: 'relay'; from: string; data: unknown }
  | { t: 'host-left' }
  | { t: 'error'; code: ErrorCode };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function parseClientMsg(raw: string, limit = MAX_MSG_BYTES): ClientMsg | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > limit) return null;
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObj(m) || typeof m.t !== 'string') return null;
  switch (m.t) {
    case 'join': {
      if (typeof m.name !== 'string') return null;
      const name = sanitizeUsername(m.name);
      const skin = SKINS.find((s) => s === m.skin) ?? 'classic';
      const hat = HATS.find((h) => h === m.hat) ?? null;
      return name ? { t: 'join', name, skin, hat } : null;
    }
    case 'input': {
      const aim = m.aim;
      if (!isNum(m.seq) || (m.kind !== 'jump' && m.kind !== 'double') || !isNum(m.chargeMs)) return null;
      if (!isObj(aim) || !isNum(aim.x) || !isNum(aim.y)) return null;
      return {
        t: 'input',
        seq: Math.trunc(m.seq),
        kind: m.kind,
        chargeMs: Math.min(Math.max(m.chargeMs, 0), MAX_CHARGE_MS),
        aim: { x: aim.x, y: aim.y },
      };
    }
    case 'settings':
      if ((m.mode !== 'normal' && m.mode !== 'hardcore') || typeof m.ropy !== 'boolean') return null;
      return { t: 'settings', mode: m.mode, ropy: m.ropy };
    case 'start':
      return { t: 'start' };
    case 'snapshot':
      return isObj(m.data) ? { t: 'snapshot', data: m.data } : null;
    case 'event':
      return typeof m.name === 'string' && m.name.length > 0 && m.name.length <= 24 ? { t: 'event', name: m.name, data: m.data } : null;
    default:
      return null;
  }
}

export function makeRoomCode(rand: () => number): string {
  let out = '';
  for (let i = 0; i < 4; i++) out += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length) % CODE_ALPHABET.length];
  return out;
}

export function isRoomCode(s: string): boolean {
  return /^[A-HJ-NP-Z]{4}$/.test(s);
}
