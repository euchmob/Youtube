"""Small glTF reader: skeletons and sampled animation, numpy only."""
import json, struct, base64, os, numpy as np
CT = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def qmul(a, b): a, b = np.asarray(a, float), np.asarray(b, float); x1, y1, z1, w1 = np.moveaxis(a, -1, 0); x2, y2, z2, w2 = np.moveaxis(b, -1, 0); return np.stack([w1*x2+x1*w2+y1*z2-z1*y2, w1*y2-x1*z2+y1*w2+z1*x2, w1*z2+x1*y2-y1*x2+z1*w2, w1*w2-x1*x2-y1*y2-z1*z2], -1)
def qinv(q): return np.asarray(q, float)*np.array([-1, -1, -1, 1.])
def qrot(q, v): q = np.asarray(q, float); v = np.asarray(v, float); u = q[..., :3]; w = q[..., 3:]; t = 2*np.cross(u, v); return v+w*t+np.cross(u, t)
def qn(q): return q/np.linalg.norm(q, axis=-1, keepdims=True)
def slerp(a, b, t):
    a, b = np.asarray(a, float), np.asarray(b, float); d = (a*b).sum(-1, keepdims=True); b = np.where(d < 0, -b, b); d = np.abs(d); t = np.asarray(t, float)[..., None] if np.ndim(t) else t; th = np.arccos(np.clip(d, -1, 1)); s = np.sin(th); k = s < 1e-4
    with np.errstate(all='ignore'): r = np.where(k, a+(b-a)*t, (np.sin((1-t)*th)*a+np.sin(t*th)*b)/np.where(k, 1, s))
    return qn(r)
def mat2q(m):
    m = np.asarray(m, float); t = np.trace(m)
    if t > 0: s = np.sqrt(t+1)*2; return np.array([(m[2, 1]-m[1, 2])/s, (m[0, 2]-m[2, 0])/s, (m[1, 0]-m[0, 1])/s, s/4])
    i = int(np.argmax(np.diag(m))); j, k = (i+1) % 3, (i+2) % 3; s = np.sqrt(max(1+m[i, i]-m[j, j]-m[k, k], 1e-12))*2; q = np.zeros(4); q[i] = s/4; q[j] = (m[j, i]+m[i, j])/s; q[k] = (m[k, i]+m[i, k])/s; q[3] = (m[k, j]-m[j, k])/s; return q
class GLTF:
    def __init__(s, path):
        raw = open(path, 'rb').read(); s.dir = os.path.dirname(path)
        if raw[:4] == b'glTF':
            n = struct.unpack('<I', raw[12:16])[0]; s.j = json.loads(raw[20:20+n]); o = 20+n; m = struct.unpack('<I', raw[o:o+4])[0]; s.bufs = [raw[o+8:o+8+m]]
        else: s.j = json.loads(raw); s.bufs = [base64.b64decode(b['uri'].split(',')[1]) if b['uri'].startswith('data:') else open(os.path.join(s.dir, b['uri']), 'rb').read() for b in s.j['buffers']]
        s.nodes = s.j['nodes']; s.par = {}; [s.par.__setitem__(c, i) for i, n in enumerate(s.nodes) for c in n.get('children', [])]
    def acc(s, i):
        a = s.j['accessors'][i]; v = s.j['bufferViews'][a['bufferView']]; dt = np.dtype(CT[a['componentType']]); n = NC[a['type']]; o = v.get('byteOffset', 0)+a.get('byteOffset', 0); st = v.get('byteStride', 0); b = s.bufs[v['buffer']]; k = dt.itemsize*n
        if st and st != k: r = np.stack([np.frombuffer(b, dt, n, o+q*st) for q in range(a['count'])])
        else: r = np.frombuffer(b, dt, a['count']*n, o).reshape(a['count'], n)
        if a.get('normalized'): r = r.astype(float)/np.iinfo(dt).max
        return r.astype(float) if n > 1 or dt.kind == 'f' else r.astype(float)
    def trs(s, i): n = s.nodes[i]; assert 'matrix' not in n; return np.array(n.get('translation', [0, 0, 0]), float), np.array(n.get('rotation', [0, 0, 0, 1]), float), np.array(n.get('scale', [1, 1, 1]), float)
    def order(s):
        o = []; 
        def go(i): o.append(i); [go(c) for c in s.nodes[i].get('children', [])]
        [go(r) for r in range(len(s.nodes)) if r not in s.par]; return o
    def world(s, L):
        """L: node -> (T[n,3], R[n,4], S[n,3]) sampled; returns world rotations and positions"""
        P, Q, K = {}, {}, {}
        for i in s.order():
            t, r, k = L[i]; p = s.par.get(i)
            if p is None: P[i], Q[i], K[i] = t, r, k
            else: P[i] = P[p]+qrot(Q[p], t*K[p]); Q[i] = qmul(Q[p], r); K[i] = K[p]*k
        return P, Q, K
    def sample(s, anim, fps=30):
        a = s.j['animations'][anim] if isinstance(anim, int) else next(x for x in s.j['animations'] if x['name'] == anim); D = max(s.acc(q['input']).max() for q in a['samplers']); n = max(2, int(round(D*fps))+1); T = np.linspace(0, D, n); L = {i: [np.repeat(q[None], n, 0) for q in s.trs(i)] for i in range(len(s.nodes))}
        for c in a['channels']:
            sm = a['samplers'][c['sampler']]; t = s.acc(sm['input'])[:, 0]; v = s.acc(sm['output']); path = c['target']['path']; i = c['target']['node']
            if sm.get('interpolation') == 'CUBICSPLINE': v = v.reshape(len(t), 3, -1)[:, 1]
            j = np.clip(np.searchsorted(t, T, 'right')-1, 0, max(len(t)-2, 0)); f = np.clip((T-t[j])/np.maximum(t[np.minimum(j+1, len(t)-1)]-t[j], 1e-9), 0, 1); j2 = np.minimum(j+1, len(t)-1); f = np.where(sm.get('interpolation') == 'STEP', 0, f)
            if path == 'rotation': L[i][1] = slerp(v[j], v[j2], f)
            elif path == 'translation': L[i][0] = v[j]+(v[j2]-v[j])*f[:, None]
            elif path == 'scale': L[i][2] = v[j]+(v[j2]-v[j])*f[:, None]
        return D, n, s.world(L)
    def rest(s): L = {i: [q[None] for q in s.trs(i)] for i in range(len(s.nodes))}; return s.world(L)
    def bind(s, skin=0):
        k = s.j['skins'][skin]; M = s.acc(k['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); W = np.linalg.inv(M); return k['joints'], W
    def idx(s, name): return next(i for i, n in enumerate(s.nodes) if n.get('name') == name)
