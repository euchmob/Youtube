// All GLSL lives here. Colours are authored and blended in display space so the
// hex values in the model files are exactly what you see in full light.
// The alpha channel of the scene buffer is a "glow mask" that feeds the bloom.

export const LIGHT = /* glsl */ `
uniform vec3 uSun, uSunCol, uShade, uSkyCol, uGround, uRim, uFogCol;
uniform vec4 uFog;           // near, far, y where depth haze starts, y where it is full
uniform highp sampler2DShadow uSM;
uniform mat4 uSMat;
uniform float uSMTexel, uShOn, uTime, uAlpha, uClouds;

float shadowAt(vec3 w, vec3 n) {
  if (uShOn < 0.5) return 1.0;
  vec3 c = (uSMat * vec4(w + n * 0.035, 1.0)).xyz;
  if (c.x < 0.0 || c.y < 0.0 || c.x > 1.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  float t = uSMTexel, s = 0.0;
  s += texture(uSM, vec3(c.xy + vec2(-0.75, -0.35) * t, c.z));
  s += texture(uSM, vec3(c.xy + vec2(0.35, -0.75) * t, c.z));
  s += texture(uSM, vec3(c.xy + vec2(0.75, 0.35) * t, c.z));
  s += texture(uSM, vec3(c.xy + vec2(-0.35, 0.75) * t, c.z));
  return s * 0.25;
}
float cloudAt(vec2 p) {
  if (uClouds <= 0.0) return 1.0;
  p = p * 0.32 + vec2(uTime * 0.06, uTime * 0.035);
  float v = sin(p.x * 1.7 + sin(p.y * 1.3)) * 0.5 + sin(p.y * 2.1 + sin(p.x * 1.1 + 1.7)) * 0.5;
  return 1.0 - uClouds * smoothstep(0.15, 0.75, v);
}
vec3 toon(vec3 base, vec3 N, vec3 W, float gloss, float glow) {
  vec3 V = normalize(cameraPosition - W);
  float nl = dot(N, uSun);
  float sh = shadowAt(W, N) * cloudAt(W.xz);
  float k = min(smoothstep(-0.08, 0.30, nl), sh);
  vec3 amb = mix(uGround, uSkyCol, N.y * 0.5 + 0.5);
  vec3 c = base * mix(uShade, uSunCol, k) + base * amb * 0.13;
  c += base * smoothstep(0.5, 1.0, nl) * sh * 0.07;
  float sp = pow(max(dot(N, normalize(V + uSun)), 0.0), mix(14.0, 110.0, gloss));
  c += uSunCol * smoothstep(0.30, 0.62, sp) * gloss * 0.62 * (0.15 + 0.85 * sh);
  float fr = 1.0 - max(dot(N, V), 0.0);
  c += uRim * smoothstep(0.52, 1.0, fr) * (0.35 + 0.65 * k) * 0.42;
  return mix(c, base * 1.12 + 0.03, glow);
}
vec3 haze(vec3 c, vec3 W) {
  float d = smoothstep(uFog.x, uFog.y, distance(W, cameraPosition));
  float y = smoothstep(uFog.z, uFog.w, W.y);
  return mix(c, uFogCol, clamp(max(d, y), 0.0, 1.0));
}
`;

const BONES = /* glsl */ `
uniform highp sampler2D uBones;
attribute vec3 color; attribute vec4 aMat;
void skin(vec3 p, vec3 n, out vec3 wp, out vec3 wn) {
  int x = 3 + int(aMat.w * 255.0 + 0.5) * 3;
  vec4 a = texelFetch(uBones, ivec2(x, gl_InstanceID), 0), b = texelFetch(uBones, ivec2(x + 1, gl_InstanceID), 0), c = texelFetch(uBones, ivec2(x + 2, gl_InstanceID), 0);
  wp = vec3(dot(a, vec4(p, 1.0)), dot(b, vec4(p, 1.0)), dot(c, vec4(p, 1.0)));
  wn = vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n));
}`;

