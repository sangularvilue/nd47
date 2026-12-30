# python make.py <name> ... : sculpt statues into $WORK/<name>.npz (pack.py and pack.mjs then simplify and compress them).
# FAST=1 gives a rough preview (cloth figures only). Needs numpy, scipy, scikit-image, Pillow; AVATARS = folder of the Rocketbox .glb files. The jackets and pullovers are cut in tailor.py: 1 minute, 1.4 GB each. All figures are original interpretations: published descriptions give the pose and dress, nothing is scanned.
import sys, os, numpy as np
import body, sculpt as K
from body import unit, axis_rot
from figure import Figure, sphere, clayshots
from tailor import Tailor, sst
WORK = os.environ.get('WORK', '/tmp/statues'); X_ = np.array([1.0, 0, 0]); Y_ = np.array([0, 1.0, 0]); Z_ = np.array([0, 0, 1.0])
SIDES = (('L', 1), ('R', -1))
def arm(a, q, up, fore, hand=None, palm=None, curl=0.35, thumb=0.0):
    a.aim(f'{q} UpperArm', f'{q} Forearm', up); a.aim(f'{q} Forearm', f'{q} Hand', fore); a.palm(q, hand if hand is not None else fore, palm if palm is not None else [-1 if q == 'L' else 1, 0, 0]); a.curl(q, curl, thumb=thumb)
def head(a, nod=0, turn=0, tilt=0):
    a.turn('Neck', axis_rot(Y_, turn * 0.4) @ axis_rot(X_, nod * 0.4)); a.turn('Head', axis_rot(Y_, turn * 0.6) @ axis_rot(X_, nod * 0.6) @ axis_rot(Z_, tilt))
def leg(a, q, thigh, calf):
    f = a.pos(f'{q} Toe0') - a.pos(f'{q} Foot'); a.aim(f'{q} Thigh', f'{q} Calf', thigh); a.aim(f'{q} Calf', f'{q} Foot', calf); a.aim(f'{q} Foot', f'{q} Toe0', f)
def contrapposto(a, side='L', k=1.0):  # weight on one leg: free knee forward, hips and shoulders counter-tilted
    m = 1 if side == 'L' else -1; leg(a, side, [m * (0.05 + 0.03 * k), -1, 0.24 * k], [m * 0.05, -1, -0.16 * k]); a.turn('Spine1', axis_rot(Z_, m * 0.035 * k)); a.turn('Neck', axis_rot(Z_, -m * 0.03 * k))
def hipcirc(h=1.02): return ((0, 0.46), (0.13, 1.25), (0.42, 1.22), (0.62, h + 0.06), (1, h))

def sacred_heart():
    def pose(a):
        contrapposto(a, 'R', 0.8); head(a, -0.14)
        for q, m in SIDES: arm(a, q, [m * 0.95, 0.12, 0.2], [m * 0.88, 0.34, 0.34], [m * 0.86, 0.3, 0.42], [m * -0.1, 0.35, 0.95], [0.1, 0.18, 0.26, 0.34])
    f = Figure('Male_Adult_02', pose, lo=(-1.0, -0.02, -0.5), hi=(1.0, 2.05, 0.6)); tr, wh = f.collider(f.trunk), f.collider(f.whole)
    robe = f.robe(tr, neck=(1.525, 0.072, 0.075), circ=((0, 0.5), (0.13, 1.3), (0.4, 1.55), (1, 2.6)), length=1.62, belt=(1.08, 0.03, 0.006))
    f.cloth(robe, *[f.sleeve(wh, q, [(0, 0.07), (0.4, 0.075), (1, 0.105)], length_k=1.16, inset=0.05, cuff=1.0) for q in 'LR']); f.bare(); f.cords(1.07)
    f.cloth(f.cape(f.clay_collider(), 1.60, 1.2, -104, 104, r0=0.095, c=(0, 0, -0.01), shape=lambda A: 1.24 - 0.72 * (np.abs(A) / 104) ** 1.6), t=0.005); f.hair(length=0.30); f.beard(length=0.075); return f

