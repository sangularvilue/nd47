"""python player.py BUILD OUT.raw [preview.jpg]: one body build with everything it wears, in the rest pose, with bones and light per corner"""
import sys, json, time, numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
import body as Y; from body import J, ix; from sd import *; from cloth import *; from regions import *; from helmet import helmet, C as HC
B, OUT = sys.argv[1:3]; STAFF = B in ('staff', 'coach'); t0 = time.time(); say = lambda *a: print(*a, round(time.time() - t0, 1), flush=True)
b = Y.shape(B); FB = Y.F; NB = normals(b, FB); tree = cKDTree(b); K_ = dict(line=1.08, back=1.0, catch=.92, staff=1., coach=1.)[B]; jp = lambda n: J[ix[n]]
def bd(x, y, z): # distance to the bare body
    s = np.shape(x); P = np.stack([np.broadcast_to(a, np.broadcast_shapes(np.shape(x), np.shape(y), np.shape(z))).ravel() for a in (x, y, z)], 1); s = np.broadcast_shapes(np.shape(x), np.shape(y), np.shape(z)); d, i = tree.query(P, k=4); w = 1 / np.maximum(d, 1e-4) ** 2; q = (((P[:, None] - b[i]) * NB[i]).sum(2) * w).sum(1) / w.sum(1); d0 = d[:, 0]; return np.where(d0 < .012, q, np.sign(q) * d0).reshape(s)
LO, HI = [-.56, -.03, -.26], [.56, 1.60, .30]; fb = Field(bd, LO, HI, .007); fb.D = gaussian_filter(fb.D, .7); say('body field'); D = lambda x, y, z: fb(np.stack([np.asarray(a, float).ravel() for a in np.broadcast_arrays(x, y, z)], 1)).reshape(np.broadcast_shapes(np.shape(x), np.shape(y), np.shape(z)))
def seg(x, y, z, a, c): d = c - a; t = ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d @ d); return t, np.sqrt((x - a[0] - t * d[0]) ** 2 + (y - a[1] - t * d[1]) ** 2 + (z - a[2] - t * d[2]) ** 2)
def ell(x, y, z, c, r, tilt=0., p=2.): X, Y_ = x - c[0], y - c[1]; co, si = np.cos(tilt), np.sin(tilt); X, Y_ = X * co + Y_ * si, -X * si + Y_ * co; g = ((np.abs(X) / r[0]) ** p + (np.abs(Y_) / r[1]) ** p + (np.abs(z - c[2]) / r[2]) ** p) ** (1 / p); return (g - 1) * min(r) * (1 + .35 * np.clip(g - 1, 0, 1))
top = float(b[(np.abs(b[:, 0]) < .13) & (np.abs(b[:, 0]) > .09), 1].max()); arm = float(jp('l_uparm')[0]); zc = -.018
def pads(x, y, z): # arch over the shoulders, plates on chest and back, caps over the upper arms
    X = np.abs(x); k = K_; cap = ell(X, y, z, (arm + .020 * k, 1.432, zc + .004), (.104 * k, .076 * k, .122 * k), -.42, 2.3); arch = ell(X, y, z, (.105 * k, 1.432, zc), (.115 * k, .070 * k, .128 * k), -.20, 2.4)
    plate = smax(D(x, y, z) - .024, np.maximum(np.abs(y - 1.345) - .125, X - .175 * k), .03); d = smin(smin(cap, arch, .022), plate, .035); return smax(d, .082 + .10 * np.maximum(1.49 - y, 0) - np.hypot(x, (z - .012) * .95), .02)
M = Mesh(); W_ = [] # parts, and for each how its bones are found: (kind, extra)
def put(V, F, N, k, how='body', x=None, both=False): M.add(V, F, N, k); W_.append((how, x)) # cloth is drawn from both sides by the material
def trim(V, F, l, r, k, how='body', flat=.45, n=6, off=0.): # a hem along a border
    P = V[l]; P = np.stack([np.convolve(np.r_[c[-2:], c, c[:2]], [.1, .2, .4, .2, .1], 'valid') for c in P.T], 1); m = max(24, int(np.linalg.norm(np.diff(P, axis=0), axis=1).sum() / .012)); P = P[np.linspace(0, len(P), m, endpoint=False).astype(int)]; P = curve(P, m, True); N = normals(V, F); u = N[l][cKDTree(V[l]).query(P)[1]]; put(*tube(P + u * off, r, n, closed=True, up=u, flat=flat), k, how)
