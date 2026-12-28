// renders vertical clip frames: node tools/clip.cjs outdir worker workers [w h]
const {open,grab}=require('./shot.cjs'),fs=require('fs');const [,,dir,k,n,w=720,h=1280]=process.argv;const FPS=24,LEN=3.5,ST=[0,7,13,20],OFF=[1.5,1.2,2,3.2];
(async()=>{const o=await open();const N=ST.length*LEN*FPS;for(let i=+k;i<N;i+=+n){const f=`${dir}/${String(i).padStart(4,'0')}.jpg`;if(fs.existsSync(f))continue;const c=i/FPS,s=Math.floor(c/LEN+1e-6);fs.writeFileSync(f,await grab(o.p,[+w,+h,ST[s]+OFF[s]+c-s*LEN]))}await o.b.close()})()
