"""סרטון: שוק שנתפסת בלילה. כל שוט = פונקציה שמחזירה f(i) לפריים i."""
from sets import *
from leg import *
from organs import spline,tube
import json
FPS=24;NF=json.load(open('frames.json'))
def back(x,a=0,b=1,o=1.6): x=max(0,min(1,(x-a)/(b-a)))-1;return 1+(o+1)*x**3+o*x**2
def rmp(x,a,b): return max(0.,min(1.,(x-a)/(b-a)))
def hand(i,s=1.): return np.array([math.sin(i*.21)+.5*math.sin(i*.47+1),math.sin(i*.17+2)+.5*math.sin(i*.39),math.sin(i*.26+4)])*.0022*s
def dof(c,t,fs): c.data.dof.use_dof=True;c.data.dof.focus_distance=float(np.linalg.norm(np.asarray(t)-np.asarray(c.location)));c.data.dof.aperture_fstop=fs
def add(*ds):
    o={}
    for d in ds:
        for k,v in d.items():o[k]=o[k]@v if k in o else v
    return o
def mixE(a,b,x): return {k:a.get(k,0)*(1-x)+b.get(k,0)*x for k in set(a)|set(b)}
def feet(a,side,toes=.45,spread=0):
    R={f'foot.{side}':rot((1,0,0),a)}
    for j,x in enumerate('12345'):R[f'toe{x}-1.{side}']=rot((1,0,0),a*toes)@rot((0,1,0),(j-2)*spread*(-1 if side=='L' else 1))
    return R
LEGIN={'upperleg01.L':rot((0,0,1),-7),'upperleg01.R':rot((0,0,1),7)}
def armside(h):
    """ידיים לצד הגוף (פתרון IK פעם אחת, נשמר בקובץ)"""
    f='/tmp/claude-0/s/556634776287/scratchpad/work/arms.npz'
    if not os.path.exists(f):
        q={}
        for sd,s in(('L',1),('R',-1)): q[sd]=reach(h,sd,np.array([s*2.75,h.head[h.bi['upperleg01.L']][1]-.6,.25]),'palm',{},up=(0,-1,0),elbow=np.array([s*2.6,h.head[h.bi['spine03']][1]-.4,-.3]),seed=(0,0,-s*.7,10,0,0,0))[0]
        np.savez(f,**q)
    return armq(h,np.load(f))
def armq(h,q):
    o={}
    for sd in 'LR':
        if sd not in q:continue
        S=lambda b:b+'.'+sd;a=h.tail[h.bi[S('lowerarm02')]]-h.head[h.bi[S('lowerarm01')]];fx=np.cross(a,[0,0,1.]);v=q[sd];o[S('upperarm01')]=rv(v[:3]);o[S('lowerarm01')]=rot(fx,v[3]);o[S('lowerarm02')]=rot(a,v[4]);o[S('wrist')]=rot(fx,v[5])@rot(np.cross(a,fx),v[6])
    return o
def relax(h,a=22): return {**curl(h,'L',{k:(a,a,a*.6) for k in(2,3,4,5)}),**curl(h,'R',{k:(a,a,a*.6) for k in(2,3,4,5)})}
def eyept(h): R,p=h.G[h.bi['head']];return W(h,R@((h.ec[0]+h.ec[1])/2)+p)
def headpt(h,q): R,p=h.G[h.bi['head']];return W(h,R@np.asarray(q,float)+p)
def ground(h,z,y_head=None,y=None):
    P=B(h.v);dz=z-np.percentile(P[:,2],.5) if z is not None else 0;dy=(y_head-P[:,1].max()) if y_head is not None else (y or 0);place(h,z=dz,y=dy)
def crumple(Rm,x0=-.78,x1=.05,y0=-.93,y1=-.05):
    """שמיכה זרוקה בצד"""
    Rm.B.o.hide_render=True;fold=Grid('fb',x0,x1,y0,y1,90,90,Rm.bl,.03);z=fbm((90,90),6,5)*.018+fbm((90,90),2.6,6)*.009+.055;XX,YY=np.meshgrid(np.linspace(-1,1,90),np.linspace(-1,1,90));fold.set(BED+z*np.clip((1-np.abs(XX)**6)*(1-np.abs(YY)**6),0,1)**.5+.004)
# ------------------------------------------------ 1: נמתח במיטה
def s1(D):
    Rm=Room();h=Hero(nh=22000);A=armside(h);c=cam(25);h.pose()
    def f(i):
        t=i/FPS;x=back(t,.25,1.05,1.2);tr=math.sin(i*2.1)*.6*rmp(t,.8,1.2)
        kn=lerp(20,0,x);R={**LEGIN,'root':LIE,'head':rot((1,0,0),14)@rot((0,1,0),lerp(12,-6,ease(t,.2,1.4)))@rot((0,0,1),-5*x),'neck01':rot((1,0,0),8)};R=add(R,A,{'upperleg01.L':rot((1,0,0),-kn),'upperleg01.R':rot((1,0,0),-kn*.7),'lowerleg01.L':rot((1,0,0),kn*1.9),'lowerleg01.R':rot((1,0,0),kn*1.35)},feet(lerp(-8,46,x)+tr,'L',.35,3*x),feet(lerp(-5,40,x)-tr,'R',.35,3*x))
        h.pose(mixE(EX(shut=1,open=.05),EX(shut=1,squint=.5,smile=.9,open=.12,browup=.5,nose=.3),x),R);ground(h,BED-.035,.97);P=B(h.v)+h.off;fy=min(P[:,1].min()+.46,-.52);Rm.cover(P[P[:,1]<.45],fy,.10+.01*math.sin(t*2),folds=1.3,lift=.016,soft=2.6)
        k=ease(t,0,D/FPS);look(c,lerp((.34,-1.66,1.36),(.15,-1.46,1.24),k)+hand(i),lerp((.02,-.30,.62),(.0,-.12,.67),k));dof(c,(0,-.75,.65),5.6)
    return f
# ------------------------------------------------ 2: השוק הופכת לסלע
def s2(D):
    Rm=Room();h=Hero(nh=16000);A=armside(h);L=Leg(h);L.rock();c=cam(48);crumple(Rm,-.80,-.30,-.95,-.30);rng=np.random.default_rng(2);m=mat('chip',(.30,.28,.26),.9);ch=[]
    for k in range(26):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=rng.uniform(.003,.009));o=bpy.context.object;o.scale=rng.uniform(.6,1.3,3);o.data.materials.append(m);ch.append((o,rng.normal(size=3)*[.55,.45,.35]+[.25,-.35,.45],rng.uniform(0,.14),rng.uniform(.06,.55)))
    def f(i):
        t=i/FPS;up=back(t,.0,.42,1.3);rk=ease(t,.62,1.35);lk=back(t,.62,.80,3) if t>.62 else 0;sh=math.sin(i*2.6)*1.3*rmp(t,.62,.75)
        R=add({**LEGIN,'root':LIE,'head':rot((1,0,0),14),'neck01':rot((1,0,0),8)},A,{'upperleg01.L':rot((1,0,0),lerp(-22,-52,up)+sh*.3),'lowerleg01.L':rot((1,0,0),lerp(38,14,up)-4*lk)},feet(lerp(10,38,up)+8*lk+sh,'L',.5,2+2*lk))
        h.pose(EX(shut=1,open=.1),R);P=B(h.v);place(h,z=BED-.035-np.percentile(P[np.setdiff1d(np.arange(len(P)),L.uq),2],.5),y=.97-P[:,1].max());P=B(h.v)+h.off;oth=np.setdiff1d(np.arange(len(P)),L.uq);Q=P[oth];thigh=(h.rest[oth,0]>.2)&(h.rest[oth,1]<h.head[h.bi['upperleg01.L']][1]+.1);L.update(con=.35+.75*lk,rock=rk)
        q=W(h,(lambda X:np.einsum('ij,jkl,l->k',L.weights(X[None]),np.array([g[0] for g in h.G]),X)+L.weights(X[None])[0]@np.array([g[1] for g in h.G]))(L.P(.30,.55,.1)))
        for o,v,dl,s0 in ch:
            tt=t-.78-dl;o.hide_render=bool(tt<0)
            if tt>=0:o.location=q+v*s0*.25+v*tt*.75+np.array([0,0,-2.6])*tt*tt;o.rotation_euler=v*tt*14
        k=ease(t,0,D/FPS);sk=.004*math.sin(i*2.9)*math.exp(-max(0,t-.62)*4)*(t>.62);look(c,q+lerp((.78,-1.02,-.02),(.60,-.62,.03),k)+hand(i)+np.array([sk,0,sk]),q+lerp((0,0,-.02),(0,.0,.02),k));dof(c,q,4)
    return f
