// Procedural textures generated in code (no image files).
import * as THREE from 'three';
import { Noise, mulberry32, clamp, smoothstep } from './noise.js';

function dataTex(data, size, { srgb = false, anisotropy = 8 } = {}) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = anisotropy;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// normal map from a tileable height field (meters per pixel: texel)
function heightToNormal(height, N, texel, strength = 1) {
  const out = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++) {
    const ym = ((y - 1 + N) % N) * N, yp = ((y + 1) % N) * N, y0 = y * N;
    for (let x = 0; x < N; x++) {
      const xm = (x - 1 + N) % N, xp = (x + 1) % N;
      const dx = (height[y0 + xp] - height[y0 + xm]) / (2 * texel) * strength;
      const dy = (height[yp + x] - height[ym + x]) / (2 * texel) * strength;
      const l = Math.hypot(dx, dy, 1);
      const o = (y0 + x) * 4;
      out[o] = (-dx / l * 0.5 + 0.5) * 255;
      out[o + 1] = (-dy / l * 0.5 + 0.5) * 255; // rows go +v (DataTexture, no flip)
      out[o + 2] = (1 / l * 0.5 + 0.5) * 255;
      out[o + 3] = 255;
    }
  }
  return out;
}

// Limestone pavers in running bond. Tile covers `meters` x `meters`.
export function pavingTextures(N = 2048, meters = 4.8, seed = 11) {
  const noise = new Noise(seed);
  const rand = mulberry32(seed);
  const stoneL = 0.6, stoneW = 0.3, cols = Math.round(meters / stoneL), rows = Math.round(meters / stoneW);
  const joint = 0.007;
  const stones = [];
  for (let i = 0; i < cols * rows; i++) {
    const tone = rand();
    const warm = rand();
    stones.push({
      r: 0.62 + tone * 0.16 + warm * 0.04,
      g: 0.57 + tone * 0.15,
      b: 0.49 + tone * 0.13 - warm * 0.03,
      rough: 0.55 + rand() * 0.3,
      tx: (rand() - 0.5) * 0.004, ty: (rand() - 0.5) * 0.004,
      chip: rand(),
      spot: rand(),
    });
  }
  const texel = meters / N;
  const height = new Float32Array(N * N);
  const albedo = new Uint8ClampedArray(N * N * 4);
  const rough = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++) {
    const v = y / N, vm = v * meters;
    const row = Math.floor(vm / stoneW);
    const offset = (row % 2) * stoneL * 0.5;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const um = u * meters + offset;
      const colf = Math.floor(um / stoneL);
      const col = ((colf % cols) + cols) % cols;
      const lu = um - colf * stoneL, lv = vm - row * stoneW;
      const st = stones[row * cols + col];
      // irregular edges
      const en = noise.fbm2t(u, v, 64, 3) * 0.0035 + noise.noise2p(u * 256, v * 256, 256, 256) * 0.0008;
      const dEdge = Math.min(lu, stoneL - lu, lv, stoneW - lv) - joint * 0.5 + en;
      const macro = noise.fbm2t(u, v, 4, 4);
      const fine = noise.noise2p(u * 256, v * 256, 256, 256);
      const fine2 = noise.noise2p(u * 128 + 7.3, v * 128 + 1.1, 128, 128);
      const o = (y * N + x) * 4;
      let h, r, g, b, ro;
      if (dEdge < 0) {
        // grout / sand-filled joint
        const gn = fine * 0.5 + 0.5;
        h = -0.004 + fine * 0.0006;
        const k = 0.42 + gn * 0.12;
        r = k * 0.95; g = k * 0.88; b = k * 0.76;
        ro = 0.95;
      } else {
        const bevel = smoothstep(0, 0.008, dEdge);
        const chipN = noise.noise2p(u * 64 + st.chip * 9, v * 64, 64, 64);
        const chipped = dEdge < 0.012 && chipN > 0.45 ? (chipN - 0.45) * 0.01 : 0;
        h = bevel * 0.004 - chipped + (lu - stoneL / 2) * st.tx + (lv - stoneW / 2) * st.ty
          + fine * 0.00025 + fine2 * 0.0003 + macro * 0.0008;
        const speck = noise.noise2p(u * 256 + 3.1, v * 256 + 8.7, 256, 256);
        const speckDark = speck > 0.55 ? (speck - 0.55) * 0.9 : 0;
        const cloud = noise.fbm2t(u + st.spot, v, 16, 4) * 0.08;
        const k = 1 + cloud - speckDark * 0.25 + fine2 * 0.03;
        const edgeDirt = 1 - (1 - smoothstep(0, 0.02, dEdge)) * 0.18;
        r = st.r * k * edgeDirt; g = st.g * k * edgeDirt; b = st.b * k * edgeDirt;
        ro = st.rough + fine2 * 0.08 + speckDark * 0.2 + (1 - bevel) * 0.1;
      }
      // overall dirt / wear
      const dirt = 1 - clamp(noise.fbm2t(u, v, 8, 5) * 0.5 + 0.1, 0, 0.35) * 0.35;
      height[y * N + x] = h;
      albedo[o] = clamp(r * dirt, 0, 1) * 255;
      albedo[o + 1] = clamp(g * dirt, 0, 1) * 255;
      albedo[o + 2] = clamp(b * dirt, 0, 1) * 255;
      albedo[o + 3] = 255;
      rough[o] = 0; rough[o + 1] = clamp(ro, 0, 1) * 255; rough[o + 2] = 0; rough[o + 3] = 255;
    }
  }
  const normal = heightToNormal(height, N, texel, 1.0);
  return {
    map: dataTex(albedo, N, { srgb: true }),
    normalMap: dataTex(normal, N),
    roughnessMap: dataTex(rough, N),
    meters,
  };
}

