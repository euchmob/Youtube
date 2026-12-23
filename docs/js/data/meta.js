// Spells, everything that stays between runs, worlds and achievements.
export const SPELLS = {
  meteor: { cd: 42, aim: 1, r: 1.45, at: 1, col: '#ff7a1e', ic: '☄️', n: ['מטאור', 'Meteor'], d: ['אבן בוערת מהשמיים. פשוט ויעיל.', 'A burning rock from the sky. Simple, effective.'] },
  freeze: { cd: 55, aim: 0, at: 3, col: '#5ad0ff', ic: '❄️', n: ['הקפאה עמוקה', 'Deep Freeze'], d: ['כל המפה קופאת לשלוש שניות.', 'The whole map freezes for three seconds.'] },
  chicken: { cd: 48, aim: 1, r: 1.5, at: 6, col: '#ffffff', ic: '🐔', n: ['קללת התרנגולת', 'Chicken Curse'], d: ['הופך קבוצת מובים לתרנגולות מבולבלות.', 'Turns a group of mobs into confused chickens.'] },
  duck: { cd: 65, aim: 1, r: 1.35, at: 10, col: '#ffd92e', ic: '🦆', n: ['ברווז גומי ענק', 'Mega Rubber Duck'], d: ['נוחת, מצפצף, ודוחף את כולם אחורה.', 'Lands, squeaks, and shoves everyone back.'] },
  decoy: { cd: 58, aim: 1, r: 0.8, at: 14, col: '#e8a860', ic: '🍪', n: ['עוגיית פיתיון', 'Decoy Cookie'], d: ['עוגייה מזויפת. כולם עוצרים לאכול אותה.', 'A fake cookie. Everybody stops to eat it.'] },
};
export const SPELL_IDS = Object.keys(SPELLS);

// The bakery: general recipes, paid with chocolate chips, kept forever
const up = (id, ic, cost, n, d) => ({ id, ic, cost, max: cost.length, n, d });
export const PERKS = [
  up('gold', '💰', [40, 80, 140, 220, 340], ['מקדמה', 'Advance Payment'], ['מתחילים עם 8% יותר זהב.', 'Start with 8% more gold.']),
  up('lives', '🍪', [40, 80, 140, 220, 340], ['בצק עבה', 'Thick Dough'], ['לעוגייה יש עוד 2 חיים.', 'The cookie has 2 more lives.']),
  up('dmg', '⚔️', [60, 120, 200, 320, 480], ['שרירים', 'Muscles'], ['כל הדמויות עושות 4% יותר נזק.', 'All heroes deal 4% more damage.']),
  up('rate', '⚡', [60, 120, 200, 320, 480], ['קפאין', 'Caffeine'], ['כל הדמויות תוקפות 3% מהר יותר.', 'All heroes attack 3% faster.']),
  up('trade', '🔧', [70, 150, 260, 400], ['סדנת בית', 'Home Workshop'], ['שדרוגים בקרב עולים 3% פחות.', 'Upgrades in battle cost 3% less.']),
  up('spell', '🪄', [50, 100, 170, 260, 380], ['קוסמות', 'Wizardry'], ['כישופים נטענים 6% מהר יותר.', 'Spells recharge 6% faster.']),
  up('spellpow', '🔮', [60, 130, 220, 340], ['מילות קסם', 'Magic Words'], ['הכישופים חזקים יותר ב־10%.', 'Spells are 10% stronger.']),
  up('calm', '🧘', [60, 130, 220, 340], ['עצבים מברזל', 'Nerves of Steel'], ['שיתוק עובר לדמויות 10% מהר יותר.', 'Stuns wear off 10% faster.']),
  up('luck', '🍀', [90, 200, 380], ['מזל', 'Luck'], ['יותר קלפים נדירים ואגדיים.', 'More rare and legendary cards.']),
  up('reroll', '🎰', [70, 160, 300], ['ערבוב מחדש', 'Reroll'], ['עוד החלפת קלפים אחת בכל משחק.', 'One more card swap in every game.']),
  up('sell', '🤝', [40, 90, 160], ['יד שנייה', 'Second Hand'], ['מכירת דמות מחזירה יותר זהב.', 'Selling a hero pays more.']),
  up('start', '🃏', [150, 400, 900], ['פתיחה חזקה', 'Strong Opening'], ['בוחרים קלף עוד לפני הגל הראשון.', 'Choose a card before the first wave.']),
  up('scout', '🔭', [80, 180], ['משקפת', 'Binoculars'], ['רואים עוד גל אחד קדימה.', 'See one more wave ahead.']),
  up('chips', '🍫', [100, 220, 400, 700], ['כף גדולה', 'Bigger Spoon'], ['10% יותר שוקולד מכל משחק.', '10% more chocolate per game.']),
  up('second', '🫀', [600], ['לב רזרבי', 'Spare Heart'], ['פעם במשחק העוגייה ניצלת, עם 5 חיים.', 'Once per game the cookie survives, with 5 lives.']),
];
export const PERK = Object.fromEntries(PERKS.map((p) => [p.id, p]));
// what a lesson costs: the four lessons of one hero, in order
export const LESSON = [50, 110, 210, 380];
// Mastery: chips are choice, mastery is time spent together. Points come from damage, waves and wins
export const MASTERY = [0, 40, 110, 230, 420, 700, 1100, 1700, 2600, 4000]; // points for level 1..10
export const masteryOf = (xp) => { let l = 0; while (l < MASTERY.length && xp >= MASTERY[l]) l++; return Math.max(1, l); };
export const masteryDmg = (xp) => 0.025 * (masteryOf(xp) - 1);

