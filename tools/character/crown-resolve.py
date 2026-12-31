"""Resolve the fixed Cycles sensor crops individually without temporal blending."""
from pathlib import Path
import sys

import numpy as np
import oidn
from PIL import Image


def resolve(device, src, dst):
    with Image.open(src) as image:
        color = np.asarray(image.convert("RGB"), dtype="f") / 255
    h, w, _ = color.shape
    output = np.empty_like(color)
    handle = oidn.NewFilter(device, "RT")
    try:
        for key, data in [("color", color), ("output", output)]:
            oidn.SetSharedFilterImage(handle, key, data, oidn.FORMAT_FLOAT3, w, h)
        oidn.CommitFilter(handle)
        oidn.ExecuteFilter(handle)
        error = oidn.GetDeviceError(device)
        if error or not np.isfinite(output).all() or np.max(output) == 0:
            raise RuntimeError(f"{src}: OIDN failed ({error})")
        rgb = 0.91 * output + 0.09 * color
        Image.fromarray(np.clip(rgb * 255 + 0.5, 0, 255).astype(np.uint8)).save(dst)
    finally:
        oidn.ReleaseFilter(handle)


def run(work):
    device = oidn.NewDevice()
    oidn.CommitDevice(device)
    try:
        for side in ("before", "after"):
            dest = work / "resolved" / side
            dest.mkdir(parents=True, exist_ok=True)
            for i in range(1, 25):
                name = f"{i:04d}.png"
                resolve(device, work / side / name, dest / name)
    finally:
        oidn.ReleaseDevice(device)


if __name__ == "__main__":
    run(Path(sys.argv[1]))
