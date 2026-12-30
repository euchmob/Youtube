import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const W=1080,H=1920,q=new URLSearchParams(location.search),SC=+(q.get('s')||0.75);
const words=await (await fetch('/words.json')).json(),env=await (await fetch('/env.json')).json();
let seed=7;const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647},rr=(a,b)=>a+(b-a)*R();
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},mix=(a,b,k)=>a+(b-a)*k;
const bump=(a,b,c,d,x)=>ss(a,b,x)*(1-ss(c,d,x));
const sn=(x,y=0,z=0)=>(Math.sin(x*1.7+y*2.3+z*.7)+Math.sin(x*3.1-y*1.9+z*1.3+1.7)*.6+Math.sin(-x*2.3+y*4.1+z*2.1+4.2)*.45+Math.sin(x*5.3+y*5.9-z+.6)*.25)/2.3;
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(W*SC,H*SC,false);
r.toneMapping=T.ACESFilmicToneMapping;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
const envTex=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.03).texture;
const cv=document.createElement('canvas');cv.width=W;cv.height=H;document.body.append(cv);const cx=cv.getContext('2d');
const phys=(o)=>new T.MeshPhysicalMaterial({roughness:.35,envMapIntensity:.7,...o});
const cam=()=>new T.PerspectiveCamera(30,W/H,.02,200);
const canvTex=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t};
const NOISE=`float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return ns(p)*.5+ns(p*2.1)*.27+ns(p*4.3)*.15+ns(p*8.7)*.08;}`;

/* ---------------- FACE ---------------- */
const F=new T.Scene();F.environment=envTex;F.environmentIntensity=.42;
const bgT=canvTex(1024,1024,(c,w,h)=>{c.filter='blur(14px)';let g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#2f8f9c');g.addColorStop(1,'#14505f');c.fillStyle=g;c.fillRect(-50,-50,w+100,h+100);
 c.fillStyle='#ffe9b8';c.fillRect(640,150,240,330);c.fillStyle='#fff8e2';c.fillRect(655,165,98,300);c.fillRect(767,165,98,300);
 c.fillStyle='#8a5a34';c.fillRect(110,470,290,26);for(const[i,k]of['#e2574c','#f2b134','#f4efe1','#3b6fb6','#e2574c','#5aa469'].entries()){c.fillStyle=k;c.fillRect(130+i*36,372+(i%3)*14,30,98-(i%3)*14)}
 c.fillStyle='#f0c24b';c.fillRect(150,170,170,130);c.fillStyle='#d9603b';c.fillRect(165,185,140,100);
 c.fillStyle='#0f3f4c';c.fillRect(-50,820,w+100,300)});
