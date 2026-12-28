from common import *
def tissue(name,col,edge,alpha=1.,rough=.28,bump=.25,scale=60,vessel=None,emit=0):
    """רקמה רטובה; alpha<1 = המרכז שקוף למחצה והשוליים אטומים (רואים את המגנט בפנים)."""
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;n=t.nodes;L=t.links;b=n['Principled BSDF']
    b.inputs['Roughness'].default_value=rough;b.inputs['Coat Weight'].default_value=.5;b.inputs['Coat Roughness'].default_value=.12
    lw=n.new('ShaderNodeLayerWeight');lw.inputs[0].default_value=.45;mx=n.new('ShaderNodeMix');mx.data_type='RGBA';mx.inputs[6].default_value=(*col,1);mx.inputs[7].default_value=(*edge,1);L.new(lw.outputs[1],mx.inputs[0])
    tc=n.new('ShaderNodeTexCoord');no=n.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=scale;no.inputs['Detail'].default_value=1;L.new(tc.outputs['Object'],no.inputs[0])
    m2=n.new('ShaderNodeMix');m2.data_type='RGBA';m2.blend_type='MULTIPLY';m2.inputs[0].default_value=.45;L.new(mx.outputs[2],m2.inputs[6]);r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.3;r.color_ramp.elements[1].position=.7;r.color_ramp.elements[0].color=(.55,.35,.35,1);L.new(no.outputs[0],r.inputs[0]);L.new(r.outputs[0],m2.inputs[7]);out=m2.outputs[2]
    if vessel:
        vo=n.new('ShaderNodeTexVoronoi');vo.feature='DISTANCE_TO_EDGE';vo.inputs['Scale'].default_value=vessel;nm=n.new('ShaderNodeMix');nm.data_type='VECTOR';nm.inputs[0].default_value=.12
        L.new(tc.outputs['Object'],nm.inputs[4]);L.new(no.outputs[1],nm.inputs[5]);L.new(nm.outputs[1],vo.inputs[0])
        vr=n.new('ShaderNodeValToRGB');vr.color_ramp.elements[0].color=(1,1,1,1);vr.color_ramp.elements[1].color=(0,0,0,1);vr.color_ramp.elements[1].position=.035;L.new(vo.outputs[0],vr.inputs[0])
        m3=n.new('ShaderNodeMix');m3.data_type='RGBA';L.new(vr.outputs[0],m3.inputs[0]);L.new(out,m3.inputs[6]);m3.inputs[7].default_value=(.45,.02,.03,1);out=m3.outputs[2]
    L.new(out,b.inputs['Base Color']);bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=bump;bp.inputs['Distance'].default_value=.002;L.new(no.outputs[0],bp.inputs['Height']);pass
    b.inputs['Emission Color'].default_value=(*col,1);b.inputs['Emission Strength'].default_value=emit
    if alpha<1:
        tr=n.new('ShaderNodeBsdfTransparent');tr.inputs[0].default_value=(1,.86,.82,1);ms=n.new('ShaderNodeMixShader');mr=n.new('ShaderNodeMapRange');mr.inputs[3].default_value=alpha;mr.inputs[4].default_value=1;L.new(lw.outputs[1],mr.inputs[0]);L.new(mr.outputs[0],ms.inputs[0]);L.new(tr.outputs[0],ms.inputs[1]);L.new(b.outputs[0],ms.inputs[2]);L.new(ms.outputs[0],n['Material Output'].inputs[0])
    return m
def ghost(op=.10,col=(.55,.80,1)):
    m=bpy.data.materials.new('ghost');m.use_nodes=True;t=m.node_tree;n=t.nodes;L=t.links
    tr=n.new('ShaderNodeBsdfTransparent');e=n.new('ShaderNodeEmission');e.inputs[0].default_value=(*col,1);e.inputs[1].default_value=1.0
    lw=n.new('ShaderNodeLayerWeight');lw.inputs[0].default_value=.35;mr=n.new('ShaderNodeMapRange');mr.inputs[3].default_value=op;mr.inputs[4].default_value=.85;mr.inputs[1].default_value=.05;L.new(lw.outputs[1],mr.inputs[0])
    ge=n.new('ShaderNodeNewGeometry');mu=n.new('ShaderNodeMath');mu.operation='MULTIPLY';iv=n.new('ShaderNodeMath');iv.operation='SUBTRACT';iv.inputs[0].default_value=1;L.new(ge.outputs['Backfacing'],iv.inputs[1]);L.new(mr.outputs[0],mu.inputs[0]);L.new(iv.outputs[0],mu.inputs[1])
    ms=n.new('ShaderNodeMixShader');L.new(mu.outputs[0],ms.inputs[0]);L.new(tr.outputs[0],ms.inputs[1]);L.new(e.outputs[0],ms.inputs[2]);L.new(ms.outputs[0],n['Material Output'].inputs[0]);return m
