"""small helpers: implicit shapes to triangles, swept tubes, normals. Metres, y up, the player faces +z in the rest pose"""
import numpy as np
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
def unit(a): return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def step(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def normals(V, F):
    n = np.zeros_like(V); f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], f)
    return unit(n)
def grid(lo, hi, h): return [np.arange(a, b + h, h) for a, b in zip(lo, hi)]
def surf(f, lo, hi, h, snap=3):
    """the zero surface of f(x, y, z) inside a box; corners pulled on to it, normals from its slope"""
    ax = grid(lo, hi, h); D = np.stack([f(*np.meshgrid(ax[0], ax[1], [z], indexing='ij'))[..., 0] for z in ax[2]], -1).astype(np.float32); D[~np.isfinite(D)] = 1
    V, F, _, _ = marching_cubes(np.pad(D, 1, constant_values=1.), 0.); V = (V - 1) * h + np.array([a[0] for a in ax]); F = F[:, ::-1] if ((np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) * V[F[:, 0]]).sum() < 0) else F
    g = lambda P, e=h * .3: np.stack([f(*(P + d * e).T) - f(*(P - d * e).T) for d in np.eye(3)], 1) / (2 * e)
    for _ in range(snap): G = g(V); V = V - G * np.clip(f(*V.T) / np.maximum((G ** 2).sum(1), .1), -h * .5, h * .5)[:, None]
    return V, F.astype(int), unit(g(V))
def tube(P, r, n=8, cap=True, closed=False, up=None, flat=1.):
    """a round bar along points P (flat < 1: a strap, thin along up)"""
    P = np.asarray(P, float); m = len(P); T = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0)) if closed else unit(np.gradient(P, axis=0)); U = np.zeros_like(P); u = np.cross(T[0], [0, 1, .01]) if up is None else None
    for i in range(m): u = (up[i] if up is not None else u); u = unit(u - T[i] * (u @ T[i])); U[i] = u
    W = np.cross(T, U); a = np.arange(n) / n * 2 * np.pi; c, s = np.cos(a), np.sin(a); N = U[:, None] * c[None, :, None] + W[:, None] * s[None, :, None]; r = np.broadcast_to(np.asarray(r, float), (m,)); V = (P[:, None] + (U[:, None] * c[None, :, None] * flat + W[:, None] * s[None, :, None]) * r[:, None, None]).reshape(-1, 3); N = unit(U[:, None] * c[None, :, None] + W[:, None] * s[None, :, None] * flat).reshape(-1, 3); F = []
    for i in range(m if closed else m - 1):
        for k in range(n): a_, b_, c_, d_ = i * n + k, i * n + (k + 1) % n, ((i + 1) % m) * n + k, ((i + 1) % m) * n + (k + 1) % n; F += [[a_, b_, d_], [a_, d_, c_]]
    if cap and not closed:
        for i, s_ in ((0, -1), (m - 1, 1)): o = len(V); V = np.concatenate([V, P[i:i + 1] + T[i] * s_ * r[i] * .5]); N = np.concatenate([N, T[i:i + 1] * s_]); F += [[o, i * n + (k + (s_ < 0)) % n, i * n + (k + (s_ > 0)) % n] for k in range(n)]
    F = np.array(F); f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); fl = (f * N[F[:, 0]]).sum(1) < 0; F[fl] = F[fl][:, ::-1]; return V, F, N
def curve(P, m, closed=False):
    """a smooth line through points"""
    from scipy.interpolate import CubicSpline
    P = np.asarray(P, float); P = np.concatenate([P, P[:1]]) if closed else P; t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1) ** .5)]; return CubicSpline(t, P, bc_type='periodic' if closed else 'natural')(np.linspace(0, t[-1], m + 1)[:-1] if closed else np.linspace(0, t[-1], m))
class Mesh:
    """parts put together: corners, normals, region"""
    def __init__(s): s.V, s.N, s.K, s.F, s.n = [], [], [], [], 0
    def add(s, V, F, N, k, both=False):
        k = np.broadcast_to(np.asarray(k), (len(V),)).astype(np.uint8); s.V.append(V); s.N.append(N); s.K.append(k); s.F.append(F + s.n); s.n += len(V)
        if both: s.add(V - N * 1e-3, F[:, ::-1], -N, k)
    def get(s): return np.concatenate(s.V), np.concatenate(s.F), np.concatenate(s.N), np.concatenate(s.K)
