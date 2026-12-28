"""Register scan detail to the ICT skin tile. No head mesh or baked light is transferred.

Run with the directory containing the original CC BY 3.0 scan maps from
three.js r170. See assets/character/NOTICE.md for attribution.
"""

from hashlib import sha256
from pathlib import Path
import sys

import numpy as np
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
from PIL import Image

source = Path(sys.argv[1])
out = Path(__file__).resolve().parents[2] / "assets/character"


def read(name, checksum):
    path = source / name
    if sha256(path.read_bytes()).hexdigest() != checksum:
        raise ValueError(f"Unexpected source {path}")
    return np.asarray(Image.open(path), np.float32) / 255


color = read("Map-COL.jpg", "e976d73b31407f8d0967412bf468019ed26a5d5a32cf5811aabff7e816458a65")
disp = read(
    "Infinite-Level_02_Disp_NoSmoothUV-4096.jpg",
    "937dea3ab1adea4624c9743ea0653fcb022235e6dcdebfb6e739b93f9d2a5cef",
)
spec = read("Map-SPEC.jpg", "cbb96b60e355b804d9b6c7338372d13ec8cc7adf664f50a00a3d32c66afd293a")

# Correspondences in the left half of the 1024 px charts. Reflect around the
# sagittal plane, but sample the complete source to retain local asymmetry.
anchors = np.array(
    [
        [512, 0, 512, 160],
        [512, 191, 512, 264],
        [512, 285, 512, 306],
        [512, 402, 512, 395],
        [512, 469, 512, 430],
        [512, 501, 512, 462],
        [512, 544, 512, 475],
        [512, 623, 512, 483],
        [512, 656, 512, 496],
        [512, 735, 512, 585],
        [512, 1010, 512, 786],
        [249, 209, 378, 292],
        [305, 190, 402, 267],
        [362, 190, 430, 260],
        [425, 196, 462, 262],
        [471, 203, 490, 276],
        [322, 288, 399, 307],
        [363, 284, 438, 294],
        [411, 292, 466, 306],
        [363, 295, 438, 319],
        [443, 468, 477, 420],
        [410, 406, 469, 397],
        [398, 571, 457, 477],
        [434, 520, 470, 467],
        [480, 502, 498, 461],
        [456, 652, 487, 494],
        [143, 296, 341, 301],
        [178, 477, 334, 393],
        [214, 647, 350, 545],
        [355, 742, 412, 613],
        [85, 72, 274, 186],
        [82, 900, 250, 700],
        [312, 51, 395, 179],
        [50, 440, 260, 383],
    ],
    float,
)
p = anchors[anchors[:, 0] != 512].copy()
p[:, [0, 2]] = 1024 - p[:, [0, 2]]
anchors = np.vstack([anchors, p])
field = RBFInterpolator(anchors[:, :2], anchors[:, 2:], smoothing=75)
y, x = np.mgrid[:129, :129]
xy = field(np.stack([x, y], axis=-1).reshape(-1, 2) * 8).reshape(129, 129, 2)
coords = np.stack([zoom(xy[:, :, c], 2048 / 129, order=3) for c in [1, 0]])
y, x = np.ogrid[:2048, :2048]
x = x * 0.5
y = y * 0.5


def ramp(z):
    z = np.clip(z, 0, 1)
    return z * z * (3 - 2 * z)


dx = np.abs(x - 512)
face = ramp((410 - dx) / 120) * ramp((y - 21) / 85) * ramp((852 - y) / 136)
# The lowermost ICT rows cover the whole neck. Map the shorter run to
# the shaved area under the scan's beard and stop before its chest cutout.
# Feather the lateral boundary so the chart can still meet the nape.
neck = ramp((y - 778) / 101) * ramp((999 - y) / 32) * ramp((312 - dx) / 110)
coords[0] += neck * (765 + (y - 893) * 1.16 - coords[0])
coords[1] += neck * (512 + (x - 512) * 0.86 - coords[1])
weight = face + (1 - face) * neck * 0.91
# The source scan has shut lids. The ICT rig supplies the commissures,
# eyelid margins and lip surface, including the open mouth interior.
# Keep both brow regions clear for the character’s own hair.
weight *= ramp((np.hypot((dx - 153) / 156, (y - 230) / 97) - 0.95) * 2.8)
weight *= ramp((np.hypot(dx / 110, (y - 577) / 86) - 0.9) * 2)
weight *= ramp((np.hypot(dx / 66, (y - 450) / 28) - 0.89) * 2)


def sample(a, k):
    return map_coordinates(a, coords * k, order=1, mode="nearest")


# Remove broad lighting and base pigment so tone and undertone stay editable.
log = np.log(np.maximum(color, 0.065))
contrast = log - gaussian_filter(log, (18, 18, 0))
maps = []
for i in range(3):
    detail = sample(contrast[:, :, i], 1)
    maps.append(128 * np.exp(np.clip(detail, -0.40, 0.24) * weight * 0.96))
# Remove low frequencies from displacement to avoid changing facial structure.
height = disp - gaussian_filter(disp, 9)
height = sample(height, 4) * weight
maps.append(128 + np.clip(height * 2250, -119, 119))

# The scan's specular photograph provides relative variation. Suppress pixel
# noise and attenuate the donor's moustache and beard before quantization.
specular = spec @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
specular = sample(gaussian_filter(specular, 2.5), 1)
beard = ramp((y - 478) / 55) * ramp((771 - y) / 100) * ramp((228 - dx) / 105)
specular_weight = weight * (1 - beard)
# Neutral sits near the scan's median. Clamp the dark and bright tails so
# hairs and glints do not define the material response of every character.
reflectance = 128 + np.interp(specular, [0.10, 0.25, 0.49], [-57, 0, 44]) * specular_weight

# Use lossless PNGs. The scalar map is separate from colour to avoid
# alpha premultiplication in web decoders.
for name, data in [
    ("pigment", np.stack(maps[:3], -1)),
    ("relief", maps[3]),
    ("reflectance", reflectance),
]:
    Image.fromarray(np.round(data).astype("uint8")).save(out / (name + ".png"), compress_level=8)
