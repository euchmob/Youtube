// The robot rival. It sees what a person sees, decides one thing at a time, and is as quick and as clever as its skill (0..1) says.
import { HEROES, DUOS } from '../data/heroes.js';
import { MOBS } from '../data/mobs.js';
import { CARD, drawCards } from '../data/cards.js';
import { SPELLS } from '../data/meta.js';
import { PACKS } from '../data/duel.js';
import { kitOf } from './kits.js';
import { tx, tz } from './board.js';
import { rng } from '../core/util.js';

const ARM = { sharp: 1, smash: 0.6, ice: 0.6, fire: 0.45, shock: 0.2 };
export class Brain {
  constructor(g, skill, seed) { this.g = g; this.k = skill; this.R = rng(seed * 13 + 7); this.t = 1.5; this.plan = new Map(); this.offered = 0; this.greed = 0.35 + this.R() * 0.5; this.spots = []; for (let r = 0; r < 9; r++) for (let c = 0; c < 16; c++) if (g.board.free(c, r)) this.spots.push([c, r]); const k = skill; this.fit = k; this.eye = k; this.sure = k; this.save = k; this.quick = k; this.many = 9 + k * 6; }
  // how much road a tile sees; more for the end, and more for a road nobody watches
  cover(c, r, range) {
    const g = this.g, b = [0, 0, 0, 0, 0], x = tx(c), z = tz(r), open = Math.max(g.paths.length, Math.min(g.board.paths.length, g.next?.open || 1)); let sum = 0;
    for (let i = 0; i < open; i++) { const P = g.board.paths[i]; let n = 0; for (let d = 1; d < P.len; d += 0.6) { P.at(d, b); if ((b[0] - x) ** 2 + (b[1] - z) ** 2 < range * range) n += 0.8 + (0.4 * d) / P.len; } if (open > 1) { let have = 0, all = 1; for (const h of g.heroes) { all += h.spent; const rr = Math.min(5, HEROES[h.id].range || 1.7); let k = 0; for (let d = 1; d < P.len; d += 1.6) { P.at(d, b); if ((b[0] - h.x) ** 2 + (b[1] - h.z) ** 2 < rr * rr) k++; } have += h.spent * Math.min(1, k / 2.4); } n /= 0.25 + have / all; } sum += n; } return sum;
  }
  // how good a hero's damage is against what is coming
  fits(id, path) { const g = this.g, H = HEROES[id], kind = path === undefined ? H.k : kitOf(id, path).kind || H.k; let s = 0, t = 0; for (const wv of [g.next, g.wv]) if (wv) for (const q of wv.groups) { const m = MOBS[q.type], w = m.hp * q.hp * q.n * (q.giga ? 5 : 1); t += w; const fly = m.fly > 0.3; s += w * (fly && !H.air ? 0.1 : !fly && !H.ground ? 0.1 : 1) * (m.res[kind] ?? 1) * (1 - (m.armor || 0) * (ARM[kind] || 0)); } return t ? s / t : 1; }
  // one decision. Returns a record for core/acts.js, or null
  spend() {
    const g = this.g, R = this.R, k = this.fit, opts = []; if (g.heroes.length < this.many) for (const id of g.deck) { const H = HEROES[id]; if (H.support && (g.heroes.length < 3 || g.count(id) >= 2)) continue; if (id === 'hamster' && (g.count(id) > 0 || g.wave > 6)) continue; const p = g.price(id), v = (1 - k) * (0.6 + 0.6 * R()) + k * this.fits(id); opts.push({ id, p: Math.max(5, p), v: ((H.cost * v) / Math.max(5, p)) * (g.heroes.length < 3 ? 1.5 : 1) * (g.count(id) ? 0.85 : 1.1) }); }
    for (const h of g.heroes) if (h.path.length < 3) { if (!this.plan.has(h.uid)) { const c = []; for (const a of 'LR') for (const b of 'LR') for (const d of 'LR') c.push([(0.75 + 0.5 * R()) * (1 - k + k * this.fits(h.id, a + b + d)), a + b + d]); c.sort((a, b) => b[0] - a[0]); this.plan.set(h.uid, c[0][1]); } const s = this.plan.get(h.uid)[h.path.length], p = g.upPrice(h, s), C = HEROES[h.id].cost, gain = [1.1, 2.5, 7.4][h.path.length] * C, v = (1 - k) * (0.7 + 0.5 * R()) + k * this.fits(h.id, h.path + s); opts.push({ h, s, p: Math.max(5, p), v: ((gain * v) / Math.max(5, p)) * 0.8 * [1, 1.05, 1.35][h.path.length] }); }
    if (!opts.length) return null; opts.sort((a, b) => b.v - a.v); let b = opts[0]; if (R() > 0.45 + this.sure * 0.6) b = R.pick(opts.slice(0, 5)); if (b.p > g.gold) { if (b.h && b.p < g.gold * (1 + this.save) && g.heroes.length > 3) return null; b = opts.find((q) => q.p <= g.gold); if (!b) return null; } if (b.h) return ['u', b.h.uid, b.s];
    const H = HEROES[b.id], range = H.range || 1.7; let best = null, bs = -1; for (const [c, r] of this.spots) { if (!g.canPlace(c, r)) continue; let s; if (H.support) { s = 0.01 * R(); for (const h of g.heroes) if (!HEROES[h.id].support && Math.hypot(h.c - c, h.r - r) < 1.7) s += h.spent; } else { s = this.cover(c, r, Math.min(range, 5)); for (const h of g.heroes) if (HEROES[h.id].support && Math.hypot(h.c - c, h.r - r) < 1.7) s *= 1.35; if (k > 0.6) for (const d of DUOS) if (d.a === b.id || d.b === b.id) for (const h of g.heroes) if (h.id === (d.a === b.id ? d.b : d.a) && Math.hypot(h.c - c, h.r - r) < 1.7) s *= 1.15; } s *= 1 - (1 - this.eye) * R(); if (s > bs) { bs = s; best = [c, r]; } } return best ? ['p', b.id, best[0], best[1]] : null;
  }
  // presents for the neighbour: early ones for the income, late ones to win. Someone who is being eaten stops giving
  give() {
    const g = this.g, R = this.R, w = g.wave; if (!g.packT || w < 1) return null; const worry = g.lives < g.maxLives * 0.45 ? 0.35 : 1, budget = g.gold * (w < 4 ? 0.55 : w < 10 ? 0.4 : 0.55) * this.greed * worry * (0.5 + this.k * 0.7); let b = null; for (let i = 0; i < PACKS.length; i++) if (g.canGive(i) && g.packPrice(i) <= budget) { const v = (w < 9 ? PACKS[i].inc * 10 : PACKS[i].share * 3) * (0.6 + 0.8 * R()); if (!b || v > b.v) b = { i, v }; } return b ? ['x', 'g', b.i] : null;
  }
  spell() { const g = this.g; for (const s of g.spells) if (g.spellCd[s] <= 0) { if (!SPELLS[s].aim) { if (g.mobs.length > 6) return ['c', s, 0, 0]; continue; } const m = g.crowd(0, 0, 99, 1.4, 1, 1); if (m && (g.left(m) < m.P.len * (0.3 + this.k * 0.25) || g.mobs.length > 14)) return ['c', s, m.x, m.z]; } return null; }
  // called every step; act(record) does it
  tick(act) {
    const g = this.g; if (g.phase === 'over') return; if (g.wave && g.wave % 3 === 0 && g.phase === 'build' && this.offered !== g.wave && !g.side) { this.offered = g.wave; const off = drawCards(g, g.mods.four ? 4 : 3, 0).sort((a, b) => CARD[b].r - CARD[a].r); if (off.length) act(['d', this.R() < 0.3 + this.k * 0.6 ? off[0] : this.R.pick(off)]); return; }
    this.t -= 1 / 60; if (this.t > 0) return; this.t = (0.8 + (1 - this.quick) * 2.2) * (0.7 + 0.6 * this.R());
    if (this.R() < 0.35 + this.k * 0.6) for (const h of g.heroes) if (h.sleep > 0 || h.jam > 0 || h.ice > 0) { act(['k', h.uid]); this.t = 0.35; return; } if (this.k > 0.4) for (const m of g.mobs) if (((m.hide || m.veil > 0) && m.rev <= 0) && this.R() < this.k * 0.5) { act(['t', m.uid]); return; }
    const s = g.phase === 'wave' ? this.spell() : null; if (s) { act(s); return; } if (this.R() < 0.4) { const q = this.give(); if (q) { act(q); return; } } const a = this.spend(); if (a) act(a);
  }
}
// a robot for somebody with that many trophies: quicker, cleverer and richer
export const robotFor = (tr) => ({ skill: Math.min(0.95, 0.3 + tr / 2300), rich: tr < 900 ? 0.58 + (0.42 * tr) / 900 : Math.min(1.55, 1 + (tr - 900) / 5800) });