# ------------------------------------------------ 3-4, 10a: רגל חתוכה
VW=(.62,.78)
def legset(wipe=False):
    zworld(cy=.56,rad=.62);h=Hero(hairs=False,cloth=False);h.pose();L=Leg(h);L.skin(win_side,VW,tag='a');L.build();h.off=np.zeros(3)
    for o in list(h.objs.values())+h.eye+list(h.objs2.values()):o.hide_render=True
    if wipe:
        L.rockwipe=None;f=CACHE%'rockL';d=np.load(f);X,F,U=d['X'],d['F'],d['U'];vd=nz(VW[0]*L.b+VW[1]*L.l);side=np.cross(L.ax,vd);pg=win_side(np.linspace(0,2*np.pi,400,endpoint=False))*[L.len,1];q=X-L.K;p=np.stack([q@L.ax,q@side],1);ds,_=cKDTree(pg).query(p);ins=np.zeros(len(p),bool)
        for u,w in zip(pg,np.roll(pg,-1,0)):c=((u[1]>p[:,1])!=(w[1]>p[:,1]));ins^=c&(p[:,0]<(w[0]-u[0])*(p[:,1]-u[1])/(w[1]-u[1]+1e-12)+u[0])
        g=np.where(ins,ds,-ds);g=np.minimum(g,q@vd-.10);m=h.skinm.copy();t=m.node_tree;n=t.nodes;b=n['Principled BSDF'];a=n.new('ShaderNodeAttribute');a.attribute_name='win';lt=n.new('ShaderNodeMath');lt.operation='GREATER_THAN';lt.inputs[1].default_value=0;t.links.new(a.outputs['Fac'],lt.inputs[0]);t.links.new(lt.outputs[0],b.inputs['Alpha']);gl=n.new('ShaderNodeValToRGB');gl.color_ramp.elements[0].color=(1,1,1,1);gl.color_ramp.elements[1].color=(0,0,0,1);gl.color_ramp.elements[1].position=.05;t.links.new(a.outputs['Fac'],gl.inputs[0]);b.inputs['Emission Color'].default_value=(.0,.5,1,1);e=n.new('ShaderNodeMath');e.operation='MULTIPLY';L.gl=e.inputs[1];e.inputs[1].default_value=1.3;t.links.new(gl.outputs[0],e.inputs[0]);t.links.new(e.outputs[0],b.inputs['Emission Strength'])
        k=(g[F]>-.05).any(1);o=new_mesh('patch',X*0,F[k],m);l=o.data.uv_layers.new(name='uv');l.data.foreach_set('uv',U.reshape(-1,4,2)[k].astype(np.float32).ravel());o.data.attributes.new('win','FLOAT','POINT');L.add(o,X+L.h.rest[0]*0,'patch');L.wg=g+.004;L.wt=L.tbl(X)[0];L.wo=o
    vd=nz(VW[0]*L.b+VW[1]*L.l);L.D=np.array([vd[0],-vd[2],vd[1]]);L.T=B(L.P(.52));T,D=L.T,L.D
    light(T+D*1.2+np.array([.5,-.6,1.0]),T,34,.6,(1,.94,.88));light(T+D*.9+np.array([-.9,.5,.0]),T,10,.8,(.75,.88,1));light(T-D*.8+np.array([0,.3,.7]),T,16,.5,(.85,.95,1));L.side=np.cross(L.D,[0,0,1.]);return h,L
def legpose(h,a,extra={}): h.pose({},add(feet(a,'L',.42,1),extra))
def s3(D):
    h,L=legset(True);c=cam(62);an=B(L.A);ar=None
    pts=[]
    for a in np.linspace(-6,50,9):legpose(h,a);pts.append(B((h.G[h.bi['toe2-3.L']][0]@h.tail[h.bi['toe2-3.L']])+h.G[h.bi['toe2-3.L']][1]))
    pts=np.array(pts);cen=an;pts=cen+(pts-cen)*1.12;ar=Arrow(pts+L.D*.03,.018,face=L.D)
    def f(i):
        t=i/FPS;x=back(t,.85,1.75,1.1);legpose(h,lerp(-6,46,x));w=lerp(-.25,1.15,ease(t,.12,.85));g=np.where(L.wt>w,L.wg,-1);g=np.minimum(g,(L.wt-w)*1.2);L.wo.data.attributes['win'].data.foreach_set('value',g.astype(np.float32));L.wo.hide_render=bool(w>=1.0);L.update(con=.35*x);ar.set(ease(t,.85,1.7),ease(t,1.7,2.3)*.0)
        k=ease(t,0,D/FPS);az=lerp(-3,20,k);R_=rot((0,0,1),az);dv=R_@L.D;look(c,L.T+dv*lerp(1.45,1.30,k)+np.array([0,0,lerp(.16,.0,k)])+hand(i),L.T+np.array([0,0,lerp(-.01,-.115,k)])+L.side*lerp(.01,.05,k));dof(c,L.T,8)
    return f
def s4(D):
    h,L=legset();c=cam(62);M=B(L.P(.26,.35,.2));up=nz(B(L.P(0))-B(L.P(1)));d=L.D;M_=M-L.side*.018;a1=Arrow([M_+up*.175+d*.085,M_+up*.105+d*.10],.017,face=L.D);a2=Arrow([M_-up*.195+d*.06,M_-up*.125+d*.085],.017,face=L.D)
    def f(i):
        t=i/FPS;x=back(t,.35,.95,1.5);p=.12*math.sin(max(0,t-1.0)*9)*math.exp(-max(0,t-1)*1.2)*(t>1);legpose(h,46);L.update(con=.35+.75*x+p,cramp=.25*x)
        for a in(a1,a2):a.set(back(t,.12,.45,1.2)*(1-.0),0,1);
        s=ease(t,.35,.95)*.032;a1.o.location=-up*s+up*.006*math.sin(t*12);a2.o.location=up*s-up*.006*math.sin(t*12)
        k=ease(t,0,D/FPS);dv=rot((0,0,1),lerp(2,16,k))@L.D;look(c,M+dv*lerp(1.0,.70,k)+np.array([0,0,lerp(.05,.0,k)])+hand(i),M+L.side*0);dof(c,M+L.D*.04,5)
    return f
