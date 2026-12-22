"""Fits real roofs to USGS LiDAR.

Each footprint is rotated onto its dominant wall direction. Candidate wings are the rectangles between its walls and the
places where the measured roof steps. Solids (flat, gable along either axis, hip, or a hip cut off by a flat top) are then
added one at a time, always the one that brings the model closest to the LiDAR surface, until another isn't worth it:

  ax   rotation of the wing frame (radians)
  ms   wings  [cx, cy, hu, hv, eave, kind, rise, cap, color]   kind 0 flat · 1 gable, ridge along u · 2 hip
       (hu/hv half sizes in the rotated frame; cap = height where a hip is cut flat, 0 = none)
  w    walls  [x0, y0, x1, y1, z0, z1, gable]   outward normal is to the right of the direction of travel;
       gable = extra height of a triangular gable above z1 (0 = none)
All heights are metres above the building's ground level `g`.
"""
import math
import numpy as np
import shapely
from scipy import ndimage
from shapely.geometry import Polygon

CELL = 1.0          # surface raster (m)
CLIP = 3.0          # error above this doesn't get worse (chimneys, tree overhang)
LAM = 16.0          # what an extra wing has to earn (m² of 1 m error)


def dominant_angle(ring):
    a = np.asarray(ring); d = np.roll(a, -1, 0) - a
    L = np.hypot(d[:, 0], d[:, 1]); t = np.arctan2(d[:, 1], d[:, 0]) * 4
    # weighted mode over 90°-folded directions
    best = max(range(180), key=lambda k: float((L * (np.cos(t - k / 180 * 2 * np.pi) > math.cos(math.radians(8)))).sum()))
    m = np.cos(t - best / 180 * 2 * np.pi) > math.cos(math.radians(16))
    s = (L[m] * np.exp(1j * t[m])).sum()
    return float(np.angle(s) / 4)


def rot(p, a):
    p = np.asarray(p, float); c, s = math.cos(a), math.sin(a)
    return np.stack([p[..., 0] * c + p[..., 1] * s, -p[..., 0] * s + p[..., 1] * c], -1)


def lines(v, L, tol):
    """Merge nearly equal coordinates (weighted by wall length) into grid lines."""
    o = np.argsort(v); out = []
    for i in o:
        if out and v[i] - out[-1][2] < tol:
            q = out[-1]; w = q[1] + L[i]; q[0] = (q[0] * q[1] + v[i] * L[i]) / w; q[1] = w; q[2] = v[i]
        else: out.append([v[i], L[i] + 1e-6, v[i]])
    return np.array([q[0] for q in out])


def grid_lines(rings, Zr, x0, y0):
    """Candidate wing edges: footprint walls plus the places where the measured roof steps."""
    P = np.concatenate(rings); W = np.concatenate([np.hypot(*(np.roll(r, -1, 0) - r).T) + np.hypot(*(np.roll(r, 1, 0) - r).T) for r in rings])
    out = []
    for ax in (0, 1):
        for tol in (0.7, 1.2, 2, 3, 4.5, 6):
            L = lines(P[:, ax], W, tol)
            if len(L) <= 24: break
        if Zr is not None:
            st = np.nan_to_num(np.abs(np.diff(Zr, axis=ax)), nan=0) > 1.8
            n = st.sum(1 - ax) * CELL; o = (x0, y0)[ax]
            for i in np.argsort(-n):
                if n[i] < 6 or len(L) > 30: break
                p = o + (i + 1) * CELL
                if np.abs(L - p).min() > 2.4: L = np.sort(np.append(L, p))
        out.append(L)
    return out


