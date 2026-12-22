// Draws every picture the installable app needs (icons, launch pictures, link preview) with the game's own models.
// usage: NODE_PATH=$(npm root -g) node tests/icons.mjs   (needs the test server on 8123, Playwright and ImageMagick)
import { createRequire } from 'node:module'; import { writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), OUT = new URL('../docs/icons/', import.meta.url).pathname, TMP = join(tmpdir(), 'cookie-icons-' + process.pid), only = process.argv[2]; mkdirSync(OUT, { recursive: true }); mkdirSync(TMP, { recursive: true });
// width, height, density of every iPhone that can add the game to its Home Screen
export const PHONES = [[440, 956, 3], [430, 932, 3], [428, 926, 3], [420, 912, 3], [414, 896, 3], [414, 896, 2], [414, 736, 3], [402, 874, 3], [393, 852, 3], [390, 844, 3], [375, 812, 3], [375, 667, 2], [466, 678, 3], [626, 890, 3]];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log(e.stack)); await p.goto('http://localhost:8123/tests/icons.html'); await p.waitForFunction(() => window.done, null, { timeout: 60000 });
const draw = async (kind, w, h, o = {}) => { const f = join(TMP, `${kind}-${w}x${h}-${JSON.stringify(o).replace(/\W+/g, '')}.png`), d = await p.evaluate(([k, w, h, o]) => make(k, w, h, o), [kind, w, h, o]); writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); return f; };
const im = (...a) => execFileSync('convert', a), log = (n) => console.log(n.padEnd(26), Math.round(statSync(OUT + n).size / 1024) + ' KB'), want = (n) => !only || n.includes(only);
if (want('icon')) {
  const big = await draw('icon', 1024, 1024), safe = await draw('icon', 1024, 1024, { mask: 1 });
  for (const s of [512, 192, 180]) { const n = `icon-${s}.png`; im(big, '-resize', `${s}x${s}`, '-background', '#d42a86', '-alpha', 'remove', '-alpha', 'off', '-dither', 'FloydSteinberg', '-colors', '256', 'PNG8:' + OUT + n); log(n); }
  im(safe, '-resize', '512x512', '-alpha', 'remove', '-alpha', 'off', '-colors', '256', 'PNG8:' + OUT + 'icon-mask.png'); log('icon-mask.png'); im(big, '-resize', '48x48', 'PNG8:' + OUT + 'icon-48.png'); log('icon-48.png');
}
if (want('cookie')) { im(await draw('cookie', 660, 660), '-colors', '220', 'PNG8:' + OUT + 'cookie.png'); log('cookie.png'); }
if (want('start')) for (const [w, h, d] of PHONES) { const n = `start-${w}x${h}@${d}.png`; im(await draw('splash', w * d, h * d, { dpr: d }), '-alpha', 'off', '+dither', '-colors', '160', 'PNG8:' + OUT + n); log(n); }
if (want('share')) { im(await draw('share', 1200, 630), '-quality', '88', '-sampling-factor', '4:4:4', '-interlace', 'JPEG', OUT + 'share.jpg'); log('share.jpg'); }
await b.close(); rmSync(TMP, { recursive: true });
