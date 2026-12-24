// Everything the graphics card runs. One light model for clay, ground and water, so the whole world sits in the same air.
import { CELL } from './table.js';
export const glsl = (s) => s;

// In front of every program: by the book smoothstep is undefined when its edges come the wrong way round or fall together. Cards mostly draw it all the same; this one always does.
const SAFE = ['float', 'vec2', 'vec3'].map((t) => `${t} ss(float a,float b,${t} x){float d=b-a; ${t} t=clamp((x-a)/(d==0.?1e-6:d),0.,1.);return t*t*(3.-2.*t);}\n`).join('') + '#define smoothstep ss\n';
export const program = (o) => ({ glslVersion: '300 es', ...o, vertexShader: SAFE + o.vertexShader, fragmentShader: SAFE + o.fragmentShader });

// shared light: sun with soft shadow, sky from above, warm bounce from below, a studio window for the gloss
export const LIGHT = `
uniform vec3 uSun,uSunCol,uSky,uGnd,uTop,uRim,uFogCol,uCam; uniform vec4 uFog; // near, far, low, strength of depth haze
uniform mat4 uSMat; uniform float uSMTexel,uShOn,uTime,uClouds; uniform highp sampler2DShadow uSM; uniform highp sampler3D uN3,uG3,uC3;
uniform vec4 uLamp[4]; uniform vec3 uLampC[4];
// shade of the clouds that drift by, and gusts of wind that run over the ground in waves (1 where the wind is right now)
float cloudAt(vec3 P){ if(uClouds<=0.)return 1.; vec2 p=(P.xz-uSun.xz/uSun.y*P.y)*.030; return 1.-uClouds*smoothstep(.50,.63,texture(uN3,vec3(p.x+uTime*.0085,.37,p.y+uTime*.0032)).x); }
float gust(vec2 p){ return smoothstep(.50,.70,texture(uN3,vec3(p.x*.052-uTime*.050,p.y*.052-uTime*.017,uTime*.004)).x); }
float shadowAt(vec3 P,vec3 N){
  if(uShOn<.5)return 1.; float cs=cloudAt(P),nl=clamp(dot(N,uSun),0.,1.);
  vec4 q=uSMat*vec4(P+N*(.012+.03*(1.-nl)),1.); if(q.x<.002||q.y<.002||q.x>.998||q.y>.998||q.z>1.)return cs;
  float s=0.,e=uSMTexel*1.15; for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture(uSM,vec3(q.xy+vec2(i,j)*e,q.z-.0009)); return s/9.*cs;
}
// what a shiny surface sees when it looks in direction r
vec3 envAt(vec3 r,float ro){
  float y=r.y; vec3 c=mix(uGnd,uSky,smoothstep(-.35-.3*ro,.3+.3*ro,y)); c=mix(c,uTop,smoothstep(.15,1.,y)*.55);
  vec3 s=normalize(vec3(uSun.x,.55,uSun.z)); vec3 u=normalize(cross(s,vec3(0,1,0))),v=cross(u,s); float f=dot(r,s); vec2 w=vec2(dot(r,u),dot(r,v))/max(f,.05); float b=.03+.55*ro;
  float win=f>0.?smoothstep(.36+b,.36-b*.5,abs(w.x))*smoothstep(.3+b,.3-b*.5,abs(w.y)):0.; float bar=smoothstep(.0,.02+b*.6,abs(w.x)+.0)*smoothstep(.0,.02+b*.6,abs(w.y)); win*=mix(1.,.35+.65*bar,1.-ro);
  c+=uSunCol*win*1.7*(1.-ro*.75);
  vec3 s2=normalize(vec3(-uSun.x,.25,-uSun.z)); c+=uRim*pow(max(dot(r,s2),0.),mix(14.,3.,ro))*.55;
  return c;
}
struct Mat{vec3 col;float ro,me,tr,th,fz,ao;vec3 em;};
float edge(float d){return max(0.,1.-abs(d));} // never below zero: a power of that would be no number at all
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d+1e-5);}
vec3 lit(Mat m,vec3 N,vec3 V,vec3 P,float sh){
  float nl=dot(N,uSun),nv=clamp(dot(N,V),.001,1.),w=m.tr*.45; vec3 w3=vec3(1.,.42,.30)*w; vec3 dif=clamp((nl+w3)/(1.+w3),0.,1.); 
  float s=mix(sh,1.,m.tr*.18); vec3 sunL=uSunCol*dif*s;
  // light that travels through thin parts
  float back=pow(clamp(dot(V,-normalize(uSun+N*.35)),0.,1.),3.)*.9+.18; vec3 through=uSunCol*back*m.tr*m.th*(.35+.65*sh)*clamp(.6-nl*.6,0.,1.);
  float up=N.y*.5+.5; vec3 amb=mix(uGnd,uSky,smoothstep(0.,1.,up))*mix(.82,1.,up); amb=mix(amb,uTop,.18*up); amb*=m.ao*mix(1.,m.ao,.35);
  vec3 lamp=vec3(0.); for(int i=0;i<4;i++){vec4 L=uLamp[i]; if(L.w<=0.)continue; vec3 d=L.xyz-P; float q=dot(d,d); float a=max(0.,1.-q/(L.w*L.w)); a*=a; if(a>0.)lamp+=uLampC[i]*a*(.35+.65*clamp(dot(N,normalize(d)),0.,1.));}
  vec3 dc=m.col*(1.-m.me); vec3 bounce=mix(vec3(1.),m.col*1.25+.1,.35); // folds keep the colour of the clay
  vec3 c=dc*(sunL+amb*mix(bounce,vec3(1.),m.ao)+lamp)+pow(max(m.col,vec3(0.)),vec3(.8))*through;
  float a=max(m.ro*m.ro,.012); vec3 H=normalize(V+uSun); float nh=clamp(dot(N,H),0.,1.),vh=clamp(dot(V,H),0.,1.); vec3 f0=mix(vec3(.045),m.col,m.me),F=f0+(1.-f0)*pow(1.-vh,5.);
  float k=a*.5,G=1./((nv*(1.-k)+k)*(max(nl,0.)*(1.-k)+k)*4.+1e-3); c+=uSunCol*F*min(ggx(nh,a)*G,14.)*max(nl,0.)*sh;
  float fr=pow(1.-nv,4.); vec3 R=reflect(-V,N); vec3 Fe=f0+(max(vec3(1.-m.ro),f0)-f0)*fr; float so=clamp(m.ao*1.25-.15,0.,1.); c+=(envAt(R,m.ro)+m.me*.16)*Fe*so*mix(1.,.55,m.ro)*(1.+m.me*1.1);
  float rim=pow(1.-nv,2.6)*(.35+.65*up)*m.ao; c+=uRim*rim*(.16+.55*m.fz)*(.45+.55*sh)*mix(vec3(1.),m.col*1.4+.15,.55+.35*m.fz);
  return c+m.em;
}
vec3 haze(vec3 c,vec3 P){float d=length(P-uCam); float f=clamp((d-uFog.x)/(uFog.y-uFog.x),0.,1.); f=f*f; float l=clamp((uFog.z-P.y)*uFog.w,0.,1.); f=max(f,l*l*(3.-2.*l)); return mix(c,uFogCol,f);}
`;

