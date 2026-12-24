// The small ones that stay with a hero: bees, buds, robots, bats, a moon.
import * as K from '../mobs/kit.js';
const { INK, dk, lt, mix, TAU, tool, legs, sw, eye, brow, star, flame } = K, { sin, cos, PI, abs, max } = Math, WING = '#e4f6ff';
// two wings on the back that beat twice as fast as the pictures change
export const beat = (P, q, x, y, s = 1, col = WING) => { const up = q.i % 2 ? 1 : 0.1; for (const [dx, a, k] of [[3, 0.35, 0.86], [-1, 0.75, 1]]) P.at(x + dx, y, (up ? 0.25 : -0.5) + a + up * 0.55, () => P.e(8.5 * s * k, 0, 8.5 * s * k, 4 * s * k, col, { s: '#a8cfe8', l: '#ffffff', w: 0.8 })); };
const stripes = (P, x, y, rx, ry, L, col = '#3a2230') => P.at(0, 0, 0, () => L.forEach(([a, w]) => P.f([[x + a - w / 2, y - ry - 1], [x + a + w / 2, y - ry - 1], [x + a + w / 2 + 1.5, y], [x + a + w / 2, y + ry + 1], [x + a - w / 2, y + ry + 1], [x + a - w / 2 + 1.5, y]], col, { h: 1 })));
export function bug(P, q, o = {}) {
  const c = o.c || '#ffc42e', s = o.s || 1, y = 5 + (q.i % 4 < 2 ? 0 : 1); P.at(0, 0, 0, () => {
    P.s([[-11 * s, y + 2 * s], [-17 * s - (o.sting || 0), y - 1 * s, 1], [-11 * s, y - 3 * s]], o.st || '#3a2230', { h: 1, w: 0.6, l: 0, s: 0 }); for (const x of [-4, 0, 4]) P.ln([[x * s, y - 6 * s], [x * s - 1 + (q.i % 2), y - 10 * s]], INK);
    P.e(-3 * s, y, 10.5 * s, 8 * s, c, { x: () => stripes(P, -3 * s, y, 10.5 * s, 8 * s, [[-5.5 * s, 3.4 * s], [0.6 * s, 3.4 * s]]) }); P.e(7 * s, y + 1.5 * s, 7 * s, 6.8 * s, c); for (const [a, b] of [[5, 9], [10, 14]]) { P.ln([[a * s, y + 7 * s], [b * s, y + 12 * s]], INK); P.dot(b * s, y + 13 * s, INK, 2); }
    P.eye(6 * s, y + 2 * s, 4, 5, { c: o.eye || '#6a3a1a', side: -1, line: 0, wh: '#ffffff', ang: o.mad ? 0.5 : 0 }); P.eye(11.4 * s, y + 2 * s, 4, 5, { c: o.eye || '#6a3a1a', side: 1, line: 0, ang: o.mad ? 0.5 : 0 }); if (o.mad) { P.ln([[3 * s, y + 7 * s], [7.6 * s, y + 5 * s]], INK, 2); P.ln([[10 * s, y + 5 * s], [13.4 * s, y + 6.6 * s]], INK, 2); } else P.dot(3.4 * s, y - 1 * s, '#ff9a6a', 2, 1);
    if (o.jaw) for (const d of [0, 1]) P.rope([[9 * s + d * 4, y - 3 * s], [12 * s + d * 4 + q.act * 2, y - 5 * s], [13.5 * s + d * 2, y - 8 * s]], [2, 1], o.jaw, { w: 0.5 }); else P.ln([[8 * s, y - 2 * s], [10 * s, y - 2.6 * s]], INK); beat(P, q, -3 * s, y + 6.4 * s, s); });
}
// a hungry flower on a stem. bites when q.act
function bud(P, q, C, teeth = 4) {
  const w = q.s * 1.6, o = q.act ? 1 : 0.28 + 0.14 * max(0, q.c), hx = 1 + w + q.act * 5, hy = 26 - q.act * 3; P.rope([[-2, 0], [-4, 8], [-1 + w * 0.5, 15], [hx - 2, hy - 5]], [3.6, 3], '#3f9a3e'); for (const d of [-1, 1]) P.s([[-2, 1, 1], [-2 + d * 5, 7], [-2 + d * 13, 8 + q.c * d, 1], [-2 + d * 8, 2]], '#58c04a');
  P.s([[hx - 9, hy], [hx - 7, hy - 7 - o * 3], [hx + 3, hy - 8 - o * 4], [hx + 12, hy - 3 - o * 7], [hx + 4, hy - 1]], dk(C, 0.7)); P.s([[hx - 9, hy], [hx - 2, hy - 2 - o], [hx + 12, hy - 2 - o * 5], [hx + 13, hy + 1 + o * 4], [hx, hy + 2]], '#7a1f3a', { s: 0, l: 0, w: 0.6 }); for (let i = 0; i < teeth; i++) { const x = hx - 1 + i * 3.5; P.f([[x, hy + 1 + o * (1 + i)], [x + 3, hy + 1.4 + o * (1.4 + i)], [x + 1.5, hy - 2 + o * i * 0.9]], '#ffffff', { h: 1 }); if (o > 0.5) P.f([[x, hy - 5 - o * i * 0.8], [x + 3, hy - 5 - o * i * 1.1], [x + 1.5, hy - 2 - o * i * 0.6]], '#ffffff', { h: 1 }); }
  P.s([[hx - 10, hy - 1], [hx - 10, hy + 7], [hx - 4, hy + 12], [hx + 5, hy + 11 + o * 3], [hx + 14, hy + 3 + o * 6, 1], [hx + 5, hy + 1 + o * 2]], C); P.dot(hx - 6, hy + 8, lt(C, 1.8), 3, 2); P.dot(hx + 6, hy + 8 + o * 2, lt(C, 1.8), 2); P.eye(hx + 1, hy + 7 + o, 5, 5, { c: '#ffd23a', side: 1, ang: 0.4 });
}
export default {
  bee: (P, q) => bug(P, q), beeK: (P, q) => bug(P, q, { c: '#9ade3a', mad: 1, jaw: '#4f8f1e', eye: '#d0342c' }), wasp: (P, q) => bug(P, q, { c: '#ff9a1e', s: 1.22, mad: 1, sting: 3, jaw: '#3a2230', eye: '#d0342c' }),
  flytrap: (P, q) => bud(P, q, '#f0484a'), magicsprout: (P, q) => bud(P, q, '#9a5cf0'), sprout: (P, q) => bud(P, q, '#6fd034'),
  babydragon(P, q) {
    const b = q.b * 0.5 + 3, R = '#ff6a35', f = q.i % 4 < 2 ? 1 : -0.35; for (const [x, k] of [[-3, 0.8], [-6, 1]]) P.s([[x, 13 + b, 1], [x - 5, 20 + b + f * 7 * k], [x - 17 * k, 21 + b + f * 10 * k, 1], [x - 14 * k, 15 + b + f * 5], [x - 15 * k, 10 + b + f * 4, 1], [x - 8, 10 + b]], '#ffb52e', { s: '#e8842a' });
    P.rope([[-4, 5 + b], [-12, 3 + b], [-17, 7 + b + q.s]], [5, 2], R); P.s([[-20, 6 + b + q.s], [-17, 12 + b + q.s, 1], [-14, 7 + b + q.s]], '#ffd23a', { h: 1, w: 0.7 }); P.e(-1, 7 + b, 8, 8, R); P.e(2, 6 + b, 5, 6, '#ffd98a', { l: 0, w: 0 }); for (const x of [-4, 4]) P.e(x, 0.5 + b, 3, 2.4, R);
    P.e(5, 19 + b, 10, 9, R); P.s([[9, 21 + b], [16, 20 + b], [18, 16 + b], [14, 13 + b - q.act * 2], [8, 14 + b]], R); P.dot(16, 18 + b, INK); for (const [x, y] of [[0, 27], [7, 28]]) P.s([[x - 2.4, y + b - 1], [x - 1, y + b + 6, 1], [x + 2.4, y + b - 1]], '#ffd23a', { h: 1, w: 0.8 }); P.eye(3, 20 + b, 5, 6, { c: '#3aa0e0', side: -1 }); P.eye(10.5, 20 + b, 4, 6, { c: '#3aa0e0', side: 1 });
    if (q.act) flame(P, 23, 10 + b, 8 + q.act * 5); else P.ln([[11, 15 + b], [15, 15.4 + b]], INK);
  },
  minibot(P, q) {
    const b = q.b * 0.6, C = '#4aa4f0'; legs(P, q, { x: [-4, 5], h: 7, w: 2, c: '#5a6078', sh: C, fw: 8, fh: 4, st: 4, up: 3 }); P.ln([[0, 27 + b], [0, 32 + b]], '#8a94a8', 1); P.e(0.5, 33 + b, 2.4, 2.4, '#ff5a5a', { w: 0.8 }); P.r(-10, 7 + b, 20, 20, C, { r: 4 }); P.r(-6, 13 + b, 15, 9, '#1c2340', { r: 2, w: 0.6, l: 0, s: 0 }); P.shine('#6affd8'); const g = q.blink ? 1 : 4; P.dot(-3, 18 + b + g * 0.4, '#6affd8', 2, g); P.dot(4, 18 + b + g * 0.4, '#6affd8', 2, g); if (!q.blink) P.ln([[0, 14.6 + b], [3, 14.6 + b]], '#6affd8');
    P.e(-10.5, 14 + b, 3, 3, C); P.limb(-10, 12 + b, -12 + sw(q, 0, 2), 6 + b, 2, 2, dk(C)); P.e(-12 + sw(q, 0, 2), 5 + b, 2.6, 2.6, C); P.limb(9, 11 + b, 14 - q.act * 2, 11 + b, 2.4, 2.4, dk(C)); tool.gun(P, 14 - q.act * 3, 11 + b, 0.05, 12, 3, '#3d4358', { trim: '#ff9a3a' }); if (q.act === 1) K.spark(P, 25, 12 + b, '#ffe27a', 3);
  },
  stand(P, q) {
    const b = q.s * 0.7; P.r(-13, 12, 2, 30, '#8a94a8', { r: 0.4, w: 0.7 }); P.r(11, 12, 2, 30, '#8a94a8', { r: 0.4, w: 0.7 }); P.e(0, 24 + b, 8, 8.6, '#c98638'); for (const [x, y] of [[-4, 27], [4, 21], [-2, 20], [5, 27]]) P.dot(x, y + b, '#8f5520', 2, 1); P.r(-6, 31 + b, 12, 5, '#5a3a4a', { r: 2 }); P.eye(-2, 25 + b, 4, 5, { c: '#4a9a3a', side: -1, ang: 0.3 }); P.eye(4, 25 + b, 4, 5, { c: '#4a9a3a', side: 1, ang: 0.3 }); P.s([[-3, 21 + b], [1, 22.4 + b], [5, 21 + b], [1, 20 + b]], '#4a2a20', { h: 1, w: 0, s: 0, l: 0 });
    P.s([[-7, 16], [-6, 19 + b], [0, 17 + b], [6, 19 + b], [7, 16]], '#3f9a4a', { w: 0.8 }); P.r(-15, 0, 30, 15, '#a5603a'); for (const x of [-9, -3, 3, 9]) P.ln([[x, 1], [x, 11]], '#7a4028'); P.r(-17, 13, 34, 4, '#c98a52', { r: 1 }); tool.gun(P, 11 - q.act * 3, 19, 0.05, 14, 3, '#8a94a8', { trim: '#c98638' }); if (q.act === 1) K.spark(P, 25, 20, '#ffe27a', 3);
    P.s([[-17, 38], [-14, 47], [14, 47], [17, 38]], '#fff6e6', { h: 1, x: () => { for (let i = 0; i < 3; i++) P.f([[-17 + i * 12, 38], [-14 + i * 10, 47], [-9 + i * 10, 47], [-11 + i * 12, 38]], '#e8433f', { h: 1 }); } }); for (let i = 0; i < 6; i++) P.e(-14.2 + i * 5.7, 38, 2.8, 2.4, i % 2 ? '#fff6e6' : '#e8433f', { l: 0, w: 0.7 });
  },
  tentacle(P, q) {
    const L = []; for (let i = 0; i <= 9; i++) { const u = i / 9; L.push([sin(q.ph - u * 4.2) * 9 * u + u * u * 9 + q.act * 14 * u * u, -8 + u * 96 - (u > 0.85 ? (u - 0.85) * 34 : 0)]); } const C = K.curve(L, false, 6), n = C.length; P.shine('#9adcff'); P.e(0, 0, 24, 4.5, '#5ab4f0', { s: 0, l: 0, w: 0 }); P.rope(L, [26, 4], '#8a4ae0');
    for (let i = 3; i < n - 4; i += 5) { const [x, y] = C[i], r = 26 * (1 - i / n) * 0.17 + 0.8; P.e(x + r * 1.7, y, r, r * 0.85, '#ffaadc', { w: 0, l: 0, s: '#d86ab4' }); } K.ring(P, 0, 0, 24, 4.4, '#d8f4ff', 1); for (const [x, y] of [[-21, 5], [22, 6]]) P.e(x, y + abs(q.s) * 4, 1.6, 2, '#9adcff', { s: 0, l: 0, w: 0 });
  },
  valkyrie(P, q) {
    const b = q.b * 0.6, f = q.i % 4 < 2 ? 5 : -4, S = '#ffd9b8', Y = '#ffd04a'; for (const d of [-1, 1]) { P.s([[d * 4, 24 + b, 1], [d * 12, 34 + b + f], [d * 26, 36 + b + f * 1.6, 1], [d * 24, 28 + b + f], [d * 25, 23 + b + f * 0.6, 1], [d * 17, 22 + b], [d * 16, 17 + b, 1], [d * 8, 18 + b]], '#f4f6ff', { s: '#b8c4e4' }); P.ln([[d * 12, 28 + b + f * 0.5], [d * 21, 30 + b + f]], '#b8c4e4'); }
    for (const x of [-3, 4]) { P.limb(x, 8 + b, x - 1, 1 + b, 2.2, 2, S); P.e(x - 0.5, 0 + b, 3.2, 2.2, '#8a5a3a'); } P.s([[-7, 16 + b], [-11, 5 + b], [11, 5 + b], [7, 16 + b]], '#4a7ae8', { h: 1 }); P.s([[-7, 14 + b], [-7, 24 + b], [7, 24 + b], [7, 14 + b]], '#cfdaf0'); P.r(-7, 13 + b, 14, 3, '#ffc53d', { r: 1, w: 0.7 });
    P.rope([[-8, 33 + b], [-11, 24 + b], [-9, 16 + b]], [5, 3], Y); P.e(1, 33 + b, 9.4, 9, S); P.s([[-9, 34 + b], [-7, 40 + b], [2, 41 + b], [9, 37 + b], [3, 37 + b], [-4, 34 + b], [-6, 29 + b]], Y); P.eye(0, 32 + b, 5, 6, { c: '#3a8ae0', side: -1, lash: 1 }); P.eye(7, 32 + b, 4, 6, { c: '#3a8ae0', side: 1, lash: 1 }); P.ln([[3, 27 + b], [6, 27 + b]], '#c85a5a');
    K.hat.helmet(P, 1, 37 + b, 17, '#cfdaf0', { band: '#ffc53d', h: 9 }); for (const d of [-1, 1]) P.s([[1 + d * 8, 40 + b], [1 + d * 13, 48 + b, 1], [1 + d * 14, 42 + b], [1 + d * 10, 37 + b]], '#ffffff', { s: '#b8c4e4', w: 0.9 }); P.at(12 + q.act * 6, 19 + b, q.act ? 0.05 : 0.5, () => { P.r(-15, -1, 34, 2, '#a5603a', { r: 0.5, w: 0.8 }); P.s([[18, -3.5], [28, 0, 1], [18, 3.5]], '#dfe8f8', { h: 1 }); }); P.limb(6, 21 + b, 12 + q.act * 6, 19 + b, 2.2, 2.2, S);
  },
  vbat(P, q) {
    const b = q.b * 0.5 + 2, f = [8, 3, -4, -8, -8, -3, 4, 8][q.i], C = '#7a3a9a'; for (const d of [-1, 1]) P.s([[d * 4, 8 + b, 1], [d * 11, 12 + b + f], [d * 21, 11 + b + f * 1.2, 1], [d * 18, 5 + b + f * 0.8], [d * 19, 0 + b + f * 0.6, 1], [d * 12, 3 + b + f * 0.3], [d * 9, -1 + b, 1], [d * 5, 3 + b]], '#ff5a7a', { s: '#c83a6a' }); for (const d of [-1, 1]) P.s([[d * 3 + 1, 12 + b], [d * 7 + 1, 20 + b, 1], [d * 7.5 + 1, 11 + b]], C, { h: 1 }); P.e(1, 7 + b, 8.4, 7.6, C); P.eye(-1.6, 8 + b, 5, 5, { c: '#ffd23a', side: -1, ang: 0.5 }); P.eye(5, 8 + b, 4, 5, { c: '#ffd23a', side: 1, ang: 0.5 }); P.f([[0, 3 + b], [2, 3 + b], [1, 0.4 + b]], '#ffffff', { h: 1 }); P.f([[4, 3 + b], [6, 3 + b], [5, 0.4 + b]], '#ffffff', { h: 1 });
  },
  dentures(P, q) {
    const o = q.i % 4 < 2 ? 5 : 0.5, C = '#ff7a94'; for (const [x, i] of [[-5, 0], [6, 1]]) { const z = max(0, -sin(q.ph + i * PI)) * 4; P.e(x + cos(q.ph + i * PI) * 3, z + 1.6, 5, 2.4, '#e8433f'); } K.ring(P, -14, 11, 3, 3, '#ffc53d', 2);
    P.s([[-12, 4], [-13, 10], [0, 9], [13, 10], [12, 4], [0, 2]], C); P.s([[-12, 13 + o], [-12, 20 + o], [-5, 23 + o], [5, 23 + o], [12, 20 + o], [12, 13 + o], [0, 14 + o]], C); P.f([[-11, 9], [11, 9], [11, 14 + o], [-11, 14 + o]], '#7a1f3a', { h: 1 }); for (let i = 0; i < 5; i++) { const x = -11 + i * 4.5; P.r(x, 8, 4, 4, '#ffffff', { r: 0.8, w: 0, l: 0, s: '#c8cce4' }); P.r(x, 11 + o, 4, 5, '#ffffff', { r: 0.8, w: 0, l: 0, s: '#c8cce4' }); } P.dot(-7, 20 + o, '#ffc8d4', 4, 1);
  },
  moon(P, q) { // turns around itself, the light stays
    P.e(0, 0, 31, 31, '#dfe4f4', { d: [-7, 7], s: '#a8b0d4', x: () => { for (const [a, b, r] of [[0, 0.4, 7], [1.1, 0.1, 5], [1.7, 0.75, 4], [2.4, -0.35, 8], [3.3, 0.3, 6], [3.9, -0.65, 5], [4.6, 0.55, 5], [5.3, -0.2, 7], [5.9, -0.75, 4]]) { const A = a + q.ph, z = cos(A) * cos(b); if (z > 0.05) P.e(sin(A) * cos(b) * 31, sin(b) * 31, max(0.8, r * Math.sqrt(1 - (sin(A) * cos(b)) ** 2)), r * 0.92, '#a8b0d4', { w: 0, l: 0, s: '#8a92bc', d: [1.4, -1.4] }); } } });
  },
  blade(P) { const L = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, r = i % 2 ? 4.4 : 12; L.push([cos(a) * r, sin(a) * r]); } P.s(L, '#dfe8f8', { h: 1, s: '#8a9ac0' }); P.e(0, 0, 2.6, 2.6, '#ffc53d', { w: 0.7 }); },
};
