# Paints the in-game map: ink and wash on old paper, drawn from the real terrain.  map.py <height.f32> <out.webp>
import numpy as np, sys, json
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
import os; os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))
N=1025; h=np.fromfile(sys.argv[1], np.float32).reshape(N,N)
if h.max()>2000: h=h*.02-20
S=1200; Z=(S/(N-1))
H=nd.zoom(h, S/N, order=1)[:S,:S]; H=nd.gaussian_filter(H,.8)
px=1600/S; gy,gx=np.gradient(H,px)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
rng=np.random.default_rng(3)
def fbm(f,o=5,s=0):
    r=np.random.default_rng(s); out=np.zeros((S,S)); a=.5
    for i in range(o):
        n=int(f*2**i)+3; g=r.random((n,n)); out+=a*nd.zoom(g,S/n*1.02,order=3)[:S,:S]; a*=.5
    return out
paper=np.array([.86,.76,.58]); ink=np.array([.20,.13,.08])
n1,n2=fbm(4,6,1),fbm(40,4,2)
base=paper*(1+.22*(n1-.5)[...,None]+.10*(n2-.5)[...,None])
macro=np.asarray(Image.open('web/assets/world/macro.webp').convert('RGB').resize((S,S),Image.LANCZOS)).astype(float)/255
splat=np.asarray(Image.open('web/assets/world/splat.webp').convert('RGB').resize((S,S),Image.LANCZOS)).astype(float)/255
lum=macro.mean(2,keepdims=True); tint=macro/np.maximum(lum,.05); tint=nd.gaussian_filter(tint,(5,5,0))
X,Zc=np.meshgrid((np.arange(S)+.5)*px-800,(np.arange(S)+.5)*px-800)
# regional washes
def reg(w,c,k,out): return out*(1-(w*k)[...,None])+out*np.array(c)*(w*k)[...,None]
blur=lambda m,s: nd.gaussian_filter(m.astype(float),s)
d=np.hypot(X,Zc+40); wob=np.sin(X*.013)*26+np.sin(Zc*.017+1)*22
r5=blur(d<205,8); r4=blur((d>=205)&(Zc<-345+wob*.4),16); r2=blur((d>=205)&(X<-262+wob*.5)&(Zc<300+wob)&~(Zc<-345+wob*.4),14); r3=blur((d>=205)&(X>262-wob*.5)&(Zc<300+wob)&~(Zc<-345+wob*.4),14); r1=np.clip(1-r5-r4-r2-r3,0,1)
c=base.copy()
for w,co,k in ((r1,[.97,.90,.66],.62),(r2,[.62,.80,.80],.66),(r3,[.90,.62,.48],.62),(r4,[.90,.95,.98],.72),(r5,[1.04,.90,.66],.6)): c=reg(w,co,k,c)
c*=1+(tint-1)*.10; g_=c.mean(2,keepdims=True); c=g_+(c-g_)*.86
# hill shading and slope hatching
sh=(-gx*.75-gy*.75+1.1)/np.sqrt(gx**2+gy**2+1.21); sh=nd.gaussian_filter(sh,.7); c*= (.52+.62*np.clip(sh,0,1.15))[...,None]
sl=np.hypot(gx,gy); hat=(np.sin((X*.9+Zc*.35)*1.9+fbm(14,3,5)*9)>.35)&(sh<.62)&(sl>.55); c=np.where(hat[...,None],c*.72+ink*.12,c)
# contour lines
for st,k in ((8,.16),(40,.34)):
    q=H/st; f=np.abs(q-np.round(q)); w=np.hypot(*np.gradient(q)); ln=np.clip(1.15-f/np.maximum(w,1e-4),0,1)*ss(.0,.02,w)*k; c=c*(1-ln[...,None])+ink*ln[...,None]
# water: lake level and sea
import re
wsrc=open('web/js/water.js').read(); print(re.findall(r'(?:lake|sea|LAKE|SEA|level)[^;]{0,90}',wsrc)[:6])
lake=blur((H<13.05)&(X<-150),.6); sea=blur((H<1.2),.6); edge=np.clip(np.hypot(X,Zc)-790,0,60)/60
wat=np.clip(lake+sea,0,1); deep=nd.distance_transform_edt(wat>.5); wc=np.array([.36,.50,.55])*(1.05-.35*ss(0,60,deep))[...,None]*(1+.2*(n1-.5))[...,None]
c=c*(1-wat[...,None]*.86)+wc*wat[...,None]*.86
for k in range(1,6):
    r=k*5.5; ln=np.clip(1-np.abs(deep-r)*1.1,0,1)*(.42/k)*(wat>.5); c=c*(1-ln[...,None])+ink*ln[...,None]
