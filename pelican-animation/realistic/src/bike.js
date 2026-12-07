// A classic city bicycle built from code. x forward, y up, z to the rider's right.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cylinderGeomBetween, loftGeometry, tubeRings } from './geom.js';
import { patchMaterial } from './shaders.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

export const R = 0.305; // wheel radius (24" city bike)
const SEAT_DIR = V(-0.292, 0.956).normalize();
const SADDLE_DROP = 0.11; // seat post pushed down so a bird's legs reach the pedals
export const BIKE = {
  R,
  rearAxle: V(-0.48, R),
  frontAxle: V(0.48, R),
  BB: V(-0.07, 0.26),
  crank: 0.14,
  pedalZ: 0.13,
  saddleTop: V(-0.26, 0.835).addScaledVector(SEAT_DIR, -SADDLE_DROP),
  grips: [V(0.19, 0.862, -0.27), V(0.19, 0.862, 0.27)],
  chainring: 0.081,
  cog: 0.0323,
};

const frameMat = new THREE.MeshPhysicalMaterial({ color: 0x9c1418, roughness: 0.32, metalness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.06 });
const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6e9ec, metalness: 1.0, roughness: 0.13 });
const alloyMat = new THREE.MeshStandardMaterial({ color: 0xc7ccd1, metalness: 1.0, roughness: 0.3 });
const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2a2c2f, metalness: 0.8, roughness: 0.4 });
const fenderMat = new THREE.MeshPhysicalMaterial({ color: 0xe9e0c8, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1, side: THREE.DoubleSide });
const leatherMat = patchMaterial(new THREE.MeshPhysicalMaterial({ color: 0x5a3219, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4 }), {
  key: 'leather', space: 'object',
  color: `diffuseColor.rgb *= 0.85 + 0.25 * (snoise(P * 40.0) * 0.5 + 0.5);`,
  height: `snoise(P * 300.0) * 0.5 + snoise(P * 90.0)`, bump: 0.0004,
});
const tireMat = patchMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), {
  key: 'tire', space: 'object',
  vars: { tubeR0: { value: R - 0.0155 } },
  color: `
    float rho = length(P.xy) - tubeR0;
    float side = smoothstep(0.006, 0.0085, rho);
    vec3 tan = vec3(0.50, 0.33, 0.19) * (0.9 + 0.1 * snoise(P * 50.0));
    vec3 blk = vec3(0.018);
    diffuseColor.rgb = mix(tan, blk, side);`,
  rough: `roughnessFactor = mix(0.65, 0.9, smoothstep(0.006, 0.0085, length(P.xy) - tubeR0));`,
  height: `smoothstep(0.006, 0.0085, length(P.xy) - tubeR0) * (sin(P.z * 700.0) * 0.5 + 0.5) + snoise(P * 400.0) * 0.1`, bump: 0.0012,
});
const rubberMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.8 });

function tubeG(a, b, r1, r2 = r1, seg = 16) { return cylinderGeomBetween(a, b, r1, r2, seg); }
function sphereG(p, r) { const g = new THREE.SphereGeometry(r, 16, 12); g.translate(p.x, p.y, p.z); return g; }
function nonIdx(g) { const x = g.index ? g.toNonIndexed() : g; if (x.attributes.uv) x.deleteAttribute('uv'); return x; }
function merge(list) { return mergeGeometries(list.map(nonIdx)); }

