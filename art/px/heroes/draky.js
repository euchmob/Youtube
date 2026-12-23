import * as K from '../parts.js';
const { hat, tool, dk, lt, mix, INK, GOLD, RED, WHITE, STEEL } = K, OR = '#f0582c', BE = '#ffd27a', HO = '#fff0cc';
const crack = (P, L, c = '#ff9a2a') => { P.shine(c); for (const l of L) P.ln(l, c); };
// a head on the point where the neck ends
export function head(P, q, x, y, c, o = {}) {
  const s = o.s || 1, d = o.d || 1, bl = o.belly || lt(c, 0.8); P.at(x, y, 0, () => {
    const H = o.horn || HO; for (const [a, z] of [[-11, 1], [6, 0.9]]) P.s([[a - 3 * z, 9], [a - 6 * z, 17], [a - 5 * z, 24 * z, 1], [a + 1 * z, 18], [a + 4 * z, 10]], H); if (o.mane) o.mane();
    P.s('-17 -2 -17 7 -10 14 0 15 9 13 14 6 20 4 24 0 23 -6 14 -10 0 -11 -11 -9', c, { d: [-2.4, 2.4], x: () => { P.f('-14 -9 -2 -5 12 -5 26 -2 26 -14 -14 -14', bl); if (o.lava) crack(P, [[[-16, 5], [-10, 7], [-8, 13]], [[-3, 15], [-2, 10], [4, 8]], [[-12, -1], [-7, -4]]]); } });
    const e = { c: '#ffd23a', cd: '#ff9a2a', slit: 1, ang: o.ang ?? 0.25, thin: 1, ...o.eye }; P.eye(-4, 4, s < 0.8 ? 6 : 9, s < 0.8 ? 7 : 10, { ...e, side: -1 }); P.eye(10, 4.4, s < 0.8 ? 5 : 7, s < 0.8 ? 7 : 9, { ...e }); P.dot(20, 1.6, INK, 2, 1); P.dot(16, 3, dk(c), 1);
    const op = q.k > 0.2 || o.open; if (op) { P.s([[4, -4], [22, -4], [21, -9], [14, -13], [5, -10]], '#8a1f34', { s: 0, l: 0 }); P.f([[7, -4], [9, -4], [8, -7]], '#ffffff', { h: 1 }); P.f([[15, -4], [18, -4], [16.5, -7]], '#ffffff', { h: 1 }); } else { P.ln([[2, -5], [8, -6.4], [16, -5.6], [21, -4]], INK); P.dot(8, -7.4, '#ffffff', 1, 2); P.dot(16, -6.6, '#ffffff', 1, 2); } P.dot(-9, -4, '#ff8a80', 3, 2);
    P.at(-2, 13, 0, () => o.hat?.(P, q)); if (o.bib) P.dot(12, -9, '#ff3a4a', 2, 3);
  }, s * d, s);
}
export function fire(P, q, x, y, C, s = 1) { if (q.k <= 0.05) return; const L = q.k; P.at(x, y, -1.5, () => { K.flame(P, 0, 2, 20 * s * (0.6 + L * 0.5), C, { k: 0 }); }); K.star(P, x + 3, y, 4 * s * L + 2, C[2], { w: 0, s: 0, l: 0, n: 7 }); }
const F1 = ['#ff6a1f', '#ffb02e', '#fff0a0'], FB = ['#2f6fff', '#5ac0ff', '#e8fbff'], FI = ['#4fb8ff', '#a8e8ff', '#ffffff'], FP = ['#4fb82a', '#a8f03a', '#f0ffa8'], FV = ['#8a3af0', '#d07aff', '#ffe0ff'], FT = ['#1fc8a0', '#7affd8', '#ffffff'], FW = ['#5ae8ff', '#c8fbff', '#ffffff'];
const lava = { c: '#3a2230', belly: '#ff8a2a', lava: 1, wing: '#ff6a2a', horn: '#5a3a44' };
const FORM = {
  '': { c: OR }, L: { c: OR, heads: [[-18, 58, OR, -1, F1], [19, 61, OR, 1, F1]] },
  R: { c: OR, wing: '#ffb02e', big: 1, hat: (P) => { P.s('-17 -8 -17 0 -8 5 4 4 11 -1 12 -8 0 -3', '#8a5636'); hat.goggles(P, 0, -1, 26, '#8ae8ff', '#5a3a34'); } },
  LL: { c: OR, heads: [[-24, 50, '#4fb83a', -1, FP, 0.82], [25, 52, '#3f8fe8', 1, FI, 0.82], [0, 66, OR, 1, F1]], gem: '#8a5af0' }, LR: { c: '#2f5fe0', belly: '#a8d8ff', wing: '#4f8fff', heads: [[-18, 58, '#2f5fe0', -1, FB], [19, 61, '#2f5fe0', 1, FB]], hat: (P) => K.flame(P, -1, -2, 15, FB) },
  RL: { c: '#6a3fd0', belly: '#ff9ac8', wing: '#ffb02e', hat: (P) => { P.s('-17 -8 -17 0 -8 5 4 4 11 -1 12 -8 0 -3', '#5a3a34'); hat.goggles(P, 0, -1, 26, '#ffb03a', '#33264a'); }, front: (P, q) => { [[-34, 78, 0], [38, 84, 3], [44, 52, 5]].forEach(([x, y, i]) => { const z = (q.i + i) % 8 < 4 ? 1 : 0; P.at(x, y + z, 0.7, () => K.flame(P, 0, -2, 15)); P.e(x, y + z, 5.4, 5, '#7a4a3a'); P.dot(x - 2, y + 1 + z, '#ff9a2a', 2); }); } },
  RR: { ...lava, front: (P, q) => { P.shine('#ff7a1f', '#ffc83a'); P.e(0, 0, 38, 4.4, '#ff7a1f', { w: 0, s: 0, l: 0 }); P.e(4, 0, 27, 2.6, '#ffc83a', { w: 0, s: 0, l: 0 }); K.bubble(P, -26, 4 + (q.i >> 1), 2, '#ffc83a'); } , low: 1 },
  LLL: { c: OR, gem: '#8a5af0', heads: [[-32, 36, '#8a4fe0', -1, FV, 0.66], [33, 36, '#ffc83a', 1, F1, 0.66], [-23, 58, '#4fb83a', -1, FP, 0.76], [24, 60, '#3f8fe8', 1, FI, 0.76], [0, 72, '#e8403a', 1, F1, 0.96, (P) => hat.crown(P, 0, 0, 18, GOLD, '#5ad8ff', 9)]] },
  LLR: { c: '#8a2438', belly: '#ffd0b0', bib: 1, open: 1, heads: [[-24, 50, '#2f7a4a', -1, FP, 0.82], [25, 52, '#7a3fa8', 1, FV, 0.82], [0, 66, '#a82a3a', 1, F1]] },
  LRL: { c: '#dfe6f8', belly: '#5ae8ff', wing: '#8a9ad0', horn: '#5a6490', armor: 1, heads: [[-18, 58, '#dfe6f8', -1, FW], [19, 61, '#dfe6f8', 1, FW]], hat: (P) => K.flame(P, -1, -2, 14, FW), eye: { c: '#5ae8ff', cd: '#2f9ae0' } },
  LRR: { c: '#1fb890', belly: '#0f5a5a', wing: '#4fe8c0', ribs: 1, heads: [[-18, 58, '#1fb890', -1, FT], [19, 61, '#1fb890', 1, FT]], hat: (P) => K.flame(P, -1, -2, 15, FT), eye: { c: '#e8fff0', cd: '#7affd8' } },
  RLL: { ...lava, big: 1, hat: (P) => hat.crown(P, -1, 0, 20, GOLD, RED, 11), front: (P, q) => { [[-38, 88, 0, 1], [-30, 60, 4, 0.7], [42, 92, 2, 1], [46, 58, 6, 0.7]].forEach(([x, y, i, s]) => { const z = (q.i + i) % 8 < 4 ? 1 : 0; P.at(x, y + z, -0.6, () => K.flame(P, 0, -2, 18 * s)); P.e(x, y + z, 5.4 * s, 5 * s, '#5a3a3a'); P.dot(x - 1, y + z, '#ff9a2a', 2); }); } },
  RLR: { c: '#ff8ac0', belly: '#ffe6d0', wing: '#ffb8dc', lash: 1, eye: { c: '#7a5af0', slit: 0, lash: 1 }, hat: (P) => { K.flower(P, -8, 1, 6, '#ffe04a', '#ff7a3a'); }, front: (P, q) => { const z = q.i % 8 < 4 ? 1 : 0; P.at(-31, 9, 0.1, () => { P.e(0, 0, 9, 11, '#fff2d8', { x: () => { for (const [a, b2] of [[-4, 3], [3, -2], [-2, -6], [4, 6]]) P.e(a, b2, 2, 1.8, '#5ad8a0', { w: 0, s: 0, l: 0 }); } }); }); P.at(36, 58 + z, 0, () => { K.batwing(P, -5, 2, 0.5, -1, '#5ad8a0', { web: '#a8ffd0' }); P.rope([[-3, -5], [-10, -10], [-12, -5]], [3, 1.4], '#5ad8a0'); P.e(0, -2, 6, 6, '#5ad8a0'); head(P, { ...q, k: 0 }, 1, 7, '#5ad8a0', { s: 0.52, eye: { c: '#ff8a3a', slit: 0 }, ang: 0 }); }); } },
  RRL: { ...lava, hat: (P, q) => { P.s([[-13, -2], [-8, 9], [6, 9], [11, -2]], '#4a2f38'); P.shine('#ff7a1f'); P.s([[-9, 9], [-10, 4], [-6, 6], [-3, 1], [0, 6], [4, 3], [7, 9]], '#ff7a1f', { w: 0, s: 0 }); K.flame(P, -1, 8, 14 + q.k * 6); } },
  RRR: { c: '#f5b82e', belly: '#fff0b0', wing: '#ff5a4a', hat: (P) => hat.crown(P, -1, 0, 21, '#fff0b0', RED, 12), eye: { c: '#5ad86a', cd: '#2f9a4a' }, front: (P, q) => { for (const [x, y, r] of [[-34, 3, 4], [-27, 3, 4], [-30, 8, 4], [32, 3, 4], [39, 3, 4], [35, 8, 4]]) K.coin(P, x, y, r, '#ffd84a'); K.gem(P, -38, 10, 4, '#ff5a7a'); K.gem(P, 41, 10, 4, '#5ad8ff'); if (q.i % 4 < 2) K.spark(P, 30, 78, '#fff3b0', 2); } },
};
export default (P, q, f) => {
  const F = FORM[f], b = q.b, y = q.hb, c = F.c, B = F.belly || BE, k = q.k, w = q.w, W = F.wing || dk(c, 0.4), Hd = F.heads || [[1, 60, c, 1, F.fire || F1, 1.08]], ws = F.big ? 1.55 : 1.15; if (F.low) F.front(P, q);
  K.batwing(P, -10, 34 + b, ws, -1, F.lava ? '#5a3a44' : dk(c, 0.5), { web: W, flap: q.s - w * 1.5 }); K.batwing(P, 12, 34 + b, ws * 0.9, 1, F.lava ? '#5a3a44' : dk(c, 0.5), { web: W, flap: q.s - w * 1.5 });
  P.rope([[-10, 10], [-26, 5], [-35, 9 + q.s], [-38, 18 + q.s * 2]], [10, 3], c); P.s([[-41, 17 + q.s * 2], [-43, 25 + q.s * 2, 1], [-37, 23 + q.s * 2], [-33, 26 + q.s * 2, 1], [-34, 17 + q.s * 2]], F.lava ? '#ff8a2a' : W);
  for (const x of [-10, 11]) { P.s([[x - 8, 0], [x - 8, 7], [x - 5, 14], [x + 5, 14], [x + 8, 6], [x + 11, 3], [x + 11, 0]], c); for (const i of [2, 6, 10]) P.dot(x + i - 1, 0.4, HO, 2, 2); }
  P.s([[-10, 46 + b], [-17, 36 + b], [-20, 22], [-17, 9], [0, 5], [18, 9], [21, 22], [18, 36 + b], [12, 46 + b]], c, { d: [-3, 2.4], x: () => { P.s([[-5, 46 + b], [-9, 30 + b], [-9, 16], [-3, 7], [9, 7], [15, 16], [15, 30 + b], [11, 46 + b]], B, { w: 0, l: 0, s: dk(B), d: [-2.4, 0] }); if (!F.ribs && !F.armor) for (const z of [14, 21, 28, 35]) P.ln([[-9, z + b], [3, z - 1.6 + b], [15, z + b]], dk(B)); if (F.lava) crack(P, [[[-20, 28], [-14, 25], [-12, 18]], [[-14, 38], [-10, 34]], [[17, 32], [20, 24]], [[-17, 12], [-11, 12]]]); } });
  if (F.gem) K.gem(P, 3, 25 + b, 6, F.gem); if (F.armor) { P.s([[-9, 40 + b], [-11, 26 + b], [3, 15 + b], [17, 26 + b], [15, 40 + b], [3, 36 + b]], '#6a7ab8', { h: 1 }); P.shine('#5ae8ff'); P.e(3, 28 + b, 5, 5, '#5ae8ff', { w: 0.9, s: 0 }); P.dot(1, 30 + b, '#ffffff', 2); } if (F.ribs) for (let i = 0; i < 4; i++) { P.r(-9 + i * 0.8, 33 - i * 6 + b, 24 - i * 1.6, 3, '#eafff4', { r: 1.4, w: 0.8 }); }
  if (F.belt) P.r(-19, 14, 38, 5, RED); if (F.bib) { P.s([[-9, 43 + b], [-11, 26 + b], [3, 20 + b], [17, 26 + b], [15, 43 + b]], '#ffffff'); P.dot(-3, 31 + b, '#ff3a4a', 3, 4); P.dot(8, 28 + b, '#ff3a4a', 2, 3); }
  // arms
  const cl = (x, Y, d) => { for (const i of [-2, 1, 4]) P.dot(x + i * d - 1, Y - 5, HO, 1, 2); };
  // necks, then heads from the back to the front
  if (F.heads) for (const [x, Y, hc, d, , s = 1] of Hd) P.rope([[x * 0.35, 36 + b], [x * 0.75, 44 + b], [x - d * 3, Y - 6 + y]], [12 * Math.max(s, 0.8), 10 * s], hc);
  P.arm(-15, 34 + b, -23, 26 + b + w * 4, { c, w: 4.4, len: 14, hand: c, hw: 4.2, bend: 1 }); cl(-23, 26 + b + w * 4, 1); P.arm(16, 34 + b, 24 + k * 2, 27 + b + w * 4, { c, w: 4.2, len: 14, hand: c, hw: 4, bend: 1 }); cl(24 + k * 2, 27 + b + w * 4, 1);
  for (const [x, Y, hc, d, C, s = 1, h] of Hd) { const rx = x + (-w * 2 + k * 3) * d, ry = Y + y + w * 2; head(P, q, rx, ry, hc, { s, d, belly: F.heads ? undefined : F.lava ? '#ff8a2a' : B, lava: F.lava, horn: F.horn, hat: h || F.hat, eye: F.eye, bib: F.bib, open: F.open }); fire(P, q, rx + 23 * s * d, ry - 7 * s, C, s); }
  if (!F.low) F.front?.(P, q);
};
