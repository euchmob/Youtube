// Upgrades come in small ranks. r = rank the text describes (1, 2, 3).
const UPS={
 giant:{n:'מטבע כבד',me:r=>`המטבעות חזקים ב־${r*10}% וגדולים מעט`,boss:'גלגלי שיניים קצת יותר גדולים'},
 rapid:{n:'אצבע זריזה',me:r=>`יורים מהר יותר ב־${r*7}%`,boss:'נח קצת פחות בין התקפות'},
 speed:{n:'נעליים מכונפות',me:r=>`רצים מהר יותר ב־${r*5}%`,boss:'זז קצת יותר מהר'},
 slow:{n:'שעון כיס',me:r=>`אחרי התחמקות הזמן מאט ל־${[.5,.75,1][r-1]} שנייה`,boss:'משאיר שלולית זמן מדי פעם'},
 triple:{n:'שלישייה',me:r=>`כל ירייה ${['חמישית','רביעית','שלישית'][r-1]} יוצאת משולשת`,boss:'זורק עוד גלגל שיניים באוויר'},
 homing:{n:'מטבע עם כנפיים',me:r=>['המטבעות מתעקמים קצת אל האויב','המטבעות מתעקמים יותר','המטבעות רודפים באמת'][r-1],boss:'גלגלי השיניים מתעקמים אליך קצת'},
 hearts:{n:'טלאי לב',me:r=>'עוד לב אחד',boss:'עוד 10% חיים'},
 vamp:{n:'ניבים',me:r=>`כל ${[90,70,55][r-1]} נזק מחזירים לב`,boss:'כל פגיעה בך מרפאת אותו קצת'},
 shield:{n:'בועת מגן',me:r=>`חוסמת פגיעה, נטענת ב־${[24,18,13][r-1]} שניות`,boss:'מתכסה בשריון לרגע'},
 blink:{n:'צעד כפול',me:r=>`התחמקות שנייה, נטענת ב־${[5,3.5,2.5][r-1]} שניות`,boss:'לפעמים נעלם ומופיע בצד השני'},
 bird:{n:'קוקייה',me:r=>`ציפור שיורה כל ${[2.4,1.8,1.4][r-1]} שניות`,boss:'קורא לקוקייה שתעזור לו'},
 boom:{n:'מטבע פצצה',me:r=>`כל ירייה ${['שביעית','חמישית','רביעית'][r-1]} מתפוצצת`,boss:'גלגלי השיניים מתפוצצים לרסיסים'}};
// one choice after each stage; from the seventh on, pairs return as rank 2
const PAIR_SEQ=[['giant','rapid'],['speed','slow'],['triple','homing'],['hearts','vamp'],['shield','blink'],['bird','boom'],['giant','rapid'],['triple','homing'],['hearts','boom']];
const SHOP=[
 {id:'dmg',n:'מטבע מושחז',d:'עוד 4% נזק',cost:[2,3,4,5]},
 {id:'hp',n:'כפתור מזל',d:'עוד לב אחד, לתמיד',cost:[4,8]},
 {id:'meter',n:'קפיץ מתוח',d:'מכת־העל נטענת מהר יותר ב־10%',cost:[2,3,4]},
 {id:'parry',n:'כפפות דביקות',d:'קל יותר לעשות פארי',cost:[2,4]},
 {id:'card',n:'קלף בשרוול',d:'מתחילים כל שלב עם עוד קלף',cost:[2,3]}];

