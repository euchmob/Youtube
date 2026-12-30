// Zuz, the coin-headed hero, in three styles. All share one skeleton, so each works in the game as is.
// Drawn facing right, feet at 0,0, y goes down, about 1.7 units tall.
// p: {t, run, w (stride), air, vy, duck, dash, aim (radians, up is negative), kick, flip (coin turn), hurt, has}
const lerp=(a,b,k)=>a+(b-a)*k;
function rig(p){
  const t=p.t,f=(p.w||0)*17,dk=p.duck?1:0,bob=p.run?Math.abs(Math.sin(f))*.07:Math.sin(t*4)*.018;
  let feet;
  if(p.dash)feet=[[-.62,-.3,.5],[-.44,-.12,.4]];
  else if(p.air)feet=p.vy>0?[[.24,-.3,-.25],[-.2,-.04,.6]]:[[.3,-.12,-.35],[-.28,-.2,.3]];
  else if(p.run)feet=[0,Math.PI].map(o=>[Math.cos(f+o)*.42,-Math.max(0,Math.sin(f+o))*.27,Math.sin(f+o)>0?.45*Math.cos(f+o+1.2):0]);
  else feet=dk?[[.32,0,0],[-.27,0,0]]:[[.19,0,0],[-.17,0,0]];
  const lean=p.dash?.26:p.run?.09:p.hurt?-.14:0,hip=[p.dash?-.12:0,-.43+dk*.2-bob],neck=[hip[0]+lean,hip[1]-.33+dk*.1],head=[neck[0]+lean*.6+.02,neck[1]-.4+dk*.04+(p.air?-p.vy*.004:0)];
  const a=p.aim||0,k=(p.kick||0)*.08,sh=[neck[0]+.05,neck[1]+.12],up=Math.max(0,-Math.sin(a))**2*.5,hand=[sh[0]+up+Math.cos(a)*(.44-k),sh[1]+Math.sin(a)*(.44-k)+.03];
  const back=p.dash?[neck[0]-.5,neck[1]+.12]:p.air?[neck[0]-.42,neck[1]-.1]:p.run?[neck[0]-.24-Math.cos(f)*.24,neck[1]+.3-Math.abs(Math.cos(f))*.08]:p.hurt?[neck[0]-.42,neck[1]-.15]:[neck[0]-.33,neck[1]+.32];
  return{feet,hip,neck,head,sh,hand,back,a,f,blink:(t%3.3)<.12};
}
// outline of a coin with a bite missing from its top edge
function coinPath(r,at=-2.05,nr=.3){nr*=r;const d=2*Math.asin(nr/(2*r)),cx=Math.cos(at)*r,cy=Math.sin(at)*r,A=a=>[Math.cos(a)*r,Math.sin(a)*r],p0=A(at-d),p1=A(at+d);
  g.beginPath();g.arc(0,0,r,at+d,at-d+TAU);g.arc(cx,cy,nr,Math.atan2(p0[1]-cy,p0[0]-cx),Math.atan2(p1[1]-cy,p1[0]-cx),true);g.closePath()}
const curve=(a,b,bend,c,w)=>{const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,dx=b[0]-a[0],dy=b[1]-a[1];g.beginPath();g.moveTo(a[0],a[1]);g.quadraticCurveTo(mx-dy*bend,my+dx*bend,b[0],b[1]);g.strokeStyle=c;g.lineWidth=w;g.stroke()};
const spinHead=(q,fl,fn)=>{g.save();g.translate(q.head[0],q.head[1]);const c=Math.cos(fl||0);g.scale(Math.max(.09,Math.abs(c)),1);fn(c>=0);g.restore()};

