// What every monster model starts from.
export { shapes, spline } from '../sculpt.mjs'; export { P } from '../props.mjs'; import { rig as rig0, FACE } from '../body.mjs'; export { limbs, eyes, smile, FACE } from '../body.mjs';
export const C = Math.cos, S = Math.sin, TAU = Math.PI * 2;
// mv: how it moves (blob walk quad fly roll slide float hop crawl), o: { bob, step, lean, res, err }
export function mob(m, mv, o = {}) { const { res = 0.014, err = 0.0042, lod = 0.2, ...r } = o; m.o = { ...m.o, res, err, lod }; m.meta.mv = mv; Object.assign(m.meta, r); m.pal({ ...FACE }); return m; }
export const rig = (m, o) => rig0(m, o);
// a small body with a big head: the usual monster. s scales the whole rig
export const small = (m, s, o = {}) => { const k = (v) => v.map((q) => q * s); return rig0(m, { hy: 0.7 * s, hz: 0.02 * s, pel: 0.2 * s, nk: 0.52 * s, arm: k([0.17, 0.42, 0.03]), hand: k([0.27, 0.26, 0.12]), leg: k([0.1, 0.15, 0]), eye: k([0.1, 0.02, 0.19]), ...o }); };
export const ring = (n, f) => { for (let i = 0; i < n; i++) f((i / n) * TAU, i); };
