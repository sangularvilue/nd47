"""Car bodies as one smooth implicit surface: f(p) < 0 inside. x to the side (even), y up, z forward, metres, wheels on y = 0, origin between the axles.
Flanks, deck, nose, tail and cabin are separate curved surfaces from measured-looking profiles, joined with C2 blends, so highlights run without kinks."""
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline
from scipy.ndimage import gaussian_filter1d

def curve(pts, sig=0.04, step=0.004):
    """smooth curve through (t, value) pairs, straight beyond the ends"""
    p = np.array(sorted(pts), float); a, b = p[0, 0], p[-1, 0]; pc = PchipInterpolator(p[:, 0], p[:, 1]); s0 = (p[1, 1] - p[0, 1]) / (p[1, 0] - p[0, 0]); s1 = (p[-1, 1] - p[-2, 1]) / (p[-1, 0] - p[-2, 0])
    t = np.arange(a - 6 * sig - step, b + 6 * sig + step, step); v = np.where(t < a, p[0, 1] + (t - a) * s0, np.where(t > b, p[-1, 1] + (t - b) * s1, pc(np.clip(t, a, b))))
    v = gaussian_filter1d(v, sig / step, mode='nearest'); k = max(1, int(sig / step / 3)); cs = CubicSpline(t[::k], v[::k]); lo, hi = t[::k][0], t[::k][-1]; g = cs.derivative(); vl, vh, gl, gh = cs(lo), cs(hi), g(lo), g(hi)
    return lambda q: np.where(q < lo, vl + (q - lo) * gl, np.where(q > hi, vh + (q - hi) * gh, cs(np.clip(q, lo, hi))))
