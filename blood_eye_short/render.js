const {chromium}=require('playwright');const fs=require('fs');const [,,mode,a,b,s]=process.argv;
(async()=>{const br=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await br.newPage();p.on('console',m=>{if(!/ReadPixels/.test(m.text()))console.log(m.text().slice(0,900))});p.on('pageerror',e=>console.log('ERR',e.stack));
await p.goto('http://localhost:8123/scene.html?s='+(s||.75));await p.waitForFunction('window.done',null,{timeout:60000});
const list=mode=='still'?a.split(',').map(t=>['still_'+t+'.jpg',+t]):(()=>{const l=[];for(let i=+a;i<1310;i+=+b)if(!process.env.RG||process.env.RG.split(',').some(g=>{const[x,y]=g.split('-');return i>=+x&&i<=+y}))l.push(['fr/'+String(i).padStart(5,'0')+'.jpg',i/30]);return l})();
fs.mkdirSync('fr',{recursive:true});for(const[f,t]of list){if(mode!='still'&&fs.existsSync(f))continue;const t0=Date.now();const d=await p.evaluate(t=>window.frame(t),t);fs.writeFileSync(f+'.tmp',Buffer.from(d.split(',')[1],'base64'));fs.renameSync(f+'.tmp',f);if(mode=='still')console.log(t,Date.now()-t0)}
await br.close()})()
