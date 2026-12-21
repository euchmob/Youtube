// What a finished battle pays: stars, chips, a new hero, statistics.
import { HERO_IDS } from '../data/heroes.js';
import { today } from './save.js';

// writes the outcome of a battle into the save and returns what the result screen should show
export function settle(save, g, o) {
  const d = save.d, S = g.stats, st = d.stats, win = g.phase === 'won', mode = o.mode, out = { mode, win, level: o.level, chips: 0, stars: 0, hero: null, record: false, best: 0, wave: g.wave, fresh: 0, stats: S, combo: g.best }; const L = o.level | 0;
  st.kills += S.kills; st.combo = Math.max(st.combo, g.best); st.ults += S.ults; st.chickens += S.chickens; st.ducks += S.ducks; st.pigs += S.pigs; st.time += S.time; st.bosses += S.bosses.length; for (const b of S.bosses) if (!st.bossKinds.includes(b)) st.bossKinds.push(b); for (const s of S.syn) if (!st.syn.includes(s)) st.syn.push(s);
  if (mode === 'level') {
    if (win) {
      const old = d.stars[L], n = (out.stars = g.starN), had = new Set(save.heroes); st.wins++; if (n === 3 && g.lives >= g.maxLives) st.perfect++; out.fresh = Math.max(0, n - old); const base = 10 + 1.5 * L; out.chips = Math.round(old ? base * 0.3 : base) + Math.round(out.fresh * (6 + 0.5 * L)); d.stars[L] = Math.max(old, n); d.tut = 1; if (!old) { const now = save.heroes.find((k) => !had.has(k)); if (now) { out.hero = now; d.newH[now] = 1; if (d.deck.length < 6) d.deck.push(now); } } out.final = L === 23 && !old;
    } else { st.losses++; out.chips = Math.round((2 + L * 0.3) * (g.wave / g.nw)); }
  } else if (mode === 'endless') { out.best = d.endless; out.record = g.wave > d.endless; d.endless = Math.max(d.endless, g.wave); st.endless = Math.max(st.endless, g.wave); out.chips = Math.round(g.wave * 1.6 + Math.max(0, g.wave - 20) * 1.2); } else if (mode === 'daily') {
    const D = d.daily, now = today(), same = D.day === now; out.best = same ? D.best : 0; out.record = g.wave > out.best; if (!same) { const y = new Date(); y.setDate(y.getDate() - 1); D.streak = D.day === y.getFullYear() * 10000 + (y.getMonth() + 1) * 100 + y.getDate() ? D.streak + 1 : 1; D.day = now; D.best = 0; } out.chips = Math.round(g.wave * 1.5) + (same ? 0 : 15 + Math.min(25, D.streak * 5)); D.best = Math.max(D.best, g.wave); out.streak = D.streak;
  } else { out.best = d.crazy; out.record = g.wave > d.crazy; d.crazy = Math.max(d.crazy, g.wave); out.chips = Math.round(g.wave * 0.5); }
  out.chips += S.chips; d.chips += out.chips; void HERO_IDS; return out;
}
