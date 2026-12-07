// Deterministic random numbers and gradient noise (all procedural, no assets).

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;
const mod = (a, b) => ((a % b) + b) % b;

function grad3(h, x, y, z) {
  const hh = h & 15;
  const u = hh < 8 ? x : y;
  const v = hh < 4 ? y : hh === 12 || hh === 14 ? x : z;
  return ((hh & 1) === 0 ? u : -u) + ((hh & 2) === 0 ? v : -v);
}

export class Noise {
  constructor(seed = 1) {
    const rand = mulberry32(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const t = p[i]; p[i] = p[j]; p[j] = t;
    }
    this.perm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
    this.gx = new Float32Array(256);
    this.gy = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const a = (i / 256) * Math.PI * 2 + 0.3;
      this.gx[i] = Math.cos(a);
      this.gy[i] = Math.sin(a);
    }
  }

  // Improved Perlin noise, range about [-1, 1]
  noise3(x, y, z) {
    const P = this.perm;
    let X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    x -= X; y -= Y; z -= Z;
    X &= 255; Y &= 255; Z &= 255;
    const u = fade(x), v = fade(y), w = fade(z);
    const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z;
    const B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
    return lerp(
      lerp(lerp(grad3(P[AA], x, y, z), grad3(P[BA], x - 1, y, z), u),
           lerp(grad3(P[AB], x, y - 1, z), grad3(P[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(grad3(P[AA + 1], x, y, z - 1), grad3(P[BA + 1], x - 1, y, z - 1), u),
           lerp(grad3(P[AB + 1], x, y - 1, z - 1), grad3(P[BB + 1], x - 1, y - 1, z - 1), u), v),
      w);
  }

  fbm3(x, y, z, oct = 4, lac = 2.0, gain = 0.5) {
    let s = 0, a = 1, f = 1, n = 0;
    for (let i = 0; i < oct; i++) {
      s += a * this.noise3(x * f, y * f, z * f);
      n += a; a *= gain; f *= lac;
    }
    return s / n;
  }

  // Periodic 2D gradient noise. Period (px, py) in lattice units (integers <= 256).
  noise2p(x, y, px, py) {
    const P = this.perm;
    const X0f = Math.floor(x), Y0f = Math.floor(y);
    const fx = x - X0f, fy = y - Y0f;
    const X0 = mod(X0f, px), Y0 = mod(Y0f, py);
    const X1 = mod(X0f + 1, px), Y1 = mod(Y0f + 1, py);
    const h00 = P[(P[X0 & 255] + Y0) & 255];
    const h10 = P[(P[X1 & 255] + Y0) & 255];
    const h01 = P[(P[X0 & 255] + Y1) & 255];
    const h11 = P[(P[X1 & 255] + Y1) & 255];
    const gx = this.gx, gy = this.gy;
    const n00 = gx[h00] * fx + gy[h00] * fy;
    const n10 = gx[h10] * (fx - 1) + gy[h10] * fy;
    const n01 = gx[h01] * fx + gy[h01] * (fy - 1);
    const n11 = gx[h11] * (fx - 1) + gy[h11] * (fy - 1);
    const u = fade(fx), v = fade(fy);
    return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v) * 1.41;
  }

  // Tileable fbm over the unit square: (u, v) in [0,1), base period in lattice cells.
  fbm2t(u, v, period = 4, oct = 4, gain = 0.5) {
    let s = 0, a = 1, n = 0, p = period;
    for (let i = 0; i < oct; i++) {
      s += a * this.noise2p(u * p, v * p, p, p);
      n += a; a *= gain; p *= 2;
    }
    return s / n;
  }
}

// Cheap hash for per-item randomness
export function hash1(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export { lerp, mod };
