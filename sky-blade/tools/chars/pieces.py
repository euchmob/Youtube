"""Armour and clothing pieces, all fitted to the measured body."""
from lib import *

D2 = math.pi/180
def flat_(p): return [q for x in p for q in flat_(x)] if isinstance(p, (list, tuple)) else [p]
def both(B, f): p = flat_(f('l')); return p+[q.mirror(B) for q in p]
def arm(B, d='l'): return Limb(B, 'arm_'+d, B.J0('upperarm_'+d), B.J0('lowerarm_'+d), (0, 1, 0)), Limb(B, 'arm_'+d, B.J0('lowerarm_'+d), B.J0('hand_'+d), (0, 1, 0))
def leg(B, d='l'): return Limb(B, 'leg_'+d, B.J0('thigh_'+d), B.J0('calf_'+d), (0, 0, 1)), Limb(B, 'leg_'+d, B.J0('calf_'+d), B.J0('foot_'+d), (0, 0, 1))
def one(B, b): return lambda v: rigid(B, len(v), (b, 1))
def mix(B, *bw): return lambda v: rigid(B, len(v), *bw)
def shell(B, c, r, az, el, n=18, m=10, bone='Head', mat='plate', lip=.004, lipends=(1, 1), closed=False, **k):
    """patch of a deformed sphere; r(az, el) -> (rx, ry, rz) or radius; az 0 = front, + = left; el up"""
    A0 = np.linspace(az[0]*D2, az[1]*D2, n+1)[:n if closed else n+1]; E = np.linspace(el[0]*D2, el[1]*D2, m+1); P = np.zeros((m+1, len(A0), 3))
    for i, e in enumerate(E):
        for j, a in enumerate(A0): q = r(a, e); q = (q, q, q) if np.isscalar(q) else q; P[i, j] = (c[0]+math.sin(a)*math.cos(e)*q[0], c[1]+math.sin(e)*q[1], c[2]+math.cos(a)*math.cos(e)*q[2])
    p = grid(P, closed, mat, B=B, wt=one(B, bone) if isinstance(bone, str) else bone, lip=lip, lipends=lipends, **k); p.closed = closed; return weld_poles(p) if abs(el[1]) > 88 or abs(el[0]) > 88 else p
def bell(x, c, w): return math.exp(-((x-c)/w)**2)

# ---- torso
class Torso:
    def __init__(s, B, gap=.016, cap=None):
        s.B = B; sh = B.J0('upperarm_l')[0]; s.cap = cap or sh*.985; s.y0 = B.J0('pelvis')[1]; s.y1 = B.J0('neck_01')[1]; s.ys = np.linspace(s.y0-.16, s.y1+.02, 30); s.an, s.R, s.C = torso_rings(B, s.ys, 48, s.cap, gap)
    def at(s, y, a): i = np.clip((y-s.ys[0])/(s.ys[-1]-s.ys[0])*(len(s.ys)-1), 0, len(s.ys)-1.001); k = int(i); f = i-k; q = (a % TAU)/TAU*48; j = int(q) % 48; g = q-int(q); R = lambda r: s.R[r, j]*(1-g)+s.R[r, (j+1) % 48]*g; return R(k)*(1-f)+R(k+1)*f, s.C[k]*(1-f)+s.C[k+1]*f
    def band(s, y0, y1, n, m=32, f=None, a0=0, a1=360, dy=None, **k):
        """f(t, a, r) -> r ; t 0 bottom .. 1 top"""
        cl = a1-a0 >= 359.9; an = np.linspace(a0*D2, a1*D2, m+1)[:m if cl else m+1]; P = np.zeros((n+1, len(an), 3))
        for i in range(n+1):
            t = i/n
            for j, a in enumerate(an): y = y0+(y1-y0)*t+(dy(t, a) if dy else 0); r, c = s.at(y, a); r = f(t, a, r) if f else r; P[i, j] = (math.sin(a)*r, y, c+math.cos(a)*r)
        p = grid(P, cl, B=s.B, **k); p.closed = cl; return p
TAU = 2*math.pi
def cuirass(B, T, mat='plate', waist=None, keel=.02, bulge=.022, top=None, neck=.0, wt=None, rows=9, cols=32, arch=.03):
    w = waist or T.y0+.10; tp = top or B.J0('upperarm_l')[1]+.03; sh = B.J0('upperarm_l')[1]
    def f(t, a, r):
        c = math.cos(a); fr = max(c, 0); k = r+.004+bulge*bell(t, .55, .34)*(.5+.5*fr)+keel*fr**10*bell(t, .5, .42); side = abs(math.sin(a)); k -= .012*bell(t, 0, .12)
        return k*(1-.10*ss(.80, 1, t)*side**3)
    def dy(t, a): return arch*max(math.cos(a), 0)**3*(-1)*(1-t)*1.2-(.055*abs(math.sin(a))**4+.05*max(math.cos(a), 0)**6)*ss(.7, 1, t)
    return T.band(w, tp, rows, cols, f, dy=dy, mat=mat, lip=.006, wt=wt or (lambda v: spine_w(B, v)))
def spine_w(B, v):
    acc = np.zeros((len(v), len(B.bones))); y = v[:, 1]; a, b, c = B.J0('spine_01')[1], B.J0('spine_02')[1], B.J0('spine_03')[1]; k3 = ss(b+.02, c-.02, y); k2 = ss(a, b, y)*(1-k3); acc[:, B.bi['spine_03']] = k3; acc[:, B.bi['spine_02']] = k2; acc[:, B.bi['spine_01']] = np.maximum(1-k3-k2, 0); return top4(acc)
def gorget(B, T, mat='plate', h=.075, r0=.125, r1=.082, lames=2):
    y = B.J0('neck_01')[1]-.028; o = []; c = B.J0('neck_01')
    for i in range(lames):
        t0 = i/lames; t1 = (i+1)/lames; P = np.array([[(math.sin(a)*lerp(r0, r1, t)*(1.12-.1*t)+0, y+h*t+.016*(1-t)*(1-abs(math.cos(a)))+(.004*i), c[2]-.004+math.cos(a)*lerp(r0, r1, t)+.012*(1-t)*max(math.cos(a), 0)) for a in np.linspace(0, TAU, 24, endpoint=False)] for t in np.linspace(t0-.05*i, t1, 4)]); o.append(grid(P, True, mat, wt=mix(B, ('spine_03', .7 if i == 0 else .35), ('neck_01', .3 if i == 0 else .65)), lip=.004))
    return o
def faulds(B, T, mat='plate', y1=None, y0=None, n=4, flare=.055, cols=30, gapf=.0, k=.7, point=.0, split=0):
    y1 = y1 or T.y0+.115; y0 = y0 or T.y0-.13; o = []; H = (y1-y0)/n
    for i in range(n):
        a = y1-H*i+.012; b = y1-H*(i+1); 
        def f(t, an, r, i=i): q = (i+1-t)/n; return r+.010+flare*q**1.2+.006*(1-t)+.006
        o.append(T.band(b, a, 2, cols, f, dy=lambda t, an, i=i: -point*max(math.cos(an), 0)**4*(1-t)*(i+1)/n, mat=mat, lip=.005, wt=hip_w(B, T.y0-.28, T.y0+.04, k)))
    return o