// how hot the oven is: harder Endless games that pay more. Every degree adds its own rule to the ones before
export const HEAT = [
  { ic: '🥛', n: ['פושר', 'Lukewarm'], d: ['משחק רגיל.', 'A normal game.'], pay: 1 },
  { ic: '☕', n: ['חמים', 'Warm'], d: ['למובים יש 25% יותר חיים.', 'Mobs have 25% more health.'], pay: 1.35 },
  { ic: '🌶️', n: ['חם', 'Hot'], d: ['מובים מיוחדים מגיעים בכל גל.', 'Elite mobs come in every wave.'], pay: 1.75 },
  { ic: '♨️', n: ['רותח', 'Boiling'], d: ['המובים מהירים יותר ב־12%.', 'Mobs are 12% faster.'], pay: 2.2 },
  { ic: '🔥', n: ['בוער', 'Burning'], d: ['בוסים מגיעים כל 7 גלים.', 'Bosses come every 7 waves.'], pay: 2.8 },
  { ic: '🌋', n: ['גיהינום', 'Inferno'], d: ['לעוגייה יש רק חצי מהחיים.', 'The cookie has only half its lives.'], pay: 3.6 },
];
// three ways to play a level, each worth a star
export const TIERS = [
  { ic: '🍪', n: ['רגיל', 'Normal'], hp: 1, pay: 1 },
  { ic: '🔥', n: ['קשה', 'Hard'], hp: 1.45, pay: 1.6, d: ['יותר חיים למובים, ומובים מיוחדים בכל גל.', 'More health, and elites in every wave.'] },
  { ic: '💀', n: ['סיוט', 'Nightmare'], hp: 2, pay: 2.4, d: ['פי 2 חיים, מובים מהירים, ורק 8 חיים לעוגייה.', 'Double health, faster mobs, and only 8 lives.'] },
];

