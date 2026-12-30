"""World generator: height map, masks, macro colour and baked light for the 1600 m world.
Run: python3 tools/world/gen.py <out_dir> [preview_dir]"""
import sys, json, base64, math, time
import numpy as np
from numba import njit, prange
from scipy import ndimage as ndi
from PIL import Image

N = 1025; SIZE = 1600.0; CELL = SIZE/(N-1); HALF = SIZE/2
OUT = sys.argv[1]; PREV = sys.argv[2] if len(sys.argv) > 2 else None
xs = np.linspace(-HALF, HALF, N)
X, Z = np.meshgrid(xs, xs)            # row = z, col = x
SUN_H = np.array([-0.625, -0.7806]); SUN_EL = math.radians(21)
rng = np.random.default_rng(7)

# ------------------------------------------------------------------ noise
P = np.random.default_rng(1234).permutation(256).astype(np.int32); P = np.concatenate([P, P])
@njit(cache=True)
def _g(h, x, y):
    h &= 15; u = x if h < 8 else y; v = y if h < 4 else (x if h in (12, 14) else 0.0)
    return (u if (h & 1) == 0 else -u) + (v if (h & 2) == 0 else -v)
@njit(cache=True)
def _p2(x, y, P):
    xi = int(math.floor(x)); yi = int(math.floor(y)); xf = x-xi; yf = y-yi; xi &= 255; yi &= 255
    u = xf*xf*xf*(xf*(xf*6-15)+10); v = yf*yf*yf*(yf*(yf*6-15)+10)
    a = P[P[xi]+yi]; b = P[P[xi]+yi+1]; c = P[P[xi+1]+yi]; d = P[P[xi+1]+yi+1]
    x1 = _g(a, xf, yf)*(1-u)+_g(c, xf-1, yf)*u; x2 = _g(b, xf, yf-1)*(1-u)+_g(d, xf-1, yf-1)*u
    return x1*(1-v)+x2*v
@njit(parallel=True, cache=True)
def fbm(X, Y, f, octv, gain, lac, P, ridged):
    out = np.zeros(X.shape)
    for i in prange(X.shape[0]):
        for j in range(X.shape[1]):
            a = 1.0; s = 0.0; fr = f; prev = 1.0; nrm = 0.0
            for o in range(octv):
                n = _p2(X[i, j]*fr+o*17.3, Y[i, j]*fr-o*9.1, P)
                if ridged:
                    n = 1.0-abs(n)*1.6; n = max(n, 0.0); n *= n; s += n*a*prev; prev = min(max(n*1.4, 0.0), 1.0)
                else: s += n*a
                nrm += a; a *= gain; fr *= lac
            out[i, j] = s/nrm
    return out
def nz(f, o=5, gain=.5, lac=2.03, seed=0, ridged=False, wx=0, wz=0):
    return fbm(X+seed*913.7+wx, Z-seed*571.3+wz, f, o, gain, lac, P, ridged)
