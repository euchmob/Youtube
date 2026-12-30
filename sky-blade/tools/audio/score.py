"""A small orchestra in code: notes go to a sampled orchestra (fluidsynth), then into a synthetic hall, then to a loop.
Times are in beats. Pitches are written like D4, F#5, Bb3. A piece is a function that fills a Score."""
import os, re, struct, subprocess, sys, tempfile
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt, sosfiltfilt
SR = 44100
SF = '/usr/share/sounds/sf3/MuseScore_General_Full.sf3'
PC = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)

def pitch(s):
    m = re.fullmatch(r'([A-G])(#|b)?(-?\d)', s); n = PC[m[1]] + (1 if m[2] == '#' else -1 if m[2] == 'b' else 0)
    return 12 * (int(m[3]) + 1) + n

QUAL = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'maj7': (0, 4, 7, 11), 'm7': (0, 3, 7, 10), 'dim': (0, 3, 6), 'dim7': (0, 3, 6, 9), 'm7b5': (0, 3, 6, 10), 'aug': (0, 4, 8), 'sus2': (0, 2, 7), 'sus4': (0, 5, 7), '5': (0, 7), 'add9': (0, 4, 7, 14), 'madd9': (0, 3, 7, 14), '6': (0, 4, 7, 9), 'm6': (0, 3, 7, 9), '9': (0, 4, 7, 10, 14), 'm9': (0, 3, 7, 10, 14), 'maj9': (0, 4, 7, 11, 14), 'mmaj7': (0, 3, 7, 11), '7sus4': (0, 5, 7, 10), 'b9': (0, 4, 7, 10, 13), '5b9': (0, 7, 13), 'lyd': (0, 4, 6, 7, 11)}

class Chord:
    def __init__(self, s):
        self.s = s; b = None
        if '/' in s: s, b = s.split('/')
        m = re.fullmatch(r'([A-G])(#|b)?(.*)', s); self.root = (PC[m[1]] + (1 if m[2] == '#' else -1 if m[2] == 'b' else 0)) % 12; self.iv = QUAL[m[3]]; self.pcs = [(self.root + i) % 12 for i in self.iv]
        self.bass = self.root if b is None else (PC[b[0]] + (1 if b[1:] == '#' else -1 if b[1:] == 'b' else 0)) % 12
    def near(self, lo, hi): return [p for p in range(lo, hi + 1) if p % 12 in self.pcs]
    def low(self, around): # the bass note closest to a register
        return min((p for p in range(12, 96) if p % 12 == self.bass), key=lambda p: abs(p - around))

def chords(s, each=None):
    """'Dm:3 Bb:3 | F C' -> [(t, dur, Chord)]"""
    t, out = 0, []
    for w in s.replace('|', ' ').split():
        n, d = (w.rsplit(':', 1) + [each])[:2] if ':' in w else (w, each); d = float(d); out.append((t, d, Chord(n))); t += d
    return out

def voicings(ch, n=4, lo=50, hi=74, first=None):
    """smooth inner parts: every chord takes the closest shape to the one before"""
    import itertools
    prev, out = first, []
    for t, d, c in ch:
        cand = c.near(lo, hi); best = None
        for v in itertools.combinations(cand, min(n, len(cand))):
            pcs = {p % 12 for p in v}; need = set(c.pcs[:4]) if len(c.pcs) > 3 else set(c.pcs)
            miss = len(need - pcs) if n >= len(need) else 0; gaps = sum(max(0, b - a - 9) + (3 if b - a < 3 else 0) for a, b in zip(v, v[1:]))
            move = sum(abs(a - b) for a, b in zip(v, prev)) if prev else abs(sum(v) / len(v) - (lo + hi) / 2) * 3
            sc = miss * 14 + gaps * 1.2 + move
            if best is None or sc < best[0]: best = (sc, v)
        prev = best[1]; out.append((t, d, prev))
    return out

