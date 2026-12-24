// Keeps the game fluent. It listens to how long the frames take and, when too many come late, lets the island be painted a little coarser: small steps nobody sees,
// instead of a stumble everybody feels. Letters, buttons and bars always stay sharp.
export const STEPS = [[2, 1], [2, 0.88], [2, 0.76], [1, 1], [1, 0.86], [0, 1], [0, 0.85]]; // quality, how fine
const N = 45, LATE = 24, MANY = 0.12, KEY = 'the-last-cookie-pace'; // a frame that takes longer than LATE ms has missed its beat

export class Pace {
  // set(quality, fine) is called when something has to change
  constructor(set, store = null) { this.set = set; this.store = store; this.at = 0; this.top = 0; this.end = STEPS.length - 1; this.auto = true; this.want = 2; this.good = 0; this.clear(); this.bad = 0; this.trial = null; this.rest = 0; this.sleep = 60; }
  // q: -1 the game decides, else the player wants this quality: then only the fineness may give way, and only a little
  begin(q, guess = 2) {
    this.auto = q < 0; const first = STEPS.findIndex((s) => s[0] === (this.auto ? guess : q)); this.top = first; this.end = this.auto ? STEPS.length - 1 : STEPS.reduce((a, s, i) => (s[0] === q ? i : a), first); let at = first;
    if (this.auto) try { const m = JSON.parse(this.store?.getItem(KEY) || 'null'); if (m && m.at >= first && m.at <= this.end) at = m.at; } catch { /* nothing remembered */ }
    this.good = 0; this.trial = null; this.rest = 0; this._go(at);
  }
  clear() { this.n = this.late = this.sum = 0; }
  _go(i) { this.at = i; this.clear(); this.bad = 0; this.skip = 6; this.set(...STEPS[i]); if (this.auto) try { this.store?.setItem(KEY, JSON.stringify({ at: i })); } catch { /* private mode */ } }
  // ms since the last frame, js of them spent by the game itself: painting coarser would not help there
  frame(ms, js = 0) {
    if (ms > 200) { this.clear(); return; } if (this.rest > 0) { this.rest -= ms / 1000; return; } if (this.skip > 0) { this.skip--; return; }
    this.n++; this.sum += ms; if (ms > LATE && js < 13) this.late++; if (this.n < N) return; const m = this.sum / N, s = this.late / N, t = this.trial; this.clear();
    if (t) { // did the last step help?
      if (s <= MANY || m < t.m * 0.9 || s < t.s * 0.6) { this.trial = s > MANY && this.at < this.end ? { from: this.at, m, s } : null; if (this.trial) this._go(this.at + 1); this.good = 0; return; }
      if (this.at < this.end && this.at - t.from < 3) { this._go(this.at + 1); return; }
      this.trial = null; this._go(t.from); this.rest = this.sleep; this.sleep = Math.min(1200, this.sleep * 3); return; // not the painting: a phone that saves power shows 30 frames whatever we do. Back to the fine picture
    }
    if (s <= MANY) { this.bad = 0; return; } if (++this.bad < 2 || this.at >= this.end) return; this.trial = { from: this.at, m, s }; this._go(this.at + 1);
  }
  // a new battle begins. After some that ran well one step finer is tried again
  round() { if (this.trial || this.at <= this.top) { this.good = 0; return; } if (++this.good < this.want) return; this.good = 0; this.want = Math.min(12, this.want * 2); this._go(this.at - 1); }
}
