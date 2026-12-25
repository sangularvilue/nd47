"""wrinkles.py OUT : the folds that come with expression, as heights in the shared UV. R forehead (frontalis), G between the brows and across the nose root (corrugator, procerus, nasalis), B crow's feet and lower lid (orbicularis oculi), A fold from nose to mouth and dimple (zygomaticus)."""
import sys, cv2
from PIL import Image
from common import *
M = ict(); N = 1024; uv = np.zeros((26719, 2)); uv[M['F'].ravel()] = M['vt'][M['T'].ravel()]; L = {k: uv[v] * [1, -1] * N + [0, N] for k, v in enumerate(L68)}; r = np.random.default_rng(4); ch = [np.zeros((N, N), np.float32) for _ in range(4)]
def line(c, pts, w, d, wob=2.): # a furrow: thin and deep in the middle, fading at its ends, with soft swelling beside it
    pts = np.array(pts, float); t = np.linspace(0, 1, 90); k = np.linspace(0, 1, len(pts)); from_ = lambda a: np.interp(t, k, a); P = np.stack([np.polyval(np.polyfit(k, pts[:, a], min(3, len(pts) - 1)), t) for a in (0, 1)], 1); P += np.cumsum(r.normal(0, .35, P.shape), 0) * wob * .25; y, x = np.mgrid[:N, :N]; lo = np.maximum(P.min(0) - 40, 0).astype(int); hi = np.minimum(P.max(0) + 40, N).astype(int); yy, xx = y[lo[1]:hi[1], lo[0]:hi[0]], x[lo[1]:hi[1], lo[0]:hi[0]]; q = np.stack([xx.ravel(), yy.ravel()], 1); dd, i = cKDTree(P).query(q); e = np.sin(np.pi * np.clip(t[i], .02, .98)) ** .6 * (.75 + .5 * np.interp(t[i], np.linspace(0, 1, 9), r.random(9))); h = (-np.exp(-(dd / w) ** 2) + .55 * np.exp(-((dd - 2.6 * w) / (1.7 * w)) ** 2)) * e * d; s = ch[c][lo[1]:hi[1], lo[0]:hi[0]]; s += h.reshape(s.shape)
m = lambda a, b, t: a * (1 - t) + b * t; mid = (L[21] + L[22]) / 2; up = np.array([0, -1.])
for i, h in enumerate((26, 52, 80, 106)): # forehead lines follow the brows
    a, b = L[18] + up * h, L[25] + up * h; c = mid + up * (h - 10); line(0, [a + [r.normal(0, 14), 6], m(a, c, .5) + up * 7, c, m(c, b, .5) + up * 7, b + [r.normal(0, 14), 6]], 2.6, 1 - .13 * i); 
    if i < 3: line(0, [m(a, c, .15) + up * 12, m(a, c, .6) + up * 15], 1.8, .4); line(0, [m(c, b, .35) + up * 13, m(c, b, .85) + up * 12], 1.8, .4)
for s, d in ((-1, 1), (1, .8)): line(1, [mid + [s * 13, 26], mid + [s * 10, 2], mid + [s * 15, -26]], 3., d); line(1, [mid + [s * 24, 14], mid + [s * 25, -14]], 2.4, .45)
nb = L[27]; [line(1, [nb + [-24, 10 + o], nb + [0, 2 + o], nb + [24, 10 + o]], 2.2, .55) for o in (-8, 6)]; [line(1, [L[29] + [s * 14, -14 + 11 * j], L[29] + [s * 32, -26 + 13 * j]], 2., .45) for s in (-1, 1) for j in range(3)]
for o, i, s in ((36, 39, -1), (45, 42, 1)):
    for a, l, d in ((-.55, 46, .7), (-.25, 56, .9), (.05, 58, 1), (.34, 54, .85), (.6, 44, .6)): p = L[o] + np.array([s * 13, a * 24]); line(2, [p, p + np.array([s * np.cos(a), np.sin(a)]) * l * .5, p + np.array([s * np.cos(a * 1.15), np.sin(a * 1.15)]) * l], 2., d)
    low = m(L[o], L[i], .5) + [0, 22]; [line(2, [m(L[o], L[i], .06) + [0, 14 + 9 * j], low + [0, 6 + 9 * j], m(L[o], L[i], .92) + [0, 10 + 8 * j]], 2.2, .7 - .22 * j) for j in range(3)]
for al, co, s in ((31, 48, -1), (35, 54, 1)):
    a = L[al] + [s * 40, -34]; c = L[co] + [s * 34, 4]; line(3, [a, m(a, c, .35) + [s * 13, 0], m(a, c, .7) + [s * 12, 0], c + [s * 4, 22]], 5., 1., 1.); line(3, [L[co] + [s * 16, -16], L[co] + [s * 22, 6], L[co] + [s * 15, 26]], 3.6, .45, 1.)
out = np.dstack([cv2.GaussianBlur(c, (0, 0), 1.) for c in ch]); Image.fromarray((np.clip(out * 95 + 140, 0, 255)).astype(np.uint8), 'RGBA').save(sys.argv[1], lossless=True, exact=True); print(os.path.getsize(sys.argv[1]), {k: L[k].round().tolist() for k in (21, 36, 39, 31, 48)})
