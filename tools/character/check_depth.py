"""Render a two-metre plane to calibrate Cycles' denoising depth pass.

blender -b -t 1 --python-exit-code 1 -P tools/character/check_depth.py -- /tmp/depth
"""

from pathlib import Path
import sys


def render(folder):
    import bpy

    folder.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.render.resolution_percentage = 100
    scene.render.resolution_x = 64
    scene.render.resolution_y = 64
    scene.render.image_settings.file_format = "OPEN_EXR_MULTILAYER"
    scene.render.image_settings.color_depth = "32"
    scene.view_layers[0].cycles.denoising_store_passes = True
    scene.cycles.samples = 8
    scene.cycles.use_denoising = False
    bpy.ops.object.camera_add()
    camera = scene.camera = bpy.context.object
    camera.data.lens = 36
    camera.data.sensor_width = 36
    bpy.ops.mesh.primitive_plane_add(size=4, location=(0, 0, -2))
    for near in (0.1, 0.3):
        camera.data.clip_start = near
        scene.render.filepath = str(folder / f"near-{near:.1f}.exr")
        bpy.ops.render.render(write_still=True)


def measure(folder):
    import json
    import numpy as np
    import OpenEXR
    from strand_motion import camera_distance

    measurements = []
    yy, xx = np.mgrid[:64, :64]
    scale = np.sqrt(1 + ((xx - 31.5) / 64) ** 2 + ((yy - 31.5) / 64) ** 2)
    for near in (0.1, 0.3):
        path = folder / f"near-{near:.1f}.exr"
        with OpenEXR.File(str(path), separate_channels=True) as f:
            z = f.channels()["ViewLayer.Denoising Depth.Z"].pixels
            axial = camera_distance(z, near, 36, 36) / scale
            error = float(np.percentile(np.abs(axial - 2), 95))
            if not np.isfinite(error) or error > 0.005:
                raise ValueError(f"Unexpected depth in {path}")
            measurements.append(
                dict(
                    nearM=near,
                    medianRawAxialM=round(float(np.median(z / scale)), 5),
                    medianCorrectedAxialM=round(float(np.median(axial)), 5),
                    p95AbsoluteErrorMm=round(error * 1000, 3),
                )
            )
    print(json.dumps(dict(planeM=2.0, width=64, samples=8, measurements=measurements), indent=2))


if __name__ == "__main__":
    if "--" in sys.argv:
        render(Path(sys.argv[sys.argv.index("--") + 1]))
    else:
        measure(Path(sys.argv[1]))
