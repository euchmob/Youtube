// Scenery starts here: a still thing that stands on the ground, one unit is one tile.
export { C, S, TAU, ring, shapes, spline, P, limbs, eyes, smile, rig, mob } from '../mobs/_kit.mjs'; import { FACE } from '../body.mjs'; import { P } from '../props.mjs';
const C = Math.cos, S = Math.sin;
// The eye can come right up to everything, so the near version is made much finer than what is needed from the usual distance; the far one stays light.
const FINE = 0.6;
export const R = (pal, f, { res = 0.02, err = 0.0046, lod = 0.42, fine = FINE, bones, ...meta } = {}) => (m) => { m.o = { ...m.o, res: res * fine, err: err * fine * 0.9, lod: lod * fine * 0.9, errFar: err * 9 }; Object.assign(m.meta, { prop: 1, ...meta }); m.pal({ ...FACE, ...pal }); if (bones) for (const [n, p, x, y, z] of bones) m.bone(n, p, x, y, z); f(m.g('a', { k: 0.02 }), m); };
// a bumpy boulder made of a few lumps
export const lump = (g, b, L, s, nz) => { for (const [x, y, z, a, c = a, d = a] of L) g.ball(b, [x, y, z], [a, c, d], s, { nz }); return g; };
// a room cut open, seen from +z. sq: square walls
export const room = (g, wall, floor, { w = 0.48, h = 0.33, d = 0.22, t = 0.035, sq = 0, back = wall } = {}) => { g.fn('root', [0, 0, -0.1], Math.max(w, h) + 0.16, (x, y, z) => { const q = sq ? Math.max(Math.abs(x) - w, Math.abs(y) - h) : (Math.hypot(x / w, y / h) - 1) * h; return Math.max(Math.abs(q) - t, Math.abs(z) - d) * (sq ? 1 : 0.7); }, wall, { nz: sq ? undefined : [0.015, 9, 2] }); g.box('root', [0, 0, -0.1 - d], [w, h, 0.03], back, { r: 0.02, k: 0 }).box('root', [0, -h * (sq ? 1 : 0.72) + (sq ? t : 0), -0.1], [w * (sq ? 1 : 0.74), 0.02, d * 0.95], floor, { r: 0.006, k: 0 }); return -h * (sq ? 1 : 0.72) + (sq ? t : 0) + 0.02; };
// two dots that look at you
export const peep = (g, b, x, y, z, r = 0.012, s = 'dark') => g.ball(b, [x, y, z], [r, r * 1.25, r * 0.7], s, { m: 1, k: 0 }).ball(b, [x + r * 0.3, y + r * 0.45, z + r * 0.6], r * 0.34, 'white', { m: 1, k: 0 });
// rough island far away: top paint, side paint, deep paint
export const isle = (top, side, deep, f, nz = [0.06, 3, 3]) => R({ t0: top, t1: side, t2: deep }, (g) => { g.fn('root', [0, 0, 0], 1.5, (x, y, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x), e = 1.0 + 0.14 * S(a * 3 + 1) + 0.07 * S(a * 7); return Math.max(r - e * (y > -0.2 ? 1 : Math.max(0.02, 1 - (-0.2 - y) * 0.95)), y, -1.4 - y) * 0.6; }, 't1', { nz }).ball('root', [0, -0.03, 0], [1.12, 0.13, 1.12], 't0', { nz: [0.05, 5, 3], k: 0.03 }).ball('root', [0, -1.1, 0], [1, 0.62, 1], 't2', { paint: 1, w: 0.08 }); f?.(g); }, { res: 0.055, err: 0.012, lod: 0.35 });
