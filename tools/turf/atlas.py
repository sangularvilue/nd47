"""Paints the blade / leaf atlas for src/extras/turf.js.   usage: atlas.py OUTDIR
1024 x 1024, tips up. Upper half: 16 blade strips of 64 px (0-4 Kentucky bluegrass, 5-8 fescue, 9-10 browned tips, 11-12 yellowing, 13-15 dead).
Lower half: two clover leaves (256), two dandelion leaves and a plantain leaf (128 x 512), two seed heads (64 x 512), dandelion flower and clock, two maple leaves, an oak leaf, an elm leaf, a brown leaf and a twig (128).
blades_c: albedo + alpha.  blades_n: R,G = OpenGL normal xy, B = light let through."""
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt
OUT = sys.argv[1]; N = 1024; rng = np.random.default_rng(47)
srgb = lambda l: np.where(l <= .0031308, l * 12.92, 1.055 * np.maximum(l, 1e-6) ** (1 / 2.4) - .055)
col = np.zeros((N, N, 3)); alp = np.zeros((N, N)); hei = np.zeros((N, N)); tra = np.ones((N, N)) * .8
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(h, w, sy, sx): n = gaussian_filter(rng.standard_normal((h, w)), (sy, sx), mode='nearest'); return n / (n.std() + 1e-9)
V = np.array

# ---- blades: v = 0 at the sheath, 1 at the tip; x = -1..1 across
H, W = 512, 64
v = (1 - (np.arange(H) + .5) / H)[:, None] * np.ones((1, W)); x = ((np.arange(W) + .5) / W * 2 - 1)[None] * np.ones((H, 1))
KBG, FES, YEL, DEAD, SHE, TAN = V([.074, .148, .034]), V([.060, .122, .035]), V([.205, .215, .050]), V([.400, .315, .165]), V([.215, .225, .105]), V([.330, .240, .115])
for k in range(16):
    kind = 'kbg' if k < 5 else 'fes' if k < 9 else 'tip' if k < 11 else 'yel' if k < 13 else 'dead'
    base = {'kbg': KBG, 'fes': FES, 'tip': KBG, 'yel': KBG * .6 + YEL * .4, 'dead': DEAD}[kind] * (1 + .13 * rng.standard_normal()) * (1 + .05 * rng.standard_normal(3))
    nv = {'fes': 5}.get(kind, 8) + rng.integers(0, 2); ph = noise(H, 1, 60, 0) * .12
    vein = np.cos((x + ph * .3) * np.pi * nv); vein = np.sign(vein) * np.abs(vein) ** .8
    streak = noise(H, W, 40, .8); blot = noise(H, W, 14, 9)
    c = base * (1 + .13 * vein + .09 * streak + .07 * blot)[..., None]
    rib = np.exp(-(x / .10) ** 2); c = c * (1 + .35 * rib[..., None] * V([1, .8, .9]))           # pale midrib
    c = c * (1 - .16 * ss(.72, 1, np.abs(x)))[..., None]
    c = c * (.86 + .30 * v)[..., None] * (V([1, 1, 1]) + (v[..., None] - .5) * V([.16, .02, -.10]))  # yellower towards the light
    s = (1 - ss(.02, .30 if kind != 'dead' else .2, v + noise(H, W, 20, 12) * .02))[..., None]; c = c * (1 - s) + SHE * (1 + .1 * vein[..., None]) * s * (1 if kind != 'dead' else 1.1)
    if kind == 'yel': m = ss(-.2, 1.4, noise(H, W, 36, 5) + (v - .5) * 1.8)[..., None]; c = c * (1 - m) + YEL * (1 + .12 * vein[..., None]) * m
    edge = {'tip': .72 + .10 * (k - 9), 'yel': .93}.get(kind, .972)       # mower-cut ends dry back a few millimetres
    if kind != 'dead': m = ss(edge - .02, edge + .025, v + noise(H, W, 5, 3) * .012 + .02 * np.abs(x))[..., None]; c = c * (1 - m) + TAN * (1 + .2 * streak[..., None] * .4) * (1 - .35 * ss(.985, 1, v))[..., None] * m
    if kind == 'dead': m = ss(.6, 1.8, noise(H, W, 10, 4))[..., None]; c = c * (1 - .28 * m)
    for _ in range(rng.integers(1, 5) if kind != 'dead' else 8):  # rust flecks, bites
        cy, cx, r = rng.uniform(.25, .95), rng.uniform(-.8, .8), rng.uniform(.004, .012); m = np.exp(-(((v - cy) / r) ** 2 + ((x - cx) / (r * 14)) ** 2))[..., None] * .7; c = c * (1 - m) + V([.17, .095, .035]) * m
    X = k * W; col[:H, X:X + W] = c; alp[:H, X:X + W] = 1
    hei[:H, X:X + W] = .8 * vein - 2.6 * rib + np.abs(x) * 5.0
    tra[:H, X:X + W] = np.clip((.62 if kind == 'dead' else .95) - .16 * (vein > .2) - .4 * rib - .35 * s[..., 0], 0, 1)

