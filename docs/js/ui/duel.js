// The life of a duel: who is against whom, the battle with a window to the rival's island, presents that fly across, and the result.
import { h, ic, line, heroPic, mobPic, mapPic, kick, clear, txt, wait, load, scroller } from './dom.js';
import { L, lang, num, tr } from '../core/lang.js';
import { HEROES, HERO_IDS, nameOf } from '../data/heroes.js';
import { MOBS } from '../data/mobs.js';
import { SPELLS, LEAGUES, leagueOf, ARENA_NAMES } from '../data/meta.js';
import { PACKS, EMOTES, VER, nameText, newName } from '../data/duel.js';
import { Match } from '../core/match.js';
import { Line } from '../core/net.js';
import { settleDuel, seedNow } from '../core/run.js';
import { robotFor } from '../sim/brain.js';
import { clamp } from '../core/util.js';
import { S as P } from '../gfx/fx.js';
import { battleScreen, spellPic } from './battle.js';
import { duelScreen } from './lobby.js';

const KEEP = 'the-last-cookie-duel', AGAIN = 12 * 60e3;
export const keepRoom = (o) => { try { if (o) localStorage.setItem(KEEP, JSON.stringify({ ...o, t: Date.now() })); else localStorage.removeItem(KEEP); } catch { /* no storage here */ } };
export const keptRoom = () => { try { const o = JSON.parse(localStorage.getItem(KEEP) || 'null'); return o && Date.now() - o.t < AGAIN && /^[mf]-[A-Za-z0-9]{5,14}$/.test(o.room) ? o : null; } catch { return null; } };
export const facePic = (id, cls = '') => h('span.fc' + (cls ? '.' + cls : ''), { style: { '--c': HEROES[id]?.col || '#fff' } }, heroPic(HEROES[id] ? id : 'foxy'));
export const nameNow = (n) => nameText(n, lang());
const WHY = { key: ['המכשיר לא זוהה', 'This device was not recognised'], empty: ['החדר הזה ריק. בדקו את הקוד, או בקשו לפתוח חדר חדש.', 'That room is empty. Check the code, or ask for a new room.'], full: ['כבר יש שניים בחדר הזה.', 'There are already two players in that room.'], old: ['יצאה גרסה חדשה. סגרו את המשחק ופתחו שוב.', 'There is a new version. Close the game and open it again.'], older: ['לחבר יש גרסה ישנה. בקשו לסגור את המשחק ולפתוח שוב.', 'Your friend has an old version. Ask them to close the game and open it again.'], twice: ['הקרב הזה פתוח במקום אחר.', 'This duel is open somewhere else.'], fast: ['יותר מדי הודעות בבת אחת.', 'Too many messages at once.'], server: ['השרת התבלבל לרגע. נסו שוב.', 'The server got confused. Try again.'] };
export const why = (k) => tr(WHY[k] || WHY.server);

