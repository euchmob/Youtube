# The small animals of the island, modelled in Blender: koi, ducks, song birds, a frog, a dragonfly, butterflies, rabbits.
#   python life.py out.json.gz [name]        then: node art/all.mjs   (art/world/life.mjs gives them their colours)
# x to the left wing, y up, z forward; one unit is one tile. Bodies are lumps that Blender melts together (voxel remesh, smooth, decimate); fins and wings are thin sheets.
import bpy, bmesh, gzip, json, sys, numpy as np
from mathutils import Vector, Euler
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; RAD = np.pi / 180
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def spline(P, n):
    P = np.array(P, float); m = len(P) - 1; out = []
    for t in np.linspace(0, m, n): i = min(int(t), m - 1); f = t - i; a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, m)]; out.append(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return np.array(out)
# ---- pieces: (corners, faces)
def egg(c, r, rot=(0, 0, 0), tp=0, n=22):  # tp: thinner at the back
    r = np.array([r] * 3 if np.isscalar(r) else r, float); V, F = [], []; m = n * 2 // 3
    for j in range(m + 1):
        for i in range(n): a, b = i / n * 2 * np.pi, j / m * np.pi; V.append([np.sin(b) * np.cos(a), np.sin(b) * np.sin(a), np.cos(b)])
    for j in range(m):
        for i in range(n): k = (i + 1) % n; F.append([j * n + i, (j + 1) * n + i, (j + 1) * n + k, j * n + k])
    V = np.array(V); V[:, :2] *= (1 + tp * V[:, 2:3]); V *= r; R = np.array(Euler([q * RAD for q in rot]).to_matrix()); return V @ R.T + np.array(c, float), F
def tube(P, r, flat=1.0, n=14, m=None):  # smooth pipe through points; r one number a point; flat < 1 squashes it from above
    m = m or len(P) * 5; Q = spline([[*p, *(np.atleast_1d(q) if np.ndim(q) else [q, q])] for p, q in zip(P, r)], m); V, F = [], []
    for k in range(m):
        d = Q[min(k + 1, m - 1), :3] - Q[max(k - 1, 0), :3]; d /= np.linalg.norm(d) + 1e-9; s = np.cross([0, 1, 0], d); s = np.array([1, 0, 0]) if np.linalg.norm(s) < 0.2 else s / np.linalg.norm(s); u = np.cross(d, s)
        for i in range(n): a = i / n * 2 * np.pi; V.append(Q[k, :3] + s * np.cos(a) * max(Q[k, 3], 2e-4) + u * np.sin(a) * max(Q[k, 4], 2e-4) * flat)
    for k in range(m - 1):
        for i in range(n): j = (i + 1) % n; F.append([k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i])
    F += [list(range(n))[::-1], [(m - 1) * n + i for i in range(n)]]; return np.array(V), F
def sheet(A, B, th, nu=9, nv=7, lift=0.0, up=(0, 1, 0), curl=0.0):  # thin wing or fin between two edges A and B; lift makes it hollow like a sail
    A, B, up = spline(A, nu), spline(B, nu), np.array(up, float); g = np.array([[a + (b - a) * v + up * (lift * np.sin(v * np.pi) + curl * v * v) for v in np.linspace(0, 1, nv)] for a, b in zip(A, B)]); du, dv = np.gradient(g, axis=0), np.gradient(g, axis=1); N = np.cross(du, dv); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-12
    e = np.linspace(0, 1, nv)[None, :, None]; T = th * (1 - 0.75 * e ** 2); V = np.concatenate([(g + N * T / 2).reshape(-1, 3), (g - N * T / 2).reshape(-1, 3)]); o, F, ix = nu * nv, [], lambda i, j: i * nv + j
    for i in range(nu - 1):
        for j in range(nv - 1): q = [ix(i, j), ix(i + 1, j), ix(i + 1, j + 1), ix(i, j + 1)]; F += [q, [o + k for k in q[::-1]]]
    rim = [ix(i, 0) for i in range(nu)] + [ix(nu - 1, j) for j in range(1, nv)] + [ix(i, nv - 1) for i in range(nu - 2, -1, -1)] + [ix(0, j) for j in range(nv - 2, 0, -1)]
    for a, b in zip(rim, rim[1:] + rim[:1]): F.append([b, a, o + a, o + b])
    uv = np.array([[i / (nu - 1), j / (nv - 1)] for i in range(nu) for j in range(nv)] * 2); return V, F, uv
def flip(p): V = p[0].copy(); V[:, 0] *= -1; return (V, [f[::-1] for f in p[1]], *p[2:])
def both(*L): return [q for p in L for q in (p, flip(p))]
# ---- Blender's part
def obj(ps, weld=True):
    V = np.concatenate([p[0] for p in ps]); F, o = [], 0
    for p in ps: F += [[o + i for i in f] for f in p[1]]; o += len(p[0])
    me = bpy.data.meshes.new('m'); me.from_pydata(V.tolist(), [], F); bm = bmesh.new(); bm.from_mesh(me); weld and bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('m', me); S.collection.objects.link(ob); return ob
def read(ob):  # triangles, corners and smooth directions after all modifiers
    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles(); n = len(me.vertices); V = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', V); N = np.empty(n * 3, np.float32); me.vertices.foreach_get('normal', N); T = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', T); return V.reshape(-1, 3).astype(float), np.nan_to_num(N.reshape(-1, 3).astype(float)), T.reshape(-1, 3)
