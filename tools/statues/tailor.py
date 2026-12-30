# Tailored clothes and carved heads. The Rocketbox bodies already wear cut jackets and trousers: here they are the armature, taken as clay a little fuller than they are,
# and the sculptor's work is done in the distance field: folds as strokes (each with a crest, a taper and a hollow beside it), lapels, edges, pockets and cuffs as applied sheets
# with a thickness, planes of the face as cuts and ridges at fixed places of the skull. Nobody is portrayed: the heads are the avatars', the planes are the same recipe with other numbers.
import numpy as np, time
import body, sculpt as K
from body import unit
from figure import Figure
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter

sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(X, f, seed=0):  # smooth value noise, -1 to 1
    q = X * f + seed * 17.3; i = np.floor(q).astype(np.int64); g = q - i; g = g * g * (3 - 2 * g); o = 0
    for k in range(8):
        c = np.array([k >> 2 & 1, k >> 1 & 1, k & 1]); j = i + c; h = (j[:, 0] * 73856093 ^ j[:, 1] * 19349663 ^ j[:, 2] * 83492791 ^ seed * 2654435) & 0xffff; o = o + np.where(c, g, 1 - g).prod(1) * ((h * 40503 & 0xffff) / 32767.5 - 1)
    return o
def poly(P, x, y):  # signed distance to a polygon, negative inside
    P = np.asarray(P, float); d = np.full(len(x), 1e9); s = np.ones(len(x))
    for i in range(len(P)):
        a, b = P[i], P[i - 1]; e = b - a; w0, w1 = x - a[0], y - a[1]; t = np.clip((w0 * e[0] + w1 * e[1]) / (e @ e), 0, 1); d = np.minimum(d, (w0 - e[0] * t) ** 2 + (w1 - e[1] * t) ** 2)
        c = np.stack([y >= a[1], y < b[1], e[0] * w1 > e[1] * w0]); s = np.where(c.all(0) | (~c).all(0), -s, s)
    return s * np.sqrt(d)
def stroke(S, Q, a, b, w, h, bow=0.0, sharp=1.5, hollow=0.45):  # one fold from a to b in surface coordinates: crest height h, half width w
    a, b = np.array(a, float), np.array(b, float); e = b - a; L = np.hypot(*e); e /= L; x, y = S - a[0], Q - a[1]; t = (x * e[0] + y * e[1]) / L; n = -x * e[1] + y * e[0]; o = np.zeros_like(S); m = (t > 0) & (t < 1) & (np.abs(n) < 5 * w + abs(bow))
    t, n = t[m], n[m] - bow * 4 * t[m] * (1 - t[m]); tp = np.sin(np.pi * t ** 0.8) ** 0.7; W = w * (0.45 + 0.55 * tp); u = np.abs(n) / W; o[m] = h * tp * (np.exp(-1.1 * u ** sharp) - hollow * np.exp(-((n / W - 1.7) / 0.75) ** 2) - hollow * 0.5 * np.exp(-((n / W + 1.7) / 0.8) ** 2)); return o

