"""Shape basis for generated faces.  python basis.py ICT_DIR ASSETS WORK
ICT_DIR  ICT-FaceKit-master/FaceXModel (light model, MIT): 100 principal shapes of the human head
ASSETS   the repo's assets/ (packed Rocketbox people, MIT: every adult of one sex has the same face vertices and UVs)
Writes ASSETS/faces/gen/basis.bin: for men and women the mean face on the shared vertices, the library faces as offsets from it, and the ICT
shapes carried over by surface registration. Nothing here is fitted to a person or a photograph."""
import sys, os, json, struct, glob, numpy as np, scipy.sparse as sp
from scipy.spatial import cKDTree
from scipy.interpolate import RBFInterpolator
ICT, AS, WORK = sys.argv[1:4]; os.makedirs(WORK, exist_ok=True); os.makedirs(AS + '/faces/gen', exist_ok=True)
L68 = [int(x) for x in "1225 1888 1052 367 1719 1722 2199 1447 966 3661 4390 3927 3924 2608 3272 4088 3443 268 493 1914 2044 1401 3615 4240 4114 2734 2509 978 4527 4942 4857 1140 2075 1147 4269 3360 1507 1542 1537 1528 1518 1511 3742 3751 3756 3721 3725 3732 5708 5695 2081 0 4275 6200 6213 6346 6461 5518 5957 5841 5702 5711 5533 6216 6207 6470 5517 5966".split()]
def packed(n):
    b = open(f'{AS}/people/{n}.bin', 'rb').read(); k = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4 + k]); T = {'Int16Array': 'i2', 'Uint16Array': 'u2', 'Int8Array': 'i1', 'Uint8Array': 'u1'}
    D = [np.frombuffer(b, '<' + T[t], l, 4 + k + o) for t, o, l in h['parts']]; return D[0].reshape(-1, 3) / 12000, D[2].reshape(-1, 2).astype(int), D[5].reshape(-1, 4), D[6].reshape(-1, 3)
def ict():
    c = WORK + '/ict.npz'
    if not os.path.exists(c):
        rv = lambda p: np.array([l.split()[1:4] for l in open(p) if l.startswith('v ')], np.float32); g = ICT + '/generic_neutral_mesh.obj'; v = rv(g); F = [[int(q.split('/')[0]) - 1 for q in l.split()[1:]] for l in open(g) if l.startswith('f ')]
        T = [t for f in F for t in ([f[:3]] if len(f) == 3 else [f[:3], [f[0], f[2], f[3]]])]; x = lambda *n: sum(k * (rv(f'{ICT}/{a}.obj') - v) for a, k in n); B2 = lambda **k: x(*((f'{a}_{s}', w) for a, w in k.items() for s in 'LR')); np.savez(c, v=v, T=np.array(T), ids=np.stack([rv(f'{ICT}/identity{i:03d}.obj') - v for i in range(100)] + [B2(mouthSmile=1, cheekSquint=.6), B2(browInnerUp=.35, browOuterUp=1), B2(eyeSquint=1, cheekSquint=.4), B2(browInnerUp=.4, browDown=-.7, noseSneer=-.25, mouthSmile=.3, mouthFrown=-.15), B2(mouthSmile=.95, cheekSquint=1, mouthUpperUp=.6, mouthLowerDown=.25, eyeSquint=.3) + x(('jawOpen', .10))]))  # the last five: smile, raised brows, narrowed eyes, correction towards a neutral scan, open smile
    z = np.load(c); t = lambda a: a[..., [0, 2, 1]] * [1, -1, 1] * .01; return t(z['v']), z['T'], t(z['ids'])
