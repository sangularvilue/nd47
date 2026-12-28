"""Compares every drawn roof and wall line on campus with the USGS lidar of 2017 and ranks the halls by what a walker could see of the error.

  python tools/roofcheck/check.py grid SRC/pts.npz WORK        once: the survey (tools/fetch_sources.py) as a grid of half metres, WORK/lidar.npz
  node   tools/roofcheck/draw.mjs WORK/drawn.bin THREE DECODER what the builders draw, on the same grid
  python tools/roofcheck/check.py rank WORK [--n 20] [--id ID] the list; with --id every fault of one building and WORK/ID.png: measured, drawn, difference (blue: too low, red: too high)

Rules: every hall is first laid over its own measured roof (up to 3.5 m; a shift of a metre or more is named). Then a surface within one metre sideways counts as in place, so do errors under one metre of height; leaves (several returns to a pulse) are left out. Each cubic metre between the two
surfaces counts by the share of sixteen lines of sight, from eyes 70 m away, that reach it. Halls built or changed after 2017 have nothing to be measured by and are named at the end.
"""
import json, math, os, sys, zipfile
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); DATUM = 223.0; C = 0.5
OWN = {16108956: 'crossroads', 16075175: 'crossroads', 16108939: 'crossroads', 16109833: 'libext.js', 1185999646: 'libext.js', 16066088: 'its stand is newer than the survey'}   # drawn by modules that draw.mjs does not run

BAKED = {16131678, 16131680}   # Basilica, Main Building: no wings of their own in campus.json


def grid(src, work):
    d = json.load(open(ROOT + '/data/campus.json')); x0, y0, x1, y1 = d['bounds']; W, H = round((x1 - x0) / C), round((y1 - y0) / C)
    top = np.full(W * H, -np.inf, 'f4'); many = np.zeros(W * H, 'u2'); n = np.zeros(W * H, 'u2'); z = zipfile.ZipFile(src); f, g = z.open('P.npy'), z.open('N.npy')
    def head(q): v = np.lib.format.read_magic(q); return np.lib.format.read_array_header_1_0(q)[2]
    dt = head(f); head(g)
    while True:
        b = f.read(dt.itemsize * 3 * 2000000)
        if not b: break
        p = np.frombuffer(b, dt).reshape(-1, 3); r = np.frombuffer(g.read(len(p)), 'u1'); i, j = np.floor((p[:, 0] - x0) / C).astype('i8'), np.floor((p[:, 1] - y0) / C).astype('i8'); k = (i >= 0) & (i < W) & (j >= 0) & (j < H); c = j[k] * W + i[k]; r = r[k]; last = r >> 4 == r & 15
        np.maximum.at(top, c[last], p[k, 2][last] - DATUM); np.add.at(n, c, 1); np.add.at(many, c, (r & 15 > 1).astype('u2'))
    h = np.where(np.isfinite(top), np.clip(np.round(top * 100), -32767, 32767), -32768).astype('i2').reshape(H, W)
    a = nd.uniform_filter(many.reshape(H, W).astype('f4'), 5) / np.maximum(nd.uniform_filter(n.reshape(H, W).astype('f4'), 5), 1e-3); np.savez_compressed(work + '/lidar.npz', h=h, leaf=(np.clip(a, 0, 1) * 255).astype('u1'))



