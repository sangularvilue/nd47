"""The eight figures of the golden crossing vault: four saints, each with an angel that adores beside him, every one whole and carried by its own
bank of cloud, drawn to one scale and one light. The figures come from the CC0 paintings credited in README.md; the arrangement is our own."""
import numpy as np, cv2
from heaven import W, smooth, noise

# outline in hundredths of the picture; height of the head in the same measure; turned so that all look to the ridge between the two (left); edges cut by the frame, to be lost in cloud
FIG = {
    'jerome': ('jerome', 18, 0, None, [(43, 35), (42, 30), (40, 26), (41.5, 20), (46, 16), (53, 14.2), (60, 16), (64.5, 21), (66, 26), (63.5, 31), (62, 35), (66, 37.6), (70, 40.2), (72.8, 45), (74.3, 52), (75.4, 60), (73, 66), (71.5, 69), (71, 73), (66, 77.5), (62, 80.5), (56, 86), (54, 92), (50, 99.5), (12, 99.5), (10, 90), (6, 82), (9, 74), (13, 67), (13.6, 61), (20, 58), (22.6, 56), (20.4, 50), (20.4, 47), (26, 44), (30, 39.5), (35, 38.6), (40, 38.2)]),
    'ambrose': ('ambrose', 14, 0, None, [(47, 14.5), (53, 16.2), (59, 20.5), (62, 24.5), (60, 29), (58, 32), (59, 36), (61, 38.5), (68, 42), (72, 46), (78, 51), (85, 54.5), (88, 58), (93, 63), (95, 68), (98, 78), (99.6, 86), (85, 88.5), (68, 90), (55, 92), (42, 93.5), (5, 93.5), (2, 90), (4, 84), (8, 76), (7.6, 70), (5.5, 64), (11, 60), (9.5, 53), (17, 46), (27, 39), (36, 36), (42, 33.5), (42, 30), (38, 28), (36, 25.5), (38, 21), (42, 17)]),
    'peter': ('peter', 16.5, 0, None, [(57, 12), (57.6, 8), (60, 4), (66, 1.4), (72, 2.3), (76, 6), (75, 11), (73.5, 15.5), (80, 18.3), (86, 23), (90.5, 31), (93, 45), (94, 60), (95, 80), (95, 95), (40, 96), (36, 91), (38, 85), (33, 83), (28, 92), (28.5, 97), (13, 97.6), (11.6, 95), (20, 92), (10, 92), (3, 90.5), (10, 88), (17.4, 85), (20.3, 78), (21, 70), (15, 64), (20, 55), (24, 50), (35, 48.2), (42, 46), (50, 45), (51, 42.5), (46, 38), (40, 34.7), (35.2, 31.5), (37, 28.3), (42, 26), (50, 30.6), (53, 28.5), (56, 24), (58, 21), (56.8, 18.5), (59.2, 14.5)]),
    'john': ('john', 15, 0, None, [(51, 19), (50.8, 15), (55, 12), (60, 12), (63.6, 15), (63.6, 19), (62, 23), (60, 26), (62, 28.5), (66, 31), (67.6, 35), (67, 41), (65, 46), (64, 49.5), (61.3, 49), (64, 60.5), (61, 60), (57.3, 57.5), (58, 61), (55.7, 66), (54, 73), (51, 80), (48, 86), (46.5, 89.5), (41, 89.8), (40, 88), (39, 90), (31, 89.6), (31, 80), (30, 70), (30.5, 63), (35, 59), (40, 57), (39.5, 54), (43, 51), (45, 47), (46.4, 40), (45, 37), (40, 44), (37, 46), (30, 41), (27, 38), (22, 38), (19, 35.5), (20, 33.5), (26, 33.5), (36, 40), (40, 36), (44, 30), (49, 28.3), (54, 27.5), (54, 26), (52.5, 23)]),
    'gabriel': ('champ', 9, 0, None, [(58.9, 19), (61, 17), (67, 18.2), (70, 21.6), (75.5, 19.5), (73, 14), (78, 9.5), (88, 8), (97.3, 7), (95, 10), (88, 13.7), (90, 15), (94, 17.5), (91, 22), (88.6, 26), (87.8, 32), (87.4, 38), (89.6, 42), (87.6, 45), (87, 47.5), (92, 51), (96, 56.5), (97.2, 63), (97, 70), (95.6, 74), (93, 76.6), (88, 76.6), (86, 79), (84.5, 82), (82, 81.6), (84, 77), (83, 72), (79, 62), (77, 55), (70, 52), (63, 46.5), (60, 43.8), (52, 41.5), (51, 38.8), (58, 40.5), (60, 39), (63, 33), (62, 28.7), (56, 28.7), (56, 27), (61.4, 26.2), (60, 24.8), (59, 22)]),
    'michael': ('giordano', 8.5, 1, None, [(4, 3.6), (12, 5.5), (20, 9), (24.5, 12), (25, 15), (26, 17.5), (28, 14), (34, 12.8), (40, 14.5), (41, 18.5), (44, 16), (54, 13), (63, 12.4), (60, 16), (54, 20), (50, 23), (43, 26.5), (42, 29), (40, 32), (47, 34.8), (51, 34.3), (54, 32), (54.5, 25.5), (58, 25), (60, 26.7), (63.5, 25.5), (64, 31), (58, 35), (53, 36), (44, 41.5), (48, 37.8), (42, 36.8), (41, 39), (41, 45), (45, 52), (46, 56), (41, 55.7), (40, 59), (34, 61), (32.6, 58), (34, 64), (32.5, 67), (29.5, 66), (28, 60.5), (23, 61), (23, 57), (26, 52), (20, 49.5), (11, 51), (8, 47), (10, 43), (13, 39), (6, 41.5), (4.6, 36), (12, 36), (14, 30), (6, 29.8), (4, 25), (6, 20), (9, 18), (9, 12), (10, 10), (5, 7)]),
    'angelW': ('reni', 7.5, 1, 'L', [(2.2, 53), (3.6, 49.6), (6.4, 48), (10, 47.6), (12.6, 49.3), (11, 54), (11, 56.5), (15, 56), (14.2, 54), (17, 51.3), (22, 51), (24.4, 53), (23.5, 57), (22, 58.5), (29, 55.4), (31.6, 56.5), (30, 61), (26, 66), (24.6, 69.6), (22.6, 73.2), (20, 72), (19, 70), (15.4, 74), (12, 76), (9.5, 79), (6, 80.5), (3.2, 78), (2.3, 73), (3, 68.6), (4.6, 66), (4.4, 63.6), (2.6, 61), (1.9, 57)]),
    'angelE': ('reni', 7.5, 0, 'R', [(69, 55.3), (72, 56.5), (74.5, 60), (75, 58.7), (74, 55), (76, 51.4), (79, 50.9), (83, 53), (85.2, 55.5), (84, 57), (88, 57), (87.4, 51), (90, 49.3), (94, 50.2), (96.6, 53), (97.6, 57), (97, 61), (95.4, 63.6), (96.8, 66), (97.7, 70), (97.4, 75), (96, 79), (94, 79.4), (92, 78), (86, 76), (79, 74.7), (77.6, 71), (79, 68.7), (75, 68.3), (73.2, 65), (70.5, 62), (68.2, 59)]),
}
ORDER = ['jerome', 'ambrose', 'peter', 'john', 'gabriel', 'angelW', 'michael', 'angelE']  # seat0..7: a saint and, four further on, his angel

