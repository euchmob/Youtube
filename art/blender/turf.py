# A square of real grass, grown and photographed from above in Blender, that can be laid side by side without a seam.
#   python turf.py out.png [size]        (python with the `bpy` module, Blender 5)
# red: how light every blade is, with the shade between the blades. green, blue: which way it leans (east, south), for the light in the game
import bpy, sys, os, tempfile, numpy as np
from PIL import Image
OUT, N = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 1024
T = 2.4  # one square covers this many tiles of the board
R = np.random.default_rng(11); TAU = np.pi * 2


def field(seed, k=3, oct=3):  # soft noise that closes at the borders
    r = np.random.default_rng(seed); W = [(r.integers(-k * 2 ** o, k * 2 ** o + 1, 2), r.uniform(0, TAU), 0.6 ** o) for o in range(oct) for _ in range(7)]
    return lambda x, y: sum(a * np.sin(TAU * (w[0] * x + w[1] * y) / T + p) for w, p, a in W) / 5


V, F, C = [], [], []
def grid(P, tone):  # P: rows of points, one tone per row
    b = len(V); m = len(P[0])
    for r, t in zip(P, tone):
        for q in r: V.append(q); C.append(t)
    for i in range(len(P) - 1):
        for j in range(m - 1): a = b + i * m + j; F.append((a, a + 1, a + m + 1, a + m))


lean, tone, clov = field(3), field(5, 2), field(9, 2)
def copies(x, y, r):  # what hangs over one border comes in again at the other
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            if -r < x + i * T < T + r and -r < y + j * T < T + r: yield x + i * T, y + j * T


def blade(x, y, h, w, a, bend, t, z=0.0):
    n = 6; d = np.array([np.cos(a), np.sin(a)]); s = np.array([-d[1], d[0]])
    for X, Y in copies(x, y, 0.3):
        rows, tn = [], []
        for i in range(n):
            u = i / (n - 1); ang = 0.35 + bend * u; k = w * (1 - u ** 2.2) * (0.62 + 0.75 * u) + 0.0004; q = d * h * (np.sin(ang * u) * 0.98); zz = z + h * u * np.cos(ang * u * 0.92) + 0.004
            c = np.array([X, Y]) + q; tw = 0.45 * k
            rows.append([(c[0] - s[0] * k, c[1] - s[1] * k, zz + tw), (c[0], c[1], zz), (c[0] + s[0] * k, c[1] + s[1] * k, zz + tw)]); tn.append(t * (0.66 + 0.46 * u))
        grid(rows, tn)


def clover(x, y, r, a, t, z):
    for X, Y in copies(x, y, 0.2):
        for k in range(3):
            b = a + k * TAU / 3; d = np.array([np.cos(b), np.sin(b)]); s = np.array([-d[1], d[0]]); rows, tn = [], []
            for i in range(7):
                u = i / 6; wd = r * 0.60 * np.sin(np.pi * min(1, u * 0.60 + 0.06)) ** 0.75 * (1 if u < 0.95 else 0.72); L = r * (0.10 + u * 0.95); row = []
                for j in range(-2, 3):
                    v = j / 2; notch = -r * 0.16 * (1 - abs(v)) * max(0, u - 0.7) / 0.3; c = np.array([X, Y]) + d * (L + notch) + s * wd * v; row.append((c[0], c[1], z + 0.10 * r + r * 0.34 * abs(v) - r * 0.30 * u * u))
                rows.append(row); tn.append(t * (1.32 if 0.42 < u < 0.62 else 0.98))
            grid(rows, tn)


for i in range(12500):
    x, y = R.uniform(0, T, 2); c = clov(x, y); a = lean(x, y) * 2.6 + R.normal(0, 0.8); tall = R.uniform(0.6, 1.1)
    if c > 0.50 and R.uniform() < 0.86: continue
    blade(x, y, 0.150 * tall, R.uniform(0.0075, 0.0125), a, R.uniform(0.8, 1.95), np.clip(0.60 + 0.13 * tone(x, y) + R.normal(0, 0.105), 0.30, 0.98))
for i in range(4200):
    x, y = R.uniform(0, T, 2)
    if clov(x, y) < 0.46 + R.uniform(0, 0.08): continue
    clover(x, y, R.uniform(0.028, 0.046), R.uniform(0, TAU), np.clip(0.60 + R.normal(0, 0.07), 0.4, 0.85), R.uniform(0.03, 0.10))
print('blades', len(F))
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
me = bpy.data.meshes.new('turf'); me.from_pydata(V, [], F); at = me.attributes.new('tone', 'FLOAT', 'POINT'); at.data.foreach_set('value', np.array(C, np.float32)); me.shade_smooth(); ob = bpy.data.objects.new('turf', me); S.collection.objects.link(ob)
pl = bpy.data.meshes.new('soil'); pl.from_pydata([(-1, -1, 0), (T + 1, -1, 0), (T + 1, T + 1, 0), (-1, T + 1, 0)], [], [(0, 1, 2, 3)]); p2 = pl.attributes.new('tone', 'FLOAT', 'POINT'); p2.data.foreach_set('value', np.full(4, 0.22, np.float32)); S.collection.objects.link(bpy.data.objects.new('soil', pl))
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = T; co = bpy.data.objects.new('c', cam); co.location = (T / 2, T / 2, 3); S.collection.objects.link(co); S.camera = co
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.use_denoising = False; S.render.resolution_x = S.render.resolution_y = N; S.view_settings.view_transform = 'Raw'; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGB'; S.render.image_settings.color_depth = '16'; S.cycles.max_bounces = 0; S.render.film_transparent = False; S.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'
mt = bpy.data.materials.new('m'); mt.use_nodes = True; T_ = mt.node_tree; T_.nodes.clear(); new = T_.nodes.new; out = new('ShaderNodeOutputMaterial'); em = new('ShaderNodeEmission'); T_.links.new(em.outputs[0], out.inputs[0]); [m.materials.append(mt) for m in (me, pl)]
attr = new('ShaderNodeAttribute'); attr.attribute_name = 'tone'; ao = new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 0.075; ao.samples = 8; geo = new('ShaderNodeNewGeometry'); vm = new('ShaderNodeVectorMath'); vm.operation = 'MULTIPLY_ADD'; vm.inputs[1].default_value = vm.inputs[2].default_value = (0.5, 0.5, 0.5); T_.links.new(geo.outputs['Normal'], vm.inputs[0]); tmp = tempfile.mkdtemp()
def shot(sock, name, n):
    for l in list(em.inputs[0].links): T_.links.remove(l)
    T_.links.new(sock, em.inputs[0]); S.cycles.samples = n; S.render.filepath = f'{tmp}/{name}.png'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(S.render.filepath); im.colorspace_settings.name = 'Non-Color'; a = np.empty(N * N * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(N, N, 4)[::-1, :, :3]
t, a, n = shot(attr.outputs['Fac'], 't', 24)[..., 0], shot(ao.outputs['AO'], 'a', 32)[..., 0], shot(vm.outputs[0], 'n', 24)
light = t * (0.34 + 0.66 * a); f = np.fft.fft2(light); q = np.fft.fftfreq(N) * N; f *= 1 - 0.65 * np.exp(-(q[:, None] ** 2 + q[None] ** 2) / 14); light = np.fft.ifft2(f).real; light = np.clip((light - light.mean()) * (0.20 / light.std()) + 0.5, 0, 1); nx, nz = n[..., 0], 1 - n[..., 1]
im = np.stack([light, nx, nz], -1); print('means', im.reshape(-1, 3).mean(0), 'std', im.reshape(-1, 3).std(0)); Image.fromarray((np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT)
