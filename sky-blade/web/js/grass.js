// Grass and flowers: one patch of blades instanced over the cells the camera can see.
// Density, height and colour are read from the world maps in the vertex shader.
import { THREE, RNG, clamp, ss, H2 } from './core.js';
import { U, mk } from './mat.js';

function bladeCell(size, count, segs, w, h, seed, tuft = 1) {
  const r = RNG(seed), pos = [], dat = [], uv = [], idx = []; let v = 0;
  for (let i = 0; i < count; i++) {
    const cx = r() * size, cz = r() * size, rnd = (i + r()) / count; // the blades that thin grass keeps come first, so a sparse cell draws only the start of the patch
    for (let t = 0; t < tuft; t++) {
      const x = cx + (tuft > 1 ? r.range(-.16, .16) : 0), z = cz + (tuft > 1 ? r.range(-.16, .16) : 0), a = r() * 6.283, hh = h * (r() < .12 ? r.range(1.2, 1.65) : r.range(.5, 1.15)), ww = w * r.range(.7, 1.25), bend = r.range(.12, .62);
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
  float t=vUv.x, nr=smoothstep(.6,2.1,distance(vec3(w.x,y+.3,w.y),cameraPosition)), H=position.y*(.55+.6*dn)*mix(.55,1.,fade)*nr; float big=sin(w.x*.045+uTime*.75*uWind.x+sin(w.y*.031)*2.)*.5+.5; float gust=pow(max(sin(dot(w,vec2(.052,.071))-uTime*1.25)*.5+.5,0.),3.);
  vec2 dir=vec2(cos(bl.y),sin(bl.y)), sd=vec2(-dir.y,dir.x); vec2 wd=normalize(vec2(-.55,.84)); float sw=(gust*.95+big*.28+.10*sin(uTime*4.3+w.x*1.7+w.y*2.1+bl.w*9.))*uWind.z;
  vec2 bend=dir*bl.z+wd*sw*.62; for(int i=0;i<4;i++){ vec2 q=w-uTread[i].xy; float a=max(1.-dot(q,q)/(uTread[i].z*uTread[i].z+1e-4),0.)*step(abs(uTread[i].w-y),2.2); bend+=normalize(q+1e-4)*a*1.7; H*=1.-a*.45; }
  float bl2=dot(bend,bend); float t2=t*t; vec3 P=vec3(w.x,y,w.y); P.xz+=bend*t2*H*.75; P.y+=H*t0f(t,bl2);
  vec3 vd=normalize(cameraPosition-P); vec2 side=normalize(mix(sd,vec2(vd.z,-vd.x)*sign(dot(sd,vec2(vd.z,-vd.x))+1e-4),.55)); P.xz+=side*bl.x*nr*(1.+dist0*uGreen.z);
  wp=vec4(mix(vec3(w.x,y-1.,w.y),P,keep),1.); vN=normalize(vec3(side.y*.35-bend.x*t*.5+dir.x*.25,1.,-side.x*.35-bend.y*t*.5+dir.y*.25)); vH=t; vBS=L.r; vC=vec4(L.g,gust*uWind.z,bl.w,fade);
}`;
const LV = 4; // how full a cell is, in quarters
const cells = (g, max) => { const ia = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); ia.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iC', ia); g.instanceCount = 0; return { g, ia, n: 0 }; };
export class Grass {
  constructor(gfx, ter, atlas) {
    this.g = gfx; this.ter = ter; this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.box = new THREE.Box3(); this.layers = []; this.tread = { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, .001, -999)) };
    this.uTip = { value: new THREE.Color(1, 1, 1) };
    const mkMat = (fr, wide) => mk({
      name: 'grass', defines: { SH_FAST: 1, ENV_FOG: 1 }, double: true, rough: .62, trans: .75, uniforms: { uFadeR: { value: new THREE.Vector4(...fr) }, uGreen: { value: new THREE.Vector3(0, 0, wide) }, uTread: this.tread, uTip: this.uTip }, bakedSun: false,
      vpars: 'float t0f(float t,float b){ return t*(1.-.32*min(b,1.6)*t); }\n' + GRASS_V, vworld: GRASS_W, fpars: `varying float vH; uniform vec3 uTip; uniform sampler2D uMacro;`, sh: 'sh*=1.;',
      frag: /* glsl */`{ vec3 m=texture2D(uMacro,vec2(vW.x/SZ+.5,.5-vW.z/SZ)).rgb; float l=dot(m,vec3(.3,.6,.1)); vec3 b=mix(m*vec3(.70,.92,.66),m*vec3(1.22,1.0,.6)+vec3(.02,.012,0.),smoothstep(.25,.95,vC.b)); alb=b*mix(.2,1.08,smoothstep(0.,1.,vH))*(.78+.4*fract(vC.b*7.3)); alb=mix(alb,alb*uTip*1.25+uTip*l*.18,vH*vH*(.35+.4*vC.g)); ao=vC.r*mix(.28,1.,vH); rough=mix(.8,.5,vH); n=gl_FrontFacing?normalize(vN):normalize(vN); }`,
    });
    const add = (i, size, count, segs, w, h, fr, wide, R, max, tuft) => {
      const g0 = bladeCell(size, count, segs, w, h, 11 + i, tuft), per = tuft * (segs * 2 - 1) * 3, lv = []; for (let k = 1; k <= LV; k++) { const g = k === LV ? g0 : new THREE.InstancedBufferGeometry(); if (g !== g0) { for (const n in g0.attributes) if (n !== 'iC') g.setAttribute(n, g0.attributes[n]); g.setIndex(g0.index); } g.setDrawRange(0, Math.min(count, Math.ceil(count * k / LV) + 1) * per); lv.push(cells(g, max)); }
      const L = this.layers[i]; if (L) { L.m[0].material.uniforms.uFadeR.value.set(...fr); L.lv.forEach((o, k) => { o.g.dispose(); L.m[k].geometry = lv[k].g; }); Object.assign(L, { lv, R, fr }); return; }
      const mat = mkMat(fr, wide), m = lv.map(o => { const q = new THREE.Mesh(o.g, mat); q.frustumCulled = false; q.renderOrder = 10; gfx.scene.add(q); return q; }); this.layers.push({ lv, size, R, max, m, fr });
    };
    this.cfg = add; this.build(gfx.q.grass, gfx.q.far);
  }
  /** cards from the foliage atlas scattered in patches; kinds differ by region */
  petals() {
    const size = 12, n = Math.round(size * size * .95 * this.g.q.grass), r = RNG(99), pos = [], dat = [], uv = [], idx = []; let v = 0;
    for (let i = 0; i < n; i++) { const x = r() * size, z = r() * size, a = r() * 6.283, h = r.range(.42, .72), k = r(), pick = r(); for (let c = 0; c < 2; c++) { const b = a + c * 1.57; for (const [sx, sy] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(x, sy * h, z); dat.push(sx * h * .5, b, pick, k); uv.push(sx * .5 + .5, sy); v++; } idx.push(v - 4, v - 3, v - 2, v - 4, v - 2, v - 1); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('bl', new THREE.Float32BufferAttribute(dat, 4)); g.setIndex(idx); const max = 80; return { lv: [cells(g, max)], size, max, R: 46 * this.g.q.far };
  }
  flowers(atlas) {
    const { lv, size, max, R } = this.petals();
    this.fl = { kA: { value: new THREE.Vector4(0, 3, .5, 0) }, cA: { value: new THREE.Color(1, 1, 1) }, cB: { value: new THREE.Color(1, .8, .4) } };
    const mat = mk({ name: 'flowers', defines: { SH_FAST: 1, ENV_FOG: 1 }, map: atlas, alpha: .4, double: true, keepN: true, trans: .55, rough: .7, bakedSun: false, uniforms: { ...this.fl, uFR: { value: R } },
      vpars: `attribute vec4 bl,iC; uniform vec4 kA; uniform float uFR; varying float vK; float nh(vec2 p){ ${H2} } float nn2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(nh(i),nh(i+vec2(1,0)),f.x),mix(nh(i+vec2(0,1)),nh(i+vec2(1,1)),f.x),f.y); }`,
      vworld: `{ float ca=cos(iC.w),sa=sin(iC.w); vec2 w=iC.xy+iC.z*.5+mat2(ca,sa,-sa,ca)*(position.xz-iC.z*.5); vec3 L=textureLod(uLight,mapUV(w),0.).rgb; float d=distance(w,cameraPosition.xz); float pt=nn2(w*.075)*.7+nn2(w*.31)*.3; float keep=step(bl.w,smoothstep(.46,.74,pt)*smoothstep(.2,.6,L.b)*(1.-smoothstep(uFR*.7,uFR,d))); vK=step(kA.z,bl.z*.6+nn2(w*.05+9.)*.4); float cell=mix(kA.x,kA.y,vK); float y=hAt(w); float t=uv.y; vec2 dir=vec2(cos(bl.y),sin(bl.y)); float sw=(sin(uTime*1.6+w.x*.6+w.y*.4)*.5+pow(max(sin(dot(w,vec2(.052,.071))-uTime*1.25)*.5+.5,0.),3.))*.16*uWind.z*t*t; float nr=smoothstep(.9,2.4,distance(vec3(w.x,y+.3,w.y),cameraPosition)); vec3 P=vec3(w.x+dir.x*bl.x*nr+sw*-.55,y-.03+position.y*nr,w.y+dir.y*bl.x*nr+sw*.84); wp=vec4(mix(vec3(w.x,y-2.,w.y),P,keep),1.); vN=vec3(-dir.y*.3,.95,dir.x*.3); vC=vec4(mix(.3,1.,t)*L.g,t,bl.z,1.); vBS=L.r; vUv=vec2(.5+mod(cell,2.)*.125,.25-floor(cell*.5)*.25)+vec2(uv.x*.123+.001,uv.y*.246+.002); }`,
      fpars: 'varying float vK; uniform vec3 cA,cB; uniform vec4 kA;', frag: `{ float gr=smoothstep(.06,.16,tx.g-max(tx.r,tx.b)*.92); vec3 fc=mix(cA,cB,vK); alb=mix(tx.rgb*fc,tx.rgb*vec3(.8,.85,.6),gr); emi=fc*tx.rgb*(1.-gr)*kA.w*smoothstep(.3,.7,vC.g); }` });
    const m = new THREE.Mesh(lv[0].g, mat); m.frustumCulled = false; m.renderOrder = 11; this.g.scene.add(m); this.layers.push({ lv, size, R, max, m: [m], fr: null });
  }
  setRegion(id) { if (!this.fl) return; const F = { r1: [0, 3, .42, 0, '#fff6e2', '#ffd98a'], r2: [1, 1, .5, 1.5, '#6fd6ff', '#a6b8ff'], r3: [2, 3, .7, .55, '#ff3a1c', '#ff9a4a'], r4: [1, 0, .5, .8, '#cfe6ff', '#ffffff'], r5: [0, 1, .5, .3, '#ffffff', '#ffdf8e'] }[id]; if (!F) return; this.fl.kA.value.set(F[0], F[1], F[2], F[3]); this.fl.cA.value.set(F[4]); this.fl.cB.value.set(F[5]); }
  refit() { this.build(this.g.q.grass, this.g.q.far); const L = this.layers[3]; if (!L) return; const n = this.petals(); L.lv[0].g.dispose(); L.m[0].geometry = n.lv[0].g; L.m[0].material.uniforms.uFR.value = n.R; Object.assign(L, n); }
  build(q, far) {
    const F = far, a = this.cfg;
    a(0, 7, Math.round(7 * 7 * 18 * q), 3, .0125, .5, [-2, -1, 17 * F, 24 * F], .03, 25 * F, 90, 3);
    a(1, 14, Math.round(14 * 14 * 6 * q), 2, .026, .54, [16 * F, 23 * F, 50 * F, 62 * F], .014, 64 * F, 120, 2);
    a(2, 28, Math.round(28 * 28 * 1.5 * q), 1, .075, .62, [48 * F, 60 * F, 118 * F, 150 * F], .009, 152 * F, 150, 3);
  }
  /** the map of how much grass grows where, read back once: cells with none are never drawn, thin ones only in part */
  plan(light) { const im = light.image, n = im.width, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, n, n).data, b = this.map = new Uint8Array(n * n); for (let i = 0; i < b.length; i++) b[i] = d[i * 4 + 2]; this.mn = n; c.width = c.height = 1; for (const l of this.layers) l.D = null; }
  most(l, x, z) { // the thickest grass anywhere in a cell
    const s = l.size, h = Math.ceil(800 / s) + 1, w = h * 2, i = x + h, j = z + h; if (i < 0 || j < 0 || i >= w || j >= w) return 0; const D = l.D ||= new Uint8Array(w * w).fill(255), k = j * w + i; let v = D[k]; if (v !== 255) return v;
    const n = this.mn, q = (n - 1) / 1600, f = a => clamp(Math.floor((a + 800) * q) - 1, 0, n - 1), e = a => clamp(Math.ceil((a + 800) * q) + 1, 0, n - 1), x0 = f(x * s), x1 = e(x * s + s), z0 = f(z * s), z1 = e(z * s + s); v = 0; for (let b = z0; b <= z1; b++) for (let a = x0; a <= x1; a++) v = Math.max(v, this.map[b * n + a]); return D[k] = Math.min(v, 254);
  }
  update(cam) {
    this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const p = cam.position, ter = this.ter, Q = this.queue ||= [];
    for (const l of this.layers) {
      const s = l.size, F = l.fr, top = l.lv.length; for (const o of l.lv) o.n = 0; l.count = 0; if (this.off) { for (const o of l.lv) o.g.instanceCount = 0; continue; }
      const x0 = Math.floor((p.x - l.R) / s), x1 = Math.floor((p.x + l.R) / s), z0 = Math.floor((p.z - l.R) / s), z1 = Math.floor((p.z + l.R) / s); let c = 0;
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const cx = x * s, cz = z * s, dx = Math.max(cx - p.x, 0, p.x - cx - s), dz = Math.max(cz - p.z, 0, p.z - cz - s), d = Math.hypot(dx, dz); if (d > l.R) continue;
        const D = Math.hypot(Math.max(Math.abs(cx - p.x), Math.abs(cx + s - p.x)), Math.max(Math.abs(cz - p.z), Math.abs(cz + s - p.z))); if (F && D < F[0]) continue;
        const g = this.map ? (this.most(l, x, z) + 1) / 255 : 1, k = F ? ss(.06, .55, g) * Math.min(ss(F[0], F[1], D), 1 - ss(F[2], F[3], d)) : ss(.2, .6, g) * (1 - ss(l.R * .7, l.R, d)); if (k < .004) continue;
        const y = ter.H(cx + s / 2, cz + s / 2), sl = s * .8; this.box.min.set(cx - 1, y - sl, cz - 1); this.box.max.set(cx + s + 1, y + sl + 1, cz + s + 1); if (!this.fr.intersectsBox(this.box)) continue;
        const o = Q[c] ||= {}; c++; o.d = d; o.x = cx; o.z = cz; o.w = (((x * 73856093) ^ (z * 19349663)) & 3) * Math.PI / 2; o.v = Math.min(top, Math.ceil(k / .97 * top)) - 1;
      }
      const N = this.near ||= []; N.length = 0; for (let i = 0; i < c; i++) N.push(Q[i]); N.sort((a, b) => a.d - b.d); // the near ones first: they hide what is behind them
      for (const q of N) { const o = l.lv[q.v]; if (o.n >= l.max) continue; const a = o.ia.array, i = o.n++ * 4; a[i] = q.x; a[i + 1] = q.z; a[i + 2] = s; a[i + 3] = q.w; l.count++; }
      l.lv.forEach((o, i) => { o.g.instanceCount = o.n; l.m[i].visible = o.n > 0; if (o.n) { o.ia.clearUpdateRanges(); o.ia.addUpdateRange(0, o.n * 4); o.ia.needsUpdate = true; } });
    }
  }
}
