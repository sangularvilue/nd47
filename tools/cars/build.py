"""python build.py KIND OUT.npz [preview.jpg] (FAST=1: a rough one to judge the shape): one car of kinds.py, all parts, with light reaching every corner baked per vertex"""
import os, sys, time, numpy as np
from skimage.measure import marching_cubes
from shape import *; from cut import *; from kinds import KINDS; from shapely.geometry import box; from preview import look, scene, VIEWS
K = dict(paint=0, glass=1, plate=2, plateF=3, gap=4, clad=5, gloss=6, chrome=7, rim=8, tyre=9, steel=10, trimIn=11, liner=12, lens=13, red=14, refl=15, drl=16, redIn=17, skid=18, mirror=19, dark=20, seat=21, frit=22, amber=23, under=24, leaf=25, carpet=26)
t0 = time.time(); car = KINDS[sys.argv[1]](); FAST = bool(os.environ.get('FAST')); h = .018 if FAST else .010; g = car.grid; X = np.arange(-2, round(g[0] / h)) * h; Y = np.arange(round(g[1] / h), round(g[2] / h)) * h; Z = np.arange(round(g[3] / h), round(g[4] / h)) * h; VV, FF, nv = [], [], 0
for pf in car.pieces():
    vol = np.stack([pf(X[:, None], Y[None, :], z) for z in Z], 2).astype(np.float32); V, F, _, _ = marching_cubes(vol, 0, spacing=(h,) * 3); del vol; V = V + [X[0], Y[0], Z[0]]; V = project(pf, V)
    c = V[F].mean(1); F = F[c[:, 0] > -h * .6]; V[(V[:, 0] < h * .6), 0] = np.maximum(V[V[:, 0] < h * .6, 0], 0) # half a car, closed exactly on the centre line
    u, F = np.unique(F, return_inverse=True); V = V[u]; F = F.reshape(-1, 3); q = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); ok = np.linalg.norm(q, axis=1) > 1e-9; F, q = F[ok], q[ok]
    if (q * grad(pf, V)[0][F[:, 0]]).sum() < 0: F = F[:, ::-1]
    VV.append(V); FF.append(F + nv); nv += len(V)
V, F = np.concatenate(VV), np.concatenate(FF)
S = Surf(V, F, car.f)
print('surface', len(V), len(F), round(time.time() - t0, 1))
# ---- where the lines run. side: (z, y), front and rear: (x, y) or (s, y) with s running round the corner, top: (x, z)
def dom(ok, d): return np.where(ok, d, np.nan)
side = lambda P: (lambda p, n: dom((p[:, 0] > .42) & (np.abs(n[:, 0]) > .22) & (arch(p) > car.arch + .001), sdist(P, p[:, 2], p[:, 1])))
arch = lambda p: np.minimum(*car.arches(p[:, 1], p[:, 2]))
front = lambda P: (lambda p, n: dom((p[:, 2] > car.dF) & (p[:, 1] > .15) & (n[:, 2] > .1), sdist(P, p[:, 0], p[:, 1])))
sF = lambda p: p[:, 0] + np.maximum(0, car.zF - p[:, 2]) * .9; sR = lambda p: p[:, 0] + np.maximum(0, p[:, 2] + car.zR) * .9
frontS = lambda P: (lambda p, n: dom((p[:, 2] > car.dFS) & (p[:, 0] > .25) & (n[:, 1] < .8) & (arch(p) > car.arch + .02), sdist(P, sF(p), p[:, 1])))
rearS = lambda P: (lambda p, n: dom((p[:, 2] < car.dRS) & (n[:, 0] > -.35) & (p[:, 0] > .2) & (n[:, 1] < .8) & (arch(p) > car.arch + .02), sdist(P, sR(p), p[:, 1])))
rear = lambda P, lo=-9, hi=None: (lambda p, n: dom((p[:, 2] < (car.dR if hi is None else hi)) & (p[:, 2] > lo) & (n[:, 2] < -.1) & (p[:, 1] > .15), sdist(P, p[:, 0], p[:, 1])))
topd = lambda P: (lambda p, n: dom((p[:, 2] > car.dT[0]) & (n[:, 1] > .08) & (p[:, 1] > car.dT[2]) & (p[:, 2] < car.dT[1]), sdist(P, p[:, 0], p[:, 2])))
wind = lambda P: (lambda p, n: dom((p[:, 2] > .02) & (n[:, 2] > .12) & (p[:, 1] > car.yW), sdist(P, p[:, 0], p[:, 1])))
def gatef(p, n): return dom((p[:, 2] < car.gatez + .235) & (p[:, 1] > gate.bounds[1] - .085) & (n[:, 0] < .93), np.maximum(sdist(gate, np.abs(p[:, 0]), np.minimum(p[:, 1], car.gatey)), p[:, 2] - car.gatez)) # down the pillars and across the roof above the spoiler
locals().update({k: getattr(car, k) for k in 'fdoor rdoor panes surround hood cowl frit screen lampF grille intake vent bumperF bumperR rglass rpane lampR bay skF skR reflR flap'.split()}); gate = getattr(car, 'gate', None); boot = getattr(car, 'boot', None); cups = [Point(0, 0).buffer(1, 48)]; never = lambda p, n: np.full(len(p), 9.); opt = lambda f, P: f(P) if P is not None else never
def bootf(p, n): return dom((p[:, 2] < -1.8) & (p[:, 1] > .6), np.where(p[:, 1] < 1.0, sdist(boot, p[:, 0], p[:, 1]), sdist(car.bootT, p[:, 0], p[:, 2])))
from shapely import affinity as af
cupF, cupR = [af.translate(af.scale(cups[0], .062, .026), z, y) for z, y in car.handles]
def cladf(p, n): c = car.clad; s_ = p[:, 1] - c[1] - c[2] * step(car.size[3] + .57, car.size[3] + .27, p[:, 2]) - c[3] * step(1.9, 2.1, p[:, 2]); return s_ if c[0] is None else smin(np.minimum(*[r - car.arch - c[0] for r in car.arches(p[:, 1], p[:, 2])]), s_, .05)
W = .0045 # shut line
S0V, S0F, S0N = S.V.copy(), S.F.copy(), S.N.copy()
lines = dict(fdoor=side(fdoor), rdoor=side(rdoor), hood=topd(hood), bumperF=(lambda p, n, g=side(bumperF): dom((p[:, 2] > car.dFS - .05) & (p[:, 0] > .55), g(p, n))), bumperR=(lambda p, n, g=side(bumperR): dom((p[:, 2] < car.dRS + .05) & (p[:, 0] > .55), g(p, n))), flap=side(flap)); lines.update(dict(gate=gatef) if gate is not None else dict(boot=bootf) if boot is not None else {})
fields = dict(clad=cladf, liner=lambda p, n: arch(p) - car.arch - .004, surround=side(surround), trim=side(surround.buffer(.009, 16)), cowl=topd(cowl), frit=wind(frit), screen=wind(screen), lampF=frontS(lampF), grille=front(grille), gbead=front(grille.buffer(car.bars['fr'][2], 16)), gtrim=front(grille.buffer(car.bars['fr'][0], 16)), gseat=front(grille.buffer(car.bars['fr'][1], 16)), seatF=frontS(lampF.buffer(.0045, 16)), seatR=rearS(lampR.buffer(.004, 16)), intake=front(intake), vent=frontS(vent), vtrim=frontS(vent.buffer(.008, 16)), rglass=rear(rglass, *car.dRG), rpane=rear(rpane, *car.dRG), lampR=rearS(lampR), bay=rear(bay), skF=opt(front, skF), skR=opt(rear, skR), reflR=opt(rearS, reflR), cupF=side(cupF), cupR=side(cupR), **{f'pane{i}': side(p) for i, p in enumerate(panes)}, **{q[0]: q[1] for q in getattr(car, 'extra', [])})
for n, g in lines.items(): [S.cut(g, l) for l in (0., W)]
for n, g in fields.items(): S.cut(g)
S.cut(lambda p, n: p[:, 1] - car.floor - .021)
C, n = S.centres(); I = {k: np.nan_to_num(g(C, n), nan=9.) for k, g in {**lines, **fields}.items()}; reg = np.zeros(len(C), int)
R = {}; props = {}
def region(name, m, **q): i = len(R); R[name] = i; props[i] = dict(q, k=K[q['k']], wall=K[q.get('wall', q['k'])]); (q.get('back') and props[i].update(back=(q['back'][0], K[q['back'][1]]))); reg[m] = i
region('paint', np.zeros(len(C), bool), k='paint', wall='paint'); region('clad', I['clad'] < 0, k='clad', off=.004)
for n_, _, k_, o_ in getattr(car, 'extra', []): region(n_, (I[n_] < 0) & ((I['clad'] > 0) | (n_ == 'rbump')), k=k_, off=o_)
region('cup', (I['cupF'] < 0) | (I['cupR'] < 0), k='paint', off=-.013)
region('trim', (I['trim'] < 0), k='chrome', off=.0035); region('dlo', (I['surround'] < 0), k='gloss', off=.0005); region('cowl', (I['cowl'] < 0) & (I['hood'] > W), k='clad', off=-.006); region('frit', (I['frit'] < 0), k='frit', off=-.0015); region('screen', (I['screen'] < 0), k='glass', off=-.0015)
region('panes', I['pane0'] < 0, k='glass', off=-.0035); region('privacy', np.minimum.reduce([I[f'pane{i}'] for i in range(1, len(panes))]) < 0, k='dark' if car.privacy else 'glass', off=-.0035)
region('gseat', I['gseat'] < 0, k='gap', off=-.022); region('gtrim', I['gtrim'] < 0, k=car.bars['frame'], off=-.002, wall='gloss'); region('gbead', I['gbead'] < 0, k='chrome', off=.001, wall='gloss'); region('grille', I['grille'] < 0, k='gap', off=-.06); region('intake', I['intake'] < 0, k='gap', off=-.06); region('vtrim', I['vtrim'] < 0, k='gloss', off=.0025); region('vent', I['vent'] < 0, k='clad', off=-.030)
region('rglass', I['rglass'] < 0, k='frit', off=-.0015); region('rpane', I['rpane'] < 0, k='dark' if car.privacy else 'glass', off=-.0015); region('bay', I['bay'] < 0, k='gloss', off=-.022); region('sk', (I['skF'] < 0) | (I['skR'] < 0), k='skid' if skF is not None else 'gloss', off=.007); region('reflR', I['reflR'] < 0, k='redIn', off=.006)
region('seatL', (I['seatF'] < 0) | (I['seatR'] < 0), k='gap', off=-.012); region('lampF', I['lampF'] < 0, k='lens', off=-.001, back=(-.045, 'gloss'), wall='gloss'); region('lampR', I['lampR'] < 0, k='red', off=-.001, back=(-.035, 'redIn'), wall='gap')
gap = np.zeros(len(C), bool); solid = (I['surround'] > 0) & (I['frit'] > 0) & (I['rglass'] > 0) & (I['lampF'] > 0) & (I['gseat'] > 0)
for k in lines: gap |= (I[k] > 0) & (I[k] < W)
region('gap', (gap & solid & (I['liner'] > 0)) | (gap & ~solid & (I['fdoor'] > 0) & (I['fdoor'] < W) & (np.minimum(I['pane0'], I['pane1']) > .004)), k='gap', off=-.013)
region('liner', I['liner'] < 0, k='under'); region('floor', (C[:, 1] < car.floor + .021) & (I['liner'] > 0), k='under')
print('cut', len(S.F), round(time.time() - t0, 1), {k: int((reg == i).sum()) for k, i in R.items()})
def onz(x, y, sgn=1): # front (or rear) skin at x, y
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); lo, hi = np.full(x.shape, .0), np.full(x.shape, 3.2)
    for _ in range(40): m = (lo + hi) / 2; i = car.body(x, y, sgn * m) < 0; lo, hi = np.where(i, m, lo), np.where(i, hi, m)
    return sgn * lo
