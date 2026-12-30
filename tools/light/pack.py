#!/usr/bin/env python3
# pack.py <outdir> name=file.f32,x0,y0,nx,ny,cell ...   the baked volumes as lossy pictures (layers side by side, A/Bx/By/Bz one above the other) and gi.json
import sys, json, os
import numpy as np
from PIL import Image
S = 2.2; out = sys.argv[1]; os.makedirs(out, exist_ok=True); J = {'scale': S, 'vol': {}}
for a in sys.argv[2:]:
    n, r = a.split('='); f, x0, y0, nx, ny, c = r.split(','); nx, ny = int(nx), int(ny); d = np.fromfile(f, 'f4').reshape(5, 4, ny, nx, 3); A = np.maximum(d[:, 0], 1e-3)
    q = [np.sqrt(np.clip(A / S, 0, 1))] + [np.clip(d[:, i] / (2 * A), -1, 1) * .5 + .5 for i in (1, 2, 3)]
    im = np.concatenate([np.concatenate(list(p), 1) for p in q], 0); Image.fromarray(np.uint8(im * 255 + .5)).save(f'{out}/{n}.webp', quality=94 if n == 'coarse' else 95, method=6)
    J['vol'][n] = [float(x0), float(y0), nx, ny, float(c)]; print(n, im.shape, os.path.getsize(f'{out}/{n}.webp') // 1024, 'kB')
    e = np.asarray(Image.open(f'{out}/{n}.webp').convert('RGB')).astype('f4') / 255 - im; print('  rms error', float(np.sqrt((e ** 2).mean())))
    if 'open' in J: continue
    o = d[4].reshape(4, -1, 3); k = o[3, :, 1] > np.percentile(o[3, :, 1], 60); J['open'] = [[round(float(x), 4) for x in m[k].mean(0)] for m in o]      # the open field
json.dump(J, open(out + '/gi.json', 'w')); print(J)