def mary():
    def pose(a):
        contrapposto(a, 'L', 0.8); head(a, 0.12)
        for q, m in SIDES: arm(a, q, [m * 0.42, -0.88, 0.12], [m * 0.6, -0.5, 0.6], [m * 0.62, -0.5, 0.62], [m * 0.1, 0.55, 0.85], [0.1, 0.16, 0.24, 0.3])
    f = Figure('Female_Adult_01', pose, lo=(-0.85, -0.02, -0.5), hi=(0.85, 1.95, 0.65)); tr, wh = f.collider(f.trunk), f.collider(f.whole)
    robe = f.robe(tr, neck=(1.43, 0.075, 0.07), circ=((0, 0.75), (0.13, 1.35), (0.4, 1.6), (1, 2.7)), length=1.55, belt=(1.12, 0.03, 0.005))
    f.cloth(robe, *[f.sleeve(wh, q, [(0, 0.06), (0.4, 0.062), (1, 0.075)], length_k=1.16, inset=0.055, cuff=1.0) for q in 'LR']); f.bare(); a = np.linspace(0, 6.283, 300); f.clay.balls(f.ring(1.12, a, 0.002), np.full(300, 0.009), 0.004)
    f.cloth(f.cape(f.clay_collider(), 1.49, 1.2, -118, 118, r0=0.115, c=(0, 0, -0.025), shape=lambda A: 1.18 - 0.3 * (np.abs(A) / 118) ** 2), t=0.005); f.hair(length=0.24, wave=0.02, seed=4); return f

def sorin():
    def pose(a):
        contrapposto(a, 'R', 0.6); head(a, 0.05)
        arm(a, 'L', [0.3, -0.93, 0.16], [-0.62, 0.02, 0.72], [-0.85, 0.0, 0.5], [-0.3, 0.9, -0.2], 0.35, 0.3); arm(a, 'R', [-0.32, -0.93, 0.18], [0.68, -0.1, 0.7], [0.92, -0.12, 0.3], [0, -0.35, -1], 0.6, 0.3)
    f = Figure('Male_Adult_11', pose, lo=(-0.6, -0.02, -0.45), hi=(0.6, 1.9, 0.6)); tr, wh = f.collider(f.trunk), f.collider(f.whole)
    robe = f.robe(tr, neck=(1.53, 0.066, 0.07), circ=((0, 0.46), (0.13, 1.25), (0.4, 1.3), (1, 2.3)), length=1.61, belt=(1.05, 0.035, 0.006))
    arms = [f.sleeve(wh, q, [(0, 0.068), (0.4, 0.074), (1, 0.066)], length_k=1.18, inset=0.055, cuff=0.9) for q in 'LR']; f.cloth(robe); f.cords(1.06, length=0.62); f.cloth(*arms); f.bare(); Tailor.carve(f, brow=1.3, nose=1.1, lines=1.0); f.seam([(0, 1.5), (0.002, 0.8), (0.0, 0.05)], 0.0035); f.buttons(0.014, np.arange(0.28, 1.0, 0.075))
    f.cloth(f.cape(f.clay_collider(), 1.565, 0.42, -168, 168, r0=0.078, c=(0, 0, 0.005), nr=16, na=64, levels=((0, 90, 20), (1, 50, 18), (2, 25, 12))), t=0.005)
    h = f.av.pos('L Hand') + unit(f.av.pos('L Finger2') - f.av.pos('L Hand')) * 0.08; R = np.stack([unit([0.85, 0, -0.5]), unit([0.45, 0.45, 0.77]), unit(np.cross(unit([0.85, 0, -0.5]), unit([0.45, 0.45, 0.77])))], 1); f.clay.shape(K.rbox(h + [0, 0.045, 0.02], [0.075, 0.105, 0.016], R), h - 0.2, h + 0.25, 0.002)
    f.shorthair(length=0.075, r=0.007, wave=0.008, seed=8); f.beard(n=170, length=0.21, r=0.0075, wave=0.013, wide=1.1); return f

