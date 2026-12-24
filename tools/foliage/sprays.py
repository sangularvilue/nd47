"""Builds assets/tex/sprays.webp: a 4x4 atlas of leafy twigs (left half: neutral leaf detail, right half: coverage).

Usage: python sprays.py LEAFSETS OUT      LEAFSETS holds the unpacked ambientCG LeafSet folders (CC0), named 002, 007, ...
Leaves are scans; how they sit on the twig, and all conifer needles, are generated. Colour is divided by each leaf's own mean,
so the game can give every tree its own October colour and still show veins, spots and edges.
"""
import cv2, numpy as np, glob, sys, math
SRC, OUT = sys.argv[1], sys.argv[2]
C = 1024                                   # working cell, halved on output
rng = np.random.default_rng(7)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)

def leaves(i, turn, skip=()):
    p = glob.glob(f'{SRC}/{i}/*_Color.jpg')[0]
    c = cv2.imread(p); a = cv2.imread(p.replace('Color', 'Opacity'), 0)
    n, l, st, ce = cv2.connectedComponentsWithStats((a > 110).astype(np.uint8), connectivity=8)
    out = []
    for k in range(1, n):
        x, y, w, h, ar = st[k]
        if ar < 8000: continue
        m = cv2.dilate((l == k).astype(np.uint8), np.ones((5, 5)))
        s = np.s_[max(0, y - 4):y + h + 4, max(0, x - 4):x + w + 4]
        out.append(((round((y + h / 2) / 200), x), c[s].copy(), (a * m)[s].copy()))
    out.sort(key=lambda o: o[0]); res = []
    for k, (_, c, a) in enumerate(out):
        if k in skip: continue
        if turn: c = np.rot90(c, turn).copy(); a = np.rot90(a, turn).copy()
        f = lin(c.astype(np.float32) / 255); w = (a > 200)
        mean = f[w].mean(0); d = f / mean                       # neutral detail around 1
        g = (d @ np.array([.07, .72, .21]))[..., None]
        d = np.clip(g + (d - g) * .45, .25, 1.7)
        res.append(np.dstack([d, a.astype(np.float32) / 255]))
    return res

