"""Validate the camera, neck, oral contact and timing before cutting the eye beat."""
import json
from pathlib import Path
import sys

import numpy as np

from incisor_profile import audit
from retake import resolve_retake


def load(path):
    scene = json.loads((path / 'scene.json').read_text())
    head = next(part for part in scene['meshes'] if part['name'] == 'head')
    p = np.memmap(path / 'face.bin', '<f4', 'r', shape=(len(scene['frames']), len(head['sourceIds']), 3))
    return scene, head, p


def gap(p, ids, offset):
    def point(k):
        return p[ids.index(k + offset)]
    upper = point(1539)
    x = abs(upper[0])
    for j in range(1523, 1508, -1):
        a, b = point(j), point(j - 1)
        lo, hi = abs(a[0]), abs(b[0])
        if lo <= x <= hi and hi > lo:
            lower = a[1] + (b[1] - a[1]) * (x - lo) / (hi - lo)
            return round(float((upper[1] - lower) * 1000), 3)
    raise ValueError('No lower rim below upper landmark')


def assemble(flow, attention, diction, work):
    new, head, poses = load(work / 'cache')
    original, _, before = load(flow / 'speech')
    turn, _, returning = load(attention)
    if new['sourceFrames'] != [0, *range(160, 184)] or new['fps'] != 24:
        raise ValueError('Expected frames 160 to 183 after calibration')
    ids = head['sourceIds']
    motion = json.loads((attention / 'take/speech/scene.json').read_text())
    control = np.memmap(work / 'current.bin', '<f4', 'r', shape=poses.shape)
    contacts = audit(work / 'cache', sparse=True)
    if any(row[0] for row in contacts.values()):
        raise ValueError('Upper incisor patch intersection')
    rows, replaced, oral = [], {}, []
    def aperture(p):
        return float(1000 * (p[ids.index(5533), 1] - p[ids.index(5517), 1]))
    for i, f in enumerate(new['sourceFrames']):
        source, index, points = original, f, before
        if 160 <= f <= 161:
            source, index, points = turn, turn['sourceFrames'].index(f), returning
        if new['frames'][i] != source['frames'][index] or new['hairOffsets'][i] != source['hairOffsets'][index]:
            raise ValueError(f'Non-facial transforms changed at {f}')
        a, b = points[index], poses[i]
        changed = np.any(a != b, axis=1)
        if changed.any() != (160 < f < 182):
            raise ValueError(f'Unexpected pose change at {f}')
        if changed.any():
            replaced[f] = i
        # Cheek shapes also affect soft tissue around the mouth. Compare
        # with both the historical film and a fresh zero-layer evaluation.
        if changed.any() != bool(np.any(control[i] != b)):
            raise ValueError(f'Unexpected change relative to current rig at {f}')
        if i:
            oral.append([f, *[round(aperture(p), 4) for p in (a, control[i], b)]])
            rows.append([f, *[gap(p, ids, offset) for p in (a, b) for offset in (2214, 0)]])
    resolve_retake(motion, diction / 'reading/passes', diction / 'reading/frames',
                   replaced, work / 'out', work / 'reading')
    print(json.dumps(dict(fields=['frame', 'oldLeft', 'oldRight', 'newLeft', 'newRight'],
                          units='unscaled local mm', lidGap=rows, replaced=list(replaced),
                          centralLipGapFields=['frame', 'historical', 'currentOff', 'currentOn'],
                          centralLipGap=oral, incisorCrossings=[]), indent=2))


if __name__ == '__main__':
    assemble(*map(Path, sys.argv[1:]))
