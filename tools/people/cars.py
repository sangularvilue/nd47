"""Car-pack textures -> one atlas per car.  python cars.py SRC OUT
RGB colour (paint levelled to white), alpha = what it is: 1 paint, .75 rubber/plastic, .5 metal, .25 lamp."""
import sys, os
import numpy as np, cv2
from PIL import Image
SRC, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True)
CARS = {'compact': (4, 5, 2), 'coupe': (7, 8, 9), 'hatchback': (11, 12, 13), 'minivan': (17, 18, 15), 'offroad': (21, 22, 19), 'pickup': (25, 26, 23), 'sedan': (27, 28, 29), 'suv': (35, 36, 23), 'wagon': (37, 38, 29)}
R = lambda i: np.asarray(Image.open(f'{SRC}/cartex/{i}.' + ('jpeg' if i == 6 else 'png')).convert('RGB'))
def coded(col, mr):
    g, b = mr[..., 1].astype(int), mr[..., 2].astype(int); paint = (g < 60) & (b < 60); metal = b > 150; a = np.full(g.shape, 191, np.uint8); a[metal & (g < 200)] = 128; a[paint] = 255
    out = col.astype(np.float32); m = out.max(-1); ref = np.percentile(m[paint], 90) if paint.any() else 255; k = np.clip(m / ref, 0, 1.0)[..., None] * 235; out = np.where(paint[..., None], k, out)
    # chrome in the pack is painted light on black; keep it but lift it
    return np.dstack([out.clip(0, 255).astype(np.uint8), a])
for name, (b, mr, w) in CARS.items():
    body = coded(R(b), R(mr)); W = np.dstack([R(w), np.where(R(w + 1)[..., 2] > 150, 128, 191).astype(np.uint8)]); O = np.dstack([R(6), np.full((1024, 1024), 64, np.uint8)])
    if name == 'offroad': # paint out the lettering on the spare wheel and tailgate
        lum = body[..., :3].max(-1); txt = ((lum > 90) & (body[..., 3] < 255)).astype(np.uint8); txt[:300] = 0 if False else txt[:300]; txt = cv2.dilate(txt, np.ones((9, 9))); body[..., :3] = cv2.inpaint(body[..., :3].copy(), txt, 5, cv2.INPAINT_TELEA)
    A = np.zeros((1024, 1536, 4), np.uint8); A[:, :1024] = body; h = lambda im: cv2.resize(im, (512, 512), interpolation=cv2.INTER_AREA); A[:512, 1024:] = h(W); A[512:, 1024:] = h(O)
    im = Image.fromarray(A, 'RGBA'); im.save(f'{OUT}/{name}.webp', quality=82, alpha_quality=100, method=6, exact=True); im.resize((768, 512), Image.LANCZOS).save(f'{OUT}/{name}_s.webp', quality=78, alpha_quality=100, method=6, exact=True); print(name, os.path.getsize(f'{OUT}/{name}.webp'))
