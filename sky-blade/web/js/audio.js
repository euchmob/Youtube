// Sound: a sprite sheet of effects placed around the listener, music that hands over to itself without a seam,
// and the air of every land. Everything waits for the first touch, as browsers ask.
import { clamp, damp, rnd } from './core.js';
const A = 'assets/audio/';
// how far a sound carries (m until it is half as loud) and how much of the hall it gets
const FAR = { dragon: 60, roar: 34, howl: 40, thunder: 50, storm: 34, boom: 26, quake: 26, wings: 24, breath: 20, moon: 24, crown: 24, hole: 26, beam: 24, swordfall: 20, vow: 20, stars: 20, clock: 26, break: 20, iai: 16, parry: 16, crit: 16, guardbreak: 16, wave: 15, zap: 15, fire: 14, step: 5, stepS: 6, stepN: 6, stepA: 5, hoof: 9, guard: 5, bud: 5 };
const DUCK = { win: .25, death: .12, level: .5, found: .6, healbig: .7, dragon: .55, thunder: .7, crit: .8, parry: .8 };
const WET = { r1: .10, r2: .26, r3: .14, r4: .22, r5: .30, rv: .42 };

class Track { // one music player with its own fader. streams through <audio>; if a page refuses that, plays from memory
  constructor(au) {
    this.au = au; this.id = null; this.on = false; this.v = 0; this.to = 0; this.sp = 1; const c = au.ctx; this.g = c.createGain(); this.g.gain.value = 0; this.g.connect(au.lp); this.el = new Audio(); this.el.preload = 'auto'; this.el.playsInline = true; try { c.createMediaElementSource(this.el).connect(this.g); } catch { au.mem = true; }
    this.el.onerror = () => { if (this.on && !au.mem) { au.mem = true; this.go(); } };
  }
  start(id, v = 1, sp = 1.2) { this.halt(); this.id = id; this.on = true; this.to = v; this.sp = sp; this.v = sp > 5 ? v : 0; this.at = 0; if (!this.au.mem) { const u = new URL(A + 'm_' + id + '.mp3', document.baseURI).href; const k = this.el.seekable; if (this.el.src !== u || !k.length || !(k.end(0) > 1)) this.el.src = u; else this.el.currentTime = 0; } this.set(); this.go(); }
  go() {
    if (!this.au.mem) { this.el.muted = false; const p = this.el.play(); p?.catch?.(e => { if (e?.name === 'NotSupportedError' && !this.au.mem) { this.au.mem = true; if (this.on) this.go(); } else if (e?.name !== 'AbortError') this.wait = true; }); return; }
    const id = this.id, c = this.au.ctx; if (this.s) return; this.au.song(id).then(b => { if (!b || !this.on || this.id !== id || this.s) return; const s = this.s = c.createBufferSource(); s.buffer = b; s.connect(this.g); s.start(0, this.at || 0); this.t0 = c.currentTime - (this.at || 0); s.onended = () => { if (this.s === s) this.over = true; }; });
  }
  halt() { this.over = false; if (this.s) { const s = this.s; this.s = null; s.onended = null; try { s.stop(); } catch { } } if (!this.el.paused) this.el.pause(); }
  sleep() { if (!this.au.mem) this.el.pause(); } // in memory mode the whole context sleeps
  get time() { return this.au.mem ? this.s ? this.au.ctx.currentTime - this.t0 : 0 : this.el.currentTime; }
  fade(to, sp) { this.to = to; this.sp = sp; }
  set() { this.g.gain.setTargetAtTime(this.v, this.au.ctx.currentTime, .02); }
  tick(dt) { if (!this.on) return; if (this.v !== this.to) { const d = this.to - this.v, m = dt * this.sp; this.v = Math.abs(d) <= m ? this.to : this.v + Math.sign(d) * m; this.set(); } if (this.v <= 0 && this.to <= 0 || (this.au.mem ? this.over : this.el.ended)) { this.on = false; this.halt(); this.v = 0; this.set(); } }
}

