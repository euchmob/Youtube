/**
 * One player: who they are, their trophies, and a copy of their progress.
 * A device proves itself with a key of its own. Only fingerprints of keys are kept here.
 */
import type { Env } from './env';
import { ask, day, hash, HERO, int, json, KEY, name3, same, secret, word, type Card, type Obj } from './util';

interface Me extends Card {
  /** fingerprints of the keys of this player's devices, the oldest first */ keys: string[];
  /** fingerprint of the link that brings a new device in */ lh: string;
  best: number; made: number; at: number;
  /** matches that were already counted */ done: string[];
  /** matches of today by rival: [day, how many] */ pals: Record<string, [number, number]>;
  /** robots: [day, how many, when the last one ended] */ rob: [number, number, number];
}
const LEAGUES = [0, 200, 500, 900, 1400, 2000, 2800, 3800];
/** a league that was reached is kept, up to the middle of the ladder */
const floor = (top: number): number => { let f = 0; for (const x of LEAGUES) if (x <= top && x <= 1400) f = x; return f; };
const card = (m: Me): Card => ({ id: m.id, name: m.name, face: m.face, tr: m.tr, top: m.top, win: m.win, loss: m.loss, row: m.row });
const DEVICES = 12, FRIEND_GAMES = 5, SAME_GAMES = 8, ROBOTS = 40, ROBOT_GAP = 75_000;

export class Player {
  constructor(private ctx: DurableObjectState, private env: Env) {}

  async handle(what: string, q: Obj): Promise<Response> {
    const S = this.ctx.storage, me = await S.get<Me>('me');
    if (what === 'make') {
      if (me) return json({ no: 'taken' });
      const id = String(q.room).slice(2), key = secret(24), link = secret(24), now = Date.now();
      const m: Me = { id, name: name3(q.name), face: word(q.face, HERO) || 'foxy', tr: 0, top: 0, win: 0, loss: 0, row: 0, best: 0, keys: [await hash(key)], lh: await hash(link), made: now, at: now, done: [], pals: {}, rob: [0, 0, 0] };
      await S.put('me', m); return json({ id, key, link, p: card(m) });
    }
    if (!me) return json({ no: 'unknown' });
    // these two are only asked by our own rooms, never from outside
    if (what === 'settle') return json(await this.settle(me, q));
    if (what === 'look') return json({ p: card(me) });
    const viaLink = !q.key && !!q.link, print = await hash(word(viaLink ? q.link : q.key, KEY));
    if (viaLink ? !same(me.lh, print) : !me.keys.some((k) => same(k, print))) return json({ no: 'key' });
    switch (what) {
      case 'auth': {
        let write = false; const out: Obj = {}, face = word(q.face, HERO);
        if (Array.isArray(q.name)) { const n = name3(q.name); if (n.join() !== me.name.join()) { me.name = n; write = true; } }
        if (face && face !== me.face) { me.face = face; write = true; }
        const shown = write; if (viaLink) { const key = secret(24); me.keys.push(await hash(key)); while (me.keys.length > DEVICES) me.keys.shift(); out.key = key; write = true; }
        if (write) { me.at = Date.now(); await S.put('me', me); if (shown && me.win + me.loss) await this.show(me); }
        out.p = card(me); out.id = me.id; out.at = (await S.get<number>('at')) ?? 0; return json(out);
      }
      case 'save': {
        // a device that has not seen the latest copy has to read it first, or it would wipe what another device reached
        const s = q.s, was = (await S.get<number>('at')) ?? 0; if (typeof s !== 'string' || s.length > 90_000 || s[0] !== '{') return json({ no: 'size' }); if (was && q.at !== was) return json({ no: 'old' });
        const at = Math.max(Date.now(), was + 1); await S.put({ save: s, at }); return json({ ok: 1, at });
      }
      case 'load': return json({ s: (await S.get<string>('save')) ?? null, at: (await S.get<number>('at')) ?? 0 });
      case 'relink': { const link = secret(24); me.lh = await hash(link); await S.put('me', me); return json({ link }); }
      case 'robot': return json(await this.robot(me, q));
      default: return json({ no: 'what' });
    }
  }

  private async show(me: Me): Promise<void> { await ask(this.env, 'league', 'league', 'put', { p: card(me) }); }
  private count(me: Me, win: number, d: number): number {
    const was = me.tr; me.tr = Math.max(floor(me.top), me.tr + d); me.top = Math.max(me.top, me.tr);
    if (win > 0) { me.win++; me.row++; me.best = Math.max(me.best, me.row); } else if (!win) { me.loss++; me.row = 0; }
    me.at = Date.now(); return me.tr - was;
  }
  /** a match between two people ended. win: 1, 0, or -1 for a draw */
  private async settle(me: Me, q: Obj): Promise<Obj> {
    const match = String(q.match), rival = String(q.rival), win = int(q.win, -1, 1, 0); if (me.done.includes(match)) return { p: card(me), d: 0 };
    const today = day(), was = me.pals[rival], n = was && was[0] === today ? was[1] : 0, free = n >= (q.friend ? FRIEND_GAMES : SAME_GAMES);
    for (const k in me.pals) if (me.pals[k]![0] !== today) delete me.pals[k]; me.pals[rival] = [today, n + 1]; me.done.push(match); if (me.done.length > 30) me.done.shift();
    const d = this.count(me, win, free ? 0 : int(q.d, -60, 60, 0)); await this.ctx.storage.put('me', me); await this.show(me); return { p: card(me), d, free: free ? 1 : 0 };
  }
  /** a match against a robot. It pays less and less, and not without end */
  private async robot(me: Me, q: Obj): Promise<Obj> {
    const now = Date.now(), today = day(now); if (me.rob[0] !== today) me.rob = [today, 0, me.rob[2]]; if (now - me.rob[2] < ROBOT_GAP) return { p: card(me), d: 0, no: 'soon' };
    const win = q.win ? 1 : 0, free = me.rob[1] >= ROBOTS, up = me.tr < 500 ? 24 : me.tr < 900 ? 18 : me.tr < 1400 ? 12 : me.tr < 2000 ? 7 : 3, down = me.tr < 200 ? 5 : me.tr < 500 ? 9 : me.tr < 900 ? 13 : 16;
    me.rob = [today, me.rob[1] + 1, now]; const d = this.count(me, win, free ? 0 : win ? up : -down); await this.ctx.storage.put('me', me); await this.show(me); return { p: card(me), d, free: free ? 1 : 0 };
  }
}
