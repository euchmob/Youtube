// A player made of simple rules. skill: 'good' plans, 'casual' buys what looks nice, 'lazy' barely tries.
import { Game, DT } from '../docs/js/sim/game.js';
import { HEROES, HERO_IDS, SYNERGIES } from '../docs/js/data/heroes.js';
import { SPELLS, SPELL_IDS } from '../docs/js/data/meta.js';
import { tx, tz, COLS, ROWS } from '../docs/js/sim/path.js';
import { rng, hyp } from '../docs/js/core/util.js';

export const unlocked = (L) => HERO_IDS.slice(0, Math.min(20, 4 + L));
export function power(type, lvl, br = 0) {
  const d = HEROES[type], s = d.t[lvl < 4 ? lvl - 1 : 2 + br], k = s.kind || d.kind, c = 1 + (s.crit || 0) * ((s.critX || 2) - 1);
  switch (k) {
    case 'bolt': return (s.dmg * c * s.rate * (s.n ? 1 + (s.n - 1) * 0.55 : 1) + (s.burn || 0) * 1.5) * (s.splash ? 1.7 : 1) * (s.sure ? 1.2 : 1) + (s.slow ? 14 * lvl : 0) + (s.ghost ? s.gdmg * s.ghost * 0.55 : 0);
    case 'multi': return s.dmg * c * s.rate * s.n * 0.85 + (s.burn || 0) * 2.5;
    case 'lob': return d.zone ? s.dps * Math.min(1.6, s.zt * s.rate) * 1.7 : (s.dmg * (s.n || 1) * 0.8 + (s.bomblets || 0) * s.bdmg * 1.5) * s.rate * 2 * (s.splash || 1);
    case 'line': return s.dmg * c * s.rate * (s.giant ? 7 : 2) * (s.n ? 1.9 : 1);
    case 'chain': return s.dmg * s.rate * Math.min(s.chain, 4) * 0.85 + (s.burst ? s.dmg * s.rate * 1.2 : 0) + (s.sky ? s.sky * s.skyDmg * s.rate * 1.5 : 0);
    case 'cone': return (s.dps + s.burn) * 1.8 * (s.ramp ? 1.5 : 1); case 'hive': return s.dmg * s.n * s.hits * 0.9 + (s.poison || 0) * 2;
    case 'beam': return s.dps * (1 + s.ramp) * 0.42 * (s.n ? 2.2 : 1) * (s.line ? 1.5 : 1); case 'spin': return (s.dmg * s.rate + (s.burn || 0)) * 2.1;
    case 'eat': return (s.bite / s.digest) * 0.75 * (s.n ? 2 : 1); case 'aura': return 40 * lvl; case 'income': return 30 * lvl; case 'well': return s.dps * s.wt * s.rate * 2 + 30 * lvl;
    case 'time': return s.dps * 2 + 30 * lvl; case 'ray': return s.dmg * s.rate * (s.n || 1) * 2.1 * (s.pct ? 1.6 : 1); case 'blizzard': return s.dps * 2.2 + 60;
  } return 10;
}
function cover(g, c, r, range) { let n = 0; const x = tx(c), z = tz(r), R = Math.min(range, 6); for (const p of g.map.paths) for (let i = 0; i < p.n; i += 2) { const dx = p.lut[i * 4] - x, dz = p.lut[i * 4 + 1] - z; if (dx * dx + dz * dz < R * R) n++; } return (n * 0.1) / g.map.paths.length; }

export function pickDeck(L, skill, R) {
  const U = unlocked(L); if (U.length <= 6) return U; const fresh = U[U.length - 1];
  if (skill === 'good') { const rank = [...U].sort((a, b) => power(b, 3) / total(b) - power(a, 3) / total(a)), d = new Set(rank.slice(0, 4)); if (U.includes('pengwiz')) d.add('pengwiz'); if (U.includes('panda')) d.add('panda'); for (const h of rank) if (d.size < 6) d.add(h); return [...d].slice(0, 6); }
  const d = new Set([fresh]); const air = U.filter((k) => HEROES[k].air && !HEROES[k].support), gnd = U.filter((k) => !HEROES[k].support); while (d.size < 4) d.add(R.pick(air)); while (d.size < 5) d.add(R.pick(gnd)); while (d.size < 6) d.add(R.pick(U)); return [...d];
}
const total = (k) => HEROES[k].cost + HEROES[k].up[0] + HEROES[k].up[1];