shore=np.clip(1.3-np.abs(nd.gaussian_filter(wat,.8)-.5)*4,0,1)*.7; c=c*(1-shore[...,None])+ink*shore[...,None]
# lava in the caldera
lava=(H<96.5)&(np.hypot(X-606,Zc+184)<62); 
im=Image.fromarray((np.clip(c,0,1)*255).astype(np.uint8)); 
# little trees
dr=ImageDraw.Draw(im,'RGBA'); g=rng.random((9000,2))*S
wood=splat[...,1] if splat.shape[2]>1 else splat[...,0]
def at(a,x,y): return a[min(S-1,int(y)),min(S-1,int(x))]
cnt=0
for x,y in sorted(g.tolist(),key=lambda q:q[1]):
    if at(wat,x,y)>.2 or at(sl,x,y)>.55 or at(d,x,y)<215: continue
    r3w,r4w,r2w,r1w=at(r3,x,y),at(r4,x,y),at(r2,x,y),at(r1,x,y); dens=.05*r1w+.34*r3w+.26*r4w+.07*r2w
    if rng.random()>dens: continue
    s=rng.uniform(3.6,6); cnt+=1
    if r4w>.5: dr.polygon([(x-s*.5,y),(x,y-s*1.9),(x+s*.5,y)],fill=(222,232,238,235),outline=(52,40,32,220))
    else:
        col=(172,66,34,235) if r3w>.5 else (92,120,110,225) if r2w>.5 else (176,150,62,235); dr.line([(x,y),(x,y-s)],fill=(52,36,24,220),width=1); dr.ellipse([x-s*.62,y-s*1.9,x+s*.62,y-s*.62],fill=col,outline=(52,36,24,220))
print('trees',cnt)
P=json.load(open('web/assets/world/paths.json'))
for k,v in P.items():
    q=[((x+800)/px,(z+800)/px) for x,z in v]
    seg=[]; acc=0
    for a,b in zip(q,q[1:]):
        L=np.hypot(b[0]-a[0],b[1]-a[1]); n=max(1,int(L/1.0))
        for i in range(n):
            t=i/n; acc+=L/n; seg.append((a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,(acc%9)<5.6))
    for x,y,on in seg:
        if on: dr.ellipse([x-1.25,y-1.25,x+1.25,y+1.25],fill=(58,34,18,215))
# places, drawn in ink
K=2; ov=Image.new('RGBA',(S*K,S*K),(0,0,0,0)); o=ImageDraw.Draw(ov); INK=(46,28,16,255); PAP=(236,214,170,255); RED=(150,48,26,255); GOLD=(214,150,48,255)
def P0(x,z): return ((x+800)/px*K,(z+800)/px*K)
def poly(pts,f=PAP,w=3): o.polygon(pts,fill=f); o.line(pts+[pts[0]],fill=INK,width=w,joint='curve')
def tower(x,y,w,h,roof=True,f=PAP,rf=RED):
    poly([(x-w/2,y),(x-w/2,y-h),(x+w/2,y-h),(x+w/2,y)],f)
    if roof: poly([(x-w*.75,y-h),(x,y-h-w*1.5),(x+w*.75,y-h)],rf)
    else:
        for i in (-1,0,1): o.rectangle([x+i*w*.34-w*.12,y-h-w*.24,x+i*w*.34+w*.12,y-h],fill=f,outline=INK,width=2)
    o.rectangle([x-w*.1,y-h*.62,x+w*.1,y-h*.38],fill=INK)
def shade(x,y,w): o.ellipse([x-w,y-w*.18,x+w*1.25,y+w*.22],fill=(40,24,12,70))
def castle(x,y,s,f=PAP,rf=RED):
    shade(x,y,s*1.5); tower(x-s*.45,y-s*.3,s*.4,s*1.25,True,f,rf); tower(x+s*.45,y-s*.3,s*.4,s*1.25,True,f,rf); tower(x,y-s*.2,s*.5,s*1.75,True,f,rf); poly([(x-s*1.2,y),(x-s*1.2,y-s*.55),(x+s*1.2,y-s*.55),(x+s*1.2,y)],f); tower(x-s*1.2,y,s*.42,s*.9,False,f); tower(x+s*1.2,y,s*.42,s*.9,False,f); o.pieslice([x-s*.2,y-s*.45,x+s*.2,y+s*.35],180,360,fill=INK)
