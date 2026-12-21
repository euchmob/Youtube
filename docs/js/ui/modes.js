// Endless, Daily and Crazy: what they are, the record, and a start button.
import { h, icon } from './dom.js';
import { t, tr } from '../data/strings.js';
import { HEROES, HERO_IDS } from '../data/heroes.js';
import { CARDS } from '../data/cards.js';
import { rng } from '../core/util.js';
import { today } from '../core/save.js';
import { face, teamSheet } from './worlds.js';
import { battleScreen } from './battle.js';

// the same for everyone who plays today
export function dailyPlan(day = today()) {
  const R = rng(day * 13 + 5); let deck; do deck = R.shuffle(HERO_IDS.slice()).slice(0, 6); while (deck.filter((k) => !HEROES[k].support).length < 4 || deck.filter((k) => HEROES[k].air && !HEROES[k].support).length < 2 || deck.filter((k) => HEROES[k].cost <= 200 && !HEROES[k].support && HEROES[k].ground).length < 2);
  const cards = R.shuffle(CARDS.filter((c) => !['wallet', 'plaster', 'spare', 'sale'].includes(c.id)).slice()).slice(0, 2).map((c) => c.id), map = R.int(0, 24); return { day, seed: day, deck, cards, map, theme: map < 24 ? map >> 2 : R.int(0, 5) };
}
export function modeSheet(app, id) {
  const sv = app.save, d = sv.d, ok = id === 'crazy' || (id === 'endless' ? sv.done >= 4 : sv.done >= 2), P = id === 'daily' ? dailyPlan() : null, best = id === 'endless' ? d.endless : id === 'crazy' ? d.crazy : d.daily.day === P.day ? d.daily.best : 0; if (!ok) app.audio.play('error', { vol: 0.6 }); else app.audio.play('open');
  const row = h('div.teamrow'), paint = () => { row.textContent = ''; for (const k of id === 'daily' ? P.deck : id === 'crazy' ? ['draky', 'uni', 'boom', 'robo', 'tako', 'bunny'] : d.deck) row.append(face(app, k)); if (id === 'endless') row.append(h('button.btn.small.sky', { click: () => teamSheet(app, paint) }, t('edit'))); if (id === 'crazy') row.append(h('b.num', '+14')); }; paint();
  const close = () => { app.audio.play('close'); e.remove(); }, start = () => { e.remove(); app.go(battleScreen({ mode: id, plan: P })); };
  const e = h('div.dim.sheetdim', { click: (x) => { if (x.target === e) close(); } }, h('div.panel.sheet.modes.' + id, h('div.row', icon({ endless: 'inf', daily: 'cal', crazy: 'bolt' }[id], 'huge'), h('h3.grow', t(id)), h('button.rb', { 'aria-label': t('cancel'), click: close }, icon('x'))), h('p', t(id + 'D')), P ? h('div.today', h('small', t('todays')), ...P.cards.map((k) => { const c = CARDS.find((q) => q.id === k); return h('div.mini.r' + c.r, h('i', c.ic), h('div', h('b', tr(c.n)), h('span', tr(c.d)))); })) : null, h('div.mobline', h('small', t('team')), row), h('div.best', icon('trophy'), best ? t('best', best) : t('noBest')), h('button.btn.big.wide.' + (ok ? 'green' : 'off'), { click: () => (ok ? start() : app.audio.play('error')) }, icon(ok ? 'sword' : 'lock'), ok ? t('fight') : h('span', { style: 'font-size:1.8rem' }, t(id === 'daily' ? 'lockDay' : 'lockEnd')))));
  app.ui.append(e); return e;
}
