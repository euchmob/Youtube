// Characters: skinned meshes with our own animation mixer, inverse kinematics, cloth and attachments.
// Every bone frame is aligned with the character in its T-pose (x = its left, y = up, z = forward), so rotations read naturally.
import { THREE, V, getJSON, getTex, b64, clamp, lerp, ss, damp, TAU, H3 } from './core.js';
import { mk } from './mat.js';
import { caster } from './gfx.js';

const F = Math.fround; // eslint-disable-line
// ---- quaternion helpers on flat arrays
const qm = (o, i, a, j, b, k) => { const x1 = a[j], y1 = a[j + 1], z1 = a[j + 2], w1 = a[j + 3], x2 = b[k], y2 = b[k + 1], z2 = b[k + 2], w2 = b[k + 3]; o[i] = w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2; o[i + 1] = w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2; o[i + 2] = w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2; o[i + 3] = w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2; };
const nl = (o, i, a, j, b, k, t) => { let d = a[j] * b[k] + a[j + 1] * b[k + 1] + a[j + 2] * b[k + 2] + a[j + 3] * b[k + 3]; const s = d < 0 ? -t : t, r = 1 - t; let x = a[j] * r + b[k] * s, y = a[j + 1] * r + b[k + 1] * s, z = a[j + 2] * r + b[k + 2] * s, w = a[j + 3] * r + b[k + 3] * s; d = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1); o[i] = x * d; o[i + 1] = y * d; o[i + 2] = z * d; o[i + 3] = w * d; };
const rv = (o, q, k, x, y, z) => { const a = q[k], b = q[k + 1], c = q[k + 2], w = q[k + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[0] = x + w * tx + b * tz - c * ty; o[1] = y + w * ty + c * tx - a * tz; o[2] = z + w * tz + a * ty - b * tx; };
const between = (o, a, b) => { const la = 1 / (Math.hypot(a[0], a[1], a[2]) || 1), lb = 1 / (Math.hypot(b[0], b[1], b[2]) || 1); const ax = a[0] * la, ay = a[1] * la, az = a[2] * la, bx = b[0] * lb, by = b[1] * lb, bz = b[2] * lb; let w = 1 + ax * bx + ay * by + az * bz, x, y, z; if (w < 1e-5) { x = Math.abs(ax) > .6 ? -ay : 0; y = Math.abs(ax) > .6 ? ax : -az; z = Math.abs(ax) > .6 ? 0 : ay; w = 0; } else { x = ay * bz - az * by; y = az * bx - ax * bz; z = ax * by - ay * bx; } const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); o[0] = x * l; o[1] = y * l; o[2] = z * l; o[3] = w * l; };
const axq = (o, x, y, z, a) => { const s = Math.sin(a / 2), l = 1 / (Math.hypot(x, y, z) || 1); o[0] = x * l * s; o[1] = y * l * s; o[2] = z * l * s; o[3] = Math.cos(a / 2); return o; };
const v0 = [0, 0, 0], v1 = [0, 0, 0], v2 = [0, 0, 0], q0 = [0, 0, 0, 1], q1 = [0, 0, 0, 1], tq = new Float32Array(4);

// ---- animation library
export const anims = { clips: {}, hands: {} };
const dec = c => { const q = new Int16Array(b64(c.q).buffer), h = new Int16Array(b64(c.h).buffer), Q = new Float32Array(q.length), H = new Float32Array(h.length); for (let i = 0; i < q.length; i++) Q[i] = q[i] / 32767; for (let i = 0; i < h.length; i++) H[i] = h[i] / 8000; return { n: c.n, d: c.d, loop: !!c.loop, q: Q, h: H, nb: q.length / c.n / 4, ev: c.ev, x: c.x }; };
export async function loadAnims(...urls) { for (const j of await Promise.all(urls.map(u => getJSON(u)))) { for (const k in j.clips) { anims.clips[k] = dec(j.clips[k]); anims.clips[k].name = k; } if (j.hands) anims.hands = j.hands; } return anims; }
export const clipDur = n => anims.clips[n]?.d ?? 1;
const NB = 22, UP = new Float32Array(22).fill(1); UP[0] = 0; UP[1] = .55; for (let i = 14; i < 22; i++) UP[i] = 0; const ALL = new Float32Array(22).fill(1), ARMS = new Float32Array(22); for (let i = 6; i < 14; i++) ARMS[i] = 1; const RARM = new Float32Array(22); for (let i = 10; i < 14; i++) RARM[i] = 1; const LARM = new Float32Array(22); for (let i = 6; i < 10; i++) LARM[i] = 1;
export const MASK = { all: ALL, upper: UP, arms: ARMS, rarm: RARM, larm: LARM };
export const BI = Object.fromEntries(['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'].map((n, i) => [n, i]));
function sample(c, t, Q, H) { const f = clamp(t / c.d) * (c.n - 1), i = Math.min(Math.floor(f), c.n - 2), k = f - i, a = i * c.nb * 4, b = a + c.nb * 4; for (let j = 0; j < c.nb * 4; j += 4) nl(Q, j, c.q, a + j, c.q, b + j, k); const h = i * 3; H[0] = lerp(c.h[h], c.h[h + 3], k); H[1] = lerp(c.h[h + 1], c.h[h + 4], k); H[2] = lerp(c.h[h + 2], c.h[h + 5], k); }

