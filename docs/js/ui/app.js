// The app shell: engine, sound, progress, screens, the icing curtain, panels, messages and the frame loop.
import { Engine } from '../gfx/engine.js';
import { Assets } from '../gfx/assets.js';
import { Stage } from '../view/stage.js';
import { GameAudio } from '../audio/audio.js';
import { Save } from '../core/save.js';
import { Net } from '../core/net.js';
import { ACHIEVEMENTS } from '../data/meta.js';
import { L, tr, setLang, lang } from '../core/lang.js';
import { h, $, ic, line, wait, setMapper, kick } from './dom.js';
import { clamp } from '../core/util.js';

const DRIP = 'M0 0H1000V60C985 60 985 150 962 150S942 84 920 84 896 210 872 210 850 96 826 96 806 140 784 140 764 74 738 74 716 236 690 236 668 92 640 92 620 160 596 160 574 82 548 82 526 190 500 190 478 88 452 88 432 142 408 142 386 76 360 76 338 224 312 224 290 90 264 90 244 156 220 156 198 80 172 80 150 200 124 200 102 86 78 86 58 130 36 130 16 60 0 60Z';
export class App {
  constructor() {
    this.game = $('#game'); this.canvas = $('#c'); this.ui = $('#ui'); this.toasts = $('#toasts'); this.curtain = $('#wipe'); this.save = new Save(); this.net = new Net(this.save); this.duel = null; this.audio = new GameAudio(); this.scr = null; this.panels = []; this.tells = []; this.ft = []; this.slowN = 0; this.k = 1; this.turn = 0; this.touch = matchMedia('(pointer: coarse)').matches; setMapper((e) => this.map(e));
    this.curtain.innerHTML = `<div class="ice"><svg class="d0" viewBox="0 0 1000 240" preserveAspectRatio="none"><path d="${DRIP}"/></svg><svg class="d1" viewBox="0 0 1000 240" preserveAspectRatio="none"><path d="${DRIP}"/></svg><div class="spr"></div><div class="load"><b></b><span></span></div></div>`;
  }
  // called once the save is read
  language() { const d = this.save.d; if (d.set.lang < 0) d.set.lang = /^(he|iw|yi)/i.test(navigator.language || 'he') ? 0 : 1; setLang(d.set.lang); const e = document.documentElement; e.lang = lang() ? 'en' : 'he'; e.dir = lang() ? 'ltr' : 'rtl'; document.title = L('העוגייה האחרונה', 'The Last Cookie'); if (this.stage) { this.stage.lang = lang(); if (this.stage.X) this.stage.X.L = lang(); } window.flipped = !!d.set.flip; }
  init3d() {
    const e = (this.eng = new Engine(this.canvas)), s = this.save.d.set; this.A = new Assets(e); this.autoQ = s.q < 0; e.setQuality(this.autoQ ? this.firstGuess() : s.q); this.stage = new Stage({ eng: e, assets: this.A, audio: this.audio, lang: lang() }); this.stage.attach(this.canvas, (ev) => this.map(ev)); this.options(); this.stage.on.event = (q) => this.scr?.event?.(q);
  }
  firstGuess() { const px = screen.width * screen.height, mem = navigator.deviceMemory || 8; return (px < 300000 && this.touch) || mem < 4 ? 1 : 2; }
  options() { const s = this.save.d.set; this.stage.numbers = !!s.num; if (this.stage.V) this.stage.V.numbers = !!s.num; this.stage.R.shaky = s.shake ? 1 : 0; this.audio.solo = !!s.solo; this.audio.setVol('sfx', s.sfx); this.audio.setVol('music', s.music); }

