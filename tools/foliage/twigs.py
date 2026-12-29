"""Twig cells for the leaf atlas, rendered from small 3D twigs: python -I twigs.py SRC OUT [cell ...]
SRC/acg/NNN = ambientCG LeafSetNNN, 1K (006-011, 014, 021-024, 030); all CC0. Conifers (10-13) are drawn needle by needle, no scan.
Every scanned leaf is folded along its midrib, curled and turned in space, then drawn with a depth buffer from in front of the card.
OUT/cNN_col.png  neutral detail around 1 (scan divided by its own mean, x 0.4, sRGB), colour bled past the edges
OUT/cNN_a.png    coverage        OUT/cNN_n.png  R, G = normal in card space (G up), B = a random number per leaf or shoot
1024 px per cell (film); the site atlas halves them. Twig foot at the bottom centre, at least 12 px free on every side.
"""
import cv2, numpy as np, glob, sys, math, os
SRC, OUT = sys.argv[1:3]; W, C = 2048, 1024; rng = np.random.default_rng(1)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
LUM = np.array([.07, .72, .21], np.float32)                   # images are blue, green, red

def cut(folder, col, alpha, nor, turn, least, box=(0, 0, 1, 1), sat=.45, margin=0., link=1):
    """every leaf or shoot of a scan, stalk down: arrays of colour, alpha, normal"""
    c, n = cv2.imread(glob.glob(f'{SRC}/{folder}/{col}')[0]), cv2.imread(glob.glob(f'{SRC}/{folder}/{nor}')[0]); a = cv2.imread(glob.glob(f'{SRC}/{folder}/{alpha}')[0], 0)
    H, B = a.shape; k = np.zeros_like(a); x0, y0, x1, y1 = (int(q * B) for q in box); k[y0:y1, x0:x1] = 1; a = a * k
    _, l, st, _ = cv2.connectedComponentsWithStats(cv2.dilate((a > 110).astype(np.uint8), np.ones((link, link))), connectivity=8); out = []
    for i in range(1, len(st)):
        x, y, w, h, ar = st[i]
        if ar < least: continue
        s = np.s_[y:y + h, x:x + w]; m = a[s] * (l[s] == i) / 255.
        if link > 1 and cv2.erode((m > .5).astype(np.uint8), np.ones((85, 85))).sum() > 400: continue   # a solid scrap of the scan, not needles
        f = lin(c[s] / 255.).astype(np.float32); on = m > .6
        d = f / f[on].mean(0); g = (d @ LUM)[..., None]; d = np.clip(g + (d - g) * sat, .16, 2.4)
        if margin:                                          # dried brown rim of uneven width; veins stay greener than the blade
            e = cv2.distanceTransform((m > .5).astype(np.uint8), cv2.DIST_L2, 5) / max(w, h); z = cv2.GaussianBlur(rng.normal(0, 1, m.shape).astype(np.float32), (0, 0), max(w, h) * .05); z /= z.std() + 1e-6
            rim = np.clip(1 - e / np.clip(.014 + .016 * z, .004, .06), 0, 1)[..., None] * margin; d = d * (1 - rim * np.array([.72, .6, .38], np.float32))
            v = np.clip((g[..., 0] - cv2.GaussianBlur(g[..., 0], (0, 0), max(w, h) * .02)) * 3.5, 0, .5)[..., None]; d = d * (1 + v * np.array([.25, .55, .05], np.float32))
        nx, ny = n[s][..., 2] / 127.5 - 1, n[s][..., 1] / 127.5 - 1
        for _ in range(turn): d, m, nx, ny = np.rot90(d), np.rot90(m), np.rot90(ny) * -1, np.rot90(nx)
        out.append((d.copy().astype(np.float32), m.copy().astype(np.float32), np.dstack([nx, ny]).astype(np.float32)))
    return out

def rot(ang, tilt, roll):
    """ang turns the leaf in the card (0 = up), tilt lifts its tip to the viewer, roll turns it about its own midrib"""
    cz, sz, cx, sx, cy, sy = math.cos(-ang), math.sin(-ang), math.cos(tilt), math.sin(tilt), math.cos(roll), math.sin(roll)
    return np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])

