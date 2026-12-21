// The app shell: engine, sound, save data, screens, transitions, toasts and the frame loop.
import { Engine } from '../gfx/engine.js';
import { FxSystem } from '../gfx/fx.js';
import { CameraRig } from '../gfx/camera.js';
import { GameView } from '../view/gameview.js';
import { Stage } from '../view/stage.js';
import { allModels } from '../models/registry.js';
import { GameAudio } from '../audio/audio.js';
import { Save } from '../core/save.js';
import { SYNERGIES } from '../data/heroes.js';
import { ACHIEVEMENTS } from '../data/meta.js';
import { t, tr, setLang, lang } from '../data/strings.js';
import { h, $, icon, wait, clear } from './dom.js';
import { clamp } from '../core/util.js';

export class App {
  constructor() {
    this.save = new Save(); const d = this.save.d, auto = /^(he|iw|yi)/i.test(navigator.language || 'he') ? 0 : 1; if (d.set.lang < 0) d.set.lang = auto; setLang(d.set.lang);
    this.ui = $('#ui'); this.canvas = $('#c'); this.audio = new GameAudio(); this.audio.solo = !!d.set.solo; this.audio.vol = { sfx: d.set.sfx, music: d.set.music };
    this.k = 1; this.land = false; this.jobs = []; this.pics = new Map(); this.scr = null; this.last = 0; this.ft = []; this.slowN = 0; this.toasts = $('#toasts'); this.iris = $('#iris'); this.dead = false; this.tells = []; this.touch = matchMedia('(pointer: coarse)').matches;
    this.applyLang(); this.layout();
  }
  applyLang() { const e = document.documentElement; e.lang = lang() ? 'en' : 'he'; e.dir = lang() ? 'ltr' : 'rtl'; document.title = t('name'); this.fx?.setLang(lang()); }
  init3d() {
    const e = (this.eng = new Engine(this.canvas)); e.models = allModels(); const s = this.save.d.set; this.autoQ = s.q < 0; e.setQuality(this.autoQ ? (this.guess ??= this.firstGuess()) : s.q);
    this.fx = new FxSystem(e, lang()); this.rig = new CameraRig(e); this.view = new GameView(e, this.fx, this.rig, this.audio); this.view.hooks.synergies = SYNERGIES; this.stage = new Stage(e, this.fx, this.rig, this.view); this.options(); e.onRestore = () => { this.view.rebuild(); this.pics.clear(); }; this.density();
  }
  firstGuess() { const px = screen.width * screen.height, mem = navigator.deviceMemory || 8; return px < 300000 && this.touch ? 1 : mem < 4 ? 1 : 2; }
  density() { this.fx.density = [0.5, 0.8, 1][this.eng.q]; }
  options() { const s = this.save.d.set; this.view.opt.numbers = !!s.numbers; this.view.opt.shake = !!s.shake; }

  // ---- size --------------------------------------------------------------------
  layout() {
    const r = document.documentElement.getBoundingClientRect(), w = Math.round(r.width || innerWidth), H = Math.round(r.height || innerHeight); this.w = w; this.hh = H; this.land = w > H * 1.05; const k = (this.k = this.land ? clamp(Math.min(H / 390, w / 760), 0.8, 1.7) : clamp(Math.min(w / 390, H / 690), 0.78, 1.75)); document.documentElement.style.fontSize = (10 * k).toFixed(3) + 'px'; document.body.classList.toggle('land', this.land);
    if (this.eng) { this.eng.resize(w, H); this.scr?.resize?.(); }
  }
  // ---- screens -----------------------------------------------------------------
  // make(app) -> { el, enter?, leave?, frame?, resize?, music? }. The heavy lifting happens while the iris is shut.
  async go(make, o = {}) {
    if (this.moving) return; this.moving = true; const ir = this.iris; if (!o.cut) { ir.className = 'wait'; void ir.offsetWidth; ir.className = 'wait shut'; this.audio.play('whoosh', { vol: 0.6 }); await wait(0.36); }
    try { this.scr?.leave?.(); this.scr?.el?.remove(); for (const q of [...this.ui.children]) if (q.classList.contains('dim')) q.remove(); // sheets left open
      this.view.after = null; this.view.hooks.event = null; this.scr = null; this.tells.length = 0; const s = make(this); this.scr = s; if (s.el) this.ui.insertBefore(s.el, this.ui.firstChild); s.enter?.(); s.resize?.(); this.rig.snap(); if (s.music !== undefined) this.audio.music(s.music); this.frame(1 / 60, true); this.frame(1 / 60, true); } catch (e) { console.error(e); this.moving = false; ir.className = ''; throw e; }
    if (!o.cut) { await wait(0.05); ir.className = 'open'; await wait(0.3); } this.moving = false; this.scr?.opened?.();
  }
  refresh() { this.applyLang(); this.scr?.relang?.(); }

