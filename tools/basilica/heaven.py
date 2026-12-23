"""Cut painted figures out of the source pictures, paint clouds, and lay out the rear chapel's ceiling: a cross borne by angels in golden
light, ringed by groups on clouds. The arrangement is our own; the figures come from the CC0 paintings credited in README.md."""
import numpy as np, cv2

rng = np.random.default_rng(11)
W = np.array([0.11, 0.59, 0.30], np.float32)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def noise(h, w, cell, octaves=5, seed=1):
    r = np.random.default_rng(seed); out = np.zeros((h, w), np.float32); amp, tot = 1.0, 0.0
    for _ in range(octaves):
        g = r.random((max(2, int(h / cell) + 3), max(2, int(w / cell) + 3))).astype(np.float32)
        out += cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC) * amp; tot += amp; amp *= 0.55; cell = max(2, cell / 2)
    return out / tot

def cut(im, pts, H, gamma=0.68, sat=1.15, lift=0.03, core=0.13, slack=0.02, nimbus=None):
    """im: picture, pts: rough outline in fractions of the picture -> (colour float 0..1, alpha 0..1), H pixels high"""
    h, w = im.shape[:2]; q = np.array(pts, np.float32) * [w, h]; lo, hi = q.min(0), q.max(0); pad = 0.06 * (hi - lo).max(); lo, hi = lo - pad, hi + pad
    f = H / (hi[1] - lo[1]); w2 = int((hi[0] - lo[0]) * f); A = np.float32([[f, 0, -lo[0] * f], [0, f, -lo[1] * f]])
    src = cv2.GaussianBlur(im, (0, 0), 0.4 / f) if f < 0.8 else im; t = cv2.warpAffine(src, A, (w2, H), borderMode=cv2.BORDER_REPLICATE)
    p = np.zeros((H, w2), np.uint8); cv2.fillPoly(p, [((q - lo) * f).astype(np.int32)], 1); k = lambda s: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(H * s) | 1,) * 2)
    m = np.full(p.shape, cv2.GC_BGD, np.uint8); m[cv2.dilate(p, k(slack * 2)) > 0] = cv2.GC_PR_BGD; m[p > 0] = cv2.GC_PR_FGD; m[cv2.erode(p, k(core)) > 0] = cv2.GC_FGD
    big = cv2.createCLAHE(2.0, (8, 8)); lab = cv2.cvtColor(t, cv2.COLOR_BGR2LAB); lab[..., 0] = big.apply(lab[..., 0])
    cv2.grabCut(cv2.cvtColor(lab, cv2.COLOR_LAB2BGR), m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    a = np.isin(m, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8); a = cv2.morphologyEx(a, cv2.MORPH_OPEN, k(0.012)); a = cv2.morphologyEx(a, cv2.MORPH_CLOSE, k(0.035))
    n, lb, st, _ = cv2.connectedComponentsWithStats(a); a = (lb == 1 + np.argmax(st[1:, 4])).astype(np.uint8) if n > 1 else a
    inv = 1 - a; n, lb, st, _ = cv2.connectedComponentsWithStats(inv)
    for j in range(1, n):
        if st[j, 4] < 0.004 * a.size: a[lb == j] = 1
    a = cv2.erode(a, k(0.006)); a = np.clip(cv2.GaussianBlur(a.astype(np.float32), (0, 0), max(0.8, H / 330)) * 1.5 - 0.3, 0, 1)
    c = np.power(t.astype(np.float32) / 255, gamma); l = (c @ W)[..., None]; c = np.clip(l + (c - l) * sat + lift, 0, 1)
    if nimbus:  # a clean gilt halo painted behind the head: centre and radius in fractions of the picture (radius of its height)
        yy, xx = np.mgrid[0:H, 0:w2].astype(np.float32); X, Y = (nimbus[0] * w - lo[0]) * f, (nimbus[1] * h - lo[1]) * f; r = nimbus[2] * h * f; d = np.hypot(xx - X, yy - Y) / r
        o = smooth(1.0, 0.96, d); k = 0.62 + 0.3 * smooth(0.8, 0.84, d) - 0.35 * smooth(0.05, 0.0, np.abs(d - 0.82)) + 0.08 * np.cos(np.arctan2(yy - Y, xx - X) * 36); g = np.array([0.24, 0.66, 0.92], np.float32) * k[..., None]
        c = c * a[..., None] + g * (1 - a[..., None]); a = np.maximum(a, o)
    return c, a

def puff(C, N, x, y, r, L, lit, dark, op=1.0, wob=0.55, A=None):
    """one cloud ball lit from direction L, with a torn edge; painted onto C (and into the alpha A when given)"""
    h, w = C.shape[:2]; R = int(r * 1.5); x0, x1, y0, y1 = max(0, int(x) - R), min(w, int(x) + R), max(0, int(y) - R), min(h, int(y) + R)
    if x1 <= x0 or y1 <= y0: return
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32); u, v = (xx - x) / r, (yy - y) / r; n = N[y0:y1, x0:x1] - 0.5; d = np.sqrt(u * u + v * v) + n * wob
    a = smooth(1.0, 0.72, d) * op; z = np.sqrt(np.clip(1 - d * d, 0, 1)); s = np.clip(0.42 + 0.62 * (u * L[0] + v * L[1]) + 0.22 * z + n * 0.7, 0, 1); s = smooth(0.08, 0.98, s)[..., None]
    col = np.array(dark, np.float32) * (1 - s) + np.array(lit, np.float32) * s; b = C[y0:y1, x0:x1]; b += (col - b) * a[..., None]
    if A is not None: A[y0:y1, x0:x1] = np.maximum(A[y0:y1, x0:x1], a)