class Twig:
    def __init__(s): s.p, s.n, s.c, s.i = [], [], [], []
    def put(s, p, n, c, i): s.p.append(p.astype(np.float32)); s.n.append(n.astype(np.float32)); s.c.append(c.astype(np.float32)); s.i.append(np.full(len(p), i, np.float32))
    def leaf(s, L, foot, R, size, fold=.2, curl=.3, wave=0., shade=1., bend=0.):
        """foot = where the stalk joins; size = length in cell units"""
        d, a, nm = L; h, w = a.shape; k = size * W * 1.45 / h; big = (max(2, int(w * k)), max(2, int(h * k))); im = cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR
        a = cv2.resize(a, big, interpolation=im); d = cv2.resize(d, big, interpolation=im); nm = cv2.resize(nm, big, interpolation=im); on = a > .5; yy, xx = np.nonzero(on); H, B = a.shape
        low = xx[yy > H * .97]; fx = low.mean() if len(low) else B / 2
        x, y = (xx - fx) / H, (H - 1 - yy) / H; ph = rng.uniform(0, 6.28); q = .02
        # height over the flat leaf: folded at the midrib, tip and rims curled, a slow wave along the rims
        dx = fold * x / np.sqrt(x * x + q * q) + 2 * curl * x * .8 + wave * 2 * x * np.sin(9 * y + ph); dy = -2 * curl * y * .7 + wave * x * x * 9 * np.cos(9 * y + ph)
        z = fold * np.sqrt(x * x + q * q) + curl * (x * x * .8 - y * y * .7) + wave * x * x * np.sin(9 * y + ph); x = x + bend * y * y
        n = np.stack([-dx + nm[on][:, 0] * .8, -dy + nm[on][:, 1] * .8, np.ones_like(x)], 1); n /= np.linalg.norm(n, axis=1, keepdims=True)
        n = n @ R.T; back = n[:, 2] < 0; col = d[on] * shade; col[back] = (col[back] @ LUM)[:, None] * .35 + col[back] * .75; n[back] *= -1
        s.put(np.stack([x, y, z], 1) * size @ R.T + foot, n, col, rng.random())
    def wood(s, P, r0, r1, v=.42, tone=(.75, .95, 1.15)):
        P = np.asarray(P, float)
        for j in range(len(P) - 1):
            a, b = P[j], P[j + 1]; r = r0 + (r1 - r0) * j / len(P); L = np.linalg.norm(b[:2] - a[:2]); nt, nf = max(2, int(L * W * 1.4)), max(4, int(r * W * 3.6)); t, f = np.meshgrid(np.linspace(0, 1, nt), np.linspace(-1.5, 1.5, nf)); t, f = t.ravel(), f.ravel()
            e = np.array([b[1] - a[1], a[0] - b[0]]) / max(L, 1e-6); n = np.stack([e[0] * np.sin(f), e[1] * np.sin(f), np.cos(f)], 1)
            s.put(a + (b - a) * t[:, None] + n * r, n, np.tile(v * np.array(tone), (len(t), 1)) * (.85 + .3 * rng.random((len(t), 1))), .5)
    def draw(s, k, ao=1.):
        p, n, c, i = (np.concatenate(q) for q in (s.p, s.n, s.c, s.i)); lo, hi = p[:, :2].min(0), p[:, :2].max(0)
        f = min(.486 / max(hi[0], -lo[0]), .974 / hi[1]); print(k, 'points %.1fM' % (len(p) / 1e6), 'scale %.2f' % f); p = p * f
        X, Y = ((p[:, 0] + .5) * W).astype(int), ((.987 - p[:, 1]) * W).astype(int); ok = (X >= 0) & (X < W) & (Y >= 0) & (Y < W * .988); at = (Y * W + X)[ok]; o = np.argsort(p[ok][:, 2], kind='stable'); at = at[o]
        def buf(v, fill): b = np.full((W * W,) + v.shape[1:], fill, np.float32); b[at] = v[ok][o]; return b.reshape((W, W) + v.shape[1:])
        z, rgb, nor, rid = buf(p[:, 2], -9), buf(c, 0), buf(n, 0), buf(i, 0); m = (z > -8).astype(np.float32)
        # what lies in front, near by, keeps light away
        occ = np.zeros((W, W), np.float32)
        for r, g in ((14, .8), (45, 1.)):
            q = cv2.GaussianBlur(np.where(m > 0, z, 0), (0, 0), r) - np.where(m > 0, z, 0) * cv2.GaussianBlur(m, (0, 0), r); occ += g * np.clip(q, 0, .12) * 9
        rgb *= np.exp(-occ * ao)[..., None]
        half = lambda v: cv2.resize(v, (C, C), interpolation=cv2.INTER_AREA); a = half(m); d = np.maximum(a, 1e-4)[..., None]; v = np.dstack([rgb, nor[..., :2], rid]); v = np.dstack([half(v[..., :3] * m[..., None]), half(v[..., 3:] * m[..., None])]) / d
        on = a > .3; w = on.astype(np.float32); q = v * w[..., None]; res = q.copy(); have = on.copy()
        for r in (2, 4, 8, 16, 32, 64):
            bw = cv2.GaussianBlur(w, (0, 0), r); need = (~have) & (bw > .004); b = np.dstack([cv2.GaussianBlur(q[..., :3], (0, 0), r), cv2.GaussianBlur(q[..., 3:], (0, 0), r)]) / np.maximum(bw, 1e-5)[..., None]; res[need] = b[need]; have |= need
        res[~have] = (1, 1, 1, 0, 0, .5); col = res[..., :3] / (res[..., :3][on] @ LUM).mean() * .92
        u8 = lambda v: (np.clip(v, 0, 1) * 255 + .5).astype(np.uint8); f = f'{OUT}/c{k:02d}_'
        cv2.imwrite(f + 'col.png', u8(enc(col * .4))); cv2.imwrite(f + 'a.png', u8(a)); cv2.imwrite(f + 'n.png', u8(np.dstack([res[..., 5], res[..., 4] * .5 + .5, res[..., 3] * .5 + .5]))); print('  coverage %.2f' % (a > .42).mean())

