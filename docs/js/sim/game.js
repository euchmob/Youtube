// The battle. No drawing here: a view, a bot or a test can run it. One step is a sixtieth of a second.
import { HEROES, DUOS, stepCost, KIND_IDS } from '../data/heroes.js';
import { MOBS, AFFIX, BOSS_OF, TRAITS } from '../data/mobs.js';
import { CARD, newMods, drawCards } from '../data/cards.js';
import { SPELLS } from '../data/meta.js';
import { rng, clamp, oops } from '../core/util.js';
import { Board, Path, tx, tz, HILL, key } from './board.js';
import { kitOf } from './kits.js';
import { actHero, setupHero, dropHero, strike, effects, HEROKILL, waveHelpers, holo } from './heroes.js';
import { actShots, actZones, actUnits, spawnUnit } from './units.js';
import { TRICK } from './tricks.js';

export const DT = 1 / 60;
const BUF = [0, 0, 0, 0, 0];
// how much of its armour counts against each kind
const ARMOR = { sharp: 1, smash: 0.6, ice: 0.6, fire: 0.45, shock: 0.2, poison: 0, magic: 0, true: 0 };
const HARD = ['frz', 'stun', 'root', 'sleep', 'dance', 'lift', 'love'];
export const EARLY = 1.6; // gold for every second a wave is called early

export class Game {
  // o: { mode, map (definition), seed, waves (w, game) => wave, last (final wave or 0), deck, gold, lives, bake: {hero: [0/1 x4]}, meta: {id: level}, mast: {hero: extra damage}, spells: [ids], heat, tier, world }
  constructor(o) {
    Object.assign(this, { mode: 'endless', heat: 0, tier: 0, world: 0, deck: [], bake: {}, meta: {}, mast: {}, spells: [], last: 0, seed: 1 }, o);
    this.R = rng(this.seed * 7 + 3); this.board = new Board(o.map); this.paths = this.board.paths.slice(0, this.board.open); this.air = new Map();
    this.t = 0; this.tick = 0; this.uid = 0; this.mods = newMods(); this.mobs = []; this.heroes = []; this.clones = []; this.shots = []; this.zones = []; this.units = []; this.timers = []; this.ev = []; this.quiet = false;
    const M = (id) => this.meta[id] || 0; this.M = M;
    this.gold = Math.round((o.gold ?? 300) * (1 + 0.08 * M('gold'))) + (this.has('hamster', 0) ? 30 : 0) + (this.has('viking', 2) ? 40 : 0) + (this.has('turtle', 0) ? 20 : 0);
    this.maxLives = Math.ceil((o.lives ?? 20) + 2 * M('lives')); if (this.heat >= 5) this.maxLives = Math.ceil(this.maxLives / 2); this.lives = this.maxLives; this.spdK = (this.heat >= 3 ? 1.12 : 1) * (this.tier >= 2 ? 1.1 : 1); this.mods.revive += M('second'); this.wave = 0; this.phase = 'build'; this.wait = o.wait ?? 0; this.queue = []; this.wv = null; this.cards = []; this.adapt = {}; this.byKind = {}; this.free = 0; this.waveBites = 0; this.stop = 0; this.night = 0; this.combo = 0; this.comboT = 0; this.maxCombo = 0; this.lastDead = null;
    this.spellCd = Object.fromEntries(this.spells.map((s) => [s, SPELLS[s].cd * 0.35])); this.stats = { kills: 0, dmg: {}, bosses: [], gold: 0, bites: 0, ults: 0, casts: 0, duos: {}, react: {}, used: {}, elites: 0, seen: {}, nodes: {}, chick: 0, pigs: 0, crumbs: 0, best: 0 }; this.duos = new Set(); this.mods.up *= 1 - 0.03 * M('trade'); this.mods.spell *= 1 - 0.06 * M('spell'); this.mods.dmg *= (1 + 0.04 * M('dmg')) * (1 + (this.pep || 0)); this.mods.rate *= 1 + 0.03 * M('rate'); this.free1 = this.has('foxy', 0) ? 1 : 0; this.bag = 0; this.trampN = 0;
    this.next = this.makeWave(1); this.after2 = null; this.ended = 0;
  }
  emit(k, d) { if (!this.quiet) { d.k = k; this.ev.push(d); } }
  after(t, f) { this.timers.push({ t: this.t + t, f }); }
  // is this hero in the deck and did the bakery teach it lesson i
  has(id, i) { return this.deck.includes(id) && !!(this.bake[id] && this.bake[id][i]); }
  get endless() { return !this.last; }
  makeWave(w) { return this.last && w > this.last ? null : this.waves(w, this); }

  // ---- money and lives --------------------------------------------------------
  earn(v, x, z, big) { v = Math.round(v); if (v <= 0) return; this.gold += v; this.stats.gold += v; if (x !== undefined) this.emit('gold', { v, x, z, big }); }
  heal(n, over) { const b = this.lives; if (over) this.maxLives += n; this.lives = Math.min(this.maxLives, this.lives + n); if (this.lives > b) this.emit('heal', { n: this.lives - b }); }
  bite(n, m) {
    if (this.lives <= 0) return; if (!this.stats.bites && this.has('turtle', 2) && this.heroes.some((h) => h.id === 'turtle')) { this.stats.bites = 1e-6; this.emit('undo', {}); return; }
    if (this.mods.crust > 0) { this.mods.crust--; this.emit('crust', { left: this.mods.crust }); return; }
    n = Math.max(1, Math.round(n)); this.lives -= n; this.waveBites += n; this.stats.bites += n; this.combo = 0; this.emit('bite', { n, m }); if (this.mods.insure) this.earn(n * this.mods.insure, this.board.end[0], this.board.end[1], 1);
    if (this.mods.revenge) for (const q of this.mobs) if (!q.dead) this.hurt(q, this.power() * 2.2 * this.mods.revenge, 'magic', null, { area: 1 });
    if (this.lives <= 0) { if (this.mods.revive > 0) { this.mods.revive--; this.lives = 5; for (const q of this.mobs) if (!q.boss) this.warp(q, Math.max(0, q.d - 6)); this.emit('revive', {}); } else { this.lives = 0; this.phase = 'over'; this.won = false; this.emit('over', { won: false }); } }
  }
  count(id) { let n = 0; for (const h of this.heroes) if (h.id === id) n++; return n; }
  price(id) {
    const H = HEROES[id], n = this.count(id); if (this.mods.freeHero > 0 || (n === 0 && this.free1 && id === 'foxy')) return 0;
    let p = H.cost * Math.pow(1.28 + (this.mods.crowd || 0), Math.max(0, n - (id === 'pengwiz' && this.has('pengwiz', 3) ? 1 : 0))) * this.mods.cost * (1 - this.saleOf()); if (id === 'draky' && n === 0 && this.has('draky', 3)) p *= 0.8; return Math.round(p / 5) * 5;
  }
  saleOf() { let s = 0; for (const h of this.heroes) if (h.kit.sale) s = Math.max(s, h.kit.sale); return s; }
  priceAt(id, c, r) { let p = this.price(id); if (p && this.heroes.some((h) => h.id === 'panda' && this.has('panda', 1) && Math.hypot(h.c - c, h.r - r) < 1.8)) p = Math.round((p * 0.9) / 5) * 5; return p; }
  upPrice(h, side) {
    const p = h.path + side; if (p.length > 3) return Infinity; let v = stepCost(h.id, h.path) * this.mods.up; if (this.free > 0) return 0; if (h.id === 'zap' && h.half) v *= 0.5; if (h.id === 'falafel' && this.has('falafel', 3) && (this.falUps || 0) % 10 === 9) return 0; if (p.length === 1 && this.mods.firstStep) v *= 1 - this.mods.firstStep; return Math.round(v / 5) * 5;
  }
  sellPrice(h) { if (h.kit.moon) return Math.round(h.moon || 0) + Math.round(h.spent * 0.6); const k = this.has('hamster', 3) && this.count('hamster') ? 0.9 : 0.65 + 0.06 * this.M('sell') + this.mods.sell; return Math.round(h.spent * Math.min(1, this.has('meownja', 3) && !this.sold1 ? 1 : k)); }

