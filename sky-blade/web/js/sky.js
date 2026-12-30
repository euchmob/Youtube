// Region atmospheres and the sky dome.
import { THREE, V, getTex, lerp, clamp, DEG, H2 } from './core.js';
import { U, COMMON } from './mat.js';

const AZ = Math.atan2(-.625, -.7806), dirEl = e => V(Math.sin(AZ) * Math.cos(e * DEG), Math.sin(e * DEG), Math.cos(AZ) * Math.cos(e * DEG));
// sun colour, ambient from above / below, fog [density, height falloff, base height, max], tint, disc [elevation, radius deg, kind], grade
export const ATMOS = {
  r1: { name: 'ערבות הדבש', fill: [0.06, 0.055, 0.05], sky: 'r1', gain: 2.7, sun: [4.3, 2.9, 1.45], ambT: [.34, .41, .52], ambB: [.30, .22, .11], fog: [.00115, .011, 26, .93], fogTint: [1, .9, .72], disc: [21, 1.5, 1], exp: .95, sat: 1.1, con: 1.06, tint: [1.03, 1, .93], shaft: .42, bloom: .5, wind: 1, motes: 'gold' },
  r2: { name: 'אגם המראות', fill: [0.115, 0.175, 0.22], sky: 'r2', gain: 1.42, sun: [.7, 1.12, 1.42], ambT: [.15, .30, .42], ambB: [.065, .14, .175], fog: [.0021, .02, 13, .95], fogTint: [.92, 1.18, 1.24], disc: [24, 2.3, 2], exp: 1.6, sat: 1.08, con: 1.04, tint: [.94, 1.02, 1.05], shaft: .5, bloom: .85, wind: .5, motes: 'firefly' },
  r3: { name: 'יער הגחלים', fill: [0.12, 0.09, 0.085], sky: 'r3', gain: 2.6, sun: [3.9, 2.05, 1.05], ambT: [.52, .40, .45], ambB: [.35, .21, .16], fog: [.0021, .009, 40, .95], fogTint: [.88, .74, .70], disc: [17, 2.6, 1], dcol: [9, 3, .7], exp: 1.08, sat: .98, con: 1.06, tint: [1.0, .98, .98], shaft: .5, bloom: .7, wind: 1.3, motes: 'ember' },
  r4: { name: 'פסגות הדממה', fill: [0.12, 0.16, 0.21], sky: 'r4', gain: 1.3, sun: [.98, 1.22, 1.65], ambT: [.2, .34, .5], ambB: [.13, .19, .28], fog: [.0017, .006, 120, .93], fogTint: [.85, .95, 1.05], disc: [30, 1.7, 2], exp: 1.3, sat: 1.05, con: 1.07, tint: [.96, 1, 1.05], shaft: .35, bloom: .8, wind: 1.6, motes: 'snow', aurora: 1 },
  r5: { name: 'עיר הלהב', fill: [0.06, 0.06, 0.065], sky: 'r5', gain: 2.7, sun: [4.6, 3.6, 2.3], ambT: [.48, .57, .70], ambB: [.40, .35, .27], fog: [.0011, .012, 120, .9], fogTint: [1, .95, .85], disc: [23, 1.6, 1], exp: .85, sat: 1.12, con: 1.06, tint: [1.012, 1, .97], shaft: .5, bloom: .6, wind: .8, motes: 'gold' },
  ed: { name: 'השחר', fill: [0.07, 0.06, 0.06], sky: 'ed', gain: 2.5, sun: [4.5, 2.7, 1.75], ambT: [.42, .44, .60], ambB: [.33, .25, .22], fog: [.00115, .010, 26, .92], fogTint: [1, .90, .84], disc: [8.5, 1.8, 1], exp: .92, sat: 1.1, con: 1.05, tint: [1.02, .99, .98], shaft: .5, bloom: .6, wind: .9, motes: 'bless' },
  en: { name: 'הלילה', fill: [0.13, 0.16, 0.22], sky: 'en', gain: 1.45, sun: [.92, 1.08, 1.5], ambT: [.17, .25, .42], ambB: [.09, .12, .19], fog: [.0013, .011, 26, .9], fogTint: [.9, .96, 1.05], disc: [38, 2.5, 2], exp: 1.32, sat: 1.06, con: 1.06, tint: [.97, 1, 1.04], shaft: .4, bloom: .85, wind: .6, motes: 'firefly' },
  rv: { name: 'הריק', fill: [0.15, 0.14, 0.24], sky: 'rv', gain: 3, sun: [1.1, .95, .85], ambT: [.13, .13, .24], ambB: [.05, .045, .08], fog: [.0035, .03, 0, .9], fogTint: [1, 1, 1], disc: [27, 0, 0], exp: 1.15, sat: 1.1, con: 1.1, tint: [1, .98, 1.04], shaft: .9, bloom: .95, wind: .4, motes: 'star' },
};
const C3 = a => new THREE.Color(a[0], a[1], a[2]);

