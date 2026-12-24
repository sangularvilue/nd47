"""python build.py OUT.npz [preview.jpg]: one car, all parts, with light reaching every corner baked per vertex"""
import sys, time, numpy as np
from skimage.measure import marching_cubes
from shape import *; from cut import *; from preview import look, scene, VIEWS
K = dict(paint=0, glass=1, plate=2, plateF=3, gap=4, clad=5, gloss=6, chrome=7, rim=8, tyre=9, steel=10, trimIn=11, liner=12, lens=13, red=14, refl=15, drl=16, redIn=17, skid=18, mirror=19, dark=20, seat=21, frit=22, amber=23, under=24, leaf=25)
t0 = time.time(); car = SUV(); h = .010; X = np.arange(-2, 100) * h; Y = np.arange(17, 176) * h; Z = np.arange(-250, 240) * h
vol = np.stack([car.f(X[:, None], Y[None, :], z) for z in Z], 2).astype(np.float32); V, F, _, _ = marching_cubes(vol, 0, spacing=(h,) * 3); del vol; V = V + [X[0], Y[0], Z[0]]; V = project(car.f, V)
c = V[F].mean(1); F = F[c[:, 0] > -h * .6]; V[(V[:, 0] < h * .6), 0] = np.maximum(V[V[:, 0] < h * .6, 0], 0) # half a car, closed exactly on the centre line
u, F = np.unique(F, return_inverse=True); V = V[u]; F = F.reshape(-1, 3); a = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1); F = F[a > 1e-9]
S = Surf(V, F, car.f); q = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
if (q * S.N[F[:, 0]]).sum() < 0: S.F = F[:, ::-1]
print('surface', len(V), len(F), round(time.time() - t0, 1))
# ---- where the lines run. side: (z, y), front and rear: (x, y) or (s, y) with s running round the corner, top: (x, z)
def dom(ok, d): return np.where(ok, d, np.nan)
side = lambda P: (lambda p, n: dom((p[:, 0] > .42) & (np.abs(n[:, 0]) > .22) & (arch(p) > car.arch + .001), sdist(P, p[:, 2], p[:, 1])))
arch = lambda p: np.minimum(*car.arches(p[:, 1], p[:, 2]))
front = lambda P: (lambda p, n: dom((p[:, 2] > 1.95) & (p[:, 1] > .2) & (n[:, 2] > .1), sdist(P, p[:, 0], p[:, 1])))
sF = lambda p: p[:, 0] + np.maximum(0, 2.16 - p[:, 2]) * .9; sR = lambda p: p[:, 0] + np.maximum(0, p[:, 2] + 2.25) * .9
frontS = lambda P: (lambda p, n: dom((p[:, 2] > 1.55) & (p[:, 0] > .25) & (n[:, 1] < .8) & (arch(p) > car.arch + .02), sdist(P, sF(p), p[:, 1])))
rearS = lambda P: (lambda p, n: dom((p[:, 2] < -1.55) & (p[:, 0] > .2) & (n[:, 1] < .8) & (arch(p) > car.arch + .02), sdist(P, sR(p), p[:, 1])))
rear = lambda P: (lambda p, n: dom((p[:, 2] < -1.75) & (n[:, 2] < -.1) & (p[:, 1] > .2), sdist(P, p[:, 0], p[:, 1])))
topd = lambda P: (lambda p, n: dom((p[:, 2] > .85) & (n[:, 1] > .08) & (p[:, 1] > .85) & (p[:, 2] < 2.29), sdist(P, p[:, 0], p[:, 2])))
wind = lambda P: (lambda p, n: dom((p[:, 2] > .02) & (n[:, 2] > .12) & (p[:, 1] > 1.09), sdist(P, p[:, 0], p[:, 1])))
G = {}
fdoor = rounded([(.865, .272), (.87, .5), (.895, .72), (.90, .9), (.875, 1.02), (.80, 1.09), (.20, 1.535), (.03, 1.59), (-.10, 1.605), (-.115, 1.02), (-.11, .6), (-.105, .272)], .03)
rdoor = rounded([(-.110, .272), (-.115, .6), (-.120, 1.02), (-.105, 1.605), (-.70, 1.605), (-1.02, 1.585), (-1.13, 1.50), (-1.25, 1.2), (-1.285, 1.04), (-1.25, .90), (-1.10, .80), (-.925, .62), (-.862, .44), (-.83, .272)], .03)
panes = [rounded([(.70, 1.078), (.13, 1.495), (.01, 1.54), (-.065, 1.552), (-.07, 1.068)], .015), rounded([(-.165, 1.066), (-.158, 1.556), (-.60, 1.562), (-.97, 1.542), (-1.075, 1.45), (-1.195, 1.16), (-1.18, 1.09)], .02), rounded([(-1.285, 1.115), (-1.17, 1.44), (-1.12, 1.532), (-1.45, 1.512), (-1.74, 1.44), (-1.825, 1.36), (-1.752, 1.198), (-1.61, 1.137)], .025)]
surround = rounded([(.735, 1.060), (.13, 1.520), (.01, 1.562), (-.10, 1.575), (-.60, 1.586), (-1.1, 1.572), (-1.45, 1.538), (-1.77, 1.465), (-1.868, 1.37), (-1.80, 1.172), (-1.645, 1.108), (-1.28, 1.074), (-.6, 1.052), (-.07, 1.046), (.72, 1.050)], .022)
hood = rounded([(-.3, 1.165), (.0, 1.165), (.3, 1.138), (.6, 1.045), (.69, 1.0), (.715, 1.3), (.712, 1.6), (.69, 1.9), (.645, 2.085), (.55, 2.145), (.3, 2.188), (0, 2.20), (-.3, 2.20)], .03)
cowl = Polygon([(-.3, 1.169), (0, 1.169), (.3, 1.142), (.6, 1.05), (.71, .995), (.74, .93), (.6, .955), (.3, 1.045), (0, 1.075), (-.3, 1.075)])
frit = rounded([(-.3, 1.118), (.45, 1.122), (.70, 1.14), (.735, 1.17), (.615, 1.545), (.56, 1.585), (.35, 1.60), (-.3, 1.61)], .03); screen = frit.buffer(-.034, 16)
lampF = rounded([(.47, .845), (.50, .888), (.70, .915), (1.05, .945), (1.30, .955), (1.20, .875), (.98, .812), (.62, .800)], .018)
grille = rounded([(-.3, .815), (.36, .815), (.43, .785), (.385, .60), (.32, .565), (-.3, .565)], .025); intake = rounded([(-.3, .475), (.44, .475), (.52, .44), (.49, .365), (-.3, .365)], .02); vent = rounded([(.66, .53), (.83, .62), (.90, .60), (.87, .43), (.72, .415)], .02)
bumperF = Polygon([(1.80, .92), (1.785, .66), (1.60, .15), (2.8, .15), (2.8, .92)]); bumperR = Polygon([(-1.80, .70), (-1.80, .655), (-1.60, .15), (-3, .15), (-3, .70)])
gate = rounded([(-.3, .685), (.58, .685), (.665, .74), (.70, .95), (.715, 1.10), (.60, 1.555), (.52, 1.60), (-.3, 1.62)], .04); rglass = rounded([(-.3, 1.155), (.56, 1.155), (.645, 1.19), (.565, 1.50), (.50, 1.535), (-.3, 1.545)], .03); rpane = rglass.buffer(-.028, 16)
lampR = rounded([(.33, .985), (.37, 1.03), (.70, 1.05), (1.0, 1.062), (1.36, 1.065), (1.28, .955), (1.0, .895), (.72, .905), (.40, .95)], .015); bay = rounded([(-.3, .895), (.215, .895), (.235, .87), (.215, .725), (-.3, .725)], .015)
skF = rounded([(-.3, .318), (.33, .318), (.40, .22), (-.3, .20)], .01); skR = rounded([(-.3, .335), (.36, .335), (.43, .22), (-.3, .20)], .01); reflR = rounded([(.62, .405), (.86, .405), (.86, .435), (.62, .435)], .006)
flap = rounded([(-1.72, .93), (-1.54, .935), (-1.54, 1.045), (-1.72, 1.045)], .03); cups = [Point(0, 0).buffer(1, 48)]
from shapely import affinity as af
cupF, cupR = [af.translate(af.scale(cups[0], .062, .026), z, y) for z, y in ((.005, .905), (-1.02, .925))]
def cladf(p, n): a = smin(np.minimum(*[r - car.arch - .060 for r in car.arches(p[:, 1], p[:, 2])]), p[:, 1] - .335 - .150 * step(-1.85, -2.15, p[:, 2]) - .02 * step(1.9, 2.1, p[:, 2]), .05); return a
W = .0045 # shut line
lines = dict(fdoor=side(fdoor), rdoor=side(rdoor), hood=topd(hood), bumperF=(lambda p, n, g=side(bumperF): dom((p[:, 2] > 1.5) & (p[:, 0] > .55), g(p, n))), bumperR=(lambda p, n, g=side(bumperR): dom((p[:, 2] < -1.5) & (p[:, 0] > .55), g(p, n))), gate=rear(gate), flap=side(flap))
fields = dict(clad=cladf, liner=lambda p, n: arch(p) - car.arch - .004, surround=side(surround), trim=side(surround.buffer(.009, 16)), cowl=topd(cowl), frit=wind(frit), screen=wind(screen), lampF=frontS(lampF), grille=front(grille), gtrim=front(grille.buffer(.016, 16)), intake=front(intake), vent=frontS(vent), rglass=rear(rglass), rpane=rear(rpane), lampR=rearS(lampR), bay=rear(bay), skF=front(skF), skR=rear(skR), reflR=rearS(reflR), cupF=side(cupF), cupR=side(cupR), **{f'pane{i}': side(p) for i, p in enumerate(panes)})
for n, g in lines.items(): [S.cut(g, l) for l in (0., W)]
for n, g in fields.items(): S.cut(g)
S.cut(lambda p, n: p[:, 1] - .236)
C, n = S.centres(); I = {k: np.nan_to_num(g(C, n), nan=9.) for k, g in {**lines, **fields}.items()}; reg = np.zeros(len(C), int)
R = {}; props = {}
def region(name, m, **q): i = len(R); R[name] = i; props[i] = dict(q, k=K[q['k']], wall=K[q.get('wall', q['k'])]); (q.get('back') and props[i].update(back=(q['back'][0], K[q['back'][1]]))); reg[m] = i
region('paint', np.zeros(len(C), bool), k='paint', wall='paint'); region('clad', I['clad'] < 0, k='clad', off=.004)
region('cup', (I['cupF'] < 0) | (I['cupR'] < 0), k='paint', off=-.013)
region('trim', (I['trim'] < 0), k='chrome', off=.0035); region('dlo', (I['surround'] < 0), k='gloss', off=.0005); region('cowl', (I['cowl'] < 0) & (I['hood'] > W), k='gap', off=-.004); region('frit', (I['frit'] < 0), k='frit', off=-.0015); region('screen', (I['screen'] < 0), k='glass', off=-.0015)
region('panes', np.minimum(np.minimum(I['pane0'], I['pane0']), I['pane0']) < 0, k='glass', off=-.0035); region('privacy', np.minimum(I['pane1'], I['pane2']) < 0, k='dark', off=-.0035)
region('gtrim', I['gtrim'] < 0, k='gloss', off=.005); region('grille', I['grille'] < 0, k='gap', off=-.05); region('intake', I['intake'] < 0, k='gap', off=-.06); region('vent', I['vent'] < 0, k='gap', off=-.045)
region('rglass', I['rglass'] < 0, k='frit', off=-.0015); region('rpane', I['rpane'] < 0, k='dark', off=-.0015); region('bay', I['bay'] < 0, k='gloss', off=-.022); region('sk', (I['skF'] < 0) | (I['skR'] < 0), k='skid', off=.007); region('reflR', I['reflR'] < 0, k='redIn', off=.006)
region('lampF', I['lampF'] < 0, k='lens', off=.0, back=(-.06, 'refl'), wall='gap'); region('lampR', I['lampR'] < 0, k='red', off=.0, back=(-.035, 'redIn'), wall='gap')
gap = np.zeros(len(C), bool); solid = (I['surround'] > 0) & (I['frit'] > 0) & (I['rglass'] > 0) & (I['lampF'] > 0)
for k in lines: gap |= (I[k] > 0) & (I[k] < W)
region('gap', (gap & solid & (I['liner'] > 0)) | (gap & ~solid & (I['fdoor'] > 0) & (I['fdoor'] < W) & (np.minimum(I['pane0'], I['pane1']) > .004)), k='gap', off=-.013)
region('liner', I['liner'] < 0, k='under'); region('floor', (C[:, 1] < .236) & (I['liner'] > 0), k='under')
print('cut', len(S.F), round(time.time() - t0, 1), {k: int((reg == i).sum()) for k, i in R.items()})
[q.__setitem__('dark', [R['gap']]) for q in props.values()]; M = Mesh(); panels(M, S, reg, props); half = [M] # everything in M is mirrored
# ---- parts that sit on the surface
def onz(x, y, sgn=1): # front (or rear) skin at x, y
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); lo, hi = np.full(x.shape, .0), np.full(x.shape, 2.6)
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
def width(poly, y): from shapely.geometry import LineString; b = poly.intersection(LineString([(0, y), (2, y)])).bounds; return b[2] if b else 0
nrm = lambda p: grad(car.body, np.asarray(p, float))[0]
for y in np.linspace(.60, .785, 6): x = np.linspace(0, width(grille, y) + .004, 24); P = np.stack([x, np.full(24, y), onz(x, y) - .016], 1); M.add(*sweep(P, .026, .011, n=8), K['gloss']); P[:, 2] += .0125; M.add(*sweep(P, .004, .0065, n=6), K['chrome'])
for x0 in np.arange(.07, .42, .07): y = np.linspace(.57, .81, 6); M.add(*sweep(np.stack([np.full(6, x0), y, onz(x0, y) - .030], 1), .006, .012, up=np.tile([0., 0, 1], (6, 1)), n=6), K['gloss'])
for y in (.395, .42, .445): x = np.linspace(0, width(intake, y) + .004, 20); M.add(*sweep(np.stack([x, np.full(20, y), onz(x, y) - .022], 1), .02, .007, n=6), K['clad'])
def lampAt(x, y, r, depth, kind=K['lens']): # projector: bowl, bezel, lens
    z = float(onz(x, y)) - depth; f = lambda pr, k, n=20: (lambda P, N, F: M.add(P[:, [1, 2, 0]] + [x, y, z], N[:, [1, 2, 0]], F, k))(*lathe(pr, n))
    f([(-.02, r * 1.25), (.004, r * 1.22), (.008, r * 1.15), (.004, r * 1.06), (-.015, r * 1.0)], K['chrome']); t = np.linspace(0, np.pi / 2, 7); f([(-.012 + np.sin(a) * r * .55, max(np.cos(a) * r, 1e-4)) for a in t], K['mirror'])
