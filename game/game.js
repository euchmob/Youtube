{
const $=i=>document.getElementById(i), rnd=(a,b)=>a+Math.random()*(b-a), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=a=>((a+Math.PI)%TAU+TAU)%TAU-Math.PI, dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEY='notchosen-v1';
let save={mine:[],his:[],ready:false,won:false};
try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&Array.isArray(s.mine)&&s.mine.length===s.his.length&&[...s.mine,...s.his].every(k=>UP[k]))save=s}catch{}
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save))}catch{}};

// ---- sound ----
let ac,out,mute=false,beat=0,nextBeat=0;
function sound(){try{if(!ac){ac=new AudioContext();out=ac.createGain();out.gain.value=.35;out.connect(ac.destination)}if(ac.state==='suspended')ac.resume()}catch{}}
function tone(f0,f1,d,type='square',v=.2,at=0){if(!ac||mute)return;const t=ac.currentTime+at,o=ac.createOscillator(),k=ac.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d);k.gain.setValueAtTime(v,t);k.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(k).connect(out);o.start(t);o.stop(t+d)}
let nb;function noise(d,v=.2,f=1200,at=0){if(!ac||mute)return;if(!nb){nb=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const a=nb.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
  const t=ac.currentTime+at,s=ac.createBufferSource(),b=ac.createBiquadFilter(),k=ac.createGain();s.buffer=nb;b.type='bandpass';b.frequency.value=f;k.gain.setValueAtTime(v,t);k.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(b).connect(k).connect(out);s.start(t,Math.random()*.5,d);}
const sfx={shot:()=>tone(620,180,.09,'square',.09),hit:()=>noise(.06,.18,2400),pop:()=>{noise(.18,.35,700);tone(300,90,.16,'triangle',.3)},hurt:()=>{tone(220,60,.35,'sawtooth',.3);noise(.2,.3,400)},dash:()=>noise(.2,.3,1500),warn:()=>{tone(880,880,.09,'square',.12);tone(880,880,.09,'square',.12,.14)},bell:()=>{tone(1100,1080,.9,'sine',.3);tone(2750,2700,.4,'sine',.1)},slam:()=>{tone(120,30,.5,'sine',.7);noise(.3,.5,250)},up:()=>[523,659,784,1046].forEach((f,i)=>tone(f,f,.16,'triangle',.25,i*.08)),guard:()=>tone(1800,1500,.08,'triangle',.12)};
const BASS=[45,48,52,54,52,48,45,43, 50,53,57,59,57,53,50,49], LEAD=[69,0,72,0,0,75,74,0,72,0,69,0,0,0,67,68];
const mid=n=>440*2**((n-69)/12);
function music(){ // tick-tock swing, speeds up and slows down with the clock
  if(!ac||mute||!['arena','boss'].includes(mode))return;const now=ac.currentTime;if(nextBeat<now-.3)nextBeat=now+.05;
  while(nextBeat<now+.12){const at=nextBeat-now,b=beat%16,half=mode==='boss'?.17:.21;tone(mid(BASS[b]),mid(BASS[b]),.17,'triangle',.34,at);noise(.03,b%2?.1:.2,b%2?5200:3600,at);
    const n=LEAD[(b+(beat>>4)*3)%16];if(n&&(mode==='boss'||(beat>>5)%2))tone(mid(n),mid(n),.13,'square',.05,at);if(b%4===2)noise(.08,.12,1800,at);
    nextBeat+=half*(b%2?.8:1.2)/(boss?boss.tempo:1);beat++}
}

// ---- state ----
let mode='title',P,E=[],S=[],Q=[],Z=[],boss=null,T=0,shake=0,lvl=0,kills=0,spawnT=0,pend=null,slowT=0,lock=false,fightT=0,ids=0,intro=0,after=null,msgT=0,pickAt=0,sceneT=0;
const map={x:150,y:492,dir:1,moving:false};
const K={};
const show=id=>{for(const s of['title','pick','pause','end'])$(s).classList.toggle('on',s===id);$('hud').style.display=['arena','boss','pick','pause'].includes(mode)?'block':'none';$('tip').style.display='none'};
const say=(s,d=1.6)=>{$('msg').textContent=s;$('msg').style.opacity=1;msgT=d};
const obj=a=>Object.fromEntries(a.map(k=>[k,1]));
function hero(){const has=obj(save.mine),max=has.hearts?7:5;P={x:0,z:-8,a:0,hp:max,max,has,inv:0,fire:0,kick:0,walk:0,dash:0,dx:0,dz:0,cd:[0],shield:has.shield?1:0,shT:0,vamp:0,birdT:0};kit()}
function kit(){P.has=obj(save.mine);const m=P.has.hearts?7:5;if(m>P.max){P.max=m;P.hp=Math.min(m,P.hp+2)}while(P.cd.length<(P.has.blink?2:1))P.cd.push(0);if(P.has.shield&&!P.shT)P.shield=1;
  $('mine').innerHTML=save.mine.length?'<b>שלך</b><br>'+save.mine.map(k=>UP[k].n).join('<br>'):'';$('his').innerHTML=save.his.length?'<b>אצל השען</b><br>'+save.his.map(k=>UP[k].n).join('<br>'):''}
const wipe=()=>{E=[];S=[];Q=[];Z=[];boss=null;slowT=0;shake=0};
function toMap(){mode='map';wipe();show();for(const k in K)K[k]=0}
function toArena(fresh){if(fresh){save.mine=[];save.his=[];save.ready=false;store()}lvl=save.mine.length;kills=0;wipe();hero();lock=false;spawnT=.5;mode='arena';sceneT=0;show();say('שלב '+(lvl+1)+' מתוך 6')}
function toBoss(){wipe();hero();const h=obj(save.his),max=Math.round(500*(h.hearts?1.25:1));
  boss={boss:true,id:++ids,x:0,z:7,y:0,r:1.7,hp:max,max,has:h,hit:0,phase:1,st:'idle',t:2.2,pose:'',n:0,last:'',guard:0,gT:7,zT:4,bT:6,tempo:1,tT:0,ang:0,hands:null,ox:0,oz:7,dead:0};
  E=[boss];lock=true;mode='boss';sceneT=fightT=0;show();say('השען',2.2);sfx.bell()}
function levelUp(){mode='pick';S=[];E.forEach(e=>puff(e.x,1,e.z,BRASS,6));E=[];sfx.up();pickAt=performance.now()+450;
  $('cards').innerHTML=PAIRS[lvl].map((k,i)=>{const o=PAIRS[lvl][1-i];return`<button class="card" id="card${i+1}"><div><kbd>${i+1}</kbd><h3>${UP[k].n}</h3><p>${UP[k].me}</p></div><div class="bad">השען יקבל: ${UP[o].n}<br>${UP[o].boss}</div></button>`}).join('');show('pick')}
function pick(i){if(mode!=='pick'||performance.now()<pickAt)return;save.mine.push(PAIRS[lvl][i]);save.his.push(PAIRS[lvl][1-i]);lvl++;kills=0;kit();P.hp=Math.min(P.max,P.hp+2);
  if(lvl>=PAIRS.length){save.ready=true;store();toMap();map.x=440;map.y=425}else{store();mode='arena';spawnT=.6;P.inv=1;show();say('שלב '+(lvl+1)+' מתוך 6')}}
$('cards').addEventListener('click',e=>{const b=e.target.closest('.card');if(b)pick(+b.id.slice(4)-1)});
function finish(win){const wasBoss=mode==='boss';mode='end';show('end');const pct=boss?clamp(boss.hp/boss.max,0,1):0;$('track').style.display=wasBoss&&!win?'block':'none';$('track').firstElementChild.style.width=(1-pct)*100+'%';pickAt=performance.now()+700;
  if(win){save.won=true;store();$('eh').textContent='עצרת את השען!';$('ep').textContent=`ניצחת ב־${Math.round(fightT)} שניות ונשארו לך ${P.hp} לבבות`;$('endlist').innerHTML='<p>ניצחת אותו למרות שהיו לו:</p><p>'+save.his.map(k=>UP[k].n).join(' · ')+'</p>';$('ek').innerHTML='<kbd>רווח</kbd> חזרה למפה';after=toMap}
  else if(wasBoss){$('eh').textContent='נגמר הזמן';$('ep').textContent=`הורדת לשען ${Math.round((1-pct)*100)}% מהחיים`;$('endlist').innerHTML='';$('ek').innerHTML='<kbd>רווח</kbd> עוד סיבוב &nbsp; <kbd>Q</kbd> חזרה למפה';after=toBoss}
  else{$('eh').textContent='נגמר הזמן';$('ep').textContent='השדרוגים שלך נשמרו. ממשיכים מאותו שלב';$('endlist').innerHTML='';$('ek').innerHTML='<kbd>רווח</kbd> עוד סיבוב &nbsp; <kbd>Q</kbd> חזרה למפה';after=()=>toArena(false)}}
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
  else{if(c==='Escape'||c==='KeyP')pause();if(c==='KeyF'){lock=!lock;say(lock?'נעול על האויב':'סיבוב חופשי',.8)}if(/Shift|KeyX/.test(c))dash()}});
