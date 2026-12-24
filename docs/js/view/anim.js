// How everybody moves. Nothing is recorded: every pose is worked out each frame from what the body is doing.
// Hands and feet are told where to be, elbows and knees follow (gfx/limbs.js); what hangs loose is on springs (feel).
import { auto, flap } from '../gfx/auto.js';
import { clamp, lerp, smooth, damp, TAU } from '../core/util.js';

const { sin, cos, asin, atan2, abs, max, min, PI, exp, floor, tanh } = Math;
const hash = (n) => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - floor(x); };
const EYES = ['', '2', '3', '4', '5', '6'].map((n) => ['eye' + n + 'L', 'eye' + n + 'R', 'lid' + n + 'L', 'lid' + n + 'R']);

// ---- the face --------------------------------------------------------------------------------------------------
// Eyes dart and then rest, and the head comes after them. Gives [eyes across, eyes up, head across, head up]
const G4 = [0, 0, 0, 0];
export function gaze(t, s, every = 2.1) {
  const q = t / every + s * 7.3, c = floor(q), u = (q - c) * every, at = (k, j) => (hash(k * 2.3 + s) < 0.4 ? 0 : hash(k * 1.7 + s * 3.1 + j * 9.7) * 2 - 1), e = smooth(0, 0.08, u), h = smooth(0.05, 0.55, u), x0 = at(c - 1, 0), x1 = at(c, 0), y0 = at(c - 1, 1), y1 = at(c, 1);
  G4[2] = lerp(x0, x1, h) * 0.3; G4[3] = lerp(y0, y1, h) * 0.1; G4[0] = lerp(x0, x1, e) * 0.52 - G4[2] * 0.9; G4[1] = lerp(y0, y1, e) * 0.2 - G4[3] * 0.8; return G4;
}
// a blink: quick to shut, slower to open, sometimes twice
const wink = (u) => (u < 0 || u > 0.24 ? 0 : u < 0.06 ? u / 0.06 : u < 0.1 ? 1 : 1 - smooth(0.1, 0.24, u));
export const blink = (t, s) => { const q = t / 3.3 + s * 1.7, c = floor(q), u = (q - c) * 3.3 - hash(c + s) * 2; return max(wink(u), hash(c * 3 + s) > 0.72 ? wink(u - 0.3) : 0); };
// an eyelid turns around the axis of its own eye, which looks a little to the side
const lid = (p, i, r, yaw) => { if (i === undefined || !r) return; const c = cos(r), q = sin(r), a = cos(yaw), b = sin(yaw); p.rot(i, asin(q * a), atan2(a * b * (c - 1), b * b + a * a * c), atan2(-q * b, c)); };
const NOLID = [1.38, 0, 0];
// shut 0..1, wide 0..1, mood -1 afraid .. 1 angry, lx ly where to look
export function eyes(p, v, t, s, { shut = 0, wide = 0, lx = null, ly = 0, mood = 0 } = {}) {
  const b = v.b, [R, yaw, r0] = v.model.h.lid || NOLID, g = lx === null ? gaze(t, s) : null, x = g ? g[0] : lx, y = g ? g[1] : ly, m = wide > 0.3 ? 0 : mood > 0 ? mood * 0.13 : -mood * 0.1;
  for (let i = 0; i < 6; i++) { const [a, c, d, e] = EYES[i]; if (b[a] === undefined) { if (i) break; continue; } const k = max(shut, m, blink(t + i * 0.7, s + i * 0.37)); p.rot(b[a], -y, x).rot(b[c], -y, x); if (b[d] !== undefined) { const r = r0 * min(1, k * 7) + (R - r0) * k; lid(p, b[d], r, yaw); lid(p, b[e], r, -yaw); } else if (k > 0) p.scl(b[a], 1, 1 - k * 0.9, 1).scl(b[c], 1, 1 - k * 0.9, 1); }
  if (b.browL !== undefined) { const up = wide * 0.018 - max(0, mood) * 0.012 + y * 0.03 - shut * 0.008, r = mood * 0.32 - wide * 0.12; p.mov(b.browL, 0, up, 0).rot(b.browL, 0, 0, r).mov(b.browR, 0, up, 0).rot(b.browR, 0, 0, -r); }
}

// ---- what hangs loose ------------------------------------------------------------------------------------------
// Every figure carries two sets of springs, a slack one for ears, tails and capes and a tight one for hats and bellies. They feel how the head is thrown about.
const spring = (S, i, k, c, dt, kick) => { let x = S[i], u = S[i + 1] - kick; const n = dt > 0.02 ? 2 : 1, h = dt / n; for (let j = 0; j < n; j++) { u += (-k * x - c * u) * h; x += u * h; } S[i] = x > 1 ? 1 : x < -1 ? -1 : x; S[i + 1] = u > 20 ? 20 : u < -20 ? -20 : u; };
export function feel(M, x, y, z, yaw, dt) {
  const K = (M.K ||= { x, y, z, yaw, vx: 0, vy: 0, vz: 0, vr: 0, s: new Float32Array(12), f: 0, u: 0, r: 0, F: 0, U: 0, R: 0 }); if (dt <= 0.0005) return K; const dx = x - K.x, dy = y - K.y, dz = z - K.z; let dr = yaw - K.yaw; dr -= Math.round(dr / TAU) * TAU; K.x = x; K.y = y; K.z = z; K.yaw = yaw;
  if (abs(dx) + abs(dz) > 0.6 || abs(dy) > 0.6) { K.vx = K.vy = K.vz = 0; return K; } const q = min(1, dt * 30), vx = lerp(K.vx, dx / dt, q), vy = lerp(K.vy, dy / dt, q), vz = lerp(K.vz, dz / dt, q), vr = lerp(K.vr, dr / dt, q), ax = vx - K.vx, ay = vy - K.vy, az = vz - K.vz, ar = vr - K.vr; K.vx = vx; K.vy = vy; K.vz = vz; K.vr = vr;
  const S = K.s, cy = cos(yaw), sy = sin(yaw), f = ax * sy + az * cy, r = ax * cy - az * sy + ar * 0.12; spring(S, 0, 95, 6.5, dt, f * 5); spring(S, 2, 95, 6.5, dt, ay * 5); spring(S, 4, 95, 6.5, dt, r * 5); spring(S, 6, 300, 13, dt, f * 5); spring(S, 8, 300, 13, dt, ay * 5); spring(S, 10, 300, 13, dt, r * 5);
  K.f = S[0]; K.u = S[2]; K.r = S[4]; K.F = S[6]; K.U = S[8]; K.R = S[10]; return K; // f u r: thrown forward, up, to the left. Small letters slack, big ones tight
}
const NONE = { f: 0, u: 0, r: 0, F: 0, U: 0, R: 0 }, TAILS = ['tail1', 'tail2', 'tail3'];
export const tail = (p, b, t, s, a = 0.25, sp = 2.2, up = 0, K = NONE) => { if (b.tail1 === undefined) return; for (let i = 0; i < 3; i++) p.rot(b[TAILS[i]], up * 0.3 + sin(t * sp * 0.7 + s - i * 0.7) * a * 0.32 - K.u * (0.35 + i * 0.2), sin(t * sp + s - i * 0.8) * a + K.r * (0.4 + i * 0.25)); };
export const cape = (p, b, t, s, w = 0, K = NONE) => { if (b.cape1 === undefined) return; p.rot(b.cape1, max(-0.05, 0.06 + w * 0.55 + sin(t * 2.6 + s) * 0.05 - K.f * 0.6 - K.u * 0.45), sin(t * 1.7 + s) * 0.06, sin(t * 2.1 + s) * 0.03 + K.r * 0.35).rot(b.cape2, max(-0.12, 0.08 + w * 0.3 + sin(t * 2.6 + s - 0.9) * 0.1 - K.f * 0.7 - K.u * 0.6), sin(t * 1.7 + s - 0.8) * 0.08, K.r * 0.4); };
export const ears = (p, b, t, s, down = 0, K = NONE) => { if (b.earL === undefined) return; const c = floor(t * 0.37 + s), u = (t * 0.37 + s - c) / 0.37, k = u < 0.45 ? sin((u / 0.45) * PI * 3) * (1 - u / 0.45) * 0.34 : 0, l = hash(c + s) > 0.5, x = down * 0.5 + sin(t * 2 + s) * 0.03 + K.f * 0.75, z = down * 0.7 + K.u * 0.5; p.rot(b.earL, x, 0, -z + K.r * 0.5 + (l ? k : 0)).rot(b.earR, x, 0, z + K.r * 0.5 + (l ? 0 : -k)); };
const hat = (p, b, t, s, K, k = 1) => { if (b.hat === undefined) return; p.rot(b.hat, (sin(t * 1.4 + s) * 0.02 + K.F * 0.3) * k, 0, (sin(t * 1.1 + s) * 0.02 + K.R * 0.3) * k).mov(b.hat, 0, clamp(-K.U * 0.07, -0.004, 0.09) * k, 0); };

