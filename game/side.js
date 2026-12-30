// Side-view version. World units: ground is y=0, up is positive, the screen is 16 x 9 units.
{
const $=i=>document.getElementById(i), rnd=(a,b)=>a+Math.random()*(b-a), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), sgn=v=>v<0?-1:1;
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches, PINK='#ff6fb0';
const KEY='notchosen-side-v1';
let save={mine:[],his:[],ready:false,won:false};
try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&Array.isArray(s.mine)&&s.mine.length===s.his.length&&[...s.mine,...s.his].every(k=>UP[k]))save=s}catch{}
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save))}catch{}};
// ---- sound ----
let ac,out,mute=false,beat=0,nextBeat=0;
function sound(){try{if(!ac){ac=new AudioContext();out=ac.createGain();out.gain.value=.35;out.connect(ac.destination)}if(ac.state==='suspended')ac.resume()}catch{}}
function tone(f0,f1,d,type='square',v=.2,at=0){if(!ac||mute)return;const t=ac.currentTime+at,o=ac.createOscillator(),k=ac.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d);k.gain.setValueAtTime(v,t);k.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(k).connect(out);o.start(t);o.stop(t+d)}
let nb;function noise(d,v=.2,f=1200,at=0){if(!ac||mute)return;if(!nb){nb=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const a=nb.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
  const t=ac.currentTime+at,s=ac.createBufferSource(),b=ac.createBiquadFilter(),k=ac.createGain();s.buffer=nb;b.type='bandpass';b.frequency.value=f;k.gain.setValueAtTime(v,t);k.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(b).connect(k).connect(out);s.start(t,Math.random()*.5,d);}
const sfx={shot:()=>tone(620,180,.09,'square',.09),hit:()=>noise(.06,.18,2400),pop:()=>{noise(.18,.35,700);tone(300,90,.16,'triangle',.3)},hurt:()=>{tone(220,60,.35,'sawtooth',.3);noise(.2,.3,400)},dash:()=>noise(.2,.3,1500),warn:()=>{tone(880,880,.09,'square',.12);tone(880,880,.09,'square',.12,.14)},bell:()=>{tone(1100,1080,.9,'sine',.3);tone(2750,2700,.4,'sine',.1)},slam:()=>{tone(120,30,.5,'sine',.7);noise(.3,.5,250)},up:()=>[523,659,784,1046].forEach((f,i)=>tone(f,f,.16,'triangle',.25,i*.08)),guard:()=>tone(1800,1500,.08,'triangle',.12),jump:()=>tone(260,560,.13,'triangle',.2),parry:()=>{tone(700,1400,.12,'square',.14);tone(1400,2100,.2,'triangle',.25,.06)},super:()=>{tone(200,900,.9,'sawtooth',.2);noise(.9,.4,900)}};
const BASS=[45,48,52,54,52,48,45,43, 50,53,57,59,57,53,50,49], LEAD=[69,0,72,0,0,75,74,0,72,0,69,0,0,0,67,68];
const hz=n=>440*2**((n-69)/12);
function music(){ // tick-tock swing, speeds up and slows down with the clock
  if(!ac||mute||!['arena','boss'].includes(mode))return;const now=ac.currentTime;if(nextBeat<now-.3)nextBeat=now+.05;
  while(nextBeat<now+.12){const at=nextBeat-now,b=beat%16,half=mode==='boss'?.155:.185;tone(hz(BASS[b]),hz(BASS[b]),.17,'triangle',.34,at);noise(.03,b%2?.1:.2,b%2?5200:3600,at);
    const n=LEAD[(b+(beat>>4)*3)%16];if(n&&(mode==='boss'||(beat>>5)%2))tone(hz(n),hz(n),.13,'square',.05,at);if(b%4===2)noise(.08,.12,1800,at);
    nextBeat+=half*(b%2?.8:1.2)/(boss?boss.tempo:1);beat++}
}

// ---- the yard: six stretches of 28 units, a gate at the end of each ----
const LEN=28;
const SEG=[
 {pits:[],plats:[[13,2.2,1.6]],foes:[['screw',11],['screw',16],['screw',17.5],['screw',22]]},
 {pits:[[12,14.4]],plats:[[8,2.2,1.4],[19,2.2,1.6]],foes:[['screw',9],['cog',16],['screw',19,2.2],['cog',23]]},
 {pits:[[9,11.4],[18,20.6]],plats:[[14.5,2.4,1.5],[19.3,2.2,.9]],foes:[['bird',8],['screw',13],['bird',15],['cog',22],['bird',23]]},
 {pits:[[8,13]],plats:[[10.5,1.6,1],[17,2.3,1.6],[20.5,4.2,1.4]],foes:[['bird',10],['cog',15],['screw',17,2.3],['cog',21],['bird',22],['screw',24]]},
 {pits:[[7,9.6],[14,19]],plats:[[16.5,1.8,1],[11.8,2.6,1.2]],foes:[['cog',11],['bird',12],['screw',11.8,2.6],['bird',17],['cog',21],['cog',23.5],['screw',24]]},
 {pits:[[8,14],[19,21.6]],plats:[[9.7,1.6,.8],[12.3,2.8,.8],[17,2.3,1.4]],foes:[['bird',9],['bird',13],['cog',16],['screw',17,2.3],['cog',18],['bird',20],['cog',24],['screw',25]]}
];
// ---- state ----
let mode='title',P,E=[],S=[],Q=[],Z=[],boss=null,T=0,shake=0,lvl=0,slowT=0,fightT=0,ids=0,after=null,msgT=0,pickAt=0,sceneT=0,camX=8,ready=0,stop=0;
const map={x:150,y:492,dir:1,moving:false}, K={};
const show=id=>{for(const s of['title','pick','pause','end'])$(s).classList.toggle('on',s===id);$('hud').style.display=['arena','boss','pick','pause'].includes(mode)?'block':'none';$('tip').style.display='none';for(const i of['mine','his'])$(i).style.display=mode==='pause'?'block':'none'};
const say=(s,d=1.6)=>{$('msg').textContent=s;$('msg').style.opacity=1;msgT=d};
const obj=a=>Object.fromEntries(a.map(k=>[k,1]));
function hero(x){P={x,y:0,vx:0,vy:0,dir:1,ground:true,duck:false,hp:5,max:5,inv:0,fire:0,kick:0,walk:0,dash:0,dd:1,cd:0,air:0,coy:0,buf:0,drop:0,parry:0,spin:0,sup:0,meter:0,shield:0,shT:0,vamp:0,birdT:0,parries:0,supers:0,ax:1,ay:0,has:{}};kit();P.hp=P.max;P.shield=P.has.shield?1:0}
function kit(){P.has=obj(save.mine);const m=P.has.hearts?7:5;if(m>P.max){P.max=m;P.hp=Math.min(m,P.hp+2)}if(P.has.shield&&!P.shT)P.shield=1;
  $('mine').innerHTML=save.mine.length?'<b>שלך</b><br>'+save.mine.map(k=>UP[k].n).join('<br>'):'';$('his').innerHTML=save.his.length?'<b>אצל השען</b><br>'+save.his.map(k=>UP[k].n).join('<br>'):''}
const wipe=()=>{E=[];S=[];Q=[];Z=[];boss=null;slowT=shake=ready=stop=0};
function toMap(){mode='map';wipe();show();for(const k in K)K[k]=0}
function fill(l){SEG[l].foes.forEach(([type,x,y])=>add(type,l*LEN+x,y||0,true))}
function toArena(fresh){if(fresh){save.mine=[];save.his=[];save.ready=false;store()}lvl=save.mine.length;wipe();hero(lvl*LEN+2);camX=P.x+4;fill(lvl);mode='arena';sceneT=0;show();say('שלב '+(lvl+1)+' מתוך 6')}
function toBoss(){wipe();hero(3);camX=8;const h=obj(save.his),max=Math.round(360*(h.hearts?1.25:1));
  boss={boss:true,id:++ids,x:13.2,y:0,dir:-1,r:1.6,hp:max,max,has:h,hit:0,phase:1,st:'idle',t:1,pose:'',n:0,last:'',guard:0,gT:7,zT:4,bT:6,tempo:1,tT:0,hands:null,pend:null,dead:0,k:0};
  E=[boss];mode='boss';sceneT=fightT=0;ready=2;show();say('מוכנים?',1.2);sfx.bell()}
function levelUp(){mode='pick';S=[];sfx.up();pickAt=performance.now()+450;
  $('cards').innerHTML=PAIRS[lvl].map((k,i)=>{const o=PAIRS[lvl][1-i];return`<button class="card" id="card${i+1}"><div><kbd>${i+1}</kbd><h3>${UP[k].n}</h3><p>${UP[k].me}</p></div><div class="bad">השען יקבל: ${UP[o].n}<br>${UP[o].boss}</div></button>`}).join('');show('pick')}
function pick(i){if(mode!=='pick'||performance.now()<pickAt)return;save.mine.push(PAIRS[lvl][i]);save.his.push(PAIRS[lvl][1-i]);lvl++;kit();P.hp=Math.min(P.max,P.hp+2);
  if(lvl>=PAIRS.length){save.ready=true;store();toMap();map.x=440;map.y=425}else{store();mode='arena';P.inv=1;E=E.filter(e=>e.x>P.x-6);fill(lvl);show();say('שלב '+(lvl+1)+' מתוך 6')}}
$('cards').addEventListener('click',e=>{const b=e.target.closest('.card');if(b)pick(+b.id.slice(4)-1)});
function finish(win){const wasBoss=mode==='boss';mode='end';show('end');const pct=boss?clamp(boss.hp/boss.max,0,1):0;$('track').style.display=wasBoss&&!win?'block':'none';$('track').firstElementChild.style.width=(1-pct)*100+'%';pickAt=performance.now()+700;$('endlist').innerHTML='';
  if(win){save.won=true;store();const sc=(fightT<90?3:fightT<130?2:1)+Math.min(3,P.hp)+Math.min(3,P.parries)+(P.supers?1:0),gr=sc>=10?'A+':sc>=8?'A':sc>=6?'B':sc>=4?'C':'D';
    $('eh').textContent='נוקאאוט! ציון '+gr;$('ep').textContent=`${Math.round(fightT)} שניות, ${P.hp} לבבות, ${P.parries} פארי, ${P.supers} מכות־על`;$('endlist').innerHTML='<p>ניצחת אותו למרות שהיו לו:</p><p>'+save.his.map(k=>UP[k].n).join(' · ')+'</p>';$('ek').innerHTML='<kbd>רווח</kbd> חזרה למפה';after=toMap}
  else{$('eh').textContent='נגמר הזמן';$('ep').textContent=wasBoss?`הורדת לשען ${Math.round((1-pct)*100)}% מהחיים`:'השדרוגים שלך נשמרו. ממשיכים מאותו שלב';$('ek').innerHTML='<kbd>רווח</kbd> עוד סיבוב &nbsp; <kbd>Q</kbd> חזרה למפה';after=wasBoss?toBoss:()=>toArena(false)}}
let back='arena';
const pause=()=>{if(mode==='arena'||mode==='boss'){back=mode;mode='pause';show('pause')}};
const resume=()=>{mode=back;show()};
function start(){sound();if(mode==='title')toMap()}
addEventListener('keydown',e=>{const c=e.code;if(e.metaKey||e.ctrlKey)return;if(/^Arrow|Space|Tab/.test(c))e.preventDefault();sound();if(e.repeat)return;K[c]=1;
  if(c==='KeyM'){mute=!mute;say(mute?'שקט':'מוזיקה',.7)}
  const go=c==='Space'||c==='Enter';
  if(mode==='title'){if(go)start()}
  else if(mode==='map'){if(go)enter()}
  else if(mode==='pick'){if(c==='Digit1'||c==='Numpad1')pick(0);if(c==='Digit2'||c==='Numpad2')pick(1)}
  else if(mode==='pause'){if(go||c==='Escape'||c==='KeyP')resume();if(c==='KeyQ')toMap()}
  else if(mode==='end'){if(performance.now()>pickAt){if(go)after();else if(c==='KeyQ')toMap()}}
  else{if(c==='Escape'||c==='KeyP')pause();if(c==='Space'||c==='KeyZ')jump();if(/Shift/.test(c))dash();if(c==='KeyV')superHit()}});
addEventListener('keyup',e=>{K[e.code]=0});
addEventListener('blur',()=>{for(const k in K)K[k]=0;pause()});
cv.addEventListener('click',start);$('title').addEventListener('click',start);

// ---- map ----
const near=()=>NODES.map(n=>({n,d:Math.hypot(map.x-n.x,map.y-(n.id==='tower'?365:n.id==='lake'?262:455))})).sort((a,b)=>a.d-b.d)[0];
function enter(){const q=near();if(q.d>62)return;if(q.n.id==='yard')toArena(save.mine.length>=6||!save.mine.length);else if(q.n.id==='tower'&&save.ready)toBoss();else sfx.guard()}
function mapStep(dt){const x=(K.ArrowRight?1:0)-(K.ArrowLeft?1:0),y=(K.ArrowDown?1:0)-(K.ArrowUp?1:0);map.moving=!!(x||y);if(x)map.dir=x;const l=Math.hypot(x,y)||1;map.x=clamp(map.x+x/l*190*dt,60,930);map.y=clamp(map.y+y/l*150*dt,clamp(365-(map.x-690)*.7,262,365),540);
  const q=near(),t=$('tip');let s='';if(q.d<=62){const i=q.n.id;s=i==='yard'?(save.mine.length>=6?'<kbd>רווח</kbd> להתחיל מחדש עם בחירות אחרות':save.mine.length?`<kbd>רווח</kbd> להמשיך משלב ${save.mine.length+1}`:'<kbd>רווח</kbd> להיכנס לחצר ולאסוף שדרוגים'):i==='tower'?(save.ready?'<kbd>רווח</kbd> להילחם בשען':'המגדל נעול. קודם מסיימים את חצר הגלגלים'):'עוד לא פתוח בגרסה הזאת'}
  else s=save.ready&&!save.won?'המגדל נפתח! לכו אל השען':'הולכים עם החצים';tip(s,'6%')}
function tip(s,b){const t=$('tip');if(!s){t.style.display='none';return}if(t.dataset.s!==s){t.innerHTML=s;t.dataset.s=s}t.style.bottom=b;t.style.display='block'}

// ---- player ----
function puff(x,y,c,n=8,s=4){if(Q.length>140)Q.splice(0,Q.length-140);for(let i=0;i<n;i++)Q.push({x,y,vx:rnd(-s,s),vy:rnd(-s*.3,s),r:rnd(.07,.22),c,t:rnd(.25,.55)})}
const plats=()=>mode==='boss'?[[5,2.4,1.15],[11,2.4,1.15]]:SEG.flatMap((s,i)=>Math.abs(i-lvl)<2?s.plats.map(p=>[p[0]+i*LEN,p[1],p[2]]):[]);
const overPit=x=>mode!=='boss'&&SEG.some((s,i)=>s.pits.some(p=>x>p[0]+i*LEN&&x<p[1]+i*LEN));
const tall=()=>P.duck?.8:1.5, body=()=>P.y+tall()/2;
function jump(){if(ready>1||P.sup>0)return;if(P.ground&&P.duck&&P.y>.1){P.drop=.2;P.ground=false;P.y-=.05;return}if(P.ground||P.coy>0)leapUp(15.5);else{P.buf=.12;if(P.parry<=0){P.parry=.26;P.spin=.35}}}
function leapUp(v){P.vy=v;P.ground=false;P.coy=0;P.buf=0;P.cut=1;sfx.jump();puff(P.x,P.y+.1,BONE,4,2)}
function dash(){if(P.cd>0||P.dash>0||P.sup>0||P.air>=(P.has.blink?2:1))return;const x=(K.ArrowRight?1:0)-(K.ArrowLeft?1:0);P.dd=x||P.dir;P.dir=P.dd;P.dash=.2;P.inv=Math.max(P.inv,.3);P.vy=0;P.cd=P.has.blink?.28:.5;if(!P.ground)P.air++;if(P.has.slow)slowT=1.1;sfx.dash();puff(P.x,P.y+.7,BONE,6,3)}
function superHit(){if(P.meter<5||P.sup>0||mode==='pick'||ready>0)return;P.meter=0;P.sup=1.2;P.inv=1.7;P.supers++;P.ax=P.dir;P.ay=0;sfx.super();shake=.4}
const charge=d=>{const b=Math.floor(P.meter);P.meter=Math.min(5,P.meter+d);if(P.meter>=5&&b<5){say('מכת־על מוכנה: V',1);sfx.up()}};
function shoot(bird){let ax=P.ax,ay=P.ay,x=P.x+ax*.75,y=P.y+(P.duck?.45:.85)+ay*.75;
  if(bird){x=P.x-P.dir*.8;y=P.y+1.9;const t=E.filter(e=>!e.dead&&Math.abs(e.x-x)<10).sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x))[0];if(!t)return;const a=Math.atan2(mid(t)-y,t.x-x);ax=Math.cos(a);ay=Math.sin(a)}
  const a=Math.atan2(ay,ax);for(const o of !bird&&P.has.triple?[-.13,0,.13]:[0])S.push({me:1,x,y,vx:Math.cos(a+o)*19,vy:Math.sin(a+o)*19,r:P.has.giant?.3:.17,dmg:(P.has.giant?1.55:1)*(P.has.triple?.55:1)*(bird?.8:1),t:.85})}
