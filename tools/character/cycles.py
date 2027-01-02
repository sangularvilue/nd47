"""blender -b -t 2 -P tools/character/cycles.py -- take output width samples first stop stride"""

from pathlib import Path
import sys
import os
import json
import time

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fibers import bind_face_hair
from locks import bind_groom
from optics import cornea, enamel, vermilion, PORTRAIT, WORKSHOP, LENS, SENSOR

args = sys.argv[sys.argv.index("--") + 1 :]
src, out = map(Path, args[:2])
size, samples, begin, stop, stride = map(int, args[2:7])
options = set(args[7:])
tousled = "tousled" in options
combed = "combed" in options or tousled
interview = "interview" in options or combed
recital = "recital" in options or interview
portrait = "portrait" in options or recital
if options - {
    "body",
    "cloth",
    "location",
    "passes",
    "window",
    "portrait",
    "recital",
    "interview",
    "combed",
    "tousled",
    "bundled",
    "relaxed",
    "coverage",
    "mouth",
    "oral",
    "thinrim",
    "pane",
    "fan",
    "eyes",
    "expression",
    "nape",
    "chamber",
    "reflect",
    "transmit",
}:
    raise ValueError(
        "Optional flags are body, cloth, location, passes, window, portrait, recital, interview, combed, tousled, bundled, relaxed, mouth, oral, thinrim, pane, fan, eyes, expression, nape, chamber, reflect, transmit and coverage"
    )
if "relaxed" in options and (not tousled or "bundled" in options):
    raise ValueError("Relaxed requires tousled and is an alternative to bundled")
if "bundled" in options and not tousled:
    raise ValueError("Bundled guides require the tousled portrait rig")
fan = "fan" in options
if fan and not tousled:
    raise ValueError("fan requires the tousled portrait rig")
pane = "pane" in options
if pane and not tousled:
    raise ValueError("pane requires the tousled portrait rig")
oral = "oral" in options
if oral and not tousled:
    raise ValueError("Oral shading requires the tousled portrait rig")
chamber = "chamber" in options
lobes = options & {"reflect", "transmit"}
if lobes and (not chamber or "passes" not in options or len(lobes) != 1):
    raise ValueError("Choose a single optical lobe with chamber and passes")
lobe = next(iter(lobes), None)
if chamber and not tousled:
    raise ValueError("The chamber requires the tousled portrait rig")
out.mkdir(exist_ok=True, parents=True)
take = json.loads((src / "scene.json").read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = samples
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
# A paired reflection must see exactly the same subpixel coverage as transmission.
scene.cycles.use_adaptive_sampling = samples > 12 and lobe is None
scene.render.use_persistent_data = True
scene.render.resolution_x = size
scene.render.resolution_y = size
scene.render.resolution_percentage = 100
if len(options & {"expression", "eyes", "mouth"}) > 1:
    raise ValueError("Choose a single sensor crop")
if "expression" in options:
    scene.render.use_border = scene.render.use_crop_to_border = True
    scene.render.border_min_x, scene.render.border_max_x = 0.25, 0.75
    scene.render.border_min_y, scene.render.border_max_y = 0.20, 0.75
if "eyes" in options:
    scene.render.use_border = scene.render.use_crop_to_border = True
    scene.render.border_min_x, scene.render.border_max_x = 0.30, 0.70
    scene.render.border_min_y, scene.render.border_max_y = 0.44, 0.64
if "mouth" in options:
    # Fixed sensor crop for matched speech studies. Preserve the lens and lighting.
    scene.render.use_border = scene.render.use_crop_to_border = True
    scene.render.border_min_x, scene.render.border_max_x = 0.32, 0.68
    scene.render.border_min_y, scene.render.border_max_y = 0.23, 0.47
scene.render.image_settings.file_format = "PNG"
suffix = "png"
if "passes" in options:
    suffix = "exr"
    scene.render.image_settings.file_format = "OPEN_EXR_MULTILAYER"
    scene.render.image_settings.color_depth = "16"
    scene.render.image_settings.exr_codec = "ZIP"
    scene.view_layers[0].cycles.denoising_store_passes = True
if lobe == "reflect":
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "16"
    scene.render.image_settings.exr_codec = "ZIP"
    suffix = "exr"
if interview:
    scene.view_layers[0].aovs.add().name = "Strand"
if tousled and "passes" in options:
    scene.view_layers[0].aovs.add().name = "Lash"
    scene.view_layers[0].aovs.add().name = "Eye"
    scene.view_layers[0].aovs.add().name = "Skin"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
world = scene.world = bpy.data.worlds.new("Studio")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.18, 0.21, 0.25, 1)


