from unittest import TestCase

import numpy as np

from hair_light import smooth
from test_motion import study


class TestHairLight(TestCase):
    def test_pulse_and_disocclusion(self):
        shot = study()
        mask = np.ones((12, 12), 'f')
        mask[:, :2] = 0
        depth = np.ones_like(mask)
        other = depth.copy()
        other[:, 8:] = 1.2
        shot.fields = lambda i: (None, mask, depth if i == 1 else other)

        def read(i):
            light = np.full_like(mask, 80 if i == 1 else 65)
            rgb = np.repeat(light[:, :, None], 3, axis=2).astype('uint8')
            rgb[::2] += 10
            return rgb, light

        result, _, _ = smooth(shot, read, 1)
        original = read(1)[0]
        np.testing.assert_array_equal(result[:, :2], original[:, :2])
        np.testing.assert_array_equal(result[:, 8:], original[:, 8:])
        np.testing.assert_array_equal(result[1:-1, 3:7], original[1:-1, 3:7] - 10)

    def test_no_support(self):
        shot = study()
        shot.frames = [1]
        light = np.ones((8, 8), 'f')
        rgb = np.full((8, 8, 3), 50, 'uint8')
        shot.fields = lambda i: (None, light, light)
        result, _, _ = smooth(shot, lambda i: (rgb, light), 1)
        np.testing.assert_array_equal(result, rgb)
