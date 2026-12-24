"""A dense surface cut along drawn lines into panels: every shut line, pane and lamp is its own piece with an edge and a return, as pressed metal has."""
import numpy as np
from shapely.geometry import Polygon, Point
from shape import grad, project
def rounded(pts, r=.02): p = Polygon(pts); return p.buffer(-r, 24).buffer(2 * r, 24).buffer(-r, 24) if r else p
def sdist(poly, u, v):
    """signed distance to a polygon (negative inside)"""
    P = np.array(poly.simplify(.0002).exterior.coords); a, b = P[:-1], P[1:]; out = np.empty(len(u)); d = b - a; L = np.maximum((d * d).sum(1), 1e-14)
    for i in range(0, len(u), 20000):
        x, y = u[i:i + 20000, None], v[i:i + 20000, None]; t = np.clip(((x - a[:, 0]) * d[:, 0] + (y - a[:, 1]) * d[:, 1]) / L, 0, 1); D = np.sqrt(((x - a[:, 0] - t * d[:, 0]) ** 2 + (y - a[:, 1] - t * d[:, 1]) ** 2).min(1))
        with np.errstate(divide='ignore', invalid='ignore'): c = ((a[:, 1] > y) != (b[:, 1] > y)) & (x < d[:, 0] * (y - a[:, 1]) / np.where(d[:, 1] == 0, 1e-12, d[:, 1]) + a[:, 0])
        out[i:i + 20000] = np.where(c.sum(1) % 2 == 1, -D, D)
    return out
class Surf:
    def __init__(s, V, F, f=None):
        s.V, s.F, s.f = V, F, f; s.N = s.normals(V) if f else None
    def normals(s, V): return grad(s.f, V)[0]
    def cut(s, field, level=0., eps=2.5e-4):
        g = field(s.V, s.N) - level; g[np.abs(g) < eps] = 0; t = g[s.F]; S = np.sign(t); hit = np.isfinite(t).all(1) & (S.min(1) < 0) & (S.max(1) > 0)
        if not hit.any(): return s
        F, G, Sg = s.F[hit], t[hit], S[hit]; keep = [s.F[~hit]]
        zero = (Sg == 0).any(1); lone = np.where(zero, (Sg == 0).argmax(1), np.where(Sg.sum(1) > 0, (Sg < 0).argmax(1), (Sg > 0).argmax(1))); i = np.arange(len(F)); a, b, c = F[i, lone], F[i, (lone + 1) % 3], F[i, (lone + 2) % 3]; g1 = g
        def mid(p, q): lo, hi = np.minimum(p, q), np.maximum(p, q); return lo.astype(np.int64) * len(s.V) + hi
        z = zero; E = np.concatenate([mid(b[z], c[z]), mid(a[~z], b[~z]), mid(a[~z], c[~z])]); U, inv = np.unique(E, return_inverse=True); p, q = U // len(s.V), U % len(s.V); w = (g1[p] / (g1[p] - g1[q]))[:, None]; W = s.V[p] * (1 - w) + s.V[q] * w
        nv = len(s.V); inv = inv + nv; k = z.sum(); m = (~z).sum(); bc, ab, ac = inv[:k], inv[k:k + m], inv[k + m:]
        keep += [np.stack([a[z], b[z], bc], 1), np.stack([a[z], bc, c[z]], 1), np.stack([a[~z], ab, ac], 1), np.stack([ab, b[~z], c[~z]], 1), np.stack([ab, c[~z], ac], 1)]
        if s.f: W = project(s.f, W, 1); s.N = np.r_[s.N, s.normals(W)]
        s.V = np.r_[s.V, W]; s.F = np.concatenate(keep); return s
    def centres(s): c = s.V[s.F].mean(1); n = s.N[s.F].mean(1); return c, n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
