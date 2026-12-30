// The armoury at run time: one atlas, one geometry per weapon, and how each piece sits in a hand.
import { THREE, V, getJSON, getTex } from './core.js';
import { geometry, charMat, SPIR } from './rig.js';
import { caster } from './gfx.js';
let data = null, tex = null; const geos = {};
export async function loadArms() { if (data) return; const b = 'assets/char/arms'; const [j, c, n, m] = await Promise.all([getJSON(b + '.json'), getTex(b + '_c.webp', { srgb: true, clamp: true }), getTex(b + '_n.webp', { clamp: true, half: true }), getTex(b + '_m.webp', { clamp: true })]); data = j; tex = { c, n, m }; }
export const armMeta = n => data?.[n]?.meta || {};
export const armBox = n => data?.[n] && { lo: data[n].lo_, hi: data[n].hi_ };
export function armGeo(n) { if (!geos[n]) { const j = data[n], g = geos[n] = geometry({ ...j, h: 1 }, false); g.boundingSphere = null; g.computeBoundingSphere(); } return geos[n]; }
const GLOW = { oath: '#8cc4ff', moonblade: '#79c2ff', dawnblade: '#ffbe5c', ghostblade: '#5aa2ff', katana: '#ff5a48', fang: '#9a7cff', twinblade: '#ffc870', staff: '#7fb4ff', lantern: '#ffb64a', oathbreaker: '#5aaaff', crownblade: '#ffb850', flamberge: '#ff6a20', nightblade: '#a79cff', iceaxe: '#7fd0ff', hammer: '#ff6a20', spear: '#ffc870', scythe: '#7cc4ff', bow: '#ffc870', sunhalberd: '#ffc870', glaive: '#4f9cff', icesword: '#7fd0ff', icehammer: '#8fd8ff', cultstaff: '#ff6a20', s_sun: '#ffc870', s_moon: '#79c2ff' };
export const armGlow = n => GLOW[n] || '#ffffff';
export function armMesh(n, o = {}) { const mat = charMat(tex, { glow: GLOW[n] || '#ffffff', double: false, ...o, frag: SPIR + 'emi+=alb*metal*(uAmbT*.55+uAmbB*.25+uSunCol*.05);' + (o.frag || '') }); mat.uniforms.uGlowC.value.multiplyScalar(o.k ?? 2.2); const m = new THREE.Mesh(armGeo(n), mat); m.name = n; m.matrixAutoUpdate = false; if (o.shadow !== false) caster(m, true, false); return m; }
const Q = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
export const SEAT = { // how weapon space sits in the hand's T-pose frame
  r: { off: [-.095, -.035, .0], q: Q(V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0)) }, l: { off: [.095, -.035, .0], q: Q(V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)) }, shield: { off: [.02, .05, .0], q: Q(V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0)) },
};
/** put a weapon in a hand of a Rig; returns the attachment */
export function arm(rig, name, hand = 'r', o = {}) { const mt = armMeta(name), s = mt.shield ? SEAT.shield : SEAT[hand], m = armMesh(name, o); if (o.link !== false) { m.material.uniforms.uDis = rig.mat.uniforms.uDis; for (const k of ['uDisC', 'uSpir', 'uSpirC']) m.material.uniforms[k] = rig.mat.uniforms[k]; m.material.uniforms.uFade = rig.mat.uniforms.uFade; } const q = o.rot ? s.q.clone().multiply(o.rot) : s.q; const a = rig.attach(m, 'hand_' + (hand === 'l' || mt.shield ? 'l' : 'r'), o.off || s.off, q, o.scale || 1); a.name = name; a.meta = mt; a.scale = o.scale || 1; return a; }