def ss(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def lerp(a, b, t): return a+(b-a)*t

# ------------------------------------------------------------------ polylines
def seg_dist(px, pz, pts):
    """distance to polyline and arc parameter"""
    best = np.full(px.shape, 1e9); arc = np.zeros(px.shape); acc = 0.0
    for (ax, az), (bx, bz) in zip(pts[:-1], pts[1:]):
        dx, dz = bx-ax, bz-az; L2 = dx*dx+dz*dz; L = math.sqrt(L2)
        t = np.clip(((px-ax)*dx+(pz-az)*dz)/max(L2, 1e-6), 0, 1)
        d = np.hypot(px-(ax+t*dx), pz-(az+t*dz)); m = d < best
        best = np.where(m, d, best); arc = np.where(m, acc+t*L, arc); acc += L
    return best, arc, acc
def smooth_poly(pts, k=6):
    """Catmull-Rom resample"""
    p = [np.array(q, float) for q in pts]; p = [2*p[0]-p[1]]+p+[2*p[-1]-p[-2]]; out = []
    for i in range(1, len(p)-2):
        for t in np.linspace(0, 1, k, endpoint=False):
            a, b, c, d = p[i-1], p[i], p[i+1], p[i+2]
            out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    out.append(p[-2]); return [tuple(q) for q in out]

RIDGES = [  # points, height above base, half width
    ([(-800, 322), (-600, 300), (-440, 296), (-385, 292)], 78, 58),
    ([(-315, 278), (-230, 262), (-130, 282), (-74, 292)], 62, 46),
    ([(74, 292), (130, 282), (230, 262), (322, 278)], 62, 46),
    ([(398, 292), (450, 300), (620, 306), (800, 330)], 82, 60),
    ([(-250, 250), (-292, 120), (-300, -20), (-290, -160), (-262, -262)], 50, 34),
    ([(250, 250), (292, 120), (300, -20), (290, -160), (262, -262)], 58, 36),
    ([(-250, -262), (-320, -318), (-358, -336)], 70, 40),
    ([(-428, -352), (-520, -350), (-660, -372), (-800, -360)], 105, 62),
    ([(250, -262), (320, -318), (358, -336)], 70, 40),
    ([(428, -352), (520, -350), (660, -372), (800, -360)], 105, 62),
    ([(-800, -770), (-560, -745), (-300, -770), (-110, -775), (110, -775), (300, -765), (560, -745), (800, -770)], 210, 92),
    ([(-770, -760), (-760, -560), (-775, -360)], 170, 80), ([(770, -760), (760, -560), (775, -360)], 170, 80),
    ([(800, -340), (785, -100), (795, 100), (790, 320)], 120, 52),
    ([(-795, 330), (-800, 200)], 60, 40), ([(-800, -200), (-790, -350)], 80, 45),
    ([(-420, 330), (-560, 420), (-640, 560), (-690, 760)], 44, 60), ([(420, 330), (560, 440), (640, 580), (700, 780)], 48, 60),
]
PATHS = {
    'main': [(-40, 706), (-26, 640), (28, 566), (22, 470), (4, 405), (0, 335)],
    'smith': [(28, 566), (52, 540), (78, 524)],
    'west': [(22, 470), (-110, 468), (-240, 424), (-322, 356), (-350, 288), (-372, 226), (-424, 166)],
    'east': [(4, 405), (140, 402), (250, 374), (336, 336), (360, 288), (384, 232), (430, 152)],
    'lake': [(28, 566), (120, 590), (168, 612)],
    'grove': [(-110, 468), (-200, 520), (-292, 560)],
    'r2a': [(-424, 166), (-500, 84), (-556, -16), (-592, -96)],
    'r2b': [(-556, -16), (-486, -120), (-424, -238), (-393, -344), (-380, -420)],
    'r2w': [(-500, 84), (-566, 110), (-622, 122)],
    'r3a': [(430, 152), (512, 92), (560, 6)],
    'r3b': [(560, 6), (490, -90), (430, -226), (393, -344), (380, -420)],
    'r3c': [(560, 6), (577, -40), (588, -76), (592, -102), (600, -128), (604, -150)], 'r3f': [(512, 92), (570, 116), (622, 124)],
    'r4w': [(-380, -420), (-262, -500), (-180, -536), (-90, -566), (0, -580)],
    'r4e': [(380, -420), (276, -506), (200, -556), (90, -586), (0, -580)],
    'r4n': [(0, -580), (0, -640)], 'r4s': [(0, -580), (4, -480), (0, -400), (0, -316)],
}
FALL = {'r4s': 46.0}
WIDTH = {'main': 4.2, 'west': 3.6, 'east': 3.6, 'r4s': 5.5}
# flat pads: x, z, radius, falloff, height (None = keep local mean)
PADS = [
    (-40, 716, 20, 16, 44), (-26, 640, 9, 12, None), (78, 520, 26, 18, None), (-120, 484, 24, 18, None),
    (-300, 566, 30, 22, None), (0, 290, 60, 16, 62), (0, 336, 20, 14, 60), (0, 250, 34, 14, 62),
    (180, 470, 18, 14, None), (-190, 640, 16, 14, None), (236, 660, 16, 14, 30),
    (-436, 158, 34, 20, 13.6), (-622, 122, 20, 14, 19), (-556, -18, 22, 12, 13.3), (-600, -170, 62, 14, 13.4), (-420, -120, 16, 12, 16),
    (436, 146, 30, 18, None), (606, -176, 58, 6, 94), (522, 40, 32, 20, None), (628, 124, 24, 16, None), (440, -140, 18, 14, None),
    (-180, -536, 34, 20, None), (200, -560, 38, 18, 158), (0, -664, 78, 22, 176), (0, -350, 26, 16, 151), (0, -580, 16, 14, None),
    (-395, -300, 12, 12, None), (395, -300, 12, 12, None),
]
CX, CZ = 0.0, -40.0
R = np.hypot(X-CX, Z-CZ); TH = np.arctan2(Z-CZ, X-CX)

def base():
    wx = nz(1/170, 3, seed=3)*46; wz = nz(1/170, 3, seed=4)*46
    big = nz(1/260, 5, seed=1, wx=wx, wz=wz); mid = nz(1/90, 5, seed=2, wx=wx*.5, wz=wz*.5); fine = nz(1/28, 4, seed=5)
    rid = nz(1/210, 6, seed=8, ridged=True, wx=wx, wz=wz)
    # regions (soft)
    n1 = nz(1/190, 4, seed=11)*78+nz(1/46, 4, seed=12)*20; n1b = nz(1/160, 4, seed=13)*70+nz(1/40, 4, seed=14)*18
    w4 = ss(-312, -372, Z+n1*.8); w1 = ss(222, 262, Z+n1b*.62)
    w2 = ss(8, -60, X+n1*.7)*(1-w4)*(1-w1); w3 = (1-ss(8, -60, X+n1*.7))*(1-w4)*(1-w1)
    h1 = 36+big*26+mid*9+fine*1.6+ss(620, 300, Z)*9
    isl = nz(1/74, 4, seed=21); h2 = 12.7+nz(1/40, 3, seed=22)*1.3+np.maximum(isl-.17, 0)*58
    sh = nz(1/110, 5, seed=23)*58+nz(1/30, 4, seed=24)*13
    h2 = h2+ss(-346, -262, X+sh)*26+ss(138, 262, Z+sh*.9)*12+ss(-246, -338, Z-sh*1.1)*40+ss(-742, -800, X-sh*.7)*16
    h3 = 50+big*30+mid*14+np.abs(nz(1/34, 4, seed=31))*7+ss(150, 262, Z)*-4+ss(-240, -340, Z)*52
    dv = np.hypot(X-606, Z+176); cone = 128*np.exp(-(np.maximum(dv-84, 0)/82)**1.25)+0
    h3 = np.maximum(h3, 40+cone*(1+mid*.1)); h3 = lerp(94+fine, h3, ss(66, 90, dv))
    h4 = 104+ss(-340, -640, Z)*74+big*30+mid*20+rid*46*ss(60, 200, np.abs(X))
    h = h1*w1+h2*w2+h3*w3+h4*w4
    tot = w1+w2+w3+w4; h = h/np.maximum(tot, 1e-3)
    # south coast
    coast = ss(752, 790, Z+nz(1/60, 4, seed=41)*40); h = lerp(h, -14+fine*3, coast)
    # lake and gorge in r1
    dl = np.hypot((X-226)*.92, Z-566)+nz(1/46, 3, seed=42)*26; h = lerp(15.5, h, ss(38, 86, dl))
    dg, _, _ = seg_dist(X+nz(1/40, 3, seed=43)*16, Z, [(222, 600), (246, 680), (262, 760), (268, 800)]); h = lerp(np.minimum(h, 17.5), h, ss(9, 34, dg))
    dg, _, _ = seg_dist(X+nz(1/50, 3, seed=44)*18, Z+nz(1/50, 3, seed=45)*10, [(150, 300), (160, 380), (190, 450), (214, 540)]); h = lerp(np.minimum(h, 19.0), h, ss(5, 30, dg))
    # mountain ridges
    rr = nz(1/64, 6, seed=9, ridged=True); add = np.zeros_like(h)
    for pts, H, W in RIDGES:
        d, _, _ = seg_dist(X+wx*.42, Z+wz*.42, smooth_poly(pts))
        prof = np.exp(-(d/W)**2*1.35)
        add = np.maximum(add, prof*H*(.62+.62*rr+.16*mid))
    h = h+add
    # central chasm and plateau
    n5 = nz(1/70, 4, seed=51)*13+nz(1/24, 3, seed=52)*4
    rp = R+n5
    rim = ss(330, 262, rp)*(1-w4*.0); h = lerp(h, np.maximum(h, 60+mid*8), rim*.5)
    chasm = ss(262, 240, rp); h = lerp(h, 6+fine*5+np.abs(mid)*10, chasm)
    plat = 150+7*ss(108, 98, R)+7*ss(62, 54, R)
    h = lerp(h, plat, ss(200, 189, rp))
    return h, dict(w1=w1, w2=w2, w3=w3, w4=w4, dv=dv, mid=mid, fine=fine, big=big, rp=rp, dl=dl)

@njit(cache=True)
def erode(h, n, seed, mask):
    np.random.seed(seed); N = h.shape[0]; B = 3
    bx = []; by = []; bw = []
    for i in range(-B, B+1):
        for j in range(-B, B+1):
            d = math.sqrt(i*i+j*j)
            if d < B: bx.append(j); by.append(i); bw.append(B-d)
    s = sum(bw); bw = [w/s for w in bw]
    for k in range(n):
        x = np.random.random()*(N-3)+1; y = np.random.random()*(N-3)+1; dx = 0.0; dy = 0.0; sp = 1.0; w = 1.0; sed = 0.0
        for life in range(46):
            xi = int(x); yi = int(y); u = x-xi; v = y-yi
            a = h[yi, xi]; b = h[yi, xi+1]; c = h[yi+1, xi]; d = h[yi+1, xi+1]
            gx = (b-a)*(1-v)+(d-c)*v; gy = (c-a)*(1-u)+(d-b)*u; hh = a*(1-u)*(1-v)+b*u*(1-v)+c*(1-u)*v+d*u*v
            dx = dx*.08-gx*.92; dy = dy*.08-gy*.92; L = math.sqrt(dx*dx+dy*dy)
            if L < 1e-6: break
            dx /= L; dy /= L; nx = x+dx; ny = y+dy
            if nx < 2 or ny < 2 or nx > N-4 or ny > N-4: break
            xj = int(nx); yj = int(ny); p = nx-xj; q = ny-yj
            nh = h[yj, xj]*(1-p)*(1-q)+h[yj, xj+1]*p*(1-q)+h[yj+1, xj]*(1-p)*q+h[yj+1, xj+1]*p*q
            dh = nh-hh; cap = max(-dh, .012)*sp*w*4.2
            if sed > cap or dh > 0:
                dep = min(dh, sed) if dh > 0 else (sed-cap)*.3
                sed -= dep; dep *= mask[yi, xi]
                h[yi, xi] += dep*(1-u)*(1-v); h[yi, xi+1] += dep*u*(1-v); h[yi+1, xi] += dep*(1-u)*v; h[yi+1, xi+1] += dep*u*v
            else:
                er = min((cap-sed)*.3, -dh); m = mask[yi, xi]
                for t in range(len(bx)):
                    r = yi+by[t]; c2 = xi+bx[t]
                    if 0 <= r < N and 0 <= c2 < N: h[r, c2] -= er*bw[t]*m
                sed += er
            sp = math.sqrt(max(sp*sp-dh*2.2, .01)); w *= .972; x = nx; y = ny
    return h
@njit(cache=True)
def thermal(h, it, talus, mask):
    N = h.shape[0]
    for _ in range(it):
        for i in range(1, N-1):
            for j in range(1, N-1):
                m = 0.0; bi = i; bj = j
                for di, dj in ((0, 1), (1, 0), (0, -1), (-1, 0)):
                    d = h[i, j]-h[i+di, j+dj]
                    if d > m: m = d; bi = i+di; bj = j+dj
                if m > talus:
                    t = (m-talus)*.25*mask[i, j]; h[i, j] -= t; h[bi, bj] += t
    return h

def samp(h, x, z):
    return ndi.map_coordinates(h, [[(z+HALF)/CELL], [(x+HALF)/CELL]], order=1)[0]
def carve(h):
    pd = np.full_like(h, 1e9)
    prof = {}
    for name, pts in PATHS.items():
        sp = smooth_poly(pts, 10); P2 = np.array(sp); seg = np.hypot(*np.diff(P2, axis=0).T); s = np.concatenate([[0], np.cumsum(seg)])
        M = int(s[-1]/2)+2; t = np.linspace(0, s[-1], M); px = np.interp(t, s, P2[:, 0]); pz = np.interp(t, s, P2[:, 1])
        hh = ndi.map_coordinates(h, [(pz+HALF)/CELL, (px+HALF)/CELL], order=1)
        hh = ndi.gaussian_filter1d(hh, 9, mode='nearest')
        for _ in range(400):  # slope limit
            d = np.diff(hh); lim = .27*(t[1]-t[0]); e = np.clip(d, -lim, lim)-d
            if np.abs(e).max() < .01: break
            hh[:-1] -= e*.5*.9; hh[1:] += e*.5*.9
        if name == 'r4s':  # climbs along a ridge to the bridgehead
            hh = np.interp(pz, [-580, -372, -300][::1] if pz[0] > pz[-1] else [-580, -372, -300], [hh[0], 151, 151]); hh = ndi.gaussian_filter1d(hh, 4, mode='nearest')
        prof[name] = (px, pz, t, hh)
    return prof
def apply_paths(h, prof):
    pd = np.full_like(h, 1e9)
    for name, (px, pz, t, hh) in prof.items():
        w = WIDTH.get(name, 3.0); d, arc, _ = seg_dist(X, Z, list(zip(px[::2], pz[::2]))+[(px[-1], pz[-1])])
        # arc of decimated polyline is close enough
        L = t[-1]; ph = np.interp(arc*L/max(arc.max(), 1e-3), t, hh)
        fall = FALL.get(name, 13.0); k = 1-ss(w, w+fall*(1+.35*PN), d); water = np.where(ph < 14.3, 13.45, ph) if name.startswith('r2') else ph
        h = lerp(h, water, k); pd = np.minimum(pd, d-w)
    return h, pd
PN = nz(1/34, 4, seed=71)+.12; PN2 = nz(1/11, 3, seed=72)
def apply_pads(h):
    for x, z, r, f, H in PADS:
        d = np.hypot(X-x, Z-z)
        if H is None: H = float(h[d < r*.8].mean())
        dw = d+(PN*f*1.15+PN2*f*.4)*ss(r*.55, r, d); h = lerp(h, H, 1-ss(r, r+f*1.25, dw))
    return h

t0 = time.time()
h, F = base(); print('base', round(time.time()-t0, 1))
mask = np.clip(1-ss(205, 185, F['rp']), .0, 1)*(1-.55*F['w2']); mask = np.where(Z > 770, .3, mask)
h = erode(h.astype(np.float64), 420000, 5, mask); h = thermal(h, 14, 1.75*CELL, mask); print('erode', round(time.time()-t0, 1))
prof = carve(h); h, pd = apply_paths(h, prof); h = apply_pads(h); h, pd = apply_paths(h, {k: prof[k] for k in ()}) if False else (h, pd)
h = lerp(h, ndi.gaussian_filter(h, .8), .5)
# castle and arena pads stay flat; every road is then graded so that it can be walked in both directions
@njit(cache=True)
def relax(p, pin, lim):
    n = len(p)
    for _ in range(6000):
        m = 0.0
        for i in range(n-1):
            d = p[i+1]-p[i]; e = min(max(d, -lim), lim)-d
            if abs(e) < 1e-4 or (pin[i] and pin[i+1]): continue
            m = max(m, abs(e))
            if pin[i]: p[i+1] += e
            elif pin[i+1]: p[i] -= e
            else: p[i] -= e*.5; p[i+1] += e*.5
        if m < .004: break
    return p
GRADE = {'r3c': .72, 'main': .42}
def grade(h, prof):
    for name, (px, pz, t, hh) in prof.items():
        n = int(t[-1])+1; s = np.linspace(0, t[-1], n); x = np.interp(s, t, px); z = np.interp(s, t, pz); ds = s[1]-s[0]
        p0 = samp2(h, x, z); pin = np.zeros(n, dtype=np.bool_)
        for q in FIXED: pin |= np.hypot(x-q[0], z-q[1]) < q[2]
        g = GRADE.get(name, .5); p = relax(p0.copy(), pin, g*ds); p2 = ndi.gaussian_filter1d(p, 3.0/ds, mode='nearest'); p = np.where(pin, p, p2); p = relax(p, pin, g*1.12*ds)
        need = np.abs(p-p0); m = ndi.maximum_filter1d(np.clip((need-.25)/.5, 0, 1), int(9/ds)*2+1); m = ndi.gaussian_filter1d(m, 3.0/ds, mode='nearest')
        steep = np.abs(np.diff(p0))/ds; w = WIDTH.get(name, 3.0)
        print('grade', name, 'steepest', round(float(steep.max()), 2), '->', round(float((np.abs(np.diff(p))/ds).max()), 2), 'moved up to', round(float(need.max()), 1), 'm on', int((need > .25).sum()*ds), 'm')
        if need.max() < .3: continue
        d, arc, _ = seg_dist(X, Z, list(zip(x[::2], z[::2]))+[(x[-1], z[-1])]); i = np.clip(arc*(s[-1]/max(arc.max(), 1e-3)), 0, s[-1])
        ph = np.interp(i, s, p); mk = np.interp(i, s, m); dh = np.abs(ph-h); fall = np.clip(dh*1.5, 6, 26)
        k = (1-ss(w+.8, w+.8+fall*(1+.35*PN), d))*mk; h = lerp(h, ph, k)
    return h
def samp2(h, x, z): return ndi.map_coordinates(h, [(z+HALF)/CELL, (x+HALF)/CELL], order=1)
FIXED = [(0, 336, 11), (0, 290, 40), (606, -176, 57), (0, -580, 5), (0, -350, 27)]
h = grade(h, prof)
print('range', h.min(), h.max())

gx = np.gradient(h, CELL, axis=1); gz = np.gradient(h, CELL, axis=0); slope = np.hypot(gx, gz)
nrm = np.stack([-gx, np.ones_like(h), -gz], -1); nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)