export class Duel {
  // o: { room, join } for people, { bot: true } for a robot. on(message) hears about the room while no battle runs
  constructor(app, o) {
    this.app = app; this.o = o; this.bot = !!o.bot; this.friend = o.room?.[0] === 'f'; this.room = null; this.M = null; this.scr = null; this.on = null; this.seen = 0; this.score = [0, 0]; app.duel?.close(); app.duel = this;
    if (!this.bot) { this.line = new Line(app.net.base, o.room, () => this.hello(), (m) => this.hear(m)); keepRoom({ room: o.room }); }
  }
  get code() { return this.o.room?.slice(2) || ''; }
  get title() { return L('נגד ', 'Against ') + nameNow(this.M.he.name) + (this.bot ? ' 🤖' : ''); }
  hello() { const S = this.app.save, u = S.d.duel, M = this.M && !this.M.done ? this.M : null; return { t: 'hi', id: u.id, key: u.key, name: u.name, face: u.face, v: VER, deck: S.d.deck, mag: S.d.mag, join: this.o.join && !this.seen ? 1 : 0, ...(M ? M.mark : {}) }; }
  hear(m) {
    if (m.t === 'up' || m.t === 'down') { this.up = m.t === 'up'; if (this.line) this.line.clocked = !!(this.M && !this.M.done); }
    if (m.t === 'e') { this.emoted(m.i); return; } if (m.t === 'room') { this.room = m; this.seen = 1; } if (m.t === 'start') { this.begin(m); return; }
    if (this.M && !this.M.done && m.t !== 'no' && m.t !== 'gone' && this.M.hear(m)) return;
    if (m.t === 'no') { const s = this.scr; this.lost = m.why; if (this.M && !this.M.done && this.app.scr === s && s) { this.app.toast('warn', L('הקרב נסגר', 'The duel is closed'), why(m.why)); this.leaveTo(); return; } }
    this.on?.(m);
  }
  // ---- a match begins ---------------------------------------------------------------------------------------------
  practice() { // the robot is as good as its rival has trophies. Without a server we count for ourselves
    const S = this.app.save, u = S.d.duel, R = Math.random, tr_ = this.app.net.known && this.app.net.online ? u.tr : u.rob || 0, deck = () => { const all = HERO_IDS.slice(0, Math.max(9, S.open)); let l; do l = all.slice().sort(() => R() - 0.5).slice(0, 6); while (l.filter((id) => HEROES[id].air).length < 2 || l.filter((id) => HEROES[id].support || id === 'hamster').length > 1); return l; }; const n = this.round_ || 0, he = (this.robo ||= { id: 'robot', name: [...newName().slice(0, 2), 0], face: HERO_IDS[(R() * 20) | 0], tr: tr_ }); he.tr = tr_; this.round_ = n + 1;
    this.begin({ round: n + 1, seed: (seedNow() % 999983) + 1, arena: (R() * 6) | 0, you: 0, kind: 'bot', stake: [0, 0], sides: [{ id: u.id, name: u.name, face: u.face, tr: u.tr, deck: S.d.deck.slice(), mag: S.d.mag.slice() }, { ...he, deck: deck(), mag: ['meteor', 'freeze'] }] }, robotFor(tr_));
  }
  async begin(m, bot) {
    if (this.M && this.M.round === m.round && !this.M.done) return; const app = this.app, M = (this.M = new Match({ ...m, line: this.line, bot })), T = app.stage; this.looking = false; this.robbed = 0; this.lagT = 0; if (this.line) { this.line.clocked = true; keepRoom({ room: this.o.room, on: 1 }); }
    M.on = (q) => { if (q.t === 'end') this.ended(M); else if (q.t === 'off') this.rv?.el.classList.add('gone'); else if (q.t === 'back') this.rv?.el.classList.remove('gone'); }; this.on?.({ t: 'start' }); this.on = null; load('h-' + M.he.face, 'h-' + M.me.face, ...[...M.me.deck, ...M.he.deck].map((id) => 'h-' + id), 'map-' + (24 + M.arena)); const V = (this.vs = versus(app, this, M)), t0 = performance.now(); while (app.moving) await wait(0.05); if (this.M !== M) { V.end(); return; } this.going = 1;
    const ok = await app.go((a) => { const s = battleScreen(M.run, { game: M.g, duel: this, heroes: M.he.deck })(a), l = s.load; s.load = (step) => l((f) => { step(f); V.step(f); }); this.scr = s; return s; }, { soft: 1 }); this.going = 0; if (!ok || app.scr !== this.scr || this.M !== M) { V.end(); if (this.M === M) this.close(); return; }
    V.step(1); void T; if (M.at) { V.end(); return; } await wait(Math.max(0, 2.3 - (performance.now() - t0) / 1000)); if (this.M === M && !M.done) M.ready();
  }
  // ---- every step ---------------------------------------------------------------------------------------------------
  tick(n) {
    const M = this.M, T = this.app.stage; if (M.done) { if (M.g.phase !== 'over' && T.g === M.g) for (let i = 0; i < n; i++) { M.g.step(); T.eat(M.g); } return n; }
    const fast = M.lag > 45; return M.tick(n, (g) => { if (T.g === g && !fast) T.eat(g); else for (const q of g.ev) if (!fast || q.k === 'over' || q.k === 'wave') this.scr.event(q); }, (g) => { if (T.g === g && !fast) T.eat(g); });
  }
  // ---- his island instead of mine -------------------------------------------------------------------------------------
  look(on) {
    const T = this.app.stage, M = this.M, s = this.scr; if (!s || this.looking === on || (on && (M.done || !M.live || M.wait > 0))) return; s.unselect(); this.looking = on; s.el.classList.toggle('look', on); T.bind(on ? M.foe : M.g); T.X.ui = on ? () => {} : (q) => T.on.event?.(q); this.app.audio.play('whoosh', { vol: 0.5, rate: on ? 1.1 : 0.9 }); s.ui.mob.classList.remove('show'); T.home();
    if (on) { this.mineOn = { ...T.on }; Object.assign(T.on, { poke: () => false, gold: null, drop: null, touch: null, ground: () => s.ui.mob.classList.remove('show'), mob: (m) => { s.mobCard(m.id, m); return true; }, hero: (H) => { s.hint(nameOf(H.id, H.path, lang()), 1.6); return true; } }); } else Object.assign(T.on, this.mineOn);
  }
  // ---- the tools of a duel, put on the battle screen ------------------------------------------------------------------
  dress(s) {
    const app = this.app, M = this.M, he = M.he, u = s.ui, D = this, was = { l: -1, w: -1, inc: -1, t: 0, pk: '' };
    const cv = h('canvas.rv-map', { width: 176, height: 100 }), hl = h('span.num'), hw = h('span.num'), rv = h('button.rv', { click: () => this.look(!this.looking), 'aria-label': L('להציץ לאי של היריב', "Look at your rival's island") }, facePic(he.face), h('span.rv-tx', h('b', nameNow(he.name), this.bot ? ' 🤖' : ''), h('span.rv-st', ic('heart'), hl, ic('flag'), hw)), cv, h('i.rv-eye', line('eye')), h('i.rv-off', '📡')); this.rv = { el: rv, cv };
    const inc = h('button.chip.inc', { click: () => s.hint(L('כמה זהב נכנס בתחילת כל גל. כל מתנה ליריב מגדילה את זה!', 'Gold you get when a wave starts. Every present you send adds to it!'), 3) }, ic('bag'), h('span.num')); u.wave.before(inc); s.el.append(rv);
    // presents
    const tray = h('div.pk-tray'), tip = h('div.pk-tip'), packs = PACKS.map((K, i) => { let tm = 0, held = 0; const pr = h('span.num'), e = h('button.pk', { 'data-quiet': 1, 'aria-label': tr(K.n_), on: { pointerdown: () => { held = 0; clearTimeout(tm); tm = setTimeout(() => { held = 1; about(i, e); }, 380); }, pointerup: () => clearTimeout(tm), pointercancel: () => clearTimeout(tm), pointerleave: () => clearTimeout(tm) }, click: () => { if (held) { held = 0; return; } send(i, e); } }, h('i.pk-r'), mobPic(K.id), h('b.pk-p', pr), h('small.pk-n.num'), h('i.pk-l', ic('lock'))); return { K, e, pr, up: e.querySelector('.pk-n'), key: '' }; }); tray.append(...packs.map((q) => q.e)); s.el.append(tray, tip);
    const about = (i, e) => { const K = PACKS[i], c = M.g.packPrice(i); clear(tip).append(h('b', tr(K.n_), ' ', h('span.num', '×' + K.n)), h('p', tr(K.d)), h('small', L('מחזיר ', 'Pays back '), h('b.num', '+' + Math.max(1, Math.round(c * K.inc))), L(' זהב בכל גל, עד סוף הקרב', ' gold every wave until the end'))); const a = app.box(e), b = app.box(s.el); tip.style.left = clamp(a[0] + a[2] / 2 - b[0], 130 * app.k, app.W - 130 * app.k) + 'px'; kick(tip, 'show'); app.audio.play('tick'); };
    const send = (i, e) => { const g = M.g, K = PACKS[i]; tip.classList.remove('show'); if (!M.live || M.wait > 0 || g.phase === 'over') return; if (g.wave < K.from) { about(i, e); kick(e, 'no'); return; } if (g.packT[i] > 0) { kick(e, 'no'); return; } const c = g.packPrice(i); if (g.gold < c) { kick(e, 'no'); kick(u.gold, 'no'); app.audio.play('error', { vol: 0.5 }); s.hint(L(`חסר עוד ${num(c - Math.floor(g.gold))} זהב`, `${num(c - Math.floor(g.gold))} more gold needed`)); return; } if (s.act(['x', 'g', i]) === false) return; kick(e, 'sent'); fly(i, e); };
    const fly = (i, e) => { const a = app.box(e), b = app.box(rv), p = h('div.pk-fly', { style: { left: a[0] + a[2] / 2 + 'px', top: a[1] + a[3] / 2 + 'px', '--x': b[0] + b[2] / 2 - a[0] - a[2] / 2 + 'px', '--y': b[1] + b[3] / 2 - a[1] - a[3] / 2 + 'px' } }, mobPic(PACKS[i].id), h('i', '🎁')); s.el.append(p); app.audio.play('cast', { vol: 0.6 }); app.audio.play('whoosh', { vol: 0.5, wait: 0.1 }); setTimeout(() => { p.remove(); kick(rv, 'hit'); app.audio.play('popup', { vol: 0.5 }); }, 640); };
    // faces to pull at each other
    const strip = h('div.em-s', EMOTES.map((x, i) => h('button', { click: () => { strip.classList.remove('show'); if (performance.now() < (this.emT || 0)) return; this.emT = performance.now() + 1500; M.emote(i); bubble(em, x, 'mine'); app.audio.play('pop', { vol: 0.5 }); if (this.bot) setTimeout(() => this.M === M && !M.done && this.emoted([0, 1, 2, 3, 5, 6][(Math.random() * 6) | 0]), 900 + Math.random() * 1400); } }, x))), em = h('button.rb.em-b', { click: () => strip.classList.toggle('show'), 'aria-label': L('להגיב', 'React') }, h('i.ic.em', '😜')); s.el.append(strip, em); const bubble = (at, x, cls = '') => { const a = app.box(at), b = h('div.em-p' + (cls ? '.' + cls : ''), { style: { left: a[0] + a[2] / 2 + 'px', top: a[1] + a[3] + 'px' } }, x); s.el.append(b); setTimeout(() => b.remove(), 2300); }; this.emoted = (i) => { if (!EMOTES[i] || app.scr !== s) return; bubble(rv, EMOTES[i]); app.audio.play('popup', { vol: 0.5 }); };
    s.el.append(h('div.peekf'), h('div.peekb', h('span', facePic(he.face), h('b', L('האי של ', 'The island of '), nameNow(he.name))), h('button.btn.gold', { click: () => this.look(false) }, ic('home'), L('חזרה לאי שלי', 'Back to my island')))); const lag = h('div.lagbox', h('b')); s.el.append(lag);
    // news
    s.more = (q) => {
      if (q.k === 'got') { const K = PACKS[q.i], e = h('div.pk-got', { style: { '--c': '#ff3a5e' } }, mobPic(K.id), h('div', h('small', nameNow(he.name), ' ', L('שולח לכם מתנה', 'sends you a present')), h('b', tr(K.n_), ' ', h('span.num', '×' + K.n)))); s.el.append(e); setTimeout(() => e.remove(), 3000); app.audio.play('alert', { vol: 0.7 }); app.stage.A.need([K.id], () => {}).catch(() => {}); } else if (q.k === 'income') kick(inc, 'bump'); else if (q.k === 'bite' && this.looking) kick(s.el.querySelector('.peekb .btn'), 'no'); else if (q.k === 'over') this.look(false);
    };
    s.each = (dt) => {
      const g = M.g, v = M.view; this.vs?.frame(M); if (v.l !== was.l) { if (was.l > v.l && was.l >= 0) { kick(rv, 'ate'); app.audio.play('bite', { vol: 0.25, rate: 1.2 }); } was.l = v.l; txt(hl, String(v.l)); rv.classList.toggle('low', v.l <= 5); } if (v.w !== was.w) { was.w = v.w; txt(hw, String(v.w)); } if (g.income !== was.inc) { if (was.inc >= 0) kick(inc, 'bump'); was.inc = g.income; txt(inc.lastChild, '+' + g.income); }
      was.t -= dt; if (was.t <= 0) { was.t = 0.16; mini(cv, this.looking ? g : M.foe); let shut = 0; for (let i = 0; i < packs.length; i++) { const q = packs[i], lock = g.wave < q.K.from ? 1 : 0, c = g.packPrice(i), rich = g.gold >= c, cd = g.packT[i] > 0 ? Math.ceil((g.packT[i] / (q.K.cd * 60)) * 24) : 0, see = !lock || !shut, k = [lock, c, rich, cd, see].join(); if (lock) shut = 1; if (k === q.key) continue; const old = q.key; q.key = k; q.e.className = 'pk' + (lock ? ' lock' : '') + (rich ? '' : ' poor') + (cd ? ' cd' : '') + (see ? '' : ' hide'); if (old && old[0] === '1' && !lock) { kick(q.e, 'sent'); app.audio.play('pop', { vol: 0.5 }); } txt(q.pr, lock ? L('גל ', 'wave ') + q.K.from : num(c)); txt(q.up, '+' + Math.max(1, Math.round(c * q.K.inc))); q.e.style.setProperty('--f', cd / 24); } this._cards(s, g); }
      const behind = M.lag > 60 && M.live && !(M.wait > 0), off = !this.bot && !this.line.up && M.live; this.lagT = behind || off ? this.lagT + dt : 0; const w = this.lagT > (behind ? 0.25 : 1.2) ? (off ? 2 : 1) : 0; if (w !== was.lag) { was.lag = w; lag.classList.toggle('show', !!w); lag.firstChild.textContent = w === 2 ? L('החיבור נפל, מתחברים שוב…', 'Lost the connection, reconnecting…') : L('מדביקים את הקצב…', 'Catching up…'); }
    };
    s.begun = () => { if (!app.save.d.tut.duel) { app.save.d.tut.duel = 1; app.save.write(); setTimeout(() => app.scr === s && !M.done && s.hint(L('למטה מתנות: כל מתנה שולחת מובים ליריב, ומגדילה לכם את ההכנסה בכל גל', 'Below are presents: each one sends mobs to your rival and raises your income every wave'), 6), 5200); } }; void D;
  }
  // a card after every third wave, also when the waves run into each other
  _cards(s, g) { const M = this.M; if (!M.live || M.lag > 45 || M.redo.length || g.phase === 'over' || this.looking) return; let had = 0; for (const q of M.mine) if (q[1][0] === 'd') had++; if (Math.floor(g.ended / 3) > had && !s.choosing()) { M.run.roll = had * 5; s.offer(); } }
  left(s) { if (this.scr === s) { this.scr = null; this.rv = null; } if (!this.going && !this.ending) this.close(); }

