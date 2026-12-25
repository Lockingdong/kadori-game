# The woods behind the fence. `broad`, `slim` and `dead` are whole trees about
# ten metres tall, for close by, painted with the leaves of garden.py. `far` is
# a tree seen from a distance: three crossed cards with a picture of one of
# them, taken here from the whole ones. forest.ts moves the cards along the
# picture for the other kinds. From the project root:
#   blender --background --factory-startup --python assets/models/forest.py
# Writes game/public/assets/forest.glb. The same seed gives the same file. Add
# `-- --look <png>` for a picture.
import math
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from common import SEED, Shape, export, picture, plain_material, start  # noqa: E402
from garden import BARK, Plant, on, pictures, sprays  # noqa: E402

# Metres each card covers, across and up, and how many kinds are on the picture.
WIDE, TALL, KINDS, SHARE = 10.0, 11.0, ('broad', 'slim', 'dead'), 1024
# Drawn into two rows of two, the last place is left empty.
CELL = SHARE // 2


def limb(tree, line, radii, tone=0.8, sides=6):
    line = [np.array(p, float) for p in line]
    rings = [[p + r * np.array((math.sin(t), 0, math.cos(t))) for t in np.arange(sides + 1) * 2 * math.pi / sides] for p, r in zip(line, radii)]
    for j in range(len(line) - 1):
        for k in range(sides):
            corners = [rings[j][k], rings[j][k + 1], rings[j + 1][k + 1], rings[j + 1][k]]
            if radii[j + 1] < 0.004:
                corners.pop()
            spots = [(k, j % 4), (k + 1, j % 4), (k + 1, j % 4 + 1), (k, j % 4 + 1)][:len(corners)]
            tree.face(corners, (tone,) * 3, [on(BARK, 0.05 + 0.9 * u / sides, v / 4) for u, v in spots],
                      [c - line[j + (n > 1)] + np.array((0, 0.002, 0)) for n, c in enumerate(corners)])


def branch(rng, start_, way, long, parts=3, rise=0.5, wander=0.25):
    """A line that wanders off and up from where it starts."""
    line, now, way = [np.array(start_, float)], np.array(start_, float), np.array(way, float)
    for _ in range(parts):
        way = way + rng.normal(0, wander, 3) + np.array((0, rise / parts, 0))
        way /= np.linalg.norm(way)
        now = now + way * long / parts
        line.append(now)
    return line


def crown(tree, rng, lumps, cards, wide, high):
    for middle, size in lumps:
        tree.lump(middle, np.array(size) * 0.7, 0.12, 0.5, 6, 4, -1.0, rng.uniform(0, 6))
        sprays(tree, rng, middle, size, cards, wide, high, -0.75, 0.72, 0.25)


