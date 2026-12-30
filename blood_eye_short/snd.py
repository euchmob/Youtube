import numpy as np,subprocess
from scipy.signal import butter,sosfilt
from scipy.io import wavfile
sr=44100;D=1310/30;N=int(D*sr);rng=np.random.default_rng(3)
def load(f):return np.frombuffer(subprocess.run(["ffmpeg","-loglevel","error","-i",f,"-ar","44100","-ac","1","-f","f32le","-"],capture_output=True).stdout,np.float32)
vo=np.zeros(N);v=load('vo.wav')[:N];vo[:len(v)]=v
fx=np.zeros((N,2));mu=np.zeros((N,2))
def T(d):return np.arange(int(d*sr))/sr
def F(x,lo=None,hi=None):
    if lo:x=sosfilt(butter(2,lo,'hp',fs=sr,output='sos'),x)
    if hi:x=sosfilt(butter(2,hi,'lp',fs=sr,output='sos'),x)
    return x
def put(b,x,t,g=1,p=0):
    i=int(t*sr);x=x[:max(0,N-i)];b[i:i+len(x),0]+=x*g*(1-max(0,p));b[i:i+len(x),1]+=x*g*(1+min(0,p))
nz=lambda d:rng.standard_normal(int(d*sr))
def sweep(f0,f1,d):t=T(d);return np.sin(2*np.pi*np.cumsum(f0*(f1/f0)**(t/d))/sr)
def whoosh(d,up=.6,lo=300,hi=5000):
    n=nz(d);t=T(d)/d;e=np.where(t<up,(t/up)**2,((1-t)/(1-up))**1.5);return (F(n,lo,1400)*(1-t)+F(n,1200,hi)*t)*e*.5
def boom(d=1.2):t=T(d);return sweep(120,32,d)*np.exp(-t*4)+F(nz(d),None,900)*np.exp(-t*18)*.6
def splat(d=.6):
    t=T(d);x=F(nz(d),200,2600)*np.exp(-t*13)
    for _ in range(14):
        a=rng.uniform(0,d*.7);q=.06;y=sweep(rng.uniform(300,700),rng.uniform(900,1600),q)*np.hanning(int(q*sr))*.35;i=int(a*sr);x[i:i+len(y)]+=y[:len(x)-i]
    return x
