// Turns a level, or an endless game, into waves. Same seed, same waves, every time.
import { MOBS, threat, BOSS_OF, AFFIX_IDS } from '../data/mobs.js';
import { rng, clamp } from '../core/util.js';

// Mobs come in teams whose tricks help each other. [tag, [mob, share of the wave, gap factor, delay, fixed number]...]
const F = [
  // Mushroom Meadow
  ['rush', ['goblin', 1, 0.8, 0]], ['merge', ['slime', 1, 0.55, 0]], ['trail', ['snail', 0.35, 1.2, 0], ['slime', 0.65, 0.7, 2.6]], ['trail', ['snail', 0.4, 1.2, 0], ['goblin', 0.6, 0.8, 3]], ['nap', ['goblin', 0.45, 1, 0], ['shroom', 0.55, 1, 0.8]], ['dig', ['mole', 0.6, 1, 0], ['slime', 0.4, 1, 1.5]], ['needles', ['hedgehog', 0.65, 1, 0], ['mosquito', 0.35, 1, 2]], ['air', ['mosquito', 1, 0.8, 0]], ['dig', ['mole', 0.5, 1, 0], ['mosquito', 0.5, 1, 1]],
  // Candy Kingdom
  ['heal', ['gingerman', 0.78, 1, 0], ['cupcake', 0.22, 2, 1.2]], ['shield', ['gummy', 0.8, 0.8, 0], ['cotton', 0.2, 2.2, 1]], ['rush', ['donut', 1, 0.7, 0]], ['balls', ['gumball', 1, 1.1, 0]], ['shield', ['krembo', 0.6, 1, 0], ['cotton', 0.2, 2.2, 0.8], ['donut', 0.2, 1, 4]], ['heal', ['gummy', 0.5, 0.8, 0], ['krembo', 0.3, 1, 2], ['cupcake', 0.2, 2, 1]], ['rush', ['gingerman', 0.6, 0.9, 0], ['donut', 0.4, 0.8, 4]],
  // Frozen Fjord
  ['trail', ['golem', 0.45, 1.4, 0], ['seal', 0.55, 0.9, 3.5]], ['pack', ['wolf', 1, 0.55, 0]], ['hook', ['fisher', 0.2, 3, 0, 2], ['golem', 0.8, 1.2, 2.5]], ['air', ['owl', 0.65, 1, 0], ['snowman', 0.35, 1, 1]], ['stampede', ['mammoth', 0.65, 1.6, 0], ['wolf', 0.35, 0.7, 3]], ['roll', ['snowman', 1, 0.8, 0]], ['hook', ['fisher', 0.22, 3, 0, 2], ['mammoth', 0.78, 1.5, 3]], ['rush', ['seal', 0.6, 0.7, 0], ['owl', 0.4, 1, 2]],
  // Haunted Hollow
  ['grave', ['skeleton', 0.5, 0.9, 0], ['zombie', 0.32, 1, 2], ['digger', 0.18, 3, 4, 2]], ['haunt', ['pumpkin', 0.55, 1, 0], ['ghost', 0.45, 0.8, 1]], ['swarm', ['spider', 0.6, 0.6, 0], ['bat', 0.4, 0.9, 2]], ['mirror', ['mirror', 0.3, 1.8, 0], ['zombie', 0.7, 0.9, 1]], ['feast', ['spider', 0.4, 0.6, 0], ['zombie', 0.6, 0.9, 1.5]], ['mirror', ['mirror', 0.35, 1.6, 0], ['skeleton', 0.65, 0.9, 1.5]], ['grave', ['ghost', 0.6, 0.8, 0], ['digger', 0.4, 2.4, 3]], ['air', ['bat', 1, 0.8, 0]],
  // Lava Forge
  ['escort', ['knight', 0.4, 1.8, 0], ['ember', 0.6, 0.9, 0.6]], ['gate', ['magma', 0.75, 1, 0], ['imp', 0.25, 2, 0.6]], ['air', ['phoenix', 0.55, 1.1, 0], ['balloon', 0.45, 2.4, 3]], ['adapt', ['chameleon', 1, 1, 0]], ['rush', ['imp', 0.5, 0.8, 0], ['ember', 0.5, 0.8, 2.5]], ['escort', ['knight', 0.45, 1.6, 0], ['magma', 0.55, 1, 1]], ['gate', ['chameleon', 0.7, 1, 0], ['imp', 0.3, 1.6, 1]],
  // The Internet
  ['botnet', ['virus', 0.5, 0.8, 0], ['spam', 0.32, 0.6, 1.5], ['captcha', 0.18, 2.6, 1]], ['veil', ['popup', 0.5, 0.9, 0], ['emoji', 0.32, 1, 1.5], ['incognito', 0.18, 2.6, 0.6]], ['ransom', ['troll', 0.55, 1.6, 0], ['ransom', 0.25, 2, 1.5], ['spam', 0.2, 0.6, 5]], ['flame', ['troll', 0.5, 1.5, 0], ['emoji', 0.5, 0.9, 1.5]], ['air', ['spam', 1, 0.45, 0]], ['veil', ['virus', 0.7, 0.8, 0], ['incognito', 0.3, 2.4, 0.8]], ['popup', ['popup', 0.75, 0.9, 0], ['captcha', 0.25, 2.2, 1.2]], ['ransom', ['ransom', 0.5, 1.4, 0], ['captcha', 0.2, 2.6, 1], ['emoji', 0.3, 1, 3]],
  // strangers who found each other
  ['shield', ['golem', 0.6, 1.3, 0], ['captcha', 0.2, 2.6, 1], ['cotton', 0.2, 2.2, 1.4]], ['heal', ['mammoth', 0.7, 1.6, 0], ['cupcake', 0.3, 1.6, 0.8]], ['veil', ['pumpkin', 0.7, 0.9, 0], ['incognito', 0.3, 2.2, 0.7]], ['escort', ['knight', 0.4, 1.7, 0], ['cupcake', 0.2, 2, 0.8], ['wolf', 0.4, 0.6, 1.4]], ['trail', ['snail', 0.25, 1.4, 0], ['spider', 0.75, 0.55, 3.2]], ['feast', ['goblin', 0.4, 0.7, 0], ['zombie', 0.6, 0.9, 1]], ['gate', ['krembo', 0.7, 0.9, 0], ['imp', 0.3, 1.8, 0.8]], ['hook', ['fisher', 0.25, 2.6, 0, 2], ['troll', 0.75, 1.5, 2.4]], ['balls', ['gumball', 0.6, 1.1, 0], ['popup', 0.4, 0.9, 2]], ['mirror', ['mirror', 0.3, 1.6, 0], ['chameleon', 0.7, 1, 1]], ['swarm', ['bat', 0.5, 0.8, 0], ['owl', 0.25, 1, 1], ['mosquito', 0.25, 0.7, 2]], ['stampede', ['mammoth', 0.5, 1.6, 0], ['gingerman', 0.5, 0.8, 1.5]], ['needles', ['hedgehog', 0.5, 1, 0], ['mirror', 0.5, 1.3, 1]],
];
const TANK = ['shroom', 'snail', 'hedgehog', 'golem', 'mammoth', 'knight', 'troll', 'gumball', 'magma', 'balloon'], SWARM = ['slime', 'goblin', 'donut', 'wolf', 'spider', 'spam', 'ball', 'mosquito'], GIGA = ['shroom', 'snail', 'gummy', 'gingerman', 'golem', 'mammoth', 'zombie', 'skeleton', 'knight', 'chameleon', 'troll', 'emoji', 'seal', 'imp', 'krembo'];
const gapOf = (t) => (SWARM.includes(t) ? 0.55 : TANK.includes(t) ? 1.35 : 0.85), maxOf = (t) => (SWARM.includes(t) ? 26 : TANK.includes(t) ? 11 : 17);
const SUPPORT = ['cupcake', 'cotton', 'fisher', 'digger', 'captcha', 'incognito'];

