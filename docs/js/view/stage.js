// A little theatre for one character: the album showroom and the crate that brings new heroes.
import { THEMES } from '../world/themes.js';
import { DC, SH, BM } from '../gfx/fx.js';
import { TAU, PI, clamp, damp, ease } from '../core/util.js';
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));

export class Stage {
  constructor(eng, fx, rig, view) { this.view = view; this.eng = eng; this.fx = fx; this.rig = rig; this.t = 0; this.yaw = 0; this.spin = 0; this.act = null; this.who = null; }
  open(theme, o = {}) { const e = this.eng; this.view.unload(); e.setTheme(THEMES[theme]); e.setBounds(0, 0.6, 0, 3.4); this.fx.clear(); this.rig.cine = null; this.rig.zoom = 1; this.rig.pan.x = this.rig.pan.z = 0; this.rig.idle = 0; this.rig.setPoints([[-1.25, -0.35, 0], [1.25, -0.35, 0], [0, -0.3, 1.2], [-0.9, 2.15, 0], [0.9, 2.15, 0]]); this.t = 0; this.yaw = 0; this.spin = 0; this.crate = null; this.who = null; this.temps = []; this.rays = 0; Object.assign(this, o); }
  fit(rect) { this.rig.fit(rect, { landscape: false, pitch: 0.2, noTurn: true, y: 0.8 }); this.rig.home.pitch = 0.2; }
  // kind 'hero' or 'mob'
  show(name, o = {}) { this.who = { name, kind: 'hero', lvl: 1, br: 0, atk: 9, age: 0, next: 1.6, ...o }; if (!o.quiet) { this.fx.poof(0, 0.5, 0.2, '#ffffff', 1.1, 8); this.eng.flash = 0.12; } }
  put(name, x, y, z, yaw, sc, st, f, t = this.t) { const b = this.eng.batch(name), m = b.model; b.pose.reset(); b.fx.reset(); m.anim?.(b.pose, m.b, t, st || {}); f?.(b.pose, m.b, b.fx); b.add(x, y, z, yaw, sc); return m; }
  frame(dt) {
    const e = this.eng, fx = this.fx; this.t += dt; fx.begin(dt); e.beginActors(0, 0); this.yaw += this.spin * dt; this.spin = damp(this.spin, 0, 2.4, dt); const w = this.who, C = this.crate;
    this.put('stage', 0, 0, 0, this.t * 0.25, 1, {}); fx.decal(DC.light, 0, 0.05, 2.1, '#fff2b0', { glow: 1, a: 0.35, y: 0.1 });
    if (this.rays > 0) { for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + this.t * 0.4; fx.beam(BM.soft, [0, 0.9, -0.5], [Math.cos(a) * 4.5, 0.9 + Math.sin(a) * 4.5, -1.6], 0.55, this.rayCol || '#fff2a0', { a0: 0.42 * this.rays, a1: 0 }); } }
    if (C) {
      C.act = Math.max(0, C.act - dt * 1.8); if (C.opening) { C.open = clamp(C.open + dt * 3.2); C.age += dt; } const drop = clamp((C.in = (C.in || 0) + dt) / 0.5), y = 0.09 + (drop < 1 ? (1 - drop * drop) * 5 : 0), sq = drop >= 1 ? Math.max(0, 1 - (C.in - 0.5) / 0.35) * Math.sin((C.in - 0.5) * 22) * 0.18 : -0.08, gone = clamp((C.age - 0.5) / 0.35);
      if (drop >= 1 && !C.landed) { C.landed = 1; fx.explosion(0, 0.1, 0.3, 0.7, { clean: 1 }); fx.crumbs(0, 0.2, 0, 16, '#d9954a', 3, 1); this.rig.shake(0.5); C.onland?.(); }
      if (gone < 1) this.put('crate', Math.sin(this.t * 40) * C.act * 0.05, y, 0, 0.3 + C.act * Math.sin(this.t * 31) * 0.1, 1.15 * (1 - gone), { act: C.act, open: ease.outBack(C.open) }, (P) => P.scl(0, 1 + sq * 0.6, 1 - sq, 1 + sq * 0.6)); if (C.opening && C.age < 0.6) fx.p(1, rnd(-0.3, 0.3), 0.8, 0, rnd(-0.6, 0.6), rnd(2, 4), rnd(-0.4, 0.4), 0.8, 0.4, 0.05, '#fff8c0', this.rayCol || '#ffd23a', SH.spark, { spin: 4 });
    }
    if (w) {
      w.age += dt; w.atk += dt; w.next -= dt; if (w.next <= 0 && w.kind === 'hero') { w.next = 2.6; w.atk = 0; } const k = clamp(w.age / 0.5), jump = w.jump ? Math.sin(clamp(w.age / 0.6) * PI) * 1.2 : 0, s = w.kind === 'mob' ? 1.9 / Math.max(0.75, (e.model(w.name).height || 0.9)) * (w.k || 1) : 1.45, sc = s * ease.outBack(k);
      const st = w.kind === 'hero' ? { lvl: w.lvl, br: w.br, atk: w.atk, seed: 1, on: w.lvl === 4 || (w.age % 5 > 3.4) ? 1 : 0, full: 0, next: 9, elev: 0.4, spin: 0 } : { ph: w.age * (w.str || 7) * 0.6, seed: 0.3, act: Math.max(0, 1 - ((w.age % 4) / 0.7)), hp: 1 };
      this.put(w.name, 0, 0.1 + jump + (w.fly || 0) * 0.5, 0, this.yaw + 0.25 * Math.sin(this.t * 0.7) + (w.jump ? (1 - ease.outCubic(clamp(w.age / 0.8))) * TAU * 2 : 0), sc, st, (P, b, F) => { const tn = e.model(w.name).tint?.(w.lvl, w.br); if (tn) [F.r, F.g, F.b, F.ta] = tn; F.flash = Math.max(0, 0.8 - w.age * 3); if (w.dark) { F.gray = 1; F.r = 0.16; F.g = 0.1; F.b = 0.24; F.ta = 0.97; } });
      if (w.lvl === 4 && Math.random() < 0.3) { const a = rnd(TAU); fx.p(1, Math.sin(a) * 0.8, 0.1, Math.cos(a) * 0.8, 0, rnd(0.6, 1.4), 0, 1, 0.2, 0.03, w.br === 1 ? '#ffd23a' : '#8ad8ff', '#ffffff', SH.spark, { spin: 3 }); }
    }
    if (Math.random() < 0.25) fx.p(1, rnd(-2.4, 2.4), rnd(-0.4, 0.4), rnd(-2, -0.4), 0, rnd(0.3, 0.8), 0, 2.6, 0.12, 0.03, '#fff2b0', '#ff9ad8', SH.spark, { in: 0.2, spin: 1 });
    this.after?.(dt); fx.end(); e.endActors(); this.rig.update(dt);
  }
}

