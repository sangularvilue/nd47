"""Local area change for wrinkle shading. Positions are head-local metres."""
import numpy as np


def bind_strain(reference, triangles):
    # Sum incident triangle areas before taking ratios. Tiny slivers at the
    # lips have little influence. Isolated points retain the resting weight.
    n = len(reference)
    triangles = np.asarray(triangles).reshape(-1, 3)
    corners = triangles.ravel()

    def area(points):
        a, b, c = points[triangles.T].astype(np.float64)
        weights = np.linalg.norm(np.cross(b - a, c - a), axis=1)
        return np.bincount(corners, np.repeat(weights, 3), minlength=n)

    rest = area(reference)
    degree = np.bincount(corners, minlength=n)

    def evaluate(points):
        ratio = np.divide(area(points), rest, out=np.ones(n), where=rest > 1e-12)
        # A tenth of local area loss approaches full depth. Keep permanent
        # relief under tension. No time filtering, so random seeks agree.
        weight = 0.64 + 0.36 * np.tanh(11 * (1 - ratio))
        for _ in range(2):
            means = weight[triangles].mean(axis=1)
            total = np.bincount(corners, np.repeat(means, 3), minlength=n)
            weight = (total + weight) / (degree + 1)
        return weight.astype(np.float32)

    return evaluate
