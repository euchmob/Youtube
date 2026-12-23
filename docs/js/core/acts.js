// Everything a player can do in a battle, as small records. The same record played on the same game at the same
// moment always gives the same result, so a duel only has to send these.
import { SPELLS } from '../data/meta.js';
const hero = (g, uid) => g.heroes.find((h) => h.uid === uid), mob = (g, uid) => g.mobs.find((m) => m.uid === uid);
export function apply(g, a) {
  switch (a[0]) {
    case 'p': return g.place(a[1], a[2], a[3]); // hero, column, row
    case 'u': { const h = hero(g, a[1]); return h ? g.upgrade(h, a[2]) : false; }
    case 's': { const h = hero(g, a[1]); return h ? g.sell(h) : false; }
    case 'v': { const h = hero(g, a[1]); return h ? g.move(h, a[2], a[3]) : false; }
    case 'k': { const h = hero(g, a[1]); return h ? g.poke(h) : false; }
    case 'm': { const h = hero(g, a[1]); if (h) h.mode = a[2]; return !!h; } // whom to aim at
    case 't': { const m = mob(g, a[1]); return m ? g.tapMob(m) : false; }
    case 'c': return SPELLS[a[1]] ? g.cast(a[1], a[2], a[3]) : false;
    case 'd': g.takeCard(a[1]); return true;
    case 'w': return g.startWave(true);
    case 'x': return g.extra ? g.extra(a) : false; // things only a duel knows
  }
  return false;
}
