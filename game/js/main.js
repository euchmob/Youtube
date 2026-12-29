// Game loop: loading, input, walking and swimming, cameras, render passes, on-screen controls.
{
  const $ = id => document.getElementById(id), U = G.U, { clamp, lerp, smooth } = G, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches, TEST = window.GAME_TEST || {};

  // ---------- player ----------
  const EYE = 1.56, SURF = -1.36, REACH = 231;
  const P = { x: G.map.start.x, y: 0, z: G.map.start.z, vx: 0, vz: 0, vy: 0, yaw: Math.PI / 2 - .02, pitch: .045, face: -Math.PI / 2, phase: 0, speed: 0, swim: false, dive: false, air: false, camY: 0, land: 0 };
  const inp = { x: 0, y: 0, jump: false, dive: false, run: false, keys: {} };
  const F = G.fight;
  let paused = false, outside = false, started = false, hour = 18.5, warp = null, bob = 0, under = 0;

  const step = dt => {
    let ix = inp.x, iy = inp.y; const K = inp.keys;
    ix += (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0); iy += (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0);
    if (!started || F.over) ix = iy = 0;
    if (F.on) { if (iy < 0) iy *= .58; ix *= .88; }   // backing away is slower than running, so you cannot fight in reverse forever
    let m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; m = 1; }
    const live = started && !F.over, jump = live && (inp.jump || K.Space), dive = live && (inp.dive || K.KeyC), slowKeys = K.ShiftLeft || K.ShiftRight;
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = -fz, rz = fx;

    const bed = G.terrainH(P.x, P.z), floor = G.groundAt(P.x, P.z, P.y), depth = -bed, onDeck = floor > bed + .05 && P.y > floor - .1;
    if (!P.swim && depth > 1.2 && !onDeck && P.y < -1.08) { P.swim = true; P.vy *= .35; }
    if (P.swim && depth < 1.12) { P.swim = false; P.y = Math.max(P.y, floor); }

    let top = (P.swim ? 3.5 : 7.4) * (F.on ? F.st.speed : 1), sp = top * (m < .12 ? 0 : smooth(.08, 1, m)) * (slowKeys ? .5 : 1);
    if (!P.swim && depth > .25 && !onDeck) sp *= lerp(1, .52, smooth(.25, 1.1, depth));
    const tx = m > .01 ? (fx * iy + rx * ix) / m * sp : 0, tz = m > .01 ? (fz * iy + rz * ix) / m * sp : 0, acc = 1 - Math.exp(-dt * (P.swim ? 3 : P.air ? 3.5 : 11));
    P.vx += (tx - P.vx) * acc; P.vz += (tz - P.vz) * acc;

    // move, refusing slopes that are too steep to climb
    const steep = (x, z) => { const h = Math.hypot(x - P.x, z - P.z); if (h < 1e-5 || P.swim || P.air) return false; const k = .45 / h; return G.terrainH(P.x + (x - P.x) * k, P.z + (z - P.z) * k) - G.terrainH(P.x, P.z) > .56 && G.groundAt(x, z, P.y) <= G.terrainH(x, z) + .01; };
    const nx = P.x + P.vx * dt, nz = P.z + P.vz * dt;
    if (!steep(nx, nz)) { P.x = nx; P.z = nz; } else if (!steep(nx, P.z)) { P.x = nx; P.vz *= .5; } else if (!steep(P.x, nz)) { P.z = nz; P.vx *= .5; } else { P.vx = P.vz = 0; }
    G.pushOut(P, .34, P.y);
    const R = Math.hypot(P.x, P.z); if (R > REACH) { P.x *= REACH / R; P.z *= REACH / R; }

    const g = G.groundAt(P.x, P.z, P.y);
    P.dive = false;
    if (P.swim) {
      const wave = Math.sin(U.uTime.value * 1.35) * .035, below = P.y < SURF - .12;
      let ty = clamp((SURF + wave - P.y) * 2.6, -2, 1.5);
      if (dive) ty = -2.5; else if (jump && below) ty = 2.6;
      if (below || dive) { P.dive = below; if (m > .1 && !dive && !jump) ty = Math.sin(P.pitch) * sp * 1.05 + .30; }
      P.vy += (ty - P.vy) * (1 - Math.exp(-dt * 4)); P.y += P.vy * dt;
      if (P.y > SURF + .05 && P.vy > 0) P.vy *= .5;
      if (jump && !below && P.y > SURF - .1) { P.vy = 4.1; P.swim = false; P.air = true; P.y = SURF + .3; }
      const lo = -(-G.terrainH(P.x, P.z)) + .22; if (P.y < lo) { P.y = lo; P.vy = Math.max(P.vy, 0); }
      P.air = !P.swim;
    } else {
      if (jump && !P.air) { P.vy = 5.4; P.air = true; P.y += .02; }
      else if (jump && !P.held && P.air && F.on && F.st.wings && P.wings) { P.wings = 0; P.vy = 5.9; G.sound.play('wing'); F.ring(P.x, P.y + .1, P.z, 1.6, '#ffffff'); }
      if (!P.air) P.wings = 1;
      if (P.air) { P.vy -= 14.5 * dt; P.y += P.vy * dt; if (P.y <= g && P.vy <= 0) { P.land = clamp(-P.vy / 9, 0, 1); P.y = g; P.vy = 0; P.air = false; } }
      else if (P.y - g > .55) { P.air = true; P.vy = 0; } else P.y = g;
    }
    P.held = jump; P.speed = Math.hypot(P.vx, P.vz);
    P.lock = Math.max(0, (P.lock || 0) - dt);
    if (P.lock > 0) { /* facing the cut */ } else if (P.speed > .3) { const a = Math.atan2(P.vx, P.vz); let d = a - P.face; d = Math.atan2(Math.sin(d), Math.cos(d)); P.face += d * (1 - Math.exp(-dt * 10)); }
    else if (!outside) { let d = P.yaw + Math.PI - P.face; d = Math.atan2(Math.sin(d), Math.cos(d)); P.face += d * (1 - Math.exp(-dt * 6)); }
    if (!P.swim && !P.air) P.phase += dt * (2.2 + P.speed * 1.12) * (P.speed > .2 ? 1 : 0);
    P.land *= Math.exp(-dt * 7);
  };

  // ---------- renderer + quality ----------
  const canvas = $('view'), context = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' });
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false; renderer.info.autoReset = false;
  const Q = [{ dpr: 2, grass: 1, far: 1.25, refl: 720 }, { dpr: 1.6, grass: .85, far: 1, refl: 560 }, { dpr: 1.3, grass: .62, far: .85, refl: 448 }, { dpr: 1.05, grass: .42, far: .7, refl: 360 }, { dpr: .8, grass: .28, far: .55, refl: 288 }];
  let q = TEST.q ?? (touch ? 1 : 0), W = 1, H = 1;
  const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = true;
  const cam = new THREE.PerspectiveCamera(60, 1, .09, 2400), rcam = cam.clone(), hcam = new THREE.PerspectiveCamera(52, 1, .02, 4), scam = new THREE.OrthographicCamera(-34, 34, 34, -34, 1, 300);
  cam.rotation.order = rcam.rotation.order = 'YXZ'; cam.layers.set(0); rcam.layers.set(1); scam.layers.set(2); hcam.layers.set(3);
  const rt = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: true, generateMipmaps: false });
  const st = new THREE.WebGLRenderTarget(1024, 1024, { generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  st.depthTexture = new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType); st.depthTexture.compareFunction = THREE.LessEqualCompare; st.depthTexture.minFilter = st.depthTexture.magFilter = THREE.LinearFilter;
  U.uRefl.value = rt.texture; U.uShadow.value = st.depthTexture;

  const resize = () => {
    const box = canvas.getBoundingClientRect(); W = Math.max(1, Math.round(box.width || innerWidth)); H = Math.max(1, Math.round(box.height || innerHeight)); const c = Q[q];
    renderer.setPixelRatio(TEST.dpr || Math.min(devicePixelRatio || 1, c.dpr)); renderer.setSize(W, H, false);
    const a = W / H; cam.aspect = rcam.aspect = hcam.aspect = a;
    cam.fov = rcam.fov = a < .8 ? 74 : a < 1.3 ? 66 : 58; hcam.fov = a < 1 ? 70 : 54;
    for (const k of [cam, rcam, hcam]) k.updateProjectionMatrix();
    const s = c.refl / Math.max(W, H); rt.setSize(Math.round(W * s), Math.round(H * s));
    for (const g of G.grass || []) g.m.geometry.instanceCount = Math.round(g.n * c.grass);
    if ((paused || F.choosing) && G.ready) draw(.001, 0);
  };

  let acc = 0, cnt = 0, hold = 0;
  const autoQuality = ms => {                       // step detail down or up to keep it smooth
    if (TEST.q !== undefined || ms > 250) return;
    acc += ms; if (++cnt < 70) return; const avg = acc / cnt; acc = cnt = 0;
    if (hold > 0) { hold--; return; }
    if (avg > 23.5 && q < Q.length - 1) { q++; hold = 1; resize(); } else if (avg < 14.5 && q > 0 && !autoQuality.top) { q--; hold = 3; autoQuality.top = autoQuality.n > 2; autoQuality.n = (autoQuality.n || 0) + 1; resize(); }
  };

  const fr = new THREE.Frustum(), mfr = new THREE.Frustum(), pm = new THREE.Matrix4(), sphere = new THREE.Sphere(), tmp = V3(), L = V3();
  const waterSeen = () => { for (const k of G.map.lakes) { sphere.center.set(k.x, 0, k.z); sphere.radius = Math.max(k.rx, k.rz); if (fr.intersectsSphere(sphere)) return true; } for (let i = 0; i < G.map.riverLine.length; i += 3) { const r = G.map.riverLine[i]; sphere.center.set(r[0], 0, r[1]); sphere.radius = 14; if (Math.hypot(r[0] - cam.position.x, r[1] - cam.position.z) < 110 && fr.intersectsSphere(sphere)) return true; } return false; };

  const camera = dt => {
    const t = U.uTime.value; let eye = P.y + EYE; P.camY += (eye - P.camY) * (P.air || P.swim ? 1 : 1 - Math.exp(-dt * 16)); if (Math.abs(P.camY - eye) > 1) P.camY = eye;
    const run = clamp(P.speed / 7.4, 0, 1), on = !P.air && !P.swim ? 1 : 0, amp = calm ? 0 : Math.min(run * 1.7, 1) * on; bob += (amp - bob) * (1 - Math.exp(-dt * 8));
    let roll = 0;
    if (outside) {
      const d = P.swim ? 4.4 : 4.1, cp = Math.cos(P.pitch), hx = P.x, hy = P.y + (P.swim ? 1.35 : 1.32), hz = P.z, fx = -Math.sin(P.yaw) * cp, fy = Math.sin(P.pitch), fz = -Math.cos(P.yaw) * cp;
      let k = d; for (let i = 1; i <= 8; i++) { const s = d * i / 8, x = hx - fx * s, y = hy - fy * s, z = hz - fz * s; if (y < G.terrainH(x, z) + .28) { k = Math.max(.9, d * (i - 1) / 8); break; } }
      cam.position.set(hx - fx * k, Math.max(hy - fy * k, G.terrainH(hx - fx * k, hz - fz * k) + .28), hz - fz * k); if (!P.dive && cam.position.y < .22) cam.position.y = .22;
      cam.rotation.set(P.pitch, P.yaw, 0);
    } else {
      cam.position.set(P.x, P.camY + (Math.abs(Math.sin(P.phase)) * .055 - .028) * bob - P.land * .22, P.z);
      const s = Math.cos(P.phase) * .022 * bob; cam.position.x += Math.cos(P.yaw) * s; cam.position.z -= Math.sin(P.yaw) * s;
      roll = Math.cos(P.phase) * .0045 * bob + (P.swim && !calm ? Math.sin(t * .9) * .010 : 0);
      cam.rotation.set(P.pitch, P.yaw, roll);
    }
    if (F.over) cam.position.y -= outside ? 0 : .75 * smooth(0, 1, overT);
    if (F.shake > .01 && !calm) { const s = F.shake * .022; cam.rotation.x += Math.sin(t * 61) * s; cam.rotation.y += Math.cos(t * 53) * s * .7; roll += Math.sin(t * 47) * s; cam.rotation.z = roll; }
    // never leave the lens exactly on the water line
    const inWater = G.terrainH(cam.position.x, cam.position.z) < 0, y = cam.position.y; if (inWater && Math.abs(y) < .10) cam.position.y = y < 0 ? -.10 : .10;
    under = inWater && cam.position.y < 0 ? 1 : 0; cam.updateMatrixWorld(true); return roll;
  };

  let tick = 0;
  const draw = (dt, roll) => {
    tick++; renderer.info.reset(); U.uCam.value.copy(cam.position); U.uPlayer.value.set(P.x, P.y, P.z); U.uUnder.value = under;
    const wet = !P.air && P.y < -.12 && P.y > -2.1 ? 1 : 0; U.uSwim.value += (wet * (.35 + clamp(P.speed / 3, 0, 1) * .65) - U.uSwim.value) * Math.min(1, dt * 4);
    pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm);
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), refl = !under && waterSeen(), slow = q >= 3, doR = refl && (!slow || tick % 2 === 0 || tick < 4), doS = U.uShadowOn.value > .5 && (!slow || tick % 2 === 1 || tick < 4);
    if (doR) { rcam.position.set(cam.position.x, -cam.position.y, cam.position.z); rcam.rotation.set(-P.pitch, P.yaw, -roll); rcam.updateMatrixWorld(true); U.uReflM.value.multiplyMatrices(rcam.projectionMatrix, rcam.matrixWorldInverse); mfr.setFromProjectionMatrix(U.uReflM.value); }
    G.updateGrass(cam.position, fx, fz, under); G.updateTrees(cam.position, fr, Q[q].far, doR && mfr, doS);

    if (doS) {
      L.copy(U.uLight.value); const cx = P.x + fx * 17, cy = G.terrainH(P.x, P.z), cz = P.z + fz * 17;
      scam.position.set(cx + L.x * 130, cy + L.y * 130, cz + L.z * 130); scam.lookAt(cx, cy, cz); scam.updateMatrixWorld(true);
      const tx = 68 / 1024, a = tmp.set(0, 0, 0).applyMatrix4(scam.matrixWorldInverse); scam.position.add(V3((a.x % tx), (a.y % tx), 0).applyQuaternion(scam.quaternion)); scam.updateMatrixWorld(true);
      U.uShadowM.value.multiplyMatrices(scam.projectionMatrix, scam.matrixWorldInverse);
      renderer.setRenderTarget(st); renderer.clear(); renderer.render(scene, scam);
    }
    if (doR) {
      U.uCam.value.copy(rcam.position);
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, rcam); U.uCam.value.copy(cam.position);
    }
    renderer.setRenderTarget(null); renderer.clear(); renderer.render(scene, cam);
    if (!outside && started && !F.over) { hcam.position.copy(cam.position); hcam.quaternion.copy(cam.quaternion); hcam.updateMatrixWorld(true); renderer.clearDepth(); renderer.render(scene, hcam); }
  };

  // ---------- time of day ----------
  const NAMES = [[4.6, 'לילה'], [7.4, 'זריחה'], [16.9, 'יום'], [20.2, 'שקיעה'], [24, 'לילה']], STOPS = [6.15, 11, 18.3, 22.6];
  const period = h => NAMES.find(n => h < n[0])[1];
  const flow = dt => {
    if (warp) { warp.t += dt / 3.2; hour = lerp(warp.a, warp.b, smooth(0, 1, warp.t)); if (warp.t >= 1) warp = null; }
    else { const h = (hour % 24 + 24) % 24, slow = Math.max(smooth(17.2, 18.1, h) * smooth(20, 19.3, h), smooth(5.2, 5.8, h) * smooth(8, 7, h)); hour += dt * lerp(h > 21 || h < 4.6 ? .05 : .032, .0075, slow); }
    G.setHour(hour); const n = period(G.hour); if ($('clock-name').textContent !== n) $('clock-name').textContent = n;
  };
  const nextTime = () => { const h = (hour % 24 + 24) % 24, n = STOPS.find(s => s > h + .7) ?? STOPS[0] + 24; warp = { a: h, b: n, t: 0 }; };

  // ---------- controls ----------
  let mapOpen = false;
  const stick = $('stick'), knob = $('knob'); let sid = null, sx = 0, sy = 0, lid = null, lx = 0, ly = 0;
  const endStick = () => { sid = null; inp.x = inp.y = 0; stick.classList.remove('on'); knob.style.transform = ''; };
  canvas.addEventListener('pointerdown', e => {
    if (!started) return; e.preventDefault();
    if (e.pointerType !== 'mouse' && e.clientX < innerWidth * .46 && sid === null) { sid = e.pointerId; sx = clamp(e.clientX, 66, innerWidth); sy = clamp(e.clientY, 66, innerHeight - 66); stick.style.left = sx + 'px'; stick.style.top = sy + 'px'; stick.classList.add('on'); }
    else if (lid === null) { lid = e.pointerId; lx = e.clientX; ly = e.clientY; }
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId === sid) { let dx = e.clientX - sx, dy = e.clientY - sy; const d = Math.hypot(dx, dy), r = 52; if (d > r) { dx *= r / d; dy *= r / d; } inp.x = dx / r; inp.y = -dy / r; knob.style.transform = `translate(${dx}px,${dy}px)`; }
    else if (e.pointerId === lid) { const k = e.pointerType === 'mouse' ? .0032 : .0056; P.yaw -= (e.clientX - lx) * k; P.pitch = clamp(P.pitch - (e.clientY - ly) * k, -1.25, 1.2); lx = e.clientX; ly = e.clientY; }
  });
  const up = e => { if (e.pointerId === sid) endStick(); if (e.pointerId === lid) lid = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
  const holdBtn = (id, k) => { const b = $(id), off = () => { inp[k] = false; b.classList.remove('down'); }; b.addEventListener('pointerdown', e => { e.preventDefault(); inp[k] = true; b.classList.add('down'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, off); };
  holdBtn('jump', 'jump'); holdBtn('dive', 'dive');
  for (const n of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());
  document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  const setOutside = v => { outside = v; $('eye-name').textContent = v ? 'חזרה למבט מהעיניים' : 'לראות את הדמות מבחוץ'; if (v) P.pitch = Math.min(P.pitch, -.08); };
  const setPause = v => { if (v && (!started || F.over || F.choosing)) return; paused = v; $('pause').hidden = !v; if (v) { inp.keys = {}; inp.jump = inp.dive = false; endStick(); lid = null; $('resume').focus({ preventScroll: true }); } };
  $('stop').onclick = () => setPause(true); $('resume').onclick = () => setPause(false);
  $('eye').onclick = () => { setOutside(!outside); setPause(false); }; $('clock').onclick = () => { nextTime(); setPause(false); };
  const soundName = () => { $('sound-name').textContent = G.sound.on ? 'צלילים: פועלים' : 'צלילים: כבויים'; }; soundName();
  $('sound').onclick = () => { G.sound.unlock(); G.sound.on = !G.sound.on; soundName(); };

  // Full screen. Android and computers can do it from a page; iPhone cannot, so there we explain what does work.
  const doc = document, root = doc.documentElement, inFull = () => doc.fullscreenElement || doc.webkitFullscreenElement, canFull = !!(root.requestFullscreen || root.webkitRequestFullscreen) && (doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? true);
  const appMode = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
  let fullFailed = false;
  const goFull = async () => { try { if (!canFull) return false; await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen()); return true; } catch { fullFailed = true; return false; } };
  const fullLook = () => { const on = !!inFull(); $('full').setAttribute('aria-pressed', on); $('full').setAttribute('aria-label', on ? 'יציאה ממסך מלא' : 'מסך מלא'); $('full-path').setAttribute('d', on ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'); };
  for (const n of ['fullscreenchange', 'webkitfullscreenchange']) doc.addEventListener(n, () => { fullLook(); setTimeout(resize, 60); });
  $('full').onclick = async () => { if (inFull()) { (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc); return; } if (!await goFull()) { if (started && !F.over) setPause(true); $('how').hidden = false; $('how-ok').focus({ preventScroll: true }); } };
  $('how-ok').onclick = () => { $('how').hidden = true; }; if (appMode) $('full').hidden = true;
  const setMap = v => { mapOpen = v; $('atlas').hidden = !v; if (v) $('atlas-close').focus({ preventScroll: true }); };
  $('mini').onclick = () => setMap(true); $('atlas-close').onclick = () => setMap(false); $('atlas').addEventListener('click', e => { if (e.target.id === 'atlas') setMap(false); });
  addEventListener('keydown', e => { if (e.code === 'Space' || e.code.startsWith('Arrow')) if (started) e.preventDefault(); if (!e.repeat && started) { if (e.code === 'KeyV') setOutside(!outside); if (e.code === 'KeyT') nextTime(); if (e.code === 'KeyM') setMap($('atlas').hidden); if (e.code === 'Escape' || e.code === 'KeyP') { if (!$('atlas').hidden) setMap(false); else setPause(!paused); } } inp.keys[e.code] = true; });
  addEventListener('keyup', e => { inp.keys[e.code] = false; }); addEventListener('blur', () => { inp.keys = {}; inp.jump = inp.dive = false; endStick(); lid = null; });
  const sizeWatch = new ResizeObserver(() => { resize(); }); sizeWatch.observe(document.documentElement); addEventListener('resize', resize);

  // ---------- the drawn map ----------
  let mapImg;
  const paintMap = () => {
    const S = G.SIZE, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S), d = im.data, g = G.groundPixels, h = G.H;
    for (let k = 0; k < S * S; k++) {
      const e = h[k], n = h[Math.min(k + 1 + S, S * S - 1)] - h[Math.max(k - 1 - S, 0)], l = clamp(1 - n * .11, .72, 1.18), o = k * 4;
      if (e < 0) { const t = smooth(0, -4, e), f = e > -.16 ? 1 : 0; d[o] = f ? 240 : lerp(126, 58, t); d[o + 1] = f ? 250 : lerp(206, 128, t); d[o + 2] = f ? 246 : lerp(214, 184, t); } else { d[o] = g[o] * l; d[o + 1] = g[o + 1] * l; d[o + 2] = g[o + 2] * l; }
      d[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    const C = ['#f29bbd', '#5b9f46', '#e8703a', '#3f8159', '#3f9a58', '#76b053'];
    for (const t of G.trees) { const r = t.sp === 4 ? 15 : t.crown * .72, a = t.x + 256, b = t.z + 256; x.fillStyle = 'rgba(40,40,80,.22)'; x.beginPath(); x.arc(a + 1.3, b + 1.6, r, 0, 7); x.fill(); x.fillStyle = C[t.sp]; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.arc(a - r * .25, b - r * .3, r * .5, 0, 7); x.fill(); }
    const T = G.map.torii, B = G.map.bridge, D = G.map.dock; x.fillStyle = '#e0452f'; x.fillRect(T.x + 253, T.z + 250, 5, 12); x.fillRect(B.x + 253.5, B.z + 244, 5, 24); x.fillStyle = '#8a6349'; x.fillRect(D.x1 + 256, D.z + 254, D.x0 - D.x1, 4);
    mapImg = c; const A = $('atlas-map'); A.width = A.height = S; const y = A.getContext('2d'); y.beginPath(); y.arc(256, 256, 226, 0, 7); y.clip(); y.drawImage(c, 0, 0);
    $('atlas-names').innerHTML = G.map.places.map(p => `<span style="left:${(p.x + (p.lx || 0) + 256) / 5.12}%;top:${(p.z + (p.lz || 0) + 256) / 5.12}%">${p.n}</span>`).join('');
  };
  const mini = $('mini-map'), mctx = mini.getContext('2d');
  const drawMini = () => { const S = mini.width, k = 1.55; mctx.clearRect(0, 0, S, S); mctx.save(); mctx.translate(S / 2, S / 2); mctx.rotate(P.yaw); mctx.scale(k, k); mctx.drawImage(mapImg, -(P.x + 256), -(P.z + 256)); for (const e of F.E) if (!e.dead) { mctx.fillStyle = '#e2243f'; mctx.strokeStyle = '#fff'; mctx.lineWidth = .8; mctx.beginPath(); mctx.arc(e.x - P.x, e.z - P.z, e.k === 3 ? 5 : 2.5, 0, 7); mctx.fill(); mctx.stroke(); } for (const f of F.food) { mctx.fillStyle = '#fff'; mctx.strokeStyle = '#24342f'; mctx.lineWidth = 1.2; mctx.beginPath(); mctx.arc(f.x - P.x, f.z - P.z, 3, 0, 7); mctx.fill(); mctx.stroke(); } mctx.restore(); const me = $('atlas-me'); me.style.left = (P.x + 256) / 5.12 + '%'; me.style.top = (P.z + 256) / 5.12 + '%'; me.style.transform = `translate(-50%,-50%) rotate(${-P.yaw}rad)`; };

  let here = null, hideT = 0;
  const places = () => { const p = G.map.places.find(p => Math.hypot(P.x - p.x, P.z - p.z) < p.r * (p === here ? 1.12 : 1)); if (p !== here) { here = p; if (p && !F.on) { $('place').textContent = p.n; $('place').classList.add('on'); clearTimeout(hideT); hideT = setTimeout(() => $('place').classList.remove('on'), 3200); } } };

  // ---------- frame ----------
  let last = 0, vis = true, uiT = 0; let overT = 0; document.addEventListener('visibilitychange', () => { vis = !document.hidden; last = 0; if (!vis && F.on) setPause(true); });
  const advance = dt => {
    U.uTime.value += dt; U.uGust.value = 1; flow(dt);
    let left = dt; while (left > 1e-4) { const s = Math.min(left, 1 / 60); step(s); left -= s; }
    if (!started && !calm) { P.yaw = Math.PI / 2 - .02 + Math.sin(U.uTime.value * .16) * .035; }
    const roll = camera(dt), s = { speed: P.speed, phase: P.phase, swim: P.swim, dive: P.dive, air: P.air, vy: P.vy, look: P.pitch, t: U.uTime.value, armed: F.on, swing: F.on ? F.swing : null, cast: F.on ? F.cast : 0 };
    G.hero.root.position.set(P.x, P.y, P.z); G.hero.root.rotation.y = P.face; G.hero.show(outside, outside || !P.swim, F.on && (!P.swim || !!F.swing && F.swing.t < .34)); U.uPlayer.value.set(P.x, P.y, P.z); G.hero.pose(s, dt); G.hands.pose(s, cam, dt, clamp(W / H * .5 + .36, .58, .95), W < H ? -.340 : -.252);
    F.update(dt, { P, cam, outside, under, q, W, H, fov: 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * W / H) }); overT = F.over ? overT + dt : 0;
    uiT += dt; if (uiT > .12) { uiT = 0; drawMini(); if (started) places(); $('dive').classList.toggle('show', P.swim); document.body.classList.toggle('under', !!under); }
    return roll;
  };
  const frame = now => {
    requestAnimationFrame(frame); if (!vis || TEST.manual) return; const ms = last ? now - last : 16; last = now;
    if (paused || F.choosing || (mapOpen && F.on)) return; const dt = Math.min(ms / 1000, .07); draw(dt, advance(dt)); autoQuality(ms);
  };
  if (F.best) $('best').textContent = 'השיא שלך: ' + F.clock(F.best);

  if (!touch) $('hint').textContent = 'הליכה: WASD או חצים. מבט: גרירה עם העכבר. קפיצה: רווח. צלילה: C. החרב חותכת לבד את מי שמולך.';
  const home = () => { P.x = G.map.start.x; P.z = G.map.start.z; P.y = G.groundAt(P.x, P.z, 1e3); P.vx = P.vz = P.vy = 0; P.swim = P.air = false; P.yaw = Math.PI / 2 - .02; P.pitch = .02; P.camY = P.y + EYE; };
  const begin = (fight, keep) => { started = true; document.body.classList.add('play'); $('title').inert = true; $('over').hidden = true; setPause(false); if (fight) F.start(keep); else F.stop(); $('mode-name').textContent = fight ? 'טיול בלי אויבים' : 'להתחיל קרב'; };
  const enter = async fight => { G.sound.unlock(); if (touch && !appMode && !inFull() && !fullFailed) goFull(); begin(fight); };
  $('go').onclick = () => enter(true); $('walk').onclick = () => enter(false);
  $('again').onclick = () => { G.sound.unlock(); home(); begin(true); }; $('retry').onclick = () => { home(); begin(true); }; $('mode').onclick = () => { begin(!F.on); }; $('over-walk').onclick = () => begin(false);
  F.onOver = rec => { setTimeout(() => { if (!F.over) return; $('over-time').textContent = F.clock(F.T); $('over-kills').textContent = F.kills; $('over-level').textContent = F.level; $('over-gear').innerHTML = G.grow.gearRow(true); const top = G.grow.best(); $('over-top').textContent = top ? 'הנשק הכי חזק שלך: ' + top : ''; $('over-best').textContent = rec ? 'שיא חדש!' : 'השיא שלך: ' + F.clock(F.best); $('over').hidden = false; }, TEST.manual ? 0 : 1100); };

  G.test = { begin, setPause, P, inp, U, renderer, adv: advance, set hour(h) { hour = h; warp = null; }, outside: setOutside, run(sec, fps = 30) { let r = 0; for (let i = 0; i < sec * fps; i++) r = advance(1 / fps); draw(1 / fps, r); return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; } };

  const boot = async saved => {
    const bar = $('bar'), t0 = performance.now(), tick = v => { bar.style.transform = `scaleX(${v})`; return new Promise(r => setTimeout(r)); };
    try {
      await tick(.02); await G.bakeWorld(tick);
      G.setHour(hour); G.buildSky(scene); G.buildTerrain(scene); await tick(.91); G.buildMountains(scene); G.buildWater(scene); G.buildGrass(scene); await tick(.94);
      G.buildTrees(scene); G.buildRocks(scene); await tick(.97); G.buildProps(scene); G.buildDrift(scene); G.buildDeep(scene); G.buildHero(scene); G.buildFight(scene); paintMap(); resize(); await tick(1);
      P.y = G.groundAt(P.x, P.z, 1e3);
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.z)) { P.x = saved.x; P.z = saved.z; P.y = Number.isFinite(saved.y) ? saved.y : 20; P.yaw = +saved.yaw || 0; hour = +saved.hour || hour; if (saved.play) begin(!!saved.run, saved.run); }
      P.camY = P.y + EYE; draw(.016, advance(.016)); document.body.classList.add('ready'); requestAnimationFrame(frame); G.ready = performance.now() - t0;
    } catch (e) { console.error(e); $('load').textContent = 'המפה לא נטענה במכשיר הזה. נסה לרענן, או לפתוח בכרום או בספארי מעודכן.'; }
  };
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ x: P.x, y: P.y, z: P.z, yaw: P.yaw, hour, play: started, run: F.on && !F.over ? { T: F.T, kills: F.kills, hp: F.hp, ...G.grow.save() } : null }));
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