def paste(X, Y, c, a, h, t):
    q, w = a.shape; col[Y:Y + q, X:X + w] = c; alp[Y:Y + q, X:X + w] = a; hei[Y:Y + q, X:X + w] = h; tra[Y:Y + q, X:X + w] = t
# ---- clover: three broad leaflets with a pale chevron
for j in range(2):
    Q = 256; yy, xx = np.mgrid[0:Q, 0:Q]; xx = (xx + .5) / Q * 2 - 1; yy = 1 - (yy + .5) / Q * 2
    c = np.zeros((Q, Q, 3)); a = np.zeros((Q, Q)); h = np.zeros((Q, Q)); fine = noise(Q, Q, 1.2, 1.2); big = noise(Q, Q, 14, 14)
    for l in range(3):
        an = np.pi / 2 + l * 2.0944 + rng.normal() * .07; u = xx * np.cos(an) + yy * np.sin(an); w = -xx * np.sin(an) + yy * np.cos(an); r = u / .93
        half = .47 * np.sin(np.pi * np.clip(r, 0, 1) ** .72) ** .62 * (1 - .16 * ss(.86, 1, r) * (np.abs(w) < .1)); m = (u > .015) & (r < 1 - .06 * np.exp(-(w / .09) ** 2)) & (np.abs(w) < half)
        side = np.cos((u * 1.0 - np.abs(w) * .75) * 62); mid = np.exp(-(w / .012) ** 2)
        chev = np.exp(-((r - .52 + np.abs(w) * .62) / .055) ** 2) * ss(.44, .30, np.abs(w)) * (.75 if j == 0 else .4)
        q = V([.060, .150, .034]) * (1 + .07 * side + .10 * big + .06 * fine + .3 * mid - .15 * ss(.75, 1, np.abs(w) / np.maximum(half, 1e-3)))[..., None]; q = q * (1 - chev[..., None]) + V([.20, .29, .15]) * chev[..., None]
        c[m] = q[m]; a[m] = 1; h[m] = (side * .5 - 3 * mid + np.abs(w) * 26)[m]
    if j == 1: s = ss(1.2, 2.2, big)[..., None]; c = c * (1 - s) + V([.20, .17, .06]) * s
    paste(0, 512 + j * 256, c, a, h, .8 + 0 * a)
# ---- dandelion (saw-toothed) and plantain (ribbed) leaves
for j in range(3):
    Q, w = 512, 128; y = 1 - (np.arange(Q) + .5) / Q; xx = (np.arange(w) + .5) / w * 2 - 1; yy = y[:, None] + 0 * xx[None]; xx = xx[None] + 0 * yy; ax = np.abs(xx)
    big, fine = noise(Q, w, 16, 16), noise(Q, w, 1.3, 1.3)
    if j < 2:
        env = .97 * ss(0, .62, yy) ** .8 * (1 - ss(.80, 1.0, yy)) ** .6 + .05; lob = np.where(xx > 0, 1, .93); p = (yy * (7 + j) - (1 - ax) * .55 + (xx > 0) * .31) % 1.0  # teeth point back to the crown
        half = env * (.26 + .74 * (1 - p) ** (.8 + .4 * j) * lob) * (1 - .25 * ss(.7, .9, yy)) + .10 * ss(.72, .82, yy) * (1 - ss(.93, 1, yy)); base = V([.070, .150, .032])
    else: half = .92 * np.sin(np.pi * np.clip((yy - .24) / .76, 0, 1) ** .85) ** .7 + .10 * (yy < .3); base = V([.078, .148, .038])
    half = half + noise(Q, w, 6, 6) * .012; m = ax < half
    mid = np.exp(-(ax / (.09 * (1.15 - yy))) ** 2); side = np.cos((yy * 1.0 - ax * .12) * 150) ** 8 if j < 2 else sum(np.exp(-((ax - q * half) / .025) ** 2) for q in (.33, .66))
    c = base * (1 + .16 * big + .07 * fine + .18 * side - .12 * ss(.7, 1, ax / np.maximum(half, 1e-3)))[..., None]
    mc = V([.30, .27, .15]) if j == 2 else V([.30, .20, .13]) * (1 - yy[..., None] * .5) + V([.0, .10, .0]); c = c * (1 - .85 * mid[..., None]) + mc * .85 * mid[..., None]
    s = ss(1.3, 2.4, big + (ax > half - .1) * .7)[..., None]; c = c * (1 - s) + V([.19, .12, .05]) * s
    paste(256 + j * 128, 512, c, m * 1.0, -4 * mid + 2 * side + ax * 9 + big * 2, np.clip(.75 - .5 * mid - .15 * side, 0, 1))