class Mesh:
    """growing triangle soup: position, normal, kind"""
    part = staticmethod(lambda c: 0) # which piece a part belongs to, by its centre
    def __init__(s): s.P, s.N, s.K, s.F, s.T, s.n = [], [], [], [], [], 0
    def add(s, P, N, F, kind, t=None):
        P, F = np.asarray(P, float), np.asarray(F, int); 
        if not len(F): return
        s.P.append(P); s.N.append(np.asarray(N, float)); s.K.append(np.full(len(P), kind)); s.T.append(np.full(len(P), s.part(P[np.unique(F)].mean(0)) if t is None else t)); s.F.append(F + s.n); s.n += len(P)
    def get(s): return np.concatenate(s.P), np.concatenate(s.N), np.concatenate(s.K), np.concatenate(s.F)
def panels(M, S, reg, props, tag):
    """props[r] = dict(k kind, off offset, wall kind, back=(offset, kind))"""
    F, V, N = S.F, S.V, S.N; ar = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1); ok = ar > 1e-12; F, reg, tag = F[ok], reg[ok], tag[ok]
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); key = e.min(1).astype(np.int64) * len(V) + e.max(1); fi = np.tile(np.arange(len(F)), 3); o = np.argsort(key, kind='stable'); ks = key[o]; same = np.where(ks[1:] == ks[:-1])[0]; nb = np.full(len(key), -1); nb[o[same]] = fi[o[same + 1]]; nb[o[same + 1]] = fi[o[same]]
    off = np.zeros(max(props) + 1); [off.__setitem__(r, q.get('off', 0)) for r, q in props.items()]
    for r, q, tg in [(r, q, t) for r, q in props.items() for t in (0, 1)]:
        m = (reg == r) & (tag == tg)
        if not m.any(): continue
        ed = np.where(m[fi] & (nb >= 0) & (reg[np.maximum(nb, 0)] != r))[0]; a, b = e[ed, 0], e[ed, 1]; nr = reg[nb[ed]]; T = np.cross(V[b] - V[a], N[a] + N[b]); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
        tv = np.zeros_like(V); np.add.at(tv, a, T); np.add.at(tv, b, T); tv /= np.maximum(np.linalg.norm(tv, axis=1, keepdims=True), 1e-9)
        P = V + N * q.get('off', 0); Nn = N.copy(); drop = off[nr] < q.get('off', 0) - 1e-4
        u, inv = np.unique(F[m], return_inverse=True); M.add(P[u], Nn[u], inv.reshape(-1, 3), q['k'], tg)
        if q.get('back'): bo, bk = q['back']; M.add(V[u] + N[u] * bo, N[u], inv.reshape(-1, 3), bk, tg)
        lo = np.where(drop, off[nr], q.get('off', 0)); lo = np.minimum(lo, q['back'][0]) if q.get('back') else lo; w = lo < q.get('off', 0) - 1e-4; a, b, lo = a[w], b[w], lo[w]; j = np.arange(len(a)) * 4
        if len(a):
            Q = np.stack([P[a], P[b], V[b] + N[b] * lo[:, None], V[a] + N[a] * lo[:, None]], 1).reshape(-1, 3); s = -1 if q.get('back') else 1; W = np.stack([tv[a] * s + N[a] * 1.8, tv[b] * s + N[b] * 1.8, tv[b] * s, tv[a] * s], 1).reshape(-1, 3) # the edge is rolled over: it catches the light
            f = np.r_[np.stack([j, j + 2, j + 1], 1), np.stack([j, j + 3, j + 2], 1)]; f = f if s > 0 else f[:, ::-1]; dk = np.tile(np.isin(nr[w], q.get('dark', [])), 2); [M.add(Q[np.unique(g)], W[np.unique(g)], np.unique(g, return_inverse=True)[1].reshape(-1, 3), kk, tg) for g, kk in ((f[~dk], q.get('wall', q['k'])), (f[dk], 4)) if len(g)] # inside a shut line it is dark
