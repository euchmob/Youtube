// One against one: what a duel starts with, when its waves come, and the presents one can send to the neighbour.
// More gold than elsewhere, so heroes grow up within minutes.
export const DUEL = { gold: 700, lives: 20, income: 80, first: 24, pay: 3.2 };
// seconds between the start of wave w and the start of the next one
export const gapOf = (w) => Math.min(40, 27 + w);
export const ROADS = [1, 7, 13];
// from: opens in this wave. cost: price in wave 1. share: how strong the pack is next to a whole wave. inc: what every later wave pays for it, as a part of the price. cd: seconds until it can be sent again
export const PACKS = [
  { id: 'goblin', from: 1, cost: 60, share: 0.3, n: 8, gap: 0.45, inc: 0.16, cd: 5, n_: ['כנופיית גובלינים', 'Goblin Gang'], d: ['מהירים, וגונבים זהב מכל דמות שהם עוברים לידה.', 'Fast, and they steal gold from every hero they pass.'] },
  { id: 'mosquito', from: 2, cost: 85, share: 0.34, n: 8, gap: 0.5, inc: 0.15, cd: 6, n_: ['ענן יתושים', 'Mosquito Cloud'], d: ['עפים. מי שאין לו הגנה באוויר בבעיה.', 'They fly. Trouble for anyone without air defence.'] },
  { id: 'snail', from: 3, cost: 115, share: 0.44, n: 5, gap: 1.1, inc: 0.14, cd: 7, n_: ['דואר שבלולים', 'Snail Mail'], d: ['משוריינים, ומשאירים שובל שמזרז את כולם.', 'Armoured, and their trail speeds everyone up.'] },
  { id: 'wolf', from: 4, cost: 145, share: 0.5, n: 8, gap: 0.4, inc: 0.13, cd: 8, n_: ['להקת זאבים', 'Wolf Pack'], d: ['כל זאב בלהקה מזרז את האחרים.', 'Every wolf in the pack makes the others faster.'] },
  { id: 'ghost', from: 6, cost: 210, share: 0.56, n: 5, gap: 0.8, inc: 0.12, cd: 9, n_: ['רוחות רפאים', 'Ghosts'], d: ['נכנסות לתוך דמות ומשתקות אותה.', 'They slip into a hero and switch it off.'] },
  { id: 'knight', from: 8, cost: 300, share: 0.7, n: 3, gap: 1.6, inc: 0.11, cd: 11, n_: ['אבירים', 'Knights'], d: ['שריון כבד, ומגינים על מי שלידם.', 'Heavy armour, and they shield whoever walks beside them.'] },
  { id: 'mammoth', from: 9, cost: 400, share: 0.85, n: 3, gap: 1.8, inc: 0.1, cd: 13, n_: ['ממותות', 'Mammoths'], d: ['קיר של פרווה. שום דבר לא עוצר אותן.', 'A wall of fur. Nothing stops them.'] },
  { id: 'troll', from: 11, cost: 650, share: 1.25, n: 1, gap: 1, inc: 0.07, cd: 18, giga: 1, n_: ['טרול ענק', 'Giant Troll'], d: ['מושך אליו את כל היריות. שולחים כשרוצים לגמור.', 'Draws all fire to itself. Send it to finish the job.'] },
];
// two phones can only meet with the same rules. Counts up with every change of the simulation (written by tests/build)
export const VER = 1;
// quick words between the players: nothing to type, nothing to regret
export const EMOTES = ['👋', '😂', '😱', '🔥', '😭', '🍪', '👏', '😴'];
export const packCost = (i, w) => Math.round((PACKS[i].cost * (1 + 0.12 * (Math.max(1, w) - 1))) / 5) * 5;

// names made of kitchen words: funny, and nobody can write anything unkind
export const NAME_A = [['זועם', 'Furious'], ['עצלן', 'Lazy'], ['אגדי', 'Legendary'], ['קריספי', 'Crispy'], ['מנומנם', 'Sleepy'], ['טורבו', 'Turbo'], ['שובב', 'Naughty'], ['מלכותי', 'Royal'], ['חריף', 'Spicy'], ['נינג׳ה', 'Ninja'], ['רעב', 'Hungry'], ['קוסמי', 'Cosmic'], ['מצופה', 'Glazed'], ['מהיר', 'Speedy'], ['סודי', 'Secret'], ['ענק', 'Giant'], ['קפוא', 'Frozen'], ['רועש', 'Noisy'], ['זהוב', 'Golden'], ['מטוגן', 'Fried'], ['אמיץ', 'Brave'], ['מבולבל', 'Confused'], ['רקדן', 'Dancing'], ['שמנמן', 'Chubby']];
export const NAME_B = [['פלאפל', 'Falafel'], ['בורקס', 'Bourekas'], ['ברווז', 'Duck'], ['סליים', 'Slime'], ['פופקורן', 'Popcorn'], ['קרמבו', 'Krembo'], ['אבטיח', 'Watermelon'], ['ג׳חנון', 'Jachnun'], ['דרקון', 'Dragon'], ['אוגר', 'Hamster'], ['מלפפון', 'Cucumber'], ['פנקייק', 'Pancake'], ['טוסט', 'Toast'], ['פינגווין', 'Penguin'], ['במבה', 'Peanut Puff'], ['תמנון', 'Octopus'], ['וופל', 'Waffle'], ['חמוץ', 'Pickle'], ['לחמנייה', 'Bun'], ['גובלין', 'Goblin'], ['קקאו', 'Cocoa'], ['שניצל', 'Schnitzel'], ['בייגל', 'Bagel'], ['קפה', 'Coffee']];
export const nameText = (n, lang) => { const [a, b, c] = n || [0, 0, 0], A = NAME_A[a % NAME_A.length][lang], B = NAME_B[b % NAME_B.length][lang]; return (lang ? `${A} ${B}` : `${B} ${A}`) + (c ? ` ${c}` : ''); };
export const newName = () => [Math.floor(Math.random() * NAME_A.length), Math.floor(Math.random() * NAME_B.length), 10 + Math.floor(Math.random() * 90)];
// cards that make no sense when the clock calls the waves
export const NOCARDS = ['hurry', 'panic', 'loan'];
