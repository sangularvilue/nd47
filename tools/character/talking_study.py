"""Reproduce the paired speech studies without switching the live branch."""

import argparse
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread

from speech import ROOT, unchanged_faces
from verify_movie import FIRST, FRAMES

HERE = Path(__file__).resolve().parent
EVIDENCE = ROOT / "docs/character/evidence"
BODY = "4401ecf3d312625787ceb18a294ff695f1fd2d13"
TAKES = {
    "combed": "6726db66d7a00a97b32d8d7adcb68ecf04ab87ec",
    "smile": "a4455af38d80e7dbc46be0999739f19dfb8fe1a3",
}


EYES = {
    "tousled": TAKES["smile"],
    "settled": "78e048e00ef7e56efc2d3c7fd6c8569fc6abc79f",
}


def run(*args, **kwargs):
    subprocess.run(args, cwd=ROOT, check=True, **kwargs)


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def prepare(folder, gaze=False):
    """Serve two historical facial drivers with exactly the same body and assets."""
    takes = EYES if gaze else TAKES
    for name, commit in takes.items():
        cache = folder / name
        marker = cache / "study.json"
        stamp = dict(body=BODY, performance=commit)
        if marker.exists() and json.loads(marker.read_text()) == stamp:
            continue
        if cache.exists():
            raise ValueError(f"Unrecognized cache at {cache}. Use a fresh study directory.")
        with TemporaryDirectory(dir=folder) as tmp:
            stage = Path(tmp)
            # All source inputs are pinned to this repository's reviewed commits.
            archive = subprocess.check_output(
                [
                    "git",
                    "archive",
                    BODY,
                    "character.html",
                    "src/character",
                    "src/people2",
                    "src/crowd",
                ],
                cwd=ROOT,
            )
            run("tar", "-xf", "-", "-C", stage, input=archive)
            driver = "src/character/performance.mjs"
            (stage / driver).write_bytes(
                subprocess.check_output(["git", "show", f"{commit}:{driver}"], cwd=ROOT)
            )
            (stage / "assets").symlink_to(ROOT / "assets", target_is_directory=True)
            handler = functools.partial(QuietHandler, directory=str(stage))
            with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    url = f"http://127.0.0.1:{server.server_port}/character.html"
                    run(
                        "node",
                        HERE / "export.cjs",
                        stage / "cache",
                        "24",
                        "-",
                        EVIDENCE / ("settled.json" if name == "settled" else "phrased.json"),
                        env={**os.environ, "STUDIO_URL": url},
                    )
                finally:
                    server.shutdown()
                    thread.join()
            (stage / "cache" / "study.json").write_text(json.dumps(stamp))
            (stage / "cache").rename(cache)
    target = range(FIRST, FIRST + FRAMES)
    first, second = (folder / name for name in takes)
    take = json.loads((second / "scene.json").read_text())
    same = unchanged_faces(first, second, take, target)
    changed = sorted(set(target) - set(same))
    expected = (
        list(range(128, 138)) if gaze else [102, 103, 104, 105, *range(107, 115), *range(182, 188)]
    )
    if changed != expected:
        raise ValueError(f"Unexpected facial samples {changed}")
    print(f"{len(same)} matched frames, {len(changed)} retakes", flush=True)
    return changed


def verify_passes(first, second, changed, frames=range(FIRST, FIRST + FRAMES)):
    """Check both the ray trace and the resolved picture before lossy compression."""
    result = {}
    for extension in ("exr", "png"):
        differences = []
        for frame in frames:
            path = Path("passes") / f"{frame:04}.{extension}"
            if (first / path).read_bytes() != (second / path).read_bytes():
                differences.append(frame)
        if differences != changed:
            raise ValueError(f"Unexpected {extension} differences {differences}, expected {changed}")
        result[extension] = differences
    return result


def movies(folder, gaze, changed):
    takes = EYES if gaze else TAKES
    look, retake = takes
    library = folder / "curves.so"
    run("g++", "-O3", "-std=c++17", "-shared", "-fPIC", HERE / "filaments.cpp", "-o", library)
    options = [
        "--look",
        look,
        "--samples",
        "5",
        "--grain",
        ".06" if gaze else ".075",
        "--filaments",
        library,
    ]
    baseline = folder / "first"
    final = folder / "second"
    run(
        sys.executable,
        HERE / "speech.py",
        folder / look,
        baseline,
        *options,
        "--reference",
        EVIDENCE / ("smile.mp4" if gaze else "expression.mp4"),
    )
    run(
        sys.executable,
        HERE / "speech.py",
        folder / retake,
        final,
        *options,
        "--reference",
        baseline / (look + ".mp4"),
        "--reuse",
        folder / look,
        baseline,
    )
    if gaze:
        proof = verify_passes(baseline, final, changed)
        (folder / "retakes.json").write_text(json.dumps(proof, indent=2) + "\n")
    for name, source in zip(takes, [baseline, final]):
        for suffix in (".mp4", "-comparison.mp4"):
            output = folder / (name + suffix)
            # Keep one movie per render, with stable names for the review page.
            (source / (look + suffix)).replace(output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("work", type=Path)
    parser.add_argument("--prepare-only", action="store_true")
    parser.add_argument(
        "--gaze", action="store_true", help="Replay the Tousled and Settled eye study"
    )
    args = parser.parse_args()
    work = args.work.resolve()
    work.mkdir(parents=True, exist_ok=True)
    changed = prepare(work, args.gaze)
    if not args.prepare_only:
        movies(work, args.gaze, changed)
