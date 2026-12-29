// Every sound is made here from noise and tones; nothing is downloaded.
{
  let ctx, out, noise, on = true; try { on = localStorage.getItem('emek-sound') !== 'off'; } catch {}
  const now = () => ctx.currentTime;
  const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  const hiss = (f0, f1, q, peak, a, d, type = 'bandpass', dt = 0) => { const t = now() + dt, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, peak, d); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + a + d + .05); };
  const tone = (f0, f1, peak, a, d, type = 'sine', dt = 0) => { const t = now() + dt, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); env(g, t, a, peak, d); o.connect(g).connect(out); o.start(t); o.stop(t + a + d + .05); };
  const S = {
    slash: k => { hiss(k === 2 ? 700 : 1100, k === 2 ? 4200 : 5200, 1.1, .34, .045, .16); tone(1900 + k * 260, 2700, .018, .01, .22, 'triangle', .03); },
    hit: n => { hiss(2600, 500, .8, .30, .004, .10); tone(210, 70, .30, .004, .12); if (n > 2) tone(320, 90, .16, .004, .14, 'sine', .03); },
    pop: () => { const f = 420 + Math.random() * 260; tone(f, f * 2.1, .10, .005, .13, 'triangle'); hiss(900, 3800, .7, .09, .01, .20); },
    hurt: () => { tone(190, 60, .42, .005, .26, 'triangle'); hiss(700, 160, .9, .30, .005, .20); },
    slam: () => { tone(95, 34, .6, .005, .45); hiss(340, 80, .6, .34, .005, .34, 'lowpass'); },
    heal: () => [523, 659, 784].forEach((f, i) => tone(f, f, .11, .01, .26, 'sine', i * .08)),
    gong: () => { for (const [f, p] of [[98, .34], [147, .16], [233, .09], [311, .05]]) tone(f, f * .985, p, .01, 2.4, 'sine'); hiss(900, 200, .5, .08, .005, .5); },
    drum: () => { for (const t of [0, .22, .33]) { tone(130, 58, .42, .004, .22, 'sine', t); hiss(500, 120, .7, .10, .003, .07, 'lowpass', t); } },
    over: () => [392, 330, 262, 196].forEach((f, i) => tone(f, f * .99, .15, .02, .55, 'triangle', i * .24)),
  };
  let last = {};
  G.sound = {
    get on() { return on; },
    set on(v) { on = v; try { localStorage.setItem('emek-sound', v ? 'on' : 'off'); } catch {} if (out) out.gain.value = v ? .8 : 0; },
    unlock() {                                       // must run inside a tap
      try {
        if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); const c = ctx.createDynamicsCompressor(); out = ctx.createGain(); out.gain.value = on ? .8 : 0; out.connect(c).connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
        const p = ctx.resume(); p && p.catch(() => {});
      } catch { ctx = null; }
    },
    play(n, a) { if (!ctx || !on || ctx.state !== 'running') return; const t = now(); if (t - (last[n] || -1) < .045) return; last[n] = t; try { S[n](a); } catch {} },
  };
}