// 1. Old film: 1930s rubber hose
function heroFilm(p){
  const q=rig(p),h=p.has||{},O=INK,w=.055;
  const shoe=([x,y,r])=>{g.save();g.translate(x,y-.02);g.rotate(r);g.beginPath();g.moveTo(-.14,0);g.bezierCurveTo(-.19,-.26,.06,-.26,.1,-.16);g.bezierCurveTo(.34,-.2,.36,0,.3,0);g.closePath();g.fillStyle='#7a3420';g.fill();ink(w);oval(.19,-.115,.055,.022,'#e2a184',0,.2);g.restore()};
  const hand=(x,y)=>{circ(x,y,.115,'#fffaf0',w);line([[x-.045,y-.05],[x-.035,y+.03]],O,.022);line([[x+.02,y-.055],[x+.025,y+.025]],O,.022)};
  curve([q.neck[0]-.12,q.neck[1]+.1],q.back,.45,O,.085);hand(...q.back);
  for(const i of[1,0]){const F=q.feet[i];curve([q.hip[0]+(i?-.09:.09),q.hip[1]],[F[0],F[1]-.17],i?.18:-.18,O,.085);shoe(F)}
  // dungarees and bow tie
  g.beginPath();g.moveTo(q.neck[0]-.16,q.neck[1]+.02);g.bezierCurveTo(q.neck[0]-.3,q.hip[1]-.1,q.hip[0]-.3,q.hip[1]+.12,q.hip[0],q.hip[1]+.13);g.bezierCurveTo(q.hip[0]+.3,q.hip[1]+.12,q.neck[0]+.3,q.hip[1]-.1,q.neck[0]+.16,q.neck[1]+.02);g.closePath();g.fillStyle='#fffaf0';g.fill();ink(w);
  g.save();g.clip();g.fillStyle='#1f7a78';g.fillRect(-1,q.neck[1]+.17,2,1);g.fillStyle='#165b5c';g.fillRect(-1,q.neck[1]+.17,.86+q.hip[0],1);line([[-1,q.neck[1]+.17],[1,q.neck[1]+.17]],O,.045);g.restore();
  circ(q.neck[0]+.02,q.neck[1]+.25,.035,'#ffd84a',.022);circ(q.neck[0]+.17,q.neck[1]+.25,.03,'#ffd84a',.022);
  spinHead(q,p.flip,front=>{
    g.save();g.translate(-.07,.015);coinPath(.46);g.fillStyle='#a86a1c';g.fill();ink(w);g.restore();
    coinPath(.46);g.fillStyle=front?'#f3b936':'#4b2a35';g.fill();ink(w);
    g.save();coinPath(.46);g.clip();g.beginPath();g.arc(.08,-.06,.44,0,TAU);g.fillStyle=front?'#ffd467':'#63323d';g.fill();g.restore();
    g.beginPath();g.arc(0,0,.385,-1.55,TAU-2.55);g.strokeStyle=front?'#a86a1c':'#2a1620';g.lineWidth=.026;g.setLineDash([.012,.062]);g.stroke();g.setLineDash([]);
    if(!front){for(const x of[-.12,.16]){shape([[x-.1,-.12],[x+.1,-.03],[x-.08,.04]].map(v=>x>0?[2*x-v[0],v[1]]:v),RED,.03)}line([[-.2,.2],[-.1,.14],[0,.22],[.1,.14],[.2,.21]],RED,.045);return}
    if(p.hurt){for(const x of[-.06,.2]){line([[x-.07,-.17],[x+.07,-.03]],O,.05);line([[x+.07,-.17],[x-.07,-.03]],O,.05)}oval(.08,.18,.09,.11,'#4a1218',.045)}
    else if(q.blink){for(const x of[-.06,.2]){g.beginPath();g.arc(x,-.1,.085,0,Math.PI);ink(.045)}}
    else for(const x of[-.06,.2]){oval(x,-.1,.105,.165,'#fff',.04);g.beginPath();g.moveTo(x+.035,-.07);g.arc(x+.035,-.07,.062,-.45,TAU-1.25);g.closePath();g.fillStyle=O;g.fill()}
    if(!p.hurt){line([[-.17,-.32],[-.02,-.33+(p.kick?.05:0)]],O,.045);line([[.14,-.33+(p.kick?.05:0)],[.28,-.3]],O,.045);
      g.beginPath();g.moveTo(-.09,.13);g.quadraticCurveTo(.1,.2,.28,.1);g.quadraticCurveTo(.2,.35,.05,.32);g.quadraticCurveTo(-.05,.29,-.09,.13);g.closePath();g.fillStyle='#4a1218';g.fill();ink(.04);oval(.09,.265,.07,.035,'#f0705c',0)}
    oval(-.2,.09,.06,.04,'#ee8f4a',0);oval(.12,.025,.05,.038,O,0);oval(.105,.012,.015,.01,'#fff',0);
  });
  const n=q.neck;shape([[n[0]+.02,n[1]+.07],[n[0]-.17,n[1]-.05],[n[0]-.17,n[1]+.17]],RED,.045);shape([[n[0]+.05,n[1]+.07],[n[0]+.24,n[1]-.05],[n[0]+.24,n[1]+.17]],RED,.045);circ(n[0]+.035,n[1]+.07,.05,'#b32a1b',.035);
  curve(q.sh,q.hand,-.25,O,.085);
  g.save();g.translate(...q.hand);g.rotate(q.a);const N=h.triple?3:1,b=h.giant?1.45:1;for(let i=0;i<N;i++){const o=(i-(N-1)/2)*.12-.04;shape([[0,o-.055*b],[.3,o-.045*b],[.4,o-.085*b],[.4,o+.085*b],[.3,o+.045*b],[0,o+.055*b]],BRASS,.04)}
  oval(.02,-.05,.13,.1,h.boom?RED:'#f0c25e',.04);g.save();g.translate(-.1,-.1);g.rotate(p.t*(p.kick?12:2));for(const s of[-1,1])oval(0,s*.06,.03,.05,BONE,.025);g.restore();
  if(p.kick>.5)cog(.56,-.04,.15*b,p.t*20,'#ffe9a0',7,.03);g.restore();hand(q.hand[0]-Math.cos(q.a)*.02,q.hand[1]+.05);
}