def coat(f, tr, wh, length=0.98, hem=1.45, waist=(1.08, 0.05, 0.012), sleeve=(0.066, 0.068, 0.05), neck=1.53, lapels=True, tie=True, k=1.15, bottom=0.0):
    robe = f.robe(tr, neck=(neck, 0.068, 0.072), circ=((0, 0.46), (0.13 * 1.5 / length, 1.22), (0.55, 1.16), (1, hem)), length=length, belt=waist); f.cloth(robe, *[f.sleeve(wh, q, [(0, sleeve[0]), (0.5, sleeve[1]), (1, sleeve[2])], length_k=k, inset=0.05, cuff=3.2) for q in 'LR'], t=0.005); f.bare(keep=None)
    y1 = 1.53 - length; f.seam([(0.0, 1.18), (0.01, 0.95), (0.014, y1 + 0.02)], 0.0045)
    if lapels:
        for m in (1, -1): f.strip([(m * 0.062, 1.5), (m * 0.075, 1.36), (m * 0.012, 1.17)], 0.05, 0.0045, 0.005, w1=0.022); f.strip([(m * 0.05, 1.52), (m * 0.085, 1.44), (m * 0.098, 1.4)], 0.04, 0.005, 0.007, w1=0.05)
        f.buttons(0.018, [1.12, 1.02])
    if tie: f.strip([(0, 1.49), (0.0, 1.35), (0.0, 1.2)], 0.03, 0.005, 0.003, w1=0.05)

def legs(f, wh, r=((0, 0.092), (0.5, 0.074), (1, 0.08)), end=0.06, k=1.08):
    for q, m in SIDES:
        h, kn, an = f.av.pos(f'{q} Thigh'), f.av.pos(f'{q} Calf'), f.av.pos(f'{q} Foot'); p = [h + [0, -0.02, 0], (h + kn) / 2, kn, (kn + an) / 2, an + [0, end - 0.04, 0]] if end < 0.3 else [h + [0, -0.02, 0], (h + kn) / 2, kn, kn * 0.75 + an * 0.25]; G = K.tube(wh, p, r, k, belt=None); f.cloth(G, t=0.0045); f.log(f'leg {q}')

def corby():
    def pose(a):
        contrapposto(a, 'L', 1.0); head(a, -0.06, -0.12); arm(a, 'R', [-0.62, 0.72, 0.3], [-0.12, 0.97, 0.22], [0.02, 0.98, 0.2], [0.15, -0.1, 1], [0.05, 0.08, 0.25, 0.4]); arm(a, 'L', [0.42, -0.88, 0.05], [-0.5, 0.45, 0.72], [-0.86, 0.36, 0.3], [-0.2, 0, -1], 0.22)
    f = pullover('Male_Adult_08', pose, 'L', 51, h=0.0031, skirt=0.50, long=0.05, rib=False, neck=[(0.0045, 1.502 + 0.0065 * k, 0.005) for k in range(5)]); hung(f, 51, 0.045); f.edge(1.5)
    for y in np.arange(0.92, 1.46, 0.07): f.button(0.012, y, 0.0075)
    f.face(brow=1.3, nose=1.1, lines=1.0, cheek=1.1); f.hair(line=0.16, part=0.03, h=0.0038, wave=1.4); f.write()
    for m in (1, -1): f.strip([(m * 0.058, 1.505), (m * 0.085, 1.4), (m * 0.07, 1.0), (m * 0.085, 0.62)], 0.075, 0.004, 0.006, w1=0.105)
    for m in (1, -1):
        for a, b in (((0, 0.03), (0, -0.03)), ((-0.022, 0.008), (0.022, 0.008))): f.seam([(m * 0.083 + a[0], 0.70 + a[1]), (m * 0.083 + b[0], 0.70 + b[1])], 0.005, sub=False, lift=0.001)
    f.beard(n=150, length=0.12, r=0.007, wave=0.01, wide=1.1); return f

