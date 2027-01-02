"""Compare rendered dark patches to projected pupils in the §154 expression crop."""
from pathlib import Path
import json
import sys
import numpy as np
from PIL import Image, ImageDraw

from eye_motion import measure, summarize
from seat import measure as seat

work = Path(sys.argv[1])
cache = work / "cache"
sensor = 544
frames = list(range(204, 228))
assert json.loads((cache / "scene.json").read_text())["sourceFrames"] == [0, *frames]
samples = measure(cache, work / "png", 1, 25, expression_sensor=sensor)
report = summarize(samples, 204)
report["sensor"] = sensor
report["samples"] = []
# Use the same left-to-right order as seat.py, irrespective of export traversal.
parts = json.loads((cache / "scene.json").read_text())
head = next(i for i, m in enumerate(parts["meshes"]) if m["name"] == "head")
eye_indices = [i for i, m in enumerate(parts["meshes"]) if m["name"] == "iris"]
mat = np.reshape(parts["frames"][0], (-1, 4, 4)).swapaxes(1, 2)
order = np.argsort((np.linalg.inv(mat[head]) @ mat[eye_indices])[:, 0, 3])
del parts
selected = [209, 218, 227]
scale = 4
sheet = Image.new("RGB", (scale * 176, scale * 42 * len(selected)), "#131719")
for row, entry in enumerate(seat(cache, selected, sensor)["frames"]):
    frame = entry["frame"]
    slot = frame - 204
    image = Image.open(work / "png" / f"{slot + 1:04d}.png").convert("RGB")
    points = []
    for index, observation in zip(order, entry["eyes"]):
        pupil = np.array(observation["pupilPx"])
        centre = np.array(observation["lidCenterPx"])
        obs = samples[slot, index]
        measured = pupil + obs[5:7] - obs[3:5]
        points.append((centre, pupil, measured))
        observation["renderedOffsetPx"] = (measured - centre).round(2).tolist()
        observation["pupilVisible"] = round(float(obs[1]), 3)
    report["samples"].append(entry)
    for k, (centre, pupil, measured) in enumerate(points):
        # Register to the aperture centroid, using only integer image shifts.
        origin = np.rint(centre).astype(int) - [38, 21]
        x, y = origin - [136, 136]
        crop = image.crop((x, y, x + 76, y + 42)).resize((76 * scale, 42 * scale), Image.Resampling.NEAREST)
        draw = ImageDraw.Draw(crop)
        px, py = scale * (pupil - origin)
        mx, my = scale * (measured - origin)
        draw.ellipse((px - 9, py - 9, px + 9, py + 9), outline="#70f2db", width=2)
        draw.ellipse((mx - 3, my - 3, mx + 3, my + 3), fill="#ffb451")
        sheet.paste(crop, ((22 + 77 * k) * scale, row * 42 * scale))
    ImageDraw.Draw(sheet).text((24, (row * 42 + 19) * scale), str(frame), fill="white", font_size=20)
sheet.save(work / "pupils.png")
(work / "pupils.json").write_text(json.dumps(report, indent=2, allow_nan=False) + "\n")