const mid=e=>e.boss?e.y+2.35:e.y+.6;
function strike(e,d){if(e.dead)return;if(e.guard>0){sfx.guard();return}e.hp-=d;e.hit=.06;sfx.hit();if(!P.sup||P.sup<=0)charge(d/(e.boss?30:9));if(P.has.vamp&&(P.vamp+=d)>=(e.boss?80:16)){P.vamp=0;if(P.hp<P.max){P.hp++;sfx.up()}}
  if(e.hp<=0){if(e.boss){e.dead=2.4;S=[];E=[e];Z=[];e.hands=e.pend=null;stop=.25;say('נוקאאוט!',2.4);sfx.slam();sfx.bell()}else{e.dead=1;puff(e.x,mid(e),e.type==='bird'?TEAL:BRASS,10);sfx.pop()}}}
function hurt(){if(P.inv>0||(boss&&boss.dead)||mode==='end')return false;if(P.shield){P.shield=0;P.shT=9;P.inv=.8;sfx.guard();shake=.3;say('המגן ספג!',.7);return true}
  P.hp--;P.inv=1.4;shake=.6;stop=.08;sfx.hurt();puff(P.x,body(),RED,10,5);if(boss&&boss.has.vamp){boss.hp=Math.min(boss.max,boss.hp+boss.max*.035);puff(boss.x,2.5,RED,8)}if(P.hp<=0)finish(false);return true}
