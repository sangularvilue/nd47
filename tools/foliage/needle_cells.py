"""Draws the conifer cells of the spray atlas from the same twigs that stand close by as geometry (needle_twigs.mjs), needle by needle,
so that sprays match when one takes over from the other.   python needle_cells.py TWIGS.json ASSETS/tex [CELLS for the atlas, or - for none]
sprays.webp, sprays_n.webp: the cells at full size. sprays_far.webp: the same sprays drawn anew for every smaller size (cells of 256 down to 16), colour on the left, alpha on the right,
one row a cell, pines only. There a needle is never thinner than a texel: fewer needles, each as much broader, together covering as much as the real ones. Averaged, needles run together into patches that look like leaves.
Every needle is a line in space: sorted by height, dark at its foot and below the twig, pale above and towards the young ends."""
import cv2, numpy as np, json, sys, math
T = json.load(open(sys.argv[1])); D = sys.argv[2]; N = 512
enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
def lines(K, twigs, rng, many, wide, long):   # many: share of the needles drawn, wide: least breadth, long: how much longer
    L = []  # z, p, q, breadth, colour, normal, id
    pine = K['form'] == 1
    for tw in twigs:
        a, b = np.array(tw[:3]), np.array(tw[3:6]); k, frm = tw[6], tw[7]; lift = rng.uniform(.78, 1.2) if pine else rng.uniform(.62, 1.3); d = b - a; l = np.linalg.norm(d); d /= l
        u = np.cross(d, [0, 0, 1]); u /= np.linalg.norm(u) + 1e-9; v = np.cross(u, d); tid = rng.random(); r = .0011 / K['size'] * (2 if k == 0 else 1)
        for s in range(8): p, q = a + d * l * s / 8, a + d * l * (s + 1) / 8; L.append((p[2], p, q, r * 2 * (1.5 if pine else 1), (.95, .55, .3), (0, 0), .5))
        if pine:
            for i in range(rng.poisson(l * (1 - frm) / K['gap'] * 3.4 * (many * 5 if wide else 1))):
                s = frm + (1 - frm) * rng.random(); t = rng.random() * 6.283; ra = u * math.cos(t) + v * math.sin(t); fan = 1.25 + 1.6 * max(0, (s - .8) / .2) * rng.random(); e0 = ra + d * fan; e0 /= np.linalg.norm(e0); h = rng.random()
                for j in range(1 if wide else 5):
                    e = e0 + rng.normal(0, .05, 3); p = a + d * l * s; ln = K['ln'] * long * (.62 + .62 * rng.random() ** 1.7); pr = p
                    for g in (.5, 1): q = p + e * ln * g; q[2] -= .024 / K['size'] * g * g; sh = lift * (.7 + .5 * h) * (.72 + .5 * g) * (.62 + .4 * (ra[2] * .5 + .5)); L.append(((pr + q)[2] / 2, pr, q, max(wide, K['w'] * 2), (sh,) * 3, (ra[0] * .6, ra[1] * .6), h * .3 + tid * .7)); pr = q
        else:
            for i in range(rng.poisson(l / K['gap'] * 4.8 * many)):
                s = rng.random(); t = rng.random() * 6.283; ra = u * math.cos(t) + v * math.sin(t); le = K['lean'] * (1 - .35 * (s > .93)); e = ra * math.sin(le) + d * math.cos(le); ln = K['ln'] * (.72 + .28 * rng.random()); p = a + d * l * s; up = ra[2]; h = rng.random()
                young = max(0, (s - .35) / .65) * (k > 0); base = lift * (.62 + .4 * h) * (.42 + .62 * min(1, max(0, (up + .75) / 1.35)) + .35 * young); wax = .5 * min(1, max(0, (up - .2) / .7))
                m = p + e * ln * .4; q = p + e * ln
                for (x, y, f) in ((p, m, .72), (m, q, 1.12)): c = base * f; L.append((x[2] + .3 * up * K['ln'], x, y, max(wide, K['w'] * 2 * (1 if f < 1 else .8)), (c * (1 + .15 * wax), c * (1 + .2 * wax), c * (1 + .28 * wax)), (ra[0] * .6, ra[1] * .6), h * .3 + tid * .7))
    L.sort(key=lambda t: t[0])
    if pine: L = [(*t[:4], tuple(x * (.45 + .75 * i / len(L)) for x in t[4]), *t[5:]) for i, t in enumerate(L)]       # between long needles one looks into the dark
    return L