// how many of a kind come for one ordinary mob
const crowdOf = (t) => (SWARM.includes(t) ? 1.75 : TANK.includes(t) ? 0.62 : 1);
// groups: [{ type, share, gap, delay, n, giga }] -> how many, and how healthy. E: what the wave is worth, heads: how many ordinary mobs that should be
function fill(groups, E, heads, gold, R, roads) {
  let T = 0; const out = [];
  for (const g of groups) { const v = threat(MOBS[g.type]) * (g.giga ? 5.2 : 1), sup = SUPPORT.includes(g.type), n = g.n || (g.giga ? g.max || 1 : clamp(Math.round(heads * g.share * crowdOf(g.type)), sup ? 1 : 3, sup ? 4 : maxOf(g.type))); out.push({ ...g, n, v: v * n }); T += v * n; }
  const hp = E / T; for (const g of out) { g.hp = hp; g.bounty = (gold * 0.7 * (g.v / T)) / g.n; g.gap = Math.min(g.gap, 13 / Math.max(1, g.n)); g.path = g.path ?? (roads > 1 ? R.int(0, roads - 1) : 0); }
  return out;
}
const team = (f, share, delay) => f.slice(1).map(([type, s, gap, d, n]) => ({ type, share: s * share, gap: gapOf(type) * gap, delay: delay + d, n }));
const usable = (pool) => F.filter((f) => f.slice(1).every(([t]) => pool.includes(t)));
function elites(G, R, w, n) { const c = G.filter((g) => !g.boss && !g.giga && !SUPPORT.includes(g.type)); while (n-- > 0 && c.length) { const g = R.pick(c); g.elites = Math.min(g.n, (g.elites || 0) + 1); g.affix = g.affix || R.pick(w < 6 ? AFFIX_IDS.filter((a) => a !== 'chief' && a !== 'twin') : AFFIX_IDS); } }

