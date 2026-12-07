// Procedural boats: sailing yachts and a small fishing boat.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loftGeometry, cylinderGeomBetween, ensureNormalDir } from './geom.js';
import { patchMaterial } from './shaders.js';
import { smoothstep, lerp } from './noise.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Hull: x from stern (0) to bow (L), y up (0 = waterline), z beam.
function hullGeometry(L, B, free, { depth = 0.5, bowRise = 0.3, transom = 0.8, vee = 1.0 } = {}) {
  const NS = 44, NH = 16;
  const rings = [];
  const sheerPts = [];
  for (let j = 0; j <= NS; j++) {
    const s = j / NS;
    let hb;
    if (s < 0.42) hb = lerp(transom, 1, Math.sin((s / 0.42) * Math.PI / 2));
    else hb = Math.sqrt(Math.max(0, 1 - Math.pow((s - 0.42) / 0.58, 2)));
    hb = Math.max(hb * B * 0.5, 0.004);
    const ySheer = free * (1 + bowRise * s * s);
    let yKeel = lerp(-depth * 0.55, -depth, smoothstep(0, 0.4, s));
    yKeel = lerp(yKeel, ySheer * 0.85, smoothstep(0.62, 1.0, s));
    const ring = [];
    for (let i = 0; i <= NH * 2; i++) {
      const u = Math.abs(i - NH) / NH; // 0 keel .. 1 sheer
      const side = i < NH ? -1 : 1;
      const th = u * Math.PI / 2;
      const a = lerp(0.75, 1.4 * vee, smoothstep(0.5, 1, s));
      const z = side * hb * Math.pow(Math.sin(th), a);
      const y = yKeel + (ySheer - yKeel) * (1 - Math.cos(th));
      ring.push(V(s * L, y, z));
    }
    rings.push(ring);
    sheerPts.push({ x: s * L, y: ySheer, hb });
  }
  const hull = loftGeometry(rings, { closed: false, orient: false });
  ensureNormalDir(hull, Math.round(NS / 2) * (2 * NH + 1) + 2 * NH - 2, new THREE.Vector3(0, 0, 1));
  // transom
  const tr = rings[0];
  const tpos = [], tidx = [];
  const cy = (tr[0].y + tr[NH].y) / 2;
  tpos.push(0, cy, 0);
  tr.forEach((p) => tpos.push(p.x, p.y, p.z));
  for (let i = 1; i < tr.length; i++) tidx.push(0, i, i + 1);
  tidx.push(0, tr.length, 1);
  const transomG = new THREE.BufferGeometry();
  transomG.setAttribute('position', new THREE.Float32BufferAttribute(tpos, 3));
  transomG.setIndex(tidx);
  transomG.computeVertexNormals();
  // flip transom to face -x
  if (transomG.attributes.normal.getX(0) > 0) {
    const ix = transomG.index.array;
    for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    transomG.computeVertexNormals();
  }
  // deck (slight camber)
  const dpos = [], didx = [];
  const C = 5;
  sheerPts.forEach((sp, j) => {
    for (let i = 0; i < C; i++) {
      const k = i / (C - 1) * 2 - 1;
      dpos.push(sp.x, sp.y + (1 - k * k) * 0.05 * (sp.hb / (B / 2)), k * sp.hb * 0.985);
    }
  });
  for (let j = 0; j < sheerPts.length - 1; j++) for (let i = 0; i < C - 1; i++) {
    const a = j * C + i, b = a + 1, c = a + C, d = c + 1;
    didx.push(a, b, c, b, d, c);
  }
  const deck = new THREE.BufferGeometry();
  deck.setAttribute('position', new THREE.Float32BufferAttribute(dpos, 3));
  deck.setIndex(didx);
  deck.computeVertexNormals();
  if (deck.attributes.normal.getY(C + 2) < 0) {
    const ix = deck.index.array;
    for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    deck.computeVertexNormals();
  }
  return { hull: mergeGeometries([hull.toNonIndexed(), transomG.toNonIndexed()].map((g) => { g.deleteAttribute('uv'); return g; })), deck, sheerPts };
}