addEventListener('keyup',e=>{K[e.code]=0});
addEventListener('blur',()=>{for(const k in K)K[k]=0;pause()});
cv.addEventListener('click',start);$('title').addEventListener('click',start);

// ---- map ----
const near=()=>NODES.map(n=>({n,d:Math.hypot(map.x-n.x,map.y-(n.id==='tower'?365:n.id==='lake'?262:455))})).sort((a,b)=>a.d-b.d)[0];
function enter(){const q=near();if(q.d>62)return;if(q.n.id==='yard')toArena(save.mine.length>=6||!save.mine.length);else if(q.n.id==='tower'&&save.ready)toBoss();else sfx.guard()}
function mapStep(dt){const x=(K.ArrowRight||K.KeyD?1:0)-(K.ArrowLeft||K.KeyA?1:0),y=(K.ArrowDown||K.KeyS?1:0)-(K.ArrowUp||K.KeyW?1:0);map.moving=!!(x||y);if(x)map.dir=x;const l=Math.hypot(x,y)||1;map.x=clamp(map.x+x/l*190*dt,60,930);map.y=clamp(map.y+y/l*150*dt,clamp(365-(map.x-690)*.7,262,365),540);
  const q=near(),t=$('tip');let s='';if(q.d<=62){const i=q.n.id;s=i==='yard'?(save.mine.length>=6?'<kbd>רווח</kbd> להתחיל מחדש עם בחירות אחרות':save.mine.length?`<kbd>רווח</kbd> להמשיך משלב ${save.mine.length+1}`:'<kbd>רווח</kbd> להיכנס לחצר ולאסוף שדרוגים'):i==='tower'?(save.ready?'<kbd>רווח</kbd> להילחם בשען':'המגדל נעול. קודם מסיימים את חצר הגלגלים'):'עוד לא פתוח בגרסה הזאת'}
  else s=save.ready&&!save.won?'המגדל נפתח! לכו אל השען':'הולכים עם החצים';if(t.dataset.s!==s){t.innerHTML=s;t.dataset.s=s}t.style.display='block';t.style.bottom='9%'}