def spline(P, n=8):
    P = np.array(P, np.float32); a, b, c, d = np.roll(P, 1, 0), P, np.roll(P, -1, 0), np.roll(P, -2, 0); t = np.linspace(0, 1, n, endpoint=False)[None, :, None]
    s = 0.5 * (2 * b[:, None] + (c - a)[:, None] * t + (2 * a - 5 * b + 4 * c - d)[:, None] * t ** 2 + (3 * b - a - 3 * c + d)[:, None] * t ** 3); return s.reshape(-1, 2)

def lift(rd, name, head):
    """the figure, its head `head` pixels high -> colour, alpha; the outline is drawn by hand, then settled on the nearest edge of the painting"""
    src, hh, flip, cutside, P = FIG[name]; im = rd(src); h, w = im.shape[:2]; f = head / (hh / 100 * h); q = spline(P) / 100 * [w, h]; pad = 0.25 * head / f
    lo, hi = q.min(0) - pad, q.max(0) + pad; sz = ((hi - lo) * f).astype(int); im = cv2.GaussianBlur(im, (0, 0), max(0.01, 0.4 / f)) if f < 0.8 else im
    t = cv2.warpAffine(im, np.float32([[f, 0, -lo[0] * f], [0, f, -lo[1] * f]]), tuple(int(v) for v in sz), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    p = np.zeros((sz[1], sz[0]), np.uint8); cv2.fillPoly(p, [((q - lo) * f * 16).astype(np.int32)], 1, shift=4); k = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(head * r) * 2 + 1,) * 2)
    m = np.full(p.shape, cv2.GC_BGD, np.uint8); m[cv2.dilate(p, k(0.05)) > 0] = cv2.GC_PR_BGD; m[p > 0] = cv2.GC_PR_FGD; m[cv2.erode(p, k(0.07)) > 0] = cv2.GC_FGD
    g = (255 * (t / 255.0) ** 0.6).astype(np.uint8); cv2.grabCut(g, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK); a = np.isin(m, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.float32)
    a = 0.5 * a + 0.5 * cv2.GaussianBlur(p.astype(np.float32), (0, 0), head * 0.012); a = smooth(0.38, 0.62, cv2.GaussianBlur(a, (0, 0), head * 0.022))  # hand and eye together, then an even contour
    c = t.astype(np.float32) / 255
    if name == 'peter':  # the coat is almost black in the candle light: here it is day, and it is blue
        l = (c @ W)[..., None]; s = (c.max(2) - c.min(2))[..., None] / (c.max(2)[..., None] + 0.02); yy = np.mgrid[0:sz[1], 0:sz[0]][0][..., None] / sz[1]; o = smooth(0.62, 0.42, s) * smooth(0.36, 0.22, l) * smooth(0.18, 0.24, yy); xx = np.mgrid[0:sz[1], 0:sz[0]][1][..., None] / sz[0]; o *= 1 - smooth(0.44, 0.36, xx) * smooth(0.64, 0.70, yy); o *= 1 - smooth(0.50, 0.45, xx) * smooth(0.40, 0.36, yy); c += (np.clip(l ** 0.80 * 1.4, 0, 1) * np.array([1.0, 0.70, 0.50], np.float32) - c) * o
    b = a > 0.6; l = c @ W; lo_, hi_ = np.percentile(l[b], [3, 97]); u = np.clip((l - lo_) / (hi_ - lo_), 0, 1.15); mean = u[b].mean(); u = u ** np.clip(np.log(0.54) / np.log(max(mean, 0.05)), 0.45, 1.3); v = 0.13 + 0.82 * u  # one light: the same darkest, middle and lightest tone in all eight
    c = np.clip(v[..., None] * (1 + (c / np.maximum(l, 0.03)[..., None] - 1) * 0.92) * np.array([0.90, 0.99, 1.05], np.float32), 0, 1); edge = [cutside == 'L', cutside == 'R']
    if flip: c, a, edge = c[:, ::-1].copy(), a[:, ::-1].copy(), edge[::-1]
    return c, a, edge

