"""Renders the foliage atlas (4 x 2 cells of 512 px): leaf sprays, pine bough, willow strands, fern, flowers, twigs.
Run: python3 tools/blender/foliage.py web/assets/tex <tmp_dir>
leaf_c.webp = brightness/tint variation + alpha, leaf_n.webp = normal.x, normal.y, thickness"""
import bpy, sys, math, os, numpy as np
from PIL import Image
from scipy import ndimage as ndi
OUT, TMP = sys.argv[1:3]; S = 512; rng = np.random.default_rng(5)
os.makedirs(TMP, exist_ok=True)
class Mesh:
    def __init__(s): s.v = []; s.f = []; s.c = []
    def add(s, v, f, c): b = len(s.v); s.v += [tuple(p) for p in v]; s.f += [tuple(b+i for i in q) for q in f]; s.c += [tuple(c)]*len(v) if np.ndim(c) == 1 else [tuple(k) for k in c]
def rot(ax, a):
    ax = np.array(ax, float); ax /= np.linalg.norm(ax); c, s = math.cos(a), math.sin(a); x, y, z = ax
    return np.array([[c+x*x*(1-c), x*y*(1-c)-z*s, x*z*(1-c)+y*s], [y*x*(1-c)+z*s, c+y*y*(1-c), y*z*(1-c)-x*s], [z*x*(1-c)-y*s, z*y*(1-c)+x*s, c+z*z*(1-c)]])
def leaf(m, p, d, L, W, col, roll=0., fold=.35, curl=.25, shape='oval', n=5):
    """leaf along d starting at p; d is a 3-vector"""
    d = np.array(d, float); d /= np.linalg.norm(d); up = np.array([0, 0, 1.]); side = np.cross(up, d); side = side/np.linalg.norm(side) if np.linalg.norm(side) > .05 else np.array([1., 0, 0]); nrm = np.cross(d, side)
    R = rot(d, roll); side = R@side; nrm = R@nrm; V = []; F = []; C = []
    for i in range(n+1):
        t = i/n
        w = {'oval': math.sin(math.pi*min(t*.94+.06, 1)**.8)*(1-t**6), 'round': math.sqrt(max(1-(2*t-1)**2, 0))*1.05, 'lance': math.sin(math.pi*t**.62)*.9, 'drop': (t**.6)*(1-t**5)}[shape]*W*.5
        c = np.array(p)+d*L*t-nrm*curl*L*t*t; h = fold*w
        V += [c+side*w+nrm*h, c-nrm*0, c-side*w+nrm*h]; k = .86+.14*t; C += [np.array(col)*k, np.array(col)*k*.82, np.array(col)*k]
        if i: a = 3*i; F += [(a-3, a-2, a+1, a), (a-2, a-1, a+2, a+1)]
    m.add(V, F, C)
def tube(m, pts, r0, r1, col, n=5):
    pts = [np.array(p, float) for p in pts]; V = []; F = []
    for i, p in enumerate(pts):
        d = pts[min(i+1, len(pts)-1)]-pts[max(i-1, 0)]; d /= np.linalg.norm(d)+1e-9; a = np.cross(d, [0, 0, 1.]); a = a/np.linalg.norm(a) if np.linalg.norm(a) > .01 else np.array([1., 0, 0]); b = np.cross(d, a); r = r0+(r1-r0)*i/(len(pts)-1)
        for k in range(n): t = k/n*2*math.pi; V.append(p+(a*math.cos(t)+b*math.sin(t))*r)
        if i: o = (i-1)*n; F += [(o+k, o+(k+1) % n, o+n+(k+1) % n, o+n+k) for k in range(n)]
    m.add(V, F, col)
