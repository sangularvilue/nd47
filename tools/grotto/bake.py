"""Bake the stone textures used by src/grotto/.   usage: python -I bake.py SRC OUT
SRC: Poly Haven rock_04, rock_08 and worn_rock_natural_01 (1k jpg: <id>_diff, <id>_nor_gl, <id>_rough), all CC0.
OUT gets granite_c / sandstone_c (colour around a neutral mean of 0.35 linear: the stones carry their own tone) and *_n (normal xy + roughness), at 1024 and 512."""
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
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
# granite: the speckle of one scan under the weathering stains of the other
a = flat(lin(load('rock_04_diff')), .85, 60); b = flat(lin(load('rock_08_diff')), .5, 90); a /= a.mean((0, 1)); b /= b.mean((0, 1))
g = finish(chroma(np.maximum(a, .05) ** .55 * np.maximum(b, .05) ** .9, .55), 1.0)
save(srgb(np.clip(g, 0, 1)), 'granite_c', 90); save(np.dstack([normal(['rock_04', 'rock_08'], [.8, .7]), np.clip(load('rock_04_rough', 'L') * .45 + .5, 0, 1)]), 'granite_n', 91)
# sandstone: sawn and worn flags; the yellow lichen of the scan is painted out by its own surroundings
c = lin(load('worn_rock_natural_01_diff')); y = np.clip((np.minimum(c[..., 0], c[..., 1]) / (c[..., 2] + .02) - 4.5) / 2, 0, 1); y = gaussian_filter(y, 3)[..., None]; low = np.stack([gaussian_filter(c[..., k], 20, mode='wrap') for k in range(3)], -1); c = c * (1 - y) + low * y
save(srgb(np.clip(finish(chroma(flat(c, .7, 80), .5), .8), 0, 1)), 'sandstone_c', 90); save(np.dstack([normal(['worn_rock_natural_01'], [.8]), np.clip(load('worn_rock_natural_01_rough', 'L') * .5 + .4, 0, 1)]), 'sandstone_n', 91)
