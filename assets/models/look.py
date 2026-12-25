# A quick picture of a model with Cycles, to check it by eye.
import bpy
from mathutils import Vector


def look(path, eye=(0.6, -3.3, 1.75), to=(0, 0, 0.95), only=None):
    """In Blender's directions: x east, y north, z up."""
    scene = bpy.context.scene
    for made in bpy.data.objects:
        made.hide_render = bool(only) and made.name not in only
    for material in bpy.data.materials:
        nodes, links = material.node_tree.nodes, material.node_tree.links
        surface = nodes['Principled BSDF']
        tint = nodes.new('ShaderNodeVertexColor')
        colour = surface.inputs['Base Color']
        if colour.links:
            both = nodes.new('ShaderNodeMix')
            both.data_type, both.blend_type = 'RGBA', 'MULTIPLY'
            both.inputs[0].default_value = 1
            links.new(colour.links[0].from_socket, both.inputs[6])
            links.new(tint.outputs['Color'], both.inputs[7])
            links.new(both.outputs[2], colour)
        else:
            links.new(tint.outputs['Color'], colour)
    camera = bpy.data.objects.new('look', bpy.data.cameras.new('look'))
    camera.location = eye
    camera.rotation_euler = (Vector(to) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.rotation_euler = (0.7, 0.3, 0.4)
    sun.data.energy = 3
    for made in (camera, sun):
        scene.collection.objects.link(made)
    scene.world = bpy.data.worlds.new('w')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.25, .28, .33, 1)
    scene.camera = camera
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x, scene.render.resolution_y = 1200, 800
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