  // ---- heroes -----------------------------------------------------------------
  heroAt(c, r) { return this.heroes.find((h) => h.c === c && h.r === r); }
  canPlace(c, r) { return this.board.free(c, r) && !this.heroAt(c, r); }
  mkHero(id, path, c, r) {
    const h = { uid: ++this.uid, id, path, c, r, x: tx(c), z: tz(r), kit: kitOf(id, path), hill: this.board.type(c, r) === HILL, spent: 0, mode: null, yaw: Math.PI / 2, cd: 0.4, n: 0, T: {}, S: {}, stun: 0, stunK: '', sleep: 0, ice: 0, web: 0, lock: 0, jam: 0, guard: 0, itch: 0, away: 0, mul: 1, dyn: 1, kills: 0, dealt: 0, born: this.wave, beams: [], hot: 0, haste: 0, hasteT: 0, last: null, b: null, nb: [] };
    h.mode = h.kit.mode0; h.b = this.blank(); return h;
  }
  blank() { return { rate: 1, dmg: 1, range: 1, echo5: 0, guard: 0, tune: 0, magic: 0, pure: 0, shock: 0, late: 0, crit: 0, duo: null }; }
  place(id, c, r) {
    const p = this.priceAt(id, c, r); if (this.phase === 'over' || !this.canPlace(c, r) || p > this.gold || !HEROES[id]) return null;
    this.gold -= p; if (this.mods.freeHero > 0) this.mods.freeHero--; else if (id === 'foxy') this.free1 = 0; const h = this.mkHero(id, '', c, r); h.spent = p; h.real = p || HEROES[id].cost; this.heroes.push(h); this.stats.used[id] = 1; this.lastPlaced = h; setupHero(this, h); this.recalc(); this.emit('place', { h }); return h;
  }
  upgrade(h, side) {
    const p = this.upPrice(h, side); if (h.path.length >= 3 || p > this.gold || !this.heroes.includes(h) || this.phase === 'over') return false;
    if (this.free > 0) this.free--; this.gold -= p; h.spent += p; h.half = 0; if (h.id === 'falafel') this.falUps = (this.falUps || 0) + 1; const was = h.path; h.path += side; h.kit = kitOf(h.id, h.path); if (h.mode === null || h.mode === kitOf(h.id, was).mode0) h.mode = h.kit.mode || h.mode; h.beams.length = 0; h.T = {}; dropHero(this, h, true); setupHero(this, h); this.stats.nodes[h.id + h.path] = 1; if (h.path.length === 3) this.stats.ults++;
    if (this.mods.upBoom) { this.emit('fireworks', { h, r: 2.4 }); this.boom(h.x, h.z, 2.4, this.power() * (5 + 4 * h.path.length) * this.mods.upBoom, 'fire', h, { stun: 0.8 }); }
    if (h.id === 'draky' && this.has('draky', 2)) for (const m of this.mobs) if (Math.hypot(m.x - h.x, m.z - h.z) < 3.2) this.burn(m, h.kit.dmg * 2, 3, h);
    this.recalc(); this.emit('upgrade', { h, side }); return true;
  }
  sell(h) { const i = this.heroes.indexOf(h); if (i < 0) return 0; const v = this.sellPrice(h); if (this.has('meownja', 3)) this.sold1 = 1; dropHero(this, h); this.heroes.splice(i, 1); for (const m of this.mobs) if (m.S.on === h) m.S.on = null; this.gold += v; if (this.mods.sellBoom) { this.emit('boom', { x: h.x, z: h.z, r: 2, style: 'nuke' }); this.boom(h.x, h.z, 2, h.spent * 1.6 * this.mods.sellBoom, 'smash', h, { stun: 1 }); } this.recalc(); this.emit('sell', { h, v }); return v; }
  move(h, c, r) { if (!this.canPlace(c, r)) return false; const free = this.has('hamster', 1) && this.count('hamster'); const fee = free ? 0 : this.moveFee(h); if (this.phase === 'wave' || fee > this.gold) return false; this.gold -= fee; dropHero(this, h, true); h.c = c; h.r = r; h.x = tx(c); h.z = tz(r); h.hill = this.board.type(c, r) === HILL; setupHero(this, h); this.recalc(); this.emit('move', { h }); return true; }
  moveFee(h) { return this.has('hamster', 1) && this.count('hamster') ? 0 : Math.round((HEROES[h.id].cost * 0.2) / 5) * 5; }
  near8(a, b, r = 1.75) { return Math.hypot(a.x - b.x, a.z - b.z) <= r; }

  // who strengthens whom. Same kind of helper counts once, different helpers add up
  recalc() {
    const all = [...this.heroes, ...this.clones], had = this.duos; this.duos = new Set();
    for (const h of all) { h.b = this.blank(); h.nb = this.heroes.filter((o) => o !== h && this.near8(o, h)); }
    for (const h of all) {
      const best = {};
      for (const s of this.heroes) { const a = s.kit.aura; if (!a || s === h || s.off) continue; if (Math.hypot(s.x - h.x, s.z - h.z) > a.r + 0.05) continue; const o = (best[s.id] = best[s.id] || {}); for (const f in a) if (f !== 'r' && f !== 'k') o[f] = Math.max(o[f] || 0, a[f] * (a.k && (f === 'rate' || f === 'dmg') ? a.k : 1)); }
      for (const id in best) for (const f in best[id]) h.b[f] = (h.b[f] || 0) + best[id][f];
      if (h.nb.some((o) => o.id === 'pengwiz') && this.has('pengwiz', 2)) h.b.vsIce = 0.15; if (h.nb.some((o) => o.id === 'draky') && this.has('draky', 0)) h.b.warm = 1;
      if (h.id === 'foxy' && this.has('foxy', 1) && !h.nb.length) h.b.range += 0.3; if (h.id === 'meownja' && this.has('meownja', 1) && h.nb.some((o) => o.id === 'tako')) h.b.rate += 0.25; if (h.id === 'robo' && this.has('robo', 3) && h.nb.some((o) => o.id === 'pengwiz')) h.b.range += 0.25; if (h.id === 'uni' && this.has('uni', 0) && this.count('uni') === 1) h.b.dmg += 0.25; if (h.id === 'chompy' && this.has('chompy', 2) && h.nb.some((o) => o.id === 'tako')) h.b.rate += 1; if (h.id === 'tako' && this.has('tako', 2) && this.world === 2) h.b.dmg += 0.2; if (h.id === 'bunny' && this.has('bunny', 3) && this.world === 3) h.b.dmg += 0.2;
      if (this.mods.lonely && !h.nb.length) h.b.dmg += this.mods.lonely; if (this.mods.crowded && h.nb.length >= 3) h.b.rate += this.mods.crowded; if (this.mods.hills && h.hill) h.b.dmg += this.mods.hills; if (this.mods.variety) h.b.dmg += this.mods.variety * new Set(this.heroes.map((o) => o.id)).size; if (this.mods.cheap && HEROES[h.id].cost <= 150) h.b.dmg += this.mods.cheap; if (this.mods.ult && h.path.length === 3) h.b.dmg += this.mods.ult; if (this.mods.solo && this.count(h.id) === 1) h.b.dmg += this.mods.solo; if (this.mods.home && Math.hypot(h.x - this.board.end[0], h.z - this.board.end[1]) < 3.2) h.b.dmg += this.mods.home; if (this.mast[h.id]) h.b.dmg += this.mast[h.id];
      for (const d of DUOS) if (d.a === h.id || d.b === h.id) { const o = h.nb.find((q) => q.id === (d.a === h.id ? d.b : d.a)); if (o) { h.b['d_' + d.id] = 1; if (this.heroes.includes(h)) this.duos.add(d.id); } }
      if (h.b.d_mezze && h.id === 'granny') h.b.rate += 0.3; if (h.b.d_garden && h.id === 'chompy') h.b.rate += 0.35; if (h.b.d_cats && h.id === 'meownja') h.b.crit += 0.15; if (this.mods.duo && Object.keys(h.b).some((f) => f.startsWith('d_'))) h.b.dmg += this.mods.duo;
    }
    for (const id of this.duos) if (!had.has(id)) { this.stats.duos[id] = 1; const d = DUOS.find((q) => q.id === id), p = this.heroes.filter((h) => h.b['d_' + id]); if (p.length > 1) this.emit('duo', { id, a: p.find((h) => h.id === d.a), b: p.find((h) => h.id === d.b) }); }
    // one power cable, one duet
    for (const h of this.heroes) { if (h.kit.cable) { let b = null; for (const o of h.nb) if (!o.kit.aura?.rate && o.id !== 'hamster' && (!b || o.spent > b.spent)) b = o; h.S.cable = b; if (b) { b.b.rate += h.kit.cable; b.b.breaks = h.kit.breaks || 0; } } if (h.kit.duet) { const two = this.heroes.filter((o) => o !== h && Math.hypot(o.x - h.x, o.z - h.z) <= h.kit.aura.r + 0.05 && o.id !== 'panda').sort((a, b) => b.spent - a.spent).slice(0, 2); h.S.duet = two; for (const o of two) o.b.dmg += h.kit.duet; } }
    if (!this.inHolo) { this.inHolo = 1; const n = this.clones.length; holo(this); if (this.clones.length !== n) this.recalc(); this.inHolo = 0; }
  }