  // ---- the end --------------------------------------------------------------------------------------------------------
  quit() { const M = this.M; M.quit(); if (!this.bot) setTimeout(() => { if (this.M === M && !M.done) { this.app.toast('warn', L('אין חיבור לשרת', 'No connection to the server'), L('התוצאה תתעדכן כשהחיבור יחזור', 'The result will arrive when the connection is back')); this.leaveTo(); } }, 3500); }
  leaveTo() { const a = this.app; this.close(); a.go(duelScreen()); }
  async ended(M) {
    const app = this.app, d = M.done, s = this.scr, S = app.save, net = app.net, T = app.stage; if (this.line) { this.line.clocked = false; keepRoom(this.friend ? { room: this.o.room } : null); } this.vs?.end(); if (d.card) net.card(d.card); M.run.t = M.g.tick / 60; const end = { won: d.won, draw: d.draw, free: d.free, why: d.why, bot: this.bot }; this.score[d.won ? 0 : 1] += d.draw ? 0 : 1; const from = d.card ? d.card.tr - d.tr : S.d.duel.tr; this.from = Math.max(0, from); this.pay = null;
    if (this.bot) { const u = S.d.duel; u.rob = Math.max(0, (u.rob || 0) + (d.won ? 60 : -45)); if (net.known && net.online && M.g.tick > 2700) this.pay = net.ask('robot', { ...net.who, win: d.won ? 1 : 0 }).then((r) => { if (r?.p) { net.card(r.p); S.write(); } return r; }, () => null); if (this.pay) await Promise.race([this.pay, wait(1.6)]); }
    else if (this.friend) { const l = (S.d.duel.pals ||= {}), p = (l[M.he.id] ||= { w: 0, l: 0 }); p.n = M.he.name; p.f = M.he.face; p.t = Date.now(); if (d.won) p.w++; else if (!d.draw) p.l++; const k = Object.keys(l); if (k.length > 60) delete l[k.sort((a, b) => l[a].t - l[b].t)[0]]; }
    const out = settleDuel(S, M.run, M.g, end); if (!s || app.scr !== s) return; this.look(false); s.finish(); app.audio.music(null); app.closeAll?.(); s.el.querySelectorAll('.cards').forEach((e) => e.remove());
    s.banner(d.draw ? L('תיקו!', 'A draw!') : d.won ? L('ניצחתם!', 'You win!') : L('הפסדתם…', 'You lose…'), d.why === 'quit' && d.won ? L('היריב נכנע', 'Your rival gave up') : d.why === 'away' && d.won ? L('היריב התנתק', 'Your rival left') : d.won ? L('העוגייה של היריב נאכלה', "Your rival's cookie is gone") : '', d.won ? 'clean long' : 'long'); app.audio.play(d.won ? 'bossdown' : 'groan', { vol: 0.8 });
    if (d.won) { const g = M.g; g.bite = () => {}; g.queue.length = 0; g.nextAt = 1e9; T.slowT = 1; let i = 0; const pop = () => { const m = g.mobs.find((x) => !x.dead); if (!m || app.scr !== s || i++ > 40) return; try { g.kill(m, null, 'true'); T.eat(g); } catch { m.dead = true; } setTimeout(pop, 45); }; setTimeout(pop, 350); }
    await wait(d.won ? 2.9 : 2.5); if (app.scr !== s || this.M !== M) return; this.ending = 1; await app.go(duelResult(this, M, out)); this.ending = 0;
  }
  again() { if (this.bot) { this.practice(); return true; } const S = this.app.save; return this.line.send({ t: 'ok', ok: 1, deck: S.d.deck, mag: S.d.mag }); }
  close() { if (this.shut) return; this.shut = 1; this.vs?.end(); this.on = null; this.line?.close(true); if (this.line) keepRoom(null); if (this.app.duel === this) this.app.duel = null; }
}

