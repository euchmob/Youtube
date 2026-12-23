// Unpacks deflated files. Uses the browser when it can, otherwise does it by hand (older iPhones).
export async function inflateRaw(u8) {
  if (typeof DecompressionStream !== 'undefined') try { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); } catch { /* fall through */ }
  return inflateSlow(u8);
}
const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13], CL = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
function tree(len) { const cnt = new Uint16Array(16), off = new Uint16Array(16), sym = new Uint16Array(len.length); for (const l of len) cnt[l]++; cnt[0] = 0; for (let i = 1; i < 16; i++) off[i] = off[i - 1] + cnt[i - 1]; for (let i = 0; i < len.length; i++) if (len[i]) sym[off[len[i]]++] = i; return { cnt, sym }; }
export function inflateSlow(src) {
  let out = new Uint8Array(src.length * 4), n = 0, pos = 0, bit = 0, cnt = 0; const room = (k) => { if (n + k > out.length) { const o = new Uint8Array(Math.max(out.length * 2, n + k)); o.set(out); out = o; } };
  const bits = (k) => { while (cnt < k) { bit |= src[pos++] << cnt; cnt += 8; } const v = bit & ((1 << k) - 1); bit >>>= k; cnt -= k; return v; };
  const code = (t) => { let c = 0, f = 0, i = 0; for (let l = 1; l < 16; l++) { c |= bits(1); const k = t.cnt[l]; if (c - k < f) return t.sym[i + (c - f)]; i += k; f = (f + k) << 1; c <<= 1; } throw Error('bad data'); };
  let last = 0; while (!last) {
    last = bits(1); const type = bits(2);
    if (type === 0) { bit = cnt = 0; const l = src[pos] | (src[pos + 1] << 8); pos += 4; room(l); out.set(src.subarray(pos, pos + l), n); n += l; pos += l; continue; }
    let L, D; if (type === 1) { const a = new Uint8Array(288); a.fill(8, 0, 144); a.fill(9, 144, 256); a.fill(7, 256, 280); a.fill(8, 280, 288); L = tree(a); D = tree(new Uint8Array(30).fill(5)); }
    else { const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, c = new Uint8Array(19); for (let i = 0; i < hc; i++) c[CL[i]] = bits(3); const t = tree(c), a = new Uint8Array(hl + hd); let i = 0; while (i < hl + hd) { const s = code(t); if (s < 16) a[i++] = s; else { const p = s === 16 ? a[i - 1] : 0; let r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); while (r--) a[i++] = p; } } L = tree(a.subarray(0, hl)); D = tree(a.subarray(hl)); }
    for (;;) { let s = code(L); if (s < 256) { room(1); out[n++] = s; } else if (s === 256) break; else { s -= 257; const len = LB[s] + bits(LE[s]), d = code(D), dist = DB[d] + bits(DE[d]); room(len); for (let i = 0; i < len; i++, n++) out[n] = out[n - dist]; } }
  }
  return out.slice(0, n);
}
