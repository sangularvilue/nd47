"""Compare residual changes on Soren's jaw in the matched 320 px shots.

Both versions have the same transforms and expression. Difference the
two before measuring successive frames to cancel common scene movement.
This is a change detector. It cannot distinguish noise from moving hairs.
"""
from pathlib import Path
import json
import sys

import numpy as np
from PIL import Image


def read(folder):
    frames = []
    for i in range(1, 25):
        with Image.open(folder / f'{i:04d}.png') as im:
            if im.size != (320, 320):
                raise ValueError('Expected a matched 320 px exposure')
            frames.append(np.asarray(im.convert('RGB'), dtype=np.float32))
    return np.stack(frames) @ np.array([.3, .6, .1], dtype=np.float32)


def stats(frames):
    # Fixed camera. Include chin and mouth corners during the short glance.
    jaw = frames[:, 178:235, 117:214]
    steps = np.abs(np.diff(jaw, axis=0)).mean(axis=(1, 2))
    return dict(mean=float(steps.mean()), peak=float(steps.max()),
                peakFrame=157 + int(steps.argmax()))


if __name__ == '__main__':
    before, after = (read(Path(folder) / '0') for folder in sys.argv[1:3])
    print(json.dumps(dict(before=stats(before), after=stats(after),
                          difference=stats(after-before)), indent=2))