// is a circle touching the player? pink things can be parried instead
function touch(o,x,y,r){const h=tall(),dx=Math.max(0,Math.abs(x-P.x)-.24),dy=Math.max(0,y-(P.y+h-.12),P.y+.1-y);const pr=o&&o.pink&&P.parry>0?.45:0;if(dx*dx+dy*dy>(r+pr)**2)return false;
  if(pr){P.vy=13.5;P.parry=0;P.spin=.4;P.air=0;P.parries++;P.inv=Math.max(P.inv,.35);stop=.09;charge(1);sfx.parry();puff(x,y,PINK,12,5);o.t=-9;return true}
  if(hurt()){if(o&&o.vx!==undefined&&!o.type)o.t=-9;return true}return false}

// ---- enemies ----
function add(type,x,y=0,asleep){E.push({type,x,y:type==='bird'?3.1:y,y0:3.1,vy:0,r:.6,hp:{screw:3,cog:4,bird:2}[type]+lvl*.5,id:++ids,hit:0,wind:0,dash:0,dir:-1,t:rnd(.6,1.6),asleep})}
const foe=(x,y,vx,vy,o={})=>S.push({x,y,vx,vy,r:.4,t:6,...o});
function enemy(e,dt){if(e.asleep){if(e.x-P.x>9.5)return;e.asleep=0}
  const dx=P.x-e.x;e.t-=dt;if(e.type==='bird'){e.x+=(clamp(dx-sgn(dx)*3.2,-1,1)*1.7)*dt;e.y=e.y0+Math.sin(T*3+e.id)*.4;if(e.wind>0){e.wind-=dt;if(e.wind<=0){const a=Math.atan2(body()-e.y-.4,dx);e.eggs=(e.eggs||0)+1;foe(e.x,e.y+.4,Math.cos(a)*5.5,Math.sin(a)*5.5,{r:.22,egg:1,pink:e.eggs%2})}}else if(e.t<0&&Math.abs(dx)<9){e.wind=.5;e.t=rnd(2.2,3.2)}}
  else{let v=0;const floor=plats().reduce((m,p)=>Math.abs(e.x-p[0])<p[2]&&e.y>=p[1]-.05?Math.max(m,p[1]):m,overPit(e.x)?-9:0);
    if(e.type==='screw'){if(e.y<=floor+.01&&e.t<0){e.vy=6.5;e.t=.75;e.dir=sgn(dx);e.hop=1}v=e.y>floor+.02?2.9*e.dir:0}
    else if(e.dash>0){e.dash-=dt;v=8.5*e.dir}else if(e.wind>0){e.wind-=dt;if(e.wind<=0){e.dash=1.1;e.dir=sgn(dx)}}else{v=1.3*sgn(dx);if(e.t<0&&Math.abs(dx)<8){e.wind=.55;e.t=rnd(2.2,3)}}
    const nx=e.x+v*dt;if(!(e.y<1.6&&!overPit(e.x)&&overPit(nx+sgn(v)*1.6)))e.x=nx;e.vy-=22*dt;e.y+=e.vy*dt;if(e.y<floor){e.y=floor;e.vy=0}if(e.y<-3)e.dead=1}
  if(e.x<P.x-14)e.dead=1;if(!e.dead)touch(null,e.x,mid(e),.42)}