def moses():
    def pose(a):
        leg(a, 'L', [0.12, -0.72, 0.68], [0.06, -0.97, -0.12]); leg(a, 'R', [-0.1, -1, -0.12], [-0.05, -1, -0.12]); a.turn('Spine', axis_rot(X_, -0.06)); head(a, -0.05, 0.2)
        arm(a, 'R', [-0.45, 0.86, 0.2], [-0.04, 0.99, 0.12], [0.02, 1, 0.08], [0.3, 0, 1], [0.0, 1.25, 1.35, 1.35], 0.9); arm(a, 'L', [0.5, -0.84, 0.1], [0.1, -0.05, 0.98], [-0.25, 0.05, 0.95], [-0.3, 1, 0], 0.45, 0.4)
    f = Figure('Male_Adult_03', pose, lo=(-0.75, -0.02, -0.6), hi=(0.8, 2.36, 0.85)); tr, wh = f.collider(f.trunk), f.collider(f.whole)
    robe = f.robe(tr, neck=(1.5, 0.09, 0.085), circ=((0, 0.6), (0.13, 1.45), (0.4, 1.75), (1, 2.9)), length=1.58, belt=(1.02, 0.04, 0.008), friction=0.5)
    f.cloth(robe, f.sleeve(wh, 'L', [(0, 0.075), (0.4, 0.085), (1, 0.11)], length_k=1.12, inset=0.055, cuff=0.9), f.sleeve(wh, 'R', [(0, 0.075), (0.4, 0.09), (1, 0.12)], pts=[f.av.pos('R UpperArm'), (f.av.pos('R UpperArm') + f.av.pos('R Forearm')) / 2, f.av.pos('R Forearm')], length_k=1.4, inset=0.055, cuff=1.4), t=0.0055); f.bare(); Tailor.carve(f, brow=1.4, nose=1.15, lines=1.2); f.cords(1.03, 0.011)
    f.cloth(f.cape(f.clay_collider(), 1.62, 1.1, -112, 100, r0=0.11, c=(0, 0, -0.03)), t=0.006)
    h = f.av.pos('L Finger2'); R = axis_rot(Y_, 0.75) @ axis_rot(X_, -0.18) @ axis_rot(Z_, -0.08)
    for x, d in ((-0.03, 0.016), (0.05, -0.018)): f.tablet(h + [0.02, 0.0, 0.0] + R @ np.array([x, 0.2, d]), (0.125, 0.23, 0.014), R)
    f.hair(length=0.26, wave=0.024, r=0.011, seed=7, spread=0.12); f.beard(n=170, length=0.26, r=0.0095, wave=0.02, wide=1.05, fwd=0.4)
    f.horns()
    c = f.av.pos('L Foot') * [1, 0, 1] + [0.0, 0, 0.05]; fy = f.av.pos('L Foot')[1] - 0.1  # the calf, cast down under his foot
    el = lambda p, r, R=np.eye(3): (lambda X: (np.linalg.norm(((X - (c + p)) @ R) / r, axis=1) - 1) * min(r))
    for p, r, R in (((0.02, fy * 0.5, -0.1), (0.13, fy * 0.52, 0.24), np.eye(3)), ((0.03, fy * 0.6, 0.16), (0.1, fy * 0.42, 0.13), np.eye(3)), ((0.05, fy * 0.42, 0.33), (0.062, 0.068, 0.12), axis_rot(X_, 0.45)), ((0.055, fy * 0.3, 0.42), (0.045, 0.045, 0.05), np.eye(3))): f.clay.shape(el(np.array(p), np.array(r), R), c - 0.6, c + 0.6, 0.03)
    for m in (1, -1): f.clay.shape(el(np.array([0.05 + m * 0.085, fy * 0.6, 0.25]), np.array([0.05, 0.018, 0.026]), axis_rot(Z_, m * -0.4)), c - 0.6, c + 0.6, 0.008); s = np.linspace(0, 1, 16)[:, None]; f.clay.balls(c + [0.05 + m * 0.04, fy * 0.6 + 0.035, 0.27] + np.concatenate([m * 0.06 * np.sin(s * 1.8), 0.075 * s, 0.03 * s], 1), 0.013 * (1 - 0.7 * s[:, 0]), 0.004)
    return f

def suit(name, pose, bounds=((-0.65, -0.02, -0.45), (0.65, 1.95, 0.6)), hat=None, **kw):
    f = Figure(name, pose, lo=bounds[0], hi=bounds[1]); tr, wh = f.collider(f.trunk), f.collider(f.whole); legs(f, wh); coat(f, tr, wh, **kw)
    if hat: f.hat(hat)
    return f

