# Surface atlas for the game-day dressing: python3 tools/dressing/atlas.py <folder with the CC0 scans>
# One row per surface, four grey columns: albedo as a share of its own mean, normal x, normal y, roughness. 512 px a cell, all tileable.
import sys, os
import numpy as np
from PIL import Image
SRC, OUT, N = sys.argv[1], os.path.join(os.path.dirname(__file__), '../../assets/dressing'), 512
ROOT = os.path.join(os.path.dirname(__file__), '../..')
def blur(a, s): k = np.fft.fftfreq(a.shape[0]); q = np.exp(-2 * (np.pi * s) ** 2 * (k[:, None] ** 2 + k[None] ** 2)); return np.fft.ifft2(np.fft.fft2(a) * q).real  # wraps, so it tiles
def img(f): return np.asarray(Image.open(f).convert('RGB').resize((1024, 1024), Image.LANCZOS), np.float32) / 255
def ph(n): return [img(f'{SRC}/{n}_{m}_1k.jpg') for m in ('diff', 'nor_gl', 'rough')]
def cg(n): return [img(f'{SRC}/{n}/{n}_1K-JPG_{m}.jpg') for m in ('Color', 'NormalGL', 'Roughness')]
def down(a): return a.reshape(N, 2, N, 2, -1).mean((1, 3))
def pack(d, n, r, gain=1.0, bump=1.0):
    l = down(d) @ np.array([.3, .59, .11], np.float32); l = l ** 2.2; l /= l.mean(); l = np.maximum(0, 1 + (l - 1) * gain)
    n = down(n); r = down(r)[..., 0]
    return [np.clip(l ** (1 / 2.2) * .62, 0, 1), np.clip(.5 + (n[..., 0] - n[..., 0].mean()) * bump, 0, 1), np.clip(.5 + (n[..., 1] - n[..., 1].mean()) * bump, 0, 1), np.clip(r + (.55 - r.mean()), 0, 1)]
rng = np.random.default_rng(4)
def noise(s, seed): return (lambda a: (a - a.mean()) / a.std())(blur(np.random.default_rng(seed).standard_normal((N, N)), s))
def from_height(h, lum, rough, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * k; z = 1 / np.sqrt(1 + gx * gx + gy * gy)
    return [np.clip(lum, 0, 1), np.clip(.5 - gx * z * .5, 0, 1), np.clip(.5 - gy * z * .5, 0, 1), np.clip(rough, 0, 1)]
def scratched():  # paint or moulded plastic that has been handled: hairline scratches, dulled patches
    from PIL import ImageDraw
    im = Image.new('L', (N * 3, N * 3), 0); D = ImageDraw.Draw(im)
    for _ in range(150):
        x, y = rng.uniform(0, N, 2); a = rng.normal(.4, .7); L = rng.exponential(45); b = int(rng.uniform(60, 255))
        for i in range(3):
            for j in range(3): D.line([x + i * N, y + j * N, x + i * N + np.cos(a) * L, y + j * N + np.sin(a) * L], fill=b, width=1)
    s = np.asarray(im, np.float32)[N:2 * N, N:2 * N] / 255; h = -s * .5 + noise(7, 2) * .03
    return from_height(h, .62 + .05 * s + noise(30, 3) * .012 + noise(2, 5) * .006, .5 + s * .3 + noise(25, 4) * .06, .5)
def tarp():  # woven polyethylene with the grid of its folds pressed in
    y, x = np.mgrid[0:N, 0:N] / N; w = np.sin(x * 2 * np.pi * 96) * np.sin(y * 2 * np.pi * 96) * .16
    from PIL import ImageDraw
    q = np.random.default_rng(21); im = Image.new('L', (N * 3, N * 3), 0); D = ImageDraw.Draw(im)  # sharp short creases, as crumpled sheeting has, over soft ripples
    for _ in range(46):
        px, py = q.uniform(0, N, 2); t = q.uniform(0, np.pi); L = q.uniform(30, 150); b = int(q.uniform(60, 220))
        for i in range(3):
            for j in range(3): D.line([px + i * N, py + j * N, px + i * N + np.cos(t) * L, py + j * N + np.sin(t) * L], fill=b, width=2)
    r = np.clip(blur(np.asarray(im, np.float32) / 255, 1.6)[N:2 * N, N:2 * N], 0, 1) * .5; r2 = noise(11, 12) * .10
    c = sum(np.exp(-((np.minimum(np.abs(q - .5), 1 - np.abs(q - .5)) / .006) ** 2)) for q in (x, y)) * .8
    h = w + r * 2.6 + r2 * 1.5 + c * 1.2; return from_height(h, .61 + .035 * r + .05 * c + w * .1, .45 + .15 * r + noise(20, 8) * .04, .55)
def leaves():
    d = np.asarray(Image.open(f'{ROOT}/assets/tex/forest_leaves_02_diff.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS), np.float32) / 255; n = np.asarray(Image.open(f'{ROOT}/assets/tex/forest_leaves_02_nor.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS), np.float32) / 255
    r = np.full_like(d, .8); return pack(d, n, r, 1.0, 1.0)
ROWS = [('plastic', scratched()), ('wool', pack(*ph('poly_wool_herringbone'), 1.3, 2.5)), ('fleece', pack(*ph('polar_fleece'), 1.2, 1.6)), ('knit', pack(*ph('knitted_fleece'), 1.6, 2.5)), ('canvas', pack(*cg('Fabric066'), .8, 2.5)), ('leather', pack(*ph('leather_white'), 1.0, 2.5)),
        ('wood', pack(*ph('plywood'), 1.0)), ('tarp', tarp()), ('paper', pack(*cg('Paper001'), 1.0, .6)), ('metal', pack(*cg('Metal009'), .8)), ('rubber', pack(*ph('rubberized_track'), .7)), ('linen', pack(*ph('rough_linen'), 1.0, 2.0)), ('leaves', leaves())]
A = np.concatenate([np.concatenate(c, 1) for _, c in ROWS], 0); im = Image.fromarray((A * 255 + .5).astype(np.uint8), 'L').convert('RGB')
os.makedirs(OUT, exist_ok=True); im.save(f'{OUT}/surfaces.webp', quality=84, method=6)
os.makedirs(f'{OUT}/512', exist_ok=True); im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(f'{OUT}/512/surfaces.webp', quality=80, method=6)
print([r[0] for r in ROWS], im.size, os.path.getsize(f'{OUT}/surfaces.webp'))
