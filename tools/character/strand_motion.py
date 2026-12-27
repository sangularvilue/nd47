"""Stabilize only projected strand pigment in the locked interview camera."""

from functools import lru_cache
import argparse
import json
from pathlib import Path

import numpy as np
import OpenEXR
from scipy.ndimage import map_coordinates

from optics import PORTRAIT, LENS, SENSOR
from resolve import strand_gain


def matrix(row):
    return np.reshape(row, (4, 4)).T


def gather(field, coordinates):
    return map_coordinates(field, coordinates, order=1, cval=0)


def camera_distance(depth, near=0.1, lens=LENS, sensor=SENSOR):
    """Convert a square Cycles denoising depth image to distance from the lens."""
    # Cycles starts each primary ray at the near plane. At an oblique
    # angle the missing distance is longer than the near clipping value.
    if depth.ndim != 2 or depth.shape[0] != depth.shape[1] or near < 0:
        raise ValueError("Expected a square depth pass and nonnegative clip start")
    size = depth.shape[0]
    offset = (np.arange(size, dtype="f") + 0.5 - size / 2) / (size * lens / sensor)
    length = np.sqrt(1 + offset[:, None] ** 2 + offset**2)
    return np.where(depth > 0, depth + near * length, depth)


class StrandMotion:
    """Use rigid head motion to reproject pigment, leaving radiance unchanged."""

    def __init__(self, take, passes, frames):
        self.passes, self.frames = passes, frames
        head = next(i for i, part in enumerate(take["meshes"]) if part["name"] == "head")
        self.head = [matrix(frame[head]) for frame in take["frames"]]
        # Match point(cam, PORTRAIT) in cycles.py including the image Y flip.
        self.eye = self.head[0][:3, 3] - [0, 0.022, 0] + PORTRAIT
        z = np.array(PORTRAIT) / np.linalg.norm(PORTRAIT)
        x = np.cross([0, 1, 0], z)
        x /= np.linalg.norm(x)
        self.basis = np.array([x, np.cross(z, x), z])
        self.fields = lru_cache(4)(self._fields)
        self.filtered = lru_cache(3)(self._filtered)

    def _fields(self, i):
        with OpenEXR.File(str(self.passes / f"{i:04d}.exr"), separate_channels=True) as exr:
            channels = exr.channels()
            rgb = np.stack([channels["ViewLayer.Strand." + k].pixels for k in "RGB"], -1).astype(
                "f"
            )
            depth = channels["ViewLayer.Denoising Depth.Z"].pixels.astype("f")
        if depth.shape[0] != depth.shape[1] or not np.isfinite(rgb).all():
            raise ValueError(f"Invalid interview pass at {i}")
        return strand_gain(rgb), rgb[:, :, 2], camera_distance(depth)

    def project(self, source, target, y, x, depth):
        size = len(depth)
        focal = size * LENS / SENSOR
        rays = (
            np.array([x + 0.5 - size / 2, size / 2 - y - 0.5, np.full(len(x), -focal)]).T
            @ self.basis
        )
        world = self.eye + rays * (depth[y, x] / np.linalg.norm(rays, axis=1))[:, None]
        movement = self.head[target] @ np.linalg.inv(self.head[source])
        p = (world @ movement[:3, :3].T + movement[:3, 3] - self.eye) @ self.basis.T
        q = p[:, :2] * (-focal / p[:, 2, None])
        return np.array([size / 2 - 0.5 - q[:, 1], size / 2 - 0.5 + q[:, 0]]), np.linalg.norm(
            p, axis=1
        )

    def _filtered(self, i):
        gain, coverage, depth = self.fields(i)
        # Prefer the current observation at the silhouette, the hairline and
        # depth discontinuities. Do not introduce hair where there was none.
        ix = np.where((coverage > 0.8) & (depth > 0) & np.isfinite(depth))
        total, weights = gain[ix], np.ones_like(gain[ix])
        for j in (i - 1, i + 1):
            if j not in self.frames:
                continue
            other, mask, distance = self.fields(j)
            coord, expected = self.project(i, j, *ix, depth)
            support = gather(mask, coord)
            dz = np.abs(gather(distance, coord) - expected)
            # The depth pass is the mean over the pixel footprint. Reject
            # background contamination and outliers near partings.
            valid = (support > 0.8) & (dz < 0.042)
            value = gather(other, coord)
            weight = 0.54 * valid * np.clip(1.5 - abs(value - gain[ix]) / 0.14, 0, 1)
            total += weight * value
            weights += weight
        result = gain.copy()
        result[ix] = total / weights
        return result

    def measure(self):
        # This measures the corrective gain only. It does not measure
        # motion accuracy or stability of the underlying path-traced light.
        rows = []
        for i in self.frames[1:]:
            gain, coverage, depth = self.fields(i)
            previous, mask, _ = self.fields(i - 1)
            ix = np.where((coverage > 0.8) & (depth > 0) & np.isfinite(depth))
            coord, _ = self.project(i, i - 1, *ix, depth)
            valid = gather(mask, coord) > 0.8
            if valid.sum() < 100:
                raise ValueError("Insufficient overlapping strands")

            def compare(now, then):
                a = now[ix][valid]
                b = gather(then, coord)[valid]
                return [a.std(), np.mean(abs(a - b)), np.corrcoef(a, b)[0, 1]]

            rows.append([compare(gain, previous), compare(self.filtered(i), self.filtered(i - 1))])
        stats = np.median(rows, axis=0)
        return dict(
            first=self.frames[0],
            last=self.frames[-1],
            pairs=len(rows),
            medianFields=["gain standard deviation", "mean absolute gain change", "correlation"],
            raw=stats[0].round(5).tolist(),
            filtered=stats[1].round(5).tolist(),
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("passes", type=Path)
    parser.add_argument("--stop", type=int, default=236)
    args = parser.parse_args()
    shot = StrandMotion(
        json.loads((args.cache / "scene.json").read_text()), args.passes, range(50, args.stop)
    )
    print(json.dumps(shot.measure(), indent=2, allow_nan=False))