// ---- a window to the other island ------------------------------------------------------------------------------------
const LAND = ['#78c850', '#f9b3d6', '#d5ecf8', '#77749a', '#9a5a44', '#3b93a0'], ROAD = ['#f3c98a', '#fff2dc', '#9cc7e6', '#c9c0b0', '#f2a25c', '#c8f7ff'];
function mini(cv, g) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height, s = Math.min(W / 16.8, H / 9.8), w = g.world || 0; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.setTransform(s, 0, 0, s, W / 2, H / 2); c.fillStyle = LAND[w]; c.beginPath(); c.roundRect ? c.roundRect(-8.2, -4.7, 16.4, 9.4, 1.6) : c.rect(-8.2, -4.7, 16.4, 9.4); c.fill(); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = ROAD[w]; c.lineWidth = 0.95; for (const q of g.paths) { c.beginPath(); q.pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); }
  const dot = (x, z, r, f, e) => { c.beginPath(); c.arc(x, z, r, 0, 7); c.fillStyle = f; c.fill(); if (e) { c.lineWidth = 0.2; c.strokeStyle = e; c.stroke(); } }, e = g.board.end; dot(e[0], e[1], 0.95, '#c97c36', '#fff'); for (const q of g.heroes) dot(q.x, q.z, 0.52 + q.path.length * 0.1, HEROES[q.id].col, '#fff'); for (const m of g.mobs) if (!m.dead) dot(m.x, m.z, m.boss ? 1 : m.giga ? 0.8 : 0.34, '#e8203f', m.boss || m.giga ? '#fff' : null);
}