def s10a(D):
    h,L=legset();c=cam(58);M=B(L.P(.30,.35,.2));up=nz(B(L.P(0))-B(L.P(1)));d=L.D;M_=M-L.side*.004;a1=Arrow([M_+up*.09+d*.10,M_+up*.165+d*.085],.017,col=(.02,.75,.22),face=L.D);a2=Arrow([M_-up*.12+d*.085,M_-up*.20+d*.06],.017,col=(.02,.75,.22),face=L.D)
    def f(i):
        t=i/FPS;x=ease(t,.10,1.35);sh=1-ease(t,.3,1.5);legpose(h,lerp(40,-24,x)+math.sin(i*2.7)*1.2*sh);L.update(con=1.1*(1-x),stretch=x,cramp=.85*(1-ease(t,.25,1.6)),shake=sh)
        for a in(a1,a2):a.set(back(t,.25,.7,1.2))
        s=.02*x;a1.o.location=up*s;a2.o.location=-up*s
        k=ease(t,0,D/FPS);dv=rot((0,0,1),lerp(5,16,k))@L.D;look(c,L.T+dv*lerp(1.02,1.28,k)+hand(i),L.T+up*lerp(.05,-.02,k));dof(c,L.T,8)
    return f
# ------------------------------------------------ 5: העצב
def tissuebg(m,seed=0):
    rng=np.random.default_rng(seed)
def fibmat(name='fib',col=(.55,.045,.04),dark=(.22,.01,.012)):
    """סיב שריר עם פסים. attribute c = כיווץ"""
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;n=t.nodes;L=t.links;b=n['Principled BSDF'];uv=n.new('ShaderNodeAttribute');uv.attribute_name='su';sn=n.new('ShaderNodeMath');sn.operation='SINE';L.new(uv.outputs['Fac'],sn.inputs[0]);tc=n.new('ShaderNodeTexCoord');no=n.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=3;no.inputs['Detail'].default_value=3;L.new(tc.outputs['Object'],no.inputs[0]);ad=n.new('ShaderNodeMath');ad.operation='MULTIPLY_ADD';ad.inputs[1].default_value=.5;ad.inputs[2].default_value=.5;L.new(sn.outputs[0],ad.inputs[0]);r=n.new('ShaderNodeValToRGB');E=r.color_ramp.elements;E[0].position=.15;E[0].color=(*dark,1);E[1].position=.7;E[1].color=(*col,1);L.new(ad.outputs[0],r.inputs[0]);mx=n.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=.6;L.new(r.outputs[0],mx.inputs[6]);r2=n.new('ShaderNodeValToRGB');r2.color_ramp.elements[0].position=.3;r2.color_ramp.elements[0].color=(.6,.5,.5,1);r2.color_ramp.elements[1].position=.7;r2.color_ramp.elements[1].color=(1.3,1.1,1.05,1);L.new(no.outputs[0],r2.inputs[0]);L.new(r2.outputs[0],mx.inputs[7])
    hot=n.new('ShaderNodeAttribute');hot.attribute_name='hot';h2=n.new('ShaderNodeMix');h2.data_type='RGBA';h2.inputs[7].default_value=(.78,.022,.014,1);ml=n.new('ShaderNodeMath');ml.operation='MULTIPLY';ml.inputs[1].default_value=.55;L.new(hot.outputs['Fac'],ml.inputs[0]);L.new(ml.outputs[0],h2.inputs[0]);L.new(mx.outputs[2],h2.inputs[6]);L.new(h2.outputs[2],b.inputs['Base Color']);b.inputs['Emission Color'].default_value=(1,.10,.03,1);e=n.new('ShaderNodeMath');e.operation='MULTIPLY';e.inputs[1].default_value=.17;L.new(hot.outputs['Fac'],e.inputs[0]);L.new(e.outputs[0],b.inputs['Emission Strength'])
    bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.5;bp.inputs['Distance'].default_value=.03;L.new(ad.outputs[0],bp.inputs['Height']);L.new(bp.outputs[0],b.inputs['Normal']);b.inputs['Roughness'].default_value=.3;b.inputs['Coat Weight'].default_value=.6;b.inputs['Coat Roughness'].default_value=.1;b.inputs['Subsurface Weight'].default_value=.2;b.inputs['Subsurface Radius'].default_value=(1,.2,.1);b.inputs['Subsurface Scale'].default_value=.08;return m
class Fibers:
    """צרור סיבי שריר לאורך z, ביחידות של רדיוס סיב"""
    def __init__(s,rows=3,cols=7,H=26,nz_=150,seg=28,seed=1):
        rng=np.random.default_rng(seed);s.m=fibmat();s.fb=[];s.H=H;s.z=np.linspace(-H/2,H/2,nz_);s.a=np.linspace(0,2*np.pi,seg,endpoint=False);i=np.arange(nz_-1)[:,None]*seg;j=np.arange(seg);k=(j+1)%seg;F=np.stack([i+j,i+k,i+seg+k,i+seg+j],-1).reshape(-1,4)
        for r in range(rows):
            for q in range(cols):
                x=(q-(cols-1)/2)*1.92+(r%2)*.96+rng.normal(0,.07);y=r*1.62+rng.normal(0,.08)+.045*(x)**2;o=new_mesh('fib',np.zeros((nz_*seg,3)),F,s.m);[o.data.attributes.new(w,'FLOAT','POINT') for w in('su','hot')];s.fb.append(dict(o=o,x=x,y=y,ph=rng.uniform(0,6.28),dl=rng.uniform(0,.10),r=rng.uniform(.92,1.04),am=rng.uniform(.05,.16)))
    def set(s,con,hot,t=0,shake=0.,slack=0.):
        """con(f,z)->0..1"""
        for f in s.fb:
            c=con(f,s.z);R=f['r']*(1+.24*c)*(1+.02*np.sin(s.z*.9+f['ph']));dz=1-.34*c;zz=np.cumsum(dz)*(s.z[1]-s.z[0]);zz-=zz[len(zz)//2];zz=np.where(True,zz*(s.H/max(s.H*.80,(zz[-1]-zz[0]))) if (zz[-1]-zz[0])<s.H*.80 else zz,0)
            wx=f['x']*(1+.10*c)+f['am']*np.sin(s.z*.33+f['ph'])*(1+slack*3)+shake*.05*np.sin(t*70+f['ph']*3+s.z*.8);wy=f['y']+f['am']*np.cos(s.z*.27+f['ph']);V=np.stack([wx[:,None]+R[:,None]*np.cos(s.a),wy[:,None]+R[:,None]*np.sin(s.a),np.repeat(zz[:,None],len(s.a),1)],-1);o=f['o'].data;o.vertices.foreach_set('co',V.astype(np.float32).ravel());o.attributes['su'].data.foreach_set('value',np.repeat(s.z*7.5,len(s.a)).astype(np.float32));o.attributes['hot'].data.foreach_set('value',np.repeat(hot(f,s.z),len(s.a)).astype(np.float32));o.update()
def axon(P,r,m,beads=.55,gap=.12,seg=20):
    """עצב עם מעטפת מיאלין: צורת חרוזים"""
    n=len(P);s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];ph=(s%(beads*6*r))/(beads*6*r);R=r*(1-.42*np.exp(-(np.minimum(ph,1-ph)/gap)**2));o=tube('axon',P,R,m,seg);o.data.attributes.new('u','FLOAT','POINT').data.foreach_set('value',np.repeat(s,seg).astype(np.float32));return o,s
def axmat():
    m=bpy.data.materials.new('ax');m.use_nodes=True;t=m.node_tree;n=t.nodes;L=t.links;b=n['Principled BSDF'];b.inputs['Base Color'].default_value=(.80,.42,.05,1);b.inputs['Roughness'].default_value=.28;b.inputs['Coat Weight'].default_value=.7;b.inputs['Subsurface Weight'].default_value=.35;b.inputs['Subsurface Scale'].default_value=.12;g=n.new('ShaderNodeAttribute');g.attribute_name='glow';b.inputs['Emission Color'].default_value=(1,.80,.22,1);r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=(1,.75,.15,1);r.color_ramp.elements[1].color=(1,.12,.04,1);q=n.new('ShaderNodeAttribute');q.attribute_name='bad';L.new(q.outputs['Fac'],r.inputs[0]);L.new(r.outputs[0],b.inputs['Emission Color']);e=n.new('ShaderNodeMath');e.operation='MULTIPLY';e.inputs[1].default_value=1.5;L.new(g.outputs['Fac'],e.inputs[0]);L.new(e.outputs[0],b.inputs['Emission Strength']);return m
