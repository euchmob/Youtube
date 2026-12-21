// The whole battle as plain data: no graphics, no sound, 60 steps a second.
// The view reads it, and bots play it in Node to keep every level fair.
import { rng, clamp, hyp, TAU, PI } from '../core/util.js';
import { HEROES, SYNERGIES, SYN_BONUS } from '../data/heroes.js';
import { MOBS } from '../data/mobs.js';
import { CARDS, CARD, newMods } from '../data/cards.js';
import { SPELLS, SPELL_IDS } from '../data/meta.js';
import { makeWaves, wildWave, startGold, WAVES } from './waves.js';
import { buildMap } from '../data/levels.js';
import { tx, tz } from './path.js';

export const DT = 1 / 60;
const PATHBUF = [0, 0, 0, 0];

export class Game {
  // mode: 'level' | 'endless' | 'daily' | 'crazy'
  constructor(o) {
    this.o = o; this.mode = o.mode || 'level'; this.L = o.level ?? 0; this.seed = o.seed ?? this.L * 101 + 7; this.R = rng(this.seed ^ 0x5bd1e995);
    this.map = o.map || buildMap(o.mapIndex ?? this.L); this.deck = o.deck; this.perks = o.perks || {}; this.crazy = this.mode === 'crazy';
    this.mods = newMods(); const P = this.perks; this.mods.dmg *= 1 + 0.04 * (P.dmg || 0); this.mods.rate *= 1 + 0.03 * (P.rate || 0); this.mods.spell *= 1 - 0.06 * (P.spell || 0);
    this.nid = 1; this.t = 0; this.tickN = 0; this.mobs = []; this.heroes = []; this.shots = []; this.zones = []; this.units = []; this.timers = []; this.ev = [];
    this.wild = this.mode !== 'level'; this.nw = this.wild ? Infinity : WAVES[this.L]; this.waves = this.wild ? [] : makeWaves(this.L, this.map.paths.length);
    this.gold = Math.round((this.crazy ? 30000 : this.wild ? 420 : startGold(this.L)) * (1 + 0.08 * (P.gold || 0))); this.maxLives = this.crazy ? 99 : 20 + 2 * (P.lives || 0); this.lives = this.maxLives;
    this.wave = 0; this.phase = 'ready'; this.queue = []; this.count = 0; this.waveT = 0; this.idle = 0; this.rage = 0; this.cc = 1; this.soft = 1; this.auto = true; this.cards = []; this.choice = null; this.rerolls = 1 * (P.reroll || 0);
    this.cd = {}; for (const s of SPELL_IDS) this.cd[s] = 0; this.spells = o.spells || SPELL_IDS; this.combo = 0; this.comboT = 0; this.best = 0; this.lagT = 9; this.meteorN = 0; this.bananaT = 2; this.pigT = this.R.int(3, 5); this.revived = 0;
    this.stats = { eaters: {}, kills: 0, gold: 0, bites: 0, bosses: [], chickens: 0, ducks: 0, pigs: 0, chips: 0, ults: 0, syn: new Set(), seen: new Set(), time: 0, react: 0 }; this.synSeen = new Set(); this.occ = new Map();
  }
  emit(k, d) { const e = d || {}; e.k = k; this.ev.push(e); return e; }
  after(t, f) { this.timers.push({ t, f }); }
  waveInfo(w) { if (!this.wild) return this.waves[w - 1]; return (this.waves[w - 1] ||= wildWave(w, this.seed, this.map.paths.length, this.crazy)); }
  earn(n, silent) { n = Math.round(n); if (n <= 0) return 0; this.gold += n; this.stats.gold += n; if (!silent) this.emit('gold', { n }); return n; }
  heal(n, over) { this.maxLives = over ? Math.max(this.maxLives, this.lives + n) : this.maxLives; const a = Math.min(this.maxLives, this.lives + n) - this.lives; this.lives += a; this.emit('heal', { n: a }); }

  // ---- heroes ----------------------------------------------------------------
  price(type) { const k = type === 'hamster' ? 1 + 0.6 * this.heroes.filter((h) => h.type === 'hamster').length : 1; return Math.round((HEROES[type].cost * this.mods.cost * k) / 5) * 5; }
  upPrice(h) { return h.lvl > 3 ? 0 : Math.round((HEROES[h.type].up[h.lvl - 1] * this.mods.up) / 5) * 5; }
  sellPrice(h) { return Math.floor(h.spent * (0.6 + 0.1 * (this.perks.sell || 0))); }
  canPlace(c, r) { return this.map.free(c, r) && !this.occ.has(c + ',' + r); }
  heroAt(c, r) { return this.occ.get(c + ',' + r); }
  place(type, c, r, free) {
    const cost = free ? 0 : this.price(type); if (this.over || !this.canPlace(c, r) || this.gold < cost) return null; this.gold -= cost; const d = HEROES[type];
    const h = { id: this.nid++, type, d, c, r, x: tx(c), z: tz(r), lvl: 1, br: 0, cd: 0.35, t: 0, atk: 9, yaw: 0, aim: 0, on: 0, spent: cost, kills: 0, dmg: 0, mode: d.mode || 'first', stun: 0, jam: 0, ice: 0, tgt: null, ramp: 0, digest: 0, dig0: 1, n: 0, pulse: d.t[0].every || 6, exitT: 0, earned: 0, syn: null, seed: this.R(), beams: [], base: null, s: null };
    this.heroes.push(h); this.occ.set(c + ',' + r, h); this.recalc(); if (d.kind === 'hive') this.hive(h); this.emit('place', { h, cost }); return h;
  }
  upgrade(h, br = 0) {
    if (this.over || h.lvl > 3 || !this.heroes.includes(h)) return false; const cost = this.upPrice(h); if (this.gold < cost || (h.lvl === 3 && !br)) return false;
    this.gold -= cost; h.spent += cost; h.lvl++; if (h.lvl === 4) { h.br = br; this.stats.ults++; h.exitT = 0; } h.ramp = 0; h.digest = 0; this.recalc(); if (h.d.kind === 'hive') this.hive(h); this.emit('up', { h, cost, ult: h.lvl === 4 }); return true;
  }
  sell(h) { if (this.over) return 0; const i = this.heroes.indexOf(h); if (i < 0) return 0; const g = this.sellPrice(h); this.gold += g; this.heroes.splice(i, 1); this.occ.delete(h.c + ',' + h.r); h.gone = true; this.units = this.units.filter((u) => u.h !== h || u.kind === 'ghost'); this.recalc(); this.emit('sell', { h, n: g }); return g; }
  // stats after cards, bakery upgrades, duos and dancing pandas
  recalc() {
    const M = this.mods; for (const h of this.heroes) { h.base = h.d.t[h.lvl < 4 ? h.lvl - 1 : 2 + h.br]; h.syn = null; }
    const taken = new Set(); for (const S of SYNERGIES) for (const a of this.heroes) if (a.type === S.a && !taken.has(a)) { const b = this.heroes.find((q) => q.type === S.b && !taken.has(q) && Math.max(Math.abs(q.c - a.c), Math.abs(q.r - a.r)) <= 1); if (b) { a.syn = b.syn = S; a.mate = b; b.mate = a; taken.add(a).add(b); if (!this.synSeen.has(S.id)) { this.synSeen.add(S.id); this.stats.syn.add(S.id); this.emit('synergy', { S, a, b }); } } }
    for (const h of this.heroes) { const b = h.base, y = h.syn ? SYN_BONUS : { dmg: 1, rate: 1, range: 1 }; h.s = { ...b, kind: b.kind || h.d.kind, proj: b.proj || h.d.proj, spd: b.spd || h.d.spd, dmgM: M.dmg * y.dmg, rateM: M.rate * y.rate, range: h.d.global ? 30 : (b.range || 0) * M.range * y.range, critA: (b.crit || 0) + M.crit, aRate: 0, aDmg: 0 }; }
    for (const p of this.heroes) if (p.d.kind === 'aura') for (const h of this.heroes) if (h !== p && h.d.kind !== 'aura' && hyp(h.x - p.x, h.z - p.z) <= p.s.range + 0.05) { const k = p.syn ? 1.25 : 1; h.s.aRate = Math.max(h.s.aRate, p.base.aRate * k); h.s.aDmg = Math.max(h.s.aDmg, (p.base.aDmg || 0) * k); }
    for (const h of this.heroes) { h.s.rateM *= 1 + h.s.aRate; h.s.dmgM *= 1 + h.s.aDmg; }
  }

  // ---- targeting -------------------------------------------------------------
  hits(h, m) { return !m.dead && !m.hidden && !(m.fly > 0.3 ? !h.d.air : !h.d.ground); }
  inRange(h, m, R = h.s.range) { const dx = m.x - h.x, dz = m.z - h.z, q = R + m.r * 0.6; return dx * dx + dz * dz <= q * q; }
  score(h, m) { switch (h.mode) { case 'strong': return m.hp + m.shield + (m.boss ? 1e7 : 0) + m.left * -1e-3; case 'last': return m.left; case 'close': return -hyp(m.x - h.x, m.z - h.z); default: return -m.left; } }
  target(h, skip) { let best = null, bs = -Infinity; for (const m of this.mobs) if (this.hits(h, m) && this.inRange(h, m) && !(skip && skip.has(m))) { const s = this.score(h, m) - (m.poly > 0 ? 1e3 : 0); if (s > bs) { bs = s; best = m; } } return best; }
  near(x, z, r, fn, air = true, ground = true) { for (const m of this.mobs) if (!m.dead && !m.hidden && (m.fly > 0.3 ? air : ground)) { const dx = m.x - x, dz = m.z - z, q = r + m.r * 0.5; if (dx * dx + dz * dz <= q * q) fn(m); } }

