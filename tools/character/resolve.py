"""Resolve a Cycles multilayer sequence with AgX and geometry-guided OIDN filtering."""

from pathlib import Path
import os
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


def resolve(path, device, processor, grain):
    with OpenEXR.File(str(path), separate_channels=True) as exr:
        channels = exr.channels()

        def get(name, axes="RGB"):
            return np.stack([channels[f"ViewLayer.{name}.{c}"].pixels for c in axes], -1).astype("f")

        color = get("Combined")
        normal = get("Denoising Normal", "XYZ")
        albedo = get("Denoising Albedo")
    processor.applyRGB(color)
    np.clip(color, 0, 1, out=color)
    result = np.empty_like(color)
    h, w = color.shape[:2]
    handle = oidn.NewFilter(device, "RT")
    try:
        for key, a in [("color", color), ("albedo", albedo), ("normal", normal), ("output", result)]:
            oidn.SetSharedFilterImage(handle, key, a, oidn.FORMAT_FLOAT3, w, h)
        oidn.CommitFilter(handle)
        oidn.ExecuteFilter(handle)
        error = oidn.GetDeviceError(device)
        if error or not np.isfinite(result).all() or np.max(result) == 0:
            raise RuntimeError(f"{path}: OIDN failed ({error})")
    finally:
        oidn.ReleaseFilter(handle)
    rgb = (1 - grain) * result + grain * color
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
            resolve(path, device, processor, grain).save(dst / (path.stem + ".png"))
    finally:
        oidn.ReleaseDevice(device)
