"""assemble.py frames_dir out.mp4 [vo.wav align.json] : מחבר תמונה, קריינות, כתוביות וסאונד.
הקריינות קובעת: כל שוט מתחיל בתחילת הביטוי שלו (cut.json)."""
import sys,json,os,re,subprocess,numpy as np,soundfile as sf
FINAL='--final' in sys.argv;sys.argv=[a for a in sys.argv if a!='--final'];FD,OUT=sys.argv[1:3];FPS=24;NF=json.load(open('frames.json'));SR=48000
# (מספר מילים, שוט ראשון של הביטוי, סוף משפט?, הפסקה אחרי)
PH=[(7,'1',0,0),(7,'2',1,.30),(7,'3',0,0),(6,'4',1,.28),(8,'5',0,0),(8,'6',1,.34),(8,'7',0,.0),(6,'8',1,.88),(9,'9',0,0),(6,'10a',0,0),(5,'10b',1,.40),(11,'11',1,0)]
ORD=['1','2','3','4','5','6','7','8','8b','9','10a','10b','10c','11','12','13'];tail=1.10
def run(*a):subprocess.run(a,check=True)
W=re.findall(r"[A-Za-z][A-Za-z'\-]*[.,]?",open('script.txt').read());assert len(W)==sum(p[0] for p in PH),(len(W),sum(p[0] for p in PH))
if len(sys.argv)>3:
    x,sr=sf.read(sys.argv[3]);x=x if x.ndim==1 else x.mean(1);assert sr==SR;al=json.load(open(sys.argv[4]));vo=[];times=[];t=.06;k=0;st={}
    i=0
    for n,sh,end,gap in PH:
        a=al[i][1];b=al[i+n-1][2];st[sh]=t+(0 if True else 0);nx=al[i+n][1] if i+n<len(al) else len(x)/sr
        for q in range(i,i+n):times.append((W[q],t+al[q][1]-a,t+al[q][2]-a))
        e=(b+min(.18,(nx-b)/2+.02)) if end else nx;s0=max(0,a-.03) if (i==0 or PH[k-1][2]) else a;seg=x[int(s0*sr):int(e*sr)].copy();f=int(.006*sr);seg[:f]*=np.linspace(0,1,f);seg[-f:]*=np.linspace(1,0,f);vo.append((t-(a-s0),seg))
        t+= (b-a+gap) if end else (nx-a);i+=n;k+=1
    dur=t+tail;starts={**{k:round(max(0,v-.05)*FPS) for k,v in st.items()}};tot=round(dur*FPS);S={k:starts[k] for k in starts}
    # שוטים פנימיים: 8b אחרי הצרחה, 10c אחרי השחרור, 12-13 בסוף
    S['8b']=S['9']-NF['8b'];S['10c']=S['10b']+NF['10b'];S['13']=tot-NF['13'];S['12']=S['13']-NF['12'];cut={k:(S[ORD[j+1]] if j+1<len(ORD) else tot)-S[k] for j,k in enumerate(ORD)};S['1']=0;cut['1']=S['2'];json.dump(cut,open('cut.json','w'));v=np.zeros(int(tot/FPS*SR)+1)
    for tt,seg in vo:i=max(0,int(tt*SR));seg=seg[:len(v)-i];v[i:i+len(seg)]+=seg
    sf.write('vo_fit.wav',v,SR,subtype='FLOAT')
else:
    cut=NF;S={};a=0
    for k in ORD:S[k]=a;a+=NF[k]
    tot=a;times=[];i=0
    for j,(n,sh,end,gap) in enumerate(PH):
        t0=S[sh]/FPS+.05;t1=(S[PH[j+1][1]] if j+1<len(PH) else S['13'])/FPS-(gap if end else 0);L=np.array([len(w)+1.5 for w in W[i:i+n]]);c=np.r_[0,np.cumsum(L)]/L.sum()*(t1-t0)+t0
        for q in range(n):times.append((W[i+q],c[q],c[q+1]))
        i+=n
