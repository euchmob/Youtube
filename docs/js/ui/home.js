// Title screen with the most honest cookie banner on the web, and the hub behind it.
import { h, icon, kick, wait } from './dom.js';
import { bakedText } from './logo.js';
import { t, tr, S, COOKIE, oneOf } from '../data/strings.js';
import { WORLDS, PERKS, ACHIEVEMENTS } from '../data/meta.js';
import { MOBS } from '../data/mobs.js';
import { HERO_IDS } from '../data/heroes.js';
import { Game } from '../sim/game.js';
import { today } from '../core/save.js';
import { bubbles } from './bubble.js';
import { worldsScreen } from './worlds.js';
import { battleScreen } from './battle.js';
import { modeSheet } from './modes.js';
import { albumScreen } from './album.js';
import { bakeryScreen, awardsScreen, settingsSheet } from './meta.js';
import { canInstall, install } from './install.js';

const WALKERS = Object.keys(MOBS).filter((k) => !MOBS[k].boss && !['egg', 'chicken', 'piggy', 'ball', 'gumball', 'magma', 'popup'].includes(k));

// a small battle that plays behind the menus and can never be lost
export function liveIsland(app, L, near = true) {
  const v = app.view, th = L >> 2, had = app.save.heroes, deck = HERO_IDS.slice(0, Math.max(9, had.length)), g = new Game({ level: L, deck, seed: (Math.random() * 1e6) | 0 }); v.audio = null; v.load(g, th); g.gold = 1e6; const [ex, er] = g.map.end, R = g.R, spots = []; for (let r = 0; r < 13; r++) for (let c = 0; c < 8; c++) if (g.canPlace(c, r)) spots.push([Math.hypot(c - ex, r - er), c, r]); spots.sort((a, b) => a[0] - b[0]); const free = spots.filter((s) => !(s[2] > er && Math.abs(s[1] - ex) < 1.5)), team = R.shuffle(deck.filter((k) => k !== 'draky').slice()).slice(0, 7); team.forEach((k, i) => { const s = free[i]; if (!s) return; const q = g.place(k, s[1], s[2], true); if (q) { for (let j = R.int(0, 3); j > 0; j--) g.upgrade(q, R.int(1, 2)); q.age = 9; } }); g.ev.length = 0; g.phase = 'show'; let next = 1; const P = g.map.paths;
  v.after = (dt) => { g.lives = g.maxLives; next -= dt; for (const m of g.mobs) if (m.left < 1.5 && !m.dead) { m.hp = 0; g.kill(m, null, 'magic'); } if (next <= 0 && g.mobs.length < 7) { next = R.range(0.9, 2.2); const p = R.int(0, P.length - 1), m = g.spawn(R.pick(WALKERS), p, { hpM: 0.7, bounty: 0, dist: Math.max(0, P[p].len - R.range(5.5, 7)) }); m.pop = 0.5; } }; v.hooks.event = null; return g;
}

