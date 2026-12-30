// Zuz: animation and drawing. Pose targets are set per state and every joint eases toward them, so states blend.
const Zuz=()=>{const a={face:1,sq:0,sv:0,ph:0,idle:0,land:0,rec:0,acc:0,t:0,air:false,j:null,look:0,tossT:-1,dt:0,wob:0};
  const L=(p,q,k)=>{p[0]+=(q[0]-p[0])*k;p[1]+=(q[1]-p[1])*k;if(q.length>2)p[2]+=(q[2]-p[2])*k};
  // one stride: foot lands ahead, slides back on the ground, then swings forward
  const stride=u=>{u=((u%1)+1)%1;if(u<.5){const k=u*2;return[.46-.92*k,k<.15?-.02:0,k<.25?-.4*(1-k*4):k>.7?(k-.7)*2.6:0]}const k=(u-.5)*2;return[-.46+.92*(k*k*(3-2*k)),-Math.sin(k*Math.PI)*.4,.95*(1-k)-.45*k]};
  function step(dt,s){ // s: state from the game
    a.t+=dt;const k=1-Math.exp(-dt*(s.run?30:19));a.dt=dt;a.face+=(s.dir-a.face)*(1-Math.exp(-dt*20));
    if(s.air&&!a.air){a.sv=4.2}if(!s.air&&a.air){a.sv=-5.4;a.land=.22}a.air=s.air;a.land-=dt;
    a.sv+=(-a.sq*230-a.sv*15)*dt;a.sq+=a.sv*dt;a.rec+=(s.kick>.7?1-a.rec:-a.rec*Math.min(1,dt*13));a.ph+=Math.abs(s.vx||0)*dt*.5;
    const still=!s.run&&!s.air&&!s.dash&&!s.duck&&!s.kick&&!s.hurt&&!s.sup&&!s.win;a.idle=still?a.idle+dt:0;const antic=a.idle>3?(a.idle-3)%7:-1;a.tossT=s.win?(a.t*.9)%1.4:s.intro?s.intro:antic>=0&&antic<1.3?antic:-1;a.tap=antic>3&&antic<5.2;
    let feet,hip=[0,-.44,0],lean=0,back,hand,aim=s.aim||0;const u=a.ph,br=Math.sin(a.t*3.4)*.016;
    if(s.dash){feet=[[-.66,-.34,.7],[-.48,-.14,.55]];hip=[-.1,-.42];lean=.36}
    else if(s.hurt){feet=[[.36,-.16,-.6],[-.12,-.05,.3]];hip=[-.06,-.46];lean=-.26}
    else if(s.air){const v=s.vy;feet=v>3?[[.1,-.02,.7],[-.2,.1,.9]]:v>-4?[[.27,-.3,-.2],[-.16,-.2,.5]]:[[.3,-.06,-.4],[-.3,-.12,.2]];hip=[0,-.46];lean=v>3?.1:-.03}
    else if(s.run){feet=[stride(u),stride(u+.5)];hip=[.02,-.43+Math.cos(u*TAU*2)*.045];lean=.17}
    else if(s.duck){feet=[[.33,0,0],[-.28,0,0]];hip=[0,-.24+br]}
    else if(s.sup){feet=[[.4,0,0],[-.4,0,.1]];hip=[-.06,-.34];lean=-.12}
    else{feet=[[.2,0,a.tap?-Math.max(0,Math.sin(a.t*13))*.5:0],[-.18,0,0]];hip=[0,-.43+br]}
    const neck=[hip[0]+lean,hip[1]-.33+(s.duck?.1:0)+br],head=[neck[0]+lean*.5+.02,neck[1]-.41+(s.duck?.05:0)],sh=[neck[0]+.05,neck[1]+.12],up=Math.max(0,-Math.sin(aim))**2*.5;
    if(a.tossT>=0){hand=[sh[0]+.34,sh[1]-.05-(a.tossT<.25?a.tossT*.9:.22)];aim=-.4}else if(s.run&&!s.kick&&!aim)hand=[sh[0]+.3+Math.sin(u*TAU)*.13,sh[1]+.12-Math.abs(Math.sin(u*TAU))*.08];else hand=[sh[0]+up+Math.cos(aim)*.45,sh[1]+Math.sin(aim)*.45+.03];
    if(s.dash)back=[neck[0]-.56,neck[1]+.1];else if(s.air)back=s.vy>0?[neck[0]-.3,neck[1]-.24]:[neck[0]-.44,neck[1]-.18+Math.sin(a.t*30)*.07];else if(s.run)back=[neck[0]-.24-Math.cos(u*TAU)*.32,neck[1]+.27-Math.max(0,-Math.cos(u*TAU))*.16];else if(s.hurt)back=[neck[0]-.46,neck[1]-.2];else if(s.win)back=[neck[0]-.4,neck[1]-.42];else back=[neck[0]-.31,neck[1]+.33];
    if(!a.j)a.j={f0:feet[0].slice(),f1:feet[1].slice(),hip:hip.slice(),neck:neck.slice(),head:head.slice(),hand:hand.slice(),back:back.slice(),aim:[aim,0]};
    const j=a.j,kf=s.run?Math.min(1,k*1.5):k;L(j.f0,feet[0],kf);L(j.f1,feet[1],kf);L(j.hip,hip.slice(0,2),k);L(j.neck,neck,k);L(j.head,head,k*.72);L(j.hand,hand,Math.min(1,k*1.3));L(j.back,back,k);L(j.aim,[aim,0],Math.min(1,k*1.4));
  }
  return{a,step,draw(s){if(!a.j)step(.016,s);drawZuz(a,s)}}};

