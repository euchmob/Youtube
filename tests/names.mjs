// Class names are shared by all style sheets. This finds a name that has a look of its own (".abc") in one sheet and is used for something else in another: node tests/names.mjs
import { readFileSync, readdirSync } from 'node:fs';
const dir = new URL('../docs/css/', import.meta.url).pathname, seen = {}, keys = {}, used = {};
for (const f of readdirSync(dir).filter((n) => n.endsWith('.css'))) {
  const s = readFileSync(dir + f, 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/url\("[^"]*"\)/g, 'url()'); let line = 1, sel = ''; const open = [];
  for (const ch of s) {
    if (ch === '\n') line++;
    if (ch === '{') {
      const t = sel.trim().replace(/\s+/g, ' '); if (/^@keyframes/.test(t)) (keys[t.split(' ')[1]] ||= new Set()).add(f + ':' + line); else if (!t.startsWith('@') && !open.some((m) => m.startsWith('@')))
        for (const q of t.replace(/\([^()]*\)/g, '').split(',')) { const m = /^\.([\w-]+)$/.exec(q.trim()), last = q.trim().split(/[ >+~]+/).pop(); if (m) (seen[m[1]] ||= new Set()).add(f + ':' + line); for (const [, n] of last.matchAll(/\.([\w-]+)/g)) (used[n] ||= new Map()).set(f, [...(used[n].get(f) || []), line + ' ' + q.trim()]); }
      open.push(t); sel = '';
    } else if (ch === '}') { open.pop(); sel = ''; } else if (ch === ';') sel = ''; else sel += ch;
  }
}
// looked at, and meant to be so: a shared part with its size or place set by the screen that uses it, or a difference that changes nothing
const FINE = new Set('num ic pic let ln btn rb chip col grow dot stats hit no next bossbar ops sp go hand hc tip role tags hint bkv mobcard newb wk cards crow ccard cface rays emo tile rpanel rlist none bar mp xx slot pr pbar sh tmap'.split(' '));
let bad = 0; for (const [what, o] of [['class', seen], ['animation', keys]]) for (const [n, at] of Object.entries(o)) if (at.size > 1 && !FINE.has(n)) { bad++; console.log(what, n, [...at].join('  ')); }
for (const [n, at] of Object.entries(seen)) { const home = [...at][0].split(':')[0]; for (const [f, l] of used[n] || []) if (f !== home && !FINE.has(n)) { bad++; console.log('class', n, 'has a look of its own in', [...at][0], 'and is used in', f, l.slice(0, 3).join(' | ').slice(0, 200)); } }
console.log(bad ? bad + ' names are used more than once' : 'no name is used for two things'); process.exit(bad ? 1 : 0);
