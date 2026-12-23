// After a game: the island stays, the chocolate is counted, new friends arrive.
import { h, ic, line, heroPic, wait, kick, load, scroller } from './dom.js';
import { L, num, tr } from '../core/lang.js';
import { HEROES, nameOf, KINDS } from '../data/heroes.js';
import { TIERS, SPELLS, HEAT } from '../data/meta.js';
import { nameOfRun, PEP } from '../core/run.js';
import { S as P } from '../gfx/fx.js';

const KIC = { sharp: 'sharp', smash: 'smash', fire: 'flame', ice: 'snow', shock: 'bolt', poison: 'drop', magic: 'magic' };
// a new hero or spell steps on the stage
export function reveal(app, o) {
  return new Promise((done) => {
    const H = o.hero ? HEROES[o.hero] : null, P0 = o.spell ? SPELLS[o.spell] : null, col = H ? H.col : P0.col, el = h('div.reveal', { style: { '--c': col } }, h('div.rays'), h('div.rwho', H ? heroPic(o.hero) : h('i.ic.em', P0.ic)), h('div.rtx', h('small', H ? L('דמות חדשה הצטרפה!', 'A new hero joins!') : L('כישוף חדש!', 'A new spell!')), h('h2', tr(H ? H.n : P0.n)), H ? h('div.role', ic(KIC[H.k]), h('span', tr(H.role))) : null, h('p', tr(H ? H.d : P0.d)), H ? h('div.rforms', ['L', 'R', 'LLL', 'LRR', 'RLL', 'RRR'].map((p, i) => h('span', { style: { '--i': i } }, heroPic(o.hero, p)))) : null, H ? h('i.quote', '״' + tr(H.q[0]) + '״') : null, h('button.btn.green.lg', { click: () => app.close(p) }, L('ברוכים הבאים!', 'Welcome!')))), p = app.open({ el, stay: 1, cls: '.dark', close: done });
    app.audio.play('unlock'); app.audio.play('reveal', { wait: 0.15 });
  });
}

