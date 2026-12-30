#!/usr/bin/env python3
# scene.py <repo> <drawn> <out.bin> (drawn.bin and drawn.json written by tools/roofcheck/draw.mjs: the roofs and outlines as the game draws them; drawn.world.json and drawn.ground.f32 by tools/light/world.mjs: trees, areas, walks, buildings and ground as they are laid out today): the campus as the light tracer sees it, on a 1 m grid: ground, tops, surface class, wall normals, tree crowns.
# Rough on purpose: walls stand straight, roofs are hipped, crowns are ellipsoids of leaves.
import sys, json, base64, struct, math
import numpy as np
from PIL import Image, ImageDraw
repo, drawn, out = sys.argv[1:4]
D = json.load(open(repo + '/data/campus.json')); X0, Y0, X1, Y1 = D['bounds']; W, H = X1 - X0, Y1 - Y0; survey = D['trees']; D = {**D, **json.load(open(drawn + '.world.json'))}
CLS = dict(grass=0, walk=1, asphalt=2, plaza=3, water=4, wood=5, wall=6, stone=7, sand=8, field=9)  # colours: bake.c
# --- ground: the 2 m LiDAR grid as src/terrain.js smooths it
b = base64.b64decode(open(repo + '/data/dtm.b64.txt').read()); w, h = struct.unpack('<II', b[:8]); med, = struct.unpack('<f', b[8:12])
d = med + np.frombuffer(b, '<i2', w * h, 12).reshape(h, w) / 10 - 223.0; p = np.pad(d, 1, mode='edge'); d = sum(p[i:i + h, j:j + w] for i in range(3) for j in range(3)) / 9
xs = (np.arange(W) + .5) / 2 - .5; ys = (np.arange(H) + .5) / 2 - .5
c = np.clip(xs.astype(int), 0, w - 2); r = np.clip(ys.astype(int), 0, h - 2); tx = np.clip(xs - c, 0, 1)[None]; ty = np.clip(ys - r, 0, 1)[:, None]
g = (d[np.ix_(r, c)] * (1 - tx) + d[np.ix_(r, c + 1)] * tx) * (1 - ty) + (d[np.ix_(r + 1, c)] * (1 - tx) + d[np.ix_(r + 1, c + 1)] * tx) * ty
X = np.arange(W) + X0 + .5; Y = np.arange(H) + Y0 + .5
lake = Image.new('L', (W, H)); [ImageDraw.Draw(lake).polygon([(x - X0, y - Y0) for x, y in a['o']], fill=1) for a in D['areas'] if a['t'] in ('water', 'fountain')]
g = np.where(np.array(lake) > 0, g, np.fromfile(drawn + '.ground.f32', 'f4').reshape(H, W))  # the ground of today, building pits of the survey levelled; over water the survey's surface, not the bed cut under it
m = (Y > -8.5) & (Y < 16.5); i, j = int(3 - Y0), int(-104 - X0); fl = g[i, j]; brow = float(g[int(3 - Y0), int(-91 - X0)])
for yy in np.where(m)[0]:
    y = Y[yy]; k = (X > -110) & (X < (-89.5 if -3.6 < y < 10 else -96)); g[yy, k] = np.minimum(g[yy, k], fl)
# --- what lies on it
im = Image.new('L', (W, H), CLS['grass']); dr = ImageDraw.Draw(im); q = lambda P: [(x - X0, y - Y0) for x, y in P]
for a in D['areas']:
    t = {'wood': 'wood', 'parking': 'asphalt', 'asphalt': 'asphalt', 'plaza': 'plaza', 'paved': 'walk', 'court': 'walk', 'water': 'water', 'sand': 'sand', 'turf': 'field', 'fountain': 'water', 'track': 'walk'}.get(a['t'])
    if t and len(a['o']) > 2:
        dr.polygon(q(a['o']), fill=CLS[t])
        for hole in a.get('hl') or []: dr.polygon(q(hole), fill=CLS['grass'])