def path(p, ang, L, bend, n=14, zz=0.):
    p = np.array(p, float); P = [p]
    for i in range(n): ang += bend / n; p = p + np.array([math.sin(ang), math.cos(ang), zz]) * L / n; P.append(p)
    return P
head = lambda P, j: math.atan2(P[min(j + 1, len(P) - 1)][0] - P[max(j - 1, 0)][0], P[min(j + 1, len(P) - 1)][1] - P[max(j - 1, 0)][1])

def broad(k, leaves, seed, size, shoots, tips, along, sag):
    """alternate leaves along each shoot and a loose whorl at its end, as oaks carry them"""
    global rng; rng = np.random.default_rng(seed); t = Twig(); main = path((0, 0, 0), rng.uniform(-.12, .12), .74, rng.uniform(-.35, .35)); S = [main]
    for i in range(shoots):
        sd = 1 if i % 2 else -1; j = 2 + int(9.5 * i / max(1, shoots - 1)); S.append(path(main[j], head(main, j) + sd * rng.uniform(.65, 1.15), rng.uniform(.3, .42) * (1 - .035 * i), -sd * rng.uniform(.1, .7), zz=rng.uniform(-.35, .35)))
    for i, P in enumerate(S): t.wood(P, .0045 if i == 0 else .003, .0014, .3)
    def one(q, a):
        s = size * rng.uniform(.75, 1.2); t.leaf(leaves[rng.integers(len(leaves))], np.array(q), rot(a, -abs(rng.normal(sag, .4)) + .15, rng.normal(0, .55)), s, rng.uniform(.05, .45), rng.uniform(.05, .7), rng.uniform(0, 1.), rng.uniform(.82, 1.14), rng.uniform(-.12, .12))
    for P in S:
        g = rng.uniform(0, 6.28)
        for j in range(tips): a = g + 6.283 * j / tips; one(P[-1], head(P, 14) + 1.5 * math.sin(a) + rng.normal(0, .15))
        for j in range(along): m = 4 + int(9 * j / along); sd = 1 if j % 2 else -1; one(P[m], head(P, m) + sd * rng.uniform(.6, 1.25))
    t.draw(k, .8)

