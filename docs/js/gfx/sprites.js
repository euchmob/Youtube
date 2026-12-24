// Figures made of dots. Every one is a flat card that stands in the island: it turns to the eye, takes the light of the place and throws a real shadow.
// The dots are painted by hand in art/px and packed by art/px/bake.cjs: a sheet of colour numbers, a few palettes, and which picture belongs to which moment.
import * as T from '../vendor/three.js';
import { LIGHT } from './shaders.js';
import { Fx } from './actors.js';
import { table, CELL } from './table.js';

export const DOT = 0.0138, CELLS = 9; // one dot in the world; cells of numbers for one copy
const LEAN = 0.86, { sin, cos, abs, max, min } = Math, u = (value) => ({ value });

export class PixelModel {
  constructor(h, data) { this.h = h; this.id = h.id; this.px = 1; this.data = data; this.box = [0, 0, 0, 0, 0, 0]; this.forms = new Map(); const L = h.f, n = L.length / 7; this.off = new Uint32Array(n); for (let i = 0, o = 0; i < n; i++) { this.off[i] = o; o += L[i * 7] * L[i * 7 + 1]; } }
  // one look: a path of upgrades for a hero, a mark (what it lost, how it feels) for the others
  form(path = '', tag = '') {
    const F = this.h.forms, w = tag[0] === 'w' ? tag.slice(1) : tag, key = F[path] && path ? path : F[w] ? w : ''; let v = this.forms.get(key); if (v) return v; const f = F[key], q = f[0] * 7, L = this.h.f, x0 = L[q + 2] * DOT, x1 = (L[q + 2] + L[q]) * DOT, top = L[q + 3] * DOT;
    v = { model: this, px: 1, path: key, f, n: 1, b: { body: 1 }, lo: [x0, 0, -0.2], hi: [x1, top, 0.2], mz: this.h.mz?.[key] }; this.forms.set(key, v); return v;
  }
  variant(path) { return this.form(path); }
  paints() { return []; }
  // the sheet on the graphics card: one byte a dot, and the palettes next to it
  sheet() {
    if (this.tx) return this.tx; const { W, H, f, pals } = this.h, S = new Uint8Array(W * H), D = this.data, n = this.off.length; for (let i = 0; i < n; i++) { const o = i * 7, w = f[o], h = f[o + 1], x = f[o + 5], y = f[o + 6]; let s = this.off[i]; for (let j = 0; j < h; j++, s += w) S.set(D.subarray(s, s + w), (y + j) * W + x); }
    const flat = (d, w, h, format) => { const t = new T.DataTexture(d, w, h, format, T.UnsignedByteType); t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
    const P = new Uint8Array(256 * pals.length * 4); pals.forEach((s, j) => { let i = 1; for (const m of s.matchAll(/#(..)(..)(..)(\*?)/g)) P.set([parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16), m[4] ? 128 : 255], (j * 256 + i++) * 4); }); // half see-through in the table means: shines by itself
    return (this.tx = { dots: flat(S, W, H, T.RedFormat), pal: flat(P, 256, pals.length, T.RGBAFormat), n: 0 });
  }
  // held: ready for a battle even while nobody of its kind is on the island
  hold(on) { this.held = on; if (!on && this.tx && this.tx.n <= 0) this.free(); }
  drop() { if (this.tx && --this.tx.n <= 0 && !this.held) this.free(); }
  free() { this.tx.dots.dispose(); this.tx.pal.dispose(); this.tx = null; }
}

// The pose of a card. It takes the same orders as a body with bones, and does what a card can do of them: move, lean, stretch, turn like a coin
export class Flat {
  constructor() { this.flat = 1; this.nose = undefined; this.reset(); }
  reset() { this.x = this.y = this.z = this.rx = this.ry = this.rz = 0; this.sx = this.sy = 1; this.f = 0; this.who = null; this.nose = undefined; return this; }
  rot(i, x, y = 0, z = 0) { if (i === 0) { this.rx += x; this.ry += y; this.rz += z; } else if (i === 1) { this.rx += x * 0.35; this.rz += z * 0.6; } return this; }
  mov(i, x, y = 0, z = 0) { if (i === 0 || i === 1) { this.x += x; this.y += y; this.z += z; } return this; }
  scl(i, x, y = x, z = x) { if (i === 0 || i === 1) { this.sx *= (x + z) / 2; this.sy *= y; } return this; }
  hide() { return this; }
}

// ---- the programs. cells: 0 foot xyz, roll | 1 place in the sheet | 2 left, top, size of a dot | 3 flash frost burn poison | 4 tint | 5 alpha glow gray palette | 6 dissolve shock wet dark | 7 line around it | 8 seed
const VS = CELL + `
uniform highp sampler2D uInst; uniform int uBase; uniform vec3 uRt,uUp,uUz,uNr; out vec2 vUv,vD; out vec3 vP; flat out vec3 vFt; flat out vec4 vF3,vF4,vF5,vF6,vF7; flat out float vSeed;
vec4 hd(int i){return texelFetch(uInst,cell(uBase+gl_InstanceID*${CELLS}+i),0);}
void main(){
  vec4 a=hd(0),b=hd(1),c=hd(2); vF3=hd(3);vF4=hd(4);vF5=hd(5);vF6=hd(6);vF7=hd(7);vSeed=hd(8).x; vec2 q=position.xy; vUv=b.xy+q*b.zw; vD=vec2(c.x+q.x*b.z,c.y-q.y*b.w); vec2 d=vD*c.zw; float s=sin(a.w),k=cos(a.w); d=vec2(d.x*k-d.y*s,d.x*s+d.y*k); vFt=a.xyz;
  // it stands leaning to the eye, but it is as near as if it stood upright, so nothing behind it cuts into it; toes lie on the ground in front
  vec3 A=a.xyz+uRt*d.x+uUp*d.y, B=a.xyz+uRt*d.x+(d.y>0.?uUz*d.y:uNr*(-d.y))+vec3(0.,.03,0.); vP=A; vec4 p=projectionMatrix*viewMatrix*vec4(A,1.),z=projectionMatrix*viewMatrix*vec4(B,1.); p.z=(z.z/z.w-.0006)*p.w;
#ifdef SHADE
  if(vF5.x<.4||vF6.x>.5)p=vec4(2.,2.,2.,1.);
#endif
  gl_Position=p; }`;
const LOOK = `
precision highp float; uniform highp sampler2D uDots,uPal; in vec2 vUv,vD; in vec3 vP; flat in vec3 vFt; flat in vec4 vF3,vF4,vF5,vF6,vF7; flat in float vSeed;
int dot1(ivec2 p){return int(texelFetch(uDots,p,0).r*255.+.5);}
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;
const FS = LIGHT + LOOK + `
layout(location=0) out vec4 oC; uniform float uK;
// colour, how much of the dot is there, and how much of it shines by itself
void tap(ivec2 p,float w,inout vec4 c,inout float lit){ if(w<=0.)return; int i=dot1(p); if(i>0){vec4 q=texelFetch(uPal,ivec2(i,int(vF5.w+.5)),0); c+=vec4(q.rgb,1.)*w; lit+=step(q.a,.7)*w;}
  else if(vF7.w>.01&&(dot1(p+ivec2(1,0))>0||dot1(p-ivec2(1,0))>0||dot1(p+ivec2(0,1))>0||dot1(p-ivec2(0,1))>0)){float a=min(1.,vF7.w*1.15); c+=vec4(pow(min(vF7.rgb,vec3(1.5)),vec3(.4545))*a,a)*w; lit+=a*w;} }
void main(){
  // dots with clean edges at any size: only the seam between two of them is mixed
  vec2 f=max(fwidth(vUv),1e-4),i=floor(vUv+.5),w=clamp((vUv-i)/min(f,vec2(1.))+.5,0.,1.); ivec2 b=ivec2(i); vec4 t=vec4(0.); float lit=0.;
  tap(b-1,(1.-w.x)*(1.-w.y),t,lit); tap(b-ivec2(0,1),w.x*(1.-w.y),t,lit); tap(b-ivec2(1,0),(1.-w.x)*w.y,t,lit); tap(b,w.x*w.y,t,lit); if(t.a<.02)discard; lit/=t.a;
  vec2 g=floor(vD); float n=h1(g+floor(vSeed*37.)); if(vF6.x>0.&&n<vF6.x*1.06)discard;
  float al=vF5.x*t.a;
#ifdef EDGE
  if(vF5.x>.999&&t.a>=.9)discard;
#else
  if(vF5.x<=.999||t.a<.9)discard;
#endif
  vec3 c=pow(t.rgb/t.a,vec3(2.2)),em=vec3(0.); float tick=floor(uTime*10.),l;
  c=mix(c,vF4.rgb*(dot(c,vec3(.3,.6,.1))*.95+.22),vF4.a); l=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(l)*vec3(.92,.96,1.05),vF5.z);
  if(vF3.y>0.){ vec3 ice=mix(vec3(.03,.13,.36),vec3(.74,.92,1.),smoothstep(.0,.55,l)); c=mix(c,ice,vF3.y*.85); em+=vec3(.7,.9,1.)*step(.94,n)*(.5+.5*sin(uTime*3.+n*400.))*vF3.y; }
  if(vF3.w>0.){ c=mix(c,c*vec3(.55,1.05,.35)+vec3(.02,.13,.0),vF3.w*.75); em+=vec3(.25,.9,.12)*step(.955,h1(vec2(g.x+vSeed,g.y-floor(uTime*6.))))*vF3.w; }
  if(vF6.z>0.){ c*=1.-.25*vF6.z; em+=vec3(.35,.6,.9)*step(.965,h1(vec2(g.x-vSeed,g.y+floor(uTime*8.))))*vF6.z; }
  if(vF3.z>0.){ float q=h1(vec2(floor(g.x*.5)+vSeed,floor((g.y-tick*2.)*.34))),k=step(.60+g.y*.004,q)*vF3.z; c=mix(c,vec3(.25,.02,.0),k*.6); em+=mix(vec3(1.,.20,.01),vec3(1.,.62,.10),step(.8,q))*k*1.15; }
  if(vF6.y>0.){ float r=floor(g.y/3.),x0=(h1(vec2(r+vSeed,tick))-.5)*34.,x1=(h1(vec2(r+9.+vSeed,tick))-.5)*34.; em+=vec3(.65,.88,1.)*2.2*(step(abs(g.x-x0),1.)+step(abs(g.x-x1),.6))*vF6.y; }
  c*=1.+vF5.y; c*=1.-vF6.w*.75; em*=1.-vF6.w*.75;
  float sh=shadowAt(vFt+vec3(uSun.x*.5,.55,uSun.z*.5),vec3(0.,1.,0.)); vec3 wl=uSunCol+uSky; wl/=max(dot(wl,vec3(.333)),.01); vec3 L=mix(vec3(.50,.55,.78),vec3(1.05,1.02,.97),sh)*mix(vec3(1.),wl,.22); float up=clamp((vP.y-vFt.y)*1.1,0.,1.); L*=mix(vec3(.80,.86,.80),vec3(1.),smoothstep(0.,.45,up));
  vec3 lamp=vec3(0.); for(int i=0;i<4;i++){vec4 Q=uLamp[i]; if(Q.w<=0.)continue; float q=length(Q.xyz-vP)/Q.w; float a=max(0.,1.-q*q); lamp+=uLampC[i]*a*a*.4;}
  c=c*mix(L*uK+lamp,vec3(1.45),lit)+em;
  if(vF6.x>0.)c+=mix(vec3(3.,1.2,.3),vF7.rgb*3.,step(.01,vF7.a))*step(n,vF6.x*1.06+.10);
  c=mix(c,vec3(1.35),vF3.x); c=haze(c,vP);
#ifdef EDGE
  oC=vec4(c*al,al);
#else
  oC=vec4(c,length(vP-uCam)*.02);
#endif
}`;
const SFS = LOOK + `layout(location=0) out vec4 oC; void main(){ if(dot1(ivec2(floor(vUv)))==0)discard; oC=vec4(1.); }`;

const quad = () => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]); g.instanceCount = 0; return g; };
// which way the cards look this frame. One for all of them
export class Facing {
  constructor() { const v = () => u(new T.Vector3()); this.eye = { uRt: v(), uUp: v(), uUz: v(), uNr: v() }; this.sun = { uRt: v(), uUp: v(), uUz: v(), uNr: v() }; this.yaw = 0; this.pitch = 1; this.tall = 1; this.q = new T.Vector3(); }
  update(cam, sun) {
    const q = this.q.set(0, 0, 1).applyQuaternion(cam.quaternion), p = Math.asin(max(-1, min(1, q.y))), E = this.eye; if (p < 1.45) this.yaw = Math.atan2(q.x, q.z); else { q.set(1, 0, 0).applyQuaternion(cam.quaternion); this.yaw = Math.atan2(-q.z, q.x); } this.pitch = p; const c = cos(this.yaw), s = sin(this.yaw), a = p * LEAN, cp = cos(a), sp = sin(a);
    E.uRt.value.set(c, 0, -s); E.uUp.value.set(-s * sp, cp, -c * sp); E.uUz.value.set(-s * sp * 0.25, 1, -c * sp * 0.25).multiplyScalar(0.8); E.uNr.value.set(s, 0, c).multiplyScalar(1.4);
    const l = Math.hypot(sun.x, sun.z) || 1, S = this.sun; let x = sun.z / l, z = -sun.x / l; if (x * c - z * s < 0) { x = -x; z = -z; } S.uRt.value.set(x, 0, z); S.uUp.value.set(0, 1, 0); S.uUz.value.set(0, 1, 0); S.uNr.value.set(0, 0, 0);
    this.tall = cos(p - a) / max(0.42, cos(p)); // a card looks this much higher than something upright of the same height
  }
}
// all copies of one look
export class Sprites {
  constructor(eng, v, o = {}) {
    this.eng = eng; this.v = v; this.b = v.b; this.px = 1; this.pose = new Flat(); this.fx = new Fx(); this.still = !!o.still; this.age = 0; this.n = 0; this.last = [0, 0, 0, DOT, DOT, 0]; const tx = v.model.sheet(), F = eng.facing; tx.n++; this.own = this.still; this.uI = this.own ? u(null) : eng.table.u; this.at = u(0); this.alloc(o.cap || 16); const un = { ...eng.U, uInst: this.uI, uBase: this.at, uDots: u(tx.dots), uPal: u(tx.pal), uK: u(1.14) }, g = (this.geo = quad());
    this.main = new T.Mesh(g, eng.mat('dots', VS, FS, { ...un, ...F.eye }, { side: T.DoubleSide })); this.main.renderOrder = 2; this.soft = new T.Mesh(g, eng.mat('dotsE', VS, FS, { ...un, ...F.eye }, { defines: { EDGE: 1 }, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor })); this.soft.renderOrder = 5;
    this.shad = new T.Mesh(g, eng.mat('dotsS', VS, SFS, { ...un, ...F.sun }, { defines: { SHADE: 1 }, side: T.DoubleSide, colorWrite: false })); this.noShadow = !!o.noShadow; for (const m of [this.main, this.soft, this.shad]) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; } eng.scene.add(this.main, this.soft); eng.shadowScene.add(this.shad);
  }
  alloc(cap) { const old = this.data; this.cap = cap; this.data = new Float32Array(CELLS * 4 * cap); if (old) this.data.set(old); }
  begin() { if (!this.still) this.n = 0; }
  add(x, y, z, yaw, scale) {
    const { eng: e, v, pose: p, fx: q, last: K } = this, F = e.facing, H = v.model.h, rt = F.eye.uRt.value, W = p.who; let fl = 1, bk = 0, roll = p.rz; if (this.n >= this.cap) this.alloc(this.cap * 2);
    if (H.shot) { // flies with its nose ahead
      if (p.nose !== undefined) roll += p.nose; }
    else { const r = yaw - F.yaw, s = sin(r), c = cos(r); fl = W?.fl ?? (s > -0.06 ? 1 : -1); if (s > 0.16) fl = 1; else if (s < -0.16) fl = -1; if (H.back) { bk = W?.bk ?? (c < -0.35 ? 1 : 0); if (c < -0.5) bk = 1; else if (c > -0.2) bk = 0; } if (W) { W.fl = fl; W.bk = bk; } roll -= p.rx * fl; }
    const turn = p.ry ? cos(p.ry) : 1, sx = DOT * scale * p.sx * fl * (abs(turn) < 0.08 ? 0.08 : turn), sy = DOT * scale * p.sy, i = v.f[bk * H.n + min(p.f, H.n - 1)] * 7, L = H.f, D = this.data, k = (p.x + p.z * fl) * scale; let o = this.n++ * CELLS * 4; x += rt.x * k; z += rt.z * k; y += p.y * scale;
    D[o] = K[0] = x; D[o + 1] = K[1] = y; D[o + 2] = K[2] = z; D[o + 3] = K[5] = roll; D[o + 4] = L[i + 5] - 1; D[o + 5] = L[i + 6] - 1; D[o + 6] = L[i] + 2; D[o + 7] = L[i + 1] + 2; D[o + 8] = L[i + 2] - 1; D[o + 9] = L[i + 3] + 1; D[o + 10] = K[3] = sx; D[o + 11] = K[4] = sy;
    D[o + 12] = q.flash; D[o + 13] = q.frost; D[o + 14] = q.burn; D[o + 15] = q.poison; D[o + 16] = q.r; D[o + 17] = q.g; D[o + 18] = q.b; D[o + 19] = q.ta; D[o + 20] = q.alpha; D[o + 21] = q.glow; D[o + 22] = q.gray; D[o + 23] = L[i + 4]; D[o + 24] = q.gone; D[o + 25] = q.shock; D[o + 26] = q.wet; D[o + 27] = q.dark; D[o + 28] = q.rr; D[o + 29] = q.rg; D[o + 30] = q.rb; D[o + 31] = q.ra; D[o + 32] = q.seed; return true;
  }
  // where a dot of the copy added last is in the world
  point(a, b, out) { const K = this.last, E = this.eng.facing.eye, r = E.uRt.value, w = E.uUp.value, c = cos(K[5]), s = sin(K[5]), X = a * K[3], Y = b * K[4], x = X * c - Y * s, y = X * s + Y * c; out[0] = K[0] + r.x * x + w.x * y; out[1] = K[1] + w.y * y; out[2] = K[2] + r.z * x + w.z * y; return out; }
  end() { if (this.still) return; const on = this.n > 0; this.geo.instanceCount = this.n; this.main.visible = this.soft.visible = on; this.shad.visible = on && !this.noShadow; if (on) { const l = this.n * CELLS * 4; if (this.own) { this.tex?.dispose(); this.uI.value = this.tex = table(this.data.subarray(0, l)); } else this.at.value = this.eng.table.put(this.data, l); } this.age = on ? 0 : this.age + 1; }
  seal() { this.still = false; this.end(); this.still = true; }
  dispose() { this.eng.scene.remove(this.main, this.soft); this.eng.shadowScene.remove(this.shad); this.geo.dispose(); this.tex?.dispose(); this.main.material.dispose(); this.soft.material.dispose(); this.shad.material.dispose(); this.v.model.drop(); }
}
