// Chaos cards: pick one of three every few waves. r = rarity 0 common, 1 rare, 2 legendary. max = how many times it can be taken.
// tag: build (asks for a certain kind of team), power, gold, safe, control, magic, chaos
import { rng } from '../core/util.js';
const C = (id, r, ic, tag, n, d, f, max = 1) => ({ id, r, ic, tag, n, d, f, max });

export const CARDS = [
  // ---- the classics
  C('coffee', 0, '☕', 'power', ['אספרסו כפול', 'Double Espresso'], ['כל הדמויות תוקפות 12% מהר יותר.', 'All heroes attack 12% faster.'], (m) => { m.rate *= 1.12; }, 4),
  C('protein', 0, '💪', 'power', ['אבקת חלבון', 'Protein Powder'], ['כל הדמויות עושות 13% יותר נזק.', 'All heroes deal 13% more damage.'], (m) => { m.dmg *= 1.13; }, 4),
  C('glasses', 0, '🤓', 'power', ['משקפיים חדשים', 'New Glasses'], ['טווח גדול יותר ב־10% לכולם.', '10% more range for everyone.'], (m) => { m.range *= 1.1; }, 3),
  C('wallet', 0, '👛', 'gold', ['ארנק מהרצפה', 'Found a Wallet'], ['זהב מיידי, ועוד קצת בסוף כל גל.', 'Gold right now, and a bit more after every wave.'], (m, g) => { m.waveGold += 0.2; g.earn(100 + g.wave * 20); }, 3),
  C('plaster', 0, '🩹', 'safe', ['פלסטר לעוגייה', 'Cookie Plaster'], ['העוגייה מקבלת בחזרה 4 חיים.', 'The cookie gets 4 lives back.'], (m, g) => g.heal(4), 9),
  C('sale', 0, '🏷️', 'gold', ['סוף עונה', 'End of Season Sale'], ['דמויות חדשות עולות 15% פחות.', 'New heroes cost 15% less.'], (m) => { m.cost *= 0.85; }, 2),
  C('banana', 0, '🍌', 'control', ['קליפות בננה', 'Banana Peels'], ['מובים מחליקים פתאום ונעצרים לשנייה.', 'Mobs randomly slip and stop for a second.'], (m) => { m.banana += 1; }, 2),
  C('chili', 0, '🌶️', 'power', ['חריף על הכול', 'Chili on Everything'], ['לכל פגיעה יש סיכוי להדליק את המטרה.', 'Every hit has a chance to set its target on fire.'], (m) => { m.ignite += 0.12; }, 2),
  C('icecube', 0, '🧊', 'control', ['קוביות קרח', 'Ice Cubes'], ['האטות והקפאות חזקות וארוכות יותר ב־30%.', 'Slows and freezes are 30% stronger and longer.'], (m) => { m.chill *= 1.3; }, 2),
  C('magic', 0, '🪄', 'magic', ['שרביט טעון', 'Charged Wand'], ['הכישופים נטענים 30% מהר יותר.', 'Spells recharge 30% faster.'], (m) => { m.spell *= 0.7; }, 2),
  C('dice', 1, '🎲', 'power', ['מזל של מתחילים', "Beginner's Luck"], ['סיכוי של 12% למכה קריטית לכולם.', '12% critical chance for everyone.'], (m) => { m.crit += 0.12; }, 2),
  C('domino', 1, '💥', 'chaos', ['דומינו', 'Domino'], ['מובים מתפוצצים כשהם מתים ופוגעים בשכנים.', 'Mobs explode when they die and hurt their neighbours.'], (m) => { m.domino += 0.12; }, 2),
  C('rent', 1, '🤑', 'gold', ['דמי מעבר', 'Toll Road'], ['כל מוב שווה 25% יותר זהב.', 'Every mob is worth 25% more gold.'], (m) => { m.gold *= 1.25; }, 2),
  C('chem', 1, '🧪', 'build', ['שיעור כימיה', 'Chemistry Class'], ['תגובות בין יסודות חזקות פי שניים.', 'Elemental reactions are twice as strong.'], (m) => { m.react *= 2; }, 2),
  C('sumo', 1, '🏋️', 'control', ['ארוחת צהריים כבדה', 'Heavy Lunch'], ['המובים שמנים ואיטיים יותר ב־12%.', 'Mobs are chubby and 12% slower.'], (m) => { m.mobSpd *= 0.88; m.mobSize *= 1.14; }, 2),
  C('workshop', 1, '🔧', 'gold', ['קורס השתלמות', 'Training Course'], ['שדרוגים עולים 15% פחות.', 'Upgrades cost 15% less.'], (m) => { m.up *= 0.85; }, 2),
  C('duckrain', 1, '🦆', 'chaos', ['מנוי לברווזים', 'Duck Subscription'], ['ברווז ענק נופל לבד בתחילת כל גל.', 'A giant duck drops by itself at the start of every wave.'], (m) => { m.ducks += 1; }, 3),
  C('bighead', 1, '🎈', 'power', ['ראש גדול', 'Big Head Mode'], ['לדמויות יש ראש ענק ו־20% יותר נזק.', 'Heroes get huge heads and 20% more damage.'], (m) => { m.dmg *= 1.2; m.head += 0.45; }, 2),
  C('pigs', 1, '🐷', 'gold', ['חוות חזרזהבים', 'Piggy Farm'], ['חזרזהב מגיעה בכל גל.', 'A loot piggy shows up every wave.'], (m) => { m.pigs += 1; }, 2),
  C('lottery', 2, '🐔', 'chaos', ['הגרלת התרנגולות', 'Chicken Lottery'], ['אחד מכל עשרה מובים מגיע כתרנגולת.', 'One in ten mobs arrives as a chicken.'], (m) => { m.chicken += 0.1; }, 2),
  C('echo', 2, '👯', 'power', ['אקו', 'Echo'], ['לכל התקפה יש סיכוי של 22% לקרות פעמיים.', 'Every attack has a 22% chance to happen twice.'], (m) => { m.echo += 0.22; }, 2),
  C('shrink', 2, '🔬', 'power', ['קרן מכווצת', 'Shrink Ray'], ['כל המובים קטנים יותר, עם 15% פחות חיים.', 'All mobs are smaller, with 15% less health.'], (m) => { m.mobHp *= 0.85; m.mobSize *= 0.84; }, 2),
  C('spare', 2, '🍪', 'safe', ['עוגייה ספייר', 'Spare Cookie'], ['7 חיים, ועוד הצלה אחת כשהכול נגמר.', '7 lives, and one rescue when all is lost.'], (m, g) => { g.heal(7, true); m.revive += 1; }),
  C('lag', 2, '📶', 'control', ['לאגים', 'Lag Spike'], ['כל כמה שניות כל המובים נתקעים לרגע.', 'Every few seconds all mobs freeze for a moment.'], (m) => { m.lag += 1; }, 2),
  C('meteors', 2, '☄️', 'chaos', ['תחזית: מטאורים', 'Forecast: Meteors'], ['כל 14 מובים שמתים מביאים מטאור.', 'Every 14 kills bring down a meteor.'], (m) => { m.meteors += 1; }),

  // ---- where you stand and whom you bring
  C('lonely', 1, '🐺', 'build', ['זאב בודד', 'Lone Wolf'], ['דמות בלי שכנים עושה 45% יותר נזק.', 'A hero with no neighbours deals 45% more damage.'], (m) => { m.lonely += 0.45; }, 2),
  C('crowded', 0, '🏘️', 'build', ['שכונה צפופה', 'Tight Neighbourhood'], ['דמות עם 3 שכנים ומעלה תוקפת 25% מהר יותר.', 'A hero with 3 or more neighbours attacks 25% faster.'], (m) => { m.crowded += 0.25; }, 2),
  C('hills', 0, '⛰️', 'build', ['דירה עם נוף', 'Room With a View'], ['דמויות על גבעה עושות 40% יותר נזק.', 'Heroes on a hill deal 40% more damage.'], (m) => { m.hills += 0.4; }, 2),
  C('variety', 1, '🌈', 'build', ['נבחרת חלומות', 'Dream Team'], ['4% נזק לכולם על כל סוג דמות שונה במפה.', '4% damage for everyone per different hero on the map.'], (m) => { m.variety += 0.04; }, 2),
  C('cheap', 0, '🥙', 'build', ['אוכל רחוב', 'Street Food'], ['דמויות שעולות עד 150 עושות 35% יותר נזק.', 'Heroes that cost 150 or less deal 35% more damage.'], (m) => { m.cheap += 0.35; }, 2),
  C('ult', 2, '👑', 'build', ['בכירים בלבד', 'Senior Staff'], ['דמויות עם שלושה שדרוגים עושות 30% יותר נזק.', 'Heroes with all three upgrades deal 30% more damage.'], (m) => { m.ult += 0.3; }, 2),
  C('solo', 1, '🦄', 'build', ['מהדורה מוגבלת', 'Limited Edition'], ['דמות שיש ממנה רק אחת עושה 25% יותר נזק.', 'A hero that is one of a kind deals 25% more damage.'], (m) => { m.solo += 0.25; }, 2),
  C('duo', 1, '💞', 'build', ['הכי טובים בעולם', 'Best Friends Forever'], ['דמויות שיש להן צמד פעיל עושות 40% יותר נזק.', 'Heroes in an active duo deal 40% more damage.'], (m) => { m.duo += 0.4; }, 2),
  C('home', 0, '🏠', 'build', ['גב לעוגייה', 'Back to the Cookie'], ['דמויות שעומדות קרוב לעוגייה עושות 45% יותר נזק.', 'Heroes standing close to the cookie deal 45% more damage.'], (m) => { m.home += 0.45; }, 2),
  C('import', 0, '📦', 'build', ['ייבוא אישי', 'Bulk Import'], ['דמויות עולות 30% פחות, אבל כפילויות מתייקרות יותר.', 'Heroes cost 30% less, but copies get pricey faster.'], (m) => { m.cost *= 0.7; m.crowd += 0.25; }),
  C('snowball', 0, '⛄', 'build', ['ותק בעבודה', 'Seniority'], ['כל דמות מתחזקת ב־1.5% על כל גל שהיא על המפה.', 'Every hero gets 1.5% stronger for each wave it stays.'], (m) => { m.snowball += 0.015; }, 2),
  C('rest', 1, '😴', 'build', ['כוח של שינה', 'Power Nap'], ['אחרי 3 שניות בלי לתקוף, המכה הבאה כפולה.', 'After 3 quiet seconds the next attack hits twice as hard.'], (m) => { m.rest += 1; }, 2),

  // ---- power with a twist
  C('finisher', 0, '🪓', 'power', ['מכת חסד', 'Mercy Blow'], ['40% יותר נזק למובים עם פחות משליש חיים.', '40% more damage to mobs below a third of their health.'], (m) => { m.finisher += 0.4; }, 2),
  C('opener', 0, '🎬', 'power', ['רושם ראשוני', 'First Impression'], ['55% יותר נזק למובים שעוד לא נפגעו.', '55% more damage to mobs that are still fresh.'], (m) => { m.opener += 0.55; }, 2),
  C('bosshunt', 0, '🏹', 'power', ['צייד בוסים', 'Boss Hunter'], ['35% יותר נזק לבוסים.', '35% more damage to bosses.'], (m) => { m.boss += 0.35; }, 2),
  C('unfair', 1, '🥊', 'power', ['לא הוגן', 'Unfair Fight'], ['35% יותר נזק למי שתקוע, קפוא או מהופנט.', '35% more damage to anyone stuck, frozen or stunned.'], (m) => { m.stunX += 0.35; }, 2),
  C('belt', 1, '🥋', 'power', ['מתחת לחגורה', 'Below the Belt'], ['מכות קריטיות חזקות פי אחד וחצי, ועוד 5% סיכוי.', 'Critical hits are half again as strong, plus 5% chance.'], (m) => { m.critX *= 1.5; m.crit += 0.05; }, 2),
  C('hex', 2, '🔮', 'power', ['המכה ה־13', 'The 13th Hit'], ['כל מכה 13 על אותו מוב לוקחת לו 13% מהחיים.', 'Every 13th hit on a mob takes 13% of its life.'], (m) => { m.hex13 = 1; }),
  C('xl', 0, '💣', 'power', ['מידה XL', 'Size XL'], ['כל הפיצוצים גדולים יותר ב־25%.', 'All explosions are 25% bigger.'], (m) => { m.blast *= 1.25; }, 2),
  C('glue', 0, '🫠', 'control', ['דבק חזק', 'Strong Glue'], ['עננים, שלוליות ואש נשארים 50% יותר זמן.', 'Clouds, puddles and fire last 50% longer.'], (m) => { m.zone *= 1.5; }, 2),
  C('experts', 1, '🎓', 'power', ['מומחים', 'Specialists'], ['יכולות מיוחדות ועוזרים חזקים יותר ב־30%.', 'Special abilities and helpers are 30% stronger.'], (m) => { m.abil *= 1.3; }, 2),
  C('concrete', 0, '🧱', 'control', ['בטון מזוין', 'Reinforced Concrete'], ['חומות, שומרים ושלדים מחזיקים 60% יותר זמן.', 'Walls, guards and skeletons hold 60% longer.'], (m) => { m.wall *= 1.6; }, 2),
  C('pong', 1, '🏓', 'power', ['פינג פונג', 'Ping Pong'], ['לכל ירייה יש סיכוי של 30% לקפוץ למוב נוסף.', 'Every shot has a 30% chance to bounce to another mob.'], (m) => { m.rico += 0.3; }, 2),
  C('lab', 1, '🥼', 'build', ['מעבדה סודית', 'Secret Lab'], ['עמידויות של מובים נחלשות בחצי.', 'Mob resistances count only half.'], (m) => { m.lab = 1 - (1 - m.lab) * 0.5; }, 2),
  C('weakspot', 0, '🎯', 'build', ['נקודה רגישה', 'Weak Spot'], ['פגיעה בחולשה של מוב חזקה יותר ב־30%.', "Hitting a mob's weakness is 30% stronger."], (m) => { m.weak += 0.3; }, 2),
  C('opener2', 0, '🥫', 'power', ['פותחן קופסאות', 'Can Opener'], ['שריון של מובים שווה רק חצי.', 'Mob armour counts only half.'], (m) => { m.open = 1 - (1 - m.open) * 0.5; }, 2),
  C('contagion', 1, '🤧', 'power', ['מדבק', 'Contagious'], ['אש ורעל קופצים לשכן כשהמוב מת.', 'Fire and poison jump to a neighbour when a mob dies.'], (m) => { m.contagion += 1; }, 2),
  C('adrenaline', 0, '⚡', 'power', ['אדרנלין', 'Adrenaline'], ['מי שמביס מוב תוקף מהר יותר לשנייה וחצי.', 'Whoever defeats a mob attacks faster for a second and a half.'], (m) => { m.killHaste = 1; }),
  C('dawn', 0, '🌅', 'power', ['בוקר טוב', 'Good Morning'], ['ב־8 השניות הראשונות של כל גל כולם מהירים ב־40%.', 'Everyone is 40% faster for the first 8 seconds of a wave.'], (m) => { m.dawn += 0.4; }, 2),
  C('glass', 2, '🥂', 'power', ['הכול או כלום', 'All or Nothing'], ['50% יותר נזק לכולם. לעוגייה נשארים חצי מהחיים.', '50% more damage for all. The cookie keeps half its lives.'], (m, g) => { m.dmg *= 1.5; g.maxLives = Math.max(3, Math.ceil(g.maxLives / 2)); g.lives = Math.min(g.lives, g.maxLives); }),

  // ---- gold
  C('bank', 1, '🏦', 'gold', ['חשבון חיסכון', 'Savings Account'], ['ריבית של 7% על הזהב שלך בסוף כל גל.', '7% interest on your gold after every wave.'], (m) => { m.interest += 0.07; }, 2),
  C('trial', 0, '🎟️', 'gold', ['שיעור ניסיון', 'Trial Lesson'], ['השדרוג הראשון של כל דמות עולה 40% פחות.', "Every hero's first upgrade costs 40% less."], (m) => { m.firstStep = 0.4; }),
  C('refund', 0, '🧾', 'gold', ['החזר מלא', 'Full Refund'], ['מכירת דמות מחזירה את כל הזהב.', 'Selling a hero gives all the gold back.'], (m) => { m.sell += 1; }),
  C('salary', 0, '🍕', 'gold', ['פיצה למשרד', 'Office Pizza'], ['כל דמות על המפה מרוויחה 4 זהב בסוף גל.', 'Every hero on the map earns 4 gold after a wave.'], (m) => { m.salary += 4; }, 3),
  C('gift', 1, '🎁', 'gold', ['ביצת הפתעה', 'Surprise Egg'], ['מובים מיוחדים וענקים מפילים מתנה.', 'Elite and giant mobs drop a present.'], (m) => { m.gift += 1; }, 2),
  C('voucher', 2, '🎫', 'gold', ['שובר מתנה', 'Gift Voucher'], ['שני השדרוגים הבאים בחינם.', 'Your next two upgrades are free.'], (m, g) => { g.free += 2; }, 3),
  C('hire', 1, '🧑‍💼', 'gold', ['עובד חדש', 'New Hire'], ['הדמות הבאה שתוצב בחינם, לא משנה מי.', 'The next hero you place is free, whoever it is.'], (m) => { m.freeHero += 1; }, 3),
  C('loan', 1, '💳', 'gold', ['הלוואה', 'Loan'], ['הרבה זהב עכשיו. ב־4 הגלים הבאים אין בונוס סוף גל.', 'Lots of gold now. No end-of-wave bonus for 4 waves.'], (m, g) => { g.earn(320 + g.wave * 60); m.loan += 4; }, 2),
  C('insure', 0, '📄', 'gold', ['ביטוח ביסים', 'Bite Insurance'], ['כל ביס מהעוגייה משלם 45 זהב.', 'Every bite of the cookie pays 45 gold.'], (m) => { m.insure += 45; }, 2),
  C('hurry', 0, '⏩', 'gold', ['בלי סבלנות', 'No Patience'], ['קריאה מוקדמת לגל שווה פי 2.5 זהב ומזרזת את כולם.', 'Calling a wave early pays 2.5 times the gold and speeds everyone up.'], (m) => { m.early *= 2.5; }),
  C('party', 1, '🎉', 'gold', ['מסיבה גדולה', 'Big Party'], ['30% יותר מובים, וכל אחד משלם רגיל.', '30% more mobs, and each one still pays.'], (m) => { m.party += 0.3; }, 2),
  C('prize', 2, '🏅', 'gold', ['עובד מצטיין', 'Employee of the Month'], ['כל 80 מובים שמובסים נותנים שדרוג חינם.', 'Every 80 defeated mobs give a free upgrade.'], (m) => { m.prize = 1; }),
  C('streak', 0, '🔥', 'gold', ['רצף חם', 'Hot Streak'], ['בונוס הרצף משלם פי 3.', 'Combo bonuses pay three times as much.'], (m) => { m.combo *= 3; }),

  // ---- keeping the cookie whole
  C('crust', 0, '🥧', 'safe', ['קראסט עבה', 'Thick Crust'], ['4 הביסים הבאים נתקעים בקראסט.', 'The next 4 bites get stuck in the crust.'], (m) => { m.crust += 4; }, 4),
  C('leftovers', 0, '🥡', 'safe', ['שאריות', 'Leftovers'], ['העוגייה מתרפאת בלב אחד כל 2 גלים.', 'The cookie heals one life every 2 waves.'], (m) => { m.mend += 1; }, 2),
  C('sweet', 1, '🦷', 'safe', ['שן מתוקה', 'Sweet Tooth'], ['כל 45 מובים שמובסים מחזירים לב אחד לעוגייה.', 'Every 45 defeated mobs give one life back.'], (m) => { m.vampire = m.vampire ? 28 : 45; }, 2),
  C('karma', 1, '☯️', 'safe', ['קארמה', 'Karma'], ['כל ביס מהעוגייה מכאיב לכל המובים במפה.', 'Every bite of the cookie hurts every mob on the map.'], (m) => { m.revenge += 1; }, 2),
  C('tramp', 1, '🤸', 'safe', ['טרמפולינה', 'Trampoline'], ['המוב הראשון שמגיע לעוגייה בכל גל עף להתחלה.', 'The first mob to reach the cookie each wave flies back to the start.'], (m) => { m.tramp += 1; }, 2),
  C('bitey', 1, '😬', 'safe', ['עוגייה נשכנית', 'Biting Cookie'], ['העוגייה נושכת בעצמה כל מי שמתקרב.', 'The cookie itself bites anyone who comes close.'], (m) => { m.bitey += 1; }, 3),
  C('fright', 0, '🎤', 'safe', ['פחד במה', 'Stage Fright'], ['מובים קרובים לעוגייה הולכים 35% לאט יותר.', 'Mobs near the cookie walk 35% slower.'], (m) => { m.fright = 1 - (1 - m.fright) * 0.65; }, 2),
  C('panic', 0, '⏳', 'safe', ['הילוך איטי', 'Slow Motion'], ['כשנשארים פחות מ־8 חיים כל המובים איטיים ב־25%.', 'With fewer than 8 lives left, all mobs are 25% slower.'], (m) => { m.panic = 1; }),
  C('perfect', 1, '✨', 'power', ['פרפקציוניזם', 'Perfectionism'], ['כל גל בלי ביס מוסיף 2.5% נזק לתמיד.', 'Every wave without a bite adds 2.5% damage for good.'], (m) => { m.clean += 0.025; }, 2),
  C('calm', 2, '🧘', 'safe', ['נשימה עמוקה', 'Deep Breath'], ['אי אפשר להרדים, להקפיא או לשתק דמויות.', 'Heroes can no longer be stunned, frozen or put to sleep.'], (m) => { m.calm = 1; }),
  C('karate', 0, '🪞', 'control', ['מראה מראה', 'Mirror Mirror'], ['מי ששיתק דמות משתתק ביחד איתה.', 'Whoever disables a hero gets stunned along with it.'], (m) => { m.mirror = 1; }),

  // ---- weather and nonsense
  C('gum', 0, '🍬', 'control', ['מסטיק על הכביש', 'Gum on the Road'], ['בתחילת כל גל מופיעות 4 מלכודות מסטיק.', 'Four gum traps appear on the road every wave.'], (m) => { m.gum += 4; }, 2),
  C('storm', 1, '⛈️', 'chaos', ['מזג אוויר סוער', 'Stormy Weather'], ['כל 4 שניות ברק פוגע במוב הכי חזק.', 'Every 4 seconds lightning strikes the strongest mob.'], (m) => { m.storm += 1; }, 3),
  C('lowsky', 1, '🪂', 'build', ['תקרה נמוכה', 'Low Ceiling'], ['מובים מעופפים טסים נמוך. כולם יכולים לפגוע בהם.', 'Flying mobs fly low, so anyone can hit them.'], (m) => { m.low = 1; }),
  C('spoiled', 0, '🤢', 'power', ['אוכל מקולקל', 'Spoiled Food'], ['כל מוב נכנס למפה כשהוא כבר מורעל.', 'Every mob enters the map already poisoned.'], (m) => { m.spoiled += 1; }, 2),
  C('coldopen', 0, '🥶', 'control', ['קבלת פנים קרה', 'Cold Welcome'], ['מובים שנכנסים למפה איטיים ב־45% במשך 4 שניות.', 'Mobs enter the map 45% slower for 4 seconds.'], (m) => { m.cold += 1; }, 2),
  C('intern', 1, '🧙', 'magic', ['מתלמד של קוסם', "Wizard's Intern"], ['כל גל מתחיל בכישוף אקראי בחינם.', 'Every wave starts with a free random spell.'], (m) => { m.wizard += 1; }, 2),
  C('bigwand', 1, '🌟', 'magic', ['שרביט ענק', 'Giant Wand'], ['הכישופים חזקים פי שניים.', 'Spells are twice as strong.'], (m) => { m.spellPow *= 2; }, 2),
  C('inspire', 0, '🎺', 'magic', ['השראה', 'Inspiration'], ['כל כישוף מזרז את כל הדמויות ב־40% ל־5 שניות.', 'Every spell makes all heroes 40% faster for 5 seconds.'], (m) => { m.castHaste += 0.4; }, 2),
  C('fireworks', 0, '🎆', 'chaos', ['חגיגת קידום', 'Promotion Party'], ['כל שדרוג של דמות מפוצץ זיקוקים סביבה.', 'Every hero upgrade sets off fireworks around it.'], (m) => { m.upBoom += 1; }, 2),
  C('dramatic', 0, '🚪', 'chaos', ['יציאה דרמטית', 'Dramatic Exit'], ['דמות שנמכרת מתפוצצת על מובים קרובים.', 'A sold hero explodes on nearby mobs.'], (m) => { m.sellBoom += 1; }, 2),
  C('third', 1, '👁️', 'gold', ['עין שלישית', 'Third Eye'], ['מעכשיו בוחרים מתוך 4 קלפים.', 'From now on you choose from 4 cards.'], (m) => { m.four = 1; }),
  C('mystery', 0, '🎒', 'chaos', ['שקית הפתעות', 'Mystery Bag'], ['שני קלפים אקראיים, מיד.', 'Two random cards, right now.'], (m, g) => { g.bag = (g.bag || 0) + 2; }, 3),
  C('printer', 2, '🖨️', 'chaos', ['מדפסת תלת־ממד', '3D Printer'], ['מעתיק את הקלף האחרון שלקחת, פעמיים.', 'Copies the last card you took, twice.'], (m, g) => { const id = [...g.cards].reverse().find((c) => c !== 'printer' && c !== 'mystery'); if (id) for (let i = 0; i < 2; i++) { CARD[id].f(m, g); } }, 2),
];
export const CARD = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export const newMods = () => ({
  rate: 1, dmg: 1, range: 1, cost: 1, chill: 1, spell: 1, gold: 1, react: 1, mobSpd: 1, mobSize: 1, mobHp: 1, up: 1, critX: 1, blast: 1, zone: 1, wall: 1, abil: 1, combo: 1, spellPow: 1, early: 1,
  waveGold: 0, banana: 0, ignite: 0, crit: 0, domino: 0, ducks: 0, head: 0, pigs: 0, chicken: 0, echo: 0, revive: 0, lag: 0, meteors: 0, lonely: 0, crowded: 0, hills: 0, variety: 0, cheap: 0, ult: 0, solo: 0, duo: 0, home: 0, crowd: 0, snowball: 0, rest: 0,
  finisher: 0, opener: 0, boss: 0, stunX: 0, hex13: 0, rico: 0, lab: 0, weak: 0, open: 0, contagion: 0, killHaste: 0, dawn: 0, interest: 0, firstStep: 0, sell: 0, salary: 0, gift: 0, freeHero: 0, loan: 0, insure: 0, party: 0, prize: 0, crust: 0, mend: 0, vampire: 0, revenge: 0, tramp: 0, bitey: 0, fright: 0, panic: 0, clean: 0, calm: 0, mirror: 0,
  gum: 0, storm: 0, low: 0, spoiled: 0, cold: 0, wizard: 0, castHaste: 0, upBoom: 0, sellBoom: 0, four: 0, income: 0,
});

