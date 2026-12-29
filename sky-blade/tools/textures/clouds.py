"""Ray-marched skies for the six regions (own work, no source photos).
Volumetric clouds (Perlin-Worley shapes, multi-scatter light), haze with cloud shadows (real sun shafts), stars and nebula.
Run: python3 tools/textures/clouds.py <out_dir> <preview.jpg|-> [r1 r2 r3 r4 r5 rv] [--small]
Layout: W x H, elevation 90 .. -10 degrees, column = azimuth/360*W with azimuth = atan2(x, z).
Encoding: g = (a'/s)^(1/2.2), a' = a/(1+a/s), s = scale in SKY."""
import sys, math, time
import numpy as np
from numba import njit, prange
from PIL import Image
from scipy import ndimage as ndi
OUT, PREV = sys.argv[1:3]; small = '--small' in sys.argv; WHICH = [a for a in sys.argv[3:] if not a.startswith('--')] or ['r1', 'r2', 'r3', 'r4', 'r5', 'rv']
W, H = (1024, 320) if small else (4096, 1280)
SUN = np.array([-.625, 0, -.7806]); EL = math.radians(21)

@njit(cache=True)
def _h(x, y, z, s):
    n = (x*374761393+y*668265263+z*2147483647+s*1274126177) & 0xffffffff
    n = ((n ^ (n >> 13))*1274126177) & 0xffffffff; n = ((n ^ (n >> 15))*2246822519) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffffff)/16777215.0
@njit(parallel=True, cache=True)
def worley(N, f, seed):
    out = np.zeros((N, N, N), np.float32)
    for i in prange(N):
        for j in range(N):
            for k in range(N):
                x = i*f/N; y = j*f/N; z = k*f/N; a = int(x); b = int(y); c = int(z); m = 9.0
                for p in range(-1, 2):
                    for q in range(-1, 2):
                        for r in range(-1, 2):
                            u = (a+p) % f; v = (b+q) % f; w = (c+r) % f
                            dx = a+p+_h(u, v, w, seed)-x; dy = b+q+_h(u, v, w, seed+1)-y; dz = c+r+_h(u, v, w, seed+2)-z
                            d = dx*dx+dy*dy+dz*dz
                            if d < m: m = d
                out[i, j, k] = 1-min(math.sqrt(m), 1.0)
    return out
@njit(parallel=True, cache=True)
def perlin(N, f0, octv, seed):
    out = np.zeros((N, N, N), np.float32)
    for i in prange(N):
        for j in range(N):
            for k in range(N):
                s = 0.0; a = 1.0; f = f0; nrm = 0.0
                for o in range(octv):
                    x = i*f/N; y = j*f/N; z = k*f/N; ix = int(x); iy = int(y); iz = int(z); fx = x-ix; fy = y-iy; fz = z-iz
                    ux = fx*fx*fx*(fx*(fx*6-15)+10); uy = fy*fy*fy*(fy*(fy*6-15)+10); uz = fz*fz*fz*(fz*(fz*6-15)+10); v = 0.0
                    for p in range(2):
                        for q in range(2):
                            for r in range(2):
                                h = _h((ix+p) % f, (iy+q) % f, (iz+r) % f, seed+o); t = h*2*math.pi; g = _h((ix+p) % f, (iy+q) % f, (iz+r) % f, seed+o+50)*2-1; sg = math.sqrt(1-g*g)
                                d = (fx-p)*math.cos(t)*sg+(fy-q)*math.sin(t)*sg+(fz-r)*g
                                v += d*(ux if p else 1-ux)*(uy if q else 1-uy)*(uz if r else 1-uz)
                    s += v*a; nrm += a; a *= .5; f *= 2
                out[i, j, k] = s/nrm
    return out
