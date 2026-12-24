// Everything at once, in a real browser: every hero in every form against every mob, first only with pictures and sounds,
// then on the real battle screen with trees, cards, spells and pauses in the middle. Does anything ever fail or get stuck?
// node tests/server.mjs 8123 &   node tests/storm.mjs [seconds] [parts at once]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const need = createRequire(import.meta.url); let pw; try { pw = need('playwright'); } catch { pw = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }
const secs = +(process.argv[2] || 60), parts = +(process.argv[3] || 2), URL_ = process.env.URL_ || 'http://localhost:8123/docs/index.html';

// the island with all its pictures, without the screen around it
const pictures = async ([P, N, secs]) => {
  app.eng.setQuality(1); app.watch = () => {}; app.eng.render = () => {}; app.frame = () => {}; const T = app.stage;
  const [{ Game }, { HEROES, HERO_IDS, PATHS }, { MOBS, MOB_IDS }, { CARD, CARDS, drawCards }, { MAPS }, { rng }, { spots }, meta] = await Promise.all(['sim/game.js', 'data/heroes.js', 'data/mobs.js', 'data/cards.js', 'data/levels.js', 'core/util.js', 'ui/demo.js', 'data/meta.js'].map((p) => import('/docs/js/' + p)));
  const all = Object.keys(MOBS), bosses = all.filter((k) => MOBS[k].boss), small = all.filter((k) => !MOBS[k].boss), FORMS = []; for (const a of 'LR') for (const b of 'LR') for (const c of 'LR') FORMS.push(a + b + c);
  const jobs = []; for (let i = 0; i < 20; i++) for (let k = 0; k < 8; k++) jobs.push([HERO_IDS[(i * 7 + k * 3) % 20], FORMS[k]]); const t0 = performance.now(); let rounds = 0, games = 0, seen = new Set(), kinds = {}, mobs = new Set(), frames = 0, worst = 0;
  for (let round = P; performance.now() - t0 < secs * 1000; round += N) {
    const R = rng(1000 + round), L = (round * 5) % 24, w = L >> 2, team = []; for (let i = 0; i < 6; i++) team.push(jobs[(round * 6 + i) % jobs.length]); const pick = R.shuffle(small.slice()).slice(0, 9);
    const g = new Game({ mode: 'endless', map: MAPS[L], seed: 77 + round, world: w, deck: HERO_IDS, gold: 1e7, lives: 1e6, wait: 0, spells: meta.SPELL_IDS, bake: Object.fromEntries(HERO_IDS.map((id) => [id, [1, 1, 1, 1]])), waves: (n) => ({ w: n, open: Math.min(4, 1 + (n >> 1)), purse: 10, groups: [...[0, 1, 2].map((i) => ({ type: pick[(n * 3 + i) % pick.length], n: 7, gap: 0.8, hp: 26 * 2 ** Math.min(5, n), delay: i * 3, bounty: 3, elites: i === 0 ? 3 : 0, path: i, giga: 0 })), { type: pick[n % pick.length], n: 1, gap: 1, hp: 60 * 2 ** Math.min(5, n), delay: 5, bounty: 9, giga: 1 }, ...(n % 2 === 0 ? [{ type: bosses[(round + n) % bosses.length], n: 1, gap: 1, hp: 5 * 2 ** Math.min(5, n), delay: 4, bounty: 50, boss: 1 }] : [])] }) });
    await T.open({ game: g, w, seed: 3 + round, heroes: team.map((q) => q[0]), mute: false, quiet: true }); app.options?.(); T.on = { event: () => {} }; games++; const sp = spots(g); let at = 0; g.auto = false; T.speed = 5; T.free = true;
    for (const [id, path] of team) { const q = sp[(at += 1 + (at % 3)) % sp.length]; const h = g.place(id, q[0], q[1]); if (h) h.want = path; }
    for (let f = 0; f < 60 * 11 && performance.now() - t0 < secs * 1000 + 8000; f++) {
      if (g.phase === 'build') { g.startWave(); g.takeCard(R.pick(drawCards(g, 3, 0))); }
      if (f % 23 === 0) for (const h of g.heroes) if (h.want && h.path.length < 3 && R() < 0.6) g.upgrade(h, h.want[h.path.length]);
      if (f % 41 === 0) { const h = R.pick(g.heroes); if (h) { const k = R(); if (k < 0.3) g.poke(h); else if (k < 0.45) { const q = R.pick(sp); if (g.canPlace(q[0], q[1])) g.move?.(h, q[0], q[1]); } else if (k < 0.52 && g.heroes.length > 4) g.sell(h); else if (k < 0.7) { const [id, path] = R.pick(jobs), q = R.pick(sp); if (g.heroes.length < 9 && g.canPlace(q[0], q[1])) { const n = g.place(id, q[0], q[1]); if (n) n.want = path; } } } }
      if (f % 37 === 0) { const m = g.crowd(0, 0, 99, 1.4, 1, 1), s = R.pick(meta.SPELL_IDS); g.spellCd[s] = 0; if (m) g.cast(s, m.x, m.z); } if (f % 11 === 0) { const m = R.pick(g.mobs); if (m) g.tapMob(m); }
      for (const q of g.ev) kinds[q.k] = (kinds[q.k] || 0) + 1; for (const m of g.mobs) mobs.add(m.id); for (const h of g.heroes) seen.add(h.id + h.path); const a = performance.now(); T.frame(1 / 60, false); worst = Math.max(worst, performance.now() - a); frames++; if (f % 30 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    rounds++;
}
  return { rounds, frames, forms: seen.size, mobs: mobs.size, all: all.length, left: all.filter((k) => !mobs.has(k)), worst: Math.round(worst), ms: ((performance.now() - t0) / frames).toFixed(1), forms_: [...seen] };
};

// the whole screen, touched everywhere
const screen = async ([P, N, secs]) => {
  app.eng.setQuality(0); app.watch = () => {}; app.eng.render = () => {}; for (const k of Object.keys(app.save.d.tut || {})) app.save.d.tut[k] = 1; const T = app.stage, frame = app.frame.bind(app); app.frame = () => {};
  const [{ HERO_IDS }, { MOBS }, { drawCards }, { rng }, { spots }, meta] = await Promise.all(['data/heroes.js', 'data/mobs.js', 'data/cards.js', 'core/util.js', 'ui/demo.js', 'data/meta.js'].map((p) => import('/docs/js/' + p))), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const all = Object.keys(MOBS), bosses = all.filter((k) => MOBS[k].boss), small = all.filter((k) => !MOBS[k].boss), FORMS = []; for (const a of 'LR') for (const b of 'LR') for (const c of 'LR') FORMS.push(a + b + c);
  const t0 = performance.now(), out = { rounds: 0, frames: 0, trees: 0, cards: 0, ends: {}, bad: [] };
  for (let round = P; performance.now() - t0 < secs * 1000; round += N) {
    const R = rng(500 + round); app.closeAll(); const kind = round % 3 === 2 ? { kind: 'endless', heat: 0 } : { kind: 'level', L: (round * 7) % 24, tier: 0 }; app.save.d.deck = R.shuffle(HERO_IDS.slice()).slice(0, 6); void app.play(kind); let guard = 0; while ((!app.scr?.hand || app.moving) && guard++ < 1200) { frame(1 / 30); await sleep(5); } if (!app.scr?.hand) { out.bad.push('no battle ' + round); continue; }
    const scr = app.scr, g = T.g, pick = R.shuffle(small.slice()).slice(0, 9), sp = spots(g); g.gold = 1e7; g.lives = g.maxLives = 1e6; const real = g.waves; g.waves = (n, me) => { const w = real(n, me); w.groups = [...[0, 1, 2].map((i) => ({ type: pick[(n * 3 + i) % pick.length], n: 6, gap: 0.8, hp: 26 * 2 ** Math.min(5, n), delay: i * 3, bounty: 3, elites: i === 0 ? 3 : 0, path: i, giga: 0 })), { type: pick[n % pick.length], n: 1, gap: 1, hp: 60 * 2 ** Math.min(5, n), delay: 5, bounty: 9, giga: 1 }, ...(n % 2 === 0 ? [{ type: bosses[(round + n) % bosses.length], n: 1, gap: 1, hp: 5 * 2 ** Math.min(5, n), delay: 4, bounty: 50, boss: 1 }] : [])]; return w; }; g.next = g.makeWave(1); T.speed = 4;
    for (let f = 0; f < 60 * 14 && app.scr === scr && performance.now() - t0 < secs * 1000 + 15000; f++) {
      if (f === 60 * 12) g.lives = 1; // the end of this one
      const ask = document.querySelector('.cards .ccard'); if (ask && f % 9 === 0) { const L = [...document.querySelectorAll('.cards .ccard')]; R.pick(L).click(); out.cards++; }
      if (g.phase === 'build' && !ask && !app.panels.length && f % 5 === 0) scr.ui.go.click();
      if (f % 17 === 0 && g.heroes.length < 9) { const q = R.pick(sp), id = R.pick(g.deck); if (g.canPlace(q[0], q[1])) g.place(id, q[0], q[1]); }
      if (f % 29 === 0) { const H = R.pick(g.heroes); if (H && T.on.hero) { T.on.hero(H); out.trees++; } } if (f % 29 === 7 && scr.tree) { let b; b = [...document.querySelectorAll('.nd, .buy, .aim, .shutb')].filter((x) => x.offsetParent || x.getClientRects().length); out.nodes = (out.nodes || 0) + (b.length > 0); if (b.length) R.pick(b).click(); } if (f % 29 === 16) scr.unselect();
      if (f % 31 === 0) { const h = R.pick(g.heroes); if (h && h.path.length < 3) g.upgrade(h, R() < 0.5 ? 'L' : 'R'); } if (f % 37 === 0) { const m = g.crowd(0, 0, 99, 1.4, 1, 1), s = R.pick(g.spells); if (s && m) { g.spellCd[s] = 0; g.cast(s, m.x, m.z); } }
      if (f % 13 === 0) { const m = R.pick(g.mobs); if (m) (R() < 0.5 ? T.on.mob?.(m, 100, 100) : g.tapMob(m)); } if (f % 171 === 40 && !scr.choosing()) void scr.offer(R() < 0.2); if (f % 211 === 0 && !scr.choosing()) { scr.pause(); frame(1 / 60); app.closeAll(); T.paused = false; } if (f % 97 === 0) scr.ui.speed?.click?.(); if (f % 97 === 1) T.speed = 4;
      frame(1 / 60); out.frames++; if (f % 12 === 0) await sleep(0);
    }
    guard = 0; while (app.scr === scr && guard++ < 1500) { T.speed = 8; T.paused = false; if (T.g.phase === 'build' && !scr.choosing()) { app.closeAll(); scr.ui.go.click(); } document.querySelector('.cards .ccard')?.click(); if (T.g.phase !== 'over') T.g.lives = Math.min(T.g.lives, 1); frame(1 / 30); await sleep(14); } if (app.scr === scr) out.bad.push([round, T.g.phase, T.g.mobs.length, T.g.queue.length, T.g.lives, T.g.heroes.length, scr.choosing() ? 'choosing' : '', T.slow, T.paused].join(' ')); const k = app.scr.el.className.split(' ').slice(0, 2).join('.'); out.ends[k] = (out.ends[k] || 0) + 1; for (let i = 0; i < 60; i++) { frame(1 / 30); await sleep(4); } out.rounds++;
}
  out.dom = document.querySelectorAll('*').length; return out;
};

let bad = 0; const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [name, f] of [['pictures', pictures], ['screen', screen]]) await Promise.all(Array.from({ length: parts }, async (_, i) => {
  const c = await b.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, locale: i % 2 ? 'en-US' : 'he-IL' }), p = await c.newPage(), errs = new Set(); p.on('pageerror', (e) => errs.add(e.stack || e.message)); p.on('console', (m) => m.type() === 'error' && errs.add(m.text()));
  await p.goto(URL_); await p.waitForFunction(() => window.app && app.scr && !document.querySelector('#boot') && !app.moving, null, { timeout: 90000 }); const r = await p.evaluate(f, [i, parts, secs]); delete r.forms_; if (r.bad?.length) errs.add('stuck: ' + r.bad.join(' | ')); bad += errs.size; console.log(name, i, JSON.stringify(r)); for (const e of errs) console.log('  FAILED', e.slice(0, 700)); await c.close();
})); await b.close(); console.log(bad ? bad + ' failures' : 'all good'); process.exit(bad ? 1 : 0);
