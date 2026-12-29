"""The armoury: every blade, axe, spear, staff, bow and shield, modelled and painted into one atlas.
Weapon space: y along the blade, x towards the leading edge, z out of the flat; the right hand holds the origin."""
import sys
from export import *
class _W: bones = ['w']; bi = {'w': 0}; par = [-1]; meshes = {}
WB = _W(); R1 = lambda v: rigid(WB, len(v), ('w', 1)); K = dict(wt=R1)
def G(P, mat, closed=False, **k): return weld_poles(grid(np.array(P, float), closed, mat, wt=R1, **k))
def back(p): # the other face, sharing its texture
    f = p.f.copy(); uv = p.uv.copy(); pm = p.pm.copy(); t = f[:, 3] < 0; f[~t] = f[~t][:, ::-1]; uv[~t] = uv[~t][:, ::-1]; pm[~t] = pm[~t][:, ::-1]; f[t, :3] = f[t][:, [2, 1, 0]]; uv[t, :3] = uv[t][:, [2, 1, 0]]; pm[t, :3] = pm[t][:, [2, 1, 0]]; q = Part(p.v*A(1, 1, -1), f, uv, pm, p.mat, (p.J.copy(), p.W.copy()), p.sharp, False, p, p.tag); q.size = p.size; return q
def two(p): return [p, back(p)]
DIA = [(0, 0), (.17, .52), (.5, 1), (.83, .52), (1, 0)]; FUL = [(0, 0), (.17, .78), (.35, 1), (.42, .50), (.58, .50), (.65, 1), (.83, .78), (1, 0)]; FLAT = [(0, 0), (.13, .88), (.5, 1), (.87, .88), (1, 0)]; ONE = [(0, 0), (.02, .85), (.12, 1), (.58, .88), (.80, .62), (1, 0)]
def blade(ys, xl, xr, th, sec, mat, sharp=24):
    ev = lambda f, y, t: f(y, t) if callable(f) else np.interp(t, *f) if isinstance(f, tuple) else f; y0, y1 = ys[0], ys[-1]; P = []
    for y in ys: t = (y-y0)/(y1-y0); a, b, h = ev(xl, y, t), ev(xr, y, t), ev(th, y, t); P.append([(a+(b-a)*q, y, h*k) for q, k in sec])
    return two(G(P, mat, sharp=sharp))
def straight(y0, y1, w0, w1, th, mat, sec=FUL, tip=.12, n=9, shape=None):
    ys = np.concatenate([np.linspace(y0, y1-tip, n), y1-tip+tip*np.array([.35, .65, .87, 1.])]); T = (y1-tip-y0)/(y1-y0)
    def hw(y, t): w = w0+(w1-w0)*min(t/T, 1); w = shape(t/T, w) if shape and t < T else w; return w if t <= T else w1*(1-((t-T)/(1-T))**1.6)
    return blade(ys, lambda y, t: -hw(y, t), hw, lambda y, t: th*(1-.45*t)*(1 if t < .999 else 0), sec, mat)
def sl(o, th, mat, at=(0, 0, 0), bevel=.18, R=None):
    """flat ornament from an outline in the xy plane (counter-clockwise)"""
    F = np.eye(3) if R is None else R; o = np.array(o, float); a = (o[:, 0]*np.roll(o[:, 1], -1)-np.roll(o[:, 0], -1)*o[:, 1]).sum(); o = o if a > 0 else o[::-1]; return slab(o, th, (A(*at), F[:, 0], F[:, 1]), mat, bevel=bevel, wt=R1)
def lt(prof, mat, y=0, seg=10, at=(0, 0, 0), sx=1, sz=1): return lathe([(r, y+h) for r, h in prof], seg, at, sx, sz, mat=mat, wt=R1)
def tb(pts, r, mat, seg=7, squash=1, n=None, up=None): p = curve(pts, n) if n else np.array(pts, float); return tube(p, r if np.isscalar(r) or len(np.atleast_1d(r)) == len(p) else np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, len(r)), r), seg, squash, up=up, mat=mat, wt=R1)
def ringt(c, r, w, mat, seg=6, n=20, R=None, a0=0, a1=360, taper=0):
    t = np.linspace(a0*D2, a1*D2, n+1); F = np.eye(3) if R is None else R; pts = np.array([A(*c)+F@A(math.sin(q)*r, math.cos(q)*r, 0) for q in t]); u = np.linspace(-1, 1, n+1); return tube(pts, w*(np.sqrt(np.maximum(1-u*u, 0)) if taper else np.ones(n+1))+.0008, seg, caps=a1-a0 < 359, up=F@A(0, 0, 1), mat=mat, wt=R1)
def rock(c, r, mat, seed=0, n=8, m=6, R=None, rough=.2): return boulder(WB, c, r, mat, 'w', seed, n, m, R, rough)
def sp(b, d, L, r, mat, seg=6, bend=0): d = nrm(A(*d)); t = np.linspace(0, 1, 6); return tube(np.array([A(*b)+d*L*q+A(bend*q*q, 0, 0) for q in t]), r*(1-t*.97), seg, mat=mat, wt=R1)
def grip(y0, y1, r, mat, sw=.12): return lt([(r*.92, y0), (r*(1+sw), lerp(y0, y1, .35)), (r, lerp(y0, y1, .75)), (r*.95, y1)], mat, 0, 9, sx=.82)
def move(ps, R=None, t=(0, 0, 0), s=1): R = np.eye(3) if R is None else R; [setattr(p, 'v', (p.v*s)@R.T+A(*t)) for p in ps]; return ps
def Z(a): return rot((0, 0, 1), a*D2)
def flipx(p): q = p.mirror(WB); return q

# ------------------------------------------------------------------ materials
def bladem(col=(.52, .55, .60), hone=.15, pat=None, patw=.006, patcol=GOLD, glow=0, damask=0, rust=.02, edgeglow=0, wear=.6, rough=.24, dirt=.4, one=False, core=0, nick=1.):
    b = metal(col, wear=wear, rust=rust, dirt=dirt, rough=rough, pat=pat, patw=patw, patcol=patcol, glow=glow, dent=.6)
    def f(c):
        b(c); q = 1-c.a if one else np.minimum(c.a, 1-c.a); n = fbm(c.P, 60, 3, 4); k = ss(hone, hone-.035, q+(n-.5)*.03)
        if damask: w = np.sin((c.v*95+fbm(c.P, 14, 3, 2)*9)*1.)*.5+.5; c.alb = c.alb*(1-damask*.5*w)[:, None]; c.rough = np.clip(c.rough+.14*w*damask, .1, 1)
        st = noise3(c.P*A(1, .1, 1), 420, 3); c.alb = lerp(c.alb, np.asarray(col, float)*1.0*.45+A(.42, .43, .45)*(.75+.5*st)[:, None], (k*.8*(1-min(rust, .6)))[:, None]); c.rough = np.clip(lerp(c.rough, .16+.1*st, k*(1-min(rust, .8))), .1, 1); c.h = c.h-.0006*np.exp(-((q-hone)/.02)**2)
        if edgeglow: c.emit = np.maximum(c.emit*np.ones(c.n), ss(.16, .0, q)*edgeglow)
        if core: c.emit = np.maximum(c.emit*np.ones(c.n), ss(.09, .02, np.abs(c.a-.5))*core)
    return f
