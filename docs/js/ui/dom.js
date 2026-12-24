// Small helpers for building the interface: elements, sculpted icons, pictures of heroes and monsters, lists that follow a finger.
import { ICON_IDS, ICON_COLS } from '../data/icons.js';
import { MOB_PIC, MOB_COLS, MOB_ROWS } from '../data/mobpics.js';

export const $ = (s, r = document) => r.querySelector(s);
// h('div.card', { click, style, html, ... }, ...children)
export function h(tag, p, ...kids) {
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
  if (p && (typeof p !== 'object' || p.nodeType || Array.isArray(p))) { kids.unshift(p); p = null; }
  for (const k in p || {}) { const v = p[k]; if (v === undefined || v === null || v === false) continue; if (k === 'on') for (const n in v) e.addEventListener(n, v[n]); else if (k === 'style') { if (typeof v === 'string') e.style.cssText = v; else for (const s in v) s.startsWith('--') ? e.style.setProperty(s, v[s]) : (e.style[s] = v[s]); } else if (k === 'html') e.innerHTML = v; else if (k === 'cls') e.classList.add(...v.split(' ').filter(Boolean)); else if (k === 'click') e.addEventListener('click', v); else e.setAttribute(k, v === true ? '' : v); }
  add(e, kids); return e;
}
export const add = (e, kids) => { for (const k of kids) { if (k === null || k === undefined || k === false) continue; if (Array.isArray(k)) add(e, k); else e.append(k.nodeType ? k : document.createTextNode(k)); } return e; };
export const clear = (e) => { e.textContent = ''; return e; };
export const wait = (t) => new Promise((r) => setTimeout(r, t * 1000));
export const kick = (e, c) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
// the same without making the page measure itself at once: for things that jump in the middle of a fight. It begins a frame or two later
export const nudge = (e, c) => { if (!e.classList.contains(c)) { e.classList.add(c); return; } e.classList.remove(c); requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add(c))); };
export const txt = (e, s) => { if (e.textContent !== s) e.textContent = s; };

// ---- pictures ----------------------------------------------------------------------------------------------
const IMG = new URL('../../img/', import.meta.url).href, ROWS = Math.ceil(ICON_IDS.length / ICON_COLS), at = Object.fromEntries(ICON_IDS.map((k, i) => [k, i]));
const cell = (e, file, i, c, r) => { const s = e.style; s.backgroundImage = `url(${IMG}${file}.webp)`; s.backgroundSize = `${c * 100}% ${r * 100}%`; s.backgroundPosition = `${c > 1 ? ((i % c) / (c - 1)) * 100 : 0}% ${r > 1 ? (((i / c) | 0) / (r - 1)) * 100 : 0}%`; return e; };
// a sculpted icon
export const ic = (k, cls = '') => (at[k] === undefined ? (/^[a-z]{2,}$/.test(k) && LINE[k] ? line(k, cls) : h('i.ic.em' + (cls ? '.' + cls : ''), k)) : cell(h('i.ic' + (cls ? '.' + cls : '')), 'icons', at[k], ICON_COLS, ROWS));
export const setIc = (e, k) => cell(e, 'icons', at[k], ICON_COLS, ROWS);
// a hero in one of its fifteen forms
export const PATHS = ['', 'L', 'R', 'LL', 'LR', 'RL', 'RR', 'LLL', 'LLR', 'LRL', 'LRR', 'RLL', 'RLR', 'RRL', 'RRR'];
export const heroPic = (id, path = '', cls = '') => cell(h('i.pic' + (cls ? '.' + cls : '')), 'h-' + id, PATHS.indexOf(path), 5, 3);
export const setHero = (e, id, path = '') => cell(e, 'h-' + id, PATHS.indexOf(path), 5, 3);
export const mobPic = (id, cls = '') => { const p = MOB_PIC[id] || MOB_PIC.slime; return cell(h('i.pic' + (cls ? '.' + cls : '')), 'm-' + p[0], p[1], MOB_COLS, MOB_ROWS[p[0]]); };
export const cookiePic = (face = 'happy', cls = '') => cell(h('i.pic' + (cls ? '.' + cls : '')), 'cookie', Math.max(0, ['happy', 'scared', 'calm', 'cry'].indexOf(face)), 4, 1);
export const letterPic = (l, i, cls = '') => cell(h('i.let' + (cls ? '.' + cls : '')), 'logo-' + l, i, 7, 2);
export const mapPic = (i, cls = '') => { const e = h('i.mp' + (cls ? '.' + cls : '')); e.style.backgroundImage = `url(${IMG}map-${i}.webp)`; return e; };
// makes sure a picture is there before a screen opens. Never waits long
const seen = new Map();
const alive = new Set(); // as long as somebody holds the picture, the styles that use it do not ask the network again
export const load = (...files) => Promise.race([Promise.all(files.map((f) => { let p = seen.get(f); if (!p) { const i = new Image(); alive.add(i); i.src = IMG + f + '.webp'; p = (i.decode ? i.decode() : new Promise((r) => { i.onload = i.onerror = r; })).catch(() => seen.delete(f)); seen.set(f, p); } return p; })), wait(4)]);

