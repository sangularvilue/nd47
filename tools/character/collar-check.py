"""Verify both panels, timing and trim of the short collar review."""
import argparse
import json
import subprocess

import numpy as np

from verify_movie import MEDIA, ROOT, RATE, FIRST, SIZE


def frames(name, width):
    path = MEDIA / name
    out = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", path, "-an", "-f", "rawvideo", "-pix_fmt", "gray", "-"]
    )
    return np.frombuffer(out, np.uint8).reshape(-1, SIZE, width)


def sound(path, start):
    out = subprocess.check_output([
        "ffmpeg", "-v", "error", "-ss", str(start), "-i", path, "-vn", "-ar", "16000",
        "-ac", "1", "-f", "s16le", "-"
    ])
    return np.frombuffer(out, "<i2")[:16000].astype(float)


def verify(measured=False):
    stem = "measured" if measured else "collar"
    paired = frames(stem + "-comparison.mp4", 2 * SIZE)
    current = frames(stem + ".mp4", SIZE)
    earlier = frames("collar.mp4", SIZE) if measured else frames("settled.mp4", SIZE)[110 - FIRST:134 - FIRST]
    if len(paired) != RATE or len(current) != RATE:
        raise ValueError("Expected one second at 24 fps")
    error = np.abs(paired.astype(np.int16) - np.concatenate((current, earlier), axis=2))
    maximum = error.reshape(RATE, SIZE, 2, SIZE).mean(axis=(1, 3)).max(axis=0)
    if np.any(maximum > 2):
        raise ValueError(f"Panel mismatch {maximum}")
    reference = sound(ROOT / "assets/character/cart.ogg", 110 / RATE)
    results = {}
    for name in (stem + ".mp4", stem + "-comparison.mp4"):
        info = json.loads(subprocess.check_output([
            "ffprobe", "-v", "error", "-select_streams", "v:0", "-show_streams", "-of", "json", MEDIA / name
        ]))["streams"][0]
        correlation = float(np.corrcoef(reference, sound(MEDIA / name, 0))[0, 1])
        if info["avg_frame_rate"] != "24/1" or not correlation > 0.995:
            raise ValueError(f"Timing or audio mismatch in {name}")
        results[name] = {"audioCorrelation": round(correlation, 6), "fps": RATE}
    print(json.dumps(dict(first=110, last=133, maxFrameMeanLumaError=maximum.round(4).tolist(), files=results), indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--measured", action="store_true")
    verify(parser.parse_args().measured)
