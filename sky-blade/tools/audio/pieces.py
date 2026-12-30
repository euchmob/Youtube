"""The music of The Blade in the Sky. One lullaby runs through all of it: the night sings it, the title remembers it, the king marches to it, and only one ending lets it finish in major."""
import sys, time
from score import *

I = dict( # name: program, bank, volume, pan, bus, expressive, legato
    pads=(49, 17, 96, 60, 'str', 1, 1.0), vln=(49, 20, 104, 44, 'str', 0, 1.02), vlnf=(48, 20, 100, 46, 'str', 0, 1.0), fast=(48, 0, 100, 60, 'str', 0, 1.0), lowf=(48, 0, 108, 80, 'str', 0, 1.0), trem=(44, 17, 92, 58, 'str', 1, 1.0), pizz=(45, 0, 104, 62, 'str', 0, 1.0),
    solo=(40, 17, 104, 52, 'solo', 1, 1.03), vc=(42, 17, 110, 78, 'solo', 1, 1.03), cb=(43, 17, 112, 84, 'low', 1, 1.0),
    fl=(73, 17, 96, 56, 'wind', 1, 1.0), ob=(68, 17, 90, 68, 'wind', 1, 1.0), eh=(69, 17, 98, 62, 'wind', 1, 1.0), bn=(70, 17, 96, 74, 'wind', 1, 1.0), sha=(77, 17, 96, 54, 'wind', 1, 1.0), pan=(75, 17, 92, 58, 'wind', 1, 1.0),
    hn=(60, 17, 104, 42, 'brass', 1, 1.0), tpt=(56, 17, 92, 72, 'brass', 1, 1.0), tbn=(57, 17, 102, 84, 'brass', 1, 1.0), tuba=(58, 17, 104, 88, 'low', 1, 1.0), br=(61, 17, 96, 70, 'brass', 1, 1.0),
    ah=(52, 17, 100, 64, 'choir', 1, 1.0), ah2=(52, 17, 100, 64, 'choir', 1, 1.0), oo=(53, 17, 100, 64, 'choir', 1, 1.0),
    hp=(46, 0, 104, 36, 'harp', 0, 1.0), cel=(8, 0, 96, 48, 'bell', 0, 1.0), glk=(9, 0, 78, 80, 'bell', 0, 1.0), box=(10, 0, 100, 58, 'bell', 0, 1.0), vib=(11, 0, 84, 82, 'bell', 0, 1.0), tub=(14, 0, 88, 70, 'bell', 0, 1.0), church=(14, 8, 80, 60, 'bell', 0, 1.0), org=(19, 17, 88, 64, 'choir', 1, 1.0), pn=(0, 0, 90, 60, 'piano', 0, 1.0),
    timp=(47, 0, 112, 66, 'perc', 0, 1.0), taiko=(116, 0, 112, 58, 'perc', 0, 1.0), bd=(116, 8, 110, 64, 'perc', 0, 1.0), wood=(115, 0, 88, 84, 'perc', 0, 1.0))
def P(S, k, **o):
    a, b, v, p, bus, e, l = I[k]; q = dict(bank=b, vol=v, pan=p, bus=bus, expr=bool(e), leg=l); q.update(o); return S.part(k, a, **q)
def kit(S, **o): return S.part('kit', 48, drum=True, bus='perc', vol=100, **o)
CR, CR2, SN = 57, 59, 38

# the lullaby, sixteen bars of three
TH = ['A4:2 D5:1 | F5:2 E5:1 | D5:1 C5:1 A4:1 | C5:3', 'A4:2 D5:1 | F5:2 G5:1 | A5:2 G5:1 | E5:3', 'F5:2 G5:1 | A5:2 F5:1 | G5:1 F5:1 D5:1 | E5:2 C5:1', 'D5:2 A4:1 | Bb4:2 D5:1 | C#5:2 E5:1 | D5:3']
THc = 'Dm:3 Bb:3 F:3 C:3 | Dm:3 Bb:3 F/A:3 Asus4:1.5 A:1.5 | Bb:3 F/A:3 Gm7:3 C:3 | Dm/A:3 Gm:3 A7:3 Dm:3'
MJ = ['A4:2 D5:1 | F#5:2 E5:1 | D5:1 C#5:1 A4:1 | B4:3', 'A4:2 D5:1 | F#5:2 G5:1 | A5:2 G5:1 | E5:3', 'F#5:2 G5:1 | A5:2 F#5:1 | G5:1 F#5:1 D5:1 | E5:2 C#5:1', 'D5:2 A4:1 | B4:2 D5:1 | C#5:2 E5:1 | D5:3']
MJc = 'D:3 Gmaj7:3 D/F#:3 Em:3 | D:3 Bm:3 D/F#:3 Asus4:1.5 A:1.5 | Bm:3 F#m:3 Gmaj7:3 A:3 | Bm:3 Em7:3 A7:3 D:3'
def theme(p, t, L=TH, v=84, tr=0, lo=60, hi=100, k=1.):
    """the tune with a breath in every phrase; k stretches time"""
    for i, s in enumerate(L):
        s2 = ' '.join((f'{w.split(":")[0]}:{float(w.split(":")[1]) * k}' if ':' in w else w) for w in s.replace('|', ' ').split()); p.mel(t, s2, v + (0, 3, 7, 1)[i], tr); d = 12 * k
        if p.expr or p.name in ('vln',): p.swell(t, t + d * .62, lo + (0, 6, 14, 4)[i], hi + (0, 6, 14, 0)[i]); p.swell(t + d * .62, t + d, hi + (0, 6, 14, 0)[i], lo + (6, 14, 4, -6)[i])
        t += d
    return t
def at(ch, t0): return [(t + t0, d, c) for t, d, c in ch]
def tr_ch(s, n):
    N = 'C C# D Eb E F F# G Ab A Bb B'.split(); o = []
    for w in s.replace('|', ' ').split():
        c, d = w.split(':'); a = c.split('/'); m = re.fullmatch(r'([A-G](?:#|b)?)(.*)', a[0]); f = lambda x: N[(pitch(x + '4') + n) % 12]; o.append(f(m[1]) + m[2] + ('/' + f(a[1]) if len(a) > 1 else '') + ':' + d)
    return ' '.join(o)

def title():
    S = Score(74, 168, 11, tail=6); pads, vln, vc, cb, hp, hn, ah, oo, box, timp, k = [P(S, x) for x in 'pads vln vc cb hp hn ah oo box timp'.split()] + [kit(S)]; ob = P(S, 'eh')
    a = chords('Dm:6 Bb/D:6 Gm/D:6 Asus4:3 A:3'); c1 = at(chords(THc), 24); br = at(chords('Bb:3 C:3 Dm:3 F:3 | Gm:3 Bb:3 Asus4:3 A:3'), 72); c2 = at(chords(THc), 96); out = at(chords('Bbmaj7:6 F/A:6 Gm:6 Asus4:3 A:3'), 144); full = a + c1 + br + c2 + out
    S.pad(pads, a + c1, 4, 48, 72, 56, (40, 66)); S.pad(pads, br + c2, 5, 48, 79, 66, (62, 96)); S.pad(pads, out, 4, 48, 72, 54, (34, 58)); S.bass(cb, full, 36, 68); cb.level(0, 58); cb.swell(72, 96, 60, 92); cb.level(140, 70); cb.swell(144, 166, 66, 44)
    S.arp(hp, a + c1, [0, 2, 3, 4, 3, 2], .5, 45, 76, 54); S.arp(hp, br + c2, [0, 2, 4, 6, 4, 2], .5, 45, 84, 60); S.arp(hp, out, [0, 2, 3, 5, 3, 2], .5, 45, 79, 48); vc.mel(9, 'A3:1.5 G3:.5 F3:1 | G3:3 | r:3 | E3:3', 70); vc.swell(9, 24, 52, 74)
    theme(vc, 24, v=78, tr=-12, lo=62, hi=94); ob.mel(36, 'r:9 A4:1 B4:1 C#5:1', 62); ob.mel(48, 'D5:3 | C5:3 | Bb4:3 | G4:3', 60); ob.swell(45, 60, 44, 66)
    hn.mel(72, 'D4:2 F4:1 | G4:2 E4:1 | F4:3 | A4:3 | Bb4:2 A4:1 | G4:2 F4:1 | E4:3 | C#4:3', 82); hn.swell(72, 92, 52, 100); hn.swell(92, 96, 100, 80); vln.mel(84, 'D5:2 F5:1 | D5:2 Bb4:1 | A4:3 | E5:3', 74); vln.swell(84, 96, 70, 112)
    theme(vln, 96, v=92, tr=12 - 12, lo=88, hi=118); theme(P(S, 'vln', pan=52, vol=84), 96, v=84, tr=12, lo=70, hi=100); hn.mel(96, 'D4:3 | D4:2 C4:1 | A3:3 | G3:3 | F4:3 | F4:2 G4:1 | C5:3 | A4:3 | Bb4:3 | A4:3 | Bb4:2 A4:1 | G4:3 | F4:3 | G4:3 | E4:3 | F4:3', 80); hn.swell(96, 132, 74, 100); hn.swell(132, 146, 100, 48)
    S.pad(ah, c2, 4, 57, 77, 66, (56, 92)); S.pad(oo, a, 2, 57, 69, 58, (30, 60)); S.roll(timp, 91.5, 96, pitch('A2'), 26, 96); timp.note(96, 2, 'D3', 104); timp.note(108, 1, 'D3', 84); timp.note(120, 1, 'Bb2', 84); timp.note(132, 1, 'A2', 88); timp.note(141, 2, 'D3', 80); k.note(96, 4, CR, 84); k.note(120, 4, CR2, 66)
    box.mel(144, 'A5:2 D6:1 | F6:2 E6:1 | D6:1 C6:1 A5:1 | C6:3 | r:3 | Bb5:1 A5:1 G5:1 | A5:3', 62); S.layers += [(glass(S, a + c1, .8, 69, 88), .55, .7), (glass(S, out, 1., 69, 88), .6, .7), (air(S, .5, 700), 1, .3), (booms(S, [(96, 1.), (120, .7)], .5), .8, .4)]; return S, dict(lufs=-18, rt=3.1)

