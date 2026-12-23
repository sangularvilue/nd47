# npz -> raw binary for pack.mjs: header [nv, nf], positions f32, normals f32, ao + curvature f32, indices u32
import sys, os, numpy as np
W = os.environ.get('WORK', '/tmp/statues')
for n in sys.argv[1:]:
    d = np.load(f'{W}/{n}.npz'); 
    with open(f'{W}/{n}.raw', 'wb') as f: np.array([len(d['V']), len(d['F'])], '<u4').tofile(f); d['V'].astype('<f4').tofile(f); d['N'].astype('<f4').tofile(f); np.stack([d['ao'], d['cur']], 1).astype('<f4').tofile(f); d['F'].astype('<u4').tofile(f)