// ---- character files
const cache = new Map();
// Pictures weigh a lot on the graphics card. They are counted while a body wears them and taken off the card a while after
// the last one has gone. The files stay in memory, so coming back costs no network.
const worn = new Map(); let gl = null; export const dresser = r => { gl = r; };
export const wear = (a, d) => { const w = worn.get(a) || { n: 0, t: 0 }; w.n = Math.max(0, w.n + d); w.t = performance.now(); worn.set(a, w); };
export const airOut = (ms = 25000) => { const now = performance.now(); let n = 0; for (const [a, w] of worn) if (w.n <= 0 && now - w.t > ms) { worn.delete(a); a.hot = null; for (const k in a.tex) a.tex[k].dispose(); n++; } return n; };
/** put the pictures on the card one by one, before the body is first seen */
export const press = a => a.hot ||= (async () => { if (!gl) return; wear(a, 0); for (const k in a.tex) { gl.initTexture(a.tex[k]); await new Promise(r => setTimeout(r, 12)); } })();
export function geometry(j, skin = true) {
  const g = new THREE.BufferGeometry(), n = j.n, p = new Uint16Array(b64(j.p).buffer), nr = new Int8Array(b64(j.nr).buffer), uv = new Uint16Array(b64(j.uv).buffer), P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = p[i * 3 + k] / 65535 * j.sz[k] + j.lo[k]; N[i * 3 + k] = nr[i * 3 + k] / 127; } T[i * 2] = uv[i * 2] / 65535; T[i * 2 + 1] = uv[i * 2 + 1] / 65535; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); const ib = b64(j.i).buffer; g.setIndex(new THREE.BufferAttribute(j.wide ? new Uint32Array(ib) : new Uint16Array(ib), 1));
  if (skin) { g.setAttribute('skinIndex', new THREE.BufferAttribute(b64(j.j), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(b64(j.w), 4, true)); }
  g.boundingSphere = new THREE.Sphere(V(0, j.h / 2 || 1, 0), (j.h || 2) * .9); return g;
}
/** a glowing edge in the figure's own light, for the hero's shadow */
export const SHADE = 'emi+=(uGlowC*.95+vec3(.05,.05,.06))*pow(1.-clamp(dot(n,v),0.,1.),2.7);';
/** a spirit: pale light all through it, a bright edge, and feet that are lost in mist. uSpir = how much, height of the ground, 1 / height of the mist */
export const SPIR = 'if(uSpir.x>0.){ float l=sqrt(clamp(dot(alb,vec3(.3,.55,.15)),0.,1.)),f=pow(1.-clamp(dot(n,v),0.,1.),2.4); alb=mix(alb,uSpirC*(.06+l*l*.75),uSpir.x*.82); metal*=1.-uSpir.x*.85; emi+=uSpirC*(.03+.2*l*l+.75*f)*uSpir.x; float dz=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); if(dz>.12+(vW.y-uSpir.y)*uSpir.z) discard; }';
export function charMat(t, o = {}) {
  return mk({ map: t.c, nmap: t.n, mmap: t.m, rough: 1, char: true, bakedSun: true, alpha: o.alpha ? .5 : 0, double: o.double !== false, fade: true, tint: o.tint, tintK: o.tintK, uniforms: { uGlowC: { value: new THREE.Color(o.glow || '#000') }, uDis: { value: 0 }, uDisC: { value: V(1.9, 1.05, .35) }, uSpir: { value: V(0, 0, 1) }, uSpirC: { value: new THREE.Color(o.spirit || '#fff') }, uFrost: { value: new THREE.Vector4(.6, .8, 1, 0) }, ...(o.uniforms || {}) }, fpars: `uniform vec3 uGlowC,uDisC,uSpir,uSpirC; uniform float uDis; uniform vec4 uFrost; float dh(vec3 p){ p=floor(p); ${H3} }` + (o.fpars || ''),
    frag: `{ float g=texture2D(uMmap,vUv).g; emi+=uGlowC*g*(tx.rgb*1.4+.35); ${o.gfrag || ''} } if(uFrost.a>.001){ alb=mix(alb,uFrost.rgb,uFrost.a*(.35+.65*smoothstep(.0,.8,n.y))); rough=mix(rough,.35,uFrost.a); metal*=1.-uFrost.a; } if(uDis>.001){ float d=.6*dh(vW*26.)+.4*dh(vW*9.); if(d<uDis*1.05) discard; emi+=uDisC*(1.-smoothstep(uDis*1.05,uDis*1.05+.13,d))*1.6; }` + (o.frag || ''), post: o.post, vert: o.vert, vpars: o.vpars, name: 'char' });
}
export async function loadChar(name, cold) {
  if (cache.has(name)) { const a = await cache.get(name); if (!cold) await press(a); return a; }
  const pr = (async () => { const b = 'assets/char/' + name, [j, c, n, m] = await Promise.all([getJSON(b + '.json'), getTex(b + '_c.webp', { srgb: true, clamp: true, aniso: 4 }), getTex(b + '_n.webp', { clamp: true, half: true }), getTex(b + '_m.webp', { clamp: true })]); const H = new Float32Array(j.head.flat()); return { name, geo: geometry(j), tex: { c, n, m }, alpha: j.alpha, bones: j.bones, par: j.par, head: H, nb: j.bones.length, cloth: j.cloth || [], h: j.h, meta: j.meta || {}, leg: H[1] / .949 }; })();
  cache.set(name, pr); let a; try { a = await pr; } catch (e) { cache.delete(name); throw e; } cache.set(name, a); if (!cold) await press(a); return a;
}
export const dropChar = name => { const a = cache.get(name); if (!a || a.then) return; a.geo.dispose(); for (const t of Object.values(a.tex)) t.dispose(); a.hot = null; worn.delete(a); cache.delete(name); };