def paste(C, fig, x, y, ang, scale=1.0, flip=False, tint=None, op=1.0, A=None):
    """put a cut-out with its foot at (x, y), its head pointing along ang (radians, 0 = up, clockwise)"""
    c, a = fig; h, w = a.shape; r = np.where(a.max(1) > 0.5)[0]; foot = r[-1]; q = np.where(a[int(foot * 0.7):foot].max(0) > 0.5)[0]; cx = q.mean() if len(q) else w / 2
    M = np.array([[np.cos(ang), -np.sin(ang)], [np.sin(ang), np.cos(ang)]]) @ np.diag([-scale if flip else scale, scale]); o = np.array([x, y]) - M @ [cx, foot]
    P = np.c_[M, o].astype(np.float32); H, Wd = C.shape[:2]; pc = cv2.warpAffine(np.dstack([c * a[..., None], a]), P, (Wd, H), flags=cv2.INTER_AREA if scale < 1 else cv2.INTER_LINEAR)
    al = pc[..., 3:] * op; col = pc[..., :3] / np.maximum(pc[..., 3:], 1e-3)
    if tint is not None: col = col * (1 - tint[1]) + np.array(tint[0], np.float32) * tint[1] * (0.45 + 0.75 * (col @ W)[..., None])
    C += (col - C) * al
    if A is not None: np.maximum(A, al[..., 0], out=A)

CARR = lambda *p: [(x / 1636, y / 1400) for x, y in p]
MAUL = lambda *p: [(x / 1076, y / 1500) for x, y in p]
RUB = lambda *p: [((x - 1080) / 1220, y / 1500) for x, y in p]
def library(rd, H=560):
    c, m, r = rd('carracci'), rd('maul'), rd('rubens'); g, h = rd('ang_g')[170:2680, 190:3640], rd('ang_h')[170:2680, 190:3640]; ang = lambda *p: [(x, y) for x, y in p]
    return {
        'flute': cut(c, CARR((82, 720), (150, 640), (178, 600), (235, 596), (300, 588), (340, 604), (405, 615), (440, 660), (480, 700), (508, 880), (600, 950), (712, 1008), (690, 1036), (590, 1006), (480, 1012), (400, 985), (290, 985), (215, 940), (150, 950), (84, 915)), H, core=0.05, gamma=0.74),
        'viol': cut(c, CARR((1322, 625), (1345, 606), (1400, 604), (1436, 640), (1520, 690), (1548, 660), (1550, 905), (1470, 935), (1380, 1050), (1325, 970), (1250, 1010), (1190, 1080), (1122, 1112), (1165, 1010), (1015, 1025), (980, 1045), (1040, 900), (1110, 850), (1205, 800), (1225, 760), (1262, 668), (1290, 655), (1325, 668)), H, core=0.035, gamma=0.74),
        'father': cut(c, CARR((1045, 215), (1100, 195), (1165, 215), (1250, 300), (1265, 480), (1318, 520), (1312, 600), (1240, 640), (1150, 720), (1050, 780), (930, 838), (850, 825), (930, 750), (893, 620), (940, 520), (1030, 480), (1040, 340), (1060, 300)), H, core=0.05, gamma=0.78),
        'fiddle': cut(c, CARR((118, 450), (128, 418), (165, 404), (205, 412), (232, 432), (320, 368), (358, 372), (335, 420), (330, 470), (270, 540), (255, 590), (165, 600), (90, 640), (84, 500), (140, 500)), H, core=0.03, gamma=0.74),
        'mary': cut(r, RUB((1605, 500), (1618, 455), (1665, 430), (1722, 445), (1748, 500), (1790, 560), (1800, 600), (1860, 720), (1845, 770), (1960, 950), (2080, 1080), (1900, 1085), (1660, 1080), (1480, 1145), (1470, 1080), (1520, 900), (1450, 850), (1450, 760), (1490, 640), (1600, 600)), H, core=0.02, gamma=0.95, sat=1.35),
        'flyer': cut(m, MAUL((868, 712), (935, 720), (990, 698), (965, 760), (950, 815), (970, 860), (1022, 915), (940, 905), (900, 900), (893, 845), (865, 838), (890, 780)), H, sat=1.5),
        'angelL': cut(g, ang((.13, .1), (.3, .04), (.55, .1), (.74, .33), (.77, .52), (.8, .66), (.96, .77), (.9, .86), (.72, .82), (.6, .84), (.4, .83), (.36, .73), (.5, .68), (.36, .62), (.25, .47), (.13, .33)), H, core=0.06),
        'angelR': cut(h, ang((.03, .83), (.15, .72), (.27, .6), (.24, .45), (.26, .34), (.44, .2), (.74, .08), (.8, .17), (.93, .13), (.95, .33), (.85, .5), (.72, .62), (.83, .67), (.68, .84), (.45, .87), (.4, .92), (.33, .88), (.38, .78), (.28, .75), (.1, .87)), H, core=0.06),
    }

