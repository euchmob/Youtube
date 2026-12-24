// Digital clay. Shapes are distance functions, soft unions make them melt together,
// and the result is baked into a light mesh: smooth normals, soft shading, skin weights
// and paint all come straight from the distance field.
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;

const { sqrt, abs, min, max, sin, cos, PI, hypot, floor, ceil, exp } = Math, RAD = PI / 180;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
const ELL = 0, CONE = 1, BOX = 2, CYL = 3, TOR = 4, POLY = 5, FN = 6; // shapes
const ADD = 0, SUB = 1, PAINT = 2, CUT = 3; // what a shape does to the clay
const ST = 28; // numbers per shape

// cheap value noise in 3D, for rough skins
const hash = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise3(x, y, z) {
  const a = floor(x), b = floor(y), c = floor(z), u = x - a, v = y - b, w = z - c, p = u * u * (3 - 2 * u), q = v * v * (3 - 2 * v), r = w * w * (3 - 2 * w), L = lerp;
  return L(L(L(hash(a, b, c), hash(a + 1, b, c), p), L(hash(a, b + 1, c), hash(a + 1, b + 1, c), p), q), L(L(hash(a, b, c + 1), hash(a + 1, b, c + 1), p), L(hash(a, b + 1, c + 1), hash(a + 1, b + 1, c + 1), p), q), r) * 2 - 1;
}
export const fbm3 = (x, y, z, o = 3) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += noise3(x, y, z) * a; x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return s; };

// rotation: degrees around x, then y, then z  ->  inverse matrix rows
function rotInv(r) {
  const [a, b, c] = r.map((v) => v * RAD), ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c);
  // R = Rz * Ry * Rx, we store the transpose
  const m = [cb * cc, sa * sb * cc - ca * sc, ca * sb * cc + sa * sc, cb * sc, sa * sb * sc + ca * cc, ca * sb * sc - sa * cc, -sb, sa * cb, ca * cb];
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
}
// y axis along a direction, with an optional twist
function toInv(d, tw = 0) {
  const l = hypot(...d) || 1, y = d.map((v) => v / l); let x = abs(y[1]) > 0.999 ? [1, 0, 0] : [y[2], 0, -y[0]]; let q = hypot(...x); x = x.map((v) => v / q);
  let z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  if (tw) { const c = cos(tw * RAD), s = sin(tw * RAD), a = x.map((v, i) => v * c + z[i] * s), b = z.map((v, i) => v * c - x[i] * s); x = a; z = b; }
  return [...x, ...y, ...z];
}