for rd in D['roads']: dr.line(q(rd['p']), fill=CLS['walk' if rd['f'] else 'asphalt'], width=max(2, round(rd['w'])))
cls = np.array(im)
mk = np.array(Image.open(repo + '/assets/godquad/mask.png').convert('RGB')); TH = 0.0412241; cs, sn = math.cos(TH), math.sin(TH)
XX, YY = np.meshgrid(X, Y); dx, dy = XX - 19.4, YY + 28.5; a, bb = dx * cs + dy * sn, dx * sn - dy * cs; i = np.floor((a + 128) * 2).astype(int); j = np.floor((bb + 125) * 2).astype(int)
ok = (a > -128) & (a < 168) & (bb > -125) & (bb < 290) & (i >= 0) & (j >= 0) & (i < mk.shape[1]) & (j < mk.shape[0]); inq = ok; pv = mk[np.clip(j, 0, mk.shape[0] - 1), np.clip(i, 0, mk.shape[1] - 1)]
cls[ok] = np.where(pv[ok, 0] > 0, CLS['walk'], np.where(pv[ok, 1] > 0, CLS['asphalt'], CLS['grass']))
# --- buildings: walls to the eaves, then a hipped roof up to the measured rise
top = g.copy(); raw = open(drawn + '.bin', 'rb').read(); dw, dh = np.frombuffer(raw, 'u4', 2); dz = np.frombuffer(raw, 'i2', offset=8).reshape(dh, dw)[:H * 2, :W * 2].astype('f4') / 100; dz[dz < -300] = np.nan
dz = dz.reshape(H, 2, W, 2).transpose(0, 2, 1, 3).reshape(H, W, 4); full = np.isfinite(dz).sum(2) > 1; HL = np.where(full, np.nanmean(np.where(full[..., None], dz, 0), 2), -999); lit = {b['id']: b for b in json.load(open(drawn + '.json'))}; hold = np.zeros((H, W), bool); stone = hold.copy()
own = {'Main Building', 'Basilica of the Sacred Heart', 'Sorin Hall', 'Washington Hall', 'Knights of Columbus Council Hall', 'LaFortune Student Center', 'Walsh Hall', 'Crowley Hall of Music', 'Hayes-Healy Center', 'Hurley Hall', "Saint Edward's Hall", 'Zahm Hall', 'Cavanaugh Hall'}
n = 0; old_way = []
for bd in D['buildings']:
    bd = {**bd, **lit.get(bd['id'], {})}
    if bd['h'] < 2: continue
    o = bd['o']; x0 = max(0, int(min(p[0] for p in o) - X0) - 1); y0 = max(0, int(min(p[1] for p in o) - Y0) - 1); x1 = min(W, int(max(p[0] for p in o) - X0) + 2); y1 = min(H, int(max(p[1] for p in o) - Y0) + 2)
    if x1 <= x0 or y1 <= y0: continue
    s = Image.new('L', ((x1 - x0) * 4, (y1 - y0) * 4), 0); sd = ImageDraw.Draw(s); z = lambda P: [((x - X0 - x0) * 4, (y - Y0 - y0) * 4) for x, y in P]
    sd.polygon(z(o), fill=255); [sd.polygon(z(k), fill=0) for k in bd['hl'] if len(k) > 2]
    M = np.array(s.resize((x1 - x0, y1 - y0), Image.BOX)) > 127
    if not M.any(): continue
    if bd['bt'] in ('roof', 'pavilion'): hold[y0:y1, x0:x1] |= M; continue
    kind = CLS['wall'] if bd['bt'] in ('university', 'dormitory', 'chapel', 'church', 'school', 'yes') else CLS['stone']
    if kind == CLS['stone']: S1 = M.copy(); S1[1:] |= M[:-1]; S1[:-1] |= M[1:]; S1[:, 1:] |= M[:, :-1]; S1[:, :-1] |= M[:, 1:]; stone[y0:y1, x0:x1] |= S1
    if (HL[y0:y1, x0:x1][M] > g[y0:y1, x0:x1][M] + 1.2).mean() > .5: n += 1; continue   # drawn: taken from the grid below
    if bd['n'] in own: continue
    yy, xx = np.where(M); px, py = xx + x0 + X0 + .5, yy + y0 + Y0 + .5; ws = [v for v in bd.get('w') or []]; ev = np.full(len(px), float(bd['h'])); dist = np.zeros(len(px)); rise = max([float(v[7]) for v in bd.get('m') or [] if v[6]] or [0])
    if ws:
        best = np.full(len(px), 1e9)
        for v in ws:
            ax, ay, bx, by = v[:4]; ux, uy = bx - ax, by - ay; L2 = ux * ux + uy * uy or 1; t = np.clip(((px - ax) * ux + (py - ay) * uy) / L2, 0, 1); e = np.hypot(px - ax - t * ux, py - ay - t * uy); k = e < best - .01; best[k] = e[k]; ev[k] = v[5]
        dist = best
    base = (bd['g'] - 223.0) if bd['g'] is not None else float(np.median(g[yy + y0, xx + x0])); T = base + ev + np.minimum(rise, dist * .9)
    top[yy + y0, xx + x0] = np.maximum(top[yy + y0, xx + x0], T); cls[yy + y0, xx + x0] = kind; n += 1; old_way.append(bd['n'] or bd['id'])
