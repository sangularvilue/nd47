"""Draws the conifer cells of assets/tex/sprays.webp and sprays_n.webp from the same twigs that stand close by as geometry (needle_twigs.mjs), needle by needle,
so that sprays match when one takes over from the other.   python needle_cells.py TWIGS.json ASSETS/tex
Every needle is a line in space: sorted by height, dark at its foot and below the twig, pale above and towards the young ends."""
import cv2, numpy as np, json, sys, math
T = json.load(open(sys.argv[1])); D = sys.argv[2]; SS = 4; N = 512; M = N * SS; rng = np.random.default_rng(3)
enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
def cell(K):
    L = []  # z, p, q, breadth, colour, normal, id
    pine = K['form'] == 1; every = .55 if pine else .8
    for tw in K['twigs']:
        a, b = np.array(tw[:3]), np.array(tw[3:6]); k, frm = tw[6], tw[7]; lift = rng.uniform(.62, 1.3); d = b - a; l = np.linalg.norm(d); d /= l
        u = np.cross(d, [0, 0, 1]); u /= np.linalg.norm(u) + 1e-9; v = np.cross(u, d); tid = rng.random(); r = .0011 / K['size'] * (2 if k == 0 else 1)
        for s in range(8): p, q = a + d * l * s / 8, a + d * l * (s + 1) / 8; L.append((p[2], p, q, r * 2 * (1.5 if pine else 1), (.95, .55, .3), (0, 0), .5))
        if pine:
            for i in range(int(l * (1 - frm) / K['gap'] * 3.4)):
                s = frm + (1 - frm) * rng.random(); t = rng.random() * 6.283; ra = u * math.cos(t) + v * math.sin(t); fan = .75 + 1.9 * max(0, (s - .8) / .2) * rng.random(); e0 = ra + d * fan; e0 /= np.linalg.norm(e0); h = rng.random()
                for j in range(5):
                    e = e0 + rng.normal(0, .05, 3); p = a + d * l * s; ln = K['ln'] * (.66 + .34 * rng.random()); pr = p
                    for g in (.5, 1): q = p + e * ln * g; q[2] -= .024 / K['size'] * g * g; sh = lift * (.7 + .5 * h) * (.72 + .5 * g) * (.62 + .4 * (ra[2] * .5 + .5)); L.append(((pr + q)[2] / 2, pr, q, K['w'] * 2, (sh,) * 3, (ra[0] * .6, ra[1] * .6), h * .3 + tid * .7)); pr = q
        else:
            for i in range(int(l / K['gap'] * 6 * every)):
                s = rng.random(); t = rng.random() * 6.283; ra = u * math.cos(t) + v * math.sin(t); le = K['lean'] * (1 - .35 * (s > .93)); e = ra * math.sin(le) + d * math.cos(le); ln = K['ln'] * (.72 + .28 * rng.random()); p = a + d * l * s; up = ra[2]; h = rng.random()
                young = max(0, (s - .35) / .65) * (k > 0); base = lift * (.62 + .4 * h) * (.42 + .62 * min(1, max(0, (up + .75) / 1.35)) + .35 * young); wax = .5 * min(1, max(0, (up - .2) / .7))
                m = p + e * ln * .4; q = p + e * ln
                for (x, y, f) in ((p, m, .72), (m, q, 1.12)): c = base * f; L.append((x[2] + .3 * up * K['ln'], x, y, K['w'] * 2 * (1 if f < 1 else .8), (c * (1 + .15 * wax), c * (1 + .2 * wax), c * (1 + .28 * wax)), (ra[0] * .6, ra[1] * .6), h * .3 + tid * .7))
    L.sort(key=lambda t: t[0]); col = np.zeros((M, M, 3), np.float32); al = np.zeros((M, M), np.float32); nor = np.full((M, M, 3), .5, np.float32)
    P = lambda p: (int((p[0] * .96 + .5) * M * 16), int((1 - p[1] * .93 - .012) * M * 16))
    for z, p, q, w, c, n, i in L:
        w = max(1, round(w * M)); cv2.line(col, P(p), P(q), tuple(map(float, c)), w, cv2.LINE_8, 4); cv2.line(al, P(p), P(q), 1., w, cv2.LINE_8, 4); cv2.line(nor, P(p), P(q), (.5 + .5 * n[0], .5 + .5 * n[1], i), w, cv2.LINE_8, 4)
    red = lambda x: x.reshape(N, SS, N, SS, -1).mean((1, 3))
    a = red(al)[..., 0]; w = np.maximum(a, 1e-4)[..., None]; c = red(col * al[..., None]) / w; n = red(nor * al[..., None]) / w
    m = a > .02; c /= (c * a[..., None]).sum((0, 1)).mean() / a.sum()
    # colour runs on into the gaps, or filtered edges turn grey
    for s in (1, 2, 4, 8, 16, 32): g = cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)[..., None]; cc = cv2.GaussianBlur(c * m[..., None], (0, 0), s) / np.maximum(g, 1e-4); nn = cv2.GaussianBlur(n * m[..., None], (0, 0), s) / np.maximum(g, 1e-4); f = (~m) & (g[..., 0] > .05); c[f] = cc[f]; n[f] = nn[f]; m |= f
    c[~m] = 1; n[~m] = .5; return c, a, n
im = cv2.imread(D + '/sprays.webp').astype(np.float32) / 255; nm = cv2.imread(D + '/sprays_n.webp').astype(np.float32) / 255; print(im.shape, nm.shape)
for k in T:
    c, a, n = cell(T[k]); y, x = int(k) // 4 * N, int(k) % 4 * N; print(k, 'coverage %.2f' % (a > .5).mean())
    im[y:y + N, x:x + N] = enc(np.clip(c[..., ::-1] * .4, 0, 1)); im[y:y + N, 4 * N + x:4 * N + x + N] = a[..., None]; nm[y:y + N, x:x + N] = n[..., ::-1]
Q = [cv2.IMWRITE_WEBP_QUALITY, 90]; half = lambda i: cv2.resize(i, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA); b = lambda i: (np.clip(i, 0, 1) * 255 + .5).astype(np.uint8)
cv2.imwrite(D + '/sprays.webp', b(im), Q); cv2.imwrite(D + '/sprays_n.webp', b(nm), Q); cv2.imwrite(D + '/512/sprays.webp', b(half(im)), Q); cv2.imwrite(D + '/512/sprays_n.webp', b(half(nm)), Q)