  // ---- damage ----------------------------------------------------------------
  hurt(m, dmg, type, h, o = {}) {
    if (m.dead || m.inv > 0 || (m.hidden && !o.sure)) return 0; const d = m.d, M = this.mods;
    if (d.dodge && !o.dot && !o.area && this.R() < d.dodge) { this.emit('miss', { m }); return 0; }
    const res = d.res ? d.res[type] ?? 1 : 1; if (res === 0) { if (m.immT <= 0) { m.immT = 1.2; this.emit('immune', { m }); } return 0; } dmg *= res;
    if (m.poly > 0) dmg *= 1.5; if (m.freeze > 0 && type !== 'ice') dmg *= 1.25; if (m.boss && h?.s?.bossX) dmg *= h.s.bossX;
    let crit = false; if (!o.dot) { const cc = o.crit ?? h?.s?.critA ?? 0; if (cc && this.R() < cc) { crit = true; dmg *= h?.s?.critX || 2; } }
    if (type === 'phys' && !o.sure) dmg *= 1 - m.armor * (1 - (m.meltT > 0 ? m.melt : 0));
    if (m.reactT <= 0 && !o.noReact) {
      if (o.heavy && (m.freeze > 0 || m.chill > 0)) { m.reactT = 1.6; dmg *= 1 + 0.55 * M.react; m.freeze = 0; m.chill = 0; this.react('shatter', m); }
      else if (type === 'elec' && m.chill > 0) { m.reactT = 1.6; dmg *= 1 + 0.4 * M.react; this.stun(m, 0.5); this.react('shock', m); }
      else if ((type === 'fire' && m.poisonT > 0) || (type === 'poison' && m.burnT > 0)) { m.reactT = 2.2; const boom = (m.poisonT > 0 ? m.poison * m.poisonT : dmg * 2) * 1.1 * M.react + 12 * m.hpM * this.soft; m.poisonT = 0; this.react('toxic', m); this.near(m.x, m.z, 1.05, (q) => this.hurt(q, boom * (q === m ? 1 : 0.7), 'magic', h, { dot: 1, noReact: 1, area: 1, show: 1 })); if (m.dead) return dmg; }
    }
    if (M.ignite && !o.dot && type !== 'fire' && this.R() < M.ignite * (o.small ? 0.35 : 1)) this.burn(m, dmg * 0.35 + 4, 2.5, h);
    if (m.shield > 0) { const a = Math.min(m.shield, dmg); m.shield -= a; dmg -= a; if (m.shield <= 0) this.emit('unshield', { m }); if (dmg <= 0) { m.hitT = 0; return 0; } }
    const real = Math.min(dmg, m.hp); m.hp -= dmg; if (!o.dot) m.hitT = 0; m.lastHit = 0; if (h) h.dmg += real;
    if (o.dot) { m.dotA += dmg; if (o.show) { this.emit('dmg', { m, v: m.dotA, type }); m.dotA = 0; m.dotT = 0; } } else this.emit('dmg', { m, v: dmg, crit, type, small: o.small });
    if (d.ab === 'accel') m.acc = Math.max(0, m.acc - 0.22);
    if (m.hp <= 0) this.kill(m, h, type); return real;
  }
  react(name, m) { this.stats.react++; this.emit('react', { name, m, x: m.x, z: m.z, y: m.y }); }
  slow(m, pct, t, ice) { if (m.d.noslow || m.dead) return; pct *= this.cc; const k = this.mods.chill, p = Math.min(0.8, pct * (1 + (k - 1) * 0.6)) * (m.boss ? 0.55 : 1); if (p >= m.slow || m.slowT <= 0) m.slow = p; m.slowT = Math.max(m.slowT, t * k); if (ice) m.chill = Math.max(m.chill, t * k); }
  freeze(m, t) { if (m.dead) return; t *= this.mods.chill * this.cc; if (m.d.noslow || m.d.nofreeze) { m.chill = 2; return; } if (m.boss) t *= 0.35; else if (m.giga) t *= 0.6; if (m.tough > 0) t *= 0.45; m.tough = 4; m.freeze = Math.max(m.freeze, t); m.chill = Math.max(m.chill, t + 1.5); this.emit('freeze', { m }); }
  stun(m, t) { if (m.dead) return; t *= this.cc; if (m.boss) t *= 0.35; else if (m.giga) t *= 0.6; m.stun = Math.max(m.stun, t); }
  burn(m, dps, t, h) { if (m.dead || (m.d.res && m.d.res.fire === 0)) return; if (dps >= m.burn || m.burnT <= 0) { m.burn = dps; m.burnH = h; } m.burnT = Math.max(m.burnT, t); }
  poison(m, dps, t, h) { if (m.dead || (m.d.res && m.d.res.poison === 0)) return; if (dps >= m.poison || m.poisonT <= 0) { m.poison = dps; m.poisonH = h; } m.poisonT = Math.max(m.poisonT, t); }
  push(m, dist) { if (m.dead) return; dist *= this.cc; if (m.boss) dist *= 0.12; else if (m.giga) dist *= 0.4; m.dist = Math.max(0.05, m.dist - dist); }
  boom(x, z, r, dmg, type, h, o = {}) { const L = []; this.near(x, z, r, (m) => L.push(m), o.air ?? true, true); for (const m of L) { const q = hyp(m.x - x, m.z - z) / (r + 0.01); this.hurt(m, dmg * (o.flat ? 1 : 1 - 0.4 * Math.min(1, q)), type, h, { area: 1, ...o }); if (o.stun) this.stun(m, o.stun); if (o.slow) this.slow(m, o.slow, o.slowT || 1.5, type === 'ice'); if (o.freeze) this.freeze(m, o.freeze); if (o.burn) this.burn(m, o.burn, o.burnT || 2, h); if (o.push) this.push(m, o.push); } return L.length; }

  kill(m, h, type) {
    if (m.dead) return; const d = m.d;
    if (d.ab === 'revive' && !m.used && m.poly <= 0) { m.used = 1; m.hp = m.max * 0.5; m.down = 1.1; m.inv = 1.1; m.burnT = m.poisonT = 0; this.emit('revive', { m }); return; }
    if (d.ab === 'egg' && m.poly <= 0 && !m.used) { m.dead = true; const e = this.spawn('egg', m.path, { dist: m.dist, hpM: m.hpM * 0.9, lane: m.lane, bounty: m.bounty }); e.hatch = 3.4; this.emit('kill', { m, h, type, soft: 1 }); return; }
    m.dead = true; this.stats.kills++; if (h) h.kills++; this.stats.seen.add(m.type);
    let g = m.bounty * this.mods.gold; const alch = this.zones.find((z) => z.type === 'alch' && hyp(z.x - m.x, z.z - m.z) < z.r + 0.2); if (alch) { g *= 1 + alch.h.base.alch; this.emit('alch', { m }); }
    m.goldAcc = g; const pay = Math.max(1, Math.floor(g + this.R())); if (m.bounty > 0) this.earn(pay, 1);
    this.emit('kill', { m, h, type, n: m.bounty > 0 ? pay : 0 }); if (m.poly > 0) this.emit('feathers', { m });
    // chain of kills
    this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 1.35; if (this.combo > this.best) this.best = this.combo; if ([5, 10, 15, 20, 30, 40, 50, 75, 100, 150, 200].includes(this.combo)) { const b = Math.round(this.combo * (this.crazy ? 10 : 0.8)); this.earn(b, 1); this.emit('combo', { n: this.combo, gold: b, m }); }
    if (d.loot) { this.stats.pigs++; const c = Math.max(1, Math.round((4 + Math.floor(Math.min(30, this.wave) / 2)) * clamp(1.2 - this.stats.chips / 150, 0, 1))); this.stats.chips += c; this.emit('piggy', { m, chips: c, n: pay }); }
    if (m.boss) { this.stats.bosses.push(m.type); this.emit('bossdead', { m }); if (this.boss === m) this.boss = null; }
    const poly = m.poly > 0;
    if (!poly) {
      if (d.split) { const [t, n, sz, hp] = d.split; if (!(t === m.type && m.mini)) for (let i = 0; i < n; i++) { const c = this.spawn(t, m.path, { dist: Math.max(0.1, m.dist + (i - (n - 1) / 2) * 0.16), hpM: m.hpM * (hp || 1) * (m.giga ? 2 : 1), size: (sz || 1) * (m.giga ? 1.4 : 1), mini: 1, bounty: m.bounty * 0.12, lane: clamp(m.lane + this.R.range(-0.2, 0.2), -0.24, 0.24) }); c.pop = 0.35; } }
      if (d.ab === 'blob') for (let i = 0; i < 6; i++) this.spawn('slime', m.path, { dist: Math.max(0.1, m.dist + (i - 2.5) * 0.22), hpM: m.hpM * 0.7, bounty: 2, lane: this.R.range(-0.24, 0.24) }).pop = 0.4;
      if (d.ab === 'bomber') { this.emit('blast', { x: m.x, z: m.z, r: 1.35, col: 'pumpkin' }); for (const q of this.heroes) if (hyp(q.x - m.x, q.z - m.z) < 1.45) this.disable(q, 'stun', 2); }
      if (d.ab === 'storm') { let b = null, bd = 2.2; for (const q of this.heroes) { const e = hyp(q.x - m.x, q.z - m.z); if (e < bd) { bd = e; b = q; } } if (b) { this.disable(b, 'stun', 1.8); this.emit('zapHero', { m, h: b }); } }
    }
    if (this.mods.domino && !m.noDomino) { const dm = m.max * this.mods.domino * this.soft; this.emit('domino', { x: m.x, z: m.z, y: m.y }); this.after(0.08, () => this.boom(m.x, m.z, 0.95, dm, 'magic', h, { flat: 1, dot: 1, show: 1, noReact: 1 })); }
    if (m.poisonT > 0 && m.poisonH?.s?.plague) this.near(m.x, m.z, 1.5, (q) => { if (q !== m) { this.poison(q, m.poison, 3, m.poisonH); this.emit('spread', { a: m, b: q }); } });
    if (!d.boss) for (const b of this.heroes) if (b.type === 'bunny' && b.stun <= 0 && !b.jam && this.inRange(b, m, b.s.range + 0.4)) { let alive = 0; for (const u of this.units) if (u.kind === 'ghost' && u.h === b) alive++; for (let i = 0; i < b.s.ghost && alive + i < 10; i++) this.units.push({ id: this.nid++, kind: 'ghost', h: b, path: m.path, dist: Math.max(0.2, m.dist - i * 0.22), x: m.x, z: m.z, y: 0, t: 0, life: 7, wait: 0.35 + i * 0.12, big: b.s.big, seed: this.R() }); break; }
    if (this.mods.meteors && ++this.meteorN >= 14) { this.meteorN = 0; const q = this.crowd(1.3); if (q) this.meteor(q.x, q.z, 0.7); }
  }
  crowd(r) { let b = null, bn = 0; for (const m of this.mobs) if (!m.dead && !m.hidden) { let n = 0; for (const q of this.mobs) if (!q.dead && hyp(q.x - m.x, q.z - m.z) < r) n++; if (n > bn) { bn = n; b = m; } } return b; }
  // knock a hero out for a while
  disable(h, kind, t) { if (h.guard > 0) return; if (kind === 'jam') { h.jam = Math.max(h.jam, t); } else { h.stun = Math.max(h.stun, t); h.stunKind = kind; } h.guard = t + 2.5; h.on = 0; h.ramp = 0; h.beams.length = 0; this.emit('disable', { h, kind }); }
  tapJam(h) { if (h.jam > 0) { h.jam = 0; this.emit('unjam', { h }); return true; } return false; }

