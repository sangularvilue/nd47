"""Lay out the unmodified rendered portraits with recipe names beneath them."""
import json
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont

work = Path(sys.argv[1])
cast = sys.argv[2] if len(sys.argv) > 2 else "audition"
actors = json.loads(Path(f"assets/character/{cast}.json").read_text())
assert len(actors) == len({r["identity"] for r in actors}) == 10
sheet = Image.new("RGB", (5 * 448, 2 * 502), "#181b20")
draw = ImageDraw.Draw(sheet)
font = ImageFont.truetype("DejaVuSans.ttf", 24)
for i, actor in enumerate(actors):
    assert json.loads((work / f"{i}.json").read_text()) == actor
    x, y = (i % 5) * 448, (i // 5) * 502
    with Image.open(work / f"{i}.png") as portrait:
        assert portrait.size == (448, 448)
        sheet.paste(portrait, (x, y))
    draw.text((x + 224, y + 474), actor["name"], fill="#f8f8fb", font=font, anchor="mm")
sheet.save(work / "cast.png")
