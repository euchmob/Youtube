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
import { openSettings, installed } from './ui/settings.js';
import { duelScreen } from './ui/lobby.js';
import { Duel, keptRoom, keepRoom } from './ui/duel.js';
import { errand } from './core/net.js';
import { Offline } from './core/offline.js';

const LOAD = [['מחממים את התנור', 'Preheating the oven'], ['סופרים שוקולד צ׳יפס', 'Counting chocolate chips'], ['מעירים את הדמויות', 'Waking up the heroes'], ['מותחים את השבילים', 'Rolling out the roads'], ['מחביאים פירורי זהב', 'Hiding golden crumbs'], ['מזהירים את הסליימים', 'Warning the slimes'], ['מנפחים את הברווז הענק', 'Inflating the giant duck'], ['מורחים לדרקון קרם לחות', 'Moisturising the dragon']];
const fail = (e) => { console.error(e); const m = $('#boot .msg'); if (m) m.textContent = document.documentElement.dir === 'rtl' ? 'משהו נשבר. רעננו את הדף.' : 'Something broke. Please reload.'; };
async function boot() {
  const off = new Offline(() => { const a = window.app; return !!a?.scr?.title && !a.moving && !a.panels.length && !a.duel; }); if (await off.first()) return;
  const app = new App(), bar = $('#boot .lbar i'), msg = $('#boot .msg'); window.app = app; let li = (Math.random() * LOAD.length) | 0, lt = 0; const step = (f) => { bar.style.transform = `scaleX(${f})`; if (performance.now() - lt > 900) { lt = performance.now(); const q = LOAD[li++ % LOAD.length]; msg.textContent = L(q[0], q[1]) + '…'; } };
  const job = errand(), net = app.net; await app.save.load(); if (job.s && !app.save.d.earned) { await app.save.useCode(job.s).catch(() => {}); job.s = ''; } app.language(); Object.defineProperty(app.save, 'playing', { get: () => !!app.scr?.run });
  // an empty phone that was sent here by its owner's link, or the page inside Claude: the real progress is on its way, and most of the time it arrives while the island is built
  const far = Promise.race([Promise.all([app.save.late, job.k && !net.known && !app.save.d.earned ? net.me(0, job.k) : 0]), wait(app.save.d.earned ? 0 : 9)]); step(0.05); const fonts = Promise.race([Promise.all([document.fonts.load('700 60px Fredoka', 'אב'), document.fonts.load('700 60px Fredoka', 'Ab1')]).catch(() => {}), wait(5)]);
  try { app.init3d(); } catch (e) { console.error(e); msg.textContent = L('הדפדפן הזה לא מצליח לצייר תלת־ממד (WebGL 2). נסו לעדכן אותו.', 'This browser cannot draw 3D (WebGL 2). Try updating it.'); return; } app.layout(); step(0.1); await Promise.all([fonts, load('icons', L('logo-he', 'logo-en'))]); step(0.2);
  // sound starts with the first tap, and the browser is asked to keep our storage
  let kept = false; const unlock = () => { app.audio.unlock(); if (!kept) { kept = true; try { navigator.storage?.persist?.()?.catch?.(() => {}); } catch { /* fine without it */ } } }; for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, unlock, { passive: true }); document.addEventListener('pointerdown', (e) => { const b = e.target.closest?.('button'); if (b && !b.dataset.quiet) app.audio.play('tap', { vol: 0.6 }); }, { passive: true });
  const re = () => { app.layout(); clearTimeout(re.t); re.t = setTimeout(() => app.layout(), 260); }; new ResizeObserver(re).observe(document.documentElement); addEventListener('resize', re); addEventListener('orientationchange', () => setTimeout(re, 80));
  app.home = (o) => app.go(homeScreen(o), { cut: o?.cut, again: o?.again }); // a game: { kind: 'level' | 'endless', L, tier, heat, arena } or { run } to go on with a kept one
  app.play = (o) => { const run = o.run || newRun(app.save, o); return app.go(battleScreen(run, o), { soft: !!o.ready }); }; app.resume = () => { const r = app.save.d.run; if (r) app.play({ run: r }); }; app.result = (run, g, out) => app.go(resultScreen(run, g, out)); void worldOf;
  app.menu = (n, o) => { const S = app.save, a = S.d.set.arena || 0; if (n === 'endless') app.go(prepScreen({ kind: 'endless', arena: arenaOpen(S, a) ? a : 0 })); else if (n === 'levels') app.go(o?.L === undefined ? levelsScreen() : prepScreen({ kind: 'level', L: o.L })); else if (n === 'bakery') app.go(bakeryScreen(o)); else if (n === 'album') app.go(albumScreen(o)); else if (n === 'duel') app.go(duelScreen(o)); else if (n === 'settings') openSettings(app, o); }; app.progress = ((p) => (f) => { p.call(app, f); if ($('#boot')) step(0.2 + 0.78 * f); })(app.progress); await Promise.all([far, app.go(homeScreen({ first: 1 }), { cut: true, again: 1 })]); app.run(); step(1); await wait(0.12); const B = $('#boot'); B.classList.add('bye'); setTimeout(() => B.remove(), 600); visit(app, job);
  // leaving and coming back
  const keep = () => { app.scr?.pause?.(); app.save.flush(1); }; document.addEventListener('visibilitychange', () => { app.audio.sleep(document.hidden); if (document.hidden) keep(); else { app.awake?.(); net.wake(); } }); addEventListener('pagehide', keep); addEventListener('online', () => net.wake()); setInterval(() => { if (!document.hidden) net.wake(); }, 45000);
  // the page itself never scrolls, zooms or selects
  for (const e of ['gesturestart', 'gesturechange', 'contextmenu', 'dragstart', 'selectstart']) document.addEventListener(e, (x) => { if (!x.target.closest?.('input,textarea')) x.preventDefault(); }, { passive: false }); document.addEventListener('touchmove', (x) => { if (!x.target.closest?.('input,textarea')) x.preventDefault(); }, { passive: false }); let lastTap = 0; document.addEventListener('touchend', (x) => { const n = Date.now(); if (n - lastTap < 320 && !x.target.closest?.('button,input,textarea,a')) x.preventDefault(); lastTap = n; }, { passive: false });
  let lock = null; app.awake = async () => { try { if (!lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch { /* not allowed, fine */ } }; document.addEventListener('pointerup', () => app.awake(), { passive: true });
  addEventListener('keydown', (e) => { if (e.target.closest?.('input,textarea')) return; if (e.key === 'Escape') { if (app.panels.length) { const p = app.panels[app.panels.length - 1]; if (!p.stay) app.close(p); } else app.scr?.back?.(); } else app.scr?.key?.(e); });
  // works without internet: once somebody really plays, the rest of the game is kept on the phone too
  off.start(); app.off = off; app.quiet = () => { off.rest(); const n = navigator.connection; if (!n?.saveData && (installed() || app.save.d.earned > 0)) setTimeout(() => off.fill(), 5000); }; app.quiet();
}
// what the address asked for, the player's own copy in the cloud, and a duel that was cut off in the middle
async function visit(app, job) {
  const net = app.net, u = app.save.d.duel, busy = () => app.scr?.run || app.moving || app.panels.length;
  if (job.s && (await app.ask(L('להביא לכאן את ההתקדמות?', 'Bring your progress here?'), L('במכשיר הזה כבר יש משחק. שני המשחקים יתחברו, ושום דבר שהשגתם לא יימחק.', 'There is already a game on this device. The two are put together, and nothing you reached is lost.'), L('להביא', 'Bring it'), L('לא עכשיו', 'Not now'), { icon: 'save' }))) { try { await app.save.useCode(job.s); app.options(); app.scr?.sync?.(); app.toast('save', L('ההתקדמות כאן!', 'Your progress is here!'), ''); } catch { /* a broken link */ } } if (!net.base) return;
  if (job.k && !(u.link === job.k && net.known)) { const other = net.known && app.save.d.earned > 0 && !job.k.startsWith(u.id + '.'); if (!other || (await app.ask(L('לטעון את ההתקדמות מהקישור?', 'Load the progress from this link?'), L('במכשיר הזה כבר יש משחק. הוא יוחלף במשחק שבקישור.', 'There is already a game on this device. It will be replaced by the one in the link.'), L('לטעון', 'Load it'), L('להישאר עם שלי', 'Keep mine'), { icon: 'link' }))) { if (other) net.leave(); await net.me(0, job.k); } } else if (net.known || u.link || app.save.d.earned > 0) await net.me(1); else await net.me(0);
  const R = keptRoom(); if (job.duel) { while (app.moving) await wait(0.1); if (!busy()) app.go(duelScreen({ join: job.duel })); return; } if (R && R.on && net.state === 'ok' && !busy()) { const D = new Duel(app, { room: R.room }); D.on = (m) => { if (m.t === 'end' || m.t === 'no' || m.t === 'gone' || (m.t === 'room' && m.phase !== 'play' && m.phase !== 'load' && m.phase !== 'end')) { if (m.t === 'end') { const y = D.room?.you ?? 0, t = m.d?.[y] || 0; if (m.p?.[y]) net.card(m.p[y]); app.save.write(); app.toast('swords', m.win < 0 ? L('הדו־קרב נגמר בתיקו', 'The duel was a draw') : m.win === y ? L('ניצחתם בדו־קרב!', 'You won the duel!') : L('הדו־קרב נגמר בלעדיכם', 'The duel ended without you'), t ? (t > 0 ? '+' : '−') + Math.abs(t) + ' 🏆' : ''); } D.close(); keepRoom(null); } }; } else if (R) keepRoom(null);
  app.scr?.sync?.();
}
boot().catch(fail); void h;
