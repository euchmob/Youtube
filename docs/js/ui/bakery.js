// The bakery: where chocolate turns into strength that stays. A training ground shows every form you have ever unlocked, alive.
import { h, ic, line, heroPic, load, scroller, kick, clear } from './dom.js';
import { L, num, tr } from '../core/lang.js';
import { PERKS, LESSON, MASTERY, masteryOf } from '../data/meta.js';
import { HEROES, HERO_IDS, START, NODES, node, nameOf } from '../data/heroes.js';
import { MOBS, MOB_IDS } from '../data/mobs.js';
import { ARENAS } from '../data/levels.js';
import { Game } from '../sim/game.js';
import { dropHero, setupHero } from '../sim/heroes.js';
import { kitOf } from '../sim/kits.js';
import { tx, tz } from '../sim/board.js';
import { spots } from './demo.js';
import { KIC } from './battle.js';
import { treeMap } from './upgrade.js';

export const PERK_IC = { gold: 'coins', lives: 'oven', dmg: 'swords', rate: 'bolt', trade: 'tag', spell: 'hour', spellpow: 'wand', calm: 'shield', luck: 'clover', reroll: 'dice', sell: 'bag', start: 'cards', scout: 'spy', chips: 'chip', second: 'heart' };
const ODD = ['digger', 'fisher', 'cotton', 'captcha', 'incognito', 'cupcake', 'thief', 'raven', 'magpie', 'knight', 'wizard'], PAL = { panda: ['foxy', 'boom'], hamster: ['foxy'] };

// a quiet corner of the sugar kingdom where one hero shows what it can do
class Yard {
  constructor(S, id, path) {
    this.S = S; this.hp = 1; this.far = 0; this.g = new Game({ mode: 'demo', map: ARENAS[1], seed: 77, world: 1, deck: HERO_IDS, gold: 1e9, lives: 1e6, wait: 0, bake: S.kitFor().bake, waves: (n) => this.wave(n) }); this.g.auto = true;
    this.at = spots(this.g).filter(([c, r]) => c > 3 && c < 12 && r > 1 && r < 7)[0] || [7, 4]; const b = [0, 0, 0, 0, 0], hx = tx(this.at[0]), hz = tz(this.at[1]); let vx = 0, vz = 0; for (const P of this.g.paths) for (let q = 0; q < P.len; q += 0.25) { P.at(q, b); const x = b[0] - hx, z = b[1] - hz, l = Math.hypot(x, z); if (l < 2.6 && l > 0.1) { vx += x / l; vz += z / l; } } this.yaw = Math.atan2(vx, vz) + 0.45; this.show(id, path); this.g.startWave(); for (let i = 0; i < 60 * 6; i++) this.g.step(); this.g.ev.length = 0;
  }
  wave(n) { const H = HEROES[this.id || 'foxy'], can = MOB_IDS.filter((m) => !MOBS[m].boss && !ODD.includes(m) && MOBS[m].spd > 0.4 && (H.air || H.support || !MOBS[m].fly) && (MOBS[m].res?.[H.k] ?? 1) >= 0.9), like = can.filter((m) => MOBS[m].t.some((t) => H.good.includes(t))), a = like.length ? like[n % like.length] : 'slime', b = can[(n * 7) % can.length], K = (m) => (this.hp * 26) / MOBS[m].hp; return { w: n, groups: [{ type: a, n: 5, gap: 1.3, hp: K(a), delay: 0, bounty: 0 }, { type: b, n: 5, gap: 1.2, hp: K(b), delay: 5, bounty: 0 }], purse: 0 }; }
  show(id, path) { const g = this.g; for (const h of [...g.heroes]) g.sell(h); this.id = id; const [c, r] = this.at; this.h = g.place(id, c, r); if (path) this.form(path); const sx = Math.sin(this.yaw), sz = Math.cos(this.yaw), side = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([x, y]) => [x, y, Math.abs((x * sx + y * sz) / Math.hypot(x, y) + 0.4)]).sort((a, b) => a[2] - b[2]); /* helpers stand beside, never in front */ for (const p of PAL[id] || []) { const q = side.find(([x, y]) => g.canPlace(c + x, r + y)); if (q) g.place(p, c + q[0], r + q[1]); } this.hp = [1, 2.6, 7, 26][path.length]; }
  form(path) { const g = this.g, h = this.h; dropHero(g, h, true); h.path = path; h.kit = kitOf(h.id, path); h.mode = h.kit.mode0; h.beams.length = 0; h.T = {}; setupHero(g, h); g.recalc(); this.hp = [1, 2.6, 7, 26][path.length]; }
  tick() { const g = this.g; g.lives = 1e6; g.gold = 1e9; if (g.phase === 'over') g.phase = 'build'; if (g.phase === 'build') { this.hp = Math.max(0.6, Math.min(400, this.hp * (this.far > 0.8 ? 0.72 : this.far < 0.5 ? 1.3 : 1))); this.far = 0; g.startWave(); } for (const m of g.mobs) if (!m.dead) this.far = Math.max(this.far, m.d / m.P.len); }
}