# ---- simple solids
def grid(n, m, wrap=False): i, j = np.meshgrid(np.arange(n - 1), np.arange(m if wrap else m - 1), indexing='ij'); a = (i * m + j).ravel(); b = (i * m + (j + 1) % m).ravel(); return np.r_[np.stack([a, b, b + m], 1), np.stack([a, b + m, a + m], 1)]
def fixn(P, F, ref=None):
    """area-weighted normals; faces turned to agree with ref"""
    c = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    if ref is not None:
        if (c * ref[F].mean(1)).sum() < 0: F = F[:, ::-1]; c = -c
    N = np.zeros_like(P); [np.add.at(N, F[:, k], c) for k in range(3)]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12), F
def rbox(c, size, r=.03, n=7, p=4., rot=0., bulge=0.):
    """box with soft edges (superellipsoid), tilted about x by rot"""
    a = np.linspace(-np.pi / 2, np.pi / 2, n * 2 + 1); b = np.linspace(0, 2 * np.pi, n * 4, endpoint=False); A, B = np.meshgrid(a, b, indexing='ij'); sg = lambda v, e: np.sign(v) * np.abs(v) ** e; e = 2 / p
    U = np.stack([sg(np.cos(A), e) * sg(np.cos(B), e), sg(np.sin(A), e), sg(np.cos(A), e) * sg(np.sin(B), e)], -1).reshape(-1, 3); N = np.stack([sg(np.cos(A), 2 - e) * sg(np.cos(B), 2 - e), sg(np.sin(A), 2 - e), sg(np.cos(A), 2 - e) * sg(np.sin(B), 2 - e)], -1).reshape(-1, 3) / (np.array(size) / 2)
    P = U * np.array(size) / 2; co, si = np.cos(rot), np.sin(rot); R = np.array([[1, 0, 0], [0, co, -si], [0, si, co]]); P = P @ R.T + c; N = N @ R.T; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); _, F = fixn(P, grid(len(a), len(b), True), N); return P, N, F
def sweep(pts, w, h, up=None, n=10, taper=True, p=2.6):
    """rounded bar along a line; up = normals to lean on"""
    C = np.asarray(pts, float); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); U = np.tile([0., 1, 0], (len(C), 1)) if up is None else np.asarray(up, float); S = np.cross(T, U); S /= np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-9); U = np.cross(S, T); t = np.linspace(0, 2 * np.pi, n, endpoint=False); e = 2 / p
    ca, sa = np.sign(np.cos(t)) * np.abs(np.cos(t)) ** e, np.sign(np.sin(t)) * np.abs(np.sin(t)) ** e; P = (C[:, None] + S[:, None] * (ca * w / 2)[None, :, None] + U[:, None] * (sa * h / 2)[None, :, None]).reshape(-1, 3); F = grid(len(C), n, True)
    for i, s in ((0, 1), (len(C) - 1, -1)): k = len(P); P = np.r_[P, C[i][None]]; j = np.arange(n); f = np.stack([np.full(n, k), i * n + j, i * n + (j + 1) % n], 1); F = np.r_[F, f if s > 0 else f[:, ::-1]]
    ref = np.r_[(S[:, None] * ca[None, :, None] + U[:, None] * sa[None, :, None]).reshape(-1, 3), -T[:1], T[-1:]]; N, F = fixn(P, F, ref); return P, N, F
def lathe(prof, n=64, sharp=()):
    """profile [(x, r)] turned about the x axis; x points out of the car, profile from the back to the front round the outside"""
    pr = np.array(prof, float); t = np.linspace(0, 2 * np.pi, n, endpoint=False); P = np.stack([np.repeat(pr[:, :1], n, 1), pr[:, 1:] * np.cos(t), pr[:, 1:] * np.sin(t)], -1).reshape(-1, 3); d = np.gradient(pr, axis=0); nn = np.stack([-d[:, 1], d[:, 0]], 1); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
    N = np.stack([np.repeat(nn[:, :1], n, 1), nn[:, 1:] * np.cos(t), nn[:, 1:] * np.sin(t)], -1).reshape(-1, 3); return P, N, fixn(P, grid(len(pr), n, True), N)[1]