// ---- key poses -------------------------------------------------------------------------------------------------
// A pose: b h turn body and head, m moves the body over its feet, L R where the hands go [x, y, z, turn], l r the feet, o lifts everything, q stretches, j opens the mouth, w turns the weapon, t the hat, e ears back, z shuts the eyes
const X = { e: 0, z: 0 };
function add(p, b, P, k) {
  if (!P || !k) return; const { b: B, h, m, L, R, l, r, o, w } = P;
  if (B) p.rot(b.body, B[0] * k, B[1] * k, B[2] * k); if (h) p.rot(b.head, h[0] * k, h[1] * k, h[2] * k); if (m) p.mov(b.body, m[0] * k, m[1] * k, m[2] * k); if (o) p.mov(0, o[0] * k, o[1] * k, o[2] * k); if (w) p.rot(b.wpn, w[0] * k, w[1] * k, w[2] * k);
  if (L) hand(p, 0, L, k); if (R) hand(p, 1, R, k); if (l) hand(p, 2, l, k); if (r) hand(p, 3, r, k); if (P.q) { const y = 1 + P.q * k, x = 1 - P.q * k * 0.5; p.scl(0, x, y, x); } if (P.j) p.rot(b.jaw, P.j * k); if (P.t) p.mov(b.hat, 0, P.t * k, 0).rot(b.hat, -P.t * k * 2); if (P.e) X.e += P.e * k; if (P.z) X.z += P.z * k;
}
const hand = (p, i, q, k) => p.reach(i, q[0] * k, q[1] * k, q[2] * k, (q[3] || 0) * k, (q[4] || 0) * k, (q[5] || 0) * k);
const flip = (q) => q && [-q[0], q[1], q[2], q[3] || 0, -(q[4] || 0), -(q[5] || 0)], both = (R, o = {}) => ({ ...o, R, L: flip(R) });
// the other way round: for whoever holds things in the left hand
export const mirror = (P) => ({ ...P, R: flip(P.L), L: flip(P.R), l: flip(P.r), r: flip(P.l), ...(P.b && { b: [P.b[0], -P.b[1], -P.b[2]] }), ...(P.h && { h: [P.h[0], -P.h[1], -P.h[2]] }), ...(P.m && { m: [-P.m[0], P.m[1], P.m[2]] }) });
// how one gets from pose to pose: 0 softly, 1 thrown (fast, then braked), 2 gathering speed
const EASE = [(q) => q * q * (3 - 2 * q), (q) => 1 - (1 - q) ** 3, (q) => q * q];
// K: [time, pose, ease][]
export function play(p, b, K, t, k = 1) {
  const n = K.length; if (t <= K[0][0]) return add(p, b, K[0][1], k); if (t >= K[n - 1][0]) return add(p, b, K[n - 1][1], k); let i = 1; while (K[i][0] < t) i++; const A = K[i - 1], B = K[i], q = EASE[B[2] || 0]((t - A[0]) / (B[0] - A[0])); add(p, b, A[1], (1 - q) * k); add(p, b, B[1], q * k);
}

