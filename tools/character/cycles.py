"""blender -b -t 2 -P tools/character/cycles.py -- take output width samples first stop stride"""

from pathlib import Path
import sys
import json
import time

import bpy
import numpy as np
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1 :]
src, out = map(Path, args[:2])
size, samples, begin, stop, stride = map(int, args[2:7])
options = set(args[7:])
if options - {"body", "cloth"}:
    raise ValueError("Optional flags are body and cloth")
out.mkdir(exist_ok=True, parents=True)
take = json.loads((src / "scene.json").read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = samples
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.use_adaptive_sampling = samples > 12
scene.render.use_persistent_data = True
scene.render.resolution_x = size
scene.render.resolution_y = size
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
world = scene.world = bpy.data.worlds.new("Studio")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.18, 0.21, 0.25, 1)


def obj(name, data):
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    return o


def material(name, m, index, use_pigment=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    bs = nodes["Principled BSDF"]
    bs.inputs["Base Color"].default_value = [*m["color"], 1]
    bs.inputs["Roughness"].default_value = m["roughness"]
    if name == "head" and index == 0:
        bs.inputs["Subsurface Weight"].default_value = 0.34
        bs.inputs["Subsurface Scale"].default_value = 0.0025
        bs.inputs["Subsurface Radius"].default_value = (1, 0.38, 0.21)
        bs.inputs["IOR"].default_value = 1.4
    if name == "head" and index in (1, 2, 3):
        # Low diffuse fill approximates the short light paths missed inside the mouth.
        bs.inputs["Emission Color"].default_value = [*m["color"], 1]
        bs.inputs["Emission Strength"].default_value = (0.095, 0.12, 0.085)[index - 1]
    if name == "iris":
        bs.inputs["Roughness"].default_value = 0.16
    if name in ("iris", "sclera"):
        bs.inputs["Coat Weight"].default_value = 0.8
        bs.inputs["Coat Roughness"].default_value = 0.08
    if name == "head" and index == 4:
        bs.inputs["Alpha"].default_value = 0.035
    if name == "hair":
        bs.inputs["Anisotropic"].default_value = 0.53
        bs.inputs["Specular IOR Level"].default_value = 0.19
        bs.inputs["Roughness"].default_value = 0.65
    for key in ("map", "normal"):
        if not m[key]:
            continue
        image = nodes.new("ShaderNodeTexImage")
        image.image = bpy.data.images.load(str(src / m[key]))
        if key == "normal":
            image.image.colorspace_settings.name = "Non-Color"
            normal = nodes.new("ShaderNodeNormalMap")
            normal.inputs["Strength"].default_value = 0.66
            link(image.outputs[0], normal.inputs["Color"])
            link(normal.outputs[0], bs.inputs["Normal"])
        else:
            mix = nodes.new("ShaderNodeMixRGB")
            mix.blend_type = "MULTIPLY"
            mix.inputs[0].default_value = 1
            mix.inputs[1].default_value = [*m["color"], 1]
            link(image.outputs[0], mix.inputs[2])
            if use_pigment:
                roots = nodes.new("ShaderNodeVertexColor")
                roots.layer_name = "Pigment"
                link(roots.outputs[0], mix.inputs[1])
                # Fibres shade the specular lobe on the scalp as well as albedo.
                occlusion = nodes.new("ShaderNodeMath")
                occlusion.operation = "MULTIPLY"
                occlusion.inputs[1].default_value = 0.5
                link(roots.outputs[0], occlusion.inputs[0])
                link(occlusion.outputs[0], bs.inputs["Specular IOR Level"])
            link(mix.outputs[0], bs.inputs["Base Color"])
    return mat


def mat4(elements):
    return Matrix(np.asarray(elements).reshape(4, 4).T.tolist())


outfit = None
objects = []
for k, part in enumerate(take["meshes"]):
    name = part["name"]
    mesh = bpy.data.meshes.new(name)
    o = obj(name, mesh)
    objects.append(o)
    v = np.asarray(part["positions"]).reshape(-1, 3)
    f = np.asarray(part["ix"]).reshape(-1, 3)
    if name == "head":
        # ICT corners may be split across the UV boundary under the jaw.
        # Merge their positions for lighting and retain the corner UVs.
        if "sourceIds" in part:
            source_ids = np.asarray(part["sourceIds"])
        else:
            source_ids = np.arange(len(v))
        _, unique, mapping = np.unique(source_ids, return_index=True, return_inverse=True)
        head_count = len(v)
        uv_faces = f.copy()
        f = mapping[f]
        v = v[unique]
    if name == "hair":
        # Retain the envelope and use the actual tapering guide curves above it.
        f = f[: 64 * 14 * 2].reshape(64, 14, 2, 3)[:, :12].reshape(-1, 3)
        v = v[: 65 * 15].copy()
        # Recess the opaque root layer under the strand field.
        v = (v - [0, 0.004, -0.074]) * 0.998 + [0, 0.004, -0.074]
        part["mats"][0]["color"] = [
            (int(take["recipe"]["color"][i : i + 2], 16) / 255) ** 2.2 * 0.55 for i in (1, 3, 5)
        ]
        hair_id = k
        # The dyed root field already covers the scalp. Do not let the WebGL
        # bulk proxy reflect the whole softbox through a short cut.
        o.hide_render = take["recipe"]["length"] < 12 and bool(take["meshes"][head_id].get("albedo"))
    mesh.from_pydata(v.tolist(), [], f.tolist())
    if part.get("albedo"):
        pigment = mesh.color_attributes.new(name="Pigment", type="FLOAT_COLOR", domain="POINT")
        pigment.data.foreach_set(
            "color",
            np.c_[np.reshape(part["albedo"], (-1, 3))[unique], np.ones(len(v))].astype("f").ravel(),
        )
    mesh.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    if part["uv"]:
        uv = mesh.uv_layers.new()
        values = (
            np.asarray(part["uv"], np.float32).reshape(-1, 2)[uv_faces if name == "head" else f].ravel()
        )
        uv.data.foreach_set("uv", values)
    for i, m in enumerate(part["mats"]):
        mesh.materials.append(
            material(name, m, i, name == "head" and i == 0 and bool(part.get("albedo")))
        )
    if part["groups"]:
        mesh.polygons.foreach_set(
            "material_index",
            np.repeat(
                np.arange(len(part["groups"]), dtype=np.int32), [g["count"] // 3 for g in part["groups"]]
            ),
        )
    mesh.update()
    if name == "outfit" and take.get("outfitCache"):
        outfit_id = k
        cache = src / ("cloth.bin" if "cloth" in options else "outfit.bin")
        outfit = np.memmap(cache, np.float32, mode="r", shape=(len(take["frames"]), len(v) * 3))
    if name == "head":
        head_id = k
        face = np.memmap(
            src / "face.bin", np.float32, mode="r", shape=(len(take["frames"]), head_count, 3)
        )

# Strands with variable radius, attached to the head transform.
curves = bpy.data.curves.new("Groom", "CURVE")
curves.dimensions = "3D"
curves.resolution_u = 1
curves.bevel_resolution = 0
curves.bevel_depth = 0.000099
groom = obj("Groom", curves)
groom.parent = objects[hair_id]
for scale in (0.65, 1, 1.55, 3.0):
    m = take["meshes"][hair_id]["mats"][0].copy()
    m["color"] = [x * scale * 1.6 for x in m["color"]]
    curves.materials.append(material("hair", m, 0))
curves.materials.append(material("hair", dict(m, color=[0.43, 0.40, 0.36]), 0))
rng = np.random.default_rng(294)
for i, guide in enumerate(take["guides"]):
    root = np.asarray(guide).reshape(-1, 3)
    t = np.linspace(0, 1, len(root))[:, None]
    # Branch one neighbouring strand from each guide. Keep the same root
    # direction, then separate the tips along the scalp tangent.
    n = root[0] - [0, 0.004, -0.074]
    n /= max(1e-6, np.linalg.norm(n))
    tangent = np.cross(n, rng.normal(size=3))
    variation = root + tangent * (0.00045 + 0.00092 * t) - 0.18 * t * (root - root[0])
    for p in (root, variation):
        s = curves.splines.new("POLY")
        s.points.add(len(p) - 1)
        s.points.foreach_set("co", np.c_[p, np.ones(len(p))].astype("f").ravel())
        s.points.foreach_set("radius", np.linspace(1, 0.08, len(p), dtype="f"))
        s.material_index = 4 if ((i * 29) % 100) < take["recipe"]["gray"] else (i % 11) % 4

target = mat4(take["frames"][0][head_id]).translation
target.y -= 0.022
if "body" in options:
    target = Vector((0, 0.94, 0))


def point(o, offset):
    o.location = target + Vector(offset)
    z = Vector(offset).normalized()
    x = Vector((0, 1, 0)).cross(z).normalized()
    o.rotation_euler = Matrix((x, z.cross(x), z)).transposed().to_euler()


cam = scene.camera = obj("Portrait", bpy.data.cameras.new("Portrait"))
cam.data.lens = 82
point(cam, (1.12, 0.16, 5.23) if "body" in options else (0.145, 0.012, 0.922))
for offset, energy, width, rgb in [
    ((-0.62, 0.52, 0.74), 15, 0.77, (1, 0.91, 0.83)),
    ((0.62, 0.23, 0.31), 4, 0.65, (0.76, 0.86, 1)),
    ((-0.18, 0.19, 0.83), 0.75, 0.14, (1, 0.94, 0.82)),
    ((0.21, 0.48, -0.61), 9, 0.44, (1, 0.94, 0.82)),
]:
    l = obj("Softbox", bpy.data.lights.new("Softbox", "AREA"))
    multiplier = 3 if "body" in options else 1
    l.data.energy = energy * multiplier**2
    l.data.shape = "DISK"
    l.data.size = width * multiplier
    l.data.color = rgb
    point(l, Vector(offset) * multiplier)

for i in range(begin, min(stop, len(take["frames"])), stride):
    start = time.monotonic()
    for o, matrix in zip(objects, take["frames"][i]):
        o.matrix_world = mat4(matrix)
    if outfit is not None:
        garment = objects[outfit_id].data
        garment.vertices.foreach_set("co", outfit[i])
        garment.update()
    mesh = objects[head_id].data
    mesh.vertices.foreach_set("co", face[i, unique].ravel())
    mesh.update()
    scene.render.filepath = str(out / f"{i:04d}.png")
    bpy.ops.render.render(write_still=True)
    print("FRAME", i, time.monotonic() - start, flush=True)
