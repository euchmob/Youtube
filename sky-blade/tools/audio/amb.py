"""The air of every land: long quiet loops. Field recordings (CC0) under painted wind, water, embers and void.
usage: amb.py <outdir> [names…]"""
import os, subprocess, sys
import numpy as np
import sfx as X
from sfx import paint, octv, bump, tt, nz, click, grains, scatter, modal, swellc, throat, norm, curve, TAU, R
from score import SR, hp, lp, verb, loud, save, encode
FIELD = '/home/user/clintcan/3d-fighter/assets/audio/ambience/'
D, XF = 26., 3.
def field(n, rate=1.): r = subprocess.run(['ffmpeg', '-v', 'error', '-stream_loop', '3', '-i', f'{FIELD}{n}.ogg', '-t', str(D + XF), '-f', 'f32le', '-ac', '2', '-ar', str(int(SR / rate)), '-'], capture_output=True, check=True).stdout; x = np.frombuffer(r, '<f4').reshape(-1, 2).astype(float); n = int((D + XF) * SR); x = np.tile(x, (n // len(x) + 1, 1))[:n]; return x / (np.sqrt((x ** 2).mean()) + 1e-9) * .1
def gust(seed, slow=.09): r = np.random.default_rng(seed); k = [(r.uniform(.4, 1.) * slow, r.uniform(0, 6.28), r.uniform(.5, 1)) for _ in range(5)]; return lambda t: np.clip(.5 + .3 * sum(a * np.sin(TAU * f * t + p) for f, p, a in k), .06, 1.4)
def wind(c, bw, g, wander=.25, s=1): # two ears, two gusts
    o = []
    for e in range(2): G = gust(s * 10 + e); W = gust(s * 10 + 5 + e, .13); o.append(paint(D + XF, lambda F, t: octv(F, c * 2 ** (wander * (W(t) - .5) * 2), bw) * G(t) ** 1.4))
    m = np.stack(o, 1); m = m * .8 + m[:, ::-1] * .2; return m / np.sqrt((m ** 2).mean()) * .1 * g
def pan(x, p): return np.stack([x * np.sqrt(1 - p), x * np.sqrt(p)], 1)
def sprinkle(L, make, wet=.0): # little things at chosen moments
    y = np.zeros((int((D + XF) * SR) + SR * 4, 2))
    for a in L: q = pan(make(), R.uniform(.12, .88)); i = int(a * SR); y[i:i + len(q)] += q[:len(y) - i]
    y = y[:int((D + XF) * SR)]; return y + verb(y, 2.6) * wet if wet else y
def r1(): return field('birds') * 1.1 + lp(field('wind'), 2400) * .8 + wind(4200, .7, .22, .2, 1) + wind(420, 1., .55, .3, 2)
def r2():
    drip = lambda: (lambda t, f: np.sin(TAU * np.cumsum(f * (1 + .55 * t / .09)) / SR) * np.exp(-t * 42) * .16 * R.uniform(.3, 1))(tt(.14), R.uniform(620, 1700)); return lp(field('waves', .82), 1500) * .85 + wind(560, .5, .3, .3, 3) + wind(1900, .3, .07, .3, 4) + sprinkle(np.sort(R.uniform(.5, D, 15)), drip, 1.2)
def r3(): c = field('fire_crackle'); t = tt(D + XF); low = np.stack([lp(nz(len(t)), 75, 3) for _ in range(2)], 1); low = low / np.sqrt((low ** 2).mean()) * .1 * (1 + .6 * np.sin(TAU * .13 * t))[:, None]; em = sprinkle(np.sort(R.uniform(0, D + 2, 150)), lambda: click(R.uniform(1200, 6000), R.uniform(.001, .006), R.random() ** 3 * .5)); return hp(c, 500) * .30 + low * .9 + wind(330, .8, .75, .4, 5) + wind(1500, .5, .14, .4, 6) + em
def r4(): return wind(640, .13, .55, .75, 7) + wind(980, .1, .28, .8, 8) + wind(300, .9, .9, .5, 9) + wind(3600, .9, .30, .4, 10) + lp(field('wind'), 1800) * .4
def r5(): t = tt(D + XF); bell = sprinkle([4.2, 17.4], lambda: modal(5., [(146.8, .5, 5), (293.7, .6, 4), (349.2, .35, 3), (440, .3, 2.6), (587.3, .22, 2), (880, .1, 1.2)]) * .05, 2.4); return wind(520, .3, .55, .4, 11) + wind(1250, .16, .15, .5, 12) + wind(240, .9, .7, .3, 13) + lp(bell, 1500) * .9
def rv():
    w = lambda: throat(1.8, lambda t: 190 + 0 * t, lambda q: [(480 + 300 * np.sin(q * 5), .3, 1), (1500 + 500 * np.sin(q * 7 + 1), .3, .6), (3200, .5, .3)], rough=.0, breath=1.5, jit=.0, sub=0, tilt=4.) * np.sin(np.pi * tt(1.8) / 1.8) ** 2 * .012; g = lambda: modal(3., [(f, .5, 2.6) for f in R.choice([587, 698, 880, 1109, 1318], 2)]) * np.clip(tt(3.) / .4, 0, 1) * .014
    return wind(110, .7, 1., .3, 14) + wind(420, .22, .3, .9, 15) + sprinkle([1.5, 6., 9.4, 13.8, 19., 23.], w, 1.6) + sprinkle([3., 8., 15., 21.], g, 2.)
ALL = dict(r1=r1, r2=r2, r3=r3, r4=r4, r5=r5, rv=rv)
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for k in sys.argv[2:] or ALL:
        X.seed(50 + sum(map(ord, k))); x = ALL[k](); n, f = int(D * SR), int(XF * SR); u = np.linspace(0, 1, f)[:, None]; y = x[:n].copy(); y[:f] = x[:f] * np.sin(u * np.pi / 2) + x[n:n + f] * np.cos(u * np.pi / 2); y = hp(np.concatenate([y[-SR:], y, y[:SR]]), 40)[SR:-SR]; y *= 10 ** ((-27 - loud(y)) / 20); y = np.concatenate([y[-SR // 4:], y, y[:SR // 4]]); save(f'{out}/a_{k}.wav', y * 1.0); encode(f'{out}/a_{k}.wav', f'{out}/a_{k}.mp3', 72); os.remove(f'{out}/a_{k}.wav'); print(k, round(loud(y), 1), 'peak', round(np.abs(y).max(), 2), os.path.getsize(f'{out}/a_{k}.mp3') // 1024, 'KB')