function makeWheel({ spokeCopies = 1 } = {}) {
  const wheel = new THREE.Group();
  // tire
  const tire = new THREE.Mesh(new THREE.TorusGeometry(R - 0.0155, 0.0155, 20, 120), tireMat);
  tire.castShadow = true; tire.receiveShadow = true;
  wheel.add(tire);
  // rim (box section lathe, axis -> z)
  const r0 = R - 0.0335;
  const prof = [[r0 - 0.012, -0.0075], [r0, -0.0105], [r0 + 0.003, -0.0095], [r0 + 0.003, 0.0095], [r0, 0.0105], [r0 - 0.012, 0.0075], [r0 - 0.014, 0.0]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  prof.push(prof[0].clone());
  const rimG = new THREE.LatheGeometry(prof, 96);
  rimG.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimG, alloyMat);
  rim.castShadow = true;
  wheel.add(rim);
  // hub
  const hubProf = [[0.0, -0.05], [0.012, -0.05], [0.014, -0.036], [0.028, -0.032], [0.028, -0.026], [0.016, -0.022], [0.016, 0.022], [0.028, 0.026], [0.028, 0.032], [0.014, 0.036], [0.012, 0.05], [0.0, 0.05]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const hubG = new THREE.LatheGeometry(hubProf, 24);
  hubG.rotateX(Math.PI / 2);
  wheel.add(new THREE.Mesh(hubG, chromeMat));
  // spokes, 32 spokes 3-cross
  const spokes = [];
  for (let k = 0; k < 32; k++) {
    const ar = (k / 32) * Math.PI * 2;
    const side = k % 2 === 0 ? 1 : -1;
    const j = Math.floor(k / 2);
    const ah = ar + (j % 2 === 0 ? -1 : 1) * THREE.MathUtils.degToRad(67.5);
    const a = V(Math.cos(ah) * 0.025, Math.sin(ah) * 0.025, side * 0.029);
    const b = V(Math.cos(ar) * (r0 - 0.012), Math.sin(ar) * (r0 - 0.012), side * 0.003);
    spokes.push(cylinderGeomBetween(a, b, 0.0011, 0.0011, 4, true));
    // nipple
    const n = cylinderGeomBetween(b.clone().multiplyScalar(0.985), b.clone().multiplyScalar(1.0), 0.0022, 0.0022, 5, true);
    spokes.push(n);
  }
  const spokeG = merge(spokes);
  const spokeGroup = new THREE.Group();
  for (let c = 0; c < spokeCopies; c++) {
    const mat = spokeCopies > 1
      ? new THREE.MeshStandardMaterial({ color: 0xd8dce0, metalness: 1, roughness: 0.25, transparent: true, opacity: 1 / spokeCopies * 1.6, depthWrite: false })
      : chromeMat;
    const m = new THREE.Mesh(spokeG, mat);
    m.castShadow = c === 0;
    spokeGroup.add(m);
  }
  wheel.add(spokeGroup);
  // valve
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.03, 6), darkMetal);
  valve.position.set(0, 0.28, 0);
  wheel.add(valve);
  wheel.userData.spokeGroup = spokeGroup;
  return wheel;
}

function gearShape(teeth, rRoot, rTip, holes = 0, holeR = 0) {
  const s = new THREE.Shape();
  const N = teeth * 4;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const ph = (i % 4);
    const r = ph === 1 || ph === 2 ? rTip : rRoot;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  for (let h = 0; h < holes; h++) {
    const a = (h / holes) * Math.PI * 2;
    const c = V(Math.cos(a) * rRoot * 0.6, Math.sin(a) * rRoot * 0.6);
    const p = new THREE.Path();
    p.absarc(c.x, c.y, holeR, 0, Math.PI * 2, true);
    s.holes.push(p);
  }
  return s;
}

