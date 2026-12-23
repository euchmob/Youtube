// The hungry. Every one of them has a trick of its own. Text is [Hebrew, English].
// hp, spd: base values, waves scale hp. res: damage multiplier per kind (above 1 hurts more). t: traits shown as badges.
// g: the trick, handled in sim/tricks.js. w: the world it belongs to. cnt: how it likes to come (few, many, one).
const X = 1.75, V = 0.35;
export const MOBS = {
  // Mushroom Meadow
  slime: { hp: 40, spd: 0.8, r: 0.25, w: 0, g: 'merge', res: { fire: X }, t: ['merge'], n: ['ליימי', 'Limey'], d: ['שני סליימים שנוגעים זה בזה הופכים לאחד גדול.', 'Two slimes that touch become one big slime.'] },
  shroom: { hp: 112, spd: 0.52, r: 0.28, w: 0, g: 'spore', res: { fire: X, poison: 0 }, t: ['big'], n: ['פטריק', 'Shroomer'], d: ['כשהוא מת הוא מפזר נבגים שמרדימים גיבורים. נגיעה בגיבור מעירה אותו.', 'Dies in a cloud of spores that puts heroes to sleep. Tap a hero to wake it.'] },
  goblin: { hp: 34, spd: 1.42, r: 0.2, w: 0, g: 'steal', res: {}, t: ['fast', 'thief'], n: ['גובלין חטיפים', 'Snack Goblin'], d: ['גונב זהב מכל גיבור שהוא עובר לידו. לתפוס אותו, והכול חוזר עם ריבית.', 'Steals gold from every hero it passes. Catch it and you get it all back, with interest.'] },
  snail: { hp: 100, spd: 0.45, r: 0.28, armor: 0.6, w: 0, g: 'shell', res: { sharp: 0.6, poison: X, smash: 1.4 }, t: ['armor'], n: ['שבלול משוריין', 'Tank Snail'], d: ['מתכנס בקונכייה כשכואב לו, ומשאיר שביל רירי שמזרז את מי שמאחוריו.', 'Hides in its shell when hurt, and leaves a slimy trail that speeds up everyone behind.'] },
  mosquito: { hp: 36, spd: 1.05, r: 0.2, fly: 0.62, w: 0, g: 'bite', res: { shock: X }, t: ['fly'], n: ['יתוש של 3 בלילה', '3 AM Mosquito'], d: ['נוחת על גיבור ועוקץ. מי שמתגרד תוקף לאט.', 'Lands on a hero and bites. Heroes who scratch attack slowly.'] },
  mole: { hp: 92, spd: 0.72, r: 0.25, w: 0, g: 'dig', res: { smash: X }, t: ['hidden'], n: ['חפרפרת', 'Moley'], d: ['מתחפר, ואז אי אפשר לפגוע בו. מכה מוחצת באדמה מוציאה אותו מסוחרר.', 'Digs in, and nothing can hit it. A smash on the ground pops it out dizzy.'] },
  hedgehog: { hp: 124, spd: 0.6, r: 0.25, w: 0, g: 'prick', res: { sharp: 0.5, magic: X }, t: ['mirror'], n: ['קוצי', 'Prickles'], d: ['כל פגיעה שישית מחזירה קוץ שמהמם את מי שתקף.', 'Every sixth hit sends a spike back that stuns the attacker.'] },
  blobert: { hp: 1500, spd: 0.36, r: 0.6, w: 0, boss: 1, g: 'blob', cd: 9, res: { fire: 1.4 }, t: ['boss', 'split'], n: ['המלך בלובי', 'King Blobert'], q: ['מלך כל הסליימים', 'King of all slimes'], d: ['בולע סליימים כדי להתרפא, קופץ קדימה ונוחת על כולם.', 'Swallows slimes to heal, leaps ahead and lands on everybody.'] },

  // Candy Kingdom
  gummy: { hp: 74, spd: 0.75, r: 0.24, w: 1, g: 'regen', res: { smash: 0.5, fire: X }, t: ['regen'], n: ['דובי גומי', 'Gummy Bear'], d: ['מחלים לבד מהר. אש או רעל עוצרים את זה, ומכות סתם קופצות ממנו.', 'Heals itself fast. Fire or poison stop that, and smashes just bounce off.'] },
  donut: { hp: 66, spd: 0.6, r: 0.26, w: 1, g: 'accel', res: { ice: 1.4 }, t: ['fast'], n: ['דונאט דוהר', 'Rolling Donut'], d: ['מאיץ בלי סוף. במהירות גבוהה הוא מתנגש בסיבוב ומתעלף.', 'Keeps speeding up. Too fast, and it crashes in the next corner.'] },
  cupcake: { hp: 96, spd: 0.62, r: 0.26, w: 1, g: 'heal', cd: 3, res: { poison: X }, t: ['heal'], n: ['קאפקייק חובשת', 'Medic Cupcake'], d: ['שולחת דובדבן מרפא למי שהכי פצוע לידה. כדאי להתחיל בה.', 'Sends a healing cherry to whoever is hurt the most. Take her out first.'] },
  gumball: { hp: 140, spd: 0.58, r: 0.27, w: 1, g: 'spill', res: { sharp: 1.4 }, t: ['big', 'split'], n: ['מכונת מסטיקים', 'Gumball Machine'], d: ['כל כמה מכות נופל ממנה עוד מסטיק שרץ לבד.', 'Every few hits another gumball falls out and runs off.'] },
  ball: { hp: 16, spd: 1.3, r: 0.14, w: 1, size: 0.8, g: 'hop', res: {}, t: ['fast'], n: ['מסטיק', 'Gumball'], d: ['קופץ מעל מחסומים ומעל כל מה שמונח על השביל.', 'Bounces over barriers and over anything lying on the road.'] },
  cotton: { hp: 62, spd: 0.8, r: 0.25, fly: 0.7, w: 1, g: 'sugar', cd: 4.5, res: { ice: X, shock: 0.5 }, t: ['fly', 'shield'], n: ['ענן סוכר', 'Cotton Cloud'], d: ['ממטיר סוכר: כל מי שמתחתיו מקבל שלוש בועות מגן.', 'Rains sugar: everyone below gets three shield bubbles.'] },
  gingerman: { hp: 118, spd: 0.85, r: 0.23, w: 1, g: 'limbs', res: { smash: 1.4 }, t: ['big'], n: ["ג'ינג'י", 'Gingy'], d: ['מאבד איברים כשפוגעים בו. בסוף נשאר רק הראש, והוא הכי מהיר.', 'Loses limbs as it gets hurt. In the end only the head is left, and it is the fastest.'] },
  krembo: { hp: 84, spd: 0.7, r: 0.25, w: 1, g: 'foil', bub: 10, res: { smash: 1.5 }, t: ['bubble'], n: ['קרמבו עטוף', 'Wrapped Krembo'], d: ['עשר הפגיעות הראשונות רק מקלפות את העטיפה. לא משנה כמה הן חזקות.', 'The first ten hits only peel the foil, no matter how strong they are.'] },
  ginger: { hp: 2600, spd: 0.4, r: 0.6, armor: 0.25, w: 1, boss: 1, g: 'slam', cd: 9, res: { smash: 1.3 }, t: ['boss', 'armor'], n: ["ג'ינג'רזילה", 'Gingerzilla'], q: ['אף אחד לא ינשנש אותו שוב', 'Nobody nibbles him again'], d: ['חובט ומהמם. בכל רבע חיים הוא נושך כפתור סוכרייה, ומתחסן ממה שהכי כאב לו.', 'Slams and stuns. At every quarter of his health he eats a gumdrop button and resists whatever hurt him most.'] },

  // Frozen Fjord
  snowman: { hp: 128, spd: 0.6, r: 0.27, w: 2, g: 'head', res: { ice: V, fire: X }, t: ['revive'], n: ['איש שלג עצבני', 'Grumpy Snowman'], d: ['הגוף נשבר, והראש ממשיך להתגלגל לבד.', 'The body breaks, and the head keeps rolling on its own.'] },
  snowhead: { hp: 44, spd: 1.35, r: 0.18, w: 2, noDex: 1, g: '', res: { ice: V, fire: X }, t: ['fast'], n: ['ראש של איש שלג', 'Snowman Head'], d: ['מתגלגל. עדיין עצבני.', 'Rolling. Still grumpy.'] },
  wolf: { hp: 62, spd: 1.35, r: 0.24, w: 2, g: 'pack', res: { ice: 0.5, fire: 1.4 }, t: ['fast', 'swarm'], n: ['זאב קרח', 'Frost Wolf'], d: ['ככל שהלהקה גדולה הם רצים מהר יותר. כשהמנהיג מת כולם נבהלים אחורה.', 'The bigger the pack, the faster they run. When the leader dies they all panic.'] },
  golem: { hp: 340, spd: 0.42, r: 0.36, armor: 0.35, w: 2, g: 'icy', steady: 1, res: { ice: 0.2, fire: X }, t: ['steady', 'armor', 'big'], n: ['גולם קרח', 'Ice Golem'], d: ['אי אפשר להאט אותו או להזיז אותו. השביל מאחוריו חלק, וכולם מחליקים קדימה.', 'Cannot be slowed or moved. The road behind it is slick, and everyone slides ahead.'] },
  owl: { hp: 74, spd: 1.05, r: 0.23, fly: 0.75, w: 2, g: 'glide', hide: 1, res: { magic: 1.4 }, t: ['fly', 'hidden'], n: ['ינשוף שלג', 'Snow Owl'], d: ['בלתי נראה מרחוק, וחותך פינות באוויר. אצבע עליו חושפת אותו.', 'Invisible from afar, and cuts corners in the air. A finger on it reveals it.'] },
  seal: { hp: 90, spd: 0.8, r: 0.24, w: 2, g: 'skate', res: { ice: 0.5, shock: X }, t: ['fast'], n: ['כלב ים על סקייט', 'Skater Seal'], d: ['טס בישורת וחותך סיבובים. מאט רק כשהוא פונה.', 'Flies down straights and cuts corners. Slows only when it turns.'] },
  fisher: { hp: 130, spd: 0.55, r: 0.26, w: 2, g: 'hook', cd: 6, res: { sharp: 1.4 }, t: ['heal'], n: ['דייג קרח', 'Ice Fisher'], d: ['זורק חכה ומושך את המוב האחרון בתור קדימה.', 'Casts a line and yanks the last mob in the queue forward.'] },
  mammoth: { hp: 520, spd: 0.4, r: 0.4, w: 2, g: 'trample', res: { ice: 0.5, poison: 1.5, magic: 1.3 }, t: ['big', 'steady'], steady: 0.5, n: ['ממותה בצמר', 'Woolly Mammoth'], d: ['רומסת כל מחסום במכה אחת. בכל רבע חיים שיורד לה היא נוגחת קדימה.', 'Tramples every barrier in one stomp. Every quarter of health lost, it charges.'] },
  yeti: { hp: 4200, spd: 0.36, r: 0.6, w: 2, boss: 1, g: 'yeti', cd: 8, steady: 0.5, res: { ice: 0.3, fire: 1.3 }, t: ['boss', 'steady'], n: ['ייטי מייטי', 'Mighty Yeti'], q: ['רק רצה חיבוק. ואת העוגייה.', 'Just wanted a hug. And the cookie.'], d: ['כולא גיבורים בקוביות קרח. נגיעות שוברות את הקרח. כשהוא מתעצבן יורדת מפולת.', 'Locks heroes in blocks of ice. Tapping cracks them. When he gets angry, an avalanche comes down.'] },

  // Haunted Hollow
  zombie: { hp: 130, spd: 0.56, r: 0.24, w: 3, g: 'eat', res: { poison: 0.2, fire: X }, t: ['revive'], n: ['זומבי רעב', 'Hungry Zombie'], d: ['אוכל מובים שמתו לידו וגדל. קם פעם אחת, אלא אם הוא נשרף.', 'Eats mobs that die near it and grows. Gets up once, unless it burned.'] },
  ghost: { hp: 84, spd: 0.75, r: 0.24, w: 3, g: 'possess', fly: 0.14, ghost: 1, res: { magic: X }, t: ['ghost'], n: ['רוח רפאים', 'Shy Ghost'], d: ['רק קסם באמת פוגע בו. כשהוא מת הוא נכנס במוב אחר ומחזק אותו.', 'Only magic really hurts it. When it dies it slips into another mob and makes it stronger.'] },
  skeleton: { hp: 110, spd: 0.88, r: 0.22, w: 3, g: 'guard', res: { poison: 0, sharp: 0.6, smash: X }, t: ['armor'], n: ['שלדון', 'Sheldon'], d: ['המגן שלו חוסם כל מה שבא מלפנים. מאחור הוא רק עצמות.', 'His shield stops anything from the front. From behind he is only bones.'] },
  pumpkin: { hp: 125, spd: 0.8, r: 0.27, w: 3, g: 'fuse', res: { ice: X, fire: 0.5 }, t: ['bomb'], n: ['דלעת נפץ', 'Bomb-kin'], d: ['הפגיעה הראשונה מדליקה פתיל. אם היא לא מתה תוך חמש שניות: בום על הגיבורים.', 'The first hit lights a fuse. If it is not dead in five seconds: boom, heroes stunned.'] },
  spider: { hp: 50, spd: 1.4, r: 0.25, w: 3, g: 'web', res: { fire: 1.4 }, t: ['swarm', 'fast'], n: ['עכבישון', 'Itsy Bitsy'], d: ['מי שהורג עכביש נשאר עם קורים בידיים ותוקף לאט.', 'Whoever kills a spider gets webs on their hands and attacks slowly.'] },
  bat: { hp: 58, spd: 1.2, r: 0.2, fly: 0.75, w: 3, g: 'dodge', res: {}, t: ['fly', 'dodge'], n: ['עטלף', 'Batty'], d: ['מתחמק מכל שתי יריות מתוך שלוש. מפיצוץ אי אפשר להתחמק.', 'Dodges two shots out of three. Nobody dodges an explosion.'] },
  mirror: { hp: 150, spd: 0.6, r: 0.28, w: 3, g: 'reflect', res: { magic: 0, smash: X, shock: 1.3 }, t: ['mirror'], n: ['מראה רדופה', 'Haunted Mirror'], d: ['מחזירה קרניים וקסם אל מי ששלח. חפץ כבד פשוט שובר אותה.', 'Sends beams and magic back to the sender. A heavy object simply breaks it.'] },
  digger: { hp: 170, spd: 0.5, r: 0.26, w: 3, g: 'raise', cd: 6, res: { magic: 1.4 }, t: ['heal'], n: ['קברן', 'Gravedigger'], d: ['כל כמה שניות הוא חופר ומחזיר את המוב האחרון שמת.', 'Every few seconds he digs and brings back the last mob that died.'] },
  count: { hp: 5400, spd: 0.4, r: 0.55, w: 3, boss: 1, g: 'count', cd: 9, res: { fire: 1.3, poison: 0.4 }, t: ['boss', 'heal'], n: ["הרוזן קראנצ'ולה", 'Count Crunchula'], q: ['הביא חלב מהבית', 'Brought his own milk'], d: ['מתפרק לעטלפים ומתחבר מחדש רחוק יותר. נושך גיבור ומחלים ממנו.', 'Falls apart into bats and comes together further on. Bites a hero to heal himself.'] },

  // Lava Forge
  magma: { hp: 170, spd: 0.6, r: 0.28, w: 4, g: 'magma', res: { fire: 0, ice: X }, t: ['split', 'fire'], n: ['קוביית מגמה', 'Magma Block'], d: ['מתפצלת לשתיים. קרח הופך אותה לאבן: עומדת במקום, אבל קשה יותר.', 'Splits in two. Ice turns it to stone: it stops, but gets harder.'] },
  imp: { hp: 88, spd: 0.95, r: 0.2, w: 4, g: 'portal', cd: 4.5, res: { fire: 0.4, magic: 1.4 }, t: ['fast'], n: ['שדון', 'Impatient Imp'], d: ['פותח שער ולוקח איתו קדימה את כל מי שלידו.', 'Opens a portal and takes everyone near along with him.'] },
  knight: { hp: 260, spd: 0.5, r: 0.28, armor: 0.7, w: 4, g: 'protect', res: { sharp: 0.7, poison: 1.4 }, t: ['armor'], n: ['אביר אובסידיאן', 'Obsidian Knight'], d: ['שומר ראש: חוטף חצי מהנזק במקום מי שהולך לידו.', 'A bodyguard: takes half the damage meant for whoever walks beside him.'] },
  ember: { hp: 150, spd: 0.62, r: 0.24, w: 4, g: 'burnout', res: { fire: 0, ice: 2 }, t: ['fast', 'fire'], n: ['ראש חם', 'Hothead'], d: ['שורף את עצמו: כל שנייה פחות חיים ויותר מהירות.', 'Burns himself up: every second less health and more speed.'] },
  phoenix: { hp: 118, spd: 0.95, r: 0.24, fly: 0.75, w: 4, g: 'egg', res: { fire: 0, ice: 1.4 }, t: ['fly', 'revive'], n: ['עוף החול', 'Phoenix'], d: ['משאיר ביצה. אם לא שוברים אותה הוא בוקע שוב.', 'Leaves an egg. Break it, or it hatches again.'] },
  egg: { hp: 66, spd: 0, r: 0.22, w: 4, g: 'hatch', noDex: 1, res: { smash: X }, t: [], n: ['ביצת עוף החול', 'Phoenix Egg'], d: ['לשבור. מהר.', 'Break it. Quickly.'] },
  chameleon: { hp: 210, spd: 0.65, r: 0.26, w: 4, g: 'adapt', res: {}, t: ['adapt'], n: ['זיקית לבה', 'Lava Chameleon'], d: ['מתחסנת מסוג הנזק האחרון שפגע בה. צריך לפחות שניים.', 'Becomes immune to the last kind of damage that hit it. You need at least two.'] },
  balloon: { hp: 190, spd: 0.6, r: 0.36, fly: 0.95, w: 4, g: 'carry', res: { sharp: X, fire: 0.5 }, t: ['fly', 'big'], n: ['כדור פורח', 'Hot Air Balloon'], d: ['נושא ארבעה מובים מעל הכול. פוצצתם? הם נופלים וממשיכים ברגל.', 'Carries four mobs above it all. Pop it, and they fall and go on by foot.'] },
  toasty: { hp: 8000, spd: 0.36, r: 0.7, w: 4, boss: 1, g: 'toast', cd: 8, res: { fire: 0, ice: 1.3 }, t: ['boss', 'fly'], n: ['דרקון טוסטי', 'Toasty the Dragon'], q: ['קריספי מבחוץ, זועם מבפנים', 'Crispy outside, furious inside'], d: ['ממריא ונוחת לסירוגין. באוויר הוא יורק טוסטים, על האדמה הוא נושף אש.', 'Takes off and lands in turns. In the air he spits toast, on the ground he breathes fire.'] },

  // The Internet
  virus: { hp: 104, spd: 0.88, r: 0.23, w: 5, g: 'infect', cd: 5, res: { magic: 1.4, poison: 0.2 }, t: ['swarm'], n: ['וירוס', 'Virus'], d: ['מדביק את המוב הקרוב, והוא הופך לווירוס בעצמו.', 'Infects the nearest mob, which becomes a virus too.'] },
  popup: { hp: 150, spd: 0.76, r: 0.3, w: 5, g: 'popup', res: { sharp: 1.3 }, t: ['split'], n: ['פופ־אפ', 'Pop-up Ad'], d: ['סגרת אחד? הנה עוד שניים. ועוד אחד על הגיבור שסגר אותו.', 'Closed one? Here are two more. And one on the hero who closed it.'] },
  spam: { hp: 34, spd: 1.25, r: 0.2, fly: 0.65, w: 5, g: 'bulk', res: { smash: 1.4 }, t: ['fly', 'swarm'], n: ['ספאם', 'Spam'], d: ['מגיע בתפוצת נאט״ו. כל אחד שנשאר לבד שולח את עצמו שוב.', 'Comes in bulk. Any one left alone sends itself again.'] },
  troll: { hp: 420, spd: 0.48, r: 0.36, w: 5, g: 'taunt', res: { magic: 1.4 }, t: ['big'], n: ['טרול אינטרנט', 'Internet Troll'], d: ['מכריח את כל הגיבורים לידו לתקוף רק אותו.', 'Forces every hero nearby to attack only him.'] },
  emoji: { hp: 175, spd: 0.7, r: 0.27, w: 5, g: 'mood', cd: 4, res: {}, t: ['adapt'], n: ["אימוג'י במצב רוח", 'Moody Emoji'], d: ['כועס: רץ. שמח: מחלים. בוכה: איטי ורטוב. מגניב: כמעט לא נפגע.', 'Angry: runs. Happy: heals. Crying: slow and wet. Cool: hardly gets hurt.'] },
  captcha: { hp: 190, spd: 0.6, r: 0.28, w: 5, g: 'captcha', cd: 7, res: { shock: X }, t: ['shield', 'robot'], n: ["קאפצ'ה", 'CAPTCHA'], d: ['נותן מגן לכולם. נגיעה על "אני לא רובוט" שוברת אותו מיד.', 'Shields everyone. Tap "I am not a robot" to break it at once.'] },
  ransom: { hp: 200, spd: 0.55, r: 0.26, w: 5, g: 'lock', cd: 8, res: { shock: X, sharp: 0.7 }, t: ['robot', 'thief'], n: ['כופרה', 'Ransomware'], d: ['נועלת גיבור בשרשראות עד שהיא מתה.', 'Locks a hero in chains until she is dead.'] },
  incognito: { hp: 140, spd: 0.7, r: 0.24, w: 5, g: 'veil', res: { sharp: 1.3 }, t: ['hidden'], n: ['גלישה בסתר', 'Incognito'], d: ['מסתירה את כל מי שהולך לידה. רק אותה רואים.', 'Hides everyone who walks beside him. He himself can be seen.'] },
  banner: { hp: 13500, spd: 0.3, r: 0.8, w: 5, boss: 1, g: 'banner', cd: 8, res: { shock: 1.2 }, t: ['boss', 'shield'], n: ['באנר העוגיות', 'The Cookie Banner'], q: ['לאשר הכול? לאשר הכול. לאשר הכול!', 'Accept all? Accept all. ACCEPT ALL!'], d: ['מכסה גיבורים בחלונות קופצים. מוגן לגמרי עד שמוצאים את כפתור הסירוב.', 'Covers heroes with pop-ups. Fully protected until you find the reject button.'] },

  // Anywhere
  milk: { hp: 17000, spd: 0.32, r: 0.7, w: 6, boss: 1, g: 'milk', cd: 10, res: { ice: 1.25, fire: 0.8 }, t: ['boss'], n: ['כוס החלב', 'The Glass of Milk'], q: ['הסיוט הכי גדול של כל עוגייה', 'Every cookie’s worst nightmare'], d: ['מציפה את השביל בחלב. כולם צפים קדימה, והגיבורים נרטבים.', 'Floods the road with milk. Everyone floats ahead and heroes get soaked.'] },
  piggy: { hp: 150, spd: 1.1, r: 0.26, w: 9, g: 'loot', res: {}, t: ['loot'], n: ['חזרזהב', 'Loot Piggy'], d: ["לא נוגעת בעוגייה. מלאה בזהב ובשוקולד צ'יפס!", 'Leaves the cookie alone. Full of gold and chocolate chips!'] },
  chicken: { hp: 1, spd: 0.4, r: 0.22, w: 9, hiddenDex: 1, g: '', res: {}, t: [], n: ['תרנגולת', 'Chicken'], d: ['הייתה פעם מפלצת. עכשיו היא תרנגולת.', 'It used to be a monster. Now it is a chicken.'] },
  frog: { hp: 1, spd: 0.5, r: 0.2, w: 9, hiddenDex: 1, g: '', res: {}, t: [], n: ['צפרדע', 'Frog'], d: ['קוואק.', 'Ribbit.'] },
};
for (const k in MOBS) { const m = MOBS[k]; m.id = k; m.res = m.res || {}; m.armor = m.armor || 0; }
export const MOB_IDS = Object.keys(MOBS);
export const BOSS_OF = ['blobert', 'ginger', 'yeti', 'count', 'toasty', 'banner', 'milk'];
export const DEX = MOB_IDS.filter((k) => !MOBS[k].noDex);

