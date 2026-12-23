# Sculpting kit: distance-field clay (union of posed bodies, draped cloth, hair locks, primitives), a cloth simulation for the drapery,
# and mesh extraction with baked occlusion and curvature. Units: metres on a life-size figure; the page scales it.
import numpy as np, torch
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from body import unit, normals, axis_rot
import os
FAST = bool(os.environ.get('FAST'))  # rough, light previews while posing
torch.set_num_threads(1 if FAST else 2)

def sample(P, F, s):  # points and smooth normals over a mesh, about s apart
    N = normals(P, F); a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; L = np.sqrt(np.maximum(((b - a) ** 2).sum(1), np.maximum(((c - b) ** 2).sum(1), ((a - c) ** 2).sum(1)))); n = np.clip(np.ceil(L / s).astype(int), 1, 40); Q, M = [], []
    for k in np.unique(n):
        q = n == k; i, j = np.meshgrid(np.arange(k), np.arange(k), indexing='ij'); up = i + j < k; dn = i + j < k - 1
        u = np.r_[(i[up] + 1 / 3) / k, (i[dn] + 2 / 3) / k]; v = np.r_[(j[up] + 1 / 3) / k, (j[dn] + 2 / 3) / k]; w = 1 - u - v
        B = np.stack([w, u, v], 1); Q.append(np.einsum('kb,nbd->nkd', B, P[F[q]]).reshape(-1, 3)); M.append(np.einsum('kb,nbd->nkd', B, N[F[q]]).reshape(-1, 3))
    return np.concatenate(Q).astype(np.float32), unit(np.concatenate(M)).astype(np.float32)

def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.clip(k - np.abs(a - b), 0, None) / k; return np.minimum(a, b) - h * h * k * 0.25

