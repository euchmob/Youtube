"""Armour workshop: builds dressed, skinned characters from the CC0 base bodies.
All geometry lives in numpy in game space (x = character's left, y = up, z = forward), bodies stand in T-pose."""
import bpy, math, numpy as np, json, base64, io, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
from scipy import ndimage as ndi
from numba import njit, prange
from PIL import Image, ImageDraw

SRC = os.environ.get('CHAR_SRC', '/home/user/clintcan/3d-fighter/assets/characters/')
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))
lerp = lambda a, b, t: a+(b-a)*t
nrm = lambda v: v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
A = lambda *q: np.array(q, float)

# ------------------------------------------------------------------ base bodies
class Body:
    def __init__(s, sex='m', lod=1, shape=None):
        s.sex = sex; f = SRC+('base/Superhero_Male_FullBody.gltf' if sex == 'm' else 'base/Superhero_Female_FullBody.gltf')
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f)
        arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]; s.bones = [b.name for b in arm.data.bones]; s.bi = {n: i for i, n in enumerate(s.bones)}
        g = lambda p: A(p[0], p[2], -p[1]); s.par = [s.bi[b.parent.name] if b.parent else -1 for b in arm.data.bones]; s.head = np.array([g(b.head_local) for b in arm.data.bones]); s.rest = None
        for d in 'lr':
            for n, b, p in (('pad_', 'upperarm_', 'clavicle_'), ('elb_', 'lowerarm_', 'upperarm_'), ('kne_', 'calf_', 'thigh_')): s.bi[n+d] = len(s.bones); s.bones.append(n+d); s.par.append(s.bi[p+d]); s.head = np.vstack([s.head, s.head[s.bi[b+d]]])
        s.meshes = {}
        for o in list(bpy.data.objects):
            if o.type != 'MESH' or o.name.startswith('Icosphere'): continue
            k = lod if 'uper' in o.name.lower() else min(1, lod*.6)
            if k < 1: md = o.modifiers.new('d', 'DECIMATE'); md.ratio = k; md.use_collapse_triangulate = True; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d')
            m = o.data; v = np.array([g(o.matrix_world@q.co) for q in m.vertices]); F = []; U = []; uv = m.uv_layers[0].data
            for p in m.polygons:
                L = list(p.loop_indices); vs = list(p.vertices)
                if len(vs) == 4: F.append(vs); U.append([tuple(uv[l].uv) for l in L])
                elif len(vs) == 3: F.append(vs+[-1]); U.append([tuple(uv[l].uv) for l in L]+[(0, 0)])
                else:
                    for k in range(1, len(vs)-1): F.append([vs[0], vs[k], vs[k+1], -1]); U.append([tuple(uv[L[q]].uv) for q in (0, k, k+1)]+[(0, 0)])
            J = np.zeros((len(v), 4), int); W = np.zeros((len(v), 4)); names = [vg.name for vg in o.vertex_groups]
            for i, q in enumerate(m.vertices):
                gs = sorted(((s.bi.get(names[e.group], 0), e.weight) for e in q.groups), key=lambda e: -e[1])[:4]
                for k, (b, w) in enumerate(gs): J[i, k] = b; W[i, k] = w
            W /= np.maximum(W.sum(1, keepdims=True), 1e-9); key = 'body' if 'uper' in o.name.lower() or 'SuperHero' in o.name else o.name; s.meshes[key] = dict(v=v, f=np.array(F), uv=np.array(U), J=J, W=W)
        if shape: s.reshape(shape)
        b = s.meshes['body']; s.v = b['v']; s.f = b['f']; s.uv = b['uv']; s.J = b['J']; s.W = b['W']; s.kd = cKDTree(s.v); s.n = vnormals(s.v, s.f)
        s.main = s.J[np.arange(len(s.v)), 0]; s.bv = {}
        T = lambda f: any(k in f for k in ('pelvis', 'spine', 'neck', 'clavicle')); s.region('torso', T, .5); s.region('trunk', lambda n: T(n) or 'thigh' in n, .5); s.region('head', lambda n: n in ('Head',), .5); s.region('all', lambda n: True, -1)
        for d in 'lr': s.region('arm_'+d, lambda n, d=d: n.endswith('_'+d) and any(k in n for k in ('upperarm', 'lowerarm', 'hand')), .45); s.region('leg_'+d, lambda n, d=d: n.endswith('_'+d) and any(k in n for k in ('thigh', 'calf', 'foot')), .45)
        s.eyes = s.meshes.get('Eyes'); s.brows = s.meshes.get('Eyebrows')
    def reshape(s, sh):
        """sh: {bone or prefix: (length, thickness)} or a number for both; also 'bend': {bone: (axis, angle)} is not needed here"""
        n = len(s.bones); L = np.ones(n); T = np.ones(n)
        for i, b in enumerate(s.bones):
            for k, q in sh.items():
                if b == k or b[:-2] == k or (k.endswith('*') and b.startswith(k[:-1])): L[i], T[i] = (q if isinstance(q, tuple) else (q, q))
        ax = np.zeros((n, 3)); ch = [[j for j in range(n) if s.par[j] == i] for i in range(n)]
        for i in range(n):
            c = [j for j in ch[i] if 'ball' in s.bones[j] or 'leaf' not in s.bones[j]] or ch[i]; m = [j for j in c if s.bones[j][:4] not in ('pad_', 'elb_', 'kne_') and any(k in s.bones[j] for k in ('spine', 'neck', 'Head', 'middle', 'lowerarm', 'hand', 'calf', 'foot', 'ball', 'upperarm'))] or c; ax[i] = nrm(s.head[m[0]]-s.head[i]) if m else (ax[s.par[i]] if s.par[i] >= 0 else A(0, 1, 0))
            if s.bones[i] in ('Head', 'pelvis', 'neck_01') or 'spine' in s.bones[i]: ax[i] = A(0, 1, 0)
            if 'foot' in s.bones[i] or 'ball' in s.bones[i]: ax[i] = A(0, 0, 1)
        ax[[i for i, b in enumerate(s.bones) if b[:4] in ('pad_', 'elb_', 'kne_')]] = 0; S = np.array([np.eye(3)*T[i]+np.outer(ax[i], ax[i])*(L[i]-T[i]) for i in range(n)]); H = s.head.copy()
        for i in range(n):
            p = s.par[i]
            if p >= 0: H[i] = H[p]+S[p]@(s.head[i]-s.head[p])
        for m in s.meshes.values(): v = m['v']; o = np.zeros_like(v); [np.add(o, m['W'][:, k:k+1]*(H[m['J'][:, k]]+np.einsum('nij,nj->ni', S[m['J'][:, k]], v-s.head[m['J'][:, k]])), out=o) for k in range(4)]; m['v'] = o
        lo = s.meshes['body']['v'][:, 1].min()
        for m in s.meshes.values(): m['v'][:, 1] -= lo
        H[1:, 1] -= lo; s.xf = {s.bones[i]: (S[i], s.head[i].copy(), H[i].copy()) for i in range(n)}; s.head = H
    def region(s, name, fn, thr):
        ok = np.array([fn(n) for n in s.bones]); w = (s.W*ok[s.J]).sum(1); fv = s.f; m = np.array([min(w[i] for i in q if i >= 0) >= thr for q in fv]); polys = [[int(i) for i in q if i >= 0] for q in fv[m]]; s.bv[name] = BVHTree.FromPolygons([tuple(p) for p in s.v], polys)
    def reach(s, region, o, d, mx=.6):
        """distance from o to the outermost surface along d"""
        o = Vector(o); d = Vector(d).normalized(); far = o+d*mx; h = s.bv[region].ray_cast(far, -d, mx); return mx-h[3] if h[0] is not None else 0.0
    def J0(s, n): return s.head[s.bi[n]]
    def near_w(s, P, k=4, allow=None):  # noqa
        """skin weights copied from the closest body surface"""
        ids = np.arange(len(s.v)) if allow is None else np.nonzero(np.array([allow(s.bones[b]) for b in s.main]))[0]; kd = cKDTree(s.v[ids]) if allow else s.kd; d, i = kd.query(P, k=k); i = ids[i]; w = 1/np.maximum(d, 1e-4)**2; w /= w.sum(1, keepdims=True); acc = np.zeros((len(P), len(s.bones)))
        for q in range(k):
            for c in range(4): np.add.at(acc, (np.arange(len(P)), s.J[i[:, q], c]), w[:, q]*s.W[i[:, q], c])
        return top4(acc)
