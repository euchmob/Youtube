// Parts that move by themselves. A bone's name says how: sx_ sy_ sz_ spin, ox_ oy_ oz_ orb_ circle, bob_ float, sw_ sway, fl_ flicker, fs_ flicker without turning, fg_ flag, sq_ breathe, wg flap.
const { sin, cos, abs, PI } = Math;
const KIND = [[/^s([xyz])_/, 1], [/^o([xyz])_/, 2], [/^orb_/, 3], [/^bob_/, 4], [/^sw_/, 5], [/^fl_/, 6], [/^sq_/, 7], [/^fs_/, 8], [/^fg_/, 9]];
export function plan(v) { // which bones of this look move, worked out once
  if (v.auto) return v.auto; const A = []; for (const n in v.b) for (const [re, k] of KIND) { const m = re.exec(n); if (m) { let h = 0; for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) % 997; A.push([v.b[n], k, m[1] ? 'xyz'.indexOf(m[1]) : 1, h * 0.37]); break; } }
  A.wl = v.b.wgL; A.wr = v.b.wgR; A.wbl = v.b.wbL; A.wbr = v.b.wbR; return (v.auto = A);
}
// t seconds, s a number that makes this copy different, k how lively
export function auto(pose, v, t, s = 0, k = 1, spin = 1) {
  const A = plan(v); for (const [i, kind, ax, h] of A) switch (kind) {
    case 1: { const a = ((t * 3.4 * spin + s) % (PI * 2)); pose.rot(i, ax === 0 ? a : 0, ax === 1 ? a : 0, ax === 2 ? a : 0); break; }
    case 2: { const a = ((t * 1.5 * spin + s) % (PI * 2)); pose.rot(i, ax === 0 ? a : 0, ax === 1 ? a : 0, ax === 2 ? a : 0); break; }
    case 3: pose.rot(i, 0, (t * 1.7 + s) % (PI * 2), 0).mov(i, 0, sin(t * 2.3 + s + h) * 0.03, 0); break;
    case 4: pose.mov(i, 0, sin(t * 2.1 + s + h) * 0.028 * k, 0).rot(i, sin(t * 1.3 + s + h) * 0.05 * k, 0, cos(t * 1.1 + s * 2 + h) * 0.05 * k); break;
    case 5: pose.rot(i, sin(t * 1.35 + s + h) * 0.045 * k, 0, sin(t * 1.7 + s * 1.7 + h) * 0.06 * k); break;
    case 6: { const a = sin(t * 13 + s * 5 + h) * 0.5 + sin(t * 21.7 + h * 3) * 0.5; pose.scl(i, 1 - a * 0.07, 1 + a * 0.15, 1 - a * 0.07).rot(i, sin(t * 7.3 + h) * 0.07, t * 0.6 + h, cos(t * 8.9 + h) * 0.07); break; }
    case 8: { const a = sin(t * 13 + s * 5 + h) * 0.5 + sin(t * 21.7 + h * 3) * 0.5; pose.scl(i, 1 + a * 0.1).rot(i, sin(t * 7.3 + h) * 0.06, 0, cos(t * 8.9 + h) * 0.06); break; }
    case 9: pose.rot(i, 0, sin(t * 2.7 + s + h) * 0.3 + sin(t * 6.1 + s * 1.7 + h) * 0.14); break;
    case 7: { const a = 1 + sin(t * 3 + s + h) * 0.055 * k; pose.scl(i, a, a, a); break; }
  }
}
// wings: beat times a second, amp how wide, rest angle
export function flap(pose, v, t, beat, amp, rest = 0) { const A = plan(v); if (A.wl === undefined) return; const a = sin(t * beat * PI * 2) * amp + rest, b = sin(t * beat * PI * 2 - 0.9) * amp * 0.7; pose.rot(A.wl, 0, 0, a).rot(A.wr, 0, 0, -a); if (A.wbl !== undefined) pose.rot(A.wbl, 0, 0, b).rot(A.wbr, 0, 0, -b); }