t0 = time.time()
N = 96 if small else 128
pw = perlin(N, 4, 5, 3); pw = np.clip(pw*1.35+.5, 0, 1); w1, w2, w3 = worley(N, 4, 11), worley(N, 8, 12), worley(N, 16, 13)
pw = pw+(1-pw)*w1*.55; wf = w1*.6+w2*.27+w3*.13; BASE = np.clip((pw-(1-wf)*.72)/(1-(1-wf)*.72+1e-4), 0, 1).astype(np.float32)
BASE = (BASE-BASE.min())/(BASE.max()-BASE.min())
DET = (worley(64, 4, 21)*.55+worley(64, 8, 22)*.3+worley(64, 16, 23)*.15).astype(np.float32)
c2 = perlin(128, 3, 5, 31)[:, :, 0]; COV = np.clip(c2*1.5+.5, 0, 1).astype(np.float32); print('noise', round(time.time()-t0, 1))

@njit(cache=True, fastmath=True)
def tri(T, x, y, z):
    n = T.shape[0]; x = x-math.floor(x); y = y-math.floor(y); z = z-math.floor(z); x *= n; y *= n; z *= n
    i = int(x); j = int(y); k = int(z); fx = x-i; fy = y-j; fz = z-k; i %= n; j %= n; k %= n; a = (i+1) % n; b = (j+1) % n; c = (k+1) % n
    return ((T[i, j, k]*(1-fx)+T[a, j, k]*fx)*(1-fy)+(T[i, b, k]*(1-fx)+T[a, b, k]*fx)*fy)*(1-fz)+((T[i, j, c]*(1-fx)+T[a, j, c]*fx)*(1-fy)+(T[i, b, c]*(1-fx)+T[a, b, c]*fx)*fy)*fz
@njit(cache=True, fastmath=True)
def bi(T, x, y):
    n = T.shape[0]; x = x-math.floor(x); y = y-math.floor(y); x *= n; y *= n; i = int(x); j = int(y); fx = x-i; fy = y-j; i %= n; j %= n; a = (i+1) % n; b = (j+1) % n
    return (T[i, j]*(1-fx)+T[a, j]*fx)*(1-fy)+(T[i, b]*(1-fx)+T[a, b]*fx)*fy
RE = 6371.0
# cp: 0 base, 1 top, 2 coverage, 3 density, 4 shape scale, 5 detail strength, 6 flatness(0 cumulus,1 stratus), 7 offx, 8 offz, 9 cov scale, 10 cov contrast, 11 clear radius
@njit(cache=True, fastmath=True)
def dens(x, y, z, cp, BASE, DET, COV, hi):
    alt = math.sqrt(x*x+(y+RE)*(y+RE)+z*z)-RE; h = (alt-cp[0])/(cp[1]-cp[0])
    if h <= 0 or h >= 1: return 0.0, h
    c = bi(COV, (x+cp[7])*cp[9], (z+cp[8])*cp[9]); c = (c-.5)*cp[10]+cp[2]; r = math.sqrt(x*x+z*z)
    if cp[11] > 0: c *= min(max((r-cp[11])/(cp[11]*.9), 0.0), 1.0)
    if c <= 0: return 0.0, h
    if c > 1: c = 1.0
    top = .28+.72*c*c*(1-cp[6])
    g = min(h/.07, 1.0)*max(1-(h/top)**2.2, 0.0)
    b = tri(BASE, (x+cp[7])*cp[4], y*cp[4]*1.05, (z+cp[8])*cp[4]); d = b*g-(1-c)
    if d <= 0: return 0.0, h
    d = min(d/max(c, .15), 1.0)
    if hi:
        q = min(h*3.5, 1.0); e = tri(DET, x*cp[4]*4.1, y*cp[4]*4.1+.3, z*cp[4]*4.1); e = e*(1-q)*.7+(1-e)*q; e2 = 1-tri(DET, x*cp[4]*13+.7, y*cp[4]*13, z*cp[4]*13)
        e = (e*.66+e2*.34)*cp[5]; d = (d-e)/(1-e)
        if d <= 0: return 0.0, h
    else: d = d-cp[5]*.42
    if d <= 0: return 0.0, h
    return min(d*3.2, 1.0)*cp[3], h
