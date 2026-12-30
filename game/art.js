// Drawing: everything is flat ink-cartoon shapes, projected by hand onto a 2D canvas.
const INK='#12171a', BONE='#f6edd6', BRASS='#d99a2b', BRASS2='#a86a1c', RED='#e9452f', TEAL='#69d2c4', DEEP='#123b40';
const cv=document.getElementById('c'), g=cv.getContext('2d');
let W=0,H=0,F=0,quality=1;
function fit(){const d=Math.min(devicePixelRatio||1,1.75)*quality;W=innerWidth;H=innerHeight;cv.width=W*d;cv.height=H*d;g.setTransform(d,0,0,d,0,0);F=H*.85}
addEventListener('resize',fit);fit();
const TAU=Math.PI*2;
const cam={x:0,z:0,a:0,y:1.7,sx:0,sy:0,c:1,s:0};
const setCam=(x,z,a,y)=>{cam.x=x;cam.z=z;cam.a=a;cam.y=y;cam.c=Math.cos(a);cam.s=Math.sin(a)};
const view=(x,y,z)=>{const dx=x-cam.x,dz=z-cam.z;return[dx*cam.c-dz*cam.s,y-cam.y,dx*cam.s+dz*cam.c]};
const scr=v=>[W/2+cam.sx+v[0]/v[2]*F,H*.48+cam.sy-v[1]/v[2]*F];
const NEAR=.15;
// polygon in world space, clipped at the near plane
function poly(pts,fill,stroke,lw){
  const v=pts.map(p=>view(p[0],p[1],p[2])),o=[];
  for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length];
    if(a[2]>=NEAR)o.push(a);
    if((a[2]>=NEAR)!==(b[2]>=NEAR)){const t=(NEAR-a[2])/(b[2]-a[2]);o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,NEAR])}}
  if(o.length<3)return;
  g.beginPath();o.forEach((p,i)=>{const q=scr(p);i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])});g.closePath();
  if(fill){g.fillStyle=fill;g.fill()} if(stroke){g.strokeStyle=stroke;g.lineWidth=lw||2;g.stroke()}
}
function disc(x,z,r,fill,stroke,lw,y=.01,n=28){const p=[];for(let i=0;i<n;i++)p.push([x+Math.cos(i/n*TAU)*r,y,z+Math.sin(i/n*TAU)*r]);poly(p,fill,stroke,lw)}
function band(x,z,r0,r1,fill,y=.02,n=48){for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1.04)/n*TAU;
  poly([[x+Math.cos(a)*r0,y,z+Math.sin(a)*r0],[x+Math.cos(a)*r1,y,z+Math.sin(a)*r1],[x+Math.cos(b)*r1,y,z+Math.sin(b)*r1],[x+Math.cos(b)*r0,y,z+Math.sin(b)*r0]],fill)}}
// draw fn in world units, standing at x,y,z, facing the camera (y goes down in the drawing)
function board(x,y,z,fn){const v=view(x,y,z);if(v[2]<.35)return;const p=scr(v),s=F/v[2];
  if(p[0]<-s*5||p[0]>W+s*5)return;g.save();g.translate(p[0],p[1]);g.scale(s,s);g.lineJoin=g.lineCap='round';fn();g.restore()}
