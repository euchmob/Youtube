// The little battle that plays by itself behind the title: heroes drop in one after another and keep evolving.
import { Game } from '../sim/game.js';
import { MAPS } from '../data/levels.js';
import { MOBS, MOB_IDS } from '../data/mobs.js';
import { HERO_IDS, HEROES } from '../data/heroes.js';
import { tx, tz } from '../sim/board.js';
import { rng } from '../core/util.js';

// the tiles that see the most road, best first
export function spots(g, range = 2.6) { const out = [], b = [0, 0, 0, 0, 0]; for (let r = 0; r < 9; r++) for (let c = 0; c < 16; c++) { if (!g.canPlace(c, r)) continue; let n = 0; for (const P of g.paths) for (let d = 2; d < P.len - 1; d += 0.5) { P.at(d, b); const q = Math.hypot(b[0] - tx(c), b[1] - tz(r)); if (q < range) n += 1; if (q < 0.8) n -= 0.5; } out.push([c, r, n]); } return out.sort((x, y) => y[2] - x[2]); }

export class Demo {
  // loved: heroes this player has used. Somebody new sees the four that the first level brings anyway, so nothing is fetched twice
  constructor(seed, w, loved = []) {
    const R = (this.R = rng(seed)), L = w * 4 + R.int(0, 2), pool = MOB_IDS.filter((id) => MOBS[id].w === w && !MOBS[id].boss && !['digger', 'fisher', 'cotton', 'captcha', 'incognito', 'cupcake'].includes(id)); this.hp = 5; this.w = w; this.L = L; this.seed = seed;
    const team = [...(loved.length ? R.shuffle(loved.slice()).slice(0, 3) : HERO_IDS.slice(0, 4)), ...R.shuffle(HERO_IDS.filter((id, i) => !loved.includes(id) && (loved.length || i > 3)))]; const show = ['draky', 'uni', 'tako', 'blorp', 'viking', 'panda', 'robo', 'chompy']; if (!team.slice(0, 7).some((id) => show.includes(id))) team.splice(loved.length ? 1 : 4, 0, R.pick(show)); this.team = [...new Set(team)].filter((id) => id !== 'bzzz' || w !== 4);
    this.g = new Game({ mode: 'demo', map: MAPS[L], seed, world: w, deck: HERO_IDS, gold: 1e9, lives: 999, wait: 0, waves: (n) => { const a = R.pick(pool), b = R.pick(pool), k = this.hp; return { w: n, groups: [{ type: a, n: MOBS[a].t.includes('big') ? 5 : 9, gap: MOBS[a].t.includes('big') ? 1.9 : 1, hp: k, delay: 0, bounty: 0 }, { type: b, n: MOBS[b].t.includes('big') ? 4 : 7, gap: MOBS[b].t.includes('big') ? 2 : 1.1, hp: k, delay: 6, bounty: 0 }], purse: 0 }; } });
    this.mobs = [...new Set(pool)].slice(0, 9); this.t = 0; this.next = 0.5; this.sp = spots(this.g); this.used = []; this.first = this.team.slice(0, 4);
  }
  // the island is already busy when the curtain opens
  warm() { const g = this.g, R = this.R; for (const id of this.first) { const q = this.spot(); if (!q) continue; this.used.push(q); const H = g.place(id, q[0], q[1]); if (H) for (let i = R.int(1, 3); i-- > 0; ) g.upgrade(H, R() < 0.5 ? 'L' : 'R'); } this.hp = 14; g.startWave(); for (let i = 0; i < 60 * 9; i++) g.step(); g.ev.length = 0; this.t = 3; this.next = 4.5; }
  spot() { const S = this.sp.filter(([c, r]) => this.g.canPlace(c, r) && !this.used.some(([a, b]) => Math.hypot(a - c, b - r) < 1.9)), q = S[this.R.int(0, Math.min(5, S.length - 1))]; return q; }
  // called every frame with game time
  tick(dt) {
    const g = this.g; this.t += dt; if (g.phase === 'over') { g.phase = 'build'; } g.lives = g.maxLives; g.gold = 1e9; if (g.phase === 'build' && this.t > 1.2) { const far = this.far || 0; this.hp = Math.max(1.5, Math.min(400, this.hp * (far > 0.72 ? 0.7 : far > 0.5 ? 1.05 : 1.5))); this.far = 0; g.startWave(); } for (const m of g.mobs) if (!m.dead) this.far = Math.max(this.far || 0, m.d / m.P.len);
    if (this.t < this.next) return; const n = g.heroes.length; if (n < 7) { const id = this.team[n], q = this.spot(); this.next = this.t + 0.85; if (q && id) { this.used.push(q); g.place(id, q[0], q[1]); } return; }
    const L = g.heroes.filter((h) => h.path.length < 3); if (L.length) { g.upgrade(this.R.pick(L), this.R() < 0.5 ? 'L' : 'R'); this.next = this.t + 2.6; return; }
    // everybody is grown up: one goes home and a new one comes
    const old = g.heroes[0], c = old.c, r = old.r; g.sell(old); this.at = (this.at || 7) + 1; const id = this.team[this.at % this.team.length]; g.after(0.8, () => g.place(id, c, r)); this.next = this.t + 5;
  }
}
void HEROES;
