// Trees, bushes, rocks: procedural meshes, map-wide placement, per-frame LOD lists and far billboards.
import { THREE, V, RNG, TAU, lerp, clamp, ss, noise2, fbm2 } from './core.js';
import { U, mk, COMMON } from './mat.js';
import { Geo } from './geo.js';
import { caster } from './gfx.js';

const CELL = i => [(i % 4) * .25 + .003, 1 - ((i >> 2) + 1) * .5 + .006, ((i % 4) + 1) * .25 - .003, 1 - (i >> 2) * .5 - .006];
const curve = (a, b, c, n) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n; o.push(V(lerp(lerp(a.x, b.x, t), lerp(b.x, c.x, t), t), lerp(lerp(a.y, b.y, t), lerp(b.y, c.y, t), t), lerp(lerp(a.z, b.z, t), lerp(b.z, c.z, t), t))); } return o; };

/** returns { bark, leaf, h, r } geometries for one species variant at one level of detail */
export function growTree(o, seed, lod) {
  const r = RNG(seed), B = new Geo(), L = new Geo(), lo = lod > 0, H = o.h * r.range(.9, 1.12); const segT = lo ? 5 : 9, segB = lo ? 3 : 5; const top = V(r.range(-1, 1) * o.lean, H * o.fork, r.range(-1, 1) * o.lean);
  const wt = (y, d) => clamp(y / H) * .35 + d; // wind weight
  const trunk = []; const n = lo ? 5 : 11, g1 = r() * 9; for (let i = 0; i <= n; i++) { const t = i / n; trunk.push(V(top.x * t + Math.sin(t * 5 + g1) * o.gnarl * t * (1 - t) * 2.2, top.y * t - .35 * (1 - t), top.z * t + Math.cos(t * 4.3 + g1 * 2) * o.gnarl * t * (1 - t) * 2.2)); }
  const R0 = o.r * r.range(.9, 1.15), Rt = t => R0 * (lerp(1, o.tr ?? .5, t) + Math.pow(1 - t, 7) * .75); B.tube(trunk, Rt, segT, { uvk: .8, cols: trunk.map((p, i) => [lerp(.45, 1, clamp(i / n * 3)), 0, wt(p.y, 0) * .3, 0]) });
  const puffs = [], C = V(top.x, H * o.cy, top.z), rx = o.cr * r.range(.9, 1.1), ry = o.ch;
  const branch = (a, dir0, end, rad, dep) => { const mid = a.clone().add(dir0.multiplyScalar(a.distanceTo(end) * .5)); const pts = curve(a, mid, end, lo ? 3 : 6); B.tube(pts, t => rad * lerp(1, .32, t), segB, { uvk: .8, cols: pts.map((p, i) => [.75, 0, wt(p.y, .1 * i / pts.length) * .5, 0]) }); return pts; };
  if (o.kind === 'pine') {
    const tiers = o.tiers, uv = CELL(3); for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1), y = H * lerp(o.y0, .985, Math.pow(t, .92)), len = lerp(o.cr, .5, Math.pow(t, .8)) * r.range(.88, 1.1), k = lo ? 4 : t > .8 ? 5 : 7, a0 = r() * TAU, dr = lerp(.62, -.25, t);
      for (let j = 0; j < k; j++) { const a = a0 + j / k * TAU + r.range(-.2, .2), d = V(Math.cos(a), -dr * r.range(.7, 1.2), Math.sin(a)).normalize(), s = V(-Math.sin(a), 0, Math.cos(a)), up = V().crossVectors(s, d).normalize(); if (up.y < 0) up.negate(); const c = d.clone().multiplyScalar(len * .5); c.y += y; const cA = [lerp(.36, .9, t), .5, wt(y, .02), r()], cB = [1, .85, wt(y, .16), cA[3]], w = len * (lo ? .56 : .46), nn = up.clone().multiplyScalar(.62).add(V(d.x, .15, d.z).multiplyScalar(.75)).normalize(); const cs = lo ? [.85 * (j & 1 ? 1 : -1)] : [.62, -.75]; for (const q of cs) L.card(c, s.clone().multiplyScalar(Math.cos(q) * w).add(up.clone().multiplyScalar(Math.sin(q) * w)), d.clone().multiplyScalar(len * .52), uv, nn, cA, cB); }
    }
    const tp = V(0, H * .97, 0); for (let j = 0; j < 2; j++) { const a = j * 1.57 + g1; L.card(tp, V(Math.cos(a) * .55, 0, Math.sin(a) * .55), V(0, .95, 0), uv, V(0, 1, 0), [.95, .8, .35, .5]); }
    return fin(B, L, H, o.cr);
  }
  const nb = o.branches; for (let i = 0; i < nb; i++) {
    const a = i / nb * TAU + r.range(-.35, .35) + g1, e = r.range(-.15, .75) * (o.flat ?? 1), rr = r.range(.72, 1); const end = V(C.x + Math.cos(a) * rx * rr * Math.cos(e * .8), C.y + Math.sin(e) * ry * .9, C.z + Math.sin(a) * rx * rr * Math.cos(e * .8)); const st = lerp(.62, 1, r()), p0 = trunk[Math.min(n, Math.round(st * n))]; const pts = branch(p0, V(Math.cos(a) * .55, o.rise ?? .8, Math.sin(a) * .55).normalize(), end, R0 * (o.tr ?? .5) * r.range(.5, .75), 1);
    puffs.push([end, r.range(.85, 1.15) * o.puff]); const nsub = lo ? 1 : 2; for (let j = 0; j < o.sub; j++) { const q = pts[Math.max(1, Math.floor(pts.length * r.range(.45, .8)))], aa = a + r.range(-.9, .9), l = rx * r.range(.3, .55); const e2 = V(q.x + Math.cos(aa) * l, q.y + r.range(.05, .75) * l * (o.flat ?? 1), q.z + Math.sin(aa) * l); if (j < nsub || o.bare) branch(q, V(Math.cos(aa) * .4, .8, Math.sin(aa) * .4).normalize(), e2, R0 * .16, 2); puffs.push([e2, r.range(.7, 1.05) * o.puff]); }
  }
  if (o.crown !== false) { puffs.push([V(C.x, C.y + ry * .72, C.z), o.puff * 1.2]); if (o.fill) for (let i = 0; i < o.fill; i++) { const a = r() * TAU, q = Math.sqrt(r()) * .6; puffs.push([V(C.x + Math.cos(a) * rx * q, C.y + r.range(.1, .8) * ry, C.z + Math.sin(a) * rx * q), o.puff * r.range(.8, 1.15)]); } }
  if (o.kind === 'willow') { const uv = CELL(4), k = lo ? 20 : 54; for (let i = 0; i < k; i++) { const pf = puffs[i % puffs.length], a = r() * TAU, q = Math.sqrt(r()) * pf[1] * 1.25, len = r.range(.55, 1) * o.strand * (lo ? 1.05 : 1), x = pf[0].x + Math.cos(a) * q, z = pf[0].z + Math.sin(a) * q, y = pf[0].y + r.range(-.2, .5); const ln = Math.min(len, y - .6), ya = r() * TAU, w = r.range(.8, 1.25) * (lo ? 1.6 : 1); const out = V(x - C.x, .9, z - C.z).normalize(); L.card(V(x, y - ln * .5, z), V(Math.cos(ya) * w, 0, Math.sin(ya) * w), V(0, ln * .5, 0), uv, out, [.62, .2, .95, r()], [.95, .6, .2, r()]); } }
  const uvs = (o.cells || [0]).map(CELL), per = lo ? Math.max(3, Math.round(o.cards * .34)) : o.cards, sc = o.card * (lo ? 1.62 : 1);
  for (const [c, pr] of puffs) for (let i = 0; i < per; i++) {
    const z = r.range(-.55, 1), a = r() * TAU, q = Math.sqrt(1 - z * z), d = V(Math.cos(a) * q, z * .85, Math.sin(a) * q), k = pr * r.range(.35, .95), p = V(c.x + d.x * k, c.y + d.y * k * (o.squash ?? .75), c.z + d.z * k); const s = sc * r.range(.75, 1.2) * (o.bare ? 1.25 : 1);
    const f = d.clone().add(V(r.range(-.6, .6), r.range(-.2, .7), r.range(-.6, .6))).normalize(), rt = V(f.z, 0, -f.x).normalize(); const roll = r.range(-1, 1), up = V().crossVectors(f, rt).normalize(); if (up.y < 0) up.negate(); const uu = up.clone().multiplyScalar(Math.cos(roll)).add(rt.clone().multiplyScalar(Math.sin(roll))), rr = rt.clone().multiplyScalar(Math.cos(roll)).sub(up.clone().multiplyScalar(Math.sin(roll)));
    const N = V(p.x - C.x, (p.y - C.y) * 1.15 + ry * .25, p.z - C.z).normalize().multiplyScalar(.75).add(d.multiplyScalar(.55)).normalize(); const dep = clamp(Math.hypot((p.x - C.x) / (rx * 1.15), (p.y - C.y) / (ry * 1.3), (p.z - C.z) / (rx * 1.15))); const ao = lerp(.28, 1, Math.pow(dep, 1.3)) * lerp(.55, 1, clamp((p.y - C.y + ry * .7) / (ry * 1.5))); L.card(p, rr.multiplyScalar(s), uu.multiplyScalar(s), uvs[Math.floor(r() * uvs.length)], N, [ao * .8, N.y * .5 + .3, wt(p.y, .18), r()], [ao, N.y * .5 + .5, wt(p.y, .42), r()]);
  }
  return fin(B, L, H, o.cr + 1);
}
const fin = (B, L, h, r) => ({ bark: B.count ? B.build() : null, leaf: L.count ? L.build() : null, h, r });

