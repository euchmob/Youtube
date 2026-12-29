// The enemies: four yokai, drawn as instances and animated on the GPU, with simple group AI on the CPU.
// Every model faces +z and stands on y = 0.
{
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), mx = G.mx, { clamp, lerp, smooth } = G; let detail = 1; const few = (n, m) => detail === 1 ? n : Math.max(m, Math.round(n * detail)), tube = (p, r, s) => G.tube(p, r, few(s, 4));
  const sph = (a = 14, b = 10) => new THREE.SphereGeometry(1, few(a, 5), few(b, 4)), cyl = (a, b, h, s = 12) => new THREE.CylinderGeometry(a, b, h, few(s, 4)), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const shaped = (g, f) => { const p = g.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };

  // Geo with one more attribute: which limb a vertex belongs to, and where that limb is hinged.
  class Body extends G.Geo {
    constructor() { super(); this.q = []; this.limb = [0, 0, 0, 0]; }
    on(id = 0, x = 0, y = 0, z = 0) { this.limb = [id, x, y, z]; return this; }
    add(g, c, m, glow) { super.add(g, c, m, glow); for (let i = 0; i < g.attributes.position.count; i++) this.q.push(...this.limb); return this; }
    build() { const g = super.build(); g.setAttribute('aP', new THREE.Float32BufferAttribute(this.q, 4)); return g; }
  }

  // ---------- models ----------
  const shade = () => {                             // shadow spirit: a dark flame with eyes
    const g = new Body();
    const flame = k => v => { const t = Math.max(0, v.y); v.x *= .44 * k * (1 - .34 * t * t); v.z = v.z * .42 * k * (1 - .34 * t * t) - .20 * t * t * t; v.y = v.y < 0 ? v.y * .34 : v.y * .50 + t * t * t * .34; v.y += .35; };
    g.add(shaped(sph(26, 22), flame(1)), '#4a3578'); g.add(shaped(sph(24, 20), v => { flame(.80)(v); v.y = v.y * 1.0 - .02; v.z += .085; }), '#6b4fa6');
    for (const s of [-1, 1]) {
      g.add(tube([[s * .20, .66, .02], [s * .29, .80, .02], [s * .27, .94, -.02]], [.062, .042, .004], 7), '#f2e3c4');
      g.add(sph(10, 8), '#ffe35a', mx(s * .150, .47, .395, 0, s * .32, s * -.30, .088, .118, .040), 1); g.add(sph(8, 6), '#2a1740', mx(s * .138, .46, .432, 0, 0, 0, .026, .052, .014), 1);
      g.add(tube([[s * .36, .36, .10], [s * .50, .30, .20], [s * .56, .36, .30]], [.075, .060, .012], 7), '#4a3578');
    }
    const m = []; for (let i = 0; i <= 8; i++) { const t = i / 4 - 1; m.push([t * .15, .27 + t * t * .045 + (i % 2 ? -.028 : .012), .425 - t * t * .03]); } g.add(tube(m, m.map((_, i) => i % 8 ? .015 : .004), 5), '#ff7a9a', undefined, 1);
    return g.build();
  };
  const umbrella = () => {                          // karakasa: one eye, one leg, a long tongue
    const g = new Body(), n = 10, y0 = .62, y1 = 1.62, R = .50;
    g.on(3, 0, y1, 0);
    for (let i = 0; i < n; i++) {
      const a0 = (i - .5) / n * 6.2832, a1 = (i + .5) / n * 6.2832, P = [], I = [], S = few(4, 2), T = few(5, 3);
      for (let j = 0; j <= T; j++) for (let k = 0; k <= S; k++) { const t = j / T, u = k / S, a = lerp(a0, a1, u), dip = Math.sin(u * 3.1416), r = (R * Math.pow(t, .82) + .015) * (1 - .10 * dip * t); P.push(Math.sin(a) * r, y1 - (y1 - y0) * t + dip * .085 * t * t, Math.cos(a) * r); }
      for (let j = 0; j < T; j++) for (let k = 0; k < S; k++) { const q = j * (S + 1) + k; I.push(q, q + S + 1, q + 1, q + 1, q + S + 1, q + S + 2); }
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setIndex(I); b.computeVertexNormals(); g.add(b, i % 2 ? '#e9d9b6' : '#d2463c');
      g.add(tube([[Math.sin(a0) * .02, y1, Math.cos(a0) * .02], [Math.sin(a0) * R * .55, (y0 + y1) / 2 + .06, Math.cos(a0) * R * .55], [Math.sin(a0) * R * 1.03, y0 - .02, Math.cos(a0) * R * 1.03]], [.012, .013, .016], 5), '#5b3a3c');
    }
    g.on(); g.add(cyl(.028, .06, .16, 8), '#5b3a3c', mx(0, y1 + .05, 0)); g.add(sph(8, 6), '#f0c257', mx(0, y1 + .15, 0, 0, 0, 0, .045));
    g.add(sph(16, 12), '#fffdf4', mx(0, 1.10, .265, -.42, 0, 0, .175, .165, .095), .75); g.add(sph(12, 9), '#f0a52a', mx(0, 1.085, .345, -.42, 0, 0, .088, .088, .040), 1); g.add(sph(10, 8), '#241530', mx(0, 1.08, .372, -.42, 0, 0, .040, .056, .026), 1);
    g.add(tube([[-.20, 1.27, .20], [0, 1.315, .245], [.20, 1.27, .20]], [.014, .030, .014], 6), '#5b2430');
    g.add(sph(12, 8), '#4a1424', mx(0, .815, .405, -.38, 0, 0, .155, .070, .045)); for (const s of [-1, 1]) g.add(cyl(.0, .022, .06, 5), '#fffdf4', mx(s * .085, .835, .440, Math.PI - .3, 0, 0));
    g.on(2, 0, .81, .42); g.add(tube([[0, .81, .42], [0, .73, .55], [.02, .56, .60], [.035, .40, .57]], [.050, .062, .058, .022], 8), '#f0647c');
    g.on(1, 0, .74, 0); g.add(tube([[0, 1.0, 0], [0, .55, .01], [0, .33, .035], [0, .10, 0]], [.060, .072, .060, .050], 9), '#eec3a4'); g.add(shaped(sph(10, 8), v => { v.x *= .075; v.y *= .052; v.z = v.z * .125 + .055; }), '#eec3a4', mx(0, .105, 0));
    g.add(box(.19, .035, .34), '#8a5a3c', mx(0, .055, .05)); for (const z of [-.05, .13]) g.add(box(.18, .055, .045), '#6f4530', mx(0, .022, z)); g.add(tube([[-.075, .075, .03], [0, .145, .07], [.075, .075, .03]], [.012, .014, .012], 5), '#d2463c');
    return g.build();
  };
  const lantern = () => {                           // chochin-obake: a paper lantern torn into a mouth
    const g = new Body(), rib = (y0, y1, cut) => shaped(new THREE.CylinderGeometry(1, 1, y1 - y0, few(22, 11), few(14, 6), true), v => { const y = v.y + (y0 + y1) / 2, r = .40 * Math.sqrt(Math.max(.05, 1 - Math.pow(y / .62, 2) * .78)) * (1 + .035 * Math.cos(y * 52)); v.x *= r; v.z *= r; v.y = y + (cut ? Math.sin(Math.atan2(v.x, v.z) * 11) * .022 * smooth(-.2, .3, v.z) * (Math.abs(y - cut) < .02 ? 1 : 0) : 0); });
    const C = '#ffb257'; g.on(0); g.add(rib(-.02, .54, -.02), C, mx(0, 0, 0), .62); g.add(cyl(.25, .27, .09, 18), '#3b2a3c', mx(0, .565, 0)); g.add(tube([[-.16, .60, 0], [0, .76, 0], [.16, .60, 0]], [.014, .014, .014], 5), '#3b2a3c');
    g.add(sph(16, 8), '#5c1630', mx(0, .0, 0, 0, 0, 0, .375, .06, .375), .4);
    for (const s of [-1, 1]) { g.add(sph(12, 9), '#fffdf4', mx(s * .155, .245, .325, 0, s * .40, 0, .098, .090, .050), .9); g.add(sph(9, 7), '#2a1430', mx(s * .140, .240, .374, 0, 0, 0, .036, .046, .018), 1); g.add(tube([[s * .045, .300, .400], [s * .15, .365, .370], [s * .27, .385, .280]], [.013, .024, .010], 6), '#7a2430'); }
    for (let i = 0; i < 6; i++) { const a = (i / 5 - .5) * 2.0; g.add(cyl(0, .036, .085, 5), '#fffdf4', mx(Math.sin(a) * .375, -.045, Math.cos(a) * .375, Math.PI, 0, 0)); }
    g.on(1, 0, -.02, -.34); g.add(rib(-.50, -.06, -.06), C, mx(0, 0, 0), .62); g.add(cyl(.26, .23, .08, 18), '#3b2a3c', mx(0, -.53, 0)); g.add(sph(16, 8), '#8a2440', mx(0, -.07, 0, 0, 0, 0, .370, .05, .370), .4);
    for (let i = 0; i < 5; i++) { const a = (i / 4 - .5) * 1.7; g.add(cyl(0, .034, .080, 5), '#fffdf4', mx(Math.sin(a) * .375, -.030, Math.cos(a) * .375)); }
    g.add(tube([[0, -.03, .10], [0, .0, .34], [.02, -.08, .56], [.03, -.26, .64]], [.07, .085, .078, .02], 8), '#f0506e', undefined, .25);
    g.add(tube([[0, -.56, 0], [0, -.72, 0], [0, -.92, 0]], [.016, .045, .055], 7), '#d2463c');
    const b = g.build(); b.translate(0, 1.05, 0); const q = b.attributes.aP; for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) + 1.05); return b;
  };
  const oni = () => {                               // the big one, with an iron club
    const g = new Body(), S = '#d14a42', S2 = '#b83a3a', HR = '#2a2236', K = '#f3e4c6', IRON = '#4b4a60', T = '#f0b63c';
    g.add(shaped(sph(20, 16), v => { const up = v.y; v.x *= .62 + .14 * up; v.z *= .46 + .05 * up; v.y = v.y * .72 + 1.72; if (v.z > 0) v.z += .10 * Math.max(0, 1 - Math.abs(up + .35) * 1.4); }), S);
    for (const s of [-1, 1]) g.add(sph(12, 8), S2, mx(s * .24, 2.02, .36, 0, 0, 0, .23, .17, .11)); for (let i = 0; i < 3; i++) g.add(box(.40 - i * .05, .022, .03), S2, mx(0, 1.70 - i * .16, .535 - i * .004));
    g.add(shaped(cyl(.60, .66, .46, 20), v => { v.z *= .80; }), T, mx(0, 1.14, .02)); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; g.add(tube([[Math.sin(a) * .615, 1.35, Math.cos(a) * .50 + .02], [Math.sin(a + .1) * .65, 1.20, Math.cos(a + .1) * .53 + .02], [Math.sin(a - .05) * .66, 1.02, Math.cos(a - .05) * .54 + .02]], [.012, .045, .012], 5), HR); } g.add(new THREE.TorusGeometry(1, .07, 7, 24), K, mx(0, 1.38, .02, Math.PI / 2, 0, 0, .60, .49, 1));
    // head
    g.add(shaped(sph(18, 14), v => { v.x *= .36 + (v.y < 0 ? .06 * -v.y : 0); v.y *= .35; v.z *= .34; if (v.y < -.05 && v.z > 0) v.z += .05; }), S, mx(0, 2.52, .10));
    for (const s of [-1, 1]) {
      g.add(tube([[s * .19, 2.75, .14], [s * .29, 2.95, .18], [s * .27, 3.17, .15]], [.085, .058, .006], 9), K); g.add(sph(11, 8), '#fff06a', mx(s * .145, 2.565, .400, 0, s * .2, s * -.32, .085, .050, .036), 1); g.add(sph(8, 6), '#2a1020', mx(s * .135, 2.56, .430, 0, 0, 0, .022, .036, .014), 1);
      g.add(tube([[s * .035, 2.615, .455], [s * .15, 2.675, .440], [s * .28, 2.70, .330]], [.026, .042, .014], 6), HR); g.add(cyl(0, .034, .13, 7), K, mx(s * .12, 2.425, .465, -.1, 0, 0)); g.add(sph(9, 7), S, mx(s * .39, 2.50, .06, 0, 0, s * -.5, .05, .11, .07));
    }
    g.add(sph(10, 8), S2, mx(0, 2.49, .47, 0, 0, 0, .075, .060, .055)); g.add(tube([[-.17, 2.375, .425], [0, 2.355, .475], [.17, 2.375, .425]], [.012, .022, .012], 6), '#4a1424');
    const R = G.rng(41); for (let i = 0; i < 26; i++) { const a = Math.PI + (R() - .5) * 4.4, y = 2.46 + R() * .34, l = .16 + R() * .24, s = Math.sin(a), c = Math.cos(a); g.add(tube([[s * .24, y + .02, c * .22 + .10], [s * .38, y + .06, c * .36 + .10], [s * (.42 + l), y - .06 + R() * .16, c * (.38 + l) + .10]], [.12, .10, .004], 6), HR); } g.add(sph(14, 10), HR, mx(0, 2.62, .02, 0, 0, 0, .37, .29, .32));
    for (const s of [-1, 1]) {                       // his left side is +x
      g.on(s > 0 ? 1 : 2, s * .31, 1.12, 0); g.add(tube([[s * .30, 1.20, 0], [s * .33, .80, .04], [s * .33, .50, 0], [s * .34, .14, -.02]], [.27, .25, .18, .16], 11), S); g.add(shaped(sph(12, 9), v => { v.x *= .19; v.y *= .12; v.z = v.z * .30 + .10; }), S, mx(s * .34, .11, 0)); for (let i = 0; i < 3; i++) g.add(cyl(0, .034, .09, 6), K, mx(s * .34 + (i - 1) * .10, .075, .39 - Math.abs(i - 1) * .03, 1.5, 0, 0)); g.add(new THREE.TorusGeometry(.17, .035, 6, 14), T, mx(s * .34, .26, -.015, Math.PI / 2, 0, 0));
      g.on(s > 0 ? 3 : 4, s * .66, 2.12, 0); g.add(sph(14, 10), S, mx(s * .70, 2.10, 0, 0, 0, 0, .27, .26, .26)); g.add(tube([[s * .70, 2.10, 0], [s * .86, 1.75, .02], [s * .87, 1.42, .06], [s * .86, 1.02, .16]], [.21, .20, .165, .155], 11), S); g.add(new THREE.TorusGeometry(.165, .040, 6, 14), T, mx(s * .863, 1.18, .125, Math.PI / 2 - .25, 0, 0)); g.add(sph(12, 9), S2, mx(s * .86, .92, .19, 0, 0, 0, .17, .16, .17));
    }
    g.on(4, -.66, 2.12, 0); g.add(tube([[-.86, .92, -.18], [-.86, .92, .42]], [.055, .060], 9), '#6f4530'); g.add(tube([[-.86, .92, .40], [-.86, .94, .60], [-.86, .97, 1.25], [-.86, .98, 1.38]], [.075, .115, .170, .10], 10), IRON); for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) { const a = (i + r % 2 * .5) / 6 * 6.283, q = .125 + r * .014; g.add(sph(6, 5), '#8b8aa6', mx(-.86 + Math.cos(a) * q, .945 + r * .008 + Math.sin(a) * q, .66 + r * .18, 0, 0, 0, .034)); } g.add(new THREE.TorusGeometry(.082, .022, 6, 12), T, mx(-.86, .93, .42));
    return g.build();
  };

  // ---------- shader ----------
  const FOE_V = `
    attribute vec4 color,aP,aK; ${G.INST_GLSL} varying vec4 vC; varying vec3 vW,vN,vO; varying vec4 vS;
    vec3 rx(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z); }
    void main(){
      vec3 p=position,n=normal; float id=aP.x,ph=aJ.y,w=aK.y,t=uTime+aK.w*9.,a=0.; vO=p; vC=color; vS=vec4(aJ.z,aJ.w,w,aK.w);
      #if KIND==0
      float h=max(p.y-.25,0.); p.x+=sin(t*5.+p.y*5.)*.10*h; p.z+=cos(t*4.+p.y*4.)*.05*h; p.y+=h*h*.10*sin(t*7.);
      #elif KIND==1
      if(id>2.5){ float k=smoothstep(1.62,.62,p.y); p.xz*=1.+(w*.42+.06*sin(ph*2.))*k; p.y+=w*.10*k; }
      else if(id>1.5) a=sin(t*6.)*.30-.15-w*.7; else if(id>.5) a=sin(ph)*.42;
      #elif KIND==2
      if(id>.5) a=.24+.16*sin(t*4.5)+w*.62;
      #else
      if(id>3.5) a=sin(ph)*.32-max(w,0.)*2.75; else if(id>2.5) a=-sin(ph)*.55-max(w,0.)*.5; else if(id>1.5) a=sin(ph)*.60; else if(id>.5) a=-sin(ph)*.60;
      #endif
      if(a!=0.){ p=rx(p-aP.yzw,a)+aP.yzw; n=rx(n,a); }
      p.y*=aK.x; p.xz*=1./sqrt(max(aK.x,.35)); p=rx(p,aK.z); n=rx(n,aK.z);
      vec3 q=rotY(p,aJ.x)*aI.w+aI.xyz; n=rotY(n,aJ.x);
      #ifdef LINE
      q+=normalize(n)*clamp(distance(q,uCam)*.0014,.0045,.03);
      #endif
      vW=q; vN=n; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
    }`;
  const FADE = `float q=clamp((texture2D(uNoise,vO.xy*.55+vO.zx*.35+vS.w).b-.30)*2.5,0.,.999); if(vS.y>0.&&q<vS.y) discard;`;
  const FOE_F = `
    varying vec4 vC; varying vec3 vW,vN,vO; varying vec4 vS;
    void main(){
      ${FADE}
      #ifdef CLIP
      if(vW.y<-.04) discard;
      #endif
      vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 c=cel(vC.rgb,n,1.); c=mix(c,vC.rgb*mix(uAmbCol,uSunCol,.6),.35);
      vec3 v=normalize(uCam-vW); float rim=pow(1.-max(dot(n,v),0.),2.6); c+=mix(vec3(.72,.40,.95),uGlow,.35)*rim*mix(.34,.75,uNight);
      vec3 lit=vC.rgb*mix(1.,1.35,uNight); lit=mix(lit,vec3(1.,.18,.12),clamp(vS.z,0.,1.)*.85*step(.95,vC.a)); c=mix(c,lit,vC.a);
      c=mix(c,vec3(1.,.62,.80),(1.-smoothstep(vS.y,vS.y+.20,q))*step(.001,vS.y)); c=mix(c,vec3(1.,.97,.94),vS.x*.9);
      gl_FragColor=vec4(fogged(c,vW),1.);
    }`;
  const LINE_F = `varying vec4 vC; varying vec3 vW,vN,vO; varying vec4 vS; void main(){ ${FADE} gl_FragColor=vec4(fogged(mix(vec3(.13,.09,.22),vec3(1.),vS.x*.8),vW),1.); }`;
  const DEPTH_F = `varying vec4 vC; varying vec3 vW,vN,vO; varying vec4 vS; void main(){ ${FADE} gl_FragColor=vec4(1.); }`;

  // hp, walking speed, reach, damage, body radius, wind-up, rest, height of its middle
  const TYPES = G.FOES = [
    { name: 'shade', make: shade, hp: 10, v: 3.5, reach: 2.15, dmg: 6, r: .50, wind: .42, rest: .75, mid: .65, s: 1.38, mass: 1, cap: 130 },
    { name: 'umbrella', make: umbrella, hp: 19, v: 4.7, reach: 2.15, dmg: 9, r: .42, wind: .40, rest: .9, mid: 1.05, s: 1.15, mass: 1.2, cap: 60 },
    { name: 'lantern', make: lantern, hp: 15, v: 4.0, reach: 2.2, dmg: 8, r: .42, wind: .50, rest: .9, mid: 1.35, s: 1.10, mass: .8, cap: 60 },
    { name: 'oni', make: oni, hp: 170, v: 3.0, reach: 2.9, dmg: 24, r: .85, wind: .85, rest: 1.25, mid: 1.6, s: 1.12, mass: 7, cap: 6 },
  ];

  const turn = d => Math.atan2(Math.sin(d), Math.cos(d));
  G.buildFoes = scene => {
    // Three sets per enemy: close ones in full detail, far ones simple, and a simple copy for shadows and the lake.
    const D = THREE.DoubleSide, mkSet = (geo, cap, k, list) => {
      const a = ['aI', 'aJ', 'aK'].map(() => new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage)), g = new THREE.InstancedBufferGeometry();
      for (const n in geo.attributes) g.setAttribute(n, geo.attributes[n]); g.setIndex(geo.index); ['aI', 'aJ', 'aK'].forEach((n, i) => g.setAttribute(n, a[i]));
      const m = list.map(([f, d, layer, side, extra]) => { const m = new THREE.Mesh(g, G.mat(FOE_V, f, { defines: { KIND: k, ...d }, side, ...extra })); m.frustumCulled = false; m.layers.set(layer); m.renderOrder = 2; scene.add(m); return m; });
      return { g, a, m, n: 0, cap };
    };
    const push = (S, e) => { if (S.n >= S.cap) return; const o = S.n++ * 4, [A, B, C] = S.a; A.array[o] = e.x; A.array[o + 1] = e.y; A.array[o + 2] = e.z; A.array[o + 3] = e.s; B.array[o] = e.rot; B.array[o + 1] = e.phase; B.array[o + 2] = e.flash; B.array[o + 3] = e.fade; C.array[o] = e.sq; C.array[o + 1] = e.wind; C.array[o + 2] = e.lean; C.array[o + 3] = e.seed; };
    const sets = TYPES.map((T, k) => {
      detail = 1; const full = T.make(); detail = .46; const low = T.make(); detail = 1; const side = k === 1 ? D : THREE.FrontSide, look = [[FOE_F, {}, 0, side], [LINE_F, { LINE: 1 }, 0, THREE.BackSide]];
      return { near: mkSet(full, Math.min(T.cap, 40), k, look), far: mkSet(low, T.cap, k, look), rest: mkSet(low, T.cap, k, [[DEPTH_F, {}, 2, D, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 5 }], [FOE_F, { CLIP: 1 }, 1, D]]), tris: [full.index.count / 3, low.index.count / 3] };
    }), all = sets.flatMap(s => [s.near, s.far, s.rest]);
    G.drawFoes = (E, q, cam, fov) => {
      for (const s of all) s.n = 0; const cut = q >= 3 ? 8 : q === 2 ? 11 : 15;
      for (const e of E) {
        const s = sets[e.k], x = e.x - cam.position.x, z = e.z - cam.position.z, d = Math.hypot(x, z), off = Math.abs(turn(Math.atan2(-x, -z) - cam.rotation.y));
        if (d < 3.5 || off < fov * .5 + .10 + TYPES[e.k].r * 2.2 / d) { push(d < cut || (e.k === 3 && d < cut * 2) ? s.near : s.far, e); push(s.rest, e); } else if (d < 9) push(s.rest, e);
      }
      for (const s of all) { s.g.instanceCount = s.n; for (const m of s.m) m.visible = s.n > 0; if (s.n) for (const a of s.a) { a.clearUpdateRanges(); a.addUpdateRange(0, s.n * 4); a.needsUpdate = true; } }
      if (q >= 3) for (const s of sets) { s.far.m[1].visible = false; s.rest.m[1].visible = false; }
    };
    G.foeTris = sets.map(s => s.tris);
  };

  // ---------- behaviour ----------
  const R = Math.random;
  G.spawnFoe = (E, k, x, z, hpK) => { const T = TYPES[k], big = .92 + R() * .18, e = { k, x, z, y: 0, vx: 0, vz: 0, kx: 0, kz: 0, hp: T.hp * hpK, s: T.s * big, rot: 0, phase: R() * 6.28, flash: 0, fade: .999, born: 0, dead: 0, sq: 1, wind: 0, lean: 0, seed: R(), st: 0, t: 0, side: R() < .5 ? -1 : 1, hop: 0, gone: false }; e.y = foot(e); E.push(e); return e; };
  const foot = e => { const h = G.groundAt(e.x, e.z, e.y + .4); return e.k === 3 ? Math.max(h, -1.7) : Math.max(h, e.k === 2 ? 0 : -.14); };

  // ctx: { P, hidden (player deep under water), fast (speed factor), hurt(e, dmg) }
  G.moveFoes = (E, dt, ctx) => {
    const { P } = ctx; let busy = 0; for (const e of E) if (!e.dead && (e.st === 1 || e.st === 2)) busy++;
    for (let i = 0; i < E.length; i++) {
      const e = E[i], T = TYPES[e.k]; e.flash = Math.max(0, e.flash - dt * 7);
      if (e.dead) { e.dead += dt; e.fade = clamp(e.dead / .55, 0, .999); e.x += e.kx * dt; e.z += e.kz * dt; e.kx *= Math.exp(-dt * 5); e.kz *= Math.exp(-dt * 5); if (e.dead > .55) e.gone = true; continue; }
      if (e.born < 1) { e.born = Math.min(1, e.born + dt / .55); e.fade = Math.max(0, .999 - e.born); }
      if (e.cold > 0) e.cold -= dt; const chill = e.cold > 0 ? .32 : 1, wade = e.k !== 2 && !e.st && G.terrainH(e.x, e.z) < -.5 ? .74 : 1;
      const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1e-3, ux = dx / d, uz = dz / d, reach = T.reach * e.s / T.s, high = P.y - e.y; e.d = d; e.t += dt * (chill < 1 ? .55 : 1);
      let v = T.v * ctx.fast * chill * wade, wx = ux, wz = uz, face = Math.atan2(dx, dz), rate = 7;
      if (e.st === 0) {                              // chase; wait in a loose ring when others are already striking
        const wait = busy >= 3 || ctx.hidden, ring = reach + (wait ? 1.5 : .1);
        if (d < ring) { v *= wait ? .45 : .15; wx = -uz * e.side; wz = ux * e.side; if (wait && d < ring - .6) { wx -= ux; wz -= uz; } }
        if (!wait && d < reach + .45 && Math.abs(high) < 2.6 && e.born >= 1) { e.st = 1; e.t = 0; busy++; }
      } else if (e.st === 1) {                       // wind up: a clear warning before each hit
        v = 0; e.wind = Math.min(1, e.t / (T.wind * .8)); rate = 5; if (e.t > T.wind) { e.st = 2; e.t = 0; e.hit = false; }
      } else if (e.st === 2) {                       // strike
        v = e.k === 3 ? 2.5 : 7.5; rate = 0; wx = Math.sin(e.rot); wz = Math.cos(e.rot); e.wind = Math.max(e.k === 3 ? .30 : 0, 1 - e.t / .12);
        if (!e.hit && e.t > .10) { const c = ux * wx + uz * wz; if (d < reach + .15 && c > .35 && high < (e.k === 3 ? 2.4 : 1.25) && !ctx.hidden) { e.hit = true; ctx.hurt(e, T.dmg); } }
        if (e.t > .24) { e.st = 3; e.t = 0; if (e.k === 3) ctx.slam && ctx.slam(e); }
      } else { v *= .22; wx = -ux; wz = -uz; e.wind = Math.max(0, e.wind - dt * 3); if (e.t > T.rest) { e.st = 0; e.t = 0; } }

      if (e.k === 1) { e.phase += dt * 7.2 * (v > .5 ? 1 : .5); v *= .35 + 1.3 * Math.max(0, Math.sin(e.phase)); } else e.phase += dt * (e.k === 3 ? 1.5 + v * 1.15 : 4);
      const acc = 1 - Math.exp(-dt * (e.st === 2 ? 24 : 6)), wl = Math.hypot(wx, wz) || 1; e.vx += (wx / wl * v - e.vx) * acc; e.vz += (wz / wl * v - e.vz) * acc;
      for (let j = i + 1; j < E.length; j++) { const o = E[j]; if (o.dead) continue; const ax = e.x - o.x, az = e.z - o.z, m = (T.r + TYPES[o.k].r) * 1.25, q = ax * ax + az * az; if (q < m * m && q > 1e-5) { const l = Math.sqrt(q), f = (m - l) / l * .5 * Math.min(1, dt * 14), w = T.mass / (T.mass + TYPES[o.k].mass); e.x += ax * f * 2 * (1 - w); e.z += az * f * 2 * (1 - w); o.x -= ax * f * 2 * w; o.z -= az * f * 2 * w; } }
      e.x += (e.vx + e.kx) * dt; e.z += (e.vz + e.kz) * dt; const kd = Math.exp(-dt * 6); e.kx *= kd; e.kz *= kd;
      const min = (e.k === 3 ? 2.3 : 2.0) + (e.elite ? .5 : 0); if (d < min && !ctx.hidden) { e.x -= ux * (min - d); e.z -= uz * (min - d); }
      if (e.k !== 2) G.pushOut(e, T.r, e.y);
      if (rate) e.rot += turn(face - e.rot) * (1 - Math.exp(-dt * rate));

      let y = foot(e), sq = 1, lean = 0;
      if (e.k === 0) { const h = Math.sin(e.phase * 1.6 + e.seed * 6); sq = 1 + h * .10 - e.wind * .34 + (e.st === 2 ? .22 : 0); lean = e.st === 2 ? .35 : .10; }
      else if (e.k === 1) { const h = Math.max(0, Math.sin(e.phase)); y += h * .62; sq = 1 + (h - .3) * .14 - e.wind * .22; lean = .10 + Math.cos(e.phase) * .10 + (e.st === 2 ? .5 : -e.wind * .25); }
      else if (e.k === 2) { y += .55 + Math.sin(e.phase * .55 + e.seed * 9) * .16; if (Math.abs(P.y - (y - .3)) < 5 && d < 7) y = lerp(y, Math.max(y, P.y + .25), .6); lean = (e.st === 2 ? .55 : -e.wind * .35) + Math.sin(e.phase * .4) * .08; }
      else { y += Math.abs(Math.sin(e.phase)) * .06; lean = e.st === 2 ? .22 : .06 - e.wind * .16; }
      e.y += (y - e.y) * (1 - Math.exp(-dt * (e.k === 1 ? 30 : 12))); e.sq += (sq - e.sq) * (1 - Math.exp(-dt * 18)); e.lean += (lean - e.lean) * (1 - Math.exp(-dt * 14));
    }
    for (let i = E.length; i--;) if (E[i].gone) E.splice(i, 1);
  };
}
