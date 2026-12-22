// Bakery (permanent upgrades), awards and settings.
import { h, icon, kick, clear } from './dom.js';
import { t, tr, S, setLang, lang } from '../data/strings.js';
import { PERKS, ACHIEVEMENTS } from '../data/meta.js';
import { fmt } from '../core/util.js';
import { homeScreen } from './home.js';
import { battleScreen } from './battle.js';
import { canInstall, install } from './install.js';

const head = (app, title, right) => h('div.head', h('button.rb', { 'aria-label': t('home'), click: () => app.go(homeScreen()) }, icon('back', 'flip')), h('div.ttl', title), right);
// a slowly turning chocolate chip cookie pattern lives behind these pages, so no 3D is drawn
export function bakeryScreen(app) {
  const d = app.save.d, purse = h('b.num', fmt(d.chips)), list = h('div.scroll.grow.plist'), rows = [];
  const paint = () => { purse.textContent = fmt(d.chips); for (const f of rows) f(); };
  for (const p of PERKS) {
    const pips = h('span.pips'), btn = h('button.btn.small'), e = h('div.panel.perk', h('div.pic', p.ic), h('div.grow', h('b', tr(p.n)), h('p', tr(p.d)), pips), btn); list.append(e);
    btn.addEventListener('click', () => { const l = d.perks[p.id] || 0; if (l >= p.max) return; if (d.chips < p.cost[l]) { app.audio.play('error'); kick(btn, 'nope'); app.toast(icon('chip'), t('noChips'), t('howChips')); return; } d.chips -= p.cost[l]; d.perks[p.id] = l + 1; app.save.write(); app.audio.play('buy'); app.audio.play('up', { vol: 0.7 }); paint(); kick(e, 'bump'); kick(purse.parentNode, 'gain'); });
    rows.push(() => { const l = d.perks[p.id] || 0, m = l >= p.max; clear(pips); for (let i = 0; i < p.max; i++) pips.append(h('i' + (i < l ? '.on' : ''))); clear(btn); btn.className = 'btn small ' + (m ? 'plain' : d.chips >= p.cost[l] ? 'green' : 'off'); if (m) btn.append(t('maxed')); else btn.append(icon('chip'), h('b.num', String(p.cost[l]))); });
  }
  paint(); return { el: h('div.scr.solid.bakery', head(app, t('bakery'), h('div.pill', icon('chip'), purse)), h('p.sub', t('bakeryS')), list), music: 'menu' };
}
export function awardsScreen(app) {
  const d = app.save.d, v = app.save.view(), list = h('div.scroll.grow.plist'), n = ACHIEVEMENTS.filter((a) => d.ach[a.id]).length; for (const a of [...ACHIEVEMENTS].sort((x, y) => (d.ach[y.id] ? 1 : 0) - (d.ach[x.id] ? 1 : 0) || y.v(v) / y.goal - x.v(v) / x.goal)) { const got = d.ach[a.id], x = Math.min(a.goal, a.v(v)); list.append(h('div.panel.perk' + (got ? '.got' : ''), h('div.pic', a.ic), h('div.grow', h('b', tr(a.n)), h('p', tr(a.d)), h('div.bar', h('i', { style: `transform:scaleX(${(x / a.goal).toFixed(3)})` }), h('span.num', `${fmt(x)}/${fmt(a.goal)}`))), got ? icon('check', 'okk') : h('span.pay.num', '+40', icon('chip')))); }
  return { el: h('div.scr.solid.awards', head(app, t('ach'), h('div.pill', icon('trophy'), h('span.num', `${n}/${ACHIEVEMENTS.length}`))), list), music: 'menu' };
}