export function growRock(seed, det, o = {}) {
  const r = RNG(seed), g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, G = new Geo(), planes = []; for (let i = 0; i < (o.cuts ?? 9); i++) { const a = r() * TAU, y = r.range(-.5, 1), q = Math.sqrt(1 - Math.min(1, y * y)); planes.push([V(Math.cos(a) * q, y, Math.sin(a) * q).normalize(), r.range(.58, .92)]); }
  const sx = r.range(.8, 1.25), sy = o.sy ?? r.range(.6, .95), sz = r.range(.75, 1.15), map = new Map(), s1 = r() * 50, v = V(); const at = (x, y, z) => { v.set(x, y, z).normalize(); let d = 1 + (fbm2(v.x * 1.7 + s1, v.y * 1.7 + v.z * 1.3 + s1, 4) - .5) * .7; const q = v.clone().multiplyScalar(d); for (const [n, h] of planes) { const e = q.dot(n) - h; if (e > 0) q.addScaledVector(n, -e * .92); } const m = (fbm2(q.x * 5 + s1, q.y * 5 - q.z * 4.1, 3) - .5) * .13; q.multiplyScalar(1 + m); return V(q.x * sx, q.y * sy, q.z * sz); };
  const idx = i => { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(q => q.toFixed(4)).join(); if (map.has(k)) return map.get(k); const q = at(p.getX(i), p.getY(i), p.getZ(i)); const id = G.v(q.x, q.y, q.z, 0, 1, 0, 0, 0, [clamp(.45 + (q.y + .5) * .6), 0, 0, 0]); map.set(k, id); return id; };
  for (let i = 0; i < p.count; i += 3) G.tri(idx(i), idx(i + 1), idx(i + 2)); const b = G.build(); b.deleteAttribute('normal'); b.computeVertexNormals(); return b;
}