// ---- levels -----------------------------------------------------------------------------------------------------
// [mob, the wave it first shows up in]
const POOL = [
  [['slime', 1], ['goblin', 3], ['shroom', 5]], [['goblin', 1], ['slime', 1], ['snail', 3], ['mosquito', 5]], [['hedgehog', 2], ['slime', 1], ['mole', 4], ['snail', 1], ['mosquito', 3]], [['slime', 1], ['goblin', 1], ['shroom', 2], ['mole', 3], ['snail', 2], ['mosquito', 4], ['hedgehog', 5]],
  [['gummy', 1], ['donut', 3], ['goblin', 1], ['shroom', 2]], [['gingerman', 2], ['cupcake', 4], ['donut', 1], ['mosquito', 3], ['gummy', 1]], [['gumball', 2], ['cotton', 4], ['gummy', 1], ['hedgehog', 3]], [['krembo', 2], ['gummy', 1], ['donut', 1], ['cupcake', 3], ['gumball', 4], ['cotton', 3], ['gingerman', 1]],
  [['wolf', 1], ['snowman', 3], ['krembo', 2], ['cotton', 5], ['cupcake', 4]], [['seal', 1], ['owl', 4], ['wolf', 2], ['snowman', 1]], [['golem', 2], ['fisher', 4], ['seal', 1], ['wolf', 1], ['owl', 5], ['snowman', 3]], [['mammoth', 2], ['wolf', 1], ['seal', 1], ['snowman', 1], ['golem', 3], ['owl', 3], ['fisher', 4]],
  [['zombie', 1], ['skeleton', 3], ['spider', 5], ['goblin', 1]], [['ghost', 2], ['bat', 4], ['pumpkin', 5], ['zombie', 1], ['spider', 1]], [['digger', 2], ['mirror', 4], ['skeleton', 1], ['ghost', 1], ['zombie', 3], ['spider', 2]], [['zombie', 1], ['skeleton', 1], ['ghost', 1], ['spider', 2], ['bat', 3], ['pumpkin', 2], ['mirror', 4], ['digger', 3]],
  [['imp', 1], ['magma', 3], ['ember', 5], ['skeleton', 1]], [['knight', 2], ['ember', 1], ['chameleon', 5], ['imp', 1], ['magma', 3]], [['phoenix', 2], ['balloon', 4], ['imp', 1], ['ember', 1], ['knight', 3], ['magma', 5]], [['magma', 1], ['imp', 1], ['ember', 1], ['knight', 2], ['phoenix', 3], ['chameleon', 2], ['balloon', 4]],
  [['spam', 1], ['virus', 2], ['troll', 4], ['captcha', 6], ['imp', 1]], [['popup', 1], ['emoji', 3], ['captcha', 5], ['spam', 2], ['virus', 1]], [['ransom', 2], ['incognito', 4], ['virus', 1], ['troll', 1], ['spam', 1], ['popup', 3], ['emoji', 5]], [['virus', 1], ['popup', 1], ['spam', 1], ['emoji', 2], ['captcha', 2], ['troll', 3], ['ransom', 4], ['incognito', 3]],
];
export const WAVES = [8, 10, 11, 12, 12, 13, 13, 14, 13, 14, 14, 15, 14, 15, 15, 16, 15, 16, 16, 17, 16, 17, 17, 20];
// what a good player's team can hold back in wave w of level L, without permanent upgrades: exp(a + b(w-1) + c(w-1)^2). Measured by tests/tune-levels.mjs cap
export const CAP = [[7.0799,0.3804,-0.0077],[7.0575,0.3531,-0.0082],[7.7075,0.3534,-0.0082],[7.8765,0.3596,-0.0088],[7.7644,0.3457,-0.0086],[7.2406,0.3386,-0.0079],[8.0743,0.3327,-0.0089],[7.7207,0.35,-0.0078],[7.7181,0.3753,-0.0074],[7.6973,0.3174,-0.0092],[7.8737,0.3305,-0.0084],[8.2233,0.3156,-0.0087],[8.2414,0.3431,-0.0081],[8.2985,0.3472,-0.0085],[7.1536,0.4004,-0.006],[8.3888,0.3458,-0.0092],[7.6218,0.3465,-0.0088],[7.941,0.3516,-0.0072],[7.4976,0.3693,-0.0078],[8.2776,0.3435,-0.0097],[8.6098,0.3591,-0.0083],[7.4664,0.3842,-0.0079],[7.6851,0.3505,-0.0088],[8.3974,0.3685,-0.0079]];
// how much of that a level asks for, in its first and in its last wave. Above 1 the permanent upgrades are needed
export const ASK = [[0.43,0.78],[0.48,1.15],[0.42,1.0],[0.39,0.88],[0.57,1.95],[0.56,1.85],[0.44,1.1],[0.59,1.85],[0.56,1.75],[0.65,2.25],[0.63,2.1],[0.57,1.45],[0.72,2.55],[0.68,2.2],[0.88,3.5],[0.72,2.05],[0.88,3.2],[0.85,3.0],[0.9,3.3],[0.98,3.5],[0.89,3.05],[0.89,3.0],[1.1,4.7],[1.0,3.9]]; // found by tests/tune-levels.mjs fit
export const startGold = (L) => [280, 300, 320, 340, 340, 360, 360, 380, 380, 400, 400, 420, 420, 440, 440, 460, 460, 480, 480, 500, 500, 520, 520, 560][L];
export const purse = (L, w) => (58 + 20 * w) * (1 + 0.03 * L);
const hold = (c, w) => Math.exp(c[0] + c[1] * (w - 1) + c[2] * (w - 1) * (w - 1)), heads = (w, L) => Math.min(36, 5.5 + 1.15 * w + 0.12 * L);
export const base = (L, w) => hold(CAP[L], w) * (ASK[L][0] + (ASK[L][1] - ASK[L][0]) * Math.pow((w - 1) / (WAVES[L] - 1), 1.15));
const BOSSK = [1.15, 1, 0.95, 0.9, 0.95, 1, 1];

