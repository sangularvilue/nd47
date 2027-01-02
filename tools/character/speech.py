"""Render and check a repeatable portion of the 24 fps licensed reading.

Example: python tools/character/speech.py "$w/voice" "$w/window" --look window
"""

import argparse
import hashlib
import json
import os
import shutil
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
        *([HERE / "comb.py"] if look in ("combed", "tousled") else []),
        *(
            [HERE / name for name in ("tufts.py", "dentition.py", "eyelids.py")]
            if look == "tousled"
            else []
        ),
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
    """Keep the original recording and phones, allowing bounded performance edits."""
    clip = json.loads((ROOT / "assets/character/cart.json").read_text())
    if take.get("fps") != RATE or take.get("mode") != "Talk":
        return False
    performance = take.get("clip")
    if not isinstance(performance, dict) or not isinstance(performance.get("delivery"), dict):
        return False
    # Require an exact authored take and the original licensed voice clock.
    if "tracks" in performance:
        for name in ("audition-track.json", "quiet-track.json", "story-track.json", "flow-track.json"):
            cast = json.loads((ROOT / "assets/character" / name).read_text())
            if performance == cast and all(
                cast.get(k) == clip[k] for k in ("audio", "duration", "phones", "text")
            ):
                return True
    delivery = dict(performance["delivery"])
    if "eyeKeys" in delivery:
        keys = delivery.pop("eyeKeys")
        if not isinstance(keys, list) or not keys:
            return False
        last = -1
        for row in keys:
            if not (
                isinstance(row, list)
                and len(row) == 4
                and all(type(v) in (int, float) and math.isfinite(v) for v in row)
                and 0 <= row[0] < clip["duration"]
                and row[0] > last
                and max(abs(row[1]), abs(row[2])) <= 0.25
                and 0 <= row[3] <= 1
            ):
                return False
            last = row[0]
    if "phrasing" in delivery:
        amount = delivery.pop("phrasing")
        if "inflection" not in delivery or type(amount) not in (float, int) or not 0 <= amount <= 1:
            return False
    if "inflection" in delivery:
        values = delivery.pop("inflection")
        if (
            not isinstance(values, list)
            or len(values) != len(clip["delivery"]["energy"])
            or not all(type(x) in (int, float) and math.isfinite(x) and abs(x) <= 1 for x in values)
        ):
            return False
    return dict(performance, delivery=delivery) == clip


def unchanged_faces(previous, current, take, target):
    """Permit a face-only edit when *all* other Cycles inputs compare equal."""
    old = json.loads((previous / "scene.json").read_text())
    if "growth" in take["recipe"] and "growth" not in old["recipe"]:
        old["recipe"]["growth"] = "Adult"
    moved = set()
    if old != take:
        # An eye correction can move the iris without changing the facial
        # vertices. Check every actual matrix, even for untouched eyelids.
        if not (licensed(old) and licensed(take)):
            raise ValueError("Scene changed beyond the face samples. Use a clean render.")
        a = old["clip"]["delivery"].copy()
        b = take["clip"]["delivery"].copy()
        a.pop("eyeKeys", None)
        b.pop("eyeKeys", None)
        # This flag affects the sampled face only. Both full clips have
        # already passed the exact authored-take check above.
        a.pop("releaseFricatives", None)
        b.pop("releaseFricatives", None)
        before, after = old["frames"], take["frames"]
        if (
            a != b
            or dict(old, clip=None, frames=None) != dict(take, clip=None, frames=None)
            or not isinstance(after, list)
            or len(before) != len(after)
        ):
            raise ValueError("Scene changed beyond the eye keys. Use a clean render.")
        meshes = old["meshes"]
        for i, (prev, curr) in enumerate(zip(before, after)):
            if len(curr) != len(meshes) or len(prev) != len(meshes):
                raise ValueError("Incomplete frame matrices")
            for mesh, u, v in zip(meshes, prev, curr):
                if u == v:
                    continue
                if mesh["name"] not in ("iris", "sclera"):
                    raise ValueError("Non-eye transform changed. Use a clean render.")
                moved.add(i)
    images = {p.name for p in current.glob("*.png")}
    if {p.name for p in previous.glob("*.png")} != images:
        raise ValueError("Surface set changed")
    for asset in sorted(images | {"outfit.bin"}):
        if (previous / asset).read_bytes() != (current / asset).read_bytes():
            raise ValueError("Changed " + asset)
    head = next(m for m in take["meshes"] if m["name"] == "head")
    stride = len(head["sourceIds"]) * 3 * 4
    old, new = previous / "face.bin", current / "face.bin"
    expected = len(take["frames"]) * stride
    if old.stat().st_size != expected or new.stat().st_size != expected:
        raise ValueError("Incomplete facial cache")
    keep = []
    with old.open("rb") as a, new.open("rb") as b:
        for frame in target:
            a.seek(frame * stride)
            b.seek(frame * stride)
            if frame not in moved and a.read(stride) == b.read(stride):
                keep.append(frame)
    return keep


