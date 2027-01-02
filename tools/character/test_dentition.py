"""Adult ICT dental finish checks without a Blender process or a face cache."""

from unittest import TestCase

import numpy as np

from dentition import finish


class TestDentition(TestCase):
    def setUp(self):
        # Two arches of connected triangles, one unused vertex at the end.
        points, triangles = [], []
        for arch in (1, -1):
            for side in (-1, 1):
                for rank in range(8):
                    start = len(points)
                    for y in (0, 3, 11):
                        for x in (-1, 0, 1):
                            points.append((side * (3 + rank * 5) + x, arch * y, 28 - rank * 6))
                    for i in (0, 1, 3, 4):
                        a = start + i
                        triangles.extend([(a, a + 1, a + 3), (a + 1, a + 3, a + 4)])
        self.points = np.asarray(points + [(0, 0, 0)], float) * 0.001
        self.faces = np.asarray(triangles)

    def test_wear_stays_on_upper_crowns(self):
        original = self.points.copy()
        tint, wear = finish(self.points, self.faces)
        np.testing.assert_array_equal(original, self.points)
        self.assertTrue(np.all((wear >= 0) & (wear <= 0.00105)))
        self.assertEqual(wear[-1], 0)
        heights = wear[:-1].reshape(2, 2, 8, 3, 3)
        np.testing.assert_array_equal(heights[1], 0)
        np.testing.assert_array_equal(heights[:, :, 3:], 0)
        np.testing.assert_array_equal(heights[:, :, :, 2], 0)
        self.assertTrue(np.all(heights[0, :, :3, 0] > 0))
        self.assertNotEqual(heights[0, 0, 0, 0, 1], heights[0, 1, 0, 0, 1])
        np.testing.assert_array_equal(tint[-1], 1)
        self.assertTrue(np.all((tint > 0) & (tint <= 1)))
        edge, mid, root = tint[[1, 4, 7], :3]
        self.assertLess(edge.mean(), mid.mean())
        self.assertLess(root.mean(), mid.mean())
        self.assertLess(edge[0] / edge[2], mid[0] / mid[2])
        self.assertGreater(root[0] / root[2], mid[0] / mid[2])

    def test_portrait_shader_receives_shade(self):
        from unittest.mock import Mock
        from optics import enamel

        mesh = Mock()
        groups = [None] * 3 + [{"start": 0, "count": self.faces.size}]

        def colors(amount):
            enamel(mesh, self.points, self.faces, groups, amount)
            key, rgba = mesh.color_attributes.new.return_value.data.foreach_set.call_args.args
            self.assertEqual(key, "color")
            return rgba.reshape(-1, 4)

        bare = colors(0)
        shaded = colors(70)
        self.assertTrue(np.all(shaded[:-1, :3] < bare[:-1, :3]))
        np.testing.assert_array_equal(shaded[-1], bare[-1])
        np.testing.assert_array_equal(shaded[:, 3], bare[:, 3])

    def test_existing_portrait_shade_only(self):
        original = np.random.default_rng(213).uniform(.3, .9, (len(self.points), 4)).astype("f")
        gold = original.copy()
        values = []
        for amount in (0, 50, 100):
            tint, trim = finish(self.points, self.faces, amount, base_tint=original)
            np.testing.assert_array_equal(trim, 0)
            np.testing.assert_array_equal(tint[:, 3], gold[:, 3])
            np.testing.assert_array_equal(tint[-1], gold[-1])
            values.append(tint)
        np.testing.assert_array_equal(original, gold)
        np.testing.assert_array_equal(values[0], gold)
        np.testing.assert_allclose(values[1], (gold + values[2]) / 2, atol=1e-7)
        assert np.all(values[2][:-1, :3] < gold[:-1, :3])
        with self.assertRaises(ValueError):
            finish(self.points, self.faces, 10, base_tint=gold[:, :3])

    def test_dentin_shade_preserves_bite(self):
        original, wear = finish(self.points, self.faces)
        for amount in (-1, 101, np.nan):
            with self.assertRaises(ValueError):
                finish(self.points, self.faces, amount)
        full, after = finish(self.points, self.faces, 100)
        mid, _ = finish(self.points, self.faces, 50)
        np.testing.assert_array_equal(wear, after)
        np.testing.assert_allclose(mid, (original + full) / 2, atol=1e-7)
        np.testing.assert_array_equal(full[-1], original[-1])
        np.testing.assert_array_equal(full[:, 3], original[:, 3])
        fraction = full[:-1, :3] / original[:-1, :3]
        self.assertTrue(np.all((fraction > 0.48) & (fraction < 1)))
        self.assertTrue(np.all(fraction[:, 0] > fraction[:, 2]))

    def test_oral_shading_preserves_geometry_and_shade_control(self):
        base, wear = finish(self.points, self.faces)
        light, same = finish(self.points, self.faces, oral=True)
        mid, _ = finish(self.points, self.faces, 50, oral=True)
        dark, worn = finish(self.points, self.faces, 100, oral=True)
        np.testing.assert_array_equal(wear, same)
        np.testing.assert_array_equal(wear, worn)
        np.testing.assert_array_equal(light[-1], base[-1])
        np.testing.assert_array_equal(light[:, 3], base[:, 3])
        np.testing.assert_allclose(mid, (light + dark) / 2, atol=1e-7)
        self.assertTrue(np.all(light[:-1, :3] > dark[:-1, :3]))
        self.assertTrue(np.all((light > 0) & (light <= 1)))
        # Distal edges receive more correction than the centre.
        relative = light[:9, 0] / base[:9, 0]
        self.assertGreater(relative[3], relative[4])
        self.assertGreater(relative[5], relative[4])

    def test_triangle_order_is_irrelevant(self):
        gold = finish(self.points, self.faces)
        reordered = finish(self.points, self.faces[::-1])
        for a, b in zip(gold, reordered):
            np.testing.assert_array_equal(a, b)

    def test_missing_tooth_fails_closed(self):
        with self.assertRaisesRegex(ValueError, "32 disconnected"):
            finish(self.points, self.faces[8:])


