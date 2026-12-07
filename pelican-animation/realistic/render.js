// Offline frame renderer: drives index.html in headless Chromium and saves one PNG per frame.
// Each frame is rendered with sub-frame motion blur, so this is much slower than the live preview.
//
// usage: node render.js <outdir> [--fps=30] [--start=0] [--end=360] [--subframes=5] [--w=1920] [--h=1080] [--query=...]
// Existing frames are skipped, so an interrupted render can be resumed and a long one split across processes
// (e.g. one process with --end=180 and another with --start=180).
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith('--')) || 'frames';
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => {
  const [k, ...v] = a.slice(2).split('=');
  return [k, v.join('=')];
}));
const fps = +(opt.fps || 30);
const start = +(opt.start || 0);
const end = +(opt.end || fps * 12);
const subframes = +(opt.subframes || 5);
const W = +(opt.w || 1920), H = +(opt.h || 1080);

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  const url = pathToFileURL(path.join(__dirname, 'index.html')).href + `?capture&w=${W}&h=${H}` + (opt.query ? '&' + opt.query : '');
  await page.goto(url);
  await page.waitForFunction(() => window.sceneReady === true, null, { timeout: 300000 });
  const view = await page.$('#view');
  const t0 = Date.now();
  for (let i = start; i < end; i++) {
    const file = path.join(out, `f${String(i).padStart(4, '0')}.png`);
    if (fs.existsSync(file)) continue;
    await page.evaluate(([t, sf]) => window.renderAt(t, sf), [i / fps, subframes]);
    await view.screenshot({ path: file + '.tmp.png' });
    fs.renameSync(file + '.tmp.png', file);
    if (i % 10 === 0) console.log('frame', i, 'elapsed', ((Date.now() - t0) / 1000).toFixed(0), 's');
  }
  await browser.close();
})();
