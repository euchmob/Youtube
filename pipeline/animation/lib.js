
const W=1080,H=1920,c=document.getElementById('c'),x=c.getContext('2d');
const cl=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,t)=>{t=cl((t-a)/(b-a));return t*t*(3-2*t)};
const R=i=>{let s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s)};
function lg(y0,y1,st){let g=x.createLinearGradient(0,y0,0,y1);st.forEach(([p,k])=>g.addColorStop(p,k));return g}
function glow(X,Y,r,col,a){x.save();x.globalCompositeOperation='lighter';x.globalAlpha=a;let g=x.createRadialGradient(X,Y,0,X,Y,r);g.addColorStop(0,col);g.addColorStop(.35,col+'66');g.addColorStop(1,col+'00');x.fillStyle=g;x.fillRect(X-r,Y-r,2*r,2*r);x.restore()}
function dia(X,Y,w,h){x.beginPath();x.moveTo(X,Y-h);x.lineTo(X+w,Y);x.lineTo(X,Y+h);x.lineTo(X-w,Y);x.closePath()}
function sky(t){x.fillStyle=lg(0,H,[[0,'#0b1030'],[.3,'#3a1a52'],[.52,'#a02a4c'],[.68,'#f0683e'],[.8,'#ffc070']]);x.fillRect(-200,-200,W+400,H+400);
 for(let i=0;i<90;i++){x.globalAlpha=.25+.6*Math.abs(Math.sin(t*1.5+i));x.fillStyle='#ffe9d0';x.beginPath();x.arc(R(i)*W,R(i+200)*760,1+R(i+9)*2.4,0,7);x.fill()}x.globalAlpha=1;
 // flat ribbon clouds
 for(let k=0;k<7;k++){let y=430+k*125,dx=((t*(14+k*7)+R(k)*900)%1700)-500;x.fillStyle=['#5b2560','#7a2a5c','#94304f','#c04a4c','#e0694a','#f58a56','#ffb070'][k];x.globalAlpha=.55;
  for(let j=0;j<2;j++){let X=dx+j*800-250,w=520+R(k+j*5)*300,h=26+R(k*3+j)*26;x.beginPath();x.moveTo(X,y);x.bezierCurveTo(X+w*.2,y-h*2,X+w*.45,y-h*.3,X+w*.6,y-h*1.5);x.bezierCurveTo(X+w*.8,y-h*2,X+w*.9,y,X+w,y);x.bezierCurveTo(X+w*.7,y+h*.5,X+w*.3,y+h*.5,X,y);x.fill()}}x.globalAlpha=1}
function anomaly(X,Y,s,t){let p=1+.035*Math.sin(t*5);glow(X,Y,s*3.1,'#ff2038',.75);
 // rays
 x.save();x.globalCompositeOperation='lighter';x.translate(X,Y);for(let i=0;i<14;i++){let a=i/14*6.283+t*.12,l=s*(2+R(i)*1.3+.3*Math.sin(t*3+i));x.fillStyle='rgba(255,60,60,.07)';x.beginPath();x.moveTo(0,0);x.lineTo(Math.cos(a-.05)*l,Math.sin(a-.05)*l);x.lineTo(Math.cos(a+.05)*l,Math.sin(a+.05)*l);x.fill()}x.restore();
 for(let k=3;k>0;k--){x.strokeStyle=['','#ffd0b0','#ff4a4a','#a01030'][k];x.lineWidth=s*.022*(4-k);x.globalAlpha=1-k*.2;let q=p*(1+k*.2+.05*Math.sin(t*3-k));dia(X,Y,s*.62*q,s*q);x.stroke()}x.globalAlpha=1;
 let g=x.createLinearGradient(X-s*.6,Y-s,X+s*.6,Y+s);g.addColorStop(0,'#ff5a4a');g.addColorStop(.5,'#c00d2c');g.addColorStop(1,'#4a0420');x.fillStyle=g;dia(X,Y,s*.62*p,s*p);x.fill();
 x.fillStyle='rgba(255,150,120,.38)';x.beginPath();x.moveTo(X,Y-s*p);x.lineTo(X-s*.62*p,Y);x.lineTo(X-s*.33,Y);x.lineTo(X,Y-s*.55);x.fill();
 x.fillStyle='#08030c';dia(X,Y,s*.34,s*.56);x.fill();x.strokeStyle='#ff8a6a';x.lineWidth=s*.016;x.stroke();
 for(let i=0;i<30;i++){let a=i*2.4+t*(.35+R(i)*.5),r=s*(1.15+R(i+40)*.95),px=X+Math.cos(a)*r,py=Y+Math.sin(a)*r*.75,z=s*(.02+R(i+7)*.055);x.fillStyle=i%3?'#1a0614':'#ff4a44';dia(px,py,z*.6,z);x.fill()}}