def models(u, v, z, hu, hv):
    """Plausible roofs for one rectangle as (kind, eave, rise, cap, turn). u, v relative to its centre."""
    h = np.bincount(np.clip((z * 2).astype(int), 0, 200)); k = int(np.argmax(np.convolve(h, [1, 1, 1], 'same')))
    near = z[np.abs(z - (k + .5) / 2) < .8]; out = [(0, float(np.median(near)) if len(near) else float(np.median(z)), 0., 0., 0)]
    if len(z) < 14 or min(hu, hv) < 1.7: return out
    A = [(1, hv - np.abs(v), hv, 0, hu), (1, hu - np.abs(u), hu, 1, hv)]
    A.append((2, np.minimum(hv - np.abs(v), hu - np.abs(u)), min(hu, hv), 0, 99))
    for kind, d, half, turn, along in A:
        if kind == 1 and (half > 13 or half > 2 * along): continue
        for c in ([None] if kind == 1 else [None, .3, .5, .7]):
            if half * (c or 1) > 9: continue
            dd = d if c is None else np.minimum(d, half * c); w = np.ones(len(z), bool); ok = True
            for _ in range(4):
                if w.sum() < 10 or np.ptp(dd[w]) < .8: ok = False; break
                x, y = dd[w], z[w]; mx, my = x.mean(), y.mean(); s = ((x - mx) * (y - my)).sum() / ((x - mx) ** 2).sum(); e = my - s * mx
                r = np.abs(z - e - s * dd); w = r < max(.5, 2 * np.median(r))
            if not ok or not .25 < s < 2.6 or half * (c or 1) * s < 1.1: continue
            out.append((kind, float(e), float(half * s), float(e + half * c * s) if c else 0., turn))
    return out


def pad2(q): return np.pad(np.cumsum(np.cumsum(q, 0), 1), ((1, 0), (1, 0)))


def surface(m, u, v, hu, hv):
    kind, e, rise, cap, turn = m
    if kind == 0: return np.full(u.shape, e)
    d = (hv - np.abs(v), hu - np.abs(u))
    if kind == 1: q, half = (d[0], hv) if turn == 0 else (d[1], hu)
    else: q, half = np.minimum(*d), min(hu, hv)
    h = e + np.maximum(q, 0) * rise / half
    return np.minimum(h, cap) if cap else h