// Fine sand with wind ripples. Tile covers `meters`.
export function sandTextures(N = 1024, meters = 3, seed = 5) {
  const noise = new Noise(seed);
  const texel = meters / N;
  const height = new Float32Array(N * N);
  const albedo = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const warp = noise.fbm2t(u, v, 4, 3) * 1.2;
      const ripple = Math.sin((v * 24 + warp) * Math.PI * 2) * 0.5 + 0.5;
      const grain = noise.noise2p(u * 256, v * 256, 256, 256);
      const grain2 = noise.noise2p(u * 128 + 5, v * 128 + 2, 128, 128);
      const macro = noise.fbm2t(u, v, 2, 4);
      height[y * N + x] = Math.pow(ripple, 1.5) * 0.004 + grain * 0.0005 + macro * 0.006;
      const k = 0.92 + macro * 0.12 + grain * 0.05 + grain2 * 0.04 + (ripple - 0.5) * 0.03;
      const speck = grain > 0.6 ? 0.75 : 1;
      const o = (y * N + x) * 4;
      albedo[o] = clamp(0.80 * k * speck, 0, 1) * 255;
      albedo[o + 1] = clamp(0.70 * k * speck, 0, 1) * 255;
      albedo[o + 2] = clamp(0.54 * k * speck, 0, 1) * 255;
      albedo[o + 3] = 255;
    }
  }
  return {
    map: dataTex(albedo, N, { srgb: true }),
    normalMap: dataTex(heightToNormal(height, N, texel, 1.0), N),
    meters,
  };
}

// Tileable water normal map (small ripples + capillary noise)
export function waterNormalTexture(N = 512, seed = 9) {
  const noise = new Noise(seed);
  const rand = mulberry32(seed + 1);
  const height = new Float32Array(N * N);
  const waves = [];
  for (let i = 0; i < 14; i++) {
    const kx = Math.round((rand() - 0.5) * 2 * (2 + i * 1.5));
    const ky = Math.round((rand() - 0.5) * 2 * (2 + i * 1.5)) || 1;
    waves.push({ kx, ky, a: 1 / Math.pow(Math.hypot(kx, ky), 1.1), ph: rand() * 6.28 });
  }
  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      let h = 0;
      for (const w of waves) h += w.a * Math.sin((w.kx * u + w.ky * v) * Math.PI * 2 + w.ph);
      h += noise.fbm2t(u, v, 8, 5) * 0.9;
      height[y * N + x] = h;
    }
  }
  const tex = dataTex(heightToNormal(height, N, 1 / N, 0.012), N);
  return tex;
}

// Small tileable grain normal map for generic detail (feathers, rubber, paint)
export function grainNormalTexture(N = 512, seed = 21, period = 32, strength = 0.004) {
  const noise = new Noise(seed);
  const height = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    height[y * N + x] = noise.fbm2t(x / N, y / N, period, 3);
  }
  return dataTex(heightToNormal(height, N, 1 / N, strength), N);
}
