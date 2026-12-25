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

# paintings: alpha only matters for the angels
PW, PH = 2048, 870; paint = np.zeros((PH, PW, 3), np.uint8); al = np.full((PH, PW), 255, np.uint8)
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
    x = i * 372; put(paint, f'ang{i}', im, x, 0, 370, 269, PW, PH); al[0:269, x:x + 370] = fit((np.clip(a * 1.25 - 0.1, 0, 1) * 255).astype(np.uint8), 370, 269); al[269:407, x:x + 370] = 0
x = 744
def crop(n, y0, y1, x0, x1):
    im = rd(n); h, w = im.shape[:2]; return im[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]
for nm, c, w in [('dominic', ('w_dominic', .03, .97, .04, .96), 226), ('george', ('w_george', .01, .99, .02, .98), 226), ('anthony', ('w_anthony', .04, .99, .03, .97), 226), ('paul', ('w_paul', .02, .97, .07, .93), 232)]:
    put(paint, nm, crop(*c), x, 0, w, 407, PW, PH); x += w + 2
x = 0
for nm, c, w in [('p1', ('p_1', .01, .99, .01, .99), 330), ('p2', ('p_2', .05, .95, .06, .94), 340), ('p3', ('p_3', .01, .99, .01, .99), 340), ('p4', ('p_4', .01, .99, .01, .99), 310), ('p5', ('p_5', .01, .99, .01, .99), 330)]:
    put(paint, nm, crop(*c), x, 410, w, 460, PW, PH); x += w + 2
im = rd('p_7'); im[im.max(2) < 14] = (60, 120, 170); put(paint, 'mad', im, 1662, 0, 386, 580, PW, PH)
# the painted vaults and the big dark altarpiece, in one light, dry fresco key: warm ochre, grey, dull gold
def fresco(im, w, h, gamma, sat, lift, tint):
    f = np.power(fit(im, w, h).astype(np.float32) / 255, gamma); l = (f @ np.array([0.11, 0.59, 0.30], np.float32))[..., None]
    return (np.clip((l + (f - l) * sat) * np.array(tint, np.float32) + lift, 0, 1) * 255).astype(np.uint8)
vaults = {}
for nm, c, w, k in [('glory', ('maul', .03, .75, .04, .96), 366, (0.8, 0.8, 0.04, (0.86, 1.0, 1.1))),
                    ('trinity', ('rubens', .03, .97, .03, .97), 420, (0.85, 0.85, 0.03, (0.95, 1.0, 1.02))), ('vision', ('mengs', .15, .82, .185, .81), 420, (1.5, 0.75, 0.0, (0.75, 0.82, 0.8)))]:
    vaults[nm] = fresco(crop(*c), w, 510, *k)
# the second sheet: the half dome of the sanctuary, the rear chapel's ceiling, the wall and vault scenes, and cut-outs on clouds. Packed close: the two sheets,
# the glass and the light bake stay under 60 MB once decoded
import heaven
SC, SH = 2048, 1984; scene = np.zeros((SH, SC, 3), np.uint8); sa = np.full((SH, SC), 255, np.uint8); lib = heaven.library(rd)
def sharpen(im, k=0.55): return np.clip(im + (im.astype(np.float32) - cv2.GaussianBlur(im, (0, 0), 1.4).astype(np.float32)) * k, 0, 255).astype(np.uint8)
put(scene, 'crown', sharpen(fresco(crop('carracci', .075, .72, .06, .965), 1536, 955, 0.66, 0.9, 0.05, (0.92, 1.0, 1.06))), 0, 0, 1536, 955, SC, SH)
put(scene, 'heaven', sharpen(heaven.ceiling(rd, lib, 1024), 0.4), 0, 959, 1024, 1024, SC, SH)
km, heaven.KM = heaven.KM, 230; big = heaven.ceiling(rd, heaven.library(rd, 820), 2048); heaven.KM = km; cv2.imwrite(sys.argv[2] + '/heaven.webp', cv2.addWeighted(big, 1.5, cv2.GaussianBlur(big, (0, 0), 1.6), -0.5, 0), [cv2.IMWRITE_WEBP_QUALITY, 88]) # the same painting, larger, for the near versions
for nm, x, y, w in (('trinity', 1541, 0, 336), ('vision', 1541, 412, 336), ('glory', 1755, 959, 293)): put(scene, nm, vaults[nm], x, y, w, 408, SC, SH)
for i, n in enumerate(['flute', 'viol', 'mary', 'father']):
    im, a = heaven.on_cloud(lib[n], 505, 40 + i); x, y = 1032 + (i % 2) * 359, 959 + (i // 2) * 359; put(scene, f'seat{i}', im, x, y, 355, 355, SC, SH); sa[y:y + 355, x:x + 355] = fit(a, 355, 355)
for i, f in enumerate(heaven.winged(rd)):
    im, a = heaven.on_cloud(f, 250, 60 + i, 0.84); x, y = 1032 + i * 254, 1683; put(scene, f'wing{i}', im, x, y, 250, 250, SC, SH); sa[y:y + 250, x:x + 250] = a
for d, s in ((OUT, 1), (OUT + '/512', 2)):
    cv2.imwrite(d + '/glass.webp', fit(glass, N // s, N // s), [cv2.IMWRITE_WEBP_QUALITY, 86])
    pa = np.dstack([paint, al]); cv2.imwrite(d + '/paint.webp', fit(pa, PW * 4 // 5 // s, PH * 4 // 5 // s), [cv2.IMWRITE_WEBP_QUALITY, 88])
    cv2.imwrite(d + '/scene.webp', fit(np.dstack([scene, sa]), SC // s, SH // s), [cv2.IMWRITE_WEBP_QUALITY, 88])
json.dump(uv, open(OUT + '/atlas.json', 'w')); print({k: v for k, v in uv.items()})
cv2.imwrite(S + '/chk_glass.jpg', fit(glass, 1400, 1400)); bg = np.full_like(paint, (90, 30, 10)); a = al[..., None] / 255; cv2.imwrite(S + '/chk_paint.jpg', (paint * a + bg * (1 - a)).astype(np.uint8)); a = sa[..., None] / 255; bg = np.full_like(scene, (90, 30, 10)); cv2.imwrite(S + '/chk_scene.jpg', fit((scene * a + bg * (1 - a)).astype(np.uint8), 1400, 1400))