@njit(cache=True, fastmath=True)
def hg(c, g): return (1-g*g)/(4*math.pi*(1+g*g-2*g*c)**1.5)
@njit(cache=True, fastmath=True)
def sphere(oy, dy, R):
    b = oy*dy; q = b*b-(oy*oy-R*R)
    if q < 0: return -1.0
    return -b+math.sqrt(q)
@njit(parallel=True, cache=True, fastmath=True)
def march(W, H, sx, sy, sz, cp, BASE, DET, COV, steps, lsteps, rays):
    """returns per pixel: direct sun light, ambient, transmittance, mean distance, shaft light"""
    out = np.zeros((H, W, 5), np.float32)
    for r in prange(H):
        el = math.radians(90-(r+.5)*100/H); dy = math.sin(el); ce = math.cos(el)
        for c in range(W):
            az = (c+.5)/W*2*math.pi; dx = ce*math.sin(az); dz = ce*math.cos(az); mu = dx*sx+dy*sy+dz*sz
            T = 1.0; S = 0.0; A = 0.0; D = 0.0; Dw = 0.0
            if dy > -.012:
                yy = max(dy, .0006); t0 = sphere(RE, yy, RE+cp[0]); t1 = sphere(RE, yy, RE+cp[1]); t1 = min(t1, t0+(cp[1]-cp[0])*9); t1 = min(t1, 90.0)
                n = steps; ds = (t1-t0)/n; j = _h(r, c, 0, 5); ph = hg(mu, .72)*.62+hg(mu, .2)*.75+hg(mu, -.28)*.42
                if t1 > t0:
                    t = t0+j*ds; big = ds; fine = max(big*.16, .012); ds = big; empty = 0; inside = False
                    while t < t1:
                        x = dx*t; y = yy*t; z = dz*t
                        d, h = dens(x, y, z, cp, BASE, DET, COV, True)
                        if d > .004 and not inside: inside = True; ds = fine*(.5+.5*j); t -= big*.92; empty = 0; t += ds; continue
                        ds = fine if inside else big
                        if d > .004:
                            empty = 0; tau = 0.0; ls = .055; px, py, pz = x, y, z
                            for l in range(lsteps):
                                px += sx*ls; py += sy*ls; pz += sz*ls; q, _ = dens(px, py, pz, cp, BASE, DET, COV, l < 3); tau += q*ls; ls *= 1.72
                            L = 0.0; aa = 1.0; bb = 1.0
                            for o in range(4): L += aa*math.exp(-tau*bb); aa *= .5; bb *= .3
                            pw = 1-math.exp(-d*.06-tau*1.2); L *= min(.42+.58*pw+.3*max(mu, 0.0), 1.1)
                            st = math.exp(-d*ds); k = T*(1-st); fade = 1.0
                            S += k*L*ph*4; A += k*(.35+.65*h); D += k*t; Dw += k; T *= st
                            if T < .012: T = 0.0; break
                        elif inside:
                            empty += 1
                            if empty > 9: inside = False
                        t += ds
            sh = 0.0
            if rays > 0:      # haze between the eye and the cloud base, shadowed by the clouds above
                m = 40; tm = min(cp[0]/max(dy, .02), 34.0); dl = tm/m; j = _h(c, r, 1, 9)
                for i in range(m):
                    t = (i+j)*dl; x = dx*t; y = max(dy, .0)*t; z = dz*t; q0 = (cp[0]-y)/sy; tau = 0.0
                    for l in range(6):
                        s = q0+(cp[1]-cp[0])/sy*(l+.5)/6*.8; q, _ = dens(x+sx*s, y+sy*s, z+sz*s, cp, BASE, DET, COV, False); tau += q*(cp[1]-cp[0])/sy/6*.8
                    sh += math.exp(-tau)*math.exp(-t*.05)*dl*math.exp(-y/1.4)
                sh *= (hg(mu, .62)*.8+hg(mu, .1)*.3)*rays
            out[r, c, 0] = S; out[r, c, 1] = A; out[r, c, 2] = T; out[r, c, 3] = D/max(Dw, 1e-5); out[r, c, 4] = sh
    return out

