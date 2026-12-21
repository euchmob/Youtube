// Roads. A list of corner tiles becomes a smooth line that monsters follow by distance.
export const COLS = 8, ROWS = 13;
export const tx = (c) => c - (COLS - 1) / 2;
export const tz = (r) => r - (ROWS - 1) / 2;
export const toCol = (x) => Math.round(x + (COLS - 1) / 2);
export const toRow = (z) => Math.round(z + (ROWS - 1) / 2);

export class Path {
  constructor(tiles, radius = 0.42) {
    this.tiles = tiles;
    const w = tiles.map(([c, r]) => [tx(c), tz(r)]), pts = [w[0]];
    for (let i = 1; i < w.length - 1; i++) {
      const a = w[i - 1], b = w[i], c = w[i + 1], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const u = [(a[0] - b[0]) / la, (a[1] - b[1]) / la], v = [(c[0] - b[0]) / lc, (c[1] - b[1]) / lc], R = Math.min(radius, la / 2, lc / 2);
      if (Math.abs(u[0] * v[0] + u[1] * v[1]) > 0.99) { pts.push(b); continue; }
      const p = [b[0] + u[0] * R, b[1] + u[1] * R], q = [b[0] + v[0] * R, b[1] + v[1] * R];
      for (let k = 0; k <= 8; k++) { const t = k / 8, s = 1 - t; pts.push([s * s * p[0] + 2 * s * t * b[0] + t * t * q[0], s * s * p[1] + 2 * s * t * b[1] + t * t * q[1]]); }
    }
    pts.push(w[w.length - 1]);
    this.pts = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-6);
    this.acc = [0]; for (let i = 1; i < this.pts.length; i++) this.acc.push(this.acc[i - 1] + Math.hypot(this.pts[i][0] - this.pts[i - 1][0], this.pts[i][1] - this.pts[i - 1][1]));
    this.len = this.acc[this.acc.length - 1];
    // evenly spaced lookup so sampling never has to search
    this.step = 0.05; const n = Math.ceil(this.len / this.step) + 2; this.lut = new Float32Array(n * 4);
    let j = 0;
    for (let i = 0; i < n; i++) {
      const d = Math.min(i * this.step, this.len); while (j < this.acc.length - 2 && this.acc[j + 1] < d) j++;
      const a = this.pts[j], b = this.pts[j + 1], t = (d - this.acc[j]) / (this.acc[j + 1] - this.acc[j] || 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      this.lut.set([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l], i * 4);
    }
    this.n = n;
  }
  // out: x, z, direction x, direction z
  at(d, out) {
    const f = Math.max(0, Math.min(this.len, d)) / this.step, i = Math.min(this.n - 2, Math.floor(f)), t = f - i, L = this.lut, a = i * 4, b = a + 4;
    out[0] = L[a] + (L[b] - L[a]) * t; out[1] = L[a + 1] + (L[b + 1] - L[a + 1]) * t;
    let dx = L[a + 2] + (L[b + 2] - L[a + 2]) * t, dz = L[a + 3] + (L[b + 3] - L[a + 3]) * t; const l = Math.hypot(dx, dz) || 1; out[2] = dx / l; out[3] = dz / l;
    return out;
  }
  // how straight the road is around d: 1 on a straight, lower in corners
  straight(d) { const a = this.at(d - 0.6, [0, 0, 0, 0]), b = this.at(d + 0.6, [0, 0, 0, 0]); return a[2] * b[2] + a[3] * b[3]; }
  distTo(x, z) { let m = 1e9; for (let i = 1; i < this.pts.length; i++) m = Math.min(m, segDist(x, z, this.pts[i - 1], this.pts[i])); return m; }
  // distance along the road of the point closest to x,z
  project(x, z) { let m = 1e9, at = 0; for (let i = 1; i < this.pts.length; i++) { const a = this.pts[i - 1], b = this.pts[i], vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2)), d = Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t); if (d < m) { m = d; at = this.acc[i - 1] + Math.sqrt(l2) * t; } } return at; }
  cells() {
    const s = new Set(); for (let i = 1; i < this.tiles.length; i++) { let [c, r] = this.tiles[i - 1]; const [c2, r2] = this.tiles[i]; s.add(c + ',' + r); while (c !== c2 || r !== r2) { c += Math.sign(c2 - c); r += Math.sign(r2 - r); s.add(c + ',' + r); } }
    return s;
  }
}
export function segDist(x, z, a, b) { const vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2)); return Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t); }