class Part:
    def __init__(self, S, name, prog, bank=0, vol=100, pan=64, bus='main', leg=1.0, hum=.010, vh=5, expr=False, drum=False):
        self.S, self.name, self.prog, self.bank, self.vol, self.pan, self.bus, self.leg, self.hum, self.vh, self.expr, self.drum = S, name, prog, bank, vol, pan, bus, leg, hum, vh, expr, drum; self.n = []; self.cc = []; S.parts.append(self)
    def note(self, t, d, p, v=80, leg=None): self.n.append((t, d * (self.leg if leg is None else leg), pitch(p) if isinstance(p, str) else int(p), v)); return self
    def mel(self, t, s, v=84, tr=0, leg=None, shape=True):
        """'A4:2 D5:1 | F5:2 E5' durations carry over; r = rest; ! louder, ? softer; ~ ties into the next"""
        d = 1.; t0 = t; L = []
        for w in s.replace('|', ' ').split():
            k = 0
            while w[-1] in '!?': k += 10 if w[-1] == '!' else -10; w = w[:-1]
            if ':' in w: w, q = w.split(':'); d = float(q)
            if w != 'r':
                for q in w.split('+'): L.append((t, d, pitch(q) + tr, v + k))
            t += d
        for i, (a, b, p, vv) in enumerate(L):
            arc = 0
            if shape and len(L) > 3: u = (a - t0) / max(t - t0, 1e-6); arc = 9 * np.sin(np.pi * min(1, u * 1.1)) - 4
            self.note(a, b, p, vv + arc, leg)
        return t
    def swell(self, t0, t1, a, b, cc=None, n=14): # a slow change of loudness
        c = cc or (2 if self.expr else 11)
        for i in range(n + 1): u = i / n; self.cc.append((t0 + (t1 - t0) * u, c, a + (b - a) * (u * u * (3 - 2 * u))))
        return self
    def level(self, t, a): self.cc.append((t, 2 if self.expr else 11, a)); return self

