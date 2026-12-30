// Enemies, buds, blades and gates each need a drawing formula of their own, and a phone takes a good part of a second to
// prepare a new one. All of them are prepared here, behind the loading screen, so that second never comes out of a fight.
import { THREE } from './core.js';
import { white } from './mat.js';
import { charMat, SHADE, SPIR } from './rig.js';
import { caster } from './gfx.js';
import { armMesh } from './arms.js';
import { models } from './pop.js';

let kept = null; // held for good: a formula that nobody holds is thrown away and has to be made again
export function warm(g, st) {
  if (kept) return; const B = kept = new THREE.Group(), t = { c: white, n: white, m: white }, S = models(st);
  const dot = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2]]) dot.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * k), k));
  dot.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(12), 4)); dot.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(12), 4, true)); dot.boundingSphere = new THREE.Sphere();
  const put = m => { m.traverse(o => { o.frustumCulled = false; }); B.add(m); return m; }, sk = new THREE.Skeleton([new THREE.Bone()], [new THREE.Matrix4()]);
  for (const o of [{}, { alpha: 1 }, { alpha: 1, frag: SPIR + SHADE }]) { const s = new THREE.SkinnedMesh(dot, charMat(t, o)); s.bind(sk, new THREE.Matrix4()); caster(s, true, false); put(s); const c = new THREE.Mesh(dot, charMat(t, o)); caster(c, true, false); put(c); }
  const tiny = m => { m.scale.setScalar(0); m.matrixAutoUpdate = false; m.updateMatrix(); return put(m); }; tiny(armMesh('oath')); for (const [q, m] of [[S.stem, S.stemMat], [S.base, S.wood], [S.bandB, S.gold]]) { const o = new THREE.Mesh(q, m); caster(o, true, false); tiny(o); } const pet = tiny(new THREE.InstancedMesh(S.pet, S.petMat(), 1)); pet.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0));
  let n = 0; pet.onAfterRender = () => { if (++n > 1) B.visible = false; }; g.scene.add(B);
}
/** the rest of the world, hidden parts included, is prepared in the background */
export function warmRest(g, st) { try { if (st && !st.sky.lit) g.r.compileAsync(st.sky.mkLights(), g.fsCam, g.fsScene).catch(() => { }); return g.r.compileAsync(g.scene, g.cam).catch(() => { }); } catch { } }