def intro(): # the last night: it only has to hold its breath until the sword comes down
    S = Score(60, 30, 12, tail=5); vc, cb, oo, hp, solo = [P(S, x) for x in 'vc cb oo hp solo'.split()]; n = chords('Dm:7 Bbmaj7:6 Gm/D:8 Asus4:9'); S.pad(oo, n, 3, 50, 65, 60, (30, 68)); S.bass(cb, n, 38, 66); cb.level(0, 62)
    vc.mel(2, 'A3:2 D4:1 | F4:2 E4:1 | D4:1 C4:1 A3:1 | C4:3 | r:2 | D4:2 Bb3:1 | G3:4 | A3:6', 76); vc.swell(2, 9, 62, 94); vc.swell(9, 16, 90, 60); vc.swell(16, 28, 66, 40); S.arp(hp, n, [0, None, 2, None, 3, None, 4, None], .5, 50, 76, 44, 3); solo.mel(9.5, 'A5:4 | G5:3 | D5:4', 40); solo.swell(9.5, 13, 34, 62); solo.swell(13, 22, 62, 24)
    S.layers += [(drone(S, ['D2', 'A2', 'D3'], .7, grow=[(0, .6), (12, 1.4), (30, .5)]), .8, .4), (air(S, .9, 500), 1, .3), (glass(S, n, 1.2, 69, 86), .6, .7), (rise(S, [(6, 13.2)], .35), .6, .5)]; return S, dict(lufs=-21, rt=3.6, loop=False)

def wound(): # begins on the blow itself; three beats are one oath-taker
    S = Score(60 / .76, 47.5, 13, tail=6.5); pads, vc, cb, hn, ah, oo, tbn, tuba, timp, taiko, k, lowf, solo, hp, tpt, fl = [P(S, x) for x in 'pads vc cb hn ah oo tbn tuba timp taiko'.split()] + [kit(S)] + [P(S, x) for x in 'lowf solo hp tpt fl'.split()]
    w = chords('Dm:3.9 Bb:3.93'); g = at(chords('Gm:3 Dm/F:3 Eb:3 Bb/D:3 Asus4:1.5 A:1.5'), 7.83); e = at(chords('Dm:3 Bb:3 F:3 C:3.9'), 22.83); z = at(chords('Bbmaj7:3 F/A:3 Gm9:3 Dadd9:2.8'), 35.73)
    S.pad(ah, w, 5, 50, 81, 100, (122, 112)); S.pad(pads, w, 5, 48, 79, 92, (118, 110)); hn.mel(0, 'D4:2 A4:1.9 | F4:2 D4:1.93', 110); hn.swell(0, 7.8, 124, 84); tbn.mel(0, 'D3:3.9 | Bb2:3.93', 108); tbn.swell(0, 7.8, 120, 76); S.bass(tuba, w, 33, 100, True); tuba.swell(0, 7.8, 120, 80); S.bass(cb, w, 34, 96); cb.level(0, 116); timp.note(0, 3, 'D3', 127); timp.note(1.5, 1, 'D3', 70); timp.note(3.9, 2, 'Bb2', 108); S.roll(timp, 6.3, 7.8, pitch('D3'), 40, 100); k.note(0, 6, CR, 118); k.note(0, 5, CR2, 96); taiko.note(0, 2, 41, 124); taiko.note(3.9, 2, 41, 100)
    S.ost(lowf, g, [(0, 16), 0, (1, 6), 0, (2, 10), 1], .5, 38, 82, .72); S.pad(pads, g, 4, 50, 76, 70, (70, 104)); hn.mel(7.83, 'D4:1.5 G4:1.5 | A4:1 F4:1 D4:1 | Bb4:1.5 G4:1.5 | F4:1 Bb4:2 | A4:1.5 A4:1.5', 100); hn.swell(7.83, 21, 90, 120); tpt.mel(13.83, 'G4:1.5 Bb4:1.5 | D5:1 Bb4:2 | D5:1.5 C#5:1.5', 88); tpt.swell(13.83, 22, 78, 112); S.pad(ah, g[2:], 4, 57, 79, 84, (78, 116)); S.bass(tuba, g, 33, 90); tuba.level(7.83, 92)
    for i in range(5): t = 7.83 + i * 3; [taiko.note(t + q, .5, n, v) for q, n, v in ((0, 43, 104 + 4 * i), (1, 47, 64), (1.5, 43, 86), (2.5, 47, 74))]
    S.roll(timp, 19.83, 22.6, pitch('A2'), 40, 116); k.note(19.83, 2, CR2, 70)
    S.pad(pads, e, 3, 50, 70, 52, (30, 54)); S.bass(cb, e, 38, 60); cb.level(22.83, 54); S.arp(hp, e + z, [0, 2, 3, 4, 3, 2], .5, 50, 79, 48); solo.mel(22.83, 'A4:2 D5:1 | F5:2 E5:1 | D5:1 C5:1 A4:1 | C5:3.6', 78); solo.swell(22.83, 28, 62, 92); solo.swell(28, 36, 90, 46)
    S.pad(oo, z, 3, 57, 74, 54, (28, 60)); S.pad(pads, z, 4, 50, 74, 54, (36, 66)); S.bass(cb, z, 38, 58); fl.mel(35.73, 'r:1 F5:1 A5:1 | C6:2 A5:1 | Bb5:1 A5:1 G5:1 | F#5:3.4', 66); fl.swell(36, 42, 54, 82); fl.swell(42, 48, 80, 36)
    S.layers += [(booms(S, [(0, 3.), (3.9, 1.6)] + [(7.83 + 3 * i, 1.6) for i in range(5)] + [(22.83, 1.6)], 1., 44, 1.7), .9, .4), (rise(S, [(17, 22.7)], .6), .7, .5), (glass(S, e + z, 1.1, 69, 88), .55, .7), (air(S, .8, 520), 1, .3)]; return S, dict(lufs=-16.5, rt=3.2, loop=False)

def r1():
    S = Score(60, 112, 21); pads, fl, eh, vc, cb, hp, oo, pizz, vln = [P(S, x) for x in 'pads fl eh vc cb hp oo pizz vln'.split()]
    A = 'Dadd9:4 C/D:4 G/D:4 D:4 | Bm7:4 Gmaj7:4 Em7:4 A7sus4:4'; B = 'Gmaj7:4 D/F#:4 Em9:4 Bm7:4 | G:4 A7sus4:4 D:4 Dadd9:4'; C = 'Fmaj7:4 C/E:4 G/D:4 Dsus4:2 D:2'
    a, b, c, d = chords(A), at(chords(B), 32), at(chords(C), 64), at(chords(A), 80); S.pad(pads, a, 4, 50, 72, 54, (34, 60)); S.pad(pads, b, 4, 50, 74, 56, (40, 70)); S.pad(pads, c, 5, 48, 76, 60, (48, 82)); S.pad(pads, d, 4, 50, 74, 54, (40, 62)); S.bass(cb, a + b + c + d, 38, 60); cb.level(0, 52); cb.swell(56, 72, 52, 72); cb.swell(76, 90, 70, 50)
    S.arp(hp, a + d, [0, None, 2, None, 4, None, 3, None, 5, None, None, None, None, None, None, None], .5, 50, 84, 52, 3); S.arp(hp, b + c, [0, 2, 4, None, 3, 5, None, None], .5, 50, 84, 52, 3)
    fl.mel(0, 'r:5 A4:1 D5:1.5 E5:.5 | r:0 E5:2 D5:1 C5:1 | B4:3 r:1', 72); fl.swell(5, 9, 60, 84); fl.swell(9, 16, 84, 52); fl.mel(16, 'r:1 F#4:1 B4:1.5 C#5:.5 | D5:2 B4:2 | G4:1 A4:1 B4:2 | A4:3 r:1', 70); fl.swell(17, 24, 56, 82); fl.swell(24, 32, 82, 46)
    eh.mel(32, 'r:1 D5:1.5 C#5:.5 B4:1 | A4:3 F#4:1 | G4:1 F#4:1 E4:2 | F#4:3 r:1 | B4:1.5 C#5:.5 D5:2 | E5:2 D5:2 | D5:3 r:1', 74); eh.swell(32, 42, 54, 82); eh.swell(42, 48, 80, 54); eh.swell(48, 56, 60, 90); eh.swell(56, 62, 88, 44)
    vc.mel(64, 'A3:2 C4:2 | G3:1 C4:1 E4:2 | D4:3 B3:1 | A3:4', 80); vc.swell(64, 74, 66, 96); vc.swell(74, 80, 92, 54); vln.mel(64, 'C5:4 | E5:2 G5:2 | B4:2 D5:2 | G5:2 F#5:2', 58); S.pad(oo, c, 3, 60, 74, 52, (26, 58))
    fl.mel(80, 'r:1 A4:1 D5:1 F#5:1 | E5:2 D5:1 C5:1 | D5:2 B4:2 | A4:3 r:1 | r:1 F#5:1 E5:1 D5:1 | B4:2 D5:2 | G4:1 B4:1 D5:2 | E5:3 r:1', 74); fl.swell(80, 88, 60, 90); fl.swell(88, 95, 88, 50); fl.swell(96, 104, 58, 84); fl.swell(104, 112, 82, 40); vc.mel(96, 'B2:4 | D3:3 F#3:1 | G3:3 E3:1 | D3:2 E3:2', 62); vc.level(96, 60)
    S.layers += [(glass(S, a + b + c + d, 1., 69, 86, .6), .42, .7)]; return S, dict(lufs=-22, rt=2.9)

