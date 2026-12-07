// Great white pelican, modelled in code: SDF body/neck/head (surface nets), lofted bill and pouch,
// layered feather cards for wings and tail, IK legs on the pedals.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { surfaceNets, sd, smin, loftGeometry, tubeRings, featherGeometry } from './geom.js';
import { patchMaterial } from './shaders.js';
import { BIKE } from './bike.js';
import { mulberry32, smoothstep, clamp } from './noise.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- materials
// soft, slightly streaky plumage relief (elongated along the body); no high frequencies (they alias)
const FEATHER_BUMP = `snoise(P * vec3(12.0, 26.0, 26.0)) * 0.5 + snoise(P * vec3(34.0, 80.0, 80.0)) * 0.22`;

function featherWhite(key, vertexColors = false) {
  return patchMaterial(new THREE.MeshPhysicalMaterial({
    color: 0xffffff, vertexColors, roughness: 0.82, sheen: 0.8, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xfff8f2),
  }), {
    key, space: 'object',
    color: `diffuseColor.rgb *= 0.955 + 0.045 * snoise(P * vec3(7.0, 13.0, 13.0));`,
    height: FEATHER_BUMP, bump: 0.0016,
  });
}
const whiteCards = patchMaterial(new THREE.MeshPhysicalMaterial({
  color: 0xf6f0ea, roughness: 0.8, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide,
}), {
  key: 'whitecards', space: 'object',
  color: `diffuseColor.rgb *= 0.93 + 0.07 * snoise(P * 40.0);`,
  height: `snoise(P * 70.0) * 0.3 + snoise(P * 24.0)`, bump: 0.0008,
});
const blackCards = patchMaterial(new THREE.MeshPhysicalMaterial({
  color: 0x1b1918, roughness: 0.5, sheen: 0.6, sheenRoughness: 0.35, sheenColor: new THREE.Color(0x6f7a88), side: THREE.DoubleSide,
}), {
  key: 'blackcards', space: 'object',
  color: `diffuseColor.rgb *= 0.85 + 0.3 * (snoise(P * 25.0) * 0.5 + 0.5);`,
  height: `snoise(P * 60.0) * 0.4 + snoise(P * 20.0)`, bump: 0.0007,
});
const legMat = patchMaterial(new THREE.MeshPhysicalMaterial({ color: 0xe8957a, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5 }), {
  key: 'legskin', space: 'object',
  color: `diffuseColor.rgb *= (0.86 + 0.18 * (snoise(P * 30.0) * 0.5 + 0.5)) * (0.86 + 0.14 * smoothstep(0.1, 0.5, 1.0 - abs(snoise(P * 90.0))));`,
  // reticulate scales
  height: `(1.0 - abs(snoise(P * 90.0))) * 0.5 + snoise(P * 30.0) * 0.4`, bump: 0.0007,
});
const webMat = patchMaterial(new THREE.MeshPhysicalMaterial({ color: 0xeb9c80, roughness: 0.5, clearcoat: 0.2, side: THREE.DoubleSide }), {
  key: 'webskin', space: 'object',
  color: `diffuseColor.rgb *= 0.9 + 0.15 * (snoise(P * 50.0) * 0.5 + 0.5);`,
  height: `(1.0 - abs(snoise(P * 110.0))) * 0.5`, bump: 0.0005,
});
const billMat = patchMaterial(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2 }), {
  key: 'bill', space: 'object',
  height: `snoise(P * vec3(16.0, 80.0, 80.0)) * 0.6`, bump: 0.0003,
});
const pouchMat = patchMaterial(new THREE.MeshPhysicalMaterial({ color: 0xf2b03a, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, side: THREE.DoubleSide, sheen: 0.3, sheenColor: new THREE.Color(0xffd27a) }), {
  key: 'pouch', space: 'object',
  color: `diffuseColor.rgb *= 0.88 + 0.2 * (snoise(P * vec3(20.0, 60.0, 60.0)) * 0.5 + 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.52, 0.28), smoothstep(0.02, -0.06, P.y) * 0.35);`,
  height: `snoise(P * vec3(14.0, 55.0, 55.0)) * 0.6 + snoise(P * vec3(5.0, 22.0, 22.0)) * 0.4`, bump: 0.0005,
});
const ramiMat = new THREE.MeshPhysicalMaterial({ color: 0xe9a07c, roughness: 0.4, clearcoat: 0.5 });
const irisMat = new THREE.MeshPhysicalMaterial({ color: 0x6b2a17, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.02 });
const pupilMat = new THREE.MeshPhysicalMaterial({ color: 0x050505, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02 });
const eyeSkinMat = new THREE.MeshPhysicalMaterial({ color: 0xf0b07d, roughness: 0.45, clearcoat: 0.3 });

// ---------------------------------------------------------------- helpers
function basisMatrix(origin, xDir, yHint) {
  const X = xDir.clone().normalize();
  const Y = yHint.clone().addScaledVector(X, -yHint.dot(X)).normalize();
  const Z = new THREE.Vector3().crossVectors(X, Y);
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(origin);
}
function placeFeather(list, geo, origin, dir, normal) {
  const g = geo.clone();
  g.applyMatrix4(basisMatrix(origin, dir, normal));
  list.push(g);
}
function nonIdx(g) { const x = g.index ? g.toNonIndexed() : g; if (x.attributes.uv) x.deleteAttribute('uv'); return x; }

