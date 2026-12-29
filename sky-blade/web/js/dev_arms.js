// Developer view of the armoury: ?m=arms&w=oath,katana,...&p=x,z&yaw=
import { THREE, V } from './core.js'; import { loadArms, armMesh, armMeta } from './arms.js';
export default async ({ g, st }) => { const Q = new URLSearchParams(location.search); await loadArms(); const L = Q.get('w').split(','), P = (Q.get('p') || '0,45').split(',').map(Number), yaw = +(Q.get('yaw') || 20) * Math.PI / 180, gap = +(Q.get('gap') || .42);
  L.forEach((n, i) => { const m = armMesh(n), o = (i - (L.length - 1) / 2) * gap; const x = P[0] + Math.cos(yaw) * o, z = P[1] - Math.sin(yaw) * o; m.matrix.compose(V(x, st.col.ground(x, z, 900, .5) + 1.05, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw + (i % 2 ? .35 : -.35), 0)), V(1, 1, 1)); m.matrixWorldNeedsUpdate = true; g.scene.add(m); }); };
