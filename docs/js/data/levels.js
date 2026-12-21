// 24 hand drawn maps. Numbers are [column, row] corners of the road, row 0 is the far edge.
// Most roads start at the back and end near the player, so the cookie is always in plain sight.
import { rng } from '../core/util.js';
import { Path, COLS, ROWS } from '../sim/path.js';

const M = (...paths) => paths;
export const MAPS = [
  // Mushroom Meadow
  M([[1, 0], [1, 3], [6, 3], [6, 7], [1, 7], [1, 11], [5, 11]]),
  M([[6, 0], [6, 2], [1, 2], [1, 5], [5, 5], [5, 8], [2, 8], [2, 11], [6, 11]]),
  M([[1, 0], [1, 11], [6, 11], [6, 2], [3, 2], [3, 8]]),
  M([[1, 0], [1, 2], [6, 2], [6, 5], [1, 5], [1, 8], [6, 8], [6, 11], [3, 11]]),
  // Candy Kingdom
  M([[0, 1], [6, 1], [6, 4], [1, 4], [1, 8], [4, 8], [4, 6], [6, 6], [6, 11], [2, 11]]),
  M([[1, 0], [1, 5], [4, 5], [4, 8], [1, 8], [1, 11], [6, 11], [6, 9]], [[6, 0], [6, 6], [4, 6], [4, 8], [1, 8], [1, 11], [6, 11], [6, 9]]),
  M([[2, 0], [2, 2], [6, 2], [6, 10], [1, 10], [1, 5], [4, 5], [4, 7]]),
  M([[6, 0], [6, 3], [3, 3], [3, 1], [1, 1], [1, 6], [6, 6], [6, 9], [2, 9], [2, 11], [5, 11]]),
  // Frozen Fjord
  M([[0, 1], [6, 1], [6, 3], [2, 3], [2, 6], [6, 6], [6, 9], [1, 9], [1, 11], [5, 11]]),
  M([[1, 0], [1, 11], [3, 11], [3, 2], [5, 2], [5, 10]]),
  M([[0, 1], [3, 1], [3, 4], [1, 4], [1, 7], [6, 7], [6, 10], [2, 10]], [[7, 1], [6, 1], [6, 4], [3, 4], [1, 4], [1, 7], [6, 7], [6, 10], [2, 10]]),
  M([[5, 0], [5, 2], [1, 2], [1, 5], [6, 5], [6, 8], [1, 8], [1, 11], [5, 11]]),
  // Haunted Hollow
  M([[3, 0], [3, 8], [6, 8], [6, 4], [1, 4], [1, 11], [5, 11]]),
  M([[6, 0], [6, 2], [4, 2], [4, 5], [6, 5], [6, 8], [4, 8], [4, 11], [1, 11], [1, 4]]),
  M([[1, 0], [1, 6], [3, 6], [6, 6], [6, 9], [1, 9], [1, 11], [4, 11]], [[6, 0], [6, 3], [3, 3], [3, 6], [6, 6], [6, 9], [1, 9], [1, 11], [4, 11]]),
  M([[0, 1], [6, 1], [6, 11], [1, 11], [1, 4], [4, 4], [4, 8]]),
  // Lava Forge
  M([[6, 0], [6, 5], [4, 5], [4, 1], [2, 1], [2, 8], [6, 8], [6, 11], [2, 11]]),
  M([[0, 1], [2, 1], [2, 5], [4, 5], [4, 1], [6, 1], [6, 8], [1, 8], [1, 11], [5, 11]]),
  M([[3, 0], [3, 2], [1, 2], [1, 7], [3, 7], [3, 9], [6, 9], [6, 11], [2, 11]], [[3, 0], [3, 2], [6, 2], [6, 7], [3, 7], [3, 9], [6, 9], [6, 11], [2, 11]]),
  M([[1, 0], [1, 3], [6, 3], [6, 6], [2, 6], [2, 9], [6, 9], [6, 11], [3, 11]]),
  // The Internet
  M([[1, 0], [1, 2], [4, 2], [4, 4], [1, 4], [1, 6], [6, 6], [6, 8], [3, 8], [3, 11], [6, 11]]),
  M([[0, 1], [5, 1], [5, 3], [2, 3], [2, 6], [6, 6]], [[0, 11], [5, 11], [5, 9], [2, 9], [2, 6], [6, 6]]),
  M([[1, 0], [1, 4], [3, 4], [6, 4], [6, 7], [1, 7], [1, 10], [5, 10]], [[6, 0], [6, 2], [3, 2], [3, 4], [6, 4], [6, 7], [1, 7], [1, 10], [5, 10]]),
  M([[6, 0], [6, 1], [1, 1], [1, 3], [6, 3], [6, 6], [1, 6], [1, 9], [6, 9], [6, 11], [2, 11]]),
  // Endless arena
  M([[1, 0], [1, 3], [6, 3], [6, 9], [3, 9], [3, 6], [1, 6], [1, 11], [5, 11]]),
];
export const ENDLESS = 24;

// everything the simulation and the scenery need to know about a map
export function buildMap(i, seed = i * 97 + 13) {
  const paths = MAPS[i].map((t) => new Path(t)), road = new Set(); for (const p of paths) for (const c of p.cells()) road.add(c);
  const R = rng(seed), land = new Set(), block = new Map(), dist = (c, r) => { let m = 99; for (const k of road) { const [a, b] = k.split(','); m = Math.min(m, Math.max(Math.abs(a - c), Math.abs(b - r))); } return m; };
  const corner = (c, r) => (c === 0 || c === COLS - 1) && (r === 0 || r === ROWS - 1);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const k = c + ',' + r, d = dist(c, r);
    if (road.has(k)) { land.add(k); continue; }
    if (d > 2 || (corner(c, r) && d > 1)) continue; // nothing but sky out there
    land.add(k);
    const rim = c === 0 || c === COLS - 1 || r === 0 || r === ROWS - 1;
    if (d >= 2 ? R() < 0.72 : rim && R() < 0.2) block.set(k, d >= 2 ? 2 : 1);
  }
  // the cookie needs elbow room behind it, and portals need space for their horns
  const end = paths[0].tiles[paths[0].tiles.length - 1];
  return { i, seed, paths, road, land, block, end, starts: paths.map((p) => p.tiles[0]), free: (c, r) => { const k = c + ',' + r; return land.has(k) && !road.has(k) && !block.has(k); } };
}
