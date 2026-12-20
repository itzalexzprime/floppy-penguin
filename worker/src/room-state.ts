import type { PlayerInfo } from '../../src/net/protocol';
import type { HatId, SkinId } from '../../src/save/types';

export type Look = { skin: SkinId; hat: HatId | null };

export type Mode = 'normal' | 'hardcore';
type JoinResult = { ok: true; peer: PlayerInfo } | { ok: false; code: 'full' };

const MAX_PLAYERS = 4;
const BUCKET_CAPACITY = 60;
const REFILL_PER_SEC = 40;

/** Pure room bookkeeping: who is in, who hosts, current settings. The Durable Object only does I/O. */
export class RoomState {
  settings: { mode: Mode; ropy: boolean } = { mode: 'normal', ropy: false };
  started = false;
  private peers: PlayerInfo[] = [];
  private buckets = new Map<string, { tokens: number; last: number }>();

  players(): PlayerInfo[] {
    return this.peers.map((p) => ({ ...p }));
  }

  hostId(): string | null {
    return this.peers.find((p) => p.host)?.id ?? null;
  }

  join(id: string, name: string, look: Look = { skin: 'classic', hat: null }): JoinResult {
    if (this.started || this.peers.length >= MAX_PLAYERS || this.peers.some((p) => p.id === id)) {
      return { ok: false, code: 'full' };
    }
    const peer: PlayerInfo = { id, name, host: this.peers.length === 0, skin: look.skin, hat: look.hat };
    this.peers.push(peer);
    return { ok: true, peer: { ...peer } };
  }

  leave(id: string): { hostLeft: boolean; players: PlayerInfo[] } {
    const leaving = this.peers.find((p) => p.id === id);
    this.peers = this.peers.filter((p) => p.id !== id);
    this.buckets.delete(id);
    return { hostLeft: leaving?.host === true, players: this.players() };
  }

  setSettings(from: string, mode: Mode, ropy: boolean): boolean {
    if (from !== this.hostId() || this.started) return false;
    this.settings = { mode, ropy };
    return true;
  }

  start(from: string): boolean {
    if (from !== this.hostId() || this.started || this.peers.length < 2) return false;
    this.started = true;
    return true;
  }

  /** Token bucket per connection so one client cannot flood the room. */
  allow(id: string, nowMs: number): boolean {
    const b = this.buckets.get(id) ?? { tokens: BUCKET_CAPACITY, last: nowMs };
    b.tokens = Math.min(BUCKET_CAPACITY, b.tokens + ((nowMs - b.last) / 1000) * REFILL_PER_SEC);
    b.last = nowMs;
    const ok = b.tokens >= 1;
    if (ok) b.tokens -= 1;
    this.buckets.set(id, b);
    return ok;
  }
}
