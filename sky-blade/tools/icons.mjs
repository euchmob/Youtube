// node tools/icons.mjs <out.webp> : photographs every weapon, shield and armour against black and white and cuts one transparent sheet
import { open } from './test/shot.mjs'; import fs from 'fs'; import { execFileSync } from 'child_process';
const T = 200, W = ['oath', 'moonblade', 'dawnblade', 'ghostblade', 'katana', 'oathbreaker', 'crownblade', 'flamberge', 'nightblade', 'iceaxe', 'hammer', 'spear', 'scythe', 'halberd', 'fang', 'twinblade', 'staff', 'bow'], S = ['s_wood', 's_sun', 's_moon', 's_tower', 's_kite'], A = ['sworn', 'wanderer', 'star', 'ember', 'wolf', 'dawn', 'moon'];
const L = [...W.map(n => ['w', n]), ...S.map(n => ['s', n]), ...A.map(n => ['a', n + '_m'])]; const dir = process.argv[3] || '/tmp/icons'; fs.mkdirSync(dir, { recursive: true });
const { s, b, p, url } = await open({ dpr: 2 }); await p.setViewportSize({ width: T, height: T }); await p.goto(url + 'dev.html?m=icons&q=high'); await p.waitForFunction('window.ready', null, { timeout: 60000 }); for (const [k, n] of L) for (const w of [0, 1]) { await p.evaluate(([k, n, w]) => icon(k, n, w), [k, n, w]); await p.screenshot({ path: `${dir}/${n}_${w}.png` }); } await b.close(); s.close();
execFileSync('python3', ['-c', `
import sys,json; import numpy as np; from PIL import Image
d,out=sys.argv[1:3]; N=sys.argv[3:]; T=192; c=6; r=-(-len(N)//c); S=Image.new('RGBA',(c*T,r*T))
for i,n in enumerate(N):
    B=np.asarray(Image.open(f'{d}/{n}_0.png').convert('RGB')).astype(np.float32)/255; W=np.asarray(Image.open(f'{d}/{n}_1.png').convert('RGB')).astype(np.float32)/255; bg=W[2,2].mean(); a=np.clip(1-(W-B).mean(-1)/bg,0,1); a=np.clip((a-.03)/.94,0,1); col=np.where(a[...,None]>.01,B/np.maximum(a[...,None],.01),0); im=Image.fromarray((np.clip(np.concatenate([col,a[...,None]],-1),0,1)*255).astype(np.uint8),'RGBA').resize((T,T),Image.LANCZOS); S.paste(im,(i%c*T,i//c*T))
S.save(out,quality=90,method=6); bg=Image.new('RGBA',S.size,(24,21,18,255)); bg.alpha_composite(S); bg.convert('RGB').save(out.replace('.webp','_prev.jpg'),quality=88); print(S.size)
`, dir, process.argv[2], ...L.map(x => x[1])], { stdio: 'inherit' });
