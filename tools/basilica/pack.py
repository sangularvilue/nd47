"""pack.py glass <glass.webp> <glass512.rgb> | pack.py gi <out.raw,out2.raw,...> <nx> <ny> <nz> <assets/basilica>"""
import sys, numpy as np, cv2
if sys.argv[1] == 'glass':
    im = cv2.resize(cv2.imread(sys.argv[2])[..., ::-1], (512, 512), interpolation=cv2.INTER_AREA); l = (im / 255.0) ** 2.2; (np.sqrt(l) * 255).astype(np.uint8).tofile(sys.argv[3]); sys.exit()
nx, ny, nz = map(int, sys.argv[3:6]); n = nx * ny * nz; raws = [open(p, 'rb').read() for p in sys.argv[2].split(',')]
oks = [np.frombuffer(r, np.uint8, n).reshape(nz, ny, nx).astype(np.float32) for r in raws]; hits = sum(oks); ok = (hits > 0).astype(np.float32)  # mean of the passes in which a point was inside
E = sum(np.frombuffer(r, np.float32, n * 18, n).reshape(nz, ny, nx, 6, 3) * o[..., None, None] for r, o in zip(raws, oks)) / np.maximum(hits, 1)[..., None, None]
def blur(a, w):  # small separable filter that ignores points inside walls
    for ax in range(3):
        k = np.array([0.22, 0.56, 0.22], np.float32); b = np.zeros_like(a)
        for i, q in zip((-1, 0, 1), k): b += np.roll(a, i, ax) * q
        a = b
    return a
W = ok[..., None, None]; num, den = blur(E * W, 1), blur(W, 1); out = np.where(W > 0, num / np.maximum(den, 1e-4), 0)
for _ in range(6):  # grow outwards into the walls so interpolation never reads black
    num, den = blur(out * W, 1), blur(W, 1); g = (W == 0) & (den > 1e-3); out = np.where(g, num / np.maximum(den, 1e-4), out); W = np.maximum(W, g)
print('irradiance: median', np.median(out[ok > 0], axis=(0, 1)), '99.9%', np.quantile(out[ok > 0], 0.999), 'inside', ok.mean())
for y in (1, 6, 14, 28): print('y', y, 'nave up/down', out[80, y, nx // 2, 2].round(3), out[80, y, nx // 2, 3].round(3))
GS = 6.0; a = np.sqrt(np.clip(out / GS, 0, 1)); a = a.transpose(0, 1, 3, 2, 4).reshape(nz, ny, nx * 6, 3)  # six directions side by side in x
cols = 7 if False else 4; rows = -(-nz // cols); sheet = np.zeros((rows * ny, cols * nx * 6, 3), np.float32)
for z in range(nz): r, c = divmod(z, cols); sheet[r * ny:(r + 1) * ny, c * nx * 6:(c + 1) * nx * 6] = a[z]
cv2.imwrite(sys.argv[6] + '/gi.webp', (sheet[..., ::-1] * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 96]); print(sheet.shape)