const SPECIES = {
  oak: { h: 11.5, r: .46, lean: .8, fork: .5, gnarl: .55, cy: .68, cr: 5.2, ch: 2.9, branches: 7, sub: 2, puff: 2.0, cards: 9, card: 1.15, cells: [0, 0, 1], squash: .72, fill: 4, tint: '#7f8a35', tint2: '#c39a38', bark: '#8d7a64', trans: .62 },
  gold: { h: 13, r: .4, lean: .6, fork: .55, gnarl: .4, cy: .7, cr: 5, ch: 3.4, branches: 7, sub: 2, puff: 2, cards: 9, card: 1.1, cells: [1, 1, 0], squash: .8, fill: 5, tint: '#e0a838', tint2: '#ffd873', bark: '#c9c0b0', trans: .75, glow: .16 },
  cypress: { h: 14, r: .3, lean: .2, fork: .9, gnarl: .15, cy: .55, cr: 1.15, ch: 6.4, branches: 9, sub: 2, puff: 1.05, cards: 8, card: .85, cells: [2, 0], squash: 1.3, fill: 12, flat: 1.6, tint: '#4c5a2c', tint2: '#7a7a38', bark: '#7a6a58', trans: .4 },
  willow: { kind: 'willow', h: 11, r: .5, lean: 1, fork: .5, gnarl: .8, cy: .74, cr: 4.8, ch: 2, branches: 7, sub: 2, puff: 1.7, cards: 5, card: 1.05, cells: [2], squash: .6, strand: 7.5, tint: '#4d8a7c', tint2: '#8fd6c8', bark: '#5f6a68', trans: .7, glow: .1 },
  drowned: { h: 9, r: .42, lean: 1.4, fork: .6, gnarl: 1, cy: .72, cr: 4.2, ch: 2.4, branches: 6, sub: 3, puff: 1.5, cards: 2, card: 1.5, cells: [7], bare: true, crown: false, tint: '#6d8486', tint2: '#9fb4b4', bark: '#6b7a7a', trans: .1 },
  burnt: { h: 13, r: .44, lean: 1, fork: .66, gnarl: .6, cy: .74, cr: 3.8, ch: 3.4, branches: 6, sub: 3, puff: 1.6, cards: 3, card: 1.7, cells: [7], bare: true, crown: false, tint: '#3b2c28', tint2: '#5a3a2e', bark: '#3a2d2a', trans: .05, ember: 1 },
  maple: { h: 10, r: .36, lean: .8, fork: .5, gnarl: .7, cy: .68, cr: 4.4, ch: 2.4, branches: 6, sub: 2, puff: 1.75, cards: 8, card: 1.05, cells: [2, 2, 1], squash: .62, fill: 3, tint: '#a5261a', tint2: '#ff6a24', bark: '#4a3833', trans: .8, glow: .12 },
  pine: { kind: 'pine', h: 15, r: .3, lean: .25, fork: .97, gnarl: .1, tr: .12, cy: .5, cr: 3.3, ch: 5, tiers: 13, y0: .13, tint: '#3f5a56', tint2: '#5d7a70', bark: '#5c5652', trans: .25, snow: '#cfdcee' },
  pine2: { kind: 'pine', h: 10, r: .24, lean: .3, fork: .97, gnarl: .1, tr: .12, cy: .5, cr: 2.6, ch: 4, tiers: 10, y0: .1, tint: '#40584f', tint2: '#64806f', bark: '#5c5652', trans: .25, snow: '#dbe6f4' },
};
const BUSH = {
  bush1: { n: 11, s: .62, r: .62, y: .5, cells: [0], tint: '#6d7a32', tint2: '#b0963c' }, bush2: { n: 11, s: .62, r: .62, y: .5, cells: [2], tint: '#3f766c', tint2: '#74b0a2' }, bush3: { n: 10, s: .6, r: .6, y: .45, cells: [2, 7], tint: '#7c2318', tint2: '#d85020' },
  fern1: { fern: 1, tint: '#66772f', tint2: '#9c9a44' }, fern2: { fern: 1, tint: '#37776a', tint2: '#66b3a0' }, bush4: { n: 9, s: .55, r: .5, y: .4, cells: [3], tint: '#48625a', tint2: '#7d9a90', snow: '#dbe6f4' }, bush5: { n: 11, s: .55, r: .6, y: .5, cells: [1], tint: '#d8a43c', tint2: '#ffe08a', glow: .12 },
};
function growBush(o, seed, lod) {
  const r = RNG(seed), L = new Geo(); if (o.fern) { const [u0, v0, u1, v1] = CELL(5), uv = [u0, v0, u1, lerp(v0, v1, .56)]; for (let i = 0; i < (lod ? 2 : 3); i++) { const a = i * 1.05 + r(); L.card(V(0, .42, 0), V(Math.cos(a) * .85, 0, Math.sin(a) * .85), V(r.range(-.1, .1), .47, r.range(-.1, .1)), uv, V(0, 1, 0), [.4, .3, .02, r()], [1, .5, .5, r()]); } return { leaf: L.build(), h: 1, r: 1 }; }
  const uvs = o.cells.map(CELL), n = lod ? 5 : o.n; for (let i = 0; i < n; i++) { const a = r() * TAU, q = Math.sqrt(r()) * o.r, p = V(Math.cos(a) * q, o.y * r.range(.6, 1.15), Math.sin(a) * q), s = o.s * r.range(.8, 1.2) * (lod ? 1.4 : 1), ya = r() * TAU, t = r.range(-.4, .4); L.card(p, V(Math.cos(ya) * s, 0, Math.sin(ya) * s), V(Math.cos(ya + 1.57) * t * s, s, Math.sin(ya + 1.57) * t * s), uvs[i % uvs.length], V(p.x, .55, p.z).normalize(), [.34, .3, .05, r()], [1, .6, .4, r()]); } return { leaf: L.build(), h: 1.2, r: 1 };
}
const REGION_TREES = { // species, share, spacing, noise threshold
  r1: [['oak', .62], ['cypress', .16], ['gold', .22]], r2: [['willow', .55], ['drowned', .45]], r3: [['burnt', .72], ['maple', .28]], r4: [['pine', .7], ['pine2', .3]], r5: [['gold', .7], ['cypress', .3]],
};
/** how many of an instanced mesh are drawn this time. none: it is left out altogether, and only the part of the list that is used goes to the card */
const fill = (L, n) => { for (const m of L) { m.count = n; m.visible = n > 0; if (n) { const a = m.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; } } };
const LEAF_F = /* glsl */`alb*=mix(vec3(1.),uT2/max(uTint,vec3(.02)),vC.a*.75); ao=mix(ao,1.,.08);`;