def top4(acc):
    J = np.argsort(-acc, axis=1)[:, :4]; W = np.take_along_axis(acc, J, 1); W[W < .02] = 0; W /= np.maximum(W.sum(1, keepdims=True), 1e-9); return J, W
def vnormals(v, f):
    n = np.zeros_like(v); t = np.concatenate([f[:, [0, 1, 2]], f[f[:, 3] >= 0][:, [0, 2, 3]]]); c = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]])
    for k in range(3): np.add.at(n, t[:, k], c)
    return nrm(n)

# ------------------------------------------------------------------ parts
class Part:
    """v, f (quads, -1 for triangles), uv per corner in metres, pm per corner = (a, b) in 0..1 along the piece, mat name, weights"""
    def __init__(s, v, f, uv, pm, mat, JW, sharp=38, pack=True, src=None, tag=''): s.v = np.asarray(v, float); s.f = np.asarray(f, int).reshape(-1, 4); s.uv = np.asarray(uv, float); s.pm = np.asarray(pm, float); s.mat = mat; s.J, s.W = JW; s.sharp = sharp; s.pack = pack; s.src = src; s.size = (1., 1.); s.tag = tag; s.fm = None
    def move(s, fn): s.v = fn(s.v); return s
    def mirror(s, B):
        """the same piece on the other side, sharing its texture space"""
        sw = np.array([B.bi.get(n[:-2]+('_r' if n.endswith('_l') else '_l'), i) if n[-2:] in ('_l', '_r') else i for i, n in enumerate(B.bones)]); f = s.f.copy(); uv = s.uv.copy(); pm = s.pm.copy(); t = f[:, 3] < 0
        f[~t] = f[~t][:, ::-1]; uv[~t] = uv[~t][:, ::-1]; pm[~t] = pm[~t][:, ::-1]; f[t, :3] = f[t][:, [2, 1, 0]]; uv[t, :3] = uv[t][:, [2, 1, 0]]; pm[t, :3] = pm[t][:, [2, 1, 0]]
        p = Part(s.v*A(-1, 1, 1), f, uv, pm, s.mat, (sw[s.J], s.W.copy()), s.sharp, False, s, s.tag); p.size = s.size; p.fm = s.fm; return p
