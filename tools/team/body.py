"""the body: Momentum Human Rig (in/body.npz) in several builds, and its poses by direction of the limbs"""
import numpy as np, os
from sd import unit
Z = np.load(os.path.dirname(os.path.abspath(__file__)) + '/in/body.npz'); BASE = Z['rest'].astype(float); SHAPE = Z['shape'].astype(float); F = Z['F'].astype(int); WI = Z['wi'].astype(int); WW = Z['ww'].astype(float); WW /= WW.sum(1, keepdims=True); J = Z['J'].astype(float); NAMES = [str(x) for x in Z['joints']]; ix = {n: i for i, n in enumerate(NAMES)}
# weight (- lean), chest and shoulders (-), belly; thickness of arms, thighs, calves; neck
BUILDS = dict(line=dict(b=(1.45, -1.7, .5, 0, .8), arm=1.10, leg=1.06, calf=1.05, neck=1.12), back=dict(b=(-.35, -2.3, -.6, -.6, 1.), arm=1.17, leg=1.10, calf=1.06, neck=1.12), catch=dict(b=(-1.0, -2.0, -.5, -.6, .8), arm=1.10, leg=1.03, calf=1.0, neck=1.05), staff=dict(b=(-.25, -1.4, .5, 0, .4), arm=1.03, leg=1., calf=1., neck=1.02), coach=dict(b=(1.05, -1.0, .9, 0, .2), arm=1.02, leg=1., calf=1., neck=1.06))
def weight(f): return (WW * np.isin(WI, [i for i, n in enumerate(NAMES) if f(n)])).sum(1)
def axis_scale(V, a, b, k, w): # thicker round the line a-b
    d = unit(b - a); t = (V - a) @ d; r = V - a - t[:, None] * d; return V + r * ((k - 1) * w)[:, None]
def shape(name):
    B = BUILDS[name]; V = BASE + np.tensordot(np.array(B['b']), SHAPE[:len(B['b'])], 1); V[:, 1] -= 0
    for s in 'lr':
        V = axis_scale(V, J[ix[s + '_uparm']], J[ix[s + '_lowarm']], B['arm'], weight(lambda n: n.startswith(s + '_uparm'))); V = axis_scale(V, J[ix[s + '_lowarm']], J[ix[s + '_wrist']], (B['arm'] + 1) / 2 + .02, weight(lambda n: n.startswith(s + '_lowarm')))
        V = axis_scale(V, J[ix[s + '_upleg']], J[ix[s + '_lowleg']], B['leg'], weight(lambda n: n.startswith(s + '_upleg'))); V = axis_scale(V, J[ix[s + '_lowleg']], J[ix[s + '_foot']], B['calf'], weight(lambda n: n.startswith(s + '_lowleg')))
    V = axis_scale(V, J[ix['c_neck']], J[ix['c_head']], B['neck'], weight(lambda n: n.startswith('c_neck'))); return V
# ---- poses. directions are [outwards, up, forwards]; th thigh, ca calf, ft foot, ua upper arm, fa forearm; pron: the hand turned about the forearm; curl: fingers 0 flat .. 1 fist
def rot(a, t): a = unit(np.asarray(a, float)); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def between(a, b):
    a, b = unit(a), unit(b); c = np.cross(a, b); s = np.linalg.norm(c); return np.eye(3) if s < 1e-8 else rot(c, np.arctan2(s, a @ b))
