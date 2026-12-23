"""Wall material tiles for src/extras/walls.js.
usage: make_tiles.py SRC_DIR OUT_DIR
SRC_DIR holds CC0 scans: Bricks105/ (ambientCG 2K JPG), sandstone_blocks_05_*.jpg and concrete_wall_008_*.jpg (Poly Haven 2k).
Every material ships two files, joined into RGBA texture arrays when loaded:
  <name>_c.webp  albedo, sRGB, with the average colour of each brick or stone taken out (mean 0.42 linear) so the shader decides the blend
  <name>_m.webp  grey, five planes stacked top to bottom: normal x, normal y, height, ambient occlusion, roughness (brick: 1 on brick, 0 in the joint)
brick: 0.853 x 0.813 m, 4 x 9 loose stretchers and 8 x 3 loose headers, each with half a joint around it. The shader lays them.
rock:  3 x 6 loose rock-faced stones without joints. lime: 1 m of Indiana limestone. conc: 2.6 m of board-marked concrete."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
S, O = sys.argv[1:3]
N = 1024
rng = np.random.default_rng(1842)
rd = lambda p: np.asarray(Image.open(p).convert('RGB'), np.float32) / 255
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, None) ** (1 / 2.4) - .055)
LUM = np.array([.2126, .7152, .0722], np.float32)
def noise(sig, s=1., n=N):
    sig = np.broadcast_to(sig, 2); z = nd.gaussian_filter(rng.normal(size=(n, n)).astype(np.float32), sig, mode='wrap'); return z / z.std() * s
def slope(h, mm):                                                  # h in mm, mm per pixel -> normal xy, y up
    return -(np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * mm), (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * mm)
def save(name, C, X, Y, H, A, R):
    l = np.sqrt(X * X + Y * Y + 1); P = [X / l * .5 + .5, Y / l * .5 + .5, H, A, R]
    u8 = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
    for s, p in ((N, ''), (512, '512/')):
        r = lambda im: im.resize((s, s), Image.LANCZOS) if s != N else im
        r(u8(srgb(C))).save(f'{O}/{p}{name}_c.webp', quality=88, method=6)
        o = Image.new('L', (s, s * 5))
        for i, q in enumerate(P): o.paste(r(u8(q)), (0, i * s))
        o.save(f'{O}/{p}{name}_m.webp', quality=88, method=6)
    print(name, 'mean', C.mean((0, 1)).round(3), 'H', H.min().round(2), H.mean().round(2), H.max().round(2))
def ao(H, mm):                                                     # H in mm: how far a point lies below its surroundings
    return np.clip(1 - sum(np.clip(nd.gaussian_filter(H, s, mode='wrap') - H, 0, None) * k for s, k in ((2, .10), (6, .07), (18, .05))) , .25, 1)

def brick():
    L = lambda n: rd(f'{S}/Bricks105/Bricks105_2K-JPG_{n}.jpg')
    col, nor, dis = lin(L('Color')), L('NormalGL') * 2 - 1, L('Displacement')[..., 0]
    flat = dis - nd.gaussian_filter(dis, 90) + dis.mean()
    lab, n = nd.label(nd.binary_opening(flat > .80, np.ones((5, 5))))
    rects = []
    for i, (sy, sx) in enumerate(nd.find_objects(lab)):
        w, h = sx.stop - sx.start, sy.stop - sy.start
        if 160 < w < 205 and 40 < h < 62 and (lab[sy, sx] == i + 1).mean() > .9 and sx.start > 14 and sx.stop < 2034 and sy.start > 12 and sy.stop < 1012: rects.append((sx.start, sx.stop, sy.start, sy.stop))
    print(len(rects), 'whole stretchers in the scan')
    mmx, mmy = 853.33 / N, 812.8 / N; J = 10.
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) + .5; X, Y = xx * mmx, (N - yy) * mmy       # mm, y up
    row = np.floor(Y / 67.733).astype(int).clip(0, 11); hd = row >= 9; cw = np.where(hd, 106.667, 213.333); cx = np.floor(X / cw).astype(int)
    key = row * 8 + cx; u = X - cx * cw - cw / 2; v = Y - row * 67.733 - 67.733 / 2           # from the middle of the cell
    r = rng.normal(0, 1, (96, 6)).astype(np.float32)[key]
    bw, bh = cw - J + r[..., 0] * 1.1, 67.733 - J + r[..., 1] * .7
    u = u - r[..., 2] * .8; v = v - r[..., 3] * .5 - u * r[..., 4] * .004
    order = np.resize(rng.permutation(len(rects)), 96)[key]; Rr = np.array(rects, np.float32)[order]
    U = u / bw + .5; V = v / bh + .5
    U = np.where(hd, np.where(rng.random(96)[key] < .5, U * .5, .5 + U * .5), U)               # a header is the end half of a stretcher
    sx = np.clip(Rr[..., 0] + U * (Rr[..., 1] - Rr[..., 0]), Rr[..., 0] - 5, Rr[..., 1] + 5); sy = np.clip(Rr[..., 3] - V * (Rr[..., 3] - Rr[..., 2]), Rr[..., 2] - 5, Rr[..., 3] + 5)
    smp = lambda im: nd.map_coordinates(im, [sy - .5, sx - .5], order=1, mode='nearest')
    C = np.stack([smp(col[..., k]) for k in range(3)], -1); nx, ny = smp(nor[..., 0]), smp(nor[..., 1])
    # wire-cut edge: slightly rounded, a nick here and there
    nick = np.clip(noise(5) - 1.7, 0, 2) * 3.2
    ed = np.minimum(bw / 2 - np.abs(u), bh / 2 - np.abs(v)) + noise(3, .35) + noise(9, .5) - nick
    mask = np.clip(ed / 1.6 + .5, 0, 1)
    w = (mask > .95).astype(np.float32); cnt = np.maximum(1, np.bincount(key.ravel(), w.ravel(), 96)); m = np.stack([np.bincount(key.ravel(), (C[..., k] * w).ravel(), 96) / cnt for k in range(3)], -1)
    rel = np.clip(C / m[key], .45, 1.5); g = rel @ LUM; rel = g[..., None] * np.clip(rel / g[..., None], .8, 1.25) ** .35
    drag = noise((.7, 9), .05)                                                                 # drag marks of the wire
    pit = np.clip(noise(1.1) - 2.3, 0, 1.2)
    face = .42 * rel * (1 + drag + noise(.8, .035) - pit * .35)[..., None]
    sand = 1 + noise(.6, .13) + noise(1.6, .07) + noise(14, .05)
    D = .42 * sand[..., None] * (1 - mask[..., None]) + face * mask[..., None]
    # height: concave struck joint 5 to 7 mm back, sandy
    H = nd.gaussian_filter(np.clip(ed / 3.2, 0, 1) ** .6 * 6.0, .8, mode='wrap') + mask * (r[..., 5] * .45 + (g - 1) * 1.2 - pit * .8 + drag * 2) + (1 - mask) * (noise(.7, .16) + noise(2.5, .3) + noise(20, .4))
    gx, gy = slope(H, mmx); tl = rng.normal(0, .012, (96, 2)).astype(np.float32)[key]
    save('brick', D, gx * .9 + mask * (nx * .7 + tl[..., 0]), gy * .9 + mask * (ny * .7 + tl[..., 1]), (H + 2) / 10, ao(H, mmx), mask)

def rock():
    col, nor, dis = lin(rd(f'{S}/sandstone_blocks_05_diff.jpg')), rd(f'{S}/sandstone_blocks_05_nor_gl.jpg') * 2 - 1, rd(f'{S}/sandstone_blocks_05_disp.jpg')[..., 0]
    k = 4.096
    B = [(13, 115, 14, 81), (117, 205, 14, 81), (207, 321, 14, 81), (8, 97, 318, 371), (152, 374, 86, 158), (364, 447, 433, 497), (206, 286, 317, 370), (160, 248, 161, 233), (289, 367, 318, 371),
         (65, 176, 239, 313), (216, 312, 239, 313), (315, 444, 240, 312), (100, 203, 316, 370), (369, 498, 316, 370), (61, 172, 374, 429), (209, 405, 374, 429), (86, 250, 432, 498), (253, 361, 434, 497)]
    cw, ch = N / 3, N / 6; yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) + .5
    c, r = np.floor(xx / cw).astype(int), np.floor((N - yy) / ch).astype(int); R = np.array(B, np.float32)[r * 3 + c] * k
    U, V = xx / cw - c, (N - yy) / ch - r; ins = 5.
    sx = R[..., 0] + ins + U * (R[..., 1] - R[..., 0] - 2 * ins); sy = R[..., 3] - ins - V * (R[..., 3] - R[..., 2] - 2 * ins)
    smp = lambda im: nd.map_coordinates(nd.gaussian_filter(im, .5), [sy, sx], order=1, mode='nearest')
    C = np.stack([smp(col[..., i]) for i in range(3)], -1); key = r * 3 + c; cnt = np.bincount(key.ravel())
    m = np.stack([np.bincount(key.ravel(), C[..., i].ravel()) / cnt for i in range(3)], -1); rel = C / m[key]; g = np.clip(rel @ LUM, .3, 1.7); g = 1 + (g - 1) * .8
    D = .42 * g[..., None] * np.clip(rel / (rel @ LUM)[..., None], .7, 1.4) ** .6
    h = smp(dis); mh = (np.bincount(key.ravel(), h.ravel()) / cnt)[key]; h = h - mh
    e = np.minimum(np.minimum(U, 1 - U) * 600, np.minimum(V, 1 - V) * 300)                     # mm from the edge on a 600 x 300 stone
    H = np.clip(h * 95, -22, 24) + 26 * (1 - np.exp(-e / 26)) - 13                              # mm: scanned relief on a pitched-off cushion
    gx, gy = np.zeros_like(H), np.zeros_like(H)
    for i in range(18):
        a, b = i % 3, i // 3; ys, xs = slice(int(N - (b + 1) * ch) , int(N - b * ch)), slice(int(a * cw), int((a + 1) * cw)); q = H[ys, xs]
        gy[ys, xs] = np.gradient(q, axis=0) / 1.76; gx[ys, xs] = -np.gradient(q, axis=1) / 1.76
    nx, ny = smp(nor[..., 0]), smp(nor[..., 1])
    save('rock', D, gx * .55 + nx * .85, gy * .55 + ny * .85, (H + 32) / 64, np.clip(ao(H, 1.76) ** .8, .3, 1), .93 - .06 * (g - 1))

def lime():
    # Indiana limestone: oolites and shell hash of 0.5 to 3 mm, faint bedding, now and then a glass seam or a pit
    grain = noise(.55, .05) + noise(1.1, .045) + noise(2.4, .03); bed = noise((3, 70), .022) + noise((10, 160), .025); cloud = noise(40, .025) + noise(110, .02)
    dark, light = np.zeros((N, N), np.float32), np.zeros((N, N), np.float32); yy, xx = np.mgrid[-7:8, -7:8]
    for i in range(5200):
        a, b, t = rng.uniform(.8, 3.6), rng.uniform(.5, 1.2), rng.normal(0, .5); q = np.exp(-(((xx * np.cos(t) + yy * np.sin(t)) / a) ** 2 + ((yy * np.cos(t) - xx * np.sin(t)) / b) ** 2))
        y, x = rng.integers(0, N, 2); (dark if i % 3 else light)[np.ix_((y + yy[:, 0]) % N, (x + xx[0]) % N)] += q * rng.uniform(.3, 1)
    v = 1 + grain + bed + cloud - np.clip(dark, 0, 1) * .10 + np.clip(light, 0, 1) * .09; warm = noise(60, .008) + bed * .12
    D = .42 * v[..., None] * np.stack([1 + warm, np.ones_like(warm), 1 - 1.4 * warm], -1)
    H = grain * 1.6 + np.clip(light, 0, 1) * .10 - np.clip(dark, 0, 1) * .16 + noise(3, .07) + noise(12, .10) + noise(60, .3)
    gx, gy = slope(H, 1000 / N); save('lime', D, gx, gy, (H + 1.5) / 3, np.clip(1 - np.clip(dark, 0, 1) * .3, 0, 1), .86 - grain * .4)

def conc():
    L = lambda n: np.asarray(Image.open(f'{S}/concrete_wall_008_{n}.jpg').convert('RGB').resize((N, N), Image.LANCZOS), np.float32) / 255
    col, nor, dis, ro = lin(L('diff')), L('nor_gl') * 2 - 1, L('disp')[..., 0], L('rough')[..., 0]
    D = col / col.mean((0, 1)); g = D @ LUM; D = .42 * np.clip(1 + (g - 1) * 1.5, .4, 1.6)[..., None] * (D / g[..., None])
    D *= (1 + noise((60, 6), .03) + noise(45, .04) + noise(.7, .03))[..., None]
    H = (dis - dis.mean()) * 14; save('conc', D, nor[..., 0], nor[..., 1], (H + 8) / 12, ao(H, 2.5), .55 + .4 * ro)
for f in (brick, rock, lime, conc): f()
