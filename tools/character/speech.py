"""Render and check a repeatable portion of the 24 fps licensed reading.

Example: python tools/character/speech.py "$w/voice" "$w/window" --look window
"""

import argparse
import hashlib
import json
import os
import math
from pathlib import Path
import subprocess

import OpenEXR

from verify_movie import ROOT, RATE, audio, check, compare
from resolve import resolve, agx, oidn
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent


def fingerprint(cache, hdri, look, size, samples):
    """Do not mix frames after a source, lighting or render setting change."""
    digest = hashlib.sha256()
    digest.update(json.dumps([look, size, samples]).encode())
    for path in [
        hdri,
        *(HERE / name for name in ("cycles.py", "optics.py", "fibers.py", "locks.py")),
        cache / "scene.json",
        cache / "face.bin",
        cache / "outfit.bin",
        *sorted(cache.glob("*.png")),
    ]:
        digest.update(path.name.encode())
        with path.open("rb") as f:
            for chunk in iter(lambda: f.read(1048576), b""):
                digest.update(chunk)
    return digest.hexdigest()


def licensed(take):
    """Accept the original cues or a copy with just the relative pitch channel added."""
    clip = json.loads((ROOT / "assets/character/cart.json").read_text())
    if take.get("fps") != RATE or take.get("mode") != "Talk":
        return False
    performance = take.get("clip")
    if not isinstance(performance, dict) or not isinstance(performance.get("delivery"), dict):
        return False
    delivery = dict(performance["delivery"])
    if "inflection" in delivery:
        values = delivery.pop("inflection")
        if (
            not isinstance(values, list)
            or len(values) != len(clip["delivery"]["energy"])
            or not all(type(x) in (int, float) and math.isfinite(x) and abs(x) <= 1 for x in values)
        ):
            return False
    return dict(performance, delivery=delivery) == clip


def render():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--look", choices=("window", "portrait", "recital"), default="portrait")
    parser.add_argument("--samples", type=int, default=5)
    parser.add_argument("--threads", type=int, default=2)
    parser.add_argument("--grain", type=float, default=0.06)
    parser.add_argument("--reference", type=Path)
    args = parser.parse_args()
    cache, out = args.cache.resolve(), args.out.resolve()
    take = json.loads((cache / "scene.json").read_text())
    if not licensed(take):
        raise ValueError("Expected the licensed Talk export at 24 fps")
    if not 0 <= args.grain <= 1 or args.samples < 1 or args.threads < 1:
        raise ValueError("Invalid samples, thread count or retained raw sample fraction")
    if args.reference and not args.reference.is_file():
        raise FileNotFoundError(args.reference)
    hdri = Path(os.environ.get("CHARACTER_HDR", cache / "room.hdr")).resolve()
    if not hdri.exists():
        raise FileNotFoundError("Set CHARACTER_HDR to the workshop HDR file")
    out.mkdir(exist_ok=True, parents=True)
    frames = out / "passes"
    frames.mkdir(exist_ok=True)
    size = 384
    digest = fingerprint(cache, hdri, args.look, size, args.samples)
    stamp = frames / "inputs.sha256"
    if (stamp.exists() and stamp.read_text().strip() != digest) or (
        not stamp.exists() and any(frames.iterdir())
    ):
        raise ValueError("Inputs changed or passes are untracked. Choose another output directory.")
    stamp.write_text(digest + "\n")
    target = range(50, 236)
    missing = []
    for i in target:
        path = frames / f"{i:04}.exr"
        if not path.is_file():
            missing.append(str(i))
            continue
        try:
            with OpenEXR.File(str(path), separate_channels=True) as exr:
                if exr.channels()["ViewLayer.Combined.R"].pixels.shape == (size, size):
                    continue
        except (OSError, RuntimeError, KeyError):
            pass
        missing.append(str(i))
    video = out / (args.look + ".mp4")
    combined = out / (args.look + "-comparison.mp4")
    if args.reference and args.reference.resolve() in (video, combined):
        raise ValueError("Use a separate reference take")
    if missing:
        subprocess.run(
            [
                "blender",
                "-b",
                "-t",
                str(args.threads),
                "--python-exit-code",
                "1",
                "-P",
                HERE / "cycles.py",
                "--",
                cache,
                frames,
                str(size),
                str(args.samples),
                "50",
                "236",
                "1",
                args.look,
                "passes",
            ],
            check=True,
            env={**os.environ, "CHARACTER_HDR": str(hdri), "CHARACTER_FRAMES": ",".join(missing)},
        )
    device = oidn.NewDevice()
    oidn.CommitDevice(device)
    try:
        processor = agx()
        for i in target:
            resolve(frames / f"{i:04}.exr", device, processor, args.grain).save(
                frames / f"{i:04}.png"
            )
    finally:
        oidn.ReleaseDevice(device)
    track = ROOT / "assets/character/cart.ogg"
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-framerate",
            "24",
            "-start_number",
            "50",
            "-i",
            frames / "%04d.png",
            "-ss",
            "2.083333333",
            "-i",
            track,
            "-t",
            "7.75",
            "-c:v",
            "libx264",
            "-crf",
            "15",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-movflags",
            "+faststart",
            video,
        ],
        check=True,
    )
    expected = audio(track, 50 / RATE)
    report = {
        "input": digest,
        "look": args.look,
        "samples": args.samples,
        "grain": args.grain,
        "video": check(video, expected, size, size),
    }
    if args.reference:
        other = args.reference.resolve()
        with TemporaryDirectory(dir=out) as staging:
            temp = Path(staging) / "panels.mp4"
            subprocess.run(
                ["sh", HERE / "compare.sh", "--workshop", video, other, temp], check=True
            )
            report["panels"] = compare(temp, [str(video), str(other)], expected)
            temp.replace(combined)
    (out / "encoded.json").write_text(json.dumps(report, indent=2) + "\n")


if __name__ == "__main__":
    render()
