// Builds a floating island for any map and theme: relief, painted ground, cliffs.
import * as T from '../vendor/three.js';
import * as S from '../gfx/shaders.js';
import { Geo } from '../gfx/geo.js';
import { COLS, ROWS, tx, tz } from '../sim/path.js';
import { rng, noise2, fbm, hex, css, mixc, shade, clamp, smooth, lerp, TAU, PI } from '../core/util.js';
import { decorate } from './decor.js';

const CELL = 0.125, X0 = -5.25, Z0 = -7.75, NX = 85, NZ = 125; // sampling grid
export const TEXW = (NX - 1) * CELL, TEXH = (NZ - 1) * CELL;

export function buildTerrain(eng, map, theme, opt = {}) {
  const R = rng(map.seed + 5), seed = map.seed;
  // ---- signed distance to the coast --------------------------------------
  const land = [], sea = [];
  for (let r = -3; r < ROWS + 3; r++) for (let c = -3; c < COLS + 3; c++) (map.land.has(c + ',' + r) ? land : sea).push([tx(c), tz(r)]);
  const box = (x, z, L) => { let m = 1e9; for (let i = 0; i < L.length; i++) { const dx = Math.max(Math.abs(x - L[i][0]) - 0.5, 0), dz = Math.max(Math.abs(z - L[i][1]) - 0.5, 0), d = dx * dx + dz * dz; if (d < m) m = d; } return Math.sqrt(m); };
  let F = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL, o = box(x, z, land); F[j * NX + i] = o > 0 ? o : -box(x, z, sea); }
  for (let k = 0; k < 7; k++) { const G = new Float32Array(F); for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const q = j * NX + i; G[q] = (F[q] * 2 + F[q - 1] + F[q + 1] + F[q - NX] + F[q + NX]) / 6; } F = G; }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL; F[j * NX + i] -= 0.36 + (fbm(x * 1.1 + 40, z * 1.1 + 40, seed, 3) - 0.5) * 0.42; }
  const sdf = (x, z) => { const fx = clamp((x - X0) / CELL, 0, NX - 1.001), fz = clamp((z - Z0) / CELL, 0, NZ - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, q = j * NX + i; return lerp(lerp(F[q], F[q + 1], u), lerp(F[q + NX], F[q + NX + 1], u), v); };
  const grad = (x, z) => { const e = 0.09, a = sdf(x + e, z) - sdf(x - e, z), b = sdf(x, z + e) - sdf(x, z - e), l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
  const roadD = (x, z) => { let m = 1e9; for (const p of map.paths) m = Math.min(m, p.distTo(x, z)); return m; };

  // ---- top surface ---------------------------------------------------------
  const idx = new Int32Array(NX * NZ).fill(-1), P = [], H = [], isIn = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ && F[j * NX + i] < 0;
  const RD = new Float32Array(NX * NZ).fill(9);
  const relief = (x, z, rd) => (fbm(x * 0.9, z * 0.9, seed + 3, 3) - 0.5) * 0.09 - 0.095 * (1 - smooth(0.3, 0.52, rd)) + 0.02 * smooth(0.44, 0.52, rd) * (1 - smooth(0.52, 0.72, rd));
  const addV = (i, j) => {
    const q = j * NX + i; if (idx[q] >= 0) return idx[q];
    let x = X0 + i * CELL, z = Z0 + j * CELL, edge = 0;
    if (F[q] > 0) { edge = 1; for (let k = 0; k < 3; k++) { const [a, b] = grad(x, z), s = sdf(x, z); x -= a * s; z -= b * s; } }
    const rd = roadD(x, z), s = edge ? 0 : F[q]; RD[q] = rd;
    P.push([x, z, relief(x, z, rd) - 0.09 * smooth(-0.3, 0, s), edge]); return (idx[q] = P.length - 1);
  };
  const tri = [];
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
    if (!(isIn(i, j) || isIn(i + 1, j) || isIn(i, j + 1) || isIn(i + 1, j + 1))) continue;
    const a = addV(i, j), b = addV(i + 1, j), c = addV(i + 1, j + 1), d = addV(i, j + 1);
    if ((i + j) & 1) tri.push(a, d, c, a, c, b); else tri.push(a, d, b, b, d, c);
  }
  // coastline: edges used by a single triangle
  const eMap = new Map(); for (let k = 0; k < tri.length; k += 3) for (let e = 0; e < 3; e++) { const a = tri[k + e], b = tri[k + ((e + 1) % 3)], rk = b * 65536 + a; if (eMap.has(rk)) eMap.delete(rk); else eMap.set(a * 65536 + b, [a, b]); }
  const next = new Map(); for (const [a, b] of eMap.values()) next.set(a, b);
  const loops = []; while (next.size) { const s = next.keys().next().value, L = []; let v = s; while (next.has(v)) { const n = next.get(v); next.delete(v); L.push(v); v = n; } if (L.length > 24) loops.push(L); }
  const n = P.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  P.forEach((p, i) => { pos[i * 3] = p[0]; pos[i * 3 + 1] = p[2]; pos[i * 3 + 2] = p[1]; uv[i * 2] = (p[0] - X0) / TEXW; uv[i * 2 + 1] = 1 - (p[1] - Z0) / TEXH; });
  for (let k = 0; k < tri.length; k += 3) { const [a, b, c] = [tri[k] * 3, tri[k + 1] * 3, tri[k + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const v of [a, b, c]) { nor[v] += nx; nor[v + 1] += ny; nor[v + 2] += nz; } }
  for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
  const height = (x, z) => relief(x, z, roadD(x, z));

  // ---- cliffs --------------------------------------------------------------
  const g = new Geo(0.8); g.asStatic = true; cliffs(g, loops, P, theme, R, seed);
  const base = eng.addStatic(g.build(), { shadow: false });

  // ---- decorations ---------------------------------------------------------
  const d = new Geo(0.72); d.asStatic = true; const spots = decorate(d, map, theme, { R: rng(map.seed + 77), height, sdf, roadD }); const dm = d.build(); const deco = dm.tris ? eng.addStatic(dm, {}) : null;

  // ---- paint ---------------------------------------------------------------
  const ppu = opt.ppu || 112, [cv, gl] = paint(map, theme, { ppu, sdf, roadD, spots, loops: loops.map((L) => L.map((v) => P[v])) });
  const mk = (c, mip) => { const t = new T.CanvasTexture(c); t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = mip; t.anisotropy = mip ? 4 : 1; return t; };
  const map1 = mk(cv, true), map2 = mk(gl, false);
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(new T.BufferAttribute(new Uint32Array(tri), 1));
  const mat = new T.ShaderMaterial({ vertexShader: S.groundVS, fragmentShader: S.groundFS, uniforms: { ...eng.U, uMap: { value: map1 }, uGlowMap: { value: map2 }, uFlow: { value: theme.flow ? 1 : 0 }, uFlowCol: { value: new T.Vector3(...hex(theme.flow || '#000000')) } } });
  const mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 1.2; eng.scene.add(mesh);
  return {
    map, theme, height, sdf, mesh, tris: tri.length / 3 + dm.tris + g.I.length / 3, spots,
    dispose() { base.dispose(); deco?.dispose(); eng.scene.remove(mesh); geo.dispose(); mat.dispose(); map1.dispose(); map2.dispose(); },
  };
}

// layered rock below the grass, tapering to a point
function cliffs(g, loops, P, th, R, seed) {
  const quad = (A, B, ca, cb, o = {}) => { // strip between two rings, flat shaded
    const n = A.length, { glow = 0, ol = 0, flat = true } = o;
    const Pn = [], Nn = [], Cn = [], I = [];
    const push = (p, nn, c) => { Pn.push(p); Nn.push(nn); Cn.push(c); return Pn.length - 1; };
    const nrm = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
    for (let i = 0; i < n; i++) { const k = (i + 1) % n, a = A[i], b = A[k], c = B[k], d = B[i], tone = flat ? 0.94 + noise2(i * 0.9, ca[0] * 40 + 3, seed) * 0.14 : 1, m = (c0) => c0.map((v) => Math.min(1, v * tone));
      // rings run clockwise seen from above, so a,b,c faces outwards
      if (flat) { const n1 = nrm(a, d, c), n2 = nrm(a, c, b); I.push(push(a, n1, m(ca)), push(d, n1, m(cb)), push(c, n1, m(cb)), push(a, n2, m(ca)), push(c, n2, m(cb)), push(b, n2, m(ca))); }
      else { const n1 = nrm(a, d, c); I.push(push(a, n1, ca), push(d, n1, cb), push(c, n1, cb), push(a, n1, ca), push(c, n1, cb), push(b, n1, ca)); } }
    const s0 = g.P.length / 3, sm = new Map(), key = (p) => `${Math.round(p[0] * 500)},${Math.round(p[1] * 500)},${Math.round(p[2] * 500)}`;
    Pn.forEach((p, i) => { const k = key(p), e = sm.get(k) || [0, 0, 0]; e[0] += Nn[i][0]; e[1] += Nn[i][1]; e[2] += Nn[i][2]; sm.set(k, e); });
    Pn.forEach((p, i) => { const e = sm.get(key(p)), l = Math.hypot(...e) || 1, sN = [e[0] / l, e[1] / l, e[2] / l], N = flat ? Nn[i] : sN; g.P.push(...p); g.N.push(...N); g.S.push(...sN); g.C.push(...Cn[i]); g.M.push(glow, 0.12, ol, 0); });
    for (const k of I) g.I.push(s0 + k);
  };
  for (const L of loops) {
    // resample the coast into fairly even steps
    const pts = L.map((v) => P[v]), acc = [0]; for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; acc.push(acc[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const len = acc[acc.length - 1], ring = (N) => { const o = []; let j = 0; for (let i = 0; i < N; i++) { const d = (i / N) * len; while (acc[j + 1] < d) j++; const a = pts[j], b = pts[(j + 1) % pts.length], t = (d - acc[j]) / (acc[j + 1] - acc[j] || 1); o.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]); } return o; };
    const norm = (o) => o.map((_, i) => { const a = o[(i + o.length - 1) % o.length], b = o[(i + 1) % o.length], x = b[1] - a[1], z = -(b[0] - a[0]), l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
    let cx = 0, cz = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length;
    const N1 = Math.round(len / 0.16), r1 = ring(N1), n1 = norm(r1), sg = (() => { let a = 0; for (let i = 0; i < N1; i++) { const p = r1[i], q = r1[(i + 1) % N1]; a += p[0] * q[1] - q[0] * p[1]; } return a > 0 ? 1 : -1; })();
    const lip = (out, y, jag = 0) => r1.map((p, i) => [p[0] + n1[i][0] * out * sg, p[2] + y - jag * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.13 + Math.sin(i * 0.37) * 2))), p[1] + n1[i][1] * out * sg]);
    const c = { lip: hex(th.lip), lipD: shade(th.lip, -0.2), d1: hex(th.dirt), d2: hex(th.dirt2), r1: hex(th.rock), r2: hex(th.rock2) };
    const fl = (a, b, ...r) => (sg > 0 ? quad(b, a, r[1], r[0], r[2]) : quad(a, b, r[0], r[1], r[2]));
    fl(lip(0, 0), lip(0.055, -0.055), c.lip, c.lip, { ol: 1, flat: false }); fl(lip(0.055, -0.055), lip(0.03, -0.15, 0.13), c.lip, c.lipD, { ol: 1, flat: false });
    const N2 = Math.round(len / 0.42), r2 = ring(N2), n2 = norm(r2), deep = (out, y, sc, rough, ry) => r2.map((p, i) => { const k = noise2(i * 0.83, y * 3.1, seed + 9) - 0.5, q = noise2(i * 0.47 + 7, y * 2.3, seed + 4) - 0.5, x = p[0] + n2[i][0] * (out + k * rough) * sg, z = p[1] + n2[i][1] * (out + k * rough) * sg; return [cx + (x - cx) * sc, y + q * ry, cz + (z - cz) * sc]; });
    const A = deep(-0.04, -0.06, 1, 0, 0), B = deep(-0.1, -0.62, 1, 0.22, 0.12), C = deep(-0.16, -1.15, 0.95, 0.4, 0.3), D = deep(-0.25, -2.1, 0.8, 0.6, 0.7), E = deep(-0.2, -3.4, 0.52, 0.8, 1.0), G = deep(0, -4.7, 0.24, 0.5, 1.2), H = deep(0, -6.2, 0.04, 0.1, 0.4);
    fl(A, B, c.d1, c.d2); fl(B, C, shade(c.d2, -0.08), c.r1, { ol: 0.7 }); fl(C, D, c.r1, mixc(c.r1, c.r2, 0.5)); fl(D, E, mixc(c.r1, c.r2, 0.55), c.r2); fl(E, G, c.r2, shade(c.r2, -0.15)); fl(G, H, shade(c.r2, -0.15), shade(c.r2, -0.3));
    // boulders and theme trimmings stuck to the side
    for (let i = 0; i < N2; i++) {
      const p = r2[i], nn = n2[i], x = p[0] + nn[0] * sg * -0.05, z = p[1] + nn[1] * sg * -0.05, a = Math.atan2(nn[0] * sg, nn[1] * sg);
      if (R() < 0.5) g.rock([R.range(0.14, 0.34), R.range(0.12, 0.3), R.range(0.12, 0.26)], [x, -R.range(0.45, 1.25), z], { c: R() < 0.5 ? th.rock : th.dirt2, c2: th.rock2, seed: i + 3, ol: 0.8 });
      if (th.id === 1 && R() < 0.75) { const h = R.range(0.2, 0.62), w = R.range(0.07, 0.13); g.limb([x + nn[0] * sg * 0.09, -0.08, z + nn[1] * sg * 0.09], [x + nn[0] * sg * 0.08, -h, z + nn[1] * sg * 0.08], w, { c: '#fff1fa', c2: '#ffc6e2', gloss: 0.9 }); }
      if (th.id === 2 && R() < 0.7) g.cone(R.range(0.05, 0.1), R.range(0.3, 0.75), [x + nn[0] * sg * 0.07, -0.12, z + nn[1] * sg * 0.07], { r: [PI, 0, 0], c: '#9fd6ff', c2: '#eefaff', gloss: 1, seg: 6, glow: 0.12 });
      if (th.id === 3 && R() < 0.3) g.tube([[x, -0.2, z], [x + nn[0] * sg * 0.14, -0.6, z + nn[1] * sg * 0.14], [x + nn[0] * sg * 0.05, -1.1, z + nn[1] * sg * 0.05]], [0.045, 0.035, 0.012], { c: '#4a3a52' });
      if (th.id === 3 && R() < 0.22) g.gem(0.09, 0.4, [x + nn[0] * sg * 0.06, -0.75, z + nn[1] * sg * 0.06], { r: [0.9 * Math.cos(a), 0, -0.9 * Math.sin(a)], c: '#b98aff', c2: '#6a4ae0', glow: 0.6, gloss: 1 });
      if (th.id === 4 && R() < 0.42) { const h = R.range(0.5, 1.5); g.limb([x + nn[0] * sg * 0.03, -0.1, z + nn[1] * sg * 0.03], [x + nn[0] * sg * 0.02, -h, z + nn[1] * sg * 0.02], [R.range(0.05, 0.1), 0.03], { c: '#ffd24a', c2: '#ff5a12', glow: 0.95, ol: 0.3 }); }
      if (th.id === 5 && R() < 0.6) { const h = R.range(0.4, 1.6), cc = R.pick(['#39e6ff', '#ff3ea5', '#ffe14a']); g.box([0.03, h, 0.03], [x + nn[0] * sg * 0.1, -0.2 - h / 2, z + nn[1] * sg * 0.1], { c: cc, glow: 0.9, ol: 0, b: 0 }).ball(0.045, [x + nn[0] * sg * 0.1, -0.2 - h, z + nn[1] * sg * 0.1], { c: cc, glow: 0.95, ol: 0 }); }
      if (th.id === 0 && R() < 0.3) g.tube([[x + nn[0] * sg * 0.08, -0.1, z + nn[1] * sg * 0.08], [x + nn[0] * sg * 0.12, -0.4, z + nn[1] * sg * 0.12], [x + nn[0] * sg * 0.06, -R.range(0.6, 1.1), z + nn[1] * sg * 0.06]], [0.03, 0.028, 0.012], { c: '#5fb53f', c2: '#3f8a35' });
    }
  }
}

