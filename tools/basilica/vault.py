#!/usr/bin/env python3
"""The paintings of the vaults and the apse for the near versions: larger, with brushwork that follows the forms, one key of colour.
usage: vault.py <folder with the source photographs> <assets/basilica>   -> vault.webp, heaven.webp, and the key "hi" in atlas.json
Same CC0 sources as art.py (README.md); clouds and layout are our own."""
import sys, json
import numpy as np, cv2
import heaven
from heaven import smooth, noise, puff, paste, cut, CARR, W

S, OUT = sys.argv[1], sys.argv[2]
rd = lambda n: cv2.imread(f'{S}/{n}.jpg')
N = (2560, 2250); sheet = np.zeros((N[1], N[0], 3), np.uint8); alpha = np.full((N[1], N[0]), 255, np.uint8); uv = {}

def flow(f, s):
    """direction along the forms (unit vectors), from a smoothed structure tensor"""
    g = cv2.GaussianBlur(f @ W, (0, 0), 1.0); x, y = cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1); a, b, c = (cv2.GaussianBlur(q, (0, 0), s) for q in (x * x, x * y, y * y))
    th = 0.5 * np.arctan2(2 * b, a - c) + np.pi / 2; return np.cos(th).astype(np.float32), np.sin(th).astype(np.float32)