# ------------------------------------------------------------------ baked light
@njit(parallel=True, cache=True)
def sunvis(h, dx, dz, tanel, cell, spread):
    N = h.shape[0]; out = np.ones(h.shape)
    for i in prange(N):
        for j in range(N):
            m = 1.0; h0 = h[i, j]+.6
            t = 1.6
            while t < 420:
                x = j+dx*t; y = i+dz*t
                if x < 0 or y < 0 or x >= N-1 or y >= N-1: break
                xi = int(x); yi = int(y); u = x-xi; v = y-yi
                hh = h[yi, xi]*(1-u)*(1-v)+h[yi, xi+1]*u*(1-v)+h[yi+1, xi]*(1-u)*v+h[yi+1, xi+1]*u*v
                r = (h0+tanel*t*cell-hh)/(t*cell*spread)
                m = min(m, r)
                if m < -1: break
                t += max(1.0, t*.02)
            m = max(min((m+1)*.5, 1.0), 0.0); out[i, j] = m*m*(3-2*m)
    return out
@njit(parallel=True, cache=True)
def skyao(h, cell):
    N = h.shape[0]; out = np.ones(h.shape); D = 12
    for i in prange(N):
        for j in range(N):
            s = 0.0
            for k in range(D):
                a = k*2*math.pi/D+.13; dx = math.cos(a); dz = math.sin(a); mx = 0.0; t = 1.0
                while t < 90:
                    x = int(j+dx*t); y = int(i+dz*t)
                    if x < 0 or y < 0 or x >= N or y >= N: break
                    mx = max(mx, (h[y, x]-h[i, j])/(t*cell)); t *= 1.32
                s += 1-mx/math.sqrt(1+mx*mx)
            out[i, j] = s/D
    return out
