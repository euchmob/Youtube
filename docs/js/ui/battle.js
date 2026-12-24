// The battle: heroes on the right, tools on the left, the island between them.
import { h, ic, setIc, line, heroPic, mobPic, wait, kick, nudge, clear, txt, pointer, load } from './dom.js';
import { L, lang, num, tr } from '../core/lang.js';
import { HEROES, KINDS, KIND_IDS, DUOS, NODES } from '../data/heroes.js';
import { MOBS, TRAITS, AFFIX } from '../data/mobs.js';
import { SPELLS } from '../data/meta.js';
import { CARD } from '../data/cards.js';
import { apply } from '../core/acts.js';
import { EARLY } from '../sim/game.js';
import { gameOf, worldOf, landSeed, nameOfRun, nextCards, whoComes, settle } from '../core/run.js';
import { treePanel } from './upgrade.js';
import { pickCards, cardList } from './cards.js';
import { clamp } from '../core/util.js';
import { when } from '../view/fingers.js';
import { tutor } from './tutor.js';

export const KIC = { sharp: 'sharp', smash: 'smash', fire: 'flame', ice: 'snow', shock: 'bolt', poison: 'drop', magic: 'magic' };
export const weakTo = (id) => { const m = MOBS[id], v = KIND_IDS.map((k) => [k, (m.res[k] ?? 1) * (1 - (m.armor || 0) * ({ sharp: 1, smash: 0.6, ice: 0.6, fire: 0.45, shock: 0.2 }[k] || 0))]); return v.filter((q) => (m.res[q[0]] ?? 1) > 1.15).sort((a, b) => b[1] - a[1]).map((q) => q[0]); };
export const toughTo = (id) => { const m = MOBS[id]; return KIND_IDS.filter((k) => (m.res[k] ?? 1) < 0.65 || (k === 'sharp' && (m.armor || 0) >= 0.35)); };
const SP = { meteor: 'flame', freeze: 'snow' };
export const spellPic = (id, cls = '') => h('i.ic.em' + (cls ? '.' + cls : ''), SPELLS[id].ic);

