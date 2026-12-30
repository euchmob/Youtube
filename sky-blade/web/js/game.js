// The running game: who is where, time, hits, deaths, rests. Everything else hangs from here.
import { THREE, V, TAU, clamp, lerp, ss, damp, dampA, wrapA, rnd, pick } from './core.js';
import { U } from './mat.js';
import { Shots } from './spells.js';
import { Player } from './player.js';
import { Cam } from './camera.js';
import { REGIONS, levelOf } from './data.js';
import { call, deaf, prep } from './ally.js';
const t1 = V(), t2 = V();
const DUST = { r1: '#c9b48a', r2: '#a9b6b8', r3: '#6e5a50', r4: '#e4eef6', r5: '#cfc2a8', rv: '#8a7ac0' };
/** the level from which each of them is a fair fight; below it, falling comes with a word of advice */
const READY = { moonwolf: 9, roam: 11, rider: 12, twins: 18, sahar: 19, treant: 24, shadow: 26, dragon: 27, golem: 28, iceguard: 28, eitan: 34, king: 42, layla: 46 };
/** keep a fault for the log and let the game go on */
export const note = e => { const L = window.__err ||= [], m = String(e?.stack || e); if (L.length < 30 && !L.includes(m)) { L.push(m); console.warn(m); } };
export class Game {
/** how much each blow hurts, from the settings */
  get diff() { return { calm: .6, hard: 1.3 }[this.save.opt?.dif] ?? 1; }
  constructor(g, st, o) { this.g = g; this.st = st; this.fx = st.fx; this.col = st.col; Object.assign(this, o); this.foes = []; this.npcs = []; this.spirits = []; this.things = []; this.sh = new Shots(this); this.tokens = new Set(); this.time = 0; this.hs = 0; this.slowK = 1; this.slowT = 0; this.free = true; this.cut = false; this.danger = false; this.tags = new Map(); this.cam = new Cam(g, st.col); this.pl = new Player(this); this.region = null; this.boss = null; this.arena = null; this.near = null; this.saveT = 0; this.hooks = []; this.vt = 0; this.calm = false; this.look = null; this.gone = false; }
  /** how many spells can be kept ready */
  slots(a = this.save.d.attr) { return Math.min(6, 2 + Math.floor(a.mnd / 8)); }
  // ---- queries
  targets(a) { if (a.team === 0) { const L = this._tl ||= []; L.length = 0; for (const f of this.foes) if (!f.dead && !f.hidden && !f.asleep && f.ready) L.push(f); return L; } const M = this._tp ||= []; M.length = 0; if (!this.pl.dead) M.push(this.pl); for (const n of this.npcs) if (n.ally && !n.dead && !n.hidden) M.push(n); return M; }
  allies() { return this.npcs.filter(n => n.ally && !n.dead); }
  // ---- spirits
  call(id, o) { call(this, id, o); }
  /** why a spirit would not come now, or null */
  deaf(id) { return deaf(this, id); }
  /** who still stands, for the save */
  keepSpirits() { const L = this.spirits.filter(s => !s.dead && !s.over && !s.gone), d = this.save.d.sp ||= {}; d.id = L[0]?.sp || null; d.q = L.length; d.hp = L.length ? +(L.reduce((a, s) => a + s.hp / s.hpMax, 0) / L.length).toFixed(2) : 0; }
  /** those who were here when the game was closed */
  recall() { const d = this.save.d.sp; if (d?.id) this.call(d.id, { hp: d.hp, q: d.q, quiet: true }); this.fx.after(6, () => { if (!this.gone) prep(this); }); }
  letGo() { for (const s of this.spirits) s.over = true; this.save.d.sp = {}; }
  clearLine(a, b, high) { const p = t1.set(a.pos.x, a.pos.y + Math.min(a.h * .8, 2.2), a.pos.z), q = t2.set(b.pos.x, b.pos.y + Math.min(b.h * .7, 2.2), b.pos.z).sub(p), L = q.length(); if (L < .6) return true; q.divideScalar(L); return this.col.cast(p, q, L, .02, L > 6) >= L - Math.max(.5, b.r); }
  dust() { return DUST[this.region] || '#c9b48a'; }
  stepSound(a) { return this.col.gtype ? 'stepS' : this.region === 'r4' ? 'stepN' : this.region === 'r3' ? 'stepA' : 'step'; }
  noRide() { return !!this.boss && this.boss.noRide !== false || !!this.arena || this.region === 'r5' && this.pl.pos.y > 140 || this.region === 'rv' || this.indoor?.(this.pl.pos); }
  // ---- hits
  /** instant damage in a short cylinder; returns how many were hit */
  blast(o) { let n = 0; const p = o.pos, h = o.h ?? 2.4; for (const f of this.targets(o)) { if (f === o.skip || f === o.src) continue; if (o.tag !== undefined) { let s = this.tags.get(o.tag); if (!s) { this.tags.set(o.tag, s = new Set()); if (this.tags.size > 24) this.tags.delete(this.tags.keys().next().value); } if (s.has(f)) continue; } if (o.seen?.has(f)) continue; let ok = false, vk = 1; for (const [a, b, r, k] of f.vols()) { const x = clamp((p.y - a.y) / Math.max(.01, b.y - a.y)), cx = lerp(a.x, b.x, x), cz = lerp(a.z, b.z, x); if (Math.hypot(cx - p.x, cz - p.z) < o.r + r && Math.min(a.y, b.y) - r < p.y + h && Math.max(a.y, b.y) + r > p.y - .9) { ok = true; vk = Math.max(vk, k); break; } } if (!ok) continue; if (o.tag !== undefined) this.tags.get(o.tag).add(f); const i = { ...o, from: p, at: f.center(V(), .55), dir: Math.atan2(f.pos.x - p.x, f.pos.z - p.z), mul: (o.mul ?? 1) * vk, parry: o.parry ?? false, area: o.area ?? true }; const r = f.hurt(i); if (r !== 'none' && r !== 'dodge') { n++; o.src?.onhit?.(f, i, r); o.onhit?.(f, i, r); } } return n; }
  warn(p, r, t, col = '#ff5030') { this.fx.decals.add(p.x, p.y, p.z, r * .55, { r1: r, life: t + .06, kind: 0, col, k: 1.5 }); }
  stop(t) { this.hs = Math.max(this.hs, t); }
  slow(k, t) { this.slowK = k; this.slowT = t; }
  shakeBy(k) { this.fx.kick(k); }
  perfect(p) { this.stat('perfect'); this.au.play('perfect', .6); this.fx.glint(p.center(V()), '#fff3cf', 3, .3); p.stam = Math.min(p.stMax, p.stam + 14); if (p.tal('slow', 0)) { this.slow(.3, 1.1); } else this.slow(.55, .22); this.ui.flash('perfect'); }
  splash(p, s = 1) { if (this.void) { this.st.vd.ripple(p.x, p.z, s); return; } const y = this.col.water(p.x, p.z); for (let i = 0; i < 6; i++) { const a = rnd(TAU); this.fx.parts.add(p.x + Math.cos(a) * .25, y + .03, p.z + Math.sin(a) * .25, Math.cos(a) * rnd(.6, 1.6) * s, rnd(1.2, 2.8) * s, Math.sin(a) * rnd(.6, 1.6) * s, { size: .05 * s, size1: .02, life: .5, col: '#d8ecf4', k: 1, grav: 9, type: 1, alpha: .5, lit: true }); } this.st.water.ripple?.(p.x, p.z, s); }
  stat(k) { const s = this.save.d.stat ||= {}; s[k] = (s[k] || 0) + 1; }
  // ---- deaths and rewards
  slain(f, i) { const d = this.save.d; d.kills++; const n = Math.round((f.gold || 0) * this.pl.tal('gold', 1)); if (n) this.gain(n, f); if (this.pl.lock === f && !f.boss) { } f.s.onkill?.(f); this.pop?.loot(f); this.hook('slain', f); if (f.boss) f.fallen?.(); }
  gain(n, f) { const d = this.save.d; if (f) { const c = f.center(V(), .5), P = this.pl; const k = clamp(Math.round(4 + n / 40), 5, 26); for (let j = 0; j < k; j++) { const s = { p: c.clone().add(V(rnd(-.4, .4), rnd(-.3, .5), rnd(-.4, .4))), v: V(rnd(-2, 2), rnd(1.5, 4), rnd(-2, 2)), t: 0, w: rnd(.25, .6) }; this.motes ||= []; this.motes.push(s); } } this.fx.after(f ? .9 : 0, () => { d.sparks += n; this.ui.sparks(n); this.au.play('sparks', .35); }); }
  moteTick(dt) { const L = this.motes; if (!L?.length) return; const c = this.pl.center(t1, .6); let n = 0; for (const s of L) { s.t += dt; if (s.t > s.w) { t2.subVectors(c, s.p); const d = t2.length(); if (d < .5 || s.t > 3) continue; s.v.lerp(t2.multiplyScalar(Math.min(26, 7 + s.t * 12) / d), 1 - Math.exp(-dt * 7)); } else s.v.y -= 5 * dt; s.p.addScaledVector(s.v, dt); this.fx.parts.add(s.p.x, s.p.y, s.p.z, 0, 0, 0, { size: .085, life: .22, col: '#ffd27a', k: 5, type: 2 }); L[n++] = s; } L.length = n; }
  hook(k, ...a) { for (const h of this.hooks) h[k]?.(...a); }
  died(i) { const d = this.save.d; d.deaths++; this.free = false; this.au.duck?.(); const P = this.pl; const drop = d.sparks, q = this.void ? this.lip() : P.safe; d.drop = drop > 0 ? { x: q.x, y: q.y, z: q.z, n: drop } : d.drop; if (drop > 0) d.sparks = 0; this.save.write(); this.ui.died(this.boss && levelOf(d.attr) < (READY[this.boss.id] || 0) ? 'הקרב הזה יחכה. אפשר להתחזק במקום אחר ולחזור' : drop > 0 && d.deaths < 5 ? this.void ? 'הניצוצות מחכים ליד הסדק' : 'הניצוצות נשארו במקום הנפילה, ומחכים שם' : ''); this.au.play('death', .9); this.fx.after(4.4, () => this.respawn()); this.hook('died', i); }
  /** the ground in front of the crack: what is lost inside waits out here */
  lip() { const c = this.st.portals.find(p => p.id === 'crack'); return { x: c.p.x, y: c.p.y - c.r, z: c.p.z + 2.8 }; }
  async respawn() { await this.ui.fade(1, .7); if (this.gone) return; const P = this.pl; this.endBoss(true); this.letGo(); if (this.void) await this.st.vd.leave(this); P.dead = false; P.st = 'free'; P.rig.stop(undefined, .01); P.stance(); P.stats(true); this.rest(true); const b = this.pop.bud(this.save.d.last || 'bud_start'); this.warp(b.x, b.z, b.yaw, b.y); this.ui.hud(); this.ui.sparks(0); this.free = true; await this.ui.fade(0, 1); }
  fellOut() { const P = this.pl; if (this.falling || P.dead) return; this.falling = true; P.hp -= P.hpMax * .28; if (P.hp <= 0) { P.pos.copy(P.safe); this.falling = false; P.die({}); return; } this.ui.fade(1, .25).then(() => { P.pos.copy(P.safe); P.vy = 0; P.vel.set(0, 0, 0); P.fall0 = P.pos.y; P.ground = true; if (P.st === 'jump') P.to('free'); P.rig.stop('all', .05); this.cam.first = true; this.falling = false; this.ui.hud(); this.ui.fade(0, .5); }); }
  /** put the player somewhere and settle the camera and the light */
  warp(x, z, yaw = 0, y) { const P = this.pl; if (P.mount) P.dismount(true); P.pos.set(x, y ?? this.col.ground(x, z, 900, .5, .2), z); P.warped?.(); P.vel.set(0, 0, 0); P.kv.set(0, 0, 0); P.vy = 0; P.fall0 = P.pos.y; P.ground = true; P.yaw = P.wish = yaw; P.safe.copy(P.pos); P.rig.pos.copy(P.pos); P.rig.reset(); this.cam.yaw = yaw; this.cam.pitch = .16; this.cam.first = true; this.g.farDirty = true; this.g.rest(4000); const r = this.regionOf(P.pos); this.region = r; if (!this.void) this.st.setRegion(r, 0); this.ui.region(r, true); this.au.region?.(r); this.sh.clear(1); this.hook('region', r, true); }
  regionOf(p) { return this.void ? 'rv' : this.st.regionAt(p.x, p.z); }
  /** refill, heal, and bring the lesser enemies back */
  refill() { const P = this.pl, f = this.save.d.flask; f.r = f.mr; f.b = f.mb; P.hp = P.hpMax; P.fp = P.fpMax; P.stam = P.stMax; P.status.burn = P.status.frost = 0; P.stT.burn = 0; P.slowT = 0; this.ui.hud(); }
  rest(quiet) { this.refill(); (this.save.d.sp ||= {}).used = 0; for (const s of this.spirits) if (!s.dead) { s.hp = s.hpMax; if (!quiet && !s.hidden) s.light(12); } this.keepSpirits(); this.tokens.clear(); this.sh.clear(); this.pop?.reset(); this.save.write(); this.ui.hud(); }
  endBoss(lost) { const b = this.boss; if (!b) return; this.boss = null; this.arena = null; this.ui.boss(null); this.au.music?.(null); if (lost) { b.leave?.(); b.dispose(); this.foes = this.foes.filter(f => f !== b && !f.minion); this.sh.clear(1); } }
  // ---- each frame
  update(raw) {
    const g = this.g, P = this.pl; raw = Math.min(raw, .05); let k = 1; if (this.hs > 0) { this.hs -= raw; k = .06; } else if (this.slowT > 0) { this.slowT -= raw; k = lerp(1, this.slowK, clamp(this.slowT * 5)); } if (this.paused) k = 0; const dt = raw * k; this.time += dt; this.dt = dt; this.save.d.time += dt; this.inp.update(raw); this.cine?.tick(raw);
    const lk = this.inp.takeLook(); if (this.free && !this.cam.shot) { if (P.lock) { this.fl = (this.fl || 0) * Math.exp(-raw * 9) + lk.x; if (Math.abs(this.fl) > .42) { P.nextLock(Math.sign(this.fl)); this.fl = -this.fl * .1; } } else this.cam.look(lk.x, lk.y); } if (this.free) { if (this.inp.take('lock')) P.toggleLock(); if (this.inp.take('nextS')) P.nextSpell(); }
    if (dt > 0) { P.update(dt); let act = 0; for (let i = 0; i < this.foes.length; i++) { const f = this.foes[i]; if (f.gone) continue; /* put away since the last frame */ try { f.update(dt); } catch (e) { note(e); f.co = null; if ((f.bad = (f.bad || 0) + 1) > 6 && !f.boss) f.gone = true; } if (f.aggro && !f.dead) act++; } this.foes = this.foes.filter(f => !f.gone); for (const n of this.npcs) try { n.update?.(dt); } catch (e) { note(e); n.co = null; } if (this.spirits.some(s => s.gone)) { this.spirits = this.spirits.filter(s => !s.gone); this.npcs = this.npcs.filter(s => !s.gone); } const near = this.foes.filter(f => !f.dead && f.solid && !f.asleep && f.ready && f.dist(P.pos) < 40); for (let i = 0; i < near.length; i++) { for (let j = i + 1; j < near.length; j++) near[i].crowd(near[j]); if (P.st !== 'roll' || near[i].giant || near[i].boss) near[i].crowd(P); } for (const s of this.spirits) if (!s.hidden && !s.dead && s.ready) { for (const f of near) s.crowd(f); for (const q of this.spirits) if (q !== s && !q.hidden) s.crowd(q); s.yieldTo(P); } this.danger = act > 0; this.sh.update(dt); this.moteTick(dt); this.pop?.update(dt); this.story?.update(dt); if (this.arena) this.arenaTick(dt); }
    else if (this.paused && this.calm) { for (const n of this.npcs) if (!n.sp) n.update?.(raw); else if (!n.hidden && n.rig) { n.rig.loco.sp = damp(n.rig.loco.sp, 0, 6, raw); n.rig.update(raw); } for (const b of this.pop?.buds || []) if (b.m) b.update(raw, b.d); }
    const r = this.regionOf(P.pos); if (r !== this.region) { this.rT = (this.rT || 0) + raw; if (this.rT > .8) { this.region = r; this.rT = 0; this.g.rest(3500); this.st.setRegion(r, 5); if (!this.cut) this.ui.region(r); this.au.region?.(r); this.hook('region', r); } } else this.rT = 0;
    this.camTick(raw, dt); for (const s of this.spirits) s.veil(raw); const p = g.post; p.hurt = damp(p.hurt, P.hp < P.hpMax * .25 && !P.dead ? .28 + Math.sin(this.time * 5) * .08 : 0, 3, raw); p.flash = damp(p.flash, 0, 7, raw); p.warp = damp(p.warp, 0, 1.6, raw); p.desat = damp(p.desat, P.dead ? .8 : 0, 1.4, raw); if ((this.saveT += raw) > 25 && !this.danger && !this.cut && P.ground && !P.dead && !this.boss && !this.void && this.free) { this.saveT = 0; this.save.d.pos = [P.safe.x, P.safe.y, P.safe.z, P.yaw]; this.save.write(); }
    const vk = this.paused ? (this.calm ? 1 : 0) : this.hs > 0 ? .3 : k; this.vt += raw * vk; this.st.update(raw * vk, this.vt, g.focus.copy(this.look || P.pos)); this.ui.update(raw);
  }
  /** take everything this game put into the world out again */
  dispose() { this.gone = true; this.free = false; for (const f of this.foes) { f.pair?.dispose?.(); f.dispose?.(); } this.foes.length = 0; this.story?.dispose(); for (const s of this.spirits) s.dispose(); this.spirits.length = 0; this.npcs.length = 0; this.sh.clear(); this.pop?.dispose(); this.pl.gone(); this.ui.boss(null); this.ui.quest(null); this.ui.hint(null); this.ui.hush(); this.cam.stop(); this.g.shake = 0; this.fx.clear(); }
  camTick(raw, dt) { const P = this.pl, c = this.cam, L = P.lock; this.g.shake = this.fx.shake; const o = { h: P.mount ? 2.35 : 1.58, dist: P.mount ? 6.4 : this.boss?.camD ?? 4.4, speed: Math.hypot(P.vel.x, P.vel.z), air: !P.ground, side: P.st === 'draw' ? .8 : P.streaming ? .95 : P.mount ? 0 : .42, dir: P.yaw, fov: P.st === 'draw' ? -8 : 0 }; if (P.mount) o.dir = P.yaw; if (L && !L.dead && !L.hidden) { o.lock = L.center(this._lk ||= V(), L.lockK ?? .6); o.lockSize = L.giant || L.boss ? Math.max(0, L.h / 2.2 - .6) : 0; } if (P.st === 'sit') { o.dist = 3.6; o.h = 1.1; } c.update(raw, P.pos, o); }
  arenaTick(dt) { const A = this.arena, P = this.pl; const dx = P.pos.x - A.x, dz = P.pos.z - A.z, d = Math.hypot(dx, dz); if (d > A.r - .4) { const k = (A.r - .4) / d; P.pos.x = A.x + dx * k; P.pos.z = A.z + dz * k; } }
}