  // ---- size, and which way is up ------------------------------------------------------------------------------
  layout() { const f = window.fit(); Object.assign(this, { k: f.k, turn: f.turn, W: f.W, H: f.H, sw: f.w, sh: f.h }); this.notch(); if (this.eng) { this.eng.resize(f.W, f.H); this.stage.R.frame(this.stage.pad || [0, 0, 0, 0]); } this.scr?.resize?.(); for (const p of this.panels) p.resize?.(); }
  // iPhones report the same margin on both long sides, but the camera is only on one: the other side may use its space
  notch() { const s = this.ui.style; s.setProperty('--el', ''); s.setProperty('--er', ''); const c = getComputedStyle(this.ui), l = parseFloat(c.paddingLeft) || 0, r = parseFloat(c.paddingRight) || 0, o = this.turn ? (this.turn === 1 ? 90 : -90) : window.orientation ?? screen.orientation?.angle ?? 0, left = o === 90, right = o === -90 || o === 270, k = 0.86; s.setProperty('--el', (right && !left ? Math.min(l, 20) : l * k) + 'px'); s.setProperty('--er', (left ? Math.min(r, 20) : r * k) + 'px'); }
  // where a finger is on the game's own screen
  map(e) { return this.turn === 1 ? [e.clientY, this.sw - e.clientX] : this.turn === -1 ? [this.sh - e.clientY, e.clientX] : [e.clientX, e.clientY]; }
  // the same for an element's box: [x, y, w, h]
  box(el) { const r = el.getBoundingClientRect(); return this.turn === 1 ? [r.top, this.sw - r.right, r.height, r.width] : this.turn === -1 ? [this.sh - r.bottom, r.left, r.height, r.width] : [r.left, r.top, r.width, r.height]; }
  get safe() { const s = getComputedStyle(this.ui), f = (k) => parseFloat(s.getPropertyValue(k)) || 0; return [f('padding-left'), f('padding-right'), f('padding-top'), f('padding-bottom')]; }

  // ---- screens ------------------------------------------------------------------------------------------------
  // make(app) -> { el, enter?, leave?, frame?, resize?, event?, music?, back?, load?(step), soft?() }. With load, the icing comes down while the
  // screen gets ready; soft() only waits a moment for pictures. o.soft: no icing, the island is already there.
  async go(make, o = {}) {
    if (this.moving) return false; this.moving = true; const cur = this.curtain; let s; try {
      s = make(this); const heavy = s.load && !o.cut && !o.soft; if (s.soft) await Promise.race([s.soft(), wait(1.6)]); if (heavy) await this.drop(s.tip); else if (this.scr?.el && !o.cut) { this.scr.el.classList.add('bye'); await wait(0.13); }
      this.scr?.leave?.(s); this.scr?.el?.remove(); while (this.panels.length) this.panels.pop().el.remove(); this.scr = null; this.stage.on.frame = null; this.tells.length = 0; this.cover = false; if (s.load) await s.load((f) => this.progress(f)); this.scr = s; if (s.el) this.ui.prepend(s.el); s.enter?.(); s.resize?.(); if (s.music !== undefined) this.audio.music(s.music); this.cover = !!s.cover;
      if (heavy) { this.frame(1 / 60, true); this.frame(1 / 60, true); await wait(0.05); await this.lift(); }
    } catch (e) { console.error(e); this.moving = false; cur.className = ''; if (o.again) throw e; this.toast('warn', L('משהו נתקע', 'Something got stuck'), L('חוזרים למסך הבית', 'Back to the home screen')); return this.home?.({ again: 1 }); }
    this.moving = false; s.opened?.(); return true;
  }
  progress(f) { this.curtain.style.setProperty('--f', clamp(f)); }
  async drop(tip) { const c = this.curtain; this.progress(0); const T = tip || this.tip?.() || ''; c.querySelector('.load b').textContent = L('עוד רגע', 'One moment'); c.querySelector('.load span').textContent = T; c.className = 'pre'; void c.offsetWidth; c.className = 'down'; this.audio.play('whoosh', { vol: 0.6 }); this.audio.play('slip', { vol: 0.3, wait: 0.1 }); await wait(0.46); }
  async lift() { const c = this.curtain; c.className = 'gone'; this.audio.play('whoosh', { vol: 0.45, rate: 1.2 }); await wait(0.42); c.className = ''; }

