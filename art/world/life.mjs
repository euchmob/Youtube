// The small animals, modelled in Blender (see ../blender/life.py) and painted here. After a change over there: python blender/life.py blender/life.json.gz, then node all.mjs
import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
export const PACK = 'life'; let L = null; const life = () => (L ||= JSON.parse(gunzipSync(readFileSync(new URL('../blender/life.json.gz', import.meta.url)))));
const EYE = { dark: ['#1a1420', { r: 0.05 }], white: ['#ffffff', { r: 0.1, e: 0.25 }] };
// bones: name: [parent, x, y, z]; a name that ends in L is mirrored
const A = (id, pal, bones, meta = {}) => (m) => { Object.assign(m.meta, { prop: 1, live: 1, ...meta }); m.pal({ ...EYE, ...pal }); m.rig(Object.fromEntries(Object.entries(bones).map(([n, b]) => [n, [...b, /L$/.test(n) ? 1 : 0]]))); m.g('a').mesh((out) => { for (const p of life()[id]) { const o = p.v.map(([x, y, z, a, b, c, s0, s1, t, b0, b1, w, sh]) => out.v(x, y, z, a, b, c, m.s(s0), m.s(s1), t, m.b(b0), m.b(b1), 1 - w, sh)); for (const [a, b, c] of p.t) out.t(o[a], o[b], o[c], p.far); } }); };
const feather = { r: 0.7, p: 'feather', ps: 26, pk: 0.45 };
export const MODELS = {
  koi: A('koi', { ka: ['#fff6ee', { r: 0.16, p: 'scale', ps: 46, pk: 0.5 }], kb: ['#ff5a1e', { r: 0.16, p: 'scale', ps: 46, pk: 0.5 }], kc: ['#ffe9d8', { r: 0.2 }], kf: ['#ffeadb', { r: 0.25, t: 0.7 }] }, { b1: ['root', 0, 0, 0.01], b2: ['b1', 0, 0, -0.115], finL: ['root', 0.046, -0.018, 0.108] }),
  mallard: A('mallard', { du: ['#d9d4cc', feather], dc: ['#8a4a2c', feather], dw: ['#ffffff', { r: 0.6 }], dg: ['#1f9a5a', { r: 0.28, p: 'feather', ps: 34, pk: 0.4 }], dk: ['#3a3240', { r: 0.6 }], db: ['#ffb020', { r: 0.35 }], dn: ['#a08c7c', feather], dv: ['#3f6aff', { r: 0.3 }] }, { head: ['root', 0, 0.115, 0.112], wgL: ['root', 0.062, 0.1, 0.05] }),
  duckling: A('duckling', { yd: ['#ffe45a', { r: 0.9, z: 0.6 }], yb: ['#b07a2a', { r: 0.9, z: 0.6 }], yw: ['#ffd23a', { r: 0.9, z: 0.5 }], db: ['#ff9430', { r: 0.4 }] }, { head: ['root', 0, 0.066, 0.026], wgL: ['root', 0.044, 0.054, 0.014] }),
  bird: A('bird', { bi: ['#4a90ff', feather], be: ['#fff2dc', { r: 0.7 }], bw: ['#24408c', feather], bk: ['#ffa020', { r: 0.4 }] }, { wgL: ['root', 0.018, 0.014, 0], wtL: ['wgL', 0.095, 0.028, -0.004] }),
  birdie: A('birdie', { bi: ['#4a90ff', feather], be: ['#ff8a4a', { r: 0.7 }], bw: ['#24408c', feather], bk: ['#ffa020', { r: 0.4 }] }, { head: ['root', 0, 0.094, 0.016], tl: ['root', 0, 0.066, -0.052], wgL: ['root', 0.036, 0.084, 0.02], lgL: ['root', 0.018, 0.04, 0] }),
  froggy: A('froggy', { fr: ['#58c83c', { r: 0.25, p: 'grain', ps: 14, pk: 0.3 }], fb: ['#f4f0b0', { r: 0.35 }], fd: ['#2f8a34', { r: 0.25 }], fy: ['#ffd640', { r: 0.08 }] }, { lgL: ['root', 0.044, 0.03, -0.012], arL: ['root', 0.036, 0.034, 0.036] }),
  rabbit: A('rabbit', { ra: ['#c79a6a', { r: 0.95, z: 0.7, p: 'fur', ps: 12, pk: 0.35 }], rb: ['#fff6ea', { r: 0.95, z: 0.7 }], rp: ['#ff9aa8', { r: 0.6 }] }, { head: ['root', 0, 0.128, 0.044], earL: ['head', 0.019, 0.19, 0.044], lgL: ['root', 0.044, 0.06, -0.05], arL: ['root', 0.024, 0.066, 0.052] }),
  dragonfly: A('dragonfly', { dr: ['#18b8c8', { r: 0.2, m: 0.3 }], dd: ['#154a78', { r: 0.2 }], dw: ['#e4fbff', { r: 0.08, a: 0.55 }] }, { wgL: ['root', 0.008, 0.014, 0.024], wbL: ['root', 0.008, 0.014, 0.004] }),
  butterfly: A('butterfly', { wa: ['#ff8a1e', { r: 0.6, t: 0.7 }], wd: ['#2a1a2a', { r: 0.6 }], ww: ['#ffffff', { r: 0.6 }] }, { wgL: ['root', 0.004, 0.004, 0] }),
};
