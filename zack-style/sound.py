"""פסקול: מוזיקה מקורית מכלי נגינה אמיתיים (VSCO-2-CE, CC0) + אפקטים (ספריית vidIQ / SFX Kit CC0), לפי timeline אחד."""
import numpy as np,soundfile as sf,json,glob,re,subprocess,sys
from scipy.signal import resample_poly,butter,sosfilt
from fractions import Fraction
SR=48000;B='/tmp/claude-0/s/556634776287/scratchpad/';P=B+'sfxp/';NF=json.load(open('cut.json' if __import__('os').path.exists('cut.json') else 'frames.json'));ORD=['1','2','3','4','5','6','7','8','8b','9','10a','10b','10c','11','12','13'];FPS=24
T0={};a=0
for k in ORD:T0[k]=a/FPS;a+=NF[k]
DUR=a/FPS;N=int((DUR+.02)*SR);C={}
def load(f):
    if f not in C:
        x,s=sf.read(f,always_2d=True);x=x[:,:2] if x.shape[1]>1 else np.repeat(x,2,1)
        if s!=SR:q=Fraction(SR,s);x=resample_poly(x,q.numerator,q.denominator,axis=0)
        C[f]=x
    return C[f]
def fx(n):
    for p in('sfx/%s.wav'%n,):
        try:return load(p)
        except Exception:pass
    return load(glob.glob(P+'fastmotionsfx/package/sounds/*/%s.flac'%n)[0])
def put(b,x,t,db=0,pan=0,ofs=0,dur=None,fi=.002,fo=.03,rate=1.):
    x=x[int(ofs*SR):];
    if rate!=1:i=np.arange(0,len(x)-1,rate);x=np.stack([np.interp(i,np.arange(len(x)),x[:,c]) for c in(0,1)],1)
    if dur:x=x[:int(dur*SR)]
    x=x*10**(db/20);n=len(x);e=np.ones(n);a_,z=min(n,int(fi*SR)),min(n,int(fo*SR));e[:a_]*=np.linspace(0,1,a_);e[n-z:]*=np.linspace(1,0,z);x=x*e[:,None]*[1-max(0,pan),1+min(0,pan)];i=int(t*SR)
    if i<0:x=x[-i:];i=0
    x=x[:max(0,N-i)];b[i:i+len(x)]+=x