def tasset(B, T, mat='plate', y1=None, L=.24, w=.18, x=.105, lames=3, out=.0, a=42):
    """hanging thigh plates, left side"""
    y1 = y1 or T.y0-.10; o = []; an = a*D2; H = L/lames
    for i in range(lames):
        rows = []
        for t in np.linspace(0, 1, 4):
            y = y1-H*(i+t)+(.012 if i else 0); W = w*(.92+.14*(i+t)/lames-(.55*(t**3) if i == lames-1 else 0)); r, c = T.at(max(y, T.ys[0]), an); r += .052+.018*(i+t)/lames+.006*t+out; row = []
            for s in np.linspace(-1, 1, 9): b = an+s*W/(2*r); q = r-.020*s*s; row.append((math.sin(b)*q, y+.012*(1-s*s)*0, c+math.cos(b)*q))
            rows.append(row)
        o.append(grid(np.array(rows)[::-1], False, mat, wt=mix(B, ('thigh_l', .62), ('pelvis', .38)), lip=.005))
    return o
def belt(B, T, mat='leather', y=None, h=.05, out=.02, buckle='gold', cols=30, wt=None):
    y = y or T.y0+.085; o = [T.band(y-h/2, y+h/2, 1, cols, lambda t, a, r: r+out, mat=mat, lip=.005, wt=wt or mix(B, ('pelvis', .6), ('spine_01', .4)))]
    if buckle: r, c = T.at(y, 0); o.append(slab([(math.cos(a)*h*.72*(1.15 if k % 2 == 0 else 1), math.sin(a)*h*.72*(1 if k % 2 == 0 else 1)) for k, a in enumerate(np.linspace(0, TAU, 12, endpoint=False))], .012, ((0, y, c+r+out+.008), (1, 0, 0), (0, 1, 0)), buckle, bevel=.18, JW=rigid(B, 72, ('pelvis', .6), ('spine_01', .4))))
    return o
def skirt(B, T, mat='cloth', y1=None, y0=.45, flare=.10, cols=36, rows=9, pleat=.012, np_=11, out=.012, k=.8, a0=0, a1=360, calf=None, hem=None, front=1., wt=None, lip=0, **kw):
    """cloth from the waist down"""
    y1 = y1 or T.y0+.07; cl = a1-a0 >= 359.9; an = np.linspace(a0*D2, a1*D2, cols+1)[:cols if cl else cols+1]; P = np.zeros((rows+1, len(an), 3))
    for i in range(rows+1):
        t = i/rows; y = y1+(y0-y1)*t
        for j, a in enumerate(an):
            yy = y+(hem(a)*t if hem else 0); r, c = T.at(max(yy, T.ys[0]+.03), a); r2 = r+out+flare*t**.9*(1 if math.cos(a) < 0 else front)+pleat*(.3+t)*math.sin(a*np_+math.sin(a*3)*1.3)*min(1, t*4); r2 = lerp(r2, (r2*.6+.115+flare*t*.6), ss(0, .6, t)*.55); P[i, j] = (math.sin(a)*r2, yy, lerp(c, .02, t)+math.cos(a)*r2*.93)
    p = grid(P[::-1], cl, mat, wt=wt or hip_w(B, B.J0('calf_l')[1]+.02, T.y0+.03, k, calf), sharp=70, lip=lip, **kw); p.closed = cl; return p
def panel(B, T, mat, a=0, w=.24, y1=None, y0=.40, out=.03, flare=.05, rows=8, cols=8, taper=1.0, k=.75, side=None, point=0, wave=.008, calf=None):
    """a hanging strip of cloth (front/back tabard) centred on angle a"""
    y1 = y1 or T.y0+.08; an = a*D2; P = np.zeros((rows+1, cols+1, 3))
    for i in range(rows+1):
        t = i/rows; W = w*lerp(1, taper, t)
        for j in range(cols+1):
            s = j/cols*2-1; y = lerp(y1, y0, t)-point*(1-abs(s))*t; r, c = T.at(max(y, T.ys[0]+.05), an); r += out+flare*t; b = an+s*W/(2*max(r, .15)); q = r+wave*math.sin(s*5+a)*t-.012*s*s; P[i, j] = (math.sin(b)*q, y, c+math.cos(b)*q)
    p = grid(P[::-1], False, mat, wt=hip_w(B, B.J0('calf_l')[1]+.02, T.y0+.03, k, calf), sharp=70); return p
# ---- arms
def pauldron(B, mat='plate', size=1., lames=2, inner=-58, outer=46, drop=112, flare=.012, wing=0, ridge=.012, off=(0, 0, 0), spikes=0, spikemat='plate', bone='pad_l', lamemat=None, squash=1.):
    c = B.J0('upperarm_l')+A(-.004, -.026, -.004)+A(*off); k = size*B.reach('arm_l', B.J0('upperarm_l')+A(.05, 0, 0), (0, 1, 0))/.078; o = []; wt = one(B, bone)
    def dome(b0, b1, rr, m, n=16, dr=drop, mt=mat, fl=0):
        P = np.zeros((m+1, n+1, 3))
        for i in range(m+1):
            t = i/m; be = (b0+(b1-b0)*t)*D2
            for j in range(n+1): a = (-dr+2*dr*j/n)*D2; q = rr*k*(1+ridge*4*bell(a, 0, .22)*(1-t*.5))+fl*t*t; P[i, j] = c+A(math.sin(be)*q*1.0, math.cos(be)*math.cos(a)*q*squash+wing*max(0, math.cos(a))**3*(1-t)**2, math.cos(be)*math.sin(a)*q*1.12)
        return grid(P, False, mt, wt=wt, lip=.005)
    o.append(dome(inner, outer, .118, 9, fl=.004))
    for i in range(lames):
        x0 = .080+.040*i; P = np.zeros((4, 15, 3)); R = (.104-.010*i)*k
        for r in range(4):
            for j in range(15): a = (-drop*.94+2*drop*.94*j/14)*D2; t = r/3; q = R*(1-.02*t)+flare*t; P[r, j] = c+A((x0+.052*t)*k, math.cos(a)*q*squash, math.sin(a)*q*1.1)
        o.append(grid(P, False, lamemat or mat, wt=mix(B, (bone, max(0, .6-.5*i/max(lames, 1))), ('upperarm_l', .4+.5*i/max(lames, 1))), lip=.004))
    for i in range(spikes): a = (-40+80*i/max(spikes-1, 1))*D2 if spikes > 1 else 0; d = nrm(A(.25, math.cos(a), math.sin(a))); b = c+d*A(1, squash, 1.12)*.112*k; o.append(spike(B, b, d, .10*size, .020*size, spikemat, bone))
    return o
def spike(B, p, d, L, r, mat, bone, bend=0, n=6, seg=7):
    d = nrm(np.asarray(d, float)); s = nrm(np.cross(d, A(0, 1, .01))); pts = [np.asarray(p, float)+d*L*t+A(0, 1, 0)*bend*t*t for t in np.linspace(0, 1, n)]; return tube(pts, [r*(1-t)**.8+.0008 for t in np.linspace(0, 1, n)], seg, mat=mat, JW=rigid(B, (n+2)*seg, (bone, 1)))
def sleeve(B, mat, seg='upper', t0=.0, t1=.95, gap=.008, n=6, flare=0, m=14, ext=None, lip=0, puff=0, wt=None, **kw):
    U, F = arm(B); L = U if seg == 'upper' else F; b = 'upperarm_l' if seg == 'upper' else 'lowerarm_l'; return L.loft(np.linspace(t0, t1, n), lambda t, a, r: r+flare*((t-t0)/(t1-t0))**2*(1+(.8 if ext else 0)*max(0, -math.cos(a)))+puff*math.sin((t-t0)/(t1-t0)*math.pi), m, gap, mat=mat, wt=wt or one(B, b), lip=lip, **kw)
