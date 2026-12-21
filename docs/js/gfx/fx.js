// Everything that sparkles: GPU particles, beams, ground decals, damage numbers, health bars.
// Particles are fire-and-forget: the shader works out where they are from their birth time.
import * as T from '../vendor/three.js';
import { hex, TAU, PI, clamp } from '../core/util.js';
import { SH, particleAtlas, textAtlas } from './fxatlas.js';
export { SH };

const VERT = /* glsl */ `
attribute vec4 a0, a1, a2, a3, a4, a5; uniform float uT; uniform float uFloor; varying vec2 vUv; varying vec4 vC;
void main() {
  float t = uT - a0.w, k = t / a1.w;
  if (t < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float dr = a5.x, tt = dr > 0.01 ? (1.0 - exp(-dr * t)) / dr : t;
  vec3 p = a0.xyz + a1.xyz * tt; p.y -= 0.5 * a4.w * t * t;
  if (a4.w > 0.0 && p.y < uFloor) p.y = uFloor; // crumbs come to rest on the ground
  float e = 1.0 - k, s = mix(a2.x, a2.y, 1.0 - e * e);
  vec4 v = viewMatrix * vec4(p, 1.0); vec2 q = position.xy;
  if (a5.z > 0.0) { vec3 vel = a1.xyz * exp(-dr * t); vel.y -= a4.w * t; vec2 d = (mat3(viewMatrix) * vel).xy; float l = length(d); d = l > 1e-4 ? d / l : vec2(1.0, 0.0); q = d * (q.x * s * (1.0 + a5.z * l)) + vec2(-d.y, d.x) * q.y * s; }
  else { float r = a2.w + a5.y * t, c = cos(r), n = sin(r); q = vec2(c * q.x - n * q.y, n * q.x + c * q.y) * s; }
  v.xy += q; v.xyz *= 0.985; gl_Position = projectionMatrix * v;
  vUv = (vec2(mod(a2.z, 8.0), floor(a2.z / 8.0)) + vec2(position.x + 0.5, 0.5 - position.y)) / vec2(8.0, 4.0);
  vC = vec4(mix(a3.rgb, a4.rgb, k), a3.a * smoothstep(0.0, max(a5.w, 0.001), k) * (1.0 - smoothstep(0.55, 1.0, k)));
}`;
const LIT = /* glsl */ `vec3 lit(float l, vec3 c) { return l < 0.5 ? c * l * 2.0 : mix(c, vec3(1.0), l * 2.0 - 1.0); }`;
const FRAG = /* glsl */ `uniform sampler2D uTex; varying vec2 vUv; varying vec4 vC; ${LIT}
void main() { vec4 t = texture2D(uTex, vUv); float a = t.a * vC.a; if (a < 0.004) discard; vec3 c = lit(t.r, vC.rgb);
#ifdef GLOW
  gl_FragColor = vec4(c * a, a * 0.62);
#else
  gl_FragColor = vec4(c * a, a);
#endif
}`;

const BEAM_V = /* glsl */ `
attribute vec4 a0, a1, a2, a3; varying vec2 vP; varying vec4 vC; varying vec4 vX;
void main() {
  float x = position.x + 0.5, y = position.y; vec3 A = (viewMatrix * vec4(a0.xyz, 1.0)).xyz, B = (viewMatrix * vec4(a1.xyz, 1.0)).xyz, d = B - A, m = mix(A, B, x);
  vec3 s = cross(d, m); float l = length(s); s = l > 1e-5 ? s / l : vec3(1.0, 0.0, 0.0); m += s * y * mix(a0.w, a1.w, x);
  m *= 0.985; gl_Position = projectionMatrix * vec4(m, 1.0); vP = vec2(x, y * 2.0); vC = vec4(a2.rgb, mix(a3.x, a3.y, x)); vX = vec4(a2.w, a3.z, a3.w, length(d));
}`;
const BEAM_F = /* glsl */ `
uniform float uT; varying vec2 vP; varying vec4 vC; varying vec4 vX;
vec3 hue(float h) { return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
void main() {
  float ty = floor(vX.x + 0.5), y = abs(vP.y), a = vC.a, L = vP.x * vX.w, o = 0.7; vec3 c = vC.rgb;
  if (ty < 0.5) { float g = exp(-y * y * 5.0) * (1.0 - smoothstep(0.75, 1.0, y)), k = exp(-y * y * 60.0); c = mix(c, vec3(1.0), k * 0.8); a *= max(g * 0.75, k); }
  else if (ty < 1.5) { float w = 0.8 + 0.2 * sin(L * 9.0 - uT * 38.0), k = smoothstep(0.30 * w, 0.10 * w, y), g = exp(-y * y * 4.0) * (1.0 - smoothstep(0.7, 1.0, y)); c = mix(c, vec3(1.0), k * 0.72); a *= max(k, g * 0.72); o = 0.95; }
  else if (ty < 2.5) { float b = (vP.y * 0.5 + 0.5) * 6.0, i = floor(b); vec3 r = i < 1.0 ? vec3(1.0, 0.25, 0.3) : i < 2.0 ? vec3(1.0, 0.6, 0.15) : i < 3.0 ? vec3(1.0, 0.92, 0.25) : i < 4.0 ? vec3(0.35, 0.9, 0.35) : i < 5.0 ? vec3(0.25, 0.65, 1.0) : vec3(0.7, 0.4, 1.0); c = mix(r, vec3(1.0), 0.18 + 0.45 * smoothstep(0.86, 1.0, sin(L * 5.0 - uT * 22.0)) + 0.5 * vX.z); a *= 1.0 - smoothstep(0.93, 1.0, y); }
  else if (ty < 3.5) { float b = fract((vP.y * 0.5 + 0.5) * 3.0); c = mix(vec3(0.16, 0.04, 0.3), vec3(0.75, 0.2, 1.0), smoothstep(0.3, 0.5, b)); c = mix(c, vec3(1.0, 0.75, 1.0), 0.5 * smoothstep(0.86, 1.0, sin(L * 5.0 - uT * 22.0)) + 0.4 * vX.z); a *= 1.0 - smoothstep(0.93, 1.0, y); }
  else if (ty < 4.5) { a *= (1.0 - smoothstep(0.35, 1.0, y)); c = mix(c, vec3(1.0), 0.35 * (1.0 - smoothstep(0.0, 0.5, y))); }
  else if (ty < 5.5) { a *= (1.0 - y * y) * (0.26 + 0.2 * step(0.5, fract(vP.x * 6.0 - uT * 2.5))); o = 0.8; }
  else { float s = step(0.42, fract(L * 1.6 - uT * 0.9)); a *= s * (1.0 - smoothstep(0.6, 1.0, y)); }
  if (a < 0.004) discard;
#ifdef GLOW
  gl_FragColor = vec4(c * a, a * o);
#else
  gl_FragColor = vec4(c * a, a);
#endif
}`;
export const BM = { soft: 0, laser: 1, rainbow: 2, dark: 3, trail: 4, tractor: 5, dash: 6 };

