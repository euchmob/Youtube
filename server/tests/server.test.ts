import { env, evictDurableObject, runInDurableObject, SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import type { Env } from '../src/env';
import { ask } from '../src/util';

const HOST = 'https://game.test';
type Any = any;
const post = async (what: string, body: Any = {}, headers: Record<string, string> = {}): Promise<{ v: Any; res: Response }> => { const res = await SELF.fetch(`${HOST}/api/${what}`, { method: 'POST', body: JSON.stringify(body), headers }); return { v: await res.json(), res }; };
const make = async (face = 'foxy'): Promise<Any> => (await post('me', { make: 1, name: [1, 2, 33], face, fresh: 1 })).v;
async function open(room: string): Promise<Any> {
  const res = await SELF.fetch(`${HOST}/ws/${room}`, { headers: { Upgrade: 'websocket' } }); expect(res.status).toBe(101); const ws = res.webSocket!; ws.accept(); const got: Any[] = []; let used = 0; const q: Any = { ws, got, shut: false };
  ws.addEventListener('message', (e) => { got.push(JSON.parse(String(e.data))); }); ws.addEventListener('close', () => { q.shut = true; }); q.send = (m: Any) => ws.send(JSON.stringify(m));
  // waits for the next message of a kind that was not looked at yet
  q.next = async (t: string, ms = 3000): Promise<Any> => { const end = Date.now() + ms; for (;;) { for (let i = used; i < got.length; i++) if (got[i].t === t) { used = i + 1; return got[i]; } if (Date.now() > end) throw new Error(`no "${t}", only ${JSON.stringify(got.slice(used)).slice(0, 700)}`); await scheduler.wait(10); } }; return q;
}
const hi = (p: Any, more: Any = {}): Any => ({ t: 'hi', id: p.id, key: p.key, v: 1, deck: ['foxy', 'boom'], mag: ['meteor'], ...more });
let seq = 0; const code = (): string => { seq++; const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (const x of crypto.getRandomValues(new Uint8Array(5))) s += A[x % 32]; return 'f-' + s; };
// two friends in a running match
async function duel(a: Any, b: Any, room = code()): Promise<Any> { const A = await open(room), B = await open(room); A.send(hi(a)); await A.next('room'); B.send(hi(b, { join: 1 })); await B.next('room'); A.send({ t: 'ok', ok: 1, deck: ['foxy', 'zap'], mag: [] }); B.send({ t: 'ok', ok: 1 }); const sa = await A.next('start'), sb = await B.next('start'); A.send({ t: 'in' }); B.send({ t: 'in' }); const ga = await A.next('go'); await B.next('go'); return { A, B, sa, sb, ga, room }; }

describe('who is who', () => {
  it('makes a player, knows it again by key, by cookie and by link', async () => {
    const { v, res } = await post('me', { make: 1, name: [3, 4, 55], face: 'zap', fresh: 1 }); expect(v.id).toMatch(/^[a-z0-9]{10}$/); expect(v.key).toHaveLength(24); expect(v.p).toMatchObject({ name: [3, 4, 55], face: 'zap', tr: 0 }); const jar = res.headers.get('Set-Cookie')!; expect(jar).toContain('HttpOnly');
    expect((await post('me', { id: v.id, key: v.key })).v.p.id).toBe(v.id); expect((await post('me', {}, { Cookie: jar.split(';')[0]! })).v.key).toBe(v.key);
    const two = (await post('me', { link: v.link })).v; expect(two.id).toBe(v.id); expect(two.key).not.toBe(v.key); expect((await post('me', { id: v.id, key: two.key })).v.p.id).toBe(v.id); expect((await post('me', { id: v.id, key: v.key })).v.p.id).toBe(v.id);
  });
  it('lets nobody in with a wrong key and makes nobody unasked', async () => {
    const v = await make(); expect((await post('me', { id: v.id, key: 'a'.repeat(24) })).v).toEqual({ none: 1 }); expect((await post('load', { id: v.id, key: 'a'.repeat(24) })).v.no).toBe('key'); expect((await post('save', { id: v.id, s: '{}' })).res.status).toBe(401); expect((await post('me', {})).v).toEqual({ none: 1 });
    const c = (await post('me', { id: v.id, key: v.key, name: [9, 9, 9], face: '<b>' })).v; expect(c.p.name).toEqual([9, 9, 9]); expect(c.p.face).toBe('foxy');
  });
  it('keeps progress', async () => {
    const v = await make(), s = JSON.stringify({ v: 2, chips: 77, text: 'שלום' }); expect((await post('load', v)).v).toEqual({ s: null, at: 0 }); const one = (await post('save', { ...v, s, at: 0 })).v; expect(one.ok).toBe(1); const now = (await post('load', v)).v; expect(now.s).toBe(s); expect(now.at).toBe(one.at);
    // whoever did not read the latest copy may not write over it
    for (const at of [0, undefined, one.at - 1]) expect((await post('save', { ...v, s: '{"v":2}', at })).v.no).toBe('old'); expect((await post('load', v)).v.s).toBe(s); const two = (await post('save', { ...v, s, at: one.at })).v; expect(two.ok).toBe(1); expect(two.at).toBeGreaterThan(one.at); expect((await post('save', { ...v, s: '{' + 'x'.repeat(95_000) })).v.no).toBe('size'); expect((await post('save', { ...v, s: 5 })).v.no).toBe('size'); expect((await post('load', v)).v.s).toBe(s);
  });
  it('has rooms nobody can ask from outside', async () => {
    for (const p of ['/player/settle', '/league/put', '/ws/league', '/ws/p-aaaaaaaaaa', '/ws/m-short']) { const r = await SELF.fetch(HOST + p, { headers: { Upgrade: 'websocket' } }); expect(r.status).not.toBe(101); expect(r.status).toBeGreaterThanOrEqual(400); } expect((await SELF.fetch(HOST + '/ws/lobby', { headers: { Upgrade: 'websocket', Origin: 'https://evil.test' } })).status).toBe(403);
  });
  it('gives an installed game its way back', async () => {
    const v = await make(), m = (await (await SELF.fetch(`${HOST}/api/manifest?k=${v.link}`)).json()) as Any; expect(m.start_url).toBe('/?k=' + v.link); expect(((await (await SELF.fetch(`${HOST}/api/manifest?k=javascript:1`)).json()) as Any).start_url).toBe('/');
  });
});

describe('a duel between friends', () => {
  it('starts the same for both, passes acts on, counts the winner', async () => {
    const a = await make(), b = await make('boom'), { A, B, sa, sb } = await duel(a, b); expect([sa.seed, sa.arena, sa.round]).toEqual([sb.seed, sb.arena, sb.round]); expect([sa.you, sb.you]).toEqual([0, 1]); expect(sa.sides[0].deck).toEqual(['foxy', 'zap']); expect(sa.stake).toEqual([30, -6]);
    A.send({ t: 'a', round: 1, n: 1, k: 100, a: ['p', 'foxy', 3, 4], g: 420 }); expect(await B.next('a')).toEqual({ t: 'a', n: 1, d: [100, ['p', 'foxy', 3, 4], 420] }); A.send({ t: 'a', round: 1, n: 1, k: 100, a: ['p', 'foxy', 3, 4], g: 420 }); A.send({ t: 'a', round: 1, n: 5, k: 100, a: ['w'], g: 0 }); expect((await A.next('miss')).n).toBe(1);
    A.send({ t: 'h', k: 300, l: 20, w: 1, g: 5 }); expect(await B.next('h')).toMatchObject({ k: 300, l: 20, n: 1 }); B.send({ t: 'lost', k: 900 }); expect((await A.next('lost')).k).toBe(900); await scheduler.wait(60); expect(A.got.some((q: Any) => q.t === 'end')).toBe(false); A.send({ t: 'h', k: 901, l: 3, w: 4, g: 0 });
    const e = await A.next('end'); expect(e).toMatchObject({ win: 0, why: 'lost', d: [30, 0] }); expect(e.p[0]).toMatchObject({ tr: 30, win: 1, row: 1 }); expect(e.p[1]).toMatchObject({ tr: 0, loss: 1 }); await B.next('end');
    const t = (await post('table', { id: a.id, kind: 'all' })).v; expect(t.rows.find((r: Any) => r[0] === a.id)).toEqual([a.id, [1, 2, 33], 'foxy', 30, 1]); expect(t.rank).toBeGreaterThan(0); const f = (await post('table', { id: b.id, kind: 'pals', pals: [a.id] })).v; expect(f.rows.map((r: Any) => r[0])).toEqual([a.id, b.id]);
    // and once more
    A.send({ t: 'ok', ok: 1 }); expect((await B.next('room')).sides[0].again).toBe(1); B.send({ t: 'ok', ok: 1 }); expect((await A.next('start')).round).toBe(2);
  });
  it('gives everything back to a phone that was away, even one that forgot it all', async () => {
    const a = await make(), b = await make(), { A, B, room } = await duel(a, b); for (let n = 1; n <= 6; n++) A.send({ t: 'a', round: 1, n, k: n * 10, a: ['p', 'boom', n, 1], g: n }); B.send({ t: 'a', round: 1, n: 1, k: 5, a: ['w'], g: 9 }); await A.next('a'); A.ws.close(1000); await B.next('off');
    const C = await open(room); C.send(hi(a, { round: 1, n: 4, r: 0 })); expect((await C.next('start')).you).toBe(0); const l = await C.next('log'); expect(l.mine).toBe(6); expect(l.own.map((q: Any) => q[0])).toEqual([50, 60]); expect(l.his).toEqual([[5, ['w'], 9]]); expect((await C.next('go')).back).toBe(1); C.ws.close(1000);
    const D = await open(room); D.send(hi(a)); const m = await D.next('log'); expect(m.own.length).toBe(6); expect(m.own[5]).toEqual([60, ['p', 'boom', 6, 1], 6]); D.send({ t: 'a', round: 1, n: 7, k: 80, a: ['w'], g: 1 }); await B.next('a'); B.send({ t: 'quit' }); expect(await D.next('end')).toMatchObject({ win: 0, why: 'quit' });
  });
  it('the later end wins, the same step is a draw', async () => {
    const a = await make(), b = await make(), x = await duel(a, b); x.A.send({ t: 'lost', k: 5000 }); await x.B.next('lost'); x.B.send({ t: 'lost', k: 5200 }); expect((await x.A.next('end')).win).toBe(1); x.A.send({ t: 'ok', ok: 1 }); x.B.send({ t: 'ok', ok: 1 }); await x.A.next('start'); x.A.send({ t: 'in' }); x.B.send({ t: 'in' }); await x.A.next('go'); x.A.send({ t: 'lost', k: 70 }); x.B.send({ t: 'lost', k: 70 }); const e = await x.A.next('end'); expect(e.win).toBe(-1); expect(e.d).toEqual([0, 0]);
  });
  it('has two seats, and says when there is no such room', async () => {
    const a = await make(), b = await make(), c = await make(), { room } = await duel(a, b), C = await open(room); C.send(hi(c)); expect((await C.next('no')).why).toBe('full'); const E = await open(code()); E.send(hi(c, { join: 1 })); expect((await E.next('no')).why).toBe('empty'); const K = await open(room); K.send(hi({ id: a.id, key: 'b'.repeat(24) })); expect((await K.next('no')).why).toBe('key');
  });
  it('pays only a few times a day for the same friend', async () => {
    const a = await make(), b = await make(), x = await duel(a, b); let last: Any; for (let i = 1; i <= 7; i++) { x.B.send({ t: 'quit' }); last = await x.A.next('end'); await x.B.next('end'); if (i <= 5) expect(last.d[0]).toBeGreaterThan(0); if (i < 7) { x.A.send({ t: 'ok', ok: 1 }); x.B.send({ t: 'ok', ok: 1 }); await x.A.next('start'); x.A.send({ t: 'in' }); x.B.send({ t: 'in' }); await x.A.next('go'); await x.B.next('go'); } } expect(last.d).toEqual([0, 0]); expect(last.free).toEqual([1, 1]); expect(last.p[0].win).toBe(7);
  });
});

describe('strangers', () => {
  it('pairs people with the same version, and both get into the same arena', async () => {
    const a = await make(), b = await make(), c = await make(), A = await open('lobby'), B = await open('lobby'), C = await open('lobby'); C.send(hi(c, { v: 2 })); await C.next('wait'); A.send(hi(a)); await A.next('wait'); B.send(hi(b)); const ra = await A.next('match'), rb = await B.next('match'); expect(ra.room).toBe(rb.room); expect(C.got.some((q: Any) => q.t === 'match')).toBe(false); C.ws.close(1000);
    const X = await open(ra.room), Y = await open(rb.room); X.send(hi(a)); Y.send(hi(b)); const s = await X.next('start'); expect((await Y.next('start')).seed).toBe(s.seed); expect(s.kind).toBe('m');
  });
  it('robots pay less, and not twice in a minute', async () => { const a = await make(), r = (await post('robot', { ...a, win: 1 })).v; expect(r).toMatchObject({ d: 24, p: { tr: 24, win: 1 } }); expect((await post('robot', { ...a, win: 1 })).v.no).toBe('soon'); });
});

describe('the league', () => {
  const E = env as unknown as Env, put = (id: string, tr: number, more: Any = {}): Promise<Any> => ask(E, 'league', 'league', 'put', { p: { id, name: [1, 1, 1], face: 'foxy', tr, win: 1, ...more } }), look = async (kind: string, id = '', more: Any = {}): Promise<Any> => ask(E, 'league', 'league', 'table', { kind, id, tr: 0, ...more }), ids = (r: Any[]): string[] => r.map((q) => q[0]), who = (i: number): string => 'zz' + String(i).padStart(8, '0');
  it('shows everybody their own place, the best, and who stands around them', async () => {
    const n = 180, first = (await look('all')).total; for (let i = 0; i < n; i++) await put(who(i), 199 - i); const all = await look('all', who(150)), lg = await look('league', who(150)); expect(all.total).toBe(first + n); expect(all.rows.length).toBe(60);
    // in the lowest league they are the only ones above nought, so their places follow each other
    expect(lg.rows.slice(0, 60).map((r: Any) => r[3])).toEqual([...lg.rows].map((r: Any) => r[3]).sort((a: number, b: number) => b - a)); expect(ids(lg.near)).toContain(who(150)); expect(lg.near.length).toBe(21); expect(lg.at + ids(lg.near).indexOf(who(150))).toBe(lg.rank); expect(ids(lg.near)[9]).toBe(who(149)); expect(lg.up).toBe(2);
    // near the best there is no second part, and right below them it has no gap
    const top = await look('league', who(3)); expect(top.near).toBeUndefined(); expect(ids(top.rows)).toContain(who(3)); const low = await look('league', ids(lg.near)[0]!); expect(low.near.length).toBeLessThanOrEqual(21); for (const t of [all, lg, low]) { const seen = ids([...t.rows, ...(t.near ?? [])]); expect(new Set(seen).size).toBe(seen.length); if (t.near) expect(t.at).toBeGreaterThanOrEqual(t.first + t.rows.length); }
  });
  it('moves people up and down, and keeps who was there first above', async () => {
    const [a, b, c] = ['yyaaaaaaaa', 'yybbbbbbbb', 'yycccccccc'] as const; await put(a, 700); await scheduler.wait(5); await put(b, 700); await scheduler.wait(5); await put(c, 701); const order = async (): Promise<string[]> => ids((await look('pals', a, { pals: [b, c, a] })).rows); expect(await order()).toEqual([c, a, b]); expect((await look('league', b)).up).toBe(1);
    // a loss that costs nothing does not cost the place either
    await scheduler.wait(5); await put(a, 700, { win: 9 }); expect(await order()).toEqual([c, a, b]); await put(a, 690); expect(await order()).toEqual([c, b, a]); await put(a, 950); expect(await order()).toEqual([a, c, b]); expect(ids((await look('league', a)).rows)).not.toContain(b); expect(ids((await look('league', b)).rows)).not.toContain(a); const before = await look('league', b); expect(before.rows.every((r: Any) => r[3] >= 500 && r[3] < 900)).toBe(true);
    // nothing is lost when the room sleeps
    const st = E.ROOMS.get(E.ROOMS.idFromName('league')); await evictDurableObject(st as never); expect(await look('league', b)).toEqual(before); expect((await look('none', b)).rows).toEqual([]);
  });
  it('finds a place among twenty thousand', async () => {
    const st = E.ROOMS.get(E.ROOMS.idFromName('league')), n = 20_000; await runInDurableObject(st as never, (_: unknown, state: DurableObjectState) => { state.storage.transactionSync(() => { for (let i = 0; i < n; i++) state.storage.sql.exec('INSERT INTO pl(id, name, face, tr, win, at) VALUES(?, ?, ?, ?, ?, ?)', 'q' + String(i).padStart(9, '0'), '[1,2,3]', 'zap', 1000 + (i * 7919) % 399, 1, i); }); }); await evictDurableObject(st as never);
    let t0 = Date.now(); await look('all'); const wake = Date.now() - t0; t0 = Date.now(); for (let i = 0; i < 50; i++) { const id = 'q' + String(i * 397).padStart(9, '0'), r = await look('league', id); expect(ids([...r.rows, ...(r.near ?? [])])).toContain(id); if (i % 5 === 0) await put(id, 1000 + i * 7); } const each = (Date.now() - t0) / 60; console.log(`twenty thousand: first ${wake} ms, then ${each.toFixed(1)} ms each`); expect(each).toBeLessThan(60);
  });
});
