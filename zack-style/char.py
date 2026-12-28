"""דמות CC0 (MakeHuman דרך ara3d-data): צורה, הבעות, ופוזה עם skinning ב-numpy."""
import gzip,json,os,numpy as np,bpy
A='/tmp/claude-0/s/556634776287/scratchpad/pkg/ara3d-data/package/assets/'
def load(f):
    d=gzip.decompress(open(A+f,'rb').read());n=int.from_bytes(d[4:8],'little');h=json.loads(d[8:8+n]);base=8+n
    T={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Uint16Array':'<u2'}
    return h['meta'],{a['name']:np.frombuffer(d,T[a['type']],a['length'],base+a['offset']) for a in h['arrays']}
def rot(axis,deg):
    a=np.array(axis,float);a/=np.linalg.norm(a);t=np.radians(deg);K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]])
    return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def B(v): v=np.asarray(v,float)*.1;return np.stack([v[...,0],-v[...,2],v[...,1]],-1)
def img(n,nc=False):
    i=bpy.data.images.load(A+'textures/'+n,check_existing=True)
    if nc:i.colorspace_settings.name='Non-Color'
    return i
class Human:
    def __init__(s,shape,outfit='male_casualsuit01',hair='short04',brow='eyebrow008',skin='skin_middleage_caucasian_male_bare.jpg',eyes='eyes_brown.png',shoes=None):
        s.m,s.a=load('base.pack');s.tm,s.t=load('targets.pack');s.base=s.a['positions'].reshape(-1,3).astype(float)
        s.rest=s.base.copy()
        for k,w in shape.items(): s.rest+=w*s.delta(k)
        n=len(s.base);W=np.zeros((n,len(s.m['bones'])));o=s.a['wOff']
        rows=np.repeat(np.arange(n),np.diff(o));W[rows,s.a['wBone']]=s.a['wVal'];s.W=W/np.maximum(W.sum(1,keepdims=True),1e-9)
        s.bi={b['name']:i for i,b in enumerate(s.m['bones'])};s.objs={}
        J=lambda k:s.rest[s.m['joints'][k]].mean(0)
        s.head=np.array([J(b['head']) for b in s.m['bones']]);s.tail=np.array([J(b['tail']) for b in s.m['bones']])
        cat=json.load(open(A+'catalog.json'));s.px={}
        F=lambda c,i:next(x for x in cat[c] if x['id']==i)
        hide=np.zeros(n,bool)
        items=[('eyes','proxies/eyes_high-poly.pack',{'diffuse':eyes})]+[(c,x['file'],x['material']) for c,x in
          [('teeth',cat['teeth'][0]),('tongue',cat['tongue']),('brow',F('eyebrows',brow)),('lash',F('eyelashes','eyelashes01')),('hair',F('hair',hair))]+([('outfit',F('outfits',outfit))] if outfit else [])]
        for nm,f,mat in items:
            m,a=load(f);s.px[nm]=(m,a,mat);hide[a['deleteVerts']]=True
        fv=s.a['faceVerts'].reshape(-1,4);fu=s.a['faceUVs'].reshape(-1,4)
        keep=~hide[fv].all(1);s.mk('skin',s.rest,np.full(keep.sum(),4),fv[keep].ravel(),fu[keep].ravel(),s.a['uvs'],s.skinmat(skin))
        s.pw={}
        for nm,(m,a,mat) in s.px.items():
            r=a['refs'].reshape(-1,3);w=a['weights'].reshape(-1,3);s.pw[nm]=np.einsum('ij,ijk->ik',w,s.W[r])
            s.mk(nm,s.fit(nm,s.rest),a['faceSizes'],a['faceVerts'],a['faceUVs'],a['uvs'],s.mat(nm,mat))
    def delta(s,k):
        s.dc=getattr(s,'dc',{})
        if k not in s.dc:s.dc[k]=s._d(k)
        return s.dc[k]
    def _d(s,k):
        # אינדקסים וערכים מקודדים כהפרשים (delta encoding) -> cumsum
        o,c,sc=s.tm['targets'][k];q=slice(o,o+c);t=s.t;d=np.zeros_like(s.base)
        g=lambda a:np.cumsum((t[a+'lo'][q].astype(np.uint16)|(t[a+'hi'][q].astype(np.uint16)<<8)).astype(np.int16).astype(int))*sc
        d[np.cumsum(t['idx'][q].astype(int))]=np.stack([g('x'),g('y'),g('z')],1);return d
    def fit(s,nm,v):
        m,a,_=s.px[nm];r=a['refs'].reshape(-1,3);w=a['weights'].reshape(-1,3);off=a['offsets'].reshape(-1,3)
        sc=np.array([abs(v[p,i]-v[q,i])/d for i,(p,q,d) in enumerate(m['scale'])])
        return np.einsum('ij,ijk->ik',w,v[r])+off*sc
    def mk(s,nm,v,sz,fv,fu,uv,mat):
        me=bpy.data.meshes.new(nm);st=np.concatenate([[0],np.cumsum(sz.astype(int))])
        me.from_pydata(B(v).tolist(),[],[fv[st[i]:st[i+1]].tolist() for i in range(len(sz))])
        l=me.uv_layers.new(name='uv');l.data.foreach_set('uv',uv.reshape(-1,2)[fu].astype(np.float32).ravel())
        me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.materials.append(mat)
        o=bpy.data.objects.new(nm,me);bpy.context.collection.objects.link(o);s.objs[nm]=o
        if nm in('skin','outfit'):
            q=o.modifiers.new('s','SUBSURF');q.levels=q.render_levels=1
    def nodes(s,nm):
        m=bpy.data.materials.new(nm);m.use_nodes=True;return m,m.node_tree,m.node_tree.nodes['Principled BSDF']
    def skinmat(s,f):
        m,t,b=s.nodes('skin');i=t.nodes.new('ShaderNodeTexImage');i.image=img(f);t.links.new(i.outputs[0],b.inputs['Base Color'])
        b.inputs['Roughness'].default_value=.45;b.inputs['Subsurface Weight'].default_value=.25;b.inputs['Subsurface Radius'].default_value=(1,.3,.15);b.inputs['Subsurface Scale'].default_value=.012;b.inputs['Specular IOR Level'].default_value=.4;return m
    def mat(s,nm,d):
        m,t,b=s.nodes(nm);i=t.nodes.new('ShaderNodeTexImage');i.image=img(d['diffuse']);b.inputs['Roughness'].default_value=.08 if nm=='eyes' else .7
        t.links.new(i.outputs[0],b.inputs['Base Color'])
        if nm in('brow','lash','hair','teeth','eyes'):t.links.new(i.outputs[1],b.inputs['Alpha'])
        if d.get('normal'):
            j=t.nodes.new('ShaderNodeTexImage');j.image=img(d['normal'],True);k=t.nodes.new('ShaderNodeNormalMap');t.links.new(j.outputs[0],k.inputs[1]);t.links.new(k.outputs[0],b.inputs['Normal'])
        return m
    def pose(s,expr={},rots={}):
        """rots: עצם -> מטריצת סיבוב בצירי העולם של MakeHuman (x שמאל הדמות, y למעלה, z קדימה)."""
        v=s.rest.copy()
        for k,w in expr.items(): v+=w*s.delta('expression/units/caucasian/'+k)
        bs=s.m['bones'];G=[None]*len(bs)
        def g(i):
            if G[i] is None:
                b=bs[i];R0,p0=(np.eye(3),np.zeros(3)) if not b['parent'] else g(s.bi[b['parent']])
                R=rots.get(b['name'],np.eye(3));h=s.head[i];G[i]=(R0@R,R0@(h-R@h)+p0)
            return G[i]
        for i in range(len(bs)):g(i)
        R=np.array([x[0] for x in G]);P=np.array([x[1] for x in G]);s.G=G
        sk=lambda v,W:np.einsum('ij,ijk,ik->ik' if 0 else 'ij,jkl,il->ik',W,R,v)+W@P
        for nm,o in s.objs.items():
            q=sk(v,s.W) if nm=='skin' else sk(s.fit(nm,v),s.pw[nm])
            o.data.vertices.foreach_set('co',B(q).astype(np.float32).ravel());o.data.update()
        s.v=sk(v,s.W)
    def joint(s,b,end='tail'):
        i=s.bi[b];R,p=s.G[i];return B(R@(s.tail if end=='tail' else s.head)[i]+p)
