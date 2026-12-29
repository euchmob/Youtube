// Ground, far mountains, water, grass, flowers and drifting petals.
{
  const { SIZE, HALF } = G;

  // ---------- terrain ----------
  const LAND_F = `
    varying vec3 vW;
    void main(){
      #ifdef CLIP
      if(vW.y<-.06) discard;
      #endif
      vec2 uv=mapUv(vW.xz); vec3 alb=texture2D(uGround,uv).rgb; float gr=texture2D(uGround,uv).a; vec4 H=texture2D(uHeight,uv);
      vec3 n=normalize(vec3(H.y,H.w,H.z));
      vec4 a=texture2D(uNoise,vW.xz*.021), b=texture2D(uNoise,vW.xz*.13), c=texture2D(uNoise,vW.xz*.55);
      // loose brush patches of lighter and darker colour
      alb*=mix(.93,1.06,smoothstep(.44,.56,a.r+(b.g-.5)*.4))*mix(.955,1.04,smoothstep(.42,.58,b.b*.6+c.r*.4));
      n=normalize(n+vec3(b.r-.5,0.,b.g-.5)*.35*(1.-gr*.6));
      vec3 col=cel(alb,n,shadowAt(vW));
      float gust=smoothstep(.56,.74,texture2D(uNoise,vW.xz*.011+uTime*vec2(.022,.009)).r);
      col*=1.+gust*.10*gr*uGust;
      if(vW.y<.0){                                  // light ripples on the lake bed
        float q=texture2D(uNoise,vW.xz*.10+uTime*.018).r+texture2D(uNoise,vW.zx*.13-uTime*.015).g;
        col+=uSunCol*alb*pow(1.-min(abs(q-1.)*5.5,1.),3.)*(.75+uUnder*.9)*exp(vW.y*.13)*(1.-uNight*.7);
      } else col*=mix(.80,1.,smoothstep(.02,.20,vW.y));
      gl_FragColor=vec4(fogged(col,vW),1.);
    }`;
  G.buildTerrain = scene => {
    const vs = `varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, mat = G.mat(vs, LAND_F, { shadow: true });
    const grid = (step, cell, material, layer) => {
      for (let cz = -HALF; cz < HALF; cz += cell) for (let cx = -HALF; cx < HALF; cx += cell) {
        const n = cell / step, pos = [], idx = [];
        let lo = 1e9, hi = -1e9;
        for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
          const x = cx + i * step, z = cz + j * step, y = G.terrainH(x, z); pos.push(x, y, z); lo = Math.min(lo, y); hi = Math.max(hi, y);
        }
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
          if (Math.hypot(cx + (i + .5) * step, cz + (j + .5) * step) > 268) continue;
          const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, c, b, b, c, d);
        }
        if (!idx.length) continue;
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeBoundingSphere();
        const m = new THREE.Mesh(g, material); m.layers.set(layer); m.matrixAutoUpdate = false; m.renderOrder = 5; scene.add(m);
      }
    };
    grid(2, 64, mat, 0);
    const low = G.mat(vs, LAND_F.replace('shadowAt(vW)', '1.'), { defines: { CLIP: 1 } });
    grid(8, 128, low, 1);
  };

  // ---------- mountains around the valley ----------
  G.buildMountains = scene => {
    const S = G.map.start, na = 220, rr = [];
    for (let r = 244, d = 12; r < 1000; r += d, d *= 1.11) rr.push(r);
    const nr = rr.length, pos = new Float32Array(na * nr * 3), idx = [];
    const ridge = (x, z) => { let s = 0, a = .55, f = .0058; for (let i = 0; i < 4; i++) { s += (1 - Math.abs(G.noise(x * f + i * 9, z * f - i * 5)) * 1.6) * a; a *= .46; f *= 2.1; } return s; };
    for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) {
      const a = i / na * 6.2832, r = rr[j], x = Math.cos(a) * r, z = Math.sin(a) * r;
      // lower gap to the west, where the sun goes down
      let w = Math.abs(a - Math.PI + .02); const gap = 1 - .72 * Math.exp(-(w * w) / .10);
      const env = G.smooth(250, 470, r), far = G.smooth(300, 900, r);
      let h = G.analyticHeight(x, z) * (1 - env * .4) + Math.max(0, ridge(x, z)) * env * gap * (62 + 120 * far);
      if (j < 2) h -= 6 - j * 3;
      const k = (j * na + i) * 3; pos[k] = x; pos[k + 1] = h; pos[k + 2] = z;
      if (j < nr - 1) { const n = j * na + (i + 1) % na, q = j * na + i, c = q + na, d = n + na; idx.push(q, n, c, n, d, c); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const V = `varying vec3 vW,vN; void main(){ vN=normal; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
    const ring = new THREE.Mesh(g, G.mat(V, `
      varying vec3 vW,vN;
      void main(){
        vec3 n=normalize(vN); float t=texture2D(uNoise,vW.xz*.006).r-.5, t2=texture2D(uNoise,vW.xz*.03+vW.y*.01).g-.5;
        vec3 forest=mix(vec3(.30,.52,.36),vec3(.47,.66,.38),smoothstep(-.1,.15,t+t2*.5));
        vec3 rock=mix(vec3(.50,.47,.60),vec3(.66,.62,.68),smoothstep(-.1,.1,t2));
        vec3 alb=mix(forest,rock,smoothstep(62.,84.,vW.y+t*60.+t2*30.+(1.-n.y)*46.));
        alb=mix(alb,vec3(.97,.98,1.),smoothstep(128.,134.,vW.y+t*34.+t2*26.)*smoothstep(.35,.6,n.y+t2));
        n=normalize(n+vec3(t2,0.,t)*.7);
        gl_FragColor=vec4(fogged(cel(alb,n,1.),vW),1.);
      }`));
    ring.frustumCulled = false; ring.layers.enable(1); ring.renderOrder = 20; scene.add(ring);

    // The great snowy peak beyond the lake.
    const prof = []; for (let i = 0; i <= 26; i++) { const t = i / 26; prof.push(new THREE.Vector2(30 + 520 * Math.pow(t, 1.55), 262 * (1 - t) - 26 * Math.sin(t * 3.14) - (t > .98 ? 40 : 0))); }
    prof.unshift(new THREE.Vector2(18, 256), new THREE.Vector2(0, 250));
    const fg = new THREE.LatheGeometry(prof, 90), fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getZ(i), y = fp.getY(i), a = Math.atan2(z, x), k = 1 + .035 * Math.sin(a * 9 + 1) + .02 * Math.sin(a * 23 + y * .02); fp.setX(i, x * k); fp.setZ(i, z * k); }
    fg.computeVertexNormals();
    const peak = new THREE.Mesh(fg, G.mat(V, `
      varying vec3 vW,vN;
      void main(){
        vec3 n=normalize(vN); vec2 q=vW.xz-vec2(${(S.x - 1010).toFixed(1)},-205.); float a=atan(q.y,q.x);
        float drip=texture2D(uNoise,vec2(a*2.2,.3)).b*70.+texture2D(uNoise,vec2(a*.9,.7)).r*70.;
        vec3 alb=mix(vec3(.42,.47,.72),vec3(.98,.98,1.),smoothstep(-3.,3.,vW.y-92.-drip));
        n=normalize(n+vec3(texture2D(uNoise,vec2(a*1.1,vW.y*.0016)).r-.5,0.,texture2D(uNoise,vec2(a*1.6,.4+vW.y*.001)).g-.5)*.9);
        vec3 c=cel(alb,n,1.); vec3 v=normalize(vW-uCam);
        gl_FragColor=vec4(mix(c,hazeAt(v),mix(.86,.34,smoothstep(0.,150.,vW.y))),1.);
      }`, { side: THREE.DoubleSide }));
    peak.position.set(S.x - 1010, -14, -205); peak.layers.enable(1); peak.renderOrder = 21; peak.updateMatrixWorld(); scene.add(peak);
  };

  // ---------- water ----------
  G.buildWater = scene => {
    const g = new THREE.PlaneGeometry(440, 440, 1, 1); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, G.mat(`varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, `
      uniform sampler2D uRefl; uniform mat4 uReflM; varying vec3 vW;
      void main(){
        float depth=-texture2D(uHeight,mapUv(vW.xz)).r;
        vec3 V=uCam-vW; float dist=length(V); V/=dist;
        vec2 a=texture2D(uNoise,vW.xz*.034+uTime*vec2(.0105,.006)).rg-.5, b=texture2D(uNoise,vW.xz*.105-uTime*vec2(.011,-.014)).gr-.5;
        vec2 w=a+b*.8+(texture2D(uNoise,vW.xz*.43+uTime*vec2(-.02,.03)).rg-.5)*.55*smoothstep(26.,3.,dist);
        float pd=distance(vW.xz,uPlayer.xz), rp=sin(pd*7.-uTime*8.)*exp(-pd*.75)*uSwim;
        w+=normalize(vW.xz-uPlayer.xz+1e-3)*rp*.5;
        vec3 N=normalize(vec3(w.x*.42,1.,w.y*.42));
        if(uUnder>.5){                              // looking up at the surface from below
          float win=smoothstep(.45,.75,-V.y+(w.x+w.y)*.35);
          vec3 c=mix(uWatD*1.05,mix(uWatS,uSkyMid,.6)*1.12,win);
          c+=uGlow*pow(max(dot(normalize(-V+vec3(w.x,0.,w.y)*.6),uLight),0.),24.)*.8;
          gl_FragColor=vec4(mix(c,deepAt(-V),1.-exp(-dist*.05)),1.); return;
        }
        float fr=pow(1.-max(dot(N,V),0.),3.2), flat_=1./(1.+dist*.02);
        vec4 q=uReflM*vec4(vW,1.); vec2 uv=q.xy/q.w*.5+.5; uv+=w*vec2(.022,.060)*(.35+flat_*.65);
        vec3 refl=texture2D(uRefl,clamp(uv,.002,.998)).rgb;
        vec3 body=mix(uWatS,uWatD,smoothstep(.2,5.,depth));
        body*=mix(.94,1.07,smoothstep(-.10,.12,w.x+w.y));
        vec3 c=mix(body,refl,clamp(.20+fr*.95,0.,.93));
        // drawn light lines on the water
        float ln=abs(texture2D(uNoise,vW.xz*vec2(.05,.085)+uTime*vec2(.008,.004)+w*.10).r-.5);
        c+=mix(uSkyMid,uCloudL,.6)*smoothstep(.012,.0,ln)*.13*smoothstep(90.,20.,dist)*smoothstep(1.,6.,dist);
        // sun glitter: hard little sparks in the reflected light
        vec3 R=reflect(-V,normalize(vec3(w.x*.9,1.,w.y*.9))), LD=uNight>.5?uMoonDir:uSunDir;
        float s=max(dot(R,LD),0.), sp=mix(texture2D(uNoise,vW.xz*.95+uTime*vec2(.05,.08)).b,texture2D(uNoise,vW.xz*.31+uTime*vec2(.03,.05)).b,smoothstep(6.,30.,dist));
        c+=mix(uGlow,vec3(1.),.35)*(smoothstep(.55,.62,pow(s,60.)*(.45+sp))*.85+pow(s,14.)*.13)*(1.-uNight*.45);
        // foam: a clean edge line, and one that washes in
        float e=depth+w.x*.32, ph=fract(uTime*.11+a.y*.6);
        float foam=smoothstep(.17,.11,e)+smoothstep(.055,.02,abs(e-.20-(1.-ph)*.55))*ph*(1.-ph)*3.2;
        foam+=smoothstep(.55,.8,rp)*.7;
        c=mix(c,mix(vec3(1.),uSunCol,.45)*mix(1.,.62,uNight),clamp(foam,0.,.92));
        float al=max(max(mix(.42,.97,smoothstep(0.,2.4,depth)),fr*.9),clamp(foam,0.,.95));
        gl_FragColor=vec4(fogged(c,vW),al);
      }`, { transparent: true, side: THREE.DoubleSide, depthWrite: true }));
    m.frustumCulled = false; m.renderOrder = 2; scene.add(m); G.water = m;
  };

  // ---------- grass that follows you around ----------
  const WIND = `
    vec2 wind(vec2 p,float t){
      float g=texture2D(uNoise,p*.011+uTime*vec2(.022,.009)).r;
      vec2 w=vec2(sin(uTime*1.7+p.x*.55+p.y*.35),cos(uTime*1.3+p.y*.6))*.10;
      return (w+vec2(.55,.24)*smoothstep(.42,.75,g))*t;
    }
    vec2 wrap(vec2 o,float L,vec2 c){ return o+floor((c-o)/L+.5)*L; }`;
  G.grass = [];
  G.buildGrass = scene => {
    const R = G.rng(5);
    const patch = (L, n, blades, spread, hgt, wid, front) => {
      const pos = [], side = [], idx = [];
      for (let b = 0; b < blades; b++) {
        const a = R() * 6.283, r = Math.sqrt(R()) * spread, x = Math.cos(a) * r, z = Math.sin(a) * r, h = hgt * (.6 + R() * .7), l = R() * 6.283, lean = .12 + R() * .3, k = pos.length / 3;
        for (const [t, s] of front ? [[0, -1], [0, 1], [.55, -.72], [.55, .72], [1, 0]] : [[0, -1], [0, 1], [1, 0]]) { pos.push(x + Math.cos(l) * lean * t * t * h, t * h, z + Math.sin(l) * lean * t * t * h); side.push(s * wid, t, R(), b / blades); }
        idx.push(...(front ? [k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4] : [k, k + 1, k + 2]));
      }
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(side, 4)); g.setIndex(idx);
      const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = R() * L; o[i * 4 + 1] = R() * L; o[i * 4 + 2] = R(); o[i * 4 + 3] = .7 + R() * .6; }
      g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
      const m = new THREE.Mesh(g, G.mat(`
        attribute vec4 aS,aO; uniform vec3 uPatch; varying vec3 vC; varying vec3 vW;` + WIND + `
        void main(){
          vec2 c=uPatch.xy; float L=uPatch.z; vec2 r=wrap(aO.xy,L,c), uv=mapUv(r);
          vec4 G=textureLod(uGround,uv,0.), H=textureLod(uHeight,uv,0.);
          float d=distance(r,uCam.xz), e=max(abs(r.x-c.x),abs(r.y-c.y))/(L*.5);
          float k=step(aO.z*.9+.06,G.a)*(1.-smoothstep(.78,1.,e))*mix(.55,1.,G.a)*aO.w*smoothstep(.35,1.5,d)*INNER;
          float t=aS.y; vec3 p=position*vec3(1.,k,1.); p.xz*=min(k*2.,1.);
          vec3 w=vec3(r.x,H.x-.03,r.y)+p;
          vec3 right=normalize(vec3(uCam.z-w.z,0.,w.x-uCam.x)); w+=right*aS.x*min(k*1.8,1.)*(1.+d*.02);
          vec2 wd=wind(r,t*t*position.y*1.5); w.xz+=wd*k; w.y-=dot(wd,wd)*.5;
          vec2 pp=w.xz-uPlayer.xz; float pl=1.-smoothstep(.2,1.1,length(pp)); pl*=step(abs(uPlayer.y-H.x),1.4);
          w.xz+=normalize(pp+1e-3)*pl*t*.45; w.y-=pl*t*p.y*.55;
          vec3 n=normalize(vec3(H.y,H.w,H.z));
          float sh=shadowAt(vec3(r.x,H.x+.15,r.y));
          float g=smoothstep(.50,.74,textureLod(uNoise,r*.011+uTime*vec2(.022,.009),0.).r);
          float pk=textureLod(uBiome,uv,0.).r*clamp((G.r-G.g)*3.5+.25,0.,1.); G.rgb=mix(G.rgb,vec3(.60,.79,.38),pk*.85);
          vec3 alb=G.rgb*mix(.80,1.16,t)*mix(.94,1.08,aS.z); alb+=vec3(.10,.09,-.02)*t*(aO.z*.6+g*.7);
          vec3 col=cel(alb,n,sh);
          vec3 v=normalize(w-uCam); col+=uGlow*alb*pow(max(dot(v,uSunDir),0.),5.)*t*.55*sh*(1.-uNight);
          vC=col; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
        }`.replace('INNER', front ? '1.' : 'smoothstep(8.,13.,d)'), `varying vec3 vC; varying vec3 vW; void main(){ gl_FragColor=vec4(fogged(vC,vW),1.); }`,
        { vShadow: true, side: THREE.DoubleSide, uniforms: { uPatch: { value: new THREE.Vector3(0, 0, L) } } }));
      m.frustumCulled = false; m.renderOrder = 1; scene.add(m); G.grass.push({ m, L, n, ahead: L * .33 });
    };
    patch(26, 5600, 5, .34, .46, .021, true);
    patch(78, 7600, 5, .75, .60, .050, false);

    // flowers
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d');
    const flower = (i, n, len, wid, col, col2, mid) => {
      x.save(); x.translate(64 + i * 128, 64);
      for (let k = 0; k < n; k++) { x.save(); x.rotate(k / n * 6.283); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(wid, -len * .4, wid * .9, -len, 0, -len); x.bezierCurveTo(-wid * .9, -len, -wid, -len * .4, 0, 0); x.fillStyle = k % 2 ? col : col2; x.fill(); x.restore(); }
      x.beginPath(); x.arc(0, 0, 12, 0, 7); x.fillStyle = mid; x.fill(); x.restore();
    };
    flower(0, 9, 52, 17, '#ffffff', '#eef0ff', '#ffc53d'); flower(1, 5, 52, 34, '#ff7a6b', '#f4594f', '#5a2140');
    flower(2, 5, 50, 30, '#8fa8ff', '#7189f2', '#fff0a8'); flower(3, 6, 50, 24, '#ffd84f', '#ffc22e', '#e98a1a');
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4;
    const n = 1500, L = 52, g = new THREE.InstancedBufferGeometry();
    // a stem (blade) and a head (quad)
    g.setAttribute('position', new THREE.Float32BufferAttribute([-.011, 0, 0, .011, 0, 0, 0, 1, 0, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1], 3)); g.setIndex([0, 1, 2, 3, 4, 5, 3, 5, 6]);
    const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = R() * L; o[i * 4 + 1] = R() * L; o[i * 4 + 2] = R(); o[i * 4 + 3] = R(); }
    g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
    const fm = new THREE.Mesh(g, G.mat(`
      attribute vec4 aO; uniform vec3 uPatch; varying vec2 vUv; varying vec3 vW; varying vec3 vL; varying float vStem;` + WIND + `
      void main(){
        vec2 r=wrap(aO.xy,uPatch.z,uPatch.xy), uv=mapUv(r); vec4 H=textureLod(uHeight,uv,0.); float den=textureLod(uBiome,uv,0.).a;
        float e=length(r-uPatch.xy)/(uPatch.z*.5), k=step(aO.z*.85+.12,den)*(1.-smoothstep(.7,1.,e));
        float h=(.30+aO.w*.28)*k; vec2 wd=wind(r,h*1.1);
        vec3 base=vec3(r.x,H.x-.02,r.y), top=base+vec3(wd.x,h,wd.y);
        float kind=floor(fract(textureLod(uNoise,r*.006,0.).r*6.+aO.w*.35)*4.);
        vStem=position.z<.5?1.:0.; vUv=vec2((position.x*.5+.5+kind)/4.,position.y*.5+.5);
        vec3 V=normalize(uCam-top), up=normalize(vec3(0.,1.,0.)+V*.9), ri=normalize(cross(up,vec3(0.,0.,1.)+V*.01)), fo=cross(ri,up);
        vec3 w=position.z<.5?mix(base,top,position.y)+vec3(position.x*k,0.,0.):top+(ri*position.x+fo*position.y)*(.060+aO.w*.035)*k;
        vL=mix(uAmbCol,uSunCol,shadowAt(base+vec3(0.,.2,0.)))*1.03; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`, `
      uniform sampler2D uTex; varying vec2 vUv; varying vec3 vW; varying vec3 vL; varying float vStem;
      void main(){ vec4 t=texture2D(uTex,vUv); if(vStem>.5) t=vec4(.42,.62,.30,1.); if(t.a<.5) discard; gl_FragColor=vec4(fogged(t.rgb*vL,vW),1.); }`,
      { vShadow: true, side: THREE.DoubleSide, uniforms: { uTex: { value: tex }, uPatch: { value: new THREE.Vector3(0, 0, L) } } }));
    fm.frustumCulled = false; fm.renderOrder = 2; scene.add(fm); G.grass.push({ m: fm, L, n, ahead: L * .3 });
  };
  G.updateGrass = (cam, fx, fz, under) => {
    for (const g of G.grass) { g.m.visible = !under || g.L < 60; g.m.material.uniforms.uPatch.value.set(cam.x + fx * g.ahead, cam.z + fz * g.ahead, g.L); }
    for (const m of G.deep) { m.visible = !!under; m.material.uniforms.uPatch.value.set(cam.x + fx * 13, cam.z + fz * 13, 44); }
  };

  // ---------- under the water: swaying weed and small shoals of fish ----------
  G.deep = [];
  G.buildDeep = scene => {
    const R = G.rng(64), un = () => ({ uPatch: { value: new THREE.Vector3(0, 0, 44) } }), add = (g, vs, fs) => { const m = new THREE.Mesh(g, G.mat(vs, fs, { uniforms: un(), side: THREE.DoubleSide })); m.frustumCulled = false; m.visible = false; m.renderOrder = 3; scene.add(m); G.deep.push(m); };
    const FS = `varying vec3 vC,vW; void main(){ gl_FragColor=vec4(fogged(vC,vW),1.); }`, inst = (g, n) => { const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) o.set([R() * 44, R() * 44, R(), R()], i * 4); g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n; };
    let g = new THREE.InstancedBufferGeometry(); const P = [], I = [];
    for (let b = 0; b < 5; b++) { const a = R() * 6.283, r = R() * .35, h = .55 + R() * .6, w = .045 + R() * .03, k = P.length / 3; for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) P.push(Math.cos(a) * r + Math.cos(a + 1.5) * w * s * Math.sin(3.14 * Math.min(i / 5 * .86 + .14, 1)), i / 5 * h, Math.sin(a) * r + Math.sin(a + 1.5) * w * s * Math.sin(3.14 * Math.min(i / 5 * .86 + .14, 1))); for (let i = 0; i < 5; i++) { const q = k + i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); inst(g, 620);
    add(g, `attribute vec4 aO; uniform vec3 uPatch; varying vec3 vC,vW; void main(){
      vec2 r=aO.xy+floor((uPatch.xy-aO.xy)/uPatch.z+.5)*uPatch.z; float h=textureLod(uHeight,mapUv(r),0.).r;
      float e=length(r-uPatch.xy)/(uPatch.z*.5), k=step(h,-.9)*(1.-smoothstep(.75,1.,e))*step(.42,textureLod(uNoise,r*.021,0.).r+aO.z*.22);
      float t=position.y, s=min((1.+aO.w*1.5)*min(1.,(-h-.4)*.45),2.4); vec3 p=position*vec3(1.2,s,1.2)*k;
      p.xz+=vec2(sin(uTime*1.1+r.x*.7+t*2.2),cos(uTime*.9+r.y*.6+t*2.))*.22*t*t*s*k;
      vec3 a=aO.z>.80?vec3(.78,.42,.62):mix(vec3(.24,.56,.42),vec3(.52,.76,.40),aO.w); vC=a*mix(.62,1.25,clamp(t,0.,1.))*mix(uAmbCol,uSunCol,.62); vW=vec3(r.x,h-.05,r.y)+p; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, FS);
    // one fish: a flat diamond body with a tail, bent by a swimming wave
    g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([.5, 0, 0, .12, .17, 0, .12, 0, .07, .12, -.15, 0, .12, 0, -.07, -.34, 0, 0, -.56, .16, 0, -.56, -.14, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1, 1, 5, 2, 2, 5, 3, 3, 5, 4, 4, 5, 1, 5, 6, 7]); inst(g, 90);
    add(g, `attribute vec4 aO; uniform vec3 uPatch; varying vec3 vC,vW; void main(){
      float id=floor(aO.z*9.), t=uTime*.42+id*4.1; vec2 o=vec2(fract(id*.37)*44.,fract(id*.73)*44.)+vec2(cos(t),sin(t*1.0))*5.5+(aO.xy/44.-.5)*2.6;
      vec2 r=o+floor((uPatch.xy-o)/uPatch.z+.5)*uPatch.z, f=vec2(-sin(t),cos(t)); float h=textureLod(uHeight,mapUv(r),0.).r;
      float k=step(h,-1.7)*(.26+aO.w*.22), y=mix(h+.55,-.55,.25+.5*fract(id*.61)+(aO.w-.5)*.22);
      vec3 p=position; p.z+=sin(uTime*9.+aO.w*30.+p.x*5.)*.10*(.5-p.x); vec3 q=vec3(f.x*p.x-f.y*p.z,p.y,f.y*p.x+f.x*p.z)*k;
      vec3 a=mod(id,3.)<.5?vec3(1.,.52,.26):mod(id,3.)<1.5?vec3(.96,.93,.86):vec3(1.,.80,.36); vC=a*(.86+position.y*1.6)*mix(uAmbCol,uSunCol,.7); vW=vec3(r.x,y,r.y)+q; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, FS);
  };

  // ---------- petals, leaves, fireflies, bubbles ----------
  G.buildDrift = scene => {
    const n = 520, R = G.rng(31), g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -.62, 0, 1, -.62, 0, 1, .62, 0, -1, .62, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const o = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) o[i] = R();
    g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, G.mat(`
      attribute vec4 aO; varying vec3 vC; varying vec2 vP; varying float vK,vA;
      void main(){
        vec3 L=vec3(34.,13.,34.), o=aO.xyz*L; float s=aO.w, t=uTime;
        vP=position.xy;
        if(uUnder>.5){
          o+=vec3(sin(t+s*30.)*.2,t*(.5+s*.6),cos(t*.8+s*20.)*.2); vec3 L2=vec3(12.,8.,12.);
          vec3 w=o+floor((uCam-o)/L2+.5)*L2; vec4 mv=viewMatrix*vec4(w,1.); mv.xy+=position.xy*vec2(1.,1.6)*(.015+s*.03)*step(w.y,-.05)*step(s,.55);
          vC=mix(uWatS,vec3(1.),.7); vK=2.; vA=.6; gl_Position=projectionMatrix*mv; return;
        }
        o+=vec3(t*(.55+s*.5)+sin(t*.9+s*40.)*.7,-t*(.42+s*.35),t*.25+cos(t*.7+s*33.)*.7);
        vec3 c=uCam+vec3(0.,2.,0.), w=o+floor((c-o)/L+.5)*L;
        vec2 uv=mapUv(w.xz); vec4 B=textureLod(uBiome,uv,0.); float gh=textureLod(uHeight,uv,0.).r;
        float e=1.-smoothstep(.40,.5,length((w.xz-c.xz)/L.xz)); e*=smoothstep(0.,.4,w.y-max(gh,0.));
        float sak=step(s*.9+.08,B.r), aut=step(s*.9+.1,B.g), fly=step(.62,s)*uNight*step(w.y-max(gh,0.),3.2);
        float sz=.050*max(sak,aut*1.5)*smoothstep(.8,2.2,distance(w,uCam));
        vK=0.; vC=B.g>B.r?mix(vec3(.93,.42,.20),vec3(1.,.70,.28),fract(s*7.)):mix(vec3(1.,.80,.87),vec3(1.,.93,.95),fract(s*9.));
        vC*=mix(uAmbCol,uSunCol,.75); vA=1.;
        if(fly>.5){ vK=1.; float b=pow(.5+.5*sin(t*(1.1+s)+s*50.),2.); sz=.16; vC=vec3(.86,1.,.52); vA=b; }
        float a=t*(1.4+s*2.)+s*20.; vec2 q=position.xy; if(fly<.5){ q.y*=abs(sin(a))*.8+.2; float z=a*.6; q=mat2(cos(z),-sin(z),sin(z),cos(z))*q; }
        vec4 mv=viewMatrix*vec4(w,1.); mv.xy+=q*sz*e; if(fly>.5) mv.y+=position.y*sz*.6*e; gl_Position=projectionMatrix*mv;
      }`, `
      varying vec3 vC; varying vec2 vP; varying float vK,vA;
      void main(){
        float r=length(vP*vec2(1.,1.6));
        if(vK<.5){ if(r>1.) discard; gl_FragColor=vec4(vC*mix(.93,1.05,step(0.,vP.y)),1.); }
        else if(vK<1.5) gl_FragColor=vec4(vC,(smoothstep(.22,.1,r)+pow(max(1.-r,0.),2.5)*.55)*vA);
        else { if(r>1.) discard; gl_FragColor=vec4(vC,(smoothstep(.6,1.,r)*.8+.15)*vA); }
      }`, { transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.frustumCulled = false; m.renderOrder = 6; scene.add(m);
  };
}