let clusters = 0;
export class Group {
  constructor(m, name, o) { this.m = m; this.name = name; this.o = { res: 0, k: 0.03, ...o }; this.P = []; this.raw = []; this.node = o.node || ''; }
  _push(type, bone, c, inv, prm, R, slot, o) {
    const add = (mir) => {
      const cc = mir ? [-c[0], c[1], c[2]] : c, iv = !inv ? (mir && (type === POLY || type === FN) ? [-1, 0, 0, 0, 1, 0, 0, 0, 1] : null) : mir ? [-inv[0], inv[1], inv[2], -inv[3], inv[4], inv[5], -inv[6], inv[7], inv[8]] : inv, mb = (b) => (mir && /L$/.test(b) ? b.slice(0, -1) + 'R' : b);
      const p = { type, bone: this.m.b(this._bn(mb(bone))), bone2: o.b2 ? this.m.b(this._bn(mb(o.b2))) : -1, c: cc, inv: iv, prm: mir && type === CONE ? [-prm[0], prm[1], prm[2], -prm[3], prm[4], prm[5], prm[6], prm[7]] : prm, R, slot: slot === undefined || slot === null ? -1 : this.m.s(slot), op: o.sub ? SUB : o.paint ? PAINT : o.cut ? CUT : ADD, k: o.k ?? this.o.k, kc: o.kc ?? -1, nz: o.nz || null, poly: o.poly || null, fn: o.fn || null, mir, w: o.w ?? 0.006, sh: o.sh || 0 };
      this.P.push(this._tf(p));
    };
    if (o.m !== 'only') add(false); if (o.m) add(true); return this;
  }
  // t: {p:[x,y,z], s, r:[deg], m: mirror too, b: name => other bone name}; everything made inside fn is moved by it
  at(t, fn) {
    const run = (mir) => {
      const s = t.s ?? 1, R = t.r ? rotInv(t.r) : [1, 0, 0, 0, 1, 0, 0, 0, 1], p = t.p || [0, 0, 0], up = this.T, bn = (n) => { let q = typeof t.b === 'function' ? t.b(n) : t.b ? t.b[n] ?? n : n; if (mir) q = /L$/.test(q) ? q.slice(0, -1) + 'R' : q; return up ? up.bone(q) : q; };
      // forward matrix = transpose of R, then mirror, then scale
      let F = [R[0] * s, R[3] * s, R[6] * s, R[1] * s, R[4] * s, R[7] * s, R[2] * s, R[5] * s, R[8] * s], P = p.slice(); if (mir) { F = F.map((v, i) => (i < 3 ? -v : v)); P[0] = -P[0]; } let S = s, flip = mir ? 1 : 0;
      if (up) { const G = up.F, q = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) q.push(G[i * 3] * F[j] + G[i * 3 + 1] * F[3 + j] + G[i * 3 + 2] * F[6 + j]); P = [0, 1, 2].map((i) => G[i * 3] * P[0] + G[i * 3 + 1] * P[1] + G[i * 3 + 2] * P[2] + up.P[i]); F = q; S *= up.S; flip ^= up.flip; }
      const n0 = this.P.length; this.T = { F, P, S, flip, bone: bn }; fn(this); this.T = up; const nw = this.P.slice(n0); if (nw.some((q) => q.op === SUB || q.op === PAINT)) { const id = ++clusters; for (const q of nw) q.cl ||= id; } // cuts and paint stay inside their own cluster
    };
    run(false); if (t.m) run(true); return this;
  }
  _tf(p) {
    const T = this.T; if (!T) return p; const { F, P, S } = T, X = (v) => [F[0] * v[0] + F[1] * v[1] + F[2] * v[2], F[3] * v[0] + F[4] * v[1] + F[5] * v[2], F[6] * v[0] + F[7] * v[1] + F[8] * v[2]]; p.c = X(p.c).map((v, i) => v + P[i]);
    const iv = p.inv || [1, 0, 0, 0, 1, 0, 0, 0, 1], k = 1 / S; if (p.type === CONE) { const q = p.prm; p.prm = [...X(q.slice(0, 3)), ...X(q.slice(3, 6)), q[6] * S, q[7] * S]; } else { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push((iv[i * 3] * F[j * 3] + iv[i * 3 + 1] * F[j * 3 + 1] + iv[i * 3 + 2] * F[j * 3 + 2]) * k); p.inv = o; const q = p.prm; if (p.type === ELL) p.prm = [q[0] * S, q[1] * S, q[2] * S, q[3], q[4] / S]; else if (p.type === BOX) p.prm = [q[0] * S, q[1] * S, q[2] * S, q[3] * S, q[4]]; else if (p.type === CYL) p.prm = q.map((v) => v * S); else if (p.type === TOR) p.prm = [q[0] * S, q[1] * S, q[2], q[3], q[4]]; else if (p.type === POLY) { p.prm = [q[0] * S, q[1] * S, q[2] * S, q[3] / S]; const V = Float64Array.from(p.poly); let i = 0; while (i < V.length) { const n = V[i]; for (let j = 1; j <= n * 2; j++) V[i + j] *= S; i += n * 2 + 1; } p.poly = V; } else { const f = p.fn; p.fn = (a, b, c) => f(a / S, b / S, c / S) * S; } }
    p.R *= S; p.k *= S; if (p.kc > 0) p.kc *= S; p.w *= S; if (p.nz) p.nz = [p.nz[0] * S, p.nz[1], p.nz[2]]; return p;
  }
  // A flame gets a bone of its own, right where it stands: many on one bone would circle around each other. One that leans only flickers and never turns.
  lick(bone, c = [0, 0, 0]) {
    if (!bone.startsWith('fl_')) return bone; const { F, P } = this.T || { F: [1, 0, 0, 0, 1, 0, 0, 0, 1], P: [0, 0, 0] }, up = abs(F[4]) / hypot(F[1], F[4], F[7]), from = this._bn(bone), L = this.m.licks, name = `${up > 0.96 ? 'fl' : 'fs'}_${from.slice(3)}~${L.length}`;
    L.push([name, from, [0, 1, 2].map((i) => F[i * 3] * c[0] + F[i * 3 + 1] * c[1] + F[i * 3 + 2] * c[2] + P[i])]); return name;
  }
  _raw(fn) {
    const T = this.T; if (!T) { this.raw.push(fn); return; } const { F, P, S, flip } = T;
    this.raw.push((out) => { const w = { get n() { return out.n; }, v: (x, y, z, a, b, c, ...r) => out.v(F[0] * x + F[1] * y + F[2] * z + P[0], F[3] * x + F[4] * y + F[5] * z + P[1], F[6] * x + F[7] * y + F[8] * z + P[2], (F[0] * a + F[1] * b + F[2] * c) / S, (F[3] * a + F[4] * b + F[5] * c) / S, (F[6] * a + F[7] * b + F[8] * c) / S, ...r), t: (a, b, c, l) => (flip ? out.t(a, c, b, l) : out.t(a, b, c, l)) }; fn(w); });
  }
  _bn(n) { return this.T ? this.T.bone(n) : n; }
  _rot(o) { return o.to ? toInv(o.to, o.tw) : o.rot ? rotInv(o.rot) : null; }
  // sphere or egg: r = number or [x, y, z]; tp = pear shape (>0 wide at the bottom)
  ball(bone, c, r, slot, o = {}) { const q = Array.isArray(r) ? r : [r, r, r]; if (o.paint && !this.T && !o.rot && (o.w ?? 0.006) < 0.012 && max(...q) < 0.052 && slot && !this.m.o.world) { const host = [...this.P].reverse().find((p) => p.op === ADD); if (host && this.m.slots[host.slot]?.p !== 'fur') return this.dot(bone, c, q, slot, { m: o.m, ball: 1 }); } /* a small spot on bare skin is a round spot */ return this._push(ELL, bone, c, this._rot(o), [...q, o.tp || 0, o.bend || 0], max(...q) * (1 + abs(o.tp || 0)), slot, o); }
  // rounded stick between two points
  cap(bone, a, b, r1, r2, slot, o = {}) { const c = a.map((v, i) => (v + b[i]) / 2), d = a.map((v, i) => (b[i] - v) / 2); return this._push(CONE, bone, c, null, [...d.map((v) => -v), ...d, r1, r2], hypot(...d) + max(r1, r2), slot, o); }
  box(bone, c, h, slot, o = {}) { const r = min(o.r ?? 0.02, ...h.map((v) => v * 0.98)); return this._push(BOX, bone, c, this._rot(o), [...h.map((v) => v - r), r, o.tp || 0], hypot(...h) * (1 + abs(o.tp || 0)), slot, o); }
  // cylinder, or cone with r2; h = half height
  cyl(bone, c, r, h, slot, o = {}) { const q = min(o.r ?? 0.012, h * 0.9, max(r, o.r2 ?? r) * 0.9); return this._push(CYL, bone, c, this._rot(o), [max(1e-4, r - q), max(1e-4, (o.r2 ?? r) - q), h - q, q], hypot(max(r, o.r2 ?? r), h), slot, o); }
  tor(bone, c, R, r, slot, o = {}) { return this._push(TOR, bone, c, this._rot(o), [R, r, o.arc ? cos(o.arc * RAD) : 2, o.arc ? sin(o.arc * RAD) : 0, o.fl || 1], R + r, slot, o); }
  // flat cut-out: outline in x/y, half thickness h
  poly(bone, c, pts, h, slot, o = {}) {
    let P = pts; if (o.smooth) P = spline(pts, o.smooth === true ? 5 : o.smooth, true); if (o.s) P = P.map((p) => [p[0] * o.s, p[1] * o.s]); let R = 0; for (const p of P) R = max(R, hypot(p[0], p[1]));
    const r = min(o.r ?? h * 0.8, h * 0.95); return this._push(POLY, bone, c, this._rot(o), [h - r, r, o.puff || 0, o.curl || 0], hypot(R, h) + abs(o.curl || 0) * R * R + (o.puff || 0), slot, { ...o, poly: Float64Array.from((o.holes ? [P, ...o.holes] : [P]).flatMap((q) => { const f = [q.length]; for (const p of q) f.push(p[0], p[1]); return f; })) });
  }
  // free formula in local space, R = radius that contains it
  fn(bone, c, R, f, slot, o = {}) { return this._push(FN, bone, c, this._rot(o), [], R, slot, { ...o, fn: f }); }
  // smooth pipe through points; r = number, [from, to] or a function of 0..1
  tube(bone, pts, r, slot, o = {}) {
    const P = o.raw ? pts : spline(pts, o.seg || 5, false), n = P.length - 1, rr = typeof r === 'function' ? r : Array.isArray(r) ? (t) => lerp(r[0], r[1], t) : () => r, bs = Array.isArray(bone) ? bone : [bone];
    for (let i = 0; i < n; i++) { const b = bs[min(bs.length - 1, floor(((i + 0.5) / n) * bs.length))]; this.cap(b, P[i], P[i + 1], max(0.001, rr(i / n)), max(0.001, rr((i + 1) / n)), typeof slot === 'function' ? slot(i / n, i) : slot, { ...o, k: o.k0 ?? (i ? 0.006 : o.k ?? this.o.k), kc: o.kc ?? (i ? 0.004 : -1) }); }
    return this;
  }
  // ready made mesh pieces with razor sharp paint borders
  mesh(fn) { this._raw(fn); return this; }
  // Eyeball looking along z. The game draws white, iris, pupil and sparkle for every dot by itself (see skin 23 in shaders.js); here only the ball is made, and every point knows its place on it.
  // p / i = size of pupil and iris in degrees [x, y], x / y = where it looks
  eye(bone, c, r, o = {}) {
    const p = o.p || [17, 17], ir = o.i || [30, 30], two = (v) => (Array.isArray(v) ? v : [v, v]), P2 = two(p), I2 = two(ir), i1 = o.iris || 'iris', i2 = o.iris2 || 'iris2', sn = (d) => sin(d * RAD); this.m.s(i1); this.m.s(i2 === i1 ? (i2 + '_') : i2); const n2 = i2 === i1 ? i2 + '_' : i2; if (n2 !== i2) this.m.pal({ [n2]: this.m.slots[this.m.si[i1]].c || '#ffffff' });
    this.m.looks.push([i1, { p: 'iris' }], [n2, { p: 'iris2', ps: +(sn(P2[0]) / sn(I2[0])).toFixed(3), pk: +(sn(P2[1]) / sn(I2[1])).toFixed(3), wh: o.white || 'eyeW' }]); this.m.s(o.white || 'eyeW');
    if (o.rim !== 0) { if (!this.m.slots.some((q) => q.name === (o.rim || 'lash') && q.c)) this.m.pal({ [o.rim || 'lash']: ['#2a1a20', { r: 0.5 }] }); if (!this.T) this.m.short(c, (Array.isArray(r) ? r : [r, r, r]).map((v) => v * 1.25), { m: !!o.m, k: 0, e: 0.7 }); }
    const mk = (mir) => {
      const cc = mir ? [-c[0], c[1], c[2]] : c, b = mir ? bone.replace(/L$/, 'R') : bone, yaw = (o.yaw || 0) * (mir ? -1 : 1), roll = (o.roll || 0) * (mir ? -1 : 1), R = Array.isArray(r) ? r : [r, r, r], inv = rotInv([-(o.pitch || 0), yaw, roll]), lx = sn((o.x || 0) * (mir ? -1 : 1)), ly = sn(o.y || 0);
      const bi = this.m.b(this._bn(b)); this._raw((out) => { for (const [far, SG, RG] of [[0, 28, 9], [1, 14, 5]]) {
        const A = this.m.s(i1), B = this.m.s(n2), base = out.n, T = (v) => [inv[0] * v[0] + inv[3] * v[1] + inv[6] * v[2], inv[1] * v[0] + inv[4] * v[1] + inv[7] * v[2], inv[2] * v[0] + inv[5] * v[1] + inv[8] * v[2]], pt = (a, f) => { const x = sin(a) * cos(f), y = sin(a) * sin(f), z = cos(a), n0 = [x / R[0], y / R[1], z / R[2]], nl = hypot(...n0), Q = T([x * R[0], y * R[1], z * R[2]]), N = T(n0.map((v) => v / nl)), U = clamp(0.5 + ((x - lx) / sn(I2[0])) * 0.16), W = clamp(0.5 + ((y - ly) / sn(I2[1])) * 0.16); out.v(Q[0] + cc[0], Q[1] + cc[1], Q[2] + cc[2], N[0], N[1], N[2], A, B, 0.5, bi, bi, 1, [U, W]); };
        const end = o.rim === 0 ? 1.95 : (o.rimAt ?? 68) * RAD; pt(0, 0); for (let i = 1; i <= RG; i++) for (let j = 0; j < SG; j++) pt((i / RG) * end, (j / SG) * PI * 2);
        if (o.rim !== 0) { const b0 = out.n, la = this.m.s(o.rim || 'lash'), RW = [[end - 0.01, 0.995], [end - 0.005, 1.045], [end + 0.17, 1.05], [end + 0.3, 1.0], [2.0, 0.97]]; for (const [a, k] of RW) for (let j = 0; j < SG; j++) { const f = (j / SG) * PI * 2, x = sin(a) * cos(f), y = sin(a) * sin(f), z = cos(a), n0 = [x / R[0], y / R[1], z / R[2]], nl = hypot(...n0), Q = T([x * R[0] * k, y * R[1] * k, z * R[2] * k]), N = T(n0.map((v) => v / nl)); out.v(Q[0] + cc[0], Q[1] + cc[1], Q[2] + cc[2], N[0], N[1], N[2], la, la, 0, bi, bi, 1); } for (let i = 0; i < RW.length - 1; i++) for (let j = 0; j < SG; j++) { const k = (j + 1) % SG, a = b0 + i * SG + j, b2 = b0 + i * SG + k; out.t(a, a + SG, b2, far); out.t(b2, a + SG, b2 + SG, far); } } for (let j = 0; j < SG; j++) { const k = (j + 1) % SG; out.t(base, base + 1 + j, base + 1 + k, far); for (let i = 1; i < RG; i++) { const a = base + 1 + (i - 1) * SG + j, b2 = base + 1 + (i - 1) * SG + k; out.t(a, a + SG, b2, far); out.t(b2, a + SG, b2 + SG, far); } }
      } });
    };
    if (o.m !== 'only') mk(false); if (o.m) mk(true); return this;
  }
  // eyelid: half a shell above the eye. open = degrees it is lifted, tilt = mood
  lid(bone, c, r, slot, o = {}) {
    if (!this.node && !this.T) for (const n of [bone, bone.replace('lid', 'eye')]) for (const x of o.m ? [1, -1] : [1]) { const q = this.m.bones[this.m.bi[x < 0 ? n.replace(/L$/, 'R') : n]]; if (q) q.p = [c[0] * x, c[1], c[2]]; } // eye and lid turn around the middle of the ball
    this.m.meta.lid ??= [(o.open ?? 38) + (o.shut ?? 68), o.yaw || 0, o.r0 || 0].map((v) => +(v * RAD).toFixed(3)); // for the movement: how far it turns until the eye is shut, which way the eye looks, how far until the lid can be seen
    const mk = (mir) => {
      const cc = mir ? [-c[0], c[1], c[2]] : c, b = mir ? bone.replace(/L$/, 'R') : bone, R = (Array.isArray(r) ? r : [r, r, r]).map((v) => v * (o.f || 1.07)), tilt = (o.tilt || 0) * (mir ? -1 : 1), inv = rotInv([-(o.pitch || 0) - (o.open ?? 38), (o.yaw || 0) * (mir ? -1 : 1), tilt]), lo = o.low;
      const bi = this.m.b(this._bn(b)); this._raw((out) => {
        const s = this.m.s(slot), base = out.n, U = 14, V = 9, T = (v) => [inv[0] * v[0] + inv[3] * v[1] + inv[6] * v[2], inv[1] * v[0] + inv[4] * v[1] + inv[7] * v[2], inv[2] * v[0] + inv[5] * v[1] + inv[8] * v[2]];
        // a quarter sphere from the front edge over the top; the last two rows curl inwards to give the lid thickness
        for (let i = 0; i <= V + 1; i++) for (let j = 0; j <= U; j++) {
          const f = (j / U) * PI, e = i <= V ? (i / V) * (o.far || 3) : 0, k = i <= V ? 1 : 0.93; const a = i <= V ? e : -0.02; let d = [cos(f), sin(f) * sin(a), sin(f) * cos(a)]; if (lo) d = [d[0], -d[1], d[2]];
          const P = T([d[0] * R[0] * k, d[1] * R[1] * k, d[2] * R[2] * k]), n0 = i === 0 || i > V ? [d[0] * 0.5, lo ? 0.6 : -0.6, d[2] * 0.6] : [d[0] / R[0], d[1] / R[1], d[2] / R[2]], nl = hypot(...n0), N = T(n0.map((v) => v / nl)); out.v(cc[0] + P[0], cc[1] + P[1], cc[2] + P[2], N[0], N[1], N[2], s, s, 0, bi, bi, 1);
        }
        const at = (i, j) => base + (i > V ? V + 1 : i) * (U + 1) + j, quad = (p, q, r2, t) => { if (lo) { out.t(p, r2, q); out.t(r2, t, q); } else { out.t(p, q, r2); out.t(r2, q, t); } };
        for (let i = 0; i < V; i++) for (let j = 0; j < U; j++) quad(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
        for (let j = 0; j < U; j++) quad(at(V + 1, j), at(0, j), at(V + 1, j + 1), at(0, j + 1));
      });
    };
    if (o.m !== 'only') mk(false); if (o.m) mk(true); return this;
  }
  // The eyelids of a film figure: skin that runs from the head up to a sharp dark edge around the opening.
  // edge(f) and out(f) give a direction on the ball [across, up] in degrees for f = 0..1 around the eye; liner(f) = width of the dark rim in degrees
  socket(E, R, o) {
    const m = this.m; this.raw.push((out) => {
      const H = o.on.P.filter((p) => !p.eye), F = new Field(H, 0.01), all = H.map((_, i) => i), sk = m.s(o.skin), la = m.s(o.lash), bi = m.b('head');
      for (const x of [1, -1]) for (const [far, N] of [[0, 44], [1, 18]]) {
        const cp = cos(o.pitch * RAD), sp = sin(o.pitch * RAD), cy = cos(o.yaw * RAD), sy = sin(o.yaw * RAD), dirOf = ([a, b]) => { const X = sin(a * RAD) * cos(b * RAD) * R[0], Y = sin(b * RAD) * R[1], Z = cos(a * RAD) * cos(b * RAD) * R[2], y1 = Y * cp + Z * sp, z1 = -Y * sp + Z * cp; return [X * cy + z1 * sy, y1, -X * sy + z1 * cy]; };
        const at = (v, k) => [E[0] + v[0] * k, E[1] + v[1] * k, E[2] + v[2] * k], reach = (v) => { let t = 0.9; const l = hypot(...v); for (let i = 0; i < 40; i++) { const d = F.at(E[0] + v[0] * t, E[1] + v[1] * t, E[2] + v[2] * t, all); if (d > -0.0002) break; t += max(-d, 0.0006) / l; if (t > 1.2) break; } return min(t, 1.2); };
        const rows = [], paint = [la, la, la, sk, sk, sk, sk, sk];
        for (let j = 0; j < N; j++) { const f = j / N, e = o.edge(f), w = o.out(f), q = o.liner(f), l = hypot(w[0] - e[0], w[1] - e[1]) || 1, m2 = [e[0] + ((w[0] - e[0]) / l) * q, e[1] + ((w[1] - e[1]) / l) * q], mixd = (t) => dirOf([lerp(m2[0], w[0], t), lerp(m2[1], w[1], t)]), kk = o.lift(f); rows.push([at(dirOf(e), 0.96), at(dirOf(e), 1.05), at(dirOf(m2), 1.05 + kk), at(dirOf(m2), 1.045 + kk), ...[0.28, 0.6, 0.85, 1].map((t) => { const v = mixd(t), r = reach(v), t2 = min(1, t * 1.7), s2 = t2 * t2 * (3 - 2 * t2); return at(v, lerp(1.045 + kk + 0.03 * sin(t * PI), r + 0.004, s2) - (t === 1 ? 0.03 : 0)); })]); }
        const L = rows[0].length, base = out.n, P = (j, i) => rows[(j + N) % N][i], idx = (j, i) => base + ((j + N) % N) * L + i;
        for (let j = 0; j < N; j++) for (let i = 0; i < L; i++) { const a = P(j + 1, i), b = P(j - 1, i), lo = i === 3 ? 3 : i, i0 = i === 3 ? 3 : max(0, i - 1), i1 = i === 2 ? 2 : min(L - 1, i + 1), c = P(j, i0), d = P(j, i1), u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const g = hypot(...n) || 1, o2 = P(j, i); n = n.map((q) => q / g); if (n[0] * (o2[0] - E[0]) + n[1] * (o2[1] - E[1]) + n[2] * (o2[2] - E[2]) < 0 && i > 1) n = n.map((q) => -q); if (i < 2) { const z = dirOf([0, 0]), y = hypot(...z); n = z.map((q) => q / y); } out.v(o2[0] * x, o2[1], o2[2], n[0] * x, n[1], n[2], paint[i], paint[i], 0, bi, bi, 1); }
        for (let j = 0; j < N; j++) for (let i = 0; i < L - 1; i++) { if (i === 2) continue; const a = idx(j, i), b = idx(j + 1, i), c = idx(j, i + 1), d = idx(j + 1, i + 1); if (x < 0) { out.t(a, c, b, far); out.t(b, c, d, far); } else { out.t(a, b, c, far); out.t(b, d, c, far); } }
      }
    }); return this;
  }
  // a round spot of paint on the skin of a group
  dot(bone, c, r, slot, o = {}) {
    const m = this.m, me = o.on || this; this.raw.push((out) => { const H = me.P.filter((p) => p.op !== PAINT), F = new Field(H, 0.01), all = H.map((_, i) => i), g = [0, 0, 0], s = m.s(slot); for (const x of o.m ? [1, -1] : [1]) {
      const land = (p, k) => { const q = [...p]; for (let i = 0; i < k; i++) { const d = F.at(q[0], q[1], q[2], all); F.grad(q[0], q[1], q[2], all, g); for (let c = 0; c < 3; c++) q[c] -= g[c] * d; } return q; }, C0 = [c[0] * x, c[1], c[2]], d0 = F.at(...C0, all), R = Array.isArray(r) ? r : [r, r, r], rm = max(...R); if (o.ball && abs(d0) > rm) continue; const k0 = o.ball ? sqrt(max(0, 1 - (d0 / rm) ** 2)) : 1, P = land(C0, 5), n = [...g], u0 = abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], du = u0[0] * n[0] + u0[1] * n[1] + u0[2] * n[2]; let v = u0.map((q, i) => q - n[i] * du); const l = hypot(...v); v = v.map((q) => q / l); const u = [v[1] * n[2] - v[2] * n[1], v[2] * n[0] - v[0] * n[2], v[0] * n[1] - v[1] * n[0]], rx = hypot(u[0] * R[0], u[1] * R[1], u[2] * R[2]) * k0, ry = hypot(v[0] * R[0], v[1] * R[1], v[2] * R[2]) * k0; if (rx < 0.0015) continue;
      const bi = m.b(this._bn(x < 0 ? bone.replace(/L$/, 'R') : bone)); for (const [far, N] of [[0, 16], [1, 9]]) { const base = out.n, put = (q) => { const w = land(q, 3); out.v(w[0] + g[0] * 0.0028, w[1] + g[1] * 0.0028, w[2] + g[2] * 0.0028, g[0], g[1], g[2], s, s, 0, bi, bi, 1); }; put(P); for (const f of [0.55, 1]) for (let i = 0; i < N; i++) { const a = (i / N) * PI * 2, e = cos(a) * rx * f, h = sin(a) * ry * f; put([P[0] + u[0] * e + v[0] * h, P[1] + u[1] * e + v[1] * h, P[2] + u[2] * e + v[2] * h]); } for (let i = 0; i < N; i++) { const a = base + 1 + i, b = base + 1 + ((i + 1) % N); out.t(base, a, b, far); out.t(a, a + N, b, far); out.t(b, a + N, b + N, far); } }
    } }); return this;
  }
  // a thin line that lies on the skin of a group (mouth, wrinkles, stitches)
  seam(bone, pts, r, slot, o = {}) {
    const m = this.m; this.raw.push((out) => { const H = (o.on || m.groups.find((h) => h.name === 'head')).P, F = new Field(H, 0.01), all = H.map((_, i) => i), g = [0, 0, 0], s = m.s(slot); for (const x of o.m ? [1, -1] : [1]) for (const [far, seg, K] of [[0, 5, 7], [1, 2, 4]]) {
      const Q = spline(pts, seg).map((p) => { const q = [p[0] * x, p[1], p[2]]; if (o.free) return { p: q, n: o.free }; for (let i = 0; i < 6; i++) { const d = F.at(q[0], q[1], q[2], all); F.grad(q[0], q[1], q[2], all, g); for (let c = 0; c < 3; c++) q[c] -= g[c] * d; } return { p: q, n: [...g] }; }), base = out.n, bi = m.b(this._bn(x < 0 ? bone.replace(/L$/, 'R') : bone));
      Q.forEach(({ p, n }, i) => { const a = Q[max(0, i - 1)].p, b = Q[min(Q.length - 1, i + 1)].p, t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...t) || 1, u = t.map((v) => v / l), w = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]], f = i / (Q.length - 1), rr = typeof r === 'function' ? r(f) : r * (0.35 + 0.65 * sin(f * PI) ** 0.5); for (let k = 0; k < K; k++) { const c = cos((k / K) * PI * 2), d = sin((k / K) * PI * 2), N = [w[0] * c + n[0] * d, w[1] * c + n[1] * d, w[2] * c + n[2] * d]; out.v(p[0] + N[0] * rr + n[0] * (o.up ?? 0.0005), p[1] + N[1] * rr + n[1] * (o.up ?? 0.0005), p[2] + N[2] * rr + n[2] * (o.up ?? 0.0005), N[0], N[1], N[2], s, s, 0, bi, bi, 1); } });
      for (let i = 0; i < Q.length - 1; i++) for (let k = 0; k < K; k++) { const a = base + i * K + k, b = base + i * K + ((k + 1) % K); out.t(a, a + K, b, far); out.t(b, a + K, b + K, far); }
    } }); return this;
  }
  // turned shape: profile [[radius, height, slot?], ...] around the y axis
  lathe(bone, c, prof, slot, o = {}) {
    const bi = this.m.b(this._bn(bone)); this._raw((out) => {
      const inv = this._rot(o), T = inv ? (v) => [inv[0] * v[0] + inv[3] * v[1] + inv[6] * v[2], inv[1] * v[0] + inv[4] * v[1] + inv[7] * v[2], inv[2] * v[0] + inv[5] * v[1] + inv[8] * v[2]] : (v) => v, seg = o.seg || 20, n = prof.length;
      for (let i = 0; i < n - 1; i++) {
        const a = prof[i], b = prof[i + 1], s = this.m.s(a[2] || slot), base = out.n, dr = b[0] - a[0], dh = b[1] - a[1], l = hypot(dr, dh) || 1, soft = o.flat ? 0 : 1;
        const nr = (k) => { let x = 0, y = 0; for (const q of [k - 1, k]) if (q >= 0 && q < n - 1 && (soft || q === i)) { const e = prof[q], f = prof[q + 1], r = f[0] - e[0], h = f[1] - e[1], m = hypot(r, h) || 1; if (soft && q !== i && abs((h / m) * (dh / l) + (r / m) * (dr / l)) < 0.6) continue; x += h / m; y -= r / m; } const m = hypot(x, y) || 1; return [x / m, y / m]; };
        for (const [p, k] of [[a, i], [b, i + 1]]) { const N = nr(k); for (let j = 0; j <= seg; j++) { const f = (j / seg) * PI * 2, P = T([cos(f) * p[0], p[1], sin(f) * p[0]]), M = T([cos(f) * N[0], N[1], sin(f) * N[0]]); out.v(c[0] + P[0], c[1] + P[1], c[2] + P[2], M[0], M[1], M[2], s, s, 0, bi, bi, 1); } }
        for (let j = 0; j < seg; j++) { const p = base + j, q = p + seg + 1; if (a[0] > 1e-5) out.t(p, q, p + 1); if (b[0] > 1e-5) out.t(p + 1, q, q + 1); }
      }
    }); return this;
  }
}
const ell = (p, f) => { const a = Array.isArray(p) ? p : [p, p]; return (a[0] * a[1]) / hypot(a[1] * cos(f), a[0] * sin(f)); };

