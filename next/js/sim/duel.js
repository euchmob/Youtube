// One side of a duel. Both sides get the same island, the same gold and the same waves at the same moments; the bakery does not
// count here. A pack sent to the neighbour costs gold once and pays a little with every wave that follows.
import { Game } from './game.js';
import { endlessWaves, endBase } from './waves.js';
import { MOBS, threat } from '../data/mobs.js';
import { DUEL, PACKS, ROADS, gapOf, packCost, NOCARDS } from '../data/duel.js';

// what wave w is worth: like an endless game that runs ahead of its waves, and after wave 10 it has no mercy, so every duel ends
const K = { s: 1.72, hp: 1, r: 1.12 }; // measured with tests/duel.mjs: equal rivals meet their end around wave 10 or 11, after five or six minutes
export const duelBase = (w) => endBase(1 + (w - 1) * K.s) * K.hp * (w > 10 ? Math.pow(K.r, w - 10) : 1);
export class DuelGame extends Game {
  // o: { map, seed, deck, spells, world, rich: how much a robot earns next to a person }
  constructor(o) {
    super({ ...o, mode: 'duel', last: 0, lives: DUEL.lives, gold: Math.round(DUEL.gold * (0.5 + 0.5 * (o.rich || 1))), waves: endlessWaves(o.seed, 0, { base: duelBase, gold: DUEL.pay, roads: ROADS }), bake: {}, meta: {}, mast: {}, heat: 0, tier: 0 });
    this.income = DUEL.income; this.nextAt = Math.round(DUEL.first * 60); this.wait = DUEL.first; this.restT = DUEL.first; this.ban = NOCARDS; this.packT = PACKS.map(() => 0); this.gave = 0; this.gaveN = 0; this.gotN = 0; this.side = 0;
  }
  earn(v, x, z, big) { super.earn(v * (this.rich || 1), x, z, big); }
  step() {
    if (this.phase === 'over') return; if (this.tick >= this.nextAt) { this.restT = gapOf(this.wave + 1); this.nextAt += Math.round(this.restT * 60); this.startWave(); }
    this.wait = 0; for (let i = 0; i < this.packT.length; i++) if (this.packT[i] > 0) this.packT[i]--; super.step(); this.wait = Math.max(0, (this.nextAt - this.tick) / 60);
  }
  // the clock does not wait for the last wave to be over
  startWave() {
    let left = null; if (this.phase === 'wave') { left = this.queue.map((q) => ({ ...q, t: Math.max(0, q.t - this.waveT) })); this.endWave(); } const ok = super.startWave(false); if (left && left.length) { this.queue = left.concat(this.queue).sort((a, b) => a.t - b.t); } this.wait = 0; this.earn(this.income, this.board.end[0], this.board.end[1], 1); this.emit('income', { v: this.income }); return ok;
  }
  // a pack that came between two waves is no wave of its own
  endWave() { if (this.side) { this.side = 0; this.phase = 'build'; return; } const w = this.wait; super.endWave(); this.wait = w; }
  // ---- presents ---------------------------------------------------------------------------------------------------
  packPrice(i) { return packCost(i, this.wave); }
  canGive(i) { const P = PACKS[i]; return !!P && this.phase !== 'over' && this.wave >= P.from && this.packT[i] <= 0 && this.gold >= this.packPrice(i); }
  // records only a duel knows: ['x','g',pack] sends one, ['x','r',pack,wave] one arrives
  extra(a) {
    const i = a[2], P = PACKS[i]; if (!P) return false; if (a[1] === 'g') { if (!this.canGive(i)) return false; const c = this.packPrice(i); this.gold -= c; this.income += Math.max(1, Math.round(c * P.inc)); this.packT[i] = P.cd * 60; this.gave += c; this.gaveN++; this.emit('gave', { i, c }); return true; }
    if (a[1] === 'r') { const w = Math.max(1, Math.min(60, a[3] | 0)); this.gotN++; this.emit('got', { i }); this.after(3, () => this.pack(i, w)); return true; } return false;
  }
  pack(i, w) {
    if (this.phase === 'over') return; const P = PACKS[i], m = MOBS[P.id], hp = (duelBase(w) * P.share) / (P.n * threat(m) * (P.giga ? 5.2 : 1)), pi = (this.gotN + i) % this.paths.length, b = (packCost(i, w) * 0.12) / P.n; if (this.phase === 'build') { this.phase = 'wave'; this.queue = []; this.waveT = 0; this.side = 1; }
    for (let k = 0; k < P.n; k++) this.queue.push({ t: this.waveT + k * P.gap, i: 9, g: { type: P.id, n: P.n, gap: P.gap, hp, bounty: b, path: pi, giga: P.giga ? 1 : 0, gift: 1 } }); this.queue.sort((a, q) => a.t - q.t);
  }
  save() { return { ...super.save(), duel: { income: this.income, nextAt: this.nextAt, tick: this.tick, gave: this.gave, gaveN: this.gaveN, gotN: this.gotN, packT: this.packT.slice() } }; }
}
