"""Reshef, the fire dragon that swallowed a shard: lofted body, sculpted head, four legs, two bat wings, own skeleton."""
import sys; from beasts import *
from numba import njit, prange
import numba as nb
@njit(cache=True, fastmath=True)
def _h(x, y, z, s): n = math.sin(x*127.1+y*311.7+z*74.7+s*53.3)*43758.5453; return n-math.floor(n)
@njit(parallel=True, cache=True, fastmath=True)
def cellv(P, f, s):
    n = len(P); o = np.zeros((n, 6))
    for i in prange(n):
        x, y, z = P[i, 0]*f, P[i, 1]*f, P[i, 2]*f; ix, iy, iz = math.floor(x), math.floor(y), math.floor(z); d1 = d2 = 9.; vx = vy = vz = 0.; h = 0.
        for a in range(-1, 2):
            for b in range(-1, 2):
                for c in range(-1, 2):
                    cx, cy, cz = ix+a, iy+b, iz+c; px = cx+.15+.7*_h(cx, cy, cz, s); py = cy+.15+.7*_h(cx, cy, cz, s+1); pz = cz+.15+.7*_h(cx, cy, cz, s+2); dx, dy, dz = x-px, y-py, z-pz; d = math.sqrt(dx*dx+dy*dy+dz*dz)
                    if d < d1: d2 = d1; d1 = d; vx, vy, vz = dx, dy, dz; h = _h(cx, cy, cz, s+7)
                    elif d < d2: d2 = d
        o[i, 0] = d1; o[i, 1] = d2-d1; o[i, 2] = vx; o[i, 3] = vy; o[i, 4] = vz; o[i, 5] = h
    return o
V3 = lambda *a: A(*a)
class Drake:
    def __init__(s):
        J = {}; s.par_ = {}
        def b(n, p, par): J[n] = A(*p); s.par_[n] = par
        b('pelvis', (0, 2.25, -1.9), None); b('spine1', (0, 2.42, -.95), 'pelvis'); b('spine2', (0, 2.52, 0), 'spine1'); b('chest', (0, 2.52, .95), 'spine2')
        nk = [(0, 2.66, 1.80), (0, 2.98, 2.45), (0, 3.42, 2.98), (0, 3.92, 3.38), (0, 4.38, 3.78), (0, 4.72, 4.22)]
        for i, p in enumerate(nk): b(f'neck{i+1}', p, f'neck{i}' if i else 'chest')
        b('head', (0, 4.92, 4.72), 'neck6'); b('jaw', (0, 4.80, 4.86), 'head')
        tl = [(0, 2.02, -2.95), (0, 1.72, -3.95), (0, 1.45, -4.95), (0, 1.24, -5.95), (0, 1.10, -6.95), (0, 1.04, -7.9), (0, 1.06, -8.8), (0, 1.14, -9.6)]; s.tip = A(0, 1.26, -10.4)
        for i, p in enumerate(tl): b(f'tail{i+1}', p, f'tail{i}' if i else 'pelvis')
        for d, k in (('l', 1), ('r', -1)):
            L = lambda n, p, par: b(n+'_'+d, (p[0]*k, p[1], p[2]), par+('_'+d if par not in ('pelvis', 'chest') else ''))
            L('thigh', (.80, 2.15, -1.75), 'pelvis'); L('shin', (1.12, 1.42, -1.02), 'thigh'); L('meta', (1.14, .72, -1.98), 'shin'); L('toe', (1.18, .16, -1.55), 'meta')
            L('arm', (.86, 2.02, 1.12), 'chest'); L('fore', (1.20, 1.28, .52), 'arm'); L('paw', (1.20, .30, 1.10), 'fore')
            L('wingA', (.60, 3.22, .85), 'chest'); L('wingB', (2.10, 3.62, -.25), 'wingA'); L('wingC', (3.75, 4.02, 1.25), 'wingB')
            for i, (m, e) in enumerate(WF): L(f'f{i+1}a', (3.75, 4.02, 1.25), 'wingC'); L(f'f{i+1}b', m, f'f{i+1}a')
        s.bones = list(J); s.bi = {n: i for i, n in enumerate(s.bones)}; s.head = np.array([J[n] for n in s.bones]); s.par = [s.bi[s.par_[n]] if s.par_[n] else -1 for n in s.bones]
    def __getitem__(s, n): return s.head[s.bi[n]]