class Clay:
    def __init__(s, lo, hi, h):
        s.h = h; s.lo = np.array(lo, float); s.n = tuple(np.ceil((np.array(hi) - s.lo) / h).astype(int) + 1); s.big = 6 * h; s.D = np.full(s.n, s.big, np.float32)
    def box(s, P, pad):
        a = np.clip(np.floor((P.min(0) - pad - s.lo) / s.h).astype(int), 0, np.array(s.n) - 1); b = np.clip(np.ceil((P.max(0) + pad - s.lo) / s.h).astype(int) + 1, 1, s.n); return a, b
    def band(s, P, r, a, b):  # cells within about r of the points
        q = np.round((P - s.lo) / s.h).astype(int) - a; dims = b - a; q = q[((q >= 0) & (q < dims)).all(1)]; m = np.zeros(dims, bool); m[q[:, 0], q[:, 1], q[:, 2]] = True; k = int(np.ceil(r / s.h)); st = ndi.generate_binary_structure(3, 1)
        return ndi.binary_dilation(m, st, iterations=k)
    def cells(s, m, a): i = np.argwhere(m); return i, ((i + a) * s.h + s.lo).astype(np.float32)
    def put(s, a, b, i, d, k, sub=False):
        ax = tuple((i + a).T); o = s.D[ax]; s.D[ax] = -smin(-o, d, k) if sub else smin(o, d.astype(np.float32), k)
    def solid(s, P, F, k=0.0, grow=0.0):  # closed-ish mesh; small openings are bridged
        Q, N = sample(P, F, s.h * 0.7); r = 5 * s.h; a, b = s.box(Q, r + s.h); m = s.band(Q, r, a, b); i, X = s.cells(m, a); d, j = cKDTree(Q).query(X, workers=2); v = X - Q[j]; pl = (v * N[j]).sum(1); d = np.where(pl < 0, -1, 1) * np.where(d < 2.5 * s.h, np.maximum(np.abs(pl), d * 0.6), d)
        lab, c = ndi.label(~m); out = np.unique(np.r_[lab[0].ravel(), lab[-1].ravel(), lab[:, 0].ravel(), lab[:, -1].ravel(), lab[:, :, 0].ravel(), lab[:, :, -1].ravel()]); inside = (~m) & ~np.isin(lab, out); s.put(a, b, i, (d - grow).astype(np.float32), k); i = np.argwhere(inside); s.put(a, b, i, np.full(len(i), -s.big, np.float32), 0)
    def sheet(s, P, F, t, k=0.0):  # cloth of half thickness t
        Q, N = sample(P, F, s.h * 0.7); r = t + 4 * s.h; a, b = s.box(Q, r + s.h); m = s.band(Q, r, a, b); i, X = s.cells(m, a); d, j = cKDTree(Q).query(X, distance_upper_bound=r * 1.6, workers=2); ok = np.isfinite(d); i, X, d, j = i[ok], X[ok], d[ok], j[ok]; pl = np.abs(((X - Q[j]) * N[j]).sum(1)); d = np.where(d < t + s.h * 1.5, np.maximum(pl, d * 0.85), d); s.put(a, b, i, (d - t).astype(np.float32), k)
    def balls(s, C, R, k=0.0, blend=0.0, sub=False):  # chain of spheres: hair, cords, fingers of cloud
        C = np.asarray(C, float); R = np.asarray(R, float); r = R.max() + 4 * s.h; a, b = s.box(C, r + s.h); m = s.band(C, r, a, b); i, X = s.cells(m, a); d, j = cKDTree(C).query(X, k=min(6, len(C)), workers=2)
        if d.ndim == 1: d, j = d[:, None], j[:, None]
        d = d - R[j]; d = d.min(1) if blend <= 0 else -blend * np.log(np.exp(-np.clip((d - d.min(1, keepdims=True)) / blend, 0, 40)).sum(1)) + d.min(1); s.put(a, b, i, d, k, sub)
    def shape(s, f, lo, hi, k=0.0, sub=False):  # f(X) -> distance
        lo, hi = np.array(lo, float), np.array(hi, float); a, b = s.box(np.stack([lo, hi]), 4 * s.h); i, X = s.cells(np.ones(b - a, bool), a); s.put(a, b, i, f(X), k, sub)
    def field(s, sm=1.0):
        D = ndi.gaussian_filter(s.D, sm) if sm else s.D.copy(); lab, c = ndi.label(D > 0); D[(D > 0) & (lab != lab[0, -1, 0])] = -s.h; return D
    def extract(s, sm=0.7, floor=None):
        from skimage.measure import marching_cubes
        D = s.field(sm)
        if floor is not None: j = int(round((floor - s.lo[1]) / s.h)); D[:, :j] = np.maximum(D[:, :j], s.h)
        lab, c = ndi.label(D < 0)
        if c > 1: sz = np.bincount(lab.ravel()); sz[0] = 0; D[(lab > 0) & (lab != sz.argmax())] = s.h
        V, F, _, _ = marching_cubes(D, 0.0); F = F[:, ::-1]
        g = np.stack([ndi.map_coordinates(np.gradient(D, axis=k), V.T, order=1) for k in range(3)], 1); N = unit(g).astype(np.float32); occ = (D < 0).astype(np.float32)
        def blur(sig):
            q = max(1, int(sig / s.h / 2.5)); o = ndi.zoom(occ, 1 / q, order=0, grid_mode=True, mode='nearest') if q > 1 else occ; o = ndi.gaussian_filter(o, sig / s.h / q, mode='constant'); return ndi.map_coordinates(o, ((V + N * 0.5) / q).T, order=1, mode='nearest')
        cur = np.clip(0.5 + (0.5 - blur(0.007)) * 1.6, 0, 1); ao = np.clip(1.25 - 1.0 * np.maximum(blur(0.022), blur(0.05) * 1.1) * 1.5, 0, 1)
        return V.astype(np.float32) * s.h + s.lo.astype(np.float32), F, N, ao.astype(np.float32), cur.astype(np.float32)

