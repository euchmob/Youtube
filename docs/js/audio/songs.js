// The soundtrack. One little tune (the cookie's theme) comes back in every world in a different costume.
import { Track } from './synth.js';

// numbers are steps of the scale, 0 = home note
const A = '-3:.5 0:.5 2:1 4:1 2:1 | 5:1.5 4:.5 2:1 0:1 | 3:.5 2:.5 1:.5 0:.5 -2:1 0:1 | 1:1.5 -1:.5 -3:1 _:1 | -3:.5 0:.5 2:1 4:1 7:1 | 6:.5 5:.5 4:.5 2:.5 5:1 2:1 | 3:.5 5:.5 4:.5 3:.5 2:.5 1:.5 -1:.5 1:.5 | 0:2 _:.5 -3:.5 0:.5 _:.5';
const Ac = [0, -2, -4, -3, 0, -2, [1, -3], 0];
const B = '5:1 5:.5 4:.5 3:1 0:1 | 6:1 6:.5 5:.5 4:1 1:1 | 4:.5 5:.5 4:.5 2:.5 -1:1 2:1 | 7:1 6:.5 5:.5 2:2 | 5:.5 7:.5 5:.5 3:.5 5:1 4:.5 3:.5 | 4:.5 6:.5 4:.5 1:.5 4:1 3:.5 1:.5 | 2:.5 4:.5 7:1 6:.5 5:.5 4:.5 2:.5 | 1:1 4:.5 3:.5 1:1 -3:.5 -1:.5';
const Bc = [-4, -3, 2, -2, -4, -3, 0, -3];
const MEADOW = '4:.5 4:.5 2:.5 4:.5 7:1 4:1 | 5:.5 5:.5 3:.5 5:.5 7:1 5:1 | 4:.5 2:.5 0:.5 2:.5 4:.5 5:.5 4:1 | 3:.5 2:.5 1:.5 2:.5 1:2 | 4:.5 4:.5 2:.5 4:.5 7:1 4:1 | 5:.5 5:.5 3:.5 5:.5 7:1 5:1 | 4:.5 6:.5 8:.5 6:.5 7:.5 5:.5 4:.5 3:.5 | 2:.5 1:.5 0:1 _:2', MEADOWc = [0, -4, 0, -3, 0, -4, -3, 0];
const CANDY = '2:.75 2:.75 2:.5 4:1 2:1 | 1:.75 1:.75 1:.5 4:1 1:1 | 0:.75 0:.75 0:.5 2:.5 4:.5 5:1 | 5:.5 4:.5 3:.5 2:.5 3:2 | 2:.75 2:.75 2:.5 4:1 7:1 | 6:.75 6:.75 4:.5 8:1 6:1 | 7:.75 5:.75 4:.5 5:.5 7:.5 9:1 | 8:.5 7:.5 5:.5 4:.5 5:2', CANDYc = [0, -3, -2, -4, 0, -3, -2, -4];
const FROST = '4:2 2:1 0:1 | 1:1.5 2:.5 3:2 | 2:1.5 1:.5 0:1 -2:1 | -1:3 _:1 | 4:2 7:1 4:1 | 6:1.5 5:.5 4:2 | 5:1 4:.5 3:.5 2:1 1:1 | 4:2 1:2', FROSTc = [0, -1, -2, -1, 0, 2, 3, -3];
const HAUNT = '0:.5 2:.5 4:.5 2:.5 0:.5 2:.5 4:1 | 0:.5 2:.5 4:.5 7:.5 6:.5 4:.5 2:1 | 3:.5 5:.5 7:.5 5:.5 3:.5 5:.5 7:1 | 3:.5 5:.5 7:.5 8:.5 7:.5 5:.5 3:1 | 4:.5 6:.5 8:.5 6:.5 4:.5 6:.5 8:1 | 8:.5 7:.5 6:.5 5:.5 4:.5 3:.5 2:.5 1:.5 | 0:.5 _:.5 4:.5 _:.5 2:.5 _:.5 -1:.5 _:.5 | 0:1 -3:1 0:2', HAUNTc = [0, 0, -4, -4, -3, -3, 0, 0];
const LAVA = '0:.5 0:.5 1:.5 2:.5 1:.5 0:.5 -1:1 | 0:1 2:.5 3:.5 4:2 | 5:.5 4:.5 3:.5 4:.5 3:.5 2:.5 1:1 | 2:.75 1:.75 0:.5 0:2 | 4:.5 4:.5 5:.5 4:.5 2:.5 3:.5 4:1 | 3:1 5:.5 6:.5 8:.5 7:.5 6:1 | 8:.5 7:.5 6:.5 5:.5 4:.5 3:.5 2:.5 1:.5 | 0:1.5 1:.5 0:2', LAVAc = [0, 0, 1, 0, 0, -1, 1, 0];
const LAVAa = [0, -2, [1, -2], -1, 0, -2, [1, -1], 0], NETa = [0, -2, -4, -1, 0, -2, [-4, -1], 0];
const NET = '4:.75 4:.75 2:.5 4:.5 6:.5 7:1 | 7:.75 6:.75 4:.5 5:2 | 4:.75 4:.75 2:.5 4:.5 6:.5 9:1 | 8:.75 7:.75 6:.5 8:2 | 9:.75 8:.75 7:.5 6:.5 7:.5 4:1 | 5:.75 6:.75 7:.5 9:1 7:1 | 2:.5 4:.5 6:.5 9:.5 8:.5 7:.5 6:.5 4:.5 | 6:.5 8:.5 6:.5 3:.5 6:2', NETc = [0, -2, 2, -1, 0, -2, 2, -1];
const BOSS = '0:1.5 2:.5 4:2 | 4:.5 5:.5 4:.5 2:.5 4:2 | 5:1.5 4:.5 2:1 5:1 | 7:3 _:1 | 5:1.5 4:.5 3:2 | 3:.5 4:.5 5:.5 7:.5 8:2 | 8:1 7:.5 6:.5 8:1 6:1 | 4:3 _:1', BOSSc = [0, 0, -2, -2, -4, -4, -3, -3];

