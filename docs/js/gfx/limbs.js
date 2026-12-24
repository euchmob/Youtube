// Arms and legs that reach. A pose says where a hand or a foot should be; here shoulder, elbow and wrist are turned so that it gets there.
// So feet stay on the ground while the body sways above them, and an elbow always bends the way an elbow bends.
const { sin, cos, asin, atan2, sqrt, min, max, hypot, abs } = Math;
const CH = [['armL', 'foreL', 'handL'], ['armR', 'foreR', 'handR'], ['legL', 'shinL', 'footL'], ['legR', 'shinR', 'footR']];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// turns the way Pose.rot does: first z, then x, then y
const euler = (x, y, z) => { const cx = cos(x), sx = sin(x), cy = cos(y), sy = sin(y), cz = cos(z), sz = sin(z); return [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx, cx * sz, cx * cz, -sx, -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx]; };
const mul = (a, b) => [a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8], a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8], a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8]];
const mulT = (a, b) => [a[0] * b[0] + a[3] * b[3] + a[6] * b[6], a[0] * b[1] + a[3] * b[4] + a[6] * b[7], a[0] * b[2] + a[3] * b[5] + a[6] * b[8], a[1] * b[0] + a[4] * b[3] + a[7] * b[6], a[1] * b[1] + a[4] * b[4] + a[7] * b[7], a[1] * b[2] + a[4] * b[5] + a[7] * b[8], a[2] * b[0] + a[5] * b[3] + a[8] * b[6], a[2] * b[1] + a[5] * b[4] + a[8] * b[7], a[2] * b[2] + a[5] * b[5] + a[8] * b[8]]; // a turned back, then b
const app = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]], appT = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
// the shortest turn that takes direction a to direction b
const swing = (a, b) => { const c = dot(a, b), v = cross(a, b); if (c < -0.9999) return [1, 0, 0, 0, -1, 0, 0, 0, -1]; const k = 1 / (1 + c); return [c + v[0] * v[0] * k, v[0] * v[1] * k - v[2], v[0] * v[2] * k + v[1], v[1] * v[0] * k + v[2], c + v[1] * v[1] * k, v[1] * v[2] * k - v[0], v[2] * v[0] * k - v[1], v[2] * v[1] * k + v[0], c + v[2] * v[2] * k]; };
const frame = (u, n) => { const w = cross(u, n); return [u[0], n[0], w[0], u[1], n[1], w[1], u[2], n[2], w[2]]; }, mulBT = (a, b) => [a[0] * b[0] + a[1] * b[1] + a[2] * b[2], a[0] * b[3] + a[1] * b[4] + a[2] * b[5], a[0] * b[6] + a[1] * b[7] + a[2] * b[8], a[3] * b[0] + a[4] * b[1] + a[5] * b[2], a[3] * b[3] + a[4] * b[4] + a[5] * b[5], a[3] * b[6] + a[4] * b[7] + a[5] * b[8], a[6] * b[0] + a[7] * b[1] + a[8] * b[2], a[6] * b[3] + a[7] * b[4] + a[8] * b[5], a[6] * b[6] + a[7] * b[7] + a[8] * b[8]]; // a, then b turned back

