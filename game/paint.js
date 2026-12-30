// Painted scenery. Each layer is painted once onto an off-screen canvas (seeded, so it is always the same) and then scrolled.
const seed=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);return c};
// loose brush marks inside whatever is clipped
function daub(q,x,y,w,h,cols,n,size,al,r){for(let i=0;i<n;i++){q.globalAlpha=al*(.5+r());q.fillStyle=cols[Math.floor(r()*cols.length)];q.beginPath();q.ellipse(x+r()*w,y+r()*h,size*(.6+r()*1.2),size*(.25+r()*.5),r()*3,0,TAU);q.fill()}q.globalAlpha=1}
// a painted shape: flat colour, light from the upper right, shadow at the lower left, soft ink edge
function brush(q,path,c,o){const{x,y,w,h,dark,light,r,ink=INK,lw=.05,n=26}=o,s=Math.max(w,h);q.beginPath();path(q);q.fillStyle=c;q.fill();q.save();q.clip();
  daub(q,x,y+h*.45,w*.75,h*.6,[dark],n,s*.16,.2,r);daub(q,x+w*.3,y,w*.7,h*.45,[light],n,s*.13,.17,r);q.globalAlpha=.35;q.strokeStyle=dark;q.lineWidth=s*.07;q.beginPath();path(q);q.stroke();q.globalAlpha=1;q.restore();
  if(lw){q.beginPath();path(q);q.strokeStyle=ink;q.lineWidth=lw;q.lineJoin='round';q.stroke()}}
const pt=(...p)=>q=>{p.forEach((v,i)=>i?q.lineTo(v[0],v[1]):q.moveTo(v[0],v[1]));q.closePath()};
const gearP=(x,y,r,n,a=0)=>q=>{for(let i=0;i<n*4;i++){const b=a+i/(n*4)*TAU,k=i%4<2?r:r*.82;i?q.lineTo(x+Math.cos(b)*k,y+Math.sin(b)*k):q.moveTo(x+Math.cos(b)*k,y+Math.sin(b)*k)}q.closePath()};
// scalloped cloud or bush outline
const puffP=(x,y,w,h,n)=>q=>{for(let i=0;i<=n;i++){const a=i/n*TAU-Math.PI/2,b=(i-.5)/n*TAU-Math.PI/2,X=x+Math.cos(a)*w,Y=y+Math.sin(a)*h;if(!i)q.moveTo(X,Y);else q.quadraticCurveTo(x+Math.cos(b)*w*1.32,y+Math.sin(b)*h*1.32,X,Y)}q.closePath()};
const glowP=(q,x,y,r,c,a=1)=>{const G=q.createRadialGradient(x,y,0,x,y,r);G.addColorStop(0,c);G.addColorStop(1,c+'00');q.globalAlpha=a;q.fillStyle=G;q.fillRect(x-r,y-r,r*2,r*2);q.globalAlpha=1};

function tree(q,x,y,s,r,P,lamp){
  const b=(r()-.5)*.8*s,box=(X,Y,w,h,o)=>({x:X,y:Y,w,h,r,ink:P.ink,lw:P.lw*Math.min(1,s*.7),...o});
  brush(q,c=>{c.moveTo(x-.42*s,y+.1);c.quadraticCurveTo(x-.12*s,y-.4*s,x-.17*s+b*.4,y-1.6*s);c.quadraticCurveTo(x-.1*s+b,y-2.2*s,x-.5*s+b,y-2.8*s);c.lineTo(x+.5*s+b,y-2.8*s);c.quadraticCurveTo(x+.1*s+b,y-2.1*s,x+.15*s+b*.4,y-1.5*s);c.quadraticCurveTo(x+.12*s,y-.4*s,x+.46*s,y+.1);c.closePath()},P.trunk,box(x-.5*s,y-2.8*s,s,2.9*s,{dark:P.ink,light:P.trunkL}));
  for(const[dx,dy,w,h]of[[-.85,-2.75,.75,.55],[.85,-2.9,.8,.6],[0,-3.5,1.05,.75],[-.35,-2.8,.8,.5],[.4,-3.05,.7,.5]])brush(q,puffP(x+b+dx*s,y+dy*s,w*s,h*s,7),P.leaf[Math.floor(r()*P.leaf.length)],box(x+b+(dx-w)*s,y+(dy-h)*s,w*2*s,h*2*s,{dark:P.leafD,light:P.leafL,n:22}));
  if(lamp){q.strokeStyle=P.ink;q.lineWidth=.05;q.beginPath();q.moveTo(x+b+.9*s,y-2.5*s);q.lineTo(x+b+.9*s,y-1.75*s);q.stroke();glowP(q,x+b+.9*s,y-1.55*s,1.2*s,'#ffcf6b',.6);brush(q,pt([x+b+.74*s,y-1.75*s],[x+b+1.06*s,y-1.75*s],[x+b+1.12*s,y-1.38*s],[x+b+.68*s,y-1.38*s]),'#ffe39a',box(x+b+.7*s,y-1.75*s,.4*s,.4*s,{dark:'#e8962e',light:'#fff',n:6}))}
}
function house(q,x,y,w,h,r,P){
  const k=(r()-.5)*.25,o=(X,Y,W0,H0,c)=>({x:X,y:Y,w:W0,h:H0,r,ink:P.ink,lw:P.lw,...c}),c=P.wall[Math.floor(r()*P.wall.length)],rc=P.roof[Math.floor(r()*P.roof.length)],rh=w*(.45+r()*.35);
  if(r()<.7)brush(q,pt([x+w*.62,y-h],[x+w*.78,y-h],[x+w*.78,y-h-rh*1.05],[x+w*.62,y-h-rh*1.05]),P.brick,o(x+w*.6,y-h-rh,w*.2,rh,{dark:P.ink,light:'#ffb48a',n:8}));
  brush(q,pt([x,y+.2],[x+w,y+.2],[x+w+k,y-h],[x+k-.05,y-h]),c,o(x,y-h,w,h,{dark:P.shade,light:'#fff1cf'}));
  brush(q,c=>{c.moveTo(x-w*.14+k,y-h+.06);c.quadraticCurveTo(x+w*.22+k,y-h-rh*.35,x+w*.5+k*2,y-h-rh);c.quadraticCurveTo(x+w*.78+k,y-h-rh*.35,x+w*1.14+k,y-h+.06);c.closePath()},rc,o(x-w*.14,y-h-rh,w*1.28,rh,{dark:P.shade,light:'#ffd0a0'}));
  const wx=w>1.6?[.18,.62]:[.36];for(let j=0;j<Math.floor(h/1.15);j++)for(const f of wx){const X=x+w*f+k*(j+1)*1.15/h,Y=y-h+.32+j*1.15,on=r()<.72,ww=w*.24;if(on)glowP(q,X+ww/2,Y+.25,.95,P.glow,.45);brush(q,c=>{c.moveTo(X,Y+.55);c.lineTo(X,Y+.12);c.quadraticCurveTo(X+ww/2,Y-.16,X+ww,Y+.12);c.lineTo(X+ww,Y+.55);c.closePath()},on?P.win:P.shade,o(X,Y,ww,.5,{dark:on?'#f09a3c':P.ink,light:'#fff',n:5}));q.strokeStyle=P.ink;q.lineWidth=.035;q.beginPath();q.moveTo(X+ww/2,Y);q.lineTo(X+ww/2,Y+.55);q.moveTo(X,Y+.3);q.lineTo(X+ww,Y+.3);q.stroke()}
}
function clockFace(q,x,y,r,c='#f6e8c4',ink=INK){q.beginPath();q.arc(x,y,r,0,TAU);q.fillStyle=c;q.fill();q.strokeStyle=ink;q.lineWidth=r*.12;q.stroke();for(let i=0;i<12;i++){const a=i/12*TAU;q.lineWidth=r*(i%3?.04:.09);q.beginPath();q.moveTo(x+Math.cos(a)*r*.72,y+Math.sin(a)*r*.72);q.lineTo(x+Math.cos(a)*r*.86,y+Math.sin(a)*r*.86);q.stroke()}}