def riser(d):t=T(d)/d;return (F(nz(d),600,7000)*.25+sweep(180,900,d)*.18)*t**2
def pluck(f,d=.5):t=T(d);return (np.sin(2*np.pi*f*t)+.5*np.sin(4*np.pi*f*t)*np.exp(-t*9)+.25*np.sin(6*np.pi*f*t)*np.exp(-t*16))*np.exp(-t*8)*np.minimum(1,t*400)
put(fx,whoosh(.5),0,.35);put(fx,riser(1.35),6.45,.75);put(fx,boom(),7.84,.8);put(fx,F(nz(.8),1200,9000)*np.exp(-T(.8)*6),7.86,.28);put(fx,whoosh(.7,.2),7.86,.6)
put(fx,sweep(55,80,1.6)*np.hanning(int(1.6*sr)),9.5,.45)
for k in range(5):put(fx,boom(.35),10.5+k*.45,.28)
put(fx,whoosh(1.1,.85),13.0,.9)
put(fx,F(nz(2.0),40,260)*np.hanning(int(2*sr)),14.0,1.1)
for k in np.arange(14.12,15.9,.87):put(fx,boom(.4),k,.55);put(fx,boom(.3),k+.2,.32)
put(fx,whoosh(.55,.6),15.6,.7);put(fx,boom(.6),16.27,.75);put(fx,F(nz(.2),500,3000)*np.exp(-T(.2)*30),16.27,.35)
t=T(.72);put(fx,sweep(170,620,.72)*(1+.6*np.sin(2*np.pi*31*t))*(t/.72)**1.4,17.33,.22)
put(fx,sweep(900,120,.09)*np.exp(-T(.09)*20),18.05,1.0);put(fx,boom(),18.06,.85);put(fx,splat(.9),18.07,.85)
put(fx,whoosh(.4,.8),21.85,.6);put(fx,boom(.4),22.3,.45)
q=1.2;t=T(q);put(fx,F(nz(q),250,1500)*(.55+.45*np.sign(np.sin(2*np.pi*(22+8*np.sin(5*t))*t)))*np.hanning(len(t))**.4,22.45,.30)
put(fx,F(nz(.8),3500,9000)*(rng.random(int(.8*sr))>.985).astype(float)*np.hanning(int(.8*sr)),22.95,1.4)
put(fx,whoosh(.5,.35),23.95,.5);put(fx,(sweep(110,82,1.8)+sweep(155.6,116.5,1.8)*.7)*np.hanning(int(1.8*sr)),25.1,.28)
put(fx,boom(.7),27.05,.7);put(fx,pluck(1318,.9),27.05,.28)
sc=[1047,1175,1319,1568,1760,2093]
for i in range(30):put(fx,pluck(sc[rng.integers(6)],.4),28.15+i*.105,.075,rng.uniform(-.7,.7))
put(fx,whoosh(1.0,.7),31.0,.8)
for f in(233,247,349,370):put(fx,sweep(f,f*1.03,.9)*np.exp(-T(.9)*2.5),32.42,.08)
for i in range(14):put(fx,F(nz(.03),2000,None)*np.exp(-T(.03)*150),35.62+2.05*((i+.5)/14),.45);put(fx,pluck(880*2**(i/12),.2),35.62+2.05*((i+.5)/14),.07)
for i,f in enumerate((1047,1319,1568,2093)):put(fx,pluck(f,.9),38.1+i*.07,.10)
put(fx,riser(1.7),40.85,.8);put(fx,boom(.6),42.5,.5);put(fx,riser(.7),42.95,.5)
# original comic-suspense score, 112 bpm, A minor
b=60/112;ch=[(110,[220,261.6,329.6]),(87.3,[220,261.6,349.2]),(73.4,[220,293.7,349.2]),(82.4,[207.7,246.9,329.6])]
k=0;tt=0.
while tt<D:
    bar=int(k//8)%4;st=k%8;root,c=ch[bar];mut=(7.55<tt<8.7)or(tt>42.45)or(17.5<tt<18.05)
    thin=14<tt<16 or 24.9<tt<27
    if not mut:
        if st in(0,3,4,6):
            x=T(.42);put(mu,(np.sin(2*np.pi*root*x)+.35*np.sin(4*np.pi*root*x))*np.exp(-x*6)*np.minimum(1,x*200),tt,.34)
        if not thin:
            put(mu,pluck(c[[0,1,2,1,0,2,1,2][st]]*2,.45),tt,.15,-.35 if st%2 else .35)
            if st%2:put(mu,F(nz(.05),6000,None)*np.exp(-T(.05)*90),tt,.09)
            if st in(2,6):put(mu,F(nz(.14),900,6000)*np.exp(-T(.14)*30),tt,.13)
        if st==0:
            x=T(b*4);e=np.minimum(1,x*3)*np.minimum(1,(b*4-x)*3)
            for f in c:put(mu,F(np.sign(np.sin(2*np.pi*f*x))+np.sign(np.sin(2*np.pi*f*1.004*x)),None,700)*e,tt,.017)
    k+=1;tt+=b/2
env=sosfilt(butter(1,5,'lp',fs=sr,output='sos'),np.abs(vo));env=np.clip(env/ (np.percentile(env,90)+1e-9),0,1)
vr=np.sqrt(np.mean(vo[np.abs(vo)>.02]**2));vo*=.16/vr;vo=np.tanh(vo*1.3)/1.3
mix=vo[:,None]+mu*.74*(1-.5*env)[:,None]+fx*.38*(1-.52*env)[:,None]
f=int(.012*sr);mix[-f:]*=np.linspace(1,0,f)[:,None]
wavfile.write('mix.wav',sr,(mix/max(1,np.abs(mix).max()+1e-9)*.95).astype(np.float32))
