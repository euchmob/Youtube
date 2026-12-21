// Everything around a battle: HUD, touch controls, hero panel, chaos cards, boss entrance, pause and results.
import { h, icon, kick, clear, wait } from './dom.js';
import { t, tr, S, COOKIE, oneOf } from '../data/strings.js';
import { HEROES, HERO_IDS } from '../data/heroes.js';
import { MOBS } from '../data/mobs.js';
import { SPELLS, SPELL_IDS, WORLDS } from '../data/meta.js';
import { CARD } from '../data/cards.js';
import { Game } from '../sim/game.js';
import { COLS, ROWS, tx, tz } from '../sim/path.js';
import { fmt, clamp, hyp } from '../core/util.js';
import { bubbles } from './bubble.js';
import { PITCH, worldsScreen } from './worlds.js';
import { homeScreen } from './home.js';
import { resultScreen } from './result.js';
import { settle } from '../core/rewards.js';
import { settingRows } from './meta.js';
import { Tutor } from './tutor.js';

const SPELL_PIC = { meteor: ['meteor', {}], freeze: ['spikes', {}], chicken: ['chicken', {}], duck: ['duck', {}] }, MODES = ['first', 'last', 'strong', 'close'];
export const battleScreen = (o) => (app) => new Battle(app, o);

class Battle {
  constructor(app, o) {
    this.app = app; this.o = o; this.world = 'view'; this.heavy = true; this.deck = o.mode === 'crazy' ? HERO_IDS.slice() : o.mode === 'daily' ? o.plan.deck : app.save.d.deck.filter((k) => app.save.has(k)).slice(0, 6); this.sel = null; this.drag = null; this.spell = null; this.ptr = new Map(); this.shown = {}; this.speed = 1; this.over = false; this.modal = null; this.lineT = 0; this.quipT = 6; this.lastLine = null; this.lagHp = 1; this.theme = o.mode === 'level' ? o.level >> 2 : o.mode === 'daily' ? o.plan.theme : (Math.random() * 6) | 0; this.music = 'w' + this.theme; this.build();
  }
  start() {
    const { app, o } = this, sv = app.save, m = o.mode, P = o.plan, g = (this.g = new Game({ mode: m, level: m === 'level' ? o.level : 0, mapIndex: m === 'level' ? o.level : m === 'daily' ? P.map : 24, deck: this.deck, seed: m === 'daily' ? P.seed : (Math.random() * 1e9) | 0, perks: m === 'daily' ? {} : sv.d.perks, spells: m === 'level' ? sv.spells(o.level) : m === 'endless' ? sv.spells(Math.max(9, sv.done)) : SPELL_IDS })); if (P) for (const c of P.cards) g.addCard(c); g.ev.length = 0; const v = app.view; v.audio = app.audio; v.load(g, this.theme); v.hooks.event = (e) => this.event(e); this.need = new Set(); this.panelFor = null; this.sel = null; this.over = false; this.lagHp = 1; app.audio.intensity(0); this.fillCards(); this.fillSpells(); this.sync(true); for (const W of g.wild ? [] : g.waves) for (const q of W.groups) this.need.add(q.type); if ((o.level & 3) === 3 || g.wild) app.audio.prepare('boss');
  }
  enter() { this.start(); const sv = this.app.save; this.tutor = this.o.mode === 'level' && this.o.level === 0 && !sv.d.tut ? new Tutor(this) : null; const warm = [...this.need, 'chicken', ...(this.g.wild ? [] : [])]; for (const k of warm) this.app.jobs.push(() => this.app.eng.batch(k)); }
  get v() { return this.app.view; }

