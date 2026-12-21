// One place that decides how every event of the battle looks and sounds.
import { BM, DC, SH } from '../gfx/fx.js';
import { TAU, PI, clamp, hyp } from '../core/util.js';

const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const pick = (L) => L[(Math.random() * L.length) | 0];
const COL = { phys: '#fff2d0', fire: '#ff9a3a', ice: '#a8ecff', elec: '#ffe83a', poison: '#a6f04a', magic: '#ff9af0', eat: '#ff8ab0' };
const SHOOT = { foxy: 'bow', boom: 'cannon', pengwiz: 'ice', falafel: 'gun', granny: 'throw', meownja: 'shuriken', ribbit: 'throw', chompy: 'chomp', blorp: 'warp', uni: 'ray', tako: 'plop', bunny: 'curse', viking: 'spin', zap: 'zap' };
const GOO = { poison: '#8ae83a', alch: '#ffd23a', acid: '#d6f02e' };

export function onEvent(v, e) { const f = H[e.k]; if (f) f(v, v.fx, e, v.game); }

const H = {
  // ---- heroes --------------------------------------------------------------------
  place(v, fx, { h }) { v.sfx('whoosh', { x: h.x }); v.later(0.24, () => { if (h.gone) return; const y = v.heroY(h) + 0.05; v.sfx('place', { x: h.x }); fx.poof(h.x, y, h.z, '#f4ecff', 1.05, 8); fx.shockRing(h.x, h.z, 1.1, h.d.col, 0.4); fx.crumbs(h.x, y, h.z, 5, v.th.dirt, 1.8, 0.8); v.shake(0.16); }); },
  up(v, fx, { h, ult }) {
    h.upT = 0; h.ultNow = ult; const y = v.heroY(h) + 0.3, c = h.d.col; v.sfx(ult ? 'ult' : 'upgrade', { x: h.x });
    for (let i = 0; i < (ult ? 3 : 2); i++) v.later(i * 0.1, () => fx.shockRing(h.x, h.z, 1 + i * 0.6, i % 2 ? '#ffffff' : c, 0.45)); fx.beamFor(ult ? 0.9 : 0.5, BM.soft, [h.x, 0, h.z], [h.x, ult ? 7 : 3.6, h.z], ult ? 1.5 : 0.9, c, { w1: ult ? 1.1 : 0.7, a1: 0 });
    fx.ringOf(ult ? 30 : 14, (a) => { const q = rnd(0.4, 0.75); fx.p(1, h.x + Math.sin(a) * q, y - 0.2, h.z + Math.cos(a) * q, Math.cos(a) * 0.9, rnd(1.6, ult ? 4.4 : 3), -Math.sin(a) * 0.9, rnd(0.5, 1), 0.24, 0.03, pick([c, '#ffffff', '#ffe05a']), null, SH.spark, { spin: rnd(-5, 5), drag: 0.8 }); });
    if (ult) { v.slowmo(0.3, 0.7); v.eng.shock(h.x, 0.6, h.z, 1.3); v.eng.flash = 0.45; v.eng.flashCol = [1, 0.97, 0.85]; v.shake(0.6); fx.confetti(h.x, y + 0.8, h.z, 34, 3.6); }
  },
  sell(v, fx, { h, n }) { const y = v.heroY(h) + 0.4; fx.poof(h.x, y, h.z, '#fff6da', 1.15, 9); fx.coins(h.x, y, h.z, 10); fx.number(h.x, y + 0.7, h.z, n, '#ffe05a', 0.5, { pre: '+', life: 1.1 }); v.sfx('sell', { x: h.x }); },
  synergy(v, fx, { a, b }) { v.later(0.3, () => { for (const h of [a, b]) { fx.burst(SH.heart, h.x, v.heroY(h) + 1.1, h.z, 9, ['#ff5a9a', '#ff9ac8', '#ffffff'], 1.4, 0.24, { up: 2, g: 1.5, drag: 1.6, life: 1.4 }); fx.shockRing(h.x, h.z, 1.1, '#ff8ad0', 0.6); } fx.beamFor(1.2, BM.soft, [a.x, 0.6, a.z], [b.x, 0.6, b.z], 0.4, '#ff8ad0'); v.sfx('synergy', { x: a.x }); }); },
  disable(v, fx, { h, kind }) {
    const y = v.heroY(h) + 0.7; if (kind === 'jam') { v.sfx('popup', { x: h.x }); fx.shockRing(h.x, h.z, 0.9, '#4ab0ff', 0.35); return; }
    if (kind === 'ice') { fx.burst(SH.snow, h.x, y, h.z, 9, ['#ffffff', '#a8ecff'], 1.6, 0.2, { g: 2 }); v.sfx('freeze', { x: h.x, vol: 0.7 }); fx.word(h.x, y + 0.9, h.z, 'frozen', '#a8ecff', 0.44); }
    else if (kind === 'burn') { fx.explosion(h.x, y - 0.2, h.z, 0.6, { clean: 1 }); v.sfx('boom', { x: h.x, vol: 0.5, rate: 1.3 }); fx.word(h.x, y + 0.9, h.z, 'stun', '#ffb04a', 0.42); }
    else { fx.burst(SH.star, h.x, y + 0.3, h.z, 7, '#ffe83a', 1.6, 0.22, { g: 3 }); v.sfx('stun', { x: h.x }); fx.word(h.x, y + 0.9, h.z, 'stun', '#ffe83a', 0.42); }
  },
  recover(v, fx, { h }) { const y = v.heroY(h) + 0.6; if (h.stunKind === 'ice') { fx.burst(SH.shard, h.x, y, h.z, 9, ['#d8f8ff', '#8fdcff'], 1.9, 0.2); v.sfx('shatter', { x: h.x, vol: 0.5, rate: 1.3 }); } else fx.poof(h.x, y, h.z, '#ffffff', 0.7, 5); },
  unjam(v, fx, { h }) { const y = v.heroY(h) + 0.7; fx.burst(SH.pixel, h.x, y, h.z, 14, ['#4ab0ff', '#ffffff', '#ff5a6a', '#ffe14a'], 2.3, 0.14); fx.shockRing(h.x, h.z, 0.8, '#8ad8ff', 0.3); v.sfx('unpop', { x: h.x }); },

  // ---- shots ---------------------------------------------------------------------
  shoot(v, fx, { h, tgt }) {
    const k = h.s.kind, n = SHOOT[h.type]; h.aim2 = 1; if (n && k !== 'spin' && !(k === 'eat' && h.lvl < 1)) v.sfx(n, { x: h.x, rate: n === 'gun' ? rnd(0.92, 1.12) : rnd(0.96, 1.05), vol: h.lvl === 4 ? 1 : 0.85 });
    if (k === 'eat' || k === 'spin' || k === 'chain' || k === 'ray') return; const big = h.lvl === 4;
    v.soon(() => { const m = v.muzzle(h), a = h.aim, s = Math.sin(a), c = Math.cos(a);
      if (h.type === 'boom') { fx.p(1, m[0], m[1], m[2], s, 0.6, c, 0.13, 0.5, 0.95, '#fff6c0', '#ff9a2e', SH.pow, { rot: rnd(TAU), in: 0.01 }); for (let i = 0; i < fx.N(5); i++) fx.p(0, m[0], m[1], m[2], s * rnd(0.8, 2.4) + rnd(-0.5, 0.5), rnd(0.4, 1.4), c * rnd(0.8, 2.4) + rnd(-0.5, 0.5), rnd(0.4, 0.8), 0.2, 0.5, '#ffffff', '#b8b0cc', i % 2 ? SH.puff : SH.puff2, { drag: 3, rot: rnd(TAU) }); v.shake(big && h.br === 2 ? 0.4 : 0.1); }
      else if (h.type === 'falafel') { fx.p(1, m[0], m[1], m[2], s * 0.8, 0.1, c * 0.8, 0.07, 0.3, 0.42, '#fff2a0', '#ff8a1e', SH.pow, { rot: rnd(TAU), in: 0.01 }); if (Math.random() < 0.6 * fx.density) fx.p(0, h.x, m[1] + 0.1, h.z, c * rnd(0.6, 1.2), rnd(1.4, 2.2), -s * rnd(0.6, 1.2), 0.6, 0.07, 0.06, '#8a5a2a', null, SH.chunk, { g: 9, spin: 9 }); }
      else if (h.type === 'foxy') fx.p(1, m[0], m[1], m[2], s, 0, c, 0.1, 0.24, 0.4, '#fff6da', '#ffb04a', SH.glow, { in: 0.01 }); else if (h.type === 'pengwiz') { fx.glowBall(m[0], m[1], m[2], 0.45, '#8fe4ff', 0.18); fx.burst(SH.snow, m[0], m[1], m[2], 3, '#ffffff', 0.9, 0.12, { g: 1 }); }
      else if (h.type === 'bunny') fx.glowBall(m[0], m[1], m[2], 0.45, '#5affa0', 0.2); else if (h.type === 'ribbit') fx.burst(SH.bubble, m[0], m[1], m[2], 3, '#a6f04a', 0.8, 0.13, { g: 0 }); else if (h.type === 'blorp') { fx.glowBall(m[0], m[1], m[2], 0.6, '#b06aff', 0.25); fx.shockRing(h.x, h.z, 0.8, '#b06aff', 0.35); }
    });
  },
  hit(v, fx, { s, m, x, y, z }) {
    const n = s.m, dead = !m || m.dead; switch (n) {
      case 'icebolt': fx.burst(SH.shard, x, y, z, 6, ['#e6faff', '#8fdcff'], 1.7, 0.15); fx.glowBall(x, y, z, 0.5, '#a8ecff', 0.16); fx.decal(DC.frost, x, z, (s.h.s.splash || 0.6) * 1.1, '#a8e4ff', { life: 0.9, a: 0.8, seed: rnd(), rot: rnd(TAU) }); v.sfx(s.h.s.freeze ? 'freeze' : 'icehit', { x, vol: 0.6 }); break;
      case 'arrow': fx.sparks(x, y, z, 3, '#fff6d8', '#ffb04a', 2.4); v.sfx('hit', { x, vol: 0.4, rate: rnd(1.1, 1.3) }); break;
      case 'arrowG': fx.explosion(x, y - 0.2, z, 0.5, { c: '#ffd23a', clean: 1 }); fx.sparks(x, y, z, 12, '#fff2a0', '#ffc02e', 4); v.sfx('crit', { x, vol: 0.8 }); break;
      case 'falafelb': case 'falafelR': if (Math.random() < 0.7) fx.crumbs(x, y, z, 2, '#b8742a', 1.5, 0.75); if (n === 'falafelR') fx.sparks(x, y, z, 2, '#ffe07a', '#ff5a1e', 2); v.sfx('pat', { x, vol: 0.25, rate: rnd(0.9, 1.3) }); break;
      case 'tahini': fx.burst(SH.drop, x, y, z, 2, '#fff2d0', 1.3, 0.13); v.sfx('pat', { x, vol: 0.25, rate: 0.8 }); break;
      case 'slipper': fx.p(1, x, y, z, 0, 0, 0, 0.16, 0.5, 0.95, '#ffffff', '#ff8ab8', SH.pow, { rot: rnd(TAU), in: 0.01 }); fx.burst(SH.star, x, y, z, 4, '#ffe83a', 2, 0.17); v.sfx('slap', { x }); v.shake(0.08); break;
      case 'slipperG': fx.p(1, x, y, z, 0, 0, 0, 0.24, 1.0, 2.1, '#fff6c0', '#ffc02e', SH.pow, { rot: rnd(TAU), in: 0.01 }); fx.burst(SH.star, x, y, z, 12, ['#ffe83a', '#ffffff'], 3, 0.24); fx.shockRing(x, z, 1.7, '#ffe05a', 0.4); v.eng.shock(x, 0.4, z, 0.5); v.sfx('slap', { x, rate: 0.65, vol: 1.3 }); v.sfx('bell', { x, vol: 0.5 }); v.shake(0.35); break;
      case 'sushi': fx.burst(SH.chunk, x, y, z, 2, ['#ffffff', '#ff8a6a'], 1.4, 0.11); v.sfx('pat', { x, vol: 0.3, rate: rnd(0.8, 1.1) }); break;
      case 'wasabi': fx.sparks(x, y, z, 3, '#d8ff8a', '#5ae02e', 2.4); v.sfx('pat', { x, vol: 0.3, rate: 0.9 }); break;
      case 'knife': fx.p(1, x, y, z, 0, 0, 0, 0.13, 0.5, 0.7, '#ffffff', '#ffffff', SH.slash, { rot: rnd(TAU), in: 0.01 }); v.sfx('cut', { x, vol: 0.4 }); break;
      case 'curse': fx.sparks(x, y, z, 6, '#b8ffd8', '#3ae08a', 2.4); fx.glowBall(x, y, z, 0.5, '#5affa0', 0.18); v.sfx('hit', { x, vol: 0.45, rate: 0.7 }); break;
    }
  },
  impact(v, fx, { x, z, r, h, big, nuke, small }) {
    const Y = 0.05; if (big) { fx.explosion(x, Y, z, r * 1.25, { dirt: v.th.dirt }); fx.ringOf(16, (a) => { const q = rnd(1.5, 4); fx.p(1, x, 0.2, z, Math.sin(a) * q, rnd(2, 5), Math.cos(a) * q, rnd(0.6, 1.1), 0.3, 0.05, '#ffd05a', '#ff3a0a', SH.flame, { g: 8, drag: 0.8, spin: rnd(-4, 4) }); }); v.eng.shock(x, 0.2, z, 1.3); v.eng.flash = Math.max(v.eng.flash, 0.4); v.eng.flashCol = [1, 0.85, 0.6]; v.shake(0.85); v.hitstop(0.06); v.sfx('boomBig', { x }); fx.decal(DC.crack, x, z, r * 1.15, '#1a0c14', { life: 3.5, seed: rnd(), a: 0.8 }); }
    else if (nuke) { fx.explosion(x, Y, z, r * 1.15, { c: '#ff8a4a', dirt: v.th.dirt }); fx.burst(SH.drop, x, 0.3, z, 14, ['#7ad8ff', '#ffffff'], 3, 0.22, { up: 2.4, g: 9 }); v.eng.shock(x, 0.2, z, 1); v.shake(0.7); v.sfx('boomBig', { x, vol: 0.9 }); }
    else if (small) { fx.explosion(x, Y, z, 0.42, { clean: 1 }); v.sfx('boom', { x, vol: 0.35, rate: rnd(1.3, 1.6) }); } else { fx.explosion(x, Y, z, r * 0.95, { dirt: v.th.dirt }); v.sfx('boom', { x, vol: 0.8, rate: rnd(0.9, 1.1) }); v.shake(0.2); }
  },
  splat(v, fx, { x, z, type }) { const c = GOO[type]; fx.burst(SH.drop, x, 0.2, z, 12, [c, '#ffffff'], 2, 0.19, { up: 2, g: 9 }); fx.burst(SH.shard, x, 0.2, z, 6, '#d8f8ff', 1.8, 0.13); fx.poof(x, 0.15, z, c, 0.9, 5); fx.shockRing(x, z, 1, c, 0.4); v.sfx(type === 'acid' ? 'splat' : 'glass', { x }); },
  cut(v, fx, { m }) { const p = v.mobPos(m); fx.p(1, p[0], p[1] + 0.3 * m.size, p[2], 0, 0, 0, 0.16, 0.65, 0.95, '#ffffff', '#ff9ab0', SH.slash, { rot: rnd(TAU), in: 0.01 }); if (Math.random() < 0.5) fx.sparks(p[0], p[1] + 0.3, p[2], 3, '#ffffff', '#ffd0d8', 2.6); v.sfx('cut', { x: m.x, vol: 0.5, rate: rnd(0.9, 1.2) }); },
  bolt(v, fx, { h, pts }) { v.soon(() => { const m = v.muzzle(h), big = h.lvl === 4 && h.br === 2; fx.lightning([m, ...pts], '#ffe95a', big ? 0.3 : 0.18, big ? 0.32 : 0.24); fx.glowBall(m[0], m[1], m[2], 0.7, '#fff2a0', 0.15); for (const p of pts) { fx.sparks(p[0], p[1], p[2], 3, '#ffffff', '#ffe03a', 2.6); fx.glowBall(p[0], p[1], p[2], 0.5, '#ffe95a', 0.14); } }); },
  burst(v, fx, { x, z, r }) { fx.ringOf(5, (a) => fx.lightning([[x, 0.3, z], [x + Math.sin(a) * r, 0.2, z + Math.cos(a) * r]], '#ffe95a', 0.14, 0.26)); fx.shockRing(x, z, r * 1.2, '#ffe95a', 0.35); fx.explosion(x, 0.1, z, 0.6, { c: '#ffe03a', clean: 1 }); v.sfx('boom', { x, vol: 0.4, rate: 1.4 }); },
  sky(v, fx, { x, z }) { fx.lightning([[x + rnd(-0.8, 0.8), 8, z - 1.5], [x, 0.1, z]], '#fff2a0', 0.42, 0.34, 0.5); fx.explosion(x, 0.05, z, 0.8, { c: '#ffe03a' }); v.eng.flash = Math.max(v.eng.flash, 0.22); v.eng.flashCol = [1, 1, 0.85]; v.shake(0.3); v.sfx('thunder', { x }); },
  spin(v, fx, { h, r }) { const y = v.heroY(h) + 0.45; fx.decal(DC.wave, h.x, h.z, r, h.s.burn ? '#ff8a2e' : '#ffffff', { life: 0.3, a: 0.7, glow: 1, y: 0.05 }); fx.ringOf(4, (a) => fx.p(1, h.x + Math.sin(a) * r * 0.62, y, h.z + Math.cos(a) * r * 0.62, Math.cos(a) * 3, 0, -Math.sin(a) * 3, 0.2, r * 0.62, r * 0.8, h.s.burn ? '#ffc04a' : '#ffffff', h.s.burn ? '#ff4a0a' : '#ffd8a0', SH.slash, { rot: -a, a: 0.75 })); if (h.s.burn) fx.ringOf(7, (a) => fx.p(1, h.x + Math.sin(a) * r * 0.8, y - 0.2, h.z + Math.cos(a) * r * 0.8, Math.cos(a) * 2, 1.2, -Math.sin(a) * 2, 0.4, 0.34, 0.08, '#ffc04a', '#ff2e0a', SH.flame)); v.sfx('spin', { x: h.x, vol: 0.6, rate: h.s.burn ? 1.3 : 1 }); },
  slam(v, fx, { h, r }) { v.soon(() => { fx.shockRing(h.x, h.z, r * 1.05, '#ffe95a', 0.5); fx.shockRing(h.x, h.z, r * 0.7, '#ffffff', 0.35); fx.decal(DC.crack, h.x, h.z, r * 0.9, '#2a1a10', { life: 2.2, seed: rnd(), a: 0.75 }); fx.ringOf(6, (a) => fx.lightning([[h.x, 0.4, h.z], [h.x + Math.sin(a) * r, 0.1, h.z + Math.cos(a) * r]], '#ffe95a', 0.13, 0.25)); fx.crumbs(h.x, 0.1, h.z, 12, v.th.dirt, 3.4, 1.2); v.eng.shock(h.x, 0.1, h.z, 0.8); v.shake(0.5); v.sfx('boomBig', { x: h.x, vol: 0.7, rate: 1.2 }); v.sfx('thunder', { x: h.x, vol: 0.5 }); }); },
  ray(v, fx, { h, a, len }) {
    const dark = h.br === 2 && h.lvl === 4, w = h.s.width * 2.1; v.soon(() => { const m = v.muzzle(h), b = [h.x + Math.sin(a) * len, 0.3, h.z + Math.cos(a) * len]; fx.beamFor(0.42, dark ? BM.dark : BM.rainbow, m, b, w * 0.55, '#ffffff', { w1: w }); fx.beamFor(0.42, BM.soft, m, b, w * 1.4, dark ? '#a03aff' : '#ffb0f0', { w1: w * 2, a0: 0.5, a1: 0.4 }); fx.glowBall(m[0], m[1], m[2], 0.9, dark ? '#c05aff' : '#ffffff', 0.25);
      fx.ringOf(16, (q, i, n) => { const k = i / n; fx.p(1, m[0] + (b[0] - m[0]) * k + rnd(-0.2, 0.2), m[1] + (b[1] - m[1]) * k, m[2] + (b[2] - m[2]) * k + rnd(-0.2, 0.2), rnd(-0.6, 0.6), rnd(0.2, 1.2), rnd(-0.6, 0.6), rnd(0.4, 0.8), 0.22, 0.03, dark ? '#d08aff' : pick(['#ff7ac0', '#ffe05a', '#7affa0', '#7ad8ff']), null, SH.spark, { spin: rnd(-6, 6) }); }); }); v.sfx('ray', { x: h.x, rate: dark ? 0.7 : 1 }); v.shake(0.12);
  },
  gulp(v, fx, { h, m }) { v.sfx('gulp', { x: h.x }); v.later(0.2, () => { const p = v.muzzle(h); fx.word(p[0], p[1] + 0.5, p[2], 'gulp', '#ff8ab8', 0.44); fx.burst(SH.drop, p[0], p[1], p[2], 5, '#ff9ac0', 1.4, 0.13); }); },
  chomp(v, fx, { m }) { const p = v.mobPos(m); fx.p(1, p[0], p[1] + 0.4, p[2], 0, 0, 0, 0.18, 0.6, 1.1, '#ffffff', '#ff5a8a', SH.pow, { rot: rnd(TAU), in: 0.01 }); v.sfx('chomp', { x: m.x }); },
  well(v, fx, { z }) { fx.shockRing(z.x, z.z, z.r * 1.3, z.devour ? '#ffb04a' : '#b06aff', 0.5); v.eng.shock(z.x, 0.4, z.z, z.devour ? 0.9 : 0.4); v.sfx('warp', { x: z.x, vol: 0.8, rate: z.devour ? 0.6 : 0.9 }); },
  devour(v, fx, { m, z }) { m.dev = z; }, sting(v, fx, { u, m }) { if (u.hornet || Math.random() < 0.4) { const p = v.mobPos(m); fx.sparks(p[0], p[1] + 0.4, p[2], u.hornet ? 4 : 2, '#fff2a0', u.hornet ? '#a6f04a' : '#ffc21e', 2); } v.sfx('sting', { x: m.x, vol: u.hornet ? 0.45 : 0.25, rate: rnd(0.9, 1.2) }); },
  raise(v, fx, { u }) { fx.burst(SH.puff, u.x, 0.1, u.z, 5, '#b8ffd8', 0.8, 0.26, { up: 1, g: 0, drag: 2 }); fx.beamFor(0.4, BM.soft, [u.x, 0, u.z], [u.x, 1.6, u.z], 0.4, '#5affa0', { a1: 0 }); v.sfx('ghost', { x: u.x, vol: 0.4 }); },
  ghostboom(v, fx, { x, z, r, big }) { fx.explosion(x, 0.05, z, r * 0.8, { c: '#3aff9a', clean: 1 }); fx.burst(SH.skull, x, 0.4, z, big ? 5 : 2, '#c8ffe0', 1.2, 0.26, { up: 1.4, g: 0, glow: 1 }); v.sfx('boom', { x, vol: big ? 0.6 : 0.35, rate: 1.2 }); if (big) v.shake(0.2); },
  abduct(v, fx, { h, m }) { v.sfx('ufo', { x: m.x }); }, drop(v, fx, { m }) { const p = v.mobPos(m); fx.poof(p[0], 0.2, p[2], '#c8ffe8', 0.9, 6); v.sfx('pop', { x: m.x }); },
  rewind(v, fx, { h, r }) { fx.shockRing(h.x, h.z, r, '#4ae0c0', 0.8); fx.decal(DC.clock, h.x, h.z, r, '#ffffff', { life: 1, a: 0.9, seed: -9 }); v.eng.shock(h.x, 0.3, h.z, 0.7); v.sfx('rewind', { x: h.x }); },
  stop(v, fx, { h, r }) { fx.shockRing(h.x, h.z, r, '#ffffff', 0.5); fx.decal(DC.clock, h.x, h.z, r, '#ffe05a', { life: 1.8, a: 0.9, seed: 0.02 }); v.eng.shock(h.x, 0.3, h.z, 0.7); v.sfx('stop', { x: h.x }); },
  dance(v, fx, { h, r }) { fx.decal(DC.disco, h.x, h.z, r, '#ffffff', { life: 1.8, a: 0.75, glow: 1 }); fx.burst(SH.note, h.x, v.heroY(h) + 1.2, h.z, 10, ['#ff5ae0', '#5ad8ff', '#ffe14a'], 1.7, 0.26, { up: 1.8, g: 0.6, life: 1.4 }); v.sfx('disco', { x: h.x }); },
  income(v, fx, { h, n, moon, exit }) {
    const y = v.heroY(h) + 1.1; if (!n) { fx.number(h.x, y, h.z, 0, '#b8b0cc', 0.36, { pre: '+' }); return; } fx.number(h.x, y, h.z, n, '#ffe05a', exit || moon ? 0.62 : 0.4, { pre: '+', life: 1.1, big: exit || moon ? 1 : 0 }); fx.coins(h.x, y - 0.3, h.z, exit || moon ? 24 : 4); v.sfx('cash', { x: h.x, vol: exit || moon ? 1 : 0.5 });
    if (exit || moon) { fx.word(h.x, y + 0.6, h.z, moon ? 'moon' : 'exit', '#ffe05a', 0.6, { life: 1.6 }); fx.confetti(h.x, y, h.z, 40, 3.6); fx.shockRing(h.x, h.z, 1.6, '#ffe05a', 0.5); }
  },

  // ---- pain ------------------------------------------------------------------------
  dmg(v, fx, { m, v: n, crit, type, dot }) {
    m._ty = type; if (crit) { const p = v.mobPos(m); if (v.opt.numbers) fx.number(p[0], p[1] + 0.85 * m.size, p[2], Math.max(1, n), '#ffdc3a', 0.62, { big: 1, life: 0.95, post: '!' }); fx.burst(SH.star, p[0], p[1] + 0.4, p[2], 4, '#ffe83a', 2.2, 0.17); v.sfx('crit', { x: m.x, vol: 0.55 }); return; }
    m._dn = (m._dn || 0) + n; if (dot) v.flushDmg(m);
  },
  miss(v, fx, { m }) { const p = v.mobPos(m); fx.word(p[0], p[1] + 0.8, p[2], 'miss', '#d8d0f0', 0.34, { big: 0, life: 0.7 }); }, immune(v, fx, { m }) { const p = v.mobPos(m); fx.word(p[0], p[1] + 0.9 * m.size, p[2], 'immune', '#d8d0f0', 0.38, { big: 0 }); v.sfx('clang', { x: m.x, vol: 0.4 }); },
  unshield(v, fx, { m }) { const p = v.mobPos(m); fx.burst(SH.shard, p[0], p[1] + 0.4, p[2], 10, ['#d8f8ff', '#7de8ff'], 2.4, 0.2, { glow: 1 }); v.sfx('glass', { x: m.x, vol: 0.6 }); },
  react(v, fx, { name, m, x, z }) {
    const y = v.mobPos(m)[1] + 0.4 * m.size; if (name === 'shatter') { fx.burst(SH.shard, x, y, z, 16, ['#ffffff', '#a8ecff', '#6fcaf5'], 3, 0.26, { up: 2 }); fx.shockRing(x, z, 1, '#a8ecff', 0.35); fx.word(x, y + 0.8, z, 'shatter', '#a8ecff', 0.5); v.sfx('shatter', { x }); v.shake(0.12); }
    else if (name === 'shock') { fx.ringOf(4, (a) => fx.lightning([[x, y, z], [x + Math.sin(a) * 0.8, y + rnd(-0.2, 0.5), z + Math.cos(a) * 0.8]], '#fff27a', 0.12, 0.3)); fx.word(x, y + 0.8, z, 'shock', '#ffe83a', 0.5); v.sfx('zap', { x, rate: 1.4, vol: 0.7 }); }
    else { fx.explosion(x, 0.1, z, 0.95, { c: '#8aff3a', clean: 1 }); fx.burst(SH.bubble, x, y, z, 10, ['#c8ff7a', '#6fdc3a'], 2, 0.24, { up: 1.6, g: 1 }); fx.word(x, y + 0.9, z, 'toxic', '#b8ff5a', 0.56); v.sfx('boom', { x, vol: 0.6, rate: 0.85 }); v.sfx('splat', { x, vol: 0.6 }); v.shake(0.2); }
  },
  freeze(v, fx, { m }) { const p = v.mobPos(m); fx.burst(SH.snow, p[0], p[1] + 0.4, p[2], 6, '#ffffff', 1.4, 0.17, { g: 2 }); }, thaw(v, fx, { m }) { const p = v.mobPos(m); fx.burst(SH.shard, p[0], p[1] + 0.3, p[2], 7, ['#ffffff', '#a8ecff'], 1.8, 0.17); v.sfx('icehit', { x: m.x, vol: 0.4 }); },
  zapHero(v, fx, { m, h }) { fx.lightning([[m.x, 0.9, m.z], [h.x, v.heroY(h) + 0.9, h.z]], '#ffb0f0', 0.22, 0.35); v.sfx('zap', { x: h.x }); }, domino(v, fx, { x, z, y }) { fx.explosion(x, (y || 0) + 0.1, z, 0.62, { c: '#ff6ae0', clean: 1 }); v.sfx('boom', { x, vol: 0.3, rate: rnd(1.2, 1.6) }); },
  spread(v, fx, { a, b }) { const p = v.mobPos(a), q = v.mobPos(b); fx.beamFor(0.35, BM.soft, [p[0], 0.4, p[2]], [q[0], 0.4, q[2]], 0.22, '#8aff3a'); }, blast(v, fx, { x, z, r, col }) { fx.explosion(x, 0.1, z, r, { c: '#ff8a1e' }); fx.burst(SH.chunk, x, 0.4, z, 12, ['#ff9a2e', '#ffc05a', '#6fae3a'], 3, 0.24, { up: 2.2, g: 10 }); v.sfx('boom', { x }); v.shake(0.3); },

  // ---- goodbyes ----------------------------------------------------------------------
  kill(v, fx, { m, h, type, n, soft }) {
    const p = v.mobPos(m), [x, y, z] = p, s = m.size; if (m._dn > 0) v.flushDmg(m); m.dead = true;
    if (soft) { fx.burst(SH.flame, x, y + 0.3, z, 14, ['#ffd05a', '#ff6a1e'], 2.4, 0.3, { glow: 1, g: 2 }); v.sfx('flame', { x }); return; }
    if (n && !m.boss) { fx.number(x, y + 1.0 * s, z, n, '#ffd84a', 0.33, { pre: '+', life: 0.85, rise: 1.1 }); fx.coins(x, y + 0.2, z, clamp(Math.round(n / 5), 1, m.giga ? 14 : 4)); }
    if (m.boss) { v.bury(m, 'boss', h); v.sfx('bossdie'); return; }
    const duck = !h && type === 'phys'; if (duck) { v.bury(m, 'flat', h); v.sfx('squish', { x, vol: 0.6 }); return; }
    if (m.gulp) { v.bury(m, 'gulp', m.gulp); return; } if (m.dev) { const c = v.bury(m, 'devour', h); if (c) c.zt = m.dev; v.sfx('warp', { x, vol: 0.4, rate: 1.6 }); return; }
    if (m.d.loot) { fx.explosion(x, 0.1, z, 0.9, { c: '#ffd23a', clean: 1 }); fx.coins(x, y + 0.3, z, 30); fx.burst(SH.chunk, x, y + 0.3, z, 12, ['#ff9ac0', '#ffc8dc'], 2.6, 0.22, { up: 2 }); v.sfx('piggy', { x }); v.shake(0.3); return; }
    if (m.giga) { fx.explosion(x, 0.15, z, 1.35, { c: '#ff5a6a' }); v.shake(0.5); v.sfx('boomBig', { x, vol: 0.7 }); v.eng.shock(x, 0.3, z, 0.6); }
    if (m.freeze > 0) { fx.burst(SH.shard, x, y + 0.3, z, 14, ['#ffffff', '#a8ecff', '#6fcaf5'], 2.8, 0.24 * s, { up: 1.8 }); fx.poof(x, y + 0.2, z, '#e6faff', 0.8 * s, 5); v.sfx('shatter', { x, vol: 0.6 }); v.bury(m, 'pop', h); return; }
    let how = 'toss'; if (type === 'fire') how = Math.random() < 0.72 ? 'ash' : 'toss'; else if (type === 'elec') how = 'zap'; else if (type === 'poison') how = 'melt'; else if (type === 'magic') how = Math.random() < 0.6 ? 'magic' : 'ghost'; else if (Math.random() < 0.07) how = 'rocket'; if (v.corpses.length > 30) how = 'pop';
    v.bury(m, how, h); v.sfx(how === 'rocket' ? 'rocket' : how === 'melt' ? 'squish' : how === 'ash' ? 'puff' : how === 'zap' ? 'puff' : 'pop', { x, vol: m.mini ? 0.35 : 0.6, rate: clamp(1.25 - s * 0.22, 0.7, 1.5) * rnd(0.94, 1.08) }); fx.poof(x, y + 0.25 * s, z, how === 'melt' ? '#a6f04a' : '#ffffff', 0.7 * s, 4); if (how === 'melt') fx.decal(DC.goo, x, z, 0.4 * s, '#7ad83a', { life: 1.2, seed: rnd(), a: 0.8 });
  },
  alch(v, fx, { m }) { const p = v.mobPos(m); fx.burst(SH.dollar, p[0], p[1] + 0.5, p[2], 5, '#ffe05a', 1.5, 0.22, { up: 2, g: 3, glow: 1 }); }, feathers(v, fx, { m }) { const p = v.mobPos(m); fx.burst(SH.feather, p[0], p[1] + 0.4, p[2], 12, '#ffffff', 2, 0.24, { up: 1.6, g: 1.2, drag: 2.4, life: 1.9 }); v.sfx('cluck', { x: m.x }); },
  revive(v, fx, { m }) { const p = v.mobPos(m); fx.poof(p[0], 0.1, p[2], '#9ab88a', 0.8, 5); fx.word(p[0], p[1] + 1, p[2], 'back', '#a6f04a', 0.42); v.sfx('groan', { x: m.x }); }, bossdead(v) { v.slowmo(0.22, 1.5); v.shake(0.8); v.eng.flash = 0.6; v.eng.flashCol = [1, 1, 1]; },
  piggy(v, fx, { m, chips }) { const p = v.mobPos(m); fx.number(p[0], p[1] + 1.6, p[2], chips, '#ffb07a', 0.5, { pre: '+', life: 1.5, rise: 0.9 }); }, escape(v, fx, { m }) { const p = v.mobPos(m); fx.poof(p[0], p[1] + 0.3, p[2], '#ffd0e0', 1, 7); v.sfx('oink', { x: m.x }); },

  // ---- mob tricks ----------------------------------------------------------------------
  spawn(v, fx, { m }) { v.portalAt(m); if (m.d.loot) v.sfx('oink', { x: m.x }); if (m.giga) { v.shake(0.35); v.sfx('roar', { x: m.x, vol: 0.7, rate: 1.2 }); } }, poly(v, fx, { m }) { const p = v.mobPos(m); fx.poof(p[0], p[1] + 0.3, p[2], '#ffffff', 1, 7); fx.burst(SH.feather, p[0], p[1] + 0.4, p[2], 6, '#ffffff', 1.4, 0.22, { up: 1.4, g: 1.2, drag: 2.4, life: 1.6 }); v.sfx('cluck', { x: m.x, vol: 0.6, rate: rnd(0.85, 1.25) }); }, unpoly(v, fx, { m }) { const p = v.mobPos(m); fx.poof(p[0], p[1] + 0.3, p[2], '#ffd8ff', 0.9, 6); },
  slip(v, fx, { m }) { const p = v.mobPos(m); fx.burst(SH.star, p[0], p[1] + 0.3, p[2], 3, '#ffe83a', 1.3, 0.17); v.sfx('slip', { x: m.x }); }, lag(v, fx) { v.eng.ab = Math.max(v.eng.ab, 0.02); for (const m of v.game.mobs) if (Math.random() < 0.5) { const p = v.mobPos(m); fx.burst(SH.pixel, p[0], p[1] + 0.4, p[2], 2, ['#39e6ff', '#ff3ea5'], 0.9, 0.12, { g: 0 }); } v.sfx('glitch'); },
  healpulse(v, fx, { m, r }) { fx.shockRing(m.x, m.z, r, '#7dff9a', 0.6); fx.burst(SH.plus, m.x, 0.8, m.z, 5, '#7dff9a', 1, 0.2, { up: 1.2, g: 0, glow: 1 }); v.sfx('heal', { x: m.x, vol: 0.35 }); }, shield(v, fx, { m, r }) { fx.shockRing(m.x, m.z, r, '#7de8ff', 0.6); v.sfx('shield', { x: m.x, vol: 0.5 }); },
  phase(v, fx, { m }) { const p = v.mobPos(m); fx.poof(p[0], p[1] + 0.3, p[2], '#d8d0ff', 0.7, 5); }, blink(v, fx, { m, x, z }) { fx.poof(x, 0.3, z, '#c86aff', 0.8, 6); fx.beamFor(0.25, BM.soft, [x, 0.4, z], [m.x, 0.4, m.z], 0.25, '#ff6a4a'); const p = v.mobPos(m); fx.poof(m.x, 0.3, m.z, '#ff8a4a', 0.8, 6); m.px = m.x; m.pz = m.z; v.sfx('blink', { x: m.x, vol: 0.5 }); },
  copy(v, fx, { m }) { fx.burst(SH.pixel, m.x, 0.5, m.z, 9, ['#8aff3a', '#39e6ff'], 1.8, 0.13); v.sfx('glitch', { x: m.x, vol: 0.4 }); }, hatch(v, fx, { m }) { fx.explosion(m.x, 0.1, m.z, 0.9, { c: '#ff7a1e', clean: 1 }); fx.burst(SH.feather, m.x, 0.5, m.z, 8, ['#ffb04a', '#ff5a1e'], 1.8, 0.24, { up: 1.6, g: 1, drag: 2 }); v.sfx('screech', { x: m.x }); },
  roar(v, fx, { m, all }) { fx.shockRing(m.x, m.z, all ? 5 : 2.6, all ? '#ff5ac8' : '#ffffff', 0.6); v.eng.shock(m.x, 0.8, m.z, all ? 1.4 : 0.7); v.shake(all ? 0.7 : 0.4); v.sfx('roar', { x: m.x, rate: { blobert: 0.9, ginger: 1.1, yeti: 0.75, count: 1.25, toasty: 0.7, banner: 0.6 }[m.type] || 1 }); },
  bossslam(v, fx, { x, z, r, ice }) { fx.explosion(x, 0.05, z, 1.3, { c: ice ? '#8fdcff' : '#ffb04a', dirt: v.th.dirt }); fx.shockRing(x, z, r * 1.05, ice ? '#a8ecff' : '#fff0c0', 0.6); fx.decal(DC.crack, x, z, r * 0.8, ice ? '#3a7ad0' : '#2a1410', { life: 3, seed: rnd(), a: 0.8 }); if (ice) { fx.decal(DC.frost, x, z, r, '#a8e4ff', { life: 2.4, a: 0.9 }); fx.burst(SH.shard, x, 0.3, z, 22, ['#ffffff', '#a8ecff'], 4, 0.3, { up: 2.6 }); } v.eng.shock(x, 0.1, z, 1.2); v.shake(0.9); v.sfx('boomBig', { x }); if (ice) v.sfx('freeze', { x }); },
  consent(v, fx, { m }) { fx.shockRing(m.x, m.z, 2.4, '#4ab0ff', 0.5); v.sfx('alert'); }, enemyshot(v, fx, { m, h }) { v.sfx(m.type === 'toasty' ? 'flame' : 'throw', { x: m.x }); }, ehit(v, fx, { x, z, dis }) { if (dis === 'ice') fx.burst(SH.snow, x, 0.8, z, 10, '#ffffff', 1.8, 0.2, { g: 4 }); },

  // ---- the cookie ------------------------------------------------------------------------
  bite(v, fx, { m, n }) {
    const c = v.cookie; c.hit = 0; const big = n >= 4; fx.crumbs(c.x, c.y + 0.9, c.z + 0.1, big ? 26 : 12, '#d99a4a', 3, 1.2); fx.crumbs(c.x, c.y + 0.9, c.z + 0.1, 5, '#4a2513', 2.6, 1); fx.poof(c.x, 0.7, c.z, '#ffe2b0', 1, 6); fx.p(1, c.x, c.y + 0.9, c.z + 0.2, 0, 0, 0, 0.18, 0.9, 1.7, '#ffffff', '#ff8a5a', SH.pow, { rot: rnd(TAU), in: 0.01 }); v.shake(big ? 0.9 : 0.5); v.hitstop(big ? 0.12 : 0.05); v.eng.ab = Math.max(v.eng.ab, big ? 0.03 : 0.014); v.sfx('bite', { vol: big ? 1.2 : 1 }); v.sfx('ouch'); if (!m.boss) fx.poof(m.x, 0.3, m.z, '#ffffff', 0.7, 4);
  },
  seconds(v, fx, { m }) { fx.explosion(m.x, 0.3, m.z, 1.1, { c: '#b06aff', clean: 1 }); fx.word(m.x, 2, m.z, 'back', '#ffd84a', 0.7, { life: 1.8 }); m.px = m.x; m.pz = m.z; m.age = 0; v.portalAt(m); v.sfx('warp', { rate: 0.7 }); }, heal(v, fx, { n }) { const c = v.cookie; if (n > 0) { fx.burst(SH.heart, c.x, 1, c.z, 10, ['#ff5a8a', '#ffb0c8'], 1.4, 0.24, { up: 2, g: 1.2, drag: 1.4, life: 1.5 }); fx.number(c.x, 1.7, c.z, n, '#ff8ab0', 0.55, { pre: '+', life: 1.4 }); c.cheer = 1.4; v.sfx('heal'); } },
  rescue(v, fx) { const c = v.cookie; fx.explosion(c.x, 0.4, c.z, 1.8, { c: '#ffd23a', clean: 1 }); fx.confetti(c.x, 1, c.z, 60, 5); for (let i = 0; i < 4; i++) fx.shockRing(c.x, c.z, 2 + i * 2, i % 2 ? '#ffffff' : '#ffd23a', 0.6 + i * 0.2); v.eng.shock(c.x, 0.5, c.z, 1.6); v.eng.flash = 1; v.eng.flashCol = [1, 0.95, 0.7]; v.shake(1); c.cheer = 2; v.sfx('ult'); },

  // ---- spells ------------------------------------------------------------------------------
  cast(v, fx, { id, x, z }) {
    v.sfx('cast'); if (id === 'freeze') { v.later(0.05, () => { const c = v.cookie; for (let i = 0; i < 4; i++) fx.shockRing(0, 0, 4 + i * 2.6, i % 2 ? '#ffffff' : '#8fe4ff', 0.7 + i * 0.14); v.eng.flash = 0.7; v.eng.flashCol = [0.75, 0.93, 1]; v.eng.shock(0, 0, 0, 1.6); v.sfx('freezeAll'); for (let i = 0; i < fx.N(70); i++) fx.p(0, rnd(-4.5, 4.5), rnd(0.5, 3), rnd(-7, 7), rnd(-0.6, 0.6), -0.7, rnd(-0.6, 0.6), rnd(1.4, 2.8), rnd(0.14, 0.28), 0.1, '#ffffff', '#a8ecff', SH.snow, { spin: rnd(-3, 3), in: 0.1 }); }); }
    else if (id === 'chicken') { fx.decal(DC.magic, x, z, 1.5, '#ffffff', { life: 0.7, glow: 1 }); fx.beamFor(0.6, BM.soft, [x, 6, z], [x, 0, z], 0.6, '#ffe8ff', { w1: 2.2 }); v.later(0.28, () => { fx.shockRing(x, z, 1.8, '#ffffff', 0.45); fx.burst(SH.spark, x, 0.5, z, 20, ['#ffffff', '#ffd0ff', '#fff2a0'], 3, 0.24, { glow: 1, g: 2 }); fx.poof(x, 0.3, z, '#ffffff', 1.8, 10); v.shake(0.3); v.sfx('magic'); }); }
  },
  meteor(v, fx, { x, z, t }) { fx.decal(DC.aim, x, z, 1.45, '#ff5a2e', { life: t, a: 0.9 }); v.temp('meteor', t, (k, P) => { const u = k * k; P.x = x - 3.4 * (1 - u); P.y = 9.5 * (1 - u) + 0.2; P.z = z - 2.4 * (1 - u); P.s = 1.35; P.rx = k * 7; for (let i = 0; i < fx.N(3); i++) fx.p(1, P.x + rnd(-0.25, 0.25), P.y + rnd(-0.2, 0.2), P.z + rnd(-0.2, 0.2), -1 + rnd(-0.5, 0.5), 2 + rnd(1), -0.8, rnd(0.3, 0.6), rnd(0.5, 0.8), 0.1, '#ffd05a', '#ff3a0a', i ? SH.flame : SH.glow, { rot: rnd(TAU) }); if (Math.random() < 0.7) fx.smoke(P.x, P.y, P.z, 1.2); }); v.sfx('fall', { x }); },
  duck(v, fx, { x }) { v.sfx('fall', { x, rate: 1.4 }); }, ducks(v, fx, { x, z }) { fx.shockRing(x, z, 2.2, '#ffd92e', 0.55); fx.shockRing(x, z, 1.4, '#ffffff', 0.4); fx.poof(x, 0.15, z, '#ffffff', 1.7, 12); fx.burst(SH.drop, x, 0.2, z, 16, ['#8fe4ff', '#ffffff'], 3.2, 0.22, { up: 2.6, g: 9 }); v.eng.shock(x, 0.3, z, 1); v.shake(0.75); v.sfx('squeakBig', { x }); v.sfx('boom', { x, vol: 0.8, rate: 0.8 }); },
  squeak(v, fx, { u }) { v.sfx('squeak', { x: u.x, rate: rnd(0.9, 1.2), vol: 0.7 }); }, duckend(v, fx, { x, z }) { fx.explosion(x, 0.2, z, 1.3, { c: '#ffd92e', clean: 1 }); fx.burst(SH.feather, x, 0.6, z, 14, '#ffe14a', 2.6, 0.26, { up: 2, g: 1.4, drag: 2, life: 1.6 }); fx.burst(SH.bubble, x, 0.4, z, 14, '#c8f0ff', 2, 0.26, { up: 2, g: 0 }); v.sfx('squeakBig', { x, rate: 1.4, vol: 0.7 }); v.shake(0.35); },

  // ---- the show ------------------------------------------------------------------------------
  wave(v, fx, { tag }) { for (const p of v.portals) { p.act = 1.6; fx.shockRing(p.x, p.z, 1.3, '#c98aff', 0.5); } v.sfx(tag === 'boss' ? 'siren' : 'wave'); }, boss(v, fx, { m }) { v.portalAt(m); v.sfx('roar', { rate: { blobert: 0.9, ginger: 1.1, yeti: 0.75, count: 1.25, toasty: 0.7, banner: 0.6 }[m.type] || 1, wait: 0.7 }); v.shake(0.6); },
  hangry(v, fx) { v.sfx('roar', { rate: 1.15 }); v.shake(0.5); for (const m of v.game.mobs) { const p = v.mobPos(m); fx.shockRing(p[0], p[2], 1, '#ff5a3a', 0.5); } },
  waveend(v) { v.cookie.cheer = Math.max(v.cookie.cheer, 0.9); }, combo(v, fx, { m, n }) { const p = v.mobPos(m); if (n >= 10) fx.confetti(p[0], 0.6, p[2], Math.min(40, 8 + n / 3), 3); v.sfx('combo', { rate: Math.min(2, 0.9 + n / 60) }); },
  won(v, fx) { const c = v.cookie; c.cheer = 99; v.sfx('win'); for (let i = 0; i < 6; i++) v.later(i * 0.32, () => { const x = rnd(-3, 3), z = rnd(-4, 5); fx.confetti(x, 1.5, z, 36, 5); fx.explosion(x, 2.4, z, 0.8, { clean: 1, c: pick(['#ff5ac0', '#5ad8ff', '#ffe14a', '#7dff8a']) }); v.sfx('firework', { x, vol: 0.5, rate: rnd(0.9, 1.3) }); }); for (const h of v.game.heroes) v.later(rnd(0.1, 0.7), () => { h.upT = 0; h.ultNow = 0; }); },
  lost(v, fx) { const c = v.cookie; c.panic = 1; v.sfx('lose'); v.slowmo(0.5, 1.2); v.later(0.35, () => { v.endAnim = 0.001; }); },
};