function rotZ(x, y, a) { const c = Math.cos(a), s = Math.sin(a); return [c * x + s * y, -s * x + c * y]; }

// ---------------------------------------------------------------- body, neck and folded wings (one SDF)
const NECK = [V(0.055, 1.22), V(0.15, 1.35), V(0.128, 1.47), V(0.078, 1.56), V(0.105, 1.655)];
const NECK_R = [0.088, 0.063, 0.053, 0.05, 0.05];
export const HEAD_PIVOT = V(0.105, 1.655);

// The bird is laid out for a saddle top at SADDLE_REF; it is moved to wherever the bike's saddle is.
const SADDLE_REF = V(-0.26, 0.835);
export const OFFSET = BIKE.saddleTop.clone().sub(SADDLE_REF);
const toLocal = (v) => v.clone().sub(OFFSET);

const neckSegs = (() => {
  const curve = new THREE.CatmullRomCurve3(NECK, false, 'centripetal');
  const NS = 14, out = [];
  let prev = null;
  for (let i = 0; i <= NS; i++) {
    const t = i / NS;
    const p = curve.getPointAt(t);
    const fi = t * (NECK_R.length - 1);
    const i0 = Math.min(NECK_R.length - 2, Math.floor(fi));
    const r = NECK_R[i0] + (NECK_R[i0 + 1] - NECK_R[i0]) * (fi - i0);
    if (prev) out.push([prev.p.x, prev.p.y, p.x, p.y, prev.r, r]);
    prev = { p, r };
  }
  return out;
})();

// unsigned distance to a triangle (after iq)
function makeTri(a, b, c) {
  const ba = b.clone().sub(a), cb = c.clone().sub(b), ac = a.clone().sub(c);
  const nor = new THREE.Vector3().crossVectors(ba, ac);
  return {
    a, b, c, ba, cb, ac, nor,
    c1: new THREE.Vector3().crossVectors(ba, nor), c2: new THREE.Vector3().crossVectors(cb, nor), c3: new THREE.Vector3().crossVectors(ac, nor),
    dba: ba.lengthSq(), dcb: cb.lengthSq(), dac: ac.lengthSq(), dnor: nor.lengthSq(),
  };
}
function udTri(T, px, py, pz) {
  const pax = px - T.a.x, pay = py - T.a.y, paz = pz - T.a.z;
  const pbx = px - T.b.x, pby = py - T.b.y, pbz = pz - T.b.z;
  const pcx = px - T.c.x, pcy = py - T.c.y, pcz = pz - T.c.z;
  const sg = Math.sign(T.c1.x * pax + T.c1.y * pay + T.c1.z * paz) + Math.sign(T.c2.x * pbx + T.c2.y * pby + T.c2.z * pbz) + Math.sign(T.c3.x * pcx + T.c3.y * pcy + T.c3.z * pcz);
  if (sg < 2) {
    let h = clamp((T.ba.x * pax + T.ba.y * pay + T.ba.z * paz) / T.dba, 0, 1);
    let dx = T.ba.x * h - pax, dy = T.ba.y * h - pay, dz = T.ba.z * h - paz;
    let d = dx * dx + dy * dy + dz * dz;
    h = clamp((T.cb.x * pbx + T.cb.y * pby + T.cb.z * pbz) / T.dcb, 0, 1);
    dx = T.cb.x * h - pbx; dy = T.cb.y * h - pby; dz = T.cb.z * h - pbz;
    d = Math.min(d, dx * dx + dy * dy + dz * dz);
    h = clamp((T.ac.x * pcx + T.ac.y * pcy + T.ac.z * pcz) / T.dac, 0, 1);
    dx = T.ac.x * h - pcx; dy = T.ac.y * h - pcy; dz = T.ac.z * h - pcz;
    d = Math.min(d, dx * dx + dy * dy + dz * dz);
    return Math.sqrt(d);
  }
  const dn = T.nor.x * pax + T.nor.y * pay + T.nor.z * paz;
  return Math.sqrt((dn * dn) / T.dnor);
}

// Folded wing pushed forward so the wrist rests on the grip: shoulder S, elbow E, wrist W.
function wingFrame(s) {
  const grip = toLocal(BIKE.grips[s > 0 ? 1 : 0]);
  const S = V(0.0, 1.17, s * 0.125);
  const E = V(-0.13, 1.075, s * 0.2);
  const W = V(grip.x - 0.012, grip.y + 0.032, grip.z * 0.97);
  const W2 = W.clone().add(V(-0.06, -0.05, -s * 0.012));
  const E2 = E.clone().add(V(-0.1, -0.045, -s * 0.008));
  return {
    s, S, E, W, W2, E2, grip,
    tri0: makeTri(S, E, W), tri1: makeTri(E, W, W2), tri2: makeTri(E, W2, E2),
    box: [Math.min(E2.x, E.x) - 0.11, Math.max(W.x, S.x) + 0.11, Math.min(E2.y, W2.y) - 0.1, S.y + 0.1],
  };
}
const WINGS = [wingFrame(-1), wingFrame(1)];

