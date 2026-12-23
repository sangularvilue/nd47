"""Rocketbox heads -> close-up face data.  python build.py SRC PEOPLE OUT   (SRC/av as in tools/people)
<name>_d.jpg  768x448 crop of the face (u .20-.80, v .14-.49): normal x, normal y, fine luminance relative to the packed head colour
<name>_m.webp 256x128, head | hair cards, lossless: strand direction as cos 2a, sin 2a, hair mask, 128 + specular / 2
faces.bin     two bytes per packed vertex: jaw weight (0-127) or thinness of ears and nostrils (128-255); lids (0-99 upper, 100-199 lower), 250 = eyeball
faces.json    offsets, eye centres and radius, jaw hinge, mouth corners"""
import sys, os, json, glob, struct
import numpy as np, cv2
from PIL import Image
SRC, PEO, OUT = sys.argv[1:4]
COMP = {5126: 'f4', 5125: 'u4', 5123: 'u2', 5121: 'u1'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def rd(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n]), b[28 + n:]
def acc(j, b, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; return np.frombuffer(b, '<' + COMP[a['componentType']], a['count'] * NC[a['type']], v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], -1)
def packed(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[:4])[0]; h = json.loads(b[4:4 + n]); T = {'Int16Array': 'i2', 'Uint16Array': 'u2', 'Int8Array': 'i1', 'Uint8Array': 'u1'}
    return h, [np.frombuffer(b, '<' + T[t], l, 4 + n + o) for t, o, l in h['parts']]
def img(n, k, m='RGB'):
    g = glob.glob(f'{SRC}/av/{n}__*{k}.tga'); return np.asarray(Image.open(g[0]).convert(m)) if g else None
size = lambda im, w, h: cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
lum = lambda im: im.astype(np.float32) @ np.array([.299, .587, .114], np.float32)
def thickness(P, N, F, sel):  # distance to the far side along the inward normal
    A, B, C = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; e1, e2 = B - A, C - A; out = np.full(len(P), 1.0)
    for i in np.nonzero(sel)[0]:
        d = -N[i]; o = P[i] + d * 4e-4; h = np.cross(d, e2); a = (e1 * h).sum(1); ok = np.abs(a) > 1e-12; f = np.where(ok, 1 / np.where(ok, a, 1), 0); s = o - A; u = f * (s * h).sum(1); q = np.cross(s, e1); v = f * (q @ d); t = f * (e2 * q).sum(1)
        hit = ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 1e-3); out[i] = t[hit].min() if hit.any() else 1.0
    return out
def flow(L, w, sig):  # strand direction from the structure tensor
    gx = cv2.Sobel(L, cv2.CV_32F, 1, 0) * w; gy = cv2.Sobel(L, cv2.CV_32F, 0, 1) * w; g = lambda a: cv2.GaussianBlur(a, (0, 0), sig)
    xx, yy, xy = g(gx * gx), g(gy * gy), g(gx * gy); c, s = xx - yy, 2 * xy; m = np.sqrt(c * c + s * s) + 1e-3; return -c / m, -s / m
