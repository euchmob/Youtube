// The way to the game's own server: who we are, a copy of the progress in the cloud, the league, and sockets that come back
// by themselves. Without a server (inside claude.ai, or with no internet) everything else in the game works just the same.
export const SITE = 'https://the-last-cookie.higgsfield.app';
const LOCAL = /^(localhost|127\.0\.0\.1)$/, LINK = /^[a-z0-9]{10}\.[a-z0-9]{24}$/;
export const findBase = (loc = location, inClaude = !!window.claude) => {
  const test = new URLSearchParams(loc.search).get('server'), local = LOCAL.test(loc.hostname); if (local && test) return test.replace(/\/$/, ''); if (inClaude || !/^https?:$/.test(loc.protocol)) return '';
  if (/\.github\.io$/.test(loc.hostname)) return SITE; if (local && loc.port !== '8787') return ''; return loc.origin;
};
// what the address of the page asks for: ?k= brings an owner back to their progress, ?duel= is an invitation, #s= is the whole progress itself, brought along from the page inside Claude. They are taken out of the address at once, so nobody shares them by accident
export function errand() { const q = new URLSearchParams(location.search), k = q.get('k') || '', duel = (q.get('duel') || '').toUpperCase(), s = (/^#s=(C[01][\w-]{8,60000})$/.exec(location.hash) || [])[1] || ''; if (q.has('k') || q.has('duel') || s) { q.delete('k'); q.delete('duel'); const rest = q.toString(); try { history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '')); } catch { /* the address stays */ } } return { s, k: LINK.test(k) ? k : '', duel: /^[A-Z2-9]{5}$/.test(duel) ? duel : '' }; }

export class Net {
  // state: 'none' no server here, 'new' not asked yet, 'ok' it knows us, 'off' it did not answer
  constructor(save) { this.S = save; this.base = findBase(); this.state = this.base ? 'new' : 'none'; this.on = null; this.info = null; }
  get online() { return !!this.base && navigator.onLine !== false; }
  get known() { return !!(this.S.d.duel.id && this.S.d.duel.key); }
  get who() { const u = this.S.d.duel; return { id: u.id, key: u.key }; }
  async ask(what, data = {}, o = {}) {
    if (!this.base) throw new Error('no server here'); const c = new AbortController(), t = setTimeout(() => c.abort(), o.ms || 9000);
    try { const r = await fetch(`${this.base}/api/${what}`, { method: 'POST', body: JSON.stringify(data), signal: c.signal, credentials: this.base === location.origin ? 'same-origin' : 'omit', keepalive: !!o.leaving }); return await r.json(); } finally { clearTimeout(t); }
  }
  // Tells the server who we are. make: 1 when there is something worth remembering, so a passer-by leaves no trace
  // the server did not answer before, or by now there is something worth remembering
  wake() { const u = this.S.d.duel; return this.online && this.state !== 'ok' && (this.known || u.link || this.S.d.earned > 0) ? this.me(1) : Promise.resolve(null); }
  me(make, link) { if (!this.base) return Promise.resolve(null); if (this.pend) return this.pend.then((r) => (r || !make ? r : this.me(make))); this.pend = this._me(make, link).finally(() => { this.pend = null; }); return this.pend; }
  async _me(make, link) {
    const u = this.S.d.duel, body = { name: u.name.length ? u.name : null, face: u.face || null }; if (link) body.link = link; else if (this.known) Object.assign(body, this.who); else if (u.link) body.link = u.link; if (make) body.make = 1; let r;
    try { r = await this.ask('me', body); } catch { if (link && !this.known) u.link = link; this.set('off'); return null; } if (r?.none || !r?.p) { if (r?.none) this.set('new'); return null; } this.card(r.p); u.id = r.id; u.key = r.key; if (r.link) u.link = r.link; else if (link) u.link = link; this.set('ok'); this.S.write(); this.manifest(); await this.cloud(); return r.p;
  }
  // the server knows best how many trophies there are
  card(p) { const u = this.S.d.duel; for (const k of ['tr', 'top', 'win', 'loss', 'row']) if (typeof p[k] === 'number') u[k] = p[k]; u.bestRow = Math.max(u.bestRow || 0, u.row); if (Array.isArray(p.name) && p.name.some((q) => q)) u.name = p.name.slice(0, 3); if (p.face) u.face = p.face; }
  set(s) { if (this.state !== s) { this.state = s; this.on?.(s); } }
  // from now on a copy of the progress is kept on the server too
  async cloud() {
    const S = this.S, id = S.d.duel.id; if (this.joined === id) return; this.joined = id; S.drop('cloud'); let at = 0; const who = this.who;
    await S.join({ name: 'cloud', gap: 60000, own: ['id', 'key', 'link', 'tr', 'top', 'win', 'loss', 'row', 'name', 'face'],
      read: async () => { const r = await this.ask('load', who); if (r.no) throw new Error(r.no); at = r.at || 0; return r.s ? JSON.parse(r.s) : null; },
      write: async (s, leaving) => { const r = await this.ask('save', { ...who, s, at }, { leaving: leaving && s.length < 60000 }); if (!r.ok) throw new Error(r.no || 'save'); at = r.at || 0; } });
  }
  // the player on this phone changes
  leave() { this.S.empty(); this.joined = null; this.set('new'); }
  // An app on the iPhone's home screen starts with empty storage of its own. Its manifest therefore carries the way back
  manifest() {
    const l = document.querySelector('link[rel=manifest]'), k = this.S.d.duel.link, iphone = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); if (l && iphone && LINK.test(k || '') && this.base === location.origin) l.href = '/api/manifest?k=' + k;
  }
  get invite() { return (this.base === location.origin ? location.origin + '/' : SITE + '/') + '?duel='; }
}

// A socket to a room. It says hello again whenever it had to reconnect, and knows the server's clock.
export class Line {
  // hello() -> the first message; hear(message) also gets { t: 'up' } and { t: 'down' }
  constructor(base, room, hello, hear) { this.url = base.replace(/^http/, 'ws') + '/ws/' + room; this.room = room; this.hello = hello; this.hear = hear; this.tries = 0; this.dead = false; this.up = false; this.skew = 0; this.best = 1e9; this.heard = Date.now(); this.beat = setInterval(() => this._beat(), 2500); this._see = () => { if (!document.hidden && Date.now() - this.heard > 3500) this.renew(); }; if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this._see); this._open(); }
  // the server's time in milliseconds
  now() { return Date.now() + this.skew; }
  _open() {
    clearTimeout(this.tm); if (this.dead) return; let ws; try { ws = this.ws = new WebSocket(this.url); } catch { this._again(); return; } const slow = setTimeout(() => { if (ws === this.ws && ws.readyState !== 1) { ws.onclose = null; try { ws.close(); } catch { /* never opened */ } this._down(); } }, 7000);
    ws.onopen = () => { clearTimeout(slow); if (ws !== this.ws) return; this.tries = 0; this.up = true; this.heard = Date.now(); this.best = 1e9; ws.send(JSON.stringify(this.hello())); this.ping(); setTimeout(() => this.ping(), 250); setTimeout(() => this.ping(), 700); this.hear({ t: 'up' }); };
    ws.onmessage = (e) => { if (ws !== this.ws) return; this.heard = Date.now(); if (e.data === '.') return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 't') { const rtt = this.heard - m.c; this.best += 1.5; if (rtt >= 0 && rtt <= this.best) { this.best = rtt; this.skew = m.s - (m.c + this.heard) / 2; } return; } if (m.t === 'no') this.dead = true; this.hear(m); };
    ws.onclose = () => { clearTimeout(slow); if (ws === this.ws) this._down(); }; ws.onerror = () => {};
  }
  _down() { const was = this.up; this.up = false; this.ws = null; if (was) this.hear({ t: 'down' }); this._again(); }
  _again() { if (this.dead) return; clearTimeout(this.tm); this.tm = setTimeout(() => this._open(), Math.min(4000, 300 * 2 ** this.tries++)); }
  // the phone was asleep: a socket that looks open may be long gone
  renew() { if (this.dead) return; const ws = this.ws; this.ws = null; if (ws) { ws.onclose = null; try { ws.close(); } catch { /* gone */ } } if (this.up) { this.up = false; this.hear({ t: 'down' }); } this.tries = 0; this._open(); }
  _beat() { if (!this.up) return; if (Date.now() - this.heard > 9000 && !(typeof document !== 'undefined' && document.hidden)) { this.renew(); return; } if (this.clocked) this.ping(); else this._raw('.'); }
  ping() { this._raw(JSON.stringify({ t: 't', c: Date.now() })); }
  _raw(s) { if (this.ws?.readyState === 1) { this.ws.send(s); return true; } return false; }
  send(m) { return this._raw(JSON.stringify(m)); }
  close(bye) { if (bye) this.send({ t: 'bye' }); this.dead = true; clearInterval(this.beat); clearTimeout(this.tm); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this._see); const ws = this.ws; this.ws = null; if (ws) { ws.onclose = null; setTimeout(() => { try { ws.close(); } catch { /* gone */ } }, 60); } }
}