k = (HL > g + 1.2) & ~hold; k &= sum(np.roll(np.roll(k, i, 0), j, 1).astype(int) for i in (-1, 0, 1) for j in (-1, 0, 1)) > 4;  # lamp posts and fences left out
top[k] = np.maximum(top[k], HL[k]); cls[k] = np.where(stone[k], CLS['stone'], CLS['wall']); print('from outline and height only:', len(old_way), old_way[:12]); print('buildings', n, 'hall cells', int(k.sum()), 'ground', g.min(), g.max(), 'top', top.max())
# --- which way the walls face: slope of the blurred mask
B = (top > g + 1).astype('f4')
for _ in range(2): B = (np.roll(B, 1, 0) + B + np.roll(B, -1, 0)) / 3; B = (np.roll(B, 1, 1) + B + np.roll(B, -1, 1)) / 3
nx = np.roll(B, 1, 1) - np.roll(B, -1, 1); ny = np.roll(B, 1, 0) - np.roll(B, -1, 0); l = np.hypot(nx, ny); l[l < 1e-4] = 1; N = np.stack([nx / l * 127, ny / l * 127], -1).astype('i1')
# --- crowns [x, y, base, top, radius, density /m, r, g, b]
Q = json.load(open(repo + '/assets/godquad/trees.json')); TL = {'small': 6, 'crabapple': 5, 'redbud': 6, 'sapling': 4, 'magnolia': 7, 'purpleleaf': 6, 'pear': 9}; inQ = lambda x, y: (lambda i, j: 0 <= i < W and 0 <= j < H and inq[j, i])(int(x - X0), int(y - Y0))
old = [t for t in survey if inQ(t[0], t[1])]; tr = [(t[0], t[1], t[2] * 16, t[3], '') for t in D['trees'] if not inQ(t[0], t[1])]
for t in Q:
    if not t.get('r') or not inQ(t['x'], t['y']): continue
    hh, bd2 = 0, 20
    for o in old:
        e = (o[0] - t['x']) ** 2 + (o[1] - t['y']) ** 2
        if e < bd2: bd2, hh = e, o[2]
    if not hh or t['sp'] in TL: hh = TL.get(t['sp'], 15) * t['sy'] / 16
    tr.append((t['x'], t['y'], max(.2, hh) * 16, int(any(s in t['sp'] for s in ('pine', 'spruce', 'redwood'))), t['sp']))
for x, y, hh in [(-94, 20.5, 26), (-90, 14, 26), (-90, 8, 27), (-89, 1, 23), (-89, -5.5, 18), (-85, 18, 25), (-84, 11, 24), (-84, 5, 23), (-84, -2, 21), (-80, 14, 20), (-79, 7, 25), (-79, 1, 22), (-79, -6, 18), (-90, -13, 14), (-84, -17, 15), (-100, -17.5, 24), (-95, -18, 21)]:
    if min(math.hypot(t[0] - x, t[1] - y) for t in tr) > 3: tr.append((x, y, hh * 16 / 15, 0, ''))
AUT = [(.34, .22, .05), (.36, .16, .05), (.20, .19, .05), (.30, .20, .07), (.24, .08, .04), (.13, .15, .05)]; C = []
for i, (x, y, hh, con, sp) in enumerate(tr):
    if hh < 2: continue
    gx = g[min(H - 1, max(0, int(y - Y0))), min(W - 1, max(0, int(x - X0)))]; col = (.05, .07, .035) if con else AUT[int(abs(math.sin(i * 12.9898) * 43758.5453) % 1 * 6)]
    C.append((x, y, gx + hh * (.06 if con else .22), gx + hh, hh * (.17 if con else .29), .30 if con else .16, *col))
C.append((-92.3, 3.2, fl + 4.2, max(brow, fl + 5) + 1.5, 6.2, 2.5, .10, .095, .08))  # the rock over the Grotto's cave: a crown no light gets through
C = np.array(C, 'f4'); print('crowns', len(C))
with open(out, 'wb') as f:
    f.write(struct.pack('<6i', W, H, X0, Y0, len(C), 0)); f.write(g.astype('f4').tobytes()); f.write(top.astype('f4').tobytes()); f.write(cls.astype('u1').tobytes()); f.write(N.tobytes()); f.write(C.tobytes())
Image.fromarray(np.uint8(np.clip((top - g) * 4 + cls * 6, 0, 255))[::-1]).crop((800, 500, 1400, 1100)).save(out + '.png')
