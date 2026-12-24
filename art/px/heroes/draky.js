import * as K from '../parts.js';
const { hat, dk, lt, mix, INK, GOLD, RED } = K, OR = '#f2552c', BE = '#ffd884', HO = '#fff0cc', { min, max, abs } = Math;
const crack = (P, L, c = '#ff9a2a') => { P.shine(c); for (const l of L) P.ln(l, c); };
// two or three little scales in the skin
const scales = (P, L, c) => { for (const [x, y] of L) { P.dot(x, y, c, 2, 1); P.dot(x + 2, y - 1, c); P.dot(x - 1, y - 1, c); } };
const claws = (P, x, y, n, c) => { for (let i = 0; i < n; i++) { P.dot(x + i * 5, y + 1.2, HO, 3, 2); P.dot(x + i * 5 + 1, y + 2.2, HO, 1, 1); if (i) P.ln([[x + i * 5 - 1.4, y + 2.4], [x + i * 5 - 1, y + 4.4]], dk(c, 1.3)); } };
const goggles = (P, y, col, strap) => { P.s([[-18, y - 6], [-17, y - 2], [-6, y + 2.6], [6, y + 2], [15, y - 2.4], [15, y - 5.4], [6, y - 1.4], [-6, y - 1]], strap, { w: 0.9 }); for (const [x, Y, r] of [[-3.4, y, 5.6], [9, y - 0.6, 4.6]]) { P.e(x, Y, r, 5, GOLD, { w: 0.9 }); P.e(x, Y, r - 1.7, 3.4, col, { w: 0, s: 0 }); P.dot(x - 2, Y + 2, '#ffffff', 2, 1); } };
const spike = (P, x, y, a, s, c) => P.at(x, y, a, () => P.s([[-3.4 * s, -2], [-1.6 * s, 4 * s], [0.6 * s, 7.6 * s, 1], [2.2 * s, 3 * s], [3.4 * s, -2]], c, { w: 0.9 }));

// a wing: an arm with a claw at the wrist, three fingers, skin between them. s: size, d: -1 left, 1 right
function wing(P, x, y, s, d, col, web, a) {
  P.at(x, y, d * a, () => { const m = (L) => L.map(([p, r, c]) => [p * d * s, r * s, c]), sk = dk(web, 0.55);
    P.s(m([[0, -4], [6, 13], [15, 28], [33, 29], [45, 22, 1], [38.5, 14], [42, 1, 1], [32, 1], [29, -12, 1], [19, -5], [9, -14, 1]]), web, { d: [-2, 3], x: () => { P.f(m([[15, 28, 1], [42, 1, 1], [38.5, 14], [45, 22, 1]]), lt(web, 0.55)); P.f(m([[15, 28, 1], [29, -12, 1], [19, -5], [9, -14, 1], [0, -4, 1], [6, 13, 1]]), sk); } });
    for (const L of [[[15, 28], [26, 16], [29, -11]], [[15, 28], [32, 20], [42, 2]]]) P.rope(m(L), [2.6 * s, 1.1], col, { w: 0, l: 0, s: 0 });
    P.rope(m([[15, 28], [32, 30], [45, 22.5]]), [3.6 * s, 1.4], col, { w: 0.9 }); P.rope(m([[-1, -3], [6, 12], [15, 28]]), [6.4 * s, 4 * s], col, { w: 0.9 }); P.s(m([[12, 27], [13, 37, 1], [18, 28]]), HO, { w: 0.9 });
  });
}

