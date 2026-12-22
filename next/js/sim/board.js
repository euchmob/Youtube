// The ground: a landscape grid, the roads on it, and which tiles a hero may stand on.
export const COLS = 16, ROWS = 9;
export const tx = (c) => c - (COLS - 1) / 2;
export const tz = (r) => r - (ROWS - 1) / 2;
export const toCol = (x) => Math.round(x + (COLS - 1) / 2);
export const toRow = (z) => Math.round(z + (ROWS - 1) / 2);
export const key = (c, r) => c + r * COLS;
export const BRIDGE = 0.62; // how high a road climbs where it crosses another

export function segDist(x, z, a, b) { const vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2)); return Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t); }

// A list of corner tiles becomes a smooth line that monsters follow by distance.
export class Path {
  constructor(tiles, radius = 0.42) {
    this.tiles = tiles; const w = tiles.map(([c, r]) => [tx(c), tz(r)]), pts = [w[0]];
    for (let i = 1; i < w.length - 1; i++) {
      const a = w[i - 1], b = w[i], c = w[i + 1], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), u = [(a[0] - b[0]) / la, (a[1] - b[1]) / la], v = [(c[0] - b[0]) / lc, (c[1] - b[1]) / lc], R = Math.min(radius, la / 2, lc / 2);
      if (Math.abs(u[0] * v[0] + u[1] * v[1]) > 0.99) { pts.push(b); continue; }
      const p = [b[0] + u[0] * R, b[1] + u[1] * R], q = [b[0] + v[0] * R, b[1] + v[1] * R];
      for (let k = 0; k <= 8; k++) { const t = k / 8, s = 1 - t; pts.push([s * s * p[0] + 2 * s * t * b[0] + t * t * q[0], s * s * p[1] + 2 * s * t * b[1] + t * t * q[1]]); }
    }
    pts.push(w[w.length - 1]); this.pts = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1e-6);
    this.acc = [0]; for (let i = 1; i < this.pts.length; i++) this.acc.push(this.acc[i - 1] + Math.hypot(this.pts[i][0] - this.pts[i - 1][0], this.pts[i][1] - this.pts[i - 1][1]));
    this.len = this.acc[this.acc.length - 1]; this.step = 0.05; const n = (this.n = Math.ceil(this.len / this.step) + 2); this.lut = new Float32Array(n * 5); let j = 0;
    for (let i = 0; i < n; i++) {
      const d = Math.min(i * this.step, this.len); while (j < this.acc.length - 2 && this.acc[j + 1] < d) j++;
      const a = this.pts[j], b = this.pts[j + 1], t = (d - this.acc[j]) / (this.acc[j + 1] - this.acc[j] || 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      this.lut.set([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l, 0], i * 5);
    }
    this.humps = [];
  }
  // where the road crosses itself or another, this pass goes over
  hump(d) { this.humps.push(d); for (let i = 0; i < this.n; i++) { const u = Math.min(1, Math.max(0, (1.75 - Math.abs(i * this.step - d)) / 1.25)), h = u * u * (3 - 2 * u) * BRIDGE; if (h > this.lut[i * 5 + 4]) this.lut[i * 5 + 4] = h; } }
  // out: x, z, direction x, direction z, height
  at(d, out) {
    const f = Math.max(0, Math.min(this.len, d)) / this.step, i = Math.min(this.n - 2, Math.floor(f)), t = f - i, L = this.lut, a = i * 5, b = a + 5;
    out[0] = L[a] + (L[b] - L[a]) * t; out[1] = L[a + 1] + (L[b + 1] - L[a + 1]) * t; const dx = L[a + 2] + (L[b + 2] - L[a + 2]) * t, dz = L[a + 3] + (L[b + 3] - L[a + 3]) * t, l = Math.sqrt(dx * dx + dz * dz) || 1; out[2] = dx / l; out[3] = dz / l; out[4] = L[a + 4] + (L[b + 4] - L[a + 4]) * t;
    return out;
  }
  straight(d) { const a = this.at(d - 0.6, [0, 0, 0, 0, 0]), b = this.at(d + 0.6, [0, 0, 0, 0, 0]); return a[2] * b[2] + a[3] * b[3]; }
  distTo(x, z) { let m = 1e9; for (let i = 1; i < this.pts.length; i++) m = Math.min(m, segDist(x, z, this.pts[i - 1], this.pts[i])); return m; }
  // distance along the road of the point closest to x,z
  project(x, z) { let m = 1e9, at = 0; for (let i = 1; i < this.pts.length; i++) { const a = this.pts[i - 1], b = this.pts[i], vx = b[0] - a[0], vz = b[1] - a[1], l2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2)), d = Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t); if (d < m - 1e-9) { m = d; at = this.acc[i - 1] + Math.sqrt(l2) * t; } } return at; }
  cells() { const s = new Map(); let d = 0; for (let i = 1; i < this.tiles.length; i++) { let [c, r] = this.tiles[i - 1]; const [c2, r2] = this.tiles[i], dc = Math.sign(c2 - c), dr = Math.sign(r2 - r); while (c !== c2 || r !== r2) { s.set(key(c, r), [...(s.get(key(c, r)) || []), [d, dc ? 0 : 1]]); c += dc; r += dr; d++; } if (i === this.tiles.length - 1) s.set(key(c, r), [...(s.get(key(c, r)) || []), [d, dc ? 0 : 1]]); } return s; }
}