function wingSDF(x, y, z, F) {
  const { S, E, W } = F;
  if (x < F.box[0] || x > F.box[1] || y < F.box[2] || y > F.box[3] || z * F.s < 0.04) return 1;
  let d = sd.roundCone(x, y, z, S.x, S.y, S.z, E.x, E.y, E.z, 0.05, 0.04);                    // upper arm
  d = smin(d, sd.roundCone(x, y, z, E.x, E.y, E.z, W.x, W.y, W.z, 0.036, 0.026), 0.04);        // forearm
  d = smin(d, sd.roundCone(x, y, z, S.x, S.y, S.z, W.x, W.y, W.z, 0.03, 0.024), 0.05);         // leading edge (patagium)
  d = smin(d, udTri(F.tri0, x, y, z) - 0.02, 0.03);                                           // patagial sheet
  d = smin(d, Math.min(udTri(F.tri1, x, y, z), udTri(F.tri2, x, y, z)) - 0.013, 0.03);       // covert band
  d = smin(d, sd.ellipsoid(x - W.x + 0.02, y - W.y + 0.004, z - W.z, 0.062, 0.03, 0.032), 0.025); // hand over the grip
  return d;
}

function bodySDF(x, y, z) {
  // main body (pitched up at the front)
  let [lx, ly] = rotZ(x + 0.16, y - 1.035, 0.26);
  let d = sd.ellipsoid(lx, ly, z, 0.32, 0.2, 0.185);
  [lx, ly] = rotZ(x - 0.05, y - 1.13, 0.5);
  d = smin(d, sd.ellipsoid(lx, ly, z, 0.17, 0.19, 0.155), 0.1);
  [lx, ly] = rotZ(x + 0.42, y - 0.975, -0.14);
  d = smin(d, sd.ellipsoid(lx, ly, z, 0.17, 0.105, 0.13), 0.1);
  // feathered thighs where the legs leave the body
  for (const s of [-1, 1]) d = smin(d, sd.ellipsoid(x + 0.13, y - 0.915, z - s * 0.1, 0.1, 0.075, 0.068), 0.06);
  // neck
  if (y > 1.1 && x > -0.09 && x < 0.3 && Math.abs(z) < 0.16) {
    let dn = 1e9;
    for (const [ax, ay, bx, by, ra, rb] of neckSegs) dn = smin(dn, sd.roundCone(x, y, z, ax, ay, 0, bx, by, 0, ra, rb), 0.02);
    d = smin(d, dn, 0.07);
  }
  return d;
}

export function pelicanSDF(x, y, z) {
  const d = bodySDF(x, y, z);
  return smin(d, wingSDF(x, y, z, WINGS[z < 0 ? 0 : 1]), 0.035);
}

