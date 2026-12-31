"""Measure registered changes under the same Soren camera and guide motion."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from strand_motion import StrandMotion, gather


def check(cache, old, new):
    with np.load(old / 'curves.npz') as a, np.load(new / 'curves.npz') as b:
        for key in ['strands', 'radii']:
            np.testing.assert_array_equal(a[key], b[key])
        count = len(a['tint'])
        over = [int(np.sum(x['tint'] * scale > 1)) for x, scale in [(a, .57), (b, .48)]]
    shot = StrandMotion(json.loads((cache / 'scene.json').read_text()), new, range(1, 25))
    samples, changes = [], []
    for i in shot.frames:
        pair = []
        for folder in [old, new]:
            with Image.open(folder / f'{i:04d}.png') as image:
                pair.append(np.asarray(image.convert('L'), dtype='f'))
        _, coverage, depth = shot.fields(i)
        y, x = np.where((coverage > .8) & (depth > 0) & np.isfinite(depth))
        samples.append(np.stack([img[y, x] for img in pair]))
        if i > 1:
            _, mask, z = shot.fields(i - 1)
            coords, expected = shot.project(i, i - 1, y, x, depth)
            ok = (gather(mask, coords) > .8) & (abs(gather(z, coords) - expected) < .025)
            changes.append(np.stack([abs(img[y, x] - gather(prev, coords))[ok]
                                     for img, prev in zip(pair, previous)]))
        previous = pair
    values = np.concatenate(samples, axis=1)
    delta = np.concatenate(changes, axis=1)
    return dict(curves=count, order=['original', 'silver'], possibleOverRange=over,
                coveredPixels=values.shape[1], trackedPixels=delta.shape[1],
                medianLuma=np.median(values, axis=1).tolist(),
                p99Luma=np.percentile(values, 99, axis=1).tolist(),
                trackedMeanAbsoluteChange=delta.mean(1).tolist())


if __name__ == '__main__':
    print(json.dumps(check(*map(Path, sys.argv[1:])), indent=2))