// ---- side-view regions ----
const TW=32,TH=11; // tile size in world units; the ground line sits 1 unit above the bottom
const wave=(x,a,b,c,p=0)=>Math.sin(x/TW*TAU*a+p)*b+Math.sin(x/TW*TAU*(a*2+1)+p*2)*c;
function tile(px,draw,s,W0=TW,H0=TH){const c=canvas(W0*px,H0*px),q=c.getContext('2d');q.lineCap=q.lineJoin='round';for(const d of[-W0,0,W0]){q.setTransform(px,0,0,px,d*px,(H0-1)*px);draw(q,seed(s))}return c}
const hills=(q,r,h,a,b,c,p,col,dark,light)=>{q.beginPath();q.moveTo(0,2);for(let x=0;x<=TW+.01;x+=.4)q.lineTo(x,-h-wave(x,a,b,c,p));q.lineTo(TW,2);q.closePath();const G=q.createLinearGradient(0,-h-b,0,0);G.addColorStop(0,col);G.addColorStop(1,dark);q.fillStyle=G;q.fill();q.save();q.clip();daub(q,0,-h-b,TW,h+b,[dark,light],110,.9,.1,r);q.restore()};
function skyTex(top,mid,low,s,extra){const c=canvas(960,600),q=c.getContext('2d'),r=seed(s),G=q.createLinearGradient(0,0,0,600);G.addColorStop(0,top);G.addColorStop(.55,mid);G.addColorStop(.85,low);G.addColorStop(1,low);q.fillStyle=G;q.fillRect(0,0,960,600);daub(q,0,0,960,380,[top,mid],120,90,.07,r);daub(q,0,200,960,300,[mid,low],110,80,.08,r);extra(q,r);return c}
const FOREST={ink:'#0d2529',lw:.06,trunk:'#3d3a3a',trunkL:'#7c6a55',leaf:['#1f7568','#2a8a6e','#1a6664'],leafD:'#0e4048',leafL:'#8ed08a'};
const FARWOOD={ink:'#2a7a7c',lw:0,trunk:'#2b7577',trunkL:'#5fb3a5',leaf:['#358c88','#3f9a90'],leafD:'#2a7577',leafL:'#7fcab4'};
const TOWN={ink:'#3a1b33',lw:.055,wall:['#e9b27a','#d98a6a','#c9728a','#efc793'],roof:['#7b3558','#a8435a','#5a3560'],brick:'#a4504e',shade:'#6b2f56',win:'#ffe08a',glow:'#ffd27a'};
const FARTOWN={ink:'#b8566a',lw:0,wall:['#cf6e74','#c5627a'],roof:['#a94c6e','#b7556f'],brick:'#b8566a',shade:'#a94c6e',win:'#ffc98a',glow:'#ffc98a'};
const lampPost=(q,x,h,r,ink,g='#ffd98a')=>{q.strokeStyle=ink;q.lineWidth=.13;q.beginPath();q.moveTo(x,.1);q.lineTo(x,-h);q.quadraticCurveTo(x,-h-.5,x+.45,-h-.45);q.stroke();glowP(q,x+.5,-h-.1,1.7,g,.7);brush(q,pt([x+.3,-h-.4],[x+.7,-h-.4],[x+.8,-h+.1],[x+.2,-h+.1]),'#fff0bd',{x:x+.2,y:-h-.4,w:.6,h:.5,dark:'#eaa040',light:'#fff',r,ink,n:5})};
const brassGear=(q,x,y,R0,n,r,a,c='#b9802d',ink=INK)=>{const o={x:x-R0,y:y-R0,w:R0*2,h:R0*2,r,ink,dark:'#5a3320',light:'#ffdc8c'};brush(q,gearP(x,y,R0,n,a),c,o);q.beginPath();q.arc(x,y,R0*.6,0,TAU);q.strokeStyle=ink;q.lineWidth=.05;q.stroke();for(let i=0;i<5;i++){const b=a+i/5*TAU;q.beginPath();q.arc(x+Math.cos(b)*R0*.4,y+Math.sin(b)*R0*.4,R0*.12,0,TAU);q.fillStyle=ink;q.fill()}brush(q,gearP(x,y,R0*.16,6,a),'#f0c25e',{...o,x:x-R0*.16,y:y-R0*.16,w:R0*.3,h:R0*.3,n:4})};
const REGIONS=[
 {n:'היער המכני',amb:'fly',tint:'#0d3a40',sky:()=>skyTex('#0a2f3e','#1f6f78','#a8d8b0',3,(q,r)=>{glowP(q,680,170,330,'#e8f5c8',.5);q.beginPath();q.arc(680,170,72,0,TAU);q.fillStyle='#f4f3d2';q.fill();daub(q,625,120,95,95,['#cfdfb8'],14,14,.3,r);for(let i=0;i<70;i++){q.fillStyle='#eaffea';q.globalAlpha=.3+r()*.6;q.fillRect(r()*960,r()*230,1.6,1.6)}q.globalAlpha=1}),
  layers:[
   [.12,q=>{const r=seed(11);for(let i=0;i<4;i++)brush(q,gearP(4+i*8,-2.8-r()*1.6,2+r()*1.3,14,r()),'#3b8f8e',{x:2+i*8,y:-6,w:5,h:5,dark:'#2d7a7e',light:'#8fd2bd',r,lw:0,n:18});hills(q,r,2.2,2,.7,.25,1,'#5cae9f','#3c8e8b','#a9dcb9')}],
   [.28,q=>{const r=seed(12);hills(q,r,1.5,3,.4,.2,2,'#3d918b','#2a7577','#7fcab4');for(let i=0;i<13;i++)tree(q,i*2.5+r()*.8,-.6-r()*.6,.75+r()*.6,r,FARWOOD)}],
   [.52,q=>{const r=seed(13);for(let i=0;i<6;i++)tree(q,1.5+i*5.4+r()*1.4,0,1.3+r()*.75,r,FOREST,i%2);brassGear(q,9.8,.1,1.5,12,r,.2,'#6d7a5a','#0d2529');brassGear(q,26,-.2,1.1,10,r,.1,'#6d7a5a','#0d2529');for(let i=0;i<18;i++){const x=i*1.8+r();brush(q,puffP(x,.1,.8+r()*.6,.5+r()*.4,7),r()<.5?'#1d6a62':'#247a68',{x:x-1,y:-.8,w:2,h:1.4,dark:'#0e4048',light:'#7cc586',r,ink:'#0d2529',lw:.05,n:10})}}]],
  ground:['#6fae5e','#35564a','#1c3b3e','#0f282c'],plat:['#7a5a3c','#c69a62','#6fae5e']},
 {n:'גגות העיר',amb:'leaf',tint:'#5a2448',sky:()=>skyTex('#4a2458','#d8586a','#ffc27a',5,(q,r)=>{glowP(q,300,370,420,'#fff0b0',.75);q.beginPath();q.arc(300,370,82,0,TAU);q.fillStyle='#fff3c4';q.fill();for(let i=0;i<9;i++){const x=r()*960,y=60+r()*230,w=80+r()*120;q.globalAlpha=.55;q.beginPath();puffP(x,y,w,16+r()*14,11)(q);q.fillStyle=i%2?'#f58a76':'#b5486e';q.fill();q.globalAlpha=.5;q.beginPath();puffP(x+10,y+9,w*.8,8,9)(q);q.fillStyle='#ffd39a';q.fill()}q.globalAlpha=1}),
  layers:[
   [.12,q=>{const r=seed(21);for(let i=0;i<14;i++){const w=1.4+r()*1.3,h=2+r()*2.6;house(q,i*2.35,.4,w,h,r,{...FARTOWN,wall:['#e58578','#dd7a78'],roof:['#cf6a72','#d57274'],shade:'#cf6a72',glow:'#ffd9a0'})}for(const x of[7,23]){brush(q,pt([x-.8,1],[x+.8,1],[x+.65,-5.4],[x-.65,-5.4]),'#d8706f',{x:x-.8,y:-5.4,w:1.6,h:6,dark:'#c45c6c',light:'#ffb58c',r,lw:0});brush(q,pt([x-.95,-5.4],[x+.95,-5.4],[x,-7.6]),'#c45c6c',{x:x-1,y:-7.6,w:2,h:2,dark:'#b04c66',light:'#ffb58c',r,lw:0});clockFace(q,x,-4.7,.5,'#ffe0a8','#b04c66')}}],
   [.28,q=>{const r=seed(22);for(let i=0;i<12;i++){const w=1.7+r()*1.2;house(q,i*2.7+r()*.3,.6,w,1.8+r()*1.9,r,FARTOWN)}}],
   [.52,q=>{const r=seed(23);for(let i=0;i<7;i++){const w=2.3+r()*1;house(q,.5+i*4.6+r()*.7,.6,w,1.5+r()*2,r,TOWN)}for(let i=0;i<3;i++){const x=3.2+i*10.6;q.strokeStyle='#3a1b33';q.lineWidth=.04;q.beginPath();q.moveTo(x,-2.6);q.quadraticCurveTo(x+1.7,-2,x+3.4,-2.6);q.stroke();for(let j=0;j<4;j++){const X=x+.5+j*.7,Y=-2.42+(1.5-Math.abs(j-1.5))*.12;brush(q,pt([X,Y],[X+.45,Y],[X+.42,Y+.65],[X+.03,Y+.6]),['#f2e3c0','#e9452f','#69d2c4','#ffd27a'][j],{x:X,y:Y,w:.45,h:.6,dark:'#8a4a5a',light:'#fff',r,ink:'#3a1b33',lw:.035,n:6})}}for(let i=0;i<4;i++)lampPost(q,2.6+i*8,2.3,r,'#3a1b33')}]],
  ground:['#c9566a','#8a3558','#4e2145','#2c1230'],plat:['#8c3a4e','#f0b27a','#fff0cc']},
 {n:'בטן המגדל',amb:'dust',tint:'#3a0f1a',sky:()=>skyTex('#1d0b18','#5a1d2a','#c2552f',7,(q,r)=>{for(let i=0;i<13;i++){q.fillStyle=i%2?'#0002':'#ffb06a0c';q.fillRect(i*76,0,40,600)}for(let i=0;i<3;i++){const x=150+i*330;glowP(q,x,250,190,'#ffb45a',.5);q.beginPath();q.moveTo(x-48,340);q.lineTo(x-48,190);q.quadraticCurveTo(x,120,x+48,190);q.lineTo(x+48,340);q.closePath();q.fillStyle='#ffcf7a';q.fill();q.strokeStyle='#3a141c';q.lineWidth=9;q.stroke();q.lineWidth=5;q.beginPath();q.moveTo(x,150);q.lineTo(x,340);q.moveTo(x-48,250);q.lineTo(x+48,250);q.stroke()}}),
  layers:[
   [.14,q=>{const r=seed(31);for(let i=0;i<8;i++){const x=i*4+1;brush(q,pt([x,1],[x+.8,1],[x+.75,-11],[x+.05,-11]),'#6a2530',{x,y:-10,w:.8,h:11,dark:'#3c1420',light:'#d0694a',r,lw:0,n:16})}q.strokeStyle='#4a1a26';q.lineWidth=.35;for(const y of[-3.4,-7]){q.beginPath();q.moveTo(-1,y);q.lineTo(TW+1,y);q.stroke()}}],
   [.5,q=>{const r=seed(33);for(let i=0;i<5;i++){const x=1+i*6.4;brush(q,pt([x,1],[x+.62,1],[x+.62,-11],[x,-11]),'#7d3a2c',{x,y:-10,w:.62,h:11,dark:'#35121a',light:'#e59a5a',r,lw:.05,n:26});for(const y of[-1,-4.2,-7.4])brush(q,pt([x-.12,y],[x+.74,y],[x+.74,y-.35],[x-.12,y-.35]),'#c98a35',{x:x-.1,y:y-.35,w:.85,h:.35,dark:'#6b3a1c',light:'#ffe09a',r,n:6});q.strokeStyle='#a55a34';q.lineWidth=.3;q.beginPath();q.moveTo(x+.7,-1.9);q.lineTo(x+3,-1.9);q.quadraticCurveTo(x+3.6,-1.9,x+3.6,-2.6);q.lineTo(x+3.6,-6);q.stroke();q.strokeStyle='#ffc47a55';q.lineWidth=.07;q.beginPath();q.moveTo(x+.7,-1.98);q.lineTo(x+3,-1.98);q.stroke();clockFace(q,x+4.7,-2.5,.55);q.strokeStyle=INK;q.lineWidth=.07;q.beginPath();q.moveTo(x+4.7,-2.5);q.lineTo(x+4.7+Math.cos(i)*.3,-2.5+Math.sin(i)*.3);q.stroke();lampPost(q,x+2,2.2,r,'#2a0d16','#ffb45a')}}]],
  gears:[[3,-5.6,2.7],[10,-2.4,1.9],[17,-6.2,2.3],[24,-3.2,2.8],[29.5,-7,1.6]],
  ground:['#d99a3f','#8a4a2a','#4a1c22','#260c14'],plat:['#a8702a','#ffd98a','#e9452f']},
 {n:'חדר השעון',amb:'dust',tint:'#3a0f1a',boss:true,sky:()=>skyTex('#220a16','#6a2030','#b8462c',9,(q,r)=>{for(let i=0;i<14;i++){q.fillStyle=i%2?'#0003':'#ffb06a0f';q.fillRect(i*70,0,35,600)}}),layers:[],ground:['#d99a3f','#8a3a30','#4a1520','#260a14'],plat:['#a8702a','#ffd98a','#e9452f']}];