def nearest(P, V, T, k=24):  # closest point on a triangle mesh, by the k nearest triangle centres
    c = cKDTree(V[T].mean(1)); _, I = c.query(P, k); A, B, C = (V[T[I]][:, :, q] for q in range(3)); p = P[:, None]
    ab, ac, ap = B - A, C - A, p - A; d1, d2 = (ab * ap).sum(-1), (ac * ap).sum(-1); bb, cc, bc = (ab * ab).sum(-1), (ac * ac).sum(-1), (ab * ac).sum(-1); D = np.maximum(bb * cc - bc * bc, 1e-18); v = (cc * d1 - bc * d2) / D; w = (bb * d2 - bc * d1) / D
    best = None
    for vv, ww in ((v, w), (np.clip(d1 / bb, 0, 1), 0 * w), (0 * v, np.clip(d2 / cc, 0, 1)), (1 - np.clip(((p - B) * (C - B)).sum(-1) / np.maximum(((C - B) ** 2).sum(-1), 1e-18), 0, 1), None)):
        if ww is None: ww = 1 - vv
        ok = (vv >= -1e-6) & (ww >= -1e-6) & (vv + ww <= 1 + 1e-6); q = A + ab * vv[..., None] + ac * ww[..., None]; d = np.where(ok, np.linalg.norm(q - p, axis=-1), 9); j = d.argmin(1); r = np.arange(len(P)); cand = (d[r, j], T[I[r, j]], np.stack([1 - vv[r, j] - ww[r, j], vv[r, j], ww[r, j]], 1), q[r, j])
        if best is None: best = [x.copy() for x in cand]
        else: s = cand[0] < best[0]; [np.copyto(b, x, where=s if x.ndim == 1 else s[:, None]) for b, x in zip(best, cand)]
    return best
