// One duel, without any pictures: my island, a living copy of my rival's, the clock both of us follow, and the messages.
// Both islands are played on both phones from the same seed. Only what the players do travels between them.
import { gameOf } from './run.js';
import { apply } from './acts.js';
import { HEROES } from '../data/heroes.js';
import { SPELLS } from '../data/meta.js';
import { PACKS, DUEL } from '../data/duel.js';
import { Brain } from '../sim/brain.js';

const LATE = 90, now = () => performance.now(); // the copy runs this many steps behind, so his news arrives in time and nothing jumps
const team = (l, all, max, d) => { const v = (Array.isArray(l) ? l : []).filter((id, i, a) => Object.hasOwn(all, id) && a.indexOf(id) === i).slice(0, max); return v.length || !d ? v : d; };
export class Match {
  // o: { round, seed, arena, you, sides: [{ id, name, face, tr, deck, mag }, ...], stake: [win, lose], kind: 'm' | 'f' | 'bot', line, bot: { skill, rich } }
  constructor(o) {
    this.round = o.round; this.kind = o.kind; this.you = o.you; this.line = o.line || null; this.bot = o.bot || null; this.seed = o.seed; this.arena = Math.max(0, Math.min(5, o.arena | 0)); this.stake = o.stake || [0, 0]; const S = o.sides.map((s) => ({ ...s, deck: team(s.deck, HEROES, 6, ['foxy']), mag: team(s.mag, SPELLS, 3) })); this.me = S[o.you]; this.he = S[1 - o.you];
    const run = (s, rich) => ({ kind: 'duel', L: 0, tier: 0, heat: 0, arena: this.arena, seed: o.seed, deck: s.deck, mag: s.mag, bake: {}, meta: {}, mast: {}, at: Date.now(), t: 0, g: null, rolls: 0, roll: 0, picks: 0, taken: 0, rich }); this.run = run(this.me); this.g = gameOf(this.run); this.foe = gameOf(run(this.he, this.bot?.rich)); this.brain = this.bot ? new Brain(this.foe, this.bot.skill, o.seed) : null;
    if (!this.bot) { const f = this.foe, bite = f.bite; f.bite = function (n, m) { bite.call(this, n, m); if (this.phase === 'over') { this.phase = 'wave'; this.lives = 1; this.ev = this.ev.filter((q) => q.k !== 'over'); } }; } // the copy never decides anything: when he loses, he says so
    this.mine = []; this.redo = []; this.queue = []; this.hisN = 0; this.known = 0; this.asked = 0; this.answered = 0; this.at = 0; this.lost = -1; this.hisLost = -1; this.done = null; this.away = false; this.hb = 0; this.view = { l: DUEL.lives, w: 0, g: DUEL.gold }; this.on = () => {}; this.last = PACKS.map(() => -1e9);
  }
  get live() { return !!this.at && !this.done; }
  // the step the clock says we should be at
  due() { return Math.floor((this.line.now() - this.at) * 0.06); }
  // the countdown: seconds until the first step
  get wait() { return this.bot ? Math.max(0, (this.at - now()) / 1000) : Math.max(0, (this.at - this.line.now()) / 1000); }
  start(at) { if (!this.at) this.at = at; }

  // ---- stepping -----------------------------------------------------------------------------------------------
  // n: how many steps this picture is worth. mine(game), his(game) may look at what just happened on each island (game.ev)
  tick(n, mine, his) {
    if (!this.live || this.wait > 0) return 0; const g = this.g; let want = n; if (!this.bot) { const d = this.due() - g.tick; want = d > 40 ? d : d > 5 ? n + 1 : d < -3 ? Math.max(0, n - 1) : n; if (d <= 0 && d < -12) want = 0; this.lag = Math.max(0, d); } const t0 = now(); let did = 0;
    while (did < want && !this.done && (g.phase !== 'over' || this.bot)) { this._redo(); g.step(); did++; this._own(mine); if (this.bot) { this._foe(1, his); if (this._judge()) break; } if ((did & 7) === 7 && now() - t0 > 22) break; }
    if (!this.bot) { const f = this.foe, goal = Math.min(this.due() - LATE, this.known), d = goal - f.tick; this._foe(d > 200 ? Math.min(d, 260) : d > LATE * 0.5 ? n + 1 : d > 0 ? Math.min(n, d) : 0, his); if (!this.redo.length && !this._late()) this._answer(); this.hb += did; if (this.hb >= 60 || (this.lost < 0 && g.phase === 'over')) { this.hb = 0; this._pulse(); } } return did;
  }
  _late() { return this.g.phase !== 'over' && this.due() - this.g.tick > 40; }
  _own(eat) { const g = this.g; if (g.ev.length) { eat?.(g); g.ev.length = 0; } }
  _foe(n, eat) {
    const f = this.foe; for (let i = 0; i < n; i++) { while (this.queue.length && this.queue[0][0] <= f.tick) { const a = this.queue.shift()[1]; try { apply(f, a); } catch { /* his game knows better than our copy of it */ } } try { this.brain?.tick((a) => this._robot(a)); f.step(); } catch { this.sick = 1; break; } if (f.ev.length) { eat?.(f); f.ev.length = 0; } } if (this.bot) this.view = { l: Math.max(0, Math.ceil(f.lives)), w: f.wave, g: Math.round(f.gold) };
  }
  // after the page was opened again: everything I did before, at the same steps
  _redo() { while (this.redo.length && this.redo[0][0] <= this.g.tick) apply(this.g, this.redo.shift()[1]); }