// ---- combat ----
function puff(x,y,z,c,n=8,s=4){if(Q.length>140)Q.splice(0,Q.length-140);for(let i=0;i<n;i++)Q.push({x,y,z,vx:rnd(-s,s),vy:rnd(0,s),vz:rnd(-s,s),r:rnd(.08,.26),c,t:rnd(.3,.6)})}
function dash(){const i=P.cd.findIndex(c=>c<=0);if(i<0||P.dash>0)return;let[mx,mz]=move();if(!mx&&!mz){mx=Math.sin(P.a);mz=Math.cos(P.a)}P.dx=mx;P.dz=mz;P.dash=.22;P.inv=Math.max(P.inv,.36);P.cd[i]=P.has.blink?1.3:.95;if(P.has.slow)slowT=1.1;sfx.dash()}
function move(){const f=(K.ArrowUp||K.KeyW?1:0)-(K.ArrowDown||K.KeyS?1:0),s=(K.KeyD||(lock&&K.ArrowRight)?1:0)-(K.KeyA||(lock&&K.ArrowLeft)?1:0),l=Math.hypot(f,s);if(!l)return[0,0];const S0=Math.sin(P.a),C=Math.cos(P.a);return[(S0*f+C*s)/l,(C*f-S0*s)/l]}
function target(){let b=null,m=.42;for(const e of E){if(e.dead||e.y>7)continue;const d=Math.abs(wrap(Math.atan2(e.x-P.x,e.z-P.z)-P.a));if(d<m){m=d;b=e}}return b}
const midY=e=>e.boss?e.y+2.3:e.y+.65;
function shoot(from){const t=target(),sx=P.x+Math.cos(P.a)*(from?-.9:.35),sz=P.z-Math.sin(P.a)*(from?-.9:.35),sy=1.25;
  let a=P.a,vy=0;if(t){a=Math.atan2(t.x-sx,t.z-sz);vy=(midY(t)-sy)/Math.max(1,Math.hypot(t.x-sx,t.z-sz))}
  const n=!from&&P.has.triple?[-.09,0,.09]:[0];for(const o of n)S.push({me:1,x:sx,y:sy,z:sz,vx:Math.sin(a+o)*32,vz:Math.cos(a+o)*32,vy:vy*32,r:(P.has.giant?.3:.17),dmg:(P.has.giant?1.55:1)*(P.has.triple?.55:1)*(from?.8:1),t:1.3})}
