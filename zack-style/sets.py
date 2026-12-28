from hero import *
from scipy.ndimage import gaussian_filter,grey_dilation,map_coordinates
def mat(name,col,rough=.6,sheen=0,bump=None,coat=0,emit=0,noise=None,spec=.4):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;n=t.nodes;L=t.links;b=n['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Sheen Weight'].default_value=sheen;b.inputs['Coat Weight'].default_value=coat;b.inputs['Specular IOR Level'].default_value=spec
    tc=n.new('ShaderNodeTexCoord')
    if emit:b.inputs['Emission Color'].default_value=(*col,1);b.inputs['Emission Strength'].default_value=emit
    if noise:
        x=n.new('ShaderNodeTexNoise');x.inputs['Scale'].default_value=noise[0];x.inputs['Detail'].default_value=4;mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=noise[2] if len(noise)>2 else(1,1,1);L.new(tc.outputs['Object'],mp.inputs[0]);L.new(mp.outputs[0],x.inputs[0]);r=n.new('ShaderNodeValToRGB');c=np.array(col);r.color_ramp.elements[0].position=.3;r.color_ramp.elements[1].position=.7;r.color_ramp.elements[0].color=(*(c*(1-noise[1])),1);r.color_ramp.elements[1].color=(*np.minimum(1,c*(1+noise[1])),1);L.new(x.outputs[0],r.inputs[0]);L.new(r.outputs[0],b.inputs['Base Color'])
    if bump:
        x=n.new('ShaderNodeTexNoise');x.inputs['Scale'].default_value=bump[0];x.inputs['Detail'].default_value=3;L.new(tc.outputs['Object'],x.inputs[0]);q=n.new('ShaderNodeBump');q.inputs['Strength'].default_value=bump[1];q.inputs['Distance'].default_value=bump[2];L.new(x.outputs[0],q.inputs['Height']);L.new(q.outputs[0],b.inputs['Normal'])
    return m
def box(c,s,m,bev=.02,seg=3,rot_=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=c,rotation=rot_);o=bpy.context.object;o.scale=s;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
    if bev:q=o.modifiers.new('b','BEVEL');q.width=bev;q.segments=seg;bpy.ops.object.shade_smooth()
    return o
def cyl(c,r,h,m,r2=None,rot_=(0,0,0),bev=.004,v=64):
    bpy.ops.mesh.primitive_cone_add(radius1=r,radius2=r if r2 is None else r2,depth=h,location=c,rotation=rot_,vertices=v);o=bpy.context.object;o.data.materials.append(m);bpy.ops.object.shade_auto_smooth() if hasattr(bpy.ops.object,'shade_auto_smooth') else bpy.ops.object.shade_smooth()
    if bev:q=o.modifiers.new('b','BEVEL');q.width=bev;q.segments=3;q.limit_method='ANGLE'
    return o
def fbm(shape,scale,seed,ani=(1,1)):
    r=np.random.default_rng(seed);x=gaussian_filter(r.normal(size=shape),(scale*ani[0],scale*ani[1]));return x/x.std()
class Grid:
    """משטח גובה (שמיכה/סדין): z(x,y) עם קפלים"""
    def __init__(s,name,x0,x1,y0,y1,nx,ny,m,thick=.012):
        s.x=np.linspace(x0,x1,nx);s.y=np.linspace(y0,y1,ny);s.nx,s.ny=nx,ny;i=np.arange(ny-1)[:,None]*nx;j=np.arange(nx-1);F=np.stack([i+j,i+j+1,i+nx+j+1,i+nx+j],-1).reshape(-1,4)
        me=bpy.data.meshes.new(name);me.from_pydata(np.zeros((nx*ny,3)).tolist(),[],F.tolist());me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.materials.append(m);s.o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(s.o)
        if thick:q=s.o.modifiers.new('s','SOLIDIFY');q.thickness=thick;q.offset=1
    def set(s,Z,X=None,Y=None):
        XX,YY=np.meshgrid(s.x,s.y);XX=XX if X is None else X;YY=YY if Y is None else Y;s.o.data.vertices.foreach_set('co',np.stack([XX,YY,Z],-1).astype(np.float32).ravel());s.o.data.update()
    def over(s,P,base,smooth=2.2,lift=.012,dil=5):
        """גובה הגוף (P בקואורדינטות בלנדר) על הרשת"""
        Z=np.full((s.ny,s.nx),base,float);i=np.round((P[:,0]-s.x[0])/(s.x[1]-s.x[0])).astype(int);j=np.round((P[:,1]-s.y[0])/(s.y[1]-s.y[0])).astype(int);k=(i>=0)&(i<s.nx)&(j>=0)&(j<s.ny);np.maximum.at(Z,(j[k],i[k]),P[k,2]);Z=grey_dilation(Z,(dil,dil));H=gaussian_filter(Z,smooth);return np.maximum(H,gaussian_filter(grey_dilation(Z,(3,3)),1.0))+lift
