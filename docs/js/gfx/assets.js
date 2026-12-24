// Fetches baked models when somebody needs them. Small ones travel in packs, so asking for one brings its neighbours along.
import { parseModel } from './model.js';

const BASE = new URL('../../assets/', import.meta.url).href, wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, kind) { // a phone in a lift: try a few times before giving up
  for (let i = 0; ; i++) { try { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return await r[kind](); } catch (e) { if (i >= 3) throw e; await wait(300 * 3 ** i); } }
}
// some places hand out text only (see server/claude.mjs): there every file is a small JSON with the same bytes in base 64
const TEXT = 'text' in document.documentElement.dataset, bytes = ({ base64: s }) => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s).buffer; const t = atob(s), o = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) o[i] = t.charCodeAt(i); return o.buffer; };
export class Assets {
  constructor(engine) { this.e = engine; this.files = new Map(); this.busy = new Map(); this.index = null; }
  async _index() { return (this.index ||= await (this._ix ||= get(BASE + 'index.json', 'json').catch((e) => { this._ix = null; throw e; }))); }
  _file(f) { let p = this.files.get(f); if (!p) { p = TEXT ? get(BASE + f + '.json', 'json').then(bytes) : get(BASE + f, 'arrayBuffer'); p.catch(() => this.files.delete(f)); this.files.set(f, p); } return p; }
  one(id) {
    if (this.e.models.has(id)) return Promise.resolve(this.e.models.get(id)); let p = this.busy.get(id); if (p) return p;
    p = (async () => { const at = (await this._index())[id]; if (!at) throw new Error('no model called ' + id); const b = await this._file(at[0]), m = await parseModel(b.slice(at[1], at[1] + at[2])); this.e.models.set(id, m); if (at[0].endsWith('.bin')) this.files.delete(at[0]); return m; })(); this.busy.set(id, p); p.finally(() => this.busy.delete(id)).catch(() => {}); return p;
  }
  // step(done, all) moves a loading bar
  async need(ids, step) { const L = [...new Set(ids)].filter((i) => !this.e.models.has(i)); let n = 0; await Promise.all(L.map((i) => this.one(i).then(() => step?.(++n, L.length)))); }
  async names(packs) { const ix = await this._index(); return Object.keys(ix).filter((k) => packs.includes(ix[k][0])); }
  // every model of these packs, one after another, without holding up the game
  async all(packs, rest = 0) { const ix = await this._index(); for (const id in ix) if (packs.includes(ix[id][0]) && !this.e.models.has(id)) { try { await this.one(id); } catch (e) { void e; } if (rest) await wait(rest); } }
  // pictures for the ground and the water. null where they cannot be read: the island is then drawn plainer
  async picture(id) { try { const at = (await this._index())[id], b = await this._file(at[0]); return await createImageBitmap(new Blob([b.slice(at[1], at[1] + at[2])], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { return null; } }
  warm(files) { return files.reduce((p, f) => p.then(() => this._file(f)).catch(() => {}), Promise.resolve()); }
}
