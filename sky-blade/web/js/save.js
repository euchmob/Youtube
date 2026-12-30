// Save data: one running game in localStorage, copied to the cloud when the page offers it.
import { CLASSES } from './data.js';
const KEY = 'skyblade.save.v1', OPT = 'skyblade.opt.v1';
export function fresh(cls = 'oath', sex = 'm') { const c = CLASSES[cls]; const sp = [...c.spells]; return { v: 1, cls, sex, attr: { ...c.a }, sparks: 0, weapons: { [c.w]: 0, ...(c.w !== 'oath' ? { oath: 0 } : {}) }, eq: { w: [c.w, c.w !== 'oath' ? 'oath' : null, null], wi: 0, shield: c.shield || 's_wood', spells: sp, si: 0, armor: c.armor, tal: [null, null] }, shields: [...new Set([c.shield, 's_wood'].filter(Boolean))], spells: [...sp], armors: [c.armor], tals: [], items: { bomb: 3 }, flask: { r: 3, b: 1, mr: 3, mb: 1, lvl: 0 }, buds: [], last: null, pos: null, flags: {}, dead: {}, chests: {}, drop: null, map: { r1: 1 }, time: 0, deaths: 0, kills: 0, ngp: 0, q: {}, lore: {} }; }
export class Save {
  constructor() { this.d = null; this.opt = { q: 'high', sens: 1, inv: false, mus: .7, sfx: .9, vib: true, fps: false, btn: 1, auto: true, dif: 'norm' }; try { Object.assign(this.opt, JSON.parse(localStorage.getItem(OPT) || '{}')); } catch { } }
  peek() { try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); return j && j.v === 1 ? j : null; } catch { return null; } }
  load() { this.d = this.peek(); return this.d; }
  write() { if (!this.d) return; this.d.at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch { } this.cloud(); }
  wipe() { try { localStorage.removeItem(KEY); } catch { } }
  opts() { try { localStorage.setItem(OPT, JSON.stringify(this.opt)); } catch { } }
  // ---- optional copy on the account, so the game follows the player to another device
  async link() { try { const c = window.claude; if (!c?.db || !c.user) return null; const u = await c.user.get?.() ?? c.user; const id = u?.id; if (!id) return null; this.path = `data/users/${id}/save.json`; const r = await c.db.get?.(this.path); return r?.value ?? r ?? null; } catch { return null; } }
  cloud() { if (!this.path) return; clearTimeout(this.ct); this.ct = setTimeout(() => { try { const p = window.claude.db.set?.(this.path, this.d); p?.catch?.(() => { }); } catch { } }, 2500); }
}
