// Frames the island between the HUD bars on any screen, plus zoom, shake and cinematics.
import * as T from '../vendor/three.js';
import { clamp, damp, lerp, ease, PI } from '../core/util.js';

export class CameraRig {
  constructor(eng) {
    this.eng = eng; this.cam = eng.camera; this.pts = []; this.rect = { x: 0, y: 0, w: 1, h: 1 };
    this.yaw = 0; this.pitch = 0.95; this.home = { x: 0, y: 0, z: 0, d: 30, sx: 0, sy: 0, yaw: 0, pitch: 0.95 };
    this.cur = { ...this.home }; this.zoom = 1; this.pan = { x: 0, z: 0 }; this.shakeK = 0; this.shakeT = 0; this.cine = null; this.t = 0; this.idle = 0;
    this._v = new T.Vector3(); this._ray = new T.Raycaster();
  }
  // corners the camera must keep visible
  setPoints(p) { this.pts = p; }
  _apply(s) {
    const c = this.cam, cp = Math.cos(s.pitch), sp = Math.sin(s.pitch), sh = this.shakeK * this.shakeK, t = this.shakeT;
    const ox = sh * 0.5 * (Math.sin(t * 47) + Math.sin(t * 31.3) * 0.6), oy = sh * 0.5 * (Math.sin(t * 39.7) + Math.cos(t * 53) * 0.6);
    c.position.set(s.x + Math.sin(s.yaw) * cp * s.d + Math.cos(s.yaw) * ox, s.y + sp * s.d + oy, s.z + Math.cos(s.yaw) * cp * s.d - Math.sin(s.yaw) * ox);
    c.up.set(0, 1, 0); c.lookAt(s.x + Math.cos(s.yaw) * ox, s.y + oy, s.z - Math.sin(s.yaw) * ox);
    c.updateProjectionMatrix(); c.projectionMatrix.elements[8] = -s.sx; c.projectionMatrix.elements[9] = -s.sy; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld();
  }
  _bounds(s) { this._apply(s); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const v = this._v; for (const p of this.pts) { v.set(p[0], p[1], p[2]).project(this.cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } return [x0, x1, y0, y1]; }
  // rect: free area in CSS pixels
  fit(rect, o = {}) {
    this.rect = rect; const W = this.eng.w, H = this.eng.h, land = o.landscape ?? rect.w > rect.h * 1.05, s = { x: o.x || 0, y: o.y ?? 0, z: o.z || 0, d: 30, sx: 0, sy: 0, yaw: (land && !o.noTurn ? PI / 2 : 0) + (o.yaw || 0), pitch: o.pitch ?? 0.95 }, sv = this.shakeK; this.shakeK = 0;
    if (o.pitch === undefined) { const A = rect.h / rect.w, q = land ? 14.4 / 9.4 : 9.4 / 14.4; s.pitch = clamp(Math.asin(clamp(A * q * 0.98, 0.1, 0.999)), 0.78, 0.92); }
    let lo = 6, hi = 90;
    for (let i = 0; i < 26; i++) { s.d = (lo + hi) / 2; const [x0, x1, y0, y1] = this._bounds(s); if (((x1 - x0) / 2) * W <= rect.w && ((y1 - y0) / 2) * H <= rect.h) hi = s.d; else lo = s.d; }
    s.d = hi; const [x0, x1, y0, y1] = this._bounds(s), cx = ((rect.x + rect.w / 2) / W) * 2 - 1, cy = 1 - ((rect.y + rect.h / 2) / H) * 2; s.sx = cx - (x0 + x1) / 2; s.sy = cy - (y0 + y1) / 2;
    this.shakeK = sv; this.home = s; return s;
  }
  snap() { this.cur = { ...this.home }; }
  shake(k) { this.shakeK = Math.min(1, Math.max(this.shakeK, k)); }
  // fly somewhere, hold, then come back
  focus(x, y, z, o = {}) { this.cine = { x, y, z, d: o.d ?? 9, pitch: o.pitch ?? 0.6, yaw: this.home.yaw + (o.yaw ?? 0), t: 0, tin: o.tin ?? 0.7, hold: o.hold ?? 1.4, out: o.out ?? 0.7, done: o.done, drift: o.drift ?? 0.12, sx: o.sx || 0, sy: o.sy || 0 }; }
  release() { if (this.cine) this.cine.hold = Math.min(this.cine.hold, Math.max(0, this.cine.t - this.cine.tin)); }
  update(dt) {
    this.t += dt; this.shakeT += dt; this.shakeK = Math.max(0, this.shakeK - dt * 1.7);
    const h = this.home, z = this.zoom, lim = Math.max(0, 1 - 1 / z), px = clamp(this.pan.x, -4.4 * lim, 4.4 * lim), pz = clamp(this.pan.z, -6.8 * lim, 6.8 * lim); this.pan.x = px; this.pan.z = pz;
    const goal = { x: h.x + px, y: h.y, z: h.z + pz, d: h.d / z, sx: h.sx, sy: h.sy, yaw: h.yaw + this.idle * Math.sin(this.t * 0.35) * 0.35, pitch: h.pitch };
    const c = this.cur, k = 9; for (const q in goal) c[q] = damp(c[q], goal[q], k, dt);
    let s = c; const C = this.cine;
    if (C) {
      C.t += dt; const T1 = C.tin + C.hold, end = T1 + C.out; let w = C.t < C.tin ? ease.inOut(C.t / C.tin) : C.t < T1 ? 1 : 1 - ease.inOut(clamp((C.t - T1) / C.out));
      s = {}; for (const q in goal) s[q] = lerp(c[q], q === 'yaw' ? C.yaw + (C.t - C.tin) * C.drift : C[q], w);
      if (C.t >= end) { this.cine = null; C.done?.(); }
    }
    this._apply(s);
  }
  // screen pixel -> point on the ground
  ground(px, py, out = [0, 0], y = 0) { const v = this._v.set((px / this.eng.w) * 2 - 1, 1 - (py / this.eng.h) * 2, 0.5).unproject(this.cam).sub(this.cam.position), k = (y - this.cam.position.y) / v.y; out[0] = this.cam.position.x + v.x * k; out[1] = this.cam.position.z + v.z * k; return out; }
  // world -> CSS pixels
  screen(x, y, z, out = [0, 0, 0]) { const v = this._v.set(x, y, z).project(this.cam); out[0] = (v.x * 0.5 + 0.5) * this.eng.w; out[1] = (0.5 - v.y * 0.5) * this.eng.h; out[2] = v.z; return out; }
}