class Cell:
    def __init__(s): s.rgb = np.zeros((C, C, 3), np.float32); s.a = np.zeros((C, C), np.float32)
    def over(s, rgb, a):
        s.rgb = rgb * a[..., None] + s.rgb * (1 - a[..., None]); s.a = a + s.a * (1 - a)
    def leaf(s, L, x, y, ang, size, sx=1., shade=1.):
        """petiole foot at x, y; ang 0 = up; size = leaf length in px; sx = foreshortening"""
        h, w = L.shape[:2]; k = size / h
        foot = w / 2
        col = np.where(L[int(h * .97):, :, 3].max(0) > .4)[0]
        if len(col): foot = col.mean()
        ca, sa = math.cos(ang), math.sin(ang)
        M = np.array([[k * sx * ca, -k * sa, 0], [k * sx * sa, k * ca, 0]], np.float64)
        M[:, 2] = np.array([x, y]) - M[:, :2] @ np.array([foot, h - 3])
        pre = max(1, int(1 / k / 1.5))
        P = cv2.blur(np.dstack([L[..., :3] * L[..., 3:], L[..., 3]]), (pre, pre)) if pre > 1 else np.dstack([L[..., :3] * L[..., 3:], L[..., 3]])
        W = cv2.warpAffine(P, M, (C, C), flags=cv2.INTER_LINEAR); a = W[..., 3]; rgb = W[..., :3] / np.maximum(a, 1e-3)[..., None]
        # the leaf above shades the one below
        sh = cv2.GaussianBlur(np.roll(a, (10, 5), (0, 1)), (0, 0), 9) * .5
        s.rgb *= (1 - sh)[..., None]
        s.over(rgb * shade, np.clip(a, 0, 1))
    def twig(s, pts, w0, w1, v=.42):
        m = np.zeros((C, C), np.uint8); n = len(pts) - 1
        for i in range(n):
            cv2.line(m, tuple(int(q * 16) for q in pts[i]), tuple(int(q * 16) for q in pts[i + 1]), 255, max(1, round(w0 + (w1 - w0) * i / n)), cv2.LINE_AA, 4)
        s.over(np.full((C, C, 3), v, np.float32) * np.array([.75, .95, 1.15], np.float32), m.astype(np.float32) / 255)
    def out(s):
        a = cv2.resize(s.a, (C // 2, C // 2), interpolation=cv2.INTER_AREA)
        p = cv2.resize(s.rgb * s.a[..., None], (C // 2, C // 2), interpolation=cv2.INTER_AREA) / np.maximum(a, 1e-4)[..., None]
        m = a > .3; q = np.where(m[..., None], p, 0).astype(np.float32); w = m.astype(np.float32); res = np.where(m[..., None], p, 0)
        for r in (2, 4, 8, 16, 32, 64):                       # bleed colour under the transparent part so mips stay clean
            bw = cv2.GaussianBlur(w, (0, 0), r); b = cv2.GaussianBlur(q, (0, 0), r) / np.maximum(bw, 1e-5)[..., None]
            need = (~m) & (bw > .004); res[need] = b[need]; m = m | need
        res[~m] = 1.
        return res, a

def curve(x0, y0, ang, L, bend, n=24):
    p = [(x0, y0)]; a = ang
    for i in range(n): a += bend / n; p.append((p[-1][0] + math.sin(a) * L / n, p[-1][1] - math.cos(a) * L / n))
    return p
def lace(cell, L, size, n, sides=9, sxr=(.35, 1.)):
    """many separate leaves spread evenly over an uneven patch, with sky between them: no card has an outline of its own"""
    main = curve(C / 2, C - 6, rng.uniform(-.2, .2), C * .8, rng.uniform(-.5, .5)); tw = [main]
    for i in range(sides):
        q = main[2 + int(19 * i / (sides - 1))]; sd = 1 if i % 2 else -1
        tw.append(curve(q[0], q[1], sd * rng.uniform(.7, 1.45), C * rng.uniform(.18, .38), -sd * rng.uniform(0, .7)))
    ok = lambda x, y: 20 < x < C - 20 and 14 < y < C - 4
    tw = [[q for q in p if ok(*q)] for p in tw]
    for i, p in enumerate(tw):
        if len(p) > 2: cell.twig(p, 5 if i == 0 else 3, 2)
    S = np.array([q for p in tw for q in p]); ph = rng.uniform(0, 6.283, 4); P = []
    def rad(a): return C * .47 * (.8 + .13 * math.sin(3 * a + ph[0]) + .1 * math.sin(5 * a + ph[1]) + .08 * math.sin(9 * a + ph[2]))
    for _ in range(n):                                       # best of a few tries: the one furthest from the leaves already there
        best = None
        for _ in range(7):
            while True:
                x, y = rng.uniform(0, C, 2); dx, dy = x - C / 2, y - C / 2
                if math.hypot(dx, dy) < rad(math.atan2(dy, dx)): break
            d = min((math.hypot(x - a, y - b) for a, b in P), default=1e9)
            if best is None or d > best[0]: best = (d, x, y)
        P.append(best[1:])
    for i, (x, y) in enumerate(P):
        k = np.argmin(np.hypot(S[:, 0] - x, S[:, 1] - y)); a = math.atan2(x - S[k, 0], S[k, 1] - y) + rng.normal(0, .5); s = size * rng.uniform(.68, 1.15)
        fx, fy = x - math.sin(a) * s * .5, y + math.cos(a) * s * .5
        for _ in range(8):
            ex, ey = fx + math.sin(a) * s, fy - math.cos(a) * s; m = s * .42
            if m < min(fx, ex) + 8 and max(fx, ex) < C - m + 8 and 8 < min(fy, ey) and max(fy, ey) < C - 4: break
            fx += (C / 2 - fx) * .1; fy += (C / 2 - fy) * .1
        cell.twig([tuple(S[k]), (fx, fy)], 2, 2)
        cell.leaf(L[rng.integers(len(L))], fx, fy, a, s, rng.uniform(*sxr) * rng.choice([-1, 1]), .66 + .4 * i / n + rng.uniform(-.1, .1))
def pinnate(cell, L, n=9):
    """honey locust: feathery compound leaves, 7-10 pairs of small leaflets each"""
    main = curve(C / 2, C - 6, rng.uniform(-.1, .1), C * .6, rng.uniform(-.3, .3)); cell.twig(main, 8, 3)
    for j in range(n):
        q = main[int(2 + 21 * j / (n - 1))]; sd = 1 if j % 2 else -1; a = sd * rng.uniform(.5, 1.15) if j < n - 1 else 0.
        Ln = C * rng.uniform(.2, .3); p = curve(q[0], q[1], a, Ln, sd * rng.uniform(.1, .6)); 
        while not all(24 < x < C - 24 and 24 < y < C - 4 for x, y in p): Ln *= .9; a *= .9; p = curve(q[0], q[1], a, Ln, sd * .15)
        cell.twig(p, 3, 2, .6); sh = .72 + .36 * j / n
        for k in range(3, 24, 2):
            aa = math.atan2(p[k + 1][0] - p[k][0], p[k][1] - p[k + 1][1]) if k < 24 else 0
            for s2 in (-1, 1): cell.leaf(L[rng.integers(len(L))], p[k][0], p[k][1], aa + s2 * rng.uniform(1.0, 1.35), 44 * (1 - .4 * abs(k / 24 - .45)), rng.uniform(.75, 1), sh * rng.uniform(.88, 1.12))
def needles(cell, pts, length, n, spread, w, base, i0=0):
    m = np.zeros((C, C), np.uint8); shade = np.zeros((C, C), np.float32); K = len(pts) - 1
    for j in range(n):
        t = i0 + (K - i0) * rng.random(); i = min(K - 1, int(t)); f = t - i
        x = pts[i][0] * (1 - f) + pts[i + 1][0] * f; y = pts[i][1] * (1 - f) + pts[i + 1][1] * f
        a = math.atan2(pts[i + 1][0] - pts[i][0], pts[i][1] - pts[i + 1][1]) + rng.choice([-1, 1]) * abs(rng.normal(spread, .28)); l = length * rng.uniform(.7, 1.1) * rng.uniform(.75, 1)
        e = (x + math.sin(a) * l, y - math.cos(a) * l); v = base * rng.uniform(.6, 1.35)
        q = np.zeros((C, C), np.uint8) if False else None
        cv2.line(m, (int(x * 16), int(y * 16)), (int(e[0] * 16), int(e[1] * 16)), 255, w, cv2.LINE_AA, 4)
        cv2.line(shade, (int(x * 16), int(y * 16)), (int(e[0] * 16), int(e[1] * 16)), float(v), w + 1, cv2.LINE_8, 4)
    cell.over(np.repeat(shade[..., None], 3, 2) * np.array([.95, 1, 1.03], np.float32), m.astype(np.float32) / 255)
def pine(cell):
    main = curve(C / 2, C - 6, rng.uniform(-.1, .1), C * .68, rng.uniform(-.2, .2)); tw = [main]
    for i in range(4): q = main[7 + i * 4]; sd = 1 if i % 2 else -1; tw.append(curve(q[0], q[1], sd * .75, C * (.42 - .05 * i), -sd * .3))
    for p in tw: cell.twig(p, 10, 5, .5)
    for p in tw[::-1]: needles(cell, p, 175, 330, .7, 2, .75, 7); needles(cell, p, 165, 200, .45, 2, 1.2, 13)
def spruce(cell):
    main = curve(C / 2, C - 6, rng.uniform(-.06, .06), C * .86, rng.uniform(-.2, .2)); tw = [main]
    for i in range(11): q = main[2 + int(i * 1.8)]; sd = 1 if i % 2 else -1; tw.append(curve(q[0], q[1], sd * .95, C * (.4 - .024 * i), -sd * .35))
    for p in tw: cell.twig(p, 9, 5, .5)
    for p in tw[::-1]: needles(cell, p, 40, 330, .75, 5, .8); needles(cell, p, 34, 150, .5, 5, 1.2)

maple = leaves('027', 0) + leaves('010', 0); mred = [np.asarray(x) for x in leaves('028', 1, (13,))]
oak = leaves('030', 3, (3, 7)); elm = leaves('014', 0); linden = leaves('023', 1); beech = leaves('024', 0, (6, 7, 8)); birch = leaves('007', 1); small = leaves('022', 0, (0, 3)); box = leaves('002', 0)
cells = []
def add(fn): c = Cell(); fn(c); cells.append(c.out()); print(len(cells) - 1, 'coverage %.2f' % (cells[-1][1] > .5).mean())
add(lambda c: lace(c, maple, 175, 66)); add(lambda c: lace(c, mred, 205, 80))
add(lambda c: lace(c, oak, 185, 74)); add(lambda c: lace(c, oak, 175, 80))
add(lambda c: lace(c, elm, 120, 115)); add(lambda c: lace(c, beech + elm, 118, 115))
add(lambda c: lace(c, linden, 140, 76)); add(lambda c: lace(c, maple[:9], 215, 44))
add(lambda c: pinnate(c, small, 26)); add(lambda c: lace(c, birch, 95, 170))
add(pine); add(pine); add(spruce); add(spruce)
def bluespruce(c):                                          # stiff shoots, needles all round standing well off the twig, the young ends paler
    main = curve(C / 2, C - 6, .03, C * .84, .12); tw = [main]
    for i in range(7): q = main[1 + int(i * 2.7)]; sd = 1 if i % 2 else -1; tw.append(curve(q[0], q[1], sd * .95, C * (.46 - .035 * i), -sd * .3))
    for p in tw: c.twig(p, 10, 6, .5)
    for p in tw[::-1]: needles(c, p, 52, 420, .95, 5, .58); needles(c, p, 48, 260, .7, 4, .95); needles(c, p, 46, 150, .55, 4, 1.5, int(len(p) * .6))
def greenspruce(c):                                         # a hanging spray: side twigs of all lengths, forked, short needles all round, bare gaps between
    main = curve(C / 2, C - 6, rng.uniform(-.12, .12), C * .8, .35); tw = [main]
    for i in range(12):
        q = main[1 + int(i * 1.75)]; sd = 1 if rng.random() < .5 + .35 * (-1) ** i else -1; L = C * (.58 - .036 * i) * rng.uniform(.5, 1.1); t = curve(q[0], q[1], sd * rng.uniform(.6, 1.2), L, -sd * rng.uniform(0, .7)); tw.append(t)
        if L > C * .2: k = t[int(rng.uniform(8, 15))]; tw.append(curve(k[0], k[1], sd * rng.uniform(-.1, 1.5), L * rng.uniform(.3, .5), 0))
    for p in tw: c.twig(p, 8, 5, .45)
    for p in tw[::-1]:
        n = int(60 + 1.1 * math.hypot(p[-1][0] - p[0][0], p[-1][1] - p[0][1])); needles(c, p, 30, n, 1.05, 4, .55); needles(c, p, 28, n * 2 // 3, .75, 3, .85); needles(c, p, 24, n // 3, .55, 3, 1.35, int(len(p) * .6))
keep, rng = rng, np.random.default_rng(5); cells.pop(); add(bluespruce); rng = np.random.default_rng(11); last = cells.pop(); cells.pop(); add(greenspruce); cells.append(last)
rng = np.random.default_rng(23)                             # maple and oak again with leaves of their real size (10 to 16 cm on the tree) and more of them
for k, L, size, n in ((0, maple, 130, 118), (1, mred, 150, 135), (2, oak, 130, 145), (3, oak, 124, 158), (7, maple[:9], 165, 74)):
    c = Cell(); lace(c, L, size, n); cells[k] = c.out(); print(k, 'coverage %.2f' % (cells[k][1] > .5).mean())

# Twigs modelled leaf by leaf: every leaf has its own tilt (normal), its own random number (id) and some have dried brown edges.
normals = [None] * 16
def cluster(L, size, nodes, opposite=True, side=(.2, .36), tilt=.55, brown=.4):
    c, d = Cell(), Cell(); main = curve(C / 2, C - 4, rng.uniform(-.1, .1), C * .72, rng.uniform(-.35, .35)); tw = [(main, 7, 4)]; at = []
    for i in range(nodes):
        k = int(4 + 18 * i / nodes); q = main[k]; u = math.atan2(main[k + 1][0] - q[0], q[1] - main[k + 1][1])
        for sd in ((-1, 1) if opposite else ((-1) ** i,)):
            if rng.random() < .1: at.append((q, u + sd * 1.0)); continue
            p = curve(q[0], q[1], u + sd * rng.uniform(.6, 1.05), C * rng.uniform(*side) * (1 - .45 * i / nodes), -sd * rng.uniform(0, .5)); tw.append((p, 4, 2))
            for j in (11, 18, 24):
                e = p[j]; b = p[j - 1]; v = math.atan2(e[0] - b[0], b[1] - e[1])
                for s2 in (-1, 1): at.append((e, v + s2 * rng.uniform(.55, 1.15) * (1 if j < 24 else .8)))
                if j == 24: at.append((e, v + rng.normal(0, .15)))
    e = main[-1]; at += [(e, a) for a in (-.95, -.4, .1, .6, 1.1)]
    for p, w0, w1 in tw: c.twig(p, w0, w1, .5); d.twig(p, w0, w1, 1.)
    d.rgb[:] = (.5, .5, .5); order = rng.permutation(len(at))
    for o in order:
        (x, y), a = at[o]; a += rng.normal(0, .22); s = size * rng.uniform(.62, 1.08); l = L[rng.integers(len(L))].copy(); h, w = l.shape[:2]
        rx, ry = x + math.sin(a) * s, y - math.cos(a) * s
        if not (12 < rx < C - 12 and 8 < ry < C - 8): continue
        roll, pitch, idn = np.clip(rng.normal(0, tilt), -1.15, 1.15), np.clip(rng.normal(.12, tilt * .8), -1., 1.), rng.random()
        if rng.random() < brown:                             # edges dry first, unevenly
            dt = cv2.distanceTransform((l[..., 3] > .5).astype(np.uint8), cv2.DIST_L2, 5) / w; nz = cv2.resize(rng.random((9, 9)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
            m = np.clip((rng.uniform(.01, .09) * (.3 + 1.6 * nz) - dt) / .02, 0, 1)[..., None]; l[..., :3] = l[..., :3] * (1 - m) + l[..., :3] * np.array([.42, .5, .66], np.float32) * m
        lat = np.repeat(np.linspace(-1, 1, w, dtype=np.float32)[None], h, 0); cr, cp = math.cos(roll), math.cos(pitch)
        c.leaf(l, x, y, a, s * cp, cr / cp, rng.uniform(.88, 1.1)) if cp > .3 else None
        sn = np.clip(math.sin(roll) + .3 * np.clip(lat * 3, -1, 1), -1, 1); U = np.array([math.sin(a), -math.cos(a)]); T = np.array([math.cos(a), math.sin(a)]); sp = math.sin(pitch)
        nx, ny = T[0] * sn + U[0] * sp, T[1] * sn + U[1] * sp; f = np.maximum(1, np.hypot(nx, ny) / .96); nx, ny = nx / f, ny / f
        N = np.dstack([np.full_like(nx, idn), .5 - ny * .5, nx * .5 + .5, l[..., 3]]).astype(np.float32)   # b, g, r = id, up, right
        keepa = d.a.copy(); d.leaf_flat(N, x, y, a, s * cp, cr / cp) if cp > .3 else None
    q = d.out(); return c.out(), q[0]
def leaf_flat(s, L, x, y, ang, size, sx=1.):
    g = cv2.GaussianBlur; cv2.GaussianBlur = lambda a, k, r: np.zeros_like(a)                # the same placing, without the shade of the leaf above
    try: s.leaf(L, x, y, ang, size, sx)
    finally: cv2.GaussianBlur = g
Cell.leaf_flat = leaf_flat
rng = np.random.default_rng(41)
for k, a in ((0, (maple, 205, 5)), (1, (maple + mred[:4], 190, 6))): cells[k], normals[k] = cluster(*a); print(k, 'twig coverage %.2f' % (cells[k][1] > .5).mean())
rng = keep
def boxwood(c):
    for i in range(15):
        x = C / 2 + rng.normal(0, 60); c.leaf(box[rng.integers(6)], x, C - 10 - i * 34 * (i > 4), rng.normal(0, .55), rng.uniform(300, 430), rng.uniform(.7, 1), .7 + .035 * i)
add(boxwood)
def singles(c):
    for k, L in enumerate((maple[5], oak[8], elm[2], birch[2])):
        h, w = L.shape[:2]; s = 440 * min(1, h / max(h, w)); c.leaf(L, 256 + 512 * (k % 2), 490 + 512 * (k // 2), 0, min(s, 440 * h / w))
add(singles)
n = C // 2; atlas = np.zeros((n * 4, n * 8, 3), np.float32)
for k, (c, a) in enumerate(cells):
    y, x = k // 4 * n, k % 4 * n; atlas[y:y + n, x:x + n] = enc(np.clip(c * .4, 0, 1)); atlas[y:y + n, 4 * n + x:4 * n + x + n] = a[..., None]
im = (np.clip(atlas, 0, 1) * 255 + .5).astype(np.uint8)
nm = np.full((n * 4, n * 4, 3), .5, np.float32)
for k, a in enumerate(normals):
    if a is not None: nm[k // 4 * n:(k // 4 + 1) * n, k % 4 * n:(k % 4 + 1) * n] = np.clip(a, 0, 1)
nm = (nm * 255 + .5).astype(np.uint8); cv2.imwrite(f'{OUT}/sprays_n.webp', nm, [cv2.IMWRITE_WEBP_QUALITY, 90]); cv2.imwrite(f'{OUT}/512/sprays_n.webp', cv2.resize(nm, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 88])
cv2.imwrite(f'{OUT}/sprays.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 88])
cv2.imwrite(f'{OUT}/512/sprays.webp', cv2.resize(im, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 86])

# ---- fallen leaves: a tile of 2.6 m, colour left; right = each leaf's rank (0.2..1), so a shader can thin them out leaf by leaf
S = 1024; flat = (maple + mred) * 2 + oak * 2 + elm * 2 + beech + birch * 2 + linden
rgb = np.ones((S, S, 3), np.float32) * .8; al = np.zeros((S, S), np.float32); shadow = np.ones((S, S), np.float32)
order = rng.permutation(np.linspace(0, 1, 1150))
for i, rk in enumerate(np.sort(order)):                      # low ranks first, so the last ones to go lie on top
    L = flat[rng.integers(len(flat))]; h, w = L.shape[:2]; k = rng.uniform(34, 54) / max(h * .8, w); a = rng.uniform(0, 6.283); sx = rng.uniform(.55, 1)
    px = 72; ca, sa = math.cos(a), math.sin(a); M = np.array([[k * sx * ca, -k * sa, 0], [k * sx * sa, k * ca, 0]]); M[:, 2] = np.array([px / 2, px / 2]) - M[:, :2] @ np.array([w / 2, h / 2])
    pre = max(1, int(1 / k / 1.5)); W = cv2.warpAffine(cv2.blur(np.dstack([L[..., :3] * L[..., 3:], L[..., 3]]), (pre, pre)), M, (px, px)); m = W[..., 3]; c = W[..., :3] / np.maximum(m, 1e-3)[..., None]
    curl = 1 + .28 * np.clip(((np.mgrid[0:px, 0:px][0] - 36) * math.cos(a * 2) + (np.mgrid[0:px, 0:px][1] - 36) * math.sin(a * 2)) / 22, -1, 1)
    c = c * curl[..., None] * rng.uniform(.6, 1.2) * rng.normal(1, .07, 3); x, y = rng.integers(0, S, 2); iy = (np.arange(px) + y) % S; ix = (np.arange(px) + x) % S; g = np.ix_(iy, ix)
    dk = 1 - .5 * np.roll(cv2.GaussianBlur(m, (0, 0), 2.5), (2, 2), (0, 1)); rgb[g] *= dk[..., None]
    m = (m > .5).astype(np.float32); rgb[g] = np.where(m[..., None] > 0, c, rgb[g]); al[g] = np.where(m > 0, .2 + .8 * rk, al[g])
print('litter coverage %.2f' % (al > 0).mean())
im = (np.clip(np.hstack([enc(np.clip(rgb * .4, 0, 1)), np.repeat(al[..., None], 3, 2)]), 0, 1) * 255 + .5).astype(np.uint8)
cv2.imwrite(f'{OUT}/litter.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 90]); cv2.imwrite(f'{OUT}/512/litter.webp', cv2.resize(im, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 88])