  // ---- panels over the screen ----------------------------------------------------------------------------------
  // p: { el, close?(), dim, cls ('.dark') }. Tapping beside it closes it unless `stay`
  open(p) { const shade = h('div.shade' + (p.dim === false ? '.clear' : '') + (p.cls || ''), { click: (e) => { if (e.target === shade && !p.stay) this.close(p); } }, p.el); p.host = p.el; p.el = shade; this.panels.push(p); this.ui.append(shade); p.resize?.(); return p; }
  close(p = this.panels[this.panels.length - 1]) { const i = this.panels.indexOf(p); if (i < 0) return; this.panels.splice(i, 1); p.el.classList.add('bye'); p.el.style.pointerEvents = 'none'; setTimeout(() => p.el.remove(), 220); p.close?.(); }
  closeAll() { for (const p of this.panels.slice()) this.close(p); }
  // a yes / no question. Resolves to true or false
  ask(title, text, yes, no = L('לא עכשיו', 'Not now'), o = {}) { return new Promise((r) => { let done = 0; const end = (v) => { if (done) return; done = 1; this.close(p); r(v); }, p = this.open({ el: h('div.paper.askbox', o.icon ? ic(o.icon, 'big') : null, h('h2', title), text ? h('p', text) : null, h('div.row.mid', h('button.btn.plain', { click: () => end(false) }, no), h('button.btn' + (o.red ? '.red' : '.green'), { click: () => end(true) }, yes))), close: () => end(false) }); }); }

  // ---- messages -----------------------------------------------------------------------------------------------
  toast(icon, title, text, o = {}) { const e = h('div.toast', h('div.tic', typeof icon === 'string' ? ic(icon) : icon), h('div.tt', o.kind ? h('small', o.kind) : null, h('b', title), text ? h('span', text) : null)); this.toasts.append(e); while (this.toasts.children.length > 2) this.toasts.firstChild.remove(); if (o.sound) this.audio.play(o.sound); setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 300); }, (o.time || 2.6) * 1000); return e; }
  tell(...a) { this.tells.push(a); }
  awards() { const d = this.save.d, v = this.save.view(); let n = 0; for (const a of ACHIEVEMENTS) if (!d.ach[a.id] && a.v(v) >= a.goal) { d.ach[a.id] = 1; d.fresh['a_' + a.id] = 1; n++; this.tell(h('i.ic.em', a.ic), tr(a.n), tr(a.d), { kind: L('הישג חדש! הפרס מחכה באלבום', 'New achievement! The prize waits in the album'), sound: 'unlock', time: 3 }); } if (n) this.save.write(); return n; }

  // ---- loop ----------------------------------------------------------------------------------------------------
  run() { let last = performance.now(); const loop = (now) => { requestAnimationFrame(loop); const ms = now - last; last = now; if (document.hidden) return; try { this.frame(clamp(ms / 1000, 0.001, 0.05)); } catch (e) { if (!this.broke || now - this.broke > 4000) { this.broke = now; console.error(e); } } this.watch(ms); }; requestAnimationFrame(loop); }
  frame(dt, force) { const s = this.scr; if (this.eng.lost) return; if (this.stage.W && (!this.cover || force) && (!this.moving || force)) this.stage.frame(dt); s?.frame?.(dt); for (const p of this.panels) p.frame?.(dt); if (this.tells.length && !this.toasts.children.length && !this.hush) this.toast(...this.tells.shift()); }
  // steps the quality down when frames are slow, but not when the phone is only saving power (30 frames cap)
  watch(ms) {
    if (!this.autoQ || !this.scr?.heavy || this.cover || ms > 200) { this.ft.length = 0; return; } this.ft.push(ms); if (this.ft.length < 100) return; const S = this.ft.slice().sort((a, b) => a - b), m = S[50]; this.ft.length = 0; const e = this.eng;
    if (this.tried) { if (m > this.tried.ms * 0.87) { if (e.q > 0) { e.setQuality(e.q - 1); return; } e.setQuality(this.tried.q); this.autoQ = false; } this.tried = null; return; } if (m > 21.5 && e.q > 0) { if (++this.slowN < 2) return; this.slowN = 0; this.tried = { ms: m, q: e.q }; e.setQuality(e.q - 1); } else this.slowN = 0;
  }
  // numbers that count up when they change
  count(el, to, o = {}) { const from = o.from ?? (+el.dataset.v || 0); el.dataset.v = to; if (from === to || !el.isConnected) { el.textContent = (o.f || String)(to); return; } const t0 = performance.now(), T = (o.t || 0.7) * 1000, f = (now) => { if (+el.dataset.v !== to) return; const u = clamp((now - t0) / T), e = 1 - (1 - u) ** 3; el.textContent = (o.f || String)(Math.round(from + (to - from) * e)); if (u < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); kick(el, 'bump'); }
}
export { h, $, ic, line, wait, kick };
