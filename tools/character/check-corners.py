"""Verify sparse retakes against the same moments in the full Cycles input."""
import json
from pathlib import Path
import sys
import numpy as np

def load(path):
    meta = json.loads((path / "scene.json").read_text())
    head = next(part for part in meta["meshes"] if part["name"] == "head")
    count = len(head["sourceIds"])
    positions = np.memmap(path / "face.bin", np.float32, mode="r",
                          shape=(len(meta["frames"]), count, 3))
    return meta, positions, head

source, variant = map(Path, sys.argv[1:])
old, base, head = load(source)
new, changed, other = load(variant)
indices = new["sourceFrames"]
assert indices == [0, 83, 115, 155]
for key in ["clip", "recipe", "fps", "mode"]:
    assert old[key] == new[key], key
# Guide roots are fitted against the neutral mesh. Allow 10 nm of refit noise.
np.testing.assert_allclose(old["guides"], new["guides"], rtol=0, atol=1e-8)
for key in ["frames", "hairOffsets"]:
    assert [old[key][n] for n in indices] == new[key], key
assert head["sourceIds"] == other["sourceIds"]
assert head["ix"] == other["ix"]
ids = np.array(head["sourceIds"])
delta = np.linalg.norm(changed - base[indices], axis=-1) * 1000
# Ensure the adjusted contour does not move lip contacts, lid margins or dental arches.
protected = [5533, 5517, 6216, 6470, 5711, 5966, 3751, 3732, 3756, 3725, 1542, 1511, 1537, 1518]
assert np.isin(protected, ids).all()
assert not np.any(delta[:, np.isin(ids, protected)])
assert not np.any(delta[:, ids >= 11248])
assert 0.1 < delta.max() < 4.0
print(json.dumps(dict(frames=indices, peakChangeMm=np.round(delta.max(1).astype(float), 4).tolist(),
                      protectedContacts=len(protected)), indent=2))