# ---------------- כלים
NOTE={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def bank(g,rx,f): 
    o={}
    for p in glob.glob(P+g):
        m=re.search(rx,p.split('/')[-1])
        if m:o.setdefault(f(m),[]).append(p)
    return o
nn=lambda m:NOTE[m[1]]+12*(int(m[2])+2)   # VSCO: אוקטבה אחת נמוך
PNO=bank('minicut*/package/VSCO-2-CE/Keys/Upright Piano/*.wav',r'_(\d{3})\.wav',lambda m:21+2*int(m[1]))
SPQ=bank('minicut*/package/VSCO-2-CE/Strings/Cello Section/spic/*v1*.wav',r'spic_([A-G])(\d)',nn);SPL=bank('minicut*/package/VSCO-2-CE/Strings/Cello Section/spic/*v2*.wav',r'spic_([A-G])(\d)',nn)
SUS=bank('minicut*/package/VSCO-2-CE/Strings/Cello Section/susvib/*v1*.wav',r'susvib_([A-G])(\d)',nn);SUF=bank('minicut*/package/VSCO-2-CE/Strings/Cello Section/susvib/*v3*.wav',r'susvib_([A-G])(\d)',nn)
rng=np.random.default_rng(3)
def note(b,bk,m,t,db,dur=2.,pan=0,fo=.12,fi=.002):
    k=min(bk,key=lambda q:abs(q-m));x=load(bk[k][rng.integers(len(bk[k]))]);r=2**((m-k)/12);i=np.argmax(np.abs(x).max(1)>.012);put(b,x,t+rng.normal(0,.003),db+rng.normal(0,.7),pan,max(0,i/SR-.004),dur*r,fi,fo,r)
TIM=sorted(glob.glob(P+'minicut*/package/VSCO-2-CE/Percussion/Timpani/*.wav'));BD=sorted(glob.glob(P+'minicut*/package/VSCO-2-CE/VSCO 1 Percussion/drums/bass/*.wav'));WB=sorted(glob.glob(P+'minicut*/package/VCSL/Idiophones/Struck Idiophones/Woodblock/*.wav'))
def hit(b,f,t,db,dur=2.5,pan=0): x=load(f);i=np.argmax(np.abs(x).max(1)>.02);put(b,x,t,db,pan,max(0,i/SR-.003),dur,fo=.5)
def music():
    b=np.zeros((N,2));t=T0
    # א: לילה שקט, פסנתר מהורהר (Am)
    bt=.30
    for i,m in enumerate([69,72,76,72,67,72,76]):note(b,PNO,m,t['1']+.05+i*bt,-15,2.2,(-1)**i*.25,.6)
    note(b,SUS,45,t['1'],-19,2.2,0,.4,.3);note(b,SUS,52,t['1']+.05,-21,2.1,.2,.4,.3)
    s=t['2'];hit(b,BD[3],s+.70,-9,1.6);note(b,SPL,45,s+.70,-7,.6);note(b,SPL,33,s+.70,-7,.6)
    # ב: אוסטינטו צ'לו סקרני שנבנה
    st=t['3'];en=t['6']+.50;q=.182;L=int((en-st)/q);ch=[(45,52,57),(41,48,57),(38,50,57),(40,52,56)]
    for i in range(L):
        tt=st+i*q;pr=(tt-st)/(en-st);c=ch[(i//16)%4];pat=[0,1,2,1,0,2,1,2][i%8];ac=3 if i%8==0 else(1 if i%4==0 else 0);note(b,SPQ if pr<.55 else SPL,c[pat],tt,-17+5*pr+ac,.32,(-1)**i*.2,.1)
        if i%8==0:note(b,PNO,c[0]+24,tt,-19+3*pr,1.6,.3,.5)
        if i%16==6 or i%16==14:note(b,PNO,c[2]+(24 if i%32<16 else 19),tt,-20+3*pr,1.2,-.3,.5)
        if pr>.6 and i%4==0:hit(b,WB[2],tt,-19,.3,.3)
    for i,k in enumerate((45,41,38,40)):
        tt=st+i*16*q
        if tt<en-.5:note(b,SUS,k,tt,-20+i*1.6,min(16*q,en-tt)+.1,0,.3,.35)
    # המכה: הסיבים ננעלים
    h=en;hit(b,TIM[0],h,-5,2.2);hit(b,BD[1],h,-7,2.);[note(b,SUF,m,h,-12,t['7']-h+.05,p,.25) for m,p in((33,0),(45,-.2),(46,.2))]
    # ג: שיר ערש מתחת לנחירה, נעצר בבועה
    p=t['7']+1.62
    for i,m in enumerate([84,79,76,79,84,79,76,79]):
        if t['7']+.1+i*.19<p-.05:note(b,PNO,m,t['7']+.1+i*.19,-19,.9,.2*(-1)**i,.4)
    note(b,SPL,46,p,-9,.5);note(b,PNO,30,p,-9,1.4);note(b,PNO,31,p,-11,1.4)
    for i in range(5):note(b,SPL,45+i,p+.42+i*.13,-13+i,.2)
    # צרחה
    s=t['8'];hit(b,TIM[2],s,-6,1.6);hit(b,BD[2],s,-7,1.6);[note(b,SPL,m,s,-8,.7,q_) for m,q_ in((57,.3),(58,-.3),(51,0),(39,0))];[note(b,SUF,m,s,-15,NF['8']/24,q_,.05) for m,q_ in((57,.2),(58,-.2),(52,0))]
    # ד: מתח עולה בזמן המשיכה, נפתר במז'ור
    st=t['9'];en=t['10b'];L=int((en-st)/q)
    for i in range(L):
        tt=st+i*q;pr=i/L;c=[(40,47,52),(41,48,53),(43,50,55),(44,50,56)][min(3,int(pr*4))];note(b,SPL,c[[0,1,2,1][i%4]],tt,-17+4*pr+(2 if i%4==0 else 0),.3,(-1)**i*.2,.1)
    note(b,SUS,40,st,-18,en-st,0,.2,.6);r=t['10b']+.10
    for i,m in enumerate((45,52,57,61,64,69)):note(b,PNO,m,r+i*.045,-11,3.2,(i-2.5)*.12,1.)
    [note(b,SUS,m,r,-15,t['11']-r+.1,p_,.7,.25) for m,p_ in((45,0),(52,.2),(57,-.2),(61,.1))]
    for i,m in enumerate((73,76,81)):note(b,PNO,m,t['10c']+.15+i*.16,-16,1.8,.2,.6)
    # ה: הליכה צולעת קומית (מקל צולע: ארוך-קצר)
    st=t['11'];e2=t['12']+.10;cy=1/.78/2;i=0;tt=st+.02;bass=[45,40,45,40,38,45]
    while tt<e2-.05:
        note(b,SPL,bass[i%6],tt,-12,.3);hit(b,WB[0],tt+cy*.62,-17,.3,.25);note(b,SPQ,bass[i%6]+12,tt+cy*.62,-14,.25,.2);note(b,PNO,[76,75,76,72,69,71][i%6],tt,-16,.5,-.2,.2);tt+=cy;i+=1
    hit(b,BD[1],t['12']+.12,-7,1.5);note(b,SPL,33,t['12']+.12,-7,.6)
    s=t['13'];note(b,PNO,58,s+.05,-14,.5);note(b,PNO,59,s+.05,-14,.5);s2=s+.42;hit(b,TIM[2],s2,-6,1.);[note(b,SPL,m,s2,-8,.6,q_) for m,q_ in((57,.3),(58,-.3),(39,0))]
    return b
SCR=float(__import__('os').environ.get('SCR','-4'))
def sfx():
    b=np.zeros((N,2));t=T0;f=lambda n,at,db,**k:put(b,fx(n),at,db,**k)
    f('night',t['1'],-19,dur=t['3'],fo=.4);f('sheet2',t['1']+.10,-8);f('rope1',t['1']+.55,-9);f('sheet1',t['1']+1.1,-14)
    s=t['2'];f('whoosh-fast-medium',s-.06,-14);f('rock1',s+.62,-1);f('rock2',s+.80,-6);f('bone2',s+.64,-10);f('gravel',s+1.05,-4,dur=1.4,fo=.5)
    s=t['3'];f('whoosh-medium-soft',s-.10,-12);f('shimmer-short-soft',s+.12,-15);f('squish2',s+.30,-15);f('rope2',s+.90,-11);f('swish-medium',s+1.0,-14)
    s=t['4'];f('whoosh-fast-soft',s-.08,-14);f('pop-medium-in',s+.12,-14);f('squish1',s+.36,-7,dur=1.);f('rubber',s+.40,-15,dur=.6);f('transform-shrink',s+.35,-14)
    s=t['5'];f('whoosh-medium-medium',s-.12,-11);f('zap2',s+.1,-20,dur=1.2,fo=.3);f('riser',s+.2,-17,dur=2.5);f('zap1',s+1.35,-5,dur=1.5,fo=.2);f('digital-glitch-clear',s+1.7,-19)
    s=t['6'];f('zap1',s,-12,ofs=1.4,dur=.5);f('boom',s+.50,-5);f('squish2',s+.50,-4);f('bone1',s+.56,-3);f('rope1',s+.80,-6);f('zap2',s+.55,-14,dur=1.5,fo=.4)
    s=t['7'];f('night',s,-20,dur=2.7,fo=.3);f('snore1',s,-6,dur=1.6,fo=.05);f('transform-inflate',s+.9,-19);f('bubpop',s+1.62,-2);f('swish-hard',s+1.62,-14);f('gasp2',s+1.72,-5)
    s=t['8'];f('sheet1',s-.05,-9);f('slap',s+.04,-12)
    s=t['8b'];f('night',s,-13,dur=1.05,fo=.2);f('light',s+.12,-1);f('light',s+.40,-5,pan=-.5);f('light',s+.50,-4,pan=.5);f('dog',s+.18,-7,dur=1.2,fo=.4)
    if __import__('os').path.exists('scream.wav'):   # צרחה אמיתית: בחדר, ואז עמומה מבחוץ כשרואים את הבית
        x=load('scream.wav');x=x/np.abs(x).max();i=max(0,np.argmax(np.abs(x).max(1)>.08)-240);x=x[i:];c=t['8b'];a=.16;L=NF['8b']/FPS+a-.04;lp=sosfilt(butter(3,1900,'low',fs=SR,output='sos'),x,axis=0);y=lp.copy()
        for d_,g_ in((.031,.35),(.057,.25),(.089,.18)):q=int(d_*SR);y[q:]+=lp[:-q]*g_
        u=np.clip((np.arange(len(x))/SR-a)/.03,0,1)[:,None];put(b,x*(1-u)*.9+y*u*1.05,c-a,SCR,dur=L,fo=.16)
    s=t['9'];f('sheet2',s-.04,-9);f('rope2',s+.45,-6);f('rope1',s+1.05,-7);f('rubber',s+1.5,-15,dur=.7)
    s=t['10a'];f('whoosh-medium-soft',s-.10,-12);f('transform-stretch',s+.2,-13);f('squish1',s+.3,-13,dur=1.2);f('rope1',s+.7,-11)
    s=t['10b'];f('squish2',s+.10,-8);f('transform-deflate',s+.15,-14);f('chime',s+.12,-19)
    s=t['10c'];f('fall',s-.02,-9);f('sheet1',s+.10,-11)
    s=t['11'];f('birds',s-.10,-14,dur=t['13']-s+.3,fo=.15);f('whoosh-fast-soft',s-.08,-15)
    w=fx('feet');cy=1/.78/2
    for i in range(5):
        if s+i*cy<t['12']-.05:put(b,w,s+.02+i*cy,-7,ofs=.05+(i%3)*.6,dur=.32,fo=.12)
    s=t['12'];f('rock1',s+.08,-8);f('bone2',s+.10,-14);f('gravel',s+.30,-14,dur=1.,fo=.3)
    s=t['13'];f('vinyl',s,-7);f('gasp2',s+.06,-7);f('swish-hard',s+.40,-14)
    if __import__('os').path.exists('scream2.wav'):x=load('scream2.wav');put(b,x/np.abs(x).max(),s+.42,SCR+1,dur=NF['13']/FPS-.43,fo=.02)   # צרחת הסיום נחתכת עם הסרטון
    return b
if __name__=='__main__':
    m,s=music(),sfx();sf.write('mu.wav',m,SR,subtype='FLOAT');sf.write('fx.wav',s,SR,subtype='FLOAT');print(DUR,'mu',np.abs(m).max().round(2),'fx',np.abs(s).max().round(2),{k:round(v,2) for k,v in T0.items()})