// skins: every surface has structure when you come close. h = height for the bump, the colour is changed in place
export const SKINS = `
vec4 n3(vec3 p){return texture(uN3,p);}
// Fine grain: its slope comes ready from uG3 (xyz, the noise itself in w) and is gathered in gS along the axes of the pattern, for every dot by itself. What the dots of the screen can only guess from their neighbours looks like a mosaic from near.
vec3 gS=vec3(0.);
vec3 slope(vec4 g){return (g.xyz*255.-128.)*.2;}
float grain(vec3 p,vec3 s,float a){vec4 g=texture(uG3,p*s);gS+=slope(g)*s*a;return g.w;}
float gW=0.; // how much of the pattern one dot of the screen covers. Nothing is drawn finer than that
float ramp(float a,float b,float x,out float d){float u=clamp((x-a)/(b-a),0.,1.);d=6.*u*(1.-u)/(b-a);return u*u*(3.-2.*u);} // smoothstep, and how steep it is there
// The cells of n3, but worked out for this very dot, so their edges are clean from any distance. x how far to the middle of the cell, y how far to its border, ga and gb which way the two grow with p, id a number of its own for every cell
vec2 cell3(vec3 p,out vec3 ga,out vec3 gb,out float id){
  vec3 q=fract(p); ivec3 t=min(ivec3(q*64.),63),b=t>>3; uvec4 r=uvec4(texelFetch(uC3,t,0)*255.+.5); uint v=r.x|(r.y<<8)|(r.z<<16)|(r.w<<24); float d1=9.,d2=9.; ga=gb=vec3(0.,1.,0.); id=0.; q*=8.;
  for(int i=0;i<6;i++){ int c=int(v&31u); v>>=5; if(c>26)break; ivec3 o=b+ivec3(c%3,(c/3)%3,c/9)-1,w=o&7; vec4 f=texelFetch(uC3,ivec3(w.x+w.y*8,w.z,64),0); vec3 e=q-vec3(o)-.12-f.xyz*.76; float d=max(length(e),1e-4); e/=d; if(d<d1){d2=d1;gb=ga;d1=d;ga=e;id=f.w;}else if(d<d2){d2=d;gb=e;} }
  gb=(gb-ga)*8.; ga*=8.; return vec2(d1,d2-d1);
}
float gFlat=1.; // 0 along the lines where a pattern turns the corner to another side: no bumps there
vec2 domUV(vec3 p,vec3 n){vec3 a=abs(n);float hi=max(a.x,max(a.y,a.z)),lo=min(a.x,min(a.y,a.z));gFlat=smoothstep(0.,.07,hi*2.+lo-a.x-a.y-a.z);return a.x>a.y&&a.x>a.z?p.zy:a.y>a.z?p.xz:p.xy;}
vec3 undomUV(vec2 d,vec3 n){vec3 a=abs(n);return a.x>a.y&&a.x>a.z?vec3(0.,d.y,d.x):a.y>a.z?vec3(d.x,0.,d.y):vec3(d,0.);}
float skin(int id,vec3 p,vec3 n,float k,inout Mat m,vec3 V){
  float h=.5;
  if(id==1){ // fur: strands that hang down
    vec3 g=normalize(vec3(n.x*.25,-1.,n.z*.25)-n*dot(vec3(n.x*.25,-1.,n.z*.25),n)+1e-4); vec3 q=p-g*dot(p,g)*.86; q+=(n3(p*.35).xyz-.5)*.10; vec4 u=texture(uG3,q*1.6); vec3 d=slope(u); gS+=(d-g*dot(d,g)*.86)*1.04; float b=n3(q*.7+.3).x,t=u.w*.65+b*.35; h=b*.35; m.col*=mix(1.,.62+.62*t,k); m.ao*=mix(1.,.75+.4*t,k*.6); m.ro=min(1.,m.ro+.1);
  }else if(id==2){ // scales
    vec3 a,b; float r,d; vec2 c=cell3(p*.5,a,b,r); float e=ramp(0.,clamp(gW*8.,.2,.5),c.y,d); gS+=(b*d*(1.-.75*c.x)-a*.75*e)*.5; m.col*=mix(1.,(.80+.26*e)*(.90+.20*r),k); m.ro=mix(m.ro,clamp(m.ro+.25*(1.-e)+.12*(r-.5),.05,1.),k);
  }else if(id==3){ // belly plates
    float f=fract(p.y*.8+p.x*p.x*.02),u=min(f/.18,1.),t=u*u*(3.-2.*u); gS+=vec3(p.x*.04,.8,0.)*(6.*u*(1.-u)/.18*(1.-.35*f)-.35*t); m.col*=mix(1.,.78+.27*t*(1.-.35*f),k); grain(p,vec3(.8),.12);
  }else if(id==4){ // horn, wood grain
    vec3 q=vec3(p.x,p.y*.16,p.z); float a=n3(q*1.1).x,b=grain(p,vec3(2.7,.43,2.7),.5); h=a*.7; m.col*=mix(1.,.72+.55*(h+b*.5-.1),k);
  }else if(id==5){ // wood planks
    vec3 s=vec3(.3,.03,.3); vec4 g=texture(uG3,p*s+.2); float f=fract(g.w*5.)-.5,r=abs(f)*2.,b=grain(p,vec3(3.,.3,3.),.5); gS+=slope(g)*s*5.*sign(f); h=r*.5; m.col*=mix(1.,.66+.5*(h+b*.5),k);
  }else if(id==6){ // veins of a wing or leaf
    vec3 a,b; float r,d; vec2 c=cell3(p*.35,a,b,r); float e=ramp(0.,clamp(gW*5.6,.1,.4),c.y,d); gS-=b*d*.28; m.col*=mix(1.,.74+.3*e,k); m.th*=mix(1.,.7+.3*e,k);
  }else if(id==7){ // woven cloth
    vec2 u=domUV(p,n)*3.1416; float a=sin(u.x*2.)*sin(u.y*2.),c=step(0.,sin(u.x)*sin(u.y)); gS+=undomUV(vec2(cos(u.x*2.)*sin(u.y*2.),sin(u.x*2.)*cos(u.y*2.))*sign(a)*3.1416,n); m.col*=mix(1.,.90+.16*abs(a)+.06*c,k); m.ro=min(1.,m.ro+.15);
  }else if(id==8){ // knitted wool
    vec2 u=domUV(p,n); float o=fract(u.x)-.5,z=o<0.?-1.:1.; u.y+=abs(o)*.9; float r=fract(u.y)*2.-1.,s=abs(o)*4.-1.,A=1.-r*r,B=1.-s*s*s*s*.6,dA=-4.*r; gS+=undomUV(vec2(dA*.9*B-A*9.6*s*s*s,dA*B)*vec2(z,1.),n); m.col*=mix(1.,.6+.5*(A*B+(grain(p,vec3(2.),.35)-.5)*.35),k); m.ro=1.;
  }else if(id==9){ // leather
    vec3 a,b; float r,d; vec2 c=cell3(p*.6,a,b,r); float e=ramp(.02,.02+clamp(gW*9.6,.14,.45),c.y,d); gS+=(b*d*(1.-.5*c.x)-a*.5*e)*.42; grain(p,vec3(.6),.3); m.col*=mix(1.,(.86+.17*e)*(.95+.10*r),k);
  }else if(id==10){ // brushed metal with scratches
    vec2 u=domUV(p,n); vec4 t=texture(uG3,vec3(u.x*.15,u.y*2.2,.3)); float a=t.w,b=n3(p*.22).x; gS+=undomUV(slope(t).xy*vec2(.03,.42),n); m.ro=clamp(m.ro+(a-.45)*.5*k+(b-.5)*.35*k,.06,1.); m.col*=mix(1.,.85+.22*b+.1*a,k);
  }else if(id==11){ // stone
    vec3 x,y; float r,d,a=n3(p*.3).x,b=grain(p,vec3(1.7),.35); vec2 c=cell3(p*.3+(b-.5)*.012,x,y,r); float e=ramp(0.,clamp(gW*4.8,.05,.3),c.y,d); gS+=y*d*.045; h=a*.5; m.col*=mix(1.,(.70+.55*(h+b*.35))*(.82+.18*e)*(.95+.10*r),k); m.ro=min(1.,m.ro+.1);
  }else if(id==12){ // baked dough: pores, grain, toasted spots
    vec3 x,y; float r,d; vec4 g=texture(uG3,p*1.9); vec3 l=slope(g)*1.9; float b=g.w; vec2 c=cell3(p*.55,x,y,r); float o=ramp(.08+.12*r,.24+.10*r,c.x+(b-.5)*.25,d); gS+=l*.4+(x*.55+l*.25)*d*.6; m.col*=mix(vec3(1.),mix(vec3(.62,.45,.32),vec3(1.05),o)*(.82+.32*b),k); float s=smoothstep(.62,.8,n3(p*.17+.4).x); m.col*=mix(vec3(1.),vec3(.86,.68,.5),s*k*.6);
  }else if(id==13){ // sugar, frosting, snow: tiny glints
    vec3 q=p*2.6; float a=grain(p,vec3(2.6),.4),b=n3(p*.4).x; h=.6*b; vec3 r=n3(q*1.3+.17).xyz-.5; float g=pow(clamp(dot(normalize(r+1e-3),V)*.5+.5,0.,1.),26.); m.em+=vec3(1.)*g*k*.75*clamp(dot(n,uSun)+.4,0.,1.); m.col*=mix(1.,.93+.14*a,k);
  }else if(id==14){ // jelly: light and bubbles inside
    vec3 q=p*.42-V*.12,x,y; float r,t=n3(q).x; vec2 c=cell3(q,x,y,r); float R=.06+.15*r,w=max(.02,gW*4.),s=min(c.x/R,1.),b=smoothstep(R+w,R-w,c.x); float f=edge(dot(n,V)); f*=f; m.col*=mix(1.,.82+.4*t,k); m.em+=(m.col*(b*(.10+.55*s*s*s)+f*.18)+b*pow(max(dot(x*.125,normalize(uSun+V)),0.),22.)*.5)*k; m.col=mix(m.col,m.col*m.col*1.05,(1.-f)*.35*k);
  }else if(id==15){ // ice: cracks deep inside
    vec3 q1=p*.3-V*.05,q2=p*.45-V*.16+.3,x,y; vec4 a=n3(q1),b=n3(q2); float r,w=gW*4.; float c1=cell3(q1+(a.yzx-.5)*.02,x,y,r).y,c2=cell3(q2,x,y,r).y,e=smoothstep(max(.03,w),0.,c1)*.6+smoothstep(max(.025,w*1.5),0.,c2)*.4+smoothstep(.22,0.,c1)*.14*a.y; h=.5+a.x*.2; m.col*=mix(1.,.86+.25*b.x,k); m.em+=vec3(.55,.8,1.)*e*.35*k; m.ro=clamp(m.ro+(a.y-.5)*.2*k,.04,1.);
  }else if(id==16){ // molten rock
    vec3 x,y; float r,d; vec4 g=texture(uG3,p*1.4); vec2 c=cell3(p*.32,x,y,r); float e=ramp(max(.16,gW*5.),.02,c.y+(g.w-.5)*.10,d),pu=.7+.3*sin(uTime*1.6+n3(p*.32).x*14.); gS-=(y*.32+slope(g)*.14)*d; m.col*=mix(1.,.55+.5*n3(p*1.6).y,k); m.em+=mix(vec3(1.,.16,.02),vec3(1.,.72,.18),e*e)*e*2.2*pu*k;
  }else if(id==17){ // glowing circuits
    vec2 u=domUV(p,n)*.9,c=floor(u),f=fract(u)-.5,s; float r=fract(sin(dot(c,vec2(12.9,78.2)))*43758.5),l,z; if(r<.33){l=abs(f.x);s=vec2(sign(f.x),0.);}else if(r<.66){l=abs(f.y);s=vec2(0.,sign(f.y));}else{vec2 v=f.x+f.y>0.?f-.5:f+.5;float q=max(length(v),1e-4);l=abs(q-.5);s=v/q*sign(q-.5);} float g=ramp(.05+max(.04,gW),.05,l,z),d=smoothstep(.16,.12,length(f))*step(.86,r); gS+=undomUV(s*z*.9,n); float pu=.55+.45*sin(uTime*2.+r*20.+u.x+u.y); m.em+=m.col*(g*.55*pu+d*1.6)*k; m.col*=mix(1.,.55,k*(1.-g));
  }else if(id==18){ // feathers: rows of little arcs, every one lies on the tops of the next row
    vec2 u=domUV(p,n); u.y=-u.y; float row=floor(u.y),y=u.y-row,x=fract(u.x+mod(row,2.)*.5)-.5,x2=fract(x+1.)-.5,d=length(vec2(x,y*.9)),z,s1,s2,e=ramp(.62,.5,d,z),A=y/1.65-.12*ramp(.07,0.,abs(x2),s2),B=(y+1.)/1.65-.12*ramp(.07,0.,abs(x),s1); vec2 t=(B-A)*z*vec2(x,.81*y)/max(d,1e-4); t+=vec2(-.12*mix(s2*sign(x2),s1*sign(x),e),.606); gS+=undomUV(vec2(t.x,-t.y),n); float sp=n3(vec3(u.x*2.5,u.y*.31,.2)).y; m.col*=mix(1.,mix(.70+.32*smoothstep(.60,.92,d),1.02,e)+.12*(sp-.5),k);
  }else if(id==19){ // moss, grass clumps
    float a=grain(p,vec3(.9),.7),b=n3(p*.25).x; h=b*.3; m.col*=mix(1.,.62+.7*(h+a*.7),k); m.ro=1.;
  }else if(id==20){ // chitin, beetle shine
    float f=pow(edge(dot(n,V)),1.5); vec3 ir=.5+.5*cos(6.283*(vec3(.0,.33,.67)+f*1.1+n.y*.15)); m.col=mix(m.col,m.col*.6+ir*m.col*.9+ir*.08,k*.6); grain(p,vec3(.8),.4);
  }else if(id==21){ // paper, comic dots
    vec2 u=domUV(p,n)*1.4; float d=length(fract(u)-.5); h=.5; m.col*=mix(1.,.88+.14*smoothstep(.26,.3,d),k); m.ro=1.;
  }else if(id==22){ // mirror ball: little square mirrors, each throws back another bit of the room
    vec2 u=domUV(p,n),c=floor(u),f=fract(u)-.5,s=abs(f); float z,g=ramp(.5,.5-max(.08,gW),max(s.x,s.y),z); gS+=undomUV(s.x>s.y?vec2(z*sign(f.x),0.):vec2(0.,z*sign(f.y)),n); vec4 r=n3(vec3(c*.137,.31)); vec4 r2=n3(vec3(c*.291+.4,.77)); float a=fract(r.y*5.+r2.y*3.+dot(V,vec3(.7,.4,.5))*1.4+uTime*.10); float gl=smoothstep(.80,.97,a); vec3 room=.5+.5*cos(6.283*(vec3(0.,.33,.67)+r2.x*3.+a*.5)); m.col=mix(m.col,mix(vec3(.10,.09,.16),m.col*(.22+.75*a)*mix(vec3(1.),room*1.4,.45),g),k); m.em=mix(m.em,(vec3(1.)*.5+room*.7)*gl*g*1.5,k); m.ro=mix(m.ro,.12,k);
  }
  return h;
}
`;

