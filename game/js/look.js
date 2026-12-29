// The painted look: shared light, colour, fog and shadow code, plus the day cycle palettes.
{
  THREE.ColorManagement.enabled = false;            // all colours are picked and mixed as you see them
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), u = value => ({ value });

  // One set of uniforms, shared by every material in the game.
  const U = G.U = {
    uTime: u(0), uNight: u(0), uUnder: u(0), uGlowAmt: u(1), uFogK: u(.0021), uStar: u(0), uSwim: u(0), uGust: u(0),
    uCam: u(V3()), uSunDir: u(V3(0, 1, 0)), uMoonDir: u(V3(.42, .55, -.6).normalize()), uLight: u(V3(0, 1, 0)), uPlayer: u(V3()),
    uSunCol: u(V3()), uAmbCol: u(V3()), uSkyTop: u(V3()), uSkyMid: u(V3()), uSkyHor: u(V3()), uGlow: u(V3()),
    uCloudL: u(V3()), uCloudD: u(V3()), uWatS: u(V3()), uWatD: u(V3()),
    uHeight: u(null), uGround: u(null), uBiome: u(null), uNoise: u(null),
    uShadow: u(null), uShadowM: u(new THREE.Matrix4()), uShadowOn: u(1),
    uRefl: u(null), uReflM: u(new THREE.Matrix4()),
  };

  const COMMON = `
  uniform float uTime,uNight,uUnder,uGlowAmt,uFogK,uStar,uSwim,uGust,uShadowOn;
  uniform vec3 uCam,uSunDir,uMoonDir,uLight,uPlayer,uSunCol,uAmbCol,uSkyTop,uSkyMid,uSkyHor,uGlow,uCloudL,uCloudD,uWatS,uWatD;
  uniform sampler2D uHeight,uGround,uBiome,uNoise;
  vec2 mapUv(vec2 p){ return p/512.+.5; }
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  vec3 skyBase(vec3 d){
    float h=max(d.y,0.);
    vec3 c=mix(uSkyHor,uSkyMid,smoothstep(0.,.24,h));
    c=mix(c,uSkyTop,smoothstep(.13,.8,h));
    float s=max(dot(d,uSunDir),0.), s2=s*s, s4=s2*s2;
    return mix(c,uGlow,min(1.,(s4*.20+pow(s,30.)*.36)*uGlowAmt));
  }
  vec3 hazeAt(vec3 d){ return skyBase(normalize(vec3(d.x,max(d.y,0.)*.4+.035,d.z))); }
  vec3 deepAt(vec3 v){ return mix(uWatD*1.08,uWatS*1.05,smoothstep(-.6,.55,v.y)*.82+.12); }
  vec3 fogged(vec3 c,vec3 w){
    vec3 v=w-uCam; float d=length(v); v/=max(d,1e-3);
    if(uUnder>.5) return mix(c*mix(vec3(1.),uWatS*1.3,.5)*1.1,deepAt(v),1.-exp(-d*.045));
    float f=1.-exp(-pow(d*uFogK,1.35));
    return mix(c,hazeAt(v),f*mix(1.,.62,clamp((w.y-20.)/170.,0.,1.)));
  }
  // Two clear steps of light, like cel animation, with a tinted shadow side.
  vec3 cel(vec3 alb,vec3 n,float sh){
    float l=dot(n,uLight)*.5+.5;
    float k=smoothstep(.46,.60,l)*sh, hi=smoothstep(.80,.93,l)*sh;
    return alb*(mix(uAmbCol,uSunCol,k)+uSunCol*hi*.10+uSkyMid*.07*max(n.y,0.));
  }
  `;
  const SHADOW = `
  uniform highp sampler2DShadow uShadow; uniform mat4 uShadowM;
  float shadowAt(vec3 w){
    vec3 s=(uShadowM*vec4(w,1.)).xyz; float e=max(abs(s.x),abs(s.y));
    if(e>1.||uShadowOn<.5) return 1.;
    vec3 c=s*.5+.5; float o=.8/1024.;
    float r=texture(uShadow,c+vec3(o,o,0.))+texture(uShadow,c+vec3(-o,o,0.))+texture(uShadow,c+vec3(o,-o,0.))+texture(uShadow,c+vec3(-o,-o,0.));
    return mix(r*.25,1.,smoothstep(.72,.98,e));
  }
  `;
  G.mat = (vs, fs, o = {}) => {
    const { uniforms, shadow, ...rest } = o;
    return new THREE.ShaderMaterial({
      uniforms: Object.assign({}, U, uniforms), vertexShader: COMMON + (o.vShadow ? SHADOW : '') + vs, fragmentShader: COMMON + (shadow ? SHADOW : '') + fs,
      ...Object.fromEntries(Object.entries(rest).filter(([k]) => k !== 'vShadow')),
    });
  };

  // ---------- the day ----------
  // sun = colour on lit sides, amb = colour on shaded sides, cl / cd = lit and shaded cloud.
  const K = [
    { h: 0, top: '#0a1840', mid: '#17356f', hor: '#34679b', glow: '#6f9bd0', sun: '#7f9fe0', amb: '#33478c', cl: '#6f8fc8', cd: '#24407a', ws: '#2f7898', wd: '#0e2c5c', ga: .3, star: 1, fog: .0021 },
    { h: 4.6, top: '#101f50', mid: '#35488c', hor: '#8a7cab', glow: '#d79ab0', sun: '#8a9bd8', amb: '#3f4d94', cl: '#a58fc0', cd: '#3e4a88', ws: '#3a7a9c', wd: '#13305f', ga: .6, star: .7, fog: .0024 },
    { h: 5.9, top: '#3f62b0', mid: '#e79fae', hor: '#ffcf97', glow: '#ffe6ad', sun: '#ffc8a0', amb: '#7672b6', cl: '#ffd9c4', cd: '#a878b0', ws: '#6fb3b4', wd: '#33588f', ga: 1.1, star: .08, fog: .0030 },
    { h: 7.4, top: '#3f86d8', mid: '#9ccfee', hor: '#fbe9c4', glow: '#fff4cf', sun: '#fff0cf', amb: '#8496cf', cl: '#fffaf0', cd: '#c0b4dc', ws: '#66c6c0', wd: '#2a73a8', ga: .9, star: 0, fog: .0025 },
    { h: 11.5, top: '#2273dc', mid: '#62b6f2', hor: '#cdeef6', glow: '#fffbe6', sun: '#fffbea', amb: '#88a6dc', cl: '#ffffff', cd: '#a8c6ec', ws: '#5fd0c8', wd: '#1f74b4', ga: .6, star: 0, fog: .0018 },
    { h: 15.4, top: '#2f7cdc', mid: '#7cc0ee', hor: '#e6f0dc', glow: '#fff6d0', sun: '#fff4d2', amb: '#8a9ed4', cl: '#fffdf4', cd: '#b4c0e4', ws: '#62cac0', wd: '#2272ae', ga: .7, star: 0, fog: .0019 },
    { h: 17.3, top: '#4a84cc', mid: '#f0c69a', hor: '#ffdc92', glow: '#fff1b8', sun: '#ffdf9e', amb: '#8c82bc', cl: '#fff0cd', cd: '#cf9bae', ws: '#79bfae', wd: '#3a6d9e', ga: 1, star: 0, fog: .0023 },
    { h: 18.5, top: '#4756a8', mid: '#ee8d80', hor: '#ffbf66', glow: '#ffe796', sun: '#ffb16c', amb: '#7663a6', cl: '#ffd09a', cd: '#b2628e', ws: '#c08a88', wd: '#4a4f92', ga: 1.15, star: 0, fog: .0025 },
    { h: 19.5, top: '#232f74', mid: '#9a5a9c', hor: '#f58a7c', glow: '#ffa87c', sun: '#cd86a8', amb: '#544c94', cl: '#f0929a', cd: '#5b4688', ws: '#8a6a98', wd: '#2f3a7c', ga: .9, star: .25, fog: .0024 },
    { h: 21, top: '#0c1a46', mid: '#1f3d7c', hor: '#4a6ea6', glow: '#7f9fd0', sun: '#7f9fe0', amb: '#35488e', cl: '#7890c8', cd: '#2a4380', ws: '#2f7898', wd: '#0e2c5c', ga: .35, star: .95, fog: .0021 },
    { h: 24 },
  ];
  K[K.length - 1] = { ...K[0], h: 24 };
  const map = { top: 'uSkyTop', mid: 'uSkyMid', hor: 'uSkyHor', glow: 'uGlow', sun: 'uSunCol', amb: 'uAmbCol', cl: 'uCloudL', cd: 'uCloudD', ws: 'uWatS', wd: 'uWatD' };
  for (const k of K) for (const c in map) k[c] = V3(...G.hex(k[c]));

  const RISE = 5.3, SET = 19.15;
  G.setHour = h => {
    h = (h % 24 + 24) % 24; G.hour = h;
    let i = 0; while (K[i + 1].h < h) i++;
    const a = K[i], b = K[i + 1], t = G.smooth(0, 1, (h - a.h) / (b.h - a.h));
    for (const c in map) U[map[c]].value.lerpVectors(a[c], b[c], t);
    U.uGlowAmt.value = G.lerp(a.ga, b.ga, t); U.uStar.value = G.lerp(a.star, b.star, t); U.uFogK.value = G.lerp(a.fog, b.fog, t);
    // The sun rises in the east (+x), crosses the south and sets in the west, over the great lake.
    const d = (h - RISE) / (SET - RISE), az = d * Math.PI, el = Math.sin(d * Math.PI) * 1.02;
    U.uSunDir.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize();
    const day = G.smooth(-.09, .03, U.uSunDir.value.y);
    U.uNight.value = 1 - day;
    const L = U.uLight.value.copy(U.uSunDir.value); L.y = Math.max(L.y, .27);
    if (day < .5) L.copy(U.uMoonDir.value);
    L.normalize();
    U.uShadowOn.value = Math.abs(day - .5) > .22 ? 1 : 0;
  };

  // ---------- sky dome ----------
  G.buildSky = scene => {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), G.mat(`
      varying vec3 vD;
      void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position*900.,1.); gl_Position=p.xyww; }`, `
      varying vec3 vD;
      void main(){
        vec3 d=normalize(vD), c=skyBase(d);
        if(d.y>-.02){
          // long brushed streaks of high cloud
          vec2 q=d.xz/(d.y+.22);
          float a=texture2D(uNoise,q*vec2(.10,.23)+vec2(uTime*.0009,0.)).a, b=texture2D(uNoise,q*vec2(.27,.71)+vec2(uTime*.0016,.3)).a;
          float st=smoothstep(.50,.78,a*.68+b*.42)*smoothstep(.03,.22,d.y)*(1.-smoothstep(.55,.95,d.y));
          c=mix(c,mix(uCloudD,uCloudL,smoothstep(.45,.72,b)),st*.55*(1.-uStar*.6));
          if(uStar>.02){
            for(int i=0;i<2;i++){
              float s=i==0?70.:130.; vec3 g=d*s; vec2 uv=vec2(atan(d.z,d.x)*s*.6,d.y*s); vec2 id=floor(uv), f=fract(uv)-.5;
              float r=hash(id+float(i)*7.); vec2 o=vec2(hash(id+3.),hash(id+9.))*.6-.3;
              float tw=.65+.35*sin(uTime*(1.+r*3.)+r*40.);
              c+=step(.86,r)*smoothstep(.13*(r*1.2-.4),.0,length(f-o))*tw*uStar*vec3(.95,.97,1.)*smoothstep(.02,.3,d.y);
            }
            float mw=texture2D(uNoise,vec2(dot(d,vec3(.5,.2,.84))*.6,dot(d,vec3(.84,.1,-.5))*.6)).a;
            float band=exp(-pow(dot(d,normalize(vec3(.55,.62,.56)))*3.1,2.));
            c+=vec3(.32,.36,.62)*band*smoothstep(.3,.8,mw)*uStar*.55;
          }
        }
        float s=dot(d,uSunDir), sun=smoothstep(.99872,.99905,s);
        c+=(uGlow-c*.5)*(pow(max(s,0.),220.)*.34)*(1.-uNight);
        c=mix(c,vec3(1.,.995,.95),sun*(1.-uNight));
        float m=dot(d,uMoonDir); float moon=smoothstep(.99905,.9992,m);
        float cr=texture2D(uNoise,d.xy*9.).r;
        c+=vec3(.55,.68,.95)*(pow(max(m,0.),500.)*.35+pow(max(m,0.),60.)*.12)*uNight;
        c=mix(c,mix(vec3(.80,.86,.98),vec3(1.,.99,.93),smoothstep(.35,.55,cr)),moon*uNight);
        gl_FragColor=vec4(c,1.);
      }`, { side: THREE.BackSide, depthWrite: false }));
    dome.frustumCulled = false; dome.renderOrder = 50; dome.layers.enable(1); scene.add(dome);

    // --- cumulus: each cloud is modelled from many round puffs, saved as normals, then lit live ---
    const W = 512, HH = 256, cols = 2, rows = 4, AW = W * cols, AH = HH * rows, px = new Uint8Array(AW * AH * 4), R = G.rng(77);
    for (let c = 0; c < 8; c++) {
      const P = [], tall = [1, .8, .55, .95, .4, .7, .5, .32][c], z = new Float32Array(W * HH).fill(-1e9), nx = new Float32Array(W * HH), ny = nx.slice(), al = nx.slice();
      const lumps = 6 + (R() * 4 | 0);
      for (let i = 0; i < lumps; i++) {
        const t = (i + .5) / lumps, env = Math.pow(Math.sin(Math.PI * G.clamp(t + (R() - .5) * .1, .04, .96)), .8);
        const cx = 70 + t * (W - 140), top = 30 + env * tall * (.55 + R() * .45) * 165, r = 20 + env * 26 * (.7 + R() * .5);
        for (let y = R() * 8; y < top; y += r * (.40 + R() * .55)) {
          const k = 1 - y / (top + 40);
          P.push([cx + (R() - .5) * r * 2.1, 34 + y, R() * 22 - 11, r * (.55 + k * .5) * (.75 + R() * .6)]);
        }
      }
      for (const p of P.slice()) for (let i = 0; i < 11; i++) {
        const a = R() * 6.283, b = R() * 1.2;
        P.push([p[0] + Math.cos(a) * p[3] * Math.cos(b * .7), p[1] + Math.abs(Math.sin(a)) * p[3] * Math.cos(b * .7) * .95, p[2] + Math.sin(b) * p[3] * .8, p[3] * (.18 + R() * .26), p]);
      }
      for (const [X, Y, Z, r, par] of P) for (let y = Math.max(0, Y - r - 2 | 0); y < Math.min(HH, Y + r + 2); y++) for (let x = Math.max(0, X - r - 2 | 0); x < Math.min(W, X + r + 2); x++) {
        const dx = x - X, dy = y - Y, d = Math.hypot(dx, dy), k = y * W + x;
        al[k] = Math.max(al[k], G.clamp((r - d) / 1.6 + .5, 0, 1));
        if (d < r) { const zz = Z + Math.sqrt(r * r - d * d); if (zz > z[k]) { z[k] = zz; const c = par ? .45 : .85, e = par ? .55 : 0; nx[k] = dx / r * c + (par ? G.clamp((x - par[0]) / par[3], -1, 1) * e : 0); ny[k] = dy / r * c + (par ? G.clamp((y - par[1]) / par[3], -1, 1) * e : 0); } }
      }
      const ox = c % cols * W, oy = (c / cols | 0) * HH;
      for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) {
        const k = y * W + x, o = ((oy + y) * AW + ox + x) * 4, gx = (x - W / 2) / W * 1.6, gy = (y - 60) / 150;
        px[o] = G.clamp((nx[k] * .7 + gx * .4) * .5 + .5, 0, 1) * 255; px[o + 1] = G.clamp((ny[k] * .62 + gy * .55) * .5 + .5, 0, 1) * 255;
        px[o + 2] = G.clamp(y / HH, 0, 1) * 255;
        px[o + 3] = al[k] * G.smooth(12, 62, y + 10 * Math.sin(x * .05 + c)) * 255;
      }
    }
    const tex = new THREE.DataTexture(px, AW, AH, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;

    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = [], B = [], ring = (n, e0, e1, s0, s1) => { for (let i = 0; i < n; i++) { A.push((i + R() * .8) / n * 6.283, G.lerp(e0, e1, R()), G.lerp(s0, s1, R()), R() * 8 | 0); B.push(R() < .5 ? -1 : 1, .8 + R() * .5); } };
    ring(15, -.015, .02, .30, .50); ring(11, .10, .24, .16, .34); ring(8, .34, .62, .12, .24);
    g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('aF', new THREE.InstancedBufferAttribute(new Float32Array(B), 2));
    g.instanceCount = A.length / 4;
    const clouds = new THREE.Mesh(g, G.mat(`
      attribute vec4 aC; attribute vec2 aF; varying vec2 vUv; varying vec3 vD; varying vec3 vL; varying float vE;
      void main(){
        float az=aC.x+uTime*.0011/(1.+aC.y*2.), el=aC.y; vec3 f=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));
        vec3 r=normalize(cross(vec3(0.,1.,0.),f)), t=cross(f,r);
        vec3 p=normalize(f+r*position.x*aC.z+t*position.y*aC.z*aF.y);
        vD=p; vE=el; vL=vec3(dot(uSunDir,r)*aF.x,dot(uSunDir,t),-dot(uSunDir,f));
        if(uNight>.5) vL=vec3(dot(uMoonDir,r)*aF.x,dot(uMoonDir,t),-dot(uMoonDir,f));
        vec2 q=vec2(position.x*aF.x*.5+.5,position.y); q=q*vec2(.984,.97)+vec2(.008,.015);
        vUv=(q+vec2(mod(aC.w,2.),floor(aC.w/2.)))/vec2(2.,4.);
        vec4 o=projectionMatrix*vec4(mat3(viewMatrix)*p*900.,1.); gl_Position=o.xyww; gl_Position.z*=.99999;
      }`, `
      uniform sampler2D uTex; varying vec2 vUv; varying vec3 vD; varying vec3 vL; varying float vE;
      void main(){
        vec4 t=texture2D(uTex,vUv); if(t.a<.01) discard;
        vec2 n=t.rg*2.-1.; float nz=sqrt(max(0.,1.-dot(n,n))); vec3 d=normalize(vD);
        float l=n.x*vL.x*.9+n.y*(max(vL.y,0.)*.6+.62)+nz*vL.z*.32+(t.b-.35)*.35;
        vec3 c=mix(uCloudD,mix(uCloudD,uCloudL,.55),smoothstep(-.12,.10,l)); c=mix(c,uCloudL,smoothstep(.20,.36,l));
        float s=max(dot(d,uSunDir),0.)*(1.-uNight);
        c+=uGlow*pow(1.-nz,2.)*pow(s,7.)*.55;
        c=mix(c,skyBase(d),clamp(.52-d.y*1.5,.12,.6)+.25*(1.-smoothstep(.1,.45,t.b)));
        gl_FragColor=vec4(c,t.a*(.97-.90*smoothstep(.9962,.9988,s)));
      }`, { uniforms: { uTex: { value: tex } }, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    clouds.frustumCulled = false; clouds.renderOrder = -5; clouds.layers.enable(1); scene.add(clouds);
  };
}