// Catmull-Rom through points
export function spline(P, seg = 5, closed = false) {
  const n = P.length, out = [], D = P[0].length, at = (i) => (closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < seg; j++) { const t = j / seg, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), q = []; for (let k = 0; k < D; k++) q.push(0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); out.push(q); }
  if (!closed) out.push(P[n - 1]); return out;
}
// where a point lands after a move {p, s, r}
export const xf = (t, v) => { const s = t.s ?? 1, R = t.r ? rotInv(t.r) : [1, 0, 0, 0, 1, 0, 0, 0, 1], p = t.p || [0, 0, 0]; return [0, 1, 2].map((i) => (R[i] * v[0] + R[3 + i] * v[1] + R[6 + i] * v[2]) * s + p[i]); };
// handy outlines
export const shapes = {
  star: (n = 5, a = 1, b = 0.45) => Array.from({ length: n * 2 }, (_, i) => { const r = i & 1 ? b : a, f = (i / (n * 2)) * PI * 2 + PI / 2; return [cos(f) * r, sin(f) * r]; }),
  heart: (s = 1) => Array.from({ length: 22 }, (_, i) => { const t = (i / 22) * PI * 2; return [(16 * sin(t) ** 3 * s) / 17, ((13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) * s) / 17]; }),
  leaf: (w = 0.4, l = 1) => [[0, 0], [w * 0.8, l * 0.3], [w * 0.75, l * 0.65], [0, l], [-w * 0.75, l * 0.65], [-w * 0.8, l * 0.3]],
  bolt: () => [[0.12, 1], [-0.5, 0.05], [-0.08, 0.05], [-0.25, -1], [0.5, 0.18], [0.08, 0.18], [0.42, 1]],
  drop: (w = 0.6) => Array.from({ length: 16 }, (_, i) => { const t = (i / 16) * PI * 2; return [w * sin(t) * sin(t / 2) ** 1.6, -cos(t)]; }),
  gear: (n = 8, a = 1, b = 0.78) => Array.from({ length: n * 4 }, (_, i) => { const r = i % 4 < 2 ? a : b, f = ((i + (i % 4 === 0 ? 0.25 : i % 4 === 1 ? -0.25 : 0)) / (n * 4)) * PI * 2; return [cos(f) * r, sin(f) * r]; }),
  crown: (n = 5, w = 1, h = 0.8) => { const P = [[-w, 0]]; for (let i = 0; i < n; i++) { const x = -w + (2 * w * (i + 0.5)) / n; P.push([-w + (2 * w * i) / n, h * 0.55], [x, h]); } P.push([w, h * 0.55], [w, 0]); return P; },
  circle: (r = 1, n = 24) => Array.from({ length: n }, (_, i) => [cos((i / n) * PI * 2) * r, sin((i / n) * PI * 2) * r]),
};

