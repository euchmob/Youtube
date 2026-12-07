// The harbor world: sky, light, sea, quay, beach, breakwaters, boats, props, distant coast.
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Noise, mulberry32, smoothstep } from './noise.js';
import { pavingTextures, sandTextures, waterNormalTexture } from './textures.js';
import { HarborWater, SAND_GLSL, sandHeightJS } from './water.js';
import { patchMaterial } from './shaders.js';
import { makeSailboat, makeFishingBoat, makeSailingYacht, ropeGeometry, ropeMat } from './boats.js';
import { bollardGeometry, ironMat, makeLampPost, makeBench, makeLifeRing, makePalm, makeGull } from './props.js';

export const WATER_Y = -1.4;
export const BEACH_END_X = -8;
const QUAY_EDGE_Z = -3.0;

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function sunDirection() {
  const elev = THREE.MathUtils.degToRad(27);
  const az = THREE.MathUtils.degToRad(32); // from +x toward +z
  return new THREE.Vector3(Math.cos(elev) * Math.cos(az), Math.sin(elev), Math.cos(elev) * Math.sin(az)).normalize();
}

function makeSky(sun, forEnv = false) {
  const sky = new Sky();
  sky.scale.setScalar(450000);
  const u = sky.material.uniforms;
  u.turbidity.value = 3.2;
  u.rayleigh.value = 1.25;
  u.mieCoefficient.value = 0.004;
  u.mieDirectionalG.value = 0.8;
  u.sunPosition.value.copy(sun);
  u.cloudCoverage.value = 0.28;
  u.cloudDensity.value = 0.55;
  u.cloudElevation.value = 0.55;
  u.cloudScale.value = 0.00022;
  if (forEnv) {
    u.showSunDisc.value = 0;
    sky.material.fragmentShader = sky.material.fragmentShader.replace(
      'gl_FragColor = vec4( texColor, 1.0 );',
      `if (direction.y < 0.0) texColor *= mix(vec3(0.55, 0.62, 0.66), vec3(0.10, 0.15, 0.18), smoothstep(0.0, -0.25, direction.y));
       gl_FragColor = vec4( texColor, 1.0 );`);
  }
  return sky;
}

function makeRockGeometries(seed, count = 6) {
  const noise = new Noise(seed);
  const geos = [];
  for (let k = 0; k < count; k++) {
    let g = new THREE.IcosahedronGeometry(1, 4);
    g.deleteAttribute('normal'); g.deleteAttribute('uv');
    g = mergeVertices(g);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n1 = noise.fbm3(x * 1.1 + k * 7, y * 1.1, z * 1.1, 4);
      const n2 = noise.noise3(x * 3.5 + k, y * 3.5, z * 3.5);
      // faceted, quarried look: quantize radius a bit
      let r = 1 + n1 * 0.45 + n2 * 0.08;
      r = r * 0.8 + Math.round(r * 5) / 5 * 0.2;
      p.setXYZ(i, x * r * 1.1, y * r * 0.75, z * r);
      const c = 0.5 + n1 * 0.25 + n2 * 0.08;
      const warm = 0.5 + noise.noise3(x * 0.7 + 30, y, z) * 0.5;
      col[i * 3] = c * (0.62 + warm * 0.08);
      col[i * 3 + 1] = c * (0.6 + warm * 0.04);
      col[i * 3 + 2] = c * 0.55;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    geos.push(g);
  }
  return geos;
}