def garment(f, coll, cuts, h, pinf, longer, **o):
    lo, hi = o.pop('box'); V, F, _ = surf(f, lo, hi, h, 2)
    for c in cuts: V, F = clip(V, F, c(*V.T))
    ff = Field(f, np.array(lo) - .01, np.array(hi) + .01, h * .8); V = tidy(V, F, ff); lab = np.zeros(len(V), int); # largest piece only
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; E = edges(F); _, lab = connected_components(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (len(V),) * 2)); big = np.bincount(lab).argmax(); keep = lab[F[:, 0]] == big; u, F = np.unique(F[keep], return_inverse=True); V = V[u]; F = F.reshape(-1, 3)
    X = settle(V, F, coll, np.clip(pinf(*V.T), 0, 1), longer, **o); return X, F, V
sleeve = {s: (jp(s + '_uparm'), jp(s + '_lowarm')) for s in 'lr'}; SL = .60 if not STAFF else .74
def arms(x, y, z): q = [seg(x, y, z, *sleeve[s]) for s in 'lr']; return np.minimum(*[np.where(np.sign(x) == m, np.maximum(SL - t, (d - (.108 if B == "line" else .100)) * 4), 9.) for (t, d), m in zip(q, (1, -1))])
def neck(x, y, z): return np.where(y > 1.33, smax(.090 - np.hypot(x * .95, (z - .010) * np.where(z > .01, .62, 1.)), np.where(np.hypot(x, z) < .19, (y - 1.505 + .36 * z + (.034 - .46 * np.sqrt(x ** 2 + .016 ** 2)) * step(z, .0, .06)) * .85, -1.), .02), -1.) # the hole for the neck: cut where positive
waist = lambda x, y, z: .962 - y
nz = np.random.default_rng(5); ph = nz.uniform(0, 6.28, 8)
if not STAFF:
    base = lambda x, y, z: smin(D(x, y, z) - .007, pads(x, y, z) - .006, .03); hard = lambda x, y, z: np.minimum(D(x, y, z) - .003, pads(x, y, z)); box = ([-.40, .93, -.25], [.40, 1.56, .24]); coll = Field(hard, box[0], box[1], .008)
    pin = lambda x, y, z: np.maximum(step(-y, -1.004, -.992), 0) + (1 - step(-neck(x, y, z), .006, .030)); lng = lambda m, d: 1 + (.030 * d[:, 1] ** 2 + .075 * (1 - d[:, 1] ** 2)) * step(-m[:, 1], -1.36, -1.16) * (1 - .9 * step(-m[:, 1], -1.02, -.985)) + .02 * step(-m[:, 1], -1.44, -1.36) - .055 * (1 - step(arms(*m.T), .02, .10)) * (np.abs(m[:, 0]) > .2)
    X, F, V0 = garment(base, coll, [waist, lambda x, y, z: neck(x, y, z) - .012, lambda x, y, z: -arms(x, y, z)], .0095, pin, lng, box=box); say('jersey', len(F)); fr = (V0[:, 1] > .992) & (X[:, 1] < .994); X[fr, 1] = .994 + (X[fr, 1] - .994) * .06; JN = normals(X, F); K = np.where((arms(*V0.T) < .11) & (np.abs(X[:, 0]) > .2), TRIM, JERSEY); put(X, F, JN, K, 'jersey', X, True)
    for l in [q for q in loops(F) if len(q) > 20]: y = X[l, 1].mean(); (trim(X, F, l, .0055, TRIM, 'jersey', .5) if y > 1.40 else trim(X, F, l, .0045, TRIM, 'jersey', .6) if y > 1.05 else None)
    # trousers with thigh, knee and hip pads in their pockets
    def pant(x, y, z, off=.0055):
        o = off + .003 * step(y, .9, .96)
        for s, m in (('l', 1), ('r', -1)):
            a, c = jp(s + '_upleg'), jp(s + '_lowleg'); t, r = seg(x, y, z, a, c); side = np.sign(x) == m; ax = a[0] + (c[0] - a[0]) * t; q = np.maximum(np.abs(x - ax - .012 * m) / .066, np.abs(t - .52) / .23); o = o + side * (z > a[2]) * .0135 * (1 - step((np.abs(x - ax - .012 * m) / .070) ** 3 + (np.abs(t - .52) / .24) ** 3, .62, 1.0)); o = o + side * (z > c[2]) * .0105 * (1 - step((np.abs(x - c[0]) / .052) ** 2.6 + (np.abs(y - c[1] - .012) / .070) ** 2.6, .55, 1.0)); o = o + side * .008 * (1 - step(np.hypot((z - .01) / .06, (y - .925) / .055), .7, 1.0)) * (np.abs(x) > .1)
        return D(x, y, z) - o
    pb = ([-.32, .38, -.26], [.32, 1.03, .24]); pc = Field(lambda x, y, z: pant(x, y, z, .0035), *pb, .007); hem = .432
    X, F, V0 = garment(pant, pc, [lambda x, y, z: y - .992, lambda x, y, z: hem + .03 * (z > 0) * 0 - y, lambda x, y, z: np.abs(x) - .30], .0085, lambda x, y, z: step(y, .955, .975) + step(-y, -.452, -.436), lambda m, d: 1 + d[:, 1] ** 2 * (.030 * step(-m[:, 1], -.66, -.56) * step(m[:, 1], .47, .52) + .045 * step(m[:, 1], .74, .80) * step(-m[:, 1], -.93, -.86)) + .012 * (m[:, 1] > .48), box=pb, stiff=.5, g=-1., gap=.0008); say('trousers', len(F)); put(X, F, normals(X, F), TROUSERS, 'body', None, True)
    ls = [q for q in loops(F) if len(q) > 20]; wl = max(ls, key=lambda q: X[q, 1].mean()); [trim(X, F, q, .0042, TROUSERS, 'body', .7) for q in ls if q is not wl]
