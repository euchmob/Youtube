"""Exports the CC0 Universal Animation Library clips onto the game's 22 body bones: rotations relative to the T-pose."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from gltf import *
SRC = os.environ.get('CHAR_SRC', '/home/user/clintcan/3d-fighter/assets/')
B22 = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head']+[b+'_'+d for d in 'lr' for b in ('clavicle', 'upperarm', 'lowerarm', 'hand')]+[b+'_'+d for d in 'lr' for b in ('thigh', 'calf', 'foot', 'ball')]
PAR = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20]
FING = [b+'_'+d for d in 'lr' for b in ('index_01', 'index_02', 'middle_01', 'middle_02', 'thumb_01', 'thumb_02')]
FPS = 30
def local(D): L = D.copy(); [L.__setitem__((slice(None), i), qmul(qinv(D[:, p]), D[:, i])) for i, p in enumerate(PAR) if p >= 0]; return L
def pack(hip, L, dur, loop=False, **k): # continuous signs, int16
    L = qn(L).copy(); 
    for i in range(1, len(L)): s = (L[i]*L[i-1]).sum(-1) < 0; L[i][s] *= -1
    e = lambda a: base64.b64encode(np.round(a).astype('<i2').tobytes()).decode(); return dict(n=len(L), d=round(float(dur), 4), h=e(np.clip(hip*8000, -32767, 32767)), q=e(np.clip(L*32767, -32767, 32767)), **({'loop': 1} if loop else {}), **k)
class UAL:
    def __init__(s):
        s.g = [GLTF(SRC+f'animations/UAL{i}_Standard.glb') for i in (1, 2)]; s.bindq = []; s.where = {}
        for k, g in enumerate(s.g): j, W = g.bind(); s.bindq.append({g.nodes[q]['name']: qn(mat2q(W[i][:3, :3]/np.linalg.norm(W[i][:3, :3], axis=0))) for i, q in enumerate(j)}); s.hip0 = W[[g.nodes[q]['name'] for q in j].index('pelvis')][:3, 3]; [s.where.setdefault(a['name'], k) for a in g.j['animations']]
    def get(s, name, bones=B22, fps=FPS):
        k = s.where[name]; g = s.g[k]; D, n, (P, Q, K) = g.sample(name, fps); R = np.stack([qmul(Q[g.idx(b)], qinv(s.bindq[k][b])) for b in bones], 1); return P[g.idx('pelvis')]-s.hip0, R, D
LIST = dict(idle='Idle_Loop', walk='Walk_Loop', walkF='Walk_Formal_Loop', jog='Jog_Fwd_Loop', sprint='Sprint_Loop', roll='Roll', jumpS='Jump_Start', jumpL='Jump_Loop', land='Jump_Land', sidle='Sword_Idle', sA='Sword_Regular_A', sAr='Sword_Regular_A_Rec', sB='Sword_Regular_B', sBr='Sword_Regular_B_Rec', sC='Sword_Regular_C', sAtk='Sword_Attack', sdash='Sword_Dash', hcombo='Sword_Heavy_Combo', sblock='Sword_Block', shidle='Idle_Shield_Loop', shbreak='Idle_Shield_Break', shdash='Shield_Dash', shshot='Shield_OneShot', hook='Melee_Hook', hookR='Melee_Hook_Rec', hit1='Hit_Chest', hit2='Hit_Head', knock='Hit_Knockback', death='Death01', drink='Consume', chest='Chest_Open', getup='LayToIdle', lantern='Idle_Lantern_Loop', fold='Idle_FoldArms_Loop', talk='Idle_Talking_Loop', kneel='Fixing_Kneeling', sit='Sitting_Idle_Loop', sitE='Sitting_Enter', sitX='Sitting_Exit', castE='Spell_Simple_Enter', castL='Spell_Simple_Idle_Loop', castS='Spell_Simple_Shoot', castX='Spell_Simple_Exit', throw='OverhandThrow', crouch='Crouch_Idle_Loop', crouchW='Crouch_Fwd_Loop', zidle='Zombie_Idle_Loop', zwalk='Zombie_Walk_Fwd_Loop', zatk='Zombie_Scratch', yes='Yes', no='Idle_No_Loop', interact='Interact', pick='PickUp_Table', chop='TreeChopping_Loop', punch='Punch_Cross', jab='Punch_Jab', climb='ClimbUp_1m')
LOOP = {k for k, v in LIST.items() if 'Loop' in v or v in ('Sword_Idle',)}
def main(out):
    u = UAL(); clips = {}
    for k, v in LIST.items(): h, D, d = u.get(v); clips[k] = pack(h, local(D), d, k in LOOP)
    # hand shapes: relaxed, fist around a handle, open for magic
    def hand(name, f):
        h, D, d = u.get(name, ['hand_l']+FING[:6]+['hand_r']+FING[6:]); D = D[f]; o = []
        for s in (0, 7): base = D[s]; prev = {1: s, 2: s+1, 3: s, 4: s+3, 5: s, 6: s+5}; o += [qn(qmul(qinv(D[prev[i]]), D[s+i])).round(4).tolist() for i in range(1, 7)]
        return o
    poses = dict(relax=hand('Idle_Loop', 0), fist=hand('Sword_Idle', 0), open=hand('Spell_Simple_Idle_Loop', 10))
    json.dump(dict(fps=FPS, bones=B22, par=PAR, fing=FING, hands=poses, clips=clips), open(out, 'w'), separators=(',', ':')); print(len(clips), 'clips', os.path.getsize(out)//1024, 'KB')
if __name__ == '__main__': main(sys.argv[1])
