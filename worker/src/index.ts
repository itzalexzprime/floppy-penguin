import { isRoomCode, makeRoomCode } from '../../src/net/protocol';
import { Room, type Env } from './room';

export { Room };

const ALLOWED_ORIGINS = ['https://itzalexzprime.github.io', 'http://localhost:5173', 'http://127.0.0.1:5173'];

function corsHeaders(origin: string | null): Record<string, string> {
  if (!origin || !ALLOWED_ORIGINS.includes(origin)) return {};
  return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', Vary: 'Origin' };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    const cors = corsHeaders(origin);
    if (origin && !cors['Access-Control-Allow-Origin']) return new Response('Origin not allowed', { status: 403 });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    if (url.pathname === '/room/new') {
      if (request.method !== 'POST') return new Response('Use POST', { status: 405, headers: cors });
      for (let attempt = 0; attempt < 8; attempt++) {
        const code = makeRoomCode(Math.random);
        if (await env.ROOMS.getByName(code).init()) {
          return Response.json({ code }, { headers: cors });
        }
      }
      return new Response('Could not make a room', { status: 503, headers: cors });
    }

    const existsMatch = /^\/room\/([A-Za-z]{4})\/exists$/.exec(url.pathname);
    if (existsMatch) {
      const code = existsMatch[1]!.toUpperCase();
      const found = isRoomCode(code) && (await env.ROOMS.getByName(code).exists());
      return new Response(found ? 'yes' : 'no', { status: found ? 200 : 404, headers: cors });
    }

    const match = /^\/room\/([A-Za-z]{4})$/.exec(url.pathname);
    if (match) {
      const code = match[1]!.toUpperCase();
      if (!isRoomCode(code)) return new Response('Bad code', { status: 404, headers: cors });
      return env.ROOMS.getByName(code).fetch(request);
    }
    return new Response('Floppy Penguin rooms', { status: 200, headers: cors });
  },
};
