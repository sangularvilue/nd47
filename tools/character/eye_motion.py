"""Check the visible pupil against Reed's rendered portrait, in source frame numbers.

A pinhole depth test ignores lashes, transparent tear lines and lens blur.
Dark pixels are a separate image measurement, susceptible to shadows and lashes.
"""

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image

from aperture import depth
from optics import LENS, PORTRAIT, SENSOR


def dark_centre(gray, globe):
    """Locate a pupil-sized dark patch without using the predicted iris position."""
    # At 384px the pupil spans ~26 square pixels. Use the darkest half of that area
    # around the projected socket, allowing for highlights and lid overlap.
    scale = len(gray) / 384
    radius = round(10 * scale)
    x, y = np.rint(globe).astype(int) - radius
    crop = gray[y : y + 2 * radius, x : x + 2 * radius]
    if min(x, y) < 0 or crop.shape != (2 * radius, 2 * radius):
        raise ValueError("Eye outside portrait crop")
    k = round(13 * scale**2) - 1
    threshold = np.partition(crop.ravel(), k)[k]
    j, i = np.where(crop <= threshold)
    return np.array([x + i.mean(), y + j.mean()]) + 0.5


def project(points, camera, basis, size):
    p = (points - camera) @ basis
    inv = -1 / p[:, 2:]
    return np.c_[size / 2 + p[:, :2] * inv * (size * LENS / SENSOR), inv]


def observe(gray, skin, iris, triangles, eye, camera, basis, side, kappa=0.049):
    size = len(gray)
    focal = size * LENS / SENSOR
    rotation, origin = eye[:3, :3], eye[:3, 3]
    cap = project(iris @ rotation.T + origin, camera, basis, size)
    tip = cap[np.argmax(iris[:, 2]), :2]
    globe = project(origin[None], camera, basis, size)[0, :2]
    # Use 16 subpixel samples per output pixel, matching visible_mouth.
    radius = int(np.ceil(np.max(abs(cap[:, :2] - tip)))) + 1
    offset = np.r_[tip, 0]
    front = depth(cap[triangles] - offset, 0, radius, radius, 0.25)
    lids = depth(skin - offset, 0, radius, radius, 0.25)
    y, x = np.where(np.isfinite(front))
    shown = front[y, x] > lids[y, x]
    # Recover local XY from reciprocal camera depth and use face.mjs's
    # texture radius and 40.6% dark core to distinguish pupil from iris.
    xy = tip - radius + (np.c_[x, y] + 0.5) / 4 - size / 2
    rays = np.c_[xy / focal, -np.ones(len(x))] @ basis.T
    local = (camera - origin + rays / front[y, x, None]) @ np.linalg.inv(rotation).T
    pupil = np.linalg.norm(local[:, :2], axis=1) <= 0.006125 * 0.406
    # The rig offsets the optical axis outward. Undo that before comparing
    # the visual axis to the direction of the portrait lens.
    visual = rotation @ [-side * np.sin(kappa), 0, np.cos(kappa)]
    target = camera - origin
    angle = np.arctan2(np.linalg.norm(np.cross(visual, target)), visual @ target)
    return (
        shown.sum() / 16,
        shown[pupil].mean(),
        np.degrees(angle),
        *(tip - globe),
        *(dark_centre(gray, globe) - globe),
    )


def peak_luma(gray, centre):
    """Brightest four pixels within the central ~4 mm radius of a projected iris."""
    radius = round(len(gray) * 0.012)
    x, y = np.rint(centre).astype(int) - radius
    values = gray[y:y + 2 * radius, x:x + 2 * radius]
    if min(x, y) < 0 or values.shape != (2 * radius, 2 * radius):
        raise ValueError("Highlight outside sensor")
    v, u = np.indices(values.shape)
    inside = (u + x + 0.5 - centre[0])**2 + (v + y + 0.5 - centre[1])**2 <= radius**2
    return float(np.partition(values[inside], -4)[-4:].mean())


def portrait_luma(image, size, eye_crop=False, *, expression=False):
    """Restore Cycles sensor coordinates before comparing a crop with the 3D pose."""
    gray = np.asarray(image.convert("L"))
    if eye_crop and expression:
        raise ValueError("Choose one sensor crop")
    if eye_crop or expression:
        # Cycles truncates each normalized border before extracting the rows.
        left, right, bottom, top = (0.25, 0.75, 0.20, 0.75) if expression else (0.30, 0.70, 0.44, 0.64)
        x0, x1 = int(left * size), int(right * size)
        y0, y1 = size - int(top * size), size - int(bottom * size)
        if gray.shape != (y1 - y0, x1 - x0):
            raise ValueError("Unexpected Cycles sensor crop")
        canvas = np.full((size, size), 255, np.uint8)
        canvas[y0:y1, x0:x1] = gray
        return canvas
    if image.size != (size, size) or size < 192:
        raise ValueError("Expected same-size square portrait PNGs at least 192px wide")
    return gray