window = "window" in options or portrait
location = "location" in options or window
if location:
    # World HDR is Y-up in this cache. A single world rotation sets the
    # direction of the studio windows for all frames and identities.
    lighting = Path(os.environ.get("CHARACTER_HDR", src / "room.hdr"))
    if not lighting.exists():
        raise FileNotFoundError("Set CHARACTER_HDR to an equirectangular HDR file")
    nodes = world.node_tree.nodes
    link = world.node_tree.links.new
    environment = nodes.new("ShaderNodeTexEnvironment")
    environment.image = bpy.data.images.load(str(lighting))
    coords = nodes.new("ShaderNodeTexCoord")
    rotate = nodes.new("ShaderNodeMapping")
    rotate.inputs["Rotation"].default_value = (1.5707963, 0, 1.64)
    link(coords.outputs["Generated"], rotate.inputs["Vector"])
    link(rotate.outputs["Vector"], environment.inputs["Vector"])
    link(environment.outputs["Color"], nodes["Background"].inputs[0])
    nodes["Background"].inputs[1].default_value = 0.41 if window else 1.12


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
        bs.inputs["Subsurface Weight"].default_value = 0.45
        bs.inputs["Subsurface Scale"].default_value = 0.00185
        bs.inputs["Subsurface Radius"].default_value = (1, 0.38, 0.21)
        bs.inputs["IOR"].default_value = 1.4
    if name == "head" and index in (1, 2, 3):
        # Low diffuse fill approximates the short light paths missed inside the mouth.
        bs.inputs["Emission Color"].default_value = [*m["color"], 1]
        bs.inputs["Emission Strength"].default_value = (0.05, 0.055, 0.048)[index - 1]
    if oral and name == "head" and index in (1, 2):
        # A warmer diffuse return inside the cheeks and under the tongue.
        bs.inputs["Emission Strength"].default_value = 0.105 if index == 1 else 0.078
        bs.inputs["Subsurface Weight"].default_value = 0.33
        bs.inputs["Subsurface Scale"].default_value = 0.0012
        bs.inputs["Subsurface Radius"].default_value = (1.0, 0.32, 0.21)
    if portrait and name == "head" and index == 3:
        tooth = nodes.new("ShaderNodeVertexColor")
        tooth.layer_name = "Enamel"
        link(tooth.outputs[0], bs.inputs["Base Color"])
        link(tooth.outputs[0], bs.inputs["Emission Color"])
        bs.inputs["Emission Strength"].default_value = 0.025
        bs.inputs["Subsurface Weight"].default_value = 0.28
        bs.inputs["Subsurface Scale"].default_value = 0.00084
        bs.inputs["Coat Weight"].default_value = 0.6
        bs.inputs["Coat Roughness"].default_value = 0.13
    if name == "head" and index == 5:
        bs.inputs["Base Color"].default_value = (0.47, 0.14, 0.10, 1)
        bs.inputs["IOR"].default_value = 1.336
        bs.inputs["Roughness"].default_value = 0.075
        bs.inputs["Alpha"].default_value = 0.16 if "thinrim" in options else 0.28
        bs.inputs["Coat Weight"].default_value = 1.0
    if name == "iris":
        bs.inputs["Roughness"].default_value = 0.36
    if name in ("iris", "sclera"):
        # Use a single thin, wet reflection over the diffuse eye. The iris
        # texture already approximates the stroma underneath the tear film.
        bs.inputs["Specular IOR Level"].default_value = 0
        bs.inputs["Coat Weight"].default_value = 0.93
        bs.inputs["Coat IOR"].default_value = 1.336
        bs.inputs["Coat Roughness"].default_value = 0.065
    if portrait and name == "iris" and not chamber and "irisSlope" in take.get("optics", {}):
        from optics import iris_light

        iris_light(nodes, link, bs, take["optics"]["irisSlope"])
    if portrait and name == "sclera":
        bs.inputs["Base Color"].default_value = (0.31, 0.28, 0.255, 1)
        bs.inputs["Subsurface Weight"].default_value = 0.32
        bs.inputs["Subsurface Scale"].default_value = 0.00083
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
            source = image.outputs[0]
            if m.get("relaxedNormal"):
                relaxed = nodes.new("ShaderNodeTexImage")
                relaxed.image = bpy.data.images.load(str(src / m["relaxedNormal"]))
                relaxed.image.colorspace_settings.name = "Non-Color"
                pressure = nodes.new("ShaderNodeAttribute")
                pressure.attribute_name = "FoldWeight"
                blend = nodes.new("ShaderNodeMixRGB")
                link(pressure.outputs["Fac"], blend.inputs[0])
                link(relaxed.outputs[0], blend.inputs[1])
                link(source, blend.inputs[2])
                source = blend.outputs[0]
            link(source, normal.inputs["Color"])
            link(normal.outputs[0], bs.inputs["Normal"])
        else:
            if name == "outfit":
                image.image.colorspace_settings.name = "Non-Color"
            mix = nodes.new("ShaderNodeMixRGB")
            mix.blend_type = "MULTIPLY"
            mix.inputs[0].default_value = 1
            mix.inputs[1].default_value = tuple(bs.inputs["Base Color"].default_value)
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
    if tousled and name in ("iris", "sclera"):
        shade = nodes.new("ShaderNodeAttribute")
        shade.attribute_name = "LidShade"
        tint = nodes.new("ShaderNodeVectorMath")
        tint.operation = "SCALE"
        base = bs.inputs["Base Color"]
        if base.is_linked:
            link(base.links[0].from_socket, tint.inputs[0])
        else:
            tint.inputs[0].default_value = tuple(base.default_value)[:3]
        link(shade.outputs["Fac"], tint.inputs["Scale"])
        link(tint.outputs[0], base)
    if tousled and "passes" in options and name in ("iris", "sclera"):
        # Measure visible eye coverage with the same shutter, lens, hair and
        # eyelid occlusion as the beauty. Never composite an unoccluded eye.
        eye = nodes.new("ShaderNodeOutputAOV")
        eye.aov_name = "Eye"
        eye.inputs["Color"].default_value = (1, 1, 1, 1)
    if m.get("roughnessMap"):
        gloss = nodes.new("ShaderNodeTexImage")
        gloss.image = bpy.data.images.load(str(src / m["roughnessMap"]))
        gloss.image.colorspace_settings.name = "Non-Color"
        link(gloss.outputs["Color"], bs.inputs["Roughness"])
    if m.get("relief"):
        vector = nodes.new("ShaderNodeTexCoord")
        scale = nodes.new("ShaderNodeVectorMath")
        scale.operation = "MULTIPLY"
        scale.inputs[1].default_value = (1.5, 1.0, 1.0)
        link(vector.outputs["UV"], scale.inputs[0])
        relief = nodes.new("ShaderNodeTexImage")
        relief.extension = "EXTEND"
        relief.image = bpy.data.images.load(str(src / m["relief"]))
        relief.image.colorspace_settings.name = "Non-Color"
        link(scale.outputs[0], relief.inputs[0])
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Distance"].default_value = 0.00036
        bump.inputs["Strength"].default_value = 0.73
        link(relief.outputs[0], bump.inputs["Height"])
        if m.get("normal"):
            link(normal.outputs[0], bump.inputs["Normal"])
        link(bump.outputs[0], bs.inputs["Normal"])
        if tousled and "passes" in options and name == "head" and index == 0:
            # Only the frontmost skin contributes. Record linear diffuse
            # luminance and scan height through the same lens as the beauty.
            pigment = nodes.new("ShaderNodeRGBToBW")
            link(bs.inputs["Base Color"].links[0].from_socket, pigment.inputs[0])
            channels = nodes.new("ShaderNodeCombineXYZ")
            link(pigment.outputs[0], channels.inputs["X"])
            link(relief.outputs[0], channels.inputs["Y"])
            channels.inputs["Z"].default_value = 1
            skin = nodes.new("ShaderNodeOutputAOV")
            skin.aov_name = "Skin"
            link(channels.outputs[0], skin.inputs["Color"])
        if m.get("reflectance"):
            # Relative specular amplitude. The neutral texel is 128.
            # Preserve the pigment occlusion link on the scalp and the
            # separate wet coat on the lips. Do not recolor diffuse skin.
            spec = nodes.new("ShaderNodeTexImage")
            spec.extension = "EXTEND"
            spec.image = bpy.data.images.load(str(src / m["reflectance"]))
            spec.image.colorspace_settings.name = "Non-Color"
            link(scale.outputs[0], spec.inputs[0])
            gain = nodes.new("ShaderNodeMath")
            gain.operation = "MULTIPLY"
            gain.inputs[1].default_value = 255 / 128
            link(spec.outputs["Color"], gain.inputs[0])
            level = bs.inputs["Specular IOR Level"]
            product = nodes.new("ShaderNodeMath")
            product.operation = "MULTIPLY"
            if level.is_linked:
                link(level.links[0].from_socket, product.inputs[0])
            else:
                product.inputs[0].default_value = level.default_value
            link(gain.outputs[0], product.inputs[1])
            link(product.outputs[0], level)
    if interview and name == "head" and index == 0:
        # The lower lip catches light along the damp inner edge. Keep the
        # surrounding cutaneous skin on the original roughness map.
        wet = nodes.new("ShaderNodeAttribute")
        wet.attribute_name = "Vermilion"
        link(wet.outputs["Fac"], bs.inputs["Coat Weight"])
        bs.inputs["Coat Roughness"].default_value = 0.205
        bs.inputs["Coat IOR"].default_value = 1.336
        bs.inputs["Subsurface Weight"].default_value = 0.39
        if m.get("relief"):
            bump.inputs["Distance"].default_value = 0.00048
            if tousled:
                bs.inputs["Subsurface Scale"].default_value = 0.00132
                bs.inputs["Subsurface Weight"].default_value = 0.31
                link(bump.outputs[0], bs.inputs["Coat Normal"])
    if interview and name == "head" and index == 2:
        bs.inputs["Roughness"].default_value = 0.38
        bs.inputs["Coat Weight"].default_value = 0.53
        bs.inputs["Coat Roughness"].default_value = 0.19
    if name == "outfit" and index in (1, 2, 3, 5):
        bs.inputs["Sheen Weight"].default_value = 0.13 if index == 2 else 0.2
        bs.inputs["Sheen Roughness"].default_value = 0.56
        # Work in the garment UV chart so the weave follows a bend or turn.
        coords = nodes.new("ShaderNodeTexCoord")
        weave = nodes.new("ShaderNodeTexNoise")
        scale = take["meshes"][outfit_id].get("detailScale", 1.0)
        weave.inputs["Scale"].default_value = 4000 / scale
        weave.inputs["Detail"].default_value = 2
        link(coords.outputs["UV"], weave.inputs["Vector"])
        if tousled and index in (1, 2):
            # Two scales of yarn variation in material space. Keep the colour
            # and print from the garment map under the fibre breakup.
            slub = nodes.new("ShaderNodeTexNoise")
            slub.inputs["Scale"].default_value = 810 / scale
            slub.inputs["Detail"].default_value = 3.5
            link(coords.outputs["UV"], slub.inputs["Vector"])
            yarn = nodes.new("ShaderNodeMath")
            yarn.operation = "MULTIPLY_ADD"
            yarn.inputs[1].default_value = 1.18
            yarn.inputs[2].default_value = 0.27 if index == 1 else 0.39
            link(slub.outputs["Fac"], yarn.inputs[0])
            dye = nodes.new("ShaderNodeVectorMath")
            dye.operation = "SCALE"
            if bs.inputs["Base Color"].is_linked:
                link(bs.inputs["Base Color"].links[0].from_socket, dye.inputs[0])
            else:
                dye.inputs[0].default_value = m["color"]
            link(yarn.outputs[0], dye.inputs["Scale"])
            link(dye.outputs[0], bs.inputs["Base Color"])
            bs.inputs["Sheen Weight"].default_value = 0.095
            weave.inputs["Scale"].default_value = 1800 / scale
        fabric = nodes.new("ShaderNodeBump")
        fabric.inputs["Distance"].default_value = 0.0007
        fabric.inputs["Strength"].default_value = 0.6
        if m.get("normal"):
            link(normal.outputs[0], fabric.inputs["Normal"])
        link(weave.outputs["Fac"], fabric.inputs["Height"])
        link(fabric.outputs["Normal"], bs.inputs["Normal"])
        if index in (1, 2, 5) and take["meshes"][outfit_id].get("knit"):
            knit = nodes.new("ShaderNodeAttribute")
            knit.attribute_name = "Knit"
            rib = nodes.new("ShaderNodeTexWave")
            rib.bands_direction = "X"
            rib.inputs["Scale"].default_value = (
                4 * np.pi / (10 * scale * (0.0029 if index == 1 else 0.0044))
            )
            if tousled and index in (1, 2):
                # The shirt band uses a finer gauge than the jacket stand.
                rib.inputs["Scale"].default_value *= 1.41
                rib.inputs["Distortion"].default_value = 0.73
                rib.inputs["Detail Scale"].default_value = 0.19
            link(coords.outputs["UV"], rib.inputs["Vector"])
            relief = nodes.new("ShaderNodeBump")
            relief.inputs["Distance"].default_value = 0.00083
            link(knit.outputs["Fac"], relief.inputs["Strength"])
            link(rib.outputs["Fac"], relief.inputs["Height"])
            link(fabric.outputs["Normal"], relief.inputs["Normal"])
            link(relief.outputs["Normal"], bs.inputs["Normal"])
    return mat


