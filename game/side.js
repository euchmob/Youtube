// "What you did not choose": side-view run and gun. World units: ground is y=0, up is positive, the screen is 16 x 9 units.
{
const $=i=>document.getElementById(i), rnd=(a,b)=>a+Math.random()*(b-a), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), sgn=v=>v<0?-1:1;
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches, PINK='#ff6fb0';
const KEY='notchosen-journey-v1', fresh=()=>({v:1,picks:[],done:{},coins:{},bonus:0,spent:0,shop:{},loop:0,won:false});
let save=fresh();
try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.v===1&&Array.isArray(s.picks)&&s.picks.every(p=>UPS[p.m]&&UPS[p.h]))save={...save,...s}}catch{}
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save))}catch{}};
const count=w=>{const o={};for(const p of save.picks)o[p[w]]=(o[p[w]]||0)+1;return o};
const shop=id=>save.shop[id]||0, wallet=()=>Object.values(save.coins).reduce((s,a)=>s+a.filter(Boolean).length,0)+save.bonus-save.spent;
// ---- sound ----
let ac,out,mute=false,beat=0,nextBeat=0;
function sound(){try{if(!ac){ac=new AudioContext();out=ac.createGain();out.gain.value=.35;out.connect(ac.destination)}if(ac.state==='suspended')ac.resume()}catch{}}
function tone(f0,f1,d,type='square',v=.2,at=0){if(!ac||mute)return;const t=ac.currentTime+at,o=ac.createOscillator(),k=ac.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+d);k.gain.setValueAtTime(v,t);k.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(k).connect(out);o.start(t);o.stop(t+d)}
let nb;function noise(d,v=.2,f=1200,at=0){if(!ac||mute)return;if(!nb){nb=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const a=nb.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
  const t=ac.currentTime+at,s=ac.createBufferSource(),b=ac.createBiquadFilter(),k=ac.createGain();s.buffer=nb;b.type='bandpass';b.frequency.value=f;k.gain.setValueAtTime(v,t);k.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(b).connect(k).connect(out);s.start(t,Math.random()*.5,d);}
const sfx={shot:()=>{tone(1500,900,.05,'triangle',.13);tone(420,150,.07,'square',.06)},coin:()=>{tone(988,988,.07,'square',.12);tone(1319,1319,.3,'square',.12,.07)},boom:()=>{tone(160,30,.35,'sine',.5);noise(.3,.45,500)},spring:()=>tone(180,900,.25,'triangle',.3),step:()=>noise(.03,.035,900),drop:()=>{for(let i=0;i<9;i++)tone(1900-i*20,1700,.09,'triangle',.22*(1-i*.08),.45+i*(.17-i*.012))},hit:()=>noise(.06,.18,2400),pop:()=>{noise(.18,.35,700);tone(300,90,.16,'triangle',.3)},hurt:()=>{tone(220,60,.35,'sawtooth',.3);noise(.2,.3,400)},dash:()=>noise(.2,.3,1500),warn:()=>{tone(880,880,.09,'square',.12);tone(880,880,.09,'square',.12,.14)},bell:()=>{tone(1100,1080,.9,'sine',.3);tone(2750,2700,.4,'sine',.1)},slam:()=>{tone(120,30,.5,'sine',.7);noise(.3,.5,250)},up:()=>[523,659,784,1046].forEach((f,i)=>tone(f,f,.16,'triangle',.25,i*.08)),guard:()=>tone(1800,1500,.08,'triangle',.12),jump:()=>tone(260,560,.13,'triangle',.2),parry:()=>{tone(700,1400,.12,'square',.14);tone(1400,2100,.2,'triangle',.25,.06)},super:()=>{tone(200,900,.9,'sawtooth',.2);noise(.9,.4,900)}};
const BASS=[45,48,52,54,52,48,45,43, 50,53,57,59,57,53,50,49], LEAD=[69,0,72,0,0,75,74,0,72,0,69,0,0,0,67,68];
const hz=n=>440*2**((n-69)/12);
function music(){ // tick-tock swing, speeds up and slows down with the clock
  if(!ac||mute||!['arena','boss'].includes(mode))return;const now=ac.currentTime;if(nextBeat<now-.3)nextBeat=now+.05;
  while(nextBeat<now+.12){const at=nextBeat-now,b=beat%16,half=mode==='boss'?.155:.19,key=mode==='boss'?0:[0,3,-2][ST?ST.r:0];tone(hz(BASS[b]+key),hz(BASS[b]+key),.17,'triangle',.34,at);noise(.03,b%2?.1:.2,b%2?5200:3600,at);
    const n=LEAD[(b+(beat>>4)*3)%16];if(n&&(mode==='boss'||(beat>>5)%2))tone(hz(n+key),hz(n+key),.13,'square',.05,at);if(b%4===2)noise(.08,.12,1800,at);
    nextBeat+=half*(b%2?.8:1.2)/(boss?boss.tempo:1);beat++}
}

// ---- state ----
let mode='title',P,E=[],S=[],Q=[],Z=[],FX=[],boss=null,ST=null,T=0,shake=0,slowT=0,fightT=0,ids=0,after=null,msgT=0,pickAt=0,sceneT=0,camX=8,ready=0,stop=0,check=0,got=[],arena=null,winT=0,shopI=0,shots=0,hits=0;
const zuz=Zuz(), mapZuz=Zuz(), K={};
const map={s:0,x:0,y:0,cx:0,cy:0,dir:1,moving:false,hero:()=>{mapZuz.draw({dir:map.dir,run:map.moving,has:count('m'),aim:map.moving?0:.5})}};
const show=id=>{for(const s of['title','pick','pause','end','shop'])$(s).classList.toggle('on',s===id);$('hud').style.display=['stage','boss','pause'].includes(mode)?'block':'none';$('tip').style.display='none';$('lists').style.display=mode==='pause'?'flex':'none';$('purse').style.display=mode==='map'||mode==='shop'?'block':'none';$('purse').innerHTML='<i class="coin"></i> '+wallet()};
const say=(s,d=1.6)=>{$('msg').textContent=s;$('msg').style.opacity=1;msgT=d};
const listOf=w=>{const c=count(w);return Object.keys(c).map(k=>UPS[k].n+(c[k]>1?' ×'+c[k]:'')).join(' · ')||'עוד כלום'};
const lists=()=>{$('mine').innerHTML='<b>שלך</b><br>'+listOf('m');$('his').innerHTML='<b>אצל השען</b><br>'+listOf('h')};
function hero(x){const h=count('m'),max=5+(h.hearts||0)+shop('hp');P={x,y:0,vx:0,vy:0,dir:1,ground:true,duck:false,hp:max,max,has:h,inv:0,fire:0,kick:0,dash:0,dd:1,cd:0,cd2:0,air:0,coy:0,buf:0,drop:0,parry:0,spin:0,sup:0,meter:shop('card'),shield:h.shield?1:0,shT:0,vamp:0,birdT:1,n:0,parries:0,supers:0,ax:1,ay:0,safe:x,stun:0,dead:0,hurtT:0,stepT:0};lists()}
const wipe=()=>{E=[];S=[];Q=[];Z=[];FX=[];boss=null;arena=null;slowT=shake=ready=stop=winT=0};
const openStop=()=>{let i=0;while(i<9&&save.done[i])i++;return i};
// ---- world map: the hero walks along the road ----
const RL=[0];PATH.forEach((p,i)=>{if(i)RL.push(RL[i-1]+Math.hypot(p[0]-PATH[i-1][0],p[1]-PATH[i-1][1]))});
const roadAt=s=>{let i=1;while(i<PATH.length-1&&RL[i]<s)i++;const u=clamp((s-RL[i-1])/(RL[i]-RL[i-1]),0,1),a=PATH[i-1],b=PATH[i];return[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,(b[0]-a[0])/(RL[i]-RL[i-1]),(b[1]-a[1])/(RL[i]-RL[i-1])]};
function toMap(at){mode='map';wipe();ST=null;for(const k in K)K[k]=0;if(at!==undefined)map.s=at<0?0:RL[STOPS[at]];const p=roadAt(map.s);map.x=p[0];map.y=p[1];map.cx=p[0];map.cy=p[1];show()}
const stopNear=()=>STOPS.findIndex(p=>Math.abs(RL[p]-map.s)<34);
function enter(){if(map.s<40)return toShop();const i=stopNear();if(i<0||i>openStop())return;sfx.parry();i===9?toBoss():toStage(i)}
function mapStep(dt){const x=(K.ArrowRight?1:0)-(K.ArrowLeft?1:0),y=(K.ArrowDown?1:0)-(K.ArrowUp?1:0),p=roadAt(map.s+(x||y)*.01);let v=x*p[2]+y*p[3];if(x||y){if(Math.abs(v)<.12)v=x||0;v=sgn(v)}else v=0;
  const lim=RL[STOPS[openStop()]],o=map.s;map.s=clamp(map.s+v*230*dt,0,lim);map.moving=map.s!==o;if(v)map.dir=sgn(v*(p[2]||1));const q=roadAt(map.s);map.x=q[0];map.y=q[1];const k=1-Math.exp(-dt*4);map.cx+=(map.x+map.dir*60-map.cx)*k;map.cy+=(map.y-40-map.cy)*k;mapZuz.step(dt,{dir:map.dir,run:map.moving,vx:map.moving?6:0,has:{},aim:map.moving?0:.5});
  const i=stopNear();let s='<kbd>A</kbd><kbd>D</kbd> ללכת בשביל';if(map.s<40)s='<kbd>רווח</kbd> להיכנס הביתה, לחנות';else if(i===9)s=save.won?'<kbd>רווח</kbd> להילחם שוב בשען &nbsp; <kbd>N</kbd> מסע חדש, קשה יותר':'<kbd>רווח</kbd> להילחם בשען';else if(i>=0){const d=save.done[i],c=save.coins[key(i)]||[];s=`<b>${i+1}. ${STAGES[i].n}</b> &nbsp; ${[0,1,2].map(j=>`<i class="coin ${c[j]?'':'no'}"></i>`).join('')} ${d?'ציון '+d.g:''}<br><kbd>רווח</kbd> להיכנס`}tip(s,'4%')}
const key=i=>save.loop+'-'+i;
function tip(s,b){const t=$('tip');if(!s){t.style.display='none';return}if(t.dataset.s!==s){t.innerHTML=s;t.dataset.s=s}t.style.bottom=b;t.style.display='block'}
// ---- shop at home ----
function toShop(){mode='shop';shopI=0;show('shop');drawShop()}
function drawShop(){$('goods').innerHTML=SHOP.map((o,i)=>{const n=shop(o.id),c=o.cost[n];return`<button class="good ${i===shopI?'cur':''}" id="good${i}"><b>${o.n}</b><span>${o.d}</span><span class="pips">${o.cost.map((_,j)=>`<i class="${j<n?'f':''}"></i>`).join('')}</span><em>${c?`<i class="coin"></i> ${c}`:'מלא'}</em></button>`}).join('');$('purse').innerHTML='<i class="coin"></i> '+wallet();$('smine').textContent='שלך: '+listOf('m');$('shis').textContent='אצל השען: '+listOf('h')}
function buy(){const o=SHOP[shopI],c=o.cost[shop(o.id)];if(c&&wallet()>=c){save.spent+=c;save.shop[o.id]=shop(o.id)+1;store();sfx.coin()}else sfx.guard();drawShop()}
$('goods').addEventListener('click',e=>{const b=e.target.closest('.good');if(b){shopI=+b.id.slice(4);buy()}});
// ---- entering and leaving fights ----
function spawnAll(){E=[];ST.foes.forEach(([t,x,y])=>{if(x>check+1)add(t,x,y,true)});ST.plats.forEach(p=>{p.fall=0;p.y=p.y0;p.x=p.x0});ST.arenas.forEach(a=>{if(a.n!==99)a.n=-1})}
function toStage(i,keep){wipe();if(!keep){ST=buildStage(i);check=0;got=(save.coins[key(i)]||[false,false,false]).slice();fightT=0;hits=0;P=null}const o=P;hero(check?check+1:2.5);if(o){P.parries=o.parries;P.supers=o.supers}camX=P.x+4;spawnAll();mode='stage';sceneT=0;show();say(check?'ממשיכים!':STAGES[i].n,1.8)}
function toBoss(){wipe();ST=null;hero(3);camX=8;const h=count('h'),max=Math.round(330*(1+.1*(h.hearts||0))*(1+.2*save.loop));hits=0;
  boss={boss:true,id:++ids,x:13.2,y:0,dir:-1,r:1.6,hp:max,max,has:h,hit:0,phase:1,st:'idle',t:1,pose:'',n:0,last:'',guard:0,gT:9,zT:6,bT:7,tempo:1,tT:0,hands:null,pend:null,dead:0,k:0};
  E=[boss];mode='boss';sceneT=fightT=0;ready=2.2;show();say('מוכנים?',1.3);sfx.bell()}
function grade(par){const s=(fightT<par?3:fightT<par*1.5?2:1)+Math.max(0,4-hits)+Math.min(2,P.parries)+(P.supers?1:0);return s>=9?'A+':s>=7?'A':s>=5?'B':s>=3?'C':'D'}
const ORDER=['D','C','B','A','A+'];
function finish(win){const wasBoss=!!boss;mode='end';show('end');const pct=boss?clamp(boss.hp/boss.max,0,1):0,prog=wasBoss?1-pct:clamp(P.x/(ST?ST.len:1),0,1);$('track').style.display=win?'none':'block';$('track').firstElementChild.style.width=prog*100+'%';pickAt=performance.now()+700;$('endlist').innerHTML='';
  const row=(a,b)=>`<div><span>${a}</span><b>${b}</b></div>`;
  if(win){const gr=grade(wasBoss?110:100),i=wasBoss?9:ST.i,old=save.done[i],first=!old;let extra=0;if((gr[0]==='A')&&!(old&&old.g[0]==='A')){extra=wasBoss?3:1;save.bonus+=extra}
    if(!old||ORDER.indexOf(gr)>ORDER.indexOf(old.g))save.done[i]={g:gr,t:Math.round(fightT)};if(wasBoss)save.won=true;else save.coins[key(i)]=got;store();sfx.up();
    $('eh').textContent=wasBoss?'נוקאאוט!':'השלב הושלם!';$('ep').innerHTML=`<span id="grade">${gr}</span>`;$('endlist').innerHTML=row('זמן',Math.floor(fightT/60)+':'+String(Math.round(fightT%60)).padStart(2,'0'))+row('פגיעות שחטפת',hits)+row('פארי',P.parries)+row('מכות־על',P.supers)+(wasBoss?'':row('מטבעות נסתרים',got.filter(Boolean).length+' מתוך 3'))+(extra?row('בונוס על ציון A',`<i class="coin"></i> ${extra}`):'');
    const ask=!wasBoss&&first&&save.picks.length<=i;$('ek').innerHTML=ask?'<kbd>רווח</kbd> לבחור שיפור':'<kbd>רווח</kbd> חזרה למפה';after=ask?()=>levelUp(i):()=>toMap(i)}
  else{$('eh').textContent='נגמר הזמן';$('ep').textContent=wasBoss?`הורדת לשען ${Math.round((1-pct)*100)}% מהחיים`:check?'ממשיכים מנקודת השמירה':'זה הסתובב ונפל. עוד פעם?';$('ek').innerHTML='<kbd>רווח</kbd> עוד סיבוב &nbsp; <kbd>Q</kbd> חזרה למפה';const i=ST&&ST.i;after=wasBoss?toBoss:()=>toStage(i,true)}}
let pickI=0;
function levelUp(i){mode='pick';pickI=i;pickAt=performance.now()+450;const m=count('m'),h=count('h');
  $('cards').innerHTML=PAIR_SEQ[i].map((k,j)=>{const o=PAIR_SEQ[i][1-j],r=(m[k]||0)+1;return`<button class="card" id="card${j+1}"><div><kbd>${j+1}</kbd><h3>${UPS[k].n}</h3><small>דרגה ${r}</small><p>${UPS[k].me(Math.min(3,r))}</p></div><div class="bad">השען יקבל: ${UPS[o].n}${h[o]?' ×'+(h[o]+1):''}<br>${UPS[o].boss}</div></button>`}).join('');show('pick')}
function pick(j){if(mode!=='pick'||performance.now()<pickAt)return;save.picks.push({m:PAIR_SEQ[pickI][j],h:PAIR_SEQ[pickI][1-j]});store();sfx.up();toMap(pickI)}
$('cards').addEventListener('click',e=>{const b=e.target.closest('.card');if(b)pick(+b.id.slice(4)-1)});
function newLoop(){save.loop++;save.done={};save.picks=[];save.won=false;store();toMap(-1);say('מסע '+(save.loop+1),2)}
let back='stage';
const pause=()=>{if(mode==='stage'||mode==='boss'){back=mode;mode='pause';lists();show('pause')}};
const resume=()=>{mode=back;show()};
const leave=()=>toMap(ST?ST.i:9);
function start(){sound();if(mode==='title')toMap(openStop()?openStop():-1)}
const ALIAS={KeyW:'ArrowUp',KeyA:'ArrowLeft',KeyS:'ArrowDown',KeyD:'ArrowRight'};
addEventListener('keydown',e=>{const c=e.code,m=ALIAS[c]||c;if(e.metaKey||e.ctrlKey)return;if(/^Arrow|Space|Tab/.test(c))e.preventDefault();sound();if(e.repeat)return;K[m]=1;
  if(c==='KeyM'){mute=!mute;say(mute?'שקט':'מוזיקה',.7)}
  const go=c==='Space'||c==='Enter';
  if(mode==='title'){if(go)start()}
  else if(mode==='map'){if(go)enter();if(c==='KeyN'&&save.won&&stopNear()===9)newLoop()}
  else if(mode==='shop'){if(m==='ArrowDown'){shopI=(shopI+1)%SHOP.length;drawShop();sfx.step()}if(m==='ArrowUp'){shopI=(shopI+SHOP.length-1)%SHOP.length;drawShop();sfx.step()}if(go)buy();if(c==='KeyQ'||c==='Escape')toMap()}
  else if(mode==='pick'){if(c==='Digit1'||c==='Numpad1')pick(0);if(c==='Digit2'||c==='Numpad2')pick(1)}
  else if(mode==='pause'){if(go||c==='Escape'||c==='KeyP')resume();if(c==='KeyQ')leave()}
  else if(mode==='end'){if(performance.now()>pickAt){if(go)after();else if(c==='KeyQ'&&$('track').style.display==='block')leave()}}
  else{if(c==='Escape'||c==='KeyP')pause();if(c==='Space')jump();if(/Shift|KeyK/.test(c))dash();if(c==='KeyI')superHit()}});
addEventListener('keyup',e=>{K[ALIAS[e.code]||e.code]=0});
addEventListener('blur',()=>{for(const k in K)K[k]=0;pause()});
cv.addEventListener('click',start);$('title').addEventListener('click',start);

// ---- effects ----
function puff(x,y,c,n=8,s=4){if(Q.length>120)Q.splice(0,Q.length-120);for(let i=0;i<n;i++)Q.push({x,y,vx:rnd(-s,s),vy:rnd(-s*.3,s),r:rnd(.05,.16),c,t:rnd(.25,.5),a:rnd(0,6)})}
const fx=(k,x,y,o={})=>{if(FX.length>90)FX.shift();FX.push({k,x,y,t:0,T:.3,a:rnd(0,6),r:.5,c:'#fff',vx:0,vy:0,...o})};
const dust=(x,y,n=3,s=1.6)=>{for(let i=0;i<n;i++)fx('smoke',x+rnd(-.2,.2),y+.1,{T:rnd(.3,.5),r:rnd(.14,.26),vx:rnd(-s,s),vy:rnd(.2,1)})};
function drawFX(dt){for(const f of FX){f.t+=dt;f.x+=f.vx*dt;f.y+=f.vy*dt;const u=clamp(f.t/f.T,0,1);if(u<1)at(f.x,f.y,()=>{
  if(f.k==='smoke'){const r=f.r*(.6+u*.9);circ(0,0,r,BONE,.045*(1-u));if(u>.35){g.save();g.beginPath();g.arc(0,0,r+.03,0,TAU);g.clip();g.globalCompositeOperation='source-over';circ(r*.4,r*-.4,r*(u-.35)*1.7,'#d8c9a4',0);g.restore()}}
  else if(f.k==='ring'){g.globalAlpha=1-u;g.beginPath();g.arc(0,0,f.r*(.3+Math.sqrt(u)),0,TAU);g.strokeStyle=f.c;g.lineWidth=.13*(1-u)+.02;g.stroke();g.globalAlpha=1}
  else if(f.k==='star'){g.rotate(f.a);const r=f.r*Math.sin(Math.min(1,u*1.6+.25)*Math.PI*.75)*(1-u*.4);star(r,r*.45,f.n||8,f.c,.045);star(r*.55,r*.26,f.n||8,'#fff',0)}
  else if(f.k==='muzzle'){g.rotate(-f.a);g.globalAlpha=1-u*u;shape([[0,-.07],[.2,-.2],[.17,-.07],[.55*(1-u*.3),0],[.17,.07],[.2,.2],[0,.07]],f.c,.04);oval(.13,0,.13,.055,'#fff',0);g.globalAlpha=1}
  else if(f.k==='heart')heart(0,0,f.r*(1-u*.3),RED,.03);
  else if(f.k==='text'){g.scale(1,1);g.font='700 .62px Karantina,Impact';g.textAlign='center';g.globalAlpha=1-u*u;g.lineWidth=.12;g.strokeStyle=INK;g.strokeText(f.s,0,0);g.fillStyle=f.c;g.fillText(f.s,0,0);g.globalAlpha=1}
  else if(f.k==='clock'){g.globalAlpha=(1-u)*.6;const r=f.r*(.4+u);g.beginPath();g.arc(0,0,r,0,TAU);g.strokeStyle='#d6fff6';g.lineWidth=.08;g.stroke();for(let i=0;i<12;i++){const a=i/12*TAU;line([[Math.cos(a)*r*.85,Math.sin(a)*r*.85],[Math.cos(a)*r*.95,Math.sin(a)*r*.95]],'#d6fff6',.05)}line([[0,0],[Math.cos(-u*4)*r*.6,Math.sin(-u*4)*r*.6]],'#d6fff6',.07);g.globalAlpha=1}
  else if(f.k==='ghost'){g.globalAlpha=(1-u)*.4;oval(0,-.75,.36,.62,'#ffe39a',0);circ(.05,-1.15,.44,'#ffe39a',0);g.globalAlpha=1}
  else if(f.k==='boom'){const r=f.r*(.5+Math.sqrt(u)*.7);g.rotate(f.a);g.globalAlpha=1-u*u;for(const[c,m]of[[INK,1.08],['#ff7a3c',1],['#ffd84a',.7],['#fff6cf',.36]]){g.beginPath();puffP(0,0,r*m*.8,r*m*.8,9)(g);g.fillStyle=c;g.fill()}g.globalAlpha=1}
})}FX=FX.filter(f=>f.t<f.T)}
const star=(R0,r,n,c,w)=>{const p=[];for(let i=0;i<n*2;i++){const a=i/n*Math.PI,q=i%2?r:R0;p.push([Math.cos(a)*q,Math.sin(a)*q])}shape(p,c,w)};

// ---- player ----
const plats=()=>boss||!ST?BP:ST.plats, BP=[{x:5,y:2.4,w:1.15},{x:11,y:2.4,w:1.15}];
const overPit=x=>!!ST&&ST.pits.some(p=>x>p[0]&&x<p[1]);
const tall=()=>P.duck?.85:1.5, body=()=>P.y+tall()/2;
function jump(){if(ready>1||P.sup>0||P.dead||winT||P.stun>0)return;if(P.ground&&P.duck&&P.y>.1&&P.on){P.drop=.2;P.ground=false;P.y-=.05;return}if(P.ground||P.coy>0)leapUp(15.5);else{P.buf=.12;if(P.parry<=0){P.parry=.26+.06*shop('parry');P.spin=.35}}}
function leapUp(v){P.vy=v;P.ground=false;P.coy=0;P.buf=0;P.cut=1;sfx.jump();dust(P.x,P.y,2,1.4)}
function dash(){if(P.dash>0||P.sup>0||P.dead||winT||P.stun>0)return;const two=P.has.blink;if(P.cd>0||(!P.ground&&P.air>=1)){if(!two||P.cd2>0)return;P.cd2=[5,3.5,2.5][two-1];fx('star',P.x,P.y+.8,{c:'#d6fff6',r:.9,T:.25});for(let i=0;i<4;i++)fx('smoke',P.x,P.y+.3+i*.35,{r:.2,vx:rnd(-2,2)})}else P.cd=.55;
  const x=(K.ArrowRight?1:0)-(K.ArrowLeft?1:0);P.dd=x||P.dir;P.dir=P.dd;P.dash=.2;P.inv=Math.max(P.inv,.3);P.vy=0;if(!P.ground)P.air++;if(P.has.slow){slowT=[.5,.75,1][P.has.slow-1];fx('clock',P.x,P.y+.8,{r:2.6,T:.6})}sfx.dash();dust(P.x-P.dd*.3,P.y,3,1)}
function superHit(){if(P.meter<5||P.sup>0||ready>0||P.dead||winT)return;P.meter=0;P.sup=1.2;P.inv=1.7;P.supers++;P.ax=P.dir;P.ay=0;sfx.super();shake=.4}
const charge=d=>{const b=Math.floor(P.meter);P.meter=Math.min(5,P.meter+d*(1+.1*shop('meter')));if(P.meter>=5&&b<5){say('מכת־על מוכנה: I',1);sfx.up()}};
const dmg=()=>(1+.1*(P.has.giant||0))*(1+.04*shop('dmg'));
function shoot(bird){const h=P.has;let ax=P.ax,ay=P.ay,x=P.x+ax*.85+P.dir*.52*Math.max(0,ay)**2,y=P.y+(P.duck?.52:.78)+ay*.85;
  if(bird){x=P.x-P.dir*.8;y=P.y+1.9;const t=E.filter(e=>!e.dead&&!e.asleep&&Math.abs(e.x-x)<10).sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x))[0];if(!t)return;const a=Math.atan2(mid(t)-y,t.x-x);S.push({me:1,k:'feather',x,y,vx:Math.cos(a)*17,vy:Math.sin(a)*17,r:.14,dmg:.8*dmg(),t:.95,tr:[]});sfx.step();return}
  P.n++;const a=Math.atan2(ay,ax),bomb=h.boom&&P.n%[7,5,4][Math.min(3,h.boom)-1]===0,tri=!bomb&&h.triple&&P.n%[5,4,3][Math.min(3,h.triple)-1]===0;
  for(const o of tri?[-.15,0,.15]:[0])S.push({me:1,k:bomb?'bomb':o?'silver':'coin',x,y,vx:Math.cos(a+o)*19,vy:Math.sin(a+o)*19,r:.17*(1+.14*(h.giant||0))*(bomb?1.35:1),dmg:dmg()*(bomb?1.3:o?.6:1),t:.85,tr:[],sp:rnd(0,6)});
  fx('muzzle',x-ax*.1,y-ay*.1,{a:a,T:.09,c:bomb?'#ff7a3c':tri?'#d6fff6':'#ffd84a'});if(tri||bomb)fx('ring',x,y,{r:.5,T:.2,c:bomb?'#ff7a3c':'#d6fff6'})}
