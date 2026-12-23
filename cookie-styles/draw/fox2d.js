// Foxy, drawn by hand in code: one puppet, many ways of painting it. 1000 x 1160 units, feet at y = 1090.
import { curve, poly, stroke, taper, hexa, mix, rng, lerp, clamp, smooth, canvas } from './ink.js';
export const W = 1200, H = 1160, FOOT = 1086;
export const PAL = {
  fur: '#f58530', furS: '#cf4f2a', furL: '#ffb25c', cream: '#fff1da', creamS: '#e9bda4', sock: '#4a2438', sockS: '#2f1428', sockL: '#6b3a50',
  green: '#2f9a63', greenS: '#1b6a5a', greenL: '#5cc47c', hood: '#1f7f63', hoodS: '#125352', hoodL: '#38a87c', lea: '#a25a35', leaS: '#6f3329', leaL: '#c9834c', gold: '#ffcb4d', goldS: '#d98a2b',
  wood: '#8c4a2c', woodS: '#5b2a22', woodL: '#bd7440', ink: '#2a1226', nose: '#2a1226', iris: '#58c93f', irisD: '#1f7a45', irisL: '#c8f562', white: '#ffffff', steel: '#dfe9f5', steelS: '#93a7c4', red: '#ef4a4a', redS: '#b02a45', blush: '#ff7a5c', inner: '#ffd9bd', innerS: '#e79a86',
};
const add = (P, x, y) => P.map((p) => [p[0] + x, p[1] + y, p[2]]);
const rotP = (P, a, cx, cy) => { const c = Math.cos(a), s = Math.sin(a); return P.map((p) => { const x = p[0] - cx, y = p[1] - cy; return [cx + x * c - y * s, cy + x * s + y * c, p[2]]; }); };
export function ik(ax, ay, bx, by, l1, l2, bend) { let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy); const m = l1 + l2 - 1; if (d > m) { bx = ax + (dx / d) * m; by = ay + (dy / d) * m; dx = bx - ax; dy = by - ay; d = m; } const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), b = Math.atan2(dy, dx) + a * bend; return [ax + Math.cos(b) * l1, ay + Math.sin(b) * l1, bx, by]; }