// ---- ways to get along -----------------------------------------------------------------------------------------
// g: w how far the legs are (TAU is two steps), a how much it is moving 0..1, run 0..1, S how long a step is, in the size of the model
const W0 = { w: 0, a: 0, run: 0, S: 0.24 };
// one foot: on the ground it goes back with the ground, heel first and toes last, then it swings to the front
function foot(p, k, c, S, lift, a, duty, x = 0) {
  c -= floor(c); let z, y = 0, r; if (c < duty) { const u = c / duty; z = S * (0.5 - u); r = u < 0.14 ? -(1 - u / 0.14) * 0.38 : u > 0.62 ? ((u - 0.62) / 0.38) ** 1.4 * 0.75 : 0; y = u > 0.62 ? ((u - 0.62) / 0.38) * 0.022 : 0; } else { const u = (c - duty) / (1 - duty), e = u * u * (3 - 2 * u); z = S * (e - 0.5); y = lift * sin(PI * u ** 0.8) + 0.022 * (1 - u) ** 2; r = lerp(0.75, -0.38, u ** 0.7); }
  p.reach(k, x * a, y * a, z * a, r * a, 0, 0);
}
const KNOCK = (p, b, i, x) => p.rot(b[i], x);
export const MOVE = {
  walk(p, v, g, t, s, m, K) {
    const b = v.b, { w, a, run } = g, h = m.heavy || 0, c = w / TAU, sn = m.sneak ? 1 : 0, st = m.stiff ? 1 : 0, S = g.S * lerp(1, 1.25, run), q = cos(w), k = sin(w), duty = lerp(0.58, 0.4, run), lift = lerp(0.055, 0.1, run) * (1 + sn * 0.5) * (1 + h * 0.15), dy = cos(w * 2), A = lerp(0.016, 0.034, run) * (1 + h * 0.5);
    foot(p, 2, c, S, lift, a, duty, -0.012); foot(p, 3, c + 0.5, S, lift, a, duty, 0.012); const bob = lerp(-dy, dy, run) * A - lerp(0.012, 0.02, run) - sn * 0.03 - h * max(0, dy) ** 3 * 0.018; // walking the body is lowest when both feet stand, running when one foot does
    p.mov(0, 0, run * a * max(0, -cos(w * 2 + 0.5)) * 0.035, 0).mov(b.body, k * (0.016 + h * 0.014) * a, bob * a, 0).rot(b.body, (lerp(0.05, 0.2, run) + (m.lean || 0) + sn * 0.28) * a + dy * 0.02 * a, q * (0.12 + run * 0.08 + st * 0.05) * a, -k * (0.05 + h * 0.06 + st * 0.05) * a);
    const br = sin(t * 2.3 + s); p.scl(b.body, 1 + br * 0.006 * (1 - a), 1 + br * 0.014 * (1 - a) + (h ? (0.5 - dy * 0.5) * 0.03 * a - 0.015 * a : 0), 1 + br * 0.006 * (1 - a)); p.rot(b.head, -(lerp(0.04, 0.15, run) + sn * 0.24) * a + cos(w * 2 - 0.9) * (0.03 + h * 0.03) * a + K.U * 0.12, -q * (0.1 + run * 0.06) * a + K.R * 0.1, k * (0.03 + st * 0.05) * a);
    const n = 0.09 + run * 0.06, qr = cos(w - 0.35), up = (x) => 0.02 + max(0, x) * (0.05 + run * 0.05) + run * 0.05;
    if (m.reach) { const e = sin(t * 3 + s) * 0.02; p.reach(1, 0.05, 0.13 + e + qr * 0.02 * a, 0.16, -0.5 + e * 3, 0, 0.1).reach(0, -0.05, 0.1 - e - qr * 0.02 * a, 0.17, -0.35 - e * 3, 0, -0.1).rot(b.head, 0, 0, 0.18 + sin(t * 1.1 + s) * 0.08); }
    else if (m.guard) p.reach(0, -0.05, 0.05 + br * 0.004, 0.08).reach(1, 0, up(-qr) * a * 0.6, qr * n * 0.6 * a, -qr * 0.2 * a); else if (sn) p.reach(0, -0.08, 0.13 + k * 0.02 * a, 0.09, -0.7, 0, 0.2).reach(1, 0.08, 0.13 - k * 0.02 * a, 0.09, -0.7, 0, -0.2);
    else p.reach(1, 0.02 * run * a, up(qr) * a + br * 0.003, qr * n * a, -qr * 0.35 * a).reach(0, -0.02 * run * a, up(-qr) * a + br * 0.003, -qr * n * a, qr * 0.35 * a);
    if (m.wob) p.scl(0, 1 + k * 0.05 * a, 1 - k * 0.05 * a, 1 + k * 0.05 * a); if (m.squash) { const z = dy * 0.07 * a; p.scl(0, 1 + z, 1 - z, 1 + z); } KNOCK(p, b, 'jaw', 0.04 + max(0, dy) * 0.08 * a - K.U * 0.2);
  },
  hop(p, v, g, t, s, m, K) {
    const b = v.b, a = g.a, c = g.w / TAU, u = c - floor(c), G = 0.3, air = u < G ? 0 : (u - G) / (1 - G), y = 4 * air * (1 - air), l = u < G ? sin((u / G) * PI) : 0, up = air > 0 ? smooth(0, 0.4, air) * (1 - smooth(0.6, 1, air)) : 0, rise = air > 0 ? 1 - 2 * air : 0;
    p.mov(0, 0, y * 0.17 * a, 0).scl(0, 1 + l * 0.15 * a - y * 0.05 * a, 1 - l * 0.2 * a + abs(rise) * (air > 0 ? 0.1 : 0) * a, 1 + l * 0.15 * a - y * 0.05 * a).rot(b.body, (-rise * 0.16 + l * 0.12) * a, 0, sin(g.w * 0.5) * 0.06 * a).rot(b.head, (rise * 0.12 - l * 0.08) * a + K.U * 0.12, 0, 0);
    p.reach(2, 0, up * 0.045 * a, (-rise * 0.05 + up * 0.02) * a, rise * 0.6 * a).reach(3, 0, up * 0.045 * a, (-rise * 0.05 + up * 0.02) * a, rise * 0.6 * a); const hy = (-rise * 0.03 + up * 0.13 - l * 0.02) * a + K.u * -0.06, hx = up * 0.05 * a; p.reach(0, hx, hy, -l * 0.05 * a, 0, 0, hy * 2).reach(1, -hx, hy, -l * 0.05 * a, 0, 0, -hy * 2); if (b.wgL !== undefined) flap(p, v, t, 9, 0.7 * a * (0.3 + y), 0.1); KNOCK(p, b, 'jaw', y * 0.2 * a);
  },
  float(p, v, g, t, s, m, K) {
    const b = v.b, a = g.a; p.mov(0, 0, sin(t * 2.1 + s) * 0.045 + 0.05, 0).rot(b.body, 0.18 * a + sin(t * 1.6 + s) * 0.05, sin(t * 0.9 + s) * 0.12, sin(t * 1.25 + s) * 0.07 + K.r * 0.1).rot(b.head, sin(t * 1.4 + s) * 0.06 - 0.1 * a, sin(t * 0.8 + s) * 0.15, 0);
    const h = (k, x) => { const q = t * 2.4 + s + x; p.reach(k, (k ? -1 : 1) * (0.02 + sin(q * 0.5) * 0.02), 0.05 + sin(q) * 0.035, 0.05 + cos(q) * 0.02 - 0.06 * a, -0.3 + sin(q - 0.6) * 0.25, 0, (k ? -1 : 1) * 0.2); }; h(0, 0); h(1, 1.4); dangle(p, t, s, a); tail(p, b, t, s, 0.35, 2.6, 0, K);
  },
  fly(p, v, g, t, s, m, K) {
    const b = v.b, a = g.a, w = m.flap || 8, big = w < 9, f = (t + s) * w * TAU; flap(p, v, t + s, w, big ? 0.68 : 0.8, big ? 0.14 : 0.25); const q = big ? sin(f - 0.9) * 0.034 : 0; p.mov(0, 0, sin(t * 2.6 + s) * 0.035 - q, 0).rot(b.body, 0.24 * a + sin(t * 1.9 + s) * 0.05 + q * 1.4, sin(t * 1.1 + s) * 0.1, sin(t * 1.5 + s) * 0.08 + K.r * 0.15);
    p.rot(b.head, -0.2 * a + sin(t * 1.7 + s) * 0.05 - q * 1.2, sin(t * 0.9 + s) * 0.18, 0); const e = sin(t * 2.6 + s) * 0.02; p.reach(0, 0, 0.02 + e, -0.03 * a, 0.2).reach(1, 0, 0.02 - e, -0.03 * a, 0.2); dangle(p, t, s, a); tail(p, b, t, s, 0.3, 3, 0.2, K);
  },
  dragon(p, v, g, t, s, m, K) {
    const b = v.b, w = (m.flap || 3) * 0.42, q = sin((t + s) * w * TAU - 0.8); flap(p, v, t + s, w, 0.55, 0.1); if (m.heavy) MOVE.walk(p, v, g, t, s, { heavy: 1.2 }, K); else { p.mov(0, 0, -q * 0.05 + 0.04, 0).rot(b.body, 0.06 + q * 0.03, sin(t * 0.8 + s) * 0.06, sin(t * 0.9 + s) * 0.05); dangle(p, t, s, g.a); }
    p.rot(b.neck, -0.06 + sin(t * 1.5 + s) * 0.09, sin(t * 0.7 + s) * 0.14).rot(b.head, 0.08 + sin(t * 1.5 + s - 0.8) * 0.08, sin(t * 0.7 + s - 0.5) * 0.12).rot(b.jaw, 0.06 + max(0, sin(t * 1.1 + s)) * 0.1); tail(p, b, t, s, 0.3, 2, 0, K);
  },
  glide(p, v, g, t, s, m, K) { const b = v.b, a = g.a, e = sin(t * 1.4 + s); p.mov(0, 0, e * 0.06, 0).rot(b.body, 0.34 * a, sin(t * 0.7 + s) * 0.08, sin(t * 0.9 + s) * 0.12 + K.r * 0.2).rot(b.head, -0.3 * a, sin(t * 0.6 + s) * 0.2, 0).reach(0, 0.07, 0.13 + e * 0.02, -0.03, 0, 0, 0.6).reach(1, -0.07, 0.13 + e * 0.02, -0.03, 0, 0, -0.6); dangle(p, t, s, 1); cape(p, b, t * 1.6, s, 0.9, K); },
  roll(p, v, g, t, s, m) { const b = v.b, a = g.a, f = g.roll || 0, q = sin(f * 1.2); p.rot(b.ox_w, f % TAU).mov(0, 0, abs(q) * 0.02 * a, 0).rot(b.body, 0.1 * a, 0, sin(t * 6 + s) * 0.05 * a).rot(b.head, -0.1 * a, 0, sin(t * 6 + s - 0.5) * 0.05 * a); for (const k of [0, 1]) { const r = f * 1.5 + k * 2; p.reach(k, (k ? -1 : 1) * 0.04 * a, (0.08 + sin(r) * 0.06) * a, cos(r) * 0.06 * a, sin(r) * 0.4 * a, 0, (k ? -1 : 1) * 0.4 * a); } },
  tumble(p, v, g) { const b = v.b; p.rot(b.body, (g.roll || 0) % TAU).mov(0, 0, abs(sin((g.roll || 0) * 0.5)) * 0.05 * g.a, 0).reach(0, 0.05, 0.1, 0, 0, 0, 0.5).reach(1, -0.05, 0.1, 0, 0, 0, -0.5); },
  crawl(p, v, g, t, s, m) { const b = v.b, a = g.a, w = g.w; for (let i = 0; i < 4; i++) for (const [n, k] of [['L', 1], ['R', -1]]) { const q = w + (i % 2 ? PI : 0) + (k > 0 ? 0 : PI) + i * 0.35, up = max(0, cos(q)) ** 0.8 * a; p.rot(b['leg' + i + n], 0, sin(q) * 0.42 * a * k * -1, up * 0.42 * k).rot(b['kne' + i + n], 0, 0, -up * 0.5 * k); } p.mov(b.body, 0, sin(w * 2) * 0.012 * a + sin(t * 2 + s) * 0.006, 0).rot(b.body, sin(w * 2 + 1) * 0.02 * a, sin(w) * 0.05 * a, sin(w) * 0.03 * a).rot(b.head, sin(t * 2.4 + s) * 0.05, sin(t + s) * 0.12, 0).rot(b.tail1, sin(t * 2 + s) * 0.06); },
  blob(p, v, g, t, s, m, K) {
    const b = v.b, a = g.a, w = g.w, c = w / TAU, u = c - floor(c), up = sin(PI * clamp((u - 0.35) / 0.65)), l = u < 0.35 ? sin((u / 0.35) * PI) : 0, i = sin(t * 2.6 + s) * 0.025, k = (up * 0.13 - l * 0.17) * a + i, f = (u < 0.35 ? 0 : 0.5 - (u - 0.35) / 0.65) * a; // it gathers itself, throws itself forward and spreads out where it lands
    p.scl(0, 1 - k * 0.6, 1 + k, 1 - k * 0.6).mov(0, 0, up * 0.07 * a, 0).rot(b.body, -f * 0.35 + l * 0.05 * a, 0, sin(w * 0.5) * 0.07 * a + K.R * 0.1).rot(b.head, f * 0.2 + K.U * 0.15, 0, 0); hat(p, b, t, s, K, 1.6); p.reach(0, 0.02 * up * a, (up * 0.08 - l * 0.02) * a - K.u * 0.05, 0, 0, 0, up * 0.5 * a).reach(1, -0.02 * up * a, (up * 0.08 - l * 0.02) * a - K.u * 0.05, 0, 0, 0, -up * 0.5 * a); cape(p, b, t, s, 0.3 * a, K);
  },
  quad(p, v, g, t, s, m, K) {
    const b = v.b, { w, a, run } = g, h = m.heavy || 0, c = w / TAU, slow = h > 0 || m.creep, S = g.S * lerp(1, 1.3, run), duty = lerp(slow ? 0.68 : 0.52, 0.4, run), lift = lerp(0.045, 0.08, run), hs = v.model.h.hs || 1; p.four = 1;
    // a heavy beast sets one foot after the other, a light one trots with two at a time, and in a hurry it bounds
    const F = slow ? [0.25, 0.75, 0, 0.5] : [0, 0.5, 0.5, 0], B = [0, 0.1, 0.5, 0.6]; for (let k = 0; k < 4; k++) foot(p, k, c + lerp(F[k], B[k], run), S, lift * hs, a, duty);
    const d = slow ? cos(w * 2) : -cos(w * 2), k = sin(w); p.mov(b.body, slow ? k * 0.02 * a : 0, d * (0.014 + h * 0.01) * a * (1 - run) - run * 0.01 + run * max(0, sin(w + 0.6)) * 0.05 * a, 0).rot(b.body, run * sin(w - 0.4) * 0.16 * a + sin(w * 2) * 0.02 * a, cos(w) * 0.04 * a, k * (0.025 + h * 0.03) * a);
    p.rot(b.head, -run * sin(w - 0.9) * 0.14 * a + sin(w * 2 - 0.7) * 0.06 * a + sin(t * 1.4 + s) * 0.03 + K.U * 0.14, sin(t * 0.8 + s) * 0.12 * (1 - a * 0.6), 0).rot(b.jaw, 0.05 + max(0, sin(t * 2 + s)) * 0.1 - K.U * 0.2).rot(b.trk1, sin(t * 1.6 + s) * 0.16 + K.f * 0.3, sin(t * 1.1 + s) * 0.16 + K.r * 0.4).rot(b.trk2, sin(t * 1.6 + s - 0.8) * 0.24 + K.f * 0.4, sin(t * 1.1 + s - 0.8) * 0.2 + K.r * 0.5); tail(p, b, t, s, 0.35, 4, run * 0.4, K); ears(p, b, t, s, a * (0.15 + run * 0.4), K);
  },
  slide(p, v, g, t, s, m, K) { const b = v.b, a = g.a, q = sin(g.w); p.rot(b.body, (m.lean || 0) * 0.2 * a, q * 0.09 * a, q * 0.05 * a).scl(0, 1 - q * 0.04 * a, 1 - max(0, q) * 0.02 * a, 1 + q * 0.08 * a).rot(b.head, sin(t * 1.6 + s) * 0.07 - q * 0.04 * a, sin(t * 0.9 + s) * 0.16, 0).rot(b.shell, -q * 0.06 * a + K.F * 0.2, 0, K.R * 0.2).rot(b.ant1L, sin(t * 3 + s) * 0.15 + K.f * 0.5, 0, sin(t * 2.2 + s) * 0.15 - K.u * 0.3).rot(b.ant1R, sin(t * 3 + s + 1) * 0.15 + K.f * 0.5, 0, -sin(t * 2.2 + s) * 0.15 + K.u * 0.3); for (const k of [0, 1]) { const r = g.w + k * PI; p.reach(k, (k ? -1 : 1) * 0.03 * a, max(0, sin(r)) * 0.06 * a, cos(r) * 0.08 * a, 0, 0, (k ? -1 : 1) * 0.3 * a); } tail(p, b, t, s, 0.3, 5, 0, K); },
  still() {},
  spin(p, v, g, t) { const b = v.b, q = sin(t * 7) * 0.05; p.rot(0, 0, (t * 15) % TAU).rot(b.body, 0.12, 0, q).reach(0, 0.07, 0.1, 0.03, 0, 0, 0.3).reach(1, -0.07, 0.1, 0.03, 0, 0, -0.3).reach(2, 0.02, 0.02 + sin(t * 20) * 0.02, 0.03).reach(3, -0.02, 0.02 - sin(t * 20) * 0.02, -0.03); },
  plant(p, v, g, t, s, m) { const b = v.b, k = m.bite || 0; p.rot(b.body, sin(t * 1.5 + s) * 0.06, 0, sin(t * 1.9 + s) * 0.08).rot(b.neck, 0.1 + sin(t * 1.7 + s) * 0.08 + k * 0.9, 0, sin(t * 1.3 + s) * 0.09).rot(b.head, -0.1 + sin(t * 1.7 + s - 0.6) * 0.08 - k * 0.3).rot(b.jaw, 0.12 + sin(t * 3 + s) * 0.06 + sin(clamp(k) * PI) * 0.7); },
  chomp(p, v, g, t) { const b = v.b, q = abs(sin(g.w * 0.9 + t * 1.5)); p.rot(b.head, -q * 0.6).rot(b.jaw, q * 0.35).mov(0, 0, q * 0.1, 0).rot(b.legL, sin(g.w) * 0.9).rot(b.legR, -sin(g.w) * 0.9).rot(b.body, 0, 0, sin(g.w * 0.5) * 0.08); },
  boat(p, v, g, t, s) { p.rot(0, sin(t * 1.8 + s) * 0.06, 0, sin(t * 1.3 + s) * 0.08).mov(0, 0, sin(t * 1.8 + s) * 0.03, 0); },
  machine(p, v, g, t) { const b = v.b, r = (g.roll || 0) % TAU; for (const n of ['ox_w', 'ox_b', 'ox_fl', 'ox_fr', 'ox_bl', 'ox_br']) p.rot(b[n], r); p.mov(b.body ?? 0, 0, abs(sin(t * 17)) * 0.008, 0); },
  wave(p, v, g, t, s) { p.scl(0, 1 + sin(t * 3) * 0.05, 1 + sin(t * 5 + s) * 0.07, 1).rot(0, sin(t * 4) * 0.05); },
  tentacle(p, v, g, t, s, m) { const b = v.b, c = m.curl ?? 0; for (let i = 0; i < 6; i++) p.rot(b['tn' + i], sin(t * 2.6 + s - i * 0.7) * 0.16 + c * 0.42, 0, cos(t * 2.1 + s - i * 0.6) * 0.14); },
  hand(p, v, g, t, s, m) { const b = v.b, c = m.curl ?? 0; for (let i = 0; i < 4; i++) p.rot(b['fg' + i], c * 1.1 + sin(t * 3 + i + s) * 0.07).rot(b['fh' + i], c * 1.2 + sin(t * 3 + i + s) * 0.07); p.rot(b.th0, c * 0.5, 0, -c * 0.7).rot(b.hnd, 0, sin(t * 1.4 + s) * 0.2, sin(t * 1.1 + s) * 0.08); },
};
// legs of somebody in the air
const dangle = (p, t, s, a) => { const q = sin(t * 2.3 + s), r = sin(t * 2.3 + s - 1.1); p.reach(2, 0, 0.012 + q * 0.008, -0.03 - 0.05 * a + q * 0.018, 0.5 + r * 0.16).reach(3, 0, 0.012 + r * 0.008, -0.035 - 0.05 * a + r * 0.018, 0.55 + q * 0.16); };

