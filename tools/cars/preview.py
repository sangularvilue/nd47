"""quick looks at a mesh without a browser: ray casts, a sky with a tree line and asphalt in the reflection.  look(V, F, N, colour, views, out)"""
import sys, numpy as np; sys.path.insert(0, __import__('os').environ.get('EMBREE', '/tmp/claude-0/s/944612366391/scratchpad/out_cars/py'))
from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
from PIL import Image
def scene(V, F): s = rs.EmbreeScene(); TriangleMesh(s, V[F].astype(np.float32)); return s
def env(d):
    y = d[:, 1]; az = np.arctan2(d[:, 0], d[:, 2]); line = .07 + .03 * np.sin(az * 9) + .02 * np.sin(az * 23); sky = np.array([.45, .60, .85]) + (np.array([1.1, 1.0, .9]) - np.array([.45, .60, .85])) * np.exp(-np.maximum(y, 0) * 4)[:, None]
    c = np.where((y < line)[:, None], np.array([.10, .10, .06]), sky); return np.where((y < 0)[:, None], np.array([.16, .15, .14]) * (1 + y[:, None] * .5), c)
def look(V, F, N, C, views, out, W=800, H=450, gloss=None):
    S = scene(V, F); ims = []; sun = np.array([.55, .5, .65]); sun /= np.linalg.norm(sun); gl = np.ones(len(F)) if gloss is None else gloss
    for e, t, fov in views:
        e, t = np.array(e, float), np.array(t, float); fw = t - e; fw /= np.linalg.norm(fw); r = np.cross(fw, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, fw); k = np.tan(np.radians(fov) / 2)
        a, b = np.meshgrid((np.arange(W) + .5) / W * 2 - 1, 1 - (np.arange(H) + .5) / H * 2); d = fw + r * (a.ravel() * k * W / H)[:, None] + u * (b.ravel() * k)[:, None]; d /= np.linalg.norm(d, axis=1, keepdims=True); o = np.tile(e, (len(d), 1))
        q = S.run(o.astype(np.float32), d.astype(np.float32), output=1); tri = q['primID']; hit = tri >= 0; im = env(d); g = -o[:, 1] / np.minimum(d[:, 1], -1e-6); gp = o + d * g[:, None]; under = (d[:, 1] < 0) & (g < 40)
        idx = np.where(under & ~hit)[0]; occ = S.run((gp[idx] + [0, .003, 0]).astype(np.float32), np.tile(sun, (len(idx), 1)).astype(np.float32)) >= 0; im[idx] = np.where(occ[:, None], .07, .22)
        h = np.where(hit)[0]; T = F[tri[h]]; uu, vv = q['u'][h][:, None], q['v'][h][:, None]; n = N[T[:, 0]] * (1 - uu - vv) + N[T[:, 1]] * uu + N[T[:, 2]] * vv; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        p = o[h] + d[h] * q['tfar'][h][:, None]; c = C[tri[h]]; nl = np.maximum(n @ sun, 0); vis = S.run((p + n * 2e-3).astype(np.float32), np.tile(sun, (len(p), 1)).astype(np.float32)) < 0
        rf = d[h] - 2 * (d[h] * n).sum(1)[:, None] * n; co = np.clip(-(d[h] * n).sum(1), 0, 1); fr = (.04 + .96 * (1 - co) ** 5) * gl[tri[h]]
        im[h] = c * (nl * vis * 1.6 + .35 + .2 * n[:, 1])[:, None] + env(rf) * fr[:, None]; ims.append(im.reshape(H, W, 3))
    n = 2; rows = [np.concatenate(ims[i:i + n] + [np.zeros_like(ims[0])] * (n - len(ims[i:i + n])), 1) for i in range(0, len(ims), n)]
    Image.fromarray((np.clip(np.concatenate(rows), 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(out, quality=88)
VIEWS = [((3.0, 1.6, 4.6), (0, .72, .15), 46), ((6.6, 1.3, 0), (0, .78, 0), 42), ((2.9, 1.7, -4.7), (0, .75, -.15), 46), ((.0, 1.3, 6.5), (0, .8, 0), 32)]
