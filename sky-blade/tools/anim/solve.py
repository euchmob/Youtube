"""Attack animation workshop. A clip is a list of key poses (hips, chest, where the weapon hand is, where the blade points, feet planted in the world);
between them everything follows monotone splines, then arms and legs are solved with IK, the edge of the blade is turned into its own movement, and the result is
written as local rotations of the 22 animated bones plus root motion."""
import numpy as np, math, json, sys
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d
from clips import local, pack
from gltf import qmul, qinv, qrot, qn, mat2q, slerp
A = lambda *a: np.array(a, float); D = math.pi/180
HD = dict(pelvis=(0, .9491, -.043), spine_01=(0, 1.072, -.0069), spine_02=(0, 1.1778, .0039), spine_03=(0, 1.3109, .0069), neck=(0, 1.5205, -.0414), Head=(0, 1.5998, -.0174), clav_l=(.0314, 1.4953, .0335), upper_l=(.212, 1.4555, -.0654), lower_l=(.463, 1.4555, -.073), hand_l=(.7065, 1.4555, -.0654), thigh_l=(.1143, .9712, -.036), calf_l=(.1143, .5424, -.0361), foot_l=(.1143, .0865, -.0875), ball_l=(.1143, .0152, .0547)); HD = {k: A(*v) for k, v in HD.items()}
for k in list(HD):
    if k.endswith('_l'): HD[k[:-1]+'r'] = HD[k]*A(-1, 1, 1)
U1 = .2511; U2 = .2436; L1 = .4288; L2 = .4588; GR = A(-.095, -.035, 0); GL = A(.095, -.035, 0); nrm = lambda v: v/max(np.linalg.norm(v), 1e-9); ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def rx(a): c, s = math.cos(a*D), math.sin(a*D); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = math.cos(a*D), math.sin(a*D); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = math.cos(a*D), math.sin(a*D); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
E3 = lambda y, p, r: ry(y)@rx(p)@rz(r); dirv = lambda az, el: A(math.cos(el*D)*math.sin(az*D), math.sin(el*D), math.cos(el*D)*math.cos(az*D)); col = lambda x, y, z: np.stack([x, y, z], 1)
def slm(a, b, t): qa, qb = mat2q(a), mat2q(b); q = slerp(qa[None], qb[None], np.array([t]))[0] if True else qa; return q2m(q)
def q2m(q): x, y, z, w = q; return np.array([[1-2*(y*y+z*z), 2*(x*y-w*z), 2*(x*z+w*y)], [2*(x*y+w*z), 1-2*(x*x+z*z), 2*(y*z-w*x)], [2*(x*z-w*y), 2*(y*z+w*x), 1-2*(x*x+y*y)]])
def axang(ax, a): x, y, z = nrm(ax); c, s = math.cos(a), math.sin(a); C = 1-c; return np.array([[c+x*x*C, x*y*C-z*s, x*z*C+y*s], [y*x*C+z*s, c+y*y*C, y*z*C-x*s], [z*x*C-y*s, z*y*C+x*s, c+z*z*C]])
CH = dict(h=3, p=3, c=3, k=3, r=3, w=2, l=3, wl=2, lw=1, lg=1, Y=1, R=2, ep=3, el=3, he=1, ro=1, br=1) # splined channels
DEF = dict(h=(0, -.05, 0), p=(0, 0, 0), c=(0, 4, 0), k=(0, 0, 0), r=(-22, -36, .46), w=(-10, 35), l=(35, -48, .42), wl=(10, 35), lw=0, lg=-.2, Y=0, R=(0, 0), ep=(-.62, -.72, -.30), el=(.62, -.72, -.30), he=0, ro=0, br=0, a=(.13, .12, 8, 0), b=(-.15, -.14, -28, 0))
CLIPS = {}
def clip(name, dur, keys, base=None, tip=1.1, two=False, dual=False, free=False, loop=False, look=.75, edge=1., smooth=.8, bow=False, **ev): CLIPS[name] = dict(name=name, dur=dur, keys=keys, base=base or {}, tip=tip, two=two, dual=dual, free=free, loop=loop, look=look, edge=edge, smooth=smooth, bow=bow, ev=ev)
def channels(c, T):
    st = {**DEF, **c['base']}; st['lw'] = c['base'].get('lw', 1 if c['two'] else 0); tk = []; vals = {k: [] for k in list(CH)+['a', 'b']}
    for t, d in c['keys']:
        st = {**st, **d}; tk.append(t); [vals[k].append(np.atleast_1d(A(*np.atleast_1d(st[k])))) for k in vals]
    tk = np.array(tk, float); o = {}
    if tk[0] > 0: tk = np.concatenate([[0], tk]); [v.insert(0, v[0]) for v in vals.values()]
    if tk[-1] < c['dur']-1e-6: tk = np.concatenate([tk, [c['dur']]]); [v.append(v[-1]) for v in vals.values()]
    for k in CH:
        V = np.array(vals[k]); per = c['loop']; o[k] = np.stack([PchipInterpolator(tk, V[:, j])(T) if len(tk) > 1 else np.full(len(T), V[0, j]) for j in range(V.shape[1])], 1)
    for k in 'ab': # feet: planted, or stepping in an arc
        V = np.array(vals[k]); X = np.zeros((len(T), 5)); 
        for i, t in enumerate(T):
            j = int(np.clip(np.searchsorted(tk, t, 'right')-1, 0, len(tk)-2)); u = np.clip((t-tk[j])/(tk[j+1]-tk[j]), 0, 1); d = math.hypot(*(V[j+1, :2]-V[j, :2])); turn = abs(V[j+1, 2]-V[j, 2]); e = ss(0, 1, u) if d < .03 else ss(.04, .96, u); X[i, :4] = V[j]*(1-e)+V[j+1]*e; X[i, 4] = math.sin(math.pi*e)*(min(.20, .05+.16*d) if d > .06 else 0)
        o[k] = X
    return o