def smax(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.maximum(a, b) + h * h * h * k / 6
def smin(a, b, k): return -smax(-a, -b, k)
def step(a, b, t): t = np.clip((t - a) / (b - a), 0, 1); return t * t * t * (t * (6 * t - 15) + 10)
def pos(t, k=.006): return smax(t, 0 * t, k)
def bump(t, w): return np.exp(-(t / w) ** 2)

class Car:
    """what all bodies share; a type (kinds.py) gives the curves, the numbers and the lines drawn on it"""
    lo = .235; floor = .215; flare = .021; foldk = 1.; midtop = 1.2; bev = (.8, .88); nk = (.070, .105); tk = (.050, .085); domex = (.43, .075, 2.2, .085); crown = (.010, .026)
    hb = 1.05; tum = (.17, .24); wk, bk = .54, .86; wx, bx_ = (.15, .05), (.06, .05); rc = .050; over = .30; cb = .9; rdeck = None; rcrown = (.014, .024); spoiler = True; k2 = 0.; sz = (-2.245, -1.8); boxz = (-2.36, -1.22, -2.1, -2.0); boxy = (.69, 1.60, 1.56); rwy = 1.165
    def warp(s, zz, yy, k):
        """new proportions: lengths and heights follow the given pairs (old, new), widths are scaled by k"""
        from shapely.ops import transform
        def both(p): f = curve(p, .10); t = np.arange(-4, 4, .002); v = np.maximum.accumulate(f(t)) + t * 1e-9; return (lambda q: np.interp(q, t, v)), (lambda q: np.interp(q, v, t))
        Z, Zi = both(zz); Y, Yi = both(yy); fl = lambda f, v: tuple(float(f(a)) for a in v); old = {n: getattr(s, n) for n in 'belt fold plan deck nose tail gx roof rearg wind sec'.split()}
        for n in ('belt', 'fold', 'deck', 'roof'): setattr(s, n, lambda q, g=old[n]: Y(g(Zi(q))))
        for n in ('nose', 'wind'): setattr(s, n, lambda q, g=old[n]: Z(g(Yi(q))))
        for n in ('tail', 'rearg'): setattr(s, n, lambda q, g=old[n]: -Z(-g(Yi(q))))
        for n in ('plan', 'gx'): setattr(s, n, lambda q, g=old[n]: k * g(Zi(q)))
        s.sec = lambda t, g=old['sec']: k * g(t); zy, xy, xz = (lambda a, b: (Z(np.array(a)), Y(np.array(b)))), (lambda a, b: (np.array(a) * k, Y(np.array(b)))), (lambda a, b: (np.array(a) * k, Z(np.array(b)))); T = lambda f, p: transform(f, p.segmentize(.02))
        for f, ns in ((zy, 'fdoor rdoor surround flap bumperF bumperR'), (xy, 'frit screen lampF grille intake vent gate rglass rpane lampR bay skF skR reflR'), (xz, 'hood cowl')):
            for n in ns.split(): p = getattr(s, n); setattr(s, n, p and T(f, p))
        s.panes = [T(zy, p) for p in s.panes]; far = dict(s.far); g = s.grid; h = float(Y(s.size[1])); s.sz = fl(Z, s.sz); s.boxz = fl(Z, s.boxz); s.boxy = fl(Y, s.boxy)
        s.size = [s.size[0] * k, h, float(Z(s.size[3] + s.size[2]) - Z(s.size[3])), float(Z(s.size[3]))]; s.grid = (g[0] * k + .02, float(Y(g[1])) - .03, h + .05, float(Z(g[3])) - .03, float(Z(g[4])) + .03); s.track = s.track * k
        for n in ('zF', 'dF', 'dFS', 'dRS', 'dR', 'gatez', 'fin'): setattr(s, n, float(Z(getattr(s, n))))
        for n in ('yW', 'gatey', 'yf', 'load', 'lo', 'floor', 'midtop', 'hb', 'cb'): setattr(s, n, float(Y(getattr(s, n))))
        s.zR = -float(Z(-s.zR)); s.dRG = (-9, float(Z(s.dRG[1]))); s.dT = (*fl(Z, s.dT[:2]), float(Y(s.dT[2]))); s.zi = fl(Z, s.zi); s.wiper = float(Y(1.128) - 1.128); s.cshift = float(Z(1.1) - 1.1); s.dash = (float(Y(1.0)) - 1.0, float(Z(.83)) - .83); s.seats = (float(Y(.585)) - .585, float(Z(.10)) - .10); s.rear = (float(Y(.60)) - .60, float(Z(-.80)) + .80); s.rwy = float(Y(s.rwy))
        m = s.mirror; s.mirror = (m[0] * k, float(Y(m[1])), float(Z(m[2]))); s.handles = tuple((float(Z(a)), float(Y(b))) for a, b in s.handles); s.hinge = (float(Y(s.hinge[0])), float(Z(s.hinge[1]))); s.rails = s.rails and (*fl(Z, s.rails[:2]), s.rails[2] * k)
        for n in ('rows', 'yb', 'ye', 'clad', 'split'): v = far[n]; far[n] = [float(Y(q)) for q in v] if isinstance(v, list) else float(Y(v))
        for n in ('zs', 'zC', 'zB', 'roof'): far[n] = [float(Z(q)) for q in far[n]]
        far['xe'] *= k; far['apex'] = (float(Y(far['apex'][0])), float(Z(far['apex'][1])))
        for n in ('wy', 'gy', 'hy'): far[n] = (far[n][0] * k, *fl(Y, far[n][1:]))
        for n in ('front', 'back'): c, r, t = far[n]; far[n] = ([q * k for q in c], [float(Y(q)) for q in r], t)
        s.far = far
    def arches(s, y, z): return [np.hypot(y - s.R, z - a) for a in s.axle]
    def side(s, y, z):
        lo, hi = s.lo, s.belt(z); t = (y - lo) / (hi - lo); w = s.sec(t) + s.plan(z)
        for r in s.arches(y, z): w = w + s.flare * bump(np.maximum(r - s.arch, 0), .095) * step(1.12, .85, t)
        q = s.fold(z) - y; e = s.axle[0] - .57; w = w + s.foldk * (.17 * pos(q) - .33 * pos(q - .075, .03)) * step(-e - .45, -e, z) * step(e + .45, e, z)
        if s.k2: q = s.fold2(z) - y; w = w + s.k2 * (pos(q, .012) - pos(q - .10, .04)) # a second, fine line under the glass or along the bed
        return w
    def top(s, x, z):
        d = s.domex; f = s.deck(z) - s.crown[0] * (x / .75) ** 2 - s.crown[1] * (x / .80) ** 8 - d[3] * pos(x - d[0] - d[1] * (d[2] - z), .010) * step(.8, 1.1, z) # flat bonnet, a fold each side running in toward the grille
        f = np.where(z > .2, f, s.midtop); return f if s.rdeck is None else np.where(z < -1.0, s.rdeck(z) - s.rcrown[0] * (x / .75) ** 2 - s.rcrown[1] * (x / .80) ** 8, f)
    def tub(s, x, y, z):
        a, b = s.bev; nose = z - s.nose(y) + s.nk[0] * (x / a) ** 2 + s.nk[1] * (x / b) ** 6; tail = -z - s.tail(y) + s.tk[0] * (x / a) ** 2 + s.tk[1] * (x / b) ** 6
        f = smax(x - s.side(y, z), nose, .15); f = smax(f, tail, .125); f = smax(f, y - s.top(x, z), .05); return smax(f, s.floor - y, .03)
    def cabin(s, x, y, z):
        h = y - s.hb; g = x - s.gx(z) + s.tum[0] * h + s.tum[1] * h * h; t = y - s.roof(z) + s.rc * (x / .62) ** 2; w = (z - s.wind(y) + s.wx[0] * (x / .72) ** 2 + s.wx[1] * (x / .72) ** 4) * s.wk; b = (-z - s.rearg(y) + s.bx_[0] * (x / .7) ** 2 + s.bx_[1] * (x / .7) ** 4) * s.bk
        f = smax(g, w, .13); f = smax(f, b, .12); f = smax(f, smax(t, (b - s.over), .05) if s.over else t, .145); return smax(f, s.cb - y, .05)
    def body(s, x, y, z):
        x = np.abs(x); f = smin(s.tub(x, y, z), s.cabin(x, y, z), .035)
        if not s.spoiler: return f
        rz = s.roof(z); sp = smax(smax(np.abs(y - rz + .052 + .05 * (x / .62) ** 2) - .020, x - .60, .03), smax(-z + s.sz[0] + .07 * (x / .6) ** 2, z - s.sz[1], .02), .03); return smin(f, sp, .06) # over the rear glass
    def wells(s, f, x, y, z):
        for r in s.arches(y, z): f = smax(f, -np.maximum(r - s.arch, .52 - np.abs(x)), .012)
        return f
    def f(s, x, y, z): return s.wells(s.body(x, y, z), x, y, z)
    def pieces(s): return [s.f]
def grad(f, p, e=1.5e-3):
    g = np.stack([f(*(p + d).T) - f(*(p - d).T) for d in np.eye(3) * e], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9), np.linalg.norm(g, axis=1) / (2 * e)
def project(f, p, n=4):
    for _ in range(n): g, m = grad(f, p); d = f(*p.T) / np.maximum(m, .3); p = p - g * np.clip(d, -.02, .02)[:, None]
    return p
