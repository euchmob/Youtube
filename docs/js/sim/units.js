// Everything a fight throws around: arrows, clouds of gas, and helpers that walk, fly or stand in the way.
import { oops } from '../core/util.js';
import { D, strike, effects, blast, digUp, tug, ignite, reach, raise } from './heroes.js';

const BUF = [0, 0, 0, 0, 0];
// how fast one mob chews through a wall. A wall of 10 holds one small mob for ten seconds
const chew = (m) => (m.boss ? 9 : m.giga ? 5 : m.def.t.includes('big') ? 2.4 : m.elite ? 1.8 : 1);

// ---- arrows ------------------------------------------------------------------------------------------
export function fire(g, h, m, mult, i = 0, o = {}) {
  const k = h.kit, s = { h, m, x: h.x, y: h.y0 ?? 0.55, z: h.z, tx: m.x, tz: m.z, spd: o.spd || k.spd, proj: o.proj || k.proj, mult, splash: o.splash ?? (o.sub ? 0 : k.splash), left: o.sub ? 0 : (k.bounceN || 0) + (g.mods.rico && g.R() < g.mods.rico ? 1 : 0), hit: null, sub: o.sub || 0, i, t: 0, arc: o.arc ? 1 : 0, side: o.side || 0, kind: o.kind || null, fx: o.fx || null };
  if (o.x !== undefined) { s.x = o.x; s.z = o.z; } g.shots.push(s); return s;
}
export function actShots(g, dt) {
  const S = g.shots; let w = 0;
  for (let i = 0; i < S.length; i++) {
    const s = S[i]; let live = true; s.t += dt;
    try { if (s.line) {
      const st = s.spd * dt; s.x += s.vx * st; s.z += s.vz * st; s.left -= st;
      g.near(s.x, s.z, s.w, (m) => { if (s.hit.has(m) || !g.can(s.h, m, s.h.kit.air || s.sub, s.h.kit.ground || s.sub)) return; s.hit.add(m); strike(g, s.h, m, s.mult, { sub: s.sub, fx: s.fx, src: { x: s.x - s.vx, z: s.z - s.vz } }); if (s.zap && !m.dead) { let n = s.zap, q = m; const used = new Set([m]); const pts = []; while (n-- > 0) { let b = null, bd = 1.7; g.near(q.x, q.z, 1.7, (o) => { const d = Math.hypot(o.x - q.x, o.z - q.z); if (!used.has(o) && d < bd) { bd = d; b = o; } }); if (!b) break; pts.push([q.x, q.z, b.x, b.z, 0, 0]); used.add(b); strike(g, s.h, b, s.mult * 0.5, { sub: 1, area: 1, kind: 'shock' }); q = b; } if (pts.length) g.emit('chain', { h: s.h, x: m.x, z: m.z, m, pts, style: 'bolt', from: 1 }); } });
      if (s.left <= 0) { if (s.back > 0) { s.back = 0; s.ret = 1; s.hit.clear(); } else if (!s.ret) live = false; }
      if (s.ret) { const dx = s.h.x - s.x, dz = s.h.z - s.z, l = Math.hypot(dx, dz); if (l < 0.25) live = false; else { s.vx = dx / l; s.vz = dz / l; s.left = 1; } } if (s.t > 6) live = false;
    } else {
      const m = s.m; if (!m.dead && !m.off) { s.tx = m.x; s.tz = m.z; } const ty = m.dead ? 0.2 : 0.25 + (m.fly > 0.3 && m.gnd <= 0 ? m.fly : 0) + m.r, dx = s.tx - s.x, dz = s.tz - s.z, l = Math.hypot(dx, dz), st = s.spd * dt; s.y += (ty - s.y) * Math.min(1, st / (l + 0.01));
      if (l <= st + 0.06) { s.x = s.tx; s.z = s.tz; live = false; land(g, s, m); if (s.left > 0) { let b = null, bd = 9; g.near(s.x, s.z, 2.6, (q) => { const d = Math.hypot(q.x - s.x, q.z - s.z); if (q !== m && !(s.hit || []).includes(q) && d < bd && g.can(s.h, q, s.h.kit.air, s.h.kit.ground)) { bd = d; b = q; } }); if (b) { s.hit = (s.hit || []).concat(m); s.m = b; s.left--; s.mult *= 0.8; live = true; g.emit('rico', { x: s.x, z: s.z }); } } }
      else { s.x += (dx / l) * st; s.z += (dz / l) * st; s.dx = dx / l; s.dz = dz / l; if (m.dead && !s.splash) { let b = null, bd = 1.3; g.near(s.x, s.z, 1.3, (q) => { const d = Math.hypot(q.x - s.x, q.z - s.z); if (d < bd && g.can(s.h, q, s.h.kit.air || s.sub, s.h.kit.ground || s.sub)) { bd = d; b = q; } }); if (b) s.m = b; } }
      if (s.t > 5) live = false;
    } } catch (e) { live = false; oops('shot ' + s.proj, e); }
    if (live) S[w++] = s;
  }
  S.length = w;
}
function land(g, s, m) {
  const h = s.h, k = h.kit; if (s.splash) {
    const x = s.x, z = s.z; g.emit('boom', { x, z, r: s.splash, style: s.proj }); g.near(x, z, s.splash * (g.mods.blast || 1), (q) => { const d = Math.hypot(q.x - x, q.z - z); if (g.can(h, q, k.air || s.sub, k.ground || s.sub)) strike(g, h, q, s.mult * (q === m ? 1 : 0.75 - 0.2 * Math.min(1, d / s.splash)), { area: q === m ? 0 : 1, sub: s.sub, kind: s.kind, fx: s.fx }); });
    if (k.kind === 'smash' || s.kind === 'smash') digUp(g, x, z, s.splash);
    if (k.sparks && !s.sub) { const T = []; g.near(x, z, 2.6, (q) => { if (g.can(h, q, 1, 1)) T.push(q); }); for (let i = 0; i < k.sparks.n && T.length; i++) fire(g, h, T[i % T.length], s.mult * k.sparks.x, i, { x, z, proj: 'spark', spd: 6, sub: 1, arc: 1, side: i % 2 ? 1 : -1 }); }
  } else if (!m.dead) { strike(g, h, m, s.mult, { sub: s.sub, kind: s.kind, fx: s.fx }); if (h.id === 'granny' && !s.sub) stopPower(g, h, m); if (k.pick && !s.sub && (m.S.pick = (m.S.pick || 0) + 1) <= 4) g.earn(1, m.x, m.z); }
}
// a slipper to the head: whatever it was about to do, it forgets
export function stopPower(g, h, m) { if ((m.boss || m.def.cd) && m.cd < 2.2) { m.cd = Math.max(m.cd, 0) + 3.2; g.emit('interrupt', { m, h }); } }