// 2. Night tale: a shadow in a torn cloak, one glowing eye through the hole of an ancient coin
function heroNight(p){
  const q=rig(p),h=p.has||{},D='#0b1523',RIM='#7fb4c4',GL=h.boom?'#ff9a5a':'#7ff5e3',t=p.t,wind=p.dash?1:p.run?.62:p.air?.5:.22,lift=p.air?(p.vy>0?.16:-.3):0;
  const glow=(x,y,r,c,a)=>{const G=g.createRadialGradient(x,y,0,x,y,r);G.addColorStop(0,c);G.addColorStop(1,c+'00');g.globalAlpha=a;g.fillStyle=G;g.fillRect(x-r,y-r,r*2,r*2);g.globalAlpha=1};
  glow(q.head[0],q.head[1],1.05,'#5fc9d8',.34);
  // scarf tails
  for(const[s,l,c]of[[0,.95,'#8d1d2c'],[1.1,1.2,'#d0303a']]){const n=q.neck,L=l*(.55+wind*.6);g.beginPath();g.moveTo(n[0]-.05,n[1]-.02);const P=[];for(let i=1;i<=8;i++){const k=i/8;P.push([n[0]-.05-L*k*(.35+wind*.75),n[1]+L*k*(.62-wind*.6)+lift*k+Math.sin(t*7-k*4+s)*.1*k,.085*(1-k*.45)])}
    for(const v of P)g.lineTo(v[0],v[1]-v[2]);const e=P[7];g.lineTo(e[0]+.07,e[1]);for(const v of P.slice().reverse())g.lineTo(v[0],v[1]+v[2]);g.closePath();g.fillStyle=c;g.fill()}
  // needle legs
  for(const i of[1,0]){const F=q.feet[i];for(const[c,w]of[[RIM,.075],[D,.05]]){g.beginPath();g.moveTo(q.hip[0]+(i?-.06:.06),q.hip[1]);g.lineTo((q.hip[0]+F[0])/2+.06,(q.hip[1]+F[1])/2-.02);g.lineTo(F[0],F[1]-.03);g.lineTo(F[0]+.12,F[1]-.01);g.strokeStyle=c;g.lineWidth=w;g.stroke()}}
  // torn cloak
  const n=q.neck,y0=q.hip[1]+.22,sw=wind*.34;g.beginPath();g.moveTo(n[0]+.1,n[1]-.05);g.quadraticCurveTo(n[0]+.28,n[1]+.18,q.hip[0]+.27-sw*.4,y0-.02);const T=7;for(let i=1;i<=T;i++){const k=i/T,x=lerp(q.hip[0]+.27-sw*.4,q.hip[0]-.36-sw,k),y=y0+(i%2?-.12:.03)-k*wind*.14-lift*.4*k+Math.sin(t*8+i)*.018;g.lineTo(x,y)}g.quadraticCurveTo(n[0]-.36-sw*.5,n[1]+.2,n[0]-.1,n[1]-.05);g.closePath();
  const G=g.createLinearGradient(-.35,0,.3,0);G.addColorStop(0,'#0a1220');G.addColorStop(1,'#22405a');g.fillStyle=G;g.fill();g.strokeStyle=RIM;g.lineWidth=.026;g.stroke();
  line([[n[0]+.02,n[1]+.12],[q.hip[0]+.04-sw*.3,y0-.16]],'#35587266',.03);
  spinHead(q,p.flip,front=>{
    coinPath(.4,-2.05,.42);const C=g.createLinearGradient(-.3,.3,.3,-.35);if(front){C.addColorStop(0,'#5f7f92');C.addColorStop(.55,'#b9d3d6');C.addColorStop(1,'#f4fbf2')}else{C.addColorStop(0,'#0a1220');C.addColorStop(1,'#3a1622')}g.fillStyle=C;g.fill();g.strokeStyle=front?'#e9fbf6':'#d0303a';g.lineWidth=.022;g.stroke();
    g.beginPath();g.arc(0,0,.325,-1.4,TAU-2.75);g.strokeStyle=front?'#4c6b7f88':'#d0303a88';g.lineWidth=.02;g.stroke();
    // engraved marks, crack
    const m=front?'#4c6b7f':'#d0303a';for(let i=0;i<4;i++){const a=i*TAU/4+.78;if(i===2)continue;line([[Math.cos(a)*.23,Math.sin(a)*.23],[Math.cos(a)*.29,Math.sin(a)*.29]],m,.028)}
    line([[.38,.12],[.27,.13],[.21,.2],[.13,.19]],D,.02);
    // square hole: his eye
    const e=p.hurt?.045:q.blink?.02:.125,x=.05;g.beginPath();g.rect(x-.14,-.14,.28,.28);g.fillStyle='#050b14';g.fill();g.beginPath();g.ellipse(x+.02,0,.085,Math.min(.105,e),p.kick?-.25:0,0,TAU);g.fillStyle=front?GL:RED;g.fill();if(e>.1)oval(x+.045,-.03,.026,.034,'#fff',0);
  });
  glow(q.head[0]+.06,q.head[1],.32,GL,.45*Math.abs(Math.cos(p.flip||0)));
  // scarf wrap
  g.beginPath();g.ellipse(n[0],n[1]-.01,.2,.085,.1,0,TAU);g.fillStyle='#d0303a';g.fill();g.beginPath();g.ellipse(n[0]+.02,n[1]-.035,.17,.04,.1,0,TAU);g.fillStyle='#ef5a55';g.fill();
  // lantern wand
  for(const[c,w]of[[RIM,.08],[D,.055]]){curve(q.sh,q.hand,-.2,c,w)}
  g.save();g.translate(...q.hand);g.rotate(q.a);line([[-.1,0],[.3,0]],RIM,.06);line([[-.1,0],[.3,0]],D,.036);const N=h.triple?3:1,b=h.giant?1.4:1;for(let i=0;i<N;i++){const o=(i-(N-1)/2)*.17,x=.4-Math.abs(o)*.3;if(N>1)line([[.24,0],[x,o]],RIM,.03);const k=(.075+Math.sin(t*17+i)*.012+(p.kick||0)*.07)*b;glow(x,o,.36*b,GL,.6);g.beginPath();g.moveTo(x-k,o);g.quadraticCurveTo(x,o-k*1.5,x+k*2.1,o);g.quadraticCurveTo(x,o+k*1.5,x-k,o);g.fillStyle=GL;g.fill();oval(x+k*.3,o,k*.55,k*.45,'#fff',0)}g.restore();
}

