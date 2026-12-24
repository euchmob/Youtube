// The title screen: a living island that plays by itself, the name of the game in cookie letters, and the big buttons.
import { h, $, ic, line, wait, kick, letterPic, load } from './dom.js';
import { Demo } from './demo.js';
import { S as P } from '../gfx/fx.js';
import { L, lang, num, tr } from '../core/lang.js';
import { LEAGUES, WORLDS } from '../data/meta.js';
import { HERO_IDS } from '../data/heroes.js';
import { pointAt } from './tutor.js';
import { canInstall } from './settings.js';

const TITLE = { 0: ['העוגייה', 'האחרונה'], 1: ['THELAST', 'COOKIE'] };
// widths of the letters in units of their height, so they stand close together like real type
const WIDE = { ה: 1, ע: 0.98, ו: 0.45, ג: 0.77, י: 0.45, א: 1.06, ח: 1.05, ר: 0.9, נ: 0.74, T: 0.92, H: 0.95, E: 0.87, L: 0.8, A: 0.98, S: 0.82, C: 0.92, O: 1.04, K: 0.88, I: 0.38 };
const CRUMBS = ['#dd9a50', '#5a2614', '#ff7ab6', '#7fe0c8', '#ffd24a'];

export function logo(app, cls = '') {
  const he = !lang(), rows = TITLE[lang()]; let i = 0; const box = h('div.logo' + (he ? '.he' : '.la') + (cls ? '.' + cls : ''), { 'aria-label': L('העוגייה האחרונה', 'The Last Cookie'), role: 'img' }); rows.forEach((t, r) => { const line_ = h('div.lrow.r' + r); [...t].forEach((c, k) => { const n = r * 7 + k, e = letterPic(he ? 'he' : 'en', n); e.className = 'let'; const at = i++, b = h('b.lt', { 'data-quiet': 1, style: { '--w': WIDE[c], '--i': at, '--r': ((at * 37) % 11) - 5 + 'deg' }, on: { pointerdown: () => { kick(b, 'yum'); app.audio.play('bite', { vol: 0.7, rate: 0.9 + (at % 5) * 0.08 }); app.audio.play('chomp', { vol: 0.3 }); crumbs(b); } } }, e); if (!he && t === 'THELAST' && k === 3) b.classList.add('gap'); line_.append(b); }); box.append(line_); });
  const crumbs = (b) => { for (let q = 0; q < 9; q++) { const c = h('i.crumb', { style: { background: CRUMBS[q % 5], '--x': (Math.random() - 0.5) * 11 + 'rem', '--y': -3 - Math.random() * 5 + 'rem', '--s': 0.5 + Math.random() * 0.7, left: 30 + Math.random() * 40 + '%' } }); b.append(c); setTimeout(() => c.remove(), 800); } };
  return box;
}

