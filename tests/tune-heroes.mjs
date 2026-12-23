// Measures what every step of every tree is really worth and writes js/data/tune.js, so that no hero wins alone.
//   node tune-heroes.mjs            measure and correct, step by step
//   node tune-heroes.mjs show       only measure, print a table
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { Game } from '../docs/js/sim/game.js';
import { HEROES, HERO_IDS } from '../docs/js/data/heroes.js';
import { MOBS } from '../docs/js/data/mobs.js';
import { MAPS } from '../docs/js/data/levels.js';
import { TUNE } from '../docs/js/data/tune.js';
import { flushKits } from '../docs/js/sim/kits.js';
import { tx, tz } from '../docs/js/sim/board.js';

const T = { w: 9, noDex: 1, g: '', res: {}, t: [], n: ['', ''], d: ['', ''], spd: 0.8, r: 0.2 };
Object.assign(MOBS, { tSwarm: { ...T, hp: 40, spd: 1.15, r: 0.17 }, tMid: { ...T, hp: 100 }, tBig: { ...T, hp: 420, spd: 0.6, r: 0.3, t: ['big'] }, tBoss: { ...T, hp: 2400, spd: 0.42, r: 0.45, boss: 1, t: ['boss'] } });
export const SCEN = { swarm: [['tSwarm', 26, 0.34]], mid: [['tMid', 13, 0.85]], big: [['tBig', 4, 2.4]], boss: [['tBoss', 1, 1]] };
export const POWER = [1, 2.1, 4.6, 12]; // what a fully paid step should be worth, times the price of the hero
const map = MAPS[0];
function spot(g, d, i = 0) { const P = g.paths[0], p = P.at(P.len * d, [0, 0, 0, 0, 0]), c = []; for (let r = 0; r < 9; r++) for (let q = 0; q < 16; q++) if (g.canPlace(q, r)) c.push([Math.hypot(tx(q) - p[0], tz(r) - p[1]) + q * 1e-4, q, r]); c.sort((a, b) => a[0] - b[0]); return c[i].slice(1); }
// share of the wave that dies when its health is multiplied by k
export function share(team, scen, k, seed = 3) {
  let hp = 0; const g = new Game({ mode: 'test', map, seed, waves: (w) => ({ w, groups: SCEN[scen].map(([type, n, gap]) => ({ type, n, gap, hp: k, delay: 0, bounty: 0, path: 0, boss: MOBS[type].boss })), purse: 0 }), last: 1, deck: HERO_IDS, gold: 1e7, lives: 1e9 }); g.quiet = true;
  for (const [id, path, d, i] of team) { const h = g.place(id, ...spot(g, d, i)); g.gold = 1e7; for (const s of path) g.upgrade(h, s); } for (const [type, n] of SCEN[scen]) hp += MOBS[type].hp * n * k;
  g.gold = 1500; g.startWave(); let left = 0; const all = new Set(); for (let i = 0; i < 60 * 75 && g.phase !== 'over'; i++) { g.step(); for (const m of g.mobs) all.add(m); } for (const m of all) { if (m.ate) left += m.hp; else if (!m.dead) left += m.hp * 0.7; } return 1 - left / hp;
}
export function capacity(team, scen) { // the health at which 65% of the wave dies
  let lo = 0.02, hi = 0.4; while (hi < 400 && share(team, scen, hi) > 0.65) { lo = hi; hi *= 2.2; } if (lo === 0.02 && share(team, scen, lo) < 0.65) return 0.01; for (let i = 0; i < 6; i++) { const m = Math.sqrt(lo * hi); if (share(team, scen, m) > 0.65) lo = m; else hi = m; } return Math.sqrt(lo * hi) * SCEN[scen].reduce((s, [t, n]) => s + MOBS[t].hp * n, 0);
}
const FR = (t) => [['foxy', ['', 'L', 'LL', 'RLL'][t], 0.42, 1], ['boom', ['', 'L', 'LL', 'LLR'][t], 0.42, 2]];
export function value(id, path) { // alone, and what it adds to two friends
  const t = path.length, out = {}, me = [id, path, 0.42, 0]; let sum = 0; for (const s in SCEN) { const solo = HEROES[id].support ? 0 : capacity([me], s), fr = memo('f' + t + s, () => capacity(FR(t), s)), both = capacity([me, ...FR(t)], s), add = Math.max(0, both - fr), v = HEROES[id].support ? add : solo * 0.55 + add * 0.45; out[s] = v; out[s + 'S'] = solo; out[s + 'A'] = add; sum += Math.log(Math.max(1, v)); } out.all = Math.exp(sum / 4); out.mean = (out.swarm + out.mid + out.big + out.boss) / 4; return out;
}
const M = new Map(); function memo(k, f) { if (!M.has(k)) M.set(k, f()); return M.get(k); }