for x, y, d in ((.575, .846, .042), (.655, .853, .046), (.735, .862, .054)): lampAt(x, y, .024, d)
lampAt(.70, .50, .026, .022)
x = np.linspace(.50, .80, 30); yy = .812 + (x - .5) * .05; M.add(*sweep(np.stack([x, yy, onz(x, yy) - .014], 1), .010, .009, n=6), K['drl'])
t = np.linspace(.50, 1.30, 0) # tail lamp light guides
for dy in (.0, .055): x = np.linspace(.40, .80, 30); yy = .975 + dy + (x - .4) * .02 * (1 if dy else -2.2); M.add(*sweep(np.stack([x, yy, onz(x, yy, -1) + .016], 1), .010, .010, n=6), K['amber'])
# mirrors, handles, rails
mx, my, mz = 1.005, 1.135, .665; P, N, F = rbox((mx, my, mz), (.215, .150, .125), n=9, p=3.2); P[:, 2] = np.where(P[:, 2] < mz - .035, mz - .035, P[:, 2]); P[:, 2] -= (P[:, 0] - mx) * .28; P[:, 1] += (P[:, 0] - mx) * .10; cap = P[F].mean(1)[:, 1] > my - .034; N, F = fixn(P, F, N); M.add(P, N, F[cap], K['paint']); M.add(P, N, F[~cap], K['gloss'])
P, N, F = rbox((mx, my, mz - .037), (.186, .122, .006), n=7, p=3.4); P[:, 2] -= (P[:, 0] - mx) * .28; P[:, 1] += (P[:, 0] - mx) * .10; M.add(P, N, F, K['mirror']); M.add(*sweep([(.86, 1.075, .70), (.90, 1.08, .69), (.95, 1.085, .675), (.985, 1.095, .67)], .075, .030, n=10), K['gloss'])
for z0, y0 in ((.005, .905), (-1.02, .925)): z = np.linspace(-.115, .115, 15); e = np.clip((np.abs(z) - .080) / .035, 0, 1); y = np.full(15, y0); x = onx(y, z0 + z); P = np.stack([x + .021 - .021 * e ** 2, y, z0 + z], 1); M.add(*sweep(P, .024, .013, up=np.tile([1., 0, 0], (15, 1)), n=12, p=3), K['paint'])
z = np.linspace(-1.72, .02, 40); e = np.minimum((z - z[0]) / .13, (z[-1] - z) / .16).clip(0, 1); x = .585 + .015 * np.cos((z + .8) * 1.2); y = ony(x, z) - .012 + .052 * np.sqrt(1 - (1 - e) ** 2); M.add(*sweep(np.stack([x, y, z], 1), .028, .020, n=10), K['chrome'])
# ---- cabin: an inner skin, floor, dash, seats
inn = np.isin(reg, [R[k] for k in ('paint', 'clad', 'trim', 'dlo', 'frit', 'rglass', 'gap', 'cup', 'lampR', 'bay', 'liner')]) & (C[:, 2] < 1.12) & (C[:, 2] > -2.28) & (C[:, 1] > .34) & (C[:, 1] < 1.72); f = S.F[inn][:, ::-1]; u, iv = np.unique(f, return_inverse=True); P = S.V[u] - S.N[u] * .036; iv = iv.reshape(-1, 3); roofy = (P[iv].mean(1)[:, 1] > 1.47); M.add(P, -S.N[u], iv[roofy], K['liner']); M.add(P, -S.N[u], iv[~roofy], K['trimIn'])
M.add([(0, .345, 1.1), (.86, .345, 1.1), (.86, .345, -2.2), (0, .345, -2.2)], [(0, 1, 0)] * 4, [(0, 1, 2), (0, 2, 3)], K['trimIn']); Q = Mesh()
for s in (1, -1):
    for c, sz, rot, p in (((.37, .585, .10), (.50, .17, .54), -.10, 3.5), ((.37, .90, -.20), (.47, .66, .13), -.30, 3.2), ((.37, 1.02, -.24), (.40, .30, .15), -.30, 2.6), ((.37, 1.285, -.315), (.26, .17, .085), -.22, 3)): Q.add(*rbox((c[0] * s, *c[1:]), sz, rot=rot, p=p, n=6), K['seat'])