  // ---- waves -----------------------------------------------------------------
  hpMul() { return this.mods.mobHp * (this.o.hard || 1); }
  spawn(type, path, o = {}) {
    const d = MOBS[type], M = this.mods, hpM = (o.hpM ?? 1), hp = d.hp * hpM * (o.giga ? 7 : 1), size = (o.size || 1) * (d.size || 1) * (o.giga ? 1.75 : 1) * M.mobSize;
    const m = { id: this.nid++, type, d, path, p: this.map.paths[path], dist: o.dist ?? 0, left: 0, lane: o.lane ?? (d.boss || o.giga ? 0 : this.R.range(-0.2, 0.2)), hp, max: hp, hpM, shield: 0, smax: 0, spd: d.spd * this.R.range(0.95, 1.05) * M.mobSpd * (o.giga ? 0.72 : 1) * (o.mini ? 1.12 : 1) * (this.wild && !d.loot ? 1 + Math.max(0, this.wave - (this.crazy ? 18 : 26)) * 0.022 : 1), armor: d.armor || 0, r: d.r * Math.min(1.6, size), size, x: 0, z: 0, y: d.fly || 0, dx: 0, dz: 1, fly: d.fly || 0, boss: !!d.boss, giga: !!o.giga, mini: !!o.mini, bounty: o.bounty ?? 1, bite: d.loot ? 0 : d.boss ? 10 : o.giga ? 4 : 1, slow: 0, slowT: 0, aslow: 0, chill: 0, freeze: 0, tough: 0, stun: 0, dance: 0, poly: 0, burn: 0, burnT: 0, poison: 0, poisonT: 0, melt: 0, meltT: 0, reactT: 0, immT: 0, hitT: 9, lastHit: 9, dotA: 0, dotT: 0, inv: 0, hidden: false, down: 0, acc: 0, act: 0, cd: (d.cd || 5) * this.R.range(0.7, 1.1), ph: this.R() * 6, seed: this.R(), t: 0, dead: false, used: 0, phase: 0, copies: 0, haste: 0, lift: 0, pop: 0, noDomino: 0 };
    this.locate(m); this.mobs.push(m); if (!this.stats.seen.has(type)) { this.stats.seen.add(type); this.emit('first', { type }); }
    if (M.chicken && !m.boss && !d.loot && type !== 'egg' && this.R() < M.chicken) this.polymorph(m, 99, 1); return m;
  }
  locate(m) { m.p.at(m.dist, PATHBUF); m.x = PATHBUF[0] - PATHBUF[3] * m.lane; m.z = PATHBUF[1] + PATHBUF[2] * m.lane; m.dx = PATHBUF[2]; m.dz = PATHBUF[3]; m.left = m.p.len - m.dist; }
  polymorph(m, t, quiet) { if (m.dead) return; if (m.boss || m.d.loot || m.type === 'egg') { this.slow(m, 0.5, 3); return; } m.poly = (m.giga ? t * 0.5 : t) * this.cc; m.shield = 0; m.hidden = false; this.stats.chickens++; if (!quiet) this.emit('poly', { m }); }
  // the player may call the next wave as soon as everybody from this one is on the road
  canCall() { return !this.over && this.wave < this.nw && (this.phase === 'ready' || this.phase === 'break' || (this.phase === 'wave' && !this.queue.length)); }
  callBonus() { return this.phase === 'ready' ? 0 : Math.round((this.phase === 'break' ? this.count : 9) * (this.crazy ? 40 : 2 + this.wave * 0.35)); }
  call() {
    if (!this.canCall()) return false; const b = this.callBonus();
    if (this.phase === 'wave') { this.closeWave(); if (this.phase === 'card') { this.goNow = b; return true; } }
    if (b > 0 && this.earn(b, 1)) this.emit('early', { n: b }); return this.startWave();
  }
  startWave() {
    if (this.over || this.phase === 'card' || this.wave >= this.nw || (this.phase === 'wave' && this.queue.length)) return false;
    this.wave++; const W = this.waveInfo(this.wave); this.cur = W; this.phase = 'wave'; this.waveT = 0; this.idle = 0; this.rage = 0; this.cc = 1; this.queue = []; const top = Math.max(...W.groups.map((q) => (q.boss ? 0 : q.hp))); this.soft = this.wild && top > 30 ? Math.pow(30 / top, 0.45) : 1; // damage that is a share of a mob's health fades in very late waves, or endless would never end
    this.paid = false; const hm = this.hpMul(), at = {};
    for (const g of W.groups) for (let i = 0; i < g.n; i++) this.queue.push({ t: g.delay + i * g.gap, type: g.type, path: g.path || 0, o: { hpM: g.hp * hm, bounty: g.bounty, giga: g.giga } });
    const M = this.mods, pigs = M.pigs + (this.pigT === this.wave ? 1 : 0); if (this.pigT === this.wave) this.pigT += this.R.int(4, 6); for (let i = 0; i < pigs; i++) this.queue.push({ t: 5 + i * 3 + this.R() * 4, type: 'piggy', path: this.R.int(0, this.map.paths.length - 1), o: { hpM: Math.max(0.7, W.groups[W.groups.length - 1].hp * 0.9), bounty: W.gold * 0.3 } });
    this.queue.sort((a, b) => a.t - b.t); this.emit('wave', { w: this.wave, tag: W.tag, boss: W.tag === 'boss' ? W.groups[0].type : null });
    if (M.ducks) for (let i = 0; i < M.ducks; i++) this.after(5 + i * 2, () => { const q = this.crowd(1.2); if (q) this.duck(q.x, q.z, 0.75); });
    return true;
  }
  offer() {
    const luck = 1 + 0.35 * (this.perks.luck || 0) + this.wave * 0.02, pool = CARDS.filter((c) => !(this.cards.includes(c.id) && ['duckrain', 'lag', 'shrink', 'bighead', 'spare'].includes(c.id))), out = [];
    while (out.length < 3) { const r = this.R(), rar = r < 0.09 * luck ? 2 : r < 0.42 * luck ? 1 : 0, L = pool.filter((c) => c.r === rar && !out.includes(c)); if (L.length) out.push(this.R.pick(L)); }
    this.choice = out; this.phase = 'card'; this.emit('cards', { list: out });
  }
  reroll() { if (this.phase !== 'card' || this.rerolls <= 0) return false; this.rerolls--; this.offer(); return true; }
  pick(i) { if (this.phase !== 'card') return; const c = this.choice[i]; this.choice = null; this.cards.push(c.id); c.f(this.mods, this); this.phase = 'break'; this.count = this.crazy ? 2.5 : 7; this.recalc(); this.emit('card', { c });
    if (this.goNow !== undefined) { const b = this.goNow; this.goNow = undefined; if (b > 0 && this.earn(b, 1)) this.emit('early', { n: b }); this.startWave(); }
  }
  addCard(id) { const c = CARD[id]; this.cards.push(id); c.f(this.mods, this); this.recalc(); }

