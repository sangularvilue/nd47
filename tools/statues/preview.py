# Quick clay preview: splat a dense mesh with a z-buffer.
import numpy as np
from PIL import Image
def shot(P, N, lo, hi, ppm, yaw=0, light=(-0.55, 0.6, 0.6)):
    c, s = np.cos(yaw), np.sin(yaw); R = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]); p, n = P @ R.T, N @ R.T; W, H = int((hi[0] - lo[0]) * ppm), int((hi[1] - lo[1]) * ppm)
    f = n[:, 2] > -0.05; p, n = p[f], n[f]; x = ((p[:, 0] - lo[0]) * ppm).astype(int); y = ((hi[1] - p[:, 1]) * ppm).astype(int); ok = (x >= 0) & (y >= 0) & (x < W) & (y < H); x, y, z, n = x[ok], y[ok], p[ok][:, 2], n[ok]
    o = np.argsort(z); k = (y * W + x)[o]; l = np.array(light) / np.linalg.norm(light); h = l + [0, 0, 1]; h /= np.linalg.norm(h); sh = 0.16 + 0.12 * n[:, 1] + 0.62 * np.clip(n @ l, 0, 1) + 0.35 * np.clip(n @ h, 0, 1) ** 30
    im = np.full(W * H, 0.03); im[k] = sh[o]; im = im.reshape(H, W); from scipy.ndimage import grey_closing; hole = im == 0.03; c = grey_closing(im, 5); im[hole] = c[hole]; return Image.fromarray((np.clip(im, 0, 1) ** 0.6 * 255).astype('u1'))
def row(ims):
    o = Image.new('L', (sum(i.width for i in ims), max(i.height for i in ims))); x = 0
    for i in ims: o.paste(i, (x, 0)); x += i.width
    return o
def col(ims):
    o = Image.new('L', (max(i.width for i in ims), sum(i.height for i in ims))); y = 0
    for i in ims: o.paste(i, (0, y)); y += i.height
    return o