// Building blocks for stages. w width, p pits [x0,x1], f ledges [x,y,half width,kind,dx,dy,period], e enemies [type,x,y],
// h hazards, c where a hidden coin may sit, a waves of an ambush. Kinds: m moving, f falling.
const CH={
 open:{w:12,e:[]},
 hello:{w:18,e:[['screw',10],['screw',14]],f:[[14,2.2,1.3]],c:[14,4.6]},
 steps:{w:18,f:[[5,1.6,1.1],[8.6,3.2,1.2],[12.2,1.6,1.1]],e:[['screw',8.6,3.2],['screw',11],['screw',14.5]],c:[8.6,5.6]},
 gap:{w:15,p:[[6,8.6]],e:[['screw',11.5],['screw',13]],c:[7.3,3.2]},
 birds:{w:18,f:[[6,2.2,1.3],[12,2.4,1.3]],e:[['bird',9],['bird',13],['screw',12,2.4]],c:[12,4.8]},
 cogs:{w:20,f:[[10,2.2,1.6]],e:[['cog',9],['cog',13],['screw',15],['cog',17.5]],c:[10,4.7]},
 islands:{w:21,p:[[5,15.4]],f:[[7.1,1.2,.95],[10.2,2.1,.95],[13.2,1.2,.95]],e:[['bird',11],['screw',18]],c:[10.2,4.7]},
 mover:{w:20,p:[[5,13.4]],f:[[9.2,1,1.3,'m',2.7,0,4.4]],e:[['bird',12],['cog',17]],c:[9.2,4.1]},
 lift:{w:19,p:[[6,10]],f:[[8,2,1.15,'m',0,1.5,4],[12.8,4.2,1.2]],e:[['bird',11],['screw',15.5],['cog',16.5]],c:[12.8,6.4]},
 fallers:{w:21,p:[[5,16]],f:[[6.8,1.1,.9,'f'],[9.4,1.8,.9,'f'],[12,1.8,.9,'f'],[14.6,1.1,.9,'f']],e:[['bird',10],['cog',19]],c:[10.7,4.6]},
 spring:{w:17,f:[[10,4.7,1.7]],h:[['spring',6]],e:[['screw',10,4.7],['cog',12],['screw',14]],c:[10.8,6.7]},
 ambush:{w:19,a:[['screw','screw'],['cog','bird'],['screw','cog','screw']]},
 ambush2:{w:19,f:[[6,2.4,1.2],[13,2.4,1.2]],a:[['cog','screw'],['bird','bomb'],['cog','lob','screw']]},
 ambush3:{w:19,f:[[6,2.4,1.2],[13,2.4,1.2]],a:[['bomb','bomb','bird'],['lob','cog','cog'],['bird','bird','bomb','lob']]},
 lobbers:{w:21,f:[[7,2.2,1.2],[15.5,2.4,1.2]],e:[['lob',11.5],['lob',15.5,2.4],['screw',18]],c:[7,4.7]},
 bombs:{w:19,f:[[8.5,2.3,1.4]],e:[['bomb',9],['bomb',13],['bird',12],['bomb',16.5]],c:[8.5,4.8]},
 pend:{w:20,h:[['pend',6.5,0],['pend',12.5,1.6]],e:[['screw',16.5]],c:[9.5,3.4]},
 pendgap:{w:22,p:[[5.5,8.1],[13,15.6]],h:[['pend',10.6,.8]],e:[['bird',12],['cog',19]],c:[14.3,3.4]},
 saws:{w:20,h:[['saw',7,.35,1.9,3],['saw',13.4,.35,1.9,2.6]],f:[[10.2,2.2,.9]],e:[['bird',14]],c:[10.2,4.7]},
 sawbridge:{w:22,p:[[5,16.4]],f:[[7.4,1.3,1.3],[10.8,1.9,1.1],[14.2,1.3,1.3]],h:[['saw',10.8,3.95,2.4,3.2]],e:[['lob',19]],c:[12.6,4.3]},
 movers:{w:24,p:[[5,18.6]],f:[[8,1.1,1.1,'m',1.7,0,3.6],[12,2,1,'m',0,.9,3],[15.8,1.1,1.1,'m',1.5,0,3.3]],e:[['bird',11],['bird',15]],c:[12,5]}};
const STAGES=[
 {n:'שביל הברגים',r:0,b:['hello','steps','gap','hello','cogs','birds','steps','gap','ambush'],coins:[1,3,6]},
 {n:'קני הקוקיות',r:0,b:['birds','gap','islands','cogs','spring','birds','mover','steps','cogs'],coins:[2,4,6]},
 {n:'הביצה החלודה',r:0,b:['islands','cogs','mover','ambush','lift','birds','islands','spring','ambush'],coins:[2,4,7]},
 {n:'רעפים רופפים',r:1,b:['steps','fallers','bombs','gap','lift','cogs','fallers','birds','ambush2'],coins:[1,4,6]},
 {n:'ארובות בוערות',r:1,b:['lobbers','mover','bombs','islands','ambush2','spring','lobbers','lift','bombs'],coins:[1,5,7]},
 {n:'כיכר השעון',r:1,b:['fallers','lobbers','movers','bombs','spring','ambush2','movers','cogs','ambush2'],coins:[0,2,6]},
 {n:'שער המטוטלות',r:2,b:['pend','gap','saws','cogs','pendgap','lobbers','saws','lift','ambush3'],coins:[2,4,7]},
 {n:'רצפת המסורים',r:2,b:['saws','movers','bombs','sawbridge','ambush3','pend','fallers','sawbridge','bombs'],coins:[1,3,5]},
 {n:'הלב המתקתק',r:2,b:['pendgap','sawbridge','lobbers','movers','ambush3','pend','fallers','saws','pendgap','ambush3'],coins:[1,3,6]}];
function buildStage(i){const S={i,r:STAGES[i].r,pits:[],plats:[],foes:[],hz:[],coins:[],arenas:[],checks:[]};let x=8;STAGES[i].b.forEach((k,n)=>{const c=CH[k];
  (c.p||[]).forEach(p=>S.pits.push([p[0]+x,p[1]+x]));(c.f||[]).forEach(f=>S.plats.push({x:f[0]+x,y:f[1],w:f[2],k:f[3],x0:f[0]+x,y0:f[1],dx:f[4]||0,dy:f[5]||0,T:f[6]||4,fall:0}));
  (c.e||[]).forEach(e=>S.foes.push([e[0],e[1]+x,e[2]||0]));(c.h||[]).forEach(h=>S.hz.push({k:h[0],x:h[1]+x,x0:h[1]+x,a:h[2]||0,y:h[2]||0,dx:h[3]||0,T:h[4]||3}));
  if(c.a)S.arenas.push({x0:x,x1:x+c.w,w:c.a,n:-1});const q=STAGES[i].coins.indexOf(n);if(q>=0)S.coins.push({x:c.c[0]+x,y:c.c[1],id:q});x+=c.w;if(n%3===2&&n<STAGES[i].b.length-1)S.checks.push(x)});S.len=x+7;return S}