def pillow(c,s,m,seed=0,rot_=(0,0,0),dent=None):
    n=70;u=np.linspace(-1,1,n);U,V=np.meshgrid(u,u);r=np.random.default_rng(seed);P=[];e=lambda a:np.sign(a)*np.abs(a)
    prof=((1-np.abs(U)**3.2)*(1-np.abs(V)**3.2)).clip(0)**.42;nz_=fbm((n,n),5,seed)*.05+fbm((n,n),2.2,seed+1)*.018;pin=1-.09*(np.abs(U*V))**2+.05*(1-np.abs(U*V))
    for sg in(1,-1):
        h=prof*(.5+nz_*(prof>.02)*sg)*sg
        if dent is not None and sg>0:h=h-dent[2]*np.exp(-(((U-dent[0])/.42)**2+((V-dent[1])/.42)**2))*prof
        P.append(np.stack([U*pin*.5*s[0],V*pin*.5*s[1],h*s[2]],-1).reshape(-1,3))
    i=np.arange(n-1)[:,None]*n;j=np.arange(n-1);F=np.stack([i+j,i+j+1,i+n+j+1,i+n+j],-1).reshape(-1,4);F=np.concatenate([F,F[:,::-1]+n*n]);me=bpy.data.meshes.new('pil');me.from_pydata(np.concatenate(P).tolist(),[],F.tolist());me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.materials.append(m);o=bpy.data.objects.new('pil',me);bpy.context.collection.objects.link(o);o.location=c;o.rotation_euler=rot_;q=o.modifiers.new('w','WELD');q.merge_threshold=.0005;return o