function coinPath(r,at=-2.05,nr=.3){nr*=r;const d=2*Math.asin(nr/(2*r)),cx=Math.cos(at)*r,cy=Math.sin(at)*r,A=b=>[Math.cos(b)*r,Math.sin(b)*r],p0=A(at-d),p1=A(at+d);
  g.beginPath();g.arc(0,0,r,at+d,at-d+TAU);g.arc(cx,cy,nr,Math.atan2(p0[1]-cy,p0[0]-cx),Math.atan2(p1[1]-cy,p1[0]-cx),true);g.closePath()}
const curve=(a,b,bend,c,w)=>{const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,dx=b[0]-a[0],dy=b[1]-a[1];g.beginPath();g.moveTo(a[0],a[1]);g.quadraticCurveTo(mx-dy*bend,my+dx*bend,b[0],b[1]);g.strokeStyle=c;g.lineWidth=w;g.stroke()};
function zuzHead(a,s,t,turn){
  const w=.055,O=INK,front=turn>=0,c=Math.max(.1,Math.abs(turn)),blink=(t%3.4)<.1||(t%8.2)>8.08;
  g.save();const th=.09*Math.sqrt(1-Math.min(1,c*c))+.055;
  g.save();g.translate(-th,.012);g.scale(c,1);coinPath(.46);g.restore();g.fillStyle='#9c5f18';g.fill();ink(w);
  g.scale(c,1);coinPath(.46);g.fillStyle=front?'#f0b234':'#4b2a35';g.fill();ink(w);
  g.save();coinPath(.46);g.clip();g.beginPath();g.arc(.08,-.07,.44,0,TAU);g.fillStyle=front?'#ffd467':'#63323d';g.fill();
  if(front){const k=(t%4.2)*1.9-1;g.globalAlpha=.75;shape([[k,-.6],[k+.13,-.6],[k-.25,.6],[k-.38,.6]],'#fff6cf',0);g.globalAlpha=1}g.restore();
  g.beginPath();g.arc(0,0,.39,-1.55,TAU-2.55);g.strokeStyle=front?'#b5761f':'#2a1620';g.lineWidth=.028;g.setLineDash([.012,.062]);g.stroke();g.setLineDash([]);
  g.beginPath();g.arc(.02,-.02,.425,-1.35,.1);g.strokeStyle='#fff3c4';g.lineWidth=.03;g.stroke();
  if(!front){for(const x of[-.12,.16])shape((x>0?[[x+.1,-.12],[x-.1,-.03],[x+.08,.04]]:[[x-.1,-.12],[x+.1,-.03],[x-.08,.04]]),RED,.03);line([[-.2,.2],[-.1,.14],[0,.22],[.1,.14],[.2,.21]],RED,.045);g.restore();return}
  const fall=s.air&&s.vy<-6,mad=s.kick>0||s.sup||s.dash,aim=s.aim||0,lx=.035+(a.tossT>=0?.01:0),ly=a.tossT>=0?-.07:aim<-.4?-.06:s.duck?.0:.01,E=[-.06,.2];
  if(s.hurt){for(const x of E){line([[x-.075,-.18],[x+.06,-.1],[x-.075,-.02]].map(v=>x>0?[2*x-v[0],v[1]]:v),O,.05)}oval(.08,.19,.1,.12,'#4a1218',.045);oval(.08,.25,.06,.04,'#f0705c',0)}
  else{for(const x of E){if(blink){g.beginPath();g.arc(x,-.12,.09,.15,Math.PI-.15);ink(.045);continue}const ry=fall?.2:.17;oval(x,-.1,.108,ry,'#fff',.042);g.save();g.beginPath();g.ellipse(x,-.1,.095,ry-.02,0,0,TAU);g.clip();const px=x+lx,py=-.09+ly;g.beginPath();g.moveTo(px,py);g.arc(px,py,fall?.045:.066,-.45,TAU-1.25);g.closePath();g.fillStyle=O;g.fill();if(mad){g.fillStyle='#ffd467';g.beginPath();g.moveTo(x-.13,-.33);g.lineTo(x+.13,-.33);g.lineTo(x+.13,x<.1?-.13:-.21);g.lineTo(x-.13,x<.1?-.21:-.13);g.fill()}g.restore()}
    const b=mad?1:0,hi=fall||a.tossT>=0?-.05:0;line([[-.18,-.32+hi-b*.0],[-.0,-.33+hi+b*.1]],O,.052);line([[.13,-.33+hi+b*.1],[.3,-.31+hi]],O,.052);
    if(fall){oval(.1,.2,.075,.1,'#4a1218',.04);oval(.1,.25,.045,.03,'#f0705c',0)}
    else if(mad){g.beginPath();g.roundRect(-.06,.13,.3,.13,.05);g.fillStyle='#fff';g.fill();ink(.04);for(const x of[.01,.09,.17])line([[x,.14],[x,.25]],O,.022);line([[-.05,.195],[.23,.195]],O,.022)}
    else{const o=s.run?.03+Math.sin(a.ph*TAU*2)*.02:0;g.beginPath();g.moveTo(-.1,.12);g.quadraticCurveTo(.1,.2,.29,.09);g.quadraticCurveTo(.21,.36+o,.05,.33+o);g.quadraticCurveTo(-.06,.29,-.1,.12);g.closePath();g.fillStyle='#4a1218';g.fill();ink(.042);oval(.09,.275+o,.075,.036,'#f0705c',0);if(s.has.vamp)for(const x of[.0,.17])shape([[x-.03,.155],[x+.035,.155],[x,.225]],'#fff',.018)}}
  oval(-.21,.08,.065,.042,'#f0924e',0);oval(.125,.03,.055,.042,O,0);oval(.108,.014,.018,.012,'#fff',0);g.restore()}