  // ---- loop --------------------------------------------------------------------
  run() { let last = performance.now(); const loop = (now) => { if (this.dead) return; requestAnimationFrame(loop); const ms = now - last; last = now; if (document.hidden) return; this.frame(clamp(ms / 1000, 0.001, 0.05)); this.watch(ms); }; requestAnimationFrame(loop); }
  frame(dt, hidden) { const s = this.scr; if (!s || this.eng.lost) return; if (s.world === 'stage') this.stage.frame(dt); else if (this.view.game) this.view.frame(dt); this.eng.render(dt); s.frame?.(dt); if (!hidden) this.work(); if (this.tells.length && !this.toasts.children.length && !(this.view.cine > 0)) this.toast(...this.tells.shift()); }
  // portraits are rendered a few at a time between frames
  work() { if (!this.jobs.length) return; const t0 = performance.now(); while (this.jobs.length && performance.now() - t0 < 5) this.jobs.shift()(); }
  // steps the quality down when frames are slow, but not when the phone is just in low power mode (30 fps cap)
  watch(ms) {
    if (!this.autoQ || !this.scr?.heavy || ms > 200) { this.ft.length = 0; return; } this.ft.push(ms); if (this.ft.length < 100) return; const L = this.ft.slice().sort((a, b) => a - b), m = L[50]; this.ft.length = 0;
    if (this.tried) { if (m > this.tried.ms * 0.87) { this.eng.setQuality(this.tried.q); this.autoQ = false; } this.tried = null; this.density(); return; } if (m > 21.5 && this.eng.q > 0) { if (++this.slowN < 2) return; this.slowN = 0; this.tried = { ms: m, q: this.eng.q }; this.eng.setQuality(this.eng.q - 1); this.density(); } else this.slowN = 0;
  }

  // ---- pictures ----------------------------------------------------------------
  // a small live portrait of any model; filled in as soon as there is a spare moment
  pic(name, o = {}, cls = 'pic') {
    const c = h('canvas.' + cls), S = o.size || 160, key = name + '|' + (o.lvl || 1) + (o.br || 0) + '|' + S + (o.key || ''); c.width = c.height = S; const put = (m) => c.getContext('2d').drawImage(m, 0, 0, S, S), have = this.pics.get(key); if (have) { put(have); return c; }
    this.jobs.push(() => { let m = this.pics.get(key); if (!m) { if (this.eng.lost) return; m = this.eng.portrait(name, { size: S, ...o }); this.pics.set(key, m); } put(m); }); return c;
  }
  // ---- messages ----------------------------------------------------------------
  toast(face, title, text, o = {}) { const F = (Array.isArray(face) ? face : [face]).map((f) => h('div.face', f?.nodeType ? f : String(f ?? ''))), e = h('div.toast.panel', ...F, h('div', o.kind ? h('small', o.kind) : null, h('b', title), text || null)); this.toasts.append(e); while (this.toasts.children.length > 3) this.toasts.firstChild.remove(); setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 260); }, (o.time || 3.2) * 1000); return e; }
  // news during a battle: one at a time, never over a boss entrance
  tell(...a) { this.tells.push(a); }
  // hand out awards that were just earned
  awards() { const d = this.save.d, v = this.save.view(); let n = 0; for (const a of ACHIEVEMENTS) if (!d.ach[a.id] && a.v(v) >= a.goal) { d.ach[a.id] = 1; d.chips += 40; const q = n++; setTimeout(() => { this.toast(a.ic, tr(a.n), h('span.row.num', { style: 'gap:.4rem' }, '+40', icon('chip')), { kind: t('achGot'), time: 2.6 }); this.audio.play('unlock'); }, q * 2800); } if (n) this.save.write(); }
  // small yes / no question
  ask(title, text, yes, no) { return new Promise((r) => { const end = (v) => { e.remove(); r(v); }, e = h('div.dim.col.mid', { style: 'align-items:center;z-index:50;padding:2rem' }, h('div.panel.popin', { style: 'padding:2rem;max-width:34rem' }, h('div', { style: 'font-weight:700;font-size:2.3rem;margin-bottom:.6rem' }, title), text ? h('p', { style: 'margin:0 0 1.6rem;font-size:1.6rem' }, text) : null, h('div.row.asks', h('button.btn.plain', { click: () => end(false) }, no), h('button.btn.red', { click: () => end(true) }, yes)))); this.ui.append(e); }); }
}
export { h, $, icon, wait, clear };
