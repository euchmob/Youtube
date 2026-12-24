// Film strips of one figure after another, to see how they move: node move.cjs out.png hero|mob "foxy,boom:LRL" [size] [frames] [yaw] [el] [json: {dt, every, cast, joy, on, speed, a0, idle, t0, zoom}]
// hero: one row is one blow and what comes after it. mob: two steps. Needs a web server in the root of the repository: python3 -m http.server 8130
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [, , out, kind, list, size = 170, frames = 12, yaw = 0.6, el = 0.2, more = '{}'] = process.argv, C = path.join(__dirname, '../.cache/'), o = JSON.parse(more), port = process.env.PORT || 8130;
  const jobs = list.split(',').map((s) => { const [id, p = ''] = s.split(':'), f = ['film', 'lab', 'heroes', 'mobs', 'units'].map((d) => `${C}${d}/${id}.bin`).filter(fs.existsSync)[0]; if (!f) throw Error('no ' + id); return { id, p, url: '/art/.cache/' + path.relative(C, f) }; });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message, (e.stack || '').slice(0, 300))); p.on('console', (m) => /error|warn/i.test(m.type()) && !/ReadPixels/.test(m.text()) && console.log(m.text().slice(0, 900)));
  await p.goto(`http://localhost:${port}/art/film/look.html`);
  const url = await p.evaluate(async ([jobs, kind, size, frames, yaw, el, o]) => {
    const { Engine } = await import('/docs/js/gfx/engine.js'), { parseModel } = await import('/docs/js/gfx/model.js'), A = await import('/docs/js/view/anim.js'), { Pose, Fx, writeActor, bonePoint, HEAD } = await import('/docs/js/gfx/actors.js'), e = new Engine(document.querySelector('#c')); e.resize(64, 64);
    for (const j of jobs) if (!e.models.has(j.id)) e.models.set(j.id, await parseModel(await (await fetch(j.url + '?' + Math.random())).arrayBuffer()));
    const cv = document.createElement('canvas'); cv.width = frames * size; cv.height = jobs.length * size; const k = cv.getContext('2d'); k.fillStyle = o.bg || '#8fb27a'; k.fillRect(0, 0, cv.width, cv.height);
    jobs.forEach((j, row) => {
      const v = e.look(j.id, j.p).v, M = { s: o.s ?? 0.7, t: o.t0 ?? 1, ph: 0, leg: 0 }, Q = { every: o.every || 9, last: -9 }, S = {}, mv = v.model.h, every = o.every || 1.1, dt = 1 / 60, step = o.dt || (kind === 'hero' ? 0.05 : 0.04), n = Math.round(step / dt), data = new Float32Array((HEAD + v.n * 3) * 4), fx = new Fx(), i = v.b.head ?? v.b.body ?? 0, piv = [...v.pivot.slice(i * 3, i * 3 + 3)], q3 = [0, 0, 0]; let now = 0, x = 0, last = -1;
      const pose = (p) => {
        p.reset(); if (kind === 'hero') { if (o.idle) A.heroPose(p, v, j.id, j.p, { M, t: M.t, s: M.s, a: 9, w: 0, on: 0, hot: 0, n: 0, cast: 1, full: 0, joy: 0, wide: 0, ...o }); else { const w = o.joy ? 9 : ((now - 0.3) % every), hit = now >= 0.3 && Math.floor((now - 0.3) / every) !== last; if (hit) last = Math.floor((now - 0.3) / every); A.rhythm(Q, now, hit && !o.cast, o.cast ? 9 : now < 0.3 ? 0.3 - now : every - w, false); A.heroPose(p, v, j.id, j.p, { M, t: M.t, s: M.s, a: Q.a, w: Q.w, w0: Q.w0, hot: o.cast ? 0 : 1, on: Q.a < 0.4 ? 1 : 0, n: Q.n || 0, cast: o.cast ? Math.min(1, now / 0.75) : 1, joy: o.joy ? 1 : 0, full: 0, wide: 0 }); } }
        else { const sp = o.speed ?? mv.spd ?? 0.75; A.stride(M, mv, dt, sp * dt, 1); x += sp * dt; A.bodyPose(p, v, mv, M, o.still ? 0 : 1, null); if (o.plight) A.plight(p, v, o.plight, now, M.s); A.eyes(p, v, M.t, M.s, {}); }
      };
      const P = new Pose(v.n); const tick = () => { pose(P); P.bend(v); writeActor(data, 0, v, P, 0, 0, x, 0, 1, fx, 0, 0); bonePoint(i, piv, q3); A.feel(M, q3[0], q3[1], q3[2], 0, dt); now += dt; M.t += dt; };
      if (kind !== 'hero') for (let i = 0; i < 90; i++) tick(); let warm = o.warm || 0; while (warm-- > 0) tick();
      for (let f = 0; f < frames; f++) { let snap = null; const pic = e.portrait(j.id, { path: j.p, size, yaw, el, fur: 12, zoom: o.zoom || 0.8, cy: o.cy, ss: 1, pose: (q) => { pose(q); snap = 1; } }); k.drawImage(pic, f * size, row * size); for (let a = 0; a < n; a++) tick(); }
      k.fillStyle = '#fff'; k.font = '12px sans-serif'; k.fillText(j.id + ' ' + j.p, 4, row * size + 14);
    });
    return cv.toDataURL('image/png');
  }, [jobs, kind, +size, +frames, +yaw, +el, o]);
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await b.close(); console.log('ok', out);
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