export const battleScreen = (run, o = {}) => (app) => {
  const S = app.save, d = S.d, T = app.stage, duel = o.duel || null, g = o.game || gameOf(run), w = worldOf(run), song = duel ? 'duel' : 'w' + w, scr = { heavy: true, music: song, g, run, ready: o.ready ? 1 : 0 }, ui = {}, was = {}; let sel = null, tree = null, over = false, asked = -1, cardTm = null; scr.tip = o.tip;
  const act = (scr.act = (a) => (duel ? duel.M.act(a) : apply(g, a)));

  // ---- setting up ---------------------------------------------------------------------------------------------
  scr.load = async (step) => {
    const ready = o.ready && T.W && T.landOf === landSeed(run) + '/' + w; app.audio.prepare(song); app.audio.prepare('boss'); const heroes = [...new Set([...run.deck, ...(o.heroes || [])])]; load('cookie', ...run.deck.map((id) => 'h-' + id));
    const all = [...heroes, ...whoComes(g, Math.min(g.wave + 10, g.last || 1e9))]; if (ready) { T.bind(g); T.mute(false); } else { await T.open({ game: g, w, seed: landSeed(run), heroes }, (f) => step(f * 0.8)); T.landOf = landSeed(run) + '/' + w; } await T.prep(all, (f) => step(0.8 + f * 0.2)); step(1);
    app.pace.round(); T.speed = duel ? 1 : d.set.speed || 1; T.R.auto = 0; T.free = true; T.paused = false; T.slow = T.slowT = 1; app.options(); g.auto = d.set.auto !== 0 || !!duel; T.tick = duel ? (n) => duel.tick(n) : null;
  };
  // the pictures of what comes later arrive while playing
  const ahead = () => { const ids = whoComes(g, Math.min(g.wave + 3, g.last || 1e9)).slice(-14); T.A.need(ids, () => {}).then(() => { if (app.scr === scr) T.e.warm(ids); }).catch(() => {}); };

  // ---- the hand -----------------------------------------------------------------------------------------------
  const heroCard = (id, i) => { const H = HEROES[id], price = h('span.num'), e = h('button.hc', { 'data-quiet': 1, style: { '--c': H.col }, 'aria-label': tr(H.n) }, h('i.fill'), heroPic(id), h('i.kd', ic(KIC[H.k])), h('b.pr', ic('coins'), price)); const q = { id, e, price, i, p: -1 }; grab(e, { kind: 'hero', id }, q); return q; };
  const spell = (id) => { const P = SPELLS[id], cd = h('span.num'), e = h('button.sp', { 'data-quiet': 1, style: { '--c': P.col }, 'aria-label': tr(P.n) }, h('i.ring'), spellPic(id), cd), q = { id, e, cd, v: -1 }; grab(e, { kind: 'spell', id }, q); return q; };
  // a card can be dragged onto the island, or tapped first and placed second
  function grab(e, a, q) {
    let p = null; const col = () => (a.kind === 'hero' ? ui.hand : ui.ops);
    e.addEventListener('pointerdown', (ev) => { if (over || p) return; ev.preventDefault(); p = { id: ev.pointerId, at: pointer(ev), drag: 0, t: when(ev), mouse: ev.pointerType === 'mouse' }; try { e.setPointerCapture(ev.pointerId); } catch { /* a made-up pointer */ } app.audio.play('tap', { vol: 0.6 }); e.classList.add('dn'); });
    e.addEventListener('pointermove', (ev) => { if (!p || ev.pointerId !== p.id) return; const [x, y] = pointer(ev); if (!p.drag) { if (T.hand.two || (Math.hypot(x - p.at[0], y - p.at[1]) > 8 && T.hand.mate(p.t))) { p = null; e.classList.remove('dn'); return; } if (Math.hypot(x - p.at[0], y - p.at[1]) < 11) return; if (!can(a, q)) { p = null; e.classList.remove('dn'); return; } if (a.kind === 'spell' && !SPELLS[a.id].aim) return; p.drag = 1; unselect(); shutTree(); T.startAim({ ...a, drag: 1 }); scr.el.classList.add('aiming'); e.classList.add('up'); tip(null); } const B = app.box(col()), home = a.kind === 'hero' ? x > B[0] - 6 : x < B[0] + B[2] + 6; T.aimAt(x, home ? -9e3 : y, p.mouse ? 0 : 46 * app.k); });
    const up = (ev) => { if (!p || ev.pointerId !== p.id) return; const D = p.drag, bad = ev.type === 'pointercancel' || (!D && T.hand.two); p = null; e.classList.remove('dn', 'up'); if (D) { const A = T.aim; scr.el.classList.remove('aiming'); if (A && A.ok && !bad) drop(A); else if (A && !bad) app.audio.play('puff', { vol: 0.4 }); T.endAim(); return; } if (!bad) pick(a, q); }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
  }
  const can = (a, q) => { if (a.kind === 'spell') { if (g.spellCd[a.id] <= 0) return true; kick(q.e, 'no'); app.audio.play('error', { vol: 0.5 }); return false; } const p = g.price(a.id); if (p <= g.gold) return true; kick(q.e, 'no'); kick(ui.gold, 'no'); app.audio.play('error', { vol: 0.6 }); hint(L(`חסר עוד ${num(p - g.gold)} זהב`, `${num(p - g.gold)} more gold needed`)); return false; };
  function pick(a, q) { if (sel === q) { unselect(); return; } if (a.kind === 'spell' && !SPELLS[a.id].aim) { if (can(a, q)) { act(['c', a.id, 0, 0]); kick(q.e, 'used'); } return; } unselect(); shutTree(); sel = q; q.e.classList.add('sel'); tip(a); if (a.kind === 'spell' ? g.spellCd[a.id] <= 0 : g.price(a.id) <= g.gold) { T.startAim({ ...a }); scr.el.classList.add('armed'); } else can(a, q); }
  function unselect() { if (!sel) return; sel.e.classList.remove('sel'); sel = null; tip(null); T.endAim(); scr.el.classList.remove('armed'); }
  function drop(A) {
    if (A.kind === 'hero') { const x = act(['p', A.id, A.c, A.r_]); if (x) { S.H(A.id); scr.placed?.(x); } return x; } if (A.kind === 'move') { const ok = act(['v', A.h.uid, A.c, A.r_]); if (ok) app.audio.play('place'); return ok; } return act(['c', A.id, A.x, A.z]);
  }
  // what a card in the hand can do, beside it
  function tip(a) {
    clear(ui.tip); ui.tip.classList.toggle('show', !!a); if (!a) return; if (a.kind === 'spell') { const P = SPELLS[a.id]; ui.tip.style.setProperty('--c', P.col); ui.tip.append(h('h3', tr(P.n)), h('p', tr(P.d)), h('small.go', P.aim ? L('געו באי כדי לזרוק', 'Touch the island to cast') : '')); return; }
    const H = HEROES[a.id]; ui.tip.style.setProperty('--c', H.col); ui.tip.append(h('h3', tr(H.n)), h('div.role', ic(KIC[H.k]), h('span', tr(H.role))), h('p', tr(H.d)), h('div.tags', H.air && !H.support ? h('span', '🪽 ', L('פוגע באוויר', 'Hits flyers')) : null, !H.air && !H.support && H.ground ? h('span.bad', '🪽 ', L('לא מגיע לשמיים', 'Cannot hit flyers')) : null, H.sees ? h('span', '👁️ ', L('רואה נסתרים', 'Sees the hidden')) : null), h('small.go', L('געו במשבצת על האי', 'Touch a tile on the island')));
  }

  // ---- words on the screen --------------------------------------------------------------------------------------
  const hint = (scr.hint = (t, time = 1.7) => { txt(ui.hint, t); kick(ui.hint, 'show'); ui.hint.style.setProperty('--t', time + 's'); });
  const banner = (scr.banner = (a, b, cls = '') => { const e = h('div.banner' + (cls ? '.' + cls : ''), h('b', a), b ? h('span', b) : null); ui.mid.append(e); while (ui.mid.children.length > 2) ui.mid.firstChild.remove(); setTimeout(() => e.remove(), cls === 'long' ? 2900 : 2100); });
  function bossIntro(id) { const M = MOBS[id], e = h('div.bossin', { style: { '--c': '#ff3a5e' } }, h('div.band'), mobPic(id), h('div.tx', h('small', L('הבוס הגיע', 'Here comes the boss')), h('b', tr(M.n)), h('span', tr(M.q)))); scr.el.append(e); setTimeout(() => e.remove(), 2900); if (!duel) { T.slowT = 0.3; setTimeout(() => { if (!tree) T.slowT = 1; }, 1500); } app.audio.music('boss'); }

  // ---- monsters ---------------------------------------------------------------------------------------------------
  let mobTm = 0;
  function mobCard(id, m, fresh) {
    const M = MOBS[id], W = weakTo(id), Q = toughTo(id); clear(ui.mob); clearTimeout(mobTm); if (tree) return; ui.mob.append(h('div.mcp', mobPic(id), fresh ? h('i.newb', L('חדש!', 'New!')) : null), h('div.tx', h('b', tr(M.n), m?.elite ? h('small', AFFIX[m.elite].ic, ' ', tr(AFFIX[m.elite].n)) : null), h('p', tr(M.d)), h('div.wk', W.length ? h('span.good', L('חלש נגד', 'Weak to'), W.slice(0, 3).map((k) => ic(KIC[k]))) : null, Q.length ? h('span.bad', L('עמיד בפני', 'Resists'), Q.slice(0, 4).map((k) => ic(KIC[k]))) : null, M.t.filter((t) => ['fly', 'hidden', 'steady', 'bubble', 'ghost'].includes(t)).map((t) => h('span', TRAITS[t].ic, ' ', tr(TRAITS[t].n))))));
    kick(ui.mob, 'show'); mobTm = setTimeout(() => ui.mob.classList.remove('show'), fresh ? 5600 : 5200); if (!d.mobs[id]) { d.mobs[id] = 1; d.fresh['m_' + id] = 1; S.write(); }
  }
  // what comes next, with what hurts it. In a duel the clock calls the waves, so it shows shortly before
  const soon = () => (duel ? g.wait < 9.5 && g.phase !== 'over' : g.phase === 'build');
  function preview() {
    const N = g.next, B = ui.next, on = !!N && soon(); clear(B); was.next = N; was.soon = on; B.classList.toggle('show', on); if (!on) return; const far = Math.min(3, S.perk('scout')), row = (wv, small) => { const by = new Map(); for (const q of wv.groups) { const k = q.type + (q.giga ? '!' : ''), a = by.get(k) || { ...q, n: 0, el: 0 }; a.n += q.n; a.el += q.elites || 0; by.set(k, a); } return h('div.grp' + (small ? '.sm' : ''), small ? h('small.wn', h('span.num', wv.w)) : null, [...by.values()].slice(0, small ? 5 : 6).map((q) => h('button.mg' + (q.boss ? '.boss' : q.giga ? '.giga' : ''), { click: () => mobCard(q.type) }, mobPic(q.type), h('span.num', '×' + q.n), small ? null : h('span.wk', weakTo(q.type).slice(0, 2).map((k) => ic(KIC[k]))), q.el ? h('i.el', '★') : null))); };
    B.append(h('small.t', g.wave ? L('הגל הבא', 'Next wave') : L('הגל הראשון', 'First wave')), row(N)); if (far && !duel) for (let i = 1; i <= far; i++) { const q = g.last && N.w + i > g.last ? null : g.makeWave(N.w + i); if (q) B.append(row(q, 1)); } if (N.open > g.paths.length) B.append(h('small.road', '⚠️ ', L('נפתח שביל חדש!', 'A new road opens!')));
  }

  // ---- upgrading ---------------------------------------------------------------------------------------------------
  function openTree(H) { if (over) return; unselect(); if (tree) { if (tree.h === H) return; tree.show(H); return; } ui.mob.classList.remove('show'); tree = treePanel(app, scr, H, { duel, close: () => shutTree(), act, move: (q) => { shutTree(); T.startAim({ kind: 'move', h: q }); scr.el.classList.add('armed'); hint(L('געו במקום החדש', 'Touch the new place'), 2.6); } }); scr.el.append(tree.el); scr.el.classList.add('treed'); T.V.sel = H; if (!duel) T.slowT = 0.16; }
  function shutTree() { if (!tree) return; const t = tree; tree = null; t.el.classList.add('bye'); setTimeout(() => t.el.remove(), 260); t.close(); scr.el.classList.remove('treed'); T.V.sel = null; T.unfocus(); T.slowT = 1; } scr.shutTree = shutTree; scr.openTree = openTree; Object.defineProperty(scr, 'tree', { get: () => tree });

  // ---- chaos cards --------------------------------------------------------------------------------------------------
  async function offer(first) { if (cardTm || over) return; const id = await (cardTm = pickCards(app, scr, { g, run, first, duel })); cardTm = null; if (id) { act(['d', id]); run.taken++; const nw = g.cards.filter((c) => !d.cards[c]); for (const c of nw) { d.cards[c] = 1; d.fresh['c_' + c] = 1; } keep(); cardsUp(); if (first && --run.picks > 0) { run.roll += 7; offer(true); } } } scr.offer = offer; scr.choosing = () => !!cardTm;
  const cardsUp = () => { txt(ui.cards.lastChild, String(g.cards.length)); ui.cards.classList.toggle('hide', !g.cards.length); };

  // ---- keeping the game ----------------------------------------------------------------------------------------------
  const keep = (scr.keep = () => { if (duel || over || g.phase !== 'build') return; run.g = g.save(); run.at = Date.now(); d.run = run; S.write(); });
  scr.pause = () => { keep(); if ((!duel || duel.bot) && !over && !T.paused && g.phase !== 'over') menu(); };
  function menu() {
    if (over) return; T.paused = !duel || duel.bot; app.audio.play('open', { vol: 0.5 }); unselect(); const lvl = run.kind === 'level', p = app.open({ el: h('div.paper.pausebox', h('h2', duel ? duel.title : nameOfRun(run)), h('p', L(`גל ${g.wave}${g.last ? ' מתוך ' + g.last : ''}`, `Wave ${g.wave}${g.last ? ' of ' + g.last : ''}`)), h('div.col', h('button.btn.green.lg', { click: () => app.close(p) }, line('play'), L('ממשיכים', 'Continue')), h('div.row.mid', h('button.btn.sm.blue', { click: () => { p.gone = 1; app.close(p); app.menu('settings', { over: 1, back: () => menu() }); } }, ic('gear'), L('הגדרות', 'Settings')), g.cards.length ? h('button.btn.sm.violet', { click: () => cardList(app, g) }, ic('cards'), L('הקלפים שלי', 'My cards')) : null), h('div.row.mid', !duel ? h('button.btn.sm.cream', { click: () => { p.gone = 1; app.close(p); app.home(); } }, ic('home'), L('לשמור ולצאת', 'Save and leave')) : null, h('button.btn.sm.plain', { click: async () => { const yes = await app.ask(duel ? L('להיכנע?', 'Give up?') : L('לסיים את המשחק?', 'End this game?'), duel ? L('היריב ינצח בקרב.', 'Your rival wins the duel.') : L('מקבלים שוקולד על הגלים שכבר הדפתם.', 'You still get chocolate for the waves you held.'), L('לסיים', 'End it'), L('חוזרים למשחק', 'Back to the game'), { icon: 'flag', red: 1 }); if (yes) { p.gone = 1; app.close(p); if (duel) duel.quit(); else { g.quitAt = g.phase; g.phase = 'over'; g.won = false; finish(0.1); } } } }, ic('flag'), lvl ? L('לוותר', 'Give up') : L('לסיים', 'Finish'))))), close: () => { app.audio.play('close', { vol: 0.5 }); if (!p.gone) T.paused = false; } });
  } scr.back = () => { if (tree) shutTree(); else if (sel || T.aim) { unselect(); T.endAim(); scr.el.classList.remove('armed'); } else menu(); };
  async function finish(t = 2.1) { if (over) return; over = true; unselect(); shutTree(); T.endAim(); scr.el.classList.add('done'); if (duel) return; const out = settle(S, run, g); d.run = null; app.audio.music(null); await wait(t); if (app.scr === scr) app.result(run, g, out); }

  // ---- what happens in the game ---------------------------------------------------------------------------------------
  scr.event = (q) => {
    switch (q.k) {
      case 'wave': preview(); { const N = q.wv, b = N.groups.find((x) => x.boss); if (b) bossIntro(b.type); else { const G = N.groups.find((x) => x.giga); banner(L(`גל ${q.w}`, `Wave ${q.w}`), G ? L('ענק מתקרב!', 'A giant is coming!') : N.open > (was.open || 1) ? L('נפתח שביל חדש!', 'A new road opens!') : null, G ? 'giga' : ''); app.audio.music(song); } was.open = N.open || 1; } app.audio.intensity(1); ahead(); if (d.run && !duel) d.run.w = q.w; break;
      case 'waveend': if (duel) { if (q.clean) hint('✨ ' + L('אף ביס!', 'Not a bite!'), 1.4); if (!g.mobs.length) app.audio.intensity(0); break; } app.audio.intensity(0); if (q.clean) banner(L('אף ביס!', 'Not a bite!'), null, 'clean'); preview(); if (g.phase !== 'over') { keep(); if (g.wave % 3 === 0 && asked !== g.wave) { asked = g.wave; run.roll = 0; setTimeout(() => offer(), 700); } } break;
      case 'spawn': if (!d.mobs[q.m.id] && !MOBS[q.m.id].noDex) setTimeout(() => { if (!q.m.dead || 1) mobCard(q.m.id, q.m, 1); }, 500); break;
      case 'bite': nudge(ui.lives, 'hit'); nudge(ui.red, 'show'); break;
      case 'heal': kick(ui.lives, 'bump'); break;
      case 'revive': banner(L('העוגייה ניצלה!', 'The cookie is saved!'), L('5 חיים, והמובים חזרו אחורה', '5 lives, and the mobs went back'), 'clean long'); break;
      case 'adapt': was.adapt = q.kind; clear(ui.adapt).append(ic(KIC[q.kind]), h('span.num', `−${Math.round(q.v * 100)}%`)); ui.adapt.classList.remove('hide'); banner(L('המובים מסתגלים!', 'The mobs adapt!'), L(`${tr(KINDS[q.kind].n)} פוגע בהם ${Math.round(q.v * 100)}% פחות`, `${tr(KINDS[q.kind].n)} hurts them ${Math.round(q.v * 100)}% less`), 'long'); break;
      case 'duo': { const D = DUOS.find((x) => x.id === q.id); if (D && !d.duos[q.id]) { d.duos[q.id] = 1; d.fresh['d_' + q.id] = 1; S.write(); app.toast(h('i.ic.em', D.ic), tr(D.n), tr(D.d), { kind: L('צמד חדש התגלה!', 'New duo discovered!'), sound: 'synergy', time: 4 }); } else if (D) hint(D.ic + ' ' + tr(D.n)); break; }
      case 'upgrade': if (tree) tree.done?.(q.h); { const i = NODES.indexOf(q.h.path); if (i >= 0 && !S.seen(q.h.id, i)) was.found = 1; } break;
      case 'gift': if (q.what === 'heart') hint('❤️ ' + L('הפתעה: עוד חיים!', 'Surprise: an extra life!')); break;
      case 'free': hint('🎁 ' + L('שדרוג אחד בחינם!', 'One free upgrade!'), 2.4); break;
      case 'over': finish(q.won ? 2.6 : 2.2); break;
    }
    scr.more?.(q);
  };

  // ---- building the screen --------------------------------------------------------------------------------------------
  const stat = (k, icon) => h('div.chip.' + k, ic(icon), h('span.num'));
  ui.lives = stat('lv', 'heart'); ui.gold = stat('gd', 'coins'); ui.wave = h('div.chip.wv', ic('flag'), h('span.num')); ui.adapt = h('div.chip.ad.hide'); ui.cards = h('button.chip.cd.hide', { click: () => cardList(app, g) }, ic('cards'), h('span.num')); ui.next = h('div.next'); ui.boss = h('div.bossbar'); ui.mid = h('div.mids'); ui.hint = h('div.hint'); ui.tip = h('div.tip'); ui.mob = h('div.mobcard'); T.through(ui.mob, () => ui.mob.classList.remove('show')); ui.red = h('div.ouch'); ui.home = h('button.rb.bkv.hide', { click: () => { T.home(); } }, ic('home'));
  const hand = run.deck.map(heroCard), spells = run.mag.map(spell); ui.hand = h('div.hand', { style: { '--n': hand.length } }, hand.map((q) => q.e));
  ui.speed = h('button.rb.speed', { click: () => { T.speed = (T.speed % 3) + 1; d.set.speed = T.speed; S.write(); spd(); } }); const spd = () => { clear(ui.speed).append(h('b.num', '×' + T.speed)); ui.speed.className = 'rb speed s' + T.speed; }; const bonus = h('span.num'), cnt = h('span.num'); ui.go = h('button.go' + (duel ? '.clk' : ''), { click: () => { if (duel) hint(L('בדו־קרב השעון קורא לגלים', 'In a duel the clock calls the waves')); else if (g.phase === 'build' && act(['w'])) { app.audio.play('siren', { vol: 0.35 }); kick(ui.go, 'used'); } } }, h('i.ring'), ...(duel ? [h('span.in', ic('hour'), cnt), h('small', ic('skull'), bonus)] : [h('span.in', h('i.play', line('play')), ic('skull'), cnt), h('small', h('i.plus', '+'), bonus, ic('coins'))]));
  ui.ops = h('div.ops', h('div.top', h('button.rb.pau', { click: () => menu() }, line('pause')), duel ? null : ui.speed), h('div.spells', spells.map((q) => q.e)), ui.go);
  scr.el = h('div.hud' + (duel ? '.duel' : ''), ui.red, h('div.stats', ui.lives, ui.gold, ui.wave, ui.adapt, ui.cards), ui.next, ui.boss, ui.mid, ui.mob, ui.tip, ui.hint, ui.home, ui.ops, ui.hand); spd();

  scr.pad = () => { const a = app.box(ui.ops), b = app.box(ui.hand), k = app.k; return [a[0] + 72 * k, app.W - b[0] - 2 * k, 36 * k, (duel ? 26 : 6) * k + app.safe[3] * 0.4]; }; // the big round button may stand on the corner of the island
  scr.resize = () => { T.frameView(scr.pad(), !scr.ready); scr.ready = 1; tree?.resize?.(); };
  scr.enter = () => {
    T.on.drop = (A) => { if (!A.ok) { if (A.kind !== 'spell') hint(A.c < 0 ? L('מחוץ לאי', 'Off the island') : L('אי אפשר לעמוד כאן', 'Nobody can stand here')); app.audio.play('error', { vol: 0.4 }); if (A.c < 0) { unselect(); T.endAim(); scr.el.classList.remove('armed'); } return; } if (A.kind === 'hero' && g.price(A.id) > g.gold) { can(A, sel || { e: ui.gold }); return; } drop(A); unselect(); T.endAim(); scr.el.classList.remove('armed'); };
    T.on.hero = (H) => { if (!g.heroes.includes(H)) return false; openTree(H); return true; }; T.on.poke = (H) => (g.free_(H) ? false : act(['k', H.uid])); T.on.mob = (m, x, y) => { if (act(['t', m.uid])) return true; if (T.heroAt(x, y)) return false; mobCard(m.id, m); app.audio.play('tick', { vol: 0.4 }); return true; };
    T.on.touch = () => { if (sel) ui.tip.classList.remove('show'); }; T.on.ground = () => { ui.mob.classList.remove('show'); if (tree) shutTree(); }; T.on.gold = () => { const i = T.W.d.gold.filter((q) => q.got).length; g.earn(duel ? 0 : 25 + g.wave * 2); const key = `${run.kind === 'level' ? 'L' + run.L : 'A' + run.arena}`, bit = 1 << T.W.d.gold.findIndex((q) => q.got && !q.noted); T.W.d.gold.forEach((q) => { if (q.got) q.noted = 1; }); if (!((d.crumbs[key] || 0) & bit)) { d.crumbs[key] = (d.crumbs[key] || 0) | bit; g.stats.crumbs++; S.write(); } hint('✨ ' + L(`פירור זהב! ${i} מתוך 3`, `A golden crumb! ${i} of 3`), 2.4); };
    { const got = d.crumbs[run.kind === 'level' ? 'L' + run.L : 'A' + run.arena] || 0; T.W.d.gold.forEach((q, i) => { if ((got >> i) & 1) { q.got = true; q.noted = 1; q.t = 9; } }); }
    preview(); cardsUp(); ahead(); app.audio.intensity(0);
  };
  scr.opened = () => { if (duel) { scr.begun?.(); return; } if (!g.wave && run.picks > 0) offer(true); else if (g.wave && g.wave % 3 === 0 && g.phase === 'build' && run.taken < g.wave / 3 + S.perk('start') && asked !== g.wave) { asked = g.wave; offer(); } if (!g.wave && !g.heroes.length && (run.kind !== 'level' || run.L || d.tut.first)) banner(nameOfRun(run), run.kind === 'level' ? L(`${g.last} גלים`, `${g.last} waves`) : null, 'long'); if (!duel) tutor(app, scr); scr.begun?.(); };
  scr.leave = () => { T.e.cool(); T.endAim(); T.unfocus(); T.on = { event: T.on.event }; T.slowT = 1; T.paused = false; T.tick = null; app.audio.intensity(0); clearTimeout(mobTm); duel?.left?.(scr); };
  scr.key = (e) => { const n = +e.key; if (n >= 1 && n <= hand.length) pick({ kind: 'hero', id: hand[n - 1].id }, hand[n - 1]); else if (e.code === 'Space') { e.preventDefault(); if (g.phase === 'build') ui.go.click(); } else if (e.code === 'KeyF' && !duel) ui.speed.click(); else if (e.code === 'KeyP') menu(); else { const i = ['KeyQ', 'KeyW', 'KeyE'].indexOf(e.code); if (i >= 0 && spells[i]) pick({ kind: 'spell', id: spells[i].id }, spells[i]); else if (tree) tree.key?.(e); } };

  // ---- every frame, only what changed ---------------------------------------------------------------------------------
  scr.frame = (dt) => {
    if (!T.paused) run.t += dt; const gold = Math.floor(g.gold), lives = Math.max(0, Math.ceil(g.lives)); if (gold !== was.gold) { txt(ui.gold.lastChild, num(gold)); if (gold > was.gold + 60) nudge(ui.gold, 'bump'); was.gold = gold; } if (lives !== was.lives) { txt(ui.lives.lastChild, String(lives)); ui.lives.classList.toggle('low', lives <= 5); was.lives = lives; } if (g.wave !== was.wave) { txt(ui.wave.lastChild, g.last ? `${g.wave}/${g.last}` : String(g.wave)); was.wave = g.wave; }
    for (const q of hand) { const p = g.price(q.id); if (p !== q.p) { txt(q.price, p ? num(p) : L('חינם', 'Free')); q.p = p; } const f = p <= g.gold ? 1 : g.gold / p, z = Math.round(f * 40); if (z !== q.z) { q.z = z; q.e.classList.toggle('poor', f < 1); q.e.style.setProperty('--f', f.toFixed(3)); if (f >= 1 && was.warm) nudge(q.e, 'rich'); } }
    for (const q of spells) { const c = g.spellCd[q.id], v = c > 0 ? Math.ceil(c) : 0, full = SPELLS[q.id].cd * g.mods.spell, z = Math.round((c > 0 ? 1 - c / full : 1) * 60); if (z !== q.z) { q.z = z; q.e.style.setProperty('--f', clamp(z / 60)); } if (v !== q.v) { txt(q.cd, v ? String(v) : ''); q.e.classList.toggle('cool', !!v); if (!v && q.v > 0) { nudge(q.e, 'rich'); app.audio.play('twinkle', { vol: 0.45 }); } q.v = v; } }
    if (duel) { const c = g.phase === 'over' ? 0 : Math.ceil(g.wait), z = Math.round(clamp(g.wait / (g.restT || 30)) * 120); if (c !== was.go) { was.go = c; txt(cnt, String(c)); ui.go.classList.toggle('near', c <= 5 && c > 0); if (c <= 3 && c > 0 && duel.M.live) app.audio.play('tick', { vol: 0.5, rate: 1.2 }); } if (z !== was.ring) { was.ring = z; ui.go.style.setProperty('--f', (z / 120).toFixed(3)); } const n = g.queue.length + g.mobs.length; if (n !== was.left) { was.left = n; txt(bonus, String(n)); ui.go.classList.toggle('calm', !n); } if (soon() !== was.soon || (was.soon && was.next !== g.next)) preview(); }
    const B = g.phase === 'build' && !duel, c = duel ? 0 : B ? (g.wait > 0 ? Math.ceil(g.wait) : 0) : g.queue.length + g.mobs.length, key = (B ? 'b' : 'w') + c; if (!duel && key !== was.go) { was.go = key; ui.go.classList.toggle('run', !B); ui.go.classList.toggle('idle', B && !c); txt(cnt, c ? String(c) : ''); const x = B && g.wait > 0 && g.wave ? Math.round(g.wait * EARLY * (1 + (g.wave + 1) * 0.04) * g.mods.early) : 0; txt(bonus, String(x)); ui.go.classList.toggle('bon', x > 0); } if (!duel) { const f = B ? (g.wait > 0 ? g.wait / (g.restT || 22) : 1) : 0, z = Math.round(f * 90); if (z !== was.ring) { was.ring = z; ui.go.style.setProperty('--f', f.toFixed(3)); } }
    if (!duel && g.phase === 'build' && was.next !== g.next) preview(); was.warm = 1; let b = null; for (const m of g.mobs) if (!m.dead && (m.boss || m.giga) && (!b || m.max > b.max)) b = m; if (b !== was.boss) { was.boss = b; clear(ui.boss); if (b) ui.boss.append(mobPic(b.id), h('div', h('b', b.giga ? L('ענק: ', 'Giant: ') + tr(b.def.n) : tr(b.def.n)), h('span.bbar', h('i')))); ui.boss.classList.toggle('show', !!b); } if (b) { const f = clamp(b.hp / b.max), z = Math.round(f * 200); if (z !== was.bz) { was.bz = z; ui.boss.querySelector('.bbar i').style.transform = `scaleX(${f})`; } }
    const zm = T.R.zoomed || Math.abs(Math.sin(T.R.to.yaw / 2)) > 0.32; if (zm !== was.zm) { was.zm = zm; ui.home.classList.toggle('hide', !zm); } tree?.frame?.(dt); if (cardTm && !duel) T.slowT = 0; scr.each?.(dt);
  };
  scr.ui = ui; scr.hand = hand; scr.finish = finish; scr.unselect = () => { unselect(); shutTree(); T.endAim(); scr.el.classList.remove('armed'); }; scr.mobCard = mobCard; duel?.dress(scr); scr.keepNow = keep; void lang; void setIc; void SP; void CARD; return scr;
};