def picture(work, b, l, m, e, x, y, k=5):
    top = max(np.percentile(l, 99.5), 5); X = np.linspace(0, 1, 8); pal = np.array([[40, 40, 40], [90, 0, 140], [0, 60, 230], [0, 190, 200], [0, 200, 40], [230, 230, 0], [255, 110, 0], [255, 240, 240]]); col = lambda a: np.stack([np.interp(a / top, X, pal[:, c]) for c in range(3)], -1)
    q = np.clip(e / 4, -1, 1)[..., None]; d = np.where(q > 0, 255 - q * [235, 200, 0], 255 + q * [0, 200, 235]); im = Image.fromarray(np.concatenate([a[::-1] for a in (col(l), col(m), d)], 1).astype('u1')); im = im.resize((im.width * k, im.height * k), 0); dr = ImageDraw.Draw(im); h, w = l.shape
    for p in range(3):
        for g in range(math.ceil(x / 10) * 10, int(x + w * C), 10): u = (g - x) / C * k + p * w * k; dr.line([(u, 0), (u, 5)], fill='white'); dr.text((u + 2, 0), str(g), fill='white' if p < 2 else 'black')
        for g in range(math.ceil(y / 10) * 10, int(y + h * C), 10): v = (h - (g - y) / C) * k; dr.line([(p * w * k, v), (p * w * k + 5, v)], fill='white'); dr.text((p * w * k + 7, v - 5), str(g), fill='white' if p < 2 else 'black')
    im.save(f'{work}/{b["id"]}.png')