def macroworld():
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;t=w.node_tree;n=t.nodes;L=t.links;tc=n.new('ShaderNodeTexCoord');sp=n.new('ShaderNodeSeparateXYZ');L.new(tc.outputs['Window'],sp.inputs[0]);r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=(.16,.012,.02,1);r.color_ramp.elements[1].color=(.42,.05,.06,1);L.new(sp.outputs[1],r.inputs[0]);b1=n.new('ShaderNodeBackground');L.new(r.outputs[0],b1.inputs[0]);b2=n['Background'];b2.inputs[0].default_value=(.85,.75,.8,1);b2.inputs[1].default_value=.5;lp=n.new('ShaderNodeLightPath');mx=n.new('ShaderNodeMixShader');L.new(lp.outputs['Is Camera Ray'],mx.inputs[0]);L.new(b2.outputs[0],mx.inputs[1]);L.new(b1.outputs[0],mx.inputs[2]);L.new(mx.outputs[0],n['World Output'].inputs[0])
class Bolt:
    """קשת חשמל מרצדת בין שתי נקודות"""
    def __init__(s,n=22,r=.028,col=(.45,.80,1)): s.n=n;s.r=r;s.o=tube('bolt',np.stack([np.linspace(0,1,n),np.zeros(n),np.zeros(n)],1),r,mat('bolt',col,.5,emit=5),6)
    def set(s,a,b,seed,amp=.35,on=True,ymin=None):
        s.o.hide_render=not bool(on)
        if not on:return
        r=np.random.default_rng(seed);u=np.linspace(0,1,s.n);j=np.cumsum(r.normal(size=(s.n,3)),0);j-=j[0]+(j[-1]-j[0])*u[:,None];P=np.asarray(a)*(1-u)[:,None]+np.asarray(b)*u[:,None]+j*amp*np.linalg.norm(np.asarray(b)-a)/s.n**.5*.5;P[:,1]=np.maximum(P[:,1],ymin) if ymin is not None else P[:,1];T,N,Bn=frames(P);an=np.linspace(0,2*np.pi,6,endpoint=False);R=s.r*r.uniform(.5,1.2,s.n);V=(P[:,None]+R[:,None,None]*(np.cos(an)[None,:,None]*N[:,None]+np.sin(an)[None,:,None]*Bn[:,None])).reshape(-1,3);s.o.data.vertices.foreach_set('co',V.astype(np.float32).ravel());s.o.data.update()
