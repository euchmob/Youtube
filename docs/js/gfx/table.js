// One table of numbers for everything that moves. Crowds write their copies down while a frame is made, and the whole table goes to the graphics card in one parcel, before anything is drawn.
// Many small parcels sent between two strokes are what makes a phone stumble: it has to lay down the picture it is working on, take the parcel and pick the picture up again.
import * as T from '../vendor/three.js';

const WIDE = 1024; // cells in a row, four numbers each
export const CELL = 'ivec2 cell(int i){return ivec2(i&1023,i>>10);}\n';
const sheet = (d, rows) => { const t = new T.DataTexture(d, WIDE, rows, T.RGBAFormat, T.FloatType); t.needsUpdate = true; return t; };
// a table of its own, for things that never move
export const table = (d) => { const rows = Math.max(1, Math.ceil(d.length / (WIDE * 4))), all = new Float32Array(WIDE * 4 * rows); all.set(d); return sheet(all, rows); };

export class Table {
  constructor() { this.u = { value: null }; this.n = this.turn = 0; this.wet = false; this.size(8); }
  size(rows) { const old = this.data; this.data = new Float32Array(WIDE * 4 * rows); if (old) this.data.set(old); this.drop(); this.tx = [0, 1, 2].map(() => sheet(this.data, rows)); this.u.value = this.tx[0]; } // three of them, taken in turn: the card may still be reading the last two
  begin() { this.n = 0; }
  // returns the cell where the numbers begin
  put(d, len) { const at = this.n; let rows = this.data.length / (WIDE * 4); while (at + len > rows * WIDE * 4) rows *= 2; if (rows * WIDE * 4 > this.data.length) this.size(rows); this.data.set(len === d.length ? d : d.subarray(0, len), at); this.n = at + len; this.wet = true; return at / 4; }
  send(r) { if (!this.wet) return; this.wet = false; this.turn = (this.turn + 1) % 3; const t = this.tx[this.turn]; t.needsUpdate = true; this.u.value = t; r.initTexture(t); }
  drop() { this.tx?.forEach((t) => t.dispose()); }
}
