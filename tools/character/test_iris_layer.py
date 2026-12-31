import unittest
import numpy as np
from optics import lower_tint


class LowerMargin(unittest.TestCase):
    def test_lower_margin_motion_and_winding(self):
        rim = np.array([[.04, -.006, .01], [.02, -.006, .01]])
        points = np.array([[.03, -.0064, .01], [.03, -.0044, .01], [.03, -.0024, .01]])
        np.testing.assert_allclose(lower_tint(points, rim), [.5, .75, 1])
        np.testing.assert_allclose(lower_tint(points, rim[::-1]), [.5, .75, 1])
        np.testing.assert_allclose(lower_tint(points, rim + [0, .005, 0]), .5)