function strike(e,d){if(e.guard>0){sfx.guard();return}e.hp-=d;e.hit=.07;sfx.hit();if(P.has.vamp&&(P.vamp+=d)>=(e.boss?70:16)){P.vamp=0;if(P.hp<P.max){P.hp++;sfx.up()}}
  if(e.hp<=0&&!e.dead){if(e.boss){e.dead=2.4;S=[];E=[e];Z=[];e.hands=null;say('נוקאאוט!',2.4);sfx.slam();sfx.bell()}else{e.dead=1;puff(e.x,e.y+.7,e.z,e.type==='bird'?TEAL:BRASS,10);sfx.pop();if(mode==='arena')kills++}}}
function hurt(){if(P.inv>0||(boss&&boss.dead))return false;if(P.shield){P.shield=0;P.shT=9;P.inv=.8;sfx.guard();shake=.3;say('המגן ספג!',.7);return true}
  P.hp--;P.inv=1.3;shake=.6;sfx.hurt();if(boss&&boss.has.vamp){boss.hp=Math.min(boss.max,boss.hp+boss.max*.035);puff(boss.x,2.5,boss.z,RED,8)}if(P.hp<=0)finish(false);return true}
const foe=(x,y,z,a,v,o={})=>S.push({x,y,z,vx:Math.sin(a)*v,vz:Math.cos(a)*v,vy:0,r:.36,t:5,...o});
function spawn(){const k=Math.random(),type=lvl>=2&&k<.25?'bird':lvl>=1&&k<.6?'cog':'screw';let x,z,i=0;do{const a=rnd(0,TAU),r=rnd(9,14.5);x=Math.cos(a)*r;z=Math.sin(a)*r}while(Math.hypot(x-P.x,z-P.z)<7&&i++<20);add(type,x,z)}
function add(type,x,z){const hp={screw:3,cog:4,bird:2}[type]+lvl*.6;E.push({type,x,z,y:type==='bird'?1.3:0,r:.75,hp,id:++ids,hit:0,wind:0,dash:0,t:rnd(1.2,2.6)});puff(x,.8,z,BONE,8)}
function enemy(e,dt){const a=Math.atan2(P.x-e.x,P.z-e.z),d=dist(P,e);e.t-=dt;let v=0,b=a;
  if(e.type==='screw')v=2.5+lvl*.14;
  else if(e.type==='cog'){if(e.dash>0){e.dash-=dt;v=11;b=e.a}else if(e.wind>0){e.wind-=dt;if(e.wind<=0){e.dash=.75;e.a=a}}else{v=1.8;if(e.t<0&&d<11){e.wind=.6;e.t=rnd(2.4,3.6)}}}
  else{e.y=1.3+Math.sin(T*3+e.id)*.3;if(e.wind>0){e.wind-=dt;if(e.wind<=0)foe(e.x,1.3,e.z,a,8,{r:.24,egg:1})}else{b=a+(d<7?2.4:1.35*(e.id%2?1:-1));v=2.4;if(e.t<0){e.wind=.5;e.t=rnd(2.6,3.8)}}}
  e.x+=Math.sin(b)*v*dt;e.z+=Math.cos(b)*v*dt;for(const o of E)if(o!==e&&!o.boss){const q=dist(o,e);if(q<1.1&&q>.01){e.x+=(e.x-o.x)/q*dt*2;e.z+=(e.z-o.z)/q*dt*2}}
  const r=Math.hypot(e.x,e.z);if(r>R-.7){e.x*=(R-.7)/r;e.z*=(R-.7)/r}
  if(d<1.15&&e.y<2)if(hurt()){e.x-=Math.sin(a)*2;e.z-=Math.cos(a)*2;e.dash=0}}

