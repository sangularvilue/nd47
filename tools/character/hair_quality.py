"""Compare decoded detail in the same part of the hair over two portrait shots."""

import argparse
import json
from pathlib import Path
import subprocess

import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter, minimum_filter

from strand_motion import StrandMotion, gather, camera_distance
from verify_movie import FIRST, FRAMES, SIZE


def decode(movie):
    raw = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-xerror",
            "-i",
            movie,
            "-an",
            "-pix_fmt",
            "gray",
            "-f",
            "rawvideo",
            "-",
        ]
    )
    return np.frombuffer(raw, np.uint8).reshape(FRAMES, SIZE, SIZE)


def interior(directory, frame):
    with OpenEXR.File(str(directory / f"{frame:04d}.exr"), separate_channels=True) as f:
        coverage = f.channels()["ViewLayer.Strand.B"].pixels.astype("f")
        depth = f.channels()["ViewLayer.Denoising Depth.Z"].pixels.astype("f")
    # Both shots have the same pose and camera. Use the same image locations,
    # at least three pixels inside the revised groom's dense region.
    mask = (minimum_filter(coverage, size=7) > 0.86) & (depth > 0) & np.isfinite(depth)
    return mask.astype("f"), camera_distance(depth)


def band(image):
    luminance = image.astype("f")
    return luminance - gaussian_filter(luminance, 1.4)


def stats(image, previous, coords, ix, good):
    # Estimate agreement with a head-locked surface. There is no independent
    # reference for real strand motion or a viewer's perception of shimmer.
    now, then = image[ix][good], gather(previous, coords)[good]
    return [now.std(), np.mean(np.abs(now - then)), np.corrcoef(now, then)[0, 1]]


def measure(cache, current, left, right):
    take = json.loads((cache / "scene.json").read_text())
    poses = StrandMotion(take, current, range(FIRST, FIRST + FRAMES))
    movies = decode(left), decode(right)
    results = []
    counts = []
    for j, i in enumerate(poses.frames):
        mask, depth = interior(current, i)
        bands = [band(movie[j]) for movie in movies]
        if j:
            ix = np.where(mask)
            coords, distance = poses.project(i, i - 1, *ix, depth)
            good = (gather(last_mask, coords) > 0.95) & (
                np.abs(gather(last_z, coords) - distance) < 0.035
            )
            counts.append(int(good.sum()))
            if counts[-1] < 100:
                raise ValueError(f"Too few shared samples at {i}")
            results.append([stats(now, then, coords, ix, good) for now, then in zip(bands, last)])
        last_mask, last_z, last = mask, depth, bands
    medians = np.median(results, axis=0).round(4)
    return dict(
        first=FIRST,
        pairs=len(results),
        medianPixels=int(np.median(counts)),
        minimumPixels=min(counts),
        units="Decoded 8-bit gray minus a 1.4 px Gaussian blur, sampled inside the current groom",
        fields=[
            "spatial standard deviation",
            "tracked mean absolute change",
            "tracked correlation",
        ],
        medians={movie.name: row.tolist() for movie, row in zip([left, right], medians)},
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for k in ["cache", "current_passes", "current_movie", "previous_movie"]:
        parser.add_argument(k, type=Path)
    args = parser.parse_args()
    print(
        json.dumps(
            measure(
                args.cache,
                args.current_passes,
                args.current_movie,
                args.previous_movie,
            ),
            indent=2,
            allow_nan=False,
        )
    )