def wrap(col=(.09, .05, .035), pitch=.012, sheen=.5):
    b = leather(col, stitch=False)
    def f(c): b(c); q = ((c.v+c.a*pitch*2) / pitch) % 1; e = np.abs(q-.5)*2; c.h = c.h+.0012*np.sqrt(np.maximum(1-e*e, 0)); c.alb = c.alb*(.45+.75*np.sqrt(np.maximum(1-e*e, 0)))[:, None]
    return f
def diamond(col=(.02, .025, .06), ray=(.55, .50, .42)): # wrapped katana handle
    def f(c): q = np.abs(((c.v/.032) % 1)-.5)*2; a = np.abs(((c.a*4) % 1)-.5)*2; k = ss(.62, .52, q+a*.9); n = noise3(c.P, 700, 2); c.alb = lerp(np.asarray(col)*(.6+.8*n)[:, None], np.asarray(ray)*(.6+.6*n)[:, None], k[:, None]); c.rough = .7; c.metal = 0; c.h = (1-k)*.0016
    return f
def glowing(m, k=1.):
    def f(c): m(c); c.emit = np.maximum(c.emit*np.ones(c.n), k)
    return f
def emblem(base, fn, col, h=.0016, glow=0, rough=.3):
    def f(c): base(c); k = np.clip(fn(c.P[:, 0], c.P[:, 1]), 0, 1); c.alb = lerp(np.asarray(c.alb), np.asarray(col)*(.8+.3*fbm(c.P, 40, 3, 2))[:, None], k[:, None]); c.rough = lerp(c.rough*np.ones(c.n), rough, k); c.metal = lerp(c.metal*np.ones(c.n), 1., k); c.h = c.h+k*h; c.emit = np.maximum(c.emit*np.ones(c.n), k*glow)
    return f
