// One game from start to end: how it is set up from the progress, how it is kept, and what it gives back.
import { Game } from '../sim/game.js';
import { DuelGame } from '../sim/duel.js';
import { levelWaves, endlessWaves, startGold, WAVES } from '../sim/waves.js';
import { MAPS, ARENAS } from '../data/levels.js';
import { HERO_IDS, HEROES, NODES } from '../data/heroes.js';
import { MOBS } from '../data/mobs.js';
import { TIERS, HEAT, SPELLS, WORLDS, ARENA_NAMES, LEAGUES, leagueOf, masteryOf } from '../data/meta.js';
import { drawCards } from '../data/cards.js';
import { L as T, tr } from './lang.js';

export const tierLives = (t) => (t === 2 ? 8 : 20);
export const lastWave = (L) => WAVES[L];
export const seedNow = () => (Date.now() ^ (Math.random() * 1e9)) >>> 0;
// Grandma cheers you up: every time a level is lost you come back to that level a little stronger, until it is won
export const PEP = 0.05, PEPS = 20, pepKey = (L, tier) => L + '.' + tier;
// o: { kind: 'level' | 'endless', L, tier, heat, arena, seed }
export function newRun(S, o) {
  const d = S.d, k = S.kitFor(), run = { kind: o.kind, L: o.L || 0, tier: o.tier || 0, heat: o.heat || 0, arena: o.arena || 0, seed: o.seed ?? (o.kind === 'level' ? 1000 + o.L * 7 + (o.tier || 0) : seedNow() % 1e6), deck: d.deck.slice(), mag: d.mag.slice(), ...k, pep: o.kind === 'level' ? d.pep[pepKey(o.L || 0, o.tier || 0)] || 0 : 0, at: Date.now(), t: 0, g: null, rolls: 0, roll: 0, picks: S.perk('start'), taken: 0 };
  run.rolls = S.perk('reroll') + (run.deck.includes('uni') && k.bake.uni[1] ? 1 : 0); return run;
}
export function gameOf(r) {
  if (r.kind === 'duel') return new DuelGame({ map: ARENAS[r.arena], seed: r.seed, deck: r.deck, spells: r.mag, world: r.arena, rich: r.rich });
  const lvl = r.kind === 'level', hp = TIERS[r.tier].hp, g = new Game({
    mode: r.kind, map: lvl ? MAPS[r.L] : ARENAS[r.arena], seed: r.seed, world: lvl ? r.L >> 2 : r.arena, waves: lvl ? levelWaves(r.L, hp, r.tier) : endlessWaves(r.seed, r.heat), last: lvl ? WAVES[r.L] : 0,
    deck: r.deck, gold: lvl ? startGold(r.L) : 420, lives: lvl ? tierLives(r.tier) : 20, bake: r.bake, meta: r.meta, mast: r.mast, spells: r.mag, heat: r.heat, tier: r.tier, pep: (r.pep || 0) * PEP,
  }); if (r.g) g.load(JSON.parse(JSON.stringify(r.g))); return g;
}
export const worldOf = (r) => (r.kind === 'level' ? r.L >> 2 : r.arena);
export const landSeed = (r) => (r.kind === 'level' ? r.L + 1 : 61 + r.arena);
export const nameOfRun = (r) => (r.kind === 'level' ? tr(WORLDS[r.L >> 2].l[r.L % 4]) : r.kind === 'duel' ? T('1 נגד 1', '1 v 1') : T('אינסוף', 'Endless') + ' · ' + tr(ARENA_NAMES[r.arena]));
export const nextCards = (g, r) => drawCards(g, g.mods.four ? 4 : 3, r.roll);
// the monsters that can come, for loading their pictures early
export function whoComes(g, upTo) { const s = new Set(); for (let w = 1; w <= upTo; w++) { const wv = g.makeWave(w); if (!wv) break; for (const q of wv.groups) s.add(q.type); } return [...s]; }

// waves that were beaten: the one that was still running does not count
export const held = (g) => (g.won || g.quitAt === 'build' ? g.wave : Math.max(0, g.wave - 1));

