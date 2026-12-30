// Who and what waits where: enemy groups, chests, glowing finds, echoes of the past, bosses and their rewards.
const N = Math.PI, E = Math.PI / 2, W = -Math.PI / 2; // yaw: 0 looks south (+z), N looks north
/** id: land, [kind, x, z, yaw, options] */
export const GROUPS = {
  // ---------------------------------------------------------------- the honey plains
  start1: ['r1', ['hollow', -37, 688, N, { vi: 2, hpK: .55, atkK: .7 }]], start2: ['r1', ['hollow', -30.5, 663, .2, { vi: 0, hpK: .8, atkK: .8 }]],
  road1: ['r1', ['hollow', -9, 616, .6, { vi: 1 }], ['hollow', -3, 610, -2]], road2: ['r1', ['hspear', 21, 582, .8], ['hollow', 26, 575, -.5], ['archer', 35, 569, -1]],
  road3: ['r1', ['hollow', 26, 501, .1], ['hollow', 18, 487, .4], ['archer', 31, 478, -.3]], fork: ['r1', ['hspear', 3, 447, 0], ['hspear', -7, 441, .3], ['hollow', 9, 436, -.3]],
  gate: ['r1', ['guard', -3.6, 313, 0, { vi: 0 }], ['guard', 3.6, 313, 0, { vi: 2 }]], ward: ['r1', ['guard', 24, 296, W, { vi: 1 }], ['hollow', -12, 296, 0], ['hollow', 9, 293, .5], ['archer', -30, 296, E]],
  camp: ['r1', ['hollow', -116, 479, -2.6], ['hollow', -127, 490, 1.2], ['hollow', -112, 491, -1.2], ['hspear', -129, 477, .7], ['archer', -106, 473, .4], ['archer', -135, 496, 2.1], ['guard', -120, 468, 0, { vi: 0 }]],
  wolvesA: ['r1', ['wolf', -224, 545, 1], ['wolf', -229, 549, 2], ['wolf', -220, 551, -1]], wolvesB: ['r1', ['wolf', -352, 596, 1], ['wolf', -347, 601, 2.4], ['wolf', -356, 603, -1]], wolvesC: ['r1', ['wolf', 206, 630, 1], ['wolf', 201, 634, 2], ['wolf', 211, 637, -2]],
  watch: ['r1', ['hollow', 171, 474, .4], ['hollow', 190, 478, -.5], ['hspear', 180, 480, 0], ['archer', 187, 455, .1]], shrineW: ['r1', ['hollow', -185, 652, -2], ['hollow', -197, 650, 2], ['hspear', -190, 657, 0]], hut: ['r1', ['hollow', 231, 660, -1], ['hollow', 248, 661, 1], ['archer', 241, 650, 0]],
  westroad: ['r1', ['hollow', -168, 452, E], ['hollow', -174, 456, E], ['guard', -232, 420, E, { vi: 0 }]], eastroad: ['r1', ['hollow', 121, 404, W], ['hspear', 126, 408, W], ['archer', 205, 388, W], ['guard', 231, 373, W, { vi: 1 }]], oldtroll: ['r1', ['troll', 118, 636, 2.5]],
  // ---------------------------------------------------------------- the lake of mirrors
  lakeroad: ['r2', ['drowned', -333, 297, .8], ['drowned', -327, 304, .8], ['acolyte', -346, 283, .8]], village: ['r2', ['drowned', -440, 150, .4], ['drowned', -448, 163, 1.2], ['drowned', -428, 147, -.6], ['drowned', -463, 152, 1.3], ['acolyte', -449, 135, .2]],
  causeway1: ['r2', ['drowned', -480, 108, .7], ['drowned', -487, 101, .7], ['blade', -508, 72, .6]], causeway2: ['r2', ['acolyte', -524, 44, .4], ['drowned', -537, 21, .4], ['drowned', -531, 28, .4]], witchroad: ['r2', ['drowned', -559, 107, E], ['drowned', -566, 111, E]],
  causeway3: ['r2', ['drowned', -521, -67, -.5], ['drowned', -515, -76, -.5], ['blade', -500, -96, -.4]], isle: ['r2', ['blade', -424, -111, 0], ['blade', -415, -124, 0], ['blade', -413, -111, 0]], nave: ['r2', ['acolyte', -608, -135, 0], ['acolyte', -592, -135, 0], ['drowned', -604, -146, 0], ['drowned', -596, -143, 0]],
  northlake: ['r2', ['drowned', -455, -176, .3], ['drowned', -449, -183, .3], ['acolyte', -440, -205, .3]],
  // ---------------------------------------------------------------- the ember wood
  emberroad: ['r3', ['hound', 331, 246, -2.4], ['hound', 336, 241, -2.4], ['cultist', 379, 192, -2.2, { vi: 0 }]], cult: ['r3', ['cultist', 429, 146, -2, { vi: 0 }], ['cultist', 440, 139, 0, { vi: 1 }], ['cultist', 447, 153, 1.4, { vi: 0 }], ['cultist', 432, 160, -2.4, { vi: 1 }], ['cultist', 424, 146, -1.6, { vi: 1 }], ['hound', 440, 166, -.5], ['hound', 454, 138, 1]],
  emberroad2: ['r3', ['cultist', 484, 117, -2.4, { vi: 0 }], ['cultist', 489, 113, -2.4, { vi: 1 }], ['hound', 511, 93, -2.3], ['hound', 516, 88, -2.3]], obsroad: ['r3', ['charred', 571, 116, W]], fort: ['r3', ['charred', 436, -132, .4], ['charred', 447, -146, .8], ['cultist', 431, -148, .4, { vi: 0 }], ['cultist', 456, -130, .9, { vi: 1 }], ['hound', 440, -120, .7], ['hound', 447, -118, .7]],
  rimroad: ['r3', ['cultist', 577, -40, .2, { vi: 0 }], ['cultist', 570, -46, .2, { vi: 1 }], ['charred', 587, -72, .1]], fortroad: ['r3', ['charred', 431, -219, .3], ['hound', 403, -299, .5], ['hound', 410, -301, .5], ['hound', 400, -303, .5]],
  // ---------------------------------------------------------------- the silent peaks
  snowwest: ['r4', ['snowwolf', -352, -441, -.8], ['snowwolf', -346, -447, -.8], ['snowwolf', -349, -450, -.8], ['frost', -300, -476, -.9]], monkroad: ['r4', ['frost', -248, -508, -1, { vi: 0 }], ['snowwolf', -240, -514, -1], ['snowwolf', -254, -516, -1]], eastmonk: ['r4', ['troll', -104, -566, -1.4], ['frost', -62, -582, -1.4, { vi: 1 }]],
  snoweast: ['r4', ['snowwolf', 332, -462, .8], ['snowwolf', 325, -468, .8], ['snowwolf', 337, -470, .8], ['frost', 294, -493, .9, { vi: 0 }]], icewest: ['r4', ['troll', 118, -584, 1.4], ['frost', 62, -590, 1.4, { vi: 0 }]], southpath: ['r4', ['frost', -2, -516, 0, { vi: 0 }], ['frost', 7, -518, 0, { vi: 1 }], ['snowwolf', 1, -452, 0], ['snowwolf', 8, -456, 0], ['snowwolf', -6, -457, 0]],
  // ---------------------------------------------------------------- the city of the Blade
  avenue1: ['r5', ['sentinel', -5.4, 84, 0, { vi: 0 }], ['sentinel', 5.4, 84, 0, { vi: 1 }]], avenue2: ['r5', ['blade', -7, 62, 0], ['blade', 7, 62, 0], ['sentinel', 0, 52, 0, { vi: 2 }]], westring: ['r5', ['sentinel', -62, 72, 1.2, { vi: 1 }], ['blade', -92, 34, 1.4], ['blade', -98, 28, 1.4]], westring2: ['r5', ['sentinel', -104, -34, .4, { vi: 0 }], ['sentinel', -110, -46, .4, { vi: 1 }]],
  eastring: ['r5', ['sentinel', 62, 72, -1.2, { vi: 0 }], ['blade', 92, 34, -1.4], ['blade', 98, 28, -1.4]], eastring2: ['r5', ['sentinel', 104, -34, -.4, { vi: 2 }], ['sentinel', 110, -46, -.4, { vi: 1 }]], northside: ['r5', ['sentinel', -6, -128, N, { vi: 0 }], ['sentinel', 6, -128, N, { vi: 1 }], ['blade', 0, -150, N], ['blade', -13, -153, N], ['blade', 13, -153, N]],
};
/** id: [x, z, yaw, what is inside, optional: needs this boss dead] */
export const CHESTS = {
  start: [-48.2, 713.4, .75, ['stone1:1', 'bomb:2', 'G:120']], shrineW: [-191, 639, 0, ['W:spear', 'stone1:1']], camp: [-120, 497, N, ['stone1:3', 'T:edge', 'G:300']], hut: [243, 674, N, ['A:wanderer', 'bomb:3']], watch: [184, 466, W, ['W:bow', 'T:crow']], church: [82.5, 505.4, 0, ['T:heart', 'seed']], castle: [33, 299, W, ['W:halberd', 'stone1:2']], ward: [-31, 299.5, E, ['P:bolt', 'S:s_kite']], ring: [-37, 236, E, ['seed', 'stone2:1'], 'roam'], beach: [-140, 668, .5, ['tear', 'G:400']],
  village: [-466, 158, 1.2, ['W:scythe', 'stone2:2']], isle: [-419, -120.5, .2, ['W:ghostblade', 'S:s_moon']], plaza: [-566, -29, .8, ['T:tide', 'seed'], 'twins'], nave: [-612, -150, E, ['stone2:3', 'T:bell']], altar: [-600, -203.5, 0, ['A:moon', 'tear'], 'sahar'], lakenorth: [-436, -214, .3, ['stone2:2', 'G:1200']], westshore: [-657, 47.6, .4, ['A:star', 'seed']],
  cult: [463.4, 132.8, -.8, ['P:fireball', 'stone2:3']], ash: [505, 24, .8, ['tear', 'stone2:2'], 'treant'], fort: [450.8, -137, -.4, ['A:ember', 'P:ground']], fort2: [426.3, -142.3, -1.3, ['stone3:1', 'G:1500']], caldera: [640, -196, -1.6, ['seed', 'stone3:2'], 'dragon'],
  monk: [-190, -544, .5, ['P:vow', 'T:owl']], ice: [221, -573, -2.2, ['A:wolf', 'seed'], 'iceguard'], throne: [0, -712, 0, ['stone3:3', 'tear'], 'eitan'], bridge: [9, -354, N, ['stone4:1', 'G:4000'], 'golem'], pass: [-300, -500, .4, ['stone3:2', 'G:2600']],
  city1: [-121, -70, 1.2, ['W:dawnblade', 'stone3:2']], city2: [121, -70, -1.2, ['A:dawn', 'stone3:2']], city3: [0, -168, 0, ['T:sun', 'stone4:1']], city4: [74, 84, -2.4, ['seed', 'G:6000']],
};
/** glowing finds on the ground: [x, z, what] */
export const FINDS = {
  f1: [-52, 676, 'bomb:2'], f2: [-14, 628, 'G:80'], f3: [48, 604, 'stone1:1'], f4: [92, 548, 'starbit'], f5: [-70, 604, 'G:150'], f6: [-262, 612, 'starbit'], f7: [168, 602, 'stone1:2'], f8: [6, 470, 'bomb:2'], f9: [-24, 360, 'stone1:1'], f10: [-96, 556, 'seed'], f11: [120, 470, 'stone1:1'], f12: [-300, 551, 'G:350'],
  g1: [-405, 214, 'stone2:1'], g2: [-452, 172, 'letter'], g3: [-498, 88, 'stone2:1'], g4: [-601, 146, 'starbit'], g5: [-540, 12, 'G:700'], g6: [-486, -118, 'stone2:1'], g7: [-618, -92, 'starbit'], g8: [-430, -128, 'tear'],
  h1: [352, 226, 'stone2:1'], h2: [415, 160, 'bomb:4'], h3: [546, 34, 'G:900'], h4: [646, 128, 'starbit'], h5: [470, -86, 'stone2:2'], h6: [430, -160, 'stone3:1'], h7: [567, -70, 'G:1200'],
  i1: [-330, -462, 'stone3:1'], i2: [-168, -546, 'starbit'], i3: [-70, -560, 'G:2000'], i4: [235, -540, 'stone3:1'], i5: [36, -604, 'stone3:1'], i6: [4, -432, 'G:2400'],
  j1: [-24, 74, 'stone3:1'], j2: [-84, 0, 'starbit'], j3: [84, 0, 'stone3:2'], j4: [0, -98, 'G:5000'], j5: [-70, -112, 'drawing'], j6: [44, 100, 'stone3:1'],
};
/** voices left behind: [x, z, title, text] */
export const ECHOES = {
  e1: [-47, 704, 'הד של מי שכרע כאן', 'נשבענו כולנו באותו בוקר. אלף קולות, ומילה אחת. אף אחד לא שאל כמה זמן נמשך "לעולם".'],
  e2: [74, 512, 'הד מהקפלה', 'הגג לא נפל. פירקנו אותו בעצמנו, כדי לראות את הלהב בזמן התפילה.'],
  e3: [-14, 345, 'הד של שומר השער', 'המפקד רוֹעָם פתח את השער לכולם. לילדים, לזקנים, גם למי שברח. ואז סגר אותו מבפנים, ונשאר לבד.'],
  e4: [186, 460, 'הד מראש המגדל', 'ספרתי שבע שנים של שקיעה אחת. אחר כך הפסקתי לספור והתחלתי לצייר כוכבים, שלא אשכח איך הם נראים.'],
  e5: [-431, 188, 'הד מתחת למים', 'כשהמים עלו, איש לא ברח. מישהי שרה מהקתדרלה, וזה היה כל כך יפה שחיכינו לסוף השיר.'],
  e6: [-612, 138, 'הד של תלמידה', 'המורה כוכבה אומרת שהכוכבים לא מתו. הם פשוט מתביישים לצאת כשהשמש בחדר.'],
  e7: [-583, -110, 'הד של רקדנית', 'סַהַר רקדה כדי שהירח לא ירגיש לבד. כשלא היה יותר לילה, היא רקדה כדי לא להרגיש לבד בעצמה.'],
  e8: [452, 158, 'הד של מצית', 'אם היום לא יכול להיגמר, לפחות שיישרף.'],
  e9: [618, 112, 'הד מהמעגל השחור', 'האבן הזאת לא מראה את הפנים. היא מראה את מה שהיינו עושים אם אף אחד לא היה מסתכל.'],
  e10: [455, -98, 'הד של אביר', 'רֶשֶׁף היה קטן כמו חתול כשמצאתי אותו. נתתי לו לישון בתוך הקסדה שלי.'],
  e11: [-172, -508, 'הד מהמנזר', 'נדרנו שתיקה עד שהלילה תחזור. מאז עברו מאה חורפים. אני חושב שכולנו כבר מתנו, אבל אף אחד לא אמר את זה בקול.'],
  e12: [-14, -586, 'הד בקול עמוק מאוד', 'אימא. עצרתי את ההר, כמו שביקשת. אפשר לרדת כבר?'],
  e13: [-14, 96, 'הד של בונה', 'המלך ביקש עיר שבה אף פעם לא מחשיך. בנינו לו. אז גילינו שאף אחד בה לא מצליח להירדם.'],
  e14: [-64, -104, 'הד של מלכה', 'היא מציירת שמשות על כל הקירות. עגולות, עם פרצוף. שאלתי אותה איפה ראתה שמש זזה. היא אמרה: אצל אימא בעיניים.'],
  e15: [14, 40, 'הד של המלך', 'רק עוד רגע אחד. כל אדם מבקש עוד רגע אחד. ההבדל היחיד הוא שלי היה כוח לקחת אותו.'],
};
/** boss id: when it starts, what it leaves */
export const BOSS = {
  roam: { main: 1, title: 'האביר הכורע', drop: ['tear'] }, sahar: { main: 1, title: 'רקדנית הירח', drop: ['tear'] }, dragon: { main: 1, title: 'בולע הרסיס', drop: ['tear'] }, eitan: { main: 1, title: 'הענק הישן', drop: ['horn', 'seed'] }, king: { main: 1, title: 'המלך שעצר את השקיעה', drop: ['stone4:1'] }, layla: { main: 1, title: 'הלילה הרעבה', drop: [], call: 1 },
  moonwolf: { title: 'מי ששומרת על המעגל', drop: ['W:fang', 'P:wolves', 'T:blood', 'stone1:2'] }, golem: { title: 'מי שנבנה כדי לא לתת לעבור', drop: ['stone3:2', 'seed'] }, twins: { title: 'שני אחים, שבועה אחת', drop: ['W:twinblade', 'stone2:1'] }, treant: { title: 'העץ שלא שמע שהשריפה נגמרה', drop: ['T:ember', 'seed'] }, iceguard: { title: 'מי ששכח על מה הוא שומר', drop: ['T:turtle', 'stone3:1'] }, shadow: { title: 'מי שהיית בלי עדים', drop: ['W:katana', 'stone2:2'] },
  rider: { title: 'הולך בעקבות היום האחרון', drop: ['S:s_tower', 'stone2:1', 'bomb:4'], spot: [-96, 566], r: 24, far: 95 },
};
/** which bodies each land needs, so they can be loaded ahead and let go afterwards */
export const CAST = { r1: ['hollow_a', 'hollow_b', 'guard', '~wolf'], r2: ['drowned', 'acolyte'], r3: ['cultist', 'ember_m', '~hound'], r4: ['wolf_m', '~snowwolf', 'troll'], r5: ['sentinel'] };
