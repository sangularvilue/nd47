"""Generate phone intervals from the licensed narration. No face capture is inferred here."""

import json
import numpy as np
import subprocess
from pathlib import Path
from pocketsphinx import Decoder

root = Path(__file__).resolve().parents[2] / "assets/character"
text = (
    "the adventure of the cart it befell in the month of may queen guinevere "
    "called to her knights of the table round and gave them warning that early "
    "upon the morrow she would ride a maying into the woods and fields beside westminster"
)
pcm = subprocess.check_output(
    [
        "ffmpeg",
        "-loglevel",
        "error",
        "-i",
        root / "cart.ogg",
        "-ac",
        "1",
        "-ar",
        "16000",
        "-f",
        "s16le",
        "-",
    ]
)
decoder = Decoder()
decoder.add_word("guinevere", "G W IH N AH V IH R")
decoder.add_word("maying", "M EY IH NG")
decoder.set_align_text(text)
for stage in range(2):
    if stage:
        decoder.set_alignment()
    decoder.start_utt()
    decoder.process_raw(pcm, full_utt=True)
    decoder.end_utt()
phones = [
    [p.start / 100, (p.start + p.duration) / 100, p.name]
    for word in decoder.get_alignment()
    for p in word
]
# Normalized 25 Hz log energy. Include the samples on either side of each centre.
wave = np.frombuffer(pcm, "<i2").astype(float) / 32768
rms = np.array(
    [np.sqrt(np.mean(wave[max(0, k - 640) : k + 640] ** 2)) for k in range(0, len(wave), 640)]
)
energy = np.clip((20 * np.log10(np.maximum(rms, 1e-6)) + 45) / 30, 0, 1)
# Authored holds, glances and changes of thought on this particular reading.
# t, neck yaw, pitch, roll, eye target yaw, pitch, brow emphasis, half-smile.
beats = [
    (0, -0.012, 0.015, 0, 0.134, 0.008, 0.04, 0.07),
    (0.62, -0.041, -0.022, 0.008, 0.135, 0.01, 0.16, 0.06),
    (1.34, -0.038, -0.028, 0.004, 0.14, 0.01, 0.11, 0.09),
    (1.84, -0.019, 0.012, -0.01, 0.145, 0.019, 0.035, 0.10),
    (2.15, -0.013, 0.014, -0.01, 0.145, 0.018, 0.02, 0.09),
    (2.25, -0.014, 0.028, -0.012, -0.064, -0.18, 0.02, 0.075),
    (2.63, -0.065, 0.068, -0.035, -0.088, -0.196, 0.025, 0.065),
    (2.81, -0.054, 0.036, -0.032, 0.14, 0.014, 0.08, 0.06),
    (3.21, 0.022, -0.017, -0.025, 0.14, 0.011, 0.14, 0.041),
    (3.51, 0.042, -0.037, -0.016, 0.143, 0.009, 0.29, 0.055),
    (3.77, 0.055, 0.013, -0.009, 0.141, 0.01, 0.14, 0.077),
    (4.15, 0.042, 0.004, -0.018, 0.14, 0.01, 0.056, 0.062),
    (4.52, 0.028, -0.024, -0.034, 0.147, 0.01, 0.13, 0.185),
    (4.91, 0.001, 0.044, -0.049, 0.14, 0.008, 0.048, 0.305),
    (5.22, -0.033, 0.036, -0.028, 0.112, 0.003, 0.072, 0.21),
    (5.55, -0.041, -0.044, 0.012, 0.11, 0.001, 0.335, 0.138),
    (5.86, -0.021, -0.014, 0.025, 0.11, 0.001, 0.182, 0.078),
    (6.38, 0.015, 0.014, 0.03, 0.123, 0.002, 0.1, 0.04),
    (6.66, 0.038, -0.013, 0.034, 0.138, 0.012, 0.068, 0.02),
    (7.07, 0.02, -0.04, 0.019, 0.14, 0.014, 0.19, 0.05),
    (7.36, -0.024, 0.015, 0.004, 0.14, 0.014, 0.14, 0.064),
    (7.89, -0.05, -0.02, -0.018, 0.14, 0.012, 0.13, 0.095),
    (8.26, -0.021, 0.032, -0.023, 0.14, 0.012, 0.083, 0.074),
    (8.62, 0.005, -0.011, -0.012, 0.135, 0.013, 0.16, 0.029),
    (9.15, 0.035, 0.042, 0.021, 0.135, 0.013, 0.012, 0.008),
    (9.42, 0.024, 0.027, 0.013, 0.136, 0.012, 0.024, 0.066),
    (9.56, 0.019, 0.041, 0.01, 0.022, -0.125, 0.027, 0.077),
    (9.84, 0.011, 0.022, 0.006, 0.142, 0.004, 0.102, 0.049),
    (10.25, 0.025, -0.022, -0.022, 0.142, 0.005, 0.156, 0.035),
    (10.74, 0.036, -0.034, -0.022, 0.144, 0.013, 0.192, 0.02),
    (11.38, 0.023, 0.016, -0.011, 0.147, 0.019, 0.054, 0.015),
    (12.13, 0.001, 0.007, 0.008, 0.137, 0.007, 0.064, 0.033),
    (12.77, -0.034, -0.005, 0.016, 0.134, 0.006, 0.156, 0.091),
    (13.45, -0.042, 0.012, 0.013, 0.142, 0.009, 0.064, 0.12),
    (14.51, -0.024, -0.014, 0.021, 0.149, 0.005, 0.088, 0.08),
    (15.49, 0.019, 0.007, 0.013, 0.143, 0.011, 0.044, 0.071),
    (16.22, 0.005, 0.023, 0.003, 0.141, 0.006, 0.028, 0.09),
    (round(len(wave) / 16000, 4), -0.012, 0.015, 0, 0.134, 0.008, 0.04, 0.07),
]
# Fixations relative to the main eye target. The returns precede the next
# clause and are quicker than the associated head turn. Keep these in the
# clip so a new speaker / line never inherits this reading's eye movements.
focus = [
    (0, 0, 0),
    (0.79, 0, 0),
    (0.86, 0.045, -0.022),
    (1.47, 0.041, -0.019),
    (1.54, 0, 0),
    (3.23, 0, 0),
    (3.3, 0.049, 0.014),
    (3.79, 0.046, 0.011),
    (3.86, 0.021, -0.019),
    (4.52, 0.025, -0.021),
    (4.61, -0.036, -0.015),
    (4.98, -0.038, -0.012),
    (5.09, -0.156, -0.089),
    (5.28, -0.165, -0.097),
    (5.37, 0.032, 0.011),
    (6.22, 0.038, 0.008),
    (6.29, 0.096, 0.013),
    (6.62, 0.089, 0.009),
    (6.69, 0.057, -0.024),
    (7.19, 0.057, -0.023),
    (7.28, -0.042, -0.008),
    (7.76, -0.044, -0.01),
    (7.84, 0.012, 0.017),
    (8.67, 0.011, 0.016),
    (8.74, 0.054, -0.013),
    (9.31, 0.051, -0.01),
    (9.4, 0, 0),
    (10.82, 0, 0),
    (10.89, -0.043, -0.026),
    (11.29, -0.039, -0.026),
    (11.35, 0.033, 0.012),
    (12.53, 0.029, 0.008),
    (12.62, 0.12, 0.026),
    (13.09, 0.112, 0.021),
    (13.2, 0.012, -0.013),
    (14.34, 0.01, -0.015),
    (14.41, -0.031, -0.044),
    (15.01, -0.034, -0.053),
    (15.09, 0.037, 0.01),
    (16.12, 0.031, 0.004),
    (16.2, 0, 0),
]
clip = dict(
    version=1,
    rig="human.v1",
    duration=len(pcm) / 32000,
    audio="cart.ogg",
    text=text,
    phones=phones,
    # Hand-keyed inhales in the pauses, then a gradual release during speech.
    # The torso settles toward the listener independently of the speaker's neck.
    tracks=dict(
        chestLift=[
            [0, 0.62],
            [0.25, 0.69],
            [1.8, 0.27],
            [2.26, 0.24],
            [2.56, 0.47],
            [2.83, 0.92],
            [3.05, 0.97],
            [4.55, 0.58],
            [5.08, 0.43],
            [5.19, 0.45],
            [5.38, 0.64],
            [5.56, 0.65],
            [7.33, 0.37],
            [9.31, 0.1],
            [9.55, 0.18],
            [9.86, 0.74],
            [10.06, 0.86],
            [11.8, 0.46],
            [13.36, 0.28],
            [15.82, 0.11],
            [16.19, 0.19],
            [16.56, 0.54],
            [len(pcm) / 32000, 0.62],
        ],
        torsoYaw=[
            [0, -0.01],
            [1.56, -0.016],
            [2.31, -0.025],
            [2.58, -0.03],
            [3.3, -0.005],
            [3.93, 0.019],
            [4.66, 0.025],
            [5.17, 0.019],
            [5.88, -0.008],
            [6.35, -0.011],
            [8.4, 0.013],
            [9.4, 0.015],
            [10.84, -0.012],
            [12.25, -0.015],
            [14.48, 0.014],
            [15.79, 0.004],
            [len(pcm) / 32000, -0.01],
        ],
    ),
    delivery=dict(
        energy=energy.round(4).tolist(),
        beats=beats,
        focus=focus,
        blinks=[1.96, 2.75, 5.105, 9.505, 11.79, 15.02],
    ),
)
(root / "cart.json").write_text(json.dumps(clip, separators=(",", ":")) + "\n")
print(len(phones), "phones", clip["duration"], "seconds")