def maple(k, leaves, seed, size, nodes, L, tip, side):
    """few large leaves on long stalks in opposite pairs, each pair turned a quarter against the last, and three at the tip; between them stays air"""
    global rng; rng = np.random.default_rng(seed); t = Twig(); main = path((0, 0, 0), rng.uniform(-.08, .08), L, rng.uniform(-.3, .3)); t.wood(main, .0055, .0025, .3)
    def one(q, a, s, z=0.): t.leaf(leaves[rng.integers(len(leaves))], np.array(q) + (0, 0, z), rot(a, rng.normal(-.35, .38), rng.normal(0, .42)), s, rng.uniform(.1, .4), rng.uniform(.1, .6), rng.uniform(0, .6), rng.uniform(.86, 1.12), rng.uniform(-.12, .12))
    for i in range(nodes):
        m = 3 + int(9.5 * i / nodes); flat = i % 2 == side
        for e in (-1, 1): one(main[m], head(main, m) + e * (rng.uniform(1.0, 1.45) if flat else rng.uniform(.35, .7)), size * rng.uniform(.85, 1.12) * (1.08 - .1 * i), .04 * e * (not flat))
    for j in range(tip): one(main[-1], head(main, 14) + (j - (tip - 1) / 2) * .85 + rng.normal(0, .1), size * rng.uniform(.8, 1.05), .01 * j)
    t.draw(k, .7)

def maple_bough(k, leaves, seed, size, shoots, pairs, L=.7):
    """leaves of 10 to 12 cm on a card of half a metre: opposite pairs along a stem and its side shoots, two at each end. A third of the card is covered, as when the leaves were twice the size"""
    global rng; rng = np.random.default_rng(seed); t = Twig(); main = path((0, 0, 0), rng.uniform(-.1, .1), L, rng.uniform(-.3, .3)); S = [main]
    for i in range(shoots): e = 1 if i % 2 else -1; j = 2 + int(8 * i / max(1, shoots - 1)); S.append(path(main[j], head(main, j) + e * rng.uniform(.6, 1.0), rng.uniform(.34, .46) * (1 - .06 * i), -e * rng.uniform(.1, .6), zz=rng.uniform(-.35, .35)))
    for i, P in enumerate(S): t.wood(P, .0048 if i == 0 else .003, .0016, .3)
    def one(q, a, s, z=0.): t.leaf(leaves[rng.integers(len(leaves))], np.array(q) + (0, 0, z), rot(a, rng.normal(-.35, .42), rng.normal(0, .5)), s, rng.uniform(.1, .4), rng.uniform(.1, .6), rng.uniform(0, .6), rng.uniform(.84, 1.14), rng.uniform(-.12, .12))
    for n, P in enumerate(S):
        for i in range(pairs):
            m = 3 + int(10 * i / pairs); flat = (i + n) % 2
            for e in (-1, 1): one(P[m], head(P, m) + e * (rng.uniform(.95, 1.45) if flat else rng.uniform(.3, .7)), size * rng.uniform(.75, 1.15), .03 * e * (not flat))
        for e in (-1, 1): one(P[-1], head(P, 14) + e * rng.uniform(.15, .55), size * rng.uniform(.75, 1.1), .01 * e)
    t.draw(k, .7)

def locust(k, leaves, seed):
    """feathery compound leaves: pairs of small leaflets on a thin arching stalk"""
    global rng; rng = np.random.default_rng(seed); t = Twig(); main = path((0, 0, 0), rng.uniform(-.1, .1), .62, rng.uniform(-.3, .3)); t.wood(main, .0045, .002, .3)
    for j in range(15):
        m = 2 + int(12 * j / 14); sd = 1 if j % 2 else -1; P = path(main[m], head(main, m) + (sd * rng.uniform(.5, 1.35) if j < 14 else 0), rng.uniform(.27, .4), sd * rng.uniform(.1, .9), 22, rng.uniform(-.4, .4)); t.wood(P, .0016, .001, .5); roll = rng.uniform(-.5, .5)
        for q in range(4, 23):
            for e in (-1, 1): t.leaf(leaves[rng.integers(len(leaves))], np.array(P[q]), rot(head(P, q) + e * rng.uniform(1.0, 1.35), rng.normal(-.2, .2) + e * roll * .5, rng.normal(0, .35)), .055 * (1 - .5 * abs(q / 22 - .5)), .25, .1, 0, rng.uniform(.85, 1.12))
    t.draw(k, .7)

