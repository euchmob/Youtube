"""דמות ברמה גבוהה: צורה מוקצנת, עיניים פרוצדורליות, שיער/גבות/זיפים משערות אמיתיות, חולצה ומכנסיים קצרים בצבע חזק."""
import sys;sys.path.insert(0,'.')
from common import *
from char import *
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def both(d): 
    o={}
    for k,w in d.items():
        if k[0]=='*': o[k[1:].replace('/','/l-',1)]=w;o[k[1:].replace('/','/r-',1)]=w
        else: o[k]=w
    return o
SHAPE=both({'macrodetails/caucasian-male-young':.8,'macrodetails/caucasian-male-old':.2,'macrodetails/universal-male-young-averagemuscle-averageweight':.75,'macrodetails/universal-male-old-averagemuscle-averageweight':.25,
 'macrodetails/height/male-young-averagemuscle-averageweight-maxheight':.2,'*eyes/eye-scale-incr':.75,'*eyes/eye-bag-incr':.35,'nose/nose-scale-horiz-incr':.35,'nose/nose-hump-incr':.25,'nose/nose-scale-depth-incr':.35,'nose/nose-point-width-incr':.4,
 '*ears/ear-wing-incr':.5,'*ears/ear-scale-incr':.35,'chin/chin-width-incr':.45,'chin/chin-prominent-incr':.3,'chin/chin-bones-incr':.4,'chin/chin-height-incr':.2,'head/head-rectangular':.35,'*cheek/cheek-bones-incr':.35,'*cheek/cheek-inner-decr':.3,
 'mouth/mouth-scale-horiz-incr':.4,'mouth/mouth-lowerlip-volume-incr':.25,'neck/neck-scale-horiz-decr':.15,'head/head-scale-vert-incr':.15,'*armslegs/lowerleg-muscle-incr':.7,'eyebrows/eyebrows-trans-up':.2})
def strands(name,P,r0,r1,mat):
    """P: (n,k,3) בקואורדינטות בלנדר"""
    n,k=P.shape[:2];cu=bpy.data.hair_curves.new(name);cu.add_curves([k]*n);cu.attributes['position'].data.foreach_set('vector',P.astype(np.float32).ravel())
    ra=cu.attributes.get('radius') or cu.attributes.new('radius','FLOAT','POINT');s=np.linspace(0,1,k)
    ra.data.foreach_set('value',np.tile(r0*(1-s**2.2)+r1*s**2.2,n).astype(np.float32));cu.materials.append(mat)
    o=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(o);return o
def hairmat(name,col,mel=None,rough=.42,var=.35):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;n=t.nodes;L=t.links;n.remove(n['Principled BSDF'])
    h=n.new('ShaderNodeBsdfHairPrincipled');h.inputs['Roughness'].default_value=rough;h.inputs['Radial Roughness'].default_value=.6;h.inputs['IOR'].default_value=1.4
    for k in('Random Color','Random Roughness'):
        if k in h.inputs:h.inputs[k].default_value=.2
    hi=n.new('ShaderNodeHairInfo');r=n.new('ShaderNodeValToRGB');c=np.array(col);r.color_ramp.elements[0].color=(*(c*(1-var)),1);r.color_ramp.elements[1].color=(*np.minimum(1,c*(1+var*1.6)),1);L.new(hi.outputs['Random'],r.inputs[0]);L.new(r.outputs[0],h.inputs['Color']);L.new(h.outputs[0],n['Material Output'].inputs[0]);return m
