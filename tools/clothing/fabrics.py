"""Garment fabric tiles -> one strip of square layers.  python fabrics.py SRC OUT
SRC holds <asset>_diff.jpg and <asset>_nor_gl.jpg (1k, CC0, Poly Haven). Each layer: R, G = tangent normal x, y; B = weave tone (128 = average).
Layers 0-8 cloth, 9 folds (normal + shade), 10 print sheet (distance fields: ten numerals, two words)."""
import sys, os
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
SRC, OUT = sys.argv[1:3]; S = 512; rng = np.random.default_rng(7)
CLOTH = [('jogging_melange', 1.0), ('polar_fleece', 1.0), ('knitted_fleece', 1.0), ('denim_fabric_04', 1.0), ('terlenka', 1.0), ('bi_stretch', 0.5), ('fabric_leather_02', 0.8), ('caban', 1.0), ('ribbed_corduroy', 1.0)]
layers = []
for name, tone in CLOTH:
    c = np.asarray(Image.open(f'{SRC}/{name}_diff.jpg').convert('RGB').resize((1024, 1024))).astype(np.float32) / 255; L = (c ** 2.2) @ np.array([.2126, .7152, .0722])
    low = cv2.resize(cv2.GaussianBlur(np.tile(cv2.resize(L, (64, 64), interpolation=cv2.INTER_AREA), (3, 3)), (0, 0), 7.5)[64:128, 64:128], (1024, 1024)); r = 1 + (L / low - 1) * tone; r = cv2.resize(r, (S, S), interpolation=cv2.INTER_AREA)
    n = np.asarray(Image.open(f'{SRC}/{name}_nor_gl.jpg').convert('RGB')).astype(np.float32) / 127.5 - 1; n = cv2.resize(n[..., :2], (S, S), interpolation=cv2.INTER_AREA); n -= n.mean((0, 1)); k = np.percentile(np.hypot(*np.moveaxis(n, 2, 0)), 98)
    n = np.clip(n / k * 0.62, -1, 1)   # every weave at the same strength; the shader sets the depth per fabric
    layers.append(np.dstack([n * 127.5 + 127.5, r[..., None] * 128]).clip(0, 255)); print(name, round(float(k), 3), round(float(r.std()), 3))
# folds: soft creases mostly across the sleeve, tiling, from warped ridged noise
def noise(fx, fy):
    g = np.zeros((S, S)); y, x = np.mgrid[0:S, 0:S] / S * 2 * np.pi
    for _ in range(26):
        a, b = rng.integers(-fx, fx + 1), rng.integers(1, fy + 1); g += np.cos(a * x + b * y + rng.uniform(0, 6.283)) / np.hypot(a, b) ** 0.5
    return g / g.std()
h = np.zeros((S, S))
for fx, fy, w in ((2, 6, 1.0), (4, 13, 0.45)): h += w * np.exp(-np.abs(noise(fx, fy)) * 1.3)
h = cv2.GaussianBlur(np.tile(h, (3, 3)), (0, 0), 5)[S:2 * S, S:2 * S]; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)); gy = -(np.roll(h, -1, 0) - np.roll(h, 1, 0)); k = np.percentile(np.hypot(gx, gy), 98)
layers.append(np.dstack([-gx / k * 95 + 127.5, -gy / k * 95 + 127.5, 128 + (h - h.mean()) / h.std() * 17]).clip(0, 255))
# prints: signed distance fields of plain block numerals and place words
def sdf(text, w, h, spread, squeeze=1.0):
    K = 6; f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', h * K); x0, y0, x1, y1 = f.getbbox(text); im = Image.new('L', (x1 - x0, y1 - y0)); ImageDraw.Draw(im).text((-x0, -y0), text, fill=255, font=f)
    W, H = w * K, h * K; m = spread * K; im = im.resize((int(W - 2 * m), int(H - 2 * m))); c = Image.new('L', (W, H)); c.paste(im, (int(m), int(m))); a = np.asarray(c) > 127
    a = cv2.morphologyEx(a.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3)))
    d = cv2.distanceTransform(a, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - a, cv2.DIST_L2, 5); return cv2.resize((d / K / spread * 127 + 128).clip(0, 255).astype(np.float32), (w, h), interpolation=cv2.INTER_AREA)
P = np.zeros((S, S)); 
for i in range(10): P[(i // 5) * 160:(i // 5) * 160 + 160, i % 5 * 102:i % 5 * 102 + 102] = sdf(str(i), 102, 160, 12)
P[320:416] = sdf('GAME DAY', 512, 96, 12); P[416:512] = sdf('SOUTH BEND', 512, 96, 12); layers.append(np.dstack([P] * 3))
strip = np.concatenate(layers).round().astype(np.uint8); os.makedirs(f'{OUT}/512', exist_ok=True)
Image.fromarray(strip).save(f'{OUT}/fabrics.webp', quality=90, method=6); Image.fromarray(np.concatenate([cv2.resize(l.astype(np.float32), (256, 256), interpolation=cv2.INTER_AREA) for l in layers]).round().astype(np.uint8)).save(f'{OUT}/512/fabrics.webp', quality=88, method=6)
