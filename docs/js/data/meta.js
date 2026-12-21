// Spells, permanent bakery upgrades, achievements and world names.
export const SPELLS = {
  meteor: { cd: 42, aim: 1, r: 1.45, at: 1, col: '#ff7a1e', n: ['מטאור', 'Meteor'], d: ['אבן בוערת מהשמיים. פשוט ויעיל.', 'A burning rock from the sky. Simple, effective.'] },
  freeze: { cd: 55, aim: 0, at: 3, col: '#5ad0ff', n: ['הקפאה עמוקה', 'Deep Freeze'], d: ['כל המפה קופאת לשלוש שניות.', 'The whole map freezes for three seconds.'] },
  chicken: { cd: 48, aim: 1, r: 1.5, at: 6, col: '#ffffff', n: ['קללת התרנגולת', 'Chicken Curse'], d: ['הופך קבוצת מובים לתרנגולות מבולבלות.', 'Turns a group of mobs into confused chickens.'] },
  duck: { cd: 65, aim: 1, r: 1.2, at: 10, col: '#ffd92e', n: ['ברווז גומי ענק', 'Mega Rubber Duck'], d: ['נוחת, מצפצף, ודוחף את כולם אחורה.', 'Lands, squeaks, and shoves everyone back.'] },
};
export const SPELL_IDS = Object.keys(SPELLS);

// bought with chocolate chips, kept forever
export const PERKS = [
  { id: 'gold', max: 5, cost: [40, 80, 140, 220, 320], ic: '💰', n: ['מקדמה', 'Advance Payment'], d: ['מתחילים כל שלב עם 8% יותר זהב.', 'Start every level with 8% more gold.'] },
  { id: 'dmg', max: 5, cost: [50, 100, 170, 260, 380], ic: '⚔️', n: ['שרירים', 'Muscles'], d: ['כל הגיבורים עושים 4% יותר נזק.', 'All heroes deal 4% more damage.'] },
  { id: 'rate', max: 5, cost: [50, 100, 170, 260, 380], ic: '⚡', n: ['קפאין', 'Caffeine'], d: ['כל הגיבורים תוקפים 3% מהר יותר.', 'All heroes attack 3% faster.'] },
  { id: 'lives', max: 5, cost: [40, 80, 140, 220, 320], ic: '🍪', n: ['בצק עבה', 'Thick Dough'], d: ['לעוגייה יש עוד 2 חיים.', 'The cookie has 2 more lives.'] },
  { id: 'spell', max: 5, cost: [40, 80, 140, 220, 320], ic: '🪄', n: ['קוסמות', 'Wizardry'], d: ['כישופים נטענים 6% מהר יותר.', 'Spells recharge 6% faster.'] },
  { id: 'luck', max: 3, cost: [80, 180, 320], ic: '🍀', n: ['מזל', 'Luck'], d: ['יותר קלפים נדירים ואגדיים.', 'More rare and legendary cards.'] },
  { id: 'reroll', max: 3, cost: [60, 140, 260], ic: '🎰', n: ['ערבוב מחדש', 'Reroll'], d: ['אפשר להחליף קלפים עוד פעם אחת בכל שלב.', 'Swap your card choices one more time per level.'] },
  { id: 'sell', max: 3, cost: [40, 90, 160], ic: '🤝', n: ['יד שנייה', 'Second Hand'], d: ['מקבלים יותר זהב כשמוכרים גיבור.', 'Get more gold back when you sell a hero.'] },
];

export const WORLDS = [
  { n: ['אחו הפטריות', 'Mushroom Meadow'], col: '#7be04a', l: [['בוקר טוב, עוגייה', 'Good Morning, Cookie'], ['שביל הרעב', 'The Hunger Trail'], ['דואר שבלולים', 'Snail Mail'], ['המלך בלובי', 'King Blobert']] },
  { n: ['ממלכת הסוכר', 'Candy Kingdom'], col: '#ff7ac0', l: [['סוכר בדם', 'Sugar Rush'], ['כניסה כפולה', 'Double Dip'], ['סמטת המסטיקים', 'Gumball Alley'], ["ג'ינג'רזילה", 'Gingerzilla']] },
  { n: ['הפיורד הקפוא', 'Frozen Fjord'], col: '#5ac0ff', l: [['קפאון מוח', 'Brain Freeze'], ['סקייטפארק', 'Seal Skatepark'], ['מפולת שלגים', 'Avalanche'], ['ייטי מייטי', 'Mighty Yeti']] },
  { n: ['העמק הרדוף', 'Haunted Hollow'], col: '#a37aff', l: [['לא מתים מזה', 'Undying Appetite'], ['מצבה שנייה משמאל', 'Second Grave on the Left'], ['מי כיבה את האור?', 'Who Turned Off the Lights?'], ["הרוזן קראנצ'ולה", 'Count Crunchula']] },
  { n: ['כור הלבה', 'Lava Forge'], col: '#ff7a2e', l: [['הרצפה היא לבה', 'The Floor Is Lava'], ['על האש', 'Barbecue'], ['צומת לוהט', 'Hot Junction'], ['דרקון טוסטי', 'Toasty the Dragon']] },
  { n: ['האינטרנט', 'The Internet'], col: '#39e6ff', l: [['404: חטיף לא נמצא', '404: Snack Not Found'], ['פינג פונג', 'Ping Pong'], ['קראתי ואני מסכים', 'I Have Read the Terms'], ['לאשר הכול?', 'Accept All?']] },
];

