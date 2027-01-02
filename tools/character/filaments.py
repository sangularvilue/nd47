"""Resolve subpixel pigment variation on Cycles' actual combed hair curves.

Build the optional CPU rasterizer with
g++ -O3 -shared -fPIC -std=c++17 tools/character/filaments.cpp -o /tmp/curves.so
"""

import argparse
import ctypes as ct
import hashlib
import json
import tempfile
import zipfile
from pathlib import Path

import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter

from optics import LENS, SENSOR
from strand_motion import StrandMotion, matrix
from resolve import agx, oidn, resolve


def rasterize(lib, points, shade, width, ss):
    points = np.require(points, dtype="f", requirements=["C", "A"])
    shade = np.require(shade, dtype="f", requirements=["C", "A"])
    if not (0 < width <= 4096 and 1 <= ss <= 12 and width * ss <= 8192):
        raise ValueError("Invalid supersample buffer size")
    if (
        points.ndim != 3
        or points.shape[2] != 4
        or points.shape[1] < 2
        or shade.shape != (len(points),)
    ):
        raise ValueError("Expected NxKx4 points and N tints")
    if not np.isfinite(points).all() or not np.isfinite(shade).all() or (points[..., 3] < 0).any():
        raise ValueError("Invalid curve data")
    if np.max(np.abs(points), initial=0) > 10 or points.size >= 2**31:
        raise ValueError("Expected metre-scale camera coordinates")
    array = np.ctypeslib.ndpointer(dtype=np.float32, flags=("C_CONTIGUOUS", "ALIGNED"))
    draw = lib.render_curves
    draw.argtypes = [array, array, ct.c_int, ct.c_int, ct.c_int, ct.c_int, ct.c_float, array]
    draw.restype = None
    result = np.zeros((width, width, 2), "f")
    draw(points, shade, *points.shape[:2], width, ss, width * LENS / SENSOR, result)
    return result


def detail(field, coverage, strength):
    """Band-limit the log pigment signal, dividing out partial coverage."""
    density, mask = np.moveaxis(field, -1, 0)
    radius = max(1.35, len(mask) / 325)
    broad = gaussian_filter(density, radius) / np.maximum(0.01, gaussian_filter(mask, radius))
    # Suppress isolated subpixels and raster noise on the soft silhouette.
    high = gaussian_filter(density - mask * broad, 0.39)
    weight = np.clip(coverage * 1.35, 0, 1)
    return 1 + weight * np.clip(strength * high, -0.47, 0.53)


def field_key(binary, points, tint, width, ss):
    """Hash only the inputs read by the native pinhole visibility pass."""
    digest = hashlib.sha256(binary)
    digest.update(json.dumps([points.shape, width, ss, LENS, SENSOR]).encode())
    digest.update(points.tobytes())
    digest.update(tint.tobytes())
    return digest.hexdigest()


def cached_field(paths, key, width, build):
    """Read a verified field or atomically store a lossless replacement."""
    for path in paths:
        if not path.is_file():
            continue
        try:
            with path.open("rb") as stream, np.load(stream, allow_pickle=False) as record:
                if record["key"].item() != key:
                    continue
                field = record["field"]
                if (
                    field.shape == (width, width, 2)
                    and field.dtype == np.float32
                    and np.isfinite(field).all()
                ):
                    return field, True
        except (OSError, ValueError, EOFError, KeyError, zipfile.BadZipFile):
            # An interrupted or outdated optional cache is recoverable.
            continue
    field = build()
    path = paths[0]
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=path.parent) as folder:
        tmp = Path(folder) / path.name
        np.savez_compressed(tmp, key=key, field=field)
        tmp.replace(path)
    return field, False


class Filaments:
    def __init__(self, cache, passes, library, ss, strength):
        take = json.loads((cache / "scene.json").read_text())
        self.camera = StrandMotion(take, passes, [])
        hair_id = next(i for i, part in enumerate(take["meshes"]) if part["name"] == "hair")
        self.transforms = [matrix(frame[hair_id]) for frame in take["frames"]]
        self.offsets = np.array(take.get("hairOffsets", np.zeros((len(self.transforms), 3))), "f")
        self.library = ct.CDLL(str(library.resolve()))
        self.binary = library.read_bytes()
        self.previous = None
        self.hits = 0
        self.ss, self.strength = ss, strength
        with np.load(passes / "curves.npz") as hair:
            # Older caches store uncompressed tuft tint.
            self.strength *= float(hair.get("pigment_gain", 1))
            self.repair = bool(hair.get("repair_bends", False))
            self.paths = hair["strands"]
            self.radii = hair["radii"]
            self.tint = np.log(np.clip(hair["tint"], 0.1, 5))
        self.tips = np.linspace(0, 1, self.paths.shape[1], dtype="f")[None, :, None] ** 2

    def project(self, frame, width):
        transform = self.transforms[frame]
        basis = self.camera.basis.copy()
        basis[2] *= -1
        from tufts import pose_strands

        pose = pose_strands(self.paths, self.tips, self.offsets[frame], self.repair)
        view = pose @ (basis @ transform[:3, :3]).T + basis @ (transform[:3, 3] - self.camera.eye)
        points = np.ascontiguousarray(np.concatenate([view, self.radii], axis=2), dtype="f")
        paths = [self.camera.passes / "projection" / f"{frame:04d}.npz"]
        if self.previous is not None:
            paths.append(self.previous / "projection" / paths[0].name)
        field, hit = cached_field(
            paths,
            field_key(self.binary, points, self.tint, width, self.ss),
            width,
            lambda: rasterize(self.library, points, self.tint, width, self.ss),
        )
        self.hits += int(hit)
        return field

    def gain(self, frame):
        with OpenEXR.File(
            str(self.camera.passes / f"{frame:04d}.exr"), separate_channels=True
        ) as exr:
            coverage = exr.channels()["ViewLayer.Strand.B"].pixels.astype("f")
        field = self.project(frame, len(coverage))
        return detail(field, coverage, self.strength)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("passes", type=Path)
    parser.add_argument("library", type=Path)
    parser.add_argument("--ss", type=int, default=6)
    parser.add_argument("--grain", type=float, default=0.055)
    parser.add_argument("--strength", type=float, default=1.15)
    parser.add_argument("--lash-detail", action="store_true", help="Use visible Lash coverage from the matching Cycles passes")
    parser.add_argument("--shoulder", action="store_true", help="Compress projected pigment contrast near white")
    parser.add_argument("--out", type=Path, help="Separate directory for resolved PNGs")
    parser.add_argument("--skin-relief", type=float, default=1.0,
                        help="Fraction of post-denoise skin relief contrast, 0 to 1")
    args = parser.parse_args()
    if not 0 <= args.skin_relief <= 1:
        parser.error("--skin-relief must be in [0,1]")
    out = args.out or args.passes
    out.mkdir(parents=True, exist_ok=True)
    filaments = Filaments(args.cache, args.passes, args.library, args.ss, args.strength)
    processor = agx()
    device = oidn.NewDevice()
    oidn.CommitDevice(device)
    try:
        for path in sorted(args.passes.glob("*.exr")):
            gain = filaments.gain(int(path.stem))
            resolve(path, device, processor, args.grain, gain, lashes=args.lash_detail,
                    shoulder=args.shoulder, skin_relief=args.skin_relief).save(out / (path.stem + ".png"))
    finally:
        oidn.ReleaseDevice(device)
