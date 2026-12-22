// Start here: read the progress, load fonts and the first island behind a loading bar, then open the title screen.
import { App } from './ui/app.js';
import { homeScreen } from './ui/home.js';
import { $, h, wait, load } from './ui/dom.js';
import { L } from './core/lang.js';
import { newRun, worldOf } from './core/run.js';
import { battleScreen } from './ui/battle.js';
import { resultScreen } from './ui/result.js';
import { levelsScreen, prepScreen, arenaOpen } from './ui/levels.js';
import { bakeryScreen } from './ui/bakery.js';
import { albumScreen } from './ui/album.js';
import { openSettings } from './ui/settings.js';

const LOAD = [['מחממים את התנור', 'Preheating the oven'], ['סופרים שוקולד צ׳יפס', 'Counting chocolate chips'], ['מעירים את הדמויות', 'Waking up the heroes'], ['מותחים את השבילים', 'Rolling out the roads'], ['מחביאים פירורי זהב', 'Hiding golden crumbs'], ['מזהירים את הסליימים', 'Warning the slimes'], ['מנפחים את הברווז הענק', 'Inflating the giant duck'], ['מורחים לדרקון קרם לחות', 'Moisturising the dragon']];
const fail = (e) => { console.error(e); const m = $('#boot .msg'); if (m) m.textContent = document.documentElement.dir === 'rtl' ? 'משהו נשבר. רעננו את הדף.' : 'Something broke. Please reload.'; };
async function boot() {
  const app = new App(), bar = $('#boot .bar i'), msg = $('#boot .msg'); window.app = app; let li = (Math.random() * LOAD.length) | 0, lt = 0; const step = (f) => { bar.style.transform = `scaleX(${f})`; if (performance.now() - lt > 900) { lt = performance.now(); const q = LOAD[li++ % LOAD.length]; msg.textContent = L(q[0], q[1]) + '…'; } };
  await app.save.load(); app.language(); step(0.05); const fonts = Promise.race([Promise.all([document.fonts.load('700 60px Fredoka', 'אב'), document.fonts.load('700 60px Fredoka', 'Ab1')]).catch(() => {}), wait(5)]);
  try { app.init3d(); } catch (e) { console.error(e); msg.textContent = L('הדפדפן הזה לא מצליח לצייר תלת־ממד (WebGL 2). נסו לעדכן אותו.', 'This browser cannot draw 3D (WebGL 2). Try updating it.'); return; } app.layout(); step(0.1); await Promise.all([fonts, load('icons', L('logo-he', 'logo-en'))]); step(0.2);
  // sound starts with the first tap, and the browser is asked to keep our storage
  let kept = false; const unlock = () => { app.audio.unlock(); if (!kept) { kept = true; try { navigator.storage?.persist?.()?.catch?.(() => {}); } catch { /* fine without it */ } } }; for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, unlock, { passive: true }); document.addEventListener('pointerdown', (e) => { const b = e.target.closest?.('button'); if (b && !b.dataset.quiet) app.audio.play('tap', { vol: 0.6 }); }, { passive: true });
  const re = () => { app.layout(); clearTimeout(re.t); re.t = setTimeout(() => app.layout(), 260); }; new ResizeObserver(re).observe(document.documentElement); addEventListener('resize', re); addEventListener('orientationchange', () => setTimeout(re, 80));
  app.home = (o) => app.go(homeScreen(o), { cut: o?.cut, again: o?.again }); // a game: { kind: 'level' | 'endless', L, tier, heat, arena } or { run } to go on with a kept one
  app.play = (o) => { const run = o.run || newRun(app.save, o); return app.go(battleScreen(run, o), { soft: !!o.ready }); }; app.resume = () => { const r = app.save.d.run; if (r) app.play({ run: r }); }; app.result = (run, g, out) => app.go(resultScreen(run, g, out)); void worldOf;
  app.menu = (n, o) => { const S = app.save, a = S.d.set.arena || 0; if (n === 'endless') app.go(prepScreen({ kind: 'endless', arena: arenaOpen(S, a) ? a : 0 })); else if (n === 'levels') app.go(o?.L === undefined ? levelsScreen() : prepScreen({ kind: 'level', L: o.L })); else if (n === 'bakery') app.go(bakeryScreen(o)); else if (n === 'album') app.go(albumScreen(o)); else if (n === 'settings') openSettings(app, o); else app.toast('gear', n); }; app.progress = ((p) => (f) => { p.call(app, f); if ($('#boot')) step(0.2 + 0.78 * f); })(app.progress); await app.go(homeScreen({ first: 1 }), { cut: true, again: 1 }); app.run(); step(1); await wait(0.12); const B = $('#boot'); B.classList.add('bye'); setTimeout(() => B.remove(), 600);
  // leaving and coming back
  const keep = () => { app.scr?.pause?.(); app.save.flush(); }; document.addEventListener('visibilitychange', () => { app.audio.sleep(document.hidden); if (document.hidden) keep(); else app.awake?.(); }); addEventListener('pagehide', keep);
  // the page itself never scrolls, zooms or selects
  for (const e of ['gesturestart', 'gesturechange', 'contextmenu', 'dragstart', 'selectstart']) document.addEventListener(e, (x) => { if (!x.target.closest?.('input,textarea')) x.preventDefault(); }, { passive: false }); document.addEventListener('touchmove', (x) => { if (!x.target.closest?.('input,textarea')) x.preventDefault(); }, { passive: false }); let lastTap = 0; document.addEventListener('touchend', (x) => { const n = Date.now(); if (n - lastTap < 320 && !x.target.closest?.('button,input,textarea,a')) x.preventDefault(); lastTap = n; }, { passive: false });
  let lock = null; app.awake = async () => { try { if (!lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch { /* not allowed, fine */ } }; document.addEventListener('pointerup', () => app.awake(), { passive: true });
  addEventListener('keydown', (e) => { if (e.target.closest?.('input,textarea')) return; if (e.key === 'Escape') { if (app.panels.length) { const p = app.panels[app.panels.length - 1]; if (!p.stay) app.close(p); } else app.scr?.back?.(); } else app.scr?.key?.(e); });
  // works without internet; a new version takes over only when nothing is loading, so two versions never mix
  if ('serviceWorker' in navigator && window.top === window && !window.claude && document.querySelector('link[rel=manifest]') && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) navigator.serviceWorker.register('sw.js').then((r) => { let last = Date.now(); const go = () => setTimeout(() => r.waiting?.postMessage('go'), 8000), check = () => { last = Date.now(); r.update().catch(() => {}); }; go(); setTimeout(check, 2500); r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => w.state === 'installed' && go()); }); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 36e5) check(); }); }).catch(() => {});
}
boot().catch(fail); void h;
