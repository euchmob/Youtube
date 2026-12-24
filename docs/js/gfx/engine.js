// The renderer: shadow pass, scene in high range colour, glow, soft focus, film look. Also takes portraits of single models.
import * as T from '../vendor/three.js';
import * as S from './shaders.js';
import { clamp } from '../core/util.js';
import { Batch, Pose, Fx, writeActor, HEAD, glassy, veil, coat } from './actors.js';
import { Palette, geometry, lin } from './model.js';
import { noiseBlock, slopeBlock } from './noise.js';
import { Table, table } from './table.js';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), u = (value) => ({ value });
export const QUALITY = [
  { dpr: 1.2, msaa: 0, bloom: 1, shadow: 1024, dof: 0, lod: 420, fur: 0, grass: 0.35 },
  { dpr: 1.6, msaa: 2, bloom: 1, shadow: 1536, dof: 0, lod: 300, fur: 8, grass: 0.7 },
  { dpr: 2, msaa: 4, bloom: 1, shadow: 2048, dof: 1, lod: 230, fur: 12, grass: 1 },
];
export const STUDIO = { sun: [0.55, 0.9, 0.7], sunCol: '#fff3df', sunK: 1.75, sky: '#b9ccff', skyK: 0.5, gnd: '#d8a27c', gndK: 0.36, top: '#8fb0ff', rim: '#fff1d8', rimK: 1.2, fog: '#bfe3ff', fogR: [60, 140, -3, 0.12], exp: 1, sat: 1.08, bloom: 0.5, vig: 0.5, vigCol: '#8a78b8', lo: '#f4f2ff', hi: '#fffaf2', clouds: 0 };