// Legs keep up with the ground until they would only flicker; from there on the steps get longer instead, and it runs
const CAD = { walk: 1.15, hop: 0.8, blob: 0.55, crawl: 1.5, quad: 1.05, slide: 1, chomp: 1 }, calm = (x) => (x < 9 ? x : 9 + 9 * (1 - exp(-(x - 9) / 11)));
export function stride(M, mv, dt, dist, size) {
  const n = 9 * (CAD[mv.mv] || 1) * (mv.heavy ? 0.82 : 1) * (mv.step || 1), want = dt > 0 ? (dist / size) * n / dt : 0; M.want = damp(M.want || 0, want, 9, dt); const go = calm(M.want); M.leg = (M.leg ?? M.s * 3) + dt * go; M.run = damp(M.run || 0, M.want > (M.fast ? 9.5 : 12.5) ? 1 : 0, 6, dt); M.fast = M.want > (M.fast ? 9.5 : 12.5) ? 1 : 0;
  M.S = (PI / n) * (go > 0.1 ? min(1.5, M.want / go) : 1) * 1.1; M.roll = (M.roll || 0) + dist / size / (mv.wheel || 0.3);
}

// ---- heroes ----------------------------------------------------------------------------------------------------
// st: ready to fight, up: gathering, go: letting go. The shot leaves at the first moment of go. Then it swings on past the end and comes to rest
const FT = { l: [0, 0, 0.045], r: [0, 0, -0.045, 0, -0.25] }, ACT = {
  bow: {
    st: { b: [0, -0.5, 0], h: [0, 0.46, 0], L: [-0.13, 0.12, 0.14, 0, 0.5, 0], R: [0.36, 0.13, 0.08, 0, 0.5, 0], ...FT }, up: { b: [-0.05, -0.58, 0.04], h: [-0.02, 0.52, 0.05], m: [0, -0.008, -0.012], L: [-0.13, 0.14, 0.17, -0.04, 0.58, 0], R: [0.26, 0.17, -0.06, 0, 0.5, 0], ...FT, e: 0.35 },
    go: [[0.035, { b: [-0.12, -0.68, 0.04], h: [0.03, 0.58, 0.04], m: [0, 0, -0.022], L: [-0.11, 0.13, 0.2, 0.14, 0.62, 0], R: [0.16, 0.18, -0.16, 0, 0.3, -0.6], ...FT, e: -0.4 }, 1], [0.15, { b: [0.05, -0.42, 0], h: [0, 0.4, 0], L: [-0.13, 0.1, 0.14, 0.3, 0.42, 0], R: [0.18, 0.1, -0.09, 0, 0.3, -0.3], ...FT }], [0.3, { b: [-0.02, -0.52, 0], h: [0, 0.48, 0], L: [-0.13, 0.13, 0.14, -0.06, 0.52, 0], R: [0.3, 0.12, 0.02, 0, 0.45, 0], ...FT }]],
  },
  xbow: {
    st: { b: [0.04, -0.3, 0], h: [0.02, 0.26, 0.04], L: [-0.09, 0.09, 0.1, 0, 0.28, 0], R: [0.3, 0.06, 0.08], ...FT }, up: { b: [0.08, -0.32, 0], h: [0.05, 0.28, 0.07], m: [0, -0.01, 0.01], L: [-0.09, 0.11, 0.12, 0, 0.3, 0], R: [0.3, 0.08, 0.1], ...FT },
    go: [[0.03, { b: [-0.16, -0.36, 0.03], h: [0.12, 0.3, 0.04], m: [0, 0, -0.04], L: [-0.07, 0.15, 0.03, -0.36, 0.28, 0], R: [0.27, 0.12, 0.0], l: [0, 0.02, 0.045, -0.3], r: FT.r, e: -0.3 }, 1], [0.14, { b: [-0.08, -0.3, 0.02], h: [0.07, 0.26, 0.03], m: [0, 0, -0.024], L: [-0.08, 0.12, 0.06, -0.16, 0.28, 0], R: [0.29, 0.09, 0.05], ...FT }], [0.3, { b: [0.07, -0.3, 0], h: [0.02, 0.26, 0.04], L: [-0.09, 0.08, 0.11, 0.05, 0.28, 0], R: [0.3, 0.05, 0.09], ...FT }]],
  },
  staff: {
    st: { b: [0.02, 0.08, 0], R: [0, 0.05, 0.04, 0.06, 0, -0.05], L: [-0.03, 0.03, 0.05], ...FT }, up: { b: [-0.15, 0.32, 0.05], m: [0, -0.014, -0.022], h: [0.08, -0.24, -0.05], R: [-0.03, 0.15, -0.08, -0.5, 0, -0.14], L: [-0.07, 0.13, 0.13, -0.4, 0, 0], ...FT, e: 0.3 },
    go: [[0.055, { b: [0.22, -0.26, -0.05], m: [0, 0.008, 0.05], h: [-0.12, 0.2, 0.03], R: [0.07, 0.1, 0.16, 0.6, 0, 0.05], L: [0.04, 0.03, -0.11, 0.2, 0, 0], l: FT.l, r: [0, 0.015, -0.045, 0.45, -0.25], e: -0.4 }, 1], [0.17, { b: [0.16, -0.18, -0.03], m: [0, 0, 0.034], h: [-0.08, 0.14, 0], R: [0.05, 0.05, 0.13, 0.78, 0, 0], L: [0.04, 0, -0.08], ...FT }], [0.32, { b: [-0.03, 0.1, 0], R: [0, 0.06, 0.02, -0.08, 0, -0.05], L: [-0.03, 0.03, 0.05], ...FT }]],
  },
  throw: {
    st: { b: [0.04, -0.14, 0], h: [0, 0.12, 0], R: [0, 0.09, -0.02, -0.3, 0, 0], L: [-0.04, 0.05, 0.07], ...FT }, up: { b: [-0.17, -0.6, 0.07], m: [0, -0.012, -0.03], h: [0.07, 0.54, 0], R: [-0.02, 0.25, -0.2, -1.25, 0, -0.2], L: [-0.1, 0.15, 0.11, -0.5, 0, 0], l: [0, 0.03, 0.085, -0.3], r: FT.r, e: 0.3 },
    go: [[0.045, { b: [0.22, 0.28, -0.05], m: [0, 0, 0.05], h: [-0.16, -0.24, 0], R: [0.1, 0.21, 0.18, 0.35, 0, 0], L: [0.05, 0.02, -0.07], l: [0, 0, 0.085], r: [0, 0.015, -0.06, 0.5], e: -0.5 }, 1], [0.13, { b: [0.34, 0.58, -0.07], m: [0, -0.016, 0.062], h: [-0.28, -0.48, 0], R: [0.25, -0.03, 0.15, 1.3, 0, 0.3], L: [0.06, -0.02, -0.11], l: [0, 0, 0.085], r: [0, 0.03, -0.05, 0.75] }], [0.3, { b: [0.08, 0.05, 0], h: [-0.06, -0.04, 0], R: [0.04, 0.03, 0.05, 0.2, 0, 0], L: [-0.02, 0.03, 0.02], ...FT }]],
  },
  both: {
    st: both([0.04, 0.06, 0.06, -0.2, 0, 0], { b: [0.02, 0, 0] }), up: both([0.11, -0.01, 0.09, 0.3, 0, 0], { b: [0.18, 0, 0], m: [0, -0.034, -0.01], h: [0.12, 0, 0], q: -0.05, e: 0.4 }),
    go: [[0.06, both([-0.02, 0.32, 0.05, -1, 0, -0.35], { b: [-0.22, 0, 0], m: [0, 0.036, 0], h: [-0.3, 0, 0], q: 0.08, t: 0.05, e: -0.5 }), 1], [0.24, both([-0.03, 0.27, 0.04, -0.8, 0, -0.3], { b: [-0.17, 0, 0], m: [0, 0.02, 0], h: [-0.24, 0, 0], q: 0.03 })], [0.36, both([0.03, 0.04, 0.07, -0.1, 0, 0], { b: [0.07, 0, 0], m: [0, -0.012, 0] })]],
  },
  recoil: {
    st: { b: [0.05, -0.1, 0], h: [0, 0.08, 0], R: [0.03, 0.05, 0.06], L: [-0.06, 0.05, 0.1], ...FT }, up: { b: [0.11, -0.12, 0], m: [0, -0.014, 0.016], h: [0.05, 0.1, 0.05], R: [0.03, 0.06, 0.09], L: [-0.07, 0.07, 0.12], ...FT },
    go: [[0.032, { b: [-0.22, 0.05, 0], m: [0, 0.004, -0.055], h: [0.14, 0, 0], R: [0, 0.11, -0.06, -0.45, 0, 0], L: [-0.03, 0.11, -0.02, -0.3, 0, 0], l: [0, 0.035, 0.05, -0.35], r: [0, 0, -0.06, 0, -0.25], t: 0.08, e: -0.5 }, 1], [0.14, { b: [-0.13, 0, 0], m: [0, 0, -0.036], h: [0.09, 0, 0], R: [0.01, 0.09, -0.03, -0.25, 0, 0], L: [-0.04, 0.09, 0.02, -0.15, 0, 0], l: [0, 0.008, 0.05, -0.1], r: FT.r, t: 0.03 }], [0.3, { b: [0.08, -0.12, 0], m: [0, -0.006, 0.01], h: [-0.01, 0.1, 0], R: [0.03, 0.04, 0.08, 0.06, 0, 0], L: [-0.06, 0.04, 0.11], ...FT }]],
  },
  sweep: {
    st: { b: [0.05, -0.3, 0], h: [0, 0.27, 0], R: [0.03, 0.05, 0.05], L: [-0.06, 0.05, 0.09], ...FT }, up: { b: [-0.06, -1.05, 0.07], h: [0, 0.9, 0], m: [0, -0.02, -0.022], R: [-0.02, 0.11, -0.07, -0.4, 0, -0.3], L: [-0.12, 0.09, 0.09], l: [0, 0, 0.07], r: FT.r, e: 0.3 },
    go: [[0.07, { b: [0.17, 0.7, -0.06], h: [-0.1, -0.5, 0], m: [0, -0.012, 0.05], R: [0.1, 0.07, 0.15, 0.4, 0, 0.2], L: [0.05, 0, -0.09], l: [0, 0, 0.07], r: [0, 0.02, -0.04, 0.6, 0.3], e: -0.5 }, 1], [0.17, { b: [0.12, 1.3, -0.05], h: [-0.06, -0.95, 0], m: [0, -0.01, 0.04], R: [0.12, 0.03, 0.1, 0.5, 0.3, 0.3], L: [0.05, 0, -0.1], l: [0, 0, 0.07], r: [0, 0.03, -0.03, 0.75, 0.5] }], [0.34, { b: [0.04, 0.4, 0], h: [0, -0.24, 0], R: [0.05, 0.03, 0.07, 0.2, 0, 0], L: [-0.02, 0.03, 0.04], ...FT }]],
  },
  slash: {
    st: { b: [0.09, -0.32, 0], h: [-0.05, 0.28, 0], m: [0, -0.022, 0], R: [0, 0.1, -0.02, -0.5, 0, 0], L: [-0.06, 0.04, 0.08], l: [0, 0, 0.07], r: [0, 0, -0.07, 0, -0.3] }, up: { b: [-0.13, -0.8, 0.09], h: [0.05, 0.64, 0], m: [0, -0.024, -0.034], R: [0.03, 0.29, -0.13, -1.5, 0, -0.3], L: [-0.09, 0.13, 0.11], l: [0, 0.02, 0.08, -0.2], r: [0, 0, -0.07, 0, -0.3], e: 0.4 },
    go: [[0.04, { o: [0, 0.01, 0.07], b: [0.3, 0.35, -0.09], m: [0, -0.04, 0.06], h: [-0.2, -0.2, 0], R: [0.2, 0.07, 0.21, 0.9, 0, 0.5], L: [0.09, 0.05, -0.15], l: [0, 0, 0.12], r: [0, 0.03, -0.12, 0.6], e: -0.6 }, 1], [0.15, { o: [0, 0, 0.08], b: [0.38, 0.75, -0.11], m: [0, -0.052, 0.07], h: [-0.3, -0.54, 0], R: [0.31, -0.08, 0.13, 1.5, 0, 0.8], L: [0.1, 0.05, -0.17], l: [0, 0, 0.12], r: [0, 0.035, -0.12, 0.75] }], [0.34, { o: [0, 0, 0.02], b: [0.14, 0.05, 0], m: [0, -0.03, 0.02], h: [-0.08, 0, 0], R: [0.08, 0.05, 0.05, 0.2, 0, 0.1], L: [-0.02, 0.04, 0.02], l: [0, 0, 0.08], r: [0, 0, -0.08] }]],
  },
  chop: {
    st: { b: [0.04, -0.12, 0], R: [0, 0.07, 0.02, -0.2, 0, 0], L: [-0.03, 0.04, 0.05], ...FT }, up: { b: [-0.16, -0.3, 0.05], h: [0.06, 0.26, 0], R: [0.02, 0.26, -0.13, -1.2, 0, -0.1], L: [-0.05, 0.1, 0.1], ...FT },
    go: [[0.06, { o: [0, 0, 0.05], b: [0.3, 0.2, -0.04], m: [0, -0.02, 0.05], h: [-0.18, -0.12, 0], R: [0.1, 0.03, 0.17, 0.9, 0, 0.1], L: [0.05, 0.02, -0.08], ...FT }, 1], [0.18, { o: [0, 0, 0.04], b: [0.24, 0.24, -0.03], m: [0, -0.02, 0.04], h: [-0.14, -0.14, 0], R: [0.1, -0.02, 0.13, 1.1, 0, 0.1], L: [0.04, 0.01, -0.06], ...FT }]],
  },
};
for (const k in ACT) { const A = ACT[k]; A.go.push([0.48, A.st]); }
// before the shot it stands ready, at the shot it lets go of wherever it had got to
function fight(p, b, A, S) {
  const { a, w } = S, hot = S.hot ?? (a < 1 ? 1 : 0), e = w * w * (3 - 2 * w); if (a < 0.48) { const q = A.go[0]; if (a < q[0]) { const k = EASE[q[2] || 0](a / q[0]), w0 = S.w0 ?? 1; add(p, b, A.up, (1 - k) * w0); add(p, b, A.st, (1 - k) * (1 - w0)); add(p, b, q[1], k); } else play(p, b, A.go, a); return 1; }
  add(p, b, A.up, e); add(p, b, A.st, (1 - e) * max(hot, 0)); return max(hot, e);
}
const kick = (a, k = 9) => (a < 0.9 ? exp(-a * k) : 0), arc = (a, T) => (a < T ? a / T : 1);
const GEST = {
  spin(p, v, S) { const b = v.b, T = 0.4, q = arc(S.a, T), y = q < 1 ? (1 - (1 - q) ** 2.2) * TAU : 0, k = q < 1 ? sin(min(1, q * 1.15) * PI) ** 0.6 : 0, w = S.w * S.w * (3 - 2 * S.w), h = max(S.hot || 0, k); p.rot(0, 0, y).rot(b.body, 0.13 * k + 0.1 * w, -w * 0.75, 0).rot(b.head, -0.1 * k, w * 0.6, 0).mov(b.body, 0, k * 0.02 - w * 0.03, 0).mov(0, 0, k * 0.05, 0); p.reach(1, -0.08 * k - 0.02 * w, 0.03 * h + 0.09 * k + 0.05 * w, -0.03 * k - 0.1 * w, -0.3 * w, 0, -0.6 * k).reach(0, 0.08 * k - 0.06 * w, 0.03 * h + 0.09 * k + 0.05 * w, -0.03 * k + 0.1 * w, 0, 0, 0.6 * k).reach(2, 0.012 * k, 0.03 * k, 0.03 * k + 0.03 * w, 0.4 * k).reach(3, -0.012 * k, 0.03 * k, -0.03 * k - 0.03 * w, 0.5 * k); X.e -= k * 0.5; return h; },
  bite(p, v, S) { const b = v.b; for (const [n, h, j, d] of [['neck', 'head', 'jaw', 0], ['neck2', 'head2', 'jaw2', 0.12]]) { const a = S.a - d, q = a < 0 ? 0 : arc(a, 0.42), r = a >= 0 && a < 0.42 ? sin(min(1, q * 1.5) * PI * 0.5) * (1 - smooth(0.45, 1, q)) : 0, o = a >= 0 && a < 0.42 ? (q < 0.3 ? q / 0.3 : max(0, 1 - (q - 0.3) * 9)) : S.w * 0.7; p.rot(b[n], r * 0.95 - S.w * 0.4).mov(b[n], 0, r * 0.05 + S.w * 0.02, r * 0.3 - S.w * 0.05).rot(b[h], -r * 0.5 + S.w * 0.16).rot(b[j], 0.05 + o * 0.9 + S.full * max(0, sin(S.t * 11)) * 0.3).scl(b[h], 1 + r * 0.12); } const c = S.full * abs(sin(S.t * 5.5)) * 0.04; p.scl(b.body, 1 + S.full * 0.12 + c, 1 + S.full * 0.05 - c, 1 + S.full * 0.12 + c).reach(0, 0.03 * S.w, 0.08 * S.w, 0.02 * S.w, 0, 0, 0.4 * S.w).reach(1, -0.03 * S.w, 0.08 * S.w, 0.02 * S.w, 0, 0, -0.4 * S.w); return max(S.w, S.a < 0.4 ? 1 : 0); },
  punch(p, v, S) { const b = v.b, L = S.n % 2, q = arc(S.a, 0.3), k = S.a < 0.3 ? (q < 0.25 ? 1 - (1 - q / 0.25) ** 3 : 1 - smooth(0.25, 1, q)) : 0, [x, y] = L ? ['armL', 'armR'] : ['armR', 'armL'], o = L ? 'off' : 'wpn'; p.rot(b[x], -1.35 * k).mov(b[x], 0, 0.02 * k, 0.24 * k).scl(b[x], 1, 1, 1 + k * 0.45).rot(b[o], 0.3 * k).rot(b[y], 0.35 * k - S.w * 0.4).mov(b[y], 0, 0, -0.06 * k - 0.05 * S.w).rot(b.body, 0.12 * k - S.w * 0.08, (L ? -1 : 1) * (0.4 * k - S.w * 0.2)).rot(b.head, 0, (L ? 1 : -1) * 0.28 * k); return max(k, S.w); },
  breath(p, v, S) { const b = v.b, o = S.on, w = S.w; for (let i = 1; i <= 6; i++) { const n = i > 1 ? i : '', h = b['head' + n]; if (h === undefined) continue; const q = S.t * 1.7 + i * 1.9; p.rot(h, 0.12 * o - 0.18 * w + sin(q) * 0.05 * (1 - o) + sin(S.t * 31 + i) * 0.02 * o, sin(q * 0.8) * 0.12 * (1 - o * 0.6), sin(q * 0.6) * 0.06).mov(h, 0, 0.02 * w, 0.06 * o - w * 0.05).rot(b['jaw' + n], 0.06 + o * 0.55 + w * 0.12); } p.rot(b.body, 0.06 * o - 0.12 * w, 0, sin(S.t * 27) * 0.012 * o).scl(b.body, 1 + w * 0.06, 1 + w * 0.03, 1 + w * 0.08).rot(b.armL, -0.3 * o + 0.3 * w, 0, 0.25 * o + 0.3 * w).rot(b.armR, -0.3 * o + 0.3 * w, 0, -0.25 * o - 0.3 * w); return max(o, w); },
  beam(p, v, S) { const b = v.b, o = max(S.on, (S.hot || 0) * 0.55), z = S.on, j = sin(S.t * 43) * 0.006 * z; p.rot(b.body, -0.07 * z + 0.05 * o, 0, j).mov(b.body, 0, -0.012 * o, -0.02 * z).rot(b.head, 0.05 * z, 0, 0).reach(1, 0.05 * o, 0.12 * o + j, 0.08 * o - 0.015 * z, -0.04 * o, 0, 0).reach(0, -0.05 * o, 0.12 * o - j, 0.08 * o - 0.015 * z, -0.04 * o, 0, 0).reach(2, 0.01 * o, 0, 0.04 * o).reach(3, -0.01 * o, 0, -0.045 * o, 0, -0.25 * o); return o; },
  horn(p, v, S) { const b = v.b, q = arc(S.a, 0.42), k = S.a < 0.42 ? (q < 0.18 ? 1 - (1 - q / 0.18) ** 3 : 1 - smooth(0.18, 1, q)) : 0, w = S.w * S.w * (3 - 2 * S.w); p.four = 1; p.rot(b.neck, k * 0.6 - w * 0.4).rot(b.head, k * 0.28 - w * 0.12).rot(b.body, k * 0.1 - w * 0.16).mov(b.body, 0, w * 0.02 - k * 0.012, k * 0.055 - w * 0.03).reach(0, 0, w * 0.07, w * 0.05 - k * 0.02, w * 0.5).reach(1, 0, w * 0.02, 0, w * 0.2).reach(2, 0, 0, -0.02 * k).reach(3, 0, 0, -0.03 * k); X.e += w * 0.6 - k * 0.5; return max(k, w); },
  beat(p, v, S) { const b = v.b, B = S.t * 2.1, u = B - floor(B), L = floor(B) % 2, k = exp(-u * 4.5), d = L ? 1 : -1, x = lerp(-d, d, smooth(0, 0.45, u)), sc = sin(S.t * 19) * (sin(S.t * 0.9) > 0.3 ? 1 : 0); p.mov(b.body, x * 0.016, -k * 0.03, 0).rot(b.body, k * 0.05, x * 0.08, -x * 0.05).scl(b.body, 1 + k * 0.015, 1 - k * 0.03, 1 + k * 0.015).rot(b.head, k * 0.2 - 0.05, x * 0.1, x * 0.09); p.reach(L ? 0 : 1, (L ? -1 : 1) * 0.03, -0.012 * k + 0.015, 0.03 + sc * 0.02, 0.2 * k).reach(L ? 1 : 0, (L ? 1 : -1) * (0.02 + sc * 0.015), 0.07 * (1 - k) + 0.01, 0.01, -0.3 * (1 - k), 0, (L ? -1 : 1) * 0.3 * (1 - k)).reach(L ? 2 : 3, 0, 0, 0.0).reach(L ? 3 : 2, 0, 0.018 * (1 - k), 0.02, -0.28 * (1 - k)); hat(p, b, S.t, 0, NONE); return 1; },
};
// which movement belongs to whom. [gesture, a moving part, a second one]
const WAY = {
  foxy: (q) => (q.startsWith('RRR') ? ['staff'] : q[0] === 'R' ? ['xbow'] : ['bow']), boom: () => ['recoil', 'gun'], pengwiz: (q) => (q === 'L' || q === 'LL' || q === 'LLL' || q === 'LLR' || q === 'RRR' ? ['both'] : ['staff']), falafel: (q) => (q === 'RLR' ? ['spin'] : ['recoil', 'wpn', 'wpL']), granny: (q) => (q[0] === 'R' ? ['recoil', 'wpn'] : ['throw']), panda: () => ['beat'], meownja: (q) => (q[0] === 'R' ? ['slash'] : ['throw']), zap: (q) => (q === 'RLL' ? ['recoil', 'wpn'] : q[0] === 'L' ? ['both'] : ['staff']), draky: () => ['breath'], bzzz: () => ['staff'],
  ribbit: () => ['throw'], robo: () => ['beam'], viking: () => ['spin'], chompy: () => ['bite'], hamster: (q) => (q[0] === 'R' ? ['recoil', 'wpn'] : ['throw']), blorp: () => ['staff'], turtle: () => ['throw'], uni: () => ['horn'], tako: (q) => (q === 'RRR' ? ['slash'] : ['punch']), bunny: (q) => (q.startsWith('RL') ? ['recoil', 'gun'] : q[0] === 'R' ? ['sweep'] : ['staff']),
};
export const wayOf = (id, path) => WAY[id](path);

