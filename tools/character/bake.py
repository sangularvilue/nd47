"""Convert ND47 drapes and ICT-FaceKit to compact, renderer-independent mesh streams."""

import gzip
import json
from pathlib import Path
import struct
import sys

import meshoptimizer as mo
import numpy as np

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "tools/people2"))
import mh, ict, rast

mh.D = str(Path(sys.argv[2]) / "src/mpfb/data") + "/"
import bodyfit

out = root / "assets/character"
model = Path(sys.argv[1]) / "FaceXModel"
ict.D = str(model) + "/"
ict.C = str(Path(sys.argv[1]) / "character-cache.npz")
m = ict.load()
source = root / "assets/people2/man.bin.gz"
with gzip.open(source) as f:
    meta = json.loads(f.read(int.from_bytes(f.read(4), "little")))
    blob = f.read()


def part(k):
    t, offset, count = meta["parts"][k]
    return np.frombuffer(blob, np.dtype(t[:-5].lower()), count, offset)


def axes(v):
    return v[..., [0, 2, 1]] * [1, 1, -1]


def pack(name, arrays, info):
    if "--face" in sys.argv and not name.startswith("face"):
        return
    data = bytearray()
    table = {}
    for k, a in arrays.items():
        assert np.isfinite(a).all(), k
        table[k] = [a.dtype.name, len(data), a.size]
        data.extend(a.tobytes())
        data.extend(bytes(-len(data) % 4))
    header = json.dumps(dict(**info, arrays=table, version=1), separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    raw = struct.pack("<I", len(header)) + header + data
    if "--game" in sys.argv and name not in ("face2", "outfit1"):
        return
    if ("--outfit0" in sys.argv and name != "outfit0") or (
        "--outfit1" in sys.argv and name != "outfit1"
    ):
        return
    path = out / (name + ".bin.gz")
    path.write_bytes(gzip.compress(raw, 9, mtime=0))
    print(name, len(raw), path.stat().st_size, info.get("groups"))


def facing(a, groups, columns=56):
    """Continue the exposed front of the separate crew band under the tee."""
    count = len(a["ao"])
    uv = a["uv"].reshape(count, 2)
    d = a["drape"].reshape(4, count, 3)
    # UV chart from people2/crown.py. Both resolutions keep the duplicate back seam.
    edge = np.where((uv[:, 1] == round(65535 * 0.248)) & (a["knit"][:, 0] == 255))[0]
    edge = edge[np.argsort(uv[edge, 0])]
    if len(edge) != columns + 1:
        raise ValueError("Expected the varsity.v1 crew band")
    edge = edge[columns // 4 : 3 * columns // 4 + 1]
    n = len(edge)
    # Roll under the ribbing, then let the facing flare over the clavicles.
    # Skin the strips with the same joint rows as the lip for every drape.
    side = np.sin(np.linspace(-np.pi / 2, np.pi / 2, n))
    rows = [edge]
    strips = []
    panels = []
    tex = []
    for dx, drop, dz in [(0.8, 2.8, -1.5), (9, 21, 0), (24, 55, 3)]:
        prev = rows[-1]
        row = np.arange(n) + count + n * len(panels)
        rows.append(row)
        strips.extend(
            [
                np.stack([prev[1:], prev[:-1], row[:-1]], 1),
                np.stack([prev[1:], row[:-1], row[1:]], 1),
            ]
        )
        panel = d[:, edge].copy()
        delta = np.stack([dx * side, np.full(n, -drop), dz + (dx * 0.5) * side**2], 1)
        panel[0] += np.rint(12 * delta).astype("i2")
        panels.append(panel)
        coords = uv[edge].copy()
        coords[:, 1] -= round(drop * 65535 / 4000)
        tex.append(coords)
    at = groups["hands"] + groups["tee"]
    added = np.concatenate(strips).astype("uint16").ravel()
    a["ix"] = np.concatenate([a["ix"].ravel()[:at], added, a["ix"].ravel()[at:]])
    groups["tee"] += len(added)
    a["drape"] = np.concatenate([d, *panels], axis=1)
    a["uv"] = np.concatenate([uv, *tex])
    a["knit"] = np.concatenate([a["knit"], np.zeros((n * len(panels), 2), "uint8")])
    for k in ["J", "W", "ao"]:
        a[k] = np.concatenate([a[k]] + [a[k][edge]] * len(panels))


def reduce(v, f, target):
    if target >= len(f):
        return f
    ix = f.astype("uint32").ravel()
    dst = np.empty_like(ix)
    pos = np.ascontiguousarray(v, np.float32)
    n = mo.simplify(dst, ix, pos, target_index_count=3 * target, target_error=1.0)
    if n > 4 * target:
        n = mo.simplify_sloppy(dst, ix, pos, target_index_count=3 * target, target_error=1.0)
    return dst[:n].reshape(-1, 3).copy()


def game_tee(v, faces, budget):
    # The crew is a separate folded strip. Simplifying it together with
    # the torso used to drop almost every inner-edge vertex and open gaps.
    uv = part("uv").reshape(N, 2) / 65535
    band = (
        (K[:, 0] == 4)
        & (K[:, 1] == 1)
        & (K[:, 2] == 255)
        & (uv[:, 0] > 0.249)
        & (uv[:, 0] < 0.36)
        & (uv[:, 1] > 0.246)
        & (uv[:, 1] < 0.257)
    )
    strip = np.flatnonzero(band).reshape(57, 6)
    selected = band[faces]
    if (selected.any(1) != selected.all(1)).any() or not np.allclose(
        uv[strip, 1], [0.254375, 0.25475, 0.254125, 0.25225, 0.250375, 0.248], atol=1e-5
    ):
        raise ValueError("Expected varsity.v1 neckline profile")
    # Retain all four drapes, skin weights and the source winding.
    grid = strip[::2, [0, 1, 3, 5]]
    a, b = grid[:-1, 1:], grid[1:, 1:]
    c, d = grid[1:, :-1], grid[:-1, :-1]
    roll = np.stack([a, b, c, a, c, d], -1).reshape(-1, 3)
    torso = reduce(v, faces[~selected.any(1)], budget)
    return np.concatenate([torso, roll])


def game_skin(v, faces, target):
    # Long edges across the moving throat interpolate between the jaw and
    # the hidden taper without ever touching the collar. Retain the narrow
    # contact zone while simplifying the rest of the face.
    contact = (v[faces, 1] < -0.108).any(1)
    neck = faces[contact]
    ix = faces[~contact].astype("uint32").ravel()
    dst = np.empty_like(ix)
    pos = np.ascontiguousarray(v, np.float32)
    n = mo.simplify(
        dst,
        ix,
        pos,
        target_index_count=3 * target,
        target_error=1.0,
        options=mo.SIMPLIFY_LOCK_BORDER,
    )
    # An unconstrained reduction can collapse an edge on only one side.
    upper = dst[:n].reshape(-1, 3)
    shared = np.intersect1d(neck, ix)
    if np.setdiff1d(shared, upper).size:
        raise ValueError("Lost a contact vertex along the neck seam")
    return np.concatenate([upper, neck])


def compact(v, groups, budget, gameplay=False):
    ix, ranges = [], {}
    for key, f in groups.items():
        if not budget.get(key, 0):
            continue
        fn = {"tee": game_tee, "skin": game_skin}.get(key, reduce) if gameplay else reduce
        r = fn(v, f, budget[key])
        ranges[key] = len(r) * 3
        ix.append(r)
    used, remap = np.unique(np.concatenate(ix).ravel(), return_inverse=True)
    return used, remap.astype("uint16"), ranges


# Restore the original joint pivots from Claude's fitted measurements.
body = bodyfit.build(
    *bodyfit.setup("man"),
    json.loads((root / "tools/people2/bodies/body_man.json").read_text())["x"]
)
rig, names, weights = mh.rig(body)
eye = axes(body[bodyfit.EYE].mean(0))
assert names.index("head") == 11 and len(names) == meta["bones"]
joints = [
    [key, names.index(b["parent"]) if b["parent"] else -1, *axes(b["head"]).round(7)]
    for key, b in rig.items()
]
N = meta["verts"]
pos = part("pos").reshape(4, 3, N).transpose(0, 2, 1).astype(float) / 12000
pos[1:] += pos[0]
K = part("K").reshape(N, 4)
ix = part("ix")[: meta["sets"][0]].reshape(-1, 3)
slot = np.where(K[:, 0] == 4, K[:, 1], K[:, 0])
clothes = {
    name: ix[slot[ix[:, 0]] == i]
    for i, name in [
        (0, "hands"),
        (1, "tee"),
        (2, "varsity"),
        (3, "denim"),
        (5, "trainers"),
        (7, "sleeves"),
    ]
}
# Optional audit surface. Only samples under the clothing are needed.
skin = np.unique(mh.base()[2][mh.base()[4] == "body"])
skin = skin[(body[skin, 2] < 1.39) & (body[skin, 2] > 0.12) & (abs(body[skin, 0]) < 0.48)]
w = weights[skin]
bones = np.argsort(-w, 1)[:, :4]
w = np.take_along_axis(w, bones, axis=1)
w = np.round(255 * w / np.maximum(w.sum(1, keepdims=True), 1e-6))
pack(
    "collider",
    dict(pos=axes(body[skin]).astype("float32"), J=bones.astype("uint8"), W=w.astype("uint8")),
    {},
)

for level, budgets in enumerate(
    [[99999] * 6, [240, 300, 1300, 950, 340, 970], [42, 50, 250, 184, 78, 184]]
):
    ids, index, groups = compact(pos[0], clothes, dict(zip(clothes, budgets)), gameplay=level == 1)
    d = part("pos").reshape(4, 3, N)[:, :3, ids].transpose(0, 2, 1)
    arrays = dict(
        ix=index,
        drape=d,
        anim=part("anim"),
        uv=part("uv").reshape(N, 2)[ids],
        knit=K[ids, 2:].copy(),
        ao=(part("ao")[:N][ids] / 129).clip(0, 255).astype("uint8"),
    )
    for k in ["J", "W"]:
        arrays[k] = part(k).reshape(N, 4)[ids]
    if level <= 1:
        facing(arrays, groups, 56 if level == 0 else 28)
    pack(
        "outfit" + str(level),
        arrays,
        dict(
            groups=groups,
            joints=joints,
            eye=eye.tolist(),
            walk=meta["walkw"],
            count=len(arrays["ao"]),
            detailScale=meta["det"],
        ),
    )

    if "--outfit0" in sys.argv or ("--outfit1" in sys.argv and level == 1):
        sys.exit(0)


# ICT coordinates in cm, Y up, +Z forward. Store relative to the midpoint of the eyeballs.
def center(p):
    return np.linalg.lstsq(np.c_[2 * p, np.ones(len(p))], (p * p).sum(1), rcond=None)[0][:3]


def eyes(v):
    return np.array([center(v[21451:22221]), center(v[23021:23791])])


def relative(v):
    return (v - eyes(v).mean(0)) * 0.0103


v = relative(m["v"])
print("eyes", eyes(v), "face", v.min(0), v.max(0))
F, T = rast.tris(m["F"], m["T"])
pairs, ix = np.unique(np.stack([F.ravel(), T.ravel()], 1), axis=0, return_inverse=True)
vi, ti = pairs.T
uv = m["vt"][ti].copy()
uv[uv[:, 0] >= 1] = (uv[uv[:, 0] >= 1] - [1, 0]) * 0.5 + [1, 0.5]
uv[:, 0] /= 1.5
ix = ix.reshape(-1, 3)


# Crop the base of the scan under the collar. Pull the remaining neck into the opening.
def crop(p):
    y = p[:, 1]
    neck = np.clip((-y - 0.109) / 0.045, 0, 1)
    q = p.copy()
    q[:, 2] += 0.086
    s = 1 - neck * np.maximum(0, 1 - 0.060 / np.maximum(np.hypot(q[:, 0], q[:, 2]), 1e-6))
    q[:, [0, 2]] *= s[:, None]
    q[:, 2] -= 0.086 + neck * 0.018
    return q


v = crop(v)
features = {}
for k, a, b in [
    ("skin", 0, 11248),
    ("cavity", 11248, 14062),
    ("tongue", 14062, 17039),
    ("teeth", 17039, 21451),
    ("lashes", 25351, 26719),
    ("meniscus", 24591, 24999),
]:
    select = (F[:, 0] >= a) & (F[:, 0] < b)
    if k == "skin":
        select &= np.min(v[F, 1], axis=1) > -0.20
    features[k] = ix[select]
expr = {
    k[2:]: m[k] * 0.0103
    for k in sorted(m)
    if k.startswith("x_") and "Pupil" not in k and "eyeLook" not in k
}
# The additional seeds span distinct shapes while retaining open lid rims
# and a small nonnegative gap between the neutral lip landmarks.
for seed in (45, 113, 76, 158, 151, 190, 238, 208, 147, 155):
    delta = np.tensordot(np.random.default_rng(seed).normal(size=100) * 0.75, m["ids"], 1)
    expr["id" + str(seed)] = crop(relative(m["v"] + delta)) - v
# Retain a scalar measurement of the full-resolution lip gap on all levels,
# including those where simplification removes one of the two landmarks.
gap = {
    k: float(np.rint(q[5533, 1] * 100000) - np.rint(q[5517, 1] * 100000)) * 0.00001
    for k, q in expr.items()
}
gap["rest"] = float(v[5533, 1] - v[5517, 1])
for level, budgets in enumerate(
    [[99999] * 6, [7600, 300, 380, 800, 0, 1000], [1550, 90, 0, 0, 0, 0], [150, 0, 0, 0, 0, 0]]
):
    ids, index, groups = compact(v[vi], features, dict(zip(features, budgets)), gameplay=level == 2)
    src = vi[ids]
    arrays = dict(
        ix=index,
        pos=v[src].astype("float32"),
        uv=uv[ids].astype("float32"),
        src=src.astype("uint16"),
    )
    keys = []
    for k, q in expr.items():
        if level == 3 and not k.startswith("id"):
            continue
        a = np.rint(q[src] * 100000).astype("int16")
        nz = np.nonzero(np.any(a != 0, axis=1))[0]
        if len(nz):
            arrays[k + "$"] = nz.astype("uint16")
            arrays[k] = a[nz]
            keys.append(k)
    pack(
        "face" + str(level), arrays, dict(groups=groups, keys=keys, eyes=eyes(v).tolist(), lip=gap)
    )