const VS_ACTOR_HEAD = `
in vec4 aPos,aId,aW; in vec2 aNrm;
uniform highp sampler2D uBones,uPal; uniform int uBase,uStep; uniform vec3 uBox0,uBoxS;
vec3 deoct(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
#ifdef SHELL
uniform int uShells; // every copy is drawn that many times, the outermost coat first
#define WHO (gl_InstanceID/uShells)
#else
#define WHO gl_InstanceID
#endif
${CELL}vec4 hd(int i){return texelFetch(uBones,cell(uBase+WHO*uStep+i),0);}
mat4 bone(int b){int o=6+b*3;vec4 a=hd(o),c=hd(o+1),d=hd(o+2);return mat4(a.x,c.x,d.x,0.,a.y,c.y,d.y,0.,a.z,c.z,d.z,0.,a.w,c.w,d.w,1.);}
`;
// instance head: 0 flash frost burn poison | 1 tint rgb a | 2 alpha glow gray palette row | 3 dissolve shock wet dark | 4 rim rgb a | 5 seed inflate - -
export const actorVS = VS_ACTOR_HEAD + `
#ifdef SHELL
out float vShell; out vec3 vRoot,vComb;
#endif
out vec3 vN,vP,vO,vTA; flat out ivec3 vS; flat out vec4 vF0,vF1,vF2,vF3,vF4;
void main(){
  vec3 o=uBox0+aPos.xyz*uBoxS,n=deoct(aNrm); vF0=hd(0);vF1=hd(1);vF2=hd(2);vF3=hd(3);vF4=hd(4); vec4 h5=hd(5); vS=ivec3(int(aId.x+.5)*3,int(aId.y+.5)*3,int(vF2.w+.5)); vTA=aW.xzw;
  mat4 M=bone(int(aId.z+.5)); if(aW.y<.999)M=M*aW.y+bone(int(aId.w+.5))*(1.-aW.y);
  o+=n*h5.y;
#ifdef SHELL
  // hair: coat after coat, combed down and back, its length comes from the paint and from what the sculptor cut short (aW.w)
  float f0=texelFetch(uPal,ivec2(vS.x+2,vS.z),0).x>.5&&texelFetch(uPal,ivec2(vS.x+2,vS.z),0).x<1.5?texelFetch(uPal,ivec2(vS.x+1,vS.z),0).w:0.,f1=texelFetch(uPal,ivec2(vS.y+2,vS.z),0).x>.5&&texelFetch(uPal,ivec2(vS.y+2,vS.z),0).x<1.5?texelFetch(uPal,ivec2(vS.y+1,vS.z),0).w:0.;
  float fz=mix(f0,f1,aW.x)*aW.w*.055; float h=float(uShells-gl_InstanceID%uShells)/float(uShells); vShell=fz<.0012?9.:h; vRoot=o; vec3 cd=vec3(0.,-1.,-.45); cd-=n*dot(cd,n); vComb=cd; o+=n*h*fz+cd*h*h*fz*.75;
#endif
  vO=o; vec4 w=M*vec4(o,1.); vP=w.xyz; vN=normalize(mat3(M)*n); gl_Position=projectionMatrix*viewMatrix*w;
}`;
export const actorFS = LIGHT + SKINS + `
in vec3 vN,vP,vO,vTA; flat in ivec3 vS; flat in vec4 vF0,vF1,vF2,vF3,vF4; uniform highp sampler2D uPal; layout(location=0) out vec4 oC;
uniform float uPortrait;
#ifdef SHELL
in float vShell; in vec3 vRoot,vComb;
#endif
void main(){
  vec4 a0=texelFetch(uPal,vS.xz,0),b0=texelFetch(uPal,ivec2(vS.x+1,vS.z),0),c0=texelFetch(uPal,ivec2(vS.x+2,vS.z),0); float fade=1.;
  if(vS.y!=vS.x&&vTA.x>0.){ vec4 a1=texelFetch(uPal,vS.yz,0),b1=texelFetch(uPal,ivec2(vS.y+1,vS.z),0),c1=texelFetch(uPal,ivec2(vS.y+2,vS.z),0); float t=vTA.x; if(!((b0.w>0.&&b1.w>0.)||(a0.a<.1&&a1.a<.1))){float w=max(fwidth(vTA.x)*.75,.015); t=smoothstep(.5-w,.5+w,t);}
    fade=smoothstep(.0,.35,abs(vTA.x-.5)); if(t>.5)c0=c1; a0=mix(a0,a1,t); b0=mix(b0,b1,t); }
  float vSee=max(0.,-c0.w),vPs=c0.y; int vPid=int(c0.x+.5);
#ifdef VEIL
  if(vSee<=0.||vSee>.55||vF2.x<.5||vF3.x>0.)discard; oC=vec4(0.); return;
#endif
#ifdef GLASS
  if(vSee<=0.)discard;
#else
  if(vSee>0.)discard;
#endif
  vec3 N=normalize(vN),V=normalize(uCam-vP); float al=vF2.x; if(vSee>0.){float f=1.-abs(dot(N,V)); al*=min(1.,(1.-vSee)+f*f*f*.8+pow(max(dot(reflect(-V,N),uSun),0.),24.));}
#ifdef SHELL
  // a hair is a thin cone: it stands on a point of the skin and gets thinner towards its tip. Far away hairs stand in tufts, so that they never flicker
  float hs; { float px=length(fwidth(vRoot)),sc=exp2(clamp(ceil(log2(max(px,1e-5)*62.*2.2)),-1.,2.)); vec3 a,b,g=vRoot*(7.8/sc); g+=(n3(vRoot*2.6).xyz-.5)*.10*vShell; float id; vec2 c=cell3(g,a,b,id); float len=.45+.55*id+.25*(n3(vRoot*1.9).x-.5); hs=vShell/max(len,.05); if(hs>1.||c.x>.86*(1.-hs*hs*.9))discard; hs=id; }
#endif
#ifdef GLASS
  if(al<.004)discard;
#else
  if(al<.999){float b=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(b>al)discard;}
#endif
  if(vF3.x>0.){float d=n3(vO*2.2).x*.7+n3(vO*5.).y*.3; float e=d-vF3.x*1.05; if(e<0.)discard;}
#ifndef SHELL
  if(vPid>22){ // an eye. vTA.yz is the place on the ball, the iris is .16 wide there. x of the paints: iris outside / iris inside + pupil
    bool sw=texelFetch(uPal,ivec2(vS.x+2,vS.z),0).x>23.5; ivec2 s2=ivec2(sw?vS.x:vS.y,vS.z),s1=ivec2(sw?vS.y:vS.x,vS.z); vec4 A=texelFetch(uPal,s1,0),A1=texelFetch(uPal,s1+ivec2(1,0),0),B=texelFetch(uPal,s2,0),B1=texelFetch(uPal,s2+ivec2(1,0),0),B2=texelFetch(uPal,s2+ivec2(2,0),0),A2=texelFetch(uPal,s1+ivec2(2,0),0);
    vec2 e=(vTA.yz-.5)/.16; float r=length(e),w=max(fwidth(r),.004),an=atan(e.y,e.x); vec2 pe=e/max(B2.yz,vec2(.01)); float pr=length(pe),pw=max(fwidth(pr),.01); float wh=floor(B2.w+.5); vec3 W=pow(vec3(floor(wh/65536.),floor(mod(wh/256.,256.)),mod(wh,256.))/255.,vec3(2.2));
    float fb=n3(vec3(cos(an)*.55,sin(an)*.55,r*.05+.3)).x*.6+n3(vec3(cos(an)*1.7,sin(an)*1.7,r*.08)).y*.4; float rr=clamp(r,0.,1.);
    vec3 I=mix(B.rgb,A.rgb,smoothstep(.35,1.,rr+(fb-.5)*.5)); I*=.72+.7*fb; I*=mix(.50,1.55,smoothstep(.75,-.85,e.y+.25*e.x)); I*=1.-.75*smoothstep(.78,1.02,r); I+=I*B1.y*1.4+A.rgb*A1.y*.6;
    float ir=smoothstep(1.+w,1.-w,r),pu=smoothstep(1.+pw,1.-pw,pr); vec3 N0=normalize(vN),V0=normalize(uCam-vP); float nv=clamp(dot(N0,V0),0.,1.); vec3 c=W*(1.-.22*smoothstep(1.5,.9,r)); c=mix(c,I,ir); c=mix(c,A2.x>.5&&A2.w>0.?vec3(.0):vec3(.006,.004,.012)+I*.05,pu*ir);
    float sh=shadowAt(vP,N0); float lid=smoothstep(2.2,.2,e.y); // the upper lid throws a soft shadow
    vec3 L=uSunCol*(.45+.55*clamp(dot(N0,uSun)*.6+.4,0.,1.))*(.62+.38*sh)*.80+mix(uGnd,uSky,N0.y*.5+.5)*.95; L*=mix(.46,1.,lid); c=c*L+(I*ir*(1.-pu))*max(A1.y,B1.y)*1.2+mix(vec3(0.),W,1.-ir)*0.;
    vec3 up=normalize(vec3(0.,1.,0.)),sd=normalize(cross(up,V0)),H1=normalize(V0*1.05+up*.62-sd*.42),H2=normalize(V0*1.2-up*.42+sd*.40); float s1a=1.-dot(N0,H1),s2a=1.-dot(N0,H2),fw1=max(fwidth(s1a),1e-4); // a window up on the left and a small one below, wherever one looks from
    c+=vec3(1.25)*smoothstep(.030+fw1,.030-fw1,s1a)+vec3(.55)*smoothstep(.009+fw1,.009-fw1,s2a); vec3 R=reflect(-V0,N0); c+=envAt(R,.12)*(.045+.5*pow(1.-nv,4.));
    c=mix(c,vF1.rgb*(dot(c,vec3(.3,.6,.1))*.75+.35),vF1.a*.6); float gg=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(gg),vF2.z); if(vF0.y>0.)c=mix(c,vec3(.6,.8,1.)*(.5+.5*gg),vF0.y*.5); c*=1.-vF3.w*.75; if(vF3.x>0.){float d=n3(vO*2.2).x*.7+n3(vO*5.).y*.3; if(d<vF3.x*1.05)discard;}
    c=mix(c,vec3(1.35),vF0.x); if(uPortrait<.5)c=haze(c,vP); oC=vec4(c,uPortrait>.5?1.:length(vP-uCam)*.02); return; }
#endif
  Mat m; m.col=a0.rgb*(1.-.72*min(1.,b0.y)); m.ro=a0.a; m.me=b0.x; m.em=a0.rgb*b0.y; m.tr=b0.z; m.fz=b0.w; m.ao=vTA.y; m.th=vTA.z;
  vec3 q=vO*vPs; float fw=length(fwidth(q)),k=c0.z*fade*(1.-smoothstep(.10,.42,fw)); 
  gW=fw; if(vPid>0&&k>.004){ float h=skin(vPid,q,N,k,m,V); vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); float s=.12*k*gFlat/max(vPs,.5); vec3 gr=sign(det)*((clamp(dFdx(h),-.3,.3)+dot(gS,dFdx(q)))*r1+(clamp(dFdy(h),-.3,.3)+dot(gS,dFdy(q)))*r2)*s; float gm=abs(det)*1.6/max(length(gr),1e-12); vec3 b=abs(det)*N-gr*min(1.,gm); N=normalize(mix(N,normalize(b+N*1e-9),clamp(1.-fw*2.4,0.,1.))); }
#ifdef SHELL
  m.col*=(.62+.46*vShell)*(.88+.26*hs); m.ao=mix(m.ao*.78,1.,vShell*.7); m.tr=max(m.tr,.35); m.ro=.7;
#endif
  m.col=mix(m.col,vF1.rgb*(dot(m.col,vec3(.3,.6,.1))*.75+.35),vF1.a); 
  float g=dot(m.col,vec3(.3,.59,.11)); m.col=mix(m.col,vec3(g)*vec3(.92,.96,1.05),vF2.z);
  if(vF0.y>0.){vec3 x,y; float r,f=n3(vO*3.+N*.1).y,c=smoothstep(max(.04,gW/max(vPs,.5)*18.),0.,cell3(vO*1.5,x,y,r).y); float u=clamp(N.y*.6+.5,0.,1.); m.col=mix(m.col,mix(vec3(.28,.62,.95),vec3(.86,.96,1.),u*.7+f*.4),vF0.y*.82); m.ro=mix(m.ro,.12,vF0.y); m.em+=vec3(.4,.75,1.)*(c*.5+edge(dot(N,V))*edge(dot(N,V))*.4)*vF0.y;}
  if(vF0.z>0.){vec4 q=n3(vP*2.3-vec3(0.,uTime*1.9,0.)); float f=q.x*.7+n3(vP*5.1-vec3(0.,uTime*2.6,0.)).y*.45,k=smoothstep(.52,.86,f),e=edge(dot(N,V)); e*=e; m.em+=mix(vec3(1.,.10,.01),vec3(1.,.52,.08),smoothstep(.66,1.,f))*(k*1.15+e*.7)*vF0.z; m.col*=1.-.18*vF0.z*(1.-k);}
  if(vF0.w>0.){float f=n3(vO*1.7+vec3(0.,uTime*.4,0.)).x; m.col=mix(m.col,m.col*vec3(.55,1.05,.35)+vec3(.02,.12,.0),vF0.w*.7); m.em+=vec3(.25,.9,.12)*smoothstep(.6,.75,f)*vF0.w*.5;}
  if(vF3.y>0.){vec3 x,y; float r,t=cell3(vO*1.2+vec3(uTime*1.7,uTime*2.3,0.),x,y,r).y; m.em+=vec3(.6,.85,1.)*smoothstep(max(.07,gW/max(vPs,.5)*15.),.0,t)*vF3.y*2.2;}
  if(vF3.z>0.){m.ro=mix(m.ro,.08,vF3.z*.8);m.col*=1.-.25*vF3.z;}
  m.em+=m.col*vF2.y; m.col*=1.-vF3.w*.75; m.em*=1.-vF3.w*.75;
  float sh=shadowAt(vP,normalize(vN)); vec3 c=lit(m,N,V,vP,sh);
  float nv=1.-clamp(dot(normalize(vN),V),0.,1.); c+=vF4.rgb*vF4.a*pow(nv,2.2);
  if(vF3.x>0.){float d=n3(vO*2.2).x*.7+n3(vO*5.).y*.3; float e=d-vF3.x*1.05; c+=mix(vec3(3.,1.2,.3),vF4.rgb*3.,step(.01,vF4.a))*smoothstep(.09,.0,e);}
  c=mix(c,vec3(1.35),vF0.x);
  if(uPortrait<.5)c=haze(c,vP);
#ifdef GLASS
  oC=vec4(c*al,al);
#else
  oC=vec4(c,uPortrait>.5?1.:length(vP-uCam)*.02);
#endif
}`;
export const actorShadowVS = VS_ACTOR_HEAD + `
void main(){ vec4 f2=hd(2),f3=hd(3); vec3 o=uBox0+aPos.xyz*uBoxS; mat4 M=bone(int(aId.z+.5)); if(aW.y<.999)M=M*aW.y+bone(int(aId.w+.5))*(1.-aW.y); gl_Position=(f2.x<.4||f3.x>.5)?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*(M*vec4(o,1.)); }`;
export const shadowFS = `void main(){}`;

