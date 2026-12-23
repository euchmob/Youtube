// One small tiling block of 3D noise feeds every surface in the game:
// R soft noise, G fine noise, B distance to the nearest cell, A distance to the nearest cell border
export function noiseBlock(N = 64) {
  const D = new Uint8Array(N * N * N * 4), H = (x, y, z, s) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(s, 2654435761); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const lat = (P, s) => { const L = new Float32Array(P * P * P); for (let z = 0; z < P; z++) for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) L[(z * P + y) * P + x] = H(x, y, z, s); return L; };
  const field = (P, s) => { const L = lat(P, s), k = P / N, I = new Int16Array(N), J = new Int16Array(N), F = new Float32Array(N); for (let i = 0; i < N; i++) { const f = i * k, a = Math.floor(f), t = f - a; I[i] = a; J[i] = (a + 1) % P; F[i] = t * t * t * (t * (t * 6 - 15) + 10); } const O = new Float32Array(N * N * N); let o = 0; for (let z = 0; z < N; z++) { const z0 = I[z] * P, z1 = J[z] * P, w = F[z]; for (let y = 0; y < N; y++) { const a = (z0 + I[y]) * P, b = (z0 + J[y]) * P, c = (z1 + I[y]) * P, d = (z1 + J[y]) * P, v = F[y]; for (let x = 0; x < N; x++) { const i = I[x], j = J[x], u = F[x], p = L[a + i] + (L[a + j] - L[a + i]) * u, q = L[b + i] + (L[b + j] - L[b + i]) * u, r = L[c + i] + (L[c + j] - L[c + i]) * u, s2 = L[d + i] + (L[d + j] - L[d + i]) * u, e = p + (q - p) * v, f = r + (s2 - r) * v; O[o++] = e + (f - e) * w; } } } return O; };
  const a = field(8, 1), b = field(16, 2), c = field(32, 3), P = 8, X = lat(P, 11), Y = lat(P, 12), Z = lat(P, 13);
  for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
    const fx = (x * P) / N, fy = (y * P) / N, fz = (z * P) / N, ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz); let d1 = 9, d2 = 9;
    for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = ix + i, cy = iy + j, cz = iz + k, id = (((cz + P) % P) * P + ((cy + P) % P)) * P + ((cx + P) % P), dx = cx + 0.12 + X[id] * 0.76 - fx, dy = cy + 0.12 + Y[id] * 0.76 - fy, dz = cz + 0.12 + Z[id] * 0.76 - fz, d = dx * dx + dy * dy + dz * dz; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    d1 = Math.sqrt(d1); d2 = Math.sqrt(d2); D[o * 4] = (a[o] * 0.7 + b[o] * 0.3) * 255; D[o * 4 + 1] = (b[o] * 0.45 + c[o] * 0.55) * 255; D[o * 4 + 2] = Math.min(1, d1) * 255; D[o * 4 + 3] = Math.min(1, d2 - d1) * 255;
  }
  return D;
}
// How steep the fine noise (G) is at every point, xyz, and the noise itself. A bump worked out from this is smooth from dot to dot; worked out from its neighbours on the screen it would be a mosaic of little squares.
export function slopeBlock(D, N = 64) {
  const O = new Uint8Array(D.length), v = (x, y, z) => D[(((z + N) % N) * N + ((y + N) % N)) * N * 4 + ((x + N) % N) * 4 + 1], q = (d) => Math.max(1, Math.min(255, Math.round(128 + (d / 510 / 0.4) * 127)));
  for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) { O[o] = q(v(x + 1, y, z) - v(x - 1, y, z)); O[o + 1] = q(v(x, y + 1, z) - v(x, y - 1, z)); O[o + 2] = q(v(x, y, z + 1) - v(x, y, z - 1)); O[o + 3] = D[o + 1]; }
  return O;
}