class SmileCache(TestCase):
    def test_recorded_closures(self):
        """Set SMILE_CACHE to the section 51 Smile export for an integration test."""
        import json
        import os
        from pathlib import Path

        from aperture import visible_mouth
        from optics import PORTRAIT

        if not os.environ.get("SMILE_CACHE"):
            self.skipTest("Set SMILE_CACHE to run on the optional Smile export")
        folder = Path(os.environ["SMILE_CACHE"])
        scene = json.loads((folder / "scene.json").read_text())
        part = next(p for p in scene["meshes"] if p["name"] == "head")
        _, unique, inverse = np.unique(part["sourceIds"], return_index=True, return_inverse=True)
        points = np.reshape(part["positions"], (-1, 3))[unique]
        group = part["groups"][3]
        start, count = group["start"], group["count"]
        triangles = inverse[np.reshape(part["ix"][start : start + count], (-1, 3))]
        _, wear = finish(points, triangles)
        faces = np.memmap(
            folder / "face.bin", np.float32, "r", shape=(len(scene["frames"]), len(inverse), 3)
        )
        evidence = Path(__file__).resolve().parents[2] / "docs/character/evidence"
        report = json.loads((evidence / "smile-contact.json").read_text())
        contacts = [round(p["second"] * report["fps"]) for p in report["closures"]]
        posed = {i: faces[i].copy() for i in contacts + [115]}
        for p in posed.values():
            p[:, 1] += wear[inverse]
        results = visible_mouth(scene, posed, contacts + [115], offset=PORTRAIT)
        self.assertEqual(len(contacts), 10)
        self.assertTrue(all(r["total"] == 0 for r in results[:-1]))
        before = visible_mouth(scene, faces, [115], offset=PORTRAIT)[0]
        after = results[-1]
        self.assertEqual(before["total"], after["total"])
        ratio = after["visiblePixels"]["teeth"] / before["visiblePixels"]["teeth"]
        self.assertTrue(0.90 < ratio < 1)
