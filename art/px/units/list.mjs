// What is baked, and into which file. n: how many pictures (12 when left out), h: more for the header, big: a larger sheet to paint on, low: one with much room under the ground, back: has a view from behind.
const L = {}, put = (pack, ids, o = {}) => ids.split(' ').forEach((id) => (L[id] = { pack, ...o }));
put('crew', 'bee beeK wasp babydragon flytrap magicsprout sprout minibot stand valkyrie vbat dentures');
put('crew', 'moon', { n: 8, low: 1 }); put('crew', 'blade', { n: 1, low: 1, h: { shot: 1 } }); put('crew', 'tentacle', { big: 1 });
put('team', 'skel bonegolem spook jack bot cow frank guard lancer helper mech surtr whirl warrior ink cavalry fenrir fox horseman hand', { big: 1 });
put('beast', 'bonedragon', { big: 1, n: 8 });
put('things', 'boulder rune iceboulder giantfal snowball hball pin longship ship cauldron fort candyhouse plate steamroller timecar tornado ufo wave', { big: 1, n: 8 });
put('things', 'snowpal snowgun', { big: 1 }); put('things', 'anchorB wall decoy duck', { big: 1, n: 1 });
put('shots', 'arrow bolt harpoon needle knife hotknife icebolt laser match rocket rocketbolt axe hammer mjolnir shuriken bigstar bill coin goldbar clock soul spark star comet meteor falafelb falafelhot honeyb oilb snowb seed slipper cannonball needlebomb potion potion_fire potion_ice potion_shock potion_sleep', { n: 1, low: 1, h: { shot: 1 } });
put('shots', 'mine mush', { n: 8 }); put('shots', 'chest', { n: 1 });
export const LIST = L;
