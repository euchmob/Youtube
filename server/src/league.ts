/** The table of everybody who ever finished a duel. */
import { HERO, ID, int, isObj, json, name3, word, words, type Obj } from './util';

type Row = { id: string; name: string; face: string; tr: number; win: number };
const LEAGUES = [0, 200, 500, 900, 1400, 2000, 2800, 3800, 1e9], out = (r: Row): unknown[] => [r.id, JSON.parse(r.name), r.face, r.tr, r.win];

export class League {
  private kept = new Map<string, { t: number; v: unknown[] }>(); private news: { hour: number; n: number; by: Map<string, number> } = { hour: 0, n: 0, by: new Map() };
  constructor(private ctx: DurableObjectState) { ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS pl(id TEXT PRIMARY KEY, name TEXT NOT NULL, face TEXT NOT NULL, tr INTEGER NOT NULL, win INTEGER NOT NULL, at INTEGER NOT NULL)'); ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS pl_tr ON pl(tr DESC, at ASC)'); }
  private rows(q: string, ...a: (string | number)[]): unknown[] { return this.ctx.storage.sql.exec<Row>(q, ...a).toArray().map(out); }
  /** lists that everybody sees are read again only every few seconds */
  private often(key: string, f: () => unknown[]): unknown[] { const k = this.kept.get(key), now = Date.now(); if (k && now - k.t < 4000) return k.v; const v = f(); this.kept.set(key, { t: now, v }); return v; }

  handle(what: string, q: Obj): Response {
    const sql = this.ctx.storage.sql;
    if (what === 'put') {
      const p = isObj(q.p) ? q.p : {}, id = word(p.id, ID); if (!id) return json({ no: 'id' });
      sql.exec('INSERT INTO pl(id, name, face, tr, win, at) VALUES(?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, face = excluded.face, tr = excluded.tr, win = excluded.win, at = excluded.at', id, JSON.stringify(name3(p.name)), word(p.face, HERO) || 'foxy', int(p.tr, 0, 1e6), int(p.win, 0, 1e6), Date.now()); return json({ ok: 1 });
    }
    // how many new players may be made, so nobody can fill the storage
    if (what === 'room') {
      const hour = Math.floor(Date.now() / 36e5), by = String(q.by).slice(0, 80); if (this.news.hour !== hour) this.news = { hour, n: 0, by: new Map() }; const n = (this.news.by.get(by) ?? 0) + 1; if (n > 400 || this.news.n > 30_000) return json({ no: 'many' }); this.news.by.set(by, n); this.news.n++; return json({ ok: 1 });
    }
    if (what === 'table') {
      const kind = q.kind, id = word(q.id, ID), mine = id ? sql.exec<{ tr: number; at: number }>('SELECT tr, at FROM pl WHERE id = ?', id).toArray()[0] : undefined, total = Number(sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM pl').one().n);
      const rank = mine ? 1 + Number(sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM pl WHERE tr > ? OR (tr = ? AND at < ?)', mine.tr, mine.tr, mine.at).one().n) : 0; let rows: unknown[], first = 1;
      if (kind === 'pals') { const ids = words(q.pals, ID, 60); if (id) ids.push(id); rows = ids.length ? this.rows(`SELECT id, name, face, tr, win FROM pl WHERE id IN (${ids.map(() => '?').join(',')}) ORDER BY tr DESC, at ASC`, ...ids) : []; }
      else if (kind === 'league') {
        const tr = int(q.tr, 0, 1e6); let l = 0; while (LEAGUES[l + 1]! <= tr) l++; const lo = LEAGUES[l]!, hi = LEAGUES[l + 1]!; first = 1 + Number(sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM pl WHERE tr >= ?', hi).one().n);
        rows = this.often('l' + l, () => this.rows('SELECT id, name, face, tr, win FROM pl WHERE tr >= ? AND tr < ? ORDER BY tr DESC, at ASC LIMIT 100', lo, hi));
      } else rows = this.often('all', () => this.rows('SELECT id, name, face, tr, win FROM pl ORDER BY tr DESC, at ASC LIMIT 100'));
      return json({ rows, rank, total, first });
    }
    return json({ no: 'what' });
  }
}