const cache={};
function region(i){const px=Math.min(72,Math.max(36,Math.round(Math.min(W/16,H/9)*1.15))),k=i+':'+px;if(cache[k])return cache[k];for(const o in cache)if(o.slice(0,2)===i+':')delete cache[o];const D=REGIONS[i],T={sky:D.sky(),layers:D.layers.map(([p,f],j)=>[p,tile(px,f,i*10+j)])};
  // ground strip, 8 units long
  const[a,b,c,d]=D.ground;T.ground=tile(px,(q,r)=>{const G=q.createLinearGradient(0,0,0,3);G.addColorStop(0,b);G.addColorStop(.45,c);G.addColorStop(1,d);q.fillStyle=G;q.fillRect(0,0,8,4);daub(q,0,.3,8,2.6,[b,d],60,.35,.2,r);
    if(i===0){for(let k=0;k<5;k++)brassGear(q,.8+k*1.6,1.1+r()*.9,.2+r()*.22,8,r,r(),'#5a6a50','#0d2529');q.fillStyle=a;q.beginPath();q.moveTo(-.1,-.03);q.lineTo(8.1,-.03);for(let k=32;k>=-1;k--)q.lineTo(k/4,.2+(k%2?.16:0)+(k%5?.02:.1));q.fill();q.strokeStyle='#0d2529';q.lineWidth=.045;q.stroke();daub(q,0,0,8,.16,['#b9dd86'],26,.12,.45,r);for(let k=0;k<22;k++){const x=k*.365+r()*.15;q.beginPath();q.moveTo(x-.05,.03);q.quadraticCurveTo(x,-.12,x+.06+r()*.08,-.13-r()*.14);q.quadraticCurveTo(x+.06,-.05,x+.07,.03);q.fillStyle=r()<.5?a:'#8cc56e';q.fill()}}
    else if(i===1){for(let y=0;y<4;y++)for(let x=-1;x<13;x++){const X=x*.66+(y&1)*.33;brush(q,c=>{c.moveTo(X,y*.36);c.lineTo(X+.66,y*.36);c.lineTo(X+.66,y*.36+.22);c.quadraticCurveTo(X+.33,y*.36+.62,X,y*.36+.22);c.closePath()},[a,'#b94a64','#d8656c'][Math.floor(r()*3)],{x:X,y:y*.36,w:.66,h:.5,dark:'#6b2850',light:'#ffb08a',r,ink:'#3a1b33',lw:.04,n:4})}brush(q,pt([-.1,-.02],[8.1,-.02],[8.1,.2],[-.1,.2]),'#f0b27a',{x:0,y:0,w:8,h:.2,dark:'#a4504e',light:'#fff0cc',r,ink:'#3a1b33',lw:.05,n:20})}
    else{for(let x=0;x<4;x++)brush(q,pt([x*2,.2],[x*2+2,.2],[x*2+2,1.4],[x*2,1.4]),i===3?'#7a2c30':'#80432c',{x:x*2,y:.2,w:2,h:1.2,dark:'#35121a',light:'#e08a4a',r,lw:.06,n:14});for(let x=0;x<8;x++)for(const y of[.4,1.2]){q.beginPath();q.arc(x+(x%2?-.18:.18),y,.06,0,TAU);q.fillStyle='#e8b45a';q.fill();q.strokeStyle=INK;q.lineWidth=.025;q.stroke()}brush(q,pt([-.1,-.02],[8.1,-.02],[8.1,.2],[-.1,.2]),a,{x:0,y:0,w:8,h:.22,dark:'#8a4a1c',light:'#fff0b0',r,lw:.05,n:24})}
  },50+i,8,4);
  T.gear=canvas(360,360);{const q=T.gear.getContext('2d');q.scale(170,170);q.translate(360/340,360/340);brassGear(q,0,0,1,14,seed(5),0,'#8f4a30','#3a141c')}
  // blurred foreground: painted very small, then scaled up
  T.fore=tile(9,(q,r)=>{q.fillStyle=D.tint;for(let k=0;k<7;k++){const x=k*4.6+r()*2;q.beginPath();if(i===0){puffP(x,.95,1.3+r(),.42,7)(q)}else if(i===1)pt([x,1.2],[x+1.8,1.2],[x+1.7,.5],[x+.9,.25],[x+.1,.5])(q);else gearP(x,1.1,.75+r()*.35,9)(q);q.fill()}for(let k=0;k<4;k++){const x=k*8+r()*3;q.beginPath();if(i===0)puffP(x,-9.7,2.2,.8,9)(q);else pt([x,-10],[x+3,-10],[x+2.8,-9.3],[x+.2,-9.5])(q);q.fill()}},70+i);
  return cache[k]=T}