function leap(b,x,z,d){b.lx=b.x;b.lz=b.z;b.tx=x;b.tz=z;b.ld=b.lt=d}
function bossStep(b,dt){ // dt already follows the clock's tempo
  const h=b.has,quick=h.rapid?.72:1,sp=h.speed?1.25:1;
  const p=b.hp/b.max>.66?1:b.hp/b.max>.33?2:3;if(p>b.phase){b.phase=p;say(p===2?'טיק... טוק...':'שתים עשרה בדיוק!',1.8);sfx.bell();shake=.4}
  if(b.guard>0)b.guard-=dt;else if(h.shield&&(b.gT-=dt)<0){b.guard=2.6;b.gT=9;sfx.guard()}
  if(h.slow&&(b.zT-=dt)<0){b.zT=8;Z.push({kind:'slow',x:P.x+rnd(-3,3),z:P.z+rnd(-3,3),r:2.9,t:11,w:1})}
  if(h.bird&&(b.bT-=dt)<0){b.bT=13;for(let i=E.length;i<3;i++)add('bird',b.x+rnd(-3,3),b.z+rnd(-3,3))}
  if(b.lt>0){b.lt-=dt;const k=1-Math.max(0,b.lt)/b.ld;b.x=b.lx+(b.tx-b.lx)*k;b.z=b.lz+(b.tz-b.lz)*k;b.y=Math.sin(k*Math.PI)*4;if(b.lt<=0)b.y=0;else return}
  b.t-=dt;const a=Math.atan2(P.x-b.x,P.z-b.z);
  if(b.st==='idle'){b.pose='';const d=dist(P,b),v=d>9?3*sp:d<5?-2.5*sp:0;b.x+=(Math.sin(a)*v+Math.cos(a)*1.8*sp*(b.id%2?1:-1))*dt;b.z+=(Math.cos(a)*v-Math.sin(a)*1.8*sp*(b.id%2?1:-1))*dt;
    const r=Math.hypot(b.x,b.z);if(r>R-3){b.x*=(R-3)/r;b.z*=(R-3)/r}
    if(b.t<0){const l=(b.phase===1?['cogs','bells','slam']:['cogs','bells','hands','slam']).filter(k=>k!==b.last);let n=l[Math.floor(Math.random()*l.length)];if(b.phase>1&&!b.seen){n='hands';b.seen=1}b.st=b.last=n;b.k=0;
      if(h.blink&&n!=='hands'){puff(b.x,2,b.z,BONE,14,6);const q=a+rnd(1.2,2.2)*(Math.random()<.5?1:-1);b.x=clamp(P.x+Math.sin(q)*8,-10,10);b.z=clamp(P.z+Math.cos(q)*8,-10,10);puff(b.x,2,b.z,BONE,14,6);sfx.dash()}
      if(n==='cogs'){b.pose='throw';b.n=3+b.phase;b.t=.8;sfx.warn()}
      if(n==='bells'){b.pose='throw';b.n=4+b.phase*2;b.t=.4;sfx.bell()}
      if(n==='slam'){b.n=b.phase>2?2:1;b.t=.4;b.pose='jump';sfx.warn()}
      if(n==='hands'){leap(b,0,0,.8);b.pose='arms';b.t=1.3;b.hands={a:a+Math.PI/(h.triple?3:2),n:h.triple?3:2,dir:Math.random()<.5?1:-1,live:0,w:1.3};sfx.warn();say('זוזו עם המחוגים',1.2)}}}
  else if(b.st==='cogs'){if(b.t<0){if(b.n--<=0)return rest();b.t=.62*quick;for(const o of h.triple?[-.32,0,.32]:[0])foe(b.x+Math.sin(a)*1.5,1.2,b.z+Math.cos(a)*1.5,a+o,h.homing?7.5:9.5,{r:h.giant?.72:.45,home:h.homing?1.5:0,boom:h.boom,t:h.homing?3.4:4});sfx.dash()}}
  else if(b.st==='bells'){if(b.t<0){if(b.n--<=0)return rest();b.t=.42*quick;const[mx,mz]=move(),q=Math.random()<.5;Z.push({kind:'drop',x:clamp(P.x+(q?mx*4:rnd(-2,2)),-13,13),z:clamp(P.z+(q?mz*4:rnd(-2,2)),-13,13),r:h.giant?2.1:1.6,t:1.1,w:1.1})}}
  else if(b.st==='slam'){if(b.k===0&&b.t<0){b.k=1;const d=Math.max(0,dist(P,b)-4);leap(b,b.x+Math.sin(a)*d*.8,b.z+Math.cos(a)*d*.8,.75/sp)}else if(b.k===1&&b.lt<=0){b.k=0;b.t=.7*quick;sfx.slam();shake=.5;Z.push({kind:'ring',x:b.x,z:b.z,r:1,t:4});if(--b.n<=0)return rest()}}
  else if(b.st==='hands'){const H0=b.hands;if(!H0)return rest();H0.w-=dt;if(H0.w<0&&!H0.live){H0.live=1;b.t=b.phase>2?6.5:5;H0.flip=b.phase>2?3:99;sfx.slam()}
    if(H0.live){H0.flip-=dt;let v=.62*sp;if(H0.flip<.7&&H0.flip>0)v=.08;if(H0.flip<0){H0.dir*=-1;H0.flip=99;sfx.warn()}H0.a+=H0.dir*v*dt;const r=Math.hypot(P.x-b.x,P.z-b.z),pa=Math.atan2(P.x-b.x,P.z-b.z);for(let i=0;i<H0.n;i++){const d=wrap(pa-H0.a-i*TAU/H0.n);if(Math.abs(d)<1.4&&Math.abs(Math.sin(d))*r<.6)hurt()}if(b.t<0){b.hands=null;rest()}}}
  function rest(){b.st='idle';b.pose='';b.t=(b.phase>2?.9:1.4)*quick}
}
function step(dt){
  sceneT+=dt;P.inv-=dt;P.fire-=dt;P.kick=Math.max(0,P.kick-dt*7);slowT-=dt;for(let i=0;i<P.cd.length;i++)P.cd[i]-=dt;
  if(P.has.shield&&!P.shield&&(P.shT-=dt)<=0){P.shield=1;P.shT=0;sfx.guard()}
  // tempo: the Watchmaker bends time from phase 2
  let tm=1;if(boss&&!boss.dead){boss.tT+=dt;if(boss.phase>1){const c=boss.tT%11;tm=c<3?.62:c>7.5?1.3:1;if(tm!==boss.tempo&&tm!==1)say(tm<1?'הזמן מאט...':'הזמן מאיץ!',1)}boss.tempo=tm}
  const wd=dt*tm*(slowT>0?.42:1);
  // player
  let sp=P.has.speed?8.2:6.4;if(Z.some(z=>z.kind==='slow'&&z.w<=0&&dist(z,P)<z.r))sp*=.5;
  if(P.dash>0){P.dash-=dt;P.x+=P.dx*21*dt;P.z+=P.dz*21*dt}else{const[mx,mz]=move();P.x+=mx*sp*dt;P.z+=mz*sp*dt;if(mx||mz)P.walk+=dt}
  if(boss&&boss.y<1){const d=dist(P,boss);if(d<2.1){const k=d>.01?1/d:0;P.x=boss.x+(P.x-boss.x)*k*2.1;P.z=boss.z+((P.z-boss.z)*k||-1)*2.1}}
  const pr=Math.hypot(P.x,P.z);if(pr>R-.8){P.x*=(R-.8)/pr;P.z*=(R-.8)/pr}
  if(lock){const t=boss||E.slice().sort((a,b)=>dist(a,P)-dist(b,P))[0];if(t){const d=wrap(Math.atan2(t.x-P.x,t.z-P.z)-P.a);P.a+=d*Math.min(1,dt*9)}}else P.a+=((K.ArrowRight?1:0)-(K.ArrowLeft?1:0))*2.5*dt;
  if(K.Space&&P.fire<=0&&!(boss&&boss.dead)){shoot();P.fire=P.has.rapid?.16:.27;P.kick=1;sfx.shot()}
  if(P.has.bird&&(P.birdT-=dt)<0&&target()){P.birdT=.8;shoot(1)}
  // enemies
  for(const e of E.slice()){e.hit-=dt;if(e.boss){if(e.dead){e.dead-=dt;e.y=0;if(Math.random()<.35){puff(e.x+rnd(-1.5,1.5),rnd(1,4),e.z+rnd(-1.5,1.5),Math.random()<.5?BRASS:RED,6,6);sfx.pop()}if(e.dead<=0){finish(true);return}}else{bossStep(e,wd)}}else enemy(e,wd);if(mode==='end')return}
  E=E.filter(e=>e.boss||!e.dead);
  if(mode==='arena'){spawnT-=dt;if(spawnT<0&&E.length<CAP[lvl]&&kills+E.length<NEED[lvl]){spawn();spawnT=.7}if(kills>=NEED[lvl]){levelUp();return}}else fightT+=dt;
  // shots
  const more=[];for(const s of S){const d=s.me?dt:wd;s.t-=d;
    if(s.me&&P.has.homing||s.home>0){const t=s.me?E.reduce((m,e)=>!e.dead&&(!m||dist(e,s)<dist(m,s))?e:m,null):P;if(!s.me)s.home-=d;if(t){const v=Math.hypot(s.vx,s.vz),a=Math.atan2(s.vx,s.vz),q=wrap(Math.atan2(t.x-s.x,t.z-s.z)-a),m=(s.me?7:1.5)*d,n=a+clamp(q,-m,m);if(Math.abs(q)<1.5){s.vx=Math.sin(n)*v;s.vz=Math.cos(n)*v}}}
    s.x+=s.vx*d;s.y+=s.vy*d;s.z+=s.vz*d;const outside=Math.hypot(s.x,s.z)>R;
    if(s.me){for(const e of E)if(!e.dead&&Math.hypot(e.x-s.x,e.z-s.z)<e.r+s.r&&Math.abs(midY(e)-s.y)<(e.boss?2.8:1.2)){strike(e,s.dmg);if(!e.boss||Math.random()<.35)puff(s.x,s.y,s.z,P.has.boom?RED:'#ffe9a0',2,6);if(P.has.boom){for(const o of E)if(o!==e&&dist(o,s)<3)strike(o,s.dmg*.7);if(e.boss)strike(e,s.dmg*.3)}s.t=0;break}if(outside)s.t=0}
    else{if(Math.hypot(s.x-P.x,s.z-P.z)<s.r+.32&&s.t>0&&P.inv<=0&&hurt())s.t=-9;if(mode==='end')return;if(outside)s.t=Math.min(s.t,0);if(s.t<=0&&s.t>-9&&s.boom){const k=Math.min(1,(R-.8)/Math.hypot(s.x,s.z));sfx.pop();for(let i=0;i<6;i++)more.push({x:s.x*k,y:1.1,z:s.z*k,vx:Math.sin(i*1.047)*6,vz:Math.cos(i*1.047)*6,vy:0,r:.2,t:1.5,egg:1})}}}
  S=S.filter(s=>s.t>0).concat(more);
  // floor hazards
  for(const z of Z){const k=z.t;z.t-=wd;if(z.w>0)z.w-=wd;
    if(z.kind==='drop'&&k>0&&z.t<=0){sfx.slam();shake=Math.max(shake,.25);puff(z.x,.4,z.z,BRASS,10,5);if(dist(z,P)<z.r)hurt()}
    if(z.kind==='ring'){z.r+=7*wd;if(z.r>28)z.t=0;if(Math.abs(dist(z,P)-z.r)<.4)hurt()}if(mode==='end')return}
  Z=Z.filter(z=>z.t>0);
}
function draw(dt){
  if(mode==='map'){drawMap(map,T,save);return}
  if(mode==='title'){setCam(0,-3.4,Math.sin(T*.3)*.06,1.9);cam.sx=0;cam.sy=-H*.02;backdrop(T,true);arena(T,true);disc(0,4,1.9,'#0006');board(0,0,4,()=>{g.scale(.95,.95);drawBoss({has:obj(['triple','vamp']),phase:1,y:0,hit:0,pose:Math.sin(T*.9)>.3?'throw':''},T)});return}
  shake=Math.max(0,shake-dt*1.6);const q=calm?0:shake*22;setCam(P.x,P.z,P.a,1.7);cam.sx=rnd(-q,q);cam.sy=rnd(-q,q);const inB=!!boss;
  backdrop(T,inB);arena(T,inB);
  for(const z of Z){if(z.kind==='slow'){disc(z.x,z.z,z.r,z.w>0?'#69d2c455':'#69d2c4aa',BONE,3,.03);disc(z.x,z.z,z.r*((T*.4)%1),null,BONE,2,.04)}
    if(z.kind==='drop'){disc(z.x,z.z,z.r,'#e9452f66','#fff',3,.03);disc(z.x,z.z,z.r*(1-z.t/1.1),'#e9452fcc',null,0,.04)}
    if(z.kind==='ring'){band(z.x,z.z,Math.max(0,z.r-.4),z.r+.3,'#ffd84a',.05,56);band(z.x,z.z,Math.max(0,z.r-.1),z.r+.1,'#fff',.35,56)}}
  if(boss&&boss.hands){const h=boss.hands;for(let i=0;i<h.n;i++){const a=h.a+i*TAU/h.n,s=Math.sin(a),c=Math.cos(a),w=.45,pt=(r,o,y)=>[boss.x+s*r+c*o,y,boss.z+c*r-s*o];
    if(!h.live){if(Math.sin(T*24)>-.4)poly([pt(1.5,-w,.05),pt(15.5,-w,.05),pt(15.5,w,.05),pt(1.5,w,.05)],'#e9452f88','#fff',2)}
    else{poly([pt(1.5,-w,.03),pt(15.5,-w,.03),pt(15.5,w,.03),pt(1.5,w,.03)],'#0007');poly([pt(1.4,-.2,.75),pt(12.5,-w,.75),pt(15.5,0,.75),pt(12.5,w,.75),pt(1.4,.2,.75)],RED,INK,3);poly([pt(1.4,-.05,.8),pt(12.5,-.12,.8),pt(14.5,0,.8),pt(12.5,.12,.8)],'#ffb3a3')}}}
  for(const e of E)disc(e.x,e.z,e.boss?1.7:.6,'#0006',null,0,.025,18);
  const L=[];for(const e of E)L.push([e.x,e.z,()=>board(e.x,e.y,e.z,()=>e.boss?drawBoss(e,T):drawEnemy(e,T))]);
  for(const s of S)L.push([s.x,s.z,()=>{if(!s.me)disc(s.x,s.z,s.r,'#0007',null,0,.03,12);board(s.x,s.y,s.z,()=>{if(s.me)circ(0,0,s.r,P.has.boom?'#ff9a5a':'#ffe9a0',.05);else if(s.egg)circ(0,0,s.r,'#fff',.06);else{cog(0,0,s.r*1.15,T*9,s.home>0?'#ff6a4d':RED,8);circ(0,0,s.r*.4,'#ffd84a',.05)}})}]);
  for(const z of Z)if(z.kind==='drop')L.push([z.x,z.z,()=>board(z.x,.2+z.t*13,z.z,()=>{shape([[-.8,0],[.8,0],[.5,-1.1],[-.5,-1.1]],BRASS,.09);circ(0,-1.3,.22,BRASS2,.07);circ(0,.1,.2,INK,0)})]);
  for(const p of Q){p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=9*dt;p.t-=dt;L.push([p.x,p.z,()=>board(p.x,p.y,p.z,()=>circ(0,0,p.r,p.c,.04))])}Q=Q.filter(p=>p.t>0);
  L.sort((a,b)=>Math.hypot(b[0]-P.x,b[1]-P.z)-Math.hypot(a[0]-P.x,a[1]-P.z));for(const l of L)l[2]();
  const t=target();if(t&&!t.dead){const v=view(t.x,midY(t),t.z);if(v[2]>.4){const p=scr(v),r=(t.boss?1.9:.9)*F/v[2]*.75;g.strokeStyle='#fff';g.lineWidth=3;for(let i=0;i<4;i++){g.beginPath();g.arc(p[0],p[1],r,i*TAU/4+.5,i*TAU/4+1.07);g.stroke()}}}
  else circ(W/2,H*.48,3,'#fff',0);
  weapon(P,T);radar(P,E);
  if(P.shield){g.strokeStyle='#69d2c4aa';g.lineWidth=8;g.strokeRect(4,4,W-8,H-8)}
  if(slowT>0||(boss&&boss.tempo<1)){g.fillStyle='#69d2c422';g.fillRect(0,0,W,H)}if(boss&&boss.tempo>1){g.fillStyle='#ff6a2a22';g.fillRect(0,0,W,H)}
  if(P.inv>0&&shake>0){g.fillStyle=`rgba(233,69,47,${shake*.5})`;g.fillRect(0,0,W,H)}
}
const HEART='<svg viewBox="0 0 32 32"><path d="M16 28C2 18 3 5 11 5c3 0 5 3 5 5 0-2 2-5 5-5 8 0 9 13-5 23z" fill="F" stroke="#12171a" stroke-width="3"/></svg>';
const last={};const put=(k,v,f)=>{if(last[k]!==v){last[k]=v;f(v)}};
function hud(){put('h',P.hp+'/'+P.max,()=>$('hearts').innerHTML=Array.from({length:P.max},(_,i)=>HEART.replace('"F"',i<P.hp?'"#e9452f"':'"#38474a"')).join(''));
  put('d',P.cd.map(c=>Math.round(clamp(1-c/(P.has.blink?1.3:.95),0,1)*20)).join(),v=>$('dash').innerHTML=v.split(',').map(x=>`<i><b style="width:${x*5}%"></b></i>`).join(''));
  put('n',boss?'השען':'שלב '+(Math.min(lvl,5)+1)+' מתוך 6',v=>$('bname').textContent=v);put('f',boss?Math.max(0,boss.hp/boss.max*100):Math.min(100,kills/NEED[Math.min(lvl,5)]*100),v=>$('bfill').style.width=v+'%')}