else:
    base = lambda x, y, z: D(x, y, z) - .011 - .006 * step(-y, -1.25, -1.06) * step(y, 1.0, 1.05); coll = Field(lambda x, y, z: D(x, y, z) - .004, [-.42, .92, -.26], [.42, 1.56, .30], .008)
    pin = lambda x, y, z: np.maximum(step(-y, -1.004, -.992), 1 - step(.012 - neck(x, y, z), .006, .03)); lng = lambda m, d: 1 + (.016 * d[:, 1] ** 2 + .035 * (1 - d[:, 1] ** 2)) * (1 - .9 * step(-m[:, 1], -1.02, -.985))
    pants = lambda x, y, z: D(x, y, z) - .009 - .017 * step(-y, -.80, -.25) - .004 * step(-y, -.95, -.85); pb = ([-.36, .03, -.26], [.36, 1.03, .28]); pc = Field(lambda x, y, z: D(x, y, z) - .005, *pb, .009)
    X, F, V0 = garment(pants, pc, [lambda x, y, z: y - .985, lambda x, y, z: .078 - .020 * step(-z, -.02, .06) - y, lambda x, y, z: np.abs(x) - .34], .0105, lambda x, y, z: step(y, .955, .975), lambda m, d: 1 + .014 * d[:, 1] ** 2 * step(-m[:, 1], -.5, -.2) + .004, box=pb, stiff=.6, g=-.5); say('trousers', len(F)); X[:, 1] = np.maximum(X[:, 1], V0[:, 1] - .012); put(X, F, normals(X, F), TROUSERS, 'body', None, True); ls = [q for q in loops(F) if len(q) > 20]; wl = max(ls, key=lambda q: X[q, 1].mean()); [trim(X, F, q, .004, TROUSERS, 'body', .6) for q in ls if q is not wl]; wX, wF = X, F
    pt = cKDTree(X); X, F, V0 = garment(lambda x, y, z: base(x, y, z), coll, [waist, lambda x, y, z: neck(x, y, z) - .012, lambda x, y, z: -arms(x, y, z)], .0105, pin, lng, box=([-.42, .93, -.26], [.42, 1.56, .30]), stiff=.6); say('shirt', len(F)); fr = (V0[:, 1] > .992) & (X[:, 1] < .994); X[fr, 1] = .994 + (X[fr, 1] - .994) * .5; put(X, F, normals(X, F), JERSEY, 'body', None, True)
    for l in [q for q in loops(F) if len(q) > 20]: y = X[l, 1].mean(); (trim(X, F, l, .0095, TRIM, 'body', .3) if 1.05 < y < 1.40 else None)
    l = max([q for q in loops(F) if len(q) > 20], key=lambda q: X[q, 1].mean()); L_ = X[l]; la = np.arctan2(L_[:, 0], L_[:, 2] - .012); o = np.argsort(la); la, L_ = la[o], L_[o]; m = 56; th = np.linspace(.10, 2 * np.pi - .10, m); ta = (th + np.pi) % (2 * np.pi) - np.pi # collar: a stand on the border of the opening, folded over, points in front
    bp = np.stack([np.interp(ta, np.r_[la - 2 * np.pi, la, la + 2 * np.pi], np.tile(L_[:, k], 3)) for k in range(3)], 1); bp = np.stack([np.convolve(np.r_[c[:1].repeat(2), c, c[-1:].repeat(2)], [.1, .2, .4, .2, .1], 'valid') for c in bp.T], 1); u = np.stack([np.sin(ta), 0 * ta, np.cos(ta)], 1); fr = np.clip(np.cos(ta), 0, 1) ** 2; up_ = np.array([0, 1., 0]); SF = cKDTree(X); SN = normals(X, F)
    def lay(P, off): d, i = SF.query(P, k=4); w = 1 / np.maximum(d, 1e-4) ** 2; w /= w.sum(1, keepdims=True); n = unit((SN[i] * w[..., None]).sum(1)); return P - n * (((P - (X[i] * w[..., None]).sum(1)) * n).sum(1) - off)[:, None]
    sd = np.sign(ta)[:, None] * [1., 0, 0]; r1, r2 = (.020 + .004 * fr)[:, None], (.036 + .012 * fr)[:, None]; dn = u * [1, 0, 1] - up_ * (.55 + .5 * fr)[:, None]; dn = unit(dn + sd * (.5 * fr)[:, None])
    P = np.stack([lay(bp, .001), bp + up_ * .018 - u * .002, bp + up_ * .025 + u * .002, bp + up_ * .021 + u * .008, lay(bp + dn * r1, .0065), lay(bp + dn * r2, .0050), lay(bp + dn * r2, .0018)]); V = P.reshape(-1, 3); nr = len(P); q = np.array([t for i in range(nr - 1) for k in range(m - 1) for t in ([i * m + k, i * m + k + 1, (i + 1) * m + k + 1], [i * m + k, (i + 1) * m + k + 1, (i + 1) * m + k])]); N = normals(V, q); s_ = np.sign((N[4 * m:5 * m] * u).sum()); put(V, q if s_ > 0 else q[:, ::-1], N * s_, TRIM)
    yt = L_[np.abs(L_[:, 0]) < .02][:, 1].min(); xs, ys = np.meshgrid(np.linspace(-.0155, .0155, 6), np.linspace(yt + .002, yt - .135, 18)); P = np.stack([xs, ys, 0 * xs + .14], -1).reshape(-1, 3); fz = X[(np.abs(X[:, 0]) < .05) & (X[:, 2] > 0)]; ft = cKDTree(fz[:, :2]); P[:, 2] = fz[ft.query(P[:, :2], k=4)[1], 2].mean(1); e_ = np.maximum(np.abs(xs) / .0155, np.abs(ys - yt + .0665) / .0685).ravel() > .97; P = lay(lay(P, .0), 0.) + [0, 0, 1] * np.where(e_, .0006, .0030)[:, None]; q = np.array([t for i in range(17) for k in range(5) for t in ([i * 6 + k, (i + 1) * 6 + k, (i + 1) * 6 + k + 1], [i * 6 + k, (i + 1) * 6 + k + 1, i * 6 + k + 1])]); N = normals(P, q); s_ = np.sign(N[:, 2].mean()); put(P, q if s_ > 0 else q[:, ::-1], N * s_, TRIM)
    for k in range(3): c = lay(np.array([[0, yt - .018 - .042 * k, P[:, 2].mean()]]), .0045)[0]; put(*tube([c - [0, 0, .001], c + [0, 0, .001]], .0052, 8), LACE)