export const TRAITS = {
  fly: { ic: '🪽', n: ['מעופף', 'Flying'], use: ['foxy', 'bzzz', 'meownja'] }, armor: { ic: '🛡️', n: ['שריון', 'Armoured'], use: ['ribbit', 'draky', 'granny'] }, bubble: { ic: '🫧', n: ['בועות', 'Bubbles'], use: ['falafel', 'viking', 'tako'] }, ghost: { ic: '👻', n: ['רוח', 'Ghostly'], use: ['uni', 'blorp', 'bunny'] },
  hidden: { ic: '🕶️', n: ['נסתר', 'Hidden'], use: ['meownja'] }, regen: { ic: '💗', n: ['מחלים', 'Heals itself'], use: ['ribbit', 'draky'] }, revive: { ic: '🔁', n: ['חוזר לחיים', 'Comes back'], use: ['chompy', 'draky'] }, steady: { ic: '🧱', n: ['לא מואט', 'Unslowable'], use: ['turtle', 'robo'] },
  split: { ic: '➗', n: ['מתפצל', 'Splits'], use: ['boom', 'chompy'] }, swarm: { ic: '🐜', n: ['נחיל', 'Swarm'], use: ['boom', 'viking', 'blorp'] }, fast: { ic: '💨', n: ['מהיר', 'Fast'], use: ['pengwiz', 'turtle', 'bzzz'] }, heal: { ic: '➕', n: ['עוזר לאחרים', 'Helps others'], use: ['granny', 'foxy'] },
  shield: { ic: '🔰', n: ['נותן מגן', 'Gives shields'], use: ['zap', 'falafel'] }, big: { ic: '🐘', n: ['ענק', 'Huge'], use: ['robo', 'ribbit', 'chompy'] }, boss: { ic: '👑', n: ['בוס', 'Boss'], use: ['granny', 'robo'] }, thief: { ic: '💰', n: ['גנב', 'Thief'], use: ['foxy', 'pengwiz'] },
  dodge: { ic: '🌀', n: ['מתחמק', 'Dodges'], use: ['falafel', 'viking', 'boom'] }, mirror: { ic: '🪞', n: ['מחזיר מכות', 'Hits back'], use: ['boom', 'viking', 'ribbit'] }, adapt: { ic: '🦎', n: ['מסתגל', 'Adapts'], use: ['draky', 'zap', 'uni'] }, merge: { ic: '🧬', n: ['מתמזג', 'Merges'], use: ['boom', 'draky'] },
  bomb: { ic: '💣', n: ['מתפוצץ', 'Explodes'], use: ['pengwiz', 'granny'] }, robot: { ic: '🤖', n: ['מכונה', 'Machine'], use: ['zap', 'tako'] }, fire: { ic: '🔥', n: ['בוער', 'Burning'], use: ['pengwiz', 'tako'] }, loot: { ic: '🎁', n: ['שלל', 'Loot'], use: [] },
};

