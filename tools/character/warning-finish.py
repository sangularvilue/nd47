"""Resolve the 186-frame Flow reading. The calibration pose is cache row zero."""
from functools import lru_cache
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image

from hair_light import bands, smooth
from incisor_profile import audit
from strand_motion import StrandMotion


def finish(work):
    cache, passes, output = work / 'cache', work / 'out', work / 'frames'
    scene = json.loads((cache / 'scene.json').read_text())
    if scene['fps'] != 24 or scene['sourceFrames'] != [0, *range(50, 236)]:
        raise ValueError('Expected source frames 50 through 235 at 24 fps')
    results = audit(cache, sparse=True)
    bad = [i for i, row in results.items() if row[0]]
    if bad:
        raise ValueError(f'Upper incisor intersection at {bad}')
    shot = StrandMotion(scene, passes, range(1, 187))
    shot.fields = lru_cache(6)(shot._fields)
    output.mkdir(exist_ok=True)

    @lru_cache(6)
    def read(i):
        with Image.open(passes / f'{i:04d}.png') as image:
            if image.size != (384, 384):
                raise ValueError('Expected 384 square portrait')
            rgb = np.asarray(image.convert('RGB'))
        return rgb, bands(rgb)[0]

    for i in shot.frames:
        # Projection indexes the sparse transforms. Output names use audio time.
        rgb, _, _ = smooth(shot, read, i)
        frame = scene['sourceFrames'][i]
        Image.fromarray(rgb).save(output / f'{frame:04d}.png', compress_level=1)
    return dict(first=50, last=235, fps=24, upperIncisorCrossings=bad,
                centralLipGapLocalMm={f: values[1] for f, values in results.items()})


if __name__ == '__main__':
    print(json.dumps(finish(Path(sys.argv[1])), indent=2))
