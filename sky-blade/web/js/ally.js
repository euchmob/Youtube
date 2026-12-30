// Those who went before and ask to stand once more. A spirit answers one call between rests, walks beside the hero and fights until it falls.
import { V, TAU, clamp, damp, rnd, pick } from './core.js';
import { Foe, Pack, KINDS } from './enemy.js';
import { SHADE, SPIR, loadChar } from './rig.js';
import { loadBeast } from './beast.js';
import { atkSum, levelOf } from './data.js';
const t1 = V(), look = { alpha: 1, frag: SPIR + SHADE };
/** who answers: the figure, how many, health and blows next to the hero's own, and what they say */
export const SPIRITS = {
  gate: { k: 'sp_gate', q: 1, hp: 1.5, atk: .62, hurry: .5, col: '#8fbcff', on: ['השער פתוח. אני אחריכם.', 'עמדתי שם שבע שנים. עוד קצת לא יזיק.', 'המגן שלי לפניכם.'], off: 'תשאירו את השער פתוח.', at: { roam: 'המפקד. באתי להחליף אותך במשמרת.' } },
  wolves: { k: 'sp_wolf', q: 2, hp: .55, atk: .36, hurry: 1.4, col: '#a6c4f2' },
  pupil: { k: 'sp_pupil', q: 1, hp: .75, atk: .95, hurry: 1.1, col: '#a28eff', on: ['אני עוד זוכרת שלושה כוכבים בעל פה.', 'הם סתם מתביישים. אני אגיד להם לצאת.', 'רק לא לספר למורה שפחדתי.'], off: 'תגידו למורה שהם יצאו.', at: { layla: 'תראי כמה כוכבים! את מכירה אותם?' } },
  knight: { k: 'sp_knight', q: 1, hp: 1.15, atk: .85, hurry: .3, col: '#ffb55e', on: ['הקסדה קצת חרוכה. סיפור ארוך.', 'מכות איטיות, אבל אף אחד לא ביקש שנייה.', 'קדימה. לאט ובטוח.'], off: 'מישהו צריך לדאוג לו.', at: { dragon: 'רֶשֶׁף! שוב גדלת לי מהקסדה.' } },
};
Object.assign(KINDS, {
  sp_gate: { n: 'שומר השער', rigs: ['guard'], arms: [['oath', 's_kite']], ms: 'sword', hp: 100, atk: 10, poise: 60, gold: 0, walk: 1.8, run: 6.2, guard: .5 },
  sp_wolf: { n: 'זאב כסף', beast: 'snowwolf', scale: 1.16, hp: 100, atk: 10, poise: 14, gold: 0, walk: 1.6, run: 7.8, r: .44, h: 1.15 },
  sp_pupil: { n: 'התלמידה', rigs: ['star_f'], arms: [['staff']], ms: 'sword', idle: 'stidle', hp: 100, atk: 10, poise: 16, gold: 0, walk: 1.7, run: 5.8, ranged: 'mirror', keep: 9, scale: .93 },
  sp_knight: { n: 'האביר מהמבצר', rigs: ['dawn_m'], arms: [['flamberge']], ms: 'great', idle: 'gidle', hp: 100, atk: 10, poise: 80, gold: 0, walk: 1.7, run: 5.6, scale: 1.05 },
});
const spirit = Base => class extends Base {
  constructor(G, id, i = 0) {
    const S = SPIRITS[id], P = G.pl; super(G, S.k, { x: P.pos.x, z: P.pos.z, y: P.pos.y + 2, yaw: P.yaw, still: true, land: 'r1' }); this.S = S; this.sp = id; this.team = 0; this.ally = true; this.back = true; this.side = i % 2 ? -1 : 1; this.k = 0; this.hidden = true; this.climb = 1.6; this.wade = 1.65; this.stRes = .35; this.vl = 1;
    this.hpMax = Math.round((P.hpMax * .9 + 100) * S.hp); this.hp = this.hpMax; this.atk = Math.max(10, atkSum(P.atk) * S.atk * (.95 + levelOf(P.d.attr) * .009)); this.look = { ...look, glow: S.col, spirit: S.col }; this.armLook = { col: S.col };
  }
  async build() { await super.build(); const u = this.rig.mat.uniforms; u.uDis.value = 1; u.uDisC.value.set(.5, .95, 2.3); u.uSpir.value.set(1, 0, 1.15 / (this.h * .42)); this.sp3 = u.uSpir.value; this.rig.show(false); return this; }
  // ---- whom to go for: only those already awake
  sense(dt) {
    const G = this.G, P = G.pl, T = this.tgt, ok = T && !T.dead && !T.gone && !T.hidden; if ((this.eyeT = (this.eyeT || 0) - dt) > 0 && (ok || !this.aggro)) return; this.eyeT = .3; let best = null, bs = 1e9;
    if (this.dist(P.pos) < 26) for (const f of G.foes) { if (f.dead || f.gone || f.hidden || f.asleep || !f.ready || f.sleeping || !f.aggro) continue; const h = f.dist(P.pos); if (h > 24 || Math.abs(f.pos.y - this.pos.y) > 9) continue; const s = f.dist(this.pos) + h * .4 - (f === P.lock ? 4 : 0) - (f === T ? 2.5 : 0) - (f.tgt === this ? 2 : 0); if (s < bs) { bs = s; best = f; } }
    if (best) { this.tgt = best; if (!this.aggro) { this.aggro = true; this.co = null; this.rest = rnd(.1, .6); } } else if (this.aggro) this.calm();
  }
  alert() { } shout() { } pick() { } token() { return true; }
  calm() { this.aggro = false; this.tgt = null; this.co = null; this.wf = null; this.raise?.(false); }
  raise(on) { if (this.rig?.play && this.shieldW) super.raise(on); }
  // ---- beside the hero while nothing happens
  *idle() {
    const P = this.G.pl; let away = 0; this.going = false; while (!this.aggro) {
      const h = this.dist(P.pos), a = P.yaw + this.side * (P.sneak ? 2.5 : 1.45), R = P.sneak ? 2.5 : 2.1, sp = Math.hypot(P.vel.x, P.vel.z); t1.set(P.pos.x + Math.sin(a) * R, 0, P.pos.z + Math.cos(a) * R); const d = Math.hypot(t1.x - this.pos.x, t1.z - this.pos.z);
      if (this.going ? d > .7 : h > 3.4 || d > 3.3) { this.going = true; this.goto(t1, clamp(sp + (d - 1.2) * 1.2, 1.5, h > 8 ? 8.8 : 7.6)); } else { this.going = false; this.stuck = 0; if (sp < .4) this.faceTo(P.yaw + this.side * -.15, 2.5); }
      away = h > 25 || this.stuck > 1.6 && h > 4.5 || Math.abs(P.pos.y - this.pos.y) > 3.4 && P.ground ? away + this.dt : 0; if (away > (h > 25 ? .2 : 1.6)) { this.again(); away = 0; } yield;
    }
  }
  /** go out here and come back beside the hero */
  again() { this.k = 0; this.hidden = true; }
  place() {
    const G = this.G, P = G.pl, w = this.col, c = G.cam.yaw, q = V(); let best = null; for (const r of [2.1, 2.9, 1.4]) for (const a of [1.35, 1.8, .9, 2.4, .4, 2.9]) for (const s of [this.side, -this.side]) { if (best) break; const y = c + a * s, x = P.pos.x + Math.sin(y) * r, z = P.pos.z + Math.cos(y) * r, g = w.ground(x, z, P.pos.y + .9, 1, .2); if (Math.abs(g - P.pos.y) > 1.1 || w.water(x, z) - g > 1.3) continue; q.set(x, g, z); w.push(q, this.r, Math.min(this.h, 1.8), .5); if (Math.hypot(q.x - x, q.z - z) > .25 || !G.clearLine(P, { pos: q, h: 1.6, r: .3 }) || G.spirits.some(f => f !== this && !f.hidden && f.dist(q) < .9)) continue; best = q.clone(); }
    this.pos.copy(best || P.pos); this.vy = 0; this.ground = true; this.fall0 = this.pos.y; this.vel.set(0, 0, 0); this.kv.set(0, 0, 0); this.yaw = P.yaw; this.stuck = 0; this.endMove(true); this.calm(); this.rig.stop(undefined, .01); if (this.idleClip) this.rig.play(this.idleClip, { mask: 'arms', loop: true, fade: 0 }); this.rig.pos.copy(this.pos); this.rig.yaw = this.yaw; this.rig.reset();
  }
  light(n = 26) { const G = this.G, p = this.pos; G.fx.decals.add(p.x, p.y, p.z, 1.3, { kind: 1, life: 1.6, col: this.S.col, k: 1.3, rot: rnd(6) }); G.fx.light(p.x, p.y + 1, p.z, this.S.col, 1.8, 1.2, { i: 6, r: 9 }); for (let i = 0; i < n; i++) { const a = rnd(TAU), r = rnd(.1, .9); G.fx.parts.add(p.x + Math.cos(a) * r, p.y + rnd(0, 1.5), p.z + Math.sin(a) * r, Math.cos(a + 1.6) * .3, rnd(.5, 2), Math.sin(a + 1.6) * .3, { size: rnd(.03, .07), life: rnd(.7, 1.6), col: this.S.col, k: 4.5, type: 2, fadeIn: .2 }); } }
  // ---- each frame
  update(dt) {
    const G = this.G, P = G.pl; if (!this.ready || !this.sp3) return; const u = this.rig.mat.uniforms.uDis, end = this.dead || this.over;
    if (end || G.cut || P.mount || P.dead) { if (this.k > 0) { this.dt = dt; this.k = Math.max(0, this.k - dt * (this.dead ? (this.deadT += dt) > .9 ? .8 : 0 : 3)); u.value = 1 - this.k; if (this.dead) this.physics(dt); this.rig.pos.copy(this.pos); this.rig.update(dt); if (rnd() < dt * 40) this.mote(1.6); } if (this.k <= 0) { if (end) return this.dispose(); if (!this.hidden) { this.hidden = true; this.rig.show(false); this.endMove(true); this.calm(); } } return; }
    if (this.k < 1) { if (this.k <= 0) { this.hidden = true; this.place(); this.rig.show(true); this.hidden = false; this.light(); if (this.born) { this.born = false; this.hello(); } } this.k = Math.min(1, this.k + dt * 1.25); } u.value = this.k < 1 ? 1 - this.k : 0; if (this.pos.y < -20 || P.pos.y - this.pos.y > 30 || this.dist(P.pos) > 42) return this.again(); if (rnd() < dt * 5) this.mote(.7); this.rest -= dt * (this.S.hurry || 0); super.update(dt);
  }
  mote(v) { const p = this.pos, a = rnd(TAU), r = this.r * rnd(.6, 1.3); this.G.fx.parts.add(p.x + Math.cos(a) * r, p.y + rnd(.1, this.h * .9), p.z + Math.sin(a) * r, 0, rnd(.2, .7) * v, 0, { size: rnd(.03, .055), life: rnd(.8, 1.7), col: this.S.col, k: 3.6, type: 2, fadeIn: .25 }); }
  show(dt) { this.sp3.y = damp(this.sp3.y || this.pos.y, this.pos.y, 14, dt); super.show(dt, this.aggro && this.tgt ? Math.min(25, this.dist(this.tgt.pos)) : 20); }
  /** never between the eye and the hero */
  veil(dt) { if (this.hidden || !this.rig) return; const e = this.G.cam.eye, h = this.G.pl.pos, p = this.pos, x = h.x - e.x, z = h.z - e.z, L = Math.hypot(x, z) || 1, u = ((p.x - e.x) * x + (p.z - e.z) * z) / (L * L), d = Math.abs((p.x - e.x) * z - (p.z - e.z) * x) / L, no = u > -.1 && u < .93 && d < this.r + .5 && this.h > 1.4 || Math.hypot(p.x - e.x, p.z - e.z) < 1.2 + this.r; this.vl = damp(this.vl, no ? .14 : 1, 9, dt); this.rig.mat.uniforms.uFade.value = this.vl > .99 ? 1 : this.vl; }
  /** steps aside for the hero */
  yieldTo(P) { const x = this.pos.x - P.pos.x, z = this.pos.z - P.pos.z, R = this.r + P.r + .1, d = Math.hypot(x, z); if (d < R && Math.abs(this.pos.y - P.pos.y) < 1.6) { const k = (R - d) / Math.max(d, .01); this.shift(x * k, z * k); } }
  // ---- being hit, and the end
  hurt(i) { if (this.hidden || this.k < .6) return 'none'; const s = i.src; if (!this.aggro && s?.team === 1 && !s.dead) { this.tgt = s; this.aggro = true; this.co = null; } return super.hurt(i); }
  wdmg(i, k) { let n = 0; for (const e in i.dmg) n += i.dmg[e] * (1 - (this.res[e] || 0)); n = Math.max(1, Math.round(n * (i.mul ?? 1) * k * .6 * this.G.diff)); this.hp -= n; this._ut = 3.6; if (this.hp <= 0) this.die(i); else this.G.keepSpirits(); return n; }
  onhp() { this._ut = 3.6; }
  die() { if (this.dead) return; const G = this.G; this.dead = true; this.hp = 0; this.deadT = 0; this.endMove(true); this.solid = false; this.broken = 0; this.rig.stop('upper', .1); this.rig.play('death', { mask: 'all', fade: .12, hold: true, speed: 1.1 }); G.au.at('ghost', this.pos, .7, .75); if (this.S.off && !G.boss) G.ui.speech(this.name, this.S.off); G.keepSpirits(); }
  hello() { const G = this.G, L = this.S.on; if (this.side < 0) return; if (!L) { G.au.at('growl', this.pos, .5, 1.25); return; } G.ui.speech(this.name, pick(L)); }
};
const Walker = spirit(Foe), Runner = spirit(Pack);
/** fetch the bodies of those who may be called, so that a call is answered at once */
export function prep(G) { for (const k of G.save.d.eq.spells) { const K = KINDS[SPIRITS[k]?.k]; if (K) (K.beast ? loadBeast(K.beast, true) : loadChar(K.rigs[0], true)).catch(() => { }); } }
/** why a call would not be answered now, or null */
export function deaf(G, id) { if (G.pl.mount) return 'לרוחות קוראים ברגל'; const L = G.spirits.filter(s => !s.dead); if (L.some(s => s.sp === id)) return L.length > 1 ? 'הם כבר לצידך' : 'כבר לצידך'; return G.save.d.sp?.used ? 'הקריאה כבר נענתה. היא חוזרת אחרי מנוחה ליד ניצן' : null; }
/** bring them; o: {hp, q, quiet} when they were already here before the game was closed */
export function call(G, id, o = {}) {
  const S = SPIRITS[id]; if (!S) return; for (const s of G.spirits) s.over = true; const C = KINDS[S.k].beast ? Runner : Walker; for (let i = 0; i < (o.q ?? S.q); i++) { const s = new C(G, id, i); s.born = !o.quiet; if (o.hp) s.hp = Math.max(1, Math.round(s.hpMax * o.hp)); G.spirits.push(s); G.npcs.push(s); s.build().then(() => { if (G.gone) s.dispose(); }).catch(e => { console.warn(e); s.gone = true; }); } G.save.d.sp = { id, used: 1, q: o.q ?? S.q, hp: o.hp ?? 1 };
}
