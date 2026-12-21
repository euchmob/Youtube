// Instanced, animated characters. Each model type is one geometry whose vertices
// are tagged with a bone index; bone matrices for all instances live in a small
// float texture, so a hundred monsters of one type cost a single draw call.
import * as T from '../vendor/three.js';
import * as S from './shaders.js';

const HEAD = 3; // texels of effect data before the bones

export class Pose {
  constructor(n) { this.n = n; this.d = new Float32Array(n * 9); this.on = new Uint8Array(n); this.reset(); }
  reset() {
    const { d, n } = this; d.fill(0); this.on.fill(0);
    for (let i = 0; i < n; i++) { const o = i * 9; d[o + 6] = d[o + 7] = d[o + 8] = 1; }
    return this;
  }
  rot(i, x, y = 0, z = 0) { if (i === undefined) return this; const o = i * 9, d = this.d; d[o] += x; d[o + 1] += y; d[o + 2] += z; this.on[i] = 1; return this; }
  mov(i, x, y = 0, z = 0) { if (i === undefined) return this; const o = i * 9 + 3, d = this.d; d[o] += x; d[o + 1] += y; d[o + 2] += z; this.on[i] = 1; return this; }
  scl(i, x, y = x, z = x) { if (i === undefined) return this; const o = i * 9 + 6, d = this.d; d[o] *= x; d[o + 1] *= y; d[o + 2] *= z; this.on[i] = 1; return this; }
  hide(i) { return this.scl(i, 0, 0, 0); }
}

export class Fx {
  constructor() { this.reset(); }
  reset() { this.flash = this.frost = this.burn = this.poison = 0; this.r = this.g = this.b = 1; this.ta = 0; this.alpha = 1; this.glow = 0; this.gray = 0; return this; }
}

const W = new Float64Array(64 * 12);

// Everybody leans back a little so faces stay visible from the high game camera.
const LEAN = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]); let leanOn = false;
export function setLean(a, camYaw = 0) {
  leanOn = Math.abs(a) > 1e-4; const c = Math.cos(a), s = Math.sin(a), x = Math.cos(camYaw), z = -Math.sin(camYaw), k = 1 - c;
  LEAN.set([c + k * x * x, s * z, k * x * z, -s * z, c, s * x, k * x * z, -s * x, c + k * z * z]);
}

// compute every bone matrix for one instance and write them into the texture row
export function writeActor(out, off, model, pose, x, y, z, yaw, scale, fx) {
  out[off] = fx.flash; out[off + 1] = fx.frost; out[off + 2] = fx.burn; out[off + 3] = fx.poison;
  out[off + 4] = fx.r; out[off + 5] = fx.g; out[off + 6] = fx.b; out[off + 7] = fx.ta;
  out[off + 8] = fx.alpha; out[off + 9] = fx.glow; out[off + 10] = fx.gray; out[off + 11] = 0;
  const { parent, pivot, n } = model, d = pose.d, on = pose.on;
  const cy = Math.cos(yaw) * scale, sy = Math.sin(yaw) * scale;
  // instance root
  let r0 = cy, r1 = 0, r2 = sy, r4 = 0, r5 = scale, r6 = 0, r8 = -sy, r9 = 0, r10 = cy;
  if (leanOn) {
    const L = LEAN; r0 = L[0] * cy - L[2] * sy; r1 = L[1] * scale; r2 = L[0] * sy + L[2] * cy; r4 = L[3] * cy - L[5] * sy; r5 = L[4] * scale; r6 = L[3] * sy + L[5] * cy; r8 = L[6] * cy - L[8] * sy; r9 = L[7] * scale; r10 = L[6] * sy + L[8] * cy;
  }
  let o = off + HEAD * 4;
  for (let i = 0; i < n; i++, o += 12) {
    const w = i * 12, pr = parent[i];
    let p0, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11;
    if (pr < 0) { p0 = r0; p1 = r1; p2 = r2; p3 = x; p4 = r4; p5 = r5; p6 = r6; p7 = y; p8 = r8; p9 = r9; p10 = r10; p11 = z; }
    else { const q = pr * 12; p0 = W[q]; p1 = W[q + 1]; p2 = W[q + 2]; p3 = W[q + 3]; p4 = W[q + 4]; p5 = W[q + 5]; p6 = W[q + 6]; p7 = W[q + 7]; p8 = W[q + 8]; p9 = W[q + 9]; p10 = W[q + 10]; p11 = W[q + 11]; }
    if (on[i]) {
      const k = i * 9, rx = d[k], ry = d[k + 1], rz = d[k + 2], s0 = d[k + 6], s1 = d[k + 7], s2 = d[k + 8];
      const vx = pivot[i * 3], vy = pivot[i * 3 + 1], vz = pivot[i * 3 + 2];
      const cx = Math.cos(rx), dx = Math.sin(rx), cb = Math.cos(ry), db = Math.sin(ry), cz = Math.cos(rz), dz = Math.sin(rz);
      const a0 = (cb * cz + db * dx * dz) * s0, a1 = (-cb * dz + db * dx * cz) * s1, a2 = db * cx * s2;
      const a4 = cx * dz * s0, a5 = cx * cz * s1, a6 = -dx * s2;
      const a8 = (-db * cz + cb * dx * dz) * s0, a9 = (db * dz + cb * dx * cz) * s1, a10 = cb * cx * s2;
      const t0 = vx + d[k + 3] - (a0 * vx + a1 * vy + a2 * vz), t1 = vy + d[k + 4] - (a4 * vx + a5 * vy + a6 * vz), t2 = vz + d[k + 5] - (a8 * vx + a9 * vy + a10 * vz);
      W[w] = p0 * a0 + p1 * a4 + p2 * a8; W[w + 1] = p0 * a1 + p1 * a5 + p2 * a9; W[w + 2] = p0 * a2 + p1 * a6 + p2 * a10; W[w + 3] = p0 * t0 + p1 * t1 + p2 * t2 + p3;
      W[w + 4] = p4 * a0 + p5 * a4 + p6 * a8; W[w + 5] = p4 * a1 + p5 * a5 + p6 * a9; W[w + 6] = p4 * a2 + p5 * a6 + p6 * a10; W[w + 7] = p4 * t0 + p5 * t1 + p6 * t2 + p7;
      W[w + 8] = p8 * a0 + p9 * a4 + p10 * a8; W[w + 9] = p8 * a1 + p9 * a5 + p10 * a9; W[w + 10] = p8 * a2 + p9 * a6 + p10 * a10; W[w + 11] = p8 * t0 + p9 * t1 + p10 * t2 + p11;
    } else { W[w] = p0; W[w + 1] = p1; W[w + 2] = p2; W[w + 3] = p3; W[w + 4] = p4; W[w + 5] = p5; W[w + 6] = p6; W[w + 7] = p7; W[w + 8] = p8; W[w + 9] = p9; W[w + 10] = p10; W[w + 11] = p11; }
    for (let j = 0; j < 12; j++) out[o + j] = W[w + j];
  }
}
// world position of a model-space point on a bone of the last written instance
export function bonePoint(i, p, out) {
  const w = i * 12;
  out[0] = W[w] * p[0] + W[w + 1] * p[1] + W[w + 2] * p[2] + W[w + 3];
  out[1] = W[w + 4] * p[0] + W[w + 5] * p[1] + W[w + 6] * p[2] + W[w + 7];
  out[2] = W[w + 8] * p[0] + W[w + 9] * p[1] + W[w + 10] * p[2] + W[w + 11];
  return out;
}

