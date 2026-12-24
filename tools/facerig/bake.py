"""bake.py AVATAR... : photographed skin -> the shared UV layout, with the painted shadows evened out. Face tile 2048, head and neck tile 1024; alpha-free sRGB PNG plus a mask
(R brow hair, G lips, B scalp hair or beard) in WORK."""
import sys, cv2
from PIL import Image
from scipy.interpolate import RBFInterpolator
from common import *
M = ict(); F, T, vt = M['F'], M['T'], M['vt']; TAG = {os.path.basename(p).split('__')[0]: p for p in glob.glob(RB + '/*head_color.tga')}
def poly(lm, ks, grow=0): p = np.array([lm[k] for k in ks]); c = p.mean(0); return (c + (p - c) * (1 + grow)).astype(np.float32)
def blur(a, s): return cv2.GaussianBlur(a, (0, 0), s)
def nblur(a, m, s): k = blur(m, s); return blur(a * (m[..., None] if a.ndim == 3 else m), s) / np.maximum(k, 1e-3)[..., None] if a.ndim == 3 else blur(a * m, s) / np.maximum(k, 1e-3)
_ras = {}
def tile(u0, size):
    if u0 not in _ras: s = np.nonzero((F < 11248).all(1) & (np.floor(vt[T].mean(1)[:, 0]) == u0))[0]; uv = (vt - [u0, 0]) * [1, -1] * size + [0, size]; _ras[u0] = (s, *raster(uv, T[s], size))
    return _ras[u0]