function ridge(y,amp,seed,col,off=0){x.fillStyle=col;x.beginPath();x.moveTo(-200,H+200);for(let i=-10;i<=62;i++){let u=i*20;x.lineTo(u,y-amp*(Math.sin((u+off)*.0061+seed)+.55*Math.sin((u+off)*.0143+seed*2.3)+.22*Math.sin((u+off)*.041+seed*5)))}x.lineTo(W+200,H+200);x.fill()}
function city(y,t){ // fortress haven
 for(let L=0;L<3;L++){let col=['#7c2c50','#4c1c46','#2a1236'][L];x.fillStyle=col;for(let i=0;i<13;i++){let X=-60+i*96+R(i+L*30)*50,w=58+R(i+L*50)*56,mid=1-Math.abs(X-W/2)/760,h=(130+R(i*3+L)*230)*(.45+mid)*(1-L*.18),yy=y+L*85;x.fillStyle=col;x.fillRect(X,yy-h,w,h+300);
   for(let r=0;r<2;r++){let ry=yy-h+r*64,o=22-r*3;x.beginPath();x.moveTo(X-o,ry+8);x.quadraticCurveTo(X+w*.3,ry-4,X+w/2,ry-46);x.quadraticCurveTo(X+w*.7,ry-4,X+w+o,ry+8);x.fill()}
   for(let k=0;k<7;k++)if(R(i*11+k+L*70)>.42){x.fillStyle='#ffc46a';x.globalAlpha=.55+.4*Math.sin(t*2+k+i);x.fillRect(X+12+(k%2)*(w*.45),yy-h+30+k*30,8,14);x.globalAlpha=1;x.fillStyle=col}}}
 x.fillStyle='#1a0b28';x.beginPath();x.moveTo(-200,y+230);x.quadraticCurveTo(W/2,y+120,W+200,y+230);x.lineTo(W+200,H+200);x.lineTo(-200,H+200);x.fill();
 x.fillStyle='#2c1338';for(let i=0;i<22;i++){x.fillRect(-30+i*54,y+155+Math.pow((i-10.5)/10.5,2)*46,30,40)}}
