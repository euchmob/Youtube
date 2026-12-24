// Ties a battle together: the rules, the island, the eye, the pictures and the finger.
import { World } from '../world/world.js';
import { FxSys, S as P } from '../gfx/fx.js';
import { Rig } from '../gfx/camera.js';
import { Spare } from '../gfx/actors.js';
import { Show, HS, dress } from './show.js';
import { Events } from './events.js';
import { Air } from './air.js';
import { Fingers } from './fingers.js';
import { kitOf } from '../sim/kits.js';
import { SPELLS } from '../data/meta.js';
import { COLS, ROWS, HILL, tx, tz } from '../sim/board.js';
import { HILLH } from '../world/land.js';
import { clamp, damp, oops } from '../core/util.js';

const PACKS = ['small.pak', 'crew.pak', 'team.pak'], FIRST = ['cakestand', 'cookie', 'arrow', 'cannonball', 'star', 'bigstar', 'coin', 'spark'];
export class Stage {
  constructor({ eng, assets, audio = null, lang = 0 }) {
    this.e = eng; this.A = assets; this.audio = audio; this.lang = lang; this.F = new FxSys(eng); this.R = new Rig(eng); this.R.dof = 0.8; this.W = this.V = this.X = this.air = this.g = null; this.speed = 1; this.slow = 1; this.slowT = 1; this.paused = false; this.acc = 0; this.hand = new Fingers(this); this.aim = null; this.on = {}; this.numbers = true; this.free = true; this.back = null; this.pan = [0, 0, 0, 0]; this.punch = 0; this.taps = 0; this.tick = null;
  }
  // Everything a battle may need is fetched, painted and sent while the curtain is down, so that nothing has to be made in the middle of a fight
  async prep(ids, step = () => {}) {
    const A = this.A, L = [...new Set([...FIRST, ...ids, ...(await A.names([...PACKS, `mobs${this.W?.w ?? 0}.pak`, 'mobsx.pak']))])]; await A.need(L, (a, b) => step(a / b)); this.e.cool(L); this.e.warm(dress(L), true); this.F.spell();
  }
  // these come in a few waves
  soon(ids) { this.e.warm(dress(ids)); }
  // builds the island for a game. o: { game, w, seed, heroes, mute, quiet }; step(0..1) moves the loading bar
  async open(o, step = () => {}) {
    const my = (this.job = (this.job || 0) + 1), { game: g, w } = o, e = this.e; step(0.03);
    const W = new World(e, { w, board: g.board, seed: o.seed ?? 1 }), D = W.dress(this.A, { quiet: !!o.quiet }, (a, b) => step(0.05 + (0.55 * a) / b)); await D; if (my !== this.job) return false;
    const ids = [...new Set([...FIRST, ...(o.heroes || []), ...(o.mobs || [])])]; await this.A.need(ids, (a, b) => step(0.6 + (0.3 * a) / b)); if (my !== this.job) return false;
    this.shut(); W.bake(); e.setTheme(W.theme); this.W = W; this.F.clear(); this.F.floor = (x, z) => W.y(x, z); this.R.floor = (x, z) => W.y(x, z); const V = (this.V = new Show(e, W, this.F)); V.assets = this.A; V.numbers = this.numbers; this.X = new Events(V, { audio: o.mute ? null : this.audio, lang: this.lang }); this.X.ui = (q) => this.on.event?.(q); this.air = new Air(this); W.d.onsplash = (x) => this.X.s('plop', x, 0.25, 1.6); W.un.uGrid.value = 0;
    e.fresh = 2; if (!this.spare) { const k = e.models.get('cakestand'); if (k) this.spare = new Spare(e, k.variant()); }
    this.bind(g); step(0.93); this.A.all(PACKS, 3).catch(() => {}); this.R.back = null; this.back = null; this.aim = null; this.slow = this.slowT = 1; this.speed = 1; this.paused = false; this.acc = 0; step(1); return true;
  }
  // shows another game on the same island (the rival's, in a duel)
  bind(g) { this.g = g; this.V.bind(g); this.F.clear(); this.aim = null; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) this.W.stand(c, r, !!g.heroAt(c, r)); this.W.unmark(); for (let i = 0; i < g.paths.length - g.board.open; i++) { this.W.openRoad(i, true); const b = this.W.d?.bars?.[g.board.open + i]; if (b) b.gone = 9; } this.V.t += 3; for (const h of g.heroes) { const M = this.V.st(h); M.t0 = -9; M.land = 1; } }
  mute(on) { if (this.X) this.X.a = on ? null : this.audio; }
  shut() { this.W?.dispose(); this.W = this.V = this.X = this.air = null; }

  // ---- one frame ---------------------------------------------------------------------------------------------
  frame(dt, draw = true) {
    const { e, W, R, V, X, F } = this, g = this.g; if (!W) return; let n = 0; this.slow = damp(this.slow, this.slowT, 9, dt);
    if (g && !this.paused) { let q = dt * 60; const r = Math.round(q); if (r >= 1 && Math.abs(q - r) < 0.14 * r) q = r; this.acc += q * this.speed * this.slow; n = Math.min(12, Math.floor(this.acc + 1e-4)); this.acc = Math.min(2, Math.max(0, this.acc - n)); } // whole screen beats give whole steps, so nothing judders
    if (this.tick) n = Math.min(12, this.tick(n, this)); else for (let i = 0; i < n; i++) { try { g.step(); } catch (e) { oops('step', e); } this.eat(g); } const gdt = n / 60; // a duel has its own clock
    this.hand.fling(dt); W.update(dt, R); R.update(dt); e.beginActors(); W.draw(dt, R); V.draw(dt, gdt, R); X.update(dt, gdt); this.air.update(dt); this.air.draw(dt); e.endActors(); F.update(dt * (1 + 0.4 * Math.max(0, V.pace - 1))); this._stood(); this.spare?.show(e.fresh > 0); if (draw) e.render(dt); this.on.frame?.(dt, gdt);
  }
  eat(g) { if (!g.ev.length) return; const L = g.ev.splice(0); for (const q of L) if (q.k === 'road' || q.k === 'wave') this.W.d?.setDanger(true); else if (q.k === 'waveend') this.W.d?.setDanger(false); this.X.take(L); }
  // grass bows under the heroes
  _stood() { const g = this.g; if (!g) return; let k = g.heroes.length; for (const h of g.heroes) k = (k * 31 + h.c * 17 + h.r) | 0; if (k === this.stoodK) return; this.stoodK = k; const at = new Set(g.heroes.map((h) => h.c + h.r * COLS)); for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) this.W.stand(c, r, at.has(c + r * COLS)); }

  // ---- the eye -----------------------------------------------------------------------------------------------
  frameView(pad, now) { this.pad = pad; this.R.frame(pad); if (!this.back && (now || !this.R.zoomed)) this.R.reset(now); }
  // comes close to a hero and keeps all of it, hat and wings too, in the part of the screen no panel covers
  focus(h, pan = this.pan, dist = 5.4, path) {
    const R = this.R, e = this.e, pitch = 0.5; let y = 0.36; if (!this.back) this.back = { x: R.to.x, y: R.to.y, z: R.to.z, pitch: R.to.pitch, dist: R.to.dist }; this.pan = pan; this.V.star = h;
    if (h.id) { const [top, wide] = this.V.size(h, path), foot = 0.46, c = Math.cos(pitch), s = Math.sin(pitch), px = (e.h_ * 1.1) / (2 * Math.tan((e.camera.fov * Math.PI) / 360)), need = Math.max((top * c + foot * s) / (e.h_ - pan[2] - pan[3]), (2 * Math.min(wide, 1.3)) / (e.w - pan[0] - pan[1])) * px; y = (top - (foot * s) / c) / 2; dist = clamp(need, dist * 0.86, 10); }
    R.set({ x: h.x, z: h.z, y: this.W.y(h.x, h.z) + y, dist, pitch, sx: (pan[0] - pan[1]) / e.w, sy: (pan[3] - pan[2]) / e.h_ });
  }
  unfocus() { const b = this.back; this.V.star = null; if (!b) return; this.back = null; const R = this.R; R.set({ x: b.x, y: 0, z: b.z, pitch: b.pitch, dist: b.dist, sx: R.home.sx, sy: R.home.sy }); if (!R.zoomed) R.reset(); }
  home() { this.back = this.V.star = null; this.R.reset(); }

  // ---- the finger --------------------------------------------------------------------------------------------
  through(note, hide) { this.hand.through(note, hide); }
  attach(el, map) {
    this.hand.attach(el, map); this.el = el;
    el.addEventListener('wheel', (ev) => { if (!this.W || !this.free) return; ev.preventDefault(); const [x, y] = map(ev); if (ev.ctrlKey || Math.abs(ev.deltaY) >= Math.abs(ev.deltaX)) this.R.zoom(Math.exp(clamp(ev.deltaY, -120, 120) * (ev.ctrlKey ? 0.01 : 0.0022)), x, y); else this.R.turn(-ev.deltaX * 0.6, 0); this.on.zoom?.(); }, { passive: false });
  }

  // which hero, monster or thing is under a point
  heroAt(px, py) { let best = null, bd = 1e9; const R = this.R, e = this.e, s = this.s3 || (this.s3 = [0, 0, 0]), k = e.h_ / (2 * Math.tan((e.camera.fov * Math.PI) / 360)); for (const h of this.g.heroes) { const y = this.W.y(h.x, h.z), M = this.V.st(h); R.screen(h.x, y, h.z, s); const x0 = s[0], y0 = s[1], w = s[2]; if (w < 0.2) continue; R.screen(h.x, Math.max(y + 0.4, (M.top || y + 0.8) - 0.1), h.z, s); const x1 = s[0], y1 = s[1], vx = x1 - x0, vy = y1 - y0, l = vx * vx + vy * vy || 1, t = clamp(((px - x0) * vx + (py - y0) * vy) / l), d = Math.hypot(px - x0 - vx * t, py - y0 - vy * t), r = Math.max(19, (0.37 * k) / w); if (d < r && d + w * 0.6 < bd) { bd = d + w * 0.6; best = h; } } return best; }
  mobAt(px, py, wide = 1) { let best = null, bd = 1e9; const R = this.R, e = this.e, s = this.s3 || (this.s3 = [0, 0, 0]), k = e.h_ / (2 * Math.tan((e.camera.fov * Math.PI) / 360)); for (const m of this.g.mobs) { if (m.dead) continue; const M = this.V.st(m), y = M.y ?? 0, h = Math.max(0.2, (M.top ?? y + 0.5) - y); R.screen(M.x ?? m.x, y + h * 0.5, M.z ?? m.z, s); if (s[2] < 0.2) continue; const d = Math.hypot(px - s[0], py - s[1]), r = Math.max(16 * wide, (Math.max(h * 0.55, m.r * 1.3) * k) / s[2]); if (d < r && d / r < bd) { bd = d / r; best = m; } } return best; }
  tileAt(px, py) { const R = this.R, b = this.g.board; for (const y of [HILLH, 0]) { const p = R.ground(px, py, y); if (!p) continue; const c = Math.floor(p[0] + COLS / 2), r = Math.floor(p[2] + ROWS / 2); if (c < 0 || r < 0 || c >= COLS || r >= ROWS) continue; if (y > 0 !== (b.type(c, r) === HILL)) continue; return { c, r, x: p[0], z: p[2] }; } return null; }
  tap(x, y) {
    this.taps++; const twice = this.hand.twice(x, y), g = this.g, h = g ? this.heroAt(x, y) : null, m = g ? this.mobAt(x, y) : null, ray = this.R.ray(x, y);
    // helping a hero in trouble comes first, then monsters that ask for a finger
    if (h && this.on.poke?.(h)) return; if (m && this.on.mob?.(m, x, y)) return; if (h && this.on.hero?.(h)) return;
    const t = this.W.d?.tap(ray.o, ray.d); if (t?.gold) { t.gold.got = true; t.gold.t = 0; const q = t.gold; this.X.s('chip', q.x, 1); this.X.s('star', q.x, 0.8, 1.2, 0.08); this.F.burst(P.star, 16, q.x, q.y + 0.1, q.z, 1.6, { s: [0.14, 0.03], c: '#ffd84a', k: 2, add: 0.8, life: 0.9 }, { up: 1.2 }); this.on.gold?.(q); return; }
    if (twice) { this.dbl(x, y); return; } if (t?.beast) { this.air.beast(t.beast); this.on.scenery?.('beast'); return; } if (t?.folk) { this.air.folk(t.folk); this.on.scenery?.('folk'); return; } if (t?.item) { this.air.react(t.item); this.on.scenery?.(t.item.id); return; }
    this.on.ground?.(g ? this.tileAt(x, y) : null, x, y); const p = this.R.ground(x, y); if (p && this.W.land.inland(p[0], p[2]) > 0) { if (this.W.land.at(this.W.land.water, p[0], p[2]) < 0) { this.W.splash(p[0], p[2], 1); this.W.d?.fauna?.feed(p[0], p[2]); this.X.s('plop', p[0], 0.3, 1.4); } }
  }
  dbl(x, y) { const R = this.R, p = R.ground(x, y); if (this.back) return; if (R.zoomed) { this.home(); return; } if (p) R.set({ x: clamp(p[0], -9.4, 9.4), z: clamp(p[2], -6, 6), y: this.W.y(p[0], p[2]) + 0.15, dist: 4.6, pitch: 0.55 }); }

  // ---- placing things ----------------------------------------------------------------------------------------
  // a: { kind: 'hero' | 'move' | 'spell', id, h?, drag? }
  startAim(a) {
    this.endAim(); this.aim = a; a.ok = false; a.c = a.r_ = -1; const g = this.g; this.W.un.uGrid.value = 1; if (a.kind === 'spell') { a.r = SPELLS[a.id].r || 1; return; }
    a.range = a.kind === 'move' ? this.V.rangeOf(a.h) : this._range(a.id); for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (g.canPlace(c, r)) this.W.mark(c, r, 1);
  }
  _range(id) { const k = kitOf(id, ''); return (k.atk === 'none' && !k.pets ? k.aura?.r || 1.7 : k.pets?.range && k.atk === 'none' ? k.pets.range : k.range) * this.g.mods.range; }
  // lift: how far above the finger the thing floats, so the finger does not hide it
  aimAt(x, y, lift = 0) {
    const a = this.aim, g = this.g; if (!a) return; y -= lift; if (a.kind === 'spell') { const p = this.R.ground(x, y); a.ok = !!p && Math.abs(p[0]) < 9.5 && Math.abs(p[2]) < 6; if (p) { a.x = p[0]; a.z = p[2]; this.W.ring(0, a.x, a.z, a.r, a.ok ? '#ffe08a' : '#ff7a6a', 1); this.V.aimOn = 1; } else this.W.noRing(0); return; }
    const t = this.tileAt(x, y), was = a.c * 100 + a.r_; if (!t) { a.ok = false; a.c = a.r_ = -1; this.V.ghost = null; this._bad(null); return; } a.c = t.c; a.r_ = t.r; a.ok = g.canPlace(t.c, t.r); const q = (this.V.ghost ||= { id: a.kind === 'move' ? a.h.id : a.id }); q.path = a.kind === 'move' ? a.h.path : ''; q.x = tx(t.c); q.z = tz(t.r); q.ok = a.ok; q.r = a.range * (g.board.type(t.c, t.r) === HILL ? 1.2 : 1); if (was !== t.c * 100 + t.r) { this._bad(a.ok ? null : t); if (a.ok) this.X.s('tick', q.x, 0.2, 1.5); }
  }
  _bad(t) { const b = this.badT; if (b) { this.W.mark(b.c, b.r, this.g.canPlace(b.c, b.r) ? 1 : 0); this.badT = null; } if (t) { this.W.mark(t.c, t.r, 2); this.badT = t; } }
  endAim() { if (!this.aim) return; this.aim = null; this.badT = null; this.V.ghost = null; this.V.aimOn = 0; this.W.noRing(0); this.W.unmark(); this.W.un.uGrid.value = 0; }
  // where a hero stands on the screen: [x, y of its head, y of its feet]
  spot(h, k = 0) { const M = this.V.st(h), a = this.R.screen(h.x, (M.top || this.W.y(h.x, h.z) + 0.8) + k, h.z), y = a[1], x = a[0]; const b = this.R.screen(h.x, this.W.y(h.x, h.z), h.z); return [x, y, b[1]]; }
}
export { HS };
