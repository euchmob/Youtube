// Animated, instanced characters. Bones of every copy sit in a small table; one draw call shows the whole crowd.
import * as T from '../vendor/three.js';
import * as S from './shaders.js';
import { geometry } from './model.js';
import { table } from './table.js';
import { limbs } from './limbs.js';

export const HEAD = 6; // table cells of effect data in front of the bones
export class Pose {
  constructor(n) { this.n = n; this.d = new Float32Array(n * 9); this.on = new Uint8Array(n); this.ik = new Float32Array(24); this.lim = this.four = 0; this.reset(); }
  reset() { const { d, n } = this; d.fill(0); this.on.fill(0); this.ik.fill(0); this.lim = this.four = 0; for (let i = 0; i < n; i++) { const o = i * 9; d[o + 6] = d[o + 7] = d[o + 8] = 1; } return this; }
  rot(i, x, y = 0, z = 0) { if (i === undefined) return this; const o = i * 9, d = this.d; d[o] += x; d[o + 1] += y; d[o + 2] += z; this.on[i] = 1; return this; }
  mov(i, x, y = 0, z = 0) { if (i === undefined) return this; const o = i * 9 + 3, d = this.d; d[o] += x; d[o + 1] += y; d[o + 2] += z; this.on[i] = 1; return this; }
  scl(i, x, y = x, z = x) { if (i === undefined) return this; const o = i * 9 + 6, d = this.d; d[o] *= x; d[o + 1] *= y; d[o + 2] *= z; this.on[i] = 1; return this; }
  hide(i) { return this.scl(i, 0, 0, 0); }
  // where a hand (0 left, 1 right) or a foot goes, counted from where it rests, and how it is turned there. See limbs.js
  reach(k, x, y, z, rx = 0, ry = 0, rz = 0) { const o = k * 6, q = this.ik; q[o] += x; q[o + 1] += y; q[o + 2] += z; q[o + 3] += rx; q[o + 4] += ry; q[o + 5] += rz; this.lim |= 1 << k; return this; }
  bend(v) { if (this.lim) limbs(v, this); return this; }
}
export class Fx {
  constructor() { this.d = new Float32Array(HEAD * 4); this.reset(); }
  reset() { this.flash = this.frost = this.burn = this.poison = 0; this.r = this.g = this.b = 1; this.ta = 0; this.alpha = 1; this.glow = 0; this.gray = 0; this.row = 0; this.gone = 0; this.shock = 0; this.wet = 0; this.dark = 0; this.rr = this.rg = this.rb = 0; this.ra = 0; this.seed = 0; this.fat = 0; this.sway = 0; return this; }
}