function layer(tex,p,vw,shift=0){const s=camPos*p+shift,l=s-vw,x0=Math.floor(l/TW);for(let k=x0;k*TW<s+vw;k++)g.drawImage(tex,camPos+k*TW-s,-(TH-1),TW+.02,TH)}
let camPos=0;
// g is already moved to the camera; u is pixels per unit
function scenery(i,t,cam,vw,u){camPos=cam;const T=region(i),D=REGIONS[i],top=H/2/u+3.25;
  g.drawImage(T.sky,cam-vw-.6,-top-.6,vw*2+1.2,top+2.2);
  if(D.boss){const X=cam+(8-cam)*.9;glowP(g,X,-4.4,7.5,'#ffb45a',.75);g.save();g.translate(X,-4.4);g.rotate(t*.05);g.drawImage(T.gear,-5.2,-5.2,10.4,10.4);g.restore();clockFace(g,X,-4.4,3.7,'#ffd58a','#3a141c');g.save();g.translate(X,-4.4);g.strokeStyle='#3a141c';for(const[a,l,w]of[[t*.5,2.7,.16],[t*.042,1.8,.28]]){g.lineWidth=w;g.beginPath();g.moveTo(0,0);g.lineTo(Math.sin(a)*l,-Math.cos(a)*l);g.stroke()}g.restore();g.fillStyle='#4a152033';g.fillRect(cam-vw-1,-top-1,vw*2+2,top+3)}
  if(D.gears)for(const[x,y,r]of D.gears)for(let k=-1;k<9;k++){const X=cam+x+k*32-cam*.28;if(Math.abs(X-cam)<vw+r+1){g.save();g.translate(X,y);g.rotate(t*(x%2?.22:-.18)+x);g.drawImage(T.gear,-r*1.06,-r*1.06,r*2.12,r*2.12);g.restore()}}
  T.layers.forEach(([p,c])=>layer(c,p,vw));
  if(i===0||i===1){const G=g.createLinearGradient(0,-3.2,0,0);G.addColorStop(0,i?'#ffb07a00':'#8fd8c000');G.addColorStop(1,i?'#ffb07a55':'#8fd8c044');g.fillStyle=G;g.fillRect(cam-vw-1,-3.2,vw*2+2,3.3)}
  // drifting life in the air
  for(let k=0;k<22;k++){const sx=((k*7.31+t*(D.amb==='leaf'?1.1:.25)-cam*.7)%(vw*2+4)+vw*2+4)%(vw*2+4),x=cam-vw-2+sx,y=-(.4+((k*2.17+(D.amb==='leaf'?-t*.35:Math.sin(t*.7+k)*.5))%7+7)%7);
    if(D.amb==='fly'){const a=Math.max(0,Math.sin(t*1.6+k*2.1));glowP(g,x,y,.34,'#f7ff9a',a*.8);g.fillStyle='#fdffd0';g.globalAlpha=a;g.fillRect(x-.03,y-.03,.06,.06);g.globalAlpha=1}
    else if(D.amb==='leaf'){g.save();g.translate(x,y);g.rotate(t*2+k);g.scale(1,Math.cos(t*3+k));g.beginPath();g.ellipse(0,0,.13,.06,0,0,TAU);g.fillStyle=k%2?'#ffcf7a':'#f0705c';g.fill();g.restore()}
    else{g.globalAlpha=.25+Math.sin(t+k)*.2;g.fillStyle='#ffd9a0';g.beginPath();g.arc(x,y,.035,0,TAU);g.fill();g.globalAlpha=1}}
}
function groundStrip(i,a,b){const T=region(i).ground,px=T.width/8;for(let x=a;x<b-.001;){const o=((x%8)+8)%8,n=Math.min(b-x,8-o);g.drawImage(T,o*px,0,Math.max(1,n*px),T.height,x,-3,n+.015,4*1);x+=n}}
// the strip's own ground line is 3 units down in the texture
function foreground(i,t,cam,vw){camPos=cam;layer(region(i).fore,1.35,vw)}
function ledge(i,w,t,k){const[c,l,a]=REGIONS[i].plat;g.save();
  if(k==='f'){g.setLineDash([.16,.1])}
  g.beginPath();g.moveTo(-w-.06,.02);g.quadraticCurveTo(0,-.03,w+.06,.02);g.lineTo(w-.02,.3);g.quadraticCurveTo(0,.52,-w+.02,.3);g.closePath();g.fillStyle=c;g.fill();ink(.07);g.setLineDash([]);
  g.save();g.clip();g.fillStyle='#0003';g.fillRect(-w,.24,w*2,.4);for(let x=-w+.35;x<w;x+=.55)line([[x,.08],[x+.06,.4]],'#0003',.05);g.restore();
  line([[-w+.08,.09],[w-.08,.09]],l,.07);
  if(i===0)for(let x=-w+.1;x<w;x+=.3)shape([[x,.03],[x+.05,-.13],[x+.13,.03]],a,0);if(k==='m'){cog(0,.42,.26,t*2,'#f0c25e',8,.05);circ(0,.42,.08,INK,0)}else if(i>1)for(const x of[-w+.2,w-.2])circ(x,.2,.06,a,.03);
  if(k==='f')line([[-w*.3,.12],[-w*.1,.24],[w*.05,.14],[w*.3,.3]],INK,.04);g.restore()}