const dummyBones = n => Array.from({ length: n }, () => new THREE.Bone());
export class Rig {
  constructor(g, asset, o = {}) {
    this.g = g; this.a = asset; wear(asset, 1); const n = this.nb = asset.nb; this.obj = new THREE.Object3D(); this.obj.matrixAutoUpdate = false; this.pos = this.obj.position; this.yaw = o.yaw || 0; this.scale = o.scale || 1; this.tiltX = 0; this.tiltZ = 0;
    this.mat = charMat(asset.tex, { alpha: asset.alpha, ...o }); this.sk = new THREE.Skeleton(dummyBones(n), Array.from({ length: n }, () => new THREE.Matrix4())); this.sk.update = () => { }; this.sk.computeBoneTexture(); this.bm = this.sk.boneMatrices;
    this.mesh = new THREE.SkinnedMesh(asset.geo, this.mat); this.mesh.bindMode = 'detached'; this.mesh.bind(this.sk, new THREE.Matrix4()); this.mesh.boundingSphere = new THREE.Sphere(V(0, asset.h * .5, 0), asset.h * (o.bound || .95)); this.mesh.matrixAutoUpdate = false; this.obj.add(this.mesh); if (o.shadow !== false) caster(this.mesh, true, false); if (o.mirror) this.mesh.layers.enable(3); g.scene.add(this.obj);
    this.L = new Float32Array(n * 4); this.G = new Float32Array(n * 4); this.P = new Float32Array(n * 3); this.Q = new Float32Array(NB * 4); this.H = new Float32Array(3); this.Qa = new Float32Array(NB * 4); this.Ha = new Float32Array(3); for (let i = 0; i < n; i++) this.L[i * 4 + 3] = this.G[i * 4 + 3] = 1; for (let i = 0; i < NB; i++) this.Q[i * 4 + 3] = this.Qa[i * 4 + 3] = 1;
    this.tracks = []; this.loco = { w: 1, ph: 0, sp: 0, set: o.set || { idle: 'idle', walk: 'walk', run: 'jog', sprint: 'sprint' }, wv: o.wv || [0, 1.7, 4.4, 7.2] }; this.hand = [.0, 0]; this.handT = [o.handL ?? 0, o.handR ?? 1];
    this.legYaw = 0; this.spineYaw = 0; this.spinePitch = 0; this.leanZ = 0; this.leanX = 0; this.look = null; this.lookW = 0; this.lookY = 0; this.lookP = 0; this.kick = [0, 0, 0]; this.kickV = [0, 0, 0]; this.lh = null; this.lhW = 0; this.feet = o.feet ?? null; this.footOff = [0, 0]; this.hipDrop = 0; this.att = []; this.clothes = []; this.breath = Math.random() * 9; this.seed = Math.random(); this.vis = true; this.half = [];
    asset.bones.forEach((b, i) => { if (/^(pad|elb|kne)_/.test(b)) this.half.push([i, asset.par[i], { pad: 'upperarm_', elb: 'lowerarm_', kne: 'calf_' }[b.slice(0, 3)] + b.slice(4)].map((q, k) => k === 2 ? BI[q] : q)); }); this.fing = asset.bones.map((b, i) => /^(index|middle|thumb)_/.test(b) ? i : -1).filter(i => i >= 0); this.extra = asset.bones.map((b, i) => i).filter(i => i >= NB && !this.fing.includes(i) && !this.half.some(h => h[0] === i)); this.poseX = null;
    if (o.cloth !== false) for (const c of asset.cloth) this.clothes.push(new Cloth(this, c, o));
  }
  dispose() { if (this.shed) return; this.shed = true; wear(this.a, -1); this.g.scene.remove(this.obj); this.sk.dispose(); this.mat.dispose(); this.mat.userData.depth?.dispose(); for (const c of this.clothes) c.dispose(); for (const a of this.att) a.o.parent?.remove(a.o); }
  /** full or partial action on top of locomotion */
  play(name, o = {}) {
    const c = anims.clips[name]; if (!c) { console.warn('no clip', name); return null; } const m = MASK[o.mask || 'all']; for (const t of this.tracks) if (t.mask === m || o.mask === undefined) { t.out = Math.max(t.out, 1 / Math.max(o.fade ?? .12, .001)); t.dying = true; }
    const tr = { c, name, t: o.at || 0, sp: o.speed ?? 1, w: o.fade === 0 ? 1 : 0, in: 1 / Math.max(o.fade ?? .12, .001), out: 0, mask: m, loop: o.loop ?? c.loop, end: o.end ?? c.d, hold: !!o.hold, foOut: o.fadeOut ?? .2, dying: false, done: false, k: o.k ?? 1, warp: o.warp }; this.tracks.push(tr); return tr;
  }
  stop(mask, fade = .2) { const m = mask && MASK[mask]; for (const t of this.tracks) if (!m || t.mask === m) { t.dying = true; t.out = Math.max(t.out, 1 / fade); } }
  get act() { for (let i = this.tracks.length - 1; i >= 0; i--) if (!this.tracks[i].dying && this.tracks[i].mask === ALL) return this.tracks[i]; return null; }
  locoSample(dt) {
    const L = this.loco, s = L.sp, [a, b, c, d] = L.wv, S = L.set, w = [0, 0, 0, 0]; const v = Math.abs(s); if (v <= b) { w[1] = clamp(v / b); w[0] = 1 - w[1]; } else if (v <= c) { w[2] = (v - b) / (c - b); w[1] = 1 - w[2]; } else { w[3] = clamp((v - c) / (d - c)); w[2] = 1 - w[3]; }
    const N = [S.idle, S.walk, S.run, S.sprint].map(n => anims.clips[n]); let rate = 0, rw = 0; for (let i = 1; i < 4; i++) if (w[i] > 0) { rate += w[i] * (v / L.wv[i]) / N[i].d; rw += w[i]; } if (rw > 0) rate = rate / rw * Math.min(1, .35 + rw * .65) / 1; L.ph = (L.ph + dt * rate * Math.sign(s || 1) + 1) % 1; L.it = ((L.it || this.seed * 2) + dt) % N[0].d;
    let acc = 0; for (let i = 0; i < 4; i++) if (w[i] > .001) { const cl = N[i]; if (!acc) { sample(cl, i ? L.ph * cl.d : L.it, this.Q, this.H); acc = w[i]; } else { sample(cl, i ? L.ph * cl.d : L.it, this.Qa, this.Ha); acc += w[i]; const k = w[i] / acc; for (let j = 0; j < NB * 4; j += 4) nl(this.Q, j, this.Q, j, this.Qa, j, k); for (let j = 0; j < 3; j++) this.H[j] = lerp(this.H[j], this.Ha[j], k); } }
    if (L.low > .002) { /* bent low */ const I = anims.clips.crouch, W = anims.clips.crouchW, m = clamp(v / 1.2), kw = L.low * m, ki = L.low * (1 - m) / Math.max(1e-3, 1 - kw); L.lp = ((L.lp || 0) + dt * Math.min(2.3, v / .85) / W.d * Math.sign(s || 1) + 1) % 1; L.li = ((L.li || 0) + dt) % I.d; for (const [c, t, k] of [[I, L.li, ki], [W, L.lp * W.d, kw]]) if (k > .002) { sample(c, t, this.Qa, this.Ha); for (let j = 0; j < NB * 4; j += 4) nl(this.Q, j, this.Q, j, this.Qa, j, j > 20 && j < 56 ? k * .55 : k); for (let j = 0; j < 3; j++) this.H[j] = lerp(this.H[j], this.Ha[j], k); } L.ph = kw > .5 ? L.lp : L.ph; }
  }
  update(dt, ground) {
    const { L, G, P, Q, Qa, a } = this, H = a.head, par = a.par; this.breath += dt; this.locoSample(dt);
    for (let i = this.tracks.length - 1; i >= 0; i--) { const t = this.tracks[i]; t.t += dt * t.sp; if (t.t >= t.end) { if (t.loop) t.t %= t.end; else { t.t = t.end; t.done = true; if (!t.hold && !t.dying) { t.dying = true; t.out = 1 / t.foOut; } } } if (t.dying) t.w -= dt * t.out; else t.w = Math.min(1, t.w + dt * t.in); if (t.w <= 0 && t.dying) this.tracks.splice(i, 1); }
    for (const t of this.tracks) { sample(t.c, t.t, Qa, this.Ha); const w = ss(0, 1, t.w) * t.k; for (let j = 0; j < NB; j++) { const k = w * t.mask[j]; if (k > .001) nl(Q, j * 4, Q, j * 4, Qa, j * 4, k); } const k = w * t.mask[0]; if (k > .001) for (let j = 0; j < 3; j++) this.H[j] = lerp(this.H[j], this.Ha[j], k); }
    for (let i = 0; i < NB * 4; i++) L[i] = Q[i];
    // procedural additions: leg direction, spine twist, lean, look, flinch
    for (let k = 0; k < 3; k++) { this.kickV[k] += (-this.kick[k] * 190 - this.kickV[k] * 17) * dt; this.kick[k] += this.kickV[k] * dt; }
    if (this.legYaw) { axq(tq, 0, 1, 0, this.legYaw); qm(L, 0, tq, 0, L, 0); } const sy = this.spineYaw - this.legYaw; if (sy || this.spinePitch || this.kick[0] || this.kick[1]) for (let b = 1; b < 4; b++) { axq(tq, 0, 1, 0, (sy + this.kick[1]) / 3); qm(L, b * 4, tq, 0, L, b * 4); axq(tq, 1, 0, 0, (this.spinePitch + this.kick[0]) / 3); qm(L, b * 4, tq, 0, L, b * 4); }
    if (this.kick[2]) { axq(tq, 0, 0, 1, this.kick[2] / 2); qm(L, 8, tq, 0, L, 8); } if (this.lookW > .001) { axq(tq, 0, 1, 0, this.lookY * this.lookW * .5); qm(L, 16, tq, 0, L, 16); axq(tq, 1, 0, 0, -this.lookP * this.lookW * .5); qm(L, 16, tq, 0, L, 16); axq(tq, 0, 1, 0, this.lookY * this.lookW * .5); qm(L, 20, tq, 0, L, 20); axq(tq, 1, 0, 0, -this.lookP * this.lookW * .5); qm(L, 20, tq, 0, L, 20); }
    this.pre?.(L, this);
    // forward kinematics for the main bones
    const hs = a.leg; for (let i = 0; i < NB; i++) { const p = par[i], i4 = i * 4, i3 = i * 3; if (p < 0) { for (let k = 0; k < 4; k++) G[k] = L[k]; P[0] = H[0] + this.H[0] * hs; P[1] = H[1] + this.H[1] * hs - this.hipDrop; P[2] = H[2] + this.H[2] * hs; } else { qm(G, i4, G, p * 4, L, i4); rv(v0, G, p * 4, H[i3] - H[p * 3], H[i3 + 1] - H[p * 3 + 1], H[i3 + 2] - H[p * 3 + 2]); P[i3] = P[p * 3] + v0[0]; P[i3 + 1] = P[p * 3 + 1] + v0[1]; P[i3 + 2] = P[p * 3 + 2] + v0[2]; } }
    if (this.feet && ground) this.plant(dt, ground);
    this.ik?.(this); if (this.lh) this.lhW = damp(this.lhW, this.lh.on ? 1 : 0, 14, dt); if (this.lhW > .01) this.leftHand();
    // helpers, fingers, extras
    for (const [i, p, c] of this.half) { nl(G, i * 4, G, p * 4, G, c * 4, this.a.bones[i][0] === 'p' ? .4 : .5); P[i * 3] = P[c * 3]; P[i * 3 + 1] = P[c * 3 + 1]; P[i * 3 + 2] = P[c * 3 + 2]; }
    this.hand[0] = damp(this.hand[0], this.handT[0], 12, dt); this.hand[1] = damp(this.hand[1], this.handT[1], 12, dt); const hp = anims.hands; if (hp.relax) this.fing.forEach((i, k) => { const s = k < 6 ? 0 : 1, w = this.hand[s]; const A = w < 0 ? hp.open[k] : hp.fist[k]; nl(L, i * 4, hp.relax[k], 0, A, 0, Math.abs(w)); this.child(i); });
    for (const i of this.extra) { if (this.poseX) this.poseX(i, L, this); this.child(i); }
    // matrices
    const M = this.bm; for (let i = 0; i < this.nb; i++) { const q = i * 4, m = i * 16, x = G[q], y = G[q + 1], z = G[q + 2], w = G[q + 3], x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2; const a0 = 1 - yy - zz, a1 = xy + wz, a2 = xz - wy, b0 = xy - wz, b1 = 1 - xx - zz, b2 = yz + wx, c0 = xz + wy, c1 = yz - wx, c2 = 1 - xx - yy, hx = H[i * 3], hy = H[i * 3 + 1], hz = H[i * 3 + 2]; M[m] = a0; M[m + 1] = a1; M[m + 2] = a2; M[m + 3] = 0; M[m + 4] = b0; M[m + 5] = b1; M[m + 6] = b2; M[m + 7] = 0; M[m + 8] = c0; M[m + 9] = c1; M[m + 10] = c2; M[m + 11] = 0; M[m + 12] = P[i * 3] - (a0 * hx + b0 * hy + c0 * hz); M[m + 13] = P[i * 3 + 1] - (a1 * hx + b1 * hy + c1 * hz); M[m + 14] = P[i * 3 + 2] - (a2 * hx + b2 * hy + c2 * hz); M[m + 15] = 1; }
    this.sk.boneTexture.needsUpdate = true; this.place(); for (const c of this.clothes) c.update(dt); for (const t of this.att) this.seat(t);
  }
  place() { const o = this.obj; o.rotation.set(this.tiltX, this.yaw, this.tiltZ, 'YXZ'); o.scale.setScalar(this.scale); o.updateMatrix(); o.matrixWorldNeedsUpdate = true; }
  child(i) { const { L, G, P } = this, H = this.a.head, p = this.a.par[i]; qm(G, i * 4, G, p * 4, L, i * 4); rv(v0, G, p * 4, H[i * 3] - H[p * 3], H[i * 3 + 1] - H[p * 3 + 1], H[i * 3 + 2] - H[p * 3 + 2]); P[i * 3] = P[p * 3] + v0[0]; P[i * 3 + 1] = P[p * 3 + 1] + v0[1]; P[i * 3 + 2] = P[p * 3 + 2] + v0[2]; }
  /** two-bone IK in model space; keeps the end bone's own rotation */
  reach(u, l, e, tx, ty, tz, px, py, pz, w = 1) {
    const { G, P } = this, H = this.a.head, U = u * 3, Lo = l * 3, E = e * 3; const l1 = Math.hypot(H[Lo] - H[U], H[Lo + 1] - H[U + 1], H[Lo + 2] - H[U + 2]), l2 = Math.hypot(H[E] - H[Lo], H[E + 1] - H[Lo + 1], H[E + 2] - H[Lo + 2]); tx = lerp(P[E], tx, w); ty = lerp(P[E + 1], ty, w); tz = lerp(P[E + 2], tz, w);
    let dx = tx - P[U], dy = ty - P[U + 1], dz = tz - P[U + 2], d = Math.hypot(dx, dy, dz) || 1e-4; const D = clamp(d, Math.abs(l1 - l2) + .01, (l1 + l2) * .998); dx /= d; dy /= d; dz /= d; const k = px * dx + py * dy + pz * dz; px -= dx * k; py -= dy * k; pz -= dz * k; const pl = Math.hypot(px, py, pz) || 1; const c = (l1 * l1 + D * D - l2 * l2) / (2 * D), s = Math.sqrt(Math.max(l1 * l1 - c * c, 0)) / pl;
    const ex = P[U] + dx * c + px * s, ey = P[U + 1] + dy * c + py * s, ez = P[U + 2] + dz * c + pz * s, fx = P[U] + dx * D, fy = P[U + 1] + dy * D, fz = P[U + 2] + dz * D;
    v1[0] = P[Lo] - P[U]; v1[1] = P[Lo + 1] - P[U + 1]; v1[2] = P[Lo + 2] - P[U + 2]; v2[0] = ex - P[U]; v2[1] = ey - P[U + 1]; v2[2] = ez - P[U + 2]; between(q0, v1, v2); qm(G, u * 4, q0, 0, G, u * 4); v1[0] = P[E] - P[Lo]; v1[1] = P[E + 1] - P[Lo + 1]; v1[2] = P[E + 2] - P[Lo + 2]; v2[0] = fx - ex; v2[1] = fy - ey; v2[2] = fz - ez; between(q1, v1, v2); qm(G, l * 4, q1, 0, G, l * 4); P[Lo] = ex; P[Lo + 1] = ey; P[Lo + 2] = ez; P[E] = fx; P[E + 1] = fy; P[E + 2] = fz;
  }
  /** feet follow the ground: ground(x, z, y) in world space */
  plant(dt, ground) {
    const { P, G } = this, H = this.a.head, s = this.scale, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), w = this.feet; let lo = 0; const off = [0, 0], base = this.pos.y;
    for (let i = 0; i < 2; i++) { const f = i ? 20 : 16, x = P[f * 3] * s, z = P[f * 3 + 2] * s, wx = this.pos.x + x * cy + z * sy, wz = this.pos.z - x * sy + z * cy; off[i] = clamp((ground(wx, wz, base) - base) / s, -.38, .38) * w; }
    for (let i = 0; i < 2; i++) this.footOff[i] = damp(this.footOff[i], off[i], 16, dt); lo = Math.min(0, this.footOff[0], this.footOff[1]); this.hipDrop = damp(this.hipDrop, -lo, 12, dt);
    for (let i = 0; i < 2; i++) { const t = i ? 18 : 14, f = t + 2, b = t + 3, ty = P[f * 3 + 1] + this.hipDrop + this.footOff[i]; const fx = P[f * 3], fz = P[f * 3 + 2]; if (Math.abs(ty - P[f * 3 + 1]) > .002) { rv(v0, G, t * 4, 0, 0, 1); const bx = v0[0], by = v0[1], bz = v0[2]; this.reach(t, t + 1, f, fx, ty, fz, bx, by * .3, bz); rv(v0, G, f * 4, H[b * 3] - H[f * 3], H[b * 3 + 1] - H[f * 3 + 1], H[b * 3 + 2] - H[f * 3 + 2]); P[b * 3] = P[f * 3] + v0[0]; P[b * 3 + 1] = P[f * 3 + 1] + v0[1]; P[b * 3 + 2] = P[f * 3 + 2] + v0[2]; } }
  }
  /** second hand on the handle of the right-hand weapon */
  leftHand() { const { G, P } = this, s = this.lh, h = 13; rv(v0, G, h * 4, s.x, s.y, s.z); const tx = P[h * 3] + v0[0], ty = P[h * 3 + 1] + v0[1], tz = P[h * 3 + 2] + v0[2]; rv(v0, G, 12, .55, -.75, -.35); this.reach(7, 8, 9, tx, ty, tz, v0[0], v0[1], v0[2], this.lhW); // orientation: mirror of the right hand around the handle
    qm(tq, 0, G, h * 4, s.q, 0); nl(G, 36, G, 36, tq, 0, this.lhW); }
  /** world position of a bone, with a local offset */
  at(b, out = V(), x = 0, y = 0, z = 0) { const i = typeof b === 'string' ? this.a.bones.indexOf(b) : b; rv(v0, this.G, i * 4, x, y, z); return out.set(this.P[i * 3] + v0[0], this.P[i * 3 + 1] + v0[1], this.P[i * 3 + 2] + v0[2]).applyMatrix4(this.obj.matrix); }
  dir(b, out = V(), x = 0, y = 0, z = 1) { const i = typeof b === 'string' ? this.a.bones.indexOf(b) : b; rv(v0, this.G, i * 4, x, y, z); return out.set(v0[0], v0[1], v0[2]).transformDirection(this.obj.matrix); }
  /** hang an object on a bone; off = position in the bone's T-pose frame, rot = quaternion */
  attach(o, bone, off = [0, 0, 0], rot = null, scale = 1) { const t = { o, b: typeof bone === 'string' ? this.a.bones.indexOf(bone) : bone, off, rot: rot || new THREE.Quaternion(), sc: scale }; o.matrixAutoUpdate = false; if (!o.parent) this.g.scene.add(o); this.att.push(t); return t; }
  detach(t) { const i = this.att.indexOf(t); if (i >= 0) this.att.splice(i, 1); t.o.parent?.remove(t.o); }
  seat(t) { const b = t.b; rv(v0, this.G, b * 4, t.off[0], t.off[1], t.off[2]); _q.set(this.G[b * 4], this.G[b * 4 + 1], this.G[b * 4 + 2], this.G[b * 4 + 3]).multiply(t.rot); _p.set(this.P[b * 3] + v0[0], this.P[b * 3 + 1] + v0[1], this.P[b * 3 + 2] + v0[2]); _s.setScalar(t.sc); t.o.matrix.compose(_p, _q, _s).premultiply(this.obj.matrix); t.o.matrixWorldNeedsUpdate = true; }
  flinch(x, y, z) { this.kickV[0] += x; this.kickV[1] += y; this.kickV[2] += z; }
  show(v) { if (v === this.vis) return; this.vis = v; this.obj.visible = v; for (const c of this.clothes) c.mesh.visible = v; for (const a of this.att) a.o.visible = v && a.hide !== true; }
  reset() { for (const c of this.clothes) c.reset(); }
}
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = V(), _s = V();