BED=.50   # גובה פני המזרן (מ')
class Room:
    """חדר שינה. המיטה לאורך ציר y: ראש ב-y=+1, רגליים ב-y=-1 (המצלמה באה מ-y שלילי)."""
    def __init__(s,night=True,blanket=True,window=True):
        wall=mat('wall',(.10,.42,.50),.85,bump=(30,.12,.002));s.wall=wall;fl=mat('floor',(.32,.17,.085),.35,noise=(2.0,.30,(14,1,1)),coat=.25);wd=mat('wood',(.30,.135,.055),.42,noise=(2.2,.30,(1,1,16)),coat=.2);wh=mat('sheet',(.80,.83,.88),.85,sheen=.3,bump=(900,.15,.0006));s.bl=mat('blanket',(.86,.33,.10),.9,sheen=.5,bump=(600,.3,.001));trim=mat('trim',(.78,.80,.80),.5)
        box((0,1.27,2.05),(5,.1,4.2),wall,0);box((-2.45,-.5,2.05),(.1,4,4.2),wall,0);box((2.45,-.5,2.05),(.1,4,4.2),wall,0);box((0,-.6,-.05),(5,4.4,.1),fl,0);box((0,1.21,.07),(4.9,.03,.14),trim,.006)
        box((0,1.13,.62),(1.62,.08,1.12),wd,.035);box((0,.05,.17),(1.56,2.12,.24),wd,.03);s.mat=box((0,.05,.38),(1.48,2.06,.235),wh,.07,5)
        # סדין עם קמטים
        s.sh=Grid('sheet',-.72,.72,-.96,1.06,110,150,wh,0);z=fbm((150,110),4,7)*.0035+fbm((150,110),2,8,(1,3))*.0022;XX,YY=np.meshgrid(s.sh.x,s.sh.y);ed=np.minimum(.72-np.abs(XX),np.minimum(YY+.96,1.06-YY));s.shz=BED+.002+z*np.clip(ed/.1,0,1)-.06*np.clip(1-ed/.05,0,1)**2;s.sh.set(s.shz)
        s.pw=wh;s.pil=pillow((0,.80,BED+.075),(.78,.46,.20),wh,3,dent=(0,-.15,.42));
        # שידה, מנורה, שעון, כוס
        for sx in(1,): 
            box((1.12,.95,.27),(.46,.42,.54),wd,.02);box((1.12,.735,.36),(.40,.012,.17),mat('dr',(.36,.17,.07),.4,coat=.2),.01);cyl((1.12,.72,.36),.014,.03,mat('kn',(.8,.6,.25),.25),rot_=(math.pi/2,0,0),bev=0)
            cyl((1.05,1.0,.56),.065,.03,mat('lb',(.75,.55,.25),.3));cyl((1.05,1.0,.70),.012,.28,mat('lb2',(.75,.55,.25),.3),bev=0);s.shade=mat('shade',(1,.78,.48),.9,emit=1.6);cyl((1.05,1.0,.91),.15,.20,s.shade,r2=.10,bev=0)
            box((1.24,.84,.585),(.15,.06,.075),mat('ck',(.03,.03,.035),.3),.012)
        if window:
            box((-1.35,1.225,1.52),(.92,.05,1.12),trim,.01);s.sky=mat('sky',(.03,.07,.20) if night else (.55,.80,1),.9,emit=1.2 if night else 2.2);box((-1.35,1.20,1.52),(.80,.012,1.0),s.sky,0);box((-1.35,1.19,1.52),(.03,.02,1.0),trim,0);box((-1.35,1.19,1.52),(.80,.02,.03),trim,0)
            if night: bpy.ops.mesh.primitive_uv_sphere_add(radius=.07,location=(-1.17,1.19,1.82));o=bpy.context.object;o.scale=(1,.05,1);o.data.materials.append(mat('moon',(1,.95,.8),.9,emit=4))
        box((.75,1.215,1.72),(.62,.03,.46),mat('fr',(.06,.05,.05),.4),.008);box((.75,1.197,1.72),(.54,.01,.38),mat('pic',(.80,.55,.18),.7,noise=(4,.6)),0)
        s.B=None
        if blanket: s.B=Grid('blanket',-.80,.80,-.95,.50,150,150,s.bl,.022);s.f1=fbm((150,150),7,11,(1,1.6));s.f2=fbm((150,150),3,12,(1.8,1))
        w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;b=w.node_tree.nodes['Background'];b.inputs[0].default_value=(.55,.72,1,1);b.inputs[1].default_value=.35 if night else .55
        if night:
            light((-1.9,-1.4,2.3),(0,.2,.5),46,1.0,(.62,.78,1));light((1.05,.95,1.12),(.2,.3,.5),9,.2,(1,.62,.30));light((1.5,-1.6,2.0),(0,.2,.6),24,1.1,(1,.86,.72))
        else: light((-1.7,-1.2,2.4),(0,.2,.5),52,1.0,(1,.95,.86));light((1.6,-1.6,2.0),(0,.2,.6),15,1.2,(.8,.9,1))
    def cover(s,P,y0,y1,xw=.70,drop=.32,folds=1.,lift=0.,soft=0.):
        """שמיכה מ-y0 (צד רגליים) עד y1 (חזה), מעל הגוף"""
        G=s.B;v=np.linspace(0,1,G.ny);G.y=y0+(y1-y0)*v;H=G.over(P[(P[:,1]>y0-.05)&(P[:,1]<y1+.02)],BED+.012,3.0,.014+lift,7);H=gaussian_filter(H,soft) if soft else H;XX,YY=np.meshgrid(G.x,G.y);rel=np.clip((H-BED)/.12,0,1);Z=H+folds*(s.f1*.013+s.f2*.006)*(.45+.55*rel)
        ov=np.clip((np.abs(XX)-.70)/.10,0,1);Z=np.where(np.abs(XX)>.70,Z*(1-ov)+(BED-drop)*ov,Z);X=np.where(np.abs(XX)>.70,np.sign(XX)*(.70+.075*np.sqrt(ov)),XX);
        hem=np.exp(-((v-1)/.045)**2)[:,None]+np.exp(-(v/.03)**2)[:,None]*.8;Z=Z+hem*.012;G.set(Z,X)
