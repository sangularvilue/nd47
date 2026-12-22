"""Bake the texture set used by src/extras/walks.js.   usage: bake.py SRC OUT
SRC: Poly Haven brushed_concrete_03, granular_concrete (2k jpg) and ambientCG PavingStones092 (2k jpg), all CC0.
OUT gets <layer>_c.webp (colour, mean 0.2 linear), <layer>_n.webp (normal xy + roughness) and wear.webp (R cracks, G leaf stains, B gum and spots; 8 m)."""
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates
SRC, OUT = sys.argv[1:3]; os.makedirs(OUT + '/512', exist_ok=True); rng = np.random.default_rng(47)
lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
srgb = lambda l: np.where(l <= .0031308, l * 12.92, 1.055 * np.maximum(l, 1e-6) ** (1 / 2.4) - .055)
load = lambda f, m, n=1024: np.asarray(Image.open(os.path.join(SRC, f)).convert(m).resize((n, n), Image.LANCZOS), np.float32) / 255
def save(a, name, q):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
    for n, d in ((im.width, ''), (im.width // 2, '512/')): im.resize((n, n), Image.LANCZOS).save(f'{OUT}/{d}{name}.webp', quality=q, method=6)
def flat(col, amt, s=80):
    low = np.stack([gaussian_filter(col[..., k], s, mode='wrap') for k in range(3)], -1); col = col / low ** amt; return col * .2 / col.mean((0, 1))
def pack(name, col, nor, rough):
    save(srgb(np.clip(col, 0, 1)), name + '_c', 88); save(np.dstack([nor[..., 0], nor[..., 1], rough]), name + '_n', 90)
def tonormal(h, k):  # wrapped height [m] -> normal xy, k = texels per metre
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k / 2; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k / 2; l = np.sqrt(dx * dx + dy * dy + 1); return np.dstack([-dx / l, dy / l]) * .5 + .5
def noise(n, f, oct=4, seed=0):
    r = np.random.default_rng(seed); o = np.zeros((n, n), np.float32); y, x = np.mgrid[0:n, 0:n] / n
    for i in range(oct):
        g = r.standard_normal((f << i, f << i)); o += map_coordinates(g, [y * (f << i), x * (f << i)], order=1, mode='grid-wrap').astype(np.float32) * .55 ** i
    return (o - o.mean()) / o.std()

# broomed concrete: strokes run across the texture; exposed grit from the second scan
c = lin(load('brushed_concrete_03_diff.jpg', 'RGB')); g = lin(load('granular_concrete_diff.jpg', 'RGB'))
col = flat(c, .8) * (flat(g, .9, 20) / .2) ** .55; lum = col.mean(-1, keepdims=True); col = lum + (col - lum) * .7
n1, n2 = load('brushed_concrete_03_nor_gl.jpg', 'RGB') * 2 - 1, load('granular_concrete_nor_gl.jpg', 'RGB') * 2 - 1
nor = np.clip((n1[..., :2] * 1.0 + n2[..., :2] * .5) * .5 + .5, 0, 1); pack('concrete', flat(col, 0), nor, load('brushed_concrete_03_rough.jpg', 'L') * .5 + .45)

# clay pavers: courses horizontal, 1.35 m a side
c = lin(load('p92/PavingStones092_2K-JPG_Color.jpg', 'RGB')); d = load('p92/PavingStones092_2K-JPG_Displacement.jpg', 'L'); ao = load('p92/PavingStones092_2K-JPG_AmbientOcclusion.jpg', 'L')
rel = d - gaussian_filter(d, 26, mode='wrap'); joint = np.clip((-rel - .02) / .05, 0, 1)
lum = c.mean(-1, keepdims=True); c = lum + (c - lum) * .72; c *= np.array([1.04, .98, .84]); c *= ao[..., None]
sand = np.array([.20, .16, .11]) * (.7 + .3 * noise(1024, 128, 2, 3)[..., None] * .5 + .3); c = c * (1 - joint[..., None] * .75) + sand * joint[..., None] * .75 # the white mortar of the scan becomes jointing sand
nn = load('p92/PavingStones092_2K-JPG_NormalGL.jpg', 'RGB'); pack('brick', flat(c, .45, 160), nn[..., :2], np.clip(load('p92/PavingStones092_2K-JPG_Roughness.jpg', 'L') * .5 + .42 + joint * .1, 0, 1))

# ironwork, 512 px a tile: [detectable warning plate | round cover] over [pull-box lid | drain grate]
N = 512; y, x = (np.mgrid[0:N, 0:N] + .5) / N; H = np.zeros((1024, 1024), np.float32); C = np.zeros((1024, 1024, 3), np.float32); R = np.ones((1024, 1024), np.float32) * .6
sm = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
def cell(ix, iy, h, col, ro, size):  # h in metres over a tile of `size` metres
    s = np.s_[iy * N:(iy + 1) * N, ix * N:(ix + 1) * N]; H[s] = h / size; C[s] = col; R[s] = ro
rust = np.clip(noise(N, 5, 5, 8) * .5 + .3, 0, 1)[..., None]; dirt = np.clip(noise(N, 4, 5, 9) * .35 + .5, 0, 1)
iron = np.array([.062, .056, .052]) * (1 - rust) + np.array([.105, .058, .034]) * rust
# plate: 13 x 13 truncated domes over 0.61 m
k = 13; u = (x * k) % 1 - .5; v = (y * k) % 1 - .5; r = np.hypot(u, v) * .61 / k; dome = 1 - sm(.0058, .0118, r); seam = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y)) * .61
h = dome * .005 - (1 - sm(0, .004, seam)) * .004 + noise(N, 64, 2, 4) * .00012; wornoff = dome * sm(.002, .0, r)
plate = np.array([.30, .092, .052]) * (.78 + .22 * dirt[..., None]) * (1 - .35 * (sm(.009, .0125, r) * (1 - sm(.0125, .017, r)))[..., None]); plate = plate * (1 - .30 * dome[..., None] * dirt[..., None]) + np.array([.36, .22, .16]) * .30 * (dome * dirt)[..., None]
cell(0, 0, h, plate, .66 - .12 * dome, .61)
# round cover: raised rim, checker of raised bars, two pick holes (0.66 m)
a, b = (x - .5) * .66, (y - .5) * .66; rr = np.hypot(a, b); p = .034; i, j = np.floor(a / p), np.floor(b / p); uu, vv = a / p - i - .5, b / p - j - .5; flip = ((i + j) % 2) > 0; P, Q = np.where(flip, uu, vv), np.where(flip, vv, uu)
bar = (1 - sm(.30, .37, abs(P))) * (1 - sm(.09, .15, abs(Q))) * (1 - sm(.268, .272, rr)); ring = sm(.276, .279, rr) * (1 - sm(.292, .295, rr)); gap = sm(.295, .297, rr) * (1 - sm(.300, .302, rr)); rim = sm(.302, .304, rr)
pick = np.maximum(1 - sm(.010, .013, np.hypot(a - .22, b)), 1 - sm(.010, .013, np.hypot(a + .22, b))); top = np.clip(bar + ring + rim, 0, 1)
cell(1, 0, top * .0035 - gap * .012 - pick * .012, iron * (.75 + .75 * top[..., None] * dirt[..., None]) * (1 - .85 * np.maximum(gap, pick)[..., None]) + np.array([.10, .08, .055]) * ((1 - top) * dirt * .35)[..., None], .62 - .2 * top, .66)
# pull-box lid: polymer concrete in an iron frame, two bolts, a cast label bar (0.6 m)
e = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y)) * .6; g2 = sm(.022, .024, e) * (1 - sm(.028, .030, e)); fr = 1 - sm(.022, .024, e); bolt = np.maximum(1 - sm(.012, .014, np.hypot((x - .5) * .6, (y - .1) * .6)), 1 - sm(.012, .014, np.hypot((x - .5) * .6, (y - .9) * .6)))
lab = (abs(x - .5) < .22) & (abs(y - .5) < .05); let = lab & (np.abs(((x - .28) / .44 * 8) % 1 - .5) < .34) & (abs(y - .5) < .03) & (noise(N, 34, 1, 21) > -.4); stone = np.array([.20, .185, .16]) * (.8 + .4 * dirt[..., None]) * (1 + .12 * noise(N, 128, 2, 5)[..., None])
diam = (np.abs(((x + y) * 24) % 1 - .5) < .1) | (np.abs(((x - y) * 24) % 1 - .5) < .1)
cell(0, 1, -g2 * .010 - bolt * .006 + gaussian_filter((diam & ~lab & (e > .035)).astype(np.float32), .8) * .0012 + gaussian_filter(let.astype(np.float32), .8) * -.0015, np.where((fr > .5)[..., None], iron, stone) * (1 - .8 * np.maximum(g2, bolt)[..., None]) * (1 - .35 * let[..., None]), .85 - .2 * fr, .6)
# grate: slots with a cross rib (0.5 m)
e = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y)) * .5; s = (y * 14) % 1 - .5; slot = (1 - sm(.20, .27, abs(s))) * sm(.030, .034, e) * sm(.008, .012, abs(x - .5) * .5)
cell(1, 1, -slot * .022 - sm(.018, .02, e) * (1 - sm(.022, .024, e)) * .005, iron * (.8 + .6 * dirt[..., None]) * (1 - .96 * slot[..., None]), .5 + .4 * slot, .5)
pack('iron', C, tonormal(H, 512), R)   # colour stays absolute here