// line drawings for plain controls
const s = (b, w = 2.6) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${b}</svg>`;
const LINE = {
  pause: s('<path d="M8 5v14M16 5v14"/>', 4.4), play: s('<path d="M7.500 5v14L19 12z" fill="currentColor"/>', 2.6), ff: s('<path d="M4 6v12l8-6zM12.500 6v12l8-6z" fill="currentColor"/>', 2), x: s('<path d="M6 6l12 12M18 6L6 18"/>', 3.6), back: s('<path d="M5 12h14M12 5l7 7-7 7"/>', 3.2), check: s('<path d="M4.500 12.500l5 5 10-11"/>', 3.6), plus: s('<path d="M12 5v14M5 12h14"/>', 3.6), minus: s('<path d="M5 12h14"/>', 3.6),
  sound: s('<path d="M4 9.500v5h3.500l5 4.500V5l-5 4.500z" fill="currentColor"/><path d="M16 9a4.200 4.200 0 0 1 0 6M18.500 6.300a8 8 0 0 1 0 11.400"/>', 2.2), mute: s('<path d="M4 9.500v5h3.500l5 4.500V5l-5 4.500z" fill="currentColor"/><path d="M16.500 9.500l5 5M21.500 9.500l-5 5"/>', 2.2), share: s('<path d="M12 15V3M8 6.500l4-4 4 4M8 10H6.300a1.800 1.800 0 0 0-1.800 1.800v7.500a1.800 1.800 0 0 0 1.800 1.800h11.400a1.800 1.800 0 0 0 1.800-1.800v-7.500a1.800 1.800 0 0 0-1.800-1.800H16"/>', 2.2),
  eye: s('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3" fill="currentColor"/>', 2.2), swap: s('<path d="M7 4L3.500 7.500 7 11M3.500 7.500h13M17 13l3.500 3.500L17 20M20.500 16.500h-13"/>', 2.6), save: s('<path d="M7 18a4.500 4.500 0 1 1 .8-8.900A5.500 5.500 0 0 1 18.400 10 4 4 0 0 1 18 18z"/><path d="M9 13.500l2.200 2.200 4-4.200"/>', 2.2), nosave: s('<path d="M7 18a4.500 4.500 0 1 1 .8-8.900A5.500 5.500 0 0 1 18.400 10 4 4 0 0 1 18 18z"/><path d="M12 9.500v3.600M12 15.600v.1"/>', 2.2), down: s('<path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/>', 2.8), copy: s('<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>', 2.2), dots: s('<path d="M5 12v.1M12 12v.1M19 12v.1"/>', 4.6), full: s('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', 2.6), chev: s('<path d="M9 5l7 7-7 7"/>', 3.4), pen: s('<path d="M4 20l1-4L16 5l3 3L8 19z"/>', 2.4),
};
export const line = (k, cls = '') => h('i.ln' + (cls ? '.' + cls : ''), { html: LINE[k] || '' });

// ---- a list that follows the finger, also when the whole game is turned ----------------------------------------
let mapper = (ev) => [ev.clientX, ev.clientY]; export const setMapper = (f) => { mapper = f; }; export const pointer = (ev) => mapper(ev);
export function scroller(e, axis = 'y') {
  e.classList.add('scr', axis === 'x' ? 'sx' : 'sy'); let p = null, v = 0, run = 0, slid = false; const ix = axis === 'x' ? 0 : 1, get = () => (ix ? e.scrollTop : e.scrollLeft), set = (q) => { if (ix) e.scrollTop = q; else e.scrollLeft = q; };
  const fly = () => { let last = performance.now(); const my = ++run, f = (now) => { if (my !== run) return; const dt = Math.min(40, now - last); last = now; const was = get(); set(was - v * dt); v *= Math.exp(-dt * 0.0042); if (Math.abs(v) > 0.02 && (Math.abs(get() - was) > 0.01 || dt < 2)) requestAnimationFrame(f); }; requestAnimationFrame(f); };
  e.addEventListener('pointerdown', (ev) => { if (p) return; run++; slid = false; const q = mapper(ev); p = { id: ev.pointerId, q0: q[ix], o0: q[1 - ix], q: q[ix], s: get(), t: performance.now(), on: false }; v = 0; });
  e.addEventListener('pointermove', (ev) => { if (!p || ev.pointerId !== p.id) return; const m = mapper(ev), q = m[ix], now = performance.now(); if (!p.on) { const a = Math.abs(q - p.q0), b = Math.abs(m[1 - ix] - p.o0); if (b > 12 && b > a) { p = null; return; } if (a < 7) return; p.on = true; slid = true; p.q0 = q; p.s = get(); try { e.setPointerCapture(ev.pointerId); } catch { /* a made-up pointer */ } } const d = Math.max(1, now - p.t); v = v * 0.6 + ((q - p.q) / d) * 0.4; p.q = q; p.t = now; set(p.s - (q - p.q0)); });
  const up = (ev) => { if (!p || ev.pointerId !== p.id) return; const on = p.on; if (performance.now() - p.t > 90) v = 0; p = null; if (on) { fly(); setTimeout(() => { slid = false; }, 60); } }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
  e.addEventListener('click', (ev) => { if (slid) { ev.stopPropagation(); ev.preventDefault(); } }, true); e.addEventListener('wheel', (ev) => { set(get() + (Math.abs(ev.deltaY) > Math.abs(ev.deltaX) ? ev.deltaY : ev.deltaX)); ev.preventDefault(); }, { passive: false }); return e;
}
// brings a child of a list to its middle. Both are measured from the page: a list need not be the one its children are placed in
export const center = (box, el, axis = 'y') => { if (!el) return; const y = axis === 'y', far = (q) => { let o = 0; for (; q; q = q.offsetParent) o += y ? q.offsetTop : q.offsetLeft; return o; }, o = far(el) - far(box); if (y) box.scrollTop = o - (box.clientHeight - el.offsetHeight) / 2; else box.scrollLeft = o - (box.clientWidth - el.offsetWidth) / 2; };
