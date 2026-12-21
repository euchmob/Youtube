// Chaos cards: pick one of three every few waves. r = rarity 0 common, 1 rare, 2 legendary.
export const CARDS = [
  { id: 'coffee', r: 0, ic: '☕', n: ['אספרסו כפול', 'Double Espresso'], d: ['כל הגיבורים תוקפים 14% מהר יותר.', 'All heroes attack 14% faster.'], f: (m) => { m.rate *= 1.14; } },
  { id: 'protein', r: 0, ic: '💪', n: ['אבקת חלבון', 'Protein Powder'], d: ['כל הגיבורים עושים 15% יותר נזק.', 'All heroes deal 15% more damage.'], f: (m) => { m.dmg *= 1.15; } },
  { id: 'glasses', r: 0, ic: '🤓', n: ['משקפיים חדשים', 'New Glasses'], d: ['טווח גדול יותר ב־10% לכולם.', '10% more range for everyone.'], f: (m) => { m.range *= 1.1; } },
  { id: 'wallet', r: 0, ic: '👛', n: ['ארנק מהרצפה', 'Found a Wallet'], d: ['זהב מיידי, ועוד קצת בסוף כל גל.', 'Gold right now, and a bit more after every wave.'], f: (m, g) => { m.waveGold += 0.2; g.earn(110 + g.wave * 22); } },
  { id: 'plaster', r: 0, ic: '🩹', n: ['פלסטר לעוגייה', 'Cookie Plaster'], d: ['העוגייה מקבלת בחזרה 4 חיים.', 'The cookie gets 4 lives back.'], f: (m, g) => g.heal(4) },
  { id: 'sale', r: 0, ic: '🏷️', n: ['סוף עונה', 'End of Season Sale'], d: ['גיבורים חדשים עולים 15% פחות.', 'New heroes cost 15% less.'], f: (m) => { m.cost *= 0.85; } },
  { id: 'banana', r: 0, ic: '🍌', n: ['קליפות בננה', 'Banana Peels'], d: ['מובים מחליקים פתאום ונעצרים לשנייה.', 'Mobs randomly slip and stop for a second.'], f: (m) => { m.banana += 1; } },
  { id: 'chili', r: 0, ic: '🌶️', n: ['חריף על הכול', 'Chili on Everything'], d: ['לכל פגיעה יש סיכוי להדליק את המטרה.', 'Every hit has a chance to set its target on fire.'], f: (m) => { m.ignite += 0.12; } },
  { id: 'icecube', r: 0, ic: '🧊', n: ['קוביות קרח', 'Ice Cubes'], d: ['האטות והקפאות חזקות וארוכות יותר ב־30%.', 'Slows and freezes are 30% stronger and longer.'], f: (m) => { m.chill *= 1.3; } },
  { id: 'magic', r: 0, ic: '🪄', n: ['שרביט טעון', 'Charged Wand'], d: ['הכישופים נטענים 30% מהר יותר.', 'Spells recharge 30% faster.'], f: (m) => { m.spell *= 0.7; } },

  { id: 'dice', r: 1, ic: '🎲', n: ['מזל של מתחילים', "Beginner's Luck"], d: ['סיכוי של 12% למכה קריטית לכל הגיבורים.', '12% critical chance for all heroes.'], f: (m) => { m.crit += 0.12; } },
  { id: 'domino', r: 1, ic: '💥', n: ['דומינו', 'Domino'], d: ['מובים מתפוצצים כשהם מתים ופוגעים בשכנים.', 'Mobs explode when they die and hurt their neighbours.'], f: (m) => { m.domino += 0.14; } },
  { id: 'rent', r: 1, ic: '🤑', n: ['דמי מעבר', 'Toll Road'], d: ['כל מוב שווה 30% יותר זהב.', 'Every mob is worth 30% more gold.'], f: (m) => { m.gold *= 1.3; } },
  { id: 'chem', r: 1, ic: '🧪', n: ['שיעור כימיה', 'Chemistry Class'], d: ['תגובות בין יסודות חזקות פי שניים.', 'Elemental reactions are twice as strong.'], f: (m) => { m.react *= 2; } },
  { id: 'sumo', r: 1, ic: '🏋️', n: ['ארוחת צהריים כבדה', 'Heavy Lunch'], d: ['המובים שמנים ואיטיים יותר ב־14%.', 'Mobs are chubby and 14% slower.'], f: (m) => { m.mobSpd *= 0.86; m.mobSize *= 1.16; } },
  { id: 'workshop', r: 1, ic: '🔧', n: ['קורס השתלמות', 'Training Course'], d: ['שדרוגים עולים 18% פחות.', 'Upgrades cost 18% less.'], f: (m) => { m.up *= 0.82; } },
  { id: 'duckrain', r: 1, ic: '🦆', n: ['מנוי לברווזים', 'Duck Subscription'], d: ['ברווז ענק נופל לבד בתחילת כל גל.', 'A giant duck drops by itself at the start of every wave.'], f: (m) => { m.ducks += 1; } },
  { id: 'bighead', r: 1, ic: '🎈', n: ['ראש גדול', 'Big Head Mode'], d: ['לגיבורים יש ראש ענק ו־22% יותר נזק.', 'Heroes get huge heads and 22% more damage.'], f: (m) => { m.dmg *= 1.22; m.head += 0.45; } },
  { id: 'pigs', r: 1, ic: '🐷', n: ['חוות חזרזהבים', 'Piggy Farm'], d: ['חזרזהב מגיעה בכל גל.', 'A loot piggy shows up every wave.'], f: (m) => { m.pigs += 1; } },

  { id: 'lottery', r: 2, ic: '🐔', n: ['הגרלת התרנגולות', 'Chicken Lottery'], d: ['אחד מכל עשרה מובים מגיע כתרנגולת.', 'One in ten mobs arrives as a chicken.'], f: (m) => { m.chicken += 0.1; } },
  { id: 'echo', r: 2, ic: '👯', n: ['אקו', 'Echo'], d: ['לכל התקפה יש סיכוי של 25% לקרות פעמיים.', 'Every attack has a 25% chance to happen twice.'], f: (m) => { m.echo += 0.25; } },
  { id: 'shrink', r: 2, ic: '🔬', n: ['קרן מכווצת', 'Shrink Ray'], d: ['כל המובים קטנים יותר, עם 18% פחות חיים.', 'All mobs are smaller, with 18% less health.'], f: (m) => { m.mobHp *= 0.82; m.mobSize *= 0.82; } },
  { id: 'spare', r: 2, ic: '🍪', n: ['עוגייה ספייר', 'Spare Cookie'], d: ['9 חיים, ועוד הצלה אחת כשהכול נגמר.', '9 lives, and one rescue when all is lost.'], f: (m, g) => { g.heal(9, true); m.revive += 1; } },
  { id: 'lag', r: 2, ic: '📶', n: ['לאגים', 'Lag Spike'], d: ['כל כמה שניות כל המובים נתקעים לרגע.', 'Every few seconds all mobs freeze for a moment.'], f: (m) => { m.lag += 1; } },
  { id: 'meteors', r: 2, ic: '☄️', n: ['תחזית: מטאורים', 'Forecast: Meteors'], d: ['כל 14 מובים שמתים מביאים מטאור.', 'Every 14 kills bring down a meteor.'], f: (m) => { m.meteors += 1; } },
];
export const CARD = Object.fromEntries(CARDS.map((c) => [c.id, c]));
export const newMods = () => ({ rate: 1, dmg: 1, range: 1, waveGold: 0, cost: 1, banana: 0, ignite: 0, chill: 1, spell: 1, crit: 0, domino: 0, gold: 1, react: 1, mobSpd: 1, mobSize: 1, mobHp: 1, up: 1, ducks: 0, head: 0, pigs: 0, chicken: 0, echo: 0, revive: 0, lag: 0, meteors: 0 });
