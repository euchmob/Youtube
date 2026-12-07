// Harbor props: bollards, lamp posts, benches, life ring, palm trees, gulls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cylinderGeomBetween, loftGeometry } from './geom.js';
import { patchMaterial } from './shaders.js';
import { mulberry32, Noise, smoothstep } from './noise.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const ironMat = patchMaterial(new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: 0.45, metalness: 0.6 }), {
  key: 'iron',
  color: `float r = smoothstep(0.35, 0.75, fbm3(P * 7.0, 3) * 0.5 + 0.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.14, 0.07), r * 0.45);`,
  rough: `roughnessFactor = mix(roughnessFactor, 0.85, smoothstep(0.35, 0.75, fbm3(P * 7.0, 3) * 0.5 + 0.5));`,
  height: `snoise(P * 60.0) * 0.3`, bump: 0.0006,
});

export function bollardGeometry() {
  const pts = [
    [0.0, 0], [0.16, 0], [0.16, 0.04], [0.12, 0.06], [0.11, 0.35], [0.115, 0.42], [0.17, 0.47], [0.18, 0.52],
    [0.15, 0.56], [0.0, 0.57],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 28);
}

export function makeLampPost() {
  const g = new THREE.Group();
  const prof = [
    [0, 0], [0.16, 0], [0.16, 0.06], [0.12, 0.1], [0.12, 0.35], [0.08, 0.45], [0.075, 0.9], [0.06, 1.0], [0.055, 3.4],
    [0.07, 3.45], [0.07, 3.5], [0.05, 3.55], [0.05, 3.6], [0, 3.6],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const pole = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), ironMat);
  pole.castShadow = pole.receiveShadow = true;
  g.add(pole);
  // lantern
  const cage = [];
  const top = 4.15, bot = 3.62;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    cage.push(cylinderGeomBetween(V(Math.cos(a) * 0.1, bot, Math.sin(a) * 0.1), V(Math.cos(a) * 0.17, top, Math.sin(a) * 0.17), 0.01, 0.01, 4));
  }
  const cap = new THREE.ConeGeometry(0.24, 0.2, 6);
  cap.translate(0, top + 0.1, 0);
  cage.push(cap.toNonIndexed());
  const fin = new THREE.SphereGeometry(0.035, 8, 6); fin.translate(0, top + 0.24, 0);
  cage.push(fin.toNonIndexed());
  const cageG = mergeGeometries(cage.map((x) => { const y = x.index ? x.toNonIndexed() : x; if (y.attributes.uv) y.deleteAttribute('uv'); return y; }));
  const cageM = new THREE.Mesh(cageG, ironMat);
  cageM.castShadow = true;
  g.add(cageM);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.095, top - bot, 6, 1, true),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, transmission: 0, transparent: true, opacity: 0.35, metalness: 0.1, side: THREE.DoubleSide }));
  glass.position.y = (top + bot) / 2;
  g.add(glass);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 0.4 }));
  bulb.position.y = bot + 0.18;
  g.add(bulb);
  return g;
}

export function makeBench() {
  const g = new THREE.Group();
  const wood = patchMaterial(new THREE.MeshStandardMaterial({ color: 0x8a6b4c, roughness: 0.8 }), {
    key: 'benchwood',
    space: 'object',
    color: `float gr = snoise(vec3(P.x * 2.0, P.y * 40.0, P.z * 40.0)) * 0.5 + 0.5; diffuseColor.rgb *= 0.8 + 0.3 * gr;`,
    height: `snoise(vec3(P.x * 3.0, P.y * 80.0, P.z * 80.0))`, bump: 0.0008,
  });
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.03, 0.09), wood);
    s.position.set(0, 0.45, -0.2 + i * 0.11);
    s.castShadow = s.receiveShadow = true;
    g.add(s);
  }
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.09, 0.03), wood);
    s.position.set(0, 0.6 + i * 0.12, -0.26 - i * 0.03);
    s.rotation.x = -0.18;
    s.castShadow = true;
    g.add(s);
  }
  for (const x of [-0.75, 0.75]) {
    const leg = [
      cylinderGeomBetween(V(x, 0, 0.2), V(x, 0.44, 0.15), 0.02, 0.02, 6),
      cylinderGeomBetween(V(x, 0, -0.22), V(x, 0.44, -0.2), 0.02, 0.02, 6),
      cylinderGeomBetween(V(x, 0.44, 0.18), V(x, 0.44, -0.25), 0.02, 0.02, 6),
      cylinderGeomBetween(V(x, 0.44, -0.24), V(x, 0.95, -0.36), 0.02, 0.02, 6),
    ];
    const m = new THREE.Mesh(mergeGeometries(leg), ironMat);
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

export function makeLifeRing() {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.1), new THREE.MeshStandardMaterial({ color: 0xe8e3d8, roughness: 0.6 }));
  post.position.y = 0.75;
  post.castShadow = true;
  g.add(post);
  const ringMat = patchMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }), {
    key: 'lifering', space: 'object',
    color: `float a = atan(P.y, P.x); float band = step(0.5, fract(a / 6.2831853 * 4.0 + 0.06)); diffuseColor.rgb = mix(vec3(0.85, 0.18, 0.05), vec3(0.92), band);`,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.075, 16, 40), ringMat);
  ring.position.set(0, 1.15, 0.13);
  ring.castShadow = true;
  g.add(ring);
  return g;
}

