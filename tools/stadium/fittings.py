"""what stands beside the field: goal post, pylon, benches, drinks tables, ball racks, cameras, the tunnel's handrail, vinyl covers, loge boxes. Built and packed by tools/gear (build.sh here).
Metres, y up, front towards +z. Sizes from the rules of the game where there are any; otherwise assumed, as is everything about how they are made. No marks, no lettering"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../gear'))
from kit import *
from shapes import cup, cups, squeeze, water, napkins, can, D
NAVY, GOLD, YEL, ORANGE, ALUC = '#101f40', '#c99208', '#dfa808', '#c8480f', '#a9adb0'; AL = dict(r=.38, m=.7); VIN = dict(r=.46); W = '#ffffff'; YD = .9144
def add_all(o, l): [o.add(*a, **k) for a, k in l]; return o
def pad(w, d, h, c, seams=(), rc=.05, y0=.0, puff=.008): # foam in vinyl: sides swell between the seams
    ys = [y0, *seams, y0 + h]; o = Piece()
    for a, b in zip(ys, ys[1:]):
        t = np.linspace(0, 1, 7); rows = [(puff * (2 * abs(q - .5)) ** 3.5 + (.004 if q in (0, 1) else 0), a + (b - a) * q) for q in t]; o.add(mold(rows, w, d, rc, 6, (a == ys[0], b == ys[-1])), TARP, c, **VIN)
    for y in seams: R = ring(w - .012, d - .012, rc, 6); o.add(tube(np.stack([R[:, 0], np.full(len(R), y), R[:, 1]], 1), .0035, 5, closed=True), CANVAS, '#0a1226', r=.8)
    return o

# ---- goal post: 18 ft 6 in inside the uprights, bar at 10 ft; origin at the foot, the bar 2.2 yd towards +z
def goal():
    o = Piece(); w, bar_, z = 3.083 * YD, 3.048, 2.2 * YD; Y = dict(r=.33, m=.05); g = curve([(0, 0, 0), (0, 1.0, 0), (0, 1.95, 0), (0, 2.45, .10), (0, 2.82, .42), (0, 3.0, .95), (0, 3.045, 1.5), (0, bar_, z - .06)], 44); o.add(tube(g, .0825, 20), METAL, YEL, **Y)
    o.add(rod((-w - .05, bar_, z), (w + .05, bar_, z), .079, 20), METAL, YEL, **Y); o.add(rod((0, bar_, z - .17), (0, bar_, z - .07), .098, 20), METAL, YEL, **Y); [o.add(rod((s * .16, bar_, z), (s * .02, bar_, z), .092, 20), METAL, YEL, **Y) for s in (-1, 1)]
    for s in (-1, 1): # upright in its sleeve, cap, wind ribbon
        o.add(rod((s * w, bar_ - .02, z), (s * w, 12.2, z), .051, 16), METAL, YEL, **Y).add(rod((s * w, bar_ + .06, z), (s * w, bar_ + .36, z), .062, 16), METAL, YEL, **Y).add(lathe([(.053, 0), (.053, .012), (.030, .026), (0, .030)], 16), METAL, YEL, **Y, at=(s * w, 12.195, z)); [o.add(rod((s * w - .068, bar_ + y, z), (s * w + .068, bar_ + y, z), .007, 6), METAL, '#8f9294', **AL) for y in (.14, .29)]
        o.add(lathe([(.0, 0), (.079, .0), (.079, .010), (.05, .018), (0, .019)], 20), METAL, YEL, **Y, at=(s * (w + .05), bar_, z), rz=-s * pi / 2)
        V, F, uv = sheet(3, 14, lambda u, v: (s * w + .055 + .02 * np.sin(v * 7), 12.16 - v * 1.02, z + (u - .5) * .10 + .06 * np.sin(v * 5) * v)); o.add((V, F), LINEN, ORANGE, r=.8, sway=uv[:, 1] * .6)
    # the pad round the post: a square roll of foam in vinyl, laced at the back, collar on top
    p = pad(.50, .50, 1.93, NAVY, (.50, .98, 1.46), .085, .02, .010); o.join(p); o.add(mold([(.09, 1.955), (.02, 1.965), (.006, 1.950), (0, 1.930)][::-1], .50, .50, .085, 6, (False, True)), TARP, NAVY, **VIN); o.add(lathe([(.135, 1.955), (.130, 1.99), (.105, 2.005), (.086, 2.006)], 22), TARP, '#0c1732', **VIN)
    o.add(slab(.055, 1.90, .006), CANVAS, '#0a1226', r=.9, at=(0, .97, -.2485)); [o.add(slab(.15, .034, .007), CANVAS, '#1a2a4e', r=.85, at=(.01 * (-1) ** i, .22 + i * .30, -.2505)) for i in range(6)]
    [o.add(lathe([(0, 0), (.17, 0), (.17, .016), (.10, .022)], 24), METAL, '#8f9294', r=.6, m=.5, at=(0, .001, 0))]; return o
def pylon(): # 18 in of soft foam, weighted at the foot
    o = Piece(); o.add(mold([(.012, 0), (.003, .003), (0, .012), (.001, .225), (0, .440), (.004, .452), (.014, .4572)], .1016, .1016, .012, 5), TARP, ORANGE, r=.52); [o.add(tube([(sx * .0455, y, sz * .0455) for y in np.linspace(.012, .445, 5)], .0016, 5), CANVAS, '#8f330a', r=.8) for sx in (-1, 1) for sz in (-1, 1)]
    R = ring(.103, .103, .012, 5); [o.add(tube(np.stack([R[:, 0], np.full(len(R), y), R[:, 1]], 1), .0016, 5, closed=True), CANVAS, '#8f330a', r=.8) for y in (.010, .446)]; o.add(slab(.040, .012, .0016), CANVAS, '#6b2608', r=.9, at=(0, .06, .0512)); return o

# ---- bench of 4.6 m: aluminium planks on bent legs, seat and back in gold vinyl sleeves
def bench():
    o = Piece(); L = 4.52; X = np.linspace(-L / 2 + .45, L / 2 - .45, 4)
    prof = lambda h: [(.004, 0), (0, .004), (0, h - .006), (.006, h)]
    [o.add(mold(prof(.036), L, .138, .006, 2), METAL, ALUC, **AL, at=(0, .418, z)) for z in (-.076, .076)]; [o.add(mold(prof(.020), L, .115, .006, 2), METAL, ALUC, **AL, at=(0, y, -.287 - (y - .735) * .12), rx=pi / 2 - .12) for y in (.66, .80)]
    for x in X: # leg frame, back stay, foot plates
        o.add(bend([(x, .02, .19), (x, .20, .165), (x, .395, .15), (x, .408, .10), (x, .408, -.10), (x, .40, -.20), (x, .20, -.235), (x, .02, -.27)], .0205, 26, 10), METAL, ALUC, **AL); o.add(bar((x, .19, -.232), (x, .90, -.318), .038, .038), METAL, ALUC, **AL); o.add(rod((x, .19, .165), (x, .19, -.235), .013, 8), METAL, ALUC, **AL); [o.add(box(.085, .012, .10, .004, 2), METAL, '#8b8f92', **AL, at=(x, .008, z)) for z in (.19, -.27)]; [o.add(rod((x - .026, y, -.283 - (y - .66) * .12), (x + .026, y, -.283 - (y - .66) * .12), .006, 6), METAL, '#6e7276', **AL) for y in (.66, .80)]
    [o.add(rod((-L / 2 + .45, .19, z), (L / 2 - .45, .19, z), .012, 7), METAL, ALUC, **AL) for z in (-.232,)]; [o.add(box(.006, .036, .30, .002, 2), PLASTIC, '#26282b', r=.6, at=(s * L / 2, .436, 0)) for s in (-1, 1)]
    n = 9; q = (L - .02) / n # cushions: quilted seat, sleeve over the back
    for i in range(n):
        x = -L / 2 + .01 + q * (i + .5)
        def f(u, v): a, b = 2 * u - 1, 2 * v - 1; e = np.clip((1 - abs(a) ** 6) * (1 - abs(b) ** 5), 0, 1) ** .5; return a * q / 2, .4555 + .036 * e + .003 * np.sin(u * 5 + i * 2 + v * 3) * e, b * .168
        V, F, uv = sheet(8, 8, f); o.add((V, outward(V, F, np.tile([0, 1., 0], (len(V), 1)))), TARP, GOLD, r=.42, at=(x, 0, 0), vc=np.full((len(V), 1), 1 + .05 * np.sin(i * 2.7)))
        def b(u, v): a = 2 * u - 1; t = v * 2 * pi; e = (1 - abs(a) ** 6) ** .5; hy, hz = .150, .016 + .012 * e; s = np.sign(np.cos(t)) * abs(np.cos(t)) ** .35; c = np.sign(np.sin(t)) * abs(np.sin(t)) ** .55; y = .735 + hy * c; return a * q / 2, y, -.270 - (y - .735) * .12 + hz * s
        V, F, uv = sheet(6, 18, b); N = np.stack([0 * V[:, 0], (V[:, 1] - .735) * .3, V[:, 2] + .270 + (V[:, 1] - .735) * .12], 1); o.add((V, outward(V, F, N)), TARP, GOLD, r=.42, at=(x, 0, 0), vc=np.full((len(V), 1), 1 + .05 * np.sin(i * 1.9 + 1)))
        if i: o.add(tube([(x - q / 2, .462, z) for z in np.linspace(-.165, .165, 4)], .0032, 5), CANVAS, '#8a6206', r=.8).add(tube([(x - q / 2, y, -.252 - (y - .735) * .12) for y in np.linspace(.60, .87, 4)], .0028, 5), CANVAS, '#8a6206', r=.8)
    [o.add(slab(L - .02, .034, .004), CANVAS, '#b5830a', r=.8, at=(0, .445, z)) for z in (.170, -.170)]
    for x in X + .22: o.add(slab(.030, .006, .33), CANVAS, '#17181b', r=.9, at=(x, .412, 0)); [o.add(slab(.030, .05, .005), CANVAS, '#17181b', r=.9, at=(x, .435, z)) for z in (-.1725, .1725)]; o.add(box(.042, .022, .010, .003, 2), PLASTIC, '#17181b', r=.5, at=(x, .438, .178))
    return o
def bottles(): # carrier with six bottles
    o = Piece(); o.add(mold([(.004, 0), (0, .004), (0, .10), (.003, .104), (.006, .10), (.008, .012), (.02, .010)], .30, .205, .02, 4), PLASTIC, '#1b1d21', r=.5); [o.join(squeeze('#c98f14' if (i + j) % 3 == 0 else '#dcd9cf'), ((i - 1) * .092, .012, (j - .5) * .092), ry=i + j) for i in range(3) for j in range(2)]
    o.add(slab(.004, .16, .19), PLASTIC, '#1b1d21', r=.5, at=(.046, .09, 0)).add(slab(.004, .16, .19), PLASTIC, '#1b1d21', r=.5, at=(-.046, .09, 0)); o.add(bend([(-.146, .10, 0), (-.140, .22, 0), (-.08, .27, 0), (.08, .27, 0), (.140, .22, 0), (.146, .10, 0)], .008, 22, 8), PLASTIC, '#1b1d21', r=.5); return o
def towels(): # folded, a little askew, one thrown down on top
    o = Piece(); r = np.random.default_rng(5)
    for i in range(4): o.add(mold([(.010, 0), (.001, .006), (0, .012), (.002, .021), (.012, .027)], .33, .22, .02, 4), FLEECE, '#e3dfd3' if i % 3 else '#27406e', r=1, at=(r.uniform(-.008, .008), i * .0265, r.uniform(-.008, .008)), ry=r.uniform(-.06, .06))
    def f(u, v): a, b = 2 * u - 1, 2 * v - 1; e = np.clip((1 - a ** 4) * (1 - b ** 4), 0, 1); return a * .15 + .02 * np.sin(v * 7), .112 + .030 * e ** .4 + .013 * np.sin(u * 13 + v * 5) * e + .010 * np.sin(v * 17 - u * 6) * e, b * .10 + .015 * np.sin(u * 6)
    V, F, _ = sheet(14, 12, f); o.add((V, outward(V, F, np.tile([0, 1., 0], (len(V), 1)))), FLEECE, '#e3dfd3', r=1); return o

# ---- table with three drinks barrels
def barrel(c, lid='#dedacd'):
    o = Piece(); o.add(lathe([(0, .004), (.150, .004), (.160, .012), (.164, .030), (.172, .15), (.179, .156), (.179, .172), (.174, .178), (.180, .33), (.187, .336), (.187, .352), (.182, .358), (.185, .43), (.178, .436)], 32), PLASTIC, c, r=.42)
    o.add(lathe([(.182, .428), (.192, .431), (.195, .442), (.195, .468), (.188, .480), (.172, .485), (.168, .476), (.075, .476), (.070, .490), (.040, .494), (0, .494)], 32), PLASTIC, lid, r=.40)
    for s in (-1, 1): o.add(box(.022, .070, .075, .008, 3), PLASTIC, c, r=.42, at=(s * .190, .395, 0)).add(bend([(s * .200, .41, -.055), (s * .222, .37, -.062), (s * .228, .33, -.04), (s * .228, .33, .04), (s * .222, .37, .062), (s * .200, .41, .055)], .0085, 20, 8), PLASTIC, lid, r=.4); o.add(bend([(s * .188, .40, .03), (s * .197, .46, .05), (s * .185, .487, .03)], .004, 8, 5), RUBBER, '#17181a', r=.7)
    o.add(lathe([(0, 0), (.026, 0), (.026, .014), (.016, .020), (.016, .046), (0, .047)], 14), PLASTIC, '#17181a', r=.4, rx=pi / 2, at=(0, .066, .160)).add(rod((0, .076, .198), (0, .036, .198), .0105, 10), PLASTIC, '#17181a', r=.4).add(box(.046, .010, .030, .003, 2), PLASTIC, '#dedacd', r=.4, at=(0, .086, .196)); o.add(slab(.12, .085, .003), PAPER, '#e9e6dd', r=.7, at=(0, .255, .1765)); return o
def drinks():
    o = Piece(); y, w, d = .752, 2.40, .74; o.add(mold([(.030, y - .010), (.028, y - .046), (.010, y - .048), (.002, y - .042), (0, y - .030), (0, y - .012), (.004, y - .004), (.012, y - .0005), (.016, y), (.05, y)], w, d, .07, 7), PLASTIC, '#dad7ce', r=.5)
    for s in (-1, 1):
        o.add(bar((-1.08, y - .056, s * .29), (1.08, y - .056, s * .29), .024, .030, up=(0, 1, 0)), METAL, '#83878b', **AL); x = s * .92
        for z in (-1, 1): o.add(bend([(s * .78, y - .064, z * .27), (x - s * .035, y - .16, z * .27), (x, .52, z * .25), (x, .34, z * .22), (x + s * .010, .20, z * .27), (x + s * .015, .02, z * .325)], .0145, 24, 9), METAL, '#8b8f93', **AL).add(lathe([(0, 0), (.018, 0), (.020, .004), (.019, .030), (.0155, .036)], 12), RUBBER, '#141516', r=.9, at=(x + s * .015, 0, z * .325))
        o.add(rod((x, .34, -.22), (x, .34, .22), .012, 8), METAL, '#8b8f93', **AL); [o.add(rod((x, .345, z * .10), (s * .45, y - .075, z * .035), .009, 8), METAL, '#9a9ea1', **AL) for z in (-1, 1)]
    q = y + .001; o.join(barrel(ORANGE), (-.86, q, -.06), ry=.1).join(barrel(ORANGE), (-.36, q, -.08), ry=-.15).join(barrel('#d9b21a'), (.16, q, -.05), ry=.05); G = '#2f5d3a'
    for x, z, n in ((.52, -.20, 12), (.63, -.16, 15), (.55, -.06, 9)): o.join(cups(n, G if n != 9 else '#dedacd'), (x, q, z))
    for x, z in ((-.62, .26), (-.10, .28), (.02, .24), (.40, .25), (.50, .29), (.44, .16)): o.join(cup(G, '#c96a1a' if x < .1 else '#6d8a3a'), (x, q, z))
    o.join(bottles(), (.92, q, -.10), ry=.12).join(towels(), (.98, q, .20), ry=.3, k=.8); r = np.random.default_rng(3)
    for i in range(3): o.join(cup(G), (-.5 + i * .55, .045, .52 + .1 * r.uniform()), rz=1.45, ry=r.uniform(0, 6)) # and some on the grass
    return o

# ---- ball rack: a rolling frame with three sloping shelves
def football(big=True):
    n, m = (12, 9) if big else (7, 5); t = np.linspace(-1, 1, m); V, F, N = lathe([(.0845 * max(1 - abs(q) ** 2.05, 0) ** .72 + (.004 if abs(q) == 1 else 0), q * .140) for q in t], n); o = Piece().add((V, F), LEATHER, '#5b2d17', r=.55, rz=pi / 2)
    if big: [o.add(lathe([(.0845 * (1 - (abs(q) / .14) ** 2.05) ** .72 + .0012, q) for q in (s * .078, s * .092)][::s], n), LEATHER, '#d8d4c8', r=.6, rz=pi / 2) for s in (-1, 1)]; o.add(slab(.085, .003, .008), CANVAS, '#e3dfd3', r=.7, at=(0, .0850, 0)); [o.add(slab(.006, .004, .030), CANVAS, '#e3dfd3', r=.7, at=(x, .0855, 0)) for x in np.linspace(-.036, .036, 7)]
    return o
def rack():
    o = Piece(); C = dict(r=.45, m=.4); c = '#23262b'; w = .64
    for s in (-1, 1):
        o.add(bend([(s * w, .10, .30), (s * w, .30, .27), (s * w, 1.05, -.08), (s * w, 1.13, -.16), (s * w, 1.08, -.24), (s * w, .30, -.27), (s * w, .10, -.30)], .0165, 34, 10), METAL, c, **C).add(rod((s * w, .13, -.29), (s * w, .13, .29), .014, 8), METAL, c, **C)
        for z in (-.30, .30): o.add(rod((s * w, .035, z), (s * w, .11, z), .010, 8), METAL, '#8d9092', **AL).add(rod((s * w - .013, .036, z), (s * w + .013, .036, z), .036, 16), RUBBER, '#141516', r=.85).add(box(.034, .040, .030, .005, 2), METAL, '#8d9092', **AL, at=(s * w, .072, z))
    r = np.random.default_rng(11)
    for k, (y, z) in enumerate(((.27, .06), (.58, .00), (.88, -.06))):
        for dz, dy in ((-.075, .035), (.075, -.015)): o.add(rod((-w, y + dy, z + dz), (w, y + dy, z + dz), .010, 9), METAL, c, **C)
        o.add(rod((-w, y + .045, z + .150), (w, y + .045, z + .150), .009, 8), METAL, c, **C); [o.add(rod((s * w, y + .035, z - .075), (s * w, y - .015, z + .20 - k * .02), .009, 8), METAL, c, **C) for s in (-1, 1)]
        for i in range(4):
            if (k, i) == (2, 3): continue
            o.join(football(), (-.465 + i * .31, y + .072, z + .005), rx=r.uniform(0, 6.28), ry=r.uniform(-.08, .08))
    o.add(rod((-w, 1.128, -.17), (w, 1.128, -.17), .0165, 10), METAL, c, **C).add(rod((-.16, 1.128, -.17), (.16, 1.128, -.17), .022, 12), RUBBER, '#17181a', r=.8); o.add(rod((-w, .13, 0), (w, .13, 0), .012, 8), METAL, c, **C); return o

# ---- television camera on a tripod, lens towards +z, its axis 1.62 up, the operator behind
def camera():
    o = Piece(); G1, G2, G3 = '#2b2e33', '#1b1d20', '#5b6066'; P_ = dict(r=.55); M_ = dict(r=.42, m=.5)
    for a in (pi / 2 - .0, pi / 2 + 2.094, pi / 2 - 2.094): # double tubed legs, spreader, feet
        c, s = np.cos(a), np.sin(a); f = lambda q, y, t=0.: (c * q - s * t, y, s * q + c * t)
        [o.add(rod(f(.075, 1.26, e), f(.33, .58, e), .0125, 9), METAL, G2, **M_) for e in (-.028, .028)]; o.add(rod(f(.315, .62), f(.545, .03), .0135, 9), METAL, G3, **M_); o.add(box(.085, .055, .045, .008, 3), PLASTIC, G2, **P_, at=f(.325, .60), ry=-a + pi / 2).add(box(.095, .05, .05, .01, 3), PLASTIC, G2, **P_, at=f(.078, 1.265), ry=-a + pi / 2); o.add(rod(f(.05, .32), f(.425, .34), .008, 7), METAL, G3, **M_); o.add(lathe([(0, 0), (.030, 0), (.034, .010), (.022, .030), (.015, .045)], 12), RUBBER, '#111213', r=.85, at=f(.553, 0)); o.add(rod(f(.36, .56, .03), f(.36, .56, .055), .011, 8), PLASTIC, '#8c1c18', r=.4)
    o.add(lathe([(0, 1.215), (.055, 1.22), (.085, 1.245), (.088, 1.285), (.070, 1.300), (0, 1.301)], 20), METAL, G2, **M_).add(lathe([(.062, 1.30), (.066, 1.335), (.055, 1.35), (0, 1.351)], 20), METAL, G3, **M_)
    o.add(box(.13, .125, .15, .018, 4), PLASTIC, G2, **P_, at=(0, 1.405, 0)); [o.add(rod((s * .064, 1.41, 0), (s * .088, 1.41, 0), .040, 16), PLASTIC, G3, **P_) for s in (-1, 1)]; o.add(box(.11, .022, .34, .005, 2), METAL, G2, **M_, at=(0, 1.480, -.02))
    for s in (-1, 1): o.add(bend([(s * .07, 1.40, -.05), (s * .11, 1.36, -.18), (s * .16, 1.27, -.44), (s * .17, 1.255, -.56)], .0095, 14, 8), METAL, G2, **M_).add(rod((s * .1615, 1.267, -.45), (s * .171, 1.254, -.575), .0165, 10), RUBBER, '#121314', r=.85)
    o.add(box(.028, .06, .045, .007, 3), PLASTIC, G2, **P_, at=(.172, 1.285, -.55)) # zoom demand
    # body, side panels, handle, viewfinder
    o.add(box(.135, .185, .36, .014, 4), PLASTIC, G1, **P_, at=(0, 1.592, -.115)).add(box(.105, .15, .10, .012, 3), PLASTIC, G2, **P_, at=(0, 1.585, -.335)); [o.add(box(.010, .12, .21, .004, 2), PLASTIC, G3, **P_, at=(s * .070, 1.60, -.13)) for s in (-1, 1)]
    for i in range(5): o.add(slab(.0015, .011, .018), PLASTIC, '#c8c5bb' if i % 2 else '#7d2320', r=.5, at=(.0762, 1.55 + .012 * (i % 2), -.20 + i * .034))
    o.add(bend([(0, 1.685, .045), (0, 1.735, .030), (0, 1.748, -.02), (0, 1.748, -.14), (0, 1.735, -.19), (0, 1.685, -.20)], .0125, 22, 9), PLASTIC, G2, r=.7); o.add(box(.05, .022, .05, .005, 2), METAL, G3, **M_, at=(0, 1.752, .01)); o.add(box(.17, .115, .085, .010, 3), PLASTIC, G2, **P_, at=(0, 1.825, -.06)).add(slab(.142, .083, .002), PLASTIC, '#1d3a24', r=.08, at=(0, 1.828, -.1035)).add(mold([(0, 0), (.0, .055), (.004, .055), (.006, 0)], .165, .105, .008, 3, (False, False)), PLASTIC, '#121314', r=.8, at=(0, 1.828, -.101), rx=-pi / 2)
    # box lens with its hood
    z0 = .075; o.add(lathe([(.060, 0), (.066, .004), (.066, .035), (.058, .04)], 20), METAL, G3, **M_, rx=pi / 2, at=(0, 1.605, z0 - .012)); o.add(mold([(.03, 0), (.006, .02), (0, .05), (0, .30), (.004, .315)], .205, .195, .022, 4), PLASTIC, G1, **P_, at=(0, 1.612, z0 + .02), rx=pi / 2); o.add(mold([(.012, .0), (0, .004), (0, .02), (-.022, .15), (-.022, .158), (-.017, .158), (.008, .02), (.02, .015)], .212, .180, .015, 3, (False, False)), PLASTIC, '#141517', r=.75, at=(0, 1.612, z0 + .332), rx=pi / 2)
    o.add(lathe([(.080, 0), (.072, .006), (.045, .016), (0, .020)], 24), PLASTIC, '#0a1420', r=.04, at=(0, 1.612, z0 + .330), rx=pi / 2); [o.add(box(.004, .07, .20, .0015, 2), PLASTIC, G2, **P_, at=(s * .1035, 1.62, z0 + .17)) for s in (-1, 1)]; o.add(box(.016, .008, .008, .002, 2), PLASTIC, '#a01a14', r=.3, at=(0, 1.892, -.02))
    # cable down the leg and off along the grass
    o.add(bend([(0, 1.54, -.38), (.02, 1.44, -.46), (.05, 1.15, -.26), (.10, .75, -.24), (.20, .30, -.32), (.30, .02, -.42), (.38, .008, -.62), (.20, .008, -.85), (-.05, .008, -.80), (-.10, .008, -.62), (.08, .008, -.55), (.25, .008, -.75), (.20, .008, -1.10)], .0065, 60, 6), RUBBER, '#0f1011', r=.75); return o

# ---- 3 m of handrail; the wall is the plane x = 0, the tube runs along z
def handrail():
    o = Piece(); C = dict(r=.36, m=.75); o.add(rod((.080, .92, -1.5), (.080, .92, 1.5), .021, 14), METAL, '#9ea2a5', **C)
    for z in (-.95, .95): o.add(bend([(.004, .845, z), (.045, .845, z), (.072, .855, z), (.080, .905, z)], .0085, 12, 8), METAL, '#9ea2a5', **C).add(lathe([(.034, 0), (.034, .003), (.030, .006), (0, .007)], 18), METAL, '#9ea2a5', **C, rz=-pi / 2, at=(.0005, .845, z)).add(box(.016, .006, .075, .002, 2), METAL, '#9ea2a5', **C, at=(.080, .9005, z)); [o.add(lathe([(.0045, 0), (.0045, .003), (0, .0035)], 6), METAL, '#7d8083', **C, rz=-pi / 2, at=(.007, .845 + .021 * np.cos(a), z + .021 * np.sin(a))) for a in (0, 2.1, 4.2)]
    return o

# ---- five metres of the yellow vinyl laid over the front of the platform: hung over three low frames, hemmed, eyelets, tied down
def cover():
    L, w = 5.0, 2.62; n, m = 124, 66; V, F, uv = sheet(n, m, lambda u, v: ((u - .5) * L * 1.012, .20 + 0 * u, (.5 - v) * w * 1.10)); F = outward(V, F, np.tile([0, 1., 0], (len(V), 1))); H = ((-.86, .088), (0., .105), (.86, .092))
    def f(x, y, z): return np.minimum.reduce([y + .012 * 0, *[np.hypot(np.maximum(abs(z - q) - .10, 0), y - h + .035) - .035 + 9 * (abs(x) > L / 2 - .10) for q, h in H]])
    X = settle(V, F, Field(f, [-2.7, -.03, -1.6], [2.7, .3, 1.6], .02), 0 * V[:, 0], lambda m, d: 1.0 + .006 * abs(d[:, 0]), steps=170, it=22, g=-1.4, stiff=.12, fric=.4, gap=.004, seed=8); X[:, 1] = np.maximum(X[:, 1], .004); k = noise(np.stack([V[:, 0], 0 * V[:, 0], V[:, 2]], 1), 4, 7, 2.6); X[:, 1] += .006 * np.clip(k, 0, 2) * (X[:, 1] < .06)
    o = Piece(); o.add((X, F), TARP, YEL, r=.48, uv=uv * [L, w], vc=1 + .035 * noise(X, 2, 6, 2.)[:, None]); N = normals(X, F); e = np.minimum(uv[:, 0], 1 - uv[:, 0]) * L; g = np.minimum(uv[:, 1], 1 - uv[:, 1]) * w; seams = [np.minimum(e, g) < .066] + [abs(uv[:, 0] - a) * L < .045 for a in (.335, .667)]
    for s in seams: q = F[s[F].all(1)]; u, i = np.unique(q, return_inverse=True); o.add((X[u] + N[u] * .0022, i.reshape(-1, 3), N[u]), TARP, '#c89406', r=.55, uv=uv[u] * [L, w])
    at = lambda u, v: X[np.argmin((uv[:, 0] - u) ** 2 * 4 + (uv[:, 1] - v) ** 2)]
    for v, s in ((.010, 1), (.990, -1)):
        for u in np.linspace(.03, .97, 9): p = at(u, v); o.add(lathe([(.0165, .002), (.0165, .0045), (.0085, .0045)], 10), METAL, '#a8abad', **AL, at=p); (u * 8 % 2 < 1) and o.add(tube([p + [0, .006, 0], p + [.01, .010, s * .06], p + [.02, .006, s * .15]], .0035, 5), CANVAS, '#d9d5c8', r=.9)
    return o

# ---- loge box: a counter on its front, three swivel armchairs, a small screen, a panel to the neighbours
def loge():
    o = Piece(); S_ = '#23365c'; T_ = '#4a3527'; o.add(mold([(.012, .700), (0, .706), (0, .728), (.004, .735), (.012, .737)], 2.24, .50, .05, 6), WOOD, T_, r=.35, at=(0, 0, .52)).add(box(2.16, .055, .42, .006, 2), METAL, '#33373d', r=.5, m=.3, at=(0, .672, .53)).add(box(2.20, .70, .035, .006, 2), PLASTIC, '#8d8b84', r=.55, at=(0, .355, .742)); [o.add(slab(.008, .62, .004), PLASTIC, '#55544f', r=.7, at=(x, .35, .722)) for x in (-.55, 0, .55)]
    for x in (-.98, .98): o.add(bar((x, .0, .60), (x, .66, .60), .055), METAL, '#33373d', r=.5, m=.3)
    o.add(rod((-.95, .20, .60), (.95, .20, .60), .016, 9), METAL, '#8d9092', **AL)
    for x in (-.85, 0, .85):
        q = Piece(); q.add(lathe([(0, 0), (.15, .0), (.155, .008), (.06, .022), (.035, .05), (.030, .34), (.055, .355), (.055, .37), (0, .371)], 18), METAL, '#33373d', r=.45, m=.5)
        q.add(mold([(.05, .365), (.012, .372), (0, .395), (.002, .425), (.018, .442), (.07, .447)], .47, .45, .07, 5), LEATHER, S_, r=.5, at=(0, 0, .015)); q.add(tube(np.stack([ring(.472, .452, .07, 5)[:, 0], np.full(20, .418), ring(.472, .452, .07, 5)[:, 1] + .015], 1), .0045, 5, closed=True), LEATHER, '#141f38', r=.6)
        def b(u, v): a, t = 2 * u - 1, v * 2 * pi; e = np.clip(1 - abs(a) ** 5, 0, 1) ** .5; c = np.sign(np.sin(t)) * abs(np.sin(t)) ** .5; s = np.sign(np.cos(t)) * abs(np.cos(t)) ** .7; y = .655 + .195 * c * (.80 + .20 * e); return a * .225, y, -.235 - .13 * (y - .45) + .075 * a * a + (.012 + .030 * e) * s
        V, F, _ = sheet(10, 16, b); q.add((V, outward(V, F, np.stack([V[:, 0] * .05, (V[:, 1] - .655) * .10, V[:, 2] - (-.235 - .13 * (V[:, 1] - .45) + .075 * (V[:, 0] / .225) ** 2)], 1))), LEATHER, S_, r=.5)
        for s in (-1, 1): q.add(bend([(s * .20, .385, .10), (s * .262, .44, .10), (s * .265, .60, .09), (s * .262, .625, .0), (s * .258, .61, -.16), (s * .222, .56, -.225)], .0115, 20, 8), METAL, '#33373d', r=.45, m=.5).add(box(.048, .024, .22, .010, 3), LEATHER, '#17181b', r=.55, at=(s * .264, .636, .015))
        o.join(q, (x, 0, -.17), ry=.12 * np.sin(x * 9 + 1))
    o.add(box(.34, .205, .018, .006, 3), PLASTIC, '#141517', r=.45, at=(.42, .905, .60), rx=-.12).add(slab(.315, .180, .002), PLASTIC, '#10161c', r=.06, at=(.42, .905, .5895), rx=-.12).add(rod((.42, .735, .63), (.42, .86, .62), .011, 8), METAL, '#33373d', r=.4, m=.5).add(lathe([(.065, .737), (.065, .742), (.02, .750)], 18), METAL, '#33373d', r=.4, m=.5, at=(.42, 0, .63))
    for x in (-1, 1): # half of the panel each side belongs to the next box
        o.add(box(.030, .68, 1.36, .010, 3), PLASTIC, '#b5b1a5', r=.6, at=(x * 1.683, .35, 0)).add(box(.046, .036, 1.40, .012, 4), WOOD, T_, r=.4, at=(x * 1.683, .707, 0))
    o.join(cup('#dedacd', '#b9781d'), (-.95, .738, .42)).join(can(5), (-.30, .738, .40), ry=1).join(napkins(), (-.60, .738, .56), ry=.2, k=.7).join(water(), (1.0, .738, .45)); return o

def far(name):
    o = Piece(); VB = lambda *a, at, c, s=TARP, r=.5, **k: o.add(slab(*a), s, c, r=r, at=at, **k)
    if name == 'goal':
        w, z = 3.083 * YD, 2.2 * YD; o.add(tube(curve([(0, 1.9, 0), (0, 2.45, .10), (0, 2.82, .42), (0, 3.0, .95), (0, 3.048, z)], 7), .083, 6), METAL, YEL, r=.35).add(tube([(-w, 3.048, z), (w, 3.048, z)], .079, 6), METAL, YEL, r=.35); [o.add(tube([(s * w, 3.048, z), (s * w, 12.2, z)], .052, 5), METAL, YEL, r=.35) for s in (-1, 1)]; VB(.50, 1.95, .50, at=(0, .975, 0), c=NAVY)
    if name == 'pylon': VB(.10, .457, .10, at=(0, .2285, 0), c=ORANGE)
    if name == 'bench': VB(4.52, .055, .335, at=(0, .465, 0), c=GOLD); VB(4.52, .30, .05, at=(0, .735, -.27), c=GOLD); [VB(.04, .43, .40, at=(x, .215, -.03), c=ALUC, s=METAL, r=.4) for x in (-1.8, -.6, .6, 1.8)]
    if name == 'drinks': VB(2.4, .045, .74, at=(0, .73, 0), c='#dad7ce', s=PLASTIC); [VB(.03, .72, .5, at=(x, .36, 0), c='#8b8f93', s=METAL) for x in (-.92, .92)]; [o.add(lathe([(.165, .755), (.185, 1.19)], 8), PLASTIC, c, at=(x, 0, -.06)).add(lathe([(.194, 1.185), (.17, 1.235), (0, 1.24)], 8), PLASTIC, '#dedacd', at=(x, 0, -.06)) for x, c in ((-.86, ORANGE), (-.36, ORANGE), (.16, '#d9b21a'))]; VB(.22, .30, .2, at=(.58, .90, -.14), c='#2f5d3a', s=PLASTIC)
    if name == 'rack': [VB(1.2, .15, .2, at=(0, y + .07, z), c='#5b2d17', s=LEATHER) for y, z in ((.27, .06), (.58, 0), (.88, -.06))]; [VB(.03, 1.05, .05, at=(s * .64, .6, 0), c='#23262b', s=METAL) for s in (-1, 1)]
    if name == 'camera': [o.add(tube([(.08 * np.cos(a), 1.3, .08 * np.sin(a)), (.55 * np.cos(a), 0, .55 * np.sin(a))], .018, 4), METAL, '#1b1d20') for a in (pi / 2, pi / 2 + 2.094, pi / 2 - 2.094)]; VB(.13, .22, .15, at=(0, 1.40, 0), c='#1b1d20', s=PLASTIC); VB(.14, .19, .44, at=(0, 1.592, -.16), c='#2b2e33', s=PLASTIC); VB(.20, .19, .42, at=(0, 1.612, .30), c='#2b2e33', s=PLASTIC); VB(.17, .11, .09, at=(0, 1.82, -.06), c='#1b1d20', s=PLASTIC)
    if name == 'handrail': o.add(tube([(.08, .92, -1.5), (.08, .92, 1.5)], .021, 5), METAL, '#9ea2a5', r=.36, m=.75)
    if name == 'cover': V, F, uv = sheet(3, 7, lambda u, v: ((u - .5) * 5, np.interp(v, np.linspace(0, 1, 8), [.005, .09, .06, .10, .10, .06, .09, .005]), (.5 - v) * 2.62)); o.add((V, outward(V, F, np.tile([0, 1., 0], (len(V), 1)))), TARP, YEL, r=.48, uv=uv * [5, 2.62])
    if name == 'loge': VB(2.24, .035, .50, at=(0, .72, .52), c='#4a3527', s=WOOD); VB(2.2, .70, .035, at=(0, .35, .742), c='#8d8b84', s=PLASTIC); [VB(.46, .08, .45, at=(x, .41, -.155), c='#23365c', s=LEATHER) for x in (-.85, 0, .85)]; [VB(.44, .37, .07, at=(x, .66, -.44), c='#23365c', s=LEATHER) for x in (-.85, 0, .85)]; [VB(.035, .72, 1.38, at=(x, .36, 0), c='#b5b1a5', s=PLASTIC) for x in (-1.683, 1.683)]; VB(.34, .2, .02, at=(.42, .905, .60), c='#141517', s=PLASTIC)
    return o
PIECES = dict(goal=goal, pylon=pylon, bench=bench, bottles=bottles, towels=towels, drinks=drinks, rack=rack, camera=camera, handrail=handrail, cover=cover, loge=loge); FAR = ('goal', 'pylon', 'bench', 'drinks', 'rack', 'camera', 'handrail', 'cover', 'loge')