def along(f, vx, vy, n, step=1.0):
    """average along the flow, n steps each way"""
    h, w = f.shape[:2]; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); out = f.copy(); tot = 1.0
    for sgn in (-1, 1):
        px, py = xx.copy(), yy.copy(); dx, dy = vx * sgn, vy * sgn
        for i in range(n):
            px += dx * step; py += dy * step; qx, qy = (cv2.remap(v, px, py, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for v in (vx, vy)); s = np.sign(qx * dx + qy * dy); s[s == 0] = 1; dx, dy = qx * s, qy * s
            k = np.exp(-((i + 1) / n) ** 2 * 2); out += cv2.remap(f, px, py, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) * k; tot += k
    return out / tot

def brush(f, n=5, strokes=0.10, crisp=1.1, seed=1):
    """paint: colour drawn out along the forms, edges set again, and the ridges of the hairs"""
    f = f.astype(np.float32); vx, vy = flow(f, 5.0); p = along(f, vx, vy, n); p = p + (p - cv2.GaussianBlur(p, (0, 0), 1.5)) * crisp + (p - cv2.GaussianBlur(p, (0, 0), 14)) * 0.28
    h, w = f.shape[:2]; r = np.random.default_rng(seed).random((h, w)).astype(np.float32); r = cv2.GaussianBlur(r, (0, 0), 0.9); r = along(r, vx, vy, 9); r = (r - r.mean()) / (r.std() + 1e-6)
    return np.clip(p * (1 + strokes * 0.5 * np.clip(r, -2, 2))[..., None], 0, 1)

def key(f, gamma, sat, tint, lo=0.5, hi=99.5, floor=0.03):
    """stretch the darkest and lightest tones apart, then one warm light over all"""
    l = f @ W; a, b = np.percentile(l, [lo, hi]); f = np.clip((f - a) / (b - a), 0, 1) ** gamma; l = (f @ W)[..., None]; return np.clip((l + (f - l) * sat) * np.array(tint, np.float32) * (1 - floor) + floor * np.array((0.5, 0.8, 1.0), np.float32), 0, 1)

def put(name, f, x, y, a=None):
    h, w = f.shape[:2]; sheet[y:y + h, x:x + w] = (f * 255).astype(np.uint8)
    if a is not None: alpha[y:y + h, x:x + w] = (a * 255).astype(np.uint8)
    e = 1.5; uv[name] = [round((x + e) / N[0], 5), round(1 - (y + h - e) / N[1], 5), round((x + w - e) / N[0], 5), round(1 - (y + e) / N[1], 5)]

def crop(n, y0, y1, x0, x1, w, h): im = rd(n); H, L = im.shape[:2]; return cv2.resize(im[int(y0 * H):int(y1 * H), int(x0 * L):int(x1 * L)], (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255

put('crown', brush(key(crop('carracci', .075, .72, .06, .952, 2000, 1243), 0.74, 1.22, (0.90, 1.0, 1.05)), 3, 0.045, 0.9), 0, 0)
put('trinity', brush(key(crop('rubens', .03, .97, .03, .97, 550, 667), 0.95, 0.72, (1.0, 0.98, 0.95)), 2, 0.04, 0.9), 2006, 0)
put('vision', brush(key(crop('mengs', .15, .82, .185, .81, 550, 667), 0.80, 1.1, (0.86, 0.95, 1.0)), 2, 0.04, 0.9), 2006, 670)
put('glory', brush(key(crop('maul', .03, .75, .04, .96, 550, 766), 0.85, 1.0, (0.86, 1.0, 1.1)), 2, 0.04, 0.9), 2006, 1340)

lib = heaven.library(rd, 1000)
def clean(fig, lift=0.72):
    """an even outline, and lighter tones, to be read from the floor"""
    c, a = fig; a = smooth(0.42, 0.62, cv2.GaussianBlur(a, (0, 0), a.shape[0] / 130)).astype(np.float32); l = (c @ W)[..., None]; return np.clip(l + (c - l) * 1.2, 0, 1).astype(np.float32) ** lift, a
heaven.KM = 230; sky = heaven.ceiling(rd, {k: clean(f) for k, f in lib.items()}, 2048).astype(np.float32) / 255
cv2.imwrite(OUT + '/heaven.webp', (brush(sky, 3, 0.05, 0.9) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
def group(fig, size, seed, height, wide=1.0):
    """figures seated in a bank of cloud that carries them, lit from above, with a breath of light behind"""
    r = np.random.default_rng(seed); q = size * 2; C = np.full((q, q, 3), 0.5, np.float32); C[:] = (0.46, 0.74, 0.90); A = np.zeros((q, q), np.float32); n = noise(q, q, q / 9, 6, seed); c, a = fig
    m = cv2.GaussianBlur(a, (0, 0), a.shape[0] / 130); a = smooth(0.42, 0.62, m); c = np.clip(c, 0, 1); l = (c @ W)[..., None]; c = np.clip(l + (c - l) * 1.2, 0, 1) ** 0.70  # an even outline; lifted, to be read from the floor
    p = np.argwhere(a > 0.5); w, h = np.ptp(p[:, 1]), np.ptp(p[:, 0]); k = min(height * q / h, 0.86 * q / w); foot = p[:, 0].max(); x0 = np.where(a.max(0) > 0.5)[0]; band = np.where(a[int(foot * 0.7):foot].max(0) > 0.5)[0].mean(); y = q * 0.86; top = y - h * k
    lit, mid = (0.80, 0.93, 1.0), (0.42, 0.56, 0.68)
    for _ in range(26): t = r.uniform(0, 1); puff(C, n, q * (0.5 + r.uniform(-0.36, 0.36) * wide * (1 - 0.55 * t)), y - (y - top) * 0.72 * t, q * r.uniform(0.07, 0.13), (-0.3, -0.95), lit, mid, 0.92, 0.95, A)  # behind them
    paste(C, (c, a), q / 2 + (band - x0.mean()) * k, y, 0, k, A=A)
    for i in range(34): puff(C, n, q * (0.5 + r.uniform(-0.42, 0.42) * wide), y + q * r.uniform(-0.035, 0.055), q * r.uniform(0.035, 0.085), (-0.3, -0.95), lit, (0.36, 0.48, 0.60), 1, 0.95, A)  # before their feet
    yy, xx = np.mgrid[0:q, 0:q].astype(np.float32) / q; A *= smooth(0.0, 0.05, np.minimum(np.minimum(xx, 1 - xx), np.minimum(yy, 1 - yy)))
    C = brush(np.clip(C, 0, 1), 4, 0.06, 0.9, seed); return cv2.resize(C, (size, size), interpolation=cv2.INTER_AREA), np.clip(cv2.resize(A, (size, size), interpolation=cv2.INTER_AREA), 0, 1)
for i, n in enumerate(['flute', 'viol', 'mary', 'father']): g = group(lib[n], 498, 40 + i, 0.72); put(f'seat{i}', g[0], i * 501, 1246, g[1])
for i, f in enumerate(heaven.winged(rd, 900)): g = group(f, 498, 60 + i, 0.78, 0.62); put(f'wing{i}', g[0], i * 501, 1748, g[1])
cv2.imwrite(OUT + '/vault.webp', np.dstack([sheet, alpha]), [cv2.IMWRITE_WEBP_QUALITY, 88])
j = json.load(open(OUT + '/atlas.json')); j['hi'] = uv; json.dump(j, open(OUT + '/atlas.json', 'w')); print(uv)
if len(sys.argv) > 3: a = alpha[..., None] / 255; cv2.imwrite(sys.argv[3], (sheet * a + np.array((46, 140, 200)) * (1 - a)).astype(np.uint8))