// ---- the Watchmaker ----
function leap(b,x,y,d,hi){b.lx=b.x;b.ly=b.y;b.tx=x;b.ty=y;b.ld=b.lt=d;b.hi=hi}
function bossStep(b,dt){
  const h=b.has,quick=h.rapid?.72:1,sp=h.speed?1.25:1;
  const p=b.hp/b.max>.66?1:b.hp/b.max>.33?2:3;if(p>b.phase){b.phase=p;say(p===2?'טיק... טוק...':'שתים עשרה בדיוק!',1.8);sfx.bell();shake=.4}
  if(b.guard>0)b.guard-=dt;else if(h.shield&&(b.gT-=dt)<0){b.guard=2.4;b.gT=9;sfx.guard()}
  if(h.slow&&(b.zT-=dt)<0){b.zT=8;Z.push({kind:'slow',x:clamp(P.x+rnd(-2,2),2,14),r:1.7,t:9,w:.8})}
  if(h.bird&&(b.bT-=dt)<0){b.bT=12;for(let i=E.length;i<3;i++){add('bird',b.x+rnd(-1,1));E[E.length-1].y0=rnd(3.6,4.8)}}
  touch(null,b.x,mid(b),1.45);if(mode==='end')return;
  if(b.lt>0){b.lt-=dt;const k=1-Math.max(0,b.lt)/b.ld;b.x=b.lx+(b.tx-b.lx)*k;b.y=b.ly+(b.ty-b.ly)*k+Math.sin(k*Math.PI)*b.hi;if(b.lt>0)return;b.y=b.ty}
  if(b.st!=='hands')b.dir=sgn(P.x-b.x);b.t-=dt;const home=b.x>8?13.2:2.8;
  const rest=()=>{b.st='idle';b.pose='';b.t=(b.phase>2?.8:1.3)*quick;if(b.y>0)leap(b,P.x>8?2.8:13.2,0,.7,1)};
  if(b.st==='idle'){b.pose='';b.x+=clamp(home-b.x,-1,1)*3*sp*dt;
    if(b.t<0){const l=['cogs','bells','slam',...(b.phase>1?['hands']:[]),...(b.phase>2?['pend','pend']:[])].filter(k=>k!==b.last);let n=l[Math.floor(Math.random()*l.length)];if(b.phase===2&&!b.s2){n='hands';b.s2=1}if(b.phase===3&&!b.s3){n='pend';b.s3=1}b.st=b.last=n;b.k=0;
      if(h.blink&&(n==='cogs'||n==='bells')&&Math.abs(P.x-(16-b.x))>4){puff(b.x,2,BONE,14,6);b.x=16-b.x;b.dir*=-1;puff(b.x,2,BONE,14,6);sfx.dash()}
      if(n==='cogs'){b.pose='throw';b.n=3+b.phase;b.t=.75;sfx.warn()}
      if(n==='bells'){b.pose='throw';b.n=4+b.phase*2;b.t=.4;sfx.bell()}
      if(n==='slam'){b.n=1+b.phase;b.t=.45;b.pose='jump';sfx.warn()}
      if(n==='pend'){b.pose='throw';b.t=8;b.pend={t:-1.1,s:b.x>8?-1:1};sfx.warn();say('המטוטלת!',1)}
      if(n==='hands'){leap(b,8,1.9,.8,1.5);b.pose='arms';b.hands={a:Math.PI/2,n:h.triple?3:2,dir:Math.random()<.5?1:-1,live:0,w:1.2};sfx.warn();say('מחוגים!',1)}}}
  else if(b.st==='cogs'){if(b.t<0){if(b.n--<=0)return rest();b.t=.72*quick;b.k++;const hi=Math.random()<.4,v=h.homing?6.3:7.8,r=h.giant?.6:.42,o={r,home:h.homing?1.2:0,boom:h.boom,pink:b.k%3===0,t:4.5},x=b.x+b.dir*1.9;foe(x,hi?1.75+(r-.42):Math.max(r,.5),b.dir*v,0,o);if(h.triple)for(const q of[2.4,4.6])foe(x,2,b.dir*v*.9,q,{...o,pink:0,home:0});sfx.dash()}}
  else if(b.st==='bells'){if(b.t<0){if(b.n--<=0)return rest();b.t=.45*quick;b.k++;Z.push({kind:'drop',x:clamp(P.x+(Math.random()<.5?sgn(P.vx||P.dir)*(P.vx?2.4:0):rnd(-1.5,1.5)),.8,15.2),r:h.giant?1:.7,t:.95,w:.95,pink:b.k%4===0})}}
  else if(b.st==='slam'){if(!b.k&&b.t<0){b.k=1;b.n--;leap(b,b.n>0?clamp(P.x,3,13):(b.x>8?2.8:13.2),0,.9/sp,4.6);sfx.jump()}else if(b.k&&b.lt<=0){b.k=0;b.t=.65*quick;sfx.slam();shake=.5;for(const s of[-1,1])Z.push({kind:'wave',x:b.x+s*1.2,v:s*7.5,t:3});if(b.n<=0)return rest()}}
  else if(b.st==='pend'){const q=b.pend;if(!q)return rest();q.t+=dt*sp;if(q.t>0){const a=q.s*Math.cos(q.t*1.75)*1.02;q.x=8+Math.sin(a)*8.5;q.y=9.6-Math.cos(a)*8.5;touch(null,q.x,q.y,.72);if(mode==='end')return}if(q.t>1.795*3){b.pend=null;rest()}}
  else if(b.st==='hands'){const q=b.hands;if(!q)return rest();q.w-=dt;if(q.w<0&&!q.live){q.live=1;b.t=b.phase>2?6.5:5;q.flip=b.phase>2?3:99;sfx.slam()}
    if(q.live){q.flip-=dt;let v=.8*sp;if(q.flip<.6&&q.flip>0)v=.08;if(q.flip<0){q.dir*=-1;q.flip=99;sfx.warn()}q.a+=q.dir*v*dt;const dx=P.x-b.x,dy=body()-mid(b);for(let i=0;i<q.n;i++){const a=q.a+i*TAU/q.n,al=dx*Math.cos(a)+dy*Math.sin(a),off=Math.abs(dy*Math.cos(a)-dx*Math.sin(a));if(al>1&&al<9.4&&off<.42)hurt()}if(mode==='end')return;if(b.t<0){b.hands=null;rest()}}}
}
function step(dt){
  if(stop>0){stop-=dt;return}
  sceneT+=dt;for(const k of['inv','fire','cd','coy','buf','drop','parry','spin'])P[k]-=dt;P.kick=Math.max(0,P.kick-dt*8);slowT-=dt;
  if(ready>0){const r=ready;ready-=dt;if(r>.8&&ready<=.8){say('קדימה!',.8);sfx.up()}}
  if(P.has.shield&&!P.shield&&(P.shT-=dt)<=0){P.shield=1;P.shT=0;sfx.guard()}
  let tm=1;if(boss&&!boss.dead){boss.tT+=dt;if(boss.phase>1){const c=boss.tT%11;tm=c<3?.62:c>7.5?1.25:1;if(tm!==boss.tempo&&tm!==1)say(tm<1?'הזמן מאט...':'הזמן מאיץ!',1)}boss.tempo=tm}
  const wd=dt*tm*(slowT>0?.42:1);
  // move
  P.stun=(P.stun||0)-dt;const kx=P.stun>0?0:(K.ArrowRight?1:0)-(K.ArrowLeft?1:0),ky=(K.ArrowUp?1:0)-(K.ArrowDown?1:0),hold=K.KeyC;
  let sp=P.has.speed?8.2:6.5;if(P.y<.3&&Z.some(z=>z.kind==='slow'&&z.w<=0&&Math.abs(z.x-P.x)<z.r))sp*=.5;
  P.duck=P.ground&&ky<0&&!hold&&P.dash<=0;if(kx&&P.dash<=0&&P.sup<=0)P.dir=kx;
  if(ky&&(!P.duck||hold)&&!(ky<0&&P.ground&&!hold)){P.ax=kx*(kx?.707:1);P.ay=ky*(kx?.707:1)}else{P.ax=P.dir;P.ay=0}
  if(P.sup>0){P.sup-=dt;P.vx=P.vy=0;P.ax=P.dir;P.ay=0;for(const e of E)if(!e.dead&&(e.x-P.x)*P.dir>0&&Math.abs(e.x-P.x)<16&&(e.boss?P.y+.9<e.y+4.3&&P.y+1.5>e.y+.6:Math.abs(mid(e)-P.y-.9)<1.4))strike(e,dt*50);S=S.filter(s=>s.me||(s.x-P.x)*P.dir<0||Math.abs(s.y-P.y-.9)>1.2)}
  else if(P.dash>0){P.dash-=dt;P.vx=P.dd*17}
  else{P.vx=P.duck||(hold&&P.ground)?0:kx*sp;P.vy-=42*dt;if(P.cut&&P.vy>5&&!K.Space&&!K.KeyZ&&!P.auto){P.vy=5;P.cut=0}P.vy=Math.max(-20,P.vy)}
  const py=P.y;P.x+=P.vx*dt;P.y+=P.vy*dt;if(P.vx&&P.ground)P.walk+=dt;
  if(mode==='boss')P.x=clamp(P.x,.5,15.5);else P.x=Math.max(P.x,lvl*LEN+.5);
  const was=P.ground;P.ground=false;if(P.vy<=0){let f=overPit(P.x)?-99:0;if(P.drop<=0)for(const p of plats())if(Math.abs(P.x-p[0])<p[2]+.2&&py>=p[1]-.08)f=Math.max(f,p[1]);if(P.y<=f&&(f>0||py>-.6)){P.y=f;P.vy=0;P.ground=true;P.air=0;if(!was)puff(P.x,P.y+.05,BONE,3,1.5);if(P.buf>0&&P.dash<=0)leapUp(15.5)}}
  if(was&&!P.ground&&P.vy<=0)P.coy=.09;
  if(P.y<-2.5){const s=SEG.flatMap((s,i)=>s.pits.map(p=>[p[0]+i*LEN,p[1]+i*LEN])).find(p=>P.x>p[0]-1&&P.x<p[1]+1);P.inv=0;hurt();if(mode==='end')return;if(s)P.x=s[0]-1.3;P.y=0;P.vx=P.vy=0;P.ground=true;P.air=0;P.stun=.45;P.inv=1.8;P.dash=0;puff(P.x,.6,BONE,10,3)}
  if(K.KeyX&&P.fire<=0&&P.sup<=0&&P.dash<=0&&ready<=.8&&!(boss&&boss.dead)){shoot();P.fire=P.has.rapid?.13:.21;P.kick=1;sfx.shot()}
  if(P.has.bird&&(P.birdT-=dt)<0&&ready<=0){P.birdT=.8;shoot(1)}
  // camera and gate
  if(mode==='arena'){const vw=W/U()/2;camX+=(Math.max(P.x+P.dir*1.5+1,vw-1)-camX)*Math.min(1,dt*4);if(P.x>(lvl+1)*LEN-1){levelUp();return}}else{fightT+=ready>0?0:dt;camX=8}
  for(const e of E.slice()){e.hit-=dt;if(e.dead&&!e.boss)continue;if(e.boss){if(e.dead){e.dead-=dt;e.y=Math.max(0,e.y-6*dt);if(Math.random()<.35){puff(e.x+rnd(-1.5,1.5),e.y+rnd(1,4),Math.random()<.5?BRASS:RED,6,6);sfx.pop()}if(e.dead<=0){finish(true);return}}else if(ready<=0)bossStep(e,wd)}else enemy(e,wd);if(mode==='end')return}
  E=E.filter(e=>e.boss||!e.dead);
  const more=[];for(const s of S){const d=s.me?dt:wd;s.t-=d;
    if(s.me&&P.has.homing||s.home>0){let tx=P.x,ty=body(),ok=1;if(s.me){const t=E.filter(e=>!e.dead&&!e.asleep).sort((a,b)=>Math.hypot(a.x-s.x,mid(a)-s.y)-Math.hypot(b.x-s.x,mid(b)-s.y))[0];if(t&&Math.hypot(t.x-s.x,mid(t)-s.y)<9){tx=t.x;ty=mid(t)}else ok=0}else s.home-=d;
      if(ok){const v=Math.hypot(s.vx,s.vy),a=Math.atan2(s.vy,s.vx);let q=Math.atan2(ty-s.y,tx-s.x)-a;q=Math.atan2(Math.sin(q),Math.cos(q));const m=(s.me?9:1.3)*d,n=a+clamp(q,-m,m);if(Math.abs(q)<1.9){s.vx=Math.cos(n)*v;s.vy=Math.sin(n)*v}}}
    s.x+=s.vx*d;s.y+=s.vy*d;
    if(s.me){for(const e of E)if(!e.dead&&Math.hypot(e.x-s.x,mid(e)-s.y)<(e.boss?1.65:.6)+s.r){if(!e.boss||Math.random()<.4)puff(s.x,s.y,P.has.boom?RED:'#ffe9a0',2,5);strike(e,s.dmg);if(P.has.boom){for(const o of E)if(o!==e&&Math.hypot(o.x-s.x,mid(o)-s.y)<2)strike(o,s.dmg*.7);if(e.boss)strike(e,s.dmg*.3)}s.t=0;break}if(s.y<0&&!overPit(s.x))s.t=0}
    else{if(s.y<s.r&&!overPit(s.x)){if(s.egg)s.t=0;else{s.y=s.r;s.vy=Math.max(0,s.vy)}}touch(s,s.x,s.y,s.r*.8);if(mode==='end')return;const out=mode==='boss'&&(s.x<.2||s.x>15.8);if(out||s.y>9)s.t=Math.min(s.t,0);
      if(s.t<=0&&s.t>-9&&s.boom&&s.y<8){sfx.pop();const x=clamp(s.x,.4,15.6),c=x<8?1:-1;for(let i=0;i<4;i++)more.push({x,y:s.y+.2,vx:c*(1.6+i*1.5),vy:7.5-i*1.1,gr:14,r:.18,t:3,egg:1,pink:i===1})}if(s.gr)s.vy-=s.gr*d}}
  S=S.filter(s=>s.t>0).concat(more);
  for(const z of Z){const k=z.t;z.t-=wd;if(z.w>0)z.w-=wd;
    if(z.kind==='drop'){z.y=Math.max(0,z.t)*9;if(z.t<.35)touch(z,z.x,z.y+.55,z.r*.8);if(k>0&&z.t<=0&&z.t>-1){sfx.slam();shake=Math.max(shake,.2);puff(z.x,.3,BRASS,8,4)}}
    if(z.kind==='wave'){z.x+=z.v*wd;if(z.x<0||z.x>16)z.t=0;touch(null,z.x,.4,.34)}if(mode==='end')return}
  Z=Z.filter(z=>z.t>0);
}