// extra paints any model may use (filled by props.mjs)
export const COMMON = {};
export class Model {
  // copy bones to another place: heads, arms, wings. eyeL + '2' -> eye2L
  clone(names, sfx, t, parent) { const s = t.s ?? 1, R = t.r ? rotInv(t.r) : [1, 0, 0, 0, 1, 0, 0, 0, 1], p = t.p || [0, 0, 0], nm = (n) => (/[LR]$/.test(n) ? n.slice(0, -1) + sfx + n.slice(-1) : n + sfx); for (const n of names) { const b = this.bones[this.b(n)], v = b.p, q = [0, 1, 2].map((i) => (R[i] * v[0] + R[3 + i] * v[1] + R[6 + i] * v[2]) * s + p[i]), pn = this.bones[b.parent]?.name; this.bone(nm(n), names.includes(pn) ? nm(pn) : parent || pn, ...q); } return (n) => (names.includes(n) ? nm(n) : n); }
  constructor(id, o = {}) { this.id = id; this.o = o; this.bones = []; this.bi = {}; this.si = {}; this.slots = []; this.groups = []; this.licks = []; this.looks = []; this.cuts = []; this.meta = {}; this.bone('root', null, 0, 0, 0); this.pal({ eyeW: ['#f7f1ea', { r: 0.12, g: 1 }], iris: ['#4a7bd0', { r: 0.1 }], pupil: ['#0c0a14', { r: 0.05 }], shine: ['#ffffff', { r: 0.2, e: 0.9 }] }); }
  bone(name, parent, x, y, z) { let i = this.bi[name]; if (i === undefined) { i = this.bi[name] = this.bones.length; this.bones.push({ name }); } else if (this.bones[i].p) throw Error('bone twice: ' + name); const p = parent === null ? -1 : this.b(parent); Object.assign(this.bones[i], { parent: p, p: [x, y, z] }); return this; }
  // { name: [parent, x, y, z], armL: [...] } - names ending in L are mirrored to R when asked
  rig(o) { for (const k in o) { const [p, x, y, z, m] = o[k]; this.bone(k, p, x, y, z); if (m) this.bone(k.slice(0, -1) + 'R', /L$/.test(p) ? p.slice(0, -1) + 'R' : p, -x, y, z); } return this; }
  b(name) { let i = this.bi[name]; if (i === undefined) { i = this.bi[name] = this.bones.length; this.bones.push({ name }); } return i; } // may be placed later
  s(name) { if (this.si[name] === undefined && COMMON[name]) this.pal({ [name]: COMMON[name] }); if (this.si[name] === undefined) { this.si[name] = this.slots.length; this.slots.push({ name }); } return this.si[name]; }
  // name: ['#colour', {r rough, m metal, e glow, t translucent, z fuzz, p pattern, ps scale, pk strength, c2 second colour}]
  pal(o) { for (const k in o) { if (this.si[k] === undefined) { this.si[k] = this.slots.length; this.slots.push({ name: k }); } const v = o[k]; Object.assign(this.slots[this.si[k]], { c: Array.isArray(v) ? v[0] : v }, Array.isArray(v) ? v[1] || {} : {}); } return this; }
  // where hair is cut short: around the eyes, on the muzzle, on hands. k = length left in the middle, e = how far the change reaches
  short(c, r, o = {}) { const R = Array.isArray(r) ? r : [r, r, r]; for (const x of o.m ? [1, -1] : [1]) this.cuts.push([c[0] * x, c[1], c[2], ...R, o.k ?? 0, o.e ?? 0.6]); return this; }
  hairAt(x, y, z) { let l = 1; for (const [a, b, c, p, q, r, k, e] of this.cuts) { const d = hypot((x - a) / p, (y - b) / q, (z - c) / r), t = clamp((d - 1) / e); l = min(l, lerp(k, 1, t * t * (3 - 2 * t))); } return l; }
  same(a, b) { (this.twins ||= []).push([a, b]); return this; } // paint a follows paint b in every upgrade
  // upgrade step: colours to repaint and size
  node(path, o) { (this.meta.nodes ||= {})[path] = { ...(this.meta.nodes[path] || {}), ...o }; return this; }
  g(name, o = {}) { const g = new Group(this, name, o); this.groups.push(g); return g; }
}