// plays one step at a time, so the same bot can drive a battle in Node and in the browser
export class Bot {
  constructor(g, o = {}) {
    this.g = g; this.skill = o.skill || 'casual'; this.R = o.R || rng(o.seed || 1); this.deck = g.deck; this.n = 0; this.spent = 0; this.log = []; this.ready = 1; this.ev = {}; this.bites = []; this.onEvent = o.onEvent;
    this.tiles = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (g.map.free(c, r)) this.tiles.push([c, r]); this.cov = new Map();
  }
  cv(c, r, rg) { const k = c + ',' + r + ',' + rg.toFixed(1); if (!this.cov.has(k)) this.cov.set(k, cover(this.g, c, r, rg)); return this.cov.get(k); }
  best(type) {
    const { g, skill, R } = this, d = HEROES[type], rg = d.global ? 3 : d.t[0].range || 1, free = this.tiles.filter(([c, r]) => g.canPlace(c, r)); if (!free.length) return null;
    const val = ([c, r]) => { if (d.kind === 'aura') { let s = 0; for (const h of g.heroes) if (hyp(h.x - tx(c), h.z - tz(r)) <= rg && !h.d.support) s += h.lvl; return s; } let v = this.cv(c, r, rg); if (d.kind === 'income' || d.global) v = -v; for (const S of SYNERGIES) { const o2 = S.a === type ? S.b : S.b === type ? S.a : null; if (o2 && skill === 'good') for (const h of g.heroes) if (h.type === o2 && !h.syn && Math.max(Math.abs(h.c - c), Math.abs(h.r - r)) <= 1) v *= 1.25; } return v; };
    if (skill === 'lazy') return R.pick(free); free.sort((a, b) => val(b) - val(a)); return skill === 'good' ? free[0] : free[R.int(0, Math.min(free.length - 1, 9))];
  }
  buy() {
    const { g, skill, R, deck } = this, w = g.wave, H = g.heroes, dps = H.filter((h) => !h.d.support), want = skill === 'good' ? 3 + w * 0.55 : 3 + w * 0.7, best = (k) => this.best(k), cv = (c, r, x) => this.cv(c, r, x);
    if (skill === 'good') {
      let bv = 0, act = null; const flyers = g.mode !== 'level' || g.waves.slice(w, w + 3).some((W) => W.groups.some((q) => ['mosquito', 'cotton', 'owl', 'bat', 'phoenix', 'spam'].includes(q.type))); const airP = H.filter((h) => h.d.air && !h.d.support).length;
      for (const k of deck) { const d = HEROES[k], cost = g.price(k); if (k === 'hamster' && (w > g.nw * 0.45 || H.some((h) => h.type === k))) continue; if (d.support && k !== 'hamster' && (dps.length < 4 || H.filter((h) => h.type === k).length >= (k === 'panda' ? 2 : 1))) continue; if (H.length >= 20) continue; const t = best(k); if (!t) continue; let v = (power(k, 1) * Math.max(0.4, d.global ? 1.6 : cv(t[0], t[1], d.t[0].range || 1) / 3.2)) / cost; if (flyers && airP < 2 && !d.air) v *= 0.4; if (k === 'pengwiz' && !H.some((h) => h.type === k)) v *= 2; if (H.length > want) v *= 0.55; const same = H.filter((h) => h.type === k).length; v *= 1 / (1 + same * 0.22); if (v > bv) { bv = v; act = { t: 'p', k, at: t, cost }; } }
      for (const h of H) if (h.lvl < 4) { const cost = g.upPrice(h), br = h.lvl === 3 ? (power(h.type, 4, 1) >= power(h.type, 4, 2) ? 1 : 2) : 0, dp = power(h.type, Math.min(4, h.lvl + 1), br) - power(h.type, h.lvl); const v = (dp * Math.max(0.4, h.d.global ? 1.6 : cv(h.c, h.r, h.s.range > 9 ? 3 : h.s.range || 1) / 3.2)) / cost; if (v > bv) { bv = v; act = { t: 'u', h, br, cost }; } }
      if (!act || g.gold < act.cost) return false; if (act.t === 'p') { this.spent += act.cost; return !!g.place(act.k, act.at[0], act.at[1]); } this.spent += act.cost; return g.upgrade(act.h, act.br);
    }
    // others: fill the map first, then upgrade somebody
    if (!g.plan || g.plan.age > 40) { const up = H.filter((h) => h.lvl < 4), place = H.length < want || !up.length || R() < 0.3; if (place && H.length < 18) { const L = deck.filter((k) => !(HEROES[k].support && (dps.length < 3 || H.some((h) => h.type === k)))); g.plan = { k: R.pick(L), age: 0 }; } else if (up.length) { up.sort((a, b) => b.dmg - a.dmg); g.plan = { h: up[R.int(0, Math.min(up.length - 1, 2))], br: R.int(1, 2), age: 0 }; } else return false; }
    const P = g.plan; P.age++; if (P.h) { if (P.h.gone || P.h.lvl > 3) { g.plan = null; return false; } const c = g.upPrice(P.h); if (g.gold < c) return false; this.spent += c; g.plan = null; return g.upgrade(P.h, P.h.lvl === 3 ? P.br : 0); }
    const c = g.price(P.k); if (g.gold < c) return false; const t = best(P.k); if (!t) { g.plan = null; return false; } this.spent += c; g.plan = null; return !!g.place(P.k, t[0], t[1]);
  }
  // everything a player does between two ticks
  before() {
    const { g, skill, R } = this; if (this.ready) { this.ready = 0; for (let i = 0; i < 12; i++) if (!this.buy()) break; if (g.phase === 'ready') g.call(); }
    if (g.phase === 'card') { const L = g.choice; let i = 0; if (skill === 'good') { const pref = ['protein', 'coffee', 'echo', 'bighead', 'dice', 'domino', 'shrink', 'rent', 'workshop', 'glasses', 'duckrain', 'meteors', 'wallet']; i = L.reduce((b, c, j) => { const q = pref.indexOf(c.id), a = pref.indexOf(L[b].id); return (q < 0 ? 99 : q) < (a < 0 ? 99 : a) ? j : b; }, 0); } else i = R.int(0, 2); this.log.push(L[i].id); g.pick(i); }
  }
  after() {
    const { g, skill, R } = this; this.n++; const n = this.n;
    if (n % 30 === 0) for (let i = 0; i < 6; i++) if (!this.buy()) break;
    if (n % 60 === 0 && skill !== 'lazy') { for (const h of g.heroes) if (h.jam > 0 && R() < 0.6) g.tapJam(h); if (g.mobs.length && (skill === 'good' || R() < 0.12)) { const q = g.crowd(1.3); if (q) { const near = g.mobs.filter((m) => hyp(m.x - q.x, m.z - q.z) < 1.4).length; for (const s of g.spells) if (g.cd[s] <= 0 && (near >= 4 || g.boss || g.mobs.some((m) => m.left < 4))) { g.cast(s, q.x, q.z); break; } } } }
    if (this.early && n % 45 === 0 && g.canCall() && g.phase === 'wave' && R() < this.early) g.call();
  }
}

