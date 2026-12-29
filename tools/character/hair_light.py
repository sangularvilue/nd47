"""Reduce low-sample lighting pulses inside opaque hair on a locked reading."""
import json
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

from strand_motion import StrandMotion, gather


def smooth(shot, read, i):
    rgb, light = read(i)
    _, coverage, depth = shot.fields(i)
    ix = np.where((coverage > .8) & (depth > 0) & np.isfinite(depth))
    current = light[ix]
    total, weight = current.copy(), np.ones_like(current)
    observations = []
    for offset in (-2, -1, 1, 2):
        j = i + offset
        if j not in shot.frames:
            continue
        _, mask, distance = shot.fields(j)
        coords, expected = shot.project(i, j, *ix, depth)
        valid = (gather(mask, coords) > .8) & (abs(gather(distance, coords) - expected) < .025)
        value = gather(read(j)[1], coords)
        # Fade large differences at highlight boundaries and moving locks.
        w = valid * np.clip((45 - abs(value - current)) / 20, 0, 1)
        if abs(offset) == 2:
            w *= .6
        total += w * value
        weight += w
        if offset == -1:
            observations.append((coords, valid))
    result = rgb.copy()
    # Change only broad luminance. Keep high-frequency filament contrast.
    delta = np.clip(total / weight - current, -14, 14)
    result[ix] = np.clip(np.rint(rgb[ix] + delta[:, None]), 0, 255)
    return result, ix, observations


def bands(rgb):
    y = rgb.astype('f') @ np.array([.2126, .7152, .0722], 'f')
    return gaussian_filter(y, 1.6), y - gaussian_filter(y, 1)


def run(root, out):
    passes = root / 'movie/passes'
    shot = StrandMotion(json.loads((root / 'speech/scene.json').read_text()), passes, range(50, 236))
    shot.fields = lru_cache(6)(shot._fields)
    out.mkdir(parents=True, exist_ok=True)

    @lru_cache(6)
    def read(i):
        rgb = np.asarray(Image.open(passes / f'{i:04d}.png').convert('RGB'))
        return rgb, bands(rgb)[0]

    rows = []
    for i in shot.frames:
        rgb, ix, observations = smooth(shot, read, i)
        Image.fromarray(rgb).save(out / f'{i:04d}.png', compress_level=1)
        pair = [bands(read(i)[0]), bands(rgb)]
        for coords, valid in observations:
            if valid.sum() < 100:
                raise ValueError(f'Insufficient hair overlap at {i}')
            rows.append([[float(np.mean(abs(light[ix] - gather(prev[0], coords))[valid])),
                          float(high[ix][valid].std())]
                         for (light, high), prev in zip(pair, previous)])
        previous = pair
    print(json.dumps(dict(pairs=len(rows), fields=['tracked broad luma MAE', 'high band SD'],
                          medianBeforeAfter=np.median(rows, axis=0).tolist(),
                          peakBeforeAfter=np.max(rows, axis=0).tolist()), indent=2))


if __name__ == '__main__':
    run(*map(Path, sys.argv[1:]))
