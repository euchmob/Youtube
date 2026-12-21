// finds the health multiplier at which an average player starts to crack: node tests/tune.mjs from step seeds rounds [boss]
import { play } from './bot.mjs';
import * as W from '../docs/js/sim/waves.js';
const a = +process.argv[2], step = +process.argv[3] || 1, S = +process.argv[4] || 8, N = +process.argv[5] || 6, boss = process.argv[6] === 'boss';
const run = (L, i) => { let s = 0, w = 0; for (let j = 1; j <= S; j++) { const r = play({ level: L, skill: 'casual', seed: j * 13 + i }); s += r.lives / r.max * 100; w += r.win ? 1 : 0; } return [s / S, w]; };
const GOAL = [88, 84, 80, 78, 75, 72]; // boss levels: lives left for an average player
if (boss) { for (let b = a; b < 6; b += step) { let lo = 0.15, hi = 4, r; for (let i = 0; i < N; i++) { const k = Math.sqrt(lo * hi); W.BOSSK[b] = k; r = run(b * 4 + 3, i); if (r[0] > GOAL[b]) lo = k; else hi = k; } console.log(JSON.stringify({ b, k: +Math.sqrt(lo * hi).toFixed(3), lives: Math.round(r[0]), win: r[1] + '/' + S })); } } else {
  W.BOSSK.fill(0.35);
  for (let L = a; L < 24; L += step) { let lo = 0.8, hi = 5, r; for (let i = 0; i < N; i++) { const k = Math.sqrt(lo * hi); W.TUNE[L] = k; r = run(L, i); if (r[0] > 80) lo = k; else hi = k; } console.log(JSON.stringify({ L, k: +Math.sqrt(lo * hi).toFixed(3), lives: Math.round(r[0]), win: r[1] + '/' + S })); }
}