el = np.radians(90-(np.arange(H)+.5)*100/H)[:, None]; az = ((np.arange(W)+.5)/W*2*np.pi)[None]
DX, DY, DZ = np.cos(el)*np.sin(az), np.broadcast_to(np.sin(el), (H, W)), np.cos(el)*np.cos(az)
V = lambda *a: np.array(a, np.float32)
def sund(e): return np.array([SUN[0]*math.cos(e), math.sin(e), SUN[2]*math.cos(e)])
def grad(stops, y):
    """piecewise smooth vertical gradient. stops = [(sin elevation, colour)]"""
    xs = [s[0] for s in stops]; return np.stack([np.interp(y, xs, [s[1][k] for s in stops]) for k in range(3)], -1)
def fbm2d(seed, fx, fy, o=6, gain=.5):
    r = np.random.default_rng(seed); out = np.zeros((H, W), np.float32); a = 1.; t = 0
    for k in range(o):
        n = r.random((max(2, int(fy*2**k))+2, max(2, int(fx*2**k)))).astype(np.float32); z = ndi.zoom(n, (H/(n.shape[0]-2), W/n.shape[1]), order=1 if n.shape[1] > 512 else 3, mode='grid-wrap', grid_mode=True); f = (z.shape[0]-H)//2
        out += a*z[f:f+H, :W]; t += a; a *= gain
    return out/t
def stars(seed, n, lo, hi, tint=True):
    r = np.random.default_rng(seed); a = np.zeros((H, W, 3), np.float32); y = r.uniform(.02, 1, n); th = r.uniform(0, 2*np.pi, n); e = np.degrees(np.arcsin(y)); rr = ((90-e)/100*H); cc = th/(2*np.pi)*W
    b = lo*(hi/lo)**(r.random(n)**5); temp = r.normal(0, .22, n)
    for i in range(n):
        x0, y0 = int(cc[i]), int(rr[i]); s = max(1/max(math.cos(math.radians(e[i])), .12), 1); R = 2
        for yy in range(max(0, y0-R), min(H, y0+R+1)):
            for xx in range(x0-int(R*s)-1, x0+int(R*s)+2):
                d = ((xx+.5-cc[i])/s)**2+(yy+.5-rr[i])**2; a[yy, xx % W] += b[i]*math.exp(-d/.38)*np.array([1+temp[i], 1, 1-temp[i]], np.float32)
    return a
def cirrus(seed, alt, sc, ang, cover, sharp=1.6):
    y = np.maximum(DY, .004); t = -RE*y+np.sqrt((RE*y)**2+2*RE*alt+alt*alt); x, z = DX*t, DZ*t; ca, sa = math.cos(ang), math.sin(ang); u, v = x*ca+z*sa, -x*sa+z*ca
    r = np.random.default_rng(seed); out = np.zeros((H, W), np.float32); a = 1.; f = sc
    wx = ndi.map_coordinates(COV, [(u*sc*.7*128) % 128, (v*sc*.7*128) % 128], order=1, mode='grid-wrap')-.5; wz = ndi.map_coordinates(COV, [(v*sc*.9*128+40) % 128, (u*sc*.9*128+9) % 128], order=1, mode='grid-wrap')-.5
    for k in range(6):
        n = r.random((128, 128)).astype(np.float32); out += a*ndi.map_coordinates(n, [((u*.16+wx*3.2)*f*8) % 128, ((v+wz*4.6)*f*8) % 128], order=1, mode='grid-wrap'); a *= .56; f *= 2.1
    out = out/2.1; q = np.clip((out-(.62-cover*.3))*3.4, 0, 1)**sharp; q *= np.clip(ndi.map_coordinates(COV, [(x*sc*.35*128) % 128, (z*sc*.35*128) % 128], order=1, mode='grid-wrap')*3-1.1, 0, 1)
    return q*np.exp(-t/90)*np.clip((DY-.01)*14, 0, 1), t
