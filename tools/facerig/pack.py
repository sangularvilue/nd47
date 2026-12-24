"""pack.py AVATAR... : assets/facerig/face.bin.gz = the shared mesh, base heads, directions of the face space, expression shapes, contact lines and joints.
Units metres; y up, facing +z, the person's left = +x; origin = middle between the eyeballs."""
import gzip, sys, scipy.sparse as sp, scipy.sparse.csgraph as cs
from common import *
OUT = sys.argv[1]; names = sys.argv[2:]; M = ict(); V0 = M['v'].astype(float); F, T, vt = M['F'], M['T'], M['vt']; N0 = len(V0); EX = dict(zip(M['names'], M['ex'].astype(float))); up = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1); lm = L68
use = (F < 21451).all(1) | ((F >= 24591) & (F < 24999)).all(1); F = F[use]; T = T[use]; part = np.select([F[:, 0] < 9409, F[:, 0] < 11248, F[:, 0] < 13294, F[:, 0] < 14062, F[:, 0] < 17039, F[:, 0] < 21451], [0, 1, 2, 3, 4, 5], 6) # face, neck, mouth lining, eye socket, gums and tongue, teeth, tears
part = np.where(part < 2, np.floor(vt[T].mean(1)[:, 0]).astype(int), part) # the two skin tiles by their UV
gid = np.unique(F); G = -np.ones(N0, int); G[gid] = np.arange(len(gid)); Fg = G[F]; pair, inv = np.unique(np.stack([Fg.ravel(), T.ravel()], 1), axis=0, return_inverse=True); Fr = inv.reshape(-1, 3); order = np.argsort(part, kind='stable'); Fg, Fr, part = Fg[order], Fr[order], part[order]; NG = len(gid)
eyes = lambda V: (V[21451:22221].mean(0), V[23021:23791].mean(0)); c0 = [up(V0[a:b]) for a, b in ((21451, 22221), (23021, 23791))]
def ball(p):
    for _ in range(4): A = np.c_[2 * p, np.ones(len(p))]; s = np.linalg.lstsq(A, (p ** 2).sum(1), rcond=None)[0]; c = s[:3]; r = np.sqrt(s[3] + c @ c); e = abs(np.linalg.norm(p - c, axis=1) - r); p = p[e <= np.quantile(e, .8)]
    return c, r
