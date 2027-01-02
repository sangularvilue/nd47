"""Resolve a Cycles multilayer sequence with AgX and geometry-guided OIDN filtering."""

from pathlib import Path
import os
import ctypes
import sys

import numpy as np
import oidn
import OpenEXR
import PyOpenColorIO as ocio
from PIL import Image


def agx():
    config = ocio.Config.CreateFromFile(
        os.environ.get("OCIO", "/usr/share/blender/datafiles/colormanagement/config.ocio")
    )
    display = ocio.DisplayViewTransform(
        src=config.getRoleColorSpace("scene_linear"), display="sRGB", view="AgX"
    )
    pipeline = ocio.LegacyViewingPipeline()
    pipeline.setDisplayViewTransform(display)
    pipeline.setLooksOverride("AgX - Medium High Contrast")
    pipeline.setLooksOverrideEnabled(True)
    return pipeline.getProcessor(config, config.getCurrentContext()).getDefaultCPUProcessor()


def strand_gain(strands):
    """Restore local pigment contrast lost to the radiance denoiser."""
    # R is the per-lock absorption tint, G the fibre's random colour ramp
    # coordinate, B the coverage of hair curves in this pixel. All three
    # have been integrated through the same lens as the noisy beauty pass.
    tint, variation, coverage = np.moveaxis(strands, -1, 0)
    coverage = np.clip(coverage, 0, 1)

    def lowpass(a, weight, stride=1):
        for axis in (0, 1):
            width = [(0, 0)] * 2
            width[axis] = (stride, stride)
            padded = np.pad(a, width, mode="edge")
            a = a * (1 - 2 * weight) + weight * (
                padded.take(range(a.shape[axis]), axis)
                + padded.take(range(2 * stride, a.shape[axis] + 2 * stride), axis)
            )
        return a

    field = 0.74 * tint + 0.52 * variation
    local = lowpass(field, 0.104)
    mask = lowpass(coverage, 0.104)
    # Divide out the low frequencies already present in the shaded locks.
    # Filter premultiplied quantities separately to avoid a dark silhouette.
    broad = lowpass(lowpass(local, 0.25), 0.25, 2)
    weight = lowpass(lowpass(mask, 0.25), 0.25, 2)
    ratio = (local * weight + 0.014) / (broad * mask + 0.014)
    return 1 + coverage * np.clip(0.35 * np.log(np.maximum(ratio, 0.01)), -0.29, 0.32)


def skin_gain(skin, relief_strength=1.0):
    """Recover microcontrast from lens-filtered pigment and relief, only on skin."""
    if not 0 <= relief_strength <= 1:
        raise ValueError("Skin relief strength must be in [0, 1]")
    # The AOV is premultiplied by visible coverage. Smooth all three
    # channels together, then normalize to avoid a halo at silhouettes.
    broad = skin
    for axis in (0, 1):
        padding = [(0, 0)] * 3
        padding[axis] = (2, 2)
        padded = np.pad(broad, padding, mode="edge")
        start = np.arange(skin.shape[axis])
        broad = sum(padded.take(start + i, axis) * w
                    for i, w in enumerate((1, 4, 6, 4, 1))) / 16
    albedo, relief, alpha = np.moveaxis(skin, -1, 0)
    base, height, coverage = np.moveaxis(broad, -1, 0)
    # Gradual suppression at hair, nostril, mouth and eyelid boundaries.
    mask = np.clip((np.minimum(alpha, coverage) - 0.65) / 0.35, 0, 1)
    pigment = (albedo * coverage - base * alpha) / (base * alpha + 0.06)
    detail = relief * coverage - height * alpha
    return 1 + mask * np.clip(0.24 * pigment + 0.62 * relief_strength * detail, -0.115, 0.095)


def add_reflection(color, reflected, coverage):
    """Sum two Fresnel-weighted linear samples from the same camera and shutter."""
    if reflected.shape != color.shape or coverage.shape != color.shape[:2]:
        raise ValueError("Reflection and transmission must share the same sensor crop")
    if not np.isfinite(reflected).all() or np.min(reflected) < 0:
        raise ValueError("Invalid corneal radiance")
    # Both passes use identical camera samples. A bright response off the eye
    # indicates a mismatched frame or a leaking reflection-only material.
    if np.max(reflected[coverage <= 0], initial=0) > 0.001:
        raise ValueError("Reflection outside the visible eye")
    return color + reflected


def lash_gain(mask):
    """Restore contrast only on visible, locally isolated lash samples."""
    if mask.ndim != 2 or not np.isfinite(mask).all():
        raise ValueError("Invalid lash coverage")
    visible = np.clip(mask, 0, 1)
    # A broad solid line is already retained by the denoiser. Keep the
    # root line neutral and avoid a light fringe outside the shafts.
    broad = visible
    for axis in (0, 1):
        padding = [(0, 0), (0, 0)]
        padding[axis] = (2, 2)
        padded = np.pad(broad, padding, mode="edge")
        index = np.arange(mask.shape[axis])
        broad = sum(padded.take(index + i, axis) * w
                    for i, w in enumerate((1, 4, 6, 4, 1))) / 16
    # Suppress isolated Monte Carlo hits. A shaft should continue in
    # roughly opposite directions, even when it crosses pixel corners.
    padded = np.pad(visible, 1, mode="edge")
    h, w = visible.shape
    def neighbor(i, j):
        return padded[1+i:1+i+h, 1+j:1+j+w]
    along = np.maximum.reduce([
        (neighbor(i, j) * neighbor(-i, -j)) ** 0.5
        for i, j in ((1, 0), (0, 1), (1, -1), (1, 1))
    ])
    stable = np.minimum(visible, 0.36 * visible + 0.64 * along)
    return 1 - np.clip((stable - broad) * 0.47, 0, 0.18)