export const bakeryScreen = (o = {}) => (app) => {
  const S = app.save, d = S.d, T = app.stage, can = (id) => S.has(id) && [0, 1, 2, 3].some((i) => !S.learned(id, i) && LESSON[i] <= d.chips), best = (id) => { const s = NODES.filter((p, i) => S.seen(id, i)).sort((a, b) => b.length - a.length); return s[0] || ''; }; const scr = { heavy: true, music: 'bakery' };
  let id = o.id && S.has(o.id) ? o.id : d.deck.find(can) || S.heroes.find(can) || d.deck[0] || 'foxy', path = best(id), yard, tab = o.tab || 'heroes';
  scr.load = async (step) => { yard = scr.yard = new Yard(S, id, path); await Promise.all([load('icons', ...S.heroes.map((x) => 'h-' + x)), T.open({ game: yard.g, w: 1, seed: 62, heroes: [...new Set([id, ...S.heroes, ...(PAL[id] || [])])], mobs: ['slime', 'gummy', 'donut'].filter((m) => MOBS[m]), mute: true }, step)]); T.on.frame = () => yard.tick(); T.free = true; T.speed = 1; app.options(); };
  // ---- heroes
  const list = scroller(h('div.blist'), 'y'), chips = h('span.num', num(d.chips)), panel = h('div.bpan.paper'), plate = h('div.bplate'), mapBox = h('div.bmap'), room = h('div.bt', plate, mapBox), perks = scroller(h('div.perks'), 'y'), tabs = h('div.tabs', [['heroes', L('דמויות', 'Heroes')], ['perks', L('מתכונים', 'Recipes')]].map(([k, t]) => h('button', { 'data-t': k, click: () => { tab = k; app.audio.play('tick'); show(); } }, t, h('i.dt'))));
  const dots = () => { const c = d.chips; tabs.children[0].classList.toggle('new', S.heroes.some(can)); tabs.children[1].classList.toggle('new', PERKS.some((p) => S.perk(p.id) < p.max && p.cost[S.perk(p.id)] <= c)); chips.textContent = num(c); };
  const drawList = () => { const y = list.scrollTop; clear(list); HERO_IDS.forEach((x, i) => { const open = S.has(x), e = h('button.bh' + (open ? '' : '.shut') + (x === id ? '.on' : ''), { style: { '--c': HEROES[x].col }, click: () => { if (!open) { kick(e, 'no'); app.audio.play('error', { vol: 0.5 }); app.toast('lock', L(`מצטרף אחרי שלב ${i - START + 1}`, `Joins after level ${i - START + 1}`), L('מנצחים שלב, מקבלים דמות', 'Win a level, get a hero')); return; } pick(x); } }, heroPic(x), open ? h('b.num', masteryOf(d.hero[x]?.xp || 0)) : ic('lock'), can(x) ? h('i.cn') : null); list.append(e); }); list.scrollTop = y; };
  const drawPlate = (p, known = true) => { const n = p && node(id, p); clear(plate).append(h('b', known ? (n ? [n[0], ' ', tr(n[1])] : tr(HEROES[id].n)) : '???'), h('span', known ? (n ? tr(n[2]) : tr(HEROES[id].d)) : L('עוד לא גיליתם את הצורה הזאת. משדרגים בקרב כדי לחשוף אותה.', 'Not discovered yet. Upgrade in battle to reveal it.'))); kick(plate, 'pop'); };
  const drawTree = () => { room.className = 'bt th-' + id; clear(mapBox).append(treeMap(id, { path, live: 1, seen: (i) => S.seen(id, i), tap: (p, known, e) => { if (!known) { kick(e, 'no'); app.audio.play('error', { vol: 0.4 }); drawPlate(p, false); return; } if (p === path) return; path = p; yard.form(p); look(); app.audio.play(p.length === 3 ? 'ult' : 'upgrade', { vol: 0.7 }); drawTree(); drawPlate(p); } })); };
  const bar = (xp) => { const l = masteryOf(xp), a = MASTERY[l - 1], b = MASTERY[l]; return [l, b ? (xp - a) / (b - a) : 1, b ? `${num(xp)}/${num(b)}` : L('הכי גבוה!', 'Max!')]; };
  const drawPanel = () => {
    const H = HEROES[id], xp = d.hero[id]?.xp || 0, [l, f, t] = bar(xp); clear(panel); panel.style.setProperty('--c', H.col);
    panel.append(h('div.bhd', h('div', h('h2', tr(H.n)), h('small', ic(KIC[H.k]), tr(H.role))), h('div.mas', { style: { '--f': f } }, h('b.num', l), h('i'))), h('div.masl', h('span', L(`שליטה ${l}`, `Mastery ${l}`), l > 1 ? L(` · נזק ${'\u2066'}+${((l - 1) * 2.5).toFixed(1).replace('.0', '')}%\u2069`, ` · +${((l - 1) * 2.5).toFixed(1).replace('.0', '')}% damage`) : ''), h('span.num', t)),
      ...H.p.map((p, i) => { const got = S.learned(id, i), pay = LESSON[i], e = h('button.les' + (got ? '.got' : pay <= d.chips ? '' : '.poor'), { click: () => { if (S.learned(id, i)) return; if (!S.learn(id, i)) { kick(e, 'no'); app.audio.play('error', { vol: 0.5 }); app.toast('chip', L(`חסרים ${num(pay - d.chips)} שוקולד`, `${num(pay - d.chips)} more chocolate needed`), L('כל משחק נותן שוקולד, גם אם מפסידים', 'Every game gives chocolate, even a loss')); return; } yard.g.bake = S.kitFor().bake; app.audio.play('buy'); app.audio.play('unlock', { vol: 0.7, wait: 0.12 }); T.X?.morph(yard.h); T.V?.st(yard.h) && (T.V.st(yard.h).sv = 3); drawPanel(); drawList(); dots(); kick(panel.children[2 + i], 'yes'); } }, h('i.em', p[0]), h('span', h('b', tr(p[1])), h('small', tr(p[2]))), got ? h('span.stamp', line('check')) : h('span.pr', ic('chip'), h('span.num', pay))); return e; }));
  };
  const pick = (x) => { if (x === id) return; id = x; path = best(id); yard.show(id, path); app.audio.play('place', { vol: 0.6 }); drawList(); drawTree(); drawPlate(path); drawPanel(); look(); };
  // ---- recipes
  const drawPerks = () => { const y = perks.scrollTop; clear(perks).append(...PERKS.map((p, i) => { const l = S.perk(p.id), full = l >= p.max, pay = p.cost[l], e = h('button.perk' + (full ? '.full' : pay <= d.chips ? '' : '.poor'), { style: { '--r': ((i * 31) % 5) * 0.35 - 0.7 + 'deg' }, click: () => { if (S.perk(p.id) >= p.max) { app.audio.play('tick'); return; } if (!S.buy(p.id)) { kick(e, 'no'); app.audio.play('error', { vol: 0.5 }); return; } app.audio.play('buy'); app.audio.play('twinkle', { vol: 0.6, wait: 0.1 }); drawPerks(); dots(); kick(perks.children[i], 'yes'); } }, h('span.pin', ic(PERK_IC[p.id]), h('b', tr(p.n)), h('p', tr(p.d))), h('span.pips', p.cost.map((_, k) => h('i' + (k < l ? '.on' : '')))), full ? h('span.pr.mx', L('מושלם!', 'Perfect!')) : h('span.pr', ic('chip'), h('span.num', num(pay)))); return e; })); perks.scrollTop = y; };
  const show = () => { const H = tab === 'heroes'; for (const e of tabs.children) e.classList.toggle('on', e.dataset.t === tab); scr.el.classList.toggle('per', !H); if (H) { drawList(); drawPanel(); } else drawPerks(); dots(); };
  const look = () => { const a = app.box(list), b = app.box(panel), c = app.box(plate), rtl = a[0] > app.W / 2, l = rtl ? b[0] + b[2] : a[0] + a[2], r = rtl ? app.W - a[0] : app.W - b[0]; T.focus(yard.h, [l, r, 46 * app.k, Math.max(0, app.H - c[1] - 10 * app.k)], 5.2); };
  scr.el = h('div.bak', h('div.bar', h('button.rb.cream', { click: () => scr.back() }, line('back', 'dir')), h('h1', L('המאפייה', 'Bakery')), tabs, h('span.chip', ic('chip'), chips)), list, room, panel, perks);
  scr.enter = () => { T.R.yaw = T.R.to.yaw = yard.yaw; T.on.touch = () => { T.R.auto = 0; }; T.on.poke = null; T.on.hero = T.on.mob = null; T.on.gold = null; show(); drawTree(); drawPlate(path); T.R.auto = 0.07; const on = list.querySelector('.on'); if (on) list.scrollTop = on.offsetTop - list.clientHeight / 2 + on.offsetHeight / 2; };
  scr.resize = () => look(); scr.leave = () => { T.R.auto = 0; T.back = null; T.on = { event: T.on.event }; }; scr.back = () => app.home(); void nameOf; return scr;
};
