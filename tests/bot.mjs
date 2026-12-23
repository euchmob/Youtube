// Bots that play like people do: one that only knows the basics, one that thinks.
import { Game } from '../docs/js/sim/game.js';
import { HEROES, HERO_IDS, stepCost, KIND_IDS, DUOS } from '../docs/js/data/heroes.js';
import { MOBS, threat } from '../docs/js/data/mobs.js';
import { CARD, drawCards } from '../docs/js/data/cards.js';
import { PERKS, SPELL_IDS, SPELLS, masteryDmg } from '../docs/js/data/meta.js';
import { MAPS, ARENAS, mapOf } from '../docs/js/data/levels.js';
import { levelWaves, endlessWaves, WAVES, startGold } from '../docs/js/sim/waves.js';
import { kitOf } from '../docs/js/sim/kits.js';
import { rng } from '../docs/js/core/util.js';
import { tx, tz } from '../docs/js/sim/board.js';
globalThis.STRICT = 1; // a slip that players would never notice is an error here

const ORDER = HERO_IDS; // heroes open in this order
// what a player owns after so many levels. k: how much of the possible roguelite upgrades is bought (0..1)
export function progress(L, k = 1) {
  const open = Math.min(20, 4 + L), p = Math.max(0, Math.min(1, (L / 24) * k)), meta = {}, bake = {}, mast = {};
  for (const P of PERKS) { const v = Math.floor((P.max || P.n || 5) * p + 0.35 * k); if (v > 0) meta[P.id] = Math.min(P.max || 5, v); }
  ORDER.slice(0, open).forEach((id, i) => { const n = Math.max(0, Math.min(4, Math.floor(k * (0.6 + (L - i * 0.5) * 0.28)))); bake[id] = [0, 1, 2, 3].map((j) => (j < n ? 1 : 0)); mast[id] = 0.025 * Math.max(0, Math.min(10, Math.round(k * (L - i) * 0.45))); });
  return { deck: ORDER.slice(0, open), meta, bake, mast, spells: SPELL_IDS.filter((s) => SPELLS[s].at <= L) };
}
function cover(g, c, r, range) { // how much road a spot sees: more for the part before the cookie, and more for a road that nobody watches yet
  let sum = 0; const x = tx(c), z = tz(r), b = [0, 0, 0, 0, 0], open = Math.max(g.paths.length, Math.min(g.board.paths.length, g.next?.open || 1)), L = g.board.paths.slice(0, open).map((P) => [P, 1]); for (const wv of [g.next, g.wv]) if (wv) for (const q of wv.groups) if (MOBS[q.type].g === 'glide') { const A = g.airPath(q.path || 0); if (!L.some((e) => e[0] === A)) L.push([A, 1.5]); }
  for (const [P, w] of L) { let n = 0; for (let d = 1; d < P.len; d += 0.4) { P.at(d, b); if ((b[0] - x) ** 2 + (b[1] - z) ** 2 < range * range) n += 0.8 + (0.4 * d) / P.len; } if (L.length > 1) { let have = 0, all = 1; for (const h of g.heroes) { all += h.spent; const rr = Math.min(5, HEROES[h.id].range || 1.7); let k = 0; for (let d = 1; d < P.len; d += 1.2) { P.at(d, b); if ((b[0] - h.x) ** 2 + (b[1] - h.z) ** 2 < rr * rr) k++; } have += h.spent * Math.min(1, k / 3); } sum += (n * w) / (0.25 + have / all); } else sum += n; }
  return sum;
}
function kindScore(g, id, path) { // how good its damage is against what comes
  const kind = path === undefined ? HEROES[id].k : kitOf(id, path).kind || HEROES[id].k; let s = 0, t = 0; for (const wv of [g.next, g.wv]) if (wv) for (const q of wv.groups) { const m = MOBS[q.type], w = m.hp * q.hp * q.n * (q.giga ? 5 : 1); t += w; const fly = m.fly > 0.3; s += w * (fly && !HEROES[id].air ? 0.1 : !fly && !HEROES[id].ground ? 0.1 : 1) * (m.res[kind] ?? 1) * (1 - (m.armor || 0) * ({ sharp: 1, smash: 0.6, ice: 0.6, fire: 0.45, shock: 0.2 }[kind] || 0)); } return t ? s / t : 1;
}
const CARDV = { common: 1, rare: 1.6, legendary: 2.6 };
export function play(o) { // { mode, L, seed, skill: 0 basic / 1 good, prog, tier, heat, max, only: hero id }
  const prog = o.prog || progress(o.L ?? 12, 0), R = rng((o.seed || 1) * 97 + 5), lvl = o.mode !== 'endless', tierHp = [1, 1.45, 2][o.tier || 0], good = o.skill;
  let deck = prog.deck.slice(); if (o.only) deck = [o.only]; else if (deck.length > 6) { if (good) { deck = []; const pool = R.shuffle(prog.deck.slice()); const kinds = new Set(); for (const id of pool) if (deck.length < 6 && !kinds.has(HEROES[id].k) && !HEROES[id].support && id !== 'hamster') { kinds.add(HEROES[id].k); deck.push(id); } for (const id of pool) if (deck.length < 6 && !deck.includes(id)) deck.push(id); } else deck = R.shuffle(prog.deck.slice()).slice(0, 6); }
  if (deck.every((id) => !HEROES[id].air) && !o.only) deck[5] = 'foxy';
  const opts0 = { mode: o.mode || 'level', map: lvl ? MAPS[o.L] : ARENAS[(o.map ?? 0) % 6], seed: o.seed || 1, waves: o.weak || (lvl ? levelWaves(o.L, tierHp, o.tier || 0) : endlessWaves(o.seed || 1, o.heat || 0)), last: lvl ? WAVES[o.L] : 0, deck, gold: lvl ? startGold(o.L) : 420, lives: 20, bake: prog.bake, meta: prog.meta, mast: prog.mast, pep: prog.pep || 0, spells: prog.spells, heat: o.heat || 0, tier: o.tier || 0, world: lvl ? o.L >> 2 : 0 }, g = new Game(opts0); g.opts = opts0; g.quiet = true;
  const spots = []; for (let r = 0; r < 9; r++) for (let c = 0; c < 16; c++) if (g.board.free(c, r)) spots.push([c, r]);
  const act = () => { // spends the money
    for (let guard = 0; guard < 30; guard++) {
      const opts = [], sales = g.heroes.length < (good ? 14 : 12);
      if (sales) for (const id of deck) { const H = HEROES[id]; if (H.support && g.heroes.length < 3) continue; if (id === 'hamster' && (g.count(id) > (good ? 1 : 2) || (g.last && g.wave > g.last * 0.5))) continue; if (H.support && g.count(id) >= 2) continue; const p = g.price(id); if (p > g.gold + 1e-6 && !good) continue; const v = good ? kindScore(g, id) : 0.6 + 0.6 * R(); opts.push({ k: 'place', id, p: Math.max(5, p), v: (H.cost * v) / Math.max(5, p) * (g.heroes.length < 3 ? 1.5 : 1) * (g.count(id) ? 0.85 : 1.1) }); }
      for (const h of g.heroes) if (h.path.length < 3) { const steps = [1.0, 1.05, 1.35]; if (good && !h.plan) { const c = []; for (const a of 'LR') for (const b of 'LR') for (const d of 'LR') c.push([(0.75 + 0.5 * R()) * kindScore(g, h.id, a + b + d), a + b + d]); c.sort((a, b) => b[0] - a[0]); h.plan = c[0][1]; } for (const s of 'LR') { if (good && h.plan[h.path.length] !== s) continue; const p = g.upPrice(h, s), C = HEROES[h.id].cost, gain = [1.1, 2.5, 7.4][h.path.length] * C, v = good ? kindScore(g, h.id, h.path + s) : 0.7 + 0.5 * R(); opts.push({ k: 'up', h, s, p: Math.max(5, p), v: ((gain * v) / Math.max(5, p)) * 0.8 * steps[h.path.length] }); } }
      if (!opts.length) return; opts.sort((a, b) => b.v - a.v); let b = opts[0]; if (!good && R() < 0.5) b = R.pick(opts.slice(0, 5)); if (b.p > g.gold) { if (good && b.k === 'up' && b.p < g.gold * 1.7 && g.heroes.length > 3) return; b = opts.find((q) => q.p <= g.gold); if (!b) return; }
      if (b.k === 'up') { if (!g.upgrade(b.h, b.s)) return; } else { const H = HEROES[b.id], range = H.range || 1.7; let best = null, bs = -1; for (const [c, r] of spots) { if (!g.canPlace(c, r)) continue; let s; if (H.support) { s = 0.01 * R(); for (const h of g.heroes) if (!HEROES[h.id].support && Math.hypot(h.c - c, h.r - r) < 1.7) s += h.spent; } else { s = cover(g, c, r, Math.min(range, 5)); for (const h of g.heroes) if (HEROES[h.id].support && Math.hypot(h.c - c, h.r - r) < 1.7) s *= 1.35; if (good) for (const d of DUOS) if (d.a === b.id || d.b === b.id) for (const h of g.heroes) if (h.id === (d.a === b.id ? d.b : d.a) && Math.hypot(h.c - c, h.r - r) < 1.7) s *= 1.15; } s *= good ? 0.92 + 0.16 * R() : 0.5 + R(); if (s > bs) { bs = s; best = [c, r]; } } if (!best || !g.place(b.id, best[0], best[1])) return; }
    }
  };
  // the strongest version of the next wave this team survives with one bite or none, in units of threat
  const measure = (g) => {
    const s = JSON.parse(JSON.stringify(g.save())), nw = g.next, worth = nw.groups.reduce((a, q) => a + threat(MOBS[q.type]) * (q.giga ? 5.2 : 1) * q.hp * q.n, 0), lim = Math.max(1, 0.08 * nw.groups.reduce((a, q) => a + (MOBS[q.type].boss ? 10 : (MOBS[q.type].t || []).includes('big') ? 2 : 1) * q.n * (q.giga ? 5 : 1), 0)), test = (k) => { const q = new Game({ ...g.opts, seed: g.seed, waves: () => ({ ...nw, groups: nw.groups.map((x) => ({ ...x, hp: x.hp * k })) }) }); q.quiet = true; q.load(s); q.spellCd = { ...g.spellCd }; q.lives = q.maxLives = 1e6; q.startWave(); const n0 = q.wave; let i = 0; while (q.wave === n0 && q.phase === 'wave' && i++ < 60 * 150) { if (i % 90 === 0) for (const s2 of q.spells) if (q.spellCd[s2] <= 0) { const m = q.crowd(0, 0, 99, 1.4, 1, 1); if (m && q.left(m) < m.P.len * 0.55) { q.cast(s2, m.x, m.z); break; } } if (i % 60 === 0) for (const m of q.mobs) q.tapMob(m); q.step(); } return q.stats.bites - (s.stats.bites || 0) - lim + (q.phase === 'wave' ? 9 : 0); };
    let lo = 0.1, hi = 1; while (hi < 300 && test(hi) <= 0) { lo = hi; hi *= 2; } if (hi === 1) { lo = 1; while (lo > 0.02 && test(lo) > 0) { hi = lo; lo *= 0.5; } } for (let i = 0; i < 4; i++) { const m = Math.sqrt(lo * hi); if (test(m) <= 0) lo = m; else hi = m; } return worth * Math.sqrt(lo * hi);
  };
  const max = o.max || 60; let n = 0; const T = { n: 0 }, caps = []; while (g.phase !== 'over' && g.wave <= max && n++ < 60 * 60 * 70) {
    if (g.phase === 'build') { if (g.wave && g.wave % 3 === 0 && T.n !== g.wave) { T.n = g.wave; const off = drawCards(g, g.mods.four ? 4 : 3, 0); let c; if (good) { off.sort((a, b) => (CARDV[CARD[b].r] || 1) - (CARDV[CARD[a].r] || 1)); c = off[0]; } else c = off[Math.floor(R() * off.length)]; if (c) g.takeCard(c); } act(); g.wait = 0; if (o.cap) { caps.push([g.wave + 1, measure(g)]); g.lives = 20; } g.startWave(); }
    else if (g.tick % 90 === 0) { act(); if (g.tick % 180 === 0) for (const h of g.heroes) g.poke(h); if (good || g.tick % 540 === 0) for (const m of g.mobs) if (good || R() < 0.3) g.tapMob(m); for (const s of g.spells) if (g.spellCd[s] <= 0 && (good || g.lives < 14)) { const m = g.crowd(0, 0, 99, 1.4, 1, 1); if (m && (g.left(m) < m.P.len * (good ? 0.55 : 0.3) || g.mobs.length > 14)) { g.cast(s, m.x, m.z); break; } } }
    g.step();
  }
  return { won: !!g.won, wave: g.wave, lives: g.lives, t: g.t, heroes: g.heroes.map((h) => h.id + h.path), dealt: g.heroes.map((h) => [h.id, h.path, h.dealt]), gold: g.gold, g, cap: caps };
}
export { mapOf, KIND_IDS };
