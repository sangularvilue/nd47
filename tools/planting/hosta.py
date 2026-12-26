"""Paints the two hosta leaves of the plant atlas (generated, no picture behind them) and sets them into the finished sheets.

One smooth heart with a short tip and deep veins that run side by side from the stalk to the tip. The leaves are neutral: plants.js gives each its colour
(green, dull yellow, tan). Left: an old leaf, its edge gone brown. Right: a sound one, paler between the veins here and there.

Usage: python hosta.py assets/planting            (atlas.py calls leaves() for a full rebuild)
"""
import cv2, numpy as np, sys

lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)

def noise(n, cells, seed):
    g = np.random.default_rng(seed).random((cells + 3, cells + 3)).astype(np.float32); return cv2.resize(g, (n, n), interpolation=cv2.INTER_CUBIC)

def leaf(n, old, seed):
    """linear BGR and coverage, n x n, stalk at the bottom"""
    N = n * 3; y, x = np.mgrid[0:N, 0:N].astype(np.float32); t = np.clip((N * .985 - y) / (N * .97), 0, 1); u = (x - N / 2) / N
    e = np.clip((t - .42) / .58, 0, 1); w = t ** .5 * (1 - t) ** (.6 + .42 * e * e * (3 - 2 * e)); w = .36 * w / w.max()          # half the width: full near the stalk, then running out into a short tip
    w = w * (1 + .007 * np.sin(t * 19 + seed) * np.sign(u) * t * (1 - t) * 4); inside = (w - np.abs(u)) * N
    notch = (np.abs(u) - .035 * np.clip(1 - t / .1, 0, 1)) * N; a = np.clip(np.minimum(inside, np.where(t < .1, notch, 9)) / 3 + .5, 0, 1) * (t > 0) * (t < 1)
    s = np.abs(u) / np.maximum(w, .004); q = np.clip(s, 0, 1) ** .92 * 7.5; f = np.abs(q - np.round(q)); near = np.clip(w / .1, 0, 1)
    vein = np.exp(-(f / .085) ** 2) * near; swell = (1 - 4 * (f - .5) ** 2) * 0 + np.sin(np.pi * np.clip(f * 2, 0, 1) / 2)
    L = .60 * (1 - .40 * vein) * (.86 + .17 * swell * near + .07 * (1 - near)) * (1.0 + .10 * (t - .4)) * (.90 + .2 * noise(N, 9, seed)); mid = np.exp(-(np.abs(u) / .007) ** 2); L = L * (1 - .25 * mid)
    c = np.repeat(L[..., None], 3, 2); streak = np.clip((noise(N, 5, seed + 1) - (.45 if old else .62)) * 3.2, 0, 1) * (1 - .6 * vein); c *= 1 + streak[..., None] * (np.array([.75, 1.08, 1.28], np.float32) - 1)
    edge = inside / N + .05 * (noise(N, 14, seed + 2) - .5) + .03 * (noise(N, 30, seed + 3) - .5); k = np.clip(((.052 if old else .012) - edge) / .022, 0, 1) if old else np.clip((.010 - edge) / .02, 0, .8)
    if old: k = np.maximum(k, np.clip((t - .84 + .12 * (noise(N, 10, seed + 5) - .5)) / .05, 0, 1)); spots = noise(N, 26, seed + 4); k = np.maximum(k, np.clip((spots - .93) / .1, 0, .5) * np.clip(s * 1.6 - .3, 0, 1))
    c *= 1 + k[..., None] * (np.array([.42, .36, .46], np.float32) - 1)
    f = lambda m: cv2.resize(m.astype(np.float32), (n, n), interpolation=cv2.INTER_AREA); return f(c), f(a)

def leaves(n): return leaf(n, True, 31), leaf(n, False, 58)

if __name__ == '__main__':
    for d, q in ((sys.argv[1], 93), (sys.argv[1] + '/512', 90)):
        p = d + '/plants.webp'; im = cv2.imread(p); C = im.shape[0]; n = C // 8
        for i, (c, a) in enumerate(leaves(n)): Y, X = C * 3 // 4, C * 3 // 4 + i * n; im[Y:Y + n, X:X + n] = (enc(np.clip(c, 0, 1)) * 255 + .5).astype(np.uint8); im[Y:Y + n, C + X:C + X + n] = (a * 255 + .5).astype(np.uint8)[..., None]
        cv2.imwrite(p, im, [cv2.IMWRITE_WEBP_QUALITY, q]); print(p, im.shape)
