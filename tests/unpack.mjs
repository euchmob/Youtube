// Do both mesh readers give exactly the same, for every model of the game?   node tests/unpack.mjs
import { readFile } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';
import { MeshoptDecoder as A } from '../docs/js/vendor/meshopt.js';
import { MeshoptDecoder as B } from '../docs/js/vendor/meshopt-slow.js';
await A.ready; const dir = new URL('../docs/assets/', import.meta.url), idx = JSON.parse(await readFile(new URL('index.json', dir))), files = new Map(), time = [0, 0]; let parts = 0, bad = 0, tris = 0, worst = 0;
const list = Object.entries(idx.files || idx).filter(([id, v]) => Array.isArray(v) && !id.startsWith('t-')); for (const [id, [f, at, len]] of list) {
  if (!files.has(f)) files.set(f, await readFile(new URL(f, dir))); const raw = inflateRawSync(files.get(f).subarray(at, at + len)), n = raw.readUInt32LE(0); let h; try { h = JSON.parse(raw.subarray(4, 4 + n).toString()); } catch { continue; } if (!h.groups) continue; const data = new Uint8Array(raw.subarray(4 + n)); let mine = 0;
  for (const g of h.groups) { const [a, b, c, d, e, i] = g.d, cut = (r) => data.subarray(r[0], r[0] + r[1]), jobs = [[a, g.v, 8, 0], [b, g.v, 4, 0], [c, g.v, 4, 0], [d, g.v, 4, 0], [e, g.i[0], 4, 1], [i, g.i[1], 4, 1]]; tris += g.i[0] / 3; for (const [r, k, sz, ix] of jobs) { if (!k) continue; const out = [A, B].map((D, q) => { const o = new Uint8Array(k * sz), t = performance.now(); ix ? D.decodeIndexBuffer(o, k, sz, cut(r)) : D.decodeVertexBuffer(o, k, sz, cut(r)); const ms = performance.now() - t; time[q] += ms; if (q) mine += ms; return o; }); if (Buffer.compare(Buffer.from(out[0].buffer), Buffer.from(out[1].buffer))) { bad++; console.log('differs', id, g.g); } parts++; } } worst = Math.max(worst, mine);
}
console.log(`${list.length} models, ${parts} streams, ${Math.round(tris / 1000)}k triangles. quick ${time[0].toFixed(0)} ms, plain ${time[1].toFixed(0)} ms, slowest model ${worst.toFixed(0)} ms`); console.log(bad || !parts ? 'BAD ' + bad : 'all the same'); process.exit(bad || !parts ? 1 : 0);