def r2():
    S = Score(66, 120, 22); cel, vib, oo, cb, pads, hp, trem, vc, box = [P(S, x) for x in 'cel vib oo cb pads hp trem vc box'.split()]
    A = 'Bm9:6 Gmaj7:6 Em9:6 F#m7:6 | Bm9:6 Dmaj7:6 Gmaj7:6 F#sus4:3 F#:3'; B = 'Ebmaj7:6 Bm:6 Gm:6 D/F#:6 | Bbmaj7:6 F#m7:6 Gmaj7:6 F#7:6'; C = 'Bm9:6 Gmaj7:6 Em9:6 F#sus4:3 F#:3'; a, b, c = chords(A), at(chords(B), 48), at(chords(C), 96)
    S.arp(cel, a + c, [0, 2, 4, 6, 4, 2], .5, 71, 98, 50, 3, 1); S.arp(cel, b, [6, 4, 2, 0, 2, 4], .5, 70, 98, 48, 3, 1); S.arp(vib, a + b + c, [0, None, None, None, None, None, 2, None, None, None, None, None], .5, 59, 78, 50, 5); S.bass(cb, a + b + c, 35, 62); cb.level(0, 52); S.pad(pads, a + b + c, 3, 54, 71, 50, (28, 56))
    oo.mel(0, 'r:6 F#5:4 D5:2 | B4:4 D5:2 | C#5:6 | F#5:4 A5:2 | F#5:6 | D5:3 C#5:3 | C#5:6', 74); [oo.swell(6 + i * 12, 12 + i * 12, 46, 84) or oo.swell(12 + i * 12, 18 + i * 12, 84, 46) for i in range(4)]
    vc.mel(48, 'Bb3:4 D4:2 | F#3:6 | G3:4 Bb3:2 | A3:6 | D4:4 F4:2 | C#4:6 | B3:3 D4:3 | C#4:3 A#3:3', 76); [vc.swell(48 + i * 12, 55 + i * 12, 54, 92) or vc.swell(55 + i * 12, 60 + i * 12, 92, 54) for i in range(4)]; S.pad(oo, b, 3, 62, 78, 54, (26, 58)); S.pad(trem, b, 3, 66, 83, 46, (20, 48))
    for t in (0, 24, 48, 72, 96): [hp.note(t + i * .11, 5, p, 46 + i, 1) for i, p in enumerate([q for q in range(47, 90) if q % 12 in (11, 1, 2, 4, 6, 9)][::1])]
    oo.mel(96, 'F#5:4 E5:2 | D5:6 | B4:4 G4:2 | C#5:3 A#4:3', 70); oo.swell(96, 106, 50, 80); oo.swell(106, 120, 80, 38); box.mel(108, 'F#6:.5 D6:.5 B5:2 | r:3 | C#6:.5 A#5:.5 F#5:2', 44)
    S.layers += [(glass(S, a + b + c, 1.3, 71, 90, .7), .55, .8), (air(S, .5, 1200, seed=8), 1, .4)]; return S, dict(lufs=-22, rt=3.6, bus={'bell': (3.2, .62, 160), 'solo': (.9, .5, 120)})

def r3():
    S = Score(60, 112, 23); eh, vc, cb, trem, taiko, sha, hn, pads, vln, bn, hp = [P(S, x) for x in 'eh vc cb trem taiko sha hn pads vln bn hp'.split()]
    A = chords('C#5b9:8 D:4 C#:4 | C#5b9:4 Bm/D:4 D:4 C#:4'); B = at(chords('F#m:8 D:8 E:8 C#sus4:4 C#:4'), 48); A2 = at(chords('C#5b9:8 D:4 C#:4 | C#5b9:4 Bm/D:4 D:4 C#:4'), 80); base = at(chords('C#5:16'), 32)
    for q in (A, base, A2): S.pad(trem, q, 3, 49, 66, 54, (30, 58)); S.bass(cb, q, 37, 70, False)
    cb.level(0, 66); S.pad(pads, B, 4, 50, 74, 62, (46, 84)); S.bass(cb, B, 35, 70); eh.mel(0, 'r:2 C#4:.5 D4:.5 F4:.5 G#4:2.5 r:.5 A4:.5 G#4:.5 F4:.5 | F#4:2.5 r:.5 F4:.5 D4:.5 C#4:3 r:1 | G#4:1.5 A4:.5 B4:1 A4:1 | G#4:.5 F#4:1.5 F4:.5 D4:1.5 | F#4:1 F4:.5 D4:.5 E4:1 D4:1 | C#4:3 r:1', 78)
    for i in range(4): eh.swell(i * 8, i * 8 + 4, 58, 92); eh.swell(i * 8 + 4, i * 8 + 8, 92, 50)
    sha.mel(33, 'C#5:.25 G#5:2.5 F#5:.5 F5:.75 r:2 | D5:.25 F5:.5 C#5:3 r:2.25 | G#4:.25 C#5:3', 70); sha.swell(33, 35, 60, 96); sha.swell(35, 38, 96, 40); sha.swell(39, 41, 60, 88); sha.swell(41, 44, 88, 40); sha.level(45, 70); hn.mel(32, 'C#3:4 | D3:4 | C#3:4 | r:4', 64); hn.swell(32, 38, 40, 78); hn.swell(38, 46, 78, 34)
    vln.mel(48, 'A4:3 G#4:1 | F#4:4 | F#4:2 A4:2 | D5:3 C#5:1 | B4:3 A4:1 | G#4:2 E4:2 | F#4:2 G#4:2 | F4:4', 82); vln.swell(48, 66, 64, 108); vln.swell(66, 80, 108, 60); vc.mel(48, 'F#3:4 | C#3:4 | D3:4 | F#3:3 E3:1 | E3:4 | B3:3 G#3:1 | C#3:4 | C#3:4', 74); vc.swell(48, 66, 58, 90); vc.swell(66, 80, 90, 56)
    bn.mel(80, 'r:2 C#3:.5 D3:.5 F3:.5 G#3:2.5 r:.5 A3:.5 G#3:.5 F3:.5 | F#3:2.5 r:.5 F3:.5 D3:.5 C#3:3 r:1', 74); bn.swell(80, 86, 56, 88); bn.swell(86, 96, 86, 50); eh.mel(96, 'G#4:1.5 A4:.5 B4:1 C#5:1 | D5:.5 C#5:1.5 B4:.5 A4:1.5 | G#4:1 F4:.5 D4:.5 F4:2 | C#4:4', 78); eh.swell(96, 103, 58, 96); eh.swell(103, 112, 94, 42)
    for t in range(0, 48, 8): taiko.note(t, 2, 43, 58); taiko.note(t + .75, 1, 43, 40); taiko.note(t + 6, 1, 47, 30)
    for t in range(48, 80, 4): taiko.note(t, 2, 43, 50)
    for t in range(80, 112, 8): taiko.note(t, 2, 43, 60); taiko.note(t + .75, 1, 43, 42); taiko.note(t + 5, 1, 45, 34); taiko.note(t + 5.5, 1, 45, 40)
    S.arp(hp, B, [0, 2, 4, 5, 4, 2, 3, 2], .5, 49, 78, 46, 3); S.layers += [(drone(S, ['C#2', 'G#2', 'C#3'], 1.), .8, .3), (air(S, .8, 420, seed=4), 1, .3), (booms(S, [(0, .6), (32, .8), (48, .6), (80, .7)], 1., 44, 1.7), .7, .4)]; return S, dict(lufs=-21.5, rt=2.6, dark=1.3)

def r4():
    S = Score(52, 100, 24); pn, vln, oo, hn, cb, tub, pads, vc = [P(S, x) for x in 'pn vln oo hn cb tub pads vc'.split()]
    A = 'Am9:8 Fmaj7:8 Cmaj7/E:8 Em9:8 | Dm9:8 Am9/C:8 Fmaj7:8 Esus4:4 Em:4'; C = 'Fmaj7:8 G:4 Am:4 | Dm9:8 Em7:8 | Am9:4'; a, c = chords(A), at(chords(C), 64); S.pad(oo, a + c, 3, 57, 74, 54, (26, 62)); S.pad(pads, a + c, 3, 48, 64, 48, (26, 48)); S.bass(cb, a + c, 34, 60); cb.level(0, 48)
    for t, d, ch in a + c:
        r = ch.low(41); L = [r, r + 7, *[p for p in ch.near(r + 12, 84)]]; q = [0, 1, 3, 4, 6, 7]
        for i, k in enumerate(q[:4 if d < 8 else 6]): pn.note(t + (0, .5, 1, 1.5, 2.5, 4)[i], 6, L[min(k, len(L) - 1)], (56, 44, 46, 48, 52, 50)[i], 1)
    vln.mel(0, 'E6:16 | G5:8 B5:8 | A5:8 C6:8 | E6:8 | B5:8', 40); vln.level(0, 58); vln.swell(16, 32, 50, 70); vln.swell(32, 64, 70, 48); hn.mel(8, 'r:2 E4:2 A4:3 G4:1 | E4:4 r:2 | B3:2 D4:2 G4:3 F#4:1 | E4:4 r:3', 72); hn.swell(10, 15, 44, 78); hn.swell(15, 21, 78, 36); hn.swell(24, 29, 44, 74); hn.swell(29, 35, 74, 34)
    vc.mel(40, 'E3:2 G3:2 B3:3 A3:1 | A3:4 G3:2 F3:2', 66); vc.mel(56, 'E3:8', 62); vc.swell(40, 47, 48, 82); vc.swell(47, 64, 82, 40); hn.mel(64, 'C4:3 E4:1 A4:4 | B4:3 G4:1 A4:4 | F4:3 A4:1 E5:4 | D5:4 B4:4', 78); hn.swell(64, 84, 54, 96); hn.swell(84, 97, 94, 36); vln.mel(64, 'A5:8 | D6:4 C6:4 | F6:8 | G5:4 B5:4 | E6:4', 50); vln.swell(64, 82, 56, 88); vln.swell(82, 100, 86, 40)
    for t in (0, 32, 64, 96): tub.note(t, 8, 'A3' if t != 64 else 'F3', 46)
    S.layers += [(glass(S, a + c, 1.2, 74, 93, .6, 6), .5, .8), (air(S, 1.3, 760, 1.2, 9, .045), 1, .35)]; return S, dict(lufs=-22.5, rt=4.0, bus={'bell': (3.6, .7, 120), 'str': (1.7, .5, 45)})