def onx(y, z):
    y, z = np.broadcast_arrays(np.asarray(y, float), np.asarray(z, float)); lo, hi = np.full(y.shape, .0), np.full(y.shape, 1.2)
    for _ in range(40): m = (lo + hi) / 2; i = car.body(m, y, z) < 0; lo, hi = np.where(i, m, lo), np.where(i, hi, m)
    return lo
def ony(x, z):
    x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float)); lo, hi = np.full(x.shape, .6), np.full(x.shape, 2.)
    for _ in range(40): m = (lo + hi) / 2; i = car.body(x, m, z) < 0; lo, hi = np.where(i, m, lo), np.where(i, hi, m)
    return lo
gb = getattr(car, 'gatebox', None); Mesh.part = staticmethod(lambda c: int(c[2] < gb[2] and abs(c[0]) < gb[0] and c[1] > gb[1]) if gb else 0 if gate is None else int(c[2] < car.gatez - .015 and c[1] > gate.bounds[1] + .005 and sdist(gate, np.abs(c[:1]), c[1:2].clip(max=car.gatey))[0] < -.002 and c[2] < onz(min(abs(c[0]), .7), c[1], -1) + .06))
[q.__setitem__('dark', [R['gap']]) for q in props.values()]; M = Mesh(); GT = ((np.abs(C[:, 0]) < gb[0]) & (C[:, 1] > gb[1]) & (C[:, 2] < gb[2]) if gb else I['gate'] < 0 if gate is not None else C[:, 0] < -9).astype(int); panels(M, S, reg, props, GT); half = [M] # everything in M is mirrored
# ---- parts that sit on the surface
def width(poly, y): from shapely.geometry import LineString; b = poly.intersection(LineString([(0, y), (2, y)])).bounds; return b[2] if b else 0
nrm = lambda p: grad(car.body, np.asarray(p, float))[0]
br = car.bars; gy0, gy1 = grille.bounds[1], grille.bounds[3]
for y in br['y']: x = np.linspace(0, width(grille, y) + .001, 24); P = np.stack([x, np.full(24, y), onz(x, y) - .030], 1); M.add(*sweep(P, *br['h'], n=8), K['gloss']); P[:, 2] += br['h'][0] / 2; M.add(*sweep(P, *br['lip'], n=6), K['chrome'])
for x0 in br['x']: y = np.linspace(gy0 + .005, gy1 - .012, 6); M.add(*sweep(np.stack([np.full(6, x0), y, onz(x0, y) - .042], 1), .006, .012, up=np.tile([0., 0, 1], (6, 1)), n=6), K['gloss'])
if car.name == 'pickup': [M.add(*sweep(np.stack([np.linspace(0, width(grille, y), 12), np.full(12, y), onz(np.linspace(0, width(grille, y), 12), y) - .046], 1), .006, .007, n=5), K['gloss']) for y in np.arange(gy0 + .02, gy1, .034)]
for y in car.ibars: x = np.linspace(0, width(intake, y) + .004, 20); M.add(*sweep(np.stack([x, np.full(20, y), onz(x, y) - .022], 1), .02, .007, n=6), K['clad'])
def lampAt(x, y, r, depth, kind=K['lens']): # projector: bowl, bezel, lens
    z = float(onz(x, y)) - depth; f = lambda pr, k, n=20: (lambda P, N, F: M.add(P[:, [1, 2, 0]] + [x, y, z], N[:, [1, 2, 0]], F, k))(*lathe(pr, n))
    f([(-.02, r * 1.25), (.004, r * 1.22), (.008, r * 1.15), (.004, r * 1.06), (-.015, r * 1.0)], K['chrome']); t = np.linspace(0, np.pi / 2, 7); f([(-.012 + np.sin(a) * r * .55, max(np.cos(a) * r, 1e-4)) for a in t], K['gloss'])
def onS(S_, y, sgn=1): # skin points by the coordinate that runs round the corner
    x = np.linspace(.3, .98, 90); zc = min(car.zF - .04 if sgn > 0 else car.zR - .13, abs(float(onz(.3, y, sgn))) - .06); a = np.stack([x, np.full(90, y), onz(x, y, sgn)], 1); z = np.linspace(zc + .06, zc - .60, 60) * sgn; b = np.stack([onx(np.full(60, y), z), np.full(60, y), z], 1); a = a[np.abs(a[:, 2]) > zc]; b = b[np.abs(b[:, 2]) < np.abs(a[:, 2]).min() - .004]; P = np.r_[a, b]; q = sF(P) if sgn > 0 else sR(P); return np.array([np.interp(S_, q, P[:, k]) for k in range(3)])