def rigid(B, n, *bw):
    J = np.zeros((n, 4), int); W = np.zeros((n, 4))
    for k, (b, w) in enumerate(bw): J[:, k] = B.bi[b]; W[:, k] = w
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9); return J, W
def grid(P, closed=False, mat='steel', JW=None, B=None, bone=None, sharp=38, flip=False, wt=None, lip=0, lipends=(1, 1), tag='', size=None):
    """surface from rows of points P[r, s, 3]; closed joins the last column to the first. lip folds the end rows inwards to show thickness"""
    P = np.asarray(P, float)
    if lip:
        nr = vn_grid(P, closed, flip); rows = [P]; k = lip
        if lipends[0]: rows.insert(0, (P[0]-nr[0]*k)[None])
        if lipends[1]: rows.append((P[-1]-nr[-1]*k)[None])
        P = np.concatenate(rows)
    R, S = P.shape[:2]; v = P.reshape(-1, 3); C = S if closed else S-1; f = []; uv = []; pm = []
    dr = np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1); vr = np.concatenate([[0], np.cumsum(dr)]); Q = np.concatenate([P, P[:, :1]], 1) if closed else P; ds = np.linalg.norm(np.diff(Q, axis=1), axis=2); us = np.concatenate([np.zeros((R, 1)), np.cumsum(ds, 1)], 1); us -= us[:, -1:]*.5; um = us.mean(0)
    for r in range(R-1):
        for c in range(C):
            d = (c+1) % S; q = [r*S+c, r*S+d, (r+1)*S+d, (r+1)*S+c]; t = [(um[c]*.35+us[r, c]*.65, vr[r]), (um[c+1]*.35+us[r, c+1]*.65, vr[r]), (um[c+1]*.35+us[r+1, c+1]*.65, vr[r+1]), (um[c]*.35+us[r+1, c]*.65, vr[r+1])]; p = [(c/C, r/(R-1)), ((c+1)/C, r/(R-1)), ((c+1)/C, (r+1)/(R-1)), (c/C, (r+1)/(R-1))]
            if flip: q = q[::-1]; t = t[::-1]; p = p[::-1]
            f.append(q); uv.append(t); pm.append(p)
    if wt is not None: JW = wt(v)
    elif JW is None: JW = rigid(B, len(v), (bone, 1)) if bone else B.near_w(v)
    p = Part(v, f, uv, pm, mat, JW, sharp, tag=tag); p.size = (abs(us[:, -1]*2).mean(), vr[-1]); return p
