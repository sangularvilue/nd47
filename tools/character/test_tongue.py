"""Geometry regressions for the posed tongue audit."""
from importlib import import_module
from unittest import TestCase

import numpy as np

contact = import_module('tongue-contact')


class TongueContacts(TestCase):
    def test_contact_classification(self):
        triangle = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0]], float)
        candidates = np.array([
            triangle + [0, 0, 0.001],
            triangle + [0.6, 0.6, 0],
            triangle + [0.1, 0.1, 0],
            triangle + [1, 0, 0],
            [[0.1, 0.2, -1], [0.1, 0.2, 1], [0.25, 0.6, 0]],
        ])
        tip, teeth = contact.contact_pairs(triangle[None, :, :], candidates)
        np.testing.assert_array_equal(tip, [0, 0, 0])
        np.testing.assert_array_equal(teeth, [2, 3, 4])

    def test_no_overlap(self):
        triangle = np.array([[[0, 0, 0], [1, 0, 0], [0, 1, 0]]], float)
        self.assertEqual(len(contact.contact_pairs(triangle, triangle + 4)[0]), 0)