// ---- the painter -----------------------------------------------------------
function paint(map, th, { ppu, sdf, roadD, spots, loops }) {
  const W = Math.round(TEXW * ppu), H = Math.round(TEXH * ppu), cv = document.createElement('canvas'), gl = document.createElement('canvas'); cv.width = W; cv.height = H; gl.width = W >> 1; gl.height = H >> 1;
  const c = cv.getContext('2d'), G = gl.getContext('2d'), R = rng(map.seed + 31); G.fillStyle = '#000'; G.fillRect(0, 0, gl.width, gl.height);
  const X = (x) => (x - X0) * ppu, Z = (z) => (z - Z0) * ppu; c.lineCap = c.lineJoin = G.lineCap = G.lineJoin = 'round'; G.scale(0.5, 0.5);
  c.fillStyle = th.g2; c.fillRect(0, 0, W, H);
  const blob = (x, y, r, col, a, sq = 1) => { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r, r * sq, 0, 0, TAU); c.fill(); };
  const inside = (m = 0.1) => { for (let k = 0; k < 40; k++) { const x = R.range(X0 + 0.6, -X0 - 0.6), z = R.range(Z0 + 0.6, -Z0 - 0.6); if (sdf(x, z) < -m) return [x, z]; } return [0, 0]; };
  for (let i = 0; i < 150; i++) { const [x, z] = inside(-0.4); blob(X(x), Z(z), R.range(0.3, 1.1) * ppu, R() < 0.5 ? th.g1 : th.g3, 0.12, R.range(0.6, 1)); }
  // building tiles, a soft checkerboard
  for (const k of map.land) {
    const [q, r] = k.split(',').map(Number); if (map.road.has(k)) continue;
    const x = X(tx(q) - 0.46), y = Z(tz(r) - 0.46), s = 0.92 * ppu; c.globalAlpha = map.block.has(k) ? 0.16 : 0.42; c.fillStyle = (q + r) & 1 ? th.g1 : th.g3; rr(c, x, y, s, s, 0.16 * ppu); c.fill();
    if (!map.block.has(k)) { c.globalAlpha = 0.28; c.strokeStyle = shade2(th.g2, -0.22); c.lineWidth = ppu * 0.018; rr(c, x, y, s, s, 0.16 * ppu); c.stroke(); }
  }
  // coast: darker rim and a light lip
  for (const L of loops) for (const [w, col, a] of [[0.5, shade2(th.g2, -0.2), 0.25], [0.2, th.lip, 0.9]]) { c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w * ppu; c.beginPath(); L.forEach((p, i) => (i ? c.lineTo(X(p[0]), Z(p[1])) : c.moveTo(X(p[0]), Z(p[1])))); c.closePath(); c.stroke(); }
  // contact shadows under scenery
  for (const s of spots) { c.globalAlpha = 0.2; c.fillStyle = th.ink; for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(X(s[0]) + 3, Z(s[1]) + 4, s[2] * ppu * (0.72 + k * 0.2), s[2] * ppu * (0.62 + k * 0.18), 0, 0, TAU); c.fill(); } }
  // ---- road
  const trace = (k) => { k.beginPath(); for (const p of map.paths) { const a = p.pts, s = a[0], e = a[a.length - 1], n = a[1]; const l = Math.hypot(s[0] - n[0], s[1] - n[1]) || 1; k.moveTo(X(s[0]) + ((s[0] - n[0]) / l) * 0.12 * ppu, Z(s[1]) + ((s[1] - n[1]) / l) * 0.12 * ppu); for (const q of a) k.lineTo(X(q[0]), Z(q[1])); } };
  const line = (w, col, a = 1, k = c) => { k.globalAlpha = a; k.strokeStyle = col; k.lineWidth = w * ppu; trace(k); k.stroke(); };
  line(1.16, th.ink, 0.1); line(1.04, th.ink, 0.12); line(0.94, th.edge); line(0.84, th.road2); line(0.74, th.road);
  // pattern layer, masked by the road shape
  const pv = document.createElement('canvas'); pv.width = W; pv.height = H; const p = pv.getContext('2d'); p.lineCap = p.lineJoin = 'round';
  roadPattern(p, G, map, th, R, { X, Z, W, H, ppu, trace }); p.globalAlpha = 1; p.globalCompositeOperation = 'destination-in'; p.strokeStyle = '#000'; p.lineWidth = 0.8 * ppu; trace(p); p.stroke(); c.globalAlpha = 1; c.drawImage(pv, 0, 0);
  groundDetail(c, G, map, th, R, { X, Z, ppu, sdf, roadD, inside, line, trace });
  c.globalAlpha = 1; return [cv, gl];
}
const shade2 = (c, k) => css(shade(c, k));
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