// ---- a little life of their own, when there is nothing to do. F is the free hand
const UP2 = both([-0.03, 0.35, 0, -0.6, 0, -0.35]), HIP = both([0.09, -0.02, -0.07, 0, 0, 0.3]);
const IDLE = [
  [[0, null], [0.5, { ...UP2, b: [-0.14, 0, 0.03], h: [-0.24, 0, 0], q: 0.045, j: 0.6, z: 1, m: [0, 0.012, 0] }], [1.2, { ...UP2, b: [-0.17, 0, -0.04], h: [-0.28, 0, 0], q: 0.06, j: 0.75, z: 1, m: [0, 0.02, 0] }], [1.6, { b: [0.05, 0, 0], q: -0.03, m: [0, -0.014, 0] }], [2, null]], // a good stretch
  [[0, null], [0.28, { F: [0.02, 0.31, 0.07, 0, 0, -0.1], b: [0, 0, -0.05], h: [-0.04, 0, 0.1] }], [0.46, { F: [0.08, 0.29, 0.07, 0, 0, -0.55], b: [0, 0, -0.07], h: [-0.04, 0, 0.12] }], [0.64, { F: [-0.02, 0.32, 0.07, 0, 0, 0.35], b: [0, 0, -0.05], h: [-0.04, 0, 0.1] }], [0.82, { F: [0.08, 0.29, 0.07, 0, 0, -0.55], b: [0, 0, -0.07], h: [-0.04, 0, 0.12] }], [1, { F: [-0.02, 0.32, 0.07, 0, 0, 0.35], b: [0, 0, -0.05], h: [-0.04, 0, 0.1] }], [1.4, null]], // hello
  [[0, null], [0.35, { ...HIP, b: [-0.03, 0.12, 0], h: [0, -0.1, 0.08], m: [-0.012, 0, 0] }], ...[0.6, 0.76, 0.92, 1.08, 1.24, 1.4].map((t, i) => [t, { ...HIP, b: [-0.03, 0.12, 0], h: [0, -0.1, 0.08], m: [-0.012, 0, 0], l: [0, i % 2 ? 0 : 0.012, 0.02, i % 2 ? 0 : -0.4] }]), [1.9, null]], // is anybody coming?
  [[0, null], [0.4, { F: [-0.1, 0.36, -0.02, -0.5, 0, 0.5], b: [0, 0.06, 0.05], h: [0.06, 0.08, -0.16] }], ...[0.55, 0.67, 0.79, 0.91, 1.03].map((t, i) => [t, { F: [-0.1 + (i % 2) * 0.02, 0.36 - (i % 2) * 0.03, -0.02, -0.5, 0, 0.5], b: [0, 0.06, 0.05], h: [0.06, 0.08, -0.17 - (i % 2) * 0.03] }]), [1.5, null]], // it itches
  [[0, null], [0.45, { F: [-0.13, 0.34, 0.12, -0.9, 0, 0.9], b: [0.08, 0.3, 0], h: [-0.03, 0.42, 0], m: [0.012, 0, 0.012], l: [0, 0, 0.03] }], [1.0, { F: [-0.13, 0.34, 0.12, -0.9, 0, 0.9], b: [0.09, 0.1, 0], h: [-0.03, 0.1, 0], m: [0, 0, 0.014], l: [0, 0, 0.03] }], [1.7, { F: [-0.13, 0.34, 0.12, -0.9, 0, 0.9], b: [0.08, -0.28, 0], h: [-0.03, -0.4, 0], m: [-0.012, 0, 0.012], l: [0, 0, 0.03] }], [2.2, null]], // nobody in sight
  [[0, null], [0.22, { q: -0.1, m: [0, -0.03, 0], b: [0.1, 0, 0], ...both([0.02, -0.02, -0.06]) }], [0.42, { o: [0, 0.13, 0], q: 0.09, b: [-0.05, 0, 0], h: [-0.1, 0, 0], ...both([-0.05, 0.2, 0.02, 0, 0, -0.5]) }, 1], [0.62, { q: -0.08, m: [0, -0.024, 0], b: [0.08, 0, 0] }, 2], [0.95, null]], // a jump for fun
  [[0, null], [0.45, { F2: [0.07, 0.13, 0.07, -0.3, 0.5, 0.25], b: [0.02, -0.08, 0], h: [0.16, -0.28, 0.06] }], [1.2, { F2: [0.06, 0.15, 0.07, -0.2, -0.3, 0.1], b: [0.02, -0.08, 0], h: [0.14, -0.26, -0.05] }], [1.8, null]], // is it clean?
];
function rest(p, v, S, k) {
  const { t, s } = S, q = t / 6.5 + s * 3.7, c = floor(q), u = (q - c) * 6.5 - 1.2, b = v.b; if (k < 0.02 || u < 0 || b.foreL === undefined) return; const K = IDLE[floor(hash(c * 1.9 + s * 5) * IDLE.length)]; if (u > K[K.length - 1][0]) return; const lefty = v.model.h.bones.find((x) => x[0] === 'wpn'); const L = !!lefty && v.model.h.bones[lefty[1]][0] === 'handL';
  let KK = K; if (K[1][1].F || K[1][1].F2) KK = (L ? K.R ||= K.map((q) => [q[0], q[1] && { ...q[1], R: q[1].F ? flip(q[1].F) : undefined, L: q[1].F2 ? flip(q[1].F2) : undefined }, q[2]]) : (K.L ||= K.map((q) => [q[0], q[1] && { ...q[1], L: q[1].F, R: q[1].F2 }, q[2]]))); play(p, b, KK, u, k);
}
const CAST = [[0, null], [0.2, both([0.05, -0.03, -0.08], { m: [0, -0.05, 0], b: [0.22, 0, 0], h: [0.12, 0, 0], q: -0.08, z: 0.8 })], [0.4, both([-0.03, 0.34, 0.04, -0.9, 0, -0.45], { o: [0, 0.16, 0], b: [-0.2, 0, 0], h: [-0.32, 0, 0], q: 0.11, t: 0.06, j: 0.5, l: [0, 0.02, -0.03, 0.6], r: [0, 0.04, 0.01, 0.5] }), 1], [0.56, both([-0.03, 0.26, 0.08, -0.5, 0, -0.3], { o: [0, 0.02, 0], m: [0, -0.02, 0], q: -0.07, b: [0.04, 0, 0] }), 2], [0.75, null]], CHEER = both([-0.04, 0.32, 0.04, -0.4, 0, -0.5], { h: [-0.18, 0, 0], j: 0.5 });

