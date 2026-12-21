// Hand drawn sprites for particles and floating numbers, painted on a canvas at start-up.
// Grey value is lightness: 128 = the particle's own colour, darker = ink, lighter = shine.
import * as T from '../vendor/three.js';

const TAU = Math.PI * 2, g = (l, a = 1) => `rgba(${l},${l},${l},${a})`;
export const SH = { glow: 0, ball: 1, streak: 2, star: 3, spark: 4, ring: 5, puff: 6, puff2: 7, flame: 8, drop: 9, snow: 10, heart: 11, feather: 12, confetti: 13, leaf: 14, chunk: 15, note: 16, coin: 17, skull: 18, bolt: 19, bang: 20, dollar: 21, pixel: 22, pow: 23, plus: 24, spiral: 25, gear: 26, petal: 27, shard: 28, bubble: 29, slash: 30, smoke: 31 };

export function particleAtlas() {
  const c = document.createElement('canvas'), S = 128; c.width = S * 8; c.height = S * 4; const x = c.getContext('2d'); x.lineJoin = x.lineCap = 'round';
  const cell = (i, f) => { x.save(); x.beginPath(); x.rect((i % 8) * S, (i >> 3) * S, S, S); x.clip(); x.translate((i % 8) * S + S / 2, (i >> 3) * S + S / 2); f(); x.restore(); };
  const poly = (pts) => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); };
  const starP = (n, R, r, a0 = -Math.PI / 2) => { const o = []; for (let i = 0; i < n * 2; i++) { const a = a0 + (i / (n * 2)) * TAU, q = i % 2 ? r : R; o.push([Math.cos(a) * q, Math.sin(a) * q]); } return o; };
  const ink = (w = 9) => { x.strokeStyle = g(24); x.lineWidth = w; x.stroke(); }, fill = (l) => { x.fillStyle = g(l); x.fill(); }, circ = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, TAU); };
  cell(SH.glow, () => { const G = x.createRadialGradient(0, 0, 0, 0, 0, 62); G.addColorStop(0, g(205, 1)); G.addColorStop(0.16, g(170, 0.85)); G.addColorStop(0.42, g(130, 0.36)); G.addColorStop(0.75, g(128, 0.08)); G.addColorStop(1, g(128, 0)); x.fillStyle = G; x.fillRect(-64, -64, 128, 128); });
  cell(SH.ball, () => { circ(0, 0, 50); fill(128); ink(); x.beginPath(); x.ellipse(-16, -20, 17, 11, -0.6, 0, TAU); fill(235); circ(18, 24, 6); fill(165); });
  cell(SH.streak, () => { x.scale(1, 0.24); const G = x.createRadialGradient(0, 0, 0, 0, 0, 62); G.addColorStop(0, g(255, 1)); G.addColorStop(0.4, g(215, 0.95)); G.addColorStop(0.75, g(140, 0.5)); G.addColorStop(1, g(128, 0)); x.fillStyle = G; x.fillRect(-64, -200, 128, 400); });
  cell(SH.star, () => { poly(starP(5, 52, 24)); fill(140); ink(10); poly(starP(5, 26, 12)); fill(205); });
  cell(SH.spark, () => { x.beginPath(); x.moveTo(0, -60); x.quadraticCurveTo(7, -7, 60, 0); x.quadraticCurveTo(7, 7, 0, 60); x.quadraticCurveTo(-7, 7, -60, 0); x.quadraticCurveTo(-7, -7, 0, -60); fill(165); circ(0, 0, 11); fill(245); });
  cell(SH.ring, () => { circ(0, 0, 49); x.lineWidth = 11; x.strokeStyle = g(190); x.stroke(); });
  const puff = (B) => { x.beginPath(); for (const [a, b, r] of B) { x.moveTo(a + r, b); x.arc(a, b, r, 0, TAU); } x.strokeStyle = g(70); x.lineWidth = 10; x.stroke(); fill(118); x.save(); x.clip(); x.beginPath(); for (const [a, b, r] of B) { x.moveTo(a + r, b); x.arc(a - r * 0.12, b - r * 0.26, r * 0.92, 0, TAU); } fill(160); x.beginPath(); for (const [a, b, r] of B) { x.moveTo(a + r, b); x.arc(a - r * 0.25, b - r * 0.45, r * 0.55, 0, TAU); } fill(205); x.restore(); };
  cell(SH.puff, () => puff([[-20, 10, 28], [18, 12, 30], [-4, -18, 30], [26, -14, 20], [-30, -12, 18]]));
  cell(SH.puff2, () => puff([[-16, 16, 26], [20, 4, 32], [-14, -14, 30], [8, -28, 20], [6, 30, 18]]));
  cell(SH.flame, () => { x.beginPath(); x.moveTo(0, -60); x.bezierCurveTo(16, -30, 46, -8, 40, 24); x.bezierCurveTo(36, 50, 14, 58, 0, 58); x.bezierCurveTo(-14, 58, -36, 50, -40, 24); x.bezierCurveTo(-42, 0, -18, -14, 0, -60); fill(120); x.beginPath(); x.moveTo(2, -22); x.bezierCurveTo(12, -4, 28, 8, 23, 30); x.bezierCurveTo(20, 46, 8, 50, 0, 50); x.bezierCurveTo(-8, 50, -21, 46, -23, 30); x.bezierCurveTo(-24, 12, -6, 2, 2, -22); fill(190); x.beginPath(); x.ellipse(0, 36, 10, 13, 0, 0, TAU); fill(250); });
  cell(SH.drop, () => { x.beginPath(); x.moveTo(0, -54); x.bezierCurveTo(10, -26, 38, -4, 38, 20); x.arc(0, 18, 38, 0, Math.PI); x.bezierCurveTo(-38, -4, -10, -26, 0, -54); fill(130); ink(); x.beginPath(); x.ellipse(-14, 18, 7, 13, 0.3, 0, TAU); fill(230); });
  cell(SH.snow, () => { x.strokeStyle = g(225); x.lineWidth = 9; for (let i = 0; i < 6; i++) { x.save(); x.rotate((i / 6) * TAU); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -52); x.moveTo(0, -32); x.lineTo(-14, -46); x.moveTo(0, -32); x.lineTo(14, -46); x.stroke(); x.restore(); } });
  cell(SH.heart, () => { x.beginPath(); x.moveTo(0, 48); x.bezierCurveTo(-70, 0, -46, -52, -18, -44); x.bezierCurveTo(-4, -40, 0, -26, 0, -22); x.bezierCurveTo(0, -26, 4, -40, 18, -44); x.bezierCurveTo(46, -52, 70, 0, 0, 48); fill(130); ink(); x.beginPath(); x.ellipse(-24, -20, 10, 14, 0.6, 0, TAU); fill(225); });
  cell(SH.feather, () => { x.rotate(0.5); x.beginPath(); x.moveTo(0, 56); x.bezierCurveTo(-30, 20, -24, -30, 0, -56); x.bezierCurveTo(24, -30, 30, 20, 0, 56); fill(215); ink(8); x.beginPath(); x.moveTo(0, 58); x.lineTo(0, -34); x.moveTo(0, 8); x.lineTo(14, -6); x.moveTo(0, 24); x.lineTo(-14, 10); x.strokeStyle = g(120); x.lineWidth = 5; x.stroke(); });
  cell(SH.confetti, () => { x.beginPath(); x.rect(-34, -46, 68, 92); fill(140); x.beginPath(); x.rect(-34, -46, 34, 92); fill(170); });
  cell(SH.leaf, () => { x.rotate(0.7); x.beginPath(); x.moveTo(0, 54); x.quadraticCurveTo(-46, 0, 0, -54); x.quadraticCurveTo(46, 0, 0, 54); fill(130); ink(8); x.beginPath(); x.moveTo(0, 50); x.lineTo(0, -34); x.strokeStyle = g(70); x.lineWidth = 5; x.stroke(); });
  cell(SH.chunk, () => { poly([[-40, -20], [-10, -46], [32, -34], [46, 6], [22, 42], [-24, 40], [-48, 14]]); fill(118); ink(); poly([[-34, -18], [-9, -40], [26, -30], [4, -8]]); fill(175); });
  cell(SH.note, () => { x.beginPath(); x.ellipse(-18, 34, 22, 17, -0.4, 0, TAU); x.moveTo(8, 32); x.lineTo(8, -50); x.lineTo(36, -36); x.lineTo(36, -12); x.lineTo(8, -26); x.strokeStyle = g(30); x.lineWidth = 16; x.stroke(); fill(170); x.beginPath(); x.moveTo(2, 34); x.lineTo(2, -50); x.strokeStyle = g(170); x.lineWidth = 9; x.stroke(); });
  cell(SH.coin, () => { circ(0, 0, 50); fill(118); ink(); circ(0, -3, 42); fill(150); circ(0, -3, 31); x.strokeStyle = g(95); x.lineWidth = 6; x.stroke(); x.beginPath(); x.ellipse(-16, -20, 14, 9, -0.6, 0, TAU); fill(240); });
  cell(SH.skull, () => { x.beginPath(); x.arc(0, -10, 42, 0, TAU); x.rect(-24, 20, 48, 28); x.strokeStyle = g(24); x.lineWidth = 16; x.stroke(); fill(220); circ(-17, -8, 11); fill(24); circ(17, -8, 11); fill(24); poly([[0, 8], [-6, 18], [6, 18]]); fill(24); x.strokeStyle = g(24); x.lineWidth = 5; x.beginPath(); x.moveTo(-8, 30); x.lineTo(-8, 48); x.moveTo(8, 30); x.lineTo(8, 48); x.stroke(); });
  cell(SH.bolt, () => { poly([[10, -58], [-32, 6], [-6, 6], [-14, 58], [32, -12], [6, -12]]); fill(170); ink(9); poly([[4, -36], [-16, -2], [6, -2], [-2, 28], [16, -4], [-4, -4]]); fill(250); });
  cell(SH.bang, () => { x.beginPath(); x.moveTo(-13, -52); x.lineTo(13, -52); x.lineTo(8, 14); x.lineTo(-8, 14); x.closePath(); x.moveTo(13, 40); x.arc(0, 40, 13, 0, TAU); x.strokeStyle = g(24); x.lineWidth = 16; x.stroke(); fill(170); });
  cell(SH.dollar, () => { x.font = '700 104px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeStyle = g(24); x.lineWidth = 18; x.strokeText('$', 0, 6); x.fillStyle = g(150); x.fillText('$', 0, 6); });
  cell(SH.pixel, () => { x.beginPath(); x.rect(-36, -36, 72, 72); fill(150); x.beginPath(); x.rect(-20, -20, 40, 40); fill(235); });
  cell(SH.pow, () => { const P = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, r = i % 2 ? 33 : 50 + ((i * 7) % 5) * 2.4; P.push([Math.cos(a) * r, Math.sin(a) * r]); } poly(P); fill(128); ink(8); poly(P.map((p) => [p[0] * 0.62, p[1] * 0.62])); fill(215); });
  cell(SH.plus, () => { x.beginPath(); x.rect(-15, -44, 30, 88); x.rect(-44, -15, 88, 30); x.strokeStyle = g(24); x.lineWidth = 14; x.stroke(); fill(170); });
  cell(SH.spiral, () => { x.beginPath(); for (let i = 0; i < 90; i++) { const a = i * 0.17, r = 4 + i * 0.5; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.strokeStyle = g(24); x.lineWidth = 17; x.stroke(); x.strokeStyle = g(185); x.lineWidth = 8; x.stroke(); });
  cell(SH.gear, () => { const P = []; for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU, r = (i >> 1) % 2 ? 38 : 53; P.push([Math.cos(a) * r, Math.sin(a) * r]); } poly(P); fill(130); ink(8); circ(0, 0, 15); fill(24); });
  cell(SH.petal, () => { x.rotate(0.6); x.beginPath(); x.moveTo(0, 50); x.bezierCurveTo(-42, 14, -26, -50, 0, -34); x.bezierCurveTo(26, -50, 42, 14, 0, 50); fill(150); ink(7); });
  cell(SH.shard, () => { poly([[-6, -58], [24, -4], [8, 58], [-26, 10]]); fill(165); ink(7); poly([[-6, -46], [8, -4], [2, 40], [-10, 6]]); fill(235); });
  cell(SH.bubble, () => { circ(0, 0, 50); x.fillStyle = g(170, 0.25); x.fill(); x.strokeStyle = g(210, 0.95); x.lineWidth = 7; x.stroke(); x.beginPath(); x.ellipse(-18, -20, 14, 8, -0.7, 0, TAU); fill(255); });
  cell(SH.slash, () => { x.beginPath(); x.arc(0, 26, 56, -Math.PI * 0.93, -Math.PI * 0.07); x.quadraticCurveTo(0, -34, -54, 14); x.closePath(); fill(205); });
  cell(SH.smoke, () => { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 6 + i * 2.6, G = x.createRadialGradient(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a) * r, Math.sin(a) * r, 34); G.addColorStop(0, g(140, 0.35)); G.addColorStop(1, g(120, 0)); x.fillStyle = G; x.fillRect(-64, -64, 128, 128); } });
  const t = new T.CanvasTexture(c); t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; return t;
}

