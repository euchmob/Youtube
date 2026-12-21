// The end of the story: everybody dances around the cookie.
import { h, icon } from './dom.js';
import { t, tr, S } from '../data/strings.js';
import { HERO_IDS } from '../data/heroes.js';
import { Game } from '../sim/game.js';
import { TAU } from '../core/util.js';
import { homeScreen } from './home.js';
import { bubbles } from './bubble.js';

export function endingScreen(app) {
  const el = h('div.scr.ending'), talk = bubbles(app); let next = 0.4, T = 0, i = 0;
  return { el, world: 'view', music: 'menu',
    enter() {
      const v = app.view, g = new Game({ level: 0, deck: HERO_IDS, seed: 4 }); v.audio = null; v.load(g, 0); g.phase = 'show'; g.gold = 1e6; const [ex, er] = g.map.end, spots = []; for (let r = 0; r < 13; r++) for (let c = 0; c < 8; c++) if (g.canPlace(c, r) && !(r > er && Math.abs(c - ex) < 1.5)) spots.push([Math.hypot(c - ex, r - er), c, r]); spots.sort((a, b) => a[0] - b[0]); HERO_IDS.forEach((k, j) => { const s = spots[j]; if (!s) return; const q = g.place(k, s[1], s[2], true); if (q) { q.age = 9; for (let n = 0; n < 3; n++) g.upgrade(q, 1 + (j % 2)); } }); g.ev.length = 0; v.after = () => { g.lives = g.maxLives; v.cookie.cheer = 2; }; v.hooks.event = null; app.save.d.ending = 1; app.save.write();
      el.append(talk.el, h('div.head', h('div.ttl', { style: 'text-align:center;font-size:3.6rem' }, t('theEnd'))), h('div.grow'), h('div.panel.endp', h('p', t('theEndS')), h('button.btn.big.wide.gold', { click: () => app.go(homeScreen()) }, icon('heart'), t('go')))); app.audio.intensity(0); app.rig.idle = 1;
    },
    resize() { const c = app.view.cookie, W = app.w, H = app.hh, p = []; for (let a = 0; a < 8; a++) p.push([c.x + Math.cos((a / 8) * TAU) * 2.7, 0, c.z + Math.sin((a / 8) * TAU) * 2.7 - 0.6]); p.push([c.x, 2, c.z]); if (app.land) { p.length = 0; for (const q of app.view.game.heroes) p.push([q.x, 0, q.z + 0.5], [q.x, 1.6, q.z]); } app.rig.setPoints(p); app.rig.fit(app.land ? { x: W * 0.05, y: H * 0.17, w: W * 0.9, h: H * 0.54 } : { x: W * 0.02, y: H * 0.22, w: W * 0.96, h: H * 0.54 }, { landscape: false, noTurn: true, pitch: 0.62, x: app.land ? 0 : c.x, z: c.z - (app.land ? 1.5 : 0) }); },
    frame(dt) { talk.frame(dt); T += dt; next -= dt; const v = app.view, fx = v.fx, c = v.cookie; if (next < 0) { next = 0.55; const x = c.x + Math.random() * 7 - 3.5, z = c.z - Math.random() * 5; fx.explosion(x, 2.6, z, 0.7, { clean: 1, c: ['#ff5ac0', '#5ad8ff', '#ffe14a', '#7dff8a'][i++ % 4] }); fx.confetti(x, 1.8, z, 26, 4); app.audio.play('firework', { vol: 0.35, rate: 0.9 + Math.random() * 0.4 }); for (const q of v.game.heroes) if (Math.random() < 0.3) q.atk = 0; } if (T > 1.4) { T = -5; const L = S.endL; talk.say(tr(L[(i / 4 | 0) % L.length]), () => [c.x, 1.55, c.z], 3.6); app.audio.say(1.75, 5, app.save.d.set.voice ? 0.8 : 0); } }, leave() { app.view.audio = app.audio; app.rig.idle = 0; } };
}