  // ---- control on heroes ---------------------------------------------------------
  // kind: stun, sleep (tap wakes), ice (taps crack it), lock (until its owner dies), jam (tap closes)
  disable(h, kind, t, from) {
    if (h.guard > 0 || h.b.guard || h.kit.nostun || (h.id === 'boom' && this.has('boom', 3)) || (kind === 'ice' && h.b.warm) || this.mods.calm) { this.emit('guarded', { h }); return false; }
    if (h.id === 'robo' && this.has('robo', 1)) t *= 0.5; t *= 1 - 0.1 * this.M('calm'); if (kind === 'ice') { h.ice = Math.max(h.ice, t); h.iceN = 3; } else if (kind === 'lock') { h.lock = from; h.lockT = t; } else h[kind] = Math.max(h[kind], t); h.stunK = kind; h.guard = t + 2.6; h.beams.length = 0; this.emit('disable', { h, kind, t }); if (this.mods.mirror) { const q = from && !from.dead ? from : null; if (q) this.hard(q, 'stun', 2); else this.near(h.x, h.z, 2.3, (m) => this.hard(m, 'stun', 1.6)); }
    if (h.id === 'zap' && this.has('zap', 2)) this.near(h.x, h.z, 1.9, (m) => this.hurt(m, h.kit.dmg * 2, 'shock', h, { area: 1 }), 1, 1); return true;
  }
  free_(h) { return !(h.stun > 0 || h.sleep > 0 || h.ice > 0 || h.lock || h.jam > 0 || h.away > 0); }
  // a finger on a hero in trouble. true when it helped
  poke(h) { if (h.sleep > 0) { h.sleep = 0; this.emit('wake', { h }); return true; } if (h.jam > 0) { h.jam = 0; this.emit('unjam', { h }); return true; } if (h.ice > 0) { h.iceN--; this.emit('crack', { h, left: h.iceN }); if (h.iceN <= 0) { h.ice = 0; this.emit('wake', { h }); } return true; } return false; }
  // a finger on a mob: some of them ask for it
  tapMob(m) { if ((m.hide || m.veil > 0) && m.rev <= 0) { m.rev = 3; this.emit('reveal', { m }); return true; } const f = TRICK[m.def.g]?.tap; return f ? f(this, m) : false; }

  // ---- waves ---------------------------------------------------------------------
  startWave(early) {
    if (this.phase !== 'build' || !this.next) return false; const left = this.wait; this.wave++; this.phase = 'wave'; this.wv = this.next; this.waveT = 0; this.waveBites = 0; this.queue = []; this.trampN = 0; if (early && left > 0 && this.wave > 1) { this.earn(left * EARLY * (1 + this.wave * 0.04) * this.mods.early, this.board.end[0], this.board.end[1]); if (this.mods.early > 1) this.after(0.01, () => { for (const h of this.heroes) { h.haste = 0.3; h.hasteT = 10; } }); }
    for (const g of this.wv.groups) { const n = g.boss || g.giga ? g.n : Math.round(g.n * (1 + this.mods.party)); for (let i = 0; i < n; i++) this.queue.push({ t: g.delay + (i * g.gap * g.n) / n, g, i }); } this.queue.sort((a, b) => a.t - b.t);
    if (this.board.def.open && this.wv.open > this.paths.length) { while (this.paths.length < Math.min(this.wv.open, this.board.paths.length)) { this.paths.push(this.board.paths[this.paths.length]); this.emit('road', { i: this.paths.length - 1 }); } }
    this.next = this.makeWave(this.wave + 1); this.emit('wave', { w: this.wave, wv: this.wv });
    for (const h of this.heroes) { h.S.first = 1; if (h.id === 'robo' && this.has('robo', 0)) h.S.pre = 1; if (h.id === 'viking') h.S.v1 = 1; if (h.id === 'meownja') h.S.m1 = 1; if (h.id === 'panda' && this.has('panda', 0)) h.S.sc = 10; }
    if (this.has('pengwiz', 0) && this.count('pengwiz')) this.after(1, () => { for (const m of this.mobs) this.slow(m, 0.5, 2); this.chillT = 2; }); if (this.mods.ducks) this.after(2.2, () => { for (let i = 0; i < this.mods.ducks; i++) this.cast('duck', 0, 0, 1); });
    if (this.mods.pigs) for (let i = 0; i < this.mods.pigs; i++) this.after(3 + i * 2, () => this.spawn('piggy', { hp: this.wv.groups[0].hp, bounty: 22 + this.wave * 3 })); if (this.mods.dawn) for (const h of this.heroes) { h.haste = this.mods.dawn; h.hasteT = 8; } if (this.mods.gum) for (let i = 0; i < this.mods.gum; i++) { const P = this.paths[i % this.paths.length], p = P.at(P.len * (0.15 + 0.7 * this.R()), BUF); this.zones.push({ uid: ++this.uid, type: 'net', look: 'gum', x: p[0], z: p[1], r: 0.42, t: 45, k: 0, root: 1.3, h: null }); }
    if (this.mods.wizard) this.after(5, () => { for (let i = 0; i < this.mods.wizard; i++) { const id = ['meteor', 'freeze', 'chicken', 'duck'][Math.floor(this.R() * 4)], q = this.crowd(0, 0, 99, 1.4, 1, 1); if (q) this.cast(id, q.x, q.z, 1); } });
    waveHelpers(this); return true;
  }
  spawnGroup(q) {
    const g = q.g, id = this.mods.chicken && !g.boss && this.R() < this.mods.chicken ? 'chicken' : g.type, pi = g.path !== undefined ? g.path % this.paths.length : 0; const m = this.spawn(id, { hp: g.hp, bounty: g.bounty, path: pi, elite: q.i < (g.elites || 0) ? g.affix : null, boss: g.boss, lead: q.i === 0 && g.type === 'wolf', cargo: g.cargo, giga: g.giga }); if (id === 'chicken') { this.stats.chick++; m.hp = m.max = 1; } return m;
  }
  spawn(id, o = {}) {
    const d = MOBS[id], P = o.P || (d.g === 'glide' ? this.airPath(o.path || 0) : d.g === 'skate' ? this.skatePath(o.path || 0) : this.paths[o.path || 0]), hp = d.hp * (o.hp || 1) * this.mods.mobHp * (o.giga ? 5.5 : 1);
    const m = { uid: ++this.uid, id, def: d, hp, max: hp, d: o.d || 0, P, pi: o.path || 0, o: o.o ?? (this.R() - 0.5) * (d.boss ? 0 : 0.42), x: 0, z: 0, y: 0, dx: 1, dz: 0, ry: 0, mad: 0, life: 0, spd: d.spd * (0.94 + this.R() * 0.12) * (o.giga ? 0.8 : 1), size: (d.size || 1) * this.mods.mobSize * (o.giga ? 1.55 : 1), r: d.r, fly: d.fly || 0, armor: d.armor, brk: 0, brkT: 0, bub: d.bub || 0, sh: 0, shM: 0, regen: 0, steady: d.steady || 0, ghost: d.ghost || 0, hide: d.hide || 0, rev: 0, veil: 0, slow: 0, slowT: 0, tslow: 0, tslowT: 0, chill: 0, frz: 0, stun: 0, root: 0, rootCd: 0, sleep: 0, dance: 0, lift: 0, love: 0, mate: null, fear: 0, fearCd: 0, conf: 0, charm: 0, charmH: null, burn: 0, burnT: 0, burnN: 0, burnH: null, pois: 0, poisT: 0, poisN: 0, poisH: null, wet: 0, mark: 0, markT: 0, vuln: 0, vulnT: 0, gnd: 0, mute: 0, laugh: 0, fat: 0, age: 0, ageT: 0, shrink: 0, sick: 0, kb: 0, dr: 0, held: 0, haste: 1, hits: 0, lastK: '', bounty: o.bounty || 0, bites: o.bites ?? (d.boss ? 10 : o.giga ? 5 : d.t.includes('big') ? 2 : 1), boss: d.boss ? 1 : 0, elite: null, giga: o.giga ? 1 : 0, lead: o.lead, cd: d.cd ? d.cd * (0.55 + this.R() * 0.5) : 0, S: {}, seen: 0, hist: [], dmgT: 0, dmg3: 0, age0: this.t, dead: false, link: null, twin: 0, chief: 0, cargo: o.cargo, orb: 0, dbl: 0, dblT: 0, off: 0 };
    if (o.elite) { m.elite = o.elite; AFFIX[o.elite].f(m); m.hp = m.max; m.bounty *= 2.2; } this.place_(m); this.mobs.push(m); TRICK[d.g]?.spawn?.(this, m, o); this.stats.seen[id] = 1; if (!o.from) { if (this.mods.low && m.fly > 0.3 && !m.boss) m.gnd = 1e9; if (this.mods.spoiled) this.poison(m, m.max * (m.boss ? 0.002 : 0.011) * this.mods.spoiled, 12, null); if (this.mods.cold) this.slow(m, 0.45, 4 * this.mods.cold); } else if (this.mods.low && m.fly > 0.3 && !m.boss) m.gnd = 1e9; this.emit('spawn', { m, from: o.from });
    if (m.boss && this.has('granny', 2) && this.count('granny')) { const h = this.heroes.find((q) => q.id === 'granny'); this.after(1.2, () => { if (!m.dead) { strike(this, h, m, 6, { crit: 1 }); this.emit('bigslip', { m }); } }); }
    if (this.wave === 1 && !this.abd && this.has('blorp', 1) && this.count('blorp')) { this.abd = 1; this.after(0.8, () => { if (!m.dead) { this.emit('abduct', { m }); this.kill(m, this.heroes.find((q) => q.id === 'blorp'), 'magic'); } }); } if (this.wave === 1 && this.has('bzzz', 0)) m.spd *= 0.8; return m;
  }
  airPath(i) { if (!this.air.has(i)) { const t = this.board.def.p[i], P = this.paths[i], p = P.at(P.len * 0.5, [0, 0, 0, 0, 0]); this.air.set(i, new Path([t[0], [p[0] + 7.5, p[1] + 4], t[t.length - 1]], 1.6)); } return this.air.get(i); }
  skatePath(i) { const k = 's' + i; if (!this.air.has(k)) this.air.set(k, new Path(this.board.def.p[i], 1.7)); return this.air.get(k); }
  place_(m) { const p = m.P.at(m.d, BUF); m.x = p[0] - p[3] * m.o; m.z = p[1] + p[2] * m.o; m.dx = p[2]; m.dz = p[3]; m.ry = p[4]; if (m.S.on && m.S.onT > this.t - 0.05) { m.x = m.S.on.x + 0.12; m.z = m.S.on.z + 0.16; } }
  warp(m, d) { if (m.mad >= 1 && d < m.d) return; if (m.boss && d < m.d - 2) d = m.d - 2; m.d = Math.max(0, d); this.place_(m); }
  left(m) { return m.P.len - m.d; }