function sdfNormal(p, f = pelicanSDF) {
  const e = 0.0015;
  return V(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize();
}
// Point on the bird's surface seen from the side s (march along -s*z), lifted by `off`.
function onSurface(x, y, s, off) {
  let z = s * 0.45;
  for (let k = 0; k < 200; k++) {
    const d = pelicanSDF(x, y, z);
    if (d < 0.0004) {
      const p = V(x, y, z);
      const n = sdfNormal(p);
      return { p: p.addScaledVector(n, off), n };
    }
    z -= s * Math.max(d * 0.8, 0.0008);
    if (z * s < -0.02) break;
  }
  return null;
}

function buildBody() {
  const g = surfaceNets(pelicanSDF, V(-0.66, 0.78, -0.33), V(0.27, 1.74, 0.33), 0.0062);
  // vertex colours: white with pink blush, yellowish breast patch, greyer underside
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let r = 0.97, gg = 0.93, b = 0.90;                       // rosy white
    const breast = Math.exp(-(((x - 0.13) / 0.06) ** 2 + ((y - 1.2) / 0.07) ** 2 + (z / 0.07) ** 2));
    r = r * (1 - breast * 0.4) + 0.95 * breast * 0.4;
    gg = gg * (1 - breast * 0.4) + 0.80 * breast * 0.4;
    b = b * (1 - breast * 0.4) + 0.46 * breast * 0.4;
    const under = smoothstep(0.98, 0.84, y) * 0.12;
    col[i * 3] = r * (1 - under); col[i * 3 + 1] = gg * (1 - under); col[i * 3 + 2] = b * (1 - under * 0.6);
  }
  // baked crease occlusion from the distance field (wing/body and neck/body junctions)
  const nrm = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
    let occ = 0;
    for (const dd of [0.012, 0.03, 0.06]) occ += Math.max(0, dd - pelicanSDF(x + nx * dd, y + ny * dd, z + nz * dd)) / dd;
    const ao = 1 - Math.min(0.55, occ * 0.32);
    col[i * 3] *= ao; col[i * 3 + 1] *= ao; col[i * 3 + 2] *= ao * 0.98;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(g, featherWhite('pelbody', true));
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------- head, bill, pouch
const BILL_L = 0.4;
const BILL_PITCH = -0.27;
const EYE = V(0.072, 0.03, 0.047);

function billWidth(s) {
  let w;
  if (s < 0.25) w = 0.056 - (s / 0.25) * 0.02;
  else if (s < 0.6) w = 0.036 - (s - 0.25) * 0.006;
  else w = 0.034 + (s - 0.6) * 0.022;
  if (s > 0.9) w *= Math.sqrt(Math.max(0, 1 - ((s - 0.9) / 0.1) ** 2));
  return Math.max(w, 0.002);
}
function billTop(s) {
  let h = s < 0.3 ? 0.026 - (s / 0.3) * 0.014 : 0.012 - (s - 0.3) * 0.004;
  if (s > 0.88) h += Math.sin(((s - 0.88) / 0.12) * Math.PI) * 0.006;
  return h;
}
function billCenterY(s) {
  let y = -0.006 * s;
  if (s > 0.9) y -= 0.024 * ((s - 0.9) / 0.1) ** 2;
  return y;
}

function buildHead() {
  const head = new THREE.Group();
  // feathered head (SDF)
  const sdf = (x, y, z) => {
    let [lx, ly] = rotZ(x - 0.03, y - 0.03, -0.15);
    let d = sd.ellipsoid(lx, ly, z, 0.08, 0.058, 0.053);
    [lx, ly] = rotZ(x - 0.1, y - 0.012, -0.28);
    d = smin(d, sd.ellipsoid(lx, ly, z, 0.06, 0.034, 0.033), 0.03);
    d = smin(d, sd.ellipsoid(x + 0.035, y - 0.045, z, 0.05, 0.045, 0.036), 0.03);
    d = smin(d, sd.roundCone(x, y, z, -0.005, -0.13, 0, 0.01, -0.01, 0, 0.05, 0.05), 0.04);
    // eye socket hint
    for (const s of [-1, 1]) d = Math.max(d, -(Math.hypot(x - EYE.x, y - EYE.y, z - s * (EYE.z + 0.004)) - 0.009));
    return d;
  };
  const g = surfaceNets(sdf, V(-0.1, -0.16, -0.08), V(0.2, 0.1, 0.08), 0.0035);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // bare pinkish-yellow facial skin around the eye and the bill base
    const de = Math.hypot(x - EYE.x, (y - EYE.y) * 1.2, Math.abs(z) - EYE.z);
    const face = smoothstep(0.03, 0.017, de) + smoothstep(0.11, 0.135, x) * smoothstep(0.05, 0.0, y);
    const f = clamp(face, 0, 1);
    col[i * 3] = 0.97 * (1 - f) + 0.95 * f;
    col[i * 3 + 1] = 0.94 * (1 - f) + 0.72 * f;
    col[i * 3 + 2] = 0.91 * (1 - f) + 0.52 * f;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const headMesh = new THREE.Mesh(g, featherWhite('pelhead', true));
  headMesh.castShadow = true;
  head.add(headMesh);

  // crest feathers at the nape
  const crest = [];
  const rng = mulberry32(5);
  for (let i = 0; i < 9; i++) {
    const fg = featherGeometry(0.06 + rng() * 0.03, 0.014, { bend: 0.4, cup: 0.3, segs: 6 });
    placeFeather(crest, fg, V(-0.03 + rng() * 0.02, 0.07 + rng() * 0.01, (rng() - 0.5) * 0.04), V(-0.9, -0.25 - rng() * 0.3, (rng() - 0.5) * 0.4), V(0, 1, 0));
  }
  const crestMesh = new THREE.Mesh(mergeGeometries(crest.map(nonIdx)), whiteCards);
  crestMesh.castShadow = true;
  head.add(crestMesh);

  // eyes
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(EYE.x, EYE.y, s * EYE.z);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 20, 14), irisMat);
    eye.add(ball);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 12, 8), pupilMat);
    pupil.position.set(0.001, 0.0, s * 0.0068);
    eye.add(pupil);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0108, 0.0032, 8, 24), eyeSkinMat);
    ring.position.z = s * 0.002;
    eye.add(ring);
    head.add(eye);
  }

  // bill group
  const bill = new THREE.Group();
  bill.position.set(0.128, 0.004, 0);
  bill.rotation.z = BILL_PITCH;
  head.add(bill);
  // upper mandible
  const NS = 48, NR = 28;
  const rings = [];
  const colors = [];
  for (let j = 0; j <= NS; j++) {
    const s = j / NS;
    const w = billWidth(s), h = billTop(s), yc = billCenterY(s);
    const ring = [];
    for (let i = 0; i < NR; i++) {
      const a = (i / NR) * Math.PI * 2;
      const c = Math.cos(a), sn = Math.sin(a);
      const y = sn > 0 ? yc + h * Math.pow(sn, 0.75) * (1 - 0.18 * c * c) : yc + 0.004 * sn;
      ring.push(V(s * BILL_L, y, (w / 2) * c));
    }
    rings.push(ring);
  }
  const ug = loftGeometry(rings, { closed: true, capStart: true, capEnd: true });
  {
    const pp = ug.attributes.position;
    const cc = new Float32Array(pp.count * 3);
    for (let i = 0; i < pp.count; i++) {
      const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i);
      const s = x / BILL_L;
      const w = billWidth(clamp(s, 0, 1));
      const edge = smoothstep(0.55, 0.95, Math.abs(z) / (w / 2 + 1e-4));
      const top = smoothstep(0.004, 0.012, y - billCenterY(clamp(s, 0, 1))) * (1 - smoothstep(0.1, 0.35, Math.abs(z) / (w / 2 + 1e-4)));
      // base: pink-yellow; middle: blue-grey with pink culmen; edges yellow; nail red-orange
      let r = 0.62, g2 = 0.68, b = 0.76;
      const base = smoothstep(0.22, 0.02, s);
      r = r * (1 - base) + 0.93 * base; g2 = g2 * (1 - base) + 0.70 * base; b = b * (1 - base) + 0.52 * base;
      r = r * (1 - top) + 0.86 * top; g2 = g2 * (1 - top) + 0.48 * top; b = b * (1 - top) + 0.42 * top;
      r = r * (1 - edge) + 0.92 * edge; g2 = g2 * (1 - edge) + 0.76 * edge; b = b * (1 - edge) + 0.45 * edge;
      const nail = smoothstep(0.9, 0.97, s);
      r = r * (1 - nail) + 0.84 * nail; g2 = g2 * (1 - nail) + 0.32 * nail; b = b * (1 - nail) + 0.16 * nail;
      cc[i * 3] = r; cc[i * 3 + 1] = g2; cc[i * 3 + 2] = b;
    }
    ug.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  }
  const upper = new THREE.Mesh(ug, billMat);
  upper.castShadow = true;
  bill.add(upper);

  // pouch (rebuilt every frame for a little wobble)
  const PS = 40, PR = 18;
  const S0 = -0.32, S1 = 0.92;
  const pouchRings = () => {
    const rings2 = [];
    for (let j = 0; j <= PS; j++) {
      const s = S0 + (S1 - S0) * (j / PS);
      rings2.push(new Array(PR + 1).fill(0).map(() => new THREE.Vector3()));
    }
    return rings2;
  };
  const pr = pouchRings();
  const pouchGeo = loftGeometry(pr.map((r) => r.map(() => V(Math.random(), Math.random(), Math.random()))), { closed: false, orient: false });
  const pouch = new THREE.Mesh(pouchGeo, pouchMat);
  pouch.castShadow = true;
  bill.add(pouch);
  const writePouch = (wobble) => {
    const pos = pouchGeo.attributes.position;
    let k = 0;
    for (let j = 0; j <= PS; j++) {
      const s = S0 + (S1 - S0) * (j / PS);
      const ss = clamp(s, 0, 1);
      const half = s >= 0 ? billWidth(ss) / 2 - 0.003 : 0.026 + (s / S0) * 0.008;
      const yA = s >= 0 ? billCenterY(ss) - 0.002 : -0.003 + (s / S0) * -0.05;
      const u = (s - S0) / (S1 - S0);
      let D = 0.085 * Math.pow(Math.sin(Math.PI * u), 0.8) * (1 + wobble * Math.sin(Math.PI * u));
      if (s < -0.15) D *= 0.75 + 0.25 * smoothstep(S0, -0.15, s);
      for (let i = 0; i <= PR; i++) {
        const th = (i / PR) * Math.PI;
        const sn = Math.sin(th);
        const z = -half * Math.cos(th) * (1 + 0.35 * sn);
        const y = yA - D * Math.pow(sn, 0.85);
        pos.setXYZ(k++, s * BILL_L, y, z);
      }
    }
    pos.needsUpdate = true;
    pouchGeo.computeVertexNormals();
  };
  writePouch(0);
  { // make the outside of the pouch front-facing (shadow lookups use the vertex normal)
    const k = Math.floor(PS / 2) * (PR + 1) + Math.floor(PR / 2);
    if (pouchGeo.attributes.normal.getY(k) > 0) {
      const ix = pouchGeo.index.array;
      for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
      pouchGeo.index.needsUpdate = true;
      writePouch(0);
    }
  }
  // lower mandible rami
  const rami = [];
  for (const sgn of [-1, 1]) {
    const pts = [];
    for (let j = 0; j <= 20; j++) {
      const s = (j / 20) * 0.97;
      pts.push(V(s * BILL_L, billCenterY(s) - 0.0035, sgn * (billWidth(s) / 2 - 0.0035)));
    }
    rami.push(loftGeometry(tubeRings(pts, { segments: 40, radial: 8, radius: (t) => 0.0055 - t * 0.0015 }), { closed: true, capStart: true, capEnd: true }));
  }
  const ramiMesh = new THREE.Mesh(mergeGeometries(rami.map(nonIdx)), ramiMat);
  ramiMesh.castShadow = true;
  bill.add(ramiMesh);

  return { head, writePouch };
}