export class Au {
  constructor(save) { this.save = save; this.want = null; this.reg = null; this.last = new Map(); this.n = 0; this.buf = {}; this.amb = {}; this.hid = false; this.low = 1; this.rest = 0; this.p = { x: 0, y: 0, z: 0 }; this.r = { x: 1, z: 0 }; this.hb = 0; }
  /** fetch the effects early, so the first touch already has a voice */
  prefetch() { return this.pre ||= Promise.all([fetch(A + 'index.json').then(r => r.json()), ...['sfx', 'big'].map(f => fetch(A + f + '.mp3').then(r => r.arrayBuffer()))]).catch(() => null); }
  /** called from a touch, a click or a key */
  unlock(ev) {
    const ua = navigator.userActivation; if (ua ? !ua.isActive && ev : ev?.type === 'pointerdown') return; // a touch counts only when it ends
    if (this.ctx) { if (this.ctx.state !== 'running' && !this.hid) this.ctx.resume?.().catch(() => { }); for (const t of this.tr) if (t.wait) { t.wait = false; if (t.on) t.go(); } return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; let c; try { c = this.ctx = new C({ latencyHint: 'interactive' }); } catch { return; } c.resume?.().catch(() => { });
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; to && g.connect(to); return g; };
    const L = c.createDynamicsCompressor(); L.threshold.value = -9; L.knee.value = 8; L.ratio.value = 9; L.attack.value = .003; L.release.value = .16; L.connect(c.destination); this.out = G(1, L);
    this.bS = G(1, this.out); this.bM = G(1, this.out); this.dk = G(1, this.bM); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.lp.Q.value = .3; this.lp.connect(this.dk); this.bA = G(1, this.out); this.big = G(1, this.out);
    // a hall made of noise, for tails
    if (this.save.opt.q !== 'low') { const n = Math.floor(c.sampleRate * 1.9), b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate, a = Math.exp(-t * 3.4) * (1 - Math.exp(-t * 60)); y += (rnd(-1, 1) - y) * (.62 - .4 * t / 1.9); d[i] = y * a; } } const R = c.createConvolver(); R.buffer = b; this.wet = G(.12, R); R.connect(this.bS); }
    this.tr = [new Track(this), new Track(this), new Track(this)]; this.vol();
    // every player is started once inside the touch; afterwards the game may start them by itself
    const first = this.want; if (first) this.play1(first, 1.2); for (const t of this.tr) if (!t.on) { t.el.src = A + 'a_r1.mp3'; t.el.muted = true; t.el.play()?.then(() => { if (!t.on) t.el.pause(); }).catch(() => { }); }
    this.prefetch().then(async r => { if (!r) return; const [ix, ...L] = r; this.ix = ix; await Promise.all(['sfx', 'big'].map(async (f, i) => { const b = await this.dec(L[i]); if (!b) return; const d = b.getChannelData(0); let k = 0; const m = Math.floor(b.sampleRate * .2); while (k < m && Math.abs(d[k]) < .3) k++; this.buf[f] = b; b.off = k < m ? k / b.sampleRate - ix.mark : 0; })); if (this.reg) this.air(this.reg); });
  }
  dec(ab) { return new Promise(r => { try { const p = this.ctx.decodeAudioData(ab, r, () => r(null)); p?.catch?.(() => r(null)); } catch { r(null); } }); }
  vol() { if (!this.ctx) return; const o = this.save.opt, t = this.ctx.currentTime, m = o.mus ?? .7, s = o.sfx ?? .9; this.musV = m * m * 1.6; this.bM.gain.setTargetAtTime(this.musV, t, .05); this.bS.gain.setTargetAtTime(s * s * 1.15, t, .05); this.big.gain.setTargetAtTime(Math.max(s * s, m * m) * 1.1, t, .05); this.bA.gain.setTargetAtTime(s * s * .85, t, .05); }

  // ---- effects
  voice(name, vol, rate, pan, cut, wet, delay = 0) {
    const e = this.ix?.s[name]; if (!e || !this.ctx || this.hid || vol < .012) return; const b = this.buf[e[0]]; if (!b) return; const c = this.ctx, now = c.currentTime, l = this.last.get(name) ?? -1; if (now - l < (e.length > 2 ? .035 : .05) && e[0] === 'sfx') return; if (this.n > 26 && vol < .4 || this.n > 40) return; this.last.set(name, now);
    let k = 1 + Math.floor(Math.random() * (e.length - 1)); if (e.length > 2 && e.i === k) k = 1 + k % (e.length - 1); e.i = k; const [o, d] = e[k], s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; let x = s;
    if (cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = .4; x.connect(f); x = f; } x.connect(g); x = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); x = p; }
    x.connect(e[0] === 'big' ? this.big : this.bS); if (this.wet && wet) { const w = c.createGain(); w.gain.value = wet; x.connect(w).connect(this.wet); }
    this.n++; s.onended = () => { this.n--; x.disconnect(); g.disconnect(); }; s.start(now + delay, Math.max(0, o + (b.off || 0)), d); if (DUCK[name]) this.press(DUCK[name], d * .7); return s;
  }
  play(name, vol = 1, rate = 1) { this.voice(name, vol, rate, 0, 0, .5); }
  at(name, pos, vol = 1, rate = 1) {
    if (!pos) return this.play(name, vol, rate); const dx = pos.x - this.p.x, dy = (pos.y || 0) - this.p.y, dz = pos.z - this.p.z, d = Math.hypot(dx, dy, dz), f = FAR[name] || 12; if (d > f * 9) return;
    const g = vol / (1 + Math.pow(Math.max(0, d - 3) / f, 1.7)), pn = d > .8 ? clamp((dx * this.r.x + dz * this.r.z) / d, -1, 1) * Math.min(.75, d / 9) : 0; this.voice(name, g, rate, pn, d > f * 1.2 ? Math.max(900, 9000 * f / d) : 0, .5 + Math.min(1.3, d / f * .6), d > 40 ? d / 340 : 0);
  }
  /** push the music down for a moment */
  press(k, t) { this.dT = Math.max(this.dT || 0, t); this.dK = Math.min(this.dK ?? 1, k); }
  duck() { this.press(.1, 5); }

  // ---- music
  /** a scene or a fight asks for its own piece; null gives the land its music back */
  music(id) { if (id === undefined) id = null; if (this.want === id) return; const was = this.want; this.want = id; if (id === 'title') { this.reg = null; this.ctx && this.air(null); } if (!this.ctx) return; if (id) this.play1(id, ['mini', 'roam', 'sahar', 'dragon', 'eitan', 'king', 'layla'].includes(id) ? 6 : .7); else { for (const t of this.tr) if (t.on) t.fade(0, .4); this.now = null; this.rest = 6; } }
  play1(id, sp) { if (!this.ctx) return; for (const t of this.tr) if (t.on) t.fade(0, sp > 3 ? 1.1 : .55); this.rest = 0; const t = this.free(); t.start(id, 1, sp); this.now = t; }
  free() { return this.tr.find(t => !t.on) || this.tr.reduce((a, b) => b.v < a.v ? b : a); }
  region(id) { if (!id || id === this.reg) return; this.reg = id; if (!this.ctx) return; if (this.wet) this.wet.gain.setTargetAtTime(WET[id] ?? .12, this.ctx.currentTime, 1.5); this.air(id); if (!this.want) { for (const t of this.tr) if (t.on) t.fade(0, .3); this.rest = 3; } }
  /** the wind, water, embers or void of a land, crossfaded */
  async air(f) {
    if (!this.ctx) return; for (const k in this.amb) if (k !== f) { const a = this.amb[k]; a.g?.gain.setTargetAtTime(0, this.ctx.currentTime, 1.2); if (a.s) { const s = a.s; a.s = null; s.stop(this.ctx.currentTime + 7); } } if (!f) return; let a = this.amb[f] ||= {}; if (a.s) { a.g.gain.setTargetAtTime(1, this.ctx.currentTime, 1.2); return; }
    if (!a.b) { a.p ||= fetch(A + 'a_' + f + '.mp3').then(r => r.arrayBuffer()).then(b => this.dec(b)).catch(() => null); a.b = await a.p; a.p = null; } if (!a.b || a.s || this.reg !== f) return; const c = this.ctx, s = c.createBufferSource(); a.g = c.createGain(); a.g.gain.value = 0; a.g.gain.setTargetAtTime(1, c.currentTime, 1.6); s.buffer = a.b; s.loop = true; s.loopStart = .15; s.loopEnd = .15 + 26; s.connect(a.g).connect(this.bA); s.start(0, .15 + Math.random() * 20); a.s = s;
    const ks = Object.keys(this.amb).filter(k => k !== f && !this.amb[k].s); if (ks.length > 2) delete this.amb[ks[0]];
  }
  /** a hum that lives at a place: the buds */
  hum(v) { const c = this.ctx, e = this.ix?.s.bud; if (!e || !this.buf.sfx) return; if (!this.hm) { if (v < .02) return; const [o, d] = e[1], b = this.buf.sfx, s = c.createBufferSource(), g = c.createGain(); g.gain.value = 0; s.buffer = b; s.loop = true; s.loopStart = o + (b.off || 0); s.loopEnd = s.loopStart + d; s.connect(g).connect(this.bS); s.start(0, s.loopStart); this.hm = { s, g, v: 0 }; } if (Math.abs(this.hm.v - v) > .01) { this.hm.v = v; this.hm.g.gain.setTargetAtTime(v, c.currentTime, .25); } }

  // ---- every frame
  listen(cam, G) {
    const c = this.ctx; if (!c || this.hid) return; const t = performance.now() * .001, dt = Math.min(.1, t - (this.t0 || t)); this.t0 = t; const P = G?.pl, f = P ? P.pos : cam.position, e = cam.matrixWorld.elements; this.p.x = f.x; this.p.y = f.y + (P ? 1.2 : 0); this.p.z = f.z; const m = Math.hypot(e[0], e[2]) || 1; this.r.x = e[0] / m; this.r.z = e[2] / m;
    // hand a piece over to itself while its last chord still rings
    const T = this.now, M = T && this.ix?.m[T.id]; if (T?.on && T.to > 0 && M && T.time >= M[0] - .02) { if (this.want === T.id && M[2]) { const n = this.free(); if (n !== T) n.start(T.id, 1, 99); else T.start(T.id, 1, 99); this.now = n; } else if (!this.want) { this.now = null; this.rest = rnd(24, 44); } else this.now = null; }
    for (const q of this.tr) q.tick(dt);
    if (!this.want && this.reg && this.rest > 0 && !this.now?.on) { this.rest -= dt; if (this.rest <= 0 && !(G?.boss)) { this.rest = 0; const id = this.reg === 'rv' ? 'void' : this.reg; if (!this.want) { const n = this.free(); n.start(id, .82, .35); this.now = n; } else this.rest = 2; } }
    if (this.dT > 0) { this.dT -= dt; if (this.dT <= 0) this.dK = 1; } const talk = G?.talk?.on || G?.paused ? .62 : 1, k = (this.dT > 0 ? this.dK : 1) * talk; this.dv = damp(this.dv ?? 1, k, this.dT > 0 ? 7 : 1.6, dt); if (Math.abs(this.dv - (this.dl ?? -1)) > .008) { this.dl = this.dv; this.dk.gain.setTargetAtTime(this.dv, c.currentTime, .04); }
    const mt = G?.menu?.isOpen ? 1100 : P && !P.dead && P.hp < P.hpMax * .22 ? 2600 : 18000; if (mt !== this.mt) { this.mt = mt; this.lp.frequency.setTargetAtTime(mt, c.currentTime, .22); }
    if (P && G.free && !P.dead && P.hp < P.hpMax * .25) { this.hb -= dt; if (this.hb <= 0) { this.hb = .55 + 1.6 * P.hp / P.hpMax; this.play('heart', .75); } }
    if (P && G.pop) { let v = 0; for (const b of G.pop.buds) { const d = Math.hypot(b.pos.x - f.x, b.pos.z - f.z), R = b.lit ? 13 : 24; if (d < R) v = Math.max(v, (b.lit ? .8 : .6) * (1 - d / R) ** 1.5); } this.hum(v); } else if (this.hm) this.hum(0);
  }
  /** the page went out of sight, or came back */
  hush(b) { this.hid = b; if (!this.ctx) return; if (b) { for (const t of this.tr) if (t.on) t.sleep(); this.ctx.suspend?.().catch(() => { }); } else { this.t0 = 0; this.ctx.resume?.().catch(() => { }); for (const t of this.tr) if (t.on) t.go(); } }
  /** a whole piece in memory; the last two are kept */
  song(id) { this.songs ||= new Map(); let p = this.songs.get(id); if (!p) { p = fetch(A + 'm_' + id + '.mp3').then(r => r.arrayBuffer()).then(b => this.dec(b)).catch(() => null); this.songs.set(id, p); if (this.songs.size > 2) this.songs.delete(this.songs.keys().next().value); } return p; }
}
