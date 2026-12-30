"""Sound effects, painted by hand: noise shaped in time and frequency, ringing metal, throats, stones, fire.
usage: sfx.py <outdir> [names…]   writes one wav per sound; pack.py joins them into sprites"""
import os, subprocess, sys, tempfile
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from score import Score, Part, SR, hall, hp, lp, save, pitch
KEN = '/home/user/clintcan/3d-fighter/assets/audio/sfx/' # Kenney, CC0
R = np.random.default_rng(77); TAU = 2 * np.pi

# ---- tools
def tt(d): return np.arange(int(d * SR)) / SR
def seed(k): global R; R = np.random.default_rng(k)
def nz(n): return R.standard_normal(n)
def ad(t, a, d, p=1.): return np.clip(t / max(a, 1e-4), 0, 1) ** p * np.exp(-6.9 * np.maximum(0, t - a) / d)
def curve(t, pts): return np.interp(t, [p[0] for p in pts], [p[1] for p in pts])
def bump(u, c=.45, w=.22, sk=1.): x = (u - c) / np.where(u < c, w, w * sk); return np.exp(-x * x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def put(y, x, at=0., g=1.):
    i = int(at * SR); n = min(len(x), len(y) - i)
    if n > 0 and i >= 0: y[i:i + n] += x[:n] * g
    return y
def mix(d, *L):
    y = np.zeros(int(d * SR))
    for e in L: x, at, g = (e + (0., 1.))[:3] if isinstance(e, tuple) else (e, 0., 1.); put(y, x, at, g)
    return y
def norm(x, p=1.): return x * (p / max(1e-9, np.abs(x).max()))
def paint(d, f, win=1024, hop=256):
    """noise whose loudness at every frequency and moment is given by f(Hz, s)"""
    n = int(d * SR); m = n // hop + 5; F = np.fft.rfftfreq(win, 1 / SR)[:, None]; t = ((np.arange(m) - 2) * hop / SR)[None, :]; M = np.broadcast_to(f(np.maximum(F, 1.), t), (len(F), m)); X = M * np.exp(1j * TAU * R.random(M.shape)); w = np.hanning(win); fr = np.fft.irfft(X, axis=0) * w[:, None]; y = np.zeros(m * hop + win)
    for i in range(m): y[i * hop:i * hop + win] += fr[:, i]
    return y[2 * hop + win // 2 - hop:][:n] * win / 24
def octv(F, c, bw): return np.exp(-(np.log2(F / c) / bw) ** 2) # a hill around c, bw octaves wide
def modal(d, L):
    """[(Hz, amp, t60)] struck together"""
    t = tt(d); y = np.zeros(len(t))
    for f, a, q in L: y += a * np.sin(TAU * f * t + R.uniform(0, TAU)) * np.exp(-6.9 * t / q)
    return y
def osc(f, t, sh='sin'):
    ph = np.cumsum(np.broadcast_to(f, t.shape)) / SR
    if sh == 'sin': return np.sin(TAU * ph)
    if sh == 'saw': return 2 * (ph % 1) - 1
    if sh == 'tri': return 4 * np.abs(ph % 1 - .5) - 1
def drop(d, f0, f1, k=18, dec=None): t = tt(d); return osc(f1 + (f0 - f1) * np.exp(-t * k), t) * ad(t, .002, dec or d)
def grains(d, times, make):
    y = np.zeros(int(d * SR) + SR)
    for a in times: g = make(a); put(y, g, a)
    return y[:int(d * SR)]
def scatter(d, rate): # moments of a changing density; rate(t) per second
    t = tt(d); r = rate(t) / SR; return np.nonzero(R.random(len(t)) < r)[0] / SR
def click(f, dec=.006, a=1., bw=.5): n = int(dec * 6 * SR); t = np.arange(n) / SR; return a * bp(nz(n), f * (1 - bw * .5), min(f * (1 + bw), 20000)) * np.exp(-t / dec)
def ken(n, rate=1.): # one of Kenney's recordings
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{KEN}{n}.ogg', '-f', 'f32le', '-ac', '1', '-ar', str(int(SR / rate)), '-'], capture_output=True, check=True); x = np.frombuffer(r.stdout, '<f4').astype(float); return norm(x)
def sf(d, notes, warm=0): # notes from the sampled orchestra: (program, bank, start, length, pitch, velocity)
    S = Score(60, d, 3, tail=0); P = {}
    for pr, bk, t, l, p, v in notes:
        k = (pr, bk)
        if k not in P: P[k] = Part(S, 'x', pr, bk, 110, 64, vh=2, hum=.004, drum=bk == 128, expr=bk == 17); P[k].cc.append((0, 2, 118)) if bk == 17 else 0
        P[k].note(t, l, p, v)
    x = S.play(S.parts).mean(1); return x.astype(float)
_h = {}
def room(x, rt=1.2, m=.25, d=None, dark=1.):
    k = (rt, dark)
    if k not in _h: _h[k] = hall(rt, pre=.012, seed=9, dark=dark, size=min(1, rt / 2)).mean(1); _h[k] /= np.sqrt((_h[k] ** 2).sum())
    n = int((d or len(x) / SR + rt * .6) * SR); y = np.zeros(n); q = fftconvolve(x, _h[k])[:n]; y[:min(n, len(x))] = x[:n]; y[:len(q)] += q * m * 1.6; return y
def sat(x, k=2.): return np.tanh(x * k) / np.tanh(k)

# ---- materials
def whoosh(d, lo, hi, c=.45, w=.2, bw=.9, sk=1.3, tone=0., air=.35):
    def f(F, t): u = t / d; v = bump(u, c, w, sk); fc = lo + (hi - lo) * v; return (octv(F, fc, bw) + air * octv(F, fc * 2.6, 1.3)) * v ** 1.7 * (F / 400) ** -.15
    y = paint(d, f)
    if tone: t = tt(d); v = bump(t / d, c, w, sk); y += tone * bp(nz(len(t)), 300, 9000) * 0 + tone * osc((lo + (hi - lo) * v) * 1.4 + 40 * np.sin(TAU * 31 * t), t) * v ** 3 * np.abs(y).max() * .5
    return y
def steel(d, base=1., bright=1., t=1.2, k=26, lo=1300, hi=9500): # a struck blade: beam modes in beating pairs and a cloud of short high ones
    L = []
    for i, f in enumerate([523, 1440, 2822, 4660, 6950, 9700]):
        for q in (1, 1 + R.uniform(.001, .004)): L.append((f * base * q, [.35, .8, 1., .8, .45, .25][i] * (bright if i > 1 else 1), t * [1.1, 1., .8, .55, .4, .28][i]))
    for _ in range(k): f = np.exp(R.uniform(np.log(lo), np.log(hi))) * base; L.append((f, R.uniform(.1, .5) * bright, t * R.uniform(.05, .35)))
    y = modal(d, L); n = int(.012 * SR); y[:n] += nz(n) * np.exp(-np.arange(n) / SR / .003) * 3.; return y / 5
def thud(d=.4, f0=130, f1=48, n=.6, cut=380, k=22): t = tt(d); return osc(f1 + (f0 - f1) * np.exp(-t * k), t) * ad(t, .002, d) + n * lp(nz(len(t)), cut) * np.exp(-t * 34) * 4
def rubble(d, rate, size=1., dec=.02): return grains(d, scatter(d, rate), lambda a: click(R.uniform(260, 2400) / size, dec * R.uniform(.4, 1.6), R.uniform(.15, 1.) ** 2, .7))
def cloth(d, c=.4, w=.25, f=2600, g=1.): t = tt(d); y = paint(d, lambda F, q: octv(F, f, 1.1) * bump(q / d, c, w, 1.4)); m = 1 + .8 * lp(nz(len(t)), 28) * 40 / 3; return y * np.clip(m, .15, 2.2) * g
def flame(d, f, bright=.25, flut=11, crack=14, e=None):
    t = tt(d); m = 1 + .55 * norm(lp(nz(len(t)), flut)); y = paint(d, lambda F, q: (F / 110) ** -.55 * octv(F, 330, 2.1) + bright * octv(F, 2600, 1.2)) * m; y = y / 6 + grains(d, scatter(d, lambda q: 0 * q + crack), lambda a: click(R.uniform(900, 5200), .002 + R.random() ** 3 * .012, R.random() ** 2 * 3)); return y * f(t)
def shimmer(d, notes, dens=26, dec=.7, g=1., up=0., env_=None): # grains of glass on a chord
    y = np.zeros(int(d * SR) + SR * 3); N = int(dens * d)
    for i in range(N):
        a = d * R.random() ** 1.1 * .86; p = R.choice(notes) + 12 * R.choice([0, 0, 1, 1, 2]) + up * a; f = 440 * 2 ** ((p - 69) / 12) * (1 + R.normal(0, .0015)); q = dec * R.uniform(.4, 1.2); t = tt(q); s = (np.sin(TAU * f * t) + .3 * np.sin(TAU * f * 2.756 * t) * np.exp(-t * 18) + .12 * np.sin(TAU * f * 5.4 * t) * np.exp(-t * 30)) * ad(t, .003, q) * R.uniform(.2, 1.) * (700 / f) ** .4; put(y, s, a, g * (env_(a / d) if env_ else 1))
    return y[:int(d * SR)] * .2
def swellc(d, notes, a=.3, vib=5., br=1.): # a warm bowed-glass chord
    t = tt(d); y = np.zeros(len(t))
    for p in notes:
        f = 440 * 2 ** ((p - 69) / 12)
        for k in range(3): dt = 1 + R.normal(0, .003); w = TAU * f * dt * t + .006 * f / 100 * np.sin(TAU * vib * t + R.uniform(0, 6)); y += np.sin(w + R.uniform(0, 6)) + .3 * br * np.sin(2 * w) + .12 * br * np.sin(3 * w)
    u = t / d; return y / (3 * len(notes)) * np.clip(u / a, 0, 1) ** 1.4 * np.clip((1 - u) / (1 - a), 0, 1) ** 1.6
def throat(d, f0, form, rough=.5, breath=.2, jit=.02, sub=.4, tilt=1.2):
    """a creature's voice: f0(t) in Hz; form(t) -> list of (Hz, octaves, gain)"""
    t = tt(d); j = lp(nz(len(t)), 45) * 30; f = f0(t) * (1 + jit * j); ph = np.cumsum(f) / SR; cyc = np.floor(ph).astype(int); am = 1 + rough * (R.random(cyc.max() + 3)[cyc] * 2 - 1); su = 1 + sub * np.sin(np.pi * ph * 1.0 + np.sin(TAU * 1.7 * t)); x = 0
    for h in range(1, 60):
        if f.max() * h > 15000: break
        x = x + np.sin(TAU * ph * h + h * h * .13) / h ** tilt
    x = x * am * su + breath * nz(len(t)) * (.6 + .4 * np.sin(TAU * ph)) * 2.2; win, hop = 2048, 512; w = np.hanning(win); X = np.concatenate([np.zeros(win // 2), x, np.zeros(win)]); m = (len(X) - win) // hop; F = np.maximum(1, np.fft.rfftfreq(win, 1 / SR)); y = np.zeros(len(X))
    for i in range(m):
        q = form(min(d, i * hop / SR)); H = .02 + sum(g * octv(F, c, b) for c, b, g in q); y[i * hop:i * hop + win] += np.fft.irfft(np.fft.rfft(X[i * hop:i * hop + win] * w) * H) * w / 1.5
    return y[win // 2:][:len(t)]
def elec(d, e, rate=170, lo=1800):
    t = tt(d); y = np.zeros(len(t) + SR // 4)
    for a in scatter(d, lambda q: rate * e(q) ** .7): n = int(R.uniform(.001, .012) * SR); s = nz(n) * np.exp(-np.arange(n) / n * 4); put(y, s, a, R.random() ** 2 * 2)
    y = y[:len(t)]; return hp(y, lo) * .9 + lp(y, 700) * .7 + .25 * osc(100 + 8 * np.sin(TAU * 7 * t), t, 'saw') * e(t) * (R.random(len(t) // 400 + 2)[np.arange(len(t)) // 400] > .4)
def crackboom(d, dec=1.6):
    t = tt(d); y = np.zeros(len(t))
    for a, g in ((0, 1), (.018, .7), (.05, .9), (.085, .5), (.16, .55), (.24, .35)): q = tt(.22); put(y, hp(nz(len(q)), 500) * np.exp(-q * 42), a, g)
    r = lp(nz(len(t)), 130, 3) * 7 * np.clip(1 + 1.1 * lp(nz(len(t)), 5) * 45, .1, 3) * ad(t, .05, dec * 1.7); return y * .55 + r * .9
def explo(d=1.6, size=1., deb=1.):
    t = tt(d); y = paint(d, lambda F, q: 1 / (1 + (F / (260 + 5200 * np.exp(-np.maximum(q, 0) * 9 / size))) ** 2.2) * np.where(q < 0, 0, np.exp(-np.maximum(q, 0) * 4.2 / size)), 512, 128); y = norm(y) + .95 * osc(34 / size ** .5 + 90 * np.exp(-t * 13), t) * ad(t, .004, 1.1 * size) ; y[:200] += nz(200) * .8; y = sat(y, 1.6); return y * .9 + rubble(d, lambda q: 90 * deb * np.exp(-((q - .28) / .3) ** 2), 1.3) * .45
def ice(d, n=26, up=1, lo=1900, hi=7800, sp=1.):
    y = np.zeros(int(d * SR) + SR)
    for i in range(n): a = d * .62 * R.random() ** sp; u = a / d; f = np.exp(R.uniform(np.log(lo), np.log(hi))) * (1 + up * u * .6); put(y, modal(.35, [(f, 1, .16), (f * 1.51, .6, .11), (f * 2.33, .4, .07), (f * 3.1, .2, .05)]) , a, R.uniform(.15, .8)); put(y, click(R.uniform(3000, 9000), .002, 1.2), a, R.random())
    return y[:int(d * SR)] * .5
def creak(d, f=lambda t: 60 + 0 * t, body=(420, 900, 1700)):
    t = tt(d); ph = np.cumsum(f(t) * (1 + .25 * lp(nz(len(t)), 9) * 50)) / SR; i = np.nonzero(np.diff(np.floor(ph)))[0]; y = np.zeros(len(t) + SR); q = modal(.06, [(b * R.uniform(.96, 1.04), 1 / (k + 1), .05) for k, b in enumerate(body)])
    for a in i: put(y, q, a / SR, R.uniform(.4, 1.))
    return y[:len(t)]

# ---- the sounds: name -> (function, loudness in dB, variants)
D = {}
def snd(db=-18, n=1, st=False):
    def w(f): D[f.__name__.strip('_')] = (f, db, n, st); return f
    return w
CH = [62, 66, 69, 73, 76]; MN = [62, 65, 69, 72, 76] # the light's chord and the night's

@snd(-27)
def ui(i): t = tt(.16); return mix(.16, (ken('select_001', .8)[:int(.1 * SR)], 0, .25), (modal(.16, [(1180, .5, .07), (2360, .18, .04)]), 0, .5), (click(3000, .002), 0, .15))
@snd(-25)
def open(i): return room(mix(.6, (cloth(.4, .3, .22, 3400), 0, .9), (thud(.2, 160, 90, .2), .02, .25), (modal(.5, [(587, .5, .4), (880, .35, .35), (1760, .1, .2)]), .06, .22)), 1., .2, .8)
@snd(-25)
def lock(i): return mix(.3, (click(2600, .002), 0, .7), (modal(.3, [(1760, .6, .16), (2640, .3, .1), (5280, .1, .05)]), .004, .5), (click(1500, .003), .045, .4))
@snd(-24)
def deny(i): return mix(.34, (modal(.2, [(233, 1, .13), (466, .3, .06)]) + thud(.2, 150, 100, .2) * .3, 0, .8), (modal(.2, [(196, 1, .15), (392, .3, .06)]) + thud(.2, 130, 80, .2) * .3, .1, .9))
@snd(-22)
def pickup(i): return room(mix(.8, (modal(.7, [(880, .6, .45), (1760, .2, .3), (2640, .08, .2)]), 0, .7), (modal(.7, [(1318.5, .6, .5), (2637, .2, .3), (3955, .08, .2)]), .075, .8), (shimmer(.5, [81, 88], 22, .3), .06, .5)), 1.4, .3, 1.1)
@snd(-20)
def buy(i): return room(mix(.8, *[(modal(.3, [(f, 1, .2), (f * 1.62, .7, .14), (f * 2.41, .5, .1), (f * 3.3, .3, .07)]), a, g) for f, a, g in ((2350, 0, .6), (2790, .05, .8), (2100, .1, .5), (3140, .13, .7), (2640, .21, .5), (3520, .24, .4))], (thud(.2, 180, 90, .4), 0, .3)), 1., .2, 1.)
@snd(-19)
def clink(i): return room(mix(1., (modal(1., [(1130, .4, .5), (2874, 1, .9), (2886, .6, .8), (4410, .8, .7), (5920, .6, .5), (7730, .35, .3), (9900, .2, .2)]), 0, .5), (thud(.12, 240, 120, .7), 0, .7), (click(4200, .002), 0, 1.)), 1.1, .22, 1.2)
@snd(-17)
def forge(i): h = clink(0); return room(mix(1.9, (h, 0, .7), (h, .24, .85), (h, .48, 1.), (paint(.9, lambda F, q: octv(F, 6200, .8) * np.exp(-np.maximum(q, 0) * 4.5) * (q >= 0)), .49, .16), (shimmer(1.2, [74, 78, 81, 86], 26, .6), .5, 1.1), (thud(.4, 120, 60), .48, .5)), 1.6, .25, 2.3)
@snd(-24)
def sparks(i): return room(shimmer(1., [74, 78, 81, 85, 88], 40, .35, up=5) * 1., 1.5, .35, 1.4)
@snd(-19)
def perfect(i): return room(mix(1., (modal(1., [(1174.7, .6, .8), (2349, .5, .7), (3520, .4, .5), (4698, .25, .3)]), 0, .8), (steel(.7, 1.2, .8, .5), 0, .3), (thud(.25, 200, 70), 0, .4)), 1.6, .35, 1.4)
@snd(-21)
def mana(i): return room(mix(1., (swellc(.9, [74, 81, 85], .35), 0, .5), (shimmer(.9, [74, 76, 81, 85], 34, .4, up=7), 0, 1.), (paint(.8, lambda F, q: octv(F, 700 + 1900 * np.clip(q / .8, 0, 1), .5) * bump(q / .8, .5, .3)), 0, .12)), 1.6, .3, 1.4)
@snd(-19)
def heal(i): return room(mix(1.1, (swellc(1.05, [62, 69, 74, 78], .3), 0, .8), (shimmer(.9, [74, 78, 81], 24, .5, up=4), .05, .8), (paint(.35, lambda F, q: octv(F, 520, .7) * bump(q / .35, .3, .2)), 0, .3), (modal(.25, [(420, 1, .06), (690, .6, .05)]), .02, .25), (modal(.25, [(500, 1, .06), (760, .6, .05)]), .12, .22)), 1.6, .3, 1.5)
@snd(-24)
def spark(i): return mix(.24, (click(5200, .003), 0, .8), (modal(.2, [(3200, .6, .08), (4900, .4, .05)]), 0, .5), (elec(.12, lambda q: np.exp(-q * 20), 240), 0, .4))
@snd(-18, 2)
def chest(i): return room(mix(1.7, (creak(.75, lambda t: 34 + 40 * t, (330, 760, 1500)), .12, .8), (modal(.2, [(900, 1, .05), (2300, .7, .04), (3900, .4, .03)]) + thud(.2, 200, 90) * .6, 0, .8), (thud(.35, 120, 60, .7), .82, .7), (shimmer(1., [74, 78, 81, 86], 26, .6), .75, 1.1), (swellc(1., [62, 69, 74], .4), .7, .5)), 1.4, .25, 2.1)

# feet, hooves, cloth
@snd(-27, 4)
def step(i): seed(100 + i); return mix(.24, (thud(.12, 105 + 8 * i, 62, .7, 300), 0, .7), (paint(.2, lambda F, q: octv(F, 2100 + 260 * i, 1.) * (bump(q / .2, .12, .1, 2.2) + .55 * bump(q / .2, .5, .14))), .004, .24), (grains(.2, scatter(.2, lambda q: 160 * np.exp(-q * 14)), lambda a: click(R.uniform(1500, 5200), .0015, R.random() ** 2)), .005, .5))
@snd(-25, 4)
def stepS(i): seed(140 + i); return room(mix(.24, (modal(.12, [(310 + 30 * i, 1, .05), (740, .5, .03), (1650 + 90 * i, .35, .02)]), 0, .5), (click(1800 + 200 * i, .004), 0, .9), (thud(.1, 150, 85, .5, 500), 0, .7), (paint(.14, lambda F, q: octv(F, 3600, .8) * bump(q / .14, .5, .25)), .04, .09), (click(2600, .003), .055 + .008 * i, .3)), .7, .2, .45)
@snd(-24, 4)
def stepN(i): seed(180 + i); f = lambda a: click(R.uniform(900, 4200), .003 + .004 * R.random(), R.random()); return mix(.36, (grains(.34, scatter(.34, lambda q: 900 * (bump(q / .34, .16, .13, 1.6) + .7 * bump(q / .34, .6, .13))), f), 0, .55), (paint(.34, lambda F, q: octv(F, 1500 + 90 * i, .9) * (bump(q / .34, .16, .12, 1.7) + .6 * bump(q / .34, .62, .12))), 0, .3), (thud(.12, 95, 58, .5, 260), 0, .55))
@snd(-26, 3)
def stepA(i): seed(220 + i); return mix(.28, (thud(.14, 98, 55, .9, 320), 0, .8), (paint(.26, lambda F, q: octv(F, 1300 + 200 * i, 1.2) * bump(q / .26, .2, .15, 2.4)), 0, .28), (grains(.24, scatter(.24, lambda q: 90 * np.exp(-q * 9)), lambda a: click(R.uniform(700, 2600), .004, R.random() ** 2)), .01, .5))
@snd(-20)
def roll(i): return mix(.62, (cloth(.55, .35, .25, 1900), 0, .8), (thud(.18, 95, 55, .9, 260), .1, .8), (thud(.16, 85, 50, .8, 240), .27, .55), (paint(.5, lambda F, q: octv(F, 700, 1.1) * bump(q / .5, .4, .25)), 0, .3), (cloth(.2, .4, .3, 3600), .34, .3))
@snd(-24)
def jump(i): return mix(.34, (cloth(.3, .3, .2, 2300), 0, .7), (whoosh(.3, 250, 900, .35, .22), 0, .35), (thud(.1, 110, 70, .6), 0, .35))
@snd(-21)
def land(i): return mix(.42, (thud(.26, 105, 46, 1., 300), 0, 1.), (cloth(.26, .22, .16, 2200), 0, .5), (grains(.3, scatter(.3, lambda q: 160 * np.exp(-q * 12)), lambda a: click(R.uniform(900, 3600), .003, R.random() ** 2)), .01, .5))
@snd(-22, 3)
def hoof(i): seed(260 + i); return mix(.26, (thud(.16, 128 + 10 * i, 62, .8, 420), 0, 1.), (modal(.1, [(520 + 40 * i, 1, .035), (1130, .5, .02)]), 0, .35), (paint(.18, lambda F, q: octv(F, 1900, 1.1) * np.exp(-np.maximum(q, 0) * 26) * (q >= 0)), .004, .22), (thud(.1, 110, 70, .6, 400), .055, .3))
@snd(-22, 2)
def splash(i): seed(300 + i); bub = lambda a: (lambda t, f: np.sin(TAU * np.cumsum(f * (1 + 2.2 * t / t[-1] * .4)) / SR) * np.sin(np.pi * t / t[-1]) ** 2)(tt(R.uniform(.012, .05)), R.uniform(420, 1500)) * R.random(); return mix(.6, (paint(.5, lambda F, q: octv(F, 1700 + 1500 * bump(q / .5, .2, .2), 1.2) * bump(q / .5, .14, .09, 4.)), 0, .5), (grains(.55, scatter(.55, lambda q: 120 * np.exp(-q * 6)), bub), .02, .5), (thud(.15, 130, 70, .5), 0, .4))
@snd(-20)
def hind(i): return room(mix(1.7, (sf(1.7, [(73, 17, .0, .5, 74, 84), (73, 17, .28, 1.1, 81, 92), (60, 17, .0, 1.2, 62, 60)]), 0, 1.2), (shimmer(1.4, [74, 78, 81, 85, 88], 40, .7), .1, 1.), (paint(1.2, lambda F, q: octv(F, 900 + 1500 * bump(q / 1.2, .5, .3), .9) * bump(q / 1.2, .4, .25)), 0, .22), (thud(.2, 130, 60), .3, .4), (thud(.2, 120, 60), .42, .4)), 2.2, .4, 2.6)
@snd(-21)
def hindjump(i): return room(mix(.9, (whoosh(.8, 260, 1300, .35, .22), 0, .6), (shimmer(.8, [74, 81, 85, 88], 30, .4, up=6), 0, 1.)), 1.4, .3, 1.2)

# steel
@snd(-21)
def draw(i): return room(mix(.95, (paint(.42, lambda F, q: (octv(F, 3000 + 4200 * np.clip(q / .4, 0, 1), .55) + .4 * octv(F, 1500 + 1300 * np.clip(q / .4, 0, 1), .4)) * np.clip(q / .3, 0, 1) ** 1.6 * (q < .38)), 0, .36), (grains(.4, scatter(.4, lambda q: 320 * np.clip(q / .3, 0, 1)), lambda a: click(R.uniform(3000, 8000), .0012, R.random())), 0, .25), (steel(.7, 1.15, .7, .75, 14), .34, .42), (whoosh(.3, 600, 2400, .4, .2), .3, .2)), 1.2, .25, 1.2)
@snd(-19, 3)
def swing(i): seed(340 + i); return mix(.42, (whoosh(.4, 380, 2100 + 320 * i, .42 + .02 * i, .17, .75, 1.4, .10), 0, 1.), (whoosh(.36, 160, 560, .42, .2, .8), 0, .5), (steel(.3, 1.35 + .08 * i, .4, .22, 8), .12, .025))
@snd(-17, 2)
def swingH(i): seed(360 + i); return mix(.66, (whoosh(.62, 150, 1050 + 160 * i, .46, .19, .85, 1.5, .08), 0, 1.), (whoosh(.6, 70, 330, .46, .22, .7), 0, .9), (cloth(.5, .5, .2, 1700), 0, .16))
@snd(-20)
def whoosh_(i): return mix(.5, (whoosh(.48, 240, 1300, .42, .2, .95), 0, 1.), (whoosh(.45, 100, 420, .4, .2), 0, .5))
@snd(-18)
def whirl(i): return mix(1.15, *[(whoosh(.42, 260, 1500 + 260 * k, .45, .2, .8, 1.3, .08), a, g) for k, (a, g) in enumerate(((0, .7), (.21, .9), (.41, 1.), (.6, .8)))], (whoosh(1.05, 90, 420, .5, .3), 0, .7))
@snd(-18)
def dash(i): return mix(.6, (whoosh(.52, 320, 2900, .26, .12, .9, 2.6), 0, .9), (whoosh(.5, 90, 460, .28, .16, .8, 2.), 0, .9), (thud(.2, 140, 60, .4), .04, .4))
@snd(-15)
def iai(i): return room(mix(1.4, (whoosh(.2, 900, 6400, .4, .13, .7, 1.6, .15), 0, .9), (whoosh(.3, 120, 700, .3, .2), 0, .6), (steel(1.2, 1.3, 1., 1.15, 18), .075, .5), (thud(.35, 190, 42, .3), .07, .8), (paint(.5, lambda F, q: octv(F, 7600, .6) * np.exp(-np.maximum(q, 0) * 9) * (q >= 0)), .08, .14)), 1.6, .32, 1.9)
@snd(-16, 3)
def hit(i): seed(380 + i); return mix(.42, (ken(f'impactPunch_medium_00{i}', 1.05), 0, .9), (thud(.2, 170, 62, .5, 700), 0, .8), (paint(.16, lambda F, q: octv(F, 3600 + 500 * i, .9) * np.exp(-np.maximum(q, 0) * 38) * (q >= 0)), 0, .5), (steel(.3, 1.1 + .1 * i, .7, .25, 10), .002, .16), (paint(.2, lambda F, q: octv(F, 900, .8) * bump(q / .2, .3, .2)), .02, .25))
@snd(-14, 2)
def hitH(i): seed(400 + i); return room(mix(.6, (ken(f'impactPunch_heavy_00{i}', .85), 0, 1.), (thud(.4, 190, 40, .8, 800), 0, 1.), (paint(.25, lambda F, q: octv(F, 2600, 1.1) * np.exp(-np.maximum(q, 0) * 24) * (q >= 0)), 0, .55), (steel(.5, .85, .8, .45, 14), .003, .22), (rubble(.35, lambda q: 90 * np.exp(-q * 11), .8), .02, .3)), .8, .16, .8)
@snd(-16)
def hitM(i): return room(mix(.7, (ken('impactPunch_medium_003', .95), 0, .7), (thud(.3, 210, 50, .4), 0, .8), (elec(.22, lambda q: np.exp(-q * 14), 260), 0, .45), (shimmer(.5, [79, 83, 86, 90], 36, .28), 0, 1.1), (modal(.5, [(1568, .5, .3), (2349, .4, .22), (3951, .2, .12)]), 0, .4)), 1.2, .25, 1.)
@snd(-12)
def crit(i): return room(mix(1.5, (ken('impactPunch_heavy_002', .7), 0, 1.), (thud(.7, 230, 34, .9, 900), 0, 1.2), (steel(1.2, .8, 1., 1.1, 26), .004, .5), (ken('impactBell_heavy_000', .8), 0, .35), (whoosh(.5, 200, 2600, .15, .1, .9, 4.), 0, .5), (rubble(.6, lambda q: 120 * np.exp(-q * 8), .7), .03, .3), (modal(1.4, [(146.8, 1, 1.2), (293.7, .5, .9), (440, .3, .8)]), 0, .3)), 1.8, .3, 2.1)
@snd(-17, 2)
def hurt(i): seed(420 + i); return mix(.44, (ken(f'impactPunch_medium_00{3 + i}', .8), 0, .9), (thud(.28, 140, 52, .8, 500), 0, 1.), (cloth(.3, .2, .12, 1700), 0, .5), (steel(.25, .8, .5, .2, 12), 0, .12))
@snd(-14)
def hurtH(i): return room(mix(.7, (ken('impactPunch_heavy_003', .7), 0, 1.), (thud(.5, 150, 38, 1., 600), 0, 1.2), (cloth(.45, .3, .2, 1500), .05, .5), (steel(.4, .7, .6, .3, 14), 0, .18), (thud(.25, 90, 46, .8), .2, .5)), .9, .15, .9)
@snd(-15, 3)
def block(i): seed(440 + i); return room(mix(.8, (steel(.75, [.92, 1.06, .8][i], 1., .6, 34), 0, .85), (ken(f'impactPlate_light_00{i}', .9), 0, .5), (thud(.18, 230, 95, .6, 900), 0, .5), (paint(.1, lambda F, q: octv(F, 6000, .8) * np.exp(-np.maximum(q, 0) * 50) * (q >= 0)), 0, .4)), 1., .2, 1.)
@snd(-16, 2)
def shield(i): seed(460 + i); return room(mix(.5, (ken(f'impactPlate_light_00{3 + i}', .62), 0, .8), (thud(.26, 170, 70, .9, 700), 0, 1.), (modal(.3, [(410 + 30 * i, 1, .12), (690, .7, .09), (1240, .5, .06)]), 0, .5)), .8, .15, .7)
@snd(-27)
def guard(i): return mix(.26, (steel(.22, 1.2, .5, .12, 8), 0, .4), (cloth(.2, .3, .2, 2600), 0, .5), (click(1300, .004), .01, .4))
@snd(-13)
def guardbreak(i): return room(mix(1.1, (steel(.9, .62, 1., .7, 40, 600, 6000), 0, .8), (ken('impactPlate_light_001', .55), 0, .7), (thud(.5, 200, 40, 1., 900), 0, 1.), (rubble(.8, lambda q: 160 * np.exp(-q * 6), .8), .03, .5), (ice(.6, 14, 0, 1500, 5000), .02, .3)), 1.2, .22, 1.4)
@snd(-12)
def parry(i): return room(mix(1.7, (steel(1.6, 1.22, 1.2, 1.5, 30), 0, .9), (modal(1.6, [(2093, .5, 1.3), (3136, .45, 1.1), (4186, .3, .8)]), 0, .35), (thud(.45, 240, 42, .5, 800), 0, .9), (click(5000, .004), 0, 1.4), (whoosh(.4, 500, 4200, .12, .08, .8, 4.), 0, .4)), 1.8, .35, 2.2)
@snd(-22)
def tell(i): return room(mix(.55, (paint(.5, lambda F, q: octv(F, 1200 + 5200 * np.clip(q / .42, 0, 1) ** 2, .28) * np.clip(q / .42, 0, 1) ** 1.6 * (q < .44)), 0, .5), (modal(.4, [(2960, .5, .3), (4435, .35, .22), (5920, .2, .15)]) , .36, .5)), 1., .25, .8)
@snd(-18)
def pull(i): return mix(.55, (paint(.4, lambda F, q: octv(F, 2100 + 2600 * np.clip(q / .35, 0, 1), .6) * bump(q / .4, .5, .25)), 0, .4), (paint(.3, lambda F, q: octv(F, 620, .8) * bump(q / .3, .3, .2)), 0, .5), (thud(.2, 120, 55, .7), .02, .6), (steel(.3, 1.2, .5, .3, 8), .2, .2))
@snd(-23)
def bowdraw(i): return mix(.75, (creak(.62, lambda t: 22 + 95 * t, (640, 1350, 2500)), .02, .8), (paint(.6, lambda F, q: octv(F, 1700, .8) * np.clip(q / .6, 0, 1) * (q < .56)), 0, .1), (click(1800, .003), 0, .3))
@snd(-17, 2)
def bowshot(i): seed(480 + i); t = tt(.35); tw = sum(np.sin(TAU * f * t + 1.5 * np.sin(TAU * f * .5 * t)) * np.exp(-t * k) for f, k in ((118 + 6 * i, 16), (236, 24), (411, 30))) * .3; return mix(.55, (tw, 0, .9), (click(1500, .004), 0, 1.), (thud(.12, 260, 110, .5), 0, .5), (whoosh(.42, 700, 3400, .2, .1, .7, 3.), .01, .45))

# throats
def beast(d, f, form, g=2.2, **k): return sat(norm(throat(d, f, form, **k)), g)
@snd(-20, 2)
def alert(i): seed(500 + i); return room(beast(.5, lambda t: curve(t, [(0, 105), (.12, 150 + 14 * i), (.5, 82)]), lambda q: [(520 + 260 * min(1, q / .15), .5, 1), (1150, .4, .5), (2500, .5, .18)], rough=.35, breath=.35, jit=.012) * ad(tt(.5), .03, .75), 1., .22, .8)
@snd(-18, 2)
def die(i): seed(520 + i); return room(mix(1.4, (beast(.95, lambda t: curve(t, [(0, 128 - 14 * i), (.15, 158 - 10 * i), (.9, 62)]), lambda q: [(640 - 260 * q, .5, 1), (1080 - 300 * q, .4, .55), (2300, .5, .15)], rough=.45, breath=.5, jit=.015) * ad(tt(.95), .03, 1.4), 0, .8), (thud(.35, 90, 45, 1.), .5, .5), (cloth(.6, .3, .25, 1600), .3, .3), (shimmer(.9, [74, 78, 81], 20, .4, up=8), .45, .55), (paint(.9, lambda F, q: octv(F, 1400 + 2600 * q, .8) * bump(q / .9, .4, .25)), .4, .12)), 1.4, .25, 1.8)
@snd(-19, 2)
def growl(i): seed(540 + i); return beast(1., lambda t: curve(t, [(0, 62), (.4, 78 + 8 * i), (1., 52)]), lambda q: [(330, .5, 1), (760, .45, .7), (1900, .6, .3)], rough=.9, breath=.5, jit=.05, sub=.8, tilt=.85) * np.sin(np.pi * tt(1.)) ** .6 * (1 + .5 * np.sin(TAU * 27 * tt(1.)))
@snd(-19, 2)
def yelp(i): seed(560 + i); return room(beast(.42, lambda t: curve(t, [(0, 480), (.07, 820 + 70 * i), (.42, 360)]), lambda q: [(900, .6, 1), (1900, .5, .6)], g=1.5, rough=.15, breath=.15, jit=.01, sub=.1, tilt=1.4) * ad(tt(.42), .015, .55), .9, .2, .7)
@snd(-18, 2)
def bite(i): seed(580 + i); return mix(.34, (modal(.1, [(1250 + 90 * i, 1, .03), (2700, .7, .02), (640, .6, .04)]), .06, .8), (click(2400, .003), .06, 1.), (beast(.28, lambda t: 95 + 0 * t, lambda q: [(420, .5, 1), (1200, .5, .6)], rough=.9, breath=.6, jit=.05, sub=.7) * bump(tt(.28) / .28, .35, .25), 0, .5), (thud(.12, 150, 70, .5), .06, .5))
@snd(-19)
def howl(i): v = lambda t: curve(t, [(0, 260), (.35, 520), (.7, 590), (1.7, 575), (2.2, 430), (2.5, 330)]) * (1 + .012 * np.sin(TAU * 5.2 * t) * np.clip(t - .5, 0, 1)); return room(throat(2.5, v, lambda q: [(620, .7, 1), (1300, .5, .3)], rough=.06, breath=.12, jit=.006, sub=.04, tilt=1.9) * np.clip(tt(2.5) / .2, 0, 1) * np.clip((2.5 - tt(2.5)) / .7, 0, 1), 3., .5, 3.6)
@snd(-13)
def roar(i): e = lambda t: np.clip(t / .09, 0, 1) * np.clip((1.7 - t) / 1., 0, 1) ** 1.2; t = tt(1.7); return room(mix(1.7, (beast(1.7, lambda t: curve(t, [(0, 82), (.25, 128), (.8, 112), (1.7, 58)]), lambda q: [(430 + 330 * bump(q, .4, .3), .5, 1), (1050, .5, .75), (2400, .6, .3)], g=3., rough=.85, breath=.55, jit=.035, sub=.7, tilt=.8) * e(t), 0, 1.), (paint(1.7, lambda F, q: (octv(F, 700, 1.2) + .4 * octv(F, 2500, .8)) * bump(q / 1.7, .25, .2, 2.4)) * (1 + .6 * np.sin(TAU * 31 * t)), 0, .28), (thud(.7, 90, 38, .3), 0, .5)), 2.2, .32, 2.8)
@snd(-10)
def dragon(i): d = 3.1; t = tt(d); e = np.clip(t / .14, 0, 1) * np.clip((d - t) / 1.7, 0, 1) ** 1.1; a = beast(d, lambda t: curve(t, [(0, 58), (.35, 96), (1.2, 88), (3.1, 38)]), lambda q: [(360 + 420 * bump(q, .7, .5), .5, 1), (900 + 300 * bump(q, .7, .5), .5, .8), (2300, .7, .35)], g=3.4, rough=.95, breath=.6, jit=.045, sub=.9, tilt=.72); b = beast(d, lambda t: curve(t, [(0, 150), (.4, 310), (1.3, 270), (3.1, 90)]), lambda q: [(1200, .6, 1), (2700, .6, .7)], g=2.4, rough=.7, breath=.5, jit=.05, sub=.6, tilt=.8); return room(mix(d, (a * e, 0, 1.), (b * e, 0, .34), (paint(d, lambda F, q: octv(F, 520, 1.3) * bump(q / d, .25, .16, 3.)) * (1 + .8 * np.sin(TAU * 24 * t)), 0, .3), (osc(41 + 18 * np.exp(-t * 2), t) * e, 0, .55)), 3.4, .36, 4.4)
@snd(-15)
def wings(i): return mix(1., (paint(.9, lambda F, q: (octv(F, 170 + 240 * bump(q / .9, .35, .18), 1.) + .3 * octv(F, 900, 1.)) * bump(q / .9, .36, .16, 1.7)), 0, 1.), (thud(.4, 80, 36, .8, 220), .28, .7), (cloth(.7, .4, .2, 1100), 0, .35))
@snd(-17)
def inhale(i): return mix(1.1, (paint(1.05, lambda F, q: octv(F, 420 + 1700 * np.clip(q / 1., 0, 1) ** 1.6, .7) * np.clip(q / .85, 0, 1) ** 1.5 * np.clip((1.02 - q) / .1, 0, 1)), 0, .8), (beast(1., lambda t: 48 + 30 * t, lambda q: [(300 + 200 * q, .5, 1), (900, .5, .4)], rough=.9, breath=.8, jit=.05, sub=.8) * np.clip(tt(1.) / .8, 0, 1) ** 2, 0, .35))

# fire, storm, ice, light and night
@snd(-14)
def breath(i): e = lambda t: np.clip(t / .12, 0, 1) * np.clip((2. - t) / .7, 0, 1); return mix(2., (flame(2., e, .5, 14, 30), 0, 1.), (paint(2., lambda F, q: octv(F, 240, 1.3) * np.clip(q / .15, 0, 1) * np.clip((2. - q) / .7, 0, 1)), 0, .5), (beast(1.9, lambda t: 62 + 6 * np.sin(6 * t), lambda q: [(300, .6, 1), (800, .5, .5)], rough=.9, breath=.7, jit=.04, sub=.8) * e(tt(1.9)), 0, .2))
@snd(-15, 2)
def fire(i): seed(600 + i); return mix(1.1, (flame(1.1, lambda t: np.clip(t / .02, 0, 1) * np.exp(-t * 3.6), .55, 13, 40), 0, 1.), (whoosh(.7, 160, 1100 + 200 * i, .16, .1, 1.2, 4.), 0, .7), (thud(.4, 130, 42, .5), 0, .8))
@snd(-12, 2)
def boom(i): seed(620 + i); return room(explo(1.7, 1. + .2 * i), 1.8, .2, 2.2)
@snd(-15, 2)
def zap(i): seed(640 + i); return room(mix(.6, (elec(.5, lambda q: np.exp(-q * 7), 420, 1500), 0, 1.), (click(4200, .006), 0, 1.4), (paint(.3, lambda F, q: octv(F, 3800, 1.1) * np.exp(-np.maximum(q, 0) * 22) * (q >= 0)), 0, .5), (thud(.2, 260, 70, .4), 0, .5)), 1., .18, .9)
@snd(-11, 2)
def thunder(i): seed(660 + i); return room(crackboom(2.6, 1.5 + .3 * i), 2.4, .22, 3.1)
@snd(-15)
def storm(i): t = tt(2.6); return room(mix(2.6, (crackboom(2.6, 1.9), .3, .8), (paint(2.6, lambda F, q: (octv(F, 330 + 260 * bump(q / 2.6, .4, .3), .8) + .35 * octv(F, 1300 + 500 * bump(q / 2.6, .4, .3), .4)) * bump(q / 2.6, .4, .3)), 0, .7), (elec(2.2, lambda q: .35 * bump(q / 2.2, .4, .3), 260), .1, .5)), 2.2, .25, 3.2)
@snd(-18)
def ice_(i): return room(mix(1.1, (ice(1.05, 34, 1, 1700, 6400, 1.4), 0, 1.), (paint(.9, lambda F, q: octv(F, 4200 + 2600 * np.clip(q, 0, 1), .8) * bump(q / .9, .35, .22)), 0, .2), (creak(.5, lambda t: 40 + 160 * t, (1500, 2700, 4300)), .05, .2), (thud(.25, 160, 70, .3), .02, .4)), 1.6, .3, 1.6)
@snd(-16, 2)
def icehit(i): seed(680 + i); return room(mix(.6, (ice(.5, 30, 0, 1900, 8200, 2.6), 0, 1.1), (click(4200, .005), 0, 1.4), (thud(.2, 210, 80, .5), 0, .6)), 1., .2, .9)
@snd(-19)
def cast(i): return room(mix(.85, (swellc(.75, [69, 74, 81], .55, 6.), 0, .7), (shimmer(.6, [81, 85, 88], 34, .3, up=9), .05, 1.), (paint(.7, lambda F, q: octv(F, 500 + 2400 * np.clip(q / .6, 0, 1) ** 2, .5) * bump(q / .7, .65, .3, .6)), 0, .3), (thud(.2, 150, 70, .2), .5, .4)), 1.3, .28, 1.2)
@snd(-19)
def charge(i): t = tt(1.15); f = 110 * 2 ** (t * 1.1); return room(mix(1.2, ((osc(f, t) + .5 * osc(f * 1.5, t) + .35 * osc(f * 2.01, t) + .2 * osc(f * 3.0, t)) * np.clip(t / 1.05, 0, 1) ** 1.6 * np.clip((1.15 - t) / .07, 0, 1) * (1 + .3 * np.sin(TAU * (8 + 14 * t) * t)), 0, .5), (shimmer(1.1, [74, 81, 86], 40, .22, up=10, env_=lambda u: u), 0, 1.1), (paint(1.1, lambda F, q: octv(F, 500 + 3600 * np.clip(q, 0, 1.1) ** 2, .5) * np.clip(q / 1.05, 0, 1) ** 2 * (q < 1.08)), 0, .35)), 1.2, .22, 1.4)
@snd(-18, 2)
def arrow(i): seed(700 + i); return room(mix(.7, (whoosh(.5, 700, 3600, .14, .08, .6, 3.6, .2), 0, .6), (shimmer(.5, [81, 85, 88, 93], 44, .25), 0, 1.1), (modal(.5, [(1318, .5, .3), (1976, .4, .22), (2637 + 200 * i, .3, .16)]), 0, .4), (thud(.15, 260, 90, .2), 0, .4)), 1.3, .3, 1.)
@snd(-21, 3)
def star(i): seed(720 + i); f = [1568, 1760, 2093][i]; return room(mix(.5, (modal(.45, [(f, .6, .3), (f * 1.5, .4, .2), (f * 2.76, .25, .1)]), 0, .7), (click(6000, .003), 0, .4), (thud(.12, 240, 110, .2), 0, .4)), 1.2, .3, .8)
@snd(-17)
def stars(i): return room(mix(1.5, (shimmer(1.35, [74, 78, 81, 85, 88, 93], 46, .5, up=-9), 0, 1.3), (whoosh(1.1, 400, 2600, .25, .16, .9, 3.), 0, .35), (swellc(1.2, [62, 69, 76], .25), 0, .45), (thud(.4, 130, 45, .2), .05, .5)), 2., .35, 2.2)
@snd(-20)
def ghost(i): return room(mix(1.2, (throat(1.15, lambda t: curve(t, [(0, 340), (.4, 470), (1.15, 280)]), lambda q: [(520, .45, 1), (980, .4, .6), (2900, .5, .2)], rough=.05, breath=.9, jit=.01, sub=.05, tilt=1.8) * np.sin(np.pi * tt(1.15) / 1.15) ** 1.2, 0, .6), (paint(1.15, lambda F, q: octv(F, 700 + 700 * bump(q / 1.15, .4, .3), .45) * bump(q / 1.15, .45, .28)), 0, .45), (swellc(1.1, [62, 65, 68], .5), 0, .3)), 2., .4, 1.9)
@snd(-15, 2)
def wave(i): seed(740 + i); return room(mix(.95, (whoosh(.8, 300, 3000 + 400 * i, .16, .09, .8, 4.2, .12), 0, .8), (whoosh(.8, 90, 520, .2, .13, .8, 3.), 0, .9), (shimmer(.6, [74, 81, 86], 34, .3), 0, .9), (thud(.45, 220, 44, .3), 0, .7)), 1.4, .25, 1.4)
@snd(-15)
def moon(i): return room(mix(2.4, (sf(2.4, [(52, 17, 0, 1.7, p, 100) for p in (50, 57, 62, 65)] + [(14, 8, 0, 2., 50, 90)]), 0, 1.4), (swellc(2.2, [50, 57, 62, 69], .35), 0, .7), (shimmer(1.8, [74, 77, 81, 86], 26, .8), .2, .8), (thud(1.1, 95, 32, .2), 0, .9)), 2.8, .4, 3.2)
@snd(-15)
def vow(i): return room(mix(2.2, (sf(2.2, [(52, 17, 0, 1.6, p, 104) for p in (57, 62, 66, 69)] + [(9, 0, a, 1., p, 74) for a, p in ((0, 86), (.09, 90), (.18, 93), (.27, 98))] + [(14, 0, 0, 1.6, 62, 74)]), 0, 1.4), (swellc(2., [50, 62, 69, 74], .2), 0, .6), (shimmer(1.7, [74, 78, 81, 86], 34, .6, up=4), .05, 1.), (thud(.6, 130, 48, .2), 0, .6)), 2.4, .38, 3.)
@snd(-15)
def crown(i): return room(mix(2., (sf(2., [(52, 17, 0, 1.4, p, 108) for p in (62, 69, 74, 78)] + [(14, 8, 0, 1.6, 62, 96), (14, 0, .02, 1.5, 74, 84)] + [(56, 17, 0, .9, p, 76) for p in (62, 69)]), 0, 1.4), (shimmer(1.4, [74, 78, 81, 86, 90], 34, .6), 0, .9), (thud(.7, 140, 42, .3), 0, .8)), 2.4, .36, 2.8)
@snd(-13)
def hole(i): t = tt(2.5); s = np.clip(t / 1.35, 0, 1); suck = paint(2.5, lambda F, q: octv(F, 2600 - 2300 * np.clip(q / 1.4, 0, 1), .8) * np.clip(q / 1.3, 0, 1) ** 2 * (q < 1.42)); return room(mix(2.5, (suck, 0, .7), (osc(96 - 58 * s, t) * s ** 2 * np.clip((1.45 - t) / .05, 0, 1), 0, .8), (swellc(1.5, [50, 51, 56, 62], .9), 0, .6), (explo(1.1, .9, .3), 1.4, .8), (osc(30 + 20 * np.exp(-np.maximum(0, t - 1.4) * 5), t) * np.exp(-np.maximum(0, t - 1.4) * 3.2) * (t > 1.4), 0, .9)), 2.4, .3, 3.2)
@snd(-15)
def beam(i): t = tt(2.); e = np.clip(t / .07, 0, 1) * np.clip((2. - t) / .5, 0, 1); f = 146.8; b = sum(osc(f * k * (1 + .002 * np.sin(TAU * (3 + k) * t)), t, 'saw') / k ** .6 for k in (1, 1.5, 2, 3.01)); return room(mix(2., (lp(b, 2600) * e * (1 + .25 * np.sin(TAU * 22 * t)), 0, .4), (paint(2., lambda F, q: (octv(F, 3400, .7) + .5 * octv(F, 900, .6)) * np.clip(q / .08, 0, 1) * np.clip((2. - q) / .5, 0, 1)), 0, .3), (shimmer(1.8, [74, 81, 86, 93], 50, .25), 0, .9), (thud(.5, 200, 50, .4), 0, .8), (osc(73.4, t) * e, 0, .5)), 1.8, .22, 2.4)
@snd(-13)
def swordfall(i): return room(mix(1.7, (paint(.34, lambda F, q: octv(F, 4600 - 2900 * np.clip(q / .3, 0, 1), .22) * np.clip(q / .28, 0, 1) ** 1.5 * (q < .3)), 0, .4), (whoosh(.4, 200, 1500, .7, .25, .9, .4), 0, .5), (steel(1.3, .74, 1., 1.3, 26), .29, .75), (thud(.6, 200, 38, 1., 900), .285, 1.1), (rubble(.6, lambda q: 140 * np.exp(-q * 7), .9), .3, .4), (modal(1.2, [(587, .5, 1.1), (880, .4, .9)]), .29, .25)), 1.8, .3, 2.2)
@snd(-11)
def quake(i): t = tt(1.9); return room(mix(1.9, (thud(1.2, 95, 28, 1.2, 260, 9), 0, 1.2), (lp(nz(len(t)), 95, 3) * 9 * np.clip(1 + lp(nz(len(t)), 7) * 40, .2, 2.4) * ad(t, .03, 2.4), 0, .8), (rubble(1.7, lambda q: 95 * np.exp(-q * 2.4), 1.6, .03), .02, .8), (explo(.9, .7, .4), 0, .4)), 1.6, .2, 2.3)
@snd(-12)
def break_(i): return room(mix(1.4, (ken('impactSoft_heavy_001', .7), 0, .7), (thud(.6, 170, 40, 1.2, 900), 0, 1.), (rubble(1.3, lambda q: 260 * np.exp(-q * 4.2), 1., .022), 0, .9), (rubble(1.2, lambda q: 60 * np.exp(-q * 2.4), 2.2, .04), .05, .9), (paint(.8, lambda F, q: octv(F, 1100, 1.4) * np.exp(-np.maximum(q, 0) * 7) * (q >= 0)), 0, .4)), 1.2, .18, 1.7)
@snd(-15, 2)
def thud_(i): seed(760 + i); return mix(.7, (thud(.55, 125, 38, 1.1, 420), 0, 1.), (ken(f'impactSoft_heavy_00{i}', .75), 0, .6), (rubble(.5, lambda q: 60 * np.exp(-q * 8), 1.2), .02, .35))
@snd(-13)
def clock(i): return room(mix(1.7, (sf(1.7, [(14, 8, 0, 1.5, 50, 110), (14, 8, 0, 1.5, 57, 80)]), 0, 1.5), (modal(.12, [(900, 1, .04), (2100, .7, .03)]), 0, .8), (click(1600, .005), 0, 1.), (modal(.12, [(760, 1, .04), (1800, .7, .03)]), .5, .45), (modal(.12, [(900, 1, .04), (2100, .7, .03)]), 1., .45), (thud(.4, 120, 50, .4), 0, .7)), 2.2, .35, 2.4)

@snd(-20)
def heart(i): return mix(.62, (thud(.26, 82, 44, .5, 170), 0, 1.), (thud(.24, 70, 40, .5, 150), .24, .75), (modal(.2, [(150, .5, .1), (210, .3, .07)]), 0, .35), (modal(.2, [(140, .4, .1)]), .24, .3))
@snd(-26)
def bud(i): # goes round by itself: every partial fits a whole number of times into four seconds
    t = tt(4.); y = np.zeros(len(t))
    for p, g in ((62, .5), (69, .6), (74, .5), (78, .35), (81, .3), (86, .2)):
        f = 440 * 2 ** ((p - 69) / 12)
        for k in (-1, 0, 1): q = round(f * 4 + k * 3) / 4; y += g * np.sin(TAU * q * t + R.uniform(0, 6)) * (1 + .5 * np.sin(TAU * R.integers(1, 4) / 4 * t + R.uniform(0, 6)))
    return y
# ---- the great moments, in stereo
def big(d, notes, rt=3., extra=None, dark=1.):
    S = Score(60, d, 5, tail=0); P = {}
    for pr, bk, t, l, p, v, pan in notes:
        k = (pr, bk, pan)
        if k not in P: P[k] = Part(S, 'x', pr, bk, 112, pan, vh=3, hum=.004, expr=bk == 17); P[k].cc.append((0, 2, 116)) if bk == 17 else 0
        P[k].note(t, l, p, v)
    x = S.play(S.parts).astype(float)
    if extra is not None: e = extra; x[:min(len(e), len(x))] += e[:len(x), None] * (.8 if e.ndim == 1 else 1)
    from score import verb
    return x + verb(x, rt, dark) * .55
@snd(-15, 1, True)
def win(i): D2 = lambda t, ps, l, v, pr=52, bk=17: [(pr, bk, t, l, p, v, 64) for p in ps]; return big(6., D2(0, (50, 57, 62, 66, 69, 74), 2.2, 112) + D2(2.1, (50, 55, 62, 67, 71), 1.2, 104) + D2(3.2, (50, 57, 62, 66, 74, 78), 2., 116) + D2(0, (50, 57, 62), 2.1, 100, 60) + D2(2.1, (55, 62, 67), 1.1, 96, 60) + D2(3.2, (50, 57, 66), 2., 108, 60) + D2(0, (38, 50), 3.1, 104, 49) + D2(3.2, (38, 50, 62), 2.2, 108, 49) + [(47, 0, t, 1., p, v, 60) for t, p, v in ((0, 38, 118), (1.5, 45, 70), (1.8, 45, 84), (3.2, 38, 122))] + [(14, 0, 0, 3., 74, 90, 80), (14, 0, 3.2, 2.6, 78, 96, 80), (14, 8, 0, 3, 50, 96, 50)] + [(46, 0, 2.6 + k * .06, 2., p, 78, 40) for k, p in enumerate((62, 66, 69, 74, 78, 81, 86, 90, 93, 98))], 3.6, shimmer(5., [74, 78, 81, 86], 14, 1.) * 1.2)
@snd(-15, 1, True)
def death(i): t = tt(5.6); return big(5.6, [(14, 8, 0, 4, 38, 118, 60), (14, 8, 2.4, 3, 38, 84, 60)] + [(52, 17, .1, 3.4, p, 92, 64) for p in (50, 53, 57)] + [(52, 17, 2.2, 2.6, p, 80, 64) for p in (46, 50, 53)] + [(42, 17, .2, 2., 50, 96, 76), (42, 17, 2.2, 2.4, 46, 92, 76), (43, 17, 0, 4.6, 26, 110, 70)] + [(47, 0, 0, 2, 38, 116, 64)], 4.2, (osc(37 + 30 * np.exp(-t * 3), t) * ad(t, .01, 4.) * .5 + thud(5.6, 90, 30, .6)[:len(t)] * .25) * .8, 1.3)
@snd(-17, 1, True)
def level(i): return big(2.9, [(46, 0, k * .055, 2., p, 86, 40) for k, p in enumerate((50, 57, 62, 66, 69, 74, 78, 81, 86, 90, 93))] + [(9, 0, .6, 1.6, 86, 82, 84), (9, 0, .68, 1.6, 90, 78, 84), (14, 0, .6, 2., 74, 84, 70)] + [(52, 17, .35, 1.7, p, 96, 64) for p in (62, 66, 69, 74)] + [(49, 17, .1, 1.9, p, 90, 60) for p in (50, 57, 62)], 3., shimmer(2.2, [74, 78, 81, 86], 26, .7, up=3) * 1.2)
@snd(-18, 1, True)
def found(i): return big(2.6, [(8, 0, t, 1.4, p, 92, 56) for t, p in ((0, 74), (.14, 78), (.28, 81), (.46, 86))] + [(46, 0, t, 1.6, p, 84, 40) for t, p in ((0, 62), (.14, 66), (.28, 69), (.46, 74))] + [(52, 17, .4, 1.5, p, 86, 64) for p in (62, 69, 78)] + [(14, 0, .46, 1.8, 74, 70, 76)], 2.8, shimmer(1.8, [81, 86, 90], 18, .6) * 1.)
@snd(-16, 1, True)
def healbig(i): return big(3., [(52, 17, 0, 2.1, p, 100, 64) for p in (57, 62, 66, 69, 74)] + [(49, 17, 0, 2.2, p, 88, 60) for p in (50, 57, 62)] + [(46, 0, k * .07, 2., p, 80, 40) for k, p in enumerate((62, 66, 69, 74, 78, 81, 86))] + [(14, 0, 0, 2., 74, 76, 78)], 3.2, shimmer(2.4, [74, 78, 81, 86], 30, .7, up=5) * 1.3)

def level_of(x): # loudest 80 ms, weighted towards what the ear hears
    m = x.mean(1) if x.ndim == 2 else x; y = hp(m, 90); y = y + .5 * hp(y, 1500, 1); w = int(.08 * SR); c = np.cumsum(np.concatenate([[0], y ** 2])); n = len(c) - w
    return 10 * np.log10(((c[w:] - c[:-w]).max() if n > 0 else (y ** 2).sum()) / w + 1e-12)
def make(name, i=0):
    f, db, n, st = D[name]; seed(1000 + sum(map(ord, name)) * 7 + i * 131); x = np.asarray(f(i), float); x = hp(x, 32); x = x * 10 ** ((db - level_of(x)) / 20); pk = np.abs(x).max()
    if pk > .92: x = np.where(np.abs(x) > .6, np.sign(x) * (.6 + .34 * np.tanh((np.abs(x) - .6) / .34)), x)
    if name == 'bud': return x, pk
    e = np.abs(x).max(1) if x.ndim == 2 else np.abs(x); on = np.nonzero(e > 10 ** (-58 / 20))[0]; x = x[max(0, on[0] - 20):min(len(x), on[-1] + 400)] if len(on) else x; k = min(len(x) // 4, int(.03 * SR)); w = np.linspace(1, 0, k) ** 1.5; x[-k:] *= w[:, None] if x.ndim == 2 else w; return x, pk
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); L = sys.argv[2:] or list(D)
    for nm in L:
        for i in range(D[nm][2]):
            x, pk = make(nm, i); p = f'{out}/{nm}{"" if not i else "~" + str(i)}.wav'; save(p, x); m = x.mean(1) if x.ndim == 2 else x; X = np.abs(np.fft.rfft(m)) ** 2; fr = np.fft.rfftfreq(len(m), 1 / SR); print(f'{nm}{i} {len(x) / SR:.2f}s peak {np.abs(x).max():.2f} (raw {pk:.2f}) centroid {int((X * fr).sum() / X.sum())} Hz low {X[fr < 150].sum() / X.sum():.2f}')
