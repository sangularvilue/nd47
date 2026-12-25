"""hair.py OUTDIR AVATAR... : hair pieces of a Rocketbox head (cards, pony tail) relative to the middle of the eyes, for the shared mesh; and a bust of clothes for the test page."""
import sys, scipy.sparse as sp, scipy.sparse.csgraph as cs, cv2
from PIL import Image
from common import *
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True); up = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], -1)
def islands(uv, T): q, w = np.unique(uv.round(4), axis=0, return_inverse=True); w = w.ravel(); g = sp.coo_matrix((np.ones(len(T) * 2), (np.r_[w[T[:, 0]], w[T[:, 1]]], np.r_[w[T[:, 1]], w[T[:, 2]]])), (len(q),) * 2); return cs.connected_components(g, False)[1][w[T[:, 0]]]
def cut(v, uv, T): i, t = np.unique(T, return_inverse=True); return v[i], uv[i], t.reshape(-1, 3)
for n in sys.argv[2:]:
    G = glb(n); o = np.load(f'{WORK}/origin_{n}.npy'); tag = glob.glob(f'{RB}/{n}__*_head_color.tga')[0][:-15]; parts = {}; h = G['head']; l = islands(h['uv'], h['F']); big = np.bincount(l).argmax(); keep = []
    for i in np.unique(l):
        t = h['F'][l == i]; c = h['uv'][t].mean((0, 1)); 
        if i != big and not (c[0] < .37 and c[1] > .58): keep.append(t)
    if keep: parts['tail'] = cut(up(h['v']) - o, h['uv'], np.concatenate(keep))
    if 'opacity' in G: a = G['opacity']; vv = up(a['v']) - o; c = vv[a['F']].mean(1); lash = (np.abs(c[:, 1]) < .022) & (np.abs(c[:, 0]) < .06) & (c[:, 2] > -.035); parts['cards'] = cut(vv, a['uv'], a['F'][~lash])  # the painted eyelashes go: the rig grows its own
    b = G['body']; v = up(b['v']) - o; t = b['F'][(v[b['F']][:, :, 1] > -.42).all(1)]; parts['bust'] = cut(v, b['uv'], t); J = {k: dict(v=np.round(a, 5).ravel().tolist(), uv=np.round(b_, 5).ravel().tolist(), i=t.ravel().tolist()) for k, (a, b_, t) in parts.items()}; json.dump(J, open(f'{OUT}/hair_{n}.json', 'w'), separators=(',', ':')); print(n, {k: len(t) for k, (_, _, t) in parts.items()})
    for s, d, sz in (('head_color', 'tail', 1024), ('opacity_color', 'cards', 768), ('body_color', 'bust', 1024)):
        f = f'{tag}_{s}.tga'
        if os.path.exists(f) and d in parts: im = Image.open(f); im.resize((sz, sz), 1).save(f'{OUT}/{d}_{n}.png'); print(d, im.mode)