// ---- who is against whom ----------------------------------------------------------------------------------------------
function versus(app, D, M) {
  const side = (s, cls, me) => { const i = leagueOf(s.tr); return h('div.vs-h.' + cls, h('i.vs-st'), h('div.vs-who', heroPic(s.face)), h('div.vs-id', h('small', me ? L('אתם', 'You') : D.bot ? L('רובוט 🤖', 'Robot 🤖') : D.friend ? L('חבר', 'Friend') : L('יריב', 'Rival')), h('b', nameNow(s.name)), D.bot && !me ? null : h('span', ic('lg' + i), tr(LEAGUES[i].n), h('i', ic('trophy'), h('span.num', num(s.tr)))), h('div.vs-dk', s.deck.map((id) => facePic(id)), s.mag.map((id) => h('span.fc.sp_', { style: { '--c': SPELLS[id].col } }, spellPic(id)))))); };
  const bar = h('i'), msg = h('span', L('מכינים את האי…', 'Preparing the island…')), n = h('div.vs-n'), S = M.stake, el = h('div.vs', side(M.he, 'he'), side(M.me, 'me', 1), h('div.vs-x', h('b', 'VS')), h('div.vs-b', mapPic(24 + M.arena), h('div', { dir: lang() ? 'ltr' : 'rtl' }, h('b', tr(ARENA_NAMES[M.arena])), D.bot ? h('span', L('אימון', 'Practice')) : h('span.vs-sk', h('i.up', '+', h('span.num', S[0])), h('i.dn', '−', h('span.num', Math.abs(S[1]))), ic('trophy')), h('div.vs-br', bar), msg)), n); app.ui.append(el); app.audio.play('whoosh', { vol: 0.7 }); app.audio.play('clang', { wait: 0.42, vol: 0.7 }); app.audio.play('boom', { wait: 0.44, vol: 0.5 }); app.hush = 1; let over = 0, last = 9;
  const V = {
    step(f) { bar.style.transform = `scaleX(${f})`; if (f >= 1) txt(msg, D.bot ? L('מוכנים?', 'Ready?') : L('מחכים ליריב…', 'Waiting for your rival…')); },
    frame() { if (over || !M.at) return; const t = Math.ceil(M.wait); if (t !== last) { last = t; if (t > 0 && t < 4) { el.classList.add('cnt'); n.textContent = String(t); kick(n, 'go_'); app.audio.play('count', { rate: 0.7 + (3 - t) * 0.12 }); } } if (M.wait <= 0) { app.audio.play('siren', { vol: 0.5 }); V.end(); } },
    end() { if (over) return; over = 1; app.hush = 0; el.classList.add('open'); setTimeout(() => el.remove(), 700); if (D.vs === V) D.vs = null; },
  }; return V;
}