R0, AX0, ZC, KM = 5.73, -17.3, -23.4, 170  # developed radius of the ceiling, its front edge, the centre of its round end; canvas pixels per metre
def ceiling(rd, lib, size=1024):
    w, h = int(2 * R0 * KM), int((AX0 - ZC + R0) * KM); cx, zc = w / 2, (AX0 - ZC) * KM; cy = zc - 1.35 * KM; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    N = noise(h, w, 170, 6, 3); N2 = noise(h, w, 60, 5, 8); dx, dy = (xx - cx) / KM, (yy - cy) / KM; rr = np.hypot(dx, dy * 0.82); th = np.arctan2(dy, dx)
    ray = cv2.resize(np.random.default_rng(5).random((1, 220)).astype(np.float32), (4096, 1), interpolation=cv2.INTER_CUBIC)[0]; ray = ray[((th / (2 * np.pi) + 0.5) * 4095).astype(int)]
    t = rr + (N - 0.5) * 2.0 + (ray - 0.5) * 0.9 * smooth(0.6, 2.5, rr); stops = [(0.0, (0.80, 0.96, 1.0)), (1.3, (0.66, 0.91, 1.0)), (2.4, (0.40, 0.75, 0.95)), (3.7, (0.24, 0.57, 0.82)), (5.6, (0.17, 0.42, 0.64)), (8, (0.13, 0.32, 0.5))]
    C = np.dstack([np.interp(t, [s[0] for s in stops], [s[1][i] for s in stops]) for i in range(3)]).astype(np.float32); C *= (0.88 + 0.24 * N2)[..., None]
    def rim(s, d):  # s: metres along the rim from the middle of the round end (+ = east), d: metres in from the rim -> pixel, head direction
        q = R0 * np.pi / 2; e = np.sign(s) or 1
        if abs(s) < q: a = s / R0; return cx + np.sin(a) * (R0 - d) * KM, zc + np.cos(a) * (R0 - d) * KM, -a
        return cx + e * (R0 - d) * KM, zc - (abs(s) - q) * KM, -e * np.pi / 2
    smax = R0 * np.pi / 2 + AX0 - ZC
    def bank(d, r, n, lit, dark, op, lo=-smax, hi=smax):
        for s in rng.permutation(np.linspace(lo, hi, n)):
            x, y, _ = rim(s + rng.normal(0, 0.12), d + rng.normal(0, r * 0.3)); l = np.array([cx - x, cy - y]); puff(C, N2, x, y, r * KM * rng.uniform(0.7, 1.25), l / (np.linalg.norm(l) + 1), lit, dark, op)
    gold, cream, grey, brown = (0.30, 0.62, 0.86), (0.72, 0.92, 1.0), (0.34, 0.42, 0.50), (0.15, 0.22, 0.31)
    # far ring: pale choirs almost dissolved in the light
    bank(3.1, 0.42, 60, (0.62, 0.88, 1.0), (0.36, 0.68, 0.9), 0.6)
    names = ['angelL', 'fiddle', 'mary', 'flyer', 'angelR', 'viol']
    for i, s in enumerate(np.linspace(-smax + 0.8, smax - 0.8, 15)):
        x, y, a = rim(s + rng.normal(0, 0.15), 2.95 + rng.uniform(-0.15, 0.2)); f = lib[names[i % 6]]; paste(C, f, x, y, a, 0.95 * KM / f[1].shape[0], i % 4 > 1, (gold, 0.62), 0.8)
    bank(2.75, 0.36, 60, cream, (0.36, 0.63, 0.82), 0.7)
    # middle ring
    bank(2.1, 0.55, 46, (0.62, 0.84, 0.95), (0.27, 0.46, 0.62), 0.9)
    names = ['fiddle', 'mary', 'father', 'angelR', 'flute', 'angelL', 'viol', 'angelR', 'mary', 'flyer', 'flute', 'fiddle']
    for i, s in enumerate(np.linspace(-smax + 1.2, smax - 1.2, 12)):
        x, y, a = rim(s + rng.normal(0, 0.2), 1.75 + rng.uniform(-0.12, 0.2)); f = lib[names[i]]; paste(C, f, x, y, a, 1.55 * KM / f[1].shape[0], i % 2 > 0, (gold, 0.3))
        for _ in range(6): u = rng.uniform(-0.75, 0.75); X, Y, _a = rim(s + u, 1.62 + rng.uniform(-0.1, 0.14)); l = np.array([cx - X, cy - Y]); puff(C, N2, X, Y, rng.uniform(0.2, 0.34) * KM, l / np.linalg.norm(l), cream, (0.27, 0.42, 0.55), 0.95)
    # near ring: large groups that overlap, sitting deep in the dark clouds of the rim
    bank(0.85, 0.75, 50, (0.52, 0.70, 0.80), brown, 0.96)
    for i, (n, s, hgt, fl) in enumerate([('viol', -13.6, 2.5, 1), ('father', -11.3, 2.5, 0), ('flute', -9.1, 2.3, 0), ('mary', -6.9, 2.5, 1), ('fiddle', -5.1, 1.8, 1), ('viol', -3.0, 2.4, 1), ('mary', -0.95, 2.45, 0), ('father', 1.15, 2.5, 0), ('flute', 3.2, 2.3, 1), ('fiddle', 4.9, 1.7, 0), ('father', 6.5, 2.4, 1), ('viol', 8.4, 2.4, 0), ('mary', 10.6, 2.4, 1), ('flute', 12.6, 2.3, 0), ('father', 14.4, 2.4, 1)]):
        x, y, a = rim(s, 0.42 + 0.12 * (i % 2)); f = lib[n]; paste(C, f, x, y, a, hgt * KM / f[1].shape[0], bool(fl), ((0.25, 0.5, 0.72), 0.12))
        for _ in range(9): u = rng.uniform(-1.1, 1.1); X, Y, _a = rim(s + u, 0.36 + rng.uniform(-0.16, 0.2)); l = np.array([cx - X, cy - Y]); puff(C, N2, X, Y, rng.uniform(0.24, 0.46) * KM, l / np.linalg.norm(l), (0.55, 0.74, 0.84), grey if i % 2 else brown, 0.96)
    bank(0.02, 0.42, 90, (0.38, 0.52, 0.62), brown, 0.95)
    # the cross, in the brightest light
    glow = smooth(2.6, 0.2, rr + (N - 0.5) * 1.2)[..., None]; C += (np.array([0.80, 0.965, 1.0], np.float32) - C) * glow * 0.75
    a = 0.16; ux, uy = np.array([np.cos(a), np.sin(a)]), np.array([-np.sin(a), np.cos(a)]); u, v = dx * ux[0] + dy * ux[1], dx * uy[0] + dy * uy[1]; grain = noise(h, w, 22, 4, 21)
    def bar(x0, x1, y0, y1, side):
        ins = smooth(-0.012, 0.012, np.minimum(np.minimum(u - x0, x1 - u), np.minimum(v - y0, y1 - v))); e = smooth(0.07, 0.0, (x1 - u) if side else (y1 - v)); hl = smooth(0.035, 0.0, (u - x0) if side else (v - y0))
        col = np.array([0.075, 0.17, 0.34], np.float32) * (0.65 + 0.8 * grain)[..., None] * (1 - 0.6 * e)[..., None] + np.array([0.12, 0.25, 0.36], np.float32) * hl[..., None]; C[...] += (col - C) * ins[..., None]
    bar(-0.14, 0.14, -1.45, 1.5, True); bar(-0.8, 0.8, -0.8, -0.52, False)
    at = lambda X, Y: (cx + (X * ux[0] + Y * uy[0]) * KM, cy + (X * ux[1] + Y * uy[1]) * KM)
    for n, X, Y, A, s, fl, tn in [('angelL', -0.78, 0.25, -0.1, 1.35, False, None), ('angelR', 0.66, 0.45, 0.3, 1.3, False, ((0.5, 0.78, 0.95), 0.35)), ('angelL', -0.48, 1.6, 0.05, 1.2, False, ((0.55, 0.72, 0.8), 0.55)), ('angelR', 0.52, -0.9, -0.15, 0.95, False, ((0.65, 0.85, 0.95), 0.5)), ('angelR', 0.5, 1.75, 0.25, 1.05, False, ((0.45, 0.6, 0.72), 0.5))]:
        x, y = at(X, Y); f = lib[n]; paste(C, f, x, y, A + a, s * KM / f[1].shape[0], fl, tn)
    for i in range(16): X, Y = at(rng.uniform(-1.3, 1.3), 2.15 + rng.uniform(-0.12, 0.2)); puff(C, N2, X, Y, rng.uniform(0.18, 0.34) * KM, (0, -1), (0.82, 0.96, 1.0), (0.5, 0.74, 0.9), 0.85)
    C *= (0.93 + 0.14 * noise(h, w, 9, 3, 33))[..., None]
    return (np.clip(cv2.resize(C, (size, size), interpolation=cv2.INTER_AREA), 0, 1) * 255).astype(np.uint8)

