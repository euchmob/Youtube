// Save data. The running journey and the earlier ones live in localStorage; when the page has a store on the account, each journey is copied there too.
import { CLASSES } from './data.js';
const KEY = 'skyblade.save.v1', OLD = 'skyblade.old.v1', OPT = 'skyblade.opt.v1', mem = {};
const rid = () => Math.random().toString(36).slice(2, 10);
const put = (k, v) => { mem[k] = JSON.stringify(v); try { localStorage.setItem(k, mem[k]); } catch { } };
const read = (k, v = null) => { let s = mem[k]; try { s = localStorage.getItem(k) ?? s; } catch { } try { return JSON.parse(s || 'null') ?? v; } catch { return v; } };
const good = j => !!(j && j.v === 1 && j.flags && j.attr && j.eq);
export function fresh(cls = 'oath', sex = 'm') { const c = CLASSES[cls]; const sp = [...c.spells]; return { v: 1, id: rid(), cls, sex, attr: { ...c.a }, sparks: 0, weapons: { [c.w]: 0, ...(c.w !== 'oath' ? { oath: 0 } : {}) }, eq: { w: [c.w, c.w !== 'oath' ? 'oath' : null, null], wi: 0, shield: c.shield || 's_wood', spells: sp, si: 0, armor: c.armor, tal: [null, null] }, shields: [...new Set([c.shield, 's_wood'].filter(Boolean))], spells: [...sp], armors: [c.armor], tals: [], items: { bomb: 3 }, flask: { r: 3, b: 1, mr: 3, mb: 1, lvl: 0 }, buds: [], last: null, pos: null, flags: {}, dead: {}, chests: {}, drop: null, map: { r1: 1 }, time: 0, deaths: 0, kills: 0, ngp: 0, q: {}, lore: {} }; }
export class Save {
  constructor() { this.d = null; this.far = []; this.base = 0; this.opt = { q: 'high', sens: 1, inv: false, mus: .7, sfx: .9, vib: true, fps: false, btn: 1, auto: true, dif: 'norm' }; this.first = !read(OPT); Object.assign(this.opt, read(OPT, {})); }
  opts() { put(OPT, this.opt); }
  peek() { const j = read(KEY); if (!good(j)) return null; j.id ||= 'first'; return j; }
  /** every journey, the one played last comes first */
  all() { const m = new Map(), cur = this.peek(); for (const j of [cur, ...read(OLD, []), ...this.far]) if (good(j) && (j.flags.woke || j === cur)) { const o = m.get(j.id); if (!o || (j.at || 0) > (o.at || 0)) m.set(j.id, j); } return [...m.values()].sort((a, b) => (b.at || 0) - (a.at || 0)); }
  /** the running journey steps aside for the one called id */
  aside(id) { put(OLD, [this.peek(), ...read(OLD, [])].filter(j => good(j) && j.id !== id && j.flags.woke).slice(0, 5)); }
  load(id) { const L = this.all(), j = id ? L.find(q => q.id === id) : L[0]; if (!j) return null; this.aside(j.id); this.d = JSON.parse(JSON.stringify(j)); this.base = j.at || 0; put(KEY, this.d); return this.d; }
  start(d) { this.aside(d.id); this.d = d; this.base = Date.now(); this.write(); }
  write() { if (!this.d) return; this.d.at = Date.now(); put(KEY, this.d); this.cloud(); }
  // ---- the copy on the account: one document for each journey, so nothing overwrites anything else
  async link() {
    try {
      const c = window.claude; if (!c?.use) return; const [db, user] = await Promise.all([c.use('db'), c.use('user')]), id = await user?.id?.(); if (!db || !id) return;
      const col = db.collection('data/users/' + id), s = await col.orderBy('at', 'desc').limit(8).get(); this.far = s.docs.map(q => { try { return JSON.parse(q.data().json); } catch { return null; } }).filter(good);
      const f = this.d && this.far.find(q => q.id === this.d.id); if (f && (f.at || 0) > this.base + 5000) this.d.id = rid(); /* the same journey went further on another device: keep both */ this.col = col; return this.far.length;
    } catch { }
  }
  cloud(now) { if (!this.col || !this.d) return; clearTimeout(this.ct); if (now) this.send(); else this.ct = setTimeout(() => this.send(), Math.max(2500, 20000 - (Date.now() - (this.sentT || 0)))); }
  async send() {
    const d = this.d; if (!d || !this.col || d.at === this.sentAt) return; if (this.busy) { this.more = true; return; } this.busy = true; this.sentT = Date.now();
    try {
      if (this.sure !== d.id) { // before the first copy of a journey: did another device go further with it?
        const q = await this.col.doc('j_' + d.id).get(); if (q.metadata?.fromCache && (this.tries = (this.tries || 0) + 1) < 4) { this.busy = this.more = false; return this.cloud(); }
        if (q.exists && (q.data().at || 0) > this.base + 5000) { d.id = rid(); if (this.d === d) put(KEY, d); } this.sure = d.id;
      }
      const at = d.at; await this.col.doc('j_' + d.id).set({ v: 1, at, json: JSON.stringify(d) }); this.sentAt = at;
    } catch (e) { if (['invalid_argument', 'revoked', 'not_granted', 'capability_disabled', 'capability_removed'].includes(e?.code)) this.col = null; }
    this.busy = false; if (this.more) { this.more = false; this.cloud(); }
  }
}