export class Flora {
  constructor(gfx, ter, tex, mask) {
    this.g = gfx; this.ter = ter; this.mask = mask; this.types = {}; this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.sph = new THREE.Sphere(); this.solids = [];
    this.tex = tex; const cap = (k, f) => Math.max(8, Math.round(k * f));
    const leafMat = o => mk({ name: 'leaf', defines: { SH_FAST: 1, ENV_FOG: 1 }, map: tex.leafC, nmap: tex.leafN, vcol: 1, alpha: .42, double: true, keepN: true, trans: o.trans ?? .6, wind: 1, rough: .72, tint: o.tint, cover: o.snow, coverK: .52, emit: o.glow ? o.tint2 : null, emitK: o.glow, uniforms: { uT2: { value: new THREE.Color(o.tint2) } }, fpars: 'uniform vec3 uT2;', frag: LEAF_F + (o.glow ? 'emi*=tx.g*(.4+vC.a);' : '') });
    const barkMat = o => mk({ name: 'bark', map: tex.barkC, nmap: tex.barkN, vcol: 1, wind: 1, rough: .95, tint: o.bark, uv: 1, cover: o.snow, coverK: .62, emit: o.ember ? '#ff5a18' : null, emitK: 2.4, frag: o.ember ? '{ float e1=abs(sin(vW.x*3.1+vW.y*1.7+sin(vW.y*4.3+vW.z*2.)*1.6)*sin(vW.z*3.7-vW.y*2.3+sin(vW.x*5.)*1.2)); emi*=(1.-smoothstep(.0,.055,e1))*(1.-smoothstep(.2,4.5,vW.y-hB))*(.6+.4*sin(uTime*1.1+vW.x*2.+vW.y*3.))*(1.3-tx.g); }' : '', vpars: o.ember ? 'varying float hB;' : '', fpars: o.ember ? 'varying float hB;' : '', vworld: o.ember ? 'hB=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).y;' : '' });
    this.bill = []; for (const k in SPECIES) { const o = SPECIES[k], lm = leafMat(o), bm = barkMat(o); for (let v = 0; v < 2; v++) { const seed = k.length * 97 + k.charCodeAt(0) * 13 + v * 31; const a = growTree(o, seed, 0), b = growTree(o, seed, 1); this.type(k + v, [[[a.bark, bm], [a.leaf, lm]], [[b.bark, bm], [b.leaf, lm]]], { d: [34, 120], h: a.h, r: a.r, bill: true, cap: [40, 170], far: true, solid: o.r * .95, tint: o.tint2 }); } }
    for (const k in BUSH) { const o = BUSH[k], lm = leafMat({ ...o, trans: .6 }); const a = growBush(o, 5 + k.length + k.charCodeAt(4), 0), b = growBush(o, 5 + k.length + k.charCodeAt(4), 1); this.type(k, [[[a.leaf, lm]], [[b.leaf, lm]]], { d: [22, 70], h: a.h, r: a.r, cap: [150, 420], near: true }); }
    const rockMat = (tint, cover, ck, tintK = 1) => mk({ name: 'rock', map: tex.cliffC, nmap: tex.cliffN, tri: true, uv: .42, vcol: 1, rough: 1, tint, tintK, cover, coverK: ck });
    const RM = { r1: rockMat('#c2b59e', '#5c6626', .74), r2: rockMat('#8d9a9a', '#2f5148', .7), r3: rockMat('#6b5550', '#1c1614', .9), r4: rockMat('#a3afc2', '#e4ecf8', .16, 2.1), r5: rockMat('#d8c6a4', '#7f7a3a', .82) };
    const G0 = [0, 1, 2, 3].map(i => growRock(31 + i * 7, 6)), G1 = [0, 1, 2, 3].map(i => growRock(31 + i * 7, 2)); for (const rg in RM) for (let i = 0; i < 4; i++) this.type(`rock_${rg}_${i}`, [[[G0[i], RM[rg]]], [[G1[i], RM[rg]]]], { d: [26, 1e4], cullK: 95, h: 1, r: 1.25, cap: [40, 260], near: true, far: true, rock: true });
    this.place(); this.makeBills();
  }
  type(name, lods, o) {
    const T = this.types[name] = { name, o, items: [], lods: [], n: 0 }; lods.forEach((parts, L) => { const ms = parts.filter(p => p[0]).map(([geo, mat]) => { const m = new THREE.InstancedMesh(geo, mat, o.cap[L]); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; if (L === 0) m.renderOrder = 5; this.g.scene.add(m); return m; }); T.lods.push(ms); });
    const mkS = (parts, layer, cap) => parts.filter(p => p[0]).map(([geo, mat]) => { const m = new THREE.InstancedMesh(geo, mat.userData.depth, cap); m.count = 0; m.frustumCulled = false; m.layers.set(layer); this.g.scene.add(m); return m; });
    T.near = mkS(lods[0], 1, 60); T.far = o.far ? mkS(lods[1], 2, 420) : []; if (o.bill) T.refl = lods[1].filter(p => p[0]).map(([geo, mat]) => { const m = new THREE.InstancedMesh(geo, mat, 200); m.count = 0; m.frustumCulled = false; m.layers.set(3); this.g.scene.add(m); return m; });
    return T;
  }
  add(name, x, z, s = 1, yaw = 0, o = {}) {
    const T = this.types[name]; if (!T) return; let y = (o.y ?? this.ter.H(x, z)) - (o.sink ?? .1);
    if (T.o.rock && o.y === undefined) { let lo = 1e9; for (let i = 0; i < 8; i++) lo = Math.min(lo, this.ter.H(x + Math.sin(i * .785) * s * 1.1, z + Math.cos(i * .785) * s * 1.1)); const drop = y - lo; /* a stone lies in the slope, and none hangs over an edge */ if (drop > s * 1.5) return; if (drop > s * .6) y -= (drop - s * .6) * .7; }
    const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, yaw, o.rz || 0)), V(s * (o.sx || 1), s * (o.sy || 1), s * (o.sz || 1))); T.items.push({ x, y, z, s, m: m.elements, r: T.o.r * s, h: T.o.h * s }); if (T.o.solid) this.solids.push({ x, z, r: T.o.solid * s, h: T.o.h * s * .5, y }); else if (T.o.rock && s > .7) this.solids.push({ x, z, r: s * .86, h: s * .7 * (o.sy || 1), y }); }
  region(x, z) { const n = fbm2(x * .01 + 3, z * .01, 2) * 30 - 15; if (Math.hypot(x, z + 40) < 192) return 'r5'; if (z + n < -345) return 'r4'; if (z + n > 240) return 'r1'; return x < 0 ? 'r2' : 'r3'; }
  place() {
    const r = RNG(2024), M = this.mask, ter = this.ter; this.clear = this.mask.clear || (() => 99);
    for (const [sp, x, z, s, yaw, o] of M.trees || []) { this.add(sp, x, z, s, yaw, o); this.mark(x, z); }
    for (let k = 0; k < 46000; k++) {
      const x = r.range(-790, 790), z = r.range(-770, 760), rg = this.region(x, z), h = ter.H(x, z); if (h < 1.5) continue; const R = Math.hypot(x, z + 40); if (R > 186 && R < 300) continue; const m = M.at(x, z), free = this.clear(x, z); const sl = ter.slope(x, z); if (m.path > .12 || free < 2) continue;
      const g = fbm2(x * .011 + 40, z * .011 - 9, 3), wl = this.water(x, z), u = r();
      if (u < .5) { // trees
        let p = 0; if (rg === 'r1') p = ss(.5, .7, g) * .5 + .016; else if (rg === 'r2') p = (h < 22 ? .3 : .22) * ss(.38, .62, g) + .02; else if (rg === 'r3') p = .4 * ss(.36, .6, g) + .07; else if (rg === 'r4') p = .75 * ss(.42, .58, g) * ss(230, 170, h) + .012; else p = .05; if (r() > p || sl > .22 || free < 5) continue; if (rg !== 'r2' && h < wl + .4) continue; const dep = wl - h; if (rg === 'r2' && dep > 1.4) continue;
        const list = REGION_TREES[rg]; let q = r(), sp = list[0][0]; for (const [n, w] of list) { if ((q -= w) < 0) { sp = n; break; } } if (rg === 'r2' && dep > .3) sp = 'drowned'; if (this.crowd(x, z, sp === 'cypress' ? 3 : rg === 'r4' ? 3.6 : rg === 'r3' ? 5 : 6)) continue; this.add(sp + r.int(2), x, z, r.range(.72, 1.35), r() * TAU, { sink: .25 }); this.mark(x, z);
      } else if (u < .8) { if (sl > .3 || h < wl + .2) continue; const p = ss(.38, .7, g) * .8 + .12; if (r() > p * .55) continue; const t = { r1: ['bush1', 'fern1', 'bush1'], r2: ['bush2', 'fern2', 'fern2'], r3: ['bush3', 'bush3'], r4: ['bush4'], r5: ['bush5', 'fern1'] }[rg]; const c = 1 + r.int(4); for (let i = 0; i < c; i++) { const a = r() * TAU, d = r() * 2.6; this.add(r.pick(t), x + Math.cos(a) * d, z + Math.sin(a) * d, r.range(.6, 1.35), r() * TAU, { sink: .06 }); } }
      else { const p = rg === 'r5' ? .02 : .05 + ss(.05, .4, sl) * .22; if (r() > p) continue; const big = r() < .22, s = big ? r.range(1.6, 4.2) : r.range(.35, 1.2); if (big && free < 6) continue; const c = big ? 1 : 1 + r.int(4); for (let i = 0; i < c; i++) { const a = r() * TAU, d = i * r.range(.5, 1.3), q = s * (i ? r.range(.3, .8) : 1); this.add(`rock_${rg}_${r.int(4)}`, x + Math.cos(a) * d, z + Math.sin(a) * d, q, r() * TAU, { sink: q * .28, rx: r.range(-.3, .3), rz: r.range(-.3, .3) }); } }
    }
  }
  water(x, z) { return x < -262 && z > -350 && z < 232 ? 14 : x > 100 && x < 380 && z > 380 ? 22 : 0; }
  mark(x, z) { const k = `${Math.floor(x / 8)},${Math.floor(z / 8)}`; (this.gr ||= new Map()); if (!this.gr.has(k)) this.gr.set(k, []); this.gr.get(k).push(x, z); }
  crowd(x, z, d) { this.gr ||= new Map(); const i = Math.floor(x / 8), j = Math.floor(z / 8); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const c = this.gr.get(`${i + a},${j + b}`); if (c) for (let k = 0; k < c.length; k += 2) if ((c[k] - x) ** 2 + (c[k + 1] - z) ** 2 < d * d) return true; } return false; }
  makeBills() { // photograph every tree once; far trees are lit quads
    const names = Object.values(this.types).filter(t => t.o.bill), W = 8, Hn = Math.ceil(names.length / W), S = 192, r = this.g.r; const mkRT = srgb => new THREE.WebGLRenderTarget(W * S, Hn * S * 1.5, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true }); const A = mkRT(), N = mkRT(); const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100);
    const shot = (o, mode) => { const src = o.uniforms; return new THREE.ShaderMaterial({ uniforms: { ...src, uMode: { value: mode } }, side: THREE.DoubleSide, defines: { ...(o.defines.USE_ALPHA ? { USE_ALPHA: o.defines.USE_ALPHA } : {}), ...(o.defines.USE_COVER ? { USE_COVER: 1 } : {}), ...(src.uT2 ? { LEAF: 1 } : {}) }, vertexShader: `attribute vec4 col4; varying vec2 vUv; varying vec3 vN; varying vec4 vC; void main(){ vUv=uv; vN=normal; vC=col4; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `uniform sampler2D uMap; uniform vec3 uTint,uCover; uniform float uCovK,uMode;
      #ifdef LEAF
        uniform vec3 uT2;
      #endif
      varying vec2 vUv; varying vec3 vN; varying vec4 vC; void main(){ vec4 t=texture2D(uMap,vUv);
      #ifdef USE_ALPHA
        if(t.a<.4) discard;
      #endif
      vec3 a=t.rgb*uTint;
      #ifdef LEAF
        a*=mix(vec3(1.),uT2/max(uTint,vec3(.02)),vC.a*.75);
      #endif
      vec3 n=normalize(vN);
      #ifdef USE_COVER
        a=mix(a,uCover*(.7+t.g*.8),smoothstep(uCovK,uCovK+.35,n.y*.75+vC.g*.6+(t.g-.35)*.5));
      #endif
      gl_FragColor=uMode<.5?vec4(pow(a*(.25+.75*vC.r),vec3(.4545)),1.):vec4(n*.5+.5,1.); }` }); };
    const old = r.getRenderTarget(); [A, N].forEach((rt, mode) => { r.setRenderTarget(rt); r.setClearColor(mode ? 0x8080ff : 0x000000, 0); r.clear(); names.forEach((t, i) => { sc.clear(); for (const m of t.lods[0]) sc.add(new THREE.Mesh(m.geometry, shot(m.material, mode))); const w = t.o.r * 1.12, h = w * 1.5 * 2; const hh = Math.max(t.o.h * 1.04, h); const ww = hh / 1.5 / 2; cam.left = -ww; cam.right = ww; cam.bottom = -.3; cam.top = hh - .3; cam.position.set(0, 0, 50); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); t.bw = ww; t.bh = hh; t.cell = i; rt.viewport.set((i % W) * S, Math.floor(i / W) * S * 1.5, S, S * 1.5); rt.scissor.copy(rt.viewport); rt.scissorTest = true; r.setRenderTarget(rt); r.render(sc, cam); }); rt.viewport.set(0, 0, rt.width, rt.height); rt.scissorTest = false; }); r.setRenderTarget(old); r.setClearColor(0, 0);
    this.capRT = A; const cap = 1400, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); this.ba = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.bb = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.ba.setUsage(THREE.DynamicDrawUsage); this.bb.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.ba); g.setAttribute('iB', this.bb); g.instanceCount = 0; this.bg = g; this.bcap = cap;
    const mat = mk({ name: 'bill', keepN: true, trans: .45, rough: .9, double: true, uniforms: { uBA: { value: A.texture }, uBN: { value: N.texture }, uGrid: { value: new THREE.Vector2(1 / W, 1 / Hn) } }, vpars: `attribute vec4 iA,iB; uniform vec2 uGrid; varying vec3 vR;`, vworld: `{ vec3 c=iA.xyz; vec2 d=normalize(cameraPosition.xz-c.xz); vec3 rt=vec3(d.y,0.,-d.x); vR=rt; float fl=iB.w; wp=vec4(c+rt*position.x*iB.x*fl+vec3(0.,position.y*iB.y-.3*iA.w,0.),1.); vec2 cell=vec2(mod(iB.z,8.),floor(iB.z/8.)); vUv=(cell+vec2(.01,.004)+uv*vec2(.98,.992))*uGrid; vN=vec3(d.x,0.,d.y); }`, fpars: `uniform sampler2D uBA,uBN; varying vec3 vR;`, frag: `vec4 bt=texture2D(uBA,vUv); float al=bt.a*1.35; if(al<.5) discard; alb=pow(bt.rgb/max(bt.a,.2),vec3(2.2)); vec3 bn=texture2D(uBN,vUv).rgb*2.-1.; vec3 fw=normalize(vN); n=normalize(vR*bn.x+vec3(0.,1.,0.)*bn.y+fw*max(bn.z,-.2)+fw*.15); ao=1.;` });
    this.bm = new THREE.Mesh(g, mat); this.bm.frustumCulled = false; this.bm.layers.enable(3); this.g.scene.add(this.bm);
  }
  shadowFar(c) { // static cascade: everything within reach of the light frustum
    if (this.off) return; for (const k in this.types) { const T = this.types[k]; if (!T.far.length) continue; let n = 0; const cap = 420; for (const it of T.items) { if (n >= cap) break; if (T.o.rock && it.s < 1.2) continue; if (Math.hypot(it.x - c.x, it.z - c.z) > 330) continue; for (const m of T.far) m.instanceMatrix.array.set(it.m, n * 16); n++; } fill(T.far, n); }
  }
  update(cam) {
    const p = cam.position, F = this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), S = this.sph, q = this.g.q.far, foc = this.g.focus, sd = U.uSunDir.value; let bn = 0; const A = this.ba.array, B = this.bb.array; const refl = this.reflect;
    for (const k in this.types) {
      const T = this.types[k], o = T.o, d0 = o.d[0] * q, d1 = o.d[1] * q; let a = 0, b = 0, s = 0, rf = 0; const c0 = o.cap[0], c1 = o.cap[1], L0 = T.lods[0], L1 = T.lods[1];
      if (this.hide) { fill(L0, 0); fill(L1, 0); fill(T.near, 0); if (T.refl) fill(T.refl, 0); continue; }
      for (const it of T.items) {
        const dx = it.x - p.x, dz = it.z - p.z, d2 = dx * dx + dz * dz; const lim = o.bill ? 1e9 : o.cullK ? (o.cullK * q * (.4 + it.s)) ** 2 : d1 * d1; if (d2 > lim) continue; const d = Math.sqrt(d2);
        if (d < 85 && s < 60) { const fx = it.x - foc.x, fz = it.z - foc.z, al = fx * sd.x + fz * sd.z, hl = Math.hypot(sd.x, sd.z), t = al / hl, px = Math.abs(fx * sd.z / hl - fz * sd.x / hl); if (px < 24 + it.r && t > -24 - it.r && t < 26 + it.r + it.h * 2.7 && (o.bill || o.rock || d < 16)) { for (const m of T.near) m.instanceMatrix.array.set(it.m, s * 16); s++; } }
        S.center.set(it.x, it.y + it.h * .5, it.z); S.radius = Math.max(it.h * .6, it.r); if (!F.intersectsSphere(S)) continue;
        if (d < d0 && a < c0) { for (const m of L0) m.instanceMatrix.array.set(it.m, a * 16); a++; } else if ((d < d1 || !o.bill) && b < c1) { for (const m of L1) m.instanceMatrix.array.set(it.m, b * 16); b++; } else if (o.bill && bn < this.bcap) { const j = bn * 4; A[j] = it.x; A[j + 1] = it.y; A[j + 2] = it.z; A[j + 3] = it.s; B[j] = T.bw * it.s; B[j + 1] = T.bh * it.s; B[j + 2] = T.cell; B[j + 3] = (it.x * 7 | 0) & 1 ? 1 : -1; bn++; }
        if (refl && T.refl && d < d1 && rf < 200) { for (const m of T.refl) m.instanceMatrix.array.set(it.m, rf * 16); rf++; }
      }
      fill(L0, a); fill(L1, b); fill(T.near, s); if (T.refl) fill(T.refl, rf);
    }
    this.bg.instanceCount = this.hide ? 0 : bn; this.bm.visible = this.bg.instanceCount > 0; for (const a of [this.ba, this.bb]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(4, bn * 4)); a.needsUpdate = true; } this.bn = bn;
  }
}
/** reads the packed world masks back to the CPU */
export function readMask(splat, light) {
  const get = t => { const c = document.createElement('canvas'), n = 512; c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(t.image, 0, 0, n, n); return x.getImageData(0, 0, n, n).data; }; const a = get(splat), b = get(light), n = 512, o = { rock: 0, path: 0, snow: 0, sun: 0, ao: 0, grass: 0 };
  return { at(x, z) { const i = clamp(Math.round((x / 1600 + .5) * (n - 1)), 0, n - 1), j = clamp(Math.round((z / 1600 + .5) * (n - 1)), 0, n - 1), k = (j * n + i) * 4; o.rock = a[k] / 255; o.path = a[k + 1] / 255; o.snow = a[k + 2] / 255; o.sun = b[k] / 255; o.ao = b[k + 1] / 255; o.grass = b[k + 2] / 255; return o; } };
}