// ---- drawing ----
const U=()=>Math.min(W/16,H/9);
const at=(x,y,fn)=>{g.save();g.translate(x,-y);fn();g.restore()};
function drawHero(t){
  if(P.inv>0&&P.dash<=0&&P.sup<=0&&Math.sin(t*45)>.2)return;
  at(P.x,P.y,()=>{g.scale(P.dir,1);const run=P.ground&&Math.abs(P.vx)>.1&&P.dash<=0,q=Math.sin(P.walk*17),ax=P.ax*P.dir,ay=P.ay,aim=Math.atan2(-ay,ax);
    if(P.dash>0){g.globalAlpha=.3;for(let i=1;i<4;i++){oval(-i*.55,-.75,.45-i*.08,.5-i*.1,TEAL,0)}g.globalAlpha=1;g.rotate(.35);g.scale(1.2,.85)}
    if(P.spin>0){g.translate(0,-.75);g.rotate((.4-P.spin)*16);g.translate(0,.75)}
    if(P.duck){g.scale(1.18,.6)}else if(!P.ground&&P.dash<=0&&P.spin<=0)g.scale(.94,1.06);
    const lift=run?Math.abs(q)*.07:Math.sin(t*5)*.015;
    // legs
    const f=run?q*.42:0,u=P.ground?0:.18;for(const s of[-1,1]){const x=run?s*f:s*.17,y=-.07-(run?Math.max(0,-s*Math.cos(P.walk*17))*.22:u*(s>0?1.5:.6));hose(s*.1,-.5,s*.2+x*.3,-.3,x,y,INK,.05);oval(x+.07,y,.16,.085,'#6b2b1d',.05)}
    g.translate(0,-lift);
    hose(-.18,-.72,-.42,-.7,-.36-(run?q*.1:0),-.48,INK,.05);circ(-.37-(run?q*.1:0),-.46,.09,BONE,.04);
    oval(0,-.62,.24,.27,'#1b6b69',.055);circ(.04,-.6,.035,BRASS,.02);
    const face=P.has.shield&&P.shield?'#d6fff6':BONE;circ(.02,-1.08,.31,face,.055);eye(.08,-1.1,.12);eye(.26,-1.1,.105);line([[.1,-.89],[.2,-.87],[.27,-.91]],INK,.04);
    shape([[-.32,-1.24],[.36,-1.26],[-.14+(run?-.06:0),-1.78]],RED,.055);circ(-.15+(run?-.06:0),-1.78,.08,BONE,.04);
    // blaster arm
    const hx=Math.cos(aim)*.42,hy=-.7+Math.sin(aim)*.42;hose(.1,-.72,.22,-.6,hx,hy,INK,.05);
    g.save();g.translate(hx,hy);g.rotate(aim);g.translate(-P.kick*.08,0);const n=P.has.triple?3:1,b=P.has.giant?1.5:1;for(let i=0;i<n;i++){const o=(i-(n-1)/2)*.1;shape([[0,o-.06*b],[.36,o-.045*b],[.36,o+.045*b],[0,o+.06*b]],BRASS,.04)}oval(0,0,.13,.12,P.has.boom?RED:'#f0c25e',.04);if(P.kick>.5)cog(.5,0,.17*b,t*20,'#ffe9a0',7,0);g.restore();circ(hx-Math.cos(aim)*.05,hy+.04,.1,BONE,.04);
  });
  if(P.has.bird)at(P.x-P.dir*.85,P.y+1.6+Math.sin(t*3)*.1,()=>{g.scale(.45,.45);drawEnemy({type:'bird',id:4,hit:0},t)});
  if(P.shield)at(P.x,P.y+.8,()=>{g.globalAlpha=.55;g.beginPath();g.ellipse(0,0,.75,1.05,0,0,TAU);g.strokeStyle=TEAL;g.lineWidth=.07;g.stroke();g.globalAlpha=1});
  if(P.sup>0)at(P.x+P.dir*.7,P.y+.8,()=>{g.scale(P.dir,1);const k=Math.min(1,(1.2-P.sup)*6)*Math.min(1,P.sup*5);for(const[c,w]of[[INK,.95],['#ffd84a',.85],['#fff6cf',.5]]){g.beginPath();g.moveTo(0,0);for(let x=0;x<=16;x+=.5)g.lineTo(x,-w*k*(Math.min(1,x*.8)+Math.sin(x*3-t*40)*.12));for(let x=16;x>=0;x-=.5)g.lineTo(x,w*k*(Math.min(1,x*.8)+Math.sin(x*3-t*40+1)*.12));g.closePath();g.fillStyle=c;g.fill()}cog(0,0,.7*k,t*14,RED,9)});
}
const plat=([x,y,w],t)=>at(x,y,()=>{cog(-w*.6,.34,.3,t,BRASS2,8,.05);cog(w*.6,.34,.3,-t,BRASS2,8,.05);g.beginPath();g.roundRect(-w-.1,0,w*2+.2,.34,.12);g.fillStyle='#d9b98a';g.fill();ink(.07);line([[-w+.1,.1],[w-.1,.1]],'#fff3d0',.05)});
function sky(t,red,vw){ // drawn with the scene transform already moved to the camera
  const l=camX-vw-1,w=vw*2+2,s=g.createLinearGradient(0,-8,0,0);s.addColorStop(0,red?'#3a1220':'#0c2a33');s.addColorStop(1,red?'#c0452e':'#3b9189');g.fillStyle=s;g.fillRect(l,-30,w,32);
  const far=(p,fn)=>{g.save();g.translate(camX*(1-p),0);fn(camX*p);g.restore()};
  far(.05,c=>{g.translate(-camX+c+camX,0);if(red)return;circ(red?3:4.5,-5.9,.85,red?'#ffd9a0':'#eaf3da',0);circ(red?3.3:4.8,-6.1,.72,red?'#66202a':'#195059',0)});
  far(.2,()=>{for(let i=-1;i<16;i++)at(i*4.3,2.5+(i&1)*2.1,()=>{const r=1.5+(i%3)*.35;cog(0,0,r,t*(i&1?.2:-.15)+i,red?'#8d2f2a':'#2b7a75',14,0);circ(0,0,r*.35,red?'#b8402c':'#3b9189',0)})});
  far(.45,()=>{if(red){for(let i=-2;i<9;i++){const x=i*4;shape([[x,0],[x+1,0],[x+.9,-9],[x+.1,-9]],'#5a1c26',0);shape([[x+.12,0],[x+.3,0],[x+.3,-9],[x+.2,-9]],'#74282c',0)}}
    else{g.beginPath();g.moveTo(-20,1);for(let x=-20;x<110;x+=.7)g.lineTo(x,-1.5-Math.sin(x*.5)*.5-Math.sin(x*1.3)*.2);g.lineTo(110,1);g.fillStyle='#1f6264';g.fill();for(let i=0;i<34;i++){const x=i*3.1-6;line([[x,-1],[x,-2.4]],'#17474b',.14);circ(x,-2.9,.65+(i%3)*.14,'#17474b',0)}}});
}
function ground(t,red,vw){
  const l=Math.floor(camX-vw-1),r=Math.ceil(camX+vw+1),pits=red?[]:SEG.flatMap((s,i)=>s.pits.map(p=>[p[0]+i*LEN,p[1]+i*LEN])).filter(p=>p[1]>l&&p[0]<r);
  let x=l;const blk=(a,b)=>{g.fillStyle=red?'#5a1c26':'#123b40';g.fillRect(a,0,b-a,12);g.fillStyle=red?'#c9763f':'#d9b98a';g.fillRect(a,0,b-a,.3);g.fillStyle=red?'#8a3a30':'#2c7473';g.fillRect(a,.3,b-a,.35);line([[a,0],[b,0]],INK,.08);line([[a,.3],[b,.3]],INK,.05);for(let i=Math.ceil(a+.3);i<b-.2;i++)line([[i,.4],[i,i%4?.55:.95]],BONE,i%4?.04:.08);if(a>l)line([[a,0],[a,12]],INK,.08);if(b<r)line([[b,0],[b,12]],INK,.08)};
  for(const p of pits){g.fillStyle='#07191c';g.fillRect(p[0],0,p[1]-p[0],12);for(let i=p[0]+.4;i<p[1];i+=.8)cog(i,1.15,.42,t*2+i,'#8fb0ad',8,.05);if(p[0]>x)blk(x,p[0]);x=p[1]}blk(x,r);
}
let grain;function film(){if(!grain){const c=document.createElement('canvas');c.width=c.height=160;const q=c.getContext('2d'),d=q.createImageData(160,160);for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=20}q.putImageData(d,0,0);grain=g.createPattern(c,'repeat')}
  g.save();const ox=calm?0:Math.random()*160,oy=calm?0:Math.random()*160;g.translate(-ox,-oy);g.fillStyle=grain;g.fillRect(0,0,W+160,H+160);g.restore();
  if(!calm&&Math.random()<.05){g.fillStyle='#fff2';g.fillRect(Math.random()*W,0,1.5,H)}
  const v=g.createRadialGradient(W/2,H/2,Math.min(W,H)*.5,W/2,H/2,Math.hypot(W,H)*.56);v.addColorStop(0,'#0000');v.addColorStop(1,'#000a');g.fillStyle=v;g.fillRect(0,0,W,H)}