export class Fox2D {
  constructor(style) { this.s = style; this.p = { ...PAL, ...(style.pal || {}) }; }
  // one closed shape. o: s shade colour, l light colour, d how far the shade reaches in, w line weight, extra(c) more paint inside the shape
  shape(P, col, o = {}) {
    const c = this.c, st = this.s, C = o.raw ? P : curve(P, true, 10), path = poly(C); c.save();
    if (st.under) st.under(this, C, path, col, o);
    c.save(); c.clip(path); st.paint(this, C, path, col, o); if (o.extra) { st.inside?.(c); o.extra(c); c.shadowColor = 'transparent'; } if (st.over) st.over(this, C, path, col, o); c.restore();
    if (st.line && o.w !== 0) st.line(this, C, true, o); c.restore(); return C;
  }
  ink(P, w, o = {}) { const C = o.raw ? P : curve(P, false, 10); this.s.ink(this, C, w, o); }
  at(x, y, a, f, sx = 1, sy = sx) { const c = this.c; c.save(); c.translate(x, y); c.rotate(a); c.scale(sx, sy); c.translate(-x, -y); f(); c.restore(); }
  draw(c, q) {
    this.c = c; const s = this.s, L = (this.L = { headS: 1, legs: 0, fit: 1, ...s.prop }), br = Math.sin(q.t * 1), bob = br * 5 - (q.kick || 0) * 10; this.q = q; this.bob = bob; this.n = 0;
    const lean = (q.kick || 0) * -0.05 + (q.draw || 0) * -0.03, up = () => c.translate(0, -L.legs); c.save(); c.translate(500, FOOT); c.scale(L.fit, L.fit); c.translate(-500, -FOOT);
    c.save(); up(); this.tail(q); this.at(500, FOOT - 120, lean, () => { this.capeBack(q, bob); this.quiver(q, bob); }); c.restore(); this.legs(q); c.save(); up(); this.at(500, FOOT - 120, lean, () => { this.armFar(q, bob); this.torso(q, bob); this.head(q, bob); this.bow(q, bob); this.armNear(q, bob); }); c.restore(); c.restore();
  }
  tail(q) {
    const p = this.p, a = Math.sin(q.t * 1) * 0.05 + Math.sin(q.t * 1) * 0.03 + (q.kick || 0) * 0.08; this.at(430, 900, a, () => {
      const T = [[470, 880], [380, 962], [270, 985], [160, 950], [82, 860], [62, 745], [98, 640], [170, 560], [196, 486, 1], [250, 560], [286, 640], [276, 730], [300, 800], [380, 826]];
      this.shape(T, p.fur, { s: p.furS, l: p.furL, d: [-26, -34], w: 1.15, fur: 1, extra: (c) => {
        const tip = poly(curve([[196, 470], [300, 560], [330, 700], [268, 668, 1], [262, 726, 1], [222, 676, 1], [196, 742, 1], [162, 690, 1], [122, 752, 1], [110, 690, 1], [40, 740], [40, 560]], true, 10)); c.fillStyle = p.creamS; c.fill(tip); c.save(); c.clip(tip); c.translate(-20, -30); c.fillStyle = p.cream; c.fill(tip); c.restore(); } });
      this.ink([[118, 860], [150, 905], [205, 930]], 7, { soft: 1 }); this.ink([[250, 905], [300, 912], [345, 900]], 6, { soft: 1 }); this.ink([[150, 640], [176, 604], [190, 570]], 5, { soft: 1, c: p.creamS });
    });
  }
  capeBack(q, bob) { const p = this.p, w = Math.sin(q.t * 1 + 1) * 10 - (q.kick || 0) * 26; this.shape([[410, 600 + bob], [350, 680 + bob], [300, 800], [262 + w, 905, 1], [318 + w, 892], [348 + w * 0.8, 938, 1], [410 + w * 0.6, 905], [440 + w * 0.4, 942, 1], [560, 900], [620, 700], [560, 600]], p.hoodS, { s: mix(p.hoodS, p.ink, 0.35), d: [-14, -20], w: 1 }); }
  quiver(q, bob) {
    const p = this.p; this.at(360, 700 + bob, -0.42, () => { const y = bob;
      for (const [x, h, r] of [[322, 0, -0.1], [352, -30, -0.02], [384, -6, 0.07]]) this.at(x + 8, 640 + y, r, () => { this.ink([[x + 8, 640 + y], [x + 8, 500 + h + y]], 11, { c: p.woodL, line: 1, flat: 1 }); this.shape([[x + 8, 545 + h + y], [x - 14, 528 + h + y], [x - 14, 470 + h + y, 1], [x + 8, 492 + h + y, 1], [x + 30, 470 + h + y, 1], [x + 30, 528 + h + y]], p.red, { s: p.redS, d: [-10, -6], w: 0.75 }); });
      this.shape([[304, 610 + y], [410, 610 + y], [402, 800 + y], [384, 832 + y], [330, 832 + y], [312, 800 + y]], p.lea, { s: p.leaS, l: p.leaL, d: [-18, -10], w: 1 }); this.shape([[298, 606 + y], [416, 606 + y], [414, 642 + y], [300, 642 + y]], p.gold, { s: p.goldS, d: [-8, -9], w: 0.9 });
    });
  }
  legs(q) {
    if (this.L.boots) return this.boots(q);
    const p = this.p, k = this.L.legs; const leg = (x, dx, near) => {
      this.shape([[x - 48, 850 - k], [x + 48, 850 - k], [x + 40, 950], [x + 30 + dx * 0.4, 1010], [x - 36 + dx * 0.4, 1010], [x - 46, 950]], p.fur, { s: p.furS, l: p.furL, d: [-14, -6], w: 1 });
      this.shape([[x - 42 + dx * 0.3, 975, 1], [x - 14 + dx * 0.3, 992], [x + 4 + dx * 0.3, 972, 1], [x + 22 + dx * 0.3, 990], [x + 40 + dx * 0.3, 972, 1], [x + 40 + dx * 0.5, 1022], [x + 74 + dx, 1040], [x + 86 + dx, 1070], [x + 66 + dx, FOOT], [x - 34 + dx * 0.6, FOOT], [x - 50 + dx * 0.5, 1064], [x - 40 + dx * 0.4, 1020]], p.sock, { s: p.sockS, l: p.sockL, d: [-10, -14], w: 1 });
      this.ink([[x + 50 + dx, 1066], [x + 46 + dx, 1082]], 6, { flat: 1 });
    }; void k; leg(592, 26, 0); leg(438, -12, 1);
  }
  // slim leggings and high leather boots, for the taller styles
  boots(q) {
    const p = this.p, k = this.L.legs, leg = (x, dx, near) => {
      this.shape([[x - 40, 850 - k], [x + 42, 850 - k], [x + 34 + dx * 0.3, 950 - k * 0.3], [x + 28 + dx * 0.5, 985], [x - 30 + dx * 0.4, 985], [x - 36 + dx * 0.2, 940 - k * 0.3]], p.sock, { s: p.sockS, l: p.sockL, d: [-12, -6], w: 1 });
      this.shape([[x - 36 + dx * 0.35, 905], [x + 34 + dx * 0.4, 905], [x + 30 + dx * 0.55, 975], [x + 32 + dx * 0.7, 1024], [x + 70 + dx, 1042], [x + 84 + dx, 1068], [x + 70 + dx, FOOT], [x - 30 + dx * 0.7, FOOT], [x - 38 + dx * 0.7, 1060], [x - 28 + dx * 0.55, 1000], [x - 36 + dx * 0.45, 950]], p.lea, { s: p.leaS, l: p.leaL, d: [-14, -12], w: 1 });
      this.shape([[x - 48 + dx * 0.35, 880, 1], [x + 44 + dx * 0.35, 878, 1], [x + 48 + dx * 0.4, 926], [x + dx * 0.4, 946], [x - 50 + dx * 0.4, 926]], p.hood, { s: p.hoodS, l: p.hoodL, d: [-10, -12], w: 0.95 });
      this.shape([[x - 34 + dx * 0.6, 1000], [x + 32 + dx * 0.65, 996], [x + 38 + dx * 0.7, 1018], [x - 36 + dx * 0.6, 1022]], p.gold, { s: p.goldS, d: [-6, -8], w: 0.8 });
    }; leg(588, 34, 0); leg(446, -26, 1);
  }
  torso(q, bob) {
    const p = this.p, b = bob, sw = Math.sin(q.t * 1) * 4; this.shape([[428, 590 + b], [600, 590 + b], [622, 700 + b * 0.7], [640, 790 + b * 0.3], [676 + sw, 892, 1], [622 + sw, 880], [596 + sw, 916, 1], [540 + sw, 890], [508 + sw, 924, 1], [456 + sw, 892], [420 + sw, 914, 1], [392 + sw, 878], [354 + sw, 886, 1], [398, 780 + b * 0.3], [408, 700 + b * 0.7]], p.green, { s: p.greenS, l: p.greenL, d: [-26, -22], w: 1.05, extra: (c) => {
      c.fillStyle = p.greenS; for (const [x, w0] of [[470, 18], [560, 16]]) { c.beginPath(); c.moveTo(x, 800 + b * 0.3); c.quadraticCurveTo(x - 6, 860, x - 16, 930); c.lineTo(x + w0, 930); c.quadraticCurveTo(x + w0 * 0.6, 860, x + 6, 800 + b * 0.3); c.fill(); } } });
    // strap of the quiver, belt with a leaf buckle and a small bag
    this.shape([[424, 640 + b], [452, 612 + b], [636, 770 + b * 0.4], [622, 800 + b * 0.4]], p.lea, { s: p.leaS, l: p.leaL, d: [-6, -10], w: 0.85 });
    this.shape([[398, 772 + b * 0.3], [510, 794 + b * 0.3], [638, 772 + b * 0.3], [644, 812 + b * 0.3], [512, 836 + b * 0.3], [392, 812 + b * 0.3]], p.lea, { s: p.leaS, l: p.leaL, d: [-8, -12], w: 0.95 });
    this.shape([[520, 784 + b * 0.3], [556, 780 + b * 0.3], [560, 836 + b * 0.3], [522, 842 + b * 0.3]], p.gold, { s: p.goldS, d: [-8, -9], w: 0.9 }); this.shape([[398, 800 + b * 0.3], [462, 812 + b * 0.3], [462, 872 + b * 0.3], [430, 884 + b * 0.3], [394, 868 + b * 0.3]], p.lea, { s: p.leaS, l: p.leaL, d: [-10, -12], w: 0.9 }); this.ink([[396, 830 + b * 0.3], [430, 846 + b * 0.3], [462, 836 + b * 0.3]], 6);
  }
  // hands: where the bow is held and where the string is pulled
  hands(q, bob) { const d = q.draw || 0, k = q.kick || 0, bx = 878 + d * 22 + k * 10, by = 700 + bob * 0.7 - d * 24; return { bx, by, sx: lerp(806, 640, d) - k * 70, sy: lerp(706, 664, d) + bob * 0.7 + k * 26 }; }
  sleeve(a, w0, w1, col, o) { const [x0, y0, x1, y1] = a, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, ex = dx / l, ey = dy / l; this.shape([[x0 + nx * w0 - ex * 14, y0 + ny * w0 - ey * 14], [x0 + dx * 0.5 + nx * (w0 + w1) * 0.52, y0 + dy * 0.5 + ny * (w0 + w1) * 0.52], [x1 + nx * w1, y1 + ny * w1], [x1 + ex * w1 * 0.7, y1 + ey * w1 * 0.7], [x1 - nx * w1, y1 - ny * w1], [x0 + dx * 0.5 - nx * (w0 + w1) * 0.5, y0 + dy * 0.5 - ny * (w0 + w1) * 0.5], [x0 - nx * w0 - ex * 14, y0 - ny * w0 - ey * 14], [x0 - ex * (w0 + 16), y0 - ey * (w0 + 16)]], col, o); }
  paw(x, y, a, near) { const p = this.p; this.at(x, y, a, () => { this.shape([[x - 40, y - 26], [x + 4, y - 36], [x + 34, y - 20], [x + 38, y + 10], [x + 18, y + 32], [x - 22, y + 32], [x - 42, y + 14]], p.sock, { s: p.sockS, l: p.sockL, d: [-9, -11], w: 0.95 }); this.ink([[x + 35, y - 6], [x + 14, y - 4]], 5, { flat: 1 }); this.ink([[x + 32, y + 12], [x + 12, y + 12]], 5, { flat: 1 }); }); void near; }
  bracer(a, w) { const p = this.p, [x0, y0, x1, y1] = a, f = (t) => [lerp(x0, x1, t), lerp(y0, y1, t)], A = f(0.36), B = f(0.86); this.sleeve([...A, ...B], w * 1.02, w * 0.92, p.lea, { s: p.leaS, l: p.leaL, d: [-6, -12], w: 0.9 }); const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l; for (const t of [0.45, 0.66]) { const m = f(t); this.ink([[m[0] + nx * w * 0.85, m[1] + ny * w * 0.85], [m[0] + nx * 2 + (dx / l) * 7, m[1] + ny * 2 + (dy / l) * 7], [m[0] - nx * w * 0.85, m[1] - ny * w * 0.85]], 7, { c: p.gold, flat: 1 }); } }
  armFar(q, bob) { const p = this.p, h = this.hands(q, bob), sx = 588, sy = 648 + bob, [ex, ey, hx, hy] = ik(sx, sy, h.bx - 16, h.by + 6, 150, 158, 1); this.sleeve([sx, sy, ex, ey], 40, 34, p.greenS, { s: mix(p.greenS, p.ink, 0.3), d: [-8, -12], w: 1 }); this.sleeve([ex, ey, hx, hy], 32, 25, p.fur, { s: p.furS, d: [-6, -12], w: 1 }); this.bracer([ex, ey, hx, hy], 31); }
  bow(q, bob) {
    const p = this.p, h = this.hands(q, bob), d = q.draw || 0, a = -0.04 + d * 0.02, bx = h.bx, by = h.by, fl = d * 30 - (q.kick || 0) * 10; this.at(bx, by, a, () => {
      const top = [bx - 66 - fl, by - 262 + fl * 0.6], bot = [bx - 66 - fl, by + 262 - fl * 0.6], v = Math.sin(q.t * 70) * 12 * (q.kick || 0); this.ink([[top[0], top[1]], [q.arrow === false ? bx - 66 - fl + v : h.sx, q.arrow === false ? by : h.sy], [bot[0], bot[1]]].map((r) => [r[0], r[1], 1]), 6, { c: p.cream, flat: 1, line: 1, straight: 1 });
      if (q.arrow !== false) { const tx = h.sx, ty = h.sy, ang = Math.atan2(by - 8 - ty, bx - tx), len = lerp(236, 318, d); this.at(tx, ty, ang, () => { this.ink([[tx - 4, ty], [tx + len, ty]], 12, { c: p.woodL, flat: 1, line: 1, straight: 1 }); this.shape([[tx + len - 6, ty - 20, 1], [tx + len + 50, ty, 1], [tx + len - 6, ty + 20, 1], [tx + len + 6, ty, 1]], p.steel, { s: p.steelS, d: [0, -13], w: 0.85 }); this.shape([[tx + 8, ty - 5, 1], [tx - 14, ty - 26, 1], [tx + 40, ty - 26, 1], [tx + 62, ty - 5, 1]], p.red, { s: p.redS, d: [0, -10], w: 0.7 }); this.shape([[tx + 8, ty + 5, 1], [tx - 14, ty + 26, 1], [tx + 40, ty + 26, 1], [tx + 62, ty + 5, 1]], p.red, { s: p.redS, d: [0, -14], w: 0.7 }); }); }
      const f = fl; this.shape([[bx - 78 - f, by - 276 + f * 0.6, 1], [bx - 44 - f * 0.8, by - 268 + f * 0.5], [bx + 4 - f * 0.3, by - 190], [bx + 26, by - 100], [bx + 18, by - 40], [bx + 18, by + 40], [bx + 26, by + 100], [bx + 4 - f * 0.3, by + 190], [bx - 44 - f * 0.8, by + 268 - f * 0.5], [bx - 78 - f, by + 276 - f * 0.6, 1], [bx - 58 - f * 0.8, by + 240 - f * 0.5], [bx - 22 - f * 0.3, by + 170], [bx - 4, by + 98], [bx - 12, by + 40], [bx - 12, by - 40], [bx - 4, by - 98], [bx - 22 - f * 0.3, by - 170], [bx - 58 - f * 0.8, by - 240 + f * 0.5]], p.wood, { s: p.woodS, l: p.woodL, d: [-9, -4], w: 1 });
      for (const s of [-1, 1]) { this.shape([[bx + 30, by + s * 78], [bx + 32, by + s * 112], [bx - 10, by + s * 108], [bx - 8, by + s * 76]], p.gold, { s: p.goldS, d: [-8, -6], w: 0.8 }); }
      this.paw(bx - 4, by + 2, -0.06);
    });
  }
  armNear(q, bob) {
    const p = this.p, h = this.hands(q, bob), d = q.draw || 0, k = q.kick || 0, sx = 446, sy = 664 + bob, ex = lerp(566, 322, smooth(d)) + k * 10, ey = lerp(800, 668, smooth(d)) + bob * 0.8 + Math.sin(d * Math.PI) * 40, hx = h.sx - 8, hy = h.sy + 4;
    this.sleeve([sx, sy, ex, ey], 47, 40, p.green, { s: p.greenS, l: p.greenL, d: [-10, -14], w: 1.05 }); const m = [lerp(ex, hx, 0.2), lerp(ey, hy, 0.2)]; this.sleeve([ex, ey, hx, hy], 34, 26, p.fur, { s: p.furS, l: p.furL, d: [-6, -12], w: 1 }); this.bracer([ex, ey, hx, hy], 32); this.sleeve([ex, ey, ...m], 41, 41, p.green, { s: p.greenS, l: p.greenL, d: [-8, -14], w: 1.05 }); this.paw(hx + 4, hy, Math.atan2(hy - ey, hx - ex));
  }
  head(q, bob) {
    const p = this.p, b = bob, d = q.draw || 0; this.at(520, 560 + b, Math.sin(q.t * 1) * 0.018 + d * 0.02 - (q.kick || 0) * 0.03, () => { this.c.translate(0, b * 1.15); this.collar(q); this.ear(q, 0); this.ear(q, 1); this.skull(q); this.face(q); }, this.L.headS); }
  collar(q) {
    const p = this.p; this.shape([[352, 560], [420, 520], [600, 520], [664, 560], [676, 610], [620, 652], [560, 668], [520, 700, 1], [470, 668], [390, 650], [346, 612]], p.hood, { s: p.hoodS, l: p.hoodL, d: [-20, -24], w: 1.05 }); this.ink([[380, 600], [440, 628], [500, 636]], 7, { soft: 1 }); this.ink([[640, 596], [600, 622], [560, 632]], 6, { soft: 1 }); void q;
    this.shape([[505, 634], [532, 616], [560, 634], [556, 668], [532, 690, 1], [510, 668]], p.gold, { s: p.goldS, d: [-8, -9], w: 0.9 });
  }
  ear(q, r) {
    const p = this.p, tw = Math.max(0, Math.sin(q.t * 1 + r * 2.4) - 0.93) * 3.2 * Math.sin(q.t * 26), back = (q.draw || 0) * 0.06; const [px, py] = r ? [650, 262] : [395, 262]; this.at(px, py, (r ? 1 : -1) * back + tw * (r ? 0.6 : -0.6), () => {
      const E = r ? [[566, 262], [612, 168], [676, 92], [742, 40, 1], [764, 130], [762, 230], [730, 330]] : [[466, 262], [420, 160], [352, 82], [282, 30, 1], [262, 130], [272, 240], [320, 340]];
      this.shape(E, p.fur, { s: p.furS, l: p.furL, d: r ? [-22, -6] : [-16, -16], w: 1.1, extra: (c) => { c.fillStyle = p.sock; const t = r ? [[655, 60], [700, 118], [712, 158, 1], [730, 132], [748, 166, 1], [800, 120], [780, 0], [700, 0]] : [[360, 50], [322, 112], [314, 158, 1], [296, 128], [280, 168, 1], [230, 130], [240, 0], [340, 0]]; c.fill(poly(curve(t, true, 8))); } });
      const I = r ? [[612, 280], [640, 206], [686, 156], [716, 148], [722, 200], [712, 262], [690, 320]] : [[420, 280], [386, 200], [342, 150], [312, 142], [306, 200], [320, 270], [352, 326]]; this.shape(I, p.innerS, { s: mix(p.innerS, p.furS, 0.5), d: [-14, 18], w: 0 , inner: 1});
      const F = r ? [[620, 300], [632, 236, 1], [650, 262], [668, 208, 1], [680, 256], [700, 224, 1], [700, 320]] : [[412, 300], [402, 232, 1], [384, 262], [364, 204, 1], [354, 254], [332, 220, 1], [336, 320]]; this.shape(F, p.cream, { s: p.creamS, d: [-6, -10], w: 0, inner: 1 });
    });
  }
  skull(q) {
    const p = this.p; void q; this.shape([[322, 318], [366, 246], [440, 212], [476, 206], [496, 172, 1], [520, 198], [548, 176, 1], [556, 206], [620, 218], [690, 256], [722, 322], [740, 384], [786, 438, 1], [738, 450], [752, 492, 1], [706, 500], [668, 540], [606, 578], [540, 578], [450, 560], [396, 528], [338, 540, 1], [340, 502], [272, 492, 1], [292, 456], [232, 424, 1], [292, 386]], p.fur, { s: p.furS, l: p.furL, d: [-16, -30], w: 1.25, extra: (c) => {
      const M = curve([[200, 410], [290, 440], [372, 436], [440, 452], [510, 470], [560, 474], [604, 440], [648, 470], [690, 452], [730, 430], [800, 430], [820, 640], [200, 640]], true, 10), m = poly(M); c.fillStyle = p.creamS; c.fill(m); c.save(); c.clip(m); c.translate(-14, -26); c.fillStyle = p.cream; c.fill(poly(curve([[200, 440], [290, 466], [372, 462], [440, 478], [510, 496], [560, 500], [604, 466], [648, 496], [690, 478], [730, 456], [800, 456], [776, 520], [700, 560], [600, 600], [520, 596], [420, 575], [360, 560], [214, 520]], true, 10))); c.restore();
      // lighter spots over the eyes and a little blaze
      c.fillStyle = p.furL; c.beginPath(); c.ellipse(436, 286, 40, 20, -0.25, 0, 7); c.fill(); c.beginPath(); c.ellipse(656, 290, 32, 18, 0.3, 0, 7); c.fill(); } });
  }
  eye(x, y, rx, ry, q, side) {
    if (this.s.eye) return this.s.eye(this, x, y, rx, ry, q, side);
    const p = this.p, c = this.c, bl = q.blink || 0, d = q.draw || 0, sq = Math.max(bl, side < 0 ? d * 0.25 : d * 0.12);
    if (bl > 0.8) { this.ink([[x - rx * 1.1, y + 4], [x - rx * 0.4, y + 22], [x + rx * 0.4, y + 22], [x + rx * 1.1, y + 2]], 15, { flat: 1 }); return; }
    const top = lerp(-ry, ry * 0.5, sq), tl = side < 0 ? [x - rx * 1.05, y - ry * 0.22 + (top + ry) * 0.6] : [x - rx * 0.92, y - ry * 0.1 + (top + ry) * 0.6], tr = side < 0 ? [x + rx * 0.92, y - ry * 0.02 + (top + ry) * 0.6] : [x + rx * 1.05, y - ry * 0.28 + (top + ry) * 0.6], E = curve([[tl[0], tl[1]], [x - rx * 0.5, y + top * 0.9], [x + rx * 0.3, y + top], [tr[0], tr[1]], [x + rx * 0.72, y + ry * 0.62], [x, y + ry], [x - rx * 0.72, y + ry * 0.62]], true, 10), e = poly(E);
    c.fillStyle = p.white; c.fill(e); c.save(); c.clip(e); const ix = x + 5 + (q.look || 0) * 6, iy = y + 4, g = c.createLinearGradient(0, iy - ry, 0, iy + ry); g.addColorStop(0, p.irisD); g.addColorStop(0.5, p.iris); g.addColorStop(1, p.irisL); c.fillStyle = p.ink; c.beginPath(); c.ellipse(ix, iy, rx * 0.86, ry * 0.95, 0, 0, 7); c.fill(); c.fillStyle = g; c.beginPath(); c.ellipse(ix, iy, rx * 0.75, ry * 0.85, 0, 0, 7); c.fill(); c.fillStyle = p.ink; c.beginPath(); c.ellipse(ix + 1, iy - 2, rx * 0.4, ry * 0.56, 0, 0, 7); c.fill();
    c.fillStyle = hexa(p.ink, 0.35); c.beginPath(); c.ellipse(x, y + top - ry * 0.28, rx * 1.3, ry * 0.62, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(ix - rx * 0.34, iy - ry * 0.4, rx * 0.27, ry * 0.25, -0.3, 0, 7); c.fill(); c.beginPath(); c.ellipse(ix + rx * 0.3, iy + ry * 0.38, rx * 0.13, ry * 0.12, 0, 0, 7); c.fill(); c.restore();
    // heavy upper lid with a flick at the outer corner
    const k = side < 0 ? [[tr[0] + 4, tr[1] + 8], [x + rx * 0.3, y + top - 3], [x - rx * 0.5, y + top * 0.9 - 2], [tl[0] - 2, tl[1]], [tl[0] - 26, tl[1] - 16]] : [[tl[0] - 4, tl[1] + 8], [x - rx * 0.5, y + top * 0.9 - 2], [x + rx * 0.3, y + top - 3], [tr[0] + 2, tr[1]], [tr[0] + 24, tr[1] - 18]]; this.ink(k, 19, { flat: 1, tp: [0.3, 0.45] }); this.ink([[x - rx * 0.5, y + ry * 0.88], [x, y + ry + 2], [x + rx * 0.5, y + ry * 0.86]], 6, { flat: 1 });
  }
  face(q) {
    const p = this.p, c = this.c, d = q.draw || 0; this.eye(442, 388, 50, 58, q, -1); this.eye(660, 390, 42, 56, q, 1);
    if (this.s.brows !== 0) { this.ink([[376, 316 + d * 8], [424, 292 + d * 14], [478, 312 + d * 22]], 22, { flat: 1, c: p.sock, tp: [0.5, 0.25] }); this.ink([[626, 312 + d * 22], [664, 288 + d * 14], [708, 300 + d * 4]], 21, { flat: 1, c: p.sock, tp: [0.25, 0.5] }); }
    c.save(); c.globalAlpha *= 0.42; c.fillStyle = p.blush; c.beginPath(); c.ellipse(376, 474, 34, 17, 0.1, 0, 7); c.fill(); c.beginPath(); c.ellipse(712, 474, 24, 15, -0.1, 0, 7); c.fill(); c.restore();
    this.shape([[572, 446], [604, 438], [638, 446], [634, 466], [606, 484], [578, 466]], p.nose, { s: p.nose, w: 0 }); c.fillStyle = hexa('#ffffff', 0.75); c.beginPath(); c.ellipse(594, 452, 11, 5, -0.15, 0, 7); c.fill();
    const m = q.mouth || 0; if (m > 0.3) { this.shape([[556, 508], [604, 506], [650, 500], [640, 540], [604, 556], [570, 544]], p.redS, { s: p.ink, d: [0, 14], w: 0.8 }); } else { this.ink([[606, 482], [606, 502]], 8, { flat: 1 }); this.ink([[606, 502], [580, 518], [546, 512], [528, 494]], 10, { flat: 1, tp: [0.3, 0.3] }); this.ink([[606, 502], [630, 514], [658, 500]], 9, { flat: 1, tp: [0.3, 0.4] }); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(553, 512); c.lineTo(574, 517); c.lineTo(562, 536); c.closePath(); c.fill(); this.ink([[553, 513], [562, 536], [574, 517]].map((r) => [...r, 1]), 4, { flat: 1, straight: 1 }); }
  }
}
export { add, rotP, canvas, smooth };
