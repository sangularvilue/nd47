from unittest import TestCase, main

import numpy as np

from PIL import Image

from eye_motion import dark_centre, observe, project, summarize, portrait_luma, peak_luma


class TestEyeMotion(TestCase):
    def test_highlight_excludes_sclera_and_averages_four_pixels(self):
        frame = np.zeros((960, 960), np.uint8)
        frame[480, 493] = 255
        frame[480, 480:485] = [125, 150, 100, 200, 35]
        self.assertEqual(peak_luma(frame, [480, 480]), 143.75)

    def test_cropped_sensor_origin_and_height(self):
        crop = Image.new("L", (384, 192), 120)
        gray = portrait_luma(crop, 960, True)
        self.assertEqual(gray.shape, (960, 960))
        self.assertEqual(gray[346, 288], 120)
        self.assertEqual(gray[345, 288], 255)
        self.assertEqual(gray[537, 671], 120)
        self.assertEqual(gray[538, 671], 255)
        with self.assertRaisesRegex(ValueError, "crop"):
            portrait_luma(crop, 1920, True)

    def test_expression_sensor_bounds(self):
        crop = Image.new("L", (272, 300), 64)
        gray = portrait_luma(crop, 544, expression=True)
        self.assertEqual(gray[136, 136], 64)
        self.assertEqual(gray[435, 407], 64)
        self.assertEqual(gray[436, 407], 255)
        self.assertEqual(gray[135, 136], 255)
        with self.assertRaises(ValueError):
            portrait_luma(crop, 544, True, expression=True)

    def test_dark_patch_is_measured_from_image(self):
        gray = np.full((384, 384), 130, np.uint8)
        gray[188:192, 195:199] = 5
        gray[80:120] = 0
        np.testing.assert_allclose(dark_centre(gray, [192, 192]), [197, 190])

    def test_depth_hides_pupil_behind_lid(self):
        # A planar cap under a flap. The centre vertex is on the optical axis.
        cap = np.array([[0, 0, 0], [-6, -6, 0], [6, -6, 0], [6, 6, 0], [-6, 6, 0]]) / 1000
        ix = np.array([[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1]])
        image = np.zeros((384, 384), np.uint8)
        for z, expected in ((-0.01, 1), (0.01, 0)):
            skin = project(cap * 2 + [0, 0, z], [0, 0, 1], np.eye(3), 384)[ix]
            obs = observe(image, skin, cap, ix, np.eye(4), [0, 0, 1], np.eye(3), 1)
            self.assertEqual(obs[1], expected)
            self.assertAlmostEqual(obs[2], np.degrees(0.049))
            revised = observe(image, skin, cap, ix, np.eye(4), [0, 0, 1], np.eye(3), 1, 0.018)
            self.assertAlmostEqual(revised[2], np.degrees(0.018))
            self.assertEqual(obs[:2], revised[:2])

    def test_closed_eyes_do_not_create_a_spurious_jump(self):
        data = np.zeros((5, 2, 7))
        data[:, :, :2] = 1
        data[2, :, :2] = 0
        data[:, :, 3] = np.array([0, 1, 15, -2, 0])[:, None]
        summary = summarize(data, 50)
        self.assertEqual(summary["irisHiddenBoth"], [52])
        self.assertEqual(summary["visiblePairs"], 2)
        self.assertEqual(summary["peakPupilStepPx"], 2)
        self.assertEqual(summary["peakAtFrame"], 54)
        self.assertEqual(summary["pupilStepOverOnePxAt"], [54])
        self.assertEqual(summary["darkCentreCorrelationXY"], [None, None])


if __name__ == "__main__":
    main()
