// Every baked model, near and far version: no corner may point nowhere or hang on another part, and from afar nothing may be missing. No solid thing may be inside out. node tests/models.mjs
import { readFile } from 'node:fs/promises';
import { parseModel } from '../docs/js/gfx/model.js';
import { SHAPES } from '../docs/js/world/world.js';
import { SOW } from '../docs/js/world/themes.js';
const D = new URL('../docs/assets/', import.meta.url), ix = JSON.parse(await readFile(new URL('index.json', D), 'utf8')), files = {}, bad = [], M = []; let n = 0, parts = 0, near = 0, far = 0;
// figures of dots: every look has all its pictures, every picture lies inside the sheet and beside the others, and every dot has a colour
let pics = 0; const drawn = (id, { h, data: dots }) => { const n = h.f.length / 7, want = h.n * (h.back ? 2 : 1), see = new Set(); let size = 0; for (const f in h.forms) { if (h.forms[f].length !== want) bad.push(`${id} ${f}: ${h.forms[f].length} pictures instead of ${want}`); for (const i of h.forms[f]) if (i >= n) bad.push(`${id} ${f}: picture ${i} is missing`); else see.add(i); } if (see.size !== n) bad.push(`${id}: ${n - see.size} pictures nobody shows`);
  for (let i = 0; i < n; i++) { const [w, H, , , p, x, y] = h.f.slice(i * 7, i * 7 + 7), top = h.pals[p].split('#').length - 1; if (x < 1 || y < 1 || x + w >= h.W || y + H >= h.H) bad.push(`${id}: picture ${i} hangs over the edge of the sheet`); let some = 0; for (let k = size; k < size + w * H; k++) { some |= dots[k]; if (dots[k] > top) { bad.push(`${id}: picture ${i} has a dot without a colour`); break; } } if (!some) bad.push(`${id}: picture ${i} is empty`); size += w * H; } if (size !== dots.length) bad.push(`${id}: ${dots.length} dots instead of ${size}`); pics += n; };
