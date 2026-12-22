"""Lay single bricks cut out of an ambientCG scan (Bricks105, CC0) in a clean running bond with US modular sizes.
usage: lay_bricks.py SCAN_DIR OUT_DIR
Tile: 10 stretchers x 30 courses = 2.133 x 2.032 m. The regular grid lets the shader give every brick on campus its own tint.
nd_brick_d: albedo with each brick's own colour taken out (mean near mid grey), so the shader decides the blend.
nd_brick_n: RG = tangent normal, B = 1 on brick, 0 in the joint."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
S, O = sys.argv[1:3]
L = lambda n: np.asarray(Image.open(f'{S}/Bricks105_2K-JPG_{n}.jpg').convert('RGB'), np.float32) / 255
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
col, nor, dis = lin(L('Color')), L('NormalGL') * 2 - 1, L('Displacement')[..., 0]
flat = dis - nd.gaussian_filter(dis, 90) + dis.mean()
lab, n = nd.label(nd.binary_opening(flat > .80, np.ones((5, 5))))
rects = []
for i, (sy, sx) in enumerate(nd.find_objects(lab)):
    w, h = sx.stop - sx.start, sy.stop - sy.start
    if 160 < w < 205 and 40 < h < 62 and (lab[sy, sx] == i + 1).mean() > .9 and sx.start > 14 and sx.stop < 2034 and sy.start > 12 and sy.stop < 1012: rects.append((sx.start, sx.stop, sy.start, sy.stop))
print(n, 'blobs', len(rects), 'whole stretchers')
N, NX, NY = 2048, 10, 30
CW, CH, J = N / NX, N / NY, 9.0                        # cell and joint in px (10 mm is 9.6 px across, 10 px up)
rng = np.random.default_rng(1842)
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) + .5
rowT = np.floor(yy / CH).astype(int); fb = (NY - 1 - rowT) % 2        # courses counted from the bottom: odd ones shift half a brick
qx = xx / CW + .5 * fb; cx = np.floor(qx).astype(int) % NX
u, v = (qx % 1) * CW, yy - rowT * CH
# every brick a touch out of true
rj = rng.normal(0, 1, (NY, NX, 6)).astype(np.float32); a = rj[rowT, cx]
bw, bh = CW - J + a[..., 0] * 1.0, CH - J + a[..., 1] * .5
bu = (u - CW / 2 - a[..., 2] * .8) / bw + .5; bv = (v - CH / 2 - a[..., 3] * .4 - (u - CW / 2) * a[..., 4] * .0025) / bh + .5
order = np.concatenate([rng.permutation(len(rects)) for _ in range(NX * NY // len(rects) + 1)])[:NX * NY].reshape(NY, NX)
flip = np.where(rng.random((NY, NX)) < .5, -1, 1)
R = np.array(rects, np.float32)[order[rowT, cx]]; fl = flip[rowT, cx]
su = np.where(fl < 0, 1 - bu, bu)
sx = np.clip(R[..., 0] + su * (R[..., 1] - R[..., 0]), R[..., 0] - 7, R[..., 1] + 7); sy = np.clip(R[..., 2] + bv * (R[..., 3] - R[..., 2]), R[..., 2] - 6, R[..., 3] + 6)
smp = lambda im: nd.map_coordinates(im, [sy - .5, sx - .5], order=1, mode='nearest')
C = np.stack([smp(col[..., k]) for k in range(3)], -1); H = smp(dis); nx, ny = smp(nor[..., 0]) * fl, smp(nor[..., 1])
# distance inside the brick edge with a slightly ragged arris
def noise(sig, s=1):
    z = nd.gaussian_filter(rng.normal(size=(N, N)).astype(np.float32), sig, mode='wrap'); return z / z.std() * s
rag = noise(5, .55) + noise(14, .7)
ed = np.minimum(np.minimum(bu, 1 - bu) * bw, np.minimum(bv, 1 - bv) * bh) + rag
mask = np.clip(ed / 2.2 + .3, 0, 1)
# take each brick's mean colour and the scan's pink out, keep spots, scratches and firing marks
lum = C @ np.array([.2126, .7152, .0722], np.float32)
key = rowT * NX + cx; w = (mask > .95).astype(np.float32); m = np.bincount(key.ravel(), (lum * w).ravel(), NX * NY) / np.maximum(1, np.bincount(key.ravel(), w.ravel(), NX * NY))
rel = np.clip(lum / m[key], .55, 1.35)
mc = np.stack([np.bincount(key.ravel(), (C[..., k] * w).ravel(), NX * NY) for k in range(3)], -1); mc /= mc.sum(-1, keepdims=True); chroma = C / np.maximum(C.sum(-1, keepdims=True), 1e-4) / mc[key]
face = .42 * rel[..., None] * np.clip(chroma, .7, 1.4) ** .7
face *= 1 + (noise(1.0, .03) + noise(3, .02))[..., None]
sand = 1 + noise(.8, .10) + noise(2.2, .06) + noise(40, .05)
mort = .40 * sand[..., None] * np.array([1.02, 1.0, .95], np.float32)
D = mort * (1 - mask[..., None]) + face * mask[..., None]
# height in px: joint struck about 5 mm back, sandy; arris rolls over 3 px; fine relief from the scan normals
hgt = nd.gaussian_filter(np.clip(ed / 3.5, 0, 1) ** .7 * 4.6, .7, mode='wrap') + (1 - mask) * (noise(1, .28) + noise(3, .3))
gx = -(np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) / 2; gy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) / 2
tilt = rj[rowT, cx]
X = gx + mask * (nx * .9 + tilt[..., 5] * .012); Y = gy + mask * (ny * .9 + tilt[..., 4] * .012)
l = np.sqrt(X * X + Y * Y + 1); NM = np.stack([X / l * .5 + .5, Y / l * .5 + .5, mask], -1)
ao = np.clip(.62 + .38 * np.clip((ed + 3) / 5, 0, 1), 0, 1); D *= ao[..., None]
print('mean linear', D.mean((0, 1)))
sv = lambda a, n, q: [Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).resize((s, s), Image.LANCZOS).save(f'{O}/{p}{n}.webp', quality=q, method=6) for s, p in ((N, ''), (512, '512/'))]
sv(srgb(D), 'nd_brick_d', 88); sv(NM, 'nd_brick_n', 90)