Q.add(*rbox((0, .60, -.80), (1.32, .17, .52), rot=-.08, p=4), K['seat']); Q.add(*rbox((0, .90, -1.13), (1.32, .58, .14), rot=-.32, p=4), K['seat'])
for x0 in (-.42, 0, .42): Q.add(*rbox((x0, 1.215, -1.235), (.25, .13, .08), rot=-.22, p=3, n=5), K['seat'])
P, N, F = rbox((0, .97, .83), (1.46, .22, .46), p=5, n=9); P[:, 2] -= .10 * (P[:, 0] / .7) ** 2; Q.add(P, N, F, K['trimIn']); Q.add(*rbox((0, .70, .72), (1.40, .42, .2), p=6), K['trimIn']); Q.add(*rbox((0, .62, .25), (.20, .30, .80), p=5), K['trimIn']); Q.add(*rbox((0, 1.115, .60), (.27, .155, .016), p=8, rot=-.1), K['gloss']); Q.add(*rbox((.37, 1.075, .72), (.36, .09, .22), p=3), K['trimIn'])
t = np.linspace(0, 2 * np.pi, 33); ct, st = np.cos(t), np.sin(t); tilt = .42; P = np.stack([.37 + .185 * ct, 1.0 + .185 * st * np.cos(tilt), .50 + .185 * st * np.sin(tilt)], 1); Q.add(*sweep(P, .028, .030, up=np.tile([0, -np.sin(tilt), np.cos(tilt)], (33, 1)), n=8), K['trimIn']); Q.add(*rbox((.37, .99, .505), (.15, .12, .05), rot=-tilt), K['trimIn']); Q.add(*rbox((.37, .995, .50), (.34, .035, .02), rot=-tilt), K['trimIn']); Q.add(*rbox((0, 1.475, .30), (.24, .065, .03), p=3, rot=.2), K['trimIn'])
# ---- one of a kind: wipers, fin, plates, exhaust
for x0, x1, y1 in ((.62, .06, 1.150), (-.04, -.55, 1.150)):
    s = np.linspace(0, 1, 16); x = x0 + (x1 - x0) * s; y = 1.128 + .024 * np.sin(s * np.pi * .5); P = np.stack([x, y, onz(x, y)], 1); N = nrm(P); Q.add(*sweep(P + N * .009, .010, .014, up=N, n=6), K['gap']); x = x0 + .06 + (x1 - x0) * .52 * s; y = 1.100 + .042 * s; P = np.stack([x, y, onz(x, y)], 1); N = nrm(P); Q.add(*sweep(P + N * (.016 + .014 * np.sin(s * np.pi))[:, None], .012, .009, up=N, n=6), K['gap'])
