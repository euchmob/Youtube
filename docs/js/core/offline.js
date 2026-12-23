// Playing without internet (sw.js does the keeping), and how a new version comes in: only while nothing is going on.
const sw = navigator.serviceWorker;
const possible = () => !!sw && window.top === window && !window.claude && !!document.querySelector('link[rel=manifest]') && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'));
export class Offline {
  // calm() says whether the page may start again right now
  constructor(calm) { this.calm = calm; this.can = possible(); this.kept = 0; this.all = 0; this.on = null; this.reg = null; this.stale = 0; this.asked = 0; this.last = 0; }
  // before anything loads: if a new version is already waiting, start with it. True means the page is about to reload
  async first() {
    if (!this.can || !sw.controller) return false; const r = await Promise.race([sw.getRegistration().catch(() => null), new Promise((f) => setTimeout(f, 700))]); if (!r?.waiting || !this.may()) return false;
    return new Promise((f) => { const t = setTimeout(() => f(false), 2500); sw.addEventListener('controllerchange', () => { clearTimeout(t); f(true); location.reload(); }, { once: true }); r.waiting.postMessage('go'); });
  }
  may() { try { const n = Date.now(); if (n - (+sessionStorage.getItem('cookie-swap') || 0) < 60000) return false; sessionStorage.setItem('cookie-swap', String(n)); return true; } catch { return false; } }
  start() {
    if (!this.can) return; const had = !!sw.controller; sw.addEventListener('controllerchange', () => { if (had) { this.stale = 1; this.rest(); } });
    sw.addEventListener('message', (e) => { const m = e.data; if (!m || (m.kept === undefined && !m.stop)) return; if (m.stop) this.asked = 0; else { this.kept = m.kept; this.all = m.all; } this.on?.(); });
    sw.register('sw.js').then((r) => { this.reg = r; this.last = Date.now(); setTimeout(() => r.update().catch(() => {}), 4000); }).catch(() => {}); document.addEventListener('visibilitychange', () => { if (!document.hidden && this.reg && Date.now() - this.last > 18e5) { this.last = Date.now(); this.reg.update().catch(() => {}); } });
  }
  get full() { return this.all > 0 && this.kept >= this.all; }
  // fetch everything that is still missing, a few files at a time
  async fill() { if (!this.can || this.full || (this.asked && Date.now() - this.asked < 60000)) return; this.asked = Date.now(); const r = await sw.ready; r.active?.postMessage('fill'); }
  // called whenever the title screen is up: the moment to bring in a new version
  rest() { if (!this.can || !this.calm()) return; if (this.stale) { if (this.may()) location.reload(); return; } if (this.reg?.waiting) this.reg.waiting.postMessage('go'); }
}