def church(x,y,s,f=PAP,rf=RED,spire=True):
    shade(x,y,s*1.2); poly([(x-s*.9,y),(x-s*.9,y-s*.6),(x+s*.5,y-s*.6),(x+s*.5,y)],f); poly([(x-s*1.0,y-s*.6),(x-s*.6,y-s*1.15),(x+s*.3,y-s*1.15),(x+s*.6,y-s*.6)],rf); tower(x+s*.72,y,s*.5,s*1.25,spire,f,rf)
def house(x,y,s,f=PAP,rf=RED): poly([(x-s*.5,y),(x-s*.5,y-s*.5),(x+s*.5,y-s*.5),(x+s*.5,y)],f); poly([(x-s*.68,y-s*.5),(x,y-s*1.05),(x+s*.68,y-s*.5)],rf); o.rectangle([x-s*.1,y-s*.3,x+s*.1,y],fill=INK)
def tent(x,y,s,f=GOLD): poly([(x-s*.7,y),(x,y-s),(x+s*.7,y)],f); o.polygon([(x-s*.14,y),(x,y-s*.6),(x+s*.14,y)],fill=INK)
def stones(x,y,s,n=9,f=PAP):
    for i in range(n):
        a=i/n*6.283; X0=x+np.cos(a)*s; Y0=y+np.sin(a)*s*.55; poly([(X0-4,Y0),(X0-3,Y0-15),(X0+3,Y0-16),(X0+4,Y0)],f,2)
def cols(x,y,s,f=PAP):
    shade(x,y,s)
    for i in (-1,-.35,.35,1): poly([(x+i*s-4,y),(x+i*s-4,y-s*(1.1 if i!=.35 else .55)),(x+i*s+4,y-s*(1.1 if i!=.35 else .55)),(x+i*s+4,y)],f,2)
    poly([(x-s*1.15,y-s*1.1),(x-s*1.15,y-s*1.3),(x-s*.2,y-s*1.3),(x-s*.2,y-s*1.1)],f,2)
Q=P0(-40,712); cols(*Q,20); Q=P0(80,548); church(Q[0],Q[1],25); Q=P0(-120,490); [tent(Q[0]+a,Q[1]+b,19) for a,b in ((-22,-4),(20,-6),(0,10))]; Q=P0(-300,566); stones(*Q,30); Q=P0(0,318); castle(Q[0],Q[1],46); Q=P0(180,468); shade(*Q,18); tower(*Q,17,44,False); Q=P0(-190,646); cols(*Q,16); Q=P0(240,670); house(*Q,24)
B=(196,214,206,255); BR=(62,92,104,255); Q=P0(-436,168); [house(Q[0]+a,Q[1]+b,22,B,BR) for a,b in ((-30,-8),(26,-10),(-4,8))]; Q=P0(-619,136); shade(*Q,18); tower(*Q,19,58,True,B,BR); Q=P0(-556,-10); stones(*Q,26,8,B); Q=P0(-600,-120); church(Q[0],Q[1],40,B,BR); Q=P0(-420,-112); cols(*Q,13,B)
E0=(120,86,70,255); ER=(196,72,26,255); Q=P0(436,152); [tent(Q[0]+a,Q[1]+b,20,ER) for a,b in ((-24,-6),(22,-4),(0,12))]; Q=P0(522,46); o.line([Q,(Q[0],Q[1]-34)],fill=INK,width=8); [o.line([(Q[0],Q[1]-20-k*4),(Q[0]+a,Q[1]-46-k*3)],fill=INK,width=4) for k,a in enumerate((-22,20,-10,12))]; [o.ellipse([Q[0]+a-5,Q[1]+b-5,Q[0]+a+5,Q[1]+b+5],fill=GOLD) for a,b in ((-22,-50),(20,-52),(-8,-58),(10,-60))]; Q=P0(628,122); stones(*Q,22,8,(70,56,60,255)); Q=P0(440,-128); castle(Q[0],Q[1],32,E0,ER)
Q=P0(606,-176); [o.arc([Q[0]-k*13,Q[1]-k*8,Q[0]+k*13,Q[1]+k*8],0,360,fill=(214,84,24,255),width=4) for k in (1,2,3)]; o.polygon([(Q[0]-34,Q[1]-6),(Q[0]-10,Q[1]-34),(Q[0]-4,Q[1]-14),(Q[0]+4,Q[1]-14),(Q[0]+10,Q[1]-34),(Q[0]+34,Q[1]-6),(Q[0]+12,Q[1]-10),(Q[0],Q[1]+22),(Q[0]-12,Q[1]-10)],fill=INK)
W=(238,240,240,255); WR=(94,116,140,255); Q=P0(-180,-520); church(Q[0],Q[1],30,W,WR); Q=P0(200,-560); o.ellipse([Q[0]-34,Q[1]-18,Q[0]+34,Q[1]+18],fill=(186,216,228,255),outline=INK,width=3); [o.line([(Q[0]+a,Q[1]+b),(Q[0]+a+16,Q[1]+b-7)],fill=INK,width=2) for a,b in ((-20,4),(2,8),(-4,-4))]; Q=P0(0,-620); poly([(Q[0]-44,Q[1]),(Q[0]-40,Q[1]-62),(Q[0]-22,Q[1]-62),(Q[0]-22,Q[1])],W); poly([(Q[0]+44,Q[1]),(Q[0]+40,Q[1]-62),(Q[0]+22,Q[1]-62),(Q[0]+22,Q[1])],W); poly([(Q[0]-52,Q[1]-62),(Q[0]-46,Q[1]-80),(Q[0]+46,Q[1]-80),(Q[0]+52,Q[1]-62)],W)
G0=(246,226,176,255); GR=(196,138,44,255)
for i in range(16):
    a=i/16*6.283+.2; Q=P0(np.cos(a)*150,-40+np.sin(a)*150)
    if abs(np.cos(a))<.12: continue
    tower(Q[0],Q[1]+12,17,30 if i%2 else 40,True,G0,GR)