const mid=e=>e.boss?e.y+2.35:e.y+.6;
const heal=(x,y)=>{if(P.hp<P.max){P.hp++;sfx.up();for(let i=0;i<4;i++)fx('heart',P.x+rnd(-.5,.5),P.y+1+rnd(0,.6),{r:.16,T:.7,vy:1.6})}};
function strike(e,d){if(e.dead)return;if(e.guard>0){sfx.guard();return}e.hp-=d;e.hit=.06;e.sq=.25;sfx.hit();if(P.sup<=0)charge(d/(e.boss?32:14));if(P.has.vamp&&(P.vamp+=d)>=[90,70,55][Math.min(3,P.has.vamp)-1]){P.vamp=0;fx('heart',e.x,mid(e),{r:.3,T:.6,vx:(P.x-e.x)*1.5,vy:(P.y-mid(e)+1)*1.5});heal()}
  if(e.hp<=0){if(e.boss){e.dead=2.6;S=[];E=[e];Z=[];e.hands=e.pend=null;stop=.3;say('נוקאאוט!',2.4);sfx.slam();sfx.bell()}else if(e.type==='bomb'){e.wind=.01;e.hp=1;e.dead=0;e.guard=1}else kill(e)}}
function kill(e){e.dead=1;fx('boom',e.x,mid(e),{r:.75,T:.28});puff(e.x,mid(e),e.type==='bird'?TEAL:BRASS,7);for(let i=0;i<2;i++)fx('smoke',e.x,mid(e),{r:.3,T:.5,vx:rnd(-1.5,1.5),vy:rnd(.5,2)});sfx.pop();shake=Math.max(shake,.12)}
function hurt(){if(P.inv>0||P.dead||winT||(boss&&boss.dead)||mode==='end')return false;if(P.shield){P.shield=0;P.shT=[24,18,13][Math.min(3,P.has.shield)-1];P.inv=.8;sfx.guard();shake=.3;fx('ring',P.x,P.y+.8,{r:1.6,T:.35,c:TEAL});puff(P.x,P.y+.8,TEAL,10,5);say('הבועה ספגה!',.7);return true}
  P.hp--;hits++;P.inv=1.5;P.hurtT=.35;P.vy=P.dash>0?0:6;P.ground=false;P.dash=0;shake=.6;stop=.09;sfx.hurt();fx('star',P.x,body(),{c:RED,r:1.1,T:.25});if(boss&&boss.has.vamp){boss.hp=Math.min(boss.max,boss.hp+boss.max*.012*boss.has.vamp);fx('heart',boss.x,3,{r:.35,T:.7,vy:1})}if(P.hp<=0){P.dead=1.9;P.vx=0;say('',.1);sfx.drop();fx('boom',P.x,P.y+.7,{r:1.1,T:.35});dust(P.x,P.y+.5,6,3)}return true}
