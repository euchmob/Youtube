"""Puts a dressed character together and writes it for the game."""
from paint import *
from pieces import *
OUT = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head']+[b+'_'+d for d in 'lr' for b in ('clavicle', 'upperarm', 'lowerarm', 'hand')]+[b+'_'+d for d in 'lr' for b in ('thigh', 'calf', 'foot', 'ball')]+[b+'_'+d for d in 'lr' for b in ('index_01', 'index_02', 'middle_01', 'middle_02', 'thumb_01', 'thumb_02')]+[b+'_'+d for b in ('pad', 'elb', 'kne') for d in 'lr']
def outmap(bones, extra=()):
    o = list(OUT)+list(extra); m = np.zeros(len(bones), int)
    for i, b in enumerate(bones):
        if b in o: m[i] = o.index(b); continue
        d = b[-2:]
        if b.startswith('root'): q = 'pelvis'
        elif 'ball_leaf' in b: q = 'ball'+d
        elif b.startswith('index'): q = 'index_02'+d
        elif b.startswith('thumb'): q = 'thumb_02'+d
        elif b[:4] in ('midd', 'ring', 'pink'): q = ('middle_01' if '_01_' in b else 'middle_02')+d
        else: q = 'pelvis'
        m[i] = o.index(q)
    return m
def finish(name, B, parts, mats, out, res=1024, aod=.2, aos=24, meta=None, extra=(), q=(84, 84, 80), preview=None):
    import time; t0 = time.time(); solid = flat_(parts); a = Atlas(solid, res, name, aod, aos); a.paint(mats); kb = a.save(out, q); mp = outmap(B.bones, extra); cloth = []; a.parts = [p for p in solid if p.tag != 'cape']; V, I = a.mesh(); V[:, 8:12] = mp[V[:, 8:12].astype(int)]
    for i in range(3):  # merge weights that landed on the same bone
        for j in range(i+1, 4): s = (V[:, 8+i] == V[:, 8+j]); V[s, 12+i] += V[s, 12+j]; V[s, 12+j] = 0
    for p in solid:
        if p.tag != 'cape': continue
        c = p.cloth; uv = np.zeros((len(p.v), 2)); 
        for i, g in enumerate(p.f):
            for k in range(4): uv[g[k]] = p.UV[i, k]
        cloth.append(dict(name=c['name'], rows=c['rows'], cols=c['cols'], p=[round(float(q), 4) for q in p.v.ravel()], uv=[round(float(q), 5) for q in uv.ravel()], bone=c.get('bone', 'spine_03')))
    names = list(OUT)+list(extra); H = [B.head[B.bi[n]] for n in names]; par = []
    for n in names: q = B.par[B.bi[n]]; q = -1 if n == 'pelvis' else int(mp[q]); par.append(q)
    d = dict(name=name, bones=names, par=par, head=[[round(float(x), 5) for x in h] for h in H], alpha=int(a.hasA), h=round(float(V[:, 1].max()), 3), cloth=cloth, meta=meta or {}, **bmesh_json(V, I)); json.dump(d, open(f'{out}/{name}.json', 'w'), separators=(',', ':'))
    print(f'{name}: {len(V)} v {len(I)} tri, atlas {a.mpt*1000:.2f} mm/px, webp {kb} KB, mesh {os.path.getsize(f"{out}/{name}.json")//1024} KB, {time.time()-t0:.0f}s', flush=True)
    if preview: Image.fromarray(a.C[..., :3]).save(preview)
    return a
