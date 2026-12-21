// Geo: a tiny modelling language. Every character, monster and tree in the game
// is sculpted in code with these primitives (no image or model files at all).
// Models face +Z, stand on y = 0, and one unit equals one map tile.
import { TAU, PI, hex, noise2, lerp } from '../core/util.js';

const norm3 = (x, y, z) => { const l = Math.sqrt(x * x + y * y + z * z) || 1; return [x / l, y / l, z / l]; };

// 3x4 affine helpers, rotation order: roll (z), pitch (x), then yaw (y)
export function affine(p, r, s) {
  const [rx, ry, rz] = r || [0, 0, 0];
  const sx = Array.isArray(s) ? s[0] : s ?? 1, sy = Array.isArray(s) ? s[1] : s ?? 1, sz = Array.isArray(s) ? s[2] : s ?? 1;
  const cx = Math.cos(rx), dx = Math.sin(rx), cy = Math.cos(ry), dy = Math.sin(ry), cz = Math.cos(rz), dz = Math.sin(rz);
  return [
    (cy * cz + dy * dx * dz) * sx, (-cy * dz + dy * dx * cz) * sy, dy * cx * sz, p ? p[0] : 0,
    cx * dz * sx, cx * cz * sy, -dx * sz, p ? p[1] : 0,
    (-dy * cz + cy * dx * dz) * sx, (dy * dz + cy * dx * cz) * sy, cy * cx * sz, p ? p[2] : 0,
  ];
}
export function mul(a, b) {
  const o = new Array(12);
  for (let i = 0; i < 3; i++) {
    const a0 = a[i * 4], a1 = a[i * 4 + 1], a2 = a[i * 4 + 2], a3 = a[i * 4 + 3];
    for (let j = 0; j < 4; j++) o[i * 4 + j] = a0 * b[j] + a1 * b[4 + j] + a2 * b[8 + j] + (j === 3 ? a3 : 0);
  }
  return o;
}

function triangulate(pts) {
  // ear clipping for simple counter-clockwise polygons
  const idx = pts.map((_, i) => i), out = [];
  const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = 0;
  while (idx.length > 3 && guard++ < 5000) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
      const a = pts[ia], b = pts[ib], c = pts[ic];
      if (area(a, b, c) <= 1e-9) continue;
      let ok = true;
      for (const j of idx) {
        if (j === ia || j === ib || j === ic) continue;
        const q = pts[j];
        if (area(a, b, q) >= -1e-9 && area(b, c, q) >= -1e-9 && area(c, a, q) >= -1e-9) { ok = false; break; }
      }
      if (ok) { out.push(ia, ib, ic); idx.splice(i, 1); cut = true; break; }
    }
    if (!cut) idx.splice(0, 1);
  }
  if (idx.length === 3) out.push(idx[0], idx[1], idx[2]);
  return out;
}

// smooth closed/open curve through 2D points (Catmull-Rom)
export function curve2(pts, closed = true, sub = 4) {
  const n = pts.length, out = [];
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    for (let k = 0; k < sub; k++) {
      const t = k / sub, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
    }
  }
  if (!closed) out.push(at(n - 1).slice());
  return out;
}
const curve3 = (pts, t) => {
  const n = pts.length - 1, f = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(f), u = f - i;
  const g = (k) => pts[Math.max(0, Math.min(n, k))];
  const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), u2 = u * u, u3 = u2 * u;
  return [0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u3));
};

// 5x5 pixel glyphs for signs
const GLYPH = {
  A: '01110100011111110001 10001', B: '11110100011111010001 11110', C: '01111100001000010000 01111', D: '11110100011000110001 11110',
  E: '11111100001111010000 11111', F: '11111100001111010000 10000', G: '01111100001001110001 01111', H: '10001100011111110001 10001',
  I: '01110001000010000100 01110', K: '10001100101110010010 10001', L: '10000100001000010000 11111', M: '10001110111010110001 10001',
  N: '10001110011010110011 10001', O: '01110100011000110001 01110', P: '11110100011111010000 10000', R: '11110100011111010010 10001',
  S: '01111100000111000001 11110', T: '11111001000010000100 00100', U: '10001100011000110001 01110', V: '10001100011000101010 00100',
  W: '10001100011010111011 10001', X: '10001010100010001010 10001', Y: '10001010100010000100 00100', Z: '11111000100010001000 11111',
  0: '01110100111010111001 01110', 4: '10010100101111100010 00010', 1: '00100011000010000100 01110', '!': '00100001000010000000 00100',
  '?': '01110100010011000000 00100', '%': '11001110100010001011 10011', $: '01111101000111000101 11110', "'": '00100001000000000000 00000',
};