function touch(o,x,y,r){const h=tall(),dx=Math.max(0,Math.abs(x-P.x)-.24),dy=Math.max(0,y-(P.y+h-.12),P.y+.1-y);const pr=o&&o.pink&&P.parry>0?.45+.12*shop('parry'):0;if(dx*dx+dy*dy>(r+pr)**2)return false;
  if(pr){P.vy=13.5;P.parry=0;P.spin=.4;P.air=0;P.parries++;P.inv=Math.max(P.inv,.35);stop=.1;charge(1);sfx.parry();fx('star',x,y,{c:PINK,r:1.2,T:.3,n:10});fx('ring',x,y,{c:'#fff',r:1.4,T:.35});fx('text',P.x,P.y+2.1,{s:'פארי!',c:PINK,T:.6,vy:1.2});o.t=-9;return true}
  if(hurt()){if(o&&o.vx!==undefined&&!o.type)o.t=-9;return true}return false}

// ---- enemies ----
const HPS={screw:3,cog:4,bird:2,bomb:3,lob:5};
function add(type,x,y=0,asleep){const d=(ST?ST.i*.3:2)+save.loop*2;E.push({type,x,y:type==='bird'?3.1:y,y0:3.1,vy:0,r:.6,hp:HPS[type]+d,id:++ids,hit:0,wind:0,dash:0,dir:-1,t:rnd(.6,1.6),asleep,sq:0})}
const foe=(x,y,vx,vy,o={})=>S.push({x,y,vx,vy,r:.4,t:6,...o});
function enemy(e,dt){if(e.asleep){if(e.x-P.x>9.8)return;e.asleep=0}
  const dx=P.x-e.x,fast=1+save.loop*.12;e.t-=dt;if(e.type==='bird'){const lim=arena?clamp(e.x,arena.x0+1,arena.x1-1):e.x;e.x=lim+(clamp(dx-sgn(dx)*3.2,-1,1)*1.7)*dt;e.y=e.y0+Math.sin(T*3+e.id)*.4;if(e.wind>0){e.wind-=dt;if(e.wind<=0){const a=Math.atan2(body()-e.y-.4,dx);e.eggs=(e.eggs||0)+1;foe(e.x,e.y+.4,Math.cos(a)*5.2*fast,Math.sin(a)*5.2*fast,{r:.22,egg:1,pink:e.eggs%2});e.sq=-.3}}else if(e.t<0&&Math.abs(dx)<9){e.wind=.5;e.t=rnd(2.3,3.3)}}
  else{let v=0;const floor=plats().reduce((m,p)=>Math.abs(e.x-p.x)<p.w&&e.y>=p.y-.05?Math.max(m,p.y):m,overPit(e.x)?-9:0);
    if(e.type==='screw'){if(e.y<=floor+.01&&e.t<0){e.vy=6.5;e.t=.8;e.dir=sgn(dx);e.sq=-.35}v=e.y>floor+.02?2.7*e.dir*fast:0}
    else if(e.type==='cog'){if(e.dash>0){e.dash-=dt;v=8*e.dir*fast}else if(e.wind>0){e.wind-=dt;if(e.wind<=0){e.dash=.95;e.dir=sgn(dx);dust(e.x,e.y,3)}}else{v=1.2*sgn(dx);if(e.t<0&&Math.abs(dx)<8){e.wind=.72;e.t=rnd(2.5,3.4)}}}
    else if(e.type==='bomb'){if(e.wind>0){e.wind-=dt;if(e.wind<=0){e.guard=0;kill(e);fx('boom',e.x,e.y+.6,{r:2,T:.4});sfx.boom();shake=.4;if(Math.hypot(P.x-e.x,body()-e.y-.6)<1.75)hurt();for(const o of E)if(o!==e&&!o.dead&&Math.hypot(o.x-e.x,o.y-e.y)<1.8)strike(o,5);return}}else{v=3*sgn(dx)*fast;e.dir=sgn(dx);if(Math.abs(dx)<1.5&&Math.abs(P.y-e.y)<1.8){e.wind=.75;sfx.warn()}}}
    else{e.dir=sgn(dx);if(e.wind>0){e.wind-=dt;if(e.wind<=0){e.n=(e.n||0)+1;const f=1.05;foe(e.x,e.y+1.1,clamp(dx/f,-6.5,6.5),7.2,{gr:13.5,r:.26,egg:1,ink:1,pink:e.n%3===0});e.sq=.35;sfx.jump()}}else if(e.t<0&&Math.abs(dx)<9){e.wind=.5;e.t=rnd(1.9,2.6)/fast}}
    const nx=e.x+v*dt;if(!(e.y<1.6&&!overPit(e.x)&&overPit(nx+sgn(v)*1.6))&&!(arena&&(nx<arena.x0+.4||nx>arena.x1-.4)))e.x=nx;const oy=e.y;e.vy-=22*dt;e.y+=e.vy*dt;if(e.y<floor){if(oy>floor+.05){e.sq=.3;if(e.type==='screw')dust(e.x,floor,1)}e.y=floor;e.vy=0}if(e.y<-3)e.dead=1}
  if(e.x<P.x-15)e.dead=1;if(!e.dead&&!(e.type==='bomb'&&e.wind>0))touch(null,e.x,mid(e),.42)}