# belt on the upper border of the trousers, loops, buckle, lacing
if STAFF: X, F = wX, wF
P = X[wl]; a = np.unwrap(np.arctan2(P[:, 0], P[:, 2])); o = np.argsort(np.arctan2(P[:, 0], P[:, 2])); th = np.linspace(-np.pi, np.pi, 72, endpoint=False); Q = X[(X[:, 1] > .955) & (X[:, 1] < .994)]; qa, qr = np.arctan2(Q[:, 0], Q[:, 2]), np.hypot(Q[:, 0], Q[:, 2]); ra = np.array([np.sort(qr[np.abs((qa - t + np.pi) % (2 * np.pi) - np.pi) < .07])[-3:].mean() for t in th]); ra = np.convolve(np.r_[ra[-3:], ra, ra[:3]], np.ones(7) / 7, 'valid'); u = np.stack([np.sin(th), 0 * th, np.cos(th)], 1); by = .974 - .006 * np.cos(th); P = u * (ra + .003)[:, None] + np.stack([0 * th, by, 0 * th], 1); put(*tube(P, .0165, 10, closed=True, up=u, flat=.14), BELT)
if not STAFF:
    for k in (6, 14, 22, 30, 42, 50, 58, 66): c = P[k] + u[k] * .003; put(*tube([c + [0, .022, 0], c + [0, -.022, 0]], .0055, 6, up=np.stack([u[k]] * 2), flat=.35), TROUSERS)
    kf = 36; c = P[kf] + u[kf] * .004; [put(*tube([c + [s * .004 - .004, dy, 0], c + [s * .004 + .004, dy, 0]], .0022, 6), CLIP) for s in (1,) for dy in (.012, -.012)]; put(*tube([c + [-.016, 0, 0], c + [.016, 0, 0]], .011, 8, up=np.array([[0, 0, 1.]] * 2), flat=.22), CLIP)
    zf = lambda x, y: next((z for z in np.linspace(.24, 0, 160) if D(x, y, z) < .0085), .1); ys = np.linspace(.945, .865, 6)
    for i in range(5): [put(*tube(curve([[s * .012, ys[i], zf(s * .012, ys[i]) + .001], [0, (ys[i] + ys[i + 1]) / 2, zf(0, (ys[i] + ys[i + 1]) / 2) + .0035], [-s * .012, ys[i + 1], zf(-s * .012, ys[i + 1]) + .001]], 5), .0019, 5), LACE) for s in (1, -1)]
