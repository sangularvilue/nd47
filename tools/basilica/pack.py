"""pack.py shade <scene.bin> <assets/basilica> | pack.py glass <glass.webp> <glass512.rgb> | pack.py gi <out.raw,out2.raw,...> <nx> <ny> <nz> <assets/basilica>"""
import sys, numpy as np, cv2
if sys.argv[1] == 'glass':
    im = cv2.resize(cv2.imread(sys.argv[2])[..., ::-1], (512, 512), interpolation=cv2.INTER_AREA); l = (im / 255.0) ** 2.2; (np.sqrt(l) * 255).astype(np.uint8).tofile(sys.argv[3]); sys.exit()
if sys.argv[1] == 'shade':  # how closed-in every spot of the plan is, at two heights: keep the numbers in step with SHADE in plan.js
    U0, V0, ST, NX, NZ, HS, K = -17, -29, 0.1, 340, 790, (4.3, 10.5), 2; raw = open(sys.argv[2], 'rb').read(); n = np.frombuffer(raw, np.int32, 1)[0]; P = np.frombuffer(raw, np.float32, n * 22, 60).reshape(n, 22)[:, :9].reshape(n, 3, 3)
    sheet = np.zeros((NZ, NX, 3), np.uint8); far = 1.5; step = ST / K
    for ch, h in enumerate(HS):
        T = P[(P[:, :, 1].min(1) < h) & (P[:, :, 1].max(1) > h)]; solid = np.zeros((NZ * K, NX * K), np.uint8)
        for t in T:
            c = [t[i] + (t[j] - t[i]) * (h - t[i, 1]) / (t[j, 1] - t[i, 1]) for i, j in ((0, 1), (1, 2), (2, 0)) if (t[i, 1] - h) * (t[j, 1] - h) < 0]
            if len(c) == 2: cv2.line(solid, *[(int((q[0] - U0) / step), int((q[2] - V0) / step)) for q in c], 1, 2)
        H, W = solid.shape; pad = int(far / step) + 2; S = np.pad(solid, pad); occ = np.zeros((H, W), np.float32); D = 40
        for a in np.arange(D) * 2 * np.pi / D:
            best = np.zeros((H, W), np.float32)
            for d in range(int(far / step), 0, -1): i, j = round(np.sin(a) * d), round(np.cos(a) * d); hit = S[pad + i:pad + i + H, pad + j:pad + j + W] > 0; best[hit] = 1 - (d - 1) * step / far
            occ += best / D
        occ = cv2.GaussianBlur(occ, (0, 0), 1.2); sheet[..., 2 - ch] = np.clip(cv2.resize(occ, (NX, NZ), interpolation=cv2.INTER_AREA) * 255, 0, 255)
    cv2.imwrite(sys.argv[3] + '/shade.webp', sheet, [cv2.IMWRITE_WEBP_QUALITY, 101]); print('shade', sheet.shape, len(raw)); sys.exit()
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