def suited(wear, head_, pose, free, seed, clergy=False, room=0.004, brk=1.262, flaps=(1, -1), **kw):  # jacket and trousers, cut and folded in tailor.py
    f = Tailor(wear, head_, pose, full=room, seed=seed, neck=[(0.0042, 1.504 + 0.0065 * k, 0.005) for k in range(5)] if clergy else (), **kw); g = np.random.default_rng(seed); u = lambda a, b: g.uniform(a, b); b = brk - 0.135
    if wear == 'Business_Male_01':  # the avatar's clip microphone
        a = np.linspace(0, 2 * np.pi, 9)[:-1]; f.plate(np.stack([np.cos(a) * 0.011 - 0.022, np.sin(a) * 0.011 + 1.404], 1), 50, True)
    if clergy: f.plate([(-0.06, 1.50), (0.06, 1.50), (0.056, 1.42), (0.0, brk - 0.005), (-0.056, 1.42)])  # a priest's plain front instead of the tie
    for q in 'LR': f.sleeve(f'a{q}'); f.trouser(f'l{q}', free=q == free)
    for m, k in ((1, 1.0), (-1, 0.75)) if seed % 2 else ((-1, 1.0), (1, 0.75)):  # pulls from the button, from the armpit, over the hip: never the same on both sides
        f.torso([((m * 0.025, b + u(0, 0.01)), (m * u(0.12, 0.16), b + u(0.05, 0.1)), 0.016, 0.0065, m * u(0.005, 0.02)), ((m * 0.03, b - 0.012), (m * u(0.13, 0.17), b - u(0.0, 0.04)), 0.015, 0.006, -m * u(0.004, 0.016)), ((m * 0.178, 1.35), (m * u(0.09, 0.12), u(1.17, 1.24)), 0.016, 0.0075, m * 0.012), ((m * 0.155, 0.96), (m * u(0.11, 0.14), 0.83), 0.015, 0.006, 0.01)], k=k)
        f.torso([((m * 0.175, 1.36), (m * u(0.03, 0.07), u(1.14, 1.2)), 0.018, 0.0085, m * 0.016), ((m * u(-0.02, 0.02), 1.10), (m * 0.16, 1.10 + u(0.02, 0.06)), 0.016, 0.0075, 0.012), ((m * u(-0.03, 0.01), 1.05), (m * 0.16, 1.06), 0.014, 0.0065, -0.012), ((m * 0.06, 1.0), (m * 0.11, 0.83), 0.016, 0.006, 0.01)], -1, k)
    f.jacket(brk, flaps=flaps); return f
def pullover(head_, pose, free, seed, fat=None, room=0.006, skirt=0.86, breeches=False, neck=(), h=0.0027, rib=True, **kw):
    f = Tailor('Male_Adult_02', head_, pose, full=room, seed=seed, h=h, fat=fat, skirt=skirt, neck=neck, **kw); g = np.random.default_rng(seed); u = lambda a, b: g.uniform(a, b)
    for q in 'LR': f.sleeve(f'a{q}', rib=rib, k=1.1); f.trouser(f'l{q}', free=q == free, crease=0 if breeches else 0.0028, breaks=0 if breeches else 1)
    f.plate([(-0.075, 1.50), (0.075, 1.50), (0.05, 1.45), (0.0, 1.415), (-0.05, 1.45)], 50, True)
    for s in (1, -1):
        w = s if seed % 2 else -s  # the side the weight pulls to
        f.torso([((w * 0.178, 1.36), (w * u(0.05, 0.09), u(1.16, 1.24)), 0.018, 0.0085, w * 0.014), ((-w * 0.178, 1.34), (-w * u(0.08, 0.11), u(1.2, 1.26)), 0.016, 0.006, -w * 0.008), ((w * 0.168, 1.15), (-w * u(0.05, 0.09), 1.04), 0.019, 0.0085, -0.02), ((w * 0.165, 1.06), (-w * 0.02, 0.965), 0.017, 0.0085, -0.02), ((-w * 0.165, 1.10), (-w * u(0.03, 0.06), 0.985), 0.016, 0.007, 0.012), ((-w * 0.16, 0.99), (w * 0.03, 0.945), 0.014, 0.006, -0.01)], s)
    return f
