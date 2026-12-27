"""Spatial grouping, root pinning and repeatability of the close-up cut."""

from unittest import TestCase

import numpy as np

from comb import comb
from tufts import groups, shape_locks


class Tufts(TestCase):
    def setUp(self):
        # Interleave mirrored sweeps with coincident follicles.
        paths = np.zeros((128, 10, 3))
        paths[:, :, 0] = np.linspace(0, 0.041, 10)
        paths[::2, :, 0] *= -1
        paths[:, :, 1] = 0.085 + 0.003 * np.sin(np.linspace(0, np.pi, 10))
        paths[:, :, 2] = np.repeat(np.linspace(-0.06, -0.012, 64), 2)[:, None]
        self.paths = paths

    def test_no_pull_across_part(self):
        for count in (2, 12, len(self.paths)):
            part = self.paths[:count]
            leader = groups(part)
            np.testing.assert_array_equal(part[:, -1, 0], part[leader, -1, 0])
        self.assertLess(len(np.unique(leader)), len(part) // 2)

    def test_keep_bulbs_and_scale_to_cut(self):
        scale = np.ones((len(self.paths), 1, 1))
        p, tint = shape_locks(self.paths, scale)
        np.testing.assert_array_equal(p[:, 0], self.paths[:, 0])
        self.assertTrue(np.isfinite(tint).all())
        distances = np.linalg.norm(p - self.paths, axis=2)
        self.assertGreater(distances.max(), 0.002)
        self.assertLess(distances.max(), 0.016)
        q, _ = shape_locks(self.paths, scale * 0.25)
        np.testing.assert_allclose(q - self.paths, (p - self.paths) * 0.25, atol=1e-12)

    def test_replay_and_zero_bend(self):
        for a, b in zip(comb(self.paths, 0), comb(self.paths, 0, tousled=True)):
            np.testing.assert_array_equal(a, b)
        previous = comb(self.paths, 1)
        current = comb(self.paths, 1, tousled=True)
        for a, b in zip(current, comb(self.paths, 1, tousled=True)):
            np.testing.assert_array_equal(a, b)
        np.testing.assert_array_equal(previous[0][:, 0], current[0][:, 0])
        np.testing.assert_array_equal(previous[1], current[1])
        self.assertFalse(np.array_equal(previous[0][:, 1:], current[0][:, 1:]))
