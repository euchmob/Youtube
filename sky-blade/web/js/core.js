// Shared helpers: maths, random numbers, loading.
import * as THREE from '../lib/three.module.min.js';
export { THREE };
export const TAU = Math.PI * 2, DEG = Math.PI / 180;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapA = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const dampA = (a, b, k, dt) => a + wrapA(b - a) * (1 - Math.exp(-k * dt));
export const turnTo = (a, b, max) => { const d = wrapA(b - a); return Math.abs(d) <= max ? b : a + Math.sign(d) * max; };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const C = h => new THREE.Color(h);
export function RNG(seed) { // mulberry32
  let s = seed >>> 0;
  const f = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f(); f.int = n => Math.floor(f() * n); f.pick = a => a[Math.floor(f() * a.length)]; f.sign = () => f() < .5 ? -1 : 1;
  return f;
}
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
// shader noise from whole numbers (argument p): sin() of big numbers comes out different on every graphics chip
export const H2 = 'uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u); return float((q.x^q.y)*1597334673u)*2.3283064e-10;', H3 = 'uvec3 q=uvec3(ivec3(p))*uvec3(1597334673u,3812015801u,2798796415u); return float((q.x^q.y^q.z)*1597334673u)*2.3283064e-10;';
/** GLSL: h2 cell, vn smooth, fb layered; vp and fp are the same but close on themselves after n cells, for things that go round. */
export const NOISE = `float h2(vec2 p){ ${H2} } float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ return vn(p)*.55+vn(p*2.1+3.7)*.3+vn(p*4.3+9.1)*.15; }
  float vp(vec2 p,int n){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); int x=int(i.x)+n*8192; float a=float(x%n),b=float((x+1)%n); return mix(mix(h2(vec2(a,i.y)),h2(vec2(b,i.y)),f.x),mix(h2(vec2(a,i.y+1.)),h2(vec2(b,i.y+1.)),f.x),f.y); } float fp(vec2 p,int n){ return vp(p,n)*.55+vp(p*vec2(2.,2.1)+3.,n*2)*.3+vp(p*vec2(4.,4.3)+9.,n*4)*.15; }`;
export const fbm2 = (x, y, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= .5; } return s; };

export function b64(str) {
  const bin = atob(str), n = bin.length, u = new Uint8Array(n);
  for (let i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
  return u;
}
// ---- loading with one progress bar for everything
export const load = {
  total: 0, done: 0, onprogress: null, base: '', tries: 5, half: false, // in the middle of play it is far more patient. half: light quality, the largest pictures are taken at half size
  add(bytes) { this.total += bytes; },
  tick(bytes) { this.done += bytes; this.onprogress?.(Math.min(1, this.done / Math.max(1, this.total))); },
};
const sizes = {};
export function setSizes(o) { Object.assign(sizes, o); }
export async function fetchRetry(url, tries = load.tries) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(load.base + url); if (!r.ok) throw new Error(url + ' ' + r.status); return r; }
    catch (e) { if (i >= tries - 1) throw e; await new Promise(r => setTimeout(r, Math.min(4000, 500 * (i + 1)))); }
  }
}
export async function getJSON(url) { const j = await (await fetchRetry(url)).json(); load.tick(sizes[url] || 0); return j; }
export async function getBuf(url) { const j = await (await fetchRetry(url)).arrayBuffer(); load.tick(sizes[url] || 0); return j; }
export function getTex(url, o = {}) {
  return new Promise((res, rej) => {
    let tries = 0;
    const go = () => {
      const im = new Image();
      im.onload = () => {
        let src = im; if (o.half && load.half && im.width >= 1024) { const c = document.createElement('canvas'), x = (c.width = im.width >> 1, c.height = im.height >> 1, c.getContext('2d', { alpha: false })); x.drawImage(im, 0, 0, c.width, c.height); src = c; }
        const t = new THREE.Texture(src);
        t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.wrapS = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.wrapT = o.clamp || o.clampT ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
        t.anisotropy = o.aniso ?? 4; if (o.flipY === false) t.flipY = false;
        if (o.nomip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
        t.needsUpdate = true; load.tick(sizes[url] || 0); res(t);
      };
      im.onerror = () => ++tries < load.tries ? setTimeout(go, Math.min(4000, 500 * tries)) : rej(new Error('image ' + url));
      im.decoding = 'async'; im.src = load.base + url;
    };
    go();
  });
}
export class Emitter {
  constructor() { this._h = {}; }
  on(k, f) { (this._h[k] ||= []).push(f); return this; }
  emit(k, ...a) { for (const f of this._h[k] || []) f(...a); }
}