def arm(S, G, Rh, gr, pole, sd): # two bones to the wrist; returns rotations of upper and lower arm and the wrist reached
    W = G-Rh@gr; v = W-S; d = np.linalg.norm(v); d2 = min(max(d, .12), (U1+U2)*.9985); v = v/max(d, 1e-9); ca = np.clip((U1*U1+d2*d2-U2*U2)/(2*U1*d2), -1, 1); pl = pole-v*(pole@v); pl = nrm(pl); E = S+v*(U1*ca)+pl*(U1*math.sqrt(1-ca*ca)); W = S+v*d2; u = nrm(E-S); f = nrm(W-E); n = np.cross(u, f); n = nrm(n) if np.linalg.norm(n) > .02 else nrm(np.cross(pl, v))*(1 if True else -1)
    if sd < 0: X = -u; Y = n; Ru = col(X, nrm(Y-X*(Y@X)), np.cross(X, nrm(Y-X*(Y@X)))); X = -f; Y = nrm(n-X*(n@X)); Rl = col(X, Y, np.cross(X, Y))
    else: X = u; Y = -n; Y = nrm(Y-X*(Y@X)); Ru = col(X, Y, np.cross(X, Y)); X = f; Y = nrm(-n-X*(-n@X)); Rl = col(X, Y, np.cross(X, Y))
    # share the roll of the hand with the forearm and a little with the upper arm
    rel = Rl.T@Rh; tw = 2*math.atan2(mat2q(rel)[0], mat2q(rel)[3]); tw = (tw+math.pi) % (2*math.pi)-math.pi; Rl = Rl@rx(tw*.72/D); Ru = Ru@rx(np.clip(tw, -1.2, 1.2)*.18/D); return Ru, Rl, W, E