def rerebrace(B, mat='plate', t0=.30, t1=.86): return sleeve(B, mat, 'upper', t0, t1, .011, 4, .004, lip=.004)
def couter(B, mat='plate', size=1., wing=.035):
    c = B.J0('lowerarm_l')+A(0, 0, -.006); r0 = B.reach('arm_l', c, (0, 0, -1), .3); o = [shell(B, c, lambda a, e: (.056*size, (r0+.020)*size, (r0+.022+.012*bell(a, 0, .5)*bell(e, 0, .5))*size), (-100, 100), (-62, 62), 10, 8, bone='elb_l', mat=mat)]
    for p in o: p.v = c+(p.v-c)*A(1, 1, -1); p.f[:, :] = np.where(p.f[:, 3:4] < 0, np.concatenate([p.f[:, 2:3], p.f[:, 1:2], p.f[:, 0:1], p.f[:, 3:4]], 1), p.f[:, ::-1]); t = p.f[:, 3] < 0; p.uv[~t] = p.uv[~t][:, ::-1]; p.uv[t, :3] = p.uv[t][:, [2, 1, 0]]; p.pm[~t] = p.pm[~t][:, ::-1]; p.pm[t, :3] = p.pm[t][:, [2, 1, 0]]
    if wing: o.append(slab([(math.cos(a)*(.030+wing*.30*(1+math.cos(a)))*size, math.sin(a)*.036*size) for a in np.linspace(0, TAU, 14, endpoint=False)], .006, (c+A(0, r0+.022, -.022)*1, (0, .25, -1), (1, 0, 0)), mat, bevel=.12, JW=rigid(B, 84, ('elb_l', 1))))
    return o
def vambrace(B, mat='plate', t0=.10, t1=.90, flare=.016, gap=.012, ridge=.006): 
    U, F = arm(B); return F.loft(np.linspace(t0, t1, 7), lambda t, a, r: r+flare*(ss(.62, 1, (t-t0)/(t1-t0))+.55*ss(.35, 0, (t-t0)/(t1-t0)))+ridge*bell(a if a < math.pi else a-TAU, 0, .35), 14, gap, mat=mat, wt=one(B, 'lowerarm_l'), lip=.005)
def cuff(B, mat, t0=.62, t1=.98, flare=.03, gap=.012): U, F = arm(B); return F.loft(np.linspace(t0, t1, 4), lambda t, a, r: r+flare*(1-(t-t0)/(t1-t0))**1.5, 14, gap, mat=mat, wt=one(B, 'lowerarm_l'), lip=.004)
HAND = lambda n: 'hand' in n or any(k in n for k in ('index', 'middle', 'ring', 'pinky', 'thumb'))
def gloves(B, mat='leather', gap=.003): return [body_part(B, lambda c, b: HAND(b), mat, gap, tag='hand')]
def handplate(B, mat='plate'):
    h = B.J0('hand_l'); k = B.J0('middle_01_l'); L = k-h; o = []; T0 = nrm(L); up = A(0, 1, 0); s = nrm(np.cross(up, T0)); rows = []; r0 = B.reach('arm_l', h+L*.5, up, .2)
    for t in np.linspace(-.05, 1.0, 5): rows.append([h+L*t+s*(q*.047*(1+.12*t))+up*(r0+.012-.016*q*q+.004*math.sin(t*3)) for q in np.linspace(-1, 1, 7)])
    o.append(grid(np.array(rows), False, mat, wt=one(B, 'hand_l'), lip=.004, flip=False)); n = vn_grid(np.array(rows), False)
    if n[2, 3]@up < 0: o[-1] = grid(np.array(rows), False, mat, wt=one(B, 'hand_l'), lip=.004, flip=True)
    return o
# ---- legs
def legging(B, mat, t0=.05, t1=.98, gap=.007, seg='thigh', n=6, m=14, **kw): U, F = leg(B); L = U if seg == 'thigh' else F; return L.loft(np.linspace(t0, t1, n), lambda t, a, r: r, m, gap, mat=mat, wt=one(B, 'thigh_l' if seg == 'thigh' else 'calf_l'), **kw)
def cuisse(B, mat='plate', t0=.30, t1=.90): U, F = leg(B); return U.loft(np.linspace(t0, t1, 5), lambda t, a, r: min(r, .115)+.004*bell(a if a < math.pi else a-TAU, 0, .4), 14, .011, mat=mat, wt=one(B, 'thigh_l'), lip=.005)
def poleyn(B, mat='plate', size=1., wing=.03):
    c = B.J0('calf_l')+A(0, .004, .0); r0 = B.reach('leg_l', c, (0, 0, 1), .3); o = [shell(B, c, lambda a, e: ((r0+.012)*size, .080*size, (r0+.020+.016*bell(a, 0, .45)*bell(e, .1, .5))*size), (-105, 105), (-62, 66), 12, 8, bone='kne_l', mat=mat)]
    if wing: o.append(slab([(math.cos(a)*(.032+wing*.35*(1-math.cos(a)))*size, math.sin(a)*.042*size) for a in np.linspace(0, TAU, 14, endpoint=False)], .006, (c+A(r0+.018, 0, -.004), (-.2, 0, 1), (0, 1, 0)), mat, bevel=.12, JW=rigid(B, 84, ('kne_l', 1))))
    return o
def greave(B, mat='plate', t0=.08, t1=.93, ridge=.010): U, F = leg(B); return F.loft(np.linspace(t0, t1, 8), lambda t, a, r: r+ridge*bell(a if a < math.pi else a-TAU, 0, .3)*(1-t*.4)+.006*ss(.8, 1, (t-t0)/(t1-t0)), 14, .010, mat=mat, wt=one(B, 'calf_l'), lip=.005)
def boot(B, mat='leather', top=.62, gap=.011, cuffw=.012): 
    U, F = leg(B); o = [F.loft(np.linspace(1-top, 1.0, 7), lambda t, a, r: r+cuffw*ss(.12, 0, (t-(1-top))/top), 14, gap, mat=mat, wt=one(B, 'calf_l'), lip=.006, lipends=(1, 0))]; o.append(foot(B, mat, gap)); return o
def foot(B, mat='leather', gap=.010, toe=.0, y=.135, long=0):
    lo = B.J0('foot_l'); v = B.v; ids = np.nonzero(np.array([any(k in B.bones[b] for k in ('foot_l', 'ball_l')) for b in B.main]))[0]; q = v[ids]; z0, z1 = q[:, 2].min(), q[:, 2].max(); cx = lo[0]; rows = []; top = lo[1]+.055
    for t in np.linspace(0, 1, 9):
        z = lerp(z0-.012, z1+.012+toe, t); m = q[np.abs(q[:, 2]-np.clip(z, z0+.01, z1-.012)) < .022]; hw = max((m[:, 0].max()-m[:, 0].min())/2, .02) if len(m) else .03; mx = (m[:, 0].max()+m[:, 0].min())/2 if len(m) else cx; h = min(m[:, 1].max() if len(m) else .05, top); end = math.sqrt(max(0, 1-abs(t*2-1)**(7 if t < .5 else 4))); hw = (hw+gap)*max(end, .12)+(.0 if t < .99 else 0); h = (h+gap)*(.35+.65*max(end, .0)); row = []
        for a in np.linspace(0, TAU, 14, endpoint=False): x = math.cos(a); s = math.sin(a); row.append((mx+hw*np.sign(x)*abs(x)**.75, max(-.004+(h*.5)*(1+np.sign(s)*abs(s)**.8), -.004), z))
        rows.append(row)
    P = np.array(rows); P = np.concatenate([np.repeat(P[:1].mean(1, keepdims=True), 14, 1), P, np.repeat(P[-1:].mean(1, keepdims=True), 14, 1)])
    def wt(vv): acc = np.zeros((len(vv), len(B.bones))); k = ss(B.J0('ball_l')[2]-.02, B.J0('ball_l')[2]+.03, vv[:, 2]); acc[:, B.bi['ball_l']] = k; acc[:, B.bi['foot_l']] = 1-k; return top4(acc)
    p = weld_poles(grid(P, True, mat, wt=wt, sharp=50)); n = corner_test(p); return p if n > 0 else weld_poles(grid(P, True, mat, wt=wt, sharp=50, flip=True))