const ink=(w=.06)=>{g.strokeStyle=INK;g.lineWidth=w;g.stroke()};
const circ=(x,y,r,f,w)=>{g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=f;g.fill();if(w!==0)ink(w)};
const oval=(x,y,a,b,f,w,rot=0)=>{g.beginPath();g.ellipse(x,y,a,b,rot,0,TAU);g.fillStyle=f;g.fill();if(w!==0)ink(w)};
const line=(p,c,w)=>{g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.strokeStyle=c;g.lineWidth=w;g.stroke()};
const hose=(x0,y0,cx,cy,x1,y1,c,w)=>{for(const[k,l]of[[INK,w+.09],[c,w]]){g.beginPath();g.moveTo(x0,y0);g.quadraticCurveTo(cx,cy,x1,y1);g.strokeStyle=k;g.lineWidth=l;g.stroke()}};
function shape(p,f,w=.06){g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.fillStyle=f;g.fill();if(w)ink(w)}
function cog(x,y,r,rot,f,n=10,w=.06){g.beginPath();for(let i=0;i<n*4;i++){const a=rot+i/(n*4)*TAU,q=(i%4<2)?r:r*.78;g.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}g.closePath();g.fillStyle=f;g.fill();if(w)ink(w)}
// pie-cut cartoon eye
function eye(x,y,r,lx=0,f=BONE){oval(x,y,r*.8,r,f,r*.16);const px=x+lx*r*.3;g.beginPath();g.moveTo(px,y+r*.15);g.arc(px,y+r*.15,r*.52,-.5,TAU-1.3);g.closePath();g.fillStyle=INK;g.fill()}
const glove=(x,y,r)=>{circ(x,y,r,BONE,.06);circ(x-r*.7,y-r*.5,r*.45,BONE,.05);circ(x,y,r*.85,BONE,0)};
const heart=(x,y,s,f,w=.05)=>{g.beginPath();g.moveTo(x,y+s);g.bezierCurveTo(x-s*1.7,y-s*.1,x-s*.8,y-s*1.3,x,y-s*.4);g.bezierCurveTo(x+s*.8,y-s*1.3,x+s*1.7,y-s*.1,x,y+s);g.fillStyle=f;g.fill();ink(w)};
const flash=(e,c)=>e.hit>0?'#fff':c;

function drawEnemy(e,t){
  if(e.type==='screw'){ // hopping screw
    const q=1+Math.sin(t*9+e.id)*.08;g.scale(1/q,q);
    hose(-.2,-.3,-.35,-.15,-.3,0,INK,.05);hose(.2,-.3,.35,-.15,.3,0,INK,.05);
    shape([[-.3,-.25],[.3,-.25],[.3,-1],[-.3,-1]],flash(e,'#8fb0ad'));
    for(let i=0;i<3;i++)line([[-.3,-.35-i*.17],[.3,-.45-i*.17]],INK,.05);
    oval(0,-1.12,.52,.24,flash(e,'#c9dedb'),.06);eye(-.16,-.95,.17);eye(.16,-.95,.17);line([[-.34,-1.22],[-.04,-1.1]],INK,.06);line([[.34,-1.22],[.04,-1.1]],INK,.06);
  }else if(e.type==='cog'){
    cog(0,-.62,.62,t*(e.dash>0?16:3),flash(e,e.wind>0?RED:BRASS),9);circ(0,-.62,.38,flash(e,'#f0c25e'),.05);
    eye(-.13,-.68,.15);eye(.13,-.68,.15);g.beginPath();g.arc(0,-.5,.14,0,Math.PI);g.fillStyle=INK;g.fill();
  }else{ // cuckoo
    const w=Math.sin(t*16+e.id)*.4;
    oval(-.45,-.45-w*.4,.4,.16,flash(e,'#2f8f8a'),.05,w);oval(.45,-.45-w*.4,.4,.16,flash(e,'#2f8f8a'),.05,-w);
    circ(0,-.45,.38,flash(e,TEAL),.06);eye(-.14,-.55,.15);eye(.14,-.55,.15);
    shape([[-.14,-.38],[.14,-.38],[0,-.14]],e.wind>0?RED:'#f0c25e',.05);
    line([[-.05,-.82],[-.1,-1.02]],INK,.06);line([[.05,-.82],[.12,-1]],INK,.06);
  }
}

