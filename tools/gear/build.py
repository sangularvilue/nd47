"""python build.py WORK [piece...]: WORK/piece.raw (corners, normals, colour with the light that reaches it, surface, uv) and a preview WORK/piece.jpg"""
import sys, os, json, time
from kit import *; from importlib import import_module
sys.path.append(os.environ.get('SHAPES_DIR', '.')); PIECES, FAR, far = (lambda m: (m.PIECES, m.FAR, m.far))(import_module(os.environ.get('SHAPES', 'shapes'))) # another set of pieces: tools/stadium
from preview import scene, look
os.makedirs(sys.argv[1], exist_ok=True)
jobs = [(n, PIECES[n]) for n in sys.argv[2:] or PIECES]; jobs += [(n + '_far', lambda n=n: far(n)) for n, _ in jobs if n in FAR]
for name, make in jobs:
    t = time.time(); g = make().get(); V, N, F = g['V'], g['N'], g['F']; fl = (np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) * N[F].sum(1)).sum(1) < 0; F[fl] = F[fl][:, ::-1]
    y0 = V[:, 1].min(); r = max(np.ptp(V[:, 0]), np.ptp(V[:, 2])); G = np.array([[-9, 0, -9], [9, 0, -9], [9, 0, 9], [-9, 0, 9]], float) + [0, (0 if y0 < .5 else TOP_ if 'food' in name else y0) - .001, 0] if (TOP_ := .752) else 0
    S = scene(np.concatenate([V, G]), np.concatenate([F, len(V) + np.array([[0, 2, 1], [0, 3, 2]])])); rng = np.random.default_rng(3); hit = np.zeros(len(V), np.float32); K = 48; reach = .9 if name == 'tent' else .35
    for k in range(K): d = unit(unit(rng.normal(size=V.shape)) + N * 1.02); q = S.run((V + N * .0015).astype(np.float32), d.astype(np.float32), output=1); hit += np.where(q['primID'] >= 0, np.clip(1 - q['tfar'] / reach, 0, 1) ** .7, 0)
    ao = np.clip(1 - .92 * hit / K, .10, 1)
    bad = hit / K > .85; e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]) # ends hidden inside a joint take the light of the tube beside them
    for _ in range(3): q = e[bad[e[:, 0]] & ~bad[e[:, 1]]]; w = np.bincount(q[:, 0], minlength=len(V)); lit = np.bincount(q[:, 0], ao[q[:, 1]], len(V)); ok = w > 0; ao[ok] = lit[ok] / w[ok]; bad = bad & ~ok
    ao = np.where(g['S'] > 0, .5 + .5 * ao, ao); F = F[~((np.where(hit / K > .90, 1, 0)[F].min(1) > 0) & (g['S'][F].max(1) == 0))] if 'food' in name or 'cooler' in name else F; m, inv = np.unique(np.round(g['M'], 4), axis=0, return_inverse=True)
    if getattr(sys.modules[os.environ.get('SHAPES', 'shapes')], 'WEAR', 0): # edges that stand out, 0..1, in place of the sway
        _, w = np.unique(np.round(V, 4), axis=0, return_inverse=True); w = w.reshape(-1); k = w.max() + 1; A = np.stack([np.bincount(w, N[:, i], k) for i in range(3)], 1); A = unit(A); P = np.zeros((k, 3)); P[w] = V; q = w[np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])]; q = q[q[:, 0] != q[:, 1]]; q = np.concatenate([q, q[:, ::-1]]); d = (unit(P[q[:, 0]] - P[q[:, 1]]) * A[q[:, 0]]).sum(1); g['S'] = np.clip((np.bincount(q[:, 0], d, k) / np.maximum(np.bincount(q[:, 0], minlength=k), 1) - .22) / .25, 0, 1)[w]
    with open(f'{sys.argv[1]}/{name}.raw', 'wb') as o: h = json.dumps(dict(nv=len(V), nf=len(F), mats=m.tolist())).encode(); h += b' ' * (-len(h) % 4); o.write(np.uint32(len(h)).tobytes()); o.write(h); [o.write(a.tobytes()) for a in (V.astype('f4'), N.astype('f4'), g['C'].astype('f4'), ao.astype('f4'), g['S'].astype('f4'), g['U'].astype('f4'), F.astype('u4'), inv.reshape(-1).astype('u4'), g['O'].astype('u4'), g['D'].astype('f4'))]
    c = (g['C'] * np.where(g['M'][:, 3:] == DYE, [[.06, .12, .30]], 1) * ao[:, None])[F].mean(1); lo, hi = V.min(0), V.max(0); C = (lo + hi) / 2; R = np.linalg.norm(hi - lo); D = V + [0, 0, 0]; look(D - [0, min(0, y0), 0], F, N, np.sqrt(np.clip(c, 0, 1)) if False else c, [(C + np.array([.45, .32, .9]) * R * 1.05, C, 40), (C + np.array([-.6, .10, -.75]) * R * 1.05, C, 40)], f'{sys.argv[1]}/{name}.jpg', 800, 640); print(name, len(F), 'triangles', [round(float(x), 3) for x in (*lo, *hi)], round(time.time() - t, 1), flush=True)