// ---- after the duel -----------------------------------------------------------------------------------------------------
function leagueUp(app, i) { return new Promise((done) => { const G = LEAGUES[i], p = app.open({ el: h('div.reveal.lgup', { style: { '--c': G.col } }, h('div.rays'), h('div.rwho', ic('lg' + i)), h('div.rtx', h('small', L('עליתם ליגה!', 'You were promoted!')), h('h2', tr(G.n)), h('p', L(`מעכשיו היריבים חזקים יותר. הפרס על העלייה: ${G.prize} שוקולד.`, `Rivals are stronger from now on. Your prize: ${G.prize} chocolate.`)), h('button.btn.green.lg', { click: () => app.close(p) }, L('קדימה!', "Let's go!")))), stay: 1, cls: '.dark', close: done }); app.audio.play('unlock'); app.audio.play('reveal', { wait: 0.15 }); app.audio.play('win', { wait: 0.3, vol: 0.6 }); }); }
const duelResult = (D, M, out) => (app) => {
  const S = app.save, d = S.d, T = app.stage, R = M.done, he = M.he, scr = { music: 'menu' }; let over = false, skip = false, wants = 0, asked = 0; const tr0 = D.from, tr1 = () => d.duel.tr;
  const tro = h('b.num', num(tr0)), dl = h('span.dl'), lic = h('span.lic'), bar = h('i'), next = h('small.num'), put = (v) => { const i = leagueOf(v), a = LEAGUES[i].at, b = LEAGUES[i + 1]?.at; tro.textContent = num(Math.round(v)); if (lic.dataset.i !== String(i)) { if (lic.dataset.i !== undefined) kick(lic, 'stampin'); lic.dataset.i = i; clear(lic).append(ic('lg' + i)); } bar.style.transform = `scaleX(${b ? clamp((v - a) / (b - a)) : 1})`; next.textContent = b ? `${num(Math.round(v))}/${num(b)}` : ''; };
  const rows = out.list.map((q) => h('div.rw', ic(q.ic), h('span', q.n), h('b.num', '+' + q.v))), total = h('b.num', '0'), finds = out.finds.length ? scroller(h('div.finds', out.finds.map(([id, p]) => h('span.fd', heroPic(id, p), h('small', nameOf(id, p, lang()))))), 'x') : null, trophy = !D.bot || D.pay;
  const again = h('button.btn.green.main', { click: () => { if (asked && !D.bot) return; if (D.again() === false) { app.toast('warn', L('אין חיבור', 'No connection'), ''); return; } asked = 1; reUp(); } }), reUp = () => { clear(again).append(ic('again'), D.bot ? L('עוד סיבוב', 'Again') : D.gone ? L('היריב יצא', 'Rival left') : asked ? L('מחכים ליריב…', 'Waiting…') : wants ? L('רוצים נקמה? קדימה!', 'They want more! Go!') : L('עוד סיבוב נגדו', 'Rematch')); again.classList.toggle('off', !!D.gone); again.disabled = !!D.gone; again.classList.toggle('want', !!wants && !asked); };
  scr.el = h('div.res.dres' + (R.won ? '.won' : ''), { click: () => { skip = true; } }, h('div.rpanel', h('div.rhead', h('div', h('h2', R.draw ? L('תיקו!', 'A draw!') : R.won ? L('ניצחון!', 'Victory!') : L('הפעם זה לא הלך', 'Not this time')), h('p', L(R.wave === 1 ? 'החזקתם גל אחד' : `החזקתם ${R.wave} גלים`, R.wave === 1 ? 'You held 1 wave' : `You held ${R.wave} waves`), ' · ', h('span.num', `${Math.floor(M.g.tick / 3600)}:${String(Math.floor((M.g.tick / 60) % 60)).padStart(2, '0')}`))), h('div.rvs', facePic(he.face), h('b.num', { dir: 'ltr' }, `${D.score[1]} : ${D.score[0]}`), facePic(d.duel.face))),
    trophy ? h('div.tro', lic, h('div.tro1', h('div.tro2', ic('trophy'), tro, dl), h('div.pbar', bar, next))) : h('div.tro.off', ic('trophy'), h('span', L('באימון כאן לא משחקים על גביעים', 'Practice here is not for trophies'))), h('div.rlist' + (rows.length > 4 ? '.dbl' : ''), rows.length ? rows : h('p.none', L('קצר מדי בשביל שוקולד. בפעם הבאה!', 'Too short for chocolate. Next time!'))), h('div.rtot', ic('chip'), total, h('small', L('סך הכול', 'You have'), ' ', h('span.num', num(d.chips)))),
    h('div.rbar', h('button.rb.cream', { click: () => app.home() }, ic('home')), h('button.btn.violet', { click: () => { D.close(); app.go(duelScreen({ search: !D.bot && !D.friend })); } }, ic('swords'), D.bot || D.friend ? L('ללובי', 'Lobby') : L('יריב אחר', 'New rival')), again)), finds ? h('div.rside', h('div.fdh', L('חדש במשחק הזה', 'New in this game'), ' · ', h('span.num', out.finds.length)), finds) : null);
  D.on = (m) => { if (m.t === 'room') { const o = m.sides[1 - m.you]; D.gone = !o || !o.on ? 1 : 0; if (o?.ok && !wants) { wants = 1; app.audio.play('popup'); kick(again, 'bump'); } } else if (m.t === 'left' || m.t === 'gone') { D.gone = m.t === 'left' ? 1 : 0; asked = 0; wants = 0; } else if (m.t === 'no') D.gone = 1; reUp(); }; D.gone = 0; reUp(); put(tr0);
  scr.resize = () => { const m = app.box(scr.el.firstChild), l = m[0] + m[2] / 2 < app.W / 2 ? m[0] + m[2] : 0, r = l ? 0 : app.W - m[0], Q = T.R; T.frameView([l * 0.6, r * 0.6, 0, 0], false); Q.home = { x: 0, y: 0.4, z: 0, yaw: Q.yaw, pitch: 0.58, dist: Q.home.dist * 0.66, sx: (l - r) / app.W, sy: 0 }; T.back = null; Q.reset(); };
  scr.enter = () => { T.R.auto = 0.09; T.speed = 1; T.free = true; T.on.event = T.on.event; app.audio.play(R.won ? 'win' : 'lose', { vol: 0.8 }); load(...new Set(out.finds.map((q) => 'h-' + q[0])), 'h-' + he.face); }; scr.leave = () => { over = true; T.R.auto = 0; D.on = null; if (!D.going) D.close(); };
  scr.opened = async () => {
    await wait(0.4); if (over) return; if (D.pay) await Promise.race([D.pay, wait(3)]); const a = tr0, b = tr1(), k = b - a; if (over) return; if (trophy) { dl.textContent = k ? (k > 0 ? '+' : '−') + Math.abs(k) : R.free ? L('בלי גביעים: מספיק להיום מול אותו חבר', 'No trophies: enough for today with this friend') : L('בלי שינוי', 'No change'); dl.className = 'dl show' + (k > 0 ? ' up' : k < 0 ? ' dn' : ''); const n = skip ? 1 : Math.min(30, Math.abs(k) + 4); for (let i = 1; i <= n && !over; i++) { put(a + (k * i) / n); if (k && !skip) { app.audio.play('count', { vol: 0.35, rate: k > 0 ? 0.9 + (i / n) * 0.6 : 1.1 - (i / n) * 0.4 }); await wait(0.03); } } }
    let v = 0; for (let i = 0; i < rows.length; i++) { if (over) return; rows[i].classList.add('in'); const to = v + out.list[i].v, n = skip ? 1 : 8; for (let q = 1; q <= n; q++) { total.textContent = num(Math.round(v + ((to - v) * q) / n)); if (!skip) { app.audio.play('count', { vol: 0.3, rate: 0.9 + (q / n) * 0.5 }); await wait(0.028); } } v = to; kick(total, 'bump'); } if (over) return; if (rows.length) app.audio.play('coin', { vol: 0.8 }); await wait(0.3); if (over) return; if (out.league) await leagueUp(app, out.league); if (!over) app.awards();
  };
  scr.frame = (dt) => { if (R.won && Math.random() < dt * 7) { const c = ['#ff5a9e', '#ffd84a', '#58e08a', '#55d2ff', '#b48aff'][(Math.random() * 5) | 0]; T.F.p(P.star, (Math.random() - 0.5) * 14, 5 + Math.random() * 2, (Math.random() - 0.5) * 8, { s: [0.16, 0.1], c, k: 1.5, life: 3, g: 1.1, vy: -0.4 }); } };
  scr.back = () => { D.close(); app.go(duelScreen()); }; return scr;
};
void MOBS;