def bank(rd, w, seed, flip=False):
    """a bank of painted cloud, w pixels wide, from the foot of the same altarpiece as the two kneeling angels -> colour, alpha"""
    im = rd('reni'); h0, w0 = im.shape[:2]; t = im[int(.795 * h0):int(.965 * h0), int(.03 * w0):int(.40 * w0)].astype(np.float32) / 255; h = int(w * 0.50); t = cv2.resize(t, (w, h), interpolation=cv2.INTER_AREA)
    if flip: t = t[:, ::-1].copy()
    l = t @ W; l = np.clip((l - np.percentile(l, 2)) / (np.percentile(l, 98) - np.percentile(l, 2)), 0, 1); yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); x, y = xx / w * 2 - 1, yy / h; n = noise(h, w, w / 6, 5, seed) - 0.5; n2 = noise(h, w, w / 22, 4, seed + 9) - 0.5
    top = 0.16 + 0.34 * np.abs(x) ** 2.2; d = np.minimum((y - top) * 1.0, np.minimum((1 - np.abs(x)) * 1.1, (0.97 - y) * 1.0 - 0.28 * np.abs(x))) + n * 0.42 + n2 * 0.14; a = smooth(0.02, 0.17, d); a *= smooth(0, 0.06, np.minimum(np.minimum(x + 1, 1 - x), np.minimum(y, 1 - y)))
    rim = smooth(0.42, 0.05, d); v = np.clip(0.10 + 0.95 * smooth(0.15, 0.9, l) + 0.38 * rim * smooth(0.7, 0.2, y) + 0.12 * (0.5 - y), 0, 1)[..., None]; dark, lit = np.array([0.47, 0.58, 0.69], np.float32), np.array([0.90, 0.98, 1.0], np.float32)
    return dark + (lit - dark) * v, a

