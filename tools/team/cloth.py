"""a small cloth solver: the garment starts as a skin round body and pads, gets a little too long, and settles under its weight against their distance field"""
import numpy as np
from scipy.ndimage import map_coordinates
from sd import *
class Field:
    """a distance field on a grid, looked up quickly"""
    def __init__(s, f, lo, hi, h): s.lo, s.h = np.array(lo, float), h; ax = grid(lo, hi, h); s.D = np.stack([f(*np.meshgrid(ax[0], ax[1], [z], indexing='ij'))[..., 0] for z in ax[2]], -1).astype(np.float32)
    def __call__(s, P): return map_coordinates(s.D, ((P - s.lo) / s.h).T, order=1, mode='nearest')
    def grad(s, P): return unit(np.stack([s(P + e) - s(P - e) for e in np.eye(3) * s.h * .7], 1))
def edges(F): return np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
def clip(V, F, c, A=()):
    """keeps the side where c < 0; corners new on the cut line. A: more values per corner to carry along"""
    A = [np.asarray(a, float) for a in A]; s = c < 0; k = s[F].sum(1); out = [F[k == 3]]; V = list(V); A = [list(a) for a in A]; memo = {}
    def m(a, b):
        q = (min(a, b), max(a, b))
        if q not in memo: t = c[a] / (c[a] - c[b]); memo[q] = len(V); V.append(V[a] + (V[b] - V[a]) * t); [x.append(x[a] + (x[b] - x[a]) * t) for x in A]
        return memo[q]
    new = []
    for f in F[(k == 1) | (k == 2)]:
        i = [s[q] for q in f]
        if sum(i) == 1: r = i.index(True); a, b, d = f[r], f[(r + 1) % 3], f[(r + 2) % 3]; new.append([a, m(a, b), m(a, d)])
        else: r = i.index(False); a, b, d = f[r], f[(r + 1) % 3], f[(r + 2) % 3]; p, q = m(a, b), m(a, d); new += [[p, b, d], [p, d, q]]
    F = np.concatenate([out[0], np.array(new, int).reshape(-1, 3)]); V = np.array(V); A = [np.array(a) for a in A]
    L = np.linalg.norm(V[F] - V[F[:, [1, 2, 0]]], axis=2).min(1); u, inv = np.unique(F, return_inverse=True); return (V[u], inv.reshape(-1, 3), *[a[u] for a in A]) if A else (V[u], inv.reshape(-1, 3))
def loops(F):
    """border lines of a mesh, as closed lists of corners"""
    d = {}
    for f in F: [d.__setitem__((f[k], f[(k + 1) % 3]), 1) for k in range(3)]
    nx = {a: b for a, b in d if (b, a) not in d}; out = []
    while nx:
        a, b = nx.popitem(); l = [a]
        while b != l[0] and b in nx: l.append(b); b = nx.pop(b)
        out.append(l)
    return sorted(out, key=len, reverse=True)
def tidy(V, F, f, n=6): # evens out the triangles of marching cubes, on the surface
    E = edges(F); b = np.zeros(len(V), bool); LL = loops(F); [b.__setitem__(l, True) for l in LL]
    for l in LL: # borders run smoothly
        for _ in range(25): Q = V[l]; V[l] = Q * .5 + (np.roll(Q, 1, 0) + np.roll(Q, -1, 0)) * .25
        V[l] -= f.grad(V[l]) * f(V[l])[:, None]
    for _ in range(n):
        s = np.zeros_like(V); c = np.zeros(len(V)); [np.add.at(s, E[:, i], V[E[:, 1 - i]]) for i in (0, 1)]; [np.add.at(c, E[:, i], 1) for i in (0, 1)]; M = s / c[:, None]; V = np.where(b[:, None], V, V * .4 + M * .6); V = np.where(b[:, None], V, V - f.grad(V) * f(V)[:, None])
    return V
def settle(V, F, coll, pin, longer, steps=200, it=26, g=-1.6, stiff=.35, seed=1, fric=.35, gap=.002):
    """V start, pin: weight 0 free .. 1 fixed, longer(mid, direction) -> factor for the length of an edge"""
    E = edges(F); rng = np.random.default_rng(seed); e3 = {}
    for f in F:
        for k in range(3): e3.setdefault((min(f[k], f[k - 1]), max(f[k], f[k - 1])), []).append(f[(k + 1) % 3])
    B = np.array([v for v in e3.values() if len(v) == 2]); d = V[E[:, 1]] - V[E[:, 0]]; L = np.linalg.norm(d, axis=1); fac = longer((V[E[:, 0]] + V[E[:, 1]]) / 2, d / L[:, None]); LB = np.linalg.norm(V[B[:, 1]] - V[B[:, 0]], axis=1) * np.mean(fac)
    w = 1 - pin; n = len(V); wv = rng.normal(0, 1, (14, 3)) * [26, 9, 26]; pz = rng.uniform(0, 6.28, 14); X = V + (normals(V, F) * (np.sin(V @ wv.T + pz).sum(1) * .0011)[:, None] + rng.normal(0, .0008, V.shape)) * w[:, None]; X0 = V.copy(); U = np.zeros_like(X); dt = 1 / 60; cnt = np.maximum(np.bincount(E.ravel(), minlength=n), 1); cb = np.maximum(np.bincount(B.ravel(), minlength=n), 1)
    def con(P, E, L, cnt, k):
        d = P[E[:, 1]] - P[E[:, 0]]; l = np.linalg.norm(d, axis=1); q = d * ((l - L) / np.maximum(l, 1e-9) * k * .5)[:, None]; o = np.empty_like(P)
        for a in range(3): o[:, a] = np.bincount(E[:, 0], q[:, a], n) - np.bincount(E[:, 1], q[:, a], n)
        return P + o * (w * 2.6 / cnt)[:, None]
    for s in range(steps):
        P = X + U * dt * .96; P[:, 1] += g * dt * dt * w; ease = min(1, (s + 1) / 60); Lt = L * (1 + (fac - 1) * ease)
        for _ in range(it): P = con(P, E, Lt, cnt, 1.); P = con(P, B, LB, cb, stiff)
        c = coll(P); h = np.where(c < gap)[0]
        if len(h): G = coll.grad(P[h]); P[h] += G * (gap - c[h])[:, None] * w[h][:, None]; mv = P[h] - X[h]; P[h] -= (mv - G * (mv * G).sum(1)[:, None]) * fric * w[h][:, None]
        P = P * w[:, None] + X0 * pin[:, None]; U = np.clip((P - X) / dt, -1.5, 1.5) * .97; X = P
    return X