def tone(v=.12, hue=.028, base=.88): b = base+rng.normal(0, v); h = rng.normal(0, hue); return np.clip(np.array([b+h, b, b-h*.8]), .25, 1.15)
TW = np.array([.30, .24, .19])
def spray(shape, n, L, W, wig=.5, sub=13):
    m = Mesh(); 
    for b in range(sub):
        a = math.pi*(b+.5)/sub+rng.normal(0, .1); ln = rng.uniform(.6, 1.0)*(1-.12*abs(math.cos(a))**2)
        p0 = np.array([0, -.9, 0.]); pts = []; z = rng.uniform(-.1, .35)
        for i in range(9): t = i/8; pts.append(p0+np.array([math.cos(a)*ln*t*1.02+math.sin(t*4+b)*.03*wig, math.sin(a)*ln*t*1.75+.04*math.sin(t*5+b*2), z*math.sin(t*2.6)]))
        tube(m, pts, .012, .003, TW)
        for i in range(n):
            t = rng.uniform(.16, 1.)**.8; k = t*8; j = min(int(k), 7); p = pts[j]*(1-(k-j))+pts[j+1]*(k-j); d = pts[j+1]-pts[j]; d = d/np.linalg.norm(d); s = 1 if i % 2 else -1
            dd = rot([0, 0, 1], s*rng.uniform(.35, 1.2))@d+np.array([0, 0, rng.uniform(-.35, .55)]); q = L*rng.uniform(.7, 1.2)
            leaf(m, p+np.array([0, 0, rng.uniform(-.12, .12)]), dd, q, q*W, tone(), roll=rng.normal(0, .5), fold=rng.uniform(.1, .6), curl=rng.uniform(0, .5), shape=shape)
    return m
def pine():
    m = Mesh(); main = [np.array([0, -1+2*t*.97, .1*math.sin(t*3)]) for t in np.linspace(0, 1, 14)]; tube(m, main, .022, .006, TW)
    for i in range(26):
        t = .04+.93*i/26; s = 1 if i % 2 else -1; p = np.array([0, -1+2*t*.97, .08]); ln = (.86*(1-t)**.75+.14)*rng.uniform(.85, 1.08); a = math.radians(rng.uniform(46, 62))
        tip = p+np.array([s*math.sin(a)*ln, math.cos(a)*ln*.78, rng.uniform(-.22, .12)]); pts = [p+(tip-p)*u+np.array([0, -.08*math.sin(u*3)*ln, 0]) for u in np.linspace(0, 1, 7)]; tube(m, pts, .008, .003, TW)
        for k in range(int(150*ln)+26):
            u = rng.uniform(.03, 1); j = min(int(u*6), 5); q = pts[j]*(1-(u*6-j))+pts[j+1]*(u*6-j); d = pts[j+1]-pts[j]; d /= np.linalg.norm(d); a2 = rng.uniform(0, 2*math.pi); o = np.array([math.cos(a2), math.sin(a2)*.6, math.sin(a2)]); leaf(m, q, d*.85+o*.62, rng.uniform(.085, .145), .0155, tone(.1, .02, .74+.2*u), fold=.2, curl=.1, shape='lance', n=2)
    return m
def willow():
    m = Mesh()
    for b in range(11):
        x = -.86+1.72*(b+.5)/11+rng.normal(0, .03); ln = rng.uniform(1.35, 1.95); z = rng.uniform(-.2, .2); pts = [np.array([x+.05*math.sin(t*5+b)+rng.normal(0, .004), 1-ln*t, z+.05*math.sin(t*4)]) for t in np.linspace(0, 1, 22)]; tube(m, pts, .008, .002, TW)
        for i in range(int(46*ln)):
            u = rng.uniform(.01, 1); k = u*21; j = min(int(k), 20); p = pts[j]*(1-(k-j))+pts[j+1]*(k-j); s = 1 if i % 2 else -1; q = rng.uniform(.10, .17)*(1-.35*u); leaf(m, p, [s*rng.uniform(.25, .8), -1, rng.uniform(-.3, .4)], q, q*.2, tone(.11, .04, .84), roll=rng.normal(0, .6), fold=.4, curl=rng.uniform(-.1, .4), shape='lance', n=4)
    return m
def fern():
    m = Mesh()
    for b in range(13):
        a = math.radians(rng.uniform(22, 158)); ln = rng.uniform(.95, 1.75); z = rng.uniform(-.2, .5); p0 = np.array([rng.normal(0, .05), -.97, 0]); droop = rng.uniform(.25, .75); pts = [p0+np.array([math.cos(a)*ln*t*.62, math.sin(a)*ln*t-droop*ln*t*t*.45, z*t]) for t in np.linspace(0, 1, 16)]; tube(m, pts, .01, .003, TW*np.array([.8, 1.2, .7])*1.2)
        tn = tone(.09, .04, .82)
        for i in range(38):
            u = .1+.9*i/38; k = u*15; j = min(int(k), 14); p = pts[j]*(1-(k-j))+pts[j+1]*(k-j); d = pts[j+1]-pts[j]; d /= np.linalg.norm(d); s = 1 if i % 2 else -1; q = .30*math.sin(math.pi*min(u*.9+.12, 1))*ln*.62+.02; leaf(m, p, rot([0, 0, 1], s*1.12)@d+np.array([0, 0, .15]), q, q*.27, tn*rng.uniform(.9, 1.08), fold=.3, curl=.25, shape='lance', n=4)
    return m
