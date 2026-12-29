// Cut scenes: shots, waits and captions on the game's own clock. A skip ends every wait at once while the code between them still runs,
// so a skipped scene always leaves the world in the same state as a watched one.
import { V, clamp, lerp } from './core.js';
const R2D = 180 / Math.PI, vec = a => a.isVector3 ? a.clone() : V(...a);
/** tall screens see a narrow slice, so shots open up there */
export const wide = f => { const a = innerWidth / innerHeight; return a >= 1.45 ? f : 2 * R2D * Math.atan(Math.tan(f / 2 / R2D) * Math.min(1.9, Math.pow(1.45 / a, .62))); };
export class Cine {
  constructor(G, ui) { this.G = G; this.ui = ui; this.w = []; this.on = false; this.skipped = false; }
  tick(dt) { if (!this.w.length) return; for (const q of this.w) q.t -= dt; const due = this.w.filter(q => q.t <= 0); if (due.length) { this.w = this.w.filter(q => q.t > 0); for (const q of due) q.r(); } }
  flush() { const L = this.w; this.w = []; for (const q of L) q.r(); }
  skip() { if (!this.on || this.skipped) return; this.skipped = true; this.ui.hush(); this.ui.skip(null); this.flush(); }
  wait(t) { return this.skipped || t <= 0 ? Promise.resolve() : new Promise(r => this.w.push({ t, r })); }
  /** wait for something that ends by itself; a skip stops the waiting and calls `now` to jump to its end */
  async until(p, now) { if (!this.skipped) { let mine; await Promise.race([p, new Promise(r => { mine = { t: 1e9, r }; this.w.push(mine); })]); this.w = this.w.filter(q => q !== mine); } if (this.skipped) now?.(); }
  /** play a scene: hides the interface, guards the hero, offers a skip */
  async run(f, o = {}) {
    if (this.on) return f(this); const G = this.G, ui = this.ui, P = G.pl; this.on = true; this.skipped = false; G.cut = true; G.free = false; G.inp.clear(); P.vel.set(0, 0, 0); if (o.bars !== false) ui.cine(true); else ui.show(false); if (o.skip !== false) ui.skip(() => this.skip());
    let out; try { out = await f(this); } catch (e) { console.error('scene', e); }
    ui.skip(null); ui.hush(); if (o.bars !== false) ui.cine(false); G.look = null; if (!o.cam) { G.cam.stop(); G.cam.first = true; } G.inp.clear(); this.on = false; this.skipped = false; this.flush(); if (G.gone) return out; G.cut = false; G.free = !P.dead; ui.show(o.hud !== false); return out;
  }
  /** move the camera from e0 to e1 while looking from t0 to t1 */
  shot(dur, e0, e1, t0, t1, f0 = 46, f1 = f0, o = {}) {
    const A = vec(e0), B = vec(e1 || e0), C = vec(t0), D = vec(t1 || t0); this.G.cam.play({ in: o.in, cut: !o.in, f: (t, e, b) => { const x = clamp(t / (o.span || dur)), s = x * x * (3 - 2 * x), k = o.flat ? x : lerp(x, s, .65); e.lerpVectors(A, B, k); b.lerpVectors(C, D, k); return wide(lerp(f0, f1, k)); } }); return this.wait(dur);
  }
  /** follow something that moves: f(t, eye, target) => fov */
  live(dur, f, o = {}) { this.G.cam.play({ in: o.in, cut: !o.in, f: (t, e, b) => wide(f(t, e, b)) }); return this.wait(dur); }
  async say(name, t, s) { if (this.skipped) return; const x = this.G.talk.tx(t); this.ui.speech(name, x, 0); await this.wait(s ?? Math.max(2.3, 1.1 + x.length * .066)); this.ui.hush(); }
  fade(k, t = .5) { return this.ui.fade(k, this.skipped ? .12 : t); }
}