const DUEL = '0:.5 2:.5 4:1 4:.5 5:.5 4:.5 2:.5 | 3:.5 1:.5 -1:1 1:.5 3:.5 1:1 | 5:.75 5:.75 3:.5 7:1 5:.5 3:.5 | 4:.5 6:.5 8:1 6:.5 4:.5 1:1 | 0:.5 2:.5 4:1 7:.5 6:.5 4:.5 2:.5 | 6:.75 5:.75 3:.5 1:1 3:1 | 5:.5 7:.5 10:1 9:.5 7:.5 5:1 | 8:.5 6:.5 4:.5 6:.5 8:1.5 _:.5', DUELc = [0, -1, -4, -3, 0, -1, -4, -3];
const BAKE = '2:1 4:.5 5:.5 4:1 2:1 | 1:1 3:.5 4:.5 3:1 1:1 | 0:1 2:.5 3:.5 4:1 7:1 | 6:.5 5:.5 4:.5 3:.5 4:2 | 2:1 4:.5 5:.5 4:1 7:1 | 7:1 6:.5 5:.5 3:1 5:1 | 4:.5 5:.5 4:.5 2:.5 3:.5 4:.5 3:.5 1:.5 | 0:2 _:2', BAKEc = [0, -6, 0, -3, 0, -4, [0, -3], 0];