  // ---- finding ---------------------------------------------------------------------
  sees(h, m) { return !(m.dug || m.off || m.lost) && !(m.hide && m.rev <= 0 && !m.gnd && !(h && (h.x - m.x) * (h.x - m.x) + (h.z - m.z) * (h.z - m.z) < 2.1)) && !(m.veil > 0 && m.rev <= 0) || (!m.dug && !m.off && !m.lost && h && (h.kit.sees || (h.id === 'granny' && this.has('granny', 0)))); }
  can(h, m, air, ground) { if (m.dead || m.charm > 0) return false; const up = m.fly > 0.3 && m.gnd <= 0; return (up ? air : ground) && this.sees(h, m); }
  near(x, z, r, f, air = 1, ground = 1) { const M = this.mobs; for (let i = 0; i < M.length; i++) { const m = M[i]; if (m.dead || m.off || m.lost) continue; const up = m.fly > 0.3 && m.gnd <= 0; if (up ? !air : !ground) continue; const dx = m.x - x, dz = m.z - z, q = r + m.r * m.size * 0.5; if (dx * dx + dz * dz <= q * q) f(m); } }
  // targets of a hero. mode: first, strong, last, close
  pick(h, range, n = 1, o = {}) {
    const k = h.kit, air = o.air ?? k.air, ground = o.ground ?? k.ground, mode = o.mode || h.mode, x = o.x ?? h.x, z = o.z ?? h.z, out = o.out || []; out.length = 0; let best = null, bs = -1e9;
    const M = this.mobs; for (let i = 0; i < M.length; i++) {
      const m = M[i]; if (m.dead || m.charm > 0 || m.d < 0.12 || (o.skip && o.skip(m))) continue; const up = m.fly > 0.3 && m.gnd <= 0; if (up ? !air : !ground) continue; if (!this.sees(h, m)) continue;
      const dx = m.x - x, dz = m.z - z, q = range + m.r * m.size * 0.5, d2 = dx * dx + dz * dz; if (d2 > q * q) continue;
      let s = mode === 'strong' ? m.hp + (m.boss ? 1e6 : 0) : mode === 'last' ? this.left(m) : mode === 'close' ? -d2 : -this.left(m); if (m.def.g === 'taunt' && !m.mute && d2 < 7.3 && !o.raw) s += 1e7; if (m.id === 'chicken' || m.id === 'frog') s -= 1e5; if (m.id === 'piggy') s += mode === 'strong' ? 0 : 5;
      if (n === 1) { if (s > bs) { bs = s; best = m; } } else { m._s = s; out.push(m); }
    }
    if (n === 1) { if (best) out.push(best); return out; } out.sort((a, b) => b._s - a._s); if (out.length > n) out.length = n; return out;
  }
  // the mob with the most company around it
  crowd(x, z, range, r, air = 0, ground = 1) { let best = null, bn = 0; const L = []; this.near(x, z, range, (m) => L.push(m), air, ground); for (const m of L) { let n = m.boss ? 3 : 1; for (const q of L) if (q !== m && (q.x - m.x) ** 2 + (q.z - m.z) ** 2 < r * r) n++; if (n > bn && m.d > 0.3) { bn = n; best = m; } } return best; }
  // the closest point of an open road: { P, pi, d, x, z }
  road(x, z, r = 99) { let b = null, bd = r; for (let i = 0; i < this.paths.length; i++) { const P = this.paths[i], d = P.project(x, z), p = P.at(d, BUF), q = Math.hypot(p[0] - x, p[1] - z); if (q < bd - 1e-6) { bd = q; b = { P, pi: i, d, x: p[0], z: p[1], dx: p[2], dz: p[3], dist: q }; } } return b; }
  power() { return 26 * Math.pow(1.13, Math.min(this.wave, 40)); }