def on_cloud(fig, size, seed, height=0.86):
    """a cut-out sitting on its own bank of cloud, with alpha"""
    r = np.random.default_rng(seed); C = np.full((size, size, 3), 0.5, np.float32); A = np.zeros((size, size), np.float32); N = noise(size, size, size / 7, 5, seed); q = np.argwhere(fig[1] > 0.5); w = np.ptp(q[:, 1]); h = np.ptp(q[:, 0]); k = min(height * size / h, 0.94 * size / w)
    c = fig[1].max(0); x0 = np.where(c > 0.5)[0]; foot = q[:, 0].max(); band = np.where(fig[1][int(foot * 0.7):foot].max(0) > 0.5)[0].mean(); y = size * 0.90
    for _ in range(9): puff(C, N, size * r.uniform(0.25, 0.75), y + size * r.uniform(-0.05, 0.02), size * r.uniform(0.07, 0.11), (0, -1), (0.70, 0.80, 0.86), (0.30, 0.36, 0.42), 1, 0.6, A)
    paste(C, fig, size / 2 + (band - x0.mean()) * k, y, 0, k, A=A)
    for _ in range(11): puff(C, N, size * r.uniform(0.2, 0.8), y + size * r.uniform(-0.03, 0.03), size * r.uniform(0.05, 0.09), (0, -1), (0.74, 0.84, 0.90), (0.32, 0.38, 0.44), 1, 0.6, A)
    return (np.clip(C, 0, 1) * 255).astype(np.uint8), (A * 255).astype(np.uint8)