def basis(d, n): d = unit(d); n = unit(n - d * (n @ d)); return np.stack([d, n, np.cross(d, n)], 1)
def logr(R): t = np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1)); return np.zeros(3) if t < 1e-7 else unit(np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]])) * t
def expr(v): t = np.linalg.norm(v); return np.eye(3) if t < 1e-9 else rot(v, t)
def part(R, k): return expr(logr(R) * k)
def solve(p):
    """world rotation from the rest pose and place of every joint"""
    R = {}; X = np.array([1., 0, 0]); lean = np.radians(p.get('lean', 0)); T = np.radians(p.get('turn', 0)); Y = np.array([0, 1., 0]); base = rot(X, lean * .5); R['root'] = base
    for i, k in enumerate((.1, .3, .65, 1.)): R[f'c_spine{i}'] = rot(Y, T * k) @ rot(X, lean * (.5 + .5 * k))
    ch = R['c_spine3']; look = p.get('head', -.55 * lean); hd = rot(Y, np.radians(p.get('face', 0))) @ rot(X, lean + look); R['c_neck'] = ch @ part(ch.T @ hd, .4); R['c_head'] = hd
    for s, m in (('l', 1), ('r', -1)): # his left is at +x
        q = p[s.upper()]; D = lambda v: unit(np.array([v[0] * m, v[1], v[2]], float)); a = {k: J[ix[f'{s}_{k}']] for k in ('upleg', 'lowleg', 'foot', 'ball', 'uparm', 'lowarm', 'wrist', 'clavicle')}
        for up, low, end, d0, d1, near, hinge in (('upleg', 'lowleg', 'foot', D(q['th']), D(q['ca']), R['root'], X), ('uparm', 'lowarm', 'wrist', D(q['ua']), D(q['fa']), ch, None)):
            r0, r1 = unit(a[low] - a[up]), unit(a[end] - a[low]); n0 = np.cross(r0, r1); n1 = np.cross(d0, d1); bend = np.linalg.norm(n1); sw = near @ between(r0, near.T @ d0)
            if up == 'uparm':
                el = np.clip((np.arcsin(np.clip((near.T @ d0)[1], -1, 1)) + .75) / 2.2, 0, 1); Rc = near @ rot([0, 0, m], .5 * el) @ rot([0, -m, 0], .35 * max(0, (near.T @ d0)[2]) - .1 * (d0[2] < -.3)); R[s + '_clavicle'] = Rc
            if hinge is not None: n0 = X; n1 = near @ X; n1 = n1 - d0 * (n1 @ d0); n2 = np.cross(d0, d1) * 1.; n1 = unit(n1) + unit(n2) * np.clip(bend * 2, 0, 1.5) * np.sign(n2 @ n1) if bend > .05 else n1 # the knee bends about its own axis
            full = sw if hinge is None and bend < .12 else basis(d0, n1) @ basis(r0, n0).T; lo = basis(d1, n1) @ basis(r1, n0).T if hinge is not None or bend >= .12 else between(sw @ r1, d1) @ sw
            tw = sw.T @ full; R[f'{s}_{up}'] = full; [R.__setitem__(f'{s}_{up}_twist{k}_proc', sw @ part(tw, k / 4)) for k in range(5)]; R[f'{s}_{low}'] = lo; pron = np.radians(q.get('pron', 0)) * m if up == 'uparm' else 0.; [R.__setitem__(f'{s}_{low}_twist{k}_proc', rot(d1, pron * k / 4) @ lo) for k in range(1, 5)]
        ha = rot(d1 := D(q['fa']), np.radians(q.get('pron', 0)) * m) @ R[s + '_lowarm']; hw = unit(np.cross(J[ix[s + '_index1']] - a['wrist'], J[ix[s + '_pinky1']] - a['wrist'])) * m; side = unit(J[ix[s + '_index1']] - J[ix[s + '_pinky1']])
        ha = ha @ rot(side, np.radians(q.get('wr', 0)) * m); R[s + '_wrist'] = R[s + '_wrist_twist'] = ha; c = q.get('curl', .35)
        for f in ('pinky', 'ring', 'middle', 'index'):
            for k, g in ((1, 1.25), (2, 1.6), (3, .9)): R[f'{s}_{f}{k}'] = ha @ rot(side, m * c * g * sum(1 for _ in [0]) + 0 if k == 1 else m * c * (1.25 + (1.6 if k > 1 else 0) + (.9 if k > 2 else 0)))
        for k in range(4): R[f'{s}_thumb{k}'] = ha @ rot(unit(J[ix[s + '_middle1']] - a['wrist']), -m * c * .45 * (k > 0)) @ rot(side, m * c * .35 * k)
        f0 = unit((a['ball'] - a['foot']) * [1, 1, 1]); fd = D(q['ft']) if 'ft' in q else None; fo = basis(np.array([0, a['ball'][1] - a['foot'][1], .137]) @ np.eye(3) + 0, X); yaw = np.arctan2(D(q['th'])[0] * .6, 1.) * (D(q['th'])[1] < -.3)
        R[s + '_foot'] = rot(Y, yaw) if fd is None else between(f0, fd); R[s + '_ball'] = R[s + '_foot'] if fd is None or fd[1] > -.5 else R[s + '_foot'] @ rot(X, -.5)
    W = np.tile(np.eye(3), (len(J), 1, 1)); P = np.zeros((len(J), 3)); par = Z['parent'].astype(int)
    for i, n in enumerate(NAMES):
        q = par[i]; W[i] = R[n] if n in R else (W[q] if q >= 0 else np.eye(3)); P[i] = J[i] if q < 0 else P[q] + W[q] @ (J[i] - J[q])
    return W, P - np.einsum('jab,jb->ja', W, J)