def corner_test(p): c = p.v.mean(0); f = p.f[p.f[:, 3] >= 0]; a = p.v[f[:, 0]]; n = np.cross(p.v[f[:, 1]]-a, p.v[f[:, 2]]-a); return np.sign(((a-c)*n).sum(1)).sum()
def sabaton(B, mat='plate', toe=.03): o = [foot(B, mat, .013, toe)]; F = leg(B)[1]; o.append(F.loft(np.linspace(.84, 1.02, 3), lambda t, a, r: r+.014*(t-.84)/.18, 14, .014, mat=mat, wt=mix(B, ('foot_l', .5), ('calf_l', .5)), lip=.004)); return o
# ---- heads
def head_c(B): v = B.v[[B.bones[b] == 'Head' for b in B.main]]; lo, hi = v.min(0), v.max(0); return A(0, hi[1]-.108*(hi[1]-B.J0('Head')[1])/.21, (lo[2]+hi[2])/2-.006), (hi[0]-lo[0])/2, (hi[1]-B.J0('Head')[1])/.21, (hi[2]-lo[2])/2
def helm(B, mat='plate', style='sallet', dark='dark', comb=0, trim=None, scale=1., slit=.011, brow=None, wt='Head', visor=None):
    c, hx, hk, hz = head_c(B); s = scale*hk; X, Y, Z = (hx+.024)*scale, .132*s, (hz+.022)*scale; o = []; c = c+A(0, .006, 0)
    # dark inside so that slits read as depth
    if dark: o.append(shell(B, c, lambda a, e: (X*.90, Y*.92, Z*.90), (-180, 180), (-75, 60), 14, 8, 'Head', dark, lip=0, closed=True))
    if style == 'sallet':
        sk = lambda a, e: (X, Y*1.02, Z*(1+.05*max(0, -math.cos(a))*(1-e)))
        o.append(shell(B, c, sk, (-180, 180), (12, 90), 26, 8, wt, mat, closed=True, lipends=(1, 0)))
        o.append(shell(B, c, lambda a, e: (X*1.02+.022*ss(-.1, -1.0, e), Y*1.05, Z*1.05+.075*ss(-.1, -1.0, e)), (78, 282), (-58, 14), 16, 6, wt, mat))
        o.append(shell(B, c, lambda a, e: (X*1.075, Y*1.06, Z*1.085+.030*bell(a, 0, .6)*bell(e, -.15, .5)), (-84, 84), (-4-math.degrees(slit/Z)*.0, 24), 16, 4, wt, trim or mat))
        o.append(shell(B, c, lambda a, e: (X*1.06, Y*1.10, Z*1.10+.055*bell(a, 0, .42)*bell(e, -.42, .5)), (-86, 86), (-78, -8-math.degrees(slit/Z)), 20, 9, wt, visor or mat))
    elif style == 'great':
        q = lambda a, e: (X*1.03, Y*1.12, Z*1.05+.016*bell(a, 0, .35)); o.append(cyl(B, c, X*1.02, Z*1.06, Y*.16, Y*.98, .90, mat, wt, keel=.016)); o.append(lathe([(1, 0), (.72, .020*s), (.40, .030*s), (0, .034*s)], 24, c+A(0, Y*.975, 0), X*.925, Z*.965, mat=mat, JW=rigid(B, 24*4, (wt, 1))))
        o.append(cyl(B, c, X*1.05, Z*1.10, -Y*1.02, Y*.16-slit, 1.0, mat, wt, keel=.030)); o.append(slab([(-.013*s, -Y*1.02), (.013*s, -Y*1.02), (.013*s, Y*.95), (-.013*s, Y*.95)], .010, (c+A(0, 0, Z*1.06+.020), (1, 0, 0), (0, 1, 0)), trim or mat, bevel=.2, JW=rigid(B, 24, (wt, 1))))
    elif style == 'armet':
        o.append(shell(B, c, lambda a, e: (X, Y*1.03, Z*1.04), (-180, 180), (8, 90), 26, 8, wt, mat, closed=True, lipends=(1, 0))); o.append(shell(B, c, lambda a, e: (X*1.0+.018*ss(-.4, -1.1, e), Y*1.04, Z*1.03+.018*ss(-.4, -1.1, e)), (70, 290), (-66, 10), 18, 6, wt, mat))
        o.append(shell(B, c, lambda a, e: (X*1.05, Y*1.05, Z*1.06+.072*bell(a, 0, .50)*bell(e, -.30, .42)), (-80, 80), (-66, 6), 20, 9, wt, mat)); o.append(shell(B, c, lambda a, e: (X*1.06, Y*1.05, Z*1.07+.020*bell(a, 0, .7)), (-82, 82), (6+math.degrees(slit/Z), 30), 16, 3, wt, trim or mat))
    elif style == 'kettle':
        o.append(shell(B, c, lambda a, e: (X, Y*1.02, Z*1.02), (-180, 180), (14, 90), 22, 6, wt, mat, closed=True, lipends=(0, 0))); pr = [(1.0, .030*s), (1.32, .008*s), (1.62, -.022*s), (1.60, -.028*s), (1.0, .018*s)]; o.append(lathe(pr[::-1], 24, c+A(0, .012*s, 0), X, Z, mat=mat, JW=rigid(B, 24*5, (wt, 1))))
    elif style == 'crownhelm':
        o.append(shell(B, c, lambda a, e: (X, Y*1.03, Z*1.03), (-180, 180), (10, 90), 26, 8, wt, mat, closed=True, lipends=(1, 0))); o.append(shell(B, c, lambda a, e: (X*1.03, Y*1.08, Z*1.05), (62, 298), (-72, 12), 18, 6, wt, mat)); 
        for sg in (1, -1): o.append(shell(B, c, lambda a, e: (X*1.045, Y*1.08, Z*1.07+.022*bell(abs(a), .35, .4)*bell(e, -.4, .5)), ((6, 66) if sg > 0 else (-66, -6)), (-70, -2), 9, 7, wt, mat))
        o.append(shell(B, c, lambda a, e: (X*1.04, Y*1.05, Z*1.10), (-7, 7), (-30, 40), 3, 6, wt, trim or mat))
    if comb:
        n = 9; an = np.linspace(20*D2, 178*D2, n); pts = []; prof = []
        P = np.array([[c+A(sx*.006*s*(1 if q else 0), math.sin(t)*(Y*1.0+comb*q*math.sin((t-an[0])/(an[-1]-an[0])*math.pi)**.6), math.cos(t)*(Z*1.0+comb*q*.8*math.sin((t-an[0])/(an[-1]-an[0])*math.pi)**.6)) for sx, q in ((1, -.05), (1, .5), (.6, .95), (0, 1.05), (-.6, .95), (-1, .5), (-1, -.05))] for t in an]); o.append(grid(P, False, trim or mat, wt=one(B, wt), sharp=60)); 
        if corner_test(o[-1]) < 0: o[-1] = grid(P, False, trim or mat, wt=one(B, wt), sharp=60, flip=True)
    return o