export const homeScreen = (o = {}) => (app) => {
  const S = app.save, d = S.d; let demo, chips, best, tro, menu; const scr = { heavy: true, music: 'menu', title: 1 };
  scr.load = async (step) => {
    const T = app.stage, done = S.done, w = (d.homeW = ((d.homeW ?? -1) + 1) % 6); void done; demo = scr.demo = new Demo((Date.now() / 1000) | 0, w, S.heroes.filter((id) => d.hero[id]?.n)); await Promise.all([load('icons', 'cookie', L('logo-he', 'logo-en')), T.open({ game: demo.g, w, seed: demo.L + 1, heroes: demo.first, mobs: demo.mobs, mute: true }, step)]);
    T.on.frame = (dt, gdt) => { demo.tick(gdt); }; T.R.auto = 0.055; T.free = true; T.speed = 1; demo.warm(); app.options();
  };
  scr.enter = () => { const T = app.stage; scr.pad(); T.on.touch = () => { T.R.auto = 0; clearTimeout(scr.at); scr.at = setTimeout(() => { if (app.scr === scr) T.R.auto = 0.055; }, 6000); }; T.on.gold = () => { app.audio.play('coin'); }; T.on.mob = T.on.hero = T.on.poke = null; T.on.ground = null; void app.awards(); if (d.gift) { const v = d.gift; d.gift = 0; S.write(); app.tell('chip', L(`מתנה לוותיקים: ${v} שוקולד`, `A veteran's gift: ${v} chocolate`), L('תודה ששיחקתם בגרסה הראשונה!', 'Thanks for playing the first version!'), { time: 4 }); } };
  // the island sits beside the menu and turns slowly
  scr.pad = () => { const m = app.box(menu), T = app.stage, R = T.R, rtl = !lang(), l = rtl ? 0 : m[0] + m[2], r = rtl ? app.W - m[0] : 0; T.frameView([l * 0.62, r * 0.62, 0, 0], true); R.home = { x: 0, y: 0.3, z: 0, yaw: R.yaw, pitch: 0.5, dist: R.home.dist * 0.66, sx: (l - r) / app.W, sy: -0.1 }; R.reset(true); };
  scr.leave = () => { app.stage.R.auto = 0; clearTimeout(scr.at); app.stage.on = { event: app.stage.on.event }; }; scr.resize = () => scr.pad();
  const go = (name, extra) => () => app.menu(name, extra), title = logo(app, o.first ? 'intro' : ''), big = (cls, icon, title, sub, f, dot) => h('button.tile.' + cls, { click: f }, h('span.shine'), ic(icon), h('span.tx', h('b', title), sub), dot ? h('span.dot', dot === true ? '!' : dot) : null);
  // drawn again when a copy of the progress arrives late, from the cloud
  const draw = () => { const runs = d.run, nx = S.next; best = h('small', d.best.w ? L(`השיא: גל ${d.best.w}`, `Best: wave ${d.best.w}`) : L('כמה גלים תחזיקו?', 'Can you hold on?')); tro = h('small', LEAGUES[S.league].ic + ' ', h('span.num', num(d.duel.tr)), ' ', L('גביעים', d.duel.tr < 1e4 ? 'trophies' : 'cups'));
  menu = h('div.menu', title,
    h('div.tiles', big('endless', 'loop', L('אינסוף', 'Endless'), best, go('endless')), big('duel', 'swords', L('1 נגד 1', '1 v 1'), tro, go('duel'))),
    h('div.tiles.small', big('levels', 'map', L('שלבים', 'Levels'), h('small', S.done < 24 ? L(`הבא: שלב ${nx + 1}`, `Next: level ${nx + 1}`) : L(`${S.stars} כוכבים`, `${S.stars} stars`)), go('levels')), big('bakery', 'hat', L('שיפורים', 'Upgrades'), h('small', S.shop ? L('יש מה לשפר!', 'Go upgrade!') : L('חוזרים חזקים', 'Get stronger')), go('bakery'), S.shop), big('album', 'book', L('אלבום', 'Album'), h('small', h('span.num', `${Object.keys(d.mobs).length + S.nodes}`), L(' תגליות', ' found')), go('album'), Object.keys(d.fresh).length || 0)));
  chips = h('span.num', num(d.chips)); const st = () => (S.safe === 2 ? ['save', L('ההתקדמות נשמרת גם בענן', 'Progress is saved in the cloud too')] : S.safe === 1 ? ['save', L('ההתקדמות נשמרת במכשיר', 'Progress is saved on this device')] : ['nosave', L('ההתקדמות לא נשמרת כאן!', 'Progress is not kept here!')]), sv = h('button.rb.cream.savest', { click: () => app.menu('settings', { tab: 'save' }) }), svUp = () => { const [k, t] = st(); sv.textContent = ''; sv.append(line(k)); sv.title = t; sv.classList.toggle('bad', k === 'nosave'); }; svUp(); scr.sv = svUp;
  return [h('div.topbar', h('button.rb.cream', { click: go('settings'), 'aria-label': L('הגדרות', 'Settings') }, ic('gear')), sv, h('button.chip', { click: go('bakery') }, ic('chip'), chips), h('button.chip', { click: go('duel') }, ic('trophy'), h('span.num', num(d.duel.tr))), canInstall() ? h('button.btn.sm.blue.toph', { click: () => app.menu('settings', { tab: 'phone' }) }, line('down'), L('לטלפון', 'On your phone')) : null),
    runs ? h('button.btn.green.lg.resume', { click: () => app.resume?.() }, line('play'), h('span', L('להמשיך', 'Continue'), h('small', runs.kind === 'level' ? tr(WORLDS[runs.L >> 2].l[runs.L % 4]) : L('אינסוף', 'Endless'), ' · ', L('גל', 'wave'), ' ', h('span.num', runs.g.wave + 1)))) : null, menu].filter(Boolean); };
  scr.el = h('div.home' + (o.first ? '.intro' : ''), ...draw()); S.on = (other) => (other ? scr.sync() : scr.sv());
  // the first time there is something to buy, the cookie shows where
  scr.opened = () => { app.quiet?.(); setTimeout(() => load(...d.deck.map((id) => 'h-' + id), 'm-0', 'map-0'), 1200); if (S.shop && !d.tut.bake && !d.run) setTimeout(() => { if (app.scr !== scr || app.moving || app.panels.length) return; d.tut.bake = 1; S.write(); pointAt(app, scr, scr.el.querySelector('.tile.bakery'), 'happy', L('צברנו שוקולד! במאפייה הדמויות לומדות דברים חדשים, וחוזרים לכל קרב חזקים יותר.', 'We earned chocolate! Heroes learn new things in the bakery, and every battle starts stronger.'), '.athome'); }, 900); };
  scr.sync = () => { if (app.scr !== scr) return; scr.el.classList.remove('intro'); title.classList.remove('intro'); scr.el.replaceChildren(...draw()); };
  scr.back = () => {}; return scr;
};
void $; void wait; void P; void HERO_IDS;
