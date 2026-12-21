// Draws one battle: reads the simulation every frame and turns it into actors, effects and sound.
import { DT } from '../sim/game.js';
import { tx, tz, toCol, toRow, COLS, ROWS } from '../sim/path.js';
import { THEMES } from '../world/themes.js';
import { buildTerrain } from '../world/terrain.js';
import { HEROES } from '../data/heroes.js';
import { BM, DC, SH } from '../gfx/fx.js';
import { bonePoint } from '../gfx/actors.js';
import { TAU, PI, clamp, lerp, damp, smooth, ease, angLerp, angDiff, hyp } from '../core/util.js';
import { onEvent } from './events.js';

const HS = 1.12, PS = 1.04, MS = 0.95, rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const TYPE_COL = { phys: '#ffffff', fire: '#ff9a3a', ice: '#8fe4ff', elec: '#ffe83a', poison: '#a6f04a', magic: '#ff9af0', eat: '#ff8ab0' };
export const PET = { p: 'ped' };

export class GameView {
  constructor(eng, fx, rig, audio) { this.eng = eng; this.fx = fx; this.rig = rig; this.audio = audio; this.game = null; this.hooks = {}; this.vt = 0; this.opt = { numbers: true, shake: true }; this.corpses = []; this.busy = 0; this._o = [0, 0, 0, 0]; this._q = [0, 0, 0]; }
  sfx(n, o) { this.audio?.play(n, o); }

