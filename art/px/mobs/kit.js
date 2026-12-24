// What all the hungry ones share: bulging eyes, brows, mouths, walking legs, swinging arms.
import * as K from '../parts.js';
export * from '../parts.js';
const { INK, dk, lt } = K;
// a bulging eye. r radius, o: like Px.eye
export const eye = (P, q, x, y, r, o = {}) => { if (q.back) return; P.e(x, y, r, r * (o.t || 1.08), o.wh || '#ffffff', { l: 0, s: 0, w: 1 }); const n = Math.max(3, Math.round(r * 2 - (r > 5 ? 1 : 0))); P.eye(x, y, n, Math.round(n * (o.t || 1.08)), { c: '#f0a02a', line: 0, ir: 0.34, pu: 0.55, look: 0.8, ...o, blinkc: o.skin }); };
// lids and brows make the mood. a: slant, + angry
export const brow = (P, q, x, y, w, a, col = INK, th = 2) => { if (q.back) return; P.ln([[x - w / 2, y + a], [x + w / 2, y - a]], col, th); };
export const mouth = (P, q, x, y, w, h, o = {}) => { if (q.back) return; const H = h * (1 + (q.act || 0) * 0.5); P.s([[x - w / 2, y + H * 0.35], [x, y + H * 0.5], [x + w / 2, y + H * 0.35], [x + w * 0.34, y - H * 0.4], [x, y - H * 0.55], [x - w * 0.34, y - H * 0.4]], o.c || '#6a1a30', { s: 0, l: 0 }); if (o.t !== 0) P.e(x + 1, y - H * 0.4, w * 0.24, H * 0.2, '#ff6a7a', { w: 0, s: 0, l: 0 }); const n = o.n ?? 2; for (let i = 0; i < n; i++) { const X = x - w * 0.28 + ((i + 0.5) / n) * w * 0.56; P.f([[X - 1.5, y + H * 0.42], [X + 1.7, y + H * 0.42], o.fang ? [X, y + H * 0.42 - 4] : [X + 1.4, y + H * 0.42 - 2.6], ...(o.fang ? [] : [[X - 1.4, y + H * 0.42 - 2.6]])], '#ffffff', { h: 1 }); } };
export const grin = (P, q, x, y, w, d = 2, col = INK) => { if (q.back) return; P.ln([[x - w / 2, y + d], [x - w * 0.2, y], [x + w * 0.2, y], [x + w / 2, y + d]], col); };
// two legs on the march. x: hips, h: how high they start, fw/fh: shoe
export const legs = (P, q, o) => { const { x = [-6, 7], h = 11, w = 4, c, sh = c, fw = 9, fh = 5 } = o, R = q.run ? 1 : 0, st = (o.st ?? 5) * (1 + R * 0.45) + R * 1.5, up = (o.up ?? 4) * (1 + R * 0.7) + R; x.forEach((X, i) => { const a = q.ph + (o.off || 0) + i * Math.PI, z = Math.max(0, -Math.sin(a)) * up, d = Math.cos(a) * st * (q.back ? 0.3 : 1); const cc = i === 0 ? c : o.far || c; P.limb(X, h, X + d, z + fh * 0.7, w, w * 0.92, cc, o.o); if (q.back) P.s([[X + d - fw * 0.5, z], [X + d - fw * 0.46, z + fh * 0.8], [X + d, z + fh], [X + d + fw * 0.46, z + fh * 0.8], [X + d + fw * 0.5, z]], sh, o.o); else P.s([[X + d - fw * 0.42, z], [X + d - fw * 0.42, z + fh], [X + d + fw * 0.15, z + fh * 1.05], [X + d + fw * 0.62, z + fh * 0.6], [X + d + fw * 0.64, z]], sh, o.o); }); };
export const sw = (q, i, n = 5) => Math.cos(q.ph + i * Math.PI) * n * (q.run ? 1.5 : 1); // how far an arm swings
export const glove = (P, x, y, r = 4, c = '#ffffff') => P.e(x, y, r, r, c, c === '#ffffff' ? { s: '#c8cce4' } : undefined);