else: c = P[36] + u[36] * .003; put(*tube([c + [-.019, 0, 0], c + [.019, 0, 0]], .016, 8, up=np.array([[0, 0, 1.]] * 2), flat=.2), CLIP)
# skin that shows: head and neck, arms, hands
hw = Y.weight(lambda n: any(k in n for k in ('wrist', 'pinky', 'ring', 'middle', 'index', 'thumb')) and 'twist' not in n)
aw_ = Y.weight(lambda n: any(k in n for k in ('uparm', 'lowarm', 'wrist', 'pinky', 'ring', 'middle', 'index', 'thumb'))); c = np.where(aw_ > .5, -(np.minimum(*[np.where(np.sign(b[:, 0]) == m, seg(*b.T, *sleeve[s])[0] - (SL - .09), 9.) for s, m in (('l', 1), ('r', -1))])), 1.29 - b[:, 1]); keep = c[FB].max(1) < 0; u_, f_ = np.unique(FB[keep], return_inverse=True); put(b[u_], f_.reshape(-1, 3), NB[u_], np.where(hw[u_] > .5, HAND, SKIN), 'exact', u_)
for s, m in (('l', 1), ('r', -1)): # wrist bands, or the cuffs of the gloves
    a, e = jp(s + '_lowarm'), jp(s + '_wrist'); d = unit(e - a); L = np.linalg.norm(e - a); f = lambda x, y, z: smax(np.abs(D(x, y, z) - .0022) - .0022, np.abs(seg(x, y, z, a, e)[0] - .87) - .021 / L, .002); q = a + d * L * .87; put(*surf(f, q - .06, q + .06, .0032), BAND)
