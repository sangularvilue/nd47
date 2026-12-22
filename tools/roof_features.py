"""Dormers and chimneys: whatever the lidar shows standing on the roofs that fit_roofs.py fitted.

features(b, q) with q = non-ground returns [x, y, height above b['g']] near the building gives rows
  [1, wing, along, across, width, top]          dormer; `across` is its front face, signed from the ridge
  [2, wing, along, across, size, size, top]     chimney
"""
import math
import numpy as np
from scipy import ndimage

def pip(x,y,r):
  c=np.zeros(len(x),bool);j=len(r)-1
  for i in range(len(r)):
    (a,b),(p,q)=r[i],r[j]
    if b!=q: c^=((b>y)!=(q>y))&(x<(p-a)*(y-b)/(q-b)+a)
    j=i
  return c
def frame(b,m):
  cs,sn=math.cos(b['ax']),math.sin(b['ax']);u=(-sn,cs) if m[4] else (cs,sn);return u,(-u[1],u[0])
def roof(b,x,y):
  Z=np.full(len(x),-9.);W=np.full(len(x),-1)
  for i,m in enumerate(b['m']):
    cx,cy,hu,hv,turn,e,k,r,cap=m[:9];u,v=frame(b,m);a=(x-cx)*u[0]+(y-cy)*u[1];c=(x-cx)*v[0]+(y-cy)*v[1]
    ins=(abs(a)<hu+.3)&(abs(c)<hv+.3)
    if k==0: z=np.full(len(x),float(e))
    else:
      half=hv if k==1 else min(hu,hv);d=hv-abs(c)
      if k==2: d=np.minimum(d,hu-abs(a))
      z=e+r*np.clip(d/half,0,1)
      if cap: z=np.minimum(z,cap)
    t=ins&(z>Z);Z[t]=z[t];W[t]=i
  return Z,W
def clusters(I, J, res, sel, lim):
    w, h = I.max() + 1, J.max() + 1; hi = np.full((w, h), -9.)
    np.maximum.at(hi, (I[sel], J[sel]), res[sel])
    lab, k = ndimage.label((hi > lim) & (hi < 8), np.ones((3, 3)))
    return [np.flatnonzero(sel & (lab[I, J] == c) & (res > lim * 0.8)) for c in range(1, k + 1)]


def features(b, q, cell=.6):
    x, y, z = q[:, 0], q[:, 1], q[:, 2]; Z, W = roof(b, x, y); res = z - Z; ok = pip(x, y, b['o']) & (W >= 0)
    for h in b.get('hl') or []: ok &= ~pip(x, y, h)
    x, y, z, W, res = [a[ok] for a in (x, y, z, W, res)]; pitched = np.array([m[6] > 0 for m in b['m']]); out = []
    if not pitched.any() or len(x) < 50: return out
    I = ((x * math.cos(b['ax']) + y * math.sin(b['ax'])) / cell); J = ((-x * math.sin(b['ax']) + y * math.cos(b['ax'])) / cell)
    I = (I - I.min()).astype(int); J = (J - J.min()).astype(int)
    def classify(s, lim):
        if len(s) < 5: return
        wi = int(np.bincount(W[s]).argmax())
        if not pitched[wi]: return
        s = s[W[s] == wi]; m = b['m'][wi]; u, v = frame(b, m); hu, hv, e, r = m[2], m[3], m[5], m[7]
        a = (x[s] - m[0]) * u[0] + (y[s] - m[1]) * u[1]; c = (x[s] - m[0]) * v[0] + (y[s] - m[1]) * v[1]
        a0, a1 = np.percentile(a, [4, 96]); c0, c1 = np.percentile(c, [4, 96]); sa, sc = a1 - a0 + .4, c1 - c0 + .4
        top, rr, spread = np.percentile(z[s], 90), np.percentile(res[s], 90), np.percentile(z[s], 85) - np.percentile(z[s], 35); mid = (a0 + a1) / 2, (c0 + c1) / 2
        if len(s) >= 5 and .7 < sa < 3 and .7 < sc < 3 and (top > e + r + .5 or rr > 2.6) and rr < 7 and top < e + r + 5 and len(s) / (sa * sc) > 1.6:
            out.append([2, wi, mid[0], mid[1], min(2.4, max(.8, sa)), min(2.4, max(.8, sc)), top]); return
        if .9 < sa < 5.2 and sc < hv * 1.05 and e + 1. < top < e + r + .35 and rr > .75 and spread < 1.5 and abs(mid[1]) > .15 * hv and abs(mid[0]) < hu - .5 and c0 * c1 >= -.6 and len(s) / (sa * sc) > 1.5:
            sd = 1 if mid[1] > 0 else -1; out.append([1, wi, mid[0], sd * min(hv - .25, max(abs(c0), abs(c1)) + .15), max(1.3, sa), top]); return
        if lim < 2.2 and (sa > 3 or sc > 3): # rows of dormers joined at the eaves come apart higher up
            t = np.zeros(len(x), bool); t[s] = True
            for q2 in clusters(I, J, res, t, lim + .45): classify(q2, lim + .45)
    for s in clusters(I, J, res, np.ones(len(x), bool), .6): classify(s, .6)
    # dormers in one row were built alike: shared width, height and setback, unless they clearly differ
    for wi in range(len(b['m'])):
        for sd in (1, -1):
            row = [f for f in out if f[0] == 1 and f[1] == wi and f[3] * sd > 0]
            while len(row) > 1:
                ref = np.median([f[5] for f in row]); g = [f for f in row if abs(f[5] - ref) < .7] or row[:1]
                for k in (3, 4, 5):
                    md = float(np.median([f[k] for f in g]))
                    for f in g: f[k] = md
                row = [f for f in row if f not in g]
    # no two on top of each other
    keep = []
    for f in sorted(out, key=lambda f: -f[4]):
        if all(f[1] != g[1] or f[0] != g[0] or abs(f[2] - g[2]) > (f[4] + g[4]) / 2 + .15 or f[3] * g[3] < 0 for g in keep): keep.append(f)
    return [[int(f[0]), f[1]] + [round(float(v), 2) for v in f[2:]] for f in keep]