function girl(X,Y,s,t,who){x.save();x.translate(X,Y);x.scale(s,s);let w=Math.sin(t*3+who)*10,w2=Math.sin(t*4.1+who*2)*14,dir=1;
 let cloak=who?['#1f7f86','#0c3546']:['#4f8a45','#193c33'];
 x.lineCap='round';x.lineWidth=20;x.strokeStyle='#1c1020';x.beginPath();x.moveTo(-17,-90);x.lineTo(-20,0);x.stroke();
 if(who){x.beginPath();x.moveTo(17,-90);x.lineTo(20,0);x.stroke()}else{x.lineWidth=9;x.strokeStyle='#b9c0c8';x.beginPath();x.moveTo(17,-95);x.lineTo(19,-20);x.quadraticCurveTo(18,0,34,0);x.stroke()}
 x.fillStyle=lg(-300,-40,[[0,cloak[0]],[1,cloak[1]]]);x.beginPath();x.moveTo(-24,-292);x.bezierCurveTo(-66,-280,-66,-180,-72,-70);x.bezierCurveTo(-30,-52+w*.4,10,-80,50+w,-56);x.bezierCurveTo(100+w,-50+w2,130+w2,-76,164+w2*1.6,-104+w);x.bezierCurveTo(98+w,-150,68,-272,24,-292);x.fill();
 x.strokeStyle='rgba(0,0,0,.28)';x.lineWidth=4;for(let k=0;k<3;k++){x.beginPath();x.moveTo(-8+k*14,-270);x.quadraticCurveTo(0+k*28,-170,-28+k*50+w*.7,-72);x.stroke()}
 x.fillStyle=who?'#e9d9a8':'#c9a24a';x.beginPath();x.ellipse(0,-288,36,14,0,0,7);x.fill();
 x.fillStyle='#8a5238';x.fillRect(-10,-312,20,24);
 x.fillStyle='#24121c';x.beginPath();x.ellipse(0,-342,37,42,0,0,7);x.fill();
 if(who){x.beginPath();x.moveTo(-10,-378);x.bezierCurveTo(30,-410,70+w,-372,112+w2,-330+w);x.bezierCurveTo(74+w,-342,40,-346,8,-356);x.fill();x.fillStyle='#e9d9a8';x.fillRect(-6,-384,18,10)}
 else{x.beginPath();x.moveTo(-37,-344);x.bezierCurveTo(-52,-300,-34,-286,-14,-292);x.bezierCurveTo(10,-284,36+w,-284,62+w,-298);x.bezierCurveTo(40,-320,40,-340,36,-350);x.fill();x.strokeStyle='#ffc93c';x.lineWidth=10;x.beginPath();x.ellipse(0,-352,37,12,0,.1,3.04);x.stroke()}
 // rim light
 x.strokeStyle='#ff7a58';x.lineWidth=4;x.beginPath();x.ellipse(0,-342,37,42,0,-2.6,-.6);x.stroke();x.beginPath();x.moveTo(-24,-292);x.bezierCurveTo(-66,-280,-66,-180,-72,-70);x.stroke();x.restore()}
