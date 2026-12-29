// Developer page: loads the world without the game and lets the test script place the camera.
import { THREE, V, getJSON, getTex } from './core.js';
import { U } from './mat.js';
import { Gfx } from './gfx.js';
import { Sky } from './sky.js';
import { Terrain, decodeHeight } from './terrain.js';
const Q = new URLSearchParams(location.search);
window.__err = []; addEventListener('error', e => window.__err.push(e.message)); addEventListener('unhandledrejection', e => window.__err.push(String(e.reason && e.reason.stack || e.reason)));
(async () => {
  const g = new Gfx(document.getElementById('c'), Q.get('q') || 'high'); g.auto = false; window.g = g; window.THREE = THREE;
  const T = u => getTex('assets/' + u, { clamp: true }), R = (u, o) => getTex('assets/' + u, o);
  const [hj, macro, splat, light, groundL, groundN] = await Promise.all([getJSON('assets/world/height.json'), getTex('assets/world/macro.webp', { srgb: true, clamp: true }), T('world/splat.webp'), T('world/light.webp'), R('tex/ground_l.webp', { aniso: 8 }), R('tex/ground_n.webp')]);
  let t0 = performance.now(); const h = decodeHeight(hj); console.log('decode ms', performance.now() - t0, 'h0', h[0], h[512 * 1025 + 512]);
  const ter = window.ter = new Terrain(g, h, { macro, splat, light, groundL, groundN }); const sky = window.sky = new Sky(g);
  const mods = window.mods = {}; for (const m of (Q.get('m') || '').split(',').filter(Boolean)) mods[m] = await (await import(`./dev_${m}.js`)).default({ g, ter, sky });
  window.view = async (x, z, yaw, pitch = 0, up = 1.8, region, time = 10, fov = 58) => {
    if (region) await sky.set(region, 0); const y = ter.H(x, z) + up; g.cam.fov = fov; g.cam.position.set(x, y, z); g.cam.rotation.set(0, 0, 0, 'YXZ'); g.cam.rotation.set(pitch, yaw + Math.PI, 0, 'YXZ'); g.resize(); g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true);
    U.uTime.value = time; g.focus.set(x + Math.sin(yaw) * 6, y - up, z + Math.cos(yaw) * 6); g.farDirty = true; ter.update(g.cam); for (const k in mods) mods[k].update?.(g.cam, .016, time); sky.update(0); g.render(.016, time);
    const e = g.r.getContext().getError(); return { tris: g.r.info.render.triangles, calls: g.r.info.render.calls, patches: ter.count, y, gl: e, err: window.__err };
  };
  window.ready = true;
})();