def normals(V, T):
    n = np.zeros_like(V); f = V[T]; fn = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); [np.add.at(n, T[:, k], fn) for k in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
IV, IT, IDS = ict(); names = json.load(open(AS + '/people/cast.json')); info = json.load(open(AS + '/faces/faces.json')); FB = np.fromfile(AS + '/faces/faces.bin', np.uint8)
IT = IT[IT.max(1) < 9409]; IN = normals(IV, IT); sl = IV[21451:22221]; EL = IDS[:, 21451:22221].mean(1); ER = IDS[:, cKDTree(IV).query(sl * [-1, 1, 1])[1]].mean(1)  # eyeball centres per shape; the left one has x > 0 or not, settled here
if sl[:, 0].mean() < 0: EL, ER = ER, EL
out = {}; meas = {}; blob = []
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def fade(p, ey, ez, sex): d = .0 if sex == 'm' else .012; return (1 - sm(ez + .038, ez + .068, p[:, 2])) * sm(ez - .195 + d, ez - .125 + d, p[:, 2]) * (1 - sm(ey + .085, ey + .135, p[:, 1]))
for sex, ref, skip in (('m', 'Male_Adult_08', ('Security_Male_01', 'Delivery_Male_01', 'Wood_Male_01')), ('f', 'Female_Adult_01', ('Female_Adult_07',))):
    heads = [n for n in names if 'Child' not in n and ('Female' in n) == (sex == 'f') and n not in skip]; P0, U0, K0, F0 = packed(ref); h = (K0[:, 0] == 1); key = lambda u: [tuple(x) for x in (u / 40).round().astype(int)]
    maps = {}
    for n in heads: P, U, K, _ = packed(n); t = cKDTree(U[K[:, 0] == 1]); maps[n] = (P[K[:, 0] == 1], t, U[K[:, 0] == 1])
    idx = np.nonzero(h)[0]; hit = np.array([maps[n][1].query(U0[idx])[0] < 100 for n in heads]); keep = hit.mean(0) > .75; idx = idx[keep]; hit = hit[:, keep]
    X = np.stack([maps[n][0][maps[n][1].query(U0[idx])[1]] for n in heads]); mean = np.stack([np.average(X[:, i], axis=0, weights=hit[:, i]) for i in range(len(idx))]); D = np.where(hit[..., None], X - mean, 0)
    rm = -np.ones(len(P0), int); rm[idx] = np.arange(len(idx)); T = rm[F0]; T = T[T.min(1) >= 0]; W = FB[info[ref]['off']:info[ref]['off'] + info[ref]['n'] * 2].reshape(-1, 2)[idx]; eyeb = W[:, 1] == 250; inner = W[:, 1] == 220; skin = ~eyeb & ~inner; ex, ey, ez, er = info[ref]['eye']
    # weld seams, so that the registration sees one surface
    q, weld = np.unique(mean.round(5), axis=0, return_inverse=True); weld = weld.ravel(); Y = np.zeros((len(q), 3)); np.add.at(Y, weld, mean); Y /= np.bincount(weld)[:, None]; Ts = weld[T[skin[T].all(1)]]; N = normals(Y, Ts); use = np.unique(Ts)
    def ext(sel, f): s = np.nonzero(sel)[0]; return s[np.argmax(f(Y[s]))]
    S = np.zeros(len(Y), bool); S[use] = True; mid = S & (abs(Y[:, 0]) < .0025); lm = []
    nose = ext(mid & (abs(Y[:, 2] - ez + .035) < .03), lambda p: -p[:, 1]); lm.append((nose, IV[L68[30]]))
    nt = Y[nose]; mc = info[ref]['mouth']; lip = S & (N[:, 1] < .3) & (abs(Y[:, 2] - mc[2]) < .012)
    im = IV[:9409][abs(IV[:9409, 0]) < .002]; imn = im[im[:, 2] < IV[L68[57], 2] - .012]
    ch = ext(mid & (Y[:, 2] < mc[2] - .024) & (Y[:, 2] > mc[2] - .065) & (Y[:, 1] < ey + .03), lambda p: -p[:, 1] - .5 * p[:, 2]); lm.append((ch, imn[(-imn[:, 1] - .5 * imn[:, 2]).argmax()]))
    for s, o, i_, tp, bt, mk, eo in ((1, 45, 42, (43, 44), (46, 47), 54, 1), (-1, 36, 39, (37, 38), (40, 41), 48, -1)):
        c = np.array([s * ex, ey, ez]); d = np.linalg.norm(Y - c, axis=1); r = S & (d < er * 1.22) & (Y[:, 1] < c[1] - er * .3); e = r & (d < er * 1.10); lm += [(ext(e, lambda p: s * p[:, 0]), IV[L68[o]]), (ext(e, lambda p: -s * p[:, 0]), IV[L68[i_]])]
        col = np.nonzero(e & (abs(Y[:, 0] - c[0]) < .005))[0]; up = col[Y[col, 2] > c[2]]; dn = col[Y[col, 2] <= c[2]]
        if len(up): lm.append((up[Y[up, 2].argmin()], IV[list(np.array(L68)[list(tp)])].mean(0)))
        if len(dn): lm.append((dn[Y[dn, 2].argmax()], IV[list(np.array(L68)[list(bt)])].mean(0)))
        m0 = np.array([s * mc[0], mc[1], mc[2]]); ls = np.nonzero(S & (N[:, 1] < .5))[0]; lm.append((ls[np.linalg.norm(Y[ls] - m0, axis=1).argmin()], IV[L68[mk]]))
        ear = S & (Y[:, 2] > mc[2]) & (Y[:, 2] < ez + .03); iv = np.nonzero((IV[:9409, 2] > IV[L68[51], 2]))[0]; 
        if (s * Y[ear, 0]).max() > .08: lm.append((ext(ear, lambda p: s * p[:, 0]), IV[iv[(s * IV[iv, 0]).argmax()]]))
    li = np.array([a for a, _ in lm]); lt = np.array([b for _, b in lm]); A = Y[li]; k = np.sqrt(((lt - lt.mean(0)) ** 2).sum() / ((A - A.mean(0)) ** 2).sum()); u, _, vt = np.linalg.svd((lt - lt.mean(0)).T @ (A - A.mean(0))); R = u @ np.diag([1, 1, np.linalg.det(u @ vt)]) @ vt
    fwd = lambda p: (p - A.mean(0)) @ R.T * k + lt.mean(0); Z = fwd(Y); Z = Z + RBFInterpolator(fwd(A), lt - fwd(A), kernel='thin_plate_spline', smoothing=1e-7)(Z); print(sex, len(heads), 'heads', len(idx), 'verts', 'scale', round(k, 4), 'landmark residual mm', (np.linalg.norm(fwd(A) - lt, axis=1) * 1000).round(1))
    E = np.concatenate([Ts[:, [a, (a + 1) % 3]] for a in range(3)]); G = sp.coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (len(Y), len(Y))).tocsr(); G.data[:] = 1; G = sp.diags(1 / np.maximum(np.asarray(G.sum(1)).ravel(), 1)) @ G
    face = S & (Z[:, 2] > IV[:9409, 2].min() + .004)
    for it in range(30):
        NZ = normals(Z, Ts); dd, tri, bc, qp = nearest(Z, IV, IT); nn = (IN[tri] * bc[..., None]).sum(1); w = (face & (dd < .02) & ((nn * NZ).sum(1) > .4)).astype(float); d = qp - Z; d[li] = lt - Z[li]; w[li] = 6; Dm = d * w[:, None]; Q = w.copy()
        for _ in range(max(2, 26 - it)): Dm = .5 * Dm + .5 * (G @ Dm); Q = .5 * Q + .5 * (G @ Q)
        Z += Dm / np.maximum(Q, 1e-3)[:, None] * .6
    dd, tri, bc, qp = nearest(Z, IV, IT); ok = face & (dd < .006); print('   surface distance mm: median %.2f p95 %.2f, carried %.2f' % (np.median(dd[face]) * 1000, np.quantile(dd[face], .95) * 1000, ok[S].mean()))
    M = np.einsum('kvci,vc->kvi', IDS[:, tri[ok]], bc[ok]) @ R / k; oi = np.nonzero(ok)[0]; dist, nb = cKDTree(Y[oi]).query(Y, 6); ww = 1 / (dist + 1e-4) ** 2; ww /= ww.sum(1, keepdims=True); full = np.einsum('kvni,vn->kvi', M[:, nb], ww); full[:, oi] = M
    for e, q in enumerate(full[100:]):  # an expression changes fast at the lips: even it out over neighbours
        for _ in range(4 if e == 4 else 8): q[:] = .5 * q + .5 * (G @ q)
    full = full[:, weld]
    lt_ = cKDTree(mean[skin]); near = np.nonzero(skin & (np.linalg.norm((mean - np.array([0, mc[1], mc[2]])) * [.45, .6, 1], axis=1) < .014))[0]; nd_, ni_ = lt_.query(mean[near], 24)  # lips that touch stay together in a closed smile: both sides of the slit take the same way
    g_ = np.exp(-(nd_ / .0045) ** 2); g_ /= g_.sum(1, keepdims=True); k_ = np.exp(-(np.abs(mean[near, 2] - mc[2]) / .007) ** 2)[:, None]
    for q in (full[100], full[103]):
        for _ in range(3): q[near] += k_ * (np.einsum('ik,ika->ia', g_, q[skin][ni_]) - q[near])
    full[:, eyeb] = np.where(mean[eyeb][:, :1] > 0, 1, 0)[None] * (EL @ R / k)[:, None] + np.where(mean[eyeb][:, :1] > 0, 0, 1)[None] * (ER @ R / k)[:, None]
    full[:, inner] = np.repeat(full[:, skin & (np.linalg.norm(mean - np.array([0, mc[1] - .012, mc[2]]), axis=1) < .03)].mean(1)[:, None], inner.sum(), 1)
    # crown, ears' back and neck stay as they are, so every hat, hair cut and collar fits every face; the overall size of a head goes with them
    w = fade(mean, ey, ez, sex); fit = skin * (1 - w + .10)
    G4 = np.concatenate([np.stack([mean - [0, ey, ez], *(np.broadcast_to(a, mean.shape) for a in np.eye(3)), np.stack([0 * mean[:, 0], -(mean[:, 2] - ez), mean[:, 1] - ey], 1)])]); gA = (G4 * np.sqrt(fit)[None, :, None]).reshape(5, -1)
    X3, full = full[100:].copy(), full[:100]; X3[:, eyeb] = 0; lp = skin & (np.linalg.norm(mean - np.array([0, mc[1], mc[2]]), axis=1) < .022); X3[:, inner] = 0; X3[:, inner, 1] = np.maximum(np.quantile(X3[:, lp, 1], .92, axis=1), 0)[:, None] + np.array([.0028, 0, 0, .0008, .002])[:, None]  # teeth and gums only step back, as far as the lips do
    for q in (full, D): c = np.linalg.lstsq(gA.T, (q * np.sqrt(fit)[None, :, None]).reshape(len(q), -1).T, rcond=None)[0]; q -= .85 * np.einsum('gk,gvi->kvi', c, G4)
    wv = np.where(eyeb, w[eyeb].mean(), w); full *= wv[None, :, None]; D *= wv[None, :, None]; X3 *= wv[None, :, None]
    # the library faces and the forty largest shapes; offsets as bytes, one scale per shape
    order = np.argsort(-np.sqrt((full[:, skin] ** 2).sum(2).mean(1)))[:40]; B = np.concatenate([D, full[order], X3]); sc = np.abs(B).max((1, 2)) / 127; Bi = np.round(B / sc[:, None, None]).astype('i1')
    # what the sliders measure, in mm per unit of every shape
    li = cKDTree(Z).query(IV[L68])[1]; vi = np.array([np.nonzero(weld == a)[0][0] for a in li]); X_, Y_, Z_ = (B[:, vi, a] * 1000 for a in range(3)); g = lambda A, *i: A[:, list(i)].mean(1); sx = np.sign(mean[vi[45], 0])  # which side has the high landmark numbers
    ck = [np.argsort(np.linalg.norm(mean - (mean[vi[a]] * .5 + mean[vi[b]] * .5), axis=1) + 9 * ~skin)[:12] for a, b in ((3, 31), (13, 35))]
    M_ = dict(faceWidth=sx * (g(X_, 14, 15) - g(X_, 1, 2)), jawWidth=sx * (g(X_, 11, 12) - g(X_, 4, 5)), chinWidth=sx * (g(X_, 9, 10) - g(X_, 6, 7)), faceLength=g(Z_, 27) - g(Z_, 8), chinLength=g(Z_, 57) - g(Z_, 8), chinForward=g(Y_, 57) - g(Y_, 8), jawForward=g(Y_, 36, 45) - g(Y_, 8, 57),
        browHeight=g(Z_, 19, 24) - g(Z_, 36, 39, 42, 45), browDepth=g(Y_, 36, 45, 39, 42) - g(Y_, 18, 19, 24, 25), eyeSpacing=sx * (g(X_, 42, 43, 47) - g(X_, 39, 38, 40)), eyeWidth=sx * (g(X_, 45, 39) - g(X_, 42, 36)), eyeOpen=g(Z_, 37, 38, 43, 44) - g(Z_, 40, 41, 46, 47), eyeSlant=g(Z_, 36, 45) - g(Z_, 39, 42),
        noseWidth=sx * (g(X_, 35) - g(X_, 31)), noseLength=g(Z_, 27) - g(Z_, 33), noseBridge=g(Y_, 39, 42) - g(Y_, 27, 28), noseTip=g(Y_, 31, 35) - g(Y_, 30), noseHump=g(Y_, 27, 30) - g(Y_, 28, 29), noseUp=g(Z_, 30) - g(Z_, 33),
        mouthWidth=sx * (g(X_, 54) - g(X_, 48)), mouthHeight=g(Z_, 33) - g(Z_, 51), upperLip=g(Z_, 50, 52) - g(Z_, 61, 63), lowerLip=g(Z_, 65, 67) - g(Z_, 57, 56, 58), cheeks=-(B[:, ck[0], 1].mean(1) + B[:, ck[1], 1].mean(1)) * 500 + sx * (B[:, ck[1], 0].mean(1) - B[:, ck[0], 0].mean(1)) * 500)
    parts = [U0[idx].astype('<u2'), np.round(mean * 12000).astype('<i2'), Bi, W.astype('u1')]; off = []
    for p in parts: off.append(sum(len(b) for b in blob)); b = p.tobytes(); blob.append(b + b'\0' * (-len(b) % 4))
    out[sex] = dict(n=len(idx), donors=heads, shapes=len(order), scale=[float('%.4g' % x) for x in sc], off=off, eye=[round(v, 5) for v in (ex, ey, ez, er)], mouth=[round(v, 5) for v in mc]); meas[sex] = {a: b.round(3).tolist() for a, b in M_.items()}
    print('   mm rms', [round(float(np.sqrt((x[skin] ** 2).sum(1).mean()) * 1000), 2) for x in B]); print('   sd mm', {a: round(float(np.sqrt((b[len(heads):-5] ** 2).sum())), 1) for a, b in M_.items()})
    np.savez(f'{WORK}/basis_{sex}.npz', mean=mean, B=B, T=T, U=U0[idx], W=W, Z=Z, weld=weld, vi=vi)
H = json.dumps(out, separators=(',', ':')).encode(); H += b' ' * (-len(H) % 4); open(AS + '/faces/gen/basis.bin', 'wb').write(struct.pack('<I', len(H)) + H + b''.join(blob)); print('basis.bin', os.path.getsize(AS + '/faces/gen/basis.bin'))
json.dump(meas, open(os.path.dirname(os.path.abspath(__file__)) + '/measures.json', 'w'), separators=(',', ':'))