// what the limbs of a look measure, worked out once
export function chains(v) {
  if (v.limb) return v.limb; const B = v.model.h.bones || [], at = (n) => B.find((q) => q[0] === n);
  return (v.limb = CH.map(([a, f, h], k) => {
    const ia = v.b[a], A = at(a), F = at(f), D = at(h); if (ia === undefined || !F || !D) return null; const jf = v.b[f], jh = v.b[h], P = A.slice(2, 5), Q = F.slice(2, 5), R = D.slice(2, 5), e = unit(sub(R, P)), q = sub(Q, P), l = dot(q, e), pole = unit([q[0] - e[0] * l, q[1] - e[1] * l, q[2] - e[2] * l]), n = cross(e, pole);
    return { ia, jf, jh, A: P, B: Q, D: R, la: hypot(...q), lb: hypot(...sub(R, Q)), e, pole, f0: frame(unit(q), n), g0: frame(unit(sub(R, Q)), n), two: jf !== undefined && jh !== undefined, root: k > 1 ? A[1] === 0 : false, body: v.b.body };
  }));
}
function put(p, i, m, before) { // before: what the pose already asked for comes on top of the reach
  const o = i * 9, d = p.d; if (d[o] || d[o + 1] || d[o + 2]) { const E = euler(d[o], d[o + 1], d[o + 2]); m = before ? mul(E, m) : mul(m, E); } const s = max(-1, min(1, -m[5])); d[o] = asin(s); if (abs(s) < 0.9999) { d[o + 1] = atan2(m[2], m[8]); d[o + 2] = atan2(m[3], m[4]); } else { d[o + 1] = atan2(-m[6], m[0]); d[o + 2] = 0; } p.on[i] = 1;
}
// bends every limb the pose has something to say about. p.lim: one bit for each of them
export function limbs(v, p) {
  const L = chains(v), d = p.d, on = p.lim; p.lim = 0; let R = null, P = null, M = null; const ib = v.b.body; if (ib !== undefined && p.on[ib]) { const o = ib * 9; R = euler(d[o], d[o + 1], d[o + 2]); P = [v.pivot[ib * 3], v.pivot[ib * 3 + 1], v.pivot[ib * 3 + 2]]; M = [d[o + 3], d[o + 4], d[o + 5]]; }
  for (let k = 0; k < 4; k++) {
    const c = L[k]; if (!(on & (1 << k)) || !c) continue; const o = k * 6, I = p.ik, { A, D, la, lb } = c; let T = [D[0] + I[o], D[1] + I[o + 1], D[2] + I[o + 2]], S = A, W = I[o + 3] || I[o + 4] || I[o + 5] ? euler(I[o + 3], I[o + 4], I[o + 5]) : null;
    if (k > 1) { if (c.root && R) { const q = app(R, sub(A, P)); S = [P[0] + M[0] + q[0], P[1] + M[1] + q[1], P[2] + M[2] + q[2]]; } } // the hips go where the body goes, the feet do not
    else if (p.four && R) { T = appT(R, [T[0] - P[0] - M[0], T[1] - P[1] - M[1], T[2] - P[2] - M[2]]); T = [T[0] + P[0], T[1] + P[1], T[2] + P[2]]; W = W ? mulT(R, W) : [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]]; }
    else { const up = T[1] - A[1]; if (up > 0) S = [A[0], A[1] + up * 0.16, A[2]]; } // a raised arm lifts its shoulder
    let q = sub(T, S), l = hypot(q[0], q[1], q[2]); const e = l > 1e-5 ? [q[0] / l, q[1] / l, q[2] / l] : c.e, w = c.ia * 9; if (S !== A) { d[w + 3] += S[0] - A[0]; d[w + 4] += S[1] - A[1]; d[w + 5] += S[2] - A[2]; }
    if (!c.two) { put(p, c.ia, swing(c.e, e), true); continue; }
    l = max(abs(la - lb) + 0.012, min((la + lb) * 0.997, l)); const po = app(swing(c.e, e), c.pole), ca = max(-1, min(1, (la * la + l * l - lb * lb) / (2 * la * l))), h = la * ca, r = la * sqrt(1 - ca * ca), n = cross(e, po), u = [(e[0] * h + po[0] * r) / la, (e[1] * h + po[1] * r) / la, (e[2] * h + po[2] * r) / la], g = [(e[0] * l - u[0] * la) / lb, (e[1] * l - u[1] * la) / lb, (e[2] * l - u[2] * la) / lb];
    const Ru = mulBT(frame(u, n), c.f0), Rl = mulBT(frame(g, n), c.g0); put(p, c.ia, Ru, true); put(p, c.jf, mulT(Ru, Rl)); put(p, c.jh, W ? mulT(Rl, W) : [Rl[0], Rl[3], Rl[6], Rl[1], Rl[4], Rl[7], Rl[2], Rl[5], Rl[8]]);
  }
}
