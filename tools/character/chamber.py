"""Optional Cycles aqueous chamber. Eye-local coordinates are in metres."""

import numpy as np

IOR = 1.336
RADIUS = 0.0081  # wet optical normal, shared with optics.cornea
DEPTH = 0.00285
APEX = 0.01534
GLOBE = 0.01523
LIMBUS = APEX * np.sin(0.409)


def recessed(points):
    """Invert on-axis refraction at each ring to retain the authored pupil size."""
    r = np.linalg.norm(points[:, :2], axis=1)
    incidence = np.arcsin(r / RADIUS)
    bend = incidence - np.arcsin(np.sin(incidence) / IOR)
    distance = points[:, 2] - (APEX - DEPTH)
    offset = distance * np.tan(bend)
    result = points.copy()
    result[:, :2] *= (1 - offset / np.maximum(r, 1e-10))[:, None]
    result[:, 2] = APEX - DEPTH
    return result


def open_globe(part):
    """Revolve a sclera with an annular inner wall from the limbus to the iris."""
    n = 56
    phi = np.arange(n) * 2 * np.pi / n
    angle = np.linspace(np.arcsin(LIMBUS / GLOBE), np.pi, 49)[:-1]
    # The wall runs behind the embedded iris edge. No open sightline at grazing angles.
    r = np.r_[0.00542, LIMBUS, GLOBE * np.sin(angle)]
    z = np.r_[APEX - DEPTH - 0.00035, GLOBE * np.cos(angle[0]) - 0.00015, GLOBE * np.cos(angle)]
    points = np.stack([np.outer(r, np.cos(phi)), np.outer(r, np.sin(phi)),
                       np.broadcast_to(z[:, None], (len(z), n))], axis=2).reshape(-1, 3)
    pole = len(points)
    points = np.vstack((points, [0, 0, -GLOBE]))
    faces = []
    for i in range(pole):
        j = i + 1 if (i + 1) % n else i + 1 - n
        if i + n < pole:
            faces.extend(((i, i + n, j), (j, i + n, j + n)))
        else:
            faces.append((i, pole, j))
    part.update(positions=points.ravel().tolist(), ix=np.ravel(faces).tolist(),
                uv=(0.5 + points[:, :2] / (2 * GLOBE)).ravel().tolist())


def separate(cap, points, passes, lobe=None):
    """Keep the outer collision envelope in place, put the pigment behind it."""
    import bpy
    from optics import cornea

    # Clone the cap before changing normals. The cache matrix animates both surfaces.
    shell = cap.data.copy()
    wet = bpy.data.objects.new("Corneal interface", shell)
    bpy.context.scene.collection.objects.link(wet)
    wet.parent = cap
    cornea(shell, points)
    shell.materials.clear()
    mat = bpy.data.materials.new("Air to aqueous")
    mat.use_nodes = True
    shell.materials.append(mat)
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    if lobe:
        # Split the two terms so each receives a camera sample on every ray.
        # Weight each once, in linear light, before summing and tone mapping.
        fresnel = nodes.new("ShaderNodeFresnel")
        fresnel.inputs["IOR"].default_value = IOR
        if lobe == "reflect":
            mat["corneal_reflection"] = True
            glass = nodes.new("ShaderNodeBsdfAnisotropic")
            link(fresnel.outputs[0], glass.inputs["Color"])
        else:
            glass = nodes.new("ShaderNodeBsdfRefraction")
            remaining = nodes.new("ShaderNodeMath")
            remaining.operation = "SUBTRACT"
            remaining.inputs[0].default_value = 1
            link(fresnel.outputs[0], remaining.inputs[1])
            link(remaining.outputs[0], glass.inputs["Color"])
    else:
        glass = nodes.new("ShaderNodeBsdfGlass")
    if lobe != "reflect":
        glass.inputs["IOR"].default_value = IOR
    glass.inputs["Roughness"].default_value = 0.054
    # Direct lighting crosses the interface without requiring a caustic path.
    wet.visible_shadow = False
    link(glass.outputs[0], nodes["Material Output"].inputs["Surface"])
    if passes:
        eye = nodes.new("ShaderNodeOutputAOV")
        eye.aov_name = "Eye"
        eye.inputs["Color"].default_value = (1, 1, 1, 1)
    cap.data.vertices.foreach_set("co", recessed(points).astype("f").ravel())
    cap.data.update()
    pigment = cap.data.materials[0].node_tree.nodes["Principled BSDF"]
    pigment.inputs["Coat Weight"].default_value = 0


def isolate_reflections():
    """Black out direct views of other surfaces while keeping them in the mirror."""
    import bpy

    for mat in bpy.data.materials:
        if not mat.use_nodes or mat.get("corneal_reflection"):
            continue
        nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
        for output in list(nodes):
            if output.type != "OUTPUT_MATERIAL" or not output.inputs["Surface"].is_linked:
                continue
            surface = output.inputs["Surface"]
            mix = nodes.new("ShaderNodeMixShader")
            link(nodes.new("ShaderNodeLightPath").outputs["Is Camera Ray"], mix.inputs[0])
            link(surface.links[0].from_socket, mix.inputs[1])
            # An unconnected second shader absorbs primary rays. Foreground
            # lids and individual lashes still occlude the exposed cornea.
            link(mix.outputs[0], surface)