export function play(o) {
  const { level = 0, skill = 'casual', seed = 1, mode = 'level', maxWave = 999, perks } = o, R = rng(seed * 7717 + level * 31), deck = o.deck || pickDeck(level, skill, R);
  const pl = perks ?? { dmg: Math.min(5, level >> 2), rate: Math.min(5, level >> 2), gold: Math.min(5, (level + 2) >> 2), lives: Math.min(3, level >> 3), spell: Math.min(3, level >> 3) };
  const g = new Game({ level, deck, mode, seed: seed * 101 + level, perks: skill === 'lazy' ? {} : pl, mapIndex: mode === 'level' ? level : 24, spells: SPELL_IDS.filter((s) => level + 1 >= SPELLS[s].at || mode !== 'level') });
  const b = new Bot(g, { skill, R }), ev = {}, bites = []; b.early = o.early || 0;
  while (!g.over && b.n < 60 * 60 * 60 && g.wave <= maxWave) {
    b.before(); g.tick(); for (const e of g.ev) { ev[e.k] = (ev[e.k] || 0) + 1; if (e.k === 'bite') bites.push(`${g.wave}:${e.m.type}${e.m.giga ? '!' : ''}`); if (o.onEvent) o.onEvent(e, g); } g.ev.length = 0; b.after();
  }
  const D = {}; for (const h of g.heroes) { D[h.type] = (D[h.type] || 0) + h.dmg; }
  return { level, skill, seed, win: g.win, lives: g.lives, max: g.maxLives, stars: g.starN, wave: g.wave, nw: g.nw, min: b.n / 3600, gold: g.gold, earned: g.stats.gold, spent: b.spent, heroes: g.heroes.length, ults: g.heroes.filter((h) => h.lvl === 4).length, lv: g.heroes.map((h) => h.type + h.lvl + (h.br ? 'ab'[h.br - 1] : '')).join(' '), D, bites, ev, cards: b.log, game: g, best: g.best };
}
