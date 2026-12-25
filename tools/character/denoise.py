"""Optional OIDN pass for Blender builds lacking a denoiser. Process display-referred PNGs."""

from pathlib import Path
import sys
import numpy as np
from PIL import Image
import oidn

source, output = map(Path, sys.argv[1:3])
output.mkdir(exist_ok=True, parents=True)
device = oidn.NewDevice()
oidn.CommitDevice(device)
for p in sorted(source.glob("*.png")):
    pixels = np.array(Image.open(p).convert("RGB"), dtype=np.float32) / 255
    result = np.empty_like(pixels)
    h, w = pixels.shape[:2]
    f = oidn.NewFilter(device, "RT")
    for k, image in [("color", pixels), ("output", result)]:
        oidn.SetSharedFilterImage(f, k, image, oidn.FORMAT_FLOAT3, w, h)
    oidn.CommitFilter(f)
    oidn.ExecuteFilter(f)
    if not np.isfinite(result).all() or np.max(result) == 0:
        raise RuntimeError(oidn.GetDeviceError(device))
    oidn.ReleaseFilter(f)
    Image.fromarray(np.clip(result * 255 + 0.5, 0, 255).astype(np.uint8)).save(output / p.name)
oidn.ReleaseDevice(device)
