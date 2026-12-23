import { mob, C, S } from './_kit.mjs'; import { rig, eyes } from '../body.mjs';
export default (m) => { // one runaway gumball
  mob(m, 'hop', { res: 0.012, err: 0.0022 }); m.pal({ ball: ['#3ab8ff', { r: 0.04, t: 0.4 }], band: ['#ffffff', { r: 0.05 }], feet: ['#1f5ac8', { r: 0.2 }], iris: ['#1f3a8a', { r: 0.08 }], iris2: ['#6ad8ff', { r: 0.08 }] });
  rig(m, { hy: 0.2, hz: 0, eye: [0.062, 0.03, 0.12], nk: 0.05, pel: 0.02, leg: [0.06, 0.03, 0] });
  m.g('ball', { k: 0.01 }).ball('head', [0, 0.18, 0], 0.158, 'ball').tor('head', [0, 0.18, 0], 0.152, 0.02, 'band', { rot: [90, 34, 0], fl: 1.4, k: 0.004 }).ball('legL', [0.062, 0.03, 0.04], [0.046, 0.03, 0.062], 'feet', { m: 1 }).tube('head', [[-0.046, 0.138, 0.152], [0, 0.112, 0.156], [0.046, 0.138, 0.152]], 0.011, 'mouth', { k: 0.003 });
  eyes(m, m.g('eyes'), { r: [0.048, 0.054, 0.036], yaw: 22, p: [24, 26], i: 48, lid: 'ball', open: 48 });
};
