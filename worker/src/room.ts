import { DurableObject } from 'cloudflare:workers';
import { parseClientMsg, type ClientMsg, type ServerMsg } from '../../src/net/protocol';
import { RoomState } from './room-state';

const UNUSED_ROOM_MS = 10 * 60 * 1000;

export interface Env {
  ROOMS: DurableObjectNamespace<Room>;
}

/** One game room. Not hibernating: a room only lives while players are connected. */
export class Room extends DurableObject<Env> {
  private state = new RoomState();
  private readonly ids = new Map<WebSocket, string>();
  private readonly sockets = new Map<string, WebSocket>();

  /** Called by the Worker when it creates a code. Returns false if the code is taken. */
  async init(): Promise<boolean> {
    if (await this.ctx.storage.get('created')) return false;
    await this.ctx.storage.put('created', Date.now());
    this.state = new RoomState();
    this.ids.clear();
    this.sockets.clear();
    await this.ctx.storage.setAlarm(Date.now() + UNUSED_ROOM_MS);
    return true;
  }

  /** An unused room expires so abandoned codes do not pile up. */
  async alarm(): Promise<void> {
    if (this.sockets.size === 0) await this.ctx.storage.deleteAll();
  }

  async exists(): Promise<boolean> {
    return (await this.ctx.storage.get('created')) !== undefined;
  }

  async fetch(request: Request): Promise<Response> {
    if (!(await this.ctx.storage.get('created'))) return new Response('No such room', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected websocket', { status: 426 });
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    server.accept();
    server.addEventListener('message', (ev) => this.onMessage(server, ev.data));
    server.addEventListener('close', () => this.onClose(server));
    server.addEventListener('error', () => this.onClose(server));
    return new Response(null, { status: 101, webSocket: client });
  }

  private send(ws: WebSocket | undefined, msg: ServerMsg): void {
    try {
      ws?.send(JSON.stringify(msg));
    } catch {
      // peer already gone; its close handler cleans up
    }
  }

  private broadcast(msg: ServerMsg, except?: string): void {
    for (const [id, ws] of this.sockets) if (id !== except) this.send(ws, msg);
  }

  private onMessage(ws: WebSocket, raw: string | ArrayBuffer): void {
    if (typeof raw !== 'string') return this.send(ws, { t: 'error', code: 'bad-msg' });
    const msg = parseClientMsg(raw);
    if (!msg) return this.send(ws, { t: 'error', code: 'bad-msg' });

    const id = this.ids.get(ws);
    if (!id) return this.handleJoin(ws, msg);
    if (!this.state.allow(id, Date.now())) return;
    this.handleJoined(id, msg);
  }

  private handleJoin(ws: WebSocket, msg: ClientMsg): void {
    if (msg.t !== 'join') return this.send(ws, { t: 'error', code: 'bad-msg' });
    const id = crypto.randomUUID().slice(0, 8);
    const res = this.state.join(id, msg.name, { skin: msg.skin, hat: msg.hat });
    if (!res.ok) {
      this.send(ws, { t: 'error', code: res.code });
      ws.close(1008, 'room unavailable');
      return;
    }
    this.ids.set(ws, id);
    this.sockets.set(id, ws);
    this.send(ws, {
      t: 'welcome', id, host: res.peer.host, players: this.state.players(),
      mode: this.state.settings.mode, ropy: this.state.settings.ropy,
    });
    this.broadcast({ t: 'players', players: this.state.players() }, id);
  }

  private handleJoined(id: string, msg: ClientMsg): void {
    const hostId = this.state.hostId();
    switch (msg.t) {
      case 'input':
        if (hostId && id !== hostId) this.send(this.sockets.get(hostId), { t: 'relay', from: id, data: msg });
        break;
      case 'settings':
        if (this.state.setSettings(id, msg.mode, msg.ropy)) this.broadcast({ t: 'settings', mode: msg.mode, ropy: msg.ropy });
        break;
      case 'start':
        if (this.state.start(id)) this.broadcast({ t: 'start' });
        break;
      case 'snapshot':
      case 'event':
        if (id === hostId) this.broadcast({ t: 'relay', from: id, data: msg }, id);
        break;
      default:
        break;
    }
  }

  private onClose(ws: WebSocket): void {
    const id = this.ids.get(ws);
    if (!id) return;
    this.ids.delete(ws);
    this.sockets.delete(id);
    const res = this.state.leave(id);
    if (res.hostLeft) {
      this.broadcast({ t: 'host-left' });
      for (const peer of [...this.sockets.values()]) {
        try { peer.close(1000, 'host left'); } catch { /* already closed */ }
      }
      this.ids.clear();
      this.sockets.clear();
    } else if (res.players.length > 0) {
      this.broadcast({ t: 'players', players: res.players });
    }
    if (this.sockets.size === 0) void this.ctx.storage.deleteAll();
  }
}
