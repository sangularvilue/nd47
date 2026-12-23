"""Rocketbox textures -> crowd textures.  python textures.py SRC OUT
<name>.jpg    1024 body colour, folds kept, each garment levelled to mid grey (gain and level in cast.json)
<name>_n.jpg  512  body normal x, y and the dye mask (white = top, grey = keep, black = trousers)
<name>_h.webp 1024x512 head colour | hair cards with alpha;  *_s = phone sizes"""
import sys, os, json, glob, struct
import numpy as np, cv2
from PIL import Image
SRC, OUT = sys.argv[1:3]; here = os.path.dirname(os.path.abspath(__file__)); cast = json.load(open(f'{here}/cast.json'))['avatars']; os.makedirs(OUT, exist_ok=True)
COMP = {5126: 'f4', 5125: 'u4', 5123: 'u2', 5121: 'u1'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def rd(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n]), b[28 + n:]
def acc(j, b, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; return np.frombuffer(b, '<' + COMP[a['componentType']], a['count'] * NC[a['type']], v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], -1)
load = lambda n, k, m='RGB': np.asarray(Image.open(glob.glob(f'{SRC}/av/{n}__*{k}.tga')[0]).convert(m))
size = lambda im, w, h: cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
ALL = {}
# lettering, prints and maker's marks on the garments, covered with clean cloth from the same garment: (x, y, w, h, source x, source y) / 640
MARKS = {'Male_Adult_06': [(380, 512, 22, 22, 340, 512)], 'Male_Child_01': [(280, 342, 80, 100, 280, 90)], 'Female_Adult_08': [(276, 296, 92, 104, 276, 60)], 'Female_Child_01': [(358, 448, 38, 26, 310, 448), (546, 406, 18, 18, 520, 420)], 'Female_Adult_12': [(330, 356, 62, 60, 230, 380)]}
THIN = {'Male_Adult_17': [(322, 308, 60, 30, 45)], 'Female_Adult_17': [(334, 352, 26, 18, 12), (372, 488, 26, 18, 12)]}   # small stitched signatures: only the thread itself is filled in (last number: how much brighter than the cloth)
def unmark(name, im):
    for x, y, w, h, t in THIN.get(name, []):
        k = im.shape[0] / 640; x, y, w, h = (int(round(v * k)) for v in (x, y, w, h)); g = COL[y:y + h, x:x + w, 1]; m = cv2.dilate((cv2.morphologyEx(g, cv2.MORPH_TOPHAT, np.ones((int(9 * k), int(5 * k)), np.uint8)) > t).astype(np.uint8), np.ones((7, 7))); im = im.copy(); im[y:y + h, x:x + w] = cv2.inpaint(im[y:y + h, x:x + w].copy(), m, 9, cv2.INPAINT_TELEA)
    for x, y, w, h, sx, sy in MARKS.get(name, []):
        k = im.shape[0] / 640; x, y, w, h, sx, sy = (int(round(v * k)) for v in (x, y, w, h, sx, sy)); im = im.copy(); im[y:y + h, x:x + w] = cv2.seamlessClone(im[sy:sy + h, sx:sx + w].copy(), im, np.full((h, w), 255, np.uint8), (x + w // 2, y + h // 2), cv2.NORMAL_CLONE)[y:y + h, x:x + w]
    return im
for name, cfg in cast.items():
    if os.environ.get('ONLY') and os.environ['ONLY'] != name: continue
    j, b = rd(f'{SRC}/av/{name}.glb'); names = [j['nodes'][k]['name'] for k in j['skins'][0]['joints']]
    S = 2048; isl = np.zeros((S, S), np.uint8); hand = np.zeros((S, S), np.uint8); fore = np.zeros((S, S), np.uint8)
    for m in j['meshes']:
        for p in m['primitives']:
            if 'body' not in j['materials'][p['material']]['name']: continue
            A = p['attributes']; uv = acc(j, b, A['TEXCOORD_0']); J = acc(j, b, A['JOINTS_0']); W = acc(j, b, A['WEIGHTS_0']); I = acc(j, b, p['indices']).reshape(-1, 3).astype(int)
            dom = J[np.arange(len(J)), W.argmax(1)]; nm = [names[d] for d in dom]
            cls = np.array([1 if any(k in x for k in ('Spine', 'Clavicle', 'UpperArm', 'Forearm', 'Neck', 'Head')) else 2 if any(k in x for k in ('Thigh', 'Calf')) else 3 if any(k in x for k in ('Hand', 'Finger')) else 4 if any(k in x for k in ('Foot', 'Toe')) else 0 for x in nm])
            par = np.arange(len(uv))
            def find(i):
                while par[i] != i: par[i] = par[par[i]]; i = par[i]
                return i
            for t in I: a = find(t[0]); par[find(t[1])] = a; par[find(t[2])] = a
            root = np.array([find(i) for i in range(len(uv))])
            for r in np.unique(root):
                sel = root == r; c = np.bincount(cls[sel], minlength=5); c[0] = 0; k = c.argmax()
                for t in I[root[I[:, 0]] == r]:
                    P = (uv[t] * S).round().astype(np.int32); cv2.fillConvexPoly(isl, P, int(k) if k else 1)
                    if k == 3: cv2.fillConvexPoly(hand, P, 255)
                    if any(('Forearm' in nm[q] or 'UpperArm' in nm[q] or 'Calf' in nm[q] or 'Neck' in nm[q]) for q in t): cv2.fillConvexPoly(fore, P, 255)
    COL = load(name, 'body_color'); col = unmark(name, COL); col = cv2.resize(col, (S, S)) if col.shape[0] != S else col
    lab = cv2.cvtColor(col, cv2.COLOR_RGB2LAB).astype(np.float32); hs = lab[hand > 0].mean(0) if hand.any() else np.array([170, 140, 145])
    d = np.sqrt(((lab[..., 1:] - hs[1:]) ** 2).sum(-1)); skin = (d < cfg.get('skin', 11)) & (lab[..., 0] > hs[0] * 0.55) & ((fore > 0) | (d < 6)) & (isl > 0) & (isl < 3)
    if cfg.get('bare') is False: skin[:] = False
    skin = cv2.morphologyEx(skin.astype(np.uint8) * 255, cv2.MORPH_OPEN, np.ones((9, 9))); skin = cv2.morphologyEx(skin, cv2.MORPH_CLOSE, np.ones((25, 25)))
    n_, lb, st, _ = cv2.connectedComponentsWithStats(skin); 
    for k in range(1, n_):
        if st[k, 4] < 2500: skin[lb == k] = 0
    mask = np.full((S, S), 128, np.uint8); out = col.astype(np.float32); lin = (col / 255.0) ** 2.2; info = {}
    for k, v, nm_ in ((1, 255, 'top'), (2, 0, 'bot')):
        m = (isl == k) & (skin == 0)
        if not m.any(): continue
        mean = np.median(lin[m], 0); L = lin @ np.array([.2126, .7152, .0722]); med = max(float(np.median(L[m])), 1e-3); g = min(0.3 / med, 0.98 / max(float(np.percentile(lin[m].max(1), 98)), 0.02))   # store cloth at mid grey so dark garments keep their folds
        lin[m] = np.minimum(lin[m] * g, 1); info[nm_] = [round(g, 4), round(med * g, 4)]
        mask[m] = v
    col = (np.power(lin, 1 / 2.2) * 255).round().astype(np.uint8)
    # bleed islands outward so mips do not pick up the black gutter
    known = (isl > 0).astype(np.uint8); full = col.copy()
    _, lab_ = cv2.distanceTransformWithLabels(1 - known, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.nonzero(known); lut = np.zeros(lab_.max() + 1, int); lut[lab_[ys, xs]] = np.arange(len(ys)); q = lut[lab_]; full = col[ys[q], xs[q]]; mask = mask[ys[q], xs[q]]
    nrm = unmark(name, load(name, 'body_normal')); nrm = cv2.resize(nrm, (S, S)) if nrm.shape[0] != S else nrm
    N = np.dstack([size(nrm[..., 0], 512, 512), size(nrm[..., 1], 512, 512), size(mask, 512, 512)])
    Image.fromarray(size(full, 1024, 1024)).save(f'{OUT}/{name}.jpg', quality=84, optimize=True); Image.fromarray(size(full, 512, 512)).save(f'{OUT}/{name}_s.jpg', quality=80, optimize=True)
    Image.fromarray(N).save(f'{OUT}/{name}_n.jpg', quality=86, subsampling=0, optimize=True)
    head = size(load(name, 'head_color'), 512, 512); H = np.zeros((512, 1024, 4), np.uint8); H[:, :512, :3] = head; H[:, :512, 3] = 255
    if glob.glob(f'{SRC}/av/{name}__*opacity_color.tga'):
        o = np.asarray(Image.open(glob.glob(f'{SRC}/av/{name}__*opacity_color.tga')[0]).convert('RGBA')); a = o[..., 3:].astype(np.float32) / 255; w = size((o[..., :3] * a).astype(np.float32), 512, 512); aa = size(a, 512, 512).reshape(512, 512, 1); avg = (o[..., :3] * a).sum((0, 1)) / max(a.sum(), 1); rgb = np.where(aa > 0.02, w / np.maximum(aa, 0.02), avg); H[:, 512:, :3] = rgb.clip(0, 255); H[:, 512:, 3] = np.maximum(aa[..., 0] * 255, 3)
    im = Image.fromarray(H, 'RGBA'); im.save(f'{OUT}/{name}_h.webp', quality=84, alpha_quality=80, method=6, exact=True); im.resize((512, 256), Image.LANCZOS).save(f'{OUT}/{name}_hs.webp', quality=80, alpha_quality=75, method=6, exact=True)
    ALL[name] = info; print(name, info, flush=True)
if os.path.exists(f'{OUT}/cast.json'): ALL = {**json.load(open(f'{OUT}/cast.json')), **ALL}
json.dump(ALL, open(f'{OUT}/cast.json', 'w'), separators=(',', ':'))
