// Mixer: plays effects and music, unlocks on the first tap, sleeps with the app.
import { SFX, SFX_IDS, renderSfx } from './sfx.js';
import { SONGS, renderLayer } from './songs.js';
const SR_FX = 44100, SR_MU = 32000, nap = (t) => new Promise((r) => setTimeout(r, t));

export class GameAudio {
  constructor() {
    this.ctx = null; this.fx = {}; this.songs = {}; this.wantS = {}; this.cur = null; this.want = null; this.heat = 0; this.last = {}; this.live = {}; this.n = 0; this.vol = { sfx: 1, music: 1 }; this.solo = true; this.hidden = false; this.missing = new Set();
    try { this.w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); this.w.onmessage = ({ data }) => this.got(data); this.w.onerror = (e) => { e.preventDefault?.(); if (!this.w) return; this.w = null; this.alone(); }; this.w.postMessage({ sfx: true, sr: SR_FX }); } catch { this.w = null; this.alone(); }
  }
  // no worker available: compose here, one small piece at a time
  async alone() { for (const k of SFX_IDS) { if (this.fx[k]) continue; this.got({ set: { [k]: renderSfx(k, SR_FX) }, sr: SR_FX }); await nap(12); } for (const s in this.wantS) if (!this.songs[s]) await this.compose(s); }
  async compose(song) { if (this.busy) return; this.busy = song; const cache = new Map(), out = []; for (let i = 0; i < SONGS[song].layers.length; i++) { await nap(60); out.push(renderLayer(song, i, SR_MU, cache)); } this.busy = null; this.got({ song, sr: SR_MU, out }); for (const s in this.wantS) if (!this.songs[s]) return this.compose(s); }
  got({ set, song, sr, out }) {
    const mk = (chs) => { const b = new AudioBuffer({ numberOfChannels: chs.length, length: chs[0].length, sampleRate: sr }); chs.forEach((c, i) => b.copyToChannel(c, i)); return b; };
    if (set) for (const k in set) this.fx[k] = mk([set[k]]); if (song) { delete this.wantS[song]; this.songs[song] = out.map(mk); if (this.want === song) this.start(song); }
  }
  // call from a real tap; safe to call on every tap
  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    if (this.ctx && this.ctx.state === 'running') { const t = this.ctx.currentTime, now = performance.now(); if (this.seen && now - this.seen[1] > 1500 && t === this.seen[0]) { try { this.ctx.close(); } catch { /* already gone */ } this.ctx = null; } else { if (!this.seen || now - this.seen[1] > 1500) this.seen = [t, now]; return; } }
    if (!this.ctx) {
      this.session(); const c = (this.ctx = new AC({ latencyHint: 'interactive' })), comp = c.createDynamicsCompressor(); comp.threshold.value = -13; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.16; comp.knee.value = 8; this.out = c.createGain(); this.out.gain.value = 0.95; comp.connect(this.out); this.out.connect(c.destination);
      this.bus = c.createGain(); this.bus.gain.value = this.vol.sfx; this.bus.connect(comp); this.mus = c.createGain(); this.mus.gain.value = this.vol.music * 0.5; this.duckG = c.createGain(); this.mus.connect(this.duckG); this.duckG.connect(comp); this.cur = null; this.seen = null;
      const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0); c.onstatechange = () => { if (c.state === 'running' && this.want && !this.cur) this.music(this.want, true); };
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); if (this.want && !this.cur) this.music(this.want, true);
  }
  // iPhone: 'playback' keeps the sound on even when the phone's ring switch is off
  session() { try { if (navigator.audioSession) navigator.audioSession.type = this.solo ? 'playback' : 'ambient'; } catch { /* not supported */ } }
  setSolo(v) { this.solo = v; this.session(); }
  setVol(k, v) { this.vol[k] = v; if (!this.ctx) return; const g = k === 'sfx' ? this.bus : this.mus; g.gain.setTargetAtTime(k === 'sfx' ? v : v * 0.5, this.ctx.currentTime, 0.04); }
  sleep(h) { this.hidden = h; if (!this.ctx) return; if (h) this.ctx.suspend().catch(() => {}); else { this.seen = null; this.ctx.resume().catch(() => {}); } }

  play(name, { vol = 1, rate = 1, wait = 0, x = 0 } = {}) {
    const c = this.ctx; if (!c || c.state !== 'running' || this.hidden || !this.vol.sfx) return; const b = this.fx[name], d = SFX[name]; if (!d) { this.missing.add(name); return; } if (!b) return;
    const t = c.currentTime + wait, gap = d[3] ?? 0.05, max = d[4] ?? 2, L = this.last[name]; if (L !== undefined && t - L < gap && t >= L) return; if ((this.live[name] || 0) >= max || (this.n > 26 && d[1] < 0.7)) return; this.last[name] = t;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate * (gap ? 0.97 + Math.random() * 0.06 : 1); g.gain.value = vol; s.connect(g); let tail = g; if (x && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.6, Math.min(0.6, x * 0.13)); g.connect(p); tail = p; } tail.connect(this.bus);
    this.live[name] = (this.live[name] || 0) + 1; this.n++; s.onended = () => { this.live[name]--; this.n--; tail.disconnect(); if (tail !== g) g.disconnect(); }; s.start(t); return s;
  }
  // a few made-up words in a character's voice; r = pitch
  say(r = 1, n = 3, vol = 0.8) { let t = 0; for (let i = 0; i < n; i++) { const k = i === n - 1 ? 5 : (Math.random() * 5) | 0; this.play('vo' + k, { rate: r * (0.9 + Math.random() * 0.24), vol, wait: t }); t += (k === 5 ? 0.2 : 0.095) / Math.sqrt(r); } }

  prepare(name) { if (this.songs[name] || this.wantS[name]) return; this.wantS[name] = 1; if (this.w) this.w.postMessage({ song: name, sr: SR_MU }); else this.compose(name); }
  music(name, now) { if (!name) { this.want = null; this.fade(1.2); return; } if (this.want === name && this.cur?.name === name) return; this.want = name; for (const s in this.songs) if (s !== name && s !== 'menu' && s !== 'boss' && s !== this.keep && s !== this.cur?.name) delete this.songs[s]; if (this.songs[name]) this.start(name, now); else this.prepare(name); }
  fade(t = 0.9) { const c = this.cur, x = this.ctx; if (!c || !x) return; this.cur = null; const T = x.currentTime; c.g.gain.cancelScheduledValues(T); c.g.gain.setTargetAtTime(0, T, t / 4); for (const s of c.src) s.stop(T + t + 0.2); setTimeout(() => c.g.disconnect(), t * 1000 + 600); }
  start(name) {
    const x = this.ctx; if (!x || !this.songs[name]) return; if (this.cur) this.fade(0.8); const g = x.createGain(), T = x.currentTime + 0.06; g.gain.setValueAtTime(0.0001, T); g.gain.setTargetAtTime(1, T, 0.25); g.connect(this.mus);
    const src = [], lay = []; this.songs[name].forEach((b, i) => { const s = x.createBufferSource(), v = x.createGain(); s.buffer = b; s.loop = true; v.gain.value = i ? this.heat * 0.85 : 1; s.connect(v); v.connect(g); s.start(T); src.push(s); lay.push(v); }); this.cur = { name, g, src, lay };
  }
  // 0 = calm, 1 = battle
  intensity(k) { if (this.heat === k) return; this.heat = k; if (this.cur?.lay[1]) this.cur.lay[1].gain.setTargetAtTime(k * 0.85, this.ctx.currentTime, k ? 0.35 : 0.9); }
  duck(k = 0.25, t = 1) { if (!this.ctx) return; const g = this.duckG.gain, T = this.ctx.currentTime; g.cancelScheduledValues(T); g.setTargetAtTime(k, T, 0.03); g.setTargetAtTime(1, T + t, 0.4); }
}