def hung(f, seed, x=0.05):  # the long folds of a coat below the waist
    g = np.random.default_rng(seed); u = lambda a, b: g.uniform(a, b)
    for s in (1, -1): f.torso([((v + u(-0.01, 0.01), u(0.86, 1.0)), (v * 1.25 + u(-0.02, 0.02), f.skirt - 0.05), u(0.014, 0.02), u(0.006, 0.010), u(-0.012, 0.012)) for v in (-0.15, -0.095, -x, x, 0.1, 0.155)], s)
def hesburgh():
    def pose(a): contrapposto(a, 'R', 0.9); head(a, 0, 0.25); arm(a, 'L', [0.32, -0.94, 0.1], [0.12, 0.1, 0.98], [0.1, 0.12, 0.98], [-0.5, 0.86, 0], 0.3); arm(a, 'R', [-0.2, -0.97, -0.05], [-0.06, -0.97, 0.22], [0, -1, 0.15], [1, 0, -0.1], 0.45)
    f = suited('Business_Male_01', 'Business_Male_01', pose, 'R', 12, clergy=True); f.face(brow=1.1, lines=1.0, jaw=1.2); f.hair(part=0.034, wave=0.8, h=0.0036); f.write(); return f
def joyce():
    def pose(a): contrapposto(a, 'L', 0.9); head(a, 0, -0.25); arm(a, 'L', [0.2, -0.97, -0.02], [0.05, -0.97, 0.24], [0, -1, 0.15], [-1, 0, -0.1], 0.45); arm(a, 'R', [-0.3, -0.94, 0.08], [0.35, -0.12, 0.92], [0.6, -0.05, 0.8], [0.2, 0.5, -0.8], 0.5, 0.3)
    f = suited('Male_Adult_03', 'Male_Adult_03', pose, 'L', 13, clergy=True); f.face(nose=0.8, lines=0.7, cheek=0.7); f.hair(line=0.162, part=-0.03, h=0.0026, sweep=2.5); f.write(); return f

def rockne():
    def pose(a):
        a.turn('Pelvis', np.eye(3)); head(a, 0.02, 0.1)
        for q, m in SIDES: leg(a, q, [m * 0.13, -1, 0.02], [m * 0.1, -1, -0.02]); arm(a, q, [m * 0.72, -0.66, -0.2], [m * -0.62, -0.55, 0.56], [m * -0.35, -0.72, 0.6], [m * -0.8, 0.1, -0.6], 0.5, 0.3)
    f = pullover('Male_Adult_11', pose, 'L', 3, fat=lambda P: 0.026 * sst(0.80, 0.56, P[:, 1]) * sst(0.40, 0.45, P[:, 1]) * (np.abs(P[:, 0]) < 0.33), breeches=True, neck=[(0.0125, 1.502, 0.008), (0.012, 1.520, 0.007)])
    for q in 'LR': f.gather(f'l{q}', 0.425)
    f.face(brow=1.3, nose=1.25, lines=1.0, jaw=1.2, lip=0.8, muzzle=0.8); f.hair(line=0.15, part=0.0, h=0.0024, crown=0.15, bulk=0.0025); f.write(); return f

def leahy():
    def pose(a): contrapposto(a, 'R', 0.7); head(a, 0.03, 0.12); arm(a, 'L', [0.3, -0.94, 0.08], [-0.7, -0.08, 0.7], [-0.9, -0.1, 0.4], [0, -0.3, -1], 0.5, 0.3); arm(a, 'R', [-0.2, -0.97, 0], [-0.04, -0.97, 0.24], [0, -1, 0.15], [1, 0, -0.1], 0.6)
    f = suited('Business_Male_01', 'Business_Male_01', pose, 'R', 41, skirt=0.44, long=0.035); hung(f, 41); f.face(brow=1.2, nose=1.1, lines=1.0, cheek=1.1); f.hair(part=0.034, h=0.003, cover=0.128); f.write(); f.hat('fedora'); return f
