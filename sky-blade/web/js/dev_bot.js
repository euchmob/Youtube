// A stand-in player for balance tests: locks, closes in, swings while it has breath, rolls when a blow is about to land, drinks when hurt.
// bot(G, {skill}) returns think(dt); call it before every step. skill 0..1 = how often it reads an attack in time.
import { V, wrapA } from './core.js';
const d0 = V();
export function bot(G, o = {}) {
  const I = G.inp, P = G.pl, S = { sk: o.skill ?? .7, seen: new Map(), cd: 0, side: 1, sideT: 0, hits: 0, got: 0, flask: 0, roll: 0, t: 0, log: [] }, tap = a => { I.press(a); I.release(a); }; const h0 = P.hurt.bind(P); P.hurt = i => { const a = P.hp, r = h0(i); const l = a - P.hp; if (l > 0) { S.got += l; S.log.push([+S.t.toFixed(1), i.src?.mv?.name || i.src?.kind || i.src?.id || '?', Math.round(l)]); } return r; };
  const up = I.update.bind(I); const mv = [0, 0]; I.update = dt => { up(dt); I.move.x = mv[0]; I.move.y = mv[1]; }; S.off = () => { I.update = up; P.hurt = h0; };
  /** seconds until this foe's next blow lands, or null */
  const due = f => { const m = f.mv; if (!m || !m.tr) return null; const sp = Math.max(.2, m.tr.sp || 1); for (const h of m.hits) if (m.t < h.a) return [(h.a - m.t) / sp, m, h]; for (const k of ['slam', 'cast']) if (m.ev[k] !== undefined && m.t < m.ev[k]) return [(m.ev[k] - m.t) / sp, m, k]; return null; };
  S.think = dt => {
    S.t += dt; S.cd -= dt; S.sideT -= dt; mv[0] = mv[1] = 0; if (P.dead || !G.free) return; const near = [...G.foes].filter(f => !f.dead && !f.gone && !f.hidden && f.dist(P.pos) < 40).sort((a, b) => a.dist(P.pos) - b.dist(P.pos)); let T = G.boss && !G.boss.dead ? near.find(f => f === G.boss) || near[0] : near[0]; if (T && (!P.lock || P.lock.dead)) P.lock = T; T = P.lock || T; if (!T) return; if (S.sideT <= 0) { S.sideT = 1 + Math.random() * 2; S.side = Math.random() < .5 ? -1 : 1; }
    const D = Math.max(0, T.dist(P.pos) - T.r - P.r); let threat = false; for (const f of near) { const q = due(f); if (!q) continue; const [t, m, h] = q, reach = 2.6 * (f.scale || 1) + (f.boss ? 1.4 : .6); if (Math.max(0, f.dist(P.pos) - f.r - P.r) > reach + 1.5) continue; if (t < .5) threat = true; let e = S.seen.get(m); if (!e) S.seen.set(m, e = new Map()); if (!e.has(h)) e.set(h, Math.random() < S.sk ? .05 + Math.random() * .16 : -1); const w = e.get(h); if (w >= 0 && t <= w && P.st !== 'roll' && P.stam > 0) { e.set(h, -1); mv[0] = S.side; mv[1] = Math.random() < .5 ? .5 : 0; tap('dodge'); S.roll++; return; } }
    for (const s of G.sh?.l || []) { if (s.team === 0 || !s.pos) continue; d0.copy(P.pos).sub(s.pos); const L = Math.hypot(d0.x, d0.z), v = s.vel ? Math.hypot(s.vel.x, s.vel.z) : 0; if (v < 1 || L > v * .24 + .5) continue; if (s.vel.x * d0.x + s.vel.z * d0.z <= 0) continue; if (s.bs === undefined) s.bs = Math.random() < S.sk; if (s.bs) { s.bs = false; mv[0] = S.side; tap('dodge'); S.roll++; return; } }
    const f = G.save.d.flask; if (P.hp < P.hpMax * .5 && f.r > 0 && !threat && P.mv?.name !== 'drink' && (D > 3 || P.hp < P.hpMax * .32)) { tap('flask'); S.flask++; mv[1] = -.6; return; }
    if (P.fp < 14 && f.b > 0 && !threat && D > 3 && o.magic) { tap('flaskB'); return; }
    const R = P.W?.set === 'bow' ? 14 : (P.W?.sp || P.armW?.len || 1.1) + .9; if (o.magic && D > 5 && P.fp > 14 && S.cd <= 0) { tap('spell'); S.cd = .9; return; }
    if (D > R) { mv[1] = 1; if (D > 8) { I.press('sprint'); S.run = true; } else if (S.run) { I.release('sprint'); S.run = false; } return; } if (S.run) { I.release('sprint'); S.run = false; }
    if (P.stam > 26 && (!threat || Math.random() < 1 - S.sk) && S.cd <= 0) { tap(T.broken > 0 ? 'light' : Math.random() < .12 ? 'heavy' : P.fp > 30 && Math.random() < .06 ? 'skill' : 'light'); S.cd = .16; S.hits++; return; } mv[0] = S.side * .8; mv[1] = P.stam < 26 ? -.7 : 0;
  };
  return S;
}
