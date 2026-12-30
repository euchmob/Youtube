// Start-up, title, character creation and the frame loop.
import { warm, warmRest } from './warm.js';
import { V, clamp, lerp, ss, load, getJSON, TAU } from './core.js';
import { Gfx } from './gfx.js';
import { Stage } from './world.js';
import { loadAnims, dresser } from './rig.js';
import { loadArms } from './arms.js';
import { Input } from './input.js';
import { UI, el, num } from './ui.js';
import { Menu, Talk } from './menu.js';
import { Photo } from './photo.js';
import { Game, note } from './game.js';
import { Pop, give } from './pop.js';
import { Story } from './story.js';
import { Save, fresh } from './save.js';
import { Au } from './audio.js';
import { icon, pic } from './icons.js';
import { CLASSES, REGIONS, levelOf } from './data.js';
import { wide } from './cine.js';
import * as scenes from './scenes.js';
const $ = s => document.querySelector(s), ms = t => new Promise(r => setTimeout(r, t));
window.__err = []; addEventListener('error', e => window.__err.push(e.message + ' ' + (e.filename || '').split('/').pop() + ':' + e.lineno)); addEventListener('unhandledrejection', e => window.__err.push(String(e.reason?.stack || e.reason)));
const TIPS = ['השמש עוד לא זזה. רגע.', 'הגלגול הכי טוב הוא זה שמתחיל מאוחר.', 'אויב שמרים את החרב לאט, מחכה שתמהרו.', 'מגן שעולה ברגע הנכון שווה יותר ממגן שלא יורד.', 'ניצוצות שנפלו מחכים במקום. פעם אחת.', 'לא כל מי שכורע נכנע.', 'איילת לא אוהבת שקוראים לה איילה.', 'שני כישופים טובים יותר מאחד שתמיד אותו דבר.', 'מי שעומד קרוב לענק, הענק לא רואה.'];
const canvas = $('#c'), save = new Save(); let g, st, ui, inp, au, menu, talk, G = null, mode = 'load', last = 0, time = 0;
// ------------------------------------------------------------------ the land behind the title
const VISTA = [
  ['r1', [-70, 62, 712], [-60, 59, 696], [0, 300, -40], [0, 306, -40], 46], ['r2', [-402, 44, 226], [-410, 45.6, 216], [-560, 32, -100], [-560, 33.5, -100], 46], ['r3', [470, 96, 120], [480, 101, 106], [560, 112, -40], [560, 115, -44], 50], ['r4', [-150, 196, -470], [-153, 198.6, -478], [-182, 181, -540], [-182, 182, -540], 46], ['r5', [152, 209, 152], [140, 216, 142], [0, 229, -40], [0, 233, -40], 50], ['r1', [4, 51, 566], [0, 54, 550], [0, 216, -40], [0, 222, -40], 52],
];
class Vista {
  constructor() { this.i = 0; this.t = 0; this.v = $('#veil'); this.busy = false; this.time = 0; }
  async go(i, quick) { this.busy = true; this.v.classList.add('on'); if (!quick) await ms(900); const [land] = VISTA[this.i = i % VISTA.length]; await st.setRegion(land, 0); g.farDirty = true; this.t = 0; this.wait = 2; this.busy = false; }
  update(dt) { this.t += dt; this.time += dt; const [, a, b, c, d, f] = VISTA[this.i], k = this.t / 15; if (this.wait > 0 && --this.wait === 0) this.v.classList.remove('on'); if (this.t > 14 && !this.busy) this.go(this.i + 1); const C = g.cam; C.position.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)); C.fov = wide(f); C.up.set(0, 1, 0); C.lookAt(lerp(c[0], d[0], k), lerp(c[1], d[1], k), lerp(c[2], d[2], k)); /* less wide screens: move the view aside, clear of the words */ const A = innerWidth / innerHeight, sx = A > 1 ? clamp((2.15 - A) * .34, 0, .15) : 0; if (sx > .005) C.setViewOffset(A, 1, sx * A, 0, A, 1); else if (C.view?.enabled) C.clearViewOffset(); C.updateProjectionMatrix(); C.updateMatrixWorld(true); const F = V().subVectors(V(...c), C.position).setY(0).normalize(); st.update(dt, this.time, g.focus.copy(C.position).addScaledVector(F, 14)); }
}
let vista;
// ------------------------------------------------------------------ one frame
function frame(now) {
  requestAnimationFrame(frame); const d = now - last; if (d < 10.5) return; /* fast screens: 60 to 90 pictures a second are plenty, and the phone stays cool */ last = now; if (document.hidden || T.hold) return; const dt = clamp(d / 1000, .001, .1), t0 = performance.now(); step(dt); if (menu?.isOpen) g.rest(700); g.adapt(d, performance.now() - t0);
}
function step(dt, blind) {
  time += dt; if (G) { if (inp.take('menu', 2)) { if (G.photo) G.photo.close(); else if (G.cine.on) G.cine.skip(); else if (menu.isOpen) menu.close(); else menu.open(); } if (inp.take('map') && !G.photo) { if (menu.isOpen) menu.close(); else menu.open('map'); } try { G.update(dt); } catch (e) { note(e); } if (menu.isOpen) { menu.tick(Math.min(dt, .05)); menu.pad(); } G.photo?.tick(Math.min(dt, .05)); au.listen(g.cam, G); } else if (vista && mode === 'title') { vista.update(Math.min(dt, .05)); au.listen(g.cam, null); } else return; if (!blind) g.render(Math.min(dt, .05), time);
}
// ------------------------------------------------------------------ a journey begins or goes on
async function begin(d) {
  if (talk?.on) talk.close(); if (G) { G.dispose(); G = null; } save.d = d; const N = new Game(g, st, { inp, ui, au, save }); N.pop = new Pop(N); if (!menu) { menu = new Menu(N, ui); talk = new Talk(N, ui); const ph = menu.photo = new Photo(ui); ui.onphoto = () => G ? ph.open(G, menu) : false; } menu.G = talk.G = N; menu.seen = new Set(d.seen || []); N.menu = menu; N.talk = talk; N.quit = quit; N.restart = restart; N.story = new Story(N, ui); await N.pl.dress(); N.pl.stats(true); inp.clear(); ui.G = N; ui.bossF = null; window.G = N; return N;
}
async function fresh0(d) { G = await begin(d); const s = st.spots.start; G.cut = true; G.free = false; G.warp(s.x, s.z, s.yaw ?? 3.1, s.y); ui.bind(G); ui.show(false); return G; }
async function newborn(d) { mode = 'play'; await fresh0(d); await scenes.intro(G.story); await scenes.wake(G.story); au.music(null); au.region(G.region); }
async function resume(d) {
  mode = 'play'; await ui.fade(1, .5); hideTitle(); if (!d.flags.woke) return newborn(d); const N = await begin(d); N.cut = true; const p = d.pos, land = p ? st.regionAt(p[0], p[2]) : null; let at; if (p && !d.flags.inVoid) at = { x: p[0], y: p[1], z: p[2], yaw: p[3] }; else at = d.last ? N.pop.bud(d.last) : { ...st.spots.start, yaw: 3.1 }; delete d.flags.inVoid; N.warp(at.x, at.z, at.yaw, at.y); if (d.flags.ended) await scenes.world(N.story, d.flags.ended); await st.sky.loadSky(N.region); G = N; N.recall(); ui.bind(N); N.cut = false; N.free = true; ui.show(true); await ms(250); await ui.fade(0, .9); ui.title(...REGIONS[N.region]); au.region(N.region); if (d.dead.moonwolf && !d.spells.includes('wolves')) setTimeout(() => !N.gone && give(N, ['P:wolves']), 3000); /* earned before there was such a thing */
}
/** remember the place and put everything on disk */
function keep() { if (!G || G.gone || mode !== 'play' || !save.d?.flags.woke) return; const P = G.pl; if (!G.void && G.free && P.ground && !P.dead) save.d.pos = [P.safe.x, P.safe.y, P.safe.z, P.yaw]; const L = g.log; if (L?.n > 200) save.d.run = { fps: Math.round(1000 * L.n / L.ms), slow: +(100 * L.bad / L.n).toFixed(1), q: save.opt.q, scale: +g.scale.toFixed(2), mean: +(L.sum / L.ms).toFixed(2), work: +(L.work / L.n).toFixed(1), px: g.rw + 'x' + g.rh, min: +(L.ms / 60000).toFixed(1) }; /* how smoothly it ran, kept beside the journey */ save.write(); }
async function quit() { keep(); au.play('ui', .5); au.music(null); inp.on = true; await ui.fade(1, .5); if (menu.isOpen) { menu.onclose = null; menu.close(); } if (talk.on) talk.close(); await G.st.vd?.leave?.(G); G.dispose(); G = null; window.G = null; ui.cine(false); ui.skip(null); ui.show(false); ui.quiet(); showTitle(); await vista.go(0, true); await ms(120); await ui.fade(0, .7); }
async function restart() { await ui.fade(1, .8); await G.st.vd?.leave?.(G); const d = save.d; await newborn(d); }
// ------------------------------------------------------------------ title
function hideTitle() { $('#title').classList.add('off'); vista && (vista.v.classList.remove('on')); if (g.cam.view?.enabled) g.cam.clearViewOffset(); }
const ago = d => { const L = levelOf(d.attr), h = Math.floor(d.time / 3600), m = Math.floor(d.time / 60) % 60; const p = d.pos ? st.regionAt(d.pos[0], d.pos[2]) : 'r1'; return `${REGIONS[p]?.[0] || ''} · דרגה ${L} · ${h ? h + ':' + String(m).padStart(2, '0') + ' שעות' : m + ' דקות'}${d.ngp ? ' · מסע ' + (d.ngp + 1) : ''}`; };
let tpage = '', retitle = () => { };
function showTitle() {
  mode = 'title'; au.music('title'); const T = $('#title'); T.classList.remove('off'); T.innerHTML = `<div class="in"><h1>הלהב<br>שבשמיים</h1><div class="sb">העולם נעצר רגע לפני הערב. מישהו צריך לקום.</div><div class="mb"></div></div>`; const mb = T.querySelector('.mb'); const btn = (t, s, f, c = '') => { const b = el('button', 'btn ' + c, t + (s ? `<small>${s}</small>` : ''), mb); b.onclick = () => { au.unlock(); au.play('ui', .6); f(b); }; return b; };
  const go = j => { tpage = ''; resume(save.load(j.id)); }, main = () => { tpage = 'main'; mb.innerHTML = ''; const L = save.all(), old = L[0]; if (old) btn('להמשיך', ago(old), () => go(old), 'pri'); btn('מסע חדש', '', create, old ? '' : 'pri'); if (L.length > 1) btn('מסעות קודמים', '', list); btn('הגדרות', '', opts); };
  const list = () => { tpage = 'list'; mb.innerHTML = ''; for (const j of save.all().slice(0, 5)) btn(CLASSES[j.cls]?.n || 'מסע', ago(j), () => go(j)); btn('לחזור', '', main); }; const opts = () => { tpage = 'opts'; mb.innerHTML = ''; const b = el('div', 'bd', '', mb); b.style.cssText = 'max-height:58vh;overflow:auto;background:rgba(12,11,11,.72);border:1px solid var(--line);padding:4px 12px'; b.classList.add('so'); menuOpts(b); btn('לחזור', '', () => { save.opts(); main(); }); }; retitle = () => { if (mode === 'title' && tpage === 'main') main(); }; main();
}
function menuOpts(b) { const fake = Object.create(Menu.prototype); fake.G = { g, au, save, inp, ui }; fake.ui = ui; fake.opts(b); }
// ------------------------------------------------------------------ who gets up
async function create() {
  mode = 'make'; await ui.fade(1, .5); hideTitle(); let cls = 'oath', sex = 'm', tok = 0; await fresh0(fresh(cls, sex)); G.pl.d.eq.wi = 0; menu.shot({ now: 1 }); let M = $('#make'); M.innerHTML = '<div class="pn"><div class="hd"><h2>מי קם הלילה?</h2></div><div class="bd"></div><div class="ft"></div></div>'; const bd = M.querySelector('.bd'), ft = M.querySelector('.ft'); const sg = el('div', 'seg', '', M.querySelector('.hd')); sg.style.cssText = 'width:max-content;margin-inline-start:auto;margin-inline-end:8px'; const cs = el('div', 'cls', '', bd);
  const put = async () => { const k = ++tok; for (const b of sg.children) b.classList.toggle('on', b.k === sex); for (const b of cs.children) b.classList.toggle('on', b.k === cls); const d = fresh(cls, sex), P = G.pl; save.d = d; try { await P.dress(); } catch (e) { console.warn(e); } if (k !== tok) return; P.stats(true); for (const w of P.arms) w.pulse = 1.4; const w = P.pos, a = P.yaw; G.fx.ring(w, 1.8, '#ffd27a', .6, 1.6); void a; };
  for (const [k, n] of [['m', 'נשבע'], ['f', 'נשבעת']]) { const b = el('button', '', n, sg); b.k = k; b.onclick = () => { au.play('ui', .5); sex = k; put(); }; } for (const k in CLASSES) { const c = CLASSES[k], b = el('button', '', `${pic(c.w)}<span><b>${c.n}</b><small>${c.d}</small></span>`, cs); b.k = k; b.onclick = () => { au.play('draw', .5); cls = k; put(); }; }
  const ok = el('button', 'btn pri', 'לקום', ft), no = el('button', 'btn', 'לחזור', ft); await put(); let gone = 0; const end = new Promise(r => { no.onclick = async () => { ok.onclick = no.onclick = null; gone = 1; au.play('ui', .5); M.classList.remove('on'); r(); await quit(); }; ok.onclick = async () => { ok.onclick = no.onclick = null; gone = 1; au.play('level', .7); r(); await ui.fade(1, .8); M.classList.remove('on'); const d = save.d; mode = 'play'; G.pl.stats(true); d.time = 0; save.start(d); G.cam.stop(); await scenes.intro(G.story); await scenes.wake(G.story); }; }); M.classList.add('on'); await ms(260); if (!gone) ui.fade(0, .7); await end;
}
// ------------------------------------------------------------------ loading
async function boot() {
  const t = $('#lt'), bar = $('#lb'), fail = m => { t.textContent = m; }; { const c = document.createElement('canvas'), x = c.getContext('webgl2'); if (!x) return fail('הדפדפן הזה לא מצליח להציג תלת־ממד. בדפדפן מעודכן זה יעבוד.'); x.getExtension('WEBGL_lose_context')?.loseContext(); }
  const phone = matchMedia('(pointer:coarse)').matches; if (save.first) save.opt.q = !phone ? 'high' : (navigator.deviceMemory || 8) < 4 ? 'low' : 'med';
  if (!save.opt.v) { save.opt.v = 2; if (!save.first && save.opt.q === 'low') save.opt.again = 1; save.opts(); } // the drawing has become lighter since: worth another try
  // a phone short of memory closes a page while it loads. if that happened a moment ago, this time is lighter
  const lives = v => { try { v ? localStorage.setItem('skyblade.boot', v) : localStorage.removeItem('skyblade.boot'); } catch { } }; try { if (Date.now() - (+localStorage.getItem('skyblade.boot') || 0) < 6e5 && save.opt.q !== 'low') { save.opt.q = { high: 'med' }[save.opt.q] || 'low'; save.opts(); } } catch { } lives(Date.now()); const calm = () => lives(0); addEventListener('pagehide', calm); document.addEventListener('visibilitychange', () => { if (document.hidden) calm(); });
  const Q = new URLSearchParams(location.search); if (Q.get('q')) save.opt.q = Q.get('q'); load.half = save.opt.q === 'low';
  let ti = 0; const tip = setInterval(() => { ti = (ti + 1) % TIPS.length; t.textContent = TIPS[ti]; }, 3600); let shown = 0; load.onprogress = k => { shown = Math.max(shown, k); bar.setAttribute('stroke-dasharray', `${392 * clamp(shown)} 400`); };
  try {
    g = new Gfx(canvas, save.opt.q); g.auto = save.opt.auto !== false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); $('#load').classList.remove('off'); t.innerHTML = 'הטלפון לקח את כרטיס המסך לעצמו.'; const b = el('button', 'btn pri', 'לחזור למשחק', $('#load')); b.onclick = () => location.reload(); }); inp = new Input(canvas); ui = new UI(inp); ui.opt = save.opt; for (const [id, at] of [['title', 'off'], ['make', ''], ['veil', '']]) { const e = el('div', '#' + id, '', ui.root); if (at) e.classList.add(at); } au = new Au(save); inp.sens = save.opt.sens; inp.invert = save.opt.inv; inp.vib = save.opt.vib; inp.wantLock = false;
    dresser(g.r); st = new Stage(g); window.g = g; window.st = st; try { const sz = await (await fetch('assets/sizes.json')).json(), need = {}; const { ASSETS } = await import('./world.js'); for (const u of [...ASSETS, 'assets/sky/r1.webp', 'assets/anim/base.json', 'assets/anim/moves.json', 'assets/char/arms.json', 'assets/char/arms_c.webp', 'assets/char/arms_n.webp', 'assets/char/arms_m.webp']) need[u] = sz[u] || 0; load.setSizes(need); } catch { }
    await Promise.all([st.load(() => { }, { region: 'r1' }), loadArms(), loadAnims('assets/anim/base.json', 'assets/anim/moves.json')]); await st.setRegion('r1', 0); g.onquality = () => st.refit(); g.onslow = () => { const n = { high: 'med', med: 'low' }[save.opt.q]; if (!n) return; save.opt.q = n; save.opts(); g.setQuality(n); if (G) ui.toast('איכות התמונה ירדה מעט, כדי שהמשחק ירוץ חלק', 3.4); }; vista = new Vista(); await document.fonts?.ready; clearInterval(tip); load.onprogress = () => { }; bar.setAttribute('stroke-dasharray', '392 400'); load.tries = 14; warm(g, st); showTitle(); last = performance.now(); requestAnimationFrame(frame); await ms(300); $('#load').classList.add('off'); warmRest(g, st); const back = hot.play && save.peek(); if (back) resume(save.load(back.id)); save.link().then(n => { if (n) retitle(); }); window.ready = true; au.prefetch(); setTimeout(calm, 4000);
  } catch (e) { console.error(e); window.__err.push(String(e?.stack || e)); clearInterval(tip); fail('משהו לא נטען. כדאי לבדוק את החיבור לרשת ולנסות שוב.'); el('button', 'btn pri', 'לנסות שוב', $('#load')).onclick = () => location.reload(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G && !G.gone) { keep(); save.cloud(true); menu?.open(); } au?.hush(true); } else { last = performance.now(); g?.rest(2500); au?.hush(false); } });
for (const k of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, e => au?.unlock(e), { capture: true, passive: true });
const T = window.T = { step, hold: false, get G() { return G; }, save, begin, resume, newborn, scenes, fresh, set mode(v) { mode = v; }, get mode() { return mode; } };
/* a new version of the page came out in the middle of play: go on from the same place */ let hot = {}; try { const h = window.claude?.hot; h?.snapshot?.(() => { keep(); return { play: mode === 'play' && !!G }; }); h?.ready?.(d => { hot = d || {}; }); } catch { }
boot();