// ---- the Watchmaker (b.has holds ranks) ----
function leap(b,x,y,d,hi){b.lx=b.x;b.ly=b.y;b.tx=x;b.ty=y;b.ld=b.lt=d;b.hi=hi}
function bossStep(b,dt){
  const h=b.has,R0=k=>Math.min(3,h[k]||0),quick=.91**R0('rapid')*.95**save.loop,sp=1+.07*R0('speed')+.06*save.loop;
  const p=b.hp/b.max>.66?1:b.hp/b.max>.33?2:3;if(p>b.phase){b.phase=p;say(p===2?'טיק... טוק...':'שתים עשרה בדיוק!',1.8);sfx.bell();shake=.4}
  if(b.guard>0)b.guard-=dt;else if(h.shield&&(b.gT-=dt)<0){b.guard=1.6;b.gT=[15,12,9][R0('shield')-1];sfx.guard()}
  if(h.slow&&(b.zT-=dt)<0){b.zT=[13,10,8][R0('slow')-1];Z.push({kind:'slow',x:clamp(P.x+rnd(-2,2),2,14),r:1.4,t:8,w:.8})}
  if(h.bird&&(b.bT-=dt)<0){b.bT=[19,15,12][R0('bird')-1];if(E.length<1+R0('bird')){add('bird',b.x);E[E.length-1].y0=rnd(3.6,4.8)}}
  touch(null,b.x,mid(b),1.45);if(P.dead)return;
  if(b.lt>0){b.lt-=dt;const k=1-Math.max(0,b.lt)/b.ld;b.x=b.lx+(b.tx-b.lx)*k;b.y=b.ly+(b.ty-b.ly)*k+Math.sin(k*Math.PI)*b.hi;if(b.lt>0)return;b.y=b.ty}
  if(b.st!=='hands')b.dir=sgn(P.x-b.x);b.t-=dt;const home=b.x>8?13.2:2.8;
  const rest=()=>{b.st='idle';b.pose='';b.t=(b.phase>2?1:1.5)*quick;if(b.y>0)leap(b,P.x>8?2.8:13.2,0,.7,1)};
  if(b.st==='idle'){b.pose='';b.x+=clamp(home-b.x,-1,1)*3*sp*dt;
    if(b.t<0){const l=['cogs','bells','slam',...(b.phase>1?['hands']:[]),...(b.phase>2?['pend','pend']:[])].filter(k=>k!==b.last);let n=l[Math.floor(Math.random()*l.length)];if(b.phase===2&&!b.s2){n='hands';b.s2=1}if(b.phase===3&&!b.s3){n='pend';b.s3=1}b.st=b.last=n;b.k=0;
      if(Math.random()<.34*R0('blink')&&(n==='cogs'||n==='bells')&&Math.abs(P.x-(16-b.x))>4){for(let i=0;i<8;i++)fx('smoke',b.x+rnd(-1.4,1.4),rnd(.5,4),{r:.6,T:.5});b.x=16-b.x;b.dir*=-1;for(let i=0;i<8;i++)fx('smoke',b.x+rnd(-1.4,1.4),rnd(.5,4),{r:.6,T:.5});sfx.dash()}
      if(n==='cogs'){b.pose='throw';b.n=3+b.phase;b.t=.75;sfx.warn()}
      if(n==='bells'){b.pose='throw';b.n=4+b.phase;b.t=.5;sfx.bell()}
      if(n==='slam'){b.n=1+b.phase;b.t=.45;b.pose='jump';sfx.warn()}
      if(n==='pend'){b.pose='throw';b.t=8;b.pend={t:-1.1,s:b.x>8?-1:1};sfx.warn();say('המטוטלת!',1)}
      if(n==='hands'){leap(b,8,1.9,.8,1.5);b.pose='arms';b.hands={a:Math.PI/2,n:R0('triple')>1?3:2,dir:Math.random()<.5?1:-1,live:0,w:1.2};sfx.warn();say('מחוגים!',1)}}}
  else if(b.st==='cogs'){if(b.t<0){if(b.n--<=0)return rest();b.t=.82*quick;b.k++;const hi=Math.random()<.4,v=h.homing?7:7.8,r=.42*(1+.15*R0('giant')),o={r,home:.4*R0('homing'),boom:R0('boom'),pink:b.k%3===0,t:4.5},x=b.x+b.dir*1.9;foe(x,hi?1.75+(r-.42):Math.max(r,.5),b.dir*v,0,o);for(let i=0;i<R0('triple');i++)foe(x,2,b.dir*v*.9,2.6+i*1.8,{...o,pink:0,home:0});sfx.dash()}}
  else if(b.st==='bells'){if(b.t<0){if(b.n--<=0)return rest();b.t=.56*quick;b.k++;Z.push({kind:'drop',x:clamp(P.x+(Math.random()<.5?sgn(P.vx||P.dir)*(P.vx?2.4:0):rnd(-1.5,1.5)),.8,15.2),r:.7*(1+.15*R0('giant')),t:.95,w:.95,pink:b.k%4===0})}}
  else if(b.st==='slam'){if(!b.k&&b.t<0){b.k=1;b.n--;leap(b,b.n>0?clamp(P.x,3,13):(b.x>8?2.8:13.2),0,.9/sp,4.6);sfx.jump()}else if(b.k&&b.lt<=0){b.k=0;b.t=.65*quick;sfx.slam();shake=.5;dust(b.x-1,0,4,4);dust(b.x+1,0,4,4);for(const s of[-1,1])Z.push({kind:'wave',x:b.x+s*1.2,v:s*7.5,t:3});if(b.n<=0)return rest()}}
  else if(b.st==='pend'){const q=b.pend;if(!q)return rest();q.t+=dt*sp;if(q.t>0){const a=q.s*Math.cos(q.t*1.75)*1.02;q.x=8+Math.sin(a)*8.5;q.y=9.6-Math.cos(a)*8.5;touch(null,q.x,q.y,.72);if(P.dead)return}if(q.t>1.795*3){b.pend=null;rest()}}
  else if(b.st==='hands'){const q=b.hands;if(!q)return rest();q.w-=dt;if(q.w<0&&!q.live){q.live=1;b.t=b.phase>2?6.5:5;q.flip=b.phase>2?3:99;sfx.slam()}
    if(q.live){q.flip-=dt;let v=.8*sp;if(q.flip<.6&&q.flip>0)v=.08;if(q.flip<0){q.dir*=-1;q.flip=99;sfx.warn()}q.a+=q.dir*v*dt;const dx=P.x-b.x,dy=body()-mid(b);for(let i=0;i<q.n;i++){const a=q.a+i*TAU/q.n,al=dx*Math.cos(a)+dy*Math.sin(a),off=Math.abs(dy*Math.cos(a)-dx*Math.sin(a));if(al>1&&al<9.4&&off<.42)hurt()}if(P.dead)return;if(b.t<0){b.hands=null;rest()}}}
}
const swing=(h,t)=>{const a=Math.sin(t*1.75+h.a*1.2)*.95;return[h.x+Math.sin(a)*7.4,8.5-Math.cos(a)*7.4,a]};
function stageStep(dt,wd){
  for(const p of ST.plats){const ox=p.x,oy=p.y;if(p.k==='m'){p.x=p.x0+Math.sin(T*TAU/p.T)*p.dx;p.y=p.y0+Math.sin(T*TAU/p.T)*p.dy}if(p.k==='f'){if(P.on===p&&P.ground&&!p.fall)p.fall=.001;if(p.fall){p.fall+=dt;p.y=p.fall<.55?p.y0+Math.sin(p.fall*60)*.03:p.y0-(p.fall-.55)**2*16;if(p.fall>3.2){p.fall=0;p.y=p.y0;dust(p.x,p.y,4)}}}if(P.on===p&&P.ground){P.x+=p.x-ox;P.y=p.y}}
  for(const h of ST.hz){if(Math.abs(h.x0-P.x)>14)continue;if(h.k==='saw'){h.x=h.x0+Math.sin(T*TAU/h.T)*h.dx;touch(null,h.x,h.y+.1,.5)}else if(h.k==='pend'){const q=swing(h,T);touch(null,q[0],q[1],.55)}else if(h.k==='spring'&&P.vy<=0&&Math.abs(P.x-h.x)<.75&&P.y<.55&&P.y>-.2&&!P.dead){P.vy=21.5;P.ground=false;P.cut=0;P.air=0;h.go=.4;sfx.spring();dust(h.x,.2,3)}h.go=Math.max(0,(h.go||0)-dt)}
  for(const c of ST.coins)if(!c.got&&Math.hypot(c.x-P.x,c.y-body())<.95){c.got=1;const had=got[c.id];got[c.id]=true;sfx.coin();fx('star',c.x,c.y,{c:'#ffd84a',r:1.3,T:.4});fx('ring',c.x,c.y,{c:'#fff',r:1.5,T:.4});fx('text',c.x,c.y+.7,{s:had?'כבר אצלך':'מטבע נסתר!',c:'#ffd84a',T:1.1,vy:.7})}
  for(const x of ST.checks)if(P.x>x&&check<x){check=x;P.hp=Math.min(P.max,P.hp+2);sfx.bell();say('נקודת שמירה',1.1);for(let i=0;i<6;i++)fx('heart',P.x+rnd(-.8,.8),1+rnd(0,1),{r:.17,T:.9,vy:1.5})}
  // ambush: the camera locks until every wave is beaten
  if(!arena){const a=ST.arenas.find(a=>a.n!==99&&P.x>a.x0+3.2&&P.x<a.x1);if(a){arena=a;a.n=0;a.t=.6;E=E.filter(e=>e.x>a.x1);say('מארב!',1.3);sfx.warn()}}
  if(arena){arena.t-=dt;const alive=E.some(e=>!e.dead&&!e.asleep);if(arena.t<0&&!alive){if(arena.n<arena.w.length){arena.w[arena.n++].forEach((k,i)=>{const s=i%2?1:-1,x=(arena.x0+arena.x1)/2+s*(5.5-i*.8);add(k,Math.abs(x-P.x)<2.5?x-s*5:x);const e=E[E.length-1];if(k!=='bird')e.y=2.4;for(let j=0;j<5;j++)fx('smoke',e.x+rnd(-.4,.4),e.y+rnd(0,1),{r:.35,T:.5})});arena.t=.6}else{arena.n=99;arena=null;say('קדימה!',1.2);sfx.up();heal()}}}
  const vw=W/U()/2;let c=P.x+P.dir*1.2+1.4;if(arena)c=(arena.x0+arena.x1)/2;camX+=(clamp(c,vw-1,ST.len+3-vw>vw?ST.len+3-vw:vw)-camX)*Math.min(1,dt*3.6);
  if(P.x>ST.len-3&&!winT){winT=1.7;P.inv=9;P.dir=1;S=S.filter(s=>s.me);sfx.up();say('יש!',1.4);fx('star',P.x,P.y+2.4,{c:'#ffd84a',r:1.6,T:.6})}
}
function step(dt){
  if(stop>0){stop-=dt;return}
  sceneT+=dt;for(const k of['inv','fire','cd','cd2','coy','buf','drop','parry','spin','stun','hurtT'])P[k]-=dt;P.kick=Math.max(0,P.kick-dt*7);slowT-=dt;
  if(P.dead){P.dead-=dt;if(P.y>0||overPit(P.x))P.y=Math.max(0,P.y-6*dt);animate(dt);for(const s of S){s.x+=s.vx*dt*.3;s.y+=s.vy*dt*.3}if(P.dead<=0)finish(false);return}
  if(ready>0){const r=ready;ready-=dt;if(r>.8&&ready<=.8){say('קדימה!',.8);sfx.up()}}
  if(P.has.shield&&!P.shield&&(P.shT-=dt)<=0){P.shield=1;P.shT=0;sfx.guard()}
  let tm=1;if(boss&&!boss.dead){boss.tT+=dt;if(boss.phase>1){const c=boss.tT%11;tm=c<3?.62:c>7.5?1.25:1;if(tm!==boss.tempo&&tm!==1)say(tm<1?'הזמן מאט...':'הזמן מאיץ!',1)}boss.tempo=tm}
  const wd=dt*tm*(slowT>0?.45:1);
  const free=P.stun<=0&&P.hurtT<=0&&!winT,kx=free?(K.ArrowRight?1:0)-(K.ArrowLeft?1:0):0,ky=(K.ArrowUp?1:0)-(K.ArrowDown?1:0),hold=K.KeyL;
  let sp=6.5*(1+.05*(P.has.speed||0));if(P.y<.3&&Z.some(z=>z.kind==='slow'&&z.w<=0&&Math.abs(z.x-P.x)<z.r))sp*=.5;
  P.duck=P.ground&&ky<0&&!hold&&P.dash<=0&&!winT;if(kx&&P.dash<=0&&P.sup<=0)P.dir=kx;
  if(ky&&(!P.duck||hold)&&!(ky<0&&P.ground&&!hold)){P.ax=kx*(kx?.707:1);P.ay=ky*(kx?.707:1)}else{P.ax=P.dir;P.ay=0}
  if(P.sup>0){P.sup-=dt;P.vx=P.vy=0;P.ax=P.dir;P.ay=0;for(const e of E)if(!e.dead&&!e.asleep&&(e.x-P.x)*P.dir>0&&Math.abs(e.x-P.x)<16&&(e.boss?P.y+.9<e.y+4.3&&P.y+1.5>e.y+.6:Math.abs(mid(e)-P.y-.9)<1.4))strike(e,dt*42);S=S.filter(s=>s.me||(s.x-P.x)*P.dir<0||Math.abs(s.y-P.y-.9)>1.2)}
  else if(P.dash>0){P.dash-=dt;P.vx=P.dd*17;if(Math.random()<.5)fx('ghost',P.x,P.y,{T:.22,a:0})}
  else{P.vx=P.hurtT>0?-P.dir*2.5:P.duck||(hold&&P.ground)?0:kx*sp;P.vy-=42*dt;if(P.cut&&P.vy>5&&!K.Space){P.vy=5;P.cut=0}P.vy=Math.max(-20,P.vy)}
  const py=P.y;P.x+=P.vx*dt;P.y+=P.vy*dt;if(P.vx&&P.ground&&P.dash<=0&&(P.stepT+=dt)>.155){P.stepT=0;sfx.step();if(Math.random()<.6)dust(P.x-P.dir*.3,P.y,1,.6)}
  if(boss)P.x=clamp(P.x,.5,15.5);else{P.x=Math.max(P.x,.6);if(arena)P.x=clamp(P.x,arena.x0+.6,arena.x1-.6)}
  const was=P.ground,on0=P.on;P.ground=false;if(P.vy<=0){let f=overPit(P.x)?-99:0,on=null;if(P.drop<=0)for(const p of plats())if(Math.abs(P.x-p.x)<p.w+.22&&(py>=p.y-.1||(on0===p&&was&&py>=p.y-.5))&&p.y>f){f=p.y;on=p}if(P.y<=f+(was&&on&&on===on0?.12:0)&&(on||py>-.6)){P.y=f;const v=P.vy;P.vy=0;P.ground=true;P.on=on;P.air=0;if(!was&&v<-6)dust(P.x,P.y,3);if(!on&&!overPit(P.x-.9)&&!overPit(P.x+.9))P.safe=P.x;if(P.buf>0&&P.dash<=0)leapUp(15.5)}}
  if(!P.ground)P.on=null;if(was&&!P.ground&&P.vy<=0)P.coy=.09;
  if(P.y<-2.5){P.inv=0;P.shield=0;hurt();if(P.dead){P.y=0;P.x=P.safe;return}P.x=P.safe;P.y=0;P.vx=P.vy=0;P.ground=true;P.air=0;P.hurtT=0;P.stun=.45;P.inv=1.8;P.dash=0;for(let i=0;i<5;i++)fx('smoke',P.x+rnd(-.4,.4),rnd(.2,1.4),{r:.3,T:.5})}
  if(K.KeyJ&&P.fire<=0&&P.sup<=0&&P.dash<=0&&free&&ready<=.8&&!(boss&&boss.dead)){shoot();P.fire=.215*(1-.07*(P.has.rapid||0));P.kick=1;sfx.shot()}
  if(P.has.bird&&(P.birdT-=dt)<0&&ready<=0){P.birdT=[2.4,1.8,1.4][Math.min(3,P.has.bird)-1];shoot(1)}
  animate(dt);if(boss)camX=8;else{stageStep(dt,wd);if(winT){winT-=dt;if(winT<=0){finish(true);return}}}
  if(!winT&&ready<=0)fightT+=dt;if(P.dead)return;
  for(const e of E.slice()){e.hit-=dt;e.sq=(e.sq||0)*Math.exp(-dt*12);if(e.dead&&!e.boss)continue;if(e.boss){if(e.dead){e.dead-=dt;e.y=Math.max(0,e.y-6*dt);if(Math.random()<.3){fx('boom',e.x+rnd(-1.5,1.5),e.y+rnd(.6,4),{r:rnd(.5,1.1),T:.35});sfx.pop();shake=.25}if(e.dead<=0){finish(true);return}}else if(ready<=0)bossStep(e,wd)}else enemy(e,wd);if(P.dead)return}
  E=E.filter(e=>e.boss||!e.dead);
  const more=[];for(const s of S){const d=s.me?dt:wd;s.t-=d;if(s.tr){s.tr.push([s.x,s.y]);if(s.tr.length>7)s.tr.shift()}
    if(s.me&&P.has.homing&&s.k!=='feather'||s.home>0){let tx=P.x,ty=body(),ok=1;if(s.me){const t=E.filter(e=>!e.dead&&!e.asleep).sort((a,b)=>Math.hypot(a.x-s.x,mid(a)-s.y)-Math.hypot(b.x-s.x,mid(b)-s.y))[0];if(t&&Math.hypot(t.x-s.x,mid(t)-s.y)<6){tx=t.x;ty=mid(t)}else ok=0}else s.home-=d;
      if(ok){const v=Math.hypot(s.vx,s.vy),a=Math.atan2(s.vy,s.vx);let q=Math.atan2(ty-s.y,tx-s.x)-a;q=Math.atan2(Math.sin(q),Math.cos(q));const m=(s.me?[1.8,3.2,5][Math.min(3,P.has.homing)-1]:1.2)*d,n=a+clamp(q,-m,m);if(Math.abs(q)<1.6){s.vx=Math.cos(n)*v;s.vy=Math.sin(n)*v}}}
    s.x+=s.vx*d;s.y+=s.vy*d;
    if(s.me){for(const e of E)if(!e.dead&&!e.asleep&&Math.hypot(e.x-s.x,mid(e)-s.y)<(e.boss?1.65:.6)+s.r){impact(s);strike(e,s.dmg);if(s.k==='bomb'){for(const o of E)if(o!==e&&!o.dead&&Math.hypot(o.x-s.x,mid(o)-s.y)<1.7)strike(o,s.dmg*.8)}s.t=0;break}if(s.t>0&&s.y<.05&&!overPit(s.x)){impact(s);s.t=0}}
    else{if(s.y<s.r&&!overPit(s.x)){if(s.egg){s.t=0;puff(s.x,.1,s.ink?INK:'#fff',5,2.5)}else{s.y=s.r;s.vy=Math.max(0,s.vy)}}touch(s,s.x,s.y,s.r*.8);if(P.dead)return;const out=boss&&(s.x<.2||s.x>15.8);if(out||s.y>9||s.y<-3)s.t=Math.min(s.t,0);
      if(s.t<=0&&s.t>-9&&s.boom&&s.y<8){sfx.pop();const x=clamp(s.x,.4,15.6),c=x<8?1:-1;fx('boom',x,s.y,{r:.8,T:.3});for(let i=0;i<2+s.boom;i++)more.push({x,y:s.y+.2,vx:c*(1.6+i*1.5),vy:7.5-i*1.1,gr:14,r:.18,t:3,egg:1,pink:i===1})}if(s.gr)s.vy-=s.gr*d}}
  S=S.filter(s=>s.t>0).concat(more);
  for(const z of Z){const k=z.t;z.t-=wd;if(z.w>0)z.w-=wd;
    if(z.kind==='drop'){z.y=Math.max(0,z.t)*9;if(z.t<.35)touch(z,z.x,z.y+.55,z.r*.8);if(k>0&&z.t<=0&&z.t>-1){sfx.slam();shake=Math.max(shake,.2);dust(z.x,0,4,3)}}
    if(z.kind==='wave'){z.x+=z.v*wd;if(z.x<0||z.x>16)z.t=0;touch(null,z.x,.4,.34)}if(P.dead)return}
  Z=Z.filter(z=>z.t>0);
}
function impact(s){if(s.k==='bomb'){fx('boom',s.x,s.y,{r:1.5,T:.32});fx('ring',s.x,s.y,{r:1.9,T:.35,c:'#ffd84a'});sfx.boom();shake=Math.max(shake,.12)}else if(s.k==='feather')puff(s.x,s.y,TEAL,3,3);else{fx('star',s.x,s.y,{r:.42*(s.r/.17),T:.14,c:s.k==='silver'?'#cfe9ee':'#ffd84a',n:6});if(Math.random()<.5)puff(s.x,s.y,s.k==='silver'?'#cfe9ee':'#ffd84a',2,4)}}
const pose=()=>({dir:P.dir,run:P.ground&&Math.abs(P.vx)>.1&&P.dash<=0,vx:P.vx,vy:P.vy,air:!P.ground,duck:P.duck,dash:P.dash>0,aim:Math.atan2(-P.ay,P.ax*P.dir),kick:P.kick,hurt:P.hurtT>0||P.stun>0,spin:P.spin,sup:P.sup>0,flip:P.sup>0?T*16:0,has:P.has,win:winT>0||(boss&&boss.dead&&boss.dead<1.8),intro:ready>.9?Math.min(1.25,2.2-ready):0});
const animate=dt=>zuz.step(dt,pose());

