"""רגל חתוכה: עור עם עובי ושומן, ושרירים/גידים/עצב מתחתיו. הכול נבנה בתנוחת מנוחה ונצמד לשלד של הדמות."""
from hero import *
from mathutils.bvhtree import BVHTree
CACHE='/tmp/claude-0/s/556634776287/scratchpad/work/leg_%s.npz'
def new_mesh(name,V,F,mats,smooth=True):
    me=bpy.data.meshes.new(name);me.from_pydata([tuple(map(float,v)) for v in V],[],[list(map(int,f)) for f in F]);me.polygons.foreach_set('use_smooth',[smooth]*len(me.polygons))
    for m in(mats if isinstance(mats,(list,tuple)) else [mats]):me.materials.append(m)
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);return o
def applied(o):
    dg=bpy.context.evaluated_depsgraph_get();return bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)
class Leg:
    """side='L'. K=ברך, A=קרסול, b=אחורה, l=החוצה (לטרלי)"""
    def __init__(s,h,side='L'):
        s.h=h;s.sd=side;V=h.rest;J=lambda b,e='head':(h.head if e=='head' else h.tail)[h.bi[b+'.'+side]]
        s.K,s.A=J('lowerleg01'),J('foot');s.ax=nz(s.A-s.K);s.len=np.linalg.norm(s.A-s.K);sg=1 if side=='L' else -1
        b=np.array([0,0,-1.]);b-=b@s.ax*s.ax;s.b=nz(b);s.l=np.cross(s.ax,s.b);s.l*=np.sign(s.l[0]*sg)
        F=h.a['faceVerts'].reshape(-1,4);fu=h.a['faceUVs'].reshape(-1,4);sk=np.array([len(set(f)) for f in F]);reg=(V[F][:,:,1].max(1)<s.K[1]+2.6)&(np.sign(V[F][:,:,0].mean(1))==sg)&(sk>=3)
        # רק רשת העור עצמה (לא גאומטריית העזר)
        n=len(V);e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]);cc=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)))[1];body=cc[np.argmin(np.abs(V-(s.A+[0,0,.3])).sum(1))];big=np.bincount(cc).argmax();reg&=cc[F[:,0]]==big
        s.F,s.fu=F[reg],fu[reg];s.bv=BVHTree.FromPolygons(V.tolist(),F[cc[F[:,0]]==big].tolist())
        c=V[s.F].mean(1);nn=nz(np.cross(V[s.F[:,2]]-V[s.F[:,0]],V[s.F[:,3]]-V[s.F[:,1]]));s.out=np.sign(np.median(np.einsum('ij,ij->i',nn,c-(s.K+np.outer((c-s.K)@s.ax,s.ax)))))
        s.uq=np.unique(s.F);s.tree=cKDTree(V[s.uq]);s.parts=[]
    def P(s,t,b=0,l=0): t,b,l=np.broadcast_arrays(np.asarray(t,float),b,l);return s.K+np.multiply.outer(t*s.len,s.ax)+np.multiply.outer(b,s.b)+np.multiply.outer(l,s.l)
    def tbl(s,X): d=X-s.K;return d@s.ax/s.len,d@s.b,d@s.l
    def inset(s,X,dep):
        """דוחף נקודות פנימה כך שיהיו לפחות dep מתחת לעור"""
        X=X.copy()
        for i,x in enumerate(X):
            p,n,_,_=s.bv.find_nearest(Vector(x))
            if p is None: continue
            n=np.array(n)*s.out;p=np.array(p);dd=dep[i] if np.ndim(dep) else dep;h=(p-x)@n
            if h<dd:X[i]=p-n*dd
        return X
    def weights(s,X,k=6):
        d,i=s.tree.query(X,k);w=1/(d+.03)**2;w/=w.sum(1,keepdims=True);return np.einsum('ij,ijk->ik',w,s.h.W[s.uq[i]])
    # ---- עור חתוך (חיתוך מדויק של משולשים לאורך קו החלון + שפה בעובי העור)
    def skin(s,window,view,thick=.085,tag='a',plane=.10,lvl=3):
        """window(a)->נקודות (t,x); x לרוחב ביחס לכיוון המבט. view=(b,l) כיוון המצלמה"""
        f=CACHE%tag;h=s.h;V=h.rest;vd=nz(view[0]*s.b+view[1]*s.l);side=np.cross(s.ax,vd)
        if not os.path.exists(f):
            uq,inv=np.unique(s.F,return_inverse=True);o=new_mesh('tmp',V[uq],inv.reshape(-1,4),h.skinm);l=o.data.uv_layers.new(name='uv');l.data.foreach_set('uv',h.a['uvs'].reshape(-1,2)[s.fu].astype(np.float32).ravel());q=o.modifiers.new('s','SUBSURF');q.levels=q.render_levels=lvl;me=applied(o);me.calc_loop_triangles();nt=len(me.loop_triangles)
            X=np.zeros(len(me.vertices)*3);me.vertices.foreach_get('co',X);X=X.reshape(-1,3);N=np.zeros(len(me.vertices)*3);me.vertices.foreach_get('normal',N);N=N.reshape(-1,3)*s.out;T=np.zeros(nt*3,int);me.loop_triangles.foreach_get('vertices',T);T=T.reshape(-1,3);Tl=np.zeros(nt*3,int);me.loop_triangles.foreach_get('loops',Tl);U=np.zeros(len(me.loops)*2);me.uv_layers[0].data.foreach_get('uv',U);U=U.reshape(-1,2)[Tl].reshape(-1,3,2);bpy.data.objects.remove(o)
            # מרחק מסומן מהחלון
            pg=window(np.linspace(0,2*np.pi,400,endpoint=False))*[s.len,1];d=X-s.K;q=np.stack([d@s.ax,d@side],1);tr=cKDTree(pg);ds,_=tr.query(q);from PIL import Image as _I
            p1,p2=pg,np.roll(pg,-1,0);ins=np.zeros(len(q),bool)
            for u,w in zip(p1,p2):
                c=((u[1]>q[:,1])!=(w[1]>q[:,1]));ins^=c&(q[:,0]<(w[0]-u[0])*(q[:,1]-u[1])/(w[1]-u[1]+1e-12)+u[0])
            g=np.maximum(np.where(ins,-ds,ds),plane-d@vd);g[np.abs(g)<1e-5]=1e-5
            sgn=g[T]>0;cnt=sgn.sum(1);keep=cnt==3;Vx=[X];Nx=[N];nv=len(X);TT=[T[keep]];UU=[U[keep]];E={};edges=[];xs=[];ns=[]
            def cut(i,j):
                k=(min(i,j),max(i,j))
                if k not in E:
                    w=g[k[0]]/(g[k[0]]-g[k[1]]);E[k]=nv+len(xs);xs.append(X[k[0]]*(1-w)+X[k[1]]*w);ns.append(N[k[0]]*(1-w)+N[k[1]]*w)
                return E[k],g[i]/(g[i]-g[j])
            t2=[];u2=[]
            for ti in np.where((cnt==1)|(cnt==2))[0]:
                t=T[ti];uu=U[ti];one=1 if cnt[ti]==1 else 0;r=int(np.where(sgn[ti]==bool(one))[0][0]);i,j,k=t[r],t[(r+1)%3],t[(r+2)%3];ui,uj,uk=uu[r],uu[(r+1)%3],uu[(r+2)%3];a_,wa=cut(i,j);b_,wb=cut(i,k);ua=ui*(1-wa)+uj*wa;ub=ui*(1-wb)+uk*wb
                if one: t2.append((i,a_,b_));u2.append((ui,ua,ub));edges.append((a_,b_))
                else: t2+=[(a_,j,k),(a_,k,b_)];u2+=[(ua,uj,uk),(ua,uk,ub)];edges.append((b_,a_))
            X2=np.concatenate([X,np.array(xs)]);N2=nz(np.concatenate([N,np.array(ns)]));T2=np.concatenate([T[keep],np.array(t2)]);U2=np.concatenate([U[keep],np.array(u2)])
            # שפה: שורות פנימה בעובי העור, עם שוליים מעוגלים
            bi=np.unique(np.array(edges));mp={v:i for i,v in enumerate(bi)};rows=8;ed=np.array([(mp[a],mp[b]) for a,b in edges]);R=[];dp=[]
            # ממוצע נורמל חלק לאורך השפה
            tn=cKDTree(X2[bi]);nn=nz(N2[bi][tn.query(X2[bi],24)[1]].mean(1))
            for r in range(rows+1): z=r/rows;R.append(X2[bi]-nn*thick*z);dp.append(np.full(len(bi),z))
            RX=np.concatenate(R);nb=len(bi);n0=len(X2);TR=np.concatenate([np.concatenate([np.stack([ed[:,0]+r*nb,ed[:,1]+r*nb,ed[:,1]+(r+1)*nb],1),np.stack([ed[:,0]+r*nb,ed[:,1]+(r+1)*nb,ed[:,0]+(r+1)*nb],1)]) for r in range(rows)])+n0
            XA=np.concatenate([X2,RX]);TA=np.concatenate([T2,TR]);UA=np.concatenate([U2,np.zeros((len(TR),3,2))]);mi=np.r_[np.zeros(len(T2),int),np.ones(len(TR),int)];dep=np.r_[np.zeros(n0),np.concatenate(dp)];us=np.unique(TA);rm=np.zeros(len(XA),int);rm[us]=np.arange(len(us));np.savez(f,X=XA[us],T=rm[TA],U=UA,mi=mi,dep=dep[us]);print('cut mesh',len(us),len(TA),'rim',nb)
        d=np.load(f);X,T,U,mi,dep=d['X'],d['T'],d['U'],d['mi'],d['dep'];o=new_mesh('legskin',X*0,T,[h.skinm,s.rimmat()]);o.data.polygons.foreach_set('material_index',mi.astype(np.int32));l=o.data.uv_layers.new(name='uv');l.data.foreach_set('uv',U.astype(np.float32).ravel());o.data.attributes.new('dep','FLOAT','POINT').data.foreach_set('value',dep.astype(np.float32));s.add(o,X,'skin');return o
    # ---- רגל שלמה שהופכת לסלע (מחליפה את הרגל של הדמות)
    def rock(s,center=.27,seed=1):
        """סלע: אריחים עם מעבר רך (softmin) כדי שהסדקים לא יהיו משוננים, גוון לכל אבן, סדקים דקים בשיידר לפי תנוחת המנוחה"""
        h=s.h;V=h.rest;f=CACHE%('rk4'+s.sd)
        if not os.path.exists(f):
            uq,inv=np.unique(s.F,return_inverse=True);o=new_mesh('tmp',V[uq],inv.reshape(-1,4),h.skinm);l=o.data.uv_layers.new(name='uv');l.data.foreach_set('uv',h.a['uvs'].reshape(-1,2)[s.fu].astype(np.float32).ravel());q=o.modifiers.new('s','SUBSURF');q.levels=q.render_levels=4;me=applied(o);X=np.zeros(len(me.vertices)*3);me.vertices.foreach_get('co',X);N=np.zeros(len(me.vertices)*3);me.vertices.foreach_get('normal',N);F=np.zeros(len(me.polygons)*4,int);me.loops.foreach_get('vertex_index',F);U=np.zeros(len(me.loops)*2);me.uv_layers[0].data.foreach_get('uv',U);np.savez(f,X=X.reshape(-1,3),N=N.reshape(-1,3)*s.out,F=F.reshape(-1,4),U=U);bpy.data.objects.remove(o)
        d=np.load(f);X,N,F,U=d['X'],d['N'],d['F'],d['U'];rng=np.random.default_rng(seed);t,b,l=s.tbl(X);k=np.where((t>-.1)&(t<1.05))[0];M=120;sd=X[rng.choice(k,M,replace=False)]+rng.normal(0,.03,(M,3))
        for _ in range(3):   # Lloyd: אבנים בגודל דומה
            ii=cKDTree(sd).query(X[k])[1]
            for q in range(M):
                if (ii==q).sum()>9:sd[q]=.5*sd[q]+.5*X[k][ii==q].mean(0)
        from mathutils import noise as nz_;wob=np.array([nz_.noise_vector(Vector(x*4.0)) for x in X])*.055
        T=cKDTree(sd);dd,ii=T.query(X+wob,4);tilt=rng.normal(0,.16,(M,3));ht=rng.normal(0,.030,M);tone=rng.uniform(.62,1.25,M)
        w=np.exp(-(dd-dd[:,:1])/.012);w/=w.sum(1,keepdims=True);pl=ht[ii]+np.einsum('ikj,ikj->ik',X[:,None]-sd[ii],tilt[ii]);gap=dd[:,1]-dd[:,0];cr=np.clip(1-gap/.065,0,1);cr=cr*cr*(3-2*cr)
        rnd=.035*np.clip(gap/.16,0,1)**.5
        s.rk=dict(off=np.einsum('ij,ij->i',w,pl).clip(-.05,.08)+.02+rnd-cr*.045,cr=cr,N=N,ds=np.linalg.norm(np.stack([(t-center)*s.len,(b-.35)*.8,l*.7],1),axis=1)+np.einsum('ij,ij->i',w,rng.normal(0,.09,M)[ii])+9*np.clip(-(t-.01)/.1,0,1)+9*np.clip((t-.93)/.1,0,1))
        m=h.skinm.copy();m.name='rockskin';tr=m.node_tree;n=tr.nodes;L=tr.links;bs=n['Principled BSDF']
        def at(k,ty='GEOMETRY'):
            a=n.new('ShaderNodeAttribute');a.attribute_name=k;return a
        a,c,rp,tn=at('rock'),at('crack'),at('rp'),at('tone')
        no=n.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=5.5;no.inputs['Detail'].default_value=9;no.inputs['Roughness'].default_value=.68;L.new(rp.outputs['Vector'],no.inputs[0])
        r=n.new('ShaderNodeValToRGB');E=r.color_ramp.elements;E[0].position=.30;E[0].color=(.10,.098,.095,1);E[1].position=.70;E[1].color=(.56,.54,.50,1);L.new(no.outputs[0],r.inputs[0])
        # סדקים דקים משניים, חדים בכל רזולוציה
        mx=n.new('ShaderNodeVectorMath');mx.operation='MULTIPLY_ADD';mx.inputs[1].default_value=(.16,)*3;L.new(no.outputs[1],mx.inputs[0]);L.new(rp.outputs['Vector'],mx.inputs[2]);vo=n.new('ShaderNodeTexVoronoi');vo.feature='DISTANCE_TO_EDGE';vo.inputs['Scale'].default_value=3.1;L.new(mx.outputs[0],vo.inputs[0]);vr=n.new('ShaderNodeMapRange');vr.inputs[1].default_value=0;vr.inputs[2].default_value=.028;L.new(vo.outputs['Distance'],vr.inputs[0])
        tm=n.new('ShaderNodeMix');tm.data_type='RGBA';tm.blend_type='MULTIPLY';tm.inputs[0].default_value=1;L.new(r.outputs[0],tm.inputs[6]);L.new(tn.outputs['Color'],tm.inputs[7])
        fc=n.new('ShaderNodeMath');fc.operation='MULTIPLY_ADD';fc.inputs[1].default_value=.55;fc.inputs[2].default_value=.45;L.new(vr.outputs[0],fc.inputs[0]);t2=n.new('ShaderNodeMix');t2.data_type='RGBA';t2.blend_type='MULTIPLY';t2.inputs[0].default_value=1;L.new(tm.outputs[2],t2.inputs[6]);L.new(fc.outputs[0],t2.inputs[7])
        mk=n.new('ShaderNodeMix');mk.data_type='RGBA';mk.inputs[7].default_value=(.02,.016,.014,1);L.new(c.outputs['Fac'],mk.inputs[0]);L.new(t2.outputs[2],mk.inputs[6]);x=n.new('ShaderNodeMix');x.data_type='RGBA';L.new(a.outputs['Fac'],x.inputs[0]);L.new(bs.inputs['Base Color'].links[0].from_socket,x.inputs[6]);L.new(mk.outputs[2],x.inputs[7]);L.new(x.outputs[2],bs.inputs['Base Color'])
        rr=n.new('ShaderNodeMix');rr.data_type='FLOAT';L.new(a.outputs['Fac'],rr.inputs[0]);L.new(bs.inputs['Roughness'].links[0].from_socket,rr.inputs[2]);rr.inputs[3].default_value=.86;L.new(rr.outputs[0],bs.inputs['Roughness']);iv=n.new('ShaderNodeMath');iv.operation='MULTIPLY_ADD';iv.inputs[1].default_value=-.35;iv.inputs[2].default_value=.35;L.new(a.outputs['Fac'],iv.inputs[0]);L.new(iv.outputs[0],bs.inputs['Subsurface Weight'])
        hh=n.new('ShaderNodeMath');hh.operation='MULTIPLY_ADD';hh.inputs[1].default_value=.5;L.new(vr.outputs[0],hh.inputs[0]);L.new(no.outputs[0],hh.inputs[2])
        b2=n.new('ShaderNodeBump');b2.inputs['Distance'].default_value=.0042;L.new(a.outputs['Fac'],b2.inputs['Strength']);L.new(hh.outputs[0],b2.inputs['Height']);L.new(bs.inputs['Normal'].links[0].from_socket,b2.inputs['Normal']);L.new(b2.outputs[0],bs.inputs['Normal'])
        o=new_mesh('rockleg',X*0,F,m);l=o.data.uv_layers.new(name='uv');l.data.foreach_set('uv',U.astype(np.float32));[o.data.attributes.new(q,'FLOAT','POINT') for q in('rock','crack','tone')];o.data.attributes['tone'].data.foreach_set('value',np.einsum('ij,ij->i',w,tone[ii]).astype(np.float32));o.data.attributes.new('rp','FLOAT_VECTOR','POINT').data.foreach_set('vector',X.astype(np.float32).ravel());s.add(o,X,'rock');s.rk['o']=o;s.hidebody();return o
    def hidebody(s):
        """מוחק מרשת העור של הדמות את הפוליגונים של הרגל שהוחלפה"""
        h=s.h;o=h.objs['skin'];me=o.data;v=np.zeros(len(me.loops),int);me.loops.foreach_get('vertex_index',v);v=v.reshape(-1,4);bad=np.zeros(len(h.rest),bool);bad[s.uq]=True;k=~bad[v].all(1);U=np.zeros(len(me.loops)*2);me.uv_layers[0].data.foreach_get('uv',U);U=U.reshape(-1,4,2)[k];sc=np.zeros(len(me.vertices),np.float32);me.attributes['scalp'].data.foreach_get('value',sc) if 'scalp' in me.attributes else 0
        mt=me.materials[0];bpy.data.objects.remove(o);h.objs.pop('skin');h.mk('skin',h.rest,np.full(k.sum(),4),v[k].ravel(),np.arange(k.sum()*4),U.reshape(-1),mt);h.objs['skin'].data.attributes.new('scalp','FLOAT','POINT').data.foreach_set('value',sc)
    def rimmat(s):
        m=bpy.data.materials.new('rimm');m.use_nodes=True;t=m.node_tree;n=t.nodes;L=t.links;b=n['Principled BSDF'];a=n.new('ShaderNodeAttribute');a.attribute_name='dep';r=n.new('ShaderNodeValToRGB');E=r.color_ramp.elements;E[0].color=(.80,.42,.34,1);E[1].color=(.86,.50,.10,1)
        for p,c in((.16,(.86,.47,.40)),(.26,(.92,.72,.60)),(.38,(.90,.60,.18))):x=E.new(p);x.color=(*c,1)
        L.new(a.outputs['Fac'],r.inputs[0]);tc=n.new('ShaderNodeTexCoord');vo=n.new('ShaderNodeTexVoronoi');vo.inputs['Scale'].default_value=330;L.new(tc.outputs['Object'],vo.inputs[0]);mx=n.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=.55;cr=n.new('ShaderNodeValToRGB');cr.color_ramp.elements[0].color=(1.15,1.1,1,1);cr.color_ramp.elements[1].color=(.55,.35,.22,1);L.new(vo.outputs['Distance'],cr.inputs[0]);L.new(r.outputs[0],mx.inputs[6]);L.new(cr.outputs[0],mx.inputs[7]);L.new(mx.outputs[2],b.inputs['Base Color'])
        bp=n.new('ShaderNodeBump');bp.invert=True;bp.inputs['Strength'].default_value=.6;bp.inputs['Distance'].default_value=.0015;L.new(vo.outputs['Distance'],bp.inputs['Height']);L.new(bp.outputs[0],b.inputs['Normal']);b.inputs['Roughness'].default_value=.3;b.inputs['Coat Weight'].default_value=.6;b.inputs['Coat Roughness'].default_value=.1;b.inputs['Subsurface Weight'].default_value=.2;b.inputs['Subsurface Scale'].default_value=.003;return m
    # ---- שרירים
    def musmat(s,name='mus',col=(.46,.032,.028),col2=(.20,.008,.010)):
        m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;n=t.nodes;L=t.links;b=n['Principled BSDF'];uv=n.new('ShaderNodeUVMap');uv.uv_map='uv'
        def tex(su,sv,det,sc=1,dist=0):
            mp=n.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(su,sv,1);L.new(uv.outputs[0],mp.inputs[0]);x=n.new('ShaderNodeTexNoise');x.inputs['Scale'].default_value=sc;x.inputs['Detail'].default_value=det;x.inputs['Distortion'].default_value=dist;L.new(mp.outputs[0],x.inputs[0]);return x.outputs[0]
        f1,f2,f3=tex(5,70,2),tex(9,230,2),tex(3,14,3)
        def ramp(i,a,c0,b_,c1):r=n.new('ShaderNodeValToRGB');E=r.color_ramp.elements;E[0].position=a;E[0].color=(*c0,1);E[1].position=b_;E[1].color=(*c1,1);L.new(i,r.inputs[0]);return r.outputs[0]
        def mix(f,a,c,bt='MIX'):x=n.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type=bt;[L.new(v,x.inputs[i]) if hasattr(v,'node') else x.inputs[i].__setattr__('default_value',v if i==0 else (*v,1)) for i,v in((0,f),(6,a),(7,c))];return x.outputs[2]
        base=ramp(f1,.34,col2,.62,col);base=mix(.55,base,ramp(f3,.3,(.55,.5,.5),.7,(1.25,1.1,1.1)),'MULTIPLY');wh=ramp(f2,.60,(0,0,0),.74,(.75,.75,.75));base=mix(wh,base,(.78,.42,.36))
        a=n.new('ShaderNodeAttribute');a.attribute_name='ten';ten=ramp(f2,.35,(.60,.50,.40),.65,(.93,.87,.76))
        # גבול שיניים בין שריר לגיד
        ad=n.new('ShaderNodeMath');ad.operation='MULTIPLY_ADD';ad.inputs[1].default_value=.9;ad.inputs[2].default_value=-.45;L.new(f1,ad.inputs[0]);a2=n.new('ShaderNodeMath');a2.operation='ADD';L.new(a.outputs['Fac'],a2.inputs[0]);L.new(ad.outputs[0],a2.inputs[1]);mr=n.new('ShaderNodeMapRange');mr.inputs[1].default_value=.38;mr.inputs[2].default_value=.66;L.new(a2.outputs[0],mr.inputs[0]);c=mix(mr.outputs[0],base,ten)
        # התכווצות: אדום זועם וזוהר
        s.cr=n.new('ShaderNodeValue');s.cr.outputs[0].default_value=0;m9=n.new('ShaderNodeMath');m9.operation='MULTIPLY';iv=n.new('ShaderNodeMath');iv.operation='SUBTRACT';iv.inputs[0].default_value=1;L.new(mr.outputs[0],iv.inputs[1]);L.new(iv.outputs[0],m9.inputs[0]);L.new(s.cr.outputs[0],m9.inputs[1]);c=mix(m9.outputs[0],c,mix(1.,c,(1.75,.50,.42),'MULTIPLY'));L.new(c,b.inputs['Base Color'])
        b.inputs['Emission Color'].default_value=(1,.05,.02,1);e=n.new('ShaderNodeMath');e.operation='MULTIPLY';e.inputs[1].default_value=.16;L.new(m9.outputs[0],e.inputs[0]);L.new(e.outputs[0],b.inputs['Emission Strength'])
        h1=n.new('ShaderNodeMath');h1.operation='ADD';L.new(f1,h1.inputs[0]);h2=n.new('ShaderNodeMath');h2.operation='MULTIPLY';h2.inputs[1].default_value=.35;L.new(f2,h2.inputs[0]);L.new(h2.outputs[0],h1.inputs[1]);bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.75;bp.inputs['Distance'].default_value=.0022;L.new(h1.outputs[0],bp.inputs['Height']);L.new(bp.outputs[0],b.inputs['Normal'])
        b.inputs['Roughness'].default_value=.38;b.inputs['Coat Weight'].default_value=.45;b.inputs['Coat Roughness'].default_value=.16;b.inputs['Subsurface Weight'].default_value=.15;b.inputs['Subsurface Radius'].default_value=(1,.2,.1);b.inputs['Subsurface Scale'].default_value=.004;s.crs=getattr(s,'crs',[])+[s.cr];return m
    def muscle(s,name,keys,ten,mat,dep=.078,nu=90,nv=48,uvs=(1,1),c=0.):
        """keys: רשימת (t, b, l, רוחב_l, עובי_b); ten: (t התחלה גיד עליון, t גיד תחתון)"""
        from scipy.interpolate import PchipInterpolator as PI
        k=np.array(keys,float);tt=np.linspace(k[0,0],k[-1,0],nu);q=PI(k[:,0],k[:,1:])(tt);a=np.linspace(0,2*np.pi,nv,endpoint=False);X=(s.P(tt,q[:,0],q[:,1])[:,None]+(q[:,3:4]*np.cos(a)[None])[...,None]*s.b+(q[:,2:3]*np.sin(a)[None])[...,None]*s.l).reshape(-1,3);X=s.inset(X,dep)
        i=np.arange(nu-1)[:,None]*nv;j=np.arange(nv);kk=(j+1)%nv;F=np.stack([i+j,i+kk,i+nv+kk,i+nv+j],-1).reshape(-1,4);o=new_mesh(name,X*0,F,mat);uu=np.stack([np.repeat(tt,nv),np.tile(a/(2*np.pi),nu)],1)[F].reshape(-1,4,2);w=uu[:,:,1];w[(w.max(1)-w.min(1))>.5]=np.where(w[(w.max(1)-w.min(1))>.5]<.5,w[(w.max(1)-w.min(1))>.5]+1,w[(w.max(1)-w.min(1))>.5]);uu[:,:,1]=w;l=o.data.uv_layers.new(name='uv');l.data.foreach_set('uv',(uu*np.array(uvs)).astype(np.float32).ravel())
        T=np.repeat(tt,nv);w=np.clip((ten[0]-T)/.06+.5,0,1)+np.clip((T-ten[1])/.09+.5,0,1);o.data.attributes.new('ten','FLOAT','POINT').data.foreach_set('value',w.clip(0,1).astype(np.float32));s.add(o,X,'mus');return o
    def add(s,o,X,kind): s.parts.append(dict(o=o,X=X,W=s.weights(X),k=kind,t=s.tbl(X)))
    def build(s,view=(.55,.83),mirror=1):
        mm,m2=s.musmat('mus'),s.musmat('mus2',(.33,.020,.020),(.13,.005,.007))
        m=s.muscle;  # t, b(אחורה), l(צד), חצי רוחב, חצי עובי   (דצימטרים)
        m('glat',[(-.10,.18,.20,.04,.03),(-.02,.24,.24,.14,.10),(.10,.38,.27,.26,.28),(.22,.44,.26,.30,.33),(.34,.43,.22,.26,.27),(.44,.38,.16,.19,.13),(.52,.35,.10,.09,.035)],(-.06,.47),mm)
        m('gmed',[(-.10,.18,-.18,.04,.03),(-.02,.24,-.22,.15,.10),(.10,.38,-.25,.28,.30),(.24,.45,-.25,.32,.35),(.38,.43,-.21,.28,.28),(.49,.37,-.14,.19,.12),(.56,.34,-.08,.09,.035)],(-.06,.51),mm)
        m('sol',[(.06,.14,.10,.20,.10),(.22,.18,.10,.42,.20),(.40,.18,.06,.42,.22),(.55,.20,.03,.33,.18),(.68,.22,.01,.20,.12),(.78,.24,.0,.08,.06)],(.0,.66),m2,dep=.12)
        m('ach',[(.42,.42,.0,.24,.03),(.52,.385,.0,.20,.04),(.64,.35,.0,.13,.05),(.78,.345,.0,.085,.055),(.90,.37,.0,.085,.055),(.99,.42,.0,.13,.05),(1.07,.45,.0,.14,.05)],(.9,-.2),mm,dep=.055)
        m('per',[(.0,-.02,.34,.05,.05),(.12,.0,.40,.10,.13),(.30,.02,.38,.10,.14),(.48,.06,.33,.08,.11),(.62,.10,.28,.05,.06),(.80,.12,.25,.03,.035),(.98,.14,.27,.03,.03)],(-.02,.56),m2,dep=.075)
        m('tib',[(.0,-.24,.22,.05,.05),(.12,-.26,.26,.13,.15),(.30,-.24,.24,.13,.16),(.50,-.20,.16,.09,.11),(.66,-.20,.06,.045,.05),(.86,-.22,.0,.035,.03),(1.0,-.24,-.03,.03,.02)],(-.02,.58),m2,dep=.085)
        # מילוי: כל הרגל, מכווצת פנימה
        V=s.h.rest;F=s.F;c=V[F].mean(1);t,_,_=s.tbl(c);k=(t>-.2)&(t<1.12);uq,inv=np.unique(F[k],return_inverse=True);t0,b0,l0=s.tbl(V[uq]);X=s.inset(V[uq],.17+.24*np.exp(-((t0-.28)/.30)**4)*np.clip((b0+.35)/.35,0,1));o=new_mesh('fill',X*0,inv.reshape(-1,4),m2);l=o.data.uv_layers.new(name='uv');tt,bb,ll=s.tbl(X);l.data.foreach_set('uv',np.stack([tt,np.arctan2(ll,bb)/6.283],1)[inv.ravel()].astype(np.float32).ravel());o.data.attributes.new('ten','FLOAT','POINT').data.foreach_set('value',(np.clip((tt-.62)/.1,0,1)*.62).astype(np.float32));q=o.modifiers.new('s','SUBSURF');q.levels=q.render_levels=2;s.add(o,X,'fill')
        s.vessels()
    def line(s,name,pts,r0,r1,mat,dep=.05,n=90,lift=0):
        P=np.array([s.P(*p) for p in pts]);from organs import spline;P=spline(P,n);P=s.inset(P,dep) if dep else P;s.tubeadd(name,P,np.linspace(r0,r1,n),mat);return P
    def tubeadd(s,name,P,R,mat,seg=12):
        from organs import tube;o=tube(name,P,R,mat,seg);X=np.zeros(len(o.data.vertices)*3);o.data.vertices.foreach_get('co',X);X=X.reshape(-1,3);u=np.repeat(np.linspace(0,1,len(P)),seg);o.data.attributes.new('u','FLOAT','POINT').data.foreach_set('value',u.astype(np.float32));s.add(o,X,'tube');return o
    def vessels(s):
        def mt(n,c,r=.25,e=0):
            m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=r;b.inputs['Coat Weight'].default_value=.7;b.inputs['Subsurface Weight'].default_value=.2;b.inputs['Subsurface Scale'].default_value=.003;return m
        s.nm=s.nervemat();v,a=mt('vein',(.05,.09,.35)),mt('art',(.55,.015,.015));D=.055
        s.nerve=s.line('nerve',[(-.12,.42,.06),(.0,.46,.04),(.10,.56,.03),(.20,.62,.05),(.27,.62,.12)],.032,.022,s.nm,dep=.055)
        rng=np.random.default_rng(4)
        for i,(l1,t1) in enumerate(((.36,.30),(.28,.40),(.44,.22),(-.22,.34),(-.32,.26),(.14,.44),(-.08,.42))): s.line('nb%d'%i,[(.10+.02*i,.56,.03+.004*i),(.16+.02*i,.60,.05+.25*l1),(.5*(t1+.18),.6,l1*.7),(t1,.55,l1)],.014,.004,s.nm,dep=.058)
        s.line('v0',[(-.1,.40,-.10),(.1,.6,-.09),(.3,.62,.0),(.5,.5,.10),(.7,.42,.16),(.9,.3,.22)],.022,.014,v,dep=D);s.line('a0',[(.02,.3,.42),(.2,.36,.50),(.4,.30,.45),(.6,.28,.33),(.85,.24,.27)],.012,.008,a,dep=D)
        for i in range(9):
            t=.08+.075*i;s.line('vb%d'%i,[(t,.55,.02),(t+.03,.5,.2+rng.uniform(-.06,.06)),(t+.02+rng.uniform(-.05,.09),.36,.42)],.009,.003,(v,a)[i%2],dep=D+.004,n=40)
    def nervemat(s):
        m=bpy.data.materials.new('nerve');m.use_nodes=True;t=m.node_tree;n=t.nodes;L=t.links;b=n['Principled BSDF'];b.inputs['Base Color'].default_value=(.90,.62,.10,1);b.inputs['Roughness'].default_value=.3;b.inputs['Coat Weight'].default_value=.7;b.inputs['Subsurface Weight'].default_value=.3;b.inputs['Subsurface Scale'].default_value=.004
        a=n.new('ShaderNodeAttribute');a.attribute_name='u';s.np=n.new('ShaderNodeValue');s.np.outputs[0].default_value=-9;d=n.new('ShaderNodeMath');d.operation='SUBTRACT';L.new(a.outputs['Fac'],d.inputs[0]);L.new(s.np.outputs[0],d.inputs[1]);g=n.new('ShaderNodeValToRGB');E=g.color_ramp.elements;E[0].position=.38;E[0].color=(0,0,0,1);E[1].position=.5;E[1].color=(1,1,1,1);x=E.new(.54);x.color=(0,0,0,1);mr=n.new('ShaderNodeMapRange');mr.inputs[1].default_value=-1;mr.inputs[2].default_value=1;L.new(d.outputs[0],mr.inputs[0]);L.new(mr.outputs[0],g.inputs[0]);e=n.new('ShaderNodeMath');e.operation='MULTIPLY';e.inputs[1].default_value=9;L.new(g.outputs[0],e.inputs[0]);L.new(e.outputs[0],b.inputs['Emission Strength']);b.inputs['Emission Color'].default_value=(1,.75,.12,1);return m
    def update(s,con=0.,stretch=0.,cramp=0.,shake=0.,pulse=-9.,rock=0.):
        """con: כיווץ (השריר מתקצר ומתעבה). stretch: מתיחה. cramp: אדום/זוהר. קוראים אחרי h.pose()"""
        h=s.h;R=np.array([g[0] for g in h.G]);P=np.array([g[1] for g in h.G])
        for p in s.parts:
            X=p['X'];t,b,l=p['t'];bel=np.exp(-((t-.24)/.17)**2)*np.clip(b/.25,0,1);amp=.42*con-.22*stretch
            if p['k']=='mus':
                cb=np.stack([b-.30,l],1);X=X+(bel*amp*.45)[:,None]*(np.outer(b-.05,s.b)+np.outer(l*.7,s.l));dt=-.085*con+.05*stretch;X=X+np.outer(dt*s.len*np.clip((t-.12)/.38,0,1)*np.clip((1.0-t)/.35,0,1),s.ax);X=X+(shake*.012*np.sin(t*60+shake*31))[:,None]*bel[:,None]*s.b
            elif p['k']=='rock':
                q=s.rk;mk=np.clip((rock*3.6-q['ds'])/.16,0,1);mk=mk*mk*(3-2*mk);X=X+(bel*amp*.45)[:,None]*(np.outer(b-.05,s.b)+np.outer(l*.7,s.l))+q['N']*(q['off']*mk)[:,None];p['o'].data.attributes['rock'].data.foreach_set('value',mk.astype(np.float32));p['o'].data.attributes['crack'].data.foreach_set('value',q['cr'].astype(np.float32))
            else: X=X+(bel*amp*.45)[:,None]*(np.outer(b-.05,s.b)+np.outer(l*.7,s.l))
            Y=np.einsum('ij,jkl,il->ik',p['W'],R,X)+p['W']@P;p['o'].data.vertices.foreach_set('co',B(Y).astype(np.float32).ravel());p['o'].data.update();p['o'].location=getattr(h,'off',(0,0,0))
        for c in getattr(s,'crs',[]):c.outputs[0].default_value=cramp
        if hasattr(s,'np'):s.np.outputs[0].default_value=pulse
def win_side(a):
    """חלון ארוך ומעוגל: מהברך עד מעל העקב"""
    x=np.sign(np.cos(a))*np.abs(np.cos(a))**.62;y=np.sign(np.sin(a))*np.abs(np.sin(a))**.75;t=.41+.50*y;w=np.interp(t,[-.09,.15,.35,.6,.75,.91],[.40,.50,.46,.32,.24,.20]);c=-np.interp(t,[-.09,.15,.35,.6,.75,.91],[.28,.36,.34,.28,.26,.28]);return np.stack([t,(c+w*x)*1.0+.012*np.sin(a*9)],1)
