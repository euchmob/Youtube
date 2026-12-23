/**
 * The table of everybody who ever finished a duel. While people ask for it, all of it stays in memory in its order:
 * a place among thousands is found without reading the storage again, and everybody sees the players around them.
 */
import { HERO, ID, int, isObj, json, name3, word, words, type Obj } from './util';

type Row = { id: string; name: string; face: string; tr: number; win: number; at: number };
const LEAGUES = [0, 200, 500, 900, 1400, 2000, 2800, 3800, 1e9], TOP = 60, NEAR = 10, out = (r: Row): unknown[] => [r.id, JSON.parse(r.name), r.face, r.tr, r.win];
/** more trophies come first; of two with the same, the one who has them longer */
const order = (a: Row, b: Row): number => b.tr - a.tr || a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export class League {
  private list?: Row[]; private by = new Map<string, Row>(); private news: { hour: number; n: number; by: Map<string, number> } = { hour: 0, n: 0, by: new Map() };
  constructor(private ctx: DurableObjectState) { ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS pl(id TEXT PRIMARY KEY, name TEXT NOT NULL, face TEXT NOT NULL, tr INTEGER NOT NULL, win INTEGER NOT NULL, at INTEGER NOT NULL)'); ctx.storage.sql.exec('DROP INDEX IF EXISTS pl_tr'); }
  private all(): Row[] { if (!this.list) { this.list = this.ctx.storage.sql.exec<Row>('SELECT id, name, face, tr, win, at FROM pl').toArray().sort(order); this.by = new Map(this.list.map((r) => [r.id, r])); } return this.list; }
  /** how many stand before this one */
  private place(r: Row): number { const L = this.all(); let a = 0, b = L.length; while (a < b) { const m = (a + b) >> 1; if (order(L[m]!, r) < 0) a = m + 1; else b = m; } return a; }
  /** how many have this many trophies or more */
  private above(tr: number): number { return this.place({ id: '', name: '', face: '', tr, win: 0, at: Infinity }); }

  handle(what: string, q: Obj): Response {
    if (what === 'put') {
      const p = isObj(q.p) ? q.p : {}, id = word(p.id, ID); if (!id) return json({ no: 'id' });
      const L = this.all(), was = this.by.get(id), tr = int(p.tr, 0, 1e6), r: Row = { id, name: JSON.stringify(name3(p.name)), face: word(p.face, HERO) || 'foxy', tr, win: int(p.win, 0, 1e6), at: was?.tr === tr ? was.at : Date.now() };
      this.ctx.storage.sql.exec('INSERT INTO pl(id, name, face, tr, win, at) VALUES(?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, face = excluded.face, tr = excluded.tr, win = excluded.win, at = excluded.at', r.id, r.name, r.face, r.tr, r.win, r.at);
      if (was) L.splice(this.place(was), 1); L.splice(this.place(r), 0, r); this.by.set(id, r); return json({ ok: 1 });
    }
    // how many new players may be made, so nobody can fill the storage
    if (what === 'room') {
      const hour = Math.floor(Date.now() / 36e5), by = String(q.by).slice(0, 80); if (this.news.hour !== hour) this.news = { hour, n: 0, by: new Map() }; const n = (this.news.by.get(by) ?? 0) + 1; if (n > 400 || this.news.n > 30_000) return json({ no: 'many' }); this.news.by.set(by, n); this.news.n++; return json({ ok: 1 });
    }
    if (what === 'table') {
      const L = this.all(), id = word(q.id, ID), mine = id ? this.by.get(id) : undefined, me = mine ? this.place(mine) : -1, up = mine && me > 0 ? L[me - 1]!.tr - mine.tr + 1 : 0, head = { rank: me + 1, total: L.length, up };
      if (q.kind === 'pals') { const ids = words(q.pals, ID, 60).filter((i) => i !== id); return json({ ...head, first: 1, rows: [mine, ...ids.map((i) => this.by.get(i))].filter((r) => r !== undefined).sort(order).map(out) }); }
      let from = 0, to = L.length; if (q.kind === 'league') { const tr = mine ? mine.tr : int(q.tr, 0, 1e6); let l = 0; while (LEAGUES[l + 1]! <= tr) l++; from = this.above(LEAGUES[l + 1]!); to = this.above(LEAGUES[l]!); } else if (q.kind !== 'all') to = 0;
      // the best of them, and whoever stands around us further down
      const end = Math.min(to, from + TOP), a = Math.max(end, me - NEAR), near = me >= end && me < to ? L.slice(a, Math.min(to, me + NEAR + 1)) : [];
      return json({ ...head, first: from + 1, rows: L.slice(from, end).map(out), ...(near.length ? { at: a + 1, near: near.map(out) } : {}) });
    }
    return json({ no: 'what' });
  }
}
