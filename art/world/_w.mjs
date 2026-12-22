// Scenery starts here: a still thing that stands on the ground, one unit is one tile.
export { C, S, TAU, ring, shapes, spline, P, limbs, eyes, smile, rig, mob } from '../mobs/_kit.mjs'; import { FACE } from '../body.mjs';
export const R = (pal, f, { res = 0.02, err = 0.0046, lod = 0.42, bones, ...meta } = {}) => (m) => { m.o = { ...m.o, res, err, lod }; Object.assign(m.meta, { prop: 1, ...meta }); m.pal({ ...FACE, ...pal }); if (bones) for (const [n, p, x, y, z] of bones) m.bone(n, p, x, y, z); f(m.g('a', { k: 0.02 }), m); };
// a bumpy boulder made of a few lumps
export const lump = (g, b, L, s, nz) => { for (const [x, y, z, a, c = a, d = a] of L) g.ball(b, [x, y, z], [a, c, d], s, { nz }); return g; };