const W = new Float64Array(96 * 12);
// compute every bone matrix of one copy and write it into the table
export function writeActor(out, off, v, pose, x, y, z, yaw, scale, fx, tx = 0, tz = 0) {
  out[off] = fx.flash; out[off + 1] = fx.frost; out[off + 2] = fx.burn; out[off + 3] = fx.poison; out[off + 4] = fx.r; out[off + 5] = fx.g; out[off + 6] = fx.b; out[off + 7] = fx.ta; out[off + 8] = fx.alpha; out[off + 9] = fx.glow; out[off + 10] = fx.gray; out[off + 11] = fx.row;
  out[off + 12] = fx.gone; out[off + 13] = fx.shock; out[off + 14] = fx.wet; out[off + 15] = fx.dark; out[off + 16] = fx.rr; out[off + 17] = fx.rg; out[off + 18] = fx.rb; out[off + 19] = fx.ra; out[off + 20] = fx.seed; out[off + 21] = fx.fat; out[off + 22] = fx.sway; out[off + 23] = 0;
  const { parent, pivot, n } = v, d = pose.d, on = pose.on, cy = Math.cos(yaw) * scale, sy = Math.sin(yaw) * scale;
  let r0 = cy, r1 = 0, r2 = sy, r4 = 0, r5 = scale, r6 = 0, r8 = -sy, r9 = 0, r10 = cy;
  if (tx || tz) { const a = Math.cos(tx), b = Math.sin(tx), c = Math.cos(tz), e = Math.sin(tz); // lean of the ground
    const q0 = r0, q2 = r2, q8 = r8, q10 = r10, q5 = r5; r0 = c * q0; r1 = -e * q5; r2 = c * q2; r4 = a * e * q0 - b * q8; r5 = a * c * q5; r6 = a * e * q2 - b * q10; r8 = b * e * q0 + a * q8; r9 = b * c * q5; r10 = b * e * q2 + a * q10; }
  let o = off + HEAD * 4;
  for (let i = 0; i < n; i++, o += 12) {
    const w = i * 12, pr = parent[i]; let p0, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11;
    if (pr < 0) { p0 = r0; p1 = r1; p2 = r2; p3 = x; p4 = r4; p5 = r5; p6 = r6; p7 = y; p8 = r8; p9 = r9; p10 = r10; p11 = z; } else { const q = pr * 12; p0 = W[q]; p1 = W[q + 1]; p2 = W[q + 2]; p3 = W[q + 3]; p4 = W[q + 4]; p5 = W[q + 5]; p6 = W[q + 6]; p7 = W[q + 7]; p8 = W[q + 8]; p9 = W[q + 9]; p10 = W[q + 10]; p11 = W[q + 11]; }
    if (on[i]) {
      const k = i * 9, rx = d[k], ry = d[k + 1], rz = d[k + 2], s0 = d[k + 6], s1 = d[k + 7], s2 = d[k + 8], vx = pivot[i * 3], vy = pivot[i * 3 + 1], vz = pivot[i * 3 + 2];
      const cx = Math.cos(rx), dx = Math.sin(rx), cb = Math.cos(ry), db = Math.sin(ry), cz = Math.cos(rz), dz = Math.sin(rz), a0 = (cb * cz + db * dx * dz) * s0, a1 = (-cb * dz + db * dx * cz) * s1, a2 = db * cx * s2, a4 = cx * dz * s0, a5 = cx * cz * s1, a6 = -dx * s2, a8 = (-db * cz + cb * dx * dz) * s0, a9 = (db * dz + cb * dx * cz) * s1, a10 = cb * cx * s2;
      const t0 = vx + d[k + 3] - (a0 * vx + a1 * vy + a2 * vz), t1 = vy + d[k + 4] - (a4 * vx + a5 * vy + a6 * vz), t2 = vz + d[k + 5] - (a8 * vx + a9 * vy + a10 * vz);
      W[w] = p0 * a0 + p1 * a4 + p2 * a8; W[w + 1] = p0 * a1 + p1 * a5 + p2 * a9; W[w + 2] = p0 * a2 + p1 * a6 + p2 * a10; W[w + 3] = p0 * t0 + p1 * t1 + p2 * t2 + p3; W[w + 4] = p4 * a0 + p5 * a4 + p6 * a8; W[w + 5] = p4 * a1 + p5 * a5 + p6 * a9; W[w + 6] = p4 * a2 + p5 * a6 + p6 * a10; W[w + 7] = p4 * t0 + p5 * t1 + p6 * t2 + p7; W[w + 8] = p8 * a0 + p9 * a4 + p10 * a8; W[w + 9] = p8 * a1 + p9 * a5 + p10 * a9; W[w + 10] = p8 * a2 + p9 * a6 + p10 * a10; W[w + 11] = p8 * t0 + p9 * t1 + p10 * t2 + p11;
    } else { W[w] = p0; W[w + 1] = p1; W[w + 2] = p2; W[w + 3] = p3; W[w + 4] = p4; W[w + 5] = p5; W[w + 6] = p6; W[w + 7] = p7; W[w + 8] = p8; W[w + 9] = p9; W[w + 10] = p10; W[w + 11] = p11; }
    for (let j = 0; j < 12; j++) out[o + j] = W[w + j];
  }
}
// where a point of the model ended up, for the copy written last
export function bonePoint(i, p, out) { const w = (i ?? 0) * 12; out[0] = W[w] * p[0] + W[w + 1] * p[1] + W[w + 2] * p[2] + W[w + 3]; out[1] = W[w + 4] * p[0] + W[w + 5] * p[1] + W[w + 6] * p[2] + W[w + 7]; out[2] = W[w + 8] * p[0] + W[w + 9] * p[1] + W[w + 10] * p[2] + W[w + 11]; return out; }

