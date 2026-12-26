# The ground's scan layers for phones as ETC2 (a quarter of the memory of plain pixels, and the graphics card reads it as it is):
#   python tools/ground/etc2.py      needs numpy, pillow, etcpak
# assets/tex/512/ground/<layer>_c.webp, _n.webp -> layers_c.bin, layers_n.bin (gzip): per mip level, 512 down to 4, all layers one after another, RGBA8 ETC2 EAC.
#   c: colour (sRGB), alpha = height       n: alpha = slope x, colour (grey) = slope y; alpha is the finer channel. Roughness is a constant per layer in the shader.
import gzip, os
import numpy as np, etcpak
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/tex/512/ground/')
LAYERS = ['lawn', 'leaves', 'concrete', 'asphalt', 'pavers', 'soil', 'pebbles', 'straw']  # as in src/ground.js
lin = lambda v: np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)
srgb = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - 0.055)
half = lambda a: (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
def encode(a):
    px = np.clip(np.rint(a * 255), 0, 255).astype(np.uint8); return etcpak.compress_etc2_rgba(np.ascontiguousarray(px).tobytes(), px.shape[1], px.shape[0])
C, N, under = [], [], np.asarray(Image.open(f'{D}{LAYERS[-1]}_c.webp').convert('RGB')) / 255.0
for l in LAYERS:
    c = np.asarray(Image.open(f'{D}{l}_c.webp').convert('RGB')) / 255.0; n = np.asarray(Image.open(f'{D}{l}_n.webp').convert('RGBA')) / 255.0
    # as src/ground.js stacks the pictures on one canvas: each slope picture lies over the ones before it through its alpha, the first over the last colours. The lawn's look is tuned to that
    A = n[..., 3:]; n = under = np.dstack([n[..., :3] * A + under[..., :3] * (1 - A), np.ones_like(A)])
    C.append(np.dstack([lin(c), n[..., 3]])); N.append(np.dstack([n[..., 1]] * 3 + [n[..., 0]]))
for name, S in (('c', C), ('n', N)):
    out = b''
    while S[0].shape[0] >= 4:
        for a in S: out += encode(np.dstack([srgb(a[..., :3]), a[..., 3]]) if name == 'c' else a)
        S = [half(a) for a in S]
    z = gzip.compress(out, 9, mtime=0); open(f'{D}layers_{name}.bin', 'wb').write(z); print(name, len(out), len(z))
