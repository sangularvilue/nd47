"""body_in.py ASSETS_FOLDER: cuts what the football players need out of the Momentum Human Rig (Meta, Apache 2.0; mhr-assets-v1-lod1.zip and -common.zip of release v1.2.2, lod1.npz and rig.npz) into in/body.npz: metres, y up, facing +z"""
import sys, os, numpy as np
A = sys.argv[1]; z, r = np.load(A + '/lod1.npz'), np.load(A + '/rig.npz'); names = [str(x) for x in r['joint_names']]
q = r['inverse_bind_pose'].astype(float); t, (x, y, zz, w), s = q[:, :3], (q[:, 3:7] / np.linalg.norm(q[:, 3:7], axis=1, keepdims=True)).T, q[:, 7]
R = np.stack([1 - 2 * (y * y + zz * zz), 2 * (x * y - zz * w), 2 * (x * zz + y * w), 2 * (x * y + zz * w), 1 - 2 * (x * x + zz * zz), 2 * (y * zz - x * w), 2 * (x * zz - y * w), 2 * (y * zz + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(-1, 3, 3)
J = -np.einsum('jba,jb->ja', R, t) / s[:, None] / 100
np.savez_compressed(os.path.dirname(os.path.abspath(__file__)) + '/in/body.npz', rest=(z['base_shape'] / 100).astype(np.float32), shape=(z['shape_vectors'][:12] / 100).astype(np.float16), F=z['faces'].astype(np.uint16), wi=z['skin_indices'].astype(np.uint8), ww=(z['skin_weights'] * 65535).round().astype(np.uint16), J=J.astype(np.float32), parent=r['joint_parents'], joints=np.array(names))
for n in ('root', 'l_upleg', 'l_lowleg', 'l_foot', 'l_ball', 'l_uparm', 'l_lowarm', 'l_wrist', 'l_middle1', 'l_middle3', 'c_spine0', 'c_spine3', 'c_neck', 'c_head', 'l_eye'): print(n, J[names.index(n)].round(3))
