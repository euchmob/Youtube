// One lighting model for the whole game: sun + two shadow cascades + baked terrain light,
// sky-coloured ambient and reflections, up to four point lights, and fog that takes its colour from the sky.
import { THREE, V } from './core.js';

const dummy = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); dummy.needsUpdate = true;
export const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
const v4 = () => new THREE.Vector4(0, -9999, 0, 1);
export const U = {
  uTime: { value: 0 }, uSunDir: { value: V(-.584, .358, -.729).normalize() }, uSunCol: { value: new THREE.Color(2.6, 2.1, 1.4) },
  uAmbT: { value: new THREE.Color(.4, .5, .7) }, uAmbB: { value: new THREE.Color(.25, .2, .14) },
  uSkyA: { value: dummy }, uSkyB: { value: dummy }, uSkyMix: { value: 0 }, uSkyGain: { value: new THREE.Vector2(6, 6) },
  uFog: { value: new THREE.Vector4(.0016, .012, 20, 1) }, uFogTint: { value: new THREE.Color(1, 1, 1) },
  uHeight: { value: dummy }, uLight: { value: white }, uMacro: { value: white },
  uShA: { value: null }, uShAM: { value: new THREE.Matrix4() }, uShN: { value: new THREE.Matrix3() }, uShB: { value: null }, uShBM: { value: new THREE.Matrix4() }, uShK: { value: new THREE.Vector4(1, 1, 1 / 1024, 1 / 2048) },
  uPL: { value: [v4(), v4(), v4(), v4()] }, uPC: { value: [V(), V(), V(), V()] },
  uWind: { value: new THREE.Vector4(.8, .6, 1, 0) }, uHero: { value: new THREE.Vector4(0, 0, 0, 1) }, uFlash: { value: 0 }, uFill: { value: new THREE.Vector4(.05, .05, .05, 1) }, uUnder: { value: V(0, 0, 0) },
};
export const COMMON = /* glsl */`
#define SZ 1600.
uniform highp float uTime; uniform vec3 uSunDir, uSunCol, uAmbT, uAmbB, uFogTint; uniform vec4 uFog, uWind, uHero; uniform sampler2D uSkyA, uSkyB; uniform float uSkyMix; uniform vec2 uSkyGain;
vec2 skyUV(vec3 d){ return vec2(atan(d.x,d.z)*.15915494, (asin(clamp(d.y,-1.,1.))*57.29578+10.)*.01); }
vec3 skyTex(vec3 d,float lod){ vec2 u=skyUV(d); u.y=clamp(u.y,.02,.992); vec3 a=textureLod(uSkyA,u,lod).rgb*uSkyGain.x; if(uSkyMix>.003) a=mix(a,textureLod(uSkyB,u,lod).rgb*uSkyGain.y,uSkyMix); return a; }
vec3 fogColor(vec3 d){ return skyTex(normalize(vec3(d.x,max(d.y,0.)*.7+.035,d.z)),4.6)*uFogTint; }
float fogAmount(vec3 cam,vec3 d,float t){ float b=uFog.y; float k=uFog.x*exp(-max(cam.y-uFog.z,-20.)*b); float y=d.y*b; float a=abs(y)<1e-4? k*t : k*(1.-exp(-clamp(t*y,-30.,30.)))/y; return (1.-exp(-max(a,0.)))*uFog.w; }
`;
export const TERRAIN_SAMPLE = /* glsl */`
uniform highp sampler2D uHeight; uniform sampler2D uLight, uMacro;
float hAt(vec2 p){ vec2 g=(p/SZ+.5)*1024.; g=clamp(g,vec2(0.),vec2(1023.999)); ivec2 i=ivec2(g); vec2 f=g-vec2(i); float a=texelFetch(uHeight,i,0).r,b=texelFetch(uHeight,i+ivec2(1,0),0).r,c=texelFetch(uHeight,i+ivec2(0,1),0).r,d=texelFetch(uHeight,i+ivec2(1,1),0).r; return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
vec2 mapUV(vec2 p){ return vec2(p.x/SZ+.5,.5-p.y/SZ)*(1024./1025.)+.5/1025.; }
`;
export const LIGHTING = /* glsl */`
uniform highp sampler2DShadow uShA, uShB; uniform mat4 uShAM, uShBM; uniform mat3 uShN; uniform vec4 uShK; uniform vec4 uPL[4]; uniform vec3 uPC[4]; uniform float uFlash; uniform vec4 uFill; uniform vec3 uUnder;
float shTap(highp sampler2DShadow s,vec3 p){ return texture(s,p); }
float sunShadow(vec3 w,vec3 n){
  float s=1.;
  if(uShK.y>.5){ vec3 q=(uShBM*vec4(w+n*(uShK.w*1140.),1.)).xyz; if(all(greaterThan(q.xy,vec2(.002)))&&all(lessThan(q.xy,vec2(.998)))&&q.z<1.){ float t=uShK.w*1.2;
    #ifdef SH_FAST
      s=(shTap(uShB,q+vec3(t*.8,t*.6,0))+shTap(uShB,q-vec3(t*.8,t*.6,0)))*.5;
    #else
      s=(shTap(uShB,q+vec3(t,t*.4,0))+shTap(uShB,q+vec3(-t*.4,t,0))+shTap(uShB,q+vec3(-t,-t*.4,0))+shTap(uShB,q+vec3(t*.4,-t,0)))*.25;
    #endif
  } }
  if(uShK.x>.5){ vec3 q=(uShAM*vec4(w+n*(uShK.z*50.),1.)).xyz; vec2 e=abs(q.xy-.5); float m=max(e.x,e.y); if(m<.5&&q.z<1.){ float t=uShK.z*1.1;
    // each tap is compared with the surface's own depth at that spot, so flat ground in a low sun has no stripes
    #ifdef SH_FAST
      float a=(shTap(uShA,q+vec3(-t*.6,t*.8,0))+shTap(uShA,q+vec3(t*.6,-t*.8,0)))*.5;
    #else
      vec3 pk=uShN*n; float pz=t/((pk.z<0.?-1.:1.)*max(abs(pk.z),.22)), zx=-pk.x*pz, zy=-pk.y*pz;
      float a=(shTap(uShA,q+vec3(t,t*.4,zx+zy*.4))+shTap(uShA,q+vec3(-t*.4,t,zy-zx*.4))+shTap(uShA,q+vec3(-t,-t*.4,-zx-zy*.4))+shTap(uShA,q+vec3(t*.4,-t,zx*.4-zy)))*.25;
    #endif
    s=min(s,mix(a,1.,smoothstep(.42,.5,m))); } }
  return s;
}
vec3 gSky; // the sky low in the direction of the eye: gives the fog its colour, and rough ground its faint shine
vec3 envB(vec3 f0,float r,float nv){ vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04); vec4 k=r*c0+c1; float a=min(k.x*k.x,exp2(-9.28*nv))*k.x+k.y; vec2 ab=vec2(-1.04,1.04)*a+k.zw; return f0*ab.x+ab.y; }
vec3 lit(vec3 alb,vec3 n,vec3 v,vec3 w,float rough,float metal,float ao,float sh,float trans){
  float nl=dot(n,uSunDir), nv=clamp(dot(n,v),.02,1.); vec3 dif=alb*(1.-metal), f0=mix(vec3(.04),alb,metal);
  vec3 sun=uSunCol*sh; float d=max(nl,0.); vec3 c=dif*sun*mix(d,max((nl+.45)/1.45,0.),trans);
  c+=dif*sun*trans*.85*pow(max(dot(-v,uSunDir),0.),3.);
  vec3 h=normalize(uSunDir+v); float nh=max(dot(n,h),0.), lh=max(dot(uSunDir,h),.1), a=rough*rough, a2=a*a+.0004, dd=nh*nh*(a2-1.)+1.; c+=sun*d*f0*min(a2/(dd*dd)*.25/(lh*lh*(rough+.5)),14.);
  vec3 am=mix(uAmbB,uAmbT,n.y*.5+.5); am+=uAmbT*max(-dot(n.xz,normalize(uSunDir.xz)),0.)*.6*(1.-abs(n.y)*.5); vec3 r=reflect(-v,n);
  #ifdef ENV_FOG
    vec3 e=gSky;
  #else
    vec3 e=skyTex(vec3(r.x,abs(r.y)*.9+.04,r.z),1.5+rough*5.);
  #endif
  e=mix(e*.35*(uAmbB*2.+.12),e,smoothstep(-.25,.2,r.y));
  #ifdef IS_CHAR
    e=max(e,mix(uAmbB*.55,uAmbT*.85,smoothstep(-.5,.5,r.y))); am*=1.2; c+=(dif+f0*.4)*uUnder*clamp(.55-n.y*.65,0.,1.)*ao; c+=dif*uFill.rgb*(.3+.8*max(dot(n,v),0.))*ao+uFill.rgb*pow(1.-nv,3.)*(.25+.75*max(n.y*.6+.4,0.))*ao*(.5+metal);
  #endif
  am*=uFill.w; c+=dif*am*ao+e*envB(f0,rough,nv)*ao*mix(.55,1.,sh);
  vec3 pl=vec3(0.); for(int i=0;i<4;i++){ vec3 l=uPL[i].xyz-w; float q=dot(l,l)*uPL[i].w; if(q<1.){ float at=(1.-q)*(1.-q)/(1.+q*14.); vec3 ld=normalize(l); float k=max(dot(n,ld)*.8+.2,0.); pl+=dif*uPC[i]*at*k; vec3 hh=normalize(ld+v); float s2=max(dot(n,hh),0.); pl+=uPC[i]*f0*at*pow(s2,mix(90.,8.,rough))*mix(3.,.5,rough); } } c+=pl/(1.+.55*max(pl.r,max(pl.g,pl.b)));
  return c;
}`;
let id = 0;
/** Build a material. Everything optional:
 *  map, nmap (xy + roughness), emap (emissive), tint, rough, metal, emit, uv (scale), vcol (r=ao g=cover b=glow), cover (moss/snow colour),
 *  alpha (test), double, trans, wind ('leaf'), blend, bakedSun, fade, ghost, extra glsl */