// ---- the head, looking to the right. The middle of the skull is 0, 0
export function head(P, q, x, y, c, o = {}) {
  const s = o.s || 1, d = o.d || 1, small = s < 0.72, bl = o.belly || lt(c, 0.9), H = o.horn || HO, fin = o.fin || dk(c, 0.7), op = max(q.k > 0.15 ? 0.35 + q.k * 0.65 : 0, o.open || 0, q.w * 0.12), jw = -op * 0.42, D = dk(c), DD = dk(c, 1.7);
  P.at(x, y, 0, () => {
    // far horn, frill at the cheek, near horn
    if (o.horns !== 0) P.rope([[6, 13], [6, 21], [1, 28], [-6, 33]], [6.4, 1], dk(H, 0.8)); o.back?.(P, q);
    P.s([[-9, 11], [-19, 19, 1], [-18, 11], [-27, 9, 1], [-20, 3], [-26, -4, 1], [-16, -4], [-9, -7]], fin, { x: () => { for (const t of [[-18, 18], [-26, 9], [-25, -3]]) P.ln([[-9, 3], t], dk(fin)); } });
    // the lower jaw, with the mouth behind it
    if (op > 0.1) P.s([[-6, -3], [22, -3], [22, -6 - op * 6], [8, -8 - op * 7], [-4, -8]], '#7a1830', { s: 0, l: 0 });
    P.at(-7, -4, jw, () => { P.s([[-7, 4], [-6, -4], [2, -9], [14, -10], [23, -8], [27, -4], [26, -0.8], [16, -1.4], [6, 1]], bl, { d: [-1, 2.4], s: dk(bl, 0.9) }); if (op > 0.1) { P.f([[8, -1.6], [15, -0.6], [23, -1.6], [22, -4], [10, -4]], '#ff7a8a'); for (const t of [16, 25]) P.f([[t - 1.4, -1.6], [t + 1.4, -1.6], [t + 0.4, 2.6]], '#ffffff', { h: 1 }); } });
    // skull and snout in one piece: high at the back, a step down at the eyes, a bump over the nose
    P.s([[-14, -7], [-18, 1], [-16, 10], [-8, 16.4], [3, 16.6], [11, 13.6], [14.6, 8.4], [18.4, 6.8], [23, 7.4], [26.4, 3.4], [25.6, -2.6], [21, -5.2], [12, -4.6], [2, -6.6], [-6, -10]], c, { d: [-2, 2.6], x: () => {
      P.f([[14, 7], [18, 5.4], [23, 6.6], [25, 4.6], [19, 3.4], [15, 4]], lt(c, 0.8)); P.f([[-17, -4], [-8, -5.6], [2, -3.4], [12, -2], [24, -2.6], [30, -4], [28, -8], [-8, -12]], mix(c, bl, 0.36)); if (o.lava) crack(P, [[[-15, 7], [-9, 9], [-8, 14]], [[1, 16], [3, 13]], [[-15, -3], [-10, -5]], [[17, 5], [21, 1]]]); } });
    if (!small) scales(P, [[-13, 9], [-6, 14.4]], D);
    P.dot(21.6, 4, INK, 2, 1); P.dot(21, 5, dk(c, 1.2), 1); if (op <= 0.1) { P.ln([[-7, -2.4], [-6, -4.4], [-2, -6.8], [4, -7], [12, -4.8], [20, -5.2], [25, -3]], INK); P.dot(-8, -1.4, D, 2, 1); } for (const [t, h] of small ? [[19, 2]] : [[20, 4], [11, 3]]) P.f([[t - 1.7, -3.4], [t + 1.7, -3.4], [t + 0.2, -3.4 - h * 1.1]], '#ffffff', { h: 1 }); P.dot(-12.4, 1.4, o.cheek || '#ff9a80', small ? 2 : 4, 2);
    // eyes under heavy brows
    const e = { c: '#ffd23a', cd: '#ff8a1f', slit: 1, ang: o.ang ?? 0.3, thin: 1, ...o.eye }; P.eye(11.6, 6.4, small ? 4 : 6, small ? 7 : 10, { ...e, side: 1, look: 0.4 }); P.eye(-2, 5.6, small ? 7 : 10, small ? 8 : 11, { ...e, side: -1, look: 1 });
    if (o.brow !== 0) { P.s([[-10, 11.4], [-9, 15], [-1, 14.4], [5, 11], [5.4, 9], [-2, 11.6]], D, { w: 0.8, s: 0 }); P.s([[8.4, 10], [9.4, 13], [14, 13.6], [16, 11.6], [12, 11]], D, { w: 0.8, s: 0 }); }
    if (o.horns !== 0) { P.rope([[-8, 13], [-11, 21], [-18, 27], [-27, 28.6]], [8.4, 1], H, { x: () => { for (const [a, b] of [[[-14, 16], [-5, 19]], [[-16, 20], [-9, 25]], [[-20, 23], [-16, 30]]]) P.ln([a, b], dk(H, 1.1)); } }); }
    P.at(-1, 14.5, 0, () => o.hat?.(P, q));
  }, s * d, s);
}
export function fire(P, q, x, y, C, s = 1, d = 1) { if (q.k <= 0.05) return; const L = q.k; P.at(x, y, -1.45 * d, () => { K.flame(P, 0, 0, 22 * s * (0.6 + L * 0.5), C, { k: 0 }); }); K.star(P, x + 3 * d, y, 4 * s * L + 2, C[2], { w: 0, s: 0, l: 0, n: 7 }); }
const F1 = ['#ff6a1f', '#ffb02e', '#fff0a0'], FB = ['#2f6fff', '#5ac0ff', '#e8fbff'], FI = ['#4fb8ff', '#a8e8ff', '#ffffff'], FP = ['#4fb82a', '#a8f03a', '#f0ffa8'], FV = ['#8a3af0', '#d07aff', '#ffe0ff'], FT = ['#1fc8a0', '#7affd8', '#ffffff'], FW = ['#5ae8ff', '#c8fbff', '#ffffff'];
const lava = { c: '#46293a', belly: '#ff8a2a', lava: 1, web: '#ff6a2a', horn: '#a08088', fin: '#ff6a2a', fire: F1, cheek: '#ff7a3a', eye: { wh: '#fff3b8' } };
const rock = (P, q, x, y, i, s = 1) => { const z = (q.i + i) % 8 < 4 ? 1 : 0; P.at(x, y + z, -0.7, () => K.flame(P, 0, -2, 18 * s)); P.e(x, y + z, 6 * s, 5.6 * s, '#7a4a3a'); P.dot(x - 2 * s, y + 1 + z, '#ff9a2a', 2); P.dot(x + 2 * s, y - 2 + z, '#4a2a2a', 2); };
const mane = (C) => (P) => { for (const [x, y, a, h] of [[-14, 12, 0.9, 15], [-4, 17, 0.35, 19], [5, 16, -0.05, 14]]) P.at(x, y, a, () => K.flame(P, 0, -3, h, C)); };
const FORM = {
  '': {}, L: { heads: 2 }, R: { big: 1.24, web: '#ffb02e', hat: (P) => goggles(P, 2, '#8ae8ff', '#6a4434'), scarf: '#3f8fe8' },
  LL: { heads: 3, gem: '#8a5af0' }, LR: { c: '#2f62e8', belly: '#b4e0ff', web: '#5a9aff', fin: '#5ac0ff', heads: 2, fire: FB, headBack: mane(FB) },
  RL: { c: '#6d42d8', belly: '#ffa8cc', web: '#ffb02e', fin: '#ff7ab0', hat: (P) => goggles(P, 2, '#ffb03a', '#33264a'), front: (P, q) => { rock(P, q, -45, 88, 0); rock(P, q, 45, 90, 3, 1.1); rock(P, q, 50, 52, 5, 0.8); } },
  RR: { ...lava, under: (P, q) => { P.shine('#ff7a1f', '#ffc83a'); P.e(0, 0, 44, 4.8, '#ff7a1f', { w: 0, s: 0, l: 0 }); P.e(6, 0, 31, 2.8, '#ffc83a', { w: 0, s: 0, l: 0 }); K.bubble(P, -32, 4 + (q.i >> 1), 2, '#ffc83a'); } },
  LLL: { heads: 5, gem: '#8a5af0' }, LLR: { c: '#a02c40', belly: '#ffd8b8', web: '#d8506a', heads: 3, open: 0.8, bib: 1 },
  LRL: { c: '#dce4f6', belly: '#6af0ff', web: '#7a8ad0', fin: '#6a7ab8', horn: '#5a6490', heads: 2, armor: 1, fire: FW, eye: { c: '#5ae8ff', cd: '#2f9ae0' }, cheek: '#a8c0f0' },
  LRR: { c: '#1fb890', belly: '#0f5a5a', web: '#5af0c8', fin: '#5af0c8', heads: 2, ribs: 1, fire: FT, headBack: mane(FT), eye: { c: '#c8fff0', cd: '#5af0c8' }, cheek: '#0f8a72' },
  RLL: { ...lava, big: 1.24, hat: (P) => hat.crown(P, 1, -1, 17, GOLD, RED, 10), front: (P, q) => { rock(P, q, -49, 98, 0, 1.15); rock(P, q, 48, 98, 2, 1.1); rock(P, q, 54, 44, 6, 0.8); } },
  RLR: { c: '#ff86bc', belly: '#fff0dc', web: '#ffc0de', fin: '#ff5a9a', ang: -0.1, brow: 0, eye: { c: '#8a5af0', cd: '#5a2fc0', slit: 0, lash: 1, thin: 0 }, hat: (P) => K.flower(P, -7, 1, 6.4, '#ffe04a', '#ff7a3a'), front: (P, q) => { P.at(-37, 11, 0.12, () => { P.e(0, 0, 10, 12.4, '#fff2d8', { x: () => { for (const [a, b] of [[-5, 4], [3, -2], [-2, -8], [5, 7]]) P.e(a, b, 2.4, 2, '#5ad8a0', { w: 0, s: 0, l: 0 }); } }); }); baby(P, { ...q, act: 0 }, 41, 74 + (q.i % 8 < 4 ? 1 : 0), 0.62, '#5ad8a0', '#a8ffd0'); } },
  RRL: { ...lava, horn: '#6a4a54', hat: (P, q) => { P.s([[-8, -2], [-3, 8], [-4, 10], [12, 10], [11, 8], [15, -5]], '#5a3844', { d: [-2.4, 1.6] }); P.shine('#ff7a1f'); P.s([[-3.4, 10], [-5, 3], [-2, 5], [1, -1], [4, 5], [8, 1], [11, 10]], '#ff7a1f', { w: 0, s: 0 }); K.flame(P, 4, 8, 15 + q.k * 6); } },
  RRR: { c: '#f7b52a', belly: '#fff4c0', web: '#ff5a4a', fin: '#ff5a4a', eye: { c: '#5ad86a', cd: '#2f9a4a' }, hat: (P) => hat.crown(P, 1, -1, 18, '#fff0b0', RED, 11), front: (P, q) => { for (const [x, y, r] of [[-42, 3, 4], [-34, 3, 4], [-38, 8, 4], [35, 3, 4], [43, 3, 4], [39, 8, 4]]) K.coin(P, x, y, r, '#ffd84a'); K.gem(P, -46, 10, 4, '#ff5a7a'); K.gem(P, 46, 10, 4, '#5ad8ff'); if (q.i % 4 < 2) K.spark(P, 34, 92, '#fff3b0', 2); } },
};
// where the heads are: x, y, colour, which way, fire, size
const HEADS = {
  1: (F, c) => [[5, 67, c, 1, F.fire || F1, 1.14]], 2: (F, c) => [[-22, 71, c, -1, F.fire || F1, 0.8], [25, 75, c, 1, F.fire || F1, 0.84]],
  3: (F, c) => (F.bib ? [[-28, 58, '#2f8a56', -1, FP, 0.72], [31, 60, '#8248b8', 1, FV, 0.72], [2, 80, c, 1, F1, 0.88]] : [[-28, 58, '#4fb83a', -1, FP, 0.72], [31, 60, '#3f8fe8', 1, FI, 0.72], [2, 80, c, 1, F1, 0.88]]),
  5: () => [[-37, 45, '#8a4fe0', -1, FV, 0.6], [39, 46, '#ffc83a', 1, F1, 0.6], [-27, 71, '#4fb83a', -1, FP, 0.68], [30, 73, '#3f8fe8', 1, FI, 0.68], [2, 90, '#e8403a', 1, F1, 0.84, (P) => hat.crown(P, 1, -1, 17, GOLD, '#5ad8ff', 10)]],
};
// a baby of the same kind, in the air
export function baby(P, q, x, y, s, c, web) { const f = (q.i % 4 < 2 ? 0.25 : -0.45), B = '#fff0c8'; P.at(x, y, 0, () => { wing(P, 2, 4, 0.36, 1, dk(c, 0.6), web, f); wing(P, -5, 4, 0.42, -1, c, web, f); P.rope([[-4, -8], [-13, -11], [-19, -7 + q.s]], [7, 2.4], c); P.s([[-22, -8 + q.s], [-21, 0 + q.s, 1], [-16, -7 + q.s]], web, { h: 1, w: 0.8 }); P.s([[-7, 2], [-9, -7], [-4, -13], [5, -13], [9, -7], [7, 3]], c, { x: () => P.f([[0, 3], [-2, -7], [2, -13], [8, -12], [10, -4], [7, 4]], B, { s: dk(B), d: [-1.4, 0] }) }); for (const t of [-4, 5]) P.e(t, -13, 4, 2.8, c); head(P, { ...q, k: q.act ? 0.8 : 0, w: 0 }, 2, 9, c, { s: 0.62, eye: { c: '#ff8a3a', cd: '#d0502a', slit: 0 }, ang: 0, brow: 0, belly: B, fin: web }); }, s, s); }
export default (P, q, f) => {
  const F = FORM[f], b = q.b, y = q.hb, c = F.c || OR, B = F.belly || BE, k = q.k, w = q.w, W = F.web || '#ff9a3a', S = F.lava ? '#ff8a2a' : F.fin || W, Hd = HEADS[F.heads || 1](F, c), one = !F.heads, big = F.big || 0.98, bone = F.lava ? '#6a4450' : dk(c, 0.45), fl = q.s * 0.05 - w * 0.22 + k * 0.12;
  F.under?.(P, q); wing(P, 13, 41 + b, big * 0.92, 1, dk(bone, 0.5), dk(W, 0.35), fl); wing(P, -11, 41 + b, big, -1, bone, W, fl);
  // the tail: thick, round to the front, a spade at the end
  const ty = q.s * 1.4; P.rope([[-4, 12], [-20, 7], [-35, 7], [-46, 14 + ty * 0.4], [-47, 26 + ty]], [17, 4.4], c, { d: [-1, 2.6] }); for (const [x, Y, a, s] of [[-21, 14, 0.25, 0.8], [-31, 12.4, 0.1, 0.72], [-40, 14.6 + ty * 0.3, -0.35, 0.62]]) spike(P, x, Y, a, s, S); P.s([[-48, 23 + ty], [-56, 29 + ty], [-54, 34 + ty], [-47, 43 + ty, 1], [-41, 34 + ty], [-40, 28 + ty]], S, { d: [-2, 1], x: () => P.ln([[-47, 26 + ty], [-47, 37 + ty]], dk(S)) });
  // the far leg
  P.s([[6, 18], [8, 24], [17, 25], [24, 19], [23, 8], [12, 6]], dk(c, 0.5)); P.s([[7, 0], [6, 5], [11, 9], [21, 9], [28, 5], [29, 0]], c); claws(P, 12, 0, 3, c);
  // body, and the neck that grows out of it
  const top = one ? [[-7, 63 + b], [-10, 53 + b], [-18, 44 + b]] : [[2, 48.6 + b], [-12, 48 + b], [-19, 42 + b]], end = one ? [[17, 47 + b], [15, 56 + b], [14, 64 + b]] : [[22, 42 + b], [15, 48 + b]];
  if (one) for (const [x, Y, a, s] of [[-12, 57 + b, 1.05, 0.9], [-17, 47 + b, 0.95, 1]]) spike(P, x, Y, a, s, S);
  P.s([...top, [-23, 32 + b], [-22, 17], [-14, 7], [2, 5], [16, 7], [24, 17], [24, 32 + b], ...end], c, { d: [-3.4, 2.6], x: () => {
    P.s([...(one ? [[3, 64 + b], [0, 52 + b]] : [[6, 45 + b], [-3, 43 + b]]), [-6, 38 + b], [-7, 24 + b * 0.5], [0, 8], [12, 8], [20, 18], [22, 32 + b], ...(one ? [[17, 46 + b], [16, 64 + b]] : [[16, 42 + b]])], B, { w: 0.7, ink: dk(c, 1.2), l: 0, s: dk(B), d: [-3, 1] }); if (!F.ribs && !F.armor) for (const z of one ? [15, 22, 29, 36, 43, 50, 56] : [15, 22, 29, 36]) { P.ln([[z > 44 ? 0 : -8, z + 0.6 + b], [6, z - 1.4 + b], [22, z + 1 + b]], dk(B, 1.15)); P.ln([[z > 44 ? 1 : -5, z - 0.6 + b], [6, z - 2.4 + b]], lt(B, 1.2)); }
    if (F.lava) crack(P, [[[-23, 34], [-17, 31], [-14, 24]], [[-17, 46], [-13, 41], [-14, 37]], [[-21, 16], [-16, 18]]]); else scales(P, [[-16, 38 + b], [-12, 45 + b], [-19, 30 + b]], dk(c)); } });
  if (F.gem) K.gem(P, 6, 28 + b, 7, F.gem); if (F.armor) { P.s([[-10, 47 + b], [-14, 34 + b], [5, 19 + b], [23, 34 + b], [19, 47 + b], [5, 42 + b]], '#6a7ab8', { h: 1, d: [-2, 2] }); P.shine('#5ae8ff'); P.e(5, 33 + b, 6, 6, '#5ae8ff', { w: 0.9, s: 0 }); P.dot(3, 36 + b, '#ffffff', 2); } if (F.ribs) for (let i = 0; i < 4; i++) P.s([[-6 + i, 42 - i * 7 + b], [6, 39 - i * 7 + b], [20 - i, 42 - i * 7 + b], [20 - i, 38.6 - i * 7 + b], [6, 35 - i * 7 + b], [-6 + i, 38.6 - i * 7 + b]], '#eafff4', { h: 1, w: 0.8, l: 0 });
  // the near leg: a strong thigh and a foot with claws
  P.s([[-25, 12], [-23, 22], [-14, 26], [-5, 21], [-3, 11], [-9, 5], [-21, 5]], c, { d: [-2, 2.6] }); P.s([[-27, 0], [-28, 5], [-22, 9.6], [-10, 9.6], [-3, 5], [-2, 0]], c, { d: [-1, 2] }); claws(P, -23, 0, 4, c); if (F.lava) crack(P, [[[-21, 19], [-16, 16], [-15, 11]]]); else scales(P, [[-18, 20], [-13, 16]], dk(c));
  // necks for more than one head, from the back to the front
  if (!one) for (const [x, Y, hc, d, , s] of Hd) { const L = (e) => [[x * 0.16 + 2 + e, 40 + b], [x * 0.5 + d * 5 + e, 45 + b + max(0, Y - 60) * 0.2], [x * 0.8 + d * 1.5 + e, Y - 13 + y], [x - d * 4 + e, Y - 2 + y]], bl = lt(hc, 0.9), wd = x > -9 && x < 9 ? 13 : 15 * max(s, 0.72); P.rope(L(0), [wd, 12.4 * s], hc, { d: [-2, 1.6] }); P.rope(L(d * 3 * s), [5.6 * s, 4.8 * s], bl, { w: 0, l: 0, s: 0 }); const C = K.curve(L(d * 3 * s), false, 8); for (let t = 6; t < C.length - 3; t += 4) P.dot(C[t][0] - 2, C[t][1], dk(bl, 1.1), s > 0.7 ? 5 : 3, 1); }
  if (F.bib) { P.s([[-9, 50 + b], [-13, 31 + b], [5, 23 + b], [23, 31 + b], [19, 50 + b], [5, 46 + b]], '#ffffff', { d: [-2, 2] }); P.dot(-5, 35 + b, '#ff3a4a', 3, 4); P.dot(11, 31 + b, '#ff3a4a', 2, 3); P.dot(3, 39 + b, '#ff3a4a', 2, 2); }
  if (F.scarf) { const z = q.s * 1.6; P.s([[-6, 53 + b], [-22, 57 + b + z], [-33, 52 + b + z, 1], [-30, 48 + b + z], [-34, 44 + b + z, 1], [-18, 47 + b]], F.scarf); P.s([[-11, 56 + b], [4, 50 + b], [18, 56 + b], [18, 49 + b], [5, 43 + b], [-13, 49 + b]], F.scarf); }
  // arms with real hands
  const hand = (x, Y, d) => { P.e(x, Y, 5, 4.8, c); for (const i of [-3, 0.4, 3.8]) { P.dot(x + i * d - 0.5, Y - 3, HO, 2, 2); P.dot(x + i * d - 0.5 + (d < 0 ? 0 : 1), Y - 5, HO, 1, 1); } };
  P.arm(18, 41 + b, 30 + k * 4, 35 + b + w * 5 + k * 3, { c: dk(c, 0.35), w: 5, len: 17, hand: 0, bend: 1 }); hand(30 + k * 4, 35 + b + w * 5 + k * 3, 1); P.arm(-17, 41 + b, -29 - w * 2, 32 + b + w * 5, { c, w: 5.6, len: 18, hand: 0, bend: 1 }); hand(-29 - w * 2, 32 + b + w * 5, -1);
  for (const [x, Y, hc, d, C, s, h] of Hd) { const rx = x + (-w * 3 + k * 4) * d, ry = Y + y + w * 2.4 - k; head(P, q, rx, ry, hc, { s, d, belly: one ? (F.lava ? '#ff8a2a' : B) : hc === c && !F.bib && F.belly ? F.belly : undefined, lava: F.lava, horn: F.horn, fin: one || hc === c ? S : undefined, hat: h || F.hat, back: F.headBack, eye: F.eye, open: F.open, ang: F.ang, brow: F.brow, cheek: F.cheek }); fire(P, q, rx + 27 * s * d, ry - 7 * s, C, s, d); }
  F.front?.(P, q);
};
