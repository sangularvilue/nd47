#!/usr/bin/env python3
"""Pack the Basilica's stained glass and paintings from public-domain (CC0) museum photographs.
usage: art.py <folder with the source photographs> <assets/basilica>
Sources: The Metropolitan Museum of Art, Open Access (CC0); object numbers in README.md."""
import sys, json
import numpy as np, cv2
S, OUT = sys.argv[1], sys.argv[2]
rd = lambda n: cv2.imread(f'{S}/{n}.jpg')
fit = lambda im, w, h: cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
N = 2048
glass = np.zeros((N, N, 3), np.uint8); uv = {}

def put(A, name, im, x, y, w, h, W, H):
    A[y:y + h, x:x + w] = fit(im, w, h)
    e = 1.5
    uv[name] = [round((x + e) / W, 5), round(1 - (y + h - e) / H, 5), round((x + w - e) / W, 5), round(1 - (y + e) / H, 5)]  # u0 v0 u1 v1, v up

def bbox(im, thr=60, pad=0):
    g = im.max(2) > thr
    c, r = np.where(g.mean(0) > 0.25)[0], np.where(g.mean(1) > 0.15)[0]
    return im[max(0, r[0] - pad):r[-1] + 1 + pad, max(0, c[0] - pad):c[-1] + 1 + pad]

def transmitted(im, gain=1.0, gamma=0.86, sat=1.42):
    """a photograph of glass on a light table -> what comes through it: black lead, clean colour"""
    f = np.clip(im.astype(np.float32) / 255 - 0.035, 0, 1) / 0.965
    f = np.power(f, gamma) * gain; l = f @ np.array([0.11, 0.59, 0.30], np.float32)
    f = l[..., None] + (f - l[..., None]) * sat
    return (np.clip(f, 0, 1) * 255).astype(np.uint8)

# six standing saints from Boppard: 300 x 1290 each
k = 0
for n in ('B117', 'B118'):
    im = rd(n); g = (im.max(2) > 70)[int(im.shape[0] * 0.2):int(im.shape[0] * 0.9)].mean(0) > 0.3
    g = cv2.morphologyEx(g.astype(np.uint8)[None], cv2.MORPH_CLOSE, np.ones((1, 61), np.uint8))[0]
    e = np.flatnonzero(np.diff(np.r_[0, g, 0])); runs = [(a, b) for a, b in zip(e[::2], e[1::2]) if b - a > 300]
    assert len(runs) == 3, runs
    for a, b in runs:
        h = im.shape[0]; sub = im[int(h * 0.165):int(h * 0.978), a:b]
        r = np.where((sub.max(2) > 60).mean(1) > 0.2)[0]; sub = sub[:r[-1] + 1]
        t = transmitted(sub, 1.12 if n == 'B117' else 1.0, 0.8 if n == 'B117' else 0.86)
        put(glass, f'b{k}', t, k * 300, 0, 300, 1290, N, N); k += 1
# fourteenth-century panels: 290 x 540
for i, n in enumerate(['cdi65-96-2', 'cdi65-96-1', 'cdi65-97-1', 'cdi65-97-2', 'cdi65-97-3', 'cdi65-97-4', 'cdi65-98']):
    put(glass, f'a{i}', transmitted(bbox(rd('s_' + n), 70), 0.95, 0.95, 1.12), i * 292, 1294, 290, 540, N, N)
for i, n in enumerate(['cdi68-224-5', 'cdi68-224-4']):
    put(glass, f'a{7 + i}', transmitted(bbox(rd('s_' + n), 70), 0.95, 0.95, 1.12), 1804, i * 455, 240, 450, N, N)
