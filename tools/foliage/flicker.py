"""python3 flicker.py <dir with frames> [<dir to compare>]: how much a tree flickers after its motion is taken out.
Every 16-pixel block is laid on the frame before with the shift (quarter pixels, up to 5) that fits best; what is left, in eight-bit steps of brightness, is flicker. Only pixels of the tree of the last frame are counted."""
import sys, glob, os
import numpy as np
from PIL import Image
K = np.exp(-np.arange(-4, 5) ** 2 / 2 / 1.3 ** 2).astype(np.float32); K /= K.sum()
RAW = lambda f: np.asarray(Image.open(f).convert('RGB'), np.float32) @ np.array([.3, .59, .11], np.float32)

def L(f):       # a slight blur, as the eye has it: shifting single sharp pixels by a fraction would itself count as flicker
    a = RAW(f)
    for ax in (0, 1): a = sum(k * np.roll(a, i - 4, ax) for i, k in enumerate(K))
    return a


def shift(a, dy, dx):
    iy, ix = int(np.floor(dy)), int(np.floor(dx)); fy, fx = dy - iy, dx - ix; r = lambda y, x: np.roll(a, (-y, -x), (0, 1))
    return (r(iy, ix) * (1 - fx) + r(iy, ix + 1) * fx) * (1 - fy) + (r(iy + 1, ix) * (1 - fx) + r(iy + 1, ix + 1) * fx) * fy

def run(d):
    F = [L(f) for f in sorted(glob.glob(d + '/[0-9]*.png'))]; bare = RAW(d + '/bare.png'); B = 16; h, w = (s // B * B for s in F[0].shape); blk = lambda a: a[:h, :w].reshape(h // B, B, w // B, B).sum((1, 3)); mask = (np.abs(RAW(sorted(glob.glob(d + '/[0-9]*.png'))[-1]) - bare) > 3).astype(np.float32); m = blk(mask); m[0] = m[-1] = 0; m[:, 0] = m[:, -1] = 0; res = []; big = []
    # one global shift first, then each block round it
    for a, b in zip(F, F[1:]):
        best = None
        for dx in np.arange(-5, 5.1, 1): e = np.abs(shift(a, 0, dx) - b)[8:-8, 8:-8].mean(); best = min(best or (e, dx), (e, dx))
        E = None
        for dx in best[1] + np.arange(-1.5, 1.6, .25):
            for dy in np.arange(-.5, .6, .25): D = np.abs(shift(a, dy, dx) - b); e = blk(D * mask); E = e if E is None else np.minimum(E, e)
        res.append(E[m > 40].sum() / max(1, m[m > 40].sum()))
    c = F[-1][mask > 0].std(); return np.mean(res), np.max(res), c, int(mask.sum())

ds = sys.argv[1:]
for n in sorted(os.listdir(ds[0])):
    if os.path.isdir(f'{ds[0]}/{n}'):
        o = n.ljust(14)
        for d in ds: r = run(f'{d}/{n}'); o += f' | {r[0]:6.2f}  worst {r[1]:6.2f}  contrast {r[2]:5.1f}  px {r[3]:6d}'
        print(o, flush=True)
