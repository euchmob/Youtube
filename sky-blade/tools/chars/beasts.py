"""Four-legged creatures: CC0 Quaternius animals, smoothed, reshaped, furred and painted, with their clips."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'anim'))
from export import *
from gltf import GLTF, qmul, qinv, qrot, qn, mat2q
ASRC = os.environ.get('ANIMAL_SRC', '/home/user/xxfrigorizxx/the-legacy-of-seroka/Modeles/Entites/AnimationsAnimales/Quaternius/')
class Beast:
    def __init__(s, name, scale=.5, level=1, rigid_to=None, shape=None, drop=()):
        s.g = GLTF(ASRC+name+'.gltf'); s.scale = scale; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=ASRC+name+'.gltf'); arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
        k, W = s.g.bind(); names = [s.g.nodes[q]['name'] for q in k]; s.bindq = {n: qn(mat2q(W[i][:3, :3]/np.linalg.norm(W[i][:3, :3], axis=0))) for i, n in enumerate(names)}; head = {n: W[i][:3, 3]*scale for i, n in enumerate(names)}
        gm = lambda p: A(p[0], p[2], -p[1]); s.meshes = []; used = set()
        for o in [q for q in bpy.data.objects if q.type == 'MESH' and not q.name.startswith('Icosphere')]:
            for md in list(o.modifiers): o.modifiers.remove(md)
            M = o.matrix_world.copy(); o.parent = None; o.matrix_world = M; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
            bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0008); bpy.ops.mesh.tris_convert_to_quads(face_threshold=.7, shape_threshold=.7); bpy.ops.object.mode_set(mode='OBJECT')
            if level and o.vertex_groups: md = o.modifiers.new('s', 'SUBSURF'); md.levels = level; bpy.ops.object.modifier_apply(modifier='s')
            bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.05, island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT'); m = o.data; v = np.array([gm(q.co) for q in m.vertices])*scale; uv = m.uv_layers[0].data; F = []; U = []; mi = []; gn = [q.name for q in o.vertex_groups]
            for p in m.polygons:
                L = list(p.loop_indices); vs = list(p.vertices)
                if len(vs) == 4: F.append(vs); U.append([tuple(uv[l].uv) for l in L]); mi.append(p.material_index)
                else:
                    for t in range(1, len(vs)-1): F.append([vs[0], vs[t], vs[t+1], -1]); U.append([tuple(uv[L[q]].uv) for q in (0, t, t+1)]+[(0, 0)]); mi.append(p.material_index)
            ws = [sorted(((gn[e.group], e.weight) for e in q.groups if e.weight > .02), key=lambda e: -e[1])[:4] if gn else [(rigid_to or 'Head', 1.)] for q in m.vertices]; [used.add(n) for w in ws for n, _ in w]; s.meshes.append((o.name, v, np.array(F), np.array(U), ws, np.array(mi), [q.name for q in m.materials]))
        s.bones = [n for n in names if n in used]; s.bi = {n: i for i, n in enumerate(s.bones)}; s.head = np.array([head[n] for n in s.bones]); s.par = [-1]*len(s.bones); s.B = s; s.meshes2 = []
        for n, v, F, U, ws, mi, mn in s.meshes:
            J = np.zeros((len(v), 4), int); Wt = np.zeros((len(v), 4)); [(J.__setitem__((i, k), s.bi[b]), Wt.__setitem__((i, k), w)) for i, q in enumerate(ws) for k, (b, w) in enumerate(q)]; Wt /= np.maximum(Wt.sum(1, keepdims=True), 1e-9); s.meshes2.append([n, v, F, U, J, Wt, mi, mn])
        if shape: 
            for q in s.meshes2: q[1] = shape(s, q[1], q[4], q[5])
        s.bvh()
    def bvh(s): V = []; F = []; o = 0; [(V.append(q[1]), F.extend([[int(i)+o for i in g if i >= 0] for g in q[2]]), 0) for q in s.meshes2[:1]]; s.tree = BVHTree.FromPolygons([tuple(p) for p in np.concatenate(V)], F); s.v = s.meshes2[0][1]; s.kd = cKDTree(s.v); s.J = s.meshes2[0][4]; s.W = s.meshes2[0][5]
    def reach(s, o, d, mx=3.): # outermost hit of a ray leaving the body
        o = A(*o); d = nrm(A(*d)); h = s.tree.ray_cast(Vector(tuple(o+d*mx)), Vector(tuple(-d)), mx); return mx-h[3] if h[3] is not None else 0.
    def near(s, P): _, i = s.kd.query(P); return s.J[i], s.W[i]
    def parts(s, mats, tag='skin'):
        """mats(mesh name, material name, face centre) -> painter name"""
        o = []
        for n, v, F, U, J, W, mi, mn in s.meshes2:
            key = np.array([mats(n, mn[mi[i]], v[[q for q in g if q >= 0]].mean(0)) or '' for i, g in enumerate(F)])
            for k in sorted(set(key)-{''}):
                m = key == k; f = F[m]; u = U[m]; ids = np.unique(f[f >= 0]); re = -np.ones(len(v)+1, int); re[ids] = np.arange(len(ids)); f2 = np.where(f >= 0, re[f], -1); vv = v[ids]; ar = ua = 0
                for q, w in zip(f2, u): a, b, d = vv[q[0]], vv[q[1]], vv[q[2]]; ar += np.linalg.norm(np.cross(b-a, d-a)); ua += abs((w[1][0]-w[0][0])*(w[2][1]-w[0][1])-(w[1][1]-w[0][1])*(w[2][0]-w[0][0]))
                o.append(Part(vv, f2, u*math.sqrt(ar/max(ua, 1e-9)), u.copy(), k, (J[ids], W[ids]), 70, tag=tag))
        return o
    def on(s, P, **k): return grid(np.array(P), wt=lambda v: s.near(v), **k)
    def clips(s, L, fps=20):
        out = {}
        for key, (name, loop) in L.items():
            D, n, (P, Q, K) = s.g.sample(name, fps); R = np.stack([qmul(Q[s.g.idx(b)], qinv(s.bindq[b])) for b in s.bones], 1); T = np.stack([P[s.g.idx(b)]*s.scale for b in s.bones], 1); R = qn(R)
            for i in range(1, n): f = (R[i]*R[i-1]).sum(-1) < 0; R[i][f] *= -1
            vel = None
            if loop and key in ('walk', 'gallop'):
                vs = []
                for ft in [b for b in s.bones if b[:2] == 'FF']: q = T[:, s.bones.index(ft)]; dz = -(np.roll(q[:-1, 2], -1)-np.roll(q[:-1, 2], 1))/2*fps; lo = q[:-1, 1] < q[:, 1].min()+.05; vs.append(dz[lo & (dz > 0)].mean() if (lo & (dz > 0)).any() else 0)
                vel = round(float(np.mean([x for x in vs if x > 0] or [1.])), 2)
            e = lambda a: base64.b64encode(np.round(np.clip(a, -32767, 32767)).astype('<i2').tobytes()).decode(); out[key] = dict(**({'v': vel} if vel else {}), n=n, d=round(float(D), 4), q=e(R*32767), t=e(T*8000), **({'loop': 1} if loop else {}))
        return out
def pelt(top, side, belly, sock=None, n1=1., glow=0, y=(.35, .62), zs=1., spots=0, marks=None, wet=0):
    """fur that lies backwards along the body and down the legs"""
    top, side, belly = [np.asarray(q, float) for q in (top, side, belly)]
    def f(c):
        P = c.P; hgt = P[:, 1]/F_['h']; leg = ss(.42, .30, hgt); n = noise3(P*A(150, 150, 24), 1, 3)*.6+noise3(P*A(60, 60, 13), 1, 5)*.4; m = noise3(P*A(150, 26, 150), 1, 3)*.6+noise3(P*A(60, 14, 60), 1, 5)*.4; n = lerp(n, m, leg); big = fbm(P, 6/zs, 4, 2); up = c.N[:, 1]*.5+.5; k = np.clip(ss(y[0], y[1], hgt+(big-.5)*.22)*.8+ss(.6, .95, up)*.35, 0, 1)
        a = lerp(belly*np.ones((c.n, 1)), side*np.ones((c.n, 1)), ss(.18, .5, up+(big-.5)*.3)[:, None]); a = lerp(a, top*np.ones((c.n, 1)), (k*ss(.45, .8, up+(big-.5)*.4))[:, None])
        if sock is not None: a = lerp(a, np.asarray(sock)*np.ones((c.n, 1)), ss(.26, .14, hgt+(big-.5)*.1)[:, None])
        a = a*(.42+1.05*n)[:, None]*(.62+.38*c.ao)[:, None]; c.alb = a; c.rough = .82-.35*wet; c.metal = 0; c.h = (n-.5)*.0042*n1; c.emit = np.zeros(c.n)
        if marks: k, col, g = marks(c, hgt); c.alb = lerp(c.alb, np.asarray(col)*np.ones((c.n, 1)), k[:, None]); c.emit = k*g
    return f
F_ = dict(h=1.)
def hoof(col=(.05, .045, .04)): return bone(col)
def eye(col, g=1.): return gem(col, g)
def tufts(s, spec, mat, seed=1, r=.020):
    """locks of fur along the neck, back and tail: spec = [(z0, z1, count, length, spread angle, lean)]"""
    rs = np.random.RandomState(seed); o = []; ctr = s.meshes2[0][1]
    for z0, z1, n, L, spread, lean in spec:
        for i in range(n):
            z = lerp(z0, z1, (i+rs.uniform(0, .9))/n); a = rs.uniform(-spread, spread)*D2; sl = ctr[np.abs(ctr[:, 2]-z) < .06]
            if not len(sl): continue
            hi = sl[np.abs(sl[:, 0]) < .12]; hi = hi if len(hi) else sl; yc = hi[:, 1].max()-.12*F_['h']; d = A(math.sin(a), math.cos(a), 0); q = A(0, yc, z)+d*(s.reach((0, yc, z), d)-.012); dr = nrm(d*.55+A(0, .12, -lean)); l = L*rs.uniform(.7, 1.25); o.append(tube(curve([q, q+dr*l*.45+d*l*.10, q+dr*l+A(0, -l*.18, 0)], 5), r*rs.uniform(.8, 1.3)*np.array([.8, 1., .8, .45, .04]), 5, squash=.45, mat=mat, wt=lambda v, q=q: tuple(np.repeat(e, len(v), 0) for e in s.near(q[None]))))
    return o
def tailfur(s, mat, n=40, L=.16, seed=2, r=.018, lean=.9, droop=.1):
    rs = np.random.RandomState(seed); T = [b for b in s.bones if b.startswith('Tail')]; P = np.array([s.head[s.bi[b]] for b in T]); o = []
    for i in range(n):
        u = (i+rs.uniform(0, .9))/n*(len(P)-1.001); k = int(u); c = lerp(P[k], P[k+1], u-k); ax = nrm(P[k+1]-P[k]); a = rs.uniform(0, TAU); e = nrm(np.cross(ax, (1, 0, 0))); f = np.cross(ax, e); d = e*math.cos(a)+f*math.sin(a); R = min(s.reach(c, d, .5), .12); q = c+d*(R-.008); dr = nrm(ax*lean+d*.45); l = L*rs.uniform(.7, 1.25)*(1.1-.4*u/len(P)); o.append(tube(curve([q, q+dr*l*.45+d*l*.06, q+dr*l+A(0, -l*droop, 0)], 5), r*rs.uniform(.8, 1.3)*np.array([.8, 1., .8, .45, .04]), 5, squash=.45, mat=mat, wt=lambda v, q=q: tuple(np.repeat(e_, len(v), 0) for e_ in s.near(q[None]))))
    return o
def out_(name, s, parts, mats, out, res=1024, meta=None, clips=None, geo=True, prev=None, aod=.18):
    import time; t0 = time.time(); ps = flat_(parts); a = Atlas(ps, res, name, aod, 24, 512); a.paint(mats); kb = a.save(out, (84, 84, 80)); a.parts = ps; V, I = a.mesh(); d = dict(name=name, bones=s.bones, head=[[round(float(x), 5) for x in h] for h in s.head], h=round(float(V[:, 1].max()), 3), meta=meta or {}, clips=clips or {}, **bmesh_json(V, I))
    if geo: json.dump(d, open(f'{out}/{name}.json', 'w'), separators=(',', ':'))
    if prev: Image.fromarray(a.C[..., :3]).save(f'{prev}/{name}.jpg')
    print(f'{name}: {len(V)} v {len(I)} tri, {len(s.bones)} bones, atlas {a.mpt*1000:.2f} mm/px, webp {kb} KB, json {os.path.getsize(f"{out}/{name}.json")//1024 if geo else 0} KB, uv {__import__('zlib').crc32(V[:, 6:8].round(4).tobytes())}, {time.time()-t0:.0f}s', flush=True)
WCL = dict(idle=('Idle', 1), idle2=('Idle_2', 1), low=('Idle_2_HeadLow', 1), walk=('Walk', 1), gallop=('Gallop', 1), jump=('Gallop_Jump', 0), bite=('Attack', 0), hit1=('Idle_HitReact1', 0), hit2=('Idle_HitReact2', 0), death=('Death', 0))
HCL = dict(idle=('Idle', 1), idle2=('Idle_2', 1), low=('Idle_Headlow', 1), eat=('Eating', 1), walk=('Walk', 1), gallop=('Gallop', 1), jump=('Gallop_Jump', 0), butt=('Attack_Headbutt', 0), kick=('Attack_Kick', 0), hit1=('Idle_HitReact1', 0), hit2=('Idle_HitReact2', 0), death=('Death', 0), land=('Jump_toIdle', 0))
def wolf(kind):
    s = Beast('Wolf', .46, 1); F_['h'] = 1.02; EY = lambda n, m, c: 'eye' if m == 'Eyes_Black' else 'nose' if m == 'Nose' else 'coat'; p = s.parts(EY); H = s.head[s.bi['Head']]; big = kind == 'moonwolf'
    p += tufts(s, [(.20, .74, 74 if big else 58, .17 if big else .13, 88, 1.9), (-.28, .20, 26, .10, 34, 2.4)], 'mane', 3, .022 if big else .019)+tailfur(s, 'mane', 44 if big else 32, .17 if big else .13)
    if kind == 'wolf': m = dict(coat=pelt((.055, .05, .048), (.13, .115, .10), (.24, .21, .18), (.08, .07, .06)), mane=fur((.05, .045, .042), (.24, .21, .175)), eye=eye((1., .72, .2)), nose=flat((.015, .013, .013), .3)); g = '#ffb040'
    if kind == 'hound': m = dict(coat=cracked(pelt((.022, .018, .016), (.032, .026, .024), (.05, .03, .022)), 15, .055, col=(1., .36, .05), glow=1., cover=.52), mane=(lambda c: (fur((.02, .012, .01), (.10, .035, .015))(c), setattr(c, 'emit', ss(.62, 1., c.b)*.9))[0]), eye=eye((1., .5, .1)), nose=flat((.02, .01, .01), .4)); g = '#ff7020'
    if kind == 'snowwolf': m = dict(coat=pelt((.34, .37, .42), (.50, .53, .58), (.66, .68, .71), (.52, .55, .6)), mane=fur((.42, .45, .50), (.80, .83, .88)), eye=eye((.45, .85, 1.)), nose=flat((.03, .03, .035), .3)); g = '#7fd8ff'
    if kind == 'moonwolf':
        def mk(c, h): P = c.P; r = np.hypot(P[:, 2]-.10, P[:, 1]-.80); r2 = np.hypot(P[:, 2]-.055, P[:, 1]-.83); cr = ss(.006, 0, r-.115)*ss(0, .006, r2-.095); ln = ss(.0075, .003, np.abs(r-.155))*(np.abs(P[:, 0]) > .08); dots = np.maximum(0, ss(.012, .007, np.hypot(((P[:, 2]*7) % 1-.5)/7, P[:, 1]-.62-.05*np.sin(P[:, 2]*6)))*(P[:, 2] < -.05)); lg = ss(.006, .002, np.abs(((h*16+np.sin(P[:, 2]*12)*.4) % 1)-.5)/16)*ss(.33, .28, h)*ss(.08, .12, h); n = fbm(P, 40, 3, 2); return np.clip(cr+ln+dots+lg, 0, 1)*(np.abs(c.N[:, 0]) > .15)*(.7+.5*n), (.55, .85, 1.), 1.
        m = dict(coat=pelt((.10, .13, .20), (.30, .36, .47), (.55, .61, .70), (.16, .2, .28), marks=mk), mane=(lambda c: (fur((.22, .27, .37), (.70, .80, .95))(c), setattr(c, 'emit', ss(.75, 1., c.b)*.35))[0]), eye=eye((.6, .95, 1.)), nose=flat((.02, .02, .03), .3), moon=glow_((.75, .9, 1.)), silver=metal(SILVER, rust=0, rough=.2)); g = '#9fdcff'
        p += [tube([H+A(math.sin(t)*.13, .235+math.cos(t)*.13, .02) for t in np.linspace(-2.2, 2.2, 22)], .021*np.sqrt(np.maximum(1-np.linspace(-1, 1, 22)**2, 0))+.001, 7, squash=.5, up=(0, 0, 1), mat='moon', JW=rigid(s, 24*7, ('Head', 1)))]
    return s, p, m, dict(glow=g), WCL
def glow_(col): return gem(col, 1.)
def saddle_shell(s, z0, z1, a0, off, mat, n=9, m=15, y=None, drop=None, lip=.006, hem=0): # cloth and leather that follow the back
    P = []
    for i in range(n):
        z = lerp(z0, z1, i/(n-1)); yc = y or s.head[s.bi['Torso2']][1]-.10; row = []
        for a in np.linspace(-a0, a0, m): 
            d = A(math.sin(a*D2), math.cos(a*D2), 0); r = s.reach((0, yc, z), d)+off; q = A(0, yc, z)+d*r
            if drop and abs(a) > drop[0]: k = (abs(a)-drop[0])/(a0-drop[0]); q = A(0, yc, z)+A(math.sin(drop[0]*D2*np.sign(a)), math.cos(drop[0]*D2), 0)*(s.reach((0, yc, z), A(math.sin(drop[0]*D2*np.sign(a)), math.cos(drop[0]*D2), 0))+off); q = A(max(abs(q[0]), s.reach((0, q[1]-drop[1]*k, z), (1, 0, 0))+off)*np.sign(a), q[1]-drop[1]*k*(1+hem*math.cos(i*2.1)), z)
            row.append(q)
        P.append(row)
    g = grid(np.array(P)[::-1], wt=s.near, mat=mat, lip=lip); q = g.f[len(g.f)//2]; return g if np.cross(g.v[q[1]]-g.v[q[0]], g.v[q[2]]-g.v[q[0]])[1] > 0 else grid(np.array(P), wt=s.near, mat=mat, lip=lip)
def antlers(s, H, mat, k=1.):
    o = []
    for sd in (1, -1):
        def T(pts, r, n=12): o.append(tube(curve([H+A(sd*x, y, z)*k for x, y, z in pts], n), r*k*(1-np.linspace(0, 1, n)**1.4*.93), 7, mat=mat, JW=rigid(s, (n+2)*7, ('Head', 1))))
        T([(.055, .10, -.02), (.10, .22, -.10), (.22, .36, -.20), (.33, .54, -.20), (.33, .74, -.10), (.27, .90, .04)], .024, 20); T([(.075, .15, -.05), (.12, .22, .06), (.13, .33, .16)], .015); T([(.17, .31, -.16), (.25, .36, -.04), (.27, .48, .06)], .014); T([(.29, .46, -.21), (.42, .54, -.24), (.50, .68, -.20)], .014); T([(.335, .62, -.17), (.45, .74, -.12), (.47, .88, -.04)], .012); T([(.32, .78, -.07), (.40, .90, -.02), (.38, 1.0, .06)], .010); T([(.30, .50, -.20), (.30, .62, -.34), (.34, .74, -.40)], .011)
    return o
def ayelet():
    """Ayelet, the hind of the dawn"""
    s = Beast('Stag', .49, 1); F_['h'] = 1.55; H = s.head[s.bi['Head']]; p = [q for q in s.parts(lambda n, m, c: None if m == 'Material.001' and c[1] > .6 else {'Material': 'coat', 'Material.001': 'hoof', 'Material.003': 'coat', 'Material.010': 'nose', 'Material.011': 'eye'}[m])]; p += antlers(s, H, 'antler'); rs = np.random.RandomState(4)
    for sd in (1, -1): # leaves and lights in the antlers
        for i, (x, y, z) in enumerate(((.13, .33, .16), (.27, .48, .06), (.50, .68, -.20), (.47, .88, -.04), (.38, 1.0, .06), (.27, .90, .04), (.34, .74, -.40))): p.append(lathe([(0, -.018), (.013, -.004), (0, .022)], 7, H+A(sd*x, y+.012, z), mat='light', JW=rigid(s, 21, ('Head', 1))))
    p += tufts(s, [(.55, .98, 40, .17, 62, .9)], 'mane', 5, .019)+tailfur(s, 'mane', 26, .15, 6, .017)
    zc = s.head[s.bi['Torso2']][2]; p += [saddle_shell(s, zc-.34, zc+.24, 100, .012, 'blanket', 10, 21, drop=(62, .34)), saddle_shell(s, zc-.17, zc+.15, 66, .032, 'saddle', 8, 13)]
    yb = s.head[s.bi['Torso2']][1]-.10; top = lambda z: yb+s.reach((0, yb, z), (0, 1, 0)); p += [tube(curve([A(-.17, top(zc-.17)-.02, zc-.17), A(-.10, top(zc-.17)+.075, zc-.20), A(0, top(zc-.17)+.115, zc-.215), A(.10, top(zc-.17)+.075, zc-.20), A(.17, top(zc-.17)-.02, zc-.17)], 12), .024, 7, squash=.7, mat='saddle', wt=s.near), tube(curve([A(-.12, top(zc+.15)-.01, zc+.15), A(0, top(zc+.15)+.085, zc+.18), A(.12, top(zc+.15)-.01, zc+.15)], 10), .020, 7, squash=.8, mat='saddle', wt=s.near), lathe([(0, 0), (.02, .012), (.022, .03), (0, .05)], 9, A(0, top(zc+.15)+.085, zc+.18), mat='gold', wt=s.near)]
    ring = lambda z, yc, off, n=22, dy=0, dz=0: [A(0, yc, z)+A(math.sin(a), math.cos(a)+dy, dz*math.cos(a))*(s.reach((0, yc, z), (math.sin(a), math.cos(a), dz*math.cos(a)))+off) for a in np.linspace(0, TAU, n)]
    p += [tube(ring(zc+.02, yb, .010), .015, 5, caps=False, squash=.35, mat='saddle', wt=s.near)]; nk = s.head[s.bi['Neck1']]; col = [nk+A(0, .02, .12)+(lambda d: d*(s.reach(nk+A(0, .02, .12), d)+.014))(A(math.sin(a), math.cos(a)*.80, -math.cos(a)*.60)) for a in np.linspace(0, TAU, 26)]; p += [tube(col, .021, 6, caps=False, squash=.5, mat='gold', wt=s.near)]
    low = min(col, key=lambda q: q[1]); p += [lathe([(0, -.075), (.012, -.05), (.030, -.02), (.020, .015), (0, .03)], 9, low+A(0, -.05, .02), mat='light', JW=rigid(s, 45, ('Neck1', 1)))]
    for sd in (1, -1): p.append(tube(curve([H+A(sd*.055, -.03, .20), H+A(sd*.10, .0, .02), H+A(sd*.12, -.14, -.16), A(sd*.13, nk[1]+.18, nk[2]+.05), A(sd*.06, top(zc+.15)+.09, zc+.22)], 18), .007, 5, squash=.5, mat='saddle', wt=s.near))
    for z_, y_, r_ in ((.21, -.045, .012), (.10, -.01, .010)): p.append(tube([H+A(0, y_, z_)+(lambda d: d*(s.reach(H+A(0, y_, z_), d)+.004))(A(math.sin(a), math.cos(a), 0)) for a in np.linspace(0, TAU, 18)], .009, 5, caps=False, squash=.4, mat='saddle', wt=s.near))
    g = A(.92, .68, .30)
    def mk(c, h): P = c.P; n = fbm(P, 30, 3, 2); z = P[:, 2]; y = P[:, 1]; w = np.abs(((np.arctan2(y-1.15, z+.50)/TAU*3+np.hypot(z+.5, y-1.15)*3.2) % 1)-.5); k = ss(.055, .025, w)*(z < -.18)*(np.abs(c.N[:, 0]) > .35)*ss(.75, .95, y); w2 = np.abs(((np.arctan2(y-1.45, z-.86)/TAU*2+np.hypot(z-.86, y-1.45)*4) % 1)-.5); k2 = ss(.06, .03, w2)*(z > .62)*(np.abs(c.N[:, 0]) > .35)*(y > 1.05); lg = ss(.10, .05, np.abs(((h*22) % 1)-.5))*ss(.32, .26, h)*ss(.12, .16, h); return np.clip(k+k2+lg, 0, 1)*(.6+.5*n), (.95, .70, .32), .55
    m = dict(coat=pelt((.52, .43, .31), (.68, .60, .48), (.80, .76, .67), (.62, .50, .34), marks=mk), hoof=metal(A(.75, .52, .22), rust=0), nose=flat((.06, .045, .04), .35), eye=eye((1., .82, .45), .6), antler=(lambda c: (bone((.85, .68, .38))(c), setattr(c, 'emit', (.25+.75*c.b)*np.ones(c.n)))[0]), light=gem((1., .88, .55), 1.), mane=fur((.62, .50, .32), (.95, .88, .72)), blanket=cloth((.045, .085, .19), 'vine', .055, g, sides=True, folds=.5, center='star', centerw=.05), saddle=leather((.16, .075, .035)), gold=metal(g, rust=0, rough=.25))
    return s, p, m, dict(glow='#ffd48a', seat=[0, round(float(top(zc))+.02, 3), round(float(zc)-.02, 3)], seatBone='Torso2'), HCL
def horse():
    """the black horse of the Rider of Silence"""
    s = Beast('Horse', .52, 1); F_['h'] = 1.6; H = s.head[s.bi['Head']]; mn = sorted({m for q in s.meshes2 for m in q[7]}); p = s.parts(lambda n, m, c: 'eye' if 'ye' in m.lower() and 'main' not in m.lower() else 'coat'); zc = s.head[s.bi['Torso2']][2] if 'Torso2' in s.bi else 0.
    p += tufts(s, [(.45, .98, 56, .24, 26, 1.1)], 'mane', 7, .022)+tailfur(s, 'mane', 40, .42, 8, .020, .9, .5); p += [saddle_shell(s, zc-.55, zc+.42, 104, .016, 'barding', 12, 21, drop=(60, .50), hem=.12), saddle_shell(s, zc-.18, zc+.15, 62, .036, 'plate', 8, 13)]
    p += [shell_(s, H+A(0, .0, .08), 'plate')]; yb = s.head[s.bi['Torso2']][1]-.10; top = lambda z: yb+s.reach((0, yb, z), (0, 1, 0)); p += [spike_(s, H+A(0, .16, .10), (0, .55, 1), .30, .022, 'horn', 'Head')]+[spike_(s, H+A(sd*.05, .15, -.03), (sd*.5, 1, -.3), .16, .014, 'horn', 'Head') for sd in (1, -1)]; b = A(.4, .72, 1.)
    m = dict(coat=cracked(pelt((.010, .011, .016), (.016, .018, .025), (.022, .024, .032)), 10, .035, col=b, glow=.8, cover=.40), eye=eye(b), mane=(lambda c: (fur((.010, .012, .02), (.08, .14, .26))(c), setattr(c, 'emit', ss(.55, 1., c.b)*.6))[0]), barding=cloth((.010, .012, .020), 'rune', .06, (.20, .26, .36), sides=True, tear=.26, folds=.8), plate=metal(A(.055, .06, .07), rust=.03, trim='rune', trimw=.02, trimcol=A(.22, .3, .42)), horn=metal(A(.06, .065, .08), rust=0)); return s, p, m, dict(glow='#6fb8ff', seat=[0, round(float(top(zc))+.03, 3), round(float(zc)-.02, 3)], seatBone='Torso2', mats=mn), HCL
def shell_(s, c, mat): # face plate
    P = [[A(c[0], c[1], z)+(lambda d: d*(s.reach((c[0], c[1], z), d)+.010))(A(math.sin(a*D2), math.cos(a*D2), 0)) for a in np.linspace(-72, 72, 11)] for z in np.linspace(c[2]-.10, c[2]+.24, 8)]; g = grid(np.array(P)[::-1], mat=mat, wt=s.near, lip=.005); q = g.f[len(g.f)//2]; return g if np.cross(g.v[q[1]]-g.v[q[0]], g.v[q[2]]-g.v[q[0]])[1] > 0 else grid(np.array(P), mat=mat, wt=s.near, lip=.005)
def spike_(s, b, d, L, r, mat, bn): d = nrm(A(*d)); t = np.linspace(0, 1, 7); return tube(np.array([A(*b)+d*L*q for q in t]), r*(1-t*.96), 7, mat=mat, JW=rigid(s, 63, (bn, 1)))
BEASTS = dict(wolf=lambda: wolf('wolf'), hound=lambda: wolf('hound'), snowwolf=lambda: wolf('snowwolf'), moonwolf=lambda: wolf('moonwolf'), ayelet=ayelet, horse=horse)
if __name__ == '__main__':
    out, prev = sys.argv[1:3]
    for n in sys.argv[3:]: s, p, m, meta, cl = BEASTS[n](); geo = n not in ('hound', 'snowwolf'); out_(n, s, p, m, out, 1024 if n in ('ayelet', 'moonwolf', 'horse') else 768, meta, c := s.clips(cl), geo, prev); print({k: q.get('v') for k, q in c.items() if q.get('v')})
