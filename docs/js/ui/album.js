// The album: a little 3D theatre with everybody you met, plus the duos.
import { h, icon, clear, kick } from './dom.js';
import { t, tr, S, oneOf } from '../data/strings.js';
import { HEROES, HERO_IDS, SYNERGIES } from '../data/heroes.js';
import { MOBS } from '../data/mobs.js';
import { WORLDS } from '../data/meta.js';
import { PITCH } from './worlds.js';
import { homeScreen } from './home.js';
import { fmt } from '../core/util.js';

export const DEX = Object.keys(MOBS).filter((k) => !MOBS[k].hiddenDex).sort((a, b) => (MOBS[a].w === 9 ? 5.5 : MOBS[a].w) - (MOBS[b].w === 9 ? 5.5 : MOBS[b].w) || (MOBS[a].boss ? 1 : 0) - (MOBS[b].boss ? 1 : 0));
const FORMS = [[1, 0, '1'], [2, 0, '2'], [3, 0, '3'], [4, 1, 'A'], [4, 2, 'B']];
export const albumScreen = (tab0 = 0) => (app) => {
  let tab = tab0, cur = null, form = 0, lastQ = null; const sv = app.save, st = app.stage, own = sv.heroes, tabs = h('div.tabs'), grid = h('div.agrid.scroll'), info = h('div.panel.ainfo'), forms = h('div.forms'), swipe = h('div.apad'), el = h('div.scr.album', h('div.head', h('button.rb', { 'aria-label': t('home'), click: () => app.go(homeScreen()) }, icon('back', 'flip')), h('div.ttl', t('heroes')), h('div.pill', icon('book'), h('span.num', `${own.length + DEX.filter((k) => sv.d.mobs[k]).length}/${HERO_IDS.length + DEX.length}`))), tabs, swipe, forms, info, grid);
  const heroInfo = (k) => {
    const H = HEROES[k], ok = own.includes(k), f = FORMS[form], T = H.t[form], U = form === 3 ? H.A : form === 4 ? H.B : null, dm = T.dps || T.dmg || T.gdmg, stat = (ic, v) => (v ? h('div.stat', icon(ic), h('span.num', String(v))) : null); clear(info); if (!ok) { info.append(h('b', t('unknown')), h('p', t('unlockAt', HERO_IDS.indexOf(k) - 3))); return; } void f;
    info.append(h('div.row', h('b.grow', U ? tr(U.n) : tr(H.n)), h('button.btn.small.sky', { click: talk }, icon('sound'), t('say'))), h('p', tr(U ? U.d : H.d)), h('div.stats', stat('sword', dm ? fmt(dm) : 0), stat('clock', T.rate), stat('range', H.global ? '∞' : T.range), stat('coin', H.cost), h('span.tag', H.support ? t('heals') : H.air ? (H.ground ? t('hitsAir') : t('onlyAir')) : t('noAir'))));
  };
  const mobInfo = (k) => {
    const M = MOBS[k], ok = sv.d.mobs[k]; clear(info); if (!ok) { info.append(h('b', t('unknown')), h('p', t('notMet'))); return; } const weak = Object.keys(M.res || {}).filter((q) => M.res[q] > 1.05), hard = Object.keys(M.res || {}).filter((q) => M.res[q] < 0.95);
    info.append(h('div.row', h('b.grow', tr(M.n)), h('span.tag', { style: { background: M.w === 9 ? '#ffd23a' : WORLDS[M.w].col } }, M.boss ? tr(M.t) : M.w === 9 ? t('loot') : tr(WORLDS[M.w].n))), h('p', tr(M.d)), h('div.stats', h('div.stat', icon('heart'), h('span.num', fmt(M.hp))), h('div.stat', icon('clock'), h('span.num', M.spd.toFixed(1))), M.armor ? h('span.tag', t('armor') + ' ' + Math.round(M.armor * 100) + '%') : null, M.fly > 0.3 ? h('span.tag', t('flies')) : null, ...weak.map((q) => h('span.tag.good', t('weak') + ' ' + t('types.' + q))), ...hard.slice(0, 3).map((q) => h('span.tag.bad', t('strongV') + ' ' + t('types.' + q)))));
  };
  const talk = () => { const H = HEROES[cur], q = oneOf(H.q, lastQ); lastQ = q; el.querySelector('.asay')?.remove(); const b = h('div.asay', tr(q)); swipe.append(b); setTimeout(() => b.remove(), 2600); app.audio.say(PITCH[cur], Math.min(5, 2 + ((tr(q).length / 12) | 0)), sv.d.set.voice ? 1 : 0); if (st.who) st.who.next = 0; };
  const pick = (k, snd = true) => {
    cur = k; for (const e of grid.children) e.classList.toggle('cur', e.dataset.k === k); if (tab === 0) { const ok = own.includes(k), f = FORMS[form]; if (sv.d.newH[k]) { delete sv.d.newH[k]; grid.querySelector(`[data-k=${k}] .dot`)?.remove(); } st.show(k, { lvl: ok ? f[0] : 1, br: ok ? f[1] : 0, dark: !ok, quiet: !snd }); st.rayCol = HEROES[k].col; st.rays = f[0] === 4 && ok ? 0.7 : 0; clear(forms); if (ok) FORMS.forEach((q, i) => forms.append(h('button' + (i === form ? '.on' : '') + (i > 2 ? '.u' : ''), { click: () => { form = i; app.audio.play(i > 2 ? 'ult' : 'up', { vol: 0.6 }); pick(k); } }, i > 2 ? icon('crown') : null, h('b.num', q[2])))); heroInfo(k); if (snd && ok) app.audio.play('pop'); } else { const M = MOBS[k], ok = sv.d.mobs[k]; st.show(k, { kind: 'mob', dark: !ok, str: M.str, quiet: !snd, fly: M.fly > 0.3 ? 0.6 : 0, k: M.boss ? 1.12 : 1 }); st.rays = M.boss && ok ? 0.6 : 0; st.rayCol = '#ff8ac0'; clear(forms); mobInfo(k); if (snd) app.audio.play('pop', { rate: 0.8 }); }
    st.yaw = 0; app.eng.flash = snd ? 0.08 : 0;
  };
  const open = (i) => {
    tab = i; clear(tabs); S.tabs.forEach((n, j) => tabs.append(h('button' + (j === i ? '.on' : ''), { click: () => { if (j !== tab) { app.audio.play('tap'); open(j); } } }, tr(n)))); clear(grid); el.classList.toggle('duos', i === 2); grid.scrollTop = 0;
    if (i === 2) { clear(info); clear(forms); st.who = null; st.rays = 0; for (const s of SYNERGIES) { const f = sv.d.stats.syn.includes(s.id); grid.append(h('div.panel.duoc' + (f ? '' : '.off'), h('div.fc', app.pic(s.a, { size: 128 })), icon('heart'), h('div.fc', app.pic(s.b, { size: 128 })), h('div.grow', h('b', f ? tr(s.n) : t('unknown')), h('p', f ? tr(s.d) : own.includes(s.a) && own.includes(s.b) ? t('duoHint') : t('notFound'))))); } return; }
    for (const k of i ? DEX : HERO_IDS) { const ok = i ? sv.d.mobs[k] : own.includes(k); grid.append(h('button.tc' + (ok ? '' : '.shade') + (i && MOBS[k].boss ? '.bossf' : ''), { 'data-k': k, style: { '--c': i ? (MOBS[k].w === 9 ? '#ffd23a' : WORLDS[MOBS[k].w].col) : HEROES[k].col }, click: () => pick(k) }, app.pic(k, { size: 128 }), !i && sv.d.newH[k] ? h('i.dot', '!') : null)); }
    form = 0; pick(i ? DEX.find((k) => sv.d.mobs[k]) || DEX[0] : HERO_IDS.find((k) => sv.d.newH[k]) || own[own.length - 1], false); if (app.scr) kick(info, 'popin');
  };
  let sx = null; swipe.addEventListener('pointerdown', (e) => { sx = e.clientX; try { swipe.setPointerCapture(e.pointerId); } catch { /* ok */ } }); swipe.addEventListener('pointermove', (e) => { if (sx === null) return; st.yaw += (e.clientX - sx) * 0.012; st.spin = (e.clientX - sx) * 0.5; sx = e.clientX; }); const end = () => { sx = null; }; swipe.addEventListener('pointerup', end); swipe.addEventListener('pointercancel', end);
  return { el, world: 'stage', music: 'menu', enter() { st.open(1); open(tab); }, resize() { const r = swipe.getBoundingClientRect(); st.fit({ x: r.left + r.width * 0.12, y: r.top + r.height * 0.04, w: r.width * 0.76, h: r.height * 0.9 }); }, leave() { sv.write(); st.who = null; } };
};
