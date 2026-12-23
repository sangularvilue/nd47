# npz -> raw binary for pack.mjs: header [nv, nf], positions f32, normals f32, ao + curvature f32, indices u32
import sys, os, numpy as np
W = os.environ.get('WORK', '/tmp/statues')
for n in sys.argv[1:]:
    d = dict(np.load(f'{W}/{n}.npz')); V, F = d['V'].astype(float), d['F']; d['F'] = F if np.einsum('ij,ij->', V[F[:, 0]], np.cross(V[F[:, 1]], V[F[:, 2]])) > 0 else F[:, ::-1]  # outward winding
    with open(f'{W}/{n}.raw', 'wb') as f: np.array([len(d['V']), len(d['F'])], '<u4').tofile(f); d['V'].astype('<f4').tofile(f); d['N'].astype('<f4').tofile(f); np.stack([d['ao'], d['cur']], 1).astype('<f4').tofile(f); d['F'].astype('<u4').tofile(f)
