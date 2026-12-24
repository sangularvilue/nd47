"""fit.py AVATAR... : brings the clean ICT face mesh to the shape of a Rocketbox head and finds, for every vertex, its place in the photographed skin."""
import sys, scipy.sparse as sp, scipy.sparse.csgraph as csg
from scipy.interpolate import RBFInterpolator
from common import *
M = ict(); V0, F, ids = M['v'].astype(float), M['F'], M['ids'].astype(float); SK = 11248; FS = F[(F < SK).all(1)] # skin: face, head, neck
E = np.concatenate([FS[:, [a, (a + 1) % 3]] for a in range(3)]); L = sp.coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (SK, SK)).tocsr(); L.data[:] = 1; L = sp.diags(1 / np.maximum(np.asarray(L.sum(1)).ravel(), 1)) @ L
def simil(A, B, w): # A -> B
    w = w / w.sum(); a, b = (w[:, None] * A).sum(0), (w[:, None] * B).sum(0); H = ((A - a) * w[:, None]).T @ (B - b); u, s, vt = np.linalg.svd(H); D = np.diag([1, 1, np.sign(np.linalg.det(vt.T @ u.T))]); R = vt.T @ D @ u.T; k = (s * np.diag(D)).sum() / (w[:, None] * (A - a) ** 2).sum(); return k, R, b - k * R @ a
