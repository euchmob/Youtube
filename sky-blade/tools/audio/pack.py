"""Joins the effects into two sprites and writes the index the game reads.
usage: pack.py <wav dir> <music dir> <ambience dir> <web/assets/audio>"""
import glob, json, os, shutil, sys, wave
import numpy as np
from score import SR, save, encode
import sfx, pieces
W, M, A, O = sys.argv[1:5]; os.makedirs(O, exist_ok=True); ix = {'v': 1, 's': {}, 'm': {}, 'mark': .05}
def rd(p):
    w = wave.open(p); x = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(float) / 32767; return x.reshape(-1, 2) if w.getnchannels() == 2 else x
for f, st, kb in (('sfx', False, 96), ('big', True, 112)):
    ch = 2 if st else 1; L = [np.zeros((int(.25 * SR), ch))]; m = int(.05 * SR); L[0][m:m + 12] = .95; t = .25 # a single tick at 50 ms tells the player how far the decoder shifted things
    for n, (_, db, k, s) in sfx.D.items():
        if s != st: continue
        for i in range(k):
            x = rd(f'{W}/{n}{"" if not i else "~" + str(i)}.wav').reshape(-1, ch); ix['s'].setdefault(n, [f]).append([round(t, 4), round(len(x) / SR, 4)]); gap = np.zeros((int(.06 * SR), ch)); L += [x, gap]; t += (len(x) + len(gap)) / SR
    y = np.concatenate(L); save(f'{O}/{f}.wav', y if st else y[:, 0]); encode(f'{O}/{f}.wav', f'{O}/{f}.mp3', kb, not st); os.remove(f'{O}/{f}.wav'); print(f, round(t, 1), 's', os.path.getsize(f'{O}/{f}.mp3') // 1024, 'KB')
for n, f in pieces.ALL.items():
    S, o = f(); ix['m'][n] = [round(S.dur, 3), round(S.tail, 2), int(o.get('loop', True))]; shutil.copy(f'{M}/{n}.mp3', f'{O}/m_{n}.mp3')
for p in glob.glob(f'{A}/a_*.mp3'): shutil.copy(p, O)
json.dump(ix, open(f'{O}/index.json', 'w'), separators=(',', ':')); print(sum(os.path.getsize(p) for p in glob.glob(f'{O}/*')) // 1024, 'KB in all,', len(os.listdir(O)), 'files')