def tris(ob, n):
    ob.modifiers.new('t', 'TRIANGULATE'); d = ob.modifiers.new('d', 'DECIMATE'); c = len(read(ob)[2]); d.ratio = min(1, n / c); d.use_symmetry = False; return read(ob)
class Animal:
    def __init__(s, name): s.name, s.parts, s.solid = name, [], []
    # lumps melted into one body. paint: {slot: field}, the highest field wins. bones: {bone: weight}
    def clay(s, ps, paint, bones='root', near=1500, far=420, vox=0.006, soft=6):
        out = []
        for k, n in enumerate((near, far)): ob = obj(ps); m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = vox; m = ob.modifiers.new('s', 'SMOOTH'); m.iterations = soft; m.factor = 0.5; out.append(tris(ob, n))
        s.solid.append(out[0]); s.parts.append((out, paint, bones, None)); return s
    def thin(s, mk, paint, bones='root', far=(5, 3)):  # mk(nu, nv) makes the sheet
        ps = [mk(), mk(*far)]; out = [read(obj([p], False)) for p in ps]; s.parts.append((out, paint, bones, [p[2] for p in ps])); return s
    def bead(s, c, r, slot, bones='root', n=12, far=6, mirror=True):  # eyes and other small round things
        for k in ((1, -1) if mirror else (1,)): q = lambda n: read(obj([egg([c[0] * k, c[1], c[2]], r, n=n)])); b = (bones[:-1] + ('L' if k > 0 else 'R')) if bones.endswith('*') else bones; s.parts.append(([q(n), q(far) if far else None], slot, b, None))
        return s
    def out(s):
        V = np.concatenate([p[0][0][0] for p in s.parts]); o, T = 0, []
        for p in s.parts: T.append(p[0][0][2] + o); o += len(p[0][0][0])
        T = np.concatenate(T); size = (V.max(0) - V.min(0)).max(); tree = BVHTree.FromPolygons(V.tolist(), T.tolist()); R = np.random.default_rng(1); D = R.normal(size=(40, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); L = []
        def shade(P, N):
            a = np.zeros(len(P))
            for i, (p, n) in enumerate(zip(P, N)):
                w = h = 0.0; q = Vector(p + n * size * 0.012)
                for d in D: k = float(d @ n); d = d if k > 0 else -d; k = abs(k); w += k; hit = tree.ray_cast(q, Vector(d), size * 0.4); h += k * (1 - (hit[3] / (size * 0.4))) if hit[0] is not None else 0
                a[i] = 1 - 0.85 * h / max(w, 1e-6)
            return a
        for (lods, paint, bones, uvs) in s.parts:
            for l, m in enumerate(lods):
                if m is None: continue
                P, N, T = m; n = len(P); pt = paint if isinstance(paint, dict) else {paint: lambda *a: np.zeros(n)}; bn = bones if isinstance(bones, dict) else {bones: lambda p: np.ones(n)}; sl, bl = list(pt), list(bn); uv = uvs[l] if uvs else None
                sc = np.stack([np.broadcast_to(pt[k](P, uv, N) if uvs else pt[k](P), (n,)).astype(float) for k in sl], 1); we = np.stack([np.broadcast_to(bn[k](P), (n,)).astype(float) for k in bl], 1); we = np.maximum(we, 0); top = np.argsort(-we, 1); a = top[:, 0]; b = top[:, 1] if len(bl) > 1 else a; wa = we[np.arange(n), a]; wb = we[np.arange(n), b] if len(bl) > 1 else 0 * wa; w = wb / np.maximum(wa + wb, 1e-9)
                ao = shade(P, N); VV, key, TT = [], {}, []
                for t in T:  # one pair of paints for every triangle
                    best = sc[t].max(0); order = np.argsort(-best); x, y = order[0], order[1] if len(sl) > 1 else order[0]; x, y = min(x, y), max(x, y); q = []
                    for i in t:
                        k = (int(i), int(x), int(y))
                        if k not in key: f = float(np.clip(0.5 + (sc[i, y] - sc[i, x]) * 0.5, 0, 1)) if x != y else 0.0; key[k] = len(VV); VV.append([*(round(float(v), 5) for v in P[i]), *(round(float(v), 3) for v in N[i]), sl[x], sl[y], round(f, 3), bl[a[i]], bl[b[i]], round(float(w[i]), 3), round(float(ao[i]), 3)])
                        q.append(key[k])
                    TT.append(q)
                L.append({'far': l, 'v': VV, 't': TT})
        far = sum(len(p['t']) for p in L if p['far']); print(s.name, 'near', sum(len(p['t']) for p in L if not p['far']), 'far', far, 'size', np.round(V.max(0) - V.min(0), 3)); return L
W = 0.004  # half the width of the soft line between two paints
inside = lambda c, r: (lambda P: (1 - np.sqrt((((P - np.array(c)) / np.array(r)) ** 2).sum(1))) * min(np.atleast_1d(r)) / W)
def most(*F): return lambda P: np.max([f(P) for f in F], 0)
zero = lambda P, *_: np.zeros(len(P))
A = {}
def animal(f): A[f.__name__] = f; return f

@animal
def koi(a):
    a.clay([tube([(0, 0, .205), (0, .002, .17), (0, .004, .10), (0, .004, .02), (0, .002, -.07), (0, 0, -.15), (0, 0, -.215)], [(.012, .010), (.036, .030), (.053, .048), (.056, .056), (.043, .046), (.024, .028), (.013, .020)], n=20, m=34), egg((0, -.004, .195), (.021, .013, .016))],
        {'ka': zero, 'kb': most(inside((0, .05, .155), (.036, .05, .034)), inside((.026, .05, .045), (.05, .06, .046)), inside((-.02, .05, -.055), (.05, .06, .042)), inside((.008, .04, -.15), (.04, .05, .032))), 'kc': lambda P: (-.030 - P[:, 1]) / W},
        {'root': lambda P: ss(-.03, .06, P[:, 2]), 'b1': lambda P: ss(.06, -.03, P[:, 2]) * ss(-.16, -.07, P[:, 2]), 'b2': lambda P: ss(-.07, -.16, P[:, 2])}, near=1300, far=360, vox=.0055, soft=4)
    vein = {'kf': zero, 'kb': lambda P, uv, N: (0.30 - uv[:, 1]) * 6}
    a.thin(lambda nu=11, nv=7: sheet([(0, .022, -.205), (0, .010, -.212), (0, 0, -.214), (0, -.008, -.212), (0, -.020, -.205)], [(.078, .024, -.372), (.052, .012, -.352), (.004, 0, -.285), (-.052, -.012, -.352), (-.078, -.024, -.372)], .006, nu, nv, .006, (0, 1, 0)), vein, 'b2')
    for s, L in ((1, 'L'), (-1, 'R')): f = lambda nu=8, nv=6: sheet([(.046, -.018, .125), (.050, -.018, .108), (.048, -.020, .092)], [(.128, -.030, .098), (.132, -.034, .052), (.092, -.034, .030)], .005, nu, nv, .008); a.thin((lambda f: lambda *q: flip(f(*q)))(f) if s < 0 else f, vein, 'fin' + L)
    a.thin(lambda nu=9, nv=5: sheet([(0, .050, .075), (0, .056, .03), (0, .050, -.03), (0, .040, -.075)], [(0, .068, .055), (.004, .102, .000), (.006, .088, -.058), (.002, .058, -.105)], .006, nu, nv), vein, {'root': lambda P: ss(-.05, .06, P[:, 2]), 'b1': lambda P: ss(.06, -.05, P[:, 2])})
    a.bead((.034, .016, .168), .0105, 'white').bead((.039, .019, .172), .0072, 'dark')
    for s in (1, -1): a.clay([tube([(.013 * s, -.010, .203), (.024 * s, -.016, .222), (.036 * s, -.014, .226)], [.0035, .003, .0012], n=8)], 'kf', near=60, far=30, vox=.0022, soft=1)

@animal
def mallard(a):
    a.clay([egg((0, .042, -.015), (.092, .072, .150), tp=.10), egg((0, .066, .085), (.070, .066, .070)), tube([(0, .062, -.10), (0, .090, -.165), (0, .128, -.212)], [(.066, .042), (.046, .026), (.014, .010)]), tube([(0, .08, .100), (0, .135, .122), (0, .185, .136)], [.048, .036, .038]), egg((0, .206, .146), (.047, .046, .054)), egg((0, .196, .176), (.034, .028, .034))],
        {'du': zero, 'dc': lambda P: np.minimum(P[:, 2] - .050 + (P[:, 1] - .06) * .3, .128 - P[:, 1]) / W, 'dw': lambda P: np.minimum((.146 - P[:, 1]) / W, (P[:, 2] - .02) / W) - np.maximum(0, (.130 - P[:, 1]) / W * 2) + .0, 'dg': lambda P: np.minimum((P[:, 1] - .144) / W, (P[:, 2] - .03) / W) * 2, 'dk': lambda P: (-.155 - P[:, 2] + (P[:, 1] - .06) * .15) / W},
        {'root': lambda P: ss(.150, .095, P[:, 1]) + (P[:, 2] < .04) * 2, 'head': lambda P: ss(.095, .150, P[:, 1]) * (P[:, 2] >= .04)}, near=2200, far=520, vox=.0085, soft=5)
    a.clay([egg((0, .192, .214), (.027, .013, .034), (6, 0, 0)), egg((0, .188, .242), (.029, .0085, .020), (4, 0, 0)), egg((0, .199, .196), (.020, .017, .020))], 'db', 'head', near=360, far=90, vox=.0045, soft=3)
    for s, L in ((1, 'L'), (-1, 'R')):
        w = [egg((.082, .078, -.008), (.018, .044, .088), (0, -7, -10)), tube([(.084, .078, -.05), (.070, .088, -.12), (.050, .104, -.175)], [(.014, .040), (.011, .026), (.003, .006)])]
        a.clay([flip(p) for p in w] if s < 0 else w, {'dn': zero, 'dv': inside((.09 * s, .066, -.062), (.05, .018, .040)), 'dw': lambda P, s=s: (inside((.09 * s, .066, -.062), (.05, .025, .048))(P)) - 1.4}, 'wg' + L, near=520, far=130, vox=.0065, soft=4)
    a.clay([tube([(0, .118, -.192), (0, .150, -.205), (0, .160, -.185), (0, .148, -.172)], [.011, .010, .008, .003], n=8)], 'dk', near=120, far=50, vox=.0045, soft=1)
    a.bead((.040, .214, .172), .0115, 'dark', 'head').bead((.0465, .2195, .178), .0040, 'white', 'head', 8, 5)

@animal
def duckling(a):
    a.clay([egg((0, .034, -.008), (.052, .044, .070), tp=.08), tube([(0, .045, -.05), (0, .066, -.090)], [.026, .008]), egg((0, .098, .036), (.043, .041, .043)), tube([(0, .05, .02), (0, .085, .032)], [.036, .034])],
        {'yd': zero, 'yb': most(inside((0, .150, .020), (.030, .034, .048)), inside((0, .088, -.045), (.026, .030, .070)))}, {'root': lambda P: ss(.085, .055, P[:, 1]), 'head': lambda P: ss(.055, .085, P[:, 1]) * (P[:, 2] > -.03)}, near=1100, far=300, vox=.006, soft=4)
    a.clay([egg((0, .090, .088), (.016, .0085, .022), (6, 0, 0)), egg((0, .087, .100), (.018, .006, .012))], 'db', 'head', near=200, far=60, vox=.0032, soft=2)
    for s, L in ((1, 'L'), (-1, 'R')): w = [egg((.049, .044, -.010), (.011, .021, .034), (0, -10, -14))]; a.clay([flip(p) for p in w] if s < 0 else w, 'yw', 'wg' + L, near=160, far=50, vox=.004, soft=2)
    a.bead((.031, .104, .068), .0095, 'dark', 'head').bead((.0355, .1085, .0735), .0034, 'white', 'head', 8, 5)

@animal
def bird(a):  # in the air
    a.clay([tube([(0, .008, .090), (0, .012, .066), (0, .004, .024), (0, -.002, -.020), (0, .002, -.066), (0, .005, -.092)], [.012, .028, .034, .031, .016, .008], n=16, m=30), egg((0, .014, .062), (.029, .028, .030))],
        {'bi': zero, 'be': lambda P: np.minimum((.000 - P[:, 1] + ss(.05, .09, P[:, 2]) * .004) / W, (.078 - P[:, 2]) / W)}, near=800, far=220, vox=.005, soft=3)
    a.clay([tube([(0, .012, .084), (0, .010, .102), (0, .007, .117)], [(.0095, .009), (.006, .006), (.001, .001)], n=10)], 'bk', near=90, far=30, vox=.0025, soft=1)
    a.thin(lambda nu=11, nv=5: sheet([(.011, .006, -.070), (0, .008, -.074), (-.011, .006, -.070)], [(.046, .006, -.172), (.026, .006, -.158), (0, .006, -.138), (-.026, .006, -.158), (-.046, .006, -.172)], .005, nu, nv), {'bi': zero, 'bw': lambda P, uv, N: (uv[:, 1] - .62) * 7})
    x = [0, .035, .075, .115, .150, .168]; f = lambda nu=15, nv=7: sheet(*[[(.018 + q, .014 + y, z) for q, y, z in zip(x, [0, .010, .014, .010, .002, -.004], Z)] for Z in ([.040, .052, .050, .030, -.004, -.034], [-.034, -.046, -.048, -.056, -.060, -.058])], .008, nu, nv, .005)
    wing = {'bi': zero, 'bw': lambda P, uv, N: np.maximum((uv[:, 0] - .70) * 9, (uv[:, 1] - .66) * 7), 'be': lambda P, uv, N: (-N[:, 1] - .25) * 6 - np.maximum(0, (uv[:, 0] - .6) * 9)}
    a.thin(f, wing, {'wgL': lambda P: ss(.120, .070, P[:, 0]), 'wtL': lambda P: ss(.070, .120, P[:, 0])}, (7, 3)); a.thin(lambda *q: flip(f(*q)), wing, {'wgR': lambda P: ss(.120, .070, -P[:, 0]), 'wtR': lambda P: ss(.070, .120, -P[:, 0])}, (7, 3))
    a.bead((.024, .021, .074), .0068, 'dark')

@animal
def birdie(a):  # on its feet
    a.clay([egg((0, .072, -.004), (.043, .043, .060), (-18, 0, 0), tp=.10), egg((0, .118, .030), (.037, .035, .038)), tube([(0, .075, .012), (0, .108, .026)], [.037, .034]), tube([(0, .066, -.050), (0, .060, -.085), (0, .062, -.140)], [(.022, .015), (.017, .009), (.019, .004)])],
        {'bi': zero, 'be': most(inside((0, .055, .038), (.040, .050, .044)), inside((0, .098, .058), (.026, .022, .026))), 'bw': lambda P: (-.108 - P[:, 2]) / W}, {'root': lambda P: ss(.105, .085, P[:, 1]) * ss(-.075, -.045, P[:, 2]), 'head': lambda P: ss(.085, .105, P[:, 1]), 'tl': lambda P: ss(-.045, -.075, P[:, 2])}, near=1200, far=300, vox=.0055, soft=3)
    a.clay([tube([(0, .114, .060), (0, .110, .080), (0, .105, .094)], [(.010, .009), (.0065, .006), (.001, .001)], n=10)], 'bk', 'head', near=90, far=30, vox=.0025, soft=1)
    for s, L in ((1, 'L'), (-1, 'R')):
        w = [egg((.041, .076, -.004), (.010, .027, .042), (-14, -5, -8)), tube([(.040, .070, -.03), (.030, .062, -.068), (.018, .060, -.098)], [(.008, .021), (.006, .012), (.002, .003)])]; k = [tube([(.018, .040, -.002), (.019, .018, .002), (.020, .003, .004)], [.005, .0036, .0036], n=8)] + [tube([(.020, .003, .004), (.020 + q, .0025, .004 + r)], [.0034, .002], n=6) for q, r in ((.004, .022), (.013, .017), (-.007, .018), (.001, -.014))]
        a.clay([flip(p) for p in w] if s < 0 else w, {'bi': zero, 'bw': lambda P: (-.020 - P[:, 2] + (P[:, 1] - .07) * .6) / W}, 'wg' + L, near=300, far=80, vox=.0045, soft=3); a.clay([flip(p) for p in k] if s < 0 else k, 'bk', 'lg' + L, near=170, far=40, vox=.0022, soft=1)
    a.bead((.029, .124, .052), .0078, 'dark', 'head').bead((.0335, .1275, .0565), .0027, 'white', 'head', 8, 0)

@animal
def froggy(a):
    a.clay([egg((0, .038, -.010), (.050, .034, .056), (-10, 0, 0)), egg((0, .050, .034), (.046, .028, .034))] + both(egg((.025, .073, .036), (.0165, .0165, .0165))),
        {'fr': zero, 'fb': lambda P: (.030 + (P[:, 2] - .03) * .16 - P[:, 1]) / W, 'fd': most(*[inside((x, y, z), (r, r, r)) for x, y, z, r in ((.018, .076, -.004, .013), (-.020, .070, -.022, .012), (.003, .064, -.045, .012), (-.006, .078, .010, .009))])}, near=1200, far=300, vox=.0055, soft=3)
    for s, L in ((1, 'L'), (-1, 'R')):
        h = [egg((.048, .028, -.024), (.019, .021, .037), (14, 18, 0)), tube([(.056, .018, -.050), (.070, .010, -.020), (.066, .006, .006)], [.011, .008, .007]), egg((.070, .004, .018), (.017, .004, .018))]; f = [tube([(.036, .034, .038), (.052, .018, .044), (.048, .005, .056)], [.011, .008, .007]), egg((.050, .004, .064), (.013, .004, .012))]
        a.clay([flip(p) for p in h] if s < 0 else h, 'fr', 'lg' + L, near=420, far=110, vox=.0045, soft=2); a.clay([flip(p) for p in f] if s < 0 else f, 'fr', 'ar' + L, near=260, far=70, vox=.004, soft=2)
    a.bead((.029, .077, .042), (.0135, .0135, .0135), 'fy', n=12).bead((.0345, .079, .0500), (.0062, .0088, .0060), 'dark', n=10)

@animal
def rabbit(a):
    a.clay([egg((0, .082, -.034), (.058, .066, .078), (-14, 0, 0)), egg((0, .088, .030), (.044, .056, .042)), egg((0, .160, .058), (.043, .041, .049)), egg((0, .149, .092), (.027, .023, .024)), tube([(0, .11, .03), (0, .15, .05)], [.040, .038])] + both(egg((.018, .150, .088), .018)),
        {'ra': zero, 'rb': most(inside((0, .060, .062), (.034, .050, .034)), inside((0, .144, .104), (.030, .020, .026)))}, {'root': lambda P: ss(.142, .108, P[:, 1]), 'head': lambda P: ss(.108, .142, P[:, 1])}, near=1700, far=420, vox=.007, soft=4)
    for s, L in ((1, 'L'), (-1, 'R')):
        e = [tube([(.018, .188, .044), (.026, .236, .034), (.032, .284, .020), (.034, .304, .012)], [(.011, .008), (.018, .009), (.016, .007), (.006, .004)], n=12)]; h = [egg((.046, .052, -.046), (.026, .044, .050), (18, 0, 0)), egg((.048, .013, -.010), (.016, .013, .042))]; f = [tube([(.024, .066, .052), (.026, .030, .062), (.026, .010, .066)], [.017, .013, .013]), egg((.026, .010, .074), (.014, .010, .018))]; m = lambda q: [flip(p) for p in q] if s < 0 else q
        a.clay(m(e), {'ra': zero, 'rp': lambda P, s=s: np.minimum((.0085 - np.hypot(P[:, 0] * s - (.018 + (P[:, 1] - .188) * .14), 0)) / W * 1.6, np.minimum((P[:, 1] - .204) / W, np.minimum((.292 - P[:, 1]) / W, (P[:, 2] - (.044 - (P[:, 1] - .188) * .245) + .001) / .002)))}, 'ear' + L, near=420, far=100, vox=.0045, soft=2)
        a.clay(m(h), 'ra', 'lg' + L, near=420, far=110, vox=.0065, soft=3); a.clay(m(f), 'ra', 'ar' + L, near=260, far=70, vox=.005, soft=2)
    a.clay([egg((0, .070, -.116), (.026, .027, .024))], 'rb', near=200, far=60, vox=.005, soft=2)
    a.bead((.0365, .170, .080), (.0100, .0115, .0095), 'dark', 'head').bead((.0425, .1745, .0855), .0036, 'white', 'head', 8, 0).bead((0, .158, .1155), (.0072, .0052, .0045), 'rp', 'head', 10, 6, False)

@animal
def dragonfly(a):
    a.clay([tube([(0, 0, .012), (0, .003, -.03), (0, .002, -.08), (0, 0, -.13)], [.010, .0052, .0046, .0058], n=10, m=24)], {'dr': zero, 'dd': lambda P: np.sin(P[:, 2] * 330) * 1.6 - ss(-.02, .0, P[:, 2]) * 4}, near=360, far=110, vox=.0028, soft=1); a.clay([egg((0, .003, .020), (.0145, .0145, .022))], 'dr', near=200, far=60, vox=.0035, soft=2)
    a.bead((.0085, .006, .046), .0105, 'dd', n=12)
    for k, (z, w) in enumerate((((.030, .018), (.016, .014)), ((.010, -.002), (.020, .010)))):
        n = 'wb' if k else 'wg'; f = lambda nu=9, nv=5, z=z, w=w: sheet([(.008, .014, z[0]), (.060, .017, z[0] + .004), (.108, .017, z[0] + .001), (.126, .016, z[0] - .008)], [(.008, .014, z[1]), (.055, .016, z[1] - w[0] * .5), (.105, .016, z[1] - w[1]), (.128, .016, z[0] - .014)], .0025, nu, nv); p = {'dw': zero, 'dd': lambda P, uv, N: np.minimum((uv[:, 0] - .82) * 14, (.35 - uv[:, 1]) * 6)}
        a.thin(f, p, n + 'L'); a.thin(lambda *q, f=f: flip(f(*q)), p, n + 'R')

@animal
def butterfly(a):
    a.clay([tube([(0, .002, .026), (0, .004, .010), (0, .003, -.012), (0, .001, -.036)], [.0062, .0068, .0056, .002], n=10), egg((0, .005, .028), .0062)], 'wd', near=220, far=70, vox=.0024, soft=1)
    for s in (1, -1): a.clay([tube([(.002 * s, .008, .032), (.010 * s, .016, .046), (.018 * s, .019, .056)], [.0011, .0011, .0017], n=6)], 'wd', near=36, far=16, vox=.0012, soft=0)
    E1 = [[(.004, .004, .020), (.034, .005, .052), (.062, .005, .062), (.082, .004, .052)], [(.004, .004, .000), (.030, .005, .002), (.056, .005, .006), (.080, .004, .020)]]; E2 = [[(.004, .003, .002), (.026, .003, .004), (.046, .003, -.002), (.056, .002, -.016)], [(.004, .003, -.012), (.014, .003, -.036), (.030, .003, -.050), (.050, .002, -.042)]]
    for E, sp in ((E1, ((.066, .046), (.070, .032), (.060, .020))), (E2, ((.046, -.030), (.034, -.040), (.052, -.018)))):
        f = lambda nu=13, nv=9, E=E: sheet(E[0], E[1], .0022, nu, nv, .003); edge = lambda P, uv, N: np.maximum((uv[:, 0] - .74) * 9, (np.abs(uv[:, 1] - .5) - .40) * 16) - (uv[:, 0] < .1) * 2; p = {'wa': zero, 'wd': edge, 'ww': lambda P, uv, N, sp=sp: np.max([(.0052 - np.hypot(np.abs(P[:, 0]) - x, P[:, 2] - z)) / .0022 for x, z in sp], 0) + 1.6}
        a.thin(f, p, 'wgL', (6, 4)); a.thin(lambda *q, f=f: flip(f(*q)), p, 'wgR', (6, 4))

if __name__ == '__main__':
    out, only = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None
    try: R = json.load(gzip.open(out, 'rt'))
    except Exception: R = {}
    for n, f in A.items():
        if only and only != n: continue
        a = Animal(n); f(a); R[n] = a.out()
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    with open(out, 'wb') as h: h.write(gzip.compress(json.dumps(R, separators=(',', ':')).encode(), 9, mtime=0))
