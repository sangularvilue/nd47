"""Resolve a sparse performance retake with two frames of hair filter overlap."""
from functools import lru_cache

import numpy as np
from PIL import Image

from hair_light import bands, smooth
from strand_motion import StrandMotion


def resolve_retake(motion, source_passes, source_frames, replaced, rendered, output):
    passes, resolved = output / 'passes', output / 'frames'
    for destination in [passes, resolved]:
        destination.mkdir(parents=True)
    reading = range(50, 236)
    for f in reading:
        for ext in ['exr', 'png']:
            name = f'{f:04d}.{ext}'
            source = (rendered / f'{replaced[f]:04d}.{ext}' if f in replaced
                      else source_passes / name)
            (passes / name).symlink_to(source.resolve(strict=True))
    shot = StrandMotion(motion, passes, reading)
    shot.fields = lru_cache(6)(shot._fields)

    @lru_cache(6)
    def read(frame):
        with Image.open(passes / f'{frame:04d}.png') as image:
            rgb = np.asarray(image.convert('RGB'))
        return rgb, bands(rgb)[0]

    # The temporal filter depends on two neighbours on either side.
    for f in reading:
        name = f'{f:04d}.png'
        if any(f + offset in replaced for offset in range(-2, 3)):
            rgb, _, _ = smooth(shot, read, f)
            Image.fromarray(rgb).save(resolved / name)
        else:
            (resolved / name).symlink_to((source_frames / name).resolve(strict=True))