// ---- drawing ----
const U=()=>Math.min(W/16,H/9);
const at=(x,y,fn)=>{g.save();g.translate(x,-y);fn();g.restore()};
function drawHero(t){
  if(P.dead){at(P.x,P.y,()=>zuzDrop(clamp(1-P.dead/1.9,0,1),t));return}
  if(P.inv>0&&P.dash<=0&&P.sup<=0&&!winT&&P.hurtT<=0&&P.inv<1.5&&Math.sin(t*45)>.35)return;
  if(P.sup>0)at(P.x,P.y+.8,()=>{g.globalAlpha=.6;g.rotate(t*2);star(2.1+Math.sin(t*30)*.15,1.1,12,'#ffe39a',0);g.globalAlpha=1});
  at(P.x,P.y,()=>zuz.draw(pose()));
  if(P.has.bird)at(P.x-P.dir*.95,P.y+1.6+Math.sin(t*3)*.12,()=>{g.scale(.5,.5);drawEnemy({type:'bird',id:4,hit:0,wind:P.birdT<.3?1:0},t)});
  if(P.shield)at(P.x,P.y+.8,()=>{const q=Math.sin(t*3)*.03;g.globalAlpha=.16;oval(0,0,.88+q,1.12-q,'#aef7ea',0);g.globalAlpha=.85;g.beginPath();g.ellipse(0,0,.88+q,1.12-q,0,0,TAU);g.strokeStyle='#c8fff4';g.lineWidth=.045;g.stroke();g.beginPath();g.ellipse(0,0,.74,.96,0,-2.5,-1.8);g.strokeStyle='#fff';g.lineWidth=.08;g.stroke();for(let i=0;i<3;i++){const a=t*2+i*2.09;circ(Math.cos(a)*.88,Math.sin(a)*1.12,.055,'#fff',0)}g.globalAlpha=1});
  if(P.sup>0)at(P.x+P.dir*.7,P.y+.8,()=>{g.scale(P.dir,1);const k=Math.min(1,(1.2-P.sup)*6)*Math.min(1,P.sup*5);for(const[c,w]of[[INK,.98],['#e98a2b',.88],['#ffd84a',.72],['#fff6cf',.4]]){g.beginPath();g.moveTo(0,0);for(let x=0;x<=17;x+=.5)g.lineTo(x,-w*k*(Math.min(1,x*.8)+Math.sin(x*3-t*40)*.12));for(let x=17;x>=0;x-=.5)g.lineTo(x,w*k*(Math.min(1,x*.8)+Math.sin(x*3-t*40+1)*.12));g.closePath();g.fillStyle=c;g.fill()}
    for(let i=0;i<9;i++){const x=(i*1.9+t*22)%17;g.save();g.translate(x,Math.sin(i*2.4+t*9)*.42*k);g.scale(Math.max(.15,Math.abs(Math.cos(t*14+i))),1);circ(0,0,.24*k,'#ffd467',.045);circ(0,0,.14*k,'#f0b234',0);g.restore()}star(.95*k,.5*k,9,'#fff',.05)});
}
// each kind of coin has its own look; ranks show as size, trail and extras
function drawShot(s,t){const h=P.has,a=Math.atan2(-s.vy,s.vx),r=s.r;if(s.tr&&s.tr.length>1&&s.k!=='feather'){const c=s.k==='bomb'?'#ff7a3c':s.k==='silver'?'#bfeaf0':h.rapid?'#ffb03a':'#ffe39a',n=s.tr.length;g.beginPath();s.tr.forEach((q,i)=>{const w=r*.75*(i/n);g.lineTo(q[0]+Math.sin(a)*w,-q[1]+Math.cos(a)*-w)});g.lineTo(s.x,-s.y);s.tr.slice().reverse().forEach((q,i)=>{const w=r*.75*(1-(i+1)/n);g.lineTo(q[0]-Math.sin(a)*w,-q[1]-Math.cos(a)*-w)});g.closePath();g.globalAlpha=.65;g.fillStyle=c;g.fill();g.globalAlpha=1;if(h.rapid&&s.k==='coin'){const q=s.tr[Math.max(0,n-3-h.rapid)];line([[q[0],-q[1]],[s.x,-s.y]],'#fff',.035)}}
  at(s.x,s.y,()=>{
    if(s.k==='feather'){g.rotate(a);oval(0,0,.24,.085,TEAL,.035);line([[-.3,0],[.18,0]],INK,.025);return}
    if(s.k==='bomb'){g.rotate(a);circ(0,0,r,'#3a3140',.05);oval(-r*.3,-r*.35,r*.3,r*.18,'#8d8398',0,-.5);circ(0,0,r*.5,'#ff7a3c',.03);line([[-r*.7,-r*.7],[-r*1.2,-r*1.15]],BONE,.045);g.translate(-r*1.25,-r*1.2);star(.13+Math.random()*.05,.05,6,'#ffd84a',.015);return}
    g.rotate(a);if(h.homing&&s.k==='coin'){const q=Math.sin(t*38+s.sp)*.6;for(const y of[-1,1]){g.save();g.scale(1,y);g.rotate(-.5+q);oval(-r*.75,-r*1.15,r*.8,r*.36,'#fff',.03);g.restore()}}
    const w=Math.max(.22,Math.abs(Math.cos(t*24+s.sp))),S0=s.k==='silver';g.save();g.scale(1,w);circ(.0,.03/w,r*1.06,S0?'#5f8793':'#a86a1c',0);circ(0,0,r,S0?'#d5eef2':'#ffd046',.045);circ(0,0,r*.66,S0?'#a9ccd4':'#f0a92e',0);if(h.giant&&!S0)star(r*.52,r*.22,5,'#fff0b8',0);else line([[-r*.22,-r*.3],[-r*.22,r*.3]],S0?'#fff':'#fff0b8',.04);g.restore();if(w>.86)star(r*.5,r*.09,4,'#fff',0)})}
