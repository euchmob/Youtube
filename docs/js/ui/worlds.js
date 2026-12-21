// World map: every level is shown as the real island you are about to defend.
import { h, icon, kick, clear } from './dom.js';
import { t, tr } from '../data/strings.js';
import { WORLDS } from '../data/meta.js';
import { HEROES, HERO_IDS } from '../data/heroes.js';
import { MOBS, BOSS_OF } from '../data/mobs.js';
import { Game } from '../sim/game.js';
import { homeScreen } from './home.js';
import { battleScreen } from './battle.js';

export const heroPic = (app, k, o = {}) => app.pic(k, { size: 160, ...o });
export const face = (app, k, o = {}, cls = '') => h('div.fc' + (cls ? '.' + cls : ''), { style: { '--c': HEROES[k]?.col || '#cdb8ff' } }, app.pic(k, { size: 128, ...o }));

// pick up to six heroes
export function teamSheet(app, done) {
  const d = app.save.d, own = app.save.heroes, body = h('div.tgrid.scroll'), info = h('div.tinfo'), cnt = h('b.num'), cells = new Map(); let cur = d.deck[0];
  const show = (k) => { cur = k; const H = HEROES[k], ok = own.includes(k); clear(info).append(h('div.fc', { style: { '--c': H.col } }, heroPic(app, k)), h('div.grow', h('b', ok ? tr(H.n) : t('unknown')), h('p', ok ? tr(H.d) : t('unlockAt', HERO_IDS.indexOf(k) - 3)), ok ? h('div.tags', h('span.num', '🪙 ' + H.cost), h('span', H.support ? t('heals') : H.air ? (H.ground ? t('hitsAir') : t('onlyAir')) : t('noAir'))) : null)); if (!ok) info.firstChild.classList.add('shade'); };
  const sync = () => { cnt.textContent = d.deck.length + '/6'; for (const [k, e] of cells) { const i = d.deck.indexOf(k); e.classList.toggle('in', i >= 0); e.querySelector('.no').textContent = i >= 0 ? i + 1 : ''; e.classList.toggle('cur', k === cur); } };
  for (const k of HERO_IDS) { const ok = own.includes(k), e = h('button.tc' + (ok ? '' : '.shade'), { style: { '--c': HEROES[k].col }, click: () => { show(k); if (ok) { if (d.newH[k]) { delete d.newH[k]; e.querySelector('.dot')?.remove(); } const i = d.deck.indexOf(k); if (i >= 0) { if (d.deck.length > 1) { d.deck.splice(i, 1); app.audio.play('unpop'); } else { app.audio.play('error'); app.toast('☝️', t('atLeast')); } } else if (d.deck.length < 6) { d.deck.push(k); app.audio.play('place', { vol: 0.6 }); app.audio.say(PITCH[k], 2, d.set.voice ? 0.6 : 0); } else { app.audio.play('error'); kick(e, 'nope'); app.toast('✋', t('full')); } } else { app.audio.play('error', { vol: 0.5 }); kick(e, 'nope'); } sync(); } }, heroPic(app, k, { size: 128 }), h('i.no'), ok ? null : icon('lock'), d.newH[k] ? h('i.dot', '!') : null); cells.set(k, e); body.append(e); }
  const close = () => { app.save.write(); app.audio.play('close'); e.remove(); done?.(); }, e = h('div.dim.sheetdim', { click: (x) => { if (x.target === e) close(); } }, h('div.panel.sheet.team', h('div.row', h('h3.grow', t('teamT')), cnt), info, body, h('button.btn.green.wide', { click: close }, icon('check'), t('done')))); show(cur); sync(); app.ui.append(e); app.audio.play('open'); return e;
}
// how high every hero's voice is
export const PITCH = { foxy: 1.5, boom: 0.78, pengwiz: 1.2, falafel: 0.98, granny: 1.32, panda: 0.72, meownja: 1.6, zap: 1.7, draky: 1.12, bzzz: 1.95, ribbit: 1.16, robo: 0.9, viking: 0.66, chompy: 0.82, hamster: 2.05, blorp: 1.42, turtle: 0.62, uni: 1.46, tako: 1.06, bunny: 1.55 };

