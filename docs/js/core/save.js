// Progress. It is written to every place that will take it (browser storage, the browser's database, the artifact's
// private database, the game's own server), so losing one of them loses nothing. When the game opens, all copies are
// read and put together: whatever was reached anywhere counts.
import { HERO_IDS, START, node } from '../data/heroes.js';
import { SPELL_IDS, SPELLS, LEAGUES, masteryDmg, leagueOf, LESSON, PERK } from '../data/meta.js';

const KEY = 'the-last-cookie-2', OLD = 'the-last-cookie', N = 24;
const fresh = () => ({
  v: 2, n: 0, at: 0, chips: 0, earned: 0, spent: 0, star: Array(N).fill(0), best: { w: 0, maps: {}, heat: {} }, heat: 0, deck: ['foxy', 'boom', 'pengwiz', 'falafel'], mag: ['meteor'], hero: {}, perks: {}, mobs: {}, cards: {}, duos: {}, react: {}, boss: {}, ach: {}, crumbs: {}, fresh: {}, pep: {},
  duel: { tr: 0, top: 0, win: 0, loss: 0, row: 0, bestRow: 0, name: [], face: 'foxy', id: '', key: '', link: '', pals: {}, prize: 0, seen: 0 }, stats: { wins: 0, losses: 0, runs: 0, kills: 0, bosses: 0, perfect: 0, combo: 0, chickens: 0, pigs: 0, time: 0, secrets: 0, ults: 0, duelWins: 0, duels: 0 },
  run: null, tut: {}, last: 0, set: { lang: -1, sfx: 1, music: 0.7, solo: 1, num: 1, shake: 1, q: -1, flip: 0, left: 0 },
});
const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
// puts b into a without replacing a: the screens hold on to the progress and its parts
const into = (a, b) => { for (const k in a) if (!(k in b)) delete a[k]; for (const k in b) if (obj(a[k]) && obj(b[k])) into(a[k], b[k]); else a[k] = b[k]; return a; };
const fill = (a, b) => { for (const k in b) if (a[k] === undefined || (a[k] === null && b[k] !== null) || (b[k] !== null && (typeof a[k] !== typeof b[k] || Array.isArray(a[k]) !== Array.isArray(b[k])))) a[k] = b[k]; else if (obj(b[k])) fill(a[k], b[k]); return a; };
// highest of both sides, everywhere
const most = (a, b) => { for (const k in b) if (obj(b[k])) a[k] = most(obj(a[k]) ? a[k] : {}, b[k]); else if (typeof b[k] === 'number') a[k] = Math.max(a[k] || 0, b[k]); else a[k] ??= b[k]; return a; };
export function merge(a, b) { // a and b are saves; the one that was written later decides about money, deck and settings
  if (!b) return a; if (!a) return b; let x = a, y = b; if ((b.n || 0) > (a.n || 0) || ((b.n || 0) === (a.n || 0) && (b.at || 0) > (a.at || 0))) { x = b; y = a; } if ((x.wiped || 0) > (y.at || 0)) return x; if ((y.wiped || 0) > (x.at || 0)) return y;
  x = fill(JSON.parse(JSON.stringify(x)), fresh()); y = fill(JSON.parse(JSON.stringify(y)), fresh()); const gain = Math.max(0, y.earned - x.earned);
  x.star = Array.from({ length: Math.max(N, x.star.length, y.star.length) }, (_, i) => Math.max(+x.star[i] || 0, +y.star[i] || 0)); for (const k of ['best', 'perks', 'mobs', 'cards', 'duos', 'react', 'boss', 'ach', 'stats', 'tut']) most(x[k], y[k]); x.heat = Math.max(x.heat, y.heat); for (const k in y.crumbs) x.crumbs[k] = (x.crumbs[k] || 0) | y.crumbs[k];
  for (const id in y.hero) { const p = (x.hero[id] ||= { xp: 0, les: 0, seen: 0, n: 0 }), q = y.hero[id]; p.xp = Math.max(p.xp, q.xp || 0); p.les |= q.les || 0; p.seen |= q.seen || 0; p.n = Math.max(p.n, q.n || 0); } if (gain > 0) { x.earned += gain; x.chips += gain; } if (!x.duel.key && y.duel.key) for (const k of ['key', 'id', 'link', 'name', 'face', 'tr', 'top', 'win', 'loss', 'row']) x.duel[k] = y.duel[k]; for (const k of ['bestRow', 'prize', 'seen']) x.duel[k] = Math.max(x.duel[k] || 0, y.duel[k] || 0); x.duel.pals = { ...y.duel.pals, ...x.duel.pals }; return x;
}