export const DC = { ring: 0, blob: 1, wave: 2, scorch: 3, goo: 4, fire: 5, well: 6, aim: 7, tile: 8, disco: 9, frost: 10, clock: 11, magic: 12, crack: 13, light: 14, sound: 15, snowring: 16, hatch: 17 };
const DEC_V = /* glsl */ `
attribute vec4 a0, a1, a2, a3; uniform float uT; varying vec2 vP; varying vec4 vC; varying vec4 vX;
void main() {
  float t = uT - a2.x, k = a2.y > 0.0 ? t / a2.y : 0.0; if (k >= 1.0 || t < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float c = cos(a2.z), s = sin(a2.z); vec2 q = position.xy * 2.0 * a0.w; vec3 w = a0.xyz + vec3(c * q.x + s * q.y, 0.0, c * q.y - s * q.x);
  vec4 v = viewMatrix * vec4(w, 1.0); v.xyz *= 0.989; gl_Position = projectionMatrix * v;
  vP = position.xy * 2.0; vC = a1; vX = vec4(a2.w, k, a3.x, a0.w);
}`;
const DEC_F = /* glsl */ `
uniform float uT; varying vec2 vP; varying vec4 vC; varying vec4 vX;
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float ty = floor(vX.x + 0.5), k = vX.y, sd = vX.z, R = vX.w, r = length(vP), an = atan(vP.y, vP.x), a = 0.0; vec3 c = vC.rgb; float px = fwidth(r) * 1.2;
  if (ty < 0.5) { float w = 0.055 / R, e = 1.0 - w * 1.2; float ln = smoothstep(w + px, w, abs(r - e)); float ds = step(0.32, fract(an / 6.2832 * floor(R * 9.0) + uT * 0.35)); a = max(ln * (0.35 + 0.65 * ds), (1.0 - smoothstep(e - px, e, r)) * (0.10 + 0.13 * smoothstep(0.4, 1.0, r))); }
  else if (ty < 1.5) { a = 1.0 - smoothstep(0.2, 1.0, r); a *= a; }
  else if (ty < 2.5) { float e = 1.0 - (1.0 - k) * (1.0 - k), w = 0.30 * (1.0 - k) + 0.02; float d = r - e * 0.95; a = smoothstep(-w, 0.0, d) * (1.0 - smoothstep(0.0, 0.03, d)) * (1.0 - k); c = mix(c, vec3(1.0), smoothstep(-w * 0.35, 0.0, d) * 0.7); }
  else if (ty < 3.5) { float n = vn(vec2(an * 2.2 + sd * 9.0, 1.0)) * 0.4 + vn(vP * 4.0 + sd * 7.0) * 0.35; a = (1.0 - smoothstep(0.35, 0.62, r * 0.85 + n * 0.45)) * (1.0 - smoothstep(0.6, 1.0, k)); }
  else if (ty < 4.5) { float n = vn(vec2(cos(an), sin(an)) * 1.8 + sd * 13.0 + uT * 0.12), e = 0.74 + n * 0.3; float b = 1.0 - smoothstep(e - 0.02, e + 0.02, r); float rim = smoothstep(e - 0.15, e - 0.03, r); float bub = 0.0; vec2 g = vP * 3.2; vec2 id = floor(g); vec2 o = vec2(h2(id + sd), h2(id + sd + 3.3)) * 0.5 + 0.25; float ph = fract(uT * 0.7 + h2(id + 9.0 + sd)), q = length(fract(g) - o); bub = smoothstep(0.04, 0.0, abs(q - ph * 0.22)) * (1.0 - ph);
    c = mix(c * 0.72, c, smoothstep(0.2, 0.7, vn(vP * 2.4 + uT * 0.25 + sd))); c = mix(c, c * 1.35 + 0.12, max(rim * 0.7, bub)); a = b * 0.88; }
  else if (ty < 5.5) { float n = vn(vP * 3.0 + sd * 11.0 + vec2(0.0, uT * 1.4)) * 0.6 + vn(vP * 6.0 - uT * 0.9) * 0.4; float m = (1.0 - smoothstep(0.35, 1.0, r)) * 1.35 * n; a = smoothstep(0.28, 0.5, m); c = mix(vec3(1.0, 0.25, 0.04), vec3(1.0, 0.9, 0.35), smoothstep(0.4, 0.75, m)); }
  else if (ty < 6.5) { float s = sin(an * 3.0 + 7.0 / (r + 0.22) - uT * 6.0) * 0.5 + 0.5; a = (1.0 - smoothstep(0.55, 1.0, r)) * (0.12 + 0.5 * s * s); c = mix(c, vec3(1.0), smoothstep(0.85, 1.0, s) * 0.3 * (1.0 - r)); }
  else if (ty < 7.5) { float rr = abs(r - 0.88), seg = step(0.25, abs(fract(an / 6.2832 * 4.0 + uT * 0.25) - 0.5) * 2.0); float cr = max(smoothstep(0.035, 0.02, abs(vP.x)), smoothstep(0.035, 0.02, abs(vP.y))) * step(r, 0.24); a = max(max(smoothstep(0.075, 0.055, rr) * seg, cr), (1.0 - smoothstep(0.8, 0.84, r)) * (0.13 + 0.09 * sin(uT * 7.0))); }
  else if (ty < 8.5) { vec2 q = abs(vP); float d = length(max(q - 0.62, 0.0)) - 0.24; float ln = smoothstep(0.10, 0.07, abs(d + 0.06)); a = max(ln * 0.95, (1.0 - smoothstep(-0.02, 0.0, d)) * (0.28 + 0.12 * sin(uT * 6.0))); }
  else if (ty < 9.5) { vec2 g = floor((vP + 1.0) * 5.0); float h = h2(g + floor(uT * 4.0)); c = 0.55 + 0.45 * cos(6.2832 * (h + vec3(0.0, 0.33, 0.67))); vec2 f = abs(fract((vP + 1.0) * 5.0) - 0.5); a = (1.0 - smoothstep(0.42, 0.47, max(f.x, f.y))) * (1.0 - smoothstep(0.92, 1.0, r)) * (0.35 + 0.5 * step(0.5, h)); }
  else if (ty < 10.5) { float n = vn(vP * 3.0 + sd * 3.0); float arm = abs(sin(an * 3.0 + uT * 0.12)); float cr = smoothstep(0.12, 0.0, arm * r) + smoothstep(0.05, 0.0, abs(fract(r * 3.0) - 0.5) * arm); a = (1.0 - smoothstep(0.7, 1.0, r + n * 0.2)) * (0.34 + 0.4 * clamp(cr, 0.0, 1.0)); c = mix(c, vec3(1.0), clamp(cr, 0.0, 1.0) * 0.7); }
  else if (ty < 11.5) { float t12 = abs(fract(an / 6.2832 * 12.0 + 0.5) - 0.5) / 12.0 * 6.2832 * r; float tick = smoothstep(0.03, 0.015, t12) * smoothstep(0.78, 0.8, r) * (1.0 - smoothstep(0.9, 0.92, r)); float ringa = smoothstep(0.03, 0.015, abs(r - 0.95)); float h1 = 1.5708 - uT * 0.9 * sd, hh = 1.5708 - uT * 0.075 * sd; vec2 d1 = vec2(cos(h1), sin(h1)), d2 = vec2(cos(hh), sin(hh)); float m1 = smoothstep(0.03, 0.015, abs(vP.x * d1.y - vP.y * d1.x)) * step(0.0, dot(vP, d1)) * (1.0 - smoothstep(0.7, 0.72, r)), m2 = smoothstep(0.045, 0.03, abs(vP.x * d2.y - vP.y * d2.x)) * step(0.0, dot(vP, d2)) * (1.0 - smoothstep(0.48, 0.5, r)); a = max(max(max(tick, ringa), max(m1, m2)) * 0.9, (1.0 - smoothstep(0.93, 0.95, r)) * 0.16); }
  else if (ty < 12.5) { float w = 0.03, s1 = smoothstep(w, w * 0.4, abs(r - 0.94)), s2 = smoothstep(w, w * 0.4, abs(r - 0.76)), tri = 0.0; for (int i = 0; i < 2; i++) { float o = float(i) * 1.0472 + uT * 0.5, q = 6.2832 / 3.0, b = mod(an + o, q) - q * 0.5; tri = max(tri, smoothstep(w, w * 0.4, abs(r * cos(b) - 0.38))); } float ru = step(0.5, h2(floor(vec2(an / 6.2832 * 24.0 - uT * 0.6, r * 12.0)))) * step(0.79, r) * step(r, 0.91); a = max(max(s1, s2), max(tri * step(r, 0.77), ru * 0.8)); a = max(a, (1.0 - smoothstep(0.9, 0.95, r)) * 0.18); }
  else if (ty < 13.5) { float q = 0.0; for (int i = 0; i < 7; i++) { float t = float(i) * 0.8976 + h2(vec2(float(i), sd * 17.0)) * 0.7; vec2 d = vec2(cos(t), sin(t)); float f = dot(vP, d), w = abs(vP.x * d.y - vP.y * d.x + sin(f * 14.0 + sd * 30.0 + float(i)) * 0.035); q = max(q, smoothstep(0.045 * (1.0 - f), 0.0, w) * step(0.03, f) * step(f, 0.65 + 0.3 * h2(vec2(float(i) + 4.0, sd)))); } a = max(q, (1.0 - smoothstep(0.05, 0.16, r))) * (1.0 - smoothstep(0.6, 1.0, k)); }
  else if (ty < 14.5) { a = 1.0 - smoothstep(0.0, 1.0, r); a *= a; }
  else if (ty < 15.5) { float w = fract(r * 2.0 - uT * 1.1); a = smoothstep(0.62, 0.9, w) * (1.0 - smoothstep(0.93, 1.0, w)) * (1.0 - smoothstep(0.55, 1.0, r)) * smoothstep(0.12, 0.3, r); }
  else if (ty < 16.5) { float s = vn(vec2(an * 5.0 + uT * 4.0, r * 5.0 - uT)) ; a = smoothstep(0.45, 0.75, s) * smoothstep(0.35, 0.75, r) * (1.0 - smoothstep(0.85, 1.0, r)) * 0.55 + (1.0 - smoothstep(0.8, 1.0, r)) * 0.13; }
  else { float s = step(0.5, fract((vP.x + vP.y) * 3.0 - uT * 0.5)); a = (1.0 - smoothstep(0.94, 1.0, r)) * (0.12 + 0.22 * s) + smoothstep(0.05, 0.02, abs(r - 0.96)); }
  a *= vC.a; if (a < 0.004) discard;
#ifdef GLOW
  gl_FragColor = vec4(c * a, a * 0.7);
#else
  gl_FragColor = vec4(c * a, a);
#endif
}`;