def r5():
    S = Score(58, 112, 25); org, ah, hn, cb, tub, pads, trem, timp, vc, oo, church = [P(S, x) for x in 'org ah hn cb tub pads trem timp vc oo church'.split()]
    A = 'Dm:4 Bb:4 F:4 C:4 | Gm:4 Dm/F:4 Em7b5:4 A:4'; B = 'Dm:4 Bb:4 F/A:4 C/G:4 | Bb:4 Gm6:4 A7sus4:4 A7:4'; C = 'Bbmaj7:4 C:4 Am7:4 Dm:4 | Gm7:4 Bb/F:4 E7:4 A:4'; a, b, c, d = chords(A), at(chords(B), 32), at(chords(C), 64), at(chords('Dm:4 Gm/D:4 A7/D:4 Dm:4'), 96)
    S.pad(org, a + b, 4, 50, 74, 58, (52, 64)); S.pad(org, d, 5, 50, 74, 58, (58, 50)); S.bass(cb, a + b + c + d, 34, 74); cb.level(0, 70); S.pad(ah, a, 4, 55, 74, 58, (32, 66)); S.pad(ah, b, 5, 55, 79, 72, (56, 98)); S.pad(oo, c, 4, 57, 76, 58, (36, 70)); S.pad(ah, d, 4, 55, 74, 58, (52, 36)); S.pad(pads, b + c, 4, 50, 74, 56, (44, 76)); S.pad(trem, c, 3, 66, 82, 48, (22, 54))
    hn.mel(0, 'r:4 | r:4 | A3:3 C4:1 | G4:3 E4:1 | D4:2 Bb3:2 | A3:3 D4:1 | Bb3:2 G3:2 | A3:4', 74); hn.swell(8, 16, 50, 84); hn.swell(16, 32, 84, 48); hn.mel(32, 'A3:3 D4:1 | F4:3 E4:1 | D4:1.5 C4:1.5 A3:1 | C4:4 | F4:3 G4:1 | Bb4:2 G4:2 | A4:2 D4:2 | E4:2 C#4:2', 92); hn.swell(32, 52, 78, 108); hn.swell(52, 64, 108, 60); vc.mel(64, 'A3:3 F3:1 | G3:3 E3:1 | C4:3 A3:1 | F3:4 | Bb3:3 G3:1 | D4:3 Bb3:1 | G#3:2 B3:2 | C#4:4', 80); vc.swell(64, 80, 58, 92); vc.swell(80, 96, 92, 54); hn.mel(96, 'A3:3 D4:1 | D4:2 Bb3:2 | C#4:3 E4:1 | D4:4', 66); hn.swell(96, 112, 66, 34)
    for t in range(0, 112, 16): tub.note(t, 8, 'D4', 56); church.note(t + 8, 8, 'A3', 36)
    S.roll(timp, 29, 32, pitch('A2'), 20, 84); timp.note(32, 2, 'D3', 92); timp.note(48, 2, 'Bb2', 74); timp.note(56, 2, 'A2', 70); S.layers += [(glass(S, c, 1., 69, 88), .5, .7), (air(S, .5, 600, seed=6), 1, .3), (booms(S, [(32, 1.), (48, .7)], .8, 45, 1.6), .7, .4)]; return S, dict(lufs=-20, rt=4.2)

def void():
    S = Score(62, 108, 26); box, oo, cb, cel, vc = [P(S, x) for x in 'box oo cb cel vc'.split()]
    h = chords('Dmmaj7:12 Bbmaj7:12 Gm9:12 A7sus4:12 | Dm9:12 Ebmaj7:12 Bbmaj7:12 A7sus4:6 A7:6 | Dmmaj7:12'); S.pad(oo, h, 3, 50, 67, 54, (20, 52)); S.bass(cb, h, 34, 58); cb.level(0, 50)
    box.mel(6, 'A5:2 D6:1 | F6:2 E6:1 | D6:1 C#6:1 A5:1 | r:6 | A5:2 D6:1 | F6:2 G6:1 | A6:3 | r:9', 58); box.mel(48, 'F6:2 G6:1 | A6:2 F6:1 | r:3 | G6:1 F6:1 D6:1 | r:3 | Eb6:3 | r:3 | D6:2 A5:1 | Bb5:2 D6:1 | r:3 | A5:3 | r:3 | r:3 | r:3 | C#6:3', 54); box.mel(96, 'A5:2 D6:1 | r:3 | C#6:3', 46); vc.mel(60, 'Bb2:6 | G3:6 | F3:6 | D3:6 | E3:8', 60); vc.swell(60, 74, 40, 74); vc.swell(74, 92, 74, 34); cel.mel(33, 'A6:.5 E6:.5 D6:2 | r:21 | D7:.5 Bb6:.5 G6:2 | r:24 | A6:.5 F6:.5 E6:2', 40)
    S.layers += [(drone(S, ['D1', 'D2', 'A2'], .62, 15), .9, .3), (glass(S, h, 1.5, 66, 88, .8, 12), .7, .8), (air(S, 1.1, 340, 1., 14, .035), 1, .4)]; return S, dict(lufs=-22, rt=4.5, dark=1.2, bus={'bell': (4.6, .7, 160), 'choir': (1.9, .6, 110)})

# ------------------------------------------------------------------ battles
def mini():
    S = Score(140, 160, 31, tail=4); lowf, fast, taiko, hn, tbn, tuba, k, timp, ah, trem, br = [P(S, x) for x in 'lowf fast taiko hn tbn tuba'.split()] + [kit(S)] + [P(S, x) for x in 'timp ah trem br'.split()]
    A = chords('Cm:8 Ab:4 Bb:4 | Cm:8 Fm:4 G:4'); B = at(chords('Ab:4 Bb:4 Cm:8 | Fm:4 Db:4 G:8'), 32); A2 = at(A, 64); C = at(chords('Fm:4 Cm/Eb:4 Db:4 Cm:4 | Fm:4 Ab:4 G:8'), 96); D = at(chords('Cm:4 Eb:4 Fm:4 Db:4 | Cm:4 Ab:4 Fm:4 G:4'), 128); F = [(0, 14), 0, (1, 4), 0, (2, 10), 0, (3, 4), 0, (0, 12), 0, (1, 4), 0, (6, 8), 2, 1, 3]
    S.ost(lowf, A + B + A2 + D, F, .25, 38, 78, .8); S.ost(lowf, C, [(0, 12), None, 0, 0, (0, 8), None, 0, 0], .5, 38, 78, .7); S.ost(fast, B + A2 + D, [(0, 10), 2, 1, 2, (3, 6), 2, 1, 2], .25, 62, 62, .8); S.pad(trem, C, 3, 62, 80, 74, (58, 96))
    S.drum(taiko, 0, 24, 4, {43: 'X..x..x.X..x..x.', 47: '....x.......x.xx'}, 84); S.drum(taiko, 96, 8, 4, {43: 'X.......X.......', 47: '............xxxx'}, 80); S.drum(taiko, 128, 8, 4, {43: 'X.xx..x.X.xx..x.', 47: '....X.......X.xx'}, 88)
    for t in (0, 32, 64, 128): k.note(t, 4, CR, 96); timp.note(t, 2, 'C3', 110)
    S.roll(timp, 28, 32, pitch('G2'), 40, 112); S.roll(timp, 124, 128, pitch('G2'), 40, 118); S.roll(timp, 157, 160, pitch('G2'), 50, 112)
    hn.mel(16, 'C4:3 D4:1 | Eb4:3 D4:.5 C4:.5 | Ab3:2 C4:2 | B3:4', 94); hn.mel(32, 'Eb4:3 C4:1 | D4:3 F4:1 | G4:4 | Eb4:4 | Ab4:3 F4:1 | Db4:3 F4:1 | G4:2 F4:2 | D4:4', 96); hn.level(0, 92); hn.swell(32, 60, 88, 112); tbn.mel(0, 'C3:.5 r:2.5 C3:.5 C3:.5 | r:4 | Ab2:.5 r:3.5 | Bb2:.5 r:2.5 B2:.5 r:.5 | C3:.5 r:2.5 C3:.5 C3:.5 | r:4 | F3:.5 r:3.5 | G2:1 r:3', 104); tbn.level(0, 104)
    br.mel(64, 'C4:3 D4:1 | Eb4:3 F4:1 | Ab4:2 Eb4:2 | F4:2 D4:2 | Eb4:3 G4:1 | C5:4 | Ab4:2 F4:2 | G4:4', 96); br.level(64, 100); S.pad(ah, B + A2, 3, 60, 76, 74, (60, 88)); S.pad(ah, C, 4, 60, 79, 84, (74, 108)); tuba.mel(96, 'F2:4 | Eb2:4 | Db2:4 | C2:4 | F2:4 | Ab2:4 | G2:8', 96); tuba.level(96, 98); hn.mel(96, 'C4:2 Ab4:2 | G4:4 | F4:2 Ab4:2 | G4:4 | C5:3 Ab4:1 | Eb5:3 C5:1 | D5:4 | B4:4', 98); hn.swell(96, 128, 92, 118); br.mel(128, 'G4:3 Eb4:1 | Bb4:3 G4:1 | Ab4:3 C5:1 | F4:3 Ab4:1 | G4:3 C5:1 | Eb5:4 | C5:2 Ab4:2 | B4:4', 100); br.level(128, 108); S.bass(tuba, D, 34, 92); tuba.level(128, 96)
    S.layers += [(booms(S, [(t, .9) for t in range(0, 96, 8)] + [(t, 1.2) for t in range(96, 128, 8)] + [(t, 1.) for t in range(128, 160, 8)], .9, 50, .8), .8, .25), (rise(S, [(28, 32), (60, 64), (122, 128), (156, 160)], .6), .6, .4)]; return S, dict(lufs=-16.5, rt=1.9)

