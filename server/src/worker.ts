/**
 * The Last Cookie's server. The host serves the game's files itself; what arrives here are the sockets of the duels
 * (/ws/<room>) and a few small questions (/api/<what>).
 */
import type { Env } from './env';
import { Room } from './room';
import { ask, HERO, ID, int, isObj, json, KEY, name3, read, secret, word, words, type Obj } from './util';

export { Room };

const ROOM = /^(lobby|m-[a-z0-9]{14}|f-[A-Z2-9]{5})$/, LINK = /^([a-z0-9]{10})\.([a-z0-9]{24})$/;
/** other places the same game may be opened from */
const FRIENDS = new Set(['https://euchmob.github.io']);
const cors = (req: Request, url: URL): Record<string, string> => { const o = req.headers.get('Origin'); return o && o !== url.origin && FRIENDS.has(o) ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : {}; };
const cookie = (id: string, key: string): string => `cookie=${id}.${key}; Path=/api; Max-Age=34560000; HttpOnly; Secure; SameSite=Lax`;

async function api(req: Request, env: Env, url: URL): Promise<Response> {
  const what = url.pathname.slice(5), more = cors(req, url); if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: more });
  // the manifest of an installed game carries the way back to its owner's progress, because an installed app starts with empty storage
  if (what === 'manifest' && req.method === 'GET') {
    const base = await env.ASSETS.fetch(new Request(new URL('/manifest.webmanifest', url))); if (!base.ok) return new Response('not found', { status: 404 }); const m: unknown = await base.json(), c = url.searchParams.get('k') ?? ''; if (!isObj(m)) return new Response('not found', { status: 404 });
    m.id = '/'; m.scope = '/'; m.start_url = LINK.test(c) ? '/?k=' + c : '/'; if (Array.isArray(m.icons)) for (const i of m.icons as Obj[]) if (typeof i.src === 'string') i.src = new URL(i.src, url.origin + '/').pathname; return new Response(JSON.stringify(m), { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
  if (req.method !== 'POST') return json({ no: 'method' }, 405, more); const q = await read(req); if (!q) return json({ no: 'size' }, 413, more);
  let id = word(q.id, ID), key = word(q.key, KEY); const set: Record<string, string> = { ...more };
  if (what === 'me') {
    // who is this? By key, by a personal link, or by the cookie that survives when the browser throws the game's storage away
    const link = typeof q.link === 'string' ? LINK.exec(q.link) : null, jar = /(?:^|;\s*)cookie=([a-z0-9]{10})\.([a-z0-9]{24})/.exec(req.headers.get('Cookie') ?? ''), card = { name: Array.isArray(q.name) ? name3(q.name) : null, face: word(q.face, HERO) }; let r: Obj = { no: 'none' };
    if (id && key) r = await ask(env, 'p-' + id, 'player', 'auth', { key, ...card }); if (!isObj(r.p) && link) { id = link[1]!; key = ''; r = await ask(env, 'p-' + id, 'player', 'auth', { link: link[2]! }); if (isObj(r.p)) key = String(r.key); }
    if (!isObj(r.p) && jar && !q.fresh) { id = jar[1]!; key = jar[2]!; r = await ask(env, 'p-' + id, 'player', 'auth', { key }); }
    if (!isObj(r.p) && q.make) { const free = await ask(env, 'league', 'league', 'room', { by: req.headers.get('CF-Connecting-IP') ?? '' }); if (free.no) return json({ no: 'many' }, 429, set); id = secret(10); r = await ask(env, 'p-' + id, 'player', 'make', card); if (!isObj(r.p)) return json({ no: 'make' }, 500, set); key = String(r.key); }
    if (!isObj(r.p)) return json({ none: 1 }, 200, set); set['Set-Cookie'] = cookie(id, key); return json({ id, key, p: r.p, at: r.at ?? 0, ...(r.link ? { link: `${id}.${String(r.link)}` } : {}) }, 200, set);
  }
  if (what === 'table') { const [r, l] = await Promise.all([ask(env, 'league', 'league', 'table', { kind: q.kind, id, tr: int(q.tr, 0, 1e6), pals: words(q.pals, ID, 60) }), ask(env, 'lobby', 'lobby', 'count')]); return json({ ...r, online: l.n ?? 0 }, 200, set); }
  if (!id || !key) return json({ no: 'key' }, 401, set);
  if (what === 'save') return json(await ask(env, 'p-' + id, 'player', 'save', { key, s: q.s, at: q.at }), 200, set);
  if (what === 'load') return json(await ask(env, 'p-' + id, 'player', 'load', { key }), 200, set);
  if (what === 'link') { const r = await ask(env, 'p-' + id, 'player', 'relink', { key }); return json(r.link ? { link: `${id}.${String(r.link)}` } : r, 200, set); }
  if (what === 'robot') return json(await ask(env, 'p-' + id, 'player', 'robot', { key, win: q.win ? 1 : 0 }), 200, set);
  return json({ no: 'what' }, 404, set);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    try {
      if (url.pathname.startsWith('/ws/')) {
        if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected a websocket', { status: 426 }); const o = req.headers.get('Origin'); if (o && new URL(o).host !== url.host && !FRIENDS.has(o)) return new Response('not from here', { status: 403 });
        const room = url.pathname.slice(4); if (!ROOM.test(room)) return new Response('no such room', { status: 400 }); return env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(new Request(`https://room/${room === 'lobby' ? 'lobby' : 'match'}/${room}`, req));
      }
      if (url.pathname.startsWith('/api/')) return await api(req, env, url);
      // any other address opens the game
      if (req.method === 'GET' && req.headers.get('Accept')?.includes('text/html')) return env.ASSETS.fetch(new Request(new URL('/', url), req));
      return new Response('not found', { status: 404 });
    } catch (e) { console.error('request failed', url.pathname, e instanceof Error ? e.stack : String(e)); return json({ no: 'server' }, 500); }
  },
} satisfies ExportedHandler<Env>;
