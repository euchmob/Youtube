// Renders weapons, shields and armours one by one so a script can cut them into the icon sheet.
import { THREE, V, clamp } from './core.js';
import { U, mk } from './mat.js';
import { loadArms, armMesh, armBox, armMeta } from './arms.js';
import { loadAnims, loadChar, Rig, dropChar } from './rig.js';
export default async function ({ g, st }) {
  await Promise.all([loadArms(), loadAnims('assets/anim/base.json', 'assets/anim/moves.json')]); await st.setRegion('r5', 0); for (const o of st.worldObjs) o.visible = false; st.sky.mesh.visible = false; const post = g.post; Object.assign(post, { bloom: .0, shaft: 0, vig: 0, grain: 0, exposure: 1.0, sat: 1.12, contrast: 1.08 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShaderMaterial({ uniforms: { c: { value: 0 } }, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float c; void main(){ gl_FragColor=vec4(vec3(c),1.); }' })); back.renderOrder = -9; g.scene.add(back); const y0 = 400; const cam = g.cam; let cur = null; U.uFog.value.x = 0;
  const lit = () => { U.uSunCol.value.setRGB(5.2, 4.3, 3.2); U.uAmbT.value.setRGB(.62, .72, .9); U.uAmbB.value.setRGB(.34, .28, .22); U.uFill.value.set(.16, .15, .14, 1.25); U.uFog.value.x = 0; };
  window.icon = async (kind, n, white) => {
    if (cur && cur.id !== kind + n) { cur.off(); cur = null; } if (!cur) {
      if (kind === 'w' || kind === 's') { const m = armMesh(n, { shadow: false, k: 1.15 }), b = armBox(n), mt = armMeta(n); g.scene.add(m); let ms = [m]; const L = b.hi[1] - b.lo[1], W = Math.max(b.hi[0] - b.lo[0], .1), cy = (b.hi[1] + b.lo[1]) / 2, cx = (b.hi[0] + b.lo[0]) / 2; const pose = (q, a, dx, dy, tw) => { const Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, tw, 0)).premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a)); q.matrix.compose(V(-cx, -cy, 0).applyQuaternion(Q).add(V(dx, y0 + dy, 0)), Q, V(1, 1, 1)); q.matrixWorldNeedsUpdate = true; }; const shield = kind === 's'; if (mt.dual) { const m2 = armMesh(n, { shadow: false, k: 1.15 }); g.scene.add(m2); ms.push(m2); pose(m, -.72, L * .0, 0, .28); pose(m2, .72, 0, 0, Math.PI - .28); } else pose(m, shield ? -.10 : -Math.PI / 4, 0, 0, shield ? -.42 : .30); const ext = shield ? Math.max(L, W) * 1.12 : mt.dual ? L * .92 : (L + W) * .72; cur = { id: kind + n, off: () => ms.forEach(q => { g.scene.remove(q); q.material.dispose(); }), ext, at: V(0, y0, 0), d: 14, h: 0 }; }
      else { const a = await loadChar(n), R = new Rig(g, a, { yaw: -.42, feet: 0, shadow: false }); R.pos.set(0, y0 - 1.30, 0); for (let i = 0; i < 50; i++) R.update(.03); cur = { id: kind + n, off: () => { R.dispose(); dropChar(n); }, ext: 1.34, at: V(0, y0 + .02, 0), d: 14 }; }
    }
    cam.fov = 2 * Math.atan(cur.ext / 2 / cur.d) * 180 / Math.PI; cam.position.set(0, cur.at.y + .0, cur.d); cam.up.set(0, 1, 0); cam.lookAt(cur.at); g.resize(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); back.position.set(0, y0, -60); back.updateMatrixWorld(); back.material.uniforms.c.value = white ? 6 : 0; g.focus.copy(cur.at); lit(); g.farDirty = false; g.scene.updateMatrixWorld(true); g.render(.016, 1.2); return true;
  };
}