WF = [((6.55, 4.62, 2.05), (9.0, 4.40, .55)), ((6.35, 4.42, -.50), (7.75, 4.02, -2.75)), ((5.20, 4.20, -1.45), (5.75, 3.80, -4.05)), ((3.75, 4.02, -1.60), (3.55, 3.55, -3.95))]
def chain(s, names, S, ends=None):
    """weights along a chain of bones: S = arc position of each vertex, ends = arc position of the joints"""
    J = np.zeros((len(S), 4), int); W = np.zeros((len(S), 4)); mid = (ends[:-1]+ends[1:])/2; x = np.interp(S, mid, np.arange(len(mid))); k = np.clip(np.floor(x).astype(int), 0, len(names)-2) if len(names) > 1 else np.zeros(len(S), int); f = np.clip(x-k, 0, 1); f = f*f*(3-2*f); ix = np.array([s.bi[n] for n in names]); J[:, 0] = ix[k]; J[:, 1] = ix[np.minimum(k+1, len(names)-1)]; W[:, 0] = 1-f; W[:, 1] = f; return J, W
def limb(s, pts, names, prof, seg=14, n=26, mat='skin', muscle=None):
    P = curve(pts, n); joints = np.array(pts); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); je = np.array([L[np.argmin(np.linalg.norm(P-j, axis=1))] for j in joints]); je[-1] = L[-1]; t = np.linspace(0, 1, n); r = np.interp(t, [q[0] for q in prof], [q[1] for q in prof]); sq = np.interp(t, [q[0] for q in prof], [q[2] if len(q) > 2 else 1. for q in prof]); T = nrm(np.gradient(P, axis=0)); rows = []; u = A(0, 0, 1)
    for i in range(n): sd = nrm(np.cross(T[i], u)); u2 = np.cross(sd, T[i]); a = np.linspace(0, TAU, seg, endpoint=False); k = 1+(muscle(t[i], a) if muscle else 0); rows.append(P[i]+(sd*np.cos(a)[:, None]*r[i]+u2*np.sin(a)[:, None]*(r[i]*sq[i]))*np.reshape(k, (-1, 1)))
    g = grid(np.array(rows), True, flip=True, mat=mat, wt=lambda v: chain(s, names, np.repeat(L, seg), je)); return g
def claw(s, p, d, L, r, bone_, mat='horn', bend=(0, -1, 0), n=8, seg=7):
    d = nrm(A(*d)); t = np.linspace(0, 1, n); pts = np.array([A(*p)+d*L*q+A(*bend)*L*.28*q*q for q in t]); return tube(pts, r*(1-t**1.5*.97), seg, mat=mat, JW=rigid(s, (n+2)*seg, (bone_, 1)))
def fin(s, o, back, up, h, w, th, bone_, lean=.55, mat='horn'):
    q = [(-w*.5, -.06), (w*.5, -.06), (w*.55+h*lean*.35, h*.35), (h*lean+w*.25, h), (h*lean*.55, h*.62), (-w*.18, h*.30)]; return slab(q, th, (o, back, up), mat, .55, JW=rigid(s, 36, (bone_, 1)))
