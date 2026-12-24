# The skin of the water and the net of light it throws on the ground below, from Blender's own sea. Closes at the borders.
#   python water.py out.png [size]
# red, green: which way the water leans (east, south). blue: the light that gathers under it
import bpy, sys, numpy as np
from PIL import Image
OUT, N = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 512
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
def sea(seed, wind, scale, small, res=16):  # one square of water: heights on a grid
    me = bpy.data.meshes.new('w'); me.from_pydata([(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)], [], [(0, 1, 2, 3)]); ob = bpy.data.objects.new('w', me); S.collection.objects.link(ob); m = ob.modifiers.new('o', 'OCEAN'); m.geometry_mode = 'GENERATE'; m.resolution = m.viewport_resolution = res; m.spatial_size = 24; m.size = 1; m.random_seed = seed; m.wind_velocity = wind; m.wave_scale = scale; m.wave_scale_min = small; m.choppiness = 0; m.wave_alignment = 0; m.time = 3.0; m.repeat_x = m.repeat_y = 1
    d = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); n = len(d.vertices); k = int(round(n ** 0.5)); a = np.empty(n * 3, np.float32); d.vertices.foreach_get('co', a); a = a.reshape(k, k, 3); return a[:-1, :-1, 2].astype(np.float64)
h = sea(4, 5.0, 1.0, 0.6); M = h.shape[0]; print('sea', h.shape, h.std())
def smooth(h, s): f = np.fft.fft2(h); q = np.fft.fftfreq(M) * M; return np.fft.ifft2(f * np.exp(-(q[:, None] ** 2 + q[None] ** 2) / (2 * s * s))).real
# the long waves are held back, so that the meshes of the net come out alike in size
h0 = h; q = np.fft.fftfreq(M) * M; k2 = q[:, None] ** 2 + q[None] ** 2; h = np.fft.ifft2(np.fft.fft2(h) * (k2 / (k2 + 90.0)) ** 1.5).real; h = smooth(h, 14); h /= h.std()
gy, gx = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2, (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; g = (gx.std() + gy.std()) / 2
# light: every ray is bent by the slope it meets and lands somewhere on the ground
L = np.zeros((N, N)); K = 60; R = np.random.default_rng(2); dist = float(sys.argv[3]) if len(sys.argv) > 3 else 3.1; y, x = np.mgrid[0:M, 0:M].astype(np.float64)
for c in range(K):
    u, v = x + R.uniform(0, 1, x.shape), y + R.uniform(0, 1, y.shape); i, j = u.astype(int) % M, v.astype(int) % M; fu, fv = u % 1, v % 1; b = lambda G: (G[j, i] * (1 - fu) + G[j, (i + 1) % M] * fu) * (1 - fv) + (G[(j + 1) % M, i] * (1 - fu) + G[(j + 1) % M, (i + 1) % M] * fu) * fv
    X, Y = (u - b(gx) / g * dist) * N / M, (v - b(gy) / g * dist) * N / M; a, e = np.floor(X).astype(int), np.floor(Y).astype(int); p, q = X - a, Y - e
    for di, dj, w in ((0, 0, (1 - p) * (1 - q)), (1, 0, p * (1 - q)), (0, 1, (1 - p) * q), (1, 1, p * q)): np.add.at(L, ((e + dj) % N, (a + di) % N), w)
L /= L.mean(); q = np.fft.fftfreq(N) * N; L = np.fft.ifft2(np.fft.fft2(L) * np.exp(-(q[:, None] ** 2 + q[None] ** 2) / (2 * 150. ** 2))).real; print('light', np.percentile(L, [5, 50, 90, 98, 99.8])); B = np.clip((L - 0.5) / 3.6, 0, 1) ** 0.8
k = M // N if M >= N else 1; ds = lambda G: G.reshape(N, k, N, k).mean((1, 3)) if k > 1 else np.asarray(Image.fromarray(G.astype(np.float32)).resize((N, N), Image.BICUBIC)); nx, ny = ds(gx / g), ds(gy / g)
im = np.stack([np.clip(0.5 + nx * 0.17, 0, 1), np.clip(0.5 + ny * 0.17, 0, 1), B], -1); Image.fromarray((im * 255 + 0.5).astype(np.uint8)).save(OUT)