  // ---- damage ------------------------------------------------------------------------
  resOf(m, kind) {
    if (kind === 'true') return 1; let r = m.def.res[kind] ?? 1; if (r < 1 && this.mods.lab) r += (1 - r) * this.mods.lab; else if (r > 1 && this.mods.weak) r *= 1 + this.mods.weak; if (m.stone && kind !== 'smash') r *= 0.55; if (m.ghost && m.gnd <= 0) { if (kind === 'sharp' || kind === 'smash') r *= 0.05; else if (kind !== 'magic') r *= 0.35; } if (m.S.resK === kind) r *= m.S.resV ?? 0.05; const a = this.adapt[kind]; if (a) r *= 1 - a; if (m.lab) r = Math.max(r, 1); return r;
  }
  bestKind(m) { let b = 'magic', v = 0; for (const k of KIND_IDS) { const q = this.resOf(m, k) * (1 - this.armorOf(m) * ARMOR[k]); if (q > v + 1e-6) { v = q; b = k; } } return b; }
  armorOf(m) { return m.armor > 0 ? m.armor * (1 - Math.min(1, m.brk)) * (1 - this.mods.open) : 0; }
  // o: dot, area, crit, sure (ignores armour), extra (a second helping, no reactions), src {x,z}
  hurt(m, dmg, kind, h, o = {}) {
    if (m.dead || !(dmg > 0)) return 0; if (m.dug && !(kind === 'smash' && o.area)) return 0; const T = TRICK[m.def.g], live = m.mute <= 0;
    if (m.charm > 0 && !o.ally) return 0; if (live && !o.dot && T?.hit) { const q = T.hit(this, m, dmg, kind, h, o); if (q === 0) return 0; if (q !== undefined) dmg = q; }
    if (!o.dot && !o.extra) { m.hits++; if (this.mods.hex13 && m.hits % 13 === 0) dmg += m.max * (m.boss ? 0.015 : 0.13); }
    if (m.bub > 0 && !o.dot && kind !== 'true') { m.bub -= kind === 'shock' ? 2 : 1; this.emit('bubble', { m, left: Math.max(0, m.bub) }); if (m.bub <= 0) { m.bub = 0; T?.bare?.(this, m); } return 0; } if (m.bub > 0 && o.dot && kind !== 'true') dmg *= 0.25;
    let res = this.resOf(m, kind); if (m.ghost && kind === 'ice' && h?.b?.d_icecream && m.gnd <= 0) res /= 0.35; let v = dmg * res; if (!o.sure) v *= 1 - this.armorOf(m) * ARMOR[kind];
    v *= (1 + (m.markT > 0 ? m.mark : 0)) * (1 + (m.vulnT > 0 ? m.vuln : 0)) * (m.dblT > 0 ? 1 + m.dbl : 1); if (h?.b?.vsIce && (m.frz > 0 || m.slowT > 0)) v *= 1.15; if (this.mods.finisher && m.hp < m.max * 0.35) v *= 1 + this.mods.finisher; if (this.mods.opener && m.hp > m.max * 0.9) v *= 1 + this.mods.opener; if (m.boss && this.mods.boss) v *= 1 + this.mods.boss; if (this.mods.stunX && (m.stun > 0 || m.frz > 0 || m.root > 0 || m.sleep > 0)) v *= 1 + this.mods.stunX;
    if (!o.extra && !o.dot) v = this.react(m, v, kind, h, o);
    if (o.crit) v *= typeof o.crit === 'number' && o.crit > 1 ? o.crit : 2; if (m.sh > 0) { const s = kind === 'shock' ? v * 3 : v; if (s < m.sh) { m.sh -= s; this.emit('shield', { m }); return 0; } v = kind === 'shock' ? (s - m.sh) / 3 : s - m.sh; m.sh = 0; this.emit('shbreak', { m }); T?.bare?.(this, m); }
    // a knight close by takes half
    if (!o.dot && !m.guardian && m.def.g !== 'protect') { const k = this.knights && this.knights.find((q) => !q.dead && q.mute <= 0 && q !== m && (q.x - m.x) ** 2 + (q.z - m.z) ** 2 < 1); if (k) { this.emit('protect', { a: k, b: m }); m.guardian = 1; this.hurt(k, v * 0.5, kind, h, { extra: 1, area: 1 }); m.guardian = 0; v *= 0.5; } }
    if (m.dead) return 0; if (m.sleep > 0 && !o.dot) m.sleep = 0; v = Math.min(v, m.hp + 0.001); m.hp -= v; m.dmg3 += v; m.lastK = kind; m.hurtT = this.t; if (h) { h.dealt += v; m.lastH = h; } this.stats.dmg[kind] = (this.stats.dmg[kind] || 0) + v; this.byKind[kind] = (this.byKind[kind] || 0) + v;
    if (m.bomb) m.bomb.sum += v; if (m.doll && !o.copy) { for (const q of m.doll.list) if (q !== m && !q.dead) this.hurt(q, v * m.doll.x, 'true', m.doll.h, { copy: 1, extra: 1, area: 1 }); }
    if (!this.quiet) this.emit('hit', { m, v, kind, res, dot: o.dot, crit: o.crit, area: o.area, h }); if (T?.hurt && live) T.hurt(this, m, v, kind, h, o); if (m.hp <= 0.01) this.kill(m, h, kind, o); return v;
  }
  // two things meeting on one mob
  react(m, v, kind, h, o) {
    const p = this.mods.react * (h && h.id === 'ribbit' && this.has('ribbit', 3) ? 1.5 : 1);
    if (kind === 'shock' && m.wet > 0) { this.note(m, 'zap'); v *= 1 + 0.8 * p; if (!o.arc) { let n = 2; const x = m.x, z = m.z; this.near(x, z, 1.5, (q) => { if (q !== m && q.wet > 0 && n-- > 0) this.hurt(q, v * 0.35, 'shock', h, { arc: 1, extra: 1, area: 1 }); }); } }
    else if (kind === 'smash' && m.frz > 0) { this.note(m, 'shatter'); v *= 1 + 1.2 * p; m.frz = 0; const x = m.x, z = m.z; this.near(x, z, 1.05, (q) => { if (q !== m) this.hurt(q, v * 0.3, 'ice', h, { extra: 1, area: 1 }); }); }
    else if (kind === 'fire' && (m.frz > 0 || m.slowT > 0) && m.chill > 0.3) { this.note(m, 'melt'); v *= 1 + 0.7 * p; m.frz = 0; m.chill = 0; m.wet = Math.max(m.wet, 2); }
    else if (kind === 'fire' && m.poisT > 0) { this.note(m, 'gas'); const b = m.pois * 1.6 * p; m.pois *= 0.6; if (!o.arc) this.near(m.x, m.z, 0.9, (q) => { if (q !== m) this.hurt(q, b, 'fire', h, { arc: 1, extra: 1, area: 1 }); }); v += b; }
    else if (kind === 'ice' && m.wet > 0 && !m.boss) { this.note(m, 'icy'); m.wet = 0; this.freeze(m, 1.3 * p, h); }
    else if (kind === 'smash' && m.amber > 0) { this.note(m, 'amber'); v *= 2; m.amber = 0; m.root = 0; }
    return v;
  }
  note(m, id) { if (m.noteT > this.t) return; m.noteT = this.t + 0.6; this.stats.react[id] = (this.stats.react[id] || 0) + 1; this.emit('react', { m, id }); }

  // ---- control on mobs --------------------------------------------------------------------
  // hard control wears off: every one makes the next shorter, until the mob is simply used to it for a while
  tired(m) { return m.mad >= 1 ? 0 : Math.max(0, 1 - m.dr / 2.6) * (1 - m.mad); }
  hard(m, f, t) { if (m.dead) return 0; t *= this.tired(m) * (m.boss ? 0.32 : m.giga ? 0.6 : 1) * (m.steady >= 1 ? 0.45 : 1); if (t < 0.08) return 0; m[f] = Math.max(m[f], t); m.dr = Math.min(3, m.dr + 0.17 + t * 0.2); return t; }
  stun(m, t) { return this.hard(m, 'stun', t); }
  root(m, t) { return this.hard(m, 'root', t); }
  sleep(m, t) { return m.boss ? 0 : this.hard(m, 'sleep', t); }
  dance(m, t) { return this.hard(m, 'dance', t); }
  freeze(m, t, h) { if (m.def.g === 'magma') { TRICK.magma.ice(this, m, t); return 0; } if (m.steady >= 1) { this.slow(m, 0.3, 1); return 0; } const q = this.hard(m, 'frz', t * this.mods.chill * (m.def.res.ice < 0.6 ? 0.5 : 1)); if (q) this.emit('freeze', { m }); return q; }
  slow(m, a, t, h) { if (m.steady >= 1 || m.dead) return; a *= (m.boss ? 0.45 : 1) * (m.def.res.ice < 0.6 ? 0.6 : 1) * Math.min(1.4, this.mods.chill); a = Math.min(0.72, a); if (a >= m.slow || m.slowT <= 0) m.slow = a; m.slowT = Math.max(m.slowT, t); m.chill = Math.min(1, m.chill + a * 0.5); if (m.def.g === 'accel') m.S.v = (m.S.v || 1) * 0.7; }
  burn(m, dps, t, h) { if (m.dead || this.resOf(m, 'fire') <= 0) return; if (m.wet > 0) { dps *= 0.5; m.wet = Math.max(0, m.wet - 1); } if (dps >= m.burn || m.burnT <= 0) { m.burn = dps; m.burnH = h; } m.burnT = Math.max(m.burnT, t); }
  poison(m, dps, t, h) { if (m.dead || this.resOf(m, 'poison') <= 0) return; if (dps >= m.pois || m.poisT <= 0) { m.pois = dps; m.poisH = h; } m.poisT = Math.max(m.poisT, t); }
  push(m, d) { if (m.dead || m.steady >= 1 || m.love > 0) return; d *= (m.boss ? 0.14 : m.giga ? 0.5 : 1) * (1 - m.steady) * this.tired(m); if (d < 0.02) return; m.kb -= d; m.dr = Math.min(3, m.dr + d * 0.3); }
  scare(m, t) { if (m.dead || m.steady >= 1 || m.fearCd > 0) return; t *= (m.boss ? 0.2 : 1) * this.tired(m); if (t < 0.15) return; m.fear = Math.max(m.fear, t); m.fearCd = t + 3; m.dr = Math.min(3, m.dr + 0.3); }
  tslow(m, a, t) { a *= m.boss ? 0.6 : 1; if (a >= m.tslow || m.tslowT <= 0) m.tslow = a; m.tslowT = Math.max(m.tslowT, t); }
  wet(m, t) { m.wet = Math.max(m.wet, t); if (m.burnT > 0) m.burnT *= 0.6; if (this.has('tako', 1)) this.slow(m, 0.1, t); }
  mute(m, t) { if (m.boss) t *= 0.35; m.mute = Math.max(m.mute, t); }
  charm(m, t, h) { if (m.boss || m.dead || m.steady >= 1 || m.giga) return false; if (this.tired(m) < 0.25) return false; m.charm = Math.max(m.charm, t); m.charmH = h; m.charmD = h ? h.kit.dmg * h.b.dmg * this.mods.dmg * this.mods.abil * 2.6 : this.power() * 2; m.dr = Math.min(3, m.dr + 1.2); this.emit('charm', { m }); return true; }
  poly(m, id, t) { if (m.boss || m.dead || m.poly || m.giga) return false; m.poly = { id: m.id, def: m.def, t, spd: m.spd, armor: m.armor, fly: m.fly, bub: m.bub, sh: m.sh }; m.id = id; m.def = MOBS[id]; m.spd = MOBS[id].spd; m.armor = 0; m.fly = 0; m.bub = 0; m.sh = 0; m.dug = 0; this.stats.chick += id === 'chicken' ? 1 : 0; this.emit('poly', { m, id }); return true; }
  boom(x, z, r, dmg, kind, h, o = {}) { let n = 0; this.near(x, z, r, (m) => { const d = Math.hypot(m.x - x, m.z - z); n++; this.hurt(m, dmg * (1 - 0.35 * clamp(d / r, 0, 1)), kind, h, { area: 1, src: { x, z }, ...o }); if (o.stun) this.stun(m, o.stun); if (o.push) this.push(m, o.push); if (o.fx && h) effects(this, h, m, o.fx, dmg); }, o.air ?? 1, 1); return n; }

