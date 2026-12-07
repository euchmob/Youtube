// Rendering pipeline: sub-frame motion blur (accumulation), depth of field, bloom,
// filmic tone mapping, grading, vignette, grain and slight chromatic aberration.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

function halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }

const quadVS = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export class Pipeline {
  constructor(renderer, scene, camera, W, H, { samples = 4 } = {}) {
    this.renderer = renderer; this.scene = scene; this.camera = camera; this.W = W; this.H = H;
    const hf = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rtCenter = new THREE.WebGLRenderTarget(W, H, { ...hf, samples, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    this.rtSub = new THREE.WebGLRenderTarget(W, H, { ...hf, samples });
    this.rtAccum = new THREE.WebGLRenderTarget(W, H, { ...hf, type: THREE.FloatType });
    this.rtDof = new THREE.WebGLRenderTarget(W, H, hf);

    this.accumQuad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, w: { value: 1 } },
      vertexShader: quadVS,
      fragmentShader: `uniform sampler2D tSrc; uniform float w; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tSrc, vUv).rgb * w, 1.0); }`,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
      depthTest: false, depthWrite: false, transparent: true,
    }));

    this.dofQuad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: null }, tDepth: { value: null }, near: { value: 0.1 }, far: { value: 1000 },
        focus: { value: 4 }, focal: { value: 0.045 }, fstop: { value: 2.8 }, sensorH: { value: 0.024 },
        res: { value: new THREE.Vector2(W, H) }, maxCoc: { value: 22 }, frame: { value: 0 },
      },
      vertexShader: quadVS,
      fragmentShader: /* glsl */ `
        #include <packing>
        uniform sampler2D tColor; uniform sampler2D tDepth;
        uniform float near, far, focus, focal, fstop, sensorH, maxCoc, frame; uniform vec2 res;
        varying vec2 vUv;
        float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x; return -perspectiveDepthToViewZ(d, near, far); }
        float coc(float z){
          float A = focal / fstop;
          float c = abs(A * focal * (z - focus) / (z * (focus - focal)));
          return min(c / sensorH * res.y * 0.5, maxCoc); // radius in px
        }
        void main(){
          float z0 = viewZ(vUv);
          float c0 = coc(z0);
          vec3 acc = texture2D(tColor, vUv).rgb;
          float wsum = 1.0;
          float R = max(c0, 0.0);
          if (R > 0.6) {
            const int NS = 48;
            // per-pixel rotation and radial jitter of the spiral (interleaved gradient noise):
            // turns the structured pattern that breaks thin lines into dots into fine noise
            vec2 fc = gl_FragCoord.xy + frame * 5.588238;
            float ign = fract(52.9829189 * fract(dot(fc, vec2(0.06711056, 0.00583715))));
            float rot = ign * 6.2831853;
            for (int i = 0; i < NS; i++) {
              float fi = float(i) + fract(ign * 7.13 + float(i) * 0.618034);
              float r = sqrt(fi / float(NS)) * R;
              float a = float(i) * 2.39996323 + rot;
              vec2 uv = vUv + vec2(cos(a), sin(a)) * r / res;
              float zs = viewZ(uv);
              float cs = coc(zs);
              // sample may contribute if its own blur reaches this pixel, or if it lies behind us
              float w = smoothstep(r - 1.5, r + 0.5, cs) ;
              w = max(w, step(z0 + 0.05, zs) * smoothstep(r - 1.5, r + 0.5, c0) * 0.0);
              vec3 col = texture2D(tColor, uv).rgb;
              // soft highlight boost for bokeh
              float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
              w *= 1.0 + smoothstep(2.0, 8.0, l) * 1.5;
              acc += col * w; wsum += w;
            }
          }
          gl_FragColor = vec4(acc / wsum, 1.0);
        }`,
      depthTest: false, depthWrite: false,
    }));

    this.bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.18, 0.55, 1.6);

    this.finalQuad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: null }, exposure: { value: 1.0 }, time: { value: 0 }, res: { value: new THREE.Vector2(W, H) },
        grain: { value: 0.035 }, vignette: { value: 0.28 }, ca: { value: 0.0012 },
      },
      vertexShader: quadVS,
      fragmentShader: /* glsl */ `
        uniform sampler2D tColor; uniform float exposure, time, grain, vignette, ca; uniform vec2 res;
        varying vec2 vUv;
        vec3 RRTAndODTFit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
        vec3 aces(vec3 color){
          const mat3 ACESInputMat = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
          const mat3 ACESOutputMat = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
          color = ACESInputMat * color; color = RRTAndODTFit(color); color = ACESOutputMat * color;
          return clamp(color, 0.0, 1.0);
        }
        vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
        float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        void main(){
          vec2 d = vUv - 0.5;
          float r2 = dot(d, d);
          vec2 off = d * r2 * ca * 40.0;
          vec3 col;
          col.r = texture2D(tColor, vUv - off).r;
          col.g = texture2D(tColor, vUv).g;
          col.b = texture2D(tColor, vUv + off).b;
          col *= exposure;
          col = aces(col);
          // grade: gentle warm highlights, cool shadows, a touch of contrast
          float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
          col = mix(col, col * vec3(1.03, 1.0, 0.95), smoothstep(0.4, 1.0, l));
          col = mix(col, col * vec3(0.95, 1.0, 1.05), 1.0 - smoothstep(0.0, 0.35, l));
          col = clamp(col, 0.0, 1.0);
          col = toSRGB(col);
          col = mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, 1.04);
          // vignette
          col *= 1.0 - vignette * smoothstep(0.15, 0.85, r2 * 2.2);
          // grain (luma weighted)
          float n = hash(vUv * res + fract(time * 13.7) * 97.0) + hash(vUv * res * 1.37 + fract(time * 7.3) * 31.0) - 1.0;
          col += n * grain * (0.6 + 0.4 * (1.0 - l));
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }`,
      depthTest: false, depthWrite: false,
    }));
  }

  /**
   * setTime(t, {isCenter}) positions the scene. subframes >= 1. shutter in seconds.
   */
  render(setTime, t, { subframes = 1, shutter = 1 / 60, onCenter } = {}) {
    const { renderer, scene, camera } = this;
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false; // every target is cleared explicitly; the accumulation must not be wiped
    // center subframe first: updates shadows + reflections and provides depth for DOF
    setTime(t, true);
    if (onCenter) onCenter();
    renderer.shadowMap.needsUpdate = true;
    renderer.setRenderTarget(this.rtCenter);
    renderer.clear();
    renderer.render(scene, camera);
    const w = 1 / subframes;
    renderer.setRenderTarget(this.rtAccum);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    // with an even count no subframe sits at t, so the centre frame only provides depth/shadows
    if (subframes % 2 === 1) {
      this.accumQuad.material.uniforms.tSrc.value = this.rtCenter.texture;
      this.accumQuad.material.uniforms.w.value = w;
      this.accumQuad.render(renderer);
    }
    this.accumQuad.material.uniforms.w.value = w;
    if (subframes > 1) {
      scene.traverse((o) => { if (o.isWater) o.updateReflection = false; });
      for (let k = 0; k < subframes; k++) {
        const tk = t + shutter * ((k + 0.5) / subframes - 0.5);
        if (Math.abs(tk - t) < 1e-6) continue;
        setTime(tk, false);
        const pm = camera.projectionMatrix.elements;
        const jx = (halton(k + 1, 2) - 0.5) * 2 / this.W, jy = (halton(k + 1, 3) - 0.5) * 2 / this.H;
        pm[8] += jx; pm[9] += jy;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        renderer.setRenderTarget(this.rtSub);
        renderer.clear();
        renderer.render(scene, camera);
        pm[8] -= jx; pm[9] -= jy;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        renderer.setRenderTarget(this.rtAccum);
        this.accumQuad.material.uniforms.tSrc.value = this.rtSub.texture;
        this.accumQuad.render(renderer);
      }
      // odd subframe counts include the center; even ones need it weighted out
      scene.traverse((o) => { if (o.isWater) o.updateReflection = true; });
      setTime(t, true);
    }
    // depth of field
    const du = this.dofQuad.material.uniforms;
    du.tColor.value = this.rtAccum.texture;
    du.tDepth.value = this.rtCenter.depthTexture;
    du.near.value = camera.near; du.far.value = camera.far;
    du.frame.value = Math.round(t * 30) % 64;
    renderer.setRenderTarget(this.rtDof);
    this.dofQuad.render(renderer);
    // bloom (in place on rtDof)
    this.bloom.render(renderer, null, this.rtDof, 0, false);
    // final to screen
    const fu = this.finalQuad.material.uniforms;
    fu.tColor.value = this.rtDof.texture;
    fu.time.value = t;
    renderer.setRenderTarget(null);
    this.finalQuad.render(renderer);
    renderer.autoClear = prevAutoClear;
  }
}
