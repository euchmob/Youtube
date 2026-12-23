import bpy,numpy as np,sys,time,json,os
from sdf import *
from mathutils import Matrix, Vector
A=dict(kind='real',out='real.png',size=640,spp=64,yaw=0,draw=0,el=14,q=1.0,wind=0,cx=0.0,cz=0.0,sc=1.46,ht=-4.0,gz=0.0)
for a in sys.argv[1:]:
    k,v=a.split('='); A[k]=type(A[k])(v) if not isinstance(A[k],bool) else v=='1'
toon=A['kind']=='toon'; D=A['draw']; rs=np.random.default_rng(3); Qk=A['q']
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module='cycles'); S=bpy.context.scene; COL=S.collection
hexc=lambda h:np.array([(int(h[i:i+2],16)/255)**2.2 for i in (1,3,5)])
mixc=lambda a,b,t:a+(b-a)*np.asarray(t)[...,None]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# ---------------------------------------------------------------- materials
def mat(name,build):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); o=nt.nodes.new('ShaderNodeOutputMaterial'); N=lambda t,**k:(lambda n:([setattr(n,a,b) for a,b in k.items()],n)[1])(nt.nodes.new(t)); L=nt.links.new; build(N,L,o); return m
def surf(name,col,ro=0.6,kind=None,sc=60,bump=0.3,sheen=0,metal=0,coat=0,var=0.25,attr=None,sss=0):
    def b(N,L,o):
        p=N('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value=ro; p.inputs['Metallic'].default_value=metal; p.inputs['Sheen Weight'].default_value=sheen; p.inputs['Sheen Roughness'].default_value=.4; p.inputs['Coat Weight'].default_value=coat; p.inputs['Coat Roughness'].default_value=.06; L(p.outputs[0],o.inputs['Surface'])
        if sss: p.inputs['Subsurface Weight'].default_value=sss; p.inputs['Subsurface Scale'].default_value=.02
        tc=N('ShaderNodeTexCoord'); n1=N('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=9; n1.inputs['Detail'].default_value=8; L(tc.outputs['Object'],n1.inputs['Vector'])
        if attr: ca=N('ShaderNodeAttribute',attribute_name='col'); base=ca.outputs['Color']
        else: r=N('ShaderNodeRGB'); r.outputs[0].default_value=(*col,1); base=r.outputs[0]
        geo=N('ShaderNodeNewGeometry'); rp=N('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position=.44; rp.color_ramp.elements[1].position=.58; rp.color_ramp.elements[0].color=(.35,.35,.35,1); rp.color_ramp.elements[1].color=(1.55,1.55,1.5,1) if kind in('leather','wood','metal') else (1.12,1.12,1.12,1); L(geo.outputs['Pointiness'],rp.inputs[0])
        m1=N('ShaderNodeMix',data_type='RGBA',blend_type='MULTIPLY'); m1.inputs[0].default_value=.85; L(base,m1.inputs[6]); L(rp.outputs[0],m1.inputs[7]); vr=N('ShaderNodeMapRange'); vr.inputs[1].default_value=.3; vr.inputs[2].default_value=.7; vr.inputs[3].default_value=1-var; vr.inputs[4].default_value=1+var; L(n1.outputs[0],vr.inputs[0]); m2=N('ShaderNodeVectorMath',operation='SCALE'); L(m1.outputs[2],m2.inputs[0]); L(vr.outputs[0],m2.inputs[3]); L(m2.outputs[0],p.inputs['Base Color'])
        bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.004; L(bp.outputs[0],p.inputs['Normal'])
        if kind=='cloth':
            w=[]
            for ax in('X','Z'): q=N('ShaderNodeTexWave',bands_direction=ax); q.inputs['Scale'].default_value=sc; q.inputs['Distortion'].default_value=1.2; q.inputs['Detail Scale'].default_value=2; L(tc.outputs['Object'],q.inputs['Vector']); w.append(q)
            ad=N('ShaderNodeMath',operation='MULTIPLY'); L(w[0].outputs[1],ad.inputs[0]); L(w[1].outputs[1],ad.inputs[1]); L(ad.outputs[0],bp.inputs['Height'])
        elif kind=='leather':
            v=N('ShaderNodeTexVoronoi',feature='DISTANCE_TO_EDGE'); v.inputs['Scale'].default_value=sc; L(tc.outputs['Object'],v.inputs['Vector']); r2=N('ShaderNodeValToRGB'); r2.color_ramp.elements[1].position=.15; L(v.outputs[0],r2.inputs[0]); L(r2.outputs[0],bp.inputs['Height'])
        elif kind=='wood':
            mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(9,9,.6); L(tc.outputs['Object'],mp.inputs[0]); n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=9; n.inputs['Detail'].default_value=9; L(mp.outputs[0],n.inputs['Vector']); L(n.outputs[0],bp.inputs['Height'])
        else: n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=sc; L(tc.outputs['Object'],n.inputs['Vector']); L(n.outputs[0],bp.inputs['Height'])
    return mat(name,b)
def hairmat():
    def b(N,L,o):
        h=N('ShaderNodeBsdfHairPrincipled'); 
        h.model='CHIANG'; h.parametrization='COLOR'; at=N('ShaderNodeAttribute',attribute_name='col'); hi=N('ShaderNodeHairInfo'); rp=N('ShaderNodeMapRange'); rp.inputs[3].default_value=.62 if not toon else .78; rp.inputs[4].default_value=1.12; L(hi.outputs['Intercept'],rp.inputs[0]); vm=N('ShaderNodeVectorMath',operation='SCALE'); L(at.outputs['Color'],vm.inputs[0]); L(rp.outputs[0],vm.inputs[3]); L(vm.outputs[0],h.inputs['Color']); h.inputs['Roughness'].default_value=.38 if not toon else .5; h.inputs['Radial Roughness'].default_value=.55; h.inputs['Coat'].default_value=.0; h.inputs['Random Roughness'].default_value=.3
        L(h.outputs[0],o.inputs['Surface'])
    return mat('hair',b)
P=dict(fur=hexc('#cf5420') if not toon else hexc('#f0602a'),furD=hexc('#85300f') if not toon else hexc('#c23c14'),furL=hexc('#e2803a') if not toon else hexc('#fb8440'),white=hexc('#f3e9dc') if not toon else hexc('#fff3e2'),black=hexc('#1a1214') if not toon else hexc('#3a1d28'),green=hexc('#2f5a3a') if not toon else hexc('#2c8f55'),hood=hexc('#24463a') if not toon else hexc('#1d6f5c'))
M=dict(skin=surf('skin',(0,0,0),.8,attr=1,bump=0),tunic=surf('tunic',P['green'],.9,'cloth',150 if not toon else 95,.55 if not toon else .35,sheen=.35,attr=1),hood=surf('hood',P['hood'],.95,'cloth',120 if not toon else 80,.7 if not toon else .4,sheen=.4),leather=surf('leather',hexc('#7a4526') if not toon else hexc('#a05a2c'),.5,'leather',150,.35),dark=surf('dark',hexc('#4a2a1c'),.55,'leather',150,.35),gold=surf('gold',hexc('#d9a23a'),.28,'metal',40,.15,metal=1,var=.12),steel=surf('steel',hexc('#c8d0da'),.25,'metal',30,.1,metal=1,var=.1),wood=surf('wood',hexc('#7a4022') if not toon else hexc('#96512a'),.45,'wood',20,.5,coat=.15),string=surf('string',hexc('#e8dcc0'),.8),nose=surf('nose',hexc('#120d10'),.28,None,260,.25,coat=.35,var=.1),red=surf('red',hexc('#b3262a') if not toon else hexc('#e03a3a'),.8,sheen=.3),hair=hairmat())
def obj(name,v,t,m,cols=None,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata([],[],[]); me.vertices.add(len(v)); me.vertices.foreach_set('co',np.asarray(v,'f').ravel()); me.loops.add(len(t)*3); me.loops.foreach_set('vertex_index',np.asarray(t,'i').ravel()); me.polygons.add(len(t)); me.polygons.foreach_set('loop_start',np.arange(0,len(t)*3,3,'i')); me.update(); me.validate()
    if smooth: me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool))
    if cols is not None: a=me.color_attributes.new('col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.hstack([cols,np.ones((len(cols),1))]).astype('f').ravel())
    me.materials.append(m); o=bpy.data.objects.new(name,me); COL.objects.link(o); return o
def part(name,f,lo,hi,res,m,col=None): v,t=mesh(f,lo,hi,res/Qk); return obj(name,v,t,m,None if col is None else col(v)),v,t
# ---------------------------------------------------------------- skeleton. aim = +X, camera = -Y, up = Z
hs=1.0 if not toon else 1.36; Hc=V(.03,-.03,.86) if not toon else V(.02,-.05,.80); hy=46 if not toon else 38; ht=A['ht']
HR=rot('z',hy)@rot('x',ht) # columns: local right x, local back y, local up z. forward = -y
def loc(p): return (p-Hc)@HR/hs  # to head space: x right, y back, z up
def wor(q): return Hc+(np.asarray(q,float)*hs)@HR.T
shF,shB=V(.105,-.015,.635),V(-.10,.0,.64)
if toon: shF,shB=V(.085,-.02,.55),V(-.085,-.01,.555)
bz=.65 if not toon else .55; bh=V(.43,-.07,bz); sh_=V(.30,-.10,bz-.01)*(1-D)+V(.05 if not toon else .10,-.17 if not toon else -.24,bz+.035 if not toon else bz+.0)*D
elF=V(.27,-.03,bz-.055); elB=V(.08,-.16,bz-.15)*(1-D)+V(-.23,-.10,bz+.035)*D
hip=.42 if not toon else .34
legs=[dict(p=[V(.05,-.02,hip),V(.115,-.075,hip*.58),V(.105,-.03,hip*.24),V(.115,-.045,.035)],t=V(.20,-.12,.028)),dict(p=[V(-.055,.01,hip),V(-.075,-.055,hip*.57),V(-.115,.02,hip*.24),V(-.105,.0,.035)],t=V(-.055,-.105,.028))]
tail=spline([(-.05,.08,hip-.02),(-.19,.15,hip-.12),(-.36,.15,hip-.04),(-.44+A['wind']*.02,.12,hip+.17),(-.37+A['wind']*.045,.08,hip+.36),(-.29+A['wind']*.06,.05,hip+.43)],30); tr=np.interp(np.linspace(0,1,31),[0,.2,.55,.8,1],[.026,.062,.100,.082,.010])*(1.22 if toon else 1.08)
# ---------------------------------------------------------------- head
er=.0300 if not toon else .051; ex,ey,ez=(.071,-.121,.034) if not toon else (.072,-.103,.026); sn=1.0 if not toon else .62
def mouth(q): f=-q[...,1]; f0=.10+(.055 if not toon else .02)*sn; return np.abs(q[...,2]-(-.088+(.030 if not toon else .052)*ss(f0+(.05 if not toon else .07),f0-.01,f)-.004*ss(.10+.12*sn,.10+.2*sn,f))),f0-f
def fHead(p):
    q=loc(p); a=q.copy(); a[...,0]=np.abs(a[...,0]); d=ell(q,(0,.0,.01),(.150,.160,.132) if not toon else (.168,.150,.142))
    d=smin(d,ell(a,(.095,-.03,-.055),(.078,.095,.07) if not toon else (.1,.1,.085)),.05); d=smin(d,cap(q,(0,-.10,-.028),(0,-.10-.215*sn,-.058),.078 if not toon else .074,.033 if not toon else .036),.05); d=smin(d,cap(q,(0,-.08,-.085),(0,-.08-.185*sn,-.093),.05,.02),.03)
    if not toon: d=smin(d,cap(a,(.03,-.10,.058),(.085,-.07,.062),.028,.026),.035)
    d=smin(d,cap(p,Hc+V(-.0,.03,-.06),(V(0,.0,.60) if not toon else V(0,0,.55)),.085,.09),.06); d=smax(d,-ell(a,(ex,ey-.006,ez),(er*(1.12 if not toon else 1.05),)*3),.012 if not toon else .008)
    m,_=mouth(q); return smax(d,-np.maximum(np.maximum(m-.0028,-d-.009),_),.004)
def hcol(p):
    q=loc(p); x=np.abs(q[...,0]); f=-q[...,1]; u=q[...,2]; n=noise(p,16,2)*.012+noise(p,45,4)*.006; c=mixc(P['fur'],P['furL'],np.clip(.35*ss(.02,.12,u)+.2*noise(p,9,1),0,1)); c=mixc(c,P['furD'],.45*ss(.05,.0,np.abs(x-.0))*ss(-.02,.10,u)*(0 if toon else 1))
    lim=-.030+.030*ss(.05,.13,x)+.022*ss(.16,.30,f)*(1 if not toon else .5)-.05*ss(.035,.0,x)*ss(.10,.2,f)*0; w=ss(lim+.012,lim-.012,u+n)*ss(-.09,-.045,f+n*2); br=ss(.030,.012,x+n*.5)*ss(.06,.1,f)*ss(-.055,-.04,u); w=w*(1-br*.95); c=mixc(c,P['white'],w)
    b=np.zeros_like(u)
    if not toon: L=cap(np.stack([x,q[...,1],u],-1),(ex-.012,ey-.012,ez-.012),(.030,-.225,-.022),.004,.002); b=np.maximum(b,.8*ss(.016,.0,L+n*.4)*ss(.25,.15,f))
    e=np.sqrt((x-ex)**2+(q[...,1]-ey)**2+(u-ez)**2)/er; b=np.maximum(b,ss(1.30 if not toon else 1.17,1.10 if not toon else 1.09,e)); ml,m0=mouth(q); b=np.maximum(b,ss(.0075,.003,ml)*(m0<.004)*.9); return mixc(c,P['black'],b)
def hlen(p):
    q=loc(p); x=np.abs(q[...,0]); f=-q[...,1]; u=q[...,2]; l=.022+.085*ss(.05,.13,x)*ss(.07,-.04,f)*ss(.05,-.05,u)+.022*ss(.0,-.12,f); l=l+.05*ss(-.08,-.15,u)*ss(.10,-.02,f); l=l*(1-.72*ss(.09,.2,f)); e=np.sqrt((x-ex)**2+(q[...,1]-ey)**2+(u-ez)**2)/er; l=l*(.18+.82*ss(1.15,2.3,e)); l=l*(1-.6*ss(.30,.36,f)); l=l*(.8 if not toon else .85)*hs; return np.maximum(np.where(f>(.10+.205*sn),l*.5,l),.0050*hs)
def hcomb(p,n):
    q=loc(p); d=np.stack([np.sign(q[...,0])*(.25+.75*ss(.02,.12,np.abs(q[...,0]))),np.full(q.shape[:-1],1.0),-.25-.95*ss(.05,-.06,q[...,2])],-1); return d@HR.T
# ---------------------------------------------------------------- fur
HA=[]
def fur(v,t,n,lenf,colf,comb,lift=.45,rad=.0009,clump=.55,ng=None,mask=None,seg=6,grav=.12,wob=.12):
    n=int(n*Qk); a,b,c=v[t[:,0]],v[t[:,1]],v[t[:,2]]; cr=np.cross(b-a,c-a); ar=np.linalg.norm(cr,axis=1); i=rs.choice(len(t),n,p=ar/ar.sum()); u=rs.random((n,2)); f=u.sum(1)>1; u[f]=1-u[f]; p=a[i]+(b[i]-a[i])*u[:,:1]+(c[i]-a[i])*u[:,1:]; N=cr[i]/np.maximum(ar[i][:,None],1e-12)
    if mask is not None: k=mask(p,N); p,N=p[k],N[k]; n=len(p)
    from scipy.spatial import cKDTree
    L=lenf(p)*rs.uniform(.65,1.12,n); d=comb(p,N); d=d-N*(d*N).sum(-1,keepdims=True); d/=np.maximum(np.linalg.norm(d,axis=1,keepdims=True),1e-6); d=d*np.cos(lift)+N*np.sin(lift)+rs.normal(size=(n,3))*wob+noise(p,14,8)[:,None]*N*.10; d/=np.linalg.norm(d,axis=1,keepdims=True)
    s=np.linspace(0,1,seg); k0=ss(.030,.008,L)[:,None]; R=p[:,None]-N[:,None]*.0008+(N*k0*L[:,None]*.42)[:,None]*s[None,:,None]+d[:,None]*(L[:,None,None]*s[None,:,None])-N[:,None]*(L[:,None,None]*.22*s[None,:,None]**2)+V(0,0,-1)*(L[:,None,None]*grav*s[None,:,None]**2)
    ng=ng or max(200,n//22); g=rs.choice(n,ng,replace=False); _,j=cKDTree(p[g]).query(p); T=R[g][j]; k=(s**1.6*clump)[None,:,None]*rs.uniform(.5,1.1,(n,1,1)); R=R*(1-k)+T*k
    C=colf(p)*rs.uniform(.78,1.18,(n,1)); HA.append((R,C,np.full(n,rad)*rs.uniform(.75,1.2,n)))
def flush():
    for seg in {r.shape[1] for r,_,_ in HA}:
        X=[h for h in HA if h[0].shape[1]==seg]; R=np.concatenate([h[0] for h in X]); C=np.concatenate([h[1] for h in X]); W=np.concatenate([h[2] for h in X]); n=len(R); c=bpy.data.hair_curves.new('fur'); c.add_curves([seg]*n); c.points.foreach_set('position',R.astype('f').ravel()); a=c.attributes.new('radius','FLOAT','POINT'); a.data.foreach_set('value',(W[:,None]*np.linspace(1,.18,seg)[None]).astype('f').ravel()); a=c.attributes.new('col','FLOAT_COLOR','CURVE'); a.data.foreach_set('color',np.hstack([np.clip(C,0,1),np.ones((n,1))]).astype('f').ravel()); c.materials.append(M['hair']); o=bpy.data.objects.new('fur',c); COL.objects.link(o); print('strands',n)
t0=time.time()
r=.36*hs; _,hv,htg=part('head',fHead,Hc-V(r,r,.30),Hc+V(r,r,.22*hs),.006,M['skin'],lambda v:hcol(v)*.55)
noseP=wor((0,-.10-.215*sn-.030,-.046)); 
def fNose(p):
    q=loc(p)-V(0,-.10-.215*sn-.026,-.045); a=q.copy(); a[...,0]=np.abs(a[...,0]); k=1 if not toon else 1.15; d=ell(q,(0,0,0),(.027*k,.020*k,.020*k)); d=smin(d,ell(q,(0,.004,-.012),(.012,.014,.016)),.012); return smax(d,-cap(a,(.012*k,-.022,-.003),(.022*k,-.008,-.006),.0045,.006),.005)
part('nose',fNose,noseP-.07,noseP+.07,.0028,M['nose'])
def mhead(p,N):
    q=loc(p); x=np.abs(q[...,0]); e=np.sqrt((x-ex)**2+(q[...,1]-ey)**2+(q[...,2]-ez)**2)/er; return (e>1.10)&(p[:,2]>(.62 if not toon else .52))&(fNose(p)>.001)
fur(hv,htg,150000,hlen,hcol,hcomb,lift=.44,rad=.00085 if not toon else .0008,mask=mhead,clump=.6,ng=5200)
# eyes: a ball whose colours are painted by the angle to the front
def eyemat(side):
    def b(N,L,o):
        p=N('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value=.12; p.inputs['Coat Weight'].default_value=1; p.inputs['Coat Roughness'].default_value=.0; p.inputs['Coat IOR'].default_value=1.5; at=N('ShaderNodeAttribute',attribute_name='col'); L(at.outputs['Color'],p.inputs['Base Color']); em=.12 if not toon else .10; L(at.outputs['Color'],p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value=em; L(p.outputs[0],o.inputs['Surface'])
    return mat('eye',b)
EM=eyemat(0)
for s in(-1,1):
    c=wor((s*ex,ey,ez)); fw=HR@V(s*(.34 if not toon else .20)+(.12),-1,(.04 if not toon else .02)+A['gz']); fw/=np.linalg.norm(fw); u_=V(0,0,1)-fw*fw[2]; u_/=np.linalg.norm(u_); r_=np.cross(fw,u_); n=220; th=np.linspace(0,np.pi,n); ph=np.linspace(0,2*np.pi,n+1)[:-1]; TT,PP=np.meshgrid(th,ph,indexing='ij'); rr=er*hs*(1+.05*np.exp(-(TT/.45)**2)); X=c+fw*(np.cos(TT)*rr)[...,None]+r_*(np.sin(TT)*np.cos(PP)*rr)[...,None]+u_*(np.sin(TT)*np.sin(PP)*rr)[...,None]
    a=TT; gx=a*np.cos(PP); gz=a*np.sin(PP); iris=.98 if not toon else 1.0; pup=np.sqrt((gx/(.20 if not toon else .43))**2+(gz/(.42 if not toon else .50))**2); fib=.5+.5*np.sin(PP*46+np.sin(PP*13)*2); c1=hexc('#7a3c08') if not toon else hexc('#1f7a3a'); c2=hexc('#e8a020') if not toon else hexc('#7fe03a'); cc=mixc(c2,c1,np.clip(ss(.35,1,a/iris)*.8+.35*fib*ss(.3,.8,a/iris)+(.25*ss(-.4,.6,gz) if toon else 0),0,1)); cc=mixc(cc,hexc('#1c0d06'),ss(.86,1.0,a/iris)); cc=mixc(cc,hexc('#050305'),ss(1.08,.92,pup)); wh=hexc('#e9ded2') if toon else hexc('#3a2418'); cc=mixc(cc,wh,ss(iris,iris+.05,a))
    I=np.arange(n*n).reshape(n,n); q=np.stack([I[:-1],I[1:],np.roll(I,-1,1)[1:],np.roll(I,-1,1)[:-1]],-1).reshape(-1,4); T=np.vstack([q[:,[0,1,2]],q[:,[0,2,3]]]); obj('eye',X.reshape(-1,3),T,EM,cc.reshape(-1,3))
    # lids
    up=.50 if not toon else .11; lo_=.66 if not toon else .90; sl=.40 if not toon else .08
    def lid(p,c=c,fw=fw,u_=u_,r_=r_,s=s):
        q=p-c; x=q@(HR@V(s,0,0)); z=q@u_; R=er*hs; top=(1-up)*R+x*sl-.32*x*x/R; bot=-lo_*R+x*sl*.5+.35*x*x/R; sh=np.abs(np.linalg.norm(q,axis=-1)-R*(1.10 if not toon else 1.06))-(.0036 if not toon else .0050)*hs; return smax(smax(sh,np.minimum(top-z,z-bot),.003),-(q@fw)-R*.12,.004)
    lc=P['black']*1.2 if not toon else P['fur']*.72; _,lvv,ltt=part('lid',lid,c-er*hs*1.3,c+er*hs*1.3,.0020,surf('lidm',lc,.45,None,200,.2))
    if toon: fur(lvv,ltt,5200,lambda p:np.full(len(p),.010),lambda p:np.tile(P['fur'],(len(p),1)),lambda p,N,fw=fw,s=s:np.tile(HR@V(s*.6,.5,.6),(len(p),1)),lift=.3,rad=.0007,clump=.2,mask=lambda p,N,c=c,u_=u_:((np.linalg.norm(p-c,axis=1)>er*hs*1.11)&((p-c)@u_>-er*hs*.2)))
# ears: cupped leaves with dark backs and long pale hair inside
for s in(-1,1):
    n,mn=60,41; uu=np.linspace(0,1,n); vv=np.linspace(-1,1,mn); U_,V_=np.meshgrid(uu,vv,indexing='ij'); Lh=.225 if not toon else .215; w=(.078 if not toon else .092)*np.clip((1-U_**1.7),0,1)**.8*(1+.25*np.sin(U_*2.6)); base=V(s*.098,.012,.095); dirv=V(s*.26,.05,1); dirv/=np.linalg.norm(dirv); f_=V(s*.42,-1,.12); f_-=dirv*(f_@dirv); f_/=np.linalg.norm(f_); sd=np.cross(dirv,f_); X=base+dirv*(U_*Lh)[...,None]+sd*(V_*w)[...,None]-f_*(.050*(1-V_**2)*(1-U_**2)*1.1-.01)[...,None]; Wd=wor(X)
    I=np.arange(n*mn).reshape(n,mn); q=np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,4); T=np.vstack([q[:,[0,1,2]],q[:,[0,2,3]]]); vf=Wd.reshape(-1,3); fwd=(HR@f_); nr=np.cross(vf[T[0,1]]-vf[T[0,0]],vf[T[0,2]]-vf[T[0,0]]); T=T if nr@fwd>0 else T[:,::-1]; inner=hexc('#c99a84') if not toon else hexc('#f0b090'); obj('earI',vf,T,surf('earin',inner,.7,sss=.3)); obj('earB',vf-fwd*.006*hs,T[:,::-1],M['skin'],np.tile(P['black']*.6,(len(vf),1)))
    hgt=lambda p:((loc(p)-base)@dirv)/Lh; bcol=lambda p:mixc(P['fur'],P['black'],ss(.42,.62,hgt(p)+noise(p,20,5)*.08) if toon else ss(.12,.35,hgt(p)+noise(p,20,5)*.08)); fur(vf-fwd*.006*hs,T[:,::-1],15000,lambda p:np.full(len(p),.017*hs),bcol,lambda p,N:np.tile(HR@dirv,(len(p),1)),lift=.3,clump=.4)
    fur(vf,T,7000,lambda p:.085*hs*(1.05-hgt(p)*.75)*(.4+.6*rs.random(len(p))),lambda p:mixc(np.tile(P['white'],(len(p),1)),P['furL'],.04+.22*np.clip(hgt(p),0,1)),lambda p,N:np.tile(HR@(dirv*.9-sd*s*.7),(len(p),1)),lift=.5,clump=.75,rad=.0009,mask=lambda p,N:(hgt(p)<.8)); 
    edge=np.vstack([Wd[:,0],Wd[::-1,-1]]); m=len(edge); k=rs.random(9000)*(m-1); i=k.astype(int); p=edge[i]+(edge[np.minimum(i+1,m-1)]-edge[i])*(k-i)[:,None]; h_=hgt(p); dn=(p-wor(base+dirv*Lh*.4)); dn/=np.linalg.norm(dn,axis=1,keepdims=True); dn=dn*.4+HR@dirv*.8+rs.normal(size=dn.shape)*.12; l=.017*hs*rs.uniform(.5,1.1,len(p)); R=p[:,None]+dn[:,None]*(l[:,None,None]*np.linspace(0,1,6)[None,:,None]); HA.append((R,bcol(p)*rs.uniform(.8,1.2,(len(p),1)),np.full(len(p),.0008)))
# whiskers
for s in(-1,1):
    for i in range(9):
        a=wor((s*.030,-.10-.15*sn-(i%3)*.018,-.062-(i//3)*.009)); d=HR@V(s*1,-.25+.18*(i%3),.18-.16*(i//3)); l=(.13+.05*rs.random())*hs*(1 if not toon else .7); q=np.linspace(0,1,6)[:,None]; HA.append(((a+d*l*q+V(0,0,-1)*l*.25*q**2)[None],hexc('#f5efe6')[None] if i%2 else hexc('#2a2020')[None],np.array([.0011])))
# ---------------------------------------------------------------- tail, legs, paws
def fTail(p): return chain(p,tail,tr*.62,.02)
_,tv,tt=part('tail',fTail,tail.min(0)-.12,tail.max(0)+.12,.008,M['skin'],lambda v:mixc(np.tile(P['fur']*.8,(len(v),1)),P['white']*.8,ss(.68,.74,np.linalg.norm(v[:,None]-tail[None],axis=-1).argmin(1)/30)))
def tpar(p): d=np.linalg.norm(p[:,None]-tail[None],axis=-1); return d.argmin(1)/30
def tcol(p): u=tpar(p)+noise(p,15,3)*.05; c=mixc(np.tile(P['fur'],(len(p),1)),P['furD'],np.clip(.30*ss(.0,.15,noise(p,7,6))+.55*ss(.60,.70,u),0,1)*(1 if not toon else .5)); c=mixc(c,P['furL'],.35*ss(.1,.6,noise(p,8,9))); return mixc(c,P['white'],ss(.70,.76,u))
def tcomb(p,N): i=np.clip((tpar(p)*30).astype(int),0,29); return tail[i+1]-tail[i]
fur(tv,tt,70000,lambda p:(.045+.03*np.sin(tpar(p)*3.0)),tcol,tcomb,lift=.55,rad=.0012,clump=.35,grav=.05); fur(tv,tt,95000,lambda p:(.088+.050*np.sin(tpar(p)*3.0))*(1.0 if not toon else 1.05),tcol,tcomb,lift=.80,rad=.0012,clump=.72,grav=.10,ng=2600,wob=.10)
LV=[]
def fLeg(p):
    d=None
    for g in legs:
        a=chain(p,g['p'],[.075,.055,.032,.034] if not toon else [.075,.06,.045,.045],.03); f=smin(cap(p,g['p'][3],g['t'],.036,.034),ell(p,g['t'],(.042,.045,.03)),.02); a=smin(a,smax(f,-(p[...,2]-.004),.006),.02); d=a if d is None else np.minimum(d,a)
    return smax(d,p[...,2]-(bl_-(.12 if not toon else .095)),.004)
bl_=.44 if not toon else .375
_,lv,lt=part('legs',fLeg,(-.2,-.2,0),(.27,.12,hip+.09),.006,M['skin'],lambda v:mixc(np.tile(P['fur'],(len(v),1)),P['black'],ss(hip*.62,hip*.45,v[:,2]))*.6)
fur(lv,lt,42000,lambda p:.011+.020*ss(.05,.2,p[:,2]),lambda p:mixc(mixc(np.tile(P['fur'],(len(p),1)),P['furL'],np.clip(.4*noise(p,9,1),0,1)),P['black'],ss(hip*.62,hip*.42,p[:,2]+noise(p,20,2)*.025)),lambda p,N:np.tile(V(0,-.15,-1),(len(p),1)),lift=.28,rad=.0009,clump=.5,mask=lambda p,N:p[:,2]<bl_-(.128 if not toon else .10))
# ---------------------------------------------------------------- clothes
nk=V(0,.0,.70) if not toon else V(0,-.01,.585); ch=.565 if not toon else .47; bl=.44 if not toon else .375
def crease(p,k,fr,am,sd): q=np.abs(np.sin((p@k)*fr+noise(p,6,sd)*1.7+noise(p,14,sd+1)*.45)); return am*(1-q)**2.2*(.45+.55*ss(-.35,.5,noise(p,8,sd+2)))
def ang(p): return np.arctan2(p[...,0],-p[...,1])
def tcolr(p):
    th=ang(p); hem=bl-(.165 if not toon else .135)+.007*np.sin(th*9)+.010*np.sin(th*4); h=p[...,2]-hem; tr_=ss(.026,.023,h); c=mixc(np.tile(P['green'],(len(p),1)),hexc('#c9a24a'),tr_*(.55+.45*(np.sin(th*70)>-.2))); return mixc(c,P['green']*.45,ss(.004,.0,np.abs(h-.027)))
def fTunic(p):
    d=ell(p,(0,0,ch+.02),(.122,.100,.135)); d=smin(d,ell(p,(0,0,bl),(.108,.092,.09)),.05); z=np.clip((bl-p[...,2])/(.17 if not toon else .14),0,1.3); th=ang(p); fo=(.020-.034*(1-np.abs(np.sin(th*4+np.sin(th*3)*.7+.4)))**1.6)*z+np.sin(th*13+1)*.003*z; R=.103+.075*z**.8+fo; rr=np.sqrt(p[...,0]**2+(p[...,1]/.88)**2); hem=bl-(.165 if not toon else .135)+.007*np.sin(th*9)+.010*np.sin(th*4); sk=smax((rr-R)*.75,np.maximum(p[...,2]-bl-.005,hem-p[...,2]),.006); sk=smax(sk,-(rr-R+.024),.004); d=smin(d,sk,.012); up_=ss(bl-.02,bl+.03,p[...,2]); wr=(crease(p,V(.5,.2,1),42,.011,21)+crease(p,V(-.6,.1,1),36,.009,25))*up_+noise(p,5,29)*.003; return d+wr
part('tunic',fTunic,(-.23,-.21,bl-.21),(.23,.21,ch+.2),.0042,M['tunic'],tcolr)
def fSl(p):
    d=np.minimum(chain(p,[shF,elF,elF+(bh-elF)*.12],[.052,.046,.040],.03),chain(p,[shB,elB,elB+(sh_-elB)*.12],[.054,.048,.041],.03)); return d-.004+crease(p,V(.9,.5,.5),36 if not toon else 26,.013,31)+crease(p,V(.7,-.2,-1),27 if not toon else 18,.011,35)
part('sleeves',fSl,(-.32,-.27,min(bz-.25,.3)),(.40,.10,bz+.13),.0042,M['tunic'],lambda p:np.tile(P['green'],(len(p),1)))
def fCowl(p):
    q=p-nk; th=np.arctan2(q[...,0],-q[...,1]); k=1 if not toon else 1.08; q=q*V(1,1,1); zz=q[...,2]+.030*ss(.6,1,np.cos(th-.5)); r_=np.sqrt(q[...,0]**2+(q[...,1]/.95)**2); d=None
    for (R,z,w) in((.095,.020,.034),(.115,-.014,.038),(.100,-.045,.030)):
        e=np.sqrt((r_-R*k-.006*np.sin(th*3+z*90))**2+((zz-z-.010*np.sin(th*2+z*60)))**2)-w; d=e if d is None else smin(d,e,.012)
    return d-.003+crease(p,V(.35,.35,1),70,.013,41)+crease(p,V(-.5,.3,1),50,.010,45)
part('cowl',fCowl,nk-V(.2,.2,.14),nk+V(.2,.2,.10),.0045,M['hood'])
# cape: a sheet that hangs from the shoulders and opens a little in the wind
n,mn=90,70; U_,V_=np.meshgrid(np.linspace(0,1,n),np.linspace(-1,1,mn),indexing='ij'); a=V_*1.15; Rr=.115+.13*U_**1.2+.018*np.sin(V_*11+U_*1.5)*U_; X=np.stack([np.sin(a)*Rr-.05*U_-A['wind']*.05*U_**2,np.cos(a)*Rr*.95+.02,nk[2]-.02-U_*(.40 if not toon else .33)*(1-.12*np.abs(V_))+.012*np.sin(V_*17)*U_**6],-1); I=np.arange(n*mn).reshape(n,mn); q=np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,4); T=np.vstack([q[:,[0,1,2]],q[:,[0,2,3]]]); o=obj('cape',X.reshape(-1,3),T,M['hood']); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.006
# leather
def band(z,R,r,h): return lambda p:smax(np.abs(np.sqrt(p[...,0]**2+(p[...,1]/.88)**2)-R)-r,np.abs(p[...,2]-z-.12*p[...,0]*.3)-h,.004)
part('belt',band(bl+.005,.112,.0065,.017),(-.15,-.15,bl-.04),(.15,.15,bl+.05),.0032,M['leather'])
part('buckle',lambda p:smax(box(p,(.03,-.108,bl+.006),(.021,.012,.024),.006,rot('z',15)),-box(p,(.03,-.112,bl+.006),(.011,.03,.013),.003,rot('z',15)),.002),(-.02,-.15,bl-.04),(.08,-.07,bl+.05),.002,M['gold'])
part('pouch',lambda p:np.minimum(box(p,(-.085,-.090,bl-.042),(.036,.022,.036),.014,rot('z',-38)),box(p,(-.088,-.094,bl-.026),(.039,.024,.022),.012,rot('z',-38))),(-.16,-.16,bl-.1),(-.02,-.02,bl+.02),.003,M['leather']); part('pbtn',lambda p:ell(p,(-.106,-.113,bl-.040),(.007,)*3),(-.12,-.13,bl-.055),(-.09,-.095,bl-.025),.0015,M['gold'])
sA,sB=V(-.075,-.02,nk[2]-.03),V(.10,-.04,bl+.05)
def fStrap(p): n_=np.cross(sB-sA,V(0,-1,0)); n_/=np.linalg.norm(n_); e=ell(p,(0,0,ch+.02),(.122,.100,.135)); e=smin(e,ell(p,(0,0,bl),(.108,.092,.09)),.05); return smax(np.abs(e-.004)-.0055,np.abs((p-sA)@n_)-.015,.004)
part('strap',fStrap,(-.16,-.16,bl-.03),(.16,.16,nk[2]+.02),.0032,M['leather'])
for a,b,nm in((elF,bh,'F'),(elB,sh_,'B')):
    d_=(b-a); L_=np.linalg.norm(d_); d_/=L_; g=lambda p,a=a,d_=d_,L_=L_:smax(cap(p,a,a+d_*L_,.041,.029),np.abs(((p-a)@d_)-L_*.47)-L_*.30,.006); lo=np.minimum(a,b)-.07; hi=np.maximum(a,b)+.07; part('bracer'+nm,g,lo,hi,.0035,M['leather'])
    for k in(.26,.47,.68): part('lace',lambda p,k=k:smax(np.abs(cap(p,a,a+d_*L_,.0425,.0305))-.0035,np.abs(((p-a)@d_)-L_*k)-.0045,.002),lo,hi,.0028,M['dark'])
# paws that hold on: palm, three fingers and a thumb wrapped round
def fist(c,ax,out): # ax: along the thing held, out: from the thing towards the palm
    ax=ax/np.linalg.norm(ax); out=out-ax*(out@ax); out/=np.linalg.norm(out); sd=np.cross(ax,out); k=1 if not toon else 1.15
    def f(p):
        q=np.stack([(p-c)@sd,(p-c)@out,(p-c)@ax],-1)/k; d=ell(q,(0,.026,0),(.030,.022,.036))
        for i in range(4): z=-.027+i*.018; e=chain(q,[V(.024,.024,z),V(.030,.0,z),V(.016,-.020,z),V(-.010,-.018,z)],[.0105,.0105,.010,.009],.006); d=smin(d,e,.004)
        return np.minimum(d,chain(q,[V(-.022,.024,.012),V(-.026,.0,.020),V(-.010,-.014,.026)],[.011,.010,.009],.006))*k
    return f
bax=V(.02,0,1)
for c,ax,out in((bh,bax,elF-bh),(sh_,V(0,.12,1),elB-sh_)):
    f=fist(c,ax,out); _,pv,pt=part('paw',f,c-.085,c+.085,.0032,M['skin'],lambda v:np.tile(P['black'],(len(v),1))*.8); dd=(c-(elF if c is bh else elB)); fur(pv,pt,9000,lambda p:np.full(len(p),.007),lambda p:np.tile(P['black']*1.3,(len(p),1)),lambda p,N,dd=dd:np.tile(dd,(len(p),1)),lift=.25,rad=.0007,clump=.3)
# ---------------------------------------------------------------- bow, arrow, quiver
fl=.045*D; hb=.335; bp=spline([(bh[0]-.085-fl,bh[1],bz+hb-fl*.8),(bh[0]-.060-fl*.8,bh[1],bz+hb*.90-fl*.7),(bh[0]+.018-fl*.3,bh[1],bz+hb*.62),(bh[0]+.030,bh[1],bz+hb*.30),(bh[0]+.002,bh[1],bz+.05),(bh[0]+.002,bh[1],bz-.05),(bh[0]+.030,bh[1],bz-hb*.30),(bh[0]+.018-fl*.3,bh[1],bz-hb*.62),(bh[0]-.060-fl*.8,bh[1],bz-hb*.90+fl*.7),(bh[0]-.085-fl,bh[1],bz-hb+fl*.8)],44); bw=np.interp(np.linspace(0,1,45),[0,.1,.35,.5,.65,.9,1],[.0055,.009,.0145,.0155,.0145,.009,.0055]); part('bow',lambda p:chain(p,bp,bw,.006),bp.min(0)-.04,bp.max(0)+.04,.0034,M['wood'])
for z in(.075,.095,-.075,-.095,.2,-.2): i=np.abs(bp[:,2]-(bz+z)).argmin(); t_=bp[min(i+1,44)]-bp[i-1]; t_/=np.linalg.norm(t_); part('wrap',lambda p,i=i,t_=t_:smax(np.linalg.norm((p-bp[i])-((p-bp[i])@t_)[...,None]*t_,axis=-1)-bw[i]-.003,np.abs((p-bp[i])@t_)-.007,.002),bp[i]-.03,bp[i]+.03,.002,M['gold'] if abs(z)<.15 else M['dark'])
top,bot=bp[0],bp[-1]; 
for a in(top,bot): part('str',lambda p,a=a:cap(p,a,sh_,.0018),np.minimum(a,sh_)-.01,np.maximum(a,sh_)+.01,.0028,M['string']) if 0 else None
def rod(a,b,r,m,seg=10):
    a=np.asarray(a,float);b=np.asarray(b,float); d=b-a; d/=np.linalg.norm(d); x=np.cross(d,V(.3,.5,.8)); x/=np.linalg.norm(x); y=np.cross(d,x); t=np.linspace(0,2*np.pi,seg+1)[:-1]; c=np.cos(t)[:,None]*x+np.sin(t)[:,None]*y; v=np.vstack([a+c*r,b+c*r]); T=[]; 
    for i in range(seg): j=(i+1)%seg; T+=[(i,j,seg+j),(i,seg+j,seg+i)]
    return obj('rod',v,np.array(T),m)
rod(top,sh_,.0022,M['string']); rod(bot,sh_,.0022,M['string'])
def arrow(a,d,L,head=True,rl=0):
    d=d/np.linalg.norm(d); b=a+d*L; rod(a,b,.0042,M['wood']); x=np.cross(d,V(0,.2,1)); x/=np.linalg.norm(x); y=np.cross(d,x)
    if head: R=np.stack([x,y,d],1); part('tip',lambda p:(lambda q:smax(np.abs(q[...,1])*3.0+np.abs(q[...,0])*2.1+q[...,2]*.75-.030,-q[...,2]-.012,.002)*.45)((p-b)@R),b-.06,b+.06,.0022,M['steel'])
    for k in range(3):
        t=rl+k*2.094; e=np.cos(t)*x+np.sin(t)*y; s0=.012; pts=np.array([a+d*s0+e*.003,a+d*(s0-.008)+e*.020,a+d*(s0+.030)+e*.022,a+d*(s0+.062)+e*.003]); o=obj('fl',np.vstack([pts]),np.array([[0,1,2],[0,2,3]]),M['red'],smooth=False); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.0014
ad=bh+V(0,-.012,.022)-(sh_+V(0,-.012,.0)); arrow(sh_+V(0,-.012,.0)-ad/np.linalg.norm(ad)*.01,ad,.47 if D>.5 else .33)
qa,qb=V(.03,.150,bl-.0),V(-.135,.135,nk[2]+.02); qd=(qb-qa)/np.linalg.norm(qb-qa); ql=np.linalg.norm(qb-qa); part('quiver',lambda p:smax(smax(cap(p,qa,qb,.043,.052),((p-qb)@qd),.004),-smax(cap(p,qa,qb,.036,.045),-((p-qb)@qd+.06),.004),.003),np.minimum(qa,qb)-.07,np.maximum(qa,qb)+.07,.004,M['leather'])
for u,m_,w in((ql*.98,'gold',.010),(ql*.72,'dark',.008),(ql*.2,'dark',.012)): part('qr',lambda p,u=u,w=w:smax(np.abs(cap(p,qa,qb,.0445,.0535))-.003,np.abs((p-qa)@qd-u)-w,.002),np.minimum(qa,qb)-.07,np.maximum(qa,qb)+.07,.0036,M[m_])
for i in range(6):
    t=i*1.047; x=np.cross(qd,V(0,1,0)); x/=np.linalg.norm(x); y=np.cross(qd,x); o_=(np.cos(t)*x+np.sin(t)*y)*.024; e=qb+o_*1.5+qd*(.115+.018*(i%3)); arrow(e,(qb-qd*.1+o_*.6)-e,.2,False,i)
part('clasp',lambda p:ell(p,nk+V(.035,-.150 if not toon else -.165,-.052),(.018,.009,.022)),nk+V(-.0,-.19,-.09),nk+V(.075,-.12,-.02),.002,M['gold'])
flush(); print('built',round(time.time()-t0,1))
# ---------------------------------------------------------------- light, eye, picture. Turning the figure = turning light and eye the other way is wrong for the shadow side, so the figure itself turns
root=bpy.data.objects.new('root',None); COL.objects.link(root)
for o in list(COL.objects):
    if o is not root: o.parent=root
root.rotation_euler=(0,0,np.radians(A['yaw']))
def light(kind,loc_,e,size,col,tgt=(0,0,.55)):
    l=bpy.data.lights.new('l',kind); l.energy=e; l.color=col; o=bpy.data.objects.new('l',l); COL.objects.link(o); o.location=loc_; o.rotation_euler=(Vector(tgt)-Vector(loc_)).to_track_quat('-Z','Y').to_euler()
    if kind=='SUN': l.angle=size
    else: l.size=size
light('SUN',(-1.6,-2.2,3.0),3.6,.12,(1,.93,.82)); light('AREA',(2.4,1.8,2.0),70 if not toon else 90,1.4,(1,.86,.66)); light('AREA',(-2.4,1.6,1.4),36,1.6,(.65,.8,1)); light('AREA',(.6,-3,.6),14 if not toon else 26,2.5,(1,.96,.92))
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; bg=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value=(.62,.75,.9,1); bg.inputs[1].default_value=.55 if not toon else .7
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=A['sc']; co=bpy.data.objects.new('c',cam); COL.objects.link(co); el=np.radians(A['el']); tg=Vector((A['cx'],0,(.62 if not toon else .60)+A['cz'])); co.location=tg+Vector((0,-np.cos(el)*4,np.sin(el)*4)); co.rotation_euler=(tg-co.location).to_track_quat('-Z','Y').to_euler(); S.camera=co
S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=A['spp']; S.cycles.use_adaptive_sampling=True; S.cycles.adaptive_threshold=.03; S.cycles.use_denoising=True; S.cycles.max_bounces=8; S.cycles.transparent_max_bounces=8; S.render.film_transparent=True; S.render.resolution_x=S.render.resolution_y=A['size']; S.view_settings.view_transform=os.environ.get('VT','Khronos PBR Neutral')
S.view_settings.exposure=float(os.environ.get('EV','0')); S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
import os
for yw in ([A['yaw']] if 'yaws' not in os.environ else json.loads(os.environ['yaws'])):
    root.rotation_euler=(0,0,np.radians(yw)); S.render.filepath=os.path.abspath(A['out'].replace('%',str(int(yw)))); t1=time.time(); bpy.ops.render.render(write_still=True); print('render',yw,round(time.time()-t1,1))
