// The fingers on the island: how many there really are, and what they mean together.
// With every touch a phone sends the list of all fingers on the glass. That list is what counts here, so a finger whose end was never heard cannot stay behind
// and turn the next single finger into two. The mouse and the pen come in through the same door.
import { clamp, angDiff } from '../core/util.js';

const HOLD = 450, EDGE = 46, PAIR = 200, TURN = 7, STAY = 14, TAP = 11; // ms, px
const PRESS = 'button,a,input,textarea,.scr,.shade,.paper'; // things that want the finger for themselves
// when it really happened: a busy phone may tell it late
export const when = (e) => { const n = performance.now(), t = e?.timeStamp; return t > 0 && t <= n + 1 && n - t < 4000 ? t : n; };
export class Fingers {
  constructor(s) { this.s = s; this.F = new Map(); this.notes = new Map(); this.el = null; this.map = null; this.pair = null; this.one = null; this.spin = null; this.deaf = this.now = 0; this.last = { t: 0, x: 0, y: 0 }; this.glass = typeof window !== 'undefined' && 'ontouchstart' in window; }
  // how many fingers are working on the island right now
  get n() { let k = 0; for (const f of this.F.values()) if (f.isle && !f.rest) k++; return k; }
  // two fingers are busy, or were a moment ago: whatever one of them touched must not act by itself
  get two() { return !!this.pair || performance.now() < this.deaf; }

  // did a finger come down on the island together with this one? Then the two belong together
  mate(t) { for (const f of this.F.values()) if (f.isle && f.touch && !f.rest && Math.abs(f.t - t) < PAIR) return true; return false; }