  // ---- spells ----------------------------------------------------------------
  cast(id, x, z) {
    if (this.over || !this.spells.includes(id) || this.cd[id] > 0 || this.phase === 'card') return false; const S = SPELLS[id]; this.cd[id] = S.cd * this.mods.spell * (this.crazy ? 0.3 : 1); this.emit('cast', { id, x, z });
    if (id === 'meteor') this.meteor(x, z, 1);
    else if (id === 'freeze') { this.after(0.25, () => { for (const m of this.mobs) { m.tough = 0; this.freeze(m, 3); if (m.d.nofreeze || m.d.noslow) this.stun(m, 1.5); } }); }
    else if (id === 'chicken') this.after(0.3, () => { const L = []; this.near(x, z, S.r, (m) => L.push(m)); L.sort((a, b) => b.max - a.max); L.slice(0, 7).forEach((m) => this.polymorph(m, 6)); });
    else this.duck(x, z, 1);
    return true;
  }
  spellPow() { const w = Math.max(1, this.wave), g = this.cur ? this.cur.groups[this.cur.groups.length - 1].hp : 1; return 95 * g * (1 + w * 0.03) * this.soft; }
  meteor(x, z, k) { this.emit('meteor', { x, z, t: 0.75 }); this.after(0.75, () => { const p = this.spellPow() * 2.1 * k; this.emit('impact', { x, z, r: 1.45, big: 1 }); this.boom(x, z, 1.45, p, 'fire', null, { burn: p * 0.12, burnT: 3, stun: 0.4 }); this.zone('fire', x, z, 1.1, 3, { dps: p * 0.1 }); }); }
  duck(x, z, k) {
    let best = null; this.map.paths.forEach((p, i) => { const d = p.project(x, z), o = p.at(d, [0, 0, 0, 0]), e = hyp(o[0] - x, o[1] - z); if (!best || e < best.e) best = { e, d, i, x: o[0], z: o[1] }; }); this.stats.ducks++;
    const u = { id: this.nid++, kind: 'duck', path: best.i, dist: best.d, x: best.x, z: best.z, y: 7, t: 0, life: 3.5, k, seen: new Set(), seed: 0, squash: 0 }; this.units.push(u); this.emit('duck', { x: best.x, z: best.z, u });
  }
  zone(type, x, z, r, t, o = {}) { const q = { id: this.nid++, type, x, z, r, t, T: t, k: 0, seed: this.R(), ...o }; this.zones.push(q); return q; }