def trees(material):
    rng = np.random.default_rng((SEED, 840))
    # Wide and ragged, with sky between the boughs.
    broad = Plant()
    trunk = [(0, -0.4, 0), (0.12, 1.6, 0.05), (-0.05, 3.4, 0.12), (0.2, 5.2, 0)]
    limb(broad, trunk, (0.34, 0.24, 0.19, 0.12))
    lumps = []
    for i, (foot, a, long, rise) in enumerate(((1.9, 0.4, 3.4, 0.7), (2.6, 2.3, 3.6, 0.8), (3.3, 4.3, 3.3, 0.9), (4.2, 5.6, 2.8, 1.2), (4.9, 1.4, 2.6, 1.4), (5.1, 3.4, 2.6, 1.6), (5.2, 0.2, 3.2, 2.6))):
        line = branch(rng, (0.05, foot, 0.05), (math.sin(a), 0.35, math.cos(a)), long, 3, rise)
        limb(broad, line, (0.12, 0.085, 0.055, 0.02), 0.75, 5)
        size = rng.uniform(0.85, 1.2)
        lumps.append((line[-1] * np.array((0.86, 0.95, 0.86)) + np.array((0, 0.2, 0)), (2.0 * size, 1.55 * size, 1.95 * size)))
    lumps.append((np.array((0.1, 5.6, 0)), (2.1, 1.7, 2.1)))
    crown(broad, rng, lumps, 13, 2.1, 1.75)
    broad.build('broad', material)

    # Drawn up by its neighbours: a bare stem and a narrow head.
    slim = Plant()
    limb(slim, [(0, -0.4, 0), (-0.12, 2.4, 0.1), (0.1, 5.0, -0.05), (0.0, 7.4, 0.1), (0.05, 9.2, 0)], (0.24, 0.18, 0.14, 0.09, 0.03))
    lumps = []
    for foot, a, long in ((3.6, 0.6, 1.8), (4.7, 3.5, 1.9), (6.3, 5.4, 1.6), (6.9, 1.9, 1.6), (7.8, 4.2, 1.2)):
        line = branch(rng, (0, foot, 0), (math.sin(a), 0.6, math.cos(a)), long, 2, 0.6)
        limb(slim, line, (0.07, 0.05, 0.02), 0.75, 4)
        lumps.append((line[-1] + np.array((0, 0.2, 0)), (1.45, 1.35, 1.45)))
    lumps.append((np.array((0.05, 8.9, 0)), (1.25, 1.35, 1.25)))
    lumps.append((np.array((0.0, 6.6, 0)), (1.4, 1.7, 1.4)))
    crown(slim, rng, lumps, 11, 1.75, 1.5)
    slim.build('slim', material)

    # Nothing left on it.
    dead = Plant()
    trunk = [(0, -0.4, 0), (0.15, 2.0, 0.1), (0.0, 4.2, 0.0), (0.35, 6.4, 0.1), (0.3, 8.4, -0.1)]
    limb(dead, trunk, (0.3, 0.23, 0.18, 0.11, 0.02), 1.15)
    for foot, a, long in ((2.6, 0.9, 3.0), (3.4, 3.6, 3.4), (4.3, 5.4, 2.9), (5.0, 2.2, 2.8), (5.8, 4.5, 2.2), (6.4, 0.5, 2.0)):
        line = branch(rng, (0.1, foot, 0.05), (math.sin(a), 0.5, math.cos(a)), long, 4, 0.9, 0.3)
        limb(dead, line, (0.11, 0.085, 0.065, 0.045, 0.02), 1.1, 4)
        for k in (1, 2, 3):
            b = a + rng.uniform(0.5, 1.1) * (1 if k % 2 else -1)
            limb(dead, branch(rng, line[k], (math.sin(b), 0.6, math.cos(b)), long * 0.36, 2, 0.7, 0.3), (0.05, 0.035, 0.018), 1.1, 3)
    dead.build('dead', material)


def photograph(folder):
    """Every tree from the south, without any light on it but its own colour.
    Returns the picture and what of it is covered."""
    scene = bpy.context.scene
    material = bpy.data.materials['plants']
    nodes, links = material.node_tree.nodes, material.node_tree.links
    photo = next(n for n in nodes if n.type == 'TEX_IMAGE' and n.image.name == 'plants')
    cut = next(n for n in nodes if n.type == 'TEX_IMAGE' and 'outline' in n.image.name)
    tint, both, glow, clear, choose, over = (nodes.new(kind) for kind in ('ShaderNodeVertexColor', 'ShaderNodeMix', 'ShaderNodeEmission', 'ShaderNodeBsdfTransparent', 'ShaderNodeMixShader', 'ShaderNodeMath'))
    both.data_type, both.blend_type = 'RGBA', 'MULTIPLY'
    both.inputs[0].default_value = 1
    over.operation, over.inputs[1].default_value = 'GREATER_THAN', 0.42
    links.new(photo.outputs['Color'], both.inputs[6])
    links.new(tint.outputs['Color'], both.inputs[7])
    links.new(both.outputs[2], glow.inputs['Color'])
    links.new(cut.outputs['Color'], over.inputs[0])
    links.new(over.outputs[0], choose.inputs[0])
    links.new(clear.outputs[0], choose.inputs[1])
    links.new(glow.outputs[0], choose.inputs[2])
    output = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL')
    surface = nodes['Principled BSDF']
    links.new(choose.outputs[0], output.inputs['Surface'])
    camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    camera.data.type, camera.data.ortho_scale = 'ORTHO', TALL
    camera.location, camera.rotation_euler = (0, -30, TALL / 2 - 0.3), (math.pi / 2, 0, 0)
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.render.engine = 'CYCLES'
    scene.cycles.samples, scene.cycles.seed, scene.cycles.use_denoising = 16, 0, False
    scene.cycles.transparent_max_bounces = 64
    scene.render.film_transparent = True
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x = scene.render.resolution_y = CELL
    scene.render.image_settings.file_format, scene.render.image_settings.color_mode = 'PNG', 'RGBA'
    colour, mask = np.zeros((SHARE, SHARE, 3)), np.zeros((SHARE, SHARE))
    for i, name in enumerate(KINDS):
        for other in KINDS:
            bpy.data.objects[other].hide_render = other != name
        scene.render.filepath = str(Path(folder) / f'{name}.png')
        bpy.ops.render.render(write_still=True)
        shot = bpy.data.images.load(scene.render.filepath)
        shot.alpha_mode = 'CHANNEL_PACKED'
        pixels = np.empty(CELL * CELL * 4, np.float32)
        shot.pixels.foreach_get(pixels)
        pixels = pixels.reshape(CELL, CELL, 4).astype(float)
        cover, tone = pixels[..., 3], pixels[..., :3]
        # The same green goes on past the edge, so no dark line runs round it.
        seen = cover > 0.5
        whole = tone[seen].mean(0)
        for _ in range(12):
            near = [np.roll(seen, way, axis) for axis in (0, 1) for way in (1, -1)]
            sums = sum(np.roll(tone * seen[..., None], way, axis) for axis in (0, 1) for way in (1, -1))
            count = sum(n.astype(float) for n in near)
            new = ~seen & (count > 0)
            tone[new] = sums[new] / count[new][:, None]
            seen = seen | new
        tone[~seen] = whole
        x, y = i % 2 * CELL, i // 2 * CELL
        colour[y:y + CELL, x:x + CELL], mask[y:y + CELL, x:x + CELL] = tone, cover
    colour[CELL:, CELL:] = whole
    # As it was, for the file.
    links.new(surface.outputs[0], output.inputs['Surface'])
    for node in (tint, both, glow, clear, choose, over):
        nodes.remove(node)
    data = camera.data
    bpy.data.objects.remove(camera)
    bpy.data.cameras.remove(data)
    return colour, mask