let prev=0;
function tick(dt){if(mode==='pause')return;T+=dt;if(msgT>0&&(msgT-=dt)<=0)$('msg').style.opacity=0;if(mode==='map')mapStep(dt);
  if(mode==='arena'||mode==='boss'){step(dt);music();if(mode==='arena'&&sceneT<9&&!lvl){$('tip').style.display='block';$('tip').style.bottom='24%';$('tip').innerHTML='<kbd>↑</kbd><kbd>↓</kbd> הליכה <kbd>→</kbd><kbd>←</kbd> סיבוב <kbd>רווח</kbd> ירי <kbd>Shift</kbd> התחמקות'}else if(mode==='boss'&&sceneT<6){$('tip').style.display='block';$('tip').style.bottom='24%';$('tip').innerHTML='המבט נעול על השען. <kbd>→</kbd><kbd>←</kbd> מקיפים אותו, <kbd>Shift</kbd> עובר דרך התקפות'}else if(mode==='arena'||mode==='boss')$('tip').style.display='none';$('tip').dataset.s=''}}
function frame(n){const dt=Math.min(.034,(n-prev)/1000||0);prev=n;tick(dt);draw(mode==='pause'?0:dt);if(P)hud();requestAnimationFrame(frame)}
show('title');requestAnimationFrame(frame);
// for automated play-testing
window.game={K,save,toBoss,toArena,toMap,pick,tick,dash,get s(){return{mode,P,E,S,Z,boss,lvl,kills,fightT}},ready(){pickAt=0}};
}
