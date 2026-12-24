// Bake every model that changed, then pack them: node all.mjs [filter] [-f]. Works on all cores, skips what is up to date.
// Heroes stay in files of their own. Monsters are packed by world, small things together, so the phone asks for few files. The pictures from Blender (t-*, see blend.mjs) stay as they are.
// The things of the worlds are only baked again when their own source changed: new tools for the figures leave them alone.
import { readdirSync, statSync, existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'; import { spawn } from 'node:child_process'; import { availableParallelism } from 'node:os';
const F = process.argv.includes('-f'), filter = process.argv.slice(2).find((a) => a !== '-f') || '', here = new URL('.', import.meta.url).pathname, out = here + '../docs/assets/', cache = here + '.cache/'; mkdirSync(out, { recursive: true });
const time = (f) => statSync(f).mtimeMs, base = Math.max(...['sculpt.mjs', 'props.mjs', 'body.mjs'].map((f) => time(here + f))), jobs = [], packs = {}, heroes = [];
const { MOBS } = await import('../docs/js/data/mobs.js'), world = (id) => { const w = MOBS[id]?.w; return w === undefined || w < 0 || w > 5 ? 'x' : w; };
const want = (src, bin, name) => { const fresh = existsSync(bin) && time(bin) > Math.max(src.startsWith('world') ? 0 : base, time(here + src.split('#')[0]), src.startsWith('world/life') ? time(here + 'blender/life.json.gz') : 0); if ((!fresh || F) && (!filter || name.includes(filter))) jobs.push([src, bin]); };
for (const d of ['heroes', 'mobs', 'units', 'world']) if (existsSync(here + d)) for (const f of readdirSync(here + d)) {
  if (!f.endsWith('.mjs') || f[0] === '_') continue; const src = `${d}/${f}`, id = f.replace('.mjs', '');
  if (d === 'heroes') { heroes.push(id); want(src, `${cache}${d}/${id}.bin`, src); continue; }
  if (d === 'mobs') { (packs['mobs' + world(id)] ||= []).push([id, `${cache}${d}/${id}.bin`]); want(src, `${cache}${d}/${id}.bin`, src); continue; }
  const mod = await import('./' + src); for (const k of Object.keys(mod.MODELS)) { const bin = `${cache}${d}/${k}.bin`; (packs[mod.PACK || id] ||= []).push([k, bin]); want(`${src}#${k}`, bin, `${src}#${k}`); }
}
const t0 = Date.now(); let bad = 0; await Promise.all(Array.from({ length: Math.min(availableParallelism(), 4) }, async () => { for (let j; (j = jobs.shift()); ) await new Promise((r) => { let s = ''; const p = spawn(process.execPath, ['one.mjs', ...j], { cwd: here }); p.stdout.on('data', (d) => (s += d)); p.stderr.on('data', (d) => (s += d)); p.on('exit', (c) => { if (c) { bad++; console.log('FAILED', j[0], '\n' + s.split('\n').filter((l) => /Error|mjs:/.test(l)).slice(0, 6).join('\n')); } else console.log(s.split('\n')[0]); r(); }); }); }));
if (!bad) { // index.json says where every model lives: id -> [file, start, length]
  const index = {}, keep = new Set(['index.json']); if (existsSync(out + 'index.json')) for (const [id, at] of Object.entries(JSON.parse(readFileSync(out + 'index.json')))) if (/^t-/.test(at[0])) { index[id] = at; keep.add(at[0]); } const put = (f, b) => { keep.add(f); if (!existsSync(out + f) || !readFileSync(out + f).equals(b)) writeFileSync(out + f, b); };
  for (const id of heroes) { const b = readFileSync(`${cache}heroes/${id}.bin`); put(id + '.bin', b); index[id] = [id + '.bin', 0, b.length]; }
  for (const p in packs) { const L = []; let o = 0; for (const [id, f] of packs[p].sort()) { if (index[id]) throw new Error('two models are called ' + id); const b = readFileSync(f); index[id] = [p + '.pak', o, b.length]; o += b.length; L.push(b); } put(p + '.pak', Buffer.concat(L)); console.log(p, L.length, 'models', Math.round(o / 1024), 'KB'); }
  put('index.json', Buffer.from(JSON.stringify(index))); for (const f of readdirSync(out)) if (/\.(bin|pak)$/.test(f) && !keep.has(f)) rmSync(out + f);
}
console.log('done in', Math.round((Date.now() - t0) / 1000), 's', bad ? bad + ' failed' : ''); process.exit(bad ? 1 : 0);
