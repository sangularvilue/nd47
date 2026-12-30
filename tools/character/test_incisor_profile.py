import unittest
import numpy as np

from incisor_profile import crossing, patch


class MouthTests(unittest.TestCase):
    def test_segment_pierces_triangle_interior(self):
        lip = np.array([[[0.0, 0.0, 0.0], [2.0, 0.0, 0.0], [0.0, 2.0, 0.0]]])
        tooth = np.array([[[0.5, 0.5, 1.0], [0.5, 0.5, -1.0], [1.0, 0.5, 1.0]]])
        self.assertEqual(crossing(tooth, lip), 1)
        self.assertEqual(crossing(lip, tooth), 1)
        # Bounding boxes still overlap after the actual contact is lost.
        self.assertEqual(crossing(lip, tooth + [1.0, 0.5, 0]), 0)
        self.assertEqual(crossing(lip, tooth + [0, 0, 2]), 0)

    def test_uv_split_is_connected(self):
        src = np.array([0, 1, 2, 2, 3, 4, 5, 6, 7])
        triangles = np.arange(9).reshape(3, 3)
        np.testing.assert_array_equal(patch(triangles, src, [0], 10), triangles[:2])