put(glass, 'st', transmitted(rd('B75')[140:2980, 60:3720], 1.0, 0.85), 1804, 912, 240, 186, N, N)      # St Michael, for roundels
put(glass, 'fo', transmitted(rd('B85')[180:2850, 820:3300], 1.0, 0.8, 1.35), 1804, 1100, 240, 188, N, N)  # foliage on ruby, for tracery
# plain quarries with a coloured border, for small lights
q = np.zeros((208, 1024, 3), np.float32); yy, xx = np.mgrid[0:208, 0:1024].astype(np.float32); rng = np.random.default_rng(4)
a, b = (xx + yy) / 26, (xx - yy) / 26; ia, ib = np.floor(a).astype(int), np.floor(b).astype(int)
tone = rng.random((64, 64)); hue = rng.random((64, 64)); t = tone[ia % 64, ib % 64][..., None]; hh = hue[ia % 64, ib % 64]
pal = np.where((hh < 0.62)[..., None], np.array([205, 226, 218]), np.where((hh < 0.84)[..., None], np.array([70, 170, 232]), np.array([190, 90, 40])))
q = pal * (0.55 + 0.45 * t); lead = np.minimum(np.abs(a - np.round(a)), np.abs(b - np.round(b))); q *= np.clip((lead - 0.045) * 30, 0, 1)[..., None]
put(glass, 'qu', q.astype(np.uint8), 0, 1838, 1024, 208, N, N)
rb = rd('B75')[200:2980, 240:420]; put(glass, 'bo', cv2.rotate(transmitted(rb, 1.0, 0.8, 1.3), cv2.ROTATE_90_CLOCKWISE), 1028, 1838, 1016, 100, N, N)
put(glass, 'sk', transmitted(rd('b_DT12118cropped4')[165:330, 60:270], 1.0, 0.9, 1.3), 1028, 1942, 320, 104, N, N)

# paintings: 2048 x 2048, alpha only matters for the angels
PW, PH = 2048, 2048; paint = np.zeros((PH, PW, 3), np.uint8); al = np.full((PH, PW), 255, np.uint8)
for i, n in enumerate(['ang_g', 'ang_h']):
    im = rd(n)[170:2680, 190:3640]; w, h = 560, 407; im = fit(im, w, h)
    m = np.full((h, w), cv2.GC_PR_BGD, np.uint8); d = im[..., 2].astype(int) - im[..., 0]; bright = im.max(2)
    m[(d > 25) | (bright > 118)] = cv2.GC_PR_FGD; m[(d > 70)] = cv2.GC_FGD; m[(d < -12) & (bright < 80)] = cv2.GC_BGD; m[:12] = m[-12:] = cv2.GC_BGD
    cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
    a = np.isin(m, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    cnt, lab, st, _ = cv2.connectedComponentsWithStats(a); keep = np.zeros_like(a)
    for j in range(1, cnt):
        if st[j, 4] > 400: keep[lab == j] = 1
    a = cv2.GaussianBlur(cv2.morphologyEx(keep, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)).astype(np.float32), (0, 0), 1.6)
    put(paint, f'ang{i}', im, i * 562, 0, w, h, PW, PH); al[0:h, i * 562:i * 562 + w] = (np.clip(a * 1.25 - 0.1, 0, 1) * 255).astype(np.uint8)
x = 1126
def crop(n, y0, y1, x0, x1):
    im = rd(n); h, w = im.shape[:2]; return im[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]
for nm, c, w in [('dominic', ('w_dominic', .03, .97, .04, .96), 226), ('george', ('w_george', .01, .99, .02, .98), 226), ('anthony', ('w_anthony', .04, .99, .03, .97), 226), ('paul', ('w_paul', .02, .97, .07, .93), 232)]:
    put(paint, nm, crop(*c), x, 0, w, 407, PW, PH); x += w + 2
x = 0
for nm, c, w in [('p1', ('p_1', .01, .99, .01, .99), 330), ('p2', ('p_2', .05, .95, .06, .94), 340), ('p3', ('p_3', .01, .99, .01, .99), 340), ('p4', ('p_4', .01, .99, .01, .99), 310), ('p5', ('p_5', .01, .99, .01, .99), 330)]:
    put(paint, nm, crop(*c), x, 410, w, 460, PW, PH); x += w + 2