def roam():
    S = Score(140, 192, 32, tail=4.5); lowf, fast, hn, tbn, tuba, ah, taiko, timp, k, vln, trem, tpt = [P(S, x) for x in 'lowf fast hn tbn tuba ah taiko timp'.split()] + [kit(S)] + [P(S, x) for x in 'vln trem tpt'.split()]
    A = 'Dm:6 Bb:3 C:3 | Gm:3 Bb:3 Gm:3 A:3'; B = 'Bb:3 C:3 Dm:6 | Gm:3 F/A:3 Bb:3 A:3'; C = 'Dm:3 Gm:3 C:3 F:3 | Bb:3 Em7b5:3 A7:6'; a0, a1, b1, c1, a2, b2, c2, a3 = [at(chords(x), i * 24) for i, x in enumerate([A, A, B, C, A, B, C, A])]; G = [(0, 14), None, 0, (1, 6), 2, 1]
    S.ost(lowf, a0 + a1 + b1 + a2 + b2 + a3, G, .5, 38, 82, .72); S.ost(lowf, c1 + c2, [(0, 12), 1, 2, 3, 2, 1], .5, 38, 78, .8); S.ost(fast, b1 + a2 + b2, [(0, 8), 3, 1, (2, 6), 1, 3], .5, 62, 66, .8); S.ost(fast, c2 + a3, [(2, 8), 1, 3, 0, 3, 1, 2, 1, 3, 0, 3, 1], .25, 62, 64, .8)
    M1 = 'D4:1.5 E4:.5 F4:1 | A4:2 G4:1 | F4:1.5 E4:.5 D4:1 | E4:2 C4:1 | Bb3:1.5 C4:.5 D4:1 | F4:2 D4:1 | G4:1 F4:1 D4:1 | E4:2 C#4:1'; M2 = 'D5:2 Bb4:1 | C5:2 E5:1 | F5:1.5 E5:.5 D5:1 | A4:3 | Bb4:2 G4:1 | C5:2 A4:1 | D5:1 F5:1 D5:1 | E5:3'; M3 = 'A4:2 D5:1 | Bb4:2 D5:1 | E5:2 C5:1 | F5:3 | D5:2 F5:1 | G5:2 E5:1 | C#5:3 | E5:3'
    hn.mel(24, M1, 98); hn.swell(24, 42, 88, 108); tpt.mel(48, M2, 90, -12); vln.mel(48, M2, 98); hn.mel(48, 'F4:3 | G4:3 | A4:3 | D4:3 | G4:3 | A4:3 | F4:3 | A4:3', 88); hn.level(48, 96); tpt.level(48, 88); vln.mel(72, M3, 98); vln.level(72, 118); hn.mel(72, 'F4:3 | G4:3 | G4:3 | A4:3 | Bb4:3 | Bb4:3 | A4:3 | G4:3', 90); hn.level(72, 100); hn.mel(96, M1, 104); tbn.mel(96, M1, 98, -12); hn.level(96, 112); tbn.level(96, 104)
    tpt.mel(120, M2, 96); vln.mel(120, M2, 100, 12); tpt.level(120, 100); hn.mel(120, 'F4:3 | G4:3 | A4:3 | D4:3 | G4:3 | A4:3 | F4:3 | A4:3', 92); vln.mel(144, M3, 104, 12 - 12); hn.mel(144, M3, 100, -12); tpt.mel(144, 'r:18 | A4:3 | C#5:3', 98); S.pad(ah, a1, 3, 57, 74, 70, (48, 76)); S.pad(ah, c1 + a2, 4, 57, 77, 78, (64, 98)); S.pad(ah, c2, 5, 57, 81, 92, (92, 120)); S.pad(trem, a0 + a3, 3, 62, 81, 66, (40, 80)); S.bass(tuba, b1 + c1 + a2 + b2 + c2, 34, 88); tuba.level(48, 88)
    for b in range(0, 64): t = b * 3; [taiko.note(t + q, .5, n, v) for q, n, v in ((0, 43, 108), (1, 47, 66), (1.5, 43, 88), (2.5, 47, 72 if b % 2 else 60))]
    for t in (0, 48, 96, 144): k.note(t, 4, CR, 92); timp.note(t, 2, 'D3', 112)
    for t in (45, 93, 141, 189): S.roll(timp, t, t + 3, pitch('A2'), 44, 112)
    S.layers += [(booms(S, [(b * 6, .9) for b in range(32)], .8, 48, .9), .8, .25), (rise(S, [(20, 24), (44, 48), (90, 96), (138, 144), (188, 192)], .6), .6, .4)]; return S, dict(lufs=-16.5, rt=2.2)

def sahar():
    S = Score(178, 240, 33, tail=4.5); solo, pizz, hp, vc, oo, vln, cb, taiko, cel, trem, k, ah = [P(S, x) for x in 'solo pizz hp vc oo vln cb taiko cel trem'.split()] + [kit(S)] + [P(S, 'ah')]
    A = 'F#m:3 D:3 Bm:3 C#:3 | D:3 Bm:3 C#7:3 F#m:3'; B = 'F#m:3 A:3 E:3 Bm:3 | F#m:3 D:3 C#7:3 F#m:3'; C = 'D:3 A/C#:3 Bm:3 F#m/A:3 | G:3 D/F#:3 Em:3 C#7:3'; seq = [A, A, B, B, C, C, A, B, B, C]; X = [at(chords(x), i * 24) for i, x in enumerate(seq)]; full = sum(X, [])
    for i, x in enumerate(X):
        for t, d, c in x:
            r = c.low(42); vs = c.near(54, 70); lvl = 74 if i in (4, 5) else 88
            vc.note(t, 1.1, r, lvl, 1); cb.note(t, 1.1, r - 12, lvl - 6, 1)
            for q in (1, 2): [pizz.note(t + q, .5, p, lvl - 12, 1) for p in vs[:3]]
            if i not in (4, 5): taiko.note(t, 1, 45, 78); taiko.note(t + 1, .5, 50, 40); taiko.note(t + 2, .5, 50, 48)
            if i in (3, 7, 8): taiko.note(t + 2.5, .5, 50, 56)
    vc.level(0, 92); cb.level(0, 88); M1 = 'C#5:1 F#5:1 G#5:1 | A5:2 G#5:1 | F#5:1 E5:1 D5:1 | C#5:2 G#4:1 | D5:1 F#5:1 A5:1 | B5:2 A5:1 | G#5:1 F#5:1 F5:1 | F#5:3'; M1b = 'C#5:.5 D5:.5 F#5:1 G#5:1 | A5:1.5 B5:.5 G#5:1 | F#5:.5 G#5:.5 E5:1 D5:1 | C#5:1 F5:1 G#5:1 | A5:1 F#5:1 D5:1 | B4:.5 C#5:.5 D5:.5 E5:.5 F#5:1 | G#5:1 B5:1 F5:1 | F#5:3'
    M2 = 'A5:.5 G#5:.5 F#5:.5 G#5:.5 A5:.5 B5:.5 | C#6:2 A5:1 | B5:.5 A5:.5 G#5:.5 A5:.5 B5:.5 C#6:.5 | D6:2 B5:1 | C#6:1 A5:1 F#5:1 | D5:.5 E5:.5 F#5:.5 G#5:.5 A5:.5 B5:.5 | G#5:1 C#6:1 F5:1 | F#5:3'; M3 = 'F#5:3 | E5:2 A5:1 | D5:3 | C#5:2 F#4:1 | B4:2 D5:1 | A5:2 F#5:1 | G5:2 E5:1 | C#5:2 F5:1'
    solo.mel(0, M1, 96); solo.mel(24, M1b, 98); solo.mel(48, M2, 100); solo.mel(72, M2, 104); solo.level(0, 98); solo.level(48, 108); vln.mel(72, M2, 82, -12); solo.mel(96, M3, 84); solo.level(96, 84); oo.mel(96, 'A4:3 | A4:3 | F#4:3 | F#4:3 | D4:3 | F#4:3 | G4:3 | G#4:3', 74); vln.mel(120, M3, 88); solo.mel(120, 'r:1 D6:.5 C#6:.5 A5:1 | r:1 C#6:.5 A5:.5 E5:1 | r:1 B5:.5 A5:.5 F#5:1 | r:1 A5:.5 G#5:.5 F#5:1 | r:1 G5:.5 A5:.5 B5:1 | r:1 A5:.5 B5:.5 D6:1 | r:1 B5:.5 G5:.5 E5:1 | F5:.5 G#5:.5 B5:.5 C#6:.5 D6:.5 C#6:.5', 92); solo.level(120, 100)
    solo.mel(144, M1b, 104); solo.level(144, 112); vln.mel(144, M1, 88, -12); solo.mel(168, M2, 106); vln.mel(168, M2, 92, -12); solo.mel(192, M2, 108); vln.mel(192, M2, 96); vln.mel(216, M3, 96, 0); solo.mel(216, M3, 100, 12); [vln.level(t, v) for t, v in ((0, 90), (72, 92), (120, 104), (144, 100), (192, 112))]
    S.arp(hp, X[4] + X[5], [0, 2, 3, 4, 3, 2], .5, 50, 78, 62); S.arp(cel, X[4] + X[5] + X[9], [0, 2, 4, 3, 2, 1], .5, 73, 95, 44, 2); S.arp(hp, X[8] + X[9], [0, 2, 4, 5, 4, 2], .5, 50, 84, 64); S.pad(oo, X[2] + X[3] + X[7], 3, 61, 78, 66, (48, 78)); S.pad(ah, X[8] + X[9], 4, 57, 78, 84, (78, 112)); S.pad(trem, X[3] + X[6] + X[8], 3, 66, 85, 62, (44, 84))
    for t in (0, 48, 144, 192): k.note(t, 4, CR2, 78)
    S.layers += [(glass(S, X[4] + X[5], 1.3, 73, 92), .6, .7), (booms(S, [(b * 12, .8) for b in range(20) if not 96 <= b * 12 < 144], .7, 52, .8), .8, .25), (rise(S, [(44, 48), (138, 144), (188, 192), (236, 240)], .5), .6, .4)]; return S, dict(lufs=-16.5, rt=2.4)