# socks and shoes
for s, m in (('l', 1), ('r', -1)):
    k = jp(s + '_lowleg'); f = jp(s + '_foot'); ba = jp(s + '_ball'); lo, hi = np.array([min(k[0], f[0]) - .09, .06, -.16]), np.array([max(k[0], f[0]) + .09, .47, .10]); lo[0], hi[0] = (max(lo[0], .003), hi[0]) if m > 0 else (lo[0], min(hi[0], -.003))
    if not STAFF: V, F, N = surf(lambda x, y, z: D(x, y, z) - .0028 - .0007 * np.sin(np.arctan2(x - k[0], z - k[2]) * 34) * step(y, .3, .36), lo, hi, .0065); V, F, i = clip(V, F, np.maximum(.085 - V[:, 1], V[:, 1] - .46), [N]); put(V, F, unit(i), SOCK)
    fl, fh = np.array([f[0] - .085, -.02, -.155]), np.array([f[0] + .085, .135, .21]); g = Field(lambda x, y, z: bd(x, y, z), fl - .02, fh + .02, .004); g.D = gaussian_filter(g.D, 1.7); G = lambda x, y, z: g(np.stack([np.ravel(a) for a in np.broadcast_arrays(x, y, z)], 1)).reshape(np.shape(np.broadcast_arrays(x, y, z)[0])); top_ = .098 if not STAFF else .088
    up = lambda x, y, z: smax(smax(G(x, y, z) - .0065 - .003 * step(z, .06, .14) - (.0008 if STAFF else .0045) * step(y, .055, .09), -y - .002, .006), y - top_ - .25 * np.maximum(-.07 - z, 0) - .10 * np.maximum(z + .04, 0), .004); V, F, N = surf(up, fl, fh, .0038); put(V, F, N, SHOE); cx_ = lambda z: f[0] + (ba[0] - f[0]) * (z - f[2]) / (ba[2] - f[2])
    for q in (lambda x, y, z: z + .066 - .45 * y, lambda x, y, z: .122 - z - 6 * (x - cx_(z)) ** 2, lambda x, y, z: np.maximum(np.abs(np.abs(x - cx_(z)) - .0205) - .0065, np.maximum(.010 - z, z - .100))): put(*surf(lambda x, y, z: smax(up(x, y, z) - .0019, np.maximum(q(x, y, z), .012 - y), .0012), fl, fh, .0038), PANEL) # heel counter, toe cap, eyelet stays
    put(*surf(lambda x, y, z: smax(np.abs(G(x, y, z) - .0080) - .0026, np.maximum(np.abs(x - cx_(z)) - .021, np.maximum(f[2] + .02 - z, np.maximum(.070 - y, y - top_ - .024 + 12 * (x - cx_(z)) ** 2))), .002), fl, fh, .0035), SHOE) # tongue
    from functools import lru_cache; yy = np.linspace(.004, .034, 7); foot2 = lambda x, z: np.min([G(x, np.full(np.shape(x), q), z) for q in yy], 0)
    th_ = .007 if not STAFF else .013; sole = lambda x, y, z: smax(foot2(x, z) - .0085 + .10 * np.maximum(-y, 0), np.abs(y + .001 - .06 * np.maximum(z - .10, 0)) - th_, .004); V, F, N = surf(sole, fl - [0, .01, 0], [fh[0], .035, fh[2]], .0038); put(V, F, N, SOLE)
    if not STAFF:
        dz = lambda x, z: foot2(np.array([x]), np.array([z]))[0]
        for zq in (-.095, -.055, .055, .095, .130):
            xs = [x for x in np.linspace(f[0] - .07, f[0] + .07, 60) if dz(x, zq) < -.008]
            if len(xs) > 3: [put(*tube([[x, -.006, zq], [x, -.021, zq]], [.0062, .0042], 7), SOLE) for x in ((xs[2], xs[-3]) if zq < .12 else ((xs[2] + xs[-3]) / 2,))]
    def inst(x, z): # top of the shoe
        for y in np.linspace(.14, .02, 70):
            if up(np.array([x]), np.array([y]), np.array([z]))[0] < 0: return y
        return .05
    for i, zq in enumerate(np.linspace(.025, .085, 5)): cx = f[0] + (ba[0] - f[0]) * (zq - f[2]) / (ba[2] - f[2]); w = .017; put(*tube(curve([[cx - w, inst(cx - w, zq) + .0015, zq], [cx, inst(cx, zq) + .0032, zq + .002], [cx + w, inst(cx + w, zq) + .0015, zq]], 6), .0028, 5), LACE)
