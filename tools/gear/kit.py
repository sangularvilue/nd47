"""parts for the tailgate gear: moulded shapes, turned shapes, bars, ribbons, draped sheets. Metres, y up, front towards +z. Surfaces and patterns as in src/extras/dressing/kit.js"""
import sys, os, numpy as np
sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), d) for d in ('../team', '../cars')]
from sd import unit, step, smin, smax, normals, surf, tube, curve
from cloth import Field, settle, loops, edges
PLASTIC, WOOL, FLEECE, KNIT, CANVAS, LEATHER, WOOD, TARP, PAPER, METAL, RUBBER, LINEN = range(12); DYE = 6; pi = np.pi
def lin(c):
    if isinstance(c, str): v = np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)]) / 255; return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
    return np.asarray(c, float)
def rot(V, rx=0, ry=0, rz=0):
    for a, (i, j) in ((rx, (1, 2)), (ry, (2, 0)), (rz, (0, 1))):
        if a: V = V.copy(); p, q = V[:, i].copy(), V[:, j].copy(); V[:, i] = p * np.cos(a) - q * np.sin(a); V[:, j] = p * np.sin(a) + q * np.cos(a)
    return V
class Piece:
    def __init__(s): s.P = []
    def add(s, g, surf_, c, r=.55, m=0., pat=0, sway=0., at=(0, 0, 0), rx=0, ry=0, rz=0, uv=None, vc=None):
        """g: V, F[, N]; c: hex, or white with pat=DYE for the instance's colour; vc: more colour per corner"""
        V, F = g[:2]; V = np.asarray(V, float); F = np.asarray(F, int); N = g[2] if len(g) > 2 else normals(V, F); n = len(V); col = np.tile(lin(c), (n, 1)) * (1 if vc is None else np.asarray(vc).reshape(n, -1)); sw = np.broadcast_to(np.asarray(sway, float), (n,)); V, N = [rot(a, rx, ry, rz) for a in (V, N)]
        s.P.append(dict(V=V + np.asarray(at, float), F=F, N=N, C=col, M=np.tile([surf_, r, m, pat], (n, 1)), S=sw, U=np.zeros((n, 2)) if uv is None else np.asarray(uv, float), O=np.full(n, uv is not None), D=np.full(n, np.linalg.norm(np.ptp(V, axis=0))))); return s
    def join(s, o, at=(0, 0, 0), ry=0, rx=0, rz=0, k=1.):
        for p in o.P: q = dict(p); q['V'] = rot(p['V'] * k, rx, ry, rz) + np.asarray(at, float); q['N'] = rot(p['N'], rx, ry, rz); s.P.append(q)
        return s
    def get(s):
        o = np.cumsum([0] + [len(p['V']) for p in s.P]); g = {k: np.concatenate([p[k] for p in s.P]) for k in 'VNCMSUOD'}; g['F'] = np.concatenate([p['F'] + a for p, a in zip(s.P, o)]); return g
def quads(m, n, wrap=False): # m rings of n
    i, k = np.meshgrid(np.arange(m - 1), np.arange(n if wrap else n - 1), indexing='ij'); a = (i * n + k).ravel(); b = (i * n + (k + 1) % n).ravel(); c, d = a + n, b + n; return np.concatenate([np.stack([a, b, d], 1), np.stack([a, d, c], 1)])
def outward(V, F, N=None): # faces and normals agree
    f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); q = (f * N[F].sum(1)).sum(1) < 0; F = F.copy(); F[q] = F[q][:, ::-1]; return F
def crease(rows, ring): # normals over a profile: hard where it bends by more than ~40 degrees. rows: (k, 2) profile; returns the profile with doubled rows and their profile normals
    P = np.asarray(rows, float); d = unit(np.diff(P, axis=0)); n = np.stack([d[:, 1], -d[:, 0]], 1); Q, M = [P[0]], [n[0]]
    for i in range(1, len(P) - 1):
        if n[i - 1] @ n[i] > .76: Q.append(P[i]); M.append(unit(n[i - 1] + n[i]))
        else: Q += [P[i], P[i]]; M += [n[i - 1], n[i]]
    return np.array(Q + [P[-1]]), np.array(M + [n[-1]])
def lathe(rows, n=28, scale=(1, 1)): # rows (radius, y), from the bottom outside upwards
    Q, M = crease(rows, n); a = np.arange(n + 1) / n * 2 * pi; c, s = np.cos(a), np.sin(a); V = np.stack([Q[:, :1] * c * scale[0], np.repeat(Q[:, 1:], n + 1, 1), Q[:, :1] * s * scale[1]], -1).reshape(-1, 3); N = unit(np.stack([M[:, :1] * c / scale[0], np.repeat(M[:, 1:], n + 1, 1), M[:, :1] * s / scale[1]], -1).reshape(-1, 3)); F = quads(len(Q), n + 1); L = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1); F = F[L > 1e-12]; return V, outward(V, F, N), N
def ring(w, d, rc, n): # rounded rectangle, n corners per quarter
    a = np.linspace(0, pi / 2, n); o = []
    for k, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))): b = a + k * pi / 2; o.append(np.stack([sx * (w / 2 - rc) + rc * np.cos(b), sz * (d / 2 - rc) + rc * np.sin(b), np.cos(b), np.sin(b)], 1))
    return np.concatenate(o)
