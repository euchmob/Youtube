"""Ambient soundtrack for the realistic pelican animation, synthesised entirely in code (numpy only).

Layers: harbour waves and beach wash, light wind, distant gulls, and the bicycle itself
(chain rattle locked to the pedalling, tyre on paving joints, a soft saddle-spring creak).

usage: python3 audio.py out.wav
"""
import sys
import wave

import numpy as np

SR = 48000
DUR = 12.0
N = int(SR * DUR)
rng = np.random.default_rng(7)
t = np.arange(N) / SR

# bike kinematics, identical to the animation (src/main.js / src/bike.js)
SPEED, R, COG, RING = 4.0, 0.305, 0.0323, 0.081
CRANK_W = SPEED / R * COG / RING          # rad/s
CHAIN_HZ = CRANK_W * RING / 0.0127         # links passing a point per second


def fft_filter(x, lo=None, hi=None, slope=1.0):
    """Zero-phase band-limiting in the frequency domain with soft (Gaussian-ish) edges."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    g = np.ones_like(f)
    if lo:
        g *= 1 / (1 + (lo / np.maximum(f, 1e-3)) ** (2 * slope))
    if hi:
        g *= 1 / (1 + (f / hi) ** (2 * slope))
    return np.fft.irfft(X * g, len(x))


def pink(n):
    X = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    X /= np.sqrt(np.maximum(f, 20.0))
    y = np.fft.irfft(X, n)
    return y / np.std(y)


def smooth_env(n, rate_hz, depth, seed):
    r = np.random.default_rng(seed)
    k = max(2, int(DUR * rate_hz) + 3)
    pts = r.random(k)
    x = np.linspace(0, k - 3, n)
    i = np.floor(x).astype(int)
    u = x - i
    u = u * u * (3 - 2 * u)
    v = pts[i] * (1 - u) + pts[i + 1] * u
    return 1 - depth + depth * v


def waves(ch_seed):
    # low rolling sea: brown-ish noise, swells every ~5-7 s
    base = fft_filter(pink(N), lo=40, hi=700, slope=1.5)
    swell = 0.55 + 0.45 * np.sin(2 * np.pi * t / 6.3 + ch_seed) ** 2
    # beach wash: brighter hiss that rises after each swell
    wash = fft_filter(rng.standard_normal(N), lo=900, hi=7000, slope=1.2)
    wash_env = np.clip(np.sin(2 * np.pi * t / 6.3 + ch_seed - 0.9), 0, None) ** 3
    wash_env *= smooth_env(N, 0.7, 0.5, 11 + int(ch_seed * 10))
    # small lapping against the quay
    lap = fft_filter(rng.standard_normal(N), lo=200, hi=1500)
    lap_env = np.clip(np.sin(2 * np.pi * t * 0.83 + ch_seed * 2) , 0, None) ** 6
    return base * swell * 0.55 + wash * wash_env * 0.35 + lap * lap_env * 0.25


def wind():
    w = fft_filter(pink(N), lo=60, hi=400, slope=1.0)
    return w * smooth_env(N, 0.5, 0.7, 3) * 0.12


def gull(start, dur, f0, f1, pan, amp):
    """A distant gull 'kee-ow': falling glide with harmonics, vibrato and a breathy edge."""
    n = int(dur * SR)
    tt = np.arange(n) / SR
    u = tt / dur
    f = f0 + (f1 - f0) * (u ** 0.7) + 40 * np.sin(2 * np.pi * 27 * tt)
    ph = 2 * np.pi * np.cumsum(f) / SR
    sig = np.sin(ph) + 0.55 * np.sin(2 * ph + 0.3) + 0.3 * np.sin(3 * ph + 1.1) + 0.12 * np.sin(4 * ph)
    sig += 0.2 * rng.standard_normal(n) * np.sin(ph) ** 2
    env = np.sin(np.pi * np.clip(u, 0, 1)) ** 0.6 * (1 - 0.4 * u)
    sig = fft_filter(sig * env, lo=500, hi=4500)  # distance takes the edges off
    out = np.zeros((N, 2))
    i0 = int(start * SR)
    i1 = min(N, i0 + n)
    out[i0:i1, 0] += sig[: i1 - i0] * amp * (1 - pan) * 2
    out[i0:i1, 1] += sig[: i1 - i0] * amp * pan * 2
    return out


def bike():
    crank = CRANK_W * t
    # chain: a soft rattle of link ticks, louder on the power stroke
    tick_phase = (CHAIN_HZ * t) % 1.0
    ticks = np.exp(-tick_phase * 60.0) * (0.6 + 0.4 * rng.random(N))
    ticks = fft_filter(ticks * rng.standard_normal(N), lo=1500, hi=9000)
    ticks *= 0.5 + 0.5 * np.abs(np.sin(crank))
    # tyres rolling on the paving: rumble plus a light knock at each joint (~every 0.3-0.6 m)
    roll = fft_filter(pink(N), lo=80, hi=900) * 0.25
    knock = np.zeros(N)
    x = 0.0
    r2 = np.random.default_rng(5)
    while True:
        x += 0.3 + r2.random() * 0.3
        ts = x / SPEED
        if ts >= DUR:
            break
        for lag in (0.0, 0.96 / SPEED):  # front wheel, then the rear one
            i = int((ts + lag) * SR)
            if i < N - 2000:
                k = np.arange(2000)
                knock[i:i + 2000] += np.exp(-k / 220.0) * np.sin(2 * np.pi * 95 * k / SR) * (0.6 + 0.4 * r2.random())
    # saddle springs: a quiet creak twice per crank turn
    creak = np.zeros(N)
    for i_c in range(int(DUR * CRANK_W / np.pi) + 1):
        ts = (i_c * np.pi + 0.4) / CRANK_W
        i = int(ts * SR)
        n = int(0.09 * SR)
        if i + n >= N:
            break
        k = np.arange(n) / SR
        fr = 1900 + 500 * np.sin(2 * np.pi * 9 * k)
        s = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.sin(np.pi * k / 0.09) ** 2
        creak[i:i + n] += fft_filter(s * (0.6 + 0.4 * rng.random()), lo=800, hi=5000)
    return ticks * 0.18 + roll * 0.5 + knock * 0.22 + creak * 0.04


def main(out):
    L = waves(0.0) + wind()
    Rr = waves(1.7) + wind() * 0.9
    mix = np.stack([L, Rr], axis=1) * 0.9
    # gulls far away over the water
    for (st, d, f0, f1, pan, a) in [(0.8, 0.45, 1750, 950, 0.25, 0.05), (1.4, 0.35, 1650, 1000, 0.27, 0.04),
                                    (4.6, 0.55, 1500, 880, 0.8, 0.035), (5.25, 0.4, 1600, 900, 0.78, 0.03),
                                    (5.8, 0.38, 1550, 920, 0.8, 0.025), (8.9, 0.5, 1820, 1000, 0.4, 0.04),
                                    (10.6, 0.42, 1700, 960, 0.6, 0.03)]:
        mix += gull(st, d, f0, f1, pan, a * 1.6)
    b = bike()
    mix[:, 0] += b * 1.15
    mix[:, 1] += b * 1.3
    # fade in/out
    fade = np.clip(np.minimum(t / 0.4, (DUR - t) / 0.6), 0, 1)
    mix *= fade[:, None]
    mix /= np.max(np.abs(mix)) / 0.7
    pcm = (mix * 32767).astype(np.int16)
    with wave.open(out, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'ambience.wav')