# ---- seed heads: a panicle of spikelets on hair-thin branches
for j in range(2):
    Q, w = 512, 64; f = 4; a = np.zeros((Q, w)); c = np.ones((Q, w, 3)) * V([.33, .27, .14]); yy, xx = np.mgrid[0:Q, 0:w].astype(float)
    def dot(cx, cy, rx, ry, an, k):
        x0, y0 = xx - cx, yy - cy; u = x0 * np.cos(an) + y0 * np.sin(an); z = -x0 * np.sin(an) + y0 * np.cos(an); m = (u / rx) ** 2 + (z / ry) ** 2 < 1; a[m] = 1; c[m] = k * (1 + .25 * (u / rx)[m])[..., None]
    a[(np.abs(xx - 32 - 3 * np.sin(yy / 90 + j)) < 1.7) & (yy > 26)] = 1; c[yy > 250] = V([.17, .20, .07])
    for q in range(30):
        cy = 22 + q * 7.4; s = 1 if q % 2 else -1; L = (5 + 21 * np.sin(np.pi * min(1, (q + 3) / 31)) ** 1.2) * rng.uniform(.6, 1.05); cx = 32 + 3 * np.sin(cy / 90 + j)
        for e in range(int(L * 1.6)): a[int(min(511, cy + 13 - e * .55)), int(np.clip(cx + s * e / 1.6, 1, 62))] = 1
        for e in range(3): z = 1 - e * .3; dot(np.clip(cx + s * L * z, 4, 59), cy + 13 - L * z * .88 - 2, 5.4, 2.1, -s * .9 + rng.normal() * .3, V([.36, .29, .15]) * rng.uniform(.7, 1.15) if rng.random() < .75 else V([.20, .16, .10]))
    paste(640 + j * 64, 512, c, a, c[..., 0] * 40, .7 + 0 * a)
# ---- dandelion flower and clock, seen from above
Q = 256; yy, xx = np.mgrid[0:Q, 0:Q]; xx = (xx + .5) / Q * 2 - 1; yy = (yy + .5) / Q * 2 - 1; r = np.hypot(xx, yy); th = np.arctan2(yy, xx)
c = np.zeros((Q, Q, 3)); a = np.zeros((Q, Q)); h = np.zeros((Q, Q))
for ring, (n, R) in enumerate([(46, .97), (40, .82), (34, .66), (26, .48), (16, .3)]):
    s = (th / (2 * np.pi) * n + ring * .37) % 1 - .5; i = np.floor(th / (2 * np.pi) * n + ring * .37).astype(int) % n; Rl = R * rng.uniform(.88, 1.03, n)[i]; m = (r < Rl - .03 * (np.abs(s) > .16) * 1.2) & (np.abs(s) < .5 - .05 * (r > .3))
    q = V([.86, .53, .010]) * (.62 + .38 * ss(R - .5, R, r) - .22 * (np.abs(s) > .38) + ring * .02)[..., None]; c[m] = q[m]; a[m] = 1; h[m] = ring * 6 + np.cos(s * np.pi)[m] * 3
small = lambda c, a, h: (np.dstack([(c[..., k] * a).reshape(128, 2, 128, 2).mean((1, 3)) for k in range(3)]) / np.maximum(a.reshape(128, 2, 128, 2).mean((1, 3)), .25)[..., None], (a.reshape(128, 2, 128, 2).mean((1, 3)) > .4) * 1.0, h[::2, ::2] * .5)
c, a, h = small(c, a, h); paste(768, 512, c, a, h, .4 + 0 * a)
c = np.ones((Q, Q, 3)) * V([.60, .58, .53]); a = np.zeros((Q, Q)); a[r < .13] = 1; c[r < .13] = V([.20, .15, .08])
for _ in range(120):
    an, R = rng.uniform(0, 6.283), np.sqrt(rng.uniform(.02, .86)); px, py = R * np.cos(an), R * np.sin(an); t = np.clip((xx * px + yy * py) / (R * R), .12 / R, 1); a[np.hypot(xx - px * t, yy - py * t) < .006] = 1
    dx, dy = xx - px, yy - py; d = np.hypot(dx, dy); g = np.arctan2(dy, dx); a[(d < .16) & (np.abs(np.sin(g * 5 + an)) * d < .013)] = 1
