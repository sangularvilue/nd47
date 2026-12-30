"""Exercise the face-only cache path on tiny synthetic frame buffers."""

from copy import deepcopy
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, main

from speech import fingerprint, licensed, reuse, ROOT, unchanged_faces
from talking_study import verify_passes


class TestReuse(TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.previous = Path(tmp.name) / "previous"
        self.current = Path(tmp.name) / "current"
        self.take = {
            "frames": [[], [], []],
            "recipe": {},
            "meshes": [{"name": "head", "sourceIds": [1]}],
        }
        self.hdri = Path(tmp.name) / "room.hdr"
        self.hdri.write_bytes(b"lighting")
        self.frames = self.current / "passes"
        for p in [self.previous, self.current]:
            (p / "passes").mkdir(parents=True)
            (p / "scene.json").write_text(json.dumps(self.take))
            (p / "face.bin").write_bytes(bytes(36))
            (p / "outfit.bin").write_bytes(b"garment")
            (p / "skin.png").write_bytes(b"skin")
        (self.current / "face.bin").write_bytes(bytes(12) + b"A" * 12 + bytes(12))
        self.source = self.previous / "passes"
        for i in range(3):
            (self.source / f"{i:04}.exr").write_bytes(bytes([i]))
        (self.source / "inputs.sha256").write_text(
            fingerprint(self.previous, self.hdri, "recital", 384, 5)
        )

    def copy(self):
        return reuse(
            self.previous,
            self.previous,
            self.current,
            self.take,
            self.frames,
            range(3),
            self.hdri,
            "recital",
            384,
            5,
        )

    def test_check_passes_independently(self):
        for i in range(3):
            for ext in ("exr", "png"):
                name = f"{i:04}.{ext}"
                (self.source / name).write_bytes(bytes([i]))
                (self.frames / name).write_bytes(bytes([i + (i == 1)]))

        def proof():
            return verify_passes(self.previous, self.current, [1], range(3))

        self.assertEqual(proof(), {"exr": [1], "png": [1]})
        (self.frames / "0000.png").write_bytes(b"X")
        with self.assertRaisesRegex(ValueError, "png differences"):
            proof()
        (self.frames / "0001.exr").write_bytes(bytes([1]))
        with self.assertRaisesRegex(ValueError, "exr differences"):
            proof()

    def test_unchanged_only(self):
        self.take["recipe"]["growth"] = "Adult"
        result = self.copy()
        self.assertEqual(result["copied"], [0, 2])
        self.assertEqual(result["changed"], [1])
        self.assertFalse((self.frames / "0001.exr").exists())
        (self.frames / "0000.exr").write_bytes(b"new")
        self.assertEqual((self.source / "0000.exr").read_bytes(), bytes([0]))

    def test_reject_changed_inputs(self):
        for file in ["outfit.bin", "skin.png", "face.bin"]:
            p = self.current / file
            original = p.read_bytes()
            p.write_bytes(b"partial")
            with self.assertRaises(ValueError):
                self.copy()
            p.write_bytes(original)
        for item in ["recipe", "frames", "meshes"]:
            take = deepcopy(self.take)
            take[item] = None
            if item == "recipe":
                take[item] = {"growth": "Age 9"}
            with self.assertRaises(ValueError):
                unchanged_faces(self.previous, self.current, take, range(3))
        self.hdri.write_bytes(b"changed light")
        with self.assertRaises(ValueError):
            self.copy()

    def test_authored_audition_preserves_the_licensed_reading(self):
        clip = json.loads((ROOT / "assets/character/audition-track.json").read_text())
        self.assertTrue(licensed(dict(clip=clip, mode="Talk", fps=24)))
        for key, bad in (("audio", "other.ogg"), ("tracks", {}), ("phones", []), ("duration", 3)):
            self.assertFalse(licensed(dict(clip={**clip, key: bad}, mode="Talk", fps=24)))

    def test_readings_require_unchanged_curves(self):
        for name in ("quiet", "story", "flow"):
            with self.subTest(name=name):
                clip = json.loads((ROOT / f"assets/character/{name}-track.json").read_text())
                self.assertTrue(licensed(dict(clip=clip, mode="Talk", fps=24)))
                clip["tracks"]["jawOffset"][1][1] += 0.01
                self.assertFalse(licensed(dict(clip=clip, mode="Talk", fps=24)))

    def test_eye_matrices_are_part_of_the_frame(self):
        scene = self.take
        scene.update(
            fps=24, mode="Talk", clip=json.loads((ROOT / "assets/character/cart.json").read_text())
        )
        scene["meshes"].append(dict(name="iris"))
        scene["frames"] = [[[0.0] * 16, [0.0] * 16] for _ in range(3)]
        (self.previous / "scene.json").write_text(json.dumps(scene))
        scene["clip"]["delivery"]["eyeKeys"] = [[0.04, 0.13, 0.1, 0.25]]
        self.assertTrue(licensed(scene))
        check = lambda: unchanged_faces(self.previous, self.current, scene, range(3))
        self.assertEqual(check(), [0, 2])
        scene["frames"][2][1][0] = 0.18
        self.assertEqual(check(), [0])
        scene["frames"][0][0][0] = 0.1
        with self.assertRaisesRegex(ValueError, "Non-eye"):
            check()
        for bad in [
            None,
            [],
            [[0.1]],
            [[1, False, 0, 0]],
            [[1, 0.3, 0, 0]],
            [[1, 0, 0, 1.1]],
            [[2, 0, 0, 0], [1, 0, 0, 0]],
        ]:
            scene["clip"]["delivery"]["eyeKeys"] = bad
            self.assertFalse(licensed(scene))

    def test_pitch_and_phrasing_are_allowed_differences(self):
        clip = json.loads((ROOT / "assets/character/cart.json").read_text())
        take = dict(clip=clip, mode="Talk", fps=24)
        self.assertTrue(licensed(take))
        clip["delivery"]["inflection"] = json.loads(
            (ROOT / "assets/character/cart-pitch.json").read_text()
        )
        self.assertTrue(licensed(take))
        for value in (-0.1, 1.1, False, "0.1", float("nan")):
            clip["delivery"]["phrasing"] = value
            self.assertFalse(licensed(take))
        clip["delivery"]["phrasing"] = 0.85
        self.assertTrue(licensed(take))
        clip["phones"].pop()
        self.assertFalse(licensed(take))


if __name__ == "__main__":
    main()
