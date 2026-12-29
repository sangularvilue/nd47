from unittest import TestCase
import numpy as np
from seat import lid_center, exposure


class TestSeat(TestCase):
    def test_centroid_is_independent_of_winding_and_closed_is_undefined(self):
        rim = [[0, 0], [2, 0], [2, 4], [0, 4]]
        centers, areas = lid_center(np.array([rim, rim[::-1], [[2, 1]] * 4]))
        np.testing.assert_allclose(centers[:2], [[1, 2], [1, 2]])
        np.testing.assert_allclose(areas, [8, 8, 0])
        self.assertTrue(np.isnan(centers[2]).all())

    def test_pixel_centres_and_partial_coverage_are_preserved(self):
        mask = np.array([[0.25, 0.75, 0, 0, 1.0], [0, 0, 0, 1.0, 0]])
        self.assertEqual(exposure(mask, 2), [(1, 1.25), (2, 4)])
        self.assertEqual(exposure(mask * 0, 2), [(0, None), (0, None)])
        with self.assertRaises(ValueError):
            exposure(mask, 0)

    def test_upper_lid_filters_diffuse_in_head_space(self):
        from optics import lid_tint
        rim = np.array([[0.01, 0.0, 0], [-0.01, 0.0, 0]])
        points = np.array([[0, 0.002, 0], [0, -0.0024, 0], [0, -0.007, 0]])
        np.testing.assert_allclose(lid_tint(points, rim), [0.43, 0.715, 1])
        np.testing.assert_allclose(lid_tint(points, rim - [0, 0.01, 0]), 0.43)
