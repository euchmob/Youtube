// Shared anatomy: a rig that every two legged hero uses, plus quick builders for faces, hands and feet.
const { max, min } = Math;
// o: hy head height, head [rx,ry,rz], hz, body [rx,ry,rz], by, tp, arm [x,y,z] shoulder, hand [x,y,z], leg [x,y,z], eye [x,y,z] relative to the head centre
export function rig(m, o = {}) {
  const hy = o.hy ?? 0.76, hz = o.hz ?? 0.02, A = o.arm || [0.19, 0.47, 0.03], D = o.hand || [0.27, 0.3, 0.12], L = o.leg || [0.1, 0.17, 0.0], E = o.eye || [0.1, 0.02, 0.2];
  m.H = [0, hy, hz]; m.A = A; m.D = D; m.L = L; m.E = [E[0], hy + E[1], hz + E[2]];
  m.rig({ body: ['root', 0, o.pel ?? 0.22, 0], head: ['body', 0, o.nk ?? hy - 0.17, hz * 0.5], eyeL: ['head', ...m.E, 1], lidL: ['head', ...m.E, 1], armL: ['body', ...A, 1], handL: ['armL', ...D, 1], legL: ['root', L[0], L[1] + 0.04, L[2], 1] });
  if (o.ear) m.rig({ earL: ['head', o.ear[0], hy + o.ear[1], hz + o.ear[2], 1] }); if (o.jaw) m.rig({ jaw: ['head', 0, hy + o.jaw[0], hz + o.jaw[1]] }); if (o.tail) o.tail.forEach((t, i) => m.bone('tail' + (i + 1), i ? 'tail' + i : 'body', ...t));
  if (o.cape) m.rig({ cape1: ['body', 0, o.cape[0], o.cape[1]], cape2: ['cape1', 0, o.cape[0] - 0.2, o.cape[1] - 0.08] }); return m;
}
// limbs. paint names may differ for sleeve, hand, trouser, shoe
export function limbs(m, g, o = {}) {
  const { A, D, L } = m, r = o.r ?? 0.05, sl = o.sleeve || o.skin, hd = o.hand || o.skin, tr = o.trouser || o.skin, sh = o.shoe || o.skin;
  if (o.arms !== 0) { g.cap('armL', A, D.map((v, i) => A[i] + (v - A[i]) * 0.86), r * 1.12, r * 0.95, sl, { m: 1, k: 0.035 }); g.ball('handL', D, (o.hr ?? 0.058), hd, { m: 1, k: 0.012 }); if (o.fingers !== 0) g.ball('handL', [D[0] - 0.035, D[1] + 0.012, D[2] + 0.028], (o.hr ?? 0.058) * 0.46, hd, { m: 1, k: 0.014 }); if (o.cuff) g.tor('handL', [D[0] - (D[0] - A[0]) * 0.2, D[1] + (A[1] - D[1]) * 0.24, D[2] - (D[2] - A[2]) * 0.22], r * 1.05, 0.014, o.cuff, { m: 1, to: [D[0] - A[0], D[1] - A[1], D[2] - A[2]], k: 0.004 }); }
  g.cap('legL', [L[0], L[1] + 0.02, L[2]], [L[0] + 0.01, 0.06, L[2] + 0.01], o.lr ?? 0.066, (o.lr ?? 0.066) * 0.9, tr, { m: 1, k: 0.03 }).ball('legL', [L[0] + 0.012, 0.036, L[2] + 0.045], o.foot || [0.068, 0.046, 0.098], sh, { m: 1, k: o.fk ?? 0.012 });
}
// o: r size, iris, iris2, p pupil [x,y], i iris [x,y], yaw, look, lid paint, open, tilt, brow paint
export function eyes(m, g, o = {}) {
  const r = o.r || 0.075, R = Array.isArray(r) ? r : [r, r * 1.12, r * 0.9], q = min(R[0], R[1]);
  g.eye('eyeL', m.E, R, { m: 1, yaw: o.yaw ?? 14, pitch: o.pitch ?? 0, p: o.p || [20, 24], i: o.i || [38, 42], iris: o.iris || 'iris', iris2: o.iris2 || o.iris || 'iris2', white: o.white, pupil: o.pupil, x: o.x ?? -6, y: o.y ?? -1, hl: o.hl || [[-15, 24, 0.27], [15, -16, 0.12]], hb: 'head', seg: o.seg });
  if (o.lid !== 0) g.lid('lidL', m.E, R, o.lid || o.skin || 'skin', { m: 1, yaw: o.yaw ?? 14, open: o.open ?? 46, tilt: o.tilt ?? 0 });
  if (o.brow) g.cap('head', [m.E[0] - q * 0.75, m.E[1] + R[1] * 1.32 + (o.by ?? 0), m.E[2] + 0.035], [m.E[0] + q * 0.8, m.E[1] + R[1] * (1.32 + (o.bt ?? 0.1)) + (o.by ?? 0), m.E[2] + 0.0], o.bw ?? 0.016, (o.bw ?? 0.016) * 0.7, o.brow, { m: 1, k: 0.004 });
}
// a mouth cut into the face: w width, d how far it smiles, at = [y,z] from the head centre
export function smile(m, g, o = {}) { const [, y, z] = m.H, w = o.w ?? 0.07, d = o.d ?? 0.03, yy = y + (o.at?.[0] ?? -0.09), zz = z + (o.at?.[1] ?? 0.2); if (o.open) { g.ball('head', [0, yy, zz], [w * 0.8, d * 1.2, 0.05], o.in || 'mouth', { sub: 1, k: 0.008 }).ball('head', [0, yy - d * 0.7, zz - 0.022], [w * 0.5, d * 0.6, 0.03], o.tongue || 'tongue', { k: 0.004 }); return; } g.tube('head', [[-w, yy + d, zz - w * 0.42], [-w * 0.5, yy + d * 0.16, zz - w * 0.06], [0, yy, zz], [w * 0.5, yy + d * 0.16, zz - w * 0.06], [w, yy + d, zz - w * 0.42]], o.r ?? 0.0085, o.in || 'mouth', { sub: 1, k: 0.004, k0: 0.004 }); }
export const swap = (list, v) => Object.fromEntries(list.map((n) => [n, v]));
export const FACE = { mouth: ['#7a1f33', { r: 0.4 }], tongue: ['#ff7088', { r: 0.3, t: 0.5 }], iris: ['#3a8fff', { r: 0.08 }], iris2: ['#8ad0ff', { r: 0.08 }], blush: ['#ff9a9a', { r: 0.6 }] };