// The Watchmaker. b.has holds what the player gave up; each one is visible on him.
function drawBoss(b,t){
  const h=b.has,sq=1+Math.sin(t*5)*.025;g.scale(1/sq,sq);
  const mad=b.phase>2,up=b.pose==='throw'?1:0,air=b.y>.3;
  if(h.blink)for(const s of[-1,1])for(let i=0;i<3;i++)oval(s*(1.7+i*.28),-2.7-i*.38+Math.sin(t*8)*.1,.75,.2,BONE,.06,s*(-.5-i*.25));
  // legs
  if(h.speed){hose(-.5,-1,-.7,-.7,-.6,-.4,INK,.12);hose(.5,-1,.7,-.7,.6,-.4,INK,.12);cog(-.6,-.35,.36,t*9,RED,8);cog(.6,-.35,.36,t*9,RED,8)}
  else{const k=air?.5:Math.sin(t*6)*.12;hose(-.5,-1,-.8,-.6-k,-.6,-.12,INK,.12);hose(.5,-1,.8,-.6+k,.6,-.12,INK,.12);oval(-.72,-.12,.42,.18,'#6b2b1d',.07);oval(.72,-.12,.42,.18,'#6b2b1d',.07)}
  // far arm
  const gs=h.giant?.52:.3,ay=b.pose==='arms'?-2.1:-1.7;
  if(b.pose!=='arms'){const wy=Math.sin(t*4)*.15;hose(1.45,-2.2,2.3,-1.9,2.1,ay+wy+.4,INK,.13);glove(2.1,ay+wy+.5,gs)}
  // body
  circ(0,-2.35,1.62,flash(b,BRASS2),.1);circ(-.06,-2.4,1.5,flash(b,BRASS),0);circ(0,-2.35,1.25,flash(b,mad?'#ffd2b8':BONE),.08);
  for(let i=0;i<12;i++){const a=i/12*TAU;line([[Math.sin(a)*1.02,-2.35-Math.cos(a)*1.02],[Math.sin(a)*1.17,-2.35-Math.cos(a)*1.17]],INK,i%3?.05:.11)}
  // eyes
  const el=h.homing?RED:BONE;eye(-.36,-2.62,.36,Math.sin(t)*.7,mad?'#ffe08a':BONE);eye(.36,-2.62,.36,Math.sin(t)*.7,h.homing?'#ff8b78':(mad?'#ffe08a':BONE));
  if(h.homing){g.beginPath();g.arc(.36,-2.62,.45,0,TAU);g.strokeStyle=el;g.lineWidth=.09;g.stroke();line([[.36,-3.16],[.36,-2.98]],RED,.06);line([[.9,-2.62],[.74,-2.62]],RED,.06)}
  line([[-.8,-3.12],[-.14,-2.94+(mad?.08:0)]],INK,.12);line([[.8,-3.12],[.14,-2.94+(mad?.08:0)]],INK,.12);
  // moustache is a pair of clock hands
  const m=b.pose==='throw'?.25:Math.sin(t*3)*.08;
  g.save();g.translate(0,-2.12);for(const s of[-1,1]){g.save();g.scale(s,1);g.rotate(m-.12);shape([[0,-.07],[.62,-.16],[.95,0],[.62,.16],[0,.07]],INK,.03);g.restore()}g.restore();circ(0,-2.14,.15,RED,.05);
  // mouth
  g.beginPath();g.ellipse(0,-1.72,.42,b.pose?.26:.16,0,0,TAU);g.fillStyle='#4a1218';g.fill();ink(.06);
  if(h.vamp){shape([[-.28,-1.86],[-.12,-1.88],[-.2,-1.55]],'#fff',.03);shape([[.28,-1.86],[.12,-1.88],[.2,-1.55]],'#fff',.03)}
  if(h.hearts)heart(-1.12,-1.3,.34+Math.max(0,Math.sin(t*7))*.06,RED,.07);
  if(h.slow){g.save();g.translate(1.1,-1.25);g.rotate(Math.sin(t*2)*.3);shape([[-.24,-.36],[.24,-.36],[-.24,.36],[.24,.36]],TEAL,.06);g.restore()}
  // bells and hat
  for(const s of[-1,1]){oval(s*.98,-3.78,.42,.32,flash(b,'#f0c25e'),.08,s*.6)}
  shape([[-.62,-3.85],[.62,-3.85],[.52,-4.75],[-.52,-4.75]],'#1d5a5c',.08);shape([[-.6,-4.02],[.6,-4.02],[.58,-4.22],[-.58,-4.22]],RED,.05);oval(0,-3.86,.98,.16,'#1d5a5c',.08);
  if(h.rapid)for(let i=0;i<3;i++){const k=(t*1.6+i/3)%1;g.globalAlpha=1-k;circ(Math.sin(i*4+t)*.3,-4.8-k*1.1,.14+k*.25,'#fff',0);g.globalAlpha=1}
  if(h.boom)for(const s of[-1,1]){circ(s*.75,-4.25,.24,INK,.04);line([[s*.75,-4.48],[s*.9,-4.68]],BONE,.05);circ(s*.9,-4.7,.07+Math.random()*.05,'#ffd84a',0)}
  if(h.bird){g.save();g.translate(-1.35,-3.35);g.scale(.8,.8);drawEnemy({type:'bird',id:1,hit:0},t);g.restore()}
  // near arm
  if(b.pose!=='arms'){const x=up?-2:-2.1,y=up?-3.5:-1.4-Math.sin(t*4)*.15;hose(-1.45,-2.2,-2.4,-2.2,x,y,INK,.13);if(up)for(let i=0;i<(h.triple?3:1);i++)cog(x-.1+i*.4-(h.triple?.4:0),y-.55,h.giant?.55:.36,t*6,RED,8);glove(x,y,gs)}
  if(h.triple)for(let i=0;i<3;i++){const a=t*1.5+i*TAU/3;circ(Math.cos(a)*.62,-4.95+Math.sin(a)*.1,.13,'#f0c25e',.05)}
  if(b.guard>0){g.globalAlpha=.55+Math.sin(t*20)*.15;cog(0,-2.4,2.35,t*.8,TEAL,14,.1);g.globalAlpha=1}
}

