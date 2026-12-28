"""Check both encoded cast studies against their individual unencoded frames."""
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from PIL import Image


def check(folder, name, columns, rows, width, count, rate, start):
    movie = folder / (name + ".mp4")
    info = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-of", "json", movie
    ]))["streams"]
    video, audio = info
    assert video["width"] == columns * width and video["height"] == rows * width
    assert video["avg_frame_rate"] == f"{rate}/1" and int(video["nb_frames"]) == count
    assert audio["codec_type"] == "audio" and abs(float(audio["duration"]) - count / rate) < 0.003

    def pcm(file, seconds):
        data = subprocess.check_output([
            "ffmpeg", "-v", "error", "-ss", str(seconds), "-i", file, "-t", str(count / rate),
            "-ac", "1", "-ar", "16000", "-f", "f32le", "-"
        ])
        return np.frombuffer(data, np.float32)

    voice = pcm("assets/character/cart.ogg", start / 24)
    mix = pcm(movie, 0)
    n = min(len(voice), len(mix))
    corr = np.corrcoef(voice[:n], mix[:n])[1, 0]
    assert corr > 0.98, corr
    errors = []
    with subprocess.Popen([
        "ffmpeg", "-v", "error", "-threads", "1", "-i", movie, "-pix_fmt", "rgb24", "-f", "rawvideo", "-"
    ], stdout=subprocess.PIPE) as decoder:
        for f in range(count):
            data = decoder.stdout.read(columns * rows * width * width * 3)
            pixels = np.frombuffer(data, np.uint8).reshape(rows, width, columns, width, 3)
            for i in range(columns * rows):
                if name == "quiet":
                    path = folder / ["previous", "quiet/out"][i] / f"{f + 1:04d}.png"
                elif name == "audition":
                    path = folder / ["Reed", "Ellis"][i] / "motion" / f"{start + f:04d}.png"
                elif name == "reed":
                    path = folder / str(i) / f"{start + f}.png"
                else:
                    path = folder / str(i) / f"{f}.jpg"
                with Image.open(path) as src:
                    ref = np.asarray(src.convert("RGB"), np.float32)
                errors.append(np.mean(np.abs(pixels[i // columns, :, i % columns] - ref)))
        assert decoder.wait() == 0
    peak = float(max(errors))
    assert peak < 6, peak
    return dict(frames=count, fps=rate, actorFrames=len(errors), audioCorrelation=round(float(corr), 6),
                worstFrameMeanAbsoluteRgbError=round(peak, 4))


if __name__ == "__main__":
    if sys.argv[1] == "--quiet":
        print(json.dumps(check(Path(sys.argv[2]), "quiet", 2, 1, 384, 48, 24, 96), indent=2))
        sys.exit(0)
    if sys.argv[1] == "--ages":
        print(json.dumps(check(Path(sys.argv[2]), "reed", 3, 1, 320, 72, 24, 80), indent=2))
        sys.exit(0)
    results = {"audition": check(Path(sys.argv[1]), "audition", 2, 1, 384, 24, 24, 110)}
    if len(sys.argv) > 2:
        results["cast-motion"] = check(Path(sys.argv[2]), "cast-motion", 5, 2, 256, 93, 12, 50)
    print(json.dumps(results, indent=2))
