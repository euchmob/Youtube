// Turns a level number into a list of waves. Same level, same waves, every time.
import { MOBS, threat, BOSS_OF } from '../data/mobs.js';
import { rng, clamp } from '../core/util.js';

// which mobs a level may use, and from which wave
const POOL = [
  [['slime', 1], ['shroom', 3], ['goblin', 5]], [['slime', 1], ['goblin', 2], ['mosquito', 3], ['shroom', 5]], [['goblin', 1], ['shroom', 1], ['snail', 3], ['mosquito', 4], ['slime', 1]], [['slime', 1], ['goblin', 1], ['mosquito', 2], ['shroom', 3], ['snail', 4]],
  [['gummy', 1], ['donut', 3], ['goblin', 1], ['slime', 1]], [['gummy', 1], ['donut', 1], ['cupcake', 3], ['mosquito', 2]], [['gumball', 2], ['gummy', 1], ['cotton', 4], ['donut', 1]], [['gummy', 1], ['donut', 1], ['cupcake', 3], ['gumball', 4], ['cotton', 2]],
  [['wolf', 2], ['snowman', 3], ['shroom', 1], ['cotton', 5], ['gummy', 1]], [['seal', 1], ['wolf', 1], ['owl', 3], ['snowman', 4]], [['golem', 3], ['wolf', 1], ['owl', 2], ['seal', 1], ['snowman', 5]], [['wolf', 1], ['seal', 1], ['snowman', 2], ['owl', 3], ['golem', 4]],
  [['zombie', 1], ['skeleton', 2], ['spider', 3], ['bat', 5]], [['zombie', 1], ['ghost', 2], ['spider', 1], ['pumpkin', 4]], [['ghost', 1], ['skeleton', 1], ['bat', 2], ['pumpkin', 3], ['golem', 5]], [['zombie', 1], ['skeleton', 1], ['ghost', 2], ['spider', 2], ['bat', 3], ['pumpkin', 4]],
  [['magma', 1], ['imp', 2], ['skeleton', 1], ['bat', 4]], [['imp', 1], ['knight', 3], ['ember', 2], ['magma', 1]], [['phoenix', 2], ['knight', 3], ['ember', 1], ['imp', 1], ['magma', 1]], [['magma', 1], ['imp', 1], ['ember', 2], ['knight', 3], ['phoenix', 4]],
  [['spam', 1], ['virus', 2], ['emoji', 3], ['popup', 5]], [['popup', 1], ['virus', 1], ['troll', 3], ['captcha', 4], ['spam', 2]], [['emoji', 1], ['captcha', 2], ['troll', 3], ['virus', 1], ['spam', 1], ['popup', 4]], [['virus', 1], ['popup', 1], ['spam', 2], ['emoji', 2], ['captcha', 3], ['troll', 4]],
];
export const WAVES = [8, 9, 10, 10, 10, 10, 11, 11, 10, 11, 12, 12, 11, 12, 12, 12, 12, 12, 13, 13, 12, 13, 14, 15];

// effective health of a whole wave, tuned with bots (tests/balance.mjs)
export const TUNE = [2.12, 1.52, 2.15, 2.02, 2.7, 2.18, 2.67, 2.46, 2.16, 2.42, 1.8, 1.93, 3.02, 2.53, 2.02, 1.24, 2.01, 1.95, 1.35, 1.42, 2.1, 2, 2.68, 2.15];
export const BOSSK = [1.25, 0.75, 0.52, 0.36, 0.42, 0.5];
export const budget = (L, w) => 280 * TUNE[L] * (1 + 0.135 * L + 0.004 * L * L) * Math.pow(1.335 + 0.0015 * L, w - 1);
// gold a wave hands out in total
export const purse = (L, w) => (62 + 26 * w) * (1 + 0.045 * L);
export const startGold = (L) => Math.round((330 + 16 * L) / 10) * 10;