P, N, F = rbox((0, 0, 0), (.055, .075, .17), n=6, p=2.4); y0 = float(ony(0, -1.62)); P[:, 2] -= np.maximum(P[:, 1], 0) * 1.0; P[:, 0] *= np.clip(1 - P[:, 1] * 12, .15, 1); P += [0, y0, -1.62]; N, F = fixn(P, F, N); Q.add(P, N, F, K['gloss'])
s = np.linspace(0, 1, 12); x = .02 + .30 * s; y = 1.178 + .02 * s; P = np.stack([x, y, onz(x, y, -1)], 1); N = nrm(P); Q.add(*sweep(P + N * .012, .012, .013, up=N, n=6), K['gap']); Q.add(*rbox((0, 1.165, float(onz(0, 1.165, -1)) - .006), (.07, .05, .03), p=3), K['gap'])
rl = np.random.default_rng(11)
for i in range(26): # fallen leaves: on the bonnet by the screen, in the cowl, a few on the roof
    a = rl.random() * 6.283; x, z = [(rl.uniform(-.62, .62), rl.uniform(.98, 1.10)), (rl.uniform(-.6, .6), rl.uniform(1.15, 1.9)), (rl.uniform(-.5, .5), rl.uniform(-1.6, .1))][0 if i < 13 else 1 if i < 21 else 2]; L = rl.uniform(.035, .055); t = np.linspace(0, 1, 6); wd = np.array([0, .30, .42, .36, .20, 0]); l = np.r_[np.stack([t - .5, wd], 1), np.stack([t[4:0:-1] - .5, -wd[4:0:-1]], 1)] * L; co, si = np.cos(a), np.sin(a); xz = np.c_[l[:, 0] * co - l[:, 1] * si + x, l[:, 0] * si + l[:, 1] * co + z]; P = np.stack([xz[:, 0], ony(xz[:, 0], xz[:, 1]) + .003 + .30 * np.abs(l[:, 1]) + rl.uniform(0, .25) * np.maximum(l[:, 0], 0), xz[:, 1]], 1); F = np.array([[0, j, j + 1] for j in range(1, 9)]); N, F = fixn(P, F, np.tile([0., 1, 0], (10, 1))); Q.add(P, N, F, K['leaf'])
