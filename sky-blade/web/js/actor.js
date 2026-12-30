// Shared body for everyone who walks and fights: movement, collision, clip-driven attacks, blade sweeps, damage.
import { THREE, V, TAU, clamp, lerp, ss, damp, dampA, wrapA, turnTo, rnd, pick } from './core.js';
import { anims } from './rig.js';
import { ALIAS } from './data.js';
import { arm, armBox, armGlow } from './arms.js';
export const GRAV = 21, fwd = (y, o = V()) => o.set(Math.sin(y), 0, Math.cos(y));
const a0 = V(), a1 = V(), b0 = V(), b1 = V(), p0 = V(), q0 = V(), e1 = V(), e2 = V(), e3 = V();
/** squared distance between segments p1q1 and p2q2; c = closest point on the first */
export function segSeg(p1, q1, p2, q2, c) { const d1 = e1.subVectors(q1, p1), d2 = e2.subVectors(q2, p2), r = e3.subVectors(p1, p2), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r); let s, t; if (a <= 1e-8) { s = 0; t = clamp(f / Math.max(e, 1e-8)); } else { const cc = d1.dot(r); if (e <= 1e-8) { t = 0; s = clamp(-cc / a); } else { const b = d1.dot(d2), den = a * e - b * b; s = den > 1e-8 ? clamp((b * f - cc * e) / den) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = clamp(-cc / a); } else if (t > 1) { t = 1; s = clamp((b - cc) / a); } } } const x = p1.x + d1.x * s - p2.x - d2.x * t, y = p1.y + d1.y * s - p2.y - d2.y * t, z = p1.z + d1.z * s - p2.z - d2.z * t; if (c) c.set(p1.x + d1.x * s, p1.y + d1.y * s, p1.z + d1.z * s); return x * x + y * y + z * z; }
export const hitsOf = ev => !ev?.hit ? [] : (Array.isArray(ev.hit[0]) ? ev.hit : [ev.hit]).map(h => ({ a: h[0], b: h[1], h: h[2] || 'r' }));
export class Actor {
  constructor(G, o = {}) {
    this.G = G; this.team = o.team ?? 1; this.r = o.r ?? .36; this.h = o.h ?? 1.8; this.yaw = o.yaw || 0; this.pos = V(o.x || 0, o.y || 0, o.z || 0); this.vel = V(); this.kv = V(); this.vy = 0; this.ground = true; this.air = 0; this.mv = null; this.inv = 0; this.hyper = 0; this.dead = false; this.arms = []; this.hp = this.hpMax = o.hp ?? 100; this.poise = this.poiseMax = o.poise ?? 20; this.poiseT = 0; this.status = { frost: 0, burn: 0, night: 0 }; this.stT = {}; this.slowT = 0; this.scale = o.scale ?? 1; this.solid = true; this.fall = 0; this.speedK = 1; this.gx = 0; this.gz = 0; this.level = -99;
  }
  get col() { return this.G.col; }
  center(o = V(), k = .58) { return o.set(this.pos.x, this.pos.y + this.h * k, this.pos.z); }
  dist(p) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }
  angTo(p) { return Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  /** body volumes that can be struck: [bottom, top, radius, damage factor] */
  vols() { const v = this._v ||= [[V(), V(), 1, 1]]; const c = v[0]; const r = this.r; c[0].set(this.pos.x, this.pos.y + r * .8, this.pos.z); c[1].set(this.pos.x, this.pos.y + Math.max(this.h - r * .8, r * .8), this.pos.z); c[2] = r; return v; }
  // ---- walking
  /** move horizontally by dx, dz with walls, slopes, deep water and other bodies */
  shift(dx, dz) {
    const p = this.pos, w = this.col, L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / .3)); for (let i = 0; i < n; i++) {
      let sx = dx / n, sz = dz / n; const x0 = p.x, z0 = p.z; if (this.ground && !this.fly) { const h0 = w.ter.H(x0, z0); if (p.y - h0 < .25) { const e = .35, gx = (w.ter.H(x0 + e, z0) - w.ter.H(x0 - e, z0)) / (2 * e), gz = (w.ter.H(x0, z0 + e) - w.ter.H(x0, z0 - e)) / (2 * e), g = Math.hypot(gx, gz); this.gx = gx; this.gz = gz; if (g > (this.climb ?? 1.15)) { const u = (sx * gx + sz * gz) / g; if (u > 0) { sx -= gx / g * u; sz -= gz / g * u; } } } else this.gx = this.gz = 0; }
      p.x += sx; p.z += sz; this.touch = w.push(p, this.r, this.h, this.step ?? .55) || this.touch; if (this.r < 2 && !this.fly) { const wl = w.water(p.x, p.z), lim = this.wade ?? 1.15; if (wl > -90 && p.y < wl + 1) { const bed = (x, z) => wl - Math.max(w.ter.H(x, z), this.ground ? w.ground(x, z, p.y, .55, this.r * .5) : -999), d = bed(p.x, p.z); if (d > lim) { const d0 = bed(x0, z0); if (d0 <= lim || d > d0 + .02) { p.x = x0; p.z = z0; this.deepN = (this.deepN || 0) + 1; return; } } } }
      if (Math.hypot(p.x, p.z) > 795) { p.x = x0; p.z = z0; }
    }
  }
  /** gravity, landing, knockback */
  physics(dt) {
    const p = this.pos, w = this.col; this.touch = false; if (this.kv.x || this.kv.z) { this.shift(this.kv.x * dt, this.kv.z * dt); const k = Math.exp(-dt * 7); this.kv.x *= k; this.kv.z *= k; if (Math.abs(this.kv.x) + Math.abs(this.kv.z) < .08) this.kv.set(0, 0, 0); } if (this.fly) return;
    const g = w.ground(p.x, p.z, p.y, this.vy > 0 ? .05 : .6, this.r * .55); if (this.vy <= 0 && p.y - g < (this.ground ? .62 : .04)) { if (!this.ground) { const f = this.fall0 - g; this.ground = true; this.onland?.(f); } this.vy = 0; p.y = Math.abs(p.y - g) < .02 ? g : lerp(p.y, g, 1 - Math.exp(-dt * (g > p.y ? 20 : 26))); if (p.y < g - .4) p.y = g; this.air = 0; this.fall0 = p.y; } else { if (this.ground) { this.ground = false; this.fall0 = p.y; } this.fall0 = Math.max(this.fall0, p.y); this.vy -= GRAV * dt; p.y += this.vy * dt; this.air += dt; const g2 = w.ground(p.x, p.z, p.y - this.vy * dt, .3, this.r * .55); if (p.y <= g2 && this.vy < 0) { p.y = g2; this.ground = true; const f = this.fall0 - g2; this.vy = 0; this.fall0 = g2; this.onland?.(f); } }
    const wl = w.water(p.x, p.z); this.level = wl - p.y; this.wet = this.level > .05;
  }
  /** keep bodies apart */
  crowd(o) { if (!this.solid || !o.solid || o.dead || this.dead) return; const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, R = this.r + o.r, d = Math.hypot(dx, dz); if (d >= R || Math.abs(this.pos.y - o.pos.y) > Math.max(this.h, o.h) * .8) return; const k = (R - d) / Math.max(d, .01), m = o.mass ?? 1, n = this.mass ?? 1, a = m / (m + n), b = 1 - a; this.shift(dx * k * a, dz * k * a); o.shift(-dx * k * b, -dz * k * b); }
  /** walk cycle from the wished velocity */
  gait(dt, vx, vz) {
    const R = this.rig; if (!R) return; const v = Math.hypot(vx, vz); let s = v, leg = 0; if (v > .15) { const a = wrapA(Math.atan2(vx, vz) - this.yaw); if (Math.abs(a) > (this.backT ? 1.5 : 1.95)) { s = -v; leg = wrapA(a - Math.PI); this.backT = true; } else { leg = a; this.backT = false; } } R.loco.sp = damp(R.loco.sp, s, 11, dt); this.leg = damp(this.leg || 0, clamp(leg, -1.45, 1.45), 12, dt); R.legYaw = this.leg; R.spineYaw = -0; 
  }
  // ---- clip-driven moves
  /** start an attack or any full-body clip. o: sp, dmg, mul, poise, turn, homing, tgt, fx, on{}, mask, at, end, hold, rmK */
  move(name, o = {}) {
    const al = ALIAS[name], c = anims.clips[al ? al[0] : name]; if (!c) { console.warn('no clip', name); return null; } this.endMove(true); const ev = c.ev || {}; const t0 = o.at ?? (al ? al[1] : 0), end = o.end ?? (al ? al[2] : c.d); const tr = this.rig.play(c.name, { fade: o.fade ?? .11, speed: o.sp ?? 1, mask: o.mask || 'all', at: t0, end, hold: o.hold, loop: o.loop, fadeOut: o.fadeOut ?? .22 }); const hits = hitsOf(ev).filter(h => h.b > t0 && h.a < end); const last = hits.reduce((m, h) => Math.max(m, h.b), 0) || ev.cast || ev.slam || (end - t0) * .6 + t0;
    const m = this.mv = { name, c, ev, tr, o, hits, last, t0, end, t: t0, prev: t0, fired: {}, seen: new Map(), rm: c.x?.rm, tgt: o.tgt || null, y0: this.yaw, first: hits.length ? hits[0].a : (ev.cast ?? ev.slam ?? last) }; m.rx = m.rz = 0; if (m.rm) { this.rmAt(m, t0, a0); m.rx = a0.x; m.rz = a0.z; } return m;
  }
  rmAt(m, t, out) { const f = clamp(t * 30, 0, m.rm.length / 2 - 1), i = Math.floor(f), j = Math.min(i + 1, m.rm.length / 2 - 1), k = f - i; out.x = lerp(m.rm[i * 2], m.rm[j * 2], k); out.z = lerp(m.rm[i * 2 + 1], m.rm[j * 2 + 1], k); return out; }
  endMove(silent) { const m = this.mv; if (!m) return; this.mv = null; for (const t of m.trails || []) t.stop(); m.o.done?.(silent); }
  tickMove(dt) {
    const m = this.mv; if (!m) return; const tr = m.tr, o = m.o; if (o.freeze?.(m, dt)) tr.sp = 0; else tr.sp = (o.sp ?? 1) * (m.k ?? 1) * (this.slowT > 0 ? .72 : 1); m.prev = m.t; m.t = tr.t;
    const T = m.tgt && !m.tgt.dead ? m.tgt : null; if (T && m.t < m.first - .02) { const a = this.angTo(T.pos); this.yaw = turnTo(this.yaw, a, (o.turn ?? 7) * dt); } else if (T && o.track && m.t < m.last) this.yaw = turnTo(this.yaw, this.angTo(T.pos), o.track * dt);
    if (m.rm) { this.rmAt(m, m.t, a0); let dx = (a0.x - m.rx), dz = (a0.z - m.rz); m.rx = a0.x; m.rz = a0.z; let k = this.scale * (o.rmK ?? 1); if (T) { const d = this.dist(T.pos) - T.r - this.r, stop = o.stop ?? .5; if (d < stop && dz > 0) k *= .1; else if (o.reachK && m.t < m.first) k *= clamp(d / o.reachK, .5, o.maxK ?? 1.9); } const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.shift((dx * c + dz * s) * k, (-dx * s + dz * c) * k); }
    const fire = (n, t) => { if (t !== undefined && t !== null && !m.fired[n] && m.t >= t && t >= m.t0) { m.fired[n] = true; o.on?.[n]?.(m); this.onev?.(n, m); } }; for (const n of ['cast', 'slam', 'until', 'roar', 'lift', 'grab', 'throw', 'pull', 'crit']) fire(n, m.ev[n]); if (o.at2) for (const [n, t] of o.at2) fire(n, t);
    for (let i = 0; i < m.hits.length; i++) { const h = m.hits[i]; if (m.t >= h.a && m.prev <= h.b) { if (!h.on) { h.on = true; this.onswing?.(m, h); const w = this.arms.find(x => x.hand === h.h) || this.arms[0]; if (w) { h.w = w; w.tr ||= null; if (w.trail !== 0) { h.tr = this.G.fx.trail(o.col || w.col, o.tk ?? w.tk ?? 1, w.ty ?? 0); (m.trails ||= []).push(h.tr); } } } this.sweep(m, h, i); } else if (h.tr && m.t > h.b + .06) { h.tr.stop(); h.tr = null; } }
    if (tr.done || tr.dying) this.endMove();
  }
  /** world position of a point along a held weapon */
  blade(w, k, out) { if (w.fist) { this.rig.at(w.bones[k < .5 ? 0 : 1], out); if (k >= .5 && w.ext) { this.rig.at(w.bones[0], e1); out.addScaledVector(e1.subVectors(out, e1).normalize(), w.ext * this.scale); } return out; } const y = lerp(w.lo, w.hi, k); return out.set(w.ex ?? 0, y, 0).applyMatrix4(w.a.o.matrix); }
  sweep(m, h, i) {
    const w = h.w; if (!w) return; this.blade(w, 0, a1); this.blade(w, 1, b1); if (h.tr) h.tr.push(a1, b1); if (!w.fist) a1.set(w.ex ?? 0, w.shield ? -w.hi : w.hl, 0).applyMatrix4(w.a.o.matrix); if (!h.pa) { h.pa = a1.clone(); h.pb = b1.clone(); } const n = clamp(Math.ceil(h.pb.distanceTo(b1) / .35), 1, 6), th = (m.o.thick ?? .08 + w.r) * this.scale + (this.team === 0 ? .1 : 0); for (const f of this.G.targets(this)) { const k = i + '|' + (m.o.group ?? ''); let s = m.seen.get(f); if (s && s.has(k)) continue; if (f.pos.distanceToSquared(this.pos) > (f.r + 9 * this.scale) ** 2) continue; let got = null, vk = 1; for (const [va, vb, r, dk] of f.vols()) { for (let j = 1; j <= n && !got; j++) { p0.lerpVectors(h.pa, a1, j / n); q0.lerpVectors(h.pb, b1, j / n); if (segSeg(p0, q0, va, vb, a0) < (r + th) ** 2) { got = a0.clone(); vk = dk; } } if (got) break; } if (!got && m.o.arc && m.t > h.a + (h.b - h.a) * .3) got = this.inArc(f, m.o.arc, w); if (!got) continue; if (!s) m.seen.set(f, s = new Set()); s.add(k); if (!this.G.clearLine(this, f)) continue; this.strike(f, m, got, vk, h); } h.pa.copy(a1); h.pb.copy(b1); if (this.team === 0) this.wallTap(m, h, b1);
  }
  /** from the saddle: whoever stands beside the rider within the length of the weapon */
  inArc(f, side, w) { const dx = f.pos.x - this.pos.x, dz = f.pos.z - this.pos.z, s = Math.sin(this.yaw), c = Math.cos(this.yaw), u = (dx * c - dz * s) * side, v = dx * s + dz * c, dy = f.pos.y - this.pos.y; return u > -.4 && u < 1.1 + w.hi * .9 + f.r && v > -1 - f.r && v < 1.9 + f.r && dy < 2.8 && dy + f.h > -.6 ? f.center(V(), .75) : null; }
  wallTap(m, h, tip) { if (h.wall) return; this.col.near(tip.x, tip.z, .1, o => { if (h.wall || o.t === 2 || tip.y < o.y0 || tip.y > o.y1) return; const dx = tip.x - o.x, dz = tip.z - o.z; if (o.t === 1 ? dx * dx + dz * dz < o.r * o.r : Math.abs(dx * o.c - dz * o.s) < o.hw && Math.abs(dx * o.s + dz * o.c) < o.hd) { h.wall = true; this.G.fx.sparks(tip, 7, '#ffd9a0', { v: .8 }); this.G.au?.at('clink', tip, .35); } }); }
  strike(f, m, at, vk, h) { const o = m.o; const info = { src: this, at, dir: Math.atan2(f.pos.x - this.pos.x, f.pos.z - this.pos.z), dmg: o.dmg || { phys: 10 }, mul: (o.mul ?? 1) * vk, poise: o.poise ?? 10, knock: o.knock ?? 1.6, heavy: o.heavy, parry: o.parry !== false, block: o.block !== false, stab: o.stab, launch: o.launch, st: o.st, col: o.col, h, m, ...o.info }; const r = f.hurt(info); o.onhit?.(f, info, r); this.onhit?.(f, info, r); return r; }
  // ---- weapons in hands
  hold(name, hand = 'r', o = {}) { const a = arm(this.rig, name, hand, { k: 2.2, ...o }), mt = a.meta, bx = armBox(name), s = 1; const w = { a, name, hand: mt.shield ? 'l' : hand, meta: mt, lo: mt.root ?? .15, hi: mt.tip ?? bx?.hi?.[1] ?? 1, hl: Math.min(mt.root ?? .15, .16), r: mt.r ?? .05, col: o.col || armGlow(name), tk: o.tk ?? 1, shield: !!mt.shield, glow0: a.o.material.uniforms.uGlowC.value.clone() }; if (mt.shield) w.trail = 0; this.arms.push(w); return w; }
  /** bare hand or paw as a weapon: from bone a to bone b, thickness r */
  fist(hand, a, b, r = .16, ext = .1) { const w = { fist: true, hand, bones: [a, b], r, ext, lo: 0, hi: 1, hl: 0, trail: 0, meta: {} }; this.arms.push(w); return w; }
  drop() { for (const w of this.arms) { if (w.fist) continue; this.rig.detach(w.a); w.a.o.material.dispose(); } this.arms.length = 0; }
  // ---- status and timers
  tickBase(dt) { this.inv = Math.max(0, this.inv - dt); this.hyper = Math.max(0, this.hyper - dt); this.slowT = Math.max(0, this.slowT - dt); if ((this.poiseT -= dt) <= 0) this.poise = Math.min(this.poiseMax, this.poise + this.poiseMax * dt * .45); const S = this.status; for (const k in S) if (S[k] > 0 && S[k] < 100) S[k] = Math.max(0, S[k] - dt * 6); if (this.stT.burn > 0) { this.stT.burn -= dt; this.burnA = (this.burnA || 0) + dt; if (this.burnA > .5) { this.burnA = 0; this.dot(this.burnD * .5, 'fire'); } if (Math.random() < dt * 22) { const c = this.center(a0, rnd(.2, .95)); this.G.fx.parts.add(c.x + rnd(-.25, .25) * this.scale, c.y, c.z + rnd(-.25, .25) * this.scale, 0, rnd(.6, 1.6), 0, { size: .2, size1: .42, life: .5, col: '#ff8a30', k: 2, type: 4, alpha: .1 }); } } const fr = this.rig?.mat?.uniforms.uFrost?.value; if (fr && !this.icy) fr.w = damp(fr.w, this.slowT > 0 ? .55 : 0, 5, dt); }
  soak(kind, n, base) { const S = this.status; S[kind] = (S[kind] || 0) + n * (this.stRes ?? 1); if (S[kind] < 100) return false; S[kind] = 0; const c = this.center(V()); if (kind === 'frost') { this.slowT = 6; this.dot(this.hpMax * (this.boss ? .035 : .1) + 30, 'frost'); this.G.fx.sparks(c, 26, '#bff0ff', { v: 1.2, s: 1.6, grav: 6 }); this.G.fx.smoke(c, 8, { col: '#cfeeff', s: 1.4 * this.scale, a: .5 }); this.G.au?.at('ice', c, .9); } if (kind === 'burn') { this.stT.burn = 6; this.burnD = base ?? (this.hpMax * (this.boss ? .004 : .02) + 10); this.G.fx.fireburst(c, 12, 1.1 * this.scale); this.G.au?.at('fire', c, .7); } if (kind === 'night') { this.dot(this.hpMax * (this.boss ? .045 : .14) + 40, 'night'); this.G.fx.boom(c, 1.1 * Math.min(this.scale, 2), '#9a7bff', { smoke: false }); } return true; }
  dot(n, el) { if (this.dead) return; this.hp -= n; this.onhp?.(n, el); if (this.hp <= 0) this.die({ src: this.G.pl, dmg: {}, dir: this.yaw }); }
}