im = rd('p_7'); im[im.max(2) < 14] = (60, 120, 170); put(paint, 'mad', im, x, 410, PW - x - 2, 580, PW, PH)
# the painted vaults and the big dark altarpiece, in one light, dry fresco key: warm ochre, grey, dull gold
def fresco(im, w, h, gamma, sat, lift, tint):
    f = np.power(fit(im, w, h).astype(np.float32) / 255, gamma); l = (f @ np.array([0.11, 0.59, 0.30], np.float32))[..., None]
    return (np.clip((l + (f - l) * sat) * np.array(tint, np.float32) + lift, 0, 1) * 255).astype(np.uint8)
x = 0
for nm, c, w, k in [('crown', ('carracci', .075, .72, .06, .965), 820, (0.72, 0.85, 0.05, (0.92, 1.0, 1.06))), ('glory', ('maul', .03, .75, .04, .96), 366, (0.8, 0.8, 0.04, (0.86, 1.0, 1.1))),
                    ('trinity', ('rubens', .03, .97, .03, .97), 420, (0.85, 0.85, 0.03, (0.95, 1.0, 1.02))), ('vision', ('mengs', .15, .82, .185, .81), 420, (1.5, 0.75, 0.0, (0.75, 0.82, 0.8)))]:
    put(paint, nm, fresco(crop(*c), w, 510, *k), x, 1024, w, 510, PW, PH); x += w + 4
