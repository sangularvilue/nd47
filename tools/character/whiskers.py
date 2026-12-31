"""Carry beard shafts in the local frame of each moving skin triangle."""
import numpy as np


def unit(v):
    return v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))


def beard_offsets(triangles, lengths, sweep):
    # Triangle winding gives the outward skin normal. Project gravity
    # down the cheek and blend toward the neck on the underside of the jaw.
    a, b, c = triangles.transpose(1, 0, 2)
    normal = unit(np.cross(b - a, c - a))
    down = np.broadcast_to([0., -1., -0.48], normal.shape)
    tangent = unit(down - normal * (normal * down).sum(axis=1, keepdims=True))
    side = np.cross(tangent, normal)
    direction = unit(tangent + sweep[:, None] * side)
    t = np.linspace(0, 1, 5)[None, :, None]
    shaft = normal[:, None] * (0.92 * t - 0.37 * t * t)
    shaft += direction[:, None] * (0.58 * t + 0.25 * t * t)
    return lengths[:, None, None] * shaft
