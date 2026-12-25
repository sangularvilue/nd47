"""Corrections to the fitted survey, for buildings the 2017 lidar cannot describe or the automatic fit got wrong.

    python3 tools/survey_fixes.py [bpts.pkl]     rewrite data/campus.json (running it twice changes nothing)

build_campus.py applies the same tables at the end of a full rebuild. Each entry names its source; nothing here is a guess unless it says
"assumed". Wings are given in the building's own frame (fit_roofs.dominant_angle):
    (u0, u1, v0, v1, eave, kind 0 flat | 1 gable | 2 hip, rise, height where a hip is cut flat or 0, ridge across, roof colour)
rise is measured over half the narrower side (hip) or half the span (gable). Roof colours: median of USDA NAIP 2022 inside the wing.
"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fit_roofs

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LYONS, MORRISSEY, BADIN = 152173982, 152173977, 152174002
LYONS_ARCH = LYONS + 2 ** 32                    # the oblique block of Lyons is a record of its own, since a record has one direction; same low bits, so the same brick

NAMES = {'Morissey Hall': 'Morrissey Hall'}     # misspelt in OpenStreetMap; morrissey.nd.edu

# storeys above ground; src/buildings.js divides the main wing's eave by it where that gives a believable storey
LEVELS = {
    152170414: 11, 152170418: 11,                                               # Grace, Flanner: OpenStreetMap building:levels
    16075454: 4, 16435558: 4, 152170426: 4, 16568209: 4, 152170433: 4, 152170427: 4,  # Knott, Siegfried, Pasquerilla E and W, Keenan, Stanford: residentiallife.nd.edu "Number of Floors"
    76235091: 4, 1144488451: 3, 76245853: 3,                                    # McKenna, Raclin Murphy, Coyle: facilities.nd.edu
}

# building id: (source of the shape as written to `src`, wings to leave out by centre or None for all, wings to put in, or one height for a flat roof over the outline)
SHAPE = {
    # Irish Athletic Center, built 2019. Outline OSM; hall and side blocks NAIP 2022; heights from their shadows there (+-12 %)
    16058808: ('manual', None, [(809.6, 874.5, -532.1, -406.6, 22.7, 0, 0, 0, 0, 'e4dfd3'), (795.5, 809.6, -453.5, -406.6, 10.0, 0, 0, 0, 0, 'e8e2d7'), (795.5, 809.6, -532.1, -495.8, 10.0, 0, 0, 0, 0, 'e5e0d3')]),
    # Walsh Family Hall of Architecture, built 2018. Hips NAIP 2022, eave 14.3 from the shadow; pitch, and the flat part level with the eave, assumed
    665964202: ('manual', None, [(324.9, 385.5, -891.0, -871.1, 14.3, 2, 5.0, 0, 0, '898d90'), (373.7, 385.5, -930.8, -881.0, 14.3, 2, 3.0, 0, 1, '939998'), (328.5, 385.4, -895.1, -891.0, 14.3, 0, 0, 0, 0, '828486'),
                           (350.0, 373.7, -933.5, -895.1, 14.3, 0, 0, 0, 0, 'c2bfb5'), (344.7, 350.0, -926.1, -920.0, 14.3, 0, 0, 0, 0, '7b7e81'), (346.3, 350.0, -936.0, -926.1, 14.3, 0, 0, 0, 0, '78787d'), (309.0, 322.7, -901.8, -878.2, 10.0, 0, 0, 0, 0, '94989a'), (322.7, 324.9, -891.0, -884.2, 10.0, 0, 0, 0, 0, '7f828a')]),
    # McKenna Hall, rebuilt 2020. Hipped blocks round two flat courts with a flat bar between, NAIP 2022; eave 12 and bar 15 from the shadows; pitch assumed so that the hips end level with the bar
    76235091: ('manual', None, [(50.2, 84.0, -559.5, -529.5, 12.0, 2, 5.3, 15.0, 0, '9e9a97'), (80.0, 109.7, -559.5, -530.5, 12.0, 2, 5.2, 15.0, 0, 'b3afa5'), (50.2, 63.8, -562.5, -527.1, 12.0, 2, 2.4, 0, 1, '777a7e'), (97.5, 109.7, -562.4, -527.1, 12.0, 2, 2.2, 0, 1, '797d7f'), (76.0, 88.2, -563.0, -527.9, 15.0, 0, 0, 0, 0, 'bfb9ae')]),
    # Raclin Murphy Museum of Art, built 2023. Hipped ring round a flat middle NAIP 2022; eave 12 from the shadow; pitch assumed
    1144488451: ('manual', None, [(313.5, 352.6, -1043.2, -992.2, 12.0, 2, 9.8, 16.4, 0, 'c4cacb')]),
    # Remick Family Hall. Outline OSM, hipped L NAIP 2022, eave, crown and flat south end 3DEP lidar 2017
    16159493: ('lidar', None, [(-21.2, -6.8, 65.4, 117.0, 8.5, 2, 9.0, 12.2, 1, '74767c'), (-39.3, -6.8, 102.4, 117.0, 8.5, 2, 9.0, 12.0, 0, '75787e'), (-21.1, -8.5, 51.3, 65.4, 12.2, 0, 0, 0, 0, 'b9b6aa'), (-19.3, -10.5, 45.5, 51.3, 12.2, 0, 0, 0, 0, '888a89'), (-24.8, -21.2, 71.0, 80.5, 8.5, 0, 0, 0, 0, '717575')]),
    # Coyle Hall, finished after every open aerial survey: the 2017 lidar here shows the hall it replaced and the trees around it. Outline OSM, three storeys facilities.nd.edu; roof shape unknown, drawn flat
    76245853: ('unknown', None, 12.5),
    # Lyons Hall. Outline OSM, roofs 3DEP lidar 2017
    LYONS: ('lidar', None, [(-355.4, -342.1, -269.0, -229.9, 12.5, 2, 10.0, 17.2, 1, 'b4afa6'), (-362.5, -334.8, -272.1, -260.1, 12.5, 2, 9.1, 17.2, 0, '838485'), (-366.6, -351.1, -232.6, -224.6, 12.5, 1, 4.7, 0, 0, '70777c'), (-370.6, -366.6, -232.6, -224.6, 3.6, 1, 4.0, 0, 0, '58636c'),
                            (-341.5, -334.9, -219.4, -213.8, 10.0, 1, 4.1, 0, 1, '6e7278'), (-334.9, -332.1, -219.4, -213.8, 10.0, 0, 0, 0, 0, '6e7278'), (-337.9, -332.1, -225.8, -219.0, 10.0, 1, 4.2, 0, 0, '636773')]),
    # Morrissey Hall. The tower is flat-topped at 20.5 m with a parapet to 22.4 (lidar), not a pyramid; its corner turrets and spire are in src/signature.js. Lower eave on the north wing (lidar); the entrance bay in front of the tower, left of its middle, is a few lidar returns up to 10 m
    MORRISSEY: ('lidar', [(-281.74, -226.28), (-280.43, -215.53)], [(-294.3, -283.9, -219.9, -210.2, 21.4, 0, 0, 0, 0, '7d8287'), (-295.7, -284.7, -214.0, -188.1, 11.8, 2, 7.1, 16.3, 1, '636971'), (-292.7, -288.3, -222.7, -219.0, 9.0, 0, 0, 0, 0, '7d8287')]),
    # Badin Hall. Two mansard wings and a lower gabled middle (lidar 2017; the same is said of it in print). Chapel block of 2018 on the west: outline OSM, one storey assumed. Its east porch is in src/signature.js
    BADIN: ('lidar', None, [(-191.2, -161.4, -238.0, -225.9, 10.5, 2, 13.3, 14.1, 0, '636870'), (-191.1, -161.5, -276.3, -264.3, 10.5, 2, 13.3, 14.1, 0, '5d636d'), (-184.0, -171.1, -266.0, -236.5, 10.5, 1, 3.1, 0, 1, '707278'), (-197.6, -190.7, -257.7, -244.3, 5.0, 0, 0, 0, 0, '60646d'), (-190.7, -184.0, -256.5, -245.2, 5.0, 0, 0, 0, 0, '60646d')]),
}

# doorways: building, x, y, 2 main | 1 | 0 assumed from a walk that ends there. Coordinates in the building's frame where the last value is True
DOORS = [
    # entrance nodes surveyed in OpenStreetMap that the automatic pass missed (left out: Galvin main and McCourtney East north, no fitted wall stands there)
    (16058808, 810.73, -470.04, 1), (16058808, 802.25, -493.85, 1), (16058808, 802.25, -451.47, 1),
    (43656200, 223.26, -503.74, 1), (43656200, 224.41, -529.35, 1), (43656200, 224.10, -455.69, 1),
    (1210825305, 703.23, 61.43, 1), (1210825305, 681.93, -20.73, 1),
    # South Quad halls
    (MORRISSEY, -290.5, -222.7, 2, True),                                       # lidar bay in front of the tower; "off-center front door" magazine.nd.edu
    (LYONS, -342.1, -239.5, 0, True), (LYONS, -348.5, -272.1, 0, True),         # paved walks that end at the wall in NAIP 2022
    (BADIN, -171.1, -252.5, 2, True),                                           # front door behind the east porch: magazine.nd.edu, lidar
]


def record(b, fit, cols, src):
    """The same fields fit_building writes."""
    f2 = lambda v: round(float(v), 2); ms = []
    for o, col in zip(fit['m'], cols):
        c = fit_roofs.rot([[(o['u0'] + o['u1']) / 2, (o['v0'] + o['v1']) / 2]], -fit['ax'])[0]; hu, hv, turn = (o['u1'] - o['u0']) / 2, (o['v1'] - o['v0']) / 2, 0
        if o['t'] == 1: hu, hv, turn = hv, hu, 1
        ms.append([f2(c[0]), f2(c[1]), f2(hu), f2(hv), turn, f2(o['e']), o['k'], f2(o['r']), f2(o['cap']), col])
    b.update(ax=round(fit['ax'], 4), m=ms, w=[[f2(v) for v in w] for w in fit['w'] if w[4] < w[5] or not buried(w, ms, fit['ax'])], h=f2(fit['top']), src=src, err=0)
    b.pop('rf', None)


def buried(w, ms, ax):
    """A gable above the eaves of a pitched neighbour: there the two roofs run into each other and nothing stands."""
    L = math.hypot(w[2] - w[0], w[3] - w[1]); p = ((w[0] + w[2]) / 2 + (w[3] - w[1]) / L * .3, (w[1] + w[3]) / 2 - (w[2] - w[0]) / L * .3)
    return any(m[6] and inside(p, wing({'ax': ax}, m)[0]) for m in ms)


def finish(rows, ax):
    """fit_roofs.finish, keeping each wing's colour."""
    fit = fit_roofs.finish([(r[:4], (r[5], r[4], r[6], r[7], r[8])) for r in rows], ax, None, None, None); col = {tuple(r[:4]): r[9] for r in rows}
    return fit, [col[(o['u0'], o['u1'], o['v0'], o['v1'])] for o in fit['m']]