export const actorVS = /* glsl */ `
${BONES}
varying vec3 vC, vN, vW; varying vec2 vG; varying vec4 vF, vT, vX;
void main() {
  vec3 w, n; skin(position, normal, w, n);
  vN = n; vW = w; vC = color; vG = aMat.xy;
  vF = texelFetch(uBones, ivec2(0, gl_InstanceID), 0);
  vT = texelFetch(uBones, ivec2(1, gl_InstanceID), 0);
  vX = texelFetch(uBones, ivec2(2, gl_InstanceID), 0);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

export const actorFS = /* glsl */ `
${LIGHT}
varying vec3 vC, vN, vW; varying vec2 vG; varying vec4 vF, vT, vX;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  #ifdef DITHER
  if (vX.x < 0.99 && ign(floor(gl_FragCoord.xy)) > vX.x) discard;
  #endif
  vec3 N = normalize(vN), base = vC;
  float glow = clamp(vG.x + vX.y * vG.x, 0.0, 1.0), gloss = vG.y;
  // recolour: 0..1 repaints saturated areas only (eyes and teeth survive), 1..2 multiplies everything
  float mx = max(base.r, max(base.g, base.b)), sat = (mx - min(base.r, min(base.g, base.b))) / (mx + 0.001);
  if (vT.a > 1.0) base = mix(base, base * vT.rgb, (vT.a - 1.0) * step(vG.x, 0.97)); else base = mix(base, vT.rgb * (0.25 + mx * 0.95), vT.a * smoothstep(0.12, 0.45, sat));
  float lum = dot(base, vec3(0.3, 0.59, 0.11));
  base = mix(base, vec3(0.50, 0.80, 1.0) * (0.55 + lum * 0.75), vF.y * 0.78);
  gloss = mix(gloss, 0.9, vF.y);
  base = mix(base, vec3(0.38, 0.85, 0.22) * (0.45 + lum * 0.8), vF.w * 0.5);
  base = mix(base, vec3(lum) * vec3(0.62, 0.62, 0.72), vX.z);
  vec3 c = toon(base, N, vW, gloss, glow);
  float fr = 1.0 - max(dot(N, normalize(cameraPosition - vW)), 0.0);
  float fl = 0.65 + 0.35 * sin(uTime * 23.0 + vW.y * 14.0 + vW.x * 5.0);
  c += vec3(1.0, 0.42, 0.06) * vF.z * (0.18 + fr * 1.25) * fl;
  c = mix(c, vec3(1.0, 0.97, 0.9), vF.x);
  float a = max(max(glow, vF.x * 0.6), vF.z * fr * 0.9);
  gl_FragColor = vec4(haze(c, vW), mix(a, 1.0, uAlpha));
}`;

export const outlineVS = /* glsl */ `
${BONES}
attribute vec3 smoothN;
uniform vec2 uLine; // world width, world size of one pixel at distance 1
varying vec3 vC; varying vec3 vW; varying float vA;
void main() {
  vec3 w, n; skin(position, smoothN, w, n);
  vec4 v = viewMatrix * vec4(w, 1.0);
  float px = uLine.y * max(-v.z, 0.1);
  float t = clamp(uLine.x, px * 1.0, px * 7.0) * aMat.z;
  w += normalize(n + 1e-5) * t;
  vec4 F = texelFetch(uBones, ivec2(0, gl_InstanceID), 0), T = texelFetch(uBones, ivec2(1, gl_InstanceID), 0), X = texelFetch(uBones, ivec2(2, gl_InstanceID), 0);
  vec3 c = T.a > 1.0 ? color * T.rgb : mix(color, T.rgb, T.a);
  c = mix(c, vec3(0.35, 0.6, 0.95), F.y * 0.7);
  vC = mix(c * 0.26, vec3(1.0), F.x * 0.7); vW = w; vA = X.x;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  gl_Position.z += 0.00035 * gl_Position.w;
  if (aMat.z < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const outlineFS = /* glsl */ `
uniform vec3 uInk, uFogCol; uniform vec4 uFog; uniform float uAlpha;
varying vec3 vC; varying vec3 vW; varying float vA;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  #ifdef DITHER
  if (vA < 0.99 && ign(floor(gl_FragCoord.xy)) > vA * 0.6) discard;
  #endif
  vec3 c = mix(vC, uInk, 0.45);
  float d = max(smoothstep(uFog.x, uFog.y, distance(vW, cameraPosition)), smoothstep(uFog.z, uFog.w, vW.y));
  gl_FragColor = vec4(mix(c, uFogCol, clamp(d, 0.0, 1.0)), uAlpha);
}`;
export const actorShadowVS = /* glsl */ `
${BONES}
void main() { vec3 w, n; skin(position, normal, w, n); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`;
export const shadowFS = /* glsl */ `void main() { gl_FragColor = vec4(1.0); }`;

// ---- scenery -------------------------------------------------------------
const SWAY = /* glsl */ `
uniform float uTime, uWind;
vec3 sway(vec3 p, float k) {
  if (k <= 0.0) return p;
  float t = uTime * 1.5 + p.x * 0.8 + p.z * 1.1, a = k * uWind * max(p.y, 0.0);
  p.x += (sin(t) + 0.4 * sin(t * 2.7)) * a * 0.10; p.z += cos(t * 0.8) * a * 0.06;
  return p;
}`;
export const staticVS = /* glsl */ `
attribute vec3 color; attribute vec4 aMat; ${SWAY}
varying vec3 vC, vN, vW; varying vec2 vG;
void main() { vec3 w = sway(position, aMat.w); vN = normal; vW = w; vC = color; vG = aMat.xy; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`;
export const staticFS = /* glsl */ `
${LIGHT}
varying vec3 vC, vN, vW; varying vec2 vG; uniform float uPulse;
void main() {
  float g = vG.x; if (g > 0.05) g = clamp(g * (1.0 + uPulse * 0.35 * sin(uTime * 2.4 + vW.x * 1.3 + vW.z * 1.7)), 0.0, 1.0);
  vec3 c = toon(vC, normalize(vN), vW, vG.y, g);
  gl_FragColor = vec4(haze(c, vW), mix(g, 1.0, uAlpha));
}`;
export const staticLineVS = /* glsl */ `
attribute vec3 color; attribute vec4 aMat; attribute vec3 smoothN; uniform vec2 uLine; ${SWAY}
varying vec3 vC, vW; varying float vA;
void main() {
  vec3 w = sway(position, aMat.w); vec4 v = viewMatrix * vec4(w, 1.0); float px = uLine.y * max(-v.z, 0.1);
  w += smoothN * clamp(uLine.x, px, px * 7.0) * aMat.z; vC = color * 0.26; vW = w; vA = 1.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); gl_Position.z += 0.00035 * gl_Position.w;
  if (aMat.z < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const staticShadowVS = /* glsl */ `attribute vec4 aMat; ${SWAY}
void main() { gl_Position = projectionMatrix * viewMatrix * vec4(sway(position, aMat.w), 1.0); }`;

// island top: a painted map with real relief along the road
export const groundVS = /* glsl */ `
varying vec2 vUv; varying vec3 vN, vW;
void main() { vUv = uv; vN = normal; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
export const groundFS = /* glsl */ `
${LIGHT}
uniform sampler2D uMap, uGlowMap; uniform float uFlow; uniform vec3 uFlowCol;
varying vec2 vUv; varying vec3 vN, vW;
void main() {
  float glow = texture2D(uGlowMap, vUv).r; // lava cracks and neon lines
  vec3 b = texture2D(uMap, vUv).rgb;
  if (uFlow > 0.0 && glow > 0.02) b = mix(b, uFlowCol, glow * (0.35 + 0.35 * sin(uTime * 2.2 - (vW.x + vW.z) * 2.4)) * uFlow);
  vec3 c = toon(b, normalize(vN), vW, 0.0, glow);
  gl_FragColor = vec4(haze(c, vW), mix(glow * 0.9, 1.0, uAlpha));
}`;

// ---- sky and whatever lies far below the island ---------------------------
export const skyVS = /* glsl */ `
varying vec3 vD; uniform mat4 uInvVP; uniform vec3 uCam;
void main() { vec4 p = uInvVP * vec4(position.xy, 1.0, 1.0); vD = p.xyz / p.w - uCam; gl_Position = vec4(position.xy, 0.99999, 1.0); }`;
export const skyFS = /* glsl */ `
varying vec3 vD; uniform vec3 uCam, uTop, uMid, uBot, uC1, uC2, uC3, uSunD; uniform float uTime, uAlpha;
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += vn(p) * a; p = p * 2.03 + 7.1; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vD); float y = d.y, g = 0.0;
  vec3 c = mix(uMid, uTop, smoothstep(0.0, 0.55, y));
  float sun = max(dot(d, uSunD), 0.0);
  vec2 q = vec2(0.0); float dist = 0.0;
  if (y < -0.02) { dist = (uCam.y + 9.0) / -y; q = uCam.xz + d.xz * dist; }
  float far = smoothstep(150.0, 20.0, dist);
#if THEME == 0
  // day: rolling cloud sea
  c += vec3(1.0, 0.9, 0.6) * (pow(sun, 350.0) * 1.2 + pow(sun, 12.0) * 0.22); g = pow(sun, 350.0);
  float cl = smoothstep(0.52, 0.78, fb(vec2(atan(d.x, d.z) * 3.0 + uTime * 0.01, y * 9.0)) + 0.18 - y * 0.55); c = mix(c, vec3(1.0), cl * 0.75 * smoothstep(-0.02, 0.1, y));
  if (y < 0.0) { float n = fb(q * 0.16 + vec2(uTime * 0.05, 0.0)), m = fb(q * 0.38 - vec2(uTime * 0.03, 1.3)); float v = smoothstep(0.32, 0.72, n * 0.68 + m * 0.36);
    c = mix(mix(uMid, uBot, smoothstep(0.0, -0.25, y)), mix(uC1, uC2, smoothstep(0.45, 0.8, m + n * 0.4)), v * 0.92 * far + 0.0); }
#elif THEME == 1
  // candy: strawberry milk swirls and pastel bands
  c = mix(c, uC3, smoothstep(0.35, 0.65, sin(y * 22.0 + sin(d.x * 5.0 + uTime * 0.1) * 1.4) * 0.5 + 0.5) * 0.25 * step(0.0, y));
  if (y < 0.0) { float w = sin(q.x * 0.35 + sin(q.y * 0.3 + uTime * 0.15) * 2.2 + uTime * 0.1), n = fb(q * 0.22 + w * 0.35);
    float s = smoothstep(0.42, 0.5, fract(n * 3.2 + uTime * 0.02)) * smoothstep(0.98, 0.9, fract(n * 3.2 + uTime * 0.02));
    c = mix(mix(uMid, uBot, smoothstep(0.0, -0.3, y)), mix(uC1, uC2, s), 0.85 * far); }
#elif THEME == 2
  // ice: aurora above, dark water with drifting floes below
  float st = step(0.9965, h2(floor(d.xz / (abs(y) + 0.3) * 90.0))) * smoothstep(0.05, 0.4, y); c += st * 0.9; g = st;
  float a = atan(d.x, d.z), au = fb(vec2(a * 4.0 + uTime * 0.03, y * 1.5 - uTime * 0.02)); float band = smoothstep(0.35, 0.75, au) * smoothstep(0.02, 0.2, y) * smoothstep(0.75, 0.25, y);
  c += mix(uC1, uC3, smoothstep(0.1, 0.5, y)) * band * (0.75 + 0.25 * sin(a * 60.0 + uTime)) * 0.9; g += band * 0.5;
  if (y < 0.0) { float n = vn(q * 0.55 + 3.0) * 0.6 + vn(q * 1.7) * 0.25; float fl = smoothstep(0.52, 0.55, n); float rip = fb(q * 1.2 + uTime * 0.12);
    c = mix(mix(uMid, uBot, smoothstep(0.0, -0.25, y)) + rip * 0.10, mix(uC2, vec3(1.0), smoothstep(0.55, 0.75, n)), fl * 0.75 * far); }
#elif THEME == 3
  // haunted: huge moon, crawling fog
  float m = smoothstep(0.9845, 0.9860, sun); float cr = fb(d.xy * 16.0 + 4.0); c = mix(c, mix(vec3(1.0, 0.96, 0.78), vec3(0.86, 0.80, 0.66), smoothstep(0.45, 0.62, cr)), m); c += vec3(0.9, 0.85, 0.6) * pow(sun, 24.0) * 0.30; g = m * 0.55;
  float st = step(0.997, h2(floor(d.xz / (abs(y) + 0.3) * 80.0))) * smoothstep(0.05, 0.4, y) * (1.0 - m); c += st * 0.7;
  float cl = smoothstep(0.45, 0.8, fb(vec2(a_(d) * 3.0 + uTime * 0.015, y * 7.0))); c = mix(c, uC1 * 0.6, cl * 0.55 * smoothstep(0.0, 0.15, y));
  if (y < 0.0) { float n = fb(q * 0.14 + vec2(uTime * 0.07, uTime * 0.02)), k = fb(q * 0.33 - uTime * 0.05); c = mix(mix(uMid, uBot, smoothstep(0.0, -0.25, y)), mix(uC1, uC2, k), smoothstep(0.3, 0.8, n + k * 0.25) * 0.85 * far); }
#elif THEME == 4
  // lava ocean with cooling crust
  float sm = fb(vec2(a_(d) * 2.5, y * 5.0 - uTime * 0.03)); c = mix(c, uC1 * 0.5, smoothstep(0.4, 0.8, sm) * 0.7); c += uC2 * pow(max(1.0 - abs(y) * 3.0, 0.0), 3.0) * 0.45;
  if (y < 0.0) { vec2 w = q * 0.30 + vec2(uTime * 0.04, uTime * 0.016); float n = fb(w + fb(w * 1.5 + uTime * 0.025) * 1.0); float e = abs(n - 0.5), cr = smoothstep(0.075, 0.0, e), pool = smoothstep(0.40, 0.27, n);
    vec3 crust = uC1 * (0.55 + 0.9 * vn(q * 1.3)), hot = mix(uC2, uC3, max(smoothstep(0.45, 1.0, cr) * 0.75, pool * 0.45)); float k = max(cr * cr, pool); c = mix(crust, hot * 0.86, k); g = k * 0.26 * far; c = mix(mix(uMid, uBot, 0.6), c, 0.3 + 0.7 * far); }
#else
  // the internet: synth sun, neon grid, falling packets
  float s = smoothstep(0.955, 0.957, sun); float str = step(0.0, sin((d.y - uSunD.y) * 150.0) + 0.35 + (d.y - uSunD.y) * 9.0); vec3 sc = mix(vec3(1.0, 0.25, 0.65), vec3(1.0, 0.85, 0.3), smoothstep(-0.25, 0.25, d.y - uSunD.y)); c = mix(c, sc, s * str); g = s * str * 0.7; c += vec3(0.9, 0.2, 0.7) * pow(sun, 10.0) * 0.35;
  float st = step(0.996, h2(floor(d.xz / (abs(y) + 0.3) * 85.0))) * smoothstep(0.05, 0.3, y) * (1.0 - s); c += st; g += st;
  if (y < 0.0) { vec2 f = abs(fract(q * 0.36 + vec2(0.0, uTime * 0.10)) - 0.5); float w = 0.007 + dist * 0.00045; float ln = smoothstep(w * 2.2, w * 0.5, min(0.5 - f.x, 0.5 - f.y));
    vec2 cell = floor(q * 0.36 + vec2(0.0, uTime * 0.10)); float on = step(0.93, h2(cell + floor(uTime * 0.7))); c = mix(uBot, uMid, smoothstep(-0.35, 0.0, y)); c += uC1 * ln * far * 0.55 + uC2 * on * 0.22 * far; g = (ln * 0.42 + on * 0.16) * far; }
#endif
  gl_FragColor = vec4(c, mix(clamp(g, 0.0, 1.0), 1.0, uAlpha));
}`.replace(/a_\(d\)/g, 'atan(d.x, d.z)');

// ---- post ------------------------------------------------------------------
export const quadVS = /* glsl */ `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
export const prefilterFS = /* glsl */ `uniform sampler2D tMap; uniform vec2 uPx; varying vec2 vUv;
vec3 s(vec2 o) { vec4 c = texture2D(tMap, vUv + o * uPx); return c.rgb * c.a; }
void main() { gl_FragColor = vec4((s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1))) * 0.25, 1.0); }`;
export const downFS = /* glsl */ `uniform sampler2D tMap; uniform vec2 uPx; varying vec2 vUv;
void main() { vec3 c = texture2D(tMap, vUv).rgb * 4.0; c += texture2D(tMap, vUv + vec2(-1, -1) * uPx).rgb + texture2D(tMap, vUv + vec2(1, -1) * uPx).rgb + texture2D(tMap, vUv + vec2(-1, 1) * uPx).rgb + texture2D(tMap, vUv + vec2(1, 1) * uPx).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }`;
export const upFS = /* glsl */ `uniform sampler2D tMap, tAdd; uniform vec2 uPx; uniform float uK; varying vec2 vUv;
void main() { vec3 c = vec3(0.0);
  c += texture2D(tMap, vUv + vec2(-1, 0) * uPx).rgb + texture2D(tMap, vUv + vec2(1, 0) * uPx).rgb + texture2D(tMap, vUv + vec2(0, -1) * uPx).rgb + texture2D(tMap, vUv + vec2(0, 1) * uPx).rgb;
  c += (texture2D(tMap, vUv + vec2(-0.5, 0.5) * uPx).rgb + texture2D(tMap, vUv + vec2(0.5, 0.5) * uPx).rgb + texture2D(tMap, vUv + vec2(0.5, -0.5) * uPx).rgb + texture2D(tMap, vUv + vec2(-0.5, -0.5) * uPx).rgb) * 2.0;
  gl_FragColor = vec4(c / 12.0 * uK + texture2D(tAdd, vUv).rgb, 1.0); }`;
export const compositeFS = /* glsl */ `
uniform sampler2D tScene, tBloom; uniform float uBloom, uVig, uTime, uAb, uAspect, uSat; uniform vec4 uFlash; uniform vec4 uWave[4]; uniform vec3 uVigCol;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 uv = vUv, as = vec2(uAspect, 1.0);
  for (int i = 0; i < 4; i++) { vec4 w = uWave[i]; if (w.w > 0.0) { vec2 p = (vUv - w.xy) * as; float r = length(p), k = smoothstep(0.07, 0.0, abs(r - w.z)); uv -= normalize(p + 1e-5) / as * k * w.w; } }
  vec3 c = texture2D(tScene, uv).rgb;
  if (uAb > 0.0) { vec2 o = (vUv - 0.5) * uAb; c.r = texture2D(tScene, uv + o).r; c.b = texture2D(tScene, uv - o).b; }
  vec3 b = texture2D(tBloom, uv).rgb * uBloom;
  c += b * (1.0 - c * 0.45);
  float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, uSat);
  vec2 v = (vUv - 0.5) * vec2(1.0, 0.92); c = mix(c, c * uVigCol, smoothstep(0.32, 0.78, length(v)) * uVig);
  c = mix(c, uFlash.rgb, uFlash.a);
  c += (h(vUv * 731.0 + fract(uTime)) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`;