from organs import frames
def s5(D):
    macroworld();F=Fibers(3,15,58,190);F.set(lambda f,z:z*0,lambda f,z:z*0);am=axmat();u=np.linspace(0,1,420);z=lerp(0,0,0)
    Z=np.linspace(27,-21,420);main=np.stack([1.1*np.sin(Z*.22),-1.75-.35*np.cos(Z*.31),Z],1);ax=[]
    for k,(dx,dy,r,ph) in enumerate(((0,0,.62,0),(1.05,.30,.36,1.3),(-.95,.35,.33,2.6))):
        P=main+np.stack([dx+.28*np.sin(Z*.5+ph),dy+.2*np.cos(Z*.45+ph),0*Z],1);o,s=axon(P,r,am);[o.data.attributes.new(w,'FLOAT','POINT') for w in('glow','bad')];ax.append((o,s,P))
    vm=mat('ves',(.45,.02,.03),.3,coat=.6);vb=mat('vesb',(.06,.08,.32),.3,coat=.6)
    for k,(x0,sg) in enumerate(((-3.6,1),(3.9,-1),(-5.4,1))):tube('v',np.stack([x0+.9*np.sin(Z*.18+k*2),-.75+.3*np.cos(Z*.3+k),Z],1),.30-.05*k,(vm,vb,vm)[k],18)
    bl=[Bolt() for _ in range(7)];light((-7,-12,9),(0,0,0),1500,4,(1,.93,.85));light((9,-7,-6),(0,0,0),500,5,(.8,.85,1));light((0,-5,16),(0,0,6),900,3,(1,.8,.6));c=cam(38);sm=ax[0][1]
    pl=bpy.data.lights.new('p','POINT');pl.color=(1,.7,.25);pl.shadow_soft_size=.6;po=bpy.data.objects.new('p',pl);bpy.context.collection.objects.link(po)
    def f(i):
        t=i/FPS;T=D/FPS;mis=ease(t,1.35,1.75);s0=lerp(9.5,sm[-1]*.66,ease(t,-.3,1.8));rng=np.random.default_rng(i//2)
        for k,(o,s,P) in enumerate(ax):
            g=np.exp(-((s-s0+k*2.2)/.9)**2)*(1.0 if k==0 else .55)*(1-.4*mis);b=0*s
            if mis>0:
                for q in range(6): p0=((t*(17+5*q)+q*6.1+k*3)%1)*sm[-1];g=g+mis*np.exp(-((s-p0)/.7)**2)*rng.uniform(.4,1.2)
                g=g*(1-.5*mis)+mis*(1.1*(rng.random(24)[(s/sm[-1]*23.9).astype(int)]>.55)+.15*rng.random());b=b+mis*(.55+.45*rng.random())
            sg=len(o.data.vertices)//len(s);o.data.attributes['glow'].data.foreach_set('value',np.repeat(g,sg).astype(np.float32));o.data.attributes['bad'].data.foreach_set('value',np.repeat(b*.75,sg).astype(np.float32));o.data.update()
        p=main[np.argmin(np.abs(sm-s0))]
        for q,b in enumerate(bl):
            a=main[np.clip(np.argmin(np.abs(sm-s0))+rng.integers(-85,85),0,419)]+np.array([0,-.5,0]);d=rng.normal(size=3)*[1.9,.35,1.8];d*=max(1,1.7/np.linalg.norm(d));b.set(a,a+d+[0,-.15,0],i*31+q,.24,on=mis>.1 and rng.random()<.75,ymin=-3.0)
        fl=(1+mis*rng.uniform(-.7,1.6));pl.energy=70*fl;pl.color=(1,lerp(.7,.35,mis),lerp(.25,.12,mis));po.location=p+np.array([0,-1.6,0]);k=ease(t,0,T);sh=mis*.10*np.array([math.sin(i*2.7),0,math.cos(i*3.3)]);look(c,np.array([lerp(5.5,-3.4,k),lerp(-10.5,-8.6,k),p[2]+lerp(3.2,.4,k)])+hand(i,12)+sh,p+np.array([0,.2,lerp(-1.2,0,k)]));dof(c,p,.055)
    return f
def nervend(am,H=0):
    """קצה העצב מתפצל ונוגע בסיבים"""
    ax=[];Z=np.linspace(0,1,120);tips=[]
    for k,(x,z) in enumerate(((-3.9,-1.0),(-1.9,1.2),(0.1,-.6),(2.0,1.0),(3.9,-1.3))):
        P=spline(np.array([(.3*k-.6,-9.5,10.5),(.2*k-.4,-6.8,7.0),(x*.45,-4.6,3.9+z*.3),(x*.9,-3.0,1.4+z*.7),(x,-1.12+.045*x*x,z)]),120);o,s=axon(P,.26,am,.62);[o.data.attributes.new(w,'FLOAT','POINT') for w in('glow','bad')];ax.append((o,s,P));tips.append(P[-1])
        for j in range(7):
            a=j*2*np.pi/7+k;b=P[-1]+np.array([math.cos(a)*.62,.0,math.sin(a)*.72]);b[1]+=.10+.18*abs(math.cos(a));q=tube('te',spline(np.array([P[-1]+[0,-.12,0],(P[-1]+b)/2+[0,-.14,0],b]),16),np.linspace(.13,.17,16),am,10);q.data.attributes.new('glow','FLOAT','POINT');q.data.attributes.new('bad','FLOAT','POINT');ax.append((q,np.full(16,s[-1]),None))
    return ax,np.array(tips)
def fibscene(): 
    macroworld();F=Fibers(3,9,30,200);am=axmat();ax,tips=nervend(am);light((-8,-12,9),(0,0,0),1500,4,(1,.93,.85));light((9,-8,-5),(0,0,0),500,5,(.8,.85,1));light((0,-3,14),(0,0,2),700,3,(1,.8,.6));return F,ax,tips
def s6(D):
    F,ax,tips=fibscene();c=cam(40);bl=[Bolt() for _ in range(6)]
    def f(i):
        t=i/FPS;hit=.50;w=max(0,t-hit)*34;rng=np.random.default_rng(i)
        def con(fb,z): d=np.abs(z);e=max(0,t-hit-fb['dl']*.6);return np.clip((w-d-3*fb['dl'])/3.0,0,1)*(1+.10*math.sin(t*55+fb['ph'])*(e>0))*1.0
        F.set(con,lambda fb,z:np.clip((w-np.abs(z)-3*fb['dl'])/2.2,0,1)*(.65+.35*math.sin(t*21+fb['ph'])),t,shake=rmp(t,hit,hit+.15))
        for o,s,P in ax:
            L=ax[0][1][-1];s0=lerp(L*.35,L*1.02,min(1,t/hit));g=np.exp(-((s-s0)/1.0)**2)+(np.abs(np.sin(t*23+s*.7))*.8 if t>hit else 0);sg=len(o.data.vertices)//len(s);o.data.attributes['glow'].data.foreach_set('value',np.repeat(g,sg).astype(np.float32));o.data.attributes['bad'].data.foreach_set('value',np.full(len(o.data.vertices),.6*rmp(t,hit,hit+.2),np.float32));o.data.update()
        for q,b in enumerate(bl):a=tips[q%5]+[0,-.3,0];b.set(a,a+rng.normal(size=3)*[1.5,.3,1.9],i*17+q,on=t>hit and rng.random()<.7)
        k=ease(t,0,D/FPS);sh=.12*math.exp(-max(0,t-hit)*3)*(t>hit)*np.array([math.sin(i*2.9),0,math.cos(i*3.1)]);look(c,lerp((5.2,-15.5,4.6),(-2.6,-11.2,.6),k)+hand(i,12)+sh,lerp((0,0,1.6),(0,0,0),k));dof(c,(0,-1,0),.09)
    return f
def s10b(D):
    F,ax,tips=fibscene();c=cam(40)
    for o,s,P in ax:o.data.attributes['glow'].data.foreach_set('value',np.zeros(len(o.data.vertices),np.float32))
    def f(i):
        t=i/FPS;x=ease(t,.05,.62);F.set(lambda fb,z:0*z+(1-np.clip(x*1.25-fb['dl']*2,0,1)),lambda fb,z:0*z+.8*(1-x),t,shake=1-x,slack=.55*back(t,.2,.75,2.2)*x);k=ease(t,-.2,D/FPS);look(c,lerp((-2.4,-11.0,1.0),(1.5,-13.6,-.6),k)+hand(i,12),(0,0,lerp(.2,-.2,k)));dof(c,(0,-1,0),.09)
    return f
# ------------------------------------------------ 7: ישן, בועה, עיניים נפקחות
def inbed(h,A,ex,ga=(0,0),bu=0,hd=(0,0,0),dz=0.,flush=0.):
    h.pose(ex,add({'root':LIE,'head':rot((1,0,0),12+hd[0])@rot((0,1,0),hd[1])@rot((0,0,1),hd[2]),'neck01':rot((1,0,0),9),**LEGIN},A),gaze=ga,bulge=bu);ground(h,BED-.035+dz,.97)
def s7(D):
    Rm=Room();h=Hero(logo=False,nh=36000);A=armside(h);c=cam(58);m=mat('bub',(.85,.95,1),.02);t_=m.node_tree;n_=t_.nodes;tr=n_.new('ShaderNodeBsdfTransparent');tr.inputs[0].default_value=(.90,.97,1,1);gl=n_.new('ShaderNodeBsdfGlossy');gl.inputs[0].default_value=(.95,.98,1,1);gl.inputs[1].default_value=.03;lw=n_.new('ShaderNodeLayerWeight');lw.inputs[0].default_value=.22;mr=n_.new('ShaderNodeMapRange');mr.inputs[3].default_value=.06;mr.inputs[4].default_value=.75;t_.links.new(lw.outputs['Facing'],mr.inputs[0]);mx=n_.new('ShaderNodeMixShader');t_.links.new(mr.outputs[0],mx.inputs[0]);t_.links.new(tr.outputs[0],mx.inputs[1]);t_.links.new(gl.outputs[0],mx.inputs[2]);t_.links.new(mx.outputs[0],n_['Material Output'].inputs[0]);bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,radius=1);bu=bpy.context.object;bpy.ops.object.shade_smooth();bu.data.materials.append(m);dr=[]
    dm=mat('dr',(.8,.92,1),.05,coat=1)
    for k in range(9):bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=.0022);o=bpy.context.object;o.data.materials.append(dm);dr.append(o)
    TP=1.62;rng=np.random.default_rng(1);dv=nz(rng.normal(size=(9,3))+[0,-.2,.6])
    def f(i):
        t=i/FPS;br=math.sin(t*3.6);w=back(t,TP,TP+.13,2.6) if t>TP else 0;sl=mixE(EX(shut=1,open=.22,smile=.15,purse=.15),EX(shut=1,open=.34,smile=.15,flare=.6),.5+.5*br);wk=EX(wide=1.25,browup=1.05,browout=.5,open=.10,purse=.25,flare=.4);tw=.5*math.sin(i*2.2)*(t>TP)
        inbed(h,A,mixE(sl,wk,w),(8*math.sin(max(0,t-TP-.35)*9)*(t>TP+.35)+tw,0),.7*max(0,w),(2*br*(1-w)-5*w,lerp(14,0,w),lerp(-8,0,w)));P=B(h.v)+h.off;Rm.cover(P[P[:,1]<.5],-.62,.33+.008*br,folds=1)
        n=headpt(h,h.ec[0]*0+np.array([-.10,h.ec[0][1]-.47,h.ec[0][2]+.42]));r=.003+.030*(.62+.38*math.sin(t*3.6-1.2))*min(1,t*3+.4)+.012*ease(t,TP-.45,TP);bu.hide_render=t>=TP;bu.scale=(r,r*.97,r);bu.location=n+np.array([-.45,-.55,.75])*r*.95
        for k,o in enumerate(dr):
            q=t-TP;o.hide_render=q<0 or q>.4
            if q>=0:o.location=n+np.array([0,0,.03])+dv[k]*(.03+.45*q)+np.array([0,0,-3])*q*q
        e=eyept(h);k=ease(t,0,TP);z=back(t,TP,TP+.22,1.1) if t>TP else 0;look(c,e+lerp(lerp((.16,-.52,.98),(.10,-.40,.80),k),(.03,-.22,.50),z)+hand(i,.7),e+lerp((0,-.045,0),(0,-.012,0),z));dof(c,e,4)
    return f