// ---------------------------------------------------------------- distance field
class Field {
  constructor(prims, res) {
    this.L = prims; const n = prims.length; this.D = new Float64Array(n * ST);
    prims.forEach((p, i) => { const o = i * ST, D = this.D; D.set(p.c, o); if (p.inv) { D.set(p.inv, o + 3); D[o + 12] = 1; } p.prm.forEach((v, j) => (D[o + 13 + j] = v)); });
    this.res = res;
  }
  one(i, x, y, z) {
    const D = this.D, o = i * ST, p = this.L[i]; let a = x - D[o], b = y - D[o + 1], c = z - D[o + 2];
    if (D[o + 12]) { const u = D[o + 3] * a + D[o + 4] * b + D[o + 5] * c, v = D[o + 6] * a + D[o + 7] * b + D[o + 8] * c, w = D[o + 9] * a + D[o + 10] * b + D[o + 11] * c; a = u; b = v; c = w; }
    const q = o + 13; let d;
    switch (p.type) {
      case ELL: { const rx = D[q], ry = D[q + 1], rz = D[q + 2], tp = D[q + 3], bd = D[q + 4]; if (bd) { a -= bd * b * b; } if (tp) { const f = 1 / (1 - (tp * b) / ry * 0.5); a *= f; c *= f; } if (rx === ry && ry === rz) d = sqrt(a * a + b * b + c * c) - rx; else { const e = a / rx, f = b / ry, g = c / rz, k0 = sqrt(e * e + f * f + g * g), e1 = e / rx, f1 = f / ry, g1 = g / rz, k1 = sqrt(e1 * e1 + f1 * f1 + g1 * g1); d = k1 < 1e-9 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1; } break; }
      case CONE: { const ax = D[q], ay = D[q + 1], az = D[q + 2], bx = D[q + 3] - ax, by = D[q + 4] - ay, bz = D[q + 5] - az, px = a - ax, py = b - ay, pz = c - az, bb = bx * bx + by * by + bz * bz; let t = bb > 1e-12 ? (px * bx + py * by + pz * bz) / bb : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const e = px - bx * t, f = py - by * t, g = pz - bz * t; d = sqrt(e * e + f * f + g * g) - (D[q + 6] + (D[q + 7] - D[q + 6]) * t); break; }
      case BOX: { const tp = D[q + 4]; if (tp) { const f = 1 / (1 - (tp * b) / (D[q + 1] + D[q + 3]) * 0.5); a *= f; c *= f; } const e = abs(a) - D[q], f = abs(b) - D[q + 1], g = abs(c) - D[q + 2], e1 = e > 0 ? e : 0, f1 = f > 0 ? f : 0, g1 = g > 0 ? g : 0; d = sqrt(e1 * e1 + f1 * f1 + g1 * g1) + min(max(e, f, g), 0) - D[q + 3]; break; }
      case CYL: { const r1 = D[q], r2 = D[q + 1], h = D[q + 2], qx = sqrt(a * a + c * c), k1x = r2, k1y = h, k2x = r2 - r1, k2y = 2 * h, cax = qx - min(qx, b < 0 ? r1 : r2), cay = abs(b) - h, t = clamp(((k1x - qx) * k2x + (k1y - b) * k2y) / (k2x * k2x + k2y * k2y)), cbx = qx - k1x + k2x * t, cby = b - k1y + k2y * t, s = cbx < 0 && cay < 0 ? -1 : 1; d = s * sqrt(min(cax * cax + cay * cay, cbx * cbx + cby * cby)) - D[q + 3]; break; }
      case TOR: { const R = D[q], r = D[q + 1], co = D[q + 2], si = D[q + 3], fl = D[q + 4]; let l = sqrt(a * a + c * c); if (co <= 1.5) { const s = abs(a); if (s * co > c * si) { const u = s - si * R, w = c - co * R; d = sqrt(u * u + (b / fl) * (b / fl) + w * w) - r; break; } } l -= R; d = sqrt(l * l + (b / fl) * (b / fl)) - r; if (fl < 1) d *= fl; break; }
      case POLY: { const h = D[q], r = D[q + 1], pf = D[q + 2], cu = D[q + 3], V = p.poly; if (cu) c -= cu * (a * a + b * b); let dd = 1e18, s = 1, i0 = 0; while (i0 < V.length) { const n = V[i0], b0 = i0 + 1; for (let k = 0, j = n - 1; k < n; j = k++) { const vx = V[b0 + k * 2], vy = V[b0 + k * 2 + 1], ex = V[b0 + j * 2] - vx, ey = V[b0 + j * 2 + 1] - vy, wx = a - vx, wy = b - vy, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-18)), ux = wx - ex * t, uy = wy - ey * t, m = ux * ux + uy * uy; if (m < dd) dd = m; const c1 = b >= vy, c2 = b < V[b0 + j * 2 + 1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } i0 = b0 + n * 2; } const e = s * sqrt(dd) + r, g = abs(c) - h - (pf && e < 0 ? pf * sqrt(min(1, -e / pf)) * 0.5 : 0), e1 = e > 0 ? e : 0, g1 = g > 0 ? g : 0; d = min(max(e, g), 0) + sqrt(e1 * e1 + g1 * g1) - r; if (pf || cu) d *= 0.8; break; }
      default: d = p.fn(a, b, c);
    }
    if (p.nz) d += p.nz[0] * fbm3((x + 7.3) * p.nz[1], (y + 1.7) * p.nz[1], (z - 3.1) * p.nz[1], p.nz[2] || 3);
    return d;
  }
  // total distance using only the shapes in list. A cluster is worked out by itself and then joined to the rest
  at(x, y, z, list) {
    let d = 1e9, o = 1e9, cl = 0, K = 0; const join = (a, b, k) => { const h = k > 0 ? max(k - abs(a - b), 0) / k : 0; return min(a, b) - h * h * k * 0.25; };
    for (let j = 0; j < list.length; j++) {
      const i = list[j], p = this.L[i]; if (p.op === PAINT) continue; const c = p.cl || 0; if (c !== cl) { if (cl) d = join(o, d, K); if (c) { o = d; d = 1e9; K = p.k; } cl = c; }
      const e = this.one(i, x, y, z), k = p.k;
      if (p.op === ADD) { const h = k > 0 ? max(k - abs(d - e), 0) / k : 0; d = min(d, e) - h * h * k * 0.25; }
      else if (p.op === SUB) { const f = -e, h = k > 0 ? max(k - abs(d - f), 0) / k : 0; d = max(d, f) + h * h * k * 0.25; }
      else d = max(d, e);
    }
    return cl ? join(o, d, K) : d;
  }
  grad(x, y, z, list, out, e = 0.0012) {
    const a = this.at(x + e, y - e, z - e, list), b = this.at(x - e, y - e, z + e, list), c = this.at(x - e, y + e, z - e, list), d = this.at(x + e, y + e, z + e, list);
    const nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d, l = sqrt(nx * nx + ny * ny + nz * nz) || 1; out[0] = nx / l; out[1] = ny / l; out[2] = nz / l; return l / (4 * e);
  }
  // paint and bones at a point on the surface
  skin(x, y, z, list, WS, WB) {
    let ws = WS, wb = WB, d = 1e9, o = 1e9, cl = 0, K = 0, KC = 0; ws.fill(0); wb.fill(0); const rw = this.res * 1.15; // wide enough that a border never falls between two points
    const mix = (w, i, t) => { for (let q = 0; q < w.length; q++) w[q] *= 1 - t; w[i] += t; }, ts = (this.ts ||= new Float64Array(ws.length)), tb = (this.tb ||= new Float64Array(wb.length));
    const leave = () => { const t = o > 1e8 ? 1 : d > 1e8 ? 0 : clamp(0.5 + (0.5 * (o - d)) / max(KC, rw)), u = o > 1e8 ? 1 : d > 1e8 ? 0 : clamp(0.5 + (0.5 * (o - d)) / max(K * 1.4, 0.02)); for (let q = 0; q < WS.length; q++) WS[q] = WS[q] * (1 - t) + ts[q] * t; for (let q = 0; q < WB.length; q++) WB[q] = WB[q] * (1 - u) + tb[q] * u; const h = K > 0 ? max(K - abs(o - d), 0) / K : 0; d = min(o, d) - h * h * K * 0.25; ws = WS; wb = WB; };
    for (const i of list) {
      const p = this.L[i], c = p.cl || 0; if (c !== cl) { if (cl) leave(); if (c) { o = d; d = 1e9; K = p.k; KC = p.kc >= 0 ? p.kc : p.k * 0.4; ws = ts; wb = tb; ws.fill(0); wb.fill(0); } cl = c; }
      const e = this.one(i, x, y, z), k = p.k;
      if (p.op === ADD) {
        const kc = max(p.kc >= 0 ? p.kc : k * 0.4, rw), kb = max(k * 1.4, 0.02), t = clamp(0.5 + (0.5 * (d - e)) / kc), u = clamp(0.5 + (0.5 * (d - e)) / kb); if (d > 1e8) { if (p.slot >= 0) ws[p.slot] = 1; wb[p.bone] = 1; if (p.bone2 >= 0) { wb[p.bone] = 0; this.two(p, i, x, y, z, wb, 1); } } else { if (p.slot >= 0) mix(ws, p.slot, t); if (p.bone2 >= 0) { for (let q = 0; q < wb.length; q++) wb[q] *= 1 - u; this.two(p, i, x, y, z, wb, u); } else mix(wb, p.bone, u); }
        const h = k > 0 ? max(k - abs(d - e), 0) / k : 0; d = min(d, e) - h * h * k * 0.25;
      } else if (p.op === SUB) { const f = -e, kc = max(p.kc >= 0 ? p.kc : k * 0.4, rw); if (p.slot >= 0) mix(ws, p.slot, clamp(0.5 + (0.5 * (f - d)) / kc)); const h = k > 0 ? max(k - abs(d - f), 0) / k : 0; d = max(d, f) + h * h * k * 0.25; }
      else if (p.op === PAINT) { const w = max(p.w, rw); mix(ws, p.slot, clamp(0.5 - e / (2 * w))); }
      else { if (p.slot >= 0 && e > d) mix(ws, p.slot, 1); d = max(d, e); }
    }
    if (cl) leave();
  }
  // a shape that bends between two bones along its own length
  two(p, i, x, y, z, wb, k) { const D = this.D, o = i * ST; let t = 0.5; if (p.type === CONE) { const q = o + 13, bx = D[q + 3] - D[q], by = D[q + 4] - D[q + 1], bz = D[q + 5] - D[q + 2], px = x - D[o] - D[q], py = y - D[o + 1] - D[q + 1], pz = z - D[o + 2] - D[q + 2]; t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); t = t * t * (3 - 2 * t); } wb[p.bone] += k * (1 - t); wb[p.bone2] += k * t; }
}