sh = sunvis(h, SUN_H[0], SUN_H[1], math.tan(SUN_EL), CELL, .055); ao = skyao(h, CELL); print('light', round(time.time()-t0, 1))

# ------------------------------------------------------------------ masks and colour
w1, w2, w3, w4 = F['w1'], F['w2'], F['w3'], F['w4']; w5 = ss(262, 236, F['rp'])
plate = ss(200, 190, F['rp']); keep = 1-w5; w1b, w2b, w3b, w4b = w1*keep, w2*keep, w3*keep, w4*keep
n_a = nz(1/36, 5, seed=61); n_b = nz(1/11, 4, seed=62); n_c = nz(1/140, 4, seed=63); n_d = nz(1/5, 3, seed=64)
rock = ss(.62, .98, slope+n_b*.22); rock = np.maximum(rock, w4b*ss(.5, .85, slope+n_b*.2))
path = 1-ss(-1.2, 2.2, pd+n_b*3.4+n_a*2); path *= (1-rock)
beach = ss(6.5, 2.5, h)*(1-w5)+w2b*ss(15.6, 14.1, h)+w1b*ss(24.4, 22.4, h)*(np.hypot(X-226, Z-600) < 260); beach = np.clip(beach, 0, 1)
def col(hexs): return np.array([int(hexs[i:i+2], 16)/255 for i in (0, 2, 4)])**2.2
def mix(a, b, t): return a*(1-t[..., None])+b*t[..., None]
o = np.ones(h.shape+(3,))
g1 = mix(o*col('6f7333'), o*col('4a5c2a'), ss(-.2, .3, n_c)); g1 = mix(g1, o*col('a48c46'), ss(.05, .34, n_a)*.72); g1 = mix(g1, o*col('5d5230'), ss(.16, .38, -n_a)*.5)
g2 = mix(o*col('3f5a4c'), o*col('5d6f55'), ss(-.2, .3, n_a)); g2 = mix(g2, o*col('6b6a58'), beach*.8)
g3 = mix(o*col('4d3f3a'), o*col('302a2a'), ss(-.2, .3, n_c)); g3 = mix(g3, o*col('74382a'), ss(.1, .34, n_a)*.65); g3 = mix(g3, o*col('8f8882'), ss(.04, .28, -n_a)*.6)
snow = ss(.95, .5, slope+n_b*.18)*ss(-.42, -.1, n_a+ss(96, 130, h))
g4 = mix(o*col('5f6470'), o*col('dfe8f4'), snow)
g5 = mix(o*col('b7a878'), o*col('8f9a4a'), ss(.0, .25, n_a))
C = (g1*w1b[..., None]+g2*w2b[..., None]+g3*w3b[..., None]+g4*w4b[..., None]+g5*w5[..., None])
C /= np.maximum((w1b+w2b+w3b+w4b+w5), 1e-3)[..., None]
r1 = mix(o*col('8c8272'), o*col('6d6558'), ss(-.2, .3, n_a)); r2 = mix(o*col('59635f'), o*col('434d4e'), ss(-.2, .3, n_a)); r3 = mix(o*col('4a3b37'), o*col('2b2423'), ss(-.2, .3, n_a))
r4 = mix(o*col('5d6473'), o*col('7d8798'), ss(-.2, .3, n_a)); r5 = mix(o*col('a8977a'), o*col('8a7a62'), ss(-.2, .3, n_a))
RC = (r1*w1b[..., None]+r2*w2b[..., None]+r3*w3b[..., None]+r4*w4b[..., None]+r5*w5[..., None])/np.maximum((w1b+w2b+w3b+w4b+w5), 1e-3)[..., None]
RC = mix(RC, RC*1.25, ss(.0, .4, nz(1/9, 3, seed=65))); C = mix(C, RC, rock)
pc = (o*col('a08a5e')*w1b[..., None]+o*col('6a6a58')*w2b[..., None]+o*col('6b5148')*w3b[..., None]+o*col('aab4c4')*w4b[..., None]+o*col('cdbb92')*w5[..., None])/np.maximum((w1b+w2b+w3b+w4b+w5), 1e-3)[..., None]
C = mix(C, pc, path*.85)
sand = mix(o*col('a8946a'), o*col('5e5f52'), w2b); C = mix(C, sand, beach*(1-rock)*.8)
C *= (1+n_d*.16+n_b*.12)[..., None]
curv = h-ndi.gaussian_filter(h, 4); C *= (1+np.clip(curv*.12, -.22, .18))[..., None]
grass = np.clip((1-rock*1.6)*(1-path*1.4)*(1-beach*1.3), 0, 1)
grass *= w1b*1.0+w2b*ss(14.6, 15.6, h)*.9+w3b*ss(-.02, .2, n_a)*.75+w4b*.0+plate*.55*ss(-.05, .1, n_a)
grass *= .72+.28*ss(-.3, .2, n_b+n_a)
special = w3b*0+w4b*snow+beach*.0
# ------------------------------------------------------------------ write
def rice(vals):
    """zigzag + adaptive Rice coding, block of 64"""
    out = bytearray(); acc = 0; nb = 0
    def put(v, n):
        nonlocal acc, nb
        acc = (acc << n) | v; nb += n
        while nb >= 8: nb -= 8; out.append((acc >> nb) & 255); acc &= (1 << nb)-1
    for i in range(0, len(vals), 64):
        b = vals[i:i+64]; m = float(b.mean()); k = 0
        while (1 << k) < m*.72+.4 and k < 14: k += 1
        put(k, 4)
        for v in b.tolist():
            q = v >> k
            if q >= 24: put((1 << 24)-1, 24); put(v, 20)
            else: put((((1 << q)-1) << 1), q+1); put(v & ((1 << k)-1), k)
    put(0, 7); return bytes(out)
