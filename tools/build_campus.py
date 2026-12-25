"""Builds data/campus.json and data/dtm.b64.txt from public survey data.

  python tools/build_campus.py SRC [--jobs 4]

SRC holds what fetch_sources.py downloads:
  osm/*.xml   OpenStreetMap extracts (API 0.6 tiles)          © OpenStreetMap contributors, ODbL
  pts.npz     USGS 3DEP LiDAR returns in plan metres           public domain
  naip.png    USDA NAIP aerial mosaic, 2.5 px/m                public domain

Buildings that are already in campus.json keep their id, name and classification; everything measured is refitted.
Plan coordinates: metres east/north of the Golden Dome.
"""
import argparse, base64, glob, json, math, multiprocessing as mp, os, struct, sys
import xml.etree.ElementTree as ET
import numpy as np
import shapely
from scipy import ndimage
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fit_roofs, survey_fixes

LAT0, LON0 = 41.70300, -86.23920
KX, KY = math.cos(math.radians(LAT0)) * 111320, 110574
X0, Y0, X1, Y1 = BOUNDS = (-1950, -1400, 1600, 1500)
DATUM = 223.0
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FRAME = box(*BOUNDS)
# Hand-built in the viewer: these keep their hand-set massing
KEEP = {'Main Building', 'Basilica of the Sacred Heart', 'Notre Dame Stadium', 'Stepan Center', 'Joyce Athletic Center', 'Hesburgh Library'}
KEEP_IDS = {1185987280, 1185999646, 1188681935, 16109833}
HOUSE = {'house', 'detached', 'semidetached_house', 'residential', 'garage', 'garages', 'shed', 'bungalow', 'terrace'}
# Storeys × height for halls finished after the LiDAR flight (eave height in metres)
NEWER = {'Irish Athletic Center': 19, 'Walsh Family Hall of Architecture': 15, 'Raclin Murphy Museum of Art': 15, 'McCourtney Hall East': 17.5, 'McKenna Hall': 12, 'Baumer Hall': 13.5, 'Johnson Family Hall': 13.5,
         'Graham Family Hall': 13.5, 'Grojean Hall': 13.5}
FOOT = {'footway', 'path', 'cycleway', 'steps', 'pedestrian', 'bridleway', 'track'}
RW = dict(motorway=14, motorway_link=7, trunk=13, primary=13, primary_link=7, secondary=11, secondary_link=6, tertiary=9, unclassified=7, residential=7.5, living_street=6,
          service=5, track=3, pedestrian=6, footway=2.6, path=2, cycleway=2.6, steps=2.5, bridleway=2)
r1 = lambda p: [round(p[0], 1), round(p[1], 1)]


def num(v):
    try: return float(str(v).replace(',', '.').split()[0])
    except (ValueError, IndexError): return None


# ---------------------------------------------------------------- OpenStreetMap
class Osm:
    def __init__(self, folder):
        self.nodes, self.ways, self.rels = {}, {}, {}
        for f in glob.glob(folder + '/*.xml'):
            for e in ET.parse(f).getroot():
                t = {x.get('k'): x.get('v') for x in e.findall('tag')}; i = int(e.get('id') or 0)
                if e.tag == 'node': self.nodes[i] = ((float(e.get('lon')) - LON0) * KX, (float(e.get('lat')) - LAT0) * KY, t)
                elif e.tag == 'way': self.ways[i] = ([int(n.get('ref')) for n in e.findall('nd')], t)
                elif e.tag == 'relation': self.rels[i] = ([(m.get('type'), int(m.get('ref')), m.get('role')) for m in e.findall('member')], t)

    def line(self, i): return [self.nodes[n][:2] for n in self.ways[i][0] if n in self.nodes]

    def polys(self):
        """(id, tags, polygon) for every closed way and multipolygon."""
        for i, (nd, t) in self.ways.items():
            if t and len(nd) > 3 and nd[0] == nd[-1] and all(n in self.nodes for n in nd): yield i, t, Polygon(self.line(i)).buffer(0)
        for i, (ms, t) in self.rels.items():
            if t.get('type') not in ('multipolygon', None): continue
            L = {False: [], True: []}
            for ty, ref, role in ms:
                if ty == 'way' and ref in self.ways and len(self.line(ref)) > 1: L[role == 'inner'].append(LineString(self.line(ref)))
            if not L[False]: continue
            out = unary_union(list(polygonize(unary_union(L[False])))); inn = unary_union(list(polygonize(unary_union(L[True])))) if L[True] else None
            if not out.is_empty: yield i, t, out.difference(inn) if inn is not None else out