export function inside(group, p) { const H = group.P, F = new Field(H, 0.01); return F.at(p[0], p[1], p[2], H.map((_, i) => i)); } // how deep a point lies: below 0 = inside
// the nearest place on the skin of a group, lifted by up
export function onSkin(group, p, up = 0) { const H = group.P, F = new Field(H, 0.01), all = H.map((_, i) => i), g = [0, 0, 0], q = [...p]; for (let i = 0; i < 10; i++) { const d = F.at(q[0], q[1], q[2], all) - up; F.grad(q[0], q[1], q[2], all, g); for (let c = 0; c < 3; c++) q[c] -= g[c] * d * 0.9; } return q; }
const box3 = () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
function bounds(P, pad) { const b = box3(); for (const p of P) if (p.op === ADD) { const h = p.type === CONE ? [max(abs(p.prm[0]), abs(p.prm[3])), max(abs(p.prm[1]), abs(p.prm[4])), max(abs(p.prm[2]), abs(p.prm[5]))].map((v) => v + max(p.prm[6], p.prm[7])) : [p.R, p.R, p.R], e = pad + (p.nz ? p.nz[0] : 0); for (let i = 0; i < 3; i++) { b[i] = min(b[i], p.c[i] - h[i] - e); b[i + 3] = max(b[i + 3], p.c[i] + h[i] + e); } } return b; }

// clay -> triangles (surface nets on a sparse grid)
function mesh(P, res) {
  const F = new Field(P, res), kmax = max(0, ...P.map((p) => (p.op === PAINT ? 0 : p.k))), b = bounds(P, res * 2 + kmax * 0.3), N = [0, 1, 2].map((i) => ceil((b[i + 3] - b[i]) / res) + 2), B = 8, nb = N.map((v) => ceil(v / B));
  const nx = nb[0] * B + 1, ny = nb[1] * B + 1, nz = nb[2] * B + 1, V = new Float32Array(nx * ny * nz).fill(9), lists = new Map(), half = (B * res * sqrt(3)) / 2, all = P.map((_, i) => i);
  for (let k = 0; k < nb[2]; k++) for (let j = 0; j < nb[1]; j++) for (let i = 0; i < nb[0]; i++) {
    const cx = b[0] + (i + 0.5) * B * res, cy = b[1] + (j + 0.5) * B * res, cz = b[2] + (k + 0.5) * B * res, L = []; let any = false;
    for (const q of all) { const p = P[q], lb = p.type === CONE ? F.one(q, cx, cy, cz) - half : hypot(cx - p.c[0], cy - p.c[1], cz - p.c[2]) - p.R - half; if (lb < p.k + res * 2 + (p.nz ? p.nz[0] : 0) + (p.op === PAINT ? 0.02 : 0)) { L.push(q); if (p.op === ADD && lb < res * 2 + kmax * 0.3 + (p.nz ? p.nz[0] : 0)) any = true; } }
    if (!any) continue;
    // far inside or outside: skip
    const dc = F.at(cx, cy, cz, L); if (abs(dc) > half * 1.9 + res * 3 + kmax * 0.3) { if (dc < 0) for (let c = 0; c <= B; c++) for (let d = 0; d <= B; d++) for (let e = 0; e <= B; e++) { const id = (((k * B + c) * ny + j * B + d) * nx) + i * B + e; if (V[id] === 9) V[id] = -9; } continue; }
    lists.set(((k * nb[1] + j) * nb[0]) + i, L);
    for (let c = 0; c <= B; c++) for (let d = 0; d <= B; d++) for (let e = 0; e <= B; e++) V[((k * B + c) * ny + j * B + d) * nx + i * B + e] = F.at(b[0] + (i * B + e) * res, b[1] + (j * B + d) * res, b[2] + (k * B + c) * res, L);
  }
  const vid = new Map(), pos = [], tri = [], vl = [], sx = 1, sy = nx, sz = nx * ny, E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], off = [0, sx, sy, sx + sy, sz, sz + sx, sz + sy, sz + sx + sy];
  for (const [key, L] of lists) {
    const i0 = (key % nb[0]) * B, j0 = (floor(key / nb[0]) % nb[1]) * B, k0 = floor(key / (nb[0] * nb[1])) * B;
    for (let k = k0; k < k0 + B; k++) for (let j = j0; j < j0 + B; j++) for (let i = i0; i < i0 + B; i++) {
      const id = (k * ny + j) * nx + i; let m = 0; for (let q = 0; q < 8; q++) if (V[id + off[q]] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
      let x = 0, y = 0, z = 0, n = 0; for (const [p, q] of E) { const s = (m >> p) & 1, t = (m >> q) & 1; if (s === t) continue; const a = V[id + off[p]], c = V[id + off[q]], f = a / (a - c); x += (p & 1) + ((q & 1) - (p & 1)) * f; y += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * f; z += (p >> 2) + ((q >> 2) - (p >> 2)) * f; n++; }
      vid.set(id, pos.length / 3); pos.push(b[0] + (i + x / n) * res, b[1] + (j + y / n) * res, b[2] + (k + z / n) * res); vl.push(L);
    }
  }
  for (const [id] of vid) for (const [ax, u, v] of [[sx, sy, sz], [sy, sz, sx], [sz, sx, sy]]) {
    const a = V[id] < 0, c = V[id + ax] < 0; if (a === c) continue; const p = vid.get(id), q = vid.get(id - u), r = vid.get(id - u - v), s = vid.get(id - v); if (p === undefined || q === undefined || r === undefined || s === undefined) continue;
    if (a) tri.push(p, q, r, p, r, s); else tri.push(p, r, q, p, s, r);
  }
  // pull every point exactly onto the surface
  const g = [0, 0, 0]; for (let i = 0; i < vl.length; i++) for (let it = 0; it < 3; it++) { const o = i * 3, d = F.at(pos[o], pos[o + 1], pos[o + 2], vl[i]); if (abs(d) < 1e-5) break; const s = F.grad(pos[o], pos[o + 1], pos[o + 2], vl[i], g, res * 0.25), k = clamp(d / max(0.5, s), -res * 0.7, res * 0.7); pos[o] -= g[0] * k; pos[o + 1] -= g[1] * k; pos[o + 2] -= g[2] * k; }
  return { F, pos: Float32Array.from(pos), tri: Uint32Array.from(tri), vl };
}

