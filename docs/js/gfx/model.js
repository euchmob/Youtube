// Reads baked clay files and turns them into geometry. A model is a set of parts; an upgrade path decides which parts are worn.
import * as T from '../vendor/three.js';
import { mesh, ready } from './unpack.js';
import { hex } from '../core/util.js';
import { inflateRaw } from '../core/inflate.js';
import { PixelModel } from './sprites.js';

export const SKIN = { none: 0, fur: 1, scale: 2, plate: 3, grain: 4, wood: 5, vein: 6, cloth: 7, knit: 8, leather: 9, metal: 10, stone: 11, dough: 12, sugar: 13, jelly: 14, ice: 15, lava: 16, circuit: 17, feather: 18, moss: 19, chitin: 20, paper: 21, disco: 22, iris: 23, iris2: 24 };
export const lin = (c) => hex(c).map((v) => Math.pow(v, 2.2));

export async function parseModel(buf) {
  await ready; const raw = await inflateRaw(new Uint8Array(buf)), n = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), base = 4 + n; return head.px ? new PixelModel(head, raw.subarray(base)) : new ClayModel(head, raw.subarray(base));
}

export class ClayModel {
  constructor(h, data) {
    this.h = h; this.id = h.id; this.data = data; this.box = h.box; this.variants = new Map(); this.slots = h.slots; this.si = Object.fromEntries(h.slots.map((s, i) => [s.name, i]));
    this.height = h.box[4]; this.dec = new Map();
  }
  // unpack one part the first time somebody wears it
  part(i) {
    let p = this.dec.get(i); if (p) return p; const g = this.h.groups[i], [a, b, c, d, e, f] = g.d, u = (r, sz) => { const o = new Uint8Array(g.v * sz); mesh.decodeVertexBuffer(o, g.v, sz, this.data.subarray(r[0], r[0] + r[1])); return o; }, ix = (r, n) => { const o = new Uint8Array(n * 4); if (n) mesh.decodeIndexBuffer(o, n, 4, this.data.subarray(r[0], r[0] + r[1])); return new Uint32Array(o.buffer); };
    const ps = u(a, 8), ns = u(b, 4); p = { pos: new Uint16Array(ps.buffer), nrm: new Int16Array(ns.buffer), id: u(c, 4), w: u(d, 4), i0: ix(e, g.i[0]), i1: ix(f, g.i[1]) }; this.dec.set(i, p); return p;
  }
  // which parts belong to upgrade path 'LRL'
  wears(path = '') {
    const on = [], hide = new Set(), G = this.h.groups; const has = (at) => !at || (at[0] === '!' ? !path.startsWith(at.slice(1)) : path.startsWith(at));
    for (const g of G) if (has(g.at) && g.hide) g.hide.forEach((n) => hide.add(n)); const N = this.h.nodes || {}; for (let i = 1; i <= path.length; i++) N[path.slice(0, i)]?.hide?.forEach((n) => hide.add(n)); G.forEach((g, i) => { if (has(g.at) && !hide.has(g.g)) on.push(i); }); return on;
  }
  // geometry of one look, with only the bones it needs
  variant(path = '', extraHide = null) {
    const key = path + (extraHide ? '-' + extraHide : ''); let v = this.variants.get(key); if (v) return v;
    const on = this.wears(path).filter((i) => !extraHide || !extraHide.includes(this.h.groups[i].g)), B = this.h.bones, used = new Uint8Array(B.length), parts = on.map((i) => this.part(i)); let nv = 0, n0 = 0, n1 = 0; used[0] = 1;
    for (const p of parts) { nv += p.id.length / 4; n0 += p.i0.length; n1 += p.i1.length; for (let i = 0; i < p.id.length; i += 4) { used[p.id[i + 2]] = 1; if (p.w[i + 1] < 255) used[p.id[i + 3]] = 1; } }
    for (let i = B.length - 1; i > 0; i--) if (used[i]) for (let q = B[i][1]; q >= 0; q = B[q][1]) used[q] = 1; if (this.h.keep) for (const k of this.h.keep) { const i = B.findIndex((b) => b[0] === k); if (i >= 0) for (let q = i; q >= 0; q = B[q][1]) used[q] = 1; }
    const map = new Uint8Array(B.length), names = {}, parent = [], pivot = []; let n = 0; B.forEach((b, i) => { if (!used[i]) return; map[i] = n; names[b[0]] = n++; parent.push(b[1] < 0 ? -1 : map[b[1]]); pivot.push(b[2], b[3], b[4]); });
    const pos = new Uint16Array(nv * 4), nrm = new Int16Array(nv * 2), id = new Uint8Array(nv * 4), w = new Uint8Array(nv * 4), big = nv > 65535 ? Uint32Array : Uint16Array, i0 = new big(n0), i1 = new big(n1); let o = 0, a = 0, b = 0; const bx = this.box, lo = [9, 9, 9], hi = [-9, -9, -9];
    for (const p of parts) { const c = p.id.length / 4; pos.set(p.pos, o * 4); nrm.set(p.nrm, o * 2); id.set(p.id, o * 4); w.set(p.w, o * 4); for (let i = o * 4; i < (o + c) * 4; i += 4) { id[i + 2] = map[id[i + 2]]; id[i + 3] = map[id[i + 3]]; for (let k = 0; k < 3; k++) { const q = bx[k] + (pos[i + k] / 65535) * (bx[k + 3] - bx[k]); if (q < lo[k]) lo[k] = q; if (q > hi[k]) hi[k] = q; } } for (let i = 0; i < p.i0.length; i++) i0[a++] = p.i0[i] + o; for (let i = 0; i < p.i1.length; i++) i1[b++] = p.i1[i] + o; o += c; }
    // glass is drawn after everything else and casts no shadow, so its triangles get lists of their own
    const see = this.paints(path).map((q) => q.a !== undefined && q.a < 1), split = (ix) => { if (!see.some(Boolean)) return [ix, null, ix]; const A = [], G = [], S = []; for (let i = 0; i < ix.length; i += 3) { const k = ix[i] * 4, a = see[id[k]], c = see[id[k + 1]]; if (a && (c || w[k] === 0)) G.push(ix[i], ix[i + 1], ix[i + 2]); else { A.push(ix[i], ix[i + 1], ix[i + 2]); S.push(ix[i], ix[i + 1], ix[i + 2]); if (a || c) G.push(ix[i], ix[i + 1], ix[i + 2]); } } return [big.from(A), G.length ? big.from(G) : null, big.from(S)]; }, [a0, g0] = split(i0), [a1, g1] = split(i1);
    const hair = this.h.fur ? this.paints(path).map((q) => q.p === 'fur' && q.z > 0.01) : null, furry = (ix) => { if (!hair?.some(Boolean)) return null; const F = []; for (let i = 0; i < ix.length; i += 3) { const k = ix[i] * 4; if ((hair[id[k]] || hair[id[k + 1]]) && w[k + 3] + w[ix[i + 1] * 4 + 3] + w[ix[i + 2] * 4 + 3] > 12) F.push(ix[i], ix[i + 1], ix[i + 2]); } return F.length ? big.from(F) : null; };
    v = { model: this, key, path, n, parent: Int16Array.from(parent), pivot: Float32Array.from(pivot), b: names, attr: { pos, nrm, id, w }, i0: a0, i1: a1, g0, g1: g1 || g0, f0: furry(a0), f1: furry(a1), lo, hi, tris: n0 / 3 }; this.variants.set(key, v); return v;
  }
  // colours of one look: base paints plus everything the path repaints
  paints(path = '', skin = null) { const S = this.slots.map((s) => ({ ...s })); const put = (o) => { for (const k in o) { const i = this.si[k]; if (i === undefined) continue; const v = o[k]; Object.assign(S[i], Array.isArray(v) ? { c: v[0], ...v[1] } : { c: v }); } }; const N = this.h.nodes || {}; for (let i = 1; i <= path.length; i++) { const q = N[path.slice(0, i)]; if (q?.pal) put(q.pal); } if (skin) put(skin); return S; }
  scaleOf(path = '') { let s = 1; const N = this.h.nodes || {}; for (let i = 1; i <= path.length; i++) { const q = N[path.slice(0, i)]; if (q?.scale) s = q.scale; } return s; }
}
export function geometry(v, lod) { // lod 0 near, 1 far, 2 and 3 the glass of each, 4 and 5 what has hair on it
  const g = new T.InstancedBufferGeometry(); if (!v.ba) { const A = v.attr; v.ba = [new T.BufferAttribute(A.pos, 4, true), new T.BufferAttribute(A.nrm, 2, true), new T.BufferAttribute(A.id, 4, false), new T.BufferAttribute(A.w, 4, true), new T.BufferAttribute(v.i0, 1), new T.BufferAttribute(v.i1, 1), v.g0 && new T.BufferAttribute(v.g0, 1), v.g1 && new T.BufferAttribute(v.g1, 1), v.f0 && new T.BufferAttribute(v.f0, 1), v.f1 && new T.BufferAttribute(v.f1, 1)]; }
  g.setAttribute('aPos', v.ba[0]); g.setAttribute('aNrm', v.ba[1]); g.setAttribute('aId', v.ba[2]); g.setAttribute('aW', v.ba[3]); g.setIndex(v.ba[4 + lod]); g.instanceCount = 0; return g;
}

// all paints of all looks live in one small table on the graphics card
export class Palette {
  constructor(rows = 256) { this.W = 64 * 3; this.rows = rows; this.data = new Float32Array(this.W * rows * 4); this.tex = new T.DataTexture(this.data, this.W, rows, T.RGBAFormat, T.FloatType); this.map = new Map(); this.n = 0; }
  row(key, slots) {
    let r = this.map.get(key); if (r !== undefined) return r; r = this.n < this.rows ? this.n++ : (this.n = 1, this.map.clear(), 0); this.map.set(key, r); this.write(r, slots()); return r;
  }
  write(r, S) { const white = (n) => parseInt((S.find((q) => q.name === n)?.c || '#ffffff').slice(1), 16); S.forEach((s, i) => { const o = (r * this.W + i * 3) * 4, c = lin(s.c), D = this.data; D.set([c[0], c[1], c[2], s.r ?? 0.6, s.m || 0, s.e || 0, s.t || 0, s.z || 0, SKIN[s.p] || 0, s.ps ?? 8, s.pk ?? 1, s.a !== undefined ? s.a - 1 : s.wh ? white(s.wh) : s.f || 0], o); }); this.tex.needsUpdate = true; }
}