// ---------------------------------------------------------------- feathers that hug the body
// A feather strip along a centreline, cupped along the given surface normals.
function featherStrip(pts, nrms, width, { tipRound = 0.4, cup = 0.14, rootNarrow = 0.4 } = {}) {
  const n = pts.length, cols = 5;
  const pos = [], idx = [];
  const T = new THREE.Vector3(), B = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    T.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    const N = nrms[i];
    B.crossVectors(T, N).normalize();
    let w = width * Math.min(1, rootNarrow + t * 2.4);
    if (t > 1 - tipRound) { const k = (t - (1 - tipRound)) / tipRound; w *= Math.sqrt(Math.max(0.0, 1 - k * k)); }
    w = Math.max(w, 0.002);
    for (let c = 0; c < cols; c++) {
      const u = c / (cols - 1) - 0.5;
      const lift = cup * w * (1 - 4 * u * u) * 0.5;
      pos.push(pts[i].x + B.x * u * w + N.x * lift, pts[i].y + B.y * u * w + N.y * lift, pts[i].z + B.z * u * w + N.z * lift);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let c = 0; c < cols - 1; c++) {
    const a = i * cols + c, b = a + 1, cc = a + cols, d = cc + 1;
    idx.push(a, b, cc, b, d, cc);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Lay a feather on the bird: root (x,y) in side view, direction angle `ang` (0 = straight back,
// positive = downwards), length, lifted `off` above the surface. Beyond the body the strip carries on
// with its last height above the surface and curls slightly inwards.
function layFeather(list, s, rx, ry, ang, len, width, off, opts = {}) {
  const N = 12;
  const pts = [], nrms = [];
  let last = null;
  const curl = opts.curl ?? 0;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = ang + curl * t * t;
    const x = rx - Math.cos(a) * len * t, y = ry - Math.sin(a) * len * t;
    const hit = onSurface(x, y, s, off + t * (opts.lift ?? 0.004));
    if (hit) { pts.push(hit.p); nrms.push(hit.n); last = hit; }
    else if (last) {
      const z = last.p.z - s * 0.01 * t;
      pts.push(V(x, y, z)); nrms.push(last.n.clone());
    } else return;
  }
  if (pts.length > 3) list.push(featherStrip(pts, nrms, width, opts));
}

function buildWingFeathers(s) {
  const F = WINGS[s > 0 ? 1 : 0];
  const whites = [], blacks = [];
  const rng = mulberry32(s > 0 ? 3 : 4);
  const fore = (t) => F.E.clone().lerp(F.W, t);
  // primaries: from the folded hand back along the flank, under the secondaries
  for (let i = 0; i < 10; i++) {
    const r = fore(1 - i * 0.045).add(V(-0.01, -0.012));
    layFeather(blacks, s, r.x, r.y, -0.24 + i * 0.016 + rng() * 0.012, 0.5 + i * 0.008 + rng() * 0.015, 0.052, 0.003 + i * 0.0004, { tipRound: 0.5, rootNarrow: 0.5, curl: 0.1 });
  }
  // secondaries along the forearm (inner ones on top)
  for (let i = 0; i < 13; i++) {
    const t = 0.03 + (i / 12) * 0.9;
    const r = fore(t).add(V(-0.012, -0.02));
    layFeather(blacks, s, r.x, r.y, -0.03 - 0.17 * t + rng() * 0.02, 0.25 + 0.03 * Math.sin(Math.PI * t) + rng() * 0.015, 0.06, 0.0075 + (12 - i) * 0.0005, { tipRound: 0.45 });
  }
  // greater coverts (white) covering the bases of the flight feathers: scalloped edge
  for (let i = 0; i < 15; i++) {
    const t = -0.04 + (i / 14) * 1.0;
    const r = fore(t).add(V(0.004, 0.004));
    layFeather(whites, s, r.x, r.y, 0.04 - 0.16 * t + rng() * 0.05, 0.12 + 0.02 * Math.sin(Math.PI * t) + rng() * 0.012, 0.06, 0.0145 + (14 - i) * 0.0003, { tipRound: 0.5, cup: 0.26, lift: 0.008 });
  }
  // median coverts
  for (let i = 0; i < 15; i++) {
    const t = 0.0 + (i / 14) * 0.95;
    const r = fore(t).add(V(0.02, 0.03));
    layFeather(whites, s, r.x, r.y, 0.12 - 0.12 * t + rng() * 0.06, 0.09 + rng() * 0.012, 0.05, 0.0195 + (14 - i) * 0.0002, { tipRound: 0.55, cup: 0.26, lift: 0.007 });
  }
  const g = new THREE.Group();
  const whiteMesh = new THREE.Mesh(mergeGeometries(whites), whiteCards);
  const blackMesh = new THREE.Mesh(mergeGeometries(blacks), blackCards);
  for (const m of [whiteMesh, blackMesh]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
  return g;
}

function buildTail() {
  const list = [];
  const rng = mulberry32(9);
  // short rounded fan of rectrices
  for (let i = 0; i < 16; i++) {
    const a = (i / 15 - 0.5);
    const fg = featherGeometry(0.1 + (0.5 - Math.abs(a)) * 0.04, 0.055, { bend: 0.08, cup: 0.18, segs: 8, tipRound: 0.5 });
    placeFeather(list, fg, V(-0.52, 0.99 - Math.abs(a) * 0.03, a * 0.12), V(-1, -0.42 + rng() * 0.05, a * 0.7), V(0, 1, a * 2.2));
  }
  // upper and under tail coverts
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5);
    let fg = featherGeometry(0.1, 0.06, { bend: 0.02, cup: 0.25, segs: 6, tipRound: 0.5 });
    placeFeather(list, fg, V(-0.5, 1.0 - Math.abs(a) * 0.03, a * 0.11), V(-1, -0.45, a * 0.6), V(0, 1, a * 2.2));
    fg = featherGeometry(0.1, 0.055, { bend: 0.0, cup: 0.2, segs: 6, tipRound: 0.45 });
    placeFeather(list, fg, V(-0.5, 0.955, a * 0.1), V(-1, -0.05, a * 0.6), V(0, -1, 0));
  }
  const m = new THREE.Mesh(mergeGeometries(list.map(nonIdx)), whiteCards);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- legs (bird joints: the heel bends back)
const TIB = 0.36, TARS = 0.31;
const LEG_ROOT = (s) => V(-0.12, 0.9, s * 0.1);

function boneLoft(len, radius, { radial = 16, segs = 18, y0 = 0, y1 = 1, flat = [1, 1], ragged = 0, seed = 1 } = {}) {
  const rings = [];
  const rng = mulberry32(seed);
  const jag = new Array(radial).fill(0).map(() => rng());
  for (let j = 0; j <= segs; j++) {
    const t = y0 + (y1 - y0) * (j / segs);
    const r = radius(t);
    const ring = [];
    for (let i = 0; i < radial; i++) {
      const a = (i / radial) * Math.PI * 2;
      let y = t * len;
      if (j === segs && ragged) y += (jag[i] - 0.5) * ragged + Math.sin(a * 3) * ragged * 0.3;
      ring.push(V(Math.cos(a) * r * flat[0], y, Math.sin(a) * r * flat[1]));
    }
    rings.push(ring);
  }
  return loftGeometry(rings, { closed: true, capStart: true, capEnd: true });
}

function legPieces() {
  // tibiotarsus: feathered "drumstick" for the upper part, bare scaly skin below
  const drum = boneLoft(TIB, (t) => {
    const k = clamp((t + 0.12) / 0.54, 0, 1);
    return 0.064 * (1 - k) + 0.024 * k + Math.sin(k * Math.PI) * 0.008;
  }, { y0: -0.12, y1: 0.42, radial: 18, segs: 20, ragged: 0.022, seed: 7 });
  const tibBare = boneLoft(TIB, (t) => 0.0165 + smoothstep(0.8, 1.0, t) * 0.004, { y0: 0.3, y1: 1.0, radial: 12, segs: 12, flat: [1.1, 0.95] });
  const heel = new THREE.SphereGeometry(0.0215, 14, 10);
  heel.scale(1.15, 1, 0.95);
  // tarsometatarsus: stout, laterally flattened
  const tars = boneLoft(TARS, (t) => 0.019 - t * 0.003 + smoothstep(0.85, 1.0, t) * 0.004, { y0: 0, y1: 1, radial: 12, segs: 12, flat: [1.2, 0.85] });
  // webbed foot (all four toes webbed): origin at the ankle, sole at y≈-0.04, toes forward (+x)
  const toes = [];
  const toeDirs = [[-0.5, 0.1], [-0.17, 0.13], [0.13, 0.135], [0.45, 0.115]];
  const tips = [];
  for (const [a, len] of toeDirs) {
    const tip = V(Math.cos(a) * len, -0.04, Math.sin(a) * len);
    tips.push(tip);
    const pts = [V(0, -0.026, 0), V(tip.x * 0.45, -0.034, tip.z * 0.45), V(tip.x * 0.8, -0.038, tip.z * 0.8), tip];
    toes.push(loftGeometry(tubeRings(pts, { segments: 14, radial: 8, radius: (t) => 0.0145 - t * 0.0075, shape: () => [0.7, 1.2] }), { closed: true, capStart: true, capEnd: true }));
    const claw = new THREE.ConeGeometry(0.0038, 0.015, 6);
    claw.rotateZ(-Math.PI / 2);
    claw.rotateY(-a);
    claw.translate(tip.x * 1.07, tip.y - 0.001, tip.z * 1.07);
    toes.push(claw);
  }
  const pad = new THREE.SphereGeometry(0.024, 14, 10);
  pad.scale(1.3, 0.65, 1.05);
  pad.translate(-0.004, -0.03, 0);
  toes.push(pad);
  // webbing between the toes, scalloped, slightly sagging
  const wpos = [], widx = [];
  wpos.push(0, -0.036, 0);
  for (let k = 0; k < tips.length - 1; k++) {
    const a = tips[k], b = tips[k + 1];
    const base = wpos.length / 3;
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = a.clone().lerp(b, t).multiplyScalar(0.96 - Math.sin(t * Math.PI) * 0.1);
      wpos.push(p.x, -0.0375 - Math.sin(t * Math.PI) * 0.0025, p.z);
    }
    for (let i = 0; i < n; i++) widx.push(0, base + i, base + i + 1);
  }
  const web = new THREE.BufferGeometry();
  web.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3));
  web.setIndex(widx);
  web.computeVertexNormals();
  const footSolid = mergeGeometries(toes.map(nonIdx));
  return { drum, tibBare, heel, tars, footSolid, web };
}

