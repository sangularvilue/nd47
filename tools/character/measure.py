"""Read the exported motion itself, not control weights. Signed gaps in local mm."""

import gzip
import json
from pathlib import Path
import sys
import numpy as np

root = Path(__file__).resolve().parents[2] / "assets/character"
src = Path(sys.argv[1])
scene = json.loads((src / "scene.json").read_text())
head = next(m for m in scene["meshes"] if m["name"] == "head")
if "sourceIds" in head:
    ids = np.asarray(head["sourceIds"])
    n = len(ids)
else:
    with gzip.open(root / "face0.bin.gz") as f:
        header = json.loads(f.read(int.from_bytes(f.read(4), "little")))
        dtype, offset, n = header["arrays"]["src"]
        ids = np.frombuffer(f.read(), dtype, n, offset)
clip = scene.get("clip") or json.loads((root / "cart.json").read_text())
v = np.memmap(src / "face.bin", np.float32, mode="r", shape=(len(scene["frames"]), n, 3))


def point(i):
    return v[:, np.nonzero(ids == i)[0][0], :] * 1000


def gap(upper, lower):
    return point(upper)[:, 1] - point(lower)[:, 1]


lip = gap(5533, 5517)
flanks = [gap(6216, 6470), gap(5711, 5966)]
left = (gap(3751, 3732) + gap(3756, 3725)) / 2
right = (gap(1542, 1511) + gap(1537, 1518)) / 2


def val(x):
    return round(float(x), 2)


phones = []
contacts = []
for a, b, phone in clip["phones"] if scene.get("mode", "Talk") == "Talk" else []:
    if phone in ("B", "P", "M"):
        i = min(len(v) - 1, round((a + b) * 0.5 * scene["fps"]))
        contacts.append(i)
        phones.append(
            dict(
                second=round(i / scene["fps"], 3),
                phone=phone,
                gap=val(lip[i]),
                left=val(flanks[0][i]),
                right=val(flanks[1][i]),
            )
        )
blink = []
frames = []
for i in range(1, len(left) - 1):
    if left[i] < 3 and left[i - 1] > left[i] <= left[i + 1]:
        frames.append(i)
        blink.append(
            dict(second=round(i / scene["fps"], 3), left=val(left[i]), right=val(right[i]))
        )
extra = {}
if "--visibility" in sys.argv:
    from aperture import visibility

    extra["exposureMm2"] = visibility(scene, v, sorted(set([0, *frames])))
if "--workshop" in sys.argv or "--portrait" in sys.argv:
    from aperture import visible_mouth

    maximum = int(np.argmax(lip))
    from optics import PORTRAIT, WORKSHOP

    for name, camera in (("workshop", WORKSHOP), ("portrait", PORTRAIT)):
        if "--" + name not in sys.argv:
            continue
        extra[name + "Mouth"] = dict(
            pixels=384,
            samplesPerPixel=16,
            closed=visible_mouth(scene, v, contacts, offset=camera),
            maxGapControl=visible_mouth(scene, v, [maximum], offset=camera)[0],
        )
print(
    json.dumps(
        dict(
            fps=scene["fps"],
            frames=len(v),
            name=scene["recipe"]["name"],
            medianEyeGap=[val(np.median(x)) for x in (left, right)],
            maximumLipGap=val(lip.max()),
            closures=phones,
            blinks=blink,
            **extra,
        ),
        indent=2,
    )
)