def conifer(k, shoots, seed, size, sides, spread, under, L=.62, small=(), droop=0.):
    """a bough of scanned shoots: side shoots left and right of the main one, more of them below in the shade"""
    global rng; rng = np.random.default_rng(seed); t = Twig(); main = path((0, 0, 0), rng.uniform(-.05, .05), L, rng.uniform(-.12, .12)); t.wood(main, .006, .003, .4)
    def one(q, a, s, z, sh, set_): t.leaf(set_[rng.integers(len(set_))], np.array(q) + (0, 0, z), rot(a, rng.normal(-.12 - droop, .18), rng.normal(0, .3)), s, 0, rng.uniform(-.05, .3), 0, sh, rng.uniform(-.14, .14))
    for layer in range(1 + under):
        for i in range(sides):
            j = 1 + int(12 * i / (sides - 1)); sd = 1 if (i + layer) % 2 else -1; one(main[j], head(main, j) + sd * spread * rng.uniform(.72, 1.2), size * (1.08 - .3 * i / sides) * rng.uniform(.82, 1.1), -.05 * layer, 1 - .16 * layer, shoots)
        one(main[-2], head(main, 14) + rng.normal(0, .12), size * .92, .01 - .05 * layer, 1.05 - .16 * layer, shoots)
    for _ in range(len(small) * 3): j = rng.integers(1, 12); one(main[j], head(main, j) + rng.choice([-1, 1]) * rng.uniform(.4, 1.1), size * .45, .02, 1.08, small)
    t.draw(k, .55)

def needles(t, P0, D, L, w, v, bow=0., light=None, dry=None, ramp=.4):
    """single needles: feet P0, directions D, lengths L, width w; a pale line along the middle, the tip lighter"""
    n = len(P0); nt, nf = max(6, int(L.max() * W * 1.5)), max(4, int(w * W * 1.6)); D = D / np.linalg.norm(D, axis=1, keepdims=True); S = np.cross(D, rng.normal(0, .25, (n, 3)) + (0, 0, 1)); S /= np.linalg.norm(S, axis=1, keepdims=True); N = np.cross(S, D); N *= np.sign(N[:, 2:]) + (N[:, 2:] == 0)
    a, b = (q.ravel() for q in np.meshgrid(np.linspace(0, 1, nt), np.linspace(-1, 1, nf))); sag = rng.normal(0, 1, (n, 3)) * bow; ids = rng.random(n); sh = rng.uniform(.72, 1.25, n) * (1 if light is None else light)
    for i in range(n):
        p = P0[i] + D[i] * (a * L[i])[:, None] + sag[i] * (a * a * L[i])[:, None] + S[i] * (b * w * .5 * np.clip((1.03 - a) * 9, .15, 1))[:, None]
        t.put(p, N[i] + S[i] * (b * .6)[:, None], np.tile((np.array([.5, .95, 1.95]) if dry is not None and dry[i] else np.array([.95, 1.02, .96])) * v * sh[i], (len(a), 1)) * (.92 - ramp * .5 + ramp * a + .3 * (np.abs(b) > .55))[:, None], ids[i])

BROWN = (.5, .85, 2.1)            # over a green tint this comes out as bark

