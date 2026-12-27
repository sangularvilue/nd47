"""Check attachment and blink kinematics without importing Blender."""

from unittest import TestCase, main

import numpy as np

from eyelids import Lashes, lash_grid


def example():
    strip, row, column = np.indices((12, 6, 19)).reshape(3, -1)
    side = np.where(strip < 6, 1, -1)
    # Mirror the U chart on the second eye. Shuffle cache order and source
    # numbering within each strip, as in a topology-preserving export.
    uv = np.column_stack([column * -side, -row])
    positions = np.column_stack(
        [side * (0.047 - 0.0016 * column), np.where(strip % 6 < 3, 0.004, -0.004), 0.0015 * row]
    )
    rng = np.random.default_rng(82)
    ids = np.arange(25351, 26719).reshape(12, 114)
    ids = rng.permuted(ids, axis=1).ravel()
    order = rng.permutation(len(strip))
    return dict(sourceIds=ids[order], uv=uv[order].ravel(), positions=positions[order].ravel())


class TestLashes(TestCase):
    def test_order_and_missing_source(self):
        part = example()
        grid = lash_grid(part)
        pos = part["positions"].reshape(-1, 3)[grid]
        self.assertTrue(np.all(np.diff(pos[..., 2], axis=1) > 0))
        self.assertTrue(np.all(np.diff(np.abs(pos[..., 0]), axis=2) < 0))
        part["sourceIds"] = part["sourceIds"][:-1]
        with self.assertRaisesRegex(ValueError, "full ICT"):
            lash_grid(part)

    def test_blink_moves_upper_row_without_stretch(self):
        part = example()
        groom = Lashes(part)
        rest = part["positions"].reshape(-1, 3)
        blink = rest.copy()
        top = blink[:, 1] > 0
        blink[top, 1] -= 0.008 + 1.4 * blink[top, 2]
        start = groom.points(rest)
        closed = groom.points(blink)
        self.assertEqual(start.shape, (336, 6, 3))
        self.assertTrue(np.all(np.diff(groom.radii, axis=1) < 0))
        upper = start[:, 0, 1] > 0
        self.assertEqual(upper.sum(), 222)
        self.assertTrue(np.all(closed[upper, -1, 1] < closed[upper, 0, 1]))
        np.testing.assert_allclose(closed[upper, 0], start[upper, 0] - [0, 0.008, 0], atol=1e-8)
        np.testing.assert_array_equal(closed[~upper], start[~upper])
        for points in (start, closed):
            length = np.linalg.norm(np.diff(points, axis=1), axis=-1)
            np.testing.assert_allclose(length, groom.length, atol=1e-8)
        np.testing.assert_array_equal(groom.points(rest), start)

    def test_collapsed_guides_fail_before_submission(self):
        part = example()
        with self.assertRaisesRegex(ValueError, "segment"):
            Lashes(part).points(np.zeros_like(part["positions"].reshape(-1, 3)))


if __name__ == "__main__":
    main()