def fit(outer, holes, pts, default=None):
    """pts: (n,3) returns inside the footprint, z above ground. default: (kind, eave, pitch) when there is no LiDAR."""
    poly = Polygon(outer, holes)
    if not poly.is_valid: poly = poly.buffer(0)
    if poly.geom_type != 'Polygon' or poly.area < 8: return None
    a = dominant_angle(outer); pr = Polygon(rot(poly.exterior.coords, a), [rot(r.coords, a) for r in poly.interiors])
    rings = [np.array(pr.exterior.coords)[:-1]] + [np.array(r.coords)[:-1] for r in pr.interiors]
    x0, y0, x1, y1 = pr.bounds; x0 -= CELL; y0 -= CELL
    nx, ny = int(math.ceil((x1 - x0) / CELL)) + 1, int(math.ceil((y1 - y0) / CELL)) + 1
    U = x0 + (np.arange(nx) + .5) * CELL; V = y0 + (np.arange(ny) + .5) * CELL
    shapely.prepare(pr); gu, gv = np.meshgrid(U, V, indexing='ij'); ins = shapely.contains_xy(pr, gu, gv)
    if ins.sum() < 6: return None
    Z = None
    if default is None:
        if len(pts) < 8: return None
        q = rot(pts[:, :2], a); i = np.clip(((q - [x0, y0]) / CELL).astype(int), 0, [nx - 1, ny - 1]); key = i[:, 0] * ny + i[:, 1]
        o = np.lexsort((pts[:, 2], key)); ks, st, n = np.unique(key[o], return_index=True, return_counts=True)
        Z = np.full(nx * ny, np.nan); Z[ks] = pts[o, 2][st + n // 2]; Z = Z.reshape(nx, ny); Z[~ins] = np.nan
        if np.isfinite(Z).sum() < 6: return None
        miss = ins & ~np.isfinite(Z)
        if miss.any():
            near = ndimage.distance_transform_edt(~np.isfinite(Z), return_indices=True)[1]; Z[miss] = Z[near[0][miss], near[1][miss]]
        Z = np.where(ins, Z, np.nan)
    X, Y = grid_lines(rings, Z, x0, y0)
    pre = np.pad(np.cumsum(np.cumsum(ins, 0), 1), ((1, 0), (1, 0)))
    span = lambda L, o, n: [(p, r, max(0, int(round((p - o) / CELL))), min(n, int(round((r - o) / CELL)))) for i, p in enumerate(L) for r in L[i + 1:] if r - p > 1.4]
    R = []
    for p, r, i0, i1 in span(X, x0, nx):
        for s, t, j0, j1 in span(Y, y0, ny):
            n = (i1 - i0) * (j1 - j0)
            if n < 4: continue
            k = pre[i1, j1] - pre[i0, j1] - pre[i1, j0] + pre[i0, j0]
            if k > .82 * n: R.append((p, r, s, t, i0, i1, j0, j1, k))
    if not R: return None
    R.sort(key=lambda r: -r[8])
    if default is not None: return cover(R[:2500], ins, default, a, pr, U, V)
    T = np.where(ins, Z, 0.); lim = np.where(ins, CLIP, 2.); S = np.zeros((nx, ny)); out = []
    # standing proud of the real roof is worse than a missing bit
    bad = lambda t, h, l: np.where(h > t + .4, np.minimum(1.8 * (h - t), 1.8 * l), np.minimum(t - h, l).clip(0)) + .15 * np.minimum(np.abs(h - t), 1)
    err = bad(T, S, lim); box = np.array([r[4:8] for r in R])
    for _pass in range(5):
        # wings worth testing: the largest ones that are still mostly wrong
        w = pad2(ins & (np.abs(T - S) > .8)); i0, i1, j0, j1 = box.T
        k = (w[i1, j1] - w[i0, j1] - w[i1, j0] + w[i0, j0]); ok = np.nonzero(k > .55 * (i1 - i0) * (j1 - j0))[0]; ok = ok[np.argsort(-k[ok])]
        if len(ok) > 900: ok = np.concatenate([ok[:450], ok[450:][::max(1, (len(ok) - 450) // 450)]])
        C = []
        for r in (R[i] for i in ok):
            hu, hv = (r[1] - r[0]) / 2, (r[3] - r[2]) / 2; s = np.s_[r[4]:r[5], r[6]:r[7]]; m = ins[s]
            u, v = gu[s] - (r[0] + r[1]) / 2, gv[s] - (r[2] + r[3]) / 2
            for mo in models(u[m], v[m], T[s][m], hu, hv):
                if mo[1] > 1.9: C.append((r, mo, s, surface(mo, u, v, hu, hv)))
        n0 = len(out); sc = np.full(len(C), 1e9)
        while len(out) < 40 and len(out) - n0 < 9:        # lazy greedy: gains only shrink, near enough
            best = None
            for i in np.argsort(-sc):
                if best and sc[i] <= best[0]: break
                r, mo, s, h = C[i]; new = bad(T[s], np.maximum(S[s], h), lim[s])
                sc[i] = (err[s] - new).sum() * CELL ** 2 - LAM * (1 if mo[0] == 0 else 1.15) - .02 * h.size
                if best is None or sc[i] > best[0]: best = (sc[i], i)
            if best is None or best[0] <= 0: break
            r, mo, s, h = C[best[1]]; S[s] = np.maximum(S[s], h); err[s] = bad(T[s], S[s], lim[s]); out.append((r, mo)); sc[best[1]] = -1e9
            sc += 4 * (sc > -1e8)
        if len(out) == n0: break
    left = ins & (S == 0)                                # every part of the footprint gets a roof
    for r in R:
        s = np.s_[r[4]:r[5], r[6]:r[7]]; n = left[s].sum()
        if n > max(3, .5 * (r[5] - r[4]) * (r[7] - r[6])):
            z = float(np.median(T[s][left[s]])); left[s] = False; S[s] = np.maximum(S[s], z)
            if z > 1.9: out.append((r, (0, z, 0., 0., 0)))
    if not out: return None
    return finish(out, a, S, T, ins)


def cover(R, ins, default, a, pr, U, V):
    kind, eave, pitch = default; left = ins.copy(); out = []; n0 = ins.sum()
    for _ in range(9):
        k = [left[r[4]:r[5], r[6]:r[7]].sum() for r in R]; i = int(np.argmax(np.array(k) + 1e-3 * np.array([r[8] for r in R])))
        if k[i] < max(4, .012 * n0): break
        r = R[i]; hu, hv = (r[1] - r[0]) / 2, (r[3] - r[2]) / 2; half = min(hu, hv); left[r[4]:r[5], r[6]:r[7]] = False
        if not kind or half < 2 or half > 14: m = (0, eave, 0., 0., 0)
        elif half > 9: m = (2, eave, half * pitch, eave + 4.5, 0)
        else: m = (1, eave, half * pitch, 0., 0 if hu >= hv else 1)
        out.append((r, m))
    return finish(out, a, None, None, ins) if out else None


def finish(out, a, S, T, ins):
    ms = [dict(u0=r[0], u1=r[1], v0=r[2], v1=r[3], k=m[0], e=max(2.2, m[1]), r=m[2], cap=m[3], t=m[4]) for r, m in out]
    snap(ms); e = float(np.minimum(np.abs(S - T)[ins], CLIP).mean()) if S is not None else 0.
    return dict(ax=a, m=ms, w=walls(ms, a), err=e, top=max(max(o['e'], o['cap'] or o['e'] + o['r']) for o in ms))


def snap(ms):
    """Wings whose eaves are within 0.7 m share one eave line, as built."""
    ms.sort(key=lambda o: -(o['u1'] - o['u0']) * (o['v1'] - o['v0'])); lv = []
    for o in ms:
        for e in lv:
            if abs(e - o['e']) < 0.7:
                if o['cap']: o['cap'] += e - o['e']
                o['e'] = e; break
        else: lv.append(o['e'])


def walls(ms, a):
    """Outer walls plus the interior steps between wings of different height."""
    boxes = [shapely.box(o['u0'], o['v0'], o['u1'], o['v1']) for o in ms]; out = []
    top = lambda x, y, skip: max([o['e'] for i, o in enumerate(ms) if i != skip and o['u0'] - .02 < x < o['u1'] + .02 and o['v0'] - .02 < y < o['v1'] + .02] or [-1])
    done = []
    for i, o in enumerate(ms):
        E = [((o['u0'], o['v0']), (o['u1'], o['v0'])), ((o['u1'], o['v0']), (o['u1'], o['v1'])), ((o['u1'], o['v1']), (o['u0'], o['v1'])), ((o['u0'], o['v1']), (o['u0'], o['v0']))]
        for k, (p, q) in enumerate(E):
            L = math.hypot(q[0] - p[0], q[1] - p[1]); d = ((q[0] - p[0]) / L, (q[1] - p[1]) / L); n = (d[1], -d[0])
            cut = {0.0, L}
            for b in ms:
                for c in ((b['u0'], b['v0']), (b['u1'], b['v1'])):
                    s = (c[0] - p[0]) * d[0] + (c[1] - p[1]) * d[1]
                    if 0.05 < s < L - 0.05: cut.add(s)
            cut = sorted(cut); run = None; segs = []
            for s0, s1 in zip(cut, cut[1:]):
                if s1 - s0 < 0.05: continue
                s = (s0 + s1) / 2; x, y = p[0] + d[0] * s, p[1] + d[1] * s
                z0 = max(0.0, top(x + n[0] * .15, y + n[1] * .15, i))
                # another wing already draws this exact wall
                same = any(j < i and b['u0'] - .02 < x - n[0] * .15 < b['u1'] + .02 and b['v0'] - .02 < y - n[1] * .15 < b['v1'] + .02 and b['e'] >= o['e'] - .01 and
                           (abs((b['v0'], b['u1'], b['v1'], b['u0'])[k] - (p[1] if k % 2 == 0 else p[0])) < .05) for j, b in enumerate(ms))
                z0 = -1 if z0 == 0 else z0 - 0.3
                if same or z0 >= o['e'] - .35: segs.append(None); continue
                if segs and segs[-1] and abs(segs[-1][1] - s0) < 1e-6 and abs(segs[-1][2] - z0) < .05: segs[-1][1] = s1
                else: segs.append([s0, s1, z0])
            gab = o['r'] if o['k'] == 1 and (k in (1, 3)) == (o['t'] == 0) else 0
            segs = [t for t in segs if t]
            for t in segs:
                whole = t[0] < .05 and t[1] > L - .05
                out.append([p[0] + d[0] * t[0], p[1] + d[1] * t[0], p[0] + d[0] * t[1], p[1] + d[1] * t[1], t[2], o['e'], gab if whole else 0])
            if gab and not any(t[0] < .05 and t[1] > L - .05 for t in segs): out.append([*p, *q, o['e'], o['e'], gab])
    r = []
    for w in out:
        P = rot([[w[0], w[1]], [w[2], w[3]]], -a); r.append([*P[0], *P[1], *w[4:]])
    return r