class Hero(Human):
    HC=(.085,.032,.012)
    def __init__(s,shirt=(.42,.06,.62),shorts=(.05,.16,.42),shape=SHAPE,skin='skin_young_caucasian_male_bare.jpg',cloth=True,seed=3,nh=34000,cut=-2.35,eye=(.10,.28,.52),hairs=True,logo=True):
        s.haslogo=logo;s.sh,s.so,s.cut,s.eyecol=shirt,shorts,cut,eye
        super().__init__(shape,outfit='male_casualsuit06' if cloth else None,hair='short02',skin=skin,brow='eyebrow010')
        for k in('hair','eyes','brow'): bpy.data.objects.remove(s.objs.pop(k));
        if cloth:s.clothes()
        s.eyeballs();s.bulge=0.;s.gaze=(0,0);s.nbrow()
        if hairs:s.hair(nh,seed)
    def fit(s,nm,v):
        q=super().fit(nm,v)
        if nm=='outfit' and hasattr(s,'hem'):q[s.hem[0],1]+=s.hem[1]
        return q
    # ---- חומרים
    def skinmat(s,f):
        m,t,b=s.nodes('skin');n=t.nodes;L=t.links;i=n.new('ShaderNodeTexImage');i.image=img(f)
        hs=n.new('ShaderNodeHueSaturation');hs.inputs['Saturation'].default_value=1.12;hs.inputs['Value'].default_value=.97;L.new(i.outputs[0],hs.inputs['Color'])
        tc=n.new('ShaderNodeTexCoord');no=n.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=16;no.inputs['Detail'].default_value=3;L.new(tc.outputs['UV'],no.inputs[0])
        bl=n.new('ShaderNodeMix');bl.data_type='RGBA';bl.blend_type='MULTIPLY';bl.inputs[0].default_value=.22;r=n.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.35;r.color_ramp.elements[1].position=.65;r.color_ramp.elements[0].color=(1,.62,.55,1);L.new(no.outputs[0],r.inputs[0]);L.new(hs.outputs[0],bl.inputs[6]);L.new(r.outputs[0],bl.inputs[7])
        # נמשים
        vo=n.new('ShaderNodeTexVoronoi');vo.inputs['Scale'].default_value=170;L.new(tc.outputs['UV'],vo.inputs[0]);fr=n.new('ShaderNodeValToRGB');fr.color_ramp.elements[0].color=(.55,.55,.55,1);fr.color_ramp.elements[1].color=(0,0,0,1);fr.color_ramp.elements[1].position=.22
        L.new(vo.outputs['Distance'],fr.inputs[0]);n2=n.new('ShaderNodeTexNoise');n2.inputs['Scale'].default_value=40;L.new(tc.outputs['UV'],n2.inputs[0]);mu=n.new('ShaderNodeMath');mu.operation='MULTIPLY';mr=n.new('ShaderNodeMapRange');mr.inputs[1].default_value=.52;mr.inputs[2].default_value=.66;L.new(n2.outputs[0],mr.inputs[0]);L.new(fr.outputs[0],mu.inputs[0]);L.new(mr.outputs[0],mu.inputs[1])
        f2=n.new('ShaderNodeMix');f2.data_type='RGBA';f2.inputs[7].default_value=(.22,.075,.035,1);L.new(mu.outputs[0],f2.inputs[0]);L.new(bl.outputs[2],f2.inputs[6])
        # אודם (כאב / מאמץ) דרך attribute
        at=n.new('ShaderNodeAttribute');at.attribute_name='flush';f3=n.new('ShaderNodeMix');f3.data_type='RGBA';f3.blend_type='MULTIPLY';f3.inputs[7].default_value=(1,.38,.32,1);L.new(at.outputs['Fac'],f3.inputs[0]);L.new(f2.outputs[2],f3.inputs[6]);s.skincol=f3;a4=n.new('ShaderNodeAttribute');a4.attribute_name='scalp';f4=n.new('ShaderNodeMix');f4.data_type='RGBA';f4.inputs[7].default_value=(*(np.array(s.HC)*.55),1);L.new(a4.outputs['Fac'],f4.inputs[0]);L.new(f3.outputs[2],f4.inputs[6]);f3=f4
        L.new(f3.outputs[2],b.inputs['Base Color'])
        po=n.new('ShaderNodeTexVoronoi');po.inputs['Scale'].default_value=620;L.new(tc.outputs['UV'],po.inputs[0]);n3=n.new('ShaderNodeTexNoise');n3.inputs['Scale'].default_value=260;n3.inputs['Detail'].default_value=2;L.new(tc.outputs['UV'],n3.inputs[0]);ad=n.new('ShaderNodeMath');ad.operation='ADD';L.new(po.outputs['Distance'],ad.inputs[0]);L.new(n3.outputs[0],ad.inputs[1])
        bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.22;bp.inputs['Distance'].default_value=.0006;L.new(ad.outputs[0],bp.inputs['Height']);L.new(bp.outputs[0],b.inputs['Normal'])
        rr=n.new('ShaderNodeMapRange');rr.inputs[3].default_value=.36;rr.inputs[4].default_value=.56;L.new(no.outputs[0],rr.inputs[0]);L.new(rr.outputs[0],b.inputs['Roughness'])
        b.inputs['Subsurface Weight'].default_value=.35;b.inputs['Subsurface Radius'].default_value=(1,.28,.13);b.inputs['Subsurface Scale'].default_value=.009;b.inputs['Specular IOR Level'].default_value=.45;s.skinm=m;return m
    def cloth(s,name,col,sheen=.25,weave=900,nrm='outfit_male_casualsuit06_normal.jpg',ns=1.6):
        m,t,b=s.nodes(name);n=t.nodes;L=t.links;b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=.82;b.inputs['Sheen Weight'].default_value=sheen;b.inputs['Sheen Roughness'].default_value=.4;b.inputs['Specular IOR Level'].default_value=.25
        tc=n.new('ShaderNodeTexCoord');w=n.new('ShaderNodeTexNoise');w.inputs['Scale'].default_value=weave;L.new(tc.outputs['UV'],w.inputs[0]);bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.25;bp.inputs['Distance'].default_value=.0008;L.new(w.outputs[0],bp.inputs['Height'])
        if nrm:
            j=n.new('ShaderNodeTexImage');j.image=img(nrm,True);k=n.new('ShaderNodeNormalMap');k.inputs[0].default_value=ns;L.new(j.outputs[0],k.inputs[1]);L.new(k.outputs[0],bp.inputs['Normal'])
        L.new(bp.outputs[0],b.inputs['Normal']);return m
    def logo(s,m):
        from PIL import Image,ImageDraw,ImageFont;W=Image.new('L',(512,512),0);d=ImageDraw.Draw(W);f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',118)
        for i,x in enumerate(('BEHIND','THE','FRAME')):d.text((14,60+i*128),x,font=f,fill=255)
        p='/tmp/claude-0/s/556634776287/scratchpad/work/logo.png';W.save(p);t=m.node_tree;n=t.nodes;L=t.links;b=n['Principled BSDF'];tc=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeMapping');mp.vector_type='TEXTURE';mp.inputs['Location'].default_value=(.176,.815,0);mp.inputs['Scale'].default_value=(.066,.066,1);L.new(tc.outputs['UV'],mp.inputs[0]);i=n.new('ShaderNodeTexImage');i.image=bpy.data.images.load(p,check_existing=True);i.extension='CLIP';L.new(mp.outputs[0],i.inputs[0])
        x=n.new('ShaderNodeMix');x.data_type='RGBA';x.inputs[6].default_value=b.inputs['Base Color'].default_value;x.inputs[7].default_value=(.92,.92,.92,1);L.new(i.outputs[0],x.inputs[0]);L.new(x.outputs[2],b.inputs['Base Color']);return m
    # ---- בגדים: החולצה מהחבילה, והג'ינס נחתך למכנסיים קצרים
    def clothes(s):
        m,a,mat=s.px['outfit'];v=s.fit('outfit',s.rest);F=a['faceVerts'].reshape(-1,4);U=a['faceUVs'].reshape(-1,4);n=len(v)
        e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]]]);cc=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)))[1]
        ids=np.unique(cc);my={i:v[cc==i][:,1].mean() for i in ids};fc=cc[F[:,0]];top=np.array([my[c]>1.0 for c in fc]);keep=top|(v[F][:,:,1].min(1)>s.cut)
        F,U,top=F[keep],U[keep],top[keep];o=s.objs.pop('outfit');bpy.data.objects.remove(o)
        s.mk('outfit',v,np.full(len(F),4),F.ravel(),U.ravel(),a['uvs'],(s.logo if s.haslogo else (lambda m:m))(s.cloth('shirt',s.sh,ns=3.2)));o=s.objs['outfit'];o.data.materials.append(s.cloth('shorts',s.so,weave=700,ns=1.2));o.data.polygons.foreach_set('material_index',(~top).astype(np.int32))
        o.modifiers['s'].levels=o.modifiers['s'].render_levels=2
        for nm,sc,st in(('w1',.10,.011),('w2',.045,.0045)):
            tx=bpy.data.textures.new(nm,'CLOUDS');tx.noise_scale=sc;tx.noise_depth=1;d=o.modifiers.new(nm,'DISPLACE');d.texture=tx;d.texture_coords='UV';d.uv_layer='uv';d.strength=st*1.5;d.mid_level=.5
        q=o.modifiers.new('so','SOLIDIFY');q.thickness=.004;q.offset=0
        # שפת המכנסיים: יישור קודקודי השפה לקו אחד
        E=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]),1);uE,ct=np.unique(E,axis=0,return_counts=True);bd=np.unique(uE[ct==1]);hm=bd[(v[bd,1]<s.cut+.8)&(v[bd,1]>s.cut-.6)];s.hem=(hm,(s.cut+.05)-v[hm,1])
        # עור: מסתירים רק מה שמתחת לבגד
        h=np.zeros(len(s.base),bool);h[a['deleteVerts']]=True;h&=(s.rest[:,1]>s.cut+1.1);fv=s.a['faceVerts'].reshape(-1,4);fu=s.a['faceUVs'].reshape(-1,4);k=~h[fv].all(1)
        old=s.objs.pop('skin');mt=old.data.materials[0];bpy.data.objects.remove(old);s.mk('skin',s.rest,np.full(k.sum(),4),fv[k].ravel(),fu[k].ravel(),s.a['uvs'],mt)
    # ---- עיניים
    def eyeballs(s):
        e=s.fit('eyes',s.rest);k=len(e)//2;s.ec=[];s.er=[]
        for x in(e[:k],e[k:]):   # התאמת כדור (מתעלם מהקרנית)
            w=np.ones(len(x))
            for _ in range(12):
                A_=np.c_[2*x,np.ones(len(x))]*w[:,None];q=np.linalg.lstsq(A_,(x**2).sum(1)*w,rcond=None)[0];c=q[:3];rr=np.sqrt(q[3]+c@c);e_=np.abs(np.linalg.norm(x-c,axis=1)-rr);w=1/(1+(e_/.004)**2)
            s.ec.append(c);s.er.append(rr)
        print('eye',s.ec,s.er)
        m,t,b=s.nodes('eyeball');n=t.nodes;L=t.links;tc=n.new('ShaderNodeTexCoord');sp=n.new('ShaderNodeSeparateXYZ');L.new(tc.outputs['Object'],sp.inputs[0])
        # זווית מהאישון: r=sqrt(x^2+z^2) (כדור יחידה, חזית = -y)
        vm=n.new('ShaderNodeVectorMath');vm.operation='MULTIPLY';vm.inputs[1].default_value=(1,0,1);L.new(tc.outputs['Object'],vm.inputs[0]);ln=n.new('ShaderNodeVectorMath');ln.operation='LENGTH';L.new(vm.outputs[0],ln.inputs[0]);rad=ln.outputs['Value']
        an=n.new('ShaderNodeMath');an.operation='ARCTAN2';L.new(sp.outputs[2],an.inputs[0]);L.new(sp.outputs[0],an.inputs[1]);cb=n.new('ShaderNodeCombineXYZ');mm=n.new('ShaderNodeMath');mm.operation='MULTIPLY';mm.inputs[1].default_value=9;L.new(an.outputs[0],mm.inputs[0]);L.new(mm.outputs[0],cb.inputs[0]);L.new(rad,cb.inputs[1])
        no=n.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=2.2;no.inputs['Detail'].default_value=3;L.new(cb.outputs[0],no.inputs[0])
        ir=n.new('ShaderNodeValToRGB');c=np.array(s.eyecol);E=ir.color_ramp.elements;E[0].position=.36;E[0].color=(*(c*.35),1);E[1].position=.66;E[1].color=(*np.minimum(1,c*2.3+.05),1);L.new(no.outputs[0],ir.inputs[0])
        ring=n.new('ShaderNodeValToRGB');E=ring.color_ramp.elements;E[0].position=0;E[0].color=(0,0,0,1);E[1].position=1;E[1].color=(0,0,0,1)
        for p,g in((.20,0),(.22,1.0),(.31,1.15),(.47,.8),(.535,.10),(.56,.05)):x=E.new(p);x.color=(g,g,g,1)
        L.new(rad,ring.inputs[0]);mx=n.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;L.new(ir.outputs[0],mx.inputs[6]);L.new(ring.outputs[0],mx.inputs[7])
        # לובן עם ורידים
        nv=n.new('ShaderNodeTexNoise');nv.inputs['Scale'].default_value=5;L.new(tc.outputs['Object'],nv.inputs[0]);vv=n.new('ShaderNodeVectorMath');vv.operation='ADD';sc=n.new('ShaderNodeVectorMath');sc.operation='SCALE';sc.inputs[3].default_value=.35;L.new(nv.outputs[1],sc.inputs[0]);L.new(tc.outputs['Object'],vv.inputs[0]);L.new(sc.outputs[0],vv.inputs[1])
        vo=n.new('ShaderNodeTexVoronoi');vo.feature='DISTANCE_TO_EDGE';vo.inputs['Scale'].default_value=5.5;L.new(vv.outputs[0],vo.inputs[0]);vr=n.new('ShaderNodeValToRGB');vr.color_ramp.elements[0].color=(1,1,1,1);vr.color_ramp.elements[1].color=(0,0,0,1);vr.color_ramp.elements[1].position=.030;L.new(vo.outputs[0],vr.inputs[0])
        ve=n.new('ShaderNodeMath');ve.operation='MULTIPLY';mr=n.new('ShaderNodeMapRange');mr.inputs[1].default_value=.55;mr.inputs[2].default_value=1.0;L.new(rad,mr.inputs[0]);L.new(mr.outputs[0],ve.inputs[0]);L.new(vr.outputs[0],ve.inputs[1]);v2=n.new('ShaderNodeMath');v2.operation='MULTIPLY';v2.inputs[1].default_value=.45;L.new(ve.outputs[0],v2.inputs[0]);s.veins=v2.inputs[1]
        wh=n.new('ShaderNodeMix');wh.data_type='RGBA';wh.inputs[6].default_value=(.84,.80,.77,1);wh.inputs[7].default_value=(.62,.09,.07,1);L.new(v2.outputs[0],wh.inputs[0])
        se=n.new('ShaderNodeMapRange');se.inputs[1].default_value=.535;se.inputs[2].default_value=.585;se.interpolation_type='SMOOTHSTEP';L.new(rad,se.inputs[0]);fi=n.new('ShaderNodeMix');fi.data_type='RGBA';L.new(se.outputs[0],fi.inputs[0]);L.new(mx.outputs[2],fi.inputs[6]);L.new(wh.outputs[2],fi.inputs[7])
        L.new(fi.outputs[2],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.35;b.inputs['Coat Weight'].default_value=1;b.inputs['Coat Roughness'].default_value=.01;b.inputs['Coat IOR'].default_value=1.45;b.inputs['Specular IOR Level'].default_value=.3
        s.eye=[]
        for i in(0,1):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=48,radius=1);o=bpy.context.object;bpy.ops.object.shade_smooth();o.data.materials.append(m);co=np.array([v.co[:] for v in o.data.vertices]);r=np.hypot(co[:,0],co[:,2]);f=co[:,1]<0;co[f,1]-=.075*np.exp(-(r[f]/.44)**4);o.data.vertices.foreach_set('co',co.astype(np.float32).ravel());s.eye.append(o)
    # ---- שיער
    def headframe(s): i=s.bi['head'];return s.G[i]
    def hair(s,n,seed):
        rng=np.random.default_rng(seed);V=s.rest;F=s.a['faceVerts'].reshape(-1,4);eyeY=s.ec[0][1];top=V[:,1].max();C=np.array([0,eyeY+.18,.30]);c=V[F].mean(1);N=nz(np.cross(V[F[:,2]]-V[F[:,0]],V[F[:,3]]-V[F[:,1]]))
        sg=np.sign(np.einsum('ij,ij->i',N,c-C).mean());N*=1 if sg>=0 else -1
        q=c-C;az=np.degrees(np.arctan2(np.abs(q[:,0]),q[:,2]));lim=np.interp(az,[0,22,42,58,72,84,96,108,125,150,180],[.60,.62,.60,.42,.12,-.10,.30,.16,-.28,-.62,-.70])+eyeY
        ear=(np.abs(c[:,0])>.80)&(c[:,1]<eyeY+.18)&(c[:,2]<.75)&(c[:,2]>-.15);R0=s.a['regions']
        area=.5*np.linalg.norm(np.cross(V[F[:,2]]-V[F[:,0]],V[F[:,3]]-V[F[:,1]]),axis=1);soft=np.clip((c[:,1]-lim)/.10+.5,0,1);out=np.linalg.norm(q,axis=1)>.7
        w=area*soft*(~ear)*out*(c[:,1]>eyeY-1.35);w/=w.sum();f=rng.choice(len(F),n,p=w);u,vv=rng.random(n),rng.random(n);P=V[F[f]]
        r=(P[:,0]*((1-u)*(1-vv))[:,None]+P[:,1]*(u*(1-vv))[:,None]+P[:,2]*(u*vv)[:,None]+P[:,3]*((1-u)*vv)[:,None]);nr=nz(r-C)
        s.hroots=r;vm=np.zeros(len(V));vc=np.zeros(len(V))
        for i in range(4):np.add.at(vm,F[:,i],np.where(ear|(c[:,1]<eyeY-1.35)|~out,0,soft));np.add.at(vc,F[:,i],1)
        s.objs['skin'].data.attributes.new('scalp','FLOAT','POINT').data.foreach_set('value',(vm/np.maximum(vc,1)*.85).astype(np.float32));cr=np.array([.10,top,-.05]);up=(r[:,1]-eyeY);az=np.degrees(np.arctan2(np.abs(r[:,0]-C[0]),r[:,2]-C[2]))
        d=-(nz(cr-r)-np.einsum('ij,ij->i',nz(cr-r),nr)[:,None]*nr);d=nz(d);topw=np.clip((up-.45)/.45,0,1);front=np.clip(1-az/70,0,1)
        d=nz(d+topw[:,None]*np.array([.55,0,.35])+front[:,None]*topw[:,None]*np.array([.55,.95,.25]))
        whorl=np.exp(-(np.linalg.norm(r-cr,axis=1)/.38)**2);d=nz(d+whorl[:,None]*np.array([1.4,0,.9]))
        # גושים (clumps): כל שערה שייכת למדריך
        ng=520;gi=rng.choice(n,ng,replace=False);T=cKDTree(r[gi]);_,ci=T.query(r+rng.normal(0,.018,r.shape));noise=rng.normal(size=(ng,3));gl=rng.normal(size=ng)
        d=nz(d+.42*noise[ci]*(.35+.65*topw[:,None]));L=(.16+.40*topw+.10*front*topw)*(1+.20*gl[ci].clip(-1.6,1.3))*rng.uniform(.72,1.08,n);lift=np.clip(.45+.45*topw+.26*gl[(ci*7+3)%ng],.10,.95)*(.45+.55*topw)*(1-.45*whorl)+.45*front*(1-topw)
        K=9;Pt=np.zeros((n,K,3));Pt[:,0]=r-nr*.012;x=r.copy();g=np.array([0,-1.,0]);st=L/(K-1)
        for k in range(1,K):
            z=k/(K-1);a=lift*(1-1.35*z);dr=nz(d*np.cos(a)[:,None]+nr*np.sin(a)[:,None]+g*(.30*z*(1-.4*topw))[:,None]);x=x+dr*st[:,None];Pt[:,k]=x
        z=np.linspace(0,1,K);cl=.72*z**1.4;Gp=Pt[gi][ci];loc=Pt-Gp;Pt=Gp+loc*(1-cl)[None,:,None]
        wv=rng.normal(size=(n,3));ph=rng.uniform(0,6.28,n);Pt+=(np.sin(z[None]*5+ph[:,None])*z[None]*.016)[...,None]*wv[:,None]
        ti=cKDTree(V[V[:,1]>eyeY-1.7]);vn=s.vnorm(V)[V[:,1]>eyeY-1.7];vv2=V[V[:,1]>eyeY-1.7];q=Pt[:,1:].reshape(-1,3);_,j=ti.query(q);h=np.einsum('ij,ij->i',q-vv2[j],vn[j]);mn=np.tile(np.linspace(.012,.05,K-1),n);q+=np.maximum(0,mn-h)[:,None]*vn[j];Pt[:,1:]=q.reshape(n,K-1,3)
        s.hP=Pt;s.objs2=getattr(s,'objs2',{});s.objs2['hair']=strands('hair',B(Pt),.00012,.00006,hairmat('hair',s.HC))
    def vnorm(s,V):
        F=s.a['faceVerts'].reshape(-1,4);fn=np.cross(V[F[:,2]]-V[F[:,0]],V[F[:,3]]-V[F[:,1]]);o=np.zeros_like(V)
        for i in range(4):np.add.at(o,F[:,i],fn)
        o=nz(o);i=np.argmax(V[:,1]);return o if o[i,1]>0 else -o
    def nbrow(s):
        """גבות: 420 שערות לכל גבה, עוגנים על קודקודי העור כדי שינועו עם ההבעה"""
        rng=np.random.default_rng(5);V=s.rest;b=s.fit('brow',V);R=[];D=[];a=s.px['brow'][1]
        ey=s.ec[0]
        for sd in(1,-1):
            n=780;u=rng.random(n)**.9;h=rng.normal(0,.5,n).clip(-1,1)
            x=.110+.385*u;y=ey[1]+.215+.075*np.sin(np.pi*np.clip(u*.92+.08,0,1)**1.25)-.075*np.clip(u-.62,0,1)*2.2+h*(.062-.042*u);R.append(np.stack([sd*x,y,np.full(n,3.)],1));D.append(np.stack([sd*(.45+.35*u),.95-1.55*u+h*-.5*u,np.zeros(n)],1))
        R=np.concatenate(R);D=nz(np.concatenate(D)+rng.normal(0,.13,(len(R),3))*[1,1,0])
        F=s.a['faceVerts'].reshape(-1,4);c=V[F].mean(1);ok=np.where((c[:,2]>1.0)&(np.abs(c[:,1]-ey[1]-.25)<.45)&(np.abs(c[:,0])<1.0))[0];from mathutils.bvhtree import BVHTree
        bv=BVHTree.FromPolygons(V.tolist(),F[ok].tolist());hit=[bv.ray_cast(Vector(r),Vector((0,0,-1))) for r in R];g=[i for i,x in enumerate(hit) if x[0] is not None];P=np.array([hit[i][0][:] for i in g]);D=D[g]
        # משקלי IDW ל-3 הקודקודים הקרובים (הגבה נעה עם העור)
        T=cKDTree(V[np.unique(F[ok])]);uq=np.unique(F[ok]);dd,ix=T.query(P,4);w=1/(dd+.004);s.bw=(w/w.sum(1,keepdims=True),uq[ix]);nr=s.vnorm(V)[uq[ix[:,0]]]
        L=rng.uniform(.075,.125,len(P));K=5;z=np.linspace(0,1,K);Pt=P[:,None]+(D[:,None]*z[None,:,None]*.97+nr[:,None]*(.035*np.sin(z*2.2)+.006)[None,:,None]/.1*L[:,None,None]*1.0)*L[:,None,None]*1.0;s.bP=Pt-np.einsum('ij,ijk->ik',s.bw[0],V[s.bw[1]])[:,None]
        s.objs2={'brow':strands('brow',B(Pt),.00016,.00004,hairmat('browm',tuple(np.array(s.HC)*.45)))}
    # ---- פוזה
    def pose(s,expr={},rots={},gaze=None,bulge=0.,flush=0.):
        if not hasattr(s,'inm'):
            fu=s.a['faceUVs'].reshape(-1,4);fv=s.a['faceVerts'].reshape(-1,4);U=s.a['uvs'].reshape(-1,2)[fu].mean(1);k=((U[:,0]<.165)&(abs(U[:,1]-.59)<.055))|((U[:,0]>.74)&(U[:,0]<.94)&(U[:,1]<.15));inn=np.unique(fv[k]);oth=np.unique(fv[~k]);s.inm=np.setdiff1d(inn,oth);s.inm=s.inm[(np.abs(s.rest[s.inm,0])<1.2)&(s.rest[s.inm,1]>7)];print('inner mouth',len(s.inm))
        op=expr.get('mouth-open',0);sv=s.rest
        if op>0: s.rest=s.rest.copy();s.rest[s.inm,0]*=1-.35*op
        super().pose(expr,rots);s.rest=sv
        if not hasattr(s,'eye'):return
        if gaze is not None:s.gaze=gaze
        from mathutils import Matrix
        for i,(o,b) in enumerate(zip(s.eye,('eye.L','eye.R'))):
            R,p=s.G[s.bi[b]];g=rot((0,1,0),s.gaze[0])@rot((1,0,0),-s.gaze[1]);c=R@(s.ec[i]+np.array([0,0,.02*bulge]))+p;Rm=R@g;M=np.eye(4);A2=np.array([[1,0,0],[0,0,-1],[0,1,0]],float);M[:3,:3]=(A2@Rm@A2.T)*s.er[i]*.1*(1+.10*bulge);M[:3,3]=B(c);o.matrix_world=Matrix(M.tolist())
        if 'hair' in s.objs2:
            R,p=s.headframe();M=np.eye(4);A2=np.array([[1,0,0],[0,0,-1],[0,1,0]],float);M[:3,:3]=A2@R@A2.T;M[:3,3]=B(p);s.objs2['hair'].matrix_world=Matrix(M.tolist())
        if hasattr(s,'bP'):
            v=s.rest.copy()
            for k,w in expr.items(): v+=w*s.delta('expression/units/caucasian/'+k)
            base=np.einsum('ij,ijk->ik',s.bw[0],s.v[s.bw[1]]);R,p=s.headframe();Pt=base[:,None]+s.bP@R.T;s.objs2['brow'].data.attributes['position'].data.foreach_set('vector',B(Pt).astype(np.float32).ravel());s.objs2['brow'].data.update_tag()