function along(map, step, fn) { const o = [0, 0, 0, 0]; map.paths.forEach((p, i) => { for (let d = step * 0.5; d < p.len; d += step) { p.at(d, o); if (i && map.paths[0].distTo(o[0], o[1]) < 0.05) continue; fn(o[0], o[1], o[2], o[3], d, p); } }); }

function roadPattern(p, G, map, th, R, { X, Z, W, H, ppu, trace }) {
  if (th.id === 0) {
    along(map, 0.09, (x, z, dx, dz) => { for (const s of [-0.17, 0.17]) { p.globalAlpha = 0.16; p.fillStyle = th.edge; p.beginPath(); p.arc(X(x - dz * s) + R.range(-3, 3), Z(z + dx * s) + R.range(-3, 3), ppu * R.range(0.04, 0.075), 0, TAU); p.fill(); } if (R() < 0.35) { const s = R.range(-0.36, 0.36); p.globalAlpha = 0.55; p.fillStyle = R() < 0.5 ? '#f8dcae' : '#c99a60'; p.beginPath(); p.ellipse(X(x - dz * s), Z(z + dx * s), ppu * R.range(0.015, 0.045), ppu * R.range(0.012, 0.03), R() * 3, 0, TAU); p.fill(); } });
  } else if (th.id === 1) { // waffle
    p.globalAlpha = 0.75; p.strokeStyle = '#c98a42'; p.lineWidth = ppu * 0.035; const s = ppu * 0.26; p.beginPath(); for (let k = -H; k < W + H; k += s) { p.moveTo(k, 0); p.lineTo(k + H, H); p.moveTo(k, 0); p.lineTo(k - H, H); } p.stroke();
    p.globalAlpha = 0.5; p.strokeStyle = '#ffe2ae'; p.lineWidth = ppu * 0.015; p.beginPath(); for (let k = -H; k < W + H; k += s) { p.moveTo(k + 4, 0); p.lineTo(k + H + 4, H); p.moveTo(k + 4, 0); p.lineTo(k - H + 4, H); } p.stroke();
  } else if (th.id === 2) { // ice
    for (let i = 0; i < 260; i++) { const x = R.range(0, W), y = R.range(0, H); p.globalAlpha = 0.2; p.fillStyle = '#ffffff'; p.beginPath(); p.ellipse(x, y, ppu * R.range(0.05, 0.3), ppu * R.range(0.02, 0.07), -0.6, 0, TAU); p.fill(); }
    for (let i = 0; i < 170; i++) { let x = R.range(0, W), y = R.range(0, H), a = R() * TAU; p.globalAlpha = 0.6; p.strokeStyle = '#e6f6ff'; p.lineWidth = R.range(1, 2.6); p.beginPath(); p.moveTo(x, y); for (let k = 0; k < 5; k++) { a += R.range(-0.9, 0.9); x += Math.cos(a) * ppu * 0.12; y += Math.sin(a) * ppu * 0.12; p.lineTo(x, y); } p.stroke(); }
  } else if (th.id === 3) { // cobbles
    p.globalAlpha = 1; p.fillStyle = '#6a5d86'; p.fillRect(0, 0, W, H); const s = ppu * 0.21; for (let y = 0, j = 0; y < H + s; y += s * 0.82, j++) for (let x = (j % 2) * s * 0.5; x < W + s; x += s) { const v = R(); p.fillStyle = v < 0.33 ? '#a99cc0' : v < 0.66 ? '#9a8cb4' : '#b7abca'; const w = s * R.range(0.78, 0.94), h = s * R.range(0.62, 0.76); rr(p, x + R.range(-2, 2), y + R.range(-2, 2), w, h, s * 0.26); p.globalAlpha = 1; p.fill(); p.globalAlpha = 0.35; p.fillStyle = '#ffffff'; p.fillRect(x + w * 0.2, y + h * 0.14, w * 0.5, 2); }
  } else if (th.id === 4) { // basalt plates with lava between them
    const cells = []; along(map, 0.3, (x, z, dx, dz) => { for (const s of [-0.24, 0.02, 0.27]) cells.push([X(x - dz * (s + R.range(-0.06, 0.06))), Z(z + dx * (s + R.range(-0.06, 0.06)))]); });
    p.globalAlpha = 1; p.fillStyle = '#ff7a1e'; p.fillRect(0, 0, W, H); G.save(); G.globalAlpha = 1; G.strokeStyle = '#ffffff'; G.lineWidth = 0.74 * ppu; trace(G); G.stroke();
    for (const [x, y] of cells) { const n = 7, a0 = R() * TAU, pts = []; for (let k = 0; k < n; k++) { const a = a0 + (k / n) * TAU, q = ppu * R.range(0.135, 0.175); pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } for (const [k, col] of [[p, R() < 0.5 ? '#5a4656' : '#4d3b4b'], [G, '#000']]) { k.fillStyle = col; k.beginPath(); pts.forEach((q, i) => (i ? k.lineTo(q[0], q[1]) : k.moveTo(q[0], q[1]))); k.closePath(); k.fill(); k.strokeStyle = col; k.lineWidth = ppu * 0.03; k.stroke(); } p.globalAlpha = 0.25; p.strokeStyle = '#a08898'; p.lineWidth = 2; p.beginPath(); p.moveTo(pts[3][0], pts[3][1]); p.lineTo(pts[4][0], pts[4][1]); p.lineTo(pts[5][0], pts[5][1]); p.stroke(); p.globalAlpha = 1; }
    G.restore();
  } else { // data stream
    p.globalAlpha = 0.5; p.strokeStyle = '#3a2f8a'; p.lineWidth = 2; p.beginPath(); for (let y = 0; y < H; y += ppu * 0.125) { p.moveTo(0, y); p.lineTo(W, y); } for (let x = 0; x < W; x += ppu * 0.125) { p.moveTo(x, 0); p.lineTo(x, H); } p.stroke();
    along(map, 1.0, (x, z, dx, dz) => { for (const [k, col, a] of [[p, '#39e6ff', 0.9], [G, '#ffffff', 0.75]]) { k.globalAlpha = a; k.strokeStyle = col; k.lineWidth = ppu * 0.05; k.beginPath(); k.moveTo(X(x - dx * 0.09 - dz * 0.15), Z(z - dz * 0.09 + dx * 0.15)); k.lineTo(X(x + dx * 0.07), Z(z + dz * 0.07)); k.lineTo(X(x - dx * 0.09 + dz * 0.15), Z(z - dz * 0.09 - dx * 0.15)); k.stroke(); } });
  }
}