def vn_grid(P, closed, flip=False):
    a = np.roll(P, -1, 1)-np.roll(P, 1, 1); 
    if not closed: a[:, 0] = P[:, 1]-P[:, 0]; a[:, -1] = P[:, -1]-P[:, -2]
    b = np.gradient(P, axis=0); n = nrm(np.cross(a, b)); return -n if flip else n
def weld_poles(p):  # drop zero-area quads that touch a pole
    keep = []; 
    for i, q in enumerate(p.f):
        a = p.v[q]; e = [np.linalg.norm(a[k]-a[(k+1) % 4]) for k in range(4)]
        z = [k for k in range(4) if e[k] < 1e-6]
        if len(z) == 1: k = z[0]; ix = [j for j in range(4) if j != (k+1) % 4]; keep.append((q[ix].tolist()+[-1], p.uv[i][ix].tolist()+[[0, 0]], p.pm[i][ix].tolist()+[[0, 0]]))
        elif not z: keep.append((q.tolist(), p.uv[i].tolist(), p.pm[i].tolist()))
    p.f = np.array([k[0] for k in keep]); p.uv = np.array([k[1] for k in keep]); p.pm = np.array([k[2] for k in keep]); return p
def lathe(prof, seg=16, c=(0, 0, 0), sx=1, sz=1, a0=0, a1=2*np.pi, **k):
    """prof: [(radius, y)] bottom to top around +y"""
    cl = abs(a1-a0-2*np.pi) < 1e-6; a = np.linspace(a0, a1, seg+1)[:seg if cl else seg+1]; P = np.array([[(c[0]+math.sin(t)*r*sx, c[1]+y, c[2]+math.cos(t)*r*sz) for t in a] for r, y in prof]); return weld_poles(grid(P, cl, **k))
def tube(pts, rad, seg=8, squash=1, caps=True, up=None, **k):
    pts = np.asarray(pts, float); n = len(pts); rad = np.broadcast_to(np.asarray(rad, float), (n,)); T = nrm(np.gradient(pts, axis=0)); u = A(0, 1, 0) if up is None else np.asarray(up, float); 
    if abs(T[0]@u) > .9: u = A(0, 0, 1)
    rows = []; 
    for i in range(n):
        s = nrm(np.cross(T[i], u)); u = np.cross(s, T[i]); a = np.linspace(0, 2*np.pi, seg, endpoint=False); rows.append(pts[i]+(s*np.cos(a)[:, None]+u*np.sin(a)[:, None]*squash)*rad[i])
    if caps: rows = [np.repeat(pts[:1], seg, 0)-T[0]*rad[0]*.02]+rows+[np.repeat(pts[-1:], seg, 0)+T[-1]*rad[-1]*.02]
    return weld_poles(grid(np.array(rows), True, flip=True, **k))
def slab(outline, th, frame, mat='steel', bevel=.0, **k):
    """flat plate from a 2D outline; frame = (origin, x axis, y axis)"""
    o, X, Y = [np.asarray(q, float) for q in frame]; N = nrm(np.cross(X, Y)); q = np.asarray(outline, float); c = q.mean(0); inner = c+(q-c)*(1-bevel); f3 = lambda p, d: o+p[:, :1]*X+p[:, 1:2]*Y+N*d; h = th/2; rows = [np.repeat(f3(c[None], -h), len(q), 0), f3(inner, -h), f3(q, -h*.35), f3(q, h*.35), f3(inner, h), np.repeat(f3(c[None], h), len(q), 0)]; return weld_poles(grid(np.array(rows), True, mat, **k))