// s: stats object from the save, value -> goal
export const ACHIEVEMENTS = [
  { id: 'first', ic: '🍪', goal: 1, v: (s) => s.wins, n: ['ביס ראשון, הגנה ראשונה', 'First Defence'], d: ['לנצח שלב אחד.', 'Win one level.'] },
  { id: 'kill1k', ic: '👾', goal: 1000, v: (s) => s.kills, n: ['אלף רעבים', 'A Thousand Hungry Mouths'], d: ['להביס 1,000 מובים.', 'Defeat 1,000 mobs.'] },
  { id: 'kill10k', ic: '💀', goal: 10000, v: (s) => s.kills, n: ['עשרת אלפים', 'Ten Thousand'], d: ['להביס 10,000 מובים.', 'Defeat 10,000 mobs.'] },
  { id: 'boss1', ic: '👑', goal: 1, v: (s) => s.bosses, n: ['הפיכה', 'Regime Change'], d: ['להביס בוס.', 'Defeat a boss.'] },
  { id: 'boss6', ic: '🏆', goal: 6, v: (s) => s.bossKinds, n: ['כל הששה', 'All Six'], d: ['להביס את כל ששת הבוסים.', 'Defeat all six bosses.'] },
  { id: 'perfect', ic: '✨', goal: 1, v: (s) => s.perfect, n: ['אפילו לא פירור', 'Not Even a Crumb'], d: ['לנצח שלב בלי ביס אחד.', 'Win a level without a single bite.'] },
  { id: 'stars30', ic: '⭐', goal: 30, v: (s) => s.stars, n: ['שלושים כוכבים', 'Thirty Stars'], d: ['לאסוף 30 כוכבים.', 'Collect 30 stars.'] },
  { id: 'stars72', ic: '🌟', goal: 72, v: (s) => s.stars, n: ['כל הכוכבים בשמיים', 'Every Star in the Sky'], d: ['3 כוכבים בכל השלבים.', '3 stars on every level.'] },
  { id: 'combo30', ic: '🔥', goal: 30, v: (s) => s.combo, n: ['בלתי ניתן לעצירה', 'Unstoppable'], d: ['רצף של 30.', 'Reach a combo of 30.'] },
  { id: 'ult', ic: '🚀', goal: 10, v: (s) => s.ults, n: ['עוצמה בלתי סבירה', 'Unreasonable Power'], d: ['לשדרג 10 גיבורים לאולטימטיבי.', 'Upgrade 10 heroes to ultimate.'] },
  { id: 'syn', ic: '💞', goal: 10, v: (s) => s.syn, n: ['כימיה', 'Chemistry'], d: ['לגלות את כל 10 הצמדים.', 'Discover all 10 duos.'] },
  { id: 'chick', ic: '🐔', goal: 50, v: (s) => s.chickens, n: ['לול', 'Chicken Coop'], d: ['להפוך 50 מובים לתרנגולות.', 'Turn 50 mobs into chickens.'] },
  { id: 'duck', ic: '🦆', goal: 25, v: (s) => s.ducks, n: ['קוואק', 'Quack'], d: ['להפיל 25 ברווזים.', 'Drop 25 ducks.'] },
  { id: 'piggy', ic: '🐷', goal: 15, v: (s) => s.pigs, n: ['לשבור את הקופה', 'Break the Bank'], d: ['לתפוס 15 חזרזהבים.', 'Catch 15 loot piggies.'] },
  { id: 'endless', ic: '♾️', goal: 25, v: (s) => s.endless, n: ['אין לזה סוף', 'It Never Ends'], d: ['להגיע לגל 25 במצב אינסוף.', 'Reach wave 25 in endless mode.'] },
  { id: 'team', ic: '🎭', goal: 20, v: (s) => s.used, n: ['כולם משחקים', 'Everybody Plays'], d: ['להשתמש בכל 20 הגיבורים.', 'Use all 20 heroes.'] },
];
