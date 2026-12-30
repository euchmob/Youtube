// The tale itself: who stands where, what they say and when, errands, rests, journeys and what the fallen leave behind.
import { V, TAU, clamp, ss, dampA, rnd, pick } from './core.js';
import { Npc } from './npc.js';
import { Cine } from './cine.js';
import { give } from './pop.js';
import { prep } from './ally.js';
import { BOSS } from './places.js';
import { BOSSES } from './bosses.js';
import { SHOP, STARSHOP, REGIONS, levelOf, levelCost } from './data.js';
import { MOTE } from './world.js';
import { hintFor } from './hints.js';
import { SH, TU, NA, YO, KO, IM, BL } from './script.js';
import * as scenes from './scenes.js';
export const FOUR = ['roam', 'sahar', 'dragon', 'eitan'];
const SHARD = { roam: '#8fd0ff', sahar: '#cfe2ff', dragon: '#ff9a4a', eitan: '#9fe4ff', king: '#ffd98a', layla: '#b9a0ff' };
const step = (q, k, n) => { const i = (q[k] || 0) % n; q[k] = (q[k] || 0) + 1; return i; };
/** echoes who would rather come along */
const ASK = { e3: ['gate', 'הייתי השומר של השער הזה. אם אתם נכנסים אליו, קראו לי. הפעם הוא לא יישאר לבד.'], e6: ['pupil', 'אתם הולכים רחוק? קחו אותי. אני קטנה, אבל אני פוגעת בול.'], e10: ['knight', 'אם אתם עולים אליו, אני בא. מישהו צריך להגיד לו שאני לא כועס.'] };
export class Story {
  constructor(G, ui) {
    this.G = G; this.ui = ui; this.cine = G.cine = new Cine(G, ui); this.n = {}; this.busy = false; this.tk = .5; this.at = null; const S = G.st.spots, q = this.q; if (q.yo >= 3) this.monk = true;
    for (const [id, at] of [['shachar', S.shachar], ['tuval', S.smith], ['nachum', S.merchant], ['yotam', this.monk ? S.yotam2 : S.yotam1], ['kochava', S.kochava], ['ima', S.ima]]) { if (id === 'yotam' && q.yo >= 5) continue; const n = this.n[id] = new Npc(G, id, at); G.npcs.push(n); }
    this.n.tuval.anvil = V(77.6, this.n.tuval.pos.y + 1, 508.8); if (this.n.yotam) this.n.yotam.quiet = !!this.monk;
    G.hooks.push({ region: r => this.land(r), bossDown: (id, B, b) => this.down(id, B, b), fight: id => { this.hintNow = null; this.ui.hint(null); const s = G.spirits.find(q => !q.dead && q.S.at?.[id]); if (s) G.fx.after(2.4, () => !G.gone && !s.dead && !s.gone && G.ui.speech(s.name, s.S.at[id], 4.2)); } });
    G.st.portals.forEach(p => { p.on = p.k = p.id === 'south' ? +!!this.f.city : +(!!this.d.dead.king && !this.f.ended); }); scenes.world(this, this.f.ended);
  }
  get d() { return this.G.save.d; }
  get f() { return this.G.save.d.flags; }
  get q() { return this.G.save.d.q; }
  name(id) { return id === 'shachar' && !this.f.sh1 ? '???' : this.n[id].n; }
  fallen() { return FOUR.filter(k => this.d.dead[k]).length + (this.d.dead.king ? 1 : 0); }
  // ------------------------------------------------------------------ every moment
  update(dt) {
    const G = this.G, P = G.pl; if (this.tn && !P.mv) P.yaw = P.wish = dampA(P.yaw, P.angTo(this.tn.pos), 7, dt); if ((this.tk -= dt) > 0) return; this.tk = .25; if (this.busy || this.cine.on || G.void || !G.free) { if (this.hintNow) { this.hintNow = null; this.ui.hint(null); } return; }
    const s = this.n.shachar, f = this.f, q = this.q; this.follow(); this.move(); const calm = !P.mount && !G.danger && !G.boss && P.ground && !P.mv && P.st === 'free', p = this.pend(); s.mark = !!p && !!f.sh1; if (calm && s.rig && (p === 'first' && s.d < 7.5 || p === 'four' && s.d < 9)) { this.speak('shachar'); return; }
    if (q.yo === 1) { const L = G.pop.slain; let n = 0; for (let i = 0; i < 6; i++) if (L.has('camp' + i)) n++; if (L.has('camp6') && n > 3) { q.yo = 2; this.ui.toast('המחנה נפל. יותם ירצה לשמוע על זה', 4); G.au.play('found', .6); G.save.write(); } }
    const y = this.n.yotam; if (y) y.mark = !q.yo || q.yo === 2 || !!this.monk && (q.yo === 3 || !!this.d.items.letter); this.n.kochava.mark = !q.ko || !!this.d.dead.sahar && !q.koS; this.n.ima.mark = !q.im || q.im === 1 && !!this.d.items.horn; this.n.tuval.mark = !q.tu || this.fallen() >= 3 && !q.tuH || q.yo >= 5 && !q.tuR; this.n.nachum.mark = !q.na;
    const g = this.goal().short; if (g !== this.gs) { const first = this.gs === undefined; this.gs = g; this.gt = first ? 14 : 11; this.gw = first ? 3 : 1.2; } if (this.gt > 0) { if (this.gw > 0) this.gw -= .25; else { this.gt -= .25; this.ui.quest(this.gt > 0 && !G.boss ? g : null); } } this.hint();
  }
  hint() { const h = this.ui.ttl > 0 ? null : hintFor(this); if (h === this.hintNow) return; this.hintNow = h; this.ui.hint(h ? h.html : null); }
  /** Shachar waits beside the nearest open bud, and only moves while nobody looks */
  follow(force) { const G = this.G, s = this.n.shachar, d = this.d, P = G.pl.pos; if (s.goal || G.void) return; let best = null, bd = 78; for (const b of G.pop.buds) if (d.buds.includes(b.id)) { const D = Math.hypot(P.x - b.pos.x, P.z - b.pos.z); if (D < bd) { bd = D; best = b; } } if (!best || this.at === best.id || !force && s.d < 45) return; this.at = best.id; s.put(this.spot(best)); }
  spot(b, R = 2.3, near = 1) { const c = this.G.col, p = b.pos, s = b.seat(), a0 = Math.atan2(s.x - p.x, s.z - p.z); for (const da of near ? [1.3, -1.3, 1.8, -1.8, 1, -1, 2.4, -2.4, Math.PI] : [2.6, -2.6, Math.PI, 2, -2, 1.5, -1.5]) { const a = a0 + da, x = p.x + Math.sin(a) * R, z = p.z + Math.cos(a) * R, y = c.ground(x, z, p.y + .9, .7, .2), q = { x, y, z }; if (Math.abs(y - p.y) > (near ? .6 : 1.3) || c.push(q, .42, 1.4) && Math.hypot(q.x - x, q.z - z) > .06) continue; if (!near && c.cast(V(p.x, p.y + .9, p.z), V(Math.sin(a), 0, Math.cos(a)), R, .3) < R - .5) continue; return { x, y, z, yaw: Math.atan2(s.x - x, s.z - z) }; } return near ? { x: p.x - Math.sin(a0) * R, y: p.y, z: p.z - Math.cos(a0) * R, yaw: a0 } : null; }
  /** Yotam leaves for the mountains once nobody is around to see it */
  move(force) { const y = this.n.yotam; if (!y || !(this.q.yo >= 3) || this.monk || !force && y.d < 60) return; this.monk = true; y.quiet = true; y.put(this.G.st.spots.yotam2); }
  land(r) { const G = this.G; G.pop.cast(r); if (this.f.ended && r !== 'rv') G.fx.motes.set({ forge: MOTE[r], free: 'star', dawn: 'gold' }[this.f.ended], G.g.q.grass); }
  // ------------------------------------------------------------------ what the use button offers
  near(add) { const G = this.G; if (G.pl.mount || G.danger || this.busy) return; for (const id in this.n) { const n = this.n[id]; if (n.hide || n.goal || n.d > 7) continue; add(n.pos, n.K.r, id === 'shachar' && !this.f.sh1 ? 'לדבר עם הילדה' : 'לדבר עם ' + n.n, () => this.speak(id), n.mark ? -1.5 : 0); /* whoever has news comes before the bud beside them */ } }
  /** close shot over the hero's shoulder; the words stay clear of the face */
  face(n, menu) {
    const G = this.G, P = G.pl, s = Math.max(1, n.K.h / 1.62), h = n.head(V()), a = n.angTo(P.pos); let best = null; for (const da of [.5, -.5, .8, -.8, .25, -.25]) { const y = a + da, D = G.col.cast(h, V(Math.sin(y), .03, Math.cos(y)), 2.4 * s, .16), w = Math.min(D, 2.2 * s) - Math.abs(Math.abs(da) - .5) * .5; if (!best || w > best[0] + .01) best = [w, da, D]; }
    const da = best[1], D = clamp(best[2] - .25, .95 * s, 1.95 * s), q = h.clone(); let lt = 0; G.cam.play({ in: .5, f: (t, e, b) => { n.head(b); q.lerp(b, 1 - Math.exp(-(t - lt) * 5)); lt = t; const port = innerHeight > innerWidth, fov = port ? 48 : 36, y = a + da + Math.sin(t * .21) * .05, R = D * (1 - .06 * ss(0, 18, t)); e.set(q.x + Math.sin(y) * R, q.y + .05 * s, q.z + Math.cos(y) * R); if (menu) { const tn = Math.tan(fov * Math.PI / 360) * R, k = port ? 0 : -tn * innerWidth / innerHeight * .6, up = port ? -tn * .52 : -tn * .1; const rx = -Math.cos(y) * k, rz = Math.sin(y) * k; e.x += rx; e.z += rz; e.y += up; b.set(q.x + rx, q.y + up, q.z + rz); return fov; } const dn = R * Math.tan(fov * Math.PI / 360) * (port ? .16 : .30); b.set(q.x, q.y - dn, q.z); e.y -= dn * .35; return fov; } });
  }
  async speak(id) {
    const G = this.G, T = G.talk, n = this.n[id], P = G.pl; if (this.busy || !n) return; this.busy = true; this.after = null; P.lock = null; P.sprint = false; P.bare(false); this.ui.hint(null); T.open(); G.cut = true; this.tn = n; n.talking(true); n.mark = false; this.face(n); G.au.play('ui', .4);
    try { await this['s_' + id](n); } catch (e) { console.error('talk', e); } n.talking(false); this.tn = null; P.bare(true); T.close(); G.cut = false; G.cam.stop(); G.cam.first = true; this.busy = false; this.tk = .1; if (this.cine.on) { G.cut = true; G.free = false; this.ui.show(false); } G.save.write(); const f = this.after; this.after = null; f?.();
  }
  async lines(n, L, name = n.n) { const T = this.G.talk; for (const s of [].concat(L)) if (s[0] === '>') await T.say('', s.slice(1)); else { n.gest(); await T.say(name, s); } }
  ask(n, t, L, name = n.n) { n.gest(); return this.G.talk.ask(name, t, L); }
  // ------------------------------------------------------------------ Shachar
  /** the next thing she has to tell, in order of weight */
  pend() {
    const f = this.f, d = this.d, D = d.dead; if (!f.sh1) return 'first'; if (!f.sh2 && d.buds.some(b => b !== 'bud_start')) return 'hind'; if (f.ended) return f.shE ? null : 'end'; const un = FOUR.filter(k => D[k] && !f['sh_' + k]), last = un.includes(this.q.last) ? this.q.last : un[0]; if (FOUR.every(k => D[k]) && !f.city) return un.includes(this.q.last) ? last : 'four'; if (d.items.drawing > 0 && !f.truth) return 'drawing'; if (D.king && !f.sh_king) return 'king'; if (un.length) return last; if (this.G.region === 'r5' && !f.sh_city && !D.king) return 'city'; return null;
  }
  next() { const D = this.d.dead; return this.f.ended ? 'end' : FOUR.find(k => !D[k]) || (D.king ? 'layla' : 'king'); }
  async s_shachar(n) {
    const f = this.f, d = this.d, G = this.G, k = this.pend();
    if (k === 'first') {
      await this.lines(n, SH.first, '???'); const Q = SH.firstQ.map(x => x); let t = 'את יכולה, כלומר {אתה יכול|את יכולה}, לשאול. אני יודעת הרבה דברים.', nm = '???'; t = 'אפשר לשאול. אני יודעת הרבה דברים.'; for (; ;) { const i = await this.ask(n, t, [...Q.map(x => x && x[0]), 'צריך ללכת'], nm); if (i >= Q.length) break; const [, a] = Q[i]; Q[i] = null; if (i === 0) nm = n.n; await this.lines(n, a, nm); if (Q.every(x => !x)) break; t = 'עוד משהו?'; }
      f.sh1 = 1; await this.lines(n, SH.firstEnd); const b = G.pop.buds.find(x => x.id === (this.at || 'bud_start')), shut = b && !b.lit, out = give(G, ['seed'], shut); if (shut) { await this.lines(n, SH.firstBud); this.after = () => this.lead(b, out); } return;
    }
    if (k === 'hind') { f.sh2 = 1; await this.lines(n, [this.at === 'bud_church' ? SH.church : SH.found, ...SH.hind]); f.hind = 1; give(G, ['ring']); this.ui.hud(); return; }
    if (FOUR.includes(k)) { const S = SH[k]; f['sh_' + k] = 1; await this.lines(n, S.L.slice(0, -1)); const i = await this.ask(n, S.L.at(-1), [S.q, this.pend() === 'four' ? 'להמשיך' : 'להתראות']); if (i === 0) { f['q_' + k] = 1; await this.lines(n, S.a); } if (this.pend() !== 'four') return; return this.s_four(n); }
    if (k === 'four') return this.s_four(n); if (k === 'city') { f.sh_city = 1; return this.lines(n, SH.city); }
    if (k === 'drawing') { await this.lines(n, SH.drawing); this.spill(n); await this.lines(n, SH.drawingLast); const Q = SH.drawingQ, i = await this.ask(n, '...', Q.map(x => x[0])); await this.lines(n, Q[i][1]); if (i === 0) await this.lines(n, Q[1][1]); f.truth = 1; delete d.items.drawing; return; }
    if (k === 'king') { f.sh_king = 1; await this.lines(n, SH.king); return this.lines(n, [f.truth ? SH.kingYes : SH.kingNo, SH.kingEnd]); }
    if (f.ended) { f.shE = 1; return this.lines(n, SH.after[f.ended]); }
    let t = pick(SH.hello); for (; ;) { const x = this.next(), w = FOUR.filter(o => f['sh_' + o] && !f['q_' + o])[0], i = await this.ask(n, t, ['לאן עכשיו?', 'יש לך עצה?', w ? SH[w].q : null, 'להתראות']); if (i === 0) { const L = x === 'king' || x === 'layla' || x === 'end' ? SH.where[x] : x === 'roam' ? SH.where.roam : FOUR.filter(o => !d.dead[o]).flatMap(o => SH.where[o]); await this.lines(n, L); } else if (i === 1) await this.lines(n, SH.tip[x]); else if (i === 2) { f['q_' + w] = 1; await this.lines(n, SH[w].a); } else { await this.lines(n, pick(SH.bye)); return; } t = 'עוד משהו?'; }
  }
  async s_four(n) { await this.lines(n, SH.four); const G = this.G; G.talk.close(); G.free = false; await scenes.gate(this); G.cut = true; G.talk.open(); this.face(n); this.f.city = 1; await this.lines(n, SH.fourEnd); }
  spill(n) { const G = this.G, h = n.center(V(), .8); G.fx.light(h.x, h.y, h.z, '#ffd27a', 2.4, 3, { i: 6, r: 9 }); for (let i = 0; i < 46; i++) { const a = rnd(TAU), r = rnd(.1, .8); G.fx.parts.add(h.x + Math.cos(a) * r, h.y - rnd(.2, 1), h.z + Math.sin(a) * r, Math.cos(a) * .3, rnd(.3, 1.2), Math.sin(a) * .3, { size: rnd(.03, .07), life: rnd(1.4, 3), col: '#ffe0a0', k: 4, type: 2, fadeIn: .3 }); } G.au.play('healbig', .5); }
  // ------------------------------------------------------------------ the church folk
  async s_tuval(n) {
    const q = this.q, f = this.f, G = this.G; if (!q.tu) { await this.lines(n, TU.first); q.tu = 1; this.after = () => this.smith(); return; } if (f.ended && !q.tuE) { q.tuE = 1; await this.lines(n, TU.after[f.ended]); } else if (q.yo >= 5 && !q.tuR) { q.tuR = 1; await this.lines(n, TU.rust); } else if (this.fallen() >= 3 && !q.tuH) { await this.lines(n, TU.son.slice(0, -1)); await this.ask(n, TU.son.at(-1), [TU.sonQ]); await this.lines(n, TU.sonEnd); q.tuH = 1; give(G, ['W:hammer']); return; }
    let t = pick(TU.hi); for (; ;) { const i = await this.ask(n, t, ['לחזק נשק', 'לדבר קצת', 'להתראות']); if (i === 0) { this.after = () => this.smith(); return; } if (i === 2) return; await this.lines(n, TU.talk[step(q, 'tuT', TU.talk.length)]); t = 'נו?'; }
  }
  /** a shop or a forge: the one who runs it stays in the picture */
  deal(n, open, done) { const G = this.G, P = G.pl; G.calm = true; P.bare(false); n.talking(true); open(() => { G.calm = false; P.bare(true); n.talking(false); done?.(); }); this.face(n, 1); }
  smith() { const G = this.G; this.best = 0; this.deal(this.n.tuval, f => G.menu.smith(f), () => { const s = TU.forged[this.best]; if (s) this.ui.speech(this.n.tuval.n, s); }); }
  forged(w, l) { this.best = l; }
  async s_nachum(n) { const q = this.q, f = this.f; if (!q.na) { q.na = 1; await this.lines(n, NA.first); this.after = () => this.shop(); return; } if (f.ended && !q.naE) { q.naE = 1; await this.lines(n, NA.after[f.ended]); } let t = pick(NA.hi); for (; ;) { const i = await this.ask(n, t, ['לראות סחורה', 'מה חדש בדרכים?', 'להתראות']); if (i === 0) { this.after = () => this.shop(); return; } if (i === 2) return; await this.lines(n, NA.talk[step(q, 'naT', NA.talk.length)]); t = 'עוד משהו?'; } }
  shop() { const G = this.G, D = this.d.dead, n = this.fallen(); this.deal(this.n.nachum, f => G.menu.shop({ id: 'na', title: 'נחום, סוחר נודד', rows: SHOP.filter(([c]) => c === 'stone2' ? D.roam : c === 'stone3' ? n >= 2 : c === 'P:shards' || c === 'seed' ? n >= 1 : true), empty: 'קנית הכול. אני נרגש. אני גם מובטל.' }, f)); }
  async s_yotam(n) {
    const q = this.q, d = this.d, G = this.G; if (!q.yo) { await this.lines(n, YO.first.slice(0, -1)); let t = YO.first.at(-1), a = 1; for (; ;) { const i = await this.ask(n, t, ['אני אלך לשם', a ? 'ספר לי על השריון' : null]); if (i === 0) break; a = 0; await this.lines(n, YO.armor); t = 'אז... המחנה?'; } q.yo = 1; await this.lines(n, YO.go); return; }
    if (q.yo === 1) return this.lines(n, YO.wait); if (q.yo === 2) { await this.lines(n, YO.done); q.yo = 3; give(G, ['bomb:4', 'stone1:2', 'G:400']); return this.lines(n, YO.north); } if (!this.monk) return this.lines(n, YO.later); if (q.yo === 3) { q.yo = 4; await this.lines(n, YO.monk); if (!d.items.letter) return; } if (!d.items.letter) return this.lines(n, YO.cold);
    await this.lines(n, YO.letter); const i = await this.ask(n, '...', YO.letterQ); if (i === 0) await this.lines(n, '...'); await this.lines(n, YO.letterEnd); q.yo = 5; delete d.items.letter; give(G, ['T:rust']); this.fadeOut(n);
  }
  /** someone lets go at last */
  fadeOut(n) { const G = this.G, u = n.rig?.mat.uniforms.uDis; let t = 0; n.away = false; delete this.n[n.id]; const tick = () => { t += .05; if (u) u.value = clamp(t / 3.4); for (let i = 0; i < 2; i++) G.fx.parts.add(n.pos.x + rnd(-.3, .3), n.pos.y + rnd(.1, 1.5), n.pos.z + rnd(-.3, .3), 0, rnd(.3, 1.1), 0, { size: rnd(.03, .06), life: rnd(1, 2.4), col: '#ffe0a0', k: 4, type: 2, fadeIn: .2 }); if (t < 3.6) G.fx.after(.05, tick); else { n.dispose(); G.npcs = G.npcs.filter(x => x !== n); } }; G.fx.after(.4, tick); G.au.play('healbig', .5); }
  async s_kochava(n) {
    const q = this.q, d = this.d, f = this.f, G = this.G; if (!q.ko) { await this.lines(n, KO.first); const has = d.weapons.staff !== undefined; await this.lines(n, has ? KO.stones : KO.staff); q.ko = 1; give(G, [has ? 'stone1:3' : 'W:staff']); return this.lines(n, KO.offer); } if (f.ended && !q.koE) { q.koE = 1; await this.lines(n, KO.after[f.ended]); } else if (d.dead.sahar && !q.koS) { q.koS = 1; await this.lines(n, KO.sahar); }
    let t = pick(KO.hi); for (; ;) { const i = await this.ask(n, t, ['להחליף שבבי כוכב', 'לדבר', 'להתראות']); if (i === 0) { this.after = () => this.deal(n, f => G.menu.shop({ id: 'ko', title: 'כוכבה', note: 'שבבי כוכב נופלים בכל הארץ. כל אחד מהם זוכר משהו.', cur: 'starbit', rows: STARSHOP, empty: 'לימדתי אותך כל מה שהיא לימדה אותי.' }, f)); return; } if (i === 2) return; await this.lines(n, KO.talk[step(q, 'koT', KO.talk.length)]); t = 'ששש. נו?'; }
  }
  async s_ima(n) { const q = this.q, d = this.d, G = this.G; if (!q.im) { q.im = 1; await this.lines(n, IM.first); if (!d.items.horn) return; } if (q.im > 1) return this.lines(n, pick(IM.after)); if (!d.items.horn) return this.lines(n, pick(IM.wait)); await this.lines(n, IM.horn.slice(0, -1)); await this.ask(n, IM.horn.at(-1), IM.hornQ); await this.lines(n, IM.hornEnd); q.im = 2; delete d.items.horn; give(G, ['T:stone', 'T:dew', 'seed']); }
  // ------------------------------------------------------------------ buds
  chased() { const P = this.G.pl.pos; return this.G.foes.some(f => f.aggro && !f.dead && f.dist(P) < 26); }
  rest(b) { if (this.busy) return; const G = this.G; if (this.chased()) { this.ui.toast('אי אפשר לנוח כשרודפים אחריך'); G.au.play('deny', .5); return; } return b.lit ? this.kneel(b) : this.kindle(b); }
  /** the very first bud is opened together with Shachar, so nobody walks past it */
  async lead(b, out) { const G = this.G, s = b.seat(); if (!this.busy && !b.lit) { G.warp(s.x, s.z, s.yaw, s.y); await this.kindle(b, SH.firstRay); } this.ui.got(out); this.ui.hud(); }
  /** the first touch: the bud opens. words = what Shachar says about it */
  async kindle(b, words) {
    const G = this.G, P = G.pl, d = this.d; this.busy = true; await this.cine.run(async c => {
      P.lock = null; P.yaw = P.wish = P.angTo(b.pos); P.bare(false); P.rig.play('interact', { mask: 'all', fade: .2, fadeOut: .4 }); const p = b.pos, a = P.yaw + Math.PI, side = [1.05, -1.05, .7, -.7].map(s => [s, G.col.cast(V(p.x, p.y + 1.1, p.z), V(Math.sin(a + s), .1, Math.cos(a + s)), 5, .2)]).sort((x, y) => y[1] - x[1])[0], D = clamp(side[1] - .3, 2, 4.4), an = a + side[0];
      const m = V((p.x + P.pos.x) / 2, p.y + 1.15, (p.z + P.pos.z) / 2); c.shot(words ? 9 : 6, [m.x + Math.sin(an) * D, m.y + .5, m.z + Math.cos(an) * D], [m.x + Math.sin(an + .25) * D * .9, m.y + .2, m.z + Math.cos(an + .25) * D * .9], m, V(m.x, m.y + .25, m.z), 40, 36, { in: words ? 0 : .6 }); await c.wait(.75);
      if (!d.buds.includes(b.id)) d.buds.push(b.id); d.last = b.id; G.refill(); this.bloom(b); this.ui.title('ניצן השחר ניעור', b.n); await c.wait(3); if (words) await c.say(this.n.shachar.n, words, 4.2);
    }, { cam: 1 }); P.bare(true); G.cam.stop(); G.cam.yaw = P.yaw; G.cam.first = true; this.busy = false; G.save.write(); if (this.pend() === 'hind') await this.arrive(b); else this.follow();
  }
  bloom(b) { const G = this.G, p = b.pos; G.au.at('healbig', p, .9); G.au.play('level', .6); G.fx.light(p.x, p.y + 1.6, p.z, '#ffcf7a', 3, 2.2, { i: 9, r: 18 }); G.fx.ring(p, 7, '#ffd27a', 1.1, 2); G.fx.decals.add(p.x, p.y, p.z, 2.6, { kind: 1, life: 3.5, col: '#ffd27a', k: 1.6 }); G.g.post.flash = .12; for (let i = 0; i < 70; i++) { const a = rnd(TAU), r = rnd(.1, 1.8); G.fx.parts.add(p.x + Math.cos(a) * r, p.y + rnd(.1, 1.4), p.z + Math.sin(a) * r, Math.cos(a) * rnd(.2, 1.2), rnd(.5, 2.8), Math.sin(a) * rnd(.2, 1.2), { size: rnd(.03, .09), life: rnd(1, 2.8), col: '#ffdf9a', k: 5, type: 2, drag: .5, fadeIn: .1 }); } }
  /** Shachar walks in out of the dark with something to give */
  async arrive(b) { const s = this.n.shachar, G = this.G, P = G.pl, far = this.spot(b, 6, 0), to = this.spot(b); this.at = b.id; if (!far) { s.put(to); await this.until(() => s.rig); return this.speak('shachar'); } s.put(far); this.busy = true; await this.cine.run(async c => { await this.until(() => s.rig, 4); const a = P.angTo(b.pos), w = s.walk(to.x, to.z, 1.35); this.tn = s; c.live(4.6, (t, e, q) => { const h = s.head(V()); q.set(h.x, h.y - .22, h.z); const y = Math.atan2(P.pos.x - h.x, P.pos.z - h.z) + .42; e.set(h.x + Math.sin(y) * 2.9, h.y + .12, h.z + Math.cos(y) * 2.9); const g = G.col.ground(e.x, e.z, e.y + .5, .5, .05) + .25; if (e.y < g) e.y = g; return 38; }); await c.until(w, () => { s.goal = null; s.put(to); }); this.tn = null; }); this.busy = false; await this.speak('shachar'); }
  until(f, max = 6) { return new Promise(r => { const t0 = performance.now(), k = () => f() || performance.now() - t0 > max * 1000 ? r() : setTimeout(k, 60); k(); }); }
  async kneel(b) { const G = this.G, P = G.pl; this.busy = true; G.free = false; G.cut = true; P.vel.set(0, 0, 0); P.lock = null; G.au.play('mana', .4); await this.ui.fade(1, .4); const s = b.seat(); G.warp(s.x, s.z, s.yaw, s.y); P.kneel(); this.d.last = b.id; G.rest(); this.follow(true); this.move(true); this.gs = undefined; G.calm = true; G.cut = false; this.open(b); await new Promise(r => setTimeout(r, 260)); await this.ui.fade(0, .5); }
  open(b) { this.G.menu.bud(b, () => this.rise()); }
  rise() { const G = this.G, P = G.pl; G.calm = false; G.free = false; P.rise(); return new Promise(r => G.fx.after(.75, () => { if (G.gone) return; G.free = true; this.busy = false; this.tk = 0; r(); })); }
  budExtra(b) { const G = this.G, L = [], p = this.pend(), go = f => () => { G.menu.onclose = null; G.menu.close(); this.rise().then(f); }; if (this.at === b.id && this.n.shachar.rig) L.push({ ic: 'talk', t: 'לדבר עם שחר', s: p ? 'יש לה משהו לספר לך' : 'היא כאן, ליד הניצן', f: go(() => this.speak('shachar')) }); if (this.f.ended) L.push({ ic: 'sun', t: 'לצאת למסע חדש', s: 'העולם מתחיל מחדש וחזק יותר. הדרגה, הציוד והכישופים נשארים.', f: go(() => this.again()) }); return L; }
  async again() { const G = this.G; this.busy = true; const i = await G.talk.ask('', 'לישון שוב בחוף, ולקום ביום הראשון? השומרים יחזרו, והדרך תהיה קשה יותר.', ['כן. מהתחלה', 'עוד לא']); G.talk.close(); if (i) { this.busy = false; return; } G.free = false; G.cut = true; /* the old world stays quiet while it fades: with the tale wiped, she would greet the hero right here */ scenes.renew(this.d); G.save.write(); G.restart(); }
  async travel(id) { const G = this.G, P = G.pl, b = G.pop.buds.find(x => x.id === id); this.busy = true; G.calm = false; G.cut = true; G.free = false; this.ui.show(false); G.au.play('wave', .5); await this.ui.fade(1, .5); if (P.mount) P.dismount(true); P.lock = null; P.vel.set(0, 0, 0); P.rise(true); if (P.st !== 'free') P.to('free'); const s = b.seat(); G.warp(s.x, s.z, s.yaw, s.y); this.d.last = id; G.rest(); this.follow(true); this.move(true); await new Promise(r => setTimeout(r, 450)); G.fx.pillar?.(P.pos, .7, 5, .9, '#ffd27a'); this.ui.show(true); await this.ui.fade(0, .7); this.ui.title(b.n, REGIONS[G.region]?.[0] || ''); G.cut = false; G.free = true; this.busy = false; this.tk = 0; }
  // ------------------------------------------------------------------ voices, gates
  async echo(e) { if (this.busy) return; this.busy = true; const G = this.G, P = G.pl, d = this.d, p = e.pos, nw = !d.lore[e.id]; P.yaw = P.wish = P.angTo(p); G.au.play('ghost', .5); G.fx.light(p.x, p.y + 1, p.z, '#8fb8ff', 2, 3, { i: 5, r: 8 }); for (let i = 0; i < 40; i++) { const a = rnd(TAU), r = rnd(.1, .7); G.fx.parts.add(p.x + Math.cos(a) * r, p.y + rnd(0, 1.6), p.z + Math.sin(a) * r, Math.cos(a + 1.6) * .3, rnd(.2, .9), Math.sin(a + 1.6) * .3, { size: rnd(.03, .07), life: rnd(1.4, 3), col: '#a9c8ff', k: 4, type: 2, fadeIn: .3 }); } d.lore[e.id] = 1; G.cut = true; await G.talk.say(e.t, e.x); const ask = ASK[e.id], join = ask && !d.spells.includes(ask[0]); if (join) await G.talk.say(e.t, ask[1]); G.talk.close(); G.cut = false; if (join) { give(G, ['P:' + ask[0]]); prep(G); } if (nw) { G.stat('echo'); G.gain(60 + 40 * Object.keys(d.lore).length); } G.save.write(); this.busy = false; }
  portal(p) { if (this.busy || this.G.danger) return; return p.id === 'crack' ? scenes.enter(this) : scenes.through(this); }
  bossIntro(id, b) { return scenes.meet(this, id, b); }
  /** last words, the shard, then the spoils */
  down(id, B, b) {
    const G = this.G, d = this.d, main = !!B.main; if (id === 'layla') return scenes.nightfall(this, b); let t = .7; for (const s of BL[id]?.out || []) { const x = G.talk.tx(s); G.fx.after(t, () => this.ui.speech(b.name.split(',')[0], x, 2.5)); t += 2.6; } t = Math.max(1.7, t); if (main) { this.q.last = id; (d.mem ||= {})[id] = d.mem[id] || 0; }
    const out = give(G, B.drop || [], true), c = b.pos.clone(); c.y += Math.min(b.h * .5, 2); if (main) G.fx.after(Math.max(1.2, t - 1.2), () => this.shard(c, SHARD[id])); G.fx.after(t, () => { G.au.play('win', .9); this.ui.big('win', main ? 'השבועה הותרה' : 'האויב נפל', b.name); }); if (main) out.push({ kind: 'm', id: 'memory', n: 'זיכרון · ' + b.name.split(',')[0], d: 'אפשר להקשיב לו ליד ניצן, ולקבל ממנו נשק או כישוף.' }); G.fx.after(t + 3.4, () => { this.ui.got(out); this.ui.hud(); if (id === 'king') scenes.crack(this); });
  }
  shard(p, col) { const G = this.G, o = G.fx.shapes.add('orb', { pos: p.clone(), scale: .22, col, k: 5, life: 9, fade: .3 }), l = G.fx.light(p.x, p.y, p.z, col, 2.4, undefined, { i: 7, r: 12 }), q = p.clone(); let t = 0; G.au.play('stars', .6); const tick = () => { t += .033; const P = G.pl.center(V(), .62), k = ss(1.1, 2.5, t); q.set(p.x + Math.sin(t * 3) * .5 * (1 - k), p.y + ss(0, 1.2, t) * 1.5, p.z + Math.cos(t * 3) * .5 * (1 - k)).lerp(P, k * k); o.pos.copy(q); l.x = q.x; l.y = q.y; l.z = q.z; G.fx.parts.add(q.x, q.y, q.z, rnd(-.3, .3), rnd(-.3, .3), rnd(-.3, .3), { size: .09, life: .7, col, k: 5, type: 2 }); if (t < 2.5) G.fx.after(.033, tick); else { o.kill(.1); l.life = 0; G.fx.ring(G.pl.pos, 4, col, .8, 2.4); G.fx.boom?.(P, .6, col, { smoke: false }); G.au.play('healbig', .7); G.pl.heal(G.pl.hpMax); } }; tick(); }
  // ------------------------------------------------------------------ the road ahead
  /** the closed bud nearest to the hero: while none is open, everything else can wait */
  shut() { const P = this.G.pl.pos, B = this.d.buds; let b = null, bd = 1e9; for (const q of this.G.pop.buds) { if (B.includes(q.id)) continue; const D = Math.hypot(P.x - q.pos.x, P.z - q.pos.z); if (D < bd) { bd = D; b = q; } } return b; }
  goal() {
    const d = this.d, f = this.f, D = d.dead, n = FOUR.filter(k => !D[k]).length, B = d.buds; if (f.ended) return { short: null, long: 'השבועה הותרה. הדרכים פתוחות, ואפשר ללכת לאן שרוצים. מי שרוצה לקום שוב בחוף ולצאת למסע קשה יותר, יכול לבקש את זה ליד כל ניצן.' };
    if (!B.length && this.shut()?.id !== 'bud_start') return { short: 'לגעת בניצן הקרוב', long: 'ניצן סגור נראה מרחוק כמו עמוד דק של אור. נגיעה בו פותחת אותו, ומאז אפשר לנוח לידו, להתרפא, לעלות דרגה ולחזור אליו. עד עכשיו לא נפתח אף ניצן.' };
    if (!B.length) return f.sh1 ? { short: 'לגעת בניצן שעל החוף', long: 'שחר ביקשה לגעת בניצן שעל החוף. הוא מחכה כבר הרבה זמן.' } : { short: 'ללכת אל האור שבהמשך החוף', long: 'משהו זוהר בהמשך החוף. כדאי לגשת ולראות מה זה.' };
    if (this.early()) return { short: 'צפונה במעלה הדרך, אל הקפלה', long: 'במעלה הדרך צפונה עומדת קפלה בלי גג, ויש בה אנשים. אחר כך, המצודה של רוֹעָם.' }; if (!D.roam) return { short: 'להגיע לחצר המצודה, אל רוֹעָם', long: 'רוֹעָם, השומר הראשון, כורע בחצר הפנימית של המצודה שבצפון. הרסיס שבלב שלו שייך ללהב. לפני שעולים אליו כדאי לחזק נשק אצל טוּבָל ולעלות דרגה ליד ניצן.' };
    if (n) return { short: n === 1 ? 'נשאר שומר אחד' : `להתיר את שבועות השומרים · נשארו ${n}`, long: 'השומרים שנשארו: ' + [['sahar', 'סַהַר בקתדרלה שבאגם המראות, במערב'], ['dragon', 'רֶשֶׁף בלוע ההר שמעל יער הגחלים, במזרח'], ['eitan', 'אֵיתָן במעבר שבפסגות הדממה, בצפון']].filter(x => !D[x[0]]).map(x => x[1]).join('; ') + '.' };
    if (!f.city) return { short: 'לדבר עם שחר ליד ניצן', long: 'ארבעה רסיסים אצלך. שחר מחכה ליד הניצן הקרוב, ויש לה מה לומר.' }; if (!D.king) return this.G.region === 'r5' && this.G.pl.pos.y > 140 ? { short: 'אל המלך, מתחת ללהב', long: 'אֲדוֹנִירָם יושב על כס בקצה עיר הלהב, בדיוק מתחת לחרב. הוא לא רוצה שהיום ייגמר.' } : { short: 'לעבור בטבעת שבחצר המצודה, אל עיר הלהב', long: 'טבעת האבן בחצר של רוֹעָם נפתחה. היא מובילה אל עיר הלהב.' };
    return { short: 'להיכנס לסדק שברגלי הלהב', long: 'המלך נפל, והסדק בלהב פתוח. בפנים מחכה לַיְלָה.' + (f.truth ? ' ושחר אמרה: כשמגיעים אליה, לקרוא לי.' : '') };
  }
  /** still on the way to the chapel, and nobody there has met the hero yet */
  early() { const q = this.q, B = this.d.buds; return !this.d.dead.roam && B.length < 2 && !B.includes('bud_castle') && !q.tu && !q.na && !q.yo; }
  marks() {
    const G = this.G, d = this.d, f = this.f, D = d.dead, S = G.st.spots, L = [], g = p => p && L.push({ x: p.x, z: p.z, q: 1 }); if (G.void) return L; if (!f.ended) { if (!d.buds.length) g(this.shut()?.pos); else if (this.early()) g(S.bud_church); else if (FOUR.some(k => !D[k])) { for (const k of D.roam ? FOUR : ['roam']) if (!D[k]) { const a = BOSSES[k].arena; g({ x: a[0], z: a[1] }); } } else if (!f.city) g(this.n.shachar.pos); else if (!D.king) g(G.region === 'r5' && G.pl.pos.y > 140 ? S.king : G.st.portals.find(p => p.id === 'south').p); else g(G.st.portals.find(p => p.id === (G.region === 'r5' && G.pl.pos.y > 140 ? 'crack' : 'south')).p); }
    if (this.q.yo === 1) L.push({ x: -120, z: 484, col: '#9fd8ff' }); for (const id in this.n) if (this.n[id].mark && id !== 'shachar') { const n = this.n[id]; if (Math.hypot(n.pos.x - G.pl.pos.x, n.pos.z - G.pl.pos.z) < 160) L.push({ x: n.pos.x, z: n.pos.z, col: '#fff0c8' }); } if (d.drop) L.push({ x: d.drop.x, z: d.drop.z, col: '#a9ffc0' }); return L;
  }
  quests() {
    const q = this.q, d = this.d, f = this.f, L = []; if (q.yo) L.push(['יותם', q.yo === 1 ? 'יש מחנה על הגבעה ממערב לדרך. יותם רוצה לישון בלילה, אם יהיה לילה. צריך להפיל את השומר הגדול ואת רוב האחרים.' : q.yo === 2 ? 'המחנה נפל. יותם מחכה לשמוע, בקפלה.' : q.yo === 3 ? 'יותם יצא צפונה, אל המנזר שבהרים.' : q.yo === 4 ? (d.items.letter ? 'המכתב שנמצא בכפר הטבוע כתוב בכתב היד שלו. הוא יושב במנזר.' : 'הוא יושב במנזר ומחכה. אולי בכפר הטבוע נשאר משהו ממנו.') : 'היינו שניים.', q.yo >= 5]);
    if (q.im) L.push(['אימא אבן', q.im > 1 ? 'היא יודעת שההר לא נפל. עכשיו היא יכולה לשבת.' : d.items.horn ? 'הקרן השבורה של אֵיתָן אצלך. היא תרצה לראות אותה.' : 'היא מחכה לבן שהלך לעצור הר ולא חזר לארוחה.', q.im > 1]); if (q.ko) { const got = Object.values({ a: (d.items.starbit || 0) }).reduce((a, b) => a + b, 0), all = STARSHOP.every(([c]) => d.shop?.['ko' + c]); L.push(['כוכבה', all ? 'היא לימדה אותך את כל מה שהלילה לימדה אותה.' : `היא מחליפה שבבי כוכב בכישופים ישנים. אצלך עכשיו: ${got}.`, all]); }
    if (q.tu) L.push(['טוּבָל', q.tuH ? 'הוא נתן לך את הפטיש שלו. לא כל שבר צריך תיקון.' : 'הנפח של הקפלה מחזק נשקים תמורת אבני להב וניצוצות.', !!q.tuH]); if (d.items.drawing) L.push(['הציור', 'שמש עם פרצוף, מצוירת בפחם. שחר אמרה שהיא אוהבת ציורים.', false]); else if (f.truth) L.push(['שחר', 'היא היום שהיה אמור לבוא אחר כך.', !!f.ended]); return L;
  }
  dispose() { for (const id in this.n) this.n[id].dispose(); this.cine.flush(); }
}