if not STAFF:
    h = helmet(); put(*[h.get()[i] for i in (0, 1, 2, 3)], 'head'); n = 9; x, y = np.meshgrid(np.linspace(-.045, .045, n), np.linspace(.965, .70, 22)); xo = -.085; z = np.array([[next((q for q in np.linspace(.24, 0, 120) if pant(np.array([xo + a]), np.array([min(c, .97)]), np.array([q]))[0] < .004), .1) for a in x[0]] for c in y[:, 0]]); z = np.maximum.accumulate(z[::-1], 0)[::-1] * .4 + z.max() * .6 * np.clip((.965 - y) / .1, 0, 1) + z * .6 * (1 - np.clip((.965 - y) / .1, 0, 1)) + .008 + .006 * np.sin(x * 130 + y * 9) * np.clip((.97 - y) / .15, 0, 1); V = np.stack([x + xo, y, z], -1).reshape(-1, 3); q = np.array([[i * n + k, (i + 1) * n + k, (i + 1) * n + k + 1] for i in range(21) for k in range(n - 1)] + [[i * n + k, (i + 1) * n + k + 1, i * n + k + 1] for i in range(21) for k in range(n - 1)]); N = normals(V, q); put(V, q if N[:, 2].mean() > 0 else q[:, ::-1], N * np.sign(N[:, 2].mean()), TOWEL, 'towel', None, True)
else:
    hd = lambda x, y, z: bd(x, y, z); line = lambda x, y, z: np.where(z > .045, 1.683 - .30 * np.maximum(np.abs(x) - .040, 0) - y, np.where(np.abs(x) > .05, np.maximum(1.645 + .35 * (z - .01) * (z > .01) - y, np.where(z > -.005, 1.645 - y, 1.575 - y)), 1.565 - y)); lo, hi = HC - [.10, .10, .13], HC + [.10, .125, .14]; bump = lambda x, y, z: .0011 * (np.sin(x * 420 + 9 * np.sin(z * 60)) + np.sin(z * 260 + 7 * np.sin(x * 90)))
    V, F, N = surf(lambda x, y, z: smax(hd(x, y, z) - .010 * (1 - step(line(x, y, z), -.02, .004)) + .003 - bump(x, y, z), line(x, y, z), .006), lo, hi, .0045); put(V, F, N, HAIR, 'head')
    cap = lambda x, y, z: smax(np.abs(smin(ell(x, y, z, (0, 1.668, .012), (.091, .068, .113), 0, 2.3), hd(x, y, z) - .011, .01)) - .0026, 1.654 - y, .002); V, F, N = surf(cap, lo, hi, .0030); put(V, F, N, CAP, 'head')
    brim = lambda x, y, z: smax(np.abs(y - 1.660 + 6.5 * x ** 2 * .55 + .20 * np.maximum(z - .10, 0)) - .0024, np.maximum(((np.abs(x) / .078) ** 2.6 + (np.maximum(z - .075, 0) / .108) ** 2.6) ** (1 / 2.6) * .078 - .078, .075 - z), .0015); put(*surf(brim, [-.09, 1.61, .07], [.09, 1.70, .20], .0030), CAP, 'head'); put(*tube([[0, 1.735, .012], [0, 1.740, .012]], .007, 8), CAP, 'head')
    a = np.linspace(-1.75, 1.75, 24); put(*tube(np.stack([.093 * np.sin(a), 1.650 + .108 * np.cos(a), 0 * a - .004], 1), .0055, 6, up=np.stack([np.sin(a), np.cos(a), 0 * a], 1), flat=.45), HEADSET, 'head'); [put(*tube([[s * .078, 1.628, .0], [s * .100, 1.628, .0]], .030, 14), HEADSET, 'head') for s in (1, -1)]; put(*tube(curve([[-.098, 1.622, .012], [-.092, 1.585, .070], [-.050, 1.560, .118], [-.020, 1.560, .126]], 12), np.r_[np.full(9, .0022), .005, .0065, .005], 6), HEADSET, 'head')
