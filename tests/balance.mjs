// node tests/balance.mjs [skills] [levels a-b] [seeds]   plays every level with bots on all cores
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
if (!isMainThread) { const { play } = await import('./bot.mjs'); for (const j of workerData) { const r = play(j); delete r.game; delete r.ev; parentPort.postMessage(r); } } else {
  const skills = (process.argv[2] || 'good,casual,lazy').split(','), [a, b] = (process.argv[3] || '0-23').split('-').map(Number), S = +(process.argv[4] || 6), jobs = [];
  for (let L = a; L <= (b ?? a); L++) for (const s of skills) for (let i = 1; i <= S; i++) jobs.push({ level: L, skill: s, seed: i, ...(process.env.PERKS ? { perks: Object.fromEntries(['dmg', 'rate', 'gold', 'lives', 'spell'].map((k) => [k, Math.min(3, Math.round((L >> 2) * +process.env.PERKS))])) } : {}) });
  const n = os.cpus().length, res = [], t0 = Date.now(); await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % n === k) }); w.on('message', (r) => res.push(r)); w.on('error', no); w.on('exit', ok); })));
  const avg = (l, f) => (l.length ? l.reduce((q, r) => q + f(r), 0) / l.length : 0);
  for (let L = a; L <= (b ?? a); L++) { let line = `L${String(L + 1).padStart(2)} (${(L >> 2) + 1}-${(L & 3) + 1})`; for (const s of skills) { const l = res.filter((r) => r.level === L && r.skill === s), w = l.filter((r) => r.win); line += ` | ${s} win ${w.length}/${l.length} ★${avg(l, (r) => r.stars).toFixed(1)} lives ${avg(l, (r) => r.lives / r.max * 100).toFixed(0)}% wave ${avg(l, (r) => r.wave).toFixed(1)}/${l[0].nw} ${avg(l, (r) => r.min).toFixed(1)}m gold ${avg(l, (r) => r.earned).toFixed(0)} h${avg(l, (r) => r.heroes).toFixed(0)}u${avg(l, (r) => r.ults).toFixed(1)}`; } console.log(line); }
  if (process.argv[5]) for (const r of res.filter((r) => !r.win || r.stars < 3).slice(0, +process.argv[5])) console.log(`\nL${r.level + 1} ${r.skill} s${r.seed} ${r.win ? 'WIN' : 'LOSS'} wave ${r.wave}/${r.nw} lives ${r.lives} | ${r.lv}\n   bites ${r.bites.join(' ')}\n   dmg ${Object.entries(r.D).map(([k, v]) => k + ':' + Math.round(v)).join(' ')}\n   cards ${r.cards.join(' ')}`);
  console.log(`${jobs.length} games in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