export function modelGeometry(m) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(m.position, 3));
  g.setAttribute('normal', new T.BufferAttribute(m.normal, 3));
  g.setAttribute('smoothN', new T.BufferAttribute(m.smooth, 3));
  g.setAttribute('color', new T.BufferAttribute(m.color, 3, true));
  g.setAttribute('aMat', new T.BufferAttribute(m.aMat, 4, true));
  g.setIndex(new T.BufferAttribute(m.index, 1));
  g.instanceCount = 0;
  return g;
}

export class Batch {
  constructor(eng, model) {
    this.eng = eng; this.model = model; this.n = 0; this.cap = model.cap || 8;
    this.pose = new Pose(model.n); this.fx = new Fx();
    this.stride = (HEAD + model.n * 3) * 4;
    this.geo = modelGeometry(model.mesh);
    this.uB = { value: null }; this._alloc(this.cap);
    const def = model.dither ? { DITHER: 1 } : {};
    const mk = (vs, fs, extra) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...eng.U, uBones: this.uB }, defines: def, ...extra });
    this.main = new T.Mesh(this.geo, mk(S.actorVS, S.actorFS, {}));
    this.line = new T.Mesh(this.geo, mk(S.outlineVS, S.outlineFS, { side: T.BackSide }));
    this.shad = new T.Mesh(this.geo, mk(S.actorShadowVS, S.shadowFS, { side: T.DoubleSide, colorWrite: false }));
    for (const m of [this.main, this.line, this.shad]) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; }
    this.main.renderOrder = 2; this.line.renderOrder = 3;
    eng.scene.add(this.main, this.line); if (!model.noShadow) eng.shadowScene.add(this.shad);
  }
  _alloc(cap) {
    const old = this.data; this.cap = cap; this.data = new Float32Array(this.stride * cap); if (old) this.data.set(old);
    if (this.tex) this.tex.dispose();
    this.tex = new T.DataTexture(this.data, this.stride / 4, cap, T.RGBAFormat, T.FloatType);
    this.tex.needsUpdate = true; this.uB.value = this.tex;
  }
  begin() { this.n = 0; }
  // call with this.pose / this.fx already filled in
  add(x, y, z, yaw, scale) {
    if (this.n >= this.cap) this._alloc(this.cap * 2);
    writeActor(this.data, this.n * this.stride, this.model, this.pose, x, y, z, yaw, scale, this.fx);
    this.n++;
  }
  end() {
    const v = this.n > 0; this.geo.instanceCount = this.n;
    this.main.visible = this.line.visible = this.shad.visible = v;
    if (v) this.tex.needsUpdate = true;
  }
  dispose() {
    this.eng.scene.remove(this.main, this.line); this.eng.shadowScene.remove(this.shad);
    this.geo.dispose(); this.tex.dispose(); for (const m of [this.main, this.line, this.shad]) m.material.dispose();
  }
}