// Palm tree (Washingtonia-like trunk with date-palm crown)
export function makePalm(seed = 1, height = 8) {
  const rng = mulberry32(seed);
  const g = new THREE.Group();
  const lean = (rng() - 0.5) * 0.6;
  const trunkPts = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    trunkPts.push(V(Math.sin(t * 1.3) * lean * 0.6 * t, t * height, Math.sin(t * 1.1) * lean * 0.3 * t));
  }
  const curve = new THREE.CatmullRomCurve3(trunkPts);
  // date-palm trunk: a spiral lattice of old leaf bases, modelled as real relief (each base juts out
  // most at its lower edge, where the old leaf stalk was cut), shaded through vertex colours
  const rings = [], shades = [];
  const NR = 128, NJ = Math.round(height * 40);
  const tnoise = new Noise(seed * 7 + 1);
  const frac = (x) => x - Math.floor(x);
  for (let j = 0; j <= NJ; j++) {
    const t = j / NJ;
    const p = curve.getPointAt(t);
    const r0 = (0.25 - 0.07 * t) + (t < 0.05 ? Math.pow((0.05 - t) / 0.05, 2) * 0.13 : 0) + (t > 0.94 ? (t - 0.94) * 1.6 : 0);
    const ring = [], sh = [];
    for (let i = 0; i < NR; i++) {
      const a = (i / NR) * Math.PI * 2;
      const ph = (i / NR) * 15;
      const y = t * height;
      const v = y * 4.0 + tnoise.noise3(Math.cos(a) * 1.3, y * 0.5, Math.sin(a) * 1.3) * 0.25;
      const qx = (ph + v) * 0.5, qy = (ph - v) * 0.5;
      const fx = frac(qx) - 0.5, fy = frac(qy) - 0.5;
      const seam = smoothstep(0.02, 0.16, Math.min(Math.abs(fx), Math.abs(fy)) * 2);
      const lift = smoothstep(0.7, -0.9, fx - fy);
      const hgt = seam * (0.3 + 0.7 * lift) * (t > 0.03 ? 1 : t / 0.03);
      const fib = tnoise.noise3(Math.cos(a) * 9, y * 1.5, Math.sin(a) * 9) * 0.5 + 0.5;
      const r = r0 + hgt * 0.045 + fib * 0.004;
      ring.push(V(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r));
      sh.push((0.5 + 0.5 * seam) * (0.8 + 0.3 * lift) * (0.85 + 0.25 * fib));
    }
    rings.push(ring);
    shades.push(sh);
  }
  // date-palm trunk: spiral lattice of old leaf bases (diamonds), fibrous and weathered
  const trunkMat = patchMaterial(new THREE.MeshStandardMaterial({ color: 0x86765f, roughness: 0.95, vertexColors: true }), {
    key: 'palmtrunk', space: 'object',
    color: `diffuseColor.rgb *= 0.9 + 0.16 * snoise(P * vec3(22.0, 2.5, 22.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.40, 0.38, 0.35) * 0.9, 0.3 * smoothstep(0.2, 0.8, snoise(P * 0.8) * 0.5 + 0.5));`,
    height: `snoise(P * vec3(60.0, 8.0, 60.0)) * 0.5 + snoise(P * 25.0) * 0.5`, bump: 0.003,
  });
  const trunkGeo = loftGeometry(rings, { closed: true, capEnd: true });
  {
    const cols = NR + 1, cnt = trunkGeo.attributes.position.count;
    const ca = new Float32Array(cnt * 3).fill(0.6);
    for (let j = 0; j <= NJ; j++) for (let i = 0; i < cols; i++) {
      const k = j * cols + i, v = shades[j][i % NR];
      ca[k * 3] = v; ca[k * 3 + 1] = v; ca[k * 3 + 2] = v;
    }
    trunkGeo.setAttribute('color', new THREE.BufferAttribute(ca, 3));
  }
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.castShadow = trunk.receiveShadow = true;
  g.add(trunk);
  const top = curve.getPointAt(1);
  // fronds
  const leafMat = patchMaterial(new THREE.MeshStandardMaterial({ color: 0x5b7a33, roughness: 0.6, side: THREE.DoubleSide }), {
    key: 'palmleaf', space: 'object',
    color: `diffuseColor.rgb *= 0.75 + 0.35 * (snoise(P * 2.0) * 0.5 + 0.5);`,
  });
  const fronds = [];
  const NF = 22;
  for (let f = 0; f < NF; f++) {
    const az = (f / NF) * Math.PI * 2 + rng() * 0.3;
    const el = 0.9 - (f % 3) * 0.35 + rng() * 0.2; // initial upward angle
    const len = 2.6 + rng() * 0.9;
    const pos = [], idx = [];
    const NS = 26;
    const rach = [];
    for (let i = 0; i <= NS; i++) {
      const t = i / NS;
      const ang = el - t * t * 2.2; // droop
      const d = len * t;
      rach.push({ p: V(Math.cos(az) * Math.cos(ang) * d * 0.98, Math.sin(el) * d * 0.6 - t * t * len * 0.75, Math.sin(az) * Math.cos(ang) * d * 0.98), t });
    }
    const side = V(-Math.sin(az), 0, Math.cos(az));
    for (let i = 1; i < NS; i++) {
      const { p, t } = rach[i];
      const dir = rach[i + 1].p.clone().sub(p).normalize();
      const ll = 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 0.1;
      for (const sd of [-1, 1]) {
        const out = side.clone().multiplyScalar(sd).addScaledVector(dir, 0.55).add(V(0, -0.35 - t * 0.4, 0)).normalize();
        const w = dir.clone().multiplyScalar(0.035);
        const tip = p.clone().addScaledVector(out, ll);
        const b = pos.length / 3;
        pos.push(p.x - w.x, p.y - w.y, p.z - w.z, p.x + w.x, p.y + w.y, p.z + w.z, tip.x, tip.y, tip.z);
        idx.push(b, b + 1, b + 2);
      }
    }
    // rachis strip
    for (let i = 0; i < NS; i++) {
      const a = rach[i].p, b2 = rach[i + 1].p;
      const w = 0.03 * (1 - rach[i].t * 0.8);
      const s1 = side.clone().multiplyScalar(w);
      const base = pos.length / 3;
      pos.push(a.x - s1.x, a.y, a.z - s1.z, a.x + s1.x, a.y, a.z + s1.z, b2.x - s1.x, b2.y, b2.z - s1.z, b2.x + s1.x, b2.y, b2.z + s1.z);
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, leafMat);
    m.position.copy(top);
    m.castShadow = true;
    m.userData.phase = rng() * 6.28;
    fronds.push(m);
    g.add(m);
  }
  // dead frond skirt & fruit stalks
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.7, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0x6b5a3e, roughness: 1, side: THREE.DoubleSide }));
  skirt.position.copy(top).add(V(0, -0.25, 0));
  g.add(skirt);
  g.userData.fronds = fronds;
  g.userData.update = (t) => {
    for (const m of fronds) {
      m.rotation.z = Math.sin(t * 0.9 + m.userData.phase) * 0.025;
      m.rotation.x = Math.sin(t * 0.7 + m.userData.phase * 1.3) * 0.02;
    }
  };
  return g;
}

