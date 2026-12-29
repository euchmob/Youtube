"""Texture painting in UV space: packs the pieces into one atlas, bakes occlusion, paints materials, exports for the game."""
from lib import *

@njit(cache=True)
def _h3(x, y, z, s):
    n = (x*374761393+y*668265263+z*2147483647+s*1274126177) & 0xffffffff; n = ((n ^ (n >> 13))*1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffffff)/16777215.0
@njit(cache=True, parallel=True)
def noise3(P, f, s=0):
    o = np.empty(len(P))
    for i in prange(len(P)):
        x = P[i, 0]*f; y = P[i, 1]*f; z = P[i, 2]*f; xi = math.floor(x); yi = math.floor(y); zi = math.floor(z); u = x-xi; v = y-yi; w = z-zi; u = u*u*u*(u*(u*6-15)+10); v = v*v*v*(v*(v*6-15)+10); w = w*w*w*(w*(w*6-15)+10); r = 0.0
        for a in range(2):
            for b in range(2):
                for c in range(2): r += (u if a else 1-u)*(v if b else 1-v)*(w if c else 1-w)*_h3(int(xi)+a, int(yi)+b, int(zi)+c, s)
        o[i] = r
    return o
def fbm(P, f, o=4, s=0, g=.5):
    r = 0; a = 1; t = 0
    for i in range(o): r = r+a*noise3(P, f, s+i*17); t += a; a *= g; f *= 2.03
    return r/t
@njit(cache=True, parallel=True)
def cells3(P, f, s=0):
    """Worley noise: distance to the nearest point and gap to the second"""
    n = len(P); a = np.empty(n); b = np.empty(n); c = np.empty(n)
    for i in prange(n):
        x = P[i, 0]*f; y = P[i, 1]*f; z = P[i, 2]*f; X = math.floor(x); Y = math.floor(y); Z = math.floor(z); d1 = 9.0; d2 = 9.0; id_ = 0.0
        for dx in range(-1, 2):
            for dy in range(-1, 2):
                for dz in range(-1, 2):
                    q = int(X)+dx; r = int(Y)+dy; t = int(Z)+dz; px = q+_h3(q, r, t, s); py = r+_h3(q, r, t, s+1); pz = t+_h3(q, r, t, s+2); d = math.sqrt((px-x)**2+(py-y)**2+(pz-z)**2)
                    if d < d1: d2 = d1; d1 = d; id_ = _h3(q, r, t, s+3)
                    elif d < d2: d2 = d
        a[i] = d1; b[i] = d2-d1; c[i] = id_
    return a, b, c