export class Geo {
  constructor(detail = 1) {
    this.lod = detail;
    this.P = []; this.N = []; this.S = []; this.C = []; this.M = []; this.I = [];
    this.bones = [{ name: 'root', parent: -1, pivot: [0, 0, 0] }];
    this.map = { root: 0 };
    this.cur = 0;
    this.c = [1, 1, 1]; this.c2 = null; this.glow = 0; this.gloss = 0.15; this.ol = 1;
    this.stack = [];
    this.sway = 0;
  }
  // ---- bones / state -------------------------------------------------------
  bone(name, pivot = [0, 0, 0], parent = 'root') {
    if (this.map[name] !== undefined) throw new Error('duplicate bone ' + name);
    const pi = this.map[parent];
    if (pi === undefined) throw new Error('no parent bone ' + parent);
    this.map[name] = this.bones.length;
    this.bones.push({ name, parent: pi, pivot });
    this.cur = this.map[name];
    return this;
  }
  to(name) { if (this.map[name] === undefined) throw new Error('no bone ' + name); this.cur = this.map[name]; return this; }
  col(c, c2) { this.c = hex(c); this.c2 = c2 ? hex(c2) : null; return this; }
  mat(glow = 0, gloss = 0.15, ol = 1) { this.glow = glow; this.gloss = gloss; this.ol = ol; return this; }
  push(p, r, s) { const m = affine(p, r, s); this.stack.push(this.stack.length ? mul(this.stack[this.stack.length - 1], m) : m); return this; }
  pop() { this.stack.pop(); return this; }
  both(fn) { for (const s of [-1, 1]) fn(s); return this; }

