// The people of the road: where they stand, what they do when nobody looks, and how they turn to whoever comes near.
import { THREE, V, TAU, clamp, lerp, damp, dampA, wrapA, rnd, pick } from './core.js';
import { Rig, loadChar, dropChar, BI } from './rig.js';
import { arm, loadArms } from './arms.js';

/** n: name, a: body, s: size, r: reach for talking, h: head height, idle: arm layer, hand: thing held, g: gestures while talking [clip, mask, speed] */
export const PEOPLE = {
  shachar: { n: 'שחר', a: 'shachar', s: .84, r: 2.7, h: 1.32, idle: ['lantern', 'arms'], hand: ['lantern', 'r', .9], g: [['talk', 'larm', 1], ['yes', 'larm', 1]], dy: -.02 },
  tuval: { n: 'טוּבָל', a: 'tuval', s: 1.06, r: 2.8, h: 1.66, idle: null, hand: ['hammer', 'r', .42], g: [['talk', 'upper', .8], ['yes', 'upper', .8], ['fold', 'arms', .8]] },
  nachum: { n: 'נחום', a: 'nachum', s: 1, r: 2.8, h: 1.62, idle: null, g: [['talk', 'upper', 1.15], ['point', 'upper', 1], ['yes', 'upper', 1.1]] },
  yotam: { n: 'יותם', a: 'yotam', s: .93, r: 2.7, h: 1.5, idle: null, hand: ['rusty', 'r', .92], g: [['talk', 'larm', 1.1], ['yes', 'larm', 1]] },
  kochava: { n: 'כוכבה', a: 'kochava', s: 1.02, r: 2.8, h: 1.68, idle: ['stidle', 'arms'], hand: ['staff', 'r', 1.02], g: [['talk', 'larm', .9], ['point', 'larm', .8]], look: .55 },
  ima: { n: 'אימא אבן', a: 'ima', s: 2.7, r: 5.4, h: 4.3, idle: null, g: [['talk', 'upper', .4]], slow: .42, body: 1.25 },
  oriya: { n: 'אוֹרִיָה', a: 'oriya', s: 1.04, r: 3, h: 1.75, idle: null, g: [['talk', 'upper', .8]] },
  layla: { n: 'לַיְלָה', a: 'layla', s: 1.4, r: 3, h: 2.3, idle: null, g: [['talk', 'upper', .7]] },
};
const q0 = V(), q1 = V();
export class Npc {
  constructor(G, id, at) { const K = this.K = PEOPLE[id]; this.G = G; this.id = id; this.n = K.n; this.pos = V(); this.home = 0; this.yaw = 0; this.vis = 0; this.t = rnd(9); this.d = 999; this.sp = 0; this.gone = false; this.tk = rnd(3); this.cyl = new Map(); if (at) this.put(at); }
  /** move to a post at once */
  put(p) { const c = this.G.col, K = this.K; this.pos.set(p.x, p.y ?? c.ground(p.x, p.z, p.y0 ?? 900, .6, .1), p.z); this.home = this.yaw = p.yaw || 0; this.goal = null; this.wall?.(1); const k = Math.round(p.x * 2) + ',' + Math.round(p.z * 2); let o = this.cyl.get(k); if (!o && !this.free) this.cyl.set(k, o = c.cyl(p.x, p.z, K.body || .34, this.pos.y - .4, this.pos.y + K.h, { nocam: 1 })); for (const q of this.cyl.values()) q.off = q !== o || !!this.free; this.wall = off => { if (o) o.off = !!off; }; if (this.rig) { this.rig.pos.copy(this.pos); this.rig.reset(); this.rig.yaw = this.yaw; } return this; }
  async build() {
    if (this.rig || this.busy) return this.busy; const K = this.K; this.busy = (async () => { const [a] = await Promise.all([loadChar(K.a), loadArms()]); if (this.gone) return; const R = new Rig(this.G.g, a, { yaw: this.yaw, scale: K.s, feet: 1, glow: a.meta.glow, mirror: true }); R.pos.copy(this.pos); this.rig = R; if (K.hand) { this.held = arm(R, ...K.hand.slice(0, 2), { scale: K.hand[2], glow: K.hand[0] === 'lantern' ? 2.4 : undefined }); R.handT[K.hand[1] === 'l' ? 0 : 1] = 1; } this.rest(); if (this.hide) R.show(false); })(); try { await this.busy; } catch (e) { console.warn('person', e); } this.busy = null;
  }
  rest() { const i = this.K.idle, R = this.rig; if (!R) return; if (i) this.layer = R.play(i[0], { mask: i[1], loop: true, fade: .35 }); else this.layer = null; }
  drop() { if (this.lamp) { this.lamp.life = 0; this.lamp = null; } if (!this.rig) return; this.rig.dispose(); this.rig = null; this.held = null; dropChar(this.K.a); }
  dispose() { this.gone = true; this.drop(); this.wall?.(1); }
  show(v) { this.hide = !v; this.rig?.show(v); this.wall?.(!v || this.free); }
  head(o = V()) { return this.rig ? this.rig.at(BI.Head, o, 0, .06, 0) : o.set(this.pos.x, this.pos.y + this.K.h, this.pos.z); }
  center(o = V(), k = .6) { return o.set(this.pos.x, this.pos.y + this.K.h * k, this.pos.z); }
  angTo(p) { return Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  /** a gesture for one spoken line */
  gest(i) { const R = this.rig, g = this.K.g; if (!R) return; const [c, m, sp] = g[(i ?? Math.floor(rnd(g.length))) % g.length]; this.gt = R.play(c, { mask: m, speed: sp, fade: .3, fadeOut: .45 }); }
  /** full-body action; resolves when it ends */
  act(name, o = {}) { const R = this.rig; if (!R) return Promise.resolve(); const tr = R.play(name, { mask: 'all', fade: .25, fadeOut: .3, ...o }); return new Promise(r => { this.wait = [tr, r]; if (!tr) r(); }); }
  /** walk to a point; resolves on arrival */
  walk(x, z, v = 1.3) { return new Promise(r => { this.goal = { x, z, v, r }; }); }
  talking(v) { this.tkg = v; }
  update(dt) {
    const G = this.G, P = G.pl, K = this.K; const d = this.d = Math.hypot(P.pos.x - this.pos.x, P.pos.z - this.pos.z); const far = G.cut && G.look ? Math.min(d, Math.hypot(G.look.x - this.pos.x, G.look.z - this.pos.z)) : d; if (!this.rig) { if (far < (K.s > 2 ? 150 : 85) && !this.away) this.build(); return; } if (far > (K.s > 2 ? 185 : 115) || this.away) { this.drop(); return; } const R = this.rig; dt *= 1; this.t += dt; if (this.wait && (this.wait[0].done || this.wait[0].dying)) { const r = this.wait[1]; this.wait = null; r(); }
    if (this.goal) { const g = this.goal, D = Math.hypot(g.x - this.pos.x, g.z - this.pos.z); if (D < .12) { this.goal = null; this.sp = 0; this.home = this.yaw; g.r(); } else { const v = Math.min(g.v, D * 4 + .3); this.yaw = dampA(this.yaw, Math.atan2(g.x - this.pos.x, g.z - this.pos.z), 7, dt); this.pos.x += (g.x - this.pos.x) / D * v * dt; this.pos.z += (g.z - this.pos.z) / D * v * dt; this.pos.y = lerp(this.pos.y, G.col.ground(this.pos.x, this.pos.z, this.pos.y + .3, .6, .1), 1 - Math.exp(-dt * 14)); this.sp = v / K.s; } } else this.sp = 0;
    const near = this.tkg || d < K.r * 1.9 && !G.boss; this.nk = damp(this.nk || 0, near ? 1 : 0, 4, dt); if (!this.goal && !this.still) { const face = this.tkg || near && this.turns !== false ? this.angTo(P.pos) : this.workYaw ?? this.home; const w = wrapA(face - this.yaw); if (this.tkg || !near || Math.abs(w) > 1.15) this.tq = 1; if (this.tq) { this.yaw = dampA(this.yaw, face, 3.6 * (K.slow || 1) * 1.6, dt); if (Math.abs(w) < .1) this.tq = 0; } }
    this[id_(this.id)]?.(dt, near, d); R.loco.sp = damp(R.loco.sp, this.sp, 8, dt); R.pos.copy(this.pos); R.yaw = this.yaw; if (near) { const h = this.head(q0), t = P.center(q1, P.mount ? 1.4 : .86); R.lookW = damp(R.lookW, 1, 3.5, dt); R.lookY = damp(R.lookY, clamp(wrapA(Math.atan2(t.x - h.x, t.z - h.z) - this.yaw), -1.05, 1.05), 5, dt); R.lookP = damp(R.lookP, clamp(Math.atan2(t.y - h.y, Math.hypot(t.x - h.x, t.z - h.z)), -.75, .6), 5, dt); } else { R.lookW = damp(R.lookW, this.lw ?? .35, 2, dt); R.lookY = damp(R.lookY, Math.sin(this.t * .23) * .5, 1.4, dt); R.lookP = damp(R.lookP, (K.look ?? .02) + Math.sin(this.t * .31 + 1) * .07, 1.4, dt); }
    R.update(dt * (K.slow || 1), this.gnd ||= (x, z, y) => G.col.ground(x, z, y, .5, .04));
    if (this.mark && (this.mk = (this.mk || 0) + dt) > .09 && d < 40 && !G.cut && !G.talking) { this.mk = 0; const h = this.head(q0); G.fx.parts.add(h.x, h.y + .42 * Math.max(1, K.s * .8) + Math.sin(this.t * 2.2) * .04, h.z, 0, 0, 0, { size: .13 * Math.max(1, K.s * .6), life: .2, col: '#ffd27a', k: 3.4, type: 5 }); }
  }
  // ---- habits
  h_shachar(dt, near) { const G = this.G, R = this.rig; if (this.held && !this.hide) { const p = R.at(BI.hand_r, q0); this.lamp ||= G.fx.light(p.x, p.y - .3, p.z, '#ffb85e', 1.7, undefined, { i: 6, r: 8.5 }); this.lamp.x = p.x; this.lamp.y = p.y - .25; this.lamp.z = p.z; if (Math.random() < dt * 5) G.fx.parts.add(p.x + rnd(-.1, .1), p.y - .25, p.z + rnd(-.1, .1), rnd(-.1, .1), rnd(.2, .5), rnd(-.1, .1), { size: .03, life: 1.2, col: '#ffcf7a', k: 4, type: 2, fadeIn: .2 }); } else if (this.lamp) { this.lamp.life = 0; this.lamp = null; } }
  h_tuval(dt, near, d) {
    const G = this.G, R = this.rig, an = this.anvil; if (!an) return; this.workYaw = Math.atan2(an.x - this.pos.x, an.z - this.pos.z); if (near || G.cut) { if (this.job) { this.job.dying = true; this.job.out = 4; this.job = null; } return; } if (!this.job && Math.abs(wrapA(this.workYaw - this.yaw)) < .25 && (this.tk -= dt) < 0) { this.job = R.play('chop', { mask: 'upper', speed: .92, fade: .2, fadeOut: .25 }); this.hitT = false; this.nb = (this.nb || 0) + 1; }
    if (this.job) { if (!this.hitT && this.job.t > .34) { this.hitT = true; G.fx.sparks(an, 9, '#ffc46a', { v: .7, s: .9 }); G.fx.light(an.x, an.y + .3, an.z, '#ffb050', 1.2, .16, { i: 5, r: 5 }); if (d < 60) G.au.at('clink', an, .5, rnd(.95, 1.06)); } if (this.job.done || this.job.dying) { this.job = null; this.tk = this.nb % 4 === 0 ? 1.6 : .12; } }
  }
  h_nachum(dt, near) { if (near) return; if ((this.tk -= dt) < 0) { this.tk = rnd(5, 9); this.rig.play(pick(['interact', 'fold', 'yes']), { mask: 'upper', speed: .9, fade: .4, fadeOut: .5 }); } }
  h_yotam(dt, near) { if (near || this.quiet) return; if ((this.tk -= dt) < 0) { this.nb = (this.nb || 0) + 1; this.tk = this.nb % 3 ? 1.25 : 3.4; const c = ['s1', 's2', 's3'][this.nb % 3]; this.rig.play(c, { mask: 'all', speed: .8, fade: .16, fadeOut: .3 }); this.G.au.at('swing', this.pos, .25, 1.1); } }
  h_kochava(dt, near) { const G = this.G; if ((this.ks = (this.ks || 0) + dt) > .22 && this.d < 45) { this.ks = 0; const a = rnd(TAU), r = rnd(.5, 1.5); G.fx.parts.add(this.pos.x + Math.cos(a) * r, this.pos.y + rnd(.6, 2.6), this.pos.z + Math.sin(a) * r, Math.cos(a + 1.6) * .16, .05, Math.sin(a + 1.6) * .16, { size: rnd(.03, .07), life: rnd(1.4, 2.6), col: pick(['#bcd0ff', '#fff2cf', '#d9c4ff']), k: 3.4, type: 2, fadeIn: .5 }); } }
  h_ima(dt, near) { if ((this.ks = (this.ks || 0) + dt) > .5 && this.d < 50) { this.ks = 0; const a = rnd(TAU), G = this.G; G.fx.parts.add(this.pos.x + Math.cos(a) * rnd(.4, 1.2), this.pos.y + rnd(1.5, 4.4), this.pos.z + Math.sin(a) * rnd(.4, 1.2), 0, .12, 0, { size: .05, life: 2.4, col: '#ffe0a0', k: 2.6, type: 2, fadeIn: .6 }); } }
}
const id_ = i => 'h_' + i;