def strip(ss, ys, sgn, depth, w, h, k): P = np.array([onS(a, b, sgn) for a, b in zip(ss, ys)]); N = nrm(P); M.add(*sweep(P - N * depth, w, h, up=N, n=6), k)
for x, y, r_, d in car.proj: lampAt(x, y, r_, d)
lampAt(*car.fog[:3], .030 / max(.5, float(nrm([(car.fog[0], car.fog[1], onz(*car.fog[:2]))])[0, 2])) - .003); poly = lambda pts, n: (lambda p, q: [np.interp(np.linspace(0, q[-1], n), q, p[:, i]) for i in (0, 1)])(np.array(pts), np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.array(pts), axis=0), axis=1))])
strip(*poly(car.drl, 40), 1, .012, .007, .007, K['drl']) # one thin line
for q in car.ticks: strip(np.linspace(q, q + .02, 6), np.linspace(car.tick[0] + (q - car.ticks[0]) * .12, car.tick[1] + (q - car.ticks[0]) * .06, 6), 1, .030, .004, .010, K['chrome'])
for tl in car.tails:
    s_, y_ = poly(tl, 48); cut_ = [np.ones(48, bool)] if car.tsplit is None else [s_ < car.tsplit[0], s_ > car.tsplit[1]] # in two parts: one belongs to the tailgate
    for m in cut_: strip(s_[m], y_[m], -1, .012, .008, .008, K['amber'])
# mirrors, handles, rails
mx, my, mz = car.mirror; ms = car.msize; P, N, F = rbox((mx, my, mz), ms, n=9, p=3.2); P[:, 2] = np.where(P[:, 2] < mz - .035, mz - .035, P[:, 2]); P[:, 2] -= (P[:, 0] - mx) * .28; P[:, 1] += (P[:, 0] - mx) * .10; cap = P[F].mean(1)[:, 1] > my - .034; N, F = fixn(P, F, N); M.add(P, N, F[cap], K['paint']); M.add(P, N, F[~cap], K['gloss'])
P, N, F = rbox((mx, my, mz - .037), (ms[0] - .029, ms[1] - .028, .006), n=7, p=3.4); P[:, 2] -= (P[:, 0] - mx) * .28; P[:, 1] += (P[:, 0] - mx) * .10; M.add(P, N, F, K['mirror']); M.add(*sweep([(mx - .145, my - .06, mz + .035), (mx - .105, my - .055, mz + .025), (mx - .055, my - .05, mz + .01), (mx - .02, my - .04, mz + .005)], .075, .030, n=10), K['gloss'])
for z0, y0 in car.handles: z = np.linspace(-.115, .115, 15); e = np.clip((np.abs(z) - .080) / .035, 0, 1); y = np.full(15, y0); x = onx(y, z0 + z); P = np.stack([x + .021 - .021 * e ** 2, y, z0 + z], 1); M.add(*sweep(P, .024, .013, up=np.tile([1., 0, 0], (15, 1)), n=12, p=3), K['paint'])
if car.rails: z = np.linspace(car.rails[0], car.rails[1], 40); e = np.minimum((z - z[0]) / .13, (z[-1] - z) / .16).clip(0, 1); x = car.rails[2] + .015 * np.cos((z + .8) * 1.2); y = ony(x, z) - .012 + .052 * np.sqrt(1 - (1 - e) ** 2); M.add(*sweep(np.stack([x, y, z], 1), .028, .020, n=10), K['chrome'])
# ---- cabin: an inner skin, floor, dash, seats
inn = np.isin(reg, [R[k] for k in ('paint', 'clad', 'trim', 'dlo', 'frit', 'rglass', 'cup', 'lampR', 'seatL', 'bay', 'liner')]) & (C[:, 2] < car.zi[1]) & ((C[:, 2] > car.zi[0]) | ((GT == 1) & (gate is not None))) & (C[:, 1] > car.yf - .005) & (C[:, 1] < car.size[1] - .02); 
for tg in (0, 1): f = S.F[inn & (GT == tg)][:, ::-1]; u, iv = np.unique(f, return_inverse=True); P = S.V[u] - S.N[u] * .036; iv = iv.reshape(-1, 3); roofy = (P[iv].mean(1)[:, 1] > car.size[1] - .27) & (tg == 0); M.add(P, -S.N[u], iv[roofy], K['liner'], tg); boot_ = ~roofy & (P[iv].mean(1)[:, 2] < -1.10) & (P[iv].mean(1)[:, 1] < car.size[1] - .60) & bool(car.load) & (tg == 0); M.add(P, -S.N[u], iv[~roofy & ~boot_], K['liner' if tg else 'trimIn'], tg); M.add(P, -S.N[u], iv[boot_], K['carpet'], tg) # the lining of a hatch is as light as the headlining
yf, zi = car.yf, car.zi; fw = [(zi[1] - .02, car.axle[0] - car.arch, car.track - .15), (car.axle[0] - car.arch, car.axle[1] + car.arch, min(.86, car.size[0] / 2 - .09)), (car.axle[1] + car.arch, zi[0] + .08, car.track - .15)] # the floor is narrower between the wheels
for a_, b_, w_ in fw:
    if a_ > b_: M.add([(0, yf, a_), (w_, yf, a_), (w_, yf, b_), (0, yf, b_)], [(0, 1, 0)] * 4, [(0, 1, 2), (0, 2, 3)], K['trimIn'])
Q = Mesh()
if car.load: # carpet up to the sill, and up the sides of the load space
    lx = np.linspace(0, .74, 12); lz = onz(np.minimum(lx, .70), car.load, -1) + .020; P = np.r_[np.c_[lx, np.full(12, car.load), np.full(12, -1.26 + car.rear[1])], np.c_[lx, np.full(12, car.load), lz]]; N, F = fixn(P, grid(2, 12), np.tile([0., 1, 0], (24, 1))); M.add(P, N, F, K['carpet'], 0)
if car.shelf: M.add([(0, car.shelf[0], car.shelf[1]), (.80, car.shelf[0], car.shelf[1]), (.72, car.shelf[0], car.shelf[2]), (0, car.shelf[0], car.shelf[2])], [(0, 1, 0)] * 4, [(0, 1, 2), (0, 2, 3)], K['trimIn'])
if gate is not None: b_ = np.array(gate.buffer(.003).segmentize(.03).exterior.coords); b_ = b_[(b_[:, 0] >= 0) & (b_[:, 1] < car.gatey + .10)]; b_ = b_[np.argsort(np.where(b_[:, 1] < car.gate.bounds[1] + .015, b_[:, 0], 9 + b_[:, 1]))]; bz = onz(b_[:, 0], b_[:, 1], -1); jp = np.r_[np.c_[b_, bz + .010], np.c_[b_, bz + .085]]; nb_ = len(b_); jn = np.where(jp[:, 1:2] < car.gate.bounds[1] + .015, [[0., 1, 0]], [[-1., 0, 0]]); M.add(jp, *(lambda n_, f_: (n_, f_))(*fixn(jp, grid(2, nb_), jn)), K['paint'], 0) # the frame the tailgate shuts against
dd, ds, dr = car.dash, car.seats, car.rear; dw = (dd[1] + ds[1]) / 2
for s in (1, -1):
    for c, sz, rot, p in (((.37, .585, .10), (.50, .17, .54), -.10, 3.5), ((.37, .90, -.20), (.47, .66, .13), -.30, 3.2), ((.37, 1.02, -.24), (.40, .30, .15), -.30, 2.6), ((.37, 1.285, -.315), (.26, .17, .085), -.22, 3)): Q.add(*rbox((c[0] * s, c[1] + ds[0], c[2] + ds[1]), sz, rot=rot, p=p, n=6), K['seat'])