# ---------- cloth ----------
class Collider:
    def __init__(s, meshes, lo, hi, h=0.01, grow=0.004):
        c = Clay(lo, hi, h)
        for P, F in meshes: c.solid(P, F)
        s.make(c.D, c.lo, h, grow)
    def make(s, D, lo, h, grow, lim=None):
        i = D < 0; f = ndi.distance_transform_edt(~i) - ndi.distance_transform_edt(i); f = np.where(np.abs(D) < (lim or 4 * h), D, (f - np.sign(f) * 0.5) * h) - grow; f = ndi.gaussian_filter(f.astype(np.float32), 0.8); s.lo = torch.tensor(lo, dtype=torch.float32); s.h = h; s.n = f.shape
        s.V = torch.tensor(np.stack([f] + [np.gradient(f, h, axis=k) for k in range(3)], 3).reshape(-1, 4)); return s
    def at(s, X):
        g = (X - s.lo) / s.h; n = torch.tensor(s.n); g = torch.minimum(torch.clamp(g, min=0), n - 1.001); i = g.long(); f = g - i; o = 0
        for k in range(8):
            q = torch.tensor([k >> 2 & 1, k >> 1 & 1, k & 1]); w = torch.where(q.bool(), f, 1 - f).prod(-1, keepdim=True); j = i + q; o = o + w * s.V[(j[..., 0] * n[1] + j[..., 1]) * n[2] + j[..., 2]]
        return o[..., 0], torch.nn.functional.normalize(o[..., 1:], dim=-1)

def drape(X, rest, col, closed, pin=None, belt=None, levels=((0, 110, 28), (1, 55, 22), (2, 28, 16)), gravity=7.0, floor=0.0, friction=0.35, bend=0.25, damp=0.03, stiff=1.7, noise=0.004, seed=1, wind=None):
    """X: coarse grid [nv, nu, 3]; rest(level, nv, nu) -> (Lu [nv, nu], Lv [nv, nu]) rest lengths towards +u and +v; pin [nv, nu] bool; belt(X, row fraction) -> X"""
    levels = levels[:2] if FAST else levels; X = torch.tensor(np.asarray(X), dtype=torch.float32); g = torch.Generator().manual_seed(seed); X = X + torch.randn(X.shape, generator=g) * noise; dt = 1 / 60
    pin = torch.zeros(X.shape[:2], dtype=torch.bool) if pin is None else torch.tensor(pin)
    def up(A, ax, per):
        if per: B = (A + torch.roll(A, -1, ax)) / 2; return torch.stack([A, B], ax + 1).flatten(ax, ax + 1)
        n = A.shape[ax]; B = (A.narrow(ax, 0, n - 1) + A.narrow(ax, 1, n - 1)) / 2; o = torch.stack([A.narrow(ax, 0, n - 1), B], ax + 1).flatten(ax, ax + 1); return torch.cat([o, A.narrow(ax, n - 1, 1)], ax)
    for lv, steps, its in levels:
        if lv: X = up(up(X, 0, False), 1, closed); pin = up(up(pin.float(), 0, False), 1, closed) > 0.99
        nv, nu = X.shape[:2]; Lu, Lv = [torch.tensor(np.asarray(a), dtype=torch.float32) for a in rest(lv, nv, nu)]; Ld = torch.sqrt(Lu ** 2 + Lv ** 2); w = (~pin).float()[..., None]; V = torch.zeros_like(X); reach = torch.cumsum(Lv, 0) - Lv[:1]; hung = pin[0].reshape(1, -1).expand(nv, nu); top = X[0].clone(); fr = torch.linspace(0, 1, nv)[:, None]
        fam = [(0, 1, Lu, 1.0), (1, 0, Lv, 1.0), (1, 1, Ld, 0.35), (1, -1, Ld, 0.35), (0, 2, Lu * 2, bend), (2, 0, Lv * 2, bend)]; C = []
        for dv, du, L, k in fam:  # the partner of each particle, by index, so open and closed edges use the same code
            v, u = torch.meshgrid(torch.arange(nv), torch.arange(nu), indexing='ij'); v2, u2 = v + dv, u + du; ok = v2 < nv
            if closed: u2 = u2 % nu
            else: ok = ok & (u2 >= 0) & (u2 < nu)
            C.append(((v * nu + u)[ok], (v2 * nu + u2)[ok], L[ok], k, dv == 2 or du == 2))
        cnt = torch.zeros(nv * nu, 1)
        for a, b, L, k, bn in C: cnt.index_add_(0, a, torch.full((len(a), 1), k)); cnt.index_add_(0, b, torch.full((len(b), 1), k))
        wf = w.reshape(-1, 1); Pn = pin.reshape(-1)
        for st in range(steps):
            V[..., 1] -= gravity * dt
            if wind is not None: V += torch.tensor(wind, dtype=torch.float32) * dt
            V *= 1 - damp; V = V.clamp(-3, 3); Y = (X + V * dt * w).reshape(-1, 3)
            for it in range(its):
                D = torch.zeros_like(Y)
                for a, b, L, k, bn in C:
                    d = Y[b] - Y[a]; l = d.norm(dim=1).clamp(min=1e-6); e = l - L; e = torch.where(e < 0, e * (0.6 if bn else 0.9), e if not bn else e * 0); c = (d.T * (e / l * k * 0.5)).T; D.index_add_(0, a, c); D.index_add_(0, b, -c)
                Y = Y + D / cnt * stiff * wf
                if it % 4 == 3 or it == its - 1:
                    f, n = col.at(Y); q = (-f).clamp(min=0)[:, None]; Y = Y + n * q * wf; t = Y - X.reshape(-1, 3); Y = Y - torch.where(q > 0, (t - (t * n).sum(1, keepdim=True) * n) * friction, torch.zeros(1)) * wf
                    d = Y.reshape(nv, nu, 3) - top; l = d.norm(dim=2); s = torch.where(hung & (l > reach * 1.03), reach * 1.03 / l.clamp(min=1e-5), torch.ones(1)); Y = Y - (d * (1 - s)[..., None]).reshape(-1, 3) * wf  # never further from its seam than its own length
                    if floor is not None: Y[:, 1] = Y[:, 1].clamp(min=floor)
                    if belt is not None: Z = belt(Y.reshape(nv, nu, 3), fr); Y = torch.where(Pn[:, None], Y, Z.reshape(-1, 3))
            Y = Y.reshape(nv, nu, 3); V = (Y - X) / dt; X = Y
    return X.numpy().astype(float)