  // ---- death ----------------------------------------------------------------------------
  kill(m, h, kind, o = {}) {
    if (m.dead) return; const T = TRICK[m.def.g]; if (m.mute <= 0 && !o.clean && T?.save && T.save(this, m, h, kind, o)) return;
    // old enough to be a fossil: stands on the road as a stone statue for a while
    if (m.fos && !m.boss && !o.clean && this.R() < (m.fos.kit.fossil || 0)) { spawnUnit(this, { t: 'block', look: 'fossil', mob: m.id, h: m.fos, x: m.x, z: m.z, P: m.P, d: m.d, hp: 9 * this.mods.wall, cap: 5, r: 0.32, life: 14 }); this.emit('fossil', { m }); }
    m.dead = true; m.hp = 0; this.stats.kills++; if (h) { h.kills++; if (h.owner) h.owner.kills++; } this.combo++; this.comboT = 3.2; if (this.combo > this.maxCombo) this.maxCombo = this.combo; if (m.boss) { this.stats.bosses.push(m.id); this.bossDead(m); } if (m.elite) { this.stats.elites++; this.stats.crumbs += 1; }
    let gold = m.bounty * this.mods.gold * (m.fat ? 1.6 : 1); if (m.S.stolen) gold += m.S.stolen * 2; if (m.id === 'piggy') { this.stats.pigs++; } this.goldBank = (this.goldBank || 0) + gold; const v = Math.floor(this.goldBank); this.goldBank -= v; if (v > 0) this.earn(v, m.x, m.z, m.boss || m.elite);
    this.emit('die', { m, h, kind, clean: o.clean }); if (!o.clean) this.lastDead = { id: m.poly ? m.poly.id : m.id, max: m.max, d: m.d, P: m.P, pi: m.pi, t: this.t }; if (m.mute <= 0 && !o.clean && T?.die) T.die(this, m, h, kind, o); if (m.twin && !o.clean) for (let i = 0; i < 2; i++) { const q = this.spawn(m.id, { P: m.P, path: m.pi, d: Math.max(0, m.d - 0.25 * i), bounty: 0, from: m }); q.hp = q.max = m.max * 0.3; q.size *= 0.75; }
    if (m.sick > 0) this.near(m.x, m.z, 1.25, (q) => { if (q !== m) { q.sick = 4; q.poisN = Math.max(q.poisN, Math.ceil(m.poisN / 2)); this.poison(q, Math.max(m.pois * 0.75, 1), 4, m.poisH); } });
    if (m.link && !m.link.dead && m.link.link === m) { const q = m.link; q.link = null; this.emit('widow', { a: m, b: q }); this.hurt(q, q.boss ? q.max * 0.12 : q.max * 2, 'true', m.linkH || h, { extra: 1 }); }
    { const N = this.mods; if (N.gift && (m.elite || m.giga)) { const q = this.R(); this.emit('gift', { m, what: q < 0.6 ? 'gold' : q < 0.88 ? 'heart' : 'free' }); if (q < 0.6) this.earn((30 + this.wave * 5) * N.gift, m.x, m.z, 1); else if (q < 0.88) this.heal(2 * N.gift); else this.free++; } if (N.prize && this.stats.kills % 80 === 0) { this.free++; this.emit('free', { h: null }); }
      if (N.contagion && (m.burnT > 0 || m.poisT > 0) && !o.clean) { let n = N.contagion; const b = m.burnT > 0 ? m.burn : 0, p = m.poisT > 0 ? m.pois : 0; this.near(m.x, m.z, 1.5, (q) => { if (q !== m && n > 0 && (q.burnT <= 0 || q.poisT <= 0)) { n--; if (b) this.burn(q, b, 3, m.burnH); if (p) this.poison(q, p, 3.5, m.poisH); this.emit('jumpfire', { a: m, b: q }); } }); }
      if (this.mods.domino && !o.arc) this.after(0.05, () => { this.emit('puff', { x: m.x, z: m.z, r: 1 }); this.near(m.x, m.z, 1.05, (q) => this.hurt(q, m.max * this.mods.domino, 'fire', h, { arc: 1, area: 1, extra: 1 })); }); if (this.mods.meteors && this.stats.kills % 14 === 0) { const q = this.crowd(0, 0, 99, 1.4, 1, 1); if (q) this.cast('meteor', q.x, q.z, 1); } if (this.mods.vampire && this.stats.kills % this.mods.vampire === 0) this.heal(1); if (this.mods.killHaste && h && !h.v) { h.haste = 0.35; h.hasteT = 1.5; } }
    if (this.combo > 0 && this.combo % 25 === 0) { const c = Math.round((8 + this.wave * 1.5) * (this.mods.combo || 1)); this.earn(c, m.x, m.z, 1); this.emit('combo', { n: this.combo, v: c }); } HEROKILL(this, m, h, kind, o);
  }
  bossDead(m) { this.emit('bossdie', { m }); if (this.has('viking', 0)) for (const h of this.heroes) if (h.id === 'viking') h.S.feast = (h.S.feast || 0) + 0.1; }

  // ---- spells ---------------------------------------------------------------------------------
  cast(id, x, z, free) {
    if (!free) { if (!(this.spellCd[id] <= 0) || this.phase === 'over') return false; this.spellCd[id] = SPELLS[id].cd * this.mods.spell * (this.has('turtle', 3) && this.count('turtle') ? 0.9 : 1); this.stats.casts++; if (this.mods.castHaste) for (const h of this.heroes) { h.haste = this.mods.castHaste; h.hasteT = 5; } }
    const P = this.power() * (1 + 0.1 * this.M('spellpow')) * (this.mods.spellPow || 1);
    if (id === 'meteor') { this.emit('meteor', { x, z, r: 1.45, t: 0.75 }); this.after(0.75, () => { this.boom(x, z, 1.45, P * 9, 'fire', null, { stun: 0.6 }); this.near(x, z, 1.45, (m) => this.burn(m, P * 0.9, 4, null)); this.emit('boom', { x, z, r: 1.6, style: 'meteor' }); }); }
    else if (id === 'freeze') { this.emit('deepfreeze', {}); for (const m of this.mobs) { if (m.dead) continue; if (m.boss || m.steady >= 1) this.tslow(m, 0.6, 3); else m.frz = Math.max(m.frz, 3 * this.mods.chill); } }
    else if (id === 'chicken') { this.emit('hex', { x, z, r: 1.5 }); let n = 12; this.near(x, z, 1.5, (m) => { if (n-- > 0) { if (m.boss || m.giga) this.hurt(m, m.max * 0.05, 'magic', null, { area: 1 }); else this.poly(m, 'chicken', 7); } }); }
    else if (id === 'duck') { if (free) { const q = this.crowd(0, 0, 99, 1.2, 0, 1); if (!q) return false; x = q.x; z = q.z; } this.emit('duck', { x, z, t: 0.7 }); this.after(0.7, () => { this.boom(x, z, 1.35, P * 5, 'smash', null, { stun: 0.5, push: 2.6 }); this.emit('boom', { x, z, r: 1.4, style: 'duck' }); }); }
    else if (id === 'decoy') { const q = this.road(x, z); if (!q) return false; spawnUnit(this, { t: 'block', look: 'decoy', x: q.x, z: q.z, hp: 22, cap: 99, r: 0.42, life: 7, eat: 1 }); this.emit('decoy', { x: q.x, z: q.z }); }
    this.emit('cast', { id, x, z, free }); return true;
  }

