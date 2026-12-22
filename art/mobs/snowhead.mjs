import { mob, C, S, ring } from './_kit.mjs'; import { rig, eyes } from '../body.mjs'; import { face, PAL } from './snowman.mjs';
export default (m) => { // the head, alone, rolling, still grumpy
  mob(m, 'tumble', { res: 0.013, wheel: 0.17 }); m.pal(PAL); rig(m, { hy: 0.18, hz: 0.02, eye: [0.066, 0.04, 0.15], nk: 0.18, pel: 0.18 });
  const g = m.g('snow', { k: 0.018 }); g.ball('head', [0, 0.18, 0.01], [0.178, 0.17, 0.172], 'sn', { nz: [0.006, 11, 2] }); for (let i = 0; i < 6; i++) g.ball('head', [C(i * 2.4) * 0.13, 0.18 + S(i * 1.7) * 0.1, -0.09 - (i % 2) * 0.03], 0.05, 'snD', { k: 0.03 }); const q = m.g('bits', { k: 0.004 }); face(q, 'head', 0.18, 0.008, 1.08); q.ball('head', [-0.1, 0.3, 0.06], [0.03, 0.02, 0.03], 'coal', { k: 0 });
  eyes(m, m.g('eyes'), { r: [0.047, 0.051, 0.035], yaw: 16, p: [22, 22], i: 46, lid: 'snD', open: 24, tilt: 20 });
};