// S: t, s seed, a since the blow, w gathering 0..1, on, hot 0..1 in a fight, n, cast 0..1 (progress of a big trick, 1 = none), joy 0..1, full, fly, shut, sad, off
export function heroPose(p, v, id, path, S) {
  const b = v.b, { t, s } = S, sad = S.sad || 0, live = S.off ? 0 : 1, K = S.M?.K || NONE, four = b.neck !== undefined && b.handL !== undefined && id === 'uni', br = sin(t * (S.shut ? 1.3 : 2.1) + s), hot = live ? S.hot ?? S.on ?? 0 : 0, calm1 = 1 - hot; X.e = X.z = 0; if (four) p.four = 1; let busy = 0;
  if (live) {
    // breathing, and the weight that goes from one leg to the other
    const ws = tanh(2.4 * sin(t * 0.62 + s * 3)) * calm1, y = br * 0.004; p.scl(b.body, 1 + br * 0.006, 1 + br * 0.013, 1 + br * 0.012).mov(b.body, ws * 0.018, y - 0.006 - abs(ws) * 0.004 - hot * 0.008, 0).rot(b.body, br * 0.01, sin(t * 0.8 + s) * 0.04 * calm1, -ws * 0.035); p.reach(0, 0, br * 0.005, 0, 0, 0, br * 0.02).reach(1, 0, br * 0.005, 0, 0, 0, -br * 0.02).reach(2, 0, 0, 0).reach(3, 0, 0, 0);
    const g = gaze(t, s, 2.6); p.rot(b.head, -g[3] * calm1 - br * 0.012 + K.U * 0.08, g[2] * calm1 + K.R * 0.06, ws * 0.03 + sin(t * 0.9 + s) * 0.015);
    if (S.cast < 1) { play(p, b, CAST, S.cast * 0.75); busy = 1; } else { const [k, x, y2] = wayOf(id, path); busy = ACT[k] ? fight(p, b, ACT[k], S) : GEST[k](p, v, S); if (k === 'recoil') { const e = kick(S.a, 11); p.mov(b[x], 0, e * 0.012, -e * (x === 'gun' ? 0.13 : 0.05)).rot(b[x], -e * (x === 'gun' ? 0.16 : 0)); if (y2) p.mov(b[y2], 0, e * 0.012, -e * 0.05); } if (k === 'bow') { const w = S.w; p.scl(b.wpn, 1, 1 - w * 0.06 + kick(S.a, 14) * 0.06, 1 + w * 0.14); } }
    if (S.joy > 0) { add(p, b, CHEER, S.joy); busy = 1; } rest(p, v, S, (1 - hot) * (1 - min(1, busy)));
  } else { const q = S.shut >= 1 ? 1 : 0; p.scl(b.body, 1, 1 + br * 0.016 * (0.3 + q), 1 + br * 0.01).rot(b.body, sad * (0.2 + q * 0.1), 0, sin(t * 0.7 + s) * 0.03 * sad).rot(b.head, sad * (0.26 + q * 0.2) + br * 0.02 * q, 0, q * 0.16).mov(b.body, 0, -0.02 * sad, 0).reach(0, -0.02 * sad, -0.05 * sad, -0.02 * sad, 0.3 * sad).reach(1, 0.02 * sad, -0.05 * sad, -0.02 * sad, 0.3 * sad).reach(2, 0, 0, 0).reach(3, 0, 0, 0); }
  auto(p, v, t, s, 1, 1 + S.on * 1.5); tail(p, b, t, s, 0.3 * (0.35 + 0.65 * live), id === 'foxy' ? 2.6 : 1.8, 0, K); ears(p, b, t, s, sad + max(-0.4, X.e), K); cape(p, b, t, s, S.fly ? 0.7 : S.on * 0.15, K); hat(p, b, t, s, K);
  if (b.wgL !== undefined || b.wingL !== undefined) { const f = S.fly ? 2.4 : 0.5, A = S.fly ? 0.62 : 0.13; if (b.wingL !== undefined) { const w = sin(t * f * TAU + s), w2 = sin(t * f * TAU + s - 0.9); p.rot(b.wingL, 0, 0, w * A).rot(b.wingR, 0, 0, -w * A).rot(b.wing2L, 0, 0, w2 * A * 0.8).rot(b.wing2R, 0, 0, -w2 * A * 0.8); if (S.fly) p.mov(0, 0, -w * 0.035, 0); } else flap(p, v, t + s, id === 'bzzz' ? 22 : f, id === 'bzzz' ? 0.55 : A, 0.1); }
  if (id === 'granny') p.rot(b.rock, sin(t * 1.7 + s) * 0.09); if (id === 'turtle') p.rot(b.sz_h1, 0, 0, -t * 1.2).rot(b.sz_h2, 0, 0, -t * 0.1);
  if (S.fly) { p.rot(b.body, 0.1).rot(b.legL, 0.5 + sin(t * 2 + s) * 0.1).rot(b.legR, 0.55 + sin(t * 2 + s + 1) * 0.1); if (four) p.reach(0, 0, 0.03, -0.03, 0.5).reach(1, 0, 0.045, 0.0, 0.4); }
  const go = S.a < 0.2 || S.w > 0.4; eyes(p, v, t, s, { shut: max(S.shut || 0, min(1, X.z)), wide: S.wide || (S.a < 0.12 ? 0.4 : 0), lx: S.look ?? (hot > 0.4 && live ? 0 : null), mood: live ? (go ? 0.9 : hot * 0.5) : -0.8 * sad });
}
// a helper hits something. at: seconds since then
export function blow(p, v, at) { const b = v.b; if (at > 0.48) return; if (b.armR !== undefined && !p.four) { play(p, b, ACT.chop.go, at + 0.03); p.reach(1, 0, 0, 0); } else { const k = sin(clamp(at / 0.35) * PI); p.mov(0, 0, k * 0.04, k * 0.1).rot(b.body, k * 0.2).rot(b.head, -k * 0.1).rot(b.jaw, k * 0.6); } if (b.gun !== undefined) p.mov(b.gun, 0, 0, -0.08 * kick(at, 12)); }