# wear sheet
M = 2048; S = M / 8.; crack = Image.new('L', (M, M), 0); D = ImageDraw.Draw(crack)
def wander(x, y, a, L, w, depth=0):
    a0 = a; t = 0
    while t < L:
        st = rng.uniform(5, 16); a += rng.normal(0, .38); a += (a0 - a) * .25; x2, y2 = x + np.cos(a) * st, y + np.sin(a) * st; ww = max(1, w * (1 - .55 * t / L) * rng.uniform(.6, 1.3))
        for ox in (-M, 0, M):
            for oy in (-M, 0, M): D.line([x + ox, y + oy, x2 + ox, y2 + oy], fill=int(255 * min(1, .55 + ww / 5)), width=int(round(ww)))
        x, y = x2, y2; t += st
        if depth < 2 and rng.random() < .035: wander(x, y, a + rng.choice([-1, 1]) * rng.uniform(.6, 1.3), L * rng.uniform(.15, .4), w * .6, depth + 1)
for _ in range(11): wander(rng.uniform(0, M), rng.uniform(0, M), rng.uniform(0, 6.28), rng.uniform(300, 1300), rng.uniform(1.4, 3.4))
stain = np.zeros((M, M), np.float32)
def leaf(kind, n=120):
    im = Image.new('L', (n, n), 0); q = ImageDraw.Draw(im); th = np.linspace(0, 2 * np.pi, 90, endpoint=False)
    if kind == 0: r = .55 + .33 * np.cos(5 * th) + .10 * np.cos(15 * th) + rng.normal(0, .015, 90)      # maple
    elif kind == 1: r = (.36 + .56 * np.abs(np.cos(th)) ** 1.4) * (1 + .20 * np.cos(9 * th))              # oak
    else: r = .32 + .55 * np.abs(np.cos(th)) ** 1.8                                                         # elm, ash
    q.polygon([(n / 2 + n * .46 * a * np.cos(b), n / 2 + n * .46 * a * np.sin(b)) for a, b in zip(r, th)], fill=255); q.line([n / 2, n / 2, n * .97, n / 2], fill=255, width=2); return im
