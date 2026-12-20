import type { ClientMsg, PlayerInfo, ServerMsg } from './protocol';
import type { Mode } from '../save/types';
import { roomsBase, roomsWsUrl } from './config';

export type JoinFailure = 'not-found' | 'full' | 'network';
export class JoinError extends Error {
  constructor(readonly reason: JoinFailure) {
    super(reason);
  }
}

export type Look = Pick<Extract<ClientMsg, { t: 'join' }>, 'skin' | 'hat'>;

const CONNECT_TIMEOUT_MS = 8000;

export class NetClient {
  id = '';
  host = false;
  players: PlayerInfo[] = [];
  mode: Mode = 'normal';
  ropy = false;
  onMessage: ((m: ServerMsg) => void) | null = null;
  onClose: (() => void) | null = null;
  private ws: WebSocket | null = null;
  private closing = false;

  static available(): boolean {
    return roomsBase() !== null;
  }

  static async createRoom(): Promise<string> {
    const base = roomsBase();
    if (!base) throw new JoinError('network');
    try {
      const res = await fetch(`${base}/room/new`, { method: 'POST' });
      if (!res.ok) throw new JoinError('network');
      const body = (await res.json()) as { code?: string };
      if (!body.code) throw new JoinError('network');
      return body.code;
    } catch (e) {
      throw e instanceof JoinError ? e : new JoinError('network');
    }
  }

  private static async exists(code: string): Promise<boolean> {
    const base = roomsBase();
    if (!base) throw new JoinError('network');
    try {
      const res = await fetch(`${base}/room/${code}/exists`);
      return res.ok;
    } catch {
      throw new JoinError('network');
    }
  }

  async connect(code: string, name: string, look: Look): Promise<void> {
    if (!(await NetClient.exists(code))) throw new JoinError('not-found');
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(roomsWsUrl(code));
      this.ws = ws;
      let settled = false;
      const fail = (reason: JoinFailure) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { ws.close(); } catch { /* already closed */ }
        reject(new JoinError(reason));
      };
      const timer = setTimeout(() => fail('network'), CONNECT_TIMEOUT_MS);
      ws.onopen = () => ws.send(JSON.stringify({ t: 'join', name, ...look } satisfies ClientMsg));
      ws.onerror = () => fail('network');
      ws.onclose = () => {
        if (!settled) return fail('network');
        if (!this.closing) this.onClose?.();
      };
      ws.onmessage = (ev) => {
        let msg: ServerMsg;
        try { msg = JSON.parse(String(ev.data)) as ServerMsg; } catch { return; }
        if (!settled) {
          if (msg.t === 'welcome') {
            settled = true;
            clearTimeout(timer);
            this.id = msg.id;
            this.host = msg.host;
            this.players = msg.players;
            this.mode = msg.mode;
            this.ropy = msg.ropy;
            resolve();
          } else if (msg.t === 'error') {
            fail(msg.code === 'full' ? 'full' : 'network');
          }
          return;
        }
        this.track(msg);
        this.onMessage?.(msg);
      };
    });
  }

  /** Keeps the cached room state in step with what the server announces. */
  private track(msg: ServerMsg): void {
    if (msg.t === 'players') this.players = msg.players;
    else if (msg.t === 'settings') {
      this.mode = msg.mode;
      this.ropy = msg.ropy;
    }
  }

  send(msg: ClientMsg): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  close(): void {
    this.closing = true;
    this.onMessage = null;
    this.onClose = null;
    try { this.ws?.close(1000, 'leaving'); } catch { /* already closed */ }
    this.ws = null;
  }
}