export function makeBike({ spokeCopies = 1 } = {}) {
  const bike = new THREE.Group();
  const B = BIKE;
  const rear = B.rearAxle, front = B.frontAxle, bb = B.BB;
  const seatDir = SEAT_DIR;
  const stTop = bb.clone().addScaledVector(seatDir, 0.42);
  const seatClamp = bb.clone().addScaledVector(seatDir, 0.565); // saddle parts are modelled at full height
  const postTop = bb.clone().addScaledVector(seatDir, 0.565 - SADDLE_DROP);
  const saddleGroup = new THREE.Group();
  saddleGroup.position.copy(seatDir).multiplyScalar(-SADDLE_DROP);
  bike.add(saddleGroup);
  const headTop = V(0.33, 0.745), headBot = V(0.36, 0.625);

  // ---- frame
  const f = [];
  f.push(tubeG(bb, stTop, 0.0145));                                   // seat tube
  f.push(tubeG(stTop.clone().add(V(0.002, -0.005)), V(0.333, 0.725), 0.0135)); // top tube
  f.push(tubeG(bb, V(0.357, 0.64), 0.0165, 0.0155));                  // down tube
  f.push(tubeG(headBot.clone().add(V(0.004, -0.02)), headTop.clone().add(V(-0.003, 0.012)), 0.019)); // head tube
  for (const sd of [-1, 1]) {
    f.push(tubeG(bb.clone().setZ(sd * 0.03), rear.clone().setZ(sd * 0.066), 0.0095, 0.007));   // chainstays
    f.push(tubeG(stTop.clone().add(V(-0.004, -0.012)).setZ(sd * 0.02), rear.clone().setZ(sd * 0.066), 0.008, 0.0065)); // seatstays
    f.push(sphereG(rear.clone().setZ(sd * 0.066), 0.011));           // dropouts
  }
  f.push(sphereG(stTop, 0.02));
  f.push(sphereG(V(0.333, 0.725), 0.021));
  f.push(sphereG(V(0.357, 0.64), 0.022));
  f.push(new THREE.CylinderGeometry(0.024, 0.024, 0.075, 20).rotateX(Math.PI / 2).translate(bb.x, bb.y, 0)); // BB shell
  const frame = new THREE.Mesh(merge(f), frameMat);
  frame.castShadow = true; frame.receiveShadow = true;
  bike.add(frame);

  // ---- fork (red), steering group so it could rotate
  const steer = new THREE.Group();
  const forkParts = [];
  for (const sd of [-1, 1]) {
    const pts = [V(0.36, 0.615, sd * 0.032), V(0.385, 0.52, sd * 0.045), V(0.42, 0.41, sd * 0.05), V(0.48, R, sd * 0.052)];
    const rings = tubeRings(pts, { segments: 16, radial: 10, radius: (t) => 0.012 - t * 0.004 });
    forkParts.push(loftGeometry(rings, { closed: true, capEnd: true }));
  }
  forkParts.push(new THREE.CylinderGeometry(0.02, 0.022, 0.03, 16).translate(0.36, 0.612, 0)); // crown
  forkParts.push(new THREE.BoxGeometry(0.03, 0.02, 0.1).translate(0.36, 0.605, 0));
  const fork = new THREE.Mesh(merge(forkParts), frameMat);
  fork.castShadow = true;
  steer.add(fork);
  // steerer, stem, bars (chrome)
  const bars = [];
  bars.push(tubeG(V(0.328, 0.75), V(0.32, 0.815), 0.012));
  bars.push(tubeG(V(0.32, 0.81), V(0.37, 0.832), 0.011));
  const barPts = (sd) => [V(0.37, 0.832, 0), V(0.365, 0.835, sd * 0.09), V(0.33, 0.843, sd * 0.18), V(0.26, 0.853, sd * 0.25), V(0.19, 0.862, sd * 0.27), V(0.11, 0.862, sd * 0.275)];
  for (const sd of [-1, 1]) {
    bars.push(loftGeometry(tubeRings(barPts(sd), { segments: 40, radial: 12, radius: () => 0.011 }), { closed: true, capEnd: true }));
  }
  const barMesh = new THREE.Mesh(merge(bars), chromeMat);
  barMesh.castShadow = true;
  steer.add(barMesh);
  // grips (leather) + bell + headlight
  for (const sd of [-1, 1]) {
    const gp = loftGeometry(tubeRings([V(0.225, 0.86, sd * 0.268), V(0.17, 0.862, sd * 0.272), V(0.11, 0.862, sd * 0.275)], {
      segments: 12, radial: 14, radius: (t) => 0.0165 + Math.sin(t * Math.PI) * 0.002,
    }), { closed: true, capStart: true, capEnd: true });
    const grip = new THREE.Mesh(gp, leatherMat);
    grip.castShadow = true;
    steer.add(grip);
    // brake lever
    const lever = new THREE.Mesh(merge([tubeG(V(0.28, 0.852, sd * 0.23), V(0.22, 0.832, sd * 0.31), 0.005)]), alloyMat);
    steer.add(lever);
  }
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), chromeMat);
  bell.position.set(0.345, 0.852, -0.15);
  steer.add(bell);
  const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.06, 20).rotateZ(Math.PI / 2), chromeMat);
  lampBody.position.set(0.43, 0.60, 0);
  steer.add(lampBody);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.027, 20).rotateY(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xfff4de, roughness: 0.05, emissive: 0xffe6b8, emissiveIntensity: 0.25, clearcoat: 1 }));
  lens.position.set(0.461, 0.60, 0);
  steer.add(lens);
  steer.add(new THREE.Mesh(merge([tubeG(V(0.375, 0.615), V(0.41, 0.60), 0.006)]), chromeMat));
  bike.add(steer);

  // ---- seat post + saddle (sprung leather saddle)
  bike.add(new THREE.Mesh(merge([tubeG(stTop, postTop, 0.0125)]), chromeMat));
  const sRings = [];
  for (let j = 0; j <= 24; j++) {
    const t = j / 24; // 0 rear .. 1 nose
    const x = -0.385 + t * 0.26;
    const w = t < 0.55 ? 0.095 - Math.pow(t / 0.55, 2) * 0.035 : 0.06 - (t - 0.55) / 0.45 * 0.038;
    const topY = 0.825 + 0.012 * Math.sin(t * Math.PI) - (t < 0.1 ? (0.1 - t) * 0.1 : 0);
    const ring = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      const y = s > 0 ? topY + s * 0.018 * (1 - 0.3 * c * c) : topY - 0.012 + s * 0.012;
      ring.push(V(x, y, c * w));
    }
    sRings.push(ring);
  }
  const saddle = new THREE.Mesh(loftGeometry(sRings, { closed: true, capStart: true, capEnd: true }), leatherMat);
  saddle.castShadow = true;
  saddleGroup.add(saddle);
  const springs = [];
  for (const sd of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const a = i / 60 * Math.PI * 2 * 5;
      pts.push(V(-0.345 + Math.cos(a) * 0.012, 0.765 + i / 60 * 0.045, sd * 0.045 + Math.sin(a) * 0.012));
    }
    springs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.0022, 5, false));
    springs.push(tubeG(V(-0.345, 0.765, sd * 0.045), V(-0.245, 0.795, sd * 0.02), 0.004));
    springs.push(tubeG(V(-0.345, 0.81, sd * 0.045), V(-0.14, 0.815, sd * 0.012), 0.0035));
  }
  springs.push(tubeG(seatClamp.clone().add(V(0, -0.005)), V(-0.29, 0.785), 0.006));
  saddleGroup.add(new THREE.Mesh(merge(springs), chromeMat));

  // ---- fenders
  const fender = (center, a0, a1) => {
    const rings = [];
    for (let j = 0; j <= 40; j++) {
      const a = a0 + (a1 - a0) * (j / 40);
      const ring = [];
      for (let i = 0; i <= 8; i++) {
        const s = (i / 8) * 2 - 1; // across
        const rr = R + 0.028 - (1 - s * s) * -0.012;
        ring.push(V(center.x + Math.cos(a) * rr, center.y + Math.sin(a) * rr, s * 0.03));
      }
      rings.push(ring);
    }
    return loftGeometry(rings, { closed: false, orient: false });
  };
  const fr = new THREE.Mesh(fender(rear, THREE.MathUtils.degToRad(65), THREE.MathUtils.degToRad(195)), fenderMat);
  const ff = new THREE.Mesh(fender(front, THREE.MathUtils.degToRad(-5), THREE.MathUtils.degToRad(150)), fenderMat);
  fr.castShadow = ff.castShadow = true;
  bike.add(fr);
  steer.add(ff);
  const stays = [];
  for (const sd of [-1, 1]) {
    stays.push(tubeG(rear.clone().setZ(sd * 0.07), V(rear.x - Math.cos(0.35) * (R + 0.02), rear.y + Math.sin(0.35) * (R + 0.02), sd * 0.03), 0.0025));
  }
  bike.add(new THREE.Mesh(merge(stays), chromeMat));
  const reflector = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.035), new THREE.MeshPhysicalMaterial({ color: 0xb0100c, roughness: 0.1, clearcoat: 1, emissive: 0x300000 }));
  reflector.position.set(rear.x - Math.cos(0.15) * (R + 0.032), rear.y + Math.sin(0.15) * (R + 0.032), 0);
  reflector.rotation.z = 0.15;
  bike.add(reflector);

  // ---- wheels
  const wheelF = makeWheel({ spokeCopies });
  wheelF.position.copy(front);
  steer.add(wheelF);
  const wheelR = makeWheel({ spokeCopies });
  wheelR.position.copy(rear);
  bike.add(wheelR);

  // ---- drivetrain (right side, z > 0)
  const ring = new THREE.Mesh(new THREE.ExtrudeGeometry(gearShape(44, B.chainring - 0.003, B.chainring + 0.003, 5, 0.022), { depth: 0.003, bevelEnabled: false, curveSegments: 12 }), alloyMat);
  ring.position.set(bb.x, bb.y, 0.046);
  ring.castShadow = true;
  const cog = new THREE.Mesh(new THREE.ExtrudeGeometry(gearShape(16, B.cog - 0.003, B.cog + 0.003), { depth: 0.004, bevelEnabled: false }), alloyMat);
  cog.position.set(rear.x, rear.y, 0.044);
  bike.add(ring, cog);
  // chain guard (classic city bike)
  const guardRings = [];
  // simple flat plate following the upper chain run
  const chainLinks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0127, 0.0065, 0.008), darkMetal, 140);
  chainLinks.castShadow = true;
  bike.add(chainLinks);
  void guardRings;
  // chain path
  const c1 = V(bb.x, bb.y), c2 = V(rear.x, rear.y), r1 = B.chainring, r2 = B.cog;
  const d = c2.clone().sub(c1), L = d.length(), th = Math.atan2(d.y, d.x), al = Math.acos((r1 - r2) / L);
  const segs = [];
  // top run: from chainring tangent at angle th+al to cog tangent at th+al
  const pA1 = c1.clone().add(V(Math.cos(th + al) * r1, Math.sin(th + al) * r1));
  const pA2 = c2.clone().add(V(Math.cos(th + al) * r2, Math.sin(th + al) * r2));
  const pB1 = c1.clone().add(V(Math.cos(th - al) * r1, Math.sin(th - al) * r1));
  const pB2 = c2.clone().add(V(Math.cos(th - al) * r2, Math.sin(th - al) * r2));
  // path order (chain moves clockwise seen from right when pedaling forward): we build a closed loop
  segs.push({ type: 'line', a: pB1, b: pB2 });                                           // bottom run towards cog? (direction irrelevant for visuals)
  segs.push({ type: 'arc', c: c2, r: r2, a0: th - al, a1: th + al });                     // around the back of the cog
  segs.push({ type: 'line', a: pA2, b: pA1 });                                           // top run
  segs.push({ type: 'arc', c: c1, r: r1, a0: th + al, a1: th - al + Math.PI * 2 });       // around the front of the ring
  const segLen = segs.map((s) => s.type === 'line' ? s.a.distanceTo(s.b) : Math.abs(s.a1 - s.a0) * s.r);
  const total = segLen.reduce((a, b) => a + b, 0);
  const nLinks = Math.floor(total / 0.0127);
  chainLinks.count = nLinks;
  const chainAt = (s) => {
    s = ((s % total) + total) % total;
    for (let i = 0; i < segs.length; i++) {
      if (s <= segLen[i]) {
        const g = segs[i];
        if (g.type === 'line') { const p = g.a.clone().lerp(g.b, s / segLen[i]); return { p, ang: Math.atan2(g.b.y - g.a.y, g.b.x - g.a.x) }; }
        const a = g.a0 + (g.a1 - g.a0) * (s / segLen[i]);
        return { p: g.c.clone().add(V(Math.cos(a) * g.r, Math.sin(a) * g.r)), ang: a + (g.a1 > g.a0 ? Math.PI / 2 : -Math.PI / 2) };
      }
      s -= segLen[i];
    }
    return { p: segs[0].a.clone(), ang: 0 };
  };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = V(1, 1, 1);

  // cranks + pedals
  const crankGroup = new THREE.Group();
  crankGroup.position.copy(bb);
  bike.add(crankGroup);
  const crankArm = (sd) => {
    const g = merge([tubeG(V(0, 0, sd * 0.075), V(B.crank, 0, sd * 0.078), 0.009, 0.007, 10), sphereG(V(0, 0, sd * 0.075), 0.013), sphereG(V(B.crank, 0, sd * 0.078), 0.009)]);
    return new THREE.Mesh(g, alloyMat);
  };
  const armR = crankArm(1), armL = crankArm(-1);
  armL.rotation.z = Math.PI;
  crankGroup.add(armR, armL);
  armR.castShadow = armL.castShadow = true;
  const pedals = [];
  const pedalGeo = merge([
    new THREE.BoxGeometry(0.095, 0.022, 0.085),
    tubeG(V(0, 0, -0.06), V(0, 0, 0.0), 0.006),
  ]);
  for (const sd of [1, -1]) {
    const p = new THREE.Mesh(pedalGeo, darkMetal);
    if (sd < 0) p.scale.z = -1;
    p.castShadow = true;
    bike.add(p);
    pedals.push(p);
  }

  bike.traverse((o) => { if (o.isMesh && o.castShadow === false && !o.material.transparent) o.castShadow = true; });

  const state = { crankAngle: 0 };
  return {
    group: bike,
    steer,
    pedalPositions(angle) {
      // right pedal at angle, left opposite. Angle measured from +x, CCW in x-y (forward pedalling = decreasing angle)
      const pr = V(bb.x + Math.cos(angle) * B.crank, bb.y + Math.sin(angle) * B.crank, B.pedalZ);
      const pl = V(bb.x + Math.cos(angle + Math.PI) * B.crank, bb.y + Math.sin(angle + Math.PI) * B.crank, -B.pedalZ);
      return [pl, pr];
    },
    update(dist, crankAngle, shutterAngle = 0) {
      const wa = -dist / R;
      wheelF.rotation.z = wa;
      wheelR.rotation.z = wa;
      const sc = wheelF.userData.spokeGroup.children.length;
      if (sc > 1) {
        for (const w of [wheelF, wheelR]) {
          w.userData.spokeGroup.children.forEach((m, k) => { m.rotation.z = (k / (sc - 1) - 0.5) * shutterAngle; });
        }
      }
      crankGroup.rotation.z = crankAngle;
      ring.rotation.z = crankAngle;
      cog.rotation.z = wa;
      state.crankAngle = crankAngle;
      const [pl, pr] = this.pedalPositions(crankAngle);
      pedals[0].position.copy(pr); pedals[1].position.copy(pl);

      // pedals stay roughly level, slight ankling
      pedals[0].rotation.z = Math.sin(crankAngle) * 0.12;
      pedals[1].rotation.z = Math.sin(crankAngle + Math.PI) * 0.12;
      // chain
      const off = crankAngle * B.chainring;
      for (let i = 0; i < nLinks; i++) {
        const { p, ang } = chainAt(i * (total / nLinks) + off);
        e.set(0, 0, ang);
        q.setFromEuler(e);
        m4.compose(V(p.x, p.y, 0.0475), q, one);
        chainLinks.setMatrixAt(i, m4);
      }
      chainLinks.instanceMatrix.needsUpdate = true;
    },
  };
}
