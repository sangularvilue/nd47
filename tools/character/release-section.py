"""Trace the actual posed tooth and lip surfaces 2.5 mm off the midline."""

import json
import sys
from pathlib import Path

import numpy as np


def load(folder):
    scene = json.loads((folder / "scene.json").read_text())
    head = next(m for m in scene["meshes"] if m["name"] == "head")
    ids = np.array(head["sourceIds"])
    xyz = np.memmap(
        folder / "face.bin", "<f4", "r", shape=(len(scene["frames"]), len(ids), 3)
    )
    frames = scene.get("sourceFrames", list(range(len(xyz))))

    def patch(group, seeds, rings):
        g = head["groups"][group]
        tri = np.array(head["ix"][g["start"] : g["start"] + g["count"]]).reshape(-1, 3)
        for _ in range(rings):
            section = tri[np.isin(ids[tri], seeds).any(axis=1)]
            seeds = np.unique(ids[section])
        return section

    layers = [
        (patch(0, [5533], 10), "#de9484"),
        (patch(0, [5517], 10), "#fdbf54"),
        (patch(3, [18074], 16), "#d9f6ff"),
    ]

    def draw(f):
        p = xyz[frames.index(f)].astype(float) * 1000
        for tri, color in layers:
            lines = []
            for a in p[tri]:
                if a[:, 0].max() < 2.5 or a[:, 0].min() >= 2.5:
                    continue
                points = []
                for u, v in zip(a, np.roll(a, 1, axis=0)):
                    if (u[0] < 2.5) != (v[0] < 2.5):
                        _, y, z = u + (v - u) * ((2.5 - u[0]) / (v[0] - u[0]))
                        points.append(f"{(z-19)*10:.2f},{(-y-62)*10:.2f}")
                if len(points) == 2:
                    lines.append("M" + "L".join(points))
            print(
                f'<path d="{"".join(lines)}" fill="none" stroke="{color}" stroke-width="3" stroke-linecap="round"/>'
            )

    return draw


if __name__ == "__main__":
    print(
        """<svg xmlns="http://www.w3.org/2000/svg" width="1160" height="605" viewBox="0 0 1160 605" font-family="sans-serif" fill="#eff5fa">
<rect width="1160" height="605" fill="#101a26"/>
<text x="32" y="39" font-size="24" font-weight="bold">From “of” to “May”</text>
<text x="32" y="69" font-size="16">Reed   ·   2.5 mm off center   ·   Facing right</text>
<text x="655" y="42" font-size="16" fill="#de9484">Upper lip</text>
<text x="760" y="42" font-size="16" fill="#fdbf54">Lower lip</text>
<text x="867" y="42" font-size="16" fill="#d9f6ff">Incisor</text>
<path d="M1010,36h50" stroke="white" stroke-width="2"/><text x="1070" y="42" font-size="14">5 mm</text>"""
    )
    for row, folder in enumerate(sys.argv[1:]):
        draw = load(Path(folder))
        for col, f in enumerate((107, 108, 109, 110)):
            x, y = 155 + 245 * col, 128 + 225 * row
            if col == 0:
                label = ["Original", "Release"][row]
                print(f'<text x="32" y="{y+108}" font-size="18">{label}</text>')
            if row == 0:
                print(f'<text x="{x+72}" y="109" font-size="15">Frame {f}</text>')
            print(
                f'<svg x="{x}" y="{y}" width="230" height="210" overflow="hidden"><rect width="230" height="210" fill="#1a2b3c"/>'
            )
            draw(f)
            print("</svg>")
    print("</svg>")