# seated groups on clouds, cut out for the gold vault of the crossing and the spandrels of the nave (points are in the pictures' own pixels)
for i, (n, pts) in enumerate([
        ('carracci', [(.047, .43), (.105, .407), (.172, .43), (.246, .43), (.276, .486), (.331, .63), (.4, .714), (.386, .757), (.313, .8), (.264, .871), (.154, .857), (.068, .771), (.047, .67)]),
        ('carracci', [(.765, .47), (.808, .43), (.875, .43), (.942, .47), (.945, .686), (.887, .73), (.838, .771), (.765, .814), (.692, .814), (.619, .757), (.588, .7), (.63, .643), (.667, .571), (.753, .53)]),
        ('rubens', [(.442, .293), (.52, .293), (.573, .357), (.643, .457), (.643, .53), (.748, .63), (.8, .714), (.695, .75), (.52, .714), (.346, .75), (.24, .8), (.26, .714), (.328, .6), (.294, .47), (.38, .386)]),
        ('carracci', [(.643, .136), (.704, .143), (.728, .214), (.765, .286), (.783, .371), (.765, .43), (.814, .471), (.765, .543), (.643, .6), (.52, .6), (.496, .564), (.557, .471), (.545, .414), (.594, .343), (.655, .314), (.63, .214)])]):
    im = rd(n); h, w = im.shape[:2]; q = np.array(pts) * [w, h]; c = (q.min(0) + q.max(0)) / 2; r = (q.max(0) - q.min(0)).max() / 2 * 1.06; f = 380 / (2 * r)
    A = np.float32([[f, 0, 190 - c[0] * f], [0, f, 190 - c[1] * f]]); t = cv2.warpAffine(im, A, (380, 380), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
    m = np.zeros((380, 380), np.uint8); cv2.fillPoly(m, [((q - c) * f + 190).astype(np.int32)], 255); m = cv2.GaussianBlur(m, (0, 0), 15).astype(np.float32) / 255
    put(paint, f'seat{i}', fresco(t, 380, 380, 0.62, 1.25, 0.02, (1.0, 1.0, 1.0)), i * 384, 1540, 380, 380, PW, PH); al[1540:1920, i * 384:i * 384 + 380] = (np.clip((m - 0.42) * 2.2, 0, 1) * 255).astype(np.uint8)
# four winged angels from a Florentine altarpiece, each on a small bank of cloud
yy, xx = np.mgrid[0:250, 0:250].astype(np.float32)
for i, (n, h0, pts) in enumerate([
        ('ang_b', 380, [(87, 90), (110, 60), (145, 58), (173, 85), (185, 100), (203, 95), (205, 330), (60, 330), (67, 200), (60, 130)]),
        ('ang_c', 380, [(90, 120), (105, 80), (140, 65), (180, 85), (192, 130), (185, 170), (202, 220), (202, 350), (80, 350), (85, 230), (95, 170)]),
        ('ang_d', 380, [(115, 130), (130, 85), (165, 65), (200, 85), (210, 130), (215, 200), (220, 345), (100, 345), (105, 220), (115, 170)]),
        ('ang_e', 380, [(72, 140), (97, 90), (132, 65), (172, 90), (187, 130), (202, 200), (204, 328), (67, 328), (67, 220)])]):
    im = rd(n); k = im.shape[0] / h0; q = np.array(pts, np.float32) * k; c = (q.min(0) + q.max(0)) / 2; f = 225 / (q[:, 1].max() - q[:, 1].min()); A = np.float32([[f, 0, 125 - c[0] * f], [0, f, 118 - c[1] * f]])
    t = fresco(cv2.warpAffine(cv2.GaussianBlur(im, (0, 0), 0.45 / f), A, (250, 250), borderMode=cv2.BORDER_REPLICATE), 250, 250, 0.72, 1.2, 0.02, (1.0, 1.0, 1.0)).astype(np.float32)
    m = np.zeros((250, 250), np.uint8); cv2.fillPoly(m, [((q - c) * f + [125, 118]).astype(np.int32)], 255); m = np.clip((cv2.GaussianBlur(m, (0, 0), 3).astype(np.float32) / 255 - 0.3) * 2.6, 0, 1)
    cl = np.zeros((250, 250), np.float32); sh = np.zeros((250, 250), np.float32)
    for _ in range(16): x, y, r = rng.uniform(45, 205), rng.uniform(205, 228), rng.uniform(15, 30); d = np.hypot(xx - x, (yy - y) * 1.25) / r; cl = np.maximum(cl, np.clip((1 - d) * 4, 0, 1)); sh = np.maximum(sh, np.clip(1 - d, 0, 1) * (1 - 0.4 * (yy - y) / r))
    cl = np.clip(cv2.GaussianBlur(cl, (0, 0), 4) * 1.5 - 0.15, 0, 1); sh = cv2.GaussianBlur(sh, (0, 0), 5)
    puff = np.array([150, 176, 190], np.float32) * (0.45 + 0.8 * np.clip(sh, 0, 1))[..., None]; g = np.where(yy > 196, cl, 0) ; t = t * (1 - g[..., None]) + puff * g[..., None]; x, y = 1540 + (i % 2) * 253, 1540 + (i // 2) * 253
    put(paint, f'wing{i}', np.clip(t, 0, 255).astype(np.uint8), x, y, 250, 250, PW, PH); al[y:y + 250, x:x + 250] = (np.maximum(m, g) * 255).astype(np.uint8)
for d, s in ((OUT, 1), (OUT + '/512', 2)):
    cv2.imwrite(d + '/glass.webp', fit(glass, N // s, N // s), [cv2.IMWRITE_WEBP_QUALITY, 86])
    pa = np.dstack([paint, al]); cv2.imwrite(d + '/paint.webp', fit(pa, PW // s, PH // s), [cv2.IMWRITE_WEBP_QUALITY, 86])
json.dump(uv, open(OUT + '/atlas.json', 'w')); print({k: v for k, v in uv.items()})
cv2.imwrite(S + '/chk_glass.jpg', fit(glass, 1400, 1400)); bg = np.full_like(paint, (90, 30, 10)); a = al[..., None] / 255; cv2.imwrite(S + '/chk_paint.jpg', (paint * a + bg * (1 - a)).astype(np.uint8))
