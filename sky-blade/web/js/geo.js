// Growable mesh builder used for trees, rocks, buildings and props.
import { THREE, V, TAU, clamp, lerp } from './core.js';
const _a = V(), _b = V(), _c = V(), _d = V();
export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.m = null; this.col = [1, 0, 0, 1]; }
  get count() { return this.p.length / 3; }
  v(x, y, z, nx, ny, nz, u = 0, w = 0, c = this.col) { const k = this.p.length / 3; this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, w); this.c.push(c[0], c[1], c[2], c[3] ?? 1); return k; }
  tri(a, b, c) { this.i.push(a, b, c); }
  /** four corners counter-clockwise seen from outside */
  quad(a, b, c, d, uv = [0, 0, 1, 0, 1, 1, 0, 1], col = this.col, cols) {
    const n = _a.subVectors(b, a).cross(_b.subVectors(d, a)); if (n.lengthSq() < 1e-12) n.subVectors(b, a).cross(_b.subVectors(c, a)); /* a corner given twice is a triangle */ n.normalize(); const k = this.count;
    [a, b, c, d].forEach((q, i) => this.v(q.x, q.y, q.z, n.x, n.y, n.z, uv[i * 2], uv[i * 2 + 1], cols ? cols[i] : col)); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); return k;
  }
  /** box centred on x,z with its base at y. rot = yaw. uv in metres */
  box(x, y, z, w, h, d, o = {}) {
    const { rot = 0, ao0 = 1, ao1 = 1, taper = 1, skip = '', uv = 1, col = this.col, tilt = 0, taperZ = taper } = o; const c = Math.cos(rot), s = Math.sin(rot), hw = w / 2, hd = d / 2, ct = Math.cos(tilt), st = Math.sin(tilt), of = (x * 1.7 + z * 2.3) % 7;
    const P = (px, py, pz) => { const k = py > 0 ? taper : 1, kz = py > 0 ? taperZ : 1; let X = px * k, Y = py, Z = pz * kz; if (tilt) { const yy = Y * ct - X * st, xx = X * ct + Y * st; X = xx; Y = yy; } return V(x + X * c + Z * s, y + Y, z - X * s + Z * c); };
    const lo = [col[0] * ao0, col[1], col[2], col[3]], hi = [col[0] * ao1, col[1], col[2], col[3]], F = (a, b, cc, dd, u0, v0, u1, v1, bot, top) => this.quad(a, b, cc, dd, [u0 * uv + of, v0 * uv, u1 * uv + of, v0 * uv, u1 * uv + of, v1 * uv, u0 * uv + of, v1 * uv], col, [bot, bot, top, top]);
    const A = P(-hw, 0, hd), B = P(hw, 0, hd), C = P(hw, 0, -hd), D = P(-hw, 0, -hd), E = P(-hw, h, hd), G = P(hw, h, hd), H = P(hw, h, -hd), I = P(-hw, h, -hd);
    if (!skip.includes('s')) F(A, B, G, E, -hw, y, hw, y + h, lo, hi); if (!skip.includes('e')) F(B, C, H, G, -hd, y, hd, y + h, lo, hi); if (!skip.includes('n')) F(C, D, I, H, -hw, y, hw, y + h, lo, hi); if (!skip.includes('w')) F(D, A, E, I, -hd, y, hd, y + h, lo, hi);
    if (!skip.includes('t')) F(E, G, H, I, -hw, -hd, hw, hd, hi, hi); if (o.bottom) F(D, C, B, A, -hw, -hd, hw, hd, lo, lo); return this;
  }
  /** surface of revolution; prof = [[r, y, ao?], ...] bottom to top */
  lathe(x, y, z, prof, seg = 12, o = {}) {
    const { a0 = 0, a1 = TAU, uvk = 1, smooth = true, col = this.col, sx = 1, sz = 1, rot = 0 } = o; const rows = []; let len = 0; const maxR = Math.max(...prof.map(q => q[0]));
    for (let r = 0; r < prof.length; r++) {
      const [R, Y, ao = 1] = prof[r], q = prof[Math.max(0, r - 1)], w = prof[Math.min(prof.length - 1, r + 1)]; if (r) len += Math.hypot(R - prof[r - 1][0], Y - prof[r - 1][1]); let dr = w[0] - q[0], dy = w[1] - q[1]; const l = Math.hypot(dr, dy) || 1; const ny = -dr / l, nr = dy / l; const row = [];
      for (let k = 0; k <= seg; k++) { const a = a0 + (a1 - a0) * k / seg + rot, c = Math.cos(a), s = Math.sin(a); row.push(this.v(x + c * R * sx, y + Y, z + s * R * sz, c * nr, ny, s * nr, (a - rot) * maxR * uvk, len * uvk, [col[0] * ao, col[1], col[2], col[3]])); } rows.push(row);
    }
    for (let r = 1; r < rows.length; r++) for (let k = 0; k < seg; k++) { const a = rows[r - 1][k], b = rows[r - 1][k + 1], c = rows[r][k + 1], d = rows[r][k]; this.i.push(a, d, b, b, d, c); }
    return this;
  }
  /** flat shaded prism with n sides */
  prism(x, y, z, r0, r1, h, n, o = {}) { const { rot = 0, ao0 = 1, ao1 = 1, cap = true, uvk = 1, col = this.col, sx = 1, sz = 1 } = o; for (let k = 0; k < n; k++) { const a = rot + k / n * TAU, b = rot + (k + 1) / n * TAU, L = 2 * r0 * Math.sin(Math.PI / n) * uvk; const P = (t, r, yy) => V(x + Math.cos(t) * r * sx, y + yy, z + Math.sin(t) * r * sz); const lo = [col[0] * ao0, col[1], col[2], col[3]], hi = [col[0] * ao1, col[1], col[2], col[3]]; this.quad(P(b, r0, 0), P(a, r0, 0), P(a, r1, h), P(b, r1, h), [(k + 1) * L, y * uvk, k * L, y * uvk, k * L, (y + h) * uvk, (k + 1) * L, (y + h) * uvk], col, [lo, lo, hi, hi]); } if (cap && r1 > .01) { const k = this.v(x, y + h, z, 0, 1, 0, x, z, [col[0] * ao1, col[1], col[2], col[3]]); for (let j = 0; j <= n; j++) { const a = rot + j / n * TAU, X = x + Math.cos(a) * r1 * sx, Z = z + Math.sin(a) * r1 * sz; this.v(X, y + h, Z, 0, 1, 0, X * uvk, Z * uvk, [col[0] * ao1, col[1], col[2], col[3]]); } for (let j = 0; j < n; j++) this.i.push(k, k + j + 2, k + j + 1); } return this; }
  /** tube along points with radii */
  tube(pts, rad, seg = 6, o = {}) {
    const { uvk = 1, cols, col = this.col, close = false, squash = 1 } = o; let up = V(0, 1, 0), prev = null, len = 0; const R = i => typeof rad === 'function' ? rad(i / (pts.length - 1)) : Array.isArray(rad) ? rad[i] : rad;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], d = _a.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(0, i - 1)]).normalize().clone(); if (!prev) { up = Math.abs(d.y) > .9 ? V(1, 0, 0) : V(0, 1, 0); } const s = V().crossVectors(d, up).normalize(), u = V().crossVectors(s, d).normalize(); up = u; if (i) len += p.distanceTo(pts[i - 1]); const row = [], r = R(i), c = cols ? cols[i] : col;
      for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, x = Math.cos(a), y = Math.sin(a) * squash, nx = s.x * x + u.x * y, ny = s.y * x + u.y * y, nz = s.z * x + u.z * y; row.push(this.v(p.x + nx * r, p.y + ny * r, p.z + nz * r, nx, ny, nz, k / seg * Math.max(1, Math.round(r * 6.3 * uvk)), len * uvk, c)); }
      if (prev) for (let k = 0; k < seg; k++) this.i.push(prev[k], row[k], prev[k + 1], prev[k + 1], row[k], row[k + 1]); prev = row;
    }
    return this;
  }
  /** card: centre, right and up vectors (half sizes), uv rect [u0,v0,u1,v1], one normal */
  card(c, r, u, uv, n, col = this.col, colTop) { const k = this.count, P = (a, b) => [c.x + r.x * a + u.x * b, c.y + r.y * a + u.y * b, c.z + r.z * a + u.z * b]; [[-1, -1, 0, 1], [1, -1, 2, 1], [1, 1, 2, 3], [-1, 1, 0, 3]].forEach(([a, b, q, w], i) => { const p = P(a, b); this.v(p[0], p[1], p[2], n.x, n.y, n.z, uv[q], uv[w], i > 1 && colTop ? colTop : col); }); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); return this; }
  /** append another Geo, moved */
  add(g, m4) { const b = this.count, nm = m4 && new THREE.Matrix3().getNormalMatrix(m4); for (let k = 0; k < g.p.length; k += 3) { const a = V(g.p[k], g.p[k + 1], g.p[k + 2]), n = V(g.n[k], g.n[k + 1], g.n[k + 2]); if (m4) { a.applyMatrix4(m4); n.applyMatrix3(nm).normalize(); } this.p.push(a.x, a.y, a.z); this.n.push(n.x, n.y, n.z); } for (const q of g.u) this.u.push(q); for (const q of g.c) this.c.push(q); for (const q of g.i) this.i.push(q + b); return this; }
  xform(m4, from = 0) { const nm = new THREE.Matrix3().getNormalMatrix(m4); for (let k = from * 3; k < this.p.length; k += 3) { _a.set(this.p[k], this.p[k + 1], this.p[k + 2]).applyMatrix4(m4); _b.set(this.n[k], this.n[k + 1], this.n[k + 2]).applyMatrix3(nm).normalize(); this.p[k] = _a.x; this.p[k + 1] = _a.y; this.p[k + 2] = _a.z; this.n[k] = _b.x; this.n[k + 1] = _b.y; this.n[k + 2] = _b.z; } return this; }
  build() {
    const g = new THREE.BufferGeometry(), N = this.count; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    const nn = new Int8Array(N * 4); for (let k = 0; k < N; k++) for (let j = 0; j < 3; j++) nn[k * 4 + j] = clamp(this.n[k * 3 + j], -1, 1) * 127; g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2)); const cc = new Uint8Array(N * 4); for (let k = 0; k < N * 4; k++) cc[k] = clamp(this.c[k]) * 255; g.setAttribute('col4', new THREE.BufferAttribute(cc, 4, true));
    g.setIndex(N > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