for (const id in ix) {
  if (id.startsWith('t-')) { const [f, a, len] = ix[id], b = (files[f] ||= await readFile(new URL(f, D))).subarray(a, a + len); if (b.length !== len || b.toString('latin1', 8, 12) !== 'WEBP') bad.push(id + ' is not a picture'); continue; }
  const [f, a, len] = ix[id], raw = (files[f] ||= await readFile(new URL(f, D))), m = await parseModel(raw.buffer.slice(raw.byteOffset + a, raw.byteOffset + a + len)); if (m.px) { drawn(id, m); continue; } const ext = [0, 1, 2].map((k) => m.box[k + 3] - m.box[k]); n++; M.push([id, m]);
  m.h.groups.forEach((g, i) => {
    const p = m.part(i), nv = p.id.length / 4, box = [p.i0, p.i1].map((t) => { const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9], hub = new Uint16Array(nv); let out = 0; for (const v of t) { if (v >= nv) { out++; continue; } hub[v]++; for (let k = 0; k < 3; k++) { const q = (p.pos[v * 4 + k] / 65535) * ext[k]; lo[k] = Math.min(lo[k], q); hi[k] = Math.max(hi[k], q); } } return { lo, hi, out, first: hub[0], most: Math.max(...hub.subarray(1)) }; });
    parts++; near += p.i0.length / 3; far += p.i1.length / 3; const size = Math.max(...[0, 1, 2].map((k) => box[0].hi[k] - box[0].lo[k])), say = (t) => bad.push(`${id}/${g.g}: ${t}`);
    for (const [k, b] of box.entries()) { const w = k ? 'far' : 'near'; if (b.out) say(`${b.out} corners of the ${w} version point nowhere`); if (b.first > 24 && b.first > b.most * 2) say(`${b.first} triangles of the ${w} version hang on corner 0`); }
    const off = Math.max(...[0, 1, 2].flatMap((k) => [Math.abs(box[0].lo[k] - box[1].lo[k]), Math.abs(box[0].hi[k] - box[1].hi[k])])); if (!p.i1.length) say('nothing left from afar'); else if (off > size * 0.3 && off > 0.04 * Math.max(...ext)) say(`from afar an edge is ${(off / size * 100).toFixed(0)}% away`);
  });
}
// What turns must be a body of its own (or the clay between it and the rest is wrung like a cloth) and sit on its axis (or it swings round somebody else's). Hands of clocks may lean out, and so may hair that burns.
const TURN = /^(s[xyz]|o[xyz]|orb|f[ls])_/, LEAN = /^(turtle sz_h\d|imp sz_h|ember fl_)/;
const turning = (id, m) => {
  const B = m.h.bones, bx = m.box, fam = B.map((_, i) => { for (let q = i; q >= 0; q = B[q][1]) if (TURN.test(B[q][0])) return q; return -1; }), span = new Map(); if (!fam.some((q) => q >= 0)) return;
  m.h.groups.forEach((g, gi) => { const p = m.part(gi), wrung = {}, holds = (v) => { const w = p.w[v * 4 + 1] / 255, a = p.id[v * 4 + 2], b = p.id[v * 4 + 3]; return [w > 0.03 && a, w < 0.97 && b].filter((q) => q !== false); };
    for (const L of [p.i0, p.i1]) for (let i = 0; i < L.length; i += 3) { const F = new Set([0, 1, 2].flatMap((k) => holds(L[i + k])).map((q) => fam[q])); if (F.size > 1) { const n = B[Math.max(...F)][0]; wrung[n] = (wrung[n] || 0) + 1; } }
    for (const n in wrung) bad.push(`${id}/${g.g}: ${wrung[n]} triangles between ${n} and what does not turn with it`);
    for (let v = 0; v < p.id.length / 4; v++) { const q = p.id[v * 4 + (p.w[v * 4 + 1] > 127 ? 2 : 3)], k = /^s([xyz])_/.exec(B[q][0]); if (!k && !/^fl_/.test(B[q][0])) continue; const ax = k ? 'xyz'.indexOf(k[1]) : 1; let s = span.get(q); if (!s) span.set(q, (s = { ax, lo: [9e9, 9e9, 9e9], hi: [-9e9, -9e9, -9e9] })); for (let c = 0; c < 3; c++) { const x = bx[c] + (p.pos[v * 4 + c] / 65535) * (bx[c + 3] - bx[c]) - B[q][2 + c]; s.lo[c] = Math.min(s.lo[c], x); s.hi[c] = Math.max(s.hi[c], x); } }
  });
  for (const [q, s] of span) { const o = [0, 1, 2].filter((k) => k !== s.ax), off = Math.hypot(...o.map((k) => (s.lo[k] + s.hi[k]) / 2)), R = Math.max(...o.map((k) => s.hi[k] - s.lo[k])) / 2; if (off > R * 0.35 && off > 0.02 && !LEAN.test(id + ' ' + B[q][0])) bad.push(`${id}: ${B[q][0]} turns ${off.toFixed(3)} beside its axis (radius ${R.toFixed(3)})`); }
};
for (const [id, m] of M) turning(id, m);
// how much of a skin faces the way its own normals point
const cross = (A, B, C) => { const u = [0, 1, 2].map((k) => B[k] - A[k]), v = [0, 1, 2].map((k) => C[k] - A[k]); return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
for (const s of SOW.flat()) { if (s.bend) continue; const P = SHAPES[s.g](); let out = 0; for (let i = 0; i < P.length; i += 3) { const c = cross(P[i], P[i + 1], P[i + 2]); if ([0, 1, 2].reduce((q, k) => q + c[k] * (P[i][k + 3] + P[i + 1][k + 3] + P[i + 2][k + 3]), 0) < -1e-9) out++; } if (out) bad.push(`sown ${s.g}: ${out} triangles are inside out`); }
console.log(n, 'models,', parts, 'parts,', near, 'triangles near,', far, 'far.', pics, 'drawn pictures'); for (const b of bad.slice(0, 40)) console.log(b); console.log(bad.length ? bad.length + ' problems' : 'all good'); process.exit(bad.length ? 1 : 0);