// 3. Street sticker: thick white cut-out edge, hoodie, headphones, LED visor
function heroStreet(p){
  const q=rig(p),h=p.has||{},O='#170f2e',YE='#ffd60a',PK='#ff2e74',PK2='#c4125a',CY='#22e6ff';
  let base=true;const w=.05;
  const paint=(c,lw=w)=>{if(base){g.strokeStyle='#fff';g.lineWidth=lw+.15;g.stroke();g.fillStyle='#fff';g.fill()}else{g.fillStyle=c;g.fill();if(lw){g.strokeStyle=O;g.lineWidth=lw;g.stroke()}}};
  const pg=(pts,c,lw)=>{g.beginPath();pts.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));g.closePath();paint(c,lw)};
  const limb=(a,b,bend,c,W0)=>{if(base)curve(a,b,bend,'#fff',W0+.24);else{curve(a,b,bend,O,W0+.1);curve(a,b,bend,c,W0)}};
  const shoe=([x,y,r])=>{g.save();g.translate(x,y);g.rotate(r);g.beginPath();g.moveTo(-.17,-.06);g.lineTo(-.16,-.27);g.lineTo(.05,-.28);g.lineTo(.13,-.17);g.quadraticCurveTo(.37,-.16,.36,-.06);g.closePath();paint(CY);pg([[-.19,-.075],[.38,-.075],[.36,.01],[-.17,.01]],'#fff');if(!base){line([[.03,-.2],[.09,-.13]],'#fff',.035);line([[-.03,-.17],[.03,-.1]],'#fff',.035)}g.restore()};
  const fist=(x,y)=>{g.beginPath();g.roundRect(x-.1,y-.1,.2,.2,.06);paint(YE);if(!base)line([[x-.01,y-.03],[x+.09,y-.03]],O,.02)};
  const flapY=Math.sin(q.f*2)*.03;
  const all=()=>{
    limb([q.neck[0]-.16,q.neck[1]+.12],q.back,.3,PK2,.15);fist(...q.back);
    for(const i of[1,0]){const F=q.feet[i];limb([q.hip[0]+(i?-.1:.1),q.hip[1]+.02],[F[0]-.03,F[1]-.24],i?.12:-.12,i?'#231a52':'#352a7a',.15);shoe(F)}
    // hood lying on the back
    g.beginPath();g.ellipse(q.neck[0]-.23,q.neck[1]+.03+flapY,.2,.15,-.5,0,TAU);paint(PK2);
    // oversized hoodie
    const n=q.neck,H0=q.hip;g.beginPath();g.moveTo(n[0]-.2,n[1]);g.quadraticCurveTo(n[0]-.4,H0[1]-.06,H0[0]-.31,H0[1]+.13);g.lineTo(H0[0]+.3,H0[1]+.13);g.quadraticCurveTo(n[0]+.38,H0[1]-.06,n[0]+.2,n[1]);g.closePath();paint(PK);
    if(!base){g.save();g.clip();g.fillStyle=PK2;g.beginPath();g.moveTo(-1,1);g.lineTo(-1,-2);g.lineTo(n[0]-.16,-2);g.lineTo(H0[0]-.12,1);g.fill();for(let i=0;i<4;i++)for(let j=0;j<6;j++)oval(H0[0]-.1+i*.062+(j&1)*.03,H0[1]+.1-j*.06,.022-i*.005,.022-i*.005,PK2,0);g.fillStyle=O;g.fillRect(-1,H0[1]+.06,2,.03);g.restore();
      shape([[H0[0]-.02,H0[1]-.12],[H0[0]+.2,H0[1]-.12],[H0[0]+.25,H0[1]+.05],[H0[0]-.07,H0[1]+.05]],'#ff6a9d',.03);
      line([[n[0]+.03,n[1]+.03],[n[0]+.02,n[1]+.19]],'#fff',.03);line([[n[0]+.14,n[1]+.03],[n[0]+.16,n[1]+.16]],'#fff',.03)}
    spinHead(q,p.flip,front=>{
      g.save();g.translate(-.08,.03);coinPath(.45,-2.05,.34);paint('#e08a00');g.restore();coinPath(.45,-2.05,.34);paint(front?YE:'#2b1b4d');
      if(!base){g.save();coinPath(.45,-2.05,.34);g.clip();g.beginPath();g.arc(.1,-.09,.47,0,TAU);g.arc(-.02,.02,.7,0,TAU,true);g.fillStyle=front?'#ffb200':'#1a0f33';g.fill();if(front){shape([[.02,-.6],[.14,-.6],[-.22,.6],[-.34,.6]],'#ffec7a',0)}g.restore()}
      // headphones
      if(base){g.beginPath();g.arc(-.02,-.02,.52,-2.6,-.5);g.strokeStyle='#fff';g.lineWidth=.28;g.stroke()}else{for(const[c,W1]of[[O,.13],[CY,.05]]){g.beginPath();g.arc(-.02,-.01,.5,-2.75,-.75);g.strokeStyle=c;g.lineWidth=W1;g.stroke()}}
      g.beginPath();g.roundRect(-.42,-.14,.2,.32,.08);paint(O);if(!base){g.beginPath();g.roundRect(-.37,-.07,.1,.18,.04);g.fillStyle=CY;g.fill()}
      // visor
      g.beginPath();g.moveTo(-.18,-.19);g.lineTo(.5,-.2);g.lineTo(.45,.08);g.lineTo(-.14,.07);g.closePath();paint(O);
      if(!base){const c=front?CY:RED;g.strokeStyle=c;for(const x of[.04,.3]){if(p.hurt){line([[x-.05,-.12],[x+.05,0]],c,.04);line([[x+.05,-.12],[x-.05,0]],c,.04)}else if(q.blink)line([[x-.06,-.05],[x+.06,-.05]],c,.04);else if(p.kick>0||!front)line(x<.2?[[x-.06,-.11],[x+.06,-.04],[x-.05,0]]:[[x+.06,-.11],[x-.06,-.04],[x+.05,0]],c,.042);else{g.fillStyle=c;g.beginPath();g.roundRect(x-.045,-.125,.09,.14,.03);g.fill()}}
        line([[-.1,-.16],[-.03,-.16]],'#fff',.025);
        if(p.hurt)line([[.06,.26],[.12,.21],[.18,.26],[.24,.21]],O,.045);else{g.beginPath();g.moveTo(.06,.2);g.quadraticCurveTo(.2,.3,.32,.17);g.strokeStyle=O;g.lineWidth=.05;g.stroke()}
        g.save();g.translate(-.04,.27);g.rotate(-.3);g.beginPath();g.roundRect(-.09,-.035,.18,.07,.03);g.fillStyle='#fff';g.fill();g.strokeStyle=O;g.lineWidth=.02;g.stroke();g.restore()}
    });
    limb(q.sh,q.hand,-.2,PK,.15);
    g.save();g.translate(...q.hand);g.rotate(q.a);const N=h.triple?3:1,b=h.giant?1.4:1;for(let i=0;i<N;i++){const o=(i-(N-1)/2)*.13-.06;pg([[.1,o-.06*b],[.44,o-.06*b],[.44,o+.06*b],[.1,o+.06*b]],h.boom?PK:CY,.04)}
    g.beginPath();g.roundRect(-.14,-.17,.36,.19,.05);paint('#fff',.045);if(!base){g.fillStyle=h.boom?PK:'#7a4dff';g.fillRect(-.08,-.12,.2,.08);if(p.kick>.5)cog(.6,-.06,.17*b,p.t*20,YE,6,.04)}g.restore();
    fist(q.hand[0]-Math.cos(q.a)*.03,q.hand[1]+.05);
  };
  all();base=false;all();
}
const HEROES=[
 {n:'הסרט הישן',d:'גומי, כפפות ונעליים גדולות. מצחיק ושובב',f:heroFilm},
 {n:'אגדת לילה',d:'צללית בגלימה קרועה, ועין אחת זוהרת',f:heroNight},
 {n:'מדבקת רחוב',d:'קפוצ׳ון, אוזניות ומשקף. מהיר וצבעוני',f:heroStreet}];

