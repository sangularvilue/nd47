# Posed human figures from the Rocketbox avatars (MIT) in assets/people: read the glb, bend the skeleton, skin, weld and subdivide.
import json, struct, sys, os
import numpy as np
from PIL import Image
PEOPLE = os.environ.get('AVATARS') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'people')  # the .glb files and head.jpg, body.jpg: in the repository until 4f33b17
CT = {5121: 'u1', 5123: 'u2', 5125: 'u4', 5126: 'f4', 5120: 'i1', 5122: 'i2'}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def unit(v): v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def quat(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def axis_rot(ax, a):
    x, y, z = unit(ax); c, s = np.cos(a), np.sin(a); K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + s * K + (1 - c) * K @ K
def between(a, b):
    a, b = unit(a), unit(b); v = np.cross(a, b); n = np.linalg.norm(v)
    if n < 1e-8: return np.eye(3) if a @ b > 0 else axis_rot(np.cross(a, [0.3, 1, 0.1]), np.pi)
    return axis_rot(v, np.arctan2(n, a @ b))

class Avatar:
    def __init__(s, name):
        b = open(f'{PEOPLE}/{name}.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bin_ = b[28 + n:]
        def acc(i):
            a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt = np.dtype(CT[a['componentType']]); c = NC[a['type']]; off = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', dt.itemsize * c)
            r = np.lib.stride_tricks.as_strided(np.frombuffer(bin_, 'u1', offset=off, count=st * (a['count'] - 1) + dt.itemsize * c), (a['count'], dt.itemsize * c), (st, 1)).copy().view(dt).reshape(a['count'], c)
            return r / np.iinfo(dt).max if a.get('normalized') else r
        s.nodes = j['nodes']; s.name = name; N = len(s.nodes); s.par = [-1] * N
        for i, q in enumerate(s.nodes):
            for c in q.get('children', []): s.par[c] = i
        s.id = {q.get('name'): i for i, q in enumerate(s.nodes)}
        s.L = []
        for q in s.nodes:
            M = np.eye(4)
            if 'matrix' in q: M = np.array(q['matrix'], float).reshape(4, 4).T
            else:
                M[:3, :3] = quat(q.get('rotation', [0, 0, 0, 1])) * np.array(q.get('scale', [1, 1, 1])); M[:3, 3] = q.get('translation', [0, 0, 0])
            s.L.append(M)
        s.order = []; st = [i for i in range(N) if s.par[i] < 0]
        while st: i = st.pop(); s.order.append(i); st += s.nodes[i].get('children', [])
        s.G = s.glob(); sk = j['skins'][0]; s.joints = sk['joints']; s.ibm = acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
        P, F, U, J, W, part = [], [], [], [], [], []; o = 0
        s.mats = [m['name'] for m in j['materials']]
        for p in j['meshes'][0]['primitives']:
            a = p['attributes']; x = acc(a['POSITION']); P.append(x); U.append(acc(a['TEXCOORD_0'])); J.append(acc(a['JOINTS_0'])); W.append(acc(a['WEIGHTS_0'])); f = acc(p['indices']).reshape(-1, 3).astype(int) + o; F.append(f)
            nm = s.mats[p['material']]; part += [2 if 'opacity' in nm else 1 if 'head' in nm else 0] * len(f); o += len(x)
        s.P, s.U, s.J, s.W, s.F, s.part = np.concatenate(P).astype(float), np.concatenate(U), np.concatenate(J).astype(int), np.concatenate(W).astype(float), np.concatenate(F), np.array(part)
        s.W /= s.W.sum(1, keepdims=True)
    def glob(s):
        G = [None] * len(s.nodes)
        for i in s.order: G[i] = s.L[i] if s.par[i] < 0 else G[s.par[i]] @ s.L[i]
        return G
    def pos(s, n): return s.G[s.id['Bip01 ' + n]][:3, 3]
    def turn(s, n, R):  # rotate bone n and everything below it by the world rotation R about its joint
        i = s.id['Bip01 ' + n]; c = s.G[i][:3, 3].copy(); T = np.eye(4); T[:3, :3] = R; T[:3, 3] = c - R @ c; st = [i]
        while st: k = st.pop(); s.G[k] = T @ s.G[k]; st += s.nodes[k].get('children', [])
    def grow(s, n, k):  # scale a bone and everything below it (a child's larger head)
        i = s.id['Bip01 ' + n]; c = s.G[i][:3, 3].copy(); T = np.eye(4); T[:3, :3] *= k; T[:3, 3] = c - k * c; st = [i]
        while st: q = st.pop(); s.G[q] = T @ s.G[q]; st += s.nodes[q].get('children', [])
    def aim(s, n, child, d, roll=0):
        v = s.pos(child) - s.pos(n); s.turn(n, between(v, d))
        if roll: s.turn(n, axis_rot(d, roll))
    def palm(s, side, d, palm):  # hand direction and the way the palm faces
        h = f'{side} Hand'; s.aim(h, f'{side} Finger2', d); f1, f4 = s.pos(f'{side} Finger1'), s.pos(f'{side} Finger4'); w = f1 - f4; d = unit(d); w = unit(w - d * (w @ d))
        n = np.cross(d, w) * (1 if side == 'L' else -1); p = np.asarray(palm, float); p = unit(p - d * (p @ d)); a = np.arctan2(np.cross(n, p) @ d, n @ p); s.turn(h, axis_rot(d, a)); s.palmn = p
    def curl(s, side, amt, fingers=(1, 2, 3, 4), thumb=0.0):
        for f in fingers:
            a = amt if np.isscalar(amt) else amt[f - 1]
            for k, g in (('', 0.8), ('1', 1.0), ('2', 0.7)):
                n = f'{side} Finger{f}{k}'; ax = unit(s.pos(f'{side} Finger1') - s.pos(f'{side} Finger4')); s.turn(n, axis_rot(ax, (1 if side == 'L' else -1) * -a * g))
        if thumb:
            d = unit(s.pos(f'{side} Finger2') - s.pos(f'{side} Hand')); 
            for k in ('', '1'): s.turn(f'{side} Finger0{k}', axis_rot(d, (1 if side == 'L' else -1) * thumb * 0.5))
    def skin(s):
        M = np.stack([s.G[j] @ s.ibm[k] for k, j in enumerate(s.joints)]); h = np.c_[s.P, np.ones(len(s.P))]; o = np.zeros((len(h), 3))
        for k in range(4): o += s.W[:, k:k + 1] * np.einsum('nij,nj->ni', M[s.J[:, k]][:, :3], h)
        return o

def weld(P, F, tol=2e-5):
    k = np.round(P / tol).astype(np.int64); _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); f = inv[F]; ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2]); return first, inv, f, ok

