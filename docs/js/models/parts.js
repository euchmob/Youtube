// Shared body parts and animation snippets.
import { curve2 } from '../gfx/geo.js';
import { TAU, PI, clamp, ease } from '../core/util.js';
export { curve2, TAU, PI, clamp, ease };
export const { sin, cos, abs, max, min, pow } = Math;

// chibi biped skeleton: body, head, arms, legs
export function rig(g, o = {}) {
  const { hip = 0.2, neck = 0.5, sh = 0.2, shY = 0.44, leg = 0.1 } = o;
  g.bone('body', [0, hip, 0]);
  g.bone('head', [0, neck, 0], 'body');
  g.bone('armL', [-sh, shY, 0], 'body'); g.bone('armR', [sh, shY, 0], 'body');
  g.bone('legL', [-leg, hip, 0]); g.bone('legR', [leg, hip, 0]);
  return g;
}
export function legs(g, c, shoe, o = {}) {
  const { x = 0.1, r = 0.062, hip = 0.22, foot = [0.075, 0.05, 0.105] } = o;
  for (const [n, s] of [['legL', -1], ['legR', 1]]) {
    g.to(n).limb([s * x, hip, 0], [s * x * 1.05, 0.07, 0], r, { c });
    g.ball(foot, [s * x * 1.1, foot[1], 0.03], { c: shoe });
  }
  return g;
}
// arm hanging from the shoulder; returns the hand position
export function arm(g, side, c, hand, o = {}) {
  const { sh = 0.2, y = 0.44, to = [0.09, -0.16, 0.08], r = 0.052, hr = 0.062 } = o;
  const n = side < 0 ? 'armL' : 'armR', a = [side * sh, y, 0], b = [side * (sh + to[0]), y + to[1], to[2]];
  g.to(n).limb(a, b, [r, r * 0.92], { c });
  g.ball(hr, b, { c: hand });
  return b;
}
// hide accessories the hero has not earned yet
export function tiers(P, b, s) {
  const l = s.lvl || 1;
  if (l < 2) P.hide(b.l2);
  if (l < 3) P.hide(b.l3);
  const a = l >= 4 && s.br === 1, c = l >= 4 && s.br === 2;
  if (!a) P.hide(b.ua);
  if (!c) P.hide(b.ub);
  return l >= 4 ? s.br : 0;
}
// quick strike curve: 0 -> 1 fast, then settles back
export const hit = (t, a = 0.07, d = 0.28) => (t < 0 ? 0 : t < a ? t / a : t < a + d ? 1 - ease.outCubic((t - a) / d) : 0);
export const blink = (P, b, t, seed = 0) => { const k = (t + seed * 3.7) % 3.6; if (k < 0.13) P.scl(b.eyes, 1, 0.12, 1); };
export function idle(P, b, t, s, k = 1) {
  const q = t * 2.3 + (s.seed || 0) * 5;
  P.scl(b.body, 1 - 0.012 * sin(q) * k, 1 + 0.022 * sin(q) * k, 1 - 0.012 * sin(q) * k);
  P.rot(b.head, 0.03 * sin(q * 0.5) * k, 0.07 * sin(q * 0.31) * k, 0.025 * sin(q * 0.43) * k);
  blink(P, b, t, s.seed || 0);
}
export function walk(P, b, t, o = {}) {
  const { f = 9, leg = 0.75, arm = 0.6, bob = 0.045, roll = 0.07 } = o, q = t * f;
  P.rot(b.legL, sin(q) * leg); P.rot(b.legR, -sin(q) * leg);
  P.rot(b.armL, -sin(q) * arm); P.rot(b.armR, sin(q) * arm);
  P.mov(b.body, 0, abs(cos(q)) * bob, 0); P.rot(b.body, 0.05, 0, sin(q) * roll);
}
export const teeth = (g, n, w, y, z, h, o = {}) => { for (let i = 0; i < n; i++) { const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1; g.cone(o.r || (w / n) * 0.9, h, [u * w, y, z - abs(u) * (o.curve || 0)], { c: o.c || '#ffffff', r: h < 0 ? [PI, 0, 0] : undefined, seg: 6, ol: 0.35, ...o }); } };