export function levelWaves(L, tierHp = 1, tier = 0) {
  const R0 = rng(L * 7919 + 17), N = WAVES[L], world = L >> 2, last = (L & 3) === 3, memo = [], used = []; void R0;
  return (w, g) => {
    if (memo[w]) return memo[w]; const R = rng(L * 7919 + w * 613 + 17), roads = g ? g.board.open : 1, pool = POOL[L].filter((p) => p[1] <= w).map((p) => p[0]), fresh = POOL[L].filter((p) => p[1] === w).map((p) => p[0]), E = base(L, w) * tierHp, gold = purse(L, w), k = heads(w, L); let G = [], tag = 'mix', boss = null;
    if (w === N && last) { tag = 'boss'; const b = BOSS_OF[world], f = R.pick(usable(pool)); G = team(f, 0.6, 6).concat(team(R.pick(usable(pool)), 0.6, 18)); boss = { type: b, n: 1, gap: 1, delay: 0, boss: 1, share: 0, hp: (E * 1.35 * BOSSK[world]) / threat(MOBS[b]), bounty: gold * 0.8, path: 0 }; }
    else if (w === N || (w === Math.ceil(N * 0.55) && L > 1)) { tag = 'giga'; const c = pool.filter((p) => GIGA.includes(p)), t = R.pick(c.length ? c : pool); G = team(R.pick(usable(pool)) || ['x', [pool[0], 1, 1, 0]], 0.5, 0); G.push({ type: t, share: 0.55, gap: 3, delay: 3.5, giga: 1, max: w === N && L > 7 ? 2 : 1 }); }
    else if (fresh.length) { tag = 'new'; const f = fresh[0]; G.push({ type: f, share: w > 1 ? 0.62 : 1, gap: gapOf(f) * 1.2, delay: 0 }); if (w > 1) { const o = pool.filter((p) => p !== f && !SUPPORT.includes(p)); if (o.length) { const a = R.pick(o); G.push({ type: a, share: 0.38, gap: gapOf(a), delay: 3.5 }); } } }
    else { let c = usable(pool).filter((f) => !used.slice(-3).includes(f)); if (!c.length) c = usable(pool); const f = c.length ? R.pick(c) : ['mix', [R.pick(pool), 1, 1, 0]]; used.push(f); tag = f[0]; const two = w > 4 && R() < 0.55 && usable(pool).length > 1; G = team(f, two ? 0.62 : 1, 0); if (two) G = G.concat(team(R.pick(usable(pool).filter((q) => q !== f)), 0.45, 7)); }
    if (roads > 1) { const s = R.int(0, 9); G.forEach((q, i) => { q.path = SUPPORT.includes(q.type) && i ? G[0].path : (i + w + s) % roads; }); if (L === 22) G.forEach((q) => { if (q.path === 2 && SWARM.includes(q.type)) q.path = 0; }); }
    const out = fill(G, E * (boss ? 0.62 : 1), k, gold, R, roads); if (boss) { if (roads > 1) boss.path = R.int(0, Math.min(1, roads - 1)); out.unshift(boss); } if ((L > 3 && w > 5 && R() < 0.4) || (tier > 0 && w > 1)) elites(out, R, w, 1 + (tier > 1 ? 1 : 0) + (w > 10 ? 1 : 0));
    return (memo[w] = { w, groups: out, tag, purse: gold * 0.3, fresh: fresh[0], air: out.some((q) => MOBS[q.type].fly > 0.3) });
  };
}