function drawFoe(e,t){const q=clamp(e.sq||0,-.4,.4);g.scale(1+q*.6,1-q*.6);
  if(e.type==='bomb'){const f=e.wind>0,b=f&&Math.sin(t*40)>0,k=Math.sin(t*14+e.id);g.scale(e.dir,1);if(f)g.scale(1+(.75-e.wind)*.35,1+(.75-e.wind)*.35);hose(-.15,-.25,-.25,-.15,-.17+k*.12,-.02,INK,.05);hose(.15,-.25,.25,-.15,.17-k*.12,-.02,INK,.05);oval(-.1+k*.12,-.03,.13,.06,'#7a3420',.04);oval(.24-k*.12,-.03,.13,.06,'#7a3420',.04);for(const s of[-1,1])oval(s*.24,-1.02,.16,.12,'#f0c25e',.045,s*.6);circ(0,-.58,.43,flash(e,b?'#fff':RED),.06);circ(0,-.58,.3,flash(e,BONE),.04);eye(-.08,-.64,.11);eye(.13,-.64,.11);line([[-.2,-.78],[-.02,-.71]],INK,.045);line([[.26,-.78],[.08,-.71]],INK,.045);if(f){oval(.03,-.45,.1,.07,'#4a1218',.03)}else line([[-.07,-.44],[.05,-.48],[.17,-.44]],INK,.04);line([[0,-1.02],[.04,-1.2]],INK,.05);star(.11+Math.random()*.06,.05,6,'#ffd84a',.015)}
  else if(e.type==='lob'){g.scale(e.dir,1);const w=e.wind>0?Math.sin(e.wind*50)*.03:0;g.translate(w,0);g.beginPath();g.moveTo(-.55,0);g.quadraticCurveTo(-.62,-.62,-.24,-.78);g.lineTo(-.24,-1);g.lineTo(.24,-1);g.lineTo(.24,-.78);g.quadraticCurveTo(.62,-.62,.55,0);g.closePath();g.fillStyle=flash(e,'#4b4f8a');g.fill();ink(.06);oval(-.3,-.35,.08,.22,'#7f84c4',0,.2);oval(0,-1,.3,.1,INK,.05);if(e.wind>0)circ(0,-1.06-(.5-e.wind)*.2,.16,'#1b1830',.04);eye(-.06,-.52,.15);eye(.24,-.52,.14);line([[-.22,-.72],[0,-.66]],INK,.05);line([[.38,-.72],[.18,-.66]],INK,.05);g.beginPath();g.arc(.1,-.2,.12,0,Math.PI);g.fillStyle='#1b1830';g.fill();shape([[-.4,0],[.42,0],[.42,-.09],[-.4,-.09]],'#f0c25e',.04)}
  else drawEnemy(e,t)}