// what an elite can be on top of itself
export const AFFIX = {
  giant: { ic: '🗿', c: '#ffb04a', n: ['ענק', 'Giant'], f: (m) => { m.hp = m.max *= 2.3; m.size *= 1.32; m.spd *= 0.86; } },
  swift: { ic: '💨', c: '#6aeaff', n: ['זריז', 'Swift'], f: (m) => { m.spd *= 1.4; } },
  bubbly: { ic: '🫧', c: '#ff9aea', n: ['מבועבע', 'Bubbly'], f: (m) => { m.bub += 12; } },
  tough: { ic: '🛡️', c: '#b9c4d8', n: ['משוריין', 'Armoured'], f: (m) => { m.armor = Math.max(m.armor, 0.6); } },
  leech: { ic: '💗', c: '#ff5a7a', n: ['מחלים', 'Healing'], f: (m) => { m.regen += 0.03; } },
  steady: { ic: '🧱', c: '#c9a06a', n: ['עקשן', 'Stubborn'], f: (m) => { m.steady = 1; } },
  twin: { ic: '👯', c: '#c98aff', n: ['כפול', 'Twin'], f: (m) => { m.twin = 1; } },
  chief: { ic: '📣', c: '#ffe14a', n: ['מפקד', 'Commander'], f: (m) => { m.chief = 1; } },
};
export const AFFIX_IDS = Object.keys(AFFIX);

// how much trouble one of them is, used to size waves
const EXTRA = { merge: 1.05, spore: 1.1, steal: 1, shell: 1.2, bite: 1.05, dig: 1.35, prick: 1.1, regen: 1.3, accel: 1.15, heal: 1.45, spill: 1.45, hop: 1, sugar: 1.4, limbs: 1.1, foil: 1.35, head: 1.4, pack: 1.2, icy: 1.25, glide: 1.4, skate: 1.1, hook: 1.3, trample: 1.15, eat: 1.6, possess: 1.4, guard: 1.35, fuse: 1.1, web: 1.05, dodge: 1.35, reflect: 1.25, raise: 1.7, magma: 1.7, portal: 1.35, protect: 1.35, burnout: 0.95, egg: 1.6, adapt: 1.3, carry: 2.2, infect: 1.4, popup: 1.6, bulk: 1.1, taunt: 1.2, mood: 1.25, captcha: 1.5, lock: 1.25, veil: 1.5 };
export const threat = (m) => m.hp * (0.55 + 0.45 * Math.min(2, m.spd / 0.8)) * (1 + (m.armor || 0) * 0.8) * (m.fly > 0.3 ? 1.12 : 1) * (EXTRA[m.g] || 1);
