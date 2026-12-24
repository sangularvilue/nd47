"""Builds assets/planting/plants.webp: a 4x4 atlas of sprigs, flowers and leaves (left half colour, right half coverage),
and mulch.webp (colour | normal xy + roughness, side by side).

Usage: python atlas.py LEAFSETS FOLIAGE MULCH OUT
LEAFSETS  unpacked ambientCG LeafSet folders (CC0) named 002, 014, 022, 024, 026, 028
FOLIAGE   unpacked ambientCG Foliage001 and Foliage002 (CC0), grass blades and seed heads
MULCH     Poly Haven yellow_flower_mulch maps (CC0), 1k
Leaves and seed heads are scans; needles, petals, florets, hosta and creeper leaves are generated.
"""
import cv2, numpy as np, glob, sys, math
LS, FO, MU, OUT = sys.argv[1:5]
C = 1024
rng = np.random.default_rng(47)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
def hexc(h): h = h.lstrip('#'); return lin(np.array([int(h[i:i + 2], 16) for i in (4, 2, 0)], np.float32) / 255).astype(np.float32)   # BGR, linear

def cut(folder, turn=0, skip=(), minA=8000, gap=1):
    """every separate leaf of a scan sheet as linear BGRA, foot down"""
    p = glob.glob(f'{folder}/*_Color.jpg')[0]; c = cv2.imread(p); a = cv2.imread(p.replace('Color', 'Opacity'), 0)
    n, l, st, _ = cv2.connectedComponentsWithStats((cv2.dilate(a, np.ones((gap, gap))) > 110).astype(np.uint8), connectivity=8); out = []
    for k in range(1, n):
        x, y, w, h, ar = st[k]
        if ar < minA or w > h * 30 or h > w * 60: continue
        m = cv2.dilate((l == k).astype(np.uint8), np.ones((5, 5))); s = np.s_[max(0, y - 4):y + h + 4, max(0, x - 4):x + w + 4]
        out.append(((round((y + h / 2) / 200), x), np.dstack([lin(c[s].astype(np.float32) / 255), (a * m)[s].astype(np.float32) / 255])))
    out.sort(key=lambda o: o[0]); return [np.rot90(o[1], turn).copy() for k, o in enumerate(out) if k not in skip]
def neutral(L, keep=.35):
    w = L[..., 3] > .8; d = L[..., :3] / L[w][:, :3].mean(0); g = (d @ np.array([.07, .72, .21]))[..., None]
    return np.dstack([np.clip(g + (d - g) * keep, .2, 1.8), L[..., 3]]).astype(np.float32)