def cyl(B, c, rx, rz, y0, y1, tp, mat, bone, keel=0, n=28, m=4): 
    P = np.array([[(c[0]+math.sin(a)*rx*lerp(1, tp, t), c[1]+lerp(y0, y1, t), c[2]+math.cos(a)*rz*lerp(1, tp, t)+keel*max(math.cos(a), 0)**12) for a in np.linspace(0, TAU, n, endpoint=False)] for t in np.linspace(0, 1, m)]); return grid(P, True, mat, wt=one(B, bone), lip=.005)
def coif(B, mat='mail', gap=.010, face=(-46, 46), low=.10, cape=True):
    """hood that follows the head with an opening for the face"""
    c, hx, hk, hz = head_c(B); X, Y, Z = hx+gap, .122*hk+gap, hz+gap; o = []
    f = lambda a, e: (X, Y, Z*(1+.02*max(0, -math.cos(a)))); o.append(shell(B, c, f, (face[1], 360+face[0]), (-46, 48), 20, 8, 'Head', mat, lip=.004)); o.append(shell(B, c, f, (-180, 180), (48, 90), 24, 5, 'Head', mat, closed=True, lip=0))
    if cape: 
        n = B.J0('neck_01'); P = []
        for t in np.linspace(0, 1, 7): y = lerp(c[1]-Y*.70, n[1]-low, t); r = lerp(.072, .165, ss(.15, 1, t)); P.append([(math.sin(a)*r*(1+.32*ss(.3, 1, t)), y+.03*ss(.4, 1, t)*(1-abs(math.sin(a))**2)*0-.0, lerp(c[2]-.008, n[2]-.022, t)+math.cos(a)*r*(1.12-.12*t)+.0) for a in np.linspace(0, TAU, 26, endpoint=False)])
        o.append(grid(np.array(P)[::-1], True, mat, wt=lambda v: neck_w(B, v), sharp=60))
    return o
def neck_w(B, v): acc = np.zeros((len(v), len(B.bones))); y = v[:, 1]; n = B.J0('neck_01')[1]; h = B.J0('Head')[1]; a = ss(n-.02, n+.05, y); b = ss(h-.03, h+.03, y); acc[:, B.bi['Head']] = b; acc[:, B.bi['neck_01']] = a*(1-b); acc[:, B.bi['spine_03']] = (1-a); return top4(acc)
def hood(B, mat='cloth', depth=.055, point=.05, gap=.024, low=.12, open_=56, fold=.010, drape=1.):
    """deep cloth hood with shoulders"""
    c, hx, hk, hz = head_c(B); X, Y, Z = hx+gap, .126*hk+gap, hz+gap; n = B.J0('neck_01'); o = []; R = 13; S = 22; P = np.zeros((R, S+1, 3))
    # strips running from the left jaw over the crown to the right jaw, front edge to the back of the neck
    for i in range(R):
        t = i/(R-1); b = lerp(open_, 180, t)*D2
        for j in range(S+1):
            s = j/S*2-1; a = s*118*D2; y = math.cos(a); x = math.sin(a); fr = math.cos(b); rad = math.sin(b)**.55 if t > .5 else 1.; zz = fr*(Z+depth*(1-t)**2)+(depth*.5)*(1-t)**3; pt = point*max(0, y)*bell(t, .75, .3); P[i, j] = c+A(x*X*rad*(1+fold*math.sin(t*9+s*4)), (y*(Y+.012)*(rad if y > 0 else 1)-(.0 if y > 0 else .03*0))+pt*.4, zz-pt)
    o.append(grid(P, False, mat, wt=lambda v: neck_w(B, v), sharp=75, lip=.006, lipends=(1, 0), tag='cloth')); 
    if corner_test(o[-1]) < 0: o[-1] = grid(P, False, mat, wt=lambda v: neck_w(B, v), sharp=75, lip=.006, lipends=(1, 0), flip=True, tag='cloth')
    o.append(mantle(B, mat, c[1]-Y*.42, n[1]-low, .088, .20*drape)); return o
def mantle(B, mat='cloth', y1=None, y0=None, r1=.085, r0=.23, rows=8, cols=34, pleat=.008, openf=0, lip=.0, sx=1.25, zoff=-.012):
    """round shoulder cape"""
    n = B.J0('neck_01'); y1 = y1 or n[1]+.07; y0 = y0 or n[1]-.16; P = []; sh = B.J0('upperarm_l')
    for t in np.linspace(0, 1, rows+1):
        k = ss(.0, .62, t); y = lerp(y1, sh[1]+.055, ss(0, .5, t)) if t < .5 else lerp(sh[1]+.055, y0, ((t-.5)/.5)**1.1); r = lerp(r1, r0, k**.9); P.append([(math.sin(a)*(r*sx*(1+.0*k)+pleat*t*math.sin(a*13)), y+(.022*math.cos(a)**2*0), n[2]+zoff+math.cos(a)*(r*.88+pleat*t*math.sin(a*13+1))+.02*k*max(0, math.cos(a))) for a in np.linspace(0, TAU, cols, endpoint=False)])
    def wt(v):
        acc = np.zeros((len(v), len(B.bones))); y = v[:, 1]; h = ss(n[1]+.02, n[1]+.10, y); s = ss(sh[0]*.55, sh[0]*1.15, np.abs(v[:, 0]))*ss(n[1]+.03, n[1]-.05, y)*.55; acc[:, B.bi['neck_01']] = h; L = v[:, 0] > 0; acc[:, B.bi['pad_l']] = s*(1-h)*L; acc[:, B.bi['pad_r']] = s*(1-h)*(~L); acc[:, B.bi['spine_03']] = (1-h)*(1-s); return top4(acc)
    return grid(np.array(P)[::-1], True, mat, wt=wt, sharp=75, lip=lip)
def horn(B, side, base, pts, r, mat='bone', bone='Head', n=12, seg=9, rings=0):
    q = curve([np.asarray(base, float)+A(*p) for p in pts], n); q[:, 0] *= side; t = np.linspace(0, 1, n); return tube(q, r*(1-t**1.4*.93)*(1+rings*np.sin(t*60)*(1-t)), seg, mat=mat, JW=rigid(B, (n+2)*seg, (bone, 1)))