// ---- the places a copy can live ------------------------------------------------------------------------------
const local = { name: 'local', async read() { return JSON.parse(localStorage.getItem(KEY) || 'null'); }, async write(s) { localStorage.setItem(KEY, s); } };
const idb = {
  name: 'idb', open() { return (this.db ||= new Promise((r, j) => { const q = indexedDB.open('the-last-cookie', 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); q.onblocked = () => j(new Error('blocked')); })); },
  async tx(mode, f) { const db = await this.open(); return new Promise((r, j) => { const t = db.transaction('s', mode), q = f(t.objectStore('s')); t.oncomplete = () => r(q.result); t.onerror = t.onabort = () => j(t.error); }); },
  async read() { const s = await this.tx('readonly', (o) => o.get('save')); return s ? JSON.parse(s) : null; }, async write(s) { await this.tx('readwrite', (o) => o.put(s, 'save')); },
};
// inside claude.ai the page has a small private database of its own
const nest = { name: 'claude', gap: 4000, async doc() { if (!this.d) { const c = window.claude, db = await c.use('db'), user = await c.use('user'); if (!db || !user) throw new Error('no db'); this.d = db.doc(`data/users/${await user.id()}/save`); } return this.d; }, async read() { const s = await (await this.doc()).get(); if (s.metadata?.fromCache) throw new Error('not sure yet'); return s.exists ? JSON.parse(s.data().json) : null; }, async write(s) { await (await this.doc()).set({ json: s }); } };