  // ---- building the HUD ----------------------------------------------------------
  build() {
    const app = this.app, T = (this.top = h('div.htop', (this.bPause = h('button.rb.violet', { 'aria-label': t('paused'), click: () => this.pause() }, icon('pause'))), h('div.pill.lives', icon('cookie'), (this.eL = h('b.num', '20'))), h('div.pill.gold', icon('coin'), (this.eG = h('b.num', '0'))), h('div.grow'), h('div.pill.wv', h('span', t('wave')), (this.eW = h('b.num', '0')))));
    this.boss = h('div.bossbar.hide', icon('crown'), h('div.grow', (this.eBN = h('b')), h('div.bb', (this.eBL = h('i.lag')), (this.eBH = h('i.hp'))))); this.prev = h('div.prev'); this.spells = h('div.spells'); this.cards = h('div.cards'); this.bSpeed = h('button.rb.speed', { 'aria-label': 'speed', click: () => this.setSpeed((this.speed % 3) + 1) }, h('span.num', '×1'));
    this.bWave = h('button.wavebtn', { click: () => this.callWave() }, h('i.ring'), (this.eWI = h('span.wi', icon('play'))), (this.eWT = h('small.num', t('start')))); this.tools = h('div.tools', this.spells, h('div.grow'), this.bSpeed, this.bWave); this.panel = h('div.panel.hpanel.hide'); this.hint = h('div.hint.hide'); this.shoutE = h('div.shout'); this.comboE = h('div.combo.hide', h('b.num'), h('i')); this.talk = bubbles(app);
    this.bot = h('div.hbot', this.tools, this.cards); this.el = h('div.battle', this.talk.el, T, this.boss, this.prev, this.comboE, this.shoutE, this.hint, this.bot, this.panel);
    const c = app.canvas; this.off = []; const on = (e, k, f, op) => { e.addEventListener(k, f, op); this.off.push(() => e.removeEventListener(k, f, op)); }; on(c, 'pointerdown', (e) => this.down(e)); on(c, 'pointermove', (e) => this.move(e)); on(c, 'pointerup', (e) => this.up(e)); on(c, 'pointercancel', (e) => this.cancelPtr(e)); on(c, 'wheel', (e) => { this.zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); e.preventDefault(); }, { passive: false }); on(window, 'keydown', (e) => this.key(e)); on(document, 'visibilitychange', () => { if (document.hidden && !this.over && this.g.wave > 0) this.pause(true); });
  }
  fillCards() {
    const g = this.g, app = this.app, crazy = this.deck.length > 6; clear(this.cards); this.cards.classList.toggle('many', crazy); this.hc = {}; this.strip = crazy ? h('div.strip') : this.cards; if (crazy) { const s = this.strip, own = (f) => (x) => { if (x.target === s) f(x); }; this.cards.append(s); this.sx = 0; this.fling = 0; s.addEventListener('pointerdown', own((x) => this.cardDown(x, null, s))); s.addEventListener('pointermove', own((x) => this.cardMove(x))); s.addEventListener('pointerup', own((x) => this.cardUp(x))); s.addEventListener('pointercancel', own(() => this.cardEnd())); }
    this.deck.forEach((k, i) => { const cost = h('b.num'), fill = h('i.fill'), e = h('button.hc', { style: { '--c': HEROES[k].col }, 'aria-label': tr(HEROES[k].n) }, app.pic(k, { size: 160 }), fill, h('span.cost', icon('coin'), cost)); e.addEventListener('pointerdown', (x) => this.cardDown(x, k, e)); e.addEventListener('pointermove', (x) => this.cardMove(x)); e.addEventListener('pointerup', (x) => this.cardUp(x)); e.addEventListener('pointercancel', () => this.cardEnd()); this.strip.append(e); this.hc[k] = { e, cost, fill, c: -1, f: -1 }; void i; }); void g;
  }
  fillSpells() { const app = this.app; clear(this.spells); this.sb = {}; for (const id of this.g.spells) { const [m, o] = SPELL_PIC[id], cd = h('i.cd'), n = h('b.num'), e = h('button.spell', { style: { '--c': SPELLS[id].col }, 'aria-label': tr(SPELLS[id].n), click: () => this.tapSpell(id) }, app.pic(m, { size: 128, ...o }), cd, n); this.spells.append(e); this.sb[id] = { e, cd, n, p: -1, s: '' }; } }
  resize() {
    const app = this.app, W = app.w, H = app.hh, q = (e) => e.getBoundingClientRect(), a = q(this.top); let r; if (!this.g) return;
    if (app.land) { const b = q(this.cards), c = q(this.tools), l = Math.min(b.left, c.left), rr = b.left < c.left ? b.right : c.right, right = b.left < c.left ? c.left : b.left; void l; r = { x: rr + 4, y: a.bottom - 6, w: right - rr - 8, h: H - a.bottom + 2 }; } else { const b = q(this.tools); r = { x: 4, y: a.bottom + 30 * app.k, w: W - 8, h: b.top - a.bottom - 34 * app.k }; }
    app.rig.fit(r); this.rect = r; this.placePanel?.(); this.slide(this.sx || 0);
  }

  // ---- every frame ---------------------------------------------------------------
  frame(dt) {
    const g = this.g, v = this.v, app = this.app; this.talk.frame(dt); this.sync(); this.tutor?.frame(dt); if (this.lineT > 0) this.lineT -= dt;
    if (!v.paused && !this.over && !this.modal && g.phase === 'wave') { this.quipT -= dt * v.speed; if (this.quipT <= 0) { this.quipT = 9 + Math.random() * 8; const L = g.heroes.filter((q) => q.kills > 0 && q.stun <= 0 && q.jam <= 0); if (L.length && !this.talk.busy()) this.quip(L[(Math.random() * L.length) | 0]); } if (this.lineT <= 0 && v.cookie.panic > 0.75 && !this.talk.busy()) this.line(g.lives < g.maxLives * 0.3 ? 'low' : 'near', 14); }
    if (this.fling) { this.slide(this.sx + this.fling * dt); this.fling *= Math.exp(-3.6 * dt); if (Math.abs(this.fling) < 14) this.fling = 0; }
    if (this.cineE && !(v.cine > 0.3)) { const n = this.cineE; this.cineE = null; n.classList.add('bye'); this.el.classList.remove('cine'); setTimeout(() => n.remove(), 450); }
    if (this.selH && (this.selH.gone || this.over)) this.closePanel(); if (this.selH) this.syncPanel(); void app;
  }
  set(k, v, f) { if (this.shown[k] !== v) { const o = this.shown[k]; this.shown[k] = v; f(v, o); } }
  sync(force) {
    const g = this.g; if (force) this.shown = {}; const w = g.wave, crazy = g.crazy, S0 = this.set.bind(this);
    S0('l', Math.max(0, g.lives), (x, o) => { this.eL.textContent = x; if (o !== undefined && x < o) kick(this.eL.parentNode, 'ouch'); this.eL.parentNode.classList.toggle('low', x <= g.maxLives * 0.3); }); S0('g', Math.floor(g.gold), (x, o) => { this.eG.textContent = fmt(x); if (o !== undefined && x > o + 14) kick(this.eG.parentNode, 'gain'); }); S0('w', w + '/' + g.nw, () => { this.eW.textContent = g.wild ? w || 1 : `${Math.max(1, w)}/${g.nw}`; });
    for (const k in this.hc) { const c = this.hc[k], p = g.price(k); if (c.c !== p) { c.c = p; c.cost.textContent = fmt(p); } const f = Math.min(1, Math.floor((g.gold / p) * 24) / 24); if (c.f !== f) { if (f >= 1 && c.f >= 0 && c.f < 1 && !crazy) kick(c.e, 'rdy'); c.f = f; c.e.classList.toggle('poor', f < 1); c.fill.style.transform = `scaleY(${(1 - f).toFixed(3)})`; } }
    for (const id in this.sb) { const s = this.sb[id], cd = g.cd[id], T = SPELLS[id].cd * g.mods.spell * (crazy ? 0.3 : 1), p = cd > 0 ? Math.ceil((cd / T) * 60) / 60 : 0, n = cd > 0 ? String(Math.ceil(cd)) : ''; if (s.p !== p) { s.p = p; s.cd.style.setProperty('--p', p); s.e.classList.toggle('wait', p > 0); } if (s.s !== n) { s.s = n; s.n.textContent = n; } }
    // wave button: start, countdown, hurry up, or how many are left
    const can = g.canCall(), st = this.over ? 'over' : g.phase === 'ready' ? 'ready' : g.phase === 'break' ? 'break' : can ? 'rush' : 'run'; S0('st', st, (x) => { this.bWave.className = 'wavebtn ' + x; clear(this.eWI).append(icon(x === 'run' ? 'skull' : 'play', x === 'run' ? '' : 'flip')); this.showNext(x === 'ready' || x === 'break'); }); const left = g.mobs.length + g.queue.length, sec = Math.ceil(g.count); S0('wt', st + (st === 'break' ? sec : st === 'run' ? left : ''), () => { this.eWT.textContent = st === 'ready' ? t('start') : st === 'break' ? sec + '' : st === 'rush' ? t('next') : left; }); if (st === 'break') { const T = crazy ? 2.5 : 7; S0('ring', Math.round((g.count / T) * 40) / 40, (x) => this.bWave.firstChild.style.setProperty('--p', 1 - x)); }
    const b = g.boss; S0('b', b ? b.id : 0, () => { this.boss.classList.toggle('hide', !b); if (b) { this.eBN.textContent = tr(b.d.n); this.lagHp = 1; } }); if (b) { const x = clamp(b.hp / b.max); this.lagHp = Math.max(x, this.lagHp - 0.004); this.eBH.style.transform = `scaleX(${x.toFixed(3)})`; this.eBL.style.transform = `scaleX(${this.lagHp.toFixed(3)})`; }
    S0('c', g.combo >= 4 ? g.combo : 0, (x) => { this.comboE.classList.toggle('hide', !x); if (x) { this.comboE.firstChild.textContent = '×' + x; kick(this.comboE.firstChild, 'bump'); } }); if (g.combo >= 4) this.comboE.lastChild.style.transform = `scaleX(${clamp(g.comboT / 1.35).toFixed(2)})`;
    this.app.audio.intensity(g.phase === 'wave' && !this.over ? 1 : 0);
  }
  showNext(on) {
    const g = this.g, w = g.wave + 1; if (!on || w > g.nw || this.over) { this.prev.classList.remove('on'); return; } const W = g.waveInfo(w), M = new Map(); for (const q of W.groups) { const e = M.get(q.type) || { n: 0, giga: 0 }; e.n += q.n; e.giga |= q.giga ? 1 : 0; M.set(q.type, e); } clear(this.prev).append(h('small', t('incoming')), ...[...M].slice(0, 4).map(([k, q]) => h('div.pm' + (MOBS[k].boss ? '.boss' : q.giga ? '.giga' : ''), this.app.pic(k, { size: 128 }), h('b.num', '×' + q.n)))); const tag = t('tag.' + W.tag); if (tag) this.prev.append(h('em.' + W.tag, tag)); this.prev.classList.add('on');
  }

  // ---- talking -------------------------------------------------------------------
  cookieAt = () => { const c = this.v.cookie; return this.v.endS > 0.3 ? [c.x, 1.5, c.z] : null; };
  line(k, cool = 8) { const L = COOKIE[k]; if (!L || this.over) return; this.lineT = cool; const q = (this.lastLine = oneOf(L, this.lastLine)), s = tr(q); this.talk.say(s, this.cookieAt, 2 + s.length * 0.035); if (this.app.save.d.set.voice) this.app.audio.say(1.75, Math.min(5, 2 + ((s.length / 12) | 0)), 0.7); }
  quip(q, force) { const s = tr(oneOf(q.d.q, q.lastQ)); q.lastQ = s; if (!force && this.talk.busy()) return; const at = () => (q.gone ? null : [q.x, (q.py0 ?? 0.3) + 1.15, q.z]); this.talk.say(s, at, 1.7 + s.length * 0.03, 'hero'); if (this.app.save.d.set.voice) this.app.audio.say(PITCH[q.type] || 1, Math.min(4, 2 + ((s.length / 12) | 0)), 0.55); }
  shout(text, col = '#fff', o = {}) { const e = h('div', { style: { color: col, fontSize: (o.size || 4.6) + 'rem' } }, text, o.sub ? h('small' + (/^×/.test(o.sub) ? '.num' : ''), o.sub) : null); clear(this.shoutE).append(e); clearTimeout(this.shT); this.shT = setTimeout(() => e.classList.add('bye'), (o.t || 1.1) * 1000); }
  tip(text, T = 0) { clearTimeout(this.tipT); if (!text || this.tutor) { this.hint.classList.add('hide'); return; } this.hint.textContent = text; this.hint.classList.remove('hide'); kick(this.hint, 'popin'); if (T) this.tipT = setTimeout(() => this.hint.classList.add('hide'), T * 1000); }

  // ---- what happens in the battle ------------------------------------------------
  event(e) {
    const g = this.g, app = this.app, sv = app.save.d, v = this.v; this.tutor?.event(e);
    switch (e.k) {
      case 'wave': this.tip(null); if (e.boss) this.warn(e.boss); else { const tag = t('tag.' + e.tag); this.shout(t('waveN', e.w), '#fff', { sub: tag || null, size: 4.2, t: 1 }); } if (g.wild && !g.crazy && e.w > 1 && (e.w - 1) % 10 === 0) this.shift(); if (g.crazy && e.w > 1 && (e.w - 1) % 5 === 0) this.shift(); break;
      case 'waveend': if (e.n > 0) this.float('+' + e.n, 'coin'); if (this.lineT <= 0 && Math.random() < 0.35) this.line('cheer', 16); if (this.bossMusic) { this.bossMusic = false; app.audio.music('w' + this.theme); } break;
      case 'boss': this.entrance(e.m); break; case 'bossdead': this.shout(t('bossDown'), '#ffd84a', { t: 2.2, size: 5 }); this.kinds = 1; break;
      case 'combo': { const c = S.combo.find((q) => q[0] === e.n); if (c) this.shout(tr(c[1]), c[2], { size: 3.8 + Math.min(2.4, e.n / 25), t: 0.9, sub: `×${e.n}  +${fmt(e.gold)}` }); if (e.n === 30 && this.lineT <= 0) this.line('combo', 12); break; }
      case 'first': if (!sv.mobs[e.type]) { sv.mobs[e.type] = 1; const d = MOBS[e.type]; if (!d.hiddenDex && !d.boss && e.type !== 'ball') app.tell(app.pic(e.type, { size: 128 }), tr(d.n), tr(d.d), { kind: t('newMob'), time: 3.6 }); } break;
      case 'synergy': app.tell([app.pic(e.S.a, { size: 128 }), app.pic(e.S.b, { size: 128 })], tr(e.S.n), tr(e.S.d), { kind: t('newDuo'), time: 3.6 }); break;
      case 'cards': this.pickCard(e.list); break; case 'hangry': this.shout(t('hangry'), '#ff6a5a', { size: 4, t: 1.6 }); if (this.lineT <= 2) this.line('near', 10); break; case 'early': this.float(t('early', e.n), 'coin'); break;
      case 'bite': if (this.lineT <= 0 || e.n > 3) this.line('bite', 5); break; case 'seconds': this.line('low', 6); break; case 'rescue': this.shout(t('rescue'), '#ffd84a', { t: 1.8 }); break;
      case 'spawn': if (e.m.d.loot) { this.shout(t('pig'), '#ffb0c8', { size: 3.4, t: 1.2 }); if (this.lineT <= 0) this.line('pig', 12); } break; case 'piggy': this.float('+' + e.chips, 'chip'); break; case 'duck': if (this.lineT <= 0 && Math.random() < 0.4) this.line('duck', 14); break;
      case 'ready': if (this.sb[e.id]) kick(this.sb[e.id].e, 'rdy'); break; case 'disable': if (e.kind === 'jam' && !this.jamTip) { this.jamTip = 1; this.tip(t('jam'), 4); } break;
      case 'place': if (!this.tutor && Math.random() < 0.55) setTimeout(() => !this.over && this.quip(e.h), 500); if (!sv.stats.used.includes(e.h.type)) sv.stats.used.push(e.h.type); break; case 'up': if (e.ult) setTimeout(() => !this.over && this.quip(e.h, 1), 900); break;
      case 'won': case 'lost': this.finish(e.k === 'won'); break;
    }
    void v; void WORLDS;
  }
  float(text, ic) { const e = h('div.float', icon(ic), h('b.num', text)); this.el.append(e); setTimeout(() => e.remove(), 1500); }
  shift() { const v = this.v, app = this.app; this.theme = (this.theme + 1) % 6; app.eng.flash = 1.2; app.eng.flashCol = [1, 1, 1]; app.audio.play('warp'); app.audio.play('ult', { vol: 0.5 }); v.swapTheme(this.theme); this.shout(t('shift'), '#a8f4ff', { t: 1.8, size: 5 }); if (!this.bossMusic) app.audio.music('w' + this.theme); }
  warn(boss) { const w = h('div.warn', h('div.tape', h('span', (t('warn') + ' ⚠ ').repeat(14))), h('div.wt', h('b', t('warn')), h('small', t('warnS'))), h('div.tape.b', h('span', (t('warn') + ' ⚠ ').repeat(14)))); this.el.append(w); setTimeout(() => w.classList.add('bye'), 2000); setTimeout(() => w.remove(), 2500); this.bossMusic = true; this.app.audio.music('boss'); if (this.lineT <= 2) setTimeout(() => this.line('boss', 14), 700); void boss; }
  entrance(m) {
    const v = this.v, app = this.app, d = m.d; this.clearPlacing(); this.closePanel(); v.cine = 2.7; app.rig.focus(m.x + m.dx * 0.4, 0.75 * m.size, m.z + m.dz * 0.4, { d: 7.4, pitch: 0.36, yaw: 0.28, tin: 0.55, hold: 1.75, out: 0.6, drift: -0.14, sy: app.land ? 0.05 : 0.12 }); m.act = 1; this.el.classList.add('cine'); const n = h('div.bossname', h('small', `${t('boss')}`), h('b', tr(d.n)), h('span', tr(d.t))); this.el.append(n); this.cineE = n; if (!this.app.save.d.mobs[m.type]) this.app.save.d.mobs[m.type] = 1;
  }

  // ---- touch ---------------------------------------------------------------------
  afford(k) { return this.g.gold >= this.g.price(k); }
  poor(k) { this.app.audio.play('error', { vol: 0.8 }); kick(this.eG.parentNode, 'nope'); if (this.hc[k]) kick(this.hc[k].e, 'nope'); }
  // nearest free tile to a point on the screen
  tileAt(px, py) { const v = this.v, g = this.g, q = v.pickTile(px, py), x = q[2], z = q[3]; let b = null, bd = 0.95; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (g.canPlace(c, r)) { const d = hyp(tx(c) - x, tz(r) - z); if (d < bd) { bd = d; b = [c, r]; } } if (b) return { c: b[0], r: b[1], ok: true }; const on = q[0] >= 0 && this.g.map.land.has(q[0] + ',' + q[1]); return on ? { c: q[0], r: q[1], ok: false } : { ok: false }; }
  ghost(k, px, py) { const T = this.tileAt(px, py), G = this.v.ghost; if (T.c !== undefined && (!G || G.c !== T.c || G.r !== T.r)) this.app.audio.play('tick', { vol: 0.5 }); this.v.ghost = { type: k, ...T }; }
  drop(k) { const G = this.v.ghost, g = this.g; this.v.ghost = null; if (G?.ok && g.place(k, G.c, G.r)) { this.select(null); return true; } if (G && !G.ok) this.app.audio.play('error', { vol: 0.6 }); return false; }
  cardDown(e, k, el) { if (this.over || this.modal || this.v.paused) return; this.app.audio.unlock(); this.drag = { id: e.pointerId, k, x: e.clientX, y: e.clientY, t: performance.now(), touch: e.pointerType !== 'mouse', on: 0, el, s0: this.sx, lx: this.sx, lt: performance.now(), v: 0 }; this.fling = 0; try { el.setPointerCapture(e.pointerId); } catch { /* synthetic events */ } }
  cardMove(e) {
    const D = this.drag; if (!D || D.id !== e.pointerId) return; const dx = e.clientX - D.x, dy = e.clientY - D.y, k = this.app.k, side = this.app.land; if (!D.on) { if (hyp(dx, dy) < 9 * k) return; if (!D.k) D.on = 'scroll'; else if (this.strip !== this.cards && !side && Math.abs(dx) > Math.abs(dy) * 1.1) D.on = 'scroll'; else if (this.strip !== this.cards && side && Math.abs(dy) > Math.abs(dx) * 1.1) D.on = 'scroll'; else { if (!this.afford(D.k)) { this.poor(D.k); this.drag = null; return; } D.on = 'drag'; this.closePanel(); this.select(null); this.clearSpell(); D.el.classList.add('lift'); this.app.audio.play('open', { vol: 0.5 }); } }
    if (D.on === 'scroll') { const x = (D.s0 || 0) - (side ? dy : dx * (document.documentElement.dir === 'rtl' ? -1 : 1)), n = performance.now(); D.v = D.v * 0.5 + ((x - D.lx) / Math.max(4, n - D.lt)) * 500; D.lx = x; D.lt = n; this.slide(x); return; }
    this.ghost(D.k, e.clientX, e.clientY - (D.touch ? 58 * k : 0)); this.cards.classList.toggle('back', this.overCards(e));
  }
  // the long bar of crazy mode: slides with the finger and glides on after it
  slide(x) { if (this.strip === this.cards) return; const side = this.app.land, max = side ? this.strip.scrollHeight - this.cards.clientHeight : this.strip.scrollWidth - this.cards.clientWidth, rtl = document.documentElement.dir === 'rtl' && !side ? -1 : 1; this.sx = clamp(x, 0, Math.max(0, max)); this.strip.style.transform = side ? `translateY(${-this.sx}px)` : `translateX(${-this.sx * rtl}px)`; }
  overCards(e) { const r = this.cards.getBoundingClientRect(); return this.app.land ? e.clientX > r.left && e.clientX < r.right && e.clientY > r.top : e.clientY > r.top + 4; }
  cardUp(e) { const D = this.drag; if (!D || D.id !== e.pointerId) return; if (D.on === 'drag') { if (this.overCards(e)) { this.v.ghost = null; this.app.audio.play('close', { vol: 0.6 }); } else this.drop(D.k); } else if (!D.on && D.k) { if (this.sel === D.k) this.select(null); else if (!this.afford(D.k)) this.poor(D.k); else { this.closePanel(); this.clearSpell(); this.select(D.k); } } this.cardEnd(); }
  cardEnd() { const D = this.drag; if (D?.on === 'scroll' && performance.now() - D.lt < 70) this.fling = clamp(D.v, -2200, 2200); D?.el.classList.remove('lift'); this.cards.classList.remove('back'); this.drag = null; if (!this.sel) this.v.ghost = null; }
  select(k) { if (this.sel) this.hc[this.sel]?.e.classList.remove('sel'); this.sel = k; if (k) { this.hc[k].e.classList.add('sel'); this.v.ghost = { type: k }; this.app.audio.play('pop'); this.tip(t('hintPlace')); } else { this.v.ghost = null; if (!this.spell) this.tip(null); } }
  clearPlacing() { this.cardEnd(); this.select(null); this.clearSpell(); }
  tapSpell(id) { const g = this.g; if (this.over || this.modal || this.v.paused) return; if (g.cd[id] > 0) { this.app.audio.play('error', { vol: 0.6 }); kick(this.sb[id].e, 'nope'); return; } if (this.spell === id) { this.clearSpell(); return; } this.select(null); this.closePanel(); if (!SPELLS[id].aim) { g.cast(id, 0, 0); return; } this.clearSpell(); this.spell = id; this.sb[id].e.classList.add('sel'); this.app.audio.play('pop'); this.tip(t('hintAim')); const q = g.crowd(1.3); if (q) this.v.aim = { x: q.x, z: q.z, r: SPELLS[id].r, col: SPELLS[id].col }; }
  clearSpell() { if (this.spell) this.sb[this.spell]?.e.classList.remove('sel'); this.spell = null; this.v.aim = null; if (!this.sel) this.tip(null); }
  aimAt(px, py) { const o = this.app.rig.ground(px, py), q = SPELLS[this.spell]; this.v.aim = { x: clamp(o[0], -4.6, 4.6), z: clamp(o[1], -7, 7), r: q.r, col: q.col }; }

  down(e) {
    if (this.over || this.modal || this.v.paused) return; this.app.audio.unlock(); this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: 0 }); try { this.app.canvas.setPointerCapture(e.pointerId); } catch { /* fine */ }
    if (this.ptr.size === 2) { this.v.ghost = this.sel ? { type: this.sel } : null; const [a, b] = [...this.ptr.values()]; this.pin = { d: hyp(a.x - b.x, a.y - b.y), z: this.app.rig.zoom }; return; } if (this.sel) this.ghost(this.sel, e.clientX, e.clientY); else if (this.spell) this.aimAt(e.clientX, e.clientY);
  }
  move(e) {
    const p = this.ptr.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse' && !this.over) { if (this.sel) this.ghost(this.sel, e.clientX, e.clientY); else if (this.spell) this.aimAt(e.clientX, e.clientY); } return; } const rig = this.app.rig, dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.far = Math.max(p.far, hyp(p.x - p.x0, p.y - p.y0));
    if (this.ptr.size >= 2 && this.pin) { const [a, b] = [...this.ptr.values()]; rig.zoom = clamp((this.pin.z * hyp(a.x - b.x, a.y - b.y)) / this.pin.d, 1, 2.3); this.panBy(dx / 2, dy / 2); p.far = 99; return; } if (this.sel) this.ghost(this.sel, e.clientX, e.clientY); else if (this.spell) this.aimAt(e.clientX, e.clientY); else if (rig.zoom > 1.02 && p.far > 8) this.panBy(dx, dy);
  }
  panBy(dx, dy) { const r = this.app.rig, a = r.ground(0, 0, [0, 0]), b = r.ground(dx, dy, [0, 0]); r.pan.x -= b[0] - a[0]; r.pan.z -= b[1] - a[1]; }
  zoomAt(k) { const r = this.app.rig; r.zoom = clamp(r.zoom * k, 1, 2.3); }
  up(e) {
    const p = this.ptr.get(e.pointerId); this.ptr.delete(e.pointerId); if (!p) return; if (this.pin) { if (!this.ptr.size) this.pin = null; return; } if (this.over || this.modal) return; const g = this.g, px = e.clientX, py = e.clientY;
    if (this.sel) { const k = this.sel; if (this.v.ghost?.ok) this.drop(k); else { const q = this.v.pickHero(px, py, 30 * this.app.k); this.select(null); if (q) this.openPanel(q); } return; } if (this.spell) { this.aimAt(px, py); const id = this.spell, A = this.v.aim; this.clearSpell(); g.cast(id, A.x, A.z); return; }
    if (p.far > 14 * this.app.k) return; const q = this.v.pickHero(px, py, 38 * this.app.k); if (q && g.tapJam(q)) return; if (q && q !== this.selH) this.openPanel(q); else this.closePanel(true);
  }
  cancelPtr(e) { this.ptr.delete(e.pointerId); if (!this.ptr.size) this.pin = null; this.v.ghost = this.sel ? { type: this.sel } : null; }
  key(e) { if (e.repeat || this.over) return; const n = +e.key; if (n >= 1 && n <= this.deck.length && n < 10) { const k = this.deck[n - 1]; if (this.modal === 'cards') return; this.sel === k ? this.select(null) : this.afford(k) ? (this.closePanel(), this.clearSpell(), this.select(k)) : this.poor(k); } else if (e.key === ' ') { e.preventDefault(); this.callWave(); } else if (e.key === 'Escape') { if (this.sel || this.spell || this.selH) { this.clearPlacing(); this.closePanel(); } else this.pause(); } else if (e.key === 'f') this.setSpeed((this.speed % 3) + 1); else if ('qwer'.includes(e.key)) { const id = this.g.spells['qwer'.indexOf(e.key)]; if (id) this.tapSpell(id); } }
  callWave() { if (this.over || this.modal || this.v.paused) return; const g = this.g; if (!g.canCall()) { kick(this.bWave, 'nope'); return; } this.app.audio.play('buy', { vol: 0.5 }); g.call(); }
  setSpeed(n) { this.speed = n; this.v.speed = n; this.bSpeed.firstChild.textContent = '×' + n; this.bSpeed.style.setProperty('--c', ['', 'var(--violet)', 'var(--sky)', 'var(--pink)'][n]); this.app.audio.play('tick'); }

  // ---- hero panel ----------------------------------------------------------------
  openPanel(q) { this.selH = q; this.v.sel = q; this.clearPlacing(); this.panelKey = null; this.panel.classList.remove('hide'); this.el.classList.add('pan'); kick(this.panel, 'pin'); this.app.audio.play('pop'); this.syncPanel(); this.tutor?.event({ k: 'open', h: q }); if (!this.talk.busy() && Math.random() < 0.3 && !this.tutor) this.quip(q); }
  closePanel(snd) { if (!this.selH) return; this.selH = null; this.v.sel = null; this.panelKey = null; this.panel.classList.add('hide'); this.el.classList.remove('pan'); if (snd) this.app.audio.play('back', { vol: 0.5 }); }
  stats(q, lvl, br) { // numbers for the current or a future level
    const b = q.d.t[lvl < 4 ? lvl - 1 : 2 + br], M = q.s, kind = b.kind || q.d.kind, out = {}; const n = b.dps || b.dmg || b.gdmg || 0; if (n) out.dmg = Math.round(n * M.dmgM); if (b.rate) out.rate = +(b.rate * M.rateM).toFixed(1); if (b.range && !q.d.global) out.range = +(b.range * (M.range / (q.base.range || 1) || 1)).toFixed(1); if (kind === 'aura') { out.rate = '+' + Math.round((b.aRate || 0) * 100) + '%'; if (b.aDmg) out.dmg = '+' + Math.round(b.aDmg * 100) + '%'; } return out;
  }
  syncPanel() {
    const q = this.selH, g = this.g, up = g.upPrice(q), rich = g.gold >= up, key = [q.id, q.lvl, q.br, rich, q.mode, q.syn?.id, g.mods.dmg, g.mods.rate, g.heroes.length, up].join(); if (this.panelKey !== key) { this.panelKey = key; this.paintPanel(q, up, rich); } this.set('pk', q.id + ':' + q.kills + ':' + (q.earned | 0), () => { if (this.eK) this.eK.textContent = q.d.kind === 'income' ? fmt(q.earned | 0) : fmt(q.kills); });
  }
  paintPanel(q, up, rich) {
    const app = this.app, g = this.g, d = q.d, now = this.stats(q, q.lvl, q.br), nx = q.lvl < 3 ? this.stats(q, q.lvl + 1, 0) : {}, F = q.lvl === 4 ? (q.br === 1 ? d.A : d.B) : null, stat = (ic, k) => (now[k] === undefined ? null : h('div.stat', icon(ic), h('span.num', String(now[k])), typeof nx[k] === 'number' && nx[k] > now[k] ? h('em.num', '+' + (Math.round((nx[k] - now[k]) * 10) / 10)) : typeof nx[k] === 'string' && nx[k] !== now[k] ? h('em.num', nx[k]) : null)); this.shown.pk = null; this.eK = h('span.num', '0');
    const buy = (br) => { if (g.gold < g.upPrice(q)) { this.poor(); return; } g.upgrade(q, br); };
    const branch = (br) => { const B = br === 1 ? d.A : d.B; return h('button.branch' + (rich ? '' : '.poor'), { click: () => buy(br) }, h('div.fc', { style: { '--c': d.col } }, app.pic(d.id, { size: 160, lvl: 4, br })), h('b', tr(B.n)), h('span', tr(B.d)), h('i.price', icon('coin'), h('b.num', fmt(up)))); };
    clear(this.panel).append(h('div.hp1', h('div.fc.big', { style: { '--c': d.col } }, app.pic(d.id, { size: 160, lvl: q.lvl, br: q.br })), h('div.grow', h('div.row.nm', h('b', tr(d.n)), h('span.pips', ...[1, 2, 3, 4].map((i) => h('i' + (i <= q.lvl ? '.on' : '') + (i === 4 ? '.u' : '')))), q.syn ? h('span.syn', icon('heart')) : null), h('div.stats', stat('sword', 'dmg'), stat('clock', 'rate'), stat('range', 'range'), h('div.stat', icon(d.kind === 'income' ? 'coin' : 'skull'), this.eK)), q.lvl === 4 ? h('p', h('b', tr(F.n) + ': '), tr(F.d)) : q.lvl < 3 ? h('p', tr(d.d)) : null), h('button.rb.small', { 'aria-label': t('cancel'), click: () => this.closePanel(true) }, icon('x'))));
    const tools = h('div.row.hp2', h('button.btn.small.plain.sl', { click: () => { app.audio.play('sell'); g.sell(q); this.closePanel(); } }, icon('sell'), h('span.num', '+' + fmt(g.sellPrice(q)))), d.support || d.global || d.kind === 'blade' ? null : h('button.btn.small.cream', { click: () => { q.mode = MODES[(MODES.indexOf(q.mode) + 1) % 4]; app.audio.play('tick'); this.panelKey = null; } }, icon('target'), t('mode.' + q.mode)), h('div.grow'), q.lvl < 3 ? h('button.btn.up.' + (rich ? 'green' : 'off'), { click: () => buy(0) }, icon('up'), h('span', t('upg')), h('i.price', icon('coin'), h('b.num', fmt(up)))) : q.lvl === 4 ? h('span.ultag', t('isUlt')) : h('span.ulttl', t('ultT')));
    this.panel.append(tools); if (q.lvl === 3) this.panel.append(h('div.row.branches', branch(1), branch(2))); this.panel.classList.toggle('tall', q.lvl === 3);
  }

  // ---- chaos cards ---------------------------------------------------------------
  pickCard(list) {
    const app = this.app, g = this.g; this.clearPlacing(); this.closePanel(); this.modal = 'cards'; app.audio.duck(0.45, 1.2); this.cardsE?.remove(); const row = h('div.ccs'), re = g.rerolls > 0 ? h('button.btn.sky', { click: () => { if (g.reroll()) { app.audio.play('card'); } } }, icon('dice'), t('reroll'), h('b.num', '×' + g.rerolls)) : null; let picked = false;
    list.forEach((c, i) => { const e = h('button.cc.r' + c.r, { style: { animationDelay: 0.12 + i * 0.13 + 's' }, click: () => { if (picked) return; picked = true; app.audio.play('cardpick'); e.classList.add('got'); for (const x of row.children) if (x !== e) x.classList.add('no'); setTimeout(() => { E.classList.add('bye'); setTimeout(() => E.remove(), 260); this.modal = null; g.pick(i); }, 520); } }, h('small', tr(S.rar[c.r])), h('i', c.ic), h('b', tr(c.n)), h('span', tr(c.d))); row.append(e); setTimeout(() => app.audio.play('card', { rate: 1 + i * 0.12 }), 120 + i * 130); if (c.r === 2) setTimeout(() => app.audio.play('star', { vol: 0.7 }), 420 + i * 130); }); const E = (this.cardsE = h('div.dim.cardsdim', h('div.ttl', t('cardsT')), h('p', t('cardsS')), row, re)); this.el.append(E);
  }

  // ---- pause ---------------------------------------------------------------------
  pause(quiet) {
    if (this.over || this.modal === 'pause' || this.v.cine > 0) { if (!this.over && this.modal !== 'pause') this.app.audio.play('error', { vol: 0.4 }); return; } const app = this.app, g = this.g, was = this.modal; this.modal = 'pause'; this.v.paused = true; this.cardEnd(); if (!quiet) app.audio.play('open'); app.audio.duck(0.3, 9999);
    const close = () => { E.remove(); this.modal = was; this.v.paused = false; app.audio.duck(1, 0); app.audio.play('close'); app.options(); }, quit = async (go) => { if (g.wave > 0 && !(await app.ask(t('sure'), null, t('quit'), t('resume')))) return; app.save.write(); app.audio.duck(1, 0); app.go(go); }, cnt = {}; for (const c of g.cards) cnt[c] = (cnt[c] || 0) + 1;
    const E = h('div.dim.col.mid.pausedim', h('div.panel.pause.popin.scroll', h('h3', t('paused')), h('p', t('pausedS')), h('button.btn.green.wide.big', { click: close }, icon('play', 'flip'), t('resume')), h('div.row', h('button.btn.sky.grow', { click: async () => { if (g.wave > 0 && !(await app.ask(t('sure'), null, t('restart'), t('resume')))) return; app.audio.duck(1, 0); app.go(battleScreen(this.o)); } }, icon('redo'), t('restart')), h('button.btn.red.grow', { click: () => quit(this.o.mode === 'level' && app.save.d.tut ? worldsScreen(this.o.level) : homeScreen()) }, icon('home'), t('quit'))), settingRows(app, ['sfx', 'music', 'solo']), Object.keys(cnt).length ? h('div.took', h('small', t('taken')), h('div', ...Object.keys(cnt).map((c) => h('span', { title: tr(CARD[c].n) }, CARD[c].ic, cnt[c] > 1 ? h('b.num', '×' + cnt[c]) : null)))) : null)); this.el.append(E);
  }

  // ---- the end -------------------------------------------------------------------
  async finish(win) {
    if (this.over) return; this.over = true; const app = this.app, g = this.g; this.clearPlacing(); this.closePanel(); this.tip(null); this.talk.clear(); this.tutor?.end(); this.el.classList.add('fin'); this.v.speed = 1; app.audio.music(null); app.audio.intensity(0); const R = settle(app.save, g, this.o); app.save.write(); if (win) setTimeout(() => this.shout(t('win'), '#ffe14a', { size: 7, t: 1.7 }), 250); await wait(win ? 2.7 : 3); if (app.scr !== this) return; this.modal = 'end'; app.toasts.className = 'one'; resultScreen(app, this, R, win); setTimeout(() => app.awards(), win ? 2400 : 900);
  }
  relang() {}
  leave() { for (const f of this.off) f(); this.app.toasts.className = ''; clearTimeout(this.shT); clearTimeout(this.tipT); this.tutor?.end(); const v = this.v; v.paused = false; v.busy = 0; v.ghost = null; v.aim = null; v.sel = null; v.speed = 1; this.app.audio.duck(1, 0); this.app.save.write(); }
}
