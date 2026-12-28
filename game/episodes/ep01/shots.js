// Each shot: seconds to render (what the line needs + ~0.7s spare) and f(u 0..1, t seconds) → camera position, look-at point, time of day.
// Helpers inside the page: hy(x,z,above) = ground height + above, L(a,b,u) = blend, HERO = the pink tree, bob(t,speed) = walking sway.
module.exports={
 run:{s:4.2,f:(u,t)=>{const x=L(21,-1,u),z=L(56,25,u),b=bob(t,2.7);return{p:[x+b[0]*1.3,hy(x,z,1.75)+b[1]*2,z],l:[HERO.x+3+b[0],hy(HERO.x,HERO.z,6.5+3*u),HERO.z],d:L(.446,.45,u)}}},
 field:{s:2.6,f:(u,t)=>{const x=40,z=L(34,31,u),b=bob(t,1.6);return{p:[x,hy(x,z,1.8)+b[1],z],l:[L(52,28,u),hy(30,-20,4),-50],d:.43}}},
 people:{s:1.5,f:(u,t)=>({p:[46,hy(46,8,2),8],l:[L(70,96,u),hy(80,0,3),L(-50,-20,u)],d:.40})},
 animals:{s:1.6,f:(u,t)=>({p:[-30,hy(-30,46,2),46],l:[L(-88,-60,u),hy(-80,20,5),L(40,-10,u)],d:.40})},
 grass:{s:1.7,f:(u,t)=>{const x=L(39,37,u),z=L(29,25,u);return{p:[x,hy(x,z,.8),z],l:[x-6,hy(x,z,.55),z-10],d:.447}}},
 lake:{s:1.5,f:(u,t)=>({p:[L(4,9,u),1.6,L(-62,-76,u)],l:[40,5,-260],d:.463})},
 tree:{s:2.5,f:(u,t)=>{const a=L(.9,.35,u),r=9.5,x=HERO.x+Math.sin(a)*r,z=HERO.z+Math.cos(a)*r;return{p:[x,hy(x,z,1.5),z],l:[HERO.x,hy(HERO.x,HERO.z,L(7,12,u)),HERO.z],d:.447}}},
 rules:{s:2.4,f:(u,t)=>{const x=L(14,15,u),z=L(6,-6,u),b=bob(t,1.9);return{p:[x+b[0],hy(x,z,1.75)+b[1],z],l:[40,3,-150],d:.462}}},
 glide:{s:3.4,f:(u,t)=>({p:[L(10,27,u),L(4.5,2.2,u),L(-66,-104,u)],l:[L(44,66,u),9,-260],d:L(.462,.468,u)})},
 fastday:{s:4.4,f:(u,t)=>({p:[L(8,6,u),hy(7,46,L(2.2,3.2,u)),46],l:[-9,hy(0,0,10),-60],d:L(.018,.462,u)})},
 night:{s:4.8,f:(u,t)=>{const k=Math.min(1,u*2.2);return{p:[L(3,9,u),hy(6,36,L(2.2,6,u)),L(40,33,u)],l:[L(4,7,u),L(16,24,u),-120],d:L(.485,.66,k*k*(3-2*k))}}},
 sunrise:{s:3.9,f:(u,t)=>{const x=L(-1,-5,u),z=L(-34,-29,u);return{p:[x,hy(x,z,L(2,3.4,u)),z],l:[-14,hy(HERO.x,HERO.z,6),12],d:L(.006,.04,u)}}},
 last:{s:2.8,f:(u,t)=>{const x=L(30,24,u),z=L(66,59,u);return{p:[x,hy(x,z,L(4,2,u)),z],l:[L(-8,HERO.x+3,u),hy(HERO.x,HERO.z,6.5),HERO.z],d:L(.425,.446,u)}}},
};