CAPS = ('Male_Adult_18', 'Wood_Male_01', 'Delivery_Male_01')  # hats painted into the head texture: cloth, not hair
def hairmask(name, col):
    if name in CAPS: return np.zeros((512, 512), np.float32)
    S = 512; im = size(col, S, S); m = np.full((S, S), cv2.GC_PR_FGD, np.uint8); e = lambda x, y, a, b, v: cv2.ellipse(m, (int(x * S), int(y * S)), (int(a * S), int(b * S)), 0, 0, 360, int(v), -1)
    m[int(.44 * S):] = cv2.GC_BGD; m[int(.30 * S):int(.44 * S)][:, int(.2 * S):int(.8 * S)] = cv2.GC_PR_BGD; e(.5, .3, .17, .17, cv2.GC_PR_BGD); e(.5, .36, .15, .13, cv2.GC_BGD);  e(.24, .37, .025, .05, cv2.GC_BGD); e(.76, .37, .025, .05, cv2.GC_BGD)
    m[int(.05 * S):int(.2 * S), int(.02 * S):int(.2 * S)] = cv2.GC_FGD; m[int(.05 * S):int(.2 * S), int(.8 * S):int(.98 * S)] = cv2.GC_FGD
    lab = cv2.cvtColor(im, cv2.COLOR_RGB2LAB).astype(np.float32); med = lambda x, y, r: np.median(lab[int(y * S) - r:int(y * S) + r, int(x * S) - r:int(x * S) + r].reshape(-1, 3), 0); cheek = (med(.44, .37, 8) + med(.56, .37, 8)) / 2; dark = lab[..., 0] < cheek[0] * .55; bang = np.zeros((S, S), bool); bang[int(.18 * S):int(.29 * S), int(.36 * S):int(.64 * S)] = True; m[bang & ~dark] = cv2.GC_BGD
    cv2.grabCut(im[..., ::-1].copy(), m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK); r = ((m == 1) | (m == 3)).astype(np.float32); r[int(.60 * S):] = 0
    if name == 'Male_Adult_17': r[:int(.10 * S)] = 0
    if r.sum() > 100: # loose locks beside the neck, ponytails and buns on their own islands
        h = np.median(lab[r > .5], 0); near = np.linalg.norm((lab - h) * [.6, 1.6, 1.6], axis=2) < np.linalg.norm((lab - cheek) * [.6, 1.6, 1.6], axis=2); on = im.max(2) > 12; Y, X = np.mgrid[:S, :S] / S
        r[near & dark & on & (Y > .3) & (Y < .5) & (np.abs(X - .5) > .17)] = 1
        n, lb, st, ce = cv2.connectedComponentsWithStats(on.astype(np.uint8), connectivity=4)
        for k in range(1, n):
            if 'Female' in name and k != lb[int(.42 * S), S // 2] and st[k, 4] > 300 and ce[k][1] > .6 * S and ce[k][0] > .36 * S and near[lb == k].mean() > .35: r[lb == k] = 1
    if name == 'Female_Adult_12': r[bang & dark] = 1; r = cv2.morphologyEx(r, cv2.MORPH_CLOSE, np.ones((9, 9)))  # a fringe down to the brows
    n, lb, st, _ = cv2.connectedComponentsWithStats((r * 255).astype(np.uint8))
    for k in range(1, n):
        if st[k, 4] < 500: r[lb == k] = 0
    return cv2.GaussianBlur(r, (0, 0), 2)
names = list(json.load(open(f'{PEO}/cast.json'))) + ['Business_Male_01']; info = {}; blob = b''; os.makedirs(OUT, exist_ok=True); sheet = []
for name in names:
    if os.environ.get('ONLY') and name not in os.environ['ONLY'].split(','): continue
    j, b = rd(f'{SRC}/av/{name}.glb'); sk = j['skins'][0]; jn = [j['nodes'][k]['name'].split(' ', 1)[-1] for k in sk['joints']]; ibm = acc(j, b, sk['inverseBindMatrices']).reshape(-1, 4, 4); O = {jn[i]: np.linalg.inv(ibm[i].T)[:3, 3] for i in range(len(jn))}
    V = {}; me = {}
    for m in j['meshes']:
        for p in m['primitives']:
            mn = j['materials'][p['material']]['name']; part = 1 if 'head' in mn else 2 if 'opacity' in mn else 0
            if not part: continue
            A = p['attributes']; P = acc(j, b, A['POSITION']).astype(float); N = acc(j, b, A['NORMAL']).astype(float); U = acc(j, b, A['TEXCOORD_0']); J = acc(j, b, A['JOINTS_0']); W = acc(j, b, A['WEIGHTS_0']); F = acc(j, b, p['indices']).reshape(-1, 3).astype(int)
            wt = lambda ks: sum((W * (J == jn.index(k))).sum(1) for k in ks if k in jn)
            top, bot = wt(['REyeBlinkTop', 'LEyeBlinkTop']), wt(['REyeBlinkBottom', 'LEyeBlinkBottom']); jaw = wt(['MJaw', 'MTongue', 'MBottomLip']) + wt(['LMouthBottom', 'RMouthBottom']) * .85 + wt(['LMouthCorner', 'RMouthCorner', 'LMasseter', 'RMasseter']) * .45
            top, bot, jaw = np.clip(top / .72, 0, 1), np.clip(bot / .32, 0, 1), np.clip(jaw, 0, 1)
            ec = O['LEye']; er = np.linalg.norm(np.abs(P) * [1, 0, 0] + P * [0, 1, 1] - ec, axis=1); eye = (wt(['REye', 'LEye']) > .95) & (er > .012) & (er < .0195) & (part == 1); ez = ec[2]
            a = np.round(jaw * 127); c = np.where(top >= bot, np.round(top * 99), 100 + np.round(bot * 99)); c[(top < .02) & (bot < .02)] = 0; c[eye] = 250
            if part == 1:
                mid = O['LMouthCorner'] * [0, 1, 1]; q = P - mid; box = (np.abs(q[:, 0]) < .03) & (np.abs(q[:, 2]) < .022) & (q[:, 1] > -.03) & (q[:, 1] < .07) & (c == 0)
                hid = thickness(P, np.tile([0., 1., 0.], (len(P), 1)), F, box) < .5; c[hid & box] = 220  # teeth, gums and tongue: something in front of them
                ear = (np.abs(P[:, 0]) > .058) & (P[:, 2] < ez + .03) & (P[:, 2] > ez - .075) & (U[:, 1] < .5); nose = (np.abs(P[:, 0]) < .022) & (np.linalg.norm(P - O['MNose'] - [0, .0, -.008], axis=1) < .024)
                t = thickness(P, N, F, ear | nose); th = np.clip(1 - (t - .004) / .016, 0, 1) * np.where(nose, .6, 1); th[~(ear | nose)] = 0; k = (th > .05) & (jaw < .3); a[k] = 128 + np.round(th[k] * 127)
                if eye.any() and 'eye' not in me:
                    L = eye & (P[:, 0] > 0); std = np.linalg.norm(U[L] - [.2632, .9324], axis=1); kf = std.argmin() if std.min() < .004 else P[L][:, 1].argmin(); f = P[L][kf]; ce = O['LEye']; d = f - ce
                    me = dict(iris=U[L][kf].astype(float).round(4).tolist(), eye=[*ce.round(5).tolist(), round(float(np.median(np.linalg.norm(P[L] - ce, axis=1))), 5)], rest=[round(float(np.arctan2(d[0], -d[1])), 4), round(float(np.arcsin(d[2] / np.linalg.norm(d))), 4)], jaw=O['MJaw'].round(5).tolist(), mouth=O['LMouthCorner'].round(5).tolist(), brow=O['LInnerEyebrow'].round(5).tolist())
            q = lambda P, U: [tuple(r) for r in np.hstack([np.floor(P * 12000 + .5), np.floor(np.clip(U, 0, 1) * 65535 + .5)]).astype(int)]
            for r, x, y in zip(q(P, U), a, c): V[(part, *r)] = (int(x), int(y))
    if name != 'Business_Male_01':
        h, D = packed(f'{PEO}/{name}.bin'); n = h['verts']; P, U, K = D[0].reshape(-1, 3), D[2].reshape(-1, 2), D[5].reshape(-1, 4); o = np.zeros((n, 2), np.uint8); miss = 0
        for i in range(n):
            if K[i, 0] in (1, 2):
                r = V.get((int(K[i, 0]), *map(int, P[i]), *map(int, U[i])))
                if r is None: miss += 1; r = V[min((k for k in V if k[0] == K[i, 0]), key=lambda k: sum((k[1 + q] - int(P[i][q])) ** 2 for q in range(3)))]
                o[i] = r
        me.update(off=len(blob), n=n); blob += o.tobytes(); print(name, n, 'unmatched', miss, me['iris'], me['rest'], 'mouth', int((o[:, 1] == 220).sum()), 'eyes', int((o[:, 1] == 250).sum()), 'thin', int((o[:, 0] > 127).sum()), flush=True)
    info[name] = me
    col = img(name, 'head_color'); nrm = img(name, 'head_normal'); spc = img(name, 'head_specular'); S = 2048; col = col if col.shape[0] == S else cv2.resize(col, (S, S)); nrm = nrm if nrm.shape[0] == S else cv2.resize(nrm, (S, S))
    x0, x1, y0, y1 = int(.2 * S), int(.8 * S), int(.14 * S), int(.49 * S); L = lum(col); low = cv2.resize(size(L, 512, 512), (S, S), interpolation=cv2.INTER_LINEAR); det = np.clip(128 + 128 * np.log2((L + 6) / (low + 6)), 0, 255)
    d = np.dstack([nrm[..., 0], nrm[..., 1], det.astype(np.uint8)])[y0:y1, x0:x1]; Image.fromarray(size(d, 768, 448)).save(f'{OUT}/{name}_d.jpg', quality=86, subsampling=0, optimize=True)
    lin = lambda c: ((c / 255.0) ** 2.2).round(4).tolist(); q = col[int(.35 * S):int(.39 * S)][:, [*range(int(.42 * S), int(.45 * S)), *range(int(.55 * S), int(.58 * S))]].reshape(-1, 3); info[name]['skin'] = lin(np.median(q, 0)); info[name]['hair'] = [0.02, 0.015, 0.01]
    M = np.zeros((128, 256, 4), np.uint8); hm = hairmask(name, col); c, s = flow(L, 1.0, 7); w = lambda a: size(a.astype(np.float32), 128, 128)
    def put(ox, c, s, h, sp): M[:, ox:ox + 128] = np.dstack([128 + 127 * w(c), 128 + 127 * w(s), 255 * np.clip(w(h), 0, 1), 128 + w(sp) / 2]).clip(0, 255).astype(np.uint8)
    put(0, c, s, hm, lum(spc)); op = img(name, 'opacity_color', 'RGBA')
    if op is not None: info[name]['hair'] = lin(np.median(op[op[..., 3] > 200][:, :3], 0)); a = op[..., 3].astype(np.float32) / 255; c, s = flow(lum(op[..., :3]), cv2.erode(a, np.ones((5, 5))), 6 * op.shape[0] / S); put(128, c, s, np.ones((64, 64)), np.zeros((64, 64)))
    Image.fromarray(M, 'RGBA').save(f'{OUT}/{name}_m.webp', lossless=True, exact=True, method=6)
    v = size(col, 200, 200).copy(); v[..., 2] = np.maximum(v[..., 2], size(hm, 200, 200) * 255).astype(np.uint8); sheet.append(v)
if not os.environ.get('ONLY'): open(f'{OUT}/faces.bin', 'wb').write(blob); json.dump(info, open(f'{OUT}/faces.json', 'w'), separators=(',', ':'))
if os.environ.get('SHEET'): sheet += [sheet[0] * 0] * (-len(sheet) % 8); Image.fromarray(np.vstack([np.hstack(sheet[i:i + 8]) for i in range(0, len(sheet), 8)])).save(os.environ['SHEET'])
