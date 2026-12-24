// The launch pictures of every iPhone: node brand.mjs. The app icons, the loading cookie and the picture that links show are made of dots: see px/pics.cjs brand
// Needs `node tests/server.mjs 8123` (another one: $PORT) and playwright.
import { createRequire } from 'node:module'; import { writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs'; import { execSync } from 'node:child_process';
const req = createRequire((process.env.NODE_PATH || execSync('npm root -g').toString().trim()) + '/'), { chromium } = req('playwright'), here = new URL('.', import.meta.url).pathname, docs = here + '../docs/'; mkdirSync(docs + 'icons', { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), at = `http://localhost:${process.env.PORT || 8123}/`, kb = (n) => Math.round(n / 1024) + ' KB';
// iOS shows a picture until the page is there. It is a photo of the loading screen itself, so nothing jumps: [width, height, density] of every iPhone, held upright
{
  const SIZES = [[320, 568, 2], [375, 667, 2], [414, 736, 3], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [414, 896, 2], [414, 896, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3], [466, 678, 3], [626, 890, 3]], jobs = SIZES.flatMap(([w, h, d]) => [[w, h, d], [h, w, d]]);
  for (const f of readdirSync(docs + 'icons')) if (f.startsWith('start-')) rmSync(docs + 'icons/' + f); let sum = 0, n = 0;
  await Promise.all([0, 1, 2].map(async () => { for (let j; (j = jobs.shift()); ) { const [w, h, d] = j, p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: d }); await p.route('**/main.js', (r) => r.abort()); if (!(await p.goto(at + 'docs/index.html')).ok()) throw new Error('no game at ' + at); await p.addStyleTag({ content: '#boot .lbar,#boot .msg{visibility:hidden}*{animation:none!important}' }); await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {})))); await p.waitForTimeout(350); const s = await p.screenshot({ path: `${docs}icons/start-${w}x${h}@${d}.jpg`, type: 'jpeg', quality: 86 }); sum += s.length; n++; await p.close(); } }));
  console.log(n, 'launch pictures,', kb(sum));
}
await b.close();
