from unittest import TestCase, main
from pathlib import Path

import numpy as np

from strand_motion import StrandMotion, camera_distance


def study():
    frame = [np.eye(4).flatten().tolist()]
    take = dict(meshes=[dict(name="head")], frames=[frame] * 3)
    return StrandMotion(take, Path("."), range(3))


class TestMotion(TestCase):
    def test_cycles_depth_starts_at_the_clip_plane(self):
        # A flat card two metres down the camera axis at a 36 mm focal length.
        x = (np.arange(64) - 31.5) / 64
        norm = np.sqrt(1 + x[:, None] ** 2 + x**2)
        for near in (0.1, 0.3):
            plane = (2 - near) * norm
            np.testing.assert_allclose(camera_distance(plane, near, 36, 36), 2 * norm, atol=1e-6)
        self.assertEqual(camera_distance(np.zeros((1, 1)))[0, 0], 0)

    def test_projection_roundtrip(self):
        shot = study()
        d = np.full((32, 32), 0.87)
        y, x = np.where(d > 0)
        points, distance = shot.project(1, 0, y, x, d)
        np.testing.assert_allclose(points, [y, x], atol=1e-8)
        np.testing.assert_allclose(distance, 0.87, atol=1e-8)

    def test_no_spill_or_cross_cut_ghosts(self):
        shot = study()
        one = np.ones((16, 16), "f")
        gain, coverage, depth = one.copy(), one.copy(), one.copy()
        coverage[5, 4] = 0
        depth[6, 5] = 0.23
        shot.fields = lambda i: (gain, coverage, depth) if i == 1 else (one * 1.04, one, one)
        out = shot.filtered(1)
        self.assertEqual(out[5, 4], 1)
        self.assertEqual(out[6, 5], 1)
        self.assertGreater(out[7, 7], 1)
        np.testing.assert_array_equal(gain, one)

    def test_ends_do_not_wrap_and_seeks_are_deterministic(self):
        shot = study()
        one = np.ones((16, 16), "f")

        def fields(i):
            self.assertIn(i, range(3))
            return one * (1 + 0.04 * i), one, one

        shot.fields = fields
        first = shot.filtered(0).copy()
        last = shot.filtered(2)
        self.assertTrue(1 < first[6, 7] < 1.02)
        self.assertTrue(1.06 < last[6, 7] < 1.08)
        shot.filtered.cache_clear()
        np.testing.assert_array_equal(first, shot.filtered(0))


if __name__ == "__main__":
    main()