MAN={'macrodetails/caucasian-male-young':.45,'macrodetails/caucasian-male-old':.55,'macrodetails/universal-male-young-averagemuscle-averageweight':.5,'macrodetails/universal-male-old-averagemuscle-averageweight':.5,'macrodetails/height/male-young-averagemuscle-averageweight-maxheight':.25}

def rv(v): v=np.asarray(v,float);n=np.linalg.norm(v);return np.eye(3) if n<1e-9 else rot(v,np.degrees(n))
import os
SG=float(os.environ.get('SG','-1'))
def curl(h,side,amt):
    """כיפוף אצבעות לכיוון כף היד. amt: {אצבע: (מעלות לכל פרק)}"""
    J=lambda b,e='head':(h.head if e=='head' else h.tail)[h.bi[b]];R={}
    f=J(f'finger3-1.{side}')-J(f'wrist.{side}');ac=J(f'finger5-1.{side}')-J(f'finger2-1.{side}');ax=ac/np.linalg.norm(ac)*(SG if side=='R' else -SG);th=f/np.linalg.norm(f)*(-SG if side=='R' else SG)
    for k,a in amt.items():
        for j,d in enumerate(a,1): R[f'finger{k}-{j}.{side}']=rot(ax*.55+th*.85 if k==1 else ax,d)
    return R