const NUM_V = /* glsl */ `
attribute vec4 a0, a1, a2, a3, a4; uniform float uT; varying vec2 vUv; varying vec4 vC;
void main() {
  float t = uT - a0.w, k = t / a3.w; if (t < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float big = a4.x, pop = t < 0.09 ? mix(0.3, 1.0 + 0.45 * big, t / 0.09) : 1.0 + 0.45 * big * exp(-(t - 0.09) * 14.0), e = 1.0 - k;
  vec4 v = viewMatrix * vec4(a0.xyz, 1.0); v.xy += vec2(a4.y * t, (1.0 - e * e) * a4.z); float w = big > 0.9 ? sin(t * 55.0) * 0.05 * exp(-t * 7.0) : 0.0;
  vec2 q = (a1.xy + position.xy * a1.zw) * pop; v.xy += vec2(q.x - q.y * w, q.y + q.x * w); gl_Position = projectionMatrix * v; gl_Position.z = -0.9 * gl_Position.w;
  vUv = a2.xy + vec2(position.x + 0.5, 0.5 - position.y) * a2.zw; vC = vec4(a3.rgb, 1.0 - smoothstep(0.7, 1.0, k));
}`;
const BAR_V = /* glsl */ `
attribute vec4 a0, a1; varying vec2 vP; varying vec4 vB; varying float vW;
void main() { vec4 v = viewMatrix * vec4(a0.xyz, 1.0); float h = a1.w > 0.5 ? 0.21 : 0.155; v.xy += position.xy * vec2(a0.w + 0.06, h); gl_Position = projectionMatrix * v; gl_Position.z = -0.8 * gl_Position.w; vP = (position.xy + 0.5) * vec2((a0.w + 0.06) / h, 1.0); vB = a1; vW = (a0.w + 0.06) / h; }`;
const BAR_F = /* glsl */ `varying vec2 vP; varying vec4 vB; varying float vW;
void main() {
  float r = 0.5, dx = max(max(r - vP.x, vP.x - (vW - r)), 0.0), d = length(vec2(dx, vP.y - 0.5)) - r; float aa = fwidth(d); float a = 1.0 - smoothstep(-aa, aa * 0.2, d); if (a < 0.01) discard;
  float x = clamp((vP.x - 0.24) / (vW - 0.48), 0.0, 1.0), in1 = 1.0 - smoothstep(-0.26, -0.2, d); vec3 hp = vB.w > 1.5 ? vec3(1.0, 0.78, 0.12) : vB.w > 0.5 ? vec3(1.0, 0.32, 0.32) : mix(vec3(1.0, 0.28, 0.25), vec3(0.40, 0.92, 0.32), smoothstep(0.25, 0.65, vB.x)); if (vB.w < 1.5 && vB.w < 0.5 && vB.x > 0.3 && vB.x < 0.55) hp = vec3(1.0, 0.8, 0.2);
  vec3 c = vec3(0.10, 0.06, 0.16); vec3 f = x < vB.x ? hp * (0.86 + 0.3 * smoothstep(0.45, 0.62, vP.y)) : x < vB.y ? vec3(1.0, 0.95, 0.85) : vec3(0.22, 0.16, 0.30); if (x < vB.z && vP.y > 0.5) f = vec3(0.55, 0.92, 1.0); c = mix(c, f, in1); gl_FragColor = vec4(c * a, a);
}`;

