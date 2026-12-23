import numpy as np
from skimage import measure
def V(*a): return np.array(a, float)
def rot(ax, deg):
    a=np.radians(deg); c,s=np.cos(a),np.sin(a)
    return np.array({'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[ax])
def ell(p,c,r,R=None):
    q=p-np.asarray(c,float)
    if R is not None: q=q@R
    r=np.asarray(r,float); k0=np.linalg.norm(q/r,axis=-1); k1=np.linalg.norm(q/(r*r),axis=-1); return k0*(k0-1)/np.maximum(k1,1e-9)
def cap(p,a,b,ra,rb=None):
    a=np.asarray(a,float);b=np.asarray(b,float); rb=ra if rb is None else rb; ba=b-a; t=np.clip(((p-a)@ba)/(ba@ba),0,1); return np.linalg.norm(p-a-t[...,None]*ba,axis=-1)-(ra+(rb-ra)*t)
def smin(a,b,k): h=np.clip(0.5+0.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def torus(p,c,R,r,M=None,sq=(1,1)):
    q=p-np.asarray(c,float)
    if M is not None: q=q@M
    d=np.sqrt((q[...,0]/sq[0])**2+(q[...,1]/sq[1])**2)-R; return np.sqrt(d*d+q[...,2]**2)-r
def box(p,c,h,r=0.0,M=None):
    q=p-np.asarray(c,float)
    if M is not None: q=q@M
    q=np.abs(q)-(np.asarray(h,float)-r); return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
def chain(p,P,R,k=0.02):
    d=None
    for i in range(len(P)-1):
        e=cap(p,P[i],P[i+1],R[i],R[i+1]); d=e if d is None else smin(d,e,k)
    return d
def spline(P,n=24):
    P=np.asarray(P,float); Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); out=[]; m=len(P)-1
    for i in range(n+1):
        u=i/n*m; j=min(int(u),m-1); t=u-j; a,b,c,d=Q[j],Q[j+1],Q[j+2],Q[j+3]; out.append(0.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return np.array(out)
def mesh(f,lo,hi,res):
    lo=np.asarray(lo,float);hi=np.asarray(hi,float); n=np.ceil((hi-lo)/res).astype(int)+1
    ax=[lo[i]+np.arange(n[i])*res for i in range(3)]; vol=np.empty(n,np.float32)
    for i in range(0,n[0],16):
        g=np.stack(np.meshgrid(ax[0][i:i+16],ax[1],ax[2],indexing='ij'),-1); vol[i:i+16]=f(g)
    v,t,_,_=measure.marching_cubes(vol,0.0,spacing=(res,)*3); return v+lo,t.copy()
def grad(f,p,e=0.0015):
    g=np.stack([f(p+np.eye(3)[i]*e)-f(p-np.eye(3)[i]*e) for i in range(3)],-1); return g/np.maximum(np.linalg.norm(g,axis=-1,keepdims=True),1e-9)
# cheap smooth noise
def noise(p,s=1.0,seed=0):
    r=np.random.default_rng(seed); q=p*s; out=0
    for _ in range(5):
        d=r.normal(size=3); d/=np.linalg.norm(d); out=out+np.sin(q@d*6.283*r.uniform(.6,1.5)+r.uniform(0,6.28))
    return out/5