def mat4(elements):
    return Matrix(np.asarray(elements).reshape(4, 4).T.tolist())


outfit = None
fold_weights = None
update_teeth = None
objects = []
for k, part in enumerate(take["meshes"]):
    name = part["name"]
    if chamber and name == "sclera":
        from chamber import open_globe

        open_globe(part)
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
        # The web lash cards would overlap the individual hairs in a blink.
        if len(part["groups"]) > 4:
            cards = part["groups"][4]
            f = np.delete(
                f, slice(cards["start"] // 3, (cards["start"] + cards["count"]) // 3), axis=0
            )
            cards["count"] = 0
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
        # Long ringlets now leave from the crown too. The opaque shell
        # between their roots would protrude through the middle part.
        recipe = take["recipe"]
        ringlets = recipe["length"] >= 31 and recipe["curl"] >= 42
        o.hide_render = (recipe["length"] < 12 or ringlets) and bool(
            take["meshes"][head_id].get("albedo")
        )
    mesh.from_pydata(v.tolist(), [], f.tolist())
    if name == "outfit":
        outfit_id = k
        if part.get("knit"):
            knit = np.array(part["knit"], dtype="f").reshape(-1, 2)[:, 1] / 255
            mesh.attributes.new("Knit", "FLOAT", "POINT").data.foreach_set("value", knit)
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
            np.asarray(part["uv"], np.float32)
            .reshape(-1, 2)[uv_faces if name == "head" else f]
            .ravel()
        )
        uv.data.foreach_set("uv", values)
        if interview and name == "head":
            vermilion(mesh, values.reshape(-1, 2))
    for i, m in enumerate(part["mats"]):
        mesh.materials.append(
            material(name, m, i, name == "head" and i == 0 and bool(part.get("albedo")))
        )
    if part["groups"]:
        mesh.polygons.foreach_set(
            "material_index",
            np.repeat(
                np.arange(len(part["groups"]), dtype=np.int32),
                [g["count"] // 3 for g in part["groups"]],
            ),
        )
    mesh.update()
    if portrait and name == "iris":
        if chamber:
            from chamber import separate

            separate(o, v, "passes" in options, lobe)
        else:
            cornea(mesh, v)
    if portrait and name == "head":
        if tousled:
            from dentition import bind_teeth

            update_teeth = bind_teeth(
                mesh, v, f, part["groups"], take["recipe"].get("dentalShade", 0), oral=oral
            )
        else:
            enamel(mesh, v, f, part["groups"], take["recipe"].get("dentalShade", 0))
    if name == "outfit" and take.get("outfitCache"):
        cache = src / ("cloth.bin" if "cloth" in options else "outfit.bin")
        outfit = np.memmap(cache, np.float32, mode="r", shape=(len(take["frames"]), len(v) * 3))
    if name == "head":
        head_id = k
        if part["mats"][0].get("relaxedNormal"):
            from skin_strain import bind_strain

            mesh.attributes.new("FoldWeight", "FLOAT", "POINT")
            fold_weights = bind_strain(v, f[:part["groups"][0]["count"] // 3])
        face = np.memmap(
            src / "face.bin", np.float32, mode="r", shape=(len(take["frames"]), head_count, 3)
        )

update_hair = bind_groom(
    objects[hair_id],
    take,
    interview=interview,
    archive=out / "curves.npz" if combed else None,
    tousled=tousled,
    bundled="bundled" in options,
    relaxed="relaxed" in options,
)
facial_colors = []
for scale in (0.65, 1, 1.55):
    m = take["meshes"][hair_id]["mats"][0].copy()
    m["color"] = [x * scale * 1.6 for x in m["color"]]
    facial_colors.append(material("hair", m, 0))
facial_colors.append(material("hair", dict(m, color=[0.43, 0.40, 0.36]), 0))
update_fibers = bind_face_hair(
    objects[head_id],
    take["meshes"][head_id],
    take["recipe"],
    facial_colors,
    lashes_enabled=not tousled,
)
if tousled:
    from eyelids import bind_eyelids
    from optics import bind_lid_shade

    shade_eyes = bind_lid_shade(objects, take["meshes"], head_id, "irisSlope" in take.get("optics", {}) and not chamber)

    update_lids = bind_eyelids(
        objects[head_id], take["meshes"][head_id], take["meshes"][hair_id]["mats"][0]["color"],
        fan=1 if fan else take["recipe"].get("lashFan", 0) / 100, coverage="passes" in options,
    )
if outfit is not None:
    # Each side of a UV boundary has its own vertex. Subdividing the two
    # sides independently pulled the jacket away from the collar. Keep
    # the cache intact and weld only coincident vertices before smoothing.
    weld = objects[outfit_id].modifiers.new("Join garment UV seams", "WELD")
    weld.merge_threshold = 0.000001
    refine = objects[outfit_id].modifiers.new("Soften folded edges", "SUBSURF")
    refine.render_levels = 1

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
if location:
    point(cam, WORKSHOP)
    cam.data.dof.use_dof = True
    cam.data.dof.focus_distance = (cam.location - target).length - 0.014
    cam.data.dof.aperture_fstop = 6.3
    cam.data.dof.aperture_blades = 9
    cam.data.lens = LENS
    cam.data.sensor_width = SENSOR
lights = [
    ((-0.62, 0.52, 0.74), 15, 0.77, (1, 0.91, 0.83)),
    ((0.62, 0.23, 0.31), 4, 0.65, (0.76, 0.86, 1)),
    ((-0.18, 0.19, 0.83), 0.75, 0.14, (1, 0.94, 0.82)),
    ((0.21, 0.48, -0.61), 9, 0.44, (1, 0.94, 0.82)),
]
if window:
    lights = [
        ((-0.8, 0.43, 0.43), 16, 0.91, (1.0, 0.92, 0.84)),
        ((0.23, 0.175, 0.74), 1.9, 0.54, (0.78, 0.86, 1.0)),
        ((0.17, 0.44, -0.57), 3.3, 0.32, (1.0, 0.83, 0.67)),
    ]
    cam.data.dof.aperture_fstop = 9
if portrait:
    point(cam, PORTRAIT)
    cam.data.dof.focus_distance = (cam.location - target).length - 0.018
    cam.data.dof.aperture_fstop = 8.0
    lights = [
        ((-0.62, 0.34, 0.68), 12.1, 0.79, (1.0, 0.94, 0.87)),
        ((0.49, 0.20, 0.62), 1.9, 0.72, (0.81, 0.88, 1.0)),
        ((0.30, 0.42, -0.67), 2.1, 0.48, (1.0, 0.86, 0.73)),
        ((-0.13, 0.135, 0.94), 0.28, 0.082, (0.97, 0.98, 1.0)),
    ]
if recital:
    cam.data.dof.aperture_fstop = 11.0
    lights = [
        ((-0.62, 0.39, 0.51), 11.3, 0.62, (1.0, 0.94, 0.87)),
        ((0.49, 0.20, 0.62), 1.9, 0.72, (0.81, 0.88, 1.0)),
        ((0.39, 0.47, -0.64), 2.32, 0.30, (1.0, 0.86, 0.73)),
        ((-0.13, 0.135, 0.94), 0.38, 0.113, (0.97, 0.98, 1.0)),
    ]
if interview:
    # A small near-axis eye light and a broad window placed higher than
    # the subject. Let the room fill the far cheek. Keep the existing lens.
    cam.data.dof.aperture_fstop = 16.0
    lights = [
        ((-0.61, 0.53, 0.53), 13.9, 0.77, (1.0, 0.95, 0.90)),
        ((0.48, 0.06, 0.55), 1.0, 0.86, (0.79, 0.87, 1.0)),
        ((0.51, 0.39, -0.54), 2.6, 0.26, (1.0, 0.89, 0.76)),
        ((-0.21, 0.19, 0.8), 0.74, 0.15, (0.97, 0.98, 1.0)),
    ]
if tousled:
    # A narrower side key for shape, an off-axis eye light and a soft rim.
    # Retain the 95 mm portrait camera and the head's original blocking.
    cam.data.dof.aperture_fstop = 8.0
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.28
    lights = [
        ((-0.70, 0.38, 0.42), 12.2, 0.78, (1.0, 0.955, 0.91)),
        ((0.52, 0.14, 0.5), 1.65, 0.85, (0.74, 0.86, 1.0)),
        ((0.41, 0.34, -0.68), 3.8, 0.42, (1.0, 0.90, 0.77)),
        ((-0.20, 0.17, 0.87), 2.85, 0.21, (0.97, 0.98, 1.0)),
    ]
for light_index, (offset, energy, width, rgb) in enumerate(lights):
    l = obj("Softbox", bpy.data.lights.new("Softbox", "AREA"))
    multiplier = 3 if "body" in options else 1
    l.data.energy = energy * multiplier**2 * (0.075 if location and not window else 1)
    l.data.shape = "DISK"
    l.data.size = width * multiplier
    l.data.color = rgb
    point(l, Vector(offset) * multiplier)
    if pane:
        # Keep the bounce cards in the diffuse lighting. Let the window and
        # room supply the corneal reflection instead of the near-lens disk.
        if light_index in (1, 3):
            l.visible_glossy = False
        if light_index == 0:
            # A tall rectangular source with the same emitting area.
            l.data.shape = "RECTANGLE"
            l.data.size = width * multiplier * 0.70
            l.data.size_y = width * multiplier * np.pi / 2.8

if "nape" in options:
    # Fixed rear three-quarter view. Anchor both takes to the same
    # calibration frame and leave the window and rim lighting in place.
    target += Vector((0, -0.078, -0.108)) * (take["recipe"]["height"] / 177)
    point(cam, (0.53, 0.15, -0.34))
    cam.data.dof.focus_distance = (cam.location - target).length - 0.045
    cam.data.dof.aperture_fstop = 13

if lobe == "reflect":
    from chamber import isolate_reflections

    isolate_reflections()

# Keep the original time index on sparse retakes.
indices = range(begin, min(stop, len(take["frames"])), stride)
if os.environ.get("CHARACTER_FRAMES"):
    requested = {int(t) for t in os.environ["CHARACTER_FRAMES"].split(",")}
    if not requested.issubset(indices):
        raise ValueError("Retake frames must be in the supplied sample range")
    indices = sorted(requested)
for i in indices:
    start = time.monotonic()
    for o, matrix in zip(objects, take["frames"][i]):
        o.matrix_world = mat4(matrix)
    if outfit is not None:
        garment = objects[outfit_id].data
        garment.vertices.foreach_set("co", outfit[i])
        garment.update()
    mesh = objects[head_id].data
    head_points = face[i, unique]
    if fold_weights is not None:
        mesh.attributes["FoldWeight"].data.foreach_set("value", fold_weights(head_points))
    if update_teeth is not None:
        update_teeth(head_points)
    mesh.vertices.foreach_set("co", head_points.ravel())
    mesh.update()
    update_hair(i)
    update_fibers(face[i])
    if tousled:
        update_lids(face[i])
        shade_eyes(face[i])
    if "coverage" in options:
        from crew_check import projected_gaps

        result = projected_gaps(cam, objects[outfit_id], objects[head_id])
        (out / f"{i:04d}.json").write_text(json.dumps(result))
        print("COVERAGE", i, result["pixels"], result["widest"])
        if result["pixels"]:
            raise RuntimeError(f"Exposed gap along the crew neck at frame {i}")
        continue
    scene.render.filepath = str(out / f"{i:04d}.{suffix}")
    bpy.ops.render.render(write_still=True)
    print("FRAME", i, time.monotonic() - start, flush=True)
