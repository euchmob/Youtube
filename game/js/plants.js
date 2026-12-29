// Trees, bushes, rocks, lily pads and the built things (gates, bridge, dock, lanterns, shrine).
// Render layers used across the game: 0 = main view, 1 = lake reflection, 2 = shadow map.
{
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), hex = G.hex;

  // ---------- small mesh builder: many coloured pieces merged into one draw ----------
  G.Geo = class {
    constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
    add(g, col, m, glow = 0) {
      const base = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal, v = V3(), nm = new THREE.Matrix3();
      m = m || new THREE.Matrix4(); nm.getNormalMatrix(m); const c = typeof col === 'string' ? hex(col) : col;
      for (let k = 0; k < P.count; k++) {
        v.fromBufferAttribute(P, k).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(c[0], c[1], c[2], glow);
      }
      if (g.index) for (const q of g.index.array) this.i.push(base + q); else for (let k = 0; k < P.count; k++) this.i.push(base + k);
      return this;
    }
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 4));
      g.setIndex(this.i); g.computeBoundingSphere(); return g;
    }
  };
  G.mx = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(sx, sy, sz));
  // Tapered tube through points.
  G.tube = (pts, rad, sides = 7) => {
    const pos = [], idx = [], t = V3(), a = V3(), b = V3(), q = V3(), n = pts.length, P = pts.map(p => p.isVector3 ? p : V3(...p));
    for (let i = 0; i < n; i++) {
      t.subVectors(P[Math.min(i + 1, n - 1)], P[Math.max(i - 1, 0)]).normalize();
      a.set(0, 0, 1); if (Math.abs(t.z) > .9) a.set(1, 0, 0); a.cross(t).normalize(); b.crossVectors(t, a);
      for (let s = 0; s < sides; s++) { const w = s / sides * 6.2832; q.copy(P[i]).addScaledVector(a, Math.cos(w) * rad[i]).addScaledVector(b, Math.sin(w) * rad[i]); pos.push(q.x, q.y, q.z); }
      if (i) for (let s = 0; s < sides; s++) { const u = (i - 1) * sides + s, v = (i - 1) * sides + (s + 1) % sides; idx.push(u, v, u + sides, v, v + sides, u + sides); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };

  // ---------- solid toon material (optionally instanced) ----------
  const INST = G.INST_GLSL = `attribute vec4 aI,aJ; vec3 rotY(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); }`;
  const SOLID_V = `
    attribute vec4 color; varying vec4 vC; varying vec3 vW,vN,vO;
    #ifdef INST
    ${INST}
    #endif
    void main(){
      vC=color; vO=position; vec3 p=position,n=normal;
      #ifdef INST
      p=rotY(p*vec3(1.,aJ.w,1.),aJ.x)*aI.w+aI.xyz; n=rotY(n,aJ.x); vC.rgb*=mix(.86,1.1,aJ.y);
      #else
      vec4 q=modelMatrix*vec4(p,1.); p=q.xyz; n=mat3(modelMatrix)*n;
      #endif
      vW=p; vN=n; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`;
  const SOLID_F = `
    varying vec4 vC; varying vec3 vW,vN,vO;
    void main(){
      #ifdef CLIP
      if(vW.y<-.04) discard;
      #endif
      vec3 n=normalize(vN), alb=vC.rgb; if(!gl_FrontFacing) n=-n;
      #ifdef ROCK
      vec3 fn=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(fn,uCam-vW)<0.) fn=-fn; n=normalize(mix(n,fn,.62));
      float q=texture2D(uNoise,vW.xz*.18+vW.y*.11).r;
      alb*=mix(.88,1.08,smoothstep(.42,.58,texture2D(uNoise,vW.xy*.35+vW.zz*.21).b));
      alb=mix(alb,vec3(.50,.66,.33),smoothstep(.52,.70,n.y+(q-.5)*.9)*step(.12,vW.y)*.85);
      alb*=mix(.62,1.,smoothstep(-.05,.16,vW.y));
      #endif
      #ifdef BARK
      alb*=mix(.80,1.1,smoothstep(.40,.60,texture2D(uNoise,vec2(atan(vO.x,vO.z)*.5,vO.y*.09)).b)); alb=mix(alb,vec3(.42,.56,.32),smoothstep(.55,.72,texture2D(uNoise,vW.xz*.3+vW.y*.12).r)*.35);
      #endif
      vec3 c=cel(alb,n,SHADOWED);
      #ifdef SOFT
      c=mix(c,alb*mix(uAmbCol,uSunCol,.62)*1.04,SOFT);
      #endif
      vec3 v=normalize(uCam-vW); float rim=pow(1.-max(dot(n,v),0.),3.); c+=mix(uSkyHor,uGlow,.4)*rim*.16*(1.-uNight*.6);
      c=mix(c,vC.rgb*mix(.92,1.35,uNight),vC.a);
      gl_FragColor=vec4(fogged(c,vW),1.);
    }`;
  const DEPTH_F = `void main(){ gl_FragColor=vec4(1.); }`, OFF = { polygonOffset: true, polygonOffsetFactor: 2.2, polygonOffsetUnits: 6 };
  G.solidMat = (defs = {}, o = {}) => G.mat(SOLID_V, SOLID_F.replace('SHADOWED', defs.FLATLIT ? '1.' : 'shadowAt(vW+n*.05)'), { defines: defs, shadow: !defs.FLATLIT, ...o });
  G.depthMat = (defs = {}) => G.mat(SOLID_V, DEPTH_F, { defines: defs, side: THREE.DoubleSide, ...OFF });

  // ---------- leaves ----------
  const leafAtlas = () => {
    const S = 512, h = S / 2, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), R = G.rng(8);
    const leaf = (kind, l) => {
      x.beginPath();
      if (kind === 0) { x.moveTo(-l, 0); x.quadraticCurveTo(0, -l * .72, l, 0); x.quadraticCurveTo(0, l * .72, -l, 0); }
      else if (kind === 1) for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; x.moveTo(0, 0); x.ellipse(Math.cos(a) * l * .55, Math.sin(a) * l * .55, l * .52, l * .36, a, 0, 6.3); }
      else if (kind === 2) { for (let k = 0; k <= 10; k++) { const a = k / 10 * 6.283, r = k % 2 ? l * .42 : l * 1.15; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } }
      else { x.moveTo(-l * 1.5, -l * .13); x.lineTo(l * 1.5, 0); x.lineTo(-l * 1.5, l * .13); }
      x.fill();
    };
    const dens = [120, 105, 95, 230], len = [23, 17, 19, 27];
    for (let q = 0; q < 4; q++) {
      const cx = q % 2 * h + h / 2, cy = (q >> 1) * h + h / 2;
      x.save(); x.beginPath(); x.rect(cx - h / 2 + 2, cy - h / 2 + 2, h - 4, h - 4); x.clip();
      for (let i = 0; i < dens[q]; i++) {
        const t = 1 - i / dens[q], r = Math.pow(t, .62) * h * .39 * (.8 + R() * .25), a = R() * 6.283, l = 150 + (1 - t) * 60 + (R() - .5) * 70 | 0;
        x.save(); x.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.rotate(q === 3 ? a + (R() - .5) * .9 : R() * 6.283); x.fillStyle = `rgb(${l},${l},${l})`; leaf(q, len[q] * (.75 + R() * .5)); x.restore();
      }
      x.restore();
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.anisotropy = 4; return t;
  };

  const LEAF_V = `
    attribute vec3 aC; attribute vec4 aQ; ${INST} uniform vec2 uTile;
    varying vec2 vUv; varying vec3 vN,vW; varying vec3 vK;
    void main(){
      vec3 c=rotY(aC*vec3(1.,aJ.w,1.),aJ.x)*aI.w+aI.xyz; vN=rotY(normal,aJ.x);
      float g=textureLod(uNoise,c.xz*.011+uTime*vec2(.022,.009),0.).r, hgt=clamp(aC.y*.22,0.,1.6);
      c.xz+=vec2(.55,.24)*(smoothstep(.45,.75,g)*.34+sin(uTime*1.1+aJ.z*6.3)*.07)*hgt;
      c+=vec3(sin(uTime*1.9+aQ.w*30.+c.x),cos(uTime*1.6+aQ.w*40.),sin(uTime*1.4+aQ.w*50.))*.035*aI.w;
      vec4 mv=viewMatrix*vec4(c,1.);
      float a=aQ.y+sin(uTime*1.3+aQ.w*20.)*.10; mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a));
      mv.xy+=m*position.xy*aQ.x*aI.w*smoothstep(.7,2.4,-mv.z); mv.z+=aQ.x*aI.w*.35;
      vUv=(position.xy*.5+.5+uTile)*.5; vK=vec3(aQ.z,aQ.w,aJ.y); vW=c; gl_Position=projectionMatrix*mv;
    }`;
  const LEAF_F = `
    uniform sampler2D uTex; uniform vec3 uC0,uC1,uC2,uC3; varying vec2 vUv; varying vec3 vN,vW; varying vec3 vK;
    void main(){
      vec4 t=texture2D(uTex,vUv); float a=t.a; a=clamp((a-.42)/max(fwidth(a),.001)+.5,0.,1.); if(a<.5) discard;
      vec3 n=normalize(vN); float ao=vK.x, br=(t.r-.62);
      float nl=dot(n,uLight), l=(nl*.5+.5)*.70+ao*.42-.08+br*.62+(vK.y-.5)*.16;
      vec3 c=mix(uC0*.92,mix(uC0,uC1,.42),smoothstep(.16,.30,l)); c=mix(c,uC1,smoothstep(.36,.47,l)); c=mix(c,uC2,smoothstep(.62,.74,l));
      c=mix(c,c*uC3,smoothstep(.3,1.,vK.z)*.8);
      c*=mix(mix(uAmbCol,uSunCol,.16)*1.18,uSunCol,smoothstep(.30,.66,l));
      vec3 v=normalize(vW-uCam); float s=max(dot(v,uSunDir),0.)*(1.-uNight);
      c+=mix(uC2,uGlow,.55)*pow(s,5.)*(.20+br*.8)*smoothstep(.2,.9,ao);   // light glowing through the leaves
      c+=uC2*uSunCol*smoothstep(.1,-.6,nl)*smoothstep(.02,.16,br+(vK.y-.5)*.14)*.34*(1.-uNight*.8);
      gl_FragColor=vec4(fogged(c,vW),a);
    }`;
  const LEAF_D = `uniform sampler2D uTex; varying vec2 vUv; void main(){ if(texture2D(uTex,vUv).a<.45) discard; gl_FragColor=vec4(1.); }`;

  // ---------- tree shapes ----------
  const SP = [
    { tile: [1, 0], c: ['#c87cab', '#f5a3c5', '#ffdbe7', '#fff0ee'], bark: '#6a4a50', q: [34, 15, 7] },
    { tile: [0, 0], c: ['#2c7452', '#62ab48', '#b6dc5e', '#d8ffb0'], bark: '#7a5f52', q: [36, 16, 7] },
    { tile: [0, 1], c: ['#a33a3c', '#ea6432', '#ffb54c', '#ffd070'], bark: '#5f4648', q: [34, 15, 7] },
    { tile: [1, 1], c: ['#1f5652', '#3a8559', '#86bd66', '#c8f0c8'], bark: '#64504e', q: [40, 18, 8] },
    { tile: [0, 0], c: ['#28705a', '#58a552', '#c0e06a', '#eaffc0'], bark: '#80665a', q: [170, 74, 22] },
    { tile: [0, 0], c: ['#2f7a50', '#69ae4c', '#b2d95e', '#e0ffb0'], bark: '#7a5f52', q: [30, 14, 7] },
  ];
  const shape = (sp, seed) => {
    const R = G.rng(100 + sp * 10 + seed), B = [], T = new G.Geo(), T2 = new G.Geo(), j = k => (R() - .5) * k, bark = SP[sp].bark;
    const branch = (a, b, r0, r1, sag, s) => { const m = V3().addVectors(a, b).multiplyScalar(.5); m.y += sag; m.x += j(.3); m.z += j(.3); T.add(G.tube([a, V3().lerpVectors(a, m, .6), m, V3().lerpVectors(m, b, .6), b], [r0, r0 * .85, (r0 + r1) / 2, r1 * 1.2, r1], s || 5), bark); };
    if (sp === 3) {
      const h = 8.2 + seed; T.add(G.tube([[0, -.4, 0], [0, 1, 0], [j(.2), h * .6, j(.2)], [0, h, 0]], [.36, .24, .13, .03], 6), bark);
      const tiers = 8; for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1); B.push({ x: j(.25), y: 1.7 + t * (h - 1.7), z: j(.25), r: G.lerp(2.35, .5, Math.pow(t, .85)) * (1 + j(.14)), cone: 1, w: G.lerp(1.5, .45, t) }); }
    } else if (sp === 5) {
      B.push({ x: 0, y: .45, z: 0, r: .85 }, { x: .8, y: .3, z: .25, r: .6 }, { x: -.65, y: .28, z: -.4, r: .62 }); T.add(G.tube([[0, -.1, 0], [0, .3, 0]], [.05, .03], 4), bark);
    } else if (sp === 4) {
      const top = V3(.6, 9.2, 0);
      T.add(G.tube([[0, -1.2, 0], [0, 0, 0], [.1, 1.6, .1], [.5, 4.5, -.2], [.4, 7, 0], [.6, 9.4, 0]], [4.3, 3.1, 2.35, 1.95, 1.8, 1.4], 14), bark);
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + j(.4), l = 4.6 + R() * 3; T.add(G.tube([[Math.cos(a) * 1.6, 2.1, Math.sin(a) * 1.6], [Math.cos(a) * 2.9, .75, Math.sin(a) * 2.9], [Math.cos(a) * l * .75, .1, Math.sin(a) * l * .75], [Math.cos(a) * l * 1.15, -1.1, Math.sin(a) * l * 1.15]], [1.0, .75, .48, .2], 6), bark); }
      B.push({ x: 0, y: 19, z: 0, r: 6 }, { x: 3, y: 15.5, z: 2, r: 6 }, { x: -3.5, y: 15.5, z: -2, r: 6 });
      for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283 + j(.2), r = 9.4 + R() * 2.4, y = 11 + R() * 3.2; B.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r, r: 3.7 + R() * 1.1 }); branch(top.clone().add(V3(0, -1.6 - R() * 2, 0)), V3(Math.cos(a) * r * .92, y - .4, Math.sin(a) * r * .92), 1.0, .22, 1.2, 7); }
      for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + .4, r = 6; B.push({ x: Math.cos(a) * r, y: 16.2 + R() * 2, z: Math.sin(a) * r, r: 4.2 + R() }); }
      for (let i = 0; i < 6; i++) { const a = R() * 6.283, r = 13.6 + R() * 1.4; B.push({ x: Math.cos(a) * r, y: 9.6 + R() * 1.6, z: Math.sin(a) * r, r: 2.3 + R() * .7 }); }
    } else {
      const low = sp === 1 ? 2.5 : 2.0, lean = V3(j(.7), low, j(.7));
      T.add(G.tube([[0, -.5, 0], [0, .1, 0], [lean.x * .3 + j(.2), low * .5, lean.z * .3 + j(.2)], lean], [.46, .32, .25, .22], 7), bark);
      const n = sp === 1 ? 6 : 7;
      B.push(sp === 1 ? { x: 0, y: 5.6, z: 0, r: 1.75 } : { x: j(.4), y: 4.35, z: j(.4), r: 1.75 }); branch(lean, V3(0, 4.4, 0), .2, .06, 0);
      if (sp === 1) B.push({ x: j(.5), y: 4, z: j(.5), r: 1.85 });
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283 + j(.5), r = (sp === 1 ? 1.65 : 2.05) + j(.5), y = (sp === 1 ? 3.9 : 3.3) + j(1.1);
        B.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r, r: 1.2 + R() * .35, sy: sp === 2 ? .68 : .85 }); if (i % 2 === 0 || sp !== 1) branch(lean, V3(Math.cos(a) * r * .9, y - .1, Math.sin(a) * r * .9), .15, .04, -.1);
      }
      if (sp !== 1) for (let i = 0; i < 4; i++) { const a = R() * 6.283; B.push({ x: Math.cos(a) * 2.9, y: 2.75 + j(.5), z: Math.sin(a) * 2.9, r: .8 + R() * .2 }); }
    }
    let lo = 1e9, hi = -1e9, cy = 0; for (const b of B) { lo = Math.min(lo, b.y - b.r * .8); hi = Math.max(hi, b.y + b.r); cy += b.y / B.length; }
    const quads = per => {
      const P = [], C = [], N = [], Q = [], I = [], v = V3(), n = V3(); let k = 0;
      for (const b of B) for (let i = 0; i < per; i++) {
        const sz = (b.cone ? 1.55 / Math.sqrt(per / 7) * Math.max(b.r, .7) * .34 : 1.36 / Math.sqrt(per / 7) * b.r * .62) * (.85 + R() * .35);
        if (b.cone) { const a = (i + R() * .7) / per * 6.283 * 3, t = Math.sqrt((i + .5) / per); v.set(Math.cos(a) * b.r * t, -t * b.w * .55 + b.w * .3, Math.sin(a) * b.r * t); n.set(Math.cos(a), .75, Math.sin(a)).normalize(); }
        else { const y = 1 - 2 * (i + .5) / per * .88, r = Math.sqrt(1 - y * y), a = i * 2.39996 + R() * .5; n.set(Math.cos(a) * r, y, Math.sin(a) * r); v.copy(n).multiplyScalar(Math.max(b.r - sz * .55, b.r * .3) * (.92 + R() * .14)); v.y *= b.sy || .9; }
        v.x += b.x; v.y += b.y; v.z += b.z;
        if (!b.cone) { n.lerp(V3(v.x, (v.y - cy) * 1.1, v.z).normalize(), .42).normalize(); }
        const ao = G.clamp((v.y - lo) / (hi - lo) * .75 + (n.y * .5 + .5) * .4, 0, 1), rot = R() * 6.283, w = R();
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, 0); C.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); Q.push(sz, rot, ao, w); }
        I.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4;
      }
      const g = new THREE.BufferGeometry(), f = (nm, a, s) => g.setAttribute(nm, new THREE.Float32BufferAttribute(a, s));
      f('position', P, 3); f('aC', C, 3); f('normal', N, 3); f('aQ', Q, 4); g.setIndex(I); return g;
    };
    const thin = T.build();
    return { trunk: thin, leaves: SP[sp].q.map(quads) };
  };

  // A set of instances refilled on the CPU each time it is needed.
  class Set_ {
    constructor(geo, mat, cap, layer, order, scene) {
      const g = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index);
      this.a = new Float32Array(cap * 4); this.b = new Float32Array(cap * 4); this.A = new THREE.InstancedBufferAttribute(this.a, 4); this.B = new THREE.InstancedBufferAttribute(this.b, 4);
      this.A.setUsage(THREE.DynamicDrawUsage); this.B.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', this.A); g.setAttribute('aJ', this.B);
      this.m = new THREE.Mesh(g, mat); this.m.frustumCulled = false; this.m.layers.set(layer); this.m.renderOrder = order; this.g = g; this.n = 0; scene.add(this.m);
    }
    push(t) { const k = this.n++ * 4, a = this.a, b = this.b; a[k] = t.x; a[k + 1] = t.y; a[k + 2] = t.z; a[k + 3] = t.s; b[k] = t.rot; b[k + 1] = t.tint; b[k + 2] = t.tint * 7 % 1; b[k + 3] = t.sq || 1; }
    end() { const n = this.n; this.g.instanceCount = n; this.m.visible = n > 0; if (n) { this.A.clearUpdateRanges(); this.B.clearUpdateRanges(); this.A.addUpdateRange(0, n * 4); this.B.addUpdateRange(0, n * 4); this.A.needsUpdate = this.B.needsUpdate = true; } this.n = 0; }
  }
  G.InstSet = Set_;

  G.buildTrees = scene => {
    const tex = leafAtlas(), barkM = G.solidMat({ INST: 1, BARK: 1 }), barkF = G.solidMat({ INST: 1, FLATLIT: 1 }), barkD = G.depthMat({ INST: 1 });
    const main = [], refl = [], shad = [], all = [];
    for (let sp = 0; sp < SP.length; sp++) for (let v = 0; v < 2; v++) {
      const L = G.trees.filter(t => t.sp === sp && t.v === v), k = sp * 2 + v; if (!L.length) { main[k] = null; continue; }
      const S = shape(sp, v), c = SP[sp].c.map(h => ({ value: V3(...hex(h)) }));
      const un = { uTex: { value: tex }, uTile: { value: new THREE.Vector2(...SP[sp].tile) }, uC0: c[0], uC1: c[1], uC2: c[2], uC3: c[3] };
      const lm = G.mat(LEAF_V, LEAF_F, { uniforms: un, alphaToCoverage: true }), lr = G.mat(LEAF_V, LEAF_F, { uniforms: un }), ld = G.mat(LEAF_V, LEAF_D, { uniforms: un, side: THREE.DoubleSide, ...{ polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 } });
      const mk = (g, m, l, o) => { const s = new Set_(g, m, L.length, l, o, scene); all.push(s); return s; };
      main[k] = S.leaves.map((g, i) => [mk(g, lm, 0, 3), i < 2 || sp === 4 ? mk(S.trunk, barkM, 0, 3) : null]);
      refl[k] = [mk(S.leaves[2], lr, 1, 3), mk(S.trunk, barkF, 1, 3)];
      shad[k] = [mk(S.leaves[sp === 4 ? 1 : 2], ld, 2, 3), mk(S.trunk, barkD, 2, 3)];
    }
    const sph = new THREE.Sphere();
    // Picks a detail level for every tree, and which trees the mirror and shadow passes need.
    G.updateTrees = (cam, frustum, far, mirror, wantShad) => {
      for (const t of G.trees) {
        const k = t.sp * 2 + t.v, dx = t.x - cam.x, dz = t.z - cam.z, d = Math.sqrt(dx * dx + dz * dz), big = t.sp === 4;
        sph.center.set(t.x, t.y + (big ? 12 : 3.6 * t.s), t.z); sph.radius = big ? 24 : 6.2 * t.s;
        if (frustum.intersectsSphere(sph)) { const l = big ? (d < 60 ? 0 : d < 150 ? 1 : 2) : d < 26 * far ? 0 : d < 74 * far ? 1 : 2, m = main[k][l]; m[0].push(t); m[1] && m[1].push(t); }
        if (mirror && d < 230 && t.sp !== 5 && mirror.intersectsSphere(sph)) { refl[k][0].push(t); if (d < 120) refl[k][1].push(t); }
        if (wantShad && d < 62 + (big ? 30 : 0)) { shad[k][0].push(t); shad[k][1].push(t); }
      }
      for (const s of all) s.end();
    };
  };

  // ---------- rocks + lily pads ----------
  const fixedSet = (scene, geo, mat, list, layer, order) => { const s = new Set_(geo, mat, list.length, layer, order, scene); list.forEach(t => s.push(t)); s.end(); return s; };
  G.buildRocks = scene => {
    const mats = [G.solidMat({ INST: 1, ROCK: 1 }), G.solidMat({ INST: 1, ROCK: 1, CLIP: 1, FLATLIT: 1 }), G.depthMat({ INST: 1 })];
    for (let v = 0; v < 3; v++) {
      const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, q = V3();
      for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).normalize(); const n = 1 + .30 * G.noise(q.x * 1.5 + v * 9, q.y * 1.5 + q.z * 1.9) + .14 * G.noise(q.x * 3.1 + 4, q.z * 3.1 + q.y * 2.3 + v * 5); q.multiplyScalar(n); q.y = Math.max(q.y, -.5); q.x *= 1.14; p.setXYZ(i, q.x, q.y, q.z); }
      g.computeVertexNormals(); const geo = new G.Geo().add(g, v === 1 ? '#a49cae' : '#9a94a8').build();
      const L = G.rocks.filter((_, i) => i % 3 === v); mats.forEach((m, l) => fixedSet(scene, geo, m, L, l, 3));
    }
    const pad = new G.Geo(), c = new THREE.CircleGeometry(1, 18, .25, 5.8); c.rotateX(-Math.PI / 2); pad.add(c, '#5fa552');
    const c2 = new THREE.CircleGeometry(.78, 18, .32, 5.66); c2.rotateX(-Math.PI / 2); pad.add(c2, '#7dbf5c', G.mx(0, .012, 0));
    const lotus = new G.Geo();
    for (const [n, r, t, col] of [[8, .52, .95, '#f49ac0'], [7, .42, .55, '#ffc3da'], [5, .26, .2, '#ffe6ef']]) for (let i = 0; i < n; i++) { const s = new THREE.SphereGeometry(1, 7, 5); lotus.add(s, col, new THREE.Matrix4().makeRotationY(i / n * 6.283 + t).multiply(G.mx(Math.sin(t) * r * .8, .10 + Math.cos(t) * r * .55, 0, 0, 0, -t, .05, r * .62, r * .30))); }
    lotus.add(new THREE.SphereGeometry(.10, 8, 6), '#ffd45e', G.mx(0, .2, 0));
    const m0 = G.solidMat({ INST: 1 }, { side: THREE.DoubleSide }); fixedSet(scene, pad.build(), m0, G.pads, 0, 3); fixedSet(scene, lotus.build(), m0, G.pads.filter(p => p.bloom), 0, 3);
  };

  // ---------- built things ----------
  G.glows = [];
  G.buildProps = scene => {
    const M = G.map, mx = G.mx, box = (w, h, d, sx = 1) => new THREE.BoxGeometry(w, h, d, sx, 1, 1), cyl = (a, b, h, s = 12) => new THREE.CylinderGeometry(a, b, h, s);
    const RED = '#e0452f', RED2 = '#c93a2c', INK = '#40333f', STONE = '#b3adb4', STONE2 = '#948e9b', WOOD = '#a67c5b', WOOD2 = '#8a6349', GOLD = '#f0c257';
    const mats = [G.solidMat(), G.solidMat({ CLIP: 1, FLATLIT: 1 }), G.depthMat()];
    const place = (geo, x, y, z, ry = 0, order = 3) => { const g = geo.build(); mats.forEach((m, l) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; o.layers.set(l); o.renderOrder = order; o.updateMatrixWorld(); o.matrixAutoUpdate = false; scene.add(o); }); };
    const bend = (g, k, p = 2) => { const a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) + k * Math.pow(Math.abs(a.getX(i)), p)); g.computeVertexNormals(); return g; };

    // gate: s = height in metres of the lower beam; legs = how far the legs go down
    const torii = (h, legs, rope) => {
      const g = new G.Geo(), w = h * .46, r = h * .048;
      for (const s of [-1, 1]) {
        g.add(cyl(r * .88, r * 1.1, h * 1.14 + legs, 14), RED, mx(s * w * .97, h * .57 - legs / 2, 0, 0, 0, s * .035));
        g.add(cyl(r * 1.28, r * 1.36, h * .10, 14), INK, mx(s * w * 1.018, h * .02, 0));
      }
      g.add(box(w * 2.55, h * .085, r * 1.7), RED2, mx(0, h * .84, 0));
      g.add(bend(box(w * 2.86, h * .085, r * 2.3, 14), .012 * 9 / h), RED, mx(0, h * 1.10, 0));
      g.add(bend(box(w * 3.10, h * .075, r * 3.0, 14), .012 * 9 / h), INK, mx(0, h * 1.18, 0));
      g.add(box(r * 1.5, h * .19, r * 1.2), RED2, mx(0, h * .97, 0)); g.add(box(r * 2.2, h * .15, r * 1.5), INK, mx(0, h * .97, 0)); g.add(box(r * 1.6, h * .11, r * 1.7), GOLD, mx(0, h * .97, 0));
      if (rope) {
        const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 7 - 1; pts.push([t * w * .95, h * .74 - (1 - t * t) * h * .055, 0]); }
        g.add(G.tube(pts, pts.map((_, i) => r * (.34 + .34 * Math.sin(i / 14 * 3.14))), 7), '#ecd9a6');
        for (const t of [-.55, -.18, .18, .55]) { const y = h * .70 - (1 - t * t) * h * .055; for (let k = 0; k < 3; k++) g.add(box(h * .030, h * .036, .02), '#ffffff', mx(t * w * .95 + (k % 2 ? 1 : -1) * h * .009, y - k * h * .034, 0, 0, 0, .12)); }
      }
      return g;
    };
    const T = M.torii; place(torii(8.2, 3.5, true), T.x, -.2, T.z, Math.PI / 2 - .10);
    for (const s of [-1, 1]) G.addSolid(T.x + Math.sin(-.10) * s * 3.8, T.z + s * 3.8, .5, 1e9);

    // stone lanterns
    const lantern = () => { const g = new G.Geo(); g.add(cyl(.40, .46, .16, 6), STONE2, mx(0, .06, 0)); g.add(cyl(.13, .17, .78, 10), STONE, mx(0, .52, 0)); g.add(cyl(.33, .22, .14, 6), STONE, mx(0, .97, 0)); g.add(box(.32, .30, .32), '#ffd98a', mx(0, 1.19, 0), 1); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(box(.07, .32, .07), STONE2, mx(a * .155, 1.19, b * .155)); g.add(cyl(.09, .47, .24, 6), STONE, mx(0, 1.46, 0)); g.add(new THREE.SphereGeometry(.085, 8, 6), STONE2, mx(0, 1.63, 0)); return g; };
    const L0 = lantern(), addL = (x, z, ry = 0) => { const y = G.terrainH(x, z) - .03; place(L0, x, y, z, ry); G.glows.push([x, y + 1.19, z, 1.5]); G.addSolid(x, z, .3, y + 1.6); };
    const along = (line, gap, off, a, b) => { let acc = gap * .6, s = 1; for (let i = a; i < Math.min(b, line.length - 1); i++) { const p = line[i], q = line[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]); acc += l; if (acc > gap) { acc = 0; s = -s; const dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l, x = p[0] - dz * off * s, z = p[1] + dx * off * s; if (G.terrainH(x, z) > .7 && Math.abs(z - M.bridge.z) > 14) addL(x, z, Math.atan2(dx, dz)); } } };
    along(M.pathLines[0], 11, 2.7, 2, 99); along(M.pathLines[1], 13, 2.7, 3, 99); addL(27.6, 14.6); addL(27.6, 19.4);

    // bridge
    {
      const B = M.bridge, g = new G.Geo(), n = 30, Y = t => G.bridgeY(B.z + t * B.half);
      for (let i = 0; i < n; i++) { const t0 = i / n * 2 - 1, t1 = (i + 1) / n * 2 - 1, t = (t0 + t1) / 2, a = Math.atan2(Y(t1) - Y(t0), (t1 - t0) * B.half), l = (t1 - t0) * B.half; g.add(box(B.w * 2, .10, l * .93), i % 2 ? WOOD : '#b0875f', mx(0, Y(t) - .06, t * B.half, -a, 0, 0)); }
      for (const s of [-1, 1]) {
        const c = d => { const p = []; for (let i = 0; i <= 20; i++) { const t = i / 10 - 1; p.push([s * B.w, Y(t) + d, t * B.half]); } return p; }, R = r => Array(21).fill(r);
        g.add(G.tube(c(-.18), R(.16), 6), RED2).add(G.tube(c(.98), R(.075), 7), RED).add(G.tube(c(.55), R(.045), 6), RED2);
        for (let i = 0; i <= 8; i++) { const t = i / 4 - 1, e = i % 8 === 0; g.add(cyl(e ? .13 : .085, e ? .13 : .085, e ? 1.5 : 1.15, 9), RED, mx(s * B.w, Y(t) + (e ? .6 : .45), t * B.half)); g.add(new THREE.SphereGeometry(e ? .17 : .10, 9, 7), e ? GOLD : INK, mx(s * B.w, Y(t) + (e ? 1.42 : 1.06), t * B.half)); }
        for (const t of [-.42, .42]) g.add(cyl(.17, .2, 5, 9), RED2, mx(s * (B.w - .15), Y(t) - 2.6, t * B.half));
        for (let k = -B.half; k <= B.half; k += .5) G.addSolid(B.x + s * (B.w + .14), B.z + k, .16, Y(k / B.half) + 1);
      }
      place(g, B.x, 0, B.z);
    }
    // dock
    {
      const D = M.dock, g = new G.Geo(), n = 40, len = D.x0 - D.x1, R = G.rng(3);
      for (let i = 0; i < n; i++) g.add(box(len / n * .9, .08, D.w * 2 + (R() - .5) * .12), [WOOD, WOOD2, '#b48c68'][R() * 3 | 0], mx(-(i + .5) / n * len, -.04 + (R() - .5) * .015, 0));
      for (const s of [-1, 1]) { g.add(box(len, .12, .12), WOOD2, mx(-len / 2, -.13, s * (D.w - .2))); for (let i = 0; i < 6; i++) { const e = i === 5, x = -1.6 - i * (len - 2) / 5; g.add(cyl(.12, .13, 5.4, 9), WOOD2, mx(x, e ? -1.85 : -2.42, s * D.w)); g.add(cyl(.14, .14, .06, 9), INK, mx(x, e ? .87 : .30, s * D.w)); } }
      place(g, D.x0, D.y, D.z);
    }
    // shrine + a tunnel of small gates leading to it
    {
      const S = M.shrine, line = M.pathLines[0], y0 = G.terrainH(S.x, S.z), g = new G.Geo(), end = line[line.length - 1], bef = line[line.length - 5], ry = Math.atan2(bef[0] - end[0], bef[1] - end[1]);
      g.add(box(5.2, 1.5, 4.6), STONE2, mx(0, -.45, 0)); g.add(box(4.6, .3, 4.0), STONE, mx(0, .40, 0));
      for (let i = 0; i < 3; i++) g.add(box(2, .22, .5), STONE, mx(0, .32 - i * .2, 2.4 + i * .42));
      for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(cyl(.12, .12, 2.5, 9), RED, mx(a * 1.55, 1.75, b * 1.25));
      g.add(box(2.7, 1.9, 2.1), '#efe3cc', mx(0, 1.5, -.1)); g.add(box(1.5, 1.6, .1), WOOD2, mx(0, 1.38, .98)); g.add(box(.05, 1.6, .13), INK, mx(0, 1.38, .99)); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.add(box(.62, .045, .13), GOLD, mx(s * .37, .85 + k * .34, .99));
      for (const s of [-1, 1]) { const r = new THREE.BoxGeometry(5.6, .16, 2.9, 12, 1, 8), p = r.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) + 1.45, x = p.getX(i); p.setZ(i, z); p.setY(i, p.getY(i) - z * .98 + z * z * .155 + .016 * Math.pow(Math.abs(x), 2.6)); } r.computeVertexNormals(); g.add(r, '#4f7480', mx(0, 4.15, 0, 0, s > 0 ? 0 : Math.PI, 0)); }
      g.add(bend(box(5.9, .3, .42, 12), .02, 2), INK, mx(0, 4.24, 0)); for (const s of [-1, 1]) g.add(new THREE.SphereGeometry(.2, 9, 7), GOLD, mx(s * 2.95, 4.44, 0));
      g.add(box(1.3, .5, .6), WOOD, mx(0, .78, 1.55)); g.add(G.tube([[-1.55, 2.75, 1.32], [-.6, 2.5, 1.36], [.6, 2.5, 1.36], [1.55, 2.75, 1.32]], [.07, .13, .13, .07], 7), '#ecd9a6');
      place(g, S.x, y0, S.z, ry); for (let a = -1.6; a <= 1.6; a += .8) for (let b = -1.4; b <= 1.4; b += .7) { const c = Math.cos(ry), s = Math.sin(ry); G.addSolid(S.x + a * c + b * s, S.z - a * s + b * c, .75, 1e9); }
      const small = torii(2.75, .8, false); let acc = 1.2;
      for (let i = line.length - 2; i > 6 && acc < 34; i--) { const p = line[i], q = line[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / 2)); for (let k = 0; k < n; k++) { acc += l / n; if (acc < 7) continue; const t = 1 - k / n, x = G.lerp(p[0], q[0], t), z = G.lerp(p[1], q[1], t), a = Math.atan2(q[0] - p[0], q[1] - p[1]); place(small, x, G.terrainH(x, z), z, a); for (const s of [-1, 1]) G.addSolid(x + Math.cos(a) * s * 1.27, z - Math.sin(a) * s * 1.27, .15, 1e9); } }
    }
    // sacred rope on the great tree
    {
      const g = new G.Geo(), pts = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.283; pts.push([.25 + Math.cos(a) * 2.36, 3.1 + Math.sin(a * 2) * .1, -.05 + Math.sin(a) * 2.36]); }
      g.add(G.tube(pts, pts.map((_, i) => .2 + .06 * Math.sin(i * 1.7)), 7), '#ecd9a6');
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .3; for (let k = 0; k < 3; k++) g.add(box(.24, .26, .03), '#ffffff', mx(.25 + Math.cos(a) * 2.58, 2.78 - k * .23, -.05 + Math.sin(a) * 2.58, 0, Math.PI / 2 - a, k % 2 ? .22 : -.22)); }
      const t = G.trees.find(t => t.sp === 4); place(g, t.x, t.y, t.z, t.rot);
    }

    // soft light around lanterns at night
    const gg = new THREE.InstancedBufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); gg.setIndex([0, 1, 2, 0, 2, 3]);
    gg.setAttribute('aG', new THREE.InstancedBufferAttribute(new Float32Array(G.glows.flat()), 4)); gg.instanceCount = G.glows.length;
    const gm = new THREE.Mesh(gg, G.mat(`attribute vec4 aG; varying vec2 vP; varying float vA; void main(){ vP=position.xy; vec4 mv=viewMatrix*vec4(aG.xyz,1.); mv.z+=.5; mv.xy+=position.xy*aG.w*(1.+.05*sin(uTime*7.+aG.x)); vA=uNight*exp(mv.z*.012); gl_Position=projectionMatrix*mv; if(uNight<.02) gl_Position=vec4(2.,2.,2.,1.); }`,
      `varying vec2 vP; varying float vA; void main(){ float r=length(vP); gl_FragColor=vec4(vec3(1.,.70,.32)*pow(max(1.-r,0.),2.2)*.62*vA,1.); }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    gm.frustumCulled = false; gm.renderOrder = 7; gm.layers.enable(1); scene.add(gm);
  };
}
