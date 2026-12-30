// Loads and owns the whole landscape: terrain, sky, places, plants, water, effects and collision.
import { THREE, V, getJSON, getTex, clamp, lerp, ss } from './core.js';
import { U, COMMON } from './mat.js';
import { Sky } from './sky.js';
import { Terrain, decodeHeight } from './terrain.js';
import { Grass } from './grass.js';
import { Water } from './water.js';
import { Flora, readMask } from './flora.js';
import { World } from './collide.js';
import { Kit, siteMaterials } from './build.js';
import { buildSites } from './sites.js';
import { Blade } from './blade.js';
import { Fx } from './fx.js';

const WALLS = ['wall1', 'wall2', 'wall3', 'wall4', 'rubble', 'floor1', 'floor2', 'roof', 'wood', 'cliff'];
export const ASSETS = ['assets/world/height.json', 'assets/world/macro.webp', 'assets/world/splat.webp', 'assets/world/light.webp', 'assets/tex/ground_l.webp', 'assets/tex/ground_n.webp', 'assets/tex/leaf_c.webp', 'assets/tex/leaf_n.webp', 'assets/tex/bark_c.webp', 'assets/tex/bark_n.webp', ...WALLS.flatMap(n => [`assets/tex/${n}_c.webp`, `assets/tex/${n}_n.webp`])];
const frame = () => new Promise(r => setTimeout(r, 0));
export class Stage {
  constructor(gfx) { this.g = gfx; this.time = 0; this.region = null; this.parts = {}; }
  async load(step = () => { }, opt = {}) {
    const g = this.g, T = (n, o) => getTex(`assets/tex/${n}.webp`, o), W = (n, o = {}) => getTex(`assets/world/${n}.webp`, { clamp: true, ...o }), tex = {};
    const skyP = (this.sky = new Sky(g)).loadSky(opt.region || 'r1');
    const [hj, macro, splat, light, groundL, groundN, leafC, leafN, barkC, barkN] = await Promise.all([getJSON('assets/world/height.json'), W('macro', { srgb: true }), W('splat'), W('light'), T('ground_l', { aniso: 8 }), T('ground_n'), T('leaf_c', { srgb: true, aniso: 4 }), T('leaf_n'), T('bark_c', { srgb: true }), T('bark_n'), skyP, ...WALLS.map(async n => { const [c, m] = await Promise.all([T(n + '_c', { srgb: true, half: true }), T(n + '_n', { half: true })]); tex[n] = { c, n: m }; })]);
    step('ground'); await frame(); const h = decodeHeight(hj); await frame(); this.ter = new Terrain(g, h, { macro, splat, light, groundL, groundN }); await frame();
    step('places'); this.col = new World(this.ter); this.kit = new Kit(g, this.col, this.ter, siteMaterials(n => tex[n])); this.spots = buildSites(this.kit); this.kit.pave(light); this.blade = new Blade(g, tex.cliff); await frame();
    step('plants'); this.grass = new Grass(g, this.ter); this.grass.flowers(leafC); this.water = new Water(g, this.ter); await frame();
    const mask = readMask(splat, light); mask.clear = (x, z) => this.kit.clear(x, z); this.flora = new Flora(g, this.ter, { leafC, leafN, barkC, barkN, cliffC: tex.cliff.c, cliffN: tex.cliff.n }, mask); for (const s of this.flora.solids) this.col.cyl(s.x, s.z, s.r, s.y - 2, s.y + s.h, { f: 1 }); g.onfar = c => this.flora.shadowFar(c); await frame();
    this.worldObjs = g.scene.children.filter(o => o !== g.cam && o !== this.sky.mesh && !this.sky.keep?.includes(o)); this.fx = new Fx(g); this.fx.fires = this.kit.fires; { const n = g.scene.children.length; this.extras(); this.worldObjs.push(...g.scene.children.slice(n)); } this.col.water = (x, z) => this.water.levelAt(x, z); this.tex = tex; return this;
  }
  /** glowing portal films and window light */
  extras() {
    const add = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide };
    this.portals = this.kit.portals.map(p => { const u = { ...U, uK: { value: 0 } }; const m = new THREE.Mesh(new THREE.CircleGeometry(p.r, 48), new THREE.ShaderMaterial({ ...add, uniforms: u, vertexShader: 'varying vec2 q; uniform float uK; void main(){ q=position.xy; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', fragmentShader: `${COMMON} varying vec2 q; uniform float uK; float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); } void main(){ float r=length(q)/${p.r.toFixed(2)}; float a=atan(q.y,q.x); float s=vn(vec2(a*2.+r*6.-uTime*.7,r*5.-uTime*.9))*.6+vn(vec2(a*5.-r*9.+uTime,r*9.))*.4; vec3 c=mix(vec3(1.,.62,.22),vec3(1.,.9,.7),s*s)*(.25+1.6*pow(s,2.)+1.8*smoothstep(.75,1.,r)); gl_FragColor=vec4(c*uK*smoothstep(1.,.97,r),0.); }` })); m.position.copy(p.p); m.rotation.y = p.yaw; m.renderOrder = 75; m.visible = false; m.updateMatrix(); this.g.scene.add(m); return { ...p, m, u, on: 0, k: 0 }; });
    for (const b of this.kit.beams) { const d = b.b.clone().sub(b.a), L = d.length(); const geo = new THREE.CylinderGeometry(b.r0, b.r1, L, 40, 1, true); geo.translate(0, -L / 2, 0); const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...add, uniforms: { ...U, uC: { value: new THREE.Color(b.col).multiplyScalar(b.k) } }, vertexShader: 'varying vec2 u; varying vec3 n,w; void main(){ u=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; n=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `uniform vec3 uC; uniform float uTime; varying vec2 u; varying vec3 n,w; void main(){ vec3 v=normalize(cameraPosition-w); float f=pow(abs(dot(n,v)),2.); float a=u.x*6.2831853*3.; float ray=.55+.45*sin(a*5.+uTime*.1)*sin(a*2.3-uTime*.07); gl_FragColor=vec4(uC*f*ray*pow(u.y,1.2)*.4,0.); }` })); m.position.copy(b.a); m.quaternion.setFromUnitVectors(V(0, -1, 0), d.normalize()); m.renderOrder = 74; m.frustumCulled = false; this.g.scene.add(m); (this.windowLight ||= []).push(m); }
  }
  /** another picture quality in the middle of play */
  refit() { this.grass.refit(); this.fx.motes.set(this.fx.motes.kind || 'gold', this.g.q.grass); }
  /** region at a world position; the citadel wins, then the outer lands */
  regionAt(x, z) { const d = Math.hypot(x, z + 40); if (d < 205) return 'r5'; const n = Math.sin(x * .013) * 26 + Math.sin(z * .017 + 1) * 22; if (z < -345 + n * .4 && Math.abs(x) < 470 + n) return 'r4'; if (x < -262 + n * .5 && z < 300 + n) return 'r2'; if (x > 262 - n * .5 && z < 300 + n) return 'r3'; if (z < -345) return 'r4'; return 'r1'; }
  async setRegion(id, secs = 6) { if (this.region === id) return; this.region = id; this.fx.motes.set(MOTE[id], this.g.q.grass); this.grass.setRegion(id); await this.sky.set(id, secs); }
  update(dt, time, focus = this.g.focus, active) {
    const g = this.g, c = g.cam; this.time = time; U.uTime.value = time; if (this.void) { this.sky.update(dt); this.vd.update(dt, time, focus); this.fx.update(dt, time, c, focus); const F = this.sky.fill; U.uFill.value.set(F.x, F.y, F.z, 1); return; } this.ter.update(c); this.kit.update(c); this.blade.update(c, dt, time); this.grass.update(c); this.flora.update(c, dt, time); this.water.update(c, dt, time); this.sky.update(dt); this.fx.update(dt, time, c, focus);
    let am = 1, fl = 1; const un = this.un ||= V(), u1 = this.u1 ||= V(); u1.set(0, 0, 0); for (const [x, z, hx, hz, a, f, u] of ZONES) { const k = 1 - ss(.82, 1.15, Math.max(Math.abs(focus.x - x) / hx, Math.abs(focus.z - z) / hz)); if (k > 0 && this.region !== 'rv') { am = Math.max(am, lerp(1, a, k)); fl = Math.max(fl, lerp(1, f, k)); if (u) u1.set(...u).multiplyScalar(k); } } const e = 1 - Math.exp(-dt * 1.6); this.zA = lerp(this.zA ?? am, am, e); this.zF = lerp(this.zF ?? fl, fl, e); U.uUnder.value.copy(un.lerp(u1, e)); const F = this.sky.fill; U.uFill.value.set(F.x * this.zF, F.y * this.zF, F.z * this.zF, this.zA);
    for (const p of this.portals) { p.k = lerp(p.k, p.on, 1 - Math.exp(-dt * 2)); p.u.uK.value = p.k; p.m.visible = p.k > .01; }
  }
}
// places that need more light than the open land gives: x, z, half sizes, ambient, fill on people
const ZONES = [[0, 246, 40, 40, 1.75, 1.9], [-600, -171, 26, 46, 2.3, 1.7], [78, 540, 14, 22, 1.25, 1.5], [200, -560, 40, 40, 1.15, 1.25], [628, 121, 18, 18, 1.2, 1.5], [440, -140, 60, 60, 1.1, 1.3], [606, -176, 60, 60, 1.25, 1.7, [1.5, .52, .14]]];
export const MOTE = { r1: 'gold', r2: 'firefly', r3: 'ember', r4: 'snow', r5: 'bless', rv: 'star' };