def dragon():
    s = Drake(); parts = []; B = s.bi
    # --- body, one loft from the tail tip to the skull
    names = [f'tail{i}' for i in range(8, 0, -1)]+['pelvis', 'spine1', 'spine2', 'chest']+[f'neck{i}' for i in range(1, 7)]+['head']; joints = [s.tip]+[s[n] for n in names[:-1]]; js = [s.tip]+[s[f'tail{i}'] for i in range(8, 0, -1)]+[s['pelvis'], s['spine1'], s['spine2'], s['chest']]+[s[f'neck{i}'] for i in range(1, 7)]+[s['head'], s['head']+A(0, .02, .25)]
    N = 116; C = curve(js, N); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); je = np.array([L[np.argmin(np.linalg.norm(C-j, axis=1))] for j in js]); T = nrm(np.gradient(C, axis=0)); seg = 30
    #            joint: tip   t8   t7   t6   t5   t4   t3   t2   t1   pel   sp1   sp2  chest  n1   n2   n3   n4   n5   n6  head
    rx = np.interp(L, je, [.03, .10, .15, .20, .26, .33, .42, .53, .68, .94, .98, 1.06, 1.16, .92, .66, .52, .45, .41, .39, .40, .40]); ru = np.interp(L, je, [.03, .11, .16, .22, .28, .36, .46, .58, .74, .90, .92, 1.00, 1.06, .84, .64, .53, .46, .42, .40, .40, .38]); rd = np.interp(L, je, [.03, .09, .13, .18, .23, .30, .38, .48, .64, .88, .98, 1.18, 1.32, 1.02, .70, .54, .46, .41, .38, .36, .30]); sm = lambda q: ndi.gaussian_filter1d(q, 1.6, mode='nearest'); rx, ru, rd = sm(rx), sm(ru), sm(rd); rows = []
    for i in range(N):
        up = nrm(np.cross(T[i], (1, 0, 0))); up = up if up[1] > 0 else -up; a = np.linspace(0, TAU, seg, endpoint=False); sa, ca = np.sin(a), np.cos(a) # a=0 underneath
        y = np.where(ca > 0, -rd[i]*np.abs(ca)**.92, ru[i]*np.abs(ca)**.86); x = rx[i]*np.sign(sa)*np.abs(sa)**.88; rid = np.exp(-((a-math.pi)/.16)**2)*.10*ru[i]; sh = np.exp(-((L[i]-je[12])/.75)**2)*.16+np.exp(-((L[i]-je[9])/.65)**2)*.13; x = x*(1+sh*np.exp(-((np.abs(np.abs(a-math.pi)-1.35))/.5)**2)); rows.append(C[i]+np.outer(x, (1, 0, 0))+np.outer(y+rid, up))
    body = grid(np.array(rows), True, mat='body', wt=lambda v: chain(s, names, np.repeat(L, seg), np.concatenate([je[:-2], [je[-2]+.12]]) if False else je[:len(names)+1])); parts.append(body)
    # --- dorsal spines
    Tm = lambda S: np.array([np.interp(S, L, C[:, k]) for k in range(3)]); nm = lambda S: names[int(np.clip(np.searchsorted(je, S)-1, 0, len(names)-1))]; S = L[-1]-.75; k = 0
    while S > 1.0:
        c = Tm(S); t = nrm(Tm(S+.05)-Tm(S-.05)); up = nrm(np.cross(t, (1, 0, 0))); up = up if up[1] > 0 else -up; r = np.interp(S, L, ru); x = S/L[-1]; h = np.interp(x, [0, .12, .30, .48, .60, .70, .82, 1], [.10, .20, .36, .56, .74, .62, .40, .24])*(1.12 if k % 2 else .88); parts.append(fin(s, c+up*(r*1.05), -t, up, h, h*.52, h*.16, nm(S))); S -= h*.62+.06; k += 1
    for i in range(7): # barbs at the tail end
        S = .25+i*.30; c = Tm(S); t = nrm(Tm(S+.05)-Tm(S-.05)); q = claw(s, c+A(np.interp(S, L, rx)*.7, 0, 0), A(1, .10, -.75), .26+.05*i*(1-i/9), .045+.006*i, nm(S), bend=(0, .2, -.4), n=6, seg=6); parts += [q, q.mirror(s)]
    # --- skull
    H = s['head']; hz = [-.34, -.12, .10, .30, .50, .72, .95, 1.18, 1.38, 1.52, 1.60]; W_ = [.40, .47, .50, .46, .385, .315, .27, .235, .215, .16, .03]; U_ = [.38, .43, .46, .43, .345, .265, .215, .185, .19, .13, .03]; D_ = [.28, .22, .17, .13, .11, .10, .095, .09, .085, .06, .02]; cy = [0, 0, .02, .02, 0, -.03, -.055, -.075, -.085, -.10, -.12]
    n = 34; zz = np.linspace(hz[0], hz[-1], n); f = lambda q: ndi.gaussian_filter1d(np.interp(zz, hz, q), .8, mode='nearest'); wz, uz, dz_, yz = f(W_), f(U_), f(D_), f(cy); rows = []; sg = 26
    for i in range(n):
        a = np.linspace(0, TAU, sg, endpoint=False); sa, ca = np.sin(a), np.cos(a); y = np.where(ca > 0, -dz_[i]*np.abs(ca)**.5, uz[i]*np.abs(ca)**.80); x = wz[i]*np.sign(sa)*np.abs(sa)**.72; z = zz[i]; br = math.exp(-((z-.34)/.17)**2); el = np.abs(np.abs(a-math.pi)-.95); x = x*(1+.10*br*np.exp(-(el/.22)**2)); y = y+.07*br*np.exp(-(el/.22)**2)-.085*math.exp(-((z-.40)/.12)**2)*np.exp(-((np.abs(np.abs(a-math.pi)-1.32))/.20)**2)*0; soc = math.exp(-((z-.42)/.10)**2)*np.exp(-((np.abs(a-math.pi)-1.24)/.17)**2); x = x*(1-.20*soc); nos = math.exp(-((z-1.40)/.075)**2)*np.exp(-((np.abs(a-math.pi)-.62)/.24)**2); y = y+.05*nos; dent = math.exp(-((z-1.44)/.03)**2)*np.exp(-((np.abs(a-math.pi)-.74)/.12)**2); x = x*(1-.35*dent); lip = np.exp(-((a-0)/.9)**2)+np.exp(-((a-TAU)/.9)**2); rows.append(H+np.stack([x, y+yz[i], np.full(sg, z)], 1))
    parts.append(grid(np.array(rows), True, mat='head', JW=rigid(s, n*sg, ('head', 1)), flip=True))
    J = s['jaw']; jz = np.linspace(-.10, 1.40, 24); jw = ndi.gaussian_filter1d(np.interp(jz, [-.1, .1, .35, .7, 1.05, 1.28, 1.40], [.36, .42, .37, .27, .205, .15, .02]), .7, mode='nearest'); jd = np.interp(jz, [-.1, .1, .35, .7, 1.05, 1.28, 1.40], [.17, .24, .21, .15, .13, .11, .03]); ju = np.interp(jz, [-.1, .1, .5, 1.4], [.02, .02, .035, .02]); jy = np.interp(jz, [-.1, .2, .8, 1.3, 1.4], [-.03, -.06, -.085, -.075, -.07]); rows = []
    for i in range(24): a = np.linspace(0, TAU, 20, endpoint=False); sa, ca = np.sin(a), np.cos(a); y = np.where(ca > 0, -jd[i]*np.abs(ca)**.7, ju[i]*np.abs(ca)**.5); x = jw[i]*np.sign(sa)*np.abs(sa)**.72; rows.append(J+np.stack([x, y+jy[i], np.full(20, jz[i])], 1))
    parts.append(grid(np.array(rows), True, mat='head', JW=rigid(s, 480, ('jaw', 1)), flip=True))
    parts.append(tube(curve([J+A(0, -.035, .12), J+A(0, -.02, .55), J+A(0, .0, .95), J+A(0, .035, 1.12)], 9), np.array([.12, .13, .13, .12, .11, .10, .08, .05, .02]), 8, squash=.35, mat='mouth', JW=rigid(s, 88, ('jaw', 1)))); parts.append(lathe([(0, 0), (.20, .01), (.26, .10), (.22, .2)], 12, mat='throat', JW=rigid(s, 48, ('head', 1))).move(lambda v: H+A(0, -.13, .10)+np.stack([v[:, 0], v[:, 2]*.6, -v[:, 1]], 1)))
    for i in range(11): # teeth
        z = .36+i*.108; x = np.interp(z, zz, wz)*.90; yb = np.interp(z, zz, yz)-np.interp(z, zz, dz_)*.62; Lt = .115+.075*(i in (1, 6, 9))+.03*(i % 2); q = claw(s, H+A(x, yb, z), (.10, -1, .05), Lt, .026+.006*(Lt > .15), 'head', 'tooth', (-.2, 0, -.25), 5, 6); parts += [q, q.mirror(s)]
        z2 = .32+i*.095; x2 = np.interp(z2, jz, jw)*.86; q = claw(s, J+A(x2, np.interp(z2, jz, jy)+.005, z2), (.06, 1, .05), .09+.055*(i in (3, 8)), .022, 'jaw', 'tooth', (-.2, 0, -.2), 5, 6); parts += [q, q.mirror(s)]
    ey = lathe([(0, -.075), (.055, -.05), (.078, 0), (.055, .05), (0, .075)], 12, mat='eye', JW=rigid(s, 60, ('head', 1))).move(lambda v: H+A(.365, .150, .435)+(v*A(.62, .60, 1.05))@np.array([[1, 0, 0], [0, math.cos(.32), -math.sin(.32)], [0, math.sin(.32), math.cos(.32)]])); parts += [ey, ey.mirror(s)]
    for q in (tube(curve([H+A(.300, .205, .70), H+A(.395, .225, .54), H+A(.455, .270, .38), H+A(.470, .345, .16), H+A(.40, .42, -.06)], 14), np.array([.02, .04, .055, .062, .066, .068, .068, .066, .062, .058, .05, .042, .03, .015]), 9, squash=.62, mat='head', JW=rigid(s, 144, ('head', 1))), tube(curve([H+A(.310, .125, .66), H+A(.400, .085, .47), H+A(.440, .110, .28)], 9), np.array([.012, .026, .034, .038, .038, .036, .032, .024, .01]), 7, squash=.7, mat='head', JW=rigid(s, 77, ('head', 1)))): parts += [q, q.mirror(s)]
    def horn_(pts, r, n=16, bone_='head'): t = np.linspace(0, 1, n); q = tube(curve([H+A(*p) for p in pts], n), r*(1-t**1.35*.965)*(1+.07*np.sin(t*46)), 10, mat='horn', JW=rigid(s, (n+2)*10, (bone_, 1))); return [q, q.mirror(s)]
    parts += horn_([(.26, .34, -.02), (.40, .62, -.42), (.55, .74, -.95), (.62, .98, -1.45), (.56, 1.34, -1.72)], .125, 22)+horn_([(.38, .20, -.10), (.60, .28, -.42), (.78, .26, -.80), (.84, .40, -1.08)], .080)+horn_([(.43, .02, -.05), (.64, -.02, -.30), (.78, -.08, -.58)], .060, 11)+horn_([(.36, .30, .30), (.42, .42, .16), (.45, .50, -.02)], .050, 8)
    q = claw(s, H+A(0, .12, 1.30), (0, 1, -.25), .24, .060, 'head', bend=(0, 0, -.9)); parts.append(q); parts += [claw(s, H+A(0, .20+.05*i, 1.02-.22*i), (0, 1, -.6), .15+.02*i, .040, 'head', bend=(0, 0, -.6), n=5, seg=6) for i in range(3)]
    for i in range(4): q = claw(s, J+A(.30-.045*i, -.17+.02*i, .14+.27*i), (.35, -1, -.55), .17-.02*i, .036, 'jaw', bend=(0, .1, -.6), n=5, seg=6); parts += [q, q.mirror(s)]
    # --- legs
    hl = limb(s, [s['thigh_l']+A(-.12, .28, -.05), s['shin_l'], s['meta_l'], s['toe_l'], s['toe_l']+A(.02, -.06, .42)], ['thigh_l', 'shin_l', 'meta_l', 'toe_l'], [(0, .40, 1.3), (.12, .56, 1.25), (.27, .44, 1.15), (.40, .30, 1.1), (.55, .22, 1.15), (.66, .16, 1.2), (.78, .15, 1.1), (.88, .20, .9), (1, .10, .6)], 16, 30); fl = limb(s, [s['arm_l']+A(-.16, .34, .10), s['fore_l'], s['paw_l'], s['paw_l']+A(.02, -.20, .42)], ['arm_l', 'fore_l', 'paw_l'], [(0, .36, 1.2), (.14, .46, 1.25), (.34, .34, 1.15), (.48, .24, 1.1), (.66, .19, 1.1), (.78, .16, 1.0), (.88, .19, .8), (1, .09, .6)], 16, 26); parts += [hl, hl.mirror(s), fl, fl.mirror(s)]
    for bn, o, k in (('toe_l', s['toe_l']+A(.02, -.05, .22), 1.), ('paw_l', s['paw_l']+A(.02, -.16, .20), .9)):
        for j, an in enumerate((-34, 0, 34)):
            d = A(math.sin(an*D2), -.05, math.cos(an*D2)); p0 = o+d*.05; t = tube(curve([p0, p0+d*.22*k+A(0, .07, 0), p0+d*.42*k+A(0, .02, 0), p0+d*.54*k+A(0, -.045, 0)], 8), np.array([.11, .115, .10, .092, .086, .08, .07, .05])*k, 9, mat='skin', JW=rigid(s, 90, (bn, 1))); c = claw(s, p0+d*.50*k+A(0, .0, 0), d+A(0, .15, 0), .30*k, .058*k, bn, bend=(0, -.85, 0)); parts += [t, t.mirror(s), c, c.mirror(s)]
        c = claw(s, o+A(0, .0, -.28), (0, -.1, -1), .24*k, .05*k, bn, bend=(0, -.8, 0)); parts += [c, c.mirror(s)]
    el = [claw(s, s['fore_l']+A(.05, .05, -.22), (.2, .35, -1), .34, .055, 'fore_l', bend=(0, .4, 0)), claw(s, s['meta_l']+A(.0, .02, -.16), (.1, .4, -1), .30, .05, 'meta_l', bend=(0, .4, 0)), claw(s, s['shin_l']+A(.05, .12, .30), (.2, .5, 1), .22, .05, 'shin_l', bend=(0, .3, 0))]; parts += el+[q.mirror(s) for q in el]
    # --- wings
    W0, W1, W2 = s['wingA_l'], s['wingB_l'], s['wingC_l']; arm = limb(s, [W0+A(-.25, -.28, .02), W1, W2], ['wingA_l', 'wingB_l'], [(0, .34, 1.2), (.16, .30, 1.2), (.34, .19, 1.1), (.50, .155, 1.05), (.62, .185, 1.1), (.80, .125), (1, .12)], 12, 26, 'skin'); parts += [arm, arm.mirror(s)]; kn = lathe([(0, -.16), (.12, -.10), (.16, 0), (.12, .10), (0, .16)], 10, W2, mat='skin', JW=rigid(s, 50, ('wingC_l', 1))); parts += [kn, kn.mirror(s)]
    for d, l, r in (((.35, .55, .9), .55, .085), ((-.5, .5, .8), .30, .06)): c = claw(s, W2+nrm(A(*d))*.08, d, l, r, 'wingC_l', bend=(.2, -.5, .3)); parts += [c, c.mirror(s)]
    c = claw(s, W1+A(.05, .05, -.10), (.2, .5, -1), .42, .07, 'wingB_l', bend=(0, .3, 0)); parts += [c, c.mirror(s)]
    F = []
    for i, (m, e) in enumerate(WF): F.append(curve([W2, W2+(A(*m)-W2)*.5+A(0, .16, 0), A(*m), (A(*m)+A(*e))/2+(A(*m)-A(*e))*0+A(.10, .02, .06), A(*e)], 25))
    pf = lambda i, t: np.array([np.interp(t, np.linspace(0, 1, 25), F[i][:, k]) for k in range(3)]); mid = [np.argmin(np.linalg.norm(F[i]-A(*WF[i][0]), axis=1))/24 for i in range(4)]
    def fw(i, t): k = ss(mid[i]-.13, mid[i]+.13, t); return k
    for i in range(4):
        t = np.linspace(0, 1, 18); P = np.array([pf(i, q) for q in t]); r = .105*(1-t)**.75+.012; g = tube(P, r*(1+.35*np.exp(-((t-mid[i])/.04)**2)), 7, mat='skin', wt=lambda v, i=i, t=t: (np.array([[B[f'f{i+1}a_l'], B[f'f{i+1}b_l'], 0, 0]]*len(v)), np.stack([1-np.repeat(np.concatenate([[0], fw(i, t), [1]]), 7), np.repeat(np.concatenate([[0], fw(i, t), [1]]), 7), np.zeros(len(v)), np.zeros(len(v))], 1))); parts += [g, g.mirror(s)]
    def panel_(i): # skin between two fingers
        R, Cn = 13, 11; P = np.zeros((R, Cn, 3)); JJ = np.zeros((R*Cn, 4), int); WW = np.zeros((R*Cn, 4))
        for r in range(R):
            for c in range(Cn):
                u = c/(Cn-1); t = r/(R-1)*(1-.30*math.sin(math.pi*u)**.8); a, b = pf(i, t), pf(i+1, t); p = lerp(a, b, u)+A(0, -.30*math.sin(math.pi*u)*t*np.linalg.norm(a-b)*.22, 0); P[r, c] = p; q = r*Cn+c; JJ[q] = [B[f'f{i+1}a_l'], B[f'f{i+1}b_l'], B[f'f{i+2}a_l'], B[f'f{i+2}b_l']]; ka, kb = fw(i, t), fw(i+1, t); WW[q] = [(1-u)*(1-ka), (1-u)*ka, u*(1-kb), u*kb]
        return grid(P, mat='wing', JW=(JJ, WW), tag='cape')
    def inner():
        R, Cn = 13, 15; P = np.zeros((R, Cn, 3)); JJ = np.zeros((R*Cn, 4), int); WW = np.zeros((R*Cn, 4)); Ar = curve([W2, W1, W0+A(.05, -.05, -.1)], 41); fl_ = curve([A(.80, 3.10, .55), A(1.02, 2.95, -.6), A(.92, 2.80, -1.9), A(.62, 2.45, -2.9)], 21)
        for r in range(R):
            for c in range(Cn):
                u = c/(Cn-1); t0 = r/(R-1); t = t0*(1-.34*math.sin(math.pi*u)**.8); a = np.array([np.interp(u, np.linspace(0, 1, 41), Ar[:, k]) for k in range(3)]); e = lerp(pf(3, 1.), fl_[-1], u); side = lerp(pf(3, t), np.array([np.interp(t, np.linspace(0, 1, 21), fl_[:, k]) for k in range(3)]), u); p0 = lerp(a, e, t); base = lerp(lerp(a[None], e[None], t)[0], side, abs(2*u-1)**2.2); P[r, c] = base+A(0, -.34*math.sin(math.pi*u)*t, 0); q = r*Cn+c; wf = (1-u)**1.15*ss(0, .22, t); wb = u**1.6*ss(0, .55, t); wa = max(0, 1-wf-wb); ka = fw(3, t); JJ[q] = [B['f4a_l'], B['f4b_l'], B['wingB_l'] if u < .5 else B['wingA_l'], B['spine2'] if t < .55 else B['spine1']]; WW[q] = [wf*(1-ka), wf*ka, wa, wb]
        WW /= WW.sum(1, keepdims=True); return grid(P, mat='wing', JW=(JJ, WW), tag='cape')
    for g in [panel_(0), panel_(1), panel_(2), inner()]: g.tag = 'wing'; parts += [g, g.mirror(s)]
    # --- paint
    CH = s['chest']+A(0, -1.0, .75)
    def hide(f1=6.2, dark=1., belly=False):
        def f(c):
            P = c.P; q = cellv(P*A(1, 1, .72), f1, 3); big = fbm(P, 1.1, 4, 2); fine = fbm(P, 22, 3, 5); edge = ss(.02, .22, q[:, 1]); dome = np.sqrt(np.clip(1-(q[:, 0]/.95)**2, 0, 1)); tilt = np.clip(-q[:, 4]*.55-q[:, 3]*.18, -.6, .6); h = (dome*.55+tilt*.5)*edge; mic = cellv(P, f1*4.2, 9); h = h+.10*(1-mic[:, 0]); up = c.N[:, 1]*.5+.5
            a = lerp(A(.018, .012, .011), A(.075, .026, .018), ss(.25, .8, big*.55+q[:, 5]*.45)[:, None]); a = a*(.45+.75*dome*edge+.35*fine)[:, None]; a = lerp(a, A(.17, .145, .125)*np.ones((c.n, 1)), (ss(.42, .8, h+fine*.25)*ss(.35, .9, up)*.62)[:, None]); a = a*(.35+.65*c.ao)[:, None]
            hot = ss(.52, .74, fbm(P, .9, 4, 11)); d = np.linalg.norm((P-CH)*A(1, .8, .75), axis=1); ch = np.exp(-(d/.95)**2); g = np.clip(hot*.65+ch*1.4+ss(1.35, .2, np.abs(P[:, 0]))*ss(2.4, 1.9, P[:, 1])*(P[:, 2] > -2)*(P[:, 1] > .9)*.3, 0, 1.15); em = ss(.16, .02, q[:, 1])*g; em = np.maximum(em, ss(.55, 0, d)*(.35+.65*ss(.30, .05, q[:, 1])))
            if belly:
                x = np.abs(c.a-.5)*2; bot = ss(.70, .82, x); pl = (c.b*c.l/.235) % 1; pe = np.minimum(pl, 1-pl); ph = np.sqrt(np.clip(pl, 0, 1))*ss(0, .10, 1-pl); n2 = fbm(P*A(1, 1, 3), 9, 3, 8); ba = lerp(A(.12, .075, .05), A(.34, .235, .15), (ph*.6+n2*.5)[:, None])*(.35+.65*c.ao)[:, None]; a = lerp(a, ba, bot[:, None]); h = lerp(h, ph*.9+.1*n2, bot); em = lerp(em, np.maximum(ss(.075, .01, pe)*np.clip(g+.18, 0, 1), ss(.6, 0, d)*.8), bot)
            c.alb = a*dark; c.rough = np.clip(.62-.22*dome+.15*fine, .3, .95); c.metal = .12; c.h = h*.030/f1*6.2; c.emit = np.clip(em, 0, 1)
        return f
    def wing(c):
        x = c.a; y = c.b; n = fbm(c.P, 2.2, 4, 3); v1 = fbm(c.P*A(1, 0, 1), 3.4, 4, 6); vein = ss(.035, .006, np.abs(v1-.5))*.8+ss(.02, .004, np.abs(fbm(c.P*A(1, 0, 1), 8, 3, 9)-.5))*.4; a = lerp(A(.055, .012, .010), A(.19, .036, .020), ss(.25, .75, n)[:, None]); a = lerp(a, A(.03, .009, .009)*np.ones((c.n, 1)), (vein*.7)[:, None]); a = a*(.55+.5*ss(1, .2, y))[:, None]; c.alb = a; c.rough = .62; c.metal = 0; c.h = vein*.010+(n-.5)*.02; rag = fbm(np.stack([x*16, y*5, np.full(c.n, c.seed)], 1), 1, 4, 5); hole = fbm(c.P, 1.8, 3, 21); c.alpha = np.where((y > 1-.10*rag*2.0+.02) | ((hole > .765) & (y > .35)), 0., 1.); ed = np.maximum(ss(.93, 1., y+.10*(rag-.5)*2), ss(.725, .765, hole)*(y > .35)); c.emit = np.clip(ed*.65+ss(.5, .75, fbm(c.P, .8, 3, 31))*vein*.55, 0, 1); c.aok = 1.
    def horn(c): t = c.b; r = ss(.35, 0, np.abs((c.b*c.l*17+fbm(c.P, 5, 2, 1)*.8) % 1-.5)); n = fbm(c.P*A(1, .4, 1), 14, 4, 2); c.alb = lerp(A(.035, .026, .022), A(.32, .25, .18), (ss(.1, 1., t)*.75*(.5+n))[:, None])*(1-.45*r)[:, None]*(.45+.55*c.ao)[:, None]; c.rough = .55; c.metal = .05; c.h = -.004*r+.003*n; c.emit = np.zeros(c.n)
    m = dict(body=hide(5.6, belly=True), head=hide(9.5), skin=hide(8.2), horn=horn, tooth=bone((.75, .66, .50)), eye=(lambda c: (gem((1., .55, .08), 1.)(c), setattr(c, 'q', ss(.012, .020, np.abs((c.P-(s['head']+A(0, .15, .435)))[:, 2]*math.cos(.32)+(c.P-(s['head']+A(0, .15, .435)))[:, 1]*math.sin(.32)))), setattr(c, 'alb', c.alb*c.q[:, None]), setattr(c, 'emit', c.emit*(.08+.92*c.q)*.8))[0]), mouth=flat((.16, .022, .018), .45, 0, .25), throat=gem((1., .42, .08), 1.), wing=wing)
    for p in parts: p.dens = {'horn': .75, 'tooth': .55, 'wing': .62, 'head': 1.5, 'skin': .9}.get(p.mat, 1.) if isinstance(p.mat, str) else 1.
    return s, parts, m
if __name__ == '__main__':
    out, prev = sys.argv[1:3]; res = int(sys.argv[3]) if len(sys.argv) > 3 else 2048; s, p, m = dragon(); ps = flat_(p); a = Atlas(ps, res, 'dragon', .9, 20, 768); a.paint(m); kb = a.save(out, (82, 84, 80)); a.parts = ps; V, I = a.mesh(); d = dict(name='dragon', bones=s.bones, par=s.par, head=[[round(float(x), 4) for x in h] for h in s.head], h=6.4, alpha=int(a.hasA), meta=dict(glow='#ff6a1c'), clips={}, **bmesh_json(V, I)); json.dump(d, open(out+'/dragon.json', 'w'), separators=(',', ':')); Image.fromarray(a.C[..., :3]).resize((1024, 1024)).save(prev+'/dragon.jpg'); print('dragon', len(V), 'v', len(I), 'tri', len(s.bones), 'bones', round(a.mpt*1000, 2), 'mm/px', kb, os.path.getsize(out+'/dragon.json')//1024, 'KB', V[:, :3].min(0), V[:, :3].max(0))
