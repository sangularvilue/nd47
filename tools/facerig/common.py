"""Shared readers. ICT = ICT-FaceKit-master/FaceXModel (MIT), RB = folder with Microsoft Rocketbox avatars (glb + tga, MIT), WORK = cache folder."""
import os, re, glob, json, struct, numpy as np
from scipy.spatial import cKDTree
ICT = os.environ['ICT']; RB = os.environ['RB']; WORK = os.environ['WORK']; os.makedirs(WORK, exist_ok=True)
L68 = [int(x) for x in "1225 1888 1052 367 1719 1722 2199 1447 966 3661 4390 3927 3924 2608 3272 4088 3443 268 493 1914 2044 1401 3615 4240 4114 2734 2509 978 4527 4942 4857 1140 2075 1147 4269 3360 1507 1542 1537 1528 1518 1511 3742 3751 3756 3721 3725 3732 5708 5695 2081 0 4275 6200 6213 6346 6461 5518 5957 5841 5702 5711 5533 6216 6207 6470 5517 5966".split()]
# where the features lie in the photographed skins: pixels of a 3x enlargement of the window that starts at (740, 440) of the 2048 texture
LMF = {36:(272,437),37:(350,378),38:(470,365),39:(612,432),40:(500,478),41:(370,487),42:(1085,437),43:(1195,375),44:(1320,378),45:(1428,435),46:(1330,487),47:(1215,478),33:(848,950),31:(700,935),35:(1000,930),48:(535,1180),54:(1155,1180),51:(843,1085),50:(750,1055),52:(935,1060),49:(640,1120),53:(1050,1120),57:(843,1308),58:(735,1300),56:(950,1305),59:(640,1250),55:(1050,1250),60:(560,1172),61:(700,1166),62:(845,1168),63:(990,1168),64:(1130,1172)}
LMM = {36:(272,440),37:(345,385),38:(470,362),39:(605,435),40:(500,475),41:(375,487),42:(1095,432),43:(1205,368),44:(1335,385),45:(1430,440),46:(1330,485),47:(1210,470),33:(850,915),31:(705,895),35:(1000,895),48:(535,1180),54:(1165,1182),51:(850,1092),50:(770,1080),52:(930,1083),49:(640,1122),53:(1060,1122),57:(850,1285),58:(740,1262),56:(960,1262),59:(640,1222),55:(1060,1222),60:(560,1176),61:(700,1158),62:(850,1160),63:(1000,1155),64:(1140,1175)}
LMD = {36:(262,440),37:(350,375),38:(470,352),39:(615,428),40:(500,475),41:(380,483),42:(1088,428),43:(1200,362),44:(1340,368),45:(1435,438),46:(1330,487),47:(1210,470),33:(850,915),31:(725,900),35:(985,900),48:(535,1185),54:(1155,1178),51:(850,1085),50:(765,1078),52:(935,1078),49:(640,1130),53:(1060,1130),57:(850,1262),58:(740,1262),56:(960,1262),59:(630,1215),55:(1070,1215),60:(560,1172),61:(700,1160),62:(850,1157),63:(1000,1160),64:(1135,1174)}
OWN = {'Female_Adult_01': LMF, 'Male_Adult_08': LMM, 'Male_Adult_12': LMD}
LOW = dict(Female_Adult_13=14, Female_Adult_14=12, Female_Adult_12=8, Female_Adult_04=8, Female_Adult_05=5, Female_Adult_08=5, Male_Adult_01=6, Male_Adult_02=8, Male_Adult_03=11, Male_Adult_13=6, Male_Adult_14=10, Male_Adult_10=6, Male_Adult_20=8) # lower lip thinner than the first head's, pixels
def landmarks(n): # pixels in the 2048 texture; all people of one sex share the layout, so the others start from these
    d = OWN.get(n) or (LMF if 'Female' in n else LMM); k = {a: (740 + x / 3, 440 + y / 3) for a, (x, y) in d.items()}; l = LOW.get(n, 0); k.update({a: (k[a][0], k[a][1] - l * f) for a, f in ((57, 1), (56, 1), (58, 1), (55, .6), (59, .6))}); k.update({65: k[63], 66: k[62], 67: k[61]}); return k
