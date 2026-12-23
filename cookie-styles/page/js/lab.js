// The style lab: Foxy in different looks, standing in the real world of the game.
import * as T from './vendor/three.js';
import { Engine } from './gfx/engine.js';
import { Assets } from './gfx/assets.js';
import { Stage } from './view/stage.js';
import { Show } from './view/show.js';
import { Game } from './sim/game.js';
import { MAPS } from './data/levels.js';
import { MOBS } from './data/mobs.js';
import { HERO_IDS } from './data/heroes.js';
import { LIGHT } from './gfx/shaders.js';
import { clamp, damp } from './core/util.js';

// cell: size of one frame; foot: where the feet are in it (0..1 from the left / top); unit: height of the figure in one frame; bow: where arrows leave
const flat = { cols: 6, rows: 5, cell: [600, 580], foot: [0.4167, 0.941], tall: 0.885, bow: [0.8, 0.585], kind: '2d' };
const turn = { cols: 4, rows: 4, cell: [512, 512], foot: [0.5, 0.79], tall: 0.62, kind: '3d', bow: [0.8, 0.5] };
export const STYLES = {
  comic: { ...flat, n: 'קומיקס', fps: 9 }, anime: { ...flat, n: 'אנימה', fps: 9 }, story: { ...flat, n: 'ספר ציורים', fps: 7, k: 1.32 }, paper: { ...flat, n: 'גזירי נייר', fps: 7, foot: [0.4167, 0.953] },
  pixel: { ...flat, n: 'פיקסלים', fps: 7, px: 1, cell: [95, 92] }, toon: { ...turn, n: 'סרט אנימציה', foot: [0.5, 0.836], tall: 0.7 }, real: { ...turn, n: 'ריאליסטי', foot: [0.5, 0.848], tall: 0.68, k: 1.25 }, now: { n: 'עכשיו במשחק' },
};
export const HEIGHT = 1.12;

const VS = `
uniform vec3 uFoot,uRight,uUpT,uUpZ,uNear; uniform vec4 uCell; uniform vec2 uSize,uFootUV,uSq; uniform float uFlip; uniform vec3 uCam; varying vec2 vUv; varying vec3 vP;
void main(){ vec2 q=position.xy; vec2 d=vec2((q.x-uFootUV.x)*uFlip,uFootUV.y-q.y)*uSize*uSq; vUv=uCell.xy+vec2(q.x,q.y)*uCell.zw;
 vec3 A=uFoot+uRight*d.x+uUpT*d.y, B=uFoot+uRight*d.x+(d.y>0.?uUpZ*d.y:uNear*(-d.y*1.4))+vec3(0.,.03,0.); vP=A; // toes lie on the ground in front of the figure, not under it
 vec4 a=projectionMatrix*viewMatrix*vec4(A,1.), b=projectionMatrix*viewMatrix*vec4(B,1.); a.z=(b.z/b.w-.0006)*a.w; gl_Position=a; }`.replace('uniform vec3 uCam; varying', 'varying').replace(/varying/g, 'out');
const TEX = `
uniform sampler2D uTex; uniform vec2 uTexS; uniform float uPx; in vec2 vUv; in vec3 vP;
vec4 look(){ if(uPx<.5)return texture(uTex,vUv); vec2 p=vUv*uTexS,f=fwidth(p),i=floor(p+.5); p=i+clamp((p-i)/max(f,1e-4),-.5,.5); return texture(uTex,p/uTexS); }`;
const FS = `precision highp float; ${LIGHT} ${TEX} layout(location=0) out vec4 oC; uniform vec3 uFoot; uniform vec4 uTint; uniform float uK;
void main(){ vec4 t=look(); if(t.a<.02)discard; vec3 c=pow(t.rgb,vec3(2.2)); float sh=shadowAt(uFoot+vec3(uSun.x*.5,.55,uSun.z*.5),vec3(0.,1.,0.));
 vec3 L=mix(vec3(.50,.55,.78),vec3(1.05,1.02,.97),sh); float up=clamp((vP.y-uFoot.y)*1.1,0.,1.); L*=mix(vec3(.80,.86,.80),vec3(1.),smoothstep(0.,.45,up)); // the meadow gives a little shade to the feet
 vec3 lamp=vec3(0.); for(int i=0;i<4;i++){vec4 Q=uLamp[i]; if(Q.w<=0.)continue; float q=length(Q.xyz-vP)/Q.w; float a=max(0.,1.-q*q); lamp+=uLampC[i]*a*a*.4;}
 c=c*(L*uK+lamp); c=mix(c,uTint.rgb,uTint.a); c=haze(c,vP);
#ifdef EDGE
 if(t.a>=.9)discard; oC=vec4(c*t.a,t.a);
#else
 if(t.a<.9)discard; oC=vec4(c,length(vP-uCam)*.02);
#endif
}`;
const SFS = `precision highp float; ${TEX} layout(location=0) out vec4 oC; void main(){ if(look().a<.5)discard; oC=vec4(1.); }`;

