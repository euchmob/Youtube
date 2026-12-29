// Grass and flowers: one patch of blades instanced over the cells the camera can see.
// Density, height and colour are read from the world maps in the vertex shader.
import { THREE, RNG, clamp } from './core.js';
import { U, mk } from './mat.js';

function bladeCell(size, count, segs, w, h, seed, tuft = 1) {
  const r = RNG(seed), pos = [], dat = [], uv = [], idx = []; let v = 0;
  for (let i = 0; i < count; i++) {
    const cx = r() * size, cz = r() * size, rnd = r();
    for (let t = 0; t < tuft; t++) {
      const x = cx + (tuft > 1 ? r.range(-.16, .16) : 0), z = cz + (tuft > 1 ? r.range(-.16, .16) : 0), a = r() * 6.283, hh = h * r.range(.62, 1.25), ww = w * r.range(.7, 1.25), bend = r.range(.12, .62);
      const s = v; for (let k = 0; k <= segs; k++) { const f = k / segs, wd = ww * (1 - f * f * .92) * (k === segs ? 0 : 1); const n = k === segs ? 1 : 2; for (let q = 0; q < n; q++) { pos.push(x, f * hh, z); dat.push((n === 1 ? 0 : q ? 1 : -1) * wd, a, bend, rnd); uv.push(f, r()); v++; } }
      for (let k = 0; k < segs; k++) { const b = s + k * 2; if (k === segs - 1) idx.push(b, b + 1, b + 2); else idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('bl', new THREE.Float32BufferAttribute(dat, 4)); g.setIndex(idx); return g;
}
const GRASS_V = /* glsl */`attribute vec4 bl; attribute vec4 iC; uniform vec4 uFadeR; uniform vec3 uGreen; varying float vH; uniform vec4 uTread[4];`;
const GRASS_W = /* glsl */`{
  vec2 lp=position.xz-iC.z*.5; float ca=cos(iC.w),sa=sin(iC.w); lp=mat2(ca,sa,-sa,ca)*lp; vec2 w=iC.xy+iC.z*.5+lp; vec3 L=textureLod(uLight,mapUV(w),0.).rgb; float dist0=distance(w,cameraPosition.xz);
  float fade=smoothstep(uFadeR.x,uFadeR.y,dist0)*(1.-smoothstep(uFadeR.z,uFadeR.w,dist0));
  float dn=smoothstep(.06,.55,L.b); float keep=step(bl.w*.97,dn*fade); float y=hAt(w);
  float t=vUv.x, H=position.y*(.55+.6*dn)*mix(.55,1.,fade); float big=sin(w.x*.045+uTime*.75*uWind.x+sin(w.y*.031)*2.)*.5+.5; float gust=pow(sin(dot(w,vec2(.052,.071))-uTime*1.25)*.5+.5,3.);
  vec2 dir=vec2(cos(bl.y),sin(bl.y)), sd=vec2(-dir.y,dir.x); vec2 wd=normalize(vec2(-.55,.84)); float sw=(gust*.95+big*.28+.10*sin(uTime*4.3+w.x*1.7+w.y*2.1+bl.w*9.))*uWind.z;
  vec2 bend=dir*bl.z+wd*sw*.62; for(int i=0;i<4;i++){ vec2 q=w-uTread[i].xy; float a=max(1.-dot(q,q)/(uTread[i].z*uTread[i].z+1e-4),0.)*step(abs(uTread[i].w-y),2.2); bend+=normalize(q+1e-4)*a*1.7; H*=1.-a*.45; }
  float bl2=dot(bend,bend); float t2=t*t; vec3 P=vec3(w.x,y,w.y); P.xz+=bend*t2*H*.75; P.y+=H*t0f(t,bl2);
  vec3 vd=normalize(cameraPosition-P); vec2 side=normalize(mix(sd,vec2(vd.z,-vd.x)*sign(dot(sd,vec2(vd.z,-vd.x))+1e-4),.55)); P.xz+=side*bl.x*(1.+dist0*uGreen.z);
  wp=vec4(mix(vec3(w.x,y-1.,w.y),P,keep),1.); vN=normalize(vec3(side.y*.35-bend.x*t*.5+dir.x*.25,1.,-side.x*.35-bend.y*t*.5+dir.y*.25)); vH=t; vBS=L.r; vC=vec4(L.g,gust*uWind.z,bl.w,fade);
}`;
export class Grass {
  constructor(gfx, ter, atlas) {
    this.g = gfx; this.ter = ter; this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.box = new THREE.Box3(); this.layers = []; this.tread = { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, .001, -999)) };
    this.uTip = { value: new THREE.Color(1, 1, 1) }; const q = gfx.q.grass;
    const mkMat = (fr, wide) => mk({
      name: 'grass', double: true, rough: .62, trans: .75, uniforms: { uFadeR: { value: new THREE.Vector4(...fr) }, uGreen: { value: new THREE.Vector3(0, 0, wide) }, uTread: this.tread, uTip: this.uTip }, bakedSun: false,
      vpars: 'float t0f(float t,float b){ return t*(1.-.32*min(b,1.6)*t); }\n' + GRASS_V, vworld: GRASS_W, fpars: `varying float vH; uniform vec3 uTip; uniform sampler2D uMacro;`, sh: 'sh*=1.;',
      frag: /* glsl */`{ vec3 m=texture2D(uMacro,vec2(vW.x/SZ+.5,.5-vW.z/SZ)).rgb; float l=dot(m,vec3(.3,.6,.1)); vec3 b=mix(m*vec3(.70,.92,.66),m*vec3(1.22,1.0,.6)+vec3(.02,.012,0.),smoothstep(.25,.95,vC.b)); alb=b*mix(.2,1.08,smoothstep(0.,1.,vH))*(.78+.4*fract(vC.b*7.3)); alb=mix(alb,alb*uTip*1.25+uTip*l*.18,vH*vH*(.35+.4*vC.g)); ao=vC.r*mix(.28,1.,vH); rough=mix(.8,.5,vH); n=gl_FrontFacing?normalize(vN):normalize(vN); }`,
    });
    const add = (size, count, segs, w, h, fr, wide, R, max, tuft) => { const g = bladeCell(size, Math.round(count * q), segs, w, h, 11 + this.layers.length, tuft), ia = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); ia.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iC', ia); g.instanceCount = 0; const m = new THREE.Mesh(g, mkMat(fr, wide)); m.frustumCulled = false; m.renderOrder = 10; gfx.scene.add(m); this.layers.push({ g, ia, size, R, max, m, fr }); };
    this.cfg = add; this.build(q, gfx.q.far);
  }
  build(q, far) {
    const F = far, a = this.cfg;
    a(7, 7 * 7 * 15, 3, .021, .5, [-2, -1, 17 * F, 24 * F], .012, 25 * F, 90, 2);
    a(14, 14 * 14 * 5.2, 2, .034, .54, [16 * F, 23 * F, 50 * F, 62 * F], .012, 64 * F, 120, 2);
    a(28, 28 * 28 * 1.5, 1, .075, .62, [48 * F, 60 * F, 118 * F, 150 * F], .009, 152 * F, 150, 3);
  }
  update(cam) {
    this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const p = cam.position, ter = this.ter, L = this.dens;
    for (const l of this.layers) {
      const s = l.size, a = l.ia.array, x0 = Math.floor((p.x - l.R) / s), x1 = Math.floor((p.x + l.R) / s), z0 = Math.floor((p.z - l.R) / s), z1 = Math.floor((p.z + l.R) / s); let c = 0;
      if (this.off) { l.g.instanceCount = 0; continue; }
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const cx = x * s, cz = z * s, dx = Math.max(cx - p.x, 0, p.x - cx - s), dz = Math.max(cz - p.z, 0, p.z - cz - s), d = Math.hypot(dx, dz); if (d > l.R || c >= l.max) continue;
        const fx = Math.max(Math.abs(cx - p.x), Math.abs(cx + s - p.x)), fz = Math.max(Math.abs(cz - p.z), Math.abs(cz + s - p.z)); if (Math.hypot(fx, fz) < l.fr[0]) continue;
        if (Math.abs(cx + s / 2) > 800 || Math.abs(cz + s / 2) > 800 || (L && !L(cx, cz, s))) continue;
        const y = ter.H(cx + s / 2, cz + s / 2), sl = s * .8; this.box.min.set(cx - 1, y - sl, cz - 1); this.box.max.set(cx + s + 1, y + sl + 1, cz + s + 1); if (!this.fr.intersectsBox(this.box)) continue;
        a[c * 4] = cx; a[c * 4 + 1] = cz; a[c * 4 + 2] = s; a[c * 4 + 3] = (((x * 73856093) ^ (z * 19349663)) & 3) * Math.PI / 2; c++;
      }
      l.g.instanceCount = c; l.ia.needsUpdate = true; l.count = c;
    }
  }
}
