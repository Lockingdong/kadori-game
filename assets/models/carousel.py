# The carousel: `round` is everything that turns, with the origin in the middle
# on the ground, and `horse` one of the twelve, with the origin on its pole at
# deck height, facing east. From the project root:
#   blender --background --factory-startup --python assets/models/carousel.py
# Writes game/public/assets/carousel.glb. The same seed gives the same file.
# Heights and radii follow carousel.ts and the wall in route.ts.
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import noise  # noqa: E402
from common import DECK, Shape, boards, export, flat, linear, mix, paint, place, plain_material, ring, smooth, start, worn  # noqa: E402

IVORY, RED, GOLD, IRON, TEAL = map(linear, (0xe0d0ad, 0x98392f, 0xb58a45, 0x34424a, 0x44706f))


def turning_part(material):
    body = Shape()
    ivory, red, gold, iron, teal = flat(IVORY), flat(RED), flat(GOLD, 0.15), flat(IRON, 0.35), flat(TEAL)
    # The skirt and the deck, laid in boards from the middle out.
    ring(body, 7.4, 0, 7.4, 0.4, None, pick=lambda i: red if i // 2 % 2 else ivory)
    ring(body, 7.4, 0.4, 7.42, 0.46, gold)
    ring(body, 7.42, 0.46, 7.25, DECK, iron)
    boards(body, 7.25, 5.2, 3, 0.8)
    # The housing in the middle. Painted panels: nothing here may reflect.
    ring(body, 1.05, DECK, 1.05, 0.72, iron, 12)
    ring(body, 0.95, 0.72, 0.95, 3.9, None, 12, lambda i: teal if i % 2 else ivory)
    ring(body, 1.0, 2.55, 1.0, 2.72, gold, 12)
    ring(body, 0.95, 3.9, 1.5, 4.24, gold, 12)
    # The ceiling with its sweeps, seen from below.
    ring(body, 0.9, 4.26, 6.6, 4.3, flat(linear(0x6a5a4a)), 24)
    for i in range(12):
        t = 2 * math.pi * (i + 0.5) / 12
        s, c = math.sin(t), math.cos(t)
        body.rod((1.2 * s, 4.22, 1.2 * c), (6.5 * s, 4.24, 6.5 * c), 0.05, iron, 4)
    # Cloth in twelve colours apart, sinking between the ribs, with a scalloped edge.
    segments, fine, rows = 24, 4, [(6.62, 4.42), (5.2, 4.98), (3.6, 5.62), (2, 6.3), (0.45, 6.98)]
    def cloth(i, dark=0.0):
        colour = RED if i % 2 else IVORY
        return lambda p: tuple(c * (1 - dark) for c in worn(colour, (p[0], p[1] + 9, p[2]), damp=False))
    def eave(n, r, y):
        t = 2 * math.pi * n / (segments * fine)
        sink = math.sin(math.pi * (n % fine) / fine) * 0.012 * r
        return r * math.sin(t), y - sink, r * math.cos(t)
    for n in range(segments * fine):
        tint = cloth(n // fine)
        for (r0, y0), (r1, y1) in zip(rows, rows[1:]):
            body.face([eave(n, r0, y0), eave(n + 1, r0, y0), eave(n + 1, r1, y1), eave(n, r1, y1)], tint)
        drop = [3.93 - 0.13 * math.sin(math.pi * k / fine) for k in (n % fine, n % fine + 1)]
        t0, t1 = (2 * math.pi * k / (segments * fine) for k in (n, n + 1))
        hem = [(6.64 * math.sin(t0), drop[0], 6.64 * math.cos(t0)), (6.64 * math.sin(t1), drop[1], 6.64 * math.cos(t1))]
        top = [eave(n + 1, 6.62, 4.42), eave(n, 6.62, 4.42)]
        body.face(hem + top, tint)
        # The inside of the edge, for whoever stands under it.
        body.face((hem + top)[::-1], cloth(n // fine, 0.35))
    ring(body, 0.45, 6.98, 0.3, 7.1, gold, 12)
    for r0, y0, r1, y1 in ((0.3, 7.1, 0.34, 7.25), (0.34, 7.25, 0.2, 7.42), (0.2, 7.42, 0.03, 7.7)):
        ring(body, r0, y0, r1, y1, gold, 12)
    # A brass pole through every horse, wound with a darker line.
    for i in range(12):
        t = math.pi * i / 6
        x, z = 5.4 * math.sin(t), 5.4 * math.cos(t)
        for k in range(8):
            low, high = DECK + k * 0.465, DECK + (k + 1) * 0.465
            body.rod((x, low, z), (x, high, z), 0.038, gold if k % 2 else flat(tuple(c * 0.7 for c in GOLD), 0.2), 8)
    body.build('round', material)


def tube(points, sides=12):
    """A closed skin round a line of (x, y, z, across, high)."""
    verts, faces = [], []
    line = np.array([p[:3] for p in points], float)
    for i, (_, _, _, wide, high) in enumerate(points):
        along = line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]
        along /= np.linalg.norm(along)
        side = np.cross(along, (0, 0, 1))
        side /= np.linalg.norm(side)
        for t in np.arange(sides) * 2 * math.pi / sides:
            verts.append(line[i] + np.array((0, 0, 1)) * wide * math.cos(t) + side * high * math.sin(t))
    for i in range(len(points) - 1):
        for k in range(sides):
            a, b = i * sides + k, i * sides + (k + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces += [tuple(range(sides))[::-1], tuple(range(len(verts) - sides, len(verts)))]
    return verts, faces


def horse(material):
    """At a gallop. The pole is at x 0, the saddle just behind it."""
    y = 0.98
    parts = [
        # Trunk, neck and head.
        [(-0.70, y, 0, .10, .10), (-0.62, y + .02, 0, .19, .21), (-0.42, y + .02, 0, .225, .25), (-0.12, y - .03, 0, .215, .235),
         (0.18, y - .02, 0, .21, .24), (0.38, y + .04, 0, .18, .23), (0.5, y + .1, 0, .1, .14)],
        [(0.3, y + .02, 0, .15, .2), (0.46, y + .24, 0, .115, .175), (0.57, y + .46, 0, .088, .13), (0.63, y + .62, 0, .078, .1), (0.66, y + .7, 0, .05, .06)],
        [(0.57, y + .66, 0, .07, .08), (0.68, y + .6, 0, .082, .1), (0.82, y + .49, 0, .062, .075), (0.95, y + .37, 0, .052, .058), (1.0, y + .33, 0, .04, .045)],
        # Front legs, one folded and one reaching out.
        [(0.34, y - .08, .1, .085, .12), (0.52, y - .24, .11, .058, .072), (0.64, y - .33, .11, .043, .05), (0.58, y - .5, .11, .032, .036), (0.5, y - .6, .11, .036, .04)],
        [(0.32, y - .08, -.1, .085, .12), (0.5, y - .3, -.11, .058, .068), (0.66, y - .43, -.11, .04, .046), (0.84, y - .5, -.11, .031, .036), (0.94, y - .55, -.11, .036, .04)],
        # Back legs, pushing off.
        [(-0.48, y - .02, .11, .11, .17), (-0.54, y - .25, .12, .075, .1), (-0.72, y - .4, .12, .045, .055), (-0.86, y - .6, .12, .034, .038), (-0.94, y - .68, .12, .036, .04)],
        [(-0.46, y - .02, -.11, .11, .17), (-0.42, y - .27, -.12, .075, .1), (-0.56, y - .45, -.12, .045, .055), (-0.62, y - .66, -.12, .034, .038), (-0.68, y - .75, -.12, .036, .04)],
        [(0.6, y + .7, .045, .022, .03), (0.6, y + .77, .05, .02, .026), (0.615, y + .85, .05, .006, .008)],
        [(0.6, y + .7, -.045, .022, .03), (0.6, y + .77, -.05, .02, .026), (0.615, y + .85, -.05, .006, .008)],
    ]
    verts, faces = [], []
    for part in parts:
        v, f = tube(part)
        faces += [tuple(i + len(verts) for i in face) for face in f]
        verts += v
    raw = bpy.data.meshes.new('body raw')
    raw.from_pydata([(p[0], -p[2], p[1]) for p in verts], [], faces)
    raw.update()
    lump = bpy.data.objects.new('body raw', raw)
    bpy.context.collection.objects.link(lump)
    # One skin over everything, softened where the parts meet, then thinned out.
    melt = lump.modifiers.new('melt', 'REMESH')
    melt.mode, melt.voxel_size = 'VOXEL', 0.018
    soften = lump.modifiers.new('soften', 'SMOOTH')
    soften.factor, soften.iterations = 0.5, 5
    thin = lump.modifiers.new('thin', 'DECIMATE')
    thin.ratio = 0.06
    depsgraph = bpy.context.evaluated_depsgraph_get()
    skin = bpy.data.meshes.new_from_object(lump.evaluated_get(depsgraph))
    bpy.data.objects.remove(lump)

    coat, hoof, muzzle = linear(0xe6dac0), linear(0x3a2d26), linear(0xa98f78)
    def hide(p):
        x, up, z = p
        tone = worn(coat, (x * 2, up * 2, z * 2), damp=False)
        # Paint gone from the places hands have held.
        chip = noise.noise((x * 9, up * 9, z * 9))
        tone = mix(tone, linear(0x8b6a4c), 0.7 * float(smooth(0.38, 0.55, chip)))
        tone = mix(tone, muzzle, float(smooth(0.9, 0.98, x)) if up > y else 0)
        ends = [(0.5, y - .6), (0.94, y - .55), (-0.94, y - .68), (-0.68, y - .75)]
        near = min(math.hypot(x - a, up - b) for a, b in ends)
        return mix(tone, hoof, float(smooth(0.1, 0.06, near)))
    points = [(v.co.x, v.co.z, -v.co.y) for v in skin.vertices]
    paint(skin, [(*hide(points[i]), 1.0) for f in skin.polygons for i in f.vertices])
    body = place('horse', skin, material, True)

    # Saddle, straps, mane, tail and eyes.
    tack = Shape()
    red, gold, mane = flat(RED), flat(GOLD), flat(linear(0x4a3528))
    def saddle(x0, x1, grow, tint, low, steps=10):
        for i in range(steps):
            t0, t1 = (low + (math.pi - 2 * low) * k / steps for k in (i, i + 1))
            at = lambda x, t: (x, y - .025 + (.24 + grow) * math.sin(t), (.217 + grow) * math.cos(t))
            tack.face([at(x0, t0), at(x1, t0), at(x1, t1), at(x0, t1)], tint)
            for x, flip in ((x0, False), (x1, True)):
                inner = lambda t: (x, y - .025 + .2 * math.sin(t), .18 * math.cos(t))
                strip = [at(x, t0), at(x, t1), inner(t1), inner(t0)]
                tack.face(strip[::-1] if flip else strip, tint)
    saddle(-0.4, 0.16, 0.014, gold, -0.25)
    saddle(-0.37, 0.13, 0.024, flat(TEAL), -0.2)
    saddle(-0.27, 0.06, 0.05, red, 0.35)
    saddle(-0.32, -0.25, 0.1, red, 0.75, 6)
    saddle(-0.13, -0.08, 0.03, gold, -1.5, 16)
    # A mane blown back along the neck, thick at the root.
    crest = [(0.66, y + .76), (0.54, y + .68), (0.44, y + .52), (0.34, y + .37), (0.24, y + .25)]
    for (x0, y0), (x1, y1) in zip(crest, crest[1:]):
        for side in (1, -1):
            a, b = (x0, y0 + .02, 0), (x1, y1 + .02, 0)
            c, d = (x1 + .1, y1 - .06, side * .1), (x0 + .06, y0 - .06, side * .075)
            tack.face([a, b, c, d] if side > 0 else [d, c, b, a], mane)
    tail = [((-0.66, y + .12, 0), .045), ((-0.82, y + .13, 0), .06), ((-0.95, y + .0, 0), .065), ((-1.03, y - .2, 0), .05), ((-1.08, y - .38, 0), .008)]
    for (a, r0), (b, r1) in zip(tail, tail[1:]):
        tack.rod(a, b, r0, mane, 7, r1)
    # Bridle and eyes.
    for (x, up, wide, high) in ((0.83, y + .48, .068, .082), (0.67, y + .61, .088, .108)):
        for i in range(10):
            t0, t1 = 2 * math.pi * i / 10, 2 * math.pi * (i + 1) / 10
            lean = (0.62, 0.79)
            at = lambda t, s: (x + lean[0] * high * math.sin(t) + s * .79, up + lean[1] * high * math.sin(t) - s * .62, wide * math.cos(t))
            tack.face([at(t0, -.012), at(t0, .012), at(t1, .012), at(t1, -.012)][::-1], red)
    dark = lambda p: linear(0x14100e)
    for side in (1, -1):
        cx, cy, cz = 0.735, y + .6, side * .077
        for i in range(6):
            t0, t1 = math.pi * i / 3, math.pi * (i + 1) / 3
            p, q = ((cx + .019 * math.cos(t), cy + .019 * math.sin(t), cz - side * .006) for t in (t0, t1))
            tack.face([(cx, cy, cz + side * .008), p, q][::side], dark)
    harness = tack.build('tack', material)
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True)
    harness.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()


start()
plain = plain_material()
turning_part(plain)
horse(plain)
export('carousel')

if '--look' in sys.argv:
    # A quick picture of one horse, to check it by eye.
    from mathutils import Vector
    scene = bpy.context.scene
    bpy.data.objects['round'].hide_render = True
    nodes, links = plain.node_tree.nodes, plain.node_tree.links
    tint = nodes.new('ShaderNodeVertexColor')
    links.new(tint.outputs['Color'], nodes['Principled BSDF'].inputs['Base Color'])
    camera = bpy.data.objects.new('look', bpy.data.cameras.new('look'))
    camera.location = (1.1, -3.1, 1.6)
    camera.rotation_euler = (Vector((0, 0, 0.9)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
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
    scene.render.resolution_x, scene.render.resolution_y = 900, 640
    scene.render.filepath = sys.argv[-1]
    bpy.ops.render.render(write_still=True)