export const SONGS = {
  menu: { bpm: 108, bars: 32, tonic: 60, swing: 0.1, layers: [(t) => {
    const C = [...Ac, ...Ac, ...Bc, ...Ac]; t.comp('uke', C, 0, '.x.x.x.x', { v: 0.58, strum: 0.012, oct: 1, low: -8, send: 0.2 }).bassline('pizz', C, 0, 'r_..f_..', { v: 0.95, oct: -1 });
    t.mel('marimba', A, 0, { oct: 1, v: 0.95, send: 0.25 }).mel('whistle', A, 8, { oct: 2, v: 0.8, send: 0.35 }).mel('marimba', A, 8, { oct: 1, v: 0.45, pan: -0.4 }).mel('glock', B, 16, { oct: 1, v: 0.85, send: 0.35 }).mel('flute', B, 16, { oct: 1, v: 0.7, send: 0.3, pan: 0.2 }).mel('whistle', A, 24, { oct: 2, v: 0.75, send: 0.35, on: Ac, harm: -1 }).mel('glock', A, 24, { oct: 2, v: 0.45, pan: 0.5, send: 0.35 });
    t.arp('celesta', [...Ac], 8, '.2.1.3.2', { step: 0.5, oct: 1, v: 0.4, wide: 0.6, send: 0.3 }); t.arp('marimba', [...Bc, ...Ac], 16, '0.2.1.2.', { step: 0.25, v: 0.28, wide: 0.5 });
    t.beat('thump', 'x...x...', 0, 32, 0.6).beat('snap', '....x.......x...', 0, 32, 0.42, { send: 0.3 }).beat('shaker', 'o-x-o-x-', 8, 24, 0.3, { pan: 0.3 }).beat('rim', '......x...x.....', 16, 16, 0.25, { pan: -0.4 });
  }], fin: { wet: 0.5, decay: 1.3, level: 0.15 } },

  w0: { bpm: 118, bars: 32, tonic: 55, swing: 0.12, layers: [(t) => {
    const C = [...MEADOWc, ...Ac, ...Bc, ...MEADOWc]; t.comp('uke', C, 0, '.x.xx.x.', { v: 0.54, strum: 0.01, oct: 1, low: -4, send: 0.18 }).bassline('pizz', C, 0, 'r_.rf_..', { v: 0.95, oct: -1 });
    t.mel('marimba', MEADOW, 0, { oct: 1, v: 0.95, send: 0.22 }).mel('flute', A, 8, { oct: 1, v: 0.85, send: 0.3 }).mel('marimba', A, 8, { oct: 1, v: 0.35, pan: 0.4 }).mel('whistle', B, 16, { oct: 1, v: 0.85, send: 0.3 }).mel('marimba', MEADOW, 24, { oct: 1, v: 0.9, on: MEADOWc, harm: 1, pan: -0.15 }).mel('glock', MEADOW, 24, { oct: 1, v: 0.45, pan: 0.4, send: 0.3 });
    t.beat('shaker', 'o-x-o-x-', 0, 32, 0.28, { pan: 0.35 }).beat('thump', 'x.......x..-....', 0, 32, 0.45);
  }, (t) => {
    const C = [...MEADOWc, ...Ac, ...Bc, ...MEADOWc]; t.bassline('bass', C, 0, 'r.rrf.ro', { v: 0.95, oct: -1 }).comp('brass', C, 0, 'x..x..x.', { v: 0.42, oct: 0, low: 3, leg: 0.45, wide: 0.5 }).arp('marimba', C, 0, '0213021302130243', { v: 0.32, oct: 1, wide: 0.7 });
    t.beat('kick', 'x...o...x.o.....', 0, 32, 0.85).beat('snare', '....x.......x...', 0, 32, 0.62, { send: 0.14 }).beat('clap', '....x.......x...', 16, 16, 0.4, { send: 0.2 }).beat('hat', 'x-o-x-o-x-o-x-oo', 0, 32, 0.34, { pan: -0.25 }).beat('tom', '............x.xx', 7, 1, 0.6).beat('tom', '............x.xx', 15, 1, 0.6).beat('tom', '........x.x.xxxx', 23, 1, 0.6).beat('tom', '............x.xx', 31, 1, 0.6).beat('crash', 'x...............', 0, 1, 0.4).beat('crash', 'x...............', 16, 1, 0.4);
  }], fin: { wet: 0.42, decay: 1.1, level: 0.14 } },

  w1: { bpm: 126, bars: 32, tonic: 53, layers: [(t) => {
    const C = [...CANDYc, ...CANDYc, ...Bc, ...CANDYc]; t.arp('toy', C, 0, '0123212301232143', { v: 0.45, oct: 1, wide: 0.6, send: 0.25 }).comp('pad', C, 0, 'x_______', { v: 0.8, oct: 0, low: 2, wide: 0.7, send: 0.3 }).bassline('bassp', C, 0, 'r..r..r.', { v: 0.8, oct: -1 });
    t.mel('toy', CANDY, 0, { oct: 1, v: 1, send: 0.25 }).mel('lead', CANDY, 8, { oct: 1, v: 0.9, send: 0.22 }).mel('glock', CANDY, 8, { oct: 1, v: 0.5, pan: 0.4, send: 0.3 }).mel('whistle', B, 16, { oct: 2, v: 0.8, send: 0.35 }).mel('toy', B, 16, { oct: 1, v: 0.6, pan: -0.3 }).mel('lead', CANDY, 24, { oct: 1, v: 0.85, on: CANDYc, harm: 1, send: 0.22 }).mel('toy', CANDY, 24, { oct: 2, v: 0.5, pan: 0.3, send: 0.3 });
    t.beat('snap', '....x.......x...', 0, 32, 0.45, { send: 0.25 }).beat('shaker', 'x-o-x-o-', 8, 24, 0.24, { pan: 0.3 });
  }, (t) => {
    const C = [...CANDYc, ...CANDYc, ...Bc, ...CANDYc]; t.pump('x...x...x...x...', 0.55, 0.24); t.bassline('sbass', C, 0, '.r.r.r.o', { v: 0.95, oct: -1, duck: 1 }).comp('saws', C, 0, 'x..x..x.', { v: 0.55, oct: 0, low: 4, leg: 0.7, wide: 0.6, duck: 1, send: 0.2 }).arp('arpc', C, 8, '0.2.4.2.3.2.4.3.', { v: 0.5, oct: 1, wide: 0.6, duck: 1 });
    t.beat('kick', 'x...x...x...x...', 0, 32, 0.95).beat('clap', '....x.......x...', 0, 32, 0.62, { send: 0.18 }).beat('ohat', '..x...x...x...x.', 0, 32, 0.3, { pan: 0.2 }).beat('hat', 'x-x-x-x-', 0, 32, 0.26, { pan: -0.25 }).beat('cow', '...x.....x..x...', 16, 8, 0.4, { pan: 0.35 }).beat('snare', 'x.x.x.x.xxxxxxxx', 15, 1, 0.32).beat('snare', 'x.x.x.x.xxxxxxxx', 31, 1, 0.32).beat('crash', 'x', 8, 0.25, 0.4).beat('crash', 'x', 24, 0.25, 0.4);
  }], fin: { wet: 0.42, decay: 1.2, level: 0.14 } },

  w2: { bpm: 104, bars: 32, tonic: 50, scale: 'minor', layers: [(t) => {
    const C = [...FROSTc, ...FROSTc, ...Ac, ...FROSTc]; t.arp('celesta', C, 0, '0.1.2.1.3.2.1.2.', { v: 0.62, oct: 2, wide: 0.7, send: 0.4 }).comp('choir', C, 0, 'x_______', { v: 0.42, oct: 1, low: -3, wide: 0.6, send: 0.5 }).bassline('bassp', C, 0, 'r___f___', { v: 0.8, oct: -1 });
    t.mel('glock', FROST, 0, { oct: 2, v: 0.95, send: 0.5 }).mel('flute', FROST, 8, { oct: 2, v: 0.85, send: 0.45 }).mel('glock', FROST, 8, { oct: 2, v: 0.35, pan: 0.4, send: 0.5 }).mel('celesta', A, 16, { oct: 2, v: 1, send: 0.45 }).mel('flute', A, 16, { oct: 2, v: 0.55, send: 0.45, pan: -0.2 }).mel('glock', FROST, 24, { oct: 2, v: 0.9, on: FROSTc, harm: 1, send: 0.5 });
    t.beat('sleigh', 'x.o.x.o.', 0, 32, 0.4, { pan: 0.3, send: 0.2 });
  }, (t) => {
    const C = [...FROSTc, ...FROSTc, ...Ac, ...FROSTc]; t.arp('strs', C, 0, '0010202000102030', { v: 0.75, oct: 0, wide: 0.4, leg: 0.6, send: 0.2 }).bassline('bass', C, 0, 'r.rrr.rf', { v: 0.95, oct: -1 }).comp('brass', C, 8, 'x___x_x_', { v: 0.4, oct: 0, low: 2, wide: 0.5, send: 0.3 });
    t.beat('kick', 'x.....x.x.......', 0, 32, 0.9).beat('snare', '....x.......x..-', 0, 32, 0.6, { send: 0.25 }).beat('taiko', 'x.........x.x...', 0, 32, 0.6, { send: 0.25 }).beat('hat', 'x-x-x-x-x-x-x-xx', 0, 32, 0.26, { pan: -0.25 }).beat('tom', '........x.xxx.xx', 15, 1, 0.65).beat('tom', '........x.xxx.xx', 31, 1, 0.65).beat('crash', 'x', 8, 0.25, 0.36).beat('crash', 'x', 24, 0.25, 0.36);
  }], fin: { wet: 0.75, decay: 2.4, damp: 0.25, level: 0.135 } },

  w3: { bpm: 114, bars: 32, tonic: 57, scale: 'harm', swing: 0.16, layers: [(t) => {
    const C = [...HAUNTc, ...Ac, ...HAUNTc, ...Bc.map((c) => (c === 2 ? 0 : c))]; t.comp('pizz', C, 0, '.x.x.x.x', { v: 0.62, oct: 0, low: 0, leg: 0.4, send: 0.25 }).bassline('bassp', C, 0, 'r...f...', { v: 0.95, oct: -2 });
    t.mel('xylo', HAUNT, 0, { oct: 1, v: 0.95, send: 0.25 }).mel('ther', A, 8, { oct: 1, v: 1, send: 0.45, leg: 1 }).mel('xylo', HAUNT, 16, { oct: 1, v: 0.7, pan: 0.25, send: 0.25 }).mel('celesta', HAUNT, 16, { oct: 2, v: 0.55, pan: -0.3, send: 0.35 }).mel('ther', B.replace('2:.5 -1:1', '2:.5 0:1'), 24, { oct: 1, v: 0.95, send: 0.45, leg: 1 }).comp('organ', C.slice(8), 8, 'x_______', { v: 0.42, oct: 0, low: -6, wide: 0.5, send: 0.35 });
    t.beat('rim', '...x..x....x..x.', 0, 32, 0.3, { pan: 0.35, send: 0.2 }).beat('thump', 'x.......x.......', 0, 32, 0.5);
  }, (t) => {
    const C = [...HAUNTc, ...Ac, ...HAUNTc, ...Bc.map((c) => (c === 2 ? 0 : c))]; t.bassline('bass', C, 0, 'r.r.f.fl', { v: 1, oct: -2 }).comp('organ', C, 0, '.x.x.x.x', { v: 0.62, oct: 1, low: 0, leg: 0.5, wide: 0.5, send: 0.2 }).arp('strs', C, 16, '0120120101201201', { v: 0.55, oct: 0, wide: 0.5, leg: 0.6 });
    t.beat('kick', 'x..x....x..x....', 0, 32, 0.85).beat('snare', '....x.......x...', 0, 32, 0.6, { send: 0.22 }).beat('hat', 'x--x--x-x--x--x-', 0, 32, 0.32, { pan: -0.25 }).beat('rim', '..x..x....x..x..', 0, 32, 0.34, { pan: 0.4 }).beat('tom', '..........x.x.xx', 7, 1, 0.6).beat('tom', '..........x.x.xx', 23, 1, 0.6).beat('tom', '........x.x.x.xx', 31, 1, 0.6).beat('crash', 'x', 0, 0.25, 0.36).beat('crash', 'x', 16, 0.25, 0.36);
  }], fin: { wet: 0.6, decay: 1.9, damp: 0.4, level: 0.14 } },

  w4: { bpm: 122, bars: 32, tonic: 52, scale: 'phryg', layers: [(t) => {
    const C = [...LAVAc, ...LAVAc, ...LAVAa, ...LAVAc]; t.bassline('bassp', C, 0, 'r..rr.f.', { v: 0.95, oct: -1 }).comp('oud', C, 0, 'x..x..x.', { v: 0.55, oct: 0, low: 3, strum: 0.014, send: 0.2 }).comp('pad', C, 0, 'x_______', { v: 0.6, oct: 0, low: -5, wide: 0.6, send: 0.3 });
    t.mel('oud', LAVA, 0, { oct: 1, v: 1, send: 0.25 }).mel('flute', LAVA, 8, { oct: 1, v: 0.9, send: 0.35 }).mel('oud', LAVA, 8, { oct: 1, v: 0.5, pan: 0.35 }).mel('oud', A, 16, { oct: 1, v: 1, send: 0.25 }).mel('flute', A, 16, { oct: 1, v: 0.6, send: 0.35, pan: -0.25 }).mel('flute', LAVA, 24, { oct: 1, v: 0.85, send: 0.35 }).mel('oud', LAVA, 24, { oct: 2, v: 0.55, pan: -0.3 });
    t.beat('taiko', 'x.....x...x.....', 0, 32, 0.45, { send: 0.3 }).beat('shaker', 'x-ox-ox-x-ox-oxo', 0, 32, 0.26, { pan: 0.3 });
  }, (t) => {
    const C = [...LAVAc, ...LAVAc, ...LAVAa, ...LAVAc]; t.bassline('dbass', C, 0, 'rrorrrof', { v: 0.95, oct: -1 }).mel('brass', LAVA, 0, { oct: 0, v: 0.95, send: 0.25, on: LAVAc, harm: -1 }).mel('brass', LAVA, 8, { oct: 0, v: 0.95, send: 0.25, on: LAVAc, harm: -1 }).comp('brass', C.slice(16), 16, 'x..x....', { v: 0.6, oct: 0, low: 0, leg: 0.6, wide: 0.5, send: 0.25 }).mel('brass', LAVA, 24, { oct: 0, v: 1, send: 0.25, on: LAVAc, harm: 1 });
    t.beat('kick', 'x...x.x.x...x...', 0, 32, 0.9).beat('taiko', 'x..x..x.x..x..xx', 0, 32, 0.6, { send: 0.25 }).beat('snare', '....x.......x...', 0, 32, 0.65, { send: 0.2 }).beat('clap', '....x.......x..o', 0, 32, 0.4, { send: 0.2 }).beat('hat', 'x-ox-ox-x-ox-ox-', 0, 32, 0.3, { pan: -0.25 }).beat('tom', '....x.x.xx.xx.xx', 7, 1, 0.7).beat('tom', '....x.x.xx.xx.xx', 15, 1, 0.7).beat('tom', '....x.x.xx.xx.xx', 23, 1, 0.7).beat('tom', 'x.x.x.x.xxxxxxxx', 31, 1, 0.7).beat('crash', 'x', 0, 0.25, 0.4).beat('crash', 'x', 16, 0.25, 0.4);
  }], fin: { wet: 0.5, decay: 1.6, level: 0.14 } },

  w5: { bpm: 132, bars: 32, tonic: 48, scale: 'minor', layers: [(t) => {
    const C = [...NETc, ...NETc, ...NETa, ...NETc]; t.arp('arpc', C, 0, '0123432101234321', { v: 0.85, oct: 2, wide: 0.7, send: 0.25 }).comp('pad', C, 0, 'x_______', { v: 0.62, oct: 1, low: 0, wide: 0.8, send: 0.35 }).bassline('bass', C, 0, 'r...r..r', { v: 0.7, oct: -1 });
    t.mel('chip', NET, 0, { oct: 1, v: 1, send: 0.2, echo: 0.75 }).mel('lead', NET, 8, { oct: 2, v: 0.85, send: 0.25, echo: 0.75 }).mel('chip', A, 16, { oct: 2, v: 0.95, send: 0.2, echo: 0.75 }).mel('lead', NET, 24, { oct: 2, v: 0.85, on: NETc, harm: -1, send: 0.25 }).mel('chip', NET, 24, { oct: 1, v: 0.5, pan: 0.35 });
    t.beat('hat', '--x---x---x---x-', 0, 32, 0.26, { pan: -0.2 }).beat('snap', '....x.......x...', 0, 32, 0.4, { send: 0.3 });
  }, (t) => {
    const C = [...NETc, ...NETc, ...NETa, ...NETc]; t.pump('x...x...x...x...', 0.6, 0.24); t.bassline('sbass', C, 0, 'rrorrrorrrorroso', { step: 0.25, v: 0.9, oct: -1, duck: 1 }).comp('saws', C, 0, 'x_____x_', { v: 0.62, oct: 1, low: 0, wide: 0.8, duck: 1, send: 0.25 }).arp('chip', C, 16, '4.3.2.3.4.5.4.3.', { v: 0.32, oct: 2, wide: 0.7, duck: 1 });
    t.beat('kick', 'x...x...x...x..o', 0, 32, 1).beat('snare', '....x.......x...', 0, 32, 0.6, { send: 0.25 }).beat('clap', '....x.......x...', 0, 32, 0.5, { send: 0.25 }).beat('ohat', '..x...x...x...x.', 0, 32, 0.3, { pan: 0.2 }).beat('hat', 'x-x-x-x-x-x-xxxx', 0, 32, 0.24, { pan: -0.25 }).beat('tom', 'x.x.x.x.xx.xx.xx', 15, 1, 0.55).beat('snare', 'x.x.x.x.xxxxxxxx', 31, 1, 0.32).beat('rev', 'x', 15.4, 0.25, 0.7).beat('crash', 'x', 0, 0.25, 0.36).beat('crash', 'x', 16, 0.25, 0.4);
  }], fin: { wet: 0.5, decay: 1.5, level: 0.14 } },

  // one against one: the theme puts its boxing gloves on
  duel: { bpm: 138, bars: 32, tonic: 52, scale: 'dorian', layers: [(t) => {
    const C = [...DUELc, ...DUELc, ...Ac, ...DUELc]; t.arp('strs', C, 0, '0120312001203120', { v: 0.7, oct: 1, wide: 0.6, leg: 0.6, send: 0.2 }).bassline('dbass', C, 0, 'r.rrr.fo', { v: 0.9, oct: -1 }).comp('pad', C, 0, 'x_______', { v: 0.55, oct: 0, low: 0, wide: 0.7, send: 0.3 });
    t.mel('brass', DUEL, 0, { oct: 1, v: 1, send: 0.28, on: DUELc, harm: -1 }).mel('lead', DUEL, 8, { oct: 1, v: 0.95, send: 0.25, echo: 0.75 }).mel('brass', DUEL, 8, { oct: 0, v: 0.55, pan: 0.3 }).mel('whistle', A, 16, { oct: 2, v: 0.75, send: 0.35 }).mel('brass', A, 16, { oct: 1, v: 0.6, send: 0.28 }).mel('brass', DUEL, 24, { oct: 1, v: 1, send: 0.28, on: DUELc, harm: 1 }).mel('glock', DUEL, 24, { oct: 2, v: 0.4, pan: 0.4, send: 0.35 });
    t.beat('clap', '....x.......x.x.', 0, 32, 0.45, { send: 0.22 }).beat('shaker', 'x-o-x-o-x-o-x-oo', 0, 32, 0.26, { pan: 0.3 }).beat('thump', 'x.....x.x.......', 0, 32, 0.55);
  }, (t) => {
    const C = [...DUELc, ...DUELc, ...Ac, ...DUELc]; t.pump('x...x...x...x...', 0.45, 0.2); t.bassline('sbass', C, 0, 'r.ror.ro', { v: 0.75, oct: -1, duck: 1 }).comp('brass', C, 0, 'x..x..xo', { v: 0.5, oct: 0, low: 0, leg: 0.45, wide: 0.6 }).comp('saws', C, 8, 'x..x..x.', { v: 0.4, oct: 1, low: -2, leg: 0.6, wide: 0.8, duck: 1, send: 0.2 }).arp('chip', C, 16, '0.2.4.2.3.2.4.3.', { v: 0.3, oct: 2, wide: 0.7, duck: 1 });
    t.beat('kick', 'x...x...x...x..o', 0, 32, 0.95).beat('snare', '....x.......x..-', 0, 32, 0.65, { send: 0.2 }).beat('hat', 'x-x-x-x-x-x-x-xx', 0, 32, 0.28, { pan: -0.25 }).beat('ohat', '..x...x...x...x.', 8, 24, 0.26, { pan: 0.25 }).beat('cow', 'x..x..x.....x...', 16, 8, 0.32, { pan: 0.35 }).beat('tom', '........x.x.xxxx', 7, 1, 0.65).beat('tom', '........x.x.xxxx', 15, 1, 0.65).beat('tom', '........x.x.xxxx', 23, 1, 0.65).beat('snare', 'x.x.x.x.xxxxxxxx', 31, 1, 0.35).beat('crash', 'x', 0, 0.25, 0.4).beat('crash', 'x', 8, 0.25, 0.34).beat('crash', 'x', 16, 0.25, 0.4).beat('crash', 'x', 24, 0.25, 0.4);
  }], fin: { wet: 0.45, decay: 1.4, level: 0.15 } },

  // the bakery: slow, warm, smells good
  bakery: { bpm: 96, bars: 24, tonic: 65, swing: 0.16, layers: [(t) => {
    const C = [...BAKEc, ...Ac, ...BAKEc]; t.comp('uke', C, 0, 'x.xx.xx.', { v: 0.5, strum: 0.014, oct: 0, low: -5, send: 0.2 }).bassline('pizz', C, 0, 'r_..f_..', { v: 0.9, oct: -2 });
    t.mel('celesta', BAKE, 0, { oct: 1, v: 0.95, send: 0.35 }).mel('flute', A, 8, { oct: 0, v: 0.8, send: 0.35 }).mel('marimba', A, 8, { oct: 0, v: 0.35, pan: -0.35 }).mel('whistle', BAKE, 16, { oct: 1, v: 0.7, send: 0.35 }).mel('celesta', BAKE, 16, { oct: 1, v: 0.5, pan: 0.3, send: 0.35, on: BAKEc, harm: 1 });
    t.arp('marimba', Ac, 8, '0.2.1.2.3.2.1.2.', { step: 0.25, oct: 0, v: 0.24, wide: 0.5 }).beat('snap', '....x.......x...', 0, 24, 0.36, { send: 0.3 }).beat('shaker', 'o-x-o-x-', 8, 16, 0.24, { pan: 0.3 }).beat('thump', 'x.........x.....', 0, 24, 0.4);
  }], fin: { wet: 0.5, decay: 1.4, level: 0.14 } },

  boss: { bpm: 146, bars: 32, tonic: 50, scale: 'harm', layers: [(t) => {
    const C = [...BOSSc, ...BOSSc, ...Ac, ...BOSSc]; t.pump('x...x...x...x...', 0.35, 0.18); t.bassline('dbass', C, 0, 'rrrorrro', { v: 1, oct: -1, duck: 1 }).arp('strs', C, 0, '0121012101210121', { v: 0.8, oct: 1, wide: 0.6, leg: 0.55, send: 0.2 }).comp('choir', C, 0, 'x_______', { v: 0.75, oct: 1, low: -2, wide: 0.7, send: 0.4 });
    t.mel('brass', BOSS, 0, { oct: 1, v: 1.1, send: 0.3, on: BOSSc, harm: -1 }).mel('brass', BOSS, 8, { oct: 1, v: 1, send: 0.3, on: BOSSc, harm: 1 }).mel('lead', BOSS, 8, { oct: 2, v: 0.6, send: 0.3, pan: 0.3 }).mel('lead', A, 16, { oct: 2, v: 0.95, send: 0.3, echo: 0.75 }).mel('brass', A, 16, { oct: 1, v: 0.75, send: 0.3 }).mel('brass', BOSS, 24, { oct: 1, v: 1.1, send: 0.3, on: BOSSc, harm: -1 }).mel('chip', BOSS, 24, { oct: 2, v: 0.6, pan: -0.3 }).comp('brass', C, 0, 'x.....x.', { v: 0.45, oct: 0, low: -2, leg: 0.5, wide: 0.6 });
    t.beat('kick', 'x...x...x...x.x.', 0, 32, 1).beat('snare', '....x.......x..o', 0, 32, 0.72, { send: 0.2 }).beat('taiko', 'x..x..x...x...xx', 0, 32, 0.6, { send: 0.3 }).beat('hat', 'x-x-x-x-', 0, 32, 0.3, { pan: -0.25 }).beat('ohat', '..............x.', 0, 32, 0.32, { pan: 0.25 }).beat('tom', 'x.xx.xx.x.x.xxxx', 7, 1, 0.75).beat('tom', 'x.xx.xx.x.x.xxxx', 15, 1, 0.75).beat('tom', 'x.xx.xx.x.x.xxxx', 23, 1, 0.75).beat('tom', 'xxxxxxxxxxxxxxxx', 31, 1, 0.65).beat('crash', 'x', 0, 0.25, 0.45).beat('crash', 'x', 8, 0.25, 0.4).beat('crash', 'x', 16, 0.25, 0.45).beat('crash', 'x', 24, 0.25, 0.45);
  }], fin: { wet: 0.5, decay: 1.6, level: 0.17 } },
};

// renders layer i of a song: [left, right] samples
export function renderLayer(name, i, sr, cache) { const s = SONGS[name], t = new Track(sr, s.bpm, s.bars, { tonic: s.tonic, scale: s.scale, swing: s.swing, cache }); s.layers[i](t); return t.finish(s.fin); }
