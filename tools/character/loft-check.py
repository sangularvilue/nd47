"""Check pose parity and measure motion of the shared guide set."""
import json
from pathlib import Path
import sys

import numpy as np
import OpenEXR
from scipy.ndimage import binary_fill_holes, label


def largest_gap(path):
    """Largest enclosed region with little visible hair, in the upper 31.25%."""
    with OpenEXR.File(str(path), separate_channels=True) as exr:
        coverage = exr.channels()['ViewLayer.Strand.B'].pixels
        assert coverage.shape == (768, 768)
        mask = coverage[:240] > 0.25
        regions, _ = label(binary_fill_holes(mask) & ~mask)
        return int(np.bincount(regions.ravel())[1:].max(initial=0))



def audit(left, right):
    a, b = [json.loads((d / 'scene.json').read_text()) for d in (left, right)]
    assert a['recipe'].pop('crownBreak', 0) == 0
    assert b['recipe'].pop('crownBreak') == 100
    for key in ['recipe', 'frames', 'hairOffsets', 'clip', 'optics', 'sourceFrames']:
        assert a[key] == b[key], key
    for key in ['face.bin', 'outfit.bin', *(p.name for p in left.glob('*.png'))]:
        assert (left / key).read_bytes() == (right / key).read_bytes(), key
    x, y = [np.asarray(s['guides']).reshape(len(s['guides']), -1, 3) for s in (a, b)]
    assert x.shape == y.shape and np.array_equal(x[:, 0], y[:, 0])
    assert np.array_equal(x[:, -1], y[:, -1]), "Moved guide tips"
    assert np.isfinite(y).all()
    distance = np.linalg.norm(x - y, axis=2) * 1000
    changed = distance.max(axis=1) > .1
    assert changed.any()
    print(a['recipe']['name'], len(x), 'roots conserved,', int(changed.sum()), 'guides moved over 0.1 mm,',
          round(float(distance.max()), 2), 'mm maximum travel, all tips pinned')


if __name__ == '__main__':
    left, right, original, edited = map(Path, sys.argv[1:])
    audit(left, right)
    print('Largest enclosed low-coverage area in pixels', largest_gap(original), largest_gap(edited))