export class Sky {
  constructor(gfx) { this.fill = V(.05, .05, .05);
    this.g = gfx; this.tex = {}; this.cur = null; this.t = 1; this.uAur = { value: 0 }; this.uDisc = { value: new THREE.Vector4(0, 1, 0, .02) }; this.uDiscC = { value: V(0, 0, 0) }; this.uKind = { value: 1 };
    const m = this.mat = new THREE.ShaderMaterial({
      uniforms: { ...U, uLights: this.uLights = { value: null }, uAur: this.uAur, uDisc: this.uDisc, uDiscC: this.uDiscC, uKind: this.uKind }, side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: /* glsl */`${COMMON} varying vec3 vD; uniform float uAur,uKind; uniform vec4 uDisc; uniform vec3 uDiscC; uniform sampler2D uLights;
        float h1(vec2 p){ ${H2} }
        float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
        vec3 sk(vec3 d){ vec2 u=skyUV(d); u.y=clamp(u.y,.012,.996); float ph=uTime/70.; float a=fract(ph),b=fract(ph+.5); float w=abs(a*2.-1.); float k=.0052*smoothstep(.05,.4,u.y);
          vec2 ua=u+vec2((a-.5)*k,0.),ub=u+vec2((b-.5)*k,0.); vec3 c=mix(textureLod(uSkyA,ua,0.).rgb,textureLod(uSkyA,ub,0.).rgb,w)*uSkyGain.x;
          if(uSkyMix>.003) c=mix(c,textureLod(uSkyB,u,0.).rgb*uSkyGain.y,uSkyMix); return c; }
        void main(){ vec3 d=normalize(vD); vec3 c=sk(d);
          if(uAur>.01&&d.y>.03) c+=texture2D(uLights,d.xz/max(length(d.xz),1e-4)*(.5-asin(min(d.y,1.))*.31830989)+.5).rgb*uAur;
          float ang=acos(clamp(dot(d,uDisc.xyz),-1.,1.)); float R=uDisc.w;
          if(R>.0001&&ang<R*9.){ float e=(1.-smoothstep(R*.94,R,ang)); vec3 rt=normalize(cross(vec3(0,1,0),uDisc.xyz)),up=cross(uDisc.xyz,rt); vec2 q=vec2(dot(d,rt),dot(d,up))/R; vec3 dc=uDiscC;
            if(uKind>1.5){ float m=n2(q*2.3+4.)*.55+n2(q*5.1+9.)*.3+n2(q*11.)*.15; dc*=.42+.95*smoothstep(.2,.78,m); dc*=.72+.28*sqrt(max(1.-dot(q,q),0.)); }
            c=mix(c,dc,e); c+=uDiscC*exp(-max(ang-R,0.)/R*1.6)*(uKind>1.5?.07:.16); }
          gl_FragColor=vec4(c,0.); }`,
    });
    const s = this.mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 24), m); s.frustumCulled = false; s.renderOrder = 50; s.layers.enable(3); gfx.scene.add(s);
  }
  /** the northern lights are painted on a small round picture of the whole sky, a strip of it every frame, each time at slightly other heights that melt into the ones before: they move slowly, and a phone cannot work them out anew for every dot */
  mkLights() {
    const g = this.g; this.lit = new THREE.WebGLRenderTarget(512, 512, { type: g.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false }); this.lit.scissorTest = true; this.li = this.lj = 0; this.uLights.value = this.lit.texture;
      this.mLit = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uJ: { value: new THREE.Vector2(0, 1) } }, depthTest: false, depthWrite: false, transparent: true, vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: /* glsl */`varying vec2 q; uniform highp float uTime; uniform vec2 uJ; float h1(vec2 p){ ${H2} } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
        void main(){ float m=length(q),e=(1.-m)*1.57079633; vec3 a=vec3(0.); if(e>.02){ float dy=sin(e); vec2 b=q/max(m,1e-4)*cos(e)/(dy+.16)*.62; for(int i=0;i<16;i++){ float f=(float(i)+uJ.x)/16.; vec2 p=b*(1.+f*1.5)+vec2(uTime*.006,uTime*.003); float r=n2(p*1.3+vec2(n2(p*.8+uTime*.02)*2.2,0.)); float band=pow(max(1.-abs(r*2.-1.),0.),9.); float fine=.55+.45*n2(p*13.+uTime*.12); vec3 tc=mix(vec3(.12,1.,.5),vec3(.5,.22,1.),smoothstep(.1,.95,f)); a+=tc*band*fine*exp(-f*1.9); }
          a*=.100625*smoothstep(.03,.24,dy)*(1.-smoothstep(.62,.98,dy)); } gl_FragColor=vec4(a,uJ.y); }` });
    return new THREE.Mesh(g.fsMesh.geometry, this.mLit);
  }
  lights() {
    const g = this.g, N = 512, R = 8; if (!this.lit) this.mkLights();
    const go = (n, w) => { for (let k = 0; k < n; k++) { if (!(this.li = (this.li + 1) % R)) this.lj = (this.lj + .381966) % 1; this.lit.scissor.set(0, this.li * N / R, N, N / R); this.mLit.uniforms.uJ.value.set(this.lj, w); g.fs(this.mLit, this.lit); } };
    if (this.lon) go(1, .16); else { this.lon = true; go(R, 1); go(R, .5); } g.r.setRenderTarget(null);
  }
  /** after the story ends, one sky covers every land */
  atm(id) { return ATMOS[this.mood && id !== 'rv' ? this.mood : id]; }
  setMood(m, id = this.id, secs = 0) { this.mood = m; this.want = null; return this.set(id, secs); }
  /** the file, and unless told otherwise its place on the graphics card */
  async loadSky(id, up = true) {
    const k = this.atm(id).sky; const t = await (this.tex[k] ||= getTex(`assets/sky/${k}.webp`, { srgb: true, clampT: true, aniso: 1 }).then(t => {
      const w = this.g.q.sky; if (t.image.width > w) { const c = document.createElement('canvas'); c.width = w; c.height = Math.round(t.image.height * w / t.image.width); c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; }
      return t;
    }, e => { delete this.tex[k]; throw e; })); if (up) this.g.r.initTexture(t); return t;
  }
  /** a sky weighs 28 MB there, so only the last ones stay; the files are kept */
  trim(k) { this.ord = [k, ...(this.ord || []).filter(x => x !== k)]; for (const x of this.ord.splice(this.g.q.name === 'high' ? 3 : 2)) this.tex[x]?.then(t => t.dispose(), () => { }); }
  /** cross-fade to a region. secs = 0 switches at once */
  async set(id, secs = 5) {
    if (this.want === id) return; this.want = id; let a = this.atm(id), tex; try { tex = await this.loadSky(id); } catch (e) { if (!this.cur) throw e; } if (this.want !== id) return; if (!tex) { tex = U.uSkyA.value; a = { ...a, sky: this.cur.sky, gain: this.cur.gain }; setTimeout(() => { if (this.want === id) { this.want = null; this.set(id, 4); } }, 12000); } // no network: the light changes now, the clouds later
    if (!this.cur || secs <= 0) { this.snap(a, tex); this.id = id; return; }
    if (this.next) this.snap(this.next.a, this.next.tex);
    this.from = this.state(); this.next = { a, tex, id }; U.uSkyB.value = tex; U.uSkyGain.value.y = a.gain; this.t = 0; this.secs = secs; this.id = id;
  }
  state() { const p = this.g.post; return { sun: U.uSunCol.value.clone(), ambT: U.uAmbT.value.clone(), ambB: U.uAmbB.value.clone(), fog: U.uFog.value.clone(), fogTint: U.uFogTint.value.clone(), exp: p.exposure, sat: p.sat, con: p.contrast, tint: p.tint.clone(), shaft: p.shaft, bloom: p.bloom, wind: U.uWind.value.z, aur: this.uAur.value, dir: (this.g.shaftDir || dirEl(21)).clone(), R: this.uDisc.value.w, dc: this.uDiscC.value.clone(), fill: this.fill.clone() }; }
  static target(a) { const k = a.dcol || (a.disc[2] === 1) ? a.dcol || [a.sun[0] * 5, a.sun[1] * 5, a.sun[2] * 5] : [a.sun[0] * 1.5, a.sun[1] * 1.35, a.sun[2] * 1.2]; return { sun: C3(a.sun), ambT: C3(a.ambT), ambB: C3(a.ambB), fog: new THREE.Vector4(...a.fog), fogTint: C3(a.fogTint), exp: a.exp, sat: a.sat, con: a.con, tint: C3(a.tint), shaft: a.shaft, bloom: a.bloom, wind: a.wind, aur: a.aurora || 0, dir: dirEl(a.disc[0]), R: a.disc[1] * DEG, dc: V(...k), fill: V(...a.fill) }; }
  apply(A, B, t) {
    const p = this.g.post; U.uSunCol.value.lerpColors(A.sun, B.sun, t); U.uAmbT.value.lerpColors(A.ambT, B.ambT, t); U.uAmbB.value.lerpColors(A.ambB, B.ambB, t); U.uFog.value.lerpVectors(A.fog, B.fog, t); U.uFogTint.value.lerpColors(A.fogTint, B.fogTint, t);
    this.fill.lerpVectors(A.fill, B.fill, t); p.exposure = lerp(A.exp, B.exp, t); p.sat = lerp(A.sat, B.sat, t); p.contrast = lerp(A.con, B.con, t); p.tint.lerpColors(A.tint, B.tint, t); p.shaft = lerp(A.shaft, B.shaft, t); p.bloom = lerp(A.bloom, B.bloom, t); U.uWind.value.z = lerp(A.wind, B.wind, t); this.uAur.value = lerp(A.aur, B.aur, t);
    const d = A.dir.clone().lerp(B.dir, t).normalize(); this.g.shaftDir = d; const k = t < .5 ? 1 - t * 2 : t * 2 - 1; this.uDisc.value.set(d.x, d.y, d.z, (t < .5 ? A.R : B.R)); this.uDiscC.value.copy(t < .5 ? A.dc : B.dc).multiplyScalar(k); if (this.next) this.uKind.value = t < .5 ? this.kindA : this.next.a.disc[2];
  }
  snap(a, tex) { this.cur = a; U.uSkyA.value = tex; U.uSkyB.value = tex; U.uSkyGain.value.set(a.gain, a.gain); U.uSkyMix.value = 0; this.next = null; this.kindA = a.disc[2]; this.uKind.value = a.disc[2]; const s = Sky.target(a); this.apply(s, s, 1); this.t = 1; this.trim(a.sky); }
  update(dt) {
    if (this.next) { this.t = Math.min(1, this.t + dt / this.secs); const k = this.t * this.t * (3 - 2 * this.t); this.apply(this.from, Sky.target(this.next.a), k); U.uSkyMix.value = k; if (this.t >= 1) this.snap(this.next.a, this.next.tex); }
    if (this.uAur.value > .01) this.lights(); else this.lon = false;
    this.mesh.position.set(0, 0, 0);
  }
}
