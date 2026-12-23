"""Bake the CC0 ground scans into the layers src/ground.js stacks in a texture array.
usage: bake_layers.py SRC OUT   (SRC holds Poly Haven / ambientCG 1k jpgs, see LAYERS)
Colour: each layer is divided by its own low frequencies (no visible repeats) and scaled to a mean of 0.2 linear, so the shader sets the tint.
Normal map: R,G = OpenGL normal xy, B = roughness."""
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
SRC, OUT = sys.argv[1:3]
PH = lambda n: (f'{n}_diff.jpg', f'{n}_nor_gl.jpg', f'{n}_rough.jpg')
ACG = lambda n: tuple(f'{n}/{n}_1K-JPG_{k}.jpg' for k in ('Color', 'NormalGL', 'Roughness'))
# name: files, chroma kept, low-frequency flattening
LAYERS = [('lawn', ACG('Grass004'), .8, .9), ('leaves', ('forest_leaves_02_diff.jpg', 'forest_leaves_02_nor.jpg', 'forest_leaves_02_rough.jpg'), 1, .6), ('concrete', PH('brushed_concrete_2'), .6, .6),
          ('asphalt', PH('worn_asphalt'), .35, .9), ('pavers', PH('rectangular_paving'), .8, .4), ('soil', PH('mud_forest'), .9, .7), ('pebbles', PH('ganges_river_pebbles'), .9, .5), ('straw', PH('withered_grass'), .8, .7)]
lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
srgb = lambda l: np.where(l <= .0031308, l * 12.92, 1.055 * np.maximum(l, 1e-6) ** (1 / 2.4) - .055)
load = lambda f, m: np.asarray(Image.open(os.path.join(SRC, f)).convert(m).resize((1024, 1024), Image.LANCZOS), np.float32) / 255
for d in ('', '512/'): os.makedirs(f'{OUT}/{d}ground', exist_ok=True)
for name, (c, n, r), chroma, flat in LAYERS:
    col = lin(load(c, 'RGB')); lum = (col @ [.2126, .7152, .0722])[..., None]
    col = np.maximum(lum + (col - lum) * chroma, 1e-4)
    low = np.stack([gaussian_filter(col[..., k], 90, mode='wrap') for k in range(3)], -1)
    col = col / low ** flat; col *= .2 / col.mean((0, 1))
    nor, rough = load(n, 'RGB'), load(r, 'L')
    pack = np.dstack([nor[..., 0], nor[..., 1], rough])
    for size, d in ((1024, ''), (512, '512/')):
        for a, k, q in ((np.clip(srgb(np.clip(col, 0, 1)), 0, 1), 'c', 86), (pack, 'n', 88)):
            Image.fromarray((a * 255 + .5).astype(np.uint8)).resize((size, size), Image.LANCZOS).save(f'{OUT}/{d}ground/{name}_{k}.webp', quality=q, method=6)
    print(name, rough.mean())
