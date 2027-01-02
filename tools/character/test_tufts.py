"""Spatial grouping, root pinning and repeatability of the close-up cut."""

from unittest import TestCase

import numpy as np

from comb import comb
from tufts import bundle, bundle_strength, groups, shape_locks, relax_bends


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

    def test_recipe_scope(self):
        self.assertEqual(bundle_strength(dict(length=5, curl=13)), 0)
        for length, curl, expected in ((2, 5, 0), (12, 8, 0), (4, 90, 0), (5, 13, 0.85), (6, 35, 0.34)):
            self.assertAlmostEqual(bundle_strength(dict(length=length, curl=curl, separation=85)), expected)

    def test_lock_spacing(self):
        p = self.paths
        leader = groups(p)
        np.testing.assert_array_equal(bundle(p, leader, 0), p)
        q = bundle(p, leader, 1)
        np.testing.assert_array_equal(q[:, 0], p[:, 0])
        axis = np.gradient(p, axis=1)
        np.testing.assert_allclose(((q - p) * axis).sum(-1), 0, atol=1e-14)

        def spacing(paths):
            return np.linalg.norm(paths[:, -1] - paths[leader, -1], axis=1).mean()

        self.assertLess(spacing(q), 0.75 * spacing(p))

    def test_bundle_children(self):
        before = comb(self.paths, 1, tousled=True)
        after = comb(self.paths, 1, tousled=True, separation=0.85)
        for a, b in zip(after, comb(self.paths, 1, tousled=True, separation=0.85)):
            np.testing.assert_array_equal(a, b)
            self.assertTrue(np.isfinite(a).all())
        np.testing.assert_array_equal(before[0][:, 0], after[0][:, 0])
        np.testing.assert_array_equal(before[1], after[1])
        np.testing.assert_array_equal(before[2], after[2])
        movement = np.linalg.norm(before[0] - after[0], axis=2)
        self.assertGreater(movement.max(), 0.001)
        self.assertLess(movement.max(), 0.009)

    def test_folded_child(self):
        hair = self.paths[:2].astype("f")
        hair[0, [3, 4]] = hair[0, [4, 3]]
        saved = hair.copy()
        relax_bends(hair)
        np.testing.assert_array_equal(hair[1], saved[1])
        np.testing.assert_array_equal(hair[:, [0, -1]], saved[:, [0, -1]])
        delta = np.diff(hair, axis=1)
        self.assertTrue(((delta[:, 1:] * delta[:, :-1]).sum(-1) >= 0).all())

    def test_pose_does_not_mutate_rest_or_shift_endpoints(self):
        from tufts import pose_strands

        # Terminal segment shorter than the animated displacement.
        rest = np.zeros((1, 3, 3), dtype="f")
        rest[0, :, 0] = [0, .002, .0021]
        saved = rest.copy()
        tips = np.array([0, .25, 1], dtype="f")[None, :, None]
        offset = np.array([-.0004, 0, 0], dtype="f")
        legacy = pose_strands(rest, tips, offset)
        np.testing.assert_array_equal(legacy, saved + tips * offset)
        self.assertGreater(legacy[0, 1, 0], legacy[0, 2, 0])
        fixed = pose_strands(rest, tips, offset, True)
        np.testing.assert_array_equal(rest, saved)
        np.testing.assert_array_equal(fixed[:, [0, -1]], legacy[:, [0, -1]])
        self.assertTrue((np.diff(fixed[0, :, 0]) > 0).all())
