// Composes music and sound effects off the main thread, so the game never stutters.
import { SONGS, renderLayer } from './songs.js';
import { SFX_IDS, renderSfx } from './sfx.js';
self.onmessage = ({ data: { song, sfx, sr } }) => {
  if (sfx) { let set = {}, tr = [], n = 0; const send = () => { self.postMessage({ set, sr }, tr); set = {}; tr = []; n = 0; }; for (const k of sfx === true ? SFX_IDS : sfx) { const o = renderSfx(k, sr); set[k] = o; tr.push(o.buffer); if (++n >= 12) send(); } if (n) send(); return; }
  const cache = new Map(), out = [], tr = []; for (let i = 0; i < SONGS[song].layers.length; i++) { const l = renderLayer(song, i, sr, cache); out.push(l); tr.push(l[0].buffer, l[1].buffer); } self.postMessage({ song, sr, out }, tr);
};