def skin(V, wi, ww, W, t): return sum(ww[:, k:k + 1] * (np.einsum('vab,vb->va', W[wi[:, k]], V) + t[wi[:, k]]) for k in range(wi.shape[1]))
S_ = lambda **o: dict(L=o, R=dict(o)); stand = dict(th=[.10, -1, .03], ca=[.05, -1, -.05]); hang = dict(ua=[.28, -1, -.02], fa=[.12, -1, .28], pron=-35)
def run(f, k):
    o = 'R' if f == 'L' else 'L'
    A = {f: dict(th=[.02, -.72, .72], ca=[0, -1, -.62], ft=[0, .05, 1], ua=[.22, -.8, -.72], fa=[.05, -.1, 1], curl=.7, pron=-60), o: dict(th=[.02, -1, -.36], ca=[0, -.72, -.92], ft=[0, -1, .15], ua=[.2, -.9, .42], fa=[-.3, .62, 1], curl=.7, pron=-60), 'lean': 11, 'anchor': 'root', 'turn': -9 if f == 'L' else 9, 'face': 0, 'lift': .035}
    B = {f: dict(th=[.03, -1, .22], ca=[0, -1, -.42], ft=[0, -.12, 1], ua=[.24, -.95, -.2], fa=[-.05, .05, 1], curl=.7, pron=-60), o: dict(th=[.03, -1, .12], ca=[0, -.32, -1], ft=[0, -1, -.35], ua=[.24, -.95, -.1], fa=[-.05, .15, 1], curl=.7, pron=-60), 'lean': 12, 'anchor': 'root', 'turn': 0, 'face': 0, 'lift': 0}
    return A if k == 0 else B
def walk(f, k):
    o = 'R' if f == 'L' else 'L'
    A = {f: dict(th=[.04, -1, .40], ca=[.02, -1, .02], ft=[.05, .22, 1], ua=[.24, -1, -.34], fa=[.08, -1, .06], pron=-35), o: dict(th=[.04, -1, -.24], ca=[.02, -1, -.52], ft=[0, -.62, .9], ua=[.24, -1, .22], fa=[.0, -.85, .62], pron=-35), 'lean': 3, 'anchor': 'root', 'turn': -6 if f == 'L' else 6}
    B = {f: dict(th=[.05, -1, .08], ca=[.02, -1, -.12], ua=[.24, -1, -.06], fa=[.05, -1, .25], pron=-35), o: dict(th=[.04, -1, .24], ca=[.02, -.75, -.66], ft=[0, -.35, 1], ua=[.24, -1, 0.], fa=[.05, -1, .3], pron=-35), 'lean': 3, 'anchor': 'root', 'turn': 0}
    return A if k == 0 else B