export const WORLDS = [
  { n: ['אחו הפטריות', 'Mushroom Meadow'], col: '#7be04a', l: [['בוקר טוב, עוגייה', 'Good Morning, Cookie'], ['שביל הרעב', 'The Hunger Trail'], ['דואר שבלולים', 'Snail Mail'], ['המלך בלובי', 'King Blobert']] },
  { n: ['ממלכת הסוכר', 'Candy Kingdom'], col: '#ff7ac0', l: [['סוכר בדם', 'Sugar Rush'], ['כניסה כפולה', 'Double Dip'], ['סמטת המסטיקים', 'Gumball Alley'], ["ג'ינג'רזילה", 'Gingerzilla']] },
  { n: ['הפיורד הקפוא', 'Frozen Fjord'], col: '#5ac0ff', l: [['קפאון מוח', 'Brain Freeze'], ['סקייטפארק', 'Seal Skatepark'], ['מפולת שלגים', 'Avalanche'], ['ייטי מייטי', 'Mighty Yeti']] },
  { n: ['העמק הרדוף', 'Haunted Hollow'], col: '#a37aff', l: [['לא מתים מזה', 'Undying Appetite'], ['מצבה שנייה משמאל', 'Second Grave on the Left'], ['מי כיבה את האור?', 'Who Turned Off the Lights?'], ["הרוזן קראנצ'ולה", 'Count Crunchula']] },
  { n: ['כור הלבה', 'Lava Forge'], col: '#ff7a2e', l: [['הרצפה היא לבה', 'The Floor Is Lava'], ['על האש', 'Barbecue'], ['צומת לוהט', 'Hot Junction'], ['דרקון טוסטי', 'Toasty the Dragon']] },
  { n: ['האינטרנט', 'The Internet'], col: '#39e6ff', l: [['404: חטיף לא נמצא', '404: Snack Not Found'], ['פינג פונג', 'Ping Pong'], ['קראתי ואני מסכים', 'I Have Read the Terms'], ['לאשר הכול?', 'Accept All?']] },
];
export const ARENA_NAMES = [['קרחת היער', 'The Clearing'], ['כיכר הסוכר', 'Sugar Square'], ['המפרץ הקפוא', 'Frozen Bay'], ['בית הקברות', 'The Graveyard'], ['המכתש', 'The Crater'], ['חדר השרתים', 'Server Room']];

// Leagues of the duel mode, by trophies. prize: chocolate for reaching one the first time
export const LEAGUES = [
  { at: 0, prize: 0, ic: '🥚', col: '#c9a27a', n: ['ליגת הבצק', 'Dough League'] }, { at: 200, prize: 60, ic: '🍩', col: '#d98a5a', n: ['ליגת הסופגנייה', 'Donut League'] }, { at: 500, prize: 120, ic: '🥉', col: '#d0824a', n: ['ליגת הארד', 'Bronze League'] }, { at: 900, prize: 200, ic: '🥈', col: '#c3cfe0', n: ['ליגת הכסף', 'Silver League'] },
  { at: 1400, prize: 300, ic: '🥇', col: '#ffcf3a', n: ['ליגת הזהב', 'Gold League'] }, { at: 2000, prize: 450, ic: '💎', col: '#6adfff', n: ['ליגת היהלום', 'Diamond League'] }, { at: 2800, prize: 650, ic: '👑', col: '#c98aff', n: ['ליגת האלופים', 'Champions League'] }, { at: 3800, prize: 1000, ic: '🌌', col: '#ff6ad0', n: ['אגדות העוגייה', 'Cookie Legends'] },
];
export const leagueOf = (t) => { let i = 0; while (i + 1 < LEAGUES.length && t >= LEAGUES[i + 1].at) i++; return i; };