def spruce(k, seed, side, needle, stiff, ang, long, per):
    """a flat spray of few round brushes, each clear of the next: short stiff needles stand off all round a brown shoot, which shows between them. Needle by needle, so that at an arm's length
    single points are seen; this year's growth at the ends is lighter, old wood inside thin of needles"""
    global rng; rng = np.random.default_rng(seed); t = Twig(); main = path((0, 0, 0), rng.uniform(-.05, .05), .9, rng.uniform(-.15, .15), 28); S = [main]
    for i in range(side):
        e = 1 if i % 2 else -1; f = i / (side - 1); j = 3 + int(19 * f); L = long * (1 - .6 * f ** 1.4) * (.7 + .3 * min(1, f * 4)) * rng.uniform(.8, 1.15); S.append(path(main[j], head(main, j) + e * ang * rng.uniform(.85, 1.15), L, -e * rng.uniform(.1, .5), 14, rng.uniform(-.25, .25)))
    for i, P in enumerate(S):
        t.wood(P, .0075 if i == 0 else .0048, .003, .4, BROWN); P = np.asarray(P); Q = np.diff(P, axis=0); ln = np.linalg.norm(Q, axis=1); m = int(ln.sum() / per); u = (np.arange(m) + rng.random(m)) / m * (len(Q) - 1e-6); j = u.astype(int); d = Q[j] / ln[j][:, None]; near = u / len(Q)
        keep = rng.random(m) < .45 + 1.2 * near; u, j, d, near = u[keep], j[keep], d[keep], near[keep]; m = len(u)
        x = np.cross(d, (0, 0, 1.)); x /= np.linalg.norm(x, axis=1, keepdims=True); y = np.cross(d, x); f = np.arange(m) * 2.4 + rng.normal(0, .3, m); o = x * np.cos(f)[:, None] + y * np.sin(f)[:, None]
        needles(t, P[j] + Q[j] * (u - j)[:, None], d * (stiff + 1.6 * near[:, None] ** 7 + rng.normal(0, .1, (m, 1))) + o, needle * rng.uniform(.85, 1.12, m) * (1 - .3 * near ** 8), .0036, 1., .06, .62 + .3 * near + .6 * np.clip((near - .6) / .35, 0, 1), rng.random(m) < .05 * (1 - near))
    t.draw(k, .8)

def cedar(k, seed):
    """arborvitae: a flat fern of scale leaves, pressed to the shoots"""
    global rng; rng = np.random.default_rng(seed); t = Twig(); main = path((0, 0, 0), 0, .9, rng.uniform(-.2, .2), 28); S = [main]
    for i in range(20):
        e = 1 if i % 2 else -1; j = 3 + i; P = path(main[j], head(main, j) + e * rng.uniform(.45, .7), .46 * (1 - i / 24) * rng.uniform(.75, 1.15), -e * rng.uniform(.1, .5), 18, rng.uniform(-.25, .25)); S.append(P)
        for q in range(2, 16, 2): g = 1 if q % 4 else -1; S.append(path(P[q], head(P, q) + g * rng.uniform(.4, .65), rng.uniform(.06, .13) * (1.2 - i / 24) * (1 - q / 26), -g * .3, 8, rng.uniform(-.3, .3)))
    for i, P in enumerate(S):
        P = np.asarray(P); Q = np.diff(P, axis=0); ln = np.linalg.norm(Q, axis=1); m = max(8, int(ln.sum() / .0032)); u = np.sort(rng.random(m)) * (len(Q) - 1e-6); j = u.astype(int); d = Q[j] / ln[j][:, None]; x = np.cross(d, (0, 0, 1.)); x /= np.linalg.norm(x, axis=1, keepdims=True); sd = np.where(np.arange(m) % 2, 1, -1)[:, None]
        needles(t, P[j] + Q[j] * (u - j)[:, None], d * 1.9 + x * sd * rng.uniform(.3, .8, (m, 1)) + rng.normal(0, .12, (m, 3)), .017 * rng.uniform(.8, 1.2, m), .0062, 1., .05)
    t.draw(k, .5)