def EX(**k):
    """הבעות קצרות: open, jawdrop, wide(עיניים), shut, browup, browdown, browin, pull(שיניים), smile, frown, nose, squint"""
    M={'open':['mouth-open'],'wide':['eye-left-opened-up','eye-right-opened-up'],'shut':['eye-left-closure','eye-right-closure'],'squint':['eye-left-slit','eye-right-slit'],'browup':['eyebrows-left-up','eyebrows-right-up'],'browin':['eyebrows-left-inner-up','eyebrows-right-inner-up'],'browout':['eyebrows-left-extern-up','eyebrows-right-extern-up'],'browdown':['eyebrows-left-down','eyebrows-right-down'],
     'pull':['mouth-retraction'],'smile':['mouth-corner-puller'],'uplip':['mouth-upward-retraction'],'frown':['mouth-depression'],'nose':['nose-left-elevation','nose-right-elevation'],'neck':['neck-platysma'],'purse':['mouth-pursing'],'part':['mouth-parling'],'lift':['mouth-elevation'],'press':['mouth-compression'],'down':['mouth-depression-retraction'],'flare':['nose-left-dilatation','nose-right-dilatation']}
    o={}
    for a,w in k.items():
        for t in M[a]:o[t]=o.get(t,0)+w
    return o
def zworld(top=(.10,.42,.60),mid=(.25,.68,.86),amb=.55,cx=.5,cy=.62,rad=.55,glow=(.62,.90,1.0)):
    """רקע זאק: טורקיז אחיד עם הילה בהירה מאחורי הנושא"""
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;t=w.node_tree;n=t.nodes;L=t.links;o=n['World Output'];tc=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeVectorMath');mp.operation='SUBTRACT';mp.inputs[1].default_value=(cx,cy,0);L.new(tc.outputs['Window'],mp.inputs[0]);sc=n.new('ShaderNodeVectorMath');sc.operation='MULTIPLY';sc.inputs[1].default_value=(.5625/rad,1/rad,0);L.new(mp.outputs[0],sc.inputs[0]);le=n.new('ShaderNodeVectorMath');le.operation='LENGTH';L.new(sc.outputs[0],le.inputs[0])
    r=n.new('ShaderNodeValToRGB');r.color_ramp.interpolation='EASE';E=r.color_ramp.elements;E[0].color=(*glow,1);E[1].color=(*top,1);x=E.new(.45);x.color=(*mid,1);L.new(le.outputs['Value'],r.inputs[0]);b1=n.new('ShaderNodeBackground');L.new(r.outputs[0],b1.inputs[0]);b2=n['Background'];b2.inputs[0].default_value=(.70,.86,1,1);b2.inputs[1].default_value=amb;lp=n.new('ShaderNodeLightPath');mx=n.new('ShaderNodeMixShader');L.new(lp.outputs['Is Camera Ray'],mx.inputs[0]);L.new(b2.outputs[0],mx.inputs[1]);L.new(b1.outputs[0],mx.inputs[2]);L.new(mx.outputs[0],o.inputs[0]);return b2