def shape(b, spec):
    src, drop, add = spec; ax = fit_roofs.dominant_angle(b['o']); rows = []
    if isinstance(add, float): fit = fit_roofs.fit(b['o'], b['hl'], [], (0, add, 0)); return record(b, fit, ['b9b2a6'] * len(fit['m']), src)
    for m in b['m'] if drop is not None else []:
        if any(abs(m[0] - x) + abs(m[1] - y) < .1 for x, y in drop): continue
        u, v = fit_roofs.rot([[m[0], m[1]]], ax)[0]; hu, hv = (m[3], m[2]) if m[4] else (m[2], m[3]); r = (u - hu, u + hu, v - hv, v + hv, m[5], m[6], m[7], m[8], m[4], m[9])
        if not any(max(abs(p - q) for p, q in zip(r[:4], a[:4])) < .1 for a in add): rows.append(r)
    record(b, *finish(rows + list(add), ax), src)


def lyons_arch(d, b):
    """The oblique block between the two halves of Lyons, with the archway (cut out in src/signature.js). Sides OSM; its own gable across the block, ridge 18.2, lidar."""
    d['buildings'] = [q for q in d['buildings'] if q['id'] != LYONS_ARCH]
    P = lambda u, v: tuple(fit_roofs.rot([[u, v]], -.0387)[0]); quad, lake = (P(-342.1, -229.8), P(-337.9, -225.7)), (P(-351.1, -224.6), P(-341.5, -214.1))
    ax = (math.atan2(quad[1][1] - quad[0][1], quad[1][0] - quad[0][0]) + math.atan2(lake[1][1] - lake[0][1], lake[1][0] - lake[0][0])) / 2
    (t0, a), (t1, a1), (s0, c), (s1, c1) = fit_roofs.rot([quad[0], quad[1], lake[0], lake[1]], ax); a, c = (a + a1) / 2, (c + c1) / 2
    rows = [(t0, t1, a, c, 14.2, 1, 4.0, 0, 1, '707278'), (t0 - 7.5, t0, a, c, 12.5, 1, 4.7, 0, 0, '70777c'), (t1, s1, a, c, 10.0, 1, 4.1, 0, 0, '636773')]
    q = {k: b[k] for k in b if k != 'rf'}; ring = [(t0 - 3, a), (s1, a), (s1, c), (t0 - 3, c)]
    q.update(n='', id=LYONS_ARCH, o=[[round(float(x), 1) for x in p] for p in fit_roofs.rot(ring, -ax)], hl=[], a=round((s1 - t0 + 3) * (c - a))); q['c'] = [round(sum(p[i] for p in q['o']) / 4, 1) for i in (0, 1)]
    record(q, *finish(rows, ax), 'lidar')
    # leave out what stands inside the halls on either side
    halls = [wing(b, m) for m in b['m']]; keep = []
    for w in q['w']:
        L = math.hypot(w[2] - w[0], w[3] - w[1]); e = ((w[2] - w[0]) / L, (w[3] - w[1]) / L); n = (e[1], -e[0]); cut = {0., L}
        at = lambda s, o=.03: (w[0] + e[0] * s + n[0] * o, w[1] + e[1] * s + n[1] * o)
        for h, _ in halls:
            for i in range(4):
                s = cross(at(0), at(L), h[i], h[(i + 1) % 4])
                if s is not None: cut.add(s * L)
        cut = sorted(cut); run = []
        for s0, s1 in zip(cut, cut[1:]):
            if s1 - s0 < .08: continue
            z = max([e2 for h, e2 in halls if inside(at((s0 + s1) / 2), h)] or [0]); z = max(w[4], z - .3 if z else w[4])
            if z >= w[5] - .35: continue
            if run and abs(run[-1][1] - s0) < .1 and abs(run[-1][2] - z) < .05: run[-1][1] = s1
            else: run.append([s0, s1, z])
        whole = any(r[0] < .1 and r[1] > L - .1 for r in run)
        for s0, s1, z in run: keep.append([*at(s0, 0), *at(s1, 0), z, w[5], w[6] if whole else 0])
    q['w'] = [[round(float(v), 2) for v in w] for w in keep]; d['buildings'].insert(d['buildings'].index(b) + 1, q)
    return q


