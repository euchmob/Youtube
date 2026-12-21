// Progress lives in the browser. If storage is blocked the game still runs, it just forgets.
import { HERO_IDS } from '../data/heroes.js';
import { SPELL_IDS, SPELLS } from '../data/meta.js';
const KEY = 'the-last-cookie';
const fresh = () => ({
  v: 1, stars: Array(24).fill(0), chips: 0, perks: {}, deck: ['foxy', 'boom', 'pengwiz', 'falafel'], endless: 0, crazy: 0, daily: { day: 0, best: 0, streak: 0 }, tut: 0, ate: 0, ach: {}, mobs: {}, newH: {}, last: 0, runs: 0,
  stats: { wins: 0, losses: 0, kills: 0, bosses: 0, bossKinds: [], perfect: 0, combo: 0, ults: 0, syn: [], chickens: 0, ducks: 0, pigs: 0, endless: 0, used: [], time: 0 },
  set: { lang: -1, sfx: 1, music: 0.8, solo: 1, numbers: 1, shake: 1, q: -1, voice: 1 },
});
const fill = (a, b) => { for (const k in b) if (a[k] === undefined || a[k] === null || typeof a[k] !== typeof b[k] || Array.isArray(a[k]) !== Array.isArray(b[k])) a[k] = b[k]; else if (typeof b[k] === 'object' && !Array.isArray(b[k])) fill(a[k], b[k]); return a; };

export class Save {
  constructor() { this.ok = true; let d = null; try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { this.ok = false; } this.d = fill(d && typeof d === 'object' ? d : {}, fresh()); while (this.d.stars.length < 24) this.d.stars.push(0); this.d.deck = this.d.deck.filter((k) => HERO_IDS.includes(k)); if (!this.d.deck.length) this.d.deck = fresh().deck; }
  write() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch { this.ok = false; } }
  reset() { const s = this.d.set; this.d = fresh(); this.d.set = s; this.write(); }
  get done() { return this.d.stars.filter((x) => x > 0).length; }
  get starSum() { return this.d.stars.reduce((a, b) => a + b, 0); }
  // one new hero for every level beaten
  get heroes() { return HERO_IDS.slice(0, Math.min(HERO_IDS.length, 4 + this.done)); }
  has(k) { return HERO_IDS.indexOf(k) < 4 + this.done; }
  open(L) { return L === 0 || this.d.stars[L - 1] > 0; }
  get next() { const i = this.d.stars.findIndex((x) => !x); return i < 0 ? 23 : i; }
  spells(L) { return SPELL_IDS.filter((s) => L + 1 >= SPELLS[s].at); }
  // what achievements look at
  view() { const s = this.d.stats; return { ...s, bossKinds: s.bossKinds.length, syn: s.syn.length, used: s.used.length, stars: this.starSum }; }
}
export const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