// ---- fullscreen passes. A dot that came out of a sum as "not a number" is taken as black by max(0, it) wherever the picture is read: left alone, the glow and the soft focus would spread it over half the screen
export const quadVS = `out vec2 vUv; void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
export const prefilterFS = `in vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx; uniform float uTh; layout(location=0) out vec4 oC;
void main(){vec3 s=vec3(0.);float w=0.; for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*uPx; vec3 c=min(vec3(12.),max(vec3(0.),texture(tMap,vUv+o).rgb)); float k=1./(1.+max(c.r,max(c.g,c.b))); s+=c*k;w+=k;} s/=w; float b=max(s.r,max(s.g,s.b)); s*=smoothstep(uTh,uTh+.9,b); oC=vec4(s,1.);}`;
export const downFS = `in vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx; layout(location=0) out vec4 oC;
void main(){vec3 s=texture(tMap,vUv).rgb*4.; s+=texture(tMap,vUv+vec2(1.,1.)*uPx).rgb+texture(tMap,vUv+vec2(-1.,1.)*uPx).rgb+texture(tMap,vUv+vec2(1.,-1.)*uPx).rgb+texture(tMap,vUv+vec2(-1.,-1.)*uPx).rgb; oC=vec4(s/8.,1.);}`;
export const upFS = `in vec2 vUv; uniform sampler2D tMap,tAdd; uniform vec2 uPx; uniform float uK; layout(location=0) out vec4 oC;
void main(){vec3 s=vec3(0.); s+=texture(tMap,vUv+vec2(-2.,0.)*uPx).rgb+texture(tMap,vUv+vec2(2.,0.)*uPx).rgb+texture(tMap,vUv+vec2(0.,2.)*uPx).rgb+texture(tMap,vUv+vec2(0.,-2.)*uPx).rgb; s+=2.*(texture(tMap,vUv+vec2(-1.,1.)*uPx).rgb+texture(tMap,vUv+vec2(1.,1.)*uPx).rgb+texture(tMap,vUv+vec2(1.,-1.)*uPx).rgb+texture(tMap,vUv+vec2(-1.,-1.)*uPx).rgb); oC=vec4(texture(tAdd,vUv).rgb+s/12.*uK,1.);}`;
// soft focus for the miniature look: colour + how blurred it should be
export const cocFS = `in vec2 vUv; uniform sampler2D tMap; uniform vec4 uDof; uniform vec2 uPx; layout(location=0) out vec4 oC;
float coc(float d){float z=d*50.; float a=(z-uDof.x)/uDof.y; return clamp(abs(a)-.0,0.,1.);}
void main(){vec4 s=vec4(0.); for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*uPx; vec4 c=max(vec4(0.),texture(tMap,vUv+o)); float k=coc(c.a); s+=vec4(min(c.rgb,vec3(6.))*(.05+k),0.); s.a+=(.05+k);} oC=vec4(s.rgb/s.a,clamp(s.a/4.-.05,0.,1.));}`;
export const blurFS = `in vec2 vUv; uniform sampler2D tMap; uniform vec2 uPx; layout(location=0) out vec4 oC;
void main(){vec4 a=texture(tMap,vUv); vec3 s=a.rgb*(a.a+.1); float w=a.a+.1,m=a.a; for(int i=0;i<16;i++){float f=float(i)*2.399963,r=sqrt(float(i)+.8)/4.; vec2 o=vec2(cos(f),sin(f))*r*uPx*5.; vec4 c=texture(tMap,vUv+o); float k=c.a+.02; s+=c.rgb*k; w+=k; m+=c.a;} oC=vec4(s/w,max(a.a,m/17.));}`;
export const NEUTRAL = `vec3 neutral(vec3 c){ // keeps strong colours strong
  float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)),st=.76; if(p<st)return c; float d=1.-st,n=1.-d*d/(p+d-st); c*=n/p; float g=1.-1./(.10*(p-n)+1.),w=clamp((c.r-c.b)/max(c.r,1e-4),0.,1.); return mix(c,n*mix(vec3(1.),vec3(1.,.84,.38),w*w),g*(1.+w*.8));} // hot reds turn orange and yellow, never pink