const quad = (() => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]); return g; })();
const u = (value) => ({ value }), cache = new Map();
export async function sheet(e, id, lite) {
  const key = id + (lite ? '-' : ''); let p = cache.get(key); if (p) return p;
  p = (async () => { const im = new Image(); im.src = new URL(`../spr/${id}.webp`, import.meta.url).href; await im.decode(); let src = im; if (lite && !STYLES[id].px) { src = document.createElement('canvas'); src.width = im.width >> 1; src.height = im.height >> 1; const x = src.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, src.width, src.height); } const t = new (Object.getPrototypeOf(T.DataTexture))(src); t.flipY = false; t.colorSpace = T.NoColorSpace; t.generateMipmaps = !STYLES[id].px; t.minFilter = STYLES[id].px ? T.LinearFilter : T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; e.r.initTexture(t); return t; })(); cache.set(key, p); return p;
}
export function drop(key) { const p = cache.get(key); if (p) { cache.delete(key); p.then((t) => t.dispose()); } }

export class Sprite {
  constructor(e, id, tex) {
    this.e = e; this.S = STYLES[id]; this.id = id; const S = this.S; this.un = { ...e.U, uTex: u(tex), uTexS: u(new T.Vector2(S.cell[0] * S.cols, S.cell[1] * S.rows)), uPx: u(S.px || 0), uFoot: u(new T.Vector3()), uRight: u(new T.Vector3()), uUpT: u(new T.Vector3()), uUpZ: u(new T.Vector3()), uNear: u(new T.Vector3()), uCell: u(new T.Vector4()), uSize: u(new T.Vector2()), uFootUV: u(new T.Vector2(...S.foot)), uSq: u(new T.Vector2(1, 1)), uFlip: u(1), uTint: u(new T.Vector4(1, 1, 1, 0)), uK: u(S.k || 1.14) };
    const over = { transparent: true, depthWrite: false, defines: { EDGE: 1 }, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };
    this.m = new T.Mesh(quad, e.mat('sprite', VS, FS, this.un, { side: T.DoubleSide })); this.m2 = new T.Mesh(quad, e.mat('spriteE', VS, FS, this.un, over)); this.m.frustumCulled = this.m2.frustumCulled = false; this.m2.renderOrder = 4; this.sun = { ...this.un, uRight: u(new T.Vector3()), uUpT: u(new T.Vector3()), uUpZ: u(new T.Vector3()), uNear: u(new T.Vector3()) }; this.sh = new T.Mesh(quad, e.mat('spriteS', VS, SFS, this.sun, { side: T.DoubleSide, colorWrite: false })); this.sh.frustumCulled = false; e.scene.add(this.m, this.m2); e.shadowScene.add(this.sh); this.t = Math.random() * 4; this.flip = 1; this.d = 0;
  }
  free() { this.e.scene.remove(this.m, this.m2); this.e.shadowScene.remove(this.sh); }
  // which frame, then where. h: the hero, cam: the eye
  show(h, x, y, z, yaw, sx, sy, flash, cam, dt, clock) {
    const S = this.S, U = this.un; this.t += dt; const a = h.lastAtk ? clock - h.lastAtk : 9, rate = Math.min(1.2, h.kit.rate * (h.b?.rate || 1)), wind = h.cd > 0 && a < 3 ? clamp(1 - h.cd / Math.min(0.42, 0.55 / rate)) : 0; let f = 0, rel = yaw - cam.yaw; const face = Math.sin(rel);
    if (S.kind === '2d') { if (face > 0.12) this.flip = 1; else if (face < -0.12) this.flip = -1; if (a < 0.07) f = 26; else if (a < 0.14) f = 27; else if (a < 0.2) f = 28; else if (wind > 0) f = 22 + Math.min(3, Math.floor(wind * 4)); else { const b = this.t % 3.7; f = b < 0.06 || (b > 0.13 && b < 0.18) ? 20 : b < 0.14 ? 21 : Math.floor(this.t * S.fps) % 20; } }
    else { const st = Math.round((rel * 180) / Math.PI / 45 - 2), k = ((st % 8) + 8) % 8; f = k + (wind > 0.25 ? 8 : 0); const br = Math.sin(this.t * 2.2) * 0.012; sy *= 1 + br; sx *= 1 - br * 0.6; if (a < 0.2) { const q = 1 - a / 0.2; sx *= 1 + q * 0.05; sy *= 1 - q * 0.05; } }
    U.uCell.value.set((f % S.cols) / S.cols, Math.floor(f / S.cols) / S.rows, 1 / S.cols, 1 / S.rows); const H = (HEIGHT * (S.big || 1)) / S.tall; U.uSize.value.set((H * S.cell[0]) / S.cell[1], H); U.uSq.value.set(sx, sy); U.uFlip.value = this.flip; U.uFoot.value.set(x, y, z); U.uTint.value.w = clamp(flash) * 0.8;
    const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), p = cam.pitch, lean = 0.86, cp = Math.cos(p * lean), sp = Math.sin(p * lean); U.uRight.value.set(c, 0, -s); U.uUpT.value.set(-s * sp, cp, -c * sp); U.uUpZ.value.set(-s * sp * 0.25, 1, -c * sp * 0.25).multiplyScalar(0.8); U.uNear.value.set(s, 0, c);
    const sun = this.e.U.uSun.value, l = Math.hypot(sun.x, sun.z) || 1; let rx = sun.z / l, rz = -sun.x / l; if (rx * c - rz * s < 0) { rx = -rx; rz = -rz; } this.sun.uRight.value.set(rx, 0, rz); this.sun.uUpT.value.set(0, 1, 0); this.sun.uUpZ.value.set(0, 1, 0);
    // the bow, in the world
    const bx = (S.kind === '2d' ? (S.bow[0] - S.foot[0]) * this.flip : Math.sin(rel) * 0.3) * U.uSize.value.x, by = (S.foot[1] - S.bow[1]) * H; return [x + c * bx + U.uUpT.value.x * by, y + U.uUpT.value.y * by, z - s * bx + U.uUpT.value.z * by];
  }
}