let grain,vig;function film(){if(!grain){const c=canvas(160,160),q=c.getContext('2d'),d=q.createImageData(160,160);for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=16}q.putImageData(d,0,0);grain=g.createPattern(c,'repeat')}
  g.save();const ox=calm?0:Math.random()*160,oy=calm?0:Math.random()*160;g.translate(-ox,-oy);g.fillStyle=grain;g.fillRect(0,0,W+160,H+160);g.restore();
  if(!calm&&Math.random()<.04){g.fillStyle='#fff2';g.fillRect(Math.random()*W,0,1.5,H)}
  if(!vig){vig=canvas(192,108);const q=vig.getContext('2d'),v=q.createRadialGradient(96,54,58,96,54,114);v.addColorStop(0,'#0000');v.addColorStop(1,'#0009');q.fillStyle=v;q.fillRect(0,0,192,108)}g.drawImage(vig,0,0,W,H)}
const nextStop={get open(){return openStop()},done:i=>save.done[i]};
function pits(i,vw){const l=camX-vw-1,r=camX+vw+1;g.fillStyle=REGIONS[i].ground[3];g.fillRect(l,.95,r-l,14);let x=l;const pp=ST?ST.pits.filter(p=>p[1]>l&&p[0]<r):[];for(const p of pp){if(p[0]>x)groundStrip(i,x,p[0]);const G=g.createLinearGradient(0,-.05,0,1.4);G.addColorStop(0,REGIONS[i].ground[2]+'00');G.addColorStop(.5,'#05080c');g.fillStyle='#05080caa';g.fillRect(p[0],.1,p[1]-p[0],14);for(let q=p[0]+.4;q<p[1];q+=.72){cog(q,1.12,.44,T*2+q,'#8fa9a8',9,.05);circ(q,1.12,.1,INK,0)}line([[p[0],.02],[p[0],3]],INK,.09);line([[p[1],.02],[p[1],3]],INK,.09);x=p[1]}if(x<r)groundStrip(i,x,r)}
function draw(dt){
  if(mode==='map'||mode==='shop'||(mode==='pick'&&!ST)){drawWorld(map,T,nextStop);film();return}
  const u=U(),vw=W/u/2;shake=Math.max(0,shake-dt*1.6);const q=calm?0:shake*15;
  if(mode==='title'){camX=T*2.6;g.save();g.translate(W/2-camX*u,H/2+.75*u);g.scale(u,u);g.lineJoin=g.lineCap='round';scenery(0,T,camX,vw,u);groundStrip(0,camX-vw-1,camX+vw+1);g.fillStyle=REGIONS[0].ground[3];g.fillRect(camX-vw-1,.95,vw*2+2,9);oval(camX,.1,.9,.12,'#0006',0);at(camX,0,()=>{g.scale(2.1,2.1);const s={dir:1,run:true,vx:5,has:{}};zuz.step(dt,s);zuz.draw(s)});g.restore();film();return}
  const reg=boss||!ST?3:ST.r;g.save();g.translate(W/2-camX*u+rnd(-q,q),H/2+3.25*u+rnd(-q,q));g.scale(u,u);g.lineJoin=g.lineCap='round';
  scenery(reg,T,camX,vw,u);pits(reg,vw);
  if(boss)for(const s of[-1,1]){const x=s<0?-.1:16.1;shape([[x,1],[x+s*14,1],[x+s*14,-12],[x,-12]],'#8c2230',.1);for(let i=0;i<9;i++){line([[x+s*(.35+i*.8),1],[x+s*(.25+i*.8)+Math.sin(T+i)*.03,-12]],'#5f1623',.2);line([[x+s*(.6+i*.8),1],[x+s*(.5+i*.8),-12]],'#b8404a',.06)}for(let i=0;i<12;i++)circ(x+s*(.3+i*.7),.75,.1,'#ffd84a',.03)}
  if(ST){
    for(const x of ST.checks)if(Math.abs(x-camX)<vw+2)at(x,0,()=>{const on=check>=x,b=on?Math.sin(T*9)*Math.max(0,1-(T%4))*.3:0;line([[0,0],[0,-2.3]],INK,.2);line([[0,0],[0,-2.3]],'#c98a35',.11);line([[0,-2.25],[.6,-2.25]],INK,.14);g.translate(.6,-2.2);g.rotate(b);if(on)glowP(g,0,.35,1.3,'#ffe39a',.7);g.beginPath();g.moveTo(-.32,.55);g.quadraticCurveTo(-.26,0,0,0);g.quadraticCurveTo(.26,0,.32,.55);g.closePath();g.fillStyle=on?'#ffd84a':'#7d8a8c';g.fill();ink(.055);circ(0,.62,.08,INK,0)});
    at(ST.len-2.2,0,()=>{shape([[-.95,0],[-.62,0],[-.62,-3.4],[-.95,-3.4]],'#6b2b1d',.08);shape([[.62,0],[.95,0],[.95,-3.4],[.62,-3.4]],'#6b2b1d',.08);glowP(g,0,-1.5,2.4,'#ffe39a',.7+Math.sin(T*3)*.15);shape([[-.62,0],[.62,0],[.62,-3],[-.62,-3]],'#ffe9a0',0);cog(0,-3.8,1.05,T*.6,BRASS,12,.08);circ(0,-3.8,.64,BONE,.06);line([[0,-3.8],[Math.sin(T)*.44,-3.8-Math.cos(T)*.44]],INK,.08);line([[0,-3.8],[Math.sin(T/7)*.3,-3.8-Math.cos(T/7)*.3]],RED,.09)});
    if(arena)for(const x of[arena.x0,arena.x1])at(x,0,()=>{for(let i=0;i<4;i++)cog(0,-.6-i*1.15,.62,T*(i%2?2:-2),i%2?RED:BRASS,9,.06)});
    for(const h of ST.hz){if(Math.abs(h.x0-camX)>vw+8)continue;
      if(h.k==='saw'){g.save();if(h.y>1){line([[h.x0-h.dx-.3,-h.y-.1],[h.x0+h.dx+.3,-h.y-.1]],INK,.12);line([[h.x0-h.dx-.3,-h.y-.1],[h.x0+h.dx+.3,-h.y-.1]],'#8fa9a8',.05)}else line([[h.x0-h.dx-.3,-.02],[h.x0+h.dx+.3,-.02]],INK,.14);cog(h.x,-h.y-.1,.68,T*9,'#c9d6d4',12,.06);circ(h.x,-h.y-.1,.4,RED,.05);circ(h.x,-h.y-.1,.13,INK,0);g.restore()}
      if(h.k==='pend'){const s=swing(h,T);line([[h.x,-8.5],[s[0],-s[1]]],INK,.2);line([[h.x,-8.5],[s[0],-s[1]]],BRASS,.1);at(s[0],s[1],()=>{g.rotate(-s[2]);circ(0,0,.68,BRASS2,.07);circ(-.04,-.04,.54,'#f0c25e',0);shape([[-.68,.1],[0,.95],[.68,.1]],'#c9d6d4',.06);eye(-.17,-.12,.16);eye(.17,-.12,.16);line([[-.32,-.36],[-.06,-.27]],INK,.06);line([[.32,-.36],[.06,-.27]],INK,.06)})}
      if(h.k==='spring')at(h.x,0,()=>{const k=h.go>0?1+Math.sin(h.go*24)*h.go*1.6:.75,y=-.55*k;for(let i=0;i<4;i++)line([[-.32,y*i/4],[.32,y*(i+.5)/4],[-.32,y*(i+1)/4]],INK,.13);for(let i=0;i<4;i++)line([[-.32,y*i/4],[.32,y*(i+.5)/4],[-.32,y*(i+1)/4]],'#c9d6d4',.06);g.beginPath();g.roundRect(-.62,y-.17,1.24,.2,.09);g.fillStyle=RED;g.fill();ink(.06)})}
    for(const c of ST.coins)if(!c.got&&Math.abs(c.x-camX)<vw+1)at(c.x,c.y+Math.sin(T*2.4)*.1,()=>{const had=got[c.id];g.globalAlpha=had?.4:1;if(!had)glowP(g,0,0,1.1,'#ffe39a',.6);g.scale(Math.max(.14,Math.abs(Math.cos(T*2.6))),1);circ(0,0,.42,'#ffd046',.06);circ(0,0,.29,'#f0a92e',.03);star(.2,.09,5,'#fff0b8',0);g.globalAlpha=1})}
  for(const p of plats())if(Math.abs(p.x-camX)<vw+3&&p.y>-5)at(p.x,p.y,()=>{if(p.k==='m'&&0)0;ledge(reg,p.w,T,p.k)});
  for(const z of Z){if(z.kind==='slow')at(z.x,0,()=>{g.globalAlpha=z.w>0?.45:1;oval(0,.05,z.r,.2,TEAL,.05);for(let i=0;i<3;i++){const k=(T*.5+i/3)%1;circ((i-1)*z.r*.5,-k*.7,.1*(1-k)+.02,TEAL,.03)}g.globalAlpha=1});
    if(z.kind==='drop'){const k=1-z.t/.95;at(z.x,0,()=>{oval(0,.05,z.r*(.4+k*.7),.12,z.pink?PINK:RED,.04)});at(z.x,z.y,()=>{const s=z.r/.7;g.scale(s,s);shape([[-.6,0],[.6,0],[.38,-.85],[-.38,-.85]],z.pink?PINK:BRASS,.07);shape([[-.42,-.12],[-.2,-.12],[-.16,-.72],[-.28,-.72]],'#fff8',0);circ(0,-1,.17,BRASS2,.05)})}
    if(z.kind==='wave')at(z.x,0,()=>{g.scale(sgn(z.v),1);const w=1+Math.sin(T*30)*.1;g.beginPath();g.moveTo(-.9,0);g.quadraticCurveTo(-.2,-.1,.05,-.95*w);g.quadraticCurveTo(.55,-.75,.3,-.45);g.quadraticCurveTo(.3,-.1,.6,0);g.closePath();g.fillStyle='#ffd84a';g.fill();ink(.07);oval(0,-.25,.1,.2,'#fff',0,.3)})}
  if(boss&&boss.pend){const q=boss.pend,a=q.t<0?q.s*1.02:q.s*Math.cos(q.t*1.75)*1.02,L=8.5;if(q.t<0&&Math.sin(T*24)>-.3){g.setLineDash([.25,.25]);g.beginPath();g.arc(8,-9.6,L,Math.PI/2-1.02,Math.PI/2+1.02);g.strokeStyle='#fff';g.lineWidth=.06;g.stroke();g.setLineDash([])}
    at(8+Math.sin(a)*L,9.6-Math.cos(a)*L,()=>{g.rotate(-a);line([[0,-.7],[0,-10]],INK,.24);line([[0,-.7],[0,-10]],BRASS,.12);circ(0,0,.85,BRASS2,.08);circ(-.05,-.05,.7,BRASS,0);oval(-.3,-.45,.2,.1,'#fff0b0',0,-.6);eye(-.22,-.1,.22);eye(.22,-.1,.22);line([[-.4,-.42],[-.08,-.3]],INK,.08);line([[.4,-.42],[.08,-.3]],INK,.08)})}
  if(boss&&boss.hands){const h=boss.hands;at(boss.x,mid(boss),()=>{for(let i=0;i<h.n;i++){g.save();g.rotate(-(h.a+i*TAU/h.n));if(!h.live){if(Math.sin(T*24)>-.4){g.fillStyle='#ffffff88';g.fillRect(1.4,-.2,8,.4)}}else{shape([[1.2,-.14],[7.6,-.34],[9.4,0],[7.6,.34],[1.2,.14]],RED,.08);line([[1.8,-.04],[8.4,-.04]],'#ffb3a3',.08)}g.restore()}})}
  for(const e of E){if(!e.boss&&(e.dead||Math.abs(e.x-camX)>vw+2))continue;if(!overPit(e.x))at(e.x,0,()=>oval(0,.08,e.boss?1.5:.45,e.boss?.16:.08,'#0006',0));at(e.x,e.y,()=>{if(e.boss){g.scale(-e.dir,1);const k=(e.sq||0)*.12;g.scale(1+k,1-k);drawBoss(e,T)}else drawFoe(e,T)})}
  if(!overPit(P.x))at(P.x,0,()=>oval(0,.08,clamp(.42-P.y*.06,.12,.42),.07,'#0006',0));drawHero(T);
  for(const s of S)if(s.me)drawShot(s,T);else at(s.x,s.y,()=>{if(s.egg){circ(0,0,s.r,s.pink?PINK:s.ink?'#2a2650':'#fff',.05);oval(-s.r*.3,-s.r*.35,s.r*.3,s.r*.18,'#fff',0,-.6)}else{cog(0,0,s.r*1.15,-T*9*sgn(s.vx),s.pink?PINK:RED,8);circ(0,0,s.r*.62,s.pink?'#ffb0d6':'#ff8a6a',0);circ(0,0,s.r*.34,'#ffd84a',.05);if(s.boom){line([[0,-s.r],[.1,-s.r-.2]],INK,.05);g.translate(.12,-s.r-.24);star(.14,.06,6,'#ffd84a',.02)}}});
  for(const p of Q){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy-=11*dt;p.t-=dt;at(p.x,p.y,()=>{g.rotate(p.a+T*9);const r=Math.max(.02,p.r*Math.min(1,p.t*5));shape([[-r,-r*.6],[r,-r*.8],[r*.7,r],[-r*.8,r*.6]],p.c,.03)})}Q=Q.filter(p=>p.t>0);
  drawFX(dt);foreground(reg===3?2:reg,T,camX,vw);
  g.restore();
  if(slowT>0||(boss&&boss.tempo<1)){g.fillStyle='#69d2c41e';g.fillRect(0,0,W,H)}if(boss&&boss.tempo>1){g.fillStyle='#ff6a2a1e';g.fillRect(0,0,W,H)}
  film();
}
const HEART='<svg viewBox="0 0 32 32"><path d="M16 28C2 18 3 5 11 5c3 0 5 3 5 5 0-2 2-5 5-5 8 0 9 13-5 23z" fill="F" stroke="#12171a" stroke-width="3"/></svg>';
const last={};const put=(k,v,f)=>{if(last[k]!==v){last[k]=v;f(v)}};
function hud(){put('h',P.hp+'/'+P.max,()=>$('hearts').innerHTML=Array.from({length:P.max},(_,i)=>HEART.replace('"F"',i<P.hp?'"#e9452f"':'"#38474a"')).join(''));
  const two=P.has.blink?[5,3.5,2.5][Math.min(3,P.has.blink)-1]:0;put('d',Math.round(clamp(1-P.cd/.55,0,1)*10)+(two?','+Math.round(clamp(1-P.cd2/two,0,1)*10):''),v=>$('dash').innerHTML=String(v).split(',').map(x=>`<i><b style="width:${x*10}%"></b></i>`).join(''));
  put('c',Math.floor(P.meter),v=>{$('cards5').innerHTML=[0,1,2,3,4].map(i=>`<i class="${i<v?'f':''}"></i>`).join('');$('cards5').classList.toggle('full',v>=5)});
  put('n',boss?'השען':ST?STAGES[ST.i].n:'',v=>$('bname').textContent=v);put('f',boss?Math.max(0,boss.hp/boss.max*100):ST?clamp(P.x/ST.len*100,0,100):0,v=>$('bfill').style.width=v+'%');
  put('g',ST&&!boss?got.join():'-',v=>$('coins').innerHTML=v==='-'?'':got.map(c=>`<i class="coin ${c?'':'no'}"></i>`).join(''))}
