"""Compare rendered luminance under a fixed, projected mask of visible teeth."""
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image

from aperture import depth
from dentition import finish
from optics import PORTRAIT, LENS, SENSOR


def mask_source(src, size):
    scene = json.loads((src / 'scene.json').read_text())
    i = next(i for i, m in enumerate(scene['meshes']) if m['name'] == 'head')
    head = scene['meshes'][i]
    _, unique, inverse = np.unique(head['sourceIds'], return_index=True, return_inverse=True)
    indices = np.array(head['ix'])
    groups = [inverse[indices[g['start']:g['start'] + g['count']]].reshape(-1, 3)
              for g in head['groups'][:4]]
    rest = np.array(head['positions']).reshape(-1, 3)[unique]
    shade = scene['recipe'].get('dentalShade', 0)
    _, wear = finish(rest, groups[3], shade)
    _, revised = finish(rest, groups[3], shade, oral=True)
    np.testing.assert_array_equal(wear, revised)
    poses = np.memmap(src / 'face.bin', 'f', 'r', shape=(len(scene['frames']), len(inverse), 3))
    transforms = np.asarray(scene['frames'])[:, i].reshape(-1, 4, 4).transpose(0, 2, 1)
    offset = np.array(PORTRAIT)
    camera = transforms[0, :3, 3] + [0, -0.022, 0] + offset
    back = offset / np.linalg.norm(offset)
    right = np.cross([0, 1, 0], back)
    right /= np.linalg.norm(right)
    axes = np.stack([right, np.cross(back, right), back], axis=1)

    def project(frame, shape):
        height, width = shape
        pos = poses[frame, unique].copy()
        pos[:, 1] += wear
        m = transforms[frame]
        view = (pos @ m[:3, :3].T + m[:3, 3] - camera) @ axes
        inv = -1 / view[:, 2:3]
        xy = view[:, :2] * inv * (size * LENS / SENSOR)
        # Cycles floors both sensor borders before extracting the mouth.
        xy[:, 0] += size / 2 - int(size * 0.32) - width / 2
        xy[:, 1] += size / 2 - int(size * 0.23) - height / 2
        points = np.c_[xy, inv]
        planes = [depth(points[g], 0, width / 2, height / 2, 1) for g in groups]
        mask = (np.argmax(planes, axis=0) == 3)[::-1]
        # Leave out boundary pixels most sensitive to depth of field.
        core = mask.copy()
        for axis in (0, 1):
            for shift in (-1, 1):
                core &= np.roll(mask, shift, axis)
        return scene['sourceFrames'][frame], core

    return project


def luma(path):
    with Image.open(path) as image:
        return np.asarray(image.convert('RGB'), dtype=float) @ [0.2126, 0.7152, 0.0722]


def compare(src, before, after, size):
    project = mask_source(src, int(size))
    rows = []
    for path in sorted(after.glob('[0-9][0-9][0-9][0-9].png')):
        old, new = luma(before / path.name), luma(path)
        assert old.shape == new.shape
        frame, core = project(int(path.stem), old.shape)
        row = dict(frame=frame, pixels=int(core.sum()))
        if core.sum() >= 30:
            for tag, image in [('original', old), ('oral', new)]:
                row[tag] = np.percentile(image[core], [10, 50, 90]).round(2).tolist()
        rows.append(row)
    if not rows:
        raise ValueError('No matched crops')
    return dict(metric='Display luma, 0–255', percentiles=[10, 50, 90], rows=rows)


if __name__ == '__main__':
    print(json.dumps(compare(*map(Path, sys.argv[1:4]), sys.argv[4]), indent=2))