  // ---- low level -----------------------------------------------------------
  _n(v, lo) { return Math.max(lo, Math.round(v * this.lod)); }
  _emit(P, N, I, o = {}, hard = false) {
    let m = affine(o.p, o.r, o.s);
    if (this.stack.length) m = mul(this.stack[this.stack.length - 1], m);
    if (o.rough) {
      const sd = o.seed || 1, f = o.rf || 3;
      for (let i = 0; i < P.length; i++) {
        const q = P[i], n = N[i];
        const d = (noise2(q[0] * f + q[1] * 3.1, q[2] * f - q[1] * 2.3, sd) - 0.5) * 2 * o.rough;
        P[i] = [q[0] + n[0] * d, q[1] + n[1] * d, q[2] + n[2] * d];
      }
    }
    if (o.flat) {
      const P2 = [], N2 = [], S2 = [], I2 = [];
      for (let i = 0; i < I.length; i += 3) {
        const a = P[I[i]], b = P[I[i + 1]], c = P[I[i + 2]];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        const n = norm3(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
        for (let k = 0; k < 3; k++) { P2.push(P[I[i + k]]); N2.push(n); S2.push(N[I[i + k]]); I2.push(P2.length - 1); }
      }
      P = P2; N = N2; I = I2; o = { ...o, _S: S2 };
      hard = true;
    }
    let S = N;
    if (hard) {
      const acc = new Map(), key = (q) => `${Math.round(q[0] * 2000)},${Math.round(q[1] * 2000)},${Math.round(q[2] * 2000)}`;
      for (let i = 0; i < P.length; i++) {
        const k = key(P[i]); let a = acc.get(k);
        if (!a) acc.set(k, (a = [0, 0, 0, new Set()]));
        const nk = key(N[i]);
        if (!a[3].has(nk)) { a[3].add(nk); a[0] += N[i][0]; a[1] += N[i][1]; a[2] += N[i][2]; }
      }
      S = P.map((q) => { const a = acc.get(key(q)); return norm3(a[0], a[1], a[2]); });
    }
    // cofactor matrix keeps normals right under stretch and mirroring
    const [a, b, c, , d, e, f, , g, h, i3] = m;
    const co = [e * i3 - f * h, f * g - d * i3, d * h - e * g, c * h - b * i3, a * i3 - c * g, b * g - a * h, b * f - c * e, c * d - a * f, a * e - b * d];
    const det = a * co[0] + b * co[1] + c * co[2], sg = det < 0 ? -1 : 1;
    let y0 = Infinity, y1 = -Infinity;
    for (const q of P) { if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
    const col = o.c ? hex(o.c) : this.c, col2 = o.c2 ? hex(o.c2) : o.c ? null : this.c2;
    const glow = o.glow ?? this.glow, gloss = o.gloss ?? this.gloss, ol = o.ol ?? this.ol, sway = o.sway ?? this.sway;
    const base = this.P.length / 3;
    const tn = (n) => norm3((co[0] * n[0] + co[1] * n[1] + co[2] * n[2]) * sg, (co[3] * n[0] + co[4] * n[1] + co[5] * n[2]) * sg, (co[6] * n[0] + co[7] * n[1] + co[8] * n[2]) * sg);
    for (let i = 0; i < P.length; i++) {
      const q = P[i];
      this.P.push(a * q[0] + b * q[1] + c * q[2] + m[3], d * q[0] + e * q[1] + f * q[2] + m[7], g * q[0] + h * q[1] + i3 * q[2] + m[11]);
      const n = tn(N[i]), s = S === N ? n : tn(S[i]);
      this.N.push(n[0], n[1], n[2]); this.S.push(s[0], s[1], s[2]);
      if (col2) { const t = (q[1] - y0) / (y1 - y0 || 1); this.C.push(lerp(col2[0], col[0], t), lerp(col2[1], col[1], t), lerp(col2[2], col[2], t)); }
      else this.C.push(col[0], col[1], col[2]);
      // w holds the bone index for characters, or how much it sways for plants
      this.M.push(glow, gloss, ol, this.asStatic ? sway * (typeof sway === 'number' ? 1 : 0) : this.cur / 255);
    }
    if (sg > 0) for (const k of I) this.I.push(base + k);
    else for (let k = 0; k < I.length; k += 3) this.I.push(base + I[k], base + I[k + 2], base + I[k + 1]);
    return this;
  }

  // ---- primitives ----------------------------------------------------------
  // ellipsoid. r: radius or [rx, ry, rz]; o.top / o.bot cut it by polar angle
  ball(r, p, o = {}) {
    const R = Array.isArray(r) ? r : [r, r, r], big = Math.max(R[0], R[1], R[2]);
    const w = o.w || this._n(big > 0.21 ? 18 : big > 0.12 ? 13 : big > 0.05 ? 10 : big > 0.025 ? 8 : 6, 5), h = o.h || this._n(big > 0.21 ? 12 : big > 0.12 ? 9 : big > 0.05 ? 7 : big > 0.025 ? 5 : 4, 4);
    const t0 = o.top || 0, t1 = o.bot || PI, P = [], N = [], I = [];
    for (let j = 0; j <= h; j++) {
      const t = lerp(t0, t1, j / h), st = Math.sin(t), ct = Math.cos(t);
      for (let i = 0; i <= w; i++) { const a = (i / w) * TAU, n = [st * Math.sin(a), ct, st * Math.cos(a)]; P.push(n); N.push(n); }
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = j * (w + 1) + i, b = a + w + 1;
      if (!(j === h - 1 && t1 >= PI - 1e-4)) I.push(b, b + 1, a + 1);
      if (!(j === 0 && t0 < 1e-4)) I.push(b, a + 1, a);
    }
    if (o.cap && t1 < PI - 1e-4) {
      const y = Math.cos(t1), q = Math.sin(t1), c0 = P.length; P.push([0, y, 0]); N.push([0, -1, 0]);
      for (let i = 0; i <= w; i++) { const a = (i / w) * TAU; P.push([q * Math.sin(a), y, q * Math.cos(a)]); N.push([0, -1, 0]); }
      for (let i = 0; i < w; i++) I.push(c0, c0 + i + 2, c0 + i + 1);
    }
    const s = o.s || 1, sc = Array.isArray(s) ? s : [s, s, s];
    return this._emit(P, N, I, { ...o, p, s: [R[0] * sc[0], R[1] * sc[1], R[2] * sc[2]] });
  }
  // surface of revolution, profile [[r, y], ...] from bottom to top
  lathe(prof, p, o = {}) {
    const mr = Math.max(...prof.map((q) => q[0])), seg = o.seg || this._n(mr > 0.3 ? 20 : mr > 0.12 ? 16 : mr > 0.05 ? 10 : 8, 6), crease = Math.cos(o.crease ?? 0.75);
    const P = [], N = [], I = [], sn = [];
    for (let k = 0; k < prof.length - 1; k++) { const dr = prof[k + 1][0] - prof[k][0], dy = prof[k + 1][1] - prof[k][1], l = Math.hypot(dr, dy) || 1; sn.push([dy / l, -dr / l]); }
    const avg = (k, e) => {
      const n = sn[k], q = sn[k + e];
      if (!q || n[0] * q[0] + n[1] * q[1] < crease) return n;
      const x = n[0] + q[0], y = n[1] + q[1], l = Math.hypot(x, y) || 1; return [x / l, y / l];
    };
    for (let k = 0; k < sn.length; k++) {
      const a = prof[k], b = prof[k + 1], na = avg(k, -1), nb = avg(k, 1), s0 = P.length;
      for (let i = 0; i <= seg; i++) {
        const t = (i / seg) * TAU + (o.a0 || 0), s = Math.sin(t), c = Math.cos(t);
        P.push([a[0] * s, a[1], a[0] * c], [b[0] * s, b[1], b[0] * c]);
        N.push([na[0] * s, na[1], na[0] * c], [nb[0] * s, nb[1], nb[0] * c]);
      }
      for (let i = 0; i < seg; i++) {
        const bl = s0 + i * 2, tl = bl + 1, br = bl + 2, tr = bl + 3;
        if (a[0] > 1e-5) I.push(bl, br, tr);
        if (b[0] > 1e-5) I.push(bl, tr, tl);
      }
    }
    return this._emit(P, N, I, { ...o, p }, true);
  }
  // cylinder / cone, centred on p. o.b rounds the rims
  cyl(rt, rb, h, p, o = {}) {
    const b = Math.min(o.b ?? 0, h * 0.49), y = h / 2, prof = [];
    if (rb > 0) { prof.push([0, -y]); if (b) { prof.push([Math.max(rb - b, 0), -y], [rb - b * 0.29, -y + b * 0.29], [rb, -y + b]); } else prof.push([rb, -y]); } else prof.push([0, -y]);
    if (rt > 0) { if (b) prof.push([rt, y - b], [rt - b * 0.29, y - b * 0.29], [Math.max(rt - b, 0), y]); else prof.push([rt, y]); prof.push([0, y]); } else prof.push([0, y]);
    return this.lathe(prof, p, o);
  }
  cone(r, h, p, o = {}) { return this.lathe([[0, 0], [r, 0], [r * 0.52, h * 0.5], [0, h]], p, { crease: 0.6, ...o }); }
  // rounded box
  box(d, p, o = {}) {
    const [w, h, l] = [d[0] / 2, d[1] / 2, d[2] / 2], b = Math.min(o.b ?? Math.min(w, h, l) * 0.35, w, h, l), P = [], N = [], I = [];
    const H = [w, h, l], faces = [[0, 1, 2, 1], [0, 1, 2, -1], [2, 1, 0, -1], [2, 1, 0, 1], [0, 2, 1, -1], [0, 2, 1, 1]];
    for (const [u, v, n, sg] of faces) {
      const hard = b <= 1e-6, m = hard ? 2 : 4, s0 = P.length;
      const U = hard ? [-H[u], H[u]] : [-H[u], -H[u] + b, H[u] - b, H[u]], V = hard ? [-H[v], H[v]] : [-H[v], -H[v] + b, H[v] - b, H[v]];
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
        const q = [0, 0, 0]; q[u] = U[i]; q[v] = V[j]; q[n] = H[n] * sg;
        const inn = q.map((x, k) => Math.max(-H[k] + b, Math.min(H[k] - b, x)));
        const nn = b > 1e-6 ? norm3(q[0] - inn[0], q[1] - inn[1], q[2] - inn[2]) : [0, 1, 2].map((k) => (k === n ? sg : 0));
        P.push([inn[0] + nn[0] * b, inn[1] + nn[1] * b, inn[2] + nn[2] * b]); N.push(nn);
      }
      const e1 = [0, 0, 0], e2 = [0, 0, 0]; e1[u] = 1; e2[v] = 1;
      const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], flip = cr[n] * sg < 0;
      for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) {
        const a = s0 + j * m + i, bb = a + 1, c = a + m + 1, dd = a + m;
        if (flip) I.push(a, c, bb, a, dd, c); else I.push(a, bb, c, a, c, dd);
      }
    }
    return this._emit(P, N, I, { ...o, p }, b <= 1e-6);
  }
  // torus around Y. o.arc for partial rings
  torus(R, r, p, o = {}) {
    const w = o.w || this._n(R > 0.25 ? 20 : R > 0.1 ? 15 : 10, 7), h = o.h || (r > 0.03 ? this._n(6, 5) : this._n(5, 4)), arc = o.arc ?? TAU, a0 = o.a0 || 0, P = [], N = [], I = [];
    for (let i = 0; i <= w; i++) {
      const a = a0 + (i / w) * arc, s = Math.sin(a), c = Math.cos(a);
      for (let j = 0; j <= h; j++) { const t = (j / h) * TAU, ct = Math.cos(t), st = Math.sin(t); P.push([(R + r * ct) * s, r * st, (R + r * ct) * c]); N.push([ct * s, st, ct * c]); }
    }
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { const a = i * (h + 1) + j, b = a + h + 1; I.push(a, b, b + 1, a, b + 1, a + 1); }
    if (arc < TAU - 1e-3) for (const e of [0, w]) {
      const a = a0 + (e / w) * arc, s = Math.sin(a), c = Math.cos(a), sg = e ? 1 : -1, n = [c * sg, 0, -s * sg], c0 = P.length;
      P.push([R * s, 0, R * c]); N.push(n);
      for (let j = 0; j <= h; j++) { const t = (j / h) * TAU; P.push([(R + r * Math.cos(t)) * s, r * Math.sin(t), (R + r * Math.cos(t)) * c]); N.push(n); }
      for (let j = 0; j < h; j++) if (e) I.push(c0, c0 + 2 + j, c0 + 1 + j); else I.push(c0, c0 + 1 + j, c0 + 2 + j);
    }
    return this._emit(P, N, I, { ...o, p });
  }
  // tube through 3D points; r is a number, a list, or a function of t
  tube(pts, r, o = {}) {
    const seg = this._n(o.seg || Math.max(4, (pts.length - 1) * 4), pts.length === 2 ? 1 : pts.length), P = [], N = [], I = [], fl = o.fl || 1;
    const rad = (t) => { if (typeof r === 'function') return r(t); if (typeof r === 'number') return r; const f = t * (r.length - 1), i = Math.min(r.length - 2, Math.floor(f)); return lerp(r[i], r[i + 1], f - i); };
    const sd = o.sides || this._n(Math.max(rad(0), rad(0.5), rad(1)) > 0.045 ? 8 : 6, 5);
    const rings = [], C = []; for (let i = 0; i <= seg; i++) C.push(pts.length === 2 ? [0, 1, 2].map((k) => lerp(pts[0][k], pts[1][k], i / seg)) : curve3(pts, i / seg));
    const T = C.map((_, i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(seg, i + 1)]; return norm3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); });
    let U = Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const frames = T.map((t) => { const B = norm3(...cross(t, U)); U = norm3(...cross(B, t)); return [U, B]; });
    const capN = o.caps === false ? 0 : 2;
    for (let k = capN; k > 0; k--) { const a = (k / capN) * (PI / 2) * 0.98; rings.push([0, -Math.sin(a), Math.cos(a)]); }
    for (let i = 0; i <= seg; i++) rings.push([i, 0, 1]);
    for (let k = 1; k <= capN; k++) { const a = (k / capN) * (PI / 2) * 0.98; rings.push([seg, Math.sin(a), Math.cos(a)]); }
    for (const [i, off, k] of rings) {
      const rr = rad(i / seg), [u, b] = frames[i], t = T[i], c = C[i];
      const ds = 0.02, dr = off ? 0 : (rad(Math.min(1, i / seg + ds)) - rad(Math.max(0, i / seg - ds))) * 6;
      for (let j = 0; j <= sd; j++) {
        const a = (j / sd) * TAU, x = Math.cos(a), y = Math.sin(a) * fl, n = [0, 1, 2].map((q) => u[q] * Math.cos(a) * k + b[q] * Math.sin(a) * k + t[q] * (off - dr * 0.5));
        P.push([0, 1, 2].map((q) => c[q] + (u[q] * x + b[q] * y) * rr * k + t[q] * off * rr * (o.capL ?? 1))); N.push(norm3(...n));
      }
    }
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sd; j++) { const a = i * (sd + 1) + j, b = a + sd + 1; I.push(a, a + 1, b + 1, a, b + 1, b); }
    return this._emit(P, N, I, o);
  }
  // extruded outline in the XY plane (counter-clockwise points), o.b bevels the rim
  ext(pts, depth, p, o = {}) {
    let ar = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; ar += a[0] * b[1] - b[0] * a[1]; }
    if (ar < 0) pts = pts.slice().reverse();
    const n = pts.length, z = depth / 2, b = o.b ?? Math.min(z, 0.03), P = [], N = [], I = [];
    const en = pts.map((q, i) => { const w = pts[(i + 1) % n], l = Math.hypot(w[0] - q[0], w[1] - q[1]) || 1; return [(w[1] - q[1]) / l, -(w[0] - q[0]) / l]; });
    const vn = pts.map((_, i) => { const a = en[(i + n - 1) % n], c = en[i], x = a[0] + c[0], y = a[1] + c[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
    const inn = pts.map((q, i) => [q[0] - vn[i][0] * b, q[1] - vn[i][1] * b]);
    const tri = triangulate(pts);
    for (const sg of [1, -1]) {
      const s0 = P.length; for (const q of inn) { P.push([q[0], q[1], z * sg]); N.push([0, 0, sg]); }
      for (let i = 0; i < tri.length; i += 3) if (sg > 0) I.push(s0 + tri[i], s0 + tri[i + 1], s0 + tri[i + 2]); else I.push(s0 + tri[i], s0 + tri[i + 2], s0 + tri[i + 1]);
    }
    const strip = (A, za, NA, B, zb, NB) => {
      const s0 = P.length; for (let i = 0; i <= n; i++) { const k = i % n; P.push([A[k][0], A[k][1], za], [B[k][0], B[k][1], zb]); N.push(NA(k), NB(k)); }
      for (let i = 0; i < n; i++) { const a = s0 + i * 2; I.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    };
    const side = (k) => [vn[k][0], vn[k][1], 0], bev = (sg) => (k) => norm3(vn[k][0], vn[k][1], sg);
    if (b > 1e-5) { strip(pts, z - b, side, inn, z, bev(1)); if (z - b > 1e-5) strip(pts, -z + b, side, pts, z - b, side); strip(inn, -z, bev(-1), pts, -z + b, side); }
    else strip(pts, -z, side, pts, z, side);
    return this._emit(P, N, I, { ...o, p }, true);
  }
  star(n, R, r, depth, p, o = {}) {
    const pts = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU + PI / 2, q = i % 2 ? r : R; pts.push([Math.cos(a) * q, Math.sin(a) * q]); }
    return this.ext(pts, depth, p, o);
  }
  heart(s, depth, p, o = {}) {
    const pts = []; for (let i = 0; i < 24; i++) { const t = ((i + 0.5) / 24) * TAU; pts.push([(16 * Math.sin(t) ** 3 * s) / 17, ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s) / 17]); }
    return this.ext(pts, depth, p, { b: s * 0.05, ...o });
  }
  // faceted boulder
  rock(r, p, o = {}) {
    const t = (1 + Math.sqrt(5)) / 2; let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((v) => norm3(...v));
    let F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
    for (let k = 0; k < (o.sub ?? 1); k++) {
      const G = [], mid = new Map(), m = (a, b) => { const key = a < b ? a * 9999 + b : b * 9999 + a; if (mid.has(key)) return mid.get(key); V.push(norm3(V[a][0] + V[b][0], V[a][1] + V[b][1], V[a][2] + V[b][2])); mid.set(key, V.length - 1); return V.length - 1; };
      for (let i = 0; i < F.length; i += 3) { const [a, b, c] = [F[i], F[i + 1], F[i + 2]], ab = m(a, b), bc = m(b, c), ca = m(c, a); G.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca); }
      F = G;
    }
    const R = Array.isArray(r) ? r : [r, r, r], q = o.q ?? 0.22, sd = o.seed || 1;
    const P = V.map((v) => { const d = 1 + (noise2(v[0] * 1.7 + 9, v[2] * 1.7 + v[1] * 2.1 + 5, sd) - 0.5) * 2 * q; return [v[0] * d, v[1] * d, v[2] * d]; });
    return this._emit(P, V.map((v) => v.slice()), F, { flat: true, ...o, p, s: R });
  }
  // pointed gem growing up from p
  gem(r, h, p, o = {}) { return this.lathe([[0, 0], [r * 0.7, 0], [r, h * 0.62], [0, h]], p, { seg: 6, flat: true, ...o }); }
  // capsule between two points
  limb(a, b, r, o = {}) { return this.tube([a, b], r, { seg: 2, ...o }); }
  // blocky lettering, centred on p
  text(str, px, p, o = {}) {
    const w = str.length * 6 - 1; let x = -w / 2;
    this.push(p, o.r);
    for (const ch of str) {
      const g = (GLYPH[ch] || '').replace(/ /g, '');
      for (let i = 0; i < g.length; i++) if (g[i] === '1') {
        const cx = (x + (i % 5) + 0.5) * px, cy = (2 - Math.floor(i / 5)) * px;
        this.box([px, px, o.d || px], [cx, cy, 0], { ...o, r: undefined, b: 0 });
      }
      x += 6;
    }
    return this.pop();
  }
  // pair of cartoon eyes on their own blinking bone
  eyes(o) {
    const { x = 0.1, y, z, r = 0.07, look = [0, 0], tilt = 0, brow, browC = '#2a1b2e', iris, pr = 0.55, sq = 1, white = '#ffffff', name = 'eyes', yaw = 0.25, one = false, pc = '#1a1220', bw = 1 } = o;
    const keep = this.cur, parent = this.bones[keep].name;
    this.bone(name, [0, y, z], parent);
    const list = one ? [0] : [-1, 1];
    for (const s of list) {
      const cx = s * x, dir = [Math.sin(yaw * s), 0, Math.cos(yaw * s)];
      this.push([cx, y, z], [0, yaw * s, tilt * -s]);
      this.ball([r, r * sq, r * 0.62], [0, 0, 0], { c: white, gloss: 0.6, ol: 0.55 });
      if (iris) this.ball([r * pr * 1.32, r * pr * 1.32 * Math.min(1, sq), r * 0.36], [look[0] * r - s * r * 0.08, look[1] * r, r * 0.4], { c: iris, ol: 0, gloss: 0.4 });
      this.ball([r * pr, r * pr * Math.min(1.05, sq), r * 0.36], [look[0] * r - s * r * 0.08, look[1] * r, r * (iris ? 0.47 : 0.4)], { c: pc, ol: 0, gloss: 0.5 });
      this.ball(r * 0.2, [look[0] * r - r * 0.18, look[1] * r + r * 0.26, r * 0.78], { c: '#ffffff', ol: 0, glow: 0.12, gloss: 0 });
      if (brow) {
        const ang = brow === 'angry' ? 0.42 : brow === 'sad' ? -0.38 : brow === 'raise' ? 0 : 0.12, up = brow === 'raise' ? 1.5 : brow === 'angry' ? 0.92 : 1.15;
        this.box([r * 2.1 * bw, r * 0.52, r * 0.62], [0, r * up * Math.max(1, sq * 0.95), r * 0.42], { r: [0, 0, ang * s * (one ? 0 : 1)], c: browC, ol: 0.4, b: r * 0.22 });
      }
      this.pop();
    }
    this.cur = keep;
    return this;
  }

  build() {
    const n = this.P.length / 3, toU8 = (a) => { const o = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) o[i] = Math.max(0, Math.min(255, Math.round(a[i] * 255))); return o; };
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < this.P.length; i++) { const k = i % 3, v = this.P[i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    return {
      position: new Float32Array(this.P), normal: new Float32Array(this.N), smooth: new Float32Array(this.S), color: toU8(this.C), aMat: toU8(this.M),
      index: n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), bones: this.bones, map: this.map, verts: n, tris: this.I.length / 3, lo, hi,
    };
  }
}
