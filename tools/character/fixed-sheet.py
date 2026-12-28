"""Match neutral and full maturity renders with all other recipe fields equal."""
import json
from pathlib import Path
import sys
from PIL import Image

aged, original = map(Path, sys.argv[1:])
sheet = Image.new("RGB", (896, 1344))
for row, index in enumerate(("0", "5", "8")):
    for col, folder in enumerate((original, aged)):
        scene = json.loads((folder / index / "scene.json").read_text())
        assert scene["sourceFrames"] == [0, 115]
        recipe = scene["recipe"]
        assert recipe.pop("maturity", 0) == col
        if col == 0:
            source = recipe
            reading = scene["clip"]
        else:
            assert recipe == source and scene["clip"] == reading
        with Image.open(folder / (index + ".png")) as image:
            assert image.size == (448, 448)
            sheet.paste(image, (448 * col, 448 * row))
sheet.save(aged / "fixed.png")
