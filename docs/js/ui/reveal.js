// A crate falls from the sky, you hammer it open, and a new friend jumps out.
import { h, icon, kick, clear } from './dom.js';
import { t, tr, oneOf } from '../data/strings.js';
import { HEROES, SYNERGIES } from '../data/heroes.js';
import { PITCH, worldsScreen } from './worlds.js';
import { battleScreen } from './battle.js';

export function revealScreen(k, L) {
  return (app) => {
    const H = HEROES[k], st = app.stage, txt = h('div.rvt'), btns = h('div.rvb'), pad = h('div.grow.rvpad'), rays = h('div.rays', { style: { '--c': H.col } }), el = h('div.scr.reveal', rays, txt, pad, btns); let hits = 0, open = false;
    const info = () => {
      const duo = SYNERGIES.find((s) => s.a === k || s.b === k); clear(txt).append(h('small', t('joined')), h('div.ttl.popin', tr(H.n))); clear(btns).append(h('div.panel.rvi', h('p', tr(H.d)), h('div.quote', '“' + tr(oneOf(H.q)) + '”'), duo ? h('div.duo', app.pic(duo.a, { size: 128 }), icon('heart'), app.pic(duo.b, { size: 128 }), h('span', h('b', tr(duo.n)), ' ', tr(duo.d))) : null), h('button.btn.big.wide.green', { click: () => { app.audio.play('tap'); app.go(app.save.open(L + 1) && L < 23 ? battleScreen({ mode: 'level', level: L + 1 }) : worldsScreen(L)); } }, icon('play', 'flip'), t('nextLv')), h('button.btn.wide.violet', { click: () => app.go(worldsScreen(Math.min(23, L + 1))) }, icon('map'), t('toMap')));
      btns.classList.add('up');
    };
    const hit = () => {
      const C = st.crate; if (!C || open || !C.landed) return; hits++; C.act = 1; app.audio.play(hits < 3 ? 'thud' : 'chest', { rate: 0.9 + hits * 0.12 }); app.rig.shake(0.3 + hits * 0.16); st.fx.crumbs(0, 0.7, 0.4, 8 + hits * 4, '#d9954a', 3, 1); st.rays = hits * 0.22; kick(txt.firstChild, 'bump');
      if (hits >= 3) { open = true; C.opening = 1; C.age = 0; app.audio.duck(0.3, 0.6); setTimeout(() => { if (app.scr?.el !== el) return; app.eng.flash = 1.3; app.eng.flashCol = [1, 1, 1]; st.rays = 1; st.show(k, { jump: 1, quiet: 1 }); st.fx.confetti(0, 1.2, 0, 90, 6); st.fx.explosion(0, 0.6, 0, 1.4, { clean: 1, c: H.col }); app.audio.play('reveal'); app.eng.shock(0, 0.8, 0, 1.2); el.classList.add('done'); info(); setTimeout(() => app.audio.say(PITCH[k], 4, app.save.d.set.voice), 700); }, 520); }
    };
    return { el, world: 'stage', music: 'menu', enter() { st.open(L >> 2, { rayCol: H.col }); st.crate = { act: 0, open: 0, age: 0, in: -0.45, onland: () => app.audio.play('land', { vol: 0.9 }) }; st.rays = 0; txt.append(h('div.ttl', t('crateT')), h('p', t('crateS'))); el.style.pointerEvents = 'auto'; el.addEventListener('pointerdown', (e) => { if (e.target.closest?.('button')) return; app.audio.unlock(); hit(); }); this.key = (e) => { if (e.key === ' ' || e.key === 'Enter') hit(); }; addEventListener('keydown', this.key); }, resize() { const W = app.w, H0 = app.hh; if (app.land) st.fit({ x: W * 0.04, y: H0 * 0.2, w: W * 0.44, h: H0 * 0.72 }); else st.fit({ x: W * 0.12, y: H0 * 0.2, w: W * 0.76, h: H0 * 0.36 }); }, leave() { removeEventListener('keydown', this.key); st.crate = null; } };
  };
}