export class Engine {
  constructor(canvas) {
    this.canvas = canvas; const r = (this.r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' })); r.autoClear = false; r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.info.autoReset = false;
    const gl = r.getContext(); this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.w = this.h_ = 1; this.q = 2; this.dprMax = 3; this.time = 0; this.scene = new T.Scene(); this.top = new T.Scene(); this.top.matrixWorldAutoUpdate = false; this.shadowScene = new T.Scene(); this.scene.matrixWorldAutoUpdate = this.shadowScene.matrixWorldAutoUpdate = false; this.camera = new T.PerspectiveCamera(30, 1, 0.1, 260); this.lightCam = new T.OrthographicCamera(-10, 10, 10, -10, 1, 80);
    const N = 64, block = (D) => { const t = new T.Data3DTexture(D, N, N, N); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 4; t.needsUpdate = true; return t; }, { D: nd, C: cd } = noiseBlock(N), nt = (this.noise = block(nd)), ns = (this.slope = block(slopeBlock(nd, N))), nc = (this.cells = new T.Data3DTexture(cd, N, N, N + 1)); nc.format = T.RGBAFormat; nc.type = T.UnsignedByteType; nc.minFilter = nc.magFilter = T.NearestFilter; nc.generateMipmaps = false; nc.unpackAlignment = 4; nc.needsUpdate = true;
    this.U = { uSun: u(v3(0, 1, 0)), uSunCol: u(v3(1, 1, 1)), uSky: u(v3()), uGnd: u(v3()), uTop: u(v3()), uRim: u(v3()), uFogCol: u(v3()), uCam: u(v3()), uFog: u(new T.Vector4(60, 120, -2, 0.1)), uSM: u(null), uSMat: u(new T.Matrix4()), uSMTexel: u(1 / 1024), uShOn: u(1), uTime: u(0), uClouds: u(0), uN3: u(nt), uG3: u(ns), uC3: u(nc), uLamp: u([0, 1, 2, 3].map(() => new T.Vector4())), uLampC: u([0, 1, 2, 3].map(() => v3())), uWind: u(1), uPortrait: u(0) };
    this.pal = new Palette(); this.batches = new Map(); this.models = new Map(); this.facing = { yaw: 0, pitch: 1 }; this.lamps = []; this.table = new Table(); this.hot = []; this.held = new Set(); this.scale = 1;
    const tri = (this.tri = new T.BufferGeometry()); tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quadScene = new T.Scene(); this.quad = new T.Mesh(tri, null); this.quad.frustumCulled = false; this.quadScene.add(this.quad);
    const V2 = () => new T.Vector2(), pass = (fs, un) => new T.ShaderMaterial(S.program({ vertexShader: S.quadVS, fragmentShader: fs, uniforms: un, depthTest: false, depthWrite: false, blending: T.NoBlending })); const dof = u(new T.Vector4(20, 10, 0, 0));
    this.P = { pre: pass(S.prefilterFS, { tMap: u(null), uPx: u(V2()), uTh: u(0.95) }), down: pass(S.downFS, { tMap: u(null), uPx: u(V2()) }), up: pass(S.upFS, { tMap: u(null), tAdd: u(null), uPx: u(V2()), uK: u(1) }), coc: pass(S.cocFS, { tMap: u(null), uPx: u(V2()), uDof: dof }), blur: pass(S.blurFS, { tMap: u(null), uPx: u(V2()) }),
      comp: pass(S.compositeFS, { tScene: u(null), tBloom: u(null), tBlur: u(null), uBloom: u(0.5), uVig: u(0.5), uVigCol: u(v3(0.6, 0.5, 0.8)), uTime: this.U.uTime, uAspect: u(1), uSat: u(1), uExp: u(1), uDofK: u(0), uDof: dof, uAb: u(0), uLift: u(0), uTintLo: u(v3(1, 1, 1)), uTintHi: u(v3(1, 1, 1)), uFlash: u(new T.Vector4(1, 1, 1, 0)), uDim: u(new T.Vector4(1, 1, 1, 0)), uWave: u([0, 1, 2, 3].map(() => new T.Vector4())) }) };
    this.black = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true; this.waves = []; this.flash = 0; this.flashCol = [1, 1, 1]; this.dim = 0; this.dimCol = [0.3, 0.3, 0.6]; this.ab = 0; this.boundsR = 9; this.boundsC = v3(); this.dofAmt = 0; this.focus = 20; this.focusR = 8; this.mats = new Map(); this.lodPx = 230;
    this.setTheme(STUDIO); this.setQuality(2); this.lost = false; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.rt?.dispose(); this.rt = null; this.setQuality(this.q); });
  }
  // three keeps one compiled program per source text, so making many materials is cheap. It throws a program away with the last material that used it,
  // and making it again is a hiccup on a phone, so the first material of every kind is never let go
  mat(name, vs, fs, un, o = {}) {
    const m = new T.ShaderMaterial(S.program({ name, vertexShader: vs, fragmentShader: fs, uniforms: un, ...o })), K = (this.kept ||= new Map()), key = [Object.keys(o.defines || {}), o.side || 0, o.transparent ? 1 : 0, vs, fs].join('|'); if (!K.has(key)) { K.set(key, m); m.dispose = () => {}; } return m;
  }
  setTheme(t) {
    this.theme = t = { ...STUDIO, ...t }; const U = this.U, set = (q, c, k = 1) => { const v = lin(c); q.value.set(v[0] * k, v[1] * k, v[2] * k); };
    U.uSun.value.set(...t.sun).normalize(); set(U.uSunCol, t.sunCol, t.sunK); set(U.uSky, t.sky, t.skyK); set(U.uGnd, t.gnd, t.gndK); set(U.uTop, t.top, t.skyK); set(U.uRim, t.rim, t.rimK); set(U.uFogCol, t.fog, t.fogK ?? 1); U.uFog.value.set(...t.fogR); U.uClouds.value = t.clouds; U.uWind.value = t.wind ?? 1;
    const C = this.P.comp.uniforms; C.uVig.value = t.vig; set(C.uVigCol, t.vigCol); C.uSat.value = t.sat; C.uExp.value = t.exp; C.uTintLo.value.set(...hexv(t.lo)); C.uTintHi.value.set(...hexv(t.hi)); this.bloomK = t.bloom; this.P.pre.uniforms.uTh.value = t.bloomTh ?? 1.0;
  }
  setQuality(q) {
    this.q = q = clamp(q, 0, 2); const Q = (this.Q = QUALITY[q]); if (this.sm) { this.sm.depthTexture.dispose(); this.sm.dispose(); } const n = Q.shadow, dt = new T.DepthTexture(n, n, T.UnsignedIntType); dt.compareFunction = T.LessEqualCompare; dt.minFilter = dt.magFilter = T.LinearFilter;
    this.sm = new T.WebGLRenderTarget(n, n, { depthTexture: dt, depthBuffer: true, generateMipmaps: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); this.r.initRenderTarget(this.sm); this.U.uSM.value = dt; this.U.uSMTexel.value = 1 / n; this.lodPx = Q.lod; this.resize(this.w, this.h_); this.fresh = 2; // for two frames one empty copy of everything that may come is drawn
  }
  resize(w, h) {
    this.w = Math.max(1, w); this.h_ = Math.max(1, h); const dpr = Math.min(this.dprMax, window.devicePixelRatio || 1, this.Q.dpr); this.pw = Math.max(2, Math.floor(this.w * dpr)); this.ph = Math.max(2, Math.floor(this.h_ * dpr)); this.stale = true; this.camera.aspect = this.w / this.h_; this.camera.updateProjectionMatrix(); this.P.comp.uniforms.uAspect.value = this.w / this.h_; this.onResize?.();
  }
  // how fine the island is painted, 1 as fine as the screen. Letters, bars and everything that is pressed stay sharp
  setScale(s) { if (s === this.scale) return; this.scale = s; this.stale = true; }
  // A canvas that gets another size is wiped. Done right after a frame was drawn, the phone would show the wiped, black one: so it waits here until the next frame is about to be drawn
  _fit() {
    this.stale = false; const W = this.pw, H = this.ph, c = this.canvas; if (c.width !== W || c.height !== H) { this.r.setPixelRatio(1); this.r.setSize(W, H, false); } const w = Math.max(2, Math.round(W * this.scale)), h = Math.max(2, Math.round(H * this.scale)); if (this.rt && this.rt.width === w && this.rt.height === h && this.rt.samples === this.Q.msaa && !!this.rtB === !!this.Q.dof) return;
    this.rt?.dispose(); this.mips?.forEach((m) => m.dispose()); this.rtB?.forEach((m) => m.dispose()); const type = this.hdr ? T.HalfFloatType : T.UnsignedByteType, opt = { depthBuffer: false, stencilBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, type };
    this.rt = new T.WebGLRenderTarget(w, h, { ...opt, depthBuffer: true, samples: this.Q.msaa }); this.mips = []; if (this.Q.bloom) { let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && a > 6 && b > 6; i++) { this.mips.push(new T.WebGLRenderTarget(a, b, opt), new T.WebGLRenderTarget(a, b, opt)); a >>= 1; b >>= 1; } }
    this.rtB = this.Q.dof ? [new T.WebGLRenderTarget(w >> 1, h >> 1, opt), new T.WebGLRenderTarget(w >> 1, h >> 1, opt)] : null;
  }
  setBounds(cx, cy, cz, r) { this.boundsC.set(cx, cy, cz); this.boundsR = r; }
  // how tall something looks on screen, in device pixels
  pixels(x, y, z, h) { const c = this.camera.position, d = Math.hypot(x - c.x, y - c.y, z - c.z); return (h * this.ph) / (2 * Math.tan((this.camera.fov * Math.PI) / 360) * Math.max(0.05, d)); }

  // how many coats of hair: many from near, few from afar
  coats(lod) { return lod ? Math.round(this.Q.fur * 0.5) : this.Q.fur; }

  // ---- crowds
  look(id, path = '', skin = null, hide = null) { // everything needed to draw one look of one model
    const m = this.models.get(id); if (!m) return null; const v = m.variant(path, hide); return { v, row: this.pal.row(`${id}|${path}|${skin ? skin.key : ''}`, () => m.paints(path, skin?.pal || null)) };
  }
  batch(id, path = '', o) { const key = `${id}|${path}|${o?.tag || ''}`; let b = this.batches.get(key); if (!b) { const m = this.models.get(id); if (!m) return null; b = new Batch(this, m.variant(path, o?.hide), o); this.batches.set(key, b); } return b; }
  beginActors() { if (this.hot.length) { const [id, path, o] = this.hot.shift(); this.batch(id, path, o)?.wake(); } this.table.begin(); this._facing(); for (const b of this.batches.values()) b.begin(); }
  // which way the player looks at the battle: around and down
  _facing() { const F = this.facing, q = (this.fq ||= v3()).set(0, 0, 1).applyQuaternion(this.camera.quaternion); F.pitch = Math.asin(Math.max(-1, Math.min(1, q.y))); if (F.pitch < 1.45) F.yaw = Math.atan2(q.x, q.z); else { q.set(1, 0, 0).applyQuaternion(this.camera.quaternion); F.yaw = Math.atan2(-q.z, q.x); } }
  endActors() { for (const [k, b] of this.batches) { b.end(); if (b.age > (this.held.has(b.v.model.id) ? 18000 : 1800) && !b.still) { b.dispose(); this.batches.delete(k); } } }
  // Figures are put together and sent to the graphics card before anybody needs them: behind the curtain all at once, else one a frame. They stay until cool() lets go of them.
  // L: names, or [name, path, { tag, hide }]
  warm(L, now = false) { for (const q of L) { const [id, path = '', o] = Array.isArray(q) ? q : [q], m = this.models.get(id); if (!m) continue; this.held.add(id); const key = `${id}|${path}|${o?.tag || ''}`; if (this.batches.has(key) || this.hot.some((h) => h[3] === key)) continue; if (now) this.batch(id, path, o)?.wake(); else this.hot.push([id, path, o, key]); } }
  cool(keep = []) { this.held = new Set(keep.map((q) => (Array.isArray(q) ? q[0] : q))); this.hot = this.hot.filter((h) => this.held.has(h[0])); }
  clearBatches(f) { for (const [k, b] of this.batches) if (!f || f(k, b)) { b.dispose(); this.batches.delete(k); } }
  lamp(x, y, z, r, col, k = 1) { this.lamps.push([x, y, z, r, col, k]); }

  shock(x, y, z, power = 1) { if (this.waves.length < 4) this.waves.push({ p: v3(x, y, z), t: 0, k: power }); }
  _shadow(scene = this.shadowScene, c = this.boundsC, R = this.boundsR) {
    const L = this.lightCam, s = this.U.uSun.value; L.left = -R; L.right = R; L.top = R; L.bottom = -R; L.near = 1; L.far = R * 4 + 10; L.position.set(c.x + s.x * (R * 2 + 4), c.y + s.y * (R * 2 + 4), c.z + s.z * (R * 2 + 4)); L.up.set(0, 0, -1); L.lookAt(c); L.updateProjectionMatrix(); L.updateMatrixWorld();
    const m = this.U.uSMat.value; m.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1); m.multiply(L.projectionMatrix); m.multiply(L.matrixWorldInverse);
    // glue the shadow grid to the world so edges do not swim when the camera moves
    const n = this.Q.shadow, e = m.elements, ox = Math.round(e[12] * n) / n - e[12], oy = Math.round(e[13] * n) / n - e[13]; e[12] += ox; e[13] += oy; L.projectionMatrix.elements[12] += ox * 2; L.projectionMatrix.elements[13] += oy * 2; L.projectionMatrixInverse.copy(L.projectionMatrix).invert();
    const r = this.r; r.setRenderTarget(this.sm); r.clear(true, true, false); r.render(scene, L);
  }
  _pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.quadScene, this.quadCam); }
  _lamps() { const L = this.lamps, c = this.camera.position; if (L.length > 4) L.sort((a, b) => b[5] * b[3] - a[5] * a[3] || Math.hypot(a[0] - c.x, a[2] - c.z) - Math.hypot(b[0] - c.x, b[2] - c.z)); for (let i = 0; i < 4; i++) { const q = L[i], a = this.U.uLamp.value[i], b = this.U.uLampC.value[i]; if (q) { a.set(q[0], q[1], q[2], q[3]); const v = lin(q[4]); b.set(v[0] * q[5], v[1] * q[5], v[2] * q[5]); } else a.w = 0; } L.length = 0; }

  render(dt) {
    if (this.lost) return; if (this.stale) this._fit(); this.time += dt; this.U.uTime.value = this.time % 3600; const r = this.r, cam = this.camera; r.info.reset(); cam.updateMatrixWorld(); this.U.uCam.value.copy(cam.position); this._lamps(); this.sky?.update?.(cam); this.U.uShOn.value = 1; this.U.uPortrait.value = 0;
    this.table.send(r); this._shadow(); r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(true, true, false); r.render(this.scene, cam);
    const M = this.mips, C = this.P.comp.uniforms; let bloomTex = this.black;
    if (M.length) {
      const pre = this.P.pre, dn = this.P.down, up = this.P.up; pre.uniforms.tMap.value = this.rt.texture; pre.uniforms.uPx.value.set(1 / this.rt.width, 1 / this.rt.height); this._pass(pre, M[0]); const L = M.length / 2;
      for (let i = 1; i < L; i++) { const s = M[(i - 1) * 2]; dn.uniforms.tMap.value = s.texture; dn.uniforms.uPx.value.set(1 / s.width, 1 / s.height); this._pass(dn, M[i * 2]); }
      let cur = M[(L - 1) * 2]; for (let i = L - 2; i >= 0; i--) { up.uniforms.tMap.value = cur.texture; up.uniforms.tAdd.value = M[i * 2].texture; up.uniforms.uK.value = 0.85; up.uniforms.uPx.value.set(1 / cur.width, 1 / cur.height); this._pass(up, M[i * 2 + 1]); cur = M[i * 2 + 1]; } bloomTex = cur.texture;
    }
    C.uDofK.value = 0; if (this.rtB && (this.dofAmt > 0.02 || this.fresh)) { const D = C.uDof.value; D.set(this.focus, this.focusR, 0, 0); const a = this.P.coc, b = this.P.blur; a.uniforms.tMap.value = this.rt.texture; a.uniforms.uPx.value.set(1 / this.rt.width, 1 / this.rt.height); this._pass(a, this.rtB[0]); b.uniforms.tMap.value = this.rtB[0].texture; b.uniforms.uPx.value.set(1 / this.rtB[0].width, 1 / this.rtB[0].height).multiplyScalar(this.rtB[0].height / 240); this._pass(b, this.rtB[1]); C.tBlur.value = this.rtB[1].texture; C.uDofK.value = this.dofAmt; }
    const wv = C.uWave.value, p = v3(); for (let i = 0; i < 4; i++) { const w = this.waves[i]; if (!w) { wv[i].w = 0; continue; } w.t += dt * 1.9; p.copy(w.p).project(cam); const e = 1 - w.t; wv[i].set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, w.t * 0.34 * (0.6 + w.k * 0.6), Math.max(0, e * e * 0.028 * w.k)); } this.waves = this.waves.filter((w) => w.t < 1);
    this.flash = Math.max(0, this.flash - dt * 3.2); C.uFlash.value.set(this.flashCol[0], this.flashCol[1], this.flashCol[2], clamp(this.flash) * 0.75); C.uDim.value.set(this.dimCol[0], this.dimCol[1], this.dimCol[2], clamp(this.dim)); this.ab = Math.max(0, this.ab - dt * 0.05); C.uAb.value = this.ab; C.tScene.value = this.rt.texture; C.tBloom.value = bloomTex; C.uBloom.value = this.bloomK; this._pass(this.P.comp, null); if (this.top.children.length) this.r.render(this.top, cam); if (this.fresh) this.fresh--;
  }

  // One model alone, on glass. Cards, album and upgrade pictures are all taken here.
  // o: path, size [w,h] or number, yaw, el (camera height angle), t, pose(pose, b, v), zoom, cy, theme, skin, far (the version for a distance)
  portrait(id, o = {}) {
    const m = this.models.get(id), W = Array.isArray(o.size) ? o.size[0] : o.size || 256, H = Array.isArray(o.size) ? o.size[1] : o.size || 256, out = o.canvas || document.createElement('canvas'); if (out.width !== W) out.width = W; if (out.height !== H) out.height = H; if (!m || this.lost) return out;
    const L = this.look(id, o.path || '', o.skin, o.hide), v = L.v, pose = new Pose(v.n), fx = new Fx(); fx.row = L.row; o.pose?.(pose, v.b, v, fx); pose.bend(v); const stride = (HEAD + v.n * 3) * 4, data = new Float32Array(stride); writeActor(data, 0, v, pose, 0, 0, 0, o.yaw ?? 0.42, 1, fx); const tex = table(data);
    const far = o.far ? 1 : 0, g = geometry(v, far); g.instanceCount = 1; const bx = m.box, keep = this.theme, st = { ...this.saveU() }; this.setTheme({ ...STUDIO, ...(o.theme || {}) }); this.U.uShOn.value = 1; this.U.uPortrait.value = 1; for (let i = 0; i < 4; i++) this.U.uLamp.value[i].w = 0;
    const un = { ...this.U, uBones: u(tex), uBase: u(0), uStep: u(stride / 4), uPal: u(this.pal.tex), uBox0: u(v3(bx[0], bx[1], bx[2])), uBoxS: u(v3(bx[3] - bx[0], bx[4] - bx[1], bx[5] - bx[2])) }, sc = new T.Scene(), mt = this.mat('actor', S.actorVS, S.actorFS, un), q = new T.Mesh(g, mt); q.frustumCulled = false; sc.add(q); let sh = []; if (v.g0) { const gg = geometry(v, 2 + far); gg.instanceCount = 1; const k = new T.Mesh(gg, this.mat('glass', S.actorVS, S.actorFS, un, glassy(true))); k.frustumCulled = false; k.renderOrder = 6; const z = new T.Mesh(gg, this.mat('veil', S.actorVS, S.actorFS, un, veil())); z.frustumCulled = false; z.renderOrder = 5; sc.add(k, z); sh.push(k, z); }
    if (v['f' + far] && o.fur !== 0) { const K = o.fur || 24, gg = geometry(v, 4 + far), k = new T.Mesh(gg, this.mat('fur', S.actorVS, S.actorFS, { ...un, uShells: u(K) }, coat())); gg.instanceCount = K; k.frustumCulled = false; k.renderOrder = 2; sc.add(k); sh.push(k); }
    const fov = 22, tan = Math.tan((fov * Math.PI) / 360), hi = v.hi, lo = v.lo, asp = W / H, hh = (hi[1] - lo[1]) / 2, ww = Math.max(hi[0] - lo[0], (hi[2] - lo[2]) * 0.8) / 2, R = o.R ?? Math.max(hh, ww / asp) * 1.12, cy = o.cy ?? (hi[1] + lo[1]) / 2, dist = R / tan / (o.zoom || 1), el = o.el ?? 0.16, cam = new T.PerspectiveCamera(fov, asp, 0.05, 80); cam.position.set(o.cx || 0, cy + Math.sin(el) * dist, Math.cos(el) * dist); cam.lookAt(o.cx || 0, cy, 0); cam.updateMatrixWorld(); this.U.uCam.value.copy(cam.position);
    const shs = new T.Scene(), sm = this.mat('actorS', S.actorShadowVS, S.shadowFS, un, { side: T.BackSide, colorWrite: false }), sg = geometry(v, 0), sq = new T.Mesh((sg.instanceCount = 1, sg), sm); sq.frustumCulled = false; shs.add(sq); this._shadow(shs, v3(0, (hi[1] + lo[1]) / 2, 0), Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * 0.62);
    const r = this.r, S2 = o.ss || 2, hd = new T.WebGLRenderTarget(W * S2, H * S2, { samples: 4, depthBuffer: true, type: this.hdr ? T.HalfFloatType : T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }), ld = new T.WebGLRenderTarget(W, H, { depthBuffer: false, type: T.UnsignedByteType }); r.setRenderTarget(hd); r.setClearColor(0, 0); r.clear(true, true, false); r.render(sc, cam);
    this.film ||= new T.ShaderMaterial(S.program({ vertexShader: S.quadVS, fragmentShader: `in vec2 vUv; uniform sampler2D tMap; layout(location=0) out vec4 oC; ${S.NEUTRAL} void main(){vec4 s=texture(tMap,vUv); vec3 c=s.a>.001?s.rgb/s.a:vec3(0.); float l=dot(c,vec3(.25,.6,.15)); c=max(vec3(0.),mix(vec3(l),c,1.08)); c=neutral(c); oC=vec4(pow(c,vec3(1./2.2))*s.a,s.a);}`, uniforms: { tMap: u(null) }, depthTest: false, depthWrite: false, blending: T.NoBlending }));
    this.film.uniforms.tMap.value = hd.texture; this._pass(this.film, ld); const px = new Uint8Array(W * H * 4); r.readRenderTargetPixels(ld, 0, 0, W, H, px); r.setRenderTarget(null); const ctx = out.getContext('2d'), img = ctx.createImageData(W, H), D = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((H - 1 - y) * W + x) * 4, d = (y * W + x) * 4, a = px[s + 3]; if (!a) continue; const k = 255 / a; D[d] = Math.min(255, px[s] * k); D[d + 1] = Math.min(255, px[s + 1] * k); D[d + 2] = Math.min(255, px[s + 2] * k); D[d + 3] = a; } ctx.putImageData(img, 0, 0);
    mt.dispose(); sm.dispose(); for (const k of sh) k.material.dispose(); g.dispose(); tex.dispose(); hd.dispose(); ld.dispose(); this.setTheme(keep); this.restoreU(st); return out;
  }
  saveU() { return { on: this.U.uShOn.value, p: this.U.uPortrait.value }; }
  restoreU(s) { this.U.uShOn.value = s.on; this.U.uPortrait.value = s.p; this.U.uCam.value.copy(this.camera.position); }
}
const hexv = (c) => { const n = parseInt(c.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