LO = -20.0; STEP = .02
q = np.round((h-LO)/STEP).astype(np.int64); q = np.maximum(q, 0)
r = q.copy(); r[1:, 1:] = q[1:, 1:]-(q[1:, :-1]+q[:-1, 1:]-q[:-1, :-1]); r[0, 1:] = np.diff(q[0]); r[1:, 0] = np.diff(q[:, 0])
zz = np.where(r >= 0, 2*r, -2*r-1).ravel(); data = rice(zz)
json.dump(dict(n=N, size=SIZE, lo=LO, step=STEP, data=base64.b64encode(data).decode()), open(f'{OUT}/height.json', 'w'))
np.save('/tmp/claude-0/s/679738544446/scratchpad/height.npy', h.astype(np.float32))
def img(a, name, q=88): Image.fromarray((np.clip(a, 0, 1)*255+.5).astype(np.uint8)).save(f'{OUT}/{name}', quality=q, method=6)
img(np.clip(C, 0, 1)**(1/2.2), 'macro.webp', 88)
img(np.stack([rock, path, np.clip(special, 0, 1)], -1), 'splat.webp', 90)
img(np.stack([sh, ao, grass], -1), 'light.webp', 90)
print('height bytes', len(data), 'time', round(time.time()-t0, 1))
if PREV:
    sd = np.array([SUN_H[0]*math.cos(SUN_EL), math.sin(SUN_EL), SUN_H[1]*math.cos(SUN_EL)]); ndl = np.clip((nrm*sd).sum(-1), 0, 1)
    L = (ndl*sh*2.4)[..., None]*np.array([1, .86, .62])+(ao*.62)[..., None]*np.array([.62, .74, 1])
    V = C*L; wat = (h < 0)|((w2b > .5)&(h < 14))|((w1b > .5)&(h < 22)&(np.hypot(X-226, Z-560) < 260)&(X > 120))
    V = mix(V, o*col('3b6d86')*.7, wat*.75); V = V/(V+.35)*1.3
    im = Image.fromarray((np.clip(V, 0, 1)**(1/2.2)*255).astype(np.uint8)); im.save(f'{PREV}/map.jpg', quality=90)
    Image.fromarray((np.clip(np.stack([rock, path, grass], -1), 0, 1)*255).astype(np.uint8)).resize((512, 512)).save(f'{PREV}/masks.jpg')
json.dump({k: [[round(float(a), 1), round(float(b), 1)] for a, b in zip(v[0][::8], v[1][::8])] for k, v in prof.items()}, open(f'{OUT}/paths.json', 'w'))
