// The hero: a full body (seen from outside, in the lake mirror and as a shadow) and first-person hands.
// The body faces +z. Render layer 3 = first-person hands.
{
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), mx = G.mx, tube = G.tube;
  const SKIN = '#ffdcc6', HAIR = '#eef0fa', HAIR2 = '#c9cdea', NAVY = '#33467f', NAVY2 = '#26356a', CREAM = '#f2e3c4', WHITE = '#fbf7ef', RED = '#dc3f49', PLUM = '#544d70', WRAP = '#e2d5bd', BOOT = '#6b4640', INK = '#2c2740', GOLD = '#f0c257';
  const cyl = (a, b, h, s = 14, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open), sph = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);

  const headShape = (v, k = 1) => {                 // sphere -> soft anime face with a small chin
    const r = .138; v.normalize().multiplyScalar(r); let y = v.y * 1.10;
    if (y < 0) { const t = -y / (r * 1.1), n = 1 - .40 * Math.pow(t, 1.5); v.x *= n; v.z = v.z * (1 - .30 * Math.pow(t, 1.8)) + .012 * t; y *= 1.10; }
    v.y = y; return v.multiplyScalar(k);
  };
  const shaped = (g, f) => { const p = g.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };

  const faceTexture = () => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
    for (const s of [-1, 1]) {
      x.save(); x.translate(256 + s * 98, 276); x.scale(s, 1);
      x.beginPath(); x.moveTo(-50, -4); x.quadraticCurveTo(-34, -62, 14, -60); x.quadraticCurveTo(52, -52, 52, -12); x.quadraticCurveTo(44, 44, 4, 48); x.quadraticCurveTo(-38, 46, -50, -4); x.closePath(); x.fillStyle = '#fff'; x.fill(); x.save(); x.clip();
      const g = x.createLinearGradient(0, -56, 0, 52); g.addColorStop(0, '#173a78'); g.addColorStop(.5, '#2f86c9'); g.addColorStop(1, '#8fe9ee');
      x.beginPath(); x.ellipse(0, -4, 35, 52, 0, 0, 7); x.fillStyle = g; x.fill(); x.lineWidth = 5; x.strokeStyle = '#15305f'; x.stroke();
      x.beginPath(); x.ellipse(0, -8, 14, 23, 0, 0, 7); x.fillStyle = '#0d1a3c'; x.fill();
      x.fillStyle = 'rgba(30,30,80,.28)'; x.fillRect(-60, -70, 130, 26); x.restore();
      x.fillStyle = '#fff'; x.beginPath(); x.ellipse(-s * 13, -26, 11, 14, .2, 0, 7); x.fill(); x.beginPath(); x.ellipse(s * 13, 20, 6, 7, 0, 0, 7); x.fill();
      x.beginPath(); x.moveTo(-58, 4); x.quadraticCurveTo(-42, -68, 14, -70); x.quadraticCurveTo(54, -62, 66, -24); x.lineTo(56, -28); x.quadraticCurveTo(44, -52, 12, -54); x.quadraticCurveTo(-32, -52, -58, 4); x.fillStyle = '#2b2440'; x.fill();
      x.beginPath(); x.moveTo(-20, 52); x.quadraticCurveTo(14, 60, 42, 36); x.lineWidth = 4; x.strokeStyle = '#8c5a62'; x.stroke();
      x.beginPath(); x.moveTo(-44, -96); x.quadraticCurveTo(8, -116, 60, -90); x.lineWidth = 9; x.lineCap = 'round'; x.strokeStyle = '#a5a6c8'; x.stroke();
      const b = x.createRadialGradient(16, 82, 2, 16, 82, 42); b.addColorStop(0, 'rgba(255,120,110,.42)'); b.addColorStop(1, 'rgba(255,120,110,0)'); x.fillStyle = b; x.fillRect(-40, 36, 110, 90);
      x.restore();
    }
    x.lineCap = 'round'; x.strokeStyle = '#d98d80'; x.lineWidth = 5; x.beginPath(); x.moveTo(252, 344); x.lineTo(259, 350); x.stroke();
    x.strokeStyle = '#a8505a'; x.lineWidth = 6; x.beginPath(); x.moveTo(228, 398); x.quadraticCurveTo(258, 414, 288, 394); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
  };

  // The cherry blade. Grip at the origin, blade along -x, cutting edge towards -z.
  const katana = () => {
    const g = new G.Geo(), at = t => [-.16 - .72 * t, 0, .050 * t * t], half = (z0, z1, col) => {
      const P = [], I = [], n = 14; for (let i = 0; i <= n; i++) { const t = i / n, [x, , z] = at(t), k = t > .92 ? 1 - (t - .92) / .08 : 1, w = .0200 * (1 - .20 * t), q = z + w * (1 - k); for (const [dz, dy] of [[z0, z0 === 1 ? .0042 : .0050], [z1, z1 === -1 ? .0004 : .0050], [z1, z1 === -1 ? -.0004 : -.0050], [z0, z0 === 1 ? -.0042 : -.0050]]) P.push(x, dy * k, q + dz * w * k); }
      for (let i = 0; i < n; i++) for (let s = 0; s < 4; s++) { const a = i * 4 + s, b = i * 4 + (s + 1) % 4; I.push(a, a + 4, b, b, a + 4, b + 4); }
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setIndex(I); b.computeVertexNormals(); g.add(b, col, undefined, col === '#ffffff' ? .55 : .12); };
    half(1, -.15, '#a9b6d6'); half(-.15, -1, '#ffffff');
    g.add(cyl(.0165, .0165, .235, 10), WHITE, mx(-.02, 0, 0, 0, 0, Math.PI / 2, .82, 1, 1.12)); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.add(sph(.0115, 6, 4), RED, mx(.075 - i * .037, s * .0085, 0, 0, Math.PI / 4, 0, 1, .55, 1.35));
    g.add(cyl(.0185, .0185, .018, 10), GOLD, mx(.100, 0, 0, 0, 0, Math.PI / 2)); g.add(cyl(.043, .043, .009, 18), GOLD, mx(-.142, 0, 0, 0, 0, Math.PI / 2)); g.add(cyl(.036, .036, .012, 18), RED, mx(-.142, 0, 0, 0, 0, Math.PI / 2)); g.add(cyl(.014, .017, .022, 10), GOLD, mx(-.158, 0, 0, 0, 0, Math.PI / 2, .6, 1, 1.15));
    return g;
  };

  G.buildHero = scene => {
    const mats = { m: G.solidMat({ SOFT: '.30' }, { side: THREE.DoubleSide }), r: G.solidMat({ CLIP: 1, FLATLIT: 1 }, { side: THREE.DoubleSide }), d: G.depthMat() };
    const LINE_V = `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); float d=distance(w.xyz,uCam); w.xyz+=normalize(mat3(modelMatrix)*normal)*clamp(d*.0011,.0022,.02); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      LINE_F = `varying vec3 vW; void main(){ gl_FragColor=vec4(fogged(vec3(.20,.16,.30)*mix(uAmbCol,uSunCol,.35),vW),1.); }`, line = G.mat(LINE_V, LINE_F, { side: THREE.BackSide });
    const root = new THREE.Object3D(), body = new THREE.Object3D(); root.add(body); scene.add(root);
    const mirror = [], shadowed = [], outside = [];                             // meshes only drawn in the main view when seen from outside
    const bone = (par, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); par.add(o); return o; };
    const skin = (b, geo, ink = true, when = '', at) => {
      const g = geo.build(); if (at) g.applyMatrix4(at); const mk = (m, l) => { const o = new THREE.Mesh(g, m); o.layers.set(l); o.renderOrder = 2; o.userData.when = when; b.add(o); return o; };
      outside.push(mk(mats.m, 0)); mirror.push(mk(mats.r, 1)); shadowed.push(mk(mats.d, 2)); if (ink) outside.push(mk(line, 0)); return g;
    };
    const B = {};
    B.hips = bone(body, 0, .88, 0); B.torso = bone(B.hips, 0, .02, 0); B.neck = bone(B.torso, 0, .455, .005); B.head = bone(B.neck, 0, .155, .012);
    B.skirt = bone(B.hips, 0, .05, 0);
    for (const s of [-1, 1]) {
      const n = s < 0 ? 'R' : 'L';                  // body faces +z, so its left side is +x
      B['arm' + n] = bone(B.torso, s * .168, .375, 0); B['fore' + n] = bone(B['arm' + n], s * .012, -.245, 0); B['hand' + n] = bone(B['fore' + n], 0, -.235, 0);
      B['leg' + n] = bone(B.hips, s * .078, -.02, 0); B['shin' + n] = bone(B['leg' + n], 0, -.40, 0); B['foot' + n] = bone(B['shin' + n], 0, -.385, 0);
    }
    const lathe = (pts, s = 22, a = 0, l = 6.2832) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), s, a, l);

    // torso: open navy haori over a white shirt, red sash
    let g = new G.Geo();
    g.add(lathe([[.118, -.05], [.112, .06], [.116, .16], [.136, .27], [.141, .345], [.118, .395], [.075, .43], [.045, .455]]), WHITE, mx(0, 0, 0, 0, 0, 0, .97, 1, .70));
    g.add(lathe([[.122, -.03], [.121, .06], [.126, .16], [.149, .27], [.163, .345], [.150, .405], [.098, .445], [.062, .47]], 24, .42, 5.44), NAVY, mx(0, 0, 0, 0, 0, 0, 1, 1, .74));
    for (const s of [-1, 1]) g.add(tube([[s * .050, -.03, .088], [s * .053, .10, .090], [s * .058, .22, .102], [s * .056, .34, .106], [s * .050, .43, .066], [s * .02, .48, -.045]], [.012, .012, .013, .013, .012, .010], 6), CREAM);
    g.add(cyl(.128, .130, .075, 22), RED, mx(0, .02, 0, 0, 0, 0, 1, 1, .77)); g.add(sph(.030, 10, 8), RED, mx(.05, .02, .102, 0, 0, 0, 1.2, .9, .7));
    g.add(tube([[.05, .01, .108], [.062, -.09, .118], [.055, -.17, .112]], [.014, .018, .010], 5), RED);
    g.add(cyl(.040, .046, .10, 12), SKIN, mx(0, .47, 0));
    skin(B.torso, g);
    // scarf around the neck
    g = new G.Geo(); { const p = [], r = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * 6.2832; p.push([Math.sin(a) * .083, .455 + Math.cos(a) * -.018 + .010 * Math.sin(a * 3), Math.cos(a) * .080 + .004]); r.push(.036 + .006 * Math.sin(a * 2 + 1)); } g.add(tube(p, r, 9), RED); const q = p.map(v => [v[0] * .9, v[1] + .036, v[2] * .9]); g.add(tube(q, r.map(v => v * .8), 8), '#e8565c'); }
    skin(B.torso, g);
    // coat skirt
    g = new G.Geo(); g.add(lathe([[.128, .02], [.150, -.10], [.182, -.24], [.205, -.36]], 24, .34, 5.60), NAVY, mx(0, 0, 0, 0, 0, 0, 1, 1, .82)); g.add(lathe([[.2065, -.335], [.211, -.372]], 24, .34, 5.60), CREAM, mx(0, 0, 0, 0, 0, 0, 1, 1, .82)); skin(B.skirt, g);
    // sword on the left hip: the sheath always, the hilt only while the sword is put away
    g = new G.Geo(); g.add(tube([[.155, -.02, .20], [.165, -.05, .04], [.172, -.11, -.18], [.176, -.19, -.42], [.176, -.25, -.56]], [.021, .021, .019, .017, .013], 8), INK); skin(B.hips, g);
    g = new G.Geo(); g.add(tube([[.155, -.018, .205], [.156, -.013, .225]], [.040, .040], 10), GOLD).add(tube([[.156, -.012, .225], [.150, .010, .33], [.142, .035, .43]], [.016, .015, .017], 8), WHITE); for (let i = 0; i < 5; i++) g.add(sph(.0185, 7, 5), RED, mx(.1555 - i * .003, -.007 + i * .008, .25 + i * .037, 0, 0, 0, 1, 1, .45)); skin(B.hips, g, true, 'away');
    g = katana(); skin(B.handR, g, true, 'drawn', new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.92, 0, Math.PI / 2)).setPosition(0, -.055, .012));
    g = new G.Geo(); g.add(sph(.128, 16, 10), PLUM, mx(0, -.03, 0, 0, 0, 0, 1, .72, .78)); skin(B.hips, g);

    for (const s of [-1, 1]) {
      const n = s < 0 ? 'R' : 'L';
      g = new G.Geo(); g.add(tube([[s * -.02, .035, 0], [0, 0, 0], [s * .008, -.12, 0], [s * .012, -.25, 0]], [.040, .060, .054, .050], 11), NAVY); skin(B['arm' + n], g);
      g = new G.Geo(); g.add(sph(.050, 12, 9), NAVY); g.add(tube([[0, .02, 0], [0, -.07, -.004], [0, -.145, -.012]], [.052, .068, .086], 14), NAVY); g.add(tube([[0, -.140, -.012], [0, -.160, -.013]], [.0875, .0885], 14), CREAM); g.add(cyl(.05, .083, .004, 14), NAVY2, mx(0, -.150, -.012));
      g.add(tube([[0, -.10, 0], [0, -.19, 0], [0, -.235, 0]], [.036, .031, .028], 10), WRAP); for (let i = 0; i < 3; i++) g.add(cyl(.0345, .0345, .008, 10), '#c9b999', mx(0, -.175 - i * .02, 0, .2, 0, .15)); skin(B['fore' + n], g);
      g = new G.Geo(); g.add(sph(.034, 12, 9), BOOT, mx(0, -.028, .002, 0, 0, 0, .62, 1.1, .95)); for (let i = 0; i < 4; i++) g.add(tube([[0, -.050, -.024 + i * .016], [s * -.005, -.082, -.026 + i * .0175], [s * -.018, -.108 + Math.abs(i - 1.4) * .005, -.024 + i * .017]], [.0105, .010, .007], 6), SKIN); g.add(tube([[0, -.02, .028], [s * -.012, -.050, .044], [s * -.018, -.070, .044]], [.012, .0105, .007], 6), SKIN); skin(B['hand' + n], g);
      g = new G.Geo(); g.add(tube([[0, .03, 0], [0, -.05, 0], [s * .004, -.22, .004], [0, -.40, 0]], [.070, .088, .080, .060], 13), PLUM); skin(B['leg' + n], g);
      g = new G.Geo(); g.add(sph(.060, 12, 9), PLUM); g.add(tube([[0, 0, 0], [0, -.07, .002], [0, -.13, -.004]], [.060, .068, .052], 13), PLUM); g.add(tube([[0, -.11, -.004], [0, -.20, -.008], [0, -.30, 0]], [.050, .053, .040], 12), WRAP); for (let i = 0; i < 4; i++) g.add(cyl(.0545 - i * .003, .0545 - i * .003, .008, 12), '#c9b999', mx(0, -.155 - i * .035, -.006, .12, 0, .18 * s)); g.add(tube([[0, -.27, 0], [0, -.33, 0], [0, -.40, 0]], [.050, .047, .046], 12), BOOT); g.add(cyl(.053, .053, .022, 12), '#8a5c50', mx(0, -.275, 0)); skin(B['shin' + n], g);
      g = new G.Geo(); g.add(shaped(sph(.05, 14, 10), v => { v.x *= .92 + (v.z > 0 ? .10 : 0); v.z = v.z * 1.75 + .040; v.y = v.y < 0 ? Math.max(v.y * .95, -.034) : v.y * (v.z > .05 ? .72 : 1); }), BOOT, mx(0, -.030, 0)); g.add(shaped(sph(.05, 14, 6), v => { v.x *= 1.0; v.z = v.z * 1.82 + .040; v.y *= .16; }), INK, mx(0, -.062, 0)); skin(B['foot' + n], g);
    }

    // head + hair
    g = new G.Geo(); g.add(shaped(sph(1, 34, 26), v => headShape(v)), SKIN); for (const s of [-1, 1]) g.add(sph(.026, 9, 7), SKIN, mx(s * .134, -.012, -.004, 0, 0, 0, .5, 1.1, .8)); skin(B.head, g);
    g = new G.Geo();
    g.add(shaped(sph(1, 30, 24), v => { const d = v.clone().normalize(), front = G.smooth(.12, .5, d.z) * G.smooth(.60, .30, d.y), low = G.smooth(-.45, -.70, d.y); headShape(v, G.lerp(1.10, .9, Math.max(front, low))); }), HAIR);
    const R = G.rng(12), sp = (a, r, c = HAIR, n = 6) => g.add(tube(a, r, n), c), jj = k => (R() - .5) * k;
    for (const [x, tip, len] of [[-.105, -.150, .025], [-.078, -.100, -.020], [-.048, -.040, .002], [-.018, -.030, -.028], [.014, .030, .006], [.044, .072, -.018], [.076, .118, .000], [.106, .156, .028]]) sp([[x * .45, .150, .030], [x * .9, .132, .100], [x * 1.08, .085, .142], [(x + tip) / 2 * 1.08, .040, .156 - Math.abs(x) * .32], [tip * 1.0, len, .148 - Math.abs(tip) * .42]], [.026, .037, .034, .022, .001]);
    for (const s of [-1, 1]) { sp([[s * .09, .13, .03], [s * .143, .07, .048], [s * .155, -.02, .062], [s * .140, -.125, .078]], [.03, .034, .024, .001]); sp([[s * .10, .11, -.01], [s * .155, .04, .010], [s * .168, -.05, .010], [s * .162, -.150, .024]], [.034, .036, .026, .001], HAIR2); }
    for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8 - .5) * (3.5 - row * .25) + jj(.12), y = [.115, .055, -.005, -.065][row], o = [.060, .050, .036, .022][row], s = Math.sin(a), c = Math.cos(a), l = .8 + R() * .5;
      sp([[s * .07, y + .03, c * .07], [s * .145, y + .012, c * .145], [s * (.158 + o * .5), y - .045 * l, c * (.158 + o * .55)], [s * (.158 + o * 1.25), y - .115 * l, c * (.158 + o * 1.35)]], [.036, .043, .029, .001], row % 2 ? HAIR2 : HAIR);
    }
    for (const [x, z, dx, dz, l] of [[.02, .02, .05, -.03, .10], [-.04, .0, -.08, -.02, .085], [.06, -.03, .10, -.06, .08], [-.01, -.05, -.03, -.10, .10], [-.08, -.04, -.12, -.09, .07]]) sp([[x, .115, z], [x + dx * .3, .162, z + dz * .3], [x + dx * .8, .162 + l * .45, z + dz * .8], [x + dx * 1.5, .165 + l * .62, z + dz * 1.6]], [.034, .032, .019, .001]);
    skin(B.head, g);
    const fg = shaped(new THREE.SphereGeometry(1, 30, 24, 0, Math.PI, .7, 1.9), v => headShape(v, 1.006)), fp = fg.attributes.position, uv = fg.attributes.uv; for (let i = 0; i < fp.count; i++) uv.setXY(i, .5 + fp.getX(i) / .27, .5 + (fp.getY(i) + .012) / .30);
    const fm = G.mat(`varying vec2 vUv; varying vec3 vW,vN; void main(){ vUv=uv; vN=mat3(modelMatrix)*normal; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      `uniform sampler2D uTex; varying vec2 vUv; varying vec3 vW,vN; void main(){ vec4 t=texture2D(uTex,vUv); if(t.a<.02) discard; vec3 c=t.rgb*mix(uAmbCol*1.15,uSunCol,smoothstep(.35,.6,dot(normalize(vN),uLight)*.5+.5)); gl_FragColor=vec4(fogged(c,vW),t.a); }`, { uniforms: { uTex: { value: faceTexture() } }, transparent: true, depthWrite: false });
    const face = new THREE.Mesh(fg, fm); face.renderOrder = 3; B.head.add(face); outside.push(face); const face2 = new THREE.Mesh(fg, fm); face2.layers.set(1); face2.renderOrder = 3; B.head.add(face2); mirror.push(face2);

    // two scarf tails, simulated as little chains
    const N = 10, SEG = .088, tails = [0, 1].map(k => {
      const geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 2 * 3), nor = new Float32Array(N * 2 * 3), col = new Float32Array(N * 2 * 4), idx = []; const c = G.hex(k ? '#e8565c' : RED);
      for (let i = 0; i < N * 2; i++) { col.set(c, i * 4); } for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.setIndex(idx);
      [[mats.m, 0], [mats.r, 1], [mats.d, 2]].forEach(([m, l]) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.layers.set(l); o.renderOrder = 2; scene.add(o); (l ? l === 1 ? mirror : [] : outside).push(o); });
      return { geo, pos, nor, p: Array.from({ length: N }, () => V3()), q: Array.from({ length: N }, () => V3()), k };
    });
    const a0 = V3(), d0 = V3(), wv = V3(), up = V3(0, 1, 0);
    const stepScarf = (dt, wet) => {
      const t = G.U.uTime.value;
      for (const T of tails) {
        a0.set(T.k ? -.05 : .05, .47, -.085); B.torso.localToWorld(a0);
        if (T.p[0].distanceToSquared(a0) > 4 || !T.live) { T.p.forEach((p, i) => { p.copy(a0); p.y -= i * .04; p.z -= i * .02; T.q[i].copy(p); }); T.live = 1; }
        T.p[0].copy(a0); const g = (wet ? .6 : -6.5) * dt * dt, drag = wet ? .90 : .965;
        const w = (wet ? .3 : 3.4 + 1.6 * Math.sin(t * 1.3 + T.k)) * dt * dt;
        for (let i = 1; i < N; i++) {
          const p = T.p[i], q = T.q[i]; d0.subVectors(p, q).multiplyScalar(drag); q.copy(p); p.add(d0); p.y += g + Math.sin(t * 6.5 - i * .9 + T.k * 2) * w * .9; p.x += w * .9; p.z += w * .35 + Math.cos(t * 5.2 - i * .8 + T.k) * w * .8;
        }
        for (let r = 0; r < 4; r++) for (let i = 1; i < N; i++) { d0.subVectors(T.p[i], T.p[i - 1]); const l = d0.length() || 1e-3, k = (l - SEG) / l; if (i === 1) T.p[i].addScaledVector(d0, -k); else { T.p[i].addScaledVector(d0, -k * .5); T.p[i - 1].addScaledVector(d0, k * .5); } }
        // keep the tails behind the back
        B.torso.getWorldPosition(wv); for (let i = 1; i < N; i++) { d0.subVectors(T.p[i], wv); const h = Math.hypot(d0.x, d0.z); if (h < .15 && d0.y < .5 && d0.y > -.5) { T.p[i].x = wv.x + d0.x / (h || 1) * .15; T.p[i].z = wv.z + d0.z / (h || 1) * .15; } }
        for (let i = 0; i < N; i++) {
          d0.subVectors(T.p[Math.min(i + 1, N - 1)], T.p[Math.max(i - 1, 0)]).normalize(); wv.set(0, 0, 1).applyQuaternion(root.quaternion); const side = V3().crossVectors(up, wv).lerp(up, .25).normalize(), h = .034 + .026 * i / N, n = V3().crossVectors(d0, side).normalize();
          for (const s of [0, 1]) { const o = (i * 2 + s) * 3, m = s ? h : -h; T.pos[o] = T.p[i].x + side.x * m; T.pos[o + 1] = T.p[i].y + side.y * m; T.pos[o + 2] = T.p[i].z + side.z * m; T.nor[o] = n.x; T.nor[o + 1] = n.y; T.nor[o + 2] = n.z; }
        }
        T.geo.attributes.position.needsUpdate = T.geo.attributes.normal.needsUpdate = true;
      }
    };

    // ---------- animation ----------
    const cur = {}, set = (n, x, y, z, k) => { const c = cur[n] || (cur[n] = [0, 0, 0]); c[0] += (x - c[0]) * k; c[1] += (y - c[1]) * k; c[2] += (z - c[2]) * k; B[n].rotation.set(c[0], c[1], c[2]); };
    let bodyPitch = 0, bodyY = 0;
    G.hero = {
      root, B, show: (v, inMirror, armed) => { const ok = o => { const w = o.userData.when; return !w || (w === 'drawn') === armed; }; for (const o of outside) o.visible = v && ok(o); for (const o of mirror) o.visible = inMirror && ok(o); for (const o of shadowed) o.visible = ok(o); },
      // s: { speed, phase, swim, dive, air, vy, look, t }
      pose(s, dt) {
        const k = 1 - Math.exp(-dt * 14), t = s.t, run = G.clamp(s.speed / 7.5, 0, 1), ph = s.phase, S = Math.sin(ph), C = Math.cos(ph);
        if (s.swim) {
          const mv = G.clamp(s.speed / 2.5, 0, 1), f = t * (1.6 + mv * 2.4), pit = G.lerp(.30, 1.38 - (s.dive ? s.look * .9 : 0), mv), c = (f * .32) % 1;
          bodyPitch += (pit - bodyPitch) * k * .4; bodyY += (G.lerp(0, s.dive ? 1.05 : 1.20, mv) - bodyY) * k * .4;
          const out = G.smooth(.35, .75, c) * (1 - G.smooth(.78, 1, c)), ext = 1 - G.smooth(.35, .8, c) + G.smooth(.85, 1, c);
          for (const n of ['L', 'R']) { const q = n === 'L' ? 1 : -1; set('arm' + n, G.lerp(-.55 + .2 * Math.sin(f), -2.75 * ext - .9 * (1 - ext), mv), 0, q * G.lerp(.75, .12 + out * 1.35, mv), k); set('fore' + n, G.lerp(-.5, -.15 - (1 - ext) * .9, mv), 0, 0, k); set('leg' + n, Math.sin(f * 2.2 + (q > 0 ? 0 : 3.14)) * G.lerp(.35, .38, mv) - (1 - mv) * .25, 0, q * .06, k); set('shin' + n, .30 + .25 * Math.sin(f * 2.2 + (q > 0 ? -1 : 2.1)), 0, 0, k); set('foot' + n, .7, 0, 0, k); }
          set('hips', 0, 0, 0, k); set('torso', 0, 0, 0, k); set('neck', G.lerp(-.1, -.75, mv), 0, 0, k); set('head', G.lerp(-.1, -.45, mv), 0, 0, k); set('skirt', .25, 0, 0, k);
        } else {
          bodyPitch += (0 - bodyPitch) * k; bodyY += (0 - bodyY) * k;
          if (s.air) {
            const u = G.clamp(s.vy / 5, -1, 1);
            set('legL', -.75 - u * .2, 0, .04, k); set('shinL', 1.05, 0, 0, k); set('legR', .15, 0, -.04, k); set('shinR', .55, 0, 0, k); set('footL', .3, 0, 0, k); set('footR', .5, 0, 0, k);
            set('armL', .35, 0, .75 - u * .25, k); set('armR', -.35, 0, -.75 + u * .25, k); set('foreL', -.6, 0, 0, k); set('foreR', -.6, 0, 0, k); set('torso', .12, 0, 0, k); set('hips', 0, 0, 0, k); set('neck', -.05, 0, 0, k); set('head', 0, 0, 0, k); set('skirt', -.12 + u * .1, 0, 0, k);
          } else {
            const A = G.lerp(.0, 1, Math.min(run * 1.7, 1)), am = .35 * A + .62 * run, br = Math.sin(t * 1.7) * .02 * (1 - A);
            for (const [n, q] of [['L', 1], ['R', -1]]) {
              const sw = S * q, cs = C * q;
              set('leg' + n, -sw * am - .10 * run, 0, q * .03, k); set('shin' + n, .08 * A + Math.max(0, cs) * (1.25 * run + .55 * A), 0, 0, k); set('foot' + n, .05 - sw * .2 * A + Math.max(0, -sw) * .35 * run, 0, 0, k);
              set('arm' + n, sw * (am * 1.05) + .12 * run, 0, q * (.11 + br + .12 * run), k); set('fore' + n, -.22 - run * 1.15 - Math.max(0, -sw) * .35 * A, 0, 0, k);
            }
            B.hips.position.y = .88 + (Math.abs(C) * .045 - .03) * A - .012 * (1 - A) * Math.sin(t * 1.7) * .3;
            set('hips', 0, S * .12 * A, C * .035 * A, k); set('torso', .05 * A + .24 * run + br * .5, -S * .22 * A, 0, k); set('neck', -.10 * run, S * .08 * A, 0, k); set('head', -.10 * run + br, 0, Math.sin(t * .7) * .015, k); set('skirt', -.10 - .28 * run + S * .06 * A, 0, C * .05 * A, k);
          }
        }
        set('handR', s.armed && !s.swim ? -.35 : 0, 0, 0, k);
        if (s.swing) {                              // cut: twist the chest and carry the sword arm across
          const S = s.swing, T = S.t, a = S.k === 1 ? -1 : 1, go = G.smooth(.05, .17, T), w = G.smooth(0, .06, T) * (1 - G.smooth(.27, .46, T)), mixTo = (n, x, y, z) => { const c = cur[n]; B[n].rotation.set(G.lerp(c[0], x, w), G.lerp(c[1], y, w), G.lerp(c[2], z, w)); };
          const tw = G.lerp(-.95, .95, go) * a * (S.k === 2 ? 1.35 : 1); if (s.swim) { mixTo('torso', 0, tw * .5, 0); mixTo('armR', -2.35, 0, G.lerp(-1.25, .55, a > 0 ? go : 1 - go)); mixTo('foreR', -.15, 0, 0); mixTo('handR', -.7, 0, 0); } else { mixTo('torso', .16, tw, 0); mixTo('neck', 0, -tw * .6, 0); mixTo('armR', S.k === 2 ? -1.45 : G.lerp(-2.1, -1.0, a > 0 ? go : 1 - go), 0, -.10); mixTo('foreR', -.25, 0, 0); mixTo('handR', -.95, 0, 0); mixTo('armL', .55, 0, .55); }
        }
        body.rotation.x = bodyPitch; body.position.y = bodyY; body.position.z = -Math.sin(bodyPitch) * .75;
        root.updateMatrixWorld(true); stepScarf(Math.min(dt, .033), s.swim && G.U.uPlayer.value.y < -1.2);
      },
    };

    // ---------- first-person hands ----------
    const fpM = G.solidMat({ FLATLIT: 1, SOFT: '.55' }, { side: THREE.DoubleSide }), rig = new THREE.Object3D(); scene.add(rig);
    const fpLine = G.mat(LINE_V.replace('clamp(d*.0011,.0022,.02)', '.0010'), LINE_F, { side: THREE.BackSide });
    const fpMesh = (par, geo) => { const q = geo.build(); for (const m of [fpM, fpLine]) { const o = new THREE.Mesh(q, m); o.layers.set(3); o.frustumCulled = false; par.add(o); } };
    const mkArm = s => {                            // points along -z, palm down; s = +1 right, -1 left
      const arm = new THREE.Object3D(), hand = new THREE.Object3D(); rig.add(arm); arm.add(hand); hand.position.z = -.262;
      let g = new G.Geo();
      g.add(tube([[0, 0, .16], [0, 0, .02], [0, -.004, -.060]], [.050, .056, .064], 22), NAVY); g.add(tube([[0, -.004, -.054], [0, -.005, -.074]], [.0645, .0655], 22), CREAM); g.add(cyl(.040, .063, .004, 22), NAVY2, mx(0, -.004, -.060, -Math.PI / 2, 0, 0));
      g.add(tube([[0, 0, -.04], [0, 0, -.16], [0, 0, -.235], [0, 0, -.262]], [.043, .037, .0305, .029], 16), WRAP);
      for (let i = 0; i < 6; i++) g.add(cyl(.0385 - i * .0012, .0392 - i * .0012, .0055, 16), i % 2 ? '#cdbd9c' : '#d8c9aa', mx(0, 0, -.125 - i * .021, -Math.PI / 2 + (i % 2 ? .22 : -.16), 0, .12 * s)); fpMesh(arm, g);
      const mkHand = curl => {
        const o = new THREE.Object3D(); hand.add(o); g = new G.Geo();
        g.add(cyl(.0325, .0325, .020, 16), '#8a5c50', mx(0, 0, -.004, -Math.PI / 2, 0, 0, 1, 1, .86));
        g.add(shaped(sph(1, 18, 14), v => { const z = v.z; v.x *= .041 - z * .005; v.y *= .0195 - z * -.002; v.z *= .050; }), BOOT, mx(0, 0, -.046)); g.add(sph(.012, 10, 8), GOLD, mx(0, .0172, -.040, 0, 0, 0, 1, .4, 1));
        for (let i = 0; i < 4; i++) {
          const x = s * (-.0292 + i * .0195), l = [.90, 1.0, .95, .76][i], c = curl * (1 + i * .10), r = [.0098, .0100, .0096, .0084][i]; let a = .10 + (curl > .5 ? 1.12 : c * .35), y = .003, z = -.084 + Math.abs(i - 1.2) * .0035, xx = x; const p = [[x * .92, .001, -.060], [x, y, z]], rr = [r * 1.12, r * 1.12];
          [.036, .025, .019].forEach((d, k) => { y -= Math.sin(a) * d * l; z -= Math.cos(a) * d * l; xx += x * .045; p.push([xx, y, z]); rr.push([r * 1.02, r * .94, r * .72][k]); a += curl > .5 ? [1.42, .95, 0][k] : c * .85; });
          g.add(tube(p.slice(1, 3).map((v, k) => k ? [G.lerp(p[1][0], v[0], .55), G.lerp(p[1][1], v[1], .55), G.lerp(p[1][2], v[2], .55)] : v), [r * 1.32, r * 1.26], 10), BOOT); g.add(tube(p, rr, 10), SKIN); g.add(sph(rr[4] * 1.0, 9, 7), SKIN, mx(...p[4])); g.add(sph(rr[3] * 1.03, 9, 7), SKIN, mx(...p[3])); g.add(sph(rr[2] * 1.04, 9, 7), SKIN, mx(...p[2])); g.add(sph(r * 1.38, 9, 7), BOOT, mx(...p[1]));
        }
        const tq = [[-s * .024, -.004, -.026], [-s * .043, -.008, -.046], [-s * G.lerp(.060, .040, curl), -.012 - curl * .022, -.072 + curl * .004], [-s * G.lerp(.066, .012, curl), -.016 - curl * .030, -.094 + curl * .012]]; g.add(tube(tq, [.015, .0135, .0108, .0085], 10), SKIN); g.add(sph(.0085, 9, 7), SKIN, mx(...tq[3])); g.add(sph(.0112, 9, 7), SKIN, mx(...tq[2])); g.add(sph(.0165, 10, 8), BOOT, mx(-s * .026, -.004, -.030, 0, 0, 0, 1, .85, 1.3));
        fpMesh(o, g); return o;
      };
      let blade; if (s > 0) { blade = new THREE.Object3D(); hand.add(blade); const k = katana(), q = k.build(); q.applyMatrix4(mx(.010, -.012, -.092)); for (const m of [fpM, fpLine]) { const o = new THREE.Mesh(q, m); o.layers.set(3); o.frustumCulled = false; blade.add(o); } }
      return { arm, hand, blade, open: mkHand(.13), fist: mkHand(.98), s, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
    };
    const arms = [mkArm(1), mkArm(-1)]; const base = [0, 0, 0, 0, 0, 0, 0], clampTo = (a, b, d) => a + G.clamp(b - a, -d, d); let swimK = 0, airK = 0, armK = 0;
    G.hands = {
      rig,
      pose(s, cam, dt, narrow, lift) {
        rig.position.copy(cam.position); rig.quaternion.copy(cam.quaternion);
        const run = G.clamp(s.speed / 7.5, 0, 1), A = Math.min(run * 1.8, 1), t = s.t, k = 1 - Math.exp(-dt * 12);
        swimK += ((s.swim ? 1 : 0) - swimK) * (1 - Math.exp(-dt * 6)); airK += ((s.air && !s.swim ? 1 : 0) - airK) * (1 - Math.exp(-dt * 8));
        const mv = G.clamp(s.speed / 2.5, 0, 1), c = (t * (1.6 + mv * 2.4) * .32) % 1, out = G.smooth(.32, .74, c) * (1 - G.smooth(.76, 1, c)), ext = 1 - G.smooth(.40, .80, c) + G.smooth(.82, 1, c);
        for (const a of arms) {
          const q = a.s, sw = Math.sin(s.phase) * q, br = Math.sin(t * 1.7 + q) * .004;
          // walking / running
          let x = q * (.215 - .010 * run) * narrow, y = lift + br + A * (.034 * sw + .012 * run) + airK * .05, z = -.15 - A * sw * (.04 + .07 * run), rx = .16 + A * (.13 * sw + .13 * run) + airK * .22, ry = q * (.05 + .03 * run), rz = q * (-.62 - .50 * run);
          if (swimK > .01) {
            const X = q * G.lerp(.19 + .05 * Math.sin(t * 1.5), .105 + out * .27, mv) * G.lerp(narrow, 1, .35), Y = lift + .050 + G.lerp(.012 * Math.sin(t * 1.5), -.055 * (1 - ext), mv), Z = G.lerp(-.16, -.04 - .20 * ext, mv), RX = G.lerp(.12, .17 - out * .12, mv), RY = -q * G.lerp(-.15, out * .75 - .02, mv), RZ = -q * G.lerp(.15, out * .95, mv);
            x = G.lerp(x, X, swimK); y = G.lerp(y, Y, swimK); z = G.lerp(z, Z, swimK); rx = G.lerp(rx, RX, swimK); ry = G.lerp(ry, RY, swimK); rz = G.lerp(rz, RZ, swimK);
          }
          a.x += (x - a.x) * k; a.y += (y - a.y) * k; a.z += (z - a.z) * k; a.rx += (rx - a.rx) * k; a.ry += (ry - a.ry) * k; a.rz += (rz - a.rz) * k;
          a.arm.position.set(a.x, a.y, a.z); a.arm.rotation.set(a.rx, a.ry, a.rz, 'YXZ'); a.hand.rotation.x = -.12 - .15 * run + swimK * .05;
          a.open.visible = swimK > .5; a.fist.visible = !a.open.visible;
          if (q < 0 && s.cast > 0 && !s.swim) { const c = Math.sin(s.cast * Math.PI); a.arm.position.x += .02 * c * narrow; a.arm.position.y += .075 * c; a.arm.position.z -= .05 * c; a.arm.rotation.x += .20 * c; a.arm.rotation.z += .6 * c; a.open.visible = c > .35; a.fist.visible = !a.open.visible; }
          if (a.blade) {
            // In the water the sword rests in its sheath and both hands swim; it comes out only for the cut itself.
            const hold = s.armed && !s.swim, cut = s.armed && s.swing && s.swing.t < .34; armK = clampTo(armK, hold ? 1 : 0, dt * 3.4); const dip = Math.sin(armK * Math.PI) * .22;
            a.blade.visible = armK > .5 || !!cut; if (a.blade.visible) { a.open.visible = false; a.fist.visible = true; } if (armK < .01 && !cut) { a.hand.rotation.y = 0; continue; }
            const sway = Math.sin(t * 1.7) * .004, bobY = A * Math.abs(sw) * .018, rest = [.205 * narrow + .012, lift + .062 + sway + bobY, -.175 - A * sw * .03, .17 + A * .05 * sw + airK * .1, .06, -1.22, -1.08];
            rest.forEach((r, i) => { base[i] = G.lerp([a.x, a.y, a.z, a.rx, a.ry, a.rz, 0][i], r, armK); }); base[1] -= dip; let v = base; const S = s.swing;
            if (S) {
              const n = .55 + narrow * .45, KF = [[[.20 * n, lift + .20, -.10, .80, -.50, -.85, -.70], [-.02, lift + .02, -.24, .02, .80, -1.75, -1.50]], [[-.03, lift + .01, -.20, -.02, .85, -.75, -1.40], [.22 * n, lift + .17, -.16, .62, -.45, -1.20, -1.25]], [[.25 * n, lift + .09, -.12, .32, -.85, -1.35, -1.15], [-.06, lift + .07, -.24, .16, 1.02, -1.60, -1.52]]][S.k];
              const T = S.t, w = G.smooth(0, .055, T) * (1 - G.smooth(.26, .45, T)), go = 1 - Math.pow(1 - G.clamp((T - .045) / .12, 0, 1), 2.2); v = base.map((r, i) => G.lerp(r, G.lerp(KF[0][i], KF[1][i], go), w));
            }
            a.arm.position.set(v[0], v[1], v[2]); a.arm.rotation.set(v[3], v[4], v[5], 'YXZ'); a.hand.rotation.y = v[6];
          }
        }
        rig.updateMatrixWorld(true);
      },
    };
  };
}
