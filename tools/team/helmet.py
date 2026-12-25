"""the helmet, on the head of the rest pose: shell with ear holes, jaw flaps, vents and a raised crown, rubber edge, liner, round-bar face mask on clips, chin strap with cup. No mark of any maker."""
import numpy as np
from sd import *; from regions import *
C = np.array([0, 1.630, .012]); A, H, B = .121, .124, .148 # half width, height above the widest line, half length
def body(x, y, z, off=0.):
    """distance to the outer face of the shell, without openings"""
    p = 2.25; dy = y - C[1]; up = np.maximum(dy, 0); dn = np.maximum(-dy, 0); back = step(-(z - C[2]), -.02, .12)
    a = A * (1 - .9 * dn ** 1.6 * (1.1 + .4 * back) * 4) + off; b = B * (1 - dn ** 1.5 * (2.5 + 4.5 * back)) + off; h = H + off; g = ((np.abs(x) / a) ** p + (np.abs(z - C[2]) / b) ** p + (up / h) ** p) ** (1 / p)
    d = (g - 1) * np.sqrt(((x) ** 2 + up ** 2 + (z - C[2]) ** 2)) / np.maximum(g, .3)
    crown = (1 - step(np.abs(x), .040, .052)) * step(up, .035, .075) * (1 - .55 * step(z - C[2], .05, .12)); side = (1 - step(np.abs(dy + .004 - .18 * (z - C[2])), .010, .019)) * step(np.abs(x), .07, .1) * step(-(z - C[2]), -.03, .03)
    return d - .0042 * crown - .0025 * side
PZ = np.array([(.30, 1.688), (.150, 1.688), (.118, 1.684), (.094, 1.668), (.079, 1.640), (.074, 1.612), (.080, 1.588), (.094, 1.568), (.100, 1.548), (.094, 1.532), (.30, 1.44)]) # edge of the face opening seen from the side (z, y)
BZ = np.array([(.30, 1.40), (.104, 1.530), (.090, 1.521), (.070, 1.522), (.048, 1.535), (.030, 1.551), (.0, 1.558), (-.05, 1.549), (-.10, 1.538), (-.30, 1.530), (-.30, 1.30), (.30, 1.30)]) # and below
def poly(z, y, P, r):
    """signed distance to a closed outline, corners rounded"""
    d = np.full(np.shape(z), 1e9); s = np.zeros(np.shape(z), bool)
    for (z0, y0), (z1, y1) in zip(P, np.roll(P, -1, 0)):
        ez, ey = z1 - z0, y1 - y0; t = np.clip(((z - z0) * ez + (y - y0) * ey) / (ez * ez + ey * ey), 0, 1); d = np.minimum(d, np.hypot(z - z0 - ez * t, y - y0 - ey * t)); c = (y0 > y) != (y1 > y); s ^= c & (z < (z1 - z0) * (y - y0) / np.where(y1 == y0, 1e-9, y1 - y0) + z0)
    return np.where(s, -d, d) - r
cv = lambda P: np.concatenate([P[:1], curve(P[1:-1], 60), P[-1:]]); PF = cv(PZ); PB = np.concatenate([curve(BZ[1:10], 60), BZ[10:], BZ[:1]])
def opening(x, y, z): return smin(poly(z, y + .10 * np.abs(x) ** 1.7 * step(y, 1.64, 1.69), PF, 0), poly(z, y, PB, 0), .008)
def holes(x, y, z):
    ear = np.hypot(z - .004, y - 1.612) - .0165; ear = np.where(np.abs(x) > .06, ear, 1.); slot = lambda u, v, l, w: np.hypot(np.maximum(np.abs(u) - l, 0), v) - w; X = np.abs(x)
    v1 = np.where(y > 1.68, slot(z - .045, X - .062, .014, .0045), 1.); v2 = np.where(y > 1.68, slot(z + .030, X - .066, .016, .0045), 1.); v3 = np.where((z < -.07), slot(X - .038, y - 1.690, .012, .0042), 1.); v4 = np.where(z < -.07, slot(X - .036, y - 1.610, .013, .0040), 1.); v5 = np.where(y > 1.68, slot(z - .012, X, .012, .0045), 1.)
    return np.minimum.reduce([ear, v1, v2, v3, v4, v5])
def shell(x, y, z): d = body(x, y, z); return smax(np.maximum(d, -d - .0045), np.maximum(-opening(x, y, z), -holes(x, y, z)), .0025)
def rubber(x, y, z): d = body(x, y, z); return smax(np.abs(d + .0022) - .0042, np.abs(opening(x, y, z) - .0005) - .0032, .003)
def liner(x, y, z): d = body(x, y, z) + .013; q = .0016 * np.cos(z * 150) * np.cos(y * 150); return smax(np.abs(d) - .0065 - q, -opening(x, y, z) + .006, .008)
def ring(deg, y, out=0.): # a place in front of the shell, by angle from straight ahead
    a = np.radians(np.asarray(deg, float)); y = np.broadcast_to(y, a.shape); p = 2.3; s, c = np.sin(a), np.cos(a); r = 1 / ((np.abs(s) / (A + .006 + out * .25)) ** p + (np.abs(c) / (B + .024 + out)) ** p) ** (1 / p); return np.stack([s * r, y, C[2] + c * r], -1)