for _ in range(330):
    sz = int(rng.uniform(16, 40)); im = leaf(rng.integers(0, 3)).rotate(rng.uniform(0, 360)).resize((sz, sz), Image.LANCZOS).filter(ImageFilter.GaussianBlur(rng.uniform(.4, 1.4))); a = np.asarray(im, np.float32) / 255; edge = np.clip(a - gaussian_filter(a, 2.5) * .8, 0, 1); a = (a * .55 + edge * .9) * rng.uniform(.15, 1) ** 1.5
    ix, iy = np.ix_((np.arange(sz) + rng.integers(0, M)) % M, (np.arange(sz) + rng.integers(0, M)) % M); stain[ix, iy] = np.maximum(stain[ix, iy], a)
spots = np.zeros((M, M), np.float32)
for i in range(420):
    r = rng.uniform(2.2, 4.6) if i < 120 else rng.uniform(.8, 2.2); n = int(r * 3) * 2 + 3; yy, xx = np.mgrid[0:n, 0:n] - n / 2; ph = rng.uniform(0, 6.28); t = np.arctan2(yy, xx); a = np.clip((r * (1 + .18 * np.sin(2 * t + ph) + .1 * np.sin(5 * t)) - np.hypot(xx, yy)) / 1.2 + .5, 0, 1) * rng.uniform(.4, 1)
    ix, iy = np.ix_((np.arange(n) + rng.integers(0, M)) % M, (np.arange(n) + rng.integers(0, M)) % M); spots[ix, iy] = np.maximum(spots[ix, iy], a)
ck = gaussian_filter(np.asarray(crack, np.float32) / 255, .7, mode='wrap'); save(np.dstack([np.clip(ck * 1.5, 0, 1), np.clip(stain, 0, 1), spots]), 'wear', 86)