SKY = {}
def enc(name, a, scale):
    a = np.maximum(a, 0); a = a/(1+a/scale); g = np.clip(a/scale, 0, 1)**(1/2.2); g += (np.random.default_rng(3).random(g.shape[:2])[..., None]-.5)/255*1.3; SKY[name] = (g, scale)
    if not small: Image.fromarray((np.clip(g, 0, 1)*255+.5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=95, method=6)
def sky(name, e, stops, glow, cloud, sunc, ambT, ambB, aer, rays, rayc, scale, extra=None, layer2=None, steps=150, cir=None):
    """glow = [(angle width, colour)]"""
    s = sund(e); mu = np.clip(DX*s[0]+DY*s[1]+DZ*s[2], -1, 1); ang = np.arccos(mu); y = np.clip(DY, 0, 1); bg = grad(stops, y)
    for w, c in glow: bg = bg+np.exp(-(ang/w)**1.35)[..., None]*V(*c)
    hz = grad(stops, np.clip(DY*.4, 0, .04)); hz = hz+sum(np.exp(-(ang/(w*1.5))**1.2)[..., None]*V(*c)*.7 for w, c in glow)
    full = bg
    if extra is not None: full = full+extra
    if cir is not None:
        q, t = cirrus(*cir[0]); ph = .55+1.7*np.exp(-(ang/.5)**1.2)+.35*np.exp(-(ang/1.4)**2); q = q[..., None]*cir[2]; full = full*(1-q*.75)+q*(ph[..., None]*V(*cir[1])+V(*ambT)*.35)
    for cp in ([layer2] if layer2 is not None else [])+[cloud]:
        m = march(W, H, s[0], s[1], s[2], np.array(cp, np.float64), BASE, DET, COV, steps if not small else 90, 7, rays if cp is cloud else 0.)
        amb = V(*ambB)+(V(*ambT)-V(*ambB))*np.clip(m[..., 1:2]/np.maximum(1-m[..., 2:3], .02), 0, 1); col = m[..., 0:1]*V(*sunc)+(1-m[..., 2:3])*amb
        ap = np.exp(-m[..., 3:4]/aer); a = 1-m[..., 2:3]; full = full*(1-a)+col*ap+hz*a*(1-ap)
        if cp is cloud and rays > 0: full = full+ndi.gaussian_filter(m[..., 4], 1.2 if small else 3.2, mode=('nearest', 'wrap'))[..., None]*V(*rayc)
    enc(name, full, scale); print(name, round(time.time()-t0, 1), 'mean', full.mean(axis=(0, 1)).round(3))

C = lambda b, t, cov, den, sc, det, flat, ox, oz, cs, cc, clr=0.: (b, t, cov, den, sc, det, flat, ox, oz, cs, cc, clr)
if 'r1' in WHICH:  # honey-gold late afternoon, towering cumulus
    sky('r1', EL, [(0, V(.98, .6, .25)), (.05, V(.8, .56, .29)), (.15, V(.48, .47, .38)), (.36, V(.19, .3, .39)), (1, V(.055, .13, .25))], [(.55, (1.0, .52, .13)), (.17, (2.0, 1.2, .45)), (.035, (10, 7, 3.4))],
        C(1.0, 6.4, .6, 26., .095, .36, .0, 131, 52, .036, 1.45, 4.6), (3.7, 2.15, .86), (.27, .33, .43), (.2, .155, .17), 40., .034, (2.8, 1.5, .5), 4., cir=((3, 8., .03, .6, .62), (1.7, 1.05, .5), .6))
if 'r2' in WHICH:  # blue hour, moon behind broken clouds
    st = stars(4, 4200, .02, 1.3); mw = np.clip(fbm2d(8, 6, 3, 7, .56)*2.6-.85, 0, 1)
    band = np.exp(-((DY*.62+DX*.55-DZ*.35-.32)/.23)**2); ex = st*.8+(band*mw)[..., None]*V(.05, .10, .17)
    sky('r2', math.radians(24), [(0, V(.11, .30, .36)), (.06, V(.075, .23, .32)), (.2, V(.032, .12, .22)), (.5, V(.014, .055, .13)), (1, V(.007, .025, .075))], [(.6, (.045, .16, .24)), (.16, (.2, .38, .48)), (.034, (.9, 1.3, 1.5))],
        C(1.4, 3.6, .46, 20., .15, .42, .35, 7, 44, .055, 1.4), (.72, 1.05, 1.25), (.022, .065, .12), (.012, .034, .06), 34., .014, (.42, .8, 1.0), 1.6, ex)
if 'r3' in WHICH:  # burning dusk under smoke
    sky('r3', math.radians(17), [(0, V(1.05, .27, .07)), (.05, V(.7, .18, .06)), (.16, V(.3, .09, .05)), (.4, V(.11, .042, .04)), (1, V(.045, .021, .027))], [(.6, (.85, .2, .035)), (.17, (2.2, .66, .14)), (.04, (9, 3.4, .9))],
        C(.9, 4.6, .58, 24., .098, .4, .25, 70, 21, .04, 1.3), (2.9, .72, .16), (.06, .028, .032), (.13, .034, .02), 24., .07, (2.2, .5, .1), 4., cir=((5, 7., .035, 1.1, .7), (1.3, .34, .1), .8))
if 'r4' in WHICH:  # polar night, aurora is added at run time
    st = stars(14, 8000, .02, 2.); mw = np.clip(fbm2d(18, 6, 3, 7, .58)*2.7-.95, 0, 1); d2 = np.clip(fbm2d(19, 9, 5, 6)*3-1.2, 0, 1)
    b = (DY*.5+DX*.72+DZ*.3-.28); band = np.exp(-(b/.17)**2); ex = st+(band*mw*(1-d2*.8*np.exp(-(b/.07)**2)))[..., None]*V(.10, .125, .22)*.8
    sky('r4', math.radians(30), [(0, V(.07, .16, .28)), (.05, V(.045, .11, .23)), (.2, V(.018, .05, .13)), (.5, V(.008, .022, .072)), (1, V(.004, .011, .045))], [(.5, (.03, .065, .13)), (.12, (.14, .2, .32)), (.03, (.5, .62, .8))],
        C(1.2, 3.0, .4, 16., .14, .45, .4, 12, 90, .06, 1.3), (.42, .62, .95), (.02, .045, .1), (.012, .028, .06), 34., .0, (1, 1, 1), 1.3, ex)
if 'r5' in WHICH:  # above the cloud sea, white and gold
    sky('r5', math.radians(23), [(0, V(1.2, .86, .5)), (.05, V(1.0, .8, .52)), (.16, V(.6, .64, .6)), (.4, V(.24, .4, .56)), (1, V(.08, .2, .4))], [(.65, (1.0, .6, .2)), (.19, (2.2, 1.55, .75)), (.036, (10, 8, 5))],
        C(.6, 7.6, .66, 26., .082, .34, .0, 25, 143, .034, 1.5, 2.2), (4.0, 2.75, 1.4), (.4, .45, .55), (.33, .25, .22), 34., .036, (2.6, 1.7, .75), 4., cir=((9, 9., .028, .3, .75), (1.8, 1.4, .95), .8))
if 'rv' in WHICH:  # inside Night: faint nebula and an eclipsed star
    st = stars(24, 11000, .02, 2.2); n1 = fbm2d(41, 4, 3, 8, .55); n2 = fbm2d(42, 8, 5, 8, .56); n3 = fbm2d(43, 3, 2, 7, .55)
    k = np.clip((n1*1.25+n2*.45-.84)*2.8, 0, 1.2); q = np.clip((n3*1.5-.5)*2.2, 0, 1); dust = np.clip(1-np.abs(n2-.5)*9, 0, 1)*.55
    a = (k**2.1*(1-dust))[..., None]*(V(.17, .085, .30)*(1-q[..., None])+V(.05, .13, .30)*q[..., None])
    s = sund(math.radians(27)); mu = np.clip(DX*s[0]+DY*s[1]+DZ*s[2], -1, 1); ang = np.arccos(mu); th = np.arctan2(DY-s[1], (DX*s[2]-DZ*s[0])); rr = np.random.default_rng(2).random(64); rr2 = np.random.default_rng(6).random(200)
    fl = ndi.zoom(rr, 720/64, order=3, mode='grid-wrap', grid_mode=True)[((th/(2*np.pi)+.5)*719).astype(int) % 720]; fl2 = ndi.zoom(rr2, 2000/200, order=3, mode='grid-wrap', grid_mode=True)[((th/(2*np.pi)+.5)*1999).astype(int) % 2000]; flare = np.clip(fl*.8+fl2*.4, 0, 1.3)**2
    R = .15; g = np.maximum(ang-R, 0); cor = np.exp(-g/.03)*1.5+np.exp(-g/.15)*.62*flare+np.exp(-g/.42)*.10; a = a+st*.9*(1-np.exp(-g/.1))[..., None]; a = np.where(ang[..., None] < R, .002, a+cor[..., None]*V(1.0, .84, .66)*1.1)
    a = a+np.exp(-((ang-R)/.0045)**2)[..., None]*V(6, 5, 3.8)*(.35+.65*np.clip(np.cos(th-.9), 0, 1)[..., None]); a = a+np.exp(-np.maximum(DY, 0)*8)[..., None]*V(.022, .02, .05); enc('rv', a, 3.); print('rv', round(time.time()-t0, 1))
if 'ed' in WHICH:  # the first real sunrise (ending)
    sky('ed', math.radians(7), [(0, V(1.3, .60, .34)), (.05, V(1.08, .60, .45)), (.14, V(.74, .57, .60)), (.34, V(.33, .47, .70)), (1, V(.10, .23, .50))], [(.7, (1.1, .40, .16)), (.2, (2.4, 1.15, .5)), (.04, (11, 7, 3.6))],
        C(1.7, 4.0, .45, 20., .12, .42, .3, 61, 17, .045, 1.4), (4.0, 1.75, .95), (.42, .42, .64), (.46, .26, .29), 42., .04, (2.8, 1.35, .7), 4., cir=((21, 8., .03, .9, .72), (2.3, 1.05, .72), .85))
if 'en' in WHICH:  # the night that came back (ending)
    st = stars(34, 15000, .03, 2.8); mw = np.clip(fbm2d(38, 6, 3, 7, .58)*2.7-.85, 0, 1); d2 = np.clip(fbm2d(39, 9, 5, 6)*3-1.2, 0, 1)
    b = (DY*.45-DX*.7+DZ*.42-.30); band = np.exp(-(b/.20)**2); ex = st+(band*mw*(1-d2*.8*np.exp(-(b/.07)**2)))[..., None]*V(.15, .145, .25)*.9
    sky('en', math.radians(38), [(0, V(.085, .12, .20)), (.05, V(.055, .085, .175)), (.2, V(.026, .046, .122)), (.5, V(.012, .024, .08)), (1, V(.007, .014, .054))], [(.5, (.035, .05, .09)), (.12, (.17, .21, .3)), (.03, (.6, .7, .85))],
        C(1.3, 2.4, .33, 14., .14, .45, .4, 40, 77, .06, 1.3), (.55, .66, .92), (.022, .04, .1), (.02, .028, .06), 36., .008, (.4, .5, .8), 1.4, ex)
if PREV != '-':
    rows = []
    for n, (g, s) in SKY.items():
        a = np.clip(g, 0, 1)**2.2*s; a = a/np.maximum(1-a/s, .05) if False else a; ex = {'r2': 1.7, 'r4': 2.0, 'rv': 1.5}.get(n, .8); a = a*ex; a = np.clip((a*(2.51*a+.03))/(a*(2.43*a+.59)+.14), 0, 1)**(1/2.2)
        rows.append(np.asarray(Image.fromarray((a*255).astype(np.uint8)).resize((1600, 500), Image.LANCZOS)))
    Image.fromarray(np.concatenate(rows)).save(PREV, quality=88)