function zuzGun(a,s,t){
  const h=s.has,N=h.triple?3:1,b=1+(h.giant||0)*.14,k=a.rec;g.rotate(-k*.2);g.translate(-k*.11,0);
  for(let i=0;i<N;i++){const o=(i-(N-1)/2)*.12-.04,f=.085*b*(1+k*.5);shape([[0,o-.052*b],[.27-k*.06,o-.042*b],[.4,o-f],[.44,o-f*.9],[.44,o+f*.9],[.4,o+f],[.27-k*.06,o+.042*b],[0,o+.052*b]],BRASS,.04);line([[.05,o-.02*b],[.28,o-.018*b]],'#ffe39a',.022);oval(.44,o,.022,f*.8,INK,0)}
  if(h.rapid){line([[.06,-.12],[.06,-.24],[.14,-.24]],INK,.075);line([[.06,-.12],[.06,-.24],[.14,-.24]],'#c96a3a',.04);const q=(t*3)%1;g.globalAlpha=(1-q)*.8;circ(.2+q*.1,-.26-q*.22,.03+q*.06,'#fff',0);g.globalAlpha=1}
  oval(.02,-.05,.14,.11,h.boom?RED:'#f0c25e',.042);oval(-.02,-.085,.06,.028,'#fff6d0',0);
  if(h.boom){line([[-.02,-.15],[-.06,-.25]],INK,.03);cog(-.07,-.28,.05+Math.random()*.03,t*20,'#ffd84a',5,.015)}
  if(h.homing){circ(.17,-.16,.065,'#fff',.03);circ(.19,-.155,.028,RED,0)}
  g.save();g.translate(-.13,-.06);g.rotate(t*(s.kick?14:2.2));for(const y of[-1,1])oval(0,y*.065,.034,.055,BONE,.026);g.restore()}