# ------------------------------------------------ 8: תופס וצורח
def solve(h,name,fn):
    f=f'/tmp/claude-0/s/556634776287/scratchpad/work/q_{name}.npz'
    if not os.path.exists(f):np.savez(f,**fn())
    return np.load(f)
SIT={'upperleg01.L':rot((1,0,0),-112)@rot((0,0,1),-4),'lowerleg01.L':rot((1,0,0),96),'upperleg01.R':rot((1,0,0),-84)@rot((0,0,1),12),'lowerleg01.R':rot((1,0,0),30),'spine05':rot((1,0,0),10),'spine03':rot((1,0,0),8),'spine02':rot((1,0,0),6)}
def s8(D):
    Rm=Room(blanket=True);h=Hero(nh=26000);base=add(SIT,feet(34,'L',.5,3));h.pose({},base);L=Leg(h);RR=np.array([g[0] for g in h.G]);PP=np.array([g[1] for g in h.G])
    def pt(t,b,l): X=L.P(t,b,l);w=L.weights(X[None])[0];return np.einsum('j,jkl,l->k',w,RR,X)+w@PP
    lx=nz(pt(.35,.3,1.)-pt(.35,.3,0));ax_=nz(pt(.6,0,0)-pt(.1,0,0));bk=nz(pt(.35,1.,0)-pt(.35,0,0))
    # שתי הידיים חובקות את השוק מלפנים, אצבעות נראות (x=lx,bk,ax_)
    v=lambda a:lx*a[0]+bk*a[1]+ax_*a[2];q=solve(h,'grab3',lambda:{'L':grab(h,'L',pt(.40,-.62,.25),v((-.45,.9,0)),v((-1,-.35,.15)),base,elbow=pt(-.10,-.7,3.4),gap=.22),'R':grab(h,'R',pt(.24,-.62,-.2),v((.45,.9,0)),v((1,-.35,.15)),base,elbow=pt(-.10,-.7,-3.0),gap=.22)})
    A=armq(h,q);TH_=json.loads(os.environ.get('TH8','[0,4,6]'));FG=json.loads(os.environ.get('FG8','[26,38,26]'));cr={**curl(h,'L',{k:FG for k in(2,3,4,5)}|{1:TH_}),**curl(h,'R',{k:FG for k in(2,3,4,5)}|{1:TH_})};c=cam(38)
    crumple(Rm)
    def f(i):
        t=i/FPS;x=back(t,-.05,.22,1.4);v=math.sin(i*2.8);ex=mixE(EX(wide=1,open=.3,browup=.6),EX(open=1.05,squint=.35,browin=1.0,browup=.35,nose=.9,uplip=.4,neck=1.0,flare=.6,part=.3),x);R=add(base,A,cr,{'head':rot((1,0,0),lerp(12,-16,x)+v*1.3)@rot((0,0,1),v*2.0),'jaw':rot((1,0,0),10*x),'neck01':rot((1,0,0),lerp(6,-7,x)),'spine01':rot((1,0,0),v*.5)});h.pose(ex,R,gaze=(0,lerp(-10,6,x)),bulge=.5);ground(h,BED-.03,y=.30);e=eyept(h);s=.006*np.array([v,0,math.cos(i*3.1)])
        k=ease(t,0,D/FPS);look(c,lerp((.46,-1.50,1.36),(.26,-1.16,1.38),k)+s,lerp((.03,.1,1.06),(.02,.1,1.15),k));dof(c,e,5)
        if os.environ.get('DBG8'):q8=W(h,pt(.30,.1,.5));look(c,q8+np.array(json.loads(os.environ['DBG8'])),q8);dof(c,q8,16)
    return f
# ------------------------------------------------ 8b: אורות נדלקים בבית
def s8b(D):
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;t=w.node_tree;n=t.nodes;L=t.links;tc=n.new('ShaderNodeTexCoord');sp=n.new('ShaderNodeSeparateXYZ');L.new(tc.outputs['Window'],sp.inputs[0]);r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=(.05,.16,.34,1);r.color_ramp.elements[1].color=(.010,.030,.11,1);L.new(sp.outputs[1],r.inputs[0]);vo=n.new('ShaderNodeTexVoronoi');vo.inputs['Scale'].default_value=34;L.new(tc.outputs['Window'],vo.inputs[0]);st=n.new('ShaderNodeValToRGB');st.color_ramp.elements[0].color=(1,1,1,1);st.color_ramp.elements[1].color=(0,0,0,1);st.color_ramp.elements[1].position=.045;L.new(vo.outputs['Distance'],st.inputs[0]);ad=n.new('ShaderNodeMix');ad.data_type='RGBA';ad.blend_type='ADD';ad.inputs[0].default_value=1;L.new(r.outputs[0],ad.inputs[6]);L.new(st.outputs[0],ad.inputs[7]);L.new(ad.outputs[2],n['Background'].inputs[0]);n['Background'].inputs[1].default_value=1.0
    g=mat('grass',(.045,.13,.05),.9,noise=(14,.45),bump=(60,.8,.05));wl=mat('siding',(.42,.55,.62),.7);rf=mat('roof',(.16,.07,.055),.8,noise=(6,.3));tr=mat('tr',(.75,.78,.80),.5);dk=mat('dark',(.02,.035,.07),.08,coat=1);dr=mat('door',(.45,.07,.05),.4);box((0,6,-.1),(60,40,.2),g,0);box((0,-2.6,.005),(1.1,6,.03),mat('path',(.33,.33,.35),.9,noise=(8,.2)),.01);wins=[]
    def house(x,y,s,col,on):
        q=lambda p:(x+p[0]*s,y+p[1]*s,p[2]*s);W_=mat('sd',col,.75);box(q((0,1.5,1.5)),(4.0*s,3.0*s,3.0*s),W_,.01)
        for k in range(15):box(q((0,-.012,.2*k+.1)),(4.0*s,.03*s,.185*s),W_,.004)
        me=bpy.data.meshes.new('r');me.from_pydata([q(p) for p in((-2.35,-.35,2.9),(2.35,-.35,2.9),(2.35,3.35,2.9),(-2.35,3.35,2.9),(-2.35,1.5,4.6),(2.35,1.5,4.6))],[],[(0,1,5,4),(2,3,4,5),(1,2,5),(3,0,4),(0,3,2,1)]);me.materials.append(rf);o=bpy.data.objects.new('r',me);bpy.context.collection.objects.link(o);m=o.modifiers.new('s','SOLIDIFY');m.thickness=.1*s
        for (a,b) in((-1.2,2.2),(1.2,2.2),(-1.2,.95)):
            m=mat('win',(1,.62,.20),.3,emit=.01);box(q((a,-.03,b)),(.92*s,.04*s,.86*s),tr,.01);box(q((a,-.05,b)),(.78*s,.03*s,.72*s),m,0);box(q((a,-.07,b)),(.03*s,.02*s,.72*s),tr,0);box(q((a,-.07,b)),(.78*s,.02*s,.03*s),tr,0);m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.03,.05,.09,1);wins.append((m,on.pop(0),q((a,-.5,b)),s))
        box(q((1.0,-.03,.80)),(.86*s,.05*s,1.62*s),tr,.01);box(q((1.0,-.05,.78)),(.72*s,.05*s,1.5*s),dr,.01);cyl(q((1.27,-.1,.75)),.03*s,.05*s,mat('k',(.8,.6,.2),.2),rot_=(math.pi/2,0,0),bev=0)
        for bx in(-1.75,-1.15,-.55):bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=.34*s,location=q((bx,-.45,.18)));o=bpy.context.object;o.data.materials.append(g);d=o.modifiers.new('d','DISPLACE');tx=bpy.data.textures.new('b','CLOUDS');tx.noise_scale=.12*s;d.texture=tx;d.strength=.18*s
    house(0,0,1,(.42,.55,.62),[.12,.62,.62+9]);house(-6.2,3.0,1.0,(.55,.42,.32),[.78,.40,9]);house(6.2,3.0,1.0,(.40,.50,.38),[.50,.70,9]);P=[]
    for m,on,p,s in wins:
        l=bpy.data.lights.new('w','POINT');l.color=(1,.72,.35);l.energy=0;l.shadow_soft_size=.3;o=bpy.data.objects.new('w',l);o.location=p;bpy.context.collection.objects.link(o);P.append((m.node_tree.nodes['Principled BSDF'],on,l))
    rings=[];rm=mat('ring',(.75,.95,1),.5,emit=2.6)
    for k in range(4):bpy.ops.mesh.primitive_torus_add(major_radius=1,minor_radius=.022,major_segments=96,minor_segments=8,rotation=(math.pi/2,0,0));o=bpy.context.object;o.data.materials.append(rm);rings.append(o)
    light((-7,-9,11),(0,0,1),1500,3,(.55,.72,1));light((6,-10,5),(0,0,1.5),420,4,(.6,.75,1));c=cam(30)
    def f(i):
        t=i/FPS
        for b,on,l in P:
            e=(1 if t>on else 0)*(1 if t>on+.08 or i%2==0 else .3);b.inputs['Emission Strength'].default_value=1.15*e;l.energy=38*e
        for k,o in enumerate(rings):
            q=t*1.7-k*.42+.35;o.hide_render=q<=0;r=.30+q*.88;o.scale=(r,r,1+0*r);o.location=(-1.2,-.35-.35*q,2.2)
        k=ease(t,-.3,D/FPS);sh=.03*math.exp(-t*2)*np.array([math.sin(i*2.9),0,math.cos(i*3.3)]);look(c,lerp((1.6,-10.2,1.5),(.9,-8.4,1.7),k)+sh,(-.2,0,2.35))
    return f
