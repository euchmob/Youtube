// Renders the shots of an episode. node tools/render.cjs ep01 outdir worker workers [w h fps] | node tools/render.cjs ep01 outdir preview
const {open}=require('./shot.cjs'),fs=require('fs'),path=require('path');
const [,,ep,out,k,n,w=1080,h=1920,fps=30]=process.argv;const shots=require(path.resolve(__dirname,'../episodes',ep,'shots.js'));
const tf=path.resolve(__dirname,'../episodes',ep,'timing.json'),need=fs.existsSync(tf)?JSON.parse(fs.readFileSync(tf)):{}; // seconds each line really takes, from make_video.py timing
for(const i in need)if(shots[i]&&need[i]+.1>shots[i].s)shots[i].s=need[i]+.1;
(async()=>{const o=await open();await o.p.evaluate(src=>{const L=(a,b,u)=>a+(b-a)*u,hy=__hy,HERO=__HERO,bob=(t,s)=>[Math.sin(t*s*Math.PI)*.06,Math.abs(Math.sin(t*s*Math.PI))*.07-.035];window.__S=eval('('+src+')')},'{'+Object.entries(shots).map(([i,s])=>`${i}:${s.f}`).join(',')+'}');
 let g=0,i=0;const pre=k==='preview',jobs=[];for(const[id,s]of Object.entries(shots)){const N=Math.round(s.s*fps),M=need[id]?Math.min(N,Math.ceil((need[id]+.1)*fps)):N;fs.mkdirSync(`${out}/${id}`,{recursive:true});if(pre)for(const u of[0,.85])jobs.push([id,`${id}/p${u}.jpg`,u,g+u*s.s]);else for(let j=0;j<M;j++)if(i++%+n===+k)jobs.push([id,`${id}/${String(j).padStart(4,'0')}.jpg`,j/N,g+j/fps]);g+=s.s}
 const W=pre?432:+w,H=pre?768:+h;for(const[id,f,u,t]of jobs){if(!pre&&fs.existsSync(`${out}/${f}`))continue;
  const b=await o.p.evaluate(([id,u,t,g0,W,H])=>{const r=__S[id](u,t);__shot(W,H,t,[r.p,r.l],r.d);return document.querySelector('canvas').toDataURL('image/jpeg',.94)},[id,u,t,0,W,H]);fs.writeFileSync(`${out}/${f}.tmp`,Buffer.from(b.split(',')[1],'base64'));fs.renameSync(`${out}/${f}.tmp`,`${out}/${f}`)}
 const e=[...new Set(o.errs)].filter(x=>!/GPU stall|ERR_FAILED/.test(x));if(e.length)console.log('ERRORS',e.join('\n').slice(0,3000));console.log('done',jobs.length);await o.b.close()})();
