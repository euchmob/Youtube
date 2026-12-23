// Robots against robots: how long duels last, whether the better one wins, whether presents matter.
// node duel.mjs [pairs] [skillA] [skillB] [mode: '' | 'nogifts' (A sends nothing)] [show]
import { DuelGame } from '../docs/js/sim/duel.js';
import { Brain } from '../docs/js/sim/brain.js';
import { apply } from '../docs/js/core/acts.js';
import { ARENAS } from '../docs/js/data/levels.js';
import { HERO_IDS, HEROES } from '../docs/js/data/heroes.js';
import { rng } from '../docs/js/core/util.js';
globalThis.STRICT = 1; // a slip that players would never notice is an error here
const [N = 24, ka = 0.7, kb = 0.7, mode = '', show = '', ra = 1, rb = 1] = process.argv.slice(2), one = (seed, a, b, mode) => {
  const R = rng(seed * 5 + 1), deck = () => { let d; do d = R.shuffle(HERO_IDS.slice()).slice(0, 6); while (d.filter((id) => HEROES[id].air).length < 2 || d.filter((id) => HEROES[id].support || id === 'hamster').length > 1); return d; }, D0 = deck(), mk = (rich) => new DuelGame({ rich, map: ARENAS[seed % 6], seed, deck: show === 'mixed' ? deck() : D0, spells: ['meteor', 'freeze'], world: seed % 6 }), G = [mk(+ra), mk(+rb)], B = [new Brain(G[0], a, seed * 2 + 1), new Brain(G[1], b, seed * 2 + 2)]; for (const g of G) g.quiet = true; if (mode === 'nogifts') B[0].give = () => null; if (mode === 'none') B[0].give = B[1].give = () => null; if (mode === 'eco') B[0].greed = 1.2; let n = 0;
  while (n++ < 60 * 60 * 25 && G.every((g) => g.phase !== 'over')) for (let i = 0; i < 2; i++) { G[i].step(); B[i].tick((q) => { const ok = apply(G[i], q); if (ok && q[0] === 'x' && q[1] === 'g') apply(G[1 - i], ['x', 'r', q[2], G[i].wave]); }); }
  const w = G[0].phase === 'over' ? (G[1].phase === 'over' ? -1 : 1) : G[1].phase === 'over' ? 0 : -1; return { w, wave: Math.max(G[0].wave, G[1].wave), t: G[0].t / 60, G };
};
const out = []; const t0 = Date.now(); const S0 = +(process.env.S0 || 0); for (let s = S0 + 1; s <= S0 + +N; s++) out.push(one(s, +ka, +kb, mode));
const av = (f) => (out.reduce((a, q) => a + f(q), 0) / out.length).toFixed(1), W = out.map((q) => q.wave).sort((a, b) => a - b); console.log(`A ${ka}×${ra} B ${kb}×${rb} ${mode}: A won ${out.filter((q) => q.w === 0).length}/${out.length}, wave ${W[0]}..${W[W.length >> 1]}..${W[W.length - 1]}, ${av((q) => q.t)} min, gifts ${av((q) => q.G[0].gaveN)} / ${av((q) => q.G[1].gaveN)}, gold given ${av((q) => q.G[0].gave)}, income at the end ${av((q) => q.G[0].income)} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
if (show) for (const q of out) console.log(q.w, 'w' + q.wave, q.t.toFixed(1), q.G.map((g) => `${Math.round(g.lives)}♥ ${Math.round(g.gold)}g +${g.income} ${g.heroes.map((h) => h.id + h.path).join(' ')} [${g.cards.join(',')}]`).join('  |  '));
