// App icons, the loading cookie, the picture that links show, and the launch pictures of every iPhone: node brand.mjs [icons|start]
// Needs `node tests/server.mjs 8123` and playwright.
import { createRequire } from 'node:module'; import { writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs'; import { execSync } from 'node:child_process';
const req = createRequire((process.env.NODE_PATH || execSync('npm root -g').toString().trim()) + '/'), { chromium } = req('playwright'), here = new URL('.', import.meta.url).pathname, docs = here + '../docs/', what = process.argv[2] || 'all'; mkdirSync(docs + 'icons', { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), at = 'http://localhost:8123/', kb = (n) => Math.round(n / 1024) + ' KB';
if (what !== 'start') {
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 300))); await p.goto(at + 'tests/brand.html'); await p.waitForFunction('window.ready', null, { timeout: 60000 });
  const draw = async (f, n, a, type = 'image/png', q) => { const d = Buffer.from((await p.evaluate(async ([n, a, t, q]) => data(await make[n](...a), t, q), [n, a, type, q])).split(',')[1], 'base64'); writeFileSync(docs + f, d); console.log(f, kb(d.length)); };
  await draw('icons/icon-512.png', 'icon', [512]); await draw('icons/icon-192.png', 'icon', [192]); await draw('icons/icon-180.png', 'icon', [180]); await draw('icons/icon-mask.png', 'icon', [512, 0.78]); await draw('icons/icon-48.png', 'icon', [48, 1.1, 1]); await draw('img/boot.webp', 'boot', [320], 'image/webp', 0.86); await draw('icons/share.jpg', 'share', ['he'], 'image/jpeg', 0.88);
}
// iOS shows a picture until the page is there. It is a photo of the loading screen itself, so nothing jumps: [width, height, density] of every iPhone, held upright
if (what !== 'icons') {
  const SIZES = [[320, 568, 2], [375, 667, 2], [414, 736, 3], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [414, 896, 2], [414, 896, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3], [466, 678, 3], [626, 890, 3]], jobs = SIZES.flatMap(([w, h, d]) => [[w, h, d], [h, w, d]]);
  for (const f of readdirSync(docs + 'icons')) if (f.startsWith('start-')) rmSync(docs + 'icons/' + f); let sum = 0, n = 0;
  await Promise.all([0, 1, 2].map(async () => { for (let j; (j = jobs.shift()); ) { const [w, h, d] = j, p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: d }); await p.route('**/main.js', (r) => r.abort()); await p.goto(at + 'docs/index.html'); await p.addStyleTag({ content: '#boot .lbar,#boot .msg{visibility:hidden}*{animation:none!important}' }); await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {})))); await p.waitForTimeout(350); const s = await p.screenshot({ path: `${docs}icons/start-${w}x${h}@${d}.jpg`, type: 'jpeg', quality: 86 }); sum += s.length; n++; await p.close(); } }));
  console.log(n, 'launch pictures,', kb(sum));
}
await b.close();
