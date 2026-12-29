"""Packs CC0 source textures into the compact sets the game loads.
<name>_c.webp = colour (sRGB)   <name>_n.webp = normal.x, normal.y, roughness
Run: python3 tools/textures/build.py <raw_tex_dir> <out_assets_dir> [walls|terrain]   (skies: clouds.py)"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
RAW, OUT = sys.argv[1:3]; WHAT = sys.argv[3:] or ['walls', 'terrain']
def load(n, s=1024):
    im = Image.open(f'{RAW}/{n}').convert('RGB'); im = im.resize((s, s), Image.LANCZOS) if im.size != (s, s) else im
    return np.asarray(im).astype(np.float32)/255
def save(a, p, q=86): Image.fromarray((np.clip(a, 0, 1)*255+.5).astype(np.uint8)).save(f'{OUT}/{p}', quality=q, method=6)
lum = lambda a: (a*np.array([.3, .59, .11])).sum(-1)
def grade(c, tint=(1, 1, 1), sat=1., gain=1., gamma=1.):
    l = lum(c)[..., None]; c = l+(c-l)*sat; return np.clip(c, 0, 1)**gamma*np.array(tint)*gain
def pset(out, src, s=1024, tint=(1, 1, 1), sat=1., gain=1., gamma=1., nrm=1., q=84, rough=None):
    import os
    c = load(f'{src}_diff_1k.jpg', s); n = load(f'{src}_nor_gl_1k.jpg', s)
    if os.path.exists(f'{RAW}/{src}_arm_1k.jpg'): arm = load(f'{src}_arm_1k.jpg', s); ao, r = arm[..., 0], arm[..., 1]
    else: r = lum(load(f'{src}_rough_1k.jpg', s)); ao = np.ones_like(r)
    if rough: r = np.clip(r*rough[0]+rough[1], 0, 1)
    c = grade(c, tint, sat, gain, gamma)*(.55+.45*ao[..., None])
    nn = np.stack([(n[..., 0]-.5)*nrm+.5, (n[..., 1]-.5)*nrm+.5, r], -1)
    save(c, f'tex/{out}_c.webp', q); save(nn, f'tex/{out}_n.webp', q+4)
if 'walls' in WHAT:
    pset('wall1', 'castle_wall_slates', tint=(1.02, .98, .9), sat=.8)
    pset('wall2', 'japanese_stone_wall', tint=(1.12, 1.06, .97), gain=1.18, sat=.9)
    pset('wall3', 'mossy_stone_wall', gain=1.25, sat=.9)
    pset('wall4', 'rock_wall_08', gain=1.25)
    pset('rubble', 'broken_wall', s=512)
    pset('floor1', 'monastery_stone_floor', gain=1.15, sat=.7)
    pset('floor2', 'mixed_rock_tiles', gain=1.1, sat=.75)
    pset('roof', 'grey_roof_tiles_02', s=512, sat=.8, gain=.8)
    pset('wood', 'hinoki_planks', s=512, tint=(.62, .52, .43), sat=.8, gamma=1.25)
    pset('cliff', 'dark_rock_02', gain=1.75, sat=.7)
    pset('bark', 'thatch_roof_angled', s=512, tint=(1.05, .95, .85), gain=1.1, nrm=1.2)
if 'terrain' in WHAT:
    def nl(a, hp=60):
        l = lum(a); l = l-ndi.gaussian_filter(l, hp, mode='wrap')+.0; return np.clip(.5+l/(l.std()*5.2), 0, 1)
    g = nl(load('aerial_grass_rock_diff_1k.jpg')); r = nl(load('dark_rock_02_diff_1k.jpg')); p = nl(load('forest_ground_04_diff_1k.jpg'))
    save(np.stack([g, r, p], -1), 'tex/ground_l.webp', 84)
    rn = load('dark_rock_02_nor_gl_1k.jpg'); gn = load('forest_ground_04_nor_gl_1k.jpg')
    save(np.stack([rn[..., 0], rn[..., 1], gn[..., 0]], -1), 'tex/ground_n.webp', 88)
print('done', WHAT)