bases, eyesB = [], []
for n in names: V = up(np.load(f'{WORK}/fit_{n}.npz')['V']); b = [ball(V[a:b]) for a, b in ((21451, 22221), (23021, 23791))]; o = (b[0][0] + b[1][0]) / 2; bases.append(V[gid] - o); eyesB.append([*(b[0][0] - o), b[0][1], *(b[1][0] - o), b[1][1]]); np.save(f'{WORK}/origin_{n}.npy', o); print(n, 'ball mm', round(b[0][1] * 1e3, 2), 'eye distance', round((b[0][0][0] - b[1][0][0]) * 1e3, 1))
gen = up(V0)[gid]; b = [ball(p) for p in c0]; og = (b[0][0] + b[1][0]) / 2; gen = gen - og; scale = np.mean([np.sqrt(((x - x.mean(0)) ** 2).sum() / ((gen - gen.mean(0)) ** 2).sum()) for x in bases])
# directions of the statistical space, freed from shift and size of the whole head, eyeballs apart
ids = up(M['ids'].astype(float)); idg = ids[:, gid]; eid = np.stack([(ids[:, 21451:22221].mean(1)), ids[:, 23021:23791].mean(1)], 1); shift = eid.mean(1); idg = idg - shift[:, None]; eid = eid - shift[:, None]
# named sliders: the smallest step in the statistical space that changes one measure and leaves the others alone; what the space has no direction for is drawn by hand
q = gen * 1e3; Lg = G[np.array(lm)]; I40 = idg[:40] * 1e3; X_, Y_, Z_ = (I40[:, Lg, a] for a in range(3)); g_ = lambda A, *i: A[:, list(i)].mean(1); nm_ = lambda pts: [int(np.argmin(np.linalg.norm(q - p, axis=1) + 99 * (gid >= 9409))) for p in pts]; cb = nm_([[s_ * 58, q[Lg[30], 1] + 12, q[Lg[36], 2] - 12] for s_ in (-1, 1)]); ck_ = nm_([[s_ * 48, q[Lg[62], 1] + 8, q[Lg[48], 2] - 14] for s_ in (-1, 1)]); br = nm_([[s_ * 30, q[Lg[19], 1] - 2, 60] for s_ in (-1, 1)]); fh = nm_([[0, 55, 30]]); eyc = eid[:40].mean(1) * 1e3; wide = lambda i: (I40[:, i[1], 0] - I40[:, i[0], 0]); er_ = np.array([(np.linalg.norm(ids[k, 21451:22221] - ids[k, 21451:22221].mean(0), axis=1)).mean() for k in range(40)])
ME = dict(faceLength=g_(Y_, 27) - g_(Y_, 8), faceWidth=g_(X_, 14, 15) - g_(X_, 1, 2), jawWidth=g_(X_, 11, 12) - g_(X_, 4, 5), jawAngle=g_(Y_, 4, 12) - g_(Y_, 8), chinWidth=g_(X_, 9, 10) - g_(X_, 6, 7), chinLength=g_(Y_, 57) - g_(Y_, 8), chinForward=g_(Z_, 8) - g_(Z_, 57), cheekbones=wide(cb) + I40[:, cb, 2].sum(1), cheekFullness=wide(ck_) + I40[:, ck_, 2].sum(1), browRidge=I40[:, br, 2].mean(1) - g_(Z_, 27), browHeight=g_(Y_, 19, 24), forehead=I40[:, fh[0], 2] - g_(Z_, 27),
  eyeSize=g_(X_, 45, 39) - g_(X_, 42, 36), eyeOpen=g_(Y_, 37, 38, 43, 44) - g_(Y_, 40, 41, 46, 47), eyeSpacing=g_(X_, 42) - g_(X_, 39), eyeTilt=g_(Y_, 36, 45) - g_(Y_, 39, 42), eyeDepth=I40[:, br, 2].mean(1) - g_(Z_, 37, 38, 43, 44), noseLength=g_(Y_, 27) - g_(Y_, 33), noseWidth=g_(X_, 35) - g_(X_, 31), noseBridge=g_(Z_, 27, 28) - g_(Z_, 39, 42), noseTip=g_(Z_, 30) - g_(Z_, 31, 35), noseHump=g_(Z_, 28, 29) - g_(Z_, 27, 30), noseUp=g_(Y_, 30) - g_(Y_, 33), mouthWidth=g_(X_, 54) - g_(X_, 48), mouthHeight=g_(Y_, 33) - g_(Y_, 51), upperLip=g_(Y_, 50, 51, 52) - g_(Y_, 61, 62, 63), lowerLip=g_(Y_, 65, 66, 67) - g_(Y_, 56, 57, 58))
