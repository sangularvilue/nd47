"""Verify timestamps, audio trim and panel alignment for the workshop comparison."""

from fractions import Fraction
import json
from pathlib import Path
import subprocess

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
MEDIA = ROOT / "docs/character/evidence"
RATE, FRAMES, FIRST = 24, 186, 50
SIZE = 384
SAMPLES = int(16000 * FRAMES / RATE)


def audio(path, start=0):
    raw = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-ss",
            str(start),
            "-i",
            path,
            "-vn",
            "-ac",
            "1",
            "-ar",
            "16000",
            "-f",
            "s16le",
            "-",
        ]
    )
    data = np.frombuffer(raw, "<i2")[:SAMPLES].astype(float)
    if data.size != SAMPLES:
        raise ValueError(f"{path} has a short audio stream")
    return data


def check(path, expected, width, height):
    info = json.loads(
        subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-of", "json", path])
    )
    stream = next(s for s in info["streams"] if s["codec_type"] == "video")
    if (stream["width"], stream["height"]) != (width, height):
        raise ValueError(f"{path} has unexpected dimensions")
    if Fraction(stream["avg_frame_rate"]) != RATE or int(stream["nb_frames"]) != FRAMES:
        raise ValueError(f"{path} has unexpected timing")
    values = audio(path)
    padded = SAMPLES * 2
    correlation = np.fft.irfft(
        np.fft.rfft(values, padded) * np.fft.rfft(expected, padded).conjugate()
    )
    lag = int(correlation.argmax())
    if lag > SAMPLES:
        lag -= padded
    coefficient = float(np.corrcoef(values, expected)[0, 1])
    if lag or not coefficient > 0.995:
        raise ValueError(f"{path} audio mismatch, lag {lag} samples, correlation {coefficient}")
    return {
        "width": width,
        "height": height,
        "bytes": path.stat().st_size,
        "audioLagSamples": lag,
        "audioCorrelation": round(coefficient, 6),
    }


def decode(path):
    # Downsample each panel to reduce peak memory. Keep the label area
    # in the comparison until after decoding, then discard its ten rows.
    raw = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-xerror",
            "-i",
            path,
            "-an",
            "-vf",
            "scale=iw/4:ih/4:flags=area",
            "-pix_fmt",
            "gray",
            "-f",
            "rawvideo",
            "-",
        ]
    )
    return np.frombuffer(raw, np.uint8).astype(np.int16).reshape(FRAMES, -1, SIZE // 4)


def verify():
    expected = audio(ROOT / "assets/character/cart.ogg", FIRST / RATE)
    report = {"frames": FRAMES, "fps": RATE, "first": FIRST, "audioHz": 16000}
    for name, takes in [
        ("settled-comparison.mp4", ["settled.mp4", "tousled.mp4"]),
        ("tousled-comparison.mp4", ["tousled.mp4", "smile.mp4"]),
        ("smile-comparison.mp4", ["smile.mp4", "combed.mp4"]),
        ("combed-comparison.mp4", ["combed.mp4", "expression.mp4"]),
        ("expression-comparison.mp4", ["expression.mp4", "interview.mp4"]),
        ("interview-comparison.mp4", ["interview.mp4", "recital.mp4"]),
        ("recital-comparison.mp4", ["recital.mp4", "portrait.mp4"]),
        ("portrait-comparison.mp4", ["portrait.mp4", "window.mp4"]),
        ("window-comparison.mp4", ["window.mp4", "reading.mp4"]),
        ("together.mp4", ["reading.mp4", "delivery.mp4"]),
    ]:
        report[name] = compare(MEDIA / name, takes, expected)
    return report


def compare(combined, takes, expected):
    report = {}
    report["comparison"] = check(combined, expected, 2 * SIZE, SIZE + 40)
    panels = decode(combined).reshape(FRAMES, (SIZE + 40) // 4, 2, SIZE // 4)[:, 10:]
    for i, name in enumerate(takes):
        path = MEDIA / name
        report[name] = check(path, expected, SIZE, SIZE)
        delta = np.abs(decode(path) - panels[:, :, i])
        error = float(delta.mean(axis=(1, 2)).max())
        report[name]["maxFrameMeanLumaError"] = round(error, 4)
        if error > 1.5:
            raise ValueError(f"{path} differs from comparison panel, mean luma error {error}")
    return report


if __name__ == "__main__":
    print(json.dumps(verify(), indent=2))