def reach(h,side,target,point,extra,up=None,elbow=None,seed=(0,0,0,90,0,0,0)):
    """פותר זווית כתף/מרפק/שורש כף היד כך שהצביטה (אגודל+אצבע) תגיע ל-target (צירי MakeHuman)."""
    from scipy.optimize import minimize
    B0=h.m['bones'];S=lambda b:b+'.'+side;hd=lambda b:h.head[h.bi[S(b)]];tl=lambda b:h.tail[h.bi[S(b)]]
    a=tl('lowerarm02')-hd('lowerarm01');fx=np.cross(a,[0,0,1.]);sg=1
    def rots(q):
        r=dict(extra);r[S('upperarm01')]=rv(q[:3]);r[S('lowerarm01')]=rot(fx,q[3]);r[S('lowerarm02')]=rot(a,q[4]);r[S('wrist')]=rot(fx,q[5])@rot(np.cross(a,fx),q[6]);return r
    names=['upperarm01','lowerarm01','lowerarm02','wrist'];
    def chain(q,pts):
        r=rots(q);M=[(np.eye(3),np.zeros(3))]
        i=h.bi[S('finger2-3')];ch=[]
        def G(i):
            b=B0[i];R0,p0=(np.eye(3),np.zeros(3)) if not b['parent'] else G(h.bi[b['parent']]);R=r.get(b['name'],np.eye(3));x=h.head[i];return R0@R,R0@(x-R@x)+p0
        return G
    def cost(q):
        G=chain(q,None);R,p=G(h.bi[S('finger2-3')]);tip=R@tl('finger2-3')+p;R,p=G(h.bi[S('finger1-3')]);th=R@tl('finger1-3')+p;R,p=G(h.bi[S('wrist')]);w=R@hd('wrist')+p;R,p=G(h.bi[S('lowerarm01')]);e=R@hd('lowerarm01')+p
        c=(tip+th)/2 if point=='pinch' else (R*0+np.eye(3))@tip
        if point=='palm':
            R,p=G(h.bi[S('wrist')]);c=R@h.head[h.bi[S('finger3-1')]]+p
        d=(c-w)/np.linalg.norm(c-w);k=20*np.sum((c-target)**2)+.02*np.sum(q[:3]**2)+2e-5*(q[4]**2+4*q[5]**2+4*q[6]**2)
        if up is not None:k-=1.0*d@np.asarray(up)
        if elbow is not None:k+=.3*np.sum((e-elbow)**2)
        return k+.01*max(0,-q[3])**2+.01*max(0,q[3]-145)**2
    r=minimize(cost,seed,method='Powell',options=dict(maxiter=12,xtol=1e-2,ftol=1e-4));print('reach',side,round(r.fun,2),r.x.round(2));return r.x,rots
