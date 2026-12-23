// Two whole duels against a running server (npx wrangler dev --port 8787), played by robots through the real client code, faster than life.
// Checks that both sides see the same thing, also after lost connections and after one side forgot everything.
// node play.mjs [speed] [base]
import { Match } from '../../docs/js/core/match.js';
import { Line } from '../../docs/js/core/net.js';
import { Brain } from '../../docs/js/sim/brain.js';
const [speed = 8, base = 'http://localhost:8787'] = process.argv.slice(2), wait = (ms) => new Promise((r) => setTimeout(r, ms)), post = async (w, b) => (await fetch(`${base}/api/${w}`, { method: 'POST', body: JSON.stringify(b) })).json();
const sum = (g) => [g.tick, g.wave, Math.round(g.gold), g.lives, g.income, g.mobs.length, g.heroes.map((h) => h.id + h.path + h.c + ',' + h.r).join(' '), g.cards.join(), Math.round(g.mobs.reduce((a, m) => a + m.hp + m.d, 0) * 1000)].join('|');
class Fast extends Line { now() { const t = super.now(); return this.t0 ? this.t0 + (t - this.t0) * +speed : t; } }
class Player {
  constructor(who, room, deck, skill, join) { Object.assign(this, { who, room, deck, skill, join, log: new Map(), foeLog: new Map(), end: null, starts: 0 }); this.line = new Fast(base, room, () => this.hello(), (m) => this.hear(m)); this.line.clocked = true; }
  hello() { const M = this.M; return { t: 'hi', id: this.who.id, key: this.who.key, v: 7, deck: this.deck, mag: ['meteor', 'freeze'], join: this.join, ...(M ? M.mark : {}) }; }
  hear(m) {
    if (this.M && this.M.hear(m)) { if (m.t === 'go') this.line.t0 = m.at; return; } if (m.t === 'room' && m.phase !== 'load' && m.phase !== 'play' && m.sides.length === 2 && !this.said && m.sides.every((s) => s.on)) { this.said = 1; this.line.send({ t: 'ok', ok: 1, deck: this.deck, mag: ['meteor', 'freeze'] }); }
    if (m.t === 'start' && this.M?.round !== m.round) { this.starts++; const M = (this.M = new Match({ ...m, line: this.line })); this.line.t0 = 0; M.on = (q) => { if (q.t === 'end') this.end = M.done; }; this.B = new Brain(M.g, this.skill, m.seed + m.you); setTimeout(() => M.ready(), 100 + Math.random() * 200); } if (m.t === 'no') console.log('no', m.why);
  }
  step(n) { const M = this.M; if (!M) return; const g = M.g; M.tick(n, (q) => void q); if (g.phase !== 'over' && !M.redo.length && M.live && !(M.wait > 0)) { if (!M._late()) this.B.tick((a) => M.act(a)); } }
}
// remembers what an island looked like every 5 seconds of its own time
const watch = (g, map) => { const step = g.step; g.step = function () { if (this.tick % 300 === 0 && !map.has(this.tick)) map.set(this.tick, sum(this)); return step.call(this); }; };
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'BAD ', n, x); };
const [a, b] = await Promise.all([post('me', { make: 1, name: [1, 1, 11] }), post('me', { make: 1, name: [2, 2, 22], face: 'boom' })]); const room = 'f-' + Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[(Math.random() * 32) | 0]).join('');
let A = new Player(a, room, ['foxy', 'boom', 'pengwiz', 'zap', 'draky', 'panda'], 0.9), B; await wait(400); B = new Player(b, room, ['foxy', 'boom', 'robo', 'zap', 'bzzz', 'viking'], 0.6, 1);
const t0 = Date.now(); let cut = 0, reborn = 0, seen = null; const maps = { a: new Map(), b: new Map(), ca: new Map(), cb: new Map() };
while (!(A.end && B.end) && Date.now() - t0 < 110e3) {
  await wait(16); if (A.M && !A.seen) { A.seen = 1; watch(A.M.g, maps.a); watch(A.M.foe, maps.cb); } if (B.M && !B.seen) { B.seen = 1; watch(B.M.g, maps.b); watch(B.M.foe, maps.ca); } for (const p of [A, B]) p.step(Math.max(1, Math.round(+speed)));
  const k = A.M?.g.tick || 0; if (k > 3000 && !cut) { cut = 1; A.line.renew(); console.log('A lost the line at', k); } if (k > 5200 && cut === 1) { cut = 2; B.line.renew(); console.log('B lost the line at', B.M.g.tick); }
  if (k > 7000 && !reborn) { reborn = 1; console.log('A closes the page at', k); A.line.close(); const old = A; seen = sum(old.M.g); A = new Player(a, room, old.deck, old.skill); A.old = old; await wait(500); }
}
const cmp = (n, x, y) => { let same = 0, off = 0, first = 0; for (const [k, v] of y) if (x.has(k)) { if (x.get(k) === v) same++; else { off++; first ||= k; } } ok(n, same > 5 && !off, `${same} looks the same, ${off} differ${first ? ` (first at ${first}: ${x.get(first)}  <>  ${y.get(first)})` : ''}`); };
ok('both got an end', A.end && B.end); if (A.end) { ok('one winner', A.end.won !== B.end.won || A.end.draw, `A won ${A.end.won}, ${A.end.why}, trophies ${A.end.tr} / ${B.end.tr}, waves ${A.end.wave} / ${B.end.wave}`); cmp("B sees A's island as it is", maps.a, maps.ca); cmp("A sees B's island as it is", maps.b, maps.cb); ok('presents answered', B.M.answered === (B.M.gifts || []).length && A.M.answered === (A.M.gifts || []).length, `${A.M.answered} / ${B.M.answered}`); }
console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', seen ? '' : 'never reopened'); A.line.close(); B.line.close(); process.exit(bad ? 1 : 0);
