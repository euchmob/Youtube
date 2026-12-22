/** Where people wait for a rival. The longer somebody waits, the further we look. */
import type { Env } from './env';
import { ask, HERO, ID, int, isObj, json, KEY, name3, secret, word, type Obj } from './util';

interface Guest { role: 'lobby'; id: string; tr: number; v: number; at: number; gone: number }
const NEAR = 110, WIDER = 45, BEAT = 1500, LONG = 16 * 60_000;

export class Lobby {
  private games: Map<string, number> | null = null;
  constructor(private ctx: DurableObjectState, private env: Env) {}

  private guests(): [WebSocket, Guest][] { const out: [WebSocket, Guest][] = []; for (const ws of this.ctx.getWebSockets()) { const g = ws.deserializeAttachment() as Guest | null; if (g && g.id && !g.gone && ws.readyState === 1) out.push([ws, g]); } return out; }
  private async live(): Promise<Map<string, number>> { if (!this.games) this.games = new Map((await this.ctx.storage.get<[string, number][]>('games')) ?? []); const now = Date.now(); for (const [k, t] of this.games) if (now - t > LONG) this.games.delete(k); return this.games; }
  private async crowd(): Promise<number> { return this.guests().length + (await this.live()).size * 2; }

  async handle(what: string, q: Obj): Promise<Response> {
    const G = await this.live(); if (what === 'on') { G.set(String(q.match), Date.now()); await this.ctx.storage.put('games', [...G]); } else if (what === 'off') { if (G.delete(String(q.match))) await this.ctx.storage.put('games', [...G]); }
    return json({ n: await this.crowd() });
  }
  open(ws: WebSocket): void { ws.serializeAttachment({ role: 'lobby', id: '', tr: 0, v: 0, at: 0, gone: 0 } satisfies Guest); }
  async message(ws: WebSocket, m: Obj): Promise<void> {
    if (m.t !== 'hi') return; const id = word(m.id, ID), a = id ? await ask(this.env, 'p-' + id, 'player', 'auth', { key: word(m.key, KEY), name: Array.isArray(m.name) ? name3(m.name) : null, face: word(m.face, HERO) }) : { no: 'id' };
    if (!isObj(a.p)) { ws.send(JSON.stringify({ t: 'no', why: 'key' })); ws.close(1000); return; }
    for (const [o, g] of this.guests()) if (g.id === id && o !== ws) { o.serializeAttachment({ ...g, gone: 1 }); try { o.send('{"t":"no","why":"twice"}'); o.close(1000); } catch { /* gone already */ } }
    ws.serializeAttachment({ role: 'lobby', id, tr: int(a.p.tr, 0, 1e6), v: int(m.v, 0, 1e6), at: Date.now(), gone: 0 } satisfies Guest); ws.send(JSON.stringify({ t: 'wait', n: await this.crowd(), tr: a.p.tr })); await this.pair();
  }
  private async pair(): Promise<void> {
    const L = this.guests().sort((a, b) => a[1].v - b[1].v || a[1].tr - b[1].tr), now = Date.now(); let left = L.length;
    for (;;) {
      let best = -1, bd = 1e9; for (let i = 0; i + 1 < L.length; i++) { const a = L[i]![1], b = L[i + 1]![1]; if (a.v !== b.v || a.id === b.id) continue; const d = Math.abs(a.tr - b.tr), reach = NEAR + (WIDER * Math.max(now - a.at, now - b.at)) / 1000; if (d <= reach && d < bd) { bd = d; best = i; } } if (best < 0) break;
      const two = L.splice(best, 2), room = 'm-' + secret(14); left -= 2; for (const [ws, g] of two) { ws.serializeAttachment({ ...g, gone: 1 }); try { ws.send(JSON.stringify({ t: 'match', room })); } catch { /* the room will notice that nobody came */ } }
    }
    if (left > 1) await this.ctx.storage.setAlarm(now + BEAT);
  }
  async alarm(): Promise<void> { await this.pair(); }
}