class Tailor(Figure):  # the hats, beards, strips and buttons of the draped figures work here too, once write() has put the surface back
    def __init__(s, wear, head, pose, h=0.0027, full=0.004, seed=1, fat=None, skirt=0.8, neck=(), long=None):  # neck: rolls of a collar (tube radius, height, wider by); long: flare of a coat that hangs to the height skirt
        s.t0 = time.time(); s.seed = seed; s.skirt = skirt; a = s.av = body.Avatar(wear); b = body.Avatar(head); R0 = a.G[a.id['Bip01 Head']][:3, :3].copy(); C0, c0 = a.G[a.id['Bip01 Spine2']][:3, :3].copy(), a.pos('Spine2').copy(); pose(a); pose(b); s.g = np.random.default_rng(seed)
        s.HR = a.G[a.id['Bip01 Head']][:3, :3] @ np.linalg.inv(R0); s.HP = a.pos('Head').copy(); P, F, _ = body.mesh(a, parts=(0,), body_emboss=0.0004); s.CR = a.G[a.id['Bip01 Spine2']][:3, :3] @ np.linalg.inv(C0); H, HF, _ = body.mesh(b, 0.0009, parts=(1,)); hv = (H - s.HP) @ s.HR; s.top = hv[:, 1].max()
        A = np.concatenate([P, H]); lo, hi = A.min(0) - 0.045, A.max(0) + 0.045; lo[1] = -0.02; hi[1] += 0.03; lo[2] -= long or 0; hi[2] += (long or 0) * 0.5; s.clay = c = K.Clay(lo, hi, h, 0.0195); s.h = h
        nm = [a.nodes[j]['name'].replace('Bip01 ', '') for j in a.joints]; X = a.skin(); J, W = a.J, a.W
        G = [['L UpperArm', 'L Forearm'], ['R UpperArm', 'R Forearm'], ['L Thigh', 'L Calf'], ['R Thigh', 'R Calf'], ['L Hand', 'R Hand', 'L Finger', 'R Finger'], ['Foot', 'Toe'], ['Head', 'Neck']]
        T = np.stack([(W * np.array([any(k in n for k in q) for n in nm])[J]).sum(1) for q in G], 1); f = a.F[a.part == 0]; B = np.array([(i, j, 5 - i - j) for i in range(6) for j in range(6 - i)]) / 5; X = np.einsum('kb,nbd->nkd', B, X[f]).reshape(-1, 3); T = np.einsum('kb,nbd->nkd', B, T[f]).reshape(-1, T.shape[1])  # even samples: hands are finely meshed, hips are not
        if fat: P = P + body.normals(P, F) * fat(P)[:, None]  # fuller breeches
        c.solid(P, F); c.solid(H, HF, 0.003)
        if long is not None: s.hang(X[T[:, 0] + T[:, 1] + T[:, 4] < 0.25], long)
        s.nose_l = hv[np.abs(hv[:, 0]) < 0.012]; s.nose_l = s.nose_l[s.nose_l[:, 2].argmax()]; s.whole = [(P, F), (H, HF)]; s.lo, s.hi = lo, hi
        s.sockets()
        q = (H - a.pos('Spine2')) @ s.CR + c0; q = q[(q[:, 1] > 1.485) & (q[:, 1] < 1.53)]; z0, z1 = np.percentile(q[:, 2], (3, 97)); x1 = np.percentile(np.abs(q[:, 0]), 95); u = np.linspace(0, 2 * np.pi, 220)
        for w, y, e in neck: v = np.stack([np.sin(u) * (x1 + e), y - 0.5 * np.cos(u) * (z1 - z0) / 2, (z0 + z1) / 2 + np.cos(u) * ((z1 - z0) / 2 + e)], 1); c.balls((v - c0) @ s.CR.T + a.pos('Spine2'), np.full(220, w), 0.008)
        s.log('clay')
        m = (c.D > -0.009) & (c.D < 0.0185); s.i = np.nonzero(m); s.X = (np.stack(s.i, 1) * h + c.lo).astype(np.float32); s.d = c.D[m]; del m; at = cKDTree(X); O = []; T = T.astype(np.float32)
        for x in np.array_split(s.X, 24): d, j = at.query(x, k=5, workers=2); w = 1 / (d + 0.004) ** 2; w /= w.sum(1, keepdims=True); O.append((T[j] * w[..., None]).sum(1).astype(np.float32))
        w = np.concatenate(O); s.w = {k: w[:, n].copy() for n, k in enumerate(('aL', 'aR', 'lL', 'lR', 'hand', 'foot', 'head'))}
        s.w['trunk'] = np.clip(1 - w.sum(1), 0, 1); s.hx = (s.X - s.HP) @ s.HR; s.hx = s.hx.astype(np.float32); s.cx = ((s.X - a.pos('Spine2')) @ s.CR + c0).astype(np.float32); s.skin = np.zeros(len(s.X), np.float32); k = s.X[:, 1] > s.HP[1] - 0.14; s.skin[k] = cKDTree(H).query(s.X[k], workers=2)[0] < cKDTree(P).query(s.X[k], workers=2)[0]; s.log(f'{len(s.d)} cells')
        s.wear = np.clip((1 - s.skin) * (1 - s.w['hand'] * 1.6 - s.w['foot'] * 1.4), 0, 1); s.soft(1.5, s.wear); s.d -= (full + 0.0014 * noise(s.X * [1, 0.5, 1], 17, seed)) * s.wear
        z = [(a.pos(k)[1], a.pos(k)[2]) for k in ('Pelvis', 'Spine1', 'Neck')]; s.sz = s.X[:, 2] - np.interp(s.X[:, 1], *np.array(z).T); s.fwd = sst(-0.02, 0.03, s.sz); s.up = np.clip(1 - s.w['hand'] - 0.6 * (s.w['aL'] + s.w['aR']), 0, 1) * sst(skirt - 0.01, skirt + 0.015, s.X[:, 1]); s.L = {q: s.limb(q) for q in ('aL', 'aR', 'lL', 'lR')}
    def sockets(s, g=1.0, full=True, back_=0.0):  # the avatars' eyes and mouths are openings: eyeballs, and clay behind the lips (g: size of the head)
        back = lambda q: np.asarray(q, float) * g @ s.HR.T + s.HP - s.HR[:, 2] * back_; u = np.linspace(0.012, 0.050, 36); c = s.clay
        for m in (1, -1):
            for y, w in ((0.0955, 0.0125), (0.0885, 0.0118)): c.balls(back(np.stack([m * u, u * 0 + y, 0.0885 - np.where(u > 0.032, ((u - 0.032) / 0.018) ** 2 * 0.0065, ((u - 0.032) / 0.018) ** 2 * 0.0015)], 1)), np.full(36, w * g))
            c.balls(back([[m * 0.0325, 0.0965, 0.0878], [m * 0.0135, 0.0985, 0.0865]]), [0.0140 * g, 0.0125 * g], 0.003)
        if not full: return c.balls(back(np.stack([np.linspace(-0.018, 0.018, 24), np.full(24, 0.0245), 0.1045 - np.linspace(-1, 1, 24) ** 2 * 0.008], 1)), np.full(24, 0.0095 * g), 0.002)
        u = np.linspace(-0.027, 0.027, 40); c.balls(back(np.stack([u, u * 0 + 0.0245, 0.1085 - (u / 0.027) ** 2 * 0.0125], 1)), np.full(40, 0.012 * g), 0.002); u = np.linspace(-0.012, 0.012, 20); c.balls(back(np.stack([u, u * 0 + 0.0405, u * 0 + 0.1055], 1)), np.full(20, 0.0100 * g), 0.002)
    def hang(s, X, flare, top=1.0):  # the skirt of a long coat: convex round hips and legs at every height, never narrower than above, hollow at the hem
        c, h, hem = s.clay, s.h, s.skirt; a = np.linspace(0, 2 * np.pi, 56, endpoint=False); U = np.stack([np.sin(a), np.cos(a)], 1); Y = np.arange(hem - 0.02, top + 0.04, 0.02); S = np.full((len(Y), 56), -1.0)
        for k, y in enumerate(Y): q = X[np.abs(X[:, 1] - y) < 0.02][:, [0, 2]]; S[k] = (q @ U.T).max(0) if len(q) else -1
        S = np.maximum.accumulate(S[::-1], 0)[::-1] + flare * np.clip((top - Y) / (top - hem), 0, 1)[:, None] ** 1.3 - 0.016 * sst(top - 0.13, top, Y)[:, None]; S = gaussian_filter(S, (2.5, 1.2), mode=('nearest', 'wrap')); n = c.n; x, z = np.arange(n[0]) * h + c.lo[0], np.arange(n[2]) * h + c.lo[2]; G = np.stack(np.meshgrid(x, z, indexing='ij'), 2).astype(np.float32)
        for j in range(int((hem - 0.02 - c.lo[1]) / h), int((top - c.lo[1]) / h)):
            y = j * h + c.lo[1]; H = np.array([np.interp(y, Y, S[:, k]) for k in range(56)]); d = np.full(G.shape[:2], -1e9, np.float32)
            for k in range(56): np.maximum(d, G @ U[k].astype(np.float32) - np.float32(H[k]), out=d)
            if y < hem + 0.06: d = np.maximum(d, -d - 0.018)
            d = np.maximum(d, hem - y); o = c.D[:, j]; m = d < s.clay.reach; o[m] = K.smin(o[m], d[m], 0.004 + 0.012 * sst(top - 0.15, top, y))
    def carve(f, g=1.0, **k):  # planes and lines of the face on a draped figure, after bare() and before hair and beard
        s = Tailor.__new__(Tailor); s.t0 = f.t0; s.clay, s.h, s.HP, s.HR, s.top = f.clay, f.h, f.HP, f.HR, f.top; s.sockets(g); c = s.clay; a, b = c.box(s.HP + np.array([[-0.2, -0.1, -0.2], [0.2, 0.3, 0.2]]) * g, 0); q = tuple(slice(*p) for p in zip(a, b)); i = np.nonzero(np.abs(c.D[q]) < 0.015); s.i = tuple(p + o for p, o in zip(i, a))
        s.X = (np.stack(s.i, 1) * s.h + c.lo).astype(np.float32); s.d = c.D[s.i] / g; s.hx = ((s.X - s.HP) @ s.HR / g).astype(np.float32); s.skin = np.ones(len(s.X), np.float32); s.face(**k); c.D[s.i] = s.d * g; f.log('face')
    def soft(s, sig, w, passes=1):  # rub the clay smooth where w is
        s.clay.D[s.i] = s.d; s.d = s.d + (gaussian_filter(s.clay.D, sig, truncate=2.5)[s.i] - s.d) * w
    def log(s, m): print(f'  {time.time() - s.t0:6.1f}s {m}', flush=True)
    def limb(s, q):  # metres along the limb, angle round it (0: inside of the elbow, front of the leg), where the joints are
        S = q[1]; n = ('UpperArm', 'Forearm', 'Hand') if q[0] == 'a' else ('Thigh', 'Calf', 'Foot'); p = [s.av.pos(f'{S} {k}') for k in n]; m = s.w[q] > 0.02; X = s.X[m]; b = (p[0] + p[2]) / 2 - p[1] if q[0] == 'a' else s.av.pos(f'{S} Toe0') - s.av.pos(f'{S} Foot'); l = [np.linalg.norm(p[k + 1] - p[k]) for k in (0, 1)]; best = np.full(len(X), 1e9); A = np.zeros(len(X)); B = np.zeros(len(X))
        for k in (0, 1):
            e = (p[k + 1] - p[k]) / l[k]; v = X - p[k]; t = v @ e; tc = np.clip(t, -9 if k == 0 else 0, l[k] if k == 0 else 9); r = v - tc[:, None] * e; u = unit(b - e * (b @ e)); c = np.cross(e, u) * (1 if S == 'L' else -1); d = (r * r).sum(1); o = d < best; best[o] = d[o]; A[o] = (tc + k * l[0])[o]; B[o] = np.arctan2(r @ c, r @ u)[o]
        bend = np.arccos(np.clip(unit(p[1] - p[0]) @ unit(p[2] - p[1]), -1, 1)); return dict(m=m, s=A, a=B, r=np.sqrt(best), l=l, bend=bend, k=(s.w[q] * s.wear)[m])
    # ---- the three tools
    def fold(s, m, S, Q, l, k=1.0):  # l: [(from, to, half width, height, bow)]
        n = noise(s.X[m], 11, s.seed) * 0.016; o = sum(stroke(S + n, Q + n * 0.6, *q) for q in l); s.d[m] -= o * k
    def sheet(s, m, e, t):  # an applied piece of cloth t thick where e < 0, with a cut edge
        s.d[m] = np.minimum(s.d[m], np.maximum(s.d[m] - t, e))
    def cut(s, m, e, t, soft=0.0012): s.d[m] += t * (1 - sst(-soft, soft, e))
    # ---- clothes
    def sleeve(s, q, k=1.0, hem=0.024, cuff=0.0035, rib=False):
        L = s.L[q]; m, S, a, (l0, l1) = L['m'], L['s'], L['a'], L['l']; g = s.g; r = 0.05; Q = a * r; b = 0.5 + 0.6 * min(L['bend'], 1.0); F = []
        for e in (1, -1):  # creases fan out from the inside of the elbow and die on the outside
            for j, (o, h) in enumerate(((-0.034, 0.7), (-0.012, 1.0), (0.014, 0.95), (0.04, 0.65))): F.append(((l0 + o * 0.55 + g.uniform(-0.004, 0.004), -e * 0.012), (l0 + o * 2.1 + g.uniform(-0.012, 0.012), e * r * g.uniform(1.7, 2.5)), g.uniform(0.0085, 0.0115), 0.0085 * h * b, e * g.uniform(-0.01, 0.01)))
        F += [((0.05, -0.05), (0.19, 0.085), 0.013, 0.0055, 0.012), ((0.10, 0.11), (0.21, -0.01), 0.011, 0.0045, -0.01), ((0.02, 0.03), (0.13, 0.0), 0.012, 0.005, 0.008)]
        for y, h in ((0.052, 0.8), (0.078, 1.0), (0.108, 0.6)): o = g.uniform(-1, 1); F.append(((l0 + l1 - y, (o - 1.5) * r), (l0 + l1 - y - 0.02, (o + 1.3) * r), 0.0085, 0.006 * h, g.uniform(-0.008, 0.008)))
        s.fold(m, S, Q, F, k * L['k'])
        e = l0 + l1 - hem; arm = s.w[q][m] > 0.5
        if rib: t = np.abs(S - (e - 0.028)) - 0.028; s.sheet(m, np.where(arm, t, 1), 0.002); s.d[m] += np.where(arm & (t < 0), 0.0011 * (1 + np.cos(a * 34)), 0)
        elif cuff:
            s.sheet(m, np.where(arm, np.maximum(S - e, e - 0.075 - S), 1), cuff); s.cut(m, np.where(arm, np.maximum(np.abs(a - 2.2) * r - 0.0012, e - 0.055 - S), 1), 0.003)
            for j in range(3): s.sheet(m, np.where(arm, np.hypot(S - e + 0.012 + j * 0.015, (a - 2.45) * r) - 0.0052, 1), 0.0028)
    def trouser(s, q, free=False, k=1.0, crease=0.0028, breaks=1.0):
        L = s.L[q]; m, S, a, (l0, l1) = L['m'], L['s'], L['a'], L['l']; g = s.g; r = 0.07; Q = a * r; T = l0 + l1; F = []
        for y0, y1, h in ((0.15, 0.25, 1.0), (0.19, 0.34, 0.8)): F.append(((y0, -0.115), (y1, g.uniform(0.02, 0.07)), g.uniform(0.014, 0.018), 0.0085 * h, -g.uniform(0.008, 0.02)))
        for e in (1, -1):  # behind the knee, round to its sides; over a bent knee the cloth is taut and hangs from it
            for o, h in ((-0.04, 0.8), (0.0, 1.0), (0.045, 0.75)): F.append(((l0 + o + g.uniform(-0.012, 0.012), e * r * 2.9), (l0 + o * 1.6 + g.uniform(-0.03, 0.04), e * r * g.uniform(0.6, 1.5)), g.uniform(0.011, 0.016), 0.0085 * h * (1.0 if free else 0.6), e * g.uniform(-0.016, 0.016)))
        if free: F += [((l0 + 0.0, 0.035), (l0 + 0.33, 0.095), 0.017, 0.0085, -0.02), ((l0 + 0.03, -0.045), (l0 + 0.25, -0.02), 0.014, 0.006, 0.014), ((l0 - 0.2, 0.06), (l0 - 0.03, 0.015), 0.016, 0.006, 0.014)]
        else: F += [((l0 - 0.22, -0.05), (l0 + 0.03, 0.06), 0.017, 0.006, -0.02), ((l0 + 0.03, 0.1), (l0 + 0.25, 0.01), 0.015, 0.006, 0.014)]
        o = g.choice((-1, 1))
        for y, h, a0, a1 in ((0.052, 1.0, -1.5, 1.2), (0.098, 0.9, 1.9, -0.5), (0.15, 0.6, -1.3, 0.7), (0.075, 0.7, 2.9, 1.5)): F.append(((T - y - 0.012, o * a0 * r), (T - y - g.uniform(0.02, 0.055), o * a1 * r), 0.0145, 0.0098 * h * breaks, g.uniform(-0.02, 0.02)))
        L['k'] = L['k'] * (1 - sst(s.skirt - 0.03, s.skirt, s.X[m, 1]))
        s.fold(m, S, Q, F, k * L['k'])
        if crease: s.d[m] -= crease * np.exp(-(np.abs(Q + noise(s.X[m], 9, 5) * 0.006) / 0.0045) ** 1.4) * sst(0.12, 0.3, S) * (1 - sst(T - 0.17, T - 0.1, S)) * L['k'] * (1 - 0.7 * np.exp(-((S - l0) / 0.06) ** 2))
    def gather(s, q, y):  # breeches drawn into a band under the knee, stockings below
        L = s.L[q]; m, a = L['m'], L['a']; v = s.X[m, 1] - y; w = s.w[q][m] > 0.5; n = noise(np.stack([np.cos(a), np.sin(a), v * 3], 1), 1.6, 6); s.d[m] -= np.where(w, sst(-0.004, 0.012, v) * (1 - sst(0.03, 0.13, v)), 0) * (0.0035 + 0.0045 * np.cos(a * 11 + 2.6 * n)); s.sheet(m, np.where(w, np.abs(v + 0.012) - 0.011, 1), 0.004); s.d[m] += np.where(w & (v < -0.024), 0.0055 + 0.0008 * np.cos(a * 40), 0) * (1 - s.w['foot'][m])
    def torso(s, l, side=1, k=1.0):  # strokes given as front (or back) view: (x, y)
        m = s.up > 0.05; f = s.fwd[m] if side > 0 else 1 - s.fwd[m]; s.fold(m, s.cx[m, 1], s.cx[m, 0], [((a[1], a[0]), (b[1], b[0]), *r) for a, b, *r in l], k * f * (s.wear * s.up)[m])
    def panel(s, P, t, back=False):
        m = (s.up > 0.5) & (s.skin < 0.5) & (s.w['aL'] + s.w['aR'] < 0.35) & ((s.sz > 0) != back); e = poly(P, s.cx[m, 0], s.cx[m, 1]); (s.sheet if t > 0 else lambda a, b, c: s.cut(a, b, -c))(m, e, t)
    def button(s, x, y, r=0.0085, t=0.004):
        m = (s.up > 0.5) & (s.w['aL'] + s.w['aR'] < 0.35) & (s.sz > 0) & (s.w['hand'] < 0.1); d = np.hypot(s.cx[m, 0] - x, s.cx[m, 1] - y); s.sheet(m, d - r, t); s.d[m] += 0.0016 * (d < r * 0.55)
    def jacket(s, brk=1.262, welt=True, gorge=0.0, flaps=(1, -1)):  # collar, notched lapels, flaps, front edge, buttons: x to the figure's left, y up, on the chest at rest
        for m in (1, -1):
            f = lambda P: [(m * x, y + gorge) for x, y in P]; s.panel(f([(0.056, 1.50), (0.098, 1.487), (0.106, 1.466), (0.139, 1.460), (0.134, 1.415), (0.112, 1.365), (0.055, brk + 0.03), (0.006, brk), (0.003, brk + 0.012), (0.034, 1.36), (0.05, 1.43)]), 0.0045); s.panel(f([(0.074, 1.56), (0.122, 1.505), (0.103, 1.479), (0.060, 1.49), (0.056, 1.53)]), 0.0050)
            if m in flaps: s.panel([(m * 0.068, 1.022), (m * 0.160, 1.034), (m * 0.160, 0.978), (m * 0.074, 0.966)], 0.0040); s.panel([(m * 0.066, 1.032), (m * 0.162, 1.044), (m * 0.162, 1.036), (m * 0.066, 1.024)], 0.0025)
        if welt: s.panel([(0.075, 1.338), (0.135, 1.352), (0.134, 1.332), (0.076, 1.317)], 0.003)
        for y in (brk - 0.03, brk - 0.135, brk - 0.24): s.button(0.014, y)
        s.edge(brk)
        s.panel([(-0.0016, 0.99), (0.0016, 0.99), (0.0016, 0.3), (-0.0016, 0.3)], -0.007, back=True); s.panel([(-0.0012, 1.46), (0.0012, 1.46), (0.0012, 0.99), (-0.0012, 0.99)], -0.0018, back=True)  # vent and seam behind
    def edge(s, brk, low=0.0):  # the left front lies over the right
        m = (s.up > 0.5) & (s.skin < 0.5) & (s.sz > 0) & (np.abs(s.cx[:, 0]) < 0.09); x, y = s.cx[m, 0], s.cx[m, 1]; s.d[m] -= 0.0042 * sst(-0.0115, -0.0095, x) * (1 - sst(0.0, 0.075, x)) * (1 - sst(brk - 0.012, brk, y)) * sst(low - 0.004, low + 0.004, y)
    def plate(s, P, up=80, rim=False):  # a plain front stretched over what is there: a surface of second order through the high places
        x, y, z = s.cx.T; e = poly(P, x, y); m = (e < 0.018) & (s.sz > 0) & (s.skin < 0.5); B = lambda x, y: np.stack([np.ones_like(x), x, x * x, y - 1.4, (y - 1.4) ** 2, x * x * (y - 1.4)], 1); q = m & (np.abs(s.d) < s.h) & ((e > 0.002) if rim else (e < 0)); C = np.linalg.lstsq(B(x[q], y[q]), z[q], rcond=None)[0]; C[0] += np.percentile(z[q] - B(x[q], y[q]) @ C, up)
        f = (z[m] - B(x[m], y[m]) @ C) * 0.93; s.d[m] = np.where(e[m] < 0, f, s.d[m]) if rim else np.where(e[m] < 0, np.minimum(s.d[m], np.maximum(f, e[m] * 0.8)), s.d[m])
        if rim:
            for k in range(2): s.soft(4, (1 - sst(0.0, 0.014, e)) * (s.sz > 0) * (s.skin < 0.5))
    def write(s): s.clay.D[s.i] = s.d; s.log('surface')
    # ---- heads: x across, y up, z forward from the joint of the head
    def face(s, brow=1.0, nose=1.0, lines=0.6, lip=1.0, cheek=1.0, jaw=1.0, tool=0.0011, muzzle=1.0):
        x, y, z = s.hx.T; s.d = np.minimum(s.d, np.where(s.skin > 0.5, np.minimum(np.sqrt((np.abs(x) - 0.0325) ** 2 + (y - 0.0975) ** 2 + (z - 0.086) ** 2) - 0.0138, (np.sqrt((x / 0.030) ** 2 + ((y - 0.0245) / 0.011) ** 2 + ((z - 0.094) / 0.0235) ** 2) - 1) * 0.011), 1)); m = (s.skin > 0.5) & (z > 0.03) & (y > -0.03) & (y < 0.17); X, Y, Z = np.abs(x[m]), y[m], z[m]; o = np.zeros(m.sum()); G = lambda cx, cy, rx, ry, h: h * np.exp(-((X - cx) / rx) ** 2 - ((Y - cy) / ry) ** 2); f = sst(0.055, 0.085, Z); S = lambda *q, **k: stroke(Y, X, *[(p[1], p[0]) for p in q[:2]], *q[2:], hollow=k.get('hollow', 0))
        if muzzle < 1: s.d = np.minimum(s.d, np.where(s.skin > 0.5, (np.sqrt((x / 0.017) ** 2 + ((y - 0.0385) / 0.0085) ** 2 + ((z - 0.1) / 0.0165) ** 2) - 1) * 0.0085, 1)); s.soft(2.0, (s.skin > 0.5) * (z > 0.07) * np.exp(-(x / 0.018) ** 2 - ((y - 0.0385) / 0.0065) ** 2), 2)  # closes the opening of the avatar under the nose
        o += G(0.019, 0.1025, 0.0095, 0.009, -0.0020 * brow) + G(0.036, 0.0985, 0.0165, 0.0095, -0.0010) + G(0.045, 0.090, 0.012, 0.008, -0.0015)       # sockets, deepest beside the nose
        o += S((0.012, 0.113), (0.056, 0.110), 0.0062, 0.0052 * brow, -0.005) + G(0.0, 0.117, 0.016, 0.008, 0.0016 * brow)                               # brow
        o += S((0.0175, 0.0965), (0.049, 0.0965), 0.0023, 0.0034, -0.0085) + S((0.020, 0.094), (0.046, 0.0935), 0.0021, 0.0022, 0.0055)                    # lids
        o -= S((0.023, 0.1045), (0.050, 0.103), 0.0018, 0.0020, -0.006) + G(0.0335, 0.0985, 0.0028, 0.0028, 0.0026)                                     # fold of the upper lid, the drilled pupil
        o += np.where(Y < 0.112, 1, 0) * np.exp(-(X / 0.0055) ** 2) * sst(0.058, 0.07, Y) * 0.0022 * nose - G(0.0135, 0.080, 0.005, 0.014, 0.0018)         # bridge of the nose and the planes beside it
        o += G(0.0145, 0.0605, 0.0055, 0.006, 0.0032 * nose) - S((0.019, 0.069), (0.0205, 0.056), 0.002, 0.0026) - G(0.0068, 0.0525, 0.0035, 0.0026, 0.0028)  # wings, nostrils
        o -= S((0.0205, 0.063), (0.036, 0.030), 0.0038, 0.0034 * (0.5 + lines) * muzzle, 0.003); o += S((0.027, 0.064), (0.044, 0.034), 0.008, 0.0011 * (0.4 + lines), 0.003) # fold beside the mouth
        o -= S((-0.030, 0.0245), (0.030, 0.0245), 0.0021, 0.0034, 0.0) + G(0.0285, 0.0235, 0.003, 0.003, 0.0024 * muzzle) + G(0, 0.0065, 0.016, 0.0045, 0.0036)
        o += S((-0.024, 0.0302), (0.024, 0.0302), 0.0030, 0.0024 * lip, 0.0015) - G(0, 0.040, 0.02, 0.0065, 0.0022 * (1 - muzzle)) + S((-0.021, 0.0165), (0.021, 0.0165), 0.0042, 0.0032 * lip, -0.001) + G(0, -0.012, 0.017, 0.010, 0.0032 * jaw)
        o += G(0.052, 0.074, 0.016, 0.010, 0.0034 * cheek) - G(0.050, 0.043, 0.013, 0.014, 0.0034 * cheek) - G(0.062, 0.122, 0.009, 0.014, 0.0022)          # cheekbone, hollow under it, temple
        for i, yy in enumerate((0.131, 0.141, 0.150)): o -= S((-0.036 + 0.004 * i, yy), (0.034, yy + 0.001), 0.0018, 0.0021 * lines, 0.003)
        o -= S((0.006, 0.112), (0.0075, 0.124), 0.0016, 0.0026 * lines); o -= S((0.052, 0.098), (0.066, 0.102), 0.0014, 0.0020 * lines) + S((0.052, 0.095), (0.065, 0.091), 0.0014, 0.0020 * lines)
        o += tool * np.clip(noise(s.hx[m], 95, 11) * 1.6, -0.8, 0.8) * sst(0.004, 0.012, np.hypot(X - 0.033, Y - 0.098) - 0.012); s.d[m] -= o * f
    def hair(s, line=0.158, side=0.052, part=0.03, h=0.0042, sweep=0.0, wave=1.0, back=1.0, bulk=0.003, crown=9.0, cover=9.0):  # combed: grooves and crests along the way of the comb, over a body of hair with an edge
        x, y, z = s.hx.T; c = np.array([0, s.top - 0.1, -0.005]); m = (s.skin > 0.5) & (y > 0.02); P = s.hx[m] - c; th = np.arctan2(P[:, 0] - part, P[:, 1]); X, Y, Z = P.T; Y = Y + c[1]
        ed = np.interp(Z, (-0.08, -0.03, -0.018, 0.004, 0.030, 0.048, 0.062, 0.085), (0.022, 0.030, 0.050, 0.118, 0.112, 0.118 + (line - 0.158) * 0.5, 0.136 + (line - 0.158) * 0.8, line)) + 0.003 * noise(s.hx[m], 60, 4); ear = np.sqrt(((Z - 0.004) / 0.024) ** 2 + ((Y - 0.083) / 0.040) ** 2); on = sst(-0.003, 0.006, Y - ed) * np.where(np.abs(X) > side, sst(0.95, 1.25, ear), 1)
        w = noise(np.stack([Z * 0.8, th * 0.02, X * 0], 1), 28, 7) * 0.09 * wave; u = th + w + sweep * Z; r1 = np.sin(u * 23 + 2.2 * noise(s.hx[m], 26, 8)); r2 = np.sin(u * 58 + 2.5 * noise(s.hx[m], 40, 9)); side_ = sst(0.7, 1.1, np.abs(th)); v = (Z * 0.75 - Y * 0.6) if back else Z
        q1 = np.sin(v * 330 + 3.0 * noise(s.hx[m], 24, 12)); q2 = np.sin(v * 800 + 2.5 * noise(s.hx[m], 40, 13)); A = (1 - side_) * (np.abs(r1) ** 0.6 * np.sign(r1) * 0.65 + r2 * 0.35) + side_ * (np.abs(q1) ** 0.6 * np.sign(q1) * 0.6 + q2 * 0.4)
        on = on * np.where(Y > crown, sst(0.0, 0.01, np.hypot(X, Z + 0.012) - 0.062), 1)
        on = on * (1 - sst(cover - 0.012, cover, Y)); s.d[m] += 0.006 * sst(cover - 0.004, cover + 0.012, Y)  # a hat goes over it
        s.d[m] -= on * (bulk + h * 0.55 * A); s.d[m] += np.where(np.abs(P[:, 0] - part) < 0.0022, 1, 0) * on * (Z > -0.02) * (P[:, 1] > 0.05) * 0.0035
    def save(s, path, sm=0.75):
        hold = s.clay; s.i = s.X = s.d = s.w = s.hx = s.cx = s.L = s.skin = s.wear = s.up = s.sz = s.fwd = None; V, F, N, ao, cur = hold.extract(sm, 0.0); np.savez(path, V=V, F=F.astype(np.int32), N=N, ao=ao, cur=cur); s.log(f'{len(F)} triangles'); return V, F, N, ao, cur