export const resultScreen = (run, g, out) => (app) => {
  const S = app.save, d = S.d, T = app.stage, won = g.won, lvl = run.kind === 'level', scr = { music: won ? 'w' + g.world : 'menu', heavy: false }; let skip = false, over = false;
  // who did the work
  const sum = {}; let all = 0; for (const H of g.heroes) { const q = (sum[H.id] ||= { v: 0, p: '', k: 0 }); q.v += H.dealt; q.k += H.kills; all += H.dealt; if (H.path.length >= q.p.length) q.p = H.path; } const best = Object.entries(sum).sort((a, b) => b[1].v - a[1].v)[0];
  const rows = out.list.map((q) => h('div.rw', ic(q.ic), h('span', q.n), h('b.num', '+' + q.v))), total = h('b.num', '0'), have = h('span.num', num(d.chips)), next = lvl && won && run.L < 23;
  const title = won ? L('ניצחון!', 'Victory!') : lvl ? L('העוגייה נאכלה…', 'The cookie is gone…') : out.best ? L('שיא חדש!', 'New record!') : L('איזה קרב!', 'What a battle!');
  const stars = lvl ? h('div.tstars', [0, 1, 2].map((i) => h('span.ts' + (d.star[run.L] > i ? (out.star === i + 1 ? '.new' : '.on') : ''), TIERS[i].ic))) : h('div.bigw', h('b.num', String(out.w)), h('span', L('גלים', 'waves')), run.heat ? h('small', HEAT[run.heat].ic + ' ', tr(HEAT[run.heat].n)) : null);
  const finds = out.finds.length || out.mastery.length ? scroller(h('div.finds', out.finds.map(([id, p]) => h('span.fd', heroPic(id, p), h('small', nameOf(id, p, L(0, 1))))), out.mastery.map(([id, v]) => h('span.fd.ms', heroPic(id), h('small', L(`שליטה ${v}`, `Mastery ${v}`))))), 'x') : null;
  const again = () => app.play({ kind: run.kind, L: run.L, tier: run.tier, heat: run.heat, ready: lvl }), bar = h('div.rbar', h('button.rb.cream', { click: () => app.home() }, ic('home')), h('button.btn.gold', { click: () => app.menu('bakery') }, ic('hat'), L('לשפר דמויות', 'Upgrades'), S.shop ? h('span.dot', '!') : null), h('button.btn' + (next ? '.blue' : '.green.main'), { click: again }, ic('again'), won ? L('שוב', 'Again') : L('עוד סיבוב', 'Try again')), next ? h('button.btn.green.main', { click: () => app.menu('levels', { L: run.L + 1 }) }, L('הלאה', 'Next'), line('back', 'fwd')) : null);
  scr.el = h('div.res' + (won ? '.won' : ''), { click: () => { skip = true; } }, h('div.rpanel', h('div.rhead', h('div.col0', h('h2', title), h('p', nameOfRun(run), ' · ', L(lvl ? `גל ${out.w} מתוך ${g.last}` : `גל ${out.w}`, lvl ? `wave ${out.w} of ${g.last}` : `wave ${out.w}`))), stars), h('div.rlist' + (rows.length > 6 ? '.dbl' : ''), rows.length ? rows : h('p.none', L('הפעם בלי שוקולד. החזיקו לפחות גל אחד!', 'No chocolate this time. Hold at least one wave!'))), h('div.rtot', ic('chip'), total, h('small', L('סך הכול', 'You have'), ' ', have)), out.pep ? h('div.pepb', h('span.em', '🥛'), h('span', L('העידוד של סבתא: בפעם הבאה בשלב הזה ', "Grandma's cheer: next time on this level "), h('b.num', `+${Math.round(out.pep * PEP * 100)}%`), L(' כוח', ' power'))) : null, bar), h('div.rside', finds ? h('div.fdh', L('חדש במשחק הזה', 'New in this game'), ' · ', h('span.num', out.finds.length + out.mastery.length)) : null, finds, best && all > 50 ? h('div.mvp', heroPic(best[0], best[1].p), h('div', h('small', L('כוכב הקרב', 'Star of the battle')), h('b', nameOf(best[0], best[1].p, L(0, 1))), h('span', h('span.num', Math.round((best[1].v / all) * 100) + '%'), L(' מהנזק · ', ' of the damage · '), h('span.num', num(best[1].k)), L(' הביס', ' kills')))) : null));
  scr.resize = () => { const m = app.box(scr.el.firstChild), l = m[0] + m[2] / 2 < app.W / 2 ? m[0] + m[2] : 0, r = l ? 0 : app.W - m[0], R = T.R; T.frameView([l * 0.6, r * 0.6, 0, 0], false); R.home = { x: 0, y: 0.4, z: 0, yaw: R.yaw, pitch: 0.58, dist: R.home.dist * 0.66, sx: (l - r) / app.W, sy: 0 }; T.back = null; R.reset(); };
  scr.enter = () => { app.net.wake(); T.R.auto = 0.09; T.speed = 1; T.free = true; app.audio.music(won ? 'menu' : 'menu'); app.audio.play(won ? 'win' : 'lose', { vol: 0.8 }); load(...new Set(out.finds.map((q) => 'h-' + q[0]))); };
  scr.leave = () => { over = true; T.R.auto = 0; };
  scr.opened = async () => {
    await wait(0.45); let v = 0; const put = (n) => { total.textContent = num(n); }; for (let i = 0; i < rows.length; i++) { if (over) return; rows[i].classList.add('in'); const to = v + out.list[i].v, n = skip ? 1 : Math.min(14, 4 + Math.round(out.list[i].v / 8)); for (let k = 1; k <= n; k++) { put(Math.round(v + ((to - v) * k) / n)); if (!skip) { app.audio.play('count', { vol: 0.4, rate: 0.9 + (k / n) * 0.5 }); await wait(0.028); } } v = to; kick(total, 'bump'); if (!skip) await wait(0.12); } if (over) return; app.audio.play('coin', { vol: 0.8 }); scr.el.classList.add('counted'); if (out.star) { app.audio.play('star'); }
    await wait(skip ? 0.2 : 0.5); if (over) return; for (const k of ['hero', 'spell']) if (out[k]) { if (out.hero) await load('h-' + out.hero); await reveal(app, { [k]: out[k] }); if (over) return; } if (out.heat) app.tell(h('i.ic.em', HEAT[out.heat].ic), L('התנור מתחמם!', 'The oven heats up!'), L(`נפתח חום ${out.heat} באינסוף: ${tr(HEAT[out.heat].n)}`, `Heat ${out.heat} opened in Endless: ${tr(HEAT[out.heat].n)}`), { time: 4, sound: 'unlock' }); app.awards();
  };
  scr.frame = (dt) => { if (won && Math.random() < dt * 7) { const c = ['#ff5a9e', '#ffd84a', '#58e08a', '#55d2ff', '#b48aff'][(Math.random() * 5) | 0]; T.F.p(P.star, (Math.random() - 0.5) * 14, 5 + Math.random() * 2, (Math.random() - 0.5) * 8, { s: [0.16, 0.1], c, k: 1.5, life: 3, g: 1.1, vy: -0.4 }); } };
  scr.back = () => app.home(); void KINDS; return scr;
};
