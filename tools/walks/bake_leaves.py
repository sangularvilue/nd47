"""Cut single leaves out of ambientCG LeafSet021, 012, 011, 015 (CC0) and pack 16 of them, stalk down, into leaves.webp (alpha = outline).   usage: bake_leaves.py SRC OUT"""
import sys, glob
import numpy as np
from PIL import Image
from scipy import ndimage as nd
SRC, OUT = sys.argv[1:3]; N = 256; sheet = np.zeros((1024, 1024, 4), np.uint8); k = 0
for s, n in (('021', 7), ('012', 4), ('011', 3), ('015', 2)):
    c = np.asarray(Image.open(glob.glob(f'{SRC}/leaf{s}/*Color.jpg')[0]).convert('RGB')); a = np.asarray(Image.open(glob.glob(f'{SRC}/leaf{s}/*Opacity.jpg')[0]).convert('L').resize(c.shape[1::-1]))
    lab, m = nd.label(nd.binary_opening(a > 120, iterations=1)); size = nd.sum(a > 120, lab, range(1, m + 1)); box = nd.find_objects(lab)
    for i in np.argsort(-size)[:n]:
        y, x = box[i]; h, w = y.stop - y.start, x.stop - x.start; R = max(h, w) + 6; p = np.zeros((R, R, 4), np.uint8); oy, ox = (R - h) // 2, (R - w) // 2; msk = (lab[y, x] == i + 1) * a[y, x]; col = c[y, x].astype(np.float32); core = nd.binary_erosion(msk > 200, iterations=2); idx = nd.distance_transform_edt(~core, return_distances=False, return_indices=True); col = col[idx[0], idx[1]] # bleed the inner colour outwards: no pale fringe
        p[..., :3] = col.mean((0, 1)); p[oy:oy + h, ox:ox + w, :3] = col; p[oy:oy + h, ox:ox + w, 3] = msk
        q = np.asarray(Image.fromarray(p[..., :3]).resize((N, N), Image.LANCZOS)); al = np.asarray(Image.fromarray(p[..., 3]).resize((N, N), Image.LANCZOS)); r, d = divmod(k, 4); sheet[r * N:(r + 1) * N, d * N:(d + 1) * N, :3] = q; sheet[r * N:(r + 1) * N, d * N:(d + 1) * N, 3] = al; k += 1
im = Image.fromarray(sheet)
for n, d in ((1024, ''), (512, '512/')): im.resize((n, n), Image.LANCZOS).save(f'{OUT}/{d}leaves.webp', quality=86, method=6, exact=True)
print(k)