// ---- what a finished game is worth ------------------------------------------------------------------------------
// Chocolate for progress, the first time a star is won, bosses, no bites and new finds. Losing pays too: every run makes you stronger.
export function reward(S, r, g) {
  const d = S.d, st = g.stats, out = [], lvl = r.kind === 'level', add = (ic, n, v) => { v = Math.round(v); if (v > 0) out.push({ ic, n, v }); }, won = g.won, w = held(g);
  if (lvl) { const k = TIERS[r.tier].pay, part = Math.min(1, w / WAVES[r.L]); if (won) add('star', T('ניצחון', 'Victory'), (36 + r.L * 5) * k); else add('flag', T(w === 1 ? 'גל אחד שהדפנו' : `${w} גלים שהדפנו`, w === 1 ? '1 wave held' : `${w} waves held`), (36 + r.L * 5) * k * part * 0.9); if (won && d.star[r.L] <= r.tier) add('🎁', T('פעם ראשונה!', 'First time!'), [84 + r.L * 8, 80 + r.L * 8, 110 + r.L * 9][r.tier]); if (won && !st.bites) add('shield', T('אף ביס!', 'Not a single bite!'), 20 + r.L * 2); }
  else { const k = HEAT[r.heat].pay; add('flag', T(w === 1 ? 'גל אחד שהדפנו' : `${w} גלים שהדפנו`, w === 1 ? '1 wave held' : `${w} waves held`), (w * 3.6 + Math.max(0, w - 10) * 3.4 + Math.max(0, w - 25) * 3.6) * k); if (w > (d.best.w || 0) && d.best.w) add('trophy', T('שיא חדש!', 'New record!'), 20 + w); }
  if (st.bosses.length) add('skull', T(st.bosses.length > 1 ? `${st.bosses.length} בוסים` : 'בוס', st.bosses.length > 1 ? `${st.bosses.length} bosses` : 'Boss'), st.bosses.length * 20); let fresh = 0; for (const k in st.nodes) { const id = HERO_IDS.find((q) => k.startsWith(q)), i = NODES.indexOf(k.slice(id.length)); if (id && i >= 0 && !S.seen(id, i)) fresh++; } if (fresh) add('💡', T(fresh > 1 ? `${fresh} שדרוגים חדשים` : 'שדרוג חדש', fresh > 1 ? `${fresh} new upgrades` : 'New upgrade'), fresh * 5); if (st.pigs) add('bag', T('חזרזהבים', 'Loot piggies'), st.pigs * 3);
  const spoon = S.perk('chips'), sum = out.reduce((a, b) => a + b.v, 0); if (spoon && sum) add('chip', T('כף גדולה', 'Bigger Spoon'), sum * 0.1 * spoon); return out;
}
// everything that was met and tried counts, in every kind of game
function found(S, r, g, out) {
  const d = S.d, st = g.stats; d.stats.kills += st.kills; d.stats.bosses += st.bosses.length; d.stats.chickens += st.chick; d.stats.pigs += st.pigs; d.stats.combo = Math.max(d.stats.combo, g.maxCombo); d.stats.ults += st.ults; d.stats.time += Math.round(r.t || 0); d.stats.secrets += st.crumbs;
  for (const id of st.bosses) d.boss[id] = (d.boss[id] || 0) + 1; for (const k in st.duos) d.duos[k] = 1; for (const k in st.react) d.react[k] = 1; for (const c of g.cards) d.cards[c] = (d.cards[c] || 0) + 1; for (const k in st.seen) if (MOBS[k] && !MOBS[k].noDex) d.mobs[k] = Math.max(1, d.mobs[k] || 0);
  for (const k in st.nodes) { const id = HERO_IDS.find((q) => k.startsWith(q)), p = k.slice(id.length), i = NODES.indexOf(p); if (i < 0) continue; const H = S.H(id); if (!((H.seen >> i) & 1)) { H.seen |= 1 << i; out.finds.push([id, p]); } }
}
// a duel: a little chocolate, new finds, and a prize for every league that is reached for the first time. end: { won, draw, free, why, bot }
export function settleDuel(S, r, g, end) {
  const d = S.d, u = d.duel, out = { list: [], finds: [], mastery: [], league: 0 }, add = (ic, n, v) => { if (v > 0) out.list.push({ ic, n, v: Math.round(v) }); }, long = g.tick > 2700;
  if (end.won) add('trophy', T('ניצחון', 'Victory'), end.free || !long ? 10 : end.bot ? 28 : 45); else if (long && end.why !== 'quit') add('swords', end.draw ? T('תיקו', 'A draw') : T('היה קרב טוב', 'A good fight'), end.free ? 5 : end.draw ? 25 : end.bot ? 10 : 15);
  let fresh = 0; for (const k in g.stats.nodes) { const id = HERO_IDS.find((q) => k.startsWith(q)), i = NODES.indexOf(k.slice(id.length)); if (id && i >= 0 && !S.seen(id, i)) fresh++; } if (fresh) add('💡', T(fresh > 1 ? `${fresh} שדרוגים חדשים` : 'שדרוג חדש', fresh > 1 ? `${fresh} new upgrades` : 'New upgrade'), fresh * 5);
  const l = leagueOf(Math.max(u.top || 0, u.tr)); for (let i = (u.prize || 0) + 1; i <= l; i++) add('lg' + i, tr(LEAGUES[i].n), LEAGUES[i].prize); if (l > (u.prize || 0)) { u.prize = l; out.league = l; }
  out.sum = out.list.reduce((a, b) => a + b.v, 0); S.give(out.sum); d.stats.duels++; if (end.won) d.stats.duelWins++; found(S, r, g, out); S.write(true); return out;
}
// writes a finished game into the save. Returns what is new, for the result screen
export function settle(S, r, g) {
  const d = S.d, st = g.stats, won = g.won, lvl = r.kind === 'level', w = held(g), before = S.open, magic = S.magic.slice(), list = reward(S, r, g), out = { list, sum: list.reduce((a, b) => a + b.v, 0), hero: null, spell: null, star: 0, best: 0, mastery: [], finds: [], w, pep: 0 };
  if (lvl) { const k = pepKey(r.L, r.tier); if (won) delete d.pep[k]; else if (w >= 3) out.pep = d.pep[k] = Math.min(PEPS, (d.pep[k] || 0) + 1); }
  S.give(out.sum); d.stats.runs++; if (lvl) d.stats[won ? 'wins' : 'losses']++;
  if (lvl && won) { if (!st.bites) d.stats.perfect++; if (d.star[r.L] <= r.tier) { d.star[r.L] = r.tier + 1; out.star = r.tier + 1; } d.last = r.L; } if (!lvl) { if (w > d.best.w) { out.best = d.best.w ? 1 : 0; d.best.w = w; } d.best.maps[r.arena] = Math.max(d.best.maps[r.arena] || 0, w); d.best.heat[r.heat] = Math.max(d.best.heat[r.heat] || 0, w); if (w >= 15 && r.heat >= d.heat && d.heat < 5) { d.heat = r.heat + 1; out.heat = d.heat; } }
  found(S, r, g, out);
  // mastery: time spent together
  const dealt = {}; let all = 1; for (const h of g.heroes) { dealt[h.id] = (dealt[h.id] || 0) + h.dealt; all += h.dealt; } for (const id in st.used) { const H = S.H(id), a = masteryOf(H.xp), base = lvl ? w * (1.6 + r.L * 0.05) * (won ? 1.4 : 1) * TIERS[r.tier].pay ** 0.5 : w * 2.4 * HEAT[r.heat].pay ** 0.5, support = HEROES[id].support ? 0.22 : 0; H.n++; H.xp += Math.round(base * (0.35 + 1.5 * Math.min(1, support + (dealt[id] || 0) / all))); const b = masteryOf(H.xp); if (b > a) out.mastery.push([id, b]); }
  if (S.open > before) { out.hero = HERO_IDS[S.open - 1]; d.fresh['h_' + out.hero] = 1; if (d.deck.length < 6) d.deck.push(out.hero); } const sp = S.magic.find((s) => !magic.includes(s)); if (sp) { out.spell = sp; if (d.mag.length < 3) d.mag.push(sp); }
  d.run = null; S.write(true); return out;
}
void SPELLS;