LIE=rot((1,0,0),-90)
def lie(h,expr={},rots={},**k):
    """משכיב את הדמות על הגב, גב הראש על הכרית. מחזיר היסט"""
    R=dict(rots);R['root']=LIE@R.get('root',np.eye(3));h.pose(expr,R,**k)
def place(h,z=None,y=None,x=0,ref=None):
    """הזזה גלובלית של כל חלקי הדמות (אובייקטים) כך שהנקודה הנמוכה תשב על המזרן"""
    P=B(h.v);d=np.array([x,0 if y is None else y,0 if z is None else z]);h.off=d
    for o in list(h.objs.values()):o.location=d
    from mathutils import Matrix
    for o in h.eye+[h.objs2[k] for k in('hair',) if k in h.objs2]: o.matrix_world=Matrix.Translation(d)@o.matrix_world
    h.objs2['brow'].location=d;return d

def W(h,p): return B(p)+h.off
def arrow(pts,w,m,head=2.4,th=.25,n=40):
    """חץ זוהר לאורך עקומה (נקודות בלנדר). מחזיר אובייקט; up=כיוון המצלמה"""
    from organs import spline
    P=spline(np.asarray(pts,float),n);return P
class Arrow:
    def __init__(s,pts,w,col=(.0,.42,.95),emit=.75,n=36,face=(0,-1,0)):
        from organs import spline
        s.P=spline(np.asarray(pts,float),n);s.w=w;s.n=n;s.face=np.asarray(face,float);m=mat('arrow',col,.4,emit=emit);F=[]
        nv=4;k=n+3
        for i in range(k-1):
            for j in range(4):F.append((i*4+j,i*4+(j+1)%4,i*4+4+(j+1)%4,i*4+4+j))
        F+= [(3,2,1,0),(k*4-4,k*4-3,k*4-2,k*4-1)];me=bpy.data.meshes.new('arrow');me.from_pydata([(0,0,0)]*(k*4),[],F);me.materials.append(m);s.o=bpy.data.objects.new('arrow',me);bpy.context.collection.objects.link(s.o);s.k=k
    def set(s,a,b=0.,sc=1.):
        """a: כמה מהחץ צויר (0-1); b: זנב"""
        s.o.hide_render=bool(a<=b+.03)
        if s.o.hide_render:return
        u=np.linspace(b,a,s.n)*(s.n-1);i=np.clip(u.astype(int),0,s.n-2);P=s.P[i]+(s.P[i+1]-s.P[i])*(u-i)[:,None];T=nz(np.gradient(P,axis=0));w=s.w*sc;tip=T[-1];hl=w*2.6
        Q=np.concatenate([P,P[-1:],(P[-1]+tip*hl*.5)[None],(P[-1]+tip*hl)[None]]);TT=np.concatenate([T,np.repeat(tip[None],3,0)]);hw=np.concatenate([np.full(s.n,w*.5)*np.clip(np.linspace(0,1,s.n)*6+.35,0,1),[w*1.25,w*.62,w*.02]]);S=nz(np.cross(TT,s.face));N=nz(np.cross(S,TT));th=w*.16
        V=np.stack([Q+S*hw[:,None]+N*th,Q-S*hw[:,None]+N*th,Q-S*hw[:,None]-N*th,Q+S*hw[:,None]-N*th],1).reshape(-1,3);s.o.data.vertices.foreach_set('co',V.astype(np.float32).ravel());s.o.data.update()