export function buildWorld(scene, renderer, opts = {}) {
  const sun = sunDirection();
  const updaters = [];

  // ---------------- sky + environment lighting ----------------
  const sky = makeSky(sun);
  scene.add(sky);
  const envScene = new THREE.Scene();
  envScene.add(makeSky(sun, true));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, 0, 0.1, 1000);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 1.0;
  scene.fog = new THREE.FogExp2(new THREE.Color().setRGB(1.0, 1.32, 1.65, THREE.LinearSRGBColorSpace), 0.00042);

  const sunLight = new THREE.DirectionalLight(0xfff0dc, 1);
  sunLight.position.copy(sun).multiplyScalar(60);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(4096, 4096);
  const sc = sunLight.shadow.camera;
  sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 160;
  sunLight.shadow.bias = -0.0002;
  sunLight.shadow.normalBias = 0.02;
  sunLight.shadow.radius = 2.5;
  scene.add(sunLight, sunLight.target);

  // ---------------- textures ----------------
  const paving = pavingTextures(opts.pavingSize || 2048);
  const sand = sandTextures(1024);
  const waterNormals = waterNormalTexture(512);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  [paving.map, paving.normalMap, paving.roughnessMap, sand.map, sand.normalMap].forEach((t) => { t.anisotropy = maxAniso; });

  // ---------------- water ----------------
  const water = new HarborWater(new THREE.PlaneGeometry(30000, 30000), {
    waterNormals,
    sunDirection: sun,
    sunColor: 0xfff0dc,
    textureWidth: opts.reflectionWidth || 1280,
    textureHeight: opts.reflectionHeight || 720,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER_Y;
  water.material.uniforms.beachEndX.value = BEACH_END_X;
  water.material.uniforms.sunIntensity.value = opts.sunIntensity || 20;
  scene.add(water);
  updaters.push((t) => { water.material.uniforms.time.value = t; });

  // ---------------- quay (promenade) ----------------
  const qx0 = -90, qx1 = 90, qz0 = QUAY_EDGE_Z - 0.32, qz1 = 40;
  const quayGeo = new THREE.PlaneGeometry(qx1 - qx0, qz1 - qz0, 1, 1);
  quayGeo.rotateX(-Math.PI / 2);
  quayGeo.translate((qx0 + qx1) / 2, 0, (qz0 + qz1) / 2);
  {
    const p = quayGeo.attributes.position, uv = quayGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / paving.meters, -p.getZ(i) / paving.meters);
  }
  const quayMat = patchMaterial(new THREE.MeshStandardMaterial({
    map: paving.map, normalMap: paving.normalMap, roughnessMap: paving.roughnessMap, roughness: 1, normalScale: new THREE.Vector2(1, 1),
  }), {
    key: 'quay',
    color: `float mac = fbm3(vec3(P.xz * 0.12, 1.0), 4); float mac2 = fbm3(vec3(P.xz * 0.6, 4.0), 3);
            diffuseColor.rgb *= 0.92 + mac * 0.22 + mac2 * 0.06;
            float wetEdge = 1.0 - smoothstep(-2.9, -2.2, P.z);
            diffuseColor.rgb *= 1.0 - wetEdge * 0.12;`,
    rough: `roughnessFactor = clamp(roughnessFactor + fbm3(vec3(P.xz * 0.3, 7.0), 3) * 0.15, 0.3, 1.0);`,
  });
  const quay = new THREE.Mesh(quayGeo, quayMat);
  quay.receiveShadow = true;
  scene.add(quay);

  // coping stones along the edge
  const rng = mulberry32(77);
  const copeGeos = [];
  for (let x = qx0; x < qx1; ) {
    const len = 0.9 + rng() * 0.5;
    const b = new RoundedBoxGeometry(len - 0.012, 0.32, 0.42, 2, 0.025);
    b.translate(x + len / 2, -0.15 + (rng() - 0.5) * 0.006, QUAY_EDGE_Z - 0.15);
    const shade = 0.78 + rng() * 0.16;
    const cols = new Float32Array(b.attributes.position.count * 3);
    for (let i = 0; i < cols.length; i += 3) { cols[i] = shade * 0.8; cols[i + 1] = shade * 0.78; cols[i + 2] = shade * 0.74; }
    b.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    b.deleteAttribute('uv');
    copeGeos.push(b.index ? b.toNonIndexed() : b);
    x += len;
  }
  const copeMat = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), {
    key: 'cope',
    color: `diffuseColor.rgb *= 0.85 + 0.25 * (fbm3(P * 3.0, 4) * 0.5 + 0.5); diffuseColor.rgb *= 1.0 - 0.15 * smoothstep(0.55, 0.8, snoise(P * 40.0) * 0.5 + 0.5);`,
    height: `fbm3(P * 18.0, 3) + snoise(P * 90.0) * 0.2`, bump: 0.002,
  });
  const coping = new THREE.Mesh(mergeGeometries(copeGeos), copeMat);
  coping.castShadow = coping.receiveShadow = true;
  scene.add(coping);

  // harbor wall (x > beach end): stone blocks down into the water
  const wallGeo = new THREE.PlaneGeometry(qx1 - BEACH_END_X + 2, 4.0);
  wallGeo.translate((qx1 + BEACH_END_X - 2) / 2, -2.25, QUAY_EDGE_Z - 0.36);
  const wallMat = patchMaterial(new THREE.MeshStandardMaterial({ color: 0x9d968a, roughness: 0.85 }), {
    key: 'wall',
    color: `
      vec2 bp = vec2(P.x / 1.1 + floor(P.y / 0.55) * 0.5, P.y / 0.55);
      vec2 cell = floor(bp); vec2 f = fract(bp);
      float joint = smoothstep(0.0, 0.035, min(min(f.x, 1.0 - f.x) * 1.1, min(f.y, 1.0 - f.y) * 0.55 * 1.1));
      float tone = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
      vec3 c = diffuseColor.rgb * (0.82 + tone * 0.25) * (0.9 + 0.2 * fbm3(P * 2.5, 3));
      c *= mix(0.55, 1.0, joint);
      float wl = ${WATER_Y.toFixed(2)};
      float algae = 1.0 - smoothstep(wl + 0.05, wl + 0.5 + 0.2 * snoise(vec3(P.x * 0.8, 0.0, 1.0)), P.y);
      c = mix(c, vec3(0.13, 0.16, 0.09), algae * 0.85);
      float wet = 1.0 - smoothstep(wl + 0.4, wl + 1.0, P.y);
      c *= 1.0 - wet * 0.25;
      diffuseColor.rgb = c;`,
    rough: `roughnessFactor = mix(roughnessFactor, 0.35, 1.0 - smoothstep(${(WATER_Y + 0.2).toFixed(2)}, ${(WATER_Y + 0.8).toFixed(2)}, P.y));`,
    height: `fbm3(P * 6.0, 4)`, bump: 0.004,
  });
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.receiveShadow = true;
  scene.add(wall);

  // ---------------- beach ----------------
  const bx0 = -320, bx1 = BEACH_END_X + 1, bz0 = -140, bz1 = QUAY_EDGE_Z - 0.2;
  const beachGeo = new THREE.PlaneGeometry(bx1 - bx0, bz1 - bz0, 220, 120);
  beachGeo.rotateX(-Math.PI / 2);
  beachGeo.translate((bx0 + bx1) / 2, 0, (bz0 + bz1) / 2);
  {
    const p = beachGeo.attributes.position, uv = beachGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, sandHeightJS(x, z));
      uv.setXY(i, x / sand.meters, -z / sand.meters);
    }
    beachGeo.computeVertexNormals();
  }
  const sandMat = patchMaterial(new THREE.MeshStandardMaterial({ map: sand.map, normalMap: sand.normalMap, roughness: 0.95, normalScale: new THREE.Vector2(1.2, 1.2) }), {
    key: 'sand',
    vars: { time: { value: 0 }, waterLevel: { value: WATER_Y }, beachEndX: { value: BEACH_END_X } },
    header: SAND_GLSL.replace('uniform float beachEndX;', ''),
    color: `
      float lvl = waterLevel + swash(P.xz, time);
      float above = P.y - lvl;
      float wet = 1.0 - smoothstep(0.0, 0.18 + 0.05 * snoise(vec3(P.xz * 0.3, 1.0)), above);
      float under = 1.0 - smoothstep(-0.05, 0.0, above);
      vec3 c = diffuseColor.rgb * (0.92 + 0.16 * fbm3(vec3(P.xz * 0.08, 3.0), 3));
      c = mix(c, c * vec3(0.62, 0.6, 0.55), wet);
      c = mix(c, c * vec3(0.55, 0.7, 0.72), under * smoothstep(0.0, 1.0, -above));
      // swash foam lace on the sand
      float lace = smoothstep(0.55, 0.8, snoise(vec3(P.xz * vec2(1.4, 3.0), time * 0.3)) * 0.5 + 0.5);
      float band = (1.0 - smoothstep(0.0, 0.03, abs(above - 0.01))) * lace;
      c = mix(c, vec3(0.9), band * 0.8);
      // footprints / tracks: subtle darker blotches on dry sand
      float tr = smoothstep(0.62, 0.7, snoise(vec3(P.xz * 1.7, 9.0)) * 0.5 + 0.5) * (1.0 - wet);
      c *= 1.0 - tr * 0.08;
      diffuseColor.rgb = c;`,
    rough: `{ float lvl = waterLevel + swash(P.xz, time); float above = P.y - lvl; roughnessFactor = mix(roughnessFactor, 0.35, 1.0 - smoothstep(0.0, 0.15, above)); }`,
  });
  const beach = new THREE.Mesh(beachGeo, sandMat);
  beach.receiveShadow = true;
  scene.add(beach);
  updaters.push((t) => { sandMat.userData.patchUniforms.time.value = t; });

  // promenade step down to the beach (low wall face)
  const stepGeo = new THREE.PlaneGeometry(BEACH_END_X - qx0 + 1, 0.6);
  stepGeo.translate((BEACH_END_X + qx0) / 2, -0.3, QUAY_EDGE_Z - 0.36);
  const step = new THREE.Mesh(stepGeo, copeMat.clone());
  step.material = new THREE.MeshStandardMaterial({ color: 0xb2aa9c, roughness: 0.85 });
  step.receiveShadow = true;
  scene.add(step);

  // ---------------- rocks: groin + breakwater ----------------
  const rockGeos = makeRockGeometries(31, 6);
  const rockMat = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), {
    key: 'rock',
    color: `diffuseColor.rgb *= 0.8 + 0.4 * (fbm3(P * 1.5, 4) * 0.5 + 0.5);
            float wl = ${WATER_Y.toFixed(2)};
            float wet = 1.0 - smoothstep(wl, wl + 0.6, P.y);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.45, 0.48, 0.42), wet);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.9, 0.86), smoothstep(0.72, 0.8, snoise(P * 4.0) * 0.5 + 0.5) * 0.3);`,
    rough: `roughnessFactor = mix(roughnessFactor, 0.4, 1.0 - smoothstep(${WATER_Y.toFixed(2)}, ${(WATER_Y + 0.5).toFixed(2)}, P.y));`,
    height: `fbm3(P * 4.0, 4) + snoise(P * 25.0) * 0.15`, bump: 0.02,
  });
  const rockInst = rockGeos.map((g) => new THREE.InstancedMesh(g, rockMat, 400));
  rockInst.forEach((m) => { m.count = 0; m.castShadow = true; m.receiveShadow = true; scene.add(m); });
  const placeRock = (x, y, z, s, k) => {
    const m = rockInst[k % rockInst.length];
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rng() * 0.6, rng() * 6.28, rng() * 0.6));
    const mat = new THREE.Matrix4().compose(V(x, y, z), q, V(s * (0.9 + rng() * 0.4), s * (0.8 + rng() * 0.3), s * (0.9 + rng() * 0.4)));
    m.setMatrixAt(m.count++, mat);
  };
  // groin between beach and harbor
  for (let z = QUAY_EDGE_Z - 0.8; z > -34; z -= 1.0) {
    const f = (QUAY_EDGE_Z - z) / 31;
    const topY = THREE.MathUtils.lerp(-0.35, WATER_Y + 0.6, f);
    for (let k = -2; k <= 2; k++) {
      const s = 0.75 + rng() * 0.5;
      placeRock(BEACH_END_X + k * 1.05 + (rng() - 0.5) * 0.6, topY - Math.abs(k) * 0.45 - 0.25 + rng() * 0.2, z + (rng() - 0.5) * 0.6, s, Math.floor(rng() * 6));
    }
  }
  // main breakwater across the harbor mouth (right side) + lighthouse
  const bwStart = V(14, 0, -92), bwEnd = V(220, 0, -60);
  for (let i = 0; i < 230; i++) {
    const t = i / 229;
    const p = bwStart.clone().lerp(bwEnd, t);
    for (let k = -2; k <= 2; k++) {
      const s = 1.1 + rng() * 0.8;
      placeRock(p.x + (rng() - 0.5) * 1.5, WATER_Y + 0.55 - Math.abs(k) * 0.6 + rng() * 0.3, p.z + k * 1.6 + (rng() - 0.5), s, Math.floor(rng() * 6));
    }
  }
  rockInst.forEach((m) => { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); });

  // lighthouse at breakwater head
  const lh = new THREE.Group();
  const towerMat = patchMaterial(new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.7 }), {
    key: 'tower', space: 'object',
    color: `float band = step(0.5, fract(P.y / 2.2)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.1, 0.08), band * step(P.y, 9.0) * step(1.0, P.y)); diffuseColor.rgb *= 0.9 + 0.1 * snoise(P * 2.0);`,
  });
  const towerProf = [[0, 0], [2.0, 0], [2.0, 0.9], [1.4, 1.0], [1.05, 10.5], [1.5, 10.6], [1.5, 10.8], [0, 10.8]].map(([r, y]) => new THREE.Vector2(r, y));
  const tower = new THREE.Mesh(new THREE.LatheGeometry(towerProf, 32), towerMat);
  tower.castShadow = tower.receiveShadow = true;
  lh.add(tower);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 16), new THREE.MeshPhysicalMaterial({ color: 0x223040, roughness: 0.1, metalness: 0.3, clearcoat: 1 }));
  lantern.position.y = 11.45;
  lh.add(lantern);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.9, 16), new THREE.MeshStandardMaterial({ color: 0x8a1712, roughness: 0.5 }));
  roof.position.y = 12.55;
  lh.add(roof);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.03, 6, 32), ironMat);
  rail.rotation.x = Math.PI / 2; rail.position.y = 11.5;
  lh.add(rail);
  lh.position.set(bwStart.x - 1, WATER_Y + 1.2, bwStart.z);
  scene.add(lh);

  // ---------------- boats moored stern-to along the harbor quay ----------------
  const boats = [];
  const slots = [-3.5, 1.2, 6.0, 13.5, 18.2, 23.0, 30.0, 34.8, 39.6, 47, 52, 58, 64, 70];
  const sailColors = [0x1f3f6b, 0x2c2c2c, 0x7a1f1f, 0x1f5a4a, 0x274a7a];
  const bottoms = [0x6b1d1d, 0x1b2a4a, 0x222222, 0x6b1d1d];
  const bollardGeo = bollardGeometry();
  const bollards = new THREE.InstancedMesh(bollardGeo, ironMat, 200);
  bollards.count = 0; bollards.castShadow = true; bollards.receiveShadow = true;
  const ropes = [];
  slots.forEach((x, i) => {
    let b;
    if (i === 3 || i === 9) b = makeFishingBoat(rng, { L: 7.5 + rng(), hullColor: i === 3 ? 0x2b5f8a : 0x2f6d4f });
    else b = makeSailboat(rng, { L: 8.5 + rng() * 3, sail: sailColors[i % sailColors.length], stripe: sailColors[(i + 2) % sailColors.length], bottom: bottoms[i % bottoms.length] });
    // stern towards the quay, bow pointing to -z
    b.rotation.y = Math.PI / 2;
    const sternZ = QUAY_EDGE_Z - 1.6;
    b.position.set(x, WATER_Y, sternZ);
    b.userData.base = b.position.clone();
    b.userData.phase = rng() * 10;
    b.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(b);
    boats.push(b);
    // bollards + ropes
    for (const sd of [-1, 1]) {
      const bxp = x + sd * 1.15;
      bollards.setMatrixAt(bollards.count++, new THREE.Matrix4().makeTranslation(bxp, 0, QUAY_EDGE_Z + 0.35));
      const a = V(bxp, 0.42, QUAY_EDGE_Z + 0.35);
      const free = b.userData.free;
      const c = V(x + sd * b.userData.B * 0.35, WATER_Y + free + 0.05, sternZ - 0.15);
      const rope = new THREE.Mesh(ropeGeometry(a, c, 0.25), ropeMat);
      rope.castShadow = true;
      scene.add(rope);
      ropes.push(rope);
    }
  });
  // bollards along the beach promenade too (less dense)
  for (let x = -86; x < BEACH_END_X - 2; x += 9) bollards.setMatrixAt(bollards.count++, new THREE.Matrix4().makeTranslation(x, 0, QUAY_EDGE_Z + 0.4));
  bollards.instanceMatrix.needsUpdate = true;
  bollards.computeBoundingSphere();
  scene.add(bollards);
  updaters.push((t) => {
    boats.forEach((b, i) => {
      const ph = b.userData.phase;
      b.position.y = b.userData.base.y + Math.sin(t * 0.8 + ph) * 0.035 + Math.sin(t * 1.9 + ph * 2) * 0.012;
      b.rotation.x = Math.sin(t * 0.7 + ph) * 0.018; // roll (boat x axis is world -z after rotation)
      b.rotation.z = Math.sin(t * 0.55 + ph * 1.7) * 0.006;
    });
  });

  // moored boats further out on buoys
  for (let i = 0; i < 7; i++) {
    const b = makeSailboat(rng, { L: 9 + rng() * 4, sail: sailColors[i % 5] });
    b.position.set(20 + i * 13 + rng() * 4, WATER_Y, -40 - rng() * 25);
    b.rotation.y = Math.PI / 2 + 0.3 + rng() * 0.3;
    b.userData.base = b.position.clone(); b.userData.phase = rng() * 10;
    scene.add(b);
    boats.push(b);
  }
  // yachts sailing in the distance
  const sailing = [];
  for (let i = 0; i < 3; i++) {
    const y = makeSailingYacht(10 + i * 2);
    y.position.set(-120 + i * 260, WATER_Y, -420 - i * 260);
    y.rotation.y = 0.2 + i * 0.5;
    y.userData.v = 1.2 + i * 0.4;
    y.userData.base = y.position.clone();
    scene.add(y);
    sailing.push(y);
  }
  updaters.push((t) => {
    sailing.forEach((y, i) => {
      y.position.x = y.userData.base.x + t * y.userData.v;
      y.rotation.x = 0.12 + Math.sin(t * 0.6 + i) * 0.02; // heel
    });
  });

  // ---------------- promenade props ----------------
  const lampPositions = [-70, -55, -40, -25, -10, 5, 20, 35, 50, 65];
  lampPositions.forEach((x) => {
    const l = makeLampPost();
    l.position.set(x, 0, QUAY_EDGE_Z + 0.9);
    scene.add(l);
  });
  [-47, -32, -17].forEach((x) => {
    const b = makeBench();
    b.position.set(x, 0, QUAY_EDGE_Z + 1.6);
    b.rotation.y = Math.PI; // facing the sea
    scene.add(b);
  });
  [-36, 11, 43].forEach((x) => {
    const r = makeLifeRing();
    r.position.set(x, 0, QUAY_EDGE_Z + 0.5);
    r.rotation.y = Math.PI;
    scene.add(r);
  });
  const planterMat = patchMaterial(new THREE.MeshStandardMaterial({ color: 0x9a9184, roughness: 0.9 }), {
    key: 'planter', space: 'world',
    color: `diffuseColor.rgb *= 0.82 + 0.22 * (fbm3(P * 3.0, 3) * 0.5 + 0.5); diffuseColor.rgb *= 1.0 - 0.25 * smoothstep(0.12, 0.0, P.y);`,
    height: `fbm3(P * 9.0, 3)`, bump: 0.004,
  });
  const soilMat = patchMaterial(new THREE.MeshStandardMaterial({ color: 0x3b2e22, roughness: 1 }), {
    key: 'soil', space: 'world', color: `diffuseColor.rgb *= 0.75 + 0.4 * (snoise(P * 14.0) * 0.5 + 0.5);`, height: `snoise(P * 30.0)`, bump: 0.002,
  });
  const shrubMat = patchMaterial(new THREE.MeshStandardMaterial({ color: 0x41592a, roughness: 0.75 }), {
    key: 'shrub', space: 'world',
    color: `diffuseColor.rgb *= 0.6 + 0.55 * (snoise(P * 7.0) * 0.5 + 0.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.45, 0.2), 0.25 * (snoise(P * 2.0) * 0.5 + 0.5));`,
    height: `snoise(P * 40.0) * 0.6 + snoise(P * 13.0)`, bump: 0.01,
  });
  const makeShrubs = (seed, y0) => {
    const r = mulberry32(seed);
    const n = new Noise(seed);
    const parts = [];
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + r() * 0.4;
      const rad = 0.42 + r() * 0.16;
      const g = new THREE.IcosahedronGeometry(0.17 + r() * 0.08, 3);
      const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(pa, i);
        const d = 1 + n.fbm3(v.x * 9 + k, v.y * 9, v.z * 9, 3) * 0.35;
        v.multiplyScalar(d);
        v.y *= 0.75;
        pa.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeVertexNormals();
      g.translate(Math.cos(a) * rad, y0 + 0.08, Math.sin(a) * rad);
      parts.push(g);
    }
    const m = new THREE.Mesh(mergeGeometries(parts), shrubMat);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const palms = [];
  [[-62, 9.0], [-49.5, 8.0], [-29.5, 9.5], [-19, 7.6], [-4, 8.6]].forEach(([x, h], i) => {
    const p = makePalm(10 + i * 3, h);
    p.position.set(x, 0, QUAY_EDGE_Z + 1.15 + (i % 2) * 0.25);
    // planter
    // planter: octagonal rough-cut stone, soil and low shrubs
    const planter = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.78, 0.42, 8), planterMat);
    planter.position.y = 0.21;
    planter.rotation.y = Math.PI / 8;
    planter.castShadow = planter.receiveShadow = true;
    p.add(planter);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.06, 8), planterMat);
    rim.position.y = 0.44; rim.rotation.y = Math.PI / 8;
    rim.castShadow = rim.receiveShadow = true;
    p.add(rim);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.7, 8), soilMat);
    soil.rotation.x = -Math.PI / 2; soil.position.y = 0.43; soil.rotation.z = Math.PI / 8;
    soil.receiveShadow = true;
    p.add(soil);
    p.add(makeShrubs(20 + i, 0.43));
    scene.add(p);
    palms.push(p);
  });
  updaters.push((t) => palms.forEach((p) => p.userData.update(t)));

  // ---------------- distant coast and town ----------------
  const coast = new THREE.Group();
  const coastZ = (x) => -24 - 0.00055 * Math.pow(Math.max(0, -x - 200), 2) * (x < -200 ? 1 : 0);
  // beach strip & land
  {
    const N = 120, M = 24;
    const pos = [], idx = [], col = [];
    const noise = new Noise(4);
    for (let j = 0; j <= M; j++) {
      for (let i = 0; i <= N; i++) {
        const x = -300 - i * 30;
        const cz = coastZ(x);
        const back = j / M; // 0 at shoreline, 1 far inland
        const nx = -Math.sin(Math.atan(0.0011 * Math.max(0, -x - 200)));
        const dz = back * 1600;
        const px = x - nx * 0 + 0;
        const pz = cz + dz;
        const hill = Math.pow(back, 1.5) * (90 + 70 * noise.fbm3(px * 0.002, pz * 0.002, 0.5, 4)) + noise.fbm3(px * 0.01, pz * 0.01, 2, 3) * 8 * back;
        const y = back < 0.02 ? WATER_Y + back * 40 : WATER_Y + 1 + hill;
        pos.push(px, y, pz);
        const green = back > 0.02 ? 1 : 0;
        const t = noise.noise3(px * 0.01, pz * 0.01, 7) * 0.5 + 0.5;
        if (green) col.push(0.38 + t * 0.12, 0.40 + t * 0.08, 0.30); else col.push(0.78, 0.70, 0.55);
      }
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b2 = a + 1, c = a + N + 1, d = c + 1;
      idx.push(a, c, b2, b2, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const land = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
    coast.add(land);
    // town: hotels and houses along the coast
    const bgeo = new THREE.BoxGeometry(1, 1, 1);
    bgeo.translate(0, 0.5, 0);
    const bmat = patchMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), {
      key: 'buildings', space: 'world',
      color: `
        float wall = 1.0 - step(0.6, abs(N0.y));
        float u = abs(N0.z) > abs(N0.x) ? P.x : P.z;
        vec2 g = vec2(u / 3.6, (P.y + 0.4) / 3.1);
        vec2 f = fract(g);
        float win = smoothstep(0.18, 0.24, f.x) * smoothstep(0.82, 0.76, f.x) * smoothstep(0.3, 0.36, f.y) * smoothstep(0.86, 0.8, f.y);
        float aa = clamp(1.0 - max(fwidth(g.x), fwidth(g.y)) * 1.2, 0.0, 1.0);
        win = mix(0.22, win, aa);
        float lit = step(0.72, fract(sin(dot(floor(g), vec2(12.9898, 78.233))) * 43758.5453));
        vec3 glass = mix(vec3(0.05, 0.065, 0.08), vec3(0.18, 0.2, 0.22), lit);
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, win * wall * 0.85);
        // roofs: grey concrete / terracotta from the instance tint
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.6, 0.58), (1.0 - wall));
        diffuseColor.rgb *= 0.92 + 0.08 * snoise(P * 0.05);`,
    });
    const inst = new THREE.InstancedMesh(bgeo, bmat, 700);
    inst.count = 0;
    const c = new THREE.Color();
    for (let i = 0; i < 700; i++) {
      const x = -320 - Math.pow(rng(), 0.8) * 2600;
      const cz = coastZ(x);
      const back = 25 + rng() * 260;
      const z = cz + back;
      const tall = back < 120 && rng() < 0.35 ? 25 + rng() * 55 : 6 + rng() * 14;
      const w = 12 + rng() * 22, d = 10 + rng() * 18;
      const m = new THREE.Matrix4().compose(V(x, WATER_Y + 1.5 + (back > 150 ? (back - 150) * 0.15 : 0), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rng() * 0.3, 0)), V(w, tall, d));
      inst.setMatrixAt(inst.count, m);
      const pick = rng();
      const tone = 0.6 + rng() * 0.2;
      if (pick < 0.45) c.setRGB(tone, tone * 0.97, tone * 0.92);                    // white / off-white
      else if (pick < 0.7) c.setRGB(tone * 0.98, tone * 0.86, tone * 0.66);         // cream / sand
      else if (pick < 0.85) c.setRGB(tone * 0.95, tone * 0.76, tone * 0.62);        // ochre / peach
      else c.setRGB(tone * 0.8, tone * 0.8, tone * 0.8);                            // grey concrete
      inst.setColorAt(inst.count, c);
      inst.count++;
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    coast.add(inst);
  }
  scene.add(coast);

  // container ship on the horizon
  {
    const ship = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(180, 12, 28), new THREE.MeshStandardMaterial({ color: 0x3b2a2a, roughness: 0.7 }));
    hull.position.y = 6;
    ship.add(hull);
    const sup = new THREE.Mesh(new THREE.BoxGeometry(14, 22, 26), new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.7 }));
    sup.position.set(-70, 22, 0);
    ship.add(sup);
    const cc = [0x8a3324, 0x2a4f7a, 0x6d6d6d, 0x2f6a4e, 0xa77b2a];
    for (let i = 0; i < 9; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(14, 8 + (i % 3) * 2.6, 26), new THREE.MeshStandardMaterial({ color: cc[i % 5], roughness: 0.8 }));
      box.position.set(-50 + i * 15, 16 + (i % 3) * 1.3, 0);
      ship.add(box);
    }
    ship.position.set(900, WATER_Y, -4200);
    ship.rotation.y = 0.15;
    scene.add(ship);
    updaters.push((t) => { ship.position.x = 900 - t * 3; });
  }

  // ---------------- gulls ----------------
  const gulls = [];
  for (let i = 0; i < 6; i++) {
    const gu = makeGull();
    gu.userData = { ...gu.userData, r: 14 + rng() * 18, h: 9 + rng() * 10, w: 0.12 + rng() * 0.1, ph: rng() * 6.28, c: V(-10 + rng() * 40, 0, -18 - rng() * 30), flapRate: 7 + rng() * 3 };
    gu.scale.setScalar(1.4);
    scene.add(gu);
    gulls.push(gu);
  }
  updaters.push((t) => {
    gulls.forEach((gu) => {
      const d = gu.userData;
      const a = d.ph + t * d.w;
      gu.position.set(d.c.x + Math.cos(a) * d.r, d.h + Math.sin(t * 0.5 + d.ph) * 1.2, d.c.z + Math.sin(a) * d.r * 0.6);
      gu.rotation.y = -a - Math.PI / 2 * 0;
      gu.lookAt(d.c.x + Math.cos(a + 0.1) * d.r, gu.position.y, d.c.z + Math.sin(a + 0.1) * d.r * 0.6);
      gu.rotateY(-Math.PI / 2);
      // flap in bursts, glide otherwise
      const burst = THREE.MathUtils.smoothstep(Math.sin(t * 0.6 + d.ph * 3), 0.0, 0.4);
      d.flap((Math.sin(t * d.flapRate + d.ph) * 0.6 + 0.12) * burst + 0.08 * (1 - burst));
    });
  });

  return {
    sun, sunLight, water, sky,
    shadowFollow(target) {
      sunLight.target.position.copy(target);
      sunLight.position.copy(target).addScaledVector(sun, 60);
    },
    update(t) { updaters.forEach((f) => f(t)); },
  };
}