function backdrop(t,boss){
  const sk=g.createLinearGradient(0,0,0,H*.6);sk.addColorStop(0,boss?'#3a1220':'#0c2a33');sk.addColorStop(1,boss?'#b8402c':'#2f8583');g.fillStyle=sk;g.fillRect(0,0,W,H*.62);
  const put=(a,y,fn)=>{let d=((a-cam.a+Math.PI)%TAU+TAU)%TAU-Math.PI;if(Math.abs(d)<1.35){g.save();g.translate(W/2+cam.sx+Math.tan(d)*F,H*.48+cam.sy-y*F);g.scale(F,F);fn();g.restore()}};
  put(.35,.42,()=>{circ(0,0,.14,boss?'#ffd9a0':'#eaf3da',0);circ(.05,-.03,.12,boss?'#7d2526':'#154149',0)});
  const far=boss?'#8d2f2a':'#23686b',mid=boss?'#6a2028':'#1a5054';
  for(let i=0;i<9;i++)put(i*.7,.12+(i%3)*.07,()=>{cog(0,0,.24+(i%4)*.06,t*(i%2?.15:-.12)+i,i%2?far:mid,14,0);circ(0,0,.08,boss?'#b8402c':'#2f8583',0)});
}
function arena(t,boss){
  const wA=boss?'#5a1c26':'#17474b',wB=boss?'#6d242a':'#1d5659',n=36;
  g.fillStyle=boss?'#3b1520':'#123b40';g.fillRect(0,H*.48+cam.sy,W,H);
  const q=[];for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU;q.push([a,b,i])}
  const RR=R+.6;
  for(const[a,b,i]of q){const A=[Math.cos(a)*RR,Math.sin(a)*RR],B=[Math.cos(b)*RR,Math.sin(b)*RR],h=2.4+(i%3===0?.7:0);
    poly([[A[0],0,A[1]],[A[0],h,A[1]],[B[0],h,B[1]],[B[0],0,B[1]]],i%2?wA:wB,INK,2);
    if(i%3===0){const m=(a+b)/2;board(Math.cos(m)*(RR-.05),2.2,Math.sin(m)*(RR-.05),()=>{g.globalAlpha=.25;circ(0,0,.8,'#ffd98a',0);g.globalAlpha=1;circ(0,0,.24,'#ffe9b0',.06)})}}
  disc(0,0,RR,boss?'#8a3a30':'#2c7473',INK,3,0,36);
  band(0,0,R-2.6,R-2.2,boss?'#c9973f':'#d9b45a');band(0,0,5,5.2,boss?'#c9973f':'#d9b45a',.02,32);
  for(let i=0;i<12;i++){const a=i/12*TAU,c=Math.cos(a),s=Math.sin(a),w=i%3?.12:.3,r0=i%3?11.4:10.2,r1=13;poly([[c*r0-s*w,.02,s*r0+c*w],[c*r1-s*w,.02,s*r1+c*w],[c*r1+s*w,.02,s*r1-c*w],[c*r0+s*w,.02,s*r0-c*w]],BONE)}
  disc(0,0,.7,BRASS,INK,2,.02);
}
// player's wind-up blaster
function weapon(p,t){
  const s=Math.min(H*.36,W*.42),k=p.kick,bob=Math.sin(p.walk*9);
  g.save();g.translate(W*.68+bob*s*.03,H+s*.08+Math.abs(bob)*s*.03+k*s*.12);g.scale(s,s);g.rotate(-.22-k*.05);g.lineJoin=g.lineCap='round';
  const w=.016,big=p.has.giant?1.35:1;
  shape([[-.13,.2],[.2,.2],[.16,-.34],[-.1,-.34]],'#1b6b69',w);
  const bar=p.has.triple?[-.13,.13,0]:[0];
  for(const x of bar){shape([[x-.055*big+.02,-.4],[x+.055*big+.02,-.4],[x*.75+.04*big+.02,-.8],[x*.75-.04*big+.02,-.8]],BRASS,w);oval(x*.75+.02,-.8,.055*big,.026*big,INK,w)}
  oval(.02,-.4,.2,.13,p.has.boom?RED:'#f0c25e',w);oval(-.03,-.43,.09,.04,'#fff3c4',0);
  g.save();g.translate(.27,-.34);g.scale(1,Math.cos(t*(p.has.rapid?12:3)));shape([[-.05,-.02],[.06,-.02],[.06,.02],[-.05,.02]],BONE,w);oval(.11,-.04,.06,.045,BONE,w);oval(.11,.04,.06,.045,BONE,w);g.restore();
  g.beginPath();g.ellipse(.04,-.12,.2,.15,.2,0,TAU);g.fillStyle=BONE;g.fill();ink(w);
  for(let i=0;i<3;i++)oval(-.12+i*.012,-.2+i*.075,.075,.042,BONE,w,-.1);
  if(k>.6){g.globalAlpha=k;for(const x of bar)cog(x*.75+.02,-.87,.11*big,t*20,'#ffe9a0',7,0);g.globalAlpha=1}
  g.restore();
  if(p.has.bird){g.save();g.translate(W*.16,H*.74+Math.sin(t*3)*10);g.scale(H*.11,H*.11);g.lineJoin=g.lineCap='round';drawEnemy({type:'bird',id:4,hit:0},t);g.restore()}
}
function radar(p,list){
  const r=Math.min(52,H*.075),x=W/2,y=H-r-14;g.save();g.translate(x,y);circ(0,0,r,'#12171acc',3);g.strokeStyle='#d99a2b';g.lineWidth=3;g.stroke();
  g.fillStyle=BONE;g.beginPath();g.moveTo(0,-8);g.lineTo(6,6);g.lineTo(-6,6);g.fill();
  for(const e of list){const v=view(e.x,0,e.z),d=Math.hypot(v[0],v[2]),k=Math.min(1,d/18)*(r-7)/Math.max(d,.01);circ(v[0]*k,-v[2]*k,e.boss?7:4,e.boss?RED:'#ffb03a',0)}g.restore();
}

