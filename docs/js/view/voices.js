// Who sounds like what: heroes, monsters, helpers, and the air of the six worlds. [sound, loudness, pitch]
export const HERO_VOICE = {
  foxy: ['bark', 0.5, 1.35], boom: ['cannon', 0.5, 1.2], pengwiz: ['quack', 0.5, 1.35], falafel: ['sizzle', 0.8, 1], granny: ['ouch', 0.35, 1.25], panda: ['disco', 0.35, 1], meownja: ['meow', 0.7, 1.1], zap: ['zap', 0.5, 1.2], draky: ['roar', 0.4, 1.35], bzzz: ['buzz', 0.9, 1.1],
  ribbit: ['croak', 0.8, 1.1], robo: ['beeps', 0.9, 1], viking: ['honk', 0.55, 0.55], chompy: ['chomp', 0.8, 0.9], hamster: ['squeak', 0.6, 1.3], blorp: ['ufo', 0.6, 1.1], turtle: ['ticktock', 0.8, 1], uni: ['gallop', 0.5, 1.3], tako: ['bubble', 1, 0.9], bunny: ['boing', 0.7, 1.2],
};
export const MOB_VOICE = {
  slime: ['bubble', 1, 1.2], shroom: ['puff', 0.8, 0.7], goblin: ['vo2', 0.6, 1.7], snail: ['squish', 0.5, 0.6], mosquito: ['buzz', 1, 1.9], mole: ['dig', 0.7, 1.2], hedgehog: ['squeak', 0.5, 0.8], blobert: ['burp', 0.8, 0.8],
  gummy: ['boing', 0.6, 0.8], donut: ['boing', 0.6, 1.5], cupcake: ['twinkle', 0.5, 1.3], gumball: ['coin', 0.5, 0.7], ball: ['boing', 0.5, 2], cotton: ['wind', 0.6, 1.6], gingerman: ['ouch', 0.5, 1.5], krembo: ['squish', 0.6, 0.8], ginger: ['roar', 0.6, 1],
  snowman: ['puff', 0.8, 0.8], wolf: ['howl', 0.7, 1.15], golem: ['cannon', 0.4, 0.6], owl: ['hoot', 0.8, 1.1], seal: ['bark', 0.6, 1.7], fisher: ['vo3', 0.7, 0.8], mammoth: ['trumpet', 0.7, 0.8], yeti: ['roar', 0.8, 0.8],
  zombie: ['groan', 0.8, 1], ghost: ['ghost', 0.7, 1], skeleton: ['gallop', 0.6, 1.7], pumpkin: ['hiss', 0.7, 0.8], spider: ['hiss', 0.7, 1.4], bat: ['screech', 0.35, 1.5], mirror: ['glass', 0.3, 1.4], digger: ['dig', 0.8, 0.9], count: ['screech', 0.5, 0.7],
  magma: ['lava', 0.9, 0.9], imp: ['squeak', 0.6, 0.6], knight: ['clang', 0.4, 0.8], ember: ['sizzle', 1, 1], phoenix: ['screech', 0.5, 1.2], egg: ['pat', 0.7, 0.8], chameleon: ['croak', 0.6, 1.5], balloon: ['wind', 0.7, 1.2], toasty: ['roar', 0.8, 0.9],
  virus: ['glitch', 0.4, 1.2], popup: ['popup', 0.4, 1.3], spam: ['popup', 0.35, 1.7], troll: ['vo3', 0.8, 0.5], emoji: ['squeak', 0.5, 1.5], captcha: ['beeps', 0.7, 0.8], ransom: ['clang', 0.5, 0.7], incognito: ['blink', 0.5, 1.3], banner: ['siren', 0.4, 1.2],
  milk: ['moo', 1, 0.6], piggy: ['oink', 0.7, 1], chicken: ['cluck', 0.7, 1], frog: ['croak', 0.7, 1.2], snowhead: ['puff', 0.5, 1.2],
};
// helpers that are called to the road
export const HELPER_SOUND = {
  ship: ['cannon', 0.6, 0.9], dot: ['laser', 0.5, 0.8], knives: ['knifey', 0.7, 1], whirl: ['whoosh', 0.8, 0.8], fenrir: ['howl', 0.9, 0.8], surtr: ['roar', 0.8, 0.8], longship: ['honk', 0.9, 0.5], satellite: ['laser', 0.6, 0.7], rockets: ['rocket', 0.5, 1], train: ['choo', 0.8, 1], timecar: ['engine', 0.8, 1.4], horseman: ['gallop', 1, 0.9], cavalry: ['gallop', 1, 1.15],
  bonedragon: ['roar', 0.8, 0.7], hammer: ['thunder', 0.5, 1], mech: ['boomBig', 0.5, 1], house: ['place', 0.7, 0.8], fox: ['bark', 0.7, 1.2], pin: ['engine', 0.5, 0.8], steamroller: ['engine', 0.8, 0.6], boulder: ['cannon', 0.5, 0.6], iceboulder: ['ice', 0.7, 0.6], rune: ['magic', 0.6, 0.7], giantfal: ['engine', 0.6, 0.7], snowball: ['whoosh', 0.7, 0.6], tornado: ['wind', 1, 1.3], wave: ['splash', 0.9, 0.7], hball: ['squeak', 0.6, 1.2],
  frank: ['groan', 0.7, 0.8], bot: ['beeps', 0.8, 0.9], ink: ['splash', 0.6, 1.2], fort: ['place', 0.8, 0.7], wall: ['place', 0.7, 0.8], warrior: ['clang', 0.5, 0.9], helper: ['pop', 0.8, 0.9], cloud: ['thunder', 0.3, 1.4], magnet: ['warp', 0.5, 0.8], polar: ['disco', 0.5, 1.1],
};
// what a quiet moment sounds like: [sound, loudness, lowest pitch, highest pitch, how often]
export const AMBIENT = [
  [['chirp', 0.55, 0.85, 1.25, 6], ['chirp', 0.35, 1.2, 1.5, 3], ['buzz', 0.2, 1.1, 1.5, 1.5], ['croak', 0.2, 0.8, 1.1, 1], ['moo', 0.16, 0.9, 1.1, 0.7], ['flap', 0.4, 0.9, 1.3, 1.5]],
  [['bubble', 0.5, 0.8, 1.3, 5], ['twinkle', 0.22, 0.9, 1.4, 3], ['pop', 0.4, 0.7, 1.4, 2], ['boing', 0.14, 0.8, 1.2, 1], ['drip', 0.5, 0.8, 1.3, 2]],
  [['wind', 0.75, 0.75, 1.15, 6], ['wind', 0.4, 1.3, 1.6, 2], ['howl', 0.12, 0.8, 1, 0.8], ['icehit', 0.3, 0.8, 1.4, 2], ['quack', 0.12, 1.2, 1.4, 0.7]],
  [['hoot', 0.5, 0.85, 1.05, 4], ['creak', 0.5, 0.7, 1.1, 3], ['wind', 0.5, 0.6, 0.8, 3], ['ghost', 0.15, 0.7, 1, 1.5], ['flap', 0.5, 0.8, 1.2, 2], ['howl', 0.12, 0.75, 0.9, 1]],
  [['lava', 0.7, 0.7, 1.15, 6], ['sizzle', 0.45, 0.8, 1.2, 3], ['boom', 0.1, 0.5, 0.7, 1.2], ['wind', 0.4, 0.5, 0.7, 2], ['roar', 0.06, 0.6, 0.8, 0.7]],
  [['beeps', 0.6, 0.8, 1.5, 5], ['blink', 0.2, 0.8, 1.5, 2], ['modem', 0.35, 0.8, 1.2, 1], ['glitch', 0.12, 0.8, 1.3, 1.5], ['popup', 0.12, 0.8, 1.3, 1.5]],
];