def spline(p,n):
    from scipy.interpolate import CubicSpline
    p=np.asarray(p,float);d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p[:,:3],axis=0),axis=1)**.5)];q=CubicSpline(d,p)(np.linspace(0,d[-1],n*4))
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q[:,:3],axis=0),axis=1))];u=np.linspace(0,s[-1],n);return np.stack([np.interp(u,s,q[:,k]) for k in range(q.shape[1])],1)
def frames(P):
    T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);N=np.zeros_like(P);v=np.cross(T[0],[0,1,.01]);N[0]=v/np.linalg.norm(v)
    for i in range(1,len(P)): v=N[i-1]-T[i]*(N[i-1]@T[i]);N[i]=v/np.linalg.norm(v)
    return T,N,np.cross(T,N)
def tube(name,P,R,mat,seg=28):
    P=np.asarray(P);T,N,Bn=frames(P);a=np.linspace(0,2*np.pi,seg,endpoint=False);R=np.broadcast_to(R,(len(P),))
    V=(P[:,None]+R[:,None,None]*(np.cos(a)[None,:,None]*N[:,None]+np.sin(a)[None,:,None]*Bn[:,None])).reshape(-1,3);n=len(P)
    i=np.arange(n-1)[:,None]*seg;j=np.arange(seg);k=(j+1)%seg;F=np.stack([i+j,i+k,i+seg+k,i+seg+j],-1).reshape(-1,4)
    me=bpy.data.meshes.new(name);me.from_pydata(V.tolist(),[],F.tolist());me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.materials.append(mat)
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);return o
def gut(z0,sx=1.):
    """מערכת עיכול; z0 = גובה הטבור. +x = שמאל הגוף. מחזיר מסלולים."""
    P={}
    eso=[(0,.0,.50,.010),(0,.005,.42,.010),(.004,.005,.34,.010),(.012,-.005,.27,.011),(.026,-.02,.235,.015)]
    sto=eso[-1:]+[(.050,-.032,.215,.040),(.068,-.040,.180,.048),(.064,-.048,.140,.044),(.036,-.054,.110,.034),(.000,-.054,.103,.024),(-.026,-.050,.110,.015)]
    duo=sto[-1:]+[(-.046,-.040,.100,.013),(-.054,-.03,.070,.0125),(-.035,-.03,.046,.012)]
    rng=np.random.default_rng(4);c=[duo[-1]]
    rows=[.036,.013,-.010,-.033,-.056];d=1
    for r,z in enumerate(rows):
        w=[.060,.074,.076,.072,.056][r];xs=np.linspace(-w,w,6)[::d]
        for q,x in enumerate(xs): c.append((x+rng.normal(0,.003),-.058-.010*np.cos(q*1.9+r)+rng.normal(0,.003),z+rng.normal(0,.0045),.0120+rng.normal(0,.0006)))
        d=-d
    P['eso']=spline(eso,60);P['sto']=spline(sto,90);P['duo']=spline(duo,40);P['si']=spline(c,900)
    col=[(-.07,-.03,-.075),(-.098,-.03,-.05),(-.104,-.03,.0),(-.10,-.035,.05),(-.088,-.05,.078),(-.04,-.066,.070),(.0,-.07,.064),(.045,-.066,.072),(.09,-.045,.092),(.106,-.03,.05),(.108,-.03,.0),(.10,-.03,-.055),(.06,-.03,-.085),(.02,-.02,-.10),(0,.0,-.12)]
    P['col']=spline(col,500)
    for k in P: P[k][:,2]+=z0
    P['way']=np.vstack([P['eso'][:-1,:3],P['sto'][:-1,:3],P['duo'][:-1,:3],P['si'][:,:3]]);return P
def build(P,alpha=.45):
    pink=tissue('si',(.93,.50,.45),(.74,.16,.17),alpha,vessel=38);st=tissue('sto',(.90,.36,.34),(.60,.09,.10),alpha,vessel=22);co=tissue('col',(.80,.46,.38),(.52,.17,.14),1,vessel=20)
    o={k:tube(k,P[k][:,:3],P[k][:,3],m) for k,m in(('eso',st),('sto',st),('duo',pink),('si',pink))}
    u=np.arange(len(P['col']));s=np.abs(np.sin(u/500*np.pi*26));o['col']=tube('col',P['col'],.0155+.0055*s**.6,co);return o