def dragon():
    S = Score(152, 196, 34, tail=4.5); lowf, tbn, tuba, hn, ah, taiko, timp, k, trem, fast, tpt, bd = [P(S, x) for x in 'lowf tbn tuba hn ah taiko timp'.split()] + [kit(S)] + [P(S, x) for x in 'trem fast tpt bd'.split()]
    b7 = 3.5; mk = lambda s, t0: at(chords(' '.join(f'{c}:{b7}' for c in s.split())), t0); A = 'Cm Cm Db Cm Cm Cm Db Bbm'; B = 'Fm Fm Db Db Cm Cm Db C'; C = 'Ab Ab Db Db Fm Fm G G'; Q = [mk(x, i * 28) for i, x in enumerate([A, A, B, A, C, B, A])]; full = sum(Q, []); O = [(0, 16), 0, (4, 6), (0, 10), 1, (0, 6), 4]
    S.ost(lowf, Q[0] + Q[1] + Q[2] + Q[3] + Q[5] + Q[6], O, .5, 36, 88, .66); S.ost(fast, Q[1] + Q[2] + Q[5] + Q[6], [(0, 8), 0, 4, 0, 3, 0, 4, (1, 8), 0, 4, 0, 3, 4, 0], .25, 60, 66, .7); S.pad(trem, Q[0] + Q[4], 3, 60, 79, 76, (50, 100))
    tbn.mel(28, 'C3:3.5 | Eb3:2 D3:1.5 | Db3:3.5 | C3:3.5 | C3:2 G3:1.5 | F3:2 Eb3:1.5 | Db3:3.5 | Bb2:3.5', 104); tbn.level(28, 110); hn.mel(56, 'C4:3.5 | F4:2 G4:1.5 | Ab4:3.5 | F4:3.5 | G4:2 Eb4:1.5 | C4:3.5 | Db4:2 F4:1.5 | E4:3.5', 104); hn.level(56, 110); tbn.mel(84, 'C3:3.5 | Eb3:2 D3:1.5 | Db3:3.5 | C3:3.5 | C3:2 G3:1.5 | F3:2 Eb3:1.5 | Db3:3.5 | Bb2:3.5', 108); hn.mel(84, 'G4:3.5 | G4:2 F4:1.5 | F4:3.5 | Eb4:3.5 | G4:2 C5:1.5 | Bb4:2 G4:1.5 | Ab4:3.5 | Db4:3.5', 104)
    hn.mel(112, 'C5:3.5 | Eb5:2 C5:1.5 | Db5:3.5 | Ab4:3.5 | C5:2 Ab4:1.5 | F4:2 C5:1.5 | B4:3.5 | D5:3.5', 104); hn.level(112, 114); S.bass(tuba, Q[4], 34, 100); S.bass(tuba, Q[2] + Q[5], 32, 96); tuba.level(0, 104); tpt.mel(140, 'C5:3.5 | F5:2 G5:1.5 | Ab5:3.5 | F5:3.5 | G5:2 Eb5:1.5 | C5:3.5 | Db5:2 F5:1.5 | E5:3.5', 100); tpt.level(140, 104); hn.mel(140, 'C4:3.5 | F4:2 G4:1.5 | Ab4:3.5 | F4:3.5 | G4:2 Eb4:1.5 | C4:3.5 | Db4:2 F4:1.5 | E4:3.5', 108)
    S.pad(ah, Q[2], 4, 55, 75, 84, (76, 104)); S.pad(ah, Q[4] + Q[5], 5, 55, 80, 96, (98, 122)); [ah.note(168 + b * 3.5, .8, p, 112, 1) or ah.note(168 + b * 3.5 + 2, .5, p, 96, 1) for b in range(8) for p in (60, 63, 67, 72) if b % 4 < 2]; ah.level(168, 118); [ah.note(168 + b * 3.5, 3, p, 104, 1) for b in range(8) for p in (61, 65, 68, 73) if b % 4 == 2]
    for b in range(56): t = b * b7; big = 112 <= t < 140; [taiko.note(t + q, .4, n, v) for q, n, v in (((0, 41, 118), (2, 41, 104), (3, 45, 80)) if big else ((0, 41, 116), (1, 46, 70), (1.5, 41, 98), (2.5, 46, 78), (3, 46, 88)))]; bd.note(t, 1, 41, 96)
    for i in range(7): k.note(i * 28, 4, CR, 100); timp.note(i * 28, 2, 'C3', 112)
    for t in (24.5, 108.5, 136.5, 192.5): S.roll(timp, t, t + 3.5, pitch('G2'), 50, 118)
    S.layers += [(booms(S, [(b * 7, 1.1) for b in range(28)], .9, 44, 1.), .9, .25), (drone(S, ['C2', 'G2'], .8, 17), .5, .2), (rise(S, [(22, 28), (50, 56), (106, 112), (134, 140), (190, 196)], .7), .6, .4)]; return S, dict(lufs=-16, rt=2.2, dark=1.1)

def eitan():
    S = Score(78, 128, 35, tail=5.5); tbn, tuba, hn, ah, timp, k, trem, lowf, oo, vc, bd, pads, tub = [P(S, x) for x in 'tbn tuba hn ah timp'.split()] + [kit(S)] + [P(S, x) for x in 'trem lowf oo vc bd pads tub'.split()]
    A = 'Bbm:8 Db/F:4 Gb:2 F:2 | Gb:4 Ebm:4 F:4 Bbm:4'; B = 'Ebm:4 Bbm/Db:4 Gb:4 Db:4 | Ebm:4 Cm7b5:4 Fsus4:4 F:4'; C = 'Db:4 Ab/C:4 Bbm:4 F/A:4 | Gb:4 Db/F:4 Ebm:4 F:4'; a, b, c, d = chords(A), at(chords(B), 32), at(chords(C), 64), at(chords(A), 96); S.ost(lowf, a + b + d, [(0, 14), None, 0, 0, (1, 4), None, 0, (4, 6)], .5, 34, 80, .7); S.pad(trem, a + b, 3, 61, 82, 72, (46, 94)); S.pad(trem, d, 4, 61, 85, 80, (76, 112))
    M = 'Bb2:3 C3:1 | Db3:4 | F3:3 Eb3:1 | Db3:2 C3:2 | Gb3:3 F3:1 | Eb3:4 | F3:2 A2:2 | Bb2:4'; tbn.mel(0, M, 106); tuba.mel(0, M, 102, -12); hn.mel(0, M, 96); tbn.level(0, 108); tuba.level(0, 106); hn.level(0, 98); hn.mel(32, 'Bb3:3 Eb4:1 | F4:4 | Gb4:3 Bb4:1 | Ab4:4 | Gb4:3 Eb4:1 | Gb4:4 | F4:2 Bb4:2 | A4:4', 104); hn.swell(32, 60, 92, 122); S.bass(tuba, b, 32, 96); S.bass(tbn, b, 44, 88); S.pad(ah, b, 5, 53, 78, 90, (84, 118))
    S.pad(pads, c, 4, 49, 73, 62, (44, 76)); vc.mel(64, 'F3:3 Ab3:1 | C4:2 Ab3:2 | Db4:3 Bb3:1 | A3:4 | Bb3:3 Db4:1 | F4:2 Db4:2 | Gb3:2 Bb3:2 | A3:4', 84); vc.swell(64, 84, 66, 100); vc.swell(84, 96, 100, 76); S.pad(oo, c, 3, 60, 77, 60, (36, 74)); tub.note(64, 8, 'Db4', 60); tub.note(80, 8, 'Gb4', 56); hn.mel(80, 'Db4:4 | F4:4 | Eb4:2 Gb4:2 | F4:4', 78); hn.swell(80, 96, 58, 112)
    tbn.mel(96, M, 112); tuba.mel(96, M, 106, -12); hn.mel(96, M, 108, 12); tbn.level(96, 118); tuba.level(96, 112); hn.level(96, 116); S.pad(ah, d, 5, 53, 82, 100, (104, 124))
    for r0, r1, L in ((0, 8, .9), (8, 16, 1.), (24, 32, 1.1)):
        for b_ in range(r0, r1): t = b_ * 4; [timp.note(t + q, 1, p, min(127, v * L)) for q, p, v in ((0, 'Bb2', 112), (1.5, 'Bb2', 70), (2, 'F2', 100), (3.5, 'F2', 66))]; bd.note(t, 2, 38, 110 * min(1.1, L)); bd.note(t + 2, 2, 38, 96)
    for t in (0, 32, 96): k.note(t, 5, CR, 104)
    for t in (28, 60, 92): S.roll(timp, t, t + 4, pitch('F2'), 40, 122)
    S.layers += [(booms(S, [(b_ * 4, 1.3) for b_ in list(range(16)) + list(range(24, 32))] + [(b_ * 4 + 2, .8) for b_ in list(range(16)) + list(range(24, 32))], 1., 40, 1.5), 1., .3), (air(S, .9, 700, seed=19), 1, .3), (rise(S, [(26, 32), (56, 64), (88, 96), (122, 128)], .8), .7, .4)]; return S, dict(lufs=-16, rt=3.2)

