// Small drawing kit: smooth shapes, pressure-sensitive ink, clipped shading, paper and brush textures. Works in any page.
const NS = 'http://www.w3.org/2000/svg';
const cache = new Map();
export function rng(s) { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t) => t * t * (3 - 2 * t);
const el = document.createElementNS(NS, 'path');
export function pts(d, step = 5) { const k = d + '|' + step; let r = cache.get(k); if (r) return r; el.setAttribute('d', d); const L = el.getTotalLength(), n = Math.max(4, Math.ceil(L / step)); r = []; for (let i = 0; i <= n; i++) { const p = el.getPointAtLength((L * i) / n); r.push([p.x, p.y]); } if (cache.size > 4000) cache.clear(); cache.set(k, r); return r; }
export const poly = (P, close = true) => { const p = new Path2D(); P.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); if (close) p.closePath(); return p; };
// smooth curve through points (Catmull-Rom). A point with a third value 1 is a sharp corner
export function curve(P, close = true, sub = 10) {
  const n = P.length, out = [], g = (i) => (close ? P[(i + n) % n] : P[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (close ? n : n - 1); i++) { const p1 = g(i), p2 = g(i + 1); let p0 = g(i - 1), p3 = g(i + 2); if (p1[2]) p0 = p1; if (p2[2]) p3 = p2; const T = 0.5; for (let k = 0; k < sub; k++) { const t = k / sub, t2 = t * t, t3 = t2 * t, m1x = (p2[0] - p0[0]) * T, m1y = (p2[1] - p0[1]) * T, m2x = (p3[0] - p1[0]) * T, m2y = (p3[1] - p1[1]) * T, a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, d = t3 - t2; out.push([a * p1[0] + b * m1x + c * p2[0] + d * m2x, a * p1[1] + b * m1y + c * p2[1] + d * m2y]); } }
  if (!close) out.push([P[n - 1][0], P[n - 1][1]]); return out;
}
// a stroke with changing thickness: w(t, nx, ny) gives the full width
export function ribbon(P, w, closed = false) {
  const n = P.length, A = [], B = []; for (let i = 0; i < n; i++) { const a = P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const nx = ty, ny = -tx, h = w(i / (n - 1), nx, ny, P[i]) / 2; A.push([P[i][0] + nx * h, P[i][1] + ny * h]); B.push([P[i][0] - nx * h, P[i][1] - ny * h]); }
  return [A, B];
}
export function stroke(c, P, w, col, closed = false) {
  const [A, B] = ribbon(P, w, closed), n = P.length; c.fillStyle = col; const R = (i) => Math.hypot(A[i][0] - B[i][0], A[i][1] - B[i][1]) / 2;
  if (closed) { c.beginPath(); for (let i = 0; i < n; i++) { const j = (i + 1) % n; let q = [A[i], A[j], B[j], B[i]]; const s = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]); if (s < 0) q = q.reverse(); c.moveTo(...q[0]); c.lineTo(...q[1]); c.lineTo(...q[2]); c.lineTo(...q[3]); c.closePath(); const r = Math.min(R(i), R(j)); c.moveTo(P[i][0] + r, P[i][1]); c.arc(P[i][0], P[i][1], r, 0, 6.2832); } c.fill('nonzero'); }
  else { c.beginPath(); A.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); for (let i = n - 1; i >= 0; i--) c.lineTo(...B[i]); c.closePath(); c.fill(); for (const i of [0, n - 1]) { c.beginPath(); c.arc(P[i][0], P[i][1], Math.max(0.1, R(i)), 0, 7); c.fill(); } }
}
export const taper = (w, a = 0.35, b = 0.35, min = 0.12) => (t) => w * (min + (1 - min) * Math.min(1, a ? smooth(clamp(t / a)) : 1, b ? smooth(clamp((1 - t) / b)) : 1));
export function hexa(c, a) { const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
export function mix(a, b, t) { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), f = (s) => Math.round(lerp((p >> s) & 255, (q >> s) & 255, t)); return '#' + ((1 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)).toString(16).slice(1); }
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
