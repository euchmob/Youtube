// Does the picture give way at the right moments, and only then?   node tests/pace.mjs
// A made-up phone: how long a frame takes depends on how much there is to paint, and it is shown at the next beat of the screen.
import { Pace, STEPS } from '../docs/js/core/pace.js';
let bad = 0; const cost = ([q, s]) => [0.34, 0.6, 1][q] * (0.25 + 0.75 * s * s), box = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
function phone(work, o = {}) { let now = STEPS[0]; const beat = 1000 / (o.hz || 60), log = [], store = o.store || box(), p = new Pace((q, s) => { now = [q, s]; log.push(now); }, store); p.begin(o.q ?? -1, o.guess ?? 2); const run = (secs, w = work, js = 1) => { let t = 0, n = 0, late = 0; while (t < secs * 1000) { const need = Math.max(js, w(t / 1000) * cost(now)), ms = Math.max(o.cap || 0, Math.ceil(need / beat - 1e-6) * beat); p.frame(ms, js); t += ms; n++; if (ms > 24) late++; } return late / n; }; return { p, run, log, store, get now() { return now; } }; }
const ok = (what, v, more = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'BAD ', what, more); }, at = (x) => x.now.join('/');
{ const a = phone(() => 9); a.run(120); ok('a strong phone keeps the finest picture', at(a) === '2/1' && a.log.length === 1, at(a)); }
{ const a = phone(() => 9, { hz: 120 }); a.run(60); ok('a fast screen too', at(a) === '2/1' && a.log.length === 1, at(a)); }
{ const a = phone((t) => 12 + (Math.floor(t * 60) % 40 === 0 ? 14 : 0)); a.run(120); ok('a rare stumble changes nothing', at(a) === '2/1' && a.log.length === 1, at(a)); }
{ const a = phone(() => 19); a.run(10); const l = a.run(20); ok('a little too slow: one small step and it is fluent', at(a) === '2/0.88' && l < 0.02, at(a) + ' late ' + l.toFixed(2)); }
{ const a = phone(() => 26); a.run(15); const l = a.run(20); ok('much too slow: further down, then fluent', l < 0.02 && a.now[0] >= 1, at(a) + ' late ' + l.toFixed(2)); }
{ const a = phone(() => 43); a.run(30); const l = a.run(20); ok('an old phone ends fluent', l < 0.02, at(a) + ' late ' + l.toFixed(2)); }
{ const a = phone(() => 9, { cap: 33.4 }); a.run(30); const n = a.log.length; a.run(30); ok('a phone that saves power keeps the finest picture', at(a) === '2/1' && a.log.length === n, at(a) + ', steps ' + n); a.run(3600); ok('and is hardly ever asked again', a.log.length < 32, 'steps in an hour ' + a.log.length); }
{ const a = phone(() => 9); a.run(60, () => 9, 40); ok('when the game itself is slow the picture is left alone', at(a) === '2/1', at(a)); }
{ const a = phone(() => 26, { q: 2 }); a.run(60); ok('chosen by hand: never another quality', a.log.every((x) => x[0] === 2), at(a)); const b = phone(() => 40, { q: 0 }); b.run(60); ok('also at the lowest', b.log.every((x) => x[0] === 0), at(b)); }
{ const a = phone(() => 19), w = () => 19; a.run(20); const b = phone(w, { store: a.store }); ok('the next time it begins where it was good', at(b) === at(a), at(b)); for (let i = 0; i < 2; i++) { b.run(60, () => 9); b.p.round(); } ok('after calm battles a finer one is tried', at(b) === '2/1', at(b)); b.run(20, w); ok('and given up again when it is too much', at(b) === '2/0.88', at(b)); }
{ const a = phone(() => 9); for (let i = 0; i < 400; i++) a.p.frame(i % 50 === 0 ? 1500 : 16.7, 1); ok('coming back from another app is no stumble', at(a) === '2/1', at(a)); }
console.log(bad ? 'FAILED ' + bad : 'the picture gives way only when it helps'); process.exit(bad ? 1 : 0);