def reuse(previous, source, cache, take, frames, target, hdri, look, size, samples):
    source = source.resolve() / "passes"
    if source == frames or previous.resolve() == cache:
        raise ValueError("Use distinct source and destination caches and pass directories")
    stamp = (source / "inputs.sha256").read_text().strip()
    if stamp != fingerprint(previous, hdri, look, size, samples):
        raise ValueError("Previous image inputs could not be verified")
    keep = unchanged_faces(previous, cache, take, target)
    reused = []
    for i in keep:
        name = f"{i:04}.exr"
        if not (source / name).is_file() or (frames / name).exists():
            continue
        # Copied passes go through the normal EXR validation below. Never
        # link them, as a failed decode may cause Blender to replace a frame.
        shutil.copyfile(source / name, frames / name)
        reused.append(i)
    return {"source": stamp, "copied": reused, "changed": sorted(set(target) - set(keep))}


def render():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument(
        "--look",
        choices=("window", "portrait", "recital", "interview", "combed", "tousled"),
        default="portrait",
    )
    parser.add_argument(
        "--stable-hair",
        action="store_true",
        help="Track the interview pigment pass across adjacent frames",
    )
    parser.add_argument(
        "--filaments",
        type=Path,
        help="Optional compiled curve rasterizer for the combed or tousled look",
    )
    parser.add_argument("--shoulder", action="store_true", help="Limit bright projected filament contrast")
    parser.add_argument("--samples", type=int, default=5)
    parser.add_argument("--threads", type=int, default=2)
    parser.add_argument("--grain", type=float, default=0.06)
    parser.add_argument("--reference", type=Path)
    parser.add_argument(
        "--reuse",
        type=Path,
        nargs=2,
        metavar=("PREVIOUS_CACHE", "PREVIOUS_OUTPUT"),
        help="Reuse verified unchanged EXRs after a face-only edit",
    )
    parser.add_argument("--skin-relief", type=float, default=1.0,
                        help="Fraction of post-denoise skin relief contrast, 0 to 1")
    args = parser.parse_args()
    if not 0 <= args.skin_relief <= 1:
        parser.error("--skin-relief must be in [0,1]")
    if args.shoulder and not args.filaments:
        parser.error("--shoulder requires --filaments")
    if args.filaments and (args.look not in ("combed", "tousled") or not args.filaments.is_file()):
        parser.error("--filaments requires --look combed or tousled and a shared library")
    if args.stable_hair and args.look != "interview":
        parser.error("--stable-hair requires --look interview")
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
    reuse_log = None
    if args.reuse:
        reuse_log = reuse(
            *args.reuse, cache, take, frames, target, hdri, args.look, size, args.samples
        )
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
    if args.filaments and not missing and not (frames / "curves.npz").is_file():
        # Rebuild the bind geometry even when every EXR was reused.
        missing.append(str(target[0]))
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
    motion = None
    if args.stable_hair:
        from strand_motion import StrandMotion

        motion = StrandMotion(take, frames, target)
    if args.filaments:
        from filaments import Filaments

        hair = Filaments(cache, frames, args.filaments, 7, 1.15)
        if args.reuse:
            hair.previous = args.reuse[1] / "passes"
    device = oidn.NewDevice()
    oidn.CommitDevice(device)
    try:
        processor = agx()
        for i in target:
            gain = motion.filtered(i) if motion else None
            if args.filaments:
                gain = hair.gain(i)
            resolve(
                frames / f"{i:04}.exr", device, processor, args.grain, gain,
                shoulder=args.shoulder, skin_relief=args.skin_relief,
            ).save(frames / f"{i:04}.png")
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
        "stableHair": args.stable_hair,
        "skinRelief": args.skin_relief,
        "video": check(video, expected, size, size),
    }
    if args.filaments:
        report["filaments"] = {
            "ss": hair.ss,
            "shoulder": args.shoulder,
            "projectionHits": hair.hits,
            "strength": hair.strength,
            "librarySha256": hashlib.sha256(args.filaments.read_bytes()).hexdigest(),
        }
    if reuse_log is not None:
        reuse_log["rendered"] = list(map(int, missing))
        report["reuse"] = reuse_log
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