def seat(rd, name, size, seed, paint):
    return carry(rd, *lift(rd, name, (0.098 if name in ('gabriel', 'michael') else 0.122 if name[:5] == 'angel' else 0.122) * size * 2), size, seed, paint)

def choir(rd, name, size, seed, paint, robe):
    """the same angels for the blue webs: turned the other way, in robes of another colour, on a smaller cloud"""
    c, a, e = lift(rd, name, (0.105 if name in ('gabriel', 'michael') else 0.135) * size * 2); l = (c @ W)[..., None]; cool = smooth(0.01, 0.10, c[..., 0] - c[..., 2])[..., None]
    c = np.clip(c + (np.clip(l * 1.12, 0, 1) * np.array(robe, np.float32) - c) * cool * 0.85, 0, 1); return carry(rd, c[:, ::-1].copy(), a[:, ::-1].copy(), e[::-1], size, seed, paint, 0.86)

def carry(rd, c, a, edge, size, seed, paint, wide=1.0):
    """the figure on its own cloud, size x size -> colour, alpha"""
    q = size * 2; p = np.argwhere(a > 0.5); (y0, x0), (y1, x1) = p.min(0), p.max(0); h, w = y1 - y0, x1 - x0; foot = np.where(a[int(y0 + 0.72 * h):y1].max(0) > 0.5)[0]; mid = (foot[0] + foot[-1]) / 2
    Y = int((q - h - 0.12 * q) / 2); X = int(np.clip(q / 2 - (0.55 * mid + 0.45 * (x0 + x1) / 2), 0.02 * q - x0, 0.98 * q - x1)); C = np.zeros((q, q, 3), np.float32); C[:] = (0.42, 0.72, 0.90); A = np.zeros((q, q), np.float32); base = Y + h; fx = X + mid
    def lay(col, al, x, y):
        H, L = al.shape; ax, ay, bx, by = max(0, x), max(0, y), min(q, x + L), min(q, y + H)
        if bx <= ax or by <= ay: return
        k = al[ay - y:by - y, ax - x:bx - x][..., None]; C[ay:by, ax:bx] += (col[ay - y:by - y, ax - x:bx - x] - C[ay:by, ax:bx]) * k; A[ay:by, ax:bx] = np.maximum(A[ay:by, ax:bx], k[..., 0])
    def cloud(cx, top, w, s): wide_ = w * wide; b = bank(rd, int(wide_), s, bool(s % 2)); lay(b[0], b[1], int(fx + (cx - fx) * wide - wide_ / 2), int(top))
    s = seed * 10; cloud(fx + 0.10 * q, base - 0.27 * q, 0.62 * q, s); cloud(fx - 0.12 * q, base - 0.20 * q, 0.55 * q, s + 1)  # behind
    lay(c, a, X, Y - y0)
    if edge[0]: cloud(X + x0 + 0.02 * q, Y + 0.70 * h, 0.40 * q, s + 2)
    if edge[1]: cloud(X + x1 - 0.02 * q, Y + 0.70 * h, 0.40 * q, s + 3)
    cloud(fx + 0.13 * q, base - 0.12 * q, 0.56 * q, s + 7); cloud(fx - 0.10 * q, base - 0.10 * q, 0.66 * q, s + 6)  # before the feet
    yy, xx = np.mgrid[0:q, 0:q].astype(np.float32) / q; A *= smooth(0.004, 0.03, np.minimum(np.minimum(xx, 1 - xx), np.minimum(yy, 1 - yy)))
    C = paint(np.clip(C, 0, 1)); return cv2.resize(C, (size, size), interpolation=cv2.INTER_AREA), np.clip(cv2.resize(A, (size, size), interpolation=cv2.INTER_AREA), 0, 1)