def bake(name):
    z = np.load(f'{WORK}/fit_{name}.npz'); lm = landmarks(name); src = cv2.cvtColor(np.array(Image.open(TAG[name]).convert('RGB')), cv2.COLOR_RGB2BGR); H = src.shape[0]; ln = lambda ks: np.array([lm[k] for k in ks])
    # 1. what is painted but will be real geometry: the slit of the mouth, the eye holes and the painted lashes
    hole = np.zeros((H, H), np.uint8); lab = cv2.cvtColor(src, cv2.COLOR_BGR2LAB).astype(np.float32)
    cv2.polylines(hole, [np.round(ln((48, 60, 61, 62, 63, 64, 54))).astype(np.int32)], False, 255, 7)
    for r in ((36, 37, 38, 39, 40, 41), (42, 43, 44, 45, 46, 47)):
        e = np.zeros((H, H), np.uint8); cv2.fillPoly(e, [np.round(poly(lm, r, .06)).astype(np.int32)], 255); hole |= e; ring = cv2.dilate(e, np.ones((3, 3), np.uint8), iterations=11); y = np.arange(H)[:, None]; cy = ln(r)[:, 1].mean(); med = blur(lab[..., 0], 9); dark = ((lab[..., 0] < med - 5) | (lab[..., 0] < lab[..., 0][ring > 0].mean() * .72)) & (ring > 0) & (y > cy - 14); rim = (cv2.dilate(e, np.ones((3, 3), np.uint8), iterations=5) > 0) | (dark > 0); rim = cv2.dilate(rim.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=2).astype(np.float32); near = cv2.dilate(e, np.ones((3, 3), np.uint8), iterations=20) > 0; good = (1 - np.minimum(rim, 1)) * near; good *= lab[..., 0] > np.median(lab[..., 0][good > 0]) * .8; gf = good.astype(np.float32); sf = src.astype(np.float32); c5 = np.clip(blur(gf, 5) * 8, 0, 1)[..., None]; f = nblur(sf, gf, 5) * c5 + nblur(sf, gf, 16) * (1 - c5); k_ = blur(rim, 1.5)[..., None]; hole[e > 0] = 0; src[:] = np.where(near[..., None], src * (1 - k_) + f * k_, src)
    a = src[380:960, 700:1350]; a[:] = cv2.inpaint(a, hole[380:960, 700:1350], 5, cv2.INPAINT_TELEA)
    lab = cv2.cvtColor(src, cv2.COLOR_BGR2LAB).astype(np.float32); y, x = np.mgrid[:H, :H].astype(np.float32); L = lab[..., 0]
    # clothes at the foot of the neck: skin colour instead
    col = (((L > np.median(L[560:700, 760:830]) * 1.35) | ((L < 14) & (name not in ('Male_Adult_04', 'Male_Adult_05', 'Male_Adult_17')))) & (y > 960)).astype(np.float32); col = np.minimum(cv2.dilate(col, np.ones((9, 9))), 1); lab = lab * (1 - col[..., None]) + nblur(lab, 1 - col, 60) * col[..., None]; L = lab[..., 0]
    # 2. masks in the photograph
    lips = np.zeros((H, H), np.uint8); cv2.fillPoly(lips, [np.round(poly(lm, (48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59), .02)).astype(np.int32)], 255); lips = blur(lips.astype(np.float32) / 255, 3)
    bz = np.zeros((H, H), np.float32)
    for o, i in ((36, 39), (45, 42)): cx = (lm[o][0] * .55 + lm[i][0] * .45); bz = np.maximum(bz, np.exp(-(np.abs(x - cx) / 78) ** 6 - (np.abs(y - (lm[o][1] - 66 + .0022 * (x - cx) ** 2)) / 34) ** 6))
    loc = nblur(L, 1 - .98 * bz, 26); brow = np.clip((loc - L - 5) / 26, 0, 1) * bz
    skinc = np.median(lab[560:700, 760:830].reshape(-1, 3), 0); far = ((lab[..., 1:] - skinc[1:]) ** 2).sum(-1) ** .5; hair = blur(((np.abs(blur(L, 2) - blur(L, 24)) > 0) & ((L < skinc[0] * .62) | (far > 26))).astype(np.float32), 4) * (1 - lips) * (1 - bz)
    lo_, hi_ = (1000, 1120) if name in ('Male_Adult_04', 'Male_Adult_05', 'Male_Adult_17') else (650, 830); hair *= np.clip((hi_ - y) / (hi_ - lo_), 0, 1); face = np.clip(1 - 1.5 * hair, 0, 1); keep = face * (1 - lips) * (1 - np.clip(brow * 2, 0, 1)); nos = np.zeros((H, H), np.float32)
    for k in (31, 35): nos = np.maximum(nos, np.exp(-(((x - (lm[k][0] * .72 + lm[33][0] * .28)) / 26) ** 2 + ((y - lm[33][1] + 28) / 15) ** 2) ** 2)) 
    keep *= 1 - nos
    # 3. painted light: the broad part of the brightness goes to the skin's own level, the fine part stays
    lo = nblur(L, keep, 34); base = np.average(L, weights=keep * (y > 420) * (y < 900) * (abs(x - 1024) < 330)); want = base + (lo - base) * .22; g = np.clip(want / np.maximum(lo, 1), .7, 2.2); g = blur(g.astype(np.float32), 8); amount = face * (1 - .75 * nos); lab[..., 0] = L * (1 + (g - 1) * amount)
    for c in (1, 2): lo = nblur(lab[..., c], keep, 60); m = np.average(lab[..., c], weights=keep * (y > 420) * (y < 900) * (abs(x - 1024) < 330)); lab[..., c] += (m - lo) * .45 * face * (1 - lips)
    img = np.clip(cv2.cvtColor(np.clip(lab, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR), 0, 255); masks = np.dstack([hair, lips, brow]).astype(np.float32)
    for u0, size, f in ((0, 2048, 'face'), (1, 1024, 'neck')):
        s, I, W = tile(u0, size); P = z['uv'][F[s]]; spread = (P.max(1) - P.min(1)).max(1); ok = I >= 0; q = (P[I.clip(0)] * W[..., None]).sum(2).astype(np.float32); bad = ok & (spread[I.clip(0)] > 420); o = cv2.remap(img, q[..., 0] - .5, q[..., 1] - .5, cv2.INTER_LANCZOS4); mk = cv2.remap(masks, q[..., 0] - .5, q[..., 1] - .5, cv2.INTER_LINEAR); fill = ((~ok) | bad).astype(np.uint8)
        _, lab_ = cv2.distanceTransformWithLabels(fill, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); lut = np.zeros(lab_.max() + 1, np.int64); zz = np.nonzero(fill.ravel() == 0)[0]; lut[lab_.ravel()[zz]] = zz; j = lut[lab_.ravel()]; o = o.reshape(-1, 3)[j].reshape(size, size, 3); mk = mk.reshape(-1, 3)[j].reshape(size, size, 3); b2 = blur(o, 6); fb = blur(fill.astype(np.float32), 2)[..., None]; o = (o * (1 - fb) + b2 * fb).astype(np.uint8)
        if u0 == 1: # a dark slit at the seam of the crown: the hair beside it goes across
            yy, xx = np.mgrid[:size, :size] / size; sl = np.clip(1.5 - np.abs(xx - .492) / .018, 0, 1) * np.clip((.15 - yy) / .02, 0, 1); sl = sl[..., None].astype(np.float32); o = (o * (1 - sl) + np.roll(o, -int(.055 * size), 1) * sl).astype(np.uint8); mk = mk * (1 - sl) + np.roll(mk, -int(.055 * size), 1) * sl
        if u0 == 0: # painted eye shadow and the painted fold: the lids are real here, their colour is made even, their grain stays
            yy, xx = np.mgrid[:size, :size] / size; of = o.astype(np.float32); mk[..., 2] *= np.clip((.241 - yy) / .008, 0, 1); lidm = sum(np.exp(-(((xx - .5 - s_ * .150) / .066) ** 2 + ((yy - .272) / .043) ** 2) ** 2) for s_ in (-1, 1)).astype(np.float32); nb = 1 - np.clip(mk[..., 2] * 2, 0, 1); ww = nb * (1 - .9 * lidm); wide = blur(of * ww[..., None], 46) / np.maximum(blur(ww, 46), 1e-3)[..., None]; fine = np.clip(of - blur(of, 5), -7, 7); k = (lidm * nb * .88)[..., None]; o = np.clip(of * (1 - k) + (wide * np.array([.95, .93, .975], np.float32) + fine * .7) * k, 0, 255).astype(np.uint8)
        cv2.imwrite(f'{WORK}/{f}_{name}.png', o); g_ = blur(cv2.cvtColor(o, cv2.COLOR_BGR2GRAY).astype(np.float32), 1.0); lv = blur(g_, 30) + 8; h_ = (g_ - blur(g_, 7)) / lv; dm = 1 - .75 * mk[..., 2] - .7 * mk[..., 0] ; h_ = np.clip(h_, -.12, .12) * dm; nx = cv2.Sobel(h_, cv2.CV_32F, 1, 0, ksize=3) / 8; ny = -cv2.Sobel(h_, cv2.CV_32F, 0, 1, ksize=3) / 8; kn = 9.; nrm = np.dstack([np.ones_like(nx), -ny * kn, -nx * kn]); nrm /= np.linalg.norm(nrm, axis=2, keepdims=True); cv2.imwrite(f'{WORK}/{f}n_{name}.png', np.clip(nrm * 127.5 + 127.5, 0, 255).astype(np.uint8)); cv2.imwrite(f'{WORK}/{f}m_{name}.png', (np.clip(mk, 0, 1) * 255).astype(np.uint8))
    print(name, 'level', round(float(base), 1), 'stretched triangles', int(bad.sum()), flush=True)
for n in sys.argv[1:]: bake(n)