def king():
    S = Score(118, 192, 36, tail=5); org, ah, tpt, hn, tbn, tuba, fast, lowf, taiko, timp, wood, vln, k, pads, church = [P(S, x) for x in 'org ah tpt hn tbn tuba fast lowf taiko timp wood vln'.split()] + [kit(S)] + [P(S, 'pads'), P(S, 'church')]
    A = 'Dm:4 Bb:4 F:4 C:4 | Dm:4 Bb:4 F/A:4 A:4'; B = 'Bb:4 F/A:4 Gm7:4 C:4 | Dm/A:4 Gm:4 A7:4 Dm:4'; C = 'Gm:4 Dm:4 Eb:4 Bb/D:4 | Gm/Bb:4 Edim7:4 A7sus4:4 A7:4'; I0 = 'Dm:8 Dm:8'; i0, a1, b1, c1, a2, b2, i2 = chords(I0), at(chords(A), 16), at(chords(B), 48), at(chords(C), 80), at(chords(A), 112), at(chords(B), 144), at(chords('Dm:4 Eb/D:4 Dm:4 A7/C#:4'), 176)
    F1 = 'A4:1.5 A4:.5 D5:2 | F5:3 E5:1 | D5:1 C5:1 A4:2 | C5:4 | A4:1.5 A4:.5 D5:2 | F5:2 G5:2 | A5:3 G5:1 | E5:4'; F2 = 'F5:3 G5:1 | A5:3 F5:1 | G5:1.5 F5:.5 D5:2 | E5:2 C5:2 | D5:3 A4:1 | Bb4:2 D5:2 | C#5:2 E5:2 | D5:4'
    S.ost(lowf, i0 + a1 + b1 + a2 + b2 + i2, [(0, 14), 0, (1, 2), 0, (2, 8), 0, (1, 2), 0], .25, 38, 78, .75); S.ost(fast, b1 + a2 + b2, [(0, 8), 3, 1, 3, (2, 6), 1, 3, 1], .25, 62, 64, .8); tpt.mel(16, F1, 96); tpt.level(16, 96); hn.mel(16, F1, 92, -12); hn.level(16, 100); tpt.mel(48, F2, 100, 0); hn.mel(48, F2, 98, -12); tpt.level(48, 104); hn.level(48, 108); S.bass(tbn, a1 + b1, 46, 92); tbn.level(16, 92); S.bass(tuba, a1 + b1 + a2 + b2, 34, 90); tuba.level(16, 94)
    S.pad(org, i0, 3, 50, 69, 70, (50, 78)); S.pad(org, c1, 5, 50, 77, 88, (92, 110)); S.pad(org, a2 + b2, 5, 50, 77, 78, (78, 94)); S.pad(ah, b1, 4, 57, 77, 80, (70, 98)); S.pad(ah, c1, 5, 55, 79, 92, (86, 116)); S.pad(ah, a2 + b2, 5, 57, 81, 96, (98, 122)); S.pad(pads, a1, 4, 50, 72, 64, (56, 80)); hn.mel(80, 'D4:3 G4:1 | F4:4 | G4:3 Bb4:1 | F4:4 | G4:2 D4:2 | E4:2 Bb4:2 | A4:4 | G4:4', 96); hn.swell(80, 110, 88, 118)
    tpt.mel(112, F1, 104); vln.mel(112, F1, 104, 12); hn.mel(112, F1, 104, -12); tpt.level(112, 112); hn.level(112, 116); vln.level(112, 118); tpt.mel(144, F2, 108); vln.mel(144, F2, 108, 12); hn.mel(144, F2, 106, -12); tpt.level(144, 116); S.bass(tbn, a2 + b2, 46, 100); tbn.level(112, 106)
    for t in range(0, 192): # the clock he will not let move
        if t < 16 or 80 <= t < 112 or t >= 176: wood.note(t, .3, 76 if t % 2 == 0 else 71, 92 if t % 4 == 0 else 74)
    S.drum(taiko, 16, 16, 4, {43: 'X..x..x.X...x.x.', 48: '....x.......x...'}, 84); S.drum(taiko, 112, 16, 4, {43: 'X.xx..x.X.xx..x.', 48: '....X.......X.xx'}, 90); S.drum(k, 112, 16, 4, {SN: 'x..xx.x.x..xx.xx'}, 62)
    for t in (0, 16, 48, 80, 112, 144): k.note(t, 4, CR, 98); timp.note(t, 2, 'D3', 114); church.note(t, 6, 'D3', 74)
    for t in (12, 76, 108, 188): S.roll(timp, t, t + 4, pitch('A2'), 40, 118)
    S.layers += [(booms(S, [(t, 1.) for t in list(range(0, 80, 8)) + list(range(112, 192, 8))] + [(80, 1.4), (96, 1.2)], .9, 46, 1.), .9, .25), (rise(S, [(10, 16), (42, 48), (104, 112), (138, 144), (184, 192)], .7), .6, .4)]; return S, dict(lufs=-16, rt=2.9)

def layla():
    S = Score(152, 288, 37, tail=5.5); fast, lowf, ah, oo, hn, tbn, tuba, taiko, timp, k, vln, box, cel, trem, solo, hp, cb = [P(S, x) for x in 'fast lowf ah oo hn tbn tuba taiko timp'.split()] + [kit(S)] + [P(S, x) for x in 'vln box cel trem solo hp cb'.split()]
    T = tr_ch(THc, 2); slow = ' '.join(f'{w.split(":")[0]}:{float(w.split(":")[1]) * 2}' for w in T.split()); A = chords(slow); Bc = 'Em:3 F:3 Em:3 C:3 | Am:3 F#dim:3 B7:6 | Em:3 G:3 C:3 Am:3 | F:3 F#dim:3 B7:6'; B = at(chords(Bc), 96); B2 = at(chords(Bc), 144); D = at(chords('Em:12 C/E:6 B7sus4:6'), 192); E = at(chords(T + ' ' + ' '.join(T.split()[-0:]) if False else T), 216); Z = at(chords('Em:6 C:6 Am:6 B7:6'), 264)
    S.ost(fast, A, [(0, 8), 1, 2, 6, 2, 1], .5, 64, 60, .85); S.ost(lowf, A[8:], [(0, 10), None, 1, 2, None, 1], .5, 40, 70, .75); S.bass(cb, A, 33, 72); cb.level(0, 78); theme(oo, 0, v=84, tr=2, lo=62, hi=98, k=2.); theme(P(S, 'cel', vol=80), 48, TH[2:], v=56, tr=14, k=2.); vln.mel(48, 'G5:6 | F#5:6 | E5:6 | D5:6 | B4:6 | C5:6 | D#5:6 | E5:6', 66); vln.swell(48, 80, 58, 92); S.pad(trem, A, 3, 64, 83, 58, (30, 66))
    for q, L in ((B, 0), (B2, 1)):
        S.ost(lowf, q, [(0, 16), 0, (4, 4), (2, 10), 1, 0], .5, 40, 86, .72); S.ost(fast, q, [(2, 10), 1, 3, 1, (4, 6), 3, (2, 8), 1, 3, 0, 1, 3], .25, 64, 66 + L * 6, .8); t = q[0][0]; m = 'E4:1.5 F#4:.5 G4:1 | A4:2 C5:1 | B4:3 | G4:2 E4:1 | A4:1.5 B4:.5 C5:1 | A4:2 F#4:1 | D#4:3 | F#4:3 | E4:1.5 F#4:.5 G4:1 | B4:2 D5:1 | C5:2 G4:1 | E5:3 | F5:2 C5:1 | A4:2 C5:1 | B4:3 | D#5:3'; hn.mel(t, m, 104 + 4 * L); hn.level(t, 108 + 6 * L); tbn.mel(t, m, 98, -12); tbn.level(t, 96 + 10 * L); S.bass(tuba, q, 33, 92); tuba.level(t, 96); S.pad(ah, q, 4 + L, 55, 78, 84 + 8 * L, (78 + 14 * L, 108 + 12 * L))
        if L: vln.mel(t, m, 100, 12); vln.level(t, 114)
    for b in range(32): t = 96 + b * 3; [taiko.note(t + a, .4, n, v) for a, n, v in ((0, 43, 114), (.5, 47, 60), (1, 47, 72), (1.5, 43, 96), (2.5, 47, 84))]
    box.mel(192, 'B5:2 E6:1 | G6:2 F#6:1 | E6:1 D6:1 B5:1 | D6:3 | B5:2 E6:1 | G6:2 A6:1 | B6:3 | F#6:3', 72); S.pad(oo, D, 3, 59, 74, 56, (30, 62)); oo.level(191, 60); S.roll(timp, 210, 216, pitch('B2'), 30, 122); S.roll(taiko, 212, 216, 45, 30, 112, .25)
    theme(vln, 216, v=106, tr=14, lo=108, hi=124); theme(hn, 216, v=104, tr=-10, lo=108, hi=122); theme(solo, 216, v=96, tr=14, lo=96, hi=116); S.pad(ah, E, 5, 57, 83, 104, (108, 125)); S.ost(fast, E, [(0, 8), 3, 1, 2, 1, 3, (2, 6), 1, 3, 0, 3, 1], .25, 64, 70, .8); S.ost(lowf, E + Z, [(0, 16), 0, 1, (2, 8), 1, 0], .5, 40, 88, .75); S.bass(tuba, E, 33, 98); tuba.level(216, 104); S.arp(hp, E, [0, 2, 4, 6, 4, 2], .5, 52, 88, 78)
    for b in range(24): t = 216 + b * 3; [taiko.note(t + a, .4, n, v) for a, n, v in ((0, 43, 116), (1, 47, 74), (1.5, 43, 98), (2, 47, 70), (2.5, 47, 86))]
    S.pad(ah, Z, 3, 57, 76, 80, (100, 62)); hn.mel(264, 'G4:6 | E4:6 | C5:6 | D#4:6', 88); hn.swell(264, 288, 104, 64); S.ost(fast, Z, [(0, 8), 1, 2, 6, 2, 1], .5, 64, 62, .85)
    for t in (96, 144, 216, 264): k.note(t, 4, CR, 104); timp.note(t, 2, 'E3', 118)
    for t in (90, 138): S.roll(timp, t, t + 6, pitch('B2'), 34, 118)
    S.layers += [(glass(S, A + D, 1.3, 71, 91, .7), .6, .7), (booms(S, [(b * 12, .9) for b in range(8)] + [(96 + b * 6, 1.1) for b in range(16)] + [(192, 1.4)] + [(216 + b * 6, 1.2) for b in range(12)], .9, 42, 1.2), .9, .3), (rise(S, [(88, 96), (138, 144), (206, 216), (258, 264), (282, 288)], .7), .6, .4)]; return S, dict(lufs=-16, rt=3.0)