// ---- world map: 2500 x 1000 ----
const MW=2500,MH=1000;
const PATH=[[210,770],[330,745],[440,705],[560,640],[660,600],[740,665],[830,765],[950,775],[1070,705],[1160,610],[1250,560],[1350,610],[1460,700],[1570,690],[1690,610],[1770,660],[1860,745],[1960,700],[2050,610],[2130,540],[2200,470]];
const STOPS=[2,4,6,8,10,12,14,16,18,20]; // path points of the nine stages and the tower
function buildMap(){
  const k=1.15,c=canvas(MW*k,MH*k),q=c.getContext('2d'),r=seed(77);q.scale(k,k);q.lineCap=q.lineJoin='round';
  let G=q.createLinearGradient(0,0,0,MH);G.addColorStop(0,'#1d5a6a');G.addColorStop(1,'#0f3a4a');q.fillStyle=G;q.fillRect(0,0,MW,MH);daub(q,0,0,MW,MH,['#2f7f8a','#123f50'],260,90,.12,r);
  for(let i=0;i<150;i++){const x=r()*MW,y=r()*MH;q.strokeStyle='#8fd3d044';q.lineWidth=2.5;q.beginPath();q.moveTo(x,y);q.quadraticCurveTo(x+12,y-7,x+24,y);q.quadraticCurveTo(x+36,y-7,x+48,y);q.stroke()}
  const coast=(dx,dy,g0)=>z=>{const n=90;for(let i=0;i<=n;i++){const a=i/n*TAU,R=1+Math.sin(a*5+1)*.05+Math.sin(a*9)*.035+Math.sin(a*17+2)*.015,x=1230+Math.cos(a)*(1180+g0)*R+dx,y=600+Math.sin(a)*(385+g0)*R+dy;i?z.lineTo(x,y):z.moveTo(x,y)}z.closePath()};
  q.beginPath();coast(0,44,34)(q);q.fillStyle='#7fd0c844';q.fill();q.beginPath();coast(0,38,14)(q);q.fillStyle='#bfeee066';q.fill();
  brush(q,coast(0,34,0),'#7a4c3a',{x:50,y:220,w:2360,h:820,dark:'#3b2230',light:'#d59a62',r,lw:7,n:120});
  q.save();q.beginPath();coast(0,0,0)(q);q.clip();
  const land=(x0,x1,a,b)=>{const L=q.createLinearGradient(x0,0,x1,0);L.addColorStop(0,a);L.addColorStop(1,b);return L};
  G=q.createLinearGradient(0,0,MW,0);G.addColorStop(0,'#4f9a62');G.addColorStop(.33,'#5da867');G.addColorStop(.4,'#e0b06a');G.addColorStop(.6,'#df9a62');G.addColorStop(.67,'#8a4650');G.addColorStop(1,'#6a2f42');q.fillStyle=G;q.fillRect(0,0,MW,MH);
  daub(q,0,180,900,860,['#2f7a5a','#8cc56e','#3f8a5e'],330,42,.2,r);daub(q,940,180,620,860,['#f4cf8a','#c27a50','#e8bd7a'],230,40,.2,r);daub(q,1580,180,900,860,['#4a1f36','#b0605a','#7d3a4a'],280,42,.2,r);q.restore();
  q.beginPath();coast(0,0,0)(q);q.strokeStyle=INK;q.lineWidth=5;q.stroke();
  // river between forest and town, with a bridge on the road
  q.save();q.beginPath();coast(0,32,0)(q);q.clip();const riv=()=>{q.beginPath();q.moveTo(890,120);q.bezierCurveTo(980,360,830,500,905,650);q.bezierCurveTo(950,770,830,870,900,1080)};riv();q.strokeStyle=INK;q.lineWidth=70;q.stroke();riv();q.strokeStyle='#3fa3ac';q.lineWidth=60;q.stroke();riv();q.strokeStyle='#8fdcd8';q.lineWidth=12;q.setLineDash([50,70]);q.stroke();q.setLineDash([]);q.restore();
  // road
  const road=()=>{q.beginPath();q.moveTo(PATH[0][0],PATH[0][1]);for(let i=1;i<PATH.length-1;i++){const a=PATH[i],b=PATH[i+1];q.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2)}q.lineTo(...PATH[PATH.length-1])};
  road();q.strokeStyle='#0004';q.lineWidth=66;q.stroke();road();q.strokeStyle=INK;q.lineWidth=54;q.stroke();road();q.strokeStyle='#d8b27c';q.lineWidth=45;q.stroke();road();q.strokeStyle='#f0d5a0';q.lineWidth=26;q.stroke();for(let i=0;i<230;i++){const a=PATH[Math.floor(r()*(PATH.length-1))],j=PATH.indexOf(a),b=PATH[j+1],u=r();q.fillStyle=r()<.5?'#b48a5a':'#fff0c8';q.globalAlpha=.6;q.beginPath();q.ellipse(a[0]+(b[0]-a[0])*u+(r()-.5)*24,a[1]+(b[1]-a[1])*u+(r()-.5)*22,4+r()*3,2.5,0,0,TAU);q.fill()}q.globalAlpha=1;
  brush(q,pt([845,748],[968,748],[968,806],[845,806]),'#9a6238',{x:845,y:748,w:123,h:58,dark:'#4a2a20',light:'#ffcf8a',r,lw:5,n:24});for(let x=858;x<965;x+=14){q.strokeStyle='#4a2a20';q.lineWidth=3;q.beginPath();q.moveTo(x,750);q.lineTo(x,804);q.stroke()}
  // props, painted back to front
  const near=(x,y,d)=>PATH.some((p,i)=>{const b=PATH[i+1];if(!b)return Math.hypot(p[0]-x,p[1]-y)<d;const L=(b[0]-p[0])**2+(b[1]-p[1])**2,u=Math.max(0,Math.min(1,((x-p[0])*(b[0]-p[0])+(y-p[1])*(b[1]-p[1]))/L));return Math.hypot(p[0]+(b[0]-p[0])*u-x,p[1]+(b[1]-p[1])*u-y)<d});
  const inside=(x,y)=>((x-1230)/1110)**2+((y-590)/330)**2<1,all=[],F2={...FOREST,lw:.07,leaf:['#2f8a62','#3f9a60','#237a62']};
  const unit=(x,y,s,f)=>all.push([y,()=>{q.save();q.translate(x,y);q.fillStyle='#0003';q.beginPath();q.ellipse(6,2,s*.9,s*.28,0,0,TAU);q.fill();q.scale(s,s);f();q.restore()}]);
  for(let i=0;i<150;i++){const x=80+r()*770,y=250+r()*690;if(inside(x,y)&&!near(x,y-14,62)&&!near(x,y-50,50)&&!near(x,y-90,40)&&Math.abs(x-895)>70&&Math.hypot(x-190,y-720)>90)unit(x,y,17+r()*13,()=>tree(q,0,0,1,r,F2,r()<.12))}
  for(let i=0;i<46;i++){const x=990+r()*570,y=300+r()*620;if(inside(x,y)&&!near(x,y-24,78)&&!near(x,y-75,62)&&!near(x,y-120,40)&&!all.some(a=>a[2]&&Math.hypot(a[2]-x,a[0]-y)<62)){unit(x,y,24+r()*7,()=>house(q,-1,0,2,1.5+r()*1.4,r,{...TOWN,lw:.07}));all[all.length-1][2]=x}}
  for(let i=0;i<60;i++){const x=1610+r()*780,y=290+r()*640;if(inside(x,y)&&!near(x,y-14,70)&&Math.hypot(x-2200,y-400)>120){const s=20+r()*24;unit(x,y,s,()=>r()<.4?brassGear(q,0,-.5,1,10,r,r(),'#b9802d'):brush(q,z=>{z.moveTo(-.9,.1);z.lineTo(-.5,-1.2-r()*.4);z.lineTo(-.05,-.8);z.lineTo(.3,-1.9);z.lineTo(.9,.1);z.closePath()},'#7d3a4a',{x:-.9,y:-1.8,w:1.8,h:1.9,dark:'#3a1626',light:'#e08a6a',r,lw:.08,n:18}))}}
  all.sort((a,b)=>a[0]-b[0]).forEach(a=>a[1]());
  // home
  q.save();q.translate(150,752);q.scale(34,34);house(q,-1,0,2.3,1.6,r,{...TOWN,wall:['#f6e3b8'],roof:['#e9452f'],lw:.07});brush(q,pt([.45,.2],[.95,.2],[.95,-.7],[.45,-.7]),'#5a2f24',{x:.45,y:-.7,w:.5,h:.9,dark:INK,light:'#c98a5a',r,lw:.06,n:6});q.restore();
  // the Watchmaker's tower
  q.save();q.translate(2200,452);q.scale(46,46);glowP(q,0,-5,5,'#ffb45a',.35);const o={r,lw:.09,dark:'#2f0f1c',light:'#e0705a'};brush(q,pt([-1.5,.2],[1.5,.2],[1.1,-5],[-1.1,-5]),'#7a2836',{...o,x:-1.5,y:-5,w:3,h:5.2,n:50});for(const y of[-1.6,-3.2])brush(q,pt([-1.5,y],[1.5,y],[1.45,y-.3],[-1.45,y-.3]),'#c98a35',{...o,x:-1.5,y:y-.3,w:3,h:.3,light:'#ffe09a'});brush(q,pt([-1.6,-5],[1.6,-5],[.2,-7.8],[0,-8.4],[-.2,-7.8]),'#d99a2b',{...o,x:-1.6,y:-8.4,w:3.2,h:3.4,light:'#fff0b0',dark:'#7a4018',n:36});brassGear(q,-1.75,-2.6,.8,10,r,.2);brassGear(q,1.8,-3.5,.65,9,r,.1);clockFace(q,0,-4.1,.85);brush(q,z=>{z.moveTo(-.5,.2);z.lineTo(-.5,-.8);z.quadraticCurveTo(0,-1.5,.5,-.8);z.lineTo(.5,.2);z.closePath()},'#1a0c14',{...o,x:-.5,y:-1.2,w:1,h:1.4,light:'#5a2030'});q.restore();
  // vignette of old paper
  G=q.createRadialGradient(MW/2,MH/2,500,MW/2,MH/2,1500);G.addColorStop(0,'#0000');G.addColorStop(1,'#04141c99');q.fillStyle=G;q.fillRect(0,0,MW,MH);return c}