export function worldsScreen(L0) {
  return (app) => {
    let L = L0 ?? app.save.next, g = null, next = 0.5, list = []; const sv = app.save, el = h('div.scr.worlds'), title = h('div.ttl'), stars = h('div.pill'), dots = h('div.wdots'), nodes = h('div.nodes'), name = h('div.lname'), mobs = h('div.mobs'), team = h('div.teamrow'), go = h('button.btn.big.wide.green'), sheet = h('div.panel.lvl', nodes, name, h('div.mobline', h('small', t('hungry')), mobs), h('div.mobline', h('small', t('team')), team), go);
    const load = (flash) => {
      const v = app.view, w = L >> 2; g = new Game({ level: L, deck: [], seed: 5 }); v.audio = null; v.load(g, w); g.phase = 'show'; list = []; for (const q of g.waves) for (const x of q.groups) if (!list.includes(x.type)) list.push(x.type); next = 0.3; const P = g.map.paths, walk = list.filter((k) => !MOBS[k].boss), boss = (L & 3) === 3 ? BOSS_OF[w] : null; for (let i = 0; i < 5; i++) { const p = i % P.length; g.spawn(walk[i % walk.length], p, { bounty: 0, dist: P[p].len * (0.12 + i * 0.13) }); } if (boss) g.spawn(boss, 0, { bounty: 0, dist: P[0].len * 0.3 }).noLoot = 1; g.ev.length = 0;
      v.after = (dt) => { g.lives = g.maxLives; next -= dt; for (const m of g.mobs) if (m.left < 1.6 && !m.dead) { m.dead = true; if (m.boss) { const b = g.spawn(m.type, 0, { bounty: 0, dist: 0.6 }); b.pop = 0.6; } g.emit('kill', { m, h: null, type: 'magic', n: 0 }); } if (next <= 0 && g.mobs.length < 9) { next = 1.4; const p = g.R.int(0, P.length - 1); g.spawn(g.R.pick(walk), p, { bounty: 0 }).pop = 0.4; } if (boss) for (const m of g.mobs) if (m.boss) m.cd = 9; };
      if (flash) { app.eng.flash = 0.9; app.eng.flashCol = [1, 1, 1]; } fit(); app.rig.snap(); if (flash) app.rig.cur.d *= 1.25;
    };
    const fit = () => { const W = app.w, H = app.hh, a = el.querySelector('.head').getBoundingClientRect().bottom, b = sheet.getBoundingClientRect(); if (app.land) app.rig.fit(b.left > W / 2 ? { x: 10, y: a, w: b.left - 20, h: H - a - 14 } : { x: b.right + 10, y: a, w: W - b.right - 20, h: H - a - 14 }, { landscape: true, pitch: 0.72 }); else app.rig.fit({ x: 8, y: a + 26 * app.k, w: W - 16, h: b.top - a - 34 * app.k }, { landscape: false, pitch: 0.86 }); };
    const paint = () => {
      const w = L >> 2, W = WORLDS[w], open = sv.open(L); title.textContent = tr(W.n); clear(stars).append(icon('star'), h('span.num', `${sv.d.stars.slice(w * 4, w * 4 + 4).reduce((a, b) => a + b, 0)}/12`)); clear(dots); for (let i = 0; i < 6; i++) dots.append(h('button' + (i === w ? '.on' : ''), { style: { '--c': WORLDS[i].col }, 'aria-label': tr(WORLDS[i].n), click: () => jump(i - w) }));
      clear(nodes); for (let i = 0; i < 4; i++) { const q = w * 4 + i, s = sv.d.stars[q], ok = sv.open(q); nodes.append(h('button.node' + (q === L ? '.on' : '') + (ok ? '' : '.no') + (i === 3 ? '.boss' : '') + (q === sv.next && ok ? '.now' : ''), { style: { '--c': W.col }, click: () => { if (q !== L) { L = q; app.audio.play('pop'); load(1); paint(); } } }, i === 3 ? icon('crown', 'cr') : null, h('b.num', ok ? String(i + 1) : ''), ok ? null : icon('lock'), h('span.st', ...[0, 1, 2].map((j) => icon(j < s ? 'star' : 'starOff'))))); }
      clear(name).append(h('b', tr(W.l[L & 3])), h('small.num', `${w + 1}-${(L & 3) + 1}`)); clear(mobs); for (const k of list) mobs.append(h('div.fc' + (MOBS[k].boss ? '.bossf' : '') + (sv.d.mobs[k] || sv.d.stars[L] ? '' : '.shade'), { style: { '--c': W.col } }, app.pic(k, { size: 128 }))); paintTeam();
      clear(go).append(icon(open ? 'sword' : 'lock'), open ? t('fight') : t('lockLv', `${((L - 1) >> 2) + 1}-${((L - 1) & 3) + 1}`)); go.className = 'btn big wide ' + (open ? 'green' : 'off'); go.style.fontSize = open ? '' : '1.8rem';
    };
    const paintTeam = () => { clear(team); const D = sv.d.deck; for (let i = 0; i < 6; i++) { const k = D[i]; team.append(k ? face(app, k) : h('div.fc.empty')); } team.append(h('button.btn.small.sky', { click: () => teamSheet(app, paintTeam) }, t('edit'), sv.heroes.some((k) => sv.d.newH[k]) ? h('i.dot', '!') : null)); };
    const jump = (d) => { const w = (L >> 2) + d; if (!d || w < 0 || w > 5) return; L = w * 4; for (let i = 0; i < 4; i++) if (sv.open(w * 4 + i)) L = w * 4 + i; app.audio.play('whoosh', { vol: 0.5 }); load(1); paint(); app.audio.music('w' + w); };
    go.addEventListener('click', () => { if (sv.open(L)) app.go(battleScreen({ mode: 'level', level: L })); else { app.audio.play('error'); kick(go, 'nope'); } });
    let sx = null; const pad = h('div.grow.swipe', { on: { pointerdown: (e) => { sx = e.clientX; }, pointerup: (e) => { if (sx === null) return; const d = (e.clientX - sx) * (document.documentElement.dir === 'rtl' ? 1 : -1); sx = null; if (Math.abs(d) > 40) jump(d > 0 ? 1 : -1); } } });
    el.append(h('div.head', h('button.rb', { 'aria-label': t('home'), click: () => app.go(homeScreen()) }, icon('back', 'flip')), title, stars), dots, h('div.wmid', h('button.rb.arr', { 'aria-label': '-', click: () => jump(-1) }, icon('back', 'flip')), pad, h('button.rb.arr', { 'aria-label': '+', click: () => jump(1) }, icon('next', 'flip'))), sheet);
    return { el, world: 'view', get music() { return 'w' + (L >> 2); }, enter() { load(); paint(); app.audio.intensity(0); app.rig.idle = 0.35; }, resize: fit, leave() { app.view.audio = app.audio; app.rig.idle = 0; } };
  };
}
