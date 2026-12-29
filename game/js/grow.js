// Growing stronger: experience gems, levels, upgrade cards, and awakening a weapon.
{
  const F = G.fight, $ = id => document.getElementById(id), R = Math.random, { clamp } = G;
  const MAXW = 5, MAXP = 5, FULL = 6;

  // d = what each level adds, x = the awakened form, with = the improvement that awakens it
  const WEAPONS = {
    blade: { n: 'להב הדובדבן', with: 'power', d: ['חותך את מי שמולך', 'נזק גדול יותר', 'חיתוך רחב ורחוק יותר', 'חותך מהר יותר', 'כל מכה שלישית יורה גל חיתוך', 'נזק גדול בהרבה'], x: 'להב אלף הפרחים', xd: 'כל חיתוך יורה גל ענק של פריחה' },
    fox: { n: 'אש שועל', with: 'area', d: ['שתי להבות כחולות מקיפות אותך ושורפות אויבים', 'עוד להבה', 'הלהבות שורפות חזק יותר', 'עוד להבה, במעגל רחב יותר', 'הלהבות שורפות חזק יותר', 'עוד שתי להבות'], x: 'תשעת הזנבות', xd: 'תשע להבות זהב בשני מעגלים' },
    star: { n: 'שוריקן', with: 'extra', d: ['כוכב מתכת עף אל האויב הקרוב', 'עוד כוכב', 'כל כוכב עובר דרך 3 אויבים', 'נזק גדול יותר', 'עוד כוכב, וקצב מהיר יותר', 'עוד כוכב, וקצב מהיר יותר'], x: 'סופת כוכבים', xd: 'גל של כוכבי זהב לכל הכיוונים' },
    bolt: { n: 'תוף הרעם', with: 'crit', d: ['ברק מהשמיים פוגע באויב', 'עוד ברק', 'נזק גדול יותר', 'הברק פוגע בשטח רחב יותר', 'עוד ברק', 'עוד ברק, וקצב מהיר יותר'], x: 'זעם הרעם', xd: 'סערה של שבעה ברקים' },
    seal: { n: 'קמעות', with: 'wisdom', d: ['שני קמעות רודפים אחרי אויבים ומתפוצצים', 'עוד קמע', 'נזק גדול יותר', 'עוד קמע', 'הפיצוץ מאט אויבים', 'עוד שני קמעות'], x: 'חותם הטיהור', xd: 'תשעה קמעות עם פיצוץ ענק' },
    fan: { n: 'מניפת הרוח', with: 'boots', d: ['גל רוח מעיף את כל מי שסביבך', 'הגל מגיע רחוק יותר', 'נזק גדול יותר', 'יותר גלים', 'הגל מגיע רחוק יותר', 'נזק גדול יותר, ויותר גלים'], x: 'טייפון', xd: 'כל גל משחרר שתי סופות ששואבות אויבים' },
    bomb: { n: 'זיקוקים', with: 'haste', d: ['זיקוק מתפוצץ בתוך קבוצת אויבים', 'פיצוץ גדול יותר', 'עוד זיקוק', 'נזק גדול יותר', 'קצב מהיר יותר', 'עוד זיקוק'], x: 'פסטיבל הקיץ', xd: 'מטר זיקוקים שמתפוצצים שוב ושוב' },
    koi: { n: 'רוח הקוי', with: 'tea', d: ['דג רוח שוחה באוויר ונוגח באויבים', 'נגיחה חזקה יותר', 'עוד דג', 'הדגים שוחים מהר יותר', 'נגיחה חזקה יותר', 'עוד דג'], x: 'דרקון הזהב', xd: 'הקוי הופך לדרקון, וכל פגיעה שלו מרפאת אותך' },
  };
  const PERKS = {
    power: { n: 'כוח', m: 5, d: 'כל הנשקים חזקים יותר ב־10%' }, haste: { n: 'זריזות', m: 5, d: 'כל הנשקים מהירים יותר ב־7%' }, area: { n: 'עוצמה', m: 5, d: 'כל ההתקפות גדולות יותר ב־10%' }, boots: { n: 'סנדלי רוח', m: 4, d: 'ריצה מהירה יותר ב־7%' },
    heart: { n: 'לב אמיץ', m: 5, d: 'עוד 20 חיים' }, tea: { n: 'תה ירוק', m: 5, d: 'החיים מתמלאים לאט לבד' }, armor: { n: 'שריון', m: 5, d: 'אויבים עושים 8% פחות נזק' }, magnet: { n: 'מגנט', m: 4, d: 'יהלומים נמשכים אליך מרחוק יותר' },
    wisdom: { n: 'מגילה עתיקה', m: 5, d: 'עוד 10% ניסיון מכל יהלום' }, crit: { n: 'עין הנץ', m: 5, d: 'עוד 7% סיכוי למכה כפולה' }, extra: { n: 'צרור', m: 2, d: 'כל נשק יורה אחד נוסף' }, wings: { n: 'כנפי עגור', m: 1, d: 'קפיצה כפולה באוויר' },
  };

  // ---------- icons, drawn by hand on a 48 grid ----------
  const K = '#2b2140', s = (d, c, w = 3, f = 'none') => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="${f}"/>`, p = (d, c) => `<path d="${d}" fill="${c}" stroke="${K}" stroke-width="2.2"/>`, o = (x, y, r, c, w = 2.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${K}" stroke-width="${w}"/>`;
  const ICON = {
    blade: p('M41 4 17 27l5 5L44 8z', '#eef3ff') + s('M20 29 41 7', '#9fb0d8', 1.6) + s('M12 24l13 13', K, 8) + s('M12 24l13 13', '#f0b63c', 4.4) + s('M17 32 6 43', K, 9) + s('M17 32 6 43', '#e0364a', 5.2),
    fox: p('M25 3c2 9 13 13 13 25a14 14 0 0 1-28 1c0-7 4-9 5-14 4 2 5 5 5 8 4-5 6-11 5-20z', '#4fb2ff') + p('M24 22c2 5 7 6 7 12a7 7 0 0 1-14 0c0-5 5-7 7-12z', '#fff'),
    star: p('M24 3l5.500 15.500L45 24l-15.500 5.500L24 45l-5.500-15.500L3 24l15.500-5.500z', '#cddaf6') + s('M24 6v12M42 24H30M24 42V30M6 24h12', '#8fa2cf', 1.8) + o(24, 24, 4.6, '#f0b63c'),
    bolt: p('M29 2 9 27h12l-5 19 23-27H27z', '#ffd034') + s('M27 8 17 23', '#fff3b0', 2.4),
    seal: p('M14 4h20v36l-5 4-5-3-5 3-5-3z', '#fffaf0') + s('M18 11h12M24 11v17M18 18h12M19 25h10', '#e0364a', 2.8) + p('M20 31h8v6h-8z', '#e0364a'),
    fan: p('M24 41 3 20a29 29 0 0 1 42 0z', '#74dcb6') + s('M24 38 10 17M24 38 18.500 13.500M24 38l5.500-24.500M24 38l14-21', K, 1.8) + s('M8 20a24 24 0 0 1 32 0', '#fff', 2.4) + o(24, 40, 4, '#e0364a'),
    bomb: s('M24 17V4M24 31v13M17 24H4M31 24h13', '#ff5f9e', 4.2) + s('m19 19-9-9M29 19l9-9M19 29l-9 9M29 29l9 9', '#ffb92e', 4.2) + o(24, 24, 5.4, '#fff') + [[24, 4], [24, 44], [4, 24], [44, 24]].map(a => o(a[0], a[1], 2.6, '#ff5f9e', 1.4)).join(''),
    koi: p('M4 25c6-11 19-14 28-6 3-3 6-6 12-7-2 5-3 9-3 13s1 8 3 13c-6-1-9-4-12-7-9 8-22 5-28-6z', '#fffaf0') + `<path d="M14 16.500c5-2 11-2 15 1-1 5-9 7-15-1zM22 34c3-4 9-3 11-1-3 3-7 4-11 1zM36 18l7-5-2 9z" fill="#ff7a2e"/>` + o(11, 23, 1.9, K, 0),
    power: p('M24 4c12 0 18 9 18 21S35 44 24 44 6 37 6 25 12 4 24 4z', '#e0364a') + p('M24 11c8 0 12 4 12 10s-4 9-12 9-12-3-12-9 4-10 12-10z', '#ffe9cf') + s('M14.500 16.500 21 18M33.500 16.500 27 18', K, 3) + o(18.5, 21.5, 2, K, 0) + o(29.5, 21.5, 2, K, 0) + s('M20 26h8', K, 2.4) + s('M16 37h16', '#f0b63c', 3.4),
    haste: o(26, 27, 16, '#fffaf0', 3) + s('M26 17v10l7 5', '#e0364a', 3.6) + s('M22 5h8M26 5v6', K, 3.4) + s('M3 18h6M1 26h6M3 34h6', '#39a7e0', 3.4),
    area: o(24, 24, 8, '#ff8fc4') + s('M24 11V3M24 45v-8M11 24H3M45 24h-8', K, 7) + s('M24 11V4M24 44v-7M11 24H4M44 24h-7', '#ffb92e', 3.4) + s('M12.500 12.500a16.300 16.300 0 0 1 4-3M31.500 9.500a16.300 16.300 0 0 1 4 3M35.500 35.500a16.300 16.300 0 0 1-4 3M16.500 38.500a16.300 16.300 0 0 1-4-3', '#ff8fc4', 3.4),
    boots: p('M12 38c-4-5 2-13 11-20C31 12 41 7 44 11s-2 13-11 20c-8 7-17 11-21 7z', '#c98a4e') + s('M38 14 25 21l-2 13', '#e0364a', 4) + s('M2 14h11M5 22h6M2 8h7', '#39c2a0', 3.2),
    heart: p('M24 42C8 31 4 23 5 16 6 8 17 4 24 14 31 4 42 8 43 16c1 7-3 15-19 26z', '#f0455f') + s('M12 17c0-3 2-5 5-5', '#ffd0d8', 3),
    tea: p('M8 20h28v12c0 7-5 11-14 11S8 39 8 32z', '#7cc26a') + s('M36 24c9-2 9 12-1 11', K, 6) + s('M36 24c9-2 9 12-1 11', '#7cc26a', 2.6) + `<ellipse cx="22" cy="20.500" rx="13.500" ry="3.600" fill="#d9f2b4" stroke="${K}" stroke-width="2"/>` + s('M16 13c-3-4 3-5 0-9M27 13c-3-4 3-5 0-9', '#9aa7c4', 3),
    armor: p('M24 3 42 9v14c0 11-8 18-18 22C14 41 6 34 6 23V9z', '#6f86d6') + p('M24 11l10 3.500V23c0 7-4 11-10 14-6-3-10-7-10-14v-8.500z', '#ffcf57'),
    magnet: p('M7 6h11v18a6 6 0 0 0 12 0V6h11v18c0 11-7 19-17 19S7 35 7 24z', '#e0364a') + p('M7 6h11v8H7zM30 6h11v8H30z', '#eef3ff'),
    wisdom: p('M10 9h26v30H10z', '#ffeecb') + s('M16 17h14M16 24h14M16 31h9', '#a0703c', 2.8) + p('M6 5h34v7H6zM6 36h34v7H6z', '#d98b3a'),
    crit: p('M3 24C10 13 17 9 24 9s14 4 21 15c-7 11-14 15-21 15S10 35 3 24z', '#fffaf0') + o(24, 24, 9.5, '#ffb92e') + p('M24 17c3 4 3 10 0 14-3-4-3-10 0-14z', K) + s('M5 12c5-6 11-8 17-8', K, 3.4),
    extra: o(15, 16, 8.5, '#58b8ff') + o(32, 16, 8.5, '#ffb92e') + o(23.5, 31, 8.5, '#ff6f9e') + s('M39 33v10M34 38h10', K, 7) + s('M39 33v10M34 38h10', '#fff', 3.2),
    wings: p('M5 39C6 19 18 6 43 5c-1 6-4 9-8 11 1 5-3 8-8 9 0 5-4 7-9 8-4 1-9 2-13 6z', '#fffaf0') + s('M12 33c4-9 11-16 22-20M19 32c3-4 6-6 9-8', '#9fb0d8', 2.4),
    rice: p('M24 5c5 0 8 5 12 14 5 10 8 14 5 19-2 4-6 4-17 4S9 42 7 38c-3-5 0-9 5-19C16 10 19 5 24 5z', '#fffdf6') + p('M16 28h16v14H16z', '#2f4a3f'),
  };
  const icon = (id, gold) => `<svg viewBox="0 0 48 48" class="ic${gold ? ' gold' : ''}" aria-hidden="true">${ICON[id]}</svg>`;

  // ---------- your build ----------
  F.w = { blade: 1 }; F.p = {}; F.evo = {}; F.by = {}; F.gems = []; F.level = 1; F.xp = 0; F.swaps = 2; F.choosing = false; let pending = [], offer = [], t0 = 0;
  const need = l => Math.round(4 + (l - 1) * 5.5 + Math.pow(Math.max(0, l - 8), 1.9) * 1.7); F.need = need;
  const stats = () => { const v = id => F.p[id] || 0, old = F.st ? F.st.hpMax : 100; F.st = { dmg: 1 + v('power') * .10, cd: Math.pow(.93, v('haste')), area: 1 + v('area') * .10, speed: 1 + v('boots') * .07, hpMax: 100 + v('heart') * 20, regen: v('tea') * .45, armor: v('armor') * .08, magnet: 1 + v('magnet') * .38, xp: 1 + v('wisdom') * .10, crit: .04 + v('crit') * .07, extra: v('extra'), wings: v('wings') }; if (F.st.hpMax > old && F.on) F.hp += F.st.hpMax - old; F.syncBlade(); };
  const gearRow = full => Object.entries(F.w).map(([id, l]) => `<span class="slot">${icon(id, F.evo[id])}${full ? `<b>${F.evo[id] ? 'על' : l}</b>` : ''}</span>`).join('') + (full ? Object.entries(F.p).map(([id, l]) => `<span class="slot perk">${icon(id)}<b>${l}</b></span>`).join('') : '');
  // A second finger must work while the first still holds the stick; phones send no click for that, so listen to the pointer itself.
  const press = (b, f) => { let id = null, done = 0; b.onpointerdown = e => { id = e.pointerId; try { b.releasePointerCapture(id); } catch {} }; b.onpointerup = e => { if (e.pointerId === id) { id = null; done = performance.now(); f(); } }; b.ontouchend = e => { if (e.cancelable) e.preventDefault(); }; b.onpointercancel = b.onpointerleave = () => { id = null; }; b.onclick = () => { if (performance.now() - done > 700) f(); }; };
  const showGear = () => { $('gear').innerHTML = gearRow(false); $('own-gear').innerHTML = gearRow(true); };

  const G0 = G.grow = {
    WEAPONS, PERKS, ICON, icon, stats, gearRow,
    reset(k) { F.w = { ...(k && k.w || { blade: 1 }) }; F.p = { ...(k && k.p) }; F.evo = { ...(k && k.evo) }; F.by = {}; F.level = k && k.level || 1; F.xp = k && k.xp || 0; F.swaps = k && k.swaps != null ? k.swaps : 2; F.gems.length = 0; pending = []; F.choosing = false; $('grow').hidden = true; F.st = null; stats(); showGear(); },
    save: () => ({ w: F.w, p: F.p, evo: F.evo, level: F.level, xp: F.xp, swaps: F.swaps }),
    options(chest) {
      const nW = Object.keys(F.w).length, nP = Object.keys(F.p).length, out = [], pool = [], partner = new Set(Object.keys(F.w).filter(i => !F.evo[i]).map(i => WEAPONS[i].with));
      for (const id in F.w) if (F.w[id] >= FULL && !F.evo[id] && F.p[WEAPONS[id].with]) out.push({ t: 'x', id });
      const first = F.level <= 2 && nW === 1 && !chest;
      for (const id in WEAPONS) { const l = F.w[id] || 0; if (!l) { if (nW < MAXW) pool.push([{ t: 'w', id, l: 1 }, first ? 4 : nW < 3 ? 1.7 : 1]); } else if (l < FULL) pool.push([{ t: 'w', id, l: l + 1 }, 1.45]); }
      for (const id in PERKS) { const l = F.p[id] || 0; if (l ? l < PERKS[id].m : nP < MAXP) pool.push([{ t: 'p', id, l: l + 1 }, (l ? 1.0 : .62) * (partner.has(id) ? 1.6 : 1)]); }
      while (out.length < 3 && pool.length) { let q = R() * pool.reduce((a, b) => a + b[1], 0), i = 0; while (i < pool.length - 1 && (q -= pool[i][1]) > 0) i++; out.push(pool.splice(i, 1)[0][0]); }
      while (out.length < 3) out.push({ t: 'h', id: 'rice' }); return out.slice(0, 3);
    },
    apply(c) { if (c.t === 'w') F.w[c.id] = c.l; else if (c.t === 'p') F.p[c.id] = c.l; else if (c.t === 'x') F.evo[c.id] = 1; else F.hp = Math.min(F.st.hpMax, F.hp + 40); stats(); showGear(); },
    card(c) {
      if (c.t === 'h') return { cls: 'perk', tag: 'ריפוי', n: 'כדור אורז', d: 'עוד 40 חיים' };
      if (c.t === 'x') return { cls: 'awake', tag: 'התעוררות!', n: WEAPONS[c.id].x, d: WEAPONS[c.id].xd };
      if (c.t === 'w') { const w = WEAPONS[c.id], has = F.p[w.with]; return { cls: 'weapon', tag: c.l === 1 ? 'נשק חדש' : c.l === FULL ? 'רמה 6, הכי גבוהה' : `רמה ${c.l}`, n: w.n, d: w.d[c.l - 1], pips: [c.l, FULL], mate: w.with, note: c.l === FULL ? (has ? 'עכשיו הנשק יכול להתעורר!' : `כדי להעיר אותו: ${PERKS[w.with].n}`) : `מתעורר עם ${PERKS[w.with].n}` }; }
      const k = PERKS[c.id], mate = Object.keys(F.w).find(i => WEAPONS[i].with === c.id && !F.evo[i]); return { cls: 'perk', tag: c.l === 1 ? 'שיפור חדש' : `רמה ${c.l}`, n: k.n, d: k.d, pips: [c.l, k.m], mate: mate, note: mate ? `יכול להעיר את ${WEAPONS[mate].n}` : '' };
    },
    open() {
      const kind = pending[0]; if (!kind || F.over) return; F.choosing = true; offer = G0.options(kind === 'chest'); G0.paint(kind); $('grow').hidden = false; G.sound.play(kind === 'chest' ? 'chest' : 'level'); if (offer[0].t === 'x') G.sound.play('gong');
    },
    paint(kind) {
      $('grow-title').textContent = kind === 'chest' ? 'אוצר השד!' : `רמה ${F.level - pending.filter(x => x !== 'chest').length + 1}`; t0 = performance.now();
      $('cards').innerHTML = offer.map((c, i) => { const k = G0.card(c); return `<button class="up ${k.cls}" style="--i:${i}">${icon(c.id, c.t === 'x')}<span class="txt"><i>${k.tag}</i><strong>${k.n}</strong><span>${k.d}</span>${k.note ? `<em>${k.mate ? icon(k.mate) : ''}${k.note}</em>` : ''}</span>${k.pips ? `<span class="pips">${Array.from({ length: k.pips[1] }, (_, j) => `<u class="${j < k.pips[0] ? 'on' : ''}"></u>`).join('')}</span>` : ''}</button>`; }).join('');
      [...$('cards').children].forEach((b, i) => press(b, () => { if (performance.now() - t0 > 330) G0.pick(i); }));
      $('swap').textContent = `להחליף קלפים (${F.swaps})`; $('swap').hidden = !F.swaps; $('grow-gear').innerHTML = gearRow(true);
    },
    pick(i) { const c = offer[i]; if (!F.choosing || !c) return; G0.apply(c); pending.shift(); F.choosing = false; $('grow').hidden = true; G.sound.play(c.t === 'x' ? 'awake' : 'pick'); if (c.t === 'x') { F.say(WEAPONS[c.id].x); F.flashy && F.flashy(); } if (pending.length) G0.open(); },
    swap() { if (!F.choosing || !F.swaps) return; F.swaps--; const was = offer.map(c => c.t + c.id).join(); for (let i = 0; i < 6; i++) { offer = G0.options(pending[0] === 'chest'); if (offer.map(c => c.t + c.id).join() !== was) break; } G0.paint(pending[0]); G.sound.play('paper'); },
    chest() { pending.push('chest'); },
    gem(x, z, v) { if (F.gems.length > 150) { const g = F.gems[R() * F.gems.length | 0]; g.v += v; return; } F.gems.push({ x: x + (R() - .5) * .7, z: z + (R() - .5) * .7, y: Math.max(G.terrainH(x, z), 0) + .9, v, t: R() * .1, fly: false, sp: 0 }); },
    gather() { for (const g of F.gems) g.fly = true; },
    step(dt, P) {
      const rad = 2.9 * F.st.magnet;
      for (let i = F.gems.length; i--;) { const g = F.gems[i]; g.t += dt; const dx = P.x - g.x, dz = P.z - g.z, d = Math.hypot(dx, dz); if (!g.fly) { g.y += (Math.max(G.terrainH(g.x, g.z), 0) + .34 + Math.sin(g.t * 2.4 + g.x) * .06 - g.y) * Math.min(1, dt * 5); if (d < rad && Math.abs(P.y - g.y) < 4) g.fly = true; } else { g.sp = Math.min(26, g.sp + dt * 34); const dy = P.y + .85 - g.y, l = Math.hypot(d, dy) || 1, m = Math.min(l, g.sp * dt); g.x += dx / l * m; g.z += dz / l * m; g.y += dy / l * m; if (l < .75) { F.gems.splice(i, 1); F.xp += g.v * F.st.xp; G.sound.play('gem', g.v); } } }
      while (F.xp >= need(F.level)) { F.xp -= need(F.level); F.level++; pending.push('level'); }
      if (pending.length && !F.choosing && !F.over) G0.open();
    },
    best() { const b = Object.entries(F.by).sort((a, c) => c[1] - a[1])[0]; return b ? (F.evo[b[0]] ? WEAPONS[b[0]].x : WEAPONS[b[0]].n) : ''; },
  };
  G0.reset();
  press($('swap'), () => G0.swap());
  addEventListener('keydown', e => { if (F.choosing && /^(Digit|Numpad)[123]$/.test(e.code)) G0.pick(+e.code.slice(-1) - 1); });
}