# ------------------------------------------------ 9: מושך את האצבעות
PUL={'upperleg01.L':rot((1,0,0),-88)@rot((0,0,1),-5),'lowerleg01.L':rot((1,0,0),4),'upperleg01.R':rot((1,0,0),-96)@rot((0,0,1),30),'lowerleg01.R':rot((1,0,0),112),'spine05':rot((1,0,0),20),'spine04':rot((1,0,0),10),'spine03':rot((1,0,0),14),'spine02':rot((1,0,0),10)}
def s9(D):
    Rm=Room();h=Hero(nh=24000);Rm.B.o.hide_render=True;cr={**curl(h,'L',{k:(46,58,30) for k in(2,3,4,5)}|{1:(6,12,10)}),**curl(h,'R',{k:(46,58,30) for k in(2,3,4,5)}|{1:(6,12,10)})};Q=[];AN=(22,2,-20,-30)
    def tp(sd):
        G=h.G[h.bi['toe2-1.L' if sd=='L' else 'toe1-1.L']];b=h.bi['toe4-1.L' if sd=='L' else 'toe1-1.L'];G=h.G[b];return G[0]@h.tail[b]+G[1]
    for a in AN:
        base=add(PUL,feet(a,'L',.75,1),{'spine01':rot((1,0,0),lerp(6,-8,(22-a)/52))});h.pose({},base);dn=nz((h.G[h.bi['foot.L']][0]@np.array([0,-.35,1.]))) ;fR=h.G[h.bi['foot.L']][0]@h.G[h.bi['root']][0]*1;sole=nz(h.G[h.bi['foot.L']][0]@np.array([0,-1.,.15]));tip=nz(h.G[h.bi['foot.L']][0]@np.array([0,0,1.]));lat=nz(h.G[h.bi['foot.L']][0]@np.array([1.,0,0]))
        q=solve(h,'pull%d'%(a+100),lambda:{sd:grab(h,sd,tp(sd)+sole*.10+tip*.02,-sole*.75-tip*.65,tip*.4-sole*.9+0*lat,{**base,**cr},elbow=tp(sd)+np.array([sg*1.7,.5,-2.4]),gap=.20) for sd,sg in(('L',1),('R',-1))});Q.append({k:q[k] for k in('L','R')})
    c=cam(34);ar=None
    def f(i):
        t=i/FPS;x=lerp(0,3,ease(t,.35,1.55));j=min(2,int(x));u=x-j;q={k:Q[j][k]*(1-u)+Q[j+1][k]*u for k in('L','R')};a=lerp(AN[j],AN[j+1],u);v=math.sin(i*2.5)*rmp(t,.35,.6);base=add(PUL,feet(a+v*.7,'L',.75,1),{'spine01':rot((1,0,0),lerp(6,-8,(22-a)/52))});y=ease(t,.2,.8);ex=mixE(EX(open=.35,browin=1,browup=.3,wide=.4),EX(squint=1.0,browdown=.7,browin=1.0,down=1.0,nose=1.1,uplip=.7,part=.8,neck=1.0,frown=.5,open=.10),y)
        h.pose(ex,add(base,armq(h,q),cr,{'head':rot((1,0,0),lerp(-4,-14,y)+v*.7)@rot((0,0,1),v*1.3-5),'neck01':rot((1,0,0),-8)}),gaze=(0,-9));ground(h,BED-.03,y=.45);T=W(h,h.G[h.bi['foot.L']][0]@h.tail[h.bi['foot.L']]+h.G[h.bi['foot.L']][1]);k=ease(t,0,D/FPS);look(c,T+lerp((.58,-.66,.42),(.40,-.58,.36),k)+hand(i),lerp(T,eyept(h),.52)+np.array([0,0,-.03]));dof(c,lerp(T,eyept(h),.35),7)
    return f
# ------------------------------------------------ 10c: הקלה
def s10c(D):
    Rm=Room();h=Hero(logo=False,nh=36000);A=armside(h);c=cam(58)
    def f(i):
        t=i/FPS;x=ease(t,.15,.7);dr=math.exp(-t*7)*.05*math.cos(t*16) if t<.6 else 0;inbed(h,A,mixE(EX(squint=.8,browin=1,pull=.5,part=.4,nose=.4),EX(shut=.93,browin=.55,browup=.35,smile=1.0,press=.25),x),(0,-6),0,(lerp(-8,3,x),lerp(4,-10,x),lerp(0,6,x)),dz=.02*math.exp(-t*8)*math.cos(t*20));P=B(h.v)+h.off;Rm.cover(P[P[:,1]<.5],-.62,.33+.02*x*math.sin(min(t,1.0)*3.1));e=eyept(h);k=ease(t,0,D/FPS);look(c,e+lerp((-.02,-.24,.56),(-.16,-.40,.80),k)+hand(i,.7),e+np.array([0,-.035,0]));dof(c,e,4)
    return f
# ------------------------------------------------ 11: צולע בבוקר
def walk(h,A,ph,limp=1.):
    """ph בסיבובים (0-1 = שני צעדים). L פצועה: נוקשה, על קצות האצבעות"""
    s=lambda p:math.sin(2*math.pi*p);c=lambda p:math.cos(2*math.pi*p);hipR=-24*c(ph);knR=8+46*max(0,s(ph))**1.5;hipL=13*c(ph)-6;knL=20+14*max(0,-s(ph));lean=9*max(0,-s(ph-.05))
    return add({'upperleg01.L':rot((0,0,1),-5)@rot((1,0,0),hipL),'lowerleg01.L':rot((1,0,0),knL),'upperleg01.R':rot((0,0,1),5)@rot((1,0,0),hipR),'lowerleg01.R':rot((1,0,0),knR),'spine05':rot((0,0,1),-lean)@rot((1,0,0),9),'spine03':rot((1,0,0),8)@rot((0,1,0),6*c(ph)),'spine01':rot((0,0,1),lean*.5),'head':rot((0,0,1),lean*.5)@rot((1,0,0),-10)},feet(30-10*max(0,-s(ph)),'L',-.9),feet(-14*c(ph)+4,'R',.0)),lean