// ---- endless: everything, everywhere, and the map keeps opening ----------------------------------------------------
export const ENDCAP = [7.9086,0.2452,-0.0028], ENDASK = [0.44, 1.1, 14, 1.05]; // the same for the endless game: from, to, by which wave, and then a bit more every wave
const endHold = (w) => { const top = Math.min(30, -ENDCAP[1] / (2 * ENDCAP[2])); return hold(ENDCAP, Math.min(w, top)) * Math.pow(1.1, Math.max(0, w - top)); };
export const endBase = (w) => endHold(w) * (ENDASK[0] + (ENDASK[1] - ENDASK[0]) * Math.min(1, (w - 1) / (ENDASK[2] - 1))) * Math.pow(ENDASK[3], Math.max(0, w - ENDASK[2]));
const NOPOOL = ['egg', 'ball', 'piggy', 'chicken', 'frog', 'snowhead'], ALL = Object.keys(MOBS).filter((k) => !MOBS[k].boss && !NOPOOL.includes(k));
export const ROADS_AT = [1, 11, 21];
export function endlessWaves(seed, heat = 0, o = {}) {
  const memo = [], bossEvery = heat >= 4 ? 7 : 10, W0 = rng(seed * 17 + 3), order = W0.shuffle([0, 1, 2, 3, 4]).slice(); let bag = [];
  return (w, g) => {
    if (memo[w]) return memo[w]; const R = rng((seed * 31 + w * 1009) >>> 0), roadsNow = g ? Math.min(g.board.paths.length, ROADS_AT.filter((x) => x <= w).length) : 1; void g;
    // the first eleven waves belong to the meadow and one more world, then the rest join one by one
    const worlds = w <= 4 ? [0] : w <= 10 ? [0, 1 + (order[0] % 5)] : w <= 16 ? [0, 1 + (order[0] % 5), 1 + (order[1] % 5)] : w <= 22 ? [1 + (order[0] % 5), 1 + (order[1] % 5), 1 + (order[2] % 5)] : [0, 1, 2, 3, 4, 5], pool = ALL.filter((k) => worlds.includes(MOBS[k].w) && !(w < 3 && ['mole', 'mosquito', 'hedgehog', 'snail'].includes(k)));
    const E = endBase(w) * (heat >= 1 ? 1.25 : 1) * (o.hp || 1), gold = (62 + 21 * Math.min(w, 45)) * (o.gold || 1), k = heads(w, 6); let G = [], tag, boss = null;
    const forms = () => { if (!bag.length) bag = []; let c = usable(pool).filter((f) => !bag.slice(-4).includes(f)); if (!c.length) c = usable(pool); const f = R.pick(c); bag.push(f); return f; };
    if (w % bossEvery === 0) { const i = Math.floor(w / bossEvery) - 1, b = i < 1 ? BOSS_OF[R.int(0, 1)] : i < 6 ? BOSS_OF[(i + (seed % 5)) % 6] : i % 3 === 0 ? 'milk' : BOSS_OF[R.int(0, 5)]; tag = 'boss'; G = team(forms(), 0.55, 6).concat(team(forms(), 0.55, 17)); const K = BOSSK[BOSS_OF.indexOf(b)]; boss = { type: b, n: 1, gap: 1, delay: 0, boss: 1, share: 0, hp: (E * 1.25 * K) / threat(MOBS[b]), bounty: gold * 0.8, path: 0 }; }
    else if (w % 5 === 4 && w > 3) { tag = 'giga'; const c = pool.filter((p) => GIGA.includes(p)); G = team(forms(), 0.5, 0); G.push({ type: R.pick(c), share: 0.6, gap: 3, delay: 3, giga: 1, max: 1 + Math.floor(w / 14) }); }
    else { const f = forms(); tag = f[0]; const two = w > 3 && R() < 0.7; G = team(f, two ? 0.58 : 1, 0); if (two) G = G.concat(team(forms(), 0.5, 6.5)); if (w > 18 && R() < 0.5) G = G.concat(team(forms(), 0.35, 12)); }
    if (roadsNow > 1) { const s = R.int(0, 9); let last = 0; G.forEach((q, i) => { if (!(SUPPORT.includes(q.type) && i)) last = (i + w + s) % roadsNow; q.path = last; }); }
    const out = fill(G, E * (boss ? 0.6 : 1), k, gold, R, roadsNow); if (boss) out.unshift(boss); const e = heat >= 2 ? 1 + Math.floor(w / 9) : w > 6 && R() < 0.35 + w * 0.012 ? 1 + Math.floor(w / 16) : 0; if (e) elites(out, R, w, Math.min(5, e));
    return (memo[w] = { w, groups: out, tag, purse: gold * 0.3, open: roadsNow, air: out.some((q) => MOBS[q.type].fly > 0.3) });
  };
}
export const DUELW = (seed) => endlessWaves(seed, 0, { hp: 1.1, gold: 1.15 });