const bg=new T.Mesh(new T.PlaneGeometry(13,13),new T.MeshBasicMaterial({map:bgT}));bg.position.set(0,0,-6);F.add(bg);
const key=new T.DirectionalLight(0xfff0dc,2.7);key.position.set(3.4,4.2,6);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:1,far:16});key.shadow.bias=-.0015;key.shadow.normalBias=.03;key.shadow.radius=4;F.add(key);
const rim=new T.DirectionalLight(0x66ccff,2.4);rim.position.set(-5,2.5,-3);F.add(rim);const rim2=new T.DirectionalLight(0xffb070,1.6);rim2.position.set(5,1,-3);F.add(rim2);
const k2=new KTX2Loader().setTranscoderPath('/node_modules/three/examples/jsm/libs/basis/').detectSupport(r);
const g=await new GLTFLoader().setKTX2Loader(k2).setMeshoptDecoder(MeshoptDecoder).loadAsync('/dl/facecap.glb');
const neck=new T.Group();neck.position.set(0,-1.2,-.5);F.add(neck);const hg=new T.Group();hg.position.set(0,1.2,.5);neck.add(hg);hg.add(g.scene);
g.scene.updateMatrixWorld(true);let head,teeth;g.scene.traverse(o=>{if(o.isMesh){if(o.parent.name=='head')head=o;else if(o.parent.name=='teeth')teeth=o;else o.visible=false}});
const skinU={flush:{value:0},rest:{value:hg.matrixWorld.clone().invert().multiply(head.matrixWorld)}};
const skin=phys({map:head.material.map,color:0xffffff,roughness:.5,clearcoat:.12,clearcoatRoughness:.45,side:T.DoubleSide});
{const vp=neck.matrixWorld;F.updateMatrixWorld(true);skinU.rest.value=head.matrixWorld.clone()}
skin.onBeforeCompile=s=>{Object.assign(s.uniforms,skinU);
 s.vertexShader='varying vec3 vR;uniform mat4 rest;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvR=(rest*vec4(position,1.)).xyz;');
 s.fragmentShader='varying vec3 vR;uniform float flush;\n'+NOISE+'\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 {float l=pow(diffuseColor.r,1.7);vec3 c=mix(vec3(.30,.10,.055),vec3(.86,.50,.345),l);
 float ax=abs(vR.x);float fr=step(0.,vR.z);
 float by=.455+.075*(1.-pow((ax-.30)/.22,2.));float th=.036*smoothstep(.56,.40,ax)*smoothstep(.06,.13,ax)+.006;
 float st=ns(vec3(vR.x*30.+vR.y*50.*sign(vR.x),vR.y*22.,1.));
 float br=smoothstep(th+.014,th-.014,abs(vR.y-by)+st*.016)*smoothstep(.59,.52,ax)*smoothstep(.065,.10,ax)*fr;
 float ny=length(vec2(vR.x*1.1,(vR.y+.06)*1.2))/.24;c=mix(c,vec3(.80,.27,.20),.42*smoothstep(1.,.2,ny)*fr);
 float ck=length(vec2(ax-.5,(vR.y+.12)*1.2))/.32;c=mix(c,vec3(.80,.28,.21),.28*smoothstep(1.,.1,ck)*fr);
 float lp=length(vec2(vR.x/.25,(vR.y+.365)/.075));c=mix(c,vec3(.62,.19,.17),.55*smoothstep(1.15,.75,lp)*fr);
 c*=.95+.1*fb(vR*28.);
 float jw=smoothstep(-.18,-.5,vR.y)*fr*smoothstep(1.,1.5,lp);c=mix(c,c*vec3(.78,.80,.85),jw*.35*(.6+.6*ns(vR*90.)));
 c=mix(c,vec3(.12,.05,.025),br*.93);float mb=smoothstep(.27,.22,ax)*smoothstep(-.64,-.58,vR.y)*smoothstep(-.12,-.2,vR.y)*smoothstep(.50-2.4*ax*ax,.42-2.4*ax*ax,vR.z)*fr;c=mix(c,vec3(.16,.012,.015),mb);
 float vn=1.-smoothstep(.0,.035,abs(fb(vR*3.2+4.)-.5));
 c=mix(c,vec3(.75,.045,.03),flush*(.45+.5*vn*smoothstep(-.3,.5,vR.y)));
 diffuseColor.rgb=c;}`).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.5,.02,.0)*flush*.25;')};
head.material=skin;head.castShadow=head.receiveShadow=true;teeth.material=phys({color:0xf5ead8,roughness:.25});
const di=head.morphTargetDictionary;const mt=(n,v)=>{const i=di[n]??di[n.replace('_','')];if(i!==undefined)head.morphTargetInfluences[i]=v;if(teeth.morphTargetInfluences&&teeth.morphTargetDictionary?.[n]!==undefined)teeth.morphTargetInfluences[teeth.morphTargetDictionary[n]]=v};
// eyes
const eyes=[],EC=[[-.3185,.2778,.222],[.3388,.2562,.222]];
for(const[i,p]of EC.entries()){const u={blood:{value:0},bcol:{value:new T.Color(.62,.0,.0)},pulse:{value:0},pup:{value:.0},sgn:{value:i?1:-1},vein:{value:.25},wet:{value:1}};
 const m=new T.ShaderMaterial({uniforms:u,vertexShader:`varying vec3 d,n,wp;void main(){d=normalize(position);n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`varying vec3 d,n,wp;uniform float blood,pulse,pup,sgn,vein,wet;uniform vec3 bcol;${NOISE}
 void main(){vec3 D=normalize(d);float a=acos(clamp(D.z,-1.,1.));vec3 w=D+.09*vec3(fb(D*5.),fb(D*5.+7.),fb(D*5.+13.));
 vec3 c=mix(vec3(.88,.85,.81),vec3(.86,.62,.56),smoothstep(.75,1.5,a));
 float v1=1.-smoothstep(.0,.026+.022*pulse,abs(fb(w*7.)-.47));float v2=1.-smoothstep(.0,.018+.014*pulse,abs(fb(w*15.+3.)-.47));float fade=smoothstep(.50,.60,a);
 c=mix(c,vec3(.86,.45,.40),pulse*.45*fade);c=mix(c,vec3(.68,.03,.03),clamp((v1*.85+v2*.45)*fade*(vein+pulse),0.,1.));
 vec3 bc=normalize(vec3(sgn*.80,-.10,.62));float bd=acos(clamp(dot(D,bc),-1.,1.));float e=(fb(D*9.)-.5)*.45+(fb(D*26.)-.5)*.12;
 float bm=smoothstep(.05,-.05,bd+e-blood*.95)*step(.001,blood);vec3 b=bcol*(.72+.55*fb(D*13.));b=mix(b,b*.6,smoothstep(-.35,.0,bd+e-blood*.95)*.6);
 float ir=.52;c=mix(c,b,bm*smoothstep(ir-.03,ir+.04,a)*.96);
 float th=atan(D.y,D.x);float f=ns(vec3(cos(th)*16.,sin(th)*16.,a*7.));vec3 ic=mix(vec3(.06,.23,.42),vec3(.30,.62,.78),f*smoothstep(ir,.22,a));ic=mix(ic,vec3(.75,.55,.22),smoothstep(.34,.2,a)*.55*f);ic*=mix(.18,1.,smoothstep(ir,ir-.12,a));
 c=mix(c,ic,smoothstep(ir+.02,ir-.02,a));c=mix(c,vec3(.004),smoothstep(.19+pup+.012,.19+pup-.012,a));
 vec3 N=normalize(n),V=normalize(cameraPosition-wp),L=normalize(vec3(.5,.62,.85));float df=.5+.6*max(dot(N,L),0.);
 vec3 o=c*df;vec3 RR=reflect(-V,N);float s1=smoothstep(.955,.975,dot(RR,normalize(vec3(.42,.5,.8))));float s2=smoothstep(.985,.992,dot(RR,normalize(vec3(-.5,.25,.85))));
 o+=s1*.95+s2*.35+pow(1.-max(dot(N,V),0.),3.)*.12;
 o*=mix(.45,1.,smoothstep(.13,-.02,wp.y-${p[1].toFixed(3)}-0.02));
 gl_FragColor=vec4(o,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const e=new T.Mesh(new T.SphereGeometry(.205,96,64),m);e.position.set(...p);hg.add(e);eyes.push({e,u})}
// hair
{const rc=new T.Raycaster(),hm=new T.InstancedMesh(new T.SphereGeometry(1,8,6),phys({color:0x3a1d0e,roughness:.42,clearcoat:.3,clearcoatRoughness:.4}),2600);let n=0;F.updateMatrixWorld(true);const o=new T.Object3D();
 for(let i=0;i<9000&&n<2600;i++){const th=rr(0,6.283),ph=Math.acos(rr(-.35,1));const dir=new T.Vector3(Math.sin(ph)*Math.cos(th),Math.cos(ph),Math.sin(ph)*Math.sin(th));const c=new T.Vector3(0,.55,-.35);rc.set(c.clone().addScaledVector(dir,5),dir.clone().negate());const h=rc.intersectObject(head)[0];if(!h)continue;const p=h.point;
  const hl=.98+.10*Math.cos(p.x*3.4)-.05*Math.sin(p.x*5);const front=p.z>-.25;if(front?p.y<hl-(Math.abs(p.x)>.82?.35:0):p.y<-.35)continue;if(Math.abs(p.x)>.80&&p.y<.28)continue;
  const fl=new T.Vector3(p.x*.35+.45,.35+.4*Math.max(0,p.z),-.9+sn(p.x*3,p.y*3)*.5);const N=dir;fl.addScaledVector(N,-fl.dot(N)*.72).normalize();
  o.position.copy(p).addScaledVector(N,rr(.03,.13)+.10*ss(.9,1.8,p.y));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),fl);const s=rr(.8,1.25);o.scale.set(.045*s,.20*s,.03*s);o.updateMatrix();hm.setMatrixAt(n,o.matrix);hm.setColorAt(n,new T.Color().setHSL(.055,.55,rr(.25,.8)));n++}
 hm.count=n;hm.castShadow=true;hg.add(hm)}
// body
{const nk=new T.Mesh(new T.CylinderGeometry(.5,.62,1.5,40),phys({color:0xa9623f,roughness:.5}));nk.position.set(0,-1.25,-.45);nk.receiveShadow=true;F.add(nk);
 const pts=[[.56,.30],[.60,.44],[.70,.42],[1.0,.28],[1.55,.02],[1.95,-.35],[2.08,-.9],[2.0,-3.2]].map(p=>new T.Vector2(...p));const sh=new T.Mesh(new T.LatheGeometry(new T.SplineCurve(pts).getPoints(50),72),phys({color:0xf0a81e,roughness:.85,side:T.DoubleSide}));sh.scale.z=.62;sh.position.set(0,-1.72,-.5);sh.receiveShadow=true;F.add(sh);
}
// droplets
const ND=520,drops=new T.InstancedMesh(new T.SphereGeometry(1,10,8),phys({color:0xdff4ff,roughness:.05,transparent:true,opacity:.75,envMapIntensity:1.6}),ND),dp=[];for(let i=0;i<ND;i++){const a=rr(0,6.28),s=Math.sqrt(R())*.62;dp.push({v:[Math.cos(a)*s,Math.sin(a)*s*.8-.16,1],sp:rr(4,15),t:rr(0,.42),r:Math.pow(R(),3)*.034+.005})}drops.frustumCulled=false;F.add(drops);
const mist=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({size:.5,transparent:true,opacity:.0,depthWrite:false,color:0xe8f6ff,map:canvTex(64,64,(c)=>{const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,64,64)})}));
mist.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(240*3),3));mist.frustumCulled=false;F.add(mist);const mp=[...Array(240)].map(()=>[rr(-.4,.4),rr(-.45,.2),rr(1,5),rr(0,.3)]);
const fc=cam(),V=(...a)=>new T.Vector3(...a);
const mixV=(a,b,k)=>a.clone().lerp(b,k);
const SN=7.86; // sneeze burst
function face(t){
 const rms=env[Math.min(env.length-1,Math.floor(t*30))]||0;const man=words.some(w=>w.sp=='M'&&t>=w.s-.03&&t<=w.e+.05);const sp=man?rms:0;
 for(let i=0;i<head.morphTargetInfluences.length;i++)head.morphTargetInfluences[i]=0;
 // sneeze build ups
 const ah=Math.max(bump(6.3,6.7,6.75,7.1,t)*.75,bump(7.0,7.5,7.72,7.82,t)),ah2=Math.max(bump(40.75,41.2,41.6,41.8,t)*.75,bump(41.75,42.15,43.1,43.6,t),ss(41.75,42.15,t)*.55);const A=Math.max(ah,ah2,bump(-1,-.5,.7,1.5,t)*.55,bump(2.0,2.6,2.9,3.5,t)*.5);
 const tw=Math.max(bump(-1,-.5,3.7,4.2,t),ss(43.1,43.6,t))*(.7+.3*Math.sin(t*9)*Math.sin(t*2.1));
 const burst=t>SN-.06?Math.exp(-Math.max(0,t-SN-.18)*5)*ss(SN-.06,SN+.03,t):0;const daze=bump(8.5,8.8,11,12,t);
 const surprise=Math.max(bump(4.3,4.5,5.6,6.2,t),bump(42.45,42.65,43.1,43.6,t));const panic=bump(31,31.6,33.5,34.1,t),calm=bump(37.9,38.4,40.3,40.9,t),list=bump(33.6,34.2,37.8,38.3,t);
 let bl=0;for(const b of[1.4,3.3,5.2,9.3,34.6,39.6])bl=Math.max(bl,bump(b-.08,b,b+.03,b+.14,t));
 const blink=cl(bl+burst*1.1+A*.5+tw*.22+calm*.18*ss(38,38.5,t)+daze*.2);
 mt('eyeBlink_L',cl(blink));mt('eyeBlink_R',cl(blink));mt('eyeSquint_L',tw*.6+burst);mt('eyeSquint_R',tw*.6+burst);
 const wide=cl(surprise*.8+panic);mt('eyeWide_L',wide);mt('eyeWide_R',wide);
 mt('browInnerUp',cl(A*.95+surprise*.8+panic*.95+list*.35+calm*.3));mt('browOuterUp_L',cl(surprise*.8+panic*.6));mt('browOuterUp_R',cl(surprise*.8+panic*.6));
 mt('browDown_L',cl(burst+tw*.3));mt('browDown_R',cl(burst+tw*.3));mt('noseSneer_L',cl(tw*1.0+A*.75+burst));mt('noseSneer_R',cl(tw*.8+A*.75+burst));
 const f=Math.sin(t*17)*.5+.5;mt('jawOpen',cl(sp*.75*(1-A)+A*.55+burst*.75+panic*.12+surprise*.10+tw*.08));mt('mouthFunnel',cl(sp*.45*f+burst*.35));mt('mouthStretch_L',cl(sp*.35*(1-f)+panic*.45));mt('mouthStretch_R',cl(sp*.35*(1-f)+panic*.45));
 mt('mouthUpperUp_L',cl(A*.45+burst*.4+sp*.2));mt('mouthUpperUp_R',cl(A*.45+burst*.4+sp*.2));mt('mouthLowerDown_L',cl(sp*.3+panic*.3));mt('mouthLowerDown_R',cl(sp*.3+panic*.3));
 mt('mouthSmile_L',calm*.75);mt('mouthSmile_R',calm*.75);mt('mouthFrown_L',daze*.5+list*.25);mt('mouthFrown_R',daze*.5+list*.25);mt('cheekSquint_L',burst+calm*.4);mt('cheekSquint_R',burst+calm*.4);
 neck.rotation.set(-A*.30+burst*.42+Math.sin(t*1.3)*.015-calm*.05*ss(38,39,t)+daze*.04,Math.sin(t*.9)*.06+surprise*.10*Math.sin(t*5)+panic*.05*Math.sin(t*22)*.5,Math.sin(t*.7)*.025+daze*.05*Math.sin(t*4)+tw*.03);
 neck.position.z=-.5+burst*.35-A*.12;
 const gx=surprise*Math.sin((t-4.3)*5)*.25+bump(9,9.4,10.2,10.6,t)*.2*Math.sin(t*6)+list*Math.sin(t*2.5)*.12,gy=-A*.25+list*.12;
 const day=mix(1,14.9,ss(35.6,37.75,t)),heal=ss(35.6,37.7,t);
 const flush=bump(9.5,9.95,11.5,12.6,t)*(.65+.35*Math.sin(t*13));skinU.flush.value=Math.max(flush,burst*.35);
 for(const[i,o]of eyes.entries()){o.e.rotation.set(gy,gx,0);o.u.pulse.value=i==0?bump(10.4,11.4,14.5,15,t)*(1.0+.45*Math.sin(t*14)):0;o.u.vein.value=.22+(i==0?.35*bump(8,9,38,39,t):0);o.u.pup.value=panic*-.05+.03*burst;}
 const e=eyes[0].u;e.blood.value=t>31?1.8*(1-ss(.35,1,heal))+0:0;if(heal>.98)e.blood.value=0;
 const c0=new T.Color(.66,.0,.0),c1=new T.Color(.62,.12,.02),c2=new T.Color(.80,.62,.18);e.bcol.value.copy(heal<.4?c0.lerp(c1,heal/.4):c1.lerp(c2,cl((heal-.4)/.4)));
 // time lapse light
 const tl=bump(35.5,35.7,37.6,37.8,t);const ph=(day-1)*Math.PI*2*.5;key.position.set(3.4+tl*Math.sin(ph)*5,4.2,6);key.intensity=mix(2.7,1.7+1.3*Math.cos(ph),tl);bg.material.color.setScalar(mix(1,.72+.35*Math.cos(ph),tl));
 // droplets
 const o=new T.Object3D(),mz=V(0,-.35,1.15);let vis=t>SN-.02&&t<10.2;drops.visible=mist.visible=vis;if(vis){for(let i=0;i<ND;i++){const p=dp[i],u=t-SN-p.t*.6;if(u<0){o.scale.setScalar(0)}else{const dd=(1-Math.exp(-u*2.4))/2.4*p.sp;o.position.set(mz.x+p.v[0]*dd,mz.y+p.v[1]*dd-u*u*1.1,mz.z+p.v[2]*dd);const q9=p.r*(1-ss(1.2,1.9,u));o.scale.set(q9,q9,q9*2.2)}o.updateMatrix();drops.setMatrixAt(i,o.matrix)}drops.instanceMatrix.needsUpdate=true;
  const pa=mist.geometry.attributes.position;for(let i=0;i<240;i++){const p=mp[i],u=Math.max(0,t-SN-p[3]),dd=(1-Math.exp(-u*2.8));pa.setXYZ(i,p[0]*dd*p[2]*.7,mz.y+p[1]*dd*p[2]*.6,mz.z+dd*p[2]*.85)}pa.needsUpdate=true;mist.material.opacity=.33*(1-ss(.3,1.6,t-SN))}
 // camera
 const wide0=V(.35,.0,9.4),look0=V(0,-.12,0);let P=mixV(wide0,V(-.1,-.05,7.6),ss(0,6.3,t)),L=look0.clone();
 P.lerp(V(0,-.25,8.6),ss(7.4,7.9,t));
 const eyeP=V(-.3185,.2778,.42);const dv=ss(9.0,12.9,t);P.lerp(V(-.55,.33,3.0),dv);L.lerp(V(-.36,.265,.3),ss(9.0,11.6,t));
 const dz=Math.pow(cl((t-12.3)/1.75),2.2);P.lerp(V(-.49,.268,.52),dz);L.lerp(V(-.445,.264,.36),dz);
 if(t>20){const k=ss(31.35,32.7,t);const e2=1-Math.pow(1-k,2);P=mixV(V(-.52,.28,1.15),V(-.12,.05,6.5),e2);L=mixV(V(-.42,.262,.3),V(-.03,.02,0),e2);
  const z=bump(34.9,35.9,37.7,38.3,t);P.lerp(V(-.35,.25,3.3),z);L.lerp(V(-.24,.18,.2),z);const o2=ss(38.0,40.2,t);P.lerp(V(.1,-.0,8.2),o2);L.lerp(look0,o2);P.lerp(wide0,ss(43.1,43.6,t));const zz=bump(42.4,42.7,43.1,43.62,t);P.lerp(V(0,.05,6.4),zz);L.lerp(V(0,-.05,0),zz)}
 const sh=(t>SN?Math.exp(-(t-SN)*3.2):0)*.16;P.x+=Math.sin(t*71)*sh;P.y+=Math.sin(t*87+1)*sh;fc.position.copy(P);fc.lookAt(L);fc.rotateZ(Math.sin(t*63)*sh*.25);
 fc.fov=30;fc.updateProjectionMatrix();r.toneMappingExposure=1.02;r.render(F,fc);return{day,tl}
}
/* ---------------- TUNNEL ---------------- */
const U=new T.Scene();U.environment=envTex;U.environmentIntensity=.28;U.fog=new T.Fog(0x4a0206,3,24);U.background=new T.Color(0x4a0206);
const rbcG=new T.LatheGeometry(new T.SplineCurve([[0.001,.10],[.25,.12],[.55,.24],[.82,.25],[1,.0],[.82,-.25],[.55,-.24],[.25,-.12],[0.001,-.10]].map(p=>new T.Vector2(...p))).getPoints(26),28);
const tubeG=new T.CylinderGeometry(3,3,60,96,260,true);tubeG.rotateX(Math.PI/2);const tb0=tubeG.attributes.position.array.slice();
const wall=new T.Mesh(tubeG,phys({color:0xa50d12,roughness:.5,clearcoat:.35,clearcoatRoughness:.25,side:T.BackSide}));U.add(wall);
const tl1=new T.PointLight(0xffb090,13,26,1.5),tl2=new T.PointLight(0xff4a30,90,30,1.5);U.add(tl1,tl2);
const NR=330,rbc=new T.InstancedMesh(rbcG,phys({color:0xe0201c,roughness:.3,clearcoat:.5,clearcoatRoughness:.2,side:T.DoubleSide}),NR);rbc.frustumCulled=false;U.add(rbc);
const rp=[...Array(NR)].map(()=>{const a=rr(0,6.28),q=Math.sqrt(R())*2.45+.15;return{x:Math.cos(a)*q,y:Math.sin(a)*q,z:rr(0,40),s:rr(.3,.46),v:rr(.8,1.25),r:[rr(0,6),rr(0,6),rr(-2,2),rr(-2,2)]}});
const uc=cam();uc.fov=58;uc.updateProjectionMatrix();
function tunnel(t){const u=t-13.9;const surge=1+1.6*bump(14.3,14.7,15.2,15.8,t);const beat=Math.pow(Math.max(0,Math.sin(u*7.2)),3);const pa=tubeG.attributes.position;
 for(let i=0;i<pa.count;i++){const x=tb0[i*3],y=tb0[i*3+1],z=tb0[i*3+2],a=Math.atan2(y,x);const k=1+.07*sn(Math.cos(a)*1.6+z*.5,Math.sin(a)*1.6,z*.35)+.025*sn(Math.cos(a)*6,Math.sin(a)*6,z*2.1)+.13*beat*Math.exp(-Math.pow(((z+30-(u*16)%40))/5,2))+.05*beat;pa.setXY(i,x*k+Math.sin(z*.13)*1.0,y*k+Math.sin(z*.1+1)*.7)}pa.needsUpdate=true;tubeG.computeVertexNormals();
 const cz9=4-u*1.2,o=new T.Object3D();for(let i=0;i<NR;i++){const p=rp[i];const z=((p.z+u*11*p.v*surge*.6)%40)-30;/*rush forward, away from camera & towards*/const zz=-z-22;const wz=zz;o.position.set(p.x+Math.sin(wz*.13)*1.0,p.y+Math.sin(wz*.1+1)*.7,wz);o.rotation.set(p.r[0]+u*p.r[2],p.r[1]+u*p.r[3],0);o.scale.setScalar(wz>cz9-2.6?0:p.s*ss(cz9-2.6,cz9-4,wz));o.updateMatrix();rbc.setMatrixAt(i,o.matrix)}rbc.instanceMatrix.needsUpdate=true;
 const cz=4-u*1.2;const ex=ss(15.45,16.0,t);uc.position.set(Math.sin(cz*.13)+ex*1.6,Math.sin(cz*.1+1)*.7+ex*1.5,cz);uc.lookAt(Math.sin((cz-8)*.13)+ex*7,Math.sin((cz-8)*.1+1)*.7+ex*6.5,cz-8+ex*4);uc.rotateZ(Math.sin(u*1.4)*.2);tl1.position.copy(uc.position);tl2.position.set(0,0,cz-13);r.toneMappingExposure=1.15;r.render(U,uc)}
/* ---------------- SURFACE ---------------- */
const S=new T.Scene();S.environment=envTex;S.environmentIntensity=.42;S.background=new T.Color(0xe9c9bd);S.fog=new T.Fog(0xe9c9bd,14,42);
const sk=new T.DirectionalLight(0xfff2e2,2.5);sk.position.set(-5,10,4);sk.castShadow=true;sk.shadow.mapSize.set(1024,1024);Object.assign(sk.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:1,far:30});sk.shadow.normalBias=.05;sk.shadow.radius=5;S.add(sk);
const sr=new T.DirectionalLight(0x9ad4ff,1.0);sr.position.set(6,3,-8);S.add(sr);
const gG=new T.PlaneGeometry(80,80,200,200);gG.rotateX(-Math.PI/2);{const p=gG.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,.10*sn(p.getX(i)*.6,p.getZ(i)*.6));gG.computeVertexNormals()}
const gt=canvTex(1024,1024,(c,w,h)=>{c.fillStyle='#f1dfd3';c.fillRect(0,0,w,h);for(let k=0;k<26;k++){let x=rr(0,w),y=rr(0,h),a=rr(0,6.28),l=rr(1,3.2);c.strokeStyle=`rgba(190,50,45,${rr(.15,.4)})`;c.lineWidth=l;c.beginPath();c.moveTo(x,y);for(let i=0;i<70;i++){a+=rr(-.35,.35);x+=Math.cos(a)*6;y+=Math.sin(a)*6;c.lineTo(x,y)}c.stroke()}});gt.wrapS=gt.wrapT=T.RepeatWrapping;gt.repeat.set(3,3);
const gr=new T.Mesh(gG,phys({map:gt,roughness:.45,clearcoat:.4,clearcoatRoughness:.3}));gr.receiveShadow=true;S.add(gr);
const path=x=>[x,.42,Math.sin(x*.42)*.8];
const VS=240,VR=20,vG=new T.BufferGeometry();{const idx=[];for(let i=0;i<VS;i++)for(let j=0;j<VR;j++){const a=i*(VR+1)+j,b=a+VR+1;idx.push(a,a+1,b,b,a+1,b+1)}vG.setIndex(idx);vG.setAttribute('position',new T.BufferAttribute(new Float32Array((VS+1)*(VR+1)*3),3))}
const vMat=phys({color:0xc4141a,roughness:.25,clearcoat:.8,clearcoatRoughness:.15,side:T.DoubleSide});const ves=new T.Mesh(vG,vMat);ves.castShadow=ves.receiveShadow=true;ves.frustumCulled=false;S.add(ves);
for(const b of[[[-5,.3,-1.2],[-6,.25,-3],[-5.2,.2,-6],[-7,.1,-11]],[[4.6,.3,.8],[6,.25,2.8],[5.4,.2,5],[7.5,.1,9]],[[2.8,.3,.8],[3.6,.2,-2],[2.6,.2,-5],[4,.1,-10]],[[-3,.3,-.8],[-3.4,.2,2.4],[-5,.2,4.6],[-4,.1,8]]]){const m=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(b.map(p=>V(...p))),60,.17,12),vMat);m.castShadow=true;S.add(m)}
const hairT=canvTex(1024,1024,(c,w,h)=>{c.fillStyle='#4a2a17';c.fillRect(0,0,w,h);for(let k=0;k<17;k++){const y0=k*h/16;for(const[off,col,lw]of[[14,'rgba(20,9,3,.35)',26],[0,'#1d0e06',9],[-9,'rgba(170,105,60,.4)',6]]){c.strokeStyle=col;c.lineWidth=lw;c.beginPath();for(let x=0;x<=w;x+=8){const a=x/w*6.2832;const y=y0+off+Math.sin(a*3+k*2.1)*13+Math.sin(a*7+k*5)*8+Math.sin(a*2-k)*9;x?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()}}});hairT.wrapS=hairT.wrapT=T.RepeatWrapping;hairT.repeat.set(1,5);
const hair=new T.Mesh(new T.CylinderGeometry(1.35,1.35,60,48,1),phys({map:hairT,roughness:.5,clearcoat:.15}));hair.rotation.z=Math.PI/2;hair.castShadow=true;S.add(hair);
const PN=130,pG=new T.PlaneGeometry(1,1,180,48);const bloodM=phys({color:0xb00208,roughness:.16,clearcoat:1,clearcoatRoughness:.06,side:T.DoubleSide});const pool=new T.Mesh(pG,bloodM);pool.frustumCulled=false;pool.receiveShadow=true;S.add(pool);
const fG=new T.PlaneGeometry(1,1,120,120);const film=new T.Mesh(fG,phys({color:0xeaf6ff,roughness:.08,transparent:true,opacity:.17,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:2.2,side:T.DoubleSide,depthWrite:false}));film.frustumCulled=false;film.renderOrder=5;S.add(film);film.material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','float fr9=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.2);diffuseColor.a=clamp(diffuseColor.a*.35+fr9*.65+dot(outgoingLight,vec3(.33))*.10*step(.9,dot(outgoingLight,vec3(.33))),0.,.9);\n#include <opaque_fragment>')};
const POP=18.06;
const pR=t=>t<POP?0:4.3*(1-Math.exp(-(t-POP)*1.15))+.05*Math.max(0,t-POP);
const pH=(x,z,t)=>{const Q=pR(t);if(Q<=0)return 0;const a=Math.atan2(z,x/1.12),d=Math.hypot(x/1.12,z),e=Q*(1+.13*sn(Math.cos(a)*1.4,Math.sin(a)*1.4)+.06*sn(Math.cos(a)*4,Math.sin(a)*4));const k=1-d/e;if(k<=0)return k*2;const sq=bump(22.3,22.8,23.5,24.1,t);return (.95+.5*sq)*Math.pow(1-Math.pow(1-k,3.2),.5)*(1+.10*sn(x*.9,z*.9,t*1.6))+.05};
const NB=170,burstI=new T.InstancedMesh(rbcG,phys({color:0xd3110f,roughness:.25,clearcoat:.6,side:T.DoubleSide}),NB);burstI.frustumCulled=false;burstI.castShadow=true;S.add(burstI);const bp=[...Array(NB)].map(()=>({a:rr(0,6.28),v:rr(2,10),u:rr(3,9),t:rr(0,.9),s:rr(.12,.3),r:rr(0,6)}));
// ketchup
const bot=new T.Group();{const pr=[[.001,-2],[1.0,-2],[1.12,-1.85],[1.15,-.6],[1.0,0],[1.12,.7],[1.12,1.5],[.7,2.1],[.42,2.35]].map(p=>new T.Vector2(...p));const lb=canvTex(1024,512,(c,w,h)=>{c.fillStyle='#fff4dc';c.fillRect(0,0,w,h);c.fillStyle='#1f7a3a';c.fillRect(0,0,w,42);c.fillRect(0,h-42,w,42);c.fillStyle='#c5140f';c.font='900 118px "Inter Display"';c.textAlign='center';for(const x of[170,512,853]){c.fillText('KETCHUP',x,298,310)}});
 const b=new T.Mesh(new T.LatheGeometry(new T.SplineCurve(pr).getPoints(60),56),phys({color:0xc9150f,roughness:.2,clearcoat:.8}));const l=new T.Mesh(new T.CylinderGeometry(1.17,1.17,1.7,56,1,true),phys({map:lb,roughness:.5}));l.position.y=-.35;l.scale.y=-1;l.material.side=T.DoubleSide;lb.wrapS=T.RepeatWrapping;lb.repeat.x=-1;const n=new T.Mesh(new T.CylinderGeometry(.10,.5,1.0,40),phys({color:0xffffff,roughness:.3}));n.position.y=2.8;b.castShadow=l.castShadow=n.castShadow=true;bot.add(b,l,n)}S.add(bot);
const jet=new T.Mesh(new T.CylinderGeometry(.13,.2,1,20),bloodM);S.add(jet);
// O2
const NO=46,oxM=phys({color:0x59c8ff,emissive:0x1183ff,emissiveIntensity:.75,roughness:.15,clearcoat:1}),ox=new T.InstancedMesh(new T.SphereGeometry(.30,24,18),oxM,NO*2);ox.frustumCulled=false;ox.castShadow=true;S.add(ox);const op=[...Array(NO)].map((_,i)=>{const a=rr(0,6.28),q=Math.sqrt(R())*3.9;return{x:Math.cos(a)*q,z:Math.sin(a)*q,t:26.75+i/NO*3.2+rr(0,.2),r:rr(0,6),w:rr(-2,2)}});
const o2T=canvTex(256,160,(c)=>{c.font='900 120px "Inter Display"';c.textAlign='center';c.lineWidth=20;c.lineJoin='round';c.strokeStyle='#06365f';c.fillStyle='#fff';c.strokeText('O₂',128,115);c.fillText('O₂',128,115)});const lab=op.map(()=>{const s=new T.Sprite(new T.SpriteMaterial({map:o2T,depthTest:false,transparent:true}));s.renderOrder=9;s.scale.set(1.35,.84,1);S.add(s);return s});
const rings=op.map(()=>{const m=new T.Mesh(new T.RingGeometry(.86,1,48),new T.MeshBasicMaterial({color:0xbfeaff,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.renderOrder=8;S.add(m);return m});
const glow=new T.PointLight(0xff3020,0,16,1.5);glow.position.set(0,3,0);S.add(glow);
const sc=cam();sc.fov=38;sc.updateProjectionMatrix();
function surf(t){const o=new T.Object3D();const sw=ss(17.3,POP,t)*(t<POP?1:0),after=t>=POP;
 const vp=vG.attributes.position;for(let i=0;i<=VS;i++){const x=-24+48*i/VS;const[px,py,pz]=path(x);let q=.40*(1+.06*Math.sin(x*1.5-t*9));q*=1+sw*1.6*Math.exp(-x*x/1.3)*(1+.08*Math.sin(t*60));if(after)q*=1-.9*Math.exp(-x*x/.5);for(let j=0;j<=VR;j++){const a=j/VR*6.2832+Math.PI;vp.setXYZ(i*(VR+1)+j,px,py+Math.cos(a)*q+(q-.4)*.8,pz+Math.sin(a)*q)}}vp.needsUpdate=true;vG.computeVertexNormals();
 vMat.emissive.setRGB(sw*.35,0,0);
 // hair falls at 16.1, rolls away
 const hf=1-ss(15.95,16.3,t),bo=Math.abs(Math.sin((t-16.3)*9))*.35*Math.exp(-Math.max(0,t-16.3)*5)*(t>16.3?1:0);hair.visible=t<19.2;hair.position.set(0,1.38+hf*9+bo,-3.3-ss(17.5,19,t)*13);hair.rotation.x=ss(17.5,19,t)*-6;
 // pool
 const Q=pR(t);pool.visible=film.visible=true;pool.visible=after;{const p=pG.attributes.position;for(let i=0,k=0;i<=48;i++)for(let j=0;j<=180;j++,k++){const a=j/180*6.28318,u=Math.sin(i/48*1.5708),c=Math.cos(a),q=Math.sin(a);const e=Math.max(.01,Q)*(1+.13*sn(c*1.4,q*1.4)+.06*sn(c*4,q*4));const x=c*u*e*1.12,z=q*u*e;p.setXYZ(k,x,i==48?-.2:Math.max(.02,pH(x,z,t)),z)}p.needsUpdate=true;pG.computeVertexNormals()}
 const pur=bump(24.9,25.7,27.02,27.16,t),br=ss(27.1,30.5,t);bloodM.color.setRGB(mix(mix(.46,.66,br),.13,pur),mix(.001,.012,pur),mix(.004,.17,pur));bloodM.emissive.setRGB(.10*br+.35*bump(27.03,27.12,27.2,27.7,t),0,0);
 const wr=bump(22.8,23.1,24.2,25,t);{const p=fG.attributes.position;for(let i=0,k=0;i<=120;i++)for(let j=0;j<=120;j++,k++){const x=(j/120-.5)*26,z=(i/120-.5)*26;const vz=Math.sin(x*.42)*.8;const vh=(.98+sw*2.3*Math.exp(-x*x/2.2))*Math.exp(-Math.pow((z-vz)/(1+sw*1.1),2));const h=Math.max(vh,pH(x,z,t)+.10,.22)+.05*sn(x*1.3,z*1.3,t*.8)+wr*.13*Math.abs(sn(x*2.6+z,z*2.2-x))+.08*sn(x*.5,z*.5);p.setXYZ(k,x,h+.06,z)}p.needsUpdate=true;fG.computeVertexNormals()}film.material.opacity=.15+.10*wr;
 // burst cells
 burstI.visible=after&&t<20.6;if(burstI.visible){for(let i=0;i<NB;i++){const b=bp[i],u=t-POP-b.t*.5;if(u<0||u>1.7)o.scale.setScalar(0);else{const d=(1-Math.exp(-u*1.8))/1.8*b.v;const x=Math.cos(b.a)*d,z=Math.sin(b.a)*d;const y=.8+b.u*u*.7-9*u*u;const cap=2.6;o.position.set(x,Math.max(.1,y>cap?cap-(y-cap)*.3:y),z);o.rotation.set(b.r+u*7,b.r*2+u*5,0);o.scale.setScalar(b.s*(1-ss(1.2,1.7,u)))}o.updateMatrix();burstI.setMatrixAt(i,o.matrix)}burstI.instanceMatrix.needsUpdate=true}
 // ketchup
 bot.visible=jet.visible=t>21.9&&t<24.6;if(bot.visible){const inn=ss(21.95,22.35,t),out=ss(23.95,24.5,t),sq=bump(22.4,22.6,23.6,23.8,t);bot.position.set(1.0+out*8,5.6+(1-inn)*9+out*5,-1.0);bot.rotation.set(0,+(window.KY??-1.22),0);bot.rotation.z=Math.PI-.28+Math.sin(t*20)*.03*sq;bot.scale.set(1-.16*sq*(1+.3*Math.sin(t*18)),1+.04*sq,1-.1*sq);bot.scale.multiplyScalar(1);const tip=V(0,3.3,0).applyMatrix4((bot.updateMatrixWorld(true),bot.matrixWorld));const top=Math.max(.5,tip.y-.6)*cl(sq*1.2);jet.scale.set(1+.15*Math.sin(t*30),Math.max(.01,top),1+.15*Math.sin(t*30));jet.position.set(tip.x,tip.y-top/2,tip.z);if(sq<.05)jet.visible=false}
 // O2
 let oxOn=t>27.12&&t<32.2;ox.visible=oxOn;for(let i=0;i<NO;i++){const p=op[i],u=t-p.t;lab[i].visible=false;rings[i].visible=false;if(!oxOn||u<0){for(const k of[0,1]){o.scale.setScalar(0);o.updateMatrix();ox.setMatrixAt(i*2+k,o.matrix)}continue}
  const y=11-u*6.2,sf=pH(p.x,p.z,t)+.3;const yy=y>sf?y:Math.max(-1.5,sf-(sf-y)*.3);const a=p.r+u*p.w;for(const k of[0,1]){const s=k?1:-1;o.position.set(p.x+Math.cos(a)*.23*s,yy+Math.sin(p.r)*.1*s,p.z+Math.sin(a)*.23*s);o.scale.setScalar(1);o.updateMatrix();ox.setMatrixAt(i*2+k,o.matrix)}
  lab[i].visible=y>sf;lab[i].position.set(p.x,yy,p.z);const w=u-(11-sf)/6.2;if(w>0&&w<.6){rings[i].visible=true;rings[i].position.set(p.x,sf+.12,p.z);rings[i].scale.setScalar(.3+w*2.2);rings[i].material.opacity=.9*(1-w/.6)}}ox.instanceMatrix.needsUpdate=true;glow.intensity=9*br;
 // camera (one continuous move)
 let P=V(3.0,2.2,5.5),L=V(0,.6,-.6);P.lerp(V(5.2,3.4,10.5),ss(15.8,16.7,t));L.lerp(V(0,.9,-1),ss(15.8,16.5,t));P.lerp(V(1.6,3.0,7.4),ss(17.2,18.0,t));L.lerp(V(0,.8,0),ss(17.2,18,t));
 P.lerp(V(-3.5,8.8,14.0),ss(18.05,19.6,t));L.lerp(V(0,.2,0),ss(18.05,19,t));P.lerp(V(-1.5,6.8,16.5),ss(21.2,22.5,t));L.lerp(V(.2,2.6,0),ss(21.6,22.3,t));P.lerp(V(2.4,11.5,13.5),ss(23.8,25.2,t));L.lerp(V(0,.2,0),ss(23.8,24.8,t));P.lerp(V(4.6,7.6,17.5),ss(27.0,28.4,t));L.lerp(V(0,2.3,0),ss(27,28.4,t));P.lerp(V(-1.5,6.2,14.5),ss(28.4,30.9,t));
 P.lerp(V(0,34,9),Math.pow(ss(30.9,32.0,t),1.5));L.lerp(V(0,0,0),ss(30.9,31.5,t));
 let sh=(t>POP?Math.exp(-(t-POP)*3.5)*.35:sw*.05)+(t>22.3?Math.exp(-(t-22.3)*7)*.15:0)+(t>16.27?Math.exp(-(t-16.27)*7)*.2:0);if(t>27.04)sh+=Math.exp(-(t-27.04)*6)*.2;P.x+=Math.sin(t*73)*sh;P.y+=Math.sin(t*91+2)*sh;sc.position.copy(P);sc.lookAt(L);S.fog.near=mix(16,40,ss(30.9,31.6,t));S.fog.far=mix(46,90,ss(30.9,31.6,t));r.toneMappingExposure=.98;r.render(S,sc)}
/* ---------------- COMPOSITE ---------------- */
const groups=[];{let c=null;for(const w of words){const j=c?[...c.w,w].map(x=>x.w).join(' '):'';if(!c||c.t!=w.t||c.w.length>=3||j.length>15||/[.!?,]$/.test(c.w[c.w.length-1].w)||w.s-c.w[c.w.length-1].e>.18){c={t:w.t,sp:w.sp,w:[]};groups.push(c)}c.w.push(w)}groups.forEach((g,i)=>{g.s=g.w[0].s;const e=g.w[g.w.length-1].e;const n=groups[i+1];g.e=n&&n.w[0].s-e<.2?n.w[0].s:e+.08})}
const HOT={blood:'#ff2b2b','blood.':'#ff2b2b','red.':'#ff2b2b',bright:'#ff2b2b','popped.':'#ff2b2b','purple,':'#b45cff','achoo!':'#7fe3ff',oxygen:'#5cc8ff','ketchup':'#ff4a2b'};
await document.fonts.load('900 90px "Inter Display"');
function caption(t){const g=groups.find(g=>t>=g.s&&t<g.e);if(!g)return;const big=g.w[0].w=='ACHOO!';const k=cl((t-g.s)/.11);const pop=big?1.5+.25*Math.sin(t*50)*Math.exp(-(t-g.s)*4):.72+.36*Math.sin(k*Math.PI*.62)/Math.sin(Math.PI*.62)*(k<1?1.0:.78/1)+0;const s=big?pop:(k<1?mix(.7,1.08,k):mix(1.08,1,cl((t-g.s-.11)/.08)));
 cx.save();cx.translate(W/2,1430);cx.scale(s,s);cx.font='900 120px "Inter Display"';cx.textBaseline='middle';const sp=26;let ws=g.w.map(w=>cx.measureText(w.w).width),tot=ws.reduce((a,b)=>a+b,0)+sp*(ws.length-1);if(tot>900)cx.scale(900/tot,900/tot);let x=-tot/2;cx.lineJoin='round';
 for(const[i,w]of g.w.entries()){cx.shadowColor='rgba(0,0,0,.55)';cx.shadowBlur=22;cx.shadowOffsetY=8;cx.lineWidth=27;cx.strokeStyle='#000';cx.strokeText(w.w,x,0);cx.shadowColor='transparent';x+=ws[i]+sp}x=-tot/2;for(const[i,w]of g.w.entries()){cx.fillStyle=HOT[w.w.toLowerCase()]||(g.sp=='M'?'#ffd83a':'#fff');cx.fillText(w.w,x,0);x+=ws[i]+sp}cx.restore()}
const vg=(()=>{const c=document.createElement('canvas');c.width=W/4;c.height=H/4;const x=c.getContext('2d'),g=x.createRadialGradient(W/8,H/8,H/14,W/8,H/8,H/7);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.42)');x.fillStyle=g;x.fillRect(0,0,W,H);return c})();
const put=(a=1)=>{cx.globalAlpha=a;cx.drawImage(r.domElement,0,0,W,H);cx.globalAlpha=1};
const redIn=(k)=>{if(k<=0)return;const g=cx.createRadialGradient(W/2,H/2,0,W/2,H/2,H*.65);const e=cl(k);g.addColorStop(0,`rgba(120,4,8,${cl(e*1.6)})`);g.addColorStop(cl(e),`rgba(110,2,6,${cl(e*1.2)})`);g.addColorStop(1,`rgba(74,2,6,${cl(e*1.0)})`);cx.fillStyle=g;cx.fillRect(0,0,W,H)};
window.frame=(t)=>{let fi=null;
 if(t<14.02){fi=face(t);put();redIn(ss(13.45,14.0,t))}
 else if(t<15.95){tunnel(t);put();redIn(1-ss(14.0,14.24,t));redIn(ss(15.76,15.94,t))}
 else if(t<31.9){surf(t);put();redIn(1-ss(15.95,16.1,t));if(t>31.4){fi=face(t);put(ss(31.4,31.88,t))}}
 else{fi=face(t);put()}
 if(t>=POP&&t<POP+.35){cx.fillStyle=`rgba(255,40,30,${.75*(1-(t-POP)/.35)})`;cx.fillRect(0,0,W,H)}
 if(t>=SN&&t<SN+.2){cx.fillStyle=`rgba(255,255,255,${.6*(1-(t-SN)/.2)})`;cx.fillRect(0,0,W,H)}
 cx.drawImage(vg,0,0,W,H);
 if(fi&&t>35.45&&t<38.05){const a=bump(35.45,35.6,37.9,38.05,t),d=Math.floor(fi.day);const p=1+.14*Math.pow(1-(fi.day%1),4);cx.save();cx.globalAlpha=a;cx.translate(W/2,330);cx.scale(p,p);cx.font='900 150px "Inter Display"';cx.textAlign='center';cx.textBaseline='middle';cx.lineJoin='round';cx.lineWidth=28;cx.strokeStyle='#000';cx.strokeText('DAY '+d,0,0);cx.fillStyle='#fff';cx.fillText('DAY '+d,0,0);cx.restore()}
 if(t>16.35&&t<17.45){const a=bump(16.35,16.45,17.3,17.45,t);for(const[tx,x,y,z,c]of[['HAIR',0,1.38,-1.9,'#ffb36b'],['BLOOD VESSEL',.9,.45,.3,'#fff']]){const v=V(x,y,z).project(sc);cx.save();cx.globalAlpha=a;cx.font='900 84px "Inter Display"';cx.textAlign='center';cx.textBaseline='middle';cx.lineJoin='round';cx.lineWidth=18;cx.strokeStyle='#000';const X=(v.x+1)*W/2,Y=(1-v.y)*H/2;cx.strokeText(tx,X,Y);cx.fillStyle=c;cx.fillText(tx,X,Y);cx.restore()}}
 caption(t);return cv.toDataURL('image/jpeg',.94)};
window.done=1;