for i in range(10):
    a=i/10*6.283; Q=P0(np.cos(a)*84,-40+np.sin(a)*84); tower(Q[0],Q[1]+8,15,36 if i%2 else 26,True,G0,GR)
# the Blade itself
Q=P0(0,-16); x,y=Q; shade(x,y,34); halo=Image.new('RGBA',ov.size,(0,0,0,0)); hd=ImageDraw.Draw(halo); hd.ellipse([x-120,y-300,x+120,y+60],fill=(255,214,120,120)); halo=halo.filter(ImageFilter.GaussianBlur(46)); ov=Image.alpha_composite(halo,ov); o=ImageDraw.Draw(ov)
poly([(x,y+6),(x-13,y-40),(x-15,y-190),(x+15,y-190),(x+13,y-40)],(255,240,200,255),4); o.line([(x,y-6),(x,y-186)],fill=GOLD,width=6); [o.line([(x-13,y-60-k*32),(x-2,y-72-k*32),(x+12,y-58-k*32)],fill=INK,width=2) for k in range(4)]
for e in (-1,1): poly([(x,y-188),(x+e*30,y-200),(x+e*66,y-226),(x+e*54,y-196),(x+e*34,y-178),(x,y-172)],GOLD,4)
poly([(x-7,y-196),(x-7,y-250),(x+7,y-250),(x+7,y-196)],(120,74,36,255),4); o.ellipse([x-13,y-274,x+13,y-248],fill=GOLD,outline=INK,width=4)
ov=ov.resize((S,S),Image.LANCZOS); im=im.convert('RGBA'); im=Image.alpha_composite(im,ov).convert('RGB')
a=np.asarray(im).astype(float)/255
# worn edges, folds and stains
e=np.minimum.reduce([X+800,800-X,Zc+800,800-Zc])/px; burn=ss(46,0,e+(n1-.5)*46+(n2-.5)*16); a=a*(1-burn[...,None]*.72)+np.array([.16,.09,.05])*burn[...,None]*.72
for f in (S/3,2*S/3):
    for q in (np.arange(S)[None,:],np.arange(S)[:,None]):
        v=np.exp(-((q-f)/2.2)**2); u=np.exp(-((q-f-3.4)/2.6)**2); a*=1-.16*(v*np.ones((S,S)))[...,None]; a*=1+.10*(u*np.ones((S,S)))[...,None]
st=ss(.56,.72,fbm(3,4,9)); a*=1-.10*st[...,None]
Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save(sys.argv[2],quality=86,method=6); print(os.path.getsize(sys.argv[2])//1024,'KB')
