from unittest import TestCase

import numpy as np

from resolve import add_reflection


class TestReflection(TestCase):
    def test_linear_energy_and_antialiased_boundary(self):
        color = np.ones((2, 2, 3), dtype='f') * 0.75
        reflect = np.zeros_like(color)
        reflect[0, 0] = (0.75, 0.9, 1.5)
        coverage = np.array([[0.5, 0], [0, 0]])
        result = add_reflection(color, reflect, coverage)
        # No second multiplication by coverage or clipping before AgX.
        np.testing.assert_allclose(result[0, 0], [1.5, 1.65, 2.25])
        np.testing.assert_allclose(result[1], color[1])
        np.testing.assert_allclose(color, 0.75)

    def test_reject_misaligned_or_invalid_layers(self):
        color = np.zeros((2, 2, 3), dtype='f')
        coverage = np.zeros((2, 2))
        with self.assertRaisesRegex(ValueError, 'crop'):
            add_reflection(color, color[:1], coverage)
        with self.assertRaisesRegex(ValueError, 'visible eye'):
            add_reflection(color, color + 0.125, coverage)
        for bad in (float('nan'), -1, float('inf')):
            with self.assertRaisesRegex(ValueError, 'radiance'):
                add_reflection(color, color + bad, coverage)