def solve(c, fps=60):
    n = max(3, int(round(c['dur']*fps))+1); T = np.linspace(0, c['dur'], n); o = channels(c, T); dt = T[1]-T[0]; B = 22; Q = np.zeros((n, B, 4)); H = np.zeros((n, 3)); G = np.zeros((n, 3)); bl = np.zeros((n, 3)); Gl = np.zeros((n, 3)); bll = np.zeros((n, 3)); F = []
    for i in range(n): # torso first
        g = {k: v[i] for k, v in o.items()}; Rp = E3(*g['p']); Rc = E3(*g['c']); P0 = HD['pelvis']+g['h']; s1 = slm(Rp, Rc, .36); s2 = slm(Rp, Rc, .70); p1 = P0+Rp@(HD['spine_01']-HD['pelvis']); p2 = p1+s1@(HD['spine_02']-HD['spine_01']); p3 = p2+s2@(HD['spine_03']-HD['spine_02']); C = p3+Rc@A(0, .10, .0); r = g['r']; G[i] = C+dirv(r[0], r[1])*r[2]; bl[i] = dirv(*g['w']); l = g['l']; Gl[i] = C+dirv(l[0], l[1])*l[2]; bll[i] = dirv(*g['wl']); F.append((g, Rp, Rc, P0, s1, s2, p1, p2, p3, C))
    def edges(G, b, sgn): # where the cutting edge should look
        w = A(o['R'][:, 0], 0*o['R'][:, 0], o['R'][:, 1]) if False else np.stack([o['R'][:, 0], np.zeros(n), o['R'][:, 1]], 1); tip = np.stack([ry(o['Y'][i, 0])@(G[i]+b[i]*c['tip']) for i in range(n)])+w; v = np.gradient(tip, dt, axis=0); v = np.stack([ry(-o['Y'][i, 0])@v[i] for i in range(n)]); v = gaussian_filter1d(v, fps*.022, axis=0, mode='nearest'); sp = np.linalg.norm(v, axis=1); e = v-b*(v*b).sum(1, keepdims=True); return e/np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-6), gaussian_filter1d(ss(1.2, 5., sp), fps*.05, mode='nearest')*c['edge']
    er, kr = edges(G, bl, 1); el, kl = edges(Gl, bll, 1); prev = {}
    for i in range(n):
        g, Rp, Rc, P0, s1, s2, p1, p2, p3, C = F[i]; Yw = ry(g['Y'][0]); lk = E3(g['k'][0], g['k'][1], g['k'][2]); Rhd = slm(Rc, lk, c['look']); Rn = slm(Rc, Rhd, .45); R = [None]*22; R[0], R[1], R[2], R[3], R[4], R[5] = Rp, s1, s2, Rc, Rn, Rhd; ctr = {}
        for sd, nm, ix in ((1, 'l', 6), (-1, 'r', 10)):
            isr = sd < 0; gp = G[i] if isr else Gl[i]; b = bl[i] if isr else bll[i]; pc = p3+Rc@(HD['clav_'+nm]-HD['spine_03']); lw = g['lw'][0]
            if not isr and lw > 0: gg = G[i]+bl[i]*g['lg'][0]; gp = gp*(1-lw)+gg*lw; b = nrm(b*(1-lw)+bl[i]*lw)
            S0 = pc+Rc@(HD['upper_'+nm]-HD['clav_'+nm]); q = Rc.T@(gp-S0); q = q/max(np.linalg.norm(q), 1e-6); up = np.clip(q[1], -.3, 1)*24; fw = np.clip(q[2]-(-sd*q[0])*.15, -.7, 1)*17+np.clip(-sd*q[0], 0, 1)*10; Rcl = Rc@(rz(sd*up)@ry(-sd*fw)); S = pc+Rcl@(HD['upper_'+nm]-HD['clav_'+nm]); nat = gp-S; nat = nat-b*(nat@b); nat = nrm(nat) if np.linalg.norm(nat) > .04 else prev.get(nm, A(0, 0, 1))
            if isr or c['dual']: e0 = er[i] if isr else el[i]; k = kr[i] if isr else kl[i]
            else: e0, k = nat, 0
            if (isr and c['free']): k = 0
            a0 = nat; an = math.atan2(np.cross(a0, e0)@b, a0@e0); an = np.clip(an, -2.3, 2.3); pa = prev.get('a'+nm, 0.); an = an*k+(g['ro'][0]*D if isr else 0); an = an if i == 0 else pa+np.clip(an-pa, -.32, .32); prev['a'+nm] = an; e = axang(b, an)@a0; e = nrm(e-b*(e@b)); prev[nm] = a0
            X = -e if isr else e; Rh = col(X, np.cross(b, X), b); free = (isr and c['free']) or (not isr and not c['dual'] and lw < 1)
            hi = ss(.05, .75, (Rc.T@(gp-S))[1]/.5); pole = g['ep'] if isr else g['el']; pole = pole*(1-hi)+A(-.9 if isr else .9, .12, .30)*hi; pole = Rc@pole
            if free: # a hand that holds nothing follows its forearm, palm in
                Ru, Rl, W, E = arm(S, gp, np.eye(3), A(0, 0, 0), pole, sd); f = nrm(W-E); X = -f if isr else f; z = A(0, .25, 1.)+f*0; z = Rc@A(sd*-.35, .75, .55); z = nrm(z-X*(z@X)); Rf = col(X, np.cross(z, X), z)@rz(sd*-8); fr = 1 if isr else 1-lw; Rh = slm(Rh, Rf, fr) if fr < 1 else Rf; gp = gp if fr == 1 else gp
                Ru, Rl, W, E = arm(S, gp, Rh, (GR if isr else GL)*(1-fr), pole, sd)
            else: Ru, Rl, W, E = arm(S, gp, Rh, GR if isr else GL, pole, sd)
            R[ix], R[ix+1], R[ix+2], R[ix+3] = Rcl, Ru, Rl, Rh; ctr[nm] = W
        for sd, nm, ix, ft in ((1, 'l', 14, g['a']), (-1, 'r', 18, g['b'])):
            S = P0+Rp@(HD['thigh_'+nm]-HD['pelvis']); fy = ry(ft[2]); wr = ry(-g['Y'][0]) if False else np.eye(3); base = A(ft[0]-g['R'][0], ft[3]+ft[4], ft[1]-g['R'][1]); ball = base+fy@A(0, .0152, .10); an0 = fy@A(0, .0713, -.1422); lim = (L1+L2)*.992; ph = g['he'][0] if False else 0
            for ph in np.arange(0, 71, 2.5): # raise the heel until the leg reaches
                ank = ball+fy@(rx(ph)@A(0, .0713, -.1422))
                if np.linalg.norm(ank-S) <= lim: break
            v = ank-S; d = min(np.linalg.norm(v), lim); v = nrm(v); ca = np.clip((L1*L1+d*d-L2*L2)/(2*L1*d), -1, 1); pl = nrm(Rp@A(sd*.12, 0, 1))*.45+fy@A(sd*.08, 0, 1)*.55; pl = nrm(pl-v*(pl@v)); K = S+v*(L1*ca)+pl*(L1*math.sqrt(1-ca*ca)); ank = S+v*d; t1 = nrm(K-S); t2 = nrm(ank-K)
            def leg(dv): Y = -dv; Z = nrm(pl-Y*(pl@Y)); return col(np.cross(Y, Z), Y, Z)
            air = ss(.02, .10, ft[4]); R[ix], R[ix+1] = leg(t1), leg(t2); R[ix+2] = fy@rx(ph+air*22); R[ix+3] = fy@rx((ph+air*22)*air*.8) if ph < 1 and air < .01 else fy@rx(ph*.12+air*14)
        for j in range(22): Q[i, j] = mat2q(Yw@R[j])
        H[i] = Yw@(P0-A(0, 0, 0))-HD['pelvis']+(Yw@A(0, 0, 0)); prev['x'] = 0
    for i in range(1, n): s = (Q[i]*Q[i-1]).sum(-1) < 0; Q[i][s] *= -1
    if c['smooth']: Q = gaussian_filter1d(Q, c['smooth']*fps/60, axis=0, mode='nearest'); Q /= np.linalg.norm(Q, axis=-1, keepdims=True)
    return T, H, Q, o['R'], o['Y'], G, bl
def export(names=None, out=None, fps=30):
    J = {}
    for k in names or CLIPS:
        c = CLIPS[k]; T, H, Q, R, Y, G, b = solve(c); st = 60//fps; H, Q, R = H[::st], Q[::st], R[::st]; x = {}
        if np.abs(R).max() > .01: x['rm'] = [round(float(q), 3) for q in R.ravel()]
        J[k] = pack(H, local(Q), c['dur'], c['loop'], **({'ev': c['ev']} if c['ev'] else {}), **({'x': x} if x else {}))
    if out: json.dump(dict(clips=J), open(out, 'w'), separators=(',', ':'))
    return J