def rank(work, top=20, one=None):
    walls_of = {b['id']: b['w'] for b in json.load(open(f'{work}/drawn.json'))}   # as src/signature leaves them
    d = json.load(open(ROOT + '/data/campus.json')); x0, y0 = d['bounds'][:2]; z = np.load(work + '/lidar.npz'); raw = open(work + '/drawn.bin', 'rb').read(); W, H = np.frombuffer(raw, 'u4', 2); D = np.frombuffer(raw, 'i2', offset=8).reshape(H, W)
    f = lambda a: np.where(a == -32768, np.nan, a / 100).astype('f4'); L, D, leaf = f(z['h']), f(D), z['leaf'] > 70
    fill = nd.maximum_filter(np.where(np.isnan(L), -99, L), 3); L = np.where(np.isnan(L), np.where(fill > -90, fill, np.nan), L)
    owner = Image.new('I', (int(W), int(H))); dr = ImageDraw.Draw(owner); B = d['buildings']; px = lambda o: [((p[0] - x0) / C - 0.5, (p[1] - y0) / C - 0.5) for p in o]
    for i, b in sorted(enumerate(B), key=lambda q: -q[1]['a']): dr.polygon(px(b['o']), fill=i + 1)
    owner = np.array(owner); dist, (jj, ii) = nd.distance_transform_edt(owner == 0, return_indices=True); near = np.where(dist * C <= 4, owner[jj, ii], 0); del dist, jj, ii
    tall = np.fmax(np.where(leaf & (near == 0), np.nan, L), D); rows, skipped = [], []; sl = nd.find_objects(near); ang = [(math.cos(a), math.sin(a)) for a in np.arange(16) * math.pi / 8]
    slope = lambda a: (lambda gy, gx: (gx, gy, np.hypot(gx, gy)))(*np.gradient(nd.median_filter(a, 5), C))
    for i, b in enumerate(B):
        if one and b['id'] != one or sl[i] is None: continue
        s = tuple(slice(max(0, q.start - 6), min(m, q.stop + 6)) for q, m in zip(sl[i], (H, W))); base = b['g'] - DATUM; mine = near[s] == i + 1; inside = owner[s] == i + 1
        m = np.nan_to_num(D[s] - base, nan=0.0); v = tuple(slice(max(0, q.start - 7), min(n, q.stop + 7)) for q, n in zip(s, (H, W))); a, c = np.maximum(np.nan_to_num(L[v] - base), 0), np.isfinite(L[v]) & ~leaf[v]; M = np.maximum(m, 0); a0 = [q.start - w.start for q, w in zip(s, v)]
        def misfit(dx, dy): w = tuple(slice(o + g, o + g + n) for o, g, n in zip(a0, (dy, dx), m.shape)); return (np.minimum(np.abs(a[w] - M), 4)[c[w]].mean() + 0.004 * math.hypot(dx - 1, dy + 1), dx, dy) if min(w[0].start, w[1].start) >= 0 and a[w].shape == m.shape else (99, 0, 0)
        mv = min(misfit(dx, dy) for dx in range(-7, 8) for dy in range(-7, 8))[1:] if b['a'] > 150 else (1, -1); s0 = s; s = tuple(slice(q.start + g, q.stop + g) for q, g in zip(s, mv[::-1])); l = L[s] - base   # the outlines come from OpenStreetMap and lie half a metre off the survey everywhere, some halls up to two: the hall is laid over its own measured roof first
        t = leaf[s]; l = np.where(np.isnan(l), m, l); l0, m0 = np.where(l > 2, l, 0), np.where(m > 2, m, 0)
        if b['id'] in OWN or b['n'] == 'Notre Dame Stadium' or (m0[inside] > 0).mean() < 0.3: skipped.append((b, OWN.get(b['id'], 'drawn elsewhere'))); continue
        if (b.get('src') in ('manual', 'unknown') and b['id'] not in BAKED) or (l0[inside] > 0).mean() < 0.5: skipped.append((b, 'not in the survey')); continue
        rng = lambda a: (nd.minimum_filter(a, 5), nd.maximum_filter(a, 5)); (la, lb), (ma, mb) = rng(l0), rng(m0); out = lambda a, lo, hi: np.where(a > hi, a - hi, np.where(a < lo, a - lo, 0)); e1, e2 = out(l0, ma, mb), -out(m0, la, lb)   # > 0: the hall is higher than drawn
        e = np.where(np.abs(e1) < np.abs(e2), e1, e2); bad = mine & (np.abs(e) > 1) & ~(t & ~nd.binary_erosion(inside, iterations=4)) & ~(t & (e > 0)); bad = nd.binary_opening(bad, np.ones((3, 3))); see = np.zeros(l.shape, 'f4'); J, I = np.nonzero(bad)
        if len(J):
            h = np.maximum(l0, m0)[J, I]; n = np.zeros(len(J), 'f4')
            for c, w in ang:
                ok = np.ones(len(J), bool)
                for r in range(3, 141, 2): u, v = np.clip(I + s0[1].start + np.round(c * r).astype(int), 0, W - 1), np.clip(J + s0[0].start + np.round(w * r).astype(int), 0, H - 1); q = tall[v, u] - base; ok &= ~(q > h + (1.7 - h) * r / 140 + 0.4)
                n += ok
            see[J, I] = n / 16
        vol = np.abs(e) * see * C * C * bad; lab, k = nd.label(bad); parts = []
        gx, gy, gs = slope(l); hx, hy, hs = slope(m); quiet = nd.binary_erosion(inside & ~t, iterations=2) & (l0 > 0) & (m0 > 0); pit = lambda g: nd.binary_opening((g > 0.28) & (g < 2), np.ones((4, 4)))
        both = quiet & pit(gs) & pit(hs); turn = both & (np.abs(gx * hx + gy * hy) < 0.4 * gs * hs); flat = quiet & pit(gs) & (hs < 0.08); steep = quiet & (gs < 0.08) & pit(hs); area = lambda a: float(nd.binary_opening(a, np.ones((3, 3))).sum() * C * C)
        for r in range(1, k + 1):
            g = lab == r; v = float(vol[g].sum()); A = g.sum() * C * C
            if A < 4: continue
            j, q = [float(np.average(w, weights=vol[g] + 1e-6)) for w in np.nonzero(g)]; a, c = float(np.median(l0[g])), float(np.median(m0[g])); parts.append((v, A, x0 + (q + s0[1].start + 0.5) * C, y0 + (j + s0[0].start + 0.5) * C, a, c, 'missing' if c < 2 and a > 2 else 'too much' if a < 2 else 'too low' if a > c else 'too high'))
        if one: picture(work, b, l0, m0, e * bad, x0 + s0[1].start * C, y0 + s0[0].start * C)
        # wall lines: where the survey falls to the ground across each long wall
        walls = []
        for w in walls_of.get(b['id'], []):
            wl = math.hypot(w[2] - w[0], w[3] - w[1])
            if w[4] > 0 or w[5] < 3 or wl < 5: continue
            ux, uy = (w[2] - w[0]) / wl, (w[3] - w[1]) / wl; S = np.arange(1, wl - 1 + 1e-6, 0.5); O = np.arange(-5, 5.01, 0.25); X = w[0] + ux * S[:, None] + uy * O; Y = w[1] + uy * S[:, None] - ux * O; J, I = np.clip(np.round((Y - y0) / C - 0.5).astype(int), 8, H - 9), np.clip(np.round((X - x0) / C - 0.5).astype(int), 8, W - 9); q, k, lf = np.nan_to_num(L[J + mv[1], I + mv[0]] - base), np.nan_to_num(D[J, I] - base), leaf[J + mv[1], I + mv[0]]; own = (q[:, O <= -4] > 0.6 * w[5]).all(1) & (q[:, O >= 4] < 1.2).all(1) & (lf[:, O > 1].mean(1) < 0.3) & (k[:, O <= -4] > 0.6 * w[5]).all(1) & (k[:, O >= 4] < 1.2).all(1)
            if own.mean() < 0.4: continue
            foot = lambda a: np.array([O[np.nonzero(h)[0].max()] for h in a[own] > min(2.2, w[5] * 0.5)]); off = foot(q) - foot(k); o = float(np.median(off))   # the outermost cell over two metres, as measured and as drawn
            if abs(o) >= 1 and np.mean(np.abs(off - o) < 0.8) > 0.6: walls.append((abs(o) * wl * w[5] * 0.5, o, wl, (w[0] + w[2]) / 2, (w[1] + w[3]) / 2))
        parts.sort(reverse=True); walls.sort(reverse=True); rows.append((sum(p[0] for p in parts) + max(0, sum(w[0] for w in walls) - sum(p[0] for p in parts) * 0.5), b, parts, walls, area(turn), area(flat), area(steep), mv))
    rows.sort(key=lambda r: -r[0])
    for r in rows[:top]:
        v, b, parts, walls, tu, fl, st, mv = r; why = [f'{p[6]} {p[4]:.1f} m measured, {p[5]:.1f} drawn, {p[1]:.0f} m2 at {p[2]:.0f},{p[3]:.0f}' for p in parts[:12 if one else 3]] + [f'wall {w[2]:.0f} m long at {w[3]:.0f},{w[4]:.0f} is {abs(w[1]):.1f} m further {"out" if w[1] > 0 else "in"}' for w in walls[:12 if one else 2]]
        why += [f'ridge runs across on {tu:.0f} m2'] * (tu > 25) + [f'pitched but drawn flat on {fl:.0f} m2'] * (fl > 25) + [f'flat but drawn pitched on {st:.0f} m2'] * (st > 25); dx, dy = mv[0] * C - 0.5, mv[1] * C + 0.5; why += [f'all of it stands {abs(dx):.1f} m too far {"west" if dx > 0 else "east"}, {abs(dy):.1f} m too far {"south" if dy > 0 else "north"} of its neighbours\' offset'] * (math.hypot(dx, dy) >= 1); print(f'{v:6.0f}  {b["n"] or "(no name)"} {b["id"]}: ' + '; '.join(why))
    if not one: print(len(rows), 'halls measured; median', round(float(np.median([r[0] for r in rows]))), 'm3. Not measured:', '; '.join(f'{b["n"] or b["id"]} ({w})' for b, w in skipped if b['a'] > 150))


if __name__ == '__main__':
    a = sys.argv[1:]; opt = lambda k, v: int(a[a.index(k) + 1]) if k in a else v
    if a[:1] == ['grid']: grid(a[1], a[2])
    elif a[:1] == ['rank']: rank(a[1], opt('--n', 20), opt('--id', None))
    else: print(__doc__)