def crown(B, mat='gold', n=9, h=.075, y=.055, r=1.0, flare=.10, jag=1, bone='Head', gemm=None):
    c, hx, hk, hz = head_c(B); rx, rz = (hx+.026)*r, (hz+.026)*r; S = n*4; P = []
    for i in range(3):
        row = []
        for j in range(S): a = j/S*TAU; ph = (j % 4)/4; tip = 1-abs(ph*2-1); tall = 1.35 if (j//4) in (0,) else 1.; hh = [0, .024, .024+h*(tip**1.2)*tall*jag+.004][i]; f = 1+flare*hh/.08; aa = a-math.pi/n; row.append((math.sin(aa)*rx*f, c[1]+y+hh, c[2]+math.cos(aa)*rz*f))
        P.append(row)
    o = [grid(np.array(P), True, mat, wt=one(B, bone), lip=.005, sharp=30)]
    if gemm: a = 0; o.append(lathe([(0, -.012), (.009, 0), (0, .012)], 6, (0, c[1]+y+.014, c[2]+rz*1.03), mat=gemm, JW=rigid(B, 18, (bone, 1)), sharp=20))
    return o
def mask(B, mat='silver', gap=.010, el=(-52, 40), az=62, nose=.016, eyes_='dark', bone='Head', smile=0):
    c, hx, hk, hz = head_c(B); X, Y, Z = hx+gap, .122*hk+gap, hz+gap
    def r(a, e): n = nose*bell(a, 0, .16)*bell(e, -.12, .26); s = -.012*bell(abs(a), .36, .16)*bell(e, .07, .10); ch = .010*bell(abs(a), .5, .25)*bell(e, -.28, .25); m = .007*bell(a, 0, .26)*bell(e, -.55, .07)-.004*bell(a, 0, .3)*bell(e, -.48, .03); b = .008*bell(abs(a), .36, .3)*bell(e, .22, .07); q = n+s+ch+m+b; return (X+q, Y*.98, Z*1.02+q)
    o = [shell(B, c, r, (-az, az), el, 26, 22, bone, mat, lip=.004)]
    if eyes_:
        for sg in (1, -1): o.append(shell(B, c, lambda a, e: (lambda q: (X+q[0]*.0+.0012+r(a, e)[0]-X, Y*.98, r(a, e)[2]+.0014))(r(a, e)), tuple(sorted((sg*14, sg*29))), (1, 6), 5, 2, bone, eyes_, lip=0))
    return o
def halo(B, mat, c, r=.24, w=.018, spikes=16, L=.07, bone='Head', th=.006, tilt=0, arc=360, start=0):
    """ring of light behind the head"""
    o = []; a = np.linspace(0, TAU, 48, endpoint=False); P = np.array([[(c[0]+math.sin(t)*q, c[1]+math.cos(t)*q, c[2]+z) for t in a] for q, z in ((r-w, 0), (r-w, th), (r+w, th), (r+w, 0), (r-w, 0))]); g = grid(P, True, mat, wt=one(B, bone), sharp=25, flip=True); o.append(g if True else g)
    for i in range(spikes): t = i/spikes*TAU; ll = L*(1.5 if i % 4 == 0 else 1 if i % 2 == 0 else .6); d = A(math.sin(t), math.cos(t), 0); s = A(math.cos(t), -math.sin(t), 0); o.append(slab([(0, -w*.75), (ll, 0), (0, w*.75)], th, (A(*c)+d*(r+w*.8)+A(0, 0, th/2), d, s), mat, bevel=.2, JW=rigid(B, 18, (bone, 1))))
    return o
def furroll(B, mat='fur', r=.17, h=.05, tuft=.035, cols=40, y=None, sx=1.28, zoff=-.02, bone=None, seed=1):
    n = B.J0('neck_01'); y = y or n[1]-.005; rs = np.random.RandomState(seed); P = []; K = 9
    for i in range(K+1):
        b = i/K*math.pi*1.25-.5; P.append([(math.sin(a)*(r*sx+math.cos(b)*h+ (tuft*rs.rand()**2)*math.cos(b)), y+math.sin(b)*h*1.1-.028*abs(math.sin(a))**2+tuft*.3*rs.rand(), n[2]+zoff+math.cos(a)*(r*.95+math.cos(b)*h+(tuft*rs.rand()**2)*math.cos(b))) for a in np.linspace(0, TAU, cols, endpoint=False)])
    def wt(v): acc = np.zeros((len(v), len(B.bones))); s = ss(.12, .24, np.abs(v[:, 0]))*.35; L = v[:, 0] > 0; acc[:, B.bi['pad_l']] = s*L; acc[:, B.bi['pad_r']] = s*(~L); acc[:, B.bi['spine_03']] = 1-s; return top4(acc)
    return grid(np.array(P), True, mat, wt=wt, sharp=80)
def scarf(B, mat='cloak', r=.098, h=.052, y=None, tail=.42, seed=2, sx=1.12):
    n = B.J0('neck_01'); y = y or n[1]+.004; rs = np.random.RandomState(seed); o = []
    for k, (rr, yy, hh, ph) in enumerate(((r*1.18, y-.022, h, 0), (r*1.0, y+.030, h*.82, 1.3))):
        P = []; 
        for i in range(11): b = i/10*TAU; P.append([(math.sin(a)*(rr*sx+math.cos(b)*hh*.50*(1+.30*math.sin(a*3+ph)+.16*math.sin(a*8+b*3))), yy+math.sin(b)*hh*.74*(1+.25*math.sin(a*2+ph)+.10*math.sin(a*7-b*2))-.030*max(0, math.cos(a))**2*(1.4-k*.5)+.012*math.sin(a+ph), n[2]-.010+math.cos(a)*(rr*1.02+math.cos(b)*hh*.52*(1+.25*math.sin(a*5+ph)+.15*math.sin(a*9+b*3)))) for a in np.linspace(0, TAU, 34, endpoint=False)])
        o.append(grid(np.array(P), True, mat, wt=lambda v: neck_w(B, v), sharp=80))
    return o
def plume(B, mat='plume', L=.42, n=9, base=None, w=.05, bone='Head', rise=.06, seed=1):
    """horsehair crest falling back from the top of the helmet"""
    c, hx, hk, hz = head_c(B); b = np.asarray(base if base is not None else c+A(0, .135*hk, .01), float); o = []
    for i in range(n):
        s = (i/(n-1)*2-1) if n > 1 else 0; l = L*(1-.25*abs(s)); q = curve([b+A(s*w*.25, 0, .03), b+A(s*w*.5, rise*(1-.3*abs(s)), -.02), b+A(s*w*.9, rise*.9, -.11), b+A(s*w*1.1, rise*.1-.02, -.17), b+A(s*w*1.2, -l*.55, -.19-.02*(i % 2)), b+A(s*w*1.1, -l, -.17)], 12); t = np.linspace(0, 1, 12); o.append(tube(q, .017*(.55+.9*np.sin(t*2.6))*(1-t**4*.85), 6, squash=.6, up=(1, 0, 0), mat=mat, wt=lambda v: plume_w(B, v)))
    return o
def plume_w(B, v): acc = np.zeros((len(v), len(B.bones))); y = v[:, 1]; k = ss(B.J0('Head')[1]+.05, B.J0('neck_01')[1]-.03, y); acc[:, B.bi['Head']] = 1-k; acc[:, B.bi['spine_03']] = k; return top4(acc)
def pouch(B, T, mat='leather', a=70, y=None, s=1., bone='pelvis'):
    y = y or T.y0+.03; r, c = T.at(y, a*D2); r += .045*s; o = A(math.sin(a*D2)*r, y, c+math.cos(a*D2)*r); d = A(math.sin(a*D2), 0, math.cos(a*D2)); X = nrm(np.cross(A(0, 1, 0), d)); q = [(-.045*s, -.04*s), (.045*s, -.04*s), (.05*s, .02*s), (.03*s, .045*s), (-.03*s, .045*s), (-.05*s, .02*s)]; return slab(q, .05*s, (o, X, (0, 1, 0)), mat, bevel=.15, JW=rigid(B, 36, (bone, 1)))
def strap(B, T, mat='leather', a0=20, a1=205, y0=None, y1=None, w=.035, out=.024, n=22, over=True):
    """diagonal baldric from the left hip over the right shoulder and back down"""
    y0 = y0 or T.y0+.06; y1 = y1 or T.y1-.02; pts = []; nr = []
    for t in np.linspace(0, 1, n): a = lerp(a0, -65, t)*D2; y = lerp(y0, y1, t); r, c = T.at(y, a); r += out; pts.append((math.sin(a)*r, y, c+math.cos(a)*r)); nr.append((math.sin(a), .2, math.cos(a)))
    for t in np.linspace(0, 1, n)[1:]: a = lerp(-65, -180-60, t)*D2; y = lerp(y1, y0, t); r, c = T.at(y, a); r += out; pts.append((math.sin(a)*r, y+.02*math.sin(t*math.pi), c+math.cos(a)*r)); nr.append((math.sin(a), .2, math.cos(a)))
    pts = ndi.gaussian_filter1d(np.array(pts), 1.4, axis=0, mode='nearest'); nr = nrm(ndi.gaussian_filter1d(np.array(nr), 2, axis=0)); Tt = nrm(np.gradient(pts, axis=0)); S = nrm(np.cross(nr, Tt)); P = np.stack([pts-S*w/2, pts-S*w*.25+nr*.004, pts+S*w*.25+nr*.004, pts+S*w/2], 1); g = grid(P, False, mat, wt=lambda v: spine_w(B, v), lip=.0); return g if corner_test(g) > 0 else grid(P, False, mat, wt=lambda v: spine_w(B, v), flip=True)
def cape(B, mat='cape', w=.52, L=1.15, cols=8, rows=12, y=None, z=None, flare=1.45, wrap=.055, name='cape', bone='spine_03', x=0, tilt=0):
    """simulated at runtime: a sheet hanging from the shoulders"""
    n = B.J0('neck_01'); y = y or n[1]-.045; z = z if z is not None else -(B.reach('torso', (0, y, 0), (0, 0, -1))+.075); P = np.zeros((rows+1, cols+1, 3))
    for i in range(rows+1):
        t = i/rows
        for j in range(cols+1): s = j/cols*2-1; W = w/2*lerp(1, flare, t**.8); P[i, j] = (s*W, y-L*t+.02*(1-s*s)*(1-t), z-.05*t+wrap*s*s*(1-.6*t)+.012*math.sin(s*7)*t)
    if tilt: c0 = P[0].mean(0); P = c0+(P-c0)@rot((0, 1, 0), tilt*D2).T
    P[..., 0] += x
    if x and tilt: P[..., 2] = P[..., 2]
    p = grid(P, False, mat, wt=lambda v: rigid(B, len(v), ('spine_03', 1)), sharp=180, tag='cape'); p.pm[..., 1] = 1-p.pm[..., 1]; p.cloth = dict(name=name, rows=rows+1, cols=cols+1, bone=bone); return p
def tubehair(B, mat='hair', n=26, L=.5, seed=3, r=.012, az=(70, 290), top=.10, out=.05, bone='Head', wave=.03, grav=1.):
    """locks of hair falling from the scalp"""
    c, hx, hk, hz = head_c(B); rs = np.random.RandomState(seed); o = []
    for i in range(n):
        a = lerp(az[0], az[1], (i+.5)/n)*D2+rs.uniform(-.08, .08); e = rs.uniform(.35, 1.1); d = A(math.sin(a)*math.cos(e)*(hx+.008), math.sin(e)*.126*hk, math.cos(a)*math.cos(e)*(hz+.008)); p0 = c+d; l = L*rs.uniform(.75, 1.05); pts = [p0*1.0]; o2 = A(math.sin(a), 0, math.cos(a)); 
        for t in np.linspace(0, 1, 7)[1:]: pts.append(c+A(math.sin(a)*(hx+.016+out*t), lerp(d[1], -.02-l, t**grav), math.cos(a)*(hz+.014+out*t))+A(math.sin(t*9+i), 0, math.cos(t*8+i))*wave*t)
        q = curve(pts, 9); tt = np.linspace(0, 1, 9); o.append(tube(q, r*(1.0+.35*np.sin(tt*math.pi))*(1-tt**3*.9), 6, squash=.45, up=o2, mat=mat, JW=None, wt=lambda v: neck_w(B, v)))
    return o
def cull(parts, B, under=('under',), dist=.05):
    """drop faces of the undersuit that plates hide completely"""
    parts = flat_(parts); P = []; F = []; PB = []; o = 0; grp = lambda b: 'trunk' if any(k in b for k in ('spine', 'neck')) else b
    for p in parts:
        if p.tag in under or p.tag in ('cape', 'thin'): continue
        P.append(p.v); mb = p.J[np.arange(len(p.v)), np.argmax(p.W, 1)]
        for q in p.f: g = [int(i) for i in q if i >= 0]; F.append([i+o for i in g]); PB.append(grp(B.bones[mb[g[0]]]))
        o += len(p.v)
    if not P: return parts
    t = BVHTree.FromPolygons([tuple(q) for q in np.concatenate(P)], F)
    for p in parts:
        if p.tag not in under: continue
        keep = []
        if p.src is not None and hasattr(p.src, 'keep'): keep = list(p.src.keep)
        for i, q in enumerate(p.f if not keep else []):
            ids = [k for k in q if k >= 0]; c = p.v[ids].mean(0); a = p.v[ids]; n = nrm(np.cross(a[1]-a[0], a[2]-a[0])); u = nrm(np.cross(n, A(.3, .5, .8))); w = np.cross(n, u); mw = p.W[ids].max(1).min(); g0 = grp(B.bones[p.J[ids[0], np.argmax(p.W[ids[0]])]]); hid = g0 != 'pelvis' and mw > (.4 if g0 == 'trunk' else .88)
            for x, y in ((0, 0), (.7, 0), (-.7, 0), (0, .7), (0, -.7)):
                if not hid: break
                h = t.ray_cast(Vector(c-n*.002), Vector(nrm(n+u*x+w*y)), dist); hid = h[0] is not None and PB[h[2]] == g0
            keep.append(not hid)
        k = np.array(keep); p.keep = k; p.f = p.f[k]; p.uv = p.uv[k]; p.pm = p.pm[k]
        if len(p.f): ids = np.unique(p.f[p.f >= 0]); re = -np.ones(len(p.v)+1, int); re[ids] = np.arange(len(ids)); p.f = np.where(p.f >= 0, re[p.f], -1); p.v = p.v[ids]; p.J = p.J[ids]; p.W = p.W[ids]
    return [p for p in parts if len(p.f)]
def boxp(B, c, size, mat, bone, R=None, bev=.0, sharp=30):
    """box with softened silhouette, for packs and crates"""
    x, y, z = [q/2 for q in size]; q = [(-x, -z), (x, -z), (x, z), (-x, z)]; q = [(a*(1-bev), b) if i % 2 else (a, b*(1-bev)) for a, b in q for i in (0, 1)] if bev else q; q = np.array(q); rows = [np.stack([q[:, 0]*k, np.full(len(q), yy), q[:, 1]*k], 1) for k, yy in ((0, -y), (1-bev, -y), (1, -y*(1-bev*1.5)), (1, y*(1-bev*1.5)), (1-bev, y), (0, y))]; P = np.array(rows)[:, ::-1]; R = np.eye(3) if R is None else R; P = P@R.T+np.asarray(c, float); g = weld_poles(grid(P, True, mat, JW=None, wt=one(B, bone), sharp=sharp)); return g if corner_test(g) > 0 else weld_poles(grid(P, True, mat, wt=one(B, bone), sharp=sharp, flip=True))
def arcshape(B, mat, c, r, a0, a1, w, bone='Head', squash=.35, n=20, tilt=0, up=(0, 0, 1)):
    """crescent: a tube along an arc that thins out at both ends"""
    t = np.linspace(a0*D2, a1*D2, n); u = np.linspace(-1, 1, n); pts = np.array([A(*c)+rot((1, 0, 0), tilt*D2)@A(math.sin(q)*r, math.cos(q)*r, 0) for q in t]); return tube(pts, w*np.sqrt(np.maximum(1-u*u, 0))**1.0+.0012, 8, squash=squash, up=up, mat=mat, JW=rigid(B, (n+2)*8, (bone, 1)))
def feathers(B, mat, base, side, n=6, L=.30, w=.032, a0=100, a1=20, out=.25, bone='Head', back=.35, shrink=.55, th=.007):
    """a small wing: long leaves fanned out from one point"""
    o = []
    for i in range(n):
        t = i/max(n-1, 1); a = lerp(a0, a1, t)*D2; l = L*(1-shrink*(1-t)) if a0 > a1 else L*(1-shrink*t); d = nrm(A(side*(out+.25*math.cos(a)), math.sin(a), -back-.8*max(0, math.cos(a)))); s = nrm(np.cross(d, A(side*.25, 0, 1.))); b = A(*base)+A(side*.004*i, -.012*i+.02, -.006*i); q = [(0, -w*.35), (l*.35, -w*.55), (l*.8, -w*.42), (l, 0), (l*.8, w*.42), (l*.35, w*.55), (0, w*.35)]; o.append(slab(q, th, (b, d, s), mat, bevel=.25, JW=rigid(B, 42, (bone, 1))))
    return o
def hat(B, mat='hat', band='gold', kind='witch', r=.25, h=.34, bend=.12, tilt=-8):
    c, hx, hk, hz = head_c(B); c = c+A(0, .050*hk, -.006); P = []; X, Z = hx+.020, hz+.018; R = rot((1, 0, 0), tilt*D2)
    pr = [(r/X, -.004), (r/X*1.0, .004), (1.28, .010), (1.02, .022), (.96, .06)] if kind == 'witch' else [(r/X, -.012), (r/X, -.004), (1.25, .004), (1.02, .018), (1.0, .075), (.92, .110), (.5, .118), (0, .118)]
    if kind == 'witch': pr += [(lerp(.96, .05, t**.8), .06+h*t) for t in np.linspace(0, 1, 8)[1:]]
    for k, (q, y) in enumerate(pr):
        t = max(0, (y-.06)/h); row = []
        for a in np.linspace(0, TAU, 30, endpoint=False): wv = (.018*math.sin(a*3+.6)+.012*math.sin(a*2)) if k < 2 else 0; row.append(c+R@A(math.sin(a)*X*q+.02*math.sin(t*5), y+wv-(.03*t*t if kind == 'witch' else 0), math.cos(a)*Z*q*(1 if q > 1.2 else 1)-bend*t*t*1.6))
        P.append(row)
    o = [weld_poles(grid(np.array(P), True, mat, wt=one(B, 'Head'), sharp=50))]; o.append(grid(np.array([[c+R@A(math.sin(a)*X*q, y, math.cos(a)*Z*q) for a in np.linspace(0, TAU, 30, endpoint=False)] for q, y in ((1.035, .020), (1.03, .05))]), True, band, wt=one(B, 'Head'), lip=.004)); return o
def locks(B, mat, pts, r=.014, n=10, wt=None, bone='Head', squash=.5, seg=6): q = curve(pts, n); t = np.linspace(0, 1, n); return tube(q, r*(1+.3*np.sin(t*3))*(1-t**3*.88), seg, squash=squash, mat=mat, wt=wt or one(B, bone))
def beard(B, mat='hair', L=.16, n=13, r=.013, spread=.9, seed=5, icy=False):
    c, hx, hk, hz = head_c(B); rs = np.random.RandomState(seed); o = []
    for i in range(n): s = i/(n-1)*2-1; a = s*spread; p = c+A(math.sin(a)*hx*.92, -.070*hk+.030*s*s, math.cos(a)*(hz*.93)+.004); l = L*(1-.45*abs(s))*rs.uniform(.8, 1.1); o.append(locks(B, mat, [p, p+A(math.sin(a)*.014, -.35*l, .022), p+A(math.sin(a)*.010+rs.uniform(-.01, .01), -l, .012)], r*rs.uniform(.8, 1.2), 7, wt=lambda v: beard_w(B, v), seg=5 if icy else 6))
    return o
def beard_w(B, v): acc = np.zeros((len(v), len(B.bones))); y = v[:, 1]; k = ss(B.J0('Head')[1]+.02, B.J0('neck_01')[1]-.05, y)*.6; acc[:, B.bi['Head']] = 1-k; acc[:, B.bi['spine_03']] = k; return top4(acc)
def stuck(B, p, d, L, bone, blade='steel', grip='leather', gd='gold', w=.022, roll=0):
    """a sword driven through something: p = where it enters, d = towards the handle"""
    d = nrm(np.asarray(d, float)); s = nrm(np.cross(d, A(.2, .3, 1))); s = rot(d, roll)@s; p = np.asarray(p, float); q = [(-L*.55, 0), (-L*.47, -w), (L*.35, -w*1.1), (L*.35, w*1.1), (-L*.47, w)]; o = [slab(q, .010, (p, d, s), blade, bevel=.35, JW=rigid(B, 30, (bone, 1)))]; g = p+d*L*.36; o.append(slab([(-.012, -.075), (.012, -.075), (.016, 0), (.012, .075), (-.012, .075), (-.016, 0)], .018, (g, d, s), gd, bevel=.2, JW=rigid(B, 36, (bone, 1)))); o.append(tube([g+d*.008, g+d*.13], .011, 7, mat=grip, JW=rigid(B, 28, (bone, 1)))); o.append(lathe([(0, -.02), (.018, 0), (0, .02)], 7, g+d*.145, mat=gd, JW=rigid(B, 21, (bone, 1)))); return o
def boulder(B, c, r, mat, bone, seed=0, n=10, m=7, R=None, rough=.22, facet=26):
    """an irregular block of stone"""
    rs = np.random.RandomState(seed); D = nrm(rs.randn(14, 3)); H = rs.uniform(.62, 1., 14); r = np.array(r if not np.isscalar(r) else (r, r, r), float); P = []; RR = np.eye(3) if R is None else R
    for e in np.linspace(-math.pi/2, math.pi/2, m+1):
        row = []
        for a in np.linspace(0, TAU, n, endpoint=False): d = A(math.sin(a)*math.cos(e), math.sin(e), math.cos(a)*math.cos(e)); k = min((H/np.maximum(D@d, 1e-3))[D@d > .05].min(), 1.25); row.append(np.asarray(c)+RR@(d*k*r))
        P.append(row)
    P = np.array(P); P[0] = P[0].mean(0); P[-1] = P[-1].mean(0); return weld_poles(grid(P, True, mat, wt=one(B, bone), sharp=facet))