def mold(rows, w, d, rc=.03, n=5, cap=(True, True)): # rows (inset, y): a moulded box, the outline drawn in by `inset`, corners staying round; caps close first and last row
    Q, M = crease([(-a, y) for a, y in rows], 0); R = ring(w, d, rc, n); m = len(R); V, N = [], []
    for (o, y), (nr, ny) in zip(Q, M): r = max(rc + o, .0008); q = ring(w + 2 * o, d + 2 * o, min(r, (min(w, d) + 2 * o) / 2), n); V.append(np.stack([q[:, 0], np.full(m, y), q[:, 1]], 1)); N.append(unit(np.stack([q[:, 2] * nr, np.full(m, ny), q[:, 3] * nr], 1)))
    F = quads(len(Q), m, True); k = len(Q) * m
    for on, i, s in ((cap[0], 0, -1), (cap[1], len(Q) - 1, 1)):
        if on: s = np.sign(Q[i][1] - Q[1 if i == 0 else i - 1][1]) or s; V.append(V[i]); N.append(np.tile([0, s, 0], (m, 1))); F = np.concatenate([F, k + np.array([[0, j, j + 1] for j in range(1, m - 1)])]); k += m
    V, N = np.concatenate(V), np.concatenate(N).astype(float); return V, outward(V, F, N), N
def box(w, h, d, r=.004, n=3): r = min(r, w / 2.01, h / 2.01, d / 2.01); a = np.linspace(0, pi / 2, 3); up = [(r - r * np.sin(t), -h / 2 + r - r * np.cos(t)) for t in a]; return mold(up + [(i, -y) for i, y in up[::-1]], w, d, max(r, .001), n)
def slab(w, h, d): # six plain faces
    s = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * .5 * [w, h, d]; f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; nn = [(-1, 0, 0), (1, 0, 0), (0, -1, 0), (0, 1, 0), (0, 0, -1), (0, 0, 1)]; V = np.concatenate([s[list(q)] for q in f]); N = np.repeat(np.array(nn, float), 4, 0); F = np.array([[i * 4, i * 4 + a, i * 4 + a + 1] for i in range(6) for a in (1, 2)]); return V, outward(V, F, N), N
def rod(a, b, r, n=10, r2=None): a, b = np.array(a, float), np.array(b, float); t = stations(np.linalg.norm(b - a)); return tube(a + (b - a) * t[:, None], r + ((r if r2 is None else r2) - r) * t, n)
def bend(P, r, m=24, n=10, closed=False): return tube(curve(P, m, closed), r, n, closed=closed)
def stations(L): # rings near the ends and along a tube, so that the shade inside a joint stays there
    e = min(.055, L * .3); return np.unique(np.r_[0, e, np.linspace(e, L - e, max(2, int(L / .45) + 1)), L]) / L
def bar(a, b, w, h=None, up=(0, 0, 1), c=.18): # square tube with softened edges; h along up
    a, b = np.array(a, float), np.array(b, float); h = h or w; T = unit(b - a); U = unit(np.array(up, float) - T * (T @ up)); W = np.cross(T, U); q = min(w, h) * c; S = np.array([[w / 2 - q, h / 2], [w / 2, h / 2 - q], [w / 2, -h / 2 + q], [w / 2 - q, -h / 2], [-w / 2 + q, -h / 2], [-w / 2, -h / 2 + q], [-w / 2, h / 2 - q], [-w / 2 + q, h / 2]]); nn = [(0, 1), (1, 0), (1, 0), (0, -1), (0, -1), (-1, 0), (-1, 0), (0, 1)]; V = np.concatenate([p + S[:, :1] * W + S[:, 1:] * U for p in [a + (b - a) * t for t in stations(np.linalg.norm(b - a))]]); m = len(V); N = np.tile(np.array([W * x + U * y for x, y in nn]), (m // 8, 1)); F = quads(m // 8, 8, True); V2 = np.concatenate([V, V[:8], V[-8:]]); N2 = np.concatenate([N, np.repeat([-T, T], 8, 0)]); F2 = np.array([[m + e * 8, m + e * 8 + j, m + 1 + e * 8 + j] for e in (0, 1) for j in range(1, 7)]); F = np.concatenate([F, F2]); return V2, outward(V2, F, N2), N2
def sheet(nu, nv, f): # f(u, v) -> x, y, z arrays; returns V, F, uv 0..1
    v, u = np.meshgrid(np.linspace(0, 1, nv + 1), np.linspace(0, 1, nu + 1), indexing='ij'); V = np.stack([np.broadcast_to(a, u.shape) for a in f(u, v)], -1).reshape(-1, 3).astype(float); return V, quads(nv + 1, nu + 1), np.stack([u.ravel(), v.ravel()], 1)
def thick(V, F, t): # a sheet with a back and an edge
    N = normals(V, F); n = len(V); B = V - N * t; o = [F, F[:, ::-1] + n]; W, M = [V, B], [N, -N]; k = 2 * n
    for l in loops(F): l = np.array(l); e = unit(np.cross(np.roll(V[l], -1, 0) - np.roll(V[l], 1, 0), N[l])); W += [V[l], B[l]]; M += [e, e]; m = len(l); i = np.arange(m); j = (i + 1) % m; o += [np.stack([k + i, k + m + i, k + j], 1), np.stack([k + j, k + m + i, k + m + j], 1)]; k += 2 * m
    V, N, F = np.concatenate(W), np.concatenate(M), np.concatenate(o); return V, outward(V, F, N), N
def ball(rx, ry, rz, n=18, m=10, e=1.): t = np.linspace(-pi / 2, pi / 2, m); V, F, N = lathe([(max(np.cos(q), 0), np.sin(q)) for q in t], n); V = V * [rx, ry, rz]; return V, F, unit(N / [rx, ry, rz])
def noise(P, s=1., k=5, f=30.): r = np.random.default_rng(int(s * 97)); w = r.normal(0, f, (k, 3)); return np.sin(P @ w.T + r.uniform(0, 6.3, k)).sum(1) / k ** .5
