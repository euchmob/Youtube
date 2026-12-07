// GLSL snippets and a helper to add procedural detail to three.js standard materials.

export const NOISE_GLSL = /* glsl */ `
vec3 n_mod289(vec3 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 n_mod289(vec4 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 n_permute(vec4 x){ return n_mod289(((x*34.0)+1.0)*x); }
vec4 n_taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = n_mod289(i);
  vec4 p = n_permute(n_permute(n_permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = n_taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
float fbm3(vec3 p, int oct){
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) { if (i >= oct) break; s += a * snoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s;
}
// screen-space derivative bump (Mikkelsen), view-space position and normal
vec3 bumpNormal(vec3 surf_pos, vec3 surf_norm, float hgt, float strength, float faceDir) {
  vec2 dHdxy = vec2(dFdx(hgt), dFdy(hgt)) * strength;
  vec3 vSigmaX = dFdx(surf_pos);
  vec3 vSigmaY = dFdy(surf_pos);
  vec3 R1 = cross(vSigmaY, surf_norm);
  vec3 R2 = cross(surf_norm, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDir;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
`;

/**
 * Patch a MeshStandard/Physical material:
 *  opts.space: 'world' | 'object'
 *  opts.vars: extra uniforms {name: {value}}
 *  opts.color: GLSL statements modifying `diffuseColor.rgb` (have `P` = position in chosen space, `N0` world normal)
 *  opts.rough: GLSL statements modifying `roughnessFactor`
 *  opts.height: GLSL expression for bump height (float), opts.bump: strength
 *  opts.header: extra GLSL functions
 */
export function patchMaterial(material, opts) {
  const space = opts.space || 'world';
  const uniforms = opts.vars || {};
  material.userData.patchUniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const uniformDecl = Object.keys(uniforms).map((k) => {
      const v = uniforms[k].value;
      const t = typeof v === 'number' ? 'float' : v.isVector2 ? 'vec2' : v.isVector3 ? 'vec3' : v.isColor ? 'vec3' : v.isVector4 ? 'vec4' : 'float';
      return `uniform ${t} ${k};`;
    }).join('\n');
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPP;\nvarying vec3 vWN;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        #ifdef USE_INSTANCING
          vec4 pp4 = ${space === 'world' ? 'modelMatrix * instanceMatrix * vec4(transformed, 1.0)' : 'vec4(transformed, 1.0)'};
        #else
          vec4 pp4 = ${space === 'world' ? 'modelMatrix * vec4(transformed, 1.0)' : 'vec4(transformed, 1.0)'};
        #endif
        vPP = pp4.xyz;
        vWN = normalize(mat3(modelMatrix) * objectNormal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPP;\nvarying vec3 vWN;\n${uniformDecl}\n${NOISE_GLSL}\n${opts.header || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 P = vPP; vec3 N0 = normalize(vWN); ${opts.color || ''} }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n{ vec3 P = vPP; vec3 N0 = normalize(vWN); ${opts.rough || ''} }`);
    if (opts.height) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 P = vPP; vec3 N0 = normalize(vWN); float hh = ${opts.height}; normal = bumpNormal(-vViewPosition, normal, hh, ${(opts.bump ?? 1).toFixed(5)}, faceDirection); }`);
    }
    if (opts.extra) opts.extra(shader);
  };
  material.customProgramCacheKey = () => (opts.key || Math.random().toString());
  return material;
}