// ---- character select ----
const POSES=[['עמידה',1.7],['ריצה',2],['ירי',1.7],['קפיצה',1.3],['התחמקות',.9],['התכופפות',1.1],['הצד השני',1.8],['פגיעה',.9]];
function poseAt(t,has){let k=t%POSES.reduce((s,p)=>s+p[1],0),i=0;while(k>POSES[i][1])k-=POSES[i++][1];const d=POSES[i][1],u=k/d,p={t,aim:0,has,y:0,x:0,name:POSES[i][0]};
  if(i===1||i===2&&0){p.run=1;p.w=k*.62}if(i===2){p.aim=[0,-.785,-1.57][Math.min(2,Math.floor(u*3))];p.kick=1-(k*4.5%1)}if(i===3){p.air=1;p.vy=(.5-u)*24;p.y=Math.sin(u*Math.PI)*.5}if(i===4){p.dash=1;p.x=(u-.5)*.7}if(i===5){p.duck=1;p.kick=1-(k*4.5%1)}if(i===6)p.flip=u<.25?u*4*Math.PI:u<.7?Math.PI:(1+(u-.7)/.3)*Math.PI;if(i===7){p.hurt=1;p.x=-Math.sin(u*3)*.12}return p}
const widths=[1,1,1];
function drawHeroes(sel,t){
  for(let i=0;i<3;i++)widths[i]+=((i===sel?1.35:1)-widths[i])*.15;const sum=widths[0]+widths[1]+widths[2];let right=W;
  for(let i=0;i<3;i++){const w=W*widths[i]/sum,x=right-w,cx=x+w/2,gy=H*.7,on=i===sel,s=Math.min(H*.24,w*.4)*(on?1.08:.95);right=x;
    g.save();g.beginPath();g.rect(x,0,w+1,H);g.clip();
    if(i===0){g.fillStyle='#d9a760';g.fillRect(x,0,w+1,H);g.save();g.translate(cx,gy-s*.9);g.rotate(t*.06);g.fillStyle='#e9c384';for(let k=0;k<12;k++){g.beginPath();g.moveTo(0,0);g.arc(0,0,H*1.3,k/12*TAU,(k+.5)/12*TAU);g.fill()}g.restore();circ(cx,gy-s*.9,s*1.25,'#f6e3b8',4);g.fillStyle='#8a3a24';g.fillRect(x,gy,w+1,H);g.fillStyle='#a94c30';g.fillRect(x,gy,w+1,H*.03);line([[x,gy],[x+w,gy]],INK,5)}
    if(i===1){const G=g.createLinearGradient(0,0,0,gy);G.addColorStop(0,'#071222');G.addColorStop(1,'#2b5f74');g.fillStyle=G;g.fillRect(x,0,w+1,H);circ(cx+s*.35,gy-s*1.25,s*1.05,'#cfe6dc',0);circ(cx+s*.1,gy-s*1.5,s*.16,'#b3d0c9',0);circ(cx+s*.8,gy-s*1.1,s*.24,'#b3d0c9',0);for(let k=0;k<30;k++)circ(x+(k*97)%Math.max(1,w),(k*53)%(H*.4),1.3,'#dff',0);
      for(const[o,c,b]of[[-1.25,'#14324a',1],[1.35,'#14324a',-1]]){const X=cx+s*o;line([[X,gy],[X+s*.08*b,gy-s*1.3],[X+s*.4*b,gy-s*2.1]],c,s*.16);line([[X+s*.06*b,gy-s*1.1],[X-s*.3*b,gy-s*1.8]],c,s*.08);line([[X+s*.22*b,gy-s*1.65],[X+s*.7*b,gy-s*1.75]],c,s*.06)}g.fillStyle='#0a1828';g.fillRect(x,gy,w+1,H);for(let k=0;k<40;k++){const X=x+k*w/39;line([[X,gy+3],[X+Math.sin(t*1.5+k)*4,gy-8-(k*7)%13]],'#0a1828',3)}}
    if(i===2){g.fillStyle='#4a2bff';g.fillRect(x,0,w+1,H);g.fillStyle='#ff7a00';g.beginPath();g.moveTo(x,H*.62);g.lineTo(x+w+1,H*.2);g.lineTo(x+w+1,H);g.lineTo(x,H);g.fill();for(let a=0;a<14;a++)for(let b=0;b<12;b++)circ(x+(a+(b&1)*.5)*w/13,b*H*.045,Math.max(.1,(12-b)*w*.0021),'#22e6ff',0);cog(cx,gy-s*.95,s*1.3,t*.25,'#ffffff',12,0);cog(cx,gy-s*.95,s*1.2,t*.25,'#170f2e',12,0);g.fillStyle='#170f2e';g.fillRect(x,gy,w+1,H);g.fillStyle='#fff';g.fillRect(x,gy,w+1,6)}
    const p=poseAt(t+i*.001);oval(cx+p.x*s,gy+s*.03,s*.42*(1-p.y*.35),s*.06,'#0006',0);
    g.save();g.translate(cx+p.x*s,gy-p.y*s);g.scale(s,s);g.lineJoin=g.lineCap='round';HEROES[i].f(p);g.restore();
    if(!on){g.fillStyle='#0007';g.fillRect(x,0,w+1,H)}
    g.textAlign='center';g.direction='rtl';g.fillStyle='#fff';const fs=Math.min(w*.15,H*.085);g.font=`700 ${fs}px Karantina,Impact`;g.lineJoin='round';g.lineWidth=fs*.14;g.strokeStyle='#12171a';g.strokeText((i+1)+'. '+HEROES[i].n,cx,gy+H*.115);g.fillText((i+1)+'. '+HEROES[i].n,cx,gy+H*.115);
    // description wraps to two lines on narrow panels
    g.font=`700 ${Math.max(13,Math.min(17,w*.045))}px Assistant,Arial`;const out=[];let l='';for(const word of HEROES[i].d.split(' ')){if(g.measureText(l+' '+word).width>w-24){out.push(l);l=word}else l=l?l+' '+word:word}out.push(l);out.forEach((s0,k)=>g.fillText(s0,cx,gy+H*.115+26+k*20));
    if(on){g.font='700 24px Karantina,Impact';g.lineWidth=5;g.strokeText(p.name,cx,H*.065);g.fillText(p.name,cx,H*.065)}
    g.restore();if(i<2)line([[x,0],[x,H]],INK,6);
    if(on){g.strokeStyle='#ffd84a';g.lineWidth=8;g.strokeRect(x+4,4,w-8,H-8)}}
}
