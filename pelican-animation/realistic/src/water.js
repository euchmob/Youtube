// Harbor water: planar reflection (based on three.js Water) + analytic shallow beach,
// shoreline foam and ripples. Everything procedural.
import * as THREE from 'three';
import { NOISE_GLSL } from './shaders.js';

export const SAND_GLSL = /* glsl */ `
uniform float beachEndX;
float sandH(vec2 xz) {
  return -0.35 + 0.055 * (xz.y + 3.0) + 0.12 * sin(xz.x * 0.045 + 0.7) + 0.05 * sin(xz.x * 0.13 + 2.0);
}
float swash(vec2 xz, float t) {
  // run-up of small waves on the beach (meters of vertical water level)
  return 0.035 * sin(t * 0.9 + xz.x * 0.05) + 0.02 * sin(t * 1.7 - xz.x * 0.11 + 1.3);
}
`;

export function sandHeightJS(x, z) {
  return -0.35 + 0.055 * (z + 3.0) + 0.12 * Math.sin(x * 0.045 + 0.7) + 0.05 * Math.sin(x * 0.13 + 2.0);
}

export class HarborWater extends THREE.Mesh {
  constructor(geometry, opts) {
    super(geometry);
    this.isWater = true;
    const scope = this;
    const textureWidth = opts.textureWidth || 1024;
    const textureHeight = opts.textureHeight || 576;
    const mirrorPlane = new THREE.Plane();
    const normal = new THREE.Vector3();
    const mirrorWorldPosition = new THREE.Vector3();
    const cameraWorldPosition = new THREE.Vector3();
    const rotationMatrix = new THREE.Matrix4();
    const lookAtPosition = new THREE.Vector3(0, 0, -1);
    const clipPlane = new THREE.Vector4();
    const view = new THREE.Vector3();
    const target = new THREE.Vector3();
    const q = new THREE.Vector4();
    const textureMatrix = new THREE.Matrix4();
    const mirrorCamera = new THREE.PerspectiveCamera();
    const renderTarget = new THREE.WebGLRenderTarget(textureWidth, textureHeight, { type: THREE.HalfFloatType, samples: 0 });
    this.updateReflection = true;

    const uniforms = THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      THREE.UniformsLib.lights,
      {
        normalSampler: { value: null },
        mirrorSampler: { value: null },
        time: { value: 0 },
        distortionScale: { value: 3.0 },
        textureMatrix: { value: new THREE.Matrix4() },
        sunColor: { value: new THREE.Color(0xffffff) },
        sunDirection: { value: new THREE.Vector3(0.7, 0.7, 0) },
        eye: { value: new THREE.Vector3() },
        waterColor: { value: new THREE.Color().setRGB(0.010, 0.045, 0.060, THREE.LinearSRGBColorSpace) },
        shallowColor: { value: new THREE.Color().setRGB(0.06, 0.20, 0.19, THREE.LinearSRGBColorSpace) },
        sunIntensity: { value: 20 },
        skyIrr: { value: 2.7 },
        beachEndX: { value: -8 },
        waterLevel: { value: 0 },
      },
    ]);

    const material = new THREE.ShaderMaterial({
      name: 'HarborWater',
      uniforms,
      lights: true,
      fog: true,
      transparent: true,
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix;
        varying vec4 mirrorCoord;
        varying vec4 worldPosition;
        #include <common>
        #include <fog_pars_vertex>
        #include <shadowmap_pars_vertex>
        #include <logdepthbuf_pars_vertex>
        void main() {
          mirrorCoord = modelMatrix * vec4(position, 1.0);
          worldPosition = mirrorCoord.xyzw;
          mirrorCoord = textureMatrix * mirrorCoord;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <beginnormal_vertex>
          #include <defaultnormal_vertex>
          #include <logdepthbuf_vertex>
          #include <fog_vertex>
          #include <shadowmap_vertex>
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D mirrorSampler;
        uniform float time;
        uniform float distortionScale;
        uniform sampler2D normalSampler;
        uniform vec3 sunColor;
        uniform vec3 sunDirection;
        uniform vec3 eye;
        uniform vec3 waterColor;
        uniform vec3 shallowColor;
        uniform float sunIntensity;
        uniform float skyIrr;
        uniform float waterLevel;
        varying vec4 mirrorCoord;
        varying vec4 worldPosition;
        ${NOISE_GLSL}
        ${SAND_GLSL}
        vec3 nrm(vec2 uv, float s) { return texture2D(normalSampler, uv).rgb * 2.0 - 1.0; }
        vec3 waterNormal(vec2 p, float dist, float shallow) {
          vec3 n = vec3(0.0);
          n += nrm(p / 9.0 + vec2(time * 0.021, time * 0.013), 1.0) * 1.0;
          n += nrm(p / 6.1 + vec2(-time * 0.017, time * 0.022), 1.0) * 0.9;
          n += nrm(p / 23.0 + vec2(time * 0.006, -time * 0.008), 1.0) * 1.4;
          n += nrm(p / 2.3 + vec2(time * 0.045, -time * 0.031), 1.0) * 0.45 * (1.0 - smoothstep(10.0, 60.0, dist));
          // broad, irregular swell: gradient of a slowly moving noise field (no regular lines)
          vec3 q = vec3(p * vec2(0.045, 0.11), time * 0.16);
          float h0 = snoise(q);
          n.x -= (snoise(q + vec3(0.04, 0.0, 0.0)) - h0) * 2.2;
          n.y -= (snoise(q + vec3(0.0, 0.04, 0.0)) - h0) * 5.0;
          n.xy *= mix(1.0, 0.6, shallow);
          return normalize(vec3(n.x, 2.4, n.y));
        }
        #include <common>
        #include <packing>
        #include <bsdfs>
        #include <fog_pars_fragment>
        #include <logdepthbuf_pars_fragment>
        #include <lights_pars_begin>
        #include <shadowmap_pars_fragment>
        #include <shadowmask_pars_fragment>
        void main() {
          #include <logdepthbuf_fragment>
          vec2 xz = worldPosition.xz;
          vec3 worldToEye = eye - worldPosition.xyz;
          float dist = length(worldToEye);
          vec3 eyeDirection = worldToEye / dist;

          // water depth: analytic beach on the west side, deep harbor elsewhere
          float beachW = 1.0 - smoothstep(beachEndX - 1.5, beachEndX + 1.5, xz.x);
          float depth = mix(6.0, waterLevel - sandH(xz), beachW);
          float shallow = 1.0 - smoothstep(0.0, 2.0, depth);

          vec3 surfaceNormal = waterNormal(xz, dist, shallow);
          vec2 distortion = surfaceNormal.xz * (0.0025 + 1.0 / dist) * distortionScale;
          // far away the reflection smears vertically (many tilted facets per pixel)
          vec2 mc = mirrorCoord.xy / mirrorCoord.w + distortion;
          float spread = 0.0012 + 0.0055 * smoothstep(25.0, 700.0, dist);
          vec3 reflectionSample = vec3(0.0);
          for (int k = -3; k <= 3; k++) reflectionSample += texture2D(mirrorSampler, mc + vec2(0.0, float(k) * spread)).rgb * (1.0 - abs(float(k)) * 0.2);
          reflectionSample /= 4.6;

          float theta = clamp(dot(eyeDirection, surfaceNormal), 0.0, 1.0);
          float R = 0.02 + 0.98 * pow(1.0 - theta, 5.0);

          vec3 refl = reflect(-sunDirection, surfaceNormal);
          float spec = pow(max(0.0, dot(eyeDirection, refl)), 600.0) * 30.0 + pow(max(0.0, dot(eyeDirection, refl)), 60.0) * 0.6;
          float shadow = getShadowMask();
          vec3 specular = sunColor * spec * shadow;

          // body color: scattering lit by sun + sky
          float sunAmt = max(0.0, sunDirection.y) * (0.35 + 0.65 * shadow);
          float irr = (sunIntensity * sunAmt + skyIrr) / 3.14159;
          vec3 bodyCol = mix(waterColor, shallowColor, shallow * 0.9) * irr;
          float bodyOpacity = mix(1.0, smoothstep(-0.02, 1.4, depth) * 0.9 + 0.08, beachW);

          // shoreline foam + small breaking waves
          float lvl = swash(xz, time);
          float d2 = depth + lvl;
          float n1 = snoise(vec3(xz * vec2(0.9, 2.2), time * 0.25)) * 0.5 + 0.5;
          float n2 = snoise(vec3(xz * vec2(3.5, 6.0), time * 0.6)) * 0.5 + 0.5;
          float edge = (1.0 - smoothstep(0.0, 0.05 + n1 * 0.05, d2)) * step(-0.02, d2);
          float wavePh = d2 * 9.0 + time * 1.05 + snoise(vec3(xz * 0.15, 0.0)) * 1.5;
          float crest = smoothstep(0.86, 0.98, sin(wavePh)) * (1.0 - smoothstep(0.15, 0.6, d2)) * smoothstep(0.02, 0.08, d2);
          float foam = clamp((edge * 0.9 + crest * 0.8) * beachW * smoothstep(0.25, 0.7, n2 + n1 * 0.4), 0.0, 1.0);

          vec3 col = R * (reflectionSample + specular) + (1.0 - R) * bodyOpacity * bodyCol;
          float a = R + (1.0 - R) * bodyOpacity;
          col /= max(a, 1e-3);
          vec3 foamCol = vec3(0.85, 0.87, 0.86) * irr;
          col = mix(col, foamCol, foam);
          a = max(a, foam);

          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    material.uniforms.mirrorSampler.value = renderTarget.texture;
    material.uniforms.textureMatrix.value = textureMatrix;
    material.uniforms.normalSampler.value = opts.waterNormals;
    material.uniforms.sunDirection.value = opts.sunDirection;
    material.uniforms.sunColor.value = new THREE.Color(opts.sunColor ?? 0xffffff);
    material.uniforms.eye.value = new THREE.Vector3();
    this.material = material;
    this.receiveShadow = true;

    this.onBeforeRender = function (renderer, scene, camera) {
      material.uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld);
      material.uniforms.waterLevel.value = scope.position.y;
      if (!scope.updateReflection) return;
      mirrorWorldPosition.setFromMatrixPosition(scope.matrixWorld);
      cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);
      rotationMatrix.extractRotation(scope.matrixWorld);
      normal.set(0, 0, 1).applyMatrix4(rotationMatrix);
      view.subVectors(mirrorWorldPosition, cameraWorldPosition);
      if (view.dot(normal) > 0) return;
      view.reflect(normal).negate();
      view.add(mirrorWorldPosition);
      rotationMatrix.extractRotation(camera.matrixWorld);
      lookAtPosition.set(0, 0, -1).applyMatrix4(rotationMatrix).add(cameraWorldPosition);
      target.subVectors(mirrorWorldPosition, lookAtPosition);
      target.reflect(normal).negate();
      target.add(mirrorWorldPosition);
      mirrorCamera.position.copy(view);
      mirrorCamera.up.set(0, 1, 0).applyMatrix4(rotationMatrix).reflect(normal);
      mirrorCamera.lookAt(target);
      mirrorCamera.far = camera.far;
      mirrorCamera.updateMatrixWorld();
      mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
      textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
      textureMatrix.multiply(mirrorCamera.projectionMatrix);
      textureMatrix.multiply(mirrorCamera.matrixWorldInverse);
      mirrorPlane.setFromNormalAndCoplanarPoint(normal, mirrorWorldPosition);
      mirrorPlane.applyMatrix4(mirrorCamera.matrixWorldInverse);
      clipPlane.set(mirrorPlane.normal.x, mirrorPlane.normal.y, mirrorPlane.normal.z, mirrorPlane.constant);
      const pm = mirrorCamera.projectionMatrix;
      q.x = (Math.sign(clipPlane.x) + pm.elements[8]) / pm.elements[0];
      q.y = (Math.sign(clipPlane.y) + pm.elements[9]) / pm.elements[5];
      q.z = -1.0;
      q.w = (1.0 + pm.elements[10]) / pm.elements[14];
      clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
      pm.elements[2] = clipPlane.x;
      pm.elements[6] = clipPlane.y;
      pm.elements[10] = clipPlane.z + 1.0 - 0.003;
      pm.elements[14] = clipPlane.w;

      const currentRenderTarget = renderer.getRenderTarget();
      const currentShadowAutoUpdate = renderer.shadowMap.autoUpdate;
      scope.visible = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(renderTarget);
      renderer.state.buffers.depth.setMask(true);
      if (renderer.autoClear === false) renderer.clear();
      renderer.render(scene, mirrorCamera);
      scope.visible = true;
      renderer.shadowMap.autoUpdate = currentShadowAutoUpdate;
      renderer.setRenderTarget(currentRenderTarget);
      const viewport = camera.viewport;
      if (viewport !== undefined) renderer.state.viewport(viewport);
    };
  }
}