// orient a bone (+y along it) from a to b, keeping its local z close to the world z (lateral)
const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3(), _M = new THREE.Matrix4();
function orientBone(obj, a, b) {
  _Y.subVectors(b, a).normalize();
  _Z.set(0, 0, 1);
  _X.crossVectors(_Y, _Z).normalize();
  _Z.crossVectors(_X, _Y).normalize();
  _M.makeBasis(_X, _Y, _Z);
  obj.quaternion.setFromRotationMatrix(_M);
  obj.position.copy(a);
}

// ---------------------------------------------------------------- the whole bird
export function makePelican(bikeApi) {
  const root = new THREE.Group();
  root.position.copy(OFFSET);
  const bodyGroup = new THREE.Group(); // bobs with pedalling
  root.add(bodyGroup);
  bodyGroup.add(buildBody());
  const tail = buildTail();
  bodyGroup.add(tail);
  bodyGroup.add(buildWingFeathers(-1), buildWingFeathers(1));

  const headPivot = new THREE.Group();
  headPivot.position.copy(HEAD_PIVOT);
  bodyGroup.add(headPivot);
  const { head, writePouch } = buildHead();
  headPivot.add(head);

  const P = legPieces();
  const drumMat = featherWhite('peldrum');
  const legs = [-1, 1].map((s) => {
    const tib = new THREE.Group();
    const drum = new THREE.Mesh(P.drum, drumMat);
    const bare = new THREE.Mesh(P.tibBare, legMat);
    tib.add(drum, bare);
    const heel = new THREE.Mesh(P.heel, legMat);
    const tars = new THREE.Mesh(P.tars, legMat);
    const foot = new THREE.Group();
    const fs = new THREE.Mesh(P.footSolid, legMat);
    const fw = new THREE.Mesh(P.web, webMat);
    foot.add(fs, fw);
    if (s < 0) foot.scale.z = -1;
    [drum, bare, heel, tars, fs, fw].forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
    root.add(tib, heel, tars, foot);
    return { s, tib, heel, tars, foot };
  });

  const tmp = new THREE.Vector3();
  function solveLeg(leg, hip, ankle) {
    const d = tmp.subVectors(ankle, hip);
    const L = clamp(d.length(), Math.abs(TIB - TARS) + 1e-3, TIB + TARS - 1e-3);
    const u = d.clone().normalize();
    const bend = V(-1, 0, leg.s * 0.18).normalize();       // the heel points backwards (and a little out)
    const v = bend.addScaledVector(u, -bend.dot(u)).normalize();
    const cosA = clamp((TIB * TIB + L * L - TARS * TARS) / (2 * TIB * L), -1, 1);
    const A = Math.acos(cosA);
    const heelP = hip.clone().addScaledVector(u, Math.cos(A) * TIB).addScaledVector(v, Math.sin(A) * TIB);
    const ank = hip.clone().addScaledVector(u, L);
    orientBone(leg.tib, hip, heelP);
    leg.heel.position.copy(heelP);
    orientBone(leg.tars, heelP, ank);
    return ank;
  }

  let headYaw = 0;
  return {
    group: root,
    update(t, crankAngle) {
      // body bob and sway from pedalling (small: the wrists rest on the grips)
      const bob = Math.sin(crankAngle * 2) * 0.004;
      bodyGroup.position.y = bob;
      bodyGroup.rotation.x = Math.sin(crankAngle) * 0.005;
      bodyGroup.rotation.z = Math.sin(crankAngle * 2 + 0.6) * 0.004;
      // head: steady gaze with a look towards the camera mid-shot
      const look = smoothstep(3.6, 4.6, t) * (1 - smoothstep(7.4, 8.6, t));
      headYaw = -0.55 * look + Math.sin(t * 0.7) * 0.04;
      headPivot.rotation.set(Math.sin(t * 1.1) * 0.02 - look * 0.12, headYaw, -bob * 1.5 + Math.sin(t * 0.9) * 0.015 + look * 0.08);
      headPivot.position.y = HEAD_PIVOT.y - bob * 0.6; // stabilise the head a little
      writePouch(Math.sin(crankAngle * 2 - 0.9) * 0.05 + Math.sin(t * 6.3) * 0.015);
      // tail flutter
      tail.rotation.z = Math.sin(t * 9.0) * 0.01 + Math.sin(t * 13.7) * 0.005;
      // legs on the pedals
      const [pl, pr] = bikeApi.pedalPositions(crankAngle);
      for (const leg of legs) {
        const pedal = toLocal(leg.s < 0 ? pl : pr);
        const pedalAng = leg.s < 0 ? Math.sin(crankAngle + Math.PI) * 0.12 : Math.sin(crankAngle) * 0.12;
        const hip = LEG_ROOT(leg.s);
        hip.y += bob;
        const ankleTarget = V(pedal.x - 0.012, pedal.y + 0.011 + 0.042, leg.s * 0.125);
        const ank = solveLeg(leg, hip, ankleTarget);
        leg.foot.position.copy(ank);
        leg.foot.rotation.set(0, 0, pedalAng - 0.04);
      }
    },
  };
}