def pine(k, seed, needle, tufts, per):
    """white pine: bare thin shoots, and at the end of each a brush. Bundles of five needles, long, thin and soft, sit along its last third and point outwards and on; sky between them. Some inner bundles are brown in October"""
    global rng; rng = np.random.default_rng(seed); t = Twig(); main = path((0, 0, 0), rng.uniform(-.06, .06), .72, rng.uniform(-.25, .25)); S = [(main, 1.)]
    for i in range(tufts): e = 1 if i % 2 else -1; j = 2 + int(9 * i / max(1, tufts - 1)); S.append((path(main[j], head(main, j) + e * rng.uniform(.6, .95), rng.uniform(.3, .42) * (1 - .35 * i / tufts), -e * rng.uniform(.4, .9), zz=rng.uniform(-.45, .45)), .85))
    for i, (P, w) in enumerate(S):
        t.wood(P, .0085 if i == 0 else .0055, .004, .42, BROWN); P = np.asarray(P); m = int(per * w); near = 1 - .5 * rng.uniform(0, 1, m) ** 1.3; u = 13.98 * near; j = u.astype(int); Q = np.diff(P, axis=0); d = Q[j] / np.linalg.norm(Q[j], axis=1, keepdims=True); x = np.cross(d, (0, 0, 1.)); x /= np.linalg.norm(x, axis=1, keepdims=True); y = np.cross(d, x)
        f = np.arange(m) * 2.4 + rng.normal(0, .4, m); o = x * np.cos(f)[:, None] + y * np.sin(f)[:, None]; ang = .35 + 1.0 * (1 - near) / .5 + rng.uniform(-.25, .35, m); D = d * np.cos(ang)[:, None] + o * np.sin(ang)[:, None]; ft = P[j] + Q[j] * (u - j)[:, None]; dry = rng.random(m) < .55 * np.clip((.72 - near) / .2, 0, 1)
        r5 = lambda v: np.repeat(v, 5, 0); needles(t, r5(ft), r5(D) + rng.normal(0, .085, (m * 5, 3)), needle * r5(rng.uniform(.8, 1.1, m)) * rng.uniform(.92, 1.05, m * 5), .0026, 1., .13, .7 + .55 * r5(near) ** 3, r5(dry), .9)
    t.draw(k, .45)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); want = {int(q) for q in sys.argv[3:]} or set(range(14))
    if want & {2, 3}:
        oak = cut('acg/030', '*Color.jpg', '*Opacity.jpg', '*NormalGL.jpg', 3, 4000, margin=.8, sat=.6); print('oak leaves', len(oak))
        oak = [(np.clip((d @ LUM)[..., None] * .75 + d * .25, .1, 2.4) ** .7, m, n) for d, m, n in oak]
        if 2 in want: broad(2, oak, 3, .37, 3, 3, 3, .3)
        if 3 in want: broad(3, oak, 8, .36, 3, 3, 3, .4)
    A = ('*Color.jpg', '*Opacity.jpg', '*NormalGL.jpg'); get = lambda *sets, m=.6: [o for i, turn in sets for o in cut('acg/' + i, *A, turn, 4000, margin=m, sat=.3)]
    if want & {0, 1, 16}:
        acer = [o for i, turn in (('027', 0), ('010', 0)) for o in cut('acg/' + i, *A, turn, 4000, margin=.6, sat=.0)]; acer = [(d ** .6, m, n) for d, m, n in acer]; print('maple leaves', len(acer))
        if 0 in want: maple_bough(0, acer, 41, .21, 5, 4)
        if 16 in want: rng = np.random.default_rng(4); t = Twig(); t.leaf(acer[1], np.zeros(3), rot(0, -.1, 0), .97, .1, .1, .2); t.draw(16, 0.)            # one alone, for leaves in the air and on the ground
        if 1 in want: maple_bough(1, acer, 47, .215, 5, 3, .66)
    # few leaves of their real size (card about half a metre), a third of the cell covered: the air between them is what makes a crown read as leaves
    if 4 in want: broad(4, get(('014', 0), ('006', 1), ('008', 1)), 21, .215, 5, 2, 7, .35)                  # elm
    if 5 in want: broad(5, get(('024', 0), ('011', 0)), 22, .165, 3, 1, 7, .3)                               # beech, and other small oval leaves
    if 6 in want: broad(6, get(('023', 1), ('009', 0)), 23, .185, 7, 2, 10, .5)                               # linden
    if 7 in want: broad(7, get(('010', 0), ('021', 0)), 24, .44, 3, 2, 3, .4)                                # sycamore: large, few
    if 8 in want: locust(8, get(('022', 0), m=0.), 25)
    if 9 in want: broad(9, get(('007', 1), ('014', 0)), 26, .165, 6, 2, 8, .55)                              # birch
    if 12 in want: spruce(12, 5, 7, .05, .62, .7, .42, .0021)         # Norway spruce, hemlock
    if 13 in want: spruce(13, 6, 6, .06, .42, .62, .42, .0021)        # blue spruce: longer, stiffer needles that stand out
    if 10 in want: pine(10, 9, .2, 5, 17)
    if 11 in want: cedar(11, 12)
