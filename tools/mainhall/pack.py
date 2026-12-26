"""pack.py <work folder> <assets/mainhall/gi.bin>: both grids as square roots in bytes, channel by channel, gzipped; beside it gi_lite.bin for phones, with cells of a metre"""
import sys, gzip, numpy as np
GS = 6.0; out = lite = b''; half = lambda a, ax: (np.take(a, range(0, a.shape[ax], 2), ax) + np.take(a, range(1, a.shape[ax], 2), ax)) / 2
for k in (0, 1):
    nx, ny, nz = np.fromfile(f'{sys.argv[1]}/scene{k}.bin', np.int32, 5)[2:]; n = nx * ny * nz; r = open(f'{sys.argv[1]}/out{k}.raw', 'rb').read(); ok = np.frombuffer(r, np.uint8, n).reshape(nz, ny, nx).astype(np.float32); E = np.frombuffer(r, np.float32, n * 18, n).reshape(nz, ny, nx, 6, 3)
    def blur(a):
        for ax in range(3): a = 0.56 * a + 0.22 * (np.roll(a, 1, ax) + np.roll(a, -1, ax))
        return a
    W = ok[..., None, None]; o = np.where(W > 0, blur(E * W) / np.maximum(blur(W), 1e-4), 0)
    for _ in range(6): num, den = blur(o * W), blur(W); g = (W == 0) & (den > 1e-3); o = np.where(g, num / np.maximum(den, 1e-4), o); W = np.maximum(W, g)
    print('grid', k, 'inside', ok.mean().round(3), 'median', np.median(o[ok > 0], axis=(0, 1)).round(3), '99.9%', np.quantile(o[ok > 0], 0.999).round(2))
    for y in range(0, ny, max(1, ny // 12)): j = int((-32.8 - (-46 if k == 0 else -41.8)) / 0.5); print('  y', y, 'middle: up', o[j, y, int(10.5 / 0.5) if k else nx // 2, 2].round(2), 'down', o[j, y, int(10.5 / 0.5) if k else nx // 2, 3].round(2), 'west', o[j, y, int(10.5 / 0.5) if k else nx // 2, 1].round(2))
    enc = lambda o: (np.sqrt(np.clip(o / GS, 0, 1)) * 255 + 0.5).astype(np.uint8).transpose(0, 1, 3, 2, 4).reshape(-1, 3).T.tobytes(); out += enc(o); h = half(half(o, 0), 2); lite += enc(half(h, 1) if k else h)
open(sys.argv[2].replace('gi.bin', 'gi_lite.bin'), 'wb').write(gzip.compress(lite, 9, mtime=0)); open(sys.argv[2], 'wb').write(gzip.compress(out, 9, mtime=0)); print(len(out), 'to', len(gzip.compress(out, 9)))
