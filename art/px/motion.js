// How a body gives itself to what it does. Every figure is drawn standing; here it learns to crouch, to lean, to throw its weight and to swing back.
// One entry is a picture: [lean forward, height (1 = as drawn), step forward, lift, body dip, head dip]. Width follows the height, so nothing grows or shrinks.
const T = {
  // weight goes back, then all of it goes forward: axes, claws, teeth, fists, things that are thrown
  push: { w: [[-0.03, 0.985, 0, 0, -1, -1], [-0.08, 0.955, -1, 0, -2, -2], [-0.13, 0.915, -2, 0, -2, -4], [-0.115, 0.93, -2, 0, -2, -3]], r: [[0.10, 1.03, 2, 2, 1, 0], [0.18, 0.925, 5, 0, -1, -2], [0.13, 0.955, 4, 0, -1, -3], [0.05, 1.03, 2, 0, 0, -1], [-0.03, 1.035, 0, 0, 1, 1], [-0.02, 0.985, 0, 0, 0, 1], [0, 1, 0, 0, 0, 0]] },
  // braces itself, and the gun throws it back
  kick: { w: [[0.02, 0.99, 0, 0, 0, -1], [0.05, 0.965, 1, 0, -1, -2], [0.07, 0.94, 1, 0, -2, -3], [0.06, 0.95, 1, 0, -2, -3]], r: [[-0.10, 0.95, -2, 0, -1, 0], [-0.16, 0.93, -4, 1, -1, 1], [-0.11, 0.975, -3, 0, 0, 2], [-0.02, 1.03, -1, 0, 1, 1], [0.04, 1.02, 0, 0, 0, -1], [0.015, 0.985, 0, 0, 0, -1], [0, 1, 0, 0, 0, 0]] },
  // draws, holds its breath, lets go
  bow: { w: [[-0.02, 0.99, 0, 0, 0, -1], [-0.05, 0.97, -1, 0, -1, -1], [-0.08, 0.945, -1, 0, -2, -2], [-0.085, 0.94, -1, 0, -2, -2]], r: [[0.06, 1.04, 1, 0, 1, 1], [0.07, 1.02, 2, 0, 0, 1], [0.03, 1.0, 1, 0, 0, 0], [-0.02, 0.985, 0, 0, 0, -1], [-0.01, 1.0, 0, 0, 0, -1], [0, 1.005, 0, 0, 0, 0], [0, 1, 0, 0, 0, 0]] },
  // gathers, and rises on its toes
  cast: { w: [[-0.01, 0.975, 0, 0, -1, -1], [-0.02, 0.94, 0, 0, -2, -3], [-0.03, 0.905, 0, 0, -3, -4], [-0.03, 0.92, 0, 0, -3, -3]], r: [[0.02, 1.075, 0, 3, 1, 1], [0.05, 1.09, 1, 5, 1, 2], [0.05, 1.05, 1, 4, 1, 2], [0.03, 1.0, 1, 1, 0, 1], [0.01, 0.955, 0, 0, -1, -1], [0, 0.985, 0, 0, 0, -1], [0, 1, 0, 0, 0, 0]] },
};
const HOW = { foxy: (f) => (f.startsWith('RRR') ? 'cast' : f[0] === 'R' ? 'kick' : 'bow'), boom: () => 'kick', pengwiz: () => 'cast', falafel: () => 'kick', granny: (f) => (f[0] === 'R' ? 'kick' : 'push'), panda: () => 'cast', meownja: () => 'push', zap: (f) => (f === 'RLL' ? 'kick' : 'cast'), draky: () => 'push', bzzz: () => 'cast', ribbit: () => 'push', robo: () => 'kick', viking: () => 'push', chompy: () => 'push', hamster: (f) => (f[0] === 'R' ? 'kick' : 'push'), blorp: () => 'cast', turtle: () => 'push', uni: () => 'push', tako: () => 'push', bunny: (f) => (f.startsWith('RL') ? 'kick' : f[0] === 'R' ? 'push' : 'cast') };
export const howOf = (id, f) => HOW[id]?.(f) || 'push', body = (how, part, i) => { const [lean, sy, dx, dy, b, hb] = T[how][part][i]; return { lean, sy, sx: 1 + (1 - sy) * 0.75, dx, dy, b, hb }; };
export const DRAWN = [0.3, 0.7, 1, 0.92], GONE = [0.6, 1, 0.85, 0.6, 0.36, 0.15, 0.05], SWOOSH = [1.55, 0.75, 0, 0, 0, 0, 0], CLOTH = [-0.4, -0.8, -1, -0.7, 1, 0.9, 0.4, -0.3, -0.7, -0.4, -0.1];
// ---- the march of the hungry ones, faster than a walk: they lean in, leave the ground, and sink when they land. By the moment of the step
export const RUN = { lift: [3, 1.6, 0, 1.4, 3, 1.6, 0, 1.4], tall: [1.03, 1, 0.95, 0.99, 1.03, 1, 0.95, 0.99], b: [1, 0, -1, 0, 1, 0, -1, 0], hb: [2, 1, -1, -1, 2, 1, -1, -1] };
