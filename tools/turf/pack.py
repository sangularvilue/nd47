"""Turns the raw passes of bake.cjs into the shipped ground set.   usage: pack.py RAWDIR ASSETS_TURF [GROUND_LAYERS]
<name>_c: colour with a mean of 0.2 linear (the shader multiplies by 5 and its own tint, as for every layer of src/ground.js).
<name>_n: R,G = OpenGL normal xy (east, north), B = roughness, A = 0.4 + 0.6 x height above the soil / canopy height.
GROUND_LAYERS: also writes 1024 px lawn_c/n and straw_c/n in the form tools/ground/bake_layers.py makes them, ready for assets/tex/ground."""
import sys, os, json
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
RAW, OUT = sys.argv[1:3]; EXT = sys.argv[3] if len(sys.argv) > 3 else None
lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
srgb = lambda l: np.where(l <= .0031308, l * 12.92, 1.055 * np.maximum(l, 1e-6) ** (1 / 2.4) - .055)
half = lambda a: (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
def load(f, fn):  # 4096 in strips to stay small, linear averaging
    im = np.asarray(Image.open(f).convert('RGB')); return np.concatenate([half(fn(im[i:i + 512].astype(np.float32) / 255)) for i in range(0, im.shape[0], 512)])
def save(a, f, q): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f, quality=q, method=4, alpha_quality=55, exact=True)
mean = None
for name in ('lawn', 'straw', 'soil'):
    c, n, h = load(f'{RAW}/{name}_0.png', lin), load(f'{RAW}/{name}_1.png', lambda x: x), load(f'{RAW}/{name}_2.png', lambda x: x)[..., 0]
    m = c.mean((0, 1)); print(name, 'mean', m.round(4), 'height', h.mean().round(3), 'normal', n[..., :2].mean((0, 1)).round(3), 'share above 0.25:', (h > .25).mean().round(3))
    if name == 'lawn': mean = m
    lum = c.mean(2); low = gaussian_filter(lum, 180, mode='wrap'); c = c / (low / low.mean())[..., None] ** .6; c = c * .2 / c.mean((0, 1))
    n[..., 2] = np.where(h > .22, n[..., 2], np.maximum(n[..., 2], .8)); a = .4 + .6 * h
    for s, d, dst in ((2048 if name != 'soil' else 1024, '', OUT), (1024, '512/', OUT)) + (((1024, '', EXT), (512, '512/', EXT)) if EXT and name != 'soil' else ()):
        cc, nn, aa = c, n, a
        if dst == OUT and d: s = 512
        while cc.shape[0] > s: cc, nn, aa = half(cc), half(nn), half(aa)
        p = f'{dst}/{d}' if dst == OUT else f'{dst}/{d}ground/'; os.makedirs(p, exist_ok=True); save(srgb(cc), f'{p}{name}_c.webp', 84); save(np.dstack([nn, aa]), f'{p}{name}_n.webp', 84)
json.dump({'mean': [round(float(v), 5) for v in mean], 'tile': 1.9}, open(f'{OUT}/turf.json', 'w'))