  // el: what is touched; map(event) gives the place on the game's own (maybe turned) screen
  attach(el, map) {
    this.el = el; this.map = map; el.style.touchAction = 'none'; const D = document, opt = { capture: true, passive: true }, mine = (e) => !this.glass || e.pointerType !== 'touch';
    if (this.glass) for (const k of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) D.addEventListener(k, (e) => this.touch(e), opt);
    el.addEventListener('pointerdown', (e) => { if (!mine(e)) return; if (e.isPrimary) for (const f of [...this.F.values()]) if (f.touch === (e.pointerType === 'touch')) this.gone(f.id); try { el.setPointerCapture(e.pointerId); } catch { /* a made-up pointer */ } this.down(e.pointerId, e, { isle: 1, b: e.button, touch: e.pointerType === 'touch' }); this.think(); });
    el.addEventListener('pointermove', (e) => { if (!mine(e)) return; const f = this.F.get(e.pointerId); if (!f) { const a = this.s.aim; if (e.pointerType === 'mouse' && a && !a.drag && this.s.free) this.s.aimAt(...map(e), 0); return; } f.shift = e.shiftKey; this.to(f, e); this.act(); });
    const up = (e) => { this.at(e); if (mine(e) && this.F.has(e.pointerId)) this.up(e.pointerId, e.type === 'pointerup'); }; for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, up);
    el.addEventListener('contextmenu', (e) => e.preventDefault()); D.addEventListener('click', (e) => { if (performance.now() < this.deaf) { e.stopPropagation(); e.preventDefault(); } }, true);
    const clear = () => this.clear(); D.addEventListener('visibilitychange', clear); addEventListener('pagehide', clear); addEventListener('blur', clear); addEventListener('orientationchange', clear);
  }
  // A note that lies over the island: a tap puts it away, and a finger that slides over it turns the island all the same
  through(note, hide) {
    this.notes.set(note, hide); const mine = (e) => !this.glass || e.pointerType !== 'touch'; let p = null; note.addEventListener('pointerdown', (e) => { if (mine(e)) p = { id: e.pointerId, e }; }); note.addEventListener('pointerup', (e) => { if (p && mine(e)) hide(); p = null; }); note.addEventListener('pointercancel', () => { p = null; });
    note.addEventListener('pointermove', (e) => { if (!p || !mine(e) || e.pointerId !== p.id || Math.hypot(e.clientX - p.e.clientX, e.clientY - p.e.clientY) < 8) return; const q = p.e; p = null; hide(); try { this.el.setPointerCapture(e.pointerId); } catch { /* gone already */ } this.down(e.pointerId, q, { isle: 1, b: 0, touch: e.pointerType === 'touch' }); this.think(); });
  }

  // ---- the glass ---------------------------------------------------------------------------------------------
  touch(e) {
    if (this.seen === e) return; this.seen = e; this.now = when(e); const T = e.touches, there = new Set(); for (let i = 0; i < T.length; i++) there.add(T[i].identifier); const C = e.changedTouches, start = e.type === 'touchstart', end = e.type === 'touchend';
    // the ones that are not on the glass any more. Only an end that belongs to this very message is a real one
    const fresh = new Set(), over = new Set(); for (let i = 0; i < C.length; i++) (start ? fresh : over).add(C[i].identifier); for (const f of [...this.F.values()]) if (f.touch && (!there.has(f.id) || fresh.has(f.id))) { if (end && over.has(f.id)) this.up(f.id, true); else this.gone(f.id); }
    if (start) {
      for (let i = 0; i < C.length; i++) { const t = C[i], tar = t.target; if (!this.s.W || !this.s.free) continue; let hide = null; if (tar !== this.el) for (const [n, h] of this.notes) { if (!n.isConnected) this.notes.delete(n); else if (n.contains(tar)) hide = h; }
        const f = this.down(t.identifier, t, { touch: true, isle: tar === this.el ? 1 : 0, note: hide, press: tar !== this.el && !hide && !!tar.closest?.(PRESS), card: !!tar.closest?.('.hc,.sp') }); if (tar !== this.el) { const h = (q) => this.touch(q); f.off = () => { for (const k of ['touchmove', 'touchend', 'touchcancel']) tar.removeEventListener(k, h); }; for (const k of ['touchmove', 'touchend', 'touchcancel']) tar.addEventListener(k, h, { passive: true }); } } // what lies under a finger may be taken off the screen, and then only it still hears the finger
      this.think();
    } else if (e.type === 'touchmove') { for (let i = 0; i < C.length; i++) { const f = this.F.get(C[i].identifier); if (f) this.to(f, C[i]); } this.act(); }
  }

  at(e) { return e.timeStamp === undefined ? this.now : (this.now = when(e)); }

  // ---- one finger's life ---------------------------------------------------------------------------------------
  down(id, e, o) { const [x, y] = this.map(e), now = this.at(e), f = { id, x, y, x0: x, y0: y, sx: e.clientX, sy: e.clientY, t: now, far: 0, vx: 0, vy: 0, mt: 0, b: 0, ...o }; this.gone(id, 1); this.F.set(id, f); this.spin = null; if (f.isle) this.s.on.touch?.(); return f; }
  to(f, e) { const [x, y] = this.map(e), now = this.at(e), dx = x - f.x, dy = y - f.y, d = Math.max(4, now - (f.mt || now - 16)); if (dx || dy) { f.vx = f.vx * 0.6 + (dx / d) * 400; f.vy = f.vy * 0.6 + (dy / d) * 400; f.mt = now; } f.x = x; f.y = y; f.far = Math.max(f.far, Math.hypot(x - f.x0, y - f.y0)); if (f.note && f.far >= 8) { f.note(); f.note = null; f.isle = 1; this.think(); } }
  up(id, real) {
    const f = this.F.get(id), s = this.s, now = this.now; if (!f) return; const n = this.n, pair = this.pair, alone = f.isle && !f.rest && n === 1 && !f.paired, others = [...this.F.values()].filter((q) => q !== f && q.isle && !q.rest); if (f.joined) this.deaf = performance.now() + 90; this.gone(id, 1); if (real && f.note && f.far < 8) { f.note(); return; }
    // a tap: a short touch that stayed where it was. Fingers that have been lying there for long do not spoil it
    const tap = real && f.isle && !f.rest && f.far < (f.touch ? TAP : 6) && now - f.t < 650, lone = alone || (tap && now - f.t < 300 && others.every((q) => f.t - q.t > HOLD && q.far < STAY) && !pair?.on), a = s.aim && !s.aim.drag ? s.aim : null;
    if (a) { if (!this.n) { if (a.hold || !real || f.paired) a.hold = 0; else if (f.isle && !f.rest) s.on.drop?.(a); } this.think(); return; }
    if (tap && lone) { this.firm = f.far < 7 && now - f.t < 260; s.tap(f.x, f.y); } else if (real && alone && this.one?.go && now - f.mt < 60 && Math.hypot(f.vx, f.vy) > 90 && f.b !== 2) this.spin = [clamp(f.vx, -2600, 2600), clamp(f.vy, -1200, 1200)]; this.think();
  }
  gone(id, quiet) { const f = this.F.get(id); if (!f) return; f.off?.(); this.F.delete(id); if (!quiet) { if (!this.n && this.s.aim && !this.s.aim.drag) this.s.aim.hold = 0; this.think(); } }
  clear() { for (const f of this.F.values()) f.off?.(); this.F.clear(); this.pair = this.one = this.spin = null; const a = this.s.aim; if (a && !a.drag) a.hold = 0; }

  // ---- what they mean together -----------------------------------------------------------------------------------
  // called whenever a finger comes, goes, or changes its part
  think() {
    const s = this.s, now = this.now, R = s.R, L = [...this.F.values()].filter((f) => f.isle), newest = L.reduce((m, f) => Math.max(m, f.t), 0);
    // a thumb that holds the phone: at the rim of the glass, and it was lying still long before the others came
    for (const f of L) if (!f.rest && f.touch && f.far < 10 && newest - f.t > HOLD && this.rim(f)) f.rest = 1;
    const A = L.filter((f) => !f.rest).sort((a, b) => a.t - b.t);
    if (A.length >= 2) { const [a, b] = A; if (this.pair && this.pair.a === a && this.pair.b === b) return; if (this.one?.go && b.t - a.t < PAIR && this.one.at) { R.to.yaw = this.one.at[0]; R.to.pitch = this.one.at[1]; } a.paired = b.paired = 1; this.one = null; this.pair = { a, b, ...this.span(a, b), on: 0 }; if (s.aim && !s.aim.drag) s.aim.hold = 1; return; }
    const f = A[0]; if (!f) { this.pair = this.one = null; return; } if (this.one?.f === f) return; const stays = !!this.pair || f.paired; this.pair = null; this.one = { f, x: f.x, y: f.y, t: now, need: stays ? STAY : TURN, wait: stays ? 110 : 0, go: 0, at: [R.to.yaw, R.to.pitch] }; if (!stays && s.aim && !s.aim.drag) { s.aim.hold = 0; s.aimAt(f.x, f.y, 0); }
  }
  rim(f) { return Math.min(f.sx, f.sy, innerWidth - f.sx, innerHeight - f.sy) < EDGE; }
  span(a, b) { return { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: Math.atan2(b.y - a.y, b.x - a.x) }; }
  // called when fingers moved
  act() {
    const s = this.s, F = this.F; if (!s.W || !s.free) { this.clear(); return; } if (s.aim?.drag) return; // a hero in the hand: the island waits
    let again = 0; for (const f of F.values()) { if (f.rest && f.far > 18) { f.rest = 0; f.x0 = f.x; f.y0 = f.y; again = 1; } // the thumb went to work after all
      // the second finger of a pinch may come down on a card or a button beside the island
      if (!f.isle && !f.note && f.touch && f.far > 8) { const m = [...F.values()].find((q) => q !== f && q.isle && !q.rest && Math.abs(q.t - f.t) < (f.press ? PAIR : 2 * PAIR)); if (m) { f.isle = 1; f.joined = f.press; again = 1; } } }
    if (again) this.think(); if (this.pair) { this.pinch(); return; } const o = this.one; if (!o) return; const f = o.f; if (s.aim && !s.aim.hold) { if (!f.paired) s.aimAt(f.x, f.y, 0); return; }
    if (!o.go) { if (this.now - o.t < o.wait) { o.x = f.x; o.y = f.y; return; } if (Math.hypot(f.x - o.x, f.y - o.y) < o.need || s.noturn) return; o.go = 1; o.x = f.x; o.y = f.y; f.far = Math.max(f.far, TAP); return; }
    const dx = f.x - o.x, dy = f.y - o.y; o.x = f.x; o.y = f.y; if (f.b === 2 || f.shift) s.R.pan(dx, dy); else s.R.turn(dx, dy);
  }
  // Two fingers slide, zoom and turn, each only once it is really meant: fingers never keep perfectly still
  pinch() {
    const s = this.s, p = this.pair, n = this.span(p.a, p.b), R = s.R; if (!p.z && Math.abs(n.d - p.d) > 8) { p.z = 1; p.d = n.d - Math.sign(n.d - p.d) * 4; } if (!p.w) { const w = Math.abs(angDiff(p.r, n.r)); if (w > (p.z ? 0.34 : 0.2) && (w * n.d) / 2 > 16) { p.w = 1; p.r = n.r; } } if (!p.m && Math.hypot(n.x - p.x, n.y - p.y) > 5) { p.m = 1; p.x = n.x; p.y = n.y; } if (!(p.z || p.w || p.m)) return; p.on = 1;
    if (p.z) { R.zoom(clamp(p.d / n.d, 0.75, 1.33), n.x, n.y); p.d = n.d; } if (p.m) { R.pan(n.x - p.x, n.y - p.y); p.x = n.x; p.y = n.y; } if (p.w) { R.to.yaw += angDiff(p.r, n.r); p.r = n.r; } s.on.zoom?.();
  }
  // two real taps close together, both short and on the same spot
  twice(x, y) { const now = this.now, L = this.last, k = this.firm && now - L.t < 320 && Math.hypot(x - L.x, y - L.y) < 26; this.last = { t: k || !this.firm ? 0 : now, x, y }; return k; }
  // the island goes on turning a little after a quick finger
  fling(dt) { const q = this.spin; if (!q || this.n) return; this.s.R.turn(q[0] * dt, q[1] * dt); const k = Math.exp(-dt * 4.2); q[0] *= k; q[1] *= k; if (Math.hypot(q[0], q[1]) < 12) this.spin = null; }
}