def holtz():
    def pose(a): contrapposto(a, 'L', 0.9); head(a, 0.04, -0.2); arm(a, 'R', [-0.5, -0.4, 0.75], [-0.3, 0.12, 0.95], [-0.28, 0.1, 0.95], [0.6, -0.8, 0], [0.0, 1.1, 1.2, 1.3], 0.8); arm(a, 'L', [0.6, -0.76, -0.2], [-0.55, -0.62, 0.5], [-0.35, -0.7, 0.6], [-0.8, 0.1, -0.6], 0.5, 0.3)
    f = pullover('Male_Adult_08', pose, 'L', 14, h=0.0032, neck=[(0.0075, 1.503, 0.006), (0.0075, 1.514, 0.006), (0.0065, 1.524, 0.005)]); f.edge(1.5, 0.93); f.face(brow=0.8, nose=1.0, lines=1.1, lip=0.7, muzzle=0.6, jaw=0.8, cheek=0.8); f.hair(h=0.0024, cover=0.128); f.write(); f.hat('cap'); return f
def parseghian():
    def pose(a): contrapposto(a, 'R', 0.7); head(a, -0.12, 0.1); arm(a, 'R', [-0.55, 0.78, 0.25], [0.05, 0.98, 0.18], [0.05, 0.98, 0.15], [0.3, 0, 1], 1.45, 1.1); arm(a, 'L', [0.35, -0.92, 0.1], [0.1, -0.3, 0.95], [0, -0.2, 0.98], [-1, 0, 0], 1.0, 0.7)
    f = pullover('Male_Adult_02', pose, 'L', 21, h=0.0029, neck=[(0.0080, 1.503, 0.005), (0.0065, 1.514, 0.003)]); f.face(brow=1.2, lines=0.8, cheek=1.2); f.hair(part=0.03, wave=1.3, h=0.0038); f.write(); return f
def devine():
    def pose(a): contrapposto(a, 'L', 0.8); head(a, 0, 0.15); arm(a, 'L', [0.3, -0.94, 0.05], [-0.45, -0.05, 0.88], [-0.6, 0, 0.8], [-0.3, 0.5, -0.8], 0.55, 0.3); arm(a, 'R', [-0.55, -0.8, -0.2], [0.5, -0.66, 0.52], [0.35, -0.72, 0.6], [0.8, 0.1, -0.6], 0.5, 0.3)
    f = suited('Business_Male_01', 'Male_Adult_05', pose, 'R', 31, flaps=(1,)); f.face(brow=0.9, nose=1.1, lines=0.9, jaw=0.8, lip=0.8, muzzle=0.6); f.hair(line=0.160, part=0.036, h=0.003, sweep=-1.5); f.write(); return f

def robed(name, pose, beard=0.0, hair=0.0, veil=False, mantle=True, bounds=((-0.65, -0.02, -0.5), (0.65, 1.95, 0.65)), length=1.61, neck=1.52, belt=1.06, hem=2.5, face=None, eyes=None, collar=0.08, lie=0.006):  # collar: how high the mantle starts above the neck; lie: how far it keeps from what is under it
    f = Figure(name, pose, lo=bounds[0], hi=bounds[1]); tr, wh = f.collider(f.trunk), f.collider(f.whole); robe = f.robe(tr, neck=(neck, 0.075, 0.075), circ=((0, 0.55), (0.13, 1.3), (0.4, 1.5), (1, hem)), length=length, belt=(belt, 0.035, 0.006)); arms = [f.sleeve(wh, q, [(0, 0.066), (0.4, 0.07), (1, 0.085)], length_k=1.16, inset=0.055, cuff=1.0) for q in 'LR']; f.cloth(robe); f.cords(belt); f.cloth(*arms); f.bare()
    if face: Tailor.carve(f, **face)
    elif eyes: Tailor.sockets(f, *eyes)
    if mantle: f.cloth(f.cape(f.clay_collider(lie), neck + collar, 1.1, -116, 116, r0=0.1, c=(0, 0, -0.01)), t=0.005)
    if hair: f.hair(length=hair, seed=len(name) + int(hair * 100))
    if beard: f.beard(length=beard)
    return f
def st_joseph():
    def pose(a): contrapposto(a, 'L', 0.8); head(a, 0.16, -0.3); arm(a, 'L', [0.3, -0.9, 0.2], [-0.4, 0.1, 0.9], [-0.5, 0.2, 0.85], [-0.8, 0.2, -0.5], 0.4); arm(a, 'R', [-0.3, -0.93, 0.15], [0.2, -0.5, 0.85], [0.2, -0.5, 0.85], [0.6, -0.7, 0], 0.3)
    return robed('Male_Adult_03', pose, beard=0.07, hair=0.2, face=dict(brow=1.1, lines=0.5), length=1.585, collar=0.05, lie=0.014)
