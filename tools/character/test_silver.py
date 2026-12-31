import unittest

import numpy as np
from silver import silver_tint


class Silver(unittest.TestCase):
    def test_graded_response(self):
        tint = np.array([0.23, 0.5, 1, 1.5, 3.5], dtype='f')
        self.assertIs(tint, silver_tint(tint, 0))
        previous = tint
        for gray in (1, 33, 80, 91, 100):
            mixed = silver_tint(tint, gray)
            self.assertEqual(mixed.dtype, tint.dtype)
            self.assertEqual(mixed[2], 1)
            self.assertTrue((np.diff(mixed) > 0).all())
            self.assertTrue((abs(mixed - 1) <= abs(previous - 1)).all())
            if gray >= 80:
                self.assertLess(mixed.max() * .48, 1)
            previous = mixed

    def test_detail_restores_only_part_of_the_lost_contrast(self):
        from silver import pigment_gain
        tint = np.array([.45, 1.45], dtype='f')
        self.assertEqual(pigment_gain(0), 1)
        for gray in (26, 60, 91, 100):
            signal = abs(np.log(silver_tint(tint, gray)))
            restored = signal * pigment_gain(gray)
            self.assertTrue((signal < restored).all())
            self.assertTrue((restored < abs(np.log(tint))).all())
