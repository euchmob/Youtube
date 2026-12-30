// Height data, ground queries and the level-of-detail terrain mesh.
import { THREE, b64, clamp, lerp, V, H2 } from './core.js';
import { U, mk } from './mat.js';

export function decodeHeight(j) {
  const d = b64(j.data), n = j.n, N = n * n, out = new Int32Array(N); let pos = 0, acc = 0, nb = 0;
  const bits = k => { while (nb < k) { acc = (acc << 8 | d[pos++]) >>> 0; nb += 8; if (nb > 24) break; } if (k === 0) return 0; const v = (acc >>> (nb - k)) & ((1 << k) - 1); nb -= k; acc &= (1 << nb) - 1; return v; };
  for (let i = 0; i < N; i += 64) {
    const k = bits(4), e = Math.min(N, i + 64);
    for (let p = i; p < e; p++) {
      let q = 0; while (q < 24 && bits(1)) q++;
      let v; if (q >= 24) v = (bits(10) << 10) | bits(10); else v = (q << k) | (k ? bits(k) : 0);
      out[p] = v & 1 ? -((v + 1) >> 1) : v >> 1;
    }
  }
  for (let x = 1; x < n; x++) out[x] += out[x - 1];
  for (let z = 1; z < n; z++) { const r = z * n; out[r] += out[r - n]; for (let x = 1; x < n; x++) out[r + x] += out[r + x - 1] + out[r + x - n] - out[r + x - n - 1]; }
  const h = new Float32Array(N); for (let i = 0; i < N; i++) h[i] = j.lo + j.step * out[i];
  return h;
}
const SZ = 1600, CELL = SZ / 1024;
export class Terrain {
  constructor(gfx, height, tex) {
    this.g = gfx; this.h = height; this.n = 1025; const n = this.n;
    const ht = new THREE.DataTexture(height, n, n, THREE.RedFormat, THREE.FloatType); ht.minFilter = ht.magFilter = THREE.NearestFilter; ht.needsUpdate = true; U.uHeight.value = ht;
    const nm = new Uint8Array(n * n * 2); for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { const a = height[z * n + Math.max(0, x - 1)], b = height[z * n + Math.min(n - 1, x + 1)], c = height[Math.max(0, z - 1) * n + x], d = height[Math.min(n - 1, z + 1) * n + x]; const gx = (a - b) / (2 * CELL), gz = (c - d) / (2 * CELL), l = 1 / Math.hypot(gx, 1, gz), i = (z * n + x) * 2; nm[i] = (gx * l * .5 + .5) * 255 + .5; nm[i + 1] = (gz * l * .5 + .5) * 255 + .5; }
    const nt = new THREE.DataTexture(nm, n, n, THREE.RGFormat, THREE.UnsignedByteType); nt.unpackAlignment = 1; nt.generateMipmaps = true; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.magFilter = THREE.LinearFilter; nt.anisotropy = 4; nt.needsUpdate = true;
    U.uMacro.value = tex.macro; U.uLight.value = tex.light; this.light = null;
    // quadtree bounds
    this.lv = []; let sz = 32, prev = null;
    for (let L = 0; L < 6; L++) { const c = 1024 / 32 / (1 << L), a = new Float32Array(c * c * 2); for (let z = 0; z < c; z++) for (let x = 0; x < c; x++) { let lo = 1e9, hi = -1e9; if (!L) { for (let j = 0; j <= 32; j++) for (let i = 0; i <= 32; i++) { const v = height[(z * 32 + j) * n + x * 32 + i]; if (v < lo) lo = v; if (v > hi) hi = v; } } else for (let k = 0; k < 4; k++) { const q = ((z * 2 + (k >> 1)) * c * 2 + x * 2 + (k & 1)) * 2; lo = Math.min(lo, prev[q]); hi = Math.max(hi, prev[q + 1]); } a[(z * c + x) * 2] = lo; a[(z * c + x) * 2 + 1] = hi; } this.lv.push(a); prev = a; }
    this.range = [118, 236, 480, 960, 1920, 9999];
    const S = 32, g = new THREE.InstancedBufferGeometry(), vp = new Float32Array(((S + 1) ** 2 + (S + 1) * 4) * 3); let k = 0; for (let z = 0; z <= S; z++) for (let x = 0; x <= S; x++) { vp[k++] = x; vp[k++] = 0; vp[k++] = z; }
    const ix = []; for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const a = z * (S + 1) + x, b = a + 1, c = a + S + 1, d = c + 1; if ((x + z) & 1) ix.push(a, c, b, b, c, d); else ix.push(a, c, d, a, d, b); }
    for (let e = 0; e < 4; e++) { const o = (S + 1) ** 2 + e * (S + 1); for (let i = 0; i <= S; i++) { const x = e < 2 ? i : (e - 2) * S, z = e < 2 ? e * S : i; vp[k++] = x; vp[k++] = 1; vp[k++] = z; if (i === S) continue; const A = z * (S + 1) + x, B = e < 2 ? A + 1 : A + S + 1, a = o + i, b = a + 1; if (e === 0 || e === 3) ix.push(A, B, a, B, b, a); else ix.push(A, a, B, B, a, b); } } // a skirt around every patch: no sky between two levels of detail
    g.setAttribute('position', new THREE.BufferAttribute(vp, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(vp.length), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vp.length / 3 * 2), 2)); g.setIndex(ix);
    this.max = 220; this.ia = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.ia.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', this.ia); g.instanceCount = 0; this.geo = g;
    this.uLava = { value: 1 };
    this.mat = mk({
      name: 'terrain', defines: { ENV_FOG: 1 }, bakedSun: false, rough: .95, uniforms: { uNrm: { value: nt }, uSplat: { value: tex.splat }, uGl: { value: tex.groundL }, uGn: { value: tex.groundN }, uLava: this.uLava, uRange: { value: this.range } },
      vpars: `attribute vec4 iP; uniform float uRange[6];`,
      vworld: `{ vec2 g=position.xz; float s=iP.z/32.; vec2 w0=iP.xy+g*s; float r=uRange[int(iP.w)]; float d=distance(vec3(w0.x,hAt(w0),w0.y),cameraPosition.xyz); float m=clamp((d/r-.72)/.26,0.,1.); g-=fract(g*.5)*2.*m; vec2 w=iP.xy+g*s; wp=vec4(w.x,hAt(w)-position.y*iP.z*.035,w.y,1.); vN=vec3(0.,1.,0.); }`,
      fpars: /* glsl */`uniform sampler2D uNrm,uSplat,uGl,uGn,uLight,uMacro; uniform float uLava;
        float hh(vec2 p){ ${H2} }
        float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }`,
      frag: /* glsl */`
        vec2 p=vW.xz; vec2 mu=vec2(p.x/SZ+.5,.5-p.y/SZ)*(1024./1025.)+.5/1025.; vec2 md=vec2(p.x/SZ+.5,p.y/SZ+.5)*(1024./1025.)+.5/1025.;
        vec3 mac=texture2D(uMacro,mu).rgb, spl=texture2D(uSplat,mu).rgb, lm=texture2D(uLight,mu).rgb; vec2 nm=texture2D(uNrm,md).rg*2.-1.; vec3 gn=vec3(nm.x,sqrt(max(1.-dot(nm,nm),.02)),nm.y); n=gn;
        float nearK=1.-smoothstep(14.,70.,dist), midK=1.-smoothstep(90.,420.,dist);
        vec2 ug=p*.23; vec3 t1=texture2D(uGl,ug).rgb, t2=texture2D(uGl,p*.031+.3).rgb;
        vec3 aw=gn*gn; aw*=aw; aw/=aw.x+aw.y+aw.z; vec3 rp=vW*.085; float ry=t2.g*.5+t1.g*.5, rk=ry, rk2=.5; bool side=aw.x>aw.z; vec2 r2=(side?rp.zy:rp.xy)*.27+.2, r3=(side?vW.zy:vW.xy)*.62+.37;
        // most of the land is a meadow: the stone, the pebbles and the far detail are looked up only where they can be seen
        vec3 rx=vec3(ry,.5,.5), rz=rx; if(aw.x>.01) rx=vec3(texture2D(uGl,rp.zy).g,texture2D(uGn,rp.zy).rg); if(aw.z>.01) rz=vec3(texture2D(uGl,rp.xy).g,texture2D(uGn,rp.xy).rg); rk=rx.x*aw.x+rz.x*aw.z+ry*aw.y;
        float rock=smoothstep(.28,.72,spl.r+(rk-.5)*.7), path=smoothstep(.3,.7,spl.g+(t1.b-.5)*.6), snow=spl.b; if(rock>.004) rk2=texture2D(uGl,r2).g;
        float gl=mix(t2.r,t1.r*.6+t2.r*.4,midK), pl=mix(t2.b,t1.b*.65+t2.b*.35,midK), rl=(rk*.62+rk2*.38);
        float det=mix(mix(gl,pl,path),rl,rock); alb=mac*(.36+det*1.28); alb=mix(alb,alb*(.62+rk2*.76),rock);
        { float k=rock*(1.-smoothstep(5.,30.,dist))*min(1.,(aw.x+aw.z)*2.); if(k>.004) alb*=1.+(texture2D(uGl,r3).g-.5)*2.6*k; }
        vec3 rn=vec3(0.); rn+=aw.x*vec3(0.,rx.z*2.-1.,rx.y*2.-1.)+aw.z*vec3(rz.y*2.-1.,rz.z*2.-1.,0.); vec2 ub=p.yx*.23+.37; float gk=(1.-rock)*.55*nearK*(1.-snow*.75); vec3 gnn=vec3(0.); if(gk>.004) gnn=vec3(texture2D(uGn,ug).b*2.-1.,0.,texture2D(uGn,ub).b*2.-1.);
        n=normalize(n+rn*rock*1.15*(.35+.65*midK)-gnn*gk); ao=lm.g*(.72+.28*smoothstep(.1,.5,det)); rough=mix(.95,.8,rock);
        #ifdef R_SNOW
        #endif
        { float s=smoothstep(.15,.6,snow+(det-.5)*.5)*(1.-rock*.75); alb=mix(alb,vec3(.74,.82,.94)*(.86+.2*det),s); rough=mix(rough,.62,s); if(s*nearK>.01){ float sp=step(.9965,hh(floor(p*46.)))*nearK*s; n=normalize(n+vec3(hh(floor(p*46.)+3.)-.5,0.,hh(floor(p*46.)+7.)-.5)*sp*1.4); rough=mix(rough,.2,sp); } }
        { float wl=p.y<225.&&p.x<-120.?14.:(p.y>420.&&p.x>100.&&p.x<360.?22.:0.); float wet=1.-smoothstep(.1,1.5,vW.y-wl-(det-.5)*.5); if(p.y<225.&&p.x>=-120.) wet=0.; alb*=1.-wet*.5; rough=mix(rough,.22,wet*.85); }
        if(uLava>.01){ float far=max(length(dFdx(p)),length(dFdy(p))), dv=distance(p,vec2(606.,-176.)), zone=1.-smoothstep(60.,150.,dv), forest=smoothstep(250.,330.,p.x)*smoothstep(-352.,-300.,p.y)*(1.-smoothstep(200.,250.,p.y)); if(zone+forest>.01){ float w1=vn(p*.05); vec2 q=p*.055+w1*1.4; float cr=abs(vn(q*1.7+vn(q*4.)*.5)-.5)*2., c2=abs(vn(q*5.1+7.)-.5)*2.;
          // a ring of fire under a drifting crust round the dragon's floor, open at the gate
          float lake=0.; if(dv<74.){ lake=smoothstep(43.,55.,dv+(vn(p*.075+5.)-.5)*26.)*(1.-smoothstep(60.,72.,dv))*smoothstep(9.,20.,distance(p,vec2(603.,-122.))); if(lake>.01) lake*=.34+.8*mix(1.-smoothstep(0.,.5,abs(vn(p*.62+vn(p*.21-uTime*.03)*2.4)-.5)*2.),.45,smoothstep(.2,1.1,far)); }
          // cracks thinner than a dot on the screen turn wider and dimmer, so that far ones glow quietly and do not flicker
          float w2=.10+far*.32, w3=.05+far*.32, c3=mix(1.-smoothstep(0.,.35,c2),.4,smoothstep(.3,1.4,far)); vec3 heat=vec3((1.-smoothstep(0.,w2,cr))*(.35+.65*c3)*zone,(1.-smoothstep(0.,w3,cr))*smoothstep(.56,.72,vn(p*.013+3.))*forest*.8*(1.-path),lake*zone);
          heat=smoothstep(vec3(0.),vec3(.55),heat*1.3-det*.95)*vec3(.10/w2,.05/w3,1.); float fl=.72+.28*sin(uTime*1.3+vn(p*.4+uTime*.1)*9.); float k=max(max(heat.x,heat.y),heat.z)*smoothstep(.70,.90,gn.y); emi+=mix(vec3(2.2,.26,.03),vec3(4.8,1.25,.2),k)*k*fl*uLava; alb*=1.-min(k*1.6,.85); } }
      `,
      sh: `sh*=lm.r; `,
    });
    const m = this.mesh = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.renderOrder = 20; m.layers.enable(3); gfx.scene.add(m); this.fr = new THREE.Frustum(); this.box = new THREE.Box3(); this.pm = new THREE.Matrix4();
  }
  H(x, z) {
    const n = this.n; let gx = clamp((x / SZ + .5) * 1024, 0, 1023.999), gz = clamp((z / SZ + .5) * 1024, 0, 1023.999); const i = gx | 0, j = gz | 0; gx -= i; gz -= j; const h = this.h, k = j * n + i;
    return (h[k] * (1 - gx) + h[k + 1] * gx) * (1 - gz) + (h[k + n] * (1 - gx) + h[k + n + 1] * gx) * gz;
  }
  N(x, z, out = V()) { const e = 1.2; return out.set(this.H(x - e, z) - this.H(x + e, z), 2 * e, this.H(x, z - e) - this.H(x, z + e)).normalize(); }
  slope(x, z) { return 1 - this.N(x, z, this._t ||= V()).y; }
  update(cam) {
    this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const p = cam.position, a = this.ia.array; let c = 0;
    const add = (x, z, s, L) => { if (c < this.max) { a[c * 4] = x; a[c * 4 + 1] = z; a[c * 4 + 2] = s; a[c * 4 + 3] = L; c++; } };
    const rec = (L, ix, iz) => {
      const s = 50 * (1 << L), x = ix * s - 800, z = iz * s - 800, cn = 32 >> L, b = this.lv[L], q = (iz * cn + ix) * 2, lo = b[q], hi = b[q + 1];
      this.box.min.set(x, lo - 1, z); this.box.max.set(x + s, hi + 1, z + s); if (!this.fr.intersectsBox(this.box)) return;
      const dx = Math.max(x - p.x, 0, p.x - x - s), dy = Math.max(lo - p.y, 0, p.y - hi), dz = Math.max(z - p.z, 0, p.z - z - s), d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (L === 0 || d > this.range[L - 1] * .985) { add(x, z, s, L); return; }
      for (let k = 0; k < 4; k++) rec(L - 1, ix * 2 + (k & 1), iz * 2 + (k >> 1));
    };
    rec(5, 0, 0); this.geo.instanceCount = c; this.ia.needsUpdate = true; this.count = c;
  }
  /** first hit of a ray with the ground, or null */
  ray(o, d, max = 200, step = 1) { let t = 0; while (t < max) { const y = o.y + d.y * t; if (y < this.H(o.x + d.x * t, o.z + d.z * t)) return t; t += step * (1 + t * .02); } return null; }
}
