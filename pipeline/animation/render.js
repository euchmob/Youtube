// node render.js <scene.html> <outDir> <seconds> [comma separated times for stills]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{const [,,s,o,d,st]=process.argv;fs.mkdirSync(o,{recursive:true});const T=st?st.split(',').map(Number):Array.from({length:d*30},(_,i)=>i/30);
const b=await chromium.launch(),N=st?1:4;await Promise.all(Array.from({length:N},async(_,k)=>{const p=await b.newPage();p.on('pageerror',e=>console.log(e.message));await p.goto('file://'+path.resolve(s));await p.evaluate(()=>document.fonts.load('900 92px "Inter Display"'));
for(let i=k;i<T.length;i+=N){const u=await p.evaluate(t=>{frame(t);return c.toDataURL('image/jpeg',.95)},T[i]);fs.writeFileSync(`${o}/${String(i).padStart(5,'0')}.jpg`,Buffer.from(u.split(',')[1],'base64'))}}));await b.close()})()