// ---- places on the ground -------------------------------------------------------------------------------
export function spawnZone(g, h, o) { const z = { uid: ++g.uid, h, k: 0, born: g.t, r: 0.8, ...o }; if (g.mods.zone !== 1 && ['fire', 'honey', 'rain', 'stripe', 'smoke', 'whirlpool'].includes(z.type) && z.t < 60) z.t *= g.mods.zone; g.zones.push(z); g.emit('zone', { z }); return z; }
export function actZones(g, dt) {
  const Z = g.zones, n = Z.length; let w = 0; const STEP = 0.2;
  for (let i = 0; i < n; i++) {
    const z = Z[i], h = z.h; z.t -= dt; z.k -= dt; const go = z.k <= 0; if (go) z.k += STEP; const air = z.air || 0;
    try { if (z.follow && !z.follow.dead) { z.x += (z.follow.x - z.x) * Math.min(1, dt * 2.4); z.z += (z.follow.z - z.z) * Math.min(1, dt * 2.4); }
    if (z.pull) g.near(z.x, z.z, z.r, (m) => { tug(g, m, z.x, z.z, z.pull * dt); if (!m.boss && m.steady < 1) { m.slow = Math.max(m.slow, 0.62); m.slowT = Math.max(m.slowT, 0.12); } m.pulled = g.t + 1; }, air, 1);
    switch (z.type) {
      case 'gas': if (go) { let hot = null; g.near(z.x, z.z, z.r, (m) => { g.poison(m, z.dps, 1.4, h); if (z.slow) g.slow(m, z.slow, 0.5); if (h) effects(g, h, m, {}, z.dps * STEP); if (z.touch) { m.sick = Math.max(m.sick, 0.5); g.near(m.x, m.z, 0.6, (q) => { if (q !== m && q.poisT <= 0.4) { g.poison(q, z.dps * 0.7, 2.6, h); g.emit('cough', { m: q }); } }, 0, 1); } if (z.gas && (m.burnT > 0 || (m.lastK === 'shock' && g.t - (m.hurtT || 0) < 0.3))) hot = z; }, h && h.kit.air, 1); if (hot) ignite(g, z); } break;
      case 'cauldron': if (go) { z.dps = D(g, h, z.xd); g.near(z.x, z.z, z.r, (m) => g.poison(m, z.dps, 1.6, h), 1, 1); } break;
      case 'rain': case 'fire': case 'stripe': case 'hole': case 'whirlpool':
        if (go) { let kills = h.kills; g.near(z.x, z.z, z.r, (m) => { g.hurt(m, z.dps * STEP, z.kind, h, { area: 1, extra: z.type !== 'rain', dot: z.type === 'fire' || z.type === 'stripe' }); if (m.dead) return; if (z.slow) g.slow(m, z.slow, 0.6); if (z.gnd && m.fly > 0.3) m.gnd = Math.max(m.gnd, z.gnd); if (z.burn) g.burn(m, z.dps * z.burn, 2, h); if (z.wet) g.wet(m, z.wet); if (z.grav) { if (m.fly > 0.3) m.gnd = Math.max(m.gnd, 3); if (!m.S.flat) { m.S.flat = 1; g.after(3, () => { m.S.flat = 0; }); strike(g, h, m, 3, { sub: 1, kind: 'smash', area: 1 }); g.stun(m, 0.5); } } if (z.hold && !m.boss && m.steady < 1) m.root = Math.max(m.root, 0.24); if (z.type === 'hole') z.n = Math.max(z.n, 1); }, air, 1);
          if (z.ext && h.kills > (z.kills ?? kills) && z.t < z.max) z.t += z.ext * (h.kills - (z.kills ?? kills)); z.kills = h.kills;
          if (z.shark) { z.sk = (z.sk || 0) + STEP; if (z.sk > 0.6) { z.sk = 0; let b = null; g.near(z.x, z.z, z.r, (m) => { if (!b || m.hp > b.hp) b = m; }, 0, 1); if (b) { g.emit('sharkbite', { x: b.x, z: b.z, m: b }); if (!b.boss && !b.giga && b.hp < b.max * 0.25) g.kill(b, h, 'swallow', { clean: 1 }); else strike(g, h, b, 3.2, { sub: 1 }); } } } }
        if (z.type === 'hole' && z.t <= 0) { let c = 0; const L = []; g.near(z.x, z.z, z.r, (m) => { c++; L.push(m); }, 1, 1); if (z.nova && c) { g.emit('boom', { x: z.x, z: z.z, r: z.r * 1.15, style: 'nova' }); for (const m of L) strike(g, h, m, z.nova * (1 + Math.min(12, c) * 0.35), { sub: 1, area: 1 }); } if (z.worm) { let q = 0; for (const m of L) if (!m.boss && m.steady < 1 && (m.S.worm || 0) < g.t) { m.S.worm = g.t + 9; const x = m.x, y = m.z; g.warp(m, m.d - z.worm - q * 0.12); q++; g.emit('portal', { m, x, z: y, x2: m.x, z2: m.z }); } } } break;
      case 'tahini': if (go) g.near(z.x, z.z, z.r, (m) => { if (m.def.g === 'hop') return; g.slow(m, z.slow, 0.5); g.wet(m, z.wet); }, 0, 1); break;
      case 'honey': if (go) g.near(z.x, z.z, z.r, (m) => { if (m.def.g === 'hop') return; g.slow(m, z.slow, 0.5); if (z.stick && (m.S.stick || 0) < g.t) { m.S.stick = g.t + 5; const q = g.root(m, z.amber || z.stick); if (z.amber && q > 0.2) { m.amber = q; g.emit('amber', { m, t: q }); } } }, 0, 1); break;
      case 'net': if (go) g.near(z.x, z.z, z.r, (m) => { if (m.def.g !== 'hop' && !(z.done = z.done || new Set()).has(m)) { z.done.add(m); if (g.root(m, z.root)) g.emit('root', { m, yarn: 1 }); } }, 0, 1); break;
      case 'mine': if (z.arm > 0) { z.arm -= dt; break; } if (z.sucked) { z.sucked -= dt; g.near(z.x, z.z, z.suck, (m) => tug(g, m, z.x, z.z, 2.6 * dt), 0, 1); if (z.sucked <= 0) { z.t = 0; blast(g, h, z.x, z.z, z.big, z.x1, 'mine', 1); } } else { let hit = false; g.near(z.x, z.z, 0.34, (m) => { if (m.def.g !== 'hop') hit = true; }, 0, 1); if (hit) { if (z.suck) { z.sucked = 0.75; z.t = 3; g.emit('mag', { x: z.x, z: z.z, r: z.suck }); } else { z.t = 0; if (z.pois) { g.emit('boom', { x: z.x, z: z.z, r: z.big, style: 'spore' }); g.near(z.x, z.z, z.big, (m) => { strike(g, h, m, z.x1, { sub: 1, area: 1 }); g.poison(m, D(g, h, 0.8), 3, h); }, 0, 1); } else blast(g, h, z.x, z.z, z.big, z.x1, 'mine', 1); } } } break;
      case 'smoke': if (go) g.near(z.x, z.z, z.r, (m) => { if (m.steady < 1 && !m.boss && (m.S.smk || 0) < g.t) { m.conf = Math.max(m.conf, 1.1); m.S.smk = g.t + 4; } g.slow(m, 0.3, 0.4); }, 1, 1); break;
      case 'floor': if (go) g.near(z.x, z.z, z.r, (m) => { if ((m.S.dan || 0) < g.t) { m.S.dan = g.t + 6; g.dance(m, z.t + 0.2); if (z.slowjam) g.after(Math.max(0.1, z.t), () => { if (!m.dead) { g.slow(m, 0.4, 3.5); m.vuln = Math.max(m.vuln, 0.3); m.vulnT = Math.max(m.vulnT, 3.5); } }); } if (z.mosh && m.dance > 0) g.hurt(m, Math.min(m.max * z.mosh * STEP * (m.boss ? 0.1 : 1), g.power() * 3), 'smash', h, { dot: 1 }); }, 0, 1); break;
      case 'dot': { z.d = Math.max(0.6, z.d - z.v * dt); const p = z.P.at(z.d, BUF); z.x = p[0]; z.z = p[1]; g.near(z.x, z.z, z.r, (m) => { if (m.boss || m.steady >= 1) return; z.led = z.led || new Map(); let q = z.led.get(m); if (q === undefined) { q = 1.7 * g.tired(m); m.dr = Math.min(3, m.dr + 0.6); } z.led.set(m, q - dt); if (q <= 0) return; m.held = 1; const a = m.P.at(m.d - 0.12, BUF), da = (a[0] - z.x) ** 2 + (a[1] - z.z) ** 2, b = m.P.at(m.d + 0.12, BUF), db = (b[0] - z.x) ** 2 + (b[1] - z.z) ** 2, s = Math.max(m.spd, 0.8) * 1.9 * dt; if (Math.abs(da - db) > 0.002) m.d = Math.max(0.1, m.d + (da < db ? -s : s)); }, 0, 1); break; }
      case 'fence': g.near(z.x, z.z, z.r + 0.1, (m) => { const a = (m.x - z.x) * z.dx + (m.z - z.z) * z.dz; if (Math.abs(a) > 0.16 || (z.hit.get(m) || 0) > g.t) return; z.hit.set(m, g.t + 1.6); if (z.hit.size > 200) z.hit.clear(); strike(g, h, m, z.x1, { sub: 1, area: 1 }); g.stun(m, 0.4); g.emit('fencezap', { x: m.x, z: m.z }); }, 0, 1); break;
      case 'loop': if (go) { g.near(z.x, z.z, z.r, (m) => { if (m.boss || (m.S.lp || 0) > g.t) return; const e = z.in.get(m); if (!e) z.in.set(m, { d: m.d, t: g.t, n: 0 }); else if (g.t - e.t > 1.1 && e.n < 3) { e.t = g.t; e.n++; const x = m.x, y = m.z; m.d = Math.min(m.d, e.d); g.place_(m); g.emit('back', { m, x, z: y }); if (e.n >= 3) m.S.lp = g.t + 6; } }, 1, 1); } break;
      case 'house': if (go) g.near(z.x, z.z, z.r, (m) => { if (z.in >= z.n || m.boss || m.steady >= 1 || m.giga || m.S.home) return; z.in++; m.S.home = 1; m.off = z.hold; const x = m.x, y = m.z; g.emit('enter', { m, x, z: y }); g.after(z.hold, () => { if (m.dead) return; m.off = 0; g.emit('leave', { m }); strike(g, h, m, z.xd, { sub: 1, area: 1 }); g.poison(m, D(g, h, 1.2), 4, h); }); }, 0, 1); break;
      case 'milk': if (go) g.near(z.x, z.z, z.r, (m) => { m.haste = Math.max(m.haste, 1.35); }, 0, 1); break;
      case 'slime': g.near(z.x, z.z, z.r, (m) => { if (m.def.g !== 'shell') m.haste = Math.max(m.haste, z.fast); }, 0, 1); break;
    } } catch (e) { z.t = 0; oops('area ' + z.type, e); }
    if (z.t > 0) Z[w++] = z; else g.emit('zoneend', { z });
  }
  for (let i = n; i < Z.length; i++) Z[w++] = Z[i]; Z.length = w;
}

