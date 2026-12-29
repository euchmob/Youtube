// Writes web/assets/sizes.json: how many bytes each file has, so the loading bar can be honest.
import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '../web'), o = {}; const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (!/sizes\.json|font|ui\//.test(p)) o[path.relative(root, p)] = fs.statSync(p).size; } }; walk(path.join(root, 'assets')); fs.writeFileSync(path.join(root, 'assets/sizes.json'), JSON.stringify(o)); console.log(Object.keys(o).length, 'files');