print('cut',cut,'total',tot/FPS,'delta',{k:cut[k]-NF[k] for k in ORD if cut[k]!=NF[k]})
# ---- פריימים
fr=[]
for k in ORD:
    for i in range(cut[k]):
        p=f'{FD}/c{k}/{i:04d}.png'
        if not os.path.exists(p):
            c=[f for f in sorted(os.listdir(f'{FD}/c{k}')) if f.endswith('.png')] if os.path.isdir(f'{FD}/c{k}') else [];c2=[f for f in c if int(f[:4])<=i];
            if not c: p=None
            else:
                p=f'{FD}/c{k}/{(c2 or c)[-1 if c2 else 0]}'
                if FINAL: sys.exit(f'missing frame {k} {i}')
        fr.append(p)
lst=[p for p in fr if p];fr=[p or lst[0] for p in fr];open('fr.txt','w').write(''.join(f"file '{p}'\nduration {1/FPS:.6f}\n" for p in fr))
# ---- כתוביות: 1-4 מילים, לבן בולד, 77% מהגובה
G=[];cur=[]
for q,(w,a,b) in enumerate(times):
    cur.append((w,a,b));tx=' '.join(c[0] for c in cur);nx=times[q+1] if q+1<len(times) else None
    if nx is None or w[-1] in'.,' or len(cur)>=3 or len(tx)+len(nx[0])>19 or nx[1]-b>.25 or any(abs(S[k]/FPS-nx[1])<.09 for k in S): G.append(cur);cur=[]
ts=lambda t:'%d:%02d:%05.2f'%(t//3600,t%3600//60,t%60);ev=[]
for j,g in enumerate(G):
    e=G[j+1][0][1] if j+1<len(G) and G[j+1][0][1]-g[-1][2]<.45 else g[-1][2]+.12;e=min(e,S['13']/FPS) if g[0][1]<S['13']/FPS else e;ev.append(f"Dialogue: 0,{ts(g[0][1])},{ts(e)},C,,0,0,0,,{' '.join(c[0] for c in g).rstrip('.,')}")
open('cap.ass','w').write("[Script Info]\nScriptType: v4.00+\nPlayResX: 1080\nPlayResY: 1920\nWrapStyle: 2\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,OutlineColour,BackColour,Bold,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\nStyle: C,Inter,74,&H00FFFFFF,&H00000000,&H90000000,-1,4,2,5,60,60,0,1\n[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n"+'\n'.join(e.replace(',,0,0,0,,',',,0,0,0,,{\\pos(540,1470)}') for e in ev)+'\n')
print(len(G),'captions',[' '.join(c[0] for c in g) for g in G])
# ---- סאונד
run('../venv/bin/python','sound.py');D=tot/FPS
if os.path.exists('vo_fit.wav') and len(sys.argv)>3:
    ff=f"[0]highpass=f=70,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=2,loudnorm=I=-15.5:TP=-2:LRA=6,aresample={SR},pan=stereo|c0=c0|c1=c0,asplit=3[v][k][k2];[1]volume={os.environ.get('FXV','1.9')},acompressor=threshold=-18dB:ratio=3:attack=2:release=80[f];[2]volume=14dB,acompressor=threshold=-36dB:ratio=4:attack=15:release=250:makeup={os.environ.get('MUV','3')}[m];[f][k]sidechaincompress=threshold=.08:ratio=1.5:attack=10:release=160[fd];[m][k2]sidechaincompress=threshold=.05:ratio=2:attack=15:release=260[md];[v][fd][md]amix=3:normalize=0,alimiter=limit=.84:level=0,loudnorm=I=-14:TP=-1.5:LRA=9,aresample={SR}[o]";ins=['-i','vo_fit.wav','-i','fx.wav','-i','mu.wav']
else: ff=f"[0]volume=.8[f];[1]volume=1.0[m];[f][m]amix=2:normalize=0,alimiter=limit=.84:level=0[o]";ins=['-i','fx.wav','-i','mu.wav']
run('ffmpeg','-v','error','-y',*ins,'-filter_complex',ff,'-map','[o]','-t',str(D),'mix.wav')
vf="scale=1080:1920:flags=lanczos,unsharp=5:5:.45,eq=saturation=1.05:contrast=1.03,vignette=PI/9,ass=cap.ass,format=yuv420p"
run('ffmpeg','-v','error','-y','-f','concat','-safe','0','-i','fr.txt','-i','mix.wav','-vf',vf,'-r',str(FPS),'-c:v','libx264','-crf',os.environ.get('CRF','16'),'-preset','medium','-c:a','aac','-b:a','256k','-movflags','+faststart','-t',str(D),OUT);print('ok',OUT)