// which cards are on the table. Same game, same wave, same cards: a duel is fair
const WEIGHT = [[70, 26, 4], [62, 31, 7], [54, 35, 11], [46, 39, 15]];
export function drawCards(g, n, roll = 0) {
  const R = rng((g.seed * 131 + g.wave * 17 + roll * 7 + 5) >>> 0), luck = Math.min(3, g.meta?.luck || 0), W = WEIGHT[luck], had = {}, out = []; for (const id of g.cards) had[id] = (had[id] || 0) + 1;
  const ok = (c) => (had[c.id] || 0) < c.max && !out.includes(c) && !(g.ban && g.ban.includes(c.id)) && !(c.tag === 'magic' && !g.spells.length) && !(c.id === 'printer' && !g.cards.length) && !(c.id === 'plaster' && g.lives >= g.maxLives - 1) && !(c.id === 'third' && n > 3) && !(c.id === 'loan' && g.last && g.last - g.wave < 4);
  for (let i = 0; i < n; i++) { let r = R() * 100, q = r < W[2] + Math.min(8, g.wave * 0.25) ? 2 : r < W[2] + W[1] + Math.min(14, g.wave * 0.4) ? 1 : 0; let pool = CARDS.filter((c) => c.r === q && ok(c)); if (!pool.length) pool = CARDS.filter(ok); if (!pool.length) break; let c = R.pick(pool); if (out.some((o) => o.tag === c.tag)) { const other = pool.filter((p) => !out.some((o) => o.tag === p.tag)); if (other.length) c = R.pick(other); } out.push(c); }
  return out.map((c) => c.id);
}
