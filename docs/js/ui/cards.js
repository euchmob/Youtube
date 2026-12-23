// Chaos cards: three (sometimes four) fly in and turn over, one stays for the rest of the game.
import { h, ic, line, clear, wait, scroller } from './dom.js';
import { L, tr } from '../core/lang.js';
import { CARD } from '../data/cards.js';
import { nextCards } from '../core/run.js';

export const RARE = [['רגיל', 'Common'], ['נדיר', 'Rare'], ['אגדי', 'Legendary']], TAG = { build: ['🧩', 'בנייה', 'Build'], power: ['💪', 'כוח', 'Power'], gold: ['🪙', 'זהב', 'Gold'], safe: ['🛡️', 'הגנה', 'Safety'], control: ['🧊', 'שליטה', 'Control'], magic: ['🪄', 'קסם', 'Magic'], chaos: ['🌀', 'כאוס', 'Chaos'] };
export function cardFace(id, o = {}) { const c = CARD[id], t = TAG[c.tag]; return h('div.cface.r' + c.r + (o.cls ? '.' + o.cls : ''), h('span.rays'), h('span.rar', tr(RARE[c.r])), h('span.emo', h('i', c.ic)), h('b', tr(c.n)), h('p', tr(c.d)), h('span.tg', t[0] + ' ', L(t[1], t[2])), o.n > 1 ? h('span.cnt.num', '×' + o.n) : null); }

export function pickCards(app, scr, { g, run, first, duel }) {
  return new Promise((done) => {
    const T = app.stage, row = h('div.crow'), left = h('span.num'), again = h('button.btn.violet.sm.reroll', { click: () => { if (run.rolls <= 0 || lock) return; run.rolls--; run.roll++; app.audio.play('roll'); deal(); } }, ic('dice'), L('להחליף קלפים', 'New cards'), left), eye = h('button.rb.cream.eye', { click: () => { el.classList.toggle('lookmap'); app.audio.play('tick'); } }, line('eye')); let lock = 1;
    const el = h('div.cards' + (duel ? '.quick' : ''), h('div.ctop', h('h2', first ? L('קלף פתיחה', 'Opening card') : L('בחרו קלף אחד', 'Choose one card')), h('p', first ? L('הוא נשאר עד סוף המשחק', 'It stays until the end of the game') : L(`גל ${g.wave} מאחוריכם. הבונוס נשאר עד סוף המשחק`, `Wave ${g.wave} is behind you. The bonus lasts until the end`))), row, h('div.cbot', again, eye));
    const deal = async () => {
      lock = 1; left.textContent = String(run.rolls); again.classList.toggle('hide', run.rolls <= 0); clear(row); const ids = nextCards(g, run); row.style.setProperty('--n', ids.length); row.classList.toggle('four', ids.length > 3); const S = ids.map((id, i) => { const e = h('button.ccard.r' + CARD[id].r, { 'data-quiet': 1, style: { '--i': i }, click: () => take(id, e) }, h('span.flip', h('span.back'), cardFace(id))); return e; }); row.append(...S); app.audio.play('card', { vol: 0.7 }); await wait(0.35); for (let i = 0; i < S.length; i++) { S[i].classList.add('open'); const r = CARD[ids[i]].r; app.audio.play(r === 2 ? 'reveal' : 'cardpick', { vol: r === 2 ? 0.9 : 0.45, rate: 1 + i * 0.08 }); await wait(r === 2 ? 0.34 : 0.15); } lock = 0;
    };
    const take = async (id, e) => { if (lock || el.classList.contains('lookmap')) return; lock = 1; app.audio.play('buy'); app.audio.play('twinkle', { vol: 0.7 }); e.classList.add('mine'); for (const q of row.children) if (q !== e) q.classList.add('gone'); await wait(0.62); el.classList.add('bye'); T.slowT = 1; done(id); await wait(0.25); el.remove(); };
    scr.el.append(el); if (!duel) T.slowT = 0; deal();
  });
}
// the cards of this game so far
export function cardList(app, g) { const by = {}; for (const c of g.cards) by[c] = (by[c] || 0) + 1; const T = app.stage, was = T.paused; T.paused = g.mode !== 'duel'; const box = scroller(h('div.clist', Object.keys(by).map((id) => cardFace(id, { cls: 'sm', n: by[id] }))), 'x'), p = app.open({ el: h('div.paper.clbox', h('div.hd', h('h2', L('הקלפים שלי', 'My cards')), h('button.rb.red', { click: () => app.close(p) }, line('x'))), box), close: () => { T.paused = was; } }); }