export class Save {
  constructor() { this.d = fresh(); this.stores = [local, idb]; if (typeof window !== 'undefined' && window.claude?.use) this.stores.push(nest); this.state = {}; this.busy = new Set(); this.on = null; this.playing = false; this.loaded = false; }
  // reads every copy. Quick ones first; slow ones may arrive later and are mixed in
  async load() {
    const got = await Promise.all([local, idb].map((s) => this._read(s))); let d = got.reduce(merge, null); if (!d) { d = fresh(); this._old(d); } this.d = fill(d, fresh()); this._tidy(); this.loaded = true; this.late = Promise.all(this.stores.slice(2).map((s) => this.join(s))); return this;
  }
  async _read(s) { try { const d = await Promise.race([s.read(), new Promise((r, j) => setTimeout(() => j(new Error('slow')), s === local || s === idb ? 2500 : 90000))]); this.state[s.name] = 'ok'; return d && d.v === 2 ? d : null; } catch (e) { this.state[s.name] = 'no'; return null; } }
  // Another place to keep a copy (the server, once it is known). It is read first: what it holds may be all that is left,
  // so nothing is written there before that worked, however long it takes
  join(s) { return (s.pend ||= this._join(s).finally(() => { s.pend = null; })); }
  async _join(s) {
    if (!this.stores.includes(s)) this.stores.push(s); s.wait = 1; clearTimeout(s.again); const d = await this._read(s); if (!this.stores.includes(s)) return false;
    if (this.state[s.name] !== 'ok') { s.tries = (s.tries || 0) + 1; if (s.tries < 40) s.again = setTimeout(() => this.join(s), Math.min(60000, (s.again0 || 4000) * 2 ** Math.min(5, s.tries - 1))); this.on?.(false); return false; }
    s.wait = 0; s.tries = 0; const was = JSON.stringify(this.d); if (d) { const { run, set } = this.d, own = {}, m = fill(merge(this.d, d), fresh()); for (const k of s.own || []) own[k] = this.d.duel[k]; if (this.playing) { m.run = run; m.set = set; } Object.assign(m.duel, own); into(this.d, m); this._tidy(); }
    const other = JSON.stringify(this.d) !== was; if (other || !d) this.write(true); else this._next(s, 1); this.on?.(other); return true;
  }
  drop(name) { this.stores = this.stores.filter((s) => { if (s.name !== name) return true; clearTimeout(s.tm); clearTimeout(s.again); s.next = null; return false; }); delete this.state[name]; }
  _tidy() { const d = this.d; while (d.star.length < N) d.star.push(0); d.deck = [...new Set(d.deck)].filter((k) => this.has(k)).slice(0, 6); if (!d.deck.length) d.deck = HERO_IDS.slice(0, 4); d.mag = [...new Set(d.mag)].filter((k) => this.magic.includes(k)).slice(0, 3); d.chips = Math.max(0, Math.round(d.chips)); if (d.run && (!d.run.g || Date.now() - d.run.at > 12096e5)) d.run = null; }
  _old(d) { try { const o = JSON.parse(localStorage.getItem(OLD) || 'null'); if (!o || !o.stars) return; const s = o.stars.reduce((a, b) => a + (b || 0), 0), v = Math.min(500, Math.round((o.chips || 0) * 0.5 + s * 10)); d.chips = d.earned = v; d.gift = v; Object.assign(d.set, { lang: o.set?.lang ?? -1, sfx: o.set?.sfx ?? 1, music: Math.min(0.8, o.set?.music ?? 0.7), solo: o.set?.solo ?? 1 }); } catch { /* nothing old */ } }
  // soon: a moment later, together with other changes
  write(now) { this.d.n++; this.d.at = Date.now(); if (now) return this.flush(); clearTimeout(this.tm); this.tm = setTimeout(() => this.flush(), 350); }
  // leaving: the page may be gone in a moment, so the slow places get their copy right now
  flush(leaving) { clearTimeout(this.tm); const s = JSON.stringify(this.d), n = this.d.n; for (const p of this.stores) if (!p.gap || p.n !== n) this._put(p, s, n, leaving); }
  async _put(p, s, n, leaving) {
    if (p.wait) { p.next = [s, n]; return; } const early = p.gap ? p.gap - (Date.now() - (p.last || 0)) : 0; if (this.busy.has(p) || (early > 0 && !leaving)) { p.next = [s, n]; if (!p.tm && !this.busy.has(p)) p.tm = setTimeout(() => { p.tm = 0; this._next(p); }, Math.max(500, early)); return; }
    this.busy.add(p); p.last = Date.now(); p.n = n; p.next = null; let e = null; try { await p.write(s, leaving); if (this.state[p.name] !== 'ok') { this.state[p.name] = 'ok'; this.on?.(false); } } catch (x) { e = x; p.n = -1; } this.busy.delete(p); if (!this.stores.includes(p)) return;
    // somebody else wrote there since we read it: read again, put both together, and only then write
    if (e?.message === 'old') { this.join(p); return; } if (e) { if (this.state[p.name] === 'ok') { this.state[p.name] = 'no'; this.on?.(false); } if (p.gap && !p.tm) p.tm = setTimeout(() => { p.tm = 0; this._put(p, JSON.stringify(this.d), this.d.n); }, Math.max(5000, Math.min(p.gap, 20000))); if (p.gap) return; } this._next(p);
  }
  _next(p, now) { const q = p.next; p.next = null; if (q) this._put(p, now ? JSON.stringify(this.d) : q[0], now ? this.d.n : q[1]); }
  // is there a copy that survives closing the page
  get safe() { const s = this.state; return s.claude === 'ok' || s.cloud === 'ok' ? 2 : (s.local === 'ok' || s.idb === 'ok') && !this.framed ? 1 : 0; }
  get framed() { try { return window.top !== window; } catch { return true; } }
  reset() { const u = this.d.duel, f = { ...fresh(), set: { ...this.d.set }, n: this.d.n + 1, wiped: Date.now() }; for (const k of ['id', 'key', 'link', 'name', 'face', 'tr', 'top', 'win', 'loss', 'row', 'prize']) f.duel[k] = u[k]; into(this.d, f); this.write(true); }
  // makes room for the game of somebody else, or of another phone. Not a new beginning: whatever is read next counts
  empty() { this.drop('cloud'); into(this.d, { ...fresh(), set: { ...this.d.set } }); this.write(true); }
  // a text that holds everything, for carrying progress by hand
  async code() { const b = new Blob([JSON.stringify({ ...this.d, run: null })]), z = typeof CompressionStream === 'undefined' ? b : await new Response(b.stream().pipeThrough(new CompressionStream('deflate-raw'))).blob(), u = new Uint8Array(await z.arrayBuffer()); let s = ''; for (const c of u) s += String.fromCharCode(c); return (z === b ? 'C0' : 'C1') + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  async useCode(t) { t = t.trim(); const k = t.slice(0, 2), s = atob(t.slice(2).replace(/-/g, '+').replace(/_/g, '/')), u = Uint8Array.from(s, (c) => c.charCodeAt(0)), b = new Blob([u]), j = k === 'C0' ? await b.text() : k === 'C1' ? await new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : null, d = JSON.parse(j); if (d.v !== 2) throw new Error('not a save'); into(this.d, fill(merge(this.d, d), fresh())); this._tidy(); this.write(true); }

  // ---- what the numbers mean ------------------------------------------------------------------------------------
  get done() { let n = 0; for (const v of this.d.star) if (v) n++; return n; }
  get stars() { return this.d.star.reduce((a, b) => a + b, 0); }
  // every level that was beaten brings one more hero
  get open() { return Math.min(HERO_IDS.length, START + this.done); }
  get heroes() { return HERO_IDS.slice(0, this.open); }
  has(id) { const i = HERO_IDS.indexOf(id); return i >= 0 && i < this.open; }
  level(L) { return L === 0 || this.d.star[L - 1] > 0; }
  get next() { const i = this.d.star.findIndex((x) => !x); return i < 0 ? N - 1 : i; }
  get magic() { return SPELL_IDS.filter((s) => this.done >= SPELLS[s].at - 1); }
  H(id) { return (this.d.hero[id] ||= { xp: 0, les: 0, seen: 0, n: 0 }); }
  learned(id, i) { return ((this.d.hero[id]?.les || 0) >> i) & 1; }
  lessons(id) { return [0, 1, 2, 3].map((i) => this.learned(id, i)); }
  seen(id, i) { return ((this.d.hero[id]?.seen || 0) >> i) & 1; }
  get nodes() { let n = 0; for (const id in this.d.hero) { let v = this.d.hero[id].seen || 0; while (v) { n += v & 1; v >>= 1; } } return n; }
  pay(v) { if (this.d.chips < v) return false; this.d.chips -= v; this.d.spent += v; return true; }
  give(v) { v = Math.round(v); this.d.chips += v; this.d.earned += v; return v; }
  learn(id, i) { if (this.learned(id, i) || !this.pay(LESSON[i])) return false; this.H(id).les |= 1 << i; this.write(true); return true; }
  perk(id) { return this.d.perks[id] || 0; }
  buy(id) { const p = PERK[id], l = this.perk(id); if (l >= p.max || !this.pay(p.cost[l])) return false; this.d.perks[id] = l + 1; this.write(true); return true; }
  // can anything be bought right now? (for the little dots)
  get shop() { const c = this.d.chips; if (this.heroes.some((id) => [0, 1, 2, 3].some((i) => !this.learned(id, i) && LESSON[i] <= c))) return true; for (const id in PERK) { const l = this.perk(id); if (l < PERK[id].max && PERK[id].cost[l] <= c) return true; } return false; }
  // the permanent part of a battle's settings
  kitFor() { const bake = {}, mast = {}; for (const id of HERO_IDS) { bake[id] = this.lessons(id); const x = masteryDmg(this.d.hero[id]?.xp || 0); if (x > 0) mast[id] = x; } return { bake, mast, meta: { ...this.d.perks } }; }
  get league() { return leagueOf(this.d.duel.tr); }
  view() { const d = this.d, s = d.stats, c = (o) => Object.keys(o).length; return { ...s, bossKinds: c(d.boss), stars: this.stars, nodes: this.nodes, duos: c(d.duos), reacts: c(d.react), endless: d.best.w, used: Object.values(d.hero).filter((h) => h.n).length, cards: c(d.cards), duels: Math.max(d.duel.win, s.duelWins || 0) }; }
}
void LEAGUES; void node;
