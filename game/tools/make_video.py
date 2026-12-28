"""Builds the finished Short from rendered shots, the script and the voice-over.
python tools/make_video.py ep01 <frames dir> <out.mp4> [voice.mp3|wav]
Without a voice file it uses estimated timing, for a silent-narration draft.
With "timing" as the frames dir it only checks the voice and writes timing.json, so render.cjs renders exactly what is needed."""
import sys,json,re,subprocess,os,tempfile,multiprocessing,glob,wave,difflib,tarfile,urllib.request,math
import numpy as np
from PIL import Image,ImageDraw,ImageFont
ep,frames,out=sys.argv[1:4];voice=sys.argv[4] if len(sys.argv)>4 else None
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE);E=json.load(open(f'{ROOT}/episodes/{ep}/episode.json'))
W,H,FPS,SR=1080,1920,30,44100;TAIL=.45;PINK=(255,158,196);INK=(27,39,64)
def load(p,sr):
    r=subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True,check=True).stdout;return np.frombuffer(r,np.float32).copy()
norm=lambda w:re.sub(r"[^a-z0-9']",'',w.lower())
words=[(i,w) for i,l in enumerate(E['lines']) for w in l['text'].split()]

# ── when is every word spoken ──
def listen(path):
    import sherpa_onnx
    base=os.environ.get('ASR_DIR',os.path.expanduser('~/.cache/asr'));name='sherpa-onnx-nemo-ctc-en-conformer-small';d=f'{base}/{name}'
    if not os.path.isdir(d):
        os.makedirs(base,exist_ok=True);f=f'{base}/m.tar.bz2';urllib.request.urlretrieve(f'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/{name}.tar.bz2',f);tarfile.open(f).extractall(base,filter='data');os.remove(f)
    r=sherpa_onnx.OfflineRecognizer.from_nemo_ctc(model=f'{d}/model.onnx',tokens=f'{d}/tokens.txt',num_threads=2);s=r.create_stream();s.accept_waveform(16000,load(path,16000));r.decode_stream(s)
    res=[]
    for tok,t in zip(s.result.tokens,s.result.timestamps):
        if tok.startswith((' ','▁')) or not res:res.append([tok.strip(' ▁'),t])
        else:res[-1][0]+=tok
    return [(norm(w),t) for w,t in res if norm(w)]