  // ---- cards -----------------------------------------------------------------------------------
  takeCard(id) {
    const c = CARD[id]; if (!c) return; this.cards.push(id); c.f(this.mods, this); this.emit('card', { id });
    while (this.bag > 0) { this.bag--; const q = drawCards(this, 1, 50 + this.cards.length)[0]; if (q && q !== 'mystery') { this.cards.push(q); CARD[q].f(this.mods, this); this.emit('card', { id: q, bag: 1 }); } } this.recalc();
  }

  // ---- one step ------------------------------------------------------------------------------------
  step() {
    if (this.phase === 'over') return; this.t += DT; this.tick++;
    if (this.phase === 'build') { if (this.wait > 0 && this.next) { this.wait -= DT; if (this.wait <= 0) { this.wait = 0; if (this.auto) this.startWave(); } } }
    if (this.phase === 'wave') { this.waveT += DT; while (this.queue.length && this.queue[0].t <= this.waveT) { const q = this.queue.shift(); try { this.spawnGroup(q); } catch (e) { oops('spawn ' + (q.type || q.id || ''), e); } } }
    for (const s in this.spellCd) if (this.spellCd[s] > 0) this.spellCd[s] -= DT; if (this.comboT > 0) { this.comboT -= DT; if (this.comboT <= 0) this.combo = 0; } if (this.stop > 0) this.stop -= DT; if (this.night > 0) this.night -= DT;
    if (this.timers.length) { let w = 0; const T = this.timers, n = T.length; for (let i = 0; i < n; i++) { const q = T[i]; if (q.t <= this.t) { try { q.f(); } catch (e) { oops('timer', e); } } else T[w++] = q; } for (let i = n; i < T.length; i++) T[w++] = T[i]; T.length = w; }
    this.knights = null; for (const m of this.mobs) if (m.def.g === 'protect') (this.knights = this.knights || []).push(m);
    for (let i = 0; i < this.heroes.length; i++) this.act1(this.heroes[i]); if (this.clones.length) { let w = 0; for (const c of this.clones) { c.life -= DT; if (c.life > 0 && (!c.owner || this.heroes.includes(c.owner))) { this.act1(c); this.clones[w++] = c; } else this.emit('unclone', { h: c }); } this.clones.length = w; }
    actShots(this, DT); actZones(this, DT); actUnits(this, DT); this.actMobs(); if (this.mods.lag) { this.lagT = (this.lagT || 0) + DT; if (this.lagT > 9 - Math.min(5, this.mods.lag * 2)) { this.lagT = 0; for (const m of this.mobs) this.hard(m, 'stun', 0.8); this.emit('lag', {}); } }
    if (this.mods.storm && this.mobs.length) { this.stormT = (this.stormT || 0) + DT; if (this.stormT > 4) { this.stormT = 0; for (let i = 0; i < this.mods.storm; i++) { let b = null; for (const m of this.mobs) if (!m.dead && !m.off && !m.dug && (!b || m.hp > b.hp)) b = m; if (b) { this.emit('bolt', { x: b.x, z: b.z, big: 1 }); this.hurt(b, this.power() * 6, 'shock', null, { area: 1 }); } } } }
    if (this.mods.bitey && this.mobs.length && this.tick % 45 === 0) { const [ex, ez] = this.board.end; let n = this.mods.bitey; this.near(ex, ez, 1.7, (m) => { if (n > 0) { n--; this.emit('cookiebite', { m }); this.hurt(m, this.power() * 3.2, 'sharp', null, { sure: 1 }); this.stun(m, 0.5); } }); }
    if (this.phase === 'wave' && !this.queue.length && !this.mobs.length && !this.hold) this.endWave();
  }
  act1(h) { try { actHero(this, h, DT); } catch (e) { oops(`hero ${h.id} ${h.path}`, e); } }
  endWave() {
    this.phase = 'build'; const w = (this.ended = this.wave); let bonus = Math.round((this.wv.purse || 0) * (1 + this.mods.waveGold)); if (this.mods.loan > 0) { this.mods.loan--; bonus = 0; } if (this.mods.salary) bonus += this.mods.salary * this.heroes.length; this.earn(bonus, this.board.end[0], this.board.end[1], 1); if (this.mods.interest) this.earn(Math.min(60 + w * 4, this.gold * this.mods.interest), this.board.end[0], this.board.end[1]); this.stats.best = w; if (this.waveBites === 0) { this.stats.clean = (this.stats.clean || 0) + 1; if (this.mods.clean) this.mods.dmg *= 1 + this.mods.clean; } for (const h of this.heroes) HEROKILL.wave(this, h); if (this.has('granny', 1) && this.count('granny')) this.earn(15, this.board.end[0], this.board.end[1]);
    if (this.mods.mend && w % 2 === 0) this.heal(this.mods.mend);
    if (this.endless && w >= 10 && w % 5 === 0) { let k = null, v = 0; for (const q in this.byKind) if (q !== 'true' && this.byKind[q] > v) { v = this.byKind[q]; k = q; } if (k) { this.adapt = { [k]: Math.min(0.65, 0.3 + w * 0.006) }; this.emit('adapt', { kind: k, v: this.adapt[k] }); } this.byKind = {}; }
    this.emit('waveend', { w, bonus, clean: this.waveBites === 0 }); if (this.last && w >= this.last) { this.phase = 'over'; this.won = true; this.emit('over', { won: true }); } else this.wait = this.restT ?? 22;
  }
  actMobs() {
    const M = this.mobs, halt = this.stop > 0; for (const m of M) { m.haste = 1; if (m.veil > 0) m.veil -= DT; } for (const m of M) if (!m.dead && m.mute <= 0) { try { TRICK[m.def.g]?.aura?.(this, m); } catch (e) { oops('trick ' + m.id, e); } if (m.chief) this.near(m.x, m.z, 1.5, (q) => { if (q !== m) q.haste = Math.max(q.haste, 1.25); }); }
    for (let i = 0; i < M.length; i++) if (!M[i].dead) try { this.actMob(M[i], halt); } catch (e) { M[i].dead = true; oops('mob ' + M[i].id, e); } // whoever breaks goes home, so the wave always ends
    let w = 0; for (let i = 0; i < M.length; i++) if (!M[i].dead) M[w++] = M[i]; M.length = w;
  }
  actMob(m, halt) {
    // nobody can be kept waiting forever: after a while a mob loses its temper, runs, and nothing holds it any more
    m.life += DT; if (m.mad < 1 && m.life > (m.boss ? 120 : 75)) { if (!m.mad) this.emit('mad', { m }); m.mad = Math.min(1, m.mad + DT / 12); }
    // time runs out on everything
    if (m.poly) { m.poly.t -= DT; if (m.poly.t <= 0) { const p = m.poly; m.id = p.id; m.def = p.def; m.spd = p.spd; m.armor = p.armor; m.fly = p.fly; m.poly = null; this.emit('unpoly', { m }); } }
    for (const f of HARD) if (m[f] > 0) { m[f] -= DT; if (m[f] <= 0) { m[f] = 0; if (f === 'lift') this.dropped(m); if (f === 'love') m.mate = null; } }
    if (m.slowT > 0) { m.slowT -= DT; if (m.slowT <= 0) m.slow = 0; } if (m.tslowT > 0) { m.tslowT -= DT; if (m.tslowT <= 0) m.tslow = 0; } if (m.chill > 0) m.chill = Math.max(0, m.chill - DT * 0.25); if (m.dr > 0) m.dr = Math.max(0, m.dr - DT * 0.11); if (m.fear > 0) m.fear -= DT; if (m.fearCd > 0) m.fearCd -= DT; if (m.conf > 0) m.conf -= DT; if (m.wet > 0) m.wet -= DT; if (m.markT > 0) m.markT -= DT; if (m.vulnT > 0) m.vulnT -= DT; if (m.dblT > 0) m.dblT -= DT; if (m.gnd > 0) m.gnd -= DT; if (m.mute > 0) m.mute -= DT; if (m.laugh > 0) m.laugh -= DT; if (m.rev > 0) m.rev -= DT; if (m.rootCd > 0) m.rootCd -= DT; if (m.brkT > 0) { m.brkT -= DT; if (m.brkT <= 0) m.brk = 0; } if (m.amber > 0) m.amber -= DT; if (m.sick > 0) m.sick -= DT; if (m.off > 0) { m.off -= DT; if (m.off <= 0) { m.off = 0; } else return; }
    if (m.charm > 0) { m.charm -= DT; if (m.charm <= 0) { m.charm = 0; if (m.copy) { m.dead = true; this.emit('puff', { x: m.x, z: m.z, r: 0.5 }); return; } this.emit('uncharm', { m }); } }
    if (m.burnT > 0) { m.burnT -= DT; m.bk = (m.bk || 0) + DT; if (m.bk >= 0.25) { this.hurt(m, m.burn * m.bk, 'fire', m.burnH, { dot: 1 }); m.bk = 0; } if (m.burnT <= 0) { m.burn = 0; m.burnN = 0; } } if (m.dead) return;
    if (m.poisT > 0) { m.poisT -= DT; m.pk = (m.pk || 0) + DT; if (m.pk >= 0.25) { this.hurt(m, m.pois * m.pk, 'poison', m.poisH, { dot: 1, sure: 1 }); m.pk = 0; } if (m.poisT <= 0) { m.pois = 0; m.poisN = 0; } } if (m.dead) return;
    if (m.ageT > 0) { m.ageT -= DT; m.brk = Math.min(1, m.brk + DT * 0.3); m.brkT = 2; this.hurt(m, m.max * m.age * DT * (m.boss ? 0.12 : 1), 'true', m.ageH, { dot: 1 }); if (m.dead) return; }
    if (m.regen > 0 && m.burnT <= 0 && m.poisT <= 0) m.hp = Math.min(m.max, m.hp + m.max * m.regen * DT);
    // three seconds of memory, for the turtle
    if (this.tick % 15 === 0) { m.hist.push(m.d, m.dmg3); if (m.hist.length > 24) m.hist.splice(0, 2); m.dmg3 = 0; }
    const T = TRICK[m.def.g]; m.still = 0; if (m.mute <= 0 && !halt && T?.tick && m.frz <= 0 && m.stun <= 0 && m.sleep <= 0) T.tick(this, m, DT); if (m.dead) return;
    let v = 0; const stuck = halt || m.frz > 0 || m.stun > 0 || m.root > 0 || m.sleep > 0 || m.dance > 0 || m.lift > 0 || m.love > 0 || m.amber > 0 || m.still || m.dead;
    if (!stuck) { v = m.spd * this.mods.mobSpd * this.spdK * m.haste * (1 + 0.8 * m.mad); if (this.mods.panic && this.lives < 8) v *= 0.75; if (this.mods.fright && m.P.len - m.d < 4.5) v *= 1 - this.mods.fright; if (m.steady < 1) v *= 1 - m.slow * (1 - m.steady); v *= 1 - m.tslow; if (m.fat) v *= 0.72; if (this.mods.banana && !m.boss && this.R() < 0.0016 * this.mods.banana) { this.hard(m, 'stun', 0.9); this.emit('slip', { m }); } }
    if (m.charm > 0) v = -Math.max(v, 0.5) * 0.9; else if ((m.fear > 0 || m.conf > 0) && m.mad < 1) v = -v * 0.75; if (m.held > 0 && m.charm <= 0 && v > 0 && m.mad < 1) v = 0; m.v = v; m.held = 0; m.d += v * DT; if (m.kb) { const s = Math.sign(m.kb) * Math.min(Math.abs(m.kb), DT * 5.5); if (!halt) { m.d += s; m.kb -= s; } } if (m.d < 0) { m.d = 0; if (m.charm > 0) { m.charm = 0; if (m.copy) { m.dead = true; this.emit('puff', { x: m.x, z: m.z, r: 0.5 }); return; } } }
    if (m.love > 0 || m.charm > 0) this.brawl(m); this.place_(m);
    if (m.d >= m.P.len - 0.12 && m.charm <= 0 && this.trampN < this.mods.tramp && !m.boss) { this.trampN++; const x = m.x, z = m.z; m.d = 0; m.dr = 0; this.place_(m); this.emit('tramp', { m, x, z }); }
    else if (m.d >= m.P.len - 0.12 && m.charm <= 0) { m.dead = true; m.ate = 1; if (m.id !== 'piggy') this.bite(m.bites, m); if (m.S.stolen) this.emit('robbed', { v: m.S.stolen }); this.emit('leak', { m }); }
  }
  // a mob on our side (or in love) stands in the way of the others, and a charmed one hits them
  brawl(m) { let n = 0; for (const q of this.mobs) { if (q === m || q.dead || q.charm > 0 || q.love > 0 || (q.fly > 0.3 && !(m.fly > 0.3)) || q.def.g === 'hop') continue; if ((q.x - m.x) ** 2 + (q.z - m.z) ** 2 < 0.2 && n < 6) { n++; if (q.steady < 1 && !q.boss) q.held = 1; if (m.charm > 0) { m.fight = this.t; this.hurt(q, Math.min(m.max * 0.4, m.charmD) * DT * (q.boss ? 0.5 : 1), 'smash', m.charmH, { dot: 1, ally: 1 }); this.hurt(m, Math.min(m.max * 0.08, m.charmD * 0.5) * DT, 'true', null, { dot: 1, ally: 1 }); if (m.dead) return; if (m.charmS && !q.boss && this.R() < 0.012) { this.charm(q, m.charm * 0.8, m.charmH); q.charmS = 1; } } } } }
  dropped(m) { const h = m.liftH; if (!h) return; this.emit('drop', { m }); if (m.liftLab && !m.boss) { m.lab = 1; m.armor = 0; m.fly = 0; m.bub = 0; m.sh = 0; m.hide = 0; m.ghost = 0; m.mute = 99; } strike(this, h, m, m.liftX || 1, { kind: 'smash', area: 1 }); m.liftH = null; }

