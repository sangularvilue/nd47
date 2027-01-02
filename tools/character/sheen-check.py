"""Measure the same post-AgX pixels with and without the filament shoulder."""
import json
import sys
from pathlib import Path

import numpy as np
import OpenEXR
from PIL import Image


def check(base, variant):
    with OpenEXR.File(str(base / '0002.exr'), separate_channels=True) as exr:
        mask = exr.channels()['ViewLayer.Strand.B'].pixels.copy()
    a, b = [np.asarray(Image.open(p / '0002.png').convert('RGB')) for p in (base, variant)]
    assert a.shape == b.shape == (*mask.shape, 3)
    assert np.array_equal(a[mask == 0], b[mask == 0]), 'Changed pixel outside the hair pass'
    core = mask > .95
    assert core.any() and (mask == 0).any()

    def stats(image):
        peak = image[core].max(axis=-1)
        return dict(at255=int((peak == 255).sum()), median=float(np.median(peak)),
                    percentile99=float(np.percentile(peak, 99)))

    return dict(uncoveredPixels=int((mask == 0).sum()), corePixels=int(core.sum()),
                baseline=stats(a), shoulder=stats(b))


if __name__ == '__main__':
    layers, output = map(Path, sys.argv[1:])
    data = {name: check(layers / (name + '-100'), output / name) for name in ('Celia', 'Imani')}
    print(json.dumps(data, indent=2))
