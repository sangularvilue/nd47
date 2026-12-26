"""Projected hair pigment should preserve silhouettes and neutral patches."""

from unittest import TestCase, main

import numpy as np

from resolve import strand_gain


class StrandGain(TestCase):
    def test_flat_tint_survives_partial_coverage(self):
        mask = np.random.default_rng(96).uniform(size=(33, 27)).astype("f")
        pigment = mask[..., None] * np.array([0.9, 0.75, 1], "f")
        np.testing.assert_allclose(strand_gain(pigment), 1, atol=1e-6)

    def test_detail_stays_inside_coverage(self):
        pigment = np.zeros((48, 40, 3), "f")
        pigment[10:40, :30] = [1, 0.5, 1]
        pigment[22:24, :30, 0] = 3.5
        pigment[25:27, :30, 0] = 0.2
        result = strand_gain(pigment)
        np.testing.assert_array_equal(result[pigment[:, :, 2] == 0], 1)
        self.assertGreater(result[22, 15], 1)
        self.assertLess(result[25, 15], 1)
        self.assertTrue(np.all((result >= 0.70) & (result <= 1.33)))

    def test_no_contamination_between_edges(self):
        pigment = np.ones((48, 40, 3), "f")
        pigment[:, -1, 0] = 2.9
        np.testing.assert_allclose(strand_gain(pigment)[:, :4], 1, atol=1e-6)


if __name__ == "__main__":
    main()