// ---- the hero of the game, drawn by a sprite: the game poses it, moves it and gives it its shadow and ring, only the last step (drawing the clay model) is replaced
const hero0 = Show.prototype.hero, muzzle0 = Show.prototype._muzzle;
Show.prototype._muzzle = function (b, M) { if (b.at) { M.mz = [b.at]; return; } muzzle0.call(this, b, M); };
Show.prototype.hero = function (h, dt, gdt, clone) {
  const sp = h.sprite; if (!sp) return hero0.call(this, h, dt, gdt, clone); const own = Object.hasOwn(this, 'b') ? this.b : null, get = Show.prototype.b;
  this.b = (...q) => { const b = get.apply(this, q); if (!b) return b; const M = this.st(h), F = b.fx; let sx = 1 - (M.sq || 0) * 0.6, sy = 1 + (M.sq || 0); const age = this.t - M.t0 - 0.26; if (age > 0 && age < 0.5) { const k = Math.exp(-age * 9) * Math.cos(age * 26); sy -= k * 0.3; sx += k * 0.2; } return { pose: b.pose, v: b.v, fx: F, at: [0, 0, 0], add(x, y, z, yaw, s, a1, a2, star) { void a1; void a2; void star; this.at = sp.show(h, x, y + 0.02, z, h.look2 ?? yaw, sx, sy, F.flash, sp.cam, dt, h.kit ? sp.clock() : 0); } }; };
  sp.cam = this.cam; sp.clock = () => this.g.t; try { hero0.call(this, h, dt, gdt, clone); } finally { if (own) this.b = own; else delete this.b; } const M = this.st(h); M.top = this.y(h.x, h.z) + HEIGHT * 0.95;
};

