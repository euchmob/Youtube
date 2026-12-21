// Turns the sculpting functions into ready-to-draw models, on first use.
import { Geo } from '../gfx/geo.js';

export class Models {
  constructor(...sets) { this.def = Object.assign({}, ...sets); this.cache = new Map(); }
  has(n) { return !!this.def[n]; }
  // hi = smoother version for portraits and the showroom
  get(name, hi = false) {
    const key = hi ? name + '+' : name;
    let m = this.cache.get(key);
    if (m) return m;
    const d = this.def[name];
    if (!d) throw new Error('unknown model ' + name);
    const g = new Geo(hi ? 1.25 : 0.78); d.build(g);
    const mesh = g.build(), n = mesh.bones.length;
    m = {
      name, mesh, n, b: mesh.map, anim: d.anim, dither: d.dither, noShadow: d.noShadow, focus: d.focus, fit: d.fit, cap: d.cap, tint: d.tint, yaw: d.yaw, ph: d.ph ?? 0.9, muzzle: d.muzzle || [0, 0.7, 0.4], height: d.height || 0, top: d.height || mesh.hi[1],
      parent: Int8Array.from(mesh.bones, (b) => b.parent), pivot: Float32Array.from(mesh.bones.flatMap((b) => b.pivot)),
    };
    this.cache.set(key, m);
    return m;
  }
}

import { HERO_MODELS } from './heroes.js';
import { HERO2_MODELS } from './heroes2.js';
import { HERO3_MODELS } from './heroes3.js';
import { MOB_MODELS } from './mobs.js';
import { MOB2_MODELS } from './mobs2.js';
import { PROP_MODELS } from './props.js';
export const allModels = () => new Models(HERO_MODELS, HERO2_MODELS, HERO3_MODELS, MOB_MODELS, MOB2_MODELS, PROP_MODELS);
