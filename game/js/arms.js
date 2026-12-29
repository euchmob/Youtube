// The extra weapons: what they do, how they grow with each level, and how they are drawn.
{
  const F = G.fight, { clamp, lerp, smooth } = G, R = Math.random, TAU = Math.PI * 2, mx = G.mx, tube = G.tube, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const E = F.E, turn = d => Math.atan2(Math.sin(d), Math.cos(d)), hex = G.hex;

  // ---------- numbers for each level (1 to 6, then awakened) ----------
  const at = (a, L) => a[Math.min(L, a.length) - 1];
  const NUM = {
    blade: (L, x) => x ? { dmg: 32, every: .50, reach: 5.6, half: 1.5, wave: 3 } : { dmg: at([10, 15, 15, 15, 17, 25], L), every: at([.74, .74, .74, .60, .60, .56], L), reach: at([4.1, 4.1, 5, 5, 5, 5.2], L), half: at([1.08, 1.08, 1.32, 1.32, 1.32, 1.4], L), wave: L >= 5 ? 1 : 0 },
    fox: (L, x) => x ? { n: 9, dmg: 34, r: 2.9, spin: 3.0 } : { n: at([2, 3, 3, 4, 4, 6], L), dmg: at([9, 9, 14, 14, 20, 24], L), r: at([2.2, 2.2, 2.2, 2.5, 2.5, 2.6], L), spin: 2.6 },
    star: (L, x) => x ? { n: 12, dmg: 26, every: .95, pierce: 5 } : { n: at([1, 2, 2, 2, 3, 4], L), dmg: at([13, 13, 14, 20, 20, 23], L), every: at([1.3, 1.3, 1.2, 1.2, 1.05, .95], L), pierce: L >= 3 ? 3 : 1 },
    bolt: (L, x) => x ? { n: 7, dmg: 70, every: 1.6, r: 3.0 } : { n: at([1, 2, 2, 2, 3, 4], L), dmg: at([26, 26, 40, 40, 44, 50], L), every: at([2.6, 2.6, 2.6, 2.4, 2.3, 1.9], L), r: at([1.7, 1.7, 1.7, 2.5, 2.5, 2.6], L) },
    seal: (L, x) => x ? { n: 9, dmg: 46, every: 1.7, r: 2.4, cold: 1.6 } : { n: at([2, 3, 3, 4, 4, 6], L), dmg: at([15, 15, 22, 22, 24, 28], L), every: at([2.3, 2.3, 2.2, 2.2, 2.1, 1.9], L), r: 1.4, cold: L >= 5 ? 1.2 : 0 },
    fan: (L, x) => x ? { r: 7, dmg: 40, every: 2.4, storm: 2 } : { r: at([4.2, 5.2, 5.2, 5.2, 6.2, 6.4], L), dmg: at([9, 9, 16, 16, 18, 28], L), every: at([3.6, 3.6, 3.6, 2.8, 2.8, 2.5], L), storm: 0 },
    bomb: (L, x) => x ? { n: 4, dmg: 72, every: 2.2, r: 3.6, again: 1 } : { n: at([1, 1, 2, 2, 2, 3], L), dmg: at([32, 32, 34, 50, 52, 58], L), every: at([3.2, 3.2, 3.2, 3.1, 2.5, 2.3], L), r: at([2.7, 3.4, 3.4, 3.4, 3.5, 3.6], L) },
    koi: (L, x) => x ? { n: 1, dmg: 95, v: 12.5, dragon: 1 } : { n: at([1, 1, 2, 2, 2, 3], L), dmg: at([15, 24, 24, 26, 38, 44], L), v: at([7.5, 7.5, 7.5, 10, 10, 10.5], L) },
  };
  const lv = id => F.w[id] || 0, num = id => NUM[id](lv(id), F.evo[id]);
  F.syncBlade = () => { const b = num('blade'), a = F.st.area; Object.assign(F.blade, b, { reach: b.reach * (1 + (a - 1) * .6), every: b.every * F.st.cd }); };

  // ---------- drawing helpers: many copies of one shape in a single call ----------
  class Many {
    constructor(scene, geo, cap, names, mats) {
      this.cap = cap; this.n = 0; this.a = names.map(() => new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage));
      const g = this.g = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); names.forEach((n, i) => g.setAttribute(n, this.a[i]));
      this.m = mats.map(([mat, order]) => { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m); return m; });
    }
    put(...v) { if (this.n >= this.cap) return; const o = this.n++ * 4; for (let i = 0; i < v.length; i++) this.a[i >> 2].array[o + (i & 3)] = v[i]; }
    end() { const n = this.n; this.n = 0; this.g.instanceCount = n; for (const m of this.m) m.visible = n > 0; if (n) for (const a of this.a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } }
  }
  const QROT = 'vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }';
  const OBJ_V = `attribute vec4 color,aI,aQ,aT; varying vec4 vC; varying vec3 vW,vN; ${QROT} void main(){ vec3 p=position,n=normal;
    #ifdef WIG
    p.x+=sin(p.z*3.2-uTime*WIG+aT.w*6.28)*.20*smoothstep(.62,-1.1,p.z);
    #endif
    vec3 w=qr(aQ,p*aI.w)+aI.xyz; n=qr(aQ,n);
    #ifdef LINE
    w+=normalize(n)*clamp(distance(w,uCam)*.0015,.004,.03);
    #endif
    vC=vec4(color.rgb*aT.rgb,color.a); vW=w; vN=n; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
  const OBJ_F = `varying vec4 vC; varying vec3 vW,vN; void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 c=mix(cel(vC.rgb,n,1.),vC.rgb*1.06,vC.a), v=normalize(uCam-vW); c+=vC.rgb*pow(1.-max(dot(n,v),0.),2.2)*.45; gl_FragColor=vec4(fogged(c,vW),1.); }`;
  const OBJ_L = 'varying vec4 vC; varying vec3 vW,vN; void main(){ gl_FragColor=vec4(fogged(vec3(.16,.08,.20),vW),1.); }';
  const SPR_V = `attribute vec4 aA,aB,aC; varying vec2 vP; varying vec4 vB,vC; varying vec3 vW; void main(){ vP=position.xy; vB=aB; vC=aC; vW=aA.xyz; float a=aB.y; vec2 q=vec2(position.x,position.y*aC.w); q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; vec4 m=viewMatrix*vec4(aA.xyz,1.); m.xy+=q*aA.w*smoothstep(.35,2.1,-m.z); gl_Position=projectionMatrix*m; }`;
  const SPR_F = `varying vec2 vP; varying vec4 vB,vC; varying vec3 vW; void main(){ float r=length(vP),a=1.; vec3 c;
    if(vB.x<.5){ float h=(vP.y+.94)/1.94,n=texture2D(uNoise,vec2(vP.x*.42+vB.w,h*.55-uTime*1.05+vB.w)).b-.5,k=clamp(h,0.,1.); float w=h<.30?.62*sqrt(max(1.-pow((.30-h)/.30,2.),0.)):.62*pow(1.-(k-.30)/.70,1.15); float d=abs(vP.x+(n*.9+sin(h*7.-uTime*9.+vB.w*20.)*.10)*h)/max(w,.004)+n*1.5*smoothstep(.15,.7,h); if(d>1.||h<0.||h>1.) discard; c=vC.rgb*.80; c=mix(c,vC.rgb*1.15+.10,step(d,.74)); c=mix(c,vec3(1.),step(d+h*.75,.62)); a=min(1.,vB.z*3.); }
    else if(vB.x<1.5){ float q=texture2D(uNoise,vP*.17+vB.w).r-.5,d=r+q*.9+(1.-vB.z)*.42; if(d>.88) discard; c=mix(vC.rgb*.92,vec3(1.),smoothstep(.62,.12,d)*vB.z); a=min(1.,vB.z*2.6)*.92; }
    else if(vB.x<2.5){ if(r>1.) discard; c=mix(vC.rgb,vec3(1.),smoothstep(.42,.10,r)); a=(smoothstep(.46,.30,r)+.42*pow(1.-r,2.))*min(1.,vB.z*2.4); }
    else { if(r>1.) discard; c=vC.rgb; a=pow(1.-r,1.7)*.55*vB.z; }
    gl_FragColor=vec4(fogged(c,vW),a); }`;
  const ARC_V = `attribute vec4 aA,aB,aC,aD; varying vec2 vP; varying vec4 vC,vD; varying vec3 vW; void main(){
    vP=position.xy; vC=aC; vD=aD; float full=step(3.1,aB.y),a=position.x*aB.y,e=mix(pow(max(cos(position.x*1.56),0.),.8),1.,full),r=aA.w+aD.z*position.y*e;
    vec3 l=vec3(sin(a)*r,position.y*aB.z*e+(.5-position.x*position.x)*aD.w*(1.-full),-cos(a)*r); float c=cos(aB.w),s=sin(aB.w); l.xy=vec2(c*l.x-s*l.y,s*l.x+c*l.y); c=cos(aB.x); s=sin(aB.x);
    vW=aA.xyz+vec3(c*l.x+s*l.z,l.y,-s*l.x+c*l.z); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
  const ARC_F = `varying vec2 vP; varying vec4 vC,vD; varying vec3 vW; void main(){ float w=abs(vP.y),u=vP.x*.5+.5,b=texture2D(uNoise,vec2(u*2.-uTime*vD.y+vD.x,vP.y*.35+vD.x)).b-.5;
    float a=smoothstep(1.,.50,w+b*1.3+(1.-vC.a)*.55)*min(1.,vC.a*2.2); if(a<.02) discard; gl_FragColor=vec4(fogged(mix(vC.rgb,vec3(1.),smoothstep(.55,.05,w+b*.8)*.85),vW),a*.92); }`;
  const BOLT_V = `attribute vec4 aA,aB,aC; varying vec2 vP; varying vec4 vC; varying float vL; void main(){ vP=position.xy; vC=aC; vL=aB.y; float t=position.x,i=floor(t*16.+.5); vec2 j=vec2(hash(vec2(i+1.,aB.x*17.3)),hash(vec2(i+7.,aB.x*9.1+3.)))-.5; j*=1.25*smoothstep(0.,.14,t);
    vec3 p=aA.xyz+vec3(j.x,t*aA.w,j.y),s=normalize(cross(vec3(0.,1.,0.),uCam-p)); p+=s*position.y*aB.z*(1.+t)*min(1.,aB.y*1.6); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const BOLT_F = 'varying vec2 vP; varying vec4 vC; varying float vL; void main(){ float w=abs(vP.y); gl_FragColor=vec4(mix(vC.rgb,vec3(1.),smoothstep(.62,.34,w)),smoothstep(1.,.62,w)*min(1.,vL*2.)); }';

  // ---------- shapes ----------
  const sph = (a = 12, b = 9) => new THREE.SphereGeometry(1, a, b), cone = (r, h, s = 7) => new THREE.CylinderGeometry(0, r, h, s), shaped = (g, f) => { const p = g.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
  const flat = pts => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); b.computeVertexNormals(); return b; };
  const starGeo = () => { const g = new G.Geo(), T = [], n = 8, p = i => { const a = i / n * TAU, r = i % 2 ? .085 : .27; return [Math.cos(a) * r, 0, Math.sin(a) * r]; }; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = p(i), b = p((i + 1) % n), c = [0, s * .030, 0]; T.push(...(s > 0 ? [c, b, a] : [c, a, b])); } g.add(flat(T), '#dfe8fa', undefined, .35); g.add(new THREE.TorusGeometry(.050, .016, 6, 14), '#f0c257', mx(0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 2.2), .3); return g.build(); };
  const sealGeo = () => { const g = new G.Geo(), p = new THREE.PlaneGeometry(.20, .46, 2, 6); shaped(p, v => { v.z = Math.cos(v.y * 5) * .03; }); g.add(p, '#fffaf0', undefined, .5); const b = (w, h, x, y) => { const q = new THREE.PlaneGeometry(w, h); for (const s of [0, Math.PI]) g.add(q, '#e0364a', mx(x, y, Math.cos(y * 5) * .03 + (s ? -.006 : .006), 0, s, 0), .7); }; b(.13, .022, 0, .15); b(.022, .24, 0, .04); b(.12, .020, 0, .07); b(.10, .020, 0, -.01); b(.10, .075, 0, -.14); return g.build(); };
  const shellGeo = () => { const g = new G.Geo(); g.add(sph(14, 10), '#e0364a', mx(0, 0, 0, 0, 0, 0, .15), .2); g.add(new THREE.TorusGeometry(.148, .018, 6, 18), '#ffd166', mx(0, 0, 0, Math.PI / 2, 0, 0), .5); g.add(new THREE.TorusGeometry(.148, .018, 6, 18), '#ffd166', undefined, .5); g.add(tube([[0, .14, 0], [.01, .20, 0], [.04, .25, 0]], [.012, .012, .008], 5), '#fff6e2'); return g.build(); };
  const koiGeo = () => {
    const g = new G.Geo(), W = '#fff7ea', O = '#ff7a2e', body = k => v => { const z = v.z, t = (z + 1) / 2; const w = Math.pow(Math.max(0, Math.sin(Math.pow(t, .62) * Math.PI)), .72); v.x *= .17 * k * (w * .9 + .10) / Math.sqrt(Math.max(1 - z * z, .02)); v.y *= .21 * k * (w * .9 + .10) / Math.sqrt(Math.max(1 - z * z, .02)); v.z = z * .72; };
    const B = new THREE.SphereGeometry(1, 16, 18); B.rotateX(Math.PI / 2); g.add(shaped(B, body(1)), W, undefined, .32);
    for (const [z, y, a, s] of [[.40, .10, 0, .15], [.05, .13, .7, .17], [-.10, .09, -.9, .13], [-.42, .06, .2, .12]]) g.add(sph(12, 8), O, mx(Math.sin(a) * .09, y, z, 0, 0, 0, s * .82, s * .72, s * 1.25), .35);
    for (const s of [-1, 1]) { g.add(sph(8, 6), '#1d1430', mx(s * .125, .055, .52, 0, 0, 0, .030), .2); g.add(flat([[s * .13, -.05, .28], [s * .42, -.14, .02], [s * .15, -.07, .04], [s * .15, -.07, .04], [s * .42, -.14, .02], [s * .13, -.05, .28]]), '#ffb27a', undefined, .4); g.add(tube([[s * .06, -.04, .68], [s * .14, -.09, .74], [s * .18, -.17, .70]], [.012, .009, .003], 4), O); }
    g.add(flat([[0, .19, .22], [0, .40, -.10], [0, .15, -.28], [0, .15, -.28], [0, .40, -.10], [0, .19, .22]]), O, undefined, .4);
    for (const s of [-1, 1]) g.add(flat([[0, 0, -.66], [0, s * .34, -1.14], [0, s * .04, -.92], [0, s * .04, -.92], [0, s * .34, -1.14], [0, 0, -.66]]), s > 0 ? O : '#ffb27a', undefined, .4);
    return g.build();
  };
  const headGeo = () => {
    const g = new G.Geo(), C = '#ffc53d', M = '#ff5a3c', K = '#fff4d6'; g.add(shaped(sph(16, 12), v => { v.x *= .30 - v.z * .05; v.y *= .25 - Math.max(v.z, 0) * .07; v.z *= .42; }), C, undefined, .35); g.add(shaped(sph(14, 10), v => { v.x *= .19; v.y *= .115; v.z *= .34; }), C, mx(0, -.04, .40), .35); g.add(shaped(sph(12, 8), v => { v.x *= .16; v.y *= .07; v.z *= .30; }), K, mx(0, -.19, .30, .28, 0, 0), .3);
    for (const s of [-1, 1]) { g.add(sph(10, 8), '#fffbe0', mx(s * .17, .10, .24, 0, s * .5, 0, .075, .060, .05), 1); g.add(sph(8, 6), '#c2182e', mx(s * .185, .10, .275, 0, 0, 0, .026, .036, .03), 1); g.add(tube([[s * .12, .20, .02], [s * .22, .40, -.16], [s * .20, .56, -.38], [s * .28, .66, -.52]], [.050, .040, .026, .005], 7), K, undefined, .3); g.add(tube([[s * .10, -.04, .68], [s * .34, .02, .78], [s * .50, -.12, .52], [s * .62, -.06, .22]], [.022, .018, .012, .003], 5), M, undefined, .5); g.add(sph(7, 5), C, mx(s * .08, .055, .68, 0, 0, 0, .055), .35); g.add(cone(.022, .09, 5), K, mx(s * .09, -.13, .62, Math.PI, 0, 0)); }
    const r = G.rng(5); for (let i = 0; i < 18; i++) { const a = (i / 17 - .5) * 4.6, l = .30 + r() * .26, s = Math.sin(a), c = Math.cos(a); g.add(tube([[s * .20, c * .17, -.20], [s * .34, c * .30, -.36], [s * (.32 + l * .5), c * (.28 + l * .5), -.40 - l]], [.075, .055, .004], 5), i % 3 ? M : '#ff8a4a', undefined, .5); } return g.build();
  };
  const linkGeo = () => { const g = new G.Geo(); g.add(shaped(sph(12, 8), v => { v.x *= .25; v.y *= .25; v.z *= .36; }), '#ffc53d', undefined, .35); g.add(shaped(sph(10, 6), v => { v.x *= .18; v.y *= .16; v.z *= .34; }), '#fff4d6', mx(0, -.11, 0), .3); for (const z of [-.12, .08]) g.add(tube([[0, .18, z + .06], [0, .34, z - .08], [0, .42, z - .26]], [.075, .050, .004], 5), '#ff5a3c', undefined, .5); return g.build(); };
  const gemGeo = () => { const g = new G.Geo(), P = [], rr = []; for (let i = 0; i <= 9; i++) { const t = i / 9, a = 2.2 - t * 4.1; P.push([Math.cos(a) * .115 - .01, Math.sin(a) * .115, 0]); rr.push(lerp(.085, .012, Math.pow(t, .85))); } g.add(tube(P, rr, 9), '#ffffff', undefined, .55); g.add(sph(10, 8), '#ffffff', mx(P[0][0], P[0][1], 0, 0, 0, 0, .087), .55); for (const s of [-1, 1]) g.add(sph(7, 5), '#5a5a78', mx(P[0][0] + .006, P[0][1] - .006, s * .068, 0, 0, 0, .026, .026, .02), .4); return g.build(); };
  const chestGeo = () => { const g = new G.Geo(), b = (w, h, d) => new THREE.BoxGeometry(w, h, d), L = '#c92f3c', D = '#ffcf57'; g.add(b(.92, .44, .60), L, mx(0, .28, 0)); const lid = new THREE.CylinderGeometry(.30, .30, .92, 16, 1, false, 0, Math.PI); lid.rotateZ(Math.PI / 2); g.add(lid, '#de4350', mx(0, .50, 0, 0, 0, 0, 1, .85, 1)); for (const x of [-.40, 0, .40]) { g.add(b(.07, .47, .63), D, mx(x, .28, 0), .25); const r = new THREE.CylinderGeometry(.312, .312, .07, 16, 1, false, 0, Math.PI); r.rotateZ(Math.PI / 2); g.add(r, D, mx(x, .50, 0, 0, 0, 0, 1, .86, 1), .25); } g.add(b(.95, .05, .63), D, mx(0, .50, 0), .25); g.add(b(.95, .06, .63), D, mx(0, .07, 0), .25); for (const s of [-1, 1]) g.add(sph(10, 8), '#fff3b8', mx(0, .46, s * .32, 0, 0, 0, .085, .10, .04), .7); return g.build(); };
  const bellGeo = () => { const g = new G.Geo(); g.add(sph(18, 14), '#ffcf57', mx(0, 0, 0, 0, 0, 0, .22, .20, .22), .3); g.add(new THREE.TorusGeometry(.215, .022, 6, 22), '#e2a52c', mx(0, 0, 0, Math.PI / 2, 0, 0), .3); g.add(new THREE.BoxGeometry(.30, .025, .47), '#4a2418', mx(0, -.10, 0)); for (const s of [-1, 1]) g.add(tube([[0, .20, 0], [s * .13, .32, 0], [s * .20, .22, 0], [s * .02, .21, 0]], [.022, .035, .032, .015], 6), '#e0364a', undefined, .2); g.add(tube([[0, .20, 0], [0, .30, 0]], [.03, .02], 6), '#e0364a'); return g.build(); };

  let spr, arc, bolt, star, seal, shell, koi, head, link, gem, chestS, bellS;
  G.buildArms = scene => {
    const D = THREE.DoubleSide, quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    const grid = (n, m, f) => { const p = [], ix = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) p.push(...f(i / n, j / m)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
    const T = { transparent: true, depthWrite: false, side: D };
    spr = new Many(scene, quad, 560, ['aA', 'aB', 'aC'], [[G.mat(SPR_V, SPR_F, T), 9]]);
    arc = new Many(scene, grid(40, 2, (u, v) => [u * 2 - 1, v * 2 - 1, 0]), 70, ['aA', 'aB', 'aC', 'aD'], [[G.mat(ARC_V, ARC_F, T), 8]]);
    bolt = new Many(scene, grid(16, 2, (u, v) => [u, v * 2 - 1, 0]), 24, ['aA', 'aB', 'aC'], [[G.mat(BOLT_V, BOLT_F, T), 10]]);
    const solid = (geo, cap, line, defines = {}) => new Many(scene, geo, cap, ['aI', 'aQ', 'aT'], [[G.mat(OBJ_V, OBJ_F, { defines, side: D }), 3], ...(line ? [[G.mat(OBJ_V, OBJ_L, { defines: { ...defines, LINE: 1 }, side: THREE.BackSide }), 3]] : [])]);
    star = solid(starGeo(), 60, 1); seal = solid(sealGeo(), 40, 0); shell = solid(shellGeo(), 14, 1); koi = solid(koiGeo(), 4, 1, { WIG: '9.' }); head = solid(headGeo(), 2, 1); link = solid(linkGeo(), 40, 1); gem = solid(gemGeo(), 170, 0);
    const still = (geo, cap) => { const a = new G.InstSet(geo, G.solidMat({ INST: 1, SOFT: '.5' }), cap, 0, 3, scene), b = new G.InstSet(geo, G.depthMat({ INST: 1 }), cap, 2, 3, scene); return { push(t) { a.push(t); b.push(t); }, end() { a.end(); b.end(); } }; };
    chestS = still(chestGeo(), 6); bellS = still(bellGeo(), 8); chestS.end(); bellS.end();
  };

  // ---------- small moving lights ----------
  const sparks = [], C = {}; const col = h => C[h] || (C[h] = hex(h));
  const spark = (kind, x, y, z, vx, vy, vz, size, life, c, o = {}) => { if (sparks.length < 430) sparks.push({ kind, x, y, z, vx, vy, vz, size, life, t: 0, c: col(c), seed: R(), g: o.g || 0, drag: o.drag ?? 2, sy: o.sy || 1, grow: o.grow || 0 }); };
  F.spark = spark;
  const rings = [], bolts = [];
  const ring = (x, y, z, r, c, o = {}) => rings.push({ x, y, z, r, c: col(c), t: 0, life: o.life || .38, h: o.h ?? .05, flare: o.flare ?? .55, from: o.from ?? .3, spin: o.spin ?? .4, seed: R() }); F.ring = ring;
  const blast = (x, y, z, r, dmg, push, o) => { let n = 0; for (const e of E) { if (e.dead) continue; const T = G.FOES[e.k], dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz) || 1e-3; if (d > r + T.r || Math.abs(e.y + T.mid - y) > r + 1.8) continue; if (F.hit(e, dmg, dx / d, dz / d, push, o)) n++; } return n; };

  // enemies worth aiming at, the ones in front of you first
  const aim = (P, range, half = 1.0) => E.filter(e => !e.dead && e.born > .6 && e.d < range).map(e => ({ e, q: e.d + (Math.abs(turn(Math.atan2(-(e.x - P.x), -(e.z - P.z)) - P.yaw)) > half ? 30 : 0) })).sort((a, b) => a.q - b.q).map(o => o.e);
  const mid = e => e.y + G.FOES[e.k].mid * e.s / G.FOES[e.k].s;

  // ---------- every weapon in motion ----------
  let tmr = {}, foxA = 0; const shots = [], gusts = [], storms = [], fish = [], later = [];
  const ready = (id, every, dt) => { tmr[id] = (tmr[id] ?? .8) - dt; if (tmr[id] > 0) return false; tmr[id] = every * F.st.cd; return true; };
  const wave = (P, yaw, dmg, big, off = 0) => { const a = yaw + off; shots.push({ k: 'wave', x: P.x - Math.sin(a) * 1.2, y: P.y + 1.15, z: P.z - Math.cos(a) * 1.2, vx: -Math.sin(a) * 15, vy: 0, vz: -Math.cos(a) * 15, yaw: a, t: 0, life: .72, dmg, hit: [], pierce: 99, r: 1.5 * big, tilt: (R() - .5) * .9, by: 'blade' }); };
  F.bladeWave = (P, yaw, k) => { const b = F.blade; if (!b.wave) return; if (b.wave === 3) { wave(P, yaw, b.dmg * .8, 1.25 * F.st.area); if (k === 2) { wave(P, yaw, b.dmg * .8, 1.1 * F.st.area, .5); wave(P, yaw, b.dmg * .8, 1.1 * F.st.area, -.5); } } else if (k === 2) wave(P, yaw, b.dmg, F.st.area); };

  const boom = (x, y, z, N, evo, small) => {
    const pal = [['#ff5f9e', '#ffd1e6'], ['#ffc53d', '#fff3b8'], ['#54d6ff', '#d8f6ff'], ['#8be36a', '#eaffd0'], ['#c08bff', '#efe0ff']][R() * 5 | 0], r = N.r * F.st.area * (small ? .7 : 1), n = small ? 18 : F.lite ? 26 : 40;
    for (let i = 0; i < n; i++) { const u = R() * 2 - 1, a = R() * TAU, s = Math.sqrt(1 - u * u), v = r * 3.1 * (.75 + R() * .3); spark(2, x, y, z, Math.cos(a) * s * v, Math.abs(u) * v * .9 + .6, Math.sin(a) * s * v, .13 + R() * .10, .55 + R() * .5, pal[i % 3 ? 0 : 1], { g: 4.5, drag: 3.2 }); }
    spark(1, x, y + .2, z, 0, .4, 0, r * .36, .24, pal[0]); spark(3, x, y, z, 0, 0, 0, r * 1.5, .32, pal[1]); ring(x, Math.max(G.terrainH(x, z), 0) + .12, z, r, pal[0]);
    blast(x, y, z, r, N.dmg * (small ? .35 : 1), 9, { by: 'bomb', stun: 1 }); const d = Math.hypot(x - F.px, z - F.pz); if (d < 16) F.shake = Math.max(F.shake, .35 * (1 - d / 18)); G.sound.play('boom');
    if (evo && !small) for (let i = 0; i < 2; i++) later.push({ t: .22 + i * .15, f: () => { const a = R() * TAU, q = r * (.7 + R() * .5); boom(x + Math.cos(a) * q, y + .6 + R(), z + Math.sin(a) * q, N, 0, 1); } });
  };

  let castT = 0; const wave1 = () => { if (F.T - castT > 1.6 || F.T < castT) { castT = F.T; F.cast = 1; } };   // the free hand moves now and then, not on every shot
  const cast = (dt, ctx) => {
    const { P } = ctx, S = F.st, w = F.w, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), y0 = P.y + 1.25; let t;
    if (w.star) { const N = num('star'), n = N.n + S.extra; if (ready('star', N.every, dt)) { t = aim(P, 18); if (!t.length) tmr.star = .15; else {
      const shoot = a => (vy = 0) => shots.push({ k: 'star', x: P.x + Math.sin(a) * -.5, y: y0, z: P.z - Math.cos(a) * .5, vx: -Math.sin(a) * 20, vy, vz: -Math.cos(a) * 20, t: 0, life: .95, dmg: N.dmg, hit: [], pierce: N.pierce, r: .55, rot: R() * TAU, by: 'star', gold: F.evo.star });
      if (F.evo.star) for (let i = 0; i < n; i++) shoot(P.yaw + i / n * TAU)(); else for (let i = 0; i < n; i++) { const e = t[i % t.length], d = Math.hypot(e.x - P.x, e.z - P.z), rep = i / t.length | 0; shoot(Math.atan2(-(e.x - P.x), -(e.z - P.z)) + (rep ? (rep % 2 ? 1 : -1) * .14 * Math.ceil(rep / 2) : 0))((mid(e) - y0) / (d / 20)); }
      wave1(); G.sound.play('throw'); } } }
    if (w.bolt) { const N = num('bolt'), n = N.n + S.extra; if (ready('bolt', N.every, dt)) { t = aim(P, 15, 1.15); if (!t.length) tmr.bolt = .15; else { const pool = t.slice(0, Math.max(6, n * 2)); for (let i = 0; i < n && pool.length; i++) { const e = pool.splice(R() * pool.length | 0, 1)[0]; later.push({ t: i * .09, f: () => { const g = Math.max(G.terrainH(e.x, e.z), 0), r = N.r * S.area, c = F.evo.bolt ? '#ffd34d' : '#9fa8ff'; bolts.push({ x: e.x, y: g, z: e.z, t: 0, seed: R(), c: col(c) }, { x: e.x, y: g, z: e.z, t: .04, seed: R(), c: col(c) }); ring(e.x, g + .14, e.z, r, c, { life: .28, flare: .3 }); spark(3, e.x, g + .8, e.z, 0, 0, 0, r * 1.5, .26, c); spark(1, e.x, g + .5, e.z, 0, .5, 0, r * .45, .22, c); for (let k = 0; k < 7; k++) { const a = R() * TAU; spark(2, e.x, g + .3, e.z, Math.cos(a) * 5, 2 + R() * 3, Math.sin(a) * 5, .08, .4, '#fff6c8', { g: 9 }); } blast(e.x, g + .8, e.z, r, N.dmg, 4, { by: 'bolt', stun: 1 }); G.sound.play('thunder'); if (e.d < 6) F.shake = Math.max(F.shake, .22); } }); } } } }
    if (w.seal) { const N = num('seal'), n = N.n + S.extra; if (ready('seal', N.every, dt)) { t = aim(P, 16, 1.3); if (!t.length) tmr.seal = .15; else { for (let i = 0; i < n; i++) { const a = P.yaw + (i / (n - 1 || 1) - .5) * 2.4, e = t[i % t.length]; shots.push({ k: 'seal', x: P.x - Math.sin(a) * .7, y: P.y + 1.3, z: P.z - Math.cos(a) * .7, vx: -Math.sin(a) * 4.5, vy: 1.6, vz: -Math.cos(a) * 4.5, t: -.04 * i, life: 3.4, dmg: N.dmg, hit: [], pierce: 1, r: .6, to: e, N, by: 'seal' }); } wave1(); G.sound.play('paper'); } } }
    if (w.fan) { const N = num('fan'); if (ready('fan', N.every, dt)) { if (!E.some(e => !e.dead && e.d < N.r * S.area + .5)) tmr.fan = .12; else { gusts.push({ x: P.x, y: P.y, z: P.z, t: 0, r: N.r * S.area, dmg: N.dmg, hit: new Set() }); wave1(); G.sound.play('gust'); for (let i = 0; i < N.storm; i++) { const a = P.yaw + (i ? .7 : -.7); if (storms.length < 5) storms.push({ x: P.x - Math.sin(a) * 2, z: P.z - Math.cos(a) * 2, a, t: 0, life: 6, tick: 0, seed: R(), dmg: N.dmg * .42 }); } } } }
    if (w.bomb) { const N = num('bomb'), n = N.n + S.extra; if (ready('bomb', N.every, dt)) { t = aim(P, 17, 1.2); t = t.filter(e => e.d > 2.8).concat(t.filter(e => e.d <= 2.8)); if (!t.length) tmr.bomb = .15; else { for (let i = 0; i < n; i++) { const e = t[Math.min(t.length - 1, i * 3 % t.length)], T = .72 + i * .07, gx = e.x + e.vx * T * .6 + (R() - .5) * (i ? 2 : .4), gz = e.z + e.vz * T * .6 + (R() - .5) * (i ? 2 : .4), gy = Math.max(G.terrainH(gx, gz), 0) + .7, x = P.x + fx * .5, z = P.z + fz * .5; shots.push({ k: 'bomb', x, y: y0, z, vx: (gx - x) / T, vz: (gz - z) / T, vy: (gy - y0) / T + 5.5 * T, t: 0, life: T, dmg: 0, r: 0, N, by: 'bomb', evo: F.evo.bomb }); } wave1(); G.sound.play('throw'); } } }
  };

  const hitCd = (e, key, gap) => { const m = e.cd || (e.cd = {}); if ((m[key] || 0) > F.T) return false; m[key] = F.T + gap; return true; };
  const stepAll = (dt, ctx) => {
    const { P } = ctx, S = F.st; F.px = P.x; F.pz = P.z; F.cast = Math.max(0, (F.cast || 0) - dt * 3.2);
    for (let i = later.length; i--;) { const l = later[i]; l.t -= dt; if (l.t <= 0) { later.splice(i, 1); l.f(); } }
    if (!F.over && !ctx.hidden) cast(dt, ctx);
    // fox fire circles around you
    if (F.w.fox && !F.over) { const N = num('fox'), n = N.n + S.extra, r = N.r * lerp(1, S.area, .8), evo = F.evo.fox, c = evo ? '#ffb43d' : '#58b8ff'; foxA += dt * N.spin; for (let i = 0; i < n; i++) { const two = evo && i < 3, a = two ? i / 3 * TAU - foxA * .8 : foxA + i / (evo ? n - 3 : n) * TAU, q = two ? r * .66 : r, x = P.x + Math.cos(a) * q, z = P.z + Math.sin(a) * q, y = Math.max(P.y + .80 + Math.sin(foxA * 1.7 + i * 2) * .14, .35); spr.put(x, y + .10, z, .36, 0, 0, 1, i * .37 % 1, ...col(c), 1.4); spr.put(x, y, z, .72, 3, 0, 1, 0, ...col(c), 1); if (R() < dt * 9) spark(2, x, y, z, 0, .8, 0, .06, .4, c); for (const e of E) if (!e.dead && Math.abs(mid(e) - y) < 1.7 && Math.hypot(e.x - x, e.z - z) < .62 + G.FOES[e.k].r && hitCd(e, 'fox', .42)) F.hit(e, N.dmg, (e.x - P.x) / e.d, (e.z - P.z) / e.d, 5, { by: 'fox' }); } }
    // things that fly
    for (let i = shots.length; i--;) {
      const s = shots[i]; s.t += dt; let end = s.t > s.life;
      if (s.k === 'bomb') { s.vy -= 11 * dt; if (R() < .8) spark(2, s.x, s.y, s.z, (R() - .5), (R() - .5), (R() - .5), .07, .35, '#ffd166'); if (end) boom(s.x, Math.max(s.y, .4), s.z, s.N, s.evo); }
      if (s.k === 'seal' && s.t > .30) { if (!s.to || s.to.dead) { let b = null, bd = 18; for (const e of E) if (!e.dead && e.born > .5) { const d = Math.hypot(e.x - s.x, e.z - s.z); if (d < bd) { bd = d; b = e; } } s.to = b; } if (s.to) { const dx = s.to.x - s.x, dy = mid(s.to) - s.y, dz = s.to.z - s.z, l = Math.hypot(dx, dy, dz) || 1, k = 1 - Math.exp(-dt * (4 + s.t * 5)); s.vx += (dx / l * 13 - s.vx) * k; s.vy += (dy / l * 13 - s.vy) * k; s.vz += (dz / l * 13 - s.vz) * k; } }
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.k === 'star') s.rot += dt * 26; if (s.k === 'wave') s.y = lerp(s.y, Math.max(G.terrainH(s.x, s.z), 0) + 1.15, .2);
      if (!end && s.k !== 'bomb' && s.t > 0) for (const e of E) {
        if (e.dead || e.born < .5 || s.hit.includes(e)) continue; const T = G.FOES[e.k], dx = e.x - s.x, dz = e.z - s.z, big = s.k === 'wave' ? s.r : s.r; if (dx * dx + dz * dz > (big + T.r) * (big + T.r) || Math.abs(mid(e) - s.y) > 1.5 + T.mid * .4) continue; s.hit.push(e); const l = Math.hypot(s.vx, s.vz) || 1;
        if (s.k === 'seal') { const r = s.N.r * S.area; spark(1, s.x, s.y, s.z, 0, .3, 0, r * .55, .28, '#ff8fa8'); ring(s.x, s.y, s.z, r, '#ff6f8e', { life: .3, flare: .3 }); for (let k = 0; k < 6; k++) spark(2, s.x, s.y, s.z, (R() - .5) * 7, R() * 4, (R() - .5) * 7, .07, .4, '#fff1d0', { g: 6 }); blast(s.x, s.y, s.z, r, s.dmg, 4, { by: 'seal', cold: s.N.cold }); G.sound.play('seal'); end = true; break; }
        F.hit(e, s.dmg, s.vx / l, s.vz / l, s.k === 'wave' ? 6 : 3, { by: s.by, stun: s.k === 'wave' }); if (--s.pierce <= 0) { end = true; break; }
      }
      if (end) shots.splice(i, 1);
    }
    for (let i = gusts.length; i--;) { const g = gusts[i]; g.t += dt; const r = g.r * smooth(-.05, .42, g.t); for (const e of E) if (!e.dead && !g.hit.has(e)) { const d = Math.hypot(e.x - g.x, e.z - g.z); if (d < r + .4 && Math.abs(e.y - g.y) < 4) { g.hit.add(e); F.hit(e, g.dmg, (e.x - g.x) / (d || 1), (e.z - g.z) / (d || 1), 17, { by: 'fan', stun: 1 }); } } if (g.t > .60) gusts.splice(i, 1); }
    for (let i = storms.length; i--;) { const s = storms[i]; s.t += dt; s.a += Math.sin(s.t * 1.3 + s.seed * 9) * dt * 1.1; s.x -= Math.sin(s.a) * 3.2 * dt; s.z -= Math.cos(s.a) * 3.2 * dt; s.tick -= dt; const go = s.tick <= 0; if (go) s.tick = .32; for (const e of E) if (!e.dead) { const dx = s.x - e.x, dz = s.z - e.z, d = Math.hypot(dx, dz) || 1; if (d < 3.4 && e.k !== 3) { e.x += dx / d * dt * 2.6; e.z += dz / d * dt * 2.6; } if (go && d < 1.9 * S.area) F.hit(e, s.dmg, -dz / d, dx / d, 3, { by: 'fan' }); } if (s.t > s.life) storms.splice(i, 1); }
    // spirit fish, or the dragon it becomes
    const N = F.w.koi && !F.over ? num('koi') : null, want = N ? N.n : 0; while (fish.length > want || (N && fish[0] && !!fish[0].dragon !== !!N.dragon)) fish.pop();
    while (fish.length < want) { const a = R() * TAU; fish.push({ x: P.x + Math.cos(a) * 2, y: P.y + 2, z: P.z + Math.sin(a) * 2, vx: 0, vy: 0, vz: -6, seed: R(), dragon: N.dragon, to: null, t: 0, path: [] }); }
    fish.forEach((f, i) => {
      f.t -= dt; if (!f.to || f.to.dead || f.to.d > 15 || f.t <= 0) { const t = aim(P, 13, 1.2); f.to = t.length ? t[(i + (R() * Math.min(3, t.length) | 0)) % t.length] : null; f.t = 1.1 + R(); }
      const a = F.T * 1.1 + i * 2.1, tx = f.to ? f.to.x : P.x + Math.cos(a) * 2.9, ty = f.to ? (f.dragon ? Math.max(mid(f.to), Math.max(G.terrainH(f.to.x, f.to.z), 0) + 1.55) : mid(f.to) + .35) : P.y + 1.9, tz = f.to ? f.to.z : P.z + Math.sin(a) * 2.9, dx = tx - f.x, dy = ty - f.y, dz = tz - f.z, l = Math.hypot(dx, dy, dz) || 1, v = f.to ? N.v : Math.min(N.v, 2 + l * 2.5), k = 1 - Math.exp(-dt * (f.dragon ? 3.0 : 3.6));
      const near = Math.hypot(f.x - P.x, f.z - P.z) || 1, keep = f.dragon ? 3.2 : 1.9, away = near < keep ? (keep - near) / near * 9 * dt * 6 : 0; f.vx += (f.x - P.x) * away; f.vz += (f.z - P.z) * away; f.vx += (dx / l * v - f.vx) * k; f.vy += (dy / l * v - f.vy) * k; f.vz += (dz / l * v - f.vz) * k; f.x += f.vx * dt; f.y = Math.max(f.y + f.vy * dt, Math.max(G.terrainH(f.x, f.z), 0) + .35); f.z += f.vz * dt; const far = Math.hypot(f.x - P.x, f.z - P.z); if (far > 26) { f.x = P.x; f.z = P.z; f.y = P.y + 2.4; f.path.length = 0; }
      const rr = (f.dragon ? 1.35 : .62) * lerp(1, S.area, .6); for (const e of E) if (!e.dead && Math.hypot(e.x - f.x, e.z - f.z) < rr + G.FOES[e.k].r && Math.abs(mid(e) - f.y) < 1.6 && hitCd(e, 'koi' + (f.dragon ? '' : i), .5)) { const q = Math.hypot(f.vx, f.vz) || 1; F.hit(e, N.dmg, f.vx / q, f.vz / q, 5, { by: 'koi', stun: 1 }); if (f.dragon) F.hp = Math.min(S.hpMax, F.hp + .35); for (let j = 0; j < 4; j++) spark(2, f.x, f.y, f.z, (R() - .5) * 6, R() * 3, (R() - .5) * 6, .08, .4, f.dragon ? '#ffd34d' : '#8fe3ff', { g: 7 }); }
      if (R() < dt * 14) spark(2, f.x - f.vx * .06, f.y, f.z - f.vz * .06, (R() - .5) * .6, .3, (R() - .5) * .6, .06, .5, f.dragon ? '#ffc53d' : '#a8ecff');
      if (f.dragon) { const h = f.path[0]; if (!h || Math.hypot(h[0] - f.x, h[1] - f.y, h[2] - f.z) > .10) { f.path.unshift([f.x, f.y, f.z]); if (f.path.length > 110) f.path.pop(); } }
    });
    for (let i = sparks.length; i--;) { const s = sparks[i]; s.t += dt; if (s.t >= s.life) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; } const k = Math.exp(-dt * s.drag); s.vx *= k; s.vz *= k; s.vy = s.vy * k - s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; }
    for (const L of [rings, bolts]) for (let i = L.length; i--;) { L[i].t += dt; if (L[i].t > (L[i].life || .30)) L.splice(i, 1); }
  };

  // ---------- drawing ----------
  const q = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), q2 = new THREE.Quaternion(), X = V3(1, 0, 0), Y = V3(0, 1, 0);
  const face = (vx, vy, vz) => { eu.set(-Math.atan2(vy, Math.hypot(vx, vz)), Math.atan2(vx, vz), 0); return q.setFromEuler(eu); };
  const W1 = [1, 1, 1], GEMC = [col('#5fc8ff'), col('#6fe07a'), col('#ff6f9e'), col('#ffc53d')], pinks = col('#ff8fc4'), wind = col('#8ff0c8');
  const drawAll = ctx => {
    const { P, cam } = ctx, t = G.U.uTime.value;
    for (const s of shots) {
      if (s.k === 'star') { q.setFromAxisAngle(X, .55).premultiply(q2.setFromAxisAngle(Y, Math.atan2(s.vx, s.vz) + Math.PI)).multiply(q2.setFromAxisAngle(Y, s.rot)); star.put(s.x, s.y, s.z, s.gold ? 1.35 : 1.1, q.x, q.y, q.z, q.w, ...(s.gold ? [1, .86, .45] : W1), 0); spr.put(s.x - s.vx * .012, s.y, s.z - s.vz * .012, .34, 3, 0, 1, 0, ...(s.gold ? GEMC[3] : GEMC[0]), 1); }
      else if (s.k === 'seal') { q.setFromAxisAngle(Y, Math.atan2(cam.position.x - s.x, cam.position.z - s.z) + Math.sin(t * 9 + s.life * 7) * .5); q.multiply(q2.setFromAxisAngle(X, Math.sin(t * 7) * .25)); seal.put(s.x, s.y, s.z, .95, q.x, q.y, q.z, q.w, 1, 1, 1, 0); spr.put(s.x, s.y, s.z, .42, 3, 0, 1, 0, ...GEMC[2], 1); }
      else if (s.k === 'bomb') { eu.set(s.t * 7, s.t * 5, 0); q.setFromEuler(eu); shell.put(s.x, s.y, s.z, 1.1, q.x, q.y, q.z, q.w, 1, 1, 1, 0); spr.put(s.x, s.y, s.z, .5, 3, 0, 1, 0, ...GEMC[3], 1); }
      else { const r = s.r * 1.25, k = Math.min(1, (s.life - s.t) * 4) * Math.min(1, .3 + s.t * 6); arc.put(s.x + Math.sin(s.yaw) * r, s.y, s.z + Math.cos(s.yaw) * r, r, s.yaw, .95, .34, s.tilt, ...pinks, k, s.life * 3 % 1, .5, .10, .22); }
    }
    for (const g of gusts) { const k = 1 - g.t / .60; for (let i = 0; i < 3; i++) { const r = g.r * smooth(-.05, .42, g.t - i * .05); if (r > .5) arc.put(g.x, Math.max(G.terrainH(g.x, g.z), 0) + .35 + i * .5, g.z, r, i * 2, 3.1416, .34 - i * .05, 0, ...wind, k * (1 - i * .2), i * .37, 1.1 + i * .3, .22, 0); } }
    for (const s of storms) { const k = Math.min(1, s.t * 2, (s.life - s.t) * 2), g = Math.max(G.terrainH(s.x, s.z), 0); for (let i = 0; i < 7; i++) arc.put(s.x + Math.sin(t * 3 + i * .8) * .09 * i, g + .2 + i * .52, s.z + Math.cos(t * 3 + i * .8) * .09 * i, (.38 + i * .24) * k * F.st.area, t * (9 - i) + i, 3.1416, .34, Math.sin(t * 4 + i) * .10, ...wind, k * .95, i * .21, 1.6, .10, 0); }
    for (const r of rings) { const k = 1 - r.t / r.life, u = 1 - k * k; arc.put(r.x, r.y, r.z, r.r * lerp(r.from, 1, u), 0, 3.1416, r.h, 0, ...r.c, k, r.seed, r.spin, r.flare * r.r * .5, 0); }
    for (const b of bolts) { const k = 1 - b.t / .30; if (k > 0) bolt.put(b.x, b.y, b.z, 17, b.seed + Math.floor(b.t * 22) * .137, k, .12, 0, ...b.c, 0); }
    for (const f of fish) {
      face(f.vx, f.vy * .8, f.vz);
      if (!f.dragon) { koi.put(f.x, f.y, f.z, 1.05, q.x, q.y, q.z, q.w, 1, 1, 1, f.seed); spr.put(f.x, f.y, f.z, 1.1, 3, 0, .8, 0, ...GEMC[0], 1); }
      else { head.put(f.x, f.y, f.z, .98, q.x, q.y, q.z, q.w, 1, 1, 1, 0); spr.put(f.x, f.y, f.z, 1.9, 3, 0, .9, 0, ...GEMC[3], 1); const p = f.path; for (let i = 1; i < 26; i++) { const a = p[i * 3], b = p[i * 3 - 3]; if (!a) break; if (!ctx.outside && Math.hypot(a[0] - cam.position.x, a[1] - cam.position.y, a[2] - cam.position.z) < 1.3) continue; const w = Math.sin(t * 7 - i * .7) * .10, s = .92 * (i < 3 ? .9 : 1) * lerp(1, .28, Math.pow(i / 26, 1.4)); face(b[0] - a[0], b[1] - a[1], b[2] - a[2]); link.put(a[0], a[1] + w, a[2], s, q.x, q.y, q.z, q.w, 1, 1, 1, 0); } }
    }
    for (const g of F.gems) { q.setFromAxisAngle(Y, g.t * 2.4 + g.x); const v = g.v >= 60 ? 3 : g.v >= 12 ? 2 : g.v >= 4 ? 1 : 0, s = [.82, .98, 1.25, 1.6][v]; gem.put(g.x, g.y, g.z, s * Math.min(1, g.t * 4), q.x, q.y, q.z, q.w, ...GEMC[v], 0); if (v > 1 || g.fly) spr.put(g.x, g.y, g.z, .42 * s, 3, 0, 1, 0, ...GEMC[v], 1); }
    for (const f of F.food) if (f.kind === 'chest') { chestS.push(f); spr.put(f.x, f.y + .5, f.z, 1.5 + Math.sin(t * 3) * .15, 3, 0, .8, 0, ...GEMC[3], 1); } else if (f.kind === 'bell') bellS.push(f);
    for (const s of sparks) { const k = 1 - s.t / s.life; spr.put(s.x, s.y, s.z, s.size * (s.kind === 1 ? 1.25 - .5 * k : s.kind === 2 ? .4 + .6 * k : 1), s.kind, 0, k, s.seed, ...s.c, s.sy); }
    for (const m of [spr, arc, bolt, star, seal, shell, koi, head, link, gem]) m.end(); chestS.end(); bellS.end();
  };

  G.arms = {
    NUM, num, step: stepAll, draw: drawAll,
    reset() { for (const a of [shots, gusts, storms, fish, later, sparks, rings, bolts]) a.length = 0; tmr = {}; F.cast = 0; },
    hide() { for (const m of [spr, arc, bolt, star, seal, shell, koi, head, link, gem]) { m.n = 0; m.end(); } chestS.end(); bellS.end(); },
    count: () => ({ shots: shots.length, sparks: sparks.length, rings: rings.length, fish: fish.length, storms: storms.length }),
  };
}