def grid(X, closed):  # grid of points -> mesh
    nv, nu = X.shape[:2]; m = nu if closed else nu - 1; v, u = np.meshgrid(np.arange(nv - 1), np.arange(m), indexing='ij'); u2 = (u + 1) % nu; a, b, c, d = v * nu + u, v * nu + u2, (v + 1) * nu + u2, (v + 1) * nu + u
    return X.reshape(-1, 3), np.concatenate([np.stack([a.ravel(), c.ravel(), b.ravel()], 1), np.stack([a.ravel(), d.ravel(), c.ravel()], 1)])

def ring_rest(circ, length):  # rest lengths of a tube whose girth is circ(v) and whose length is `length`
    def f(lv, nv, nu): v = np.linspace(0, 1, nv); return np.repeat((circ(v) / nu)[:, None], nu, 1), np.full((nv, nu), length / (nv - 1))
    return f

def frame(d):
    d = unit(d); a = unit(np.cross(d, [0, 0, 1] if abs(d[2]) < 0.9 else [0, 1, 0])); return d, a, np.cross(d, a)

def path(pts, n):  # smooth curve through points
    from scipy.interpolate import CubicSpline
    p = np.asarray(pts, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; return CubicSpline(t / t[-1], p)(np.linspace(0, 1, n)) if len(p) > 2 else p[0] + (p[1] - p[0]) * np.linspace(0, 1, n)[:, None]

def tube(col, pts, r, length_k=1.15, nu=24, nv=20, cuff=None, up=(0, 1, 0), **kw):
    """sleeve or trouser leg: r = [(t, radius)...] along pts; first row pinned"""
    c = path(pts, nv); T = unit(np.gradient(c, axis=0)); t = np.linspace(0, 1, nv); R = np.interp(t, *np.array(r).T); a0 = None; X = np.zeros((nv, nu, 3)); A = np.arange(nu) / nu * 2 * np.pi
    for i in range(nv):
        a = frame(T[i])[1] if a0 is None else unit(a0 - T[i] * (a0 @ T[i])); a0 = a; b = np.cross(T[i], a); X[i] = c[i] + (np.cos(A)[:, None] * a + np.sin(A)[:, None] * b) * R[i]
    kw.setdefault('gravity', 0.9); kw.setdefault('stiff', 1.85); L = np.linalg.norm(np.diff(c, axis=0), axis=1).sum() * length_k; pin = np.zeros((nv, nu), bool); pin[0] = True
    if cuff:  # the wrist end rests on the arm instead of sliding down it: cuff = half angle that touches
        q = unit(X[-1] - c[-1]) @ unit(np.array(up, float) - T[-1] * (np.array(up, float) @ T[-1])) > np.cos(cuff); Y = torch.tensor(X[-1][q], dtype=torch.float32)
        for _ in range(8): f, n = col.at(Y); Y = Y - n * (f - 0.003).clamp(-0.03, 0.03)[:, None]
        X[-1][q] = Y.numpy(); pin[-1] = q
    kw.setdefault('belt', None); return grid(drape(X, ring_rest(lambda v: 2 * np.pi * np.interp(v, *np.array(r).T), L), col, True, pin, **kw), True)

def locks(roots, flow, n, step, r0, r1, wave=0.0, freq=40.0, twist=3, col=None, lift=0.002, seed=0, strand=0.55, pull=True):
    """wavy tapering locks. roots [k,3]; flow(X, t) -> direction field; col keeps them on the surface. Each lock is `twist` strands wound together."""
    g = np.random.default_rng(seed); X = np.array(roots, float); K = len(X); ph = g.uniform(0, 6.28, K); C, R = [], []; ln = n * g.uniform(0.75, 1.1, K); P = X.copy()
    for i in range(n):
        d = unit(flow(P, i / n)); s = unit(np.cross(d, unit(np.c_[P[:, 0], P[:, 1] * 0 + 0.001, P[:, 2]]))); P = P + d * step + s * (wave * np.cos(ph + i * step * freq) * step * freq)[:, None]
        if col is not None:
            f, nn = col.at(torch.tensor(P, dtype=torch.float32)); f, nn = f.numpy(), nn.numpy(); P = P + nn * np.clip(lift - f, 0, None)[:, None] - nn * (np.clip(f - lift, 0, 0.02) * (0.35 if pull else 0))[:, None]; u = nn
        else: u = unit(np.cross(d, s))
        t = i / ln; live = t < 1; r = np.interp(np.clip(t, 0, 1), [0, 0.15, 0.7, 1], [r0 * 0.8, r0, r0 * 0.85, r1])
        for q in range(twist):
            a = q / twist * 6.283 + i * step * 28 + ph; C.append((P + (np.cos(a)[:, None] * s + np.sin(a)[:, None] * u) * (r * strand)[:, None])[live]); R.append((r * 0.62)[live])
    return np.concatenate(C), np.concatenate(R)

def capsule(a, b, ra, rb=None):
    a, b = np.array(a, float), np.array(b, float); rb = ra if rb is None else rb
    def f(X): t = np.clip(((X - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); return np.linalg.norm(X - a - t[:, None] * (b - a), axis=1) - (ra + (rb - ra) * t)
    return f
def rbox(c, half, R=np.eye(3), r=0.004):  # rounded box, columns of R are its axes
    c, half = np.array(c, float), np.array(half, float)
    def f(X): q = np.abs((X - c) @ R) - half + r; return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
    return f
