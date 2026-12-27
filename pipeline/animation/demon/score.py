"""Original score + sound design, synced to timing.json / cuts.json. python3 score.py out.wav"""
import numpy as np,json,wave,sys
sr=48000;T=json.load(open('timing.json'));C=json.load(open('cuts.json'));D=T['end'];n=int(D*sr);rng=np.random.default_rng(5);M=np.zeros((n,2));FX=np.zeros((n,2))
W={(w['s'],w['j']):w for w in T['words']};at=lambda s,j=0:W[(s,j)]['a']
def add(B,s,t,g=1,p=0):
    i=max(0,int(t*sr));s=s[:max(0,n-i)];B[i:i+len(s),0]+=s*g*(1-p);B[i:i+len(s),1]+=s*g*(1+p)
U=lambda d:np.arange(int(d*sr))/sr
hz=lambda m:440*2**((m-69)/12)
def noise(d,lo,hi):
    m=int(d*sr);F=np.fft.rfft(rng.normal(size=m));f=np.fft.rfftfreq(m,1/sr);F*=(f>lo)*(f<hi)/np.sqrt(f+20);s=np.fft.irfft(F,m);return s/abs(s).max()
def pad(m,d):
    u=U(d);s=sum(np.sin(2*np.pi*hz(m)*k*(1+q)*u+k+q*900)/k**1.7 for k in range(1,6) for q in(-.0022,0,.0025));return s/4*np.minimum(1,u/.35)*np.minimum(1,(d-u)/.4)
def pluck(m,d=1.6):
    N=int(sr/hz(m));b=rng.uniform(-1,1,N);b=(b+np.roll(b,1)+np.roll(b,2))/3;L=int(d*sr);o=np.empty(L)
    for i in range(0,L,N):
        k=min(N,L-i);o[i:i+k]=b[:k];b=.996*(.5*b+.5*np.roll(b,1))
    return o*np.minimum(1,np.arange(L)[::-1]/2000)
def bell(m,d=2.4):
    u=U(d);return sum(a*np.sin(2*np.pi*hz(m)*k*u)*np.exp(-u*(1.5+k)) for k,a in((1,1),(2.01,.3),(3.9,.12)))*np.minimum(1,u*400)
def flute(m,d):
    u=U(d);v=1+.005*np.sin(2*np.pi*5.2*u)*np.minimum(1,u*2);ph=2*np.pi*np.cumsum(hz(m)*v)/sr;return (np.sin(ph)+.25*np.sin(2*ph)+.05*noise(d,800,4000))*np.minimum(1,u/.09)*np.minimum(1,(d-u)/.15)
def taiko(d=1.1,f=62):
    u=U(d);return np.sin(2*np.pi*(f*u+5*(1-np.exp(-u*16))))*np.exp(-u*4.5)+.2*noise(d,100,1400)*np.exp(-u*30)
def boom(d=2.4):
    u=U(d);return np.sin(2*np.pi*(36*u+9*(1-np.exp(-u*9))))*np.exp(-u*2)+.2*noise(d,60,800)*np.exp(-u*12)
def whoosh(d=.42):
    u=U(d)/d;return noise(d,500,6000)*np.sin(np.pi*u)**2
def riser(d):
    u=U(d)/d;return noise(d,300,7000)*u**3+.3*np.sin(2*np.pi*(110*u*d+150*d*u**3/3))*u**2
beat=60/92;burst=at(5,9);night=at(4);theory=at(6);split=at(10);last=at(11)
CH=[[50,57,62,65],[46,53,58,62],[53,57,60,65],[48,55,60,64]]
bar=beat*4;i=0;t=0
while t<D:
    c=CH[i%4];quiet=night-.1<=t+bar*.5<burst;d=min(bar+.35,D-t)
    if d>.9:
        for m in c:add(M,pad(m,d),t,.052 if quiet else .07,rng.uniform(-.4,.4))
        add(M,np.sin(2*np.pi*hz(c[0]-12)*U(d))*np.minimum(1,U(d)*9)*np.minimum(1,(d-U(d))/.3),t,.10)
    for k in range(8):
        b=t+k*beat/2
        if b>=D-.1:break
        m=[c[0],c[2],c[1],c[3],c[2]+12,c[3],c[1],c[2]][k]+12
        q=night-.1<=b<burst
        if q:
            if k%2==0:add(M,bell(m+12,1.8),b,.05,(-1)**k*.3)
        else:add(M,pluck(m),b,.24,.35*(-1)**k)
        if not q and not(theory<=b<theory+2.2):
            if k in(0,3,6):add(M,taiko(),b,.34 if k==0 else .2)
            if b>burst or b<night:
                if k%2:add(M,noise(.06,4000,12000)*np.exp(-U(.06)*70),b,.05,.3)
    i+=1;t+=bar
# flute theme: lonely in the night scene, returns on the theory and the ending
def tune(t0,ns,g):
    for m,l in ns:
        if t0+l*beat<D:add(M,flute(m,l*beat*1.05),t0,g,.12)
        t0+=l*beat
tune(night+.3,[(74,1.5),(77,.5),(76,1),(72,1),(74,2),(69,2),(70,1),(72,1),(74,2)],.075)
tune(at(6,4),[(74,1),(77,1),(81,2),(79,1),(77,1),(76,2),(74,1),(72,1),(69,2)],.075)
tune(split,[(81,1.5),(79,.5),(77,1),(76,1),(74,2),(77,1),(76,1)],.08)
# breath of near-silence right before the burst
g=np.ones(n);a,b=int((burst-.55)*sr),int((burst-.02)*sr);g[a:b]=np.linspace(1,.05,b-a)**.5*.6;M*=g[:,None]
for k,c in enumerate(C[1:]):add(FX,whoosh(),c-.2,.13,(-1)**k*.4)
for w in((0,11),(1,6),(1,14),(2,13),(5,9),(7,13),(8,8),(10,0),(11,13)):add(FX,boom(),at(*w)-.03,.75 if w==(5,9) else .42)
add(FX,riser(1.5),burst-1.55,.35);add(FX,riser(1.2),D-1.25,.2)
for w in((0,0),(3,0),(6,0),(9,0)):
    for k,m in enumerate((86,89,93)):add(FX,bell(m,1.8),at(*w)+k*.07,.035,(-1)**k*.5)
h=at(5,7)
while h<burst-.3:add(FX,taiko(.4,50),h,.5);add(FX,taiko(.4,46),h+.17,.35);h+=.55
# simple stereo reverb on music
L=int(1.8*sr)
def rev(x):
    ir=rng.normal(size=L)*np.exp(-np.arange(L)/sr*3.6);N=2**int(np.ceil(np.log2(n+L)));y=np.fft.irfft(np.fft.rfft(x,N)*np.fft.rfft(ir,N),N)[:n];return y*(abs(x).max()/abs(y).max())
M=M+.33*np.stack([rev(M[:,0]),rev(M[:,1])],1)
def out(o,p):
    o=np.tanh(o*1.25);w=wave.open(p,'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((o/abs(o).max()*.88*32767).astype('<i2').tobytes())
out(M+FX,sys.argv[1])