// ---- monsters and helpers. M: s seed, t own time, and what stride() and feel() left in it ----------------------
const GO = { w: 0, a: 0, run: 0, S: 0.2, roll: 0 };
export function bodyPose(p, v, mv, M, a, o) {
  const b = v.b, { t, s } = M, K = M.K || NONE; GO.w = M.leg ?? (M.ph || 0) + s * 3; GO.a = a; GO.run = M.run || 0; GO.S = min(M.S || 0.24, 0.42); GO.roll = M.roll || 0; const m = o ? { ...mv, ...o } : mv; (MOVE[mv.mv] || MOVE.still)(p, v, GO, t, s, m, K);
  auto(p, v, t, s, 1, 1); if (mv.mv !== 'quad') ears(p, b, t, s, GO.run * a * 0.3, K); if (mv.mv !== 'glide' && mv.mv !== 'blob') cape(p, b, t, s, a * (0.3 + GO.run * 0.3), K); if (mv.mv === 'walk' || mv.mv === 'hop') tail(p, b, t, s, 0.25, 2.4, 0, K); if (mv.mv !== 'blob') hat(p, b, t, s, K);
  if (M.act > 0) { const k = sin(clamp(M.act) * PI) ** 0.7; add(p, b, ROAR, k); }
}
// what can happen to it: stunned, dancing, afraid, in the air, asleep, eating, digging, about to burst. q: which of them
export function plight(p, v, q, t, s) {
  const b = v.b, four = p.four, arm = (k, x, y, z, rx = 0, rz = 0) => { if (!four) p.reach(k, k ? -x : x, y, z, rx, 0, k ? -rz : rz); };
  if (q.stun) { p.rot(b.body, sin(t * 4 + s) * 0.1, 0, cos(t * 4 + s) * 0.12).rot(b.head, 0.12 + sin(t * 4 + s - 0.9) * 0.2, 0, cos(t * 4 + s - 0.9) * 0.26).rot(b.jaw, 0.3); arm(0, 0.04, 0.02, -0.02, 0.3, 0.2); arm(1, 0.04, 0.02, -0.02, 0.3, 0.2); }
  if (q.dance) { const u = t * 6.6 + s, k = sin(u * 0.5), e = abs(sin(u)); p.mov(b.body, k * 0.035, -e * 0.02, 0).rot(b.body, 0, k * 0.35, -k * 0.1).rot(b.head, 0, -k * 0.2, k * 0.2); for (const i of [0, 1]) { const w = i ? -k : k; arm(i, -0.02, 0.2 + w * 0.13, 0.05, -0.5, -0.4 - w * 0.3); if (!four && b.shinL !== undefined) p.reach(2 + i, 0, max(0, w) * 0.05, max(0, w) * 0.03, max(0, w) * 0.4); } }
  if (q.fear) { const u = t * 21 + s; p.rot(b.body, -0.1, 0, sin(u * 0.5) * 0.05).rot(b.head, -0.12, 0, 0).rot(b.jaw, 0.5); arm(0, -0.02, 0.31 + sin(u) * 0.03, 0.02 + cos(u) * 0.04, -0.6, -0.5); arm(1, -0.02, 0.31 - sin(u) * 0.03, 0.02 - cos(u) * 0.04, -0.6, -0.5); }
  if (q.lift > 0.05) { const k = q.lift, u = t * 10 + s; p.rot(0, sin(t * 2 + s) * 0.35 * k, t * 2, cos(t * 1.7 + s) * 0.35 * k); arm(0, 0.04 * k, (0.17 + sin(u * 0.8) * 0.05) * k, cos(u) * 0.05 * k, -0.4 * k, 0.3 * k); arm(1, 0.04 * k, (0.17 - sin(u * 0.8) * 0.05) * k, -cos(u) * 0.05 * k, -0.4 * k, 0.3 * k); for (const i of four ? [0, 1, 2, 3] : [2, 3]) { const w = u + i * PI; p.reach(i, 0, (0.03 + max(0, cos(w)) * 0.03) * k, sin(w) * 0.07 * k, 0.5 * k); } }
  if (q.sleep) { p.rot(b.body, 0.26).rot(b.head, 0.34 + sin(t * 1.3) * 0.03, 0, 0.14).mov(b.body, 0, -0.012, 0); arm(0, -0.01, -0.015, 0.03, 0.2); arm(1, -0.01, -0.015, 0.03, 0.2); }
  if (q.eat) { const u = sin(t * 18); p.rot(b.body, 0.6).rot(b.head, 0.3 + u * 0.16).rot(b.jaw, 0.25 - u * 0.25); arm(0, -0.03, 0.06 + u * 0.02, 0.1); arm(1, -0.03, 0.06 - u * 0.02, 0.1); }
  if (q.dig) { const u = t * 9, k = sin(u); p.rot(b.body, 0.25 + k * 0.14).rot(b.head, 0.05 - k * 0.1); arm(1, -0.02, 0.14 - k * 0.16, 0.08 + k * 0.07, -0.4 + k * 0.9); arm(0, -0.03, 0.05, 0.08); }
  if (q.charge) p.rot(b.head, 0.34).rot(b.body, 0.08);
}
const ROAR = both([-0.05, 0.2, 0.05, -0.6, 0, -0.5], { b: [-0.14, 0, 0], h: [-0.2, 0, 0], o: [0, 0.06, 0], j: 0.6, q: 0.05 });
export { add as pose, both };

