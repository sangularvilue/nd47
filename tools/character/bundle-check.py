"""Compare the groom archives produced by bundle-proof.sh."""

import argparse
import json
from pathlib import Path

import numpy as np

from tufts import groups, pose_strands


ACTORS = ("Reed", "Soren")
COPIES = 7


def read_archives(work, actor, count, steps, variant):
    expected = {
        "strands": (COPIES * count, steps, 3),
        "radii": (COPIES * count, steps, 1),
        "tint": (COPIES * count,),
    }
    for mode in ("original", variant):
        path = work / f"{actor}-{mode}" / "curves.npz"
        with np.load(path) as archive:
            arrays = {key: archive[key] for key in expected}
            arrays["repair"] = bool(archive.get("repair_bends", False))
        for key, shape in expected.items():
            if arrays[key].shape != shape:
                raise ValueError(f"{path}: expected {key} shape {shape}, got {arrays[key].shape}")
        yield arrays


def audit(work, actor, variant):
    scene = json.loads((work / actor / "scene.json").read_text())
    guides = np.asarray(scene["guides"], dtype=float)
    if not guides.size or not np.isfinite(guides).all():
        raise ValueError(f"{actor}: expected nonempty, finite scene guides")
    guides = guides.reshape(len(guides), -1, 3)
    count, steps = guides.shape[:2]
    if steps < 3:
        raise ValueError(f"{actor}: expected at least three points per guide")

    original, bundled = read_archives(work, actor, count, steps, variant)
    report = {
        "guides": count,
        "finite": all(
            bool(np.isfinite(array).all()) for archive in (original, bundled) for array in archive.values()
        ),
        "roots_exact": np.array_equal(original["strands"][:, 0], bundled["strands"][:, 0]),
        "radii_exact": np.array_equal(original["radii"], bundled["radii"]),
        "tint_exact": np.array_equal(original["tint"], bundled["tint"]),
    }
    if variant == "relaxed" and not np.array_equal(original["strands"], bundled["strands"]):
        raise ValueError("Relaxed must preserve the complete rest groom")
    if not report["finite"]:
        return report

    guide_lengths = np.linalg.norm(np.diff(guides, axis=1), axis=-1).sum(axis=1)
    leaders = groups(guides)
    # Standalone guides have no leader spacing to measure.
    selected = (guide_lengths > 0.030) & (leaders != np.arange(count))
    report["leader_spacing_guides"] = int(selected.sum())

    offsets = np.asarray(scene["hairOffsets"], dtype="f")
    if offsets.shape != (len(scene["frames"]), 3) or not np.isfinite(offsets).all():
        raise ValueError("Invalid hair offsets")
    tip_weight = np.linspace(0, 1, steps, dtype="f")[None, :, None] ** 2
    lengths, reversals = {}, {}
    for mode, archive in (("original", original), (variant, bundled)):
        strands = archive["strands"].astype(float).reshape(COPIES, count, steps, 3)
        segments = np.diff(strands, axis=2)
        lengths[mode] = np.linalg.norm(segments, axis=-1).sum(axis=2)
        # A negative dot product is a turn of more than 90 degrees.
        turns = np.sum(segments[:, :, :-1] * segments[:, :, 1:], axis=-1)
        reversals[mode] = turns < 0
        tips = strands[:, :, -1]
        spacing = np.linalg.norm(tips[:, selected] - tips[:, leaders[selected]], axis=-1)
        # Repeat the exact local displacement used by locks.bind_groom.
        # The rigid head transform preserves angles.
        posed_turns = []
        corrected = []
        for offset in offsets:
            posed = pose_strands(archive["strands"], tip_weight, offset, archive["repair"])
            raw = archive["strands"] + tip_weight * offset
            if not np.array_equal(raw[:, [0, -1]], posed[:, [0, -1]]) or not np.isfinite(posed).all():
                raise ValueError("Invalid posed points or moved endpoints")
            corrected.append(int(np.any(raw != posed, axis=(1, 2)).sum()))
            edge = np.diff(posed.astype(float), axis=1)
            turn = np.sum(edge[:, :-1] * edge[:, 1:], axis=-1)
            posed_turns.append(int(np.count_nonzero(turn < 0)))
        report[mode] = {
            "repair_bends": archive["repair"],
            "corrected_strands": corrected,
            "posed_angle_reversals": posed_turns,
            "angle_reversals": int(reversals[mode].sum()),
            "mean_length_mm": round(float(lengths[mode].mean()) * 1000, 4),
            "mean_tip_to_leader_mm": round(float(spacing.mean()) * 1000, 4) if spacing.size else None,
        }
    change = (lengths[variant] - lengths["original"]) * 1000
    report["new_angle_reversals"] = int((reversals[variant] & ~reversals["original"]).sum())
    report["length_change_mm"] = {
        "mean": round(float(change.mean()), 4),
        "p95_abs": round(float(np.percentile(np.abs(change), 95)), 4),
        "max_abs": round(float(np.abs(change).max()), 4),
    }
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("work_dir", type=Path)
    parser.add_argument("actor", nargs="?", choices=ACTORS, help="compare only this actor")
    parser.add_argument("--variant", choices=("bundled", "relaxed"), default="bundled")
    args = parser.parse_args()
    actors = (args.actor,) if args.actor else ACTORS
    try:
        reports = {actor: audit(args.work_dir, actor, args.variant) for actor in actors}
    except (OSError, ValueError, KeyError) as error:
        parser.exit(1, f"{parser.prog}: {error}\n")
    print(json.dumps(reports, separators=(",", ":"), allow_nan=False))
    return int(
        any(
            report.get("new_angle_reversals", 0) > 0
            or any(report.get(args.variant, {}).get("posed_angle_reversals", []))
            or not all(report[key] for key in ("finite", "roots_exact", "radii_exact", "tint_exact"))
            for report in reports.values()
        )
    )


if __name__ == "__main__":
    raise SystemExit(main())
