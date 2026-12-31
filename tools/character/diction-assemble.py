"""Replace only verified speech poses in the §95 reading and resolve the hair filter halo."""
import json
from pathlib import Path
import sys

import numpy as np

from incisor_profile import audit
from retake import resolve_retake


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
    replaced = {frames[i]: i for i in changes}
    resolve_retake(motion, take / 'movie/passes', take / 'light/frames', replaced, rendered, output)
    print(json.dumps(dict(rendered=list(replaced), clockHz=24, readingFrames=186,
                          checkedForIncisorCrossing=len(rows), crossingFrames=[]), indent=2))


if __name__ == '__main__':
    assemble(*map(Path, sys.argv[1:]))