function draw(dt){
  if(mode==='map'){drawMap(map,T,save);film();return}
  const title=mode==='title',red=title||!!boss,u=U(),vw=W/u/2;if(title)camX=8;shake=Math.max(0,shake-dt*1.6);const q=calm?0:shake*16;
  g.save();g.translate(W/2-camX*u+rnd(-q,q),H/2+3.25*u+rnd(-q,q));g.scale(u,u);g.lineJoin=g.lineCap='round';
  sky(T,red,vw);ground(T,red,vw);
  if(title){at(8,0,()=>{g.translate(0,-1.6);g.scale(1.05,1.05);drawBoss({has:obj(['triple','vamp','blink']),phase:1,y:0,hit:0,pose:Math.sin(T*.9)>.3?'throw':''},T)});g.restore();film();return}
  if(red)for(const s of[-1,1]){const x=s<0?-.1:16.1;shape([[x,1],[x+s*14,1],[x+s*14,-12],[x,-12]],'#8c2230',.1);for(let i=0;i<7;i++)line([[x+s*(.5+i*.8),1],[x+s*(.4+i*.8),-12]],'#5f1623',.18)}
  else{for(let i=0;i<6;i++){const x=(i+1)*LEN;if(Math.abs(x-camX)<vw+3)at(x,0,()=>{const o=i<lvl;shape([[-.9,0],[-.6,0],[-.6,-3.4],[-.9,-3.4]],'#6b2b1d',.08);shape([[.6,0],[.9,0],[.9,-3.4],[.6,-3.4]],'#6b2b1d',.08);cog(0,-3.7,1,T*.6,BRASS,12,.08);circ(0,-3.7,.6,BONE,.06);line([[0,-3.7],[Math.sin(T)*.42,-3.7-Math.cos(T)*.42]],INK,.08);if(!o){g.globalAlpha=.5+Math.sin(T*5)*.2;shape([[-.6,0],[.6,0],[.6,-2.8],[-.6,-2.8]],'#ffe9a0',0);g.globalAlpha=1}})}}
  for(const p of plats())plat(p,T*.6);
  for(const z of Z){if(z.kind==='slow')at(z.x,0,()=>{g.globalAlpha=z.w>0?.45:1;oval(0,.05,z.r,.2,TEAL,.05);for(let i=0;i<3;i++){const k=(T*.5+i/3)%1;circ((i-1)*z.r*.5,-k*.7,.1*(1-k)+.02,TEAL,.03)}g.globalAlpha=1});
    if(z.kind==='drop'){const k=1-z.t/.95;at(z.x,0,()=>{oval(0,.05,z.r*(.4+k*.7),.12,z.pink?PINK:RED,.04)});at(z.x,z.y,()=>{const s=z.r/.7;g.scale(s,s);shape([[-.6,0],[.6,0],[.38,-.85],[-.38,-.85]],z.pink?PINK:BRASS,.07);circ(0,-1,.17,BRASS2,.05)})}
    if(z.kind==='wave')at(z.x,0,()=>{g.scale(sgn(z.v),1);const w=1+Math.sin(T*30)*.1;g.beginPath();g.moveTo(-.9,0);g.quadraticCurveTo(-.2,-.1,.05,-.95*w);g.quadraticCurveTo(.55,-.75,.3,-.45);g.quadraticCurveTo(.3,-.1,.6,0);g.closePath();g.fillStyle='#ffd84a';g.fill();ink(.07)})}
  if(boss&&boss.pend){const q=boss.pend,a=q.t<0?q.s*1.02:q.s*Math.cos(q.t*1.75)*1.02,L=8.5;if(q.t<0&&Math.sin(T*24)>-.3){g.setLineDash([.25,.25]);g.beginPath();g.arc(8,-9.6,L,Math.PI/2-1.02,Math.PI/2+1.02);g.strokeStyle='#fff';g.lineWidth=.06;g.stroke();g.setLineDash([])}
    at(8+Math.sin(a)*L,9.6-Math.cos(a)*L,()=>{g.rotate(-a);line([[0,-.7],[0,-10]],INK,.24);line([[0,-.7],[0,-10]],BRASS,.12);circ(0,0,.85,BRASS2,.08);circ(-.05,-.05,.7,BRASS,0);eye(-.22,-.1,.22);eye(.22,-.1,.22);line([[-.4,-.42],[-.08,-.3]],INK,.08);line([[.4,-.42],[.08,-.3]],INK,.08)})}
  if(boss&&boss.hands){const h=boss.hands;at(boss.x,mid(boss),()=>{for(let i=0;i<h.n;i++){g.save();g.rotate(-(h.a+i*TAU/h.n));if(!h.live){if(Math.sin(T*24)>-.4){g.fillStyle='#ffffff88';g.fillRect(1.4,-.2,8,.4)}}else{shape([[1.2,-.14],[7.6,-.34],[9.4,0],[7.6,.34],[1.2,.14]],RED,.08);line([[1.8,0],[8.4,0]],'#ffb3a3',.08)}g.restore()}})}
  for(const e of E){if(!e.boss&&(e.dead||Math.abs(e.x-camX)>vw+2))continue;if(!overPit(e.x))at(e.x,0,()=>oval(0,.08,e.boss?1.5:.45,e.boss?.16:.08,'#0006',0));at(e.x,e.y,()=>{if(e.boss){g.scale(-e.dir,1);drawBoss(e,T)}else drawEnemy(e,T)})}
  if(!overPit(P.x))at(P.x,0,()=>oval(0,.08,.35,.07,'#0006',0));drawHero(T);
  for(const s of S)at(s.x,s.y,()=>{if(s.me){oval(0,0,s.r*1.5,s.r,P.has.boom?'#ff9a5a':'#ffe9a0',.05,-Math.atan2(s.vy,s.vx))}else if(s.egg)circ(0,0,s.r,s.pink?PINK:'#fff',.05);else{cog(0,0,s.r*1.15,-T*9*sgn(s.vx),s.pink?PINK:RED,8);circ(0,0,s.r*.4,'#ffd84a',.05)}});
  for(const p of Q){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy-=9*dt;p.t-=dt;at(p.x,p.y,()=>circ(0,0,Math.max(.02,p.r*Math.min(1,p.t*4)),p.c,.035))}Q=Q.filter(p=>p.t>0);
  g.restore();
  if(slowT>0||(boss&&boss.tempo<1)){g.fillStyle='#69d2c422';g.fillRect(0,0,W,H)}if(boss&&boss.tempo>1){g.fillStyle='#ff6a2a22';g.fillRect(0,0,W,H)}
  film();
}
const HEART='<svg viewBox="0 0 32 32"><path d="M16 28C2 18 3 5 11 5c3 0 5 3 5 5 0-2 2-5 5-5 8 0 9 13-5 23z" fill="F" stroke="#12171a" stroke-width="3"/></svg>';
const last={};const put=(k,v,f)=>{if(last[k]!==v){last[k]=v;f(v)}};
function hud(){put('h',P.hp+'/'+P.max,()=>$('hearts').innerHTML=Array.from({length:P.max},(_,i)=>HEART.replace('"F"',i<P.hp?'"#e9452f"':'"#38474a"')).join(''));
  put('d',Math.round(clamp(1-P.cd/(P.has.blink?.28:.5),0,1)*10),v=>$('dash').innerHTML=`<i><b style="width:${v*10}%"></b></i>`);
  put('c',Math.floor(P.meter),v=>{$('cards5').innerHTML=[0,1,2,3,4].map(i=>`<i class="${i<v?'f':''}"></i>`).join('');$('cards5').classList.toggle('full',v>=5)});
  put('n',boss?'השען':'שלב '+(Math.min(lvl,5)+1)+' מתוך 6',v=>$('bname').textContent=v);put('f',boss?Math.max(0,boss.hp/boss.max*100):clamp((P.x-lvl*LEN)/(LEN-1)*100,0,100),v=>$('bfill').style.width=v+'%')}
