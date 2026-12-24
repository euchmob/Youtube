// The pixel kit. Figures are drawn with smooth shapes on a big sheet and brought down to a small grid with their own few colours and one dark outline.
// Eyes, mouths and thin lines are set dot by dot. Unit: one dot. x = 0 is the middle, y = 0 the ground, y goes up.
import { howOf, body, DRAWN, GONE, SWOOSH, CLOTH, RUN } from './motion.js';
export const INK = '#2a1226';
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
export function rng(s) { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// ---- colour
const h2 = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, hx = (r, g, b) => '#' + ((1 << 24) | (Math.round(clamp(r, 0, 255)) << 16) | (Math.round(clamp(g, 0, 255)) << 8) | Math.round(clamp(b, 0, 255))).toString(16).slice(1);
export const mix = (a, b, t) => { const p = h2(a), q = h2(b); return hx(lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)); };
function hsl(c) { let [r, g, b] = h2(c).map((v) => v / 255); const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
function rgb(h, s, l) { h = ((h % 360) + 360) % 360; const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2, [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return hx((r + m) * 255, (g + m) * 255, (b + m) * 255); }
const turn = (h, to, a) => { const d = ((to - h + 540) % 360) - 180; return h + clamp(d, -a, a); }, SH = new Map(), LI = new Map();
// shadows lean to violet, light leans to yellow
export const dk = (c, k = 1) => { const key = c + k; let r = SH.get(key); if (!r) { const [h, s, l] = hsl(c), cool = h > 170 && h < 290, green = h > 68 && h <= 170; r = rgb(turn(h, cool ? 255 : green ? 195 : 335, (cool ? 14 : green ? 20 : 16) * k), clamp(s * (l > 0.8 ? 0.62 : 1.02)), l * (1 - (l > 0.8 ? 0.17 : 0.3) * k)); SH.set(key, r); } return r; };
export const lt = (c, k = 1) => { const key = c + k; let r = LI.get(key); if (!r) { const [h, s, l] = hsl(c); r = rgb(turn(h, h > 165 && h < 300 ? 190 : 52, 13 * k), clamp(s * 1.02), l + (1 - l) * 0.3 * k + 0.02); LI.set(key, r); } return r; };
export const hue = (c, d, ks = 1, kl = 1) => { const [h, s, l] = hsl(c); return rgb(h + d, clamp(s * ks), clamp(l * kl)); };
// ---- curves
const memo = new Map();
export function read(s) { if (typeof s !== 'string') return s; let r = memo.get(s); if (r) return r; const t = s.trim().split(/[\s,]+/); r = []; for (let i = 0; i < t.length; i += 2) { const e = t[i + 1].endsWith('!'); r.push([+t[i], parseFloat(t[i + 1]), e ? 1 : 0]); } if (memo.size > 6000) memo.clear(); memo.set(s, r); return r; }
export const mirror = (P) => [...P, ...[...P].reverse().filter((p) => Math.abs(p[0]) > 0.01).map((p) => [-p[0], p[1], p[2]])];
export function curve(P, close = true, sub = 8) {
  const n = P.length, out = [], g = (i) => (close ? P[(i + n) % n] : P[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (close ? n : n - 1); i++) { const p1 = g(i), p2 = g(i + 1); let p0 = g(i - 1), p3 = g(i + 2); if (p1[2]) p0 = p1; if (p2[2]) p3 = p2; for (let k = 0; k < sub; k++) { const t = k / sub, t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, d = t3 - t2; out.push([a * p1[0] + b * (p2[0] - p0[0]) * 0.5 + c * p2[0] + d * (p3[0] - p1[0]) * 0.5, a * p1[1] + b * (p2[1] - p0[1]) * 0.5 + c * p2[1] + d * (p3[1] - p1[1]) * 0.5]); } }
  if (!close) out.push([P[n - 1][0], P[n - 1][1]]); return out;
}
const path = (C, close = true) => { const p = new Path2D(); C.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); if (close) p.closePath(); return p; };
export function ik(ax, ay, bx, by, l1, l2, bend) { let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 0.01; const m = l1 + l2 - 0.1; if (d > m) { bx = ax + (dx / d) * m; by = ay + (dy / d) * m; dx = bx - ax; dy = by - ay; d = m; } const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), b = Math.atan2(dy, dx) + a * bend; return [ax + Math.cos(b) * l1, ay + Math.sin(b) * l1, bx, by]; }

const BOB = [0, 0, 0, -1, -1, -1, -1, 0], HOB = [0, 0, 0, 0, -1, -1, -1, -1];
// Heroes: 0-7 breathing, 8 a blink, 9-12 getting ready, 13-19 letting go and coming back, 20-21 while a ray goes on and on
export const FRAMES = 22;
export function frame(i, f = '', id = '') {
  const q = { n: i, f, i: 0, w: 0, k: 0, blink: 0, sm: 0, T: null }; if (i < 8) q.i = i; else if (i === 8) q.blink = 1; q.b = BOB[q.i]; q.hb = HOB[q.i]; q.ph = (q.i / 8) * TAU; q.s = Math.sin(q.ph); q.c = Math.cos(q.ph); if (i < 9) return q;
  const how = howOf(id, f); let T; if (i < 13) { q.w = DRAWN[i - 9]; T = body(how, 'w', i - 9); } else if (i < 20) { q.k = GONE[i - 13]; T = body(how, 'r', i - 13); if (how === 'push') q.sm = SWOOSH[i - 13]; } else { q.k = i === 20 ? 0.9 : 0.72; T = { lean: i === 20 ? -0.045 : -0.03, sy: i === 20 ? 0.97 : 0.985, sx: 1.015, dx: i === 20 ? -1 : 0, dy: 0, b: 0, hb: i === 20 ? 0 : 1 }; }
  q.T = T; q.b = T.b; q.hb = T.hb; q.i = i % 8; q.s = i < 20 ? CLOTH[i - 9] : i === 20 ? 0.9 : 0.3; q.c = 0.3; return q;
}
// The others: 0-7 a step, 8 it hurts, 9-10 the special move, 11 a blink, 12-19 a step at a run
export const MFRAMES = 12, MRUN = 20;
export function mframe(i, back, m = {}) {
  const q = { n: i, back, i: 0, w: 0, k: 0, blink: 0, hurt: 0, act: 0, walk: 1, run: 0, T: null }; if (i < 8) q.i = i; else if (i === 8) q.hurt = 1; else if (i === 9) q.act = 0.5; else if (i === 10) q.act = 1; else if (i === 11) q.blink = 1; else { q.i = i - 12; q.run = 1; } q.ph = (q.i / 8) * TAU; q.s = Math.sin(q.ph); q.c = Math.cos(q.ph); q.b = [0, 1, 2, 1, 0, 1, 2, 1][q.i]; q.hb = [1, 0, 1, 2, 1, 0, 1, 2][q.i] - 0; if (i > 7) q.b = q.hb = 0; const way = back ? 0.35 : 1;
  if (i < 8 && (m.mv === 'walk' || m.mv === 'quad')) { const g = m.mv === 'quad' ? 0.4 : 1; q.T = { lean: 0.042 * Math.sin(q.ph) * g + 0.012, sy: [0.985, 1, 1.012, 1][i % 4], sx: [1.012, 1, 0.992, 1][i % 4], dx: 0, dy: 0 }; } else if (i < 8 && m.mv === 'blob') q.T = { lean: 0.03 * q.c, sy: 1, sx: 1, dx: 0, dy: Math.max(0, -q.s) * 3 }; else if (i < 8 && m.mv === 'hop') q.T = { lean: 0.05 * q.c, sy: 1 + 0.05 * Math.cos(2 * q.ph), sx: 1 - 0.04 * Math.cos(2 * q.ph), dx: 0, dy: Math.abs(q.s) * 3 };
  if (i === 8) q.T = { lean: -0.13 * way, sy: 0.93, sx: 1.06, dx: -2 * way, dy: 0 }; else if (i === 9) q.T = { lean: -0.05 * way, sy: 0.95, sx: 1.04, dx: 0, dy: 0 }; else if (i === 10) q.T = { lean: 0.07 * way, sy: 1.05, sx: 0.98, dx: 1, dy: 1 };
  if (q.run) { const h = Math.min(1, m.heavy || 0), k = 1 - h * 0.55, up = m.mv === 'walk' || m.mv === 'quad' || m.mv === 'hop' ? 1 : 0, sy = 1 + (RUN.tall[q.i] - 1) * (up ? 1 - h * 0.2 : 0.4); q.b = RUN.b[q.i]; q.hb = RUN.hb[q.i]; q.T = { lean: (m.mv === 'roll' ? 0.05 : m.mv === 'blob' || m.mv === 'slide' ? 0.09 : 0.15) * (1 - h * 0.45) * way, sy, sx: 1 + (1 - sy) * 0.8, dx: 0, dy: RUN.lift[q.i] * k * up };
    if (m.mv === 'blob') { q.T.dy = Math.max(0, -q.s) * 7; q.T.sy = 1 - 0.14 * q.s; q.T.sx = 1 + 0.10 * q.s; } else if (m.mv === 'hop') { const a = Math.abs(q.s); q.T.dy = a * 7; q.T.sy = 0.9 + a * 0.16; q.T.sx = 1.08 - a * 0.12; } }
  return q;
}

export class Px {
  constructor(o = {}) { this.K = o.K || 5; this.W = o.W || 208; this.H = o.H || 172; this.cx = o.cx || 98; this.fy = o.fy || 16; const cv = (this.cv = document.createElement('canvas')); cv.width = this.W * this.K; cv.height = this.H * this.K; this.c = cv.getContext('2d', { willReadFrequently: true }); this.u = 1; this.dn = 1; this.lw = 1.18; this.fresh(); }
  fresh() { this.pal = new Map([[INK, 0]]); this.near = new Map(); this.bare = new Set(); this.map = null; }
  begin(q) { const { c, K } = this; this.q = q; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); const T = q.T || { sx: 1, sy: 1, lean: 0, dx: 0, dy: 0 }; c.setTransform(K * T.sx, 0, K * T.lean, -K * T.sy, K * (this.cx + T.dx), K * (this.H - this.fy - T.dy)); }
  // every colour goes through here: the palette of the figure, and a way to dye a whole copy (twins, ghosts)
  col(c) { if (!c) throw new Error('no colour'); if (this.map) c = this.map(c); if (!this.pal.has(c)) { this.pal.set(c, this.pal.size); this.near.clear(); } return c; }
  dye(f, fn) { const o = this.map; this.map = o ? (c) => o(f(c)) : f; fn(); this.map = o; }
  // colours that shine: no dark line around them
  shine(...L) { for (const c of L) this.bare.add(this.map ? this.map(c) : c); return L[0]; }
  at(x, y, a, f, sx = 1, sy = sx) { const c = this.c; c.save(); c.translate(x, y); if (a) c.rotate(a); if (sx !== 1 || sy !== 1) c.scale(sx, sy); f(); c.restore(); }
  mv(x, y, f) { this.at(x, y, 0, f); }
  // bite a hole out of what is already painted
  cut(L) { const c = this.c; c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fill(path(L)); c.restore(); }
  // a closed shape. o: s shade, l light (0 = none), w weight of the line (0 = none), m mirrored half, h straight edges, x(c) more paint inside, d [x, y] reach of the shade
  s(P, col, o = {}) {
    const c = this.c, u = this.u, dn = this.dn; P = read(P); if (o.m) P = mirror(P); const C = o.h ? P : curve(P), p = path(C); c.save(); c.save(); c.clip(p); c.fillStyle = this.col(col); c.fill(p);
    const d = o.d || [-1.5, 1.7], k = (x, y, q) => { c.fillStyle = this.col(q); const r = new Path2D(); r.rect(-9e3, -9e3, 18e3, 18e3); r.addPath(p, new DOMMatrix().translate(x * u, y * u * dn)); c.fill(r, 'evenodd'); };
    if (o.l !== 0) k(1.25, -1.4, o.l || lt(col)); if (o.s !== 0) k(d[0], d[1], o.s || dk(col)); o.x?.(c); c.restore();
    if (o.w !== 0) { c.strokeStyle = this.col(o.ink || INK); c.lineWidth = this.lw * u * 1.12 * (o.w ?? 1); c.lineJoin = 'round'; c.stroke(p); } c.restore(); return C;
  }
  // plain paint inside a shape, no shade and no line
  f(P, col, o = {}) { return this.s(P, col, { s: 0, l: 0, w: 0, ...o }); }
  e(x, y, rx, ry, col, o = {}) { const L = [], n = 20, a0 = o.a || 0, ca = Math.cos(a0), sa = Math.sin(a0); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, X = Math.cos(a) * rx, Y = Math.sin(a) * ry; L.push([x + X * ca - Y * sa, y + X * sa + Y * ca]); } return this.s(L, col, { ...o, h: 1 }); }
  // box from its lower left corner
  r(x, y, w, h, col, o = {}) { const r = Math.min(o.r ?? 1, w / 2, h / 2), k = r * 0.3; return this.s([[x + r, y], [x + w - r, y], [x + w - k, y + k], [x + w, y + r], [x + w, y + h - r], [x + w - k, y + h - k], [x + w - r, y + h], [x + r, y + h], [x + k, y + h - k], [x, y + h - r], [x, y + r], [x + k, y + k]], col, { ...o, h: 1 }); }
  // a sausage from a to b
  limb(x0, y0, x1, y1, w0, w1, col, o = {}) { const a = Math.atan2(y1 - y0, x1 - x0), L = [], n = 7; for (let i = 0; i <= n; i++) { const t = a + Math.PI / 2 + (i / n) * Math.PI; L.push([x0 + Math.cos(t) * w0, y0 + Math.sin(t) * w0]); } for (let i = 0; i <= n; i++) { const t = a - Math.PI / 2 + (i / n) * Math.PI; L.push([x1 + Math.cos(t) * w1, y1 + Math.sin(t) * w1]); } return this.s(L, col, { ...o, h: 1 }); }
  // a bent arm: shoulder, hand, upper and lower colour. gives back the place of the hand
  arm(sx, sy, hx, hy, o = {}) { const L = (o.len || 22) / 2, [ex, ey, x, y] = ik(sx, sy, hx, hy, L, L, o.bend ?? -1), w = o.w || 3.2, w1 = o.w1 || w * 0.85, c = o.c, c1 = o.c1 || c; this.limb(ex, ey, x, y, w1, o.w2 || w1 * 0.9, c1, o.o); if (o.cuff) { const t = 0.72; this.limb(lerp(ex, x, t - 0.12), lerp(ey, y, t - 0.12), lerp(ex, x, t + 0.1), lerp(ey, y, t + 0.1), w1 * 1.2, w1 * 1.2, o.cuff, { w: 0 }); } this.limb(sx, sy, ex, ey, w, w1 * 1.02, c, o.o); if (o.hand !== 0) this.e(x, y, o.hw || w1 * 1.15, o.hh || w1 * 1.1, o.hand || c1); return [x, y, Math.atan2(y - ey, x - ex)]; }
  // a thick smooth line with a dark edge, for ropes, tails, vines. w: number or [from, to]
  rope(P, w, col, o = {}) { const C = curve(read(P), false, 6), n = C.length, A = [], B = [], W = Array.isArray(w) ? w : [w, w]; C.forEach((p, i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, r = lerp(W[0], W[1], i / (n - 1)) / 2, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; A.push([p[0] + nx * r, p[1] + ny * r]); B.push([p[0] - nx * r, p[1] - ny * r]); }); return this.s([...A, ...B.reverse()], col, { ...o, h: 1 }); }
  // ---- dot by dot
  grid(x, y) { const M = this.c.getTransform(), K = this.K; return [Math.floor((M.a * x + M.c * y + M.e) / K + 1e-3), Math.floor((M.b * x + M.d * y + M.f) / K + 1e-3)]; }
  _dots(L) { const c = this.c, K = this.K; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); for (const [x, y, q] of L) { c.fillStyle = this.col(q); c.fillRect(x * K, y * K, K, K); } c.restore(); }
  dot(x, y, col = INK, w = 1, h = w) { const [a, b] = this.grid(x, y), L = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) L.push([a + i, b + j, col]); this._dots(L); }
  // a thin line through points
  ln(P, col = INK, th = 1) { const L = [], G = read(P).map(([x, y]) => this.grid(x, y)); for (let i = 0; i < G.length - 1 || (i === 0 && G.length === 1); i++) { let [x, y] = G[i]; const [X, Y] = G[i + 1] || G[i], dx = Math.abs(X - x), dy = -Math.abs(Y - y), sx = x < X ? 1 : -1, sy = y < Y ? 1 : -1; let e = dx + dy; for (let g = 0; g < 400; g++) { for (let t = 0; t < th; t++) L.push(dx > -dy ? [x, y + t, col] : [x + t, y, col]); if (x === X && y === Y) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x += sx; } if (e2 <= dx) { e += dx; y += sy; } } } this._dots(L); }
  // a little picture from letters. key: letter -> colour; it stays upright
  px(x, y, rows, key, flip) { const [a, b] = this.grid(x, y), h = rows.length, w = rows[0].length, L = []; rows.forEach((r, j) => [...r].forEach((ch, i) => { const q = ch === '#' ? INK : key[ch]; if (q) L.push([a - (w >> 1) + (flip ? w - 1 - i : i), b - (h >> 1) + j, q]); })); this._dots(L); }
  // the eye of this world. w, h in dots; o: c iris, side -1 near the back of the head / 1 near the nose, lid 0..1, ang slant (+ angry), lash, look, wh white of the eye, shut
  eye(x, y, w, h, o = {}) {
    const q = this.q, side = o.side ?? 1, out = o.out ?? side, [gx, gy] = this.grid(x, y), x0 = gx - (w >> 1), y0 = gy - (h >> 1), L = [], c = o.c || '#58c93f', D = o.cd || dk(c, 1.5), Li = o.cl || lt(c, 0.9), wh = o.wh || '#ffffff', ink = o.ink || INK, ax = (w - 1) / 2, ay = (h - 1) / 2; if (o.back) return;
    if (q.blink || o.shut) { const yy = y0 + Math.round(h * 0.6); for (let i = 0; i < w; i++) { const e = i === 0 || i === w - 1 ? -1 : 0; L.push([x0 + i, yy + (o.happy ? -e : e), ink]); if (w > 6) L.push([x0 + i, yy + (o.happy ? -e : e) + (i > 0 && i < w - 1 ? 1 : 0), ink]); } this._dots(L); return; }
    const lid = clamp((o.lid || 0) + (q.w || 0) * (o.sq ?? 0.14) + (q.hurt ? 0.4 : 0)), ang = o.ang || 0, ix = ax + (o.look ?? 0.5), iy = ay + (o.lookY || 0) + 0.3, rw = Math.max(1.05, w * (o.ir || 0.42)), rh = Math.max(1.3, h * 0.5), top = []; const ins = (i, j) => Math.abs((i - ax) / (w / 2)) ** 2.5 + Math.abs((j - ay) / (h / 2)) ** 2.5 <= 1;
    for (let i = 0; i < w; i++) { const lr = lid * h * 0.8 + ang * -out * ((i - ax) / w) * h * 0.55 + Math.max(0, ang) * h * 0.12; for (let j = 0; j < h; j++) { if (!ins(i, j) || j < lr) continue; if (top[i] === undefined) top[i] = j; const a = ((i - ix) / rw) ** 2 + ((j - iy) / rh) ** 2, b = ((i - ix) / Math.max(0.7, rw * (o.pu || 0.52))) ** 2 + ((j - iy + 0.3) / (rh * 0.6)) ** 2; let k = wh; if (a <= 1) { const v = (j - iy) / rh; k = v < -0.25 ? D : v < 0.4 ? c : Li; } if (b <= 1) k = ink; if (o.slit && a <= 1) k = Math.abs(i - ix) < 0.8 ? ink : k === ink ? c : k; L.push([x0 + i, y0 + j, k]); } }
    const hl = w > 5 ? 2 : 1, hxx = Math.round(ix - rw * 0.55 - (hl > 1 ? 0.6 : 0)), hy = Math.max(Math.round(iy - rh * 0.55), Math.ceil(lid * h * 0.8) + 1); for (let i = 0; i < hl; i++) for (let j = 0; j < hl; j++) if (ins(hxx + i, hy + j)) L.push([x0 + hxx + i, y0 + hy + j, '#ffffff']);
    if (o.line !== 0) for (let i = 0; i < w; i++) if (top[i] !== undefined) { L.push([x0 + i, y0 + top[i] - 1, ink]); if (w > 6 && o.thin !== 1) L.push([x0 + i, y0 + top[i], ink]); } const oc = out > 0 ? w - 1 : 0, ot = top[oc] ?? Math.round(ay); if (o.line !== 0) { L.push([x0 + oc + out, y0 + ot, ink]); if (o.lash) { L.push([x0 + oc + out, y0 + ot - 1, ink], [x0 + oc + out * 2, y0 + ot - 1, ink], [x0 + oc + out * 2, y0 + ot - 2, ink]); } if (o.rim) for (let j = 1; j < h; j++) { for (const i of [0, w - 1]) if (ins(i, j) || true) L.push([x0 + (i ? w : -1), y0 + j, ink]); } }
    if (o.under) for (let i = 1; i < w - 1; i++) L.push([x0 + i, y0 + h, o.under]); this._dots(L);
  }
  // ---- down to the grid
  small() {
    const { W, H, K, cv } = this, src = this.c.getImageData(0, 0, cv.width, cv.height).data, cols = [...this.pal.keys()], PR = cols.map(h2), idx = new Int16Array(W * H).fill(-1), near = this.near, sw = cv.width, bare = cols.map((c) => this.bare.has(c)), cnt = new Float32Array(cols.length);
    const find = (r, g, b) => { const key = (r << 16) | (g << 8) | b; let v = near.get(key); if (v !== undefined) return v; let bd = 1e9; for (let i = 0; i < PR.length; i++) { const p = PR[i], e = (p[0] - r) ** 2 * 0.3 + (p[1] - g) ** 2 * 0.59 + (p[2] - b) ** 2 * 0.2; if (e < bd) { bd = e; v = i; } } near.set(key, v); return v; };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const mid = ((j * K + (K >> 1)) * sw + i * K) * 4; let any = 0; for (let u = 0; u < K; u++) any |= src[mid + u * 4 + 3]; if (!any && !src[((j * K) * sw + i * K + (K >> 1)) * 4 + 3] && !src[((j * K + K - 1) * sw + i * K + (K >> 1)) * 4 + 3]) continue; const L = []; let a = 0; for (let v = 0; v < K; v++) for (let u = 0; u < K; u++) { const o = ((j * K + v) * sw + i * K + u) * 4; if (src[o + 3] < 128) continue; a++; const t = find(src[o], src[o + 1], src[o + 2]); if (!cnt[t]) L.push(t); cnt[t] += t ? 1 : 0.82; } if (a >= K * K * 0.5) { let b = 0, bv = -1; for (const t of L) if (cnt[t] > bv) { bv = cnt[t]; b = t; } idx[j * W + i] = b; } for (const t of L) cnt[t] = 0; }
    const out = new ImageData(W, H), D = out.data; let x0 = W, y0 = H, x1 = -1, y1 = -1; const lit = (i, j) => { if (i < 0 || j < 0 || i >= W || j >= H) return false; const v = idx[j * W + i]; return v > 0 && !bare[v]; };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let v = idx[j * W + i]; if (v < 0) { if (this.noedge || !(lit(i + 1, j) || lit(i - 1, j) || lit(i, j + 1) || lit(i, j - 1))) continue; v = 0; } const p = PR[v]; D.set([p[0], p[1], p[2], 255], (j * W + i) * 4); if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
    return { img: out, box: [x0, y0, x1 + 1, y1 + 1] };
  }
}