  // ---- keeping a run ----------------------------------------------------------------------------------
  // only between waves: nothing is moving then
  save() { return { v: 2, mode: this.mode, seed: this.seed, wave: this.wave, gold: Math.round(this.gold), lives: this.lives, maxLives: this.maxLives, cards: this.cards.slice(), free: this.free, adapt: this.adapt, open: this.paths.length, mods: { ...this.mods }, heat: this.heat, tier: this.tier, stats: this.stats, rng: this.R.state?.() ?? 0, maxCombo: this.maxCombo, falUps: this.falUps || 0, sold1: this.sold1 || 0, heroes: this.heroes.map((h) => ({ id: h.id, path: h.path, c: h.c, r: h.r, spent: h.spent, real: h.real, mode: h.mode, kills: h.kills, dealt: Math.round(h.dealt), born: h.born, S: { souls: h.S.souls, learn: h.S.learn, feast: h.S.feast, grow: h.S.grow, genes: h.S.genes, fl: h.S.fl }, moon: h.moon, half: h.half })) }; }
  load(s) {
    Object.assign(this.mods, s.mods); this.cards = s.cards.slice(); Object.assign(this, { wave: s.wave, gold: s.gold, lives: s.lives, maxLives: s.maxLives, free: s.free, adapt: s.adapt || {}, falUps: s.falUps, sold1: s.sold1, maxCombo: s.maxCombo || 0 }); this.stats = { ...this.stats, ...s.stats }; if (s.rng) this.R.seed?.(s.rng);
    while (this.paths.length < Math.min(s.open, this.board.paths.length)) this.paths.push(this.board.paths[this.paths.length]); for (const q of s.heroes) { const h = this.mkHero(q.id, q.path, q.c, q.r); Object.assign(h, { spent: q.spent, real: q.real, mode: q.mode, kills: q.kills, dealt: q.dealt, born: q.born, moon: q.moon, half: q.half }); Object.assign(h.S, q.S); this.heroes.push(h); setupHero(this, h); } this.free1 = 0; for (let i = 1; i <= this.wave; i++) this.makeWave(i); this.next = this.makeWave(this.wave + 1); this.ended = this.wave; this.phase = 'build'; this.wait = 0; this.recalc(); this.ev.length = 0;
  }
}