`;
export const compositeFS = `in vec2 vUv; uniform sampler2D tScene,tBloom,tBlur; uniform float uBloom,uVig,uTime,uAspect,uSat,uExp,uDofK,uAb,uLift; uniform vec3 uVigCol,uTintLo,uTintHi; uniform vec4 uFlash,uDim,uWave[4],uDof; layout(location=0) out vec4 oC;
${NEUTRAL}
void main(){ vec2 u=vUv; for(int i=0;i<4;i++){vec4 w=uWave[i]; if(w.w<=0.)continue; vec2 d=(u-w.xy)*vec2(uAspect,1.); float l=length(d),q=l-w.z; if(abs(q)<.06)u-=normalize(d+1e-5)*w.w*(1.-abs(q)/.06)*sign(q)*-1./vec2(uAspect,1.);}
  vec4 s=max(vec4(0.),texture(tScene,u)); vec3 c=s.rgb; if(uAb>0.){vec2 e=(u-.5)*uAb; c.r=max(0.,texture(tScene,u+e).r);c.b=max(0.,texture(tScene,u-e).b);}
  if(uDofK>0.){vec4 b=texture(tBlur,u); float z=s.a*50.,k=clamp(abs(z-uDof.x)/uDof.y,0.,1.); k=max(k,b.a*.6); c=mix(c,b.rgb,smoothstep(.12,.6,k)*uDofK);}
  c+=texture(tBloom,u).rgb*uBloom; c*=uExp; float l=dot(c,vec3(.25,.6,.15)); c=max(vec3(0.),mix(vec3(l),c,uSat)); c*=mix(uTintLo,uTintHi,smoothstep(0.,.8,l)); c=neutral(c);
  vec2 q=vUv-.5; float v=smoothstep(.32,.92,length(q*vec2(1.,.92))); c=mix(c,c*uVigCol,v*uVig); c*=mix(vec3(1.),uDim.rgb,uDim.a); c=mix(c,uFlash.rgb,uFlash.a);
  c=pow(max(c,vec3(0.)),vec3(1./2.2)); c+=uLift*(1.-c); float n=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453); c+=(n-.5)/255.; oC=vec4(c,1.);
}`;
export const copyFS = `in vec2 vUv; uniform sampler2D tMap; layout(location=0) out vec4 oC; void main(){oC=texture(tMap,vUv);}`;
