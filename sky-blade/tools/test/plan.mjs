// node tools/test/plan.mjs <out.json> : walks the whole world from the start and records every reachable square metre
import { open } from './shot.mjs'; import fs from 'fs';
const { s, b, p, url } = await open({ dpr: 1 }); await p.goto(url + 'dev.html?q=low'); await p.waitForFunction('window.ready', null, { timeout: 50000 });
const r = await p.evaluate(() => {
  const C = st.col, N = 1600, Y = new Float32Array(N * N).fill(-999), q = new Int32Array(N * N * 2); let h = 0, t = 0; const P = {}; const id = (i, j) => j * N + i;
  const seed = (x, z, y = 900) => { const i = Math.floor(x + 800), j = Math.floor(z + 800), g = C.ground(i - 799.5, j - 799.5, y, .5, .2); if (Y[id(i, j)] < -900) { Y[id(i, j)] = g; q[t++] = id(i, j); } };
  const go = () => { while (h < t) { const k = q[h++], i = k % N, j = (k - i) / N, y = Y[k]; for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + a, nj = j + c; if (ni < 4 || nj < 4 || ni > N - 5 || nj > N - 5) continue; const n = id(ni, nj); if (Y[n] > -900) continue; const x = ni - 799.5, z = nj - 799.5; let g = C.ground(x, z, y, .62, .2); if (!C.gtype && g > y + 1.25 || g > y + 1.3 || g < y - 6) { continue; } P.x = x; P.y = g; P.z = z; if (C.push(P, .3, 1.7, .6) && Math.hypot(P.x - x, P.z - z) > .42) continue; if (C.water(x, z) > g + 1.6) continue; Y[n] = g; q[t++] = n; } } };
  seed(-40, 719); go(); const n0 = t; const S = {}; for (const k in st.spots) { const s = st.spots[k]; const v = Y[id(Math.floor(s.x + 800), Math.floor(s.z + 800))]; S[k] = { x: s.x, z: s.z, y: s.y, yaw: s.yaw, r: v > -900 ? +v.toFixed(1) : null }; }
  seed(0, 116, 160); go(); seed(-32, 243, 70); go(); for (const k in S) { const s = S[k]; if (s.r === null) { const v = Y[id(Math.floor(s.x + 800), Math.floor(s.z + 800))]; s.r2 = v > -900 ? +v.toFixed(1) : null; } }
  let o = ''; const u = new Uint8Array(Y.buffer); for (let i = 0; i < u.length; i += 32768) o += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return { n0, t, S, b: btoa(o) };
});
fs.writeFileSync(process.argv[2] + '.f32', Buffer.from(r.b, 'base64')); delete r.b; fs.writeFileSync(process.argv[2] + '.json', JSON.stringify(r)); console.log(r.n0, r.t); for (const k in r.S) { const s = r.S[k]; if (s.r === null) console.log('not reached', k, JSON.stringify(s)); } await b.close(); s.close();