// rows of switches and sliders; used by the settings sheet and the pause menu
export function settingRows(app, keys) {
  const s = app.save.d.set, box = h('div.sets'); const save = () => app.save.write();
  const slider = (k, ic) => { const bar = h('i'), knob = h('b'), tr0 = h('div.slide', { role: 'slider', 'aria-label': t(k), 'aria-valuenow': Math.round(s[k] * 100), tabindex: 0 }, h('span', bar), knob), set = (v) => { s[k] = Math.max(0, Math.min(1, v)); bar.style.width = s[k] * 100 + '%'; knob.style.insetInlineStart = s[k] * 100 + '%'; app.audio.setVol(k, s[k]); tr0.setAttribute('aria-valuenow', Math.round(s[k] * 100)); }, at = (e) => { const r = tr0.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; set(document.documentElement.dir === 'rtl' ? 1 - x : x); }; let on = false; tr0.addEventListener('pointerdown', (e) => { on = true; tr0.setPointerCapture?.(e.pointerId); at(e); }); tr0.addEventListener('pointermove', (e) => on && at(e)); const up = () => { if (!on) return; on = false; save(); if (k === 'sfx') app.audio.play('coin'); }; tr0.addEventListener('pointerup', up); tr0.addEventListener('pointercancel', up); tr0.addEventListener('keydown', (e) => { const q = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1 }[e.key]; if (q) { set(s[k] + q); save(); e.stopPropagation(); } }); set(s[k]); return h('div.set', icon(ic), h('span.grow', t(k)), tr0); };
  const toggle = (k, ic, f) => { const b = h('button.tog' + (s[k] ? '.on' : ''), { role: 'switch', 'aria-checked': String(!!s[k]), 'aria-label': t(k), click: () => { s[k] = s[k] ? 0 : 1; b.classList.toggle('on', !!s[k]); b.setAttribute('aria-checked', String(!!s[k])); app.audio.play('tick'); f?.(); save(); } }, h('i')); return h('div.set', icon(ic), h('span.grow', t(k)), b); };
  for (const k of keys) box.append(k === 'sfx' ? slider('sfx', 'sound') : k === 'music' ? slider('music', 'sound') : k === 'solo' ? toggle('solo', 'mute', () => app.audio.setSolo(!!s.solo)) : k === 'voice' ? toggle('voice', 'heart') : k === 'numbers' ? toggle('numbers', 'sword', () => app.options()) : toggle('shake', 'bolt', () => app.options())); return box;
}
export function settingsSheet(app) {
  const s = app.save.d.set, pick = (label, ic, names, get, set) => { const row = h('div.segs'), paint = () => { clear(row); names.forEach((n, i) => row.append(h('button' + (get() === i ? '.on' : ''), { click: () => { app.audio.play('tick'); set(i); paint(); app.save.write(); } }, n))); }; paint(); return h('div.set.wrap', icon(ic), h('span.grow', label), row); };
  const close = () => { app.audio.play('close'); e.remove(); }; const e = h('div.dim.sheetdim', { click: (x) => { if (x.target === e) close(); } }, h('div.panel.sheet.settings', h('div.row', h('h3.grow', t('settings')), h('button.rb', { 'aria-label': t('cancel'), click: close }, icon('x'))), h('div.scroll.grow', settingRows(app, ['sfx', 'music', 'voice', 'solo', 'numbers', 'shake']), pick(t('lang'), 'info', ['עברית', 'English'], () => lang(), (i) => { if (i === lang()) return; s.lang = i; setLang(i); app.refresh(); e.remove(); settingsSheet(app); }), pick(t('quality'), 'gear', S.qs.map(tr), () => (s.q < 0 ? 0 : s.q + 1), (i) => { s.q = i - 1; app.autoQ = i === 0; app.eng.setQuality(i === 0 ? app.firstGuess() : i - 1); app.density(); }), h('div.col', { style: 'gap:1rem;padding:1rem 0' }, canInstall() ? h('button.btn.small.green', { click: () => { e.remove(); install(app); } }, icon('down'), t('insT')) : null, h('button.btn.small.sky', { click: () => { e.remove(); app.save.d.tut = 0; app.go(battleScreen({ mode: 'level', level: 0 })); } }, icon('hand'), t('replayTut')), h('button.btn.small.red', { click: async () => { if (await app.ask(t('reset'), t('resetS'), t('yesReset'), t('no'))) { app.save.reset(); app.save.d.set = s; app.save.write(); e.remove(); app.go(homeScreen()); } } }, icon('x'), t('reset'))), app.save.ok ? null : h('p.about.bad', t('nosave')), h('p.about', t('about')))));
  app.ui.append(e); app.audio.play('open'); return e;
}