def st_mary():
    def pose(a): contrapposto(a, 'R', 0.7); head(a, 0.18, 0.3); arm(a, 'R', [-0.3, -0.9, 0.2], [0.4, 0.15, 0.9], [0.55, 0.3, 0.8], [0.8, 0.2, -0.5], 0.3); arm(a, 'L', [0.3, -0.93, 0.15], [-0.2, -0.45, 0.85], [-0.2, -0.45, 0.85], [-0.6, -0.7, 0], 0.25)
    return robed('Female_Adult_06', pose, length=1.53, neck=1.44, belt=1.1, eyes=(0.95, False, 0.003))
def s_(f, X): return f.HP + X @ f.HR.T
def child():
    def pose(a): contrapposto(a, 'L', 0.6); head(a, -0.05); a.grow('Head', 1.32); [arm(a, q, [m * 0.5, -0.85, 0.15], [m * 0.35, -0.2, 0.9], [m * 0.4, -0.1, 0.9], [m * -0.3, 0.9, 0.2], 0.2) for q, m in SIDES]
    f = robed('Female_Adult_12', pose, mantle=False, bounds=((-0.65, -0.02, -0.45), (0.65, 1.95, 0.65)), length=1.4, neck=1.44, belt=1.05, hem=2.0, eyes=(1.32, False, 0.006)); f.shorthair(length=0.09, r=0.009, wave=0.012, seed=6); return f
def st_edward():
    def pose(a): contrapposto(a, 'R', 0.7); head(a, 0.02, 0.12); arm(a, 'L', [0.35, -0.9, 0.15], [-0.15, 0.12, 0.98], [-0.2, 0.05, 0.98], [-0.1, 1, 0], 0.25); arm(a, 'R', [-0.4, -0.85, 0.3], [0.1, 0.35, 0.92], [0.15, 0.4, 0.9], [0.9, 0, -0.2], 0.9, 0.6)
    f = robed('Male_Adult_08', pose, beard=0.13, hair=0.16, face=dict(brow=1.1, lines=0.8), bounds=((-0.65, -0.02, -0.5), (0.65, 1.98, 0.75))); h = f.av.pos('L Finger2') + [0, 0.02, 0]
    sh = lambda c, r: f.clay.shape(K.rbox(h + np.array(c), r, r=0.002), h - 0.3, h + 0.4, 0.0)
    sh([0, 0.05, 0], [0.05, 0.05, 0.09]); sh([0, 0.1, -0.1], [0.03, 0.1, 0.03])
    for q in np.linspace(0, 1, 9): sh([0, 0.1 + 0.045 * q, 0], [0.052 * (1 - q) + 0.002, 0.004, 0.092]); sh([0, 0.2 + 0.1 * q, -0.1], [0.03 * (1 - q) + 0.002, 0.008, 0.03 * (1 - q) + 0.002])
    a = np.linspace(0, 6.283, 220); r = 0.112; ring = lambda y, k: s_(f, np.stack([np.sin(a) * r * 0.9, np.full(220, f.top - 0.03 + y), np.cos(a) * r * 1.06], 1))
    for y in np.arange(-0.012, 0.03, 0.004): f.clay.balls(ring(y, 0), np.full(220, 0.0065), 0.002)
    pk = np.abs(((a / 6.283 * 8) % 1) - 0.5) * 2
    for t in np.linspace(0, 1, 12): m = pk > t * 0.9; q = ring(0.03 + t * 0.045, 0); f.clay.balls(q[m], np.full(m.sum(), 0.0055), 0.002)
    return f

if __name__ == '__main__':
    os.makedirs(WORK, exist_ok=True)
    for n in sys.argv[1:]:
        print(n, flush=True); f = globals()[n](); V, F, N, ao, cur = f.save(f'{WORK}/{n}.npz'); clayshots(V, N, ao, f'{WORK}/{n}.png', H=2.36, ppm=360, face=f.av.pos('Head') + [0, 0.08, 0])
