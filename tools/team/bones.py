"""python bones.py OUT.json OUT.bin: every exercise as keys of bone matrices (three rows of four, 16 bit: turns / 32767, metres / 8192), for the bones the meshes use"""
import sys, json, numpy as np, body as Y
used = json.loads(open(sys.argv[3]).read()) if len(sys.argv) > 3 else list(range(len(Y.J))); V = Y.shape('back'); poses = {}; rows = []; A = np.diag([-1., 1, -1]) # the campus has them look along -z
for n in Y.POSES:
    k = Y.keys(n, 13 if len(Y.POSES[n]) == 4 else 5); poses[n] = [len(rows), len(k), int(len(Y.POSES[n]) == 4)]
    for p in k: W, t = Y.place(p, V, Y.WI, Y.WW); W = A @ W @ A; t = t @ A + [0, .017, 0]; rows.append(np.concatenate([np.clip(np.round(W[used] * 32767), -32767, 32767), np.round(t[used] * 8192)[..., None]], 2).reshape(-1))
np.array(rows).astype('<i2').tofile(sys.argv[2]); json.dump(dict(bones=len(used), rows=len(rows), poses=poses), open(sys.argv[1], 'w')); print(len(rows), 'keys', len(used), 'bones')
