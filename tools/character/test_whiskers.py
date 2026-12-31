"""Geometric checks for the film beard under a moving jaw."""
import unittest
import numpy as np
from whiskers import beard_offsets


class Whiskers(unittest.TestCase):
    def test_front_side_and_underside(self):
        # +Z front, +X side, -Y under the jaw
        triangles = np.array([
            [[0,0,0],[1,0,0],[0,1,0]],
            [[0,0,0],[0,1,0],[0,0,1]],
            [[0,0,0],[1,0,0],[0,0,1]],
        ], dtype=float) * 0.001
        lengths = np.array([0.001, 0.002, 0.003])
        offsets = beard_offsets(triangles, lengths, np.array([0.0, -0.45, 0.25]))
        np.testing.assert_equal(offsets[:, 0], 0)
        self.assertLess(offsets[0, -1, 1], 0)
        self.assertLess(offsets[2, -1, 2], 0)
        for path, normal, length in zip(offsets, [[0,0,1],[1,0,0],[0,-1,0]], lengths):
            self.assertTrue(np.all(np.diff(path @ normal) > 0))
            self.assertAlmostEqual(np.linalg.norm(path[-1]) / length, 1, delta=0.01)

    def test_empty_and_collapsed(self):
        for n in (0, 2):
            result = beard_offsets(np.zeros((n, 3, 3)), np.ones(n), np.zeros(n))
            self.assertEqual(result.shape, (n, 5, 3))
            self.assertTrue(np.isfinite(result).all())