// fixed-size pool of instanced quads. ring = particles live on by themselves, otherwise refilled every frame
class Pool {
  constructor(eng, n, k, vs, fs, un, o = {}) {
    this.n = n; this.k = k; this.i = 0; this.c = 0; this.ring = !!o.ring; this.from = -1; this.cnt = 0;
    const g = (this.g = new T.InstancedBufferGeometry()); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex(new T.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1));
    this.a = []; for (let i = 0; i < k; i++) { const at = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); at.setUsage(T.DynamicDrawUsage); if (this.ring && i === 1) at.array.fill(1e-4); g.setAttribute('a' + i, at); this.a.push(at); }
    if (this.ring) for (let i = 0; i < n; i++) this.a[0].array[i * 4 + 3] = -1e6; g.instanceCount = this.ring ? n : 0;
    const add = o.glow; this.m = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: un, defines: add ? { GLOW: 1 } : {}, transparent: !o.under, depthWrite: false, depthTest: o.depth !== false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: add ? T.OneFactor : T.ZeroFactor, blendDstAlpha: add ? T.OneFactor : T.OneMinusSrcAlphaFactor }));
    this.m.frustumCulled = false; this.m.matrixAutoUpdate = false; this.m.renderOrder = o.order || 10; eng.scene.add(this.m);
  }
  // returns the write offset for the next instance
  next() { if (this.ring) { const i = this.i; this.i = (i + 1) % this.n; if (this.from < 0) this.from = i; if (this.cnt < this.n) this.cnt++; return i * 4; } if (this.c >= this.n) return -1; return this.c++ * 4; }
  flush() {
    if (this.ring) { if (!this.cnt) return; const f = this.from, c = this.cnt; for (const a of this.a) { if (c >= this.n) a.clearUpdateRanges(); else if (f + c <= this.n) a.addUpdateRange(f * 4, c * 4); else { a.addUpdateRange(f * 4, (this.n - f) * 4); a.addUpdateRange(0, (f + c - this.n) * 4); } a.needsUpdate = true; } this.from = -1; this.cnt = 0; return; }
    this.g.instanceCount = this.c; this.m.visible = this.c > 0; if (this.c) for (const a of this.a) { a.clearUpdateRanges(); a.addUpdateRange(0, this.c * 4); a.needsUpdate = true; }
  }
  clear() { if (this.ring) { const A = this.a[0].array; for (let i = 0; i < this.n; i++) A[i * 4 + 3] = -1e6; for (const a of this.a) { a.clearUpdateRanges(); a.needsUpdate = true; } this.from = -1; this.cnt = 0; this.i = 0; } else this.c = 0; }
}

