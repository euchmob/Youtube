import numpy as np,wave,sys
sr=48000;D=12;n=sr*D;t=np.arange(n)/sr;rng=np.random.default_rng(3);L=np.zeros(n);Rr=np.zeros(n)
def add(s,at,g=1,pan=0):
    i=int(at*sr);s=s[:n-i];L[i:i+len(s)]+=s*g*(1-pan);Rr[i:i+len(s)]+=s*g*(1+pan)
def noise(d,lo,hi):
    m=int(d*sr);F=np.fft.rfft(rng.normal(size=m));f=np.fft.rfftfreq(m,1/sr);F*=(f>lo)*(f<hi)/np.sqrt(f+20);s=np.fft.irfft(F,m);return s/abs(s).max()
def boom(d=2.2):
    u=np.arange(int(d*sr))/sr;return np.sin(2*np.pi*(38*u+9*(1-np.exp(-u*9))))*np.exp(-u*2.3)+.25*noise(d,60,900)*np.exp(-u*14)
def bell(f,d=2.5):
    u=np.arange(int(d*sr))/sr;return sum(a*np.sin(2*np.pi*f*k*u)*np.exp(-u*(1.6+k)) for k,a in((1,1),(2.01,.4),(3.03,.2)))*np.minimum(1,u*300)
def riser(d):
    u=np.arange(int(d*sr))/sr/d;return noise(d,300,7000)*u**3+.4*np.sin(2*np.pi*(90*u*d+140*d*u**3/3))*u**2
for f,g in((55,.2),(82.4,.13),(110,.08),(130.8,.06),(164.8,.045)):
    for p,dt in((-.4,-.3),(.4,.3)): add(np.sin(2*np.pi*(f+dt)*t+p)*(.75+.25*np.sin(t*.9+f))*np.minimum(1,t*3),0,g,p)
add(noise(D,80,700)*(.6+.4*np.sin(t*1.3)),0,.12)
for a in np.arange(.75,8,.75): add(boom(.7),a,.28)
for a,g in((0,.9),(4,.9),(8,1.0),(10.75,.8)): add(boom(),a,g)
add(riser(1.2),2.8,.4);add(riser(1.6),6.4,.6)
for i,f in enumerate((440,523.3,659.3,587.3)): add(bell(f),4.25+i*.75,.13,(-1)**i*.4)
for i,f in enumerate((880,1046.5,1318.5)): add(bell(f),8.05+i*.45,.09,(-1)**i*.5)
o=np.stack([L,Rr],1);o*=np.minimum(1,(D-t)/.15)[:,None];o=np.tanh(o*1.1);o/=abs(o).max()*1.12
w=wave.open(sys.argv[1],'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((o*32767).astype('<i2').tobytes())
