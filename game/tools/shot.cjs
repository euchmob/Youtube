// usage: node tools/shot.cjs out.jpg w h t [camx,y,z lookx,y,z day]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..');
exports.open=async(q='render')=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const p=await b.newPage({viewport:{width:1280,height:720}});const errs=[];p.on('console',m=>{if(['error','warning'].includes(m.type()))errs.push(m.text().slice(0,1500))});p.on('pageerror',e=>errs.push('PAGE '+e.stack));
 await p.route('**/*',r=>{const u=r.request().url();if(u.startsWith('http://w/')){const f=new URL(u).pathname;return f==='/'?r.fulfill({path:process.env.GAME_HTML||root+'/index.html',contentType:'text/html'}):r.fulfill({path:(process.env.GAME_MODELS||root)+f})};const m=u.match(/three@[\d.]+\/(.*)$/);if(m)return r.fulfill({path:root+'/node_modules/three/'+m[1],contentType:'text/javascript'});return r.abort()});
 await p.goto('http://w/?'+q);await p.waitForFunction('window.__ok',null,{timeout:180000}).catch(()=>{});return{b,p,errs}};
exports.grab=async(p,a)=>Buffer.from((await p.evaluate(([w,h,t,f,d])=>{const i=__shot(w,h,t,f||undefined,d);window.__i={c:i.calls,t:i.triangles};return document.querySelector('canvas').toDataURL('image/jpeg',.93)},a)).split(',')[1],'base64');
if(require.main===module)(async()=>{const list=JSON.parse(process.argv[2]);const o=await exports.open();for(const[f,...a]of list){const t=Date.now();try{fs.writeFileSync(f,await exports.grab(o.p,a));console.log(f,Date.now()-t,'ms',JSON.stringify(await o.p.evaluate('__i')))}catch(e){console.log('ERR',e.message.slice(0,500))}}console.log([...new Set(o.errs)].join('\n').slice(0,6000));await o.b.close()})();