// coarse copy of the whole figure, for soft shadows in the folds
class Coarse {
  constructor(P) {
    const F = new Field(P, 0), b = bounds(P, 0.02), n = 56, s = max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / n; this.s = s; this.b = b; this.N = [0, 1, 2].map((i) => ceil((b[i + 3] - b[i]) / s) + 2); const [X, Y, Z] = this.N, V = (this.V = new Float32Array(X * Y * Z)); const adds = P.map((_, i) => i).filter((i) => P[i].op !== PAINT);
    const B = 6; for (let k0 = 0; k0 < Z; k0 += B) for (let j0 = 0; j0 < Y; j0 += B) for (let i0 = 0; i0 < X; i0 += B) {
      const cx = b[0] + (i0 + B / 2) * s, cy = b[1] + (j0 + B / 2) * s, cz = b[2] + (k0 + B / 2) * s, h = (B * s * sqrt(3)) / 2, near = adds.map((i) => [i, hypot(cx - P[i].c[0], cy - P[i].c[1], cz - P[i].c[2]) - P[i].R]); let m = 1e9; for (const [i, d] of near) if (P[i].op === ADD) m = min(m, d + P[i].R * 2); const L = near.filter(([i, d]) => d - h < min(m + h, 0.5) || (P[i].op !== ADD && d < h)).map((q) => q[0]);
      for (let k = k0; k < min(Z, k0 + B); k++) for (let j = j0; j < min(Y, j0 + B); j++) for (let i = i0; i < min(X, i0 + B); i++) V[(k * Y + j) * X + i] = L.length ? F.at(b[0] + i * s, b[1] + j * s, b[2] + k * s, L) : 0.5;
    }
  }
  at(x, y, z) {
    const { b, s, N, V } = this, u = (x - b[0]) / s, v = (y - b[1]) / s, w = (z - b[2]) / s; const i = clamp(floor(u), 0, N[0] - 2), j = clamp(floor(v), 0, N[1] - 2), k = clamp(floor(w), 0, N[2] - 2), f = clamp(u - i), g = clamp(v - j), h = clamp(w - k), a = (k * N[1] + j) * N[0] + i, X = N[0], Y = X * N[1];
    const out = hypot(max(b[0] - x, 0, x - b[3]), max(b[1] - y, 0, y - b[4]), max(b[2] - z, 0, z - b[5]));
    return out + lerp(lerp(lerp(V[a], V[a + 1], f), lerp(V[a + X], V[a + X + 1], f), g), lerp(lerp(V[a + Y], V[a + Y + 1], f), lerp(V[a + X + Y], V[a + X + Y + 1], f), g), h);
  }
}
const DIRS = (() => { const D = [], n = 14; for (let i = 0; i < n; i++) { const z = 1 - ((i + 0.5) / n) * 0.93, r = sqrt(1 - z * z), f = i * 2.399963; D.push([cos(f) * r, sin(f) * r, z]); } return D; })();

const top2 = (w, out) => { let a = 0, b = -1; for (let i = 1; i < w.length; i++) if (w[i] > w[a]) a = i; for (let i = 0; i < w.length; i++) if (i !== a && w[i] > 0.004 && (b < 0 || w[i] > w[b])) b = i; if (b < 0) { out[0] = out[1] = a; out[2] = 0; } else { out[0] = a; out[1] = b; out[2] = w[b] / (w[a] + w[b]); } return out; };

// the pieces of a mesh that do not touch each other
function islands(ix, nv) {
  const up = Int32Array.from({ length: nv }, (_, i) => i), top = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }, by = new Map(); for (let i = 0; i < ix.length; i += 3) { const a = top(ix[i]); up[top(ix[i + 1])] = a; up[top(ix[i + 2])] = a; }
  for (let i = 0; i < ix.length; i += 3) { const r = top(ix[i]); let L = by.get(r); if (!L) by.set(r, (L = [])); L.push(ix[i], ix[i + 1], ix[i + 2]); } return [...by.values()].map((L) => Uint32Array.from(L));
}
// A part that turns all the way round (see js/gfx/auto.js) is a body of its own: melted together with something that stands still, the clay between them would be wrung like a cloth.
const TURNS = /^(s[xyz]|o[xyz]|orb|f[ls])_/;
function bodies(m, P) {
  const fam = (i) => { for (; i >= 0; i = m.bones[i].parent) if (TURNS.test(m.bones[i].name)) return i; return -1; }, F = [...new Set(P.filter((p) => p.op === ADD).map((p) => fam(p.bone)))]; if (F.length < 2) return [P];
  return F.map((f) => { const had = new Set(); return P.filter((p) => (p.op === ADD ? fam(p.bone) === f && !!had.add(p.cl || 0).add('any') : had.has(p.cl || 'any'))); }); // cuts and paint work on every body that was there before them
}
// bake one group into plain arrays. occ = everything around it that can shade it
function bakeGroup(m, g, occ, o) {
  const V = { p: [], n: [], s: [], b: [], w: [], n0: 0, a: [] }, idx = [[], []], size = o.size || 1, lod = o.lod ?? 0.3, nS = m.slots.length, nB = m.bones.length;
  const put = (x, y, z, nx, ny, nz, s0, s1, t, b0, b1, w, sh = -1) => { V.a.push(sh); V.p.push(x, y, z); V.n.push(nx, ny, nz); V.s.push(s0, s1, t); V.b.push(b0, b1, w); return V.n0++; };
  // parts that touch are one mesh: split the clay into islands of shapes only if asked
  if (g.P.length) for (const P of bodies(m, g.P)) {
    const res = g.o.res || o.res || 0.012, M = mesh(P, res), nv = M.pos.length / 3 || (() => { throw Error(`${m.id}/${g.name}: nothing to show`); })(), nrm = new Float32Array(nv * 3), at = new Float32Array(nv * 6), ws = new Float64Array(nS), wb = new Float64Array(nB), G = [0, 0, 0], info = [], q = [0, 0, 0];
    for (let i = 0; i < nv; i++) {
      const x = M.pos[i * 3], y = M.pos[i * 3 + 1], z = M.pos[i * 3 + 2]; M.F.grad(x, y, z, M.vl[i], G, res * (g.o.ne || 0.3)); nrm.set(G, i * 3); M.F.skin(x, y, z, M.vl[i], ws, wb); const s = [...top2(ws, q)], b = [...top2(wb, q)]; info.push([s, b]);
      // a fake colour per paint, so that borders between paints survive the diet
      let c0 = 0, c1 = 0, c2 = 0; for (let k = 0; k < nS; k++) if (ws[k]) { c0 += ws[k] * ((k * 37) % 11) / 11; c1 += ws[k] * ((k * 53) % 13) / 13; c2 += ws[k] * ((k * 71) % 7) / 7; } at.set([G[0], G[1], G[2], c0, c1, c2], i * 6);
    }
    const err = (g.o.err ?? o.err ?? 0.0031) * (g.o.es || 1), tc = g.o.nl ?? 0.016, cw = g.o.cw ?? 0.3, A = [tc, tc, tc, cw, cw, cw];
    const [i0] = MeshoptSimplifier.simplifyWithAttributes(M.tri, M.pos, 3, at, 6, A, null, 60, err, ['ErrorAbsolute', 'Prune']);
    // Seen from afar the colours matter more than the form: a bee must keep its stripes. Every loose piece is thinned by itself, or the small ones (an eye, a button) would be the first to vanish.
    const i1 = Uint32Array.from(islands(i0, nv).flatMap((ix) => { let size = 0; for (let k = 0; k < 3; k++) { let lo = 9e9, hi = -9e9; for (const v of ix) { const q = M.pos[v * 3 + k]; if (q < lo) lo = q; if (q > hi) hi = q; } size = max(size, hi - lo); } return [...MeshoptSimplifier.simplifyWithAttributes(ix, M.pos, 3, at, 6, [tc, tc, tc, cw * 3, cw * 3, cw * 3], null, min(ix.length, max(24, floor((ix.length * lod) / 3) * 3)), min(o.errFar ?? err * 9, size * 0.14), ['ErrorAbsolute'])[0]]; }));
    const map = new Map(), use = (ix, L) => { for (const v of ix) { let t = map.get(v); if (t === undefined) { const [s, b] = info[v]; t = put(M.pos[v * 3], M.pos[v * 3 + 1], M.pos[v * 3 + 2], nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2], s[0], s[1], s[2], b[0], b[1], 1 - b[2]); map.set(v, t); } L.push(t); } };
    use(i0, idx[0]); use(i1, idx[1]);
  }
  for (const f of g.raw) f({ get n() { return V.n0; }, v: put, t: (a, b, c, lod) => { if (!lod) idx[0].push(a, b, c); if (lod !== 0) idx[1].push(a, b, c); } }); // lod 0: only near, 1: only far
  // every triangle gets one pair of paints, so the border between them can be drawn razor sharp
  { const N0 = V.n0, memo = new Map(), W = new Map(); const pair = (ix) => { for (let i = 0; i < ix.length; i += 3) { W.clear(); for (let k = 0; k < 3; k++) { const o = ix[i + k] * 3, a = V.s[o], b = V.s[o + 1], t = V.s[o + 2]; W.set(a, (W.get(a) || 0) + 1 - t); if (t > 0) W.set(b, (W.get(b) || 0) + t); } const q = [...W].filter((e) => e[1] > 0.02).sort((x, y) => y[1] - x[1]); let A = q[0][0], B = q.length > 1 ? q[1][0] : A; if (A > B) [A, B] = [B, A];
      for (let k = 0; k < 3; k++) { const v = ix[i + k], o = v * 3, a = V.s[o], b = V.s[o + 1], t = V.s[o + 2], wa = (a === A ? 1 - t : 0) + (b === A ? t : 0), wb = (a === B ? 1 - t : 0) + (b === B ? t : 0), nt = A === B ? 0 : wa + wb < 0.01 ? 0.5 : Math.round((wb / (wa + wb)) * 32) / 32, key = v + '_' + A + '_' + B + '_' + nt; let n = memo.get(key); if (n === undefined) { n = V.n0; put(V.p[o], V.p[o + 1], V.p[o + 2], V.n[o], V.n[o + 1], V.n[o + 2], A, B, nt, V.b[o], V.b[o + 1], V.b[o + 2], V.a[v]); memo.set(key, n); } ix[i + k] = n; } } }; pair(idx[0]); pair(idx[1]);
    for (const k of ['p', 'n', 's', 'b']) V[k] = V[k].slice(N0 * 3); V.a = V.a.slice(N0); V.n0 -= N0; for (const L of idx) for (let i = 0; i < L.length; i++) L[i] -= N0; }
  // soft shadow in the folds and how thin the clay is
  const ao = new Float32Array(V.n0), th = new Float32Array(V.n0);
  for (let i = 0; i < V.n0; i++) {
    if (Array.isArray(V.a[i])) { ao[i] = V.a[i][0]; th[i] = V.a[i][1]; continue; } if (V.a[i] >= 0) { ao[i] = V.a[i]; th[i] = 0.5; continue; } // Blender already looked at the folds
    const hairy = m.meta.fur && (m.slots[V.s[i * 3]].p === 'fur' || m.slots[V.s[i * 3 + 1]].p === 'fur'); const x = V.p[i * 3], y = V.p[i * 3 + 1], z = V.p[i * 3 + 2], nx = V.n[i * 3], ny = V.n[i * 3 + 1], nz = V.n[i * 3 + 2]; let X = abs(ny) > 0.95 ? [1, 0, 0] : [nz, 0, -nx]; const l = hypot(...X); X = X.map((v) => v / l); const Y = [ny * X[2] - nz * X[1], nz * X[0] - nx * X[2], nx * X[1] - ny * X[0]]; let s = 0, w = 0;
    for (const d of DIRS) { const dx = X[0] * d[0] + Y[0] * d[1] + nx * d[2], dy = X[1] * d[0] + Y[1] * d[1] + ny * d[2], dz = X[2] * d[0] + Y[2] * d[1] + nz * d[2]; let vis = 1; for (const t of [0.035, 0.08, 0.16, 0.3]) { const r = t * size, e = occ.at(x + nx * 0.008 + dx * r, y + ny * 0.008 + dy * r, z + nz * 0.008 + dz * r); vis = min(vis, clamp(e / (r * 0.55), 0, 1)); } const k = d[2]; s += vis * k; w += k; }
    let a = s / w; if (o.ground && dyGround(ny) && y < 0.12 * size) a *= lerp(0.62, 1, clamp(y / (0.12 * size))); ao[i] = a; const e = occ.at(x - nx * 0.05 * size, y - ny * 0.05 * size, z - nz * 0.05 * size); th[i] = hairy ? m.hairAt(x, y, z) : clamp(1 + e / (0.05 * size));
  }
  return { name: g.name, node: g.node, hide: g.o.hide || null, V, ao, th, idx };
}
const dyGround = (ny) => ny < 0.9;

