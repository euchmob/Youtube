// Start here: load fonts, warm everything up behind a loading bar, then open the title screen.
import { App } from './ui/app.js';
import { homeScreen } from './ui/home.js';
import { h, $, wait } from './ui/dom.js';
import { S, t, tr } from './data/strings.js';
import { HERO_IDS } from './data/heroes.js';
import { MOBS } from './data/mobs.js';

const fail = (e) => { console.error(e); const m = $('#boot .msg'); if (m) m.textContent = document.documentElement.dir === 'rtl' ? 'משהו נשבר. רעננו את הדף.' : 'Something broke. Please reload.'; };
async function boot() {
  const app = new App(), bar = $('#boot .bar i'), msg = $('#boot .msg'); window.app = app; let li = (Math.random() * S.load.length) | 0, lt = 0; const step = async (f) => { bar.style.transform = `scaleX(${f})`; if (performance.now() - lt > 650) { lt = performance.now(); msg.textContent = tr(S.load[li++ % S.load.length]) + '…'; } await new Promise((r) => { let d = 0; const go = () => d++ || r(); requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 120); }); };
  await step(0.04); try { await Promise.race([Promise.all([document.fonts.load('700 60px Fredoka', 'אב'), document.fonts.load('700 60px Fredoka', 'Ab1'), document.fonts.load('500 20px Fredoka', 'אבAb')]), wait(6)]); } catch { /* falls back to a system font */ } await step(0.12);
  try { app.init3d(); } catch (e) { console.error(e); msg.textContent = tr(['הדפדפן הזה לא מצליח לצייר תלת־ממד (WebGL 2). נסו לעדכן אותו.', 'This browser cannot draw 3D (WebGL 2). Try updating it.']); return; } app.layout(); await step(0.2);
  // build the shared geometry little by little so nothing hitches later
  const names = [...HERO_IDS, 'slime', 'shroom', 'goblin', 'cookie0', 'portal', 'coin', 'chip', 'stars', 'stage', 'crate'].filter((k) => app.eng.models.has?.(k) ?? true); let n = 0; for (const k of names) { try { app.eng.batch(k); } catch (e) { console.warn(k, e); } if (++n % 3 === 0) await step(0.2 + 0.55 * (n / names.length)); } void MOBS;
  for (const [i, k] of app.save.heroes.slice(0, 6).entries()) { const key = k + '|10|160'; if (!app.pics.has(key)) app.pics.set(key, app.eng.portrait(k, { size: 160 })); if (i % 2) await step(0.76 + 0.03 * i); } await step(0.96);
  let kept = false; const unlock = () => { app.audio.unlock(); if (!kept) { kept = true; try { navigator.storage?.persist?.()?.catch?.(() => {}); } catch { /* fine without it */ } } }; for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, unlock, { passive: true }); document.addEventListener('pointerdown', (e) => { const b = e.target.closest?.('button'); if (b && !b.matches('.hc,.spell,.wavebtn,.tc,.node')) app.audio.play('tap', { vol: 0.7 }); }, { passive: true });
  await app.go(homeScreen(true), { cut: true }); app.run(); await step(1); await wait(0.15); const B = $('#boot'); B.classList.add('bye'); setTimeout(() => B.remove(), 500);
  // size, visibility, gestures
  let rt; const re = () => { clearTimeout(rt); app.layout(); rt = setTimeout(() => app.layout(), 250); }; new ResizeObserver(re).observe(document.documentElement); addEventListener('resize', re); addEventListener('orientationchange', () => setTimeout(re, 80)); document.addEventListener('visibilitychange', () => { app.audio.sleep(document.hidden); if (document.hidden) app.save.write(); else app.awake?.(); }); addEventListener('pagehide', () => app.save.write());
  for (const e of ['gesturestart', 'gesturechange', 'contextmenu', 'dragstart', 'selectstart']) document.addEventListener(e, (x) => x.preventDefault(), { passive: false }); document.addEventListener('touchmove', (x) => { if (x.touches.length > 1 || !x.target.closest?.('.scroll')) x.preventDefault(); }, { passive: false }); let lastTap = 0; document.addEventListener('touchend', (x) => { const n = Date.now(); if (n - lastTap < 320 && !x.target.closest?.('button,.scroll')) x.preventDefault(); lastTap = n; }, { passive: false });
  // keep the screen on while playing
  let lock = null; app.awake = async () => { try { if (!lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch { /* not allowed, fine */ } }; document.addEventListener('pointerup', () => app.awake(), { passive: true });
  // offline copy; a newer version takes over only when nothing is still loading, so two versions never mix
  if ('serviceWorker' in navigator && window.top === window && !window.claude && document.querySelector('link[rel=manifest]') && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) navigator.serviceWorker.register('sw.js').then((r) => {
    let last = Date.now(); const go = () => setTimeout(() => r.waiting?.postMessage('go'), 8000), check = () => { last = Date.now(); r.update().catch(() => {}); }; go(); setTimeout(check, 2500); r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => w.state === 'installed' && go()); }); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 36e5) check(); });
  }).catch(() => {}); void h; void t;
}
boot().catch(fail);
