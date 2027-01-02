from unittest import TestCase

import numpy as np
from optics import lip_gloss
from resolve import skin_gain


class TestSkin(TestCase):
    def test_wet_band_is_outside_the_open_mouth(self):
        chart = np.array([[512, y] for y in [495, 533, 560, 581, 601, 636, 681]] + [[640, 601]])
        uv = chart / [1536, -1024] + [0, 1]
        wet = lip_gloss(uv)
        self.assertGreater(wet[1], 0.40)
        self.assertGreater(wet[5], 0.9)
        self.assertLess(np.max(wet[[0, 2, 3, 4, 6, 7]]), 0.02)

    def test_constant_pigment_with_holes_and_partial_coverage(self):
        field = np.ones((16, 16, 3), dtype='f') * [0.32, 0.51, 1]
        field[4:8, 3:8] *= 0.83
        field[6:8, 6:9] = 0
        np.testing.assert_allclose(skin_gain(field), 1)

    def test_bounded_gain_and_no_gain_outside_skin(self):
        field = np.ones((16, 16, 3), dtype='f') * [0.32, 0.51, 1]
        field[1] = 0
        field[8, 8] = [1, 1, 1]
        field[9, 9] = [0, 0, 1]
        gain = skin_gain(field)
        np.testing.assert_allclose(gain[1], 1)
        self.assertTrue(1 < gain[8, 8] <= 1.095)
        self.assertTrue(0.885 <= gain[9, 9] < 1)

    def test_relief_control_preserves_albedo_and_boundaries(self):
        image = np.ones((10, 10, 3), dtype='f') * [.3, .45, 1]
        image[3, 3, 1] = .55
        image[7, 7, 0] = .35
        image[0] = 0
        flat, half, full = [skin_gain(image, k) for k in (0, .5, 1)]
        self.assertEqual(flat[3, 3], 1)
        self.assertGreater(full[3, 3], half[3, 3])
        self.assertGreater(half[3, 3], flat[3, 3])
        self.assertGreater(flat[7, 7], 1)
        self.assertEqual(flat[7, 7], full[7, 7])
        np.testing.assert_array_equal(half[0], 1)
        np.testing.assert_array_equal(full, skin_gain(image))
        for value in [-1, 1.1, float('nan')]:
            with self.assertRaises(ValueError):
                skin_gain(image, value)