def parts(g): return [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area > 4]


def rings(poly):
    p = shapely.geometry.polygon.orient(poly)
    return [r1(q) for q in p.exterior.coords[:-1]], [[r1(q) for q in r.coords[:-1]] for r in p.interiors if Polygon(r).area > 2]


def area_type(t):
    g = t.get('golf'); sport = t.get('sport', '')
    if g in ('green', 'tee', 'fairway'): return g
    if g == 'bunker' or t.get('natural') in ('sand', 'beach'): return 'sand'
    if t.get('natural') == 'water' or t.get('water') or t.get('waterway') == 'riverbank': return 'water'
    if t.get('amenity') == 'parking': return None if t.get('parking') in ('multi-storey', 'underground') else 'parking'
    if t.get('leisure') == 'track': return 'track'
    if t.get('leisure') == 'pitch':
        if sport in ('tennis', 'basketball', 'pickleball', 'volleyball', 'beachvolleyball', 'multi'): return 'sand' if 'volleyball' in sport else 'court'
        return 'turf' if t.get('surface') == 'artificial_turf' else 'pitch'
    if t.get('leisure') == 'golf_course': return 'golf'
    if t.get('natural') == 'wood' or t.get('landuse') == 'forest': return 'wood'
    if t.get('natural') in ('scrub', 'wetland', 'grassland') or t.get('landuse') == 'meadow': return 'meadow'
    if t.get('landuse') in ('grass', 'recreation_ground', 'village_green', 'flowerbed') or t.get('leisure') in ('park', 'garden', 'dog_park'): return 'grass'
    if t.get('landuse') == 'residential': return 'residential'
    if t.get('landuse') == 'cemetery' or t.get('amenity') == 'grave_yard': return 'cemetery'
    if t.get('landuse') in ('farmland', 'allotments'): return 'farm'
    if t.get('landuse') in ('commercial', 'retail', 'industrial', 'construction', 'utility'): return 'paved'
    if t.get('leisure') == 'playground': return 'playground'
    if t.get('amenity') == 'fountain': return 'fountain'
    if t.get('highway') in ('pedestrian', 'footway') and t.get('area') == 'yes': return 'plaza'
    if t.get('leisure') == 'bleachers' or t.get('building') == 'grandstand': return None


def read_areas(osm):
    out = []
    for i, t, p in osm.polys():
        if t.get('building') or t.get('building:part'): continue
        k = area_type(t)
        if not k: continue
        for q in parts(p.intersection(FRAME)):
            o, h = rings(q.simplify(.05))
            if len(o) > 2: out.append(dict(t=k, n=t.get('name', ''), o=o, hl=h, **({'sp': t['sport']} if k in ('court', 'pitch', 'turf') and t.get('sport') else {})))
    out.sort(key=lambda a: -Polygon(a['o']).area)      # small patches draw over big ones
    return out


def clip_line(p):
    g = LineString(p).intersection(FRAME)
    return [[r1(q) for q in l.coords] for l in getattr(g, 'geoms', [g]) if l.geom_type == 'LineString' and l.length > 1]


def read_roads(osm):
    roads, rails, bars = [], [], []
    for i, (nd, t) in osm.ways.items():
        hw = t.get('highway')
        if hw in RW or t.get('golf') == 'cartpath' or t.get('railway') == 'rail' or t.get('barrier') in ('fence', 'wall', 'retaining_wall', 'hedge'):
            p = osm.line(i)
            if len(p) < 2: continue
        else: continue
        if t.get('railway') == 'rail':
            if not t.get('service'): rails += clip_line(p)
            continue
        if t.get('barrier') and hw not in RW: bars += [dict(t=t['barrier'], p=q, **({'h': num(t['height'])} if num(t.get('height')) else {})) for q in clip_line(p)]; continue
        if t.get('area') == 'yes' or t.get('location') == 'underground' or t.get('tunnel') == 'yes' or (num(t.get('layer')) or 0) < 0: continue
        hw = hw if hw in RW else 'path'; w = RW[hw]
        if hw == 'service': w = {'driveway': 3.2, 'parking_aisle': 6}.get(t.get('service'), 5)
        if hw == 'footway': w = {'sidewalk': 1.8, 'crossing': 3}.get(t.get('footway'), 2.6)
        if num(t.get('width')): w = min(20, num(t['width']))
        if num(t.get('lanes')) and hw in ('primary', 'secondary', 'tertiary', 'trunk'): w = max(w, num(t['lanes']) * 3.4)
        for q in clip_line(p): roads.append(dict(t=hw, f=int(hw in FOOT), w=round(w, 1), p=q, n=t.get('name', ''), br=int(t.get('bridge') == 'yes')))
    return roads, rails, bars


