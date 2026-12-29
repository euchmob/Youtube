// The run: waves of enemies, the cherry blade, health, breath, pickups, sparks and the numbers on screen.
{
  const $ = id => document.getElementById(id), V3 = (x, y, z) => new THREE.Vector3(x, y, z), { clamp, lerp, smooth } = G, R = Math.random, TAU = Math.PI * 2;
  const turn = d => Math.atan2(Math.sin(d), Math.cos(d));
  const E = [], food = [], BREATH = 14;
  const BLADE = { every: .74, reach: 4.1, half: 1.08, dmg: 10, wave: 0 };   // filled in from arms.js as the blade grows
  const F = G.fight = { on: false, over: false, E, food, T: 0, hp: 100, kills: 0, air: BREATH, shake: 0, swing: null, blade: BLADE, best: 0 };
  try { F.best = +localStorage.getItem('emek-best') || 0; } catch {}
  let cd = 0, combo = 0, comboT = 0, spawnT = 0, bossT = 0, safe = 0, sinceFood = 0, intro = 0, drown = 0, eliteT = 0;

  // ---------- slash ribbon ----------
  let ribbon, RU;
  const buildRibbon = scene => {
    const n = 44, m = 4, p = [], ix = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) p.push(i / n * 2 - 1, j / m * 2 - 1, 0);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    RU = { uAt: { value: V3(0, 0, 0) }, uSl: { value: new THREE.Vector4() }, uSp: { value: new THREE.Vector4() } };   // uSl: yaw, tilt, half angle, radius; uSp: time, direction, width, -
    ribbon = new THREE.Mesh(g, G.mat(`uniform vec3 uAt; uniform vec4 uSl,uSp; varying vec2 vP; varying vec3 vW; void main(){
        vP=position.xy; float a=position.x*uSl.z, h=uSp.z*pow(max(cos(position.x*1.56),0.),.8); vec3 l=vec3(sin(a)*uSl.w,position.y*h+(.5-position.x*position.x)*uSp.w,-cos(a)*uSl.w);
        float c=cos(uSl.y),s=sin(uSl.y); l.xy=vec2(c*l.x-s*l.y,s*l.x+c*l.y); c=cos(uSl.x); s=sin(uSl.x); vW=uAt+vec3(c*l.x+s*l.z,l.y,-s*l.x+c*l.z); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      `uniform vec4 uSp; varying vec2 vP; varying vec3 vW; void main(){
        float u=vP.x*uSp.y*.5+.5, p=smoothstep(-.02,.11,uSp.x)*1.7, w=abs(vP.y);
        float br=texture2D(uNoise,vec2(u*.55-uSp.x*.6,vP.y*.9)).b, f=p-w*w*.22, tr=smoothstep(p-1.7,p-.25,u)*smoothstep(f,f-.03,u);
        float a=tr*smoothstep(1.,.55,w+(1.-tr)*.45+(br-.5)*.7)*(1.-smoothstep(.12,.33,uSp.x+(br-.5)*.14));
        vec3 c=mix(vec3(1.,.50,.74),vec3(1.,.97,.99),smoothstep(.75,.15,w+(br-.5)*.3)); if(a<.01) discard; gl_FragColor=vec4(c,a*.94); }`,
      { uniforms: RU, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    ribbon.frustumCulled = false; ribbon.renderOrder = 8; ribbon.visible = false; scene.add(ribbon);
  };

  // ---------- petals, smoke, sparks ----------
  const MAX = 340, bits = []; let bg, bA, bB, bm;
  const buildBits = scene => {
    bg = new THREE.InstancedBufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); bg.setIndex([0, 1, 2, 0, 2, 3]);
    bA = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); bB = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); bg.setAttribute('aA', bA); bg.setAttribute('aB', bB); bg.instanceCount = 0;
    bm = new THREE.Mesh(bg, G.mat(`attribute vec4 aA,aB; varying vec2 vP; varying vec4 vB; varying vec3 vW; void main(){ vP=position.xy; vB=aB; float a=aB.y; mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a)); vec2 q=position.xy; if(aB.x<.5) q.y*=.62; vW=aA.xyz; vec4 mv=viewMatrix*vec4(aA.xyz,1.); q*=smoothstep(.35,aB.x>1.5?.9:2.2,-mv.z); mv.xy+=m*q*aA.w; gl_Position=projectionMatrix*mv; }`,
      `varying vec2 vP; varying vec4 vB; varying vec3 vW; void main(){ float r=length(vP); vec3 c; float a=1.;
        if(vB.x<.5){ if(r>1.) discard; c=mix(vec3(1.,.66,.80),vec3(1.,.92,.95),vB.w)*mix(uAmbCol,uSunCol,.8)*1.05; a=min(1.,vB.z*4.); }
        else if(vB.x<1.5){ float q=texture2D(uNoise,vP*.16+vB.w).r; float d=r+(q-.5)*1.1+(1.-vB.z)*.5; if(d>.86) discard; c=mix(vec3(.30,.20,.50),vec3(.56,.38,.80),smoothstep(-.5,.6,vP.y-vP.x*.4+(q-.5))); a=min(1.,vB.z*2.2)*.85; }
        else { float s=max(0.,1.-abs(vP.x)*5.*(.3+r))+max(0.,1.-abs(vP.y)*5.*(.3+r)); s*=smoothstep(1.,.2,r); if(s<.05) discard; c=vec3(1.,.96,.90); a=min(1.,s)*vB.z; }
        gl_FragColor=vec4(fogged(c,vW),a); }`, { transparent: true, depthWrite: false }));
    bm.frustumCulled = false; bm.renderOrder = 7; scene.add(bm);
  };
  const bit = (kind, x, y, z, vx, vy, vz, size, life) => { if (bits.length < MAX) bits.push({ kind, x, y, z, vx, vy, vz, size, life, t: 0, rot: R() * TAU, spin: (R() - .5) * 9, seed: R() }); };
  const burst = (x, y, z, n, dx, dz, k = 1) => { for (let i = 0; i < n; i++) { const a = R() * TAU, s = (1 + R() * 3.2) * k; bit(0, x, y, z, Math.cos(a) * s + dx * 3.2, .8 + R() * 3.4, Math.sin(a) * s + dz * 3.2, .045 + R() * .045, .7 + R() * .8); } };
  const smoke = (x, y, z, n, k = 1) => { for (let i = 0; i < n; i++) { const a = R() * TAU; bit(1, x + Math.cos(a) * .3 * k, y + R() * .6 * k, z + Math.sin(a) * .3 * k, Math.cos(a) * 1.1 * k, .5 + R() * .9, Math.sin(a) * 1.1 * k, (.26 + R() * .26) * k, .55 + R() * .4); } };
  const stepBits = dt => {
    for (let i = bits.length; i--;) { const b = bits[i]; b.t += dt; if (b.t > b.life) { bits[i] = bits[bits.length - 1]; bits.pop(); continue; } const f = Math.exp(-dt * (b.kind ? 2.4 : 2)); b.vx *= f; b.vz *= f; if (!b.kind) { b.vy -= 5.2 * dt; b.vy = Math.max(b.vy, -1.1); b.vx += Math.sin(b.t * 7 + b.seed * 9) * dt * 5; } else b.vy *= f; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.rot += b.spin * dt; }
    bits.forEach((b, i) => { const o = i * 4, k = 1 - b.t / b.life; bA.array[o] = b.x; bA.array[o + 1] = b.y; bA.array[o + 2] = b.z; bA.array[o + 3] = b.size * (b.kind === 1 ? 1.5 - .5 * k : 1); bB.array[o] = b.kind; bB.array[o + 1] = b.kind ? b.seed * 6 : b.rot; bB.array[o + 2] = k; bB.array[o + 3] = b.seed; });
    bg.instanceCount = bits.length; bm.visible = bits.length > 0; if (bits.length) for (const a of [bA, bB]) { a.clearUpdateRanges(); a.addUpdateRange(0, bits.length * 4); a.needsUpdate = true; }
  };

  // ---------- rice balls that heal ----------
  let foodSet, foodShadow;
  const buildFood = scene => {
    const g = new G.Geo(), s = new THREE.SphereGeometry(1, 24, 14), p = s.attributes.position;
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(x, y), l = Math.hypot(x, y), r = .80 + .17 * Math.cos(a * 3); p.setXYZ(i, Math.sin(a) * l * r * .30, Math.cos(a) * l * r * .30, Math.sign(z) * Math.pow(Math.abs(z), .7) * .13); }
    s.computeVertexNormals(); g.add(s, '#fffdf6'); g.add(new THREE.BoxGeometry(.19, .17, .275), '#24342f', G.mx(0, -.10, 0));
    const geo = g.build(); foodSet = new G.InstSet(geo, G.solidMat({ INST: 1, SOFT: '.6' }), 24, 0, 3, scene); foodShadow = new G.InstSet(geo, G.depthMat({ INST: 1 }), 24, 2, 3, scene); foodSet.end(); foodShadow.end();
  };
  const dropFood = (x, z, kind = 'rice') => { if (food.length < 20 || kind === 'chest') food.push({ kind, x, z, y: Math.max(G.terrainH(x, z), 0) + .5, by: 0, s: kind === 'chest' ? 1 : 1.15, rot: R() * 6, tint: .75, t: 0 }); };

  G.buildFight = scene => {
    G.buildFoes(scene); buildRibbon(scene); buildBits(scene); buildFood(scene);
    G.buildArms(scene); $('nums').innerHTML = '<b></b>'.repeat(26); $('threats').innerHTML = '<i></i>'.repeat(4);
  };

  // ---------- floating damage numbers ----------
  const nums = Array.from({ length: 26 }, () => ({ t: 9 })); let numI = 0; const pv = V3();
  const number = (x, y, z, v, big) => { const n = nums[numI++ % 26]; Object.assign(n, { x: x + (R() - .5) * .4, y, z: z + (R() - .5) * .4, t: 0, v, big, fresh: true }); };
  const drawNums = (dt, cam, W, H) => { const els = $('nums').children; nums.forEach((n, i) => { if (n.t > .8) { if (n.shown) { els[i].style.opacity = 0; n.shown = false; } return; } n.t += dt; pv.set(n.x, n.y + n.t * 1.1, n.z).project(cam); const e = els[i]; if (n.fresh) { e.textContent = n.v; e.className = n.big || ''; n.fresh = false; } const ok = pv.z < 1 && Math.abs(pv.x) < 1.1; e.style.opacity = ok ? Math.min(1, (.8 - n.t) * 4) : 0; n.shown = true; e.style.transform = `translate(${(pv.x * .5 + .5) * W}px,${(.5 - pv.y * .5) * H}px) translate(-50%,-50%) scale(${1 + .7 * Math.max(0, 1 - n.t * 9)})`; }); };

  // ---------- waves ----------
  const say = t => { const e = $('place'); e.textContent = t; e.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => e.classList.remove('on'), 2600); }; F.say = say;
  const spot = (P, yaw, near, far) => {
    for (let i = 0; i < 24; i++) { const a = yaw + (R() < .62 ? (R() - .5) * 2.3 : R() * TAU), d = near + R() * (far - near), x = P.x - Math.sin(a) * d, z = P.z - Math.cos(a) * d; if (Math.hypot(x, z) < 226 && Math.abs(G.terrainH(x, z) - P.y) < 13) return [x, z]; }
    const a = Math.atan2(P.x, P.z) + Math.PI; return [P.x + Math.sin(a) * near, P.z + Math.cos(a) * near];
  };
  const pick = t => { const w = [1, t > 35 ? Math.min(.55, (t - 35) / 90) : 0, t > 85 ? Math.min(.5, (t - 85) / 110) : 0]; let q = R() * (w[0] + w[1] + w[2]); for (let i = 0; i < 3; i++) if ((q -= w[i]) <= 0) return i; return 0; };
  const toughness = t => 1 + .9 * Math.pow(t / 150, 1.6) + Math.pow(t / 290, 4);
  const spawn = (k, P, yaw, near = 15, far = 24) => { const [x, z] = spot(P, yaw, near, far), e = G.spawnFoe(E, k, x, z, toughness(F.T)); smoke(x, e.y + .2, z, k === 3 ? 12 : 4, k === 3 ? 2 : 1); return e; };
  F.spawn = spawn;
  const waves = (dt, P, yaw, cap) => {
    const night = G.U.uNight.value, t = F.T, want = Math.min(cap, 6 + t * .165 + 4 * night) * (1 + .15 * night); let live = 0, bosses = 0; for (const e of E) if (!e.dead) { live++; if (e.k === 3) bosses++; }
    spawnT -= dt; if (spawnT <= 0) { spawnT = Math.max(.24, 1.1 - t * .0036); if (live < want) { const n = 1 + (t / 75 | 0); for (let i = 0; i < n && live + i < want; i++) spawn(pick(t), P, yaw); } }
    if (t > 120 + bossT * 70 && bosses < 1 + (t / 240 | 0)) { bossT++; spawn(3, P, yaw, 18, 22); say('השד הגיע!'); G.sound.play('gong'); }
    if (t > 75 + eliteT * 42) { eliteT++; const e = spawn(pick(t), P, yaw, 16, 22); e.elite = true; e.hp *= 6.5; e.s *= 1.5; }
    // the ones left far behind come back in front of you
    for (const e of E) if (!e.dead && e.d > 44) { const [x, z] = spot(P, yaw, 18, 26); e.x = x; e.z = z; e.y = G.terrainH(x, z); e.born = 0; e.fade = .999; e.st = 0; smoke(x, Math.max(e.y, 0) + .2, z, 3); }
  };

  // ---------- the blade ----------
  const kill = (e, dx, dz) => { e.dead = .001; e.kx += dx * 3; e.kz += dz * 3; F.kills++; sinceFood++; const T = G.FOES[e.k]; G.grow.gem(e.x, e.z, e.k === 3 ? 30 : e.elite ? 16 : e.k ? 2 : 1); burst(e.x, e.y + T.mid, e.z, e.k === 3 ? 34 : 10, dx * .5, dz * .5, e.k === 3 ? 1.6 : 1); smoke(e.x, e.y + T.mid * .5, e.z, e.k === 3 ? 10 : 3, e.k === 3 ? 1.9 : 1); G.sound.play('pop'); if (e.k === 3) { dropFood(e.x, e.z, 'chest'); dropFood(e.x + 1.4, e.z + .6); } else if (R() < .004) dropFood(e.x, e.z, 'bell'); else if (R() < .024 || sinceFood > 26 + F.T * .13) { sinceFood = 0; dropFood(e.x, e.z); } };
  // every weapon hurts enemies through here
  F.hit = (e, v, ux, uz, push, o = {}) => {
    if (e.dead || e.born < .4) return false; const T = G.FOES[e.k], S = F.st, crit = R() < S.crit, heavy = e.elite ? 4 : 1; v = Math.max(1, Math.round(v * S.dmg * (crit ? 2 : 1) * (.9 + R() * .2)));
    e.hp -= v; e.flash = Math.max(e.flash, o.by === 'blade' ? .9 : .45); F.by[o.by] = (F.by[o.by] || 0) + v; e.kx += ux * push / T.mass / heavy; e.kz += uz * push / T.mass / heavy; if (o.stun && e.k !== 3 && !e.elite && e.st < 3) { e.st = 3; e.t = T.rest * .45; } if (o.cold) e.cold = Math.max(e.cold || 0, o.cold * (e.k === 3 ? .4 : 1));
    number(e.x, e.y + (T.mid + .55) * e.s / T.s, e.z, v, crit ? 'crit' : o.big ? 'big' : o.by === 'blade' ? '' : 'small'); if (e.hp <= 0) kill(e, ux, uz); return true;
  };
  const strike = (P, a) => {
    const big = combo === 2, reach = BLADE.reach * (big ? 1.18 : 1), half = BLADE.half * (big ? 1.4 : 1), fx = -Math.sin(a), fz = -Math.cos(a); let n = 0, boss = false;
    for (const e of E) { if (e.dead || e.born < .5) continue; const T = G.FOES[e.k], dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz) || 1e-3; if (d > reach + T.r || Math.abs(e.y + T.mid - P.y - 1.1) > 2.7) continue; const c = (dx * fx + dz * fz) / d; if (c < Math.cos(half) && d > 1.1) continue;
      n++; const ux = dx / d, uz = dz / d; if (e.k === 3) boss = true; F.hit(e, BLADE.dmg * (big ? 1.6 : 1), ux, uz, big ? 11 : 8, { by: 'blade', big, stun: 1 }); bit(2, e.x - ux * .3, e.y + T.mid, e.z - uz * .3, 0, 0, 0, .42 + R() * .2, .13); burst(e.x, e.y + T.mid, e.z, n > 6 ? 1 : 4, ux * .4, uz * .4); }
    F.bladeWave(P, a, combo);
    if (n) { G.sound.play('hit', n); F.shake = Math.max(F.shake, big || boss ? .55 : .28); }
  };
  const blade = (dt, ctx) => {
    const { P, outside } = ctx, S = F.swing; cd -= dt; comboT -= dt; if (comboT <= 0) combo = 0;
    if (S) { S.t += dt; if (!S.done && S.t > .10) { S.done = true; strike(P, outside ? S.yaw : P.yaw); } if (S.t > .46) F.swing = null; }
    if (cd > 0 || ctx.hidden) return;
    let best = null, bd = BLADE.reach + .25; const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    for (const e of E) if (!e.dead && e.born > .6) { const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz), c = (dx * fx + dz * fz) / (d || 1); if (d - G.FOES[e.k].r < bd && (outside || c > .50)) { bd = d - G.FOES[e.k].r; best = e; } }
    if (!best) return; if (S) combo = (combo + 1) % 3; else if (comboT > 0) combo = (combo + 1) % 3; else combo = 0;
    const yaw = outside ? Math.atan2(-(best.x - P.x), -(best.z - P.z)) : P.yaw; F.swing = { t: 0, k: combo, yaw, done: false }; cd = BLADE.every * (P.swim ? 1.35 : 1); comboT = 1.7; if (outside) { P.face = yaw + Math.PI; P.lock = .34; } G.sound.play('slash', combo);
  };
  const drawRibbon = ctx => { const S = F.swing; ribbon.visible = !!S && S.t < .36; if (!ribbon.visible) return; const { P, cam, outside } = ctx, k = S.k, yaw = outside ? S.yaw : P.yaw; if (outside) RU.uAt.value.set(P.x, P.y + 1.12, P.z); else RU.uAt.value.copy(cam.position).y -= .30; const half = outside ? (k === 2 ? 1.5 : 1.2) : Math.min(k === 2 ? 1.3 : 1.1, ctx.fov * .5 + (k === 2 ? .30 : .16)), R0 = outside ? 1.75 : 2.4; RU.uSl.value.set(yaw, [.62, .50, -.06][k], half, R0); RU.uSp.value.set(Math.max(0, S.t - .035), k === 1 ? 1 : -1, outside ? .30 : k === 2 ? .46 : .36, outside ? .12 : half * R0 * .34 * (k === 1 ? -1 : 1)); ribbon.material.depthTest = outside; };

  // ---------- being hurt ----------
  const lose = () => { F.over = true; F.hp = 0; const rec = F.T > F.best; if (rec) { F.best = F.T; try { localStorage.setItem('emek-best', String(Math.round(F.T))); } catch {} } G.sound.play('over'); F.onOver && F.onOver(rec); };
  const wound = (v, from, P) => { F.hp -= Math.max(1, v * (1 - F.st.armor)); F.shake = 1; $('hurt').classList.remove('go'); void $('hurt').offsetWidth; $('hurt').classList.add('go'); try { navigator.vibrate && navigator.vibrate(40); } catch {} G.sound.play('hurt'); if (from) { const d = Math.hypot(P.x - from.x, P.z - from.z) || 1; P.vx += (P.x - from.x) / d * 5; P.vz += (P.z - from.z) / d * 5; } if (F.hp <= 0 && !F.over) lose(); };

  const clock = t => `${t / 60 | 0}:${String(t % 60 | 0).padStart(2, '0')}`; F.clock = clock; let shown = '';
  F.start = (keep) => { E.length = 0; food.length = 0; bits.length = 0; Object.assign(F, { on: true, over: false, T: 0, kills: 0, air: BREATH, shake: 0, swing: null }); G.arms.reset(); G.grow.reset(keep); F.hp = F.st.hpMax; if (keep) for (const k of ['T', 'kills', 'hp']) if (Number.isFinite(keep[k])) F[k] = keep[k]; cd = .5; combo = 0; spawnT = keep ? 1 : 3.2; bossT = Math.max(0, Math.ceil((F.T - 120) / 70)); eliteT = Math.max(0, Math.ceil((F.T - 75) / 42)); safe = 1.5; sinceFood = 0; intro = keep ? 1 : 0; drown = 0; document.body.classList.add('fight'); };
  F.stop = () => { F.on = F.over = false; E.length = food.length = 0; F.swing = null; document.body.classList.remove('fight'); G.drawFoes(E, 0, null, 0); ribbon.visible = false; foodSet.end(); foodShadow.end(); G.arms.reset(); G.arms.hide(); F.gems.length = 0; F.choosing = false; $('grow').hidden = true; };

  // ctx: { P, cam, outside, under, q, W, H, fov }
  F.update = (dt, ctx) => {
    F.shake *= Math.exp(-dt * 6.5); stepBits(dt); drawNums(dt, ctx.cam, ctx.W, ctx.H);
    if (!F.on) return;
    const { P } = ctx; ctx.hidden = P.swim && P.y < -2.1; safe -= dt;
    if (!F.over) {
      F.T += dt; if (!intro) { intro = 1; say('הם באים…'); G.sound.play('drum'); }
      F.lite = ctx.q >= 2; waves(dt, P, P.yaw, [100, 90, 74, 58, 44][ctx.q] || 60); blade(dt, ctx); F.hp = Math.min(F.st.hpMax, F.hp + F.st.regen * dt);
      const wetHead = P.y + 1.56 < -.12; F.air = clamp(F.air + (wetHead ? -dt : dt * 6), 0, BREATH); if (F.air <= 0) { drown -= dt; if (drown <= 0) { drown = 1; wound(9, null, P); } } else drown = 0;
      for (let i = food.length; i--;) { const f = food[i], d = Math.hypot(P.x - f.x, P.z - f.z); f.t += dt; if (f.kind !== 'chest') f.rot += dt * 1.6; if (d < 2.6 * F.st.magnet && f.kind !== 'chest' && Math.abs(P.y - f.y) < 3) { f.x += (P.x - f.x) * dt * 6; f.z += (P.z - f.z) * dt * 6; } f.y = Math.max(G.terrainH(f.x, f.z), 0) + (f.kind === 'chest' ? 0 : .52 + Math.sin(f.t * 2.6) * .08); if (d < (f.kind === 'chest' ? 1.5 : .9) && Math.abs(P.y - f.y) < 2.4) { food.splice(i, 1); if (f.kind === 'chest') { G.grow.chest(); F.hp = Math.min(F.st.hpMax, F.hp + 15); } else if (f.kind === 'bell') { G.grow.gather(); say('הפעמון קורא לכל היהלומים'); G.sound.play('bell'); } else { F.hp = Math.min(F.st.hpMax, F.hp + 25); G.sound.play('heal'); } for (let k = 0; k < 8; k++) bit(2, P.x - Math.sin(P.yaw) * 1.4 + (R() - .5), P.y + .8 + R(), P.z - Math.cos(P.yaw) * 1.4 + (R() - .5), 0, 1.4, 0, .10 + R() * .1, .5); } }
    } else ctx.hidden = true;
    G.moveFoes(E, dt, { P, hidden: ctx.hidden, fast: 1 + Math.min(.35, F.T / 900) + .08 * G.U.uNight.value, hurt: (e, v) => { if (safe > 0 || F.over) return; safe = .5; wound(v * (e.elite ? 1.35 : 1) * (1 + Math.max(0, F.T - 150) / 330), e, P); }, slam: e => { const x = e.x + Math.sin(e.rot) * 2.4, z = e.z + Math.cos(e.rot) * 2.4; smoke(x, Math.max(G.terrainH(x, z), 0) + .1, z, 7, 1.5); if (e.d < 12) { F.shake = Math.max(F.shake, .8); G.sound.play('slam'); } } });
    G.drawFoes(E, ctx.q, ctx.cam, ctx.fov); drawRibbon(ctx); for (const f of food) if (f.kind === 'rice') { foodSet.push(f); foodShadow.push(f); } foodSet.end(); foodShadow.end();
    G.arms.step(dt, ctx); if (!F.over) G.grow.step(dt, P); G.arms.draw(ctx);
    for (const e of E) if (e.elite && !e.dead && R() < dt * 16) F.spark(0, e.x + (R() - .5) * .9, e.y + .3 + R() * 1.2, e.z + (R() - .5) * .9, 0, 1.2, 0, .34, .5, '#c45cff', { sy: 1.4 });

    // screen
    const s = clock(F.T) + '|' + F.level + '|' + Math.floor(F.xp * 4) + '|' + F.kills + '|' + F.st.hpMax + '|' + Math.ceil(F.hp) + '|' + (F.air < BREATH - .3 ? Math.ceil(F.air * 4) : -1);
    if (s !== shown) { shown = s; $('time').textContent = clock(F.T); $('kills').textContent = F.kills; $('lvl').textContent = F.level; $('xp-fill').style.transform = `scaleX(${clamp(F.xp / F.need(F.level), 0, 1)})`; $('hp-fill').style.transform = `scaleX(${clamp(F.hp / F.st.hpMax, 0, 1)})`; $('hp').setAttribute('aria-valuemax', F.st.hpMax); $('hp').setAttribute('aria-valuenow', Math.max(0, Math.ceil(F.hp))); $('hp').classList.toggle('low', F.hp <= F.st.hpMax * .3); $('air').classList.toggle('show', F.air < BREATH - .3); $('air-fill').style.transform = `scaleX(${F.air / BREATH})`; }
    // red marks point at close enemies you cannot see
    const near = F.over ? [] : E.filter(e => !e.dead && e.d < 7.5).map(e => ({ e, a: turn(Math.atan2(-(e.x - P.x), -(e.z - P.z)) - P.yaw) })).filter(o => Math.abs(o.a) > ctx.fov * .5 + .05).sort((a, b) => a.e.d - b.e.d);
    [...$('threats').children].forEach((el, i) => { const o = near[i]; el.style.opacity = o ? (o.e.st === 1 || o.e.st === 2 ? 1 : .55) : 0; if (o) el.style.transform = `translate(-50%,-50%) rotate(${-o.a}rad) translateY(${-Math.min(ctx.W, ctx.H) * .34}px)`; });
  };
}
