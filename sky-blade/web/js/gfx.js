// Renderer: HDR target, two shadow cascades, bloom, light shafts, colour grading, adaptive resolution.
import { THREE, clamp, lerp, V } from './core.js';
import { U } from './mat.js';

export const QUALITY = {
  low: { name: 'low', px: .62, maxH: 520, msaa: 0, shA: 768, shB: 1024, grass: .4, far: .6, shafts: false, mirror: .22, mirR: 60, sky: 2048, leaf: .6 },
  med: { name: 'med', px: .8, maxH: 720, msaa: 2, shA: 1024, shB: 1536, grass: .7, far: .85, shafts: true, mirror: .33, mirR: 90, sky: 4096, leaf: .8 },
  high: { name: 'high', px: 1, maxH: 980, msaa: 4, shA: 1536, shB: 2048, grass: 1, far: 1, shafts: true, mirror: .5, mirR: 130, sky: 4096, leaf: 1 },
};
const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const pass = (fs, un, o = {}) => new THREE.ShaderMaterial({ uniforms: un, vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, depthTest: false, depthWrite: false, ...o });
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));

export class Gfx {
  constructor(canvas, qname = 'high') {
    this.canvas = canvas; this.q = QUALITY[qname] || QUALITY.high; this.scale = 1; this.auto = true;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' });
    r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false; r.shadowMap.enabled = false;
    this.hdr = !!(r.extensions.get('EXT_color_buffer_float') || r.extensions.get('EXT_color_buffer_half_float'));
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false;
    this.cam = new THREE.PerspectiveCamera(58, 1, .12, 3200); this.scene.add(this.cam);
    this.fsScene = new THREE.Scene(); this.fsMesh = new THREE.Mesh(tri, null); this.fsMesh.frustumCulled = false; this.fsScene.add(this.fsMesh); this.fsCam = new THREE.Camera();
    // cascades
    this.sunDir = U.uSunDir.value; this.shA = this.mkShadow(this.q.shA); this.shB = this.mkShadow(this.q.shB);
    this.camA = new THREE.OrthographicCamera(-23, 23, 23, -23, 1, 160); this.camB = new THREE.OrthographicCamera(-300, 300, 300, -300, 1, 1500); this.camA.layers.set(1); this.camB.layers.set(2);
    this.bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); this.farAt = V(1e9, 0, 0); this.focus = V(); this.farDirty = true;
    this.post = { exposure: 1, bloom: .55, shaft: .5, sat: 1, contrast: 1.04, tint: new THREE.Color(1, 1, 1), lift: new THREE.Color(0, 0, 0), vig: .32, flash: 0, flashCol: new THREE.Color(1, 1, 1), desat: 0, fade: 0, hurt: 0, grain: .022, warp: 0 };
    this.mk(); this.resize(); this.ft = 16; this.badT = 0; this.goodT = 0; this.mirrors = [];
  }
  mkShadow(s) {
    const rt = new THREE.WebGLRenderTarget(s, s, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, stencilBuffer: false });
    const d = rt.depthTexture = new THREE.DepthTexture(s, s, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; d.format = THREE.DepthFormat; return rt;
  }
  mk() {
    const t = () => ({ value: null }), v2 = () => ({ value: new THREE.Vector2() });
    this.mDown = pass(`uniform sampler2D t; uniform vec2 px; uniform float first; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; vec3 a=texture2D(t,vUv+px*vec2(-1,-1)).rgb,b=texture2D(t,vUv+px*vec2(1,-1)).rgb,d=texture2D(t,vUv+px*vec2(-1,1)).rgb,e=texture2D(t,vUv+px*vec2(1,1)).rgb; c=(c+a+b+d+e)/8.; if(first>.5){ if(!(c.r+c.g+c.b<4e4)) c=vec3(0.); c=clamp(c,vec3(0.),vec3(24.)); float l=max(c.r,max(c.g,c.b)); float k=max(l-.85,0.); k=k*k/(k+.6); c*=k/max(l,1e-4); } gl_FragColor=vec4(c,1.); }`, { t: t(), px: v2(), first: { value: 0 } });
    this.mUp = pass(`uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=texture2D(t,vUv+px*vec2(-2,0)).rgb+texture2D(t,vUv+px*vec2(2,0)).rgb+texture2D(t,vUv+px*vec2(0,2)).rgb+texture2D(t,vUv+px*vec2(0,-2)).rgb+2.*(texture2D(t,vUv+px*vec2(-1,1)).rgb+texture2D(t,vUv+px*vec2(1,1)).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,-1)).rgb); gl_FragColor=vec4(c/12.*k,1.); }`, { t: t(), px: v2(), k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.mMask = pass(`uniform sampler2D t; uniform vec2 sun; uniform float asp; void main(){ vec4 c=texture2D(t,vUv); if(!(c.r+c.g+c.b<4e4)) c=vec4(0.,0.,0.,1.); c.rgb=max(c.rgb,0.); vec2 d=(vUv-sun)*vec2(asp,1.); float g=exp(-dot(d,d)*3.2); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(min(c.rgb,vec3(6.))*clamp(1.-c.a,0.,1.)*g*smoothstep(.35,1.6,l),1.); }`, { t: t(), sun: v2(), asp: { value: 1 } });
    this.mShaft = pass(`uniform sampler2D t; uniform vec2 sun; uniform float len; void main(){ vec2 d=(sun-vUv)*len/9.; vec2 u=vUv; vec3 c=vec3(0.); float w=1.,s=0.; for(int i=0;i<9;i++){ c+=texture2D(t,u).rgb*w; s+=w; w*=.93; u+=d; } gl_FragColor=vec4(c/s,1.); }`, { t: t(), sun: v2(), len: { value: 1 } });
    this.mOut = pass(/* glsl */`
      uniform sampler2D t,tb,ts; uniform vec4 p0,p1,p2; uniform vec3 tint,lift,flashCol; uniform float time,shaft,warp; uniform vec2 px;
      vec3 aces(vec3 x){ mat3 m1=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777); mat3 m2=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=m1*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(m2*x,0.,1.); }
      void main(){
        vec2 u=vUv; if(warp>.001){ vec2 d=u-.5; u=.5+d*(1.-warp*.12*(1.-dot(d,d)*2.)); }
        vec3 c=texture2D(t,u).rgb;
        // light sharpening keeps dynamic resolution crisp
        vec3 nb=texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb; vec3 sh=c+(c-nb*.25)*.32; c=clamp(sh,min(c,nb*.25)*.75,max(c,nb*.25)*1.3);
        c+=texture2D(tb,u).rgb*p0.y; if(shaft>.001) c+=texture2D(ts,u).rgb*shaft;
        c*=p0.x*tint; float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,p0.z),0.); c=c*(1.+lift*0.)+lift*.06*(1.-smoothstep(0.,.6,l));
        c=aces(c*1.32); c=pow(c,vec3(1./2.2));
        c=mix(vec3(.5),c,p0.w); vec2 q=vUv-.5; float vg=dot(q,q); c*=1.-vg*p1.x*1.9;
        float g=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(g)*vec3(.86,.9,1.),p1.z); c=mix(c,vec3(.55,.02,.01)*(.4+g),p2.x*smoothstep(.06,.5,vg));
        c=mix(c,flashCol,p1.y); float n=fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453); c+=(n-.5)*p2.y; c*=1.-p1.w; gl_FragColor=vec4(c,1.); }`,
      { t: t(), tb: t(), ts: t(), p0: { value: new THREE.Vector4() }, p1: { value: new THREE.Vector4() }, p2: { value: new THREE.Vector4() }, tint: { value: this.post.tint }, lift: { value: this.post.lift }, flashCol: { value: this.post.flashCol }, time: { value: 0 }, shaft: { value: 0 }, warp: { value: 0 }, px: v2() });
  }
  /** the soft far and near of a real lens, for photographs only: a gather over a spiral, then the sharp picture laid back on top */
  mkSoft() {
    const t = () => ({ value: null }), Z = 'uniform sampler2D td; uniform vec4 k; uniform vec2 nf; float Z(vec2 u){ float d=texture2D(td,u).r; return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); } float C(float z){ float c=1.-k.x/z; return clamp(sign(c)*max(abs(c)-.06,0.)*k.y,-1.,1.); } '; const k = this.softK = { value: new THREE.Vector4(5, 1, .02, 1) }, nf = { value: new THREE.Vector2(this.cam.near, this.cam.far) };
    this.mSoft = pass(Z + `uniform sampler2D t; void main(){ float z0=Z(vUv), c0=abs(C(z0)); vec3 e=texture2D(t,vUv).rgb; if(!(e.r+e.g+e.b<4e4)) e=vec3(0.); vec3 s=min(e,vec3(12.))*.02; float w=.02, nr=0.; for(int i=0;i<80;i++){ float r=sqrt((float(i)+.5)/80.), a=float(i)*2.39996323; vec2 u=vUv+vec2(cos(a)/k.w,sin(a))*r*k.z; vec3 c=texture2D(t,u).rgb; if(!(c.r+c.g+c.b<4e4)) c=vec3(0.); float z=Z(u), q=C(z), b=abs(q); if(z>z0) b=min(b,c0*1.3); float m=smoothstep(r-.1,r+.1,b); s+=min(c,vec3(12.))*m; w+=m; if(q<0.&&z<z0) nr+=m; } gl_FragColor=vec4(s/w,clamp(nr/80.*2.4,0.,1.)); }`, { t: t(), td: t(), k, nf });
    this.mLay = pass(Z + `uniform sampler2D t,tb; void main(){ vec4 a=texture2D(t,vUv), b=texture2D(tb,vUv); float m=max(smoothstep(.03,.28,abs(C(Z(vUv)))),b.a); gl_FragColor=vec4(mix(a.rgb,b.rgb,m),a.a); }`, { t: t(), tb: t(), td: t(), k, nf });
  }
  setSoft(v) { if (!!v === !!this.soft) return; if (v && !this.mSoft) this.mkSoft(); this.soft = !!v; this.resize(true); }
  setQuality(name) {
    const q = QUALITY[name]; if (!q || q === this.q) return; this.q = q; this.scale = 1;
    this.shA.dispose(); this.shA.depthTexture.dispose(); this.shB.dispose(); this.shB.depthTexture.dispose(); this.shA = this.mkShadow(q.shA); this.shB = this.mkShadow(q.shB); this.farDirty = true; this.resize(true); this.onquality?.(q);
  }
  resize(force) {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 3);
    const short = Math.min(w, h) * dpr; const outK = Math.min(1, 1440 / short); // canvas itself
    const ow = Math.max(2, Math.round(w * dpr * outK)), oh = Math.max(2, Math.round(h * dpr * outK));
    const k = Math.min(this.q.px, this.q.maxH / Math.min(ow, oh)) * this.scale;
    const rw = Math.max(2, Math.round(ow * k / 2) * 2), rh = Math.max(2, Math.round(oh * k / 2) * 2);
    if (!force && this.ow === ow && this.oh === oh && this.rw === rw && this.rh === rh) return;
    if (this.ow !== ow || this.oh !== oh) { this.r.setPixelRatio(1); this.r.setSize(ow, oh, false); this.ow = ow; this.oh = oh; }
    this.rw = rw; this.rh = rh; this.cssW = w; this.cssH = h;
    this.rt?.dispose(); this.b?.forEach(x => x.dispose()); this.s1?.dispose(); this.s2?.dispose();
    const type = this.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, o = { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, stencilBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(rw, rh, { ...o, samples: this.q.msaa, depthBuffer: true });
    this.f1?.dispose(); this.f2?.dispose(); this.f1 = this.f2 = null; if (this.soft) { const d = this.rt.depthTexture = new THREE.DepthTexture(rw, rh, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; this.f1 = new THREE.WebGLRenderTarget(rw >> 1, rh >> 1, { ...o, depthBuffer: false }); this.f2 = new THREE.WebGLRenderTarget(rw, rh, { ...o, depthBuffer: false }); }
    this.b = []; let bw = rw, bh = rh; for (let i = 0; i < 6; i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); this.b.push(new THREE.WebGLRenderTarget(bw, bh, { ...o, depthBuffer: false })); }
    this.s1 = new THREE.WebGLRenderTarget(Math.max(2, rw >> 2), Math.max(2, rh >> 2), { ...o, depthBuffer: false }); this.s2 = this.s1.clone();
    this.cam.aspect = w / h; this.onresize?.(w, h);
  }
  fs(mat, target) { this.fsMesh.material = mat; this.r.setRenderTarget(target || null); this.r.render(this.fsScene, this.fsCam); }
  aimShadow(cam, c, size, res) { // snap the light camera to whole texels
    const d = this.sunDir, dist = cam === this.camA ? 70 : 700; cam.position.copy(d).multiplyScalar(dist).add(c); cam.up.set(0, 1, 0); cam.lookAt(c); cam.updateMatrixWorld(true);
    const inv = cam.matrixWorldInverse.copy(cam.matrixWorld).invert(), p = V(0, 0, 0).applyMatrix4(inv), t = size * 2 / res, ox = p.x - Math.round(p.x / t) * t, oy = p.y - Math.round(p.y / t) * t;
    cam.position.add(V(ox, oy, 0).transformDirection(cam.matrixWorld).multiplyScalar(Math.hypot(ox, oy))); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
    return new THREE.Matrix4().multiplyMatrices(this.bias, cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }
  shadows() {
    const r = this.r, k = U.uShK.value; k.set(1, 1, 1 / this.q.shA, 1 / this.q.shB);
    if (this.farDirty || Math.hypot(this.focus.x - this.farAt.x, this.focus.z - this.farAt.z) > 45) {
      this.farDirty = false; this.farAt.copy(this.focus); const c = this.focus.clone(); U.uShBM.value.copy(this.aimShadow(this.camB, c, 300, this.q.shB)); this.onfar?.(c);
      r.setRenderTarget(this.shB); r.clear(true, true, false); this.scene.updateMatrixWorld(); r.render(this.scene, this.camB); this.farDone?.();
    }
    const c = this.focus.clone(); const f = this.cam.getWorldDirection(V()); c.x += f.x * 11; c.z += f.z * 11; U.uShAM.value.copy(this.aimShadow(this.camA, c, 23, this.q.shA));
    { const e = U.uShAM.value.elements, q = (i, k) => [e[i] * k, e[i + 4] * k, e[i + 8] * k], l = i => e[i] ** 2 + e[i + 4] ** 2 + e[i + 8] ** 2, z = Math.sqrt(l(2)); U.uShN.value.set(...q(0, z / l(0)), ...q(1, z / l(1)), ...q(2, 1 / z)); } // how the depth of a surface changes across the shadow picture
    r.setRenderTarget(this.shA); r.clear(true, true, false); r.render(this.scene, this.camA);
    U.uShA.value = this.shA.depthTexture; U.uShB.value = this.shB.depthTexture;
  }
  sunScreen(dir) { const p = dir.clone().multiplyScalar(1000).add(this.cam.position).project(this.cam); const f = this.cam.getWorldDirection(V()).dot(dir); return { x: p.x * .5 + .5, y: p.y * .5 + .5, f }; }
  render(dt, time) {
    const r = this.r, p = this.post; r.info.reset(); this.scene.updateMatrixWorld(); this.cam.updateMatrixWorld(true);
    this.shadows();
    for (const m of this.mirrors) m.update(this);
    r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(true, true, false); r.render(this.scene, this.cam);
    // bloom
    let pic = this.rt.texture; if (this.f1) { const a = this.mSoft.uniforms, b = this.mLay.uniforms; this.softK.value.w = this.cam.aspect; a.t.value = b.t.value = pic; a.td.value = b.td.value = this.rt.depthTexture; this.fs(this.mSoft, this.f1); b.tb.value = this.f1.texture; this.fs(this.mLay, this.f2); pic = this.f2.texture; }
    const D = this.mDown.uniforms, Up = this.mUp.uniforms; let src = pic, sw = this.rw, sh = this.rh;
    for (let i = 0; i < this.b.length; i++) { D.t.value = src; D.px.value.set(1 / sw, 1 / sh); D.first.value = i ? 0 : 1; this.fs(this.mDown, this.b[i]); src = this.b[i].texture; sw = this.b[i].width; sh = this.b[i].height; }
    for (let i = this.b.length - 1; i > 0; i--) { Up.t.value = this.b[i].texture; Up.px.value.set(.5 / this.b[i].width, .5 / this.b[i].height); Up.k.value = .92; this.fs(this.mUp, this.b[i - 1]); }
    // light shafts
    const s = this.sunScreen(this.shaftDir || this.sunDir); let sk = 0;
    if (this.q.shafts && p.shaft > .01 && s.f > .05) {
      const e = Math.max(Math.abs(s.x - .5), Math.abs(s.y - .5)); sk = p.shaft * clamp(1.75 - e * 1.15) * clamp(s.f * 2.5);
      if (sk > .01) { const m = this.mMask.uniforms; m.t.value = pic; m.sun.value.set(s.x, s.y); m.asp.value = this.cam.aspect; this.fs(this.mMask, this.s1); const h = this.mShaft.uniforms; h.sun.value.set(s.x, s.y); h.t.value = this.s1.texture; h.len.value = .22; this.fs(this.mShaft, this.s2); h.t.value = this.s2.texture; h.len.value = .8; this.fs(this.mShaft, this.s1); }
    }
    const o = this.mOut.uniforms; o.t.value = pic; o.tb.value = this.b[0].texture; o.ts.value = this.s1.texture; o.shaft.value = sk; o.px.value.set(1 / this.rw, 1 / this.rh);
    o.p0.value.set(p.exposure, p.bloom * .32, p.sat, p.contrast); o.p1.value.set(p.vig, p.flash, p.desat, p.fade); o.p2.value.set(p.hurt, p.grain, 0, 0); o.time.value = time; o.warp.value = p.warp; this.fs(this.mOut, null);
  }
  adapt(ms) { // keep the frame rate: drop the render resolution in small steps, climb back slowly
    if (ms > 250) return; this.ft = lerp(this.ft, ms, .06); const L = this.log ||= { n: 0, ms: 0, bad: 0 }; L.n++; L.ms += ms; if (ms > 50) L.bad++; if (!this.auto) return;
    if (this.cap && this.ft < 26) this.cap = false; // cap: a battery saver holds 30 frames a second whatever is drawn
    if (this.ft > (this.cap ? 41 : 25)) { this.badT += ms; this.goodT = 0; } else if (this.ft < (this.cap ? 36 : 18.2)) { this.goodT += ms; this.badT = 0; } else { this.badT *= .9; this.goodT *= .9; }
    if (this.badT > 1100) {
      this.badT = 0; if (this.scale > .5) { this.scale = Math.max(.5, this.scale - (this.ft > 38 ? .16 : .08)); this.resize(); this.capT = performance.now(); }
      else if (!this.cap && Math.abs(this.ft - 33.4) < 1.6) { this.cap = true; this.scale = 1; this.resize(); } else this.onslow?.();
    } else if (this.goodT > 9000 && this.scale < 1 && performance.now() - (this.capT || 0) > 25000) { this.scale = Math.min(1, this.scale + .06); this.goodT = 0; this.resize(); }
  }
}
/** adds a depth-only twin so that a mesh casts shadows. near = every frame around the player, far = static cascade */
export function caster(m, near = true, far = false) {
  const d = m.material.userData.depth; if (!d) return null; let t;
  if (m.isInstancedMesh) { t = new THREE.InstancedMesh(m.geometry, d, 1); t.instanceMatrix = m.instanceMatrix; t.count = m.count; t.boundingSphere = m.boundingSphere; }
  else if (m.isSkinnedMesh) { t = new THREE.SkinnedMesh(m.geometry, d); t.bindMode = m.bindMode; t.boundingSphere = m.boundingSphere; t.bind(m.skeleton, m.bindMatrix); }
  else t = new THREE.Mesh(m.geometry, d);
  t.layers.disableAll(); if (near) t.layers.enable(1); if (far) t.layers.enable(2); t.frustumCulled = m.frustumCulled; t.matrixAutoUpdate = false; m.add(t); m.userData.twin = t; return t;
}