def read_nodes(osm, roads, old_pois):
    pois, props = [], []; inside = lambda p: X0 < p[0] < X1 and Y0 < p[1] < Y1
    L = shapely.linestrings
    def tree(rs): return [r for r in rs], shapely.STRtree([LineString(r['p']) for r in rs])
    allr, ta = tree(roads); cars, tc = tree([r for r in roads if not r['f']])
    def near(x, y, rs, tr):
        i = tr.nearest(Point(x, y)); g = tr.geometries[i]; d = g.distance(Point(x, y))
        if d > 12: return None
        s = g.project(Point(x, y)); a, b = g.interpolate(max(0, s - .3)), g.interpolate(min(g.length, s + .3))
        return math.atan2(b.y - a.y, b.x - a.x), rs[i]['w'], d
    for i, (x, y, t) in osm.nodes.items():
        if not t or not inside((x, y)): continue
        n = t.get('name', '')
        if t.get('tourism') in ('artwork', 'attraction') or t.get('historic') or t.get('man_made') in ('water_tower', 'tower', 'flagpole', 'obelisk', 'cross') or t.get('amenity') == 'place_of_worship' or n.endswith('Gate'):
            k = 'art' if t.get('tourism') == 'artwork' else 'gate' if n.endswith('Gate') else 'worship' if t.get('amenity') == 'place_of_worship' else 'water_tower' if t.get('man_made') == 'water_tower' else 'misc'
            pois.append(dict(n=n, k=k, p=r1((x, y))))
        k = next((t[c] for c in ('amenity', 'highway', 'man_made', 'leisure', 'barrier', 'golf') if t.get(c) in PROPS), None)
        if not k: continue
        k = PROPS[k] or k
        if k in ('crossing', 'traffic_signals', 'stop'):
            r = near(x, y, cars, tc)
            if r and r[2] <= 3: props.append(dict(k=k, x=round(x, 1), y=round(y, 1), a=round(r[0], 3), w=r[1]))
        else:
            r = near(x, y, allr, ta); props.append(dict(k=k, x=round(x, 1), y=round(y, 1), a=round(r[0], 3) if r else 0))
    have = {(p['n'], p['k']) for p in pois}
    pois += [p for p in old_pois if (p['n'], p['k']) not in have or p['k'] in ('water_tower',)]
    return pois, props


PROPS = {k: None for k in ('crossing', 'bollard', 'bench', 'bus_stop', 'traffic_signals', 'lift_gate', 'gate', 'stop', 'surveillance', 'flagpole', 'bicycle_parking', 'mast', 'street_lamp',
                           'picnic_table', 'waste_basket', 'pin')}
PROPS['hole'] = 'pin'


