"""Measure the scope of the §116 edit at the fixed Soren camera."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def read(directory, cache):
    scene = json.loads((directory / cache / 'scene.json').read_text())
    roots = np.asarray(scene['guides'])[:, :3]
    frames = []
    for i in range(1, 25):
        with Image.open(directory / 'movie' / f'{i:04d}.png') as image:
            if image.size != (320, 320):
                raise ValueError('Expected a 320 square camera')
            frames.append(np.asarray(image.convert('L'), float))
    return roots, np.stack(frames)


def compare(old, new):
    a, before = read(old, 'new')
    b, after = read(new, '90')
    diff = abs(before - after)
    move = np.linalg.norm(a - b, axis=1) * 1000
    center = abs(np.arctan2(a[:, 0], a[:, 2] + .074)) < .09
    return dict(guides=len(a), centerMaxMm=move[center].max(), maxMm=move.max(),
                over20Mm=int((move > 20).sum()),
                hairMeanLumaDifference=diff[:, 30:110, 80:240].mean(),
                faceMeanLumaDifference=diff[:, 135:230, 100:225].mean())


if __name__ == '__main__':
    print(json.dumps(compare(*map(Path, sys.argv[1:])), indent=2))