// s: stats object from the save, value -> goal, chips when claimed
const A = (id, ic, goal, chips, v, n, d) => ({ id, ic, goal, chips, v, n, d });
export const ACHIEVEMENTS = [
  A('first', '🍪', 1, 30, (s) => s.wins, ['ביס ראשון, הגנה ראשונה', 'First Defence'], ['לנצח שלב אחד.', 'Win one level.']),
  A('kill1k', '👾', 1000, 50, (s) => s.kills, ['אלף רעבים', 'A Thousand Hungry Mouths'], ['להביס 1,000 מובים.', 'Defeat 1,000 mobs.']),
  A('kill10k', '💀', 10000, 250, (s) => s.kills, ['עשרת אלפים', 'Ten Thousand'], ['להביס 10,000 מובים.', 'Defeat 10,000 mobs.']),
  A('boss1', '👑', 1, 40, (s) => s.bosses, ['הפיכה', 'Regime Change'], ['להביס בוס.', 'Defeat a boss.']),
  A('boss7', '🏆', 7, 300, (s) => s.bossKinds, ['כל השבעה', 'All Seven'], ['להביס את כל שבעת הבוסים.', 'Defeat all seven bosses.']),
  A('perfect', '✨', 1, 80, (s) => s.perfect, ['אפילו לא פירור', 'Not Even a Crumb'], ['לנצח שלב בלי ביס אחד.', 'Win a level without a single bite.']),
  A('stars24', '⭐', 24, 150, (s) => s.stars, ['עשרים וארבעה כוכבים', 'Twenty-Four Stars'], ['לאסוף 24 כוכבים.', 'Collect 24 stars.']),
  A('stars72', '🌟', 72, 1000, (s) => s.stars, ['כל הכוכבים בשמיים', 'Every Star in the Sky'], ['לנצח כל שלב בכל שלוש הרמות.', 'Win every level in all three tiers.']),
  A('combo50', '🔥', 50, 60, (s) => s.combo, ['בלתי ניתן לעצירה', 'Unstoppable'], ['רצף של 50.', 'Reach a combo of 50.']),
  A('nodes40', '🌳', 40, 100, (s) => s.nodes, ['סקרנות', 'Curiosity'], ['לגלות 40 שדרוגים שונים.', 'Discover 40 different upgrades.']),
  A('nodes140', '🌲', 140, 350, (s) => s.nodes, ['יער שלם', 'A Whole Forest'], ['לגלות 140 שדרוגים שונים.', 'Discover 140 different upgrades.']),
  A('nodes280', '🗺️', 280, 1500, (s) => s.nodes, ['ראינו הכול', 'Seen It All'], ['לגלות את כל 280 השדרוגים.', 'Discover all 280 upgrades.']),
  A('duos', '💞', 12, 200, (s) => s.duos, ['כימיה', 'Chemistry'], ['לגלות את כל 12 הצמדים.', 'Discover all 12 duos.']),
  A('react', '🧪', 6, 80, (s) => s.reacts, ['מעבדת בישול', 'Kitchen Lab'], ['לגרום לכל 6 התגובות בין יסודות.', 'Trigger all 6 elemental reactions.']),
  A('chick', '🐔', 50, 60, (s) => s.chickens, ['לול', 'Chicken Coop'], ['להפוך 50 מובים לתרנגולות.', 'Turn 50 mobs into chickens.']),
  A('piggy', '🐷', 15, 60, (s) => s.pigs, ['לשבור את הקופה', 'Break the Bank'], ['לתפוס 15 חזרזהבים.', 'Catch 15 loot piggies.']),
  A('endless15', '♾️', 15, 80, (s) => s.endless, ['רק עוד גל אחד', 'Just One More Wave'], ['להגיע לגל 15 במצב אינסוף.', 'Reach wave 15 in Endless.']),
  A('endless30', '🚀', 30, 300, (s) => s.endless, ['אין לזה סוף', 'It Never Ends'], ['להגיע לגל 30 במצב אינסוף.', 'Reach wave 30 in Endless.']),
  A('endless50', '🌌', 50, 1200, (s) => s.endless, ['מעבר לאופק', 'Beyond the Horizon'], ['להגיע לגל 50 במצב אינסוף.', 'Reach wave 50 in Endless.']),
  A('team', '🎭', 20, 200, (s) => s.used, ['כולם משחקים', 'Everybody Plays'], ['להשתמש בכל 20 הדמויות.', 'Use all 20 heroes.']),
  A('cards40', '🃏', 40, 150, (s) => s.cards, ['אספנות', 'Collector'], ['לנסות 40 קלפים שונים.', 'Try 40 different cards.']),
  A('duel1', '⚔️', 1, 60, (s) => s.duels, ['ראש בראש', 'Head to Head'], ['לנצח קרב 1 נגד 1.', 'Win a 1v1 duel.']),
  A('secrets', '🔍', 30, 200, (s) => s.secrets, ['עין חדה', 'Sharp Eye'], ['למצוא 30 פירורי זהב שמוחבאים במפות.', 'Find 30 golden crumbs hidden in the maps.']),
];
