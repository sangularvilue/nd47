# quick clay/texture preview in Cycles
import bpy, numpy as np
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=24; s.cycles.use_denoising=False; s.render.threads_mode='FIXED'; s.render.threads=2
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.45,.55,.7,1); w.node_tree.nodes['Background'].inputs[1].default_value=.6
    l=bpy.data.lights.new('s','SUN'); l.energy=3.2; l.color=(1,.9,.75); l.angle=.02; o=bpy.data.objects.new('s',l); o.rotation_euler=(1.0,0.1,-.8); s.collection.objects.link(o); return s
def mesh(name,v,F,col=(.6,.45,.38),smooth=True,uv=None,T=None,img=None,rough=.5):
    m=bpy.data.meshes.new(name); m.from_pydata(np.asarray(v).tolist(),[],[[int(i) for i in f if i>=0] for f in F]); m.update()
    if smooth: m.shade_smooth()
    if uv is not None:
        l=m.uv_layers.new(); idx=np.concatenate([[t for t in f if t>=0] for f in T]); l.data.foreach_set('uv',np.asarray(uv)[idx].astype(np.float32).ravel())
    mt=bpy.data.materials.new(name); mt.use_nodes=True; b=mt.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough
    if img: t=mt.node_tree.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(img); mt.node_tree.links.new(t.outputs[0],b.inputs['Base Color'])
    m.materials.append(mt); o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o); return o
def shot(path,eye,at,lens=85,res=(500,500)):
    from mathutils import Vector
    s=bpy.context.scene; c=bpy.data.objects.get('cam')
    if not c: c=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); s.collection.objects.link(c)
    c.location=eye; c.data.lens=lens; c.rotation_euler=(Vector(at)-Vector(eye)).to_track_quat('-Z','Y').to_euler(); s.camera=c; s.render.resolution_x,s.render.resolution_y=res; s.render.filepath=path; s.render.image_settings.file_format='JPEG'; bpy.ops.render.render(write_still=True)