def wing(b, m):
    c, s = math.cos(b['ax']), math.sin(b['ax']); u = (-s, c) if m[4] else (c, s); v = (-u[1], u[0])
    return [(m[0] + u[0] * i * m[2] + v[0] * j * m[3], m[1] + u[1] * i * m[2] + v[1] * j * m[3]) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], m[5]


def cross(a, b, c, d):
    r, s = (b[0] - a[0], b[1] - a[1]), (d[0] - c[0], d[1] - c[1]); k = r[0] * s[1] - r[1] * s[0]
    if abs(k) < 1e-9: return None
    t, u = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / k, ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k
    return t if 0 < t < 1 and 0 <= u <= 1 else None


def inside(p, h): return all((h[(i + 1) % 4][0] - h[i][0]) * (p[1] - h[i][1]) - (h[(i + 1) % 4][1] - h[i][1]) * (p[0] - h[i][0]) > 0 for i in range(4))


def door(doors, b, x, y, main, local=False):
    """Onto the nearest ground-floor wall of its building, as read_doors does, but up to 8 m straight ahead: fitted walls bridge recesses of the outline."""
    if local: x, y = fit_roofs.rot([[x, y]], -b['ax'])[0]
    best = None
    for x0, y0, x1, y1, z0, z1, _ in b['w']:
        L = math.hypot(x1 - x0, y1 - y0)
        if z0 > 0 or z1 < 2.9 or L < 2.4: continue
        d = ((x1 - x0) / L, (y1 - y0) / L); t = (x - x0) * d[0] + (y - y0) * d[1]
        if not -1 < t < L + 1: continue
        s = min(max(t, 1.2), L - 1.2); q = (x0 + d[0] * s, y0 + d[1] * s); r = math.hypot(q[0] - x, q[1] - y)
        if best is None or r < best[0]: best = (r, q, d)
    r, q, d = best or (99, None, None)
    if r > 8: print('no wall near door', b['n'], x, y, round(r, 1)); return
    if any(e[5] == b['id'] and math.hypot(e[0] - q[0], e[1] - q[1]) < 2.5 for e in doors): return
    doors.append([round(q[0], 2), round(q[1], 2), round(d[1], 3), round(-d[0], 3), main, b['id']])