wide = dict(th=[.42, -1, .05], ca=[.32, -1, -.05]); akimbo = dict(ua=[.98, -1, -.34], fa=[-.60, -.72, .40], pron=-15, wr=20, curl=.75)
POSES = dict(
    hips=[dict(**S_(**stand, **akimbo)), dict(lean=3, **S_(**stand, **{**akimbo, 'ua': [.94, -1, -.29], 'fa': [-.60, -.76, .44]}))],
    stance=[dict(lean=38, **S_(th=[.35, -.75, .75], ca=[.05, -1, -.45], ua=[.25, -1, .35], fa=[-.1, -.6, .9], pron=-60)), dict(lean=48, **S_(th=[.4, -.45, .9], ca=[.05, -1, -.6], ua=[.25, -.9, .6], fa=[-.1, -.2, 1], pron=-60))],
    jog=[run('L', 0), run('L', 1), run('R', 0), run('R', 1)], walk=[walk('L', 0), walk('L', 1), walk('R', 0), walk('R', 1)],
    throw=[dict(lean=-4, turn=-42, face=0, L=dict(th=[.12, -1, .45], ca=[0, -1, -.05], ua=[.45, -.05, 1], fa=[-.2, .1, 1], curl=.3), R=dict(th=[.15, -1, -.35], ca=[0, -1, -.3], ua=[.95, .12, -.45], fa=[-.12, 1, -.10], pron=20, curl=.5)), dict(lean=14, turn=30, face=0, L=dict(th=[.12, -1, .5], ca=[0, -1, -.1], ua=[.45, -.75, -.4], fa=[0, -.4, 1], curl=.5), R=dict(th=[.12, -1, -.45], ca=[0, -1, -.6], ft=[0, -.9, .7], ua=[.05, -.05, 1], fa=[-.30, -.55, 1], pron=-60, curl=.2))],
    catch=[dict(lean=4, **S_(th=[.15, -1, .2], ca=[0, -1, -.3], ua=[.28, .15, 1], fa=[-.22, .75, 1], curl=.15, pron=40)), dict(lean=10, **S_(th=[.15, -1, .25], ca=[0, -1, -.35], ua=[.38, -1, .1], fa=[-.55, .25, .9], curl=.5, pron=30))],
    film=[dict(lean=5, **S_(th=[.13, -1, .10], ca=[.02, -1, -.10], ua=[.24, -1, -.26], fa=[-.40, .02, 1], curl=1.0, pron=-35))] * 2, # both hands on the bars of a camera's head
    toes=[dict(lean=55, **S_(**wide, ua=[.1, -1, .35], fa=[0, -1, .3])), dict(lean=98, **S_(**wide, ua=[.1, -1, .1], fa=[-.15, -1, .1]))],
    sit=[dict(lean=6, anchor='root', low=1, **S_(th=[.28, .02, 1], ca=[.2, -.06, 1], ft=[.1, 1, .25], ua=[.32, -1, -.55], fa=[.05, -1, -.2], wr=-50, curl=.1)), dict(lean=48, anchor='root', low=1, **S_(th=[.28, .02, 1], ca=[.2, -.06, 1], ft=[.1, 1, .25], ua=[.08, -.45, 1], fa=[.05, -.35, 1], pron=-60))],
    jack=[dict(**S_(**stand, **hang)), dict(lift=.08, **S_(**wide, ua=[.8, 1, 0], fa=[-.25, 1, .05], curl=.15))],
    lunge=[dict(lean=4, L=dict(th=[.08, -.25, 1], ca=[0, -1, -.05], **akimbo), R=dict(th=[.05, -1, -.45], ca=[0, -.35, -1], ft=[0, -1, .1], **akimbo)), dict(lean=2, L=dict(th=[.08, -.7, .8], ca=[0, -1, -.15], **akimbo), R=dict(th=[.05, -1, -.5], ca=[0, -.75, -.7], ft=[0, -1, .3], **akimbo))],
    kick=[dict(lean=10, anchor='l_foot', L=dict(th=[.05, -1, .2], ca=[0, -1, -.2], ua=[1, 0, .3], fa=[.7, .1, .7]), R=dict(th=[.25, -.8, -.6], ca=[.1, -.3, -1], ft=[0, -.8, -.6], ua=[.8, -.6, -.4], fa=[.5, -.6, .3])), dict(lean=-8, anchor='l_foot', L=dict(th=[.05, -1, .05], ca=[0, -1, -.05], ua=[.8, -.4, -.5], fa=[.6, -.3, .2]), R=dict(th=[-.15, .1, 1], ca=[-.1, .35, 1], ft=[0, .6, 1], ua=[.7, -.3, .7], fa=[0, .1, 1]))],
    three=[dict(lean=68, L=dict(th=[.25, -.6, .85], ca=[.05, -1, -.5], ua=[.35, -.9, -.1], fa=[-.1, -.25, 1], pron=-60), R=dict(th=[.25, -.75, .55], ca=[.05, -.9, -.9], ft=[0, -.8, .8], ua=[0, -1, .25], fa=[0, -1, .1], curl=.5)), dict(lean=45, L=dict(th=[.25, -.75, .75], ca=[.05, -1, -.45], ua=[.2, -.3, 1], fa=[-.1, .4, 1], curl=.1, wr=-40), R=dict(th=[.25, -.9, .2], ca=[.05, -.9, -.8], ft=[0, -.8, .8], ua=[.2, -.3, 1], fa=[-.1, .4, 1], curl=.1, wr=-40))])
