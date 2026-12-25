"""Hats as cloth: the crown of a cap and of a knitted hat are sewn a little too large, pulled on to a head and left to settle (XPBD).
What comes out is how far the cloth stands off the head for every direction, its folds as slopes, and how deep it lies in them.
python drape.py <sheet.png>   writes assets/people2/hat_folds.bin.gz : layers x NV x NA x 4 (slope across, slope up, shade, height in 0.16 mm) + JSON head"""
import sys, json, gzip, struct, numpy as np
from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc
from pathlib import Path
NA, NV = 192, 60; OUT = (256, 80); C = np.array([0, .035, -.085]); TAU = 2*np.pi
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
A = np.arange(NA)/NA*TAU  # 0 forehead, pi/2 left, pi nape
wrap = lambda x: (x+np.pi) % TAU-np.pi
def skull(d): z = np.where(d[..., 2] > 0, .100, .094); return 1/np.sqrt((d[..., 0]/.086)**2+(d[..., 1]/.087)**2+(d[..., 2]/z)**2)
def direc(a, e): return np.stack([np.sin(a)*np.cos(e), np.sin(e), np.cos(a)*np.cos(e)], -1)
def rim(a, f):
    lo, hi = np.full(len(a), -1.), np.full(len(a), 1.4)
    for _ in range(30): m = (lo+hi)/2; d = direc(a, m); p = C+d*skull(d)[:, None]; g = p[:, 1] < f(p); lo = np.where(g, m, lo); hi = np.where(g, hi, m)
    return lo
def noise(rng, s, shape): n = gf(rng.standard_normal(shape), s, mode=('nearest', 'wrap')); return n/n.std()
SEAM = np.abs(wrap(A[:, None]-np.arange(6)*TAU/6)).min(1)  # to the nearest of six seams, one in the middle of the forehead