export const glassy = (portrait) => ({ defines: { GLASS: 1 }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: portrait ? T.OneFactor : T.ZeroFactor, blendDstAlpha: portrait ? T.OneMinusSrcAlphaFactor : T.OneFactor });
// Milky bodies (ghosts, slimes) first mark how near they are, so that only their nearest skin is painted and never the folds behind it.
export const coat = (k) => ({ defines: { SHELL: 1 } });
export const veil = () => ({ defines: { GLASS: 1, VEIL: 1 }, transparent: true, colorWrite: false, depthWrite: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
class Rows {
  constructor(eng, v, lod, cap, own) { // own: it never moves, so its numbers are sent only once
    this.eng = eng; this.v = v; this.n = 0; this.stride = (HEAD + v.n * 3) * 4; this.own = own; this.uB = own ? { value: null } : eng.table.u; this.at = { value: 0 }; this.geo = geometry(v, lod); this.alloc(cap); const bx = v.model.box, un = { ...eng.U, uBones: this.uB, uBase: this.at, uStep: { value: this.stride / 4 }, uPal: { value: eng.pal.tex }, uBox0: { value: new T.Vector3(bx[0], bx[1], bx[2]) }, uBoxS: { value: new T.Vector3(bx[3] - bx[0], bx[4] - bx[1], bx[5] - bx[2]) } }; this.un = un;
    this.main = new T.Mesh(this.geo, eng.mat('actor', S.actorVS, S.actorFS, un)); this.main.renderOrder = 2; this.sgeo = lod === 1 ? this.geo : geometry(v, 1); this.shad = new T.Mesh(this.sgeo, eng.mat('actorS', S.actorShadowVS, S.shadowFS, un, { side: T.BackSide, colorWrite: false }));
    if (v['g' + lod]) { this.ggeo = geometry(v, 2 + lod); this.glass = new T.Mesh(this.ggeo, eng.mat('glass', S.actorVS, S.actorFS, un, glassy(false))); this.glass.renderOrder = 6; eng.scene.add(this.glass); this.veil = new T.Mesh(this.ggeo, eng.mat('veil', S.actorVS, S.actorFS, un, veil())); this.veil.renderOrder = 5.9; eng.scene.add(this.veil); }
    if (v['f' + lod]) { this.fgeo = geometry(v, 4 + lod); this.uK = { value: 1 }; this.lod = lod; this.fur = new T.Mesh(this.fgeo, eng.mat('fur', S.actorVS, S.actorFS, { ...un, uShells: this.uK }, coat())); this.fur.renderOrder = 2.1; eng.scene.add(this.fur); }
    for (const m of [this.main, this.shad, this.glass, this.veil, this.fur]) if (m) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; } eng.scene.add(this.main); eng.shadowScene.add(this.shad);
  }
  alloc(cap) { const old = this.data; this.cap = cap; this.data = new Float32Array(this.stride * cap); if (old) this.data.set(old); }
  next() { if (this.n >= this.cap) this.alloc(this.cap * 2); return this.n++ * this.stride; }
  end() { const on = this.n > 0 || this.waking; this.waking = false; this.geo.instanceCount = this.sgeo.instanceCount = this.n; this.main.visible = on; if (this.glass) { this.ggeo.instanceCount = this.n; this.glass.visible = this.veil.visible = on; } if (this.fur) { const k = this.eng.coats(this.lod); this.uK.value = Math.max(1, k); this.fgeo.instanceCount = this.n * k; this.fur.visible = on && k > 0; } this.shad.visible = on && !this.noShadow; if (this.n) { const l = this.n * this.stride; if (this.own) { this.tex?.dispose(); this.uB.value = this.tex = table(this.data.subarray(0, l)); } else this.at.value = this.eng.table.put(this.data, l); } }
  dispose() { if (this.fur) { this.eng.scene.remove(this.fur); this.fgeo.dispose(); this.fur.material.dispose(); } if (this.glass) { this.eng.scene.remove(this.glass, this.veil); this.ggeo.dispose(); this.glass.material.dispose(); this.veil.material.dispose(); } this.eng.scene.remove(this.main); this.eng.shadowScene.remove(this.shad); this.geo.dispose(); if (this.sgeo !== this.geo) this.sgeo.dispose(); this.tex?.dispose(); this.main.material.dispose(); this.shad.material.dispose(); }
}
// One empty copy of the milky skins, drawn for a moment behind the curtain, so that the first ghost of a fight costs nothing.
export class Spare {
  constructor(eng, v) {
    const w = HEAD + v.n * 3, tex = table(new Float32Array(w * 4)), g = geometry(v, 1), un = { ...eng.U, uBones: { value: tex }, uBase: { value: 0 }, uStep: { value: w }, uPal: { value: eng.pal.tex }, uBox0: { value: new T.Vector3() }, uBoxS: { value: new T.Vector3(1, 1, 1) } }; g.instanceCount = 1;
    this.m = [['glass', glassy(false), 6], ['veil', veil(), 5.9]].map(([n, o, z]) => { const m = new T.Mesh(g, eng.mat(n, S.actorVS, S.actorFS, un, o)); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = z; eng.scene.add(m); return m; });
  }
  show(on) { for (const m of this.m) m.visible = on; }
}
export class Batch {
  constructor(eng, v, o = {}) { this.eng = eng; this.v = v; this.b = v.b; this.pose = new Pose(v.n); this.fx = new Fx(); this.hi = new Rows(eng, v, 0, o.cap || 2, !!o.still); this.lo = new Rows(eng, v, 1, o.cap || 4, !!o.still); if (o.noShadow) this.hi.noShadow = this.lo.noShadow = true; this.still = !!o.still; this.h = Math.max(v.hi[1], 0.6 * Math.max(v.hi[0] - v.lo[0], v.hi[2] - v.lo[2])); this.age = 0; this.lk = Math.min(1, Math.max(0.3, v.tris / (v.model.h.prop ? 18000 : 9000))); }
  begin() { if (this.still) return; this.hi.n = this.lo.n = 0; }
  // pose and fx are filled in by the caller first. h: how big it looks, so that a plate or a rug, which is wide but not high, is not drawn poor from near
  add(x, y, z, yaw, scale, tx = 0, tz = 0, close = false) { this.pose.bend(this.v); const e = this.eng, near = close || e.pixels(x, y, z, this.h * scale) > e.lodPx * this.lk, R = near ? this.hi : this.lo; const off = R.next(); writeActor(R.data, off, this.v, this.pose, x, y, z, yaw, scale, this.fx, tx, tz); return near; }
  end() { if (this.still) return; this.hi.end(); this.lo.end(); this.age = this.hi.n + this.lo.n ? 0 : this.age + 1; }
  // shown once without a single copy: that sends the figure to the graphics card and paints nothing
  wake() { this.hi.waking = this.lo.waking = true; }
  seal() { this.still = false; this.end(); this.still = true; }
  dispose() { this.hi.dispose(); this.lo.dispose(); }
}