  // ---- scene -----------------------------------------------------------------
  load(game, theme) {
    this.unload(); this.game = game; const th = (this.th = THEMES[theme]), map = game.map, e = this.eng; e.setTheme(th); e.setBounds(0, 0, 0, 8.6); this.ter = buildTerrain(e, map, th); this.themeId = theme;
    const pts = []; for (const k of map.land) { const [c, r] = k.split(',').map(Number); for (const y of [0, 0.7]) for (const [a, b] of [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]]) pts.push([tx(c) + a, y, tz(r) + b]); } this.rig.setPoints(pts); this.rig.zoom = 1; this.rig.pan.x = this.rig.pan.z = 0; this.rig.cine = null; this.rig.idle = 0;
    // road height, sampled once
    this.roadY = map.paths.map((p) => { const n = Math.ceil(p.len / 0.1) + 2, L = new Float32Array(n); for (let i = 0; i < n; i++) { p.at(i * 0.1, this._o); L[i] = this.ter.height(this._o[0], this._o[1]); } return L; });
    this.cookie = { x: tx(map.end[0]), z: tz(map.end[1]), y: -0.06, hit: 9, cheer: 0, panic: 0 }; this.portals = map.paths.map((p) => { p.at(0, this._o); return { x: this._o[0], z: this._o[1], yaw: Math.atan2(this._o[2], this._o[3]), act: 0, id: this._o[0] + ',' + this._o[1] }; }).filter((p, i, A) => A.findIndex((q) => q.id === p.id) === i);
    this.acc = 0; this.slow = 1; this.slowT = 0; this.freezeT = 0; this.corpses.length = 0; this.sel = null; this.ghost = null; this.aim = null; this.paused = false; this.speed = 1; this.cine = 0; this.ambT = 0; this.alpha = 1; this.fx.clear(); this.hy = new Map(); this.timers = []; this.queue = []; this.temps = []; this.endAnim = 0; this.endS = 1;
  }
  unload() { this.ter?.dispose(); this.ter = null; this.game = null; this.corpses.length = 0; }
  swapTheme(theme) { const g = this.game; this.ter.dispose(); this.th = THEMES[theme]; this.themeId = theme; this.eng.setTheme(this.th); this.ter = buildTerrain(this.eng, g.map, this.th); this.hy.clear(); }
  rebuild() { if (!this.game) return; this.ter?.dispose(); this.eng.setTheme(this.th); this.ter = buildTerrain(this.eng, this.game.map, this.th); }
  yAt(path, d) { const L = this.roadY[path], f = clamp(d / 0.1, 0, L.length - 1.001), i = Math.floor(f); return lerp(L[i], L[i + 1], f - i); }
  heroY(h) { let y = this.hy.get(h.id); if (y === undefined) this.hy.set(h.id, (y = this.ter.height(h.x, h.z))); return y; }
  slowmo(k, t) { this.slow = k; this.slowT = t; }
  later(t, f) { this.timers.push({ t, f }); }
  soon(f) { this.queue.push(f); } // after the heroes have been posed this frame
  temp(n, T, f) { this.temps.push({ n, T, t: 0, f, P: { x: 0, y: 0, z: 0, s: 1, rx: 0, yaw: 0 } }); }
  portalAt(m) { let b = null, bd = 9; for (const p of this.portals) { const d = hyp(p.x - m.x, p.z - m.z); if (d < bd) { bd = d; b = p; } } if (b) b.act = 1.4; }
  runTimers(d) { const L = this.timers; for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t -= d; if (q.t <= 0) { L.splice(i, 1); q.f(); } } }
  drawTemps() { const L = this.temps; let w = 0; for (const q of L) { q.t += this.dt; const k = q.t / q.T; if (k >= 1) continue; q.f(k, q.P, q); const P = q.P; this.put(q.n, P.x, P.y, P.z, P.yaw, P.s, P.st || {}, (p) => P.rx && p.rot(0, P.rx, 0, 0)); L[w++] = q; } L.length = w; }
  hitstop(t) { this.freezeT = Math.max(this.freezeT, t); }
  shake(k) { if (this.opt.shake) this.rig.shake(k); }

  // ---- frame -----------------------------------------------------------------
  frame(dt) {
    const g = this.game, fx = this.fx, e = this.eng; if (!g) return; if (Math.abs(dt - 1 / 60) < 0.004) dt = 1 / 60;
    if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.slow = 1; } const stop = this.paused || this.busy > 0;
    let ts = stop ? 0 : this.speed * this.slow; if (this.cine > 0) { this.cine -= dt; ts = stop ? 0 : 0.0001; } if (this.freezeT > 0) { this.freezeT -= dt; ts *= 0.05; }
    const anim = this.paused ? 0 : dt * this.slow * (1 + (this.speed - 1) * 0.35); this.vt += anim; fx.begin(anim); this.dt = anim; this.rdt = dt;
    e.beginActors(this.rig.cur.pitch, this.rig.cur.yaw);
    this.acc += dt * ts; let n = 0; while (this.acc >= DT - 1e-6 && n < 14 && g.phase !== 'card') { this.snapPos(); g.tick(); if (g.ev.length) { const L = g.ev; g.ev = []; for (const q of L) { onEvent(this, q); this.hooks.event?.(q); } } this.acc -= DT; n++; } if (this.acc > DT * 3) this.acc = 0; if (g.ev.length && !n) { const L = g.ev; g.ev = []; for (const q of L) { onEvent(this, q); this.hooks.event?.(q); } }
    this.alpha = clamp(this.acc / DT, 0, 1);
    this.runTimers(anim); this.drawPortals(); this.drawCookie(); this.drawHeroes(); if (this.queue.length) { const L = this.queue; this.queue = []; for (const f of L) f(); } for (const m of g.mobs) this.drawMob(m); this.drawCorpses(); this.drawShots(); this.drawUnits(); this.drawZones(); this.drawTemps(); this.drawPlacing(); this.ambient(anim); this.after?.(anim);
    fx.end(); e.endActors(); this.rig.update(dt);
  }
  snapPos() { const g = this.game; for (const m of g.mobs) { m.px = m.x; m.pz = m.z; } for (const s of g.shots) { s.px = s.x; s.py = s.y; s.pz = s.z; } for (const u of g.units) { u.px = u.x; u.py = u.y; u.pz = u.z; } }

  // draws one model. f(pose, bones, fx) may bend it before it is written
  put(name, x, y, z, yaw, sc, st, f, t = this.vt) { const b = this.eng.batch(name), m = b.model; b.pose.reset(); b.fx.reset(); m.anim?.(b.pose, m.b, t, st || {}); f?.(b.pose, m.b, b.fx); b.add(x, y, z, yaw, sc); return b; }

  drawPortals() { for (const p of this.portals) { p.act = Math.max(0, p.act - this.dt * 2.5); this.put('portal', p.x, -0.05, p.z, p.yaw, 0.95, { act: p.act }, (P, b, F) => { const t = this.th.portal; if (t) [F.r, F.g, F.b, F.ta] = t; }); if (Math.random() < 0.12 * this.fx.density) { const a = rnd(TAU); this.fx.p(1, p.x + Math.cos(p.yaw) * Math.sin(a) * 0.5, 0.7 + Math.cos(a) * 0.5, p.z - Math.sin(p.yaw) * Math.sin(a) * 0.5, Math.sin(p.yaw) * 0.5, rnd(-0.1, 0.4), Math.cos(p.yaw) * 0.5, 0.9, 0.12, 0.02, '#c98aff', '#ff8ae6', SH.glow); } } }

  drawCookie() {
    const c = this.cookie, g = this.game, f = g.lives / g.maxLives, st = f >= 0.999 ? 0 : f > 0.7 ? 1 : f > 0.45 ? 2 : f > 0.2 ? 3 : 4; let near = 99; for (const m of g.mobs) if (!m.dead && !m.d.loot && m.poly <= 0) near = Math.min(near, m.left);
    c.hit += this.dt; c.cheer = Math.max(0, c.cheer - this.dt); const want = g.phase === 'lost' ? 1 : clamp(1.15 - (near - 0.6) / 4.5); c.panic = damp(c.panic, want, 6, this.dt); c.stage = st; if (this.endAnim > 0 && this.endS > 0) { this.endAnim += this.dt; const k = clamp(this.endAnim / 1.5); this.endS = 1 - ease.inCubic(k); c.spin = k * k * 9; if (Math.random() < 0.6) this.fx.crumbs(c.x, 0.8, c.z, 3, '#d99a4a', 2.6, 1.1); if ((c.bt = (c.bt || 0) + this.dt) > 0.22) { c.bt = 0; c.hit = 0; this.sfx('bite', { vol: 0.7, rate: rnd(0.9, 1.3) }); this.shake(0.25); } if (k >= 1) { this.fx.poof(c.x, 0.5, c.z, '#ffe2b0', 1.8, 12); this.fx.crumbs(c.x, 0.4, c.z, 30, '#d99a4a', 3, 1.2); this.sfx('burp'); } }
    const yaw = this.rig.home.yaw, sc = 1.1 * (this.endS ?? 1); if (sc < 0.02) return;
    let look = null; if (near < 7) { const m = g.mobs.reduce((a, b) => (b.left < a.left ? b : a), g.mobs[0]); const dx = m.x - c.x, dz = m.z - c.z, q = yaw, l = hyp(dx, dz) || 1; look = [(dx * Math.cos(q) - dz * Math.sin(q)) / l, dz < 0 ? 0.6 : -0.6]; }
    this.put('cookie' + st, c.x, c.y + (c.jump || 0), c.z, yaw + (c.spin || 0), sc, { panic: c.panic, cheer: c.cheer > 0 ? 1 : 0, hit: c.hit, look });
    this.fx.decal(DC.light, c.x, c.z, 1.25, '#ffd98a', { glow: 1, a: 0.28 + 0.08 * Math.sin(this.vt * 2.4), y: 0.02 });
  }

  muzzle(h, i = 0) { const m = this.eng.model(h.type), p = m.muzzle, c = Math.cos(h.vy ?? 0), s = Math.sin(h.vy ?? 0), y = (h.py0 ?? 0.2), side = i ? (i % 2 ? 1 : -1) * 0.15 : 0, X = p[0] + side; return [h.x + (X * c + p[2] * s) * HS, y + p[1] * HS, h.z + (-X * s + p[2] * c) * HS]; }

  drawHeroes() {
    const g = this.game, fx = this.fx, yaw0 = this.rig.home.yaw, dt = this.dt, sel = this.sel; if (sel?.gone) this.sel = null;
    for (const h of g.heroes) {
      const ped = h.lvl < 4 ? 'ped' + h.lvl : h.br === 1 ? 'ped4a' : 'ped4b', y0 = this.heroY(h), ph = this.eng.model(ped).height * PS; h.age = (h.age || 0) + this.rdt * (this.paused ? 0 : 1); h.upT = (h.upT ?? 9) + this.rdt; h.von = damp(h.von || 0, h.on ? 1 : 0, 9, dt);
      const busy = h.atk < 2.2 && h.stun <= 0 && h.jam <= 0 && h.d.kind !== 'aura' && h.d.kind !== 'income' && h.d.kind !== 'time', goal = busy ? h.aim : yaw0 + 0.22 * Math.sin(this.vt * 0.5 + h.seed * 9); h.vy = h.vy === undefined ? yaw0 : angLerp(h.vy, goal, 1 - Math.exp(-(busy ? 16 : 4) * dt)); if (h.s.kind === 'spin') h.vy = yaw0;
      // drop in from the sky, squash on landing, hop on upgrade
      let y = y0 + ph, sx = 1, sy = 1, spin = 0; const a = h.age; if (a < 0.6) { const k = a / 0.24; if (k < 1) { y += (1 - k * k) * 3.2; sy = 1.18; sx = 0.92; } else { const u = (a - 0.24) / 0.36, w = Math.sin(u * PI * 2.2) * (1 - u); sy = 1 - w * 0.32; sx = 1 + w * 0.2; } }
      if (h.upT < 0.62) { const u = h.upT / 0.62; y += Math.sin(u * PI) * (h.ultNow ? 0.95 : 0.5); spin = ease.inOut(u) * TAU * (h.ultNow ? 2 : 1); const w = u > 0.8 ? Math.sin(((u - 0.8) / 0.2) * PI) : 0; sy *= 1 - w * 0.2; sx *= 1 + w * 0.14; } h.py0 = y;
      const ice = h.stun > 0 && h.stunKind === 'ice', burnt = h.stun > 0 && h.stunKind === 'burn', stn = h.stun > 0 || h.jam > 0, dim = this.ghost ? 0 : 0;
      this.put(ped, h.x, y0, h.z, 0, PS * (a < 0.1 ? a * 10 : 1), {});
      this.put(h.type, h.x, y, h.z, h.vy + spin, HS, { lvl: h.lvl, br: h.br, atk: h.atk, seed: h.seed * 6, on: h.von, full: h.full, next: h.next, elev: 0.5, spin: 0 }, (P, b, F) => {
        P.scl(0, sx, sy, sx); const tn = this.eng.model(h.type).tint?.(h.lvl, h.br); if (tn) [F.r, F.g, F.b, F.ta] = tn; const hd = g.mods.head; if (hd) P.scl(b.head ?? b.h ?? b.body, 1 + hd);
        F.flash = h.upT < 0.35 ? 1 - h.upT / 0.35 : a > 0.24 && a < 0.4 ? 0.7 * (1 - (a - 0.24) / 0.16) : 0; if (ice) F.frost = 1; if (burnt) { F.burn = 0.8; F.gray = 0.8; } if (h.stun > 0 && !ice && !burnt) F.gray = 0.7; if (h.jam > 0) F.gray = 1; if (stn && !ice) P.rot(b.head ?? b.h ?? b.body, 0.25, 0, 0.12 * Math.sin(this.vt * 3)); if (sel === h) F.glow = 0.3;
      }, stn ? h.seed : this.vt);
      if (h.stun > 0) { if (ice) this.put('spikes', h.x, y0 + 0.1, h.z, h.seed * 6, 1.25, {}); else this.put('stars', h.x, y + 1.35, h.z, 0, 1.3, {}); if (burnt && Math.random() < 0.3) fx.smoke(h.x, y + 0.9, h.z, 0.6); }
      if (h.jam > 0) { const k = ease.outBack(clamp((h.jamA = (h.jamA || 0) + dt) / 0.25)); this.put('popup', h.x, y + 0.45, h.z + 0.3, yaw0, 1.35 * k, { ph: this.vt * 4, seed: h.seed, act: 0, hp: 1 }); } else h.jamA = 0;
      this.heroFx(h, y);
      if (h.syn && h.type === h.syn.a && h.mate) { const m = h.mate, k = 0.35 + 0.2 * Math.sin(this.vt * 3); fx.beam(BM.dash, [h.x, y0 + 0.2, h.z], [m.x, y0 + 0.2, m.z], 0.1, '#ff8ad0', { a0: k, a1: k }); }
    }
    if (sel) { const R = sel.s.range, c = sel.d.col; if (!sel.d.global && R > 0) { fx.decal(DC.ring, sel.x, sel.z, R, c, { y: 0.03 }); fx.decal(DC.ring, sel.x, sel.z, R, '#ffffff', { y: 0.03, a: 0.45, rot: 0.03 }); } fx.decal(DC.tile, sel.x, sel.z, 0.58, '#ffffff', { a: 0.9 }); }
  }
  // things that surround a hero all the time
  heroFx(h, y) {
    const fx = this.fx, s = h.s, d = this.dt, Q = fx.density; if (h.stun > 0 || h.jam > 0 || !d) return;
    if (h.lvl === 4 && Math.random() < 0.1 * Q) { const a = rnd(TAU); fx.p(1, h.x + Math.sin(a) * 0.45, y - 0.1, h.z + Math.cos(a) * 0.45, 0, rnd(0.5, 1), 0, 0.8, 0.14, 0.03, h.br === 1 ? '#ffd23a' : '#8ad8ff', '#ffffff', SH.spark, { spin: 3 }); }
    if (s.kind === 'cone' && h.von > 0.3) {
      const blue = h.br === 2, L = blue ? ['#dff4ff', '#3a8aff', '#2a3aff'] : ['#fff2a0', '#ff8a1e', '#ff2e0a'], m = this.muzzle(h), n = Q > 0.6 ? 4 : 2, R = s.range; for (let i = 0; i < n; i++) { const a = h.vy + rnd(-1, 1) * s.arc * 0.75, life = rnd(0.3, 0.46), v = (R * rnd(0.75, 1.05)) / life, q = i / n * d; fx.p(1, m[0] + Math.sin(a) * v * q, m[1] - 0.1, m[2] + Math.cos(a) * v * q, Math.sin(a) * v, rnd(-1.4, -0.2), Math.cos(a) * v, life, 0.16, rnd(0.55, 0.85), i % 2 ? L[0] : L[1], L[2], i % 3 ? SH.glow : SH.flame, { rot: rnd(TAU), spin: rnd(-3, 3), a: 0.85 }); }
      if (Math.random() < 0.3 * Q) fx.p(0, m[0] + Math.sin(h.vy) * R * 0.8, 0.5, m[2] + Math.cos(h.vy) * R * 0.8, rnd(-0.3, 0.3), 0.9, rnd(-0.3, 0.3), 0.8, 0.2, 0.55, '#5a4a62', '#5a4a62', SH.smoke, { a: 0.4 }); if ((h.fl = (h.fl || 0) + d) > 0.55) { h.fl = 0; this.sfx('flame', { x: h.x, vol: 0.5 }); }
    } else if (s.kind === 'beam' && h.beams.length) {
      const m = this.muzzle(h); for (const b of h.beams) { if (b.m.dead) continue; const M = this.mobPos(b.m), k = b.r, c = h.br === 2 ? ['#ff5ac8', '#5ac8ff', '#ffe05a'][h.beams.indexOf(b) % 3] : k > 0.7 ? '#ff4a2e' : '#ff2e4a', w = 0.16 + k * (h.lvl === 4 && h.br === 1 ? 0.42 : 0.2); let e = [M[0], M[1] + 0.3, M[2]]; if (s.line) { const R = s.range; e = [h.x + Math.sin(h.aim) * R, 0.35, h.z + Math.cos(h.aim) * R]; } fx.beam(BM.laser, m, e, w * (0.9 + 0.1 * Math.sin(this.vt * 60)), c); fx.beam(BM.soft, m, e, w * 2.6, c, { a0: 0.35, a1: 0.35 }); if (Math.random() < 0.5 * Q) fx.sparks(M[0], M[1] + 0.3, M[2], 2, '#ffe0a0', c, 2.4); fx.glowBall(m[0], m[1], m[2], 0.3 + k * 0.25, c, 0.05); } if ((h.fl = (h.fl || 0) + d) > 0.42) { h.fl = 0; this.sfx('laser', { x: h.x, vol: 0.28, rate: 0.85 + h.beams[0].r * 0.5 }); }
    } else if (s.kind === 'blizzard') { fx.decal(DC.snowring, h.x, h.z, s.range, '#e6f6ff', { a: 0.75 + 0.25 * h.von }); fx.decal(DC.frost, h.x, h.z, s.range * 0.9, '#a8e4ff', { a: 0.35 + 0.3 * h.von, seed: h.seed }); if (Math.random() < 0.7 * Q) { const a = rnd(TAU), r = Math.sqrt(Math.random()) * s.range; fx.p(0, h.x + Math.sin(a) * r, rnd(1.2, 2), h.z + Math.cos(a) * r, Math.cos(a) * 1.6, -1.4, -Math.sin(a) * 1.6, 1.1, 0.16, 0.12, '#ffffff', '#ffffff', SH.snow, { spin: rnd(-4, 4), a: 0.9 }); } }
    else if (s.kind === 'aura') { fx.decal(DC.sound, h.x, h.z, s.range, h.d.col, { a: 0.55 }); if (Math.random() < 0.05 * Q) fx.p(0, h.x + rnd(-0.4, 0.4), y + 1, h.z, rnd(-0.4, 0.4), 0.9, 0, 1.3, 0.26, 0.2, ['#ff5ae0', '#5ad8ff', '#ffe14a'][(Math.random() * 3) | 0], null, SH.note, { rot: rnd(-0.4, 0.4) }); }
    else if (s.kind === 'time') fx.decal(DC.clock, h.x, h.z, s.range, h.d.col, { a: 0.4 + 0.35 * h.von, seed: h.br === 1 ? -1.4 : 1 });
    if (h.s.aRate > 0 && Math.random() < 0.02 * Q) fx.p(0, h.x + rnd(-0.3, 0.3), y + 1.1, h.z, 0, 0.7, 0, 0.9, 0.17, 0.14, '#ff8ae0', null, SH.note);
  }

  mobPos(m) { const a = this.alpha; return [lerp(m.px ?? m.x, m.x, a), (m.vyy ?? 0) + (m.fly ? m.fly * 0.62 : 0), lerp(m.pz ?? m.z, m.z, a)]; }
  drawMob(m) {
    if (m.dead) return; const fx = this.fx, d = this.dt, M = this.mobPos(m), poly = m.poly > 0, name = poly ? 'chicken' : m.type, t = this.vt, Q = fx.density;
    m.vyy = this.yAt(m.path, m.dist); m.age = (m.age || 0) + d; const goal = Math.atan2(m.dx, m.dz); m.yaw = m.yaw === undefined ? goal : angLerp(m.yaw, goal, 1 - Math.exp(-11 * d)); m.lag = Math.max(m.hp, damp(m.lag ?? m.hp, m.hp, 5, d));
    let y = M[1], yaw = m.yaw, sc = MS * (poly ? Math.pow(m.size, 0.6) * 1.05 : m.size), sx = 1, sy = 1, rx = 0, rz = 0; if (m.age < 0.3 && !m.d.fly) { const k = ease.outBack(clamp(m.age / 0.3)); sc *= Math.max(0.05, k); } if (m.pop > 0 && m.mini) y += Math.sin((m.pop / 0.4) * PI) * 0.5;
    if (m.dance > 0) { yaw += Math.sin(t * 9 + m.seed * 6) * 0.9; y += Math.abs(Math.sin(t * 9 + m.seed * 6)) * 0.2; rz = Math.sin(t * 9) * 0.22; if (Math.random() < 0.04 * Q) fx.p(0, M[0], y + 0.8, M[2], rnd(-0.4, 0.4), 0.8, 0, 1, 0.24, 0.18, '#ff5ae0', null, SH.note); }
    if (m.slip > 0) { const k = clamp(m.slip / 0.9); rx = -1.35 * Math.sin(Math.min(1, (1 - k) * 4) * PI * 0.5) * (k < 0.2 ? k * 5 : 1); y += 0.05; }
    if (m.down > 0) { sy = 0.35 + 0.65 * (1 - clamp(m.down / 1.1)); y -= 0.02; }
    if (m.hitT < 0.1 && t - (m._ft ?? -9) > (m.boss ? 0.5 : 0.28)) m._ft = t; const hit = clamp(1 - (t - (m._ft ?? -9)) / 0.1); if (hit && !m.boss) { sx = 1 + hit * 0.1; sy = 1 - hit * 0.1; }
    if (m.lift > 0) { const k = 1 - m.lift / 1.3, e2 = ease.inOut(k); y += e2 * 2.1; yaw += k * 9; sc *= 1 - smooth(0.75, 1, k); const u = 2.75; this.put('ufo', M[0], u, M[2], 0, 1.05, {}); fx.beam(BM.tractor, [M[0], u - 0.1, M[2]], [M[0], 0, M[2]], 0.3, '#8affc8', { w1: 1.15, a0: 0.8, a1: 0.45 }); }
    const fr = m.freeze > 0 ? 1 : m.chill > 0 ? 0.42 : 0, still = m.freeze > 0;
    this.put(name, M[0], y, M[2], yaw, sc, { ph: m.ph, seed: m.seed * 6, act: m.act, hp: clamp(m.hp / m.max) }, (P, b, F) => {
      if (sx !== 1 || sy !== 1) P.scl(0, sx, sy, sx); if (rx || rz) P.rot(0, rx, 0, rz); F.flash = hit * (m.boss ? 0.28 : 0.8); F.frost = fr; if (m.burnT > 0) F.burn = 0.75; if (m.poisonT > 0) F.poison = 0.8; if (m.hidden) F.alpha = 0.22; if (m.poly > 0 && m.poly < 0.8 && Math.sin(t * 40) > 0) F.flash = 0.6; if (m.inv > 0 && m.boss) F.glow = 0.4;
    }, still ? m.seed * 9 : t);
    // small signs of what is happening to it
    const top = this.eng.model(name).top * sc; if (still) this.put('spikes', M[0], y - 0.05, M[2], m.seed * 6, 1.1 * Math.max(0.8, m.size), {}); else if (m.stun > 0 && m.slip <= 0) this.put('stars', M[0], y + top + 0.08, M[2], 0, 0.9 + m.size * 0.2, {});
    if (m.shield > 0) this.put('shieldb', M[0], y + top * 0.45, M[2], t * 1.5, 1.05 * m.size, {}, (P, b, F) => { F.alpha = 0.32 + 0.25 * (m.shield / (m.smax || 1)); });
    if (m.burnT > 0 && Math.random() < 0.22 * Q) fx.p(1, M[0] + rnd(-0.15, 0.15), y + rnd(0.1, 0.5) * m.size, M[2] + rnd(-0.1, 0.15), 0, rnd(0.8, 1.4), 0, 0.42, 0.24, 0.08, '#ffc04a', '#ff3a0a', SH.flame); if (m.poisonT > 0 && Math.random() < 0.1 * Q) fx.p(0, M[0] + rnd(-0.15, 0.15), y + 0.4, M[2], 0, 0.7, 0, 0.7, 0.1, 0.17, '#8ae83a', null, SH.bubble);
    if (this.game.rage > 0 && Math.random() < 0.1 * this.game.rage * Q) fx.p(1, M[0], y + 0.5 * m.size, M[2], rnd(-0.3, 0.3), 1.1, rnd(-0.3, 0.3), 0.45, 0.2, 0.05, '#ff7a4a', '#ff2a1e', SH.glow, { a: 0.7 }); if (m.haste > 0 && Math.random() < 0.15 * Q) fx.p(1, M[0] - m.dx * 0.2, y + 0.25, M[2] - m.dz * 0.2, -m.dx * 1.5, 0, -m.dz * 1.5, 0.25, 0.09, 0.02, '#ffb04a', '#ff5a1e', SH.streak, { st: 0.6 }); if (m.giga && Math.random() < 0.12 * Q) fx.p(1, M[0] + rnd(-0.4, 0.4), y + 0.1, M[2] + rnd(-0.3, 0.3), 0, 1.1, 0, 0.7, 0.16, 0.03, '#ff4a5a', '#ffb04a', SH.spark);
    if (m.d.loot && Math.random() < 0.16 * Q) fx.p(1, M[0] + rnd(-0.3, 0.3), y + rnd(0.1, 0.7), M[2], 0, 0.5, 0, 0.5, 0.2, 0.05, '#ffe05a', '#ffffff', SH.spark, { spin: 4 });
    if (m.fly > 0.3) fx.decal(DC.blob, M[0], M[2], 0.26 * m.size, '#1a1030', { a: 0.4, y: m.vyy + 0.02 });
    if (!m.boss && (m.hp < m.max - 0.5 || m.giga)) fx.bar(M[0], y + top + 0.14, M[2], (m.giga ? 0.95 : 0.5) * Math.min(1.25, 0.75 + m.size * 0.25), clamp(m.hp / m.max), clamp(m.lag / m.max), m.shield > 0 ? m.shield / m.smax : 0, m.giga ? 2 : 0);
    if (m._dn > 0 && t - (m._dt || 0) > 0.17) this.flushDmg(m);
  }
  flushDmg(m) { const v = m._dn, M = this.mobPos(m), ty = m._ty; m._dn = 0; m._dt = this.vt; if (!this.opt.numbers || v < 0.5) return; const k = clamp(v / m.max * 1.6); this.fx.number(M[0] + rnd(-0.12, 0.12), M[1] + 0.75 * m.size, M[2], Math.max(1, v), TYPE_COL[ty] || '#fff', 0.36 + k * 0.2, { rise: 0.6 }); }

  // ---- the departed ------------------------------------------------------------
  bury(m, how, h) {
    if (this.corpses.length > 46) return; const M = this.mobPos(m), poly = m.poly > 0, c = { n: poly ? 'chicken' : m.type, x: M[0], y: M[1], z: M[2], yaw: m.yaw || 0, s: MS * (poly ? Math.pow(m.size, 0.6) : m.size), t: 0, how, seed: m.seed * 6, ph: m.ph, boss: m.boss, size: m.size, fr: m.freeze > 0 || m.chill > 0 };
    let dx = h && !h.gone ? m.x - h.x : rnd(-1, 1), dz = h && !h.gone ? m.z - h.z : rnd(-1, 1); const l = hyp(dx, dz) || 1, v = rnd(1.6, 3.4); c.vx = (dx / l) * v + rnd(-0.6, 0.6); c.vz = (dz / l) * v + rnd(-0.6, 0.6); c.vy = rnd(4.4, 6.6); c.w = rnd(6, 14) * (Math.random() < 0.5 ? -1 : 1); c.h = h; c.life = { toss: 1.5, ash: 0.65, zap: 0.5, melt: 0.7, gulp: 0.2, devour: 0.45, pop: 0.12, ghost: 1.0, magic: 0.45, boss: 2.3, flat: 0.8, rocket: 1.0 }[how] || 0.6; this.corpses.push(c); return c;
  }
  drawCorpses() {
    const L = this.corpses, fx = this.fx, d = this.dt, t = this.vt; let w = 0;
    for (const c of L) {
      c.t += d; const k = c.t / c.life; if (k >= 1) { if (c.how === 'boss') this.bossGone(c); if (c.how === 'flat' || c.how === 'zap') fx.poof(c.x, c.y + 0.15, c.z, '#e8e2f5', 0.7 * c.size, 4); if (c.how === 'rocket') { fx.p(1, c.x, c.y, c.z, 0, 0, 0, 0.5, 0.9, 0.1, '#ffffff', '#fff2a0', SH.spark, { spin: 5 }); this.sfx('twinkle', { vol: 0.35 }); } continue; } L[w++] = c;
      let sx = 1, sy = 1, rx = 0, s = c.s, F0 = null; const y0 = c.y;
      if (c.how === 'toss') { c.vy -= 13 * d; c.x += c.vx * d; c.z += c.vz * d; c.y += c.vy * d; rx = c.t * c.w; if (c.y < 0 && c.vy < 0 && !c.b && this.ter?.sdf(c.x, c.z) < -0.05) { c.b = 1; c.y = 0; c.vy *= -0.42; c.vx *= 0.5; c.vz *= 0.5; fx.poof(c.x, 0.1, c.z, '#e8e2f5', 0.55 * c.size, 4); } else if (c.b && c.y <= 0) { c.y = 0; if (c.t < c.life - 0.2) c.t = c.life - 0.2; } s *= 1 - smooth(0.82, 1, k); }
      else if (c.how === 'rocket') { c.vy = 9 + c.t * 22; c.y += c.vy * d; rx = c.t * 5; s *= 1 - k * 0.45; if (Math.random() < 0.8) fx.p(0, c.x, c.y, c.z, 0, -1, 0, 0.5, 0.2, 0.36, '#ffffff', '#c8c0e0', SH.puff, { rot: rnd(TAU) }); }
      else if (c.how === 'ash') { F0 = (F) => { F.gray = Math.min(1, k * 3); F.burn = 1 - k; F.r = F.g = F.b = lerp(1, 0.25, Math.min(1, k * 2.5)); F.ta = 2; }; sy = 1 - smooth(0.4, 1, k) * 0.92; sx = 1 + smooth(0.5, 1, k) * 0.2; if (Math.random() < 0.35) fx.smoke(c.x, c.y + 0.25, c.z, 0.5 * c.size); }
      else if (c.how === 'zap') { const f = Math.sin(c.t * 70) > 0; F0 = (F) => { if (f) F.flash = 1; else { F.r = F.g = F.b = 0.08; F.ta = 2; } }; c.x += rnd(-0.03, 0.03); s *= 1 + 0.08 * Math.sin(c.t * 60); if (Math.random() < 0.3) fx.sparks(c.x, c.y + 0.3, c.z, 2, '#fff7a0', '#ffd23a', 2.4); }
      else if (c.how === 'melt') { sy = Math.max(0.06, 1 - ease.outCubic(k) * 0.95); sx = 1 + ease.outCubic(k) * 0.55; F0 = (F) => { F.poison = 1; }; s *= 1 - smooth(0.85, 1, k); }
      else if (c.how === 'flat') { sy = Math.max(0.07, 1 - smooth(0, 0.12, k)); sx = 1 + 0.5 * smooth(0, 0.12, k) + 0.08 * Math.sin(c.t * 30) * (1 - k); s *= 1 - smooth(0.85, 1, k); }
      else if (c.how === 'gulp' && c.h) { const m = this.muzzle(c.h), e = ease.inCubic(k); c.dx = lerp(c.x, m[0], e); c.dy = lerp(c.y, m[1], e) + Math.sin(k * PI) * 0.4; c.dz = lerp(c.z, m[2], e); s *= 1 - k * 0.7; rx = k * 5; }
      else if (c.how === 'devour') { const e = ease.inCubic(k), a = k * 9, z = c.zt || c; c.dx = lerp(c.x, z.x, e) + Math.sin(a) * 0.3 * (1 - k); c.dy = c.y + 0.4 * k; c.dz = lerp(c.z, z.z, e) + Math.cos(a) * 0.3 * (1 - k); s *= 1 - e; rx = a; }
      else if (c.how === 'ghost') { c.y += d * 1.6; F0 = (F) => { F.alpha = 1 - k; F.glow = 0.5; }; c.x += Math.sin(c.t * 8) * d * 0.8; }
      else if (c.how === 'magic') { c.yaw += d * 18; s *= 1 - ease.inCubic(k); c.y += d * 0.8; F0 = (F) => { F.flash = k; }; if (Math.random() < 0.6) fx.p(1, c.x + rnd(-0.2, 0.2), c.y + rnd(0, 0.5), c.z, 0, 0.8, 0, 0.5, 0.18, 0.03, '#ffb0f4', '#c08aff', SH.spark, { spin: 4 }); }
      else if (c.how === 'pop') { s *= 1 + k * 0.5; F0 = (F) => { F.flash = 1; }; }
      else if (c.how === 'boss') { F0 = (F) => { F.flash = Math.max(0, Math.sin(c.t * 34)) * 0.8; F.burn = 0.6; }; c.x += rnd(-0.04, 0.04); c.z += rnd(-0.03, 0.03); s *= 1 + 0.12 * k * Math.abs(Math.sin(c.t * 20)); c.n0 = (c.n0 || 0) + d; if (c.n0 > 0.19) { c.n0 = 0; fx.explosion(c.x + rnd(-0.6, 0.6), rnd(0.2, 1.4), c.z + rnd(-0.4, 0.5), rnd(0.5, 0.9), { clean: 1 }); this.sfx('boom', { vol: 0.5, rate: rnd(0.9, 1.4) }); this.shake(0.4); } }
      const X = c.dx ?? c.x, Y = c.dy ?? c.y, Z = c.dz ?? c.z; this.put(c.n, X, Math.max(Y, -4), Z, c.yaw, Math.max(0.01, s), { ph: c.ph, seed: c.seed, act: 0, hp: 0.1 }, (P, b, F) => { if (sx !== 1 || sy !== 1) P.scl(0, sx, sy, sx); if (rx) { const h = this.eng.model(c.n).top * 0.5; P.mov(0, 0, h, 0).rot(0, rx, 0, 0); P.mov(0, 0, -h * Math.cos(rx), -h * Math.sin(rx)); } F0?.(F); if (c.fr && c.how === 'toss') F.frost = 0.5; });
    } L.length = w;
  }
  bossGone(c) { const fx = this.fx; fx.explosion(c.x, 0.4, c.z, 2.1); fx.confetti(c.x, 1, c.z, 90, 6); fx.coins(c.x, 0.6, c.z, 22); for (let i = 0; i < 3; i++) fx.shockRing(c.x, c.z, 2 + i * 1.5, ['#ffffff', '#ffe05a', '#ff8ae0'][i], 0.6 + i * 0.25); this.eng.shock(c.x, 0.5, c.z, 1.6); this.eng.flash = 0.9; this.eng.flashCol = [1, 0.98, 0.9]; this.shake(1); this.sfx('boomBig'); this.sfx('bossdown'); }

  // ---- projectiles --------------------------------------------------------------
  drawShots() {
    const g = this.game, fx = this.fx, a = this.alpha, t = this.vt, Q = fx.density;
    for (const s of g.shots) {
      if (s.px === undefined) continue; let x = lerp(s.px, s.x, a), y = lerp(s.py, s.y, a), z = lerp(s.pz, s.z, a); if (s.h && !s.mini && s.kind !== 'return') { if (!s.off) { const m = this.muzzle(s.h, s.arm || 0); s.off = [m[0] - s.sx, m[1] - s.sy, m[2] - s.sz]; } const k = Math.max(0, 1 - s.t / 0.16); x += s.off[0] * k; y += s.off[1] * k; z += s.off[2] * k; }
      const v = Math.hypot(s.vx, s.vy || 0, s.vz) || 1, dx = s.vx / v, dy = (s.vy || 0) / v, dz = s.vz / v; let yaw = Math.atan2(dx, dz), rx = -Math.asin(clamp(dy, -1, 1)), ry = 0, rz = 0, sc = 1; const n = s.m, back = (l) => [x - dx * l, y - dy * l, z - dz * l], tr = (w, l, c, q = {}) => fx.beam(BM.trail, back(l), [x, y, z], w * 0.3, c, { w1: w, a0: 0, a1: 0.8, ...q });
      switch (n) {
        case 'arrow': tr(0.12, 0.7, '#fff2d0'); sc = 1.05; break; case 'arrowG': tr(0.3, 1.8, '#ffd23a'); tr(0.12, 2.2, '#ffffff'); if (Math.random() < 0.6 * Q) fx.p(1, x, y, z, 0, 0, 0, 0.4, 0.2, 0.02, '#fff2a0', '#ffb01e', SH.spark, { spin: 5 }); sc = 1.25; break;
        case 'cannonball': if (Math.random() < 0.55 * Q) fx.p(0, x, y, z, 0, 0.2, 0, 0.45, 0.16, 0.3, '#ffffff', '#a8a0c0', SH.puff, { rot: rnd(TAU), a: 0.75 }); rx = t * 9; sc = 1.15; break;
        case 'nuke': fx.p(1, x - dx * 0.3, y - dy * 0.3, z - dz * 0.3, -dx, -dy, -dz, 0.3, 0.42, 0.1, '#fff2a0', '#ff5a1e', SH.glow); if (Math.random() < 0.8) fx.p(0, x - dx * 0.4, y - dy * 0.4, z - dz * 0.4, 0, 0.1, 0, 0.8, 0.24, 0.5, '#ffffff', '#8a80a8', SH.puff2, { rot: rnd(TAU) }); sc = 1.5; break;
        case 'bomblet': rx = t * 12; break; case 'icebolt': tr(0.26, 0.6, '#8fe4ff'); if (Math.random() < 0.4 * Q) fx.p(0, x, y, z, rnd(-0.3, 0.3), 0.1, rnd(-0.3, 0.3), 0.5, 0.13, 0.04, '#e6faff', null, SH.snow, { spin: 3 }); sc = 1.2; break;
        case 'falafelR': tr(0.2, 0.5, '#ff7a1e'); break; case 'falafelb': rx = t * 14; break; case 'tahini': tr(0.12, 0.35, '#fff2d0', { matte: 1 }); break;
        case 'slipper': tr(0.2, 0.6, '#ff8ab8'); yaw += t * 14; sc = 1.35; break; case 'slipperG': tr(0.4, 1.2, '#ffd23a'); yaw += t * 14; sc = 1.7; if (Math.random() < 0.6 * Q) fx.p(1, x, y, z, 0, -0.3, 0, 0.5, 0.22, 0.03, '#fff2a0', '#ffb01e', SH.spark, { spin: 5 }); break;
        case 'shuriken': ry = t * 26; rx = 0; tr(0.16, 0.5, '#dfe8ff'); sc = 1.15; break; case 'shurikenG': ry = t * 17; rx = 0; sc = 1.15; if (Math.random() < 0.7 * Q) { const q = rnd(TAU); fx.p(1, x + Math.sin(q) * 0.4, y, z + Math.cos(q) * 0.4, Math.cos(q) * 2, 0, -Math.sin(q) * 2, 0.3, 0.13, 0.03, '#d8b0ff', '#8a4aff', SH.streak, { st: 0.4 }); } break;
        case 'potion': rx = t * 10; if (Math.random() < 0.4 * Q) fx.p(0, x, y, z, 0, 0.3, 0, 0.5, 0.08, 0.14, '#9aff4a', null, SH.bubble); break; case 'potionG': rx = t * 10; if (Math.random() < 0.5 * Q) fx.p(1, x, y, z, 0, 0, 0, 0.5, 0.16, 0.03, '#ffe05a', '#ffae1e', SH.spark); break;
        case 'sushi': rx = t * 8; break; case 'wasabi': rx = t * 8; tr(0.16, 0.4, '#8fff3a'); break; case 'knife': rz = t * 20; tr(0.1, 0.5, '#ffffff'); break;
        case 'curse': tr(0.24, 0.55, '#5affa0'); sc = 1.15; break; case 'snowball': rx = t * 8; if (Math.random() < 0.4) fx.p(0, x, y, z, 0, 0, 0, 0.4, 0.1, 0.04, '#ffffff', null, SH.snow); break; case 'toast': rx = t * 11; fx.p(1, x, y, z, 0, 0.3, 0, 0.3, 0.3, 0.05, '#ffb04a', '#ff3a0a', SH.flame); sc = 1.2; break; case 'well': sc = 0.55; break;
      }
      if (s.kind === 'return') { yaw = t * 14; rx = 0; tr(0.2, 0.6, '#ff8ab8'); }
      this.put(n, x, y, z, yaw, sc, { seed: s.seed }, (P) => P.rot(0, rx, ry, rz));
    }
  }
  drawUnits() {
    const g = this.game, fx = this.fx, a = this.alpha, t = this.vt;
    for (const u of g.units) {
      if (u.px === undefined) continue; const x = lerp(u.px, u.x, a), y = lerp(u.py, u.y, a), z = lerp(u.pz, u.z, a); u.vyw = u.vyw === undefined ? u.yaw || 0 : angLerp(u.vyw, u.yaw || 0, 0.25);
      if (u.kind === 'bee') { this.put(u.hornet ? 'hornet' : 'bee', x, y + 0.1, z, u.vyw, u.hornet ? 1.35 : 1.15, { seed: u.seed }); if (u.hornet && Math.random() < 0.15 * fx.density) fx.p(1, x, y, z, 0, 0, 0, 0.3, 0.12, 0.02, '#d8ff5a', '#7aff1e', SH.glow); }
      else if (u.kind === 'ghost') { if (u.wait > 0) continue; const s = (u.big ? 1.5 : 0.95) * Math.min(1, u.t * 3); this.put('gbunny', x, 0, z, u.vyw, s, { seed: u.seed }, (P, b, F) => { F.alpha = 0.72; }); if (Math.random() < 0.3 * fx.density) fx.p(1, x, 0.2, z, 0, 0.4, 0, 0.5, 0.18, 0.03, '#8affc0', '#3ae08a', SH.glow, { a: 0.6 }); }
      else if (u.kind === 'duck') { const s = 0.82 * Math.sqrt(u.k) * 1.05; if (y > 0.05) fx.decal(DC.magic, x, z, 1.1, '#ffd92e', { a: 0.8 }); this.put('duck', x, y, z, y > 0.05 ? this.rig.home.yaw : u.vyw, s, { squash: u.squash }); fx.decal(DC.blob, x, z, 0.8, '#1a1030', { a: 0.45 * clamp(1 - y / 7) }); if (y <= 0 && u.t > 0.35 && Math.random() < 0.5) fx.p(0, x + rnd(-0.4, 0.4), 0.1, z + rnd(-0.4, 0.4), rnd(-0.5, 0.5), 0.7, rnd(-0.5, 0.5), 0.7, 0.14, 0.24, '#c8f0ff', null, SH.bubble); }
    }
  }
  drawZones() {
    const fx = this.fx, t = this.vt, Q = fx.density; if (!this.dt) { /* paused: still draw */ }
    for (const z of this.game.zones) {
      const k = clamp((z.T - z.t) * 6) * clamp(z.t * 2.5); const o = { a: k, seed: z.seed, rot: z.seed * 6 };
      if (z.type === 'poison' || z.type === 'acid') { fx.decal(DC.goo, z.x, z.z, z.r * 1.2, z.type === 'acid' ? '#c8f02e' : '#6fdc3a', o); if (Math.random() < 0.1 * Q) { const a = rnd(TAU), r = rnd(z.r * 0.8); fx.p(0, z.x + Math.sin(a) * r, 0.05, z.z + Math.cos(a) * r, 0, 0.6, 0, 0.8, 0.07, 0.16, '#a6f04a', null, SH.bubble); } }
      else if (z.type === 'alch') { fx.decal(DC.goo, z.x, z.z, z.r * 1.2, '#ffc42e', o); if (Math.random() < 0.14 * Q) { const a = rnd(TAU), r = rnd(z.r * 0.8); fx.p(1, z.x + Math.sin(a) * r, 0.05, z.z + Math.cos(a) * r, 0, 0.8, 0, 0.7, 0.18, 0.03, '#ffe05a', null, SH.spark, { spin: 3 }); } }
      else if (z.type === 'tahini') fx.decal(DC.goo, z.x, z.z, z.r * 1.15, '#ffeec4', o); else if (z.type === 'fire') { fx.decal(DC.fire, z.x, z.z, z.r * 1.3, '#ff6a1e', { ...o, glow: 1 }); if (Math.random() < 0.3 * Q) { const a = rnd(TAU), r = rnd(z.r * 0.8); fx.p(1, z.x + Math.sin(a) * r, 0.05, z.z + Math.cos(a) * r, 0, 1.1, 0, 0.5, 0.3, 0.06, '#ffc04a', '#ff3a0a', SH.flame); } }
      else if (z.type === 'well') { const big = z.devour; fx.decal(DC.well, z.x, z.z, z.r * 1.15, big ? '#ff9a4a' : '#b06aff', { a: k, glow: 1 }); fx.decal(DC.blob, z.x, z.z, z.r * 1.0, '#0a0418', { a: k * 0.8 }); this.put(big ? 'bhole' : 'well', z.x, 0.5, z.z, 0, k * (big ? 1.05 : 0.95), {}); if (Math.random() < 0.6 * Q) { const a = rnd(TAU), r = z.r * 1.3; fx.p(1, z.x + Math.sin(a) * r, rnd(0, 0.8), z.z + Math.cos(a) * r, -Math.sin(a) * r * 1.7 + Math.cos(a), 0.2, -Math.cos(a) * r * 1.7 - Math.sin(a), 0.5, 0.12, 0.02, big ? '#ffd08a' : '#c9a0ff', null, SH.streak, { st: 0.4 }); } }
    }
  }

  // ---- placing and aiming --------------------------------------------------------
  drawPlacing() {
    const g = this.game, fx = this.fx, G = this.ghost;
    if (G) {
      const d = HEROES[G.type], pul = 0.55 + 0.2 * Math.sin(this.vt * 5 + 1); for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (g.canPlace(c, r) && !(c === G.c && r === G.r)) fx.decal(DC.tile, tx(c), tz(r), 0.46, '#7dff8a', { a: pul * 0.62 });
      if (G.c !== undefined) { const x = tx(G.c), z = tz(G.r), ok = G.ok, col = ok ? '#6aff7a' : '#ff5a4a', R = (d.t[0].range || 0) * g.mods.range; fx.decal(DC.tile, x, z, 0.55, col, { a: 1 }); if (R && !d.global) { fx.decal(DC.ring, x, z, R, ok ? '#ffffff' : col, { y: 0.03, a: 0.95 }); } const y = this.ter.height(x, z); this.put('ped1', x, y, z, 0, PS, {}, (P, b, F) => { if (!ok) { F.r = 1; F.g = 0.3; F.b = 0.3; F.ta = 0.8; } }); this.put(G.type, x, y + 0.14 + 0.06 * Math.abs(Math.sin(this.vt * 5)), z, this.rig.home.yaw + 0.25, HS, { lvl: 1, br: 0, atk: 9, seed: 0, on: 0, next: 9, spin: 0 }, (P, b, F) => { F.glow = 0.35; if (!ok) { F.gray = 1; F.r = 1; F.g = 0.45; F.b = 0.45; F.ta = 2; } });
        if (ok) for (const S of this.synNear(G.type, G.c, G.r)) fx.beam(BM.dash, [x, 0.4, z], [S.x, 0.4, S.z], 0.2, '#ff8ad0', { a0: 0.9, a1: 0.9 }); }
    }
    const A = this.aim; if (A) { const c = A.col; fx.decal(DC.aim, A.x, A.z, A.r, c, { a: 1 }); fx.decal(DC.magic, A.x, A.z, A.r * 0.86, c, { a: 0.5 }); }
  }
  synNear(type, c, r) { return this.game.heroes.filter((h) => { const S = this.hooks.synergies?.find((q) => (q.a === type && q.b === h.type) || (q.b === type && q.a === h.type)); return S && !h.syn && Math.max(Math.abs(h.c - c), Math.abs(h.r - r)) <= 1; }); }
  // nearest hero to a screen point, or null
  pickHero(px, py, max = 34) { let b = null, bd = max; const q = this._q; for (const h of this.game.heroes) { this.rig.screen(h.x, (h.py0 ?? 0.2) + 0.55, h.z, q); const d = Math.hypot(q[0] - px, (q[1] - py) * 0.8); if (d < bd) { bd = d; b = h; } } return b; }
  pickTile(px, py) { const o = this.rig.ground(px, py, [0, 0], 0), c = toCol(o[0]), r = toRow(o[1]); return c >= 0 && r >= 0 && c < COLS && r < ROWS ? [c, r, o[0], o[1]] : [-1, -1, o[0], o[1]]; }

  // weather and little lives around the island
  ambient(d) {
    if (!d) return; this.ambT -= d * this.fx.density; if (this.ambT > 0) return; const fx = this.fx, x = rnd(-5, 5), z = rnd(-7, 7);
    switch (this.themeId) {
      case 0: this.ambT = 0.55; fx.p(0, x, rnd(0.8, 2.4), z, rnd(0.2, 0.6), -0.25, rnd(-0.2, 0.3), 3.4, 0.13, 0.12, ['#ffb0d0', '#ffffff', '#fff2a0'][(Math.random() * 3) | 0], null, SH.petal, { spin: rnd(-2, 2), in: 0.15 }); break;
      case 1: this.ambT = 0.3; fx.p(1, x, rnd(0.2, 2), z, 0, 0.12, 0, 2, 0.16, 0.05, ['#ff9ad8', '#a0f0ff', '#fff2a0'][(Math.random() * 3) | 0], '#ffffff', SH.spark, { spin: 1.4, in: 0.3, a: 0.8 }); break;
      case 2: this.ambT = 0.07; fx.p(0, x - 1, 3.6, z, rnd(0.3, 0.8), -0.95, rnd(-0.1, 0.3), 3.6, rnd(0.07, 0.13), 0.08, '#ffffff', null, SH.ball, { in: 0.15, a: 0.85 }); break;
      case 3: this.ambT = 0.32; fx.p(1, x, rnd(0.1, 0.7), z, rnd(-0.2, 0.2), 0.3, rnd(-0.2, 0.2), 2.8, 0.16, 0.05, '#9affb0', '#5ae0ff', SH.glow, { in: 0.35, a: 0.8 }); break;
      case 4: this.ambT = 0.1; fx.p(1, rnd(-6, 6), -1, rnd(-8, 8), rnd(-0.3, 0.5), rnd(0.9, 1.7), rnd(-0.2, 0.2), 3, 0.09, 0.02, '#ffc04a', '#ff3a0a', SH.glow, { in: 0.1 }); break;
      default: this.ambT = 0.12; fx.p(1, rnd(-6, 6), 4, rnd(-8, 8), 0, -1.6, 0, 3, 0.09, 0.07, ['#39e6ff', '#ff3ea5', '#ffe14a'][(Math.random() * 3) | 0], null, SH.pixel, { in: 0.1, a: 0.8 });
    }
  }
}
