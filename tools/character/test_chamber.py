from collections import Counter
from unittest import TestCase, main

import numpy as np

from chamber import APEX, DEPTH, GLOBE, IOR, LIMBUS, open_globe, recessed
from optics import cornea


def cap_points(radii, azimuths):
    radii = np.asarray(radii)
    return np.stack((radii * np.cos(azimuths), radii * np.sin(azimuths),
                     np.sqrt(APEX**2 - radii**2)), axis=-1)


class OpticalNormals:
    def normals_split_custom_set_from_vertices(self, normals):
        self.values = np.asarray(normals)


class TestChamber(TestCase):
    def test_oblique_incidence_refracts_toward_the_optical_normal(self):
        surface = cap_points([0.0025, 0.0045, 0.0061], [0.3, 1.1, -2.2])
        optical = OpticalNormals()
        cornea(optical, surface)
        transmitted = recessed(surface) - surface
        transmitted /= np.linalg.norm(transmitted, axis=1, keepdims=True)
        incident = np.broadcast_to([0, 0, -1], transmitted.shape)

        incoming_sine = np.linalg.norm(np.cross(incident, optical.values), axis=1)
        transmitted_sine = np.linalg.norm(np.cross(transmitted, optical.values), axis=1)
        np.testing.assert_allclose(incoming_sine, IOR * transmitted_sine, rtol=1e-12)
        self.assertTrue(np.all(np.einsum("ij,ij->i", transmitted, optical.values) < 0))
        self.assertTrue(np.all(np.einsum("ij,ij->i", surface[:, :2], transmitted[:, :2]) < 0))
        np.testing.assert_allclose(
            np.einsum("ij,ij->i", transmitted, np.cross(incident, optical.values)), 0, atol=1e-12
        )

    def test_axis_is_fixed_and_pupil_recess_is_rotationally_symmetric(self):
        pupil = 0.006125 * 0.406
        surface = cap_points([0, pupil, pupil, pupil, pupil], np.arange(5) * np.pi / 2)
        original = surface.copy()
        pigment = recessed(surface)

        np.testing.assert_array_equal(surface, original)
        np.testing.assert_allclose(pigment[:, 2], APEX - DEPTH)
        np.testing.assert_array_equal(pigment[0, :2], [0, 0])
        np.testing.assert_allclose(pigment[1:3, :2], -pigment[3:5, :2], atol=1e-12)
        radii = np.linalg.norm(pigment[1:, :2], axis=1)
        self.assertGreater(radii[0], 0)
        self.assertLess(radii[0], pupil)
        np.testing.assert_allclose(radii, radii[0])

    def test_open_sclera_faces_out_and_fits_under_the_cornea(self):
        part = {}
        open_globe(part)
        points = np.asarray(part["positions"]).reshape(-1, 3)
        faces = np.asarray(part["ix"]).reshape(-1, 3)
        uv = np.asarray(part["uv"]).reshape(-1, 2)
        np.testing.assert_allclose(uv, 0.5 + points[:, :2] / (2 * GLOBE))
        self.assertTrue(np.all((uv >= 0) & (uv <= 1)))

        triangle = points[faces]
        normal = np.cross(triangle[:, 1] - triangle[:, 0], triangle[:, 2] - triangle[:, 0])
        centre = triangle.mean(axis=1)
        sphere = np.isclose(np.linalg.norm(points, axis=1), GLOBE, rtol=0, atol=1e-10)
        outside = sphere[faces].all(axis=1)
        self.assertTrue(outside.any())
        self.assertTrue(np.all(np.einsum("ij,ij->i", normal[outside], centre[outside]) > 0))
        self.assertTrue(np.all(np.linalg.norm(normal, axis=1) > 0))

        edges = np.concatenate((faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]))
        directed = Counter(map(tuple, edges))
        self.assertTrue(all(count == 1 for count in directed.values()))
        boundary = np.array([edge for edge in directed if edge[::-1] not in directed])
        self.assertGreater(len(boundary), 0)
        rim = points[np.unique(boundary)]
        np.testing.assert_allclose(rim[:, 2], APEX - DEPTH - 0.00035)
        recessed_edge = recessed(cap_points([LIMBUS], [0]))[0]
        self.assertTrue(np.all(np.linalg.norm(rim[:, :2], axis=1) < recessed_edge[0]))

        outer_rim = points[sphere & (points[:, 2] > 0)
                           & np.isclose(np.linalg.norm(points[:, :2], axis=1), LIMBUS)]
        self.assertGreater(len(outer_rim), 0)
        cornea_edge_z = cap_points([LIMBUS], [0])[0, 2]
        self.assertTrue(np.all(outer_rim[:, 2] < cornea_edge_z))


if __name__ == "__main__":
    main()