# ------------------------------------------------------------------ three ways to finish a song
def forge():
    S = Score(64, 96, 41, tail=7); org, ah, cb, tub, hn, church, pads = [P(S, x) for x in 'org ah cb tub hn church pads'.split()]; c = chords(THc) + at(chords(THc.split('|')[0] + THc.split('|')[1]), 48) + at(chords('Bb:3 Gm:3 A7sus4:18'), 72); S.pad(org, c, 5, 50, 74, 66, (60, 78)); S.pad(ah, c, 4, 57, 77, 66, (44, 88)); S.bass(cb, c, 34, 74); cb.level(0, 72); theme(hn, 0, v=84, tr=-12, lo=62, hi=94); theme(P(S, 'org', vol=78), 48, TH[:2], v=80, lo=72, hi=88); hn.mel(72, 'D4:3 | Bb3:3 | A3:6 | D4:6 | A3:6', 70); hn.swell(72, 96, 78, 34); S.pad(pads, c[16:], 4, 50, 74, 56, (40, 72))
    for t in range(0, 96, 12): tub.note(t, 8, 'D4' if t % 24 == 0 else 'A3', 62); church.note(t, 9, 'D3', 40)
    S.layers += [(air(S, .5, 600), 1, .3), (glass(S, c, .8, 69, 88), .5, .7)]; return S, dict(lufs=-18, rt=4.4, loop=False)

def free():
    S = Score(66, 120, 42, tail=7); box, pads, cb, hp, oo, vc, cel, vln = [P(S, x) for x in 'box pads cb hp oo vc cel vln'.split()]; E = 'Bb:3 F/A:3 Gm7:3 C:3 | F:3 Bb:3 C7:3 F:3'; c = at(chords(THc), 12); d = at(chords(THc.rsplit('|', 1)[0] + '| F/C:3 Bb:3 C7:3 F:3'), 60); i0 = chords('Dm:6 Bbmaj7:6'); z = at(chords('Bbmaj7:3 F/A:3 Gm9:3 Fadd9:3'), 108); S.pad(pads, i0 + c, 3, 50, 69, 48, (24, 50)); S.pad(pads, d + z, 4, 48, 74, 58, (42, 76)); S.bass(cb, c + d + z, 36, 60); cb.level(0, 52)
    theme(box, 12, v=66, tr=12); S.arp(hp, i0 + c, [0, None, 2, None, 3, None], .5, 50, 76, 44, 3); S.arp(hp, d + z, [0, 2, 4, 5, 4, 2], .5, 48, 81, 52); theme(vc, 60, TH[:3], v=80, tr=-12, lo=60, hi=92); vc.mel(96, 'C4:2 A3:1 | D4:2 F4:1 | E4:2 G4:1 | F4:3', 80); vc.swell(96, 108, 84, 50); theme(vln, 60, TH[:3], v=66, lo=56, hi=84); vln.mel(96, 'C5:2 F5:1 | D5:2 F5:1 | E5:2 G5:1 | A5:3', 68); vln.swell(96, 112, 84, 40); S.pad(oo, d + z, 3, 60, 77, 56, (30, 64)); box.mel(108, 'D6:1 F6:2 | C6:1 F6:2 | Bb5:1 A5:1 G5:1 | F5:3', 54)
    S.layers += [(glass(S, i0 + c + d + z, 1.2, 69, 89, .7), .6, .7), (air(S, .5, 1000), 1, .3)]; return S, dict(lufs=-19.5, rt=3.6, loop=False, bus={'bell': (4., .62, 160)})

def reunion(): # the first time the lullaby stands in the light
    S = Score(70, 72, 44, tail=6); pads, vc, cb, hp, oo, fl, box, solo = [P(S, x) for x in 'pads vc cb hp oo fl box solo'.split()]; i0 = chords('Dadd9:6 Gmaj7/D:6 Dadd9:6 A7sus4:6'); c1 = at(chords(MJc), 24)
    S.pad(pads, i0, 4, 50, 74, 52, (28, 56)); S.pad(pads, c1, 4, 50, 74, 60, (42, 74)); S.bass(cb, i0 + c1, 37, 66); cb.level(0, 52); box.mel(3, 'A5:2 D6:1 | F#6:2 E6:1 | D6:3 | r:3', 58); fl.mel(12, 'r:3 F#5:1 G5:1 A5:1 | B5:2 A5:1 | E5:3', 66); fl.swell(15, 24, 52, 74); S.arp(hp, i0 + c1, [0, 2, 4, 5, 4, 2], .5, 50, 81, 52)
    theme(solo, 24, MJ, v=82, lo=64, hi=98); vc.mel(24, 'F#3:3 | B3:3 | A3:3 | G3:3 | F#3:3 | D4:3 | A3:3 | E3:3 | D4:3 | C#4:3 | B3:3 | C#4:3 | D4:3 | G3:3 | A3:3 | F#3:3', 66); vc.level(24, 68); S.pad(oo, c1, 3, 62, 79, 54, (28, 62))
    S.layers += [(glass(S, i0 + c1, 1.1, 74, 91, .6), .55, .7)]; return S, dict(lufs=-20, rt=3.4)

def dawn():
    S = Score(72, 120, 43, tail=7); pads, vln, vc, cb, hp, hn, ah, oo, fl, timp, k, tpt, glk, box, tuba, solo = [P(S, x) for x in 'pads vln vc cb hp hn ah oo fl timp'.split()] + [kit(S)] + [P(S, x) for x in 'tpt glk box tuba solo'.split()]
    br = chords('Gmaj7:3 A:3 Bm7:3 Asus4:1.5 A:1.5'); c2 = at(chords(MJc), 12); c3 = at(chords(MJc), 60); z = at(chords('G:3 D/F#:3 Em7:3 D:3'), 108); S.pad(pads, br + c2, 5, 50, 81, 76, (78, 108)); S.pad(pads, c3, 4, 50, 76, 58, (44, 74)); S.pad(pads, z, 5, 50, 78, 58, (56, 30)); S.bass(cb, br + c2 + c3 + z, 37, 74); cb.swell(0, 12, 62, 104); cb.level(12, 104); cb.swell(56, 64, 100, 62); cb.swell(108, 119, 64, 40)
    S.arp(hp, br + c2, [0, 2, 4, 6, 8, 6], .5, 50, 91, 68); S.arp(hp, c3 + z, [0, 2, 4, 5, 4, 2], .5, 50, 81, 52); hn.mel(0, 'B3:2 D4:1 | E4:2 C#4:1 | F#4:2 A4:1 | D5:1.5 C#5:1.5', 90); hn.swell(0, 11.5, 60, 118); S.pad(ah, br, 4, 57, 78, 72, (46, 98)); vln.mel(3, 'E5:3 | F#5:3 | A5:3', 80); vln.swell(3, 12, 60, 116)
    theme(vln, 12, MJ, v=100, tr=12, lo=100, hi=124); theme(P(S, 'vln', pan=54), 12, MJ, v=94, lo=96, hi=118); theme(tpt, 12, MJ, v=82, lo=62, hi=84); hn.mel(12, 'D4:2 F#4:1 | B4:3 | A4:2 F#4:1 | G4:3 | A4:3 | D5:2 B4:1 | A4:3 | D5:1.5 C#5:1.5 | D5:3 | C#5:3 | B4:2 D5:1 | C#5:3 | B4:3 | G4:2 B4:1 | A4:2 G4:1 | F#4:3', 94); hn.level(12, 108); S.pad(ah, c2, 5, 57, 81, 90, (90, 118)); S.bass(tuba, c2, 33, 84); tuba.level(12, 88); S.arp(glk, c2, [4, None, None, 2, None, None], .5, 81, 98, 48, 2)
    S.roll(timp, 8, 12, pitch('A2'), 26, 116); [timp.note(t, 2, p, v) for t, p, v in ((12, 'D3', 118), (24, 'D3', 92), (33, 'A2', 90), (36, 'B2', 98), (48, 'B2', 92), (54, 'A2', 96), (57, 'D3', 104))]; [k.note(t, 4, n, v) for t, n, v in ((12, CR, 106), (36, CR, 92), (57, CR2, 80))]
    theme(fl, 60, MJ, v=74, lo=58, hi=86); theme(vc, 84, MJ[2:], v=70, tr=-12, lo=56, hi=80); vc.mel(60, 'F#3:3 | B3:3 | A3:3 | G3:3 | F#3:3 | D4:3 | A3:3 | E3:3', 64); vc.level(60, 64); S.pad(oo, c3, 3, 62, 79, 54, (28, 60)); solo.mel(84, 'D6:6 | B5:3 | A5:3 | B5:6 | A5:3 | F#5:3', 44); solo.level(84, 56); box.mel(108, 'B5:2 A5:1 | F#5:2 A5:1 | G5:1 F#5:1 E5:1 | D6:3', 56); solo.mel(108, 'D5:3 | D5:3 | B4:3 | A4:3', 60); solo.swell(108, 119, 66, 34)
    S.layers += [(glass(S, c3 + z, 1.1, 74, 91, .6), .55, .7), (booms(S, [(12, 3.), (24, 1.6), (36, 2.4), (48, 1.6)], .8, 46, 1.5), .8, .4), (rise(S, [(5, 12)], .8), .7, .5)]; return S, dict(lufs=-17, rt=3.4, loop=False)

ALL = dict(title=title, intro=intro, wound=wound, r1=r1, r2=r2, r3=r3, r4=r4, r5=r5, void=void, mini=mini, roam=roam, sahar=sahar, dragon=dragon, eitan=eitan, king=king, layla=layla, forge=forge, free=free, reunion=reunion, dawn=dawn)
KB = {'title': 104, 'dawn': 112}
if __name__ == '__main__':
    out = sys.argv[1]; names = sys.argv[2:] or list(ALL)
    for n in names: t = time.time(); S, o = ALL[n](); render(S, n, f'{out}/{n}.mp3', kbps=KB.get(n, 88 if o.get('lufs', 0) < -19 else 96), stems=1, **o); print('   ', round(time.time() - t, 1), 's')