export function mk(o = {}) {
  const D = {}; const u = {
    ...U, uMap: { value: o.map || white }, uNmap: { value: o.nmap || dummy }, uEmap: { value: o.emap || white }, uMmap: { value: o.mmap || white },
    uTint: { value: new THREE.Color(o.tint || '#fff').multiplyScalar(o.tintK ?? 1) }, uPar: { value: new THREE.Vector4(o.rough ?? .9, o.metal ?? 0, o.uv ?? 1, o.trans ?? 0) },
    uEmit: { value: o.emit ? new THREE.Color(o.emit).multiplyScalar(o.emitK ?? 1) : new THREE.Color(0, 0, 0) }, uCover: { value: new THREE.Color(o.cover || '#000') }, uCovK: { value: o.coverK ?? .5 }, uFade: { value: 1 }, uHit: { value: new THREE.Vector4(1, .3, .2, 0) }, ...(o.uniforms || {}),
  };
  if (o.map) D.USE_CMAP = 1; if (o.nmap) D.USE_NMAP = 1; if (o.emap) D.USE_EMAP = 1; if (o.mmap) D.USE_MMAP = 1; if (o.emit) D.USE_EMIT = 1; if (o.vcol) D.USE_VC = 1; if (o.cover) D.USE_COVER = 1;
  if (o.alpha) D.USE_ALPHA = Number(o.alpha).toFixed(2); if (o.wind) D.USE_WIND = 1; if (o.bakedSun !== false) D.USE_BAKED = 1; if (o.fade) D.USE_FADE = 1; if (o.char) D.IS_CHAR = 1; if (o.nofog) D.NO_FOG = 1; if (o.box) D.USE_BOX = 1; if (o.unlit) D.UNLIT = 1; if (o.tri) D.USE_TRI = 1; if (o.keepN) D.KEEP_N = 1;
  Object.assign(D, o.defines || {});
  const vert = /* glsl */`
    #include <common>
    #include <skinning_pars_vertex>
    ${COMMON}${TERRAIN_SAMPLE}
    attribute vec4 col4; varying vec3 vW,vN; varying vec2 vUv; varying vec4 vC; varying float vBS; varying vec3 vI; uniform vec4 uPar;
    ${o.vpars || ''}
    void main(){
      vUv=uv; vC=vec4(1.); vI=vec3(1.);
      #ifdef USE_VC
        vC=col4;
      #endif
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      vec3 transformed=position;
      ${o.vert || ''}
      #include <skinning_vertex>
      vec4 wp=vec4(transformed,1.);
      vec3 nn=objectNormal;
      #ifdef USE_INSTANCING
        wp=instanceMatrix*wp; mat3 im=mat3(instanceMatrix); nn=im*(nn/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));
        #ifdef USE_INSTANCING_COLOR
          vI=instanceColor;
        #endif
        #ifdef USE_BOX
          vec3 sc=vec3(length(im[0]),length(im[1]),length(im[2])); vec3 bp=position*sc+instanceMatrix[3].xyz*.37; vec3 an=abs(normal/sc); vUv=an.y>max(an.x,an.z)?bp.xz:(an.x>an.z?bp.zy:bp.xy);
        #endif
      #elif defined(USE_BOX)
        vec3 an=abs(normal); vUv=an.y>max(an.x,an.z)?position.xz:(an.x>an.z?position.zy:position.xy);
      #endif
      vUv*=uPar.z;
      wp=modelMatrix*wp; vN=normalize(mat3(modelMatrix)*nn);
      #ifdef USE_WIND
        { float ph=dot(wp.xz,vec2(.13,.09)); float k=vC.b; wp.xyz+=vec3(sin(uTime*1.7+ph*3.)+.5*sin(uTime*3.9+ph*9.+position.y),.35*sin(uTime*2.3+ph*5.),cos(uTime*1.4+ph*4.))*k*.16*uWind.z; }
      #endif
      ${o.vworld || ''}
      vW=wp.xyz; vBS=1.;
      #if defined(USE_BAKED) && !defined(DEPTH_ONLY)
        vBS=mix(textureLod(uLight,mapUV(wp.xz),0.).r,1.,smoothstep(9.,42.,wp.y-hAt(wp.xz)));
      #endif
      gl_Position=projectionMatrix*viewMatrix*wp;
      ${o.vend || ''}
    }`;
  const frag = /* glsl */`
    ${COMMON}${LIGHTING}
    varying vec3 vW,vN; varying vec2 vUv; varying vec4 vC; varying float vBS; varying vec3 vI;
    uniform sampler2D uMap,uNmap,uEmap,uMmap; uniform vec3 uTint,uEmit,uCover; uniform vec4 uPar,uHit; uniform float uCovK,uFade;
    ${o.fpars || ''}
    void main(){
      vec4 tx=vec4(1.);
      vec3 n0=normalize(vN);
      #ifdef USE_TRI
        vec3 tw=pow(abs(n0),vec3(5.)); tw/=tw.x+tw.y+tw.z; vec3 tp=vW*uPar.z;
        tx=texture2D(uMap,tp.zy)*tw.x+texture2D(uMap,tp.xz)*tw.y+texture2D(uMap,tp.xy)*tw.z;
      #elif defined(USE_CMAP)
        tx=texture2D(uMap,vUv);
      #endif
      #ifdef USE_ALPHA
        if(tx.a<USE_ALPHA) discard;
      #endif
      #ifdef USE_FADE
        { vec2 q=floor(gl_FragCoord.xy); float dz=fract(52.9829189*fract(dot(q,vec2(.06711056,.00583715)))); if(dz>uFade) discard; }
      #endif
      vec3 alb=tx.rgb*uTint*vI; float rough=uPar.x, metal=uPar.y, ao=vC.r; vec3 n=n0;
      #ifndef KEEP_N
        if(!gl_FrontFacing) n=-n;
      #endif
      vec3 v=cameraPosition-vW; float dist=length(v); v/=dist;
      #ifdef USE_TRI
        { vec3 a=texture2D(uNmap,tp.zy).rgb,b=texture2D(uNmap,tp.xz).rgb,c0=texture2D(uNmap,tp.xy).rgb; vec3 d=vec3(0.,a.y*2.-1.,a.x*2.-1.)*tw.x+vec3(b.x*2.-1.,0.,b.y*2.-1.)*tw.y+vec3(c0.x*2.-1.,c0.y*2.-1.,0.)*tw.z; 
#ifndef TRI_N
#define TRI_N 1.1
#endif
 n=normalize(n+d*TRI_N); rough*=a.z*tw.x+b.z*tw.y+c0.z*tw.z; }
      #elif defined(USE_NMAP)
        vec4 nt=texture2D(uNmap,vUv); vec2 nx=(nt.xy*2.-1.); vec3 q0=dFdx(vW),q1=dFdy(vW); vec2 s0=dFdx(vUv),s1=dFdy(vUv); vec3 N=n; vec3 q1p=cross(q1,N),q0p=cross(N,q0); vec3 T=q1p*s0.x+q0p*s1.x,B=q1p*s0.y+q0p*s1.y; float dt=max(dot(T,T),dot(B,B)); float sc=dt==0.?0.:inversesqrt(dt); n=normalize(T*(nx.x*sc)+B*(nx.y*sc)+N*sqrt(max(1.-dot(nx,nx),.05))); rough*=nt.b;
      #endif
      #ifdef USE_MMAP
        { vec3 mm=texture2D(uMmap,vUv).rgb; ao*=mm.r; metal=mm.b; }
      #endif
      #ifdef USE_COVER
        { float cv=smoothstep(uCovK,uCovK+.35,n.y*.75+vC.g*.6+(tx.g-.35)*.5); alb=mix(alb,uCover*(.7+tx.g*.8),cv); rough=mix(rough,.95,cv); }
      #endif
      vec3 emi=vec3(0.);
      #ifdef USE_EMIT
        emi=uEmit;
        #ifdef USE_EMAP
          emi*=texture2D(uEmap,vUv).rgb;
        #endif
        #ifdef EMIT_VC
          emi*=vC.b;
        #endif
      #endif
      ${o.frag || ''}
      #ifndef NO_FOG
        gSky=skyTex(normalize(vec3(-v.x,max(-v.y,0.)*.7+.035,-v.z)),4.6);
      #endif
      vec3 c;
      #ifdef UNLIT
        c=alb+emi;
      #else
        float sh=sunShadow(vW,normalize(vN))*vBS;
        ${o.sh || ''}
        c=lit(alb,n,v,vW,clamp(rough,.06,1.),metal,ao,sh,uPar.w)+emi;
        #ifdef IS_CHAR
          { float f=pow(1.-clamp(dot(n,v),0.,1.),3.); c+=(uSunCol*.10*sh+uAmbT*.22)*f*(.35+alb*2.)*ao; c+=uHit.rgb*uHit.a*(.25+f); }
        #endif
      #endif
      ${o.post || ''}
      #ifndef NO_FOG
        c=mix(c,gSky*uFogTint,fogAmount(cameraPosition,-v,dist));
      #endif
      gl_FragColor=vec4(c,${o.outA || '1.'});
    }`;
  const mt = { uniforms: u, vertexShader: vert, fragmentShader: frag, defines: D, side: o.double ? THREE.DoubleSide : THREE.FrontSide };
  if (o.blend) { Object.assign(mt, { transparent: true, depthWrite: false }); if (o.blend === 'add') { mt.blending = THREE.CustomBlending; mt.blendSrc = THREE.OneFactor; mt.blendDst = THREE.OneFactor; mt.blendSrcAlpha = THREE.ZeroFactor; mt.blendDstAlpha = THREE.OneFactor; } else { mt.blending = THREE.CustomBlending; mt.blendSrc = THREE.SrcAlphaFactor; mt.blendDst = THREE.OneMinusSrcAlphaFactor; mt.blendSrcAlpha = THREE.ZeroFactor; mt.blendDstAlpha = THREE.OneFactor; } }
  const m = new THREE.ShaderMaterial(mt); m.name = o.name || 'mk' + (++id);
  // depth-only twin for the shadow passes, same vertex deformation and alpha test
  if (!o.blend) {
    const d = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vert, defines: { ...D, DEPTH_ONLY: 1 }, side: o.shadowSide ?? THREE.DoubleSide, colorWrite: false,
      fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; void main(){
        #ifdef USE_ALPHA
          if(texture2D(uMap,vUv).a<USE_ALPHA) discard;
        #endif
        gl_FragColor=vec4(1.); }` });
    m.userData.depth = d;
  }
  return m;
}