if (!isMainThread) { parentPort.on('message', ({ i, id, path, tune }) => { for (const k in TUNE) delete TUNE[k]; Object.assign(TUNE, tune); flushKits(); M.clear(); parentPort.postMessage({ i, v: value(id, path) }); }); }
else if (process.argv[1].endsWith('tune-heroes.mjs')) {
  const N = 4, W = Array.from({ length: N }, () => new Worker(new URL(import.meta.url), { workerData: 1 })), tune = JSON.parse(JSON.stringify(TUNE)); void workerData;
  const batch = (jobs) => new Promise((res) => { const out = []; let next = 0, done = 0; const give = (w) => { if (next < jobs.length) { const i = next++; w.postMessage({ i, ...jobs[i], tune }); } }; for (const w of W) { w.removeAllListeners('message'); w.on('message', ({ i, v }) => { out[i] = v; if (++done === jobs.length) res(out); else give(w); }); give(w); } });
  const show = process.argv[2] === 'show', only = process.argv[3], ids = HERO_IDS.filter((h) => !only || only.split(',').includes(h)), KG = 4; // health one coin should hold back
  const worth = (v) => v.all * 0.6 + v.mean * 0.4, rows = [];
  for (let t = 0; t < 4; t++) {
    const paths = t === 0 ? [''] : t === 1 ? ['L', 'R'] : t === 2 ? ['LL', 'LR', 'RL', 'RR'] : ['LLL', 'LLR', 'LRL', 'LRR', 'RLL', 'RLR', 'RRL', 'RRR']; let jobs = ids.flatMap((id) => paths.map((path) => ({ id, path })));
    for (let it = 0; it < (show ? 1 : 4); it++) {
      const t0 = Date.now(), out = await batch(jobs), again = []; jobs.forEach((j, i) => { const H = HEROES[j.id], want = H.cost * POWER[t] * KG * (H.ground && !H.air ? 1.12 : 1) * (j.id === 'hamster' && !j.path ? 0.45 : 1), q = worth(out[i]) / want; j.q = q; j.v = out[i]; if (show || it === 3 || Math.abs(Math.log(q)) < 0.1) rows.push([j.id, j.path, q, out[i]]); else { again.push(j); if (!H.support && !(j.id === 'hamster' && j.path[0] === 'L')) { const c = (tune[j.id] = tune[j.id] || {}); c[j.path] = Math.min(3, Math.max(0.3, (c[j.path] || 1) * Math.pow(1 / q, it < 2 ? 0.9 : 0.7))); } } });
      console.error(`step ${t} round ${it}: ${jobs.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s, off: ${again.length}`); jobs = again; if (!jobs.length) break;
    }
  }
  for (const id in tune) for (const p in tune[id]) tune[id][p] = +tune[id][p].toFixed(2);
  const f = (x) => (x >= 1000 ? (x / 1000).toFixed(1) + 'k' : String(Math.round(x))).padStart(6); rows.sort((a, b) => HERO_IDS.indexOf(a[0]) - HERO_IDS.indexOf(b[0]) || a[1].length - b[1].length || (a[1] < b[1] ? -1 : 1)); console.log('hero path        worth  tune |  swarm    mid    big   boss | add swarm mid big boss');
  for (const [id, p, q, v] of rows) console.log(id.padEnd(8), p.padEnd(4), q.toFixed(2).padStart(9), String(tune[id]?.[p] ?? 1).padStart(6), '|', f(v.swarm), f(v.mid), f(v.big), f(v.boss), '|', f(v.swarmA), f(v.midA), f(v.bigA), f(v.bossA));
  if (!show) writeFileSync(new URL('../docs/js/data/tune.js', import.meta.url), `// Damage corrections, found by tests/tune-heroes.mjs. Multiplied along the path.\nexport const TUNE = ${JSON.stringify(tune).replace(/},/g, '},\n  ').replace('{', '{\n  ')};\n`);
  for (const w of W) w.terminate();
}