def enable_hdr(handle):
    # The pinned oidn 1.4.3 Python wrapper omits this public C API call.
    setter = oidn.__lib_oidn.oidnSetFilter1b
    setter.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_bool]
    setter.restype = None
    setter(handle, b"hdr", True)


def pigment_shoulder(rgb, gain):
    """Apply strand contrast in display log odds while retaining channel ratios.

    Map peak m to m*g/(1-m+m*g). For a positive multiplier g the
    mapped peak stays in [0,1]. Uncovered pixels have g=1. Use the same
    scale on every channel to keep warm glints from clipping red first.
    """
    if gain.shape != rgb.shape[:2] or not np.isfinite(gain).all() or np.any(gain <= 0):
        raise ValueError("Expected a finite, positive strand gain per pixel")
    peak = np.clip(np.max(rgb, axis=-1), 0, 1)
    return gain / (1 + peak * (gain - 1))


def resolve(path, device, processor, grain, gain=None, reflection=None, *, linear=False,
            lashes=False, shoulder=False, skin_relief=1.0):
    with OpenEXR.File(str(path), separate_channels=True) as exr:
        channels = exr.channels()

        def get(name, axes="RGB"):
            return np.stack([channels[f"ViewLayer.{name}.{c}"].pixels for c in axes], -1).astype(
                "f"
            )

        color = get("Combined")
        if reflection is not None:
            with OpenEXR.File(str(reflection), separate_channels=True) as specular:
                pixels = specular.channels()
                reflected = np.stack([pixels[c].pixels for c in "RGB"], -1).astype("f")
            color = add_reflection(color, reflected, get("Eye")[:, :, 0])
        normal = get("Denoising Normal", "XYZ")
        albedo = get("Denoising Albedo")
        if gain is None and "ViewLayer.Strand.B" in channels:
            gain = strand_gain(get("Strand"))
        # Keep skin and lash detail independent of the strand response.
        pigment = gain if shoulder else None
        if shoulder:
            if pigment is None:
                raise ValueError("Pigment shoulder requires strand data")
            gain = None
        if lashes:
            if "ViewLayer.Lash.R" not in channels:
                raise ValueError("Render the Lash pass before applying lash contrast")
            lash = lash_gain(channels["ViewLayer.Lash.R"].pixels.astype("f"))
            gain = lash if gain is None else gain * lash
        if "ViewLayer.Skin.B" in channels:
            skin = skin_gain(get("Skin"), skin_relief)
            gain = skin if gain is None else gain * skin
    if not linear:
        processor.applyRGB(color)
        np.clip(color, 0, 1, out=color)
    result = np.empty_like(color)
    h, w = color.shape[:2]
    handle = oidn.NewFilter(device, "RT")
    try:
        for key, a in [
            ("color", color),
            ("albedo", albedo),
            ("normal", normal),
            ("output", result),
        ]:
            oidn.SetSharedFilterImage(handle, key, a, oidn.FORMAT_FLOAT3, w, h)
        if linear:
            enable_hdr(handle)
        oidn.CommitFilter(handle)
        oidn.ExecuteFilter(handle)
        error = oidn.GetDeviceError(device)
        if error or not np.isfinite(result).all() or np.max(result) == 0:
            raise RuntimeError(f"{path}: OIDN failed ({error})")
    finally:
        oidn.ReleaseFilter(handle)
    rgb = (1 - grain) * result + grain * color
    if linear:
        processor.applyRGB(rgb)
        np.clip(rgb, 0, 1, out=rgb)
    if pigment is not None:
        rgb *= pigment_shoulder(rgb, pigment)[:, :, None]
    if gain is not None:
        if gain.shape != (h, w) or not np.isfinite(gain).all():
            raise ValueError(f"Invalid projected strand gain for {path}")
        rgb *= gain[:, :, None]
    return Image.fromarray(np.clip(rgb * 255 + 0.5, 0, 255).astype(np.uint8))


if __name__ == "__main__":
    src, dst = map(Path, sys.argv[1:3])
    dst.mkdir(parents=True, exist_ok=True)
    grain = float(sys.argv[3]) if len(sys.argv) > 3 else 0.07
    if not 0 <= grain <= 1:
        raise ValueError("Retained raw sample fraction must be in [0,1]")
    processor = agx()
    device = oidn.NewDevice()
    oidn.CommitDevice(device)
    try:
        files = sorted(src.glob("*.exr"))
        if not files:
            raise FileNotFoundError(f"No EXR passes in {src}")
        for path in files:
            reflection = Path(sys.argv[4]) / path.name if len(sys.argv) > 4 else None
            resolve(
                path, device, processor, grain, reflection=reflection,
                linear=os.getenv("CHARACTER_LINEAR") == "1",
                lashes=os.getenv("CHARACTER_LASH_DETAIL") == "1",
            ).save(
                dst / (path.stem + ".png")
            )
    finally:
        oidn.ReleaseDevice(device)