function groundDetail(c, G, map, th, R, { X, Z, ppu, sdf, roadD, inside, line, trace }) {
  const free = (m, n, fn) => { for (let i = 0; i < n; i++) { const [x, z] = inside(0.16); if (roadD(x, z) > m) fn(X(x), Z(z), x, z); } };
  const tuft = (x, y, s, col) => { c.strokeStyle = col; c.lineWidth = ppu * 0.022; c.beginPath(); for (const a of [-0.55, -0.12, 0.35]) { c.moveTo(x + a * s * 0.4, y); c.quadraticCurveTo(x + a * s * 0.6, y - s * 0.6, x + a * s * 1.3, y - s); } c.stroke(); };
  if (th.id === 0 || th.id === 3) {
    const d = th.id === 0; c.globalAlpha = 0.6; free(0.5, 260, (x, y) => tuft(x, y, ppu * R.range(0.06, 0.12), R() < 0.5 ? shade2(th.g2, -0.2) : shade2(th.g3, 0.16)));
    // grass creeping over the kerb
    c.globalAlpha = 0.95; along(map, 0.1, (x, z, dx, dz) => { for (const s of [-1, 1]) if (R() < 0.62) { const q = R.range(0.43, 0.5) * s, px = X(x - dz * q), py = Z(z + dx * q); c.fillStyle = R() < 0.5 ? th.g1 : th.g2; c.beginPath(); c.ellipse(px, py, ppu * R.range(0.05, 0.1), ppu * R.range(0.03, 0.06), R() * 3, 0, TAU); c.fill(); } });
    if (d) free(0.6, 150, (x, y) => { const col = R.pick(['#ffffff', '#ffe14a', '#ff9ad0', '#b9a0ff', '#ffffff']), s = ppu * R.range(0.022, 0.036); c.globalAlpha = 1; c.fillStyle = col; for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; c.beginPath(); c.arc(x + Math.cos(a) * s, y + Math.sin(a) * s, s * 0.72, 0, TAU); c.fill(); } c.fillStyle = '#ffb02e'; c.beginPath(); c.arc(x, y, s * 0.6, 0, TAU); c.fill(); });
    else { free(0.55, 60, (x, y) => { c.globalAlpha = 0.5; c.fillStyle = '#4f6e4c'; c.beginPath(); c.ellipse(x, y, ppu * R.range(0.08, 0.2), ppu * R.range(0.04, 0.09), R() * 3, 0, TAU); c.fill(); }); free(0.6, 34, (x, y) => { c.globalAlpha = 0.9; const g = R() < 0.5 ? '#9affc0' : '#c9a0ff'; c.fillStyle = g; c.beginPath(); c.arc(x, y, ppu * 0.024, 0, TAU); c.fill(); G.globalAlpha = 0.9; G.fillStyle = '#fff'; G.beginPath(); G.arc(x, y, ppu * 0.03, 0, TAU); G.fill(); }); }
  } else if (th.id === 1) {
    const cols = ['#ff5a7a', '#5ad8ff', '#ffe14a', '#8affa0', '#b48aff', '#ffffff']; free(0.52, 520, (x, y) => { c.globalAlpha = 0.95; c.strokeStyle = R.pick(cols); c.lineWidth = ppu * 0.03; const a = R() * TAU, l = ppu * 0.035; c.beginPath(); c.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); });
    along(map, 0.17, (x, z, dx, dz) => { for (const s of [-1, 1]) { c.globalAlpha = 1; c.fillStyle = '#fff4fb'; c.beginPath(); c.arc(X(x - dz * 0.485 * s), Z(z + dx * 0.485 * s), ppu * R.range(0.05, 0.075), 0, TAU); c.fill(); } });
  } else if (th.id === 2) {
    free(0.5, 120, (x, y) => { c.globalAlpha = 0.55; c.fillStyle = R() < 0.6 ? '#ffffff' : '#c4ddf7'; c.beginPath(); c.ellipse(x, y, ppu * R.range(0.06, 0.24), ppu * R.range(0.03, 0.08), R.range(-0.4, 0.4), 0, TAU); c.fill(); });
    along(map, 0.11, (x, z, dx, dz) => { for (const s of [-1, 1]) if (R() < 0.8) { const q = R.range(0.42, 0.52) * s; c.globalAlpha = 0.95; c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(X(x - dz * q), Z(z + dx * q), ppu * R.range(0.05, 0.12), ppu * R.range(0.04, 0.07), R() * 3, 0, TAU); c.fill(); } });
    free(0.6, 60, (x, y) => { c.globalAlpha = 0.9; c.strokeStyle = '#9fcbf2'; c.lineWidth = ppu * 0.012; const s = ppu * R.range(0.03, 0.06); c.beginPath(); for (let k = 0; k < 3; k++) { const a = (k / 3) * PI; c.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s); c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); } c.stroke(); });
  } else if (th.id === 4) {
    free(0.5, 90, (x, y) => { c.globalAlpha = 0.35; c.fillStyle = R() < 0.5 ? '#6a4c5a' : '#b4939c'; c.beginPath(); c.ellipse(x, y, ppu * R.range(0.05, 0.2), ppu * R.range(0.03, 0.09), R() * 3, 0, TAU); c.fill(); });
    for (let i = 0; i < 46; i++) { let [x, z] = inside(0.3), a = R() * TAU; if (roadD(x, z) < 0.7) continue; const L = [[X(x), Z(z)]]; for (let k = 0; k < 6; k++) { a += R.range(-0.9, 0.9); x += Math.cos(a) * 0.11; z += Math.sin(a) * 0.11; if (roadD(x, z) < 0.56 || sdf(x, z) > -0.1) break; L.push([X(x), Z(z)]); } if (L.length < 3) continue; for (const [k, col, w, al] of [[c, '#3a2430', 0.075, 0.8], [c, '#ff8a2e', 0.034, 1], [G, '#ffffff', 0.04, 1]]) { k.globalAlpha = al; k.strokeStyle = col; k.lineWidth = ppu * w; k.beginPath(); L.forEach((q, j) => (j ? k.lineTo(q[0], q[1]) : k.moveTo(q[0], q[1]))); k.stroke(); } }
  } else {
    // circuit board
    const cols = ['#39e6ff', '#ff3ea5', '#ffe14a', '#39ff8a']; for (let i = 0; i < 80; i++) { let [x, z] = inside(0.25); x = Math.round(x * 4) / 4; z = Math.round(z * 4) / 4; if (roadD(x, z) < 0.6) continue; let d = R.int(0, 3); const L = [[X(x), Z(z)]]; for (let k = 0; k < 4; k++) { const s = R.int(1, 3) * 0.25, nx = x + [1, 0, -1, 0][d] * s, nz = z + [0, 1, 0, -1][d] * s; if (roadD(nx, nz) < 0.58 || sdf(nx, nz) > -0.15) break; x = nx; z = nz; L.push([X(x), Z(z)]); d = (d + R.pick([1, 3])) % 4; } if (L.length < 2) continue; const col = R.pick(cols); for (const [k, cc, w, a] of [[c, col, 0.022, 0.75], [G, '#ffffff', 0.026, 0.42]]) { k.globalAlpha = a; k.strokeStyle = k.fillStyle = cc; k.lineWidth = ppu * w; k.beginPath(); L.forEach((q, j) => (j ? k.lineTo(q[0], q[1]) : k.moveTo(q[0], q[1]))); k.stroke(); for (const q of [L[0], L[L.length - 1]]) { k.beginPath(); k.arc(q[0], q[1], ppu * 0.04, 0, TAU); k.fill(); } } }
    // neon kerbs: a wide bright line with the road painted back over it
    const off = document.createElement('canvas'); off.width = c.canvas.width; off.height = c.canvas.height; const o = off.getContext('2d'); o.lineCap = o.lineJoin = 'round'; o.strokeStyle = '#39e6ff'; o.lineWidth = 0.93 * ppu; trace(o); o.stroke(); o.globalCompositeOperation = 'destination-out'; o.lineWidth = 0.85 * ppu; trace(o); o.stroke(); c.globalAlpha = 1; c.drawImage(off, 0, 0); G.globalAlpha = 1; o.globalCompositeOperation = 'source-in'; o.fillStyle = '#fff'; o.fillRect(0, 0, off.width, off.height); G.drawImage(off, 0, 0);
  }
}