/** a sheet of cloth hanging from the shoulders: verlet points in world space with body spheres to stay off */
export class Cloth {
  constructor(rig, c, o = {}) {
    this.r = rig; const n = c.rows * c.cols; this.R = c.rows; this.C = c.cols; this.rest = c.p; this.n = n; this.bone = rig.a.bones.indexOf(c.bone || 'spine_03'); this.x = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.stiff = o.stiff ?? 3; this.first = true; this.wind = o.wind ?? 1;
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.uv), 2)); const I = []; for (let r = 0; r < c.rows - 1; r++) for (let k = 0; k < c.cols - 1; k++) { const a = r * c.cols + k; I.push(a, a + 1, a + c.cols + 1, a, a + c.cols + 1, a + c.cols); } g.setIndex(I); g.boundingSphere = new THREE.Sphere(V(), 1e6);
    this.mat = charMat(rig.a.tex, { ...o, alpha: o.alpha || rig.a.alpha, double: true }); this.mat.uniforms.uHit = rig.mat.uniforms.uHit; this.mat.uniforms.uFade = rig.mat.uniforms.uFade; this.mat.uniforms.uDis = rig.mat.uniforms.uDis; for (const k of ['uDisC', 'uSpir', 'uSpirC']) this.mat.uniforms[k] = rig.mat.uniforms[k]; this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; caster(this.mesh, true, false); if (o.mirror) this.mesh.layers.enable(3); rig.g.scene.add(this.mesh);
    this.len = []; const P = i => [c.p[i * 3], c.p[i * 3 + 1], c.p[i * 3 + 2]], d = (a, b) => { const p = P(a), q = P(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }; const E = []; for (let r = 0; r < c.rows; r++) for (let k = 0; k < c.cols; k++) { const a = r * c.cols + k; if (r) E.push([a - c.cols, a, d(a - c.cols, a), 1]); if (k && r) E.push([a - 1, a, d(a - 1, a), .8]); if (k && r) E.push([a - c.cols - 1, a, d(a - c.cols - 1, a), .35]); if (r > 1) E.push([a - 2 * c.cols, a, d(a - 2 * c.cols, a), .12]); } this.E = E; this.lra = new Float32Array(n); for (let i = c.cols; i < n; i++) this.lra[i] = this.lra[i - c.cols] + d(i - c.cols, i); this.hold = c.hold || null; this.skirt = rig.a.meta.skirt; if (rig.a.meta.back) this.back = rig.a.meta.back;
  }
  dispose() { this.r.g.scene.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); }
  reset() { this.first = true; }
  update(dt) {
    const { x, o, E, C, R, n } = this, r = this.r, s = r.scale, w = V(), H = r.a.head, b = this.bone; if (!r.vis) { this.first = true; return; }
    const pin = i => { r.at(b, w, this.rest[i * 3] - H[b * 3], this.rest[i * 3 + 1] - H[b * 3 + 1], this.rest[i * 3 + 2] - H[b * 3 + 2]); };
    if (this.first || dt > .2) { this.first = false; for (let i = 0; i < n; i++) { pin(i); x[i * 3] = o[i * 3] = w.x; x[i * 3 + 1] = o[i * 3 + 1] = w.y; x[i * 3 + 2] = o[i * 3 + 2] = w.z; } }
    pin(0); if (Math.hypot(w.x - x[0], w.y - x[1], w.z - x[2]) > 4 * s) { this.first = true; return this.update(dt); }
    const cm = r.calm = Math.max(0, (r.calm || 0) - dt), T = performance.now() * .001, h = Math.min(dt, .05), damp_ = Math.pow(cm > 0 ? .012 : .28, h), gy = -9.8 * h * h * (.55 + .45 * Math.min(s, 3)) * (cm > 0 ? 2.1 : 1), vm = 7.5 * h * s, wx = Math.sin(T * .9) * .8 + .45, wz = Math.cos(T * .7) * .7 + .2; const wk = this.wind * h * h * 1.5;
    for (let i = C; i < n; i++) { const a = i * 3, vx = (x[a] - o[a]) * damp_, vy = (x[a + 1] - o[a + 1]) * damp_, vz = (x[a + 2] - o[a + 2]) * damp_, vv = Math.hypot(vx, vy, vz), vk = vv > vm ? vm / vv : 1; o[a] = x[a]; o[a + 1] = x[a + 1]; o[a + 2] = x[a + 2]; const f = Math.sin(T * 3.1 + i * .7) * .7; x[a] += vx * vk + (wx + f) * wk; x[a + 1] += vy * vk + gy; x[a + 2] += vz * vk + (wz + f * .6) * wk; }
    for (let i = 0; i < C; i++) { pin(i); x[i * 3] = w.x; x[i * 3 + 1] = w.y; x[i * 3 + 2] = w.z; }
    // body: a plane behind the back, spheres for the legs
    const back = [3, 0].map((bn, k) => { const q = r.G, i = bn * 4; _q.set(q[i], q[i + 1], q[i + 2], q[i + 3]).premultiply(_q2.setFromEuler(r.obj.rotation)); const nrm = V(0, 0, -1).applyQuaternion(_q), up = V(0, 1, 0).applyQuaternion(_q), sd = V(1, 0, 0).applyQuaternion(_q), p = r.at(bn, V(), 0, 0, 0); const d = (this.back?.[k] ?? (k ? .185 : .200)) * s; return { n: nrm, u: up, s: sd, p, d, lo: (k ? (this.skirt ? -.55 : -.12) : -.10) * s, hi: (k ? .20 : .24) * s, w: .25 * s }; });
    const S = []; const add = (bn, rad, ox = 0, oy = 0, oz = 0) => { r.at(bn, w, ox, oy, oz); S.push(w.x, w.y, w.z, rad * s); }; const K = this.rad || 1; add(14, .125 * K, 0, -.18, 0); add(18, .125 * K, 0, -.18, 0); add(15, .105 * K, 0, -.05, -.0); add(19, .105 * K, 0, -.05, 0); add(15, .085 * K, 0, -.28, -.02); add(19, .085 * K, 0, -.28, -.02); const gyy = r.pos.y + .02 * s;
    for (let it = 0; it < this.stiff; it++) {
      for (const [a, c, l, k] of E) { const A = a * 3, B = c * 3, L = l * s; let dx = x[B] - x[A], dy = x[B + 1] - x[A + 1], dz = x[B + 2] - x[A + 2]; const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5, f = (d - L) / d * k; if (a < C) { x[B] -= dx * f; x[B + 1] -= dy * f; x[B + 2] -= dz * f; } else { const q = f * .5; x[A] += dx * q; x[A + 1] += dy * q; x[A + 2] += dz * q; x[B] -= dx * q; x[B + 1] -= dy * q; x[B + 2] -= dz * q; } }
      for (let i = C; i < n; i++) { const a = i * 3; for (let k = 0; k < S.length; k += 4) { const dx = x[a] - S[k], dy = x[a + 1] - S[k + 1], dz = x[a + 2] - S[k + 2], q = dx * dx + dy * dy + dz * dz, rr = S[k + 3]; if (q < rr * rr) { const d = Math.sqrt(q) || 1e-4, f = rr / d - 1; x[a] += dx * f; x[a + 1] += dy * f; x[a + 2] += dz * f; } } for (const b of back) { const dx = x[a] - b.p.x, dy = x[a + 1] - b.p.y, dz = x[a + 2] - b.p.z, u = dx * b.u.x + dy * b.u.y + dz * b.u.z; if (u < b.lo || u > b.hi) continue; let ex = 0; if (this.skirt && u < 0) ex = -u * .26; const sd = Math.abs(dx * b.s.x + dy * b.s.y + dz * b.s.z); if (sd > b.w) continue; const f = dx * b.n.x + dy * b.n.y + dz * b.n.z, dd = b.d * (1 - .35 * Math.pow(sd / b.w, 2)) + ex; if (f < dd) { const q = dd - f; x[a] += b.n.x * q; x[a + 1] += b.n.y * q; x[a + 2] += b.n.z * q; } } { const t = (i % C) * 3, ex = x[a] - x[t], ey = x[a + 1] - x[t + 1], ez = x[a + 2] - x[t + 2], q = Math.hypot(ex, ey, ez), m = this.lra[i] * s * 1.03; if (q > m) { const f = m / q; x[a] = x[t] + ex * f; x[a + 1] = x[t + 1] + ey * f; x[a + 2] = x[t + 2] + ez * f; } } if (x[a + 1] < gyy) { x[a + 1] = gyy; o[a] = lerp(o[a], x[a], .3); o[a + 2] = lerp(o[a + 2], x[a + 2], .3); } }
    }
    const pa = this.geo.attributes.position, na = this.geo.attributes.normal, p = pa.array, N = na.array; p.set(x); for (let q = 0; q < R; q++) for (let k = 0; k < C; k++) { const i = q * C + k, l = q * C + Math.max(k - 1, 0), rr = q * C + Math.min(k + 1, C - 1), u = Math.max(q - 1, 0) * C + k, d = Math.min(q + 1, R - 1) * C + k; const ax = x[rr * 3] - x[l * 3], ay = x[rr * 3 + 1] - x[l * 3 + 1], az = x[rr * 3 + 2] - x[l * 3 + 2], bx = x[d * 3] - x[u * 3], by = x[d * 3 + 1] - x[u * 3 + 1], bz = x[d * 3 + 2] - x[u * 3 + 2]; const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, m = 1 / (Math.hypot(nx, ny, nz) || 1); N[i * 3] = nx * m; N[i * 3 + 1] = ny * m; N[i * 3 + 2] = nz * m; }
    pa.needsUpdate = na.needsUpdate = true;
  }
}
