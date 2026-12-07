// Pelican riding a bicycle along a seaside harbor — realistic version, 100% code.
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { makeBike, BIKE } from './bike.js';
import { makePelican } from './pelican.js';
import { Pipeline } from './post.js';

const params = new URLSearchParams(location.search);
const W = +(params.get('w') || 1920), H = +(params.get('h') || 1080);
const DURATION = 12;
const SPEED = 4.0;     // m/s (~14 km/h)
const X0 = -24;

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.domElement.id = 'view';
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, W / H, 0.08, 20000);

const world = buildWorld(scene, renderer, { pavingSize: +(params.get('paving') || 2048) });
world.sunLight.intensity = +(params.get('sun') || 20);
world.water.material.uniforms.sunIntensity.value = world.sunLight.intensity;
scene.environmentIntensity = +(params.get('env') || 1.0);

const bike = makeBike({ spokeCopies: 1 });
const pelican = makePelican(bike);
const rider = new THREE.Group();
rider.add(bike.group, pelican.group);
rider.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
scene.add(rider);

const pipeline = new Pipeline(renderer, scene, camera, W, H, { samples: 4 });
const fq = pipeline.finalQuad.material.uniforms;
fq.exposure.value = +(params.get('exp') || 0.14);
fq.grain.value = +(params.get('grain') ?? 0.02);
fq.ca.value = +(params.get('ca') ?? 0.0003);
fq.vignette.value = +(params.get('vig') ?? 0.25);
pipeline.bloom.strength = +(params.get('bloom') ?? 0.15);
pipeline.bloom.threshold = +(params.get('bthr') ?? 1.4) / fq.exposure.value;

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function hnoise(t, s) { // smooth pseudo-random handheld noise
  return Math.sin(t * 1.31 + s) * 0.5 + Math.sin(t * 2.17 + s * 2.3) * 0.3 + Math.sin(t * 3.73 + s * 0.7) * 0.2;
}

const target = new THREE.Vector3();
function setTime(t) {
  const dist = SPEED * t;
  const x = X0 + dist;
  const crank = 0.6 - (dist / BIKE.R) * (BIKE.cog / BIKE.chainring);
  rider.position.set(x, 0, Math.sin(t * 0.55) * 0.05);
  rider.rotation.set(Math.sin(crank * 2) * 0.006 + Math.sin(t * 0.55 + 1.2) * 0.008, Math.cos(t * 0.55) * 0.012, 0);
  bike.steer.rotation.set(0, 0, 0);
  bike.update(dist, crank, 0);
  pelican.update(t, crank);
  world.update(t);
  world.shadowFollow(new THREE.Vector3(x + 1.0, 0, -1.5));

  // camera: tracking shot that slowly orbits from a front three-quarter view to a side view
  const u = ease(Math.min(1, Math.max(0, t / DURATION)));
  const theta = lerp(0.78, -0.1, u);
  const d = lerp(3.9, 4.7, u);
  const h = lerp(0.9, 1.22, u);
  target.set(x + 0.02, lerp(0.9, 0.94, u), rider.position.z * 0.5);
  camera.position.set(target.x + Math.sin(theta) * d, h, target.z + Math.cos(theta) * d);
  camera.position.x += hnoise(t, 1) * 0.012;
  camera.position.y += hnoise(t, 4) * 0.008;
  camera.lookAt(target.x + hnoise(t, 7) * 0.01, target.y + hnoise(t, 9) * 0.008, target.z);
  camera.rotateZ(hnoise(t, 11) * 0.0025);
  if (camOverride) { // debug: camera relative to the rider
    camera.position.set(x + camOverride[0], camOverride[1], camOverride[2]);
    camera.lookAt(x + lookOverride[0], lookOverride[1], lookOverride[2]);
  }
  camera.updateMatrixWorld();
  const du = pipeline.dofQuad.material.uniforms;
  du.focus.value = camera.position.distanceTo(new THREE.Vector3(x + 0.1, camOverride ? lookOverride[1] : 1.15, rider.position.z));
}
const camOverride = params.get('cam') ? params.get('cam').split(',').map(Number) : null;
const lookOverride = params.get('look') ? params.get('look').split(',').map(Number) : [0, 1, 0];
if (params.get('fov')) { camera.fov = +params.get('fov'); camera.updateProjectionMatrix(); }

pipeline.dofQuad.material.uniforms.fstop.value = +(params.get('f') || 2.8);
pipeline.dofQuad.material.uniforms.focal.value = 0.024 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));

window.renderAt = (t, subframes = 1) => {
  pipeline.render(setTime, t, { subframes, shutter: 1 / +(params.get('shut') || 120) });
  return true;
};
// --- debug helpers: HDR statistics of the last frame
window.debugStats = (regions) => {
  const rt = pipeline.rtAccum;
  const out = {};
  for (const [name, [x0, y0, x1, y1]] of Object.entries(regions)) {
    const x = Math.floor(x0 * W), y = Math.floor((1 - y1) * H), w = Math.max(1, Math.floor((x1 - x0) * W)), h = Math.max(1, Math.floor((y1 - y0) * H));
    const buf = new Float32Array(w * h * 4);
    renderer.readRenderTargetPixels(rt, x, y, w, h, buf);
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < w * h; i++) { r += buf[i * 4]; g += buf[i * 4 + 1]; b += buf[i * 4 + 2]; }
    const n = w * h;
    out[name] = [r / n, g / n, b / n].map((v) => +v.toFixed(3));
  }
  return out;
};
window.debugSky = () => {
  const cam = new THREE.PerspectiveCamera(100, 1, 1, 1e6);
  cam.position.set(0, 1, 0);
  cam.lookAt(0, 1000, 0.001);
  const rt = new THREE.WebGLRenderTarget(64, 64, { type: THREE.FloatType });
  const s = new THREE.Scene();
  s.add(world.sky);
  renderer.setRenderTarget(rt);
  renderer.render(s, cam);
  const buf = new Float32Array(64 * 64 * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, 64, 64, buf);
  scene.add(world.sky);
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < 64 * 64; i++) { r += buf[i * 4]; g += buf[i * 4 + 1]; b += buf[i * 4 + 2]; }
  return [r, g, b].map((v) => +(v / 4096).toFixed(3));
};
window.sceneReady = true;
window.DURATION = DURATION;

if (!params.has('capture')) {
  const start = performance.now();
  const loop = () => {
    const t = ((performance.now() - start) / 1000) % DURATION;
    window.renderAt(t, 1);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