def curve(pts, n):
    """Catmull-Rom through points"""
    p = np.asarray(pts, float); p = np.vstack([2*p[0]-p[1], p, 2*p[-1]-p[-2]]); m = len(p)-3; o = []
    for t in np.linspace(0, m, n):
        i = min(int(t), m-1); u = t-i; a, b, c, d = p[i:i+4]; o.append(.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u**3))
    return np.array(o)

# ------------------------------------------------------------------ limb and torso measuring
class Limb:
    """radius of the body around an axis, sampled on demand"""
    def __init__(s, B, region, a, b, up):
        s.B = B; s.a = np.asarray(a, float); s.b = np.asarray(b, float); s.d = s.b-s.a; s.L = np.linalg.norm(s.d); s.d = s.d/s.L; s.f = nrm(np.asarray(up, float)-s.d*(np.asarray(up, float)@s.d)); s.s = np.cross(s.f, s.d); s.reg = region
    def r(s, t, a): o = s.a+s.d*t*s.L; d = s.f*math.cos(a)+s.s*math.sin(a); return s.B.reach(s.reg, o, d, .4)
    def loft(s, ts, fn, seg=14, gap=.008, smooth=1.2, a0=0, a1=2*np.pi, tilt=None, **k):
        """fn(t, a, r) -> radius; a = 0 points along `up`"""
        cl = abs(a1-a0-2*np.pi) < 1e-6; an = np.linspace(a0, a1, seg+1)[:seg if cl else seg+1]; R = np.array([[s.r(t, a) for a in an] for t in ts])
        if smooth: R = ndi.gaussian_filter(R, (smooth*.6, smooth), mode=('nearest', 'wrap' if cl else 'nearest'))
        P = np.array([[s.a+s.d*(t*s.L+(tilt(a) if tilt else 0))+(s.f*math.cos(a)+s.s*math.sin(a))*fn(t, a, R[i, j]+gap) for j, a in enumerate(an)] for i, t in enumerate(ts)]); return grid(P, cl, flip=True, B=s.B, **k)
def torso_rings(B, ys, seg=40, cap=.205, gap=.014, zc=None):
    """measured torso outline without the arms; angle 0 = front, +90 deg = character's left"""
    an = np.linspace(0, 2*np.pi, seg, endpoint=False); o = np.zeros((len(ys), seg)); C = []
    for i, y in enumerate(ys):
        z0 = B.reach('trunk', (0, y, 0), (0, 0, 1)); z1 = B.reach('trunk', (0, y, 0), (0, 0, -1)); c = (z0-z1)/2 if zc is None else zc(y); C.append(c)
        for j, a in enumerate(an):
            r = B.reach('trunk', (0, y, c), (math.sin(a), 0, math.cos(a)), .5); lim = cap/max(abs(math.sin(a)), 1e-3); o[i, j] = min(r, lim)+gap
    o = ndi.gaussian_filter(o, (1.0, 1.2), mode=('nearest', 'wrap')); return an, o, np.array(C)
def ring_pts(an, R, ys, C, dy=None):
    P = np.zeros(R.shape+(3,)); 
    for i, y in enumerate(ys): P[i, :, 0] = np.sin(an)*R[i]; P[i, :, 1] = y+(0 if dy is None else dy[i]); P[i, :, 2] = C[i]+np.cos(an)*R[i]
    return P
def hip_w(B, lo=.55, hi=1.06, k=.75, calf=None):
    """weights for skirts: pelvis at the top, thighs (and calves) towards the hem, split left and right"""
    def f(v):
        acc = np.zeros((len(v), len(B.bones))); t = k*ss(hi, lo, v[:, 1]); side = ss(-.11, .11, v[:, 0]); c = np.zeros(len(v)) if calf is None else calf[2]*ss(calf[0], calf[1], v[:, 1]); acc[:, B.bi['pelvis']] = 1-t; acc[:, B.bi['thigh_l']] = t*(1-c)*side; acc[:, B.bi['thigh_r']] = t*(1-c)*(1-side); acc[:, B.bi['calf_l']] = t*c*side; acc[:, B.bi['calf_r']] = t*c*(1-side); return top4(acc)
    return f
