// Renderer: shadow pass, scene pass into an anti-aliased buffer, bloom, composite.
import * as T from '../vendor/three.js';
import * as S from './shaders.js';
import { hex, clamp } from '../core/util.js';
import { Batch, Pose, Fx, writeActor, modelGeometry, setLean } from './actors.js';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const QUALITY = [
  { dpr: 1.25, msaa: 0, bloom: 0, shadow: 768 },
  { dpr: 1.6, msaa: 0, bloom: 1, shadow: 1024 },
  { dpr: 2, msaa: 4, bloom: 1, shadow: 1536 },
];

export const DAY = {
  sun: [0.45, 1.0, 0.42], sunCol: '#fffaf0', shade: '#8f86c4', sky: '#cfe6ff', ground: '#b7c98a', rim: '#fff2d0', ink: '#2b1a3d',
  fog: '#bfe3ff', fogRange: [60, 120, -1.2, -7], clouds: 0.16, vig: 0.55, vigCol: '#4a3a78', bloom: 0.9, sat: 1.08,
  top: '#3f9df0', mid: '#a9dcff', bot: '#6db8f2', c1: '#dcefff', c2: '#ffffff', c3: '#ffffff', id: 0,
};

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }));
    r.autoClear = false; r.toneMapping = T.NoToneMapping; r.info.autoReset = false;
    this.w = 1; this.h = 1; this.q = 2; this.dprMax = 3; this.time = 0;
    this.scene = new T.Scene(); this.shadowScene = new T.Scene();
    this.scene.matrixWorldAutoUpdate = false; this.shadowScene.matrixWorldAutoUpdate = false;
    this.camera = new T.PerspectiveCamera(32, 1, 0.5, 200);
    this.lightCam = new T.OrthographicCamera(-10, 10, 10, -10, 1, 60);
    const u = (value) => ({ value });
    this.U = {
      uSun: u(v3(0, 1, 0)), uSunCol: u(v3(1, 1, 1)), uShade: u(v3()), uSkyCol: u(v3()), uGround: u(v3()), uRim: u(v3()), uFogCol: u(v3()), uFog: u(new T.Vector4(60, 120, -2, -8)),
      uSM: u(null), uSMat: u(new T.Matrix4()), uSMTexel: u(1 / 1024), uShOn: u(1), uTime: u(0), uAlpha: u(0), uClouds: u(0),
      uLine: u(new T.Vector2(0.021, 0.001)), uInk: u(v3()), uWind: u(1), uPulse: u(1),
    };
    this.sky = {
      uTime: this.U.uTime, uAlpha: this.U.uAlpha, uInvVP: u(new T.Matrix4()), uCam: u(v3()), uTop: u(v3()), uMid: u(v3()), uBot: u(v3()), uC1: u(v3()), uC2: u(v3()), uC3: u(v3()), uSunD: u(v3(0, 0.3, -1)),
    };
    this.batches = new Map(); this.models = null;
    // fullscreen triangle
    const tri = (this.tri = new T.BufferGeometry()); tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quadScene = new T.Scene(); this.quad = new T.Mesh(tri, null); this.quad.frustumCulled = false; this.quadScene.add(this.quad);
    const pass = (fs, un) => new T.ShaderMaterial({ vertexShader: S.quadVS, fragmentShader: fs, uniforms: un, depthTest: false, depthWrite: false, blending: T.NoBlending });
    this.P = {
      pre: pass(S.prefilterFS, { tMap: u(null), uPx: u(new T.Vector2()) }), down: pass(S.downFS, { tMap: u(null), uPx: u(new T.Vector2()) }),
      up: pass(S.upFS, { tMap: u(null), tAdd: u(null), uPx: u(new T.Vector2()), uK: u(1) }),
      comp: pass(S.compositeFS, { tScene: u(null), tBloom: u(null), uBloom: u(1), uVig: u(0.5), uVigCol: u(v3(0.3, 0.2, 0.4)), uTime: this.U.uTime, uAb: u(0), uAspect: u(1), uSat: u(1), uFlash: u(new T.Vector4(1, 1, 1, 0)), uWave: u([0, 1, 2, 3].map(() => new T.Vector4())) }),
    };
    this.black = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.waves = []; this.flash = 0; this.flashCol = [1, 1, 1]; this.ab = 0; this.boundsR = 9; this.boundsC = v3();
    this.skyMesh = null; this.setTheme(DAY); this.setQuality(2);
    this.lost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setQuality(this.q); this.onRestore?.(); });
  }

  setTheme(t) {
    this.theme = t = { ...DAY, ...t };
    const U = this.U, set = (uni, c) => uni.value.set(...hex(c));
    U.uSun.value.set(...t.sun).normalize(); set(U.uSunCol, t.sunCol); set(U.uShade, t.shade); set(U.uSkyCol, t.sky); set(U.uGround, t.ground); set(U.uRim, t.rim); set(U.uInk, t.ink); set(U.uFogCol, t.fog);
    U.uFog.value.set(...t.fogRange); U.uClouds.value = t.clouds; U.uWind.value = t.wind ?? 1;
    const K = this.sky; set(K.uTop, t.top); set(K.uMid, t.mid); set(K.uBot, t.bot); set(K.uC1, t.c1); set(K.uC2, t.c2); set(K.uC3, t.c3);
    K.uSunD.value.set(...(t.sunD || [0.15, 0.24, -1])).normalize();
    const c = this.P.comp.uniforms; c.uVig.value = t.vig; set(c.uVigCol, t.vigCol); c.uSat.value = t.sat; this.bloomK = t.bloom;
    if (this.skyMesh) { this.scene.remove(this.skyMesh); this.skyMesh.material.dispose(); }
    this.skyMesh = new T.Mesh(this.tri, new T.ShaderMaterial({ vertexShader: S.skyVS, fragmentShader: S.skyFS, uniforms: this.sky, defines: { THEME: t.id }, depthWrite: false, depthTest: true }));
    this.skyMesh.frustumCulled = false; this.skyMesh.renderOrder = 5; this.scene.add(this.skyMesh);
  }

  setQuality(q) {
    this.q = q = clamp(q, 0, 2); const Q = (this.Q = QUALITY[q]);
    if (this.sm) { this.sm.depthTexture.dispose(); this.sm.dispose(); }
    const n = Q.shadow, dt = new T.DepthTexture(n, n, T.UnsignedIntType);
    dt.compareFunction = T.LessEqualCompare; dt.minFilter = dt.magFilter = T.LinearFilter;
    this.sm = new T.WebGLRenderTarget(n, n, { depthTexture: dt, depthBuffer: true, generateMipmaps: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
    this.r.initRenderTarget(this.sm); this.U.uSM.value = dt; this.U.uSMTexel.value = 1 / n;
    this.resize(this.w, this.h);
  }

  resize(w, h) {
    this.w = Math.max(1, w); this.h = Math.max(1, h);
    const dpr = Math.min(this.dprMax, window.devicePixelRatio || 1, this.Q.dpr);
    this.r.setPixelRatio(dpr); this.r.setSize(this.w, this.h, false);
    const W = Math.max(2, Math.floor(this.w * dpr)), H = Math.max(2, Math.floor(this.h * dpr)); this.pw = W; this.ph = H;
    this.rt?.dispose(); this.mips?.forEach((m) => m.dispose());
    const opt = { depthBuffer: true, stencilBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, type: T.UnsignedByteType };
    this.rt = new T.WebGLRenderTarget(W, H, { ...opt, samples: this.Q.msaa });
    this.mips = [];
    if (this.Q.bloom) { let a = W >> 1, b = H >> 1; for (let i = 0; i < 5 && a > 8 && b > 8; i++) { this.mips.push(new T.WebGLRenderTarget(a, b, { ...opt, depthBuffer: false })); if (i < 4) this.mips.push(new T.WebGLRenderTarget(a, b, { ...opt, depthBuffer: false })); a >>= 1; b >>= 1; } }
    this.camera.aspect = this.w / this.h; this.camera.updateProjectionMatrix();
    this.P.comp.uniforms.uAspect.value = this.w / this.h;
    this.onResize?.();
  }

  // region the shadow map has to cover
  setBounds(cx, cy, cz, r) { this.boundsC.set(cx, cy, cz); this.boundsR = r; }

  model(name) { return this.models.get(name); }
  batch(name) {
    let b = this.batches.get(name);
    if (!b) this.batches.set(name, (b = new Batch(this, this.models.get(name))));
    return b;
  }
  // lean depends on how steeply the camera looks down
  beginActors(pitch = 0, yaw = 0) { setLean(clamp((pitch - 0.45) * 0.62, 0, 0.3), yaw); for (const b of this.batches.values()) b.begin(); }
  endActors() { for (const b of this.batches.values()) b.end(); }

  // static scenery: one merged geometry, three draw calls
  addStatic(m, o = {}) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(m.position, 3)); g.setAttribute('normal', new T.BufferAttribute(m.normal, 3)); g.setAttribute('smoothN', new T.BufferAttribute(m.smooth, 3));
    g.setAttribute('color', new T.BufferAttribute(m.color, 3, true)); g.setAttribute('aMat', new T.BufferAttribute(m.aMat, 4, true)); g.setIndex(new T.BufferAttribute(m.index, 1));
    const mk = (vs, fs, e) => { const q = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: this.U, ...e })); q.frustumCulled = false; q.matrixAutoUpdate = false; return q; };
    const main = mk(S.staticVS, S.staticFS, {}), list = [[this.scene, main]]; main.renderOrder = 1;
    if (o.line !== false) { const l = mk(S.staticLineVS, S.outlineFS, { side: T.BackSide }); l.renderOrder = 3; list.push([this.scene, l]); }
    if (o.shadow !== false) list.push([this.shadowScene, mk(S.staticShadowVS, S.shadowFS, { side: T.DoubleSide, colorWrite: false })]);
    for (const [s, q] of list) s.add(q);
    return { dispose: () => { for (const [s, q] of list) { s.remove(q); q.material.dispose(); } g.dispose(); }, meshes: list.map((x) => x[1]) };
  }

  shock(x, y, z, power = 1) { if (this.waves.length < 4) this.waves.push({ p: v3(x, y, z), t: 0, k: power }); }

  _shadow() {
    const L = this.lightCam, R = this.boundsR, c = this.boundsC, s = this.U.uSun.value;
    L.left = -R; L.right = R; L.top = R; L.bottom = -R; L.near = 1; L.far = R * 4; L.position.set(c.x + s.x * R * 2, c.y + s.y * R * 2, c.z + s.z * R * 2); L.up.set(0, 0, -1); L.lookAt(c); L.updateProjectionMatrix(); L.updateMatrixWorld();
    const m = this.U.uSMat.value; m.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.4985, 0, 0, 0, 1); m.multiply(L.projectionMatrix); m.multiply(L.matrixWorldInverse);
    const r = this.r; r.setRenderTarget(this.sm); r.clear(true, true, false); r.render(this.shadowScene, L);
  }
  _pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.quadScene, this.quadCam); }

  render(dt) {
    if (this.lost) return;
    this.time += dt; this.U.uTime.value = this.time % 3600;
    const r = this.r, cam = this.camera; r.info.reset();
    cam.updateMatrixWorld();
    this.U.uLine.value.y = (2 * Math.tan((cam.fov * Math.PI) / 360)) / this.ph;
    const K = this.sky; K.uInvVP.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); K.uCam.value.copy(cam.position);
    this.U.uAlpha.value = 0;
    this._shadow();
    r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(true, true, false); r.render(this.scene, cam);
    // bloom
    const M = this.mips, C = this.P.comp.uniforms; let bloomTex = this.black;
    if (M.length) {
      const pre = this.P.pre, dn = this.P.down, up = this.P.up;
      pre.uniforms.tMap.value = this.rt.texture; pre.uniforms.uPx.value.set(1 / this.rt.width, 1 / this.rt.height); this._pass(pre, M[0]);
      const L = Math.floor((M.length + 1) / 2);
      for (let i = 1; i < L; i++) { const s = M[(i - 1) * 2]; dn.uniforms.tMap.value = s.texture; dn.uniforms.uPx.value.set(1 / s.width, 1 / s.height); this._pass(dn, M[i * 2]); }
      let cur = M[(L - 1) * 2];
      for (let i = L - 2; i >= 0; i--) { up.uniforms.tMap.value = cur.texture; up.uniforms.tAdd.value = M[i * 2].texture; up.uniforms.uK.value = 0.92; up.uniforms.uPx.value.set(1 / cur.width, 1 / cur.height); this._pass(up, M[i * 2 + 1]); cur = M[i * 2 + 1]; }
      bloomTex = cur.texture;
    }
    // shock waves, screen flash
    const wv = C.uWave.value, p = v3();
    for (let i = 0; i < 4; i++) { const w = this.waves[i]; if (!w) { wv[i].w = 0; continue; } w.t += dt * 1.9; p.copy(w.p).project(cam); const e = 1 - w.t; wv[i].set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, w.t * 0.34 * (0.6 + w.k * 0.6), Math.max(0, e * e * 0.028 * w.k)); }
    this.waves = this.waves.filter((w) => w.t < 1);
    this.flash = Math.max(0, this.flash - dt * 3.2); C.uFlash.value.set(this.flashCol[0], this.flashCol[1], this.flashCol[2], clamp(this.flash) * 0.75);
    this.ab = Math.max(0, this.ab - dt * 0.05); C.uAb.value = this.ab;
    C.tScene.value = this.rt.texture; C.tBloom.value = bloomTex; C.uBloom.value = M.length ? this.bloomK * 0.62 : 0;
    this._pass(this.P.comp, null);
  }

  // Render one model to a small canvas: every card and album picture is a live 3D portrait
  portrait(name, o = {}) {
    const m = this.models.get(name, true), size = o.size || 256, out = document.createElement('canvas'); out.width = out.height = size;
    if (!m || this.lost) return out;
    const sc = new T.Scene(), pose = new Pose(m.n), fx = new Fx(), stride = (3 + m.n * 3) * 4, data = new Float32Array(stride);
    if (o.pose) o.pose(pose, m.b); else m.anim?.(pose, m.b, o.t ?? 0.35, { ph: m.ph, hp: 1, ...(o.state || {}), portrait: true, lvl: o.lvl ?? 1, br: o.br ?? 0, atk: 9, seed: 0, spd: 0 });
    const tn = m.tint?.(o.lvl ?? 1, o.br ?? 0); if (tn) { [fx.r, fx.g, fx.b, fx.ta] = tn; }
    setLean(0); writeActor(data, 0, m, pose, 0, 0, 0, o.yaw ?? m.yaw ?? 0.42, 1, fx);
    const tex = new T.DataTexture(data, stride / 4, 1, T.RGBAFormat, T.FloatType); tex.needsUpdate = true;
    const geo = modelGeometry(m.mesh); geo.instanceCount = 1;
    const cam = new T.PerspectiveCamera(24, 1, 0.1, 60), lo = m.mesh.lo, hi = m.mesh.hi, f = o.focus || m.focus || (m.height && !m.fit ? [m.height * 0.5, m.height * 0.6] : null), cy = f ? f[0] : (lo[1] + hi[1]) / 2, R = f ? f[1] : Math.max(hi[1] - lo[1], hi[0] - lo[0], (hi[2] - lo[2]) * 0.7, 0.3) * 0.56;
    const dist = R / Math.tan((12 * Math.PI) / 180), el = o.el ?? 0.2; cam.position.set(0, cy + Math.sin(el) * dist, Math.cos(el) * dist); cam.lookAt(0, cy, 0); cam.updateMatrixWorld();
    const line = new T.Vector2(0.021, 0);
    const un = { ...this.U, uBones: { value: tex }, uShOn: { value: 0 }, uAlpha: { value: 1 }, uLine: { value: line }, uClouds: { value: 0 }, uFog: { value: new T.Vector4(900, 1000, -900, -1000) }, uSun: { value: v3(0.5, 0.85, 0.75).normalize() }, uSunCol: { value: v3(1, 0.98, 0.94) }, uShade: { value: v3(0.6, 0.56, 0.8) }, uSkyCol: { value: v3(0.85, 0.92, 1) }, uGround: { value: v3(0.75, 0.7, 0.8) }, uRim: { value: v3(1, 0.96, 0.85) }, uInk: { value: v3(0.16, 0.09, 0.24) } };
    const a = new T.Mesh(geo, new T.ShaderMaterial({ vertexShader: S.actorVS, fragmentShader: S.actorFS, uniforms: un })), b = new T.Mesh(geo, new T.ShaderMaterial({ vertexShader: S.outlineVS, fragmentShader: S.outlineFS, uniforms: un, side: T.BackSide }));
    a.frustumCulled = b.frustumCulled = false; b.renderOrder = 1; sc.add(a, b);
    const rt = new T.WebGLRenderTarget(size, size, { samples: 4, depthBuffer: true, type: T.UnsignedByteType }), r = this.r, px = new Uint8Array(size * size * 4), tan = Math.tan((12 * Math.PI) / 180);
    // w = how much wider than usual, q = the square of that view to keep (x, y from the top, side; 0..1)
    const shoot = (w, q = [0, 0, 1]) => { cam.fov = (Math.atan(tan * w) * 360) / Math.PI; cam.setViewOffset(1, 1, q[0], q[1], q[2], q[2]); line.y = (2 * tan * w * q[2]) / size; r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(true, true, false); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, size, size, px); r.setRenderTarget(null); };
    const reach = (a) => { let x0 = size, x1 = 0, y0 = size, y1 = 0; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (px[((size - 1 - y) * size + x) * 4 + 3] > a) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, y0, x1 + 1, y1 + 1]; };
    shoot(1); out.zoom = 1;
    // a hat or an ear out of the picture: step back, measure, frame again
    if (!o.focus) { let b = reach(24); if (b[0] < 1 || b[1] < 1 || b[2] > size - 1 || b[3] > size - 1) { shoot(1.8); b = reach(8); const s = Math.max(b[2] - b[0], b[3] - b[1]) * 1.06; shoot(1.8, [(b[0] + b[2] - s) / 2 / size, (b[1] + b[3] - s) / 2 / size, s / size]); out.zoom = (1.8 * s) / size; } }
    const ctx = out.getContext('2d'), img = ctx.createImageData(size, size), D = img.data;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const s = ((size - 1 - y) * size + x) * 4, d = (y * size + x) * 4, al = px[s + 3]; if (!al) continue; const k = 255 / al; D[d] = Math.min(255, px[s] * k); D[d + 1] = Math.min(255, px[s + 1] * k); D[d + 2] = Math.min(255, px[s + 2] * k); D[d + 3] = al; }
    ctx.putImageData(img, 0, 0);
    a.material.dispose(); b.material.dispose(); geo.dispose(); tex.dispose(); rt.dispose();
    return out;
  }
}
