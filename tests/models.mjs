// Every baked model, near and far version: no corner may point nowhere or hang on another part, and from afar nothing may be missing. node tests/models.mjs
import { readFile } from 'node:fs/promises';
import { parseModel } from '../docs/js/gfx/model.js';
const D = new URL('../docs/assets/', import.meta.url), ix = JSON.parse(await readFile(new URL('index.json', D), 'utf8')), files = {}, bad = []; let n = 0, parts = 0, near = 0, far = 0;
for (const id in ix) {
  const [f, a, len] = ix[id], raw = (files[f] ||= await readFile(new URL(f, D))), m = await parseModel(raw.buffer.slice(raw.byteOffset + a, raw.byteOffset + a + len)), ext = [0, 1, 2].map((k) => m.box[k + 3] - m.box[k]); n++;
  m.h.groups.forEach((g, i) => {
    const p = m.part(i), nv = p.id.length / 4, box = [p.i0, p.i1].map((t) => { const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9], hub = new Uint16Array(nv); let out = 0; for (const v of t) { if (v >= nv) { out++; continue; } hub[v]++; for (let k = 0; k < 3; k++) { const q = (p.pos[v * 4 + k] / 65535) * ext[k]; lo[k] = Math.min(lo[k], q); hi[k] = Math.max(hi[k], q); } } return { lo, hi, out, first: hub[0], most: Math.max(...hub.subarray(1)) }; });
    parts++; near += p.i0.length / 3; far += p.i1.length / 3; const size = Math.max(...[0, 1, 2].map((k) => box[0].hi[k] - box[0].lo[k])), say = (t) => bad.push(`${id}/${g.g}: ${t}`);
    for (const [k, b] of box.entries()) { const w = k ? 'far' : 'near'; if (b.out) say(`${b.out} corners of the ${w} version point nowhere`); if (b.first > 24 && b.first > b.most * 2) say(`${b.first} triangles of the ${w} version hang on corner 0`); }
    const off = Math.max(...[0, 1, 2].flatMap((k) => [Math.abs(box[0].lo[k] - box[1].lo[k]), Math.abs(box[0].hi[k] - box[1].hi[k])])); if (!p.i1.length) say('nothing left from afar'); else if (off > size * 0.3 && off > 0.04 * Math.max(...ext)) say(`from afar an edge is ${(off / size * 100).toFixed(0)}% away`);
  });
}
console.log(n, 'models,', parts, 'parts,', near, 'triangles near,', far, 'far'); for (const b of bad.slice(0, 40)) console.log(b); console.log(bad.length ? bad.length + ' problems' : 'all good'); process.exit(bad.length ? 1 : 0);
