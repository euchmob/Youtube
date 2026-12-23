// The title in cookie dough: every letter is a thick biscuit with chocolate chips and dripping icing. Only pictures of them are shipped.
import { readFileSync } from 'node:fs';
import { C, S, TAU } from '../mobs/_kit.mjs';
const G = JSON.parse(readFileSync(new URL('./glyphs.json', import.meta.url), 'utf8')), KH = 1.72, KL = 1.46; // a letter is about one unit high
const rnd = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917)), ((s ^= s >>> 16) >>> 0) / 4294967296);
const area = (c) => c.reduce((a, p, i) => { const q = c[(i + 1) % c.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const inside = (c, x, y) => { let s = false; for (let i = 0, j = c.length - 1; i < c.length; j = i++) if (c[i][1] > y !== c[j][1] > y && x < ((c[j][0] - c[i][0]) * (y - c[i][1])) / (c[j][1] - c[i][1]) + c[i][0]) s = !s; return s; };
const edge = (c, x, y) => { let d = 1e9; for (let i = 0, j = c.length - 1; i < c.length; j = i++) { const ax = c[j][0], ay = c[j][1], bx = c[i][0] - ax, by = c[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by + 1e-12))); d = Math.min(d, Math.hypot(x - ax - bx * t, y - ay - by * t)); } return d; };
const smax = (a, b, k) => { const h = Math.max(0, 1 - Math.abs(a - b) / k); return Math.max(a, b) + h * h * k * 0.25; };
const ICE = [['#ff7ab6', '#fff2f8'], ['#7fe0c8', '#fff8d8'], ['#ffd24a', '#ff7ab6'], ['#8ac4ff', '#ffffff'], ['#fff4e6', '#ff8ab8'], ['#b48aff', '#ffe28a'], ['#5a3020', '#ffd24a']];
// ch: which letter, ic: icing colour, seed: where chips and drips fall, bite: somebody was hungry
const letter = (ch, ic, seed, bite) => (m) => {
  const K = ch < 'a' ? KL : KH;
  m.o = { ...m.o, res: 0.0125, err: 0.0018, lod: 0.4 }; const [c1, c2] = ICE[ic]; m.pal({ do: ['#dd9a50', { r: 0.82, p: 'dough', ps: 7, pk: 1.1, t: 0.15 }], bk: ['#b06a30', { r: 0.85, p: 'dough', ps: 9, pk: 1.1 }], ch: ['#4a2216', { r: 0.24, t: 0.1 }], ic: [c1, { r: 0.09, t: 0.35 }], in: ['#f2c98a', { r: 0.95, p: 'dough', ps: 12, pk: 1 }], s1: [c2, { r: 0.3 }], s2: ['#5ad0ff', { r: 0.3 }], s3: ['#ffd23a', { r: 0.3 }], s4: ['#ff4f7b', { r: 0.3 }], s5: ['#5ad86a', { r: 0.3 }] });
  const q = G[ch], R = rnd(seed * 7919 + 17), xs = q.c.flat().map((p) => p[0]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, L = q.c.map((c) => c.map((p) => [(p[0] - cx) * K, p[1] * K])), out = L.filter((c) => area(c) < 0), hole = L.filter((c) => area(c) >= 0), T = 0.15;
  const sd0 = (x, y) => { let d = 1e9; for (const c of out) { let e = edge(c, x, y); if (inside(c, x, y)) e = -e; for (const h of hole) if (inside(c, h[0][0], h[0][1])) { const f = edge(h, x, y); e = Math.max(e, inside(h, x, y) ? f : -f); } d = Math.min(d, e); } return d; };
  // the exact distance is slow, so it is measured once on a fine grid
  const GX = 220, GY = 190, X0 = -1.1, Y0 = -0.35, ST = 0.01, F = new Float32Array(GX * GY); for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) F[j * GX + i] = sd0(X0 + i * ST, Y0 + j * ST);
  const sd = (x, y) => { const u = Math.max(0, Math.min(GX - 1.001, (x - X0) / ST)), v = Math.max(0, Math.min(GY - 1.001, (y - Y0) / ST)), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * GX + i; return (F[o] * (1 - a) + F[o + 1] * a) * (1 - b) + (F[o + GX] * (1 - a) + F[o + GX + 1] * a) * b; };
  const g = m.g('a', { k: 0.02 }), all = L.flat(), y0 = Math.min(...all.map((p) => p[1])), y1 = Math.max(...all.map((p) => p[1])), W = Math.max(...all.map((p) => p[0]));
  const slab = (grow, th, r) => (x, y, z) => { const a = sd(x, y) - grow + r, b = Math.abs(z) - th + r, e = Math.max(a, 0), f = Math.max(b, 0); return Math.min(Math.max(a, b), 0) + Math.sqrt(e * e + f * f) - r; };
  g.fn('root', [0, 0, 0], 1.1, slab(0.024, T, 0.085), 'do', { nz: [0.012, 9, 2] });
  // icing: covers the top and runs down in drips
  const top = y0 + (y1 - y0) * (ch === 'י' ? 0.52 : 0.5), ph = R() * 9, wave = (x) => top + Math.sin(x * 9 + ph) * 0.05 + Math.sin(x * 19 + ph * 2) * 0.035 - Math.max(0, Math.sin(x * 14 + ph * 3)) ** 3 * 0.15, cream = slab(0.05, T + 0.03, 0.09);
  g.fn('root', [0, 0, 0], 1.12, (x, y, z) => smax(cream(x, y, z), (wave(x) - y) * 0.72, 0.075), 'ic', { k: 0.004 });
  // chips sit on the bare dough, sprinkles on the icing
  let n = 0; const P = []; for (let i = 0; i < 900 && n < 9; i++) { const x = (R() * 2 - 1) * W, y = y0 + R() * (top - y0 + 0.02), r = 0.04 + R() * 0.018; if (sd(x, y) > -0.045 || y > wave(x) - 0.075 || P.some((p) => Math.hypot(p[0] - x, p[1] - y) < 0.145)) continue; P.push([x, y]); n++; g.ball('root', [x, y, T + 0.004], [r, r * 0.95, r * 0.62], 'ch', { k: 0.004, nz: [0.006, 30, 1] }); if (R() < 0.6) g.ball('root', [x * 0.96, y, -T], [r, r, r * 0.6], 'ch', { k: 0.004 }); }
  n = 0; const Q = []; for (let i = 0; i < 1600 && n < 22; i++) { const x = (R() * 2 - 1) * W, y = top + R() * (y1 - top), a = R() * TAU; if (sd(x, y) > -0.022 || y < wave(x) + 0.055 || Q.some((p) => Math.hypot(p[0] - x, p[1] - y) < 0.092)) continue; Q.push([x, y]); const l = 0.026, z = T + 0.034; g.cap('root', [x - C(a) * l, y - S(a) * l, z], [x + C(a) * l, y + S(a) * l, z], 0.0125, 0.0125, 's' + (1 + (n++ % 5)), { k: 0.002 }); }
  if (bite) { const [bx, by] = bite; for (const [dx, dy, r] of [[0, 0, 0.15], [-0.13, 0.06, 0.12], [0.02, -0.16, 0.12], [-0.1, -0.12, 0.09]]) g.cap('root', [bx + dx, by + dy, -0.4], [bx + dx, by + dy, 0.4], r, r, 'in', { sub: 1, k: 0.012 }); }
};
const row = (txt, tag, ics, bites = {}) => Object.fromEntries([...txt].map((ch, i) => [`${tag}${i}`, letter(ch, ics[i % ics.length], i + tag.charCodeAt(0) * 13, bites[i])]));
export const MODELS = { ...row('העוגייה', 'a', [0, 1, 2, 3, 5, 1, 0], { 6: [-0.42, 0.93] }), ...row('האחרונה', 'b', [3, 0, 4, 1, 2, 5, 6]), ...row('THELAST', 'c', [0, 1, 2, 3, 5, 4, 1]), ...row('COOKIE', 'd', [3, 0, 2, 1, 5, 0], { 5: [0.34, 0.95] }), l1: letter('1', 0, 5), lv: letter('v', 3, 8) };
export const TEXT = { he: ['העוגייה', 'האחרונה'], en: ['THELAST', 'COOKIE'] };
export const ADV = Object.fromEntries(Object.keys(G).map((k) => { const xs = G[k].c.flat().map((p) => p[0]), K = k < 'a' ? KL : KH; return [k, { a: G[k].adv * K, x: ((Math.min(...xs) + Math.max(...xs)) / 2) * K }]; }));
