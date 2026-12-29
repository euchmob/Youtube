// Developer page: loads the world without the game and lets the test script place the camera.
import { THREE, V } from './core.js';
import { U } from './mat.js';
import { Gfx } from './gfx.js';
import { Stage } from './world.js';
const Q = new URLSearchParams(location.search);
window.__err = []; addEventListener('error', e => window.__err.push(e.message)); addEventListener('unhandledrejection', e => window.__err.push(String(e.reason && e.reason.stack || e.reason)));
(async () => {
  const g = new Gfx(document.getElementById('c'), Q.get('q') || 'high'); g.auto = false; window.g = g; window.THREE = THREE;
  const t0 = performance.now(), st = window.st = new Stage(g); const marks = []; await st.load(s => marks.push(s + ' ' + Math.round(performance.now() - t0))); console.log('load ms', Math.round(performance.now() - t0), marks.join(', '), 'tris', st.kit.sites.reduce((a, s) => a + (s.tris || 0), 0), 'fires', st.kit.fires.length, 'flora', Object.values(st.flora.types).reduce((a, b) => a + b.items.length, 0));
  window.view = async (x, z, yaw, pitch = 0, up = 1.8, region, time = 10, fov = 58, abs) => {
    if (region) await st.setRegion(region, 0); const y = abs ? up : st.col.ground(x, z, 900, .5) + up; g.cam.fov = fov; g.cam.position.set(x, y, z); g.cam.rotation.set(0, 0, 0, 'YXZ'); g.cam.rotation.set(pitch, yaw + Math.PI, 0, 'YXZ'); g.resize(); g.cam.updateProjectionMatrix(); g.cam.updateMatrixWorld(true);
    g.focus.set(x + Math.sin(yaw) * 6, y - up, z + Math.cos(yaw) * 6); g.farDirty = true; for (let i = 0; i < 6; i++) st.fx.lights.update(g.cam, st.fx.fires, .1, time, g.cam.position); st.update(.016, time, g.cam.position); window.extra?.(); g.render(.016, time);
    const e = g.r.getContext().getError(); return { tris: g.r.info.render.triangles, calls: g.r.info.render.calls, y: +y.toFixed(1), gl: e, err: window.__err };
  };
  if (Q.get('m')) for (const m of Q.get('m').split(',')) await (await import(`./dev_${m}.js`)).default({ g, st });
  window.ready = true;
})();