def blend(a, b, k):
    o = {}
    for q in set(a) | set(b):
        x, y = a.get(q), b.get(q)
        if q in 'LR':
            o[q] = {}
            for w in set(x) | set(y):
                u, v = x.get(w), y.get(w)
                if w in ('th', 'ca', 'ua', 'fa', 'ft'):
                    if u is None or v is None: u, v = [np.array([.05, -.36, .93]) if g is None else g for g in (u, v)]
                    u, v = unit(np.array(u, float)), unit(np.array(v, float)); o[q][w] = expr(logr(between(u, v)) * k) @ u
                else: o[q][w] = (u or 0) * (1 - k) + (v or 0) * k
        elif isinstance(x if x is not None else y, str): o[q] = x or y
        else: o[q] = (x or 0) * (1 - k) + (y or 0) * k
    return o
def keys(name, n):
    """n keys: along the way from A to B, or round the cycle of jog and walk (last = first)"""
    P = POSES[name]; cyc = len(P) == 4; P = P + P[:1] if cyc else P; out = []
    for i in range(n): u = i / (n - 1) * (len(P) - 1); j = min(int(u), len(P) - 2); p = blend(P[j], P[j + 1], u - j); out.append(p)
    return out
def place(p, V, wi, ww):
    """joint transforms with the feet on the ground and the middle at the origin"""
    W, t = solve(p); Q = skin(V, wi, ww, W, t); lo = Q[:, 1].min() if p.get('low') or 'low' in p else Q[:, 1].min(); P = {n: W[ix[n]] @ J[ix[n]] + t[ix[n]] for n in ('root', 'l_foot', 'r_foot')}; a = P[p['anchor']] if 'anchor' in p else (P['l_foot'] + P['r_foot']) / 2; return W, t - np.array([a[0], lo - p.get('lift', 0), a[2]])
if __name__ == '__main__':
    import sys; from PIL import Image, ImageDraw
    def ras(V, yaw, s=180, w=230, h=400, col=(.8, .68, .6)):
        a = np.cos(yaw), np.sin(yaw); T = np.stack([V[:, 0] * a[0] - V[:, 2] * a[1], V[:, 1], V[:, 0] * a[1] + V[:, 2] * a[0]], 1); p = np.stack([w / 2 + T[:, 0] * s, h - 15 - T[:, 1] * s], 1); n = unit(np.cross(T[F[:, 1]] - T[F[:, 0]], T[F[:, 2]] - T[F[:, 0]])); o = np.argsort(T[F].mean(1)[:, 2]); o = o[n[o, 2] > 0]; l = np.clip(n @ np.array([.4, .6, .7]), 0, 1) * .8 + .2; im = Image.new('RGB', (w, h), (225, 228, 232)); d = ImageDraw.Draw(im)
        for e in o: d.polygon([tuple(p[m]) for m in F[e]], fill=tuple(int(255 * c * l[e]) for c in col))
        return im
    R = [ras(shape(b), y) for b in BUILDS for y in (0, 1.2)]; V = shape('back')
    for n in POSES:
        for k in keys(n, 3): W, t = place(k, V, WI, WW); R.append(ras(skin(V, WI, WW, W, t), .7))
    im = Image.new('RGB', (230 * 11, 400 * 4)); [im.paste(r, ((i % 11) * 230, i // 11 * 400)) for i, r in enumerate(R)]; im.save(sys.argv[1], quality=88)