def drape(kind, seed, secs=1.6, **k):
    rng = np.random.default_rng(seed); cap = kind == 'cap'
    e0 = rim(A, (lambda p: .050+.25*(p[:, 2]-.012)) if cap else (lambda p: .052+.27*(p[:, 2]-.012))); v = np.linspace(0, 1, NV)[:, None]; e = e0+(np.pi/2-e0)*v; e[-1] = np.pi/2-.03
    D = direc(np.broadcast_to(A, e.shape), e); R = skull(D)+.004; front = np.exp(-(wrap(A)/.85)**2); back = .5-.5*np.cos(A)
    if cap: o = .0015+front*(.012*np.sin(np.pi*v**.75)**1.0)+(1-front)*.0055*np.sin(np.pi*v**.8)+.0085*ss(.15, .9, v)
    else: o = .0035+k.get('lift', .012)*ss(.30, .95, v)+back*k.get('sag', .010)*np.sin(np.pi*np.clip((v-.3)/.7, 0, 1))
    P = C+D*(R+o)[..., None]; gap = .0012 if cap else .002
    sv, sh = k.get('slack', (.07, .03)); grow = ss(.10, .35, v)*(1-.5*ss(.85, 1, v)) if cap else ss(.36, .5, v)*(1-.7*ss(.85, 1, v))
    L = lambda a, b: np.linalg.norm(a-b, axis=-1)
    seam = np.exp(-(SEAM*np.maximum(.25, np.cos(e))*.09/.004)**2)
    stiff = .25+.75*front*(1-ss(.35, .75, v)) if cap else np.ones_like(e)*.05
    stiff = np.maximum(stiff, seam*1.0) if cap else stiff
    # constraints: (di, dj, rest length, compliance)
    cons = []; roll = lambda X, j: np.roll(X, -j, 1)
    def add(di, dj, slack, comp):
        a, b = P[:NV-di] if di else P, roll(P, dj)[di:] if di else roll(P, dj); cons.append((di, dj, L(a, b)*(1+slack[:NV-di] if di else 1+slack), comp[:NV-di] if di else comp))
    G = grow*np.ones(NA); tight = .035*seam*grow if cap else 0*G
    pt = 1+.4*noise(rng, (10, 14), G.shape)
    add(1, 0, sv*G*pt-tight, np.full(G.shape, 2e-7)); add(0, 1, sh*G*pt, np.full(G.shape, 2e-7))
    for dj in (1, -1): add(1, dj, (sv+sh)/2*G, np.full(G.shape, 4e-6 if cap else 2e-5))
    bend = k.get('bend', 1.)
    add(3, 0, 0*G, 3e-4/bend/stiff); add(0, 3, 0*G, 3e-4/bend/stiff); add(6, 0, 0*G, 2e-3/bend/stiff); add(0, 6, 0*G, 2e-3/bend/stiff)
    pin = (v < (.11 if cap else .34))*np.ones(NA); X = P.copy(); X += D*(noise(rng, (5, 7), G.shape)*.0012*grow)[..., None]; V = np.zeros_like(X); w = np.where(pin > 0, 0., 1.); area = .00055**1*1.0
    im = w/(.30*2.0e-6)*1e-6  # one corner of cloth weighs about 0.6 mg
    n, dt = int(secs*400), 1/400; pushes = [(rng.uniform(0, TAU), rng.uniform(.35, .85), rng.uniform(.16, .4), rng.uniform(.003, .010)) for _ in range(k.get('push', 7))]
    top0 = X[-1].mean(0); press = np.zeros(NV)
    for q in range(n):
        t = q/n; V[..., 1] -= 9.8*dt*k.get('g', .12); V *= .985
        X0 = X.copy(); X = X+V*dt*w[..., None]
        if t < .5:  # hands: dents pressed in while the hat is put on, then let go
            for a, vv, s, d in pushes: m = np.exp(-(wrap(A-a)*np.cos(e)/s)**2-((v-vv)/(s*.55))**2); r = np.linalg.norm(X-C, axis=-1); lim = R+gap+(o-d*ss(0, .25, t)*2)*1; X -= ((X-C)/r[..., None])*(np.maximum(0, r-np.maximum(lim, R+gap))*m*.2*w)[..., None]
        for di, dj, l0, comp in cons:
            for part in range(2):
                st = max(di, abs(dj)); I = np.arange(NV-di); J = np.arange(NA); mask = ((I//max(di, 1)) % 2 == part)[:, None]*np.ones(NA, bool) if di else np.ones((NV, 1), bool)*(((J//abs(dj)) % 2) == part)
                a = X[:NV-di] if di else X; b = roll(X, dj)[di:] if di else roll(X, dj); wa = im[:NV-di] if di else im; wb = roll(im, dj)[di:] if di else roll(im, dj)
                d = b-a; l = np.linalg.norm(d, axis=-1)+1e-12; lam = (l-l0)/(wa+wb+comp/dt/dt*1e-3+1e-9)*mask*.9; dx = d/l[..., None]*lam[..., None]
                ua = dx*wa[..., None]; ub = dx*wb[..., None]
                if di: X[:NV-di] += ua; X[di:] -= np.roll(ub, dj, 1)
                else: X += ua; X -= np.roll(ub, dj, 1)
        c = X[-1].mean(0); X[-1] = c+(P[-1]-P[-1].mean(0))  # the button
        d = X-C; r = np.linalg.norm(d, axis=-1); d /= r[..., None]; need = skull(d)+.004+gap; X = np.where((r < need)[..., None], C+d*need[..., None], X); V = (X-X0)/dt; V[r < need] *= .6
    # back to a field over directions
    d = X-C; r = np.linalg.norm(d, axis=-1); h = r-skull(d/r[..., None])
    a2 = np.arctan2(d[..., 0], d[..., 2]); el = np.arcsin(np.clip(d[..., 1]/r, -1, 1)); da = wrap(a2-A); vv = (el-e0)/(np.pi/2-e0)
    ii, jj = np.meshgrid(np.arange(NV)*1., np.arange(NA)*1., indexing='ij'); si, sj = ii.copy(), jj.copy()
    for _ in range(12): qi = mc(vv, [si, sj], order=1, mode='grid-wrap')*(NV-1); qj = mc(da, [si, sj], order=1, mode='grid-wrap')*NA/TAU+sj; si = np.clip(si+(ii-qi)*.7, 0, NV-1); dj = (jj-qj); dj[-6:] = 0; sj += dj*.7
    H = mc(h, [si, sj], order=1, mode='grid-wrap'); H[-1] = H[-1].mean(); return gf(H, (1.1, 1.6), mode=('nearest', 'wrap')), e0

def layer(H, e0):
    H = mc(np.pad(H, ((0, 0), (0, 1)), mode='wrap'), np.meshgrid(np.linspace(0, NV-1, OUT[1]), np.arange(OUT[0])/OUT[0]*NA, indexing='ij'), order=1); e0 = np.interp(np.arange(OUT[0])/OUT[0]*NA, np.arange(NA+1), np.append(e0, e0[0]))
    lo = gf(H, (7, 9), mode=('nearest', 'wrap')); v = np.linspace(0, 1, OUT[1])[:, None]; e = e0+(np.pi/2-e0)*v; hi = H-lo
    su = (np.roll(hi, -1, 1)-np.roll(hi, 1, 1))/(2*TAU/OUT[0]*.095*np.maximum(np.cos(e), .12)); sv = np.gradient(hi, axis=0)/((np.pi/2-e0)*.095/(OUT[1]-1)); fade = 1-ss(.93, 1, v); su *= fade
    ao = np.clip(.5+(H-gf(H, (4, 5), mode=('nearest', 'wrap')))/.0035*.5, 0, 1); q = lambda x: np.clip(np.round(x), 0, 255).astype(np.uint8)
    return np.stack([q(128+su*127), q(128+sv*127), q(ao*255), q(H*6250)], -1), lo

if __name__ == '__main__':
    only = [int(x) for x in sys.argv[2:]]
    J = [('cap', 3, dict(slack=(.030, .012), push=6, g=.03, bend=3)), ('cap', 11, dict(slack=(.022, .010), push=4, g=.02, bend=4)), ('cap', 23, dict(slack=(.045, .018), push=8, g=.05, bend=2.5)), ('knit', 5, dict(slack=(.075, .02), push=5, lift=.010, sag=.010, g=.035, bend=6)), ('knit', 8, dict(slack=(.05, .015), push=4, lift=.008, sag=.007, g=.03, bend=6)), ('knit', 15, dict(slack=(.13, .03), push=6, lift=.016, sag=.024, g=.05, bend=5))]
    J = [J[i] for i in only] if only else J; out = []; pic = []
    for kind, seed, k in J:
        H, e0 = drape(kind, seed, **k); T, lo = layer(H, e0); out.append(T); print(kind, seed, 'mm', *(np.percentile(H[8:], [2, 50, 98])*1000).round(1), 'slope', np.abs(T[..., :2].astype(int)-128).max()/127, flush=True)
        n = np.stack([-(T[..., 0]/127.-1), -(T[..., 1]/127.-1), np.ones(T.shape[:2])], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); pic.append(np.hstack([np.clip((n@np.array([.45, .55, .7]))*255, 0, 255), T[..., 3], T[..., 2]])[::-1])
    B = np.stack(out); head = json.dumps(dict(n=len(J), w=OUT[0], h=OUT[1], kinds=[j[0] for j in J])).encode(); head += b' '*(-(len(head)+4) % 4)
    from PIL import Image; Image.fromarray(np.vstack(pic).astype(np.uint8)).resize((OUT[0]*3*2, OUT[1]*len(J)*2)).save(sys.argv[1])
    if only: sys.exit()
    p = Path(__file__).resolve().parents[2]/"assets/people2"; (p/"hat_folds.bin.gz").write_bytes(gzip.compress(struct.pack('<I', len(head))+head+B.tobytes(), 9, mtime=0)); print((p/"hat_folds.bin.gz").stat().st_size)