const enc16 = (v) => max(0, min(65535, Math.round(v * 8191) * 8));
function oct(x, y, z) { const l = abs(x) + abs(y) + abs(z) || 1; x /= l; y /= l; z /= l; if (z < 0) { const a = (1 - abs(y)) * (x >= 0 ? 1 : -1), b = (1 - abs(x)) * (y >= 0 ? 1 : -1); x = a; y = b; } return [Math.round(clamp(x, -1, 1) * 1023) * 32, Math.round(clamp(y, -1, 1) * 1023) * 32]; }

// the same triangles in the order a graphics card likes best, corners keep their numbers
function cached(ix) { if (!ix.length) return ix; const C = Uint32Array.from(ix), [to] = MeshoptEncoder.reorderMesh(C, true, true), back = new Uint32Array(to.length); to.forEach((t, i) => { if (t !== 0xffffffff) back[t] = i; }); return C.map((v) => back[v]); }
// whole model -> { header, chunks }
export function bake(m, o = {}) {
  o = { ...m.o, ...o }; for (const [a, b] of m.twins || []) for (const n of Object.values(m.meta.nodes || {})) if (n.pal?.[b] && !n.pal[a]) n.pal[a] = n.pal[b]; if (o.film) for (const q of m.slots) { const k = { cloth: 2.3, leather: 1.7, knit: 1.35 }[q.p]; if (k && (q.ps ?? 8) < 60) q.ps = +((q.ps ?? 8) * k).toFixed(1); }
  for (const [n, q] of m.looks) Object.assign(m.slots[m.si[n]], q); if (m.slots.some((q) => q.p === 'fur') && m.meta.fur !== 0) m.meta.fur = 1; const anc = (g, h) => !h.node || (g.node && g.node.startsWith(h.node)) || h.node === g.node; const G = [], box = box3(), cache = new Map();
  for (const [name, from, p] of m.licks.splice(0)) m.bone(name, m.bones[m.bones[m.b(from)].parent]?.name || 'root', ...p);
  for (const g of m.groups) {
    if (!g.P.length && !g.raw.length) continue; const key = g.node, hid = new Set(); for (const h of m.groups) if (anc(g, h) && h.o.hide) h.o.hide.forEach((n) => hid.add(n)); for (let i = 1; i <= g.node.length; i++) m.meta.nodes?.[g.node.slice(0, i)]?.hide?.forEach((n) => hid.add(n));
    let occ = cache.get(key); if (!occ) { const P = m.groups.filter((h) => anc(g, h) && !hid.has(h.name) && !h.o.noOcc).flatMap((h) => h.P); occ = P.length ? new Coarse(P) : { at: () => 1 }; cache.set(key, occ); }
    const q = bakeGroup(m, g, occ, o); if (!q.V.n0) continue; for (let i = 0; i < q.V.n0; i++) for (let k = 0; k < 3; k++) { box[k] = min(box[k], q.V.p[i * 3 + k]); box[k + 3] = max(box[k + 3], q.V.p[i * 3 + k]); } G.push(q);
  }
  for (const b of m.bones) if (!b.p) throw Error(`${m.id}: bone ${b.name} was never placed`);
  const order = [], seen = new Set(), visit = (i) => { if (i < 0 || seen.has(i)) return; visit(m.bones[i].parent); seen.add(i); order.push(i); }; m.bones.forEach((_, i) => visit(i)); const bmap = []; order.forEach((o, i) => (bmap[o] = i)); // parents first
  const ext = [0, 1, 2].map((k) => box[k + 3] - box[k] || 1), chunks = [], groups = []; let at = 0;
  const add = (u8) => { const a = at; chunks.push(u8); at += u8.length; return [a, u8.length]; };
  for (const g of G) {
    // order for the vertex cache, then squeeze
    const A = Uint32Array.from(g.idx[0]), [near, u0] = MeshoptEncoder.reorderMesh(A, true, true), n = g.V.n0, NO = 0xffffffff, remap = new Uint32Array(n).fill(NO); remap.set(near); let uniq = u0;
    const B = cached(Uint32Array.from(g.idx[1], (v) => (remap[v] === NO ? (remap[v] = uniq++) : remap[v]))); // the far version has corners of its own (other pairs of paint): they come after the near ones
    const P = new Uint16Array(uniq * 4), N = new Int16Array(uniq * 2), I = new Uint8Array(uniq * 4), W = new Uint8Array(uniq * 4);
    for (let i = 0; i < n; i++) { const t = remap[i]; if (t === NO) continue; for (let k = 0; k < 3; k++) P[t * 4 + k] = enc16((g.V.p[i * 3 + k] - box[k]) / ext[k]); const q = oct(g.V.n[i * 3], g.V.n[i * 3 + 1], g.V.n[i * 3 + 2]); N[t * 2] = q[0]; N[t * 2 + 1] = q[1]; I[t * 4] = g.V.s[i * 3]; I[t * 4 + 1] = g.V.s[i * 3 + 1]; I[t * 4 + 2] = bmap[g.V.b[i * 3]]; I[t * 4 + 3] = bmap[g.V.b[i * 3 + 1]]; W[t * 4] = Math.round(g.V.s[i * 3 + 2] * 255); W[t * 4 + 1] = Math.round(g.V.b[i * 3 + 2] * 255); W[t * 4 + 2] = Math.round(g.ao[i] * 255); W[t * 4 + 3] = Math.round(g.th[i] * 255); }
    const u8 = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength), e = (a, sz) => add(MeshoptEncoder.encodeVertexBuffer(u8(a), uniq, sz)), ix = (a) => { const c = Uint32Array.from(a); return a.length ? add(MeshoptEncoder.encodeIndexBuffer(u8(c), c.length, 4)) : [0, 0]; };
    groups.push({ g: g.name, ...(g.node ? { at: g.node } : {}), ...(g.hide ? { hide: g.hide } : {}), v: uniq, i: [A.length, B.length], d: [e(P, 8), e(N, 4), e(I, 4), e(W, 4), ix(A), ix(B)] });
  }
  for (const q of m.slots) if (!q.c) throw Error(`${m.id}: no colour for paint ${q.name}`); if (m.slots.length > 64) throw Error(m.id + ': too many paints'); if (m.bones.length > 96) throw Error(m.id + ': too many bones');
  const head = { id: m.id, box: box.map((v) => +v.toFixed(5)), bones: order.map((o) => { const b = m.bones[o]; return [b.name, b.parent < 0 ? -1 : bmap[b.parent], ...b.p.map((v) => +v.toFixed(4))]; }), slots: m.slots, groups, ...m.meta };
  const data = new Uint8Array(at); let q = 0; for (const c of chunks) { data.set(c, q); q += c.length; }
  return { head, data, stats: { v: groups.reduce((s, g) => s + g.v, 0), t0: groups.reduce((s, g) => s + g.i[0] / 3, 0), t1: groups.reduce((s, g) => s + g.i[1] / 3, 0) } };
}