Q.add(*rbox((0, .60 + dr[0], -.80 + dr[1]), (1.32, .17, .52), rot=-.08, p=4), K['seat']); Q.add(*rbox((0, .90 + dr[0], -1.13 + dr[1]), (1.32, .58, .14), rot=-.32, p=4), K['seat'])
for x0 in (-.42, 0, .42): Q.add(*rbox((x0, 1.215 + dr[0], -1.235 + dr[1]), (.25, .13, .08), rot=-.22, p=3, n=5), K['seat'])
P, N, F = rbox((0, .97 + dd[0], .83 + dd[1]), (1.46, .22, .46), p=5, n=9); P[:, 2] -= .10 * (P[:, 0] / .7) ** 2; Q.add(P, N, F, K['trimIn']); Q.add(*rbox((0, .70 + dd[0], .72 + dd[1]), (1.40, .42, .2), p=6), K['trimIn']); Q.add(*rbox((0, .62 + ds[0], .25 + ds[1]), (.20, .30, .80), p=5), K['trimIn']); Q.add(*rbox((0, 1.115 + dd[0], .60 + dd[1]), (.27, .155, .016), p=8, rot=-.1), K['gloss']); Q.add(*rbox((.37, 1.075 + dd[0], .72 + dd[1]), (.36, .09, .22), p=3), K['trimIn'])
t = np.linspace(0, 2 * np.pi, 33); ct, st = np.cos(t), np.sin(t); tilt = .42; P = np.stack([.37 + .185 * ct, 1.0 + ds[0] + .185 * st * np.cos(tilt), .50 + dw + .185 * st * np.sin(tilt)], 1); Q.add(*sweep(P, .028, .030, up=np.tile([0, -np.sin(tilt), np.cos(tilt)], (33, 1)), n=8), K['trimIn']); Q.add(*rbox((.37, .99 + ds[0], .505 + dw), (.15, .12, .05), rot=-tilt), K['trimIn']); Q.add(*rbox((.37, .995 + ds[0], .50 + dw), (.34, .035, .02), rot=-tilt), K['trimIn']); Q.add(*rbox((0, car.size[1] - .265, car.far['roof'][2] + .04), (.24, .065, .03), p=3, rot=.2), K['trimIn'])
# ---- one of a kind: wipers, fin, plates, exhaust
for x0, x1, y1 in ((.62, .06, 1.150 + car.wiper), (-.04, -.55, 1.150 + car.wiper)):
    s = np.linspace(0, 1, 16); x = x0 + (x1 - x0) * s; y = 1.128 + car.wiper + .024 * np.sin(s * np.pi * .5); P = np.stack([x, y, onz(x, y)], 1); N = nrm(P); Q.add(*sweep(P + N * .009, .010, .014, up=N, n=6), K['gap']); x = x0 + .06 + (x1 - x0) * .52 * s; y = 1.100 + car.wiper + .042 * s; P = np.stack([x, y, onz(x, y)], 1); N = nrm(P); Q.add(*sweep(P + N * (.016 + .014 * np.sin(s * np.pi))[:, None], .012, .009, up=N, n=6), K['gap'])
if car.fin is not None: P, N, F = rbox((0, 0, 0), (.055, .075, .17), n=6, p=2.4); y0 = float(ony(0, car.fin)); P[:, 2] -= np.maximum(P[:, 1], 0) * 1.0; P[:, 0] *= np.clip(1 - P[:, 1] * 12, .15, 1); P += [0, y0, car.fin]; N, F = fixn(P, F, N); Q.add(P, N, F, K['gloss'])
if car.rearwiper: s = np.linspace(0, 1, 12); x = .02 + .30 * s; y = car.rwy + .013 + .02 * s; P = np.stack([x, y, onz(x, y, -1)], 1); N = nrm(P); Q.add(*sweep(P + N * .012, .012, .013, up=N, n=6), K['gap']); Q.add(*rbox((0, car.rwy, float(onz(0, car.rwy, -1)) - .006), (.07, .05, .03), p=3), K['gap'])
rl = np.random.default_rng(11)
for i in range(26): # fallen leaves: on the bonnet by the screen, in the cowl, a few on the roof
    a = rl.random() * 6.283; x, z = [(rl.uniform(-.62, .62), rl.uniform(.98, 1.10) + car.cshift), (rl.uniform(-.6, .6), rl.uniform(1.15 + car.cshift, min(1.9, hood.bounds[3] - .10))), (rl.uniform(-.5, .5), rl.uniform(*car.far['roof'][::2]))][0 if i < 13 else 1 if i < 21 else 2]; L = rl.uniform(.035, .055); t = np.linspace(0, 1, 6); wd = np.array([0, .30, .42, .36, .20, 0]); l = np.r_[np.stack([t - .5, wd], 1), np.stack([t[4:0:-1] - .5, -wd[4:0:-1]], 1)] * L; co, si = np.cos(a), np.sin(a); xz = np.c_[l[:, 0] * co - l[:, 1] * si + x, l[:, 0] * si + l[:, 1] * co + z]; P = np.stack([xz[:, 0], ony(xz[:, 0], xz[:, 1]) + .003 + .30 * np.abs(l[:, 1]) + rl.uniform(0, .25) * np.maximum(l[:, 0], 0), xz[:, 1]], 1); F = np.array([[0, j, j + 1] for j in range(1, 9)]); N, F = fixn(P, F, np.tile([0., 1, 0], (10, 1))); Q.add(P, N, F, K['leaf'])
def plate(y, z, s, k, tilt): w, hh = .1525, .076; Q.add([(-w * s, y - hh, z), (w * s, y - hh, z), (w * s, y + hh, z + tilt), (-w * s, y + hh, z + tilt)], [(0, 0, s)] * 4, [(0, 1, 2), (0, 2, 3)], k)
pr, pf_ = car.plates; zr = float(onz(0, pr, -1)); tl_ = 0.
if car.name not in ('suv', 'pickup'): # lean with the sheet metal, but not with the lip of the recess, and stay clear of it everywhere
    y_ = np.linspace(-.07, .07, 9); z_ = np.array([float(onz(0, pr + a, -1)) for a in y_]); tl_ = float(np.clip(np.median(np.diff(z_)) / (y_[1] - y_[0]) * .152, -.02, .04)); q_ = float((z_ - y_ / .152 * tl_).min()); zr = max(q_, zr - .03); print('plate lean', tl_, 'out', zr)
plate(pr, zr + (.012 if car.name in ('suv', 'pickup') else -.004) - tl_ / 2, -1, K['plate'], tl_); P, N, F = rbox((0, pr, zr + (.0165 if car.name in ('suv', 'pickup') else .0005)), (.32, .165, .007), p=9); P[:, 2] += (P[:, 1] - pr) * tl_ / .152; Q.add(P, N, F, K['gap']); zf = float(onz(0, pf_ + .005, 1)); plate(pf_, zf + .014, 1, K['plateF'], 0.); Q.add(*rbox((0, pf_, zf + .006), (.325, .172, .013), p=9), K['gap'] + 200)
if car.name != 'pickup': Q.add(*rbox((0, pr + .103, zr - .008), (.46, .022, .02), p=4), K['chrome'])
else:
    zg = float(onz(0, 1.20, -1)); Q.add(*rbox((0, 1.195, zg - .001), (.27, .085, .016), p=6), K['clad'], 1); Q.add(*rbox((0, 1.200, zg - .012), (.20, .030, .014), p=4), K['chrome'], 1); Q.add(*rbox((0, .7015, -2.885), (1.10, .010, .085), p=7), K['clad'], 0); Q.add(*rbox((0, .43, -2.86), (.11, .10, .16), p=6), K['gap'], 0)
    Q.add(*rbox((0, .80, -1.032), (1.76, .80, .05), p=9), K['gap'], 0) # no daylight between cab and bed
    for s in (1, -1): Q.add(*rbox((.46 * s, .37, -.2), (.09, .15, 5.0), p=8), K['under'], 0); Q.add(*rbox((.40 * s, .455, -2.965), (.045, .045, .03), p=3), K['gap'], 0)
    Q.add(*rbox((0, .40, -1.72), (1.5, .11, .11), p=3), K['under'], 0); Q.add(*rbox((0, .40, -1.72), (.28, .28, .30), p=2.4), K['under'], 0)
# ---- seen only with the tailgate open (flag 2): the cables or gas struts that hold it, between a point on the body and one on the closed gate
rods = []
if car.hinge and getattr(car, 'cables', None):
    a_, b_ = np.array(car.cables); c_, s_ = np.cos(car.open), np.sin(car.open); y_, z_ = b_[1] - car.hinge[0], b_[2] - car.hinge[1]; b_ = np.array([b_[0], car.hinge[0] + y_ * c_ - z_ * s_, car.hinge[1] + y_ * s_ + z_ * c_]); cab_ = car.open < 0
    rods = [[m * a_, m * (a_ + b_) / 2 - ([0, .012, 0] if cab_ else 0), m * b_] for m in (np.array([1, 1, 1]), np.array([-1, 1, 1]))]
    for r_ in rods:
        Q.add(*sweep(np.array(r_), .011, .011, n=8), K['gap'], 2)
        if not cab_: Q.add(*sweep(np.array([r_[1], r_[2]]) , .006, .006, n=6), K['steel'], 2); Q.add(*sweep(np.array([r_[0], r_[0] * .4 + r_[2] * .6]), .018, .018, n=10), K['gap'], 2)