V, F, N, K = M.get(); say('all', len(F), 'triangles')
# ---- bones: four per corner, taken from the nearest skin; pads move with chest and collar bone, not with the arm
nJ = len(J); WI8, WW8 = Y.WI, Y.WW; Wd = np.zeros((len(b), nJ), np.float32); [np.add.at(Wd, (np.arange(len(b)), WI8[:, k]), WW8[:, k]) for k in range(8)]
def near(P, k=6): d, i = tree.query(P, k=k); w = 1 / np.maximum(d, 1e-4) ** 2; w /= w.sum(1, keepdims=True); return np.einsum('vk,vkj->vj', w, Wd[i])
one = lambda n: np.eye(nJ, dtype=np.float32)[ix[n]]; at = 0; bi = np.zeros((len(V), 4), np.uint8); bw = np.zeros((len(V), 4), np.uint8)
for (how, x), v, f in zip(W_, M.V, M.F):
    if how == 'exact': w = Wd[x]
    elif how == 'head': w = np.tile(one('c_head'), (len(v), 1))
    elif how == 'towel': h = np.clip((.965 - v[:, 1]) / .2, 0, 1)[:, None]; w = one('root') * (1 - .75 * h) + one('r_upleg') * .75 * h
    else:
        w = near(v)
        if how == 'jersey':
            out = np.clip((bd(*v.T) - .012) / .02, 0, 1) * step(v[:, 1], 1.22, 1.32); side = np.where(v[:, 0] > 0, 'l', 'r'); e = step(np.abs(v[:, 0]), .10, .24); arm_ = step(np.abs(v[:, 0]), arm + .03, arm + .13) * .38; tgt = one('c_spine3') * (1 - .62 * e)[:, None]; [tgt.__iadd__((side == s)[:, None] * (one(s + '_clavicle') * (.62 * e - arm_ * .62 * e)[:, None] + one(s + '_uparm') * (arm_ * .62 * e)[:, None])) for s in 'lr']; w = w * (1 - out)[:, None] + tgt * out[:, None]
        if len(v) > 1500:
            E = edges(f - f.min()); from scipy.sparse import coo_matrix, diags; A = coo_matrix((np.ones(2 * len(E)), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (len(v),) * 2).tocsr(); dg = np.maximum(np.asarray(A.sum(1)).ravel(), 1); A = diags(1 / dg) @ A
            for _ in range(14 if how == 'jersey' else 6): w = w * .4 + (A @ w) * .6
    w = np.asarray(w); i = np.argsort(-w, 1)[:, :4]; q = np.take_along_axis(w, i, 1); q /= q.sum(1, keepdims=True); r = np.round(q * 255).astype(int); r[:, 0] += 255 - r.sum(1); bi[at:at + len(v)] = i; bw[at:at + len(v)] = r; at += len(v)
# ---- light that reaches each corner
sys.path.insert(0, '../cars'); from preview import scene, look; keep = ~np.isin(K, [TOWEL, HEADSET] + ([CAP] if STAFF else [])); S = scene(V, F[keep[F[:, 0]]]); rng = np.random.default_rng(3); hit = np.zeros(len(V), np.float32); R = 28
for r in range(R): d = unit(rng.normal(size=V.shape)); d = unit(N + d * .98); q = S.run((V + N * .0022).astype(np.float32), d.astype(np.float32), output=1); hit += (q['primID'] >= 0) & (q['tfar'] < .55)
ao = 1 - hit / R; say('light')
with open(OUT, 'wb') as o: h = json.dumps(dict(build=B, nv=len(V), nf=len(F))).encode(); h += b' ' * (-len(h) % 4); o.write(np.uint32(len(h)).tobytes()); o.write(h); [o.write(a.tobytes()) for a in (V.astype(np.float32), N.astype(np.float32), ao.astype(np.float32), F.astype(np.uint32), K, bi, bw)]
if len(sys.argv) > 3:
    from regions import COL; c = np.array([COL[k] for k in range(23)])[K[F[:, 0]]] * (.35 + .65 * ao[F].mean(1))[:, None]; t = (0, .93, 0); ok = keep[F[:, 0]] | True; Vv = V + [0, .022, 0]
    look(Vv, F, N, c, [((.9, 1.25, 3.0), t, 36), ((-1.0, 1.3, -3.0), t, 36), ((.75, 1.45, 1.15), (0, 1.30, 0), 36), ((.7, .55, 1.2), (0, .45, 0), 40)], sys.argv[3], 800, 900)
say('done')
