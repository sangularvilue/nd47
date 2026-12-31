"""Replace only verified speech poses in the §95 reading and resolve the hair filter halo."""
from functools import lru_cache
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image

from hair_light import bands, smooth
from incisor_profile import audit
from strand_motion import StrandMotion


def assemble(original, cache, rendered, output):
    old, new = [json.loads((root / 'scene.json').read_text()) for root in (original, cache)]
    frames = [0, *range(121, 145)]
    if old['sourceFrames'][:25] != frames or new['sourceFrames'] != frames:
        raise ValueError('Expected calibration and frames 121–144')
    # Old caches predate the optional dental controls.
    for scene in (old, new):
        scene['recipe'].setdefault('dentalShade', 0)
        scene['recipe'].setdefault('crownRound', 0)
    if not old['fps'] == new['fps'] == 24 or dict(old['recipe'], eyeSmile=0) != new['recipe']:
        raise ValueError('Use the original 24 fps actor without the extra eye response')
    for key in ['frames', 'hairOffsets']:
        if old[key][:25] != new[key]:
            raise ValueError('Changed transforms or hair offsets')
    for name in ['outfit', 'face']:
        a, b = [np.memmap(root / (name + '.bin'), '<f4', 'r').reshape(len(data['frames']), -1)
                for root, data in [(original, old), (cache, new)]]
        changes = np.flatnonzero(np.any(a[:25] != b, axis=1)).tolist()
        if changes != ([] if name == 'outfit' else [*range(11, 19), 20, 21, 22]):
            raise ValueError(f'Unexpected {name} changes at {changes}')
    rows = audit(cache, sparse=True)
    if any(row[0] for row in rows.values()):
        raise ValueError('Lip crossed the sampled central incisor patch')
    take = original / 'take'
    motion = json.loads((take / 'speech/scene.json').read_text())
    passes, resolved = output / 'passes', output / 'frames'
    for destination in [passes, resolved]:
        destination.mkdir(parents=True)
    reading = range(50, 236)
    replaced = {frames[i]: i for i in changes}
    for f in reading:
        for ext in ['exr', 'png']:
            name = f'{f:04d}.{ext}'
            source = (rendered / f'{replaced[f]:04d}.{ext}' if f in replaced
                      else take / 'movie/passes' / name)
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
            (resolved / name).symlink_to((take / 'light/frames' / name).resolve(strict=True))
    print(json.dumps(dict(rendered=list(replaced), clockHz=24, readingFrames=len(reading),
                          checkedForIncisorCrossing=len(rows), crossingFrames=[]), indent=2))


if __name__ == '__main__':
    assemble(*map(Path, sys.argv[1:]))