const FAST = ['goblin', 'wolf', 'spider', 'donut', 'seal', 'imp', 'emoji', 'ball'], AIR = ['mosquito', 'cotton', 'owl', 'bat', 'phoenix', 'spam'], TANK = ['shroom', 'snail', 'golem', 'knight', 'troll', 'gumball', 'magma'];
const gapOf = (t) => (FAST.includes(t) ? 0.5 : TANK.includes(t) ? 1.35 : AIR.includes(t) ? 0.7 : 0.8);

function fill(groups, E, gold, w, paths, R) {
  // groups: [{type, share, gap, delay, giga}] -> counts and health
  let T = 0; const out = [];
  for (const g of groups) { const m = MOBS[g.type], v = threat(m) * (g.giga ? 7 : 1), base = 0.8 + 0.1 * (w - 1); const n = g.n || clamp(Math.round((E * g.share) / (v * base)), g.giga ? 1 : 2, g.max || 26); out.push({ ...g, n, v: v * n, gap: Math.min(g.gap, 13 / n) }); T += v * n; }
  const hp = Math.max(0.8, E / T); for (const g of out) { g.hp = hp; g.bounty = (gold * 0.72 * (g.v / T)) / g.n; g.path = g.path ?? (paths > 1 ? R.int(0, paths - 1) : 0); }
  return out;
}

export function makeWaves(L, paths) {
  const R = rng(L * 7919 + 17), N = WAVES[L], out = [], seen = new Set(), world = L >> 2, boss = (L & 3) === 3;
  for (let w = 1; w <= N; w++) {
    const pool = POOL[L].filter((p) => p[1] <= w).map((p) => p[0]), fresh = POOL[L].filter((p) => p[1] === w).map((p) => p[0]), E = budget(L, w), gold = purse(L, w), G = []; let tag = 'mix';
    const pick = (list) => { const c = pool.filter((p) => list.includes(p)); return c.length ? R.pick(c) : null; }, any = () => R.pick(pool);
    if (w === N && boss) {
      tag = 'boss'; const b = BOSS_OF[world], esc = any(), e2 = any(); G.push({ type: b, share: 0, n: 1, gap: 1, delay: 0, boss: 1 }, { type: esc, share: 0.32, gap: gapOf(esc) * 1.7, delay: 7 }, { type: e2, share: 0.32, gap: gapOf(e2) * 1.7, delay: 17 });
      const rest = fill(G.slice(1), E * 0.62, gold, w, paths, R), bh = (E * 1.3 * BOSSK[world]) / threat(MOBS[b]);
      out.push({ groups: [{ ...G[0], hp: bh, bounty: gold * 0.9, path: paths > 1 ? R.int(0, paths - 1) : 0 }, ...rest], tag, gold }); continue;
    }
    if (w === N || (w === Math.ceil(N * 0.62) && L > 3)) { // a giant one
      tag = 'giga'; const cand = pool.filter((p) => !AIR.includes(p) && p !== 'gumball' && p !== 'ghost' && p !== 'popup' && p !== 'magma'), g = R.pick(cand.length ? cand : pool), e = any(); G.push({ type: e, share: 0.4, gap: gapOf(e), delay: 0 }, { type: g, share: 0.6, gap: 3, delay: 3.5, giga: 1, max: w === N && L > 7 ? 2 : 1 });
    } else if (fresh.length) { // introduce the newcomer
      const f = fresh[0]; G.push({ type: f, share: 0.6, gap: gapOf(f) * 1.25, delay: 0 }); if (w > 1) { const a = any(); G.push({ type: a, share: 0.4, gap: gapOf(a), delay: 4 }); }
    } else {
      const roll = R(); const fast = pick(FAST), tank = pick(TANK), air = pick(AIR);
      if (roll < 0.22 && fast) { tag = 'rush'; G.push({ type: fast, share: 1, gap: 0.32, delay: 0, max: 40 }); }
      else if (roll < 0.42 && tank) { tag = 'tank'; const s = pick(['cupcake', 'captcha', 'ember']) || any(); G.push({ type: tank, share: 0.72, gap: 1.3, delay: 0, max: 16 }, { type: s, share: 0.28, gap: 1.3, delay: 1.2 }); }
      else if (roll < 0.58 && air) { tag = 'air'; const s = any(); G.push({ type: air, share: 0.62, gap: 0.5, delay: 0, max: 30 }, { type: s, share: 0.38, gap: gapOf(s), delay: 3 }); }
      else { const a = any(), b = any(), c = any(); G.push({ type: a, share: 0.4, gap: gapOf(a), delay: 0 }, { type: b, share: 0.33, gap: gapOf(b), delay: 4 }, { type: c, share: 0.27, gap: gapOf(c) * 0.7, delay: 9 }); }
    }
    if (paths > 1) G.forEach((g, i) => (g.path = (i + w) % paths));
    out.push({ groups: fill(G, E, gold, w, paths, R), tag, gold }); for (const g of G) seen.add(g.type);
  }
  return out;
}

