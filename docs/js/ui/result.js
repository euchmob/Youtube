// The result card, and what comes after it.
import { h, icon, wait, kick } from './dom.js';
import { t, tr, S, oneOf } from '../data/strings.js';
import { WORLDS } from '../data/meta.js';
import { MOBS } from '../data/mobs.js';
import { fmt } from '../core/util.js';
import { battleScreen } from './battle.js';
import { worldsScreen } from './worlds.js';
import { homeScreen } from './home.js';
import { revealScreen } from './reveal.js';
import { endingScreen } from './ending.js';

export async function resultScreen(app, B, R, win) {
  const lv = R.mode === 'level', L = R.level, stars = [0, 1, 2].map(() => h('div.bigstar', icon('starOff'))), chips = h('b.num', '0'), S0 = R.stats, tap = { skip: false }, sfx = (n, o) => app.audio.play(n, o);
  const cell = (ic, k, v) => h('div', icon(ic), h('b.num', v), h('small', t(k))), title = win ? t('win') : lv ? t('lose') : R.record ? t('record') : t('lose'), sub = win && S0.bites === 0 ? t('perfect') : tr(oneOf(win ? S.winS : S.loseS));
  const next = lv && win && L < 23, after = R.hero ? () => app.go(revealScreen(R.hero, L)) : R.final ? () => app.go(endingScreen) : null, btns = h('div.col', { style: 'gap:.9rem' }); const go = (f) => () => { sfx('tap'); app.go(f); };
  if (after) btns.append(h('button.btn.big.wide.gold', { click: after }, icon(R.hero ? 'heart' : 'cookie'), R.hero ? t('crateT') : t('go'))); else if (next) btns.append(h('button.btn.big.wide.green', { click: go(app.save.open(L + 1) ? battleScreen({ mode: 'level', level: L + 1 }) : worldsScreen(L + 1)) }, icon('play', 'flip'), t('nextLv')));
  if (!win) btns.append(h('button.btn.big.wide.green', { click: go(battleScreen(B.o)) }, icon('redo'), t('again'))); if (!after) btns.append(h('div.row', win ? h('button.btn.sky.grow', { click: go(battleScreen(B.o)) }, icon('redo'), t('again')) : null, h('button.btn.violet.grow', { click: go(lv && app.save.d.tut ? worldsScreen(win ? Math.min(23, L + 1) : L) : homeScreen()) }, icon(lv ? 'map' : 'home'), t(lv ? 'toMap' : 'home'))));
  // losing teaches something: the mob that ate the most, and how to stop it
  const top = Object.entries(S0.eaters).sort((a, b) => b[1] - a[1])[0], eater = !win && top ? h('div.eater', app.pic(top[0], { size: 128 }), h('div', h('small', t('eater')), h('b', tr(MOBS[top[0]].n)), h('span', tr(MOBS[top[0]].d)))) : null;
  const tip = !win && lv && !eater ? h('p.tipline', '💡 ' + tr(S.tips[(Math.random() * S.tips.length) | 0])) : null;
  const box = h('div.panel.result.popin' + (win ? '.win' : ''), h('div.rl', lv ? h('div.sr', ...stars) : h('div.waves', h('small', t('wave')), h('b.num', String(R.wave))), h('h2', title), h('p', sub), lv ? h('small.where', h('span.num', `${(L >> 2) + 1}-${(L & 3) + 1}`), ' ', tr(WORLDS[L >> 2].l[L & 3])) : h('small.where', R.mode === 'daily' && R.streak > 1 ? t('streak', R.streak) : t('bestS', Math.max(R.best, R.wave))), eater, tip), h('div.rr', h('div.nums', cell('skull', 'rKills', fmt(S0.kills)), cell('bolt', 'rCombo', '×' + R.combo), cell('heart', 'rBites', String(S0.bites))), R.chips ? h('div.earn', icon('chip'), chips) : null, btns)), E = h('div.dim.col.mid.enddim', { click: () => { tap.skip = true; } }, box); B.el.append(E);
  if (lv) for (let i = 0; i < R.stars; i++) { await wait(i ? 0.42 : 0.55); if (!E.isConnected) return; stars[i].firstChild.replaceWith(icon('star')); kick(stars[i], 'hit'); sfx('star', { rate: 1 + i * 0.16 }); app.rig.shake(0.35); }
  if (R.record && !lv) { sfx('unlock'); kick(box, 'bump'); } await wait(0.3); if (!R.chips) return; const N = 18; for (let i = 1; i <= N && !tap.skip; i++) { chips.textContent = '+' + Math.round((R.chips * i) / N); sfx('count', { vol: 0.5, rate: 0.9 + i / N / 2 }); await wait(0.035); if (!E.isConnected) return; } chips.textContent = '+' + R.chips; kick(chips.parentNode, 'bump'); sfx('chip');
}
