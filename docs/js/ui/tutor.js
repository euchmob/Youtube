// The cookie itself explains the game, once, in the first battles. It never blocks anything and follows what the player does.
import { h, ic, cookiePic, kick, txt } from './dom.js';
import { L, tr } from '../core/lang.js';
import { spots } from './demo.js';
import { tx, tz } from '../sim/board.js';
import { HEROES, DUOS } from '../data/heroes.js';
import { SPELLS } from '../data/meta.js';

// a glove that points at things
export function glove(parent) { const e = h('div.glove', ic('hand')); parent.append(e); return { e, at(x, y, s = 1, a = 1) { e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(3)})`; e.style.opacity = a; }, hide() { e.style.opacity = 0; }, end() { e.remove(); } }; }
const beat = (t) => 0.94 + Math.sin(t * 7) * 0.09;

const SAY = {
  hi: ['happy', ['אני העוגייה האחרונה ביקום! כולם באים לאכול אותי, ורק אתם יכולים לעצור אותם.', 'I am the last cookie in the universe! Everyone is coming to eat me, and only you can stop them.']],
  drag: ['calm', ['גררו את פוקסי מהצד אל המשבצת המסומנת. משם היא רואה הרבה שביל.', 'Drag Foxy from the side to the marked tile. She sees a lot of road from there.']],
  drag2: ['calm', ['יופי! יש זהב לעוד אחת. שימו אותה במקום אחר בשביל.', 'Great! There is gold for one more. Put her at another bend.']],
  wave: ['scared', ['אני שומעת אותם... כשאתם מוכנים, קראו לגל הראשון.', 'I can hear them... Call the first wave when you are ready.']],
  up: ['happy', ['יש מספיק זהב לשדרוג! הקישו על פוקסי.', 'Enough gold for an upgrade! Tap Foxy.']],
  pick: ['happy', ['שני עתידים שונים. כל בחירה פותחת המשך אחר!', 'Two different futures. Each choice opens another path!']],
  ok: ['happy', ['ראיתם איך היא השתנתה? לכל דמות יש 15 צורות, ובכל קרב אפשר לנסות דרך אחרת.', 'See how she changed? Every hero has 15 forms, and every battle can take another road.']],
  turn: ['calm', ['סובבו את האי באצבע, והתקרבו בשתי אצבעות. מתחבאים בו שלושה פירורי זהב!', 'Turn the island with one finger and zoom with two. Three golden crumbs are hiding on it!']],
  weak: ['calm', ['לכל מוב יש חולשה. הקישו על מוב כדי לגלות מה עובד עליו.', 'Every mob has a weakness. Tap one to find out what works on it.']],
  spell: ['happy', ['הכישוף מוכן! גררו אותו אל המובים.', 'Your spell is ready! Drag it onto the mobs.']],
  early: ['calm', ['מרגישים בטוחים? קראו לגל הבא מוקדם, ותקבלו זהב.', 'Feeling safe? Call the next wave early and earn gold.']],
  nap: ['scared', ['הדמות הזאת לא יכולה להילחם! הקישו עליה מהר כדי לשחרר אותה.', 'This hero cannot fight! Tap it quickly to set it free.']],
  air: ['scared', ['הם עפים! רק מי שפוגע באוויר יעצור אותם. פוקסי מעולה בזה.', 'They fly! Only heroes that hit the air can stop them. Foxy is great at it.']],
};

export function tutor(app, scr, o) {
  const S = app.save, d = S.d, F = d.tut, T = app.stage, g = scr.g, run = scr.run, first = run.kind === 'level' && run.L === 0 && !F.first; let step = '', t = 0, rest = first ? 0 : 6, tile = null, H = null, yaw = 0, sp = null, seen = 0; const hero = run.deck.includes('foxy') ? 'foxy' : run.deck[0];
  const text = h('p'), face = h('div.tface'), box = h('div.tut.off', face, h('div.tutb', text, h('button.tutx', { click: () => { if (first && !F.first) { F.first = 1; } done(); } }, L('הבנתי', 'Got it')))), G = glove(scr.el), ring = h('div.tring'); scr.el.append(ring, box);
  const say = (k, tx_) => { const [f, s] = SAY[k]; face.textContent = ''; face.append(cookiePic(f)); txt(text, tx_ || tr(s)); box.classList.remove('off'); scr.el.classList.add('talk'); kick(box, 'in'); app.audio.say?.(1.7, 4, 0.7); };
  const go = (k, x) => { step = k; t = 0; if (SAY[k]) say(k, x); else { box.classList.add('off'); scr.el.classList.remove('talk'); G.hide(); ring.style.opacity = 0; } }, done = () => { if (step && step !== 'wait') F[step] = 1; if (step === 'hi') { T.unfocus(); go('drag'); return; } S.write(); T.slowT = scr.tree ? T.slowT : 1; go(first && !F.first ? 'wait' : ''); rest = 14; };
  const best = () => { const w = g.board.end, l = spots(g, HEROES[hero].range).filter(([c, r]) => Math.abs(tx(c)) < 6 && Math.hypot(tx(c) - w[0], tz(r) - w[1]) > 1.6 && !g.heroes.some((q) => Math.hypot(q.c - c, q.r - r) < 2.5)); return l[0]; }, q3 = [0, 0, 0], at = (x, y, z) => T.R.screen(x, y, z, q3);
  if (first && !g.heroes.length && !g.wave) { const e = g.board.end; go('hi'); T.focus({ x: e[0], z: e[1] }, scr.pad(), 4.2); } else if (first) go('wait');
  scr.more = (q) => {
    if (q.k === 'place') { if (step === 'drag' || step === 'drag2' || step === 'hi') { if (step === 'hi') T.unfocus(); const n = g.heroes.length; if (n < 2 && g.price(hero) <= g.gold) { tile = best(); go('drag2'); } else go(g.wave ? 'wait' : 'wave'); } } else if (q.k === 'wave') { if (step === 'wave' || step === 'drag2' || step === 'early') { F[step] = 1; go(first ? 'wait' : ''); } } else if (q.k === 'upgrade') { if (step === 'up' || step === 'pick') { F.up = 1; go('ok'); T.slowT = 1; } }
    else if (q.k === 'cast' && step === 'spell') { F.spell = 1; S.write(); T.slowT = 1; go(''); rest = 10; } else if (q.k === 'disable' && !F.nap && !step.startsWith('p')) { H = q.h; go('nap'); T.slowT = 0.25; } else if (q.k === 'free' || q.k === 'wake') { if (step === 'nap') { F.nap = 1; S.write(); T.slowT = 1; go(first ? 'wait' : ''); } } else if (q.k === 'spawn' && q.m.def.fly && !F.air && !step && !g.heroes.some((x) => x.kit.air && !x.kit.aura)) { go('air'); }
  };
  scr.each = (dt) => {
    t += dt; if (rest > 0) rest -= dt; const busy = app.panels.length || scr.el.querySelector('.cards') || T.aim; box.classList.toggle('hush', !!busy && step !== 'drag' && step !== 'spell'); let P = null, R = null;
    if (step === 'hi') { if (t > 5.2) { F.hi = 1; T.unfocus(); go('drag'); } } else if (step === 'drag' || step === 'drag2') {
      if (!tile || !g.canPlace(tile[0], tile[1])) tile = best(); const card = scr.hand.find((q) => q.id === hero); if (tile && card) { const a = app.box(card.e), b = at(tx(tile[0]), T.W.y(tx(tile[0]), tz(tile[1])), tz(tile[1])); R = b; const u = (t % 2.1) / 2.1, m = Math.min(1, Math.max(0, (u - 0.2) / 0.5)), e = m * m * (3 - 2 * m), x = a[0] + a[2] / 2, y = a[1] + a[3] / 2; if (!T.aim) P = [x + (b[0] - x) * e, y + (b[1] - y) * e, u > 0.14 && u < 0.76 ? 0.86 : 1, u < 0.08 || u > 0.9 ? 0 : 1]; } if (step === 'drag2' && (g.gold < g.price(hero) || t > 16)) go(g.wave ? 'wait' : 'wave');
    } else if (step === 'wave' || step === 'early') { const a = app.box(scr.ui.go); P = [a[0] + a[2] / 2, a[1] + a[3] * 0.55, beat(t), 1]; if (step === 'early' && (g.phase !== 'build' || t > 9)) done(); } else if (step === 'up') {
      if (scr.tree) { go('pick'); return; } if (!g.heroes.includes(H) || H.path) { go('wait'); return; } const s = T.spot(H, 0.6); P = [s[0], s[1] + 26 * app.k, beat(t), 1]; R = at(H.x, T.W.y(H.x, H.z), H.z); if (t > 14) { T.slowT = 1; F.up = 1; go('wait'); }
    } else if (step === 'pick') { if (!scr.tree) go(H && H.path ? 'ok' : 'up'); } else if (step === 'ok') { if (t > 5.5) { F.first = 1; S.write(); go(''); rest = 9; } }
    else if (step === 'nap') { if (!H || !g.heroes.includes(H) || t > 7 || (H.sleep <= 0 && H.stun <= 0 && !(H.ice > 0) && !(H.web > 0) && !H.lock && t > 1)) { F.nap = 1; T.slowT = 1; go(first && !F.first ? 'wait' : ''); return; } const s = T.spot(H, 0.6); P = [s[0], s[1] + 26 * app.k, beat(t * 1.4), 1]; }
    else if (step === 'turn') { const w = T.R.yaw; if (Math.abs(w - yaw) > 0.45 || T.R.zoomed || t > 13) { F.turn = 1; S.write(); go(''); rest = 12; return; } const a = scr.pad(), cx = (a[0] + app.W - a[1]) / 2, u = (t % 2.4) / 2.4; if (u < 0.86) P = [cx + Math.sin((u / 0.86) * Math.PI * 2 - Math.PI / 2) * 90 * app.k, app.H * 0.5, 1, Math.min(1, u * 9, (0.86 - u) * 9)]; }
    else if (step === 'weak') { if (scr.ui.mob.classList.contains('show') && t > 0.6) { F.weak = 1; S.write(); go(''); rest = 12; return; } const m = g.mobs.find((x) => !x.dead && !x.boss && x.d > 1.5 && !(x.def.hide && !x.shown)); if (!m || t > 12) { if (t > 12) F.weak = 1; go(''); rest = 6; return; } const b = at(m.x, T.W.y(m.x, m.z) + 0.3, m.z); P = [b[0], b[1], beat(t), 1]; }
    else if (step === 'spell') { const a = app.box(scr.ui.ops.querySelectorAll('.sp')[run.mag.indexOf(sp)] || scr.ui.ops), m = crowd(); if (m && !T.aim) { const b = at(m.x, T.W.y(m.x, m.z), m.z), u = (t % 2) / 2, k = Math.min(1, Math.max(0, (u - 0.2) / 0.5)), e = k * k * (3 - 2 * k), x = a[0] + a[2] / 2, y = a[1] + a[3] / 2; R = b; P = [x + (b[0] - x) * e, y + (b[1] - y) * e, u > 0.14 && u < 0.76 ? 0.86 : 1, u < 0.08 || u > 0.9 ? 0 : 1]; } if (!m || t > 12) { if (t > 12) F.spell = 1; T.slowT = 1; go(''); rest = 8; } }
    else if (step === 'air') { if (t > 6) done(); } else if (step === 'wait') { const f = g.heroes.find((q) => !q.path); if (f && t > 1 && !busy && !scr.tree && g.gold >= Math.min(g.upPrice(f, 'L'), g.upPrice(f, 'R'))) { H = f; go('up', f.id === 'foxy' ? null : L(`יש מספיק זהב לשדרוג! הקישו על ${tr(HEROES[f.id].n)}.`, `Enough gold for an upgrade! Tap ${tr(HEROES[f.id].n)}.`)); if (g.phase === 'wave') T.slowT = 0.3; } else if (g.wave > 3) { F.first = 1; go(''); rest = 4; } }
    else if (!step && rest <= 0 && !busy && !scr.tree && g.phase !== 'over') {
      if (!F.turn && g.wave >= 2) { yaw = T.R.yaw; go('turn'); } else if (!F.spell && g.phase === 'wave' && (sp = run.mag.find((s) => SPELLS[s].aim && g.spellCd[s] <= 0)) && crowd()) { go('spell'); T.slowT = 0.35; } else if (!F.weak && g.phase === 'wave' && g.wave >= 3 && g.mobs.length > 2) go('weak'); else if (!F.early && g.phase === 'build' && g.wait > 8 && g.wave >= 4 && g.lives >= g.maxLives * 0.7) go('early');
      else if (!F.duo && g.phase === 'build' && g.heroes.length > 3 && seen !== g.wave) { seen = g.wave; const D = DUOS.find((x) => !d.duos[x.id] && g.heroes.some((q) => q.id === x.a) && g.heroes.some((q) => q.id === x.b)); if (D) { F.duo = 1; step = 'tell'; t = 0; SAY.tell = ['happy', ['', '']]; say('tell', L(`שמעתי ש${tr(HEROES[D.a].n)} ו${tr(HEROES[D.b].n)} עושים משהו מיוחד כשהם עומדים צמוד...`, `I heard ${tr(HEROES[D.a].n)} and ${tr(HEROES[D.b].n)} do something special side by side...`)); } }
    } else if (step === 'tell' && t > 7) { go(''); rest = 20; }
    if (P && !busy) G.at(...P); else G.hide(); if (R && !busy) { ring.style.transform = `translate(${R[0].toFixed(1)}px,${R[1].toFixed(1)}px)`; ring.style.opacity = 1; } else ring.style.opacity = 0;
  };
  // the thickest part of the crowd
  const crowd = () => { let b = null, n = 1; for (const m of g.mobs) { if (m.dead || m.d < 2) continue; let k = 0; for (const q of g.mobs) if (!q.dead && Math.hypot(q.x - m.x, q.z - m.z) < 1.3) k++; if (k > n) { n = k; b = m; } } return n >= 3 ? b : null; };
  void o; scr.guide = { get step() { return step; } };
}

// one thing worth a look on a menu: the cookie says it, the glove points at it, and any touch sends both away
export function pointAt(app, scr, el, face, text, cls = '') {
  const box = h('div.tut.in' + cls, h('div.tface', cookiePic(face)), h('div.tutb', h('p', text))), G = glove(scr.el), old = scr.frame; scr.el.append(box); app.audio.say?.(1.7, 4, 0.7); let t = 0, off = 0;
  const end = () => { if (off) return; off = 1; box.classList.add('off'); G.end(); setTimeout(() => box.remove(), 250); removeEventListener('pointerdown', end, true); scr.frame = old; }; setTimeout(() => addEventListener('pointerdown', end, true), 500);
  scr.frame = (dt) => { old?.(dt); t += dt; if (app.scr !== scr) return end(); const a = app.box(el); G.at(a[0] + a[2] * 0.5, a[1] + a[3] * 0.62, beat(t), app.panels.length ? 0 : 1); }; return end;
}
