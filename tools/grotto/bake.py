"""Bake the stone textures used by src/grotto/.   usage: python -I bake.py SRC OUT
SRC: Poly Haven rock_04, rock_08 and worn_rock_natural_01 (1k jpg: <id>_diff, <id>_nor_gl, <id>_rough), all CC0.
OUT gets granite_c / sandstone_c (colour around a neutral mean of 0.35 linear: the stones carry their own tone) and *_n (normal xy + roughness), at 1024 and 512."""
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
SRC, OUT = sys.argv[1:3]; os.makedirs(OUT + '/512', exist_ok=True)
lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
srgb = lambda l: np.where(l <= .0031308, l * 12.92, 1.055 * np.maximum(l, 1e-6) ** (1 / 2.4) - .055)
load = lambda f, m='RGB': np.asarray(Image.open(os.path.join(SRC, f + '.jpg')).convert(m).resize((1024, 1024), Image.LANCZOS), np.float32) / 255
def save(a, name, q):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); im.save(f'{OUT}/{name}.webp', quality=q, method=6); im.resize((512, 512), Image.LANCZOS).save(f'{OUT}/512/{name}.webp', quality=q, method=6)
def flat(c, amt, s):  # take out the slow drift, so repeats do not show
    low = np.stack([gaussian_filter(c[..., k], s, mode='wrap') for k in range(3)], -1); return c / low ** amt
def chroma(c, k):
    l = c.mean(-1, keepdims=True); return l + (c - l) * k
def finish(c, contrast, mean=.35):
    c = c / c.mean((0, 1)); c = np.maximum(c, .02) ** contrast; return c / c.mean((0, 1)) * mean
def normal(ids, ks):
    n = sum((load(i + '_nor_gl')[..., :2] * 2 - 1) * k for i, k in zip(ids, ks)); return n * .5 + .5
# broken faces: the tile falls into cells, each a flat facet with its own tilt; the borders are the arrises between them
def facets(n, amp, seed, soft=1.2, warp=14):
    r = np.random.default_rng(seed); p = r.random((n, 2)) * 1024; tilt = r.normal(0, amp, (n, 2)); tone = r.normal(0, 1, n)
    q = np.concatenate([p + [i * 1024, j * 1024] for i in (-1, 0, 1) for j in (-1, 0, 1)]); y, x = np.mgrid[0:1024, 0:1024].astype(np.float32)
    w = [gaussian_filter(r.normal(0, 1, (1024, 1024)), 22, mode='wrap') for _ in range(2)]; w = [k / k.std() * warp for k in w]
    d, i = cKDTree(q).query(np.dstack([x + w[0], (y + w[1]) * 1.35 % 1382.4]).reshape(-1, 2) / [1, 1.35], k=2); e = np.exp(-((d[:, 1] - d[:, 0]) / 3.5) ** 2).reshape(1024, 1024); i = i[:, 0] % n
    return np.dstack([gaussian_filter(tilt[i, k].reshape(1024, 1024), soft, mode='wrap') for k in range(2)]), gaussian_filter(tone[i].reshape(1024, 1024), 1, mode='wrap'), gaussian_filter(e, .8, mode='wrap')
F1, F2 = facets(80, .19, 3, 1.2, 5), facets(800, .12, 4, .9, 3)
# granite: the speckle of one scan under the weathering stains of the other
a = flat(lin(load('rock_04_diff')), .85, 60); b = flat(lin(load('rock_08_diff')), .5, 90); a /= a.mean((0, 1)); b /= b.mean((0, 1))
g = finish(chroma(np.maximum(a, .05) ** .55 * np.maximum(b, .05) ** .9,   .55) * (1 + .07 * F1[1] + .04 * F2[1])[..., None] * (1 - .3 * F1[2] - .1 * F2[2])[..., None], 1.15)
save(srgb(np.clip(g, 0, 1)), 'granite_c', 90); save(np.dstack([normal(['rock_04', 'rock_08'], [.75, .55]) + F1[0] * .5 + F2[0] * .5, np.clip(load('rock_04_rough', 'L') * .45 + .5, 0, 1)]), 'granite_n', 91)
# sandstone: sawn and worn flags; the yellow lichen of the scan is painted out by its own surroundings
c = lin(load('worn_rock_natural_01_diff')); y = np.clip((np.minimum(c[..., 0], c[..., 1]) / (c[..., 2] + .02) - 4.5) / 2, 0, 1); y = gaussian_filter(y, 3)[..., None]; low = np.stack([gaussian_filter(c[..., k], 20, mode='wrap') for k in range(3)], -1); c = c * (1 - y) + low * y
save(srgb(np.clip(finish(chroma(flat(c, .7, 80), .5), .8), 0, 1)), 'sandstone_c', 90); save(np.dstack([normal(['worn_rock_natural_01'], [.8]), np.clip(load('worn_rock_natural_01_rough', 'L') * .5 + .4, 0, 1)]), 'sandstone_n', 91)
# low plants for the bank: two yew and two box sprays out of the planting atlas (assets/planting, see tools/planting/atlas.py)
P = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/planting/plants.webp')).convert('RGB'); K = P.height // 4; O = Image.new('RGBA', (1024, 1024))
for k in range(4):
    c = P.crop((k * K, 0, k * K + K, K)); c.putalpha(P.crop((2048 + k * K, 0, 2048 + k * K + K, K)).convert('L')); O.paste(c, (k % 2 * 512, k // 2 * 512))
O.save(OUT + '/cover.webp', quality=88, method=6); O.resize((512, 512), Image.LANCZOS).save(OUT + '/512/cover.webp', quality=88, method=6)