function hullMaterial(topside, stripe, bottom, sheerY) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.15 });
  return patchMaterial(m, {
    space: 'object',
    key: 'hull' + topside + stripe + bottom,
    vars: { cTop: { value: new THREE.Color(topside) }, cStripe: { value: new THREE.Color(stripe) }, cBottom: { value: new THREE.Color(bottom) }, sheerY: { value: sheerY } },
    color: `
      vec3 c = cTop;
      float boot = smoothstep(-0.005, 0.0, P.y) * (1.0 - smoothstep(0.07, 0.075, P.y));
      c = mix(c, cStripe, boot);
      c = mix(c, cBottom, 1.0 - smoothstep(-0.01, -0.005, P.y));
      float cove = smoothstep(sheerY - 0.16, sheerY - 0.155, P.y) * (1.0 - smoothstep(sheerY - 0.12, sheerY - 0.115, P.y));
      c = mix(c, cStripe, cove * step(0.4, abs(P.z)));
      float grime = smoothstep(0.25, 0.0, P.y) * 0.12 * (0.5 + 0.5 * snoise(P * vec3(3.0, 20.0, 3.0)));
      diffuseColor.rgb = c * (1.0 - grime);
    `,
    rough: `roughnessFactor = mix(roughnessFactor, 0.6, 1.0 - smoothstep(-0.01, 0.0, P.y));`,
  });
}