def palmframe(h,side):
    """(מרכז כף היד, נורמל לכיוון שהאצבעות מתקפלות אליו, כיוון אצבעות) בתנוחת מנוחה"""
    J=lambda b,e='head':(h.head if e=='head' else h.tail)[h.bi[b+'.'+side]];f=J('finger3-1')-J('wrist');f/=np.linalg.norm(f);ac=J('finger5-1')-J('finger2-1');ax=ac/np.linalg.norm(ac)*(SG if side=='R' else -SG);n=np.cross(ax,f);return (J('wrist')*.35+J('finger3-1')*.65),n/np.linalg.norm(n),f
def grab(h,side,target,normal,fingers,extra,elbow=None,gap=.16,seeds=None):
    """פותר זרוע: כף היד ב-target, פונה ל-normal, האצבעות לכיוון fingers. מגבלות מפרק אמיתיות. מחזיר q בפורמט של armq"""
    from scipy.optimize import minimize
    B0=h.m['bones'];S=lambda b:b+'.'+side;a=h.tail[h.bi[S('lowerarm02')]]-h.head[h.bi[S('lowerarm01')]];fx=np.cross(a,[0,0,1.]);c0,n0,f0=palmframe(h,side);normal=np.asarray(normal,float)/np.linalg.norm(normal);fingers=np.asarray(fingers,float);fingers=fingers-fingers@normal*normal;fingers/=np.linalg.norm(fingers)
    base={}
    def G(i,r):
        b=B0[i];R0,p0=(np.eye(3),np.zeros(3)) if not b['parent'] else G(h.bi[b['parent']],r);R=r.get(b['name'],np.eye(3));x=h.head[i];return R0@R,R0@(x-R@x)+p0
    par=G(h.bi[B0[h.bi[S('upperarm01')]]['parent']],extra);ch=[S(x) for x in('upperarm01','upperarm02','lowerarm01','lowerarm02','wrist')]
    def fk(q):
        r=dict(extra);r[S('upperarm01')]=rv(q[:3]);r[S('lowerarm01')]=rot(fx,q[3]);r[S('lowerarm02')]=rot(a,q[4]);r[S('wrist')]=rot(fx,q[5])@rot(np.cross(a,fx),q[6]);R0,p0=par;el=None
        for b in ch:
            x=h.head[h.bi[b]];R=r.get(b,np.eye(3))
            if b==S('lowerarm01'):el=R0@x+p0
            R0,p0=R0@R,R0@(x-R@x)+p0
        return R0@c0+p0,R0@n0,R0@f0,el
    def cost(q):
        c,n,f,el=fk(q);k=25*np.sum((c-(target-normal*gap))**2)+2.2*(1-n@normal)+.8*(1-f@fingers)+.03*np.sum(q[:3]**2)
        for v,l,u,w in((q[3],0,142,.004),(q[4],-75,75,.003),(q[5],-45,55,.004),(q[6],-25,25,.006)):k+=w*(max(0,l-v)+max(0,v-u))**2
        if elbow is not None:k+=.10*np.sum((el-elbow)**2)
        return k
    best=None
    for s in(seeds or [(-1.1,0,0,60,0,0,0),(-.6,.5,.5,80,30,0,0),(-.6,-.5,-.5,80,-30,0,0),(-1.4,.6,-.3,30,0,0,0)]):
        r=minimize(cost,s,method='Powell',options=dict(maxiter=25,xtol=1e-3,ftol=1e-5))
        if best is None or r.fun<best.fun:best=r
    c,n,f,el=fk(best.x);print('c',c.round(2),'t',np.round(target-normal*gap,2),'par',par[1].round(2),'grab',side,'dist %.2f'%np.linalg.norm(c-(target-normal*gap)),'n %.2f f %.2f'%(n@normal,f@fingers),best.x.round(1));return best.x