def subdivide(P, F, corner):  # one Loop step on a welded mesh; corner: per face-corner attributes, linear
    n = len(P); E = np.sort(np.stack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]], 1).reshape(-1, 2), 1); ue, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.ravel(); m = len(ue)
    cnt = np.bincount(inv, minlength=m); opp = np.stack([F[:, 2], F[:, 0], F[:, 1]], 1).ravel(); S = np.zeros((m, 3)); np.add.at(S, inv, P[opp])
    a, b = P[ue[:, 0]], P[ue[:, 1]]; mid = (a + b) / 2; inn = cnt == 2; ep = mid.copy(); ep[inn] = (a[inn] + b[inn]) * 0.375 + S[inn] * 0.125
    val = np.bincount(ue.ravel(), minlength=n); sm = np.zeros((n, 3)); np.add.at(sm, ue[:, 0], b); np.add.at(sm, ue[:, 1], a)
    be = ue[cnt != 2]; bd = np.zeros(n, bool); bd[be.ravel()] = True; bs = np.zeros((n, 3)); np.add.at(bs, be[:, 0], P[be[:, 1]]); np.add.at(bs, be[:, 1], P[be[:, 0]]); bc = np.bincount(be.ravel(), minlength=n)
    v = np.maximum(val, 1)[:, None]; beta = np.where(v == 3, 3 / 16, 3 / (8 * v)); V = P * (1 - v * beta) + sm * beta; q = bd & (bc == 2); V[q] = P[q] * 0.75 + bs[q] * 0.125; V[bd & ~q] = P[bd & ~q]
    e = inv.reshape(-1, 3) + n; NF = np.concatenate([np.stack([F[:, 0], e[:, 0], e[:, 2]], 1), np.stack([F[:, 1], e[:, 1], e[:, 0]], 1), np.stack([F[:, 2], e[:, 2], e[:, 1]], 1), e])
    c0, c1, c2 = corner[:, 0], corner[:, 1], corner[:, 2]; m0, m1, m2 = (c0 + c1) / 2, (c1 + c2) / 2, (c2 + c0) / 2
    return np.concatenate([V, ep]), NF, np.concatenate([np.stack(t, 1) for t in ((c0, m0, m2), (c1, m1, m0), (c2, m2, m1), (m0, m1, m2))])

def normals(P, F):
    n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, F[:, k], n)
    return unit(N)

def mesh(av, emboss=0.0012, parts=(0, 1), levels=2, body_emboss=None):
    """posed avatar as (P, F, part): welded, Loop-subdivided, with the fine relief of its painted textures pressed into the surface"""
    from scipy.ndimage import gaussian_filter, map_coordinates
    X = av.skin(); keep = np.isin(av.part, parts); F0 = av.F[keep]; pt = av.part[keep]; first, inv, f, ok = weld(av.P, F0); used = X[first]; P, F, C = used, f[ok], np.concatenate([av.U[F0[ok]], pt[ok][:, None, None] * np.ones((1, 3, 1))], 2)
    u = np.unique(F); mp = -np.ones(len(P), int); mp[u] = np.arange(len(u)); P, F = P[u], mp[F]
    for _ in range(levels): P, F, C = subdivide(P, F, C)
    N = normals(P, F); D = np.zeros(len(P)); W = np.zeros(len(P)); part = np.zeros(len(P), int)
    for q, img in ((0, 'body'), (1, 'head')):
        s = C[:, 0, 2] == q
        if not s.any(): continue
        im = Image.open(f'{PEOPLE}/{av.name}/{img}.jpg').convert('L').resize((1024, 1024)); g = np.asarray(im, np.float32) / 255; h = np.clip(gaussian_filter(g, 1.2) - gaussian_filter(g, 14 if q else 10), -0.16, 0.16)
        uv = C[s][:, :, :2].reshape(-1, 2) % 1; d = map_coordinates(h, [uv[:, 1] * 1023, uv[:, 0] * 1023], order=1); k = F[s].ravel(); np.add.at(D, k, d * (emboss if q else (body_emboss if body_emboss is not None else emboss)) / 0.1); np.add.at(W, k, 1); part[k] = q
    P = P + N * (D / np.maximum(W, 1))[:, None]
    return P, F, part