def plate(y, z, s, k, tilt): w, hh = .1525, .076; Q.add([(-w * s, y - hh, z), (w * s, y - hh, z), (w * s, y + hh, z + tilt), (-w * s, y + hh, z + tilt)], [(0, 0, s)] * 4, [(0, 1, 2), (0, 2, 3)], k)
zr = float(onz(0, .81, -1)); plate(.812, zr + .012, -1, K['plate'], 0.); Q.add(*rbox((0, .812, zr + .0165), (.32, .165, .007), p=9), K['gap']); zf = float(onz(0, .53, 1)); plate(.525, zf + .014, 1, K['plateF'], 0.); Q.add(*rbox((0, .525, zf + .006), (.325, .172, .013), p=9), K['gap'] + 200)
Q.add(*rbox((0, .915, zr - .008), (.46, .022, .02), p=4), K['chrome'])
# ---- a wheel, x outwards
Wm = Mesh(); r = car.R; tp = [(-.112, .236), (-.116, .262), (-.1185, .30), (-.114, .335), (-.104, .352), (-.094, .3595)]
gr = []; [gr.extend([(g - .0065, .3645 - .0 * abs(g)), (g - .0045, .3575), (g + .0045, .3575), (g + .0065, .3645)]) for g in (-.058, -.020, .020, .058)]; full = tp + gr + [(-a, b) for a, b in tp[::-1]]; full.insert(-4, (.1155, .3465)); full = [q for q in full]
Wm.add(*lathe(full, 72), K['tyre']); Wm.add(*lathe([(.112, .238), (.1165, .2365), (.1165, .231), (.108, .2265), (.09, .222), (.02, .212), (-.09, .214), (-.112, .236)][::1], 60), K['rim'])
nr, nt = 44, 60; rr = np.linspace(.020, .2285, nr); th = np.linspace(-np.pi / 5, np.pi / 5, nt); Rg, Tg = np.meshgrid(rr, th, indexing='ij'); lat = np.abs(Rg * np.sin(Tg)); rad = Rg * np.cos(Tg)
def spoke(rad, lat, r): b = np.interp(r, [.05, .12, .222], [.013, .021, .041]); w = np.interp(r, [.05, .13, .222], [.0125, .0095, .0125]); return smin(smin(np.abs(lat - b) - w, r - .060, .02), .2165 - r, .02)
sp = spoke(rad, lat, Rg); dish = .098 - .040 * (1 - np.clip(Rg / .2285, 0, 1) ** 2.2) - .010 * np.exp(-(Rg / .03) ** 2)
P = np.stack([dish, Rg * np.cos(Tg), Rg * np.sin(Tg)], -1).reshape(-1, 3); wf = lambda p, n=None: spoke(np.hypot(p[:, 1], p[:, 2]) * np.cos(np.arctan2(p[:, 2], p[:, 1])), np.abs(p[:, 2]), np.hypot(p[:, 1], p[:, 2])); Sw = Surf(P, grid(nr, nt)); Sw.N, Sw.F = fixn(P, Sw.F, np.tile([1., 0, 0], (len(P), 1)))
Sw.f = None
def cutw(l):
    k = len(Sw.V); Sw.cut(wf, l); Sw.N, Sw.F = fixn(Sw.V, Sw.F, np.tile([1., 0, 0], (len(Sw.V), 1)))