def twigs():
    m = Mesh()
    def rec(p, a, ln, r, lv):
        pts = [p]; q = p.copy(); aa = a
        for i in range(7): aa += rng.normal(0, .16); q = q+np.array([math.cos(aa), math.sin(aa), rng.normal(0, .2)])*ln/7; pts.append(q.copy())
        tube(m, pts, r, r*.35, np.array([.62, .58, .55])*rng.uniform(.8, 1.15), 5)
        if lv < 4:
            for k in range(4 if lv < 3 else 3): j = rng.integers(2, 8); rec(pts[j], aa+(1 if k % 2 else -1)*rng.uniform(.3, .95), ln*rng.uniform(.42, .66), r*.55, lv+1)
    rec(np.array([0, -1., 0]), math.pi/2, 1.25, .035, 1); rec(np.array([0, -1., 0]), math.pi/2+.55, 1.0, .022, 2); rec(np.array([0, -1., 0]), math.pi/2-.6, 1.0, .022, 2); return m
def flowers():
    """4 sub cells: daisies, bell lilies, poppies, wheat"""
    m = Mesh()
    def stem(x0, x1, y0, y1): pts = [np.array([x0+(x1-x0)*t*t, y0+(y1-y0)*t, 0]) for t in np.linspace(0, 1, 7)]; tube(m, pts, .008, .005, (.26, .36, .16), 4); return pts[-1]
    def blades(cx, cy, n=9, h=.5):
        for i in range(n): leaf(m, [cx+rng.normal(0, .06), cy, rng.uniform(-.1, .1)], [rng.normal(0, .42), 1, .1], h*rng.uniform(.5, 1), .035, (.30, .42, .18), fold=.5, curl=.3, shape='lance', n=5)
    cells = [(-.5, 0), (.5, 0), (-.5, -1), (.5, -1)]
    cx, cy = cells[0]; blades(cx, cy+.02)
    for i in range(7):
        t = stem(cx+rng.normal(0, .05), cx+rng.uniform(-.34, .34), cy+.02, cy+rng.uniform(.45, .86)); r = rng.uniform(.085, .12); tl = rng.normal(0, .4)
        for k in range(12): a = k/12*2*math.pi; leaf(m, t+np.array([0, 0, .03]), [math.cos(a), math.sin(a)*.72, .25], r, r*.36, (1.0, .99, .95), fold=.2, curl=.2, shape='oval', n=3)
        for k in range(10): a = k/10*2*math.pi; leaf(m, t+np.array([0, 0, .06]), [math.cos(a), math.sin(a), .7], .03, .024, (1.0, .72, .16), n=2)
    cx, cy = cells[1]; blades(cx, cy+.02, 7, .55)
    for i in range(3):
        t = stem(cx+rng.normal(0, .03), cx+(-.2+.2*i), cy+.02, cy+rng.uniform(.72, .9))
        for j in range(4):
            p = t+np.array([(-1 if j % 2 else 1)*.05, -.11*j, .05])
            for k in range(6): a = k/6*2*math.pi; leaf(m, p, [math.cos(a)*.62, -.75, math.sin(a)*.6+.1], .13, .07, (.95, .98, 1.0), fold=.4, curl=-.45, shape='oval', n=4)
    cx, cy = cells[2]; blades(cx, cy+.02, 10, .42)
    for i in range(6):
        t = stem(cx+rng.normal(0, .05), cx+rng.uniform(-.33, .33), cy+.02, cy+rng.uniform(.45, .84)); r = rng.uniform(.11, .15)
        for k in range(6): a = k/6*2*math.pi+.3; leaf(m, t+np.array([0, 0, .02*(k % 2)]), [math.cos(a), math.sin(a)*.62+.25, .5], r, r*1.0, (1.0, .93, .9), fold=.3, curl=-.3, shape='round', n=4)
        for k in range(8): a = k/8*2*math.pi; leaf(m, t+np.array([0, .02, .1]), [math.cos(a), math.sin(a), .8], .03, .02, (.12, .1, .1), n=2)
    cx, cy = cells[3]; blades(cx, cy+.02, 8, .62)
    for i in range(10):
        t = stem(cx+rng.normal(0, .07), cx+rng.uniform(-.36, .36), cy+.02, cy+rng.uniform(.6, .8)); d = np.array([(t[0]-cx)*.9, 1, 0]); d /= np.linalg.norm(d)
        for k in range(16): s = 1 if k % 2 else -1; leaf(m, t+d*k*.0125, rot([0, 0, 1], s*.45)@d+np.array([0, 0, rng.uniform(-.1, .3)]), .058, .02, tone(.06, .03, .92), fold=.5, curl=-.1, shape='oval', n=2)
    return m