const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export class FxSystem {
  constructor(eng, lang = 1) {
    this.eng = eng; this.uT = { value: 0 }; this.uFloor = { value: -0.02 }; this.t = 0; this.density = 1; this.timed = []; this.beams = [];
    const tex = { uTex: { value: particleAtlas() }, uT: this.uT, uFloor: this.uFloor }, u = { uT: this.uT };
    this.matte = new Pool(eng, 1500, 6, VERT, FRAG, tex, { ring: 1, order: 20 }); this.glow = new Pool(eng, 2600, 6, VERT, FRAG, tex, { ring: 1, glow: 1, order: 24 });
    this.bm = new Pool(eng, 220, 4, BEAM_V, BEAM_F, u, { order: 21 }); this.bg = new Pool(eng, 640, 4, BEAM_V, BEAM_F, u, { glow: 1, order: 23 });
    this.dm = new Pool(eng, 260, 4, DEC_V, DEC_F, u, { under: 1, order: 1.4 }); this.dg = new Pool(eng, 200, 4, DEC_V, DEC_F, u, { under: 1, glow: 1, order: 1.6 });
    this.uTxt = { uTex: { value: null }, uT: this.uT }; this.num = new Pool(eng, 700, 5, NUM_V, FRAG, this.uTxt, { ring: 1, order: 40, depth: false }); this.bars = new Pool(eng, 220, 2, BAR_V, BAR_F, {}, { order: 38, depth: false });
    this.setLang(lang);
  }
  setLang(l) { this.lang = l; const a = textAtlas(l); this.uTxt.uTex.value?.dispose(); this.uTxt.uTex.value = a.tex; this.glyph = a.map; }
  begin(dt) { this.t += dt; if (this.t > 1800) { this.t = 0; this.clear(); } this.uT.value = this.t; for (const p of [this.bm, this.bg, this.dm, this.dg, this.bars]) p.c = 0; }
  end() {
    const D = this.timed; let w = 0; for (const d of D) { if (this.t - d.t0 < d.life) { D[w++] = d; this._dec(d); } } D.length = w;
    const B = this.beams; w = 0; for (const b of B) { const k = (this.t - b.t0) / b.life; if (k < 1) { B[w++] = b; const f = b.fade ? 1 - k * k : 1; this.beam(b.ty, b.a, b.b, b.w0 * (b.grow ? 1 - k * 0.7 : 1), b.c, { ...b, w1: b.w1 * (b.grow ? 1 - k * 0.7 : 1), a0: b.a0 * f, a1: b.a1 * f, x: k < 0.2 ? 1 - k * 5 : 0 }); } } B.length = w;
    for (const p of [this.matte, this.glow, this.bm, this.bg, this.dm, this.dg, this.num, this.bars]) p.flush();
  }
  clear() { this.matte.clear(); this.glow.clear(); this.num.clear(); this.timed.length = this.beams.length = 0; }
  // one particle. g: true = glows
  p(g, x, y, z, vx, vy, vz, life, s0, s1, c0, c1, shape, o) {
    const P = g ? this.glow : this.matte, i = P.next(), [A, B, C, D, E, F] = P.a, a = hex(c0), b = c1 ? hex(c1) : a, q = o || {};
    A.array[i] = x; A.array[i + 1] = y; A.array[i + 2] = z; A.array[i + 3] = this.t + (q.wait || 0); B.array[i] = vx; B.array[i + 1] = vy; B.array[i + 2] = vz; B.array[i + 3] = life;
    C.array[i] = s0; C.array[i + 1] = s1; C.array[i + 2] = shape; C.array[i + 3] = q.rot ?? 0; D.array[i] = a[0]; D.array[i + 1] = a[1]; D.array[i + 2] = a[2]; D.array[i + 3] = q.a ?? 1;
    E.array[i] = b[0]; E.array[i + 1] = b[1]; E.array[i + 2] = b[2]; E.array[i + 3] = q.g ?? 0; F.array[i] = q.drag ?? 0; F.array[i + 1] = q.spin ?? 0; F.array[i + 2] = q.st ?? 0; F.array[i + 3] = q.in ?? 0.04;
  }
  // a beam for this frame. a, b: points; w: width
  beam(ty, a, b, w, c, o = {}) { const P = ty === BM.rainbow || ty === BM.dark || o.matte ? this.bm : this.bg, i = P.next(); if (i < 0) return; const [A, B, C, D] = P.a, h = hex(c); A.array[i] = a[0]; A.array[i + 1] = a[1]; A.array[i + 2] = a[2]; A.array[i + 3] = w; B.array[i] = b[0]; B.array[i + 1] = b[1]; B.array[i + 2] = b[2]; B.array[i + 3] = o.w1 ?? w; C.array[i] = h[0]; C.array[i + 1] = h[1]; C.array[i + 2] = h[2]; C.array[i + 3] = ty; D.array[i] = o.a0 ?? 1; D.array[i + 1] = o.a1 ?? 1; D.array[i + 2] = o.seed ?? 0; D.array[i + 3] = o.x ?? 0; }
  beamFor(life, ty, a, b, w, c, o = {}) { if (this.beams.length < 260) this.beams.push({ ty, a, b, w0: w, w1: o.w1 ?? w, c, life, t0: this.t, a0: o.a0 ?? 1, a1: o.a1 ?? 1, fade: 1, grow: o.grow ?? 1, matte: o.matte }); }
  _dec(d) { const P = d.glow ? this.dg : this.dm, i = P.next(); if (i < 0) return; const [A, B, C, D] = P.a, h = hex(d.c); A.array[i] = d.x; A.array[i + 1] = d.y; A.array[i + 2] = d.z; A.array[i + 3] = d.r; B.array[i] = h[0]; B.array[i + 1] = h[1]; B.array[i + 2] = h[2]; B.array[i + 3] = d.a; C.array[i] = d.t0; C.array[i + 1] = d.life < 1e8 ? d.life : 0; C.array[i + 2] = d.rot; C.array[i + 3] = d.ty; D.array[i] = d.seed; }
  // ground mark for this frame, or for o.life seconds
  decal(ty, x, z, r, c, o = {}) { const d = { ty, x, y: o.y ?? 0.02, z, r, c, a: o.a ?? 1, rot: o.rot ?? 0, seed: o.seed ?? 0.37, glow: o.glow, t0: this.t, life: o.life || 1e9 }; if (o.life) { if (this.timed.length < 200) this.timed.push(d); } else { d.t0 = 0; this._dec(d); } }
  bar(x, y, z, w, hp, lag, shield, kind) { const i = this.bars.next(); if (i < 0) return; const [A, B] = this.bars.a; A.array[i] = x; A.array[i + 1] = y; A.array[i + 2] = z; A.array[i + 3] = w; B.array[i] = hp; B.array[i + 1] = lag; B.array[i + 2] = shield; B.array[i + 3] = kind; }
  _glyph(x, y, z, ox, oy, w, h, uv, c, life, big, vx, rise) { const P = this.num, i = P.next(), [A, B, C, D, E] = P.a; A.array[i] = x; A.array[i + 1] = y; A.array[i + 2] = z; A.array[i + 3] = this.t; B.array[i] = ox; B.array[i + 1] = oy; B.array[i + 2] = w; B.array[i + 3] = h; C.array[i] = uv[0]; C.array[i + 1] = uv[1]; C.array[i + 2] = uv[2]; C.array[i + 3] = uv[3]; D.array[i] = c[0]; D.array[i + 1] = c[1]; D.array[i + 2] = c[2]; D.array[i + 3] = life; E.array[i] = big; E.array[i + 1] = vx; E.array[i + 2] = rise; }
  number(x, y, z, v, c, size = 0.4, o = {}) {
    const n = Math.round(v); let s = o.pre || ''; s += n < 10000 ? n : n < 1e6 ? (n / 1e3).toFixed(n < 1e5 ? 1 : 0) + 'K' : (n / 1e6).toFixed(1) + 'M'; if (o.post) s += o.post;
    let W = 0; for (const ch of s) W += (this.glyph[ch]?.adv ?? 0.5) * size; let X = -W / 2; const h = hex(c), vx = o.vx ?? rnd(-0.35, 0.35); for (const ch of s) { const g = this.glyph[ch]; if (!g) continue; const a = g.adv * size; this._glyph(x, y, z, X + a / 2, 0, g[4] * size, size, g, h, o.life ?? 0.75, o.big ?? 0, vx, o.rise ?? 0.75); X += a; }
  }
  word(x, y, z, key, c, size = 0.5, o = {}) { const g = this.glyph[key]; if (g) this._glyph(x, y, z, 0, 0, g[4] * size, size, g, hex(c), o.life ?? 1.1, o.big ?? 1, 0, o.rise ?? 0.7); }

  // ---- ready-made moments ------------------------------------------------------
  // n scaled by the quality setting, never less than one
  N(n) { return Math.max(1, Math.round(n * this.density)); }
  ringOf(n, f) { n = this.N(n); for (let i = 0; i < n; i++) f((i / n) * TAU + rnd(0.4), i, n); }
  sparks(x, y, z, n, c, c2, sp = 3, o = {}) { this.ringOf(n, (a) => { const v = rnd(0.35, 1) * sp, u = rnd(-0.1, 0.9); this.p(1, x, y, z, Math.sin(a) * v, u * sp, Math.cos(a) * v, rnd(0.22, 0.5), rnd(0.06, 0.12) * (o.s || 1), 0.02, c, c2 || c, SH.streak, { st: 0.45, drag: 2.5, g: o.g ?? 5 }); }); }
  glowBall(x, y, z, s, c, life = 0.2, a = 1) { this.p(1, x, y, z, 0, 0, 0, life, s, s * 1.5, c, c, SH.glow, { a, in: 0.01 }); }
  poof(x, y, z, c, s = 1, n = 6) { this.ringOf(n, (a, i) => { const v = rnd(0.5, 1.3) * s; this.p(0, x + Math.sin(a) * 0.08 * s, y + rnd(0.1) * s, z + Math.cos(a) * 0.08 * s, Math.sin(a) * v, rnd(0.2, 1) * s, Math.cos(a) * v, rnd(0.35, 0.65), rnd(0.18, 0.3) * s, rnd(0.34, 0.5) * s, c, c, i % 2 ? SH.puff : SH.puff2, { drag: 4, rot: rnd(TAU), spin: rnd(-1.5, 1.5), a: 0.92 }); }); }
  smoke(x, y, z, s = 1, c = '#4a4260') { this.p(0, x, y, z, rnd(-0.2, 0.2), rnd(0.5, 0.9), rnd(-0.2, 0.2), rnd(0.8, 1.3), 0.25 * s, 0.7 * s, c, c, SH.smoke, { drag: 0.8, rot: rnd(TAU), spin: rnd(-0.6, 0.6), a: 0.6, in: 0.15 }); }
  crumbs(x, y, z, n, c, sp = 2.4, s = 1) { this.ringOf(n, (a) => { const v = rnd(0.4, 1) * sp; this.p(0, x, y, z, Math.sin(a) * v, rnd(1.5, 3.6), Math.cos(a) * v, rnd(0.7, 1.2), rnd(0.09, 0.17) * s, 0.06 * s, c, c, SH.chunk, { g: 11, rot: rnd(TAU), spin: rnd(-9, 9), drag: 0.6 }); }); }
  burst(shape, x, y, z, n, c, sp = 2, s = 0.2, o = {}) { const L = Array.isArray(c[0]) || c[0]?.length > 3 ? c : [c]; this.ringOf(n, (a, i) => { const v = rnd(0.4, 1) * sp, k = L[i % L.length]; this.p(o.glow, x, y, z, Math.sin(a) * v, rnd(o.up ?? 1, (o.up ?? 1) * 2.4), Math.cos(a) * v, rnd(0.6, 1.1) * (o.life || 1), s * rnd(0.7, 1.2), s * (o.end ?? 0.5), k, k, shape, { g: o.g ?? 5, drag: o.drag ?? 1, rot: rnd(TAU), spin: rnd(-6, 6), wait: o.wait }); }); }
  shockRing(x, z, r, c = '#ffffff', life = 0.45, a = 0.9) { this.decal(DC.wave, x, z, r, c, { life, a, glow: 1 }); }
  explosion(x, y, z, r, o = {}) {
    const big = r > 1.2, hot = o.c || '#ff9a2e', k = clamp(r, 0.5, 2.2); this.p(1, x, y + 0.2, z, 0, 0, 0, big ? 0.26 : 0.18, k * 1.3, k * 2.2, '#ffd890', hot, SH.glow, { in: 0.01, a: 0.85 }); this.p(0, x, y + 0.25, z, 0, 0.2, 0, big ? 0.24 : 0.16, k * 0.9, k * 1.9, '#ffd84a', hot, SH.pow, { rot: rnd(TAU), in: 0.01 });
    this.shockRing(x, z, k * 1.5, '#fff0c0', big ? 0.55 : 0.36); if (!o.clean) this.decal(DC.scorch, x, z, k * 0.8, '#1a1020', { life: 4, a: 0.5, seed: rnd(), rot: rnd(TAU) });
    this.ringOf(big ? 12 : 6, (a, i) => { const v = rnd(0.8, 2) * k; this.p(0, x, y + 0.12, z, Math.sin(a) * v, rnd(0.4, 1.8) * k * 0.7, Math.cos(a) * v, rnd(0.45, 0.85), 0.3 * k, 0.6 * k, i % 3 ? hot : '#ffe2a0', '#5a4a62', i % 2 ? SH.puff : SH.puff2, { drag: 3.4, rot: rnd(TAU), spin: rnd(-1.5, 1.5) }); });
    this.sparks(x, y + 0.2, z, big ? 18 : 8, '#fff2a0', hot, 3.6 * Math.sqrt(k)); this.crumbs(x, y + 0.1, z, big ? 9 : 4, o.dirt || '#6a4a3a', 2.2 * Math.sqrt(k), big ? 1.3 : 1);
  }
  coins(x, y, z, n) { this.ringOf(n, (a) => { const v = rnd(0.4, 1.3); this.p(0, x, y + 0.2, z, Math.sin(a) * v, rnd(2.6, 4.2), Math.cos(a) * v, rnd(0.55, 0.85), 0.17, 0.13, '#ffcf2e', '#ffcf2e', SH.coin, { g: 10, rot: rnd(TAU), spin: rnd(-7, 7) }); }); }
  confetti(x, y, z, n, sp = 4) { const C = ['#ff4a6a', '#ffd23a', '#4ae07a', '#3ac8ff', '#b06aff', '#ff8ae0']; this.ringOf(n, (a, i) => { const v = rnd(0.3, 1) * sp; this.p(0, x, y, z, Math.sin(a) * v, rnd(2, 6), Math.cos(a) * v, rnd(1.4, 2.6), rnd(0.12, 0.2), 0.1, C[i % 6], C[i % 6], SH.confetti, { g: 3.4, drag: 1.4, rot: rnd(TAU), spin: rnd(-12, 12) }); }); }
  // jagged lightning through a list of points
  lightning(pts, c = '#ffe95a', w = 0.16, life = 0.24, jag = 0.22) {
    for (let i = 0; i < pts.length - 1; i++) {
      let L = [pts[i], pts[i + 1]], q = jag * Math.min(1.6, Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2])); for (let k = 0; k < 3; k++) { const N = [L[0]]; for (let j = 1; j < L.length; j++) { const a = L[j - 1], b = L[j]; N.push([(a[0] + b[0]) / 2 + rnd(-q, q), (a[1] + b[1]) / 2 + rnd(-q, q) * 0.8, (a[2] + b[2]) / 2 + rnd(-q, q)], b); } L = N; q *= 0.5; }
      for (let j = 1; j < L.length; j++) this.beamFor(life, BM.laser, L[j - 1], L[j], w, c); if (this.density > 0.7 && Math.random() < 0.6) { const m = L[3], e = [m[0] + rnd(-0.5, 0.5), m[1] + rnd(-0.4, 0.3), m[2] + rnd(-0.5, 0.5)]; this.beamFor(life * 0.7, BM.laser, m, e, w * 0.5, c, { a1: 0 }); }
    }
  }
}
