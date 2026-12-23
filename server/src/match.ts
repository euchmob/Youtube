/**
 * One duel. Both boards run on the players' own devices, from the same seed and by the same clock.
 * The room says when it starts, keeps everything each side did (so a lost connection, or even a closed app, can come back
 * and play on), passes it to the other side, and decides who held out longer.
 */
import type { Env } from './env';
import { ask, HERO, ID, int, isObj, KEY, name3, secret, word, words, type Obj } from './util';

interface Side { id: string; name: [number, number, number]; face: string; tr: number; deck: string[]; mag: string[]; ok: number; in: number; again: number; /** the step in which the cookie was gone, or -1 */ lost: number }
interface State { name: string; kind: 'm' | 'f'; v: number; phase: 'wait' | 'load' | 'play' | 'end'; round: number; seed: number; arena: number; at: number; since: number; sides: Side[]; stake: [number, number][]; end: Obj | null }
interface Tab { role: 'match'; room: string; side: number; id: string }
interface Pulse { k: number; seen: number }
const AWAY = 45_000, LOAD = 40_000, IDLE = 30 * 60_000, ACTS = 9000;
const near = (v: number, lo: number, hi: number): number => Math.round(Math.max(lo, Math.min(hi, v)));

export class Match {
  private st: State | null = null; private read = false; private pulse: [Pulse, Pulse] = [{ k: 0, seen: Date.now() }, { k: 0, seen: Date.now() }]; private n: [number, number] = [0, 0]; private rate = new WeakMap<WebSocket, { t: number; n: number }>(); private ending = false;
  constructor(private ctx: DurableObjectState, private env: Env) { ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS act(side INTEGER NOT NULL, n INTEGER NOT NULL, d TEXT NOT NULL, PRIMARY KEY(side, n))'); }

  // ---- what we remember --------------------------------------------------------------------------------------
  private async load(): Promise<State | null> {
    if (this.read) return this.st; this.st = (await this.ctx.storage.get<State>('st')) ?? null; this.read = true; const now = Date.now(); this.pulse = [{ k: 0, seen: now }, { k: 0, seen: now }];
    for (const i of [0, 1] as const) this.n[i] = Number(this.ctx.storage.sql.exec<{ n: number | null }>('SELECT MAX(n) AS n FROM act WHERE side = ?', i).one().n ?? 0); return this.st;
  }
  private keep(): Promise<void> { return this.ctx.storage.put('st', this.st); }
  private wake(ms: number): Promise<void> { return this.ctx.storage.setAlarm(Date.now() + ms); }
  private tab(ws: WebSocket): Tab | null { const t = ws.deserializeAttachment() as Tab | null; return t && t.side >= 0 ? t : null; }
  private seats(side: number): WebSocket[] { return this.ctx.getWebSockets().filter((ws) => ws.readyState === 1 && this.tab(ws)?.side === side); }
  private send(side: number, m: Obj | string): void { const s = typeof m === 'string' ? m : JSON.stringify(m); for (const ws of this.seats(side)) try { ws.send(s); } catch { /* it will come back and ask */ } }
  private all(f: (side: number) => Obj): void { for (const i of [0, 1]) this.send(i, f(i)); }
  private room(): void { const st = this.st; if (!st) return; this.all((you) => ({ t: 'room', code: st.name.slice(2), kind: st.kind, phase: st.phase, you, round: st.round, sides: st.sides.map((s, i) => ({ id: s.id, name: s.name, face: s.face, tr: s.tr, ok: s.ok, again: s.again, on: this.seats(i).length ? 1 : 0 })) })); }

  // ---- coming in ---------------------------------------------------------------------------------------------
  open(ws: WebSocket, room: string): void { ws.serializeAttachment({ role: 'match', room, side: -1, id: '' } satisfies Tab); }
  private no(ws: WebSocket, why: string): void { try { ws.send(JSON.stringify({ t: 'no', why })); ws.close(1000); } catch { /* gone */ } }
  private async join(ws: WebSocket, m: Obj): Promise<void> {
    const room = (ws.deserializeAttachment() as Tab).room, id = word(m.id, ID), v = int(m.v, 0, 1e6), a = id ? await ask(this.env, 'p-' + id, 'player', 'auth', { key: word(m.key, KEY), name: Array.isArray(m.name) ? name3(m.name) : null, face: word(m.face, HERO) }) : { no: 'id' }; if (!isObj(a.p)) return this.no(ws, 'key');
    const p = a.p, me: Side = { id, name: name3(p.name), face: word(p.face, HERO) || 'foxy', tr: int(p.tr, 0, 1e6), deck: words(m.deck, HERO, 6), mag: words(m.mag, HERO, 3), ok: 0, in: 0, again: 0, lost: -1 }; if (!me.deck.length) me.deck = ['foxy'];
    let st = await this.load(); if (!st) st = this.st = { name: room, kind: room[0] === 'f' ? 'f' : 'm', v, phase: 'wait', round: 0, seed: 0, arena: 0, at: 0, since: Date.now(), sides: [], stake: [], end: null };
    let i = st.sides.findIndex((s) => s.id === id); const idle = st.phase === 'wait' || st.phase === 'end';
    if (i < 0) {
      if (st.kind === 'f' && m.join && !st.sides.length) { this.st = null; this.read = false; return this.no(ws, 'empty'); }
      if (st.sides.length < 2) { i = st.sides.push(me) - 1; } else { i = idle ? st.sides.findIndex((_, k) => !this.seats(k).length) : -1; if (i < 0) return this.no(ws, 'full'); st.sides[i] = me; st.phase = 'wait'; st.end = null; }
      if (st.sides.length === 1) st.v = v;
    } else if (idle) { const s = st.sides[i]!; Object.assign(s, { name: me.name, face: me.face, tr: me.tr, deck: me.deck, mag: me.mag }); }
    if (st.v !== v) { if (st.sides.length === 2 && !st.round) st.sides.splice(i, 1); return this.no(ws, v < st.v ? 'old' : 'older'); }
    for (const o of this.seats(i)) if (o !== ws) this.no(o, 'twice'); ws.serializeAttachment({ role: 'match', room, side: i, id } satisfies Tab); this.pulse[i as 0 | 1].seen = Date.now(); await this.keep(); this.room();
    if (st.phase === 'play' || st.phase === 'load') { this.send(i, this.start(i)); if (st.phase === 'play') { this.back(i, int(m.round, 0, 1e6) === st.round ? int(m.n, 0, 1e6) : 0, int(m.round, 0, 1e6) === st.round ? int(m.r, 0, 1e6) : 0); this.send(i, { t: 'go', at: st.at, now: Date.now(), back: 1 }); } return; }
    if (st.phase === 'end' && st.end) this.send(i, st.end); else if (st.phase === 'wait' && st.kind === 'm' && st.sides.length === 2 && this.seats(0).length && this.seats(1).length) return this.begin(); await this.wake(st.kind === 'm' ? 14_000 : IDLE);
  }
  /** what one side missed while it was away. n: how many of its own acts it still knows, r: how many of the rival's */
  private back(side: number, n: number, r: number): void {
    const get = (s: number, from: number): unknown[] => this.ctx.storage.sql.exec<{ d: string }>('SELECT d FROM act WHERE side = ? AND n > ? ORDER BY n', s, from).toArray().map((q) => JSON.parse(q.d) as unknown), mine = this.n[side as 0 | 1];
    this.send(side, { t: 'log', mine, own: n < mine ? get(side, n) : [], his: get(1 - side, r), k: this.pulse[(1 - side) as 0 | 1].k });
  }

  // ---- the match ---------------------------------------------------------------------------------------------
  private start(you: number): Obj { const st = this.st!; return { t: 'start', round: st.round, seed: st.seed, arena: st.arena, you, kind: st.kind, stake: st.stake[you], sides: st.sides.map((s) => ({ id: s.id, name: s.name, face: s.face, tr: s.tr, deck: s.deck, mag: s.mag })) }; }
  private async begin(): Promise<void> {
    const st = this.st!; for (const s of st.sides) { const q = await ask(this.env, 'p-' + s.id, 'player', 'look'); if (isObj(q.p)) s.tr = int(q.p.tr, 0, 1e6); s.in = s.ok = s.again = 0; s.lost = -1; }
    const [a, b] = [st.sides[0]!, st.sides[1]!], stake = (me: number, he: number): [number, number] => [near(30 + (he - me) / 22, 16, 44), -Math.round(near(22 + (me - he) / 34, 10, 32) * (me < 200 ? 0.25 : me < 500 ? 0.55 : me < 900 ? 0.8 : 1))];
    const rnd = crypto.getRandomValues(new Uint32Array(2)); st.stake = [stake(a.tr, b.tr), stake(b.tr, a.tr)]; st.round++; st.seed = 1 + (rnd[0]! % 999_983); st.arena = rnd[1]! % 6; st.phase = 'load'; st.since = Date.now(); st.end = null; this.n = [0, 0]; this.pulse = [{ k: 0, seen: Date.now() }, { k: 0, seen: Date.now() }];
    this.ctx.storage.sql.exec('DELETE FROM act'); await this.keep(); this.all((i) => this.start(i)); await this.wake(LOAD);
  }
  private async go(): Promise<void> { const st = this.st!; const now = Date.now(); st.phase = 'play'; st.at = now + 3400; this.pulse[0].seen = this.pulse[1].seen = now; await this.keep(); this.all(() => ({ t: 'go', at: st.at, now })); await this.wake(6000); await ask(this.env, 'lobby', 'lobby', 'on', { match: st.name }); }
  private away(i: number, ms = AWAY): boolean { return Date.now() - this.pulse[i as 0 | 1].seen > ms; }
  /** is it decided? A lost cookie only counts once the other side is known to have held at least as long */
  private async verdict(): Promise<void> {
    const st = this.st; if (!st || st.phase !== 'play' || this.ending) return; const [a, b] = [st.sides[0]!.lost, st.sides[1]!.lost], k = [this.pulse[0].k, this.pulse[1].k] as const; if (a >= 0 && b >= 0) return this.finish(a === b ? -1 : a > b ? 0 : 1, 'lost');
    for (const [i, lost] of [[0, a], [1, b]] as const) if (lost >= 0) { const o = 1 - i; if (k[o]! >= lost) return this.finish(o, 'lost'); if (this.away(o)) return this.finish(k[o]! >= lost ? o : i, 'away'); return; }
    const x = this.away(0), y = this.away(1); if (x && y) return this.finish(k[0] === k[1] ? -1 : k[0] > k[1] ? 0 : 1, 'away'); if (x || y) return this.finish(x ? 1 : 0, 'away');
  }
  private async finish(win: number, why: string): Promise<void> {
    const st = this.st!; if (this.ending || st.phase !== 'play') return; this.ending = true; try {
      const match = st.name + '.' + st.round, r = await Promise.all([0, 1].map((i) => ask(this.env, 'p-' + st.sides[i]!.id, 'player', 'settle', { match, win: win < 0 ? -1 : win === i ? 1 : 0, d: win < 0 ? 0 : st.stake[i]![win === i ? 0 : 1], rival: st.sides[1 - i]!.id, friend: st.kind === 'f' ? 1 : 0 })));
      st.sides.forEach((s, i) => { const p = r[i]!.p; if (isObj(p)) s.tr = int(p.tr, 0, 1e6); s.ok = s.again = s.in = 0; }); st.phase = 'end'; st.since = Date.now(); st.end = { t: 'end', round: st.round, win, why, d: r.map((q) => int(q.d, -99, 99, 0)), free: r.map((q) => (q.free ? 1 : 0)), p: r.map((q) => q.p ?? null) }; await this.keep(); this.all(() => st.end!);
    } finally { this.ending = false; } await this.wake(10 * 60_000); await ask(this.env, 'lobby', 'lobby', 'off', { match: st.name });
  }

  // ---- messages ----------------------------------------------------------------------------------------------
  async message(ws: WebSocket, m: Obj): Promise<void> {
    const now = Date.now(), r = this.rate.get(ws) ?? { t: now, n: 0 }; if (now - r.t > 1000) { r.t = now; r.n = 0; } if (++r.n > 90) return this.no(ws, 'fast'); this.rate.set(ws, r);
    if (m.t === 't') { ws.send(JSON.stringify({ t: 't', c: m.c, s: now })); return; } if (m.t === 'hi') return this.join(ws, m); const tab = this.tab(ws), st = await this.load(); if (!tab || !st) return; const i = tab.side as 0 | 1, me = st.sides[i], o = 1 - i; if (!me || me.id !== tab.id) return; const P = this.pulse[i]; P.seen = now;
    switch (m.t) {
      case 'a': {
        if (st.phase !== 'play' || int(m.round, 0, 1e6) !== st.round) return; const n = int(m.n, 1, 1e6), a = Array.isArray(m.a) ? m.a.slice(0, 5) : []; if (n <= this.n[i]) return; if (n > this.n[i] + 1) { ws.send(JSON.stringify({ t: 'miss', n: this.n[i] })); return; } if (n > ACTS || !a.length || !a.every((q) => typeof q === 'number' || (typeof q === 'string' && q.length < 14) || q === null)) return;
        const rec = [int(m.k, 0, 1e7), a, int(m.g, -1e9, 1e9)]; this.n[i] = n; P.k = Math.max(P.k, rec[0] as number); const d = JSON.stringify(rec); this.ctx.storage.sql.exec('INSERT OR REPLACE INTO act(side, n, d) VALUES(?, ?, ?)', i, n, d); this.send(o, `{"t":"a","n":${n},"d":${d}}`); return;
      }
      case 'h': { if (st.phase !== 'play') return; const k = int(m.k, 0, 1e7); P.k = Math.max(P.k, k); this.send(o, { t: 'h', k, l: int(m.l, 0, 1e4), w: int(m.w, 0, 1e4), g: int(m.g, -1e9, 1e9), n: this.n[i] }); if (st.sides[o]!.lost >= 0) await this.verdict(); return; }
      case 'lost': if (st.phase === 'play' && me.lost < 0) { me.lost = int(m.k, 0, 1e7); P.k = Math.max(P.k, me.lost); await this.keep(); this.send(o, { t: 'lost', k: me.lost }); await this.verdict(); } return;
      case 'quit': if (st.phase === 'play') return this.finish(o, 'quit'); if (st.phase === 'load') { st.phase = 'wait'; await this.keep(); this.send(o, { t: 'gone' }); } return;
      case 'e': this.send(o, { t: 'e', i: int(m.i, 0, 30) }); return;
      case 'in': if (st.phase !== 'load') return; me.in = 1; if (st.sides.every((s) => s.in)) return this.go(); this.send(o, { t: 'in' }); return;
      case 'ok': {
        if (st.phase === 'load' || st.phase === 'play') return; if (Array.isArray(m.deck)) { const d = words(m.deck, HERO, 6); if (d.length) me.deck = d; me.mag = words(m.mag, HERO, 3); } me.ok = m.ok ? 1 : 0; me.again = me.ok; const both = st.sides.length === 2 && st.sides.every((s, q) => s.ok && this.seats(q).length); if (both) return this.begin(); await this.keep(); this.room(); return;
      }
      case 'bye': ws.serializeAttachment({ ...tab, side: -1 }); if (st.phase === 'end' || st.phase === 'wait') { this.send(o, { t: 'left' }); if (st.phase === 'wait' && st.kind === 'f') { st.sides.splice(i, 1); if (i === 0) for (const q of this.seats(1)) { const t = this.tab(q)!; q.serializeAttachment({ ...t, side: 0 }); } await this.keep(); } } ws.close(1000); this.room(); return;
    }
  }
  async closed(): Promise<void> { const st = await this.load(); if (!st) return; if (st.phase !== 'play') this.room(); else for (const i of [0, 1]) if (!this.seats(i).length) this.send(1 - i, { t: 'off' }); }
  async alarm(): Promise<void> {
    const st = await this.load(); if (!st) return; const both = this.seats(0).length && this.seats(1).length;
    if (st.phase === 'play') { await this.verdict(); if ((this.st as State).phase === 'play') await this.wake(4000); return; }
    if (st.phase === 'load') { if (both && Date.now() - st.since < LOAD * 2) return this.go(); st.phase = 'wait'; for (const s of st.sides) s.ok = 0; await this.keep(); this.all(() => ({ t: 'gone' })); if (st.kind === 'f') this.room(); await this.wake(IDLE); return; }
    if (st.phase === 'wait' && st.kind === 'm') { if (both && st.sides.length === 2) return this.begin(); this.all(() => ({ t: 'gone' })); }
    if (this.seats(0).length || this.seats(1).length) { await this.wake(IDLE); return; } await this.ctx.storage.deleteAll(); this.st = null; this.read = false;
  }
}
void secret;
