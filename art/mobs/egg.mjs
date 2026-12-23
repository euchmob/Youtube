import { mob, C, S, ring, P } from './_kit.mjs'; import { rig, eyes } from '../body.mjs';
export default (m) => { // Phoenix Egg: somebody inside is counting
  mob(m, 'still', { res: 0.013 }); m.pal({ sh: ['#ff8a3a', { r: 0.25, p: 'lava', ps: 3, pk: 1 }], sh2: ['#ffd87a', { r: 0.3 }], ash: ['#6a6070', { r: 1, p: 'dough', ps: 9, pk: 0.8 }], hot: ['#ffe05a', { e: 1.5 }], iris: ['#c81f1f', { r: 0.06 }], iris2: ['#ffb03a', { r: 0.06 }] });
  rig(m, { hy: 0.26, hz: 0, eye: [0.045, 0.01, 0.135], nk: 0.08, pel: 0.02 }); m.bone('sq_e', 'body', 0, 0.06, 0);
  const g = m.g('egg', { k: 0.006 }); g.ball('sq_e', [0, 0.25, 0], [0.165, 0.215, 0.165], 'sh', { tp: 0.22 }).box('sq_e', [0, 0.265, 0.165], [0.1, 0.042, 0.07], null, { sub: 1, r: 0.03, k: 0.003, rot: [0, 0, 4] }); for (let i = 0; i < 9; i++) g.ball('sq_e', [C(i * 2.4) * 0.15, 0.12 + (i / 9) * 0.28, S(i * 2.4) * 0.15 * (1 - i * 0.03)], [0.04, 0.034, 0.04], 'sh2', { paint: 1, w: 0.004 });
  { const q = m.g('nest', { k: 0.01 }); q.ball('sq_e', [0, 0.25, 0], [0.135, 0.17, 0.132], 'dark'); ring(16, (a, i) => q.cap('body', [C(a) * 0.17, 0.03 + (i % 3) * 0.016, S(a) * 0.17], [C(a + 0.7) * 0.2, 0.045 + ((i + 1) % 3) * 0.02, S(a + 0.7) * 0.2], 0.018, 0.012, i % 4 ? 'woodD' : 'ash')); q.cyl('body', [0, 0.02, 0], 0.2, 0.02, 'ash', { k: 0.02 }); for (let i = 0; i < 6; i++) q.cap('sq_e', [C(i * 1.1) * 0.145, 0.33, S(i * 1.1) * 0.145], [C(i * 1.1 + 0.25) * 0.165, 0.24 - (i % 2) * 0.05, S(i * 1.1 + 0.25) * 0.165], 0.006, 0.003, 'hot', { k: 0 }); }
  eyes(m, m.g('eyes'), { r: [0.036, 0.034, 0.022], yaw: 12, p: [24, 28], i: 48, lid: 0 });
};
