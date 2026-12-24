import { onSkin, inside } from './sculpt.mjs';
// Shared anatomy: a rig that every two legged figure uses, plus quick builders for faces, hands and feet.
const { max, min, hypot, sin, cos, PI, abs } = Math, add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), mid = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), dir = (a, b) => { const d = add(b, a, -1), l = hypot(...d) || 1; return d.map((v) => v / l); };
// o: hy head height, head [rx,ry,rz], hz, body [rx,ry,rz], by, tp, arm [x,y,z] shoulder, elbow, hand [x,y,z] wrist, leg [x,y,z] hip, foot height, eye [x,y,z] relative to the head centre
export function rig(m, o = {}) {
  const hy = o.hy ?? 0.76, hz = o.hz ?? 0.02, A = o.arm || [0.19, 0.47, 0.03], D = o.hand || [0.27, 0.3, 0.12], L = o.leg || [0.1, 0.17, 0.0], E = o.eye || [0.1, 0.02, 0.2], hip = L[1] + 0.05, an = o.ankle ?? 0.055;
  // the elbow stands out and back, the knee a little forward
  const u = dir(A, D), side = (() => { const v = [0.55, -0.35, -0.75], k = v[0] * u[0] + v[1] * u[1] + v[2] * u[2], q = add(v, u, -k), l = hypot(...q) || 1; return q.map((x) => x / l); })(), len = hypot(...add(D, A, -1)), B = o.elbow || add(mid(A, D, 0.48), side, len * (o.bend ?? 0.2)), K = o.knee || [L[0] + 0.008, (hip + an) / 2 + 0.005, L[2] + 0.018], F = [L[0] + 0.012, an, L[2] + 0.005];
  Object.assign(m, { H: [0, hy, hz], A, B, D, L, K, F, hip, E: [E[0], hy + E[1], hz + E[2]] });
  m.rig({ body: ['root', 0, o.pel ?? 0.22, 0], head: ['body', 0, o.nk ?? hy - 0.17, hz * 0.5], eyeL: ['head', ...m.E, 1], lidL: ['head', ...m.E, 1], armL: ['body', ...A, 1], foreL: ['armL', ...B, 1], handL: ['foreL', ...D, 1], legL: ['root', L[0], hip, L[2], 1], shinL: ['legL', ...K, 1], footL: ['shinL', ...F, 1] });
  if (o.ear) m.rig({ earL: ['head', o.ear[0], hy + o.ear[1], hz + o.ear[2], 1] }); if (o.jaw) m.rig({ jaw: ['head', 0, hy + o.jaw[0], hz + o.jaw[1]] }); if (o.tail) o.tail.forEach((t, i) => m.bone('tail' + (i + 1), i ? 'tail' + i : 'body', ...t));
  if (o.cape) m.rig({ cape1: ['body', 0, o.cape[0], o.cape[1]], cape2: ['cape1', 0, o.cape[0] - 0.2, o.cape[1] - 0.08] }); return m;
}
// A hand closed around something: palm, three fingers, a thumb. grip = the direction of the stick it holds, open = 1 for a flat hand
export function hand(g, D, B, r, s, o = {}) {
  const u = dir(B, D), G = o.grip || [0, 1, 0], k = G[0] * u[0] + G[1] * u[1] + G[2] * u[2]; let up = add(G, u, -k), l = hypot(...up); up = l < 0.1 ? [1, 0, 0] : up.map((v) => v / l); const n = [u[1] * up[2] - u[2] * up[1], u[2] * up[0] - u[0] * up[2], u[0] * up[1] - u[1] * up[0]], at = (a, b, c) => D.map((v, i) => v + (u[i] * a + up[i] * b + n[i] * c) * r), q = { m: 1, k: r * 0.22, kc: 0.001, ...o.q }, bone = o.bone || 'handL';
  g.ball(bone, at(0.05, 0, 0), [r * 0.86, r * 0.92, r * 0.8], s, { ...q, k: r * 0.5 });
  for (const [y, z] of [[0.62, 0.92], [0, 1], [-0.6, 0.9]]) if (o.open) g.tube(bone, [at(0.45, y, 0), at(1.05, y * 1.15, 0.12), at(1.55 * z, y * 1.3, 0.32)], [r * 0.36, r * 0.28], s, q); else g.tube(bone, [at(0.35, y, -0.5), at(1.0 * z, y, -0.34), at(1.0 * z, y, 0.42), at(0.42, y, 0.6)], [r * 0.38, r * 0.33], s, q);
  g.tube(bone, o.open ? [at(0.1, 0.7, 0.2), at(0.45, 1.15, 0.45), at(0.85, 1.35, 0.5)] : [at(-0.1, 0.35, 0.6), at(0.4, 0.75, 0.75), at(0.75, 0.35, 0.85)], [r * 0.4, r * 0.32], s, q); return g;
}
// limbs with elbows and knees. paint names may differ for sleeve, hand, trouser, shoe. brace: a guard on the lower arm, cuff: a ring at the wrist
export function limbs(m, g, o = {}) {
  const { A, B, D, L, K, F } = m, r = o.r ?? 0.05, sl = o.sleeve || o.skin, hd = o.hand || o.skin, tr = o.trouser || o.skin, sh = o.shoe || o.skin, hr = o.hr ?? 0.058, lr = o.lr ?? 0.066, q = { m: 1, kc: 0.001 };
  if (o.arms !== 0) {
    const W = mid(B, D, 0.86); g.ball('armL', A, r * (o.puff ?? 1.18), sl, { ...q, k: 0.04 }).cap('armL', A, B, r * 1.06, r * 0.92, sl, { ...q, k: 0.03, b2: 'foreL' }).cap('foreL', B, W, r * 0.94, r * 0.84, o.fore || sl, { ...q, k: 0.02 });
    if (o.brace) { const a = mid(B, D, 0.3), b = mid(B, D, 0.84); g.cap('foreL', a, b, r * 1.12, r * 1.02, o.brace, { ...q, k: 0.002 }); for (const p of [a, b]) g.tor('foreL', p, r * 1.05, r * 0.2, o.lace || o.brace, { m: 1, to: dir(B, D), k: 0.003 }); }
    if (o.cuff) g.tor('foreL', mid(B, D, 0.8), r * 0.98, r * 0.3, o.cuff, { m: 1, to: dir(B, D), fl: 1.3, k: 0.004 });
    if (o.fingers !== 0) hand(g, D, B, hr, hd, { grip: o.grip, open: o.open }); else g.ball('handL', D, hr, hd, { ...q, k: 0.012 });
  }
  if (o.legs === 0) return; const top = [L[0], m.hip, L[2]], f = o.foot || [0.068, 0.046, 0.098], fz = L[2] + f[2] * 0.42, x = L[0] + 0.014;
  g.cap('legL', top, K, lr * 1.1, lr * 0.94, tr, { ...q, k: 0.035, b2: 'shinL' }).cap('shinL', K, F, lr * 0.92, lr * 0.78, o.boot || tr, { ...q, k: 0.02 });
  g.ball('footL', [x, f[1] * 0.92, L[2] - f[2] * 0.12], [f[0] * 0.86, f[1] * 1.02, f[2] * 0.6], sh, { ...q, k: 0.02 }).ball('footL', [x + 0.004, f[1] * 0.8, fz + f[2] * 0.22], [f[0], f[1] * 0.84, f[2] * 0.66], sh, { ...q, k: 0.03 });
  if (o.sole) g.box('footL', [x + 0.003, 0.008, L[2] + f[2] * 0.26], [f[0] * 0.94, 0.012, f[2] * 0.92], o.sole, { ...q, r: 0.012, k: 0.003 });
  if (o.rim) g.tor('shinL', mid(K, F, o.rimAt ?? 0.18), lr * 0.98, lr * 0.26, o.rim, { m: 1, fl: 1.5, k: 0.004 });
  if (o.toes) for (const t of [-1, 0, 1]) g.ball('footL', [x + t * f[0] * 0.55, f[1] * 0.62, fz + f[2] * (0.72 - abs(t) * 0.12)], [f[0] * 0.3, f[1] * 0.5, f[0] * 0.34], o.toes, { ...q, k: 0.012 });
}
// the group the eyes sit in: the solid one that reaches out furthest at the place of the eye (never glass or jelly)
const faceOf = (m) => { const h = m.groups.find((h) => h.name === 'head' && h.P.length); let best = null, bd = 0.045; for (const g of h ? [h] : m.groups) { if (!g.P.length || g.node) continue; const s = m.slots[g.P.find((p) => p.slot >= 0)?.slot]; if (s?.a !== undefined) continue; const d = inside(g, m.E); if (h || d < bd) { bd = d; best = g; } } return best; };
// Eyes that sit in the head: skin all around the ball, an almond opening with a dark edge, a lid that closes and a brow.
// o: r size, iris, iris2, p pupil [x,y], i iris [x,y], yaw, lid paint, open 0..60 how wide awake, tilt mood in degrees, brow paint, sock 0 = a ball that stands out (robots, frogs)
export function eyes(m, g, o = {}) {
  const r = o.r || 0.075, R = Array.isArray(r) ? r : [r, r * 1.1, r * 0.95], q = min(R[0], R[1]), yaw = o.yaw ?? 14, pitch = o.pitch ?? 0, skin = o.lid || o.skin || 'skin', H = o.on || faceOf(m), E = m.E, open = o.open ?? 46, tilt = o.tilt ?? 0, lash = o.lash || 'lash', sock = o.sock !== 0 && o.lid !== 0 && H;
  if (!m.slots.some((s) => s.name === lash && s.c)) m.pal({ [lash]: ['#24161c', { r: 0.5 }] });
  // the ball sits in the head, however the head was made
  if (sock && o.deep !== 0) { const fw = [sin((yaw * PI) / 180), 0, cos((yaw * PI) / 180)], d = inside(H, E) + (o.deep ?? 0.42) * R[2]; if (d > 0) { for (let c = 0; c < 3; c += 2) E[c] -= fw[c] * min(d * 1.15, 0.05); for (const n of ['eye', 'lid']) for (const [q, x] of [['L', 1], ['R', -1]]) m.bones[m.b(n + q)].p = [E[0] * x, E[1], E[2]]; } }
  // a point on the ball, seen from the eye: a to the side, b up, in degrees
  const RAD = PI / 180, on = (a, b, k) => { const x = sin(a * RAD) * cos(b * RAD) * R[0] * k, y = sin(b * RAD) * R[1] * k, z = cos(a * RAD) * cos(b * RAD) * R[2] * k, cp = cos(pitch * RAD), sp = sin(pitch * RAD), y1 = y * cp + z * sp, z1 = -y * sp + z * cp, cy = cos(yaw * RAD), sy = sin(yaw * RAD); return [E[0] + x * cy + z1 * sy, E[1] + y1, E[2] - x * sy + z1 * cy]; };
  if (sock) {
    const up = 18 + open * 0.62, lo = o.low ?? 44, W = o.wide ?? 62, sl = o.slant ?? 5, ti = tilt * 0.9, Lu = o.liner ?? 9, edge = (f) => { const t = f * PI * 2, x = -cos(t), c = abs(sin(t)) ** 1.15; return f < 0.5 ? [W * x, sl * x + c * (up + x * ti)] : [W * x, sl * x - c * lo]; };
    const out = (f) => { const [a, b] = edge(f), t = f * PI * 2; return [a - cos(t) * (cos(t) > 0 ? (o.si ?? 11) : (o.sx ?? 17)), b + sin(t) * (f < 0.5 ? (o.su ?? 24) : (o.sd ?? 20)) + 0]; };
    const n0 = H.P.length; H.ball('head', E, R.map((v) => v * 1.12), skin, { m: 1, k: o.ks ?? 0.03, kc: 0.004, rot: [-pitch, yaw, 0] }); const n1 = H.P.length; for (let i = n0; i < n1; i++) H.P[i].bulge = 1;
    // the opening is cut along rays from the middle of the ball, a little wider than the lids
    for (const sd of [1, -1]) H.fn('head', [E[0] * sd, E[1], E[2]], max(...R) * 2.2, (x, y, z) => { const X = (x * sd) / R[0], Y = y / R[1], Z = z / R[2], l = hypot(X, Y, Z) || 1e-6, a = Math.atan2(X, Z) / RAD, b = Math.asin(max(-1, min(1, Y / l))) / RAD, t = a / (W + 4), c = max(0, 1 - t * t) ** 0.575, k = max(b - (sl * t + c * (up + t * ti) + 7), sl * t - c * lo - 6 - b, abs(a) - W - 4); return max(k * RAD * l * q * 0.7, (0.5 - l) * q, (l - 1.24) * q); }, skin, { sub: 1, rot: [-pitch, yaw * sd, 0], k: 0.006, kc: 0.001 });
    for (let i = n1; i < H.P.length; i++) H.P[i].eye = 1;
    const L = m.groups.find((h) => h.name === 'lash') || m.g('lash', { k: 0.003, res: 0.0075, noOcc: 1 }); L.socket(E, R, { on: H, skin, lash, yaw, pitch, edge, out, liner: (f) => (f < 0.5 ? 2 + Lu * sin(min(1, f * 2.1) * PI * 0.62) : 2 + (o.lower ?? 1.5) * (f < 0.75 ? 1 : 0.4)), lift: (f) => (f < 0.5 ? 0.05 * sin(f * PI * 2) : 0.012) });
    if (o.lashes) for (const [a, l] of [[34, 0.5], [50, 0.62], [64, 0.6]]) { const c = (1 - (a / W) ** 2 > 0 ? 1 - (a / W) ** 2 : 0) ** 0.575, b = sl * (a / W) + c * (up + (a / W) * ti); L.cap('head', on(a, b + 3, 1.08), on(a * 1.14, b + 17, 1.1 + l * 0.42), q * 0.085, q * 0.018, lash, { m: 1 }); }
    m.short(E, R.map((v) => v * 1.32), { m: 1, k: 0, e: 0.8 });
  }
  g.eye('eyeL', E, R, { m: 1, yaw, pitch, p: o.p || [20, 24], i: o.i || [38, 42], iris: o.iris || 'iris', iris2: o.iris2 || (o.iris && o.iris !== 'iris' ? o.iris : 'iris2'), white: o.white, x: o.x ?? -5, y: o.y ?? -1, rim: sock ? 0 : o.rim });
  if (o.lid !== 0) { const rest = sock ? max(open, 40) + 34 : open; g.lid('lidL', E, R, skin, { m: 1, yaw, pitch, f: sock ? 1.035 : 1.07, open: rest, tilt: sock ? 0 : tilt, ...(sock ? { far: 2.3, shut: (o.low ?? 44) + 26, r0: max(0, rest - 25 - open * 0.62) } : {}) }); } // it rests out of sight
  if (o.brow) { const y = E[1] + R[1] * 1.42 + (o.by ?? 0), w = o.bw ?? 0.016, b = o.bt ?? 0.1, T = H && o.bg !== 0 ? m.groups.find((h) => h.name === 'brow') || m.g('brow', { k: 0.006, res: 0.0085 }) : g, z = E[2] + R[2] * (o.bz ?? 0.35); const pt = [[E[0] - q * 0.85, y - R[1] * 0.02, z + q * 0.18], [E[0] - q * 0.2, y + R[1] * (0.1 + b * 0.5), z + q * 0.16], [E[0] + q * 0.55, y + R[1] * (0.12 + b), z - q * 0.12], [E[0] + q * 1.05, y + R[1] * (b - 0.02), z - q * 0.5]]; m.rig({ browL: ['head', E[0], y, z, 1] }); T.tube('browL', H && o.bg !== 0 ? pt.map((p) => onSkin(H, p, w * 0.55)) : pt, (t) => w * (1.15 - 0.95 * t * t), o.brow, { m: 1 }); }
}
// a mouth cut into the face: w width, d how far it smiles, at = [y,z] from the head centre
export function smile(m, g, o = {}) {
  const [, y, z] = m.H, w = o.w ?? 0.07, d = o.d ?? 0.03, yy = y + (o.at?.[0] ?? -0.09), zz = z + (o.at?.[1] ?? 0.2), b = o.bone || 'head'; m.short([0, yy, zz], [w * 1.2, d + 0.03, 0.05], { k: 0.1, e: 0.8 });
  if (o.open) { g.ball(b, [0, yy, zz], [w * 0.8, d * 1.2, 0.05], o.in || 'mouth', { sub: 1, k: 0.008 }).ball(b, [0, yy - d * 0.7, zz - 0.022], [w * 0.5, d * 0.6, 0.03], o.tongue || 'tongue', { k: 0.004 }); if (o.teeth) g.box(b, [0, yy + d * 0.72, zz - 0.012], [w * 0.5, d * 0.22, 0.016], o.teeth, { r: 0.006, k: 0.002 }); return; }
  (m.groups.find((h) => h.name === 'mouth') || m.g('mouth', { noOcc: 1 })).seam(b, [[-w * 1.06, yy + d * 1.1, zz - w * 0.42], [-w * 0.8, yy + d * 0.35, zz - w * 0.2], [-w * 0.4, yy - d * 0.05, zz - w * 0.04], [0, yy + (o.lip ? d * 0.3 : 0), zz], [w * 0.4, yy - d * 0.05, zz - w * 0.04], [w * 0.8, yy + d * 0.35, zz - w * 0.2], [w * 1.06, yy + d * 1.1, zz - w * 0.42]], o.r ?? 0.0046, o.in || 'mouth', { on: g });
}
// A skirt or coat tail that hangs in folds: y0 hem, y1 waist, r0 and r1 their radius, n folds, zig = points along the hem
export function skirt(g, bone, o, s, q = {}) {
  const { y0, y1, r0, r1, n = 9, amp = 0.07, zig = 0, t = 0.012, rz = 0.88, open = 0 } = o, h = y1 - y0, c = [0, (y0 + y1) / 2, 0]; return g.fn(bone, c, max(r0, r1) * 1.25 + h * 0.6, (x, y, z) => { const v = min(1, max(0, (y + h / 2) / h)), f = Math.atan2(x, z / rz), e = 1 - v, R = r1 + (r0 - r1) * e ** (o.pow ?? 0.8), w = R * (1 + amp * e * sin(f * n + 0.7) + amp * 0.4 * e * sin(f * (n * 2 + 1))), l = hypot(x, z / rz), a = abs(l - w) - t, hem = zig ? zig * (abs(((f * zig0(o)) / PI + 20) % 2 - 1) - 0.5) * 2 : 0, b = max(-(y + h / 2) + hem, y - h / 2), side = open ? open * R - abs(f) * l : -1; const d1 = max(a, b, z > 0 ? side : -1); return (d1 > 0 ? hypot(max(a, 0), max(b, 0)) : d1) * 0.72 - 0.003; }, s, { k: 0.01, ...q });
}
const zig0 = (o) => o.zn ?? 8;
export const swap = (list, v) => Object.fromEntries(list.map((n) => [n, v]));
export const FACE = { mouth: ['#5e1626', { r: 0.4 }], tongue: ['#f0657c', { r: 0.3, t: 0.5 }], teeth: ['#fffaf0', { r: 0.2, t: 0.3 }], lash: ['#24161c', { r: 0.5 }], iris: ['#2f6fe0', { r: 0.08 }], iris2: ['#8ad0ff', { r: 0.08 }], blush: ['#ff9a9a', { r: 0.6 }] };
// whiskers: n on each side, from the cheek at c, l long
export function whisk(m, c, o = {}) { const { n = 3, l = 0.13, r = 0.0016, s = 'whisk', droop = 0.02 } = o; if (!m.slots.some((q) => q.name === s && q.c)) m.pal({ [s]: ['#fffaf4', { r: 0.4 }] }); const g = m.groups.find((h) => h.name === 'whisk') || m.g('whisk', { noOcc: 1 }); for (let i = 0; i < n; i++) { const a = (i / max(1, n - 1) - 0.5) * 0.5; g.seam('head', [[c[0], c[1] - i * 0.008, c[2]], [c[0] + l * 0.55, c[1] - i * 0.008 - a * l * 0.7 + 0.008, c[2] - l * 0.08], [c[0] + l, c[1] - i * 0.008 - a * l * 1.6 - droop, c[2] - l * 0.3]], (t) => r * (1 - t * 0.85), s, { m: 1, free: [0, 0, 1] }); } }