function embers(t,n=60){x.save();x.globalCompositeOperation='lighter';for(let i=0;i<n;i++){let X=(R(i)*1300+t*(60+R(i+3)*160))%1250-80,Y=H-((R(i+60)*H+t*(50+R(i+8)*170))%(H+60)),r=1.5+R(i+5)*5;x.globalAlpha=.3+.6*Math.abs(Math.sin(t*4+i));x.fillStyle=i%2?'#ff7040':'#ff3048';dia(X+Math.sin(t*2+i)*16,Y,r,r*1.7);x.fill()}x.restore()}
function eye0(t){ // t 0..: pull back from pupil
 let z=mix(7.5,1,1-Math.pow(1-cl(t/1.7),4))*(1-.018*t),blink=1-.97*Math.exp(-Math.pow((t-2.55)/.085,2)),wide=ss(2.7,3.0,t)*.14;
 x.save();x.translate(W/2,H*.46);x.scale(z,z);let sk=x.createRadialGradient(-160,-60,60,0,0,1300);sk.addColorStop(0,'#b56f4a');sk.addColorStop(.5,'#7f4238');sk.addColorStop(1,'#2a1230');x.fillStyle=sk;x.fillRect(-1200,-1500,2400,3200);
 x.fillStyle='rgba(255,60,50,.20)';x.beginPath();x.moveTo(-700,-1200);x.bezierCurveTo(-260,-500,-330,200,-560,1300);x.lineTo(-900,1300);x.lineTo(-900,-1200);x.fill();
 // nose shadow & cheek
 x.fillStyle='rgba(50,14,44,.45)';x.beginPath();x.moveTo(560,-300);x.bezierCurveTo(440,60,470,420,330,680);x.bezierCurveTo(420,760,560,740,700,700);x.lineTo(700,-300);x.fill();
 let up=250*(blink+wide),lo=165*mix(.75,1,blink);
 const shape=()=>{x.beginPath();x.moveTo(-430,40);x.bezierCurveTo(-270,-up*1.25,150,-up*1.35,420,-10);x.bezierCurveTo(230,lo*1.25,-190,lo*1.35,-430,40)};
 x.fillStyle='rgba(60,18,44,.55)';x.beginPath();x.moveTo(-480,40);x.bezierCurveTo(-300,-430,190,-450,480,-40);x.bezierCurveTo(240,270,-240,290,-480,40);x.fill();
 x.save();shape();x.clip();x.fillStyle=lg(-240,200,[[0,'#b98f98'],[.4,'#fff0e2'],[1,'#e8b8a8']]);x.fillRect(-500,-400,1000,800);
 let jx=Math.sin(t*23)*1.5;x.translate(jx,-15);let g=x.createRadialGradient(0,0,40,0,0,200);g.addColorStop(0,'#f4ffa0');g.addColorStop(.35,'#5fd06a');g.addColorStop(.75,'#117a5c');g.addColorStop(1,'#06302f');x.fillStyle=g;x.beginPath();x.arc(0,0,198,0,7);x.fill();
 for(let i=0;i<70;i++){let a=i/70*6.283;x.strokeStyle=i%2?'rgba(230,255,170,.4)':'rgba(4,50,46,.45)';x.lineWidth=3+R(i)*3;x.beginPath();x.moveTo(Math.cos(a)*(88+R(i)*24),Math.sin(a)*(88+R(i)*24));x.lineTo(Math.cos(a)*(140+R(i+4)*50),Math.sin(a)*(140+R(i+4)*50));x.stroke()}
 x.strokeStyle='#062422';x.lineWidth=14;x.beginPath();x.arc(0,0,194,0,7);x.stroke();
 let pu=1+.08*Math.sin(t*5);let red=ss(2.7,3.1,t);if(red){glow(0,0,260,'#ff2038',red*.9)}x.fillStyle='#08030c';dia(0,0,58*pu,100*pu);x.fill();x.strokeStyle=red>.3?'#ff5a4a':'#e8ff9a';x.lineWidth=6;x.stroke();
 x.fillStyle='rgba(255,255,255,.95)';x.beginPath();x.ellipse(-78,-88,34,24,-.5,0,7);x.fill();x.beginPath();x.arc(82,78,12,0,7);x.fill();
 x.fillStyle='rgba(40,8,36,.4)';x.fillRect(-600,-420,1200,250+(1-blink)*250);x.restore();
 x.strokeStyle='#1c0a18';x.lineCap='round';x.lineWidth=30;x.beginPath();x.moveTo(-440,46);x.bezierCurveTo(-270,-up*1.25,150,-up*1.35,425,-12);x.stroke();x.lineWidth=7;x.beginPath();x.moveTo(-400,60);x.bezierCurveTo(-190,lo*1.35,230,lo*1.25,418,-4);x.stroke();
 x.fillStyle='#1c0a18';for(let i=0;i<8;i++){let u=i/7,X=mix(-430,-140,u),Y=mix(38,-up*.93+15,Math.sqrt(u));x.beginPath();x.moveTo(X-12,Y+12);x.quadraticCurveTo(X-45,Y-25,X-88+u*42,Y-58-u*34);x.quadraticCurveTo(X-20,Y-34,X+18,Y-6);x.fill()}
 x.beginPath();x.moveTo(-500,-330);x.bezierCurveTo(-260,-530,150,-530,440,-350);x.bezierCurveTo(160,-450,-230,-440,-500,-330);x.fill();
 x.strokeStyle='rgba(40,12,36,.55)';x.lineWidth=9;x.beginPath();x.moveTo(-410,-90);x.bezierCurveTo(-250,-340,160,-360,400,-130);x.stroke();x.restore()}
