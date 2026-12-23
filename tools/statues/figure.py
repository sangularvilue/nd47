# A clothed standing figure: posed avatar, simulated robe / sleeves / mantle, hair and beard.
import numpy as np, torch, time
import body, sculpt as K
from body import unit, axis_rot
ARM = ('UpperArm', 'Forearm', 'Hand', 'Finger')

def sphere(c, r, n=24):
    a, b = np.meshgrid(np.linspace(0, np.pi, n), np.arange(n * 2) / (n * 2) * 2 * np.pi, indexing='ij'); X = np.stack([np.sin(b) * np.sin(a), np.cos(a), np.cos(b) * np.sin(a)], 2) * r + c; P, F = K.grid(X, True); return P, F[:, ::-1] if np.sum(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]) * (P[F[:, 0]] - c)) < 0 else F

class Figure:
    def __init__(s, avatar, pose, h=0.004, lo=(-1.05, -0.02, -0.55), hi=(1.05, 2.5, 0.6), emboss=0.0012, body_emboss=0.0005, levels=2, parts=(0, 1)):
        s.t0 = time.time(); h = 0.008 if K.FAST else h; levels = 1 if K.FAST else levels; s.av = a = body.Avatar(avatar); s.rest = {k: a.pos(k).copy() for k in ('Head', 'Neck', 'L UpperArm', 'R UpperArm')}; pose(a); s.P, s.F, s.part = body.mesh(a, emboss, parts, levels, body_emboss)
        s.HR = a.G[a.id['Bip01 Head']][:3, :3] @ np.linalg.inv(body.Avatar(avatar).G[a.id['Bip01 Head']][:3, :3]); s.HR /= np.cbrt(np.linalg.det(s.HR)); s.HP = a.pos('Head').copy(); hv = (s.P[s.part == 1] - s.HP) @ s.HR; s.hv = hv  # head in its own upright frame
        s.top = hv[:, 1].max(); fr = hv[np.abs(hv[:, 0]) < 0.012]; s.nose_l = fr[fr[:, 2].argmax()]; s.nose = s.HP + s.HR @ s.nose_l
        s.lo, s.hi, s.h = lo, hi, h; s.clay = K.Clay(lo, hi, h); nm = [a.nodes[j]['name'] for j in a.joints]; arm = np.array([any(k in n for k in ARM) for n in nm]); w = (a.W * arm[a.J]).sum(1)
        X = a.skin(); f = a.F[(a.part != 2)]; _, inv, wf, ok = body.weld(a.P, f); first = np.unique(np.round(a.P / 2e-5).astype(np.int64), axis=0, return_index=True)[1]; WP, wa = X[first], w[first]; wf = wf[ok]
        sh = [sphere(a.pos(f'{q} UpperArm') + [0.02 * (1 if q == 'L' else -1), -0.02, 0], 0.075) for q in 'LR']; s.trunk = [(WP, wf[(wa[wf] < 0.5).all(1)])] + sh; s.whole = [(WP, wf)]
        s.log('posed')
    def log(s, m): print(f'  {time.time() - s.t0:6.1f}s {m}', flush=True)
    def collider(s, meshes, grow=0.006, h=0.01): return K.Collider(meshes, s.lo, s.hi, h, grow)
    def bare(s, y0=None, k=0.004, keep=None):  # put the body itself in the clay (keep: filter on face centres)
        F = s.F if keep is None else s.F[keep(s.P[s.F].mean(1), s.part[s.F[:, 0]])]; s.clay.solid(s.P, F, k)
    def robe(s, col, neck=(1.5, 0.075, 0.075), circ=((0, 0.5), (0.12, 1.25), (0.35, 1.7), (1, 2.9)), length=1.62, belt=None, nu=40, nv=36, zc=0.0, neck_tilt=0.25, **kw):
        y, rx, rz = neck; a = np.arange(nu) / nu * 2 * np.pi; v = np.linspace(0, 1, nv); C = np.array(circ); c = np.interp(v, *C.T); X = np.zeros((nv, nu, 3)); y0 = np.interp(v, [0, 0.13, 1], [y, y - 0.05, y - length * 0.97 + 0.02])
        for i in range(nv): r = c[i] / (2 * np.pi); e = min(1, v[i] / 0.13); ax, az = (rx, rz) if i == 0 else (rx * (1 - e) + r * 1.12 * e, rz * (1 - e) + r * 0.85 * e); X[i] = np.stack([np.sin(a) * ax, y0[i] - np.cos(a) * neck_tilt * az * (1 - e), np.cos(a) * az + zc], 1)
        pin = np.zeros((nv, nu), bool); pin[0] = True; b = None
        if belt:  # (height, half height, slack): cinch to the body
            by, bh, sl = belt
            def b(Y, fr):
                y = Y[..., 1]; m = ((y - by).abs() < bh) & (fr < 0.75)
                f, n = col.at(Y.reshape(-1, 3)); f, n = f.reshape(y.shape), n.reshape(Y.shape); q = torch.where(m, (f - sl).clamp(min=0, max=0.03), torch.zeros(1)); return Y - n * q[..., None]
        G = K.grid(K.drape(X, K.ring_rest(lambda t: np.interp(t, *C.T), length), col, True, pin, belt=b, **kw), True); s.log('robe'); return G
    def sleeve(s, col, side, r, pts=None, length_k=1.18, inset=0.0, **kw):
        a = s.av; q = [a.pos(f'{side} {n}') for n in ('UpperArm', 'Forearm', 'Hand')]
        if pts is None: pts = [q[0] + [(-1 if side == 'L' else 1) * inset, -0.012, 0], (q[0] + q[1]) / 2, q[1], (q[1] + q[2]) / 2, q[2]]
        G = K.tube(col, pts, r, length_k, **kw); s.log(f'sleeve {side}'); return G
    def clay_collider(s, grow=0.006):  # everything modelled so far, for the next layer to lie on
        import scipy.ndimage as ndi
        q = max(1, round(0.01 / s.h)); D = ndi.uniform_filter(s.clay.D, q)[::q, ::q, ::q] if q > 1 else s.clay.D; c = K.Collider.__new__(K.Collider); return c.make(D, s.lo, s.h * q, grow, s.clay.big * 0.6)
    def cape(s, col, y, R, a0=-150, a1=150, nr=26, na=56, r0=0.07, c=(0, 0, 0), tilt=0.0, shape=None, pin_k=0.0, fold=1.0, **kw):
        """a sector of cloth round the neck, laid flat above the shoulders and dropped"""
        A = np.radians(np.linspace(a0, a1, na)); t = np.linspace(0, 1, nr); L = np.full(na, R) if shape is None else shape(np.degrees(A)); X = np.zeros((nr, na, 3))
        for i in range(nr): r = r0 + (L - r0) * t[i]; X[i] = np.stack([-np.sin(A) * r, y + np.minimum(r - r0, 0.25) * -tilt, -np.cos(A) * r], 1) + c
        pin = np.zeros((nr, na), bool); pin[0] = True
        def rest(lv, nv, nu):
            AA = np.linspace(np.radians(a0), np.radians(a1), nu); LL = np.interp(AA, A, L); r = r0 + (LL - r0) * np.linspace(0, 1, nv)[:, None]; return r * (AA[1] - AA[0]) * fold, np.repeat(((LL - r0) / (nv - 1))[None], nv, 0)
        G = K.grid(K.drape(X, rest, col, False, pin, **kw), False); s.log('mantle'); return G
    def cloth(s, *G, t=0.0045, k=0.006):
        for P, F in G: s.clay.sheet(P, F, max(t, 0.95 * s.h), k)
    def head_col(s, grow=0.0):
        if not hasattr(s, '_hc'): s._hc = {}
        if grow not in s._hc: s._hc[grow] = s.collider(s.whole, grow, 0.006)
        return s._hc[grow]
    def hlock(s, X, flow, n, step, r, wave, freq, tw, lift, seed, k, pull=True, gravity=0.0):
        """locks described in the head's own frame: X and the directions are relative to the head joint, head upright"""
        def fl(P, t): return flow((P - s.HP) @ s.HR, t) @ s.HR.T
        C, R = K.locks(s.HP + X @ s.HR.T, fl, n, step, r, r * 0.3, wave, freq, tw, s.head_col(0.0), lift, seed, pull=pull); s.clay.balls(C, R, k)
    def hair(s, n=150, length=0.42, r=0.0085, wave=0.016, seed=1, back=1.0, spread=0.02, fall=0.0, layers=2):
        """long centre-parted hair: from the parting down over the skull and on to the shoulders"""
        g = np.random.default_rng(seed); c = np.array([0, s.top - 0.105, 0.0])
        for lay in range(layers):
            t = g.uniform(-0.95, 0.42, n); sd = np.where(np.arange(n) % 2, 1, -1); th = t * 1.75; X = np.stack([sd * (0.004 + 0.016 * g.random(n)), np.cos(th) * 0.12, np.sin(th) * 0.12], 1) + c
            def flow(P, q):
                d = P - c; o = np.stack([sd * 1.0, np.full(n, -0.25), np.zeros(n)], 1); dn = np.stack([sd * spread, np.full(n, -1.0), np.where(d[:, 2] > 0.02, -0.55, -0.05) * back], 1); w = np.clip((np.abs(d[:, 0]) - 0.02) / 0.045, 0, 1)[:, None]; low = np.clip((-d[:, 1] - 0.02) / 0.1, 0, 1)[:, None]; dn = dn * (1 - low) + np.stack([sd * (spread + 0.12), np.full(n, -1.0), np.where(d[:, 2] > -0.02, fall, 0.0)], 1) * low; return o * (1 - w) + dn * w
            s.hlock(X, flow, int((length + 0.16) / 0.005), 0.005, r, wave, 62, 3, 0.004 + 0.007 * lay, seed + lay, 0.003)
        s.log('hair')
    def beard(s, n=110, length=0.10, r=0.006, wave=0.007, seed=3, fwd=0.25, wide=1.0):
        N = s.nose_l; g = np.random.default_rng(seed); an = g.uniform(-1.35, 1.35, n) * wide; hy = g.random(n); y = N[1] - 0.05 - 0.032 * hy + 0.05 * np.clip((np.abs(an) - 0.7) / 0.6, 0, 1); X = np.stack([np.sin(an) * 0.066, y, N[2] - 0.078 + np.cos(an) * 0.05], 1); keep = ~((np.abs(an) < 0.42) & (hy < 0.3)); X, an = X[keep], an[keep]
        def flow(P, t): return np.stack([np.sin(an) * 0.3 * (1 - t) - P[:, 0] * 6.0 * t, np.full(len(P), -1.0), np.full(len(P), fwd * (1 - t))], 1)
        s.hlock(X, flow, int(length / 0.004), 0.004, r, wave, 75, 3, 0.003, seed, 0.004, pull=False)
        m = 30; sd = np.where(np.arange(m) % 2, 1, -1); q = g.random(m); X = np.stack([sd * (0.002 + 0.014 * q), N[1] - 0.024 - 0.008 * g.random(m), np.full(m, N[2] - 0.02)], 1)
        s.hlock(X, lambda P, t: np.stack([sd * 1.0, np.full(m, -0.35 - 1.8 * t), np.full(m, -0.4)], 1), 14, 0.004, r * 0.72, wave * 0.4, 75, 2, 0.002, seed + 9, 0.002); s.log('beard')
    def brows(s, r=0.0035):  # carved brow and lid lines come from the texture relief; this only thickens the brow
        pass
    def front(s, x, y, d=1):  # surface depth of the clay seen from the front (d = -1: from behind)
        x, y = np.atleast_1d(x), np.atleast_1d(y); i = np.clip(np.round((x - s.lo[0]) / s.h).astype(int), 0, s.clay.n[0] - 1); j = np.clip(np.round((y - s.lo[1]) / s.h).astype(int), 0, s.clay.n[1] - 1); c = s.clay.D[i, j] < 0; k = c.shape[1] - 1 - c[:, ::-1].argmax(1) if d > 0 else c.argmax(1); return k * s.h + s.lo[2]
    def line(s, pts, n=90, d=1):  # a path given by (x, y), laid on the front of the figure
        q = K.path([(a, b, 0) for a, b in pts], n); q[:, 2] = s.front(q[:, 0], q[:, 1], d); from scipy.ndimage import uniform_filter1d as uf; q[:, 2] = uf(q[:, 2], 7, mode='nearest'); return q
    def seam(s, pts, r=0.004, sub=True, d=1, lift=0.0):
        q = s.line(pts, 260, d); q[:, 2] += lift; s.clay.balls(q, np.full(len(q), r), 0.003, sub=sub)
    def strip(s, pts, w, t=0.004, lift=0.004, d=1, k=0.003, w1=None):  # flat band (stole, lapel, tie, belt end)
        c = s.line(pts, 80, d); T = unit(np.gradient(c, axis=0)); a = unit(np.cross(T, [0, 0, 1])); W = np.linspace(w, w1 or w, 80)[:, None]; X = np.stack([c + a * W * u for u in np.linspace(-0.5, 0.5, 9)], 1); z = s.front(X[..., 0].ravel(), X[..., 1].ravel(), d).reshape(80, 9)
        from scipy.ndimage import gaussian_filter as gf; X[..., 2] = np.maximum(gf(z, (3, 1.5), mode='nearest'), z - 0.004) + lift * d; s.cloth(K.grid(X, False), t=t, k=k)
    def buttons(s, x, ys, r=0.0075):
        z = s.front(np.full(len(ys), x), np.array(ys)); s.clay.balls(np.stack([np.full(len(ys), x), ys, z - r * 0.3], 1), np.full(len(ys), r), 0.001)
    def cords(s, y, r=0.008, x=0.05, length=0.45):  # twisted cincture with two hanging ends
        a = np.linspace(0, 2 * np.pi, 400); X = s.ring(y, a, 0.004); X = np.concatenate([X + np.stack([0 * a, np.sin(a * 60 + p), 0 * a], 1) * r * 0.5 for p in (0, np.pi)]); s.clay.balls(X, np.full(len(X), r * 0.8), 0.003)
        for q in (0, 0.028): L = s.line([(x + q, y), (x + q + 0.012, y - length * 0.5), (x + q + 0.004, y - length)], 200); L[:, 2] += r * 0.7; s.clay.balls(L, r * (0.8 + 0.12 * np.sin(np.arange(200) * 0.9)), 0.002); e = L[-1]; s.clay.balls(np.linspace(e, e - [0, 0.06, 0], 12), np.linspace(0.011, 0.016, 12), 0.003)
    def ring(s, y, a, lift=0.0):  # horizontal section of the clay as seen from outside
        j = int(round((y - s.lo[1]) / s.h)); D = s.clay.D[:, j]; r = np.linspace(0.45, 0.02, 220); cx, cz = 0.0, 0.0; X = np.sin(a)[:, None] * r + cx; Z = np.cos(a)[:, None] * r + cz; i = np.clip(np.round((X - s.lo[0]) / s.h).astype(int), 0, D.shape[0] - 1); k = np.clip(np.round((Z - s.lo[2]) / s.h).astype(int), 0, D.shape[1] - 1); q = r[(D[i, k] < 0).argmax(1)]; from scipy.ndimage import gaussian_filter1d as g1; q = g1(q, 6, mode='wrap') + lift; return np.stack([np.sin(a) * q, np.full(len(a), y), np.cos(a) * q], 1)
    def shorthair(s, n=300, length=0.05, r=0.0055, seed=5, lift=0.003, wave=0.004, bald=0.0):  # combed short hair
        c = np.array([0, s.top - 0.1, 0.0]); g = np.random.default_rng(seed); a = g.uniform(-np.pi, np.pi, n); e = g.uniform(0.02, 1.0, n) ** 0.7 * 1.55; X = np.stack([np.sin(a) * np.sin(e) * 0.1, np.cos(e) * 0.11, np.cos(a) * np.sin(e) * 0.1], 1); ok = (X[:, 2] < 0.052 + 0.02 * (X[:, 1] > 0.08)) & (X[:, 1] > np.where(X[:, 2] > -0.03, 0.0, -0.05)) & ~((np.linalg.norm(X[:, [0, 2]], axis=1) < bald) & (X[:, 1] > 0.03)); X = X[ok]; X0 = X.copy(); m = len(X)
        def flow(P, t): d = P - c; return np.stack([np.sign(d[:, 0]) * 0.5 * (np.abs(X0[:, 0]) > 0.02), -0.15 - 1.2 * np.clip(0.07 - d[:, 1], 0, 0.1) / 0.1, np.full(m, -1.0)], 1)
        s.hlock(X + c, flow, int(length / 0.004), 0.004, r, wave, 55, 2, lift, seed, 0.002); s.log('hair')
    def horns(s):
        t = np.linspace(0, 1, 24)[:, None]
        for m in (1, -1): b = np.array([m * 0.042, s.top - 0.035, 0.055]); L = b + t * 0.09 * np.array([m * 0.45, 0.85, 0.3]) + (t ** 2) * 0.02 * np.array([m * 0.3, 0, -1]); s.clay.balls(s.HP + L @ s.HR.T, 0.018 * (1 - t[:, 0] * 0.75), 0.006)
    def hat(s, kind):
        l0 = np.array([0, s.top - 0.075, 0.0]); c = s.HP + s.HR @ l0; tl = np.radians(-6)
        def loc(X): d = (X - c) @ s.HR; return np.stack([d[:, 0], d[:, 1] * np.cos(tl) - d[:, 2] * np.sin(tl), d[:, 1] * np.sin(tl) + d[:, 2] * np.cos(tl)], 1)
        def f(X):
            d = loc(X)
            if kind == 'cap':
                q = d * [1 / 0.092, 1 / 0.086, 1 / 0.112]; dome = (np.linalg.norm(q, axis=1) - 1) * 0.095; an = np.arctan2(d[:, 0], d[:, 2]) / np.pi * 3; dome += 0.0022 * np.exp(-((an - np.round(an)) / 0.03) ** 2); dome = np.minimum(dome, np.linalg.norm(d - [0, 0.086, 0], axis=1) - 0.008); dome = np.maximum(dome, -d[:, 1] - 0.012); x, z = d[:, 0], d[:, 2] - 0.085; cy = d[:, 1] - 0.004 + 1.6 * x * x + 0.18 * np.clip(z, 0, 1); bill = np.maximum(np.sqrt((x / 0.082) ** 2 + (np.clip(z, -0.03, None) / 0.088) ** 2) * 0.085 - 0.085, np.abs(cy) - 0.0045); return np.minimum(dome, np.where(z < -0.03, 1, bill))
            r = np.sqrt((d[:, 0] / 0.88) ** 2 + d[:, 2] ** 2); h = d[:, 1]; cr = np.maximum(r - (0.108 - 0.16 * np.clip(h, 0, 1)), np.maximum(-h, h - 0.105 + 0.022 * np.exp(-(d[:, 0] / 0.018) ** 2))); a = np.arctan2(d[:, 0], d[:, 2]); by = h - 0.004 - 0.5 * np.clip(np.abs(d[:, 0]) - 0.09, 0, 1) + 0.1 * np.clip(d[:, 2] - 0.09, 0, 1); brim = np.maximum(r - 0.168, np.abs(by) - 0.0045); band = np.maximum(np.abs(h - 0.018) - 0.014, r - 0.1095); return np.minimum(np.minimum(cr, brim), band)
        s.clay.shape(f, c - [0.2, 0.05, 0.22], c + [0.2, 0.16, 0.24], 0.002)
    def tablet(s, c, half, R, arch=True):
        c = np.array(c, float); w, h, t = half
        def f(X): q = (X - c) @ R; a = np.where(q[:, 1] > h - w, np.hypot(q[:, 0], q[:, 1] - (h - w)) - w, np.maximum(np.abs(q[:, 0]) - w, -q[:, 1] - h)); return np.maximum(a, np.abs(q[:, 2]) - t)
        m = max(half) * 1.5; s.clay.shape(f, c - m, c + m, 0.002)
    def save(s, path, floor=0.0, sm=0.7):
        V, F, N, ao, cur = s.clay.extract(sm, floor); np.savez(path, V=V, F=F.astype(np.int32), N=N, ao=ao, cur=cur); s.log(f'{len(F)} triangles'); return V, F, N, ao, cur

def clayshots(V, N, ao, out, H=2.05, ppm=420, face=None):
    import preview as Pv
    r = [Pv.shot(V, N, (-0.95, 0), (0.95, H), ppm * 0.55, y) for y in (0, -0.7, np.pi)]
    if face is not None: r.append(Pv.shot(V, N, (face[0] - 0.2, face[1] - 0.24), (face[0] + 0.2, face[1] + 0.24), int(ppm * 0.55 * H / 0.48 * 0.99) if False else 230, -0.5))
    Pv.row(r).save(out)