// The rhythm of a fighter. The game may run at three times its speed, but an eye never does: a blow is only seen when every part of it takes long enough.
// So a blow has its own time, in real seconds. When the blows come faster than that, one swing stands for two or three of them, and it starts exactly on one that is real.
// Leaves in Q: a time since the blow (0.48 is a whole one), w gathering for the next 0..1, w0 how far it had gathered when it struck
const SWING = 0.25, LAST = 0.44, REST = 0.26;
export function rhythm(Q, now, hit, next, still) {
  if (hit) { const gap = now - (Q.last ?? -9); Q.last = now; Q.every = gap > 2.5 ? 9 : Q.every < 2.5 ? lerp(Q.every, gap, 0.35) : gap; const n = Q.every < SWING ? Math.ceil(SWING / Q.every) : 1, C = Q.every * n; if (now - (Q.t0 ?? -9) >= (n > 1 ? C - Q.every * 0.5 : min(0.2, C * 0.8))) { Q.t0 = now; Q.R = clamp(C * 0.6, 0.17, LAST); Q.U = clamp(C - Q.R, 0.08, REST); Q.w0 = Q.w || 0; Q.n = (Q.n || 0) + 1; } }
  if (still) { Q.t0 = -9; Q.a = 9; Q.w = 0; return Q; } const u = now - (Q.t0 ?? -9), since = now - (Q.last ?? -9); Q.a = u < (Q.R || LAST) ? (u / (Q.R || LAST)) * 0.48 : 0.48 + u - (Q.R || LAST); if (u < (Q.R || 0)) { Q.w = 0; return Q; }
  const W = Q.U || REST; let w = Q.every < SWING && since < max(0.3, Q.every * 2.4) ? clamp((u - Q.R) / W) : next < W ? clamp(1 - next / W) : 0; if (w > 0) Q.held = now; else { const h = now - (Q.held ?? -9); w = h < 0.22 ? (Q.w || 0) * (1 - h / 0.22) : 0; } Q.w = w; return Q; // nobody came: it lets its arms down again
}
