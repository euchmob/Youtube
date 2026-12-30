// One set of actions for touch, keyboard + mouse and gamepad.
import { clamp } from './core.js';
const KEYS = { KeyJ: 'light', KeyK: 'heavy', Space: 'dodge', KeyF: 'jump', KeyL: 'guard', ShiftLeft: 'sprint', KeyR: 'flask', KeyT: 'flaskB', KeyQ: 'lock', KeyE: 'use', KeyU: 'skill', KeyI: 'spell', Digit1: 'nextW', Digit2: 'nextS', KeyH: 'ride', KeyG: 'item', KeyC: 'sneak', Escape: 'menu', Tab: 'menu', KeyM: 'map' };
const PAD = { 0: 'jump', 1: 'dodge', 2: 'spell', 3: 'use', 4: 'guard', 5: 'light', 6: 'skill', 7: 'heavy', 8: 'map', 9: 'menu', 10: 'ride', 11: 'lock', 12: 'nextS', 13: 'flask', 14: 'nextW', 15: 'flaskB' };
export class Input {
  constructor(el) {
    this.el = el; this.move = { x: 0, y: 0 }; this.look = { x: 0, y: 0 }; this.held = {}; this.t0 = {}; this.queue = []; this.now = 0; this.mode = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys'; this.sens = 1; this.invert = false; this.keys = new Set(); this.stick = null; this.on = true; this.padWas = {};
    addEventListener('keydown', e => { if (e.repeat || !this.on && e.code !== 'Escape') return; const a = KEYS[e.code]; if (/^(Key[WASD]|Arrow)/.test(e.code)) this.keys.add(e.code); if (a) { e.preventDefault(); this.press(a); } this.setMode('keys'); });
    addEventListener('keyup', e => { this.keys.delete(e.code); const a = KEYS[e.code]; if (a) this.release(a); }); addEventListener('blur', () => { this.keys.clear(); for (const k in this.held) this.release(k); });
    this.drag = new Map(); const dn = e => { if (!this.on) return; if (e.pointerType === 'mouse') { this.setMode('keys'); if (document.pointerLockElement === el) { this.press(e.button === 2 ? 'guard' : e.button === 1 ? 'lock' : 'light'); return; } if (this.wantLock) { try { const p = el.requestPointerLock?.(); p?.catch?.(() => { }); } catch { } } if (e.button === 0) this.drag.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), m: 0, mouse: 1 }); return; } this.setMode('touch'); const left = e.clientX < innerWidth * .42 && e.clientY > innerHeight * .22; if (left && !this.stick) { this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; this.onstick?.(this.stick); } else this.drag.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), m: 0 }); };
    const mv = e => { if (e.pointerType === 'mouse' && document.pointerLockElement === el) { this.look.x += e.movementX * .0023 * this.sens; this.look.y += e.movementY * .0020 * this.sens; return; } const s = this.stick; if (s && s.id === e.pointerId) { s.x = e.clientX; s.y = e.clientY; const R = this.R || 56; let dx = s.x - s.x0, dy = s.y - s.y0; const d = Math.hypot(dx, dy); if (d > R * 1.35) { const k = (d - R * 1.35) / d; s.x0 += dx * k; s.y0 += dy * k; dx = s.x - s.x0; dy = s.y - s.y0; } this.onstick?.(s); return; } const d = this.drag.get(e.pointerId); if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.m += Math.abs(dx) + Math.abs(dy); const k = d.mouse ? .0045 : .0062 * Math.min(1.25, 700 / Math.max(innerWidth, 500) + .35); this.look.x += dx * k * this.sens; this.look.y += dy * k * .82 * this.sens; };
    const up = e => { if (e.pointerType === 'mouse') { if (e.button === 2) this.release('guard'); if (e.button === 0) this.release('light'); } if (this.stick?.id === e.pointerId) { this.stick = null; this.onstick?.(null); } this.drag.delete(e.pointerId); };
    el.addEventListener('pointerdown', dn); addEventListener('pointermove', mv, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault()); el.addEventListener('wheel', e => { this.onwheel?.(Math.sign(e.deltaY)); }, { passive: true });
    for (const ev of ['touchstart', 'touchmove']) el.addEventListener(ev, e => e.preventDefault(), { passive: false });
  }
  setMode(m) { if (this.mode !== m) { this.mode = m; this.onmode?.(m); } }
  press(a) { if (this.held[a]) return; this.held[a] = true; this.t0[a] = this.now; this.queue.push({ a, t: this.now }); this.onpress?.(a); }
  release(a) { if (!this.held[a]) return; this.held[a] = false; this.queue.push({ a: a + '-', t: this.now, d: this.now - this.t0[a] }); }
  heldFor(a) { return this.held[a] ? this.now - this.t0[a] : 0; }
  /** takes a buffered press younger than `age` seconds */
  take(a, age = .34) { for (let i = 0; i < this.queue.length; i++) { const q = this.queue[i]; if (q.a === a && this.now - q.t <= age) { this.queue.splice(i, 1); return q; } } return null; }
  peek(a, age = .34) { return this.queue.some(q => q.a === a && this.now - q.t <= age); }
  clear() { this.queue.length = 0; }
  update(dt) {
    this.now += dt; this.queue = this.queue.filter(q => this.now - q.t < .6); let x = 0, y = 0; const K = this.keys; if (K.has('KeyW') || K.has('ArrowUp')) y += 1; if (K.has('KeyS') || K.has('ArrowDown')) y -= 1; if (K.has('KeyA') || K.has('ArrowLeft')) x -= 1; if (K.has('KeyD') || K.has('ArrowRight')) x += 1; if (x && y) { x *= .7071; y *= .7071; }
    const s = this.stick; if (s) { const R = this.R || 56; let dx = (s.x - s.x0) / R, dy = (s.y - s.y0) / R; const d = Math.hypot(dx, dy); if (d > .14) { const k = Math.min(1, (d - .14) / .74) / d; x = dx * k; y = -dy * k; } }
    const gp = navigator.getGamepads?.()?.[0]; if (gp && gp.connected) { const dz = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84, gx = dz(gp.axes[0] || 0), gy = dz(gp.axes[1] || 0); if (gx || gy) { x = gx; y = -gy; this.setMode('pad'); } this.look.x += dz(gp.axes[2] || 0) * 2.9 * dt * this.sens; this.look.y += dz(gp.axes[3] || 0) * 2.0 * dt * this.sens; gp.buttons.forEach((b, i) => { const a = PAD[i]; if (!a) return; const on = b.pressed || b.value > .5; if (on && !this.padWas[i]) { this.setMode('pad'); this.press(a); } if (!on && this.padWas[i]) this.release(a); this.padWas[i] = on; }); }
    if (!this.on) { x = y = 0; } this.move.x = clamp(x, -1, 1); this.move.y = clamp(y, -1, 1);
  }
  takeLook() { const l = { x: this.look.x, y: this.look.y * (this.invert ? -1 : 1) }; this.look.x = this.look.y = 0; return l; }
  buzz(ms) { if (this.vib !== false && this.mode === 'touch') try { navigator.vibrate?.(ms); } catch { } if (this.mode === 'pad') try { navigator.getGamepads()[0]?.vibrationActuator?.playEffect('dual-rumble', { duration: ms * 3, strongMagnitude: .6, weakMagnitude: .5 }); } catch { } }
}