  // ---- hero attacks ------------------------------------------------------------
  shot(o) { const s = { id: this.nid++, t: 0, x: 0, y: 0.75, z: 0, vx: 0, vy: 0, vz: 0, seed: this.R(), ...o }; if (s.h) { s.x = s.sx = s.h.x; s.z = s.sz = s.h.z; s.y = s.sy = 0.85; } this.shots.push(s); return s; }
  hive(h) { this.units = this.units.filter((u) => !(u.kind === 'bee' && u.h === h)); const n = h.base.n; for (let i = 0; i < n; i++) this.units.push({ id: this.nid++, kind: 'bee', h, i, n, x: h.x, z: h.z, y: 1.1, vx: 0, vz: 0, t: this.R() * 5, cd: 0, tgt: null, seed: this.R(), hornet: h.base.hornet, yaw: 0 }); }
  fire(h, tgt, again) {
    const s = h.s, d = h.d, dm = (s.dmg || 0) * s.dmgM; h.atk = 0; h.n++; h.aim = Math.atan2(tgt.x - h.x, tgt.z - h.z);
    if (!again) { h.kick = 1; this.emit('shoot', { h, tgt }); if (this.mods.echo && this.R() < this.mods.echo) this.after(0.12, () => { if (!h.gone && h.stun <= 0) { const t = !tgt.dead ? tgt : this.target(h); if (t) this.fire(h, t, 1); } }); }
    switch (s.kind) {
      case 'bolt': {
        const n = s.n || 1, L = [tgt]; if (n > 1) { const c = this.mobs.filter((m) => m !== tgt && this.hits(h, m) && this.inRange(h, m)).sort((a, b) => a.left - b.left); while (L.length < n && c.length) L.push(c.shift()); let i = 0; while (L.length < n) L.push(L[i++]); }
        const cnt = new Map(); L.forEach((m, i) => { const k = cnt.get(m) || 0; cnt.set(m, k + 1); this.shot({ kind: 'bolt', m: s.proj, h, tgt: m, spd: s.spd, dmg: dm * (n > 1 && !s.back ? Math.pow(0.62, k) : 1), type: d.type, i, n, back: s.back ? 1 : 0 }); }); break;
      }
      case 'multi': { const c = this.mobs.filter((m) => this.hits(h, m) && this.inRange(h, m)).sort((a, b) => a.left - b.left), L = []; for (let r = 0; r < 2 && L.length < s.n; r++) for (const m of c) if (L.length < s.n) L.push(m); L.forEach((m, i) => this.shot({ kind: 'bolt', m: s.proj, h, tgt: m, spd: s.spd, dmg: dm, type: d.type, i, n: s.n, arm: i, small: 1 })); break; }
      case 'lob': { const n = s.n || 1; for (let i = 0; i < n; i++) { const T = (s.fly || d.fly) + i * 0.1, q = this.lead(tgt, T); this.shot({ kind: 'lob', m: s.proj, h, T, tx: q[0] + (n > 1 ? (i - 1) * 0.42 * Math.cos(h.aim) : 0), tz: q[1] - (n > 1 ? (i - 1) * 0.42 * Math.sin(h.aim) : 0), dmg: dm, type: d.type, i, n, arc: 1.3 + hyp(tgt.x - h.x, tgt.z - h.z) * 0.18 }); } break; }
      case 'line': { const n = s.n || 1, q = this.lead(tgt, hyp(tgt.x - h.x, tgt.z - h.z) / s.spd), a0 = Math.atan2(q[0] - h.x, q[1] - h.z); for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * 0.33; this.shot({ kind: 'line', m: s.proj, h, vx: Math.sin(a), vz: Math.cos(a), yaw: a, spd: s.spd, reach: s.reach, go: 0, dmg: dm, type: d.type, giant: s.giant, seen: new Map(), i, n }); } break; }
      case 'chain': {
        const hit = [tgt], pts = []; let cur = tgt, k = 1; for (let i = 0; i < s.chain; i++) { pts.push(cur); if (i === s.chain - 1) break; let b = null, bd = 1.75; for (const m of this.mobs) if (!hit.includes(m) && this.hits(h, m)) { const e = hyp(m.x - cur.x, m.z - cur.z); if (e < bd) { bd = e; b = m; } } if (!b) break; hit.push(b); cur = b; }
        this.emit('bolt', { h, pts: pts.map((m) => [m.x, m.y + 0.35, m.z]) }); for (const m of pts) { this.hurt(m, dm * k, 'elec', h); k *= s.fall; if (s.stun) this.stun(m, s.stun); }
        if (s.burst) { this.emit('burst', { x: tgt.x, z: tgt.z, y: tgt.y, r: s.burst }); this.boom(tgt.x, tgt.z, s.burst, dm * 0.5, 'elec', h, { flat: 1, noReact: 1 }); }
        if (s.sky && this.R() < s.sky) { const q = this.crowd(1); if (q) { const x = q.x, z = q.z; this.after(0.18, () => { this.emit('sky', { x, z }); this.boom(x, z, 0.8, s.skyDmg * s.dmgM, 'elec', h, { flat: 1 }); }); } } break;
      }
      case 'spin': { let dd = dm, R = s.range; const c = []; this.near(h.x, h.z, R, (m) => c.push(m), false); if (s.rage) dd *= 1 + Math.min(1, s.rage * c.length); this.emit(s.hammer ? 'slam' : 'spin', { h, r: R }); for (const m of c) { this.hurt(m, dd, 'phys', h, { area: 1, heavy: 1 }); if (s.stun) this.stun(m, s.stun); if (s.burn) this.burn(m, s.burn * s.dmgM, s.burnT, h); } break; }
      case 'ray': { const n = s.n || 1; for (let i = 0; i < n; i++) { const go = () => { if (h.gone || h.stun > 0) return; const t = !tgt.dead ? tgt : this.target(h) || tgt, a = Math.atan2(t.x - h.x, t.z - h.z); h.aim = a; h.atk = 0; this.ray(h, a, s.range, s.width, (m) => { const pd = s.pct ? m.max * (m.boss ? s.pct * 0.16 : m.giga ? s.pct * 0.5 : s.pct) : 0; this.hurt(m, dm + pd * s.dmgM * this.soft, 'magic', h, { area: 1 }); }); this.emit('ray', { h, a, len: s.range, i }); }; if (i) this.after(0.22 * i, go); else go(); } break; }
      case 'well': { const T = 0.45, q = this.lead(tgt, T); this.shot({ kind: 'lob', m: 'well', h, T, tx: q[0], tz: q[1], arc: 0.7, well: 1, dmg: 0, type: 'magic' }); break; }
      case 'eat': this.eat(h, tgt); break;
    }
  }
  lead(m, T) { const v = this.speed(m); m.p.at(m.dist + v * T, PATHBUF); return [PATHBUF[0] - PATHBUF[3] * m.lane, PATHBUF[1] + PATHBUF[2] * m.lane]; }
  ray(h, a, len, w, fn) { const sx = Math.sin(a), cz = Math.cos(a); for (const m of this.mobs.slice()) if (this.hits(h, m)) { const dx = m.x - h.x, dz = m.z - h.z, f = dx * sx + dz * cz, q = Math.abs(dx * cz - dz * sx); if (f > 0 && f < len + m.r && q < w + m.r * 0.6) fn(m); } }
  eat(h, tgt) {
    const s = h.s, n = s.n || 1, L = [tgt]; if (n > 1) for (const m of this.mobs.filter((q) => q !== tgt && this.hits(h, q) && this.inRange(h, q)).sort((a, b) => b.hp - a.hp).slice(0, n - 1)) L.push(m);
    let ate = 0; for (const m of L) { const cap = s.bite * s.dmgM; if (!m.boss && m.hp + m.shield <= cap && m.type !== 'egg') { m.shield = 0; m.used = 1; h.dmg += m.hp; this.emit('gulp', { h, m }); m.hp = 0; m.gulp = h; m.noDomino = 1; this.kill(m, h, 'eat'); ate++; } else { this.emit('chomp', { h, m }); this.hurt(m, cap * 0.55, 'magic', h, { sure: 1 }); } }
    h.digest = h.dig0 = s.digest / h.s.rateM * (ate ? 1 : 0.62);
  }

  // ---- one step ----------------------------------------------------------------
  tick() {
    if (this.over) { this.t += DT; this.endT += DT; this.moveShots(); return; }
    this.t += DT; this.tickN++; this.stats.time += DT; const M = this.mods;
    for (let i = this.timers.length - 1; i >= 0; i--) { const q = this.timers[i]; q.t -= DT; if (q.t <= 0) { this.timers.splice(i, 1); q.f(); } }
    for (const s of SPELL_IDS) if (this.cd[s] > 0) { this.cd[s] -= DT; if (this.cd[s] <= 0) { this.cd[s] = 0; this.emit('ready', { id: s }); } }
    if (this.comboT > 0) { this.comboT -= DT; if (this.comboT <= 0) this.combo = 0; }
    if (this.phase === 'wave') {
      this.waveT += DT; while (this.queue.length && this.queue[0].t <= this.waveT) { const q = this.queue.shift(), m = this.spawn(q.type, q.path, q.o); if (m.boss) { m.dist = 0.9; m.pop = 0.6; this.locate(m); this.boss = m; this.emit('boss', { m }); } else this.emit('spawn', { m }); }
      // a wave that drags on gets hangry: faster, and hard to freeze, stun or push
      if (!this.queue.length) { this.idle += DT; const k = clamp((this.idle - (this.wild ? 42 : 75)) / 24); if (k > 0 && !this.rage) this.emit('hangry'); this.rage = k; this.cc = 1 - 0.95 * k; }
      if (!this.queue.length && !this.mobs.length) { if (this.wave >= this.nw) { this.payWave(); this.finish(true); } else this.closeWave(); }
    } else if (this.phase === 'break') { if (this.auto) { this.count -= DT; if (this.count <= 0) this.startWave(); } }
    if (M.lag && this.mobs.length) { this.lagT -= DT; if (this.lagT <= 0) { this.lagT = 9; this.emit('lag'); for (const m of this.mobs) this.stun(m, 0.9); } }
    if (M.banana && this.mobs.length) { this.bananaT -= DT * M.banana; if (this.bananaT <= 0) { this.bananaT = 0.9; const c = this.mobs.filter((m) => !m.dead && !m.boss && m.fly < 0.3 && m.stun <= 0); if (c.length) { const m = this.R.pick(c); this.stun(m, 0.9); m.slip = 0.9; this.emit('slip', { m }); } } }
    this.moveMobs(); this.actHeroes(); this.moveShots(); this.moveUnits(); this.actZones();
    if (this.mobs.some((m) => m.dead)) this.mobs = this.mobs.filter((m) => !m.dead);
  }
  payWave() { const g = this.earn(this.cur.gold * (0.28 + this.mods.waveGold), 1); this.emit('waveend', { w: this.wave, n: g }); }
  closeWave() { this.payWave(); this.phase = 'break'; this.count = this.crazy ? 2.5 : 7; if (this.wave % (this.wild && !this.crazy ? 4 : 3) === 0) this.offer(); }
  finish(win) { this.over = true; this.win = win; this.endT = 0; this.phase = win ? 'won' : 'lost'; const f = this.lives / this.maxLives; this.starN = win ? (f >= 0.9 ? 3 : f >= 0.5 ? 2 : 1) : 0; this.emit(win ? 'won' : 'lost'); }
  speed(m) {
    if (m.freeze > 0 || m.stun > 0 || m.dance > 0 || m.down > 0 || m.lift > 0) return 0; let v = m.poly > 0 ? 0.42 : m.spd; const d = m.d;
    if (m.poly <= 0) { if (d.ab === 'accel') v *= 1 + m.acc * 1.9; else if (d.ab === 'skate') v *= 0.8 + 1.7 * m.acc; else if (d.ab === 'rage') v *= 1 + 1.7 * (1 - m.hp / m.max); if (m.haste > 0) v *= 1.38; if (m.dash > 0) v *= 3; }
    const a = m.slowT > 0 ? m.slow : 0, b = m.aslow * this.cc, hi = Math.max(a, b), lo = Math.min(a, b); return v * (1 + 0.8 * this.rage) * (1 - Math.min(0.82, hi + lo * 0.45));
  }
  moveMobs() {
    for (const m of this.mobs.slice()) {
      if (m.dead) continue; m.t += DT; const d = m.d;
      for (const k of ['slowT', 'chill', 'tough', 'reactT', 'immT', 'inv', 'meltT', 'haste', 'dash', 'slip', 'pop']) if (m[k] > 0) m[k] -= DT;
      m.hitT += DT; m.lastHit += DT; m.act = Math.max(0, m.act - DT * 1.6);
      if (m.burnT > 0) { m.burnT -= DT; this.hurt(m, m.burn * DT, 'fire', m.burnH, { dot: 1 }); if (m.dead) continue; }
      if (m.poisonT > 0) { m.poisonT -= DT; this.hurt(m, m.poison * DT, 'poison', m.poisonH, { dot: 1 }); if (m.dead) continue; }
      if (m.dotA > 0) { m.dotT += DT; if (m.dotT > 0.5) { this.emit('dmg', { m, v: m.dotA, type: m.burnT > 0 ? 'fire' : m.poisonT > 0 ? 'poison' : 'magic', dot: 1 }); m.dotA = 0; m.dotT = 0; } }
      if (m.freeze > 0) { m.freeze -= DT; if (m.freeze <= 0) this.emit('thaw', { m }); } if (m.stun > 0) m.stun -= DT; if (m.dance > 0) m.dance -= DT; if (m.down > 0) m.down -= DT;
      if (m.poly > 0) { m.poly -= DT; if (m.poly <= 0) this.emit('unpoly', { m }); } else if (m.freeze <= 0 && m.stun <= 0 && m.dance <= 0 && m.down <= 0 && d.ab) this.ability(m);
      if (d.regen && m.hp < m.max && m.poly <= 0) m.hp = Math.min(m.max, m.hp + m.max * d.regen * DT * (m.giga ? 0.5 : 1));
      if (m.lift > 0) { m.lift -= DT; if (m.lift <= 0) { m.lift = 0; m.dist = 0.3; this.locate(m); this.hurt(m, m.max * 0.3 * this.soft, 'magic', m.liftH, { dot: 1, show: 1 }); this.emit('drop', { m }); } continue; }
      const v = this.speed(m); m.v = v; m.dist += v * DT; m.ph += v * DT * (d.str || 9) / Math.sqrt(m.size) * (m.poly > 0 ? 1.6 : 1); m.aslow = 0; this.locate(m);
      if (m.dist >= m.p.len - 0.62) this.bite(m);
    }
  }
  bite(m) {
    if (m.d.loot) { m.dead = true; this.emit('escape', { m }); return; }
    let n = m.poly > 0 ? 1 : m.bite; this.lives -= n; this.stats.bites += n; { const k = m.poly > 0 ? 'chicken' : m.type; this.stats.eaters[k] = (this.stats.eaters[k] || 0) + n; } this.emit('bite', { m, n });
    if (this.lives <= 0) { if (this.mods.revive > 0) { this.mods.revive--; this.lives = 6; this.emit('rescue'); this.after(0.2, () => { for (const q of this.mobs) { this.push(q, q.boss ? 60 : 9); this.stun(q, 2); } }); } else { this.lives = 0; m.dead = true; this.finish(false); return; } }
    if (m.boss) { m.dist = 0.2; m.lane = 0; this.locate(m); this.emit('seconds', { m }); } else m.dead = true;
  }
  ability(m) {
    const d = m.d; m.cd -= DT;
    switch (d.ab) {
      case 'accel': m.acc = Math.min(1, m.acc + DT * 0.09); break;
      case 'skate': m.acc += ((m.p.straight(m.dist) > 0.985 ? 1 : 0) - m.acc) * Math.min(1, DT * 2.2); break;
      case 'heal': m.pulse = (m.pulse || 0) + DT; if (m.pulse > 1.6) { m.pulse = 0; let n = 0; this.near(m.x, m.z, 1.45, (q) => { if (q !== m && q.hp < q.max) { q.hp = Math.min(q.max, q.hp + q.max * (q.boss ? 0.01 : 0.1)); n++; } }); if (n) { m.act = 1; this.emit('healpulse', { m, r: 1.45 }); } } break;
      case 'haste': this.near(m.x, m.z, 1.35, (q) => { if (q !== m && !q.boss) q.haste = 0.25; }); break;
      case 'shield': if (m.cd <= 0) { m.cd = d.cd; let n = 0; this.near(m.x, m.z, 1.6, (q) => { if (q.type !== 'captcha' && !q.boss && q.shield <= 0) { q.shield = q.smax = q.max * 0.35; n++; } }); if (n) { m.act = 1; this.emit('shield', { m, r: 1.6 }); } else m.cd = 1; } break;
      case 'feed': if (m.lastHit > 1.4 && m.hp < m.max) { m.hp = Math.min(m.max, m.hp + m.max * 0.09 * DT); m.act = 0.5; } break;
      case 'phase': m.phase += DT; if (m.phase > 4.2) m.phase = 0; { const h = m.phase > 3 && m.t > 1.5; if (h !== m.hidden) { m.hidden = h; this.emit('phase', { m }); } } break;
      case 'blink': if (m.cd <= 0) { m.cd = d.cd; if (m.left > 2.6) { const x = m.x, z = m.z; m.dist += 1.7; this.locate(m); this.emit('blink', { m, x, z }); } } break;
      case 'copy': if (m.cd <= 0 && m.copies < 2 && !m.mini && this.mobs.length < 90) { m.cd = d.cd; m.copies++; const c = this.spawn('virus', m.path, { dist: Math.max(0.1, m.dist - 0.35), hpM: m.hpM * 0.55, size: 0.82, mini: 1, bounty: m.bounty * 0.2, lane: -m.lane }); c.pop = 0.35; this.emit('copy', { m, c }); } break;
      case 'hatch': m.hatch -= DT; m.act = Math.max(0, 1 - m.hatch / 3.4); if (m.hatch <= 0) { m.dead = true; const p = this.spawn('phoenix', m.path, { dist: m.dist, hpM: m.hpM * 0.62, lane: m.lane, bounty: m.bounty }); p.used = 1; this.emit('hatch', { m: p }); } break;
      case 'snowball': if (m.cd <= 0) { const h = this.closestHero(m, 2.6); if (h) { m.cd = d.cd; m.act = 1; this.enemyShot(m, h, 'snowball', 'ice', 2.4); } else m.cd = 0.6; } break;
      case 'blob': { const q = m.hp / m.max; if (q < 0.75 - m.phase * 0.25) { m.phase++; m.act = 1; this.emit('roar', { m }); for (let i = 0; i < 4; i++) this.spawn('slime', m.path, { dist: Math.max(0.1, m.dist + 0.5 - i * 0.3), hpM: m.hpM * 0.6, bounty: 2, lane: this.R.range(-0.24, 0.24) }).pop = 0.4; } break; }
      case 'slam': case 'stomp': if (m.cd <= 0 && m.dist > 1) { const R = d.ab === 'stomp' ? 2.35 : 1.9; if (this.closestHero(m, R)) { m.cd = d.cd; m.act = 1; this.stun(m, 1.6); this.emit('roar', { m }); this.after(0.45, () => { if (m.dead) return; this.emit('bossslam', { x: m.x, z: m.z, r: R, ice: d.ab === 'stomp' }); for (const h of this.heroes) if (hyp(h.x - m.x, h.z - m.z) < R) this.disable(h, d.ab === 'stomp' ? 'ice' : 'stun', 2.8); }); } else m.cd = 0.7; } break;
      case 'bats': if (m.cd <= 0 && m.dist > 1) { m.cd = d.cd; m.act = 1; m.inv = 1.5; m.dash = 1.5; m.hp = Math.min(m.max, m.hp + m.max * 0.03); this.emit('roar', { m }); for (let i = 0; i < 4; i++) this.spawn('bat', m.path, { dist: Math.max(0.1, m.dist + 0.4 - i * 0.35), hpM: m.hpM * 0.8, bounty: 2, lane: this.R.range(-0.3, 0.3) }).pop = 0.4; } break;
      case 'toast': if (m.cd <= 0 && m.dist > 1) { const L = this.heroes.filter((h) => hyp(h.x - m.x, h.z - m.z) < 4.2 && !(h.guard > 0)); if (L.length) { m.cd = d.cd; m.act = 1; this.stun(m, 0.9); this.emit('roar', { m }); this.R.shuffle(L).slice(0, 3).forEach((h, i) => this.after(0.35 + i * 0.16, () => !m.dead && this.enemyShot(m, h, 'toast', 'burn', 2.6))); } else m.cd = 0.8; } break;
      case 'consent': {
        const q = m.hp / m.max; if (q < 0.75 - m.phase * 0.25) { m.phase++; m.act = 1; this.emit('roar', { m, all: 1 }); if (m.phase === 2) { for (const h of this.heroes) if (this.R() < 0.6) { h.guard = 0; this.disable(h, 'jam', 9); } } else for (let i = 0; i < 4; i++) this.spawn(m.phase === 1 ? 'popup' : 'spam', m.path, { dist: Math.max(0.1, m.dist + 0.8 - i * 0.4), hpM: m.hpM * 0.55, bounty: 3, lane: this.R.range(-0.24, 0.24) }).pop = 0.4; }
        if (m.cd <= 0) { const L = this.heroes.filter((h) => !(h.guard > 0)); if (L.length) { m.cd = d.cd * (1 - m.phase * 0.12); m.act = 1; this.emit('consent', { m }); this.R.shuffle(L).slice(0, 2 + m.phase).forEach((h) => this.disable(h, 'jam', 7)); } } break;
      }
    }
  }
  closestHero(m, r) { let b = null, bd = r; for (const h of this.heroes) if (!(h.guard > 0)) { const e = hyp(h.x - m.x, h.z - m.z); if (e < bd) { bd = e; b = h; } } return b; }
  enemyShot(m, h, model, kind, t) { const s = this.shot({ kind: 'enemy', m: model, T: 0.7, tx: h.x, tz: h.z, arc: 1.2, hero: h, dis: kind, dt: t }); s.x = s.sx = m.x; s.z = s.sz = m.z; s.y = s.sy = 0.7 + m.y; this.emit('enemyshot', { m, h }); }

  actHeroes() {
    for (const h of this.heroes) {
      h.t += DT; h.atk += DT; if (h.guard > 0) h.guard -= DT; if (h.stun > 0) { h.stun -= DT; h.on = 0; if (h.stun <= 0) this.emit('recover', { h }); continue; } if (h.jam > 0) { h.jam -= DT; h.on = 0; if (h.jam <= 0) this.emit('unjam', { h }); continue; }
      const s = h.s, k = s.kind; h.cd -= DT * s.rateM;
      if (k === 'bolt' || k === 'multi' || k === 'lob' || k === 'line' || k === 'chain' || k === 'ray' || k === 'well') { h.next = h.cd / s.rateM; if (h.cd <= 0) { const t = this.target(h); if (t) { h.cd += 1 / s.rate; if (h.cd < 0) h.cd = 0; this.fire(h, t); } else h.cd = 0; } else if (h.cd < 0.25) { const t = this.target(h); if (t) h.aim = Math.atan2(t.x - h.x, t.z - h.z); } }
      if (k === 'well' && s.abduct) { h.pulse -= DT * s.rateM; if (h.pulse <= 0) { const c = this.mobs.filter((m) => this.hits(h, m) && this.inRange(h, m) && !m.boss && !m.giga && m.lift <= 0 && m.dist > 3 && m.type !== 'egg' && !m.d.loot).sort((a, b) => b.hp - a.hp)[0]; if (c && this.cc > 0.5) { h.pulse = s.abduct; c.lift = 1.3; c.liftH = h; h.atk = 0; this.emit('abduct', { h, m: c }); } else h.pulse = 0.5; } }
      else if (k === 'spin') { if (h.cd <= 0) { let any = false; this.near(h.x, h.z, s.range, () => (any = true), false); if (any) { h.cd += 1 / s.rate; if (h.cd < 0) h.cd = 0; this.fire(h, h); } else h.cd = 0; } }
      else if (k === 'eat') { if (h.digest > 0) { h.digest -= DT; h.full = 1; if (s.acid) { h.cd2 = (h.cd2 || 0) - DT; if (h.cd2 <= 0) { const t = this.target(h); h.cd2 = 1.1; if (t) this.shot({ kind: 'lob', m: 'potion', h, T: 0.45, tx: t.x, tz: t.z, arc: 0.8, acid: 1, dmg: 0, type: 'poison' }); } } } else { h.full = 0; const t = this.target(h); if (t) { h.atk = 0; h.aim = Math.atan2(t.x - h.x, t.z - h.z); this.fire(h, t); } } }
      else if (k === 'cone') this.cone(h); else if (k === 'beam') this.beam(h); else if (k === 'blizzard') { h.on = 0; h.cd2 = (h.cd2 || 0) - DT; const go = h.cd2 <= 0; if (go) h.cd2 = 0.25; this.near(h.x, h.z, s.range, (m) => { h.on = 1; if (!m.d.noslow) m.aslow = Math.max(m.aslow, s.slow * (m.boss ? 0.55 : 1)); m.chill = Math.max(m.chill, 0.5); if (go) this.hurt(m, s.dps * 0.25 * s.dmgM * s.rateM, 'ice', h, { dot: 1, noReact: 1 }); }); if (go && h.on) h.atk = 0; }
      else if (k === 'time') {
        const c = []; this.near(h.x, h.z, s.range, (m) => { c.push(m); m.aslow = Math.max(m.aslow, s.slow * (m.boss ? 0.7 : 1) * (h.syn ? 1.2 : 1)); this.hurt(m, s.dps * DT * s.dmgM, 'magic', h, { dot: 1, noReact: 1 }); }); h.on = c.length ? 1 : 0;
        if (s.every) { h.pulse -= DT * Math.min(1.6, s.rateM); if (h.pulse <= 0) { if (c.length) { h.pulse = s.every; h.atk = 0; if (s.rewind) { for (const m of c) this.push(m, s.rewind); this.emit('rewind', { h, r: s.range }); } else { for (const m of c) this.stun(m, m.boss ? s.stop * 1.1 : s.stop); this.emit('stop', { h, r: s.range }); } } else h.pulse = 0.4; } }
      } else if (k === 'aura') { if (s.dance) { h.pulse -= DT; if (h.pulse <= 0) { const c = []; this.near(h.x, h.z, s.range, (m) => c.push(m)); if (c.length) { h.pulse = s.every; h.atk = 0; for (const m of c) if (m.boss) this.stun(m, s.dance); else m.dance = Math.max(m.dance, (m.giga ? s.dance * 0.6 : s.dance) * this.cc); this.emit('dance', { h, r: s.range }); } else h.pulse = 0.4; } } }
      else if (k === 'income' && this.phase === 'wave') {
        const mul = (h.syn ? 1.5 : 1) * (1 + s.aRate * 0.6) * (this.crazy ? 12 : 1); h.pulse -= DT; h.on = 1;
        if (h.pulse <= 0) { h.pulse = s.every; let n = s.pay || 0; if (s.crypto) { const r = this.R(); n = r < 0.34 ? 0 : r < 0.7 ? 24 : r < 0.9 ? 62 : r < 0.98 ? 150 : 777; } n = Math.round(n * mul); h.atk = 0; h.earned += n; if (n) this.earn(n, 1); this.emit('income', { h, n, moon: n > 500 * mul * 0.9 }); }
        if (s.exit) { h.exitT += DT; if (h.exitT >= s.exitT) { h.exitT = 0; const n = Math.round(s.exit * mul); this.earn(n, 1); h.earned += n; h.atk = 0; this.emit('income', { h, n, exit: 1 }); } }
      } else if (k === 'income') h.on = 0;
    }
  }
  cone(h) {
    const s = h.s; let t = h.tgt; if (!t || t.dead || !this.hits(h, t) || !this.inRange(h, t)) { t = this.target(h); h.tgt = t; } if (!t) { h.on = 0; h.ramp = Math.max(0, h.ramp - DT * 2); return; }
    h.on = 1; h.atk = 0; const a = Math.atan2(t.x - h.x, t.z - h.z); let dA = (a - h.aim) % TAU; if (dA > PI) dA -= TAU; if (dA < -PI) dA += TAU; h.aim += clamp(dA, -DT * 7, DT * 7); h.ramp = Math.min(1, h.ramp + DT / (s.rampT || 3)); h.cd2 = (h.cd2 || 0) - DT; if (h.cd2 > 0) return; h.cd2 = 0.1;
    const p = s.dps * 0.1 * s.dmgM * s.rateM * (s.ramp ? 1 + (s.ramp - 1) * h.ramp : 1); for (const m of this.mobs.slice()) if (this.hits(h, m) && this.inRange(h, m)) { let q = (Math.atan2(m.x - h.x, m.z - h.z) - h.aim) % TAU; if (q > PI) q -= TAU; if (q < -PI) q += TAU; if (Math.abs(q) < s.arc + 0.1) { this.hurt(m, p, 'fire', h, { dot: 1 }); this.burn(m, s.burn * s.dmgM, s.burnT, h); if (s.melt) { m.melt = s.melt; m.meltT = s.meltT; } } }
    if (s.scorch) { h.cd3 = (h.cd3 || 0) - 0.1; if (h.cd3 <= 0) { h.cd3 = 0.9; this.zone('fire', t.x, t.z, 0.7, 3, { dps: s.scorch * s.dmgM, h }); } }
  }
  beam(h) {
    const s = h.s, n = s.n || 1; h.beams = h.beams.filter((b) => !b.m.dead && this.hits(h, b.m) && this.inRange(h, b.m)); if (h.beams.length < n) { const sk = new Set(h.beams.map((b) => b.m)); while (h.beams.length < n) { const t = this.target(h, sk); if (!t) break; sk.add(t); h.beams.push({ m: t, r: 0 }); } }
    if (!h.beams.length) { h.on = 0; return; } h.on = 1; h.atk = 0; h.aim = Math.atan2(h.beams[0].m.x - h.x, h.beams[0].m.z - h.z); h.cd2 = (h.cd2 || 0) - DT; const go = h.cd2 <= 0; if (go) h.cd2 = 0.1;
    for (const b of h.beams.slice()) { b.r = Math.min(1, b.r + DT / s.rampT); if (!go) continue; const p = s.dps * 0.1 * s.dmgM * s.rateM * (1 + (s.ramp - 1) * b.r) * (h.syn ? 1.1 : 1); if (s.line) this.ray(h, h.aim, s.range, s.line * 0.6, (m) => this.hurt(m, p * (m === b.m ? 1 : 0.7), 'magic', h, { dot: 1 })); else this.hurt(b.m, p, 'magic', h, { dot: 1 }); }
  }

  moveShots() {
    const S = this.shots; let w = 0;
    for (let i = 0; i < S.length; i++) {
      const s = S[i]; s.t += DT; let alive = true; const h = s.h;
      if (s.kind === 'bolt') {
        const m = s.tgt; if (m && !m.dead) { s.tx = m.x; s.ty = m.y + 0.32 * m.size; s.tz = m.z; } else if (s.tx === undefined) alive = false;
        if (alive) { const dx = s.tx - s.x, dy = s.ty - s.y, dz = s.tz - s.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), st = s.spd * DT; if (d <= st + 0.08) { this.land(s); if (s.back === 1 && !h.gone) { s.back = 2; s.kind = 'return'; s.seen = new Set([s.tgt]); s.t = 0; } else alive = false; } else { s.x += (dx / d) * st; s.y += (dy / d) * st; s.z += (dz / d) * st; s.vx = dx / d; s.vy = dy / d; s.vz = dz / d; } }
      } else if (s.kind === 'return') {
        const dx = h.x - s.x, dz = h.z - s.z, d = Math.hypot(dx, dz), st = s.spd * DT; if (d < 0.25 || h.gone) alive = false; else { s.x += (dx / d) * st; s.z += (dz / d) * st; s.y += (0.55 - s.y) * 0.1; s.vx = dx / d; s.vz = dz / d; this.near(s.x, s.z, 0.3, (m) => { if (!s.seen.has(m)) { s.seen.add(m); this.hurt(m, s.dmg * 0.7, s.type, h, { heavy: 1 }); } }); }
      } else if (s.kind === 'lob' || s.kind === 'enemy') {
        const u = Math.min(1, s.t / s.T); const px = s.x, py = s.y, pz = s.z; s.x = s.sx + (s.tx - s.sx) * u; s.z = s.sz + (s.tz - s.sz) * u; s.y = s.sy * (1 - u) + 0.05 * u + s.arc * 4 * u * (1 - u); s.vx = s.x - px; s.vy = s.y - py; s.vz = s.z - pz; if (u >= 1) { alive = false; this.land(s); }
      } else if (s.kind === 'line') {
        const st = s.spd * DT; if (s.giant && s.go >= s.reach) { const dx = h.x - s.x, dz = h.z - s.z, d = Math.hypot(dx, dz); if (d < 0.3 || h.gone) alive = false; else { s.vx = dx / d; s.vz = dz / d; s.x += s.vx * st; s.z += s.vz * st; } } else { const sl = s.giant ? Math.max(0.25, 1 - s.go / s.reach) + 0.15 : 1; s.x += s.vx * st * sl; s.z += s.vz * st * sl; s.go += st * sl; if (!s.giant && s.go >= s.reach) alive = false; }
        s.y = 0.4; if (alive) { const r = s.giant ? 0.5 : 0.2; for (const m of this.mobs) if (!m.dead && !m.hidden) { const last = s.seen.get(m); if (last !== undefined && (!s.giant || s.t - last < 0.24)) continue; if (hyp(m.x - s.x, m.z - s.z) < r + m.r) { s.seen.set(m, s.t); this.hurt(m, s.dmg, s.type, h, { small: s.giant }); this.emit('cut', { m }); } } }
      }
      if (alive) S[w++] = s;
    }
    S.length = w;
  }
  land(s) {
    const h = s.h, b = h?.s, m = s.tgt;
    if (s.kind === 'enemy') { this.emit('ehit', { s, x: s.tx, z: s.tz, dis: s.dis }); if (!s.hero.gone) this.disable(s.hero, s.dis, s.dt); return; }
    if (s.well) { const z = this.zone('well', s.tx, s.tz, b.wr, b.wt, { h, dps: b.dps * b.dmgM, pull: b.pull, devour: b.devour }); this.emit('well', { z }); return; }
    if (s.acid) { this.zone('acid', s.tx, s.tz, 0.75, 2.6, { h, dps: b.acid * b.dmgM }); this.emit('splat', { x: s.tx, z: s.tz, type: 'acid' }); return; }
    if (s.kind === 'lob') {
      if (h.d.zone) { this.zone(b.zone || h.d.zone, s.tx, s.tz, b.zr, b.zt, { h, dps: b.dps * b.dmgM }); this.emit('splat', { x: s.tx, z: s.tz, type: b.zone || h.d.zone }); this.boom(s.tx, s.tz, b.zr, b.dps * b.dmgM * 0.6, 'poison', h, { flat: 1 }); return; }
      const small = s.mini; this.emit('impact', { x: s.tx, z: s.tz, r: small ? 0.55 : b.splash, h, nuke: s.m === 'nuke', small }); this.boom(s.tx, s.tz, small ? 0.6 : b.splash, s.dmg, 'phys', h, { heavy: 1, air: false, stun: small ? 0 : b.stun });
      if (b.bomblets && !small) for (let i = 0; i < b.bomblets; i++) { const a = (i / b.bomblets) * TAU + s.seed * 6, q = this.shot({ kind: 'lob', m: 'bomblet', h, T: 0.42, tx: s.tx + Math.sin(a) * 0.75, tz: s.tz + Math.cos(a) * 0.75, arc: 0.55, dmg: b.bdmg * b.dmgM, type: 'phys', mini: 1 }); q.x = q.sx = s.tx; q.z = q.sz = s.tz; q.y = q.sy = 0.1; }
      return;
    }
    // homing bolts
    const dead = !m || m.dead; this.emit('hit', { s, m, x: s.tx, y: s.ty, z: s.tz, h });
    if (b.splash) { this.boom(s.tx, s.tz, b.splash, s.dmg, s.type, h, { slow: b.slow, slowT: b.slowT, freeze: b.freeze }); return; } if (dead) return;
    if (b.exec && m.hp < m.max * b.exec && !m.boss) s.dmg = m.hp * 3;
    this.hurt(m, s.dmg, s.type, h, { heavy: h.d.heavy, small: h.d.small || s.small, sure: b.sure });
    if (m.dead) return; if (b.burn) this.burn(m, b.burn * b.dmgM, b.burnT, h); if (b.slow) this.slow(m, b.slow, b.slowT); if (b.melt) { m.melt = b.melt; m.meltT = b.meltT; } if (b.stun) this.stun(m, b.stun);
    if (b.puddle && this.R() < 0.1 && this.zones.length < 40) this.zone('tahini', m.x, m.z, 0.6, 2.6, { h, slow: 0.4 });
  }
  moveUnits() {
    const U = this.units; let w = 0;
    for (let i = 0; i < U.length; i++) {
      const u = U[i], h = u.h; let alive = true; u.t += DT;
      if (u.kind === 'bee') {
        const s = h.s; if (h.gone) continue; u.cd -= DT * s.rateM; const idle = h.stun > 0 || h.jam > 0;
        if (!u.tgt || u.tgt.dead || u.tgt.hidden || !this.inRange(h, u.tgt, s.range + 0.5) || idle) { u.tgt = null; if (!idle) { const c = this.mobs.filter((m) => this.hits(h, m) && this.inRange(h, m)); if (c.length) { c.sort((a, b) => this.score(h, b) - this.score(h, a)); u.tgt = c[(u.i * (u.hornet ? 1 : 2)) % Math.min(c.length, u.hornet ? 3 : 5)]; } } }
        const a = u.t * (u.hornet ? 2.2 : 3.1) + (u.i / u.n) * TAU, q = u.tgt; let gx, gz, gy; if (q) { gx = q.x + Math.sin(a * 2.3) * 0.22; gz = q.z + Math.cos(a * 2.9) * 0.2; gy = q.y + 0.42 * q.size + Math.sin(a * 3) * 0.1; } else { gx = h.x + Math.sin(a) * 0.62; gz = h.z + Math.cos(a) * 0.5; gy = 1.05 + Math.sin(a * 1.7) * 0.15; }
        const dx = gx - u.x, dz = gz - u.z, d = Math.hypot(dx, dz) || 1, v = Math.min(d * 7, u.hornet ? 4.6 : 4); u.vx += ((dx / d) * v - u.vx) * 0.14; u.vz += ((dz / d) * v - u.vz) * 0.14; u.x += u.vx * DT; u.z += u.vz * DT; u.y += (gy - u.y) * 0.1; if (Math.hypot(u.vx, u.vz) > 0.2) u.yaw = Math.atan2(u.vx, u.vz);
        if (q && u.cd <= 0 && hyp(q.x - u.x, q.z - u.z) < 0.45 + q.r) { u.cd = 1 / s.hits; let dm = s.dmg * s.dmgM; if (s.exec && !q.boss && q.hp < q.max * s.exec) dm = q.hp * 5; this.hurt(q, dm, 'phys', h, { small: !u.hornet }); if (s.poison) this.poison(q, s.poison * s.dmgM, s.poisonT, h); this.emit('sting', { u, m: q }); h.atk = Math.min(h.atk, 0.3); }
      } else if (u.kind === 'ghost') {
        if (u.wait > 0) { u.wait -= DT; if (u.wait <= 0) this.emit('raise', { u }); } else { u.dist -= DT * (u.big ? 1.7 : 2.3); if (u.dist < 0.3 || u.t > u.life) alive = false; const p = this.map.paths[u.path].at(u.dist, PATHBUF); u.x = p[0]; u.z = p[1]; u.yaw = Math.atan2(-p[2], -p[3]); let hit = false; this.near(u.x, u.z, 0.22, () => (hit = true)); if (hit || !alive) { alive = false; if (hit) { const s = h.s || h.base, g = (h.base.gdmg || 60) * (s.dmgM || 1), r = h.base.gr || 0.8; this.emit('ghostboom', { x: u.x, z: u.z, r, big: u.big }); this.boom(u.x, u.z, r, g, 'magic', h, { slow: h.base.gslow, slowT: 2 }); } } }
      } else if (u.kind === 'duck') {
        if (u.y > 0) { u.y -= DT * 15; if (u.y <= 0) { u.y = 0; u.squash = 1; this.emit('ducks', { x: u.x, z: u.z }); this.boom(u.x, u.z, 1.35, this.spellPow() * 1.5 * u.k, 'phys', null, { flat: 1, stun: 0.6, heavy: 1, sure: 1 }); u.t = 0; } } else { u.squash = Math.max(0, u.squash - DT * 3); if (u.t > 0.35) { u.dist -= DT * 2.6; const p = this.map.paths[u.path].at(u.dist, PATHBUF); u.x = p[0]; u.z = p[1]; u.yaw = Math.atan2(-p[2], -p[3]); this.near(u.x, u.z, 0.75, (m) => { if (!m.boss) { if (!m.giga) { m.dist = Math.min(m.dist, Math.max(0.05, u.dist - 0.35)); this.locate(m); } } if (!u.seen.has(m)) { u.seen.add(m); this.hurt(m, this.spellPow() * 0.9 * u.k, 'phys', null, { heavy: 1, sure: 1 }); this.emit('squeak', { u }); } }); } if (u.t > u.life || u.dist < 0.4) { alive = false; this.emit('duckend', { x: u.x, z: u.z }); this.boom(u.x, u.z, 1.4, this.spellPow() * 1.1 * u.k, 'phys', null, { flat: 1, sure: 1 }); } }
      }
      if (alive) U[w++] = u;
    }
    U.length = w;
  }
  actZones() {
    const Z = this.zones; let w = 0;
    for (let i = 0; i < Z.length; i++) {
      const z = Z[i]; z.t -= DT; z.k -= DT; const go = z.k <= 0; if (go) z.k = 0.2;
      if (z.type === 'well') { this.near(z.x, z.z, z.r, (m) => { if (m.d.noslow && !m.freeze) m.aslow = Math.max(m.aslow, 0.2); else m.aslow = Math.max(m.aslow, m.boss ? 0.25 : 0.6); const dx = m.x - z.x, dz = m.z - z.z, ahead = dx * m.dx + dz * m.dz; if (ahead > -0.1) this.push(m, z.pull * DT * (m.boss ? 1 : 1.6)); if (go) { if (z.devour && !m.boss && !m.giga && m.hp < m.max * z.devour) { this.emit('devour', { m, z }); m.noDomino = 1; this.hurt(m, m.hp * 9, 'magic', z.h, { sure: 1, dot: 1 }); } else this.hurt(m, z.dps * 0.2, 'magic', z.h, { dot: 1 }); } }); }
      else if (go) this.near(z.x, z.z, z.r, (m) => {
        if (z.type === 'poison' || z.type === 'alch') this.poison(m, z.dps, 1.1, z.h); else if (z.type === 'acid') { this.hurt(m, z.dps * 0.2, 'poison', z.h, { dot: 1 }); m.melt = Math.max(m.melt, 0.5); m.meltT = 1; } else if (z.type === 'fire') { this.hurt(m, z.dps * 0.2, 'fire', z.h, { dot: 1 }); this.burn(m, z.dps * 0.4, 1, z.h); } else if (z.type === 'tahini') this.slow(m, z.slow, 0.5);
      }, z.type !== 'tahini' && z.type !== 'fire');
      if (z.t > 0) Z[w++] = z;
    }
    Z.length = w;
  }
}
