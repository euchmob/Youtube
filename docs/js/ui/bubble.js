// Speech bubbles that stick to things in the 3D world.
import { h } from './dom.js';
export function bubbles(app, host) {
  const el = h('div.bubs'), L = [], P = [0, 0, 0]; void host;
  return { el, busy: () => L.length > 0,
    say(text, at, T = 2.6, cls = '') { for (const b of L) if (b.at === at || L.length > 1) b.t = 9e9; const e = h('div.bub' + (cls ? '.' + cls : ''), h('span', text)); el.append(e); L.push({ e, at, t: 0, T }); this.frame(0); },
    frame(dt) { for (let i = L.length - 1; i >= 0; i--) { const b = L[i], p = b.at(); b.t += dt; if (b.t > b.T || !p) { b.e.remove(); L.splice(i, 1); continue; } app.rig.screen(p[0], p[1], p[2], P); const w = b.w || (b.w = b.e.firstChild.offsetWidth), m = w / 2 + 6, x = Math.max(m, Math.min(app.w - m, P[0])), dx = Math.max(-w / 2 + 16, Math.min(w / 2 - 16, P[0] - x)); b.e.style.transform = `translate(${x.toFixed(1)}px,${Math.max(b.e.offsetHeight + 30, P[1]).toFixed(1)}px)`; b.e.style.setProperty('--dx', dx.toFixed(0) + 'px'); b.e.classList.toggle('bye', b.t > b.T - 0.18); } },
    clear() { for (const b of L) b.e.remove(); L.length = 0; } };
}
