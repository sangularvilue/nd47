"""Compare Film exports and check front guide clearance in posed head coordinates."""
from pathlib import Path
import json
import sys
import numpy as np
from aperture import depth

base, styled = map(Path, sys.argv[1:])
def read(folder):
    return json.loads((folder/'scene.json').read_text())

a, b = read(base), read(styled)
assert b['recipe'].pop('frontLayers') == 100
assert a['recipe'].pop('frontLayers', 0) == 0
assert a['recipe'] == b['recipe'] and a['clip'] == b['clip']
assert a['optics'] == b['optics']
for p in base.glob('*.png'):
    assert p.read_bytes() == (styled / p.name).read_bytes(), p
ga, gb = [np.asarray(scene['guides']).reshape(len(scene['guides']), -1, 3) for scene in (a,b)]
assert ga.shape == gb.shape and np.array_equal(ga[:,0], gb[:,0])
changed = np.any(ga != gb, axis=(1,2))
paths = gb[changed] * 1000
assert np.isfinite(paths).all() and len(paths) > 0
print(b['recipe']['name'], len(paths), 'changed of', len(ga))
head = next(m for m in b['meshes'] if m['name'] == 'head')
skin = np.asarray(head['ix'][:head['groups'][0]['count']]).reshape(-1, 3)
def poses(folder, key):
    return np.fromfile(folder/(key+'.bin'), 'f').reshape(len(read_frames[folder]), -1, 3)
read_frames = {base:a['sourceFrames'], styled:b['sourceFrames']}
assert a['sourceFrames'] == b['sourceFrames'] == [0,119,135,211,216]
assert a['hairOffsets'] == b['hairOffsets'] and a['frames'] == b['frames']
for key in ['face','outfit']:
    assert np.array_equal(poses(base,key), poses(styled,key))
points = poses(styled,'face') * 1000
for i,f in enumerate(b['sourceFrames']):
    # Hair translations in the exported animation follow a squared tip weight.
    t = np.linspace(0,1,paths.shape[1])[None,:,None]
    path = paths + 1000*t*t*np.array(b['hairOffsets'][i])
    field = depth(points[i][skin], 0, 110, 150, .5)
    # Exclude embedded roots. Check each segment at four points.
    u = np.arange(4)[None,None,:,None] / 4
    samples = (path[:,1:-1,None]*(1-u) + path[:,2:,None]*u).reshape(-1,3)
    samples = np.vstack((samples, path[:,-1]))
    x,y,z = samples.T
    inside = (abs(x) < 110) & (abs(y)<150)
    clearance = z[inside] - field[((y[inside]+150)*2).astype(int), ((x[inside]+110)*2).astype(int)]
    clearance = clearance[np.isfinite(clearance)]
    assert len(clearance) >= len(samples) * 0.1, 'Insufficient face overlap'
    print(f, 'minimum front depth mm', round(float(clearance.min()),2), 'behind',int((clearance<0).sum()))
    assert np.isfinite(clearance.min()) and clearance.min() > 0, f'Front guide behind skin in frame {f}'