cutw(0.); cutw(-.004); C2 = Sw.V[Sw.F].mean(1); g = wf(C2); D = np.clip(-wf(Sw.V) / .006, 0, 1); Sw.V[:, 0] -= .005 * (1 - D) ** 2; Sw.N, Sw.F = fixn(Sw.V, Sw.F, np.tile([1., 0, 0], (len(Sw.V), 1))); m1 = Mesh(); keep = Sw.F[g < 0]; e = np.concatenate([keep[:, [0, 1]], keep[:, [1, 2]], keep[:, [2, 0]]]); key = e.min(1).astype(np.int64) * len(Sw.V) + e.max(1); _, iv, ct_ = np.unique(key, return_inverse=True, return_counts=True); ed = e[ct_[iv] == 1]; w0 = np.abs(wf(Sw.V)); ed = ed[(w0[ed] < 6e-4).all(1)]
u, iv = np.unique(keep, return_inverse=True); m1.add(Sw.V[u], Sw.N[u], iv.reshape(-1, 3), K['rim']); a, b = ed.T; T = np.cross(Sw.V[b] - Sw.V[a], [1., 0, 0]); T /= np.linalg.norm(T, axis=1, keepdims=True); j = np.arange(len(a)) * 4; Q4 = np.stack([Sw.V[a], Sw.V[b], Sw.V[b] - [.026, 0, 0], Sw.V[a] - [.026, 0, 0]], 1).reshape(-1, 3); m1.add(Q4, np.repeat(T, 4, 0), np.r_[np.stack([j, j + 2, j + 1], 1), np.stack([j, j + 3, j + 2], 1)], K['rim'] + 300)
sector = m1.get()
for i in range(5): a = i * 2 * np.pi / 5; co, si = np.cos(a), np.sin(a); Rm = np.array([[1, 0, 0], [0, co, -si], [0, si, co]]); [Wm.add(sector[0][np.unique(f)] @ Rm.T, sector[1][np.unique(f)] @ Rm.T, np.unique(f, return_inverse=True)[1].reshape(-1, 3), k) for k in (K['rim'], K['rim'] + 300) for f in [sector[3][sector[2][sector[3][:, 0]] == k]]]; a += np.pi / 5; c = (.060, .040 * np.cos(a), .040 * np.sin(a)); Wm.add(*(lambda P, N, F: (P + c, N, F))(*lathe([(-.01, .008), (.004, .008), (.006, .006), (.006, .0005)], 8)), K['steel'])
Wm.add(*lathe([(.050, .024), (.0545, .024), (.057, .021), (.058, .0005)], 24), K['gloss']); Wm.add(*lathe([(-.012, .06), (-.012, .153), (.010, .153), (.012, .150), (.012, .06)], 48), K['steel']); Wm.add(*lathe([(.012, .068), (.035, .06), (.03, .055), (-.02, .001)], 24), K['gap']); Wm.add(*lathe([(-.055, .20), (-.06, .001)], 32), K['under']); Wm.add(*rbox((.0, .095, -.095), (.07, .11, .09), n=5), K['clad'])
WP, WN, WK, WF = Wm.get(); WK = WK % 100 + np.where(WK >= 300, 0, 0)
HP, HN, HK, HF = M.get(); QP, QN, QK, QF = Q.get(); parts = [(HP, HN, HK, HF, 1), (HP, HN, HK, HF, -1), (QP, QN, QK, QF, 1)]
for z in car.axle: parts += [(WP + [.785, car.R - .004, z], WN, WK, WF, 1), (WP + [.785, car.R - .004, z], WN, WK, WF, -1)]
Vs, Ns, Ks, Fs, G_, n0 = [], [], [], [], [], 0
for gi, (P, N, k, F, s) in enumerate(parts): m = np.array([s, 1, 1]); Vs.append(P * m); Ns.append(N * m); Ks.append(k); Fs.append((F if s > 0 else F[:, ::-1]) + n0); G_.append(np.full(len(F), gi)); n0 += len(P)
G_v = np.concatenate([np.full(len(p[0]), i) for i, p in enumerate(parts)]); V, N, Kd, F, G_ = map(np.concatenate, (Vs, Ns, Ks, Fs, G_)); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); raw = Kd; Kd = np.where(raw // 100 == 1, K['redIn'], np.where(raw // 100 == 2, K['plateF'], raw % 100)); print('parts', len(V), len(F), round(time.time() - t0, 1))
# ---- light reaching each corner: 64 rays over the half sphere, open ground counts a little
clear = np.isin(Kd, [K[k] for k in ('glass', 'dark', 'lens', 'red')]); occ = scene(np.r_[V, [(-9, 0, -9), (9, 0, -9), (9, 0, 9), (-9, 0, 9)]], np.r_[F[~clear[F[:, 0]] & (Kd[F[:, 0]] != K['plateF'])], [[len(V), len(V) + 1, len(V) + 2], [len(V), len(V) + 2, len(V) + 3]]])
rng = np.random.default_rng(3); ao = np.zeros(len(V)); skin = np.isin(Kd, [K[k] for k in ('paint', 'clad', 'gloss', 'chrome', 'skid', 'frit')]) & (G_v < 2); o = V + N * np.where(skin, .022, .0025)[:, None]; ng = 64
for i in range(ng):
    z = (i + .5) / ng; ph = i * 2.39996 + rng.random(len(V)) * .6; rr_ = np.sqrt(z); d = np.stack([rr_ * np.cos(ph), rr_ * np.sin(ph), np.full(len(V), np.sqrt(1 - z))], 1); a = np.where(np.abs(N[:, :1]) > .9, [[0., 1, 0]], [[1., 0, 0]]); T = np.cross(a, N); T /= np.linalg.norm(T, axis=1, keepdims=True); B = np.cross(N, T); d = T * d[:, :1] + B * d[:, 1:2] + N * d[:, 2:]
    q = occ.run(o.astype(np.float32), d.astype(np.float32), output=1); hit = q['primID'] >= 0; gd = q['primID'] >= len(F[~clear[F[:, 0]] & (Kd[F[:, 0]] != K['plateF'])]); gp = o + d * np.where(hit, q['tfar'], 0)[:, None]; under = (np.abs(gp[:, 0]) < .95) & (np.abs(gp[:, 2]) < 2.35); ao += np.where(~hit, 1., np.where(gd & ~under, .55, 0.))
ao /= ng; ao[clear] = 1; ao = np.where(np.isin(Kd, [15, 16, 17, 23]), np.maximum(ao, .6), ao); lf = np.where(Kd == K['leaf'])[0]; ao[lf] = np.random.default_rng(5).random(len(lf) // 10 + 1)[np.arange(len(lf)) // 10] # leaves carry a number instead
gx, gz = np.meshgrid(np.linspace(-1.6, 1.6, 64), np.linspace(-3.1, 3.1, 124)); go = np.stack([gx.ravel(), np.full(gx.size, .002), gz.ravel()], 1); ga = np.zeros(gx.size)
for i in range(200): z = (i + .5) / 200; ph = i * 2.39996 + rng.random(gx.size) * .3; d = np.stack([np.sqrt(z) * np.cos(ph), np.full(gx.size, np.sqrt(1 - z)), np.sqrt(z) * np.sin(ph)], 1); ga += occ.run(go.astype(np.float32), d.astype(np.float32)) < 0
from PIL import Image; Image.fromarray(np.clip(ga.reshape(gx.shape) / 200 * 255, 0, 255).astype(np.uint8)).save(sys.argv[1].replace('.npz', '_ground.png'))
v = open(sys.argv[1].replace('.npz', '.raw'), 'wb'); import json; hd = json.dumps(dict(nv=len(V), nf=len(F), ng=len(G_), axle=car.axle, R=car.R, plate=[[.812, .1525, .076], [.525, .1525, .076]])).encode(); v.write(np.uint32(len(hd)).tobytes() + hd); [v.write(a.tobytes()) for a in (V.astype(np.float32), N.astype(np.float32), ao.astype(np.float32), Kd.astype(np.uint8), F.astype(np.uint32), G_.astype(np.uint8))]; v.close()
print('light', round(time.time() - t0, 1)); 
if len(sys.argv) > 2:
    col = {0: (.02, .05, .13), 1: (.03,) * 3, 2: (.6,) * 3, 3: (.6,) * 3, 4: (.006,) * 3, 5: (.018,) * 3, 6: (.005,) * 3, 7: (.45,) * 3, 8: (.35,) * 3, 9: (.012,) * 3, 10: (.25,) * 3, 11: (.02,) * 3, 12: (.3, .29, .27), 13: (.3,) * 3, 14: (.35, .01, .01), 15: (.4,) * 3, 16: (.9,) * 3, 17: (.4, .02, .01), 18: (.3,) * 3, 19: (.1,) * 3, 20: (.01,) * 3, 21: (.06, .055, .05), 22: (.006,) * 3, 24: (.008,) * 3, 25: (.4, .2, .03)}; Cc = np.array([col.get(i, (1, 0, 1)) for i in range(256)]); f = F[~np.isin(Kd[F[:, 0]], [K['glass'], K['lens'], K['plateF']])]; gl = np.isin(Kd[f[:, 0]], [K[k] for k in ('paint', 'gloss', 'dark', 'chrome', 'frit', 'mirror', 'refl')]) * 1.
    look(V, f, N, Cc[Kd[f[:, 0]]] * (.25 + ao[f].mean(1) * .9)[:, None], VIEWS, sys.argv[2], 960, 540, gloss=gl); print('look', round(time.time() - t0, 1))