an = list(ME); A_ = np.stack([ME[k] for k in an]); sd_ = np.sqrt((A_ ** 2).sum(1)); An = A_ / sd_[:, None]; C_ = An.T @ np.linalg.inv(An @ An.T + .06 * np.eye(len(an))); got = An @ C_; AX = {}
for i, k in enumerate(an): c = C_[:, i] / got[i, i] * 1.5; f_ = min(1, 2.6 / np.linalg.norm(c)); c = c * f_; AX[k] = c; cross = np.abs(got[:, i] / got[i, i]); cross[i] = 0; print(f'   {k}: {1.5 * f_ * sd_[i]:.1f} mm, step length {np.linalg.norm(c):.2f}, largest side effect {cross.max():.2f} {an[int(cross.argmax())]}')
x, y, z = q.T; ng_ = normals(gen, Fg); skn_ = gid < 11248; S_ = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); G3 = lambda c, r: np.exp(-(np.linalg.norm((q - np.array(c)) / np.array(r), axis=1)) ** 2); ly = lambda k: q[Lg[k]]; pr = {}
both = lambda c, r: G3(c, r) + G3([-c[0], c[1], c[2]], r)
pr['weight'] = ng_ * (5.5 * both([46, ly(62)[1] + 4, ly(48)[2] - 18], [22, 26, 26]) + 6 * both([40, ly(8)[1] + 8, ly(4)[2] + 14], [26, 20, 30]) + 7 * G3([0, ly(8)[1] - 14, ly(8)[2] - 32], [34, 18, 28]) + 5 * S_(ly(8)[1] - 8, ly(8)[1] - 45, y) * S_(-175, -120, y))[:, None]
sag = both([30, ly(62)[1] - 14, ly(48)[2] - 6], [12, 15, 16]); pr['age'] = np.stack([np.sign(x) * 1.2 * sag, -3.2 * sag - 1.5 * both([24, ly(48)[1], ly(48)[2]], [8, 8, 12]) - 1.3 * both([ly(45)[0] - 3, ly(45)[1] + 6, ly(45)[2]], [9, 6, 14]), .8 * sag], 1) + ng_ * (-3.2 * both([44, ly(62)[1] + 12, ly(48)[2] - 14], [14, 18, 18]) - 1.8 * both([54, 14, ly(36)[2] - 18], [12, 16, 16]) + 1.8 * sag + 1.6 * both([ly(47)[0], ly(47)[1] - 9, ly(47)[2]], [12, 4.5, 12]) - 1.6 * both([12, ly(30)[1] + 2, ly(33)[2]], [6, 14, 14]))[:, None]
earp = S_(.0600, .0680, np.abs(gen[:, 0])) * S_(ly(2)[2] + 12, ly(2)[2], z) * (gid < 9409) * S_(ly(57)[1] - 12, ly(57)[1], y) * S_(48, 32, y); ec = np.array([68, (ly(1)[1] + ly(2)[1]) / 2 + 8, ly(1)[2] - 14]); axs = np.stack([np.sign(x), 0 * x, 0 * x], 1); rel = q - np.stack([np.sign(x) * ec[0], 0 * x + ec[1], 0 * x + ec[2]], 1); pr['earSize'] = rel * [.12, .16, .16] * earp[:, None]; pr['earOut'] = np.stack([np.sign(x) * np.clip(-rel[:, 2] + 4, 0, 30) * .22, 0 * x, np.clip(np.abs(x) - 68, 0, 30) * .18], 1) * earp[:, None]
nkw = S_(ly(8)[1] - 14, ly(8)[1] - 50, y) * skn_ * S_(-178, -135, y); pr['neckWidth'] = np.stack([x, 0 * x, z + 45], 1) * .10 * nkw[:, None]
pr['nostrils'] = np.stack([np.sign(x) * 1.8, .8 + 0 * x, 0 * x], 1) * both([ly(35)[0] + 3, ly(35)[1] + 5, ly(35)[2] + 3], [6, 6, 8])[:, None]
pr['lipBow'] = np.stack([0 * x, 1.3 * both([abs(ly(52)[0]) + 1, ly(52)[1], ly(52)[2]], [4, 4, 6]) - 1.2 * G3([0, ly(51)[1], ly(51)[2]], [2.6, 3, 6]), 0 * x], 1); pr['lidFold'] = np.stack([0 * x, -2.0 * both([ly(44)[0], ly(44)[1] + 5.5, ly(44)[2] - 1], [13, 3.4, 12]), 1.6 * both([ly(44)[0], ly(44)[1] + 5, ly(44)[2] - 1], [13, 3.6, 12])], 1) # the fold hangs lower over the lid
pr['asymmetry'] = np.stack([1.6 * S_(-20, -75, y) * S_(-175, -110, y) + 1.0 * G3(ly(30), [16, 22, 20]), 1.3 * G3([30, 22, 60], [22, 12, 40]) - .9 * G3([24, ly(48)[1], ly(48)[2]], [14, 12, 16]) + .5 * G3([ly(45)[0] - 12, ly(45)[1], ly(45)[2]], [16, 7, 20]), 0 * x], 1) * skn_[:, None]
for k in pr: pr[k] = np.where((np.isin(np.arange(NG), G[17039:21451])) [:, None], 0, pr[k])
proc = np.stack([v * 1e-3 for v in pr.values()]); peid = np.zeros((len(pr), 2, 3)); H_axes = {k: [round(float(t), 4) for t in np.r_[c, np.zeros(len(pr))]] for k, c in AX.items()}
for i, k in enumerate(pr): e_ = np.zeros(40 + len(pr)); e_[40 + i] = 1; H_axes[k] = [round(float(t), 4) for t in e_]
# contact lines: rows of vertices where lip meets lip and lid meets lid
SK = 9409; sk = F[(F < SK).all(1)]; E = np.concatenate([sk[:, [0, 1]], sk[:, [1, 2]], sk[:, [2, 0]]]); wE = np.linalg.norm(V0[E[:, 0]] - V0[E[:, 1]], axis=1); g = sp.coo_matrix((np.r_[wE, wE], (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (SK, SK)).tocsr()
def path(ks):
    o = [ks[0]]
    for a, b in zip(ks, ks[1:]):
        _, p = cs.dijkstra(g, indices=a, return_predecessors=True); q = [b]
        while q[-1] != a: q.append(p[q[-1]])
        o += q[::-1][1:]
    return o
rows = dict(lipU=path([lm[i] for i in (60, 61, 62, 63, 64)]), lipL=path([lm[i] for i in (60, 67, 66, 65, 64)]), lidRU=path([lm[i] for i in (36, 37, 38, 39)]), lidRL=path([lm[i] for i in (36, 41, 40, 39)]), lidLU=path([lm[i] for i in (42, 43, 44, 45)]), lidLL=path([lm[i] for i in (42, 47, 46, 45)])); 
ue, uc = np.unique(np.sort(E, 1), axis=0, return_counts=True); bd = ue[uc == 1]; un = sp.coo_matrix((np.ones(len(ue) * 2), (np.r_[ue[:, 0], ue[:, 1]], np.r_[ue[:, 1], ue[:, 0]])), (SK, SK)).tocsr()
for s_, a_ in (('L', 1), ('R', -1)): # the rim of the lids is the second loop outside the lining of the socket
    ed = np.unique(bd); ed = ed[(a_ * V0[ed, 0] > .015) & (abs(V0[ed, 0]) < .05) & (V0[ed, 1] < -.08) & (V0[ed, 2] > .02)]; loop = np.nonzero(cs.dijkstra(un, indices=ed, unweighted=True, min_only=True) == 2)[0]; c = V0[loop].mean(0); o_ = loop[np.argsort(np.arctan2(V0[loop, 2] - c[2], V0[loop, 0] - c[0]))]; xs = V0[o_, 0]; i0, i1 = xs.argmin(), xs.argmax(); o_ = np.roll(o_, -i1); j_ = int(np.nonzero(o_ == loop[V0[loop, 0].argmin()])[0][0]); upper, lower = list(o_[:j_ + 1])[::-1], list(np.r_[o_[j_:], o_[:1]]); rows['lid' + s_ + 'U'], rows['lid' + s_ + 'L'] = [int(t) for t in upper], [int(t) for t in lower]
    if V0[rows['lid' + s_ + 'U'], 2].mean() < V0[rows['lid' + s_ + 'L'], 2].mean(): rows['lid' + s_ + 'U'], rows['lid' + s_ + 'L'] = rows['lid' + s_ + 'L'], rows['lid' + s_ + 'U']
print({k: len(v) for k, v in rows.items()})
# the lining of the mouth starts behind the contact line
ring = set(rows['lipU']) | set(rows['lipL']); blocked = np.zeros(SK, bool); blocked[list(ring)] = True; keepE = ~(blocked[E[:, 0]] | blocked[E[:, 1]]); g2 = sp.coo_matrix((np.ones(keepE.sum()), (E[keepE, 0], E[keepE, 1])), (SK, SK)); _, lab = cs.connected_components(g2, False); inner = lab == lab[6632]; print('lining vertices of the skin', inner.sum())
dist = {k: cs.dijkstra(g, indices=v, min_only=True) for k, v in rows.items()}
# jaw joint: the turn that carries the lower teeth, and how much of it each vertex takes
J = up(EX['jawOpen']); P = up(V0) - og; lt = slice(19247, 21451); A, B = P[lt], P[lt] + J[lt]; a, b_ = A.mean(0), B.mean(0); u, s, vt_ = np.linalg.svd((A - a).T @ (B - b_)); R = vt_.T @ np.diag([1, 1, np.sign(np.linalg.det(vt_.T @ u.T))]) @ u.T; ang = np.arccos((np.trace(R) - 1) / 2); I = np.eye(3); piv = np.linalg.lstsq((I - R)[1:, 1:], (b_ - R @ a)[1:], rcond=None)[0]; print('jaw turn deg', np.degrees(ang).round(1), 'hinge y z mm', (piv * 1e3).round(1), 'rest mm', np.linalg.norm(A @ R.T + (b_ - R @ a) - B, axis=1).max() * 1e3)
hinge = np.array([0, *piv]); Dj = (P - hinge) @ R.T + hinge - P; wj = np.clip((J * Dj).sum(1) / np.maximum((Dj ** 2).sum(1), 1e-9), 0, 1); wj[lt] = 1; wj[17039:19247] = 0; wt = np.clip(wj, 0, 1); EX['jawOpen'] = None; resid = J - wj[:, None] * Dj
mc = up(EX.pop('mouthClose')); D = {k: up(v) for k, v in EX.items() if v is not None and not k.startswith('PupilDilate')}; D['jawOpen'] = resid; D['mouthClose'] = mc
# muscles the source has no shape for
np.savez(f'{WORK}/dbg.npz', P=P, F=F, T=T, inner=inner, wj=wj)
isl = F[((F >= 14062) & (F < 17039)).all(1)]; it = T[((F >= 14062) & (F < 17039)).all(1)]; lb = cs.connected_components(sp.coo_matrix((np.ones(len(it) * 2), (np.r_[it[:, 0], it[:, 1]], np.r_[it[:, 1], it[:, 2]])), (len(vt), len(vt))), False)[1]
tong = np.zeros(N0, bool); cand = [np.unique(isl[lb[it[:, 0]] == a]) for a in np.unique(lb[it[:, 0]])]; tong[next(c for c in cand if len(c) == 451)] = True; Pm = P * 1e3; sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); xx, yy, zz = Pm.T
tz = sm(-35, 20, zz) * tong; f = sm(-12, 18, zz) * tong # along the tongue, 1 at the tip; the free front part
D['tongueOut'] = np.stack([-xx * .18 * f, -2.5 * f ** 2 - 1.5 * tz + (-(yy + 72)) * .25 * f, 30 * tz], 1) * 1e-3
D['tongueUp'] = np.stack([-xx * .12 * f, 13.5 * f ** 1.6, -2.5 * f], 1) * 1e-3 # superior longitudinal: the tip behind the upper teeth
D['tongueBack'] = np.stack([-xx * .1 * tz, 9 * np.exp(-((zz + 22) / 13) ** 2) * tong - 2 * f, -9 * tz], 1) * 1e-3 # styloglossus: the back humps up against the soft palate
tm = np.clip((Pm[lm[8], 1] + 12 - yy) / 30, 0, 1) * np.clip((yy + 165) / 45, 0, 1); ns = normals(P, F[(F < 11248).all(1)]); skn = np.arange(N0) < 11248
cord = np.exp(-((np.abs(xx) - 22 - (yy - Pm[lm[8], 1]) * -.12) / 5.5) ** 2) + .7 * np.exp(-((np.abs(xx) - 40) / 6) ** 2); D['neckTighten'] = (ns * (3.2 * cord * tm * (zz > -45))[:, None] + np.stack([np.sign(xx) * 1.5 * tm, 0 * xx, 0 * xx], 1)) * skn[:, None] * 1e-3
nw = [Pm[lm[k]] for k in (31, 35)]; al = [c + np.array([s_ * 5.5, 5.5, 1.5]) for c, s_ in zip(nw, (-1, 1))]; D['nostrilFlare'] = sum(np.exp(-(np.linalg.norm(Pm - c, axis=1) / 7.5) ** 2)[:, None] * np.array([s_ * 2.6, .7, .4]) for c, s_ in zip(al, (-1, 1))) * skn[:, None] * 1e-3
ck = [np.array([s_ * 48, Pm[lm[62], 1] + 6, Pm[lm[48], 2] - 22]) for s_ in (-1, 1)]; D['cheekSuck'] = -sum(np.exp(-(np.linalg.norm((Pm - c) / [1, 1.25, 1.1], axis=1) / 17) ** 2)[:, None] * ns * 5.5 for c in ck) * (skn | ((np.arange(N0) < 13294)))[:, None] * 1e-3
ms = [np.array([s_ * 60, Pm[lm[4], 1] + 8, Pm[lm[4], 2] - 6]) for s_ in (-1, 1)]; D['jawClench'] = sum(np.exp(-(np.linalg.norm((Pm - c) / [1, 1.4, .9], axis=1) / 12) ** 2)[:, None] * ns * 2.2 for c in ms) * skn[:, None] * 1e-3
for k, v in D.items(): D[k] = np.where(np.abs(v) < 2e-6, 0, v)
nm = [k.replace('_L', 'Left').replace('_R', 'Right') for k in D]; sh = []
for k, v in zip(nm, D.values()): v = v[gid]; i = np.nonzero(np.linalg.norm(v, axis=1) > 6e-5)[0]; sh.append((k, i, v[i]))
# ambient light each vertex sees, from depth pictures out of 90 directions
def occlusion(V, F_, nd=90, size=420):
    i = np.arange(nd) + .5; ph = np.pi * (1 + 5 ** .5) * i; z = 1 - 2 * i / nd; r = np.sqrt(1 - z * z); dirs = np.stack([np.cos(ph) * r, z, np.sin(ph) * r], 1); nn = normals(V, F_); num = np.zeros(len(V)); den = np.zeros(len(V)); bent = np.zeros_like(V)
    for d in dirs:
        a = np.array([0, 1., 0]) if abs(d[1]) < .9 else np.array([1., 0, 0]); x = np.cross(a, d); x /= np.linalg.norm(x); y = np.cross(d, x); q = np.stack([V @ x, V @ y], 1); lo = q.min(0); k = (size - 4) / (q.max(0) - lo).max(); q = (q - lo) * k + 2; h = V @ d; Z = np.full((size, size), -9.); t = q[F_]; h_ = h[F_]
        for m in range(5): # splat subdivided triangles
            for n in range(5 - m): w = np.array([(m + .33) / 5, (n + .33) / 5]); w = np.array([1 - w.sum(), *w]); c = (t * w[None, :, None]).sum(1); hh = (h_ * w).sum(1); np.maximum.at(Z, (c[:, 1].astype(int), c[:, 0].astype(int)), hh)
        vis = 1 - np.clip((Z[q[:, 1].astype(int), q[:, 0].astype(int)] - h - .0022) / .0015, 0, 1); c = np.maximum(nn @ d, 0) * (1 if d[1] > 0 else .55); num += vis * c; den += c; bent += (vis * c)[:, None] * d
    return num / np.maximum(den, 1e-6)
FO = Fg[part != 6]; ao = occlusion(gen, FO); g3 = sp.coo_matrix((np.ones(len(FO) * 6), (np.r_[FO[:, 0], FO[:, 1], FO[:, 2], FO[:, 1], FO[:, 2], FO[:, 0]], np.r_[FO[:, 1], FO[:, 2], FO[:, 0], FO[:, 0], FO[:, 1], FO[:, 2]])), (NG, NG)).tocsr(); g3.data[:] = 1; g3 = sp.diags(1 / np.maximum(np.asarray(g3.sum(1)).ravel(), 1)) @ g3
for _ in range(2): ao = .5 * ao + .5 * (g3 @ ao)
full = lambda a, d=0.: np.r_[a, np.full(N0 - len(a), d)][gid]
# the wall of the nose needs thickness: the lining of each nostril is drawn towards its own middle
Lgn = G[np.array(lm)]; wn = np.zeros(NG)
for s_, k in ((-1, 31), (1, 35)): c = gen[Lgn[k]] + [s_ * 0, .006, .001]; near_ = np.exp(-(np.linalg.norm((gen - c) / [.010, .016, .015], axis=1)) ** 4) * (gid < 9409) * np.clip((.5 - ao) / .2, 0, 1) * (np.sign(gen[:, 0]) == s_); wn = wn + near_; print('nostril lining', int((near_ > .3).sum()))
for V in (*bases, gen):
    for s_ in (-1, 1): w_ = wn * (np.sign(gen[:, 0]) == s_); c = (V * w_[:, None]).sum(0) / w_.sum(); V += (c - V) * (.72 * w_)[:, None] * [1, 1, .8]
    lin_ = np.nonzero(wn > .02)[0]; nz = V[Lgn[30]]; ot = np.nonzero((gid < 9409) & (ao > .55) & (wn < .02) & (np.linalg.norm(gen - gen[Lgn[30]], axis=1) < .035))[0]
    for _ in range(4): no_ = normals(V, Fg); dd, ni = cKDTree(V[ot]).query(V[lin_], 4); dep = ((V[lin_][:, None] - V[ot][ni]) * no_[ot][ni]).sum(2).max(1); psh = np.clip(dep + .0014, 0, .004) * (dd[:, 0] < .006) * np.clip((wn[lin_] - .02) / .1, 0, 1); V[lin_] -= no_[ot][ni[:, 0]] * psh[:, None] * .8
# hair of the scans had left ripples in forehead and scalp: above the brows a head differs from the mean only broadly
_sd = np.clip((np.abs(gen[:, 0]) - .044) / .012, 0, 1); _up = np.clip((gen[:, 1] - .034 + .032 * _sd) / .014, 0, 1) * (gid < 11248) * np.clip(1 - _sd * np.clip((-.066 - gen[:, 2]) / .01, 0, 1) * np.clip((.03 - gen[:, 1]) / .01, 0, 1), 0, 1); _up = _up * _up * (3 - 2 * _up)
sk_ = {}
for n_, V in zip(names, bases):
    old_ = V.copy(); D_ = V - gen; Q_ = D_.copy()
    for _ in range(60): Q_ = .3 * Q_ + .7 * (g3 @ Q_)
    print('forehead ripples mm', round(float(np.abs(((Q_ - D_) * _up[:, None])).max() * 1000), 2), round(float(np.linalg.norm((Q_ - D_) * _up[:, None], axis=1)[_up > .5].mean() * 1000), 2)); V += (Q_ - D_) * _up[:, None]; sk_[n_] = np.stack([old_, V - old_])[:, gid < 11248].astype(np.float32)
np.savez(f'{WORK}/skull.npz', **sk_)
# teeth stand closer: each crown a little wider along the arch, most of all near the gum, so that no dark triangles stay between them
_tp = part_v = np.zeros(N0, int); _tp[17039:21451] = 1; _tg = _tp[gid] == 1; _te = Fg[_tg[Fg].all(1)]; _tc = cs.connected_components(sp.coo_matrix((np.ones(len(_te) * 3), (_te.ravel(), np.roll(_te, 1, 1).ravel())), (NG, NG)), False)[1]; _isl = [np.nonzero((_tc == k) & _tg)[0] for k in np.unique(_tc[_tg])]; print('crowns', len(_isl), sorted(map(len, _isl))[:4]); _mid = np.median(gen[_tg][:, 1])
for V in (*bases, gen):
    zc = V[_tg][:, 2].min()
    for q in _isl:
        if len(q) < 20: continue
        c = V[q].mean(0); rad = np.array([c[0], 0, (c[2] - zc) * .6 + 1e-6]); rad /= np.linalg.norm(rad); tan = np.array([rad[2], 0, -rad[0]]); s_ = (V[q] - c) @ tan; h_ = V[q][:, 1]; up_ = c[1] > np.median(V[_tg][:, 1]); g_ = (h_ - h_.min()) / max(np.ptp(h_), 1e-6); g_ = g_ if up_ else 1 - g_; V[q] += (s_ * (.035 + .20 * np.clip(g_ * 1.2 - .1, 0, 1)))[:, None] * tan
blob, H = [], {}; off = 0
def put(k, a, t): 
    global off; b = np.ascontiguousarray(a).astype(t).tobytes(); H[k] = [t, off, int(np.size(a))]; b += b'\0' * (-len(b) % 4); blob.append(b); off += len(b)
def q16(k, a): s = float(np.abs(a).max() / 32767) or 1e-9; put(k, np.round(a / s), '<i2'); return s
H['names'] = names; H['odd'] = [n for n in names if n in ('Male_Adult_04', 'Male_Adult_05', 'Male_Adult_17', 'Male_Adult_18', 'Female_Adult_05', 'Female_Adult_14')]; H['axes'] = H_axes; H['ng'] = NG; H['nr'] = len(pair); H['groups'] = [[int((part == p).argmax()) * 3, int((part == p).sum()) * 3] if (part == p).any() else [0, 0] for p in range(7)]; H['eyes'] = np.round(eyesB, 6).tolist(); H['scale'] = scale
H['baseScale'] = q16('bases', np.stack(bases)); H['genScale'] = q16('generic', gen); K = 40; ib = np.concatenate([idg[:K], proc]) * scale; eid = np.concatenate([eid[:K], peid]); K = len(ib); H['idK'] = K; iq = np.abs(ib).max((1, 2)) / 127; put('ids', np.round(ib / iq[:, None, None]), 'i1'); H['idScale'] = iq.tolist(); H['idEyes'] = np.round(eid * scale, 7).tolist()
put('index', Fr, '<u2' if len(pair) < 65536 else '<u4'); put('gindex', Fg, '<u2'); put('r2g', pair[:, 0], '<u2'); uv = vt[pair[:, 1]]; put('uv', np.round((uv - np.floor(uv.clip(0, 5.999))) * 65535), '<u2'); put('partG', np.r_[np.zeros(9409), np.ones(1839), np.full(2046, 2), np.full(768, 3), np.where(tong[14062:17039], 7, 4), np.full(4412, 5), np.zeros(N0 - 21451) + 6][gid], 'u1')
put('nose', np.where(wn > .02, np.clip(wn * 200, 1, 200), np.where((gid < 9409) & (ao > .55) & (np.linalg.norm(gen - gen[Lgn[30]], axis=1) < .035), 255, 0)), 'u1'); put('jawW', wj[gid], '<f4'); put('ao', np.round(ao * 255), 'u1'); put('inner', np.r_[inner, np.zeros(N0 - SK, bool)][gid], 'u1'); H['hinge'] = hinge.round(6).tolist(); H['jawAngle'] = float(ang)
for k, v in rows.items(): put(k, G[v], '<u2'); put('d_' + k, np.round(np.clip(full(dist[k], .06), 0, .0655) * 1e6), '<u2')
H['shapes'] = []
ia, va = [], []
for k, i, v in sh: H['shapes'].append([k, sum(map(len, ia)), len(i)]); ia.append(i); va.append(v)
put('shapeI', np.concatenate(ia), '<u2'); H['shapeScale'] = q16('shapeV', np.concatenate(va)); H['l68'] = G[np.array(lm)].tolist(); H['lipRef'] = {'nose': int(G[lm[30]]), 'chin': int(G[5518])}
h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); os.makedirs(os.path.dirname(OUT), exist_ok=True); open(OUT + '.gz', 'wb').write(gzip.compress(struct.pack('<I', len(h)) + h + b''.join(blob), 9, mtime=0)); print('verts', NG, len(pair), 'tris', len(Fr), 'bytes', os.path.getsize(OUT + '.gz')); np.savez(f'{WORK}/pack.npz', gid=gid, G=G, pair=pair, Fr=Fr, part=part, ao=ao)