@njit(cache=True)
def raster(uv, at, ed, res, out, idx):
    K = at.shape[2]
    for t in range(len(uv)):
        x0, y0 = uv[t, 0]; x1, y1 = uv[t, 1]; x2, y2 = uv[t, 2]; D = (x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(D) < 1e-12: continue
        l0 = math.hypot(x2-x1, y2-y1); l1 = math.hypot(x0-x2, y0-y2); l2 = math.hypot(x1-x0, y1-y0); aD = abs(D)
        for py in range(max(0, int(min(y0, y1, y2)-.5)), min(res-1, int(max(y0, y1, y2)+1.5))+1):
            for px in range(max(0, int(min(x0, x1, x2)-.5)), min(res-1, int(max(x0, x1, x2)+1.5))+1):
                X = px+.5; Y = py+.5; b = ((X-x0)*(y2-y0)-(x2-x0)*(Y-y0))/D; c = ((x1-x0)*(Y-y0)-(X-x0)*(y1-y0))/D; a = 1-b-c; e = -.75/max(1.0, math.sqrt(aD))
                if a < e or b < e or c < e: continue
                inside = a >= -1e-6 and b >= -1e-6 and c >= -1e-6
                if idx[py, px] >= 0 and not inside: continue
                idx[py, px] = t
                for k in range(K): out[py, px, k] = a*at[t, 0, k]+b*at[t, 1, k]+c*at[t, 2, k]
                d = 99.0
                if ed[t, 0]: d = min(d, abs(a)*aD/max(l0, 1e-6))
                if ed[t, 1]: d = min(d, abs(b)*aD/max(l1, 1e-6))
                if ed[t, 2]: d = min(d, abs(c)*aD/max(l2, 1e-6))
                out[py, px, K] = d

def corner_normals(p):
    v, f = p.v, p.f; tri = f[:, 3] < 0; a = v[f[:, 1]]-v[f[:, 0]]; b = v[f[:, 2]]-v[f[:, 0]]; fn = np.cross(a, b); q = ~tri; fn[q] += np.cross(v[f[q, 2]]-v[f[q, 0]], v[f[q, 3]]-v[f[q, 0]]); ar = np.linalg.norm(fn, axis=1); un = nrm(fn); cs = math.cos(math.radians(p.sharp)); inc = {}
    key = np.round(v, 5); _, wid = np.unique(key, axis=0, return_inverse=True); wid = wid.ravel()
    for i, g in enumerate(f):
        for k in range(3 if g[3] < 0 else 4): inc.setdefault(wid[g[k]], []).append(i)
    N = np.zeros((len(f), 4, 3)); E = np.zeros((len(f), 4), bool); em = {}
    for i, g in enumerate(f):
        n = 3 if g[3] < 0 else 4
        for k in range(n): ids = inc[wid[g[k]]]; m = [j for j in ids if un[j]@un[i] >= cs]; N[i, k] = (fn[m]).sum(0) if m else fn[i]; e = (wid[g[k]], wid[g[(k+1) % n]]); em.setdefault((min(e), max(e)), []).append((i, k))
    for e, L in em.items():
        if len(L) == 1 or any(un[L[0][0]]@un[q[0]] < cs for q in L[1:]):
            for i, k in L: E[i, k] = True
    if p.tag != 'skin': p.E = E
    else: p.E = E & False
    p.N = nrm(N); return p

class Atlas:
    def __init__(s, parts, res=1024, name='char', aod=.22, aos=24, aores=None):
        s.parts = parts; s.res = res; s.name = name; uq = [p for p in parts if p.src is None]; s.uq = uq
        for p in parts: corner_normals(p)
        # pack
        bpy.ops.wm.read_factory_settings(use_empty=True); s.obU = s.mkobj('U', uq, True); rest = [p for p in parts if p.src is not None]; s.obO = s.mkobj('O', rest, False) if rest else None
        bpy.context.view_layer.objects.active = s.obU; s.obU.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, margin_method='FRACTION', margin=.0035, shape_method='AABB' if len(uq) > 160 else 'CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
        L = s.obU.data.uv_layers[0].data; U = np.zeros(len(L)*2); L.foreach_get('uv', U); U = U.reshape(-1, 2); k = 0
        for p in uq:
            p.UV = np.zeros((len(p.f), 4, 2))
            for i, g in enumerate(p.f): n = 3 if g[3] < 0 else 4; p.UV[i, :n] = U[k:k+n]; k += n
        for p in rest: q = p.src; t = q.f[:, 3] < 0; p.UV = q.UV.copy(); p.UV[~t] = q.UV[~t][:, ::-1]; p.UV[t, :3] = q.UV[t][:, [2, 1, 0]]
        # metres per texel, from the first big part
        a = b = 0
        for p in uq:
            g = p.f; A3 = np.linalg.norm(np.cross(p.v[g[:, 1]]-p.v[g[:, 0]], p.v[g[:, 2]]-p.v[g[:, 0]]), axis=1).sum(); q = p.UV; A2 = np.abs((q[:, 1, 0]-q[:, 0, 0])*(q[:, 2, 1]-q[:, 0, 1])-(q[:, 1, 1]-q[:, 0, 1])*(q[:, 2, 0]-q[:, 0, 0])).sum(); a += A3; b += A2
        s.mpt = math.sqrt(a/max(b, 1e-9))/res; s.fill = b*.5*2
        # rasterise
        T = []; At = []; Ed = []; Pi = []
        for pi, p in enumerate(uq):
            tr = [(0, 1, 2)]; 
            for i, g in enumerate(p.f):
                n = 3 if g[3] < 0 else 4
                for c in ([(0, 1, 2)] if n == 3 else [(0, 1, 2), (0, 2, 3)]):
                    T.append([(p.UV[i, k, 0]*res, (1-p.UV[i, k, 1])*res) for k in c]); At.append([np.concatenate([p.v[g[k]], p.N[i, k], p.pm[i, k]]) for k in c]); e = lambda x, y: (y-x) % n == 1 and p.E[i, x] or (x-y) % n == 1 and p.E[i, y]; Ed.append([e(c[1], c[2]), e(c[2], c[0]), e(c[0], c[1])]); Pi.append(pi)
        out = np.zeros((res, res, 9)); idx = -np.ones((res, res), np.int64); raster(np.array(T, float), np.array(At, float), np.array(Ed, bool), res, out, idx); s.idx = idx; s.P = out[..., :3]; s.N = nrm(out[..., 3:6]); s.pm = out[..., 6:8]; s.edge = np.minimum(out[..., 8]*s.mpt, 1); s.pid = np.where(idx >= 0, np.array(Pi)[idx], -1)
        s.ao = s.bake(aores or min(res, 512), aod, aos)
        for i, p in enumerate(uq):
            if p.tag == 'cape': s.ao[s.pid == i] = .92
    def mkobj(s, name, parts, uv):
        V = []; F = []; o = 0; U = []
        for p in parts:
            V.append(p.v); d = getattr(p, 'dens', 1); ctr = p.uv.reshape(-1, 2).mean(0)
            for g, u in zip(p.f, p.uv): n = 3 if g[3] < 0 else 4; F.append([int(q)+o for q in g[:n]]); U.append((u[:n]-ctr)*d)
            o += len(p.v)
        V = np.concatenate(V); m = bpy.data.meshes.new(name); m.from_pydata([(q[0], -q[2], q[1]) for q in V], [], F); ob = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(ob)
        if uv:
            l = m.uv_layers.new(name='UV'); off = 0; x = 0; flat = []
            sizes = {}; k = 0
            for p in parts:  # keep islands apart so that none are welded together
                for _ in p.f: flat.append(U[k]+A(x, 0)); k += 1
                x += 7.3
            l.data.foreach_set('uv', np.concatenate(flat).ravel())
        return ob
    def bake(s, r, dist, samples):
        sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = False
        if sc.world is None: sc.world = bpy.data.worlds.new('w')
        sc.world.light_settings.distance = dist; im = bpy.data.images.new('ao', r, r, float_buffer=False); mt = bpy.data.materials.new('b'); mt.use_nodes = True; nd = mt.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = im; mt.node_tree.nodes.active = nd; s.obU.data.materials.append(mt); sc.render.bake.margin = 6; bpy.ops.object.select_all(action='DESELECT'); s.obU.select_set(True); bpy.context.view_layer.objects.active = s.obU; bpy.ops.object.bake(type='AO')
        a = np.zeros(r*r*4, np.float32); im.pixels.foreach_get(a); a = a.reshape(r, r, 4)[::-1, :, 0]; a = ndi.gaussian_filter(a, .6)
        return ndi.zoom(a, s.res/r, order=1) if r != s.res else a
    def paint(s, mats):
        R = s.res; alb = np.zeros((R, R, 3)); rough = np.ones((R, R))*.9; metal = np.zeros((R, R)); emit = np.zeros((R, R)); alpha = np.ones((R, R)); h = np.zeros((R, R)); aoK = np.ones((R, R))
        for pi, p in enumerate(s.uq):
            m = s.pid == pi
            if not m.any(): continue
            c = Ctx(); c.P = s.P[m]; c.N = s.N[m]; c.a = np.clip(s.pm[m][:, 0], 0, 1) if p.tag != 'skin' else s.pm[m][:, 0]; c.b = s.pm[m][:, 1]; c.w, c.l = p.size; c.ao = s.ao[m]; c.e = s.edge[m]; c.u = (c.a-.5)*c.w; c.v = c.b*c.l; c.seed = pi*31; c.part = p; c.n = len(c.P); c.mpt = s.mpt
            fn = mats[p.mat] if isinstance(p.mat, str) else p.mat; fn(c); alb[m] = np.clip(c.alb, 0, 1); rough[m] = c.rough; metal[m] = c.metal; emit[m] = c.emit; alpha[m] = c.alpha; h[m] = c.h; aoK[m] = c.aok
        mask = s.pid >= 0; ii = ndi.distance_transform_edt(~mask, return_distances=False, return_indices=True); fill = lambda q: q[ii[0], ii[1]]
        # normals from height, separately per part so that neighbours do not bleed
        hf = fill(h); pf = fill(s.pid); gx = np.zeros((R, R)); gy = np.zeros((R, R)); r = np.roll(hf, -1, 1); l = np.roll(hf, 1, 1); okr = np.roll(pf, -1, 1) == pf; okl = np.roll(pf, 1, 1) == pf; gx = (np.where(okr, r, hf)-np.where(okl, l, hf))/np.maximum(okr.astype(float)+okl, 1); u = np.roll(hf, 1, 0); d = np.roll(hf, -1, 0); oku = np.roll(pf, 1, 0) == pf; okd = np.roll(pf, -1, 0) == pf; gy = (np.where(oku, u, hf)-np.where(okd, d, hf))/np.maximum(oku.astype(float)+okd, 1)
        nx = np.clip(-gx/s.mpt, -1.6, 1.6); ny = np.clip(-gy/s.mpt, -1.6, 1.6); L = np.sqrt(nx*nx+ny*ny+1); nx /= L; ny /= L; sr = lambda q: np.where(q <= .0031308, q*12.92, 1.055*np.power(np.maximum(q, 1e-6), 1/2.4)-.055); to8 = lambda q: (np.clip(q, 0, 1)*255+.5).astype(np.uint8)
        s.C = np.dstack([to8(sr(fill(alb))), to8(fill(alpha))]); s.NR = np.dstack([to8(fill(nx)*.5+.5), to8(fill(ny)*.5+.5), to8(fill(rough))]); s.M = np.dstack([to8(fill((.30+.70*s.ao)*aoK)), to8(fill(emit)), to8(fill(metal))]); s.hasA = bool((alpha < .5).any()); return s
    def save(s, d, q=(84, 86, 80)):
        os.makedirs(d, exist_ok=True); im = Image.fromarray(s.C if s.hasA else s.C[..., :3]); im.save(f'{d}/{s.name}_c.webp', quality=q[0], method=5, alpha_quality=80); Image.fromarray(s.NR).save(f'{d}/{s.name}_n.webp', quality=q[1], method=5); M = Image.fromarray(s.M); M = M.resize((s.res//2, s.res//2), Image.LANCZOS) if s.res > 512 else M; M.save(f'{d}/{s.name}_m.webp', quality=q[2], method=5)
        return [os.path.getsize(f'{d}/{s.name}_{k}.webp')//1024 for k in 'cnm']
    def mesh(s):
        """indexed vertex buffers"""
        V = []; T = []; o = 0
        for p in s.parts:
            for i, g in enumerate(p.f):
                n = 3 if g[3] < 0 else 4; b = o
                for k in range(n): V.append(np.concatenate([p.v[g[k]], p.N[i, k], p.UV[i, k], p.J[g[k]], p.W[g[k]]])); o += 1
                T.append((b, b+1, b+2)); 
                if n == 4: T.append((b, b+2, b+3))
        V = np.array(V); key = np.round(V*A(*[2e4]*3, *[60]*3, *[8192]*2, *[1]*4, *[100]*4)).astype(np.int64); _, fi, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); order = np.argsort(fi); rank = np.empty(len(fi), int); rank[order] = np.arange(len(fi)); V = V[fi[order]]; I = rank[inv][np.array(T)]; I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; return V, I
class Ctx: aok = 1; emit = 0; alpha = 1
def bmesh_json(V, I, skin=True):
    lo = V[:, :3].min(0); sz = np.maximum(V[:, :3].max(0)-lo, 1e-6); e = lambda a: base64.b64encode(a.tobytes()).decode(); d = dict(n=len(V), lo=[round(float(q), 5) for q in lo], sz=[round(float(q), 5) for q in sz], p=e(np.round((V[:, :3]-lo)/sz*65535).astype('<u2')), nr=e(np.round(np.clip(V[:, 3:6], -1, 1)*127).astype('i1')), uv=e(np.round(np.clip(V[:, 6:8], 0, 1)*65535).astype('<u2')), i=e(I.ravel().astype('<u2' if len(V) < 65536 else '<u4')), wide=int(len(V) >= 65536))
    if skin:
        w = np.round(V[:, 12:16]*255); w[:, 0] += 255-w.sum(1); d['j'] = e(V[:, 8:12].astype('u1')); d['w'] = e(np.clip(w, 0, 255).astype('u1'))
    return d

# ------------------------------------------------------------------ patterns
def _tile(name, W=256, H=64):
    S = 4; im = Image.new('L', (W*S, H*S), 0); d = ImageDraw.Draw(im); w = int(3.4*S); line = lambda p, ww=w: d.line([(x*S, y*S) for x, y in p], fill=255, width=ww, joint='curve'); dot = lambda x, y, r: d.ellipse([(x-r)*S, (y-r)*S, (x+r)*S, (y+r)*S], fill=255)
    if name == 'vine':
        line([(x, 32+13*math.sin(x/256*4*math.pi)) for x in range(-4, 262, 2)])
        for k in range(4):
            cx = 32+k*64; up = 1 if k % 2 == 0 else -1; sp = [(cx+(17-t*2.1)*math.cos(t*up+(0 if up > 0 else 0)), 32-up*(-6)+(17-t*2.1)*math.sin(t*up)*.95) for t in np.linspace(0, 6.6, 40)]; line(sp, int(2.8*S)); dot(cx, 32+up*6, 3.4)
            for a in (-.6, .2, 1.): x = cx+24*math.cos(a+1.2*up); y = 32+22*math.sin(a+1.2*up); d.polygon([(x*S, (y-5)*S), ((x+4)*S, y*S), (x*S, (y+5)*S), ((x-4)*S, y*S)], fill=255)
    elif name == 'greek':
        for k in range(4): o = k*64; line([(o-2, 52), (o+8, 52), (o+8, 12), (o+52, 12), (o+52, 40), (o+26, 40), (o+26, 28), (o+38, 28)], int(4*S)); line([(o+8, 52), (o+66, 52)], int(4*S))
    elif name == 'rune':
        r = np.random.RandomState(4)
        for k in range(8):
            x = 16+k*32; line([(x, 10), (x, 54)]); 
            for _ in range(r.randint(1, 4)): y = r.randint(14, 46); a = r.choice([-1, 1]); line([(x, y), (x+a*10, y+r.choice([-9, 9]))])
            if r.rand() < .3: d.ellipse([(x-8)*S, 24*S, (x+8)*S, 40*S], outline=255, width=w)
    elif name == 'flame':
        for k in range(8): x = k*32+16; line(curve([(x-14, 62), (x-9, 36), (x+3, 22), (x-3, 4)], 14).tolist()); line(curve([(x-3, 4), (x+9, 24), (x+8, 42), (x+14, 62)], 14).tolist())
    elif name == 'moon':
        for k in range(4): x = 32+k*64; d.ellipse([(x-17)*S, 15*S, (x+17)*S, 49*S], fill=255); d.ellipse([(x-17+(k+1)*6)*S, 13*S, (x+19+(k+1)*6)*S, 51*S], fill=0); dot(x+32, 32, 3)
    elif name == 'star':
        for k in range(4):
            x = 32+k*64; 
            for a in range(4): t = a*math.pi/4; line([(x-20*math.cos(t)*(1 if a % 2 == 0 else .55), 32-20*math.sin(t)*(1 if a % 2 == 0 else .55)), (x+20*math.cos(t)*(1 if a % 2 == 0 else .55), 32+20*math.sin(t)*(1 if a % 2 == 0 else .55))], int(2.6*S))
            dot(x+32, 32, 4)
    elif name == 'feather':
        for k in range(8): x = k*32; line(curve([(x, 60), (x+10, 40), (x+26, 26), (x+44, 4)], 14).tolist()); [line([(x+6+j*8, 48-j*10), (x+20+j*8, 50-j*10)], int(2*S)) for j in range(4)]
    a = np.asarray(im.resize((W, H), Image.LANCZOS), float)/255; return ndi.gaussian_filter(a, .8, mode='wrap')
TILES = {}
def tile(name, u, v):
    """u in tile widths (repeats), v 0..1 across the band"""
    if name not in TILES: TILES[name] = _tile(name)
    T = TILES[name]; H, W = T.shape; return ndi.map_coordinates(T, [np.clip((1-v)*(H-1), 0, H-1), (u % 1)*W], order=1, mode='grid-wrap')

# ------------------------------------------------------------------ materials
STEEL = A(.50, .50, .52); DARK = A(.16, .165, .18); GOLD = A(.95, .64, .25); SILVER = A(.72, .74, .78); BRONZE = A(.52, .33, .16); IRON = A(.25, .24, .24)
def metal(col=STEEL, wear=.6, rust=.06, dirt=.7, rough=.36, trim=None, trimw=.014, sides=True, trimcol=GOLD, ends=(1, 1), pat=None, patw=0, patcol=None, flute=0, dent=.5, glow=0, glowcol=None, paint=None, riv=0, holes=None):
    """plate metal; trim = raised border along the piece ends (and sides when open); pat = engraved band; flute = number of flutes"""
    col = np.asarray(col, float)
    def f(c):
        n1 = fbm(c.P, 9, 4, c.seed); n2 = fbm(c.P, 46, 4, c.seed+5); n3 = noise3(c.P*A(1, .12, 1), 320, c.seed+9); base = col*(.78+.44*n1)[:, None]; m = np.ones(c.n)*.97; r = rough+(n2-.5)*.26+(n1-.5)*.14; h = (fbm(c.P, 26, 2, 3)-.5)*.0013*dent+(n2-.5)*.00030
        if flute: q = np.abs(np.sin(c.a*math.pi*flute)); h += .0022*q**.6*ss(0, .02, np.minimum(c.v, c.l-c.v)-trimw*1.1); base *= (.72+.28*ss(.0, .35, q))[:, None]
        if paint is not None: # worn paint over metal
            k = ss(.70, .62, n1*.5+n2*.5+ss(.008, .0, c.e)*.24); base = lerp(base, np.asarray(paint)*(.75+.5*n2)[:, None], k[:, None]); m *= 1-.92*k; r = lerp(r, .62, k)
        sc = ss(.76, .9, n3)*ss(.35, .6, n1); base = base*(1+.35*sc*wear)[:, None]; r -= .08*sc
        if trim:
            d = np.full(c.n, 9.); 
            if ends[0]: d = np.minimum(d, c.v)
            if ends[1]: d = np.minimum(d, c.l-c.v)
            if sides and c.a.min() < .02 and not getattr(c.part, 'closed', False): d = np.minimum(d, np.minimum(c.a, 1-c.a)*c.w)
            t = ss(trimw, trimw-.0022, d); bead = np.exp(-((d-trimw)/.0016)**2)+np.exp(-((d-.0022)/.0016)**2); al = np.where(np.minimum(c.v, c.l-c.v) <= np.minimum(c.a, 1-c.a)*c.w, c.u, c.v)
            pp = tile(trim, al/(trimw*4), np.clip(d/trimw, 0, 1)) if trim != 'plain' else np.zeros(c.n); tc = np.asarray(trimcol)*(.72+.4*n2)[:, None]*(.55+.45*np.maximum(pp, bead) if trim != 'plain' else np.ones(c.n))[:, None]; base = lerp(base, tc, t[:, None]); h += t*.0011+t*pp*.0011+bead*.0007; r = lerp(r, .30+(n2-.5)*.2, t)
        if pat:
            q = np.abs(c.u)/max(patw, 1e-3) if patw else c.b; k = ss(1, .94, q); pp = tile(pat, c.v/(patw*8), np.clip(c.u/patw*.5+.5, 0, 1))*k; pc = np.asarray(patcol if patcol is not None else trimcol); base = lerp(base*(1-.28*k)[:, None], pc*(.8+.3*n2)[:, None], (pp*.95)[:, None]); h += pp*.0010+np.exp(-((q-1)/.05)**2)*.0008; r = lerp(r, .3, pp)
            if glow: c.emit = pp*glow
        if riv:
            d = np.minimum(c.v, c.l-c.v); q = np.sqrt(((c.u/riv) % 1-.5)**2*riv*riv+(d-.0125-(trimw if trim else 0))**2); k = ss(.0046, .0036, q); h += k*np.sqrt(np.maximum(1-(q/.005)**2, 0))*.0022; base = base*(1+.35*k-.5*np.exp(-((q-.0052)/.0012)**2))[:, None]
        if holes is not None: k = holes(c); base = base*(1-.96*k)[:, None]; h -= k*.003; m = m*(1-k); r = lerp(r, .9, k)
        ed = ss(.0052, .0008, c.e); h -= .0016*ss(.0045, 0, c.e)**2; base = base*(1+(.55*wear)*ed*(.4+.9*n2))[:, None]; r = r-.10*ed*wear
        ru = ss(.62-rust*.3, .74-rust*.3, n1*.55+n2*.45+(1-c.ao)*.24)*min(1, rust*3.2); base = lerp(base, A(.115, .052, .026)*(.5+1.1*n2)[:, None], ru[:, None]*.85); m *= 1-.85*ru; r = lerp(r, .86, ru); h += ru*(n2-.5)*.0012
        g = ss(.72, .20, c.ao+(n1-.5)*.35)*dirt; base = lerp(base, A(.055, .048, .042), (g*.60)[:, None]); m *= 1-.45*g; r = lerp(r, .82, g)
        c.alb = base; c.rough = np.clip(r, .14, 1); c.metal = m; c.h = h
    return f
def cloth(col=(.12, .13, .16), trim=None, trimw=.03, trimcol=GOLD, sides=False, ends=(1, 0), folds=.6, dirt=.6, grime=(.12, .09, .06), tear=0, stripes=None, center=None, centerw=.05, motif=None, sheen=0, two=None, glow=0, hemlen=.45, fold_n=26):
    col = np.asarray(col, float)
    def f(c):
        U = np.stack([c.a*fold_n, c.b*2.1, np.full(c.n, c.seed*.37)], 1); fo = fbm(U, 1, 3, 4); n1 = fbm(c.P, 13, 4, c.seed); n2 = fbm(c.P, 120, 3, c.seed+4); W = np.stack([c.u*460, c.v*70, np.zeros(c.n)], 1); we = noise3(W, 1, 3)*.5+noise3(W[:, [1, 0, 2]]*A(6.5, .15, 1), 1, 5)*.5
        b = col*(.62+.5*n1+.30*(we-.5)+.55*folds*(fo-.5))[:, None]; r = np.full(c.n, .93-sheen*.4); m = np.zeros(c.n); h = (fo-.5)*.010*folds+(we-.5)*.0007
        if two is not None: k = ss(.44, .56, fbm(U*A(.5, .6, 1), 1, 2, 11)); b = lerp(b, np.asarray(two)*(.7+.6*n1)[:, None], k[:, None])
        if stripes: q = np.abs((c.v/stripes[0]) % 1-.5)*2; k = ss(stripes[1], stripes[1]*.7, q); b = lerp(b, np.asarray(stripes[2])*(.7+.5*n1)[:, None], k[:, None])
        T = np.zeros(c.n)
        if trim:
            d = np.full(c.n, 9.); 
            if ends[0]: d = np.minimum(d, c.v)
            if ends[1]: d = np.minimum(d, c.l-c.v)
            if sides: d = np.minimum(d, np.minimum(c.a, 1-c.a)*c.w)
            t = ss(trimw, trimw-.002, d); al = np.where(np.minimum(c.v if ends[0] else 9, c.l-c.v if ends[1] else 9) <= (np.minimum(c.a, 1-c.a)*c.w if sides else 9), c.u, c.v); pp = tile(trim, al/(trimw*4), np.clip(d/trimw, 0, 1)) if trim != 'plain' else np.full(c.n, .8); bead = np.exp(-((d-trimw)/.0022)**2)+np.exp(-((d-.003)/.0025)**2); k = np.clip(np.maximum(pp, bead), 0, 1)*t; T = np.maximum(T, k); b = b*(1-.35*t)[:, None]
        if center:
            q = np.abs(c.u)/centerw; k = tile(center, c.v/(centerw*8), np.clip(c.u/centerw*.5+.5, 0, 1))*ss(1, .95, q); bead = np.exp(-((q-1)/.06)**2); T = np.maximum(T, np.maximum(k, bead)*(q < 1.2)); b = b*(1-.3*(q < 1))[:, None]
        if motif is not None: k = motif(c); T = np.maximum(T, k)
        tc = np.asarray(trimcol); b = lerp(b, tc*(.55+.6*n2)[:, None], (T*.94)[:, None]); m = T*.62; r = lerp(r, .42, T); h += T*.0011
        if glow: c.emit = T*glow
        lo = ss(hemlen, 0, c.P[:, 1]+(n1-.5)*.3)*dirt if grime is not None else 0; b = lerp(b, np.asarray(grime if grime is not None else (0, 0, 0))*(.6+.8*n1)[:, None], (lo*.75*np.ones(c.n))[:, None]); g = ss(.8, .2, c.ao); b *= (1-.45*g)[:, None]
        if tear: e = c.v if ends[0] or True else c.v; q = e/max(tear, 1e-3)+(fbm(np.stack([c.a*40, c.b*5, np.full(c.n, 3.)], 1), 1, 3, 9)-.32)*1.5-.35; c.alpha = (q > 0).astype(float); b *= (1-.4*ss(.5, 0, q))[:, None]
        c.alb = b; c.rough = r; c.metal = m; c.h = h
    return f
def leather(col=(.10, .055, .03), stitch=True, wear=.5, studs=0, dirt=.5, stripes=0):
    col = np.asarray(col, float)
    def f(c):
        n1 = fbm(c.P, 14, 4, c.seed); n2 = fbm(c.P, 95, 3, c.seed+3); ce = cells3(c.P, 210, c.seed)[1]; b = col*(.6+.8*n1)[:, None]; r = .62+.22*(n2-.5); h = -(ss(.16, .0, ce))*.00022+(fbm(c.P, 34, 3, 8)-.5)*.0014; m = np.zeros(c.n)
        if stripes: q = np.abs((c.v/stripes) % 1-.5)*2; h += .0022*ss(1, .82, q); b *= (.6+.4*ss(1, .86, q))[:, None]
        d = np.minimum(c.v, c.l-c.v)
        if stitch and c.l > .03: k = np.exp(-((d-.007)/.0011)**2)*(np.sin(c.u*900) > -.2); b = lerp(b, col*2.6+.05, (k*.8)[:, None]); h += k*.0006-.0006*np.exp(-((d-.007)/.002)**2)
        e = ss(.005, .0005, c.e)*wear; b = b*(1+1.3*e*n2)[:, None]; h -= .0014*ss(.004, 0, c.e)**2
        if studs: x = (c.u/studs+.5*(np.floor(c.v/studs) % 2)) % 1-.5; y = (c.v/studs) % 1-.5; q = np.sqrt(x*x+y*y)*studs; k = ss(.0052, .0042, q); b = lerp(b, A(.55, .5, .42)*(.7+.5*n2)[:, None], k[:, None]); m = k*.95; r = lerp(r, .35, k); h += k*np.sqrt(np.maximum(1-(q/.0055)**2, 0))*.0022
        g = ss(.8, .25, c.ao)*dirt; b *= (1-.6*g)[:, None]; c.alb = b; c.rough = np.clip(r, .3, 1); c.metal = m; c.h = h
    return f
def mail(col=(.34, .34, .35), s=.0095, dirt=.7, rust=.2):
    col = np.asarray(col, float)
    def f(c):
        P = c.P; ax = np.abs(c.N); u = np.where(ax[:, 0] > ax[:, 2], P[:, 2], P[:, 0]); v = np.where(ax[:, 1] > .75, P[:, 2], P[:, 1]); arm = np.abs(P[:, 0]) > .24; u = np.where(arm, P[:, 0], u); v = np.where(arm, np.where(ax[:, 1] > ax[:, 2], P[:, 2], P[:, 1]), v); row = np.floor(v/s); x = (u/s+.5*(row % 2)) % 1-.5; y = (v/s) % 1-.5; q = np.sqrt(x*x+(y*1.05)**2); k = np.exp(-((q-.36)/.13)**2); n1 = fbm(P, 10, 4, c.seed); b = col*(.18+.95*k*(.7+.6*n1))[:, None]; ru = ss(.6-rust*.3, .75-rust*.3, n1)*rust*2; b = lerp(b, A(.18, .08, .04)*(.3+k)[:, None], np.clip(ru, 0, .8)[:, None]); g = ss(.8, .25, c.ao)*dirt; b *= (1-.6*g)[:, None]; c.alb = b; c.metal = .35+.6*k; c.rough = .62-.24*k; c.h = k*.0013; c.aok = .6+.4*k
    return f
_IM = {}
def img(name):
    if name not in _IM: a = np.asarray(Image.open(SRC+name).convert('RGB').resize((1024, 1024), Image.LANCZOS), float)/255; _IM[name] = np.where(a <= .04045, a/12.92, ((a+.055)/1.055)**2.4)
    return _IM[name]
def samp_img(name, a, b): T = img(name); H, W = T.shape[:2]; y = np.clip((1-b % 1)*H-.5, 0, H-1); x = np.clip((a % 1)*W-.5, 0, W-1); return np.stack([ndi.map_coordinates(T[..., k], [y, x], order=1) for k in range(3)], 1)
def skin(sex='m', tone=(1, 1, 1), dead=0, tex=None, veins=0, veincol=(.05, .08, .16), glow=0, dirt=.2, sat=1):
    base = tex or ('base/T_Superhero_Male_Light.png' if sex == 'm' else 'base/T_Superhero_Female_Light_BaseColor.png'); nt = 'base/T_Superhero_Male_Normal.png' if sex == 'm' else 'base/T_Superhero_Female_Normal.png'
    def f(c):
        b = samp_img(base, c.a, c.b); n1 = fbm(c.P, 16, 4, 3); n2 = fbm(c.P, 90, 3, 5); l = b@A(.3, .59, .11); b = lerp(l[:, None], b, sat)*np.asarray(tone)
        if dead: d = lerp(l[:, None]*A(.62, .60, .50), A(.10, .085, .07)*np.ones((c.n, 1)), (ss(.45, .8, n1)*.75)[:, None]); b = lerp(b, d, dead)
        h = (n2-.5)*.0007*(1+dead*2)
        if veins: q = cells3(c.P+(fbm(c.P, 20, 2, 1)[:, None]-.5)*.05, 22, 4)[1]; k = ss(.09, .01, q)*ss(.35, .6, n1)*veins; b = lerp(b, np.asarray(veincol), (k*.85)[:, None]); h += k*.0012; c.emit = k*glow
        b *= (1-dirt*ss(.5, .75, n1)*.6)[:, None]; c.alb = b*(.55+.45*ss(.1, .75, c.ao))[:, None]; c.rough = .55+.2*(n2-.5)+dead*.15; c.metal = 0; c.h = h
    return f
def eyes(glow=0, col=None):
    def f(c):
        b = samp_img('base/T_Eye_Brown.png', c.a, c.b); 
        if col is not None: b = lerp(b, np.asarray(col)*np.ones((c.n, 1)), .85)
        c.alb = b; c.rough = .15; c.metal = 0; c.h = np.zeros(c.n); c.emit = glow
    return f
def hair(col=(.06, .04, .03), glow=0, kind=1):
    def f(c):
        t = samp_img(f'base/T_Hair_{kind}_BaseColor.png', c.a, c.b); l = t@A(.3, .59, .11); l = l/max(l.mean(), 1e-3); n = noise3(c.P*A(1, .16, 1), 240, 2); c.alb = np.asarray(col)*(.35+.55*l+.5*n)[:, None]; c.rough = .52-.15*n; c.metal = 0; c.h = n*.0011; c.emit = glow*(.4+.6*n)
    return f
def fur(col=(.16, .13, .10), tip=(.36, .31, .25)):
    def f(c): n = noise3(np.stack([c.u*330, c.v*42, np.full(c.n, c.seed)], 1), 1, 2)*.6+noise3(np.stack([c.u*120, c.v*18, np.full(c.n, c.seed)], 1), 1, 5)*.4; c.alb = lerp(np.asarray(col)*np.ones((c.n, 1)), np.asarray(tip), (n**1.6*c.b)[:, None])*(.4+.8*n)[:, None]; c.rough = .95; c.metal = 0; c.h = n*.003
    return f
def stone(col=(.22, .21, .19), crack=.5, moss=0, glow=0, scale=1):
    def f(c):
        n1 = fbm(c.P, 5*scale, 5, c.seed); n2 = fbm(c.P, 40*scale, 4, 5); d1, d2, idc = cells3(c.P+(n1[:, None]-.5)*.12/scale, 6*scale, 3); k = ss(.09, .0, d2)*crack; b = np.asarray(col)*(.55+.7*n1+.35*(n2-.5))[:, None]*(.85+.3*idc)[:, None]; b *= (1-.8*k)[:, None]
        if moss: q = ss(.4, .8, c.N[:, 1]*.6+n1*.6)*moss; b = lerp(b, A(.075, .10, .03)*(.5+n2)[:, None], q[:, None])
        c.emit = k*glow*ss(.35, .55, n1); c.alb = b*(.5+.5*c.ao)[:, None]; c.rough = .9; c.metal = 0; c.h = (n1-.5)*.02/scale+(n2-.5)*.005/scale-k*.012/scale-.003*ss(.012, 0, c.e)**2
    return f
def ice(col=(.32, .55, .72), glow=.12):
    def f(c): n1 = fbm(c.P, 8, 4, 2); d2 = cells3(c.P, 14, 3)[1]; k = ss(.07, 0, d2); c.alb = lerp(np.asarray(col)*(.35+.8*n1)[:, None], A(.8, .9, .97)*np.ones((c.n, 1)), (k*.7+ss(.6, .8, n1)*.35)[:, None]); c.rough = .16+.3*n1; c.metal = 0; c.emit = glow*(.3+.7*k); c.h = (n1-.5)*.006-k*.002-.003*ss(.008, 0, c.e)**2
    return f
def gem(col=(.2, .6, 1.), glow=1.):
    def f(c): n = fbm(c.P, 60, 2, 1); c.alb = np.asarray(col)*(.4+.6*n)[:, None]; c.rough = .1; c.metal = 0; c.emit = glow*(.6+.4*n); c.h = np.zeros(c.n)
    return f
def flat(col, rough=.8, metal=0, emit=0):
    def f(c): n = fbm(c.P, 30, 3, 1); c.alb = np.asarray(col, float)*(.8+.4*n)[:, None]; c.rough = rough; c.metal = metal; c.emit = emit; c.h = (n-.5)*.0006-.0014*ss(.004, 0, c.e)**2
    return f
def wood(col=(.13, .075, .04), grain=1, bark=0, glow=0):
    def f(c):
        q = np.stack([c.u*70*grain, c.v*5*grain, np.full(c.n, c.seed*.1)], 1); n = fbm(q, 1, 4, 3); n1 = fbm(c.P, 9, 3, 1); b = np.asarray(col)*(.5+.9*n)[:, None]*(.75+.5*n1)[:, None]; h = (n-.5)*.0016
        if bark: d = cells3(c.P*A(1, .35, 1), 13, 5)[1]; k = ss(.2, .02, d); b *= (1-.75*k)[:, None]; h += -k*.012+(n-.5)*.006; c.emit = k*glow*ss(.42, .6, n1)
        c.alb = b*(.5+.5*c.ao)[:, None]; c.rough = .82; c.metal = 0; c.h = h-.002*ss(.004, 0, c.e)**2
    return f
def bone(col=(.5, .44, .33)):
    def f(c): n = fbm(c.P, 24, 4, 2); n2 = fbm(c.P*A(1, .25, 1), 90, 2, 4); c.alb = np.asarray(col)*(.45+.75*n)[:, None]*(.45+.55*c.ao)[:, None]; c.rough = .72; c.metal = 0; c.h = (n-.5)*.004+(n2-.5)*.001
    return f
def cracked(base, scale=9, w=.085, amt=1., col=(.95, .30, .05), glow=1., gold=False, cover=.42, seed=3, depth=.0022):
    """any material with a net of glowing (or golden) cracks"""
    def f(c):
        base(c); n = fbm(c.P, 12, 3, 2); d = cells3(c.P+(n[:, None]-.5)*.05, scale, seed)[1]; k = ss(w, 0, d)*ss(cover-.13, cover+.12, fbm(c.P, 5, 3, 7))*amt; c.alb = lerp(np.asarray(c.alb), np.asarray(col)*np.ones((c.n, 1)), k[:, None]*(1 if gold else .6)); c.h = c.h-k*depth*(-.4 if gold else 1); c.metal = lerp(c.metal*np.ones(c.n), 1. if gold else 0., k); c.rough = lerp(c.rough*np.ones(c.n), .3, k)
        if not gold: c.emit = np.maximum(c.emit*np.ones(c.n), k*glow)
    return f
def stars(c, dens=9, size=.10, seed=5):
    """scattered little stars, 0..1"""
    d, _, i = cells3(c.P, dens, seed); k = ss(size*(.35+.65*i), 0, d)*(i > .25); d2, _, i2 = cells3(c.P, dens*2.7, seed+9); return np.maximum(k, ss(size*.8, 0, d2)*(i2 > .55)*.75)
def night(col=(.006, .008, .022), neb=(.10, .07, .24), dens=10, glow=1., folds=.5, trim=None, trimcol=SILVER, trimw=.03, tear=0, ends=(1, 0)):
    """the cloth of Night: black, full of stars"""
    b = cloth(col, trim, trimw, trimcol, folds=folds, grime=None, tear=tear, ends=ends, dirt=0)
    def f(c): b(c); n = ss(.45, .8, fbm(c.P, 3.2, 4, 8)); s = stars(c, dens); c.alb = c.alb+np.asarray(neb)*(n*.5)[:, None]+s[:, None]*A(.8, .85, 1.); c.emit = np.maximum(c.emit*np.ones(c.n), np.clip(s*glow+n*.16*glow, 0, 1))
    return f
def rags(col=(.10, .085, .07), **k): return cloth(col, folds=1., dirt=1., two=np.asarray(col)*.45, **k)
def enamel(col=(.78, .76, .72), trim='vine', g=GOLD, **k): return metal(A(.62, .6, .56), paint=col, trim=trim, trimcol=g, rust=0, **k)