function tips(){if(boss)return sceneT<6?'<kbd>J</kbd> ירי, עם <kbd>W</kbd> יורים למעלה. <kbd>Shift</kbd> או <kbd>K</kbd> עובר דרך התקפות':'';
  const x=P.x;if(ST.i===0)return x<13?'<kbd>A</kbd><kbd>D</kbd> ריצה, <kbd>רווח</kbd> קפיצה, להחזיק <kbd>J</kbd> לירי':x<25?'<kbd>W</kbd> לכוון למעלה, <kbd>S</kbd> להתכופף':x<44?'<kbd>Shift</kbd> או <kbd>K</kbd> התחמקות, עובר דרך אויבים ומעל בורות':x<60?'בכל שלב מתחבאים 3 מטבעות לחנות':'';
  if(ST.i===1&&x<30)return'ביצה ורודה? לקפוץ אליה וללחוץ <kbd>רווח</kbd> שוב באוויר';return''}
let prev=0;
// if frames run slow, lower the resolution a step; undo it if that did not help
const pace={n:0,sum:0,last:0,off:false};
function keepPace(ms){if(pace.off||ms>200||mode==='pause')return;pace.n++;pace.sum+=ms;if(pace.n<100)return;const avg=pace.sum/pace.n;pace.n=pace.sum=0;if(pace.last){if(avg>pace.last*.9){quality/=.78;pace.off=true;fit();return}pace.last=0}if(avg>21&&quality>.55){pace.last=avg;quality*=.78;fit()}}
function tick(dt){if(mode==='pause')return;T+=dt;if(msgT>0&&(msgT-=dt)<=0)$('msg').style.opacity=0;if(mode==='map')mapStep(dt);
  if(mode==='stage'||mode==='boss'){step(dt);music();if(mode==='stage'||mode==='boss')tip(tips(),'2%')}}
function frame(n){keepPace(n-prev);const dt=Math.min(.034,(n-prev)/1000||0);prev=n;tick(dt);draw(mode==='pause'?0:dt);if(P)hud();requestAnimationFrame(frame)}
show('title');requestAnimationFrame(frame);
// for automated play-testing
window.game={K,Tt:()=>T,toBoss,toStage,toMap,toShop,pick,tick,dash,jump,superHit,overPit,store,draw,get save(){return save},set save(v){save=v},get s(){return{mode,P,E,S,Z,FX,boss,ST,fightT,arena,check,hits,map,got}},ready(){pickAt=0}};
}