if voice:
    vo=load(voice,SR);env=np.abs(vo);on=np.where(env>env.max()*.03)[0];vo=vo[max(0,on[0]-int(.03*SR)):on[-1]+int(.12*SR)]
    tmp='/tmp/_vo.wav';w=wave.open(tmp,'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes((np.clip(vo,-1,1)*32767).astype('<i2').tobytes());w.close()
    heard=listen(tmp);a=[norm(w) for _,w in words];b=[w for w,_ in heard];t=[None]*len(a);ok=0
    for tag,i1,i2,j1,j2 in difflib.SequenceMatcher(None,a,b,autojunk=False).get_opcodes():
        if tag=='equal':
            for k in range(i2-i1):t[i1+k]=heard[j1+k][1];ok+=1
        elif tag=='replace' and i2-i1==j2-j1:
            for k in range(i2-i1):t[i1+k]=heard[j1+k][1]
    print(f'voice check: {ok}/{len(a)} words matched. heard: {" ".join(b)}')
    if ok<len(a)*.85:print('WARNING: the voice does not match the script well, listen to it')
    dur=len(vo)/SR;t[0]=0 if t[0] is None else t[0];known=[i for i,x in enumerate(t) if x is not None]
    for i in range(len(t)):
        if t[i] is None:
            p=max(k for k in known if k<i);n=min([k for k in known if k>i],default=None);t[i]=t[p]+((t[n]-t[p])*(i-p)/(n-p) if n else .3*(i-p))
else:
    t=[];x=.05
    for _,w in words:t.append(x);x+=.13+.048*len(norm(w))+(.30 if w[-1] in '.?!' else .16 if w[-1]==',' else 0)
    dur=x;vo=np.zeros(int(dur*SR),np.float32)
total=dur+TAIL;first={}
for k,(i,_) in enumerate(words):first.setdefault(i,k)
starts=[0 if i==0 else max(0,t[first[i]]-.07) for i in range(len(E['lines']))]+[total]

if frames=='timing':
    json.dump({l['shot']:round(b-a,3) for l,a,b in zip(E['lines'],starts,starts[1:])},open(f'{ROOT}/episodes/{ep}/timing.json','w'),indent=1);print(f'length {total:.1f}s, wrote timing.json');sys.exit()

# ── text and graphics ──
F=lambda w,s:ImageFont.truetype(f'{ROOT}/fonts/Rubik-{w}.ttf',s)
def ease(x):x=min(1,max(0,x));return 1+2.2*(x-1)**3+1.2*(x-1)**2 # small overshoot
caps=[];cur=[]
for k,(i,w) in enumerate(words): # short groups, never across a line of the script
    cur.append(k);nxt=words[k+1] if k+1<len(words) else None
    if not nxt or nxt[0]!=i or w[-1] in '.,?!' or len(cur)==3 or sum(len(words[c][1])+1 for c in cur)+len(nxt[1])>17:caps.append(cur);cur=[]
def caption(im,T):
    g=None
    for c in caps:
        if t[c[0]]-.07<=T+1e-6:g=c # same lead as the cuts
    if not g or T>dur+.35:return
    big=set(norm(b) for b in E['lines'][words[g[0]][0]].get('big',[]));it=[]
    for k in g:
        w=words[k][1].rstrip('.,').upper();hot=norm(w) in big;it.append((k,w,F(900,112 if hot else 88),hot))
    sp=24;widths=[f.getlength(w) for _,w,f,_ in it];tw=sum(widths)+sp*(len(it)-1);sc=min(1,900/tw);p=ease((T-t[g[0]]+.04)/.13);sc*=.86+.14*p
    L=Image.new('RGBA',(int(tw)+80,220));d=ImageDraw.Draw(L);x=40
    for (k,w,f,hot),ww in zip(it,widths):
        d.text((x,150),w,font=f,anchor='ls',fill=PINK if hot else (255,255,255),stroke_width=11,stroke_fill=INK)
        x+=ww+sp
    L=L.resize((max(1,int(L.width*sc)),max(1,int(L.height*sc))),Image.BICUBIC);im.paste(L,(int(W/2-L.width/2),int(1215-L.height/2)),L)
def heart(d,x,y,s,c):
    pts=[(x+s*16*math.sin(a)**3/17,y-s*(13*math.cos(a)-5*math.cos(2*a)-2*math.cos(3*a)-math.cos(4*a))/17) for a in np.linspace(0,2*math.pi,60)];d.polygon(pts,fill=c)
def card(im,L,cx,cy,sc):
    if sc<=.02:return
    L=L.resize((max(1,int(L.width*sc/2)),max(1,int(L.height*sc/2))),Image.LANCZOS);im.paste(L,(int(cx-L.width/2),int(cy-L.height/2)),L)
def overlay(im,kind,T,left): # drawn at 2x for clean edges
    p=ease((T-.10)/.28)*min(1,max(0,left/.1))
    if kind in('bubble','cursor'):
        L=Image.new('RGBA',(1480,400));d=ImageDraw.Draw(L);d.rounded_rectangle((20,20,1460,340),70,fill=(255,255,255));d.polygon([(200,330),(300,330),(180,396)],fill=(255,255,255));d.ellipse((80,90,260,270),fill=PINK)
        d.ellipse((140,125,200,185),fill='white');d.pieslice((110,195,230,315),180,360,fill='white');d.rounded_rectangle((310,96,560,130),17,fill=(196,204,220))
        if kind=='bubble':
            q=min(1,max(0,(T-.45)/1.3));d.rounded_rectangle((310,176,310+max(40,int(760*q)),216),20,fill=(222,227,238))
            heart(d,1300,150,46*(1+.22*max(0,math.sin(T*9))),(255,84,120));n=int(12400*min(1,max(0,(T-.4)/2.4))**2.2);d.text((1300,250),f'{n:,}',font=F(700,60),anchor='mm',fill=INK)
        elif (T*2.2)%1<.6:d.rounded_rectangle((316,164,328,248),6,fill=INK)
        card(im,L,W/2,560,p)
    elif kind=='comment': # the winning comment: episode.json "comment": {"user","text","likes"}
        c=E['comment'];f=F(700,72);rows=[''];txt=''.join(ch for ch in c['text'] if ord(ch)<0x2000 or ch in '’‘“”')
        for w in txt.split():
            if f.getlength(rows[-1]+' '+w)>850 and rows[-1]:rows.append(w)
            else:rows[-1]=(rows[-1]+' '+w).strip()
        rows=rows[:4];h=190+88*len(rows);L=Image.new('RGBA',(1480,h+80));d=ImageDraw.Draw(L);d.rounded_rectangle((20,20,1460,h+20),70,fill=(255,255,255));d.polygon([(200,h+10),(300,h+10),(180,h+76)],fill=(255,255,255));d.ellipse((80,90,240,250),fill=PINK);d.text((160,172),(c['user'].lstrip('@')+'?')[0].upper(),font=F(900,96),anchor='mm',fill=INK)
        d.text((290,92),c['user'],font=F(700,46),anchor='lm',fill=(120,130,155))
        for q,row in enumerate(rows):d.text((290,176+88*q),row,font=f,anchor='lm',fill=INK)
        heart(d,1320,130,44*(1+.18*max(0,math.sin(T*9))),(255,84,120));d.text((1320,222),f"{int(c['likes']*min(1,max(0,(T-.2)/.9))):,}",font=F(700,50),anchor='mm',fill=INK);card(im,L,W/2,560,p)
    elif kind.startswith('rule'):
        L=Image.new('RGBA',(420,420));d=ImageDraw.Draw(L);d.ellipse((20,20,400,400),fill=INK);d.ellipse((40,40,380,380),fill=PINK);d.text((210,206),kind[4:],font=F(900,250),anchor='mm',fill=INK);card(im,L,W/2,1010,p)
def shot(i): # a folder of frames, or a clip i.mp4 (that is how a v2 project keeps them)
    if os.path.isdir(f'{frames}/{i}'):return sorted(glob.glob(f'{frames}/{i}/[0-9]*.jpg'))
    if not os.path.exists(f'{frames}/{i}.mp4'):return []
    d=f'{tempfile.gettempdir()}/_shots_{ep}/{i}';os.makedirs(d,exist_ok=True)
    stamp=str(os.path.getmtime(f'{frames}/{i}.mp4'));sf=d+'/stamp' # unpacked once, reused by every later edit
    if os.path.exists(sf) and open(sf).read()==stamp:return sorted(glob.glob(d+'/*.jpg'))
    for f in glob.glob(d+'/*.jpg'):os.remove(f)
    subprocess.run(['ffmpeg','-v','error','-i',f'{frames}/{i}.mp4','-q:v','1','-qmin','1',d+'/%04d.jpg'],check=True);open(sf,'w').write(stamp);return sorted(glob.glob(d+'/*.jpg'))
shots=[shot(l['shot']) for l in E['lines']]
for l,s,a,b in zip(E['lines'],shots,starts,starts[1:]):
    if not s:sys.exit(f"no frames for shot {l['shot']}")
    if (b-a)*FPS>len(s)*1.25:print(f"WARNING: shot {l['shot']} is {len(s)/FPS:.1f}s but the line needs {b-a:.1f}s, render it longer")

# ── sound: soft plucks with a beat, wind, whooshes on cuts, pops on graphics ──
def sound():
    n=int(total*SR);g=np.random.default_rng(E.get('music_seed',1));mus=np.zeros(n+SR*4);fx=np.zeros(n+SR*4)
    def put(b,x,s):i=int(s*SR);m=min(len(x),len(b)-i);b[i:i+m]+=x[:m] if m>0 else 0
    def pluck(semi,v,dec=3.2):q=np.arange(int(1.6*SR))/SR;f=261.63*2**(semi/12);return v*np.minimum(1,q/.004)*(np.sin(2*np.pi*f*q)*np.exp(-q*dec)+.35*np.sin(4*np.pi*f*q)*np.exp(-q*dec*2)+.12*np.sin(8.02*np.pi*f*q)*np.exp(-q*dec*4))
    beat=60/104;chords=[(-12,[0,4,7,11,14]),(-15,[-3,0,4,7,12]),(-7,[5,9,12,16,17]),(-5,[2,7,11,14,19])];k=0
    while k*beat/2<total:
        r,c=chords[(k//8)%4];s=k*beat/2
        if k%8 in(0,3,6):put(mus,pluck(r,.30,2.2),s)
        if g.random()<.72:put(mus,pluck(int(g.choice(c))+(12 if g.random()<.3 else 0),.13+.05*(k%2==0)),s)
        if k%2==1:q=np.arange(int(.05*SR))/SR;put(mus,g.standard_normal(len(q))*np.exp(-q*110)*.035,s)
        if k%4==0:q=np.arange(int(.22*SR))/SR;put(mus,np.sin(2*np.pi*(52*q+22*(1-np.exp(-q*28))/28*2))*np.exp(-q*15)*.36,s)
        k+=1
    f=np.fft.rfftfreq(n,1/SR);sp=np.fft.rfft(g.standard_normal(n));wind=np.fft.irfft(sp/(1+(f/480)**2)*(f/(f+150)),n);wind*=.05/np.sqrt((wind**2).mean())*(.6+.4*np.sin(np.arange(n)/SR*1.1))*.5
    for l,s in zip(E['lines'],starts):
        if s>0:m=int(.30*SR);q=np.arange(m)/m;x=np.fft.rfft(g.standard_normal(m));ff=np.fft.rfftfreq(m,1/SR);x=np.fft.irfft(x*np.exp(-((ff-1500)/1100)**2),m);put(fx,x/np.abs(x).max()*np.sin(np.pi*q)**2*.13,max(0,s-.16))
        if l.get('overlay'):q=np.arange(int(.12*SR))/SR;put(fx,np.sin(2*np.pi*(420*q+1900*q*q))*np.exp(-q*30)*.32,s+.12)
    v=np.concatenate([vo,np.zeros(max(0,n-len(vo)))])[:n].astype(float)
    if voice:
        v*=.115/np.sqrt((v[np.abs(v)>.01]**2).mean());e=np.convolve(np.abs(v)[::100],np.ones(80)/80,'same');duck=1-.45*np.clip(np.interp(np.arange(n),np.arange(len(e))*100,e)/.05,0,1)
    else:duck=1
    m=mus[:n]*.36*duck+wind+fx[:n]*.75+v;m[-int(.06*SR):]*=np.linspace(1,0,int(.06*SR));return np.tanh(m*1.25)*.86
a=sound();w=wave.open('/tmp/_mix.wav','wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes((a*32767).astype('<i2').tobytes());w.close()
N=int(total*FPS);print(f'length {total:.1f}s, {N} frames, {len(shots)} shots')
if total>59:sys.exit('longer than 59 seconds, shorten the script')
def frame(i):
    T=i/FPS;k=max(j for j in range(len(shots)) if starts[j]<=T+1e-6);loc=T-starts[k];need=(starts[k+1]-starts[k])*FPS;s=shots[k]
    im=Image.open(s[min(len(s)-1,int(loc*FPS*min(1,(len(s)-1)/max(1,need))))]).convert('RGB')
    if im.size!=(W,H):im=im.resize((W,H),Image.LANCZOS)
    z=1+.05*max(0,1-loc/.22)**2 # tiny punch-in on every cut
    if z>1.002:cw,ch=W/z,H/z;im=im.resize((W,H),Image.BICUBIC,box=((W-cw)/2,(H-ch)/2,(W+cw)/2,(H+ch)/2))
    if E['lines'][k].get('overlay'):overlay(im,E['lines'][k]['overlay'],loc,(starts[k+1]-T) if k<len(shots)-1 else 9)
    caption(im,T);return im.tobytes()
def part(k): # one slice of the timeline, so every core works on its own piece
    o=f'{tempfile.gettempdir()}/_part_{ep}_{k}.mp4';p=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','18','-preset','veryfast','-maxrate','16M','-bufsize','32M','-pix_fmt','yuv420p','-threads','2',o],stdin=subprocess.PIPE)
    for i in range(N*k//CORES,N*(k+1)//CORES):p.stdin.write(frame(i))
    p.stdin.close()
    if p.wait():raise RuntimeError(f'part {k} failed')
    return o
CORES=max(1,min(8,os.cpu_count() or 1))
with multiprocessing.get_context('fork').Pool(CORES) as pool:parts=pool.map(part,range(CORES),1)
lst=f'{tempfile.gettempdir()}/_parts_{ep}.txt';open(lst,'w').write(''.join(f"file '{o}'\n" for o in parts))
r=subprocess.run(['ffmpeg','-y','-v','error','-f','concat','-safe','0','-i',lst,'-i','/tmp/_mix.wav','-c:v','copy','-af','loudnorm=I=-14:TP=-1.5','-ar','48000','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',out])
for o in parts:os.remove(o)
sys.exit(r.returncode)