class Score:
    def __init__(self, bpm, beats, seed=1, tail=5.0): self.bpm, self.beats, self.tail = bpm, beats, tail; self.parts = []; self.rng = np.random.default_rng(seed); self.warp = []; self.layers = []
    def part(self, *a, **k): return Part(self, *a, **k)
    @property
    def dur(self): return self.beats * 60 / self.bpm
    def sec(self, b): return b * 60 / self.bpm
    # ---- playing styles
    def pad(self, P, ch, n=4, lo=50, hi=74, v=62, sw=(52, 84), over=.35, first=None):
        for t, d, vc in voicings(ch, n, lo, hi, first):
            for p in vc: P.note(t, d + over, p, v, 1)
            if sw: P.swell(t, t + d * .5, sw[0], sw[1]); P.swell(t + d * .5, t + d, sw[1], sw[0])
    def bass(self, P, ch, around=38, v=70, oct=False, over=.1):
        for t, d, c in ch:
            p = c.low(around); P.note(t, d + over, p, v, 1)
            if oct: P.note(t, d + over, p - 12, v - 6, 1)
    def arp(self, P, ch, pat, step, lo=50, hi=80, v=58, hold=None, acc=0):
        """pat indexes the chord notes from lo upwards; None rests"""
        i = 0
        for t, d, c in ch:
            L = c.near(lo, hi); k = 0; q = t
            while q < t + d - 1e-6:
                x = pat[(i if acc else k) % len(pat)]
                if x is not None: P.note(q, hold or step * 1.6, L[min(x, len(L) - 1)], v + (6 if k % len(pat) == 0 else 0), 1)
                q += step; k += 1; i += 1
    def ost(self, P, ch, pat, step, base=45, v=80, gate=.62):
        """driving figure. pat: list of (degree, accent) ; degree 0 root 1 fifth 2 octave 3 third 4 flat second 5 seventh, None rest"""
        for t, d, c in ch:
            r = min((p for p in range(24, 90) if p % 12 == c.root), key=lambda p: abs(p - base)); th = c.iv[1] if len(c.iv) > 2 else 3; fi = 7 if 7 in c.iv else c.iv[min(2, len(c.iv) - 1)]; se = 10 if 10 in c.iv or c.iv[1:2] == (3,) else 11; D = {0: 0, 1: fi, 2: 12, 3: th, 4: 1, 5: se, 6: 12 + th, 7: 12 + fi, 8: -12, 9: 2, 10: 5, 11: 8}; q, k = t, 0
            while q < t + d - 1e-6:
                x = pat[k % len(pat)]
                if x is not None: a = x if isinstance(x, tuple) else (x, 0); P.note(q, step * gate, r + D[a[0]], v + a[1], 1)
                q += step; k += 1
    def drum(self, P, t, bars, blen, pat, v=90):
        """pat {note: 'x..X.o..'} one string per bar, X loud x normal o soft"""
        for b in range(bars):
            for note, s in pat.items():
                st = blen / len(s)
                for i, c in enumerate(s):
                    if c != '.': P.note(t + b * blen + i * st, st * .9, note, {'X': v + 24, 'x': v, 'o': v - 26, 'w': v - 42}[c], 1)
    def roll(self, P, t0, t1, note, a=30, b=110, step=.125):
        n = int((t1 - t0) / step)
        for i in range(n): P.note(t0 + i * step, step * 1.2, note, a + (b - a) * (i / max(1, n - 1)) ** 1.6, 1)
    # ---- to sound
    def midi(self, parts):
        ev = [[0, b'\xff\x51\x03' + struct.pack('>I', round(6e7 / self.bpm))[1:]]]; TPQ = 480; ch = 0; r = self.rng
        for P in parts:
            c = 9 if P.drum else ch
            if not P.drum: ch += 1; ch += ch == 9
            ev += [[0, bytes([0xB0 | c, 0, P.bank if not P.drum else 0])], [0, bytes([0xC0 | c, P.prog])], [0, bytes([0xB0 | c, 7, P.vol])], [0, bytes([0xB0 | c, 10, P.pan])], [0, bytes([0xB0 | c, 91, 0])], [0, bytes([0xB0 | c, 93, 0])]]
            if P.expr: ev.append([0, bytes([0xB0 | c, 2, 80])])
            for t, k, v in P.cc: ev.append([max(0, round(t * TPQ)), bytes([0xB0 | c, k, int(np.clip(v, 0, 127))])])
            ns = sorted(P.n); last = {}
            for t, d, p, v in ns:
                j = r.normal(0, P.hum) * self.bpm / 60; a = max(0, t + np.clip(j, -.05, .05)); vv = int(np.clip(v + r.normal(0, P.vh), 8, 127)); b = max(a + .04, t + d)
                if not 0 <= p < 128: continue
                if p in last and last[p][0] > a: last[p][1][0] = max(0, round(a * TPQ) - 2) # the same key is let go before it is struck again
                off = [round(b * TPQ), bytes([0x80 | c, p, 0])]; ev.append([round(a * TPQ), bytes([0x90 | c, p, vv])]); ev.append(off); last[p] = (b, off)
        ev.sort(key=lambda e: (e[0], e[1][0] >> 4 == 9)); out = b''; T = 0
        def vl(n):
            b = [n & 127]; n >>= 7
            while n: b.append(n & 127 | 128); n >>= 7
            return bytes(b[::-1])
        for t, m in ev: out += vl(max(0, t - T)) + m; T = max(T, t)
        out += vl(TPQ * 4) + b'\xff\x2f\x00'
        return b'MThd' + struct.pack('>IHHH', 6, 0, 1, TPQ) + b'MTrk' + struct.pack('>I', len(out)) + out
    def play(self, parts):
        with tempfile.TemporaryDirectory() as d:
            open(d + '/a.mid', 'wb').write(self.midi(parts)); subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.5', '-r', str(SR), '-o', 'synth.polyphony=512', '-T', 'raw', '-O', 'float', '-F', d + '/a.raw', SF, d + '/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            x = np.fromfile(d + '/a.raw', '<f4').reshape(-1, 2)
        n = int((self.dur + self.tail) * SR); y = np.zeros((n, 2), 'f4'); m = min(n, len(x)); y[:m] = x[:m]; return y

