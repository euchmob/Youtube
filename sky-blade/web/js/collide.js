// Static collision: upright boxes, cylinders, floors and ramps in a hash grid. Characters are upright cylinders.
import { clamp } from './core.js';
const CS = 8, key = (i, j) => (i + 512) * 1024 + (j + 512);
export class World {
  constructor(ter) { this.ter = ter; this.grid = new Map(); this.stamp = 0; this.water = () => -99; }
  put(o, x0, z0, x1, z1) { o.st = 0; for (let i = Math.floor(x0 / CS); i <= Math.floor(x1 / CS); i++) for (let j = Math.floor(z0 / CS); j <= Math.floor(z1 / CS); j++) { const k = key(i, j); let c = this.grid.get(k); if (!c) this.grid.set(k, c = []); c.push(o); } return o; }
  /** solid box: centre, half sizes, yaw, bottom and top */
  box(x, z, hw, hd, yaw, y0, y1, o = {}) { const c = Math.cos(yaw), s = Math.sin(yaw), ex = Math.abs(hw * c) + Math.abs(hd * s), ez = Math.abs(hw * s) + Math.abs(hd * c); return this.put({ t: 0, x, z, hw, hd, c, s, y0, y1, ...o }, x - ex, z - ez, x + ex, z + ez); }
  cyl(x, z, r, y0, y1, o = {}) { return this.put({ t: 1, x, z, r, y0, y1, ...o }, x - r, z - r, x + r, z + r); }
  /** walkable ramp; height goes from ya at local -hd to yb at local +hd */
  ramp(x, z, hw, hd, yaw, ya, yb, o = {}) { const c = Math.cos(yaw), s = Math.sin(yaw), ex = Math.abs(hw * c) + Math.abs(hd * s), ez = Math.abs(hw * s) + Math.abs(hd * c); return this.put({ t: 2, x, z, hw, hd, c, s, ya, yb, y0: Math.min(ya, yb) - 3, y1: Math.max(ya, yb), ...o }, x - ex, z - ez, x + ex, z + ez); }
  near(x, z, r, f) { const st = ++this.stamp; for (let i = Math.floor((x - r) / CS); i <= Math.floor((x + r) / CS); i++) for (let j = Math.floor((z - r) / CS); j <= Math.floor((z + r) / CS); j++) { const c = this.grid.get(key(i, j)); if (c) for (const o of c) if (o.st !== st && !o.off) { o.st = st; f(o); } } }
  /** height of the ground below feet height y (steps up to `step`) */
  ground(x, z, y, step = .55, r = .18) {
    let g = this.ter ? this.ter.H(x, z) : -999; this.gtype = 0; this.near(x, z, r, o => {
      if (o.t === 1) { if (o.y1 <= y + step && o.y1 > g && (x - o.x) ** 2 + (z - o.z) ** 2 < (o.r + r) ** 2) { g = o.y1; this.gtype = o.f || 1; } return; }
      const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c; if (Math.abs(lx) > o.hw + r || Math.abs(lz) > o.hd + r) return;
      const h = o.t === 2 ? o.ya + (o.yb - o.ya) * clamp((lz + o.hd) / (2 * o.hd)) : o.y1; if (h <= y + step && h > g) { g = h; this.gtype = o.f || 1; }
    }); return g;
  }
  /** push an upright cylinder out of walls. p = {x,y,z}; returns true when touching something */
  push(p, r, h, step = .55) {
    let hit = false; for (let it = 0; it < 3; it++) { let moved = false; this.near(p.x, p.z, r + .1, o => {
      if (o.t === 2) return; if (o.y1 <= p.y + step || o.y0 >= p.y + h) return;
      if (o.t === 1) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), R = o.r + r; if (d < R) { const k = d > 1e-4 ? (R - d) / d : 0; p.x += dx * k || R; p.z += dz * k; moved = hit = true; } return; }
      const dx = p.x - o.x, dz = p.z - o.z; let lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c; const cx = clamp(lx, -o.hw, o.hw), cz = clamp(lz, -o.hd, o.hd); let ex = lx - cx, ez = lz - cz, d = Math.hypot(ex, ez);
      if (d >= r) return; if (d > 1e-5) { const k = r / d; lx = cx + ex * k; lz = cz + ez * k; } else { const px = o.hw - Math.abs(lx), pz = o.hd - Math.abs(lz); if (px < pz) lx = (lx < 0 ? -1 : 1) * (o.hw + r); else lz = (lz < 0 ? -1 : 1) * (o.hd + r); }
      p.x = o.x + lx * o.c + lz * o.s; p.z = o.z - lx * o.s + lz * o.c; moved = hit = true;
    }); if (!moved) break; } return hit;
  }
  /** distance along a ray to the first wall or ground, for the camera, arrows and spells */
  cast(o, d, max, r = 0, ground = true) {
    let best = max; const steps = Math.ceil(max / CS) + 1, st0 = new Set();
    for (let k = 0; k <= steps; k++) { const t = Math.min(max, k * CS), x = o.x + d.x * t, z = o.z + d.z * t; this.near(x, z, CS * .75, b => { if (b.t === 2 || b.nocam || st0.has(b)) return; st0.add(b);
      if (b.t === 1) { const ox = o.x - b.x, oz = o.z - b.z, A = d.x * d.x + d.z * d.z, B = ox * d.x + oz * d.z, R = b.r + r, Cc = ox * ox + oz * oz - R * R; if (A < 1e-6 || Cc < 0) return; const D = B * B - A * Cc; if (D < 0) return; const tt = (-B - Math.sqrt(D)) / A; if (tt > 0 && tt < best) { const y = o.y + d.y * tt; if (y > b.y0 && y < b.y1 + r) best = tt; } return; }
      const ox = o.x - b.x, oz = o.z - b.z, lx = ox * b.c - oz * b.s, lz = ox * b.s + oz * b.c, dx = d.x * b.c - d.z * b.s, dz = d.x * b.s + d.z * b.c; let t0 = 0, t1 = best; const ax = (p, q, lo, hi) => { if (Math.abs(q) < 1e-7) return p > lo && p < hi; let a = (lo - p) / q, c = (hi - p) / q; if (a > c) [a, c] = [c, a]; if (a > t0) t0 = a; if (c < t1) t1 = c; return t0 <= t1; };
      if (ax(lx, dx, -b.hw - r, b.hw + r) && ax(o.y, d.y, b.y0, b.y1 + r) && ax(lz, dz, -b.hd - r, b.hd + r) && t0 > 0 && t0 < best) best = t0; }); }
    if (ground && this.ter) { let t = 0; const s = max > 30 ? 1 : .4; while (t < best) { if (o.y + d.y * t < this.ter.H(o.x + d.x * t, o.z + d.z * t) + r * .8) { best = Math.max(0, t - s * .5); break; } t += s; } }
    return best;
  }
}