function tips(){if(mode==='boss')return sceneT<6?'חצים + <kbd>X</kbd> לירות לכל כיוון, <kbd>Shift</kbd> עובר דרך התקפות':'';
  const x=P.x-lvl*LEN;if(lvl===0)return x<7?'חצים לריצה, <kbd>רווח</kbd> קפיצה, להחזיק <kbd>X</kbd> לירי':x<14?'<kbd>↑</kbd> לכוון למעלה, <kbd>↓</kbd> להתכופף':x<21?'<kbd>Shift</kbd> התחמקות, עובר דרך אויבים':'השער פתוח, רוצו אליו';
  if(lvl===2&&x<16)return 'ביצה ורודה? לקפוץ אליה וללחוץ <kbd>רווח</kbd> שוב באוויר';return ''}
let prev=0;
function tick(dt){if(mode==='pause')return;T+=dt;if(msgT>0&&(msgT-=dt)<=0)$('msg').style.opacity=0;if(mode==='map')mapStep(dt);
  if(mode==='arena'||mode==='boss'){step(dt);music();if(mode==='arena'||mode==='boss')tip(tips(),'3%')}}
function frame(n){const dt=Math.min(.034,(n-prev)/1000||0);prev=n;tick(dt);draw(mode==='pause'?0:dt);if(P)hud();requestAnimationFrame(frame)}
show('title');requestAnimationFrame(frame);
// for automated play-testing
window.game={K,save,toBoss,toArena,toMap,pick,tick,dash,jump,superHit,overPit,get s(){return{mode,P,E,S,Z,boss,lvl,fightT}},ready(){pickAt=0}};
}