def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = S; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.threads_mode = 'AUTO'; sc.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2; cam.location = (0, 0, 5); sc.collection.objects.link(cam); sc.camera = cam; return sc
def mat(kind):
    m = bpy.data.materials.new(kind); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(e.outputs[0], o.inputs[0])
    if kind == 'c':
        a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .28; ao.samples = 8; mx = nt.nodes.new('ShaderNodeMath'); mx.operation = 'MULTIPLY_ADD'; mx.inputs[1].default_value = .72; mx.inputs[2].default_value = .28; nt.links.new(ao.outputs['AO'], mx.inputs[0]); vm = nt.nodes.new('ShaderNodeVectorMath'); vm.operation = 'SCALE'; nt.links.new(a.outputs['Color'], vm.inputs[0]); nt.links.new(mx.outputs[0], vm.inputs['Scale']); nt.links.new(vm.outputs[0], e.inputs[0])
    else:
        g = nt.nodes.new('ShaderNodeNewGeometry'); vm = nt.nodes.new('ShaderNodeVectorMath'); vm.operation = 'MULTIPLY_ADD'; vm.inputs[1].default_value = (.5, .5, .5); vm.inputs[2].default_value = (.5, .5, .5); nt.links.new(g.outputs['Normal'], vm.inputs[0]); nt.links.new(vm.outputs[0], e.inputs[0])
    return m
cells = [lambda: spray('oval', 44, .165, .52), lambda: spray('round', 40, .125, .88), lambda: spray('lance', 46, .19, .32), pine, willow, fern, flowers, twigs]
sc = setup(); C = np.zeros((S*2, S*4, 4)); N = np.zeros((S*2, S*4, 3))+.5
for k, fn in enumerate(cells):
    m = fn(); me = bpy.data.meshes.new('m'); me.from_pydata(m.v, [], m.f); at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.c_[np.array(m.c), np.ones(len(m.c))].astype(np.float32).ravel()); ob = bpy.data.objects.new('o', me); sc.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth = True
    res = {}
    for kind in 'cn':
        me.materials.clear(); me.materials.append(mat(kind)); sc.render.filepath = f'{TMP}/{k}_{kind}.png'; bpy.ops.render.render(write_still=True); res[kind] = np.asarray(Image.open(sc.render.filepath)).astype(np.float32)/255
    bpy.data.objects.remove(ob); a = res['c'][..., 3]; inv = ndi.distance_transform_edt(a < .55, return_distances=False, return_indices=True); rgb = res['c'][..., :3][tuple(inv)]; nn = res['n'][..., :3][tuple(inv)]; nn = np.where(nn[..., 2:3] < .5, 1-nn, nn)
    y, x = (k//4)*S, (k % 4)*S; edge = np.minimum(np.minimum(np.arange(S), np.arange(S)[::-1])/3, 1); 
    if k not in (3, 4, 5, 6): a = a*edge[:, None]*edge[None]
    C[y:y+S, x:x+S, :3] = rgb; C[y:y+S, x:x+S, 3] = a; N[y:y+S, x:x+S] = nn; print(k, len(m.v), 'cover', round(float(a.mean()), 3), flush=True)
Image.fromarray((np.clip(C, 0, 1)*255+.5).astype(np.uint8), 'RGBA').save(f'{OUT}/leaf_c.webp', quality=88, method=6, exact=True); Image.fromarray((np.clip(N, 0, 1)*255+.5).astype(np.uint8)).save(f'{OUT}/leaf_n.webp', quality=88, method=6)
bg = np.array([.18, .2, .24]); pv = C[..., :3]*C[..., 3:]+bg*(1-C[..., 3:]); Image.fromarray((np.clip(np.concatenate([pv, N]), 0, 1)*255).astype(np.uint8)).resize((1400, 1400)).save(f'{TMP}/leaf_preview.jpg', quality=88)