// what a tile is
export const FREE = 0, ROAD = 1, HILL = 2, WATER = 3, ROCK = 4, END = 5;

export class Board {
  // def: { p: [corner lists], hill: [[c,r]], water: [[c,r]], rock: [[c,r]], open: how many roads are open at the start }
  constructor(def) {
    this.def = def; this.paths = def.p.map((p) => new Path(p)); this.open = def.open ?? this.paths.length; this.tile = new Uint8Array(COLS * ROWS); this.roads = new Map(); this.cross = [];
    for (const [c, r] of def.water || []) this.tile[key(c, r)] = WATER; for (const [c, r] of def.rock || []) this.tile[key(c, r)] = ROCK; for (const [c, r] of def.hill || []) this.tile[key(c, r)] = HILL;
    this.paths.forEach((p, i) => { for (const [k, passes] of p.cells()) { const had = this.roads.get(k) || []; for (const q of passes) had.push([i, ...q]); this.roads.set(k, had); this.tile[k] = ROAD; } });
    // a tile that is crossed both ways gets a bridge
    for (const [k, v] of this.roads) { if (v.length < 2) continue; const c = k % COLS, r = (k / COLS) | 0, a = v[0], b = v.find((q) => q[2] !== a[2]); if (!b || !this.isCross(c, r)) continue; const over = a[1] < b[1] || a[0] !== b[0] ? a : b; for (const q of v) if (q[2] === over[2]) this.paths[q[0]].hump(this.paths[q[0]].project(tx(c), tz(r))); this.cross.push([c, r, over[2]]); }
    const e = def.p[0][def.p[0].length - 1]; this.end = [tx(e[0]), tz(e[1])]; this.endTile = e; this.tile[key(e[0], e[1])] = END; this.starts = def.p.map((p) => [tx(p[0][0]), tz(p[0][1])]);
    this.min = Math.min(...this.paths.map((p) => p.len));
  }
  isCross(c, r) { const n = (a, b) => a >= 0 && b >= 0 && a < COLS && b < ROWS && this.roads.has(key(a, b)); return n(c - 1, r) && n(c + 1, r) && n(c, r - 1) && n(c, r + 1); }
  inside(c, r) { return c >= 0 && r >= 0 && c < COLS && r < ROWS; }
  type(c, r) { return this.inside(c, r) ? this.tile[key(c, r)] : ROCK; }
  free(c, r) { const t = this.type(c, r); return t === FREE || t === HILL; }
}