def apply(d, pts=None):
    """pts: {index in d['buildings']: lidar returns (x, y, height above g)}, for the dormers of reshaped lidar buildings; without it theirs stay as they are."""
    from roof_features import features
    by = {b['id']: b for b in d['buildings']}; order = [b['id'] for b in d['buildings'] if b['id'] != LYONS_ARCH]; was = {i: by[i].get('rf') for i in SHAPE}
    for b in d['buildings']: b['n'] = NAMES.get(b['n'], b['n'])
    for i, spec in SHAPE.items():
        shape(by[i], spec)
        if spec[0] == 'lidar': rf = features(by[i], pts[order.index(i)]) if pts else was[i]; rf and by[i].update(rf=rf)
    for i, n in LEVELS.items(): by[i]['lv'] = n
    lyons_arch(d, by[LYONS])
    for i, x, y, main, *local in DOORS: door(d['doors'], by[i], x, y, main, *local)
    return d


if __name__ == '__main__':
    import pickle
    p = os.path.join(ROOT, 'data/campus.json'); pts = pickle.load(open(sys.argv[1], 'rb')) if len(sys.argv) > 1 else None
    d = apply(json.load(open(p)), pts); json.dump(d, open(p, 'w'), separators=(',', ':'), ensure_ascii=False); print(os.path.getsize(p))
