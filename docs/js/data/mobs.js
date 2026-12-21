// The hungry. hp and spd are base values, waves scale hp. res: damage multiplier per type.
export const MOBS = {
  slime: { hp: 38, spd: 0.8, r: 0.25, w: 0, str: 9, n: ['ליימי', 'Limey'], d: ['סליים רגיל. קופץ, רעב, לא מסובך.', 'A regular slime. Hops, hungry, not complicated.'] },
  shroom: { hp: 110, spd: 0.55, r: 0.28, w: 0, str: 11, n: ['פטריק', 'Shroomer'], d: ['איטי אבל סופג המון.', 'Slow, but soaks up a lot.'] },
  goblin: { hp: 30, spd: 1.45, r: 0.2, w: 0, str: 12, n: ['גובלין חטיפים', 'Snack Goblin'], d: ['רץ עם מזלג ושק. השק ריק. בינתיים.', 'Runs with a fork and a sack. The sack is empty. For now.'] },
  snail: { hp: 105, spd: 0.45, r: 0.28, armor: 0.55, w: 0, str: 6, n: ['שבלול משוריין', 'Tank Snail'], d: ['השריון עוצר חצים וכדורים. אש, רעל וחשמל עוברים.', 'The shell stops arrows and bullets. Fire, poison and electricity get through.'] },
  mosquito: { hp: 34, spd: 1.05, r: 0.2, fly: 0.55, w: 0, str: 9, n: ['יתוש של 3 בלילה', '3 AM Mosquito'], d: ['מעופף. רק חלק מהגיבורים מגיעים אליו.', 'Flies. Only some heroes can reach it.'] },
  blobert: { hp: 1500, spd: 0.36, r: 0.6, boss: 1, size: 1.15, w: 0, str: 5, ab: 'blob', n: ['המלך בלובי', 'King Blobert'], t: ['מלך כל הסליימים', 'King of all slimes'], d: ['כשפוגעים בו הוא מתפצל לסליימים קטנים.', 'Sheds little slimes as you hurt him.'] },

  gummy: { hp: 70, spd: 0.75, r: 0.24, w: 1, str: 11, regen: 0.045, n: ['דובי גומי', 'Gummy Bear'], d: ['מחלים לבד. צריך לגמור אותו מהר.', 'Heals itself. Finish it quickly.'] },
  donut: { hp: 62, spd: 0.65, r: 0.26, w: 1, str: 6, ab: 'accel', n: ['דונאט דוהר', 'Rolling Donut'], d: ['מאיץ עוד ועוד. פגיעה בולמת אותו.', 'Keeps speeding up. A hit slows it down.'] },
  cupcake: { hp: 92, spd: 0.65, r: 0.26, w: 1, str: 11, ab: 'heal', n: ['קאפקייק חובשת', 'Medic Cupcake'], d: ['מרפאת את כל מי שסביבה. כדאי להתחיל בה.', 'Heals everyone around her. Take her out first.'] },
  gumball: { hp: 135, spd: 0.6, r: 0.27, w: 1, str: 11, split: ['ball', 5], n: ['מכונת מסטיקים', 'Gumball Machine'], d: ['נשברת, ומתגלגלים ממנה חמישה מסטיקים.', 'Breaks open and five gumballs roll out.'] },
  ball: { hp: 16, spd: 1.35, r: 0.14, w: 1, str: 10, size: 0.8, n: ['מסטיק', 'Gumball'], d: ['קטן, מהיר, דביק.', 'Small, fast, sticky.'] },
  cotton: { hp: 58, spd: 0.8, r: 0.25, fly: 0.6, w: 1, str: 6, ab: 'storm', n: ['ענן סוכר', 'Cotton Cloud'], d: ['מעופף. כשהוא מתפוצץ, ברק מהמם את הגיבור הקרוב.', 'Flies. When it pops, lightning stuns the nearest hero.'] },
  ginger: { hp: 2600, spd: 0.4, r: 0.6, armor: 0.25, boss: 1, size: 1.1, w: 1, str: 6, ab: 'slam', cd: 9, n: ["ג'ינג'רזילה", 'Gingerzilla'], t: ['אף אחד לא ינשנש אותו שוב', 'Nobody nibbles him again'], d: ['חובט במקל הסוכר ומהמם גיבורים קרובים.', 'Slams his candy cane and stuns nearby heroes.'] },

  snowman: { hp: 125, spd: 0.6, r: 0.27, w: 2, str: 9, ab: 'snowball', cd: 5.5, res: { ice: 0.3, fire: 1.5 }, n: ['איש שלג עצבני', 'Grumpy Snowman'], d: ['זורק כדורי שלג שמקפיאים גיבורים. שונא אש.', 'Throws snowballs that freeze heroes. Hates fire.'] },
  wolf: { hp: 60, spd: 1.65, r: 0.24, w: 2, str: 10, n: ['זאב קרח', 'Frost Wolf'], d: ['בא תמיד עם כל הלהקה.', 'Always brings the whole pack.'] },
  golem: { hp: 360, spd: 0.42, r: 0.36, armor: 0.4, w: 2, str: 8, noslow: 1, res: { ice: 0.25, fire: 1.4 }, n: ['גולם קרח', 'Ice Golem'], d: ['אי אפשר להאט אותו. אפשר להמיס אותו.', 'Cannot be slowed. Can be melted.'] },
  owl: { hp: 72, spd: 1.15, r: 0.23, fly: 0.65, w: 2, str: 7, n: ['ינשוף שלג', 'Snow Owl'], d: ['מעופף מהר ושקט.', 'Flies fast and quiet.'] },
  seal: { hp: 84, spd: 0.85, r: 0.24, w: 2, str: 6, ab: 'skate', n: ['כלב ים על סקייט', 'Skater Seal'], d: ['טס בישורת, מאט בסיבובים.', 'Flies down straights, slows in corners.'] },
  yeti: { hp: 4200, spd: 0.36, r: 0.6, boss: 1, size: 1.1, w: 2, str: 6, ab: 'stomp', cd: 10, nofreeze: 1, res: { ice: 0.4, fire: 1.2 }, n: ['ייטי מייטי', 'Mighty Yeti'], t: ['רק רצה חיבוק. ואת העוגייה.', 'Just wanted a hug. And the cookie.'], d: ['רוקע ברגליים ומקפיא את כל הגיבורים שלידו.', 'Stomps and freezes every hero near him.'] },

  zombie: { hp: 125, spd: 0.58, r: 0.24, w: 3, str: 11, ab: 'revive', n: ['זומבי רעב', 'Hungry Zombie'], d: ['קם פעם אחת אחרי שהוא מת. אוכל מוח? לא, עוגיות.', 'Gets back up once. Brains? No, cookies.'] },
  ghost: { hp: 78, spd: 0.8, r: 0.24, w: 3, str: 5, ab: 'phase', fly: 0.12, n: ['רוח רפאים', 'Shy Ghost'], d: ['נעלם לשנייה, ואז אי אפשר לפגוע בו.', 'Vanishes for a second, and nothing can hit it.'] },
  skeleton: { hp: 105, spd: 0.92, r: 0.22, w: 3, str: 12, res: { poison: 0, magic: 1.2 }, n: ['שלדון', 'Sheldon'], d: ['אין לו קיבה, אז רעל לא עובד עליו.', 'Has no stomach, so poison does nothing.'] },
  pumpkin: { hp: 120, spd: 0.78, r: 0.27, w: 3, str: 11, ab: 'bomber', n: ['דלעת נפץ', 'Bomb-kin'], d: ['כשהיא מתפוצצת היא מהממת גיבורים קרובים.', 'Its explosion stuns nearby heroes.'] },
  spider: { hp: 50, spd: 1.5, r: 0.25, w: 3, str: 8, n: ['עכבישון', 'Itsy Bitsy'], d: ['מהירים, ואף פעם לא באים לבד.', 'Fast, and never alone.'] },
  bat: { hp: 56, spd: 1.3, r: 0.2, fly: 0.7, w: 3, str: 7, dodge: 0.25, n: ['עטלף', 'Batty'], d: ['מעופף, ומתחמק מרבע מהפגיעות.', 'Flies, and dodges a quarter of all hits.'] },
  count: { hp: 5400, spd: 0.4, r: 0.55, boss: 1, size: 1.1, w: 3, str: 5, ab: 'bats', cd: 9, n: ["הרוזן קראנצ'ולה", 'Count Crunchula'], t: ['הביא חלב מהבית', 'Brought his own milk'], d: ['הופך לעטלפים, דוהר קדימה ומחלים.', 'Turns into bats, dashes ahead and heals.'] },

  magma: { hp: 165, spd: 0.62, r: 0.28, w: 4, str: 9, split: ['magma', 2, 0.6, 0.35], res: { fire: 0, ice: 1.5 }, n: ['קוביית מגמה', 'Magma Block'], d: ['אש לא מזיזה לה. מתפצלת לשתיים קטנות.', 'Fire does nothing. Splits into two small ones.'] },
  imp: { hp: 85, spd: 1.05, r: 0.2, w: 4, str: 12, ab: 'blink', cd: 4, res: { fire: 0.4 }, n: ['שדון', 'Impatient Imp'], d: ['משתגר קדימה כל כמה שניות. אין לו סבלנות.', 'Blinks forward every few seconds. No patience at all.'] },
  knight: { hp: 300, spd: 0.5, r: 0.28, armor: 0.7, w: 4, str: 9, n: ['אביר אובסידיאן', 'Obsidian Knight'], d: ['שריון כבד מאוד. צריך קסם, אש כחולה או טחינה.', 'Very heavy armour. Bring magic, blue flame or tahini.'] },
  ember: { hp: 125, spd: 0.85, r: 0.24, w: 4, str: 7, ab: 'haste', res: { fire: 0, ice: 1.8 }, n: ['אש קטנה', 'Hothead'], d: ['מאיצה את כל מי שלידה. קרח מכבה אותה.', 'Speeds up everyone nearby. Ice puts it out.'] },
  phoenix: { hp: 115, spd: 1.0, r: 0.24, fly: 0.7, w: 4, str: 7, ab: 'egg', res: { fire: 0.2 }, n: ['עוף החול', 'Phoenix'], d: ['משאיר ביצה. אם לא שוברים אותה, הוא חוזר.', 'Leaves an egg. Break it, or it comes back.'] },
  egg: { hp: 70, spd: 0, r: 0.22, w: 4, str: 0, ab: 'hatch', n: ['ביצת עוף החול', 'Phoenix Egg'], d: ['לשבור. מהר.', 'Break it. Quickly.'] },
  toasty: { hp: 8000, spd: 0.36, r: 0.7, boss: 1, size: 1.05, w: 4, str: 5, ab: 'toast', cd: 8, res: { fire: 0, ice: 1.2 }, n: ['דרקון טוסטי', 'Toasty the Dragon'], t: ['קריספי מבחוץ, זועם מבפנים', 'Crispy outside, furious inside'], d: ['יורה טוסטים בוערים שמשביתים גיבורים.', 'Fires burning toast that knocks heroes out.'] },

  virus: { hp: 98, spd: 0.92, r: 0.23, w: 5, str: 8, ab: 'copy', cd: 5, n: ['וירוס', 'Virus'], d: ['משכפל את עצמו אם לא מנקים אותו בזמן.', 'Copies itself if you do not clean it in time.'] },
  popup: { hp: 150, spd: 0.78, r: 0.3, w: 5, str: 11, split: ['popup', 2, 0.62, 0.35], n: ['פופ־אפ', 'Pop-up Ad'], d: ['סגרת אחד? הנה עוד שניים.', 'Closed one? Here are two more.'] },
  spam: { hp: 42, spd: 1.4, r: 0.2, fly: 0.6, w: 5, str: 7, n: ['ספאם', 'Spam'], d: ['מעופף, ותמיד מגיע בכמויות.', 'Flies, and always comes in bulk.'] },
  troll: { hp: 400, spd: 0.5, r: 0.36, w: 5, str: 9, ab: 'feed', n: ['טרול אינטרנט', 'Internet Troll'], d: ['מחלים מהר כשלא פוגעים בו. אסור להאכיל.', 'Heals fast when nobody hits him. Do not feed.'] },
  emoji: { hp: 160, spd: 0.7, r: 0.27, w: 5, str: 6, ab: 'rage', n: ["אימוג'י עצבני", 'Angry Emoji'], d: ['ככל שפוגעים בו, הוא רץ מהר יותר.', 'The more you hurt it, the faster it goes.'] },
  captcha: { hp: 185, spd: 0.62, r: 0.28, w: 5, str: 10, ab: 'shield', cd: 6, n: ["קאפצ'ה", 'CAPTCHA'], d: ['נותן מגן לכל מי שלידו. בטוח שהוא לא רובוט.', 'Shields everyone nearby. Definitely not a robot.'] },
  banner: { hp: 13500, spd: 0.3, r: 0.8, boss: 1, size: 0.95, w: 5, str: 5, ab: 'consent', cd: 9, n: ['באנר העוגיות', 'The Cookie Banner'], t: ['לאשר הכול? לאשר הכול. לאשר הכול!', 'Accept all? Accept all. ACCEPT ALL!'], d: ['מכסה גיבורים בחלונות קופצים. נגיעה סוגרת אותם.', 'Covers heroes with pop-ups. Tap to close them.'] },

  piggy: { hp: 150, spd: 1.15, r: 0.26, w: 9, str: 9, loot: 1, res: {}, n: ['חזרזהב', 'Loot Piggy'], d: ['לא נוגעת בעוגייה. מלאה בזהב ובשוקולד צ\'יפס!', 'Leaves the cookie alone. Full of gold and chocolate chips!'] },
  chicken: { hp: 1, spd: 0.4, r: 0.22, w: 9, str: 12, hiddenDex: 1, n: ['תרנגולת', 'Chicken'], d: ['הייתה פעם מפלצת. עכשיו היא תרנגולת.', 'It used to be a monster. Now it is a chicken.'] },
};
for (const k in MOBS) MOBS[k].id = k;
export const BOSS_OF = ['blobert', 'ginger', 'yeti', 'count', 'toasty', 'banner'];
// how much trouble one of them is, used to size waves
export const threat = (m) => m.hp * (0.55 + 0.45 * Math.min(2, m.spd / 0.8)) * (1 + (m.armor || 0) * 0.9) * (m.fly > 0.3 ? 1.12 : 1) * (m.split ? 1 + (m.split[1] * (m.split[3] ?? 0.12)) * 0.9 : 1) * (m.ab === 'revive' ? 1.45 : m.ab === 'egg' ? 1.5 : m.ab === 'feed' ? 1.25 : m.ab === 'heal' || m.ab === 'shield' ? 1.35 : m.ab === 'copy' ? 1.6 : m.regen ? 1.15 : 1);
