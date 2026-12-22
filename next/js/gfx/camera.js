// The eye: turns all the way round, tilts, zooms from the whole island down to a single ladybird, and shakes when something big lands.
import { clamp, damp, angDiff, lerp, smooth, noise2, TAU } from '../core/util.js';

export class Rig {
  constructor(eng) { this.e = eng; this.x = this.z = this.y = 0; this.yaw = 0; this.pitch = 0.95; this.dist = 17; this.sx = this.sy = 0; this.to = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.95, dist: 17, sx: 0, sy: 0 }; this.vy = this.vp = 0; this.trauma = 0; this.t = 0; this.min = 1.5; this.max = 27; this.home = { ...this.to }; this.soft = 9; this.bx = 9.4; this.bz = 6; this.pad = [0, 0, 0, 0]; this.auto = 0; this.floor = null; }
  // the farthest view that still shows the whole board between the panels. pad: free space at left, right, top, bottom in pixels
  frame(pad = this.pad, pitch = 0.94, yaw = 0, bw = 8.35, bd = 4.75) {
    this.pad = pad; const e = this.e, H = e.h_, W = e.w, t = Math.tan((e.camera.fov * Math.PI) / 360), aw = Math.max(80, W - pad[0] - pad[1]), ah = Math.max(80, H - pad[2] - pad[3]); let lo = 6, hi = 40;
    for (let i = 0; i < 22; i++) { const d = (lo + hi) / 2, s = Math.sin(pitch), c = Math.cos(pitch); let ok = true; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const [x, z] of [[-bw, -bd], [bw, -bd], [-bw, bd], [bw, bd]]) for (const y of [0, z < 0 ? 0.9 : 0.1]) { const vz = d - (z * c + y * s), vy = -z * s + y * c, px = x / (vz * t), py = vy / (vz * t); x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); } if ((x1 - x0) * H > 2 * aw || (y1 - y0) * H > 2 * ah) ok = false; if (ok) hi = d; else lo = d; }
    // the picture is slid between the panels instead of moving the camera, so turning always goes round the middle of the island
    const d = hi, s = Math.sin(pitch), top = (bd * s + 0.9 * Math.cos(pitch)) / ((d + bd * Math.cos(pitch) - 0.9 * s) * t), bot = (-bd * s) / ((d - bd * Math.cos(pitch)) * t), mid = (top + bot) / 2, want = (pad[3] - pad[2]) / H; this.home = { x: 0, y: 0, z: 0, yaw, pitch, dist: d, sx: (pad[0] - pad[1]) / W, sy: want - mid }; this.max = d * 1.45; return this.home;
  }
  set(o, now) { Object.assign(this.to, o); if (now) { Object.assign(this, this.to); this.vy = this.vp = 0; } }
  reset(now) { const t = this.home; this.to.yaw = this.yaw + angDiff(this.yaw, t.yaw); this.set({ x: t.x, y: t.y, z: t.z, pitch: t.pitch, dist: t.dist, sx: t.sx, sy: t.sy }, now); if (now) this.yaw = this.to.yaw = t.yaw; this.follow = null; }
  get zoomed() { return this.to.dist < this.home.dist * 0.72; }
  turn(dx, dy) { this.to.yaw -= dx * 0.0062; this.to.pitch = clamp(this.to.pitch + dy * 0.0052, 0.10, 1.5); this.vy = dx; }
  zoom(k, px, py) { const a = this.to.dist, b = clamp(a * k, this.min, this.max); if (px !== undefined && k !== 1) { const p = this.ground(px, py); if (p) { const f = 1 - b / a; this.to.x += (p[0] - this.to.x) * f; this.to.z += (p[2] - this.to.z) * f; } } this.to.dist = b; this._keep(); }
  pan(dx, dy) { const k = (this.dist * 2 * Math.tan((this.e.camera.fov * Math.PI) / 360)) / this.e.h_, c = Math.cos(this.yaw), s = Math.sin(this.yaw), a = -dx * k, b = (-dy * k) / Math.max(0.35, Math.sin(this.pitch)); this.to.x += a * c + b * s; this.to.z += -a * s + b * c; this._keep(); }
  _keep() { const f = smooth(this.home.dist * 1.1, 4, this.to.dist); this.to.x = clamp(this.to.x, -this.bx * f - Math.abs(this.home.x), this.bx * f + Math.abs(this.home.x)); this.to.z = clamp(this.to.z, -this.bz * f - Math.abs(this.home.z), this.bz * f + Math.abs(this.home.z)); }
  look(x, z, dist, o = {}) { this.set({ x, z, dist, ...o }); }
  shake(k) { this.trauma = Math.min(1, this.trauma + k); }
  // point on the ground plane under a screen position (css pixels)
  ray(px, py) { const e = this.e, c = e.camera, t = Math.tan((c.fov * Math.PI) / 360), nx = ((px / e.w) * 2 - 1 - this.sx) * t * c.aspect, ny = (1 - (py / e.h_) * 2 - this.sy) * t, m = c.matrixWorld.elements, d = [m[0] * nx + m[4] * ny - m[8], m[1] * nx + m[5] * ny - m[9], m[2] * nx + m[6] * ny - m[10]], l = Math.hypot(...d); return { o: [c.position.x, c.position.y, c.position.z], d: d.map((v) => v / l) }; }
  ground(px, py, y = 0) { const { o, d } = this.ray(px, py); if (d[1] > -0.01) return null; const t = (y - o[1]) / d[1]; return [o[0] + d[0] * t, y, o[2] + d[2] * t]; }
  // where a point of the world is on the screen (css pixels); out[2] < 0 behind the camera
  screen(x, y, z, out = [0, 0, 0]) { const c = this.e.camera, v = c.matrixWorldInverse.elements, a = v[0] * x + v[4] * y + v[8] * z + v[12], b = v[1] * x + v[5] * y + v[9] * z + v[13], w = -(v[2] * x + v[6] * y + v[10] * z + v[14]), t = Math.tan((c.fov * Math.PI) / 360); out[0] = ((a / (w * t * c.aspect) + this.sx) * 0.5 + 0.5) * this.e.w; out[1] = (0.5 - (b / (w * t) + this.sy) * 0.5) * this.e.h_; out[2] = w; return out; }
  update(dt) {
    this.t += dt; const o = this.to, k = this.soft; if (this.auto) { o.yaw += this.auto * dt; } if (this.follow) { const f = this.follow(); if (f) { o.x = f[0]; o.z = f[1]; if (f[2] !== undefined) o.y = f[2]; } }
    for (const a of ['x', 'y', 'z', 'yaw', 'pitch', 'dist', 'sx', 'sy']) this[a] = damp(this[a], o[a], k, dt); this.trauma = Math.max(0, this.trauma - dt * 1.5); const s = this.trauma * this.trauma * (this.shaky ?? 1), n = (i) => (noise2(this.t * 17, i * 9.7) - 0.5) * 2 * s;
    const c = this.e.camera, cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), d = this.dist, X = this.x + n(1) * 0.22, Y = this.y + n(2) * 0.22, Z = this.z + n(3) * 0.22; let ex = X + Math.sin(this.yaw) * cp * d, ey = Y + sp * d, ez = Z + Math.cos(this.yaw) * cp * d; if (this.floor) ey = Math.max(ey, this.floor(ex, ez) + 0.22);
    c.position.set(ex, ey, ez); c.up.set(0, 1, 0); if (this.pitch > 1.45) c.up.set(-Math.sin(this.yaw), 0.05, -Math.cos(this.yaw)); c.lookAt(X, Y, Z); if (s) c.rotateZ(n(4) * 0.03); c.near = clamp(d * 0.03, 0.04, 0.4); c.far = 180; c.updateProjectionMatrix(); if (this.sx || this.sy) { const m = c.projectionMatrix.elements; m[8] -= this.sx; m[9] -= this.sy; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); } c.updateMatrixWorld(); const near = smooth(this.home.dist * 0.95, 5, d); this.e.focus = Math.hypot(ex - X, ey - Y, ez - Z); this.e.focusR = lerp(14, Math.max(1.1, d * 0.95), near); this.e.dofAmt = lerp(0.3, 0.9, smooth(12, 3.5, d)) * (this.dof ?? 1);
    const R = lerp(10.4, clamp(d * 0.62, 2.6, 10.4), near); this.e.setBounds(clamp(X, -7, 7) * near, 0, clamp(Z, -4, 4) * near, R);
  }
}