export function homeScreen(first) {
  return (app) => {
    const sv = app.save, el = h('div.scr.home'), logo = h('div.logo'), talk = bubbles(app, el); let hub = null, lastLine = null, talkT = 5, g;
    const L = sv.next, build = () => {
      el.textContent = ''; el.append(top(), logo, talk.el); logo.textContent = ''; const [a, b] = tr(S.logo), en = document.documentElement.lang === 'en', D = 2; let lw = 0; for (const [i, tx] of [a, b].entries()) { const big = en ? i === 1 : true, size = (big ? 74 : 46) * D, c = bakedText(tx, i === (en ? 1 : 0) ? { size, bite: [en ? [-0.05, 0.2, 0.27, 1, -1] : [0.06, 0.2, 0.26, -1, -1]], seed: 5 } : { size, seed: 9, chips: 0, sprinkles: 1, fill: ['#ffb3dc', '#ff5fa8', '#d9307e'] }); c.style.setProperty('--w', c.width / D / 10 + 'rem'); lw += c.width / D / 10; logo.append(c); } logo.style.setProperty('--lw', (lw - 3.2).toFixed(2));
      logo.classList.toggle('sm', !first); if (first) el.append(consent()); else el.append((hub = makeHub()));
    };
    const top = () => h('div.row.stats', { style: 'justify-content:space-between' }, h('div.pill', icon('star'), h('span.num', String(sv.starSum))), h('div.row', h('div.pill', icon('chip'), h('span.num', String(sv.d.chips))), first || !canInstall() ? null : h('button.btn.small.green.inst', { click: () => install(app) }, icon('down'), h('span', t('inst'))), first ? null : h('button.rb', { 'aria-label': t('settings'), click: () => settingsSheet(app) }, icon('gear'))));
    const cookie = () => { const c = app.view.cookie; return [c.x, 1.8, c.z]; }, say = (line, T = 3) => { talk.say(tr(line), cookie, T); app.audio.say(1.75, Math.min(5, 2 + (tr(line).length / 14 | 0)), sv.d.set.voice ? 0.8 : 0); };
    // the opening joke
    const consent = () => {
      let tries = 0; const eat = h('button.btn.plain.small.eat', { click: () => { app.audio.unlock(); tries++; const c = app.view.cookie; if (tries === 1) { say(S.ckHey); c.panic = 1; c.hit = 0; eat.textContent = t('ckEat2'); app.audio.play('screech', { vol: 0.5 }); } else if (tries === 2) { say(S.ckNo); c.hit = 0; eat.textContent = t('ckEat3'); eat.style.transform = 'scale(.82) rotate(-4deg)'; app.audio.play('error'); } else { sv.d.ate = 1; sv.write(); app.view.fx.crumbs(c.x, 1, c.z, 26, '#d99a4a', 3.4, 1.3); app.view.game.lives = 13; app.view.after = ((f) => (dt) => { f(dt); app.view.game.lives = 13; })(app.view.after); c.hit = 0; app.audio.play('bite'); setTimeout(() => app.audio.play('ouch'), 160); app.rig.shake(0.6); say(S.ckOuch, 4); eat.style.opacity = 0; eat.style.transform = 'scale(0)'; eat.style.pointerEvents = 'none'; setTimeout(() => { eat.remove(); kick(go, 'bump'); }, 260); } } }, t('ckEat'));
      const go = h('button.btn.grow', { click: async () => { app.audio.unlock(); app.audio.play('buy'); app.audio.play('synergy', { vol: 0.6 }); app.audio.music('menu'); first = false; sv.d.runs++; sv.write(); const c = app.view.cookie; c.cheer = 3; app.view.fx.confetti(c.x, 1, c.z, 60, 5); box.style.transition = 'transform .35s, opacity .3s'; box.style.transform = 'translateY(120%)'; box.style.opacity = 0; await wait(0.3); if (app.scr?.el !== el) return; box.remove(); el.replaceChild(top(), el.firstChild); el.append((hub = makeHub())); logo.classList.add('sm'); setTimeout(() => app.scr?.el === el && this_.resize(), 620); if (sv.d.runs === 1) setTimeout(() => say(COOKIE.start[0], 4), 900); } }, icon('shield'), t('ckGo')); const box = h('div.consent.panel', h('h2', icon('cookie'), t('ck1')), h('p', t('ck2')), h('div.row', go, eat)); return box;
    };
    const makeHub = () => {
      const d = sv.d, w = L >> 2, nd = sv.done, open = (f) => () => app.go(f), canBuy = PERKS.some((p) => { const l = d.perks[p.id] || 0; return l < p.max && p.cost[l] <= d.chips; }), newH = sv.heroes.some((k) => d.newH[k]);
      const mode = (id, ic, c, ok) => h('button.btn.mode.' + c + (ok ? '' : '.locked'), { click: () => modeSheet(app, id) }, icon(ok ? ic : 'lock'), h('span', t(id)));
      return h('div.hub', h('button.btn.big.play', { click: () => (sv.d.tut ? app.go(worldsScreen(L)) : app.go(battleScreen({ mode: 'level', level: 0 }))) }, h('b', nd ? t('cont') : t('play')), h('small', `${w + 1}-${(L & 3) + 1} · ${tr(WORLDS[w].l[L & 3])}`)),
        h('button.btn.crazy', { click: () => modeSheet(app, 'crazy') }, icon('bolt'), h('span', t('crazy'))), h('div.row', mode('endless', 'inf', 'violet', nd >= 4), mode('daily', 'cal', 'sky', nd >= 2), h('button.btn.mode.mint', { click: open(worldsScreen(L)) }, icon('map'), h('span', t('worlds')))),
        h('div.nav', nav('book', 'heroes', albumScreen(), newH), nav('bakery', 'bakery', bakeryScreen, canBuy), nav('trophy', 'ach', awardsScreen, false))); };
    const nav = (ic, k, scr, dot) => h('button', { click: () => app.go(scr) }, icon(ic), h('span', t(k)), dot ? h('i.dot', '!') : null);
    void today; void ACHIEVEMENTS;
    const this_ = {
      el, music: first ? undefined : 'menu', world: 'view', install() { if (!first && hub) el.replaceChild(top(), el.firstChild); }, enter() { build(); g = liveIsland(app, L); app.audio.intensity(0); app.rig.idle = 1; }, relang: build,
      resize() { const c = app.view.cookie, H = app.hh, W = app.w, pts = []; for (const [dx, dy, dz] of [[-1.9, 0, 1.7], [1.9, 0, 1.7], [-1.9, 0, -2.3], [1.9, 0, -2.3], [0, 1.9, 0]]) pts.push([c.x + dx, dy, c.z + dz]); app.rig.setPoints(pts); if (app.land) { const b = logo.getBoundingClientRect(); app.rig.fit({ x: b.left, y: b.bottom + 6, w: b.width, h: H - b.bottom - 16 }, { landscape: false, noTurn: true, pitch: 0.62, x: c.x, z: c.z }); } else app.rig.fit(first ? { x: W * 0.02, y: H * 0.36, w: W * 0.96, h: H * 0.36 } : { x: W * 0.02, y: logo.getBoundingClientRect().bottom + 34 * app.k, w: W * 0.96, h: Math.max(90, (hub?.offsetTop || H * 0.6) - logo.getBoundingClientRect().bottom - 34 * app.k) }, { landscape: false, noTurn: true, pitch: 0.6, x: c.x, z: c.z }); },
      frame(dt) { talk.frame(dt); if (hub && (talkT -= dt) < 0 && !app.moving) { talkT = 9 + Math.random() * 6; say((lastLine = oneOf([...COOKIE.start, ...COOKIE.cheer], lastLine)), 3.4); } }, leave() { app.view.audio = app.audio; app.rig.idle = 0; void g; },
    }; return this_;
  };
}