def draw(K, n, many=1., wide=0., long=1., seed=3):     # the cell at n x n: colour, alpha, normal
    views = K['views']; SS = max(4, min(16, 2048 // n)); M = n * SS; W = M // len(views); parts = []; rng = np.random.default_rng(seed)
    for tw in views:
        col = np.zeros((M, W, 3), np.float32); al = np.zeros((M, W), np.float32); nor = np.full((M, W, 3), .5, np.float32)
        P = lambda p: (int((p[0] * .96 * M + W / 2) * 16), int((1 - p[1] * .93 - .012) * M * 16))
        for z, p, q, w, c, m, i in lines(K, tw, rng, many, wide / n, long):
            w = max(1, round(w * M)); cv2.line(col, P(p), P(q), tuple(map(float, c)), w, cv2.LINE_8, 4); cv2.line(al, P(p), P(q), 1., w, cv2.LINE_8, 4); cv2.line(nor, P(p), P(q), (.5 + .5 * m[0], .5 + .5 * m[1], i), w, cv2.LINE_8, 4)
        for x in (col, al, nor): x[:, :SS] = x[:, -SS:] = x[:SS] = 0       # nothing touches the neighbours
        parts.append((col, al, nor))
    col, al, nor = (np.concatenate([p[i] for p in parts], 1) for i in range(3)); red = lambda x: x.reshape(n, SS, n, SS, -1).mean((1, 3))
    a = red(al)[..., 0]; w = np.maximum(a, 1e-4)[..., None]; c = red(col * al[..., None]) / w; m_ = red(nor * al[..., None]) / w; m = a > .02; c /= (c * a[..., None]).sum((0, 1)).mean() / a.sum()
    # colour runs on into the gaps, or filtered edges turn grey
    for s in (1, 2, 4, 8, 16, 32): g = cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)[..., None]; cc = cv2.GaussianBlur(c * m[..., None], (0, 0), s) / np.maximum(g, 1e-4); nn = cv2.GaussianBlur(m_ * m[..., None], (0, 0), s) / np.maximum(g, 1e-4); f = (~m) & (g[..., 0] > .05); c[f] = cc[f]; m_[f] = nn[f]; m |= f
    c[~m] = 1; m_[~m] = .5; return c, a, m_
rgb = lambda c: enc(np.clip(c[..., ::-1] * .4, 0, 1)); b = lambda i: (np.clip(i, 0, 1) * 255 + .5).astype(np.uint8)
full = {k: draw(T[k], N) for k in T}; sizes = (256, 128, 64, 32, 16); P1 = [k for k in T if T[k]['form'] == 1]; far = np.zeros((N // 2 * len(P1), 1024, 3), np.float32)
for r, k in enumerate(P1):
    goal = full[k][1].mean(); x = 0; print(k, 'covers %.3f' % goal)
    for n in sizes:
        thin, long = {64: (1, 1.1), 32: (.86, 1.3), 16: (.8, 1.6)}.get(n, (1, 1))      # a texel there is as wide as the gaps between needles
        lo, hi = 0., 1.
        for _ in range(9): mid = (lo + hi) / 2; ca = draw(T[k], n, mid, .95, long); lo, hi = (mid, hi) if ca[1].mean() < goal * thin else (lo, mid)
        print('  ', n, 'needles %.3f' % mid, 'covers %.3f' % ca[1].mean(), 'solid %.2f' % ((ca[1] > .42).mean() / goal))
        far[r * 256:r * 256 + n, x:x + n] = rgb(ca[0]); far[r * 256:r * 256 + n, 512 + x:512 + x + n] = ca[1][..., None]; x += n
for d in ('', '/512'): cv2.imwrite(D + d + '/sprays_far.webp', b(far), [cv2.IMWRITE_WEBP_QUALITY, 95])
which = [] if sys.argv[3:] == ['-'] else (sys.argv[3].split(',') if sys.argv[3:] else list(T))
if which:
    im = cv2.imread(D + '/sprays.webp').astype(np.float32) / 255; nm = cv2.imread(D + '/sprays_n.webp').astype(np.float32) / 255
    for k in which: c, a, n = full[k]; y, x = int(k) // 4 * N, int(k) % 4 * N; im[y:y + N, x:x + N] = rgb(c); im[y:y + N, 4 * N + x:4 * N + x + N] = a[..., None]; nm[y:y + N, x:x + N] = n[..., ::-1]
    Q = [cv2.IMWRITE_WEBP_QUALITY, 92]; half = lambda i: cv2.resize(i, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
    cv2.imwrite(D + '/sprays.webp', b(im), Q); cv2.imwrite(D + '/sprays_n.webp', b(nm), Q); cv2.imwrite(D + '/512/sprays.webp', b(half(im)), Q); cv2.imwrite(D + '/512/sprays_n.webp', b(half(nm)), Q)
