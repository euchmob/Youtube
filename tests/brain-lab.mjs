// How long one robot survives alone, for tuning its judgement. node brain-lab.mjs N '{"k":0.9,...}' ...
import { DuelGame } from '../docs/js/sim/duel.js';
import { Brain } from '../docs/js/sim/brain.js';
import { apply } from '../docs/js/core/acts.js';
import { ARENAS } from '../docs/js/data/levels.js';
import { HERO_IDS, HEROES } from '../docs/js/data/heroes.js';
import { rng } from '../docs/js/core/util.js';
globalThis.STRICT = 1; // a slip that players would never notice is an error here
const N = +process.argv[2];
for (const arg of process.argv.slice(3)) {
  const o = JSON.parse(arg), W = []; let ups = 0, hs = 0, u3 = 0; for (let seed = 1; seed <= N; seed++) {
    const R = rng(seed * 5 + 1); let d; do d = R.shuffle(HERO_IDS.slice()).slice(0, 6); while (d.filter((id) => HEROES[id].air).length < 2 || d.filter((id) => HEROES[id].support || id === 'hamster').length > 1); const g = new DuelGame({ map: ARENAS[seed % 6], seed, deck: d, spells: ['meteor', 'freeze'], world: seed % 6 }), b = new Brain(g, o.k ?? 0.7, seed * 2 + 1); Object.assign(b, o); g.quiet = true; if (!o.give) b.give = () => null; let n = 0; while (n++ < 90000 && g.phase !== 'over') { g.step(); b.tick((q) => apply(g, q)); } W.push(g.wave + (g.phase === 'over' ? 0 : 1)); hs += g.heroes.length; for (const h of g.heroes) { ups += h.path.length; if (h.path.length === 3) u3++; }
  } W.sort((a, b) => a - b); console.log(arg, 'mean wave', (W.reduce((a, b) => a + b, 0) / N).toFixed(2), 'median', W[N >> 1], 'heroes', (hs / N).toFixed(1), 'steps', (ups / N).toFixed(1), 'full', (u3 / N).toFixed(1));
}
