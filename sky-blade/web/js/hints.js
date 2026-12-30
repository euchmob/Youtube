// Small lessons, each shown once and only when it is useful.
import { icon } from './icons.js';
import { SKILLS, SPELLS, levelOf, levelCost } from './data.js';
const k = s => `<kbd>${s}</kbd>`, i = (n, o) => `<span class="ki">${icon(n, o)}</span>`;
/** id, longest time on screen, when it is worth showing, when it has been learned, text for touch / keys / pad */
const L = [
  ['heal', 16, (S, P) => P.hp < P.hpMax * .42 && S.d.flask.r > 0, (S, P) => S.d.flask.r < (S.hv.r ?? 99), [`${i('flaskR')} לגימה מטל השחר מחזירה חיים`, `${k('R')} לגימה מטל השחר מחזירה חיים`, `${k('▼')} לגימה מטל השחר מחזירה חיים`]],
  ['bud', 14, (S, P) => S.f.sh1 && !S.G.danger && S.G.pop.buds.some(b => !b.lit && b.d < 26), S => S.d.buds.length > (S.hv.nb ?? 99), ['עמוד האור הדק הוא ניצן סגור. נגיעה פותחת אותו, ולידו נחים, מתרפאים ועולים דרגה', 'עמוד האור הדק הוא ניצן סגור. נגיעה פותחת אותו, ולידו נחים, מתרפאים ועולים דרגה', 'עמוד האור הדק הוא ניצן סגור. נגיעה פותחת אותו, ולידו נחים, מתרפאים ועולים דרגה']],
  ['move', 30, () => true, S => S.hv.go > 9, ['גוררים בצד שמאל של המסך כדי ללכת, ובצד ימין כדי להסתכל', `${k('W')}${k('A')}${k('S')}${k('D')} הליכה. גוררים עם העכבר כדי להסתכל`, 'ידית שמאלית: הליכה. ידית ימנית: מבט']],
  ['run', 14, S => S.hv.go > 34 && !S.G.danger, (S, P) => P.sprint, [`גוררים את האגודל עד הסוף, או מחזיקים ${i('dodge')}, כדי לרוץ`, `מחזיקים ${k('Shift')} כדי לרוץ`, `מחזיקים ${k('B')} כדי לרוץ`]],
  ['atk', 22, (S, P) => S.foe < 13, (S, P) => P.lastAtk > 0, [`${i('light')} מכה מהירה`, `${k('J')} מכה מהירה`, `${k('RB')} מכה מהירה`]],
  ['dodge', 18, (S, P) => S.f.h_atk && S.foe < 9 && S.G.danger, (S, P) => (P.rolled ?? -9) > 0, [`${i('dodge')} גלגול. מתחמקים ברגע המכה, לא לפניה`, `${k('רווח')} גלגול. מתחמקים ברגע המכה, לא לפניה`, `${k('B')} גלגול. מתחמקים ברגע המכה, לא לפניה`]],
  ['lock', 14, (S, P) => S.f.h_dodge && S.foe < 13 && S.G.danger, (S, P) => !!P.lock, [`${i('lock')} נועל את המבט על אויב. החלקה בצד ימין עוברת לאויב אחר`, `${k('Q')} נועל את המבט על אויב`, `${k('R3')} נועל את המבט על אויב`]],
  ['heavy', 14, (S, P) => S.f.h_lock && S.foe < 9 && S.G.danger, (S, P) => S.G.inp.held.heavy || P.charge > 0, [`${i('heavy')} מכה כבדה. החזקה ארוכה טוענת אותה, ושוברת יציבה`, `${k('K')} מכה כבדה. החזקה ארוכה טוענת אותה`, `${k('RT')} מכה כבדה. החזקה ארוכה טוענת אותה`]],
  ['guard', 14, (S, P) => S.f.h_heavy && P.shield && S.foe < 9 && S.G.danger, (S, P) => P.guarding, [`${i('guard')} חסימה. הרמת המגן ברגע המכה הודפת אותה, ואז ${i('light')} למכה קטלנית`, `${k('L')} חסימה. הרמת המגן ברגע המכה הודפת אותה, ואז ${k('J')} למכה קטלנית`, `${k('LB')} חסימה. הרמת המגן ברגע המכה הודפת אותה`]],
  ['skill', 14, (S, P) => S.f.h_heavy && S.foe < 12 && P.fp > 14, (S, P) => S.G.inp.held.skill, [`${i('skill')} היכולת של הנשק`, `${k('U')} היכולת של הנשק`, `${k('LT')} היכולת של הנשק`], (S, P) => SKILLS[P.W.skill]?.[0]],
  ['spell', 14, (S, P) => S.f.h_skill && P.spell && S.foe < 18 && P.fp >= (SPELLS[P.spell]?.fp || 99), (S, P) => S.G.inp.held.spell, [`${i('spell')} הכישוף הנוכחי. ${i('swap')} למעלה מחליף`, `${k('I')} הכישוף הנוכחי. ${k('2')} מחליף`, `${k('X')} הכישוף הנוכחי`], (S, P) => SPELLS[P.spell]?.n],
  ['ride', 26, (S, P) => S.f.hind && !S.G.danger && !S.G.noRide() && !P.mount, (S, P) => !!P.mount, [`${i('ride')} לקרוא לאיילת ולרכוב. ${i('jump')} קפיצה כפולה`, `${k('H')} לקרוא לאיילת ולרכוב. ${k('F')} קפיצה כפולה`, `${k('L3')} לקרוא לאיילת ולרכוב`]],
  ['deep', 16, (S, P) => S.f.hind && !P.mount && P.deepN > 30 && !S.G.noRide(), (S, P) => !!P.mount && P.level > .9, [`עמוק מדי להליכה. ${i('ride')} האיילת חוצה מים כאלה`, `עמוק מדי להליכה. ${k('H')} האיילת חוצה מים כאלה`, `עמוק מדי להליכה. ${k('L3')} האיילת חוצה מים כאלה`]],
  ['level', 11, (S, P) => S.d.buds.length && S.d.sparks >= levelCost(levelOf(S.d.attr)) && !S.G.danger, S => S.hv.lv !== undefined && levelOf(S.d.attr) > S.hv.lv, ['יש מספיק ניצוצות לדרגה. נחים ליד ניצן כדי לעלות', 'יש מספיק ניצוצות לדרגה. נחים ליד ניצן כדי לעלות', 'יש מספיק ניצוצות לדרגה. נחים ליד ניצן כדי לעלות']],
  ['map', 11, (S, P) => S.d.buds.length > 1 && S.f.h_ride && !S.G.danger, S => false, [`${i('map')} המפה. כשאין אויבים קרובים אפשר לנסוע ממנה לכל ניצן שנפתח`, `${k('M')} המפה. כשאין אויבים קרובים אפשר לנסוע ממנה לכל ניצן שנפתח`, `${k('Select')} המפה`]],
];
/** which lesson belongs on screen now. called four times a second */
export function hintFor(S) {
  const G = S.G, P = G.pl, f = S.f, h = S.hv ||= { go: 0, t: 0 }; if (h.px !== undefined) { const D = Math.hypot(P.pos.x - h.px, P.pos.z - h.pz); if (D < 6) h.go += D; } h.px = P.pos.x; h.pz = P.pos.z; S.foe = 99; for (const q of G.foes) if (!q.dead && q.ready && !q.sleeping) S.foe = Math.min(S.foe, q.dist(P.pos)); if (!f.woke || G.boss && !['heal', 'dodge', 'atk', 'lock', 'guard', 'heavy'].includes(h.cur?.[0]) && P.hp > P.hpMax * .42) return null;
  if (h.cur) { const [id, max, , ok] = h.cur; h.t += .25; if (ok(S, P) || h.t > max) { f['h_' + id] = 1; h.cur = null; h.gap = 1.2; return null; } return h.out; } if ((h.gap = (h.gap || 0) - .25) > 0) return null;
  for (const e of L) { const [id, , on, ok, tx, name] = e; if (f['h_' + id] || !on(S, P)) continue; if (id !== 'heal' && id !== 'level' && id !== 'bud' && ok(S, P)) { f['h_' + id] = 1; continue; } h.cur = e; h.t = 0; h.r = S.d.flask.r; h.lv = levelOf(S.d.attr); h.nb = S.d.buds.length; const m = { touch: 0, keys: 1, pad: 2 }[G.inp.mode] || 0, n = name?.(S, P); return h.out = { html: tx[m] + (n ? `: ${n}` : '') }; } return null;
}