// endless and crazy modes: everything, everywhere
export function wildWave(w, seed, paths, crazy) {
  const R = rng(seed * 31 + w * 1009), all = Object.keys(MOBS).filter((k) => !MOBS[k].boss && !['egg', 'ball', 'piggy', 'chicken'].includes(k)), tier = Math.min(5, Math.floor((w - 1) / (crazy ? 2 : 5))), pool = all.filter((k) => MOBS[k].w <= tier), G = [];
  // crowds grow faster than bosses: splash damage helps against a crowd, never against a boss
  const E = crazy ? 1500 * Math.pow(1.2, Math.min(w, 12) - 1) * Math.pow(1.3, clamp(w - 12, 0, 18)) * Math.pow(1.38, Math.max(0, w - 30)) * (1 + w * 0.12) : 300 * Math.pow(1.262, Math.min(w, 24) - 1) * Math.pow(1.31, Math.max(0, w - 24)), B = crazy ? 1500 * Math.pow(1.2, w - 1) * (1 + w * 0.12) : 300 * Math.pow(1.262, Math.min(w, 20) - 1) * Math.pow(1.17, Math.max(0, w - 20)), gold = crazy ? 900 + w * 260 : (70 + 24 * Math.min(w, 60)) * 1.12;
  if (w % (crazy ? 5 : 10) === 0) { const b = BOSS_OF[(Math.floor(w / (crazy ? 5 : 10)) - 1) % 6], e = R.pick(pool), g2 = R.pick(pool); const rest = fill([{ type: e, share: 0.5, gap: gapOf(e), delay: 5 }, { type: g2, share: 0.5, gap: gapOf(g2), delay: 12 }], E * 0.62, gold, w, paths, R); return { groups: [{ type: b, n: 1, gap: 1, delay: 0, boss: 1, hp: (B * [1.1, 1.1, 0.87, 0.6, 0.7, 0.83][BOSS_OF.indexOf(b)]) / threat(MOBS[b]), bounty: gold, path: 0 }, ...rest], tag: 'boss', gold }; }
  const n = R.int(2, crazy ? 5 : 3); for (let i = 0; i < n; i++) { const t = R.pick(pool); G.push({ type: t, share: 1 / n, gap: gapOf(t) * (crazy ? 0.45 : 0.85), delay: i * (crazy ? 1.6 : 3.5), max: crazy ? 26 : 20, path: i % paths }); }
  if (w % 4 === 3) { const c = pool.filter((k) => !AIR.includes(k) && !MOBS[k].split && k !== 'ghost'); G.push({ type: R.pick(c), share: 0.5, gap: 2, delay: 4, giga: 1, max: 1 + Math.floor(w / 12), path: 0 }); }
  return { groups: fill(G, E, gold, w, paths, R), tag: w % 4 === 3 ? 'giga' : 'mix', gold };
}