def measure(cache, passes, first, stop, eye_sensor=None, highlight=False, *, expression_sensor=None):
    scene = json.loads((cache / "scene.json").read_text())
    # Older caches predate the calibration record and used 0.049 radians.
    kappa = scene.get("optics", {}).get("angleKappa", 0.049)
    parts = scene["meshes"]
    head = next(i for i, part in enumerate(parts) if part["name"] == "head")
    frames = np.asarray(scene["frames"]).reshape(len(scene["frames"]), -1, 4, 4).swapaxes(2, 3)
    eye_ids = [i for i, part in enumerate(parts) if part["name"] == "iris"]
    if len(eye_ids) != 2 or not 0 <= first < stop <= len(frames):
        raise ValueError("Expected two iris caps and a valid portrait range")
    skin = parts[head]
    faces = np.memmap(
        cache / "face.bin", np.float32, mode="r", shape=(len(frames), len(skin["sourceIds"]), 3)
    )
    ix = np.asarray(skin["ix"][: skin["groups"][0]["count"]]).reshape(-1, 3)
    camera = frames[0, head, :3, 3] - [0, 0.022, 0] + PORTRAIT
    back = PORTRAIT / np.linalg.norm(PORTRAIT)
    right = np.cross([0, 1, 0], back)
    right /= np.linalg.norm(right)
    basis = np.stack([right, np.cross(right, back), back], axis=1)
    caps = {
        i: (
            np.asarray(parts[i]["positions"]).reshape(-1, 3),
            np.asarray(parts[i]["ix"]).reshape(-1, 3),
        )
        for i in eye_ids
    }
    observations = []
    size = eye_sensor or expression_sensor
    for frame in range(first, stop):
        with Image.open(passes / f"{frame:04d}.png") as image:
            size = size or image.width
            gray = portrait_luma(image, size, eye_sensor is not None, expression=expression_sensor is not None)
        h = frames[frame, head]
        world = faces[frame] @ h[:3, :3].T + h[:3, 3]
        skin_triangles = project(world, camera, basis, size)[ix]
        eyes = []
        for i, (iris, tri) in caps.items():
            eye = frames[frame, i]
            side = np.sign((np.linalg.inv(h) @ eye)[0, 3])
            sample = observe(gray, skin_triangles, iris, tri, eye, camera, basis, side, kappa)
            if highlight:
                centre = project(eye[:3, 3][None], camera, basis, size)[0, :2]
                sample += (peak_luma(gray, centre + sample[3:5]),)
            eyes.append(sample)
        observations.append(eyes)
    return np.asarray(observations)


def summarize(data, first):
    """Use only well-exposed eyes. Track binocular motion relative to each globe."""
    area, pupil, angle = data[:, :, :3].transpose(2, 0, 1)
    predicted, rendered = data[:, :, 3:5], data[:, :, 5:7]
    visible = (pupil >= 0.75).all(1)
    pairs = visible[1:] & visible[:-1]
    if not pairs.any():
        raise ValueError("Need consecutive frames with both pupils visible")
    step = np.linalg.norm(np.diff(predicted.mean(axis=1), axis=0), axis=1)
    differences = np.linalg.norm((rendered - predicted)[visible], axis=2)
    best = int(np.argmax(np.where(pairs, step, -1)))
    correlation = []
    for axis in (0, 1):
        x = predicted[visible, :, axis].mean(1)
        y = rendered[visible, :, axis].mean(1)
        value = np.corrcoef(x, y)[0, 1] if np.ptp(x) and np.ptp(y) else None
        correlation.append(None if value is None else round(float(value), 3))
    return dict(
        first=first,
        last=first + len(data) - 1,
        irisHiddenBoth=(np.flatnonzero((area == 0).all(1)) + first).tolist(),
        bothPupilsAtLeast75Percent=int(visible.sum()),
        medianLensAngleDegrees=round(float(np.median(angle[visible])), 2),
        maxLensAngleDegrees=round(float(np.max(angle[visible])), 2),
        darkCentreCorrelationXY=correlation,
        darkCentreErrorMedianPx=round(float(np.median(differences)), 2),
        darkCentreErrorP95Px=round(float(np.percentile(differences, 95)), 2),
        visiblePairs=int(pairs.sum()),
        medianPupilStepPx=round(float(np.median(step[pairs])), 3),
        pupilStepOverOnePxAt=(np.flatnonzero(pairs & (step > 1)) + first + 1).tolist(),
        peakPupilStepPx=round(float(step[best]), 2),
        peakAtFrame=first + best + 1,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("passes", type=Path)
    parser.add_argument("--first", type=int, default=50)
    parser.add_argument("--stop", type=int, default=236)
    args = parser.parse_args()
    data = measure(args.cache, args.passes, args.first, args.stop)
    print(json.dumps(summarize(data, args.first), indent=2, allow_nan=False))
