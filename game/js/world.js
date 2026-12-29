// The map itself: heights, lakes, river, paths, biomes, and what grows where.
// Everything is generated from a fixed seed, so the map is the same on every run.
// Axes: x = east, z = south, y = up. Water level is y = 0. Units are metres.
window.G = window.G || {};
{
  const SIZE = 512, HALF = SIZE / 2;

  // ---------- random + noise ----------
  G.rng = seed => () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const r0 = G.rng(4711);
  const perm = new Uint8Array(512), gx = new Float32Array(256), gz = new Float32Array(256);
  {
    const p = [...Array(256).keys()];
    for (let i = 255; i > 0; i--) { const j = r0() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
    for (let i = 0; i < 256; i++) { const a = r0() * 6.28318; gx[i] = Math.cos(a); gz[i] = Math.sin(a); }
  }
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const noise = G.noise = (x, z) => {              // gradient noise, about -1..1
    const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, X = xi & 255, Z = zi & 255;
    const g = (a, b, u, v) => { const h = perm[perm[X + a & 255] + (Z + b & 255)]; return gx[h] * u + gz[h] * v; };
    const u = fade(fx), v = fade(fz);
    const a = g(0, 0, fx, fz), b = g(1, 0, fx - 1, fz), c = g(0, 1, fx, fz - 1), d = g(1, 1, fx - 1, fz - 1);
    return 1.5 * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
  };
  const fbm = G.fbm = (x, z, o) => {
    let s = 0, a = .5, n = 0;
    for (let i = 0; i < o; i++) { s += noise(x, z) * a; n += a; a *= .5; const t = x * 1.63 - z * 1.21 + 17; z = x * 1.21 + z * 1.63 + 9; x = t; }
    return s / n;
  };
  const clamp = G.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = G.lerp = (a, b, t) => a + (b - a) * t;
  const smooth = G.smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const blob = (x, z, cx, cz, r) => { const dx = (x - cx) / r, dz = (z - cz) / r; return Math.exp(-(dx * dx + dz * dz) * 1.4); };

  // ---------- layout ----------
  const M = G.map = {
    start: { x: 42, z: 6 },
    lakes: [
      { x: -45, z: 0, rx: 62, rz: 46, depth: 7, len: 22 },     // the great lake
      { x: 124, z: 60, rx: 26, rz: 22, depth: 4, len: 13 },    // lotus pond
      { x: 96, z: -150, rx: 32, rz: 25, depth: 5, len: 15 },   // pine lake
    ],
    river: [[-45, 30], [-38, 70], [-10, 102], [36, 112], [80, 98], [118, 66]],
    islet: { x: -72, z: -9, r: 11 },
    greatTree: { x: 66, z: -92 },
    shrine: { x: -34, z: 184 },
    torii: { x: -4, z: 1 },
    dock: { x0: 25, x1: 4, z: 17, w: 1.25, y: .62 },
    bridge: { x: 14, z: 107.5, half: 12.5, w: 1.75, arch: 2.3 },
    paths: [
      [[42, 6], [38, 22], [30, 44], [20, 68], [14, 90], [14, 126], [4, 146], [-18, 160], [-31, 172], [-34, 181]],
      [[42, 6], [56, -14], [66, -40], [67, -66], [66, -84]],
      [[38, 14], [31, 17], [25, 17]],
      [[66, -84], [40, -108], [0, -112], [-52, -98], [-100, -86], [-132, -52], [-138, -6], [-126, 42], [-92, 78], [-66, 108], [-40, 142], [-18, 160]],
      [[56, -14], [84, -4], [106, 14], [122, 28]],
    ],
    // Named places: shown on the map and as a title when you arrive.
    places: [
      { n: 'חורשת הדובדבן', x: 30, z: 58, r: 40, lx: 8, lz: -26 },
      { n: 'האגם הגדול', x: -45, z: 0, r: 58 },
      { n: 'העץ הקדמון', x: 66, z: -92, r: 30 },
      { n: 'יער השלכת', x: -122, z: -92, r: 56 },
      { n: 'מקדש היער', x: -32, z: 176, r: 24 },
      { n: 'בריכת הלוטוס', x: 124, z: 60, r: 36, lz: 32 },
      { n: 'אגם האורנים', x: 96, z: -150, r: 42 },
    ],
  };

  const segD = (x, z, a, b) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
  };
  const smoothLine = pts => {                       // Catmull-Rom through the points
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
      for (let k = 0; k < 6; k++) {
        const t = k / 6, f = j => .5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t * t * t);
        out.push([f(0), f(1)]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  };
  const lineD = (x, z, L) => { let d = 1e9; for (let i = 0; i < L.length - 1; i++) d = Math.min(d, segD(x, z, L[i], L[i + 1])); return d; };
  M.riverLine = smoothLine(M.river);
  M.pathLines = M.paths.map(smoothLine);
  // Lines cut into short pieces with a bounding box, so far pieces are skipped (matters on phones).
  const pieces = (lines, pad) => lines.flatMap(L => { const o = []; for (let i = 0; i < L.length - 1; i += 5) { const p = L.slice(i, i + 6), X = p.map(v => v[0]), Z = p.map(v => v[1]); o.push({ p, x0: Math.min(...X) - pad, x1: Math.max(...X) + pad, z0: Math.min(...Z) - pad, z1: Math.max(...Z) + pad }); } return o; });
  const nearD = (x, z, S) => { let d = 1e9; for (const s of S) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) d = Math.min(d, lineD(x, z, s.p)); return d; };
  const pathBits = pieces(M.pathLines, 8), riverBits = pieces([M.riverLine], 46);
  const pathD = G.pathD = (x, z) => nearD(x, z, pathBits);

  // ---------- height ----------
  const analytic = (x, z) => {
    const R = Math.hypot(x, z);
    let h = 3.3 + 5.2 * fbm(x * .0078 + 3, z * .0078, 3) + .8 * fbm(x * .034, z * .034 + 40, 2);
    h = h < 1.6 ? 1.6 - (1.6 - h) * .25 : h;
    h += 3.4 * blob(x, z, M.start.x + 3, M.start.z, 17);
    h += 11 * blob(x, z, M.greatTree.x, M.greatTree.z, 34);
    h += 5 * blob(x, z, M.shrine.x, M.shrine.z + 4, 26);
    const rim = smooth(192, 256, R + 14 * fbm(x * .012, z * .012 + 80, 2));
    h += rim * (30 + 16 * fbm(x * .02 + 9, z * .02, 3));
    const wob = 6 * fbm(x * .035 + 70, z * .035, 2);
    let shore = 1e9, wet = 1e9;
    for (const L of M.lakes) {
      const k = Math.hypot((x - L.x) / L.rx, (z - L.z) / L.rz), d = (k - 1) * Math.min(L.rx, L.rz) + wob;
      shore = Math.min(shore, d);
      if (d < 0) wet = Math.min(wet, d * .1 - L.depth * smooth(-.5, -L.len, d));
    }
    if (R < 200) {
      const d = nearD(x, z, riverBits) - 5.6 + wob * .3;
      shore = Math.min(shore, d);
      if (d < 0) wet = Math.min(wet, d * .1 - 2.7 * smooth(-.2, -4.6, d));
    }
    if (shore < 0) h = wet; else h = lerp(shore * .06, h, smooth(1.5, 26, shore));
    const I = M.islet, di = Math.hypot(x - I.x, z - I.z) + wob * .4;
    if (di < I.r + 14) h = Math.max(h, 2.3 - 2.3 * Math.pow(di / I.r, 2) * (di > I.r ? 1.6 : 1));
    return h;
  };
  G.analyticHeight = analytic;

  const H = G.H = new Float32Array(SIZE * SIZE);
  // Bilinear read that matches how the GPU samples the same texture.
  const terrainH = G.terrainH = (x, z) => {
    const u = clamp(x + HALF - .5, 0, SIZE - 1.001), v = clamp(z + HALF - .5, 0, SIZE - 1.001);
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * SIZE + i;
    return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + SIZE] * (1 - a) + H[k + SIZE + 1] * a) * b;
  };
  // Height you stand on: terrain, or the dock / bridge deck if you are on it.
  G.groundAt = (x, z, feet) => {
    let h = terrainH(x, z);
    const D = M.dock, B = M.bridge;
    if (Math.abs(z - D.z) < D.w && x > D.x1 - .3 && x < D.x0 + .6 && feet > D.y - .75) h = Math.max(h, D.y);
    const bz = z - B.z;
    if (Math.abs(x - B.x) < B.w && Math.abs(bz) < B.half) {
      const y = G.bridgeY(z);
      if (feet > y - .75) h = Math.max(h, y);
    }
    return h;
  };
  G.bridgeY = z => {
    const B = M.bridge, t = (z - B.z) / B.half;
    return lerp(B.ya, B.yb, t * .5 + .5) + B.arch * (1 - t * t);
  };

  // ---------- biomes ----------
  const biome = (x, z) => {
    const w = 18 * noise(x * .025 + 5, z * .025 - 11), X = x + w, Z = z - w;
    const sak = smooth(.28, .52, Math.max(blob(X, Z, 28, 58, 58), blob(X, Z, 46, 14, 30), .9 * blob(x, z, M.islet.x, M.islet.z, 16)));
    const aut = smooth(.25, .5, blob(X, Z, -124, -92, 82));
    const R = Math.hypot(x, z);
    const pin = Math.max(smooth(176, 214, R + w * .5), smooth(.3, .55, Math.max(blob(X, Z, 104, -156, 78), blob(X, Z, -160, 96, 60), blob(X, Z, -34, 188, 46)))) * (1 - aut);
    return [sak, aut, pin];
  };
  G.biomeAt = biome;

  const hex = G.hex = s => { const n = parseInt(s.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const C = {};
  for (const [k, v] of Object.entries({
    g1: '#7fb84a', g2: '#a8cf58', g3: '#5fa24a', sak: '#97cb62', aut1: '#d0b44e', aut2: '#c18b3e', pin: '#5f9a55',
    sand: '#ecd6a4', wetSand: '#c4b083', bed: '#7fae8e', deep: '#4b8286', path: '#dcbd88', path2: '#c5a272',
    rock: '#a39aa6', rock2: '#847e92', petal: '#f7bcd0', leaf: '#e2713c', under: '#4f8a46',
  })) C[k] = hex(v);

  // Fills the textures the shaders read. Runs in slices so the loading bar can move.
  G.bakeWorld = async tick => {
    const N = SIZE * SIZE;
    for (let j = 0; j < SIZE; j++) {
      for (let i = 0; i < SIZE; i++) H[j * SIZE + i] = analytic(i + .5 - HALF, j + .5 - HALF);
      if (j % 32 === 0) await tick(.45 * j / SIZE);
    }
    const B = M.bridge;
    B.ya = terrainH(B.x, B.z - B.half) + .06; B.yb = terrainH(B.x, B.z + B.half) + .06;

    G.placeThings();
    await tick(.5);

    const shade = new Float32Array(N);              // soft dark pool under every tree
    for (const t of G.trees) {
      const r = t.crown * 1.15, i0 = Math.floor(t.x - r + HALF), j0 = Math.floor(t.z - r + HALF);
      for (let j = Math.max(j0, 0); j < j0 + 2 * r + 2 && j < SIZE; j++) for (let i = Math.max(i0, 0); i < i0 + 2 * r + 2 && i < SIZE; i++) {
        const d = Math.hypot(i + .5 - HALF - t.x, j + .5 - HALF - t.z) / r;
        if (d < 1) shade[j * SIZE + i] = Math.max(shade[j * SIZE + i], 1 - d * d);
      }
    }

    const hgt = new Uint16Array(N * 4), grd = G.groundPixels = new Uint8Array(N * 4), bio = new Uint8Array(N * 4);
    const hf = THREE.DataUtils.toHalfFloat;
    const at = (i, j) => H[clamp(j, 0, SIZE - 1) * SIZE + clamp(i, 0, SIZE - 1)];
    for (let j = 0; j < SIZE; j++) {
      for (let i = 0; i < SIZE; i++) {
        const k = j * SIZE + i, x = i + .5 - HALF, z = j + .5 - HALF, h = H[k];
        let nx = (at(i - 1, j) - at(i + 1, j)) * .5, nz = (at(i, j - 1) - at(i, j + 1)) * .5;
        const il = 1 / Math.sqrt(nx * nx + 1 + nz * nz); nx *= il; nz *= il;
        hgt[k * 4] = hf(h); hgt[k * 4 + 1] = hf(nx); hgt[k * 4 + 2] = hf(nz); hgt[k * 4 + 3] = hf(il);

        const [sak, aut, pin] = biome(x, z);
        const n1 = fbm(x * .03, z * .03, 3), n2 = noise(x * .16, z * .16), n3 = noise(x * .4 + 9, z * .4);
        let c = mix3(C.g1, C.g2, smooth(-.25, .35, n1));
        c = mix3(c, C.g3, smooth(.15, .5, noise(x * .05 + 31, z * .05)) * .7);
        c = mix3(c, C.sak, sak * .6);
        c = mix3(c, mix3(C.aut1, C.aut2, smooth(-.2, .4, n1 + n2 * .4)), aut);
        c = mix3(c, C.pin, pin * .8);
        const s = shade[k];
        c = mix3(c, mix3(c, C.under, .6), s * .55 * (1 - aut));
        if (sak > .1) c = mix3(c, C.petal, sak * smooth(.05, .45, s + n3 * .5 - .25) * .75);
        if (aut > .1) c = mix3(c, C.leaf, aut * smooth(.05, .5, s + n3 * .5 - .25) * .7);
        let grass = 1 - s * .25;

        const cliff = smooth(.72, .56, il);
        if (cliff > 0) { c = mix3(c, mix3(C.rock, C.rock2, smooth(-.3, .3, n2)), cliff); grass *= 1 - cliff; }

        const pd = pathD(x, z), pw = 1.55 + n2 * .5;
        if (pd < 4 && h > .15) {
          const p = smooth(pw + .7, pw - .5, pd);
          c = mix3(c, mix3(C.path, C.path2, smooth(-.2, .5, n3)), p); grass *= smooth(pw - .1, pw + 1.3, pd);
        }
        const sandy = smooth(.95, .4, h + n2 * .25);
        c = mix3(c, C.sand, sandy); grass *= 1 - smooth(.95, .55, h + n2 * .25);
        if (h < .12) c = mix3(c, C.wetSand, smooth(.12, -.1, h));
        if (h < 0) { c = mix3(c, C.bed, smooth(-.3, -2, h)); c = mix3(c, C.deep, smooth(-2, -6, h)); }

        const v = 1 + n3 * .05;
        grd[k * 4] = clamp(c[0] * v, 0, 1) * 255; grd[k * 4 + 1] = clamp(c[1] * v, 0, 1) * 255; grd[k * 4 + 2] = clamp(c[2] * v, 0, 1) * 255;
        grd[k * 4 + 3] = clamp(grass, 0, 1) * 255;
        bio[k * 4] = sak * 255; bio[k * 4 + 1] = aut * 255; bio[k * 4 + 2] = pin * 255;
        bio[k * 4 + 3] = 255 * clamp(smooth(.05, .5, fbm(x * .045 + 60, z * .045, 2)) * grass * (1 - pin * .8) * (1 - s * .7), 0, 1);
      }
      if (j % 32 === 0) await tick(.5 + .35 * j / SIZE);
    }
    const tex = (data, type, mip) => {
      const t = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat, type);
      t.magFilter = THREE.LinearFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
      t.generateMipmaps = !!mip; t.needsUpdate = true; return t;
    };
    G.U.uHeight.value = tex(hgt, THREE.HalfFloatType);
    G.U.uGround.value = tex(grd, THREE.UnsignedByteType, true);
    G.U.uBiome.value = tex(bio, THREE.UnsignedByteType);

    // Small tiling noise used all over the shaders: rg = soft noise, b = fine, a = streaks.
    const S = 256, nz = new Uint8Array(S * S * 4), per = (x, y, f, o) => {
      const u = x / S, v = y / S, q = (a, b) => noise(a * f + o, b * f + o * 1.7);
      const a = lerp(q(u, v), q(u - 1, v), u), b = lerp(q(u, v - 1), q(u - 1, v - 1), u);
      return lerp(a, b, v);
    };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = (y * S + x) * 4, e = v => clamp(v * .62 + .5, 0, 1) * 255;
      nz[k] = e(per(x, y, 6, 3) + .5 * per(x, y, 13, 21)); nz[k + 1] = e(per(x, y, 6, 57) + .5 * per(x, y, 13, 91));
      nz[k + 2] = e(per(x, y, 28, 11) + .5 * per(x, y, 60, 5)); nz[k + 3] = e(per(x, y, 4, 37) + .6 * per(x, y, 9, 71) + .4 * per(x, y, 20, 7));
    }
    const nt = new THREE.DataTexture(nz, S, S, THREE.RGBAFormat);
    nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter;
    nt.generateMipmaps = true; nt.needsUpdate = true; G.U.uNoise.value = nt;
    await tick(.88);
  };

  // ---------- trees, rocks, lily pads + collisions ----------
  // species: 0 cherry, 1 leafy green, 2 maple, 3 pine, 4 the great tree, 5 bush
  G.trees = []; G.rocks = []; G.pads = [];
  const cells = new Map(), key = (x, z) => (Math.floor(x / 8) + 64) * 256 + Math.floor(z / 8) + 64;
  G.addSolid = (x, z, r, top) => { const k = key(x, z); (cells.get(k) || cells.set(k, []).get(k)).push({ x, z, r, top }); };
  G.pushOut = (p, rad, feet) => {
    for (let a = -8; a <= 8; a += 8) for (let b = -8; b <= 8; b += 8) for (const c of cells.get(key(p.x + a, p.z + b)) || []) {
      if (feet > c.top) continue;
      const dx = p.x - c.x, dz = p.z - c.z, m = c.r + rad, d = Math.hypot(dx, dz);
      if (d < m && d > 1e-4) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; }
    }
  };

  G.placeThings = () => {
    const R = G.rng(90210), S = M.start, T = M.torii;
    const crown = [3.7, 3.6, 3.3, 2.5, 17, 1.2], trunk = [.3, .34, .28, .3, 2.6, 0];
    const tree = (x, z, sp, s) => {
      G.trees.push({ x, z, y: terrainH(x, z) - .12, sp, s, v: R() < .5 ? 0 : 1, rot: R() * 6.283, tint: R(), crown: crown[sp] * s });
      if (trunk[sp]) G.addSolid(x, z, trunk[sp] * s, 1e9);
    };
    const inView = (x, z) => {                      // keep the opening view of the lake clear
      const dx = S.x + 2 - x, dz = z - S.z, along = dx;
      return along > -7 && along < 62 && Math.abs(dz) < 2.6 + Math.max(along, 0) * .55;
    };
    const free = (x, z, m) => {
      if (terrainH(x, z) < .85) return false;
      if (pathD(x, z) < m) return false;
      if (Math.hypot(x - M.greatTree.x, z - M.greatTree.z) < 24) return false;
      if (Math.hypot(x - M.shrine.x, z - M.shrine.z) < 8.5) return false;
      if (Math.abs(x - M.bridge.x) < 5 && Math.abs(z - M.bridge.z) < 16) return false;
      return !inView(x, z);
    };
    // hand-placed: the great tree, the frame around the opening view, the islet
    tree(M.greatTree.x, M.greatTree.z, 4, 1);
    tree(36.8, 10.5, 0, 1.15); tree(30, -8.5, 0, 1.05); tree(47, 14.5, 0, 1.2); tree(39.5, -8, 0, .95);
    tree(M.islet.x + 1, M.islet.z, 0, 1.25); tree(M.islet.x - 4.5, M.islet.z + 3, 3, .8);
    tree(22, 27, 0, 1.15); tree(12.5, 45, 0, 1.2);

    const step = 6.6;
    for (let gz = -HALF + 4; gz < HALF - 4; gz += step) for (let gx = -HALF + 4; gx < HALF - 4; gx += step) {
      const x = gx + (R() - .5) * step * .95, z = gz + (R() - .5) * step * .95, q = R(), q2 = R(), q3 = R();
      const rad = Math.hypot(x, z);
      if (rad > 252 || !free(x, z, 3.4)) continue;
      const [sak, aut, pin] = biome(x, z);
      const clump = smooth(-.1, .42, fbm(x * .022 + 12, z * .022 - 7, 2));
      let dens = .045 + .26 * clump;
      dens = Math.max(dens, sak * .27, aut * .36, pin * (rad > 205 ? .34 : .42));
      if (q > dens) { if (q < dens + .035 && rad < 215) tree(x, z, 5, .7 + q2 * .7); continue; }
      const sp = q2 < sak * .92 ? 0 : q2 < aut * .93 ? 2 : q2 < pin * .93 ? 3 : q3 < .14 ? 3 : 1;
      tree(x, z, sp, (sp === 3 ? .95 : .82) + q3 * .55);
    }

    const rock = (x, z, s, sink) => {
      const y = terrainH(x, z) - s * sink;
      G.rocks.push({ x, y, z, s, rot: R() * 6.283, sq: .65 + R() * .35, tint: R() });
      if (s > .5) G.addSolid(x, z, s * .82, y + s * .75);
    };
    for (let i = 0; i < 5200 && G.rocks.length < 210; i++) {
      const x = (R() - .5) * 440, z = (R() - .5) * 440, h = terrainH(x, z), q = R();
      if (Math.hypot(x, z) > 215 || pathD(x, z) < 3 || Math.hypot(x - T.x, z - T.z) < 9) continue;
      if (h > -1.1 && h < .7 ? q > .5 : q > .018) continue;
      if (Math.abs(z - M.dock.z) < 4 && x < 30 && x > 0) continue;
      const s = .25 + R() * R() * 1.5; rock(x, z, s, .25);
      if (s > .8) rock(x + (R() - .5) * 2.6, z + (R() - .5) * 2.6, s * .45, .2);
    }

    for (let i = 0; i < 9000 && G.pads.length < 240; i++) {
      const L = R() < .62 ? M.lakes[1] : M.lakes[0], a = R() * 6.283, k = .55 + R() * .5;
      const x = L.x + Math.cos(a) * L.rx * k, z = L.z + Math.sin(a) * L.rz * k, h = terrainH(x, z);
      if (h > -.45 || h < -2.4 || noise(x * .09, z * .09) < .12 || Math.abs(z - M.dock.z) < 5 && x > 0 && x < 30 || inView(x, z) && L === M.lakes[0]) continue;
      G.pads.push({ x, y: .035, z, s: .32 + R() * .42, rot: R() * 6.283, sq: 1, tint: R(), bloom: R() < .24 });
    }
  };

  G.SIZE = SIZE; G.HALF = HALF;
}
