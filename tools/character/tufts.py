"""Shape larger locks on top of the portable combed guides, in metres."""

import numpy as np


def _normalize(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-8)


def groups(paths):
    """Join neighbours growing together, without jumping across a part."""
    n, steps = paths.shape[:2]
    rng = np.random.default_rng(2746)
    leaders = rng.choice(n, max(1, n // 23), replace=False)
    # Compare both the follicles and the distal halves, since neighbours
    # either side of the part may share a bulb position but not a direction.
    mid = paths[:, steps // 2]
    features = np.hstack((paths[:, 0] * 0.7, mid, paths[:, -1] * 0.6))
    anchors = features[leaders]
    ids = np.empty(n, int)
    for i in range(0, n, 128):
        delta = features[i : i + 128, None] - anchors
        ids[i : i + 128] = leaders[np.argmin(np.einsum("ijk,ijk->ij", delta, delta), axis=1)]
    # A sparse guide set may have no leader on one side of the part. Let
    # those guides stand alone rather than pull their tips across the split.
    sweep = paths[:, -1] - paths[:, 0]
    opposite = np.sum(sweep * sweep[ids], axis=1) < 0
    ids[opposite] = np.flatnonzero(opposite)
    return ids


def shape_locks(paths, scale):
    """Pull tips into small groups while pinning roots and retaining the taper."""
    leaders = groups(paths)
    rng = np.random.default_rng(2768)
    shape = (len(paths), 1, 1)
    t = np.linspace(0, 1, paths.shape[1])[None, :, None]
    mid = paths[:, paths.shape[1] // 2 : paths.shape[1] // 2 + 1]
    outward = _normalize(paths - [0, 0.004, -0.074])
    # The common normal and the direction of growth define a transverse axis.
    across = _normalize(np.cross(outward, np.gradient(paths, axis=1)))
    delta = paths[leaders] - paths
    spacing = np.sum(across * delta, axis=-1, keepdims=True)
    # Avoid pulling unrelated hair into the same lock across a sparse region.
    proximity = np.exp(-np.sum(delta**2, axis=-1, keepdims=True) / 0.021**2)
    gather = rng.uniform(0.53, 0.9, shape)[leaders] * proximity
    phase = rng.uniform(-0.85, 0.85, shape)[leaders]
    wave = np.sin(np.pi * t * (0.85 + 0.35 * phase))
    crown = np.clip((mid[:, :, 1:2] - 0.01) / 0.058, 0, 1)
    roll = rng.uniform(-0.0035, 0.008, shape)[leaders] * (0.4 + 0.6 * crown)
    drift = rng.uniform(-0.004, 0.004, shape)[leaders]
    bend = t * (2 - t)
    side = spacing * gather * bend + drift * wave
    height = roll * (0.78 * wave + 0.32 * bend) - 0.0022 * (1 - crown) * bend
    change = scale * (outward * height + across * side)
    return paths + change, rng.normal(-0.03, 0.25, len(paths))[leaders] * scale[:, 0, 0]