# ---- a wheel, x outwards
Wm = Mesh(); r = car.R; tp = [(-.112, .236), (-.116, .262), (-.1185, .30), (-.114, .335), (-.104, .352), (-.094, .3595)]
gr = []; [gr.extend([(g - .0065, .3645 - .0 * abs(g)), (g - .0045, .3575), (g + .0045, .3575), (g + .0065, .3645)]) for g in (-.058, -.020, .020, .058)]; full = tp + gr + [(-a, b) for a, b in tp[::-1]]; full.insert(-4, (.1155, .3465)); full = [q for q in full]
Wm.add(*lathe(full, 72), K['tyre']); Wm.add(*lathe([(.112, .238), (.1165, .2365), (.1165, .231), (.108, .2265), (.09, .222), (.02, .212), (-.09, .214), (-.112, .236)][::1], 60), K['rim'])
nr, nt = 44, 60; rr = np.linspace(.020, .2285, nr); ns = car.spokes; th = np.linspace(-np.pi / ns, np.pi / ns, nt); Rg, Tg = np.meshgrid(rr, th, indexing='ij'); lat = np.abs(Rg * np.sin(Tg)); rad = Rg * np.cos(Tg)
spoke = car.spoke
sp = spoke(rad, lat, Rg); dish = .098 - .040 * (1 - np.clip(Rg / .2285, 0, 1) ** 2.2) - .010 * np.exp(-(Rg / .03) ** 2)
P = np.stack([dish, Rg * np.cos(Tg), Rg * np.sin(Tg)], -1).reshape(-1, 3); wf = lambda p, n=None: spoke(np.hypot(p[:, 1], p[:, 2]) * np.cos(np.arctan2(p[:, 2], p[:, 1])), np.abs(p[:, 2]), np.hypot(p[:, 1], p[:, 2])); Sw = Surf(P, grid(nr, nt)); Sw.N, Sw.F = fixn(P, Sw.F, np.tile([1., 0, 0], (len(P), 1)))
Sw.f = None
def cutw(l):
    k = len(Sw.V); Sw.cut(wf, l); Sw.N, Sw.F = fixn(Sw.V, Sw.F, np.tile([1., 0, 0], (len(Sw.V), 1)))