export class Lab {
  constructor(canvas) {
    const e = (this.e = new Engine(canvas)), q = new URLSearchParams(location.search), px = screen.width * screen.height, mem = navigator.deviceMemory || 8; this.A = new Assets(e); e.setQuality(q.has('q') ? +q.get('q') : (px < 300000 && navigator.maxTouchPoints) || mem < 4 ? 1 : 2);
    this.stage = new Stage({ eng: e, assets: this.A }); this.stage.numbers = false; this.stage.on.event = () => {}; this.A.all = async () => {}; this.view = 'mid'; this.row = []; this.main = null; this.id = null;
  }
  async open(step) {
    const pool = ['slime', 'snail', 'goblin', 'hedgehog', 'shroom', 'blobert'].filter((i) => MOBS[i]); let k = 0;
    const g = (this.g = new Game({ mode: 'demo', map: MAPS[0], seed: 5, world: 0, deck: HERO_IDS, gold: 1e9, lives: 999, wait: 0, waves: (n) => ({ w: n, groups: [0, 1, 2].map((i) => ({ type: pool[k++ % pool.length], n: 5, gap: 1.9, hp: 1.5, delay: i * 8, bounty: 0 })), purse: 0 }) }));
    await this.stage.open({ game: g, w: 0, seed: +(new URLSearchParams(location.search).get('seed') || 2), heroes: ['foxy'], mobs: pool, mute: true }, step); this.main = g.place('foxy', 3, 1) || g.place('foxy', 8, 5); g.startWave(); for (let i = 0; i < 60 * 7; i++) g.step(); g.ev.length = 0; this.stage.V.st(this.main).t0 = -9; this.stage.V.st(this.main).land = 1;
  }
  tick(dt) { const g = this.g; g.lives = g.maxLives; g.gold = 1e9; if (g.phase === 'over') g.phase = 'build'; if (g.phase === 'build') g.startWave(); this.stage.frame(dt); }
  async pick(id) { const my = (this.job = (this.job || 0) + 1), old = this.id, t = id === 'now' ? null : await sheet(this.e, id); if (my !== this.job) return; const h = this.main; h.sprite?.free(); h.sprite = t ? new Sprite(this.e, id, t) : null; this.id = id; this.stage.V.st(h).flash = 0.6; this.stage.V.st(h).sq = -0.16; if (old && old !== id) drop(old); }
  // everybody next to each other
  async line(ids) {
    const T0 = await Promise.all(ids.map((i) => (i === 'now' ? null : sheet(this.e, i, true)))), g = this.g; this.unline(); this.main.x0 ??= [this.main.x, this.main.z]; this.main.x = 60; this.main.sprite && (this.main.sprite.m.visible = this.main.sprite.m2.visible = this.main.sprite.sh.visible = false);
    ids.forEach((id, i) => { const h = Object.assign(Object.create(Object.getPrototypeOf(this.main)), this.main, { uid: 900 + i, lastAtk: 0, cd: 0, beams: [], S: {}, kit: { ...this.main.kit, range: 0, atk: 'none' }, sprite: T0[i] ? new Sprite(this.e, id, T0[i]) : null, style: id }); this.row.push(h); g.heroes.push(h); const M = this.stage.V.st(h); M.t0 = -9; M.land = 1; }); this.place();
  }
  place() { const n = this.row.length, two = this.e.w < this.e.h_ * 1.1; this.row.forEach((h, i) => { const per = two ? Math.ceil(n / 2) : n, r = Math.floor(i / per), c = i % per, m = Math.min(per, n - r * per); h.x = ((m - 1) / 2 - c) * (two ? 1.2 : 1.14) + (two ? 0.1 : 0.57); h.z = 3.1 + (two ? r * 1.6 - 0.25 : 0); h.look2 = STYLES[h.style].kind === '3d' ? 1.5 : 0.8; h.yaw = 0.5; }); }
  unline() { const g = this.g; for (const h of this.row) { h.sprite?.free(); this.stage.V.M.delete(h); } g.heroes = g.heroes.filter((h) => !this.row.includes(h)); this.row = []; if (this.main.x0) { [this.main.x, this.main.z] = this.main.x0; } const s = this.main.sprite; if (s) s.m.visible = s.m2.visible = s.sh.visible = true; }
}