c, a, h = small(c, a, a * 4); paste(896, 512, c, a, h, .9 + 0 * a)
# ---- what the trees drop
def leaf(X, Y, kind, tone, tone2, seed):
    r = np.hypot(xx, yy + .12); th = np.arctan2(xx, -(yy + .12)); big = noise(Q, Q, 18, 18); fine = noise(Q, Q, 1.5, 1.5); vein = np.zeros((Q, Q))
    if kind == 'maple':
        R = np.zeros((Q, Q)) + .34
        for an, L, w in ((0, .84, .62), (.92, .82, .62), (-.92, .80, .62), (1.85, .56, .60), (-1.85, .58, .60)):
            d = np.abs((th - an + np.pi) % (2 * np.pi) - np.pi); R = np.maximum(R, L * np.clip(1 - (d / w) ** 1.15, 0, 1) ** .8 * (1 - .20 * np.sin(np.clip(d * 9.5, 0, np.pi)) ** 2) + .02); vein += np.exp(-(d * r / .014) ** 2) * (r < L)
        m = r < R + .015
    else:
        v0 = (.86 - yy) / 1.72; env = np.sin(np.pi * np.clip(v0, 0, 1) ** (.75 if kind == 'oak' else .9)) ** .7 * (.50 if kind == 'oak' else .46)
        W = env * (.76 + .24 * np.sin(v0 * 27 + 1 + .5 * (xx > 0))) if kind == 'oak' else env * (1 - .05 * np.abs(np.sin(v0 * 60)))
        x0 = xx - .06 * np.sin(v0 * 3); m = np.abs(x0) < W; vein = np.exp(-(x0 / .016) ** 2) + .5 * np.exp(-(np.sin((v0 - np.abs(x0) * .45) * 30) / .16) ** 2)
    stem = (np.abs(xx - .03 * np.sin(yy * 5)) < .018) & (yy > .05) & (yy < .97); k = ss(-.8, 1.2, big)[..., None]; c = (V(tone) * (1 - k) + V(tone2) * k) * (1 + .08 * fine)[..., None]
    c = c * (1 + .30 * np.clip(vein, 0, 1))[..., None]; spot = (noise(Q, Q, 3, 3) > 2.0)[..., None]; c = np.where(spot, c * .5, c); c = np.where((stem & ~m)[..., None], V([.20, .13, .06]), c)
    q = small(c, (m | stem) * 1.0, vein * 5 + big * 3); paste(X, Y, q[0], q[1], q[2], .55 + 0 * q[1])
leaf(768, 640, 'maple', [.52, .17, .022], [.60, .34, .035], 0); leaf(896, 640, 'maple', [.58, .42, .060], [.46, .24, .040], 1); leaf(768, 768, 'oak', [.235, .125, .052], [.33, .17, .06], 2); leaf(896, 768, 'elm', [.55, .40, .055], [.38, .26, .07], 3); leaf(768, 896, 'maple', [.215, .118, .058], [.30, .19, .10], 4)
c = np.ones((Q, Q, 3)) * V([.125, .088, .058]) * (1 + .25 * noise(Q, Q, 9, 1.4))[..., None]; a = np.zeros((Q, Q))
for (x0, y0, x1, y1, w0) in ((-.1, .95, .05, .1, .034), (.05, .1, -.05, -.92, .024), (.03, .25, .5, -.35, .018), (0, -.2, -.42, -.7, .015), (.3, -.1, .32, -.62, .012)):
    t = np.clip(((xx - x0) * (x1 - x0) + (yy - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1); a[np.hypot(xx - x0 - t * (x1 - x0) - .02 * np.sin(t * 9), yy - y0 - t * (y1 - y0)) < w0 * (1 - .4 * t)] = 1
c, a, h = small(c, a, a * 6); paste(896, 896, c, a, h, 0 * a)

# bleed the colours past the cut-outs so mip levels do not pick up black rims
low = alp[512:] > .5; ix = distance_transform_edt(~low, return_distances=False, return_indices=True); b = col[512:]; b[:] = b[ix[0], ix[1]]
gy, gx = np.gradient(gaussian_filter(hei, .7)); k = .22; n = np.dstack([-gx * k, gy * k, np.ones((N, N))]); n[..., :2] *= (gaussian_filter(alp, 1) > .9)[..., None]; n /= np.linalg.norm(n, axis=2, keepdims=True)
A = (np.dstack([srgb(np.clip(col, 0, 1)), alp]) * 255 + .5).astype(np.uint8); B = (np.dstack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, np.clip(tra, 0, 1)]) * 255 + .5).astype(np.uint8)
for s, d in ((1024, ''), (512, '512/')):
    f = lambda z: Image.fromarray(z) if s == N else Image.fromarray(z).resize((s, s), Image.BOX)
    f(A).save(f'{OUT}/{d}blades_c.webp', quality=90, method=6, exact=True); f(B).save(f'{OUT}/{d}blades_n.webp', quality=88, method=6)
if len(sys.argv) > 2: bg = np.ones((N, N, 3)) * 40; q = A[..., 3:] / 255; Image.fromarray((A[..., :3] * q + bg * (1 - q)).astype(np.uint8)).save(sys.argv[2])