cutw(0.); cutw(-.004); C2 = Sw.V[Sw.F].mean(1); g = wf(C2); D = np.clip(-wf(Sw.V) / .006, 0, 1); Sw.V[:, 0] -= .005 * (1 - D) ** 2; Sw.N, Sw.F = fixn(Sw.V, Sw.F, np.tile([1., 0, 0], (len(Sw.V), 1))); m1 = Mesh(); keep = Sw.F[g < 0]; e = np.concatenate([keep[:, [0, 1]], keep[:, [1, 2]], keep[:, [2, 0]]]); key = e.min(1).astype(np.int64) * len(Sw.V) + e.max(1); _, iv, ct_ = np.unique(key, return_inverse=True, return_counts=True); ed = e[ct_[iv] == 1]; w0 = np.abs(wf(Sw.V)); ed = ed[(w0[ed] < 6e-4).all(1)]
u, iv = np.unique(keep, return_inverse=True); m1.add(Sw.V[u], Sw.N[u], iv.reshape(-1, 3), K['rim']); a, b = ed.T; T = np.cross(Sw.V[b] - Sw.V[a], [1., 0, 0]); T /= np.linalg.norm(T, axis=1, keepdims=True); j = np.arange(len(a)) * 4; Q4 = np.stack([Sw.V[a], Sw.V[b], Sw.V[b] - [.026, 0, 0], Sw.V[a] - [.026, 0, 0]], 1).reshape(-1, 3); m1.add(Q4, np.repeat(T, 4, 0), np.r_[np.stack([j, j + 2, j + 1], 1), np.stack([j, j + 3, j + 2], 1)], K['rim'] + 300)
sector = m1.get()
for i in range(ns): a = i * 2 * np.pi / ns; co, si = np.cos(a), np.sin(a); Rm = np.array([[1, 0, 0], [0, co, -si], [0, si, co]]); [Wm.add(sector[0][np.unique(f)] @ Rm.T, sector[1][np.unique(f)] @ Rm.T, np.unique(f, return_inverse=True)[1].reshape(-1, 3), k) for k in (K['rim'], K['rim'] + 300) for f in [sector[3][sector[2][sector[3][:, 0]] == k]]]; a += np.pi / ns; c = (.060, .040 * np.cos(a), .040 * np.sin(a)); Wm.add(*(lambda P, N, F: (P + c, N, F))(*lathe([(-.01, .008), (.004, .008), (.006, .006), (.006, .0005)], 8)), K['steel'])
Wm.add(*lathe([(.050, .024), (.0545, .024), (.057, .021), (.058, .0005)], 24), K['gloss']); Wm.add(*lathe([(-.012, .06), (-.012, .153), (.010, .153), (.012, .150), (.012, .06)], 48), K['steel']); Wm.add(*lathe([(.012, .068), (.035, .06), (.03, .055), (-.02, .001)], 24), K['gap']); Wm.add(*lathe([(-.055, .20), (-.06, .001)], 32), K['under']); Wm.add(*rbox((.0, .095, -.095), (.07, .11, .09), n=5), K['clad'])
WP, WN, WK, WF = Wm.get(); WK = WK % 100 + np.where(WK >= 300, 0, 0)
HT, QT = np.concatenate(M.T), np.concatenate(Q.T); HP, HN, HK, HF = M.get(); QP, QN, QK, QF = Q.get(); parts = [(HP, HN, HK, HF, 1), (HP, HN, HK, HF, -1), (QP, QN, QK, QF, 1)]
for z in car.axle: parts += [(WP * (car.R / .365) + [car.track, car.R - .004, z], WN, WK, WF, 1), (WP * (car.R / .365) + [car.track, car.R - .004, z], WN, WK, WF, -1)]
Vs, Ns, Ks, Fs, G_, n0 = [], [], [], [], [], 0
for gi, (P, N, k, F, s) in enumerate(parts): m = np.array([s, 1, 1]); Vs.append(P * m); Ns.append(N * m); Ks.append(k); Fs.append((F if s > 0 else F[:, ::-1]) + n0); G_.append(np.full(len(F), gi)); n0 += len(P)
tagv = np.concatenate([HT, HT, QT] + [np.zeros(len(WP), int)] * 4); G_v = np.concatenate([np.full(len(p[0]), i) for i, p in enumerate(parts)]); V, N, Kd, F, G_ = map(np.concatenate, (Vs, Ns, Ks, Fs, G_)); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); raw = Kd; Kd = np.where(raw // 100 == 1, K['redIn'], np.where(raw // 100 == 2, K['plateF'], raw % 100)); print('parts', len(V), len(F), round(time.time() - t0, 1))
# ---- how far each corner of a panel is from the nearest shut line [m]; the shader keeps those lines whole once they are thinner than a pixel. -1: the groove itself
hn, hd = grad(car.f, HP); hd = np.abs(car.f(*HP.T)) / np.maximum(hd, .3); sd = np.full(len(HP), 9.)
for g in lines.values(): d_ = np.nan_to_num(g(HP, hn), nan=9.); sd = np.minimum(sd, np.maximum(np.abs(d_ - W / 2) - W / 2, 0))
hk = HK % 100; sd = np.where(np.isin(hk, [K['paint'], K['clad']]) & (hd < .012), sd, np.where((hk == K['gap']) & (hd < .030) & (sd < .003), -1., 9.)); sdv = np.concatenate([sd, sd] + [np.full(len(V) - 2 * len(HP), 9.)])
# ---- light reaching each corner: 64 rays over the half sphere, open ground counts a little
clear = np.isin(Kd, [K[k] for k in ('glass', 'dark', 'lens', 'red')]); occ = scene(np.r_[V, [(-9, 0, -9), (9, 0, -9), (9, 0, 9), (-9, 0, 9)]], np.r_[F[~clear[F[:, 0]] & (Kd[F[:, 0]] != K['plateF'])], [[len(V), len(V) + 1, len(V) + 2], [len(V), len(V) + 2, len(V) + 3]]])
rng = np.random.default_rng(3); ao = np.zeros(len(V)); skin = np.isin(Kd, [K[k] for k in ('paint', 'clad', 'gloss', 'chrome', 'skid', 'frit')]) & (G_v < 2); o = V + N * np.where(skin, .022, .0025)[:, None]; ng = 12 if FAST else 64
for i in range(ng):
    z = (i + .5) / ng; ph = i * 2.39996 + rng.random(len(V)) * .6; rr_ = np.sqrt(z); d = np.stack([rr_ * np.cos(ph), rr_ * np.sin(ph), np.full(len(V), np.sqrt(1 - z))], 1); a = np.where(np.abs(N[:, :1]) > .9, [[0., 1, 0]], [[1., 0, 0]]); T = np.cross(a, N); T /= np.linalg.norm(T, axis=1, keepdims=True); B = np.cross(N, T); d = T * d[:, :1] + B * d[:, 1:2] + N * d[:, 2:]
    q = occ.run(o.astype(np.float32), d.astype(np.float32), output=1); hit = q['primID'] >= 0; gd = q['primID'] >= len(F[~clear[F[:, 0]] & (Kd[F[:, 0]] != K['plateF'])]); gp = o + d * np.where(hit, q['tfar'], 0)[:, None]; under = (np.abs(gp[:, 0]) < car.size[0] / 2) & (np.abs(gp[:, 2]) < car.size[2] / 2); ao += np.where(~hit, 1., np.where(gd & ~under, .55, 0.))
ao /= ng; ao[clear] = 1; ao = np.where((Kd == K['carpet']) & (gb is not None), .20 + .8 * ao, ao);  ao = np.where(np.isin(Kd, [15, 16, 17, 23]), np.maximum(ao, .6), ao); ao[(tagv == 2) & (Kd == K['steel'])] = .7; lf = np.where(Kd == K['leaf'])[0]; ao[lf] = np.random.default_rng(5).random(len(lf) // 10 + 1)[np.arange(len(lf)) // 10] # leaves carry a number instead
gx, gz = np.meshgrid(np.linspace(-1.7, 1.7, 68), np.linspace(-3.4, 3.4, 136)); go = np.stack([gx.ravel(), np.full(gx.size, .002), gz.ravel()], 1); ga = np.zeros(gx.size)
for i in range(200): z = (i + .5) / 200; ph = i * 2.39996 + rng.random(gx.size) * .3; d = np.stack([np.sqrt(z) * np.cos(ph), np.full(gx.size, np.sqrt(1 - z)), np.sqrt(z) * np.sin(ph)], 1); ga += occ.run(go.astype(np.float32), d.astype(np.float32)) < 0
from PIL import Image; Image.fromarray(np.clip(ga.reshape(gx.shape) / 200 * 255, 0, 255).astype(np.uint8)).save(sys.argv[2].replace('.npz', '_ground.png'))
# ---- farther off: the same skin with the colours but without gaps, a plain box to look into, simple wheels
from scipy.spatial import cKDTree
T_ = Surf(S0V, S0F, car.f); T_.N = S0N; keepf = [(q[0], q[2]) for q in getattr(car, 'extra', [])] + [('clad', 'clad'), ('trim', 'chrome'), ('surround', 'dark'), ('cowl', 'clad'), ('frit', 'frit'), ('gtrim', 'gloss'), ('intake', 'gap'), ('vent', 'gap'), ('rglass', 'dark'), ('bay', 'gloss'), ('skF', 'skid'), ('skR', 'skid' if skF is not None else 'gap'), ('lampF', 'lens'), ('lampR', 'red'), ('liner', 'under')]
for n_, _ in keepf + ([('gate', 0)] if gate is not None else []): T_.cut({**fields, **lines}[n_])
C, n = T_.centres(); kk = np.zeros(len(C), int)
for n_, k_ in keepf: kk[np.nan_to_num(fields[n_](C, n), nan=9.) < 0] = K[k_]
kk[(C[:, 1] < car.floor + .021)] = K['under']; far = []; fV, fN, fK, fF, fG, m0 = [], [], [], [], [], 0
gs = (np.abs(C[:, 0]) < gb[0]) & (C[:, 1] > gb[1]) & (C[:, 2] < gb[2]) if gb else np.nan_to_num(lines['gate'](C, n), nan=9.) < 0 if gate is not None else np.zeros(len(C), bool)
fT = []
def addf(P, N, F, k, g, gt_=0):
    global m0
    fT.append(np.full(len(P), gt_)); fV.append(P); fN.append(N); fK.append(np.full(len(P), k)); fF.append(np.asarray(F) + m0); fG.append(np.full(len(F), g)); m0 += len(P)
for k_ in np.unique(kk):
    for gt in (0, 1):
        m_ = (kk == k_) & (gs == gt)
        if not m_.any(): continue
        u, iv = np.unique(T_.F[m_], return_inverse=True); iv = iv.reshape(-1, 3)
        for s_ in (1, -1): addf(T_.V[u] * [s_, 1, 1], T_.N[u] * [s_, 1, 1], iv if s_ > 0 else iv[:, ::-1], k_, 0, gt)
for s_ in (1, -1):
    P, N_, F_ = rbox((mx * s_, my, mz), ms, n=2, p=3.2); addf(P, N_, F_, K['paint'], 1); P, N_, F_ = sweep([((mx - .18) * s_, my - .065, mz + .04), ((mx - .02) * s_, my - .045, mz + .005)], .085, .040, n=5); addf(P, N_, F_, K['gloss'], 1)
    if car.rails: z = np.linspace(car.rails[0] + .02, car.rails[1] - .02, 6); P, N_, F_ = sweep(np.stack([np.full(6, .592 * s_), ony(np.full(6, .592), z) + np.array([0, .035, .04, .04, .035, 0]), z], 1), .028, .02, n=4); addf(P, N_, F_, K['chrome'], 1)
for r_ in rods: P, N_, F_ = sweep(np.array([r_[0], r_[2]]), .014, .014, n=3); addf(P, N_, F_, K['gap'], 1, 2)
if car.load:
    zr_, zf_, zu_, zt_ = car.boxz; yl_, yt_, yc_ = car.boxy; wb_ = car.size[0] / 1.90
    bx = [((-.74, yl_, zr_), (.74, yl_, zr_), (.74, yl_, zf_), (-.74, yl_, zf_), (0, 1, 0)), ((-.74, yl_ - .03, zf_ - .03), (.74, yl_ - .03, zf_ - .03), (.68, yt_, zf_ - .03), (-.68, yt_, zf_ - .03), (0, 0, -1)), ((.68, yl_ - .03, zr_), (.68, yl_ - .03, zf_), (.62, yt_, zf_), (.60, yt_, zu_), (-1, 0, 0)), ((-.68, yl_ - .03, zr_), (-.68, yl_ - .03, zf_), (-.62, yt_, zf_), (-.60, yt_, zu_), (1, 0, 0)), ((-.66, yc_, zt_), (.66, yc_, zt_), (.66, yc_, zf_), (-.66, yc_, zf_), (0, -1, 0))]
    for i_, q_ in enumerate(bx): P = np.array(q_[:4], float) * [wb_, 1, 1]; nn_ = np.tile(np.array(q_[4], float), (4, 1)); N_, F_ = fixn(P, np.array([[0, 1, 2], [0, 2, 3]]), nn_); addf(P, nn_, F_, K[['carpet', 'trimIn', 'carpet', 'carpet', 'liner'][i_]], 1); addf(P, nn_, F_, K['trimIn'], 6)
# from 85 m on: a car of some 380 triangles laid out by hand on the same surface
def quad(p4, k, gt=0):
    p4 = np.array(p4, float)
    for s_ in (1, -1): P = p4 * [s_, 1, 1]; n_ = nrm(P); N_, F_ = fixn(P, np.array([[0, 1, 2], [0, 2, 3]]), n_); addf(P, n_, F_, K[k], 4, gt)
sk = lambda y, z: (float(onx(y, z)), y, z); fr = lambda x, y, sg: (x, y, float(onz(x, y, sg))); tp = lambda x, z: (x, float(ony(x, z)), z)
f_ = car.far; rows, zs, yb, ye = f_['rows'], f_['zs'], f_['yb'], f_['ye']; bed = f_.get('bed'); deck = f_.get('dy')
def edge(z): return tp(f_['xe'], z) if z > .9 or (deck and z < f_['zC'][0] - .2) else sk(bed[1] if bed and z < bed[0] else yb, z)
for z0, z1 in zip(zs[:-1], zs[1:]):
    for y0, y1 in zip(rows[:-1], rows[1:]): quad([sk(y0, z0), sk(y0, z1), sk(y1, z1), sk(y1, z0)], 'clad' if y1 < f_['clad'] else 'paint')
    parts_ = [(z0, z1)] if not bed or not z0 < bed[0] < z1 else [(z0, bed[0] - .001), (bed[0] + .02, z1)]
    for p0, p1 in parts_: quad([sk(rows[-1], p0), sk(rows[-1], p1), edge(p1), edge(p0)], 'paint')
zC, zCu = f_['zC']; zB, zBu = f_['zB']; ay, az = f_['apex']; zE, zM, zA = f_['roof']; up_ = lambda z: sk(ye, z); a0 = sk(ay, az); rf = tp; z_ = max(z for z in zs if z < az + .3)
quad([sk(yb, zC), sk(yb, zB), up_(zB), up_(zCu)], 'dark'); quad([sk(yb, zB), a0, a0, up_(zBu)], 'dark'); quad([sk(yb, zB), up_(zBu), up_(zB), up_(zB)], 'dark')
quad([edge(z_), a0, up_(zBu), up_(zA)], 'paint')
for z0, z1 in ((zE, zM), (zM, zA)): quad([up_(z0), up_(z1), rf(.42, z1), rf(.42, z0)], 'paint'); quad([rf(.42, z0), rf(.42, z1), rf(0, z1), rf(0, z0)], 'paint')
wx, wy, wy0 = f_['wy']; hx, hy = f_['hy']; w0, w1 = fr(wx, wy, 1), fr(0, wy0, 1); quad([w1, w0, up_(zA), rf(.42, zA)], 'frit'); quad([w1, rf(.42, zA), rf(0, zA), rf(0, zA)], 'frit'); quad([edge(z_), w0, up_(zA), up_(zA)], 'paint')
if bed: # the back of the cab, then the open box
    zb, yt = bed; c0 = [(x, y, -1.0) for x, y in ((0, 1.25), (.80, 1.25), (.70, ye), (.42, float(ony(.42, zE))), (0, float(ony(0, zE))))]; quad([c0[0], c0[1], c0[2], c0[3]], 'paint'); quad([c0[0], c0[3], c0[4], c0[4]], 'paint'); quad([(0, 1.36, -1.012), (.58, 1.36, -1.012), (.54, 1.67, -1.012), (0, 1.68, -1.012)], 'dark'); quad([sk(yb, zC), sk(yb, -1.0), (.72, ye, -1.0), up_(zCu)], 'paint')
    def quadn(p4, n, k): p4 = np.array(p4, float); [addf(p4 * [s_, 1, 1], np.tile(np.array(n, float) * [s_, 1, 1], (4, 1)), fixn(p4 * [s_, 1, 1], np.array([[0, 1, 2], [0, 2, 3]]), np.tile(np.array(n, float) * [s_, 1, 1], (4, 1)))[1], K[k], 4, 0) for s_ in (1, -1)]
    z0, z1 = zs[0] - .06, zb; T = yt + .035; quadn([(0, .88, z0), (.765, .88, z0), (.765, .88, z1), (0, .88, z1)], (0, 1, 0), 'carpet'); quadn([(.765, .88, z0), (.765, .88, z1), (.765, T, z1), (.765, T, z0)], (-1, 0, 0), 'carpet'); quadn([(0, .88, z1), (.765, .88, z1), (.765, T, z1), (0, T, z1)], (0, 0, -1), 'carpet'); quadn([(.765, T, z0), (.765, T, z1), (.92, yt, z1), (.92, yt, z0)], (0, 1, 0), 'clad')
    for z_i, n_, gt_ in ((-2.771, 1, 1), (z1 - .001, 1, 0)): P = np.array([(-.765, .80 if gt_ else .45, z_i), (.765, .80 if gt_ else .45, z_i), (.765, T - .01, z_i), (-.765, T - .01, z_i)], float); nn_ = np.tile([0., 0, 1], (4, 1)); addf(P, nn_, fixn(P, np.array([[0, 1, 2], [0, 2, 3]]), nn_)[1], K['carpet'], 4, gt_)
else:
    gx_, gy_ = f_['gy']; g0, g1_ = fr(gx_, gy_, -1), fr(0, gy_, -1); gt_ = int(gate is not None); quad([g1_, g0, up_(zE), rf(.42, zE)], 'dark', gt_); quad([g1_, rf(.42, zE), rf(0, zE), rf(0, zE)], 'dark', gt_)
    if deck: d0 = fr(*deck, -1); e0 = edge(zs[0]); quad([sk(yb, zs[1]), sk(yb, zC), up_(zCu), up_(zE)], 'paint'); quad([edge(zs[1]), g0, up_(zE), up_(zE)], 'paint'); quad([sk(yb, zs[1]), edge(zs[1]), up_(zE), up_(zE)], 'paint'); quad([g1_, g0, d0, fr(0, deck[1], -1)], 'paint'); quad([g0, edge(zs[1]), e0, d0], 'paint')
    else: quad([sk(yb, zs[0]), sk(yb, zC), up_(zCu), up_(zE)], 'paint'); quad([sk(yb, zs[0]), g0, up_(zE), up_(zE)], 'paint')
b0 = fr(hx, hy, 1); quad([w1, w0, b0, fr(0, hy, 1)], 'paint'); quad([w0, edge(z_), edge(zs[-2]), b0], 'paint'); quad([edge(zs[-2]), edge(zs[-1]), b0, b0], 'paint')
LET = dict(c='clad', p='paint', g='gloss', l='lens', r='red', m='chrome')
def face(sg, cols, rws, kinds, end, gt=None):
    top_ = bed[1] if bed and sg < 0 else yb
    for i_, (y0, y1) in enumerate(zip(rws[:-1], rws[1:])):
        X = lambda j, y: fr(cols[j], y, sg) if j < len(cols) else sk(min(y, top_), end)
        for j in range(len(cols)): quad([X(j, y0), X(j + 1, y0), X(j + 1, y1), X(j, y1)], LET[kinds[i_][j]], int(gt is not None and y0 >= gt and j < len(cols) - 1))
face(1, *f_['front'], zs[-1]); face(-1, *f_['back'], zs[0], f_['split'])
c0_ = S0V[S0F].mean(1); tg_ = ((np.abs(c0_[:, 0]) < gb[0]) & (c0_[:, 1] > gb[1]) & (c0_[:, 2] < gb[2]) if gb else np.nan_to_num(gatef(c0_, S0N[S0F].mean(1)), nan=9.) < 0 if gate is not None else np.zeros(len(S0F), bool)); [addf(S0V[np.unique(S0F[m_])] * [s_, 1, 1], S0N[np.unique(S0F[m_])] * [s_, 1, 1], np.unique(S0F[m_], return_inverse=True)[1].reshape(-1, 3)[:, ::s_], K['under'], 7, t_) for t_, m_ in ((0, ~tg_), (1, tg_)) if m_.any() for s_ in (1, -1)]
for z in car.axle:
    for s_ in (1, -1):
        c_ = [(car.track - .055) * s_, car.R - .004, z]; q_ = car.R / .365; seg = 20
        for pr_, k_ in (([(-.10, .24), (-.10, .345), (-.06, .365), (.06, .365), (.10, .345), (.105, .238)], 'tyre'), ([(.105, .238), (.06, .205)], 'rim'), ([(.03, .21), (.03, .001)], 'gap')): P, N_, F_ = lathe(pr_, seg); P = P * q_ * [s_, 1, 1]; P[:, 0] += .053 * s_; addf(P + c_, N_ * [s_, 1, 1], F_ if s_ > 0 else F_[:, ::-1], K[k_], 2)
        for i_ in range(car.spokes if car.wheel in ('six', 'plain') else 10): a_, w_ = (i_ * 2 * np.pi / car.spokes, 2.2 if car.spokes < 7 else 1.) if car.wheel in ('six', 'plain') else ((i_ // 2) * 2 * np.pi / 5 + (-1) ** i_ * (.115 if car.wheel == 'twin' else .23), 1.); d_, e_ = np.array([0, np.cos(a_), np.sin(a_)]), np.array([0, -np.sin(a_), np.cos(a_)]); e_ = e_ * .012 * w_; P = np.stack([d_ * .02 - e_ + [.062, 0, 0], d_ * .02 + e_ + [.062, 0, 0], d_ * .225 + e_ + [.098, 0, 0], d_ * .225 - e_ + [.098, 0, 0]]) * q_ * [s_, 1, 1]; P[:, 0] += .053 * s_; nn_ = np.tile([.97 * s_, 0, 0], (4, 1)) - .24 * d_; N_, F_ = fixn(P, np.array([[0, 1, 2], [0, 2, 3]]), nn_); addf(P + c_, nn_, F_, K['rim'], 2)
        t_ = np.linspace(0, 2 * np.pi, 7 if gb else 8)[:-1]; nq = len(t_); ring = lambda x, r_: np.c_[np.full(len(t_), x), r_ * np.cos(t_), r_ * np.sin(t_)]; X0 = (car.track + .157) * s_; j_ = np.arange(nq); wheel = np.r_[ring(X0, car.R), ring(X0 - .25 * s_, car.R)] + [0, car.R - .004, z]; nw = np.r_[ring(.8 * s_, .5), ring(0, 1)]; F_ = (np.r_[np.stack([j_, (j_ + 1) % nq, (j_ + 1) % nq + nq], 1), np.stack([j_, (j_ + 1) % nq + nq, j_ + nq], 1), [[0, i_, i_ + 1] for i_ in range(1, nq - 1)]]); fl = (np.cross(wheel[F_[:, 1]] - wheel[F_[:, 0]], wheel[F_[:, 2]] - wheel[F_[:, 0]]) * (wheel[F_].mean(1) - [0, car.R, z] * np.array([0, 1, 1]) - [(car.track - .05) * s_, 0, 0])).sum(1) < 0; F_[fl] = F_[fl][:, ::-1]; addf(wheel, nw, F_, K['tyre'], 5)
        dsc = np.r_[ring(X0 + .004 * s_, .20)] + [0, car.R - .004, z]; nw = np.tile([1. * s_, 0, 0], (nq, 1)); N_, F_ = fixn(dsc, np.array([[0, i_, i_ + 1] for i_ in range(1, nq - 1)]), nw); addf(dsc, nw, F_, K['steel'], 5)
fV, fN, fK, fF, fG = map(np.concatenate, (fV, fN, fK, fF, fG)); sk_ = (G_v < 3) & ~np.isin(Kd, [K['trimIn'], K['carpet'], K['liner'], K['seat'], K['gap'], K['leaf'], K['drl'], K['refl'], K['redIn'], K['amber']]); sk_ &= ~((np.abs(V[:, 0]) < .8) & (V[:, 1] < .8)) | np.isin(Kd, [K['clad'], K['under'], K['paint'], K['gloss']]); u_, ui = np.unique(np.round(fV * 400).astype(int), axis=0, return_inverse=True); fA = ao[np.where(sk_)[0][cKDTree(V[sk_][:: 1]).query(u_ / 400., k=40)[1]]].mean(1)[ui.ravel()]; fA[np.isin(fK, [K['dark'], K['frit'], K['lens'], K['red']])] = 1; fA[fK == K['trimIn']] = .12; fA[fK == K['liner']] = .3; fA[fK == K['carpet']] = .6 if gb else .3; fA[(fK == K['clad']) & (fV[:, 1] > .8)] = .5; fA[np.isin(fK, [K['tyre'], K['rim'], K['steel']])] = .45; fA[fK == K['gap']] = .05; far4 = np.zeros(len(fV), bool); far4[np.unique(fF[fG == 4])] = 1; fA[far4] = np.maximum(fA[far4], .35)
g1, g2 = tagv.astype(np.uint8), np.concatenate(fT).astype(np.uint8); print('tailgate', g1.sum(), g2.sum())
import json
def segs(P, ok, tol=.012): # a drawn line as a few straight pieces
    p = np.array(P.simplify(tol).exterior.coords); o = [[*p[i], *p[i + 1]] for i in range(len(p) - 1) if ok(*(p[i] + p[i + 1]) / 2, *np.abs(p[i + 1] - p[i]))]; return [[round(float(v), 3) for v in q] for q in o]
low_ = lambda z, y, dz, dy: y < float(car.belt(np.array(z))) + .02 and y > rows[0] + .05
seam = [segs(fdoor, low_) + [q for q in segs(rdoor, low_) if q[0] < min(fdoor.exterior.xy[0]) - .03 or q[2] < min(fdoor.exterior.xy[0]) - .03], segs(hood, lambda x, z, dx, dz: x > .1 and dz > .1), segs(gate if gate is not None else boot if boot is not None else box(-1, .79, .745, 3), lambda x, y, dx, dy: x > -.1 and y < (1.2 if boot is None else 1.01))]
g1y = [y for y in car.bars['y']]; pad = lambda l, n: (l + [l[-1]] * n)[:n]
if gb: seam[2] = [[.7415, .79, .7415, 1.33], [0, .79, .7415, .79]]; seam[0] += [[-1.032, .45, -1.032, 1.33]]
hd = dict(sizes=[[len(V), len(F)], [len(fV), len(fF)]], axle=car.axle, R=car.R, track=car.track, plate=[[pr, .1525, .076], [pf_, .1525, .076]], hinge=car.hinge, open=car.open, size=car.size, seam=[q for l in seam for q in l], seamN=[len(l) for l in seam],
    drl=pad([list(map(float, q)) for q in car.drl], 4), zF=[car.zF, car.zR], proj=[list(map(float, q[:3])) for q in car.proj], tails=[pad(list(map(list, t)), 4) for t in car.tails], bars=[g1y[0], g1y[1] - g1y[0], g1y[-1], car.bars['h'][1]], gr=[grille.bounds[1], grille.bounds[3]], rev=car.rev, pane=[float(max(panes[1].exterior.xy[0]) + .04), float(panes[0].bounds[1]), float(max(panes[0].exterior.xy[0])), float((panes[0].bounds[2] - np.interp(panes[0].bounds[3] - .08, *(lambda c: (c[np.argsort(c[:, 1]), 1], np.maximum.accumulate(c[np.argsort(c[:, 1]), 0][::-1])[::-1]))(np.array(panes[0].exterior.coords)))) / (panes[0].bounds[3] - .08 - panes[0].bounds[1]))], cab=[float(panes[0].bounds[1]), car.size[1] - .16, -.27 + ds[1], car.zi[0] + .15], seatY=ds[0], bed=bed, privacy=car.privacy)
hd = json.dumps(hd, default=float).encode(); v = open(sys.argv[2].replace('.npz', '.raw'), 'wb'); v.write(np.uint32(len(hd)).tobytes() + hd)
for v_, n_, a_, k_, g_, d_, f_, q_ in ((V, N, ao, Kd, g1, sdv, F, G_), (fV, fN, fA, fK, g2, np.full(len(fV), 9.), fF, fG)): [v.write(a.tobytes()) for a in (v_.astype(np.float32), n_.astype(np.float32), a_.astype(np.float32), k_.astype(np.uint8), g_.astype(np.uint8), d_.astype(np.float32), f_.astype(np.uint32), q_.astype(np.uint8))]
v.close()
print('light', round(time.time() - t0, 1)); 
if len(sys.argv) > 3:
    col = {0: (.02, .05, .13), 1: (.03,) * 3, 2: (.6,) * 3, 3: (.6,) * 3, 4: (.006,) * 3, 5: (.018,) * 3, 6: (.005,) * 3, 7: (.45,) * 3, 8: (.35,) * 3, 9: (.012,) * 3, 10: (.25,) * 3, 11: (.02,) * 3, 12: (.3, .29, .27), 13: (.3,) * 3, 14: (.35, .01, .01), 15: (.4,) * 3, 16: (.9,) * 3, 17: (.4, .02, .01), 18: (.3,) * 3, 19: (.1,) * 3, 20: (.01,) * 3, 21: (.06, .055, .05), 22: (.006,) * 3, 24: (.008,) * 3, 25: (.4, .2, .03), 26: (.08, .08, .075)}; Cc = np.array([col.get(i, (1, 0, 1)) for i in range(256)]); f = F[~np.isin(Kd[F[:, 0]], [K['glass'], K['lens'], K['plateF']])]; gl = np.isin(Kd[f[:, 0]], [K[k] for k in ('paint', 'gloss', 'dark', 'chrome', 'frit', 'mirror', 'refl')]) * 1.
    look(V, f, N, Cc[Kd[f[:, 0]]] * (.25 + ao[f].mean(1) * .9)[:, None], VIEWS, sys.argv[3], 960, 540, gloss=gl); print('look', round(time.time() - t0, 1))