// ---- helpers ------------------------------------------------------------------------------------------------
export function spawnUnit(g, o) { const u = { uid: ++g.uid, x: 0, z: 0, y: 0, yaw: 0, tt: 0, dead: 0, ...o }; if (u.hp) u.max = u.hp; if (u.P && u.d !== undefined) { const p = u.P.at(u.d, BUF); u.x = p[0]; u.z = p[1]; u.yaw = Math.atan2(-p[2], -p[3]); } g.units.push(u); return u; }
// something big that travels along the road and hits what it meets
export function runner(g, h, o) { const { x, ...rest } = o, u = spawnUnit(g, { t: 'run', h, dir: -1, v: 3, r: 0.45, tiles: 8, hit: new Map(), took: new Map(), air: 0, life: 30, ...rest, x1: x }); u.yaw = u.dir < 0 ? u.yaw : u.yaw + Math.PI; u.n = 0; return u; }
const gone = (g, u, style) => { u.dead = 1; g.emit('unitend', { u, style }); if (u.end) u.end(); };

export function actUnits(g, dt) {
  const U = g.units, n = U.length; let w = 0; for (let i = 0; i < n; i++) { const u = U[i]; if (!u.dead) { u.tt += dt; u.life -= dt; try { if (u.life <= 0) gone(g, u); else ACT[u.t](g, u, dt); } catch (e) { u.dead = 1; oops('helper ' + (u.look || u.t), e); } } if (!u.dead) U[w++] = u; } for (let i = n; i < U.length; i++) if (!U[i].dead) U[w++] = U[i]; U.length = w;
}
const swing = (g, u, dt) => { // what a standing helper does with its weapon
  const G = u.gun; if (!G) return; u.gt = (u.gt || 0) + dt * G.rate; if (u.gt < 1) return; const h = u.h; if (G.melee) { let any = 0; g.near(u.x, u.z, G.range, (m) => { if (m.charm > 0 || (any && !G.all)) return; any++; strike(g, h, m, G.x, { sub: 1, area: G.all ? 1 : 0, kind: G.kind }); if (G.stun) g.stun(m, G.stun); if (any === 1) u.yaw = Math.atan2(m.x - u.x, m.z - u.z); }, 0, 1); if (any) { u.gt = 0; u.atk = g.t; g.emit('uatk', { u, style: G.style || u.look }); } }
  else { let b = null, bs = -1e9; g.near(u.x, u.z, G.range, (m) => { if (!g.can(h, m, 1, 1)) return; const s = -g.left(m); if (s > bs) { bs = s; b = m; } }); if (b) { u.gt = 0; u.atk = g.t; u.yaw = Math.atan2(b.x - u.x, b.z - u.z); fire(g, h, b, G.x, 0, { x: u.x, z: u.z, proj: G.proj, spd: 8, sub: 1, kind: G.kind, fx: G.fx }); g.emit('uatk', { u, style: 'shoot' }); } }
};
const ACT = {
  run(g, u, dt) {
    const s = u.v * dt; u.d += s * u.dir; u.tiles -= s; const p = u.P.at(u.d, BUF); u.x = p[0]; u.z = p[1]; u.ry = p[4]; const want = Math.atan2(p[2] * u.dir, p[3] * u.dir); u.yaw += Math.atan2(Math.sin(want - u.yaw), Math.cos(want - u.yaw)) * Math.min(1, dt * 12); const h = u.h; if (u.grow) u.r = Math.min(1, u.r + dt * 0.09);
    if (u.pull) g.near(u.x, u.z, u.r + 0.8, (m) => tug(g, m, u.x, u.z, u.pull * dt), u.air, 1); if (u.drag) g.near(u.x, u.z, u.r, (m) => { if (!m.boss && m.steady < 1 && m.love <= 0) { let q = u.took.get(m); if (q === undefined) { q = 2 * g.tired(m); m.dr = Math.min(3, m.dr + 0.8); } if (q <= 0) { u.took.set(m, 0); return; } u.took.set(m, q - s); m.d = Math.max(0.2, Math.min(m.d, m.P === u.P ? u.d - u.r * 0.5 : m.d - s)); m.slowT = Math.max(m.slowT, 0.4); m.slow = Math.max(m.slow, 0.3); } }, 0, 1);
    const k0 = h.kills; g.near(u.x, u.z, u.r, (m) => { if (m.charm > 0) return; const at = u.hit.get(m) || 0; if (at > g.t) return; u.hit.set(m, u.again ? g.t + u.again : 1e9); const x = u.x1; if (u.exec && !m.boss && !m.giga && m.hp < m.max * u.exec) { g.emit('exec', { m, h }); g.kill(m, h, 'sharp', { clean: 0 }); return; } strike(g, h, m, x, { sub: 1, area: 1, kind: u.kind, fx: u.burn ? { burn: u.burn, burnT: 3 } : null }); if (m.dead) return; if (u.stun) g.stun(m, u.stun); if (u.flat) { m.S.flatT = g.t + u.flat; g.emit('flat', { m, t: u.flat }); if (u.flat > 2) { m.dbl = 1; m.dblT = u.flat; } } if (u.push) g.push(m, u.push); if (u.slow) g.slow(m, u.slow, 2); if (u.wet) g.wet(m, u.wet); }, u.air, 1);
    if (u.kind === 'smash') digUp(g, u.x, u.z, u.r); if (u.ext && h.kills > k0 && (u.exN = (u.exN || 0) + h.kills - k0) < 14) u.tiles += u.ext * (h.kills - k0);
    if (u.trail) { u.tr = (u.tr || 0) + s; if (u.tr > 0.7) { u.tr = 0; const T = u.trail; spawnZone(g, h, { type: T.type, look: T.look, x: u.x, z: u.z, r: T.r, t: T.t, dps: D(g, h, T.x), kind: T.type === 'fire' ? 'fire' : 'magic', burn: T.type === 'fire' ? 0.2 : 0 }); } }
    if (u.tiles <= 0 || u.d <= 0.15 || u.d >= u.P.len) { if (u.split) for (let i = 0; i < u.split; i++) { const a = i * 2.1; g.emit('boom', { x: u.x + Math.cos(a) * 0.6, z: u.z + Math.sin(a) * 0.6, r: 0.8, style: 'ice' }); g.boom(u.x + Math.cos(a) * 0.6, u.z + Math.sin(a) * 0.6, 0.85, D(g, h, u.x1 * 0.5), 'ice', h, { fx: { slow: 0.6, slowT: 2.5, frz: 1 } }); } if (u.stay) spawnUnit(g, { t: 'block', look: 'rune', h, x: u.x, z: u.z, P: u.P, d: u.d, hp: u.stay * (g.mods.wall || 1), cap: 5, r: 0.42, life: 12, gun: { melee: 1, rate: 0.7, x: 0.8, range: 1.1, all: 1, kind: 'smash', stun: 0.5, style: 'rune' } }); gone(g, u); }
  },
  // stands in the way until it is chewed through
  block(g, u, dt) {
    let c = 0; g.near(u.x, u.z, u.r + 0.12, (m) => { if (m.def.g === 'hop' || m.charm > 0 || m.fear > 0 || m.conf > 0) return; const ahead = (u.x - m.x) * m.dx + (u.z - m.z) * m.dz; if (ahead < -0.12) return; if (m.def.g === 'trample' && m.mute <= 0) { u.hp = 0; g.emit('trample', { m, u }); return; } if (c >= u.cap) return; c++; m.held = 1; u.hp -= chew(m) * dt; m.chew = g.t; }, 0, 1); u.busy = c; if (u.hold) return; swing(g, u, dt);
    if (u.hp <= 0) { if (u.burst === 'honey') { const p = u.P; for (let i = -2; i <= 2; i++) { const q = p.at(Math.max(0.2, Math.min(p.len - 0.3, u.d + i * 0.75)), BUF); spawnZone(g, u.h, { type: 'honey', x: q[0], z: q[1], r: 0.62, t: 7, slow: 0.55, stick: 1.3, amber: 0 }); } g.emit('splat', { x: u.x, z: u.z, r: 1.6, style: 'honey' }); } gone(g, u, 'break'); }
  },
  // walks back up the road and fights whoever it meets
  walk(g, u, dt) {
    if (u.wait > 0) { u.wait -= dt; return; } if (u.lag) { u.lag -= dt; return; } let c = 0, first = null; g.near(u.x, u.z, u.r + 0.16, (m) => { if (m.charm > 0 || c >= u.cap) return; if (m.def.g === 'hop') return; c++; first = first || m; if (!(m.steady >= 1)) m.held = 1; u.hp -= chew(m) * dt; }, 0, 1); u.busy = c;
    if (first) { if (u.boom) { gone(g, u, u.boom.style); g.emit('boom', { x: u.x, z: u.z, r: u.boom.r, style: u.boom.style }); g.near(u.x, u.z, u.boom.r, (m) => strike(g, u.h, m, u.boom.x, { sub: 1, area: 1 }), 0, 1); return; } u.gt = (u.gt || 0) + dt * u.rate; u.yaw = Math.atan2(first.x - u.x, first.z - u.z); if (u.gt >= 1) { u.gt = 0; u.atk = g.t; let q = 0; g.near(u.x, u.z, u.r + (u.big ? 0.5 : 0.2), (m) => { if (m.charm > 0 || (q && !u.big)) return; q++; strike(g, u.h, m, u.x1, { sub: 1, area: u.big ? 1 : 0, kind: u.kind }); if (m.dead) return; if (u.frz) g.freeze(m, u.frz, u.h); if (u.stun) g.stun(m, u.stun); if (u.slow) g.slow(m, u.slow, 1.5); if (u.pois) g.poison(m, D(g, u.h, u.pois), 3, u.h); }, 0, 1); g.emit('uatk', { u, style: 'swing' }); } }
    else { u.d -= u.spd * dt; if (u.d < 0.4) { gone(g, u); return; } const p = u.P.at(u.d, BUF); u.x = p[0]; u.z = p[1]; u.ry = p[4]; const want = Math.atan2(-p[2], -p[3]); u.yaw += Math.atan2(Math.sin(want - u.yaw), Math.cos(want - u.yaw)) * Math.min(1, dt * 8); } if (u.hp <= 0) gone(g, u, 'break');
  },
  // runs at one mob and blows up
  chase(g, u, dt) { const m = u.m; if (m.dead || m.off) { const q = []; g.near(u.x, u.z, 3, (o) => q.push(o)); if (!q.length) { gone(g, u); return; } u.m = q[0]; return; } const dx = m.x - u.x, dz = m.z - u.z, l = Math.hypot(dx, dz), s = u.spd * dt; u.yaw = Math.atan2(dx, dz); if (l < s + 0.2) { gone(g, u, 'boom'); g.emit('boom', { x: m.x, z: m.z, r: u.boom.r, style: u.boom.style }); const x = m.x, z = m.z; g.near(x, z, u.boom.r, (q) => strike(g, u.h, q, u.boom.x, { sub: 1, area: 1 })); } else { u.x += (dx / l) * s; u.z += (dz / l) * s; } },
  // bees, baby dragons, bats: fly out, bite, and stay near home
  pet(g, u, dt) {
    const h = u.h, p = u.p, k = h.kit; if (!g.free_(h)) { orbit(g, u, dt, 0.5); return; } const R = (p.range || k.range) * h.b.range * (h.hill ? 1.2 : 1) * g.mods.range, spd = p.spd * (h.b.rate > 1 ? 1 + (h.b.rate - 1) * 0.5 : 1) * (h.id === 'bzzz' && g.has('bzzz', 3) && h.nb.some((o) => o.id === 'bzzz') ? 1.5 : 1); u.cd = (u.cd || 0) - dt * p.rate * h.b.rate * g.mods.rate * (h.hasteT > 0 ? 1 + h.haste : 1) * (h.web > 0 ? 0.6 : 1);
    let m = u.m; if (m && (m.dead || m.off || m.charm > 0 || !g.sees(h, m) || (m.x - h.x) ** 2 + (m.z - h.z) ** 2 > (R + 0.8) ** 2)) m = u.m = null; if (!m && (g.tick + u.uid) % 9 === 0) { const T = g.pick(h, R, p.strong ? 1 : 5, { mode: p.strong ? 'strong' : h.mode, air: 1, ground: 1 }); if (T.length) m = u.m = T[u.i % T.length]; } if (!m) { orbit(g, u, dt, 1); return; }
    const far = p.shoot || 0, dx = m.x - u.x, dz = m.z - u.z, l = Math.hypot(dx, dz) || 1, ty = 0.3 + (m.fly > 0.3 && m.gnd <= 0 ? m.fly : 0) + m.r; u.yaw = Math.atan2(dx, dz); if (l > (far || 0.3)) { const s = Math.min(l, spd * dt); u.x += (dx / l) * s; u.z += (dz / l) * s; } else if (!far) { const a = u.tt * 5 + u.i * 2; u.x += Math.cos(a) * dt * 0.8; u.z += Math.sin(a) * dt * 0.8; } u.y += (((far ? 0 : ty) + (far ? 0 : 0.1)) - u.y) * Math.min(1, dt * 6);
    if (l < (far || 0.42) + 0.1 && u.cd <= 0) { u.cd = 1; u.atk = g.t; if (far) { fire(g, h, m, p.x, u.i, { x: u.x, z: u.z, proj: 'laser', spd: 12, sub: 1, kind: p.kind }); } else if (p.splash) { g.emit('boom', { x: m.x, z: m.z, r: p.splash, style: 'fire', small: 1 }); g.near(m.x, m.z, p.splash, (q) => strike(g, h, q, p.x, { sub: 1, area: 1, kind: p.kind, fx: { burn: 0.4, burnT: 2 } })); } else { strike(g, h, m, p.x, { sub: h.id === 'bzzz' ? 0 : 1, kind: p.kind }); if (h.id === 'granny') { u.stop = (u.stop || 0) + 1; if (u.stop % 8 === 0) stopPower(g, h, m); } } g.emit('uatk', { u, style: 'bite', m }); if (m.dead) { u.m = null; if (h.id === 'bzzz' && g.has('bzzz', 2)) g.earn(1, m.x, m.z); if (p.stick && g.units.filter((q) => q.h === h && q.t === 'pet').length < p.n + 7) spawnUnit(g, { t: 'pet', look: p.id, h, i: u.i + 11, n: p.n, x: u.x, z: u.z, y: u.y, life: 14, p }); } }
  },
  turret(g, u, dt) {
    const h = u.h, p = u.p; if (!g.free_(h)) return; u.gt = (u.gt || 0) + dt * p.rate * h.b.rate * g.mods.rate; if (u.gt < 1) return; let b = null, bs = -1e9; const air = p.melee ? 0 : 1; g.near(u.x, u.z, p.range * (p.melee ? 0.62 : 1), (m) => { if (!g.can(h, m, air, 1)) return; const s = -g.left(m); if (s > bs) { bs = s; b = m; } }, air, 1); if (!b) return; u.gt = 0; u.atk = g.t; u.yaw = Math.atan2(b.x - u.x, b.z - u.z); const fx = u.kind === 'fire' ? { burn: 0.4, burnT: 3 } : u.kind === 'ice' ? { slow: 0.4, slowT: 1.6, frz: 0.5 } : u.kind === 'shock' ? { stun: 0.3 } : null;
    if (p.melee) strike(g, h, b, p.x, { sub: 1, kind: u.kind, fx }); else fire(g, h, b, p.x, u.i, { x: u.x, z: u.z, proj: 'falafelb', spd: 11, sub: 1 }); g.emit('uatk', { u, style: 'bite', m: b });
  },
  orbit(g, u, dt) { const h = u.h, p = u.p; if (!g.free_(h)) return; const R = p.r * Math.sqrt(h.b.range), spd = p.spd || 3.2; u.a = (u.a || 0) + dt * spd; u.x = h.x; u.z = h.z; for (let i = 0; i < p.n; i++) { const a = u.a + (i / p.n) * Math.PI * 2, x = h.x + Math.cos(a) * R, z = h.z + Math.sin(a) * R; g.near(x, z, p.rad || 0.3, (m) => { if ((u.hit.get(m) || 0) > g.t || !g.can(h, m, 1, 1)) return; u.hit.set(m, g.t + 0.45); if (u.hit.size > 300) u.hit.clear(); strike(g, h, m, p.x, { sub: 1, area: 1, kind: p.rad ? 'smash' : null, fx: h.kit.fx.poisS ? { poisS: h.kit.fx.poisS } : h.kit.hotknife ? { burn: 0.5, burnT: 2 } : null }); if (p.rad) g.stun(m, 0.25); g.emit('cut', { m }); }, 1, 1); } },
  cloud(g, u, dt) {
    const h = u.h, p = u.p, R = reach(g, h) + 1.1; if ((g.tick + u.uid) % 24 === 0) u.m = g.crowd(h.x, h.z, R, 1.2, 1, 1); const m = u.m && !u.m.dead ? u.m : null, tx = m ? m.x : h.x, tz = m ? m.z : h.z; u.x += (tx - u.x) * Math.min(1, dt * 1.6); u.z += (tz - u.z) * Math.min(1, dt * 1.6); if (!g.free_(h)) return;
    if (p.rain && g.tick % 12 === 0) g.near(u.x, u.z, p.r, (q) => g.wet(q, 2.5)); u.gt = (u.gt || 0) + dt * p.rate * h.b.rate * g.mods.rate; if (u.gt < 1) return; const L = []; g.near(u.x, u.z, p.r + 0.35, (q) => { if (g.can(h, q, 1, 1)) L.push(q); }); if (!L.length) return; u.gt = 0; const q = L[Math.floor(g.R() * L.length)]; g.emit('bolt', { x: q.x, z: q.z, from: u }); strike(g, h, q, p.x * 1.6, { sub: 1 });
  },
  ship(g, u, dt) {
    const h = u.h; if ((g.tick + u.uid) % 30 === 0 || !u.m || u.m.dead) u.m = g.crowd(u.x, u.z, 99, 1.4, 0, 1); const m = u.m, a = u.tt * 0.7; let tx = h.x, tz = h.z; if (m && !m.dead) { tx = m.x + Math.cos(a) * 1.5; tz = m.z + Math.sin(a) * 1.5; } const dx = tx - u.x, dz = tz - u.z, l = Math.hypot(dx, dz); if (l > 0.1) { const s = Math.min(l, 1.5 * dt); u.x += (dx / l) * s; u.z += (dz / l) * s; const w = Math.atan2(dx, dz); u.yaw += Math.atan2(Math.sin(w - u.yaw), Math.cos(w - u.yaw)) * Math.min(1, dt * 2.5); }
    u.gt = (u.gt || 0) + dt * 0.9 * h.b.rate * g.mods.rate; if (u.gt < 1) return; const L = []; g.near(u.x, u.z, u.r, (q) => L.push(q), 0, 1); if (!L.length) return; u.gt = 0; const q = L[Math.floor(g.R() * L.length)], x = q.x, z = q.z; g.emit('lob', { x0: u.x, z0: u.z, x, z, t: 0.4, proj: 'cannonball', y0: 0.9 }); g.after(0.4, () => { const k0 = h.kills; blast(g, h, x, z, 0.8, u.x1, 'shell', 1); if (u.coin && h.kills > k0) g.earn(u.coin * (h.kills - k0), x, z); });
  },
};
function orbit(g, u, dt, f) { const h = u.h, a = u.tt * 1.3 * f + u.i * 2.4, r = 0.5 + (u.i % 3) * 0.12, tx = h.x + Math.cos(a) * r, tz = h.z + Math.sin(a) * r, ty = u.p.shoot ? 0 : 0.95 + Math.sin(a * 2) * 0.12; const k = Math.min(1, dt * 3.5); u.x += (tx - u.x) * k; u.z += (tz - u.z) * k; u.y += (ty - u.y) * k; u.yaw = -a; }
void raise; void effects;