let mapTex;
function drawWorld(m,t,S){ // S: {open: index of the last open stop, done(i), names}
  mapTex=mapTex||buildMap();const s=Math.max(W/1150,H/690),vw=W/s,vh=H/s,cx=Math.max(vw/2,Math.min(MW-vw/2,m.cx)),cy=Math.max(vh/2,Math.min(MH-vh/2,m.cy));
  g.save();g.scale(s,s);g.translate(vw/2-cx,vh/2-cy);g.lineCap=g.lineJoin='round';g.drawImage(mapTex,0,0,MW,MH);
  // river glints, smoke, tower hands and light
  for(let i=0;i<12;i++){const a=(t*.12+i/12)%1,y=240+a*760,x=895+Math.sin(y/95)*24;g.globalAlpha=Math.sin(a*Math.PI)*.7;line([[x-9,y],[x+9,y+3]],'#e8fffa',3);g.globalAlpha=1}
  for(const[x,y]of[[190,650],[1085,480],[1390,470],[1300,800]])for(let i=0;i<4;i++){const a=(t*.22+i/4)%1;g.globalAlpha=(1-a)*.45;circ(x+Math.sin(a*5+i)*9+a*16,y-a*62,5+a*13,'#fff4dc',0);g.globalAlpha=1}
  for(const[a,l,w]of[[t*.7,28,5],[t*.06,19,7]])line([[2200,263.4],[2200+Math.sin(a)*l,263.4-Math.cos(a)*l]],INK,w);
  // stops
  STOPS.forEach((p,i)=>{if(i===9)return;const[x,y]=PATH[p],open=i<=S.open,done=S.done(i);oval(x+3,y+9,31,13,'#0005',0);oval(x,y+4,28,13,INK,0);oval(x,y,28,13,done?'#f0c25e':open?'#fff3cf':'#77808a',3);if(done){oval(x,y-1,18,8,'#ffe39a',2)}else if(open){g.globalAlpha=.5+Math.sin(t*4)*.4;g.beginPath();g.ellipse(x,y,37+Math.sin(t*4)*4,18,0,0,TAU);g.strokeStyle='#fff';g.lineWidth=4;g.stroke();g.globalAlpha=1}
    if(done){line([[x+17,y],[x+17,y-52]],INK,6);line([[x+17,y],[x+17,y-52]],'#c98a35',3);const f=Math.sin(t*5+i)*4;shape([[x+17,y-52],[x+52,y-46+f],[x+44,y-38+f*.6],[x+52,y-28+f],[x+17,y-28]],RED,3);g.font='700 20px Karantina,Impact';g.textAlign='center';g.fillStyle='#fff';g.fillText(done.g,x+31,y-33+f*.5)}
    if(!open){g.font='700 24px Karantina,Impact';g.textAlign='center';g.fillStyle=INK;g.fillText(i+1,x,y+7)}else if(!done){g.font='700 24px Karantina,Impact';g.textAlign='center';g.fillStyle=INK;g.fillText(i+1,x,y+7)}});
  g.save();g.translate(m.x,m.y);oval(0,2,20,6,'#0006',0);g.scale(40,40);m.hero(t);g.restore();
  for(let i=0;i<7;i++){const x=(i*430+t*13)%(MW+500)-250,y=130+(i*211)%800;g.globalAlpha=.2;g.beginPath();puffP(x+30,y+90,95,22,9)(g);g.fillStyle='#04141c';g.fill();g.globalAlpha=.42;g.beginPath();puffP(x,y,95,25,9)(g);g.fillStyle='#fff8e6';g.fill();g.globalAlpha=1}
  g.textAlign='center';g.direction='rtl';g.lineJoin='round';for(const[n,x,y]of[['היער המכני',420,470],['גגות העיר',1260,420],['הרי הגלגלים',1840,470],['מגדל השען',2200,530]]){g.font='700 46px Karantina,Impact';g.lineWidth=9;g.strokeStyle=INK;g.strokeText(n,x,y);g.fillStyle=BONE;g.fillText(n,x,y)}
  g.restore()}