const steelMat = new THREE.MeshStandardMaterial({ color: 0xd8dde2, metalness: 1, roughness: 0.25 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.5 });
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0d1419, roughness: 0.05, metalness: 0.2, clearcoat: 1 });
const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe9e4d6, roughness: 0.9 });
const teakMat = new THREE.MeshStandardMaterial({ color: 0x9a7650, roughness: 0.75 });
const whiteMat = patchMaterial(new THREE.MeshPhysicalMaterial({ color: 0xebe9e3, roughness: 0.35, clearcoat: 0.4 }), {
  key: 'gelcoat', space: 'world',
  color: `diffuseColor.rgb *= 0.95 + 0.05 * snoise(P * 1.7); diffuseColor.rgb *= 1.0 - 0.08 * smoothstep(0.3, 0.9, snoise(P * vec3(0.6, 4.0, 0.6)));`,
});
// thin wires keep at least ~0.8 px of width on screen (sub-pixel lines otherwise break up into dots)
const rigMat = new THREE.MeshStandardMaterial({ color: 0xc9ced3, metalness: 1, roughness: 0.3 });
rigMat.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec4 mvq = modelViewMatrix * vec4(transformed, 1.0);
      float mpp = -mvq.z * 2.0 / (projectionMatrix[1][1] * 1080.0);
      transformed += normalize(objectNormal) * max(0.0, 0.4 * mpp - 0.004); }`);
};
rigMat.customProgramCacheKey = () => 'rigmat';
const teakDeckMat = patchMaterial(new THREE.MeshStandardMaterial({ color: 0xa48a6a, roughness: 0.82 }), {
  key: 'teakdeck', space: 'object',
  color: `
    float pz = P.z / 0.075;
    float plank = floor(pz);
    float fz = fract(pz);
    float hsh = fract(sin(plank * 91.7) * 4375.85);
    float bx = fract((P.x + hsh * 3.0) / 2.6);
    float caulk = max(1.0 - smoothstep(0.0, 0.07, min(fz, 1.0 - fz)), 1.0 - smoothstep(0.0, 0.006, min(bx, 1.0 - bx)));
    float aa = clamp(1.5 - fwidth(pz) * 3.0, 0.0, 1.0);
    caulk *= aa;
    vec3 wood = diffuseColor.rgb * (0.82 + 0.3 * hsh) * (0.9 + 0.12 * snoise(P * vec3(1.5, 30.0, 30.0)));
    wood = mix(wood, vec3(0.55, 0.53, 0.5) * 0.75, 0.25 * smoothstep(0.3, 0.9, snoise(P * 0.9)));
    diffuseColor.rgb = mix(wood, vec3(0.06, 0.055, 0.05), caulk * 0.85);`,
});
const nonSkidMat = patchMaterial(new THREE.MeshStandardMaterial({ color: 0xd2cfc7, roughness: 0.9 }), {
  key: 'nonskid', space: 'object', color: `diffuseColor.rgb *= 0.94 + 0.06 * snoise(P * 3.0);`, height: `snoise(P * 120.0)`, bump: 0.0004,
});
const canvasMat = (c) => patchMaterial(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide }), {
  key: 'canvas' + c, space: 'object', color: `diffuseColor.rgb *= 0.9 + 0.12 * snoise(P * 6.0);`, height: `snoise(P * vec3(40.0, 3.0, 40.0))`, bump: 0.002,
});
const fenderMat = new THREE.MeshPhysicalMaterial({ color: 0xf2f2f2, roughness: 0.4, clearcoat: 0.5 });

function lineBetween(a, b, r = 0.005) { return cylinderGeomBetween(a, b, r, r, 5, true); }

export function makeSailboat(rng, { L = 9, sail = 0x1f3f6b, stripe = 0x16335a, bottom = 0x6b1d1d, topside = 0xeeeee8 } = {}) {
  const g = new THREE.Group();
  const B = L * 0.34, free = L * 0.11;
  const { hull, deck, sheerPts } = hullGeometry(L, B, free, { depth: 0.55, bowRise: 0.25, transom: 0.82 });
  const hullMesh = new THREE.Mesh(hull, hullMaterial(topside, stripe, bottom, free));
  hullMesh.castShadow = hullMesh.receiveShadow = true;
  g.add(hullMesh);
  const deckMesh = new THREE.Mesh(deck, teakDeckMat);
  deckMesh.receiveShadow = true; deckMesh.castShadow = true;
  g.add(deckMesh);
  // cabin
  const cabL = L * 0.36, cabW = B * 0.58, cabH = 0.42;
  const cab = new THREE.Mesh(new RoundedBoxGeometry(cabL, cabH, cabW, 3, 0.08), whiteMat);
  cab.position.set(L * 0.45, free + 0.05 + cabH / 2 - 0.05, 0);
  cab.castShadow = cab.receiveShadow = true;
  g.add(cab);
  for (const sd of [-1, 1]) {
    const win = new THREE.Mesh(new RoundedBoxGeometry(cabL * 0.6, 0.11, 0.02, 2, 0.01), glassMat);
    win.position.set(L * 0.46, free + 0.05 + cabH * 0.62, sd * cabW / 2);
    g.add(win);
  }
  // cabin top: non-skid, hatch, teak handrails
  const ctop = new THREE.Mesh(new RoundedBoxGeometry(cabL * 0.92, 0.02, cabW * 0.86, 2, 0.008), nonSkidMat);
  ctop.position.set(L * 0.45, free + cabH + 0.005, 0);
  ctop.receiveShadow = true;
  g.add(ctop);
  const hatch = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.07, 0.55, 2, 0.02), glassMat);
  hatch.position.set(L * 0.52, free + cabH + 0.04, 0);
  g.add(hatch);
  for (const sd of [-1, 1]) {
    const hr = new THREE.Mesh(new RoundedBoxGeometry(cabL * 0.7, 0.04, 0.035, 2, 0.012), teakMat);
    hr.position.set(L * 0.45, free + cabH + 0.045, sd * cabW * 0.36);
    hr.castShadow = true;
    g.add(hr);
  }
  // cockpit: side coamings with teak caps, winches, sprayhood, steering wheel on a pedestal
  for (const sd of [-1, 1]) {
    const cm = new THREE.Mesh(new RoundedBoxGeometry(L * 0.3, 0.22, 0.06, 2, 0.02), whiteMat);
    cm.position.set(L * 0.15, free + 0.12, sd * B * 0.34);
    cm.castShadow = cm.receiveShadow = true;
    g.add(cm);
    const cap = new THREE.Mesh(new RoundedBoxGeometry(L * 0.3, 0.03, 0.12, 2, 0.01), teakMat);
    cap.position.set(L * 0.15, free + 0.24, sd * B * 0.34);
    cap.castShadow = cap.receiveShadow = true;
    g.add(cap);
    for (const wx of [L * 0.26, L * 0.08]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.11, 16), steelMat);
      w.position.set(wx, free + 0.3, sd * B * 0.34);
      w.castShadow = true;
      g.add(w);
      const wt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), darkMat);
      wt.position.set(wx, free + 0.365, sd * B * 0.34);
      g.add(wt);
    }
  }
  const hoodG = new THREE.CylinderGeometry(0.5, 0.5, cabW * 0.95, 20, 1, false, Math.PI / 2, Math.PI);
  hoodG.rotateX(Math.PI / 2);   // axis across the boat, dome upwards
  hoodG.scale(0.8, 1.0, 1.0);
  const hood = new THREE.Mesh(hoodG, canvasMat(sail));
  hood.position.set(L * 0.27, free + cabH * 0.45, 0);
  hood.castShadow = true;
  g.add(hood);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.7, 12), steelMat);
  ped.position.set(L * 0.07, free + 0.35, 0);
  g.add(ped);
  const wheel = new THREE.Group();
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.014, 8, 40), steelMat));
  for (let k = 0; k < 6; k++) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.84, 6), steelMat);
    sp.rotation.z = (k / 6) * Math.PI;
    wheel.add(sp);
  }
  wheel.rotation.y = Math.PI / 2;
  wheel.position.set(L * 0.05, free + 0.72, 0);
  wheel.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.add(wheel);
  // mast and boom
  const mastX = L * 0.58, mastH = L * 1.35;
  const deckY = free + 0.05 + cabH;
  const parts = [];
  parts.push(cylinderGeomBetween(V(mastX, deckY - 0.05, 0), V(mastX, deckY + mastH, 0), 0.065, 0.045, 10));
  parts.push(cylinderGeomBetween(V(mastX, deckY + 1.0, 0), V(L * 0.1, deckY + 0.95, 0), 0.045, 0.04, 8));
  parts.push(cylinderGeomBetween(V(mastX, deckY + mastH * 0.55, -0.4), V(mastX, deckY + mastH * 0.55, 0.4), 0.02, 0.02, 6)); // spreader
  const mast = new THREE.Mesh(mergeGeometries(parts), steelMat);
  mast.castShadow = true;
  g.add(mast);
  // furled mainsail cover on boom
  const cover = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, L * 0.38, 4, 10), new THREE.MeshStandardMaterial({ color: sail, roughness: 0.85 }));
  cover.rotation.z = Math.PI / 2;
  cover.position.set(L * 0.34, deckY + 1.12, 0);
  cover.castShadow = true;
  g.add(cover);
  // rigging
  const top = V(mastX, deckY + mastH, 0);
  const rig = [
    lineBetween(top, V(L * 0.99, sheerPts[sheerPts.length - 1].y + 0.05, 0)),
    lineBetween(top, V(0.05, free + 0.05, 0)),
    lineBetween(top, V(mastX - 0.3, free + 0.02, B * 0.45)),
    lineBetween(top, V(mastX - 0.3, free + 0.02, -B * 0.45)),
    lineBetween(V(mastX, deckY + mastH * 0.55, 0.4), V(mastX - 0.1, free + 0.02, B * 0.46)),
    lineBetween(V(mastX, deckY + mastH * 0.55, -0.4), V(mastX - 0.1, free + 0.02, -B * 0.46)),
  ];
  // lifelines and stanchions
  const n = 6;
  for (const sd of [-1, 1]) {
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const s = 0.05 + (i / n) * 0.75;
      const k = Math.min(sheerPts.length - 1, Math.round(s * (sheerPts.length - 1)));
      const sp = sheerPts[k];
      const base = V(sp.x, sp.y + 0.03, sd * sp.hb * 0.92);
      const topP = base.clone().add(V(0, 0.62, 0));
      rig.push(lineBetween(base, topP, 0.012));
      if (prev) { rig.push(lineBetween(prev, topP, 0.004)); rig.push(lineBetween(prev.clone().add(V(0, -0.3, 0)), topP.clone().add(V(0, -0.3, 0)), 0.004)); }
      prev = topP;
    }
  }
  // pushpit/pulpit rails
  rig.push(lineBetween(V(0.1, free + 0.65, -B * 0.38), V(0.1, free + 0.65, B * 0.38), 0.012));
  const rigMesh = new THREE.Mesh(mergeGeometries(rig), rigMat);
  g.add(rigMesh);
  // fenders
  for (const sd of [-1, 1]) for (const fx of [0.25, 0.5]) {
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.35, 4, 10), fenderMat);
    const k = Math.round(fx * (sheerPts.length - 1));
    f.position.set(sheerPts[k].x, free * 0.35, sd * (sheerPts[k].hb + 0.09));
    f.castShadow = true;
    g.add(f);
  }
  // outboard swim ladder / transom detail
  const lad = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.35), steelMat);
  lad.position.set(-0.02, free * 0.4, 0);
  g.add(lad);
  g.userData = { L, B, free, type: 'sail' };
  return g;
}

export function makeFishingBoat(rng, { L = 7.5, hullColor = 0x2b5f8a, stripe = 0xf1f1ee, bottom = 0x7a2020 } = {}) {
  const g = new THREE.Group();
  const B = L * 0.38, free = L * 0.13;
  const { hull, deck } = hullGeometry(L, B, free, { depth: 0.6, bowRise: 0.35, transom: 0.9, vee: 0.8 });
  const hullMesh = new THREE.Mesh(hull, hullMaterial(hullColor, stripe, bottom, free));
  hullMesh.castShadow = hullMesh.receiveShadow = true;
  g.add(hullMesh);
  const deckMesh = new THREE.Mesh(deck, teakMat);
  deckMesh.receiveShadow = true;
  g.add(deckMesh);
  // bulwark rail
  const rail = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 40), new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.7 }));
  rail.scale.set(L * 0.46, B * 0.47, 1);
  rail.rotation.x = Math.PI / 2;
  rail.position.set(L * 0.5, free * 1.12 + 0.1, 0);
  g.add(rail);
  // wheelhouse
  const wh = new THREE.Mesh(new RoundedBoxGeometry(L * 0.24, 1.2, B * 0.62, 3, 0.05), whiteMat);
  wh.position.set(L * 0.55, free + 0.62, 0);
  wh.castShadow = wh.receiveShadow = true;
  g.add(wh);
  const roof = new THREE.Mesh(new RoundedBoxGeometry(L * 0.28, 0.08, B * 0.7, 2, 0.03), new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.4 }));
  roof.position.set(L * 0.55, free + 1.25, 0);
  roof.castShadow = true;
  g.add(roof);
  for (const sd of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(L * 0.17, 0.35, 0.02), glassMat);
    win.position.set(L * 0.56, free + 0.9, sd * B * 0.31);
    g.add(win);
  }
  const fwin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.35, B * 0.5), glassMat);
  fwin.position.set(L * 0.67, free + 0.9, 0);
  g.add(fwin);
  // mast with lamp and boom/net frame
  const parts = [
    cylinderGeomBetween(V(L * 0.55, free + 1.25, 0), V(L * 0.55, free + 4.2, 0), 0.04, 0.03, 8),
    cylinderGeomBetween(V(L * 0.55, free + 3.4, 0), V(L * 0.15, free + 1.0, 0), 0.03, 0.03, 8),
    cylinderGeomBetween(V(L * 0.55, free + 4.2, 0), V(L * 0.98, free * 1.3, 0), 0.006, 0.006, 4),
    cylinderGeomBetween(V(L * 0.55, free + 4.2, 0), V(0.1, free + 0.1, 0), 0.006, 0.006, 4),
  ];
  const mast = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ color: 0xcfd2d4, metalness: 0.6, roughness: 0.4 }));
  mast.castShadow = true;
  g.add(mast);
  // nets heap and crates on deck
  const net = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 10), new THREE.MeshStandardMaterial({ color: 0x2f6b55, roughness: 0.95 }));
  net.scale.set(1.2, 0.45, 0.9);
  net.position.set(L * 0.2, free + 0.15, 0.2);
  net.castShadow = true;
  g.add(net);
  for (let i = 0; i < 3; i++) {
    const cr = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.4), new THREE.MeshStandardMaterial({ color: [0x3e74b5, 0xe2b33c, 0xd8d8d8][i], roughness: 0.6 }));
    cr.position.set(L * 0.3 + i * 0.1, free + 0.15 + i * 0.3, -0.5);
    cr.rotation.y = i * 0.3;
    cr.castShadow = true;
    g.add(cr);
  }
  // tyres as fenders
  for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.08, 8, 16), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 }));
    t.position.set(L * (0.2 + i * 0.18), free * 0.5, sd * (B * 0.5 + 0.04));
    t.rotation.y = Math.PI / 2 * 0; t.rotation.x = 0;
    t.castShadow = true;
    g.add(t);
  }
  g.userData = { L, B, free, type: 'fish' };
  return g;
}

// Sailboat under sail (for the distance).
export function makeSailingYacht(L = 10) {
  const g = makeSailboat(null, { L });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xf5f3ee, roughness: 0.7, side: THREE.DoubleSide });
  const { free } = g.userData;
  const mastX = L * 0.58, deckY = free + 0.47, mastH = L * 1.35;
  const main = new THREE.BufferGeometry();
  main.setAttribute('position', new THREE.Float32BufferAttribute([mastX, deckY + 1.05, 0, mastX, deckY + mastH * 0.97, 0, L * 0.12, deckY + 1.0, 0.25], 3));
  main.computeVertexNormals();
  g.add(new THREE.Mesh(main, sailMat));
  const jib = new THREE.BufferGeometry();
  jib.setAttribute('position', new THREE.Float32BufferAttribute([L * 0.98, free + 0.2, 0, mastX + 0.05, deckY + mastH * 0.85, 0, mastX - 0.5, free + 0.4, 0.5], 3));
  jib.computeVertexNormals();
  g.add(new THREE.Mesh(jib, sailMat));
  return g;
}

// Generic mooring rope (catenary) as a tube geometry
export function ropeGeometry(a, b, sag = 0.4, r = 0.012) {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const p = a.clone().lerp(b, t);
    p.y -= sag * 4 * t * (1 - t);
    pts.push(p);
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 6, false);
}
export { ropeMat };
