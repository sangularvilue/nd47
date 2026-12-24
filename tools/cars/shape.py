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

class SUV:
    name = 'suv'; axle = (1.37, -1.37); R = 0.377; arch = 0.414; track = 0.798; H = 1.70
    def __init__(s):
        s.belt = curve([(-2.4, 1.092), (-1.8, 1.085), (-1.2, 1.066), (0, 1.03), (1.0, 1.0), (1.6, .985), (2.3, .95)], .12)
        # door section by height between sill and belt: rocker, light-catching edge, hollow, shoulder, tuck under the glass
        s.sec = curve([(-.08, .862), (0, .872), (.10, .898), (.17, .911), (.23, .909), (.34, .896), (.50, .903), (.68, .917), (.80, .9285), (.856, .9315), (.93, .902), (1.0, .876), (1.1, .836), (1.3, .75)], .006, .002)
        s.fold = curve([(-1.0, .565), (0, .53), (1.0, .495)], .1) # the crease low on the doors, rising to the rear
        s.plan = curve([(-2.5, -.125), (-2.2, -.062), (-1.8, -.026), (-1.3, -.006), (-.6, .003), (0, .003), (.7, -.002), (1.3, -.010), (1.8, -.040), (2.1, -.085), (2.4, -.16)], .10)
        s.deck = curve([(.6, 1.135), (.9, 1.108), (1.1, 1.095), (1.4, 1.075), (1.75, 1.045), (2.0, 1.015), (2.12, .994), (2.22, .966), (2.32, .925)], .04)
        s.nose = curve([(.10, 2.12), (.20, 2.175), (.28, 2.220), (.36, 2.252), (.505, 2.300), (.53, 2.306), (.65, 2.309), (.77, 2.303), (.87, 2.285), (.95, 2.258), (1.1, 2.18)], .009, .003)
        s.tail = curve([(.10, 2.18), (.24, 2.29), (.34, 2.365), (.46, 2.405), (.60, 2.412), (.655, 2.400), (.682, 2.352), (.76, 2.336), (.90, 2.345), (1.0, 2.335), (1.10, 2.295), (1.2, 2.23)], .009, .003)
        s.gx = curve([(-2.5, .70), (-2.1, .775), (-1.6, .826), (-.9, .852), (0, .860), (.6, .845), (1.0, .805), (1.3, .75)], .12)
        s.roof = curve([(-2.5, 1.555), (-2.0, 1.605), (-1.4, 1.652), (-.8, 1.682), (-.3, 1.690), (.2, 1.672), (.6, 1.62), (1.0, 1.54)], .15)
        s.rearg = curve([(.9, 2.40), (1.08, 2.315), (1.25, 2.245), (1.45, 2.145), (1.6, 2.05), (1.75, 1.94)], .05)
        s.wind = curve([(.9, 1.40), (1.05, 1.155), (1.25, .845), (1.45, .515), (1.60, .24), (1.8, -.18)], .06)
    def arches(s, y, z): return [np.hypot(y - s.R, z - a) for a in s.axle]
    def side(s, y, z):
        lo, hi = .235, s.belt(z); t = (y - lo) / (hi - lo); w = s.sec(t) + s.plan(z)
        for r in s.arches(y, z): w = w + .021 * bump(np.maximum(r - s.arch, 0), .095) * step(1.12, .85, t)
        q = s.fold(z) - y; w = w + (.17 * pos(q) - .33 * pos(q - .075, .03)) * step(-1.25, -.8, z) * step(1.25, .8, z); return w
    def top(s, x, z): return s.deck(z) - .010 * (x / .75) ** 2 - .026 * (x / .80) ** 8 - .085 * pos(x - .43 - .075 * (2.2 - z), .010) * step(.8, 1.1, z) # flat bonnet, a fold each side running in toward the grille
    def tub(s, x, y, z):
        nose = z - s.nose(y) + .070 * (x / .8) ** 2 + .105 * (x / .88) ** 6; tail = -z - s.tail(y) + .050 * (x / .8) ** 2 + .085 * (x / .88) ** 6
        f = smax(x - s.side(y, z), nose, .15); f = smax(f, tail, .125); f = smax(f, y - np.where(z > .2, s.top(x, z), 1.2), .05); return smax(f, .215 - y, .03)
    def cabin(s, x, y, z):
        h = y - 1.05; g = x - s.gx(z) + .17 * h + .24 * h * h; t = y - s.roof(z) + .050 * (x / .62) ** 2; w = (z - s.wind(y) + .15 * (x / .72) ** 2 + .05 * (x / .72) ** 4) * .54; b = (-z - s.rearg(y) + .06 * (x / .7) ** 2 + .05 * (x / .7) ** 4) * .86
        f = smax(g, w, .13); f = smax(f, b, .12); f = smax(f, smax(t, (b - .30), .05), .145); return smax(f, .9 - y, .05)
    def body(s, x, y, z):
        x = np.abs(x); f = smin(s.tub(x, y, z), s.cabin(x, y, z), .035)
        # roof spoiler over the rear glass
        rz = s.roof(z); sp = smax(smax(np.abs(y - rz + .052 + .05 * (x / .62) ** 2) - .020, x - .60, .03), smax(-z - 2.245 + .07 * (x / .6) ** 2, z + 1.8, .02), .03); return smin(f, sp, .06)
    def f(s, x, y, z):
        f = s.body(x, y, z); ax = np.abs(x)
        for r in s.arches(y, z): f = smax(f, -np.maximum(r - s.arch, .52 - ax), .012)
        return f
def grad(f, p, e=1.5e-3):
    g = np.stack([f(*(p + d).T) - f(*(p - d).T) for d in np.eye(3) * e], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9), np.linalg.norm(g, axis=1) / (2 * e)
def project(f, p, n=4):
    for _ in range(n): g, m = grad(f, p); d = f(*p.T) / np.maximum(m, .3); p = p - g * np.clip(d, -.02, .02)[:, None]
    return p