def readv(p): return np.array([l.split()[1:4] for l in open(p) if l.startswith('v ')], np.float32)
def ict():
    c = WORK + '/ict.npz'
    if not os.path.exists(c):
        P = ICT + '/generic_neutral_mesh.obj'; v = readv(P); vt = np.array([l.split()[1:3] for l in open(P) if l.startswith('vt ')], np.float32); F = []; T = []
        for l in open(P):
            if l.startswith('f '):
                a = [tuple(int(x or 0) for x in q.split('/')[:2]) for q in l.split()[1:]]
                for t in ([0, 1, 2], [0, 2, 3])[:len(a) - 2]: F.append([a[i][0] - 1 for i in t]); T.append([a[i][1] - 1 for i in t])
        ids = np.stack([readv(f'{ICT}/identity{i:03d}.obj') - v for i in range(100)]); ex = {os.path.basename(p)[:-4]: readv(p) - v for p in sorted(glob.glob(ICT + '/*.obj')) if not re.search('identity|generic', p)}
        np.savez(c, v=v, vt=vt, F=np.array(F), T=np.array(T), ids=ids, names=np.array(list(ex)), ex=np.stack(list(ex.values())).astype(np.float32))
    z = np.load(c); t = lambda a: (a[..., [0, 2, 1]] * [1, -1, 1] * .01).astype(np.float32) # metres, z up, facing -y, the person's left = +x
    return dict(v=t(z['v']), vt=z['vt'], F=z['F'], T=z['T'], ids=t(z['ids']), names=[str(n) for n in z['names']], ex=t(z['ex']))
def glb(n):
    b = open(f'{RB}/{n}.glb', 'rb').read(); k = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + k]); B = b[28 + k:]; out = {}
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]; w = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', 0); z = np.dtype(t).itemsize * w
        if s and s != z: return np.stack([np.frombuffer(B, t, w, o + q * s) for q in range(a['count'])])
        return np.frombuffer(B, t, a['count'] * w, o).reshape(-1, w)
    for m in j['meshes']:
        for p in m['primitives']: out[j['materials'][p['material']]['name'].split('_')[-1]] = dict(v=acc(p['attributes']['POSITION']).astype(float), uv=acc(p['attributes']['TEXCOORD_0']).astype(float), F=acc(p['indices']).reshape(-1, 3).astype(int))
    return out
def normals(V, T):
    n = np.zeros_like(V); f = V[T]; fn = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0])
    for k in range(3): np.add.at(n, T[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def nearest(P, V, T, k=30):
    c = cKDTree(V[T].mean(1)); _, I = c.query(P, k); A, B, C = (V[T[I]][:, :, q] for q in range(3)); p = P[:, None]; r = np.arange(len(P)); best = None
    ab, ac, ap = B - A, C - A, p - A; d1, d2 = (ab * ap).sum(-1), (ac * ap).sum(-1); bb, cc, bc = (ab * ab).sum(-1), (ac * ac).sum(-1), (ab * ac).sum(-1); D = np.maximum(bb * cc - bc * bc, 1e-18); v = (cc * d1 - bc * d2) / D; w = (bb * d2 - bc * d1) / D
    for vv, ww in ((v, w), (np.clip(d1 / np.maximum(bb, 1e-18), 0, 1), 0 * w), (0 * v, np.clip(d2 / np.maximum(cc, 1e-18), 0, 1)), (1 - np.clip(((p - B) * (C - B)).sum(-1) / np.maximum(((C - B) ** 2).sum(-1), 1e-18), 0, 1), None)):
        if ww is None: ww = 1 - vv
        ok = (vv >= -1e-6) & (ww >= -1e-6) & (vv + ww <= 1 + 1e-6); q = A + ab * vv[..., None] + ac * ww[..., None]; d = np.where(ok, np.linalg.norm(q - p, axis=-1), 9); j = d.argmin(1); cand = (d[r, j], I[r, j], np.stack([1 - vv[r, j] - ww[r, j], vv[r, j], ww[r, j]], 1), q[r, j])
        if best is None: best = [x.copy() for x in cand]
        else:
            s = cand[0] < best[0]
            for b, x in zip(best, cand): np.copyto(b, x, where=s if x.ndim == 1 else s[:, None])
    return best # distance, triangle, barycentric, point
def raster(uv, T, size): # triangle index and barycentric per texel; uv in texels
    I = np.full((size, size), -1, np.int32); W = np.zeros((size, size, 3), np.float32)
    for t in range(len(T)):
        a, b, c = uv[T[t]]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c) - .5).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c) + .5).astype(int); x0 = max(x0, 0); y0 = max(y0, 0); x1 = min(x1, size - 1); y1 = min(y1, size - 1)
        if x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5); d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9: continue
        v = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d; m = (v >= -.02) & (w >= -.02) & (v + w <= 1.02); I[y0:y1 + 1, x0:x1 + 1][m] = t; W[y0:y1 + 1, x0:x1 + 1][m] = np.stack([1 - v - w, v, w], -1)[m]
    return I, W