aa = lambda d, w=.0016: ss(w, -w*.2, d)
def sunE(x, y, R=.12, n=16): r = np.hypot(x, y); a = np.arctan2(x, y); s = np.abs(((a/TAU*n) % 1)-.5)*2; L = R*(1.0+.55*(((a/TAU*n+.5)//1) % 2)); ray = aa(np.abs(((a/TAU*n) % 1)-.5)*TAU/n*r-np.maximum(.010*(1-(r-R*.8)/(L-R*.8)), 0))*(r > R*.78)*(r < L); d = np.abs(r-R*.62)-.006; b = aa(np.maximum(np.abs(x)-.0085*(1-.5*ss(0, R*2, np.abs(y))), np.abs(y)-R*1.62)); return np.maximum(np.maximum(aa(d), ray), b)
def moonE(x, y, R=.12): r = np.hypot(x, y); r2 = np.hypot(x-R*.34, y-R*.18); return np.maximum(aa(r-R)*(1-aa(r2-R*.80)), aa(np.abs(r-R*1.28)-.004))

g = A(.90, .64, .28); sv = A(.74, .78, .86)
M = dict(steel=bladem(pat='rune', patw=.0055, glow=.9), plain=bladem((.45, .46, .48), rust=.10), rusty=bladem((.30, .28, .26), rust=.75, dirt=1., wear=.9), gold=metal(g, rust=0, rough=.28), goldv=metal(A(.55, .37, .14), rust=0, rough=.34, trim='plain', trimw=.004, trimcol=g), silver=metal(sv, rust=0, rough=.2), iron=metal(A(.20, .20, .22), rust=.18), dark=metal(A(.07, .075, .09), rust=0, rough=.3), bronze=metal(A(.42, .28, .13), rust=.15), leather=wrap(), black=wrap((.022, .022, .028)), red=wrap((.16, .022, .02)), blue=wrap((.03, .05, .12)), white=wrap((.42, .40, .36)), wood=wood((.11, .062, .034)), dwood=wood((.05, .035, .028), bark=.6), bwood=wood((.035, .025, .02), bark=1, glow=1.),
  moon=bladem((.62, .68, .80), hone=.24, pat='moon', patw=.009, patcol=A(.35, .75, 1.), glow=1., one=True, rough=.17), ghost=ice((.16, .38, .75), .85), dawn=bladem((.95, .70, .32), hone=.3, edgeglow=1., rough=.2), light=gem((1., .82, .45), 1.), lightb=gem((.4, .75, 1.), 1.), ruby=gem((.95, .06, .08), .9), kat=bladem((.20, .21, .24), hone=.30, one=True, damask=.6, rough=.18), storm=cracked(metal(A(.21, .20, .19), wear=1., rust=.12, rough=.36, pat='rune', patw=.030, patcol=A(.45, .8, 1.), glow=1.), 9, .03, col=(.45, .8, 1.), glow=1., cover=.47, depth=.001), stormedge=bladem((.36, .35, .33), rust=.1, wear=1.),
  crown=bladem((.88, .60, .22), hone=.16, pat='feather', patw=.020, patcol=A(1., .85, .5), glow=.5), crownp=bladem((.80, .54, .20), hone=.2), ember=cracked(bladem((.13, .12, .125), hone=.13, rust=.05), 16, .075, col=(1., .38, .06), glow=1., cover=.62, depth=.0012), night=night(dens=26, neb=(.20, .12, .45), folds=0), nightedge=bladem((.06, .06, .11), hone=.30, edgeglow=.7), ice=ice((.34, .58, .76), .45), icek=ice((.40, .62, .78), .8), forge=cracked(metal(A(.20, .19, .19), rust=.12, rough=.4, wear=1.), 15, .10, col=(1., .42, .08), glow=1., cover=.55), bone=bone(), horn=bone((.20, .16, .12)), porc=cracked(metal(A(.7, .7, .7), paint=(.80, .79, .77), rust=0, dirt=.3, rough=.2, dent=.1), 16, .05, gold=True, col=g, cover=.42), stone=stone((.21, .20, .18), .8, .3, scale=3), icestone=stone((.20, .23, .27), .8, 0, scale=2), cloth=cloth((.19, .025, .025), tear=.12, folds=1.), clothb=cloth((.03, .055, .13), tear=.12, folds=1.), coral=stone((.20, .33, .31), .8, .4, scale=5), string=flat((.7, .66, .55), .6), blackb=bladem((.045, .048, .06), hone=.14, pat='rune', patw=.011, patcol=A(.3, .65, 1.), glow=1., rough=.2), sunb=bladem((.80, .72, .55), hone=.18, pat='vine', patw=.012, patcol=g))
W = {}
def weapon(name, tip, root, r=.05, **k):
    def d(f): W[name] = (flat_(f()), dict(tip=tip, root=root, r=r, **k)); return f
    return d
def pom(mat, y, r=.022, gm=None): return [lt([(0, -r), (r*.8, -r*.7), (r, 0), (r*.7, r*.7), (r*.35, r*1.05)], mat, y, 10)]+([lt([(0, -.010), (.010, -.003), (0, .004)], gm, y-r, 8)] if gm else [])
def wingguard(w, y, mat, th=.020, sweep=-.03, h=.030): return sl([(-w, y+sweep+h*.7), (-w*.86, y+sweep*.8-h*.25), (-w*.25, y-h*.32), (0, y-h*.7), (w*.25, y-h*.32), (w*.86, y+sweep*.8-h*.25), (w, y+sweep+h*.7), (w*.72, y+sweep*.35+h*.42), (w*.26, y+h*.46), (0, y+h*.95), (-w*.26, y+h*.46), (-w*.72, y+sweep*.35+h*.42)], th, mat, bevel=.2)

@weapon('oath', 1.02, .10)
def _(): return [straight(.085, 1.02, .040, .029, .0092, 'steel'), wingguard(.135, .075, 'gold', .022), ringt((0, .078, 0), .030, .0050, 'gold', n=16), [sl([(-.004, 0), (.004, 0), (.0015, .032), (-.0015, .032)], .010, 'gold', R=Z(a), at=A(0, .078, 0)+Z(a)@A(0, .031, 0)) for a in range(-60, 61, 30) if a], lt([(0, -.012), (.013, 0), (0, .012)], 'lightb', .078, 8, sz=1.3), grip(-.10, .062, .0155, 'blue'), pom('gold', -.118, .021, 'lightb'), lt([(.018, 0), (.019, .008), (.017, .012)], 'gold', -.104, 10)]
@weapon('rusty', .84, .09)
def _(): ys = np.linspace(.07, .84, 11); rs = np.random.RandomState(3); j = {round(y, 4): (rs.uniform(-.006, .004), rs.uniform(-.004, .006)) for y in ys}; w = lambda t: .030*(1-.2*t); return [blade(ys, lambda y, t: -w(t)+j[round(y, 4)][0]*2*(t > .1)+(.028 if t > .999 else 0), lambda y, t: w(t)+j[round(y, 4)][1]*2*(t > .1), .008, FUL, 'rusty'), sl([(-.10, .052), (.10, .056), (.098, .074), (-.102, .070)], .018, 'iron'), grip(-.09, .056, .015, 'leather'), pom('iron', -.106, .020)]
@weapon('moonblade', 1.04, .10)
def _():
    cv = lambda t: -.055*math.sin(t*math.pi)*1.1+.075*t*t; w = lambda t: 1.22*(.020+.016*math.sin(min(1, t*1.15)*math.pi*.85)*(1 if t < .87 else 1)-(.0 if t < .8 else .034*((t-.8)/.2)**1.5)); ys = np.concatenate([np.linspace(.085, .92, 13), [.97, 1.01, 1.04]])
    return [blade(ys, lambda y, t: cv(t)-w(t)*.8*(t < .999), lambda y, t: cv(t)+w(t)*(t < .999), .0075, ONE, 'moon'), ringt((0, .115, 0), .075, .0085, 'silver', a0=70, a1=290, taper=1, n=24), ringt((0, .115, 0), .052, .0030, 'gold', a0=80, a1=280, taper=1, n=18), lt([(0, -.013), (.012, 0), (0, .013)], 'lightb', .058, 8, sz=1.3), grip(-.115, .045, .0145, 'white'), pom('silver', -.130, .017, 'lightb')]
@weapon('dawnblade', 1.12, .14)
def _():
    s = blade(np.concatenate([np.linspace(.10, 1.0, 10), [1.05, 1.09, 1.12]]), lambda y, t: .008+.004*math.sin(t*9), lambda y, t: .054*(1-.25*t)-(.043*((t-.88)/.12)**1.5 if t > .88 else 0), .0080, DIA, 'dawn'); return [s, [flipx(p) for p in s], tb([(0, .13, 0), (0, .55, 0), (0, .98, 0)], [.006, .0048, .001], 'light', 6, n=8), ringt((0, .125, 0), .062, .0062, 'gold', n=26), ringt((0, .125, 0), .046, .0028, 'light', n=20), [sl([(-.007, 0), (.007, 0), (0, .058 if i % 2 else .036)], .008, 'gold', R=Z(i*22.5), at=A(0, .125, 0)+Z(i*22.5)@A(0, .064, 0)) for i in range(16) if i not in (0, 8)], grip(-.11, .058, .015, 'white'), pom('gold', -.128, .022, 'light')]
@weapon('ghostblade', 1.06, .10)
def _(): return [straight(.08, 1.06, .036, .030, .011, 'ghost', DIA, .20, 7, lambda t, w: w*(1-.28*math.sin(t*math.pi))), [sp((s*.030, .30+.17*i, 0), (s*.8, 1, 0), .085-.012*i, .010, 'ghost', 5) for s in (1, -1) for i in range(3)], wingguard(.13, .075, 'silver', .018, .055, .030), wingguard(.085, .070, 'silver', .024, .030, .026), lt([(0, -.014), (.014, 0), (0, .014)], 'lightb', .078, 8, sz=1.4), grip(-.105, .055, .0145, 'black'), pom('silver', -.122, .019, 'lightb')]
M['dia'] = diamond()
@weapon('katana', 1.02, .08, two=1)
def _():
    cv = lambda t: -.050*t*t; ys = np.concatenate([np.linspace(.052, .95, 12), [.985, 1.005, 1.02]]); return [blade(ys, lambda y, t: cv(t)-.0145, lambda y, t: cv(t)+.0150-(.0295*((t-.945)/.055)**1.3 if t > .945 else 0), .0052, ONE, 'kat'), lt([(.0, -.004), (.040, -.0035), (.043, 0), (.040, .0035), (0, .004)], 'dark', .044, 18), ringt((0, .044, 0), .0425, .0025, 'gold', n=20, R=rot((1, 0, 0), math.pi/2)), lt([(.017, 0), (.018, .012), (.016, .016)], 'gold', .048, 10, sx=1.1), lt([(.0150, -.215), (.0165, -.13), (.0150, -.03), (.0158, .036)], 'dia', 0, 10, sx=1.12), lt([(0, -.012), (.0165, -.009), (.0172, .012)], 'gold', -.217, 10, sx=1.12), tb([(.0, -.20, .016), (.015, -.24, .03), (.02, -.30, .03), (.012, -.36, .035)], .0035, 'red', 5, n=8)]
@weapon('oathbreaker', 1.62, .16, .09, two=1)
def _():
    e = lambda y, t: .074+.010*math.sin(t*3)-(.012 if (abs((t*6.3) % 1-.5) < .07) else 0); ys = np.concatenate([np.linspace(.13, 1.40, 26), [1.47, 1.55, 1.62]]); tp = lambda t: (.074*((t-.85)/.15)**1.2 if t > .85 else 0); body = blade(ys, lambda y, t: -e(y, t)+tp(t), lambda y, t: e(y, t+.05)-tp(t), .017, [(0, 0), (.13, .72), (.24, 1), (.30, .78), (.70, .78), (.76, 1), (.87, .72), (1, 0)], 'storm'); an = [tb([(s*.02, .10, 0), (s*.10, .10, 0), (s*.18, .16, 0), (s*.20, .27, 0)], [.016, .014, .010, .002], 'horn', 7, n=9) for s in (1, -1)]+[tb([(s*.13, .115, 0), (s*.20, .10, 0), (s*.24, .13, 0)], [.010, .007, .001], 'horn', 6, n=6) for s in (1, -1)]
    return [body, an, lt([(.022, -.03), (.034, 0), (.026, .035)], 'bronze', .10, 10), lt([(0, -.018), (.018, 0), (0, .018)], 'lightb', .115, 8, sz=2.), grip(-.40, .075, .0185, 'leather', .06), lt([(0, -.045), (.026, -.03), (.032, 0), (.022, .022)], 'bronze', -.415, 10)]
@weapon('crownblade', 1.58, .15, .09, two=1)
def _():
    o = [straight(.12, 1.58, .050, .040, .017, 'crown', FUL, .18)]
    for s in (1, -1):
        for i, (x, y0, y1, w) in enumerate(((.066, .10, 1.26, .034), (.108, .09, .96, .029), (.142, .085, .60, .022))): o.append(move(straight(0, y1-y0, w, w*.85, .010-.001*i, 'crownp', DIA, .10, 6), Z(-s*(1.4+i*1.3)), (s*x, y0, 0)))
    return [o, [sl([(-.017, 0), (.017, 0), (.010, .035), (0, .085-.012*abs(i)), (-.010, .035)], .030, 'gold', at=(i*.036, .075-.006*abs(i), 0)) for i in range(-4, 5)], sl([(-.17, .055), (.17, .055), (.185, .082), (.16, .10), (-.16, .10), (-.185, .082)], .042, 'goldv'), lt([(0, -.020), (.021, 0), (0, .020)], 'ruby', .083, 8, sz=1.4), [lt([(0, -.010), (.010, 0), (0, .010)], 'ruby', .083, 7, at=(x, 0, 0), sz=2.3) for x in (-.11, .11)], grip(-.38, .055, .0185, 'red', .06), pom('gold', -.405, .034, 'ruby')]
@weapon('flamberge', 1.56, .16, .08, two=1)
def _():
    wv = lambda y: .017*math.sin(y*20); ys = np.concatenate([np.linspace(.12, 1.40, 34), [1.45, 1.51, 1.56]]); tp = lambda t: (.043*((t-.89)/.11)**1.3 if t > .89 else 0); return [blade(ys, lambda y, t: -.043-wv(y)*(t < .99)+tp(t), lambda y, t: .043-wv(y)*(t < .99)-tp(t), .012, DIA, 'ember'), [tb([(s*.015, .085, 0), (s*.09, .075, 0), (s*.15, .11, .0), (s*.165, .20, 0)], [.016, .014, .010, .001], 'dark', 8, n=9) for s in (1, -1)], [sp((s*.045, .20, 0), (s, .9, 0), .10, .011, 'dark', 6) for s in (1, -1)], rock((0, .095, 0), (.032, .036, .026), 'forge', 3), grip(-.40, .068, .018, 'black', .06), lt([(0, -.05), (.012, -.03), (.028, 0), (.020, .02)], 'forge', -.41, 8)]
@weapon('nightblade', 1.66, .18, .08, two=1)
def _():
    w = lambda t: .048+.020*math.sin(t*math.pi*2.2+.6)*(1-t); ys = np.concatenate([np.linspace(.14, 1.42, 20), [1.50, 1.59, 1.66]]); tp = lambda t: (w(t)*((t-.84)/.16)**1.3 if t > .84 else 0); return [blade(ys, lambda y, t: -w(t)+tp(t), lambda y, t: w(t)-tp(t), .012, [(0, 0), (.14, .75), (.26, 1), (.74, 1), (.86, .75), (1, 0)], 'night'), blade(ys[2:], lambda y, t: -w(t)*1.10+tp(t)*1.1, lambda y, t: w(t)*1.10-tp(t)*1.1, .004, FLAT, 'nightedge'), lt([(0, -.010), (.052, -.008), (.056, 0), (.052, .008), (0, .010)], 'night', 0, 22) and move([lt([(0, -.010), (.052, -.008), (.056, 0), (.052, .008), (0, .010)], 'night', 0, 22)], rot((1, 0, 0), math.pi/2), (0, .11, 0)), ringt((0, .11, 0), .064, .0062, 'gold', n=28), [sl([(-.005, 0), (.005, 0), (0, .060 if i % 2 else .034)], .007, 'light', R=Z(i*20), at=A(0, .11, 0)+Z(i*20)@A(0, .066, 0)) for i in range(18) if i not in (0, 9)], grip(-.40, .048, .0175, 'black', .06), pom('gold', -.425, .028, 'light')]
def haft(y0, y1, r, mat, bands=(), bm='gold', n=8, bend=0): return [tb([(0, lerp(y0, y1, t), bend*math.sin(t*math.pi)) for t in np.linspace(0, 1, 7)], r, mat, n), [lt([(r*1.05, -.012), (r*1.32, -.007), (r*1.32, .007), (r*1.05, .012)], bm, y, 10) for y in bands]]
@weapon('iceaxe', 1.04, .62, .17, two=1, axe=1)
def _():
    def hd(s): o = [(s*.030, .70), (s*.10, .66), (s*.20, .56), (s*.255, .60), (s*.275, .76), (s*.265, .92), (s*.215, 1.00), (s*.11, .90), (s*.030, .86)]; return sl(o, .030, 'icek', bevel=.42)
    return [haft(-.62, 1.0, .0175, 'dwood', (-.60, -.30, .10, .62, .92), 'iron'), hd(1), hd(-1), sl([(-.06, .66), (.06, .66), (.075, .78), (.06, .90), (-.06, .90), (-.075, .78)], .062, 'iron'), [sp((.02*s, .92, 0), (.35*s, 1, .1*s), .17-.05*abs(s), .020, 'icek', 5) for s in (-1, 0, 1)], [rock((.07*s, .78, .028*q), (.03, .05, .018), 'ice', 4+s, 6, 5) for s in (1, -1) for q in (1, -1)], sp((0, -.61, 0), (0, -1, 0), .09, .016, 'icek', 5)]
@weapon('hammer', 1.02, .72, .19, two=1, axe=1)
def _(): return [haft(-.60, .92, .0185, 'wood', (-.58, -.26, .12, .66), 'iron'), sl([(-.17, .74), (-.145, .72), (.145, .72), (.17, .74), (.17, .96), (.145, .98), (-.145, .98), (-.17, .96)], .17, 'forge', bevel=.12), [sl([(s*.125, .705), (s*.185, .705), (s*.185, .995), (s*.125, .995)], .195, 'iron', bevel=.10) for s in (1, -1)], sl([(-.04, .69), (.04, .69), (.05, .85), (.04, 1.01), (-.04, 1.01), (-.05, .85)], .19, 'iron', bevel=.12), lt([(.03, 0), (.028, .02), (0, .055)], 'gold', 1.0, 8), pom('iron', -.62, .028)]
@weapon('spear', 1.46, 1.02, .05, two=1, pole=1)
def _(): return [haft(-.90, 1.02, .0145, 'wood', (-.88, -.35, .22, .96)), straight(1.02, 1.46, .036, .030, .011, 'sunb', DIA, .19, 6, lambda t, w: w*(.45+.75*math.sin(min(1, t*.95+.10)*math.pi*.62))), [sl([(s*.012, 1.05), (s*.085, 1.09), (s*.125, 1.19), (s*.075, 1.135), (s*.012, 1.12)], .013, 'gold', bevel=.3) for s in (1, -1)], lt([(0, -.013), (.014, 0), (0, .013)], 'light', 1.075, 8, sz=1.4), [tb([(x*.3, .98, z*.3), (x*1.2, .92, z*1.2), (x*1.5, .80+.02*k, z*1.4)], [.007, .008, .001], 'red', 5, n=6) for k, (x, z) in enumerate(((.02, 0), (-.02, .005), (0, .02), (.004, -.02), (.016, .015)))], sp((0, -.90, 0), (0, -1, 0), .10, .014, 'gold')]
@weapon('scythe', 1.10, .92, .14, two=1, scythe=1)
def _():
    n = 15; P = []; 
    for i in range(n): t = i/(n-1); a = lerp(8, 118, t)*D2; r1 = .62; c = A(.02, .44, 0); o = c+A(math.sin(a)*r1*1.12, math.cos(a)*r1*1.06, 0); w = .105*(1-t)**.7+.0; q = c+A(math.sin(a)*(r1*1.12-w-.002), math.cos(a)*(r1*1.06-w-.002), 0); P.append([lerp(q, o, k)+A(0, 0, h*.009*(1-t*.6)) for k, h in ONE])
    P[-1] = [P[-1][-1]]*len(P[-1]); f = G(np.array(P)[::-1], 'moon', sharp=24)
    if (np.cross(f.v[f.f[0, 1]]-f.v[f.f[0, 0]], f.v[f.f[0, 2]]-f.v[f.f[0, 0]]))[2] < 0: f = G(np.array(P), 'moon', sharp=24)
    return [tb([(-.05, -.85, 0), (.03, -.35, 0), (-.02, .20, 0), (.0, .70, 0), (.05, 1.08, 0)], [.014, .0165, .0165, .017, .013], 'dwood', 8, n=14), two(f), [lt([(.018, -.02), (.024, 0), (.018, .02)], 'silver', y, 10, at=(x, 0, 0)) for x, y in ((.045, 1.02), (-.02, .25), (.03, -.35))], rock((.045, 1.06, 0), (.035, .045, .03), 'lightb', 4, 7, 5), sp((.03, 1.05, 0), (-.8, .6, 0), .20, .015, 'silver'), sp((-.05, -.85, 0), (-.1, -1, 0), .10, .013, 'silver')]
@weapon('halberd', 1.50, .92, .10, two=1, pole=1)
def _(): return [haft(-.92, 1.10, .0155, 'wood', (-.90, -.35, .25, .84), 'iron'), straight(1.10, 1.50, .022, .016, .010, 'plain', DIA, .14, 5), sl([(.012, .94), (.09, .97), (.19, .88), (.235, .98), (.235, 1.08), (.19, 1.17), (.09, 1.09), (.012, 1.12)], .016, 'plain', bevel=.42), sl([(-.012, .98), (-.05, .99), (-.155, .93), (-.10, 1.045), (-.05, 1.075), (-.012, 1.08)], .014, 'plain', bevel=.35), lt([(.018, -.09), (.024, -.07), (.022, .09), (.017, .11)], 'iron', 1.02, 8), sp((0, -.92, 0), (0, -1, 0), .09, .015, 'iron')]
@weapon('sunhalberd', 1.62, .96, .13, two=1, pole=1)
def _(): return [haft(-.95, 1.15, .017, 'white', (-.93, -.4, .28, .84)), straight(1.18, 1.62, .034, .026, .012, 'sunb', DIA, .18, 6), move([lt([(0, -.014), (.085, -.010), (.092, 0), (.085, .010), (0, .014)], 'gold', 0, 24)], rot((1, 0, 0), math.pi/2), (0, 1.08, 0)), move([lt([(0, -.022), (.040, -.014), (.044, 0), (.040, .014), (0, .022)], 'light', 0, 16)], rot((1, 0, 0), math.pi/2), (0, 1.08, 0)), [sl([(.075, -.055), (.17, -.13), (.235, -.03), (.235, .06), (.17, .15), (.075, .055)], .016, 'sunb', at=(0, 1.08, 0), bevel=.40), sl([(-.075, -.04), (-.15, -.075), (-.23, .0), (-.15, .06), (-.075, .04)], .015, 'sunb', at=(0, 1.08, 0), bevel=.35)], [sl([(-.010, 0), (.010, 0), (0, .06)], .012, 'gold', R=Z(a), at=A(0, 1.08, 0)+Z(a)@A(0, .088, 0)) for a in (30, -30, 150, -150)], sp((0, -.95, 0), (0, -1, 0), .11, .017, 'gold')]
@weapon('fang', .50, .06, .04, dual=1)
def _():
    cv = lambda t: .015*math.sin(t*3)-.095*t*t; ys = np.linspace(.045, .50, 13); w = lambda t: .024*(1-t**2.2)+.0; return [blade(ys, lambda y, t: cv(t)-w(t)*.9, lambda y, t: cv(t)+w(t), .0068, ONE, 'nightedge'), tb([(-.05, .058, 0), (0, .040, 0), (.055, .052, 0), (.085, .085, 0)], [.004, .009, .008, .001], 'silver', 7, n=9), grip(-.095, .035, .0135, 'black'), ringt((0, -.118, 0), .018, .0045, 'silver', n=14), lt([(0, -.009), (.009, 0), (0, .009)], 'lightb', .042, 7, sz=1.5)]
@weapon('twinblade', .98, .10, .045, dual=1)
def _(): return [straight(.075, .98, .026, .033, .0088, 'porc', FUL, .18, 8, lambda t, w: w*(1+.35*math.sin(t*math.pi*1.05))), wingguard(.095, .066, 'gold', .018, .040, .026), lt([(0, -.012), (.012, 0), (0, .012)], 'light', .066, 8, sz=1.4), grip(-.105, .050, .0145, 'white'), pom('gold', -.122, .019)]
@weapon('staff', 1.12, .80, .07, staff=1)
def _():
    o = [tb([(.0, -.75, 0), (.02, -.3, .01), (-.015, .2, -.01), (.012, .66, 0), (0, .84, 0)], [.013, .016, .016, .018, .014], 'dwood', 8, n=14)]
    for s in (1, -1): o.append(tb([(0, .80, 0), (s*.09, .86, .0), (s*.12, .99, 0), (s*.055, 1.12, 0), (s*.02, 1.16, 0)], [.014, .011, .009, .006, .001], 'dwood', 7, n=12))
    return [o, lt([(0, -.045), (.030, -.035), (.044, 0), (.030, .035), (0, .045)], 'lightb', 1.0, 12), ringt((0, 1.0, 0), .072, .0032, 'gold', R=rot((1, 0, 0), .5), n=24), ringt((0, 1.0, 0), .090, .0028, 'gold', R=rot(nrm(A(1, 1, 0)), 1.2), n=24), [lt([(0, -.008), (.008, 0), (0, .008)], 'light', 0, 7, at=q) for q in ((.09, 1.0, 0), (-.05, 1.05, .03), (.02, .93, -.06))], [lt([(.017, -.012), (.022, 0), (.017, .012)], 'gold', y, 9) for y in (.70, .12, -.12)], [tb([(.0, .74, .018), (.03, .66, .03), (.035, .55, .02)], [.005, .006, .001], 'blue', 5, n=6)]]
@weapon('bow', .82, 0, .04, bow=1, two=1)
def _():
    o = []
    for s in (1, -1): o += [tb([(0, s*.07, 0), (.05, s*.26, 0), (.035, s*.50, 0), (-.075, s*.70, 0), (-.13, s*.80, 0), (-.10, s*.88, 0)], [.017, .015, .012, .009, .007, .002], 'goldv', 8, squash=.55, n=16), sl([(0, 0), (.05, s*.07), (.035, s*.20), (.012, s*.12)], .010, 'gold', at=(.045, s*.16, 0), bevel=.3), lt([(.016, -.012), (.021, 0), (.016, .012)], 'gold', s*.075, 9), lt([(0, -.009), (.009, 0), (0, .009)], 'light', s*.33, 7, at=(.062, 0, 0), sz=1.4)]
    return [o, grip(-.075, .075, .018, 'white', .1)]
@weapon('trident', 1.38, .98, .09, two=1, pole=1)
def _(): return [haft(-.85, .98, .016, 'dwood', (-.4, .1, .9), 'bronze'), [tb([(0, .96, 0), (x*.9, 1.02, 0), (x, 1.16, 0), (x*.95, 1.38 if not x else 1.32, 0)], [.014, .012, .010, .001], 'coral', 6, n=8) for x in (-.085, 0, .085)], rock((0, .97, 0), (.04, .05, .035), 'coral', 6), [rock((.02*math.sin(i*2.1), -.5+.22*i, .02*math.cos(i*2.1)), .022, 'coral', i, 6, 4) for i in range(6)]]
@weapon('hspear', 1.30, .95, .05, two=1, pole=1)
def _(): return [haft(-.85, .98, .0145, 'wood', (.90,), 'iron'), straight(.98, 1.30, .028, .024, .009, 'rusty', DIA, .15, 5), sp((0, -.85, 0), (0, -1, 0), .07, .013, 'iron'), tb([(.01, .9, .012), (.03, .80, .03), (.02, .66, .03)], [.012, .016, .002], 'cloth', 5, n=6, squash=.3)]
@weapon('glaive', 1.72, .82, .10, two=1, pole=1)
def _():
    cv = lambda t: .05*math.sin(t*2.6)-.13*t*t; ys = np.concatenate([np.linspace(.86, 1.60, 14), [1.65, 1.69, 1.72]]); return [haft(-1.0, .88, .017, 'black', (-.98, -.45, .3, .80), 'dark'), blade(ys, lambda y, t: cv(t)-.026-.012*math.sin(t*3), lambda y, t: cv(t)+.050+.022*math.sin(t*3)-(.10*((t-.86)/.14)**1.4 if t > .86 else 0), .010, ONE, 'blackb'), [sp((-.02, .95+.13*i, 0), (-1, .7, 0), .10-.015*i, .011, 'dark') for i in range(3)], rock((0, .85, 0), (.035, .05, .03), 'lightb', 2), sp((0, -1., 0), (0, -1, 0), .16, .017, 'dark')]
@weapon('icesword', 1.70, .18, .10, two=1)
def _(): rs = np.random.RandomState(5); return [straight(.13, 1.70, .062, .050, .024, 'icek', DIA, .26, 8, lambda t, w: w*(1+.12*math.sin(t*17))), [sp((s*.045, .28+.16*i, rs.uniform(-.01, .01)), (s*.8, 1, rs.uniform(-.2, .2)), rs.uniform(.10, .20), .019, 'icek', 5) for s in (1, -1) for i in range(6)], [rock((s*x, .10+.01*x, 0), (.05, .035, .035), 'ice', int(x*50+s), 6, 5) for s in (1, -1) for x in (.04, .11)], grip(-.40, .075, .020, 'black', .05), rock((0, -.42, 0), .036, 'icek', 7, 6, 5)]
@weapon('club', 1.45, .55, .20, two=1, axe=1)
def _(): rs = np.random.RandomState(2); return [tb([(0, -.55, 0), (.02, -.1, 0), (-.03, .5, .02), (.03, 1.0, 0), (0, 1.45, .01)], [.045, .050, .085, .135, .115], 'dwood', 11, n=14), [sp((math.sin(a)*.10, y, math.cos(a)*.10), (math.sin(a), .25, math.cos(a)), .16, .024, 'bone', 6) for y, a in ((.85, .3), (.95, 2.2), (1.05, 4.1), (1.15, 1.2), (1.22, 3.2), (1.3, 5.4), (.78, 5.0), (1.34, .2))], [lt([(.105, -.03), (.125, 0), (.12, .03)], 'iron', y, 12) for y in (.70, 1.10)]]
@weapon('icehammer', 1.65, .95, .36, two=1, axe=1)
def _(): rs = np.random.RandomState(4); return [tb([(0, -.75, 0), (.02, 0, 0), (-.01, .7, 0), (0, 1.35, 0)], [.05, .048, .05, .055], 'dwood', 9, n=12), rock((.16, 1.27, 0), (.30, .26, .24), 'icestone', 2, 10, 8), rock((-.16, 1.27, 0), (.30, .26, .24), 'icestone', 5, 10, 8), [lt([(.24, -.035), (.27, 0), (.24, .035)], 'iron', 0, 14) and move([lt([(.245, -.035), (.27, -.02), (.27, .02), (.245, .035)], 'iron', 0, 14)], Z(90), (x, 1.27, 0)) for x in (-.13, .13)], [sp((rs.uniform(-.35, .35), 1.27+rs.uniform(.05, .18), rs.uniform(-.15, .15)), (rs.uniform(-.6, .6), 1, rs.uniform(-.6, .6)), rs.uniform(.16, .34), rs.uniform(.03, .05), 'icek', 5) for _ in range(9)], [sp((s*.40, 1.27+y, z), (s, y*2, z*2), .20, .045, 'icek', 5) for s in (1, -1) for y, z in ((0, 0), (.1, .08), (-.1, .06), (.02, -.1))]]
@weapon('cultstaff', 1.10, .80, .07, staff=1)
def _(): return [tb([(0, -.80, 0), (.015, -.2, 0), (-.01, .4, 0), (0, .88, 0)], [.014, .016, .016, .017], 'bwood', 7, n=12), [tb([(0, .84, 0), (math.sin(a)*.08, .88, math.cos(a)*.08), (math.sin(a)*.10, .98, math.cos(a)*.10), (math.sin(a)*.045, 1.10, math.cos(a)*.045)], [.012, .010, .008, .001], 'dark', 6, n=9) for a in np.linspace(0, TAU, 6)[:-1]], rock((0, .97, 0), (.055, .065, .055), 'forge', 3), lt([(.018, -.02), (.026, 0), (.018, .02)], 'dark', .80, 9)]
@weapon('lantern', .0, -.3, .1, prop=1)
def _(): return [ringt((0, -.035, 0), .035, .0042, 'gold', n=16), lt([(0, .0), (.012, -.004), (.014, -.02), (.058, -.050), (.062, -.060), (.050, -.064)][::-1], 'goldv', -.065, 8), [tb([(math.sin(a)*.050, -.125, math.cos(a)*.050), (math.sin(a)*.060, -.20, math.cos(a)*.060), (math.sin(a)*.050, -.275, math.cos(a)*.050)], .0042, 'gold', 5, n=5) for a in np.linspace(0, TAU, 9)[:-1]], lt([(0, -.022), (.046, -.018), (.060, -.008), (.056, .004), (0, .006)], 'goldv', -.278, 8), lt([(0, -.050), (.026, -.032), (.034, 0), (.022, .036), (0, .060)], 'light', -.205, 9)]
@weapon('arrow', .42, -.42, .02, prop=1)
def _(): return [tb([(0, -.40, 0), (0, .36, 0)], .0042, 'wood', 5), straight(.34, .44, .012, .008, .004, 'plain', DIA, .05, 2), [sl([(0, 0), (.022, -.02), (.022, -.09), (0, -.08)], .003, 'cloth', R=rot((0, 1, 0), a), at=(0, -.29, 0)) for a in (0, 2.1, 4.2)]]
# ------------------------------------------------------------------ shields: z faces the enemy, the forearm lies along y
def plate_(R, dome, mat, rim, n=26, m=6, sx=1, sy=1, fn=None):
    rows = [[(math.sin(a)*R*q*sx*(fn(a) if fn else 1), math.cos(a)*R*q*sy*(fn(a) if fn else 1), dome*(1-q*q)) for a in np.linspace(0, TAU, n, endpoint=False)] for q in np.linspace(1, 0, m)]; f = G(rows, mat, True, sharp=40); f = f if f.v[f.f[0]].mean() is None or np.cross(f.v[f.f[0, 1]]-f.v[f.f[0, 0]], f.v[f.f[0, 2]]-f.v[f.f[0, 0]])[2] > 0 else G(rows, mat, True, sharp=40, flip=True); b = back(f); b.v = b.v*A(1, 1, -1)-A(0, 0, .016); b.src = f; b.mat = mat; bk = G([[A(*q)*A(1, 1, 1)-A(0, 0, .014) for q in r] for r in rows], 'wood', True, sharp=40, flip=True); bk = bk if np.cross(bk.v[bk.f[0, 1]]-bk.v[bk.f[0, 0]], bk.v[bk.f[0, 2]]-bk.v[bk.f[0, 0]])[2] < 0 else G([[A(*q)-A(0, 0, .014) for q in r] for r in rows], 'wood', True, sharp=40)
    edge = np.array([[q[0], q[1], q[2]-.007] for q in rows[0]]); e = tube(np.vstack([edge, edge[:1]]), .013, 6, caps=False, up=(0, 0, 1), mat=rim, wt=R1); return [f, bk, e, tb([(-.05, -.10, -.035), (-.05, 0, -.055), (-.05, .10, -.035)], .010, 'leather', 6, n=6), tb([(.0, .12, -.03), (.0, 0, -.045), (0, -.12, -.03)], .012, 'leather', 6, n=6)]
@weapon('s_sun', .32, 0, .32, shield=1)
def _(): return [plate_(.32, .075, 'shsun', 'gold'), move([lt([(.0, .030), (.030, .022), (.050, .004), (.056, -.006)][::-1], 'gold', 0, 16)], rot((1, 0, 0), math.pi/2), (0, 0, .078)), lt([(0, -.014), (.015, 0), (0, .014)], 'light', 0, 8, at=(0, 0, .108))]
M['shsun'] = emblem(metal(A(.10, .16, .30), rust=.03, rough=.3, wear=.9), lambda x, y: np.maximum(sunE(x, y, .155, 24), aa(np.abs(np.hypot(x, y)-.272)-.006)), g)
@weapon('s_moon', .33, 0, .33, shield=1)
def _(): return [plate_(.33, .06, 'shmoon', 'silver', fn=lambda a: 1+.05*math.cos(a*8)), [lt([(0, -.012), (.012, 0), (0, .012)], 'lightb', 0, 8, at=(math.sin(a)*.27, math.cos(a)*.27, .022)) for a in np.linspace(0, TAU, 9)[:-1]]]
M['shmoon'] = emblem(metal(A(.70, .76, .88), rust=0, rough=.13, wear=.2, dirt=.2, dent=.15), lambda x, y: moonE(x, y, .16), A(.35, .62, 1.), glow=.55)
@weapon('s_tower', .55, 0, .42, shield=1)
def _():
    n = 11; rows = [[(math.sin(a)*.30*(1 if y > -.25 else 1-.45*((-.25-y)/.30)**1.5), y+(.05*math.cos(a*2.4) if y > .5 else 0), math.cos(a)*.16-.07) for a in np.linspace(-1.15, 1.15, n)] for y in (-.55, -.48, -.38, -.25, 0, .25, .45, .55)]; f = G(rows, 'shtow', sharp=40); bk = G([[A(*q)-A(0, 0, .018) for q in r] for r in rows], 'wood', sharp=40, flip=True); ed = np.array([rows[0][k] for k in range(n)]+[r[-1] for r in rows[1:]]+[rows[-1][k] for k in range(n-2, -1, -1)]+[r[0] for r in rows[-2:0:-1]])-A(0, 0, .009); return [f, bk, tube(np.vstack([ed, ed[:1]]), .015, 6, caps=False, up=(0, 0, 1), mat='gold', wt=R1), tb([(0, .14, .03), (0, 0, .0), (0, -.14, .03)], .014, 'leather', 6, n=6)]
M['shtow'] = emblem(enamel(trim='vine', trimw=.035), lambda x, y: sunE(x, y-.08, .15, 20), g)
@weapon('s_wood', .30, 0, .30, shield=1)
def _(): return [plate_(.30, .03, 'shwood', 'iron', n=20, m=5), move([lt([(.0, .045), (.045, .032), (.066, .006), (.074, -.006)][::-1], 'iron', 0, 14)], rot((1, 0, 0), math.pi/2), (0, 0, .03))]
def _pl(c): wood((.12, .075, .04))(c); q = np.abs(((c.P[:, 0]/.085+.5) % 1)-.5)*.085; k = ss(.004, .0015, q); n = fbm(c.P*A(1, .08, 1), 60, 4, 2); c.alb = c.alb*(.55+.8*n)[:, None]*(1-.8*k)[:, None]; c.h = c.h-k*.004+(n-.5)*.002; r = ss(.03, .0, np.abs(np.hypot(c.P[:, 0], c.P[:, 1])-.17)-.028); c.alb = lerp(c.alb, A(.19, .03, .022)*(.6+.7*n)[:, None], (r*.75*(n > .38))[:, None])
M['shwood'] = _pl
@weapon('s_kite', .48, 0, .36, shield=1)
def _():
    pg = np.array([(-.235, .30), (-.10, .325), (0, .345), (.10, .325), (.235, .30), (.245, .10), (.215, -.10), (.15, -.29), (.07, -.42), (0, -.50), (-.07, -.42), (-.15, -.29), (-.215, -.10), (-.245, .10)])
    def o(a):
        d = A(math.sin(a), math.cos(a)); best = .3
        for i in range(len(pg)):
            p, q = pg[i], pg[(i+1) % len(pg)]; e = q-p; den = d[0]*e[1]-d[1]*e[0]
            if abs(den) > 1e-9: t = (p[0]*e[1]-p[1]*e[0])/den; u = (p[0]*d[1]-p[1]*d[0])/den; best = t if t > 0 and -1e-6 <= u <= 1+1e-6 else best
        return best
    return [plate_(1., .07, 'shkite', 'iron', n=30, m=6, fn=o)]
M['shkite'] = emblem(metal(A(.20, .19, .19), rust=.35, rough=.45, wear=.9, paint=(.13, .018, .018)), lambda x, y: sunE(x, y+.02, .13, 16), A(.70, .50, .24))

DEN = dict(icehammer=.30, club=.36, icesword=.55, s_tower=.55, s_kite=.62, s_wood=.55, s_sun=.85, s_moon=.75, trident=.6, hspear=.6, halberd=.7, glaive=.75, cultstaff=.6, rusty=.9, arrow=.8, sunhalberd=.8, iceaxe=.8, hammer=.8, scythe=.85)
def main(out, prev=None, res=2048):
    import time; t0 = time.time(); allp = []; ix = {}
    for n, (ps, mt) in W.items():
        ix[n] = ps; allp += ps
        for p in ps: p.dens = DEN.get(n, 1.35)*(.75 if p.mat in ('wood', 'dwood', 'leather', 'black', 'white', 'red', 'blue') else 1)
    a = Atlas(allp, res, 'arms', .06, 24, 1024); a.paint(M); kb = a.save(out, (86, 86, 80)); d = {}
    for n, (ps, mt) in W.items(): a.parts = ps; V, I = a.mesh(); d[n] = dict(meta=mt, lo_=V[:, :3].min(0).round(3).tolist(), hi_=V[:, :3].max(0).round(3).tolist(), h=1, **bmesh_json(V, I, False))
    json.dump(d, open(f'{out}/arms.json', 'w'), separators=(',', ':')); print(f'arms: {len(W)} pieces, {sum(len(p.f) for p in allp)} faces, atlas {a.mpt*1000:.2f} mm/px, webp {kb} KB, mesh {os.path.getsize(out+"/arms.json")//1024} KB, {time.time()-t0:.0f}s')
    if prev: Image.fromarray(a.C[..., :3]).save(prev)
if __name__ == '__main__': main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None, int(sys.argv[3]) if len(sys.argv) > 3 else 2048)