def noise(n, s, seed=None):
    r = np.random.default_rng(seed) if seed is not None else rng; q = r.random((max(2, n // s) + 2,) * 2).astype(np.float32); return cv2.resize(q, (n, n), interpolation=cv2.INTER_CUBIC)

class Cell:
    def __init__(s): s.rgb = np.zeros((C, C, 3), np.float32); s.a = np.zeros((C, C), np.float32)
    def over(s, rgb, a): s.rgb = rgb * a[..., None] + s.rgb * (1 - a[..., None]); s.a = a + s.a * (1 - a)
    def leaf(s, L, x, y, ang, size, sx=1., col=1., sh=.5, foot=None):
        """foot at x, y; ang 0 = up; size = length in px; col = multiplier"""
        h, w = L.shape[:2]; k = size / h; ft = w / 2 if foot is None else foot; ca, sa = math.cos(ang), math.sin(ang)
        M = np.array([[k * sx * ca, -k * sa, 0], [k * sx * sa, k * ca, 0]], np.float64); M[:, 2] = np.array([x, y]) - M[:, :2] @ np.array([ft, h - 3])
        q = M @ np.array([[0, w, 0, w], [0, 0, h, h], [1, 1, 1, 1]]); x0, y0 = (max(0, int(v) - 28) for v in q.min(1)); x1, y1 = (min(C, int(v) + 30) for v in q.max(1))
        if x1 <= x0 or y1 <= y0: return
        M[:, 2] -= (x0, y0); z = np.s_[y0:y1, x0:x1]
        pre = max(1, int(1 / k / 1.5)); P = np.dstack([L[..., :3] * L[..., 3:], L[..., 3]]); P = cv2.blur(P, (pre, pre)) if pre > 1 else P
        W = cv2.warpAffine(P.astype(np.float32), M, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR); a = W[..., 3]; rgb = W[..., :3] / np.maximum(a, 1e-3)[..., None]
        if sh: s.rgb[z] *= (1 - cv2.GaussianBlur(np.roll(a, (9, 5), (0, 1)), (0, 0), 8) * sh)[..., None]
        a = np.clip(a, 0, 1); s.rgb[z] = rgb * np.asarray(col, np.float32) * a[..., None] + s.rgb[z] * (1 - a[..., None]); s.a[z] = a + s.a[z] * (1 - a)
    def twig(s, p, w0, w1, col):
        m = np.zeros((C, C), np.uint8); n = len(p) - 1
        for i in range(n): cv2.line(m, tuple(int(q * 16) for q in p[i]), tuple(int(q * 16) for q in p[i + 1]), 255, max(1, round(w0 + (w1 - w0) * i / n)), cv2.LINE_AA, 4)
        s.over(np.full((C, C, 3), 1, np.float32) * col, m.astype(np.float32) / 255)
    def out(s):
        n = C // 2; a = cv2.resize(s.a, (n, n), interpolation=cv2.INTER_AREA); p = cv2.resize(s.rgb * s.a[..., None], (n, n), interpolation=cv2.INTER_AREA) / np.maximum(a, 1e-4)[..., None]
        m = a > .3; q = np.where(m[..., None], p, 0).astype(np.float32); w = m.astype(np.float32); res = np.where(m[..., None], p, 0)
        for r in (2, 4, 8, 16, 32, 64):
            bw = cv2.GaussianBlur(w, (0, 0), r); b = cv2.GaussianBlur(q, (0, 0), r) / np.maximum(bw, 1e-5)[..., None]; need = (~m) & (bw > .004); res[need] = b[need]; m = m | need
        res[~m] = q[w > 0].mean(0); return res, a
def curve(x0, y0, ang, L, bend, n=24):
    p = [(x0, y0)]; a = ang
    for i in range(n): a += bend / n; p.append((p[-1][0] + math.sin(a) * L / n, p[-1][1] - math.cos(a) * L / n))
    return p
def at(p, t): i = min(len(p) - 2, int(t * (len(p) - 1))); return p[i], math.atan2(p[i + 1][0] - p[i][0], p[i][1] - p[i + 1][1])

# ---- generated leaves (foot at the bottom centre) ----
def needle(tip):
    h, w = 220, 30; y, x = np.mgrid[0:h, 0:w].astype(np.float32); u = (x - (w - 1) / 2) / (w / 2 - 2); t = 1 - y / h
    ww = np.clip(np.minimum(t / .07, 1) * np.clip((1 - t) / .22, 0, 1) ** .55, 0, 1); a = np.clip((ww - np.abs(u)) * 8, 0, 1)
    mid = 1 + .28 * np.exp(-(u / .16) ** 2) - .25 * np.exp(-((np.abs(u) - .55) / .3) ** 2); return np.dstack([tip[None, None] * (mid * (.8 + .35 * t))[..., None], a])
def blade(n, wf, col, vein, spots=0, teeth=0, seed=0):
    """leaf from a half-width profile wf(t) with parallel-arching veins"""
    h, w = n, int(n * .86); y, x = np.mgrid[0:h, 0:w].astype(np.float32); t = np.clip(1 - y / h, 0, 1); u = (x - w / 2) / (w / 2)
    W = wf(t) * (1 + teeth * np.abs(((t * 26) % 1) - .5)); r = np.abs(u) / np.maximum(W, 1e-3); a = np.clip((1 - r) * W * w / 5, 0, 1)
    v = .5 + .5 * np.cos(np.clip(r, 0, 1) * vein * math.pi * 2); rel = 1 - .17 * v ** 3 + .1 * np.clip(u / np.maximum(W, .05), -1, 1)
    c = col[None, None] * rel[..., None]; c = c * (.85 + .35 * cv2.resize(noise(256, 40, seed), (w, h)))[..., None]
    edge = np.clip((r - .72 + .5 * (cv2.resize(noise(256, 24, seed + 1), (w, h)) - .5)) * 4, 0, 1) * spots; c = c * (1 - edge[..., None]) + hexc('7a4a22') * edge[..., None]
    mid = np.exp(-(u / .035) ** 2)[..., None] * .5 * (t < .9)[..., None]; return np.dstack([c * (1 + mid), a]).astype(np.float32)
def creeper(col, seed, n=420):
    """Boston ivy: three broad toothed lobes, sunken pale veins, gloss kept for the shader"""
    r = np.random.default_rng(seed); pts = []
    lobes = [(-.88, .9, .5), (0., .92, .52), (.88, .9, .5)]
    for th in np.linspace(-2.75, 2.75, 420):
        R = .5 + .06 * math.cos(th)
        for a0, L, w in lobes: R = max(R, L * max(0, 1 - .9 * abs((th - a0) / (w * 1.3)) ** 1.5))
        pts.append((th, R * (1 + .045 * (1 - 2 * abs(((th * 9.5) % 1) - .35)))))
    s = n * .5; O = (n / 2, n * .72); P = np.array([[O[0] + math.sin(t) * q * s * 1.12, O[1] - math.cos(t) * q * s * 1.3] for t, q in pts]); P = np.vstack([P, [O[0], O[1] - 4]])
    m = np.zeros((n, n), np.uint8); cv2.fillPoly(m, [np.round(P * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); c = np.ones((n, n, 3), np.float32) * col
    nz = noise(n, 60, seed) * .6 + noise(n, 22, seed + 9) * .4; c *= (.72 + .55 * nz)[..., None]; v = np.zeros((n, n), np.uint8)
    for a0, L, w in lobes:
        p = curve(O[0], O[1], a0 * .8, L * s * 1.18, a0 * .15); cv2.polylines(v, [np.round(np.array(p) * 16).astype(np.int32)], False, 255, 4, cv2.LINE_AA, 4)
        for k in range(3, 21, 4):
            for sd in (-1, 1): q, a = at(p, k / 24); e = np.array(curve(q[0], q[1], a + sd * .85, s * .34 * (1 - k / 30), -sd * .3)); cv2.polylines(v, [np.round(e * 16).astype(np.int32)], False, 200, 2, cv2.LINE_AA, 4)
    v = v.astype(np.float32) / 255; g = cv2.GaussianBlur(v, (0, 0), 7); c = c * (1 + .3 * (.35 - g))[..., None] * (1 - .55 * v[..., None]) + v[..., None] * .55 * (col * 1.2 + hexc('8a7a3a') * .35)
    # petiole
    pet = np.zeros((n, n), np.uint8); cv2.line(pet, (n // 2, int(O[1])), (n // 2, n - 2), 255, 5, cv2.LINE_AA); pt = pet.astype(np.float32) / 255 * (m == 0); c = np.where(pt[..., None] > 0, hexc('8a3a2a'), c); return np.dstack([c, np.maximum(m / 255., pt)]).astype(np.float32)

box = cut(f'{LS}/002'); elm = [neutral(x) for x in cut(f'{LS}/014')]; ob = [neutral(x) for x in cut(f'{LS}/022', 0, (0, 3))]; big = [neutral(x) for x in cut(f'{LS}/024', 0, (6, 7, 8))]; mum = [neutral(x) for x in cut(f'{LS}/026', 1)]; mred = cut(f'{LS}/028', 1, (13,))
grass = [x for x in cut(f'{FO}/Foliage001', 0, (), 3000)]; seed = [x for x in cut(f'{FO}/Foliage002', 0, (), 2500, 5)]
print('scans', [len(x) for x in (box, elm, ob, big, mum, mred, grass, seed)])
cells = []
def add(fn): global rng; rng = np.random.default_rng(147 + len(cells)); c = Cell(); fn(c); cells.append(c.out()); print(len(cells) - 1, fn.__name__, 'coverage %.2f' % (cells[-1][1] > .5).mean())

def yew(c):
    old, new = needle(hexc('2f4a26')), needle(hexc('526c36')); main = curve(C / 2, C - 6, rng.uniform(-.08, .08), C * .84, rng.uniform(-.3, .3)); tw = [(main, 1., .1)]
    for i in range(11): q, a = at(main, .08 + .07 * i); sd = 1 if i % 2 else -1; tw.append((curve(q[0], q[1], a + sd * rng.uniform(.7, 1.05), C * (.46 - .026 * i) * rng.uniform(.85, 1.1), -sd * rng.uniform(.2, .6)), .75, .0))
    for p, w, i0 in [tw[k] for k in rng.permutation(range(1, len(tw)))] + tw[:1]:
        c.twig(p, 9 * w, 5 * w, hexc('4d5a2c')); n = int(25 * w + 6); d = rng.uniform(.62, 1.2)
        for j in range(n):
            t = i0 + (1 - i0) * j / n; q, a = at(p, t); f = np.clip((t - .62) / .38, 0, 1)
            for sd in (-1, 1): c.leaf(new if rng.random() < f * .5 else old, q[0], q[1], a + sd * (1.02 - .55 * t ** 3 + rng.normal(0, .12)), 66 * (.72 + .5 * math.sin(math.pi * min(t + .2, 1))) * rng.uniform(.85, 1.1), rng.uniform(.8, 1.15), d * (.55 + .5 * t) * rng.uniform(.75, 1.25), .32)
        q, a = at(p, .999); [c.leaf(new, q[0], q[1], a + e, 46, 1, d, .2) for e in (-.35, .3, 0)]
add(yew); add(yew)
def boxw(c): # five or six shoots with room between them: leaves big enough to be read a few steps away, and the wood showing at the foot
    todo = [(C / 2 + rng.normal(0, 26), C - 8 - 120 * rng.random(), a + rng.normal(0, .12), s * rng.uniform(.9, 1.1)) for a, s in ((-1., 470), (.95, 480), (-.62, 600), (.6, 590), (-.25, 720), (.22, 700), (-.45, 470), (.02, 800), (.12, 480))]
    for x, y, a, s in todo: c.twig(curve(C / 2, C - 4, a, s * .5, .1), 9, 4, hexc('6a563c'))
    for i, (x, y, a, s) in enumerate(todo):
        L = box[rng.integers(len(box))].copy(); g = .36 + .085 * i; q = L[..., :3].mean(2); L[..., :3] *= (np.clip(q / q[L[..., 3] > .5].mean(), .25, 2.2) ** .85)[..., None] # leaf set off from leaf, front shoots from those behind: seen small, a spray must not melt into one big leaf
        c.leaf(L, x, y, a, s, rng.uniform(.95, 1.25) * rng.choice([-1, 1]), np.array([.62, .9, .84], np.float32) * g, .85)
add(boxw); add(boxw)
RED = [hexc(h) for h in ('a62228', 'b42c34', '961a24', 'c0443a', '801622', 'ae3440', 'ab3e2c', 'b8583e')]
def bush(c):
    main = curve(C / 2, C - 6, rng.uniform(-.1, .1), C * .72, rng.uniform(-.3, .3)); tw = [(main, 1.)]
    for i in range(8): q, a = at(main, .12 + .1 * i); sd = 1 if i % 2 else -1; tw.append((curve(q[0], q[1], a + sd * rng.uniform(.6, .95), C * (.46 - .03 * i), -sd * rng.uniform(.1, .5)), .7))
    for p, w in tw: c.twig(p, 9 * w, 3, hexc('5a4a34')); 
    todo = []
    for p, w in tw:
        for j in range(int(10 * w) + 2):
            t = .15 + .85 * j / (int(10 * w) + 2); q, a = at(p, t); todo += [(q, a + sd * (.75 + rng.normal(0, .3)), 1.) for sd in (-1, 1)]
        q, a = at(p, .999); todo.append((q, a, 1.))
    rng.shuffle(todo)
    for i, (q, a, _) in enumerate(todo):
        col = RED[rng.integers(len(RED))]
        if rng.random() < .05: col = hexc('8a7a34')
        for _ in range(8):
            if 40 < q[0] + math.sin(a) * 170 < C - 40 and 24 < q[1] - math.cos(a) * 170 < C - 20: break
            a *= .8
        c.leaf(elm[rng.integers(len(elm))], q[0], q[1], a, 165 * rng.uniform(.8, 1.15), rng.uniform(.5, .85), col * rng.uniform(.8, 1.25) * (.7 + .4 * i / len(todo)), .4)
add(bush); add(bush)
def hydleaf(c):
    main = curve(C / 2, C - 4, 0, C * .5, .15); c.twig(main, 16, 9, hexc('8a6a44')); todo = []
    for i, t in enumerate((.25, .25, .6, .6, .92, .92, .97)): q, a = at(main, t); sd = 1 if i % 2 else -1; todo.append((q, a + (sd * rng.uniform(.85, 1.35) if i < 6 else .1), 430 - 25 * i))
    for i, (q, a, s) in enumerate(todo): c.leaf(big[rng.integers(len(big))], q[0], q[1], a, s, rng.uniform(.68, .9), [hexc(h) for h in ('7a7a30', '8f8434', '6a7230', 'a08a3a', '75702c', '9a7038', '86803a')][i] * rng.uniform(.9, 1.1), .5)
add(hydleaf)
def panicle(c):
    c.twig(curve(C / 2, C - 2, 0, C * .5, .05), 13, 7, hexc('7a5a3a')); cols = [hexc(h) for h in ('c9ab86', 'b98f72', 'd8c3a0', 'a87a60', 'c79a88', 'bfa37a')]; todo = []
    for _ in range(420): t = rng.random() ** .8; r = .36 * math.sin(math.pi * min(1, .16 + .86 * t)) ** .7 + .03; u = rng.uniform(-1, 1); todo.append((C / 2 + u * r * C * .92, C * .84 - t * C * .74, 1 - abs(u), t))
    todo.sort(key=lambda q: q[2])
    for x, y, d, t in todo:                                   # florets: four papery sepals each
        a0 = rng.uniform(0, 1.57); s = rng.uniform(42, 62) * (1.1 - .4 * t); col = cols[rng.integers(len(cols))] * (.62 + .5 * d) * rng.uniform(.85, 1.15)
        for k in range(4): a = a0 + k * 1.571; c.leaf(SEP, x, y, a, s, rng.uniform(.7, 1.), col * rng.uniform(.85, 1.1), .16)
        cv2.circle(c.rgb, (int(x), int(y)), 4, tuple(float(v) for v in hexc('6a4a30')), -1)
def bump(n, prof, vn=5):                                      # neutral petal
    y, x = np.mgrid[0:n, 0:n].astype(np.float32); t = 1 - y / n; u = (x - n / 2) / (n / 2); W = prof(t); a = np.clip((W - np.abs(u)) * n / 5, 0, 1); r = np.abs(u) / np.maximum(W, .02)
    g = (.72 + .34 * t) * (1 - .1 * (.5 + .5 * np.cos(u * vn * 6))) * (1 - .18 * r ** 2); return np.dstack([np.repeat(g[..., None], 3, 2), a]).astype(np.float32)
SEP = bump(160, lambda t: .86 * np.sin(np.clip(t, 0, 1) * math.pi * .93 + .1) ** .6); RAY = bump(160, lambda t: .34 * np.clip(np.minimum(t * 5, 1) * np.clip((1 - t) * 6, 0, 1) ** .5, 0, 1), 3)
PANS = bump(200, lambda t: .98 * np.sin(np.clip(t, 0, 1) * math.pi * .86 + .32) ** .62, 7)
add(panicle)
def mums(c):                                                  # four heads: two double ones, one opening, one with its eye showing; neutral, the plant colours them
    for k in range(4):
        cx, cy = 256 + 512 * (k % 2), 256 + 512 * (k // 2); rings = [8, 9, 9, 8, 6][:5 if k != 3 else 3]; R = 236
        for i, _ in enumerate(rings):
            r = R * (1 - i / 6.2) if k != 2 else R * .8 * (1 - i / 7); n = 25 - i * 3
            for j in range(n): a = j / n * 6.283 + i * .37 + rng.normal(0, .05); c.leaf(RAY, cx + math.sin(a) * 14, cy - math.cos(a) * 14, a, r * rng.uniform(.9, 1.03), rng.uniform(.9, 1.25) * (1 if k != 2 else .9), (.62 + .085 * i + rng.uniform(-.05, .05)) * np.array([.93, .97, 1.]), .28)
        if k == 3:
            for _ in range(130): a = rng.uniform(0, 6.283); r = 46 * rng.random() ** .5; cv2.circle(c.rgb, (int(cx + math.cos(a) * r), int(cy + math.sin(a) * r)), int(rng.integers(4, 8)), tuple(float(v) for v in hexc('d8a020') * rng.uniform(.6, 1.3)), -1)
        else:
            y, x = np.mgrid[0:C, 0:C]; d = np.hypot(x - cx, y - cy); c.rgb *= (1 - .3 * np.exp(-(d / 40) ** 2))[..., None]
add(mums)
def pansy(c):
    sets = [('3a3fa8', '2b2f86', '4b52b8'), ('4a3a9c', '34287c', '5a4cae'), ('e8c22a', 'd8a81e', 'f0d040'), ('2f3a98', '252c78', '3f4aac')]
    for k, s in enumerate(sets):
        cx, cy = 256 + 512 * (k % 2), 262 + 512 * (k // 2); cc = [hexc(h) for h in s]
        for a, r, q in ((-.55, 225, 1), (.55, 225, 1), (-1.75, 205, 0), (1.75, 205, 0), (3.14, 215, 2)): c.leaf(PANS, cx, cy, a, r, 1.05 if q < 2 else 1.25, cc[q] * rng.uniform(.95, 1.05), .4)
        y, x = np.mgrid[0:C, 0:C].astype(np.float32); d = np.hypot((x - cx) * .9, y - cy - 34); th = np.arctan2(y - cy, x - cx); f = np.clip((74 + 16 * np.cos(th * 11) - d) / 18, 0, 1) * (y > cy - 34) * (d < 200); c.rgb = c.rgb * (1 - .88 * f[..., None]) + hexc('14102a') * .88 * f[..., None]
        e = np.clip((24 - np.hypot(x - cx, y - cy - 8)) / 6, 0, 1)[..., None]; c.rgb = c.rgb * (1 - e) + hexc('f0c020') * e
add(pansy)
def mumleaf(c):
    main = curve(C / 2, C - 6, 0, C * .6, .2); c.twig(main, 10, 5, hexc('5a6a3a')); 
    for i in range(17): q, a = at(main, .05 + .055 * i); sd = 1 if i % 2 else -1; c.leaf(mum[rng.integers(len(mum))], q[0], q[1], a + sd * (1.15 - .05 * i) + rng.normal(0, .15), 370 * rng.uniform(.75, 1), rng.uniform(.8, 1.2), hexc('4a6634') * rng.uniform(.7, 1.3), .5)
add(mumleaf)
def blades(c):                                                # eight upright strips of 128 px
    for k in range(8):
        L = grass[k % len(grass)]; h, w = L.shape[:2]; W = 104 / w; M = np.array([[W, 0, 128 * k + 12], [0, (C - 6) / h, 3]], np.float64); q = cv2.warpAffine(np.dstack([L[..., :3] * L[..., 3:], L[..., 3]]).astype(np.float32), M, (C, C)); a = q[..., 3]
        c.over(q[..., :3] / np.maximum(a, 1e-3)[..., None], np.clip(a, 0, 1))
add(blades)
def plumes(c):
    for k in range(4):
        L = seed[k % len(seed)]; h, w = L.shape[:2]; L = L[:int(h * .93)]; h = L.shape[0]; W = min(230 / w, .95 * (C - 6) / h * 1.6); M = np.array([[W, 0, 256 * k + 128 - w * W / 2], [0, (C - 6) / h, 3]], np.float64); q = cv2.warpAffine(np.dstack([L[..., :3] * L[..., 3:], L[..., 3]]).astype(np.float32), M, (C, C)); a = np.clip(q[..., 3] * 1.3, 0, 1); c.over(q[..., :3] / np.maximum(q[..., 3], 1e-3)[..., None], a)
add(plumes)
IVY = [creeper(hexc(h), 30 + i) for i, h in enumerate(('36432a', '434d2c', '5a2427', '481b21', '6b2b29', '6e452d', '8f5630', '525331'))]; PI = [.22, .16, .2, .16, .1, .07, .04, .05]
def ivy(c):                                                   # a mat of small leaves, about 0.8 m across: three layers, tips hanging, the edge broken into fingers
    lobes = [(rng.uniform(.3, .7), rng.uniform(.26, .74), rng.uniform(.12, .2)) for _ in range(7)] + [(rng.uniform(.12, .88), rng.uniform(.1, .9), rng.uniform(.05, .09)) for _ in range(9)]; pts = []
    while len(pts) < 235:
        x, y = rng.uniform(.07, .93, 2); k = max(1 - math.hypot(x - u, y - v) / r for u, v, r in lobes)
        if k > 0 and rng.random() < .35 + k: pts.append((x, y, k))
    for u, v, r in lobes[7:]: c.twig(curve(C * .5, C * .5, math.atan2(u - .5, .5 - v) + rng.uniform(-.2, .2), C * math.hypot(u - .5, v - .5), rng.uniform(-.5, .5)), 5, 3, hexc('3d2a20'))
    for i, (x, y, k) in enumerate(pts):
        t = i / len(pts); s = rng.uniform(96, 168); q = rng.choice(8, p=PI); c.leaf(IVY[q], x * C, max(12, y * C - s * .5), math.pi + rng.normal(0, .5), s, rng.uniform(.75, 1.) * rng.choice([-1, 1]), (.42 + .62 * t) * rng.uniform(.8, 1.2), .6)
add(ivy)
def ivy1(c):                                                  # two single leaves, two runners with leaves getting smaller to the tip
    for k, i in enumerate((2, 0)): c.leaf(IVY[i], 256 + 512 * k, 496, 0, 480, 1, 1, 0)
    for k in range(2):
        p = curve(256 + 512 * k, 1018, rng.uniform(-.12, .12), 440, rng.uniform(-.45, .45)); c.twig(p, 5, 2, hexc('4a2f24'))
        for i in range(13): t = i / 12; q, a = at(p, .06 + .93 * t); sd = 1 if i % 2 else -1; c.leaf(IVY[rng.choice(8, p=PI)], q[0], q[1], a + sd * rng.uniform(.7, 1.35) * (1 - .8 * (i == 12)), 150 - 88 * t, rng.uniform(.8, 1.), rng.uniform(.75, 1.15), .4)
add(ivy1)
def misc(c):
    wf = lambda t: .8 * np.clip(np.sin(np.clip((t - .16) / .84, 0, 1) ** .62 * math.pi), 0, 1) ** .72 + .035 * (t < .3)
    c.leaf(blade(480, wf, hexc('c09534'), 8, 1.05, 0, 5), 256, 500, 0, 484, 1, 1, 0); c.leaf(blade(480, wf, hexc('8f913a'), 8, .55, 0, 8), 768, 500, 0, 484, 1, 1, 0)
    for i in range(14): a = i * 2.4; r = 225 * (1 - .035 * i); c.leaf(ob[rng.integers(len(ob))], 256 + math.sin(a) * 8, 768 - math.cos(a) * 8, a, r, rng.uniform(1., 1.25), hexc('3f5c2c') * (.62 + .055 * i), .5)
    m = mred[7]; h, w = m.shape[:2]; c.leaf(m, 768, 1010, 0, 480, 1, 1, 0)
add(misc)
n = C // 2; atlas = np.zeros((n * 4, n * 8, 3), np.float32)
for k, (c, a) in enumerate(cells): y, x = k // 4 * n, k % 4 * n; atlas[y:y + n, x:x + n] = enc(np.clip(c, 0, 1)); atlas[y:y + n, 4 * n + x:4 * n + x + n] = a[..., None]
im = (np.clip(atlas, 0, 1) * 255 + .5).astype(np.uint8); WQ = cv2.IMWRITE_WEBP_QUALITY
cv2.imwrite(f'{OUT}/plants.webp', im, [WQ, 90]); cv2.imwrite(f'{OUT}/512/plants.webp', cv2.resize(im, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), [WQ, 86])
# ---- mulch: hardwood bark, red-brown, damp; the scan's fallen petals are taken back to bark colour
r = lambda k: cv2.imread(f'{MU}/yellow_flower_mulch_{k}.jpg')
d, nr, rg, ao = lin(r('diff').astype(np.float32) / 255), r('nor_gl'), r('rough'), r('ao').astype(np.float32) / 255
L = (d @ np.array([.07, .72, .21]))[..., None]; L = L / L.mean(); d = np.clip(L ** 1.25, 0, 3.2) * (hexc('54382a') * .8 + .2 * d) * (.45 + .55 * ao)
im = np.hstack([(enc(np.clip(d, 0, 1)) * 255).astype(np.uint8), np.dstack([rg[..., 0], nr[..., 1], nr[..., 2]])])
cv2.imwrite(f'{OUT}/mulch.webp', im, [WQ, 86]); cv2.imwrite(f'{OUT}/512/mulch.webp', cv2.resize(im, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA), [WQ, 84])