// digits and comic words in one texture
export const WORDS = {
  shatter: ['ניפוץ!', 'SHATTER!'], shock: ['התחשמלות!', 'ELECTROCUTE!'], toxic: ['בום רעיל!', 'TOXIC BOOM!'], miss: ['פספוס', 'MISS'], immune: ['חסין', 'IMMUNE'], stun: ['המום!', 'STUNNED!'], jam: ['לסגור!', 'CLOSE IT!'], back: ['חזר!', 'IT\'S BACK!'], gulp: ['גלוּפּ!', 'GULP!'], exec: ['ביי!', 'BYE!'], first: ['חדש!', 'NEW!'], frozen: ['קפוא!', 'FROZEN!'], exit: ['אקזיט!', 'EXIT!'], moon: ['לירח!!', 'TO THE MOON!!'], domino: ['דומינו!', 'DOMINO!'],
};
const CH = '0123456789+-.KMB!%$x';
export function textAtlas(lang) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'), map = {}; x.lineJoin = 'round'; x.textBaseline = 'middle';
  const put = (key, str, px, X, Y, w, h) => { x.font = `700 ${px}px Fredoka, "Arial Rounded MT Bold", sans-serif`; x.textAlign = 'center'; x.direction = lang ? 'ltr' : 'rtl'; x.strokeStyle = g(18); x.lineWidth = px * 0.27; x.strokeText(str, X + w / 2, Y + h / 2 + px * 0.04); x.fillStyle = g(128); x.fillText(str, X + w / 2, Y + h / 2 + px * 0.04); x.save(); x.globalCompositeOperation = 'source-atop'; x.beginPath(); x.rect(X, Y, w, h * 0.46); x.clip(); x.fillStyle = g(178); x.fillText(str, X + w / 2, Y + h / 2 + px * 0.04); x.restore(); map[key] = [X / 1024, Y / 512, w / 1024, h / 512, w / h]; };
  x.font = '700 62px Fredoka, "Arial Rounded MT Bold", sans-serif'; let X = 2, Y = 0;
  for (const ch of CH) { x.font = '700 62px Fredoka, "Arial Rounded MT Bold", sans-serif'; const w = Math.ceil(x.measureText(ch).width) + 20; if (X + w > 1022) { X = 2; Y += 80; } put(ch, ch, 62, X, Y, w, 80); map[ch].adv = (w - 17) / 80; X += w + 2; }
  X = 2; Y += 82; for (const k in WORDS) { const s = WORDS[k][lang]; x.font = '700 52px Fredoka, "Arial Rounded MT Bold", sans-serif'; const w = Math.ceil(x.measureText(s).width) + 22; if (X + w > 1022) { X = 2; Y += 72; } put(k, s, 52, X, Y, w, 70); X += w + 2; }
  const t = new T.CanvasTexture(c); t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; return { tex: t, map, canvas: c, bottom: Y + 72 };
}