def fit(name):
    lm = landmarks(name); kk = list(lm); G = glb(name)['head']; RV, RT, RU = G['v'], G['F'], G['uv'] * 2048
    # main island of the skin (not teeth, eyes, pony tail)
    q, w = np.unique(RU.round(1), axis=0, return_inverse=True); w = w.ravel(); g = sp.coo_matrix((np.ones(len(RT) * 2), (np.r_[w[RT[:, 0]], w[RT[:, 1]]], np.r_[w[RT[:, 1]], w[RT[:, 2]]])), (len(q), len(q))); comp = csg.connected_components(g, False)[1]
    T = RT[comp[w[RT[:, 0]]] == np.bincount(comp[w[RT[:, 0]]]).argmax()]
    a, b, c = (RU[T[:, k]] for k in range(3)); dt = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); dt = np.where(abs(dt) < 1e-9, 1e-9, dt)
    def at(p):
        v = ((p[0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (p[1] - a[:, 1])) / dt; w = ((b[:, 0] - a[:, 0]) * (p[1] - a[:, 1]) - (p[0] - a[:, 0]) * (b[:, 1] - a[:, 1])) / dt; i = np.minimum(np.minimum(v, w), 1 - v - w).argmax(); v, w = max(v[i], 0), max(w[i], 0); s = max(v + w, 1); v, w = v / s, w / s; return RV[T[i, 0]] * (1 - v - w) + RV[T[i, 1]] * v + RV[T[i, 2]] * w
    P = {k: at(p) for k, p in lm.items()}; li = [L68[k] for k in kk]; lp = [P[k] for k in kk]; RN = normals(RV, T); use = np.unique(T); mid = use[abs(RV[use, 0]) < .006]; im = lambda f, s: s[np.argmax(f(V0[s]))]; imid = np.nonzero(abs(V0[:9409, 0]) < .002)[0]
    li.append(L68[30]); lp.append(RV[mid[RV[mid, 1].argmin()]]); zl = P[57][2]; low = lambda p: -p[:, 1] - .5 * p[:, 2]; ch = mid[(RV[mid, 2] < zl - .012) & (RV[mid, 2] > zl - .05) & (RV[mid, 1] < P[33][1] + .035)]; li.append(im(low, imid[V0[imid, 2] < V0[L68[57], 2] - .012])); lp.append(RV[ch[np.argmax(low(RV[ch]))]])
    zm = P[51][2]; ez = (P[36][2] + P[45][2]) / 2; ia = np.nonzero(V0[:9409, 2] > V0[L68[51], 2])[0]
    for s in (-1, 1): r = use[(RV[use, 2] > zm - .005) & (RV[use, 2] < ez + .02) & (RV[use, 1] < .12)]; li.append(ia[(s * V0[ia, 0]).argmax()]); lp.append(RV[r[(s * RV[r, 0]).argmax()]])
    li = np.array(li); lp = np.array(lp); LW = np.r_[np.full(len(li) - 2, 6.), 1, 1]; c_ = np.zeros(100)
    for it in range(14):
        X0 = V0 + np.tensordot(c_, ids, 1); k, R, t = simil(X0[li], lp, LW); X = X0 @ (k * R).T + t; N = normals(X[:SK], FS); d, tri, bc, qp = nearest(X[:9409], RV, T); rn = (RN[T[tri]] * bc[..., None]).sum(1); ok = (d < .02) & ((rn * N[:9409]).sum(1) > .5) & (X[:9409, 2] > zm - .085); ok[li] = False
        A = np.concatenate([np.einsum('kvi,vi->vk', ids[:, :9409][:, ok] @ (k * R).T, rn[ok]) * .35, (ids[:, li] @ (k * R).T).transpose(1, 2, 0).reshape(-1, 100) * np.repeat(LW, 3)[:, None]]); y = np.concatenate([((qp - X[:9409])[ok] * rn[ok]).sum(1) * .35, (lp - X[li]).reshape(-1) * np.repeat(LW, 3)]); lam = .036; c_ = c_ + np.linalg.solve(A.T @ A + np.eye(100) * lam ** 2, A.T @ y - lam ** 2 * c_)
    X0 = V0 + np.tensordot(c_, ids, 1); k, R, t = simil(X0[li], lp, LW); X = X0 @ (k * R).T + t; txt = f'{name} scale {k:.3f} coef rms {np.sqrt((c_ ** 2).mean()):.2f} max {abs(c_).max():.2f} surface {np.median(d[ok]) * 1e3:.2f}/{np.quantile(d[ok], .95) * 1e3:.2f} mm, landmarks {(np.linalg.norm(X[li] - lp, axis=1) * 1e3).mean():.1f}'
    # what the shape space cannot say: one smooth step
    Xs = X[:SK].copy(); u, i = np.unique(Xs[li].round(4), axis=0, return_index=True); Xs += RBFInterpolator(u, (lp - Xs[li])[i], kernel='gaussian', epsilon=1 / .03, smoothing=.05)(Xs)
    ear = (abs(Xs[:, 0]) > .060) & (Xs[:, 1] > Xs[L68[2], 1] - .005) & (abs(Xs[:, 2] - (ez + zm) / 2) < .05) & (np.arange(SK) < 9409); fine = np.linalg.norm(Xs[:, None] - Xs[[L68[k] for k in (36, 39, 42, 45, 48, 54, 33, 62)]][None], axis=2).min(1)
    for it in range(24):
        N = normals(Xs, FS); d, tri, bc, qp = nearest(Xs, RV, T); rn = (RN[T[tri]] * bc[..., None]).sum(1); w = ((d < .03) & ((rn * N).sum(1) > .6) & ~ear) * np.clip((fine - .006) / .016, 0, 1); D = ((qp - Xs) * rn).sum(1)[:, None] * rn * w[:, None]; Q = w + 1e-3 # lids, lips and nostrils keep the anatomy of the clean mesh
        for _ in range(24 if it < 16 else 10): D = .5 * D + .5 * (L @ D); Q = .5 * Q + .5 * (L @ Q)
        Xs += D / Q[:, None] * .6 * np.clip(Q / .3, 0, 1)[:, None]
    d, tri, bc, qp = nearest(Xs, RV, T); txt += f' | after {np.median(d) * 1e3:.2f}/{np.quantile(d, .95) * 1e3:.2f}, landmarks {(np.linalg.norm(Xs[li] - lp, axis=1) * 1e3).mean():.1f}'
    # inner parts take the mean motion of the skin round them
    Y = X.copy(); Y[:SK] = Xs; mv = Xs - X[:SK]; idx = np.arange(len(X)); x0 = X[L68[27], 0]; left = X[:, 0] > x0; eye = ((idx >= 13294) & (idx < 14062)) | (idx >= 21451)
    def follow(sel, P_, r): w = np.exp(-(np.linalg.norm(X[:9409] - P_, axis=1) / r) ** 2); Y[sel] = X[sel] + (mv[:9409] * w[:, None]).sum(0) / w.sum()
    follow(eye & left, X[[L68[42], L68[45]]].mean(0), .014); follow(eye & ~left, X[[L68[36], L68[39]]].mean(0), .014); follow((idx >= 11248) & (idx < 13294) | (idx >= 14062) & (idx < 21451), X[L68[62]], .02)
    ds, nn = cKDTree(X[:9409]).query(X[24591:], 6); ww = 1 / (ds + 1e-4) ** 2; ww /= ww.sum(1, keepdims=True); Y[24591:] = X[24591:] + np.einsum('ij,ijk->ik', ww, mv[nn]) # tears and lashes stay on the lids
    d2, n2 = cKDTree(X[:9409]).query(X[11248:14062]); st = d2 < 1e-5; Y[11248:14062][st] = Y[n2[st]]
    # place of each skin vertex in the photograph
    uv = (RU[T[tri]] * bc[..., None]).sum(1); want = np.array([lm[a] for a in kk]); vi = [L68[a] for a in kk]; dv = want - uv[vi]; u, i = np.unique(Xs[vi].round(4), axis=0, return_index=True); uv2 = uv + np.where(np.linalg.norm(uv - want.mean(0), axis=1)[:, None] < 420, RBFInterpolator(u, dv[i], kernel='gaussian', epsilon=1 / .016, smoothing=.02)(Xs), 0)
    print(txt, 'photo shift px', np.linalg.norm(dv, axis=1).round(0).max(), 'eyes', Y[21451:22221].mean(0).round(3), Y[23021:23791].mean(0).round(3), flush=True); np.savez(f'{WORK}/fit_{name}.npz', V=Y, uv=uv2, coef=c_, A=k * R, t=t, d=d)
for n in sys.argv[1:]: fit(n)