def winged(rd, H=420):
    q = lambda h, w, p: [(x / w, y / 380) for x, y in p]; out = []
    for n, w, p, nb in [
            ('ang_b', 275, [(118, 98), (122, 82), (137, 75), (153, 82), (158, 100), (170, 116), (176, 100), (186, 90), (196, 108), (204, 150), (207, 330), (68, 330), (72, 230), (68, 150), (72, 105), (80, 92), (92, 120), (102, 126), (118, 120)], (138, 101, 34)),
            ('ang_c', 285, [(132, 125), (136, 103), (152, 93), (166, 98), (172, 115), (170, 135), (180, 142), (194, 142), (199, 200), (197, 348), (82, 348), (85, 200), (88, 135), (98, 130), (112, 140), (128, 138)], (152, 118, 34)),
            ('ang_d', 273, [(146, 112), (150, 92), (164, 80), (181, 88), (187, 105), (183, 128), (196, 138), (209, 128), (217, 160), (219, 212), (214, 346), (107, 346), (109, 212), (115, 160), (121, 139), (132, 142), (148, 138)], (166, 105, 34)),
            ('ang_a', 285, [(118, 148), (122, 126), (135, 118), (149, 124), (154, 142), (150, 160), (160, 172), (167, 168), (169, 297), (92, 297), (92, 170), (98, 168), (110, 172), (122, 165)], (136, 141, 27))]:
        out.append(cut(rd(n), q(0, w, p), H, core=0.02, slack=0.004, gamma=0.78, sat=1.2, nimbus=(nb[0] / w, nb[1] / 380, nb[2] / 380)))
    return out