// Gull: small body + flapping wings
export function makeGull() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: 0.8 });
  const grey = new THREE.MeshStandardMaterial({ color: 0x8e959c, roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.25, 4, 8), white);
  body.rotation.z = Math.PI / 2;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), white);
  head.position.set(0.18, 0.02, 0);
  g.add(head);
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0.08, 0, 0, -0.08, 0, 0, -0.05, 0, 0.35, 0.02, 0, 0.62, -0.06, 0, 0.6], 3));
  wingGeo.setIndex([0, 1, 2, 0, 2, 3, 2, 4, 3]);
  wingGeo.computeVertexNormals();
  const wm = new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.8, side: THREE.DoubleSide });
  const wl = new THREE.Mesh(wingGeo, wm), wr = new THREE.Mesh(wingGeo, wm);
  wr.scale.z = -1;
  g.add(wl, wr);
  const tipGeo = new THREE.BufferGeometry();
  tipGeo.setAttribute('position', new THREE.Float32BufferAttribute([0.02, 0.001, 0.5, -0.06, 0.001, 0.48, 0.02, 0.001, 0.62], 3));
  tipGeo.computeVertexNormals();
  const tl = new THREE.Mesh(tipGeo, new THREE.MeshStandardMaterial({ color: 0x1a1a1a, side: THREE.DoubleSide }));
  const tr = tl.clone(); tr.scale.z = -1;
  wl.add(tl); wr.add(tr);
  g.userData.flap = (a) => {
    wl.rotation.x = -a; wr.rotation.x = a;
  };
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  void grey;
  return g;
}
