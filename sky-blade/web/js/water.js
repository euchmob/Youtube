// Lakes, sea, waterfall and the mist sea around the citadel. Optional planar mirror for calm water.
import { THREE, V, clamp } from './core.js';
import { U, COMMON, TERRAIN_SAMPLE } from './mat.js';

export function waveTexture(n = 256) { // tileable slopes in xy, foam noise in z
  const h = new Float32Array(n * n), w = []; const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
  for (let i = 0; i < 46; i++) { const k = 1 + Math.floor(Math.pow(R(), 1.6) * 15), a = R() * 6.283, kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k); const m = Math.hypot(kx, ky) || 1; w.push([kx, ky, R() * 6.283, .9 / Math.pow(m, 1.15)]); }
  const T = 6.283185 / n; for (const [kx, ky, p, a] of w) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] += a * Math.sin((x * kx + y * ky) * T + p);
  const o = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]; o[i * 4] = clamp(dx * .9 + .5) * 255; o[i * 4 + 1] = clamp(dy * .9 + .5) * 255; o[i * 4 + 2] = clamp(h[i] * .12 + .5) * 255; o[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(o, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export class Mirror { // renders layer 3 mirrored at height y
  constructor(gfx) { this.g = gfx; this.y = 0; this.on = false; this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(3); this.M = new THREE.Matrix4(); this.rt = null; this.mix = { value: 0 }; this.map = { value: null }; gfx.mirrors.push(this); }
  update(g) {
    const want = this.on && g.cam.position.y > this.y + .05; this.mix.value = want ? 1 : 0; if (!want) { this.turn = 0; return; } if (this.turn++ & 1 && this.rt) return; /* every second picture is enough: the matrix that belongs to it keeps it in place */ const w = Math.max(64, Math.round(g.rw * g.q.mirror)), h = Math.max(64, Math.round(g.rh * g.q.mirror));
    if (!this.rt || this.rt.width !== w || this.rt.height !== h) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { type: g.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, ...(g.hdr ? g.small : {}), samples: 0, depthBuffer: true, generateMipmaps: false }); this.map.value = this.rt.texture; }
    const c = g.cam, v = this.cam, n = V(0, 1, 0), p = V(0, this.y, 0), pos = c.position, view = p.clone().sub(pos).reflect(n).negate().add(p); view.set(pos.x, 2 * this.y - pos.y, pos.z);
    const look = c.getWorldDirection(V()).add(pos), tgt = V(look.x, 2 * this.y - look.y, look.z); v.position.copy(view); const up = V(0, 1, 0).applyQuaternion(c.quaternion); v.up.set(-up.x, up.y, -up.z); v.up.set(0, 1, 0).applyQuaternion(c.quaternion).reflect(n); v.up.y = Math.abs(v.up.y) < 1e-3 ? 1 : v.up.y; v.lookAt(tgt); v.projectionMatrix.copy(c.projectionMatrix); v.updateMatrixWorld(true); v.matrixWorldInverse.copy(v.matrixWorld).invert();
    this.M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, p).applyMatrix4(v.matrixWorldInverse), k = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = v.projectionMatrix, q = new THREE.Vector4((Math.sign(k.x) + P.elements[8]) / P.elements[0], (Math.sign(k.y) + P.elements[9]) / P.elements[5], -1, (1 + P.elements[10]) / P.elements[14]);
    k.multiplyScalar(2 / k.dot(q)); P.elements[2] = k.x; P.elements[6] = k.y; P.elements[10] = k.z + 1 - .003; P.elements[14] = k.w; v.projectionMatrixInverse.copy(P).invert();
    const kx = U.uShK.value.x; U.uShK.value.x = 0; g.r.setRenderTarget(this.rt); g.r.clear(true, true, false); g.r.render(g.scene, v); g.spare(this.rt, false, true); U.uShK.value.x = kx;
  }
}
export class Water {
  constructor(gfx, ter) {
    this.g = gfx; this.ter = ter; this.wave = waveTexture(); this.mirror = new Mirror(gfx); this.bodies = [];
    const mat = o => new THREE.ShaderMaterial({
      uniforms: { ...U, uW: { value: this.wave }, uM: this.mirror.map, uMK: { value: 0 }, uMM: { value: this.mirror.M }, uDeep: { value: new THREE.Color(o.deep) }, uShal: { value: new THREE.Color(o.shal) }, uP: { value: new THREE.Vector4(o.calm, o.clear, o.foam, o.flow || 0) } },
      transparent: true, depthWrite: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `${COMMON}${TERRAIN_SAMPLE} varying vec3 vW; varying vec4 vM; uniform mat4 uMM; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vM=uMM*w; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: /* glsl */`${COMMON}${TERRAIN_SAMPLE} varying vec3 vW; varying vec4 vM; uniform sampler2D uW,uM; uniform float uMK; uniform vec3 uDeep,uShal; uniform vec4 uP;
        void main(){ vec2 p=vW.xz; vec3 v=cameraPosition-vW; float dist=length(v); v/=dist; float inside=step(max(abs(p.x),abs(p.y)),799.); float dep=mix(18.,vW.y-hAt(p),inside); if(dep<-.05) discard;
          float t=uTime; vec2 fl=vec2(uP.w*.2,uP.w)*t; vec3 a=texture2D(uW,(p+fl)*.021+vec2(t*.006,t*.004)).rgb,b=texture2D(uW,(p+fl).yx*.057-vec2(t*.011,-t*.008)).rgb,c=texture2D(uW,(p+fl)*.19+vec2(-t*.03,t*.024)).rgb; float fd=1./(1.+dist*.012);
          vec2 s=(a.xy-.5)*1.3+(b.xy-.5)*1.0*(.35+.65*fd)+(c.xy-.5)*.8*fd; s*=uP.x; vec3 n=normalize(vec3(-s.x,1.,-s.y)); float nv=clamp(dot(n,v),0.,1.); float fr=.02+.98*pow(1.-nv,5.);
          vec3 r=reflect(-v,n); r.y=abs(r.y)+.004; vec3 sky=skyTex(r,1.); vec3 refl=sky; if(uMK>.01){ vec2 q=vM.xy/vM.w+s*vec2(.055,.10)*(.3+.7*fd); vec4 m=texture2D(uM,clamp(q,.002,.998)); refl=mix(sky,m.rgb,uMK); }
          float lt=inside>.5?textureLod(uLight,mapUV(p),1.).r:1.; vec3 h=normalize(uSunDir+v); float sp=pow(max(dot(n,h),0.),420./(1.+uP.x*3.))*9.*lt; float ab=1.-exp(-max(dep,0.)*uP.y);
          vec3 body=mix(uShal,uDeep,smoothstep(0.,1.,ab))*(uAmbT*1.25+uSunCol*.22*lt); body+=uShal*uSunCol*.10*pow(max(dot(-v,uSunDir)*.5+.5,0.),4.)*lt;
          float fn=texture2D(uW,p*.11+vec2(t*.02,-t*.013)).b*.6+c.b*.6; float sh=(1.-smoothstep(.0,.75,dep+(fn-.6)*.9))*smoothstep(.42,.72,fn+.25*sin(dep*9.-t*1.6)); float foam=sh*uP.z+uP.w*.22*smoothstep(.62,.8,fn);
          vec3 sg=uSunCol*sp*fr*4.*mix(.2,1.5,smoothstep(.40,.70,c.b*.55+b.b*.55)); sg/=1.+max(sg.r,max(sg.g,sg.b))*.8; vec3 col=mix(body,refl,clamp(fr*1.04,0.,1.))+sg; col=mix(col,(uAmbT*1.1+uSunCol*.42*lt)*.8,clamp(foam,0.,.85)); float al=clamp(max(max(ab*1.15,fr*smoothstep(0.,.35,dep)),foam)*smoothstep(-.03,.10,dep),0.,1.);
          float f=fogAmount(cameraPosition,-v,dist); col=mix(col,fogColor(-v),f); gl_FragColor=vec4(col,al); }`,
    });
    const plane = (x0, z0, x1, z1, y, o) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 1); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, mat(o)); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.renderOrder = 60; m.userData = { y, x0, z0, x1, z1, mk: m.material.uniforms.uMK, mirror: o.mirror }; m.visible = false; gfx.scene.add(m); this.bodies.push(m); return m; };
    this.sea = plane(-3000, 690, 3000, 3300, 0, { deep: '#0d3b46', shal: '#4f9a8f', calm: .62, clear: .32, foam: 1 });
    this.lake = plane(100, 380, 380, 764, 22, { deep: '#14424a', shal: '#6f9b78', calm: .3, clear: .5, foam: .5, mirror: true });
    this.mir = plane(-800, -350, -262, 232, 14, { deep: '#0b3f50', shal: '#2f8083', calm: .085, clear: .75, foam: .16, mirror: true });
    // waterfall where the river meets the sea
    const wf = this.fall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 14, 26), new THREE.ShaderMaterial({ uniforms: { ...U, uW: { value: this.wave } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `${COMMON} varying vec2 vU; varying vec3 vW; void main(){ float t=1.-uv.y; vec3 q=vec3(position.x*(26.+t*10.),-t*t*23.+.1,t*13.+sin(uv.x*17.)*.7*t); vec4 w=modelMatrix*vec4(q,1.); vW=w.xyz; vU=vec2(uv.x,t); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `${COMMON} varying vec2 vU; varying vec3 vW; uniform sampler2D uW; void main(){ float a=texture2D(uW,vec2(vU.x*2.2,vU.y*.55-uTime*.33)).b,b=texture2D(uW,vec2(vU.x*5.,vU.y*.9-uTime*.55)).b; float k=smoothstep(.36,.72,a*.6+b*.5+vU.y*.16); float e=smoothstep(0.,.08,vU.x)*(1.-smoothstep(.92,1.,vU.x)); vec3 v=cameraPosition-vW; float d=length(v); vec3 c=mix(vec3(.12,.27,.28),vec3(.95),k)*(uAmbT+uSunCol*.3); c=mix(c,fogColor(-v/d),fogAmount(cameraPosition,-v/d,d)); gl_FragColor=vec4(c,(.35+.65*k)*e*(1.-smoothstep(.9,1.,vU.y)*.6)); }` }));
    wf.position.set(267, 22, 762); wf.renderOrder = 61; wf.visible = false; wf.frustumCulled = false; gfx.scene.add(wf);
    // slow luminous mist in the chasm around the citadel
    const mg = new THREE.RingGeometry(150, 330, 96, 6); mg.rotateX(-Math.PI / 2); const mist = o => new THREE.ShaderMaterial({ uniforms: { ...U, uW: { value: this.wave }, uO: { value: o } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `${COMMON}${TERRAIN_SAMPLE} varying vec3 vW; uniform sampler2D uW; uniform vec3 uO; void main(){ vec2 p=vW.xz; vec2 q=p*.0042+uO.xy; float a=texture2D(uW,q+vec2(uTime*.0016,uTime*.001)).b,b=texture2D(uW,q*2.7-vec2(uTime*.003,-uTime*.002)+a*.12).b; float d=a*.62+b*.38; float dep=vW.y-hAt(p); float k=smoothstep(.28,.72,d)*smoothstep(0.,14.,dep)*uO.z; vec3 v=cameraPosition-vW; float ds=length(v); v/=ds; float r=distance(p,vec2(0.,-40.)); k*=1.-smoothstep(244.,266.,r); vec3 c=mix(fogColor(-v)*1.05,vec3(1.25,.92,.5)*(uAmbT.g+uSunCol.g*.25),.35+.35*d); c*=.75+.6*d; k*=smoothstep(5.,40.,ds)*smoothstep(.02,.13,abs(v.y)); c=mix(c,fogColor(-v),fogAmount(cameraPosition,-v,ds)); gl_FragColor=vec4(c,k); }` });
    this.mist = [30, 42, 56].map((y, i) => { const m = new THREE.Mesh(mg, mist(V(i * .37, i * .61, [.95, .7, .42][i]))); m.position.set(0, y, -40); m.renderOrder = 62 + i; m.layers.enable(0); gfx.scene.add(m); return m; });
  }
  levelAt(x, z) { if (z > 770) return 0; if (x > 100 && x < 380 && z > 380 && z < 764) return 22; if (x < -262 && z > -350 && z < 232) return 14; return -99; }
  update(cam) {
    const p = cam.position, mr = this.g.q.mirR; let best = null, bd = 1e9; const F = this.fr ||= new THREE.Frustum(), M = this.pm ||= new THREE.Matrix4(); F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const b of this.bodies) {
      const u = b.userData, dx = Math.max(u.x0 - p.x, 0, p.x - u.x1), dz = Math.max(u.z0 - p.z, 0, p.z - u.z1), d = Math.hypot(dx, dz); b.visible = d < (b === this.sea ? 1100 : 900) && p.y > u.y - 1 && !this.hide; u.mk.value = 0;
      if (b.visible) { b.geometry.boundingSphere || b.geometry.computeBoundingSphere(); const vis = F.intersectsObject(b); if (vis && u.mirror && d < mr && d < bd) { bd = d; best = b; } }
    }
    if (best) { this.mirror.on = this.g.q.mirror > 0 && !this.noMirror; this.mirror.y = best.userData.y; best.userData.mk.value = this.mirror.on ? clamp(1.3 * (1 - bd / mr)) * .92 : 0; } else if (!this.hold) this.mirror.on = false;
    this.fall.visible = !this.hide && Math.hypot(p.x - 267, p.z - 762) < 700; for (const m of this.mist) m.visible = !this.hide && Math.hypot(p.x, p.z + 40) < 900;
  }
}