# ---------------------------------------------------------------- LiDAR
class Lidar:
    """Returns bucketed on a 10 m grid (x from -2000, y from -1450, 365 buckets per row)."""
    def __init__(self, f):
        z = np.load(f); self.P, self.C, self.N, self.idx = z['P'], z['C'], z['N'], z['idx']

    def near(self, x0, y0, x1, y1):
        r = [np.arange(self.idx[j * 365 + max(0, int((x0 + 2000) // 10))], self.idx[j * 365 + min(364, int((x1 + 2000) // 10)) + 1])
             for j in range(max(0, int((y0 + 1450) // 10)), min(304, int((y1 + 1450) // 10)) + 1)]
        i = np.concatenate(r); return self.P[i], self.C[i]


def build_dtm(L):
    W, H = (X1 - X0) // 2, (Y1 - Y0) // 2
    m = L.C == 2; p = L.P[m]; c = ((p[:, 0] - X0) / 2).astype(int); r = np.floor((p[:, 1] - Y0) / 2).astype(int); k = (p[:, 0] >= X0) & (c < W) & (r >= 0) & (r < H)
    key = r[k] * W + c[k]; n = np.bincount(key, minlength=W * H); s = np.bincount(key, weights=p[k, 2], minlength=W * H)
    with np.errstate(all='ignore'): g = (s / n).reshape(H, W)
    bad = ~np.isfinite(g); i = ndimage.distance_transform_edt(bad, return_indices=True)[1]; f = g[i[0], i[1]]
    # smooth only the interpolated patches (under buildings, water)
    b = f.copy()
    for _ in range(12): b = np.where(bad, ndimage.uniform_filter(b, 5), f)
    return b


def write_dtm(g, path):
    med = float(np.median(g)); q = np.clip(np.round((g - med) * 10), -32768, 32767).astype('<i2')
    open(path, 'w').write(base64.b64encode(struct.pack('<IIf', g.shape[1], g.shape[0], med) + q.tobytes()).decode())


_L = _I = None
def _init(src):
    global _L, _I
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = None
    _L = Lidar(src + '/pts.npz'); _I = np.asarray(Image.open(src + '/naip.png').convert('RGB'))


def roof_colour(ax, o):
    """Median aerial colour well inside a wing."""
    u = np.linspace(o['u0'], o['u1'], 11)[1:-1]; v = np.linspace(o['v0'], o['v1'], 11)[1:-1]
    q = fit_roofs.rot(np.stack(np.meshgrid(u, v), -1).reshape(-1, 2), -ax)
    x = np.clip(((q[:, 0] + 2000) * 2.5).astype(int), 0, _I.shape[1] - 1); y = np.clip(((1600 - q[:, 1]) * 2.5).astype(int), 0, _I.shape[0] - 1)
    return [int(c) for c in np.median(_I[y, x], 0)]


def fit_building(b):
    o = np.array(b['o']); P, C = _L.near(*(o.min(0) - 8), *(o.max(0) + 8)); poly = Polygon(b['o'], b['hl']).buffer(0)
    shapely.prepare(poly); ring = poly.buffer(7).difference(poly.buffer(1)); shapely.prepare(ring)
    gd = P[(C == 2) & shapely.contains_xy(ring, P[:, 0], P[:, 1])]
    g = float(np.percentile(gd[:, 2], 30)) if len(gd) > 5 else b.get('g') or float(np.median(P[:, 2]))
    if b.get('g') is not None: g = b['g']
    k = shapely.contains_xy(poly, P[:, 0], P[:, 1]); q = P[k] - [0, 0, g]; up = (C[k] != 2) & (q[:, 2] > 1.8)
    # was it standing when the LiDAR was flown? count 2 m cells with and without returns above head height
    cell = lambda a: len(np.unique((a[:, 0] // 2) * 1e5 + a[:, 1] // 2))
    built = cell(q[up]) / max(1, cell(q)) if len(q) else 0; res = dict(g=round(g, 2), built=round(built, 2))
    small = poly.area < 60; fit = None
    if built > (.45 if small else .6) and b['n'] not in NEWER: fit = fit_roofs.fit(b['o'], b['hl'], q[up]); res['src'] = 'lidar'
    if fit is None or (fit['err'] > 2.2 and b['k'] == 1):
        lv = b['lv'] or (1 if b['bt'] in ('garage', 'shed', 'garages') else 2 if b['k'] == 1 else 4 if b['bt'] == 'dormitory' else 3 if b['a'] > 500 else 1)
        e = lv * (2.8 if b['k'] == 1 else 3.9) + (.3 if b['k'] == 1 else .8); e = NEWER.get(b['n'], e); hip = b['k'] == 1 or b['n'] in ('Baumer Hall', 'Johnson Family Hall', 'Graham Family Hall', 'Grojean Hall') or b['bt'] in ('dormitory', 'chapel', 'church')
        d = (int(hip), max(e, 2.6), .6 if b['k'] == 1 else 1.0); fit = fit_roofs.fit(b['o'], b['hl'], q[:0], d); res['src'] = 'levels'
    if fit is None: return b['id'], res
    f2 = lambda v: round(float(v), 2); ms = []
    for o in fit['m']:
        c = fit_roofs.rot([[(o['u0'] + o['u1']) / 2, (o['v0'] + o['v1']) / 2]], -fit['ax'])[0]; hu, hv, ax = (o['u1'] - o['u0']) / 2, (o['v1'] - o['v0']) / 2, 0
        if o['t'] == 1: hu, hv, ax = hv, hu, 1             # ridge always along the first axis
        ms.append([f2(c[0]), f2(c[1]), f2(hu), f2(hv), ax, f2(o['e']), o['k'], f2(o['r']), f2(o['cap']), '%02x%02x%02x' % tuple(roof_colour(fit['ax'], o))])
    res.update(ax=round(fit['ax'], 4), m=ms, w=[[f2(v) for v in w] for w in fit['w']], err=round(fit['err'], 2), top=f2(fit['top']))
    return b['id'], res


def read_trees(L, dtm, blds, roads, areas):
    """Tree tops: local maxima of the canopy height, away from roofs."""
    W, H = X1 - X0, Y1 - Y0; P, C = L.P, L.C
    m = (C == 1) & (P[:, 0] > X0) & (P[:, 0] < X1) & (P[:, 1] > Y0) & (P[:, 1] < Y1); p = P[m]
    c = np.minimum((p[:, 0] - X0).astype(int), W - 1); r = np.minimum((p[:, 1] - Y0).astype(int), H - 1); h = p[:, 2] - dtm[r // 2, c // 2]; k = (h > 2.5) & (h < 42); key = r[k] * W + c[k]
    o = np.lexsort((h[k], key)); hs, ks = h[k][o], key[o]; last = np.append(np.nonzero(np.diff(ks))[0], len(ks) - 1)
    T = np.zeros(W * H); T[ks[last]] = hs[last]; T = T.reshape(H, W); n = np.bincount(key, minlength=W * H).reshape(H, W)
    from PIL import Image, ImageDraw
    im = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(im); px = lambda q: [(a - X0, b - Y0) for a, b in q]
    for b in blds:
        for q in parts(Polygon(b['o']).buffer(1.6 if b['a'] > 60 else .8)): dr.polygon(px(q.exterior.coords), fill=1)
    for a in areas:
        if a['t'] in ('water', 'track', 'court', 'turf', 'green', 'fountain'): dr.polygon(px(a['o']), fill=1)
    for q in roads:
        if not q['f']: dr.line(px(q['p']), fill=1, width=max(1, int(q['w'] * .8)))
    block = np.asarray(im) > 0
    canopy = np.where(n > 0, T, 0); canopy = ndimage.grey_closing(canopy, 3); sm = ndimage.gaussian_filter(canopy, .9); out = []
    dens = ndimage.uniform_filter((canopy > 2.5).astype(float), 5)
    for lo, hi, rad in ((2.5, 7, 2), (7, 13, 3), (13, 20, 4), (20, 45, 5)):
        yy, xx = np.mgrid[-rad:rad + 1, -rad:rad + 1]; mx = ndimage.maximum_filter(sm, footprint=xx ** 2 + yy ** 2 <= rad * rad + 1)
        y, x = np.nonzero((sm == mx) & (sm > lo * .86) & (sm <= hi * .86) & ~block & (dens > .42)); out.append(np.stack([x, y, sm[y, x] / .9], 1))
    q = np.concatenate(out); q = q[np.argsort(-q[:, 2])]
    keep, occ = [], {}
    for x, y, h in q:                                    # crowns don't share a trunk
        rad = 2.2 + h * .16; c = (int(x // 6), int(y // 6))
        if any((x - a) ** 2 + (y - b) ** 2 < rad * rad for i in (-1, 0, 1) for j in (-1, 0, 1) for a, b in occ.get((c[0] + i, c[1] + j), ())): continue
        occ.setdefault(c, []).append((x, y)); keep.append((x, y, h))
    q = np.array(keep); xi, yi = q[:, 0].astype(int), q[:, 1].astype(int)
    # crown shape: conifers fall away quickly from a sharp tip
    ring = [(int(round(3 * math.cos(a))), int(round(3 * math.sin(a)))) for a in np.arange(0, 6.28, .785)]
    fall = np.mean([canopy[np.clip(yi + j, 0, H - 1), np.clip(xi + i, 0, W - 1)] for i, j in ring], 0) / q[:, 2]
    con = (fall < .5) & (q[:, 2] > 7)
    return [[round(X0 + x + .5, 1), round(Y0 + y + .5, 1), round(min(2.1, max(.3, h / 16)), 2), int(c)] for (x, y, h), c in zip(q, con)]


def read_doors(osm, blds, roads):
    """Entrances: mapped `entrance` nodes, plus wherever a footpath runs into a wall."""
    segs, own = [], []
    for b in blds:
        if b['k'] == 1 or b['bt'] in ('roof', 'shed', 'garage') or b['a'] < 90: continue
        ws = [w[:4] for w in b['w'] if w[4] <= 0 and w[5] > 2.9] if b.get('w') else [[*p, *q] for p, q in zip(b['o'], b['o'][1:] + b['o'][:1])]
        for w in ws:
            if math.hypot(w[2] - w[0], w[3] - w[1]) > 2.4: segs.append(w); own.append(b['id'])
    tr = shapely.STRtree([LineString([w[:2], w[2:]]) for w in segs]); out = []
    cand = [(x, y, 2 if t.get('entrance') == 'main' else 1, 3.) for x, y, t in osm.nodes.values() if t.get('entrance') and t['entrance'] not in ('garage', 'service')]
    cand += [(*r['p'][e], 0, 2.2) for r in roads if r['f'] for e in (0, -1)]
    for x, y, main, tol in cand:
        i = int(tr.nearest(Point(x, y))); g = tr.geometries[i]
        if g.distance(Point(x, y)) > tol: continue
        a, b = np.array(segs[i][:2]), np.array(segs[i][2:]); L = np.hypot(*(b - a)); d = (b - a) / L; s = min(max(float(np.dot([x, y] - a, d)), 1.2), L - 1.2); q = a + d * s
        if any((q[0] - o[0]) ** 2 + (q[1] - o[1]) ** 2 < 25 for o in out): continue
        out.append([round(q[0], 2), round(q[1], 2), round(d[1], 3), round(-d[0], 3), main, own[i]])
    return out


def read_buildings(osm, old):
    have = {(b['id'], b['part']) for b in old}; out = list(old)
    for i, t, p in osm.polys():
        part = 'building:part' in t and 'building' not in t
        if part or t.get('building', 'no') == 'no' or (i, 0) in have or t.get('location') == 'underground': continue
        for q in parts(p):
            if q.area < 9 or not FRAME.contains(q): continue
            c = q.centroid; bt = t['building']; nm = t.get('name', ''); campus = -690 < c.x < 1070 and -1010 < c.y < 1030; lv = num(t.get('building:levels'))
            smc = c.x < -690 and bt in ('university', 'dormitory', 'college', 'church', 'chapel', 'school', 'yes') and c.x < -1180 and 60 < c.y < 950
            if bt in HOUSE: k = 0 if campus and bt not in ('house', 'detached') else 1
            elif campus or smc or bt in ('university', 'dormitory', 'church', 'college', 'chapel', 'stadium'): k = 0
            elif bt in ('industrial', 'warehouse'): k = 4
            elif bt == 'parking' or 'Parking' in nm: k = 3
            else: k = 2
            o, h = rings(q); out.append(dict(n=nm, h=num(t.get('height')) or max(3, (lv or 2) * 3.9), mh=0, k=k, bt=bt, part=0, id=i, rs=t.get('roof:shape', ''), rh=0, rc=t.get('roof:colour', ''), lv=int(lv or 0),
                                             lr=-1, ph=0, phF=0, src='estimate', g=None, o=o, hl=h, c=r1((c.x, c.y)), a=round(q.area)))
    return out


# ---------------------------------------------------------------- campus limits
CAMPUS_BOUNDS = (-1010, -1180, 1190, 720)
UNIVERSITY, BURKE = 16066037, 16058291     # OSM: the University's land; the Burke golf course inside it
GOLF = {'golf', 'fairway', 'green', 'tee'}


def campus_polygon(osm):
    """Notre Dame's own land between Angela and Douglas, without its golf courses."""
    g = {i: p for i, t, p in osm.polys() if i in (UNIVERSITY, BURKE)}
    c = g[UNIVERSITY].difference(g[BURKE].buffer(2)).intersection(box(-1010, -1180, 1190, 655)).buffer(12).buffer(-12)
    return unary_union([q for q in parts(c) if q.area > 4000])


def clip_campus(d, dtm, campus):
    """Drop everything that isn't Notre Dame, and shrink the survey box to fit. Measured trees outside stay as a backdrop."""
    x0, y0, x1, y1 = CAMPUS_BOUNDS; frame = box(*CAMPUS_BOUNDS); ox, oy = d['bounds'][:2]
    near = campus.buffer(26).intersection(frame); shapely.prepare(near); inn = campus.buffer(4); shapely.prepare(inn)
    has = lambda p, g=near: g.contains(Point(p))
    d['buildings'] = [b for b in d['buildings'] if has(Polygon(b['o']).buffer(0).centroid, inn)]
    ids = {b['id'] for b in d['buildings']}; d['doors'] = [q for q in d['doors'] if q[5] in ids]
    areas = []
    for a in d['areas']:
        if a['t'] in GOLF or (a['t'] == 'sand' and not has(Polygon(a['o']).centroid, inn)): continue
        for q in parts(Polygon(a['o'], a['hl']).buffer(0).intersection(frame if a['t'] in ('water', 'wood', 'meadow') else near)):
            if q.area > 12:
                o, h = rings(q); areas.append({**a, 'o': o, 'hl': h})
    d['areas'] = areas
    def lines(rows):
        out = []
        for r in rows:
            p = r['p'] if isinstance(r, dict) else r; g = LineString(p).intersection(near)
            for l in getattr(g, 'geoms', [g]):
                if l.geom_type == 'LineString' and l.length > 3: q = [r1(v) for v in l.coords]; out.append({**r, 'p': q} if isinstance(r, dict) else q)
        return out
    d['roads'] = [r for r in lines(d['roads']) if not (r['t'] == 'path' and not r['n'] and not has(LineString(r['p']).centroid, inn))]
    d['rails'], d['barriers'] = lines(d['rails']), lines(d['barriers'])
    d['pois'] = [p for p in d['pois'] if has(p['p'], inn)]; d['props'] = [p for p in d['props'] if has((p['x'], p['y'])) and p['k'] != 'pin']
    d['trees'] = [t for t in d['trees'] if x0 < t[0] < x1 and y0 < t[1] < y1]
    d['bounds'] = list(CAMPUS_BOUNDS); d['campus'] = [rings(q)[0] for q in parts(campus.simplify(1.5))]
    return d, dtm[(y0 - oy) // 2:(y1 - oy) // 2, (x0 - ox) // 2:(x1 - ox) // 2]


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('--jobs', type=int, default=4); ap.add_argument('--clip-only', action='store_true', help='re-cut an existing full survey build to the campus'); a = ap.parse_args()
    path = os.path.join(ROOT, 'data/campus.json'); old = json.load(open(path)); osm = Osm(a.src + '/osm')
    dtxt = os.path.join(ROOT, 'data/dtm.b64.txt')
    if a.clip_only:
        raw = base64.b64decode(open(dtxt).read()); w, h, med = struct.unpack('<IIf', raw[:12]); d, g = clip_campus(old, np.frombuffer(raw[12:], '<i2').reshape(h, w) / 10 + med, campus_polygon(osm))
        return save(d, g, path, dtxt)
    blds = read_buildings(osm, old['buildings']); areas = read_areas(osm); roads, rails, bars = read_roads(osm); pois, props = read_nodes(osm, roads, old['pois'])
    todo = [b for b in blds if b['n'] not in KEEP and b['id'] not in KEEP_IDS and not b['part'] and b['bt'] != 'roof' and b['rs'] != 'dome']
    todo.sort(key=lambda b: -b['a']); by = {b['id']: b for b in todo}
    with mp.Pool(a.jobs, _init, (a.src,)) as pool:
        for i, r in pool.imap_unordered(fit_building, todo, chunksize=2): by[i].update({k: v for k, v in r.items() if k != 'top'}); by[i]['h'] = r.get('top', by[i]['h'])
    L = Lidar(a.src + '/pts.npz'); dtm = build_dtm(L)
    trees = read_trees(L, dtm, blds, roads, areas); doors = read_doors(osm, blds, roads)
    d = dict(origin=[LAT0, LON0], bounds=list(BOUNDS), buildings=blds, areas=areas, roads=roads, rails=rails, barriers=bars, pois=pois, trees=trees, props=props, doors=doors)
    survey_fixes.apply(d); save(*clip_campus(d, dtm, campus_polygon(osm)), path, dtxt)


def save(d, dtm, path, dtxt):
    write_dtm(dtm, dtxt); json.dump(d, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
    print({k: len(v) for k, v in d.items()}, 'fitted', sum(1 for b in d['buildings'] if b.get('m')), os.path.getsize(path))


if __name__ == '__main__': main()