def cards(colour, mask, folder):
    material = plain_material('far')
    nodes, links = material.node_tree.nodes, material.node_tree.links
    surface = nodes['Principled BSDF']
    photo = nodes.new('ShaderNodeTexImage')
    photo.image = picture('far', colour, folder, 78)
    links.new(photo.outputs['Color'], surface.inputs['Base Color'])
    outline = nodes.new('ShaderNodeTexImage')
    outline.image = picture('far-outline', np.repeat(mask[..., None], 3, -1), folder, 66, data=True)
    bend = nodes.new('ShaderNodeNormalMap')
    links.new(outline.outputs['Color'], bend.inputs['Color'])
    links.new(bend.outputs['Normal'], surface.inputs['Normal'])
    far = Plant()
    for i in range(3):
        a = i * math.pi / 3
        side = np.array((math.cos(a), 0, math.sin(a))) * TALL / 2
        low, high = np.array((0, -0.3, 0)), np.array((0, TALL - 0.3, 0))
        middle = np.array((0, 4.2, 0))
        # In two halves up, so it is lit like something round.
        for (y0, v0), (y1, v1) in (((low, 0), ((low + high) / 2, 0.5)), (((low + high) / 2, 0.5), (high, 1))):
            corners = [y0 - side, y0 + side, y1 + side, y1 - side]
            tones = {tuple(c): (t,) * 3 for c, t in zip(corners, (0.72 + 0.28 * v0,) * 2 + (0.72 + 0.28 * v1,) * 2)}
            far.face(corners, lambda p, tones=tones: tones[min(tones, key=lambda q: math.dist(p, q))],
                     [(0.002, v0 * 0.5 + 0.002), (0.498, v0 * 0.5 + 0.002), (0.498, v1 * 0.5 - 0.002), (0.002, v1 * 0.5 - 0.002)],
                     [(c - middle) * np.array((1, 0.8, 1)) + np.array((0, 1.5, 0)) for c in corners])
    far.build('far', material)


start()
with tempfile.TemporaryDirectory() as folder:
    trees(pictures(folder))
    colour, mask = photograph(folder)
    cards(colour, mask, folder)
    if '--look' not in sys.argv:
        export('forest')
    else:
        from look import look
        for name in ('plants', 'far'):
            nodes, links = bpy.data.materials[name].node_tree.nodes, bpy.data.materials[name].node_tree.links
            cut = next(n for n in nodes if n.type == 'TEX_IMAGE' and 'outline' in n.image.name)
            links.new(cut.outputs['Color'], nodes['Principled BSDF'].inputs['Alpha'])
            for l in list(nodes['Principled BSDF'].inputs['Normal'].links):
                links.remove(l)
        for name, x, y in (('broad', -6, 0), ('slim', 0.5, 1), ('dead', 6, 0), ('far', -13, 8)):
            bpy.data.objects[name].location = (x, y, 0)
        look(sys.argv[-1], eye=(0, -21, 3), to=(-1.5, 0, 4.6))
