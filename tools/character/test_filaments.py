"""Root taper, subpixel depth and visibility on the optional film groom."""

import ctypes
from pathlib import Path
import shutil
import subprocess
import tempfile
from unittest import TestCase, skipUnless

import numpy as np

from comb import comb, edge_weight
from filaments import rasterize, detail


class Hairline(TestCase):
    def test_boundary_wraps_at_nape(self):
        angle = np.array([np.pi - 0.01, -np.pi + 0.01, np.pi - 0.01])
        lat = np.array([1.6, 1.58, 1.35])
        normal = np.stack(
            [np.sin(lat) * np.sin(angle), np.cos(lat), np.sin(lat) * np.cos(angle)], -1
        )
        weights = edge_weight(normal[:, None]).ravel()
        self.assertAlmostEqual(weights[0], 1)
        self.assertGreater(weights[1], 0.80)
        self.assertEqual(weights[2], 0)

    def test_short_hairs_are_finer_and_repeatable(self):
        guides = np.zeros((80, 10, 3))
        guides[:, :, 1] = 0.055
        guides[:, :, 2] = 0.008
        guides[:, :, 0] = np.linspace(0, 0.04, 10)
        paths, radius, tint = comb(guides, 1)
        self.assertEqual(paths.shape, (560, 10, 3))
        lengths = np.linalg.norm(np.diff(paths, axis=1), axis=2).sum(1)
        self.assertTrue(np.all(radius[:, 0] > radius[:, -1]))
        self.assertLess(
            np.median(radius[lengths < 0.028, 0]), np.median(radius[lengths > 0.032, 0])
        )
        for first, second in zip([paths, radius, tint], comb(guides, 1)):
            np.testing.assert_array_equal(first, second)

    def test_detail_stays_within_cycles_coverage(self):
        coverage = np.zeros((24, 24), "f")
        coverage[8:16, 8:16] = 1
        field = np.ones((24, 24, 2), "f")
        field[:, 10, 0] = -2
        gain = detail(field, coverage, 1.15)
        np.testing.assert_array_equal(gain[coverage == 0], 1)
        self.assertLess(gain[10, 10], 1)
        self.assertGreater(gain[10, 11], 1)
        np.testing.assert_allclose(detail(np.ones_like(field), coverage, 1), 1)


@skipUnless(shutil.which("g++"), "Install g++ for optional Cycles curve tests")
class CurveRaster(TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        lib = Path(tmp.name) / "filaments.so"
        subprocess.run(
            [
                "g++",
                "-std=c++17",
                "-shared",
                "-fPIC",
                "-O2",
                Path(__file__).with_name("filaments.cpp"),
                "-o",
                lib,
            ],
            check=True,
        )
        cls.library = ctypes.CDLL(str(lib))

    def test_frontmost_tapered_curve_wins(self):
        near = np.array([[-0.11, 0, 1, 0.013], [0.11, 0, 1, 0.001]], "f")
        paths = np.array([near, near * 2])
        image = rasterize(self.library, paths, [0.55, -0.7], 64, 8)
        self.assertGreater(image[31, 20, 1], image[31, 48, 1])
        self.assertGreater(image[31, 20, 1], 0)
        np.testing.assert_allclose(image[..., 0], 0.55 * image[..., 1], atol=1e-6)
        np.testing.assert_array_equal(
            image, rasterize(self.library, paths[::-1], [-0.7, 0.55], 64, 8)
        )
        np.testing.assert_array_equal(image[:25], 0)

    def test_diagonal_strip_covers_all_visible_pixels(self):
        # A straight constant-depth fibre's projected disk sweep is a capsule.
        # Include both slope signs and ends that extend beyond the frame.
        from optics import LENS, SENSOR

        y, x = np.indices((64, 64), dtype=float) + 0.5 - 32
        for a, b in [((-41, -21), (42, 24)), ((-29, 41), (26, -34)), ((-34, 1), (24, 5))]:
            dx, dy = np.subtract(b, a)
            t = np.clip(((x-a[0])*dx + (y-a[1])*dy) / (dx*dx + dy*dy), 0, 1)
            mask = np.hypot(x - a[0] - t*dx, y - a[1] - t*dy) < 1.37
            scale = SENSOR / (64 * LENS)
            points = [[u*scale, -v*scale, 1, 1.37*scale] for u,v in (a,b)]
            image = rasterize(self.library, [points], [1], 64, 1)
            np.testing.assert_array_equal(image[..., 1], mask)

    def test_invalid_shapes_never_reach_the_native_interface(self):
        path = np.zeros((1, 5, 4))
        with self.assertRaises(ValueError):
            rasterize(self.library, path, [1, 2], 64, 1)
        path[0, 0, 1] = np.nan
        with self.assertRaises(ValueError):
            rasterize(self.library, path, [1], 64, 1)


class ProjectedCache(TestCase):
    def test_only_exact_geometry_and_sampling_can_be_reused(self):
        from filaments import cached_field, field_key

        points = np.ones((2, 3, 4), "f")
        tint = np.ones(2, "f")
        original = field_key(b"a", points, tint, 4, 7)
        for key in (
            field_key(b"b", points, tint, 4, 7),
            field_key(b"a", points + 0.001, tint, 4, 7),
            field_key(b"a", points, tint + 0.01, 4, 7),
            field_key(b"a", points, tint, 4, 6),
            field_key(b"a", points, tint, 8, 7),
        ):
            self.assertNotEqual(original, key)
        with tempfile.TemporaryDirectory() as folder:
            p = Path(folder) / "first.npz"
            q = Path(folder) / "second.npz"
            src = np.random.default_rng(481).random((4, 4, 2), dtype=np.float32)
            rendered, hit = cached_field([p], original, 4, lambda: src)
            self.assertFalse(hit)
            copied, hit = cached_field([q, p], original, 4, lambda: self.fail("unexpected rebuild"))
            self.assertTrue(hit)
            np.testing.assert_array_equal(copied, rendered)
            p.write_bytes(p.read_bytes()[:100])
            _, hit = cached_field([p], original, 4, lambda: src)
            self.assertFalse(hit)
            _, hit = cached_field([p], key, 4, lambda: src)
            self.assertFalse(hit)


class PigmentShoulder(TestCase):
    def test_white_and_black_endpoints_and_monotonicity(self):
        from resolve import pigment_shoulder

        m = np.linspace(0, 1, 501, dtype='f')[None, :, None]
        rgb = m * np.array([1, .67, .25], dtype='f')
        for g in (.53, 1, 1.53):
            gain = np.full(m.shape[:2], g, 'f')
            result = rgb * pigment_shoulder(rgb, gain)[..., None]
            np.testing.assert_array_equal(result[:, [0,-1]], rgb[:, [0,-1]])
            self.assertTrue(np.all(np.diff(result, axis=1) > 0))
            np.testing.assert_allclose(result[..., 1], .67 * result[..., 0], atol=1e-7)
            np.testing.assert_allclose(result * pigment_shoulder(result, 1 / gain)[..., None], rgb, atol=3e-7)
            if g == 1:
                np.testing.assert_array_equal(result, rgb)

    def test_invalid_pigment(self):
        from resolve import pigment_shoulder

        image = np.ones((2, 2, 3), 'f')
        for gain in (np.ones((1, 2)), np.zeros((2, 2)), np.full((2, 2), np.nan)):
            with self.assertRaises(ValueError):
                pigment_shoulder(image, gain)