// ---- world map (1000 x 600 space) ----
const NODES=[{id:'yard',x:300,y:430,n:'חצר הגלגלים'},{id:'tower',x:560,y:300,n:'מגדל השען'},{id:'circus',x:790,y:420,n:'הקרקס'},{id:'lake',x:850,y:200,n:'האגם'}];
function drawMap(m,t,save){
  g.fillStyle='#0e3036';g.fillRect(0,0,W,H);
  const s=Math.max(W/1000,H/600)>Math.min(W/1000,H/600)*1.25?Math.min(W/1000,H/600)*1.12:Math.max(W/1000,H/600);
  g.save();g.translate(W/2-500*s,H/2-300*s);g.scale(s,s);g.lineJoin=g.lineCap='round';
  const sk=g.createLinearGradient(0,-100,0,260);sk.addColorStop(0,'#0c2a33');sk.addColorStop(1,'#3b9189');g.fillStyle=sk;g.fillRect(-900,-600,2800,900);
  circ(180,70,44,'#eaf3da',0);circ(198,60,38,'#1b5259',0);
  for(let i=0;i<30;i++)circ((i*173)%1000,(i*61)%130,1.6,BONE,0);
  const hill=(y,a,f)=>{g.beginPath();g.moveTo(-900,900);for(let x=-900;x<=1900;x+=25)g.lineTo(x,y+Math.sin(x/110+a)*18+Math.sin(x/47+a)*6);g.lineTo(1900,900);g.fillStyle=f;g.fill()};
  hill(165,1,'#2b7a75');hill(200,3,'#23686a');hill(235,5,'#1d585b');
  oval(870,235,120,34,'#5cc0c4',3);oval(860,230,80,14,'#8fdcda',0);
  const path=[[110,500],[300,455],[420,430],[560,365],[680,420],[790,455]];
  for(const[c,w]of[[INK,40],['#d9b98a',32]]){g.beginPath();g.moveTo(...path[0]);for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];g.quadraticCurveTo((a[0]+b[0])/2,a[1],b[0],b[1])}g.moveTo(680,420);g.quadraticCurveTo(800,350,850,262);g.strokeStyle=c;g.lineWidth=w;g.stroke()}
  for(let i=0;i<26;i++){const x=(i*211)%1040-20,y=470+(i*67)%130;if(Math.abs(x-300)<90&&y<500)continue;if(y<520&&x<260)continue;line([[x,y],[x,y+14]],INK,5);circ(x,y-10,16+(i%3)*4,i%2?'#174b4d':'#2f8f7a',3)}
  // home
  shape([[60,480],[130,480],[130,425],[60,425]],BONE,4);shape([[48,428],[95,385],[142,428]],RED,4);shape([[86,480],[106,480],[106,448],[86,448]],INK,0);
  // yard
  cog(262,400,34,t*.5,BRASS,10,4);cog(322,378,26,-t*.65,'#f0c25e',9,4);circ(262,400,11,INK,0);circ(322,378,9,INK,0);
  shape([[232,452],[245,452],[245,398],[232,398]],'#6b2b1d',4);shape([[355,452],[368,452],[368,398],[355,398]],'#6b2b1d',4);
  // tower
  shape([[505,350],[615,350],[600,120],[520,120]],'#6a2028',5);shape([[505,350],[545,350],[548,120],[520,120]],'#54181f',0);shape([[500,125],[620,125],[560,30]],BRASS,5);
  circ(560,175,46,BRASS,5);circ(560,175,36,BONE,3);line([[560,175],[560+Math.sin(t)*28,175-Math.cos(t)*28]],INK,5);line([[560,175],[560+Math.sin(t/6)*18,175-Math.cos(t/6)*18]],RED,6);
  eye(545,240,13);eye(575,240,13);shape([[540,350],[580,350],[580,300],[560,284],[540,300]],INK,3);
  if(!save.ready){line([[530,300],[592,346]],'#8fb0ad',7);line([[592,300],[530,346]],'#8fb0ad',7);circ(560,323,10,BRASS,3)}
  if(save.won){line([[560,30],[560,-10]],INK,5);shape([[560,-10],[600,2],[560,14]],TEAL,3)}
  // circus and fisherman's boat, not open yet
  g.globalAlpha=.55;shape([[735,430],[845,430],[845,375],[735,375]],BONE,4);for(let i=0;i<3;i++)shape([[745+i*36,430],[763+i*36,430],[763+i*36,375],[745+i*36,375]],RED,0);shape([[720,380],[860,380],[790,310]],RED,4);
  shape([[815,215],[905,215],[890,235],[830,235]],'#6b2b1d',4);line([[860,215],[860,165]],INK,5);shape([[864,168],[895,205],[864,205]],BONE,3);g.globalAlpha=1;
  // hero
  if(!m.hero){
  const b=m.moving?Math.abs(Math.sin(t*11))*6:0;oval(m.x,m.y+2,15,5,'#0006',0);g.save();g.translate(m.x,m.y-b);g.scale(m.dir*24,24);
  hose(-.2,-.5,-.3,-.2,-.25,-.05+(m.moving?Math.sin(t*11)*.15:0),INK,.08);hose(.2,-.5,.3,-.2,.25,-.05-(m.moving?Math.sin(t*11)*.15:0),INK,.08);
  oval(0,-.85,.42,.48,'#1b6b69',.1);circ(0,-1.55,.52,BONE,.1);eye(.05,-1.6,.2);eye(.36,-1.6,.18);shape([[-.6,-1.85],[.6,-1.85],[.1,-2.6]],RED,.1);g.restore();
  }
  g.font='700 26px Karantina,Impact';g.textAlign='center';g.direction='rtl';
  for(const n of NODES){const y=n.id==='yard'?492:n.id==='tower'?396:n.id==='circus'?492:286;g.lineWidth=5;g.strokeStyle=INK;g.strokeText(n.n,n.x,y);g.fillStyle=BONE;g.fillText(n.n,n.x,y)}
  if(m.hero){oval(m.x,m.y+2,18,5,'#0006',0);g.save();g.translate(m.x,m.y);g.scale(m.dir*36,36);m.hero(t);g.restore()}
  g.restore();
}
