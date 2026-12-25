"""Compare fixed-pose masks from 'review.cjs OUTPUT tiers' against the WebGL film preview."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

out = Path(sys.argv[1])
info = json.loads((out / "tiers.json").read_text())
data = {}
for tier in ["film", "studio", "game", "mobile"]:
    im = np.asarray(Image.open(out / (tier + ".png")).convert("RGB"), dtype=np.int16)
    # Use the row background and omit rows crossing the sloping ground edge.
    mask = np.max(abs(im - im[:, :1]), axis=-1) > 6
    horizon = np.max(abs(im[:, 0] - im[:, -1]), axis=-1) > 3
    mask[horizon] = False
    if tier == "film":
        reference, base = mask, im
    if im.shape != base.shape or not mask.any():
        raise ValueError("Expected nonempty registered portraits")
    common = mask & reference
    union = mask | reference
    rows, cols = np.where(mask)
    data[tier] = dict(
        silhouetteIoU=round(float(common.sum() / union.sum()), 4),
        meanAbsRGB8OnOverlap=round(float(abs(im - base)[common].mean()), 2),
        width=int(np.ptp(cols) + 1),
        height=int(np.ptp(rows) + 1),
    )
print(json.dumps(dict(sourceCommit=info["commit"], measurements=data), indent=2))