def hall(rt=2.8, pre=.022, seed=3, dark=1.0, size=1.0, sr=SR):
    """an invented concert hall: early echoes and a tail whose treble dies first"""
    r = np.random.default_rng(seed); n = int(sr * rt * 1.25); t = np.arange(n) / sr; out = np.zeros((n + int(pre * sr), 2), 'f8')
    bands = [(20, 250, 1.12), (250, 1000, 1.0), (1000, 3500, .74 / dark), (3500, 9000, .42 / dark), (9000, 16000, .22 / dark)]
    for c in range(2):
        x = np.zeros(n)
        for lo, hi, k in bands: s = butter(2, [lo, hi], 'band', fs=sr, output='sos'); w = sosfilt(s, r.standard_normal(n)); x += w * np.exp(-6.9 * t / (rt * k)) * (1 if hi < 9000 else .7)
        x *= 1 - np.exp(-t / .028 / size); out[int(pre * sr):, c] = x
        for i in range(14): d = int((pre * .5 + r.uniform(.004, .075) * size) * sr); out[d, c] += r.choice([-1, 1]) * .55 * np.exp(-i * .12) * 12
    out /= np.sqrt((out ** 2).sum(0)); return out.astype('f4')

_IR = {}
def verb(x, rt=2.8, dark=1., size=1.):
    k = (rt, dark, size)
    if k not in _IR: _IR[k] = hall(rt, dark=dark, size=size)
    I = _IR[k]; return np.stack([fftconvolve(x[:, c], I[:, c])[:len(x)] for c in range(2)], 1)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x, axis=0)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x, axis=0)
def shelf(x, f, db, high=True):
    g = 10 ** (db / 20); a = lp(x, f, 1); return x - a + a if db == 0 else (a + (x - a) * g if high else a * g + (x - a))

def limit(x, ceil=.93, look=.004, rel=.18):
    """look-ahead limiter so a swell never clips"""
    from scipy.ndimage import maximum_filter1d, gaussian_filter1d
    p = np.abs(x).max(1); w = int(look * SR) * 2 + 1; e = maximum_filter1d(p, w); g = np.minimum(1, ceil / np.maximum(e, 1e-6)); k = np.exp(-1 / (rel * SR / 64)); q = g[::64].copy()
    for i in range(1, len(q)): q[i] = min(q[i], 1 - (1 - q[i - 1]) * k)
    G = np.minimum(np.interp(np.arange(len(x)), np.arange(len(q)) * 64, q), g); G = gaussian_filter1d(G, look * SR / 3); return x * G[:, None]

def loud(x):
    """rough LUFS (K weighting, gated)"""
    y = hp(x, 60); y = y + .58 * hp(y, 1600, 1); b = int(.4 * SR); n = len(y) // b; m = (y[:n * b].reshape(n, b, 2) ** 2).mean(1).sum(1); l = -.691 + 10 * np.log10(m + 1e-12); g = m[l > -60]
    if not len(g): return -99
    r = -.691 + 10 * np.log10(g.mean()) - 10; g = m[l > r]; return -.691 + 10 * np.log10(g.mean())

BUS = { # gain, hall send, low cut
    'str': (1.5, .42, 45), 'low': (1.0, .22, 28), 'solo': (1.12, .50, 120), 'wind': (1.2, .52, 150), 'brass': (.82, .46, 60), 'choir': (1.0, .60, 110), 'harp': (1.6, .46, 90), 'bell': (2.4, .62, 160), 'perc': (1.1, .34, 26), 'main': (1.0, .4, 40), 'piano': (2.6, .5, 60)}

