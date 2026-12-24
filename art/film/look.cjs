// Takes a picture of figures with the engine of the game: node look.cjs out.png "foxy,foxy:LRL,heroes/boom" [size] [yaw,yaw] [el] [json with more: {pose,zoom,cy,t,cols,bg,far}]
// A figure is looked for in art/.cache/{heroes,mobs,units,lab}/<id>.bin. Needs a web server in the root of the repository: python3 -m http.server 8130
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [, , out, list, size = 300, yaws = '0.42', el = 0.16, more = '{}'] = process.argv, C = path.join(__dirname, '../.cache/'), o = JSON.parse(more), port = process.env.PORT || 8130;
  const jobs = list.split(',').map((s) => { const [id, p = ''] = s.split(':'), f = ['film', 'lab', 'heroes', 'mobs', 'units'].map((d) => `${C}${d}/${id}.bin`).filter(fs.existsSync)[0]; if (!f) throw Error('no ' + id); return { id, p, url: '/art/.cache/' + path.relative(C, f) }; });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => /error|warn/i.test(m.type()) && !/ReadPixels/.test(m.text()) && console.log(m.text().slice(0, 1500)));
  await p.goto(`http://localhost:${port}/art/film/look.html`);
  const url = await p.evaluate(async ([jobs, size, yaws, el, o]) => {
    const { Engine } = await import('/docs/js/gfx/engine.js'), { parseModel } = await import('/docs/js/gfx/model.js'), A = await import('/docs/js/view/anim.js').catch(() => ({})), e = new Engine(document.querySelector('#c')); e.resize(64, 64);
    for (const j of jobs) if (!e.models.has(j.id)) e.models.set(j.id, await parseModel(await (await fetch(j.url + '?' + Math.random())).arrayBuffer()));
    const N = jobs.length * yaws.length, col = o.cols || Math.min(N, yaws.length > 1 ? yaws.length * Math.max(1, Math.floor(6 / yaws.length)) : Math.ceil(Math.sqrt(N * 1.6))), cv = document.createElement('canvas'); cv.width = col * size; cv.height = Math.ceil(N / col) * size; const k = cv.getContext('2d'); k.fillStyle = o.bg || '#8fb27a'; k.fillRect(0, 0, cv.width, cv.height); let n = 0;
    for (const j of jobs) for (const y of yaws) { const pic = e.portrait(j.id, { path: j.p, size, yaw: y, el, fur: o.fur ?? 24, zoom: o.zoom, cy: o.cy, cx: o.cx, R: o.R, far: o.far, hide: o.hides ? o.hides[n % o.hides.length] : o.hide, theme: o.theme, pose: o.pose && A[o.pose] ? (q, b, v, fx) => A[o.pose](q, b, v, fx, o, n) : undefined }); k.drawImage(pic, (n % col) * size, Math.floor(n / col) * size); if (!o.bare) { k.fillStyle = '#fff'; k.font = '12px sans-serif'; k.fillText(j.id + (j.p ? ' ' + j.p : ''), (n % col) * size + 4, Math.floor(n / col) * size + 14); } n++; }
    return cv.toDataURL('image/png');
  }, [jobs, +size, yaws.split(',').map(Number), +el, o]);
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await b.close(); console.log('ok', out);
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