def s11(D):
    Rm=Room(night=False);h=Hero(nh=24000);A=armside(h);Rm.cover(np.array([[0,.2,BED]]),-.7,.25,folds=2.2);h.pose({},{});q=solve(h,'hip',lambda:{'L':grab(h,'L',h.head[h.bi['upperleg01.L']]+np.array([.55,-.9,.55]),(-.75,0,-.65),(-.3,-.9,.1),{},elbow=np.array([4.0,h.head[h.bi['spine03']][1]-.2,-1.2]))});AL=armq(h,q);c=cam(36)
    def f(i):
        t=i/FPS;ph=t*.78+.1;R,lean=walk(h,A,ph);sw=15*math.cos(2*math.pi*ph);AR={k:v for k,v in A.items() if k.endswith('.R')};AA={k:v for k,v in AL.items() if k.endswith('.L')};R=add(R,AR,AA,relax(h,24),{'upperarm01.R':rot((1,0,0),sw)});p=max(0,-math.sin(2*math.pi*ph));ex=mixE(EX(browin=1.1,browup=.35,frown=.9,squint=.45,nose=.4,part=.5),EX(squint=1.05,browdown=.7,browin=1.0,down=.8,uplip=.8,part=.9,nose=1.1,frown=.7,open=.12,neck=.8),p**.6);h.pose(ex,R,gaze=(0,-8));P=B(h.v);y=lerp(.35,-.95,t/(D/FPS));x=1.10;place(h,z=.003-np.percentile(P[:,2],.02),y=y,x=x);e=eyept(h);k=ease(t,0,D/FPS);look(c,np.array([x-.30,y-2.25,1.12])+lerp((0,0,0),(.10,.28,-.02),k)+hand(i,1.5),np.array([x+.0,y,lerp(1.10,1.12,k)]));dof(c,e,5.6)
    return f
def s12(D):
    Rm=Room(night=False);h=Hero(nh=9000);A=armside(h);Rm.cover(np.array([[0,.2,BED]]),-.7,.25,folds=2.2);L=Leg(h,'R');L.rock();c=cam(50);box((0,-2.6,2.05),(5,.1,4.2),Rm.wall,0);box((0,-2.54,.07),(4.9,.03,.14),mat('t2',(.78,.80,.80),.5),.006);light((1.6,.9,1.7),(1.0,-.9,.35),16,.5,(1,.93,.84));rng=np.random.default_rng(6);m=mat('chip',(.30,.28,.26),.9);ch=[]
    for k in range(22):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=rng.uniform(.003,.008));o=bpy.context.object;o.scale=rng.uniform(.6,1.3,3);o.data.materials.append(m);ch.append((o,rng.normal(size=3)*[.5,.4,.3]+[0,.45,.45],rng.uniform(0,.10),rng.uniform(.06,.5)))
    def f(i):
        t=i/FPS;x=back(t,.08,.26,2.2) if t>.08 else 0;rk=ease(t,.12,.55);v=math.sin(i*2.7)*rmp(t,.1,.2);R=add(A,{'upperleg01.R':rot((0,0,1),5)@rot((1,0,0),-6),'lowerleg01.R':rot((1,0,0),lerp(14,3,x)),'upperleg01.L':rot((0,0,1),-5)@rot((1,0,0),10),'lowerleg01.L':rot((1,0,0),26)},feet(lerp(-2,20,x)+v,'R',lerp(0,-1,x)),feet(24,'L',-.9));h.pose({},R);P=B(h.v);place(h,z=.003-np.percentile(P[:,2],.02),y=-.9,x=1.15);L.update(con=.2+.8*x,rock=rk)
        X=L.P(.30,.45,.1);w=L.weights(X[None])[0];q=W(h,np.einsum('j,jkl,l->k',w,np.array([g[0] for g in h.G]),X)+w@np.array([g[1] for g in h.G]))
        for o,vv,dl,s0 in ch:
            tt=t-.24-dl;o.hide_render=bool(tt<0)
            if tt>=0:o.location=q+vv*s0*.25+vv*tt*.8+np.array([0,0,-2.8])*tt*tt;o.rotation_euler=vv*tt*14
        k=ease(t,0,D/FPS);sh=.006*math.exp(-max(0,t-.12)*5)*(t>.12)*np.array([0,math.sin(i*2.9),math.cos(i*3.1)]);look(c,q+lerp((-.16,1.02,.02),(-.05,.74,.04),k)+sh+hand(i),q+np.array([0,0,-.035]));dof(c,q,4)
    return f
def s13(D):
    Rm=Room(night=False);h=Hero(nh=36000,shirt=(.27,.035,.43));[setattr(o.data,'energy',o.data.energy*(.8 if o.location.x<0 else .42)) for o in bpy.data.objects if o.type=='LIGHT'];A=armside(h);Rm.cover(np.array([[0,.2,BED]]),-.7,.25,folds=2.2);c=cam(60)
    def f(i):
        t=i/FPS;a=back(t,.05,.20,2.4) if t>.05 else 0;b=back(t,.42,.55,1.5) if t>.42 else 0;ex=mixE(mixE(EX(browin=.5,squint=.3),EX(wide=1.2,browup=1.0,browout=.5,purse=.5,open=.05),a),EX(wide=1.15,browin=1.1,browup=.6,open=.95,uplip=.3,nose=.5,neck=1,flare=.6),b);v=math.sin(i*2.8)*b;h.pose(ex,add(A,{'head':rot((1,0,0),lerp(8,-3,a)-6*b+v)@rot((0,0,1),v),'jaw':rot((1,0,0),9*b)}),gaze=(-7*(1-b)*a,-16*a*(1-b)),bulge=.8*a);P=B(h.v);place(h,z=.003-np.percentile(P[:,2],.02),y=-.9,x=1.15);e=eyept(h);k=ease(t,-.1,D/FPS);look(c,e+lerp((-.24,-1.00,.02),(-.10,-.70,.0),k)+hand(i)+.003*np.array([v,0,v]),e+np.array([0,0,-.045]));dof(c,e,3.2)
    return f
SH={'1':s1,'2':s2,'3':s3,'4':s4,'5':s5,'6':s6,'7':s7,'8':s8,'8b':s8b,'9':s9,'10a':s10a,'10b':s10b,'10c':s10c,'11':s11,'12':s12,'13':s13}
if __name__=='__main__':
    k=sys.argv[1];D=NF[k];wh=sys.argv[3] if len(sys.argv)>3 else '864x1536';sp=int(sys.argv[4]) if len(sys.argv)>4 else 10;sc=reset(*map(int,wh.split('x')),sp);sc.render.threads_mode='FIXED';sc.render.threads=int(os.environ.get('TH','1'));f=SH[k](D);a=sys.argv[2];o=OUT+'c'+k+'/';os.makedirs(o,exist_ok=True)
    if '/' in a:x,y,*st=map(int,a.split('/'));fr=list(range(D))[::st[0] if st else 1][x::y]
    elif a[:2]=='r:':x,y=a[2:].split('-');fr=list(range(int(x),int(y)))   # פריימים נוספים מעבר לאורך המתוכנן
    else: fr=[min(D-1,int(float(v)*D)) for v in a.split(',')]
    for i in fr:
        p=o+f'{i:04d}.png'
        if '/' in a and os.path.exists(p):continue
        sc.cycles.seed=i;f(i);shot(p)