def rot(axis, a):
    x, y, z = nrm(np.asarray(axis, float)); c, s = math.cos(a), math.sin(a); C = 1-c; return np.array([[c+x*x*C, x*y*C-z*s, x*z*C+y*s], [y*x*C+z*s, c+y*y*C, y*z*C-x*s], [z*x*C-y*s, z*y*C+x*s, c+z*z*C]])
def posed(B, p, bone, R, share):
    """the piece was modelled with `bone` turned by R about its joint; share(v) = its weight on that bone, the rest goes to its parent chain. Returns T-pose geometry"""
    o = B.J0(bone); v = p.v; w = np.clip(share(v), 0, 1); M = np.eye(3)[None]*(1-w)[:, None, None]+R[None]*w[:, None, None]; p.v = o+np.einsum('nij,nj->ni', np.linalg.inv(M), v-o); acc = np.zeros((len(v), len(B.bones))); acc[:, B.bi[bone]] = w; par = B.par[B.bi[bone]]; acc[:, par] = (1-w)*.6; acc[:, B.par[par]] = (1-w)*.4; p.J, p.W = top4(acc); return p
def body_part(B, pred, mat, off=0., tag='', smooth=0):
    """faces of the naked body chosen by pred(face centre, main bone name) and pushed out by off"""
    v = B.v.copy()
    if off: v = v+B.n*(off if np.isscalar(off) else off(B.v)[:, None])
    m = np.array([bool(pred(B.v[[i for i in q if i >= 0]].mean(0), B.bones[B.main[q[0]]])) for q in B.f]); f = B.f[m]; uv = B.uv[m]; ids = np.unique(f[f >= 0]); re = -np.ones(len(v)+1, int); re[ids] = np.arange(len(ids)); f = np.where(f >= 0, re[f], -1); v = v[ids]
    if smooth:
        nb = [set() for _ in ids]; [(nb[q[k]].add(q[(k+1) % len(q)]), nb[q[(k+1) % len(q)]].add(q[k])) for q in [[i for i in g if i >= 0] for g in f] for k in range(len(q))]
        for _ in range(smooth): v = np.array([v[i]*.5+v[list(n)].mean(0)*.5 if n else v[i] for i, n in enumerate(nb)])
    c = v[f[:, 0]]; ar = 0; ua = 0
    for q, u in zip(f, uv): a, b, d = v[q[0]], v[q[1]], v[q[2]]; ar += np.linalg.norm(np.cross(b-a, d-a)); ua += abs((u[1][0]-u[0][0])*(u[2][1]-u[0][1])-(u[1][1]-u[0][1])*(u[2][0]-u[0][0]))
    p = Part(v, f, uv*math.sqrt(ar/max(ua, 1e-9)), uv.copy(), mat, (B.J[ids], B.W[ids]), 180, tag=tag); return p
def extra(B, m, mat, scale=1):
    d = B.meshes[m] if isinstance(m, str) else m; p = Part(d['v'], d['f'], d['uv']*.12*scale, d['uv'], mat, (d['J'], d['W']), 180); return p
def load_hair(B, name, mat='hair', bone='Head', fit=None, grow=1.0, d=(0, 0, 0)):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=SRC+'hair/'+name+'.gltf'); o = [q for q in bpy.data.objects if q not in before and q.type == 'MESH' and q.name != 'Icosphere' and not q.name.startswith('Icosphere')][0]; m = o.data; v = np.array([(lambda q: A(q[0], q[2], -q[1]))(o.matrix_world@q.co) for q in m.vertices]); F = []; U = []; uv = m.uv_layers[0].data
    for p in m.polygons:
        L = list(p.loop_indices); vs = list(p.vertices)
        for k in range(1, len(vs)-1): F.append([vs[0], vs[k], vs[k+1], -1]); U.append([tuple(uv[L[q]].uv) for q in (0, k, k+1)]+[(0, 0)])
    o0 = A(0, 1.72, 0) if B.sex == 'm' else A(0, 1.67, 0); v = o0+(v-o0)*grow+A(*d)
    if fit: v = fit(v)
    if getattr(B, 'xf', None): S, h0, h1 = B.xf['Head']; v = h1+(v-h0)@S.T
    return Part(v, F, np.array(U)*.3, np.array(U), mat, rigid(B, len(v), (bone, 1)), 180)