  // ---- what I do ----------------------------------------------------------------------------------------------
  act(a) { const r = apply(this.g, a); if (r !== false && r !== null) this.sent(a, this.g.tick); return r; }
  sent(a, k) { const g = Math.round(this.g.gold); this.mine.push([k, a, g]); if (this.bot) { if (a[0] === 'x' && a[1] === 'g') apply(this.foe, ['x', 'r', a[2], Math.max(1, this.foe.wave)]); return; } this.line.send({ t: 'a', round: this.round, n: this.mine.length, k, a, g }); }
  emote(i) { if (this.bot) return; this.line.send({ t: 'e', i }); }
  quit() { if (this.done) return; if (this.bot) { this.end({ win: 1 - this.you, why: 'quit' }); return; } this.line.send({ t: 'quit' }); }
  ready() { if (this.bot) { this.at = now() + 3400; this.on({ t: 'go' }); } else if (!this.line.send({ t: 'in' })) this.wantIn = 1; }
  _pulse() { const g = this.g, v = { t: 'h', k: g.tick, l: Math.max(0, Math.ceil(g.lives)), w: g.wave, g: Math.round(g.gold) }; if (g.phase === 'over' && this.lost < 0) this.lost = g.tick; if (this.lost >= 0) this.line.send({ t: 'lost', k: this.lost }); else this.line.send(v); }

  // ---- what he does ---------------------------------------------------------------------------------------------
  _take(rec) { const [k, a, g] = rec; if (!Array.isArray(a) || typeof k !== 'number') return; this.hisN++; this.known = Math.max(this.known, k); this.view.g = g; if (a[0] === 'x' && a[1] === 'g') { const P = PACKS[a[2]]; if (P && k - this.last[a[2]] >= P.cd * 60 - 90) { this.last[a[2]] = k; (this.gifts ||= []).push(a[2]); } } this.queue.push([k, a]); }
  // his presents arrive on my island, at my own moment
  _answer() { const l = this.gifts; if (!l || !l.length) return; while (this.answered < l.length) { const i = l[this.answered++]; if (this.g.phase !== 'over') this.act(['x', 'r', i, Math.max(1, this.g.wave)]); } }
  _robot(a) { if (apply(this.foe, a) === false) return; if (a[0] === 'x' && a[1] === 'g') this.act(['x', 'r', a[2], Math.max(1, this.g.wave)]); }
  _judge() { const a = this.g.phase === 'over', b = this.foe.phase === 'over'; if (!a && !b) return false; this.lost = a ? this.g.tick : -1; this.hisLost = b ? this.foe.tick : -1; this.end({ win: a && b ? -1 : b ? this.you : 1 - this.you, why: 'lost' }); return true; }
  end(m) { if (this.done) return; const d = m.d || []; this.done = { ...m, won: m.win === this.you, draw: m.win < 0, tr: d[this.you] || 0, free: (m.free || [])[this.you], card: (m.p || [])[this.you], wave: this.g.wave, his: Math.max(this.view.w, this.foe.wave) }; this.on({ t: 'end' }); }

  // everything the room says about the match. The rest of the messages belong to the screens
  hear(m) {
    switch (m.t) {
      case 'go': if (!this.at) { this.at = m.at; if (Math.abs(this.line.skew) < 1e-6 && m.now) this.line.skew = m.now - Date.now(); this.on(m); } return true;
      case 'a': if (m.n === this.hisN + 1) this._take(m.d); return true;
      case 'h': this.known = Math.max(this.known, m.k); this.view = { l: m.l, w: m.w, g: m.g }; if (this.away) { this.away = false; this.on({ t: 'back' }); } if (m.n > this.hisN) this.line.renew(); return true;
      case 'log': { if (m.own?.length) { const first = m.mine - m.own.length; if (first <= this.mine.length) { const more = m.own.slice(this.mine.length - first); this.mine.push(...more); if (this.g.tick === 0 || this.redo.length) this.redo.push(...more); this.answered = this.mine.filter((q) => q[1][0] === 'x' && q[1][1] === 'r').length; } } for (let n = m.mine; n < this.mine.length; n++) { const [k, a, g] = this.mine[n]; this.line.send({ t: 'a', round: this.round, n: n + 1, k, a, g }); } for (const r of m.his || []) this._take(r); this.known = Math.max(this.known, m.k || 0); return true; }
      case 'miss': for (let n = m.n; n < this.mine.length; n++) { const [k, a, g] = this.mine[n]; this.line.send({ t: 'a', round: this.round, n: n + 1, k, a, g }); } return true;
      case 'lost': this.hisLost = m.k; this.view.l = 0; this.on(m); return true;
      case 'off': this.away = true; this.on(m); return true;
      case 'end': if (m.round === this.round || m.round === undefined) this.end(m); return true;
      case 'up': if (this.wantIn) { this.wantIn = 0; this.line.send({ t: 'in' }); } return true;
    }
    return false;
  }
  // for saying hello again: which match, how many of my own records and of his I still have
  get mark() { return { round: this.round, n: this.mine.length, r: this.hisN }; }
}
