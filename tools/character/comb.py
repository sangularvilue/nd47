"""Fine, deterministic Cycles hair for close-ups of the parted cut."""

import numpy as np


def _unit(vector):
    return vector / np.maximum(np.linalg.norm(vector, axis=-1, keepdims=True), 1e-9)


def edge_weight(normal):
    """Estimate the leading 7 mm of the cut from the exported root positions."""
    # Keep the artist's hairline. Approximate its angular envelope with a
    # circular maximum and a slope penalty, including the split at the nape.
    azimuth = np.arctan2(normal[:, 0, 0], normal[:, 0, 2])
    latitude = np.arccos(np.clip(normal[:, 0, 1], -1, 1))
    bins = 256
    bucket = np.rint(azimuth * bins / (2 * np.pi)).astype(int) % bins
    boundary = np.zeros(bins)
    np.maximum.at(boundary, bucket, latitude)
    upper = np.maximum.reduce(
        [np.roll(boundary, shift) - 0.019 * abs(shift) for shift in range(-5, 6)]
    )
    edge = np.clip(1 - (upper[bucket] - latitude) / 0.078, 0, 1)
    return (edge * edge * (3 - 2 * edge)).reshape(-1, 1, 1)


def comb(guides, bend, tousled=False, separation=0):
    """Keep each exported guide as a small tuft so the part stays open."""
    rng = np.random.default_rng(4719)
    paths = np.asarray(guides, float).reshape(len(guides), -1, 3)
    count, steps = paths.shape[:2]
    shape = (count, 1, 1)
    t = np.linspace(0, 1, steps)[None, :, None]
    roots = paths[:, :1]
    normal = _unit(roots - [0, 0.004, -0.074])
    edge = edge_weight(normal)
    rim = np.random.default_rng(8136)
    direction = _unit(np.gradient(paths, axis=1))
    # Carry the two bending axes along the sweep. Following the local tangent
    # keeps the lifted hairs close to the head as the ends turn down.
    side = np.empty_like(paths)
    side[:, :1] = _unit(np.cross(normal, paths[:, -1:] - roots))
    along = np.cross(normal, side[:, :1])
    for i in range(1, steps):
        prev, axis = side[:, i - 1], direction[:, i]
        side[:, i] = _unit(prev - axis * (prev * axis).sum(-1, keepdims=True))
    out = np.cross(direction, side)

    # Scale the waves down through the short temple fade. Offset the apex
    # independently on each guide so adjacent ribbons catch light differently.
    length = np.linalg.norm(np.diff(paths, axis=1), axis=-1).sum(1).reshape(shape)
    scale = bend * np.minimum(1, length / 0.045)
    if tousled:
        from tufts import shape_locks

        paths, lock_pigment = shape_locks(paths, scale)
        direction = _unit(np.gradient(paths, axis=1))
        out = np.cross(direction, side)
    phase = rng.uniform(-np.pi, np.pi, shape)
    wave = rng.uniform(5, 9, shape) * t + phase
    lift = rng.uniform(-0.0018, 0.0035, shape)
    arch = np.sin(np.pi * t ** rng.uniform(0.75, 1.45, shape))
    free = t * (2 - t)
    paths = paths + scale * (
        out * (lift * arch + 0.00125 * free * np.sin(wave)) + side * 0.0016 * free * np.cos(wave)
    )

    if separation:
        from tufts import groups, bundle

        # Use the original guide field to choose neighbours. The secondary
        # wave and tip spring should not change who grows together.
        leaders = groups(np.asarray(guides, float).reshape(count, steps, 3))
        strength = separation * np.clip((length - 0.008) / 0.022, 0, 1)
        # Vary cohesion by lock, then release some individual guides. A
        # separate stream keeps child positions and pigment choices stable.
        cohesion = np.random.default_rng(8821)
        strength *= cohesion.uniform(0.26, 1, shape)[leaders]
        strength *= np.where(cohesion.random(shape) < 0.18, 0.12, 1)
        paths = bundle(paths, leaders, strength)
        direction = _unit(np.gradient(paths, axis=1))
        out = np.cross(direction, side)

    copies = 7
    strands = np.empty((copies, count, steps, 3), "f")
    radii = np.empty((copies, count, steps, 1), "f")
    tint = np.empty((copies, count), "f")
    pigment = rng.normal(-0.1, 0.49, count)
    if tousled:
        pigment += lock_pigment
    for j in range(copies):
        # Trim along the curve instead of scaling its height above the skull.
        cut = t * rng.uniform(0.86, 1.02, shape) * (steps - 1)
        # Fine, short hairs emerge among longer ones. Distribute bulbs
        # across the tangent plane to avoid seven strands in one visible dot.
        short = rim.random(shape) < 0.52 * edge
        cut *= np.where(short, rim.uniform(0.28, 0.70, shape), 1)
        k = np.minimum(cut.astype(int), steps - 2)[..., 0]
        row = np.arange(count)[:, None]
        a, b = paths[row, k], paths[row, k + 1]
        path = a + (b - a) * (cut - k[..., None])
        spread = rng.normal(size=(2, *shape))
        path += (0.00072 - 0.00038 * t) * (spread[0] * side + spread[1] * along)
        path += (
            edge
            * (1 - t) ** 2
            * (side[:, :1] * rim.normal(0, 0.00175, shape) + along * rim.normal(0, 0.0016, shape))
        )
        path += short * side * free * rim.normal(0, 0.002, shape)
        path -= normal * (0.0009 + 0.00055 * edge) * (1 - t) ** 6

        # A few finer hairs arc above the comb, then settle back toward it.
        loose = rng.random(shape) < 0.012
        drift = loose * rng.uniform(0.002, 0.007, shape) * (arch + 0.45 * t)
        ripple = rng.uniform(7, 13, shape) * t + rng.uniform(-np.pi, np.pi, shape)
        width = rng.uniform(0.00022, 0.00084, shape) * free
        if separation:
            # Keep the scattered short hairs and rare flyaways. The other
            # children follow a tighter path to preserve the lock highlight.
            width *= 1 - 0.77 * strength * (~loose) * (~short)
        strands[j] = path + scale * (
            out * (drift + width * np.sin(ripple))
            + side * (width * np.cos(ripple) + rng.normal(0, 0.001, shape) * t**2)
        )
        radius = rng.uniform(0.000029, 0.000047, shape) * np.where(loose, 0.72, 1)
        radius *= np.where(short, 0.56, 1 - edge * 0.22)
        radii[j] = radius * (1 - 0.96 * t**2.7)
        tint[j] = np.exp(pigment + rng.normal(0, 0.21, count)).clip(0.23, 3.5)

    if separation:
        from tufts import relax_bends

        relax_bends(strands.reshape(-1, steps, 3))

    return strands.reshape(-1, steps, 3), radii.reshape(-1, steps, 1), tint.ravel()