def render(S, name, out, lufs=-19, rt=2.8, dark=1., bus={}, loop=True, kbps=96, size=1., stems=None):
    B = {**BUS, **bus}; groups = {}
    for P in S.parts: groups.setdefault(P.bus, []).append(P)
    from concurrent.futures import ThreadPoolExecutor
    jobs = []
    for b, L in groups.items(): # at most 15 channels at a time
        mel = [p for p in L if not p.drum]; dr = [p for p in L if p.drum]
        for i in range(0, len(mel), 15): jobs.append((b, mel[i:i + 15]))
        for p in dr: jobs.append((b, [p]))
    with ThreadPoolExecutor(int(os.environ.get('JOBS', 4))) as ex: X = list(ex.map(lambda j: S.play(j[1]), jobs))
    n = len(X[0]) if X else int((S.dur + S.tail) * SR); dry = np.zeros((n, 2)); wet = np.zeros((n, 2)); D = {}
    for (b, _), x in zip(jobs, X):
        g, s, lc = B[b]; x = hp(x, lc) * g; D[b] = D.get(b, 0) + float((x ** 2).mean()); dry += x * (1 - s * .35); wet += x * s
    for fn, g, s in S.layers:
        x = fn(n); x = np.stack([x, x], 1) if x.ndim == 1 else x; D['layer'] = D.get('layer', 0) + float((x * g) .var()); dry += x[:n] * g * (1 - s * .35); wet += x[:n] * g * s
    y = dry + verb(wet, rt, dark, size) * 1.0; y = shelf(hp(y, 26), 3000, 3.5)
    if loop: # the ringing end is laid over the beginning, for a file that comes round by itself; the tail is kept for the crossfade player
        pass
    L = loud(y); y *= 10 ** ((lufs - L) / 20); y = np.tanh(y * .9) / .9 if np.abs(y).max() > 1.2 else y; y = limit(y)
    if stems is not None: print('  ', {k: round(10 * np.log10(v + 1e-12), 1) for k, v in D.items()})
    fade = int(1.2 * SR); y[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5; os.makedirs(os.path.dirname(out), exist_ok=True); wav = out[:-4] + '.wav'; save(wav, y); encode(wav, out, kbps); os.remove(wav); print(f'{name}: {S.dur:.1f}s + {S.tail}s, {L:.1f} -> {loud(y):.1f} LUFS, peak {np.abs(y).max():.2f}, {os.path.getsize(out) // 1024} KB'); return y

def save(p, y):
    d = (np.clip(y, -1, 1) * 32767).astype('<i2'); ch = 1 if d.ndim == 1 else 2; b = d.tobytes(); open(p, 'wb').write(b'RIFF' + struct.pack('<I', 36 + len(b)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, ch, SR, SR * 2 * ch, 2 * ch, 16) + b'data' + struct.pack('<I', len(b)) + b)
def encode(wav, out, kbps=96, mono=False): subprocess.run(['lame', '--quiet', '--abr', str(kbps), '-q', '2', '-m', 'm' if mono else 'j', '--lowpass', '16000', wav, out], check=True)

# ------------------------------------------------------------------ sound that no orchestra has
def env(n, pts):
    """pts [(seconds, value)]"""
    return np.interp(np.arange(n) / SR, [p[0] for p in pts], [p[1] for p in pts])
def glass(S, ch, g=1., lo=62, hi=86, sw=.5, seed=2):
    """slow shimmering chords, like wet glass"""
    def f(n):
        r = np.random.default_rng(seed); y = np.zeros((n, 2)); t = np.arange(n) / SR
        for t0, d, vc in voicings(ch, 4, lo, hi):
            a, b = S.sec(t0), S.sec(t0 + d); i, j = int(max(0, a - .6) * SR), min(n, int((b + 2.2) * SR)); q = t[i:j]; e = np.clip((q - a + .6) / 2.2, 0, 1) ** 1.5 * np.clip((b + 2.2 - q) / 2.4, 0, 1) ** 1.5
            for p in vc:
                f0 = 440 * 2 ** ((p - 69) / 12)
                for k in range(3):
                    dt = 1 + r.normal(0, .0016); ph = r.uniform(0, 6.28); am = 1 + sw * np.sin(2 * np.pi * r.uniform(.07, .23) * q + r.uniform(0, 6.28)); pn = r.uniform(.15, .85); s = (np.sin(2 * np.pi * f0 * dt * q + ph) + .22 * np.sin(4 * np.pi * f0 * dt * q + ph * 2) + .07 * np.sin(6 * np.pi * f0 * dt * q)) * e * am * .02 * (300 / f0) ** .35; y[i:j, 0] += s * np.sqrt(1 - pn); y[i:j, 1] += s * np.sqrt(pn)
        return y * g
    return f
def air(S, g=1., f0=900, bw=.8, seed=5, slow=.06):
    """breath of a big empty place"""
    def f(n):
        r = np.random.default_rng(seed); y = np.zeros((n, 2)); t = np.arange(n) / SR
        for c in range(2):
            w = r.standard_normal(n); a = sosfilt(butter(2, [f0 * (1 - bw * .5), f0 * (1 + bw)], 'band', fs=SR, output='sos'), w); b = sosfilt(butter(2, [f0 * .25, f0 * .6], 'band', fs=SR, output='sos'), w); m = .5 + .5 * np.sin(2 * np.pi * slow * t + c * 1.3); y[:, c] = a * m + b * (1.4 - m)
        return y * .02 * g
    return f
def drone(S, notes, g=1., seed=7, grow=None):
    """low strings that never change bow"""
    def f(n):
        r = np.random.default_rng(seed); t = np.arange(n) / SR; y = np.zeros((n, 2))
        for p in notes:
            f0 = 440 * 2 ** ((pitch(p) - 69) / 12)
            for k in range(5):
                dt = 1 + r.normal(0, .0022); ph = r.uniform(0, 6.28); w = 2 * np.pi * f0 * dt * t + ph + .4 * np.sin(2 * np.pi * r.uniform(.05, .2) * t); s = sum(np.sin(w * h) / h ** 1.55 * (1 + .5 * np.sin(2 * np.pi * r.uniform(.03, .11) * t + h)) for h in range(1, 9)); pn = r.uniform(.2, .8); y[:, 0] += s * (1 - pn); y[:, 1] += s * pn
        y = lp(y, 900) * .012 * g
        if grow: y *= env(n, [(S.sec(a), b) for a, b in grow])[:, None]
        return y
    return f
def booms(S, times, g=1., f0=52, dec=1.1, seed=9):
    """drums as deep as a mountain"""
    def f(n):
        r = np.random.default_rng(seed); y = np.zeros((n, 2)); m = int(dec * 3 * SR); t = np.arange(m) / SR
        for b, v in times:
            i = int(S.sec(b) * SR); j = min(n, i + m)
            if i >= n: continue
            q = t[:j - i]; fq = f0 * (1 + 1.4 * np.exp(-q * 26)); s = np.sin(2 * np.pi * np.cumsum(fq) / SR) * np.exp(-q / dec * 2.6); k = lp(r.standard_normal(j - i), 420) * np.exp(-q * 22) * 1.6; x = (s + k) * v * .5; y[i:j, 0] += x; y[i:j, 1] += x
        return y * g * .42 # felt more than heard: small speakers cannot play them
    return f
def rise(S, spans, g=1., seed=11):
    """noise that climbs into a downbeat"""
    def f(n):
        r = np.random.default_rng(seed); y = np.zeros((n, 2))
        for a, b in spans:
            i, j = int(S.sec(a) * SR), min(n, int(S.sec(b) * SR)); m = j - i; u = np.arange(m) / m
            for c in range(2):
                w = r.standard_normal(m); z = sum(sosfilt(butter(2, [f0, f0 * 1.7], 'band', fs=SR, output='sos'), w) * np.exp(-((u - q) / .28) ** 2) for f0, q in [(400, .35), (900, .6), (2000, .82), (4200, 1.0)]); y[i:j, c] += z * u ** 2.2
        return y * .16 * g
    return f