function drawZuz(a,s){
  const t=a.t,j=a.j,O=INK,w=.055,h=s.has=s.has||{},n=j.neck,H0=j.hip;
  g.save();const f=a.face<0?-1:1;g.scale(f,1);
  if(s.spin>0){g.translate(0,-.8);g.rotate((.4-s.spin)*17);g.translate(0,.8)}
  if(s.dash){g.translate(0,-.55);g.scale(1.3,.78);g.translate(0,.55)}else{const q=Math.max(-.3,Math.min(.3,a.sq));g.scale(1-q*.75,1+q)}
  const shoe=([x,y,r])=>{g.save();g.translate(x-.03,y-.02);g.rotate(r);g.beginPath();g.moveTo(-.14,0);g.bezierCurveTo(-.2,-.27,.06,-.27,.1,-.17);g.bezierCurveTo(.35,-.22,.38,0,.31,0);g.closePath();g.fillStyle='#7a3420';g.fill();ink(w);g.save();g.clip();g.fillStyle='#4f1e16';g.fillRect(-.3,-.055,.8,.1);g.restore();oval(.19,-.125,.06,.024,'#eaae8a',0,.2);
    if(h.speed){const q=Math.sin(t*(s.run?26:7))*.3;for(let i=0;i<=Math.min(2,h.speed);i++)oval(-.17-i*.06,-.2-i*.055,.13,.045,'#fff',.026,.5+q+i*.2)}g.restore()};
  const mitt=(x,y,pt0)=>{circ(x,y,.12,'#fffaf0',w);if(pt0)oval(x+.02,y-.12,.045,.075,'#fffaf0',.04);oval(x+.04,y-.05,.04,.02,'#fff',0);line([[x-.05,y-.05],[x-.04,y+.03]],O,.022);line([[x+.015,y-.055],[x+.02,y+.025]],O,.022)};
  curve([n[0]-.12,n[1]+.1],j.back,.45,O,.088);mitt(j.back[0],j.back[1],s.win);
  for(const i of[1,0]){const F=i?j.f1:j.f0;curve([H0[0]+(i?-.09:.09),H0[1]],[F[0]-Math.sin(F[2])*.1,F[1]-.17],(i?.14:-.14)-Math.min(.4,-F[1]*.7),O,.088);shoe(F)}
  // body
  const bod=()=>{g.beginPath();g.moveTo(n[0]-.16,n[1]+.02);g.bezierCurveTo(n[0]-.32,H0[1]-.1,H0[0]-.31,H0[1]+.13,H0[0],H0[1]+.14);g.bezierCurveTo(H0[0]+.31,H0[1]+.13,n[0]+.31,H0[1]-.1,n[0]+.16,n[1]+.02);g.closePath()};bod();g.fillStyle='#fffaf0';g.fill();
  g.save();bod();g.clip();g.fillStyle='#24908a';g.fillRect(-1,n[1]+.16,2,1);g.fillStyle='#176262';g.beginPath();g.ellipse(H0[0]-.32,H0[1]+.02,.26,.36,.2,0,TAU);g.fill();g.fillStyle='#4fc4b4';g.beginPath();g.ellipse(H0[0]+.17,H0[1]-.06,.05,.1,.3,0,TAU);g.fill();line([[-1,n[1]+.16],[1,n[1]+.16]],O,.045);line([[n[0]-.12,n[1]],[n[0]-.08,n[1]+.17]],'#176262',.06);line([[n[0]+.16,n[1]],[n[0]+.17,n[1]+.17]],'#24908a',.06);g.restore();bod();ink(w);
  circ(n[0]-.03,n[1]+.23,.034,'#ffd84a',.022);circ(n[0]+.16,n[1]+.23,.03,'#ffd84a',.022);
  if(h.hearts)heart(n[0]+.06,n[1]+.33,.07,RED,.022);
  if(h.slow){const q=Math.sin(t*5)*.4+(s.vx?-.4:0),X=H0[0]+.22,Y=H0[1]-.02;g.save();g.translate(X,Y);g.rotate(q);line([[0,0],[0,.16]],'#ffd84a',.02);circ(0,.22,.07,'#d6fff6',.028);line([[0,.22],[Math.sin(t*3)*.045,.22-Math.cos(t*3)*.045]],O,.018);g.restore()}
  g.save();g.translate(j.head[0],j.head[1]);g.rotate(s.dash?.12:s.hurt?-.2:Math.sin(t*3.4+1)*.02+(s.run?Math.sin(a.ph*TAU*2)*.045:0));zuzHead(a,s,t,s.flip?Math.cos(s.flip):Math.max(.1,Math.abs(a.face)));g.restore();
  // bow tie flutters behind the movement
  const bt=Math.sin(t*(s.run?20:5))*.02+(s.air?(s.vy<0?-.05:.04):0);shape([[n[0]+.02,n[1]+.07],[n[0]-.18,n[1]-.05+bt],[n[0]-.15,n[1]+.06+bt],[n[0]-.18,n[1]+.17+bt]],RED,.045);shape([[n[0]+.05,n[1]+.07],[n[0]+.25,n[1]-.05-bt],[n[0]+.21,n[1]+.06-bt],[n[0]+.25,n[1]+.17-bt]],RED,.045);circ(n[0]+.035,n[1]+.07,.052,'#b32a1b',.035);
  curve([n[0]+.05,n[1]+.12],j.hand,-.25,O,.088);
  if(a.tossT>=0){mitt(j.hand[0],j.hand[1],true);const k=Math.max(0,(a.tossT-.25)/.9);if(k<1&&k>0){g.save();g.translate(j.hand[0]+.02,j.hand[1]-.2-Math.sin(k*Math.PI)*1.0);g.scale(1,Math.max(.12,Math.abs(Math.cos(k*22))));circ(0,0,.12,'#ffd467',.035);circ(0,0,.07,'#f0b234',0);g.restore()}}
  else{g.save();g.translate(j.hand[0],j.hand[1]);g.rotate(j.aim[0]);zuzGun(a,s,t);g.restore();mitt(j.hand[0]-Math.cos(j.aim[0])*(.02+a.rec*.1),j.hand[1]+.05-Math.sin(j.aim[0])*a.rec*.1)}
  if(s.hurt)for(let i=0;i<3;i++){const q=t*6+i*2.1;cog(j.head[0]+Math.cos(q)*.5,j.head[1]-.5+Math.sin(q)*.13,.09,q,'#ffd84a',5,.025)}
  g.restore()}
// a dropped coin: falls, spins on its edge and settles
function zuzDrop(k,t){const y=k<.25?-1.2-Math.sin(k*4*Math.PI)*.9+k*4*.75:-.46,w=k<.25?1:Math.max(.05,1-(k-.25)/.6);g.save();if(k<.8){g.translate(0,y);g.scale(Math.max(.12,Math.abs(Math.cos(t*(9+k*30)))),1);zuzHead({tossT:-1,ph:0},{has:{},hurt:1},t,1);g.restore()}else{const q=Math.sin((1-k)*120)*(1-k)*.6;g.translate(0,-.1);g.rotate(q);oval(0,.03,.47,.13,'#9c5f18',.05);oval(0,-.02,.47,.12,'#ffd467',.05);oval(0,-.02,.36,.08,'#f0b234',.02);g.restore()}}
