"""Bakes assets/roofs/slate_n.webp and slate_c.webp: a 4 x 4 atlas of individual riven slates (about 1.3 mm per texel).

The roof shader deals these out at random, one per slate, so no part of a roof repeats.
  slate_n  RG tangent normal of the cleft face, B roughness
  slate_c  R lightness of the stone (0.5 = mean), G lichen crust, B depth of slate left at the edge (below 0.5 = chipped away)
In every cell x runs along the eave and image-up is up the slope; the bottom of the cell is the exposed tail.
"""
import os, sys
import numpy as np
from scipy import ndimage as nd
from PIL import Image

C, N = 256, 4
rng = np.random.default_rng(47)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'roofs')


def noise(sx, sy, n=C):
    g = nd.gaussian_filter(rng.standard_normal((n + 64, n + 64)), (sy, sx))[32:-32, 32:-32]
    return (g - g.mean()) / g.std()


def step(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def slate(i):
    y, x = np.mgrid[0:C, 0:C] / (C - 1.0)
    tail = 1 - y                                                        # 0 at the tail (bottom row)
    # the cleft face: thin sheets that let go along wandering contours, over a gently uneven bed
    bed = noise(46, 60) * 0.6 + noise(17, 26) * 0.35 + noise(6, 10) * 0.12
    k = rng.uniform(0.55, 1.35)
    f = bed * k + rng.random()
    h = (np.floor(f) + step(f - np.floor(f), 0.80, 0.98)) / k           # terraces
    m = step(noise(22, 22), -0.6, 1.1)                                    # the sheets only show in places
    h = h * 0.6 * m + bed * (1 - 0.6 * m) * 0.75 + noise(1.2, 5) * 0.022 + noise(0.8, 0.9) * 0.02
    # chips: a nibbled tail, dressed sides, sometimes a lost corner
    rag = 0.022 + 0.012 * np.clip(noise(13, 60)[C // 2], -1.2, 3) + 0.005 * noise(4, 40)[C // 2]
    edge = tail - np.clip(rag, 0.002, 0.09)[None, :]
    side = np.minimum(x, 1 - x) - np.clip(0.010 + 0.010 * noise(60, 6)[:, C // 2], 0.0, 0.05)[:, None]
    d = np.minimum(edge, side)
    if rng.random() < 0.4:
        s = rng.uniform(0.07, 0.17); cx = x if rng.random() < 0.5 else 1 - x
        d = np.minimum(d, (cx + tail * rng.uniform(0.7, 1.4) - s + noise(4, 4) * 0.008) * 0.7)
    cover = np.clip(0.5 + d * 14, 0, 1)
    h -= (1 - step(d, 0.0, 0.045)) * 0.9                                # spalled bevel where it was trimmed
    # stone colour: bedding ribbons, rust blooms, water marks
    ang = rng.uniform(-0.5, 0.5)
    rib = nd.gaussian_filter1d(rng.standard_normal(3 * C), 5); rib /= rib.std()
    lum = 0.5 + 0.045 * rib[np.clip((tail + x * ang + 1) * C + bed * 5, 0, 3 * C - 1).astype(int)] * rng.uniform(0.2, 1.2)
    lum += noise(24, 30) * 0.035 + noise(1, 1) * 0.022 + noise(3, 9) * 0.02 + (h - h.mean()) * 0.05
    lum += (1 - step(d, 0.0, 0.03)) * 0.13                              # fresh stone in the bevel is paler
    lum -= step(tail, 0.86, 1.0) * 0.07
    # lichen: crusts with a lobed rim, growing from the edges in
    lich = np.zeros((C, C)); warp = (noise(7, 7) * 0.012, noise(7, 7) * 0.012)
    for _ in range(int(rng.integers(3, 15))):
        r = rng.uniform(0.008, 0.055) * (1.5 if rng.random() < 0.15 else 1); px, py = rng.random(), rng.random() ** 1.5
        q = np.hypot(x + warp[0] - px, tail + warp[1] - py) / r
        lich = np.maximum(lich, (1 - step(q, 0.75, 1.05)) * (0.62 + 0.38 * step(q, 0.35, 0.9)) * rng.uniform(0.5, 1))
    lich *= np.clip(0.85 + noise(1.3, 1.3) * 0.25, 0, 1)
    h += lich * 0.10
    gy, gx = np.gradient(nd.gaussian_filter(h, 0.6))
    S = 7.5
    nx, ny = -gx * S, gy * S
    l = np.sqrt(nx * nx + ny * ny + 1)
    rough = np.clip(0.60 + noise(9, 14) * 0.05 + noise(1.5, 1.5) * 0.03 + lich * 0.3 + (1 - cover) * 0.2, 0.3, 1)
    return np.dstack([nx / l * 0.5 + 0.5, ny / l * 0.5 + 0.5, rough]), np.dstack([np.clip(lum - lum.mean() + 0.5, 0, 1), lich, cover])


A = np.zeros((C * N, C * N, 3)); B = A.copy()
for i in range(N * N):
    r, c = divmod(i, N); a, b = slate(i)
    A[r * C:(r + 1) * C, c * C:(c + 1) * C] = a; B[r * C:(r + 1) * C, c * C:(c + 1) * C] = b
for name, m, q in (('slate_n', A, 90), ('slate_c', B, 86)):
    im = Image.fromarray((np.clip(m, 0, 1) * 255 + 0.5).astype(np.uint8))
    im.save(f'{OUT}/{name}.webp', quality=q, method=6)
    im.resize((512, 512), Image.LANCZOS).save(f'{OUT}/512/{name}.webp', quality=q, method=6)
if len(sys.argv) > 1:
    Image.fromarray((np.hstack([A, B]) * 255).clip(0, 255).astype(np.uint8)).save(sys.argv[1])
