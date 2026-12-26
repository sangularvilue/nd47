"""Estimate a 25 Hz relative pitch cue from the same audio as a timed clip.

python tools/character/inflection.py assets/character/cart.json assets/character/cart.ogg inflected.json
The result remains an editable human.v1 performance. No pose capture is implied.
"""

import argparse
import json
from pathlib import Path
import subprocess

import numpy as np


def inflection(pcm, count):
    # YIN cumulative mean normalized difference. The first strong trough
    # avoids interpreting two or three cycles as a single low note.
    if abs(len(pcm) - count * 640) > 640:
        raise ValueError("Audio duration must agree with the timed clip to one 25 Hz sample")
    signal = np.pad(pcm.astype(float), (480, 480))
    f0 = np.zeros(count)
    for k in range(count):
        x = signal[k * 640 : k * 640 + 960]
        if len(x) < 920 or np.std(x) < 0.003:
            continue
        windows = np.lib.stride_tricks.sliding_window_view(x, 640)
        diff = windows[1:265] - windows[0]
        sq = np.einsum("ij,ij->i", diff, diff)
        vals = sq * np.arange(1, len(sq) + 1) / np.maximum(1e-9, np.cumsum(sq))
        for i in range(39, len(vals) - 1):
            if vals[i] < 0.19 and vals[i] < vals[i - 1] and vals[i] <= vals[i + 1]:
                # Quadratic interpolation reduces stair-stepping on sustained vowels.
                delta = (
                    0.5 * (vals[i - 1] - vals[i + 1]) / (vals[i - 1] + vals[i + 1] - 2 * vals[i])
                )
                f0[k] = 16000 / (i + 1 + delta)
                break
    voiced = f0 > 0
    if voiced.sum() < 3:
        return np.zeros(count), f0
    mid = np.median(f0[voiced])
    rel = np.zeros(count)
    rel[voiced] = 12 * np.log2(f0[voiced] / mid)
    # Skip probable octave errors. Release slowly through short unvoiced gaps.
    rel[np.abs(rel) > 10] = 0
    rel = np.clip(rel / 5, -1, 1)
    return (
        np.convolve(np.pad(rel, (3, 3)), np.array([1, 5, 12, 16, 12, 5, 1]) / 52, mode="valid"),
        f0,
    )


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    for name in ("clip", "audio", "output"):
        ap.add_argument(name, type=Path)
    ap.add_argument(
        "--channel", action="store_true", help="Write just the pitch array for the editor"
    )
    args = ap.parse_args()
    clip = json.loads(args.clip.read_text())
    pcm = np.frombuffer(
        subprocess.check_output(
            [
                "ffmpeg",
                "-v",
                "error",
                "-i",
                args.audio,
                "-ac",
                "1",
                "-ar",
                "16000",
                "-f",
                "f32le",
                "-",
            ]
        ),
        "<f4",
    )
    track, raw = inflection(pcm, len(clip["delivery"]["energy"]))
    if np.count_nonzero(raw) < 3:
        raise ValueError("Too few voiced frames for a relative pitch estimate")
    clip["delivery"]["inflection"] = track.round(4).tolist()
    payload = clip["delivery"]["inflection"] if args.channel else clip
    args.output.write_text(json.dumps(payload, separators=(",", ":")) + "\n")
    print(
        f"{np.count_nonzero(raw)}/{len(raw)} voiced frames, estimated median {np.median(raw[raw>0]):.1f} Hz"
    )