def brow(deg, y, out=.0055): # on the forehead of the shell
    a = np.radians(deg); d = np.array([np.sin(a), 0, np.cos(a)]); lo, hi = 0., .25
    for _ in range(30): m = (lo + hi) / 2; p = np.array([0, y, C[2]]) + d * m; lo, hi = (m, hi) if body(*p) < 0 else (lo, m)
    return np.array([0, y, C[2]]) + d * (lo + out)
def onshell(z, y, side): # on the outer face, at the side
    lo, hi = 0., .2
    for _ in range(30): m = (lo + hi) / 2; lo, hi = (m, hi) if body(m, y, z) < 0 else (lo, m)
    return np.array([side * lo, y, z])
def helmet():
    M = Mesh(); lo, hi = C - [.135, .125, .165], C + [.135, .140, .170]; M.add(*surf(shell, lo, hi, .0032), SHELL); M.add(*surf(rubber, lo, hi, .0030), RUBBER); M.add(*surf(liner, lo, hi, .0045), LINER)
    bar = lambda P, m=24, r=.0036: M.add(*tube(curve(P, m), r, 8), MASK); hang = lambda s: [onshell(.060, 1.627, s) + [s * .006, 0, 0], onshell(.066, 1.560, s) + [s * .006, 0, 0]]
    L, R = hang(-1), hang(1); a = np.linspace(-58, 58, 9)
    for y, e, o in ((1.603, 0, .012), (1.566, 1, .016)): mid = ring(a, y - .004 * np.cos(np.radians(a)), o); bar(np.concatenate([[L[e]], mid, [R[e]]]), 40)
    a = np.linspace(-50, 50, 9); low = ring(a, 1.526 + .020 * (np.abs(a) / 50) ** 2, .012); bar(np.concatenate([[ring(-58, 1.566, .016)], low, [ring(58, 1.566, .016)]]), 36)
    for s in (-1, 1): # brow loops up to the forehead clips and two uprights by the mouth
        bar([ring(s * 58, 1.603, .012), ring(s * 54, 1.640, .008), ring(s * 45, 1.676, -.006), brow(s * 27, 1.703)], 16); bar([ring(s * 13, 1.602, .013), ring(s * 13, 1.566, .018), ring(s * 13, 1.527, .013)], 8)
        bar([brow(s * 27, 1.703), brow(s * 14, 1.707), brow(0, 1.708)], 8)
        for P, w in (((L if s < 0 else R)[0], (.0035, .0085, .0125)), ((L if s < 0 else R)[1], (.0035, .0080, .0115)), (brow(s * 20, 1.705, .003), (.012, .0085, .0065))): # clips with a screw
            box = lambda x, y, z, P=P, w=w: ((np.abs(x - P[0]) / w[0]) ** 4 + (np.abs(y - P[1]) / w[1]) ** 4 + (np.abs(z - P[2]) / w[2]) ** 4) ** .25 * .005 - .005; M.add(*surf(box, P - .016, P + .016, .0025), RUBBER); d = np.array([s, 0, 0]) if P[2] < .1 else unit(P - C) * [1, 0, 1]; q = P + d * (w[0] if P[2] < .1 else w[2]); M.add(*tube([q - d * .001, q + d * .0018], .0036, 8), CLIP)
    # chin cup and straps
    ch = np.array([0, 1.522, .124]); cup = lambda x, y, z: smax(np.abs(np.sqrt((x / .036) ** 2 + ((y - ch[1]) / .026) ** 2 + ((z - ch[2] + .022) / .030) ** 2) - 1) * .028 - .0028, -(z - ch[2] + .022 - .25 * np.abs(x)), .003); M.add(*surf(cup, ch - [.045, .035, .035], ch + [.045, .035, .018], .0028), STRAP)
    for s in (-1, 1):
        for (z, y), y0 in (((.040, 1.590), .008), ((.022, 1.566), -.008)):
            e = onshell(z, y, s) + [s * .003, 0, 0]; P = curve([ch + [s * .030, y0, -.006], ch + [s * .058, y0 + .010, -.028], onshell(.082, (y + ch[1]) / 2 + .012, s) * [.93, 1, 1], e], 14); o = unit(np.stack([P[:, 0], np.zeros(len(P)), (P[:, 2] - .03) * .8], 1)); M.add(*tube(P, .0075, 8, up=o, flat=.18), STRAP); M.add(*tube([e, e + [s * .004, 0, 0]], .0065, 10), CLIP)
    return M
if __name__ == '__main__':
    import sys, time; sys.path.insert(0, '../cars'); from preview import look; t = time.time(); V, F, N, K = helmet().get(); print('triangles', len(F), time.time() - t); z = np.load('in/body.npz'); b = z['rest'].astype(float); f = z['F'].astype(int); f = f[b[f].min(1)[:, 1] > 1.42]
    P = np.concatenate([V, b]); Fa = np.concatenate([F, f + len(V)]); Na = np.concatenate([N, normals(b, z['F'].astype(int))]); c = np.array([COL[k] for k in K])[F[:, 0]]; c = np.concatenate([c, np.tile(COL[SKIN], (len(f), 1))]); t = (0, 1.61, .02)
    look(P, Fa, Na, c, [((.42, 1.68, .66), t, 32), ((.78, 1.62, .03), t, 32), ((-.45, 1.75, -.62), t, 32), ((0, 1.62, .8), t, 32)], sys.argv[1], 700, 560)
