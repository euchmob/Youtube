// Test bench: real game core with a stub interface. window.T drives it from outside.
import { V } from './core.js';
import { loadAnims } from './rig.js';
import { loadArms } from './arms.js';
import { Game } from './game.js';
import { Save, fresh } from './save.js';
import { Input } from './input.js';
import { makeFoe } from './enemy.js';
import { WEAPONS } from './data.js';
export default async function ({ g, st }) {
  const Q = new URLSearchParams(location.search), stub = new Proxy({}, { get: (t, k) => k === 'fade' ? async () => { } : () => { } }); await Promise.all([loadArms(), loadAnims('assets/anim/base.json', 'assets/anim/moves.json')]);
  const save = new Save(); save.d = fresh(Q.get('cls') || 'oath', Q.get('sex') || 'm'); const w = Q.get('w'); if (w) { save.d.weapons[w] = +(Q.get('lvl') || 0); save.d.eq.w[0] = w; save.d.eq.wi = 0; } if (Q.get('armor')) save.d.eq.armor = Q.get('armor'); if (Q.get('sp')) save.d.eq.spells = Q.get('sp').split('.'); save.d.flags.hind = 1; if (Q.get('big')) for (const k in save.d.attr) save.d.attr[k] = 40;
  const G = window.G = new Game(g, st, { inp: new Input(document.querySelector('canvas')), ui: stub, au: stub, save }); const [x, z] = (Q.get('p') || '0,45').split(',').map(Number); if (Q.get('void')) { const { Void } = await import('./void.js'); st.vd = new Void(st); await st.vd.enter(G); } await G.pl.dress(); G.pl.stats(true); G.warp(x, z, +(Q.get('yaw') || 180) * Math.PI / 180);
  const foes = (Q.get('foe') || '').split(',').filter(Boolean); for (let i = 0; i < foes.length; i++) { const [k, d, vi] = foes[i].split(':'), a = G.pl.yaw + (i - (foes.length - 1) / 2) * .5, D = +(d || 5); const mod = await import('./enemy.js'); let f; if (mod.KINDS[k]) f = makeFoe(G, k, { x: x + Math.sin(a) * D, z: z + Math.cos(a) * D, yaw: a + Math.PI, vi: +(vi || 0), y: G.pl.pos.y + 3, land: Q.get('land') || 'r1' }); else { const b = await import('./bosses.js'); f = b.makeBoss(G, k, { x: x + Math.sin(a) * D, z: z + Math.cos(a) * D, yaw: a + Math.PI, y: G.pl.pos.y + 3 }); } await f.build(); G.foes.push(f); if (Q.get('dummy')) { f.sense = () => { }; } if (Q.get('hp')) f.hp = f.hpMax = +Q.get('hp'); }
  if (Q.get('god')) G.god = true; G.pl.rig.g = g;
  const step = (dt) => { G.update(dt); const u = G.time; };
  const T = window.T = { G, step, run(sec, fps = 30, press = []) { const n = Math.round(sec * fps); for (let i = 0; i < n; i++) { const t = i / fps; for (const p of press) { if (!p.done && t >= p.t) { p.done = true; if (p.a) { p.up ? G.inp.release(p.a) : (G.inp.press(p.a), p.tap && setTimeout(() => { }, 0)); if (p.tap) press.push({ t: t + (p.len || .08), a: p.a, up: true }); } if (p.f) p.f(G); } } step(1 / fps); } }, v: null, draw() { if (T.v) { const [a, d, h, t] = T.v, o = T.tg?.pos || G.pl.pos, y = (T.va ?? (T.tg?.yaw ?? G.pl.yaw)) + a; g.cam.position.set(o.x + Math.sin(y) * d, o.y + h, o.z + Math.cos(y) * d); g.cam.lookAt(o.x, o.y + t, o.z); g.cam.updateMatrixWorld(true); } g.render(.016, G.time); }, move(x, y) { G.inp.stick = null; T.mv = [x, y]; } };
  const iu = G.inp.update.bind(G.inp); G.inp.update = dt => { iu(dt); if (T.mv) { G.inp.move.x = T.mv[0]; G.inp.move.y = T.mv[1]; } };
  window.extra = () => { };
}
