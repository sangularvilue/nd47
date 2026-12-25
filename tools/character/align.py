"""Generate phone intervals from the licensed narration. No face capture is inferred here."""

import json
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
clip = dict(
    version=1,
    rig="human.v1",
    duration=len(pcm) / 32000,
    audio="cart.ogg",
    text=text,
    phones=phones,
    tracks={},
)
(root / "cart.json").write_text(json.dumps(clip, separators=(",", ":")) + "\n")
print(len(phones), "phones", clip["duration"], "seconds")
