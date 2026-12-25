# What stands along the paths: `bush`, `tree` and `tuft` of grass, two metres
# of `fence` between two posts, on the low wall, and the `post` of a sign that
# faces south. Each round its own origin on the ground. The two pictures of the
# plants are their colour and, where relief would be, their outline.
# From the project root:
#   blender --background --factory-startup --python assets/models/garden.py
# Writes game/public/assets/garden.glb. The same seed gives the same file. Add
# `-- --look <png>` for a picture.
import math
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402
from common import SEED, Shape, clouds, export, hose, linear, picture, plain_material, smooth, start  # noqa: E402
from kit import lathe_at, leaf_at, leafy, settle  # noqa: E402
from wear import blend, paint  # noqa: E402

SIZE = 1024
IRON, TEAL, GOLD = (linear(c) for c in (0x39464c, 0x2f4a4a, 0xa8823f))
# Where things are on the picture: left, right, bottom and top.
TWIG, SPRAY, GRASS, DENSE, BARK = (0, 0.5, 0, 0.375), (0, 0.5, 0.375, 0.75), (0, 0.5, 0.76, 1), (0.51, 0.87, 0, 1), (0.89, 1, 0, 1)


def pictures(folder):
    colour, mask = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE))
    colour[:] = paint(0x2a3326)
    def put(area, light, cover, green, pale):
        x0, x1, y0, y1 = (round(v * SIZE) for v in area)
        tone = np.clip(light, 0, 1.2)[..., None]
        # Leaves in the shade are bluer, those outside yellower.
        c = (green + (pale - green) * smooth(0.3, 0.9, light)[..., None]) * (0.25 + 1.05 * tone)
        # The same green goes on under the edge, so no dark line runs round it.
        colour[y0:y1, x0:x1] = np.where(cover[..., None] > 0.02, c, c[cover > 0.5].mean(0))
        mask[y0:y1, x0:x1] = cover

    for area, seed, green, pale in ((TWIG, 1, 0x3a4e36, 0x66744a), (SPRAY, 2, 0x404e38, 0x757348)):
        rng = np.random.default_rng((SEED, 800 + seed))
        wide, high = round((area[1] - area[0]) * SIZE), round((area[3] - area[2]) * SIZE)
        light, tall, cover = np.zeros((high, wide)), np.zeros((high, wide)), np.zeros((high, wide))
        stems = [(a, rng.uniform(0.62, 0.8)) for a in np.linspace(-1.05, 1.05, 7)]
        for order in range(3):
            for a, long in stems[order::3]:
                for k in range(13):
                    t = (k + 1) / 13
                    lean = a * (0.55 + 0.45 * t)
                    x, y = wide / 2 + math.sin(lean) * t * long * high * 1.12, 8 + math.cos(lean) * t * long * high * 0.98
                    for side in (-1, 1):
                        r = high * rng.uniform(0.105, 0.16) * (1.1 - 0.35 * t)
                        way = math.pi / 2 - lean + side * rng.uniform(0.65, 1.25) * (1.1 - 0.6 * t)
                        # Kept inside, or it would come back in at the other edge.
                        ex, ey = x + math.cos(way) * r, y + math.sin(way) * r
                        if 14 < min(x, ex) and max(x, ex) < wide - 14 and 6 < min(y, ey) and max(y, ey) < high - 10:
                            leaf_at(light, tall, cover, x, y, r, r * 0.25, way, rng.uniform(0.42, 0.66) + 0.13 * order + 0.12 * t, 0)
        put(area, light, cover, paint(green), paint(pale))

    rng = np.random.default_rng((SEED, 810))
    x0, x1, y0, y1 = (round(v * SIZE) for v in GRASS)
    light, tall, cover = (np.zeros((y1 - y0, x1 - x0)) for _ in range(3))
    for k in range(90):
        x, r = rng.uniform(70, x1 - x0 - 70), (y1 - y0) * rng.uniform(0.45, 0.88)
        leaf_at(light, tall, cover, x, 1, r, rng.uniform(3.4, 5.5), math.pi / 2 + rng.normal(0, 0.2), rng.uniform(0.3, 0.5) + 0.3 * k / 90, 0)
    # Rooted along the bottom.
    put(GRASS, light, cover, paint(0x4c5636), paint(0x9a8d58))

    light, _ = leafy(SIZE, 2300, 40, 811)
    x0, x1 = round(DENSE[0] * SIZE), round(DENSE[1] * SIZE)
    put(DENSE, light[:, x0:x1] * 0.8, np.ones((SIZE, x1 - x0)), paint(0x38492f), paint(0x6a7747))
    x0 = round(BARK[0] * SIZE)
    rough = clouds(np.random.default_rng((SEED, 812)), SIZE, 128)
    ridge = np.mean([np.roll(rough, 5 * k, 0) for k in range(24)], 0)
    ridge = (ridge - ridge.mean()) / ridge.std()
    put(BARK, np.clip(0.42 + 0.16 * ridge, 0.05, 1)[:, x0:], np.ones((SIZE, SIZE - x0)), paint(0x4a4035), paint(0x7d7059))

    material = plain_material('plants')
    nodes, links = material.node_tree.nodes, material.node_tree.links
    surface = nodes['Principled BSDF']
    photo = nodes.new('ShaderNodeTexImage')
    photo.image = picture('plants', colour, folder, 80)
    links.new(photo.outputs['Color'], surface.inputs['Base Color'])
    outline = nodes.new('ShaderNodeTexImage')
    outline.image = picture('plants-outline', np.repeat(mask[..., None], 3, -1), folder, 70, data=True)
    bend = nodes.new('ShaderNodeNormalMap')
    links.new(outline.outputs['Color'], bend.inputs['Color'])
    links.new(bend.outputs['Normal'], surface.inputs['Normal'])
    return material


def on(area, u, v):
    return area[0] + (area[1] - area[0]) * u, area[2] + (area[3] - area[2]) * v


class Plant:
    """Cards and lumps, each corner facing away from the middle of its lump."""

    def __init__(self):
        self.shape, self.facing = Shape(True), []

    def face(self, corners, tint, places, facing):
        before = len(self.shape.faces)
        self.shape.face([tuple(p) for p in corners], tint, places)
        assert len(self.shape.faces) == before + 1
        self.facing += [tuple(f) for f in facing]

    def lump(self, middle, size, dark, light, sides=9, rows=5, low=-1.0, spin=0.0):
        middle, size = np.array(middle, float), np.array(size, float)
        at = lambda j, k: np.array((math.cos(b := math.asin(low + (1 - low) * j / rows)) * math.sin(a := 2 * math.pi * k / sides + spin + 0.4 * j), math.sin(b), math.cos(b) * math.cos(a)))
        for j in range(rows):
            for k in range(sides):
                spots = [at(j, k), at(j, k + 1), at(j + 1, k + 1), at(j + 1, k)]
                uv = [(0, 0), (1, 0), (1, 1), (0, 1)]
                if j == rows - 1:
                    del spots[3], uv[3]
                elif j == 0 and low == -1:
                    del spots[1], uv[1]
                tints = [dark + (light - dark) * (0.5 + 0.5 * d[1]) for d in spots]
                look = {tuple(middle + d * size): (t,) * 3 for d, t in zip(spots, tints)}
                places = [on(DENSE, (0.15 + 0.7 * abs(((k + q) / sides * 2) % 2 - 1)), (0.1 + 0.8 * (j + e) / rows)) for q, e in uv]
                self.face([middle + d * size for d in spots], lambda p, look=look: look[min(look, key=lambda q: math.dist(p, q))], places, spots)

    def card(self, foot, along, side, wide, high, area, low, top, facing, bow=0.12):
        """A spray that starts at `foot` and bends over a little at its end."""
        foot, along, side = (np.array(v, float) for v in (foot, along, side))
        out = np.cross(side, along)
        rows = [foot, foot + along * high * 0.55 + out * high * bow * 0.3, foot + along * high * 0.98 - out * high * bow]
        for j, (a, b) in enumerate(zip(rows, rows[1:])):
            v0, v1 = (0, 0.55, 1)[j], (0.55, 1)[j]
            shade = [low + (top - low) * v for v in (v0, v1)]
            corners = [a - side * wide / 2, a + side * wide / 2, b + side * wide / 2, b - side * wide / 2]
            look = {tuple(p): (t,) * 3 for p, t in zip(corners, (shade[0], shade[0], shade[1], shade[1]))}
            self.face(corners, lambda p, look=look: look[min(look, key=lambda q: math.dist(p, q))],
                      [on(area, 0, v0), on(area, 1, v0), on(area, 1, v1), on(area, 0, v1)], [facing(p) for p in corners])

    def build(self, name, material):
        made = self.shape.build(name, material, True)
        mesh = made.data
        assert len(mesh.loops) == len(self.facing)
        turned = np.array([(x, -z, y) for x, y, z in self.facing])
        mesh.normals_split_custom_set((turned / np.linalg.norm(turned, axis=1, keepdims=True)).tolist())


def sprays(plant, rng, middle, size, count, wide, high, low=-0.2, inside=0.7, lift=0.35):
    middle, size = np.array(middle, float), np.array(size, float)
    face = lambda p: (np.array(p) - middle) / size + np.array((0, 0.25, 0))
    for i in range(count):
        up = low + (0.97 - low) * (i + 0.5) / count
        a = i * 2.39996 + rng.uniform(-0.3, 0.3)
        d = np.array((math.sqrt(1 - up * up) * math.sin(a), up, math.sqrt(1 - up * up) * math.cos(a)))
        side = np.cross((0, 1, 0), d) if abs(up) < 0.95 else np.array((1.0, 0, 0))
        side /= np.linalg.norm(side)
        rise = np.cross(d, side)
        tilt = rng.uniform(0.25, 0.95)
        along = rise * math.cos(tilt) + d * math.sin(tilt) + np.array((0, lift * 0.3, 0))
        roll = rng.uniform(-0.6, 0.6)
        along = along * math.cos(roll) + side * math.sin(roll)
        along /= np.linalg.norm(along)
        side = np.cross(along, np.cross(side, along))
        side /= np.linalg.norm(side)
        foot = middle + d * size * inside - along * high * 0.22
        plant.card(foot, along, side, wide * rng.uniform(0.85, 1.15), high * rng.uniform(0.85, 1.15), (TWIG, SPRAY)[i % 2],
                   0.4 + 0.2 * max(0, up), 0.75 + 0.3 * max(0, up), face)


def plants(material):
    rng = np.random.default_rng((SEED, 820))
    bush = Plant()
    bush.lump((0, 0, 0), (0.8, 0.8, 0.8), 0.28, 0.75, 9, 4, 0.0)
    sprays(bush, rng, (0, 0.05, 0), (1, 0.95, 1), 44, 0.78, 0.6, 0.02, 0.72)
    bush.build('bush', material)

    tree = Plant()
    path = [(0, -0.1, 0), (0.05, 0.9, 0.03), (-0.06, 2.0, 0.08), (0.04, 3.2, 0.0), (0.0, 4.6, 0.05)]
    boughs = [(path, (0.2, 0.15, 0.12, 0.09, 0.04)), ([(-0.03, 1.8, 0.07), (0.5, 2.6, 0.35), (1.1, 3.3, 0.6)], (0.09, 0.06, 0.03)), ([(0, 2.3, 0.05), (-0.6, 3.0, -0.3), (-1.1, 3.8, -0.5)], (0.09, 0.06, 0.03))]
    for line, radii in boughs:
        line = [np.array(p, float) for p in line]
        rings = [[p + r * np.array((math.sin(t), 0, math.cos(t))) for t in np.arange(8) * math.pi / 3.5] for p, r in zip(line, radii)]
        for j in range(len(line) - 1):
            for k in range(7):
                corners = [rings[j][k], rings[j][k + 1], rings[j + 1][k + 1], rings[j + 1][k]]
                tone = 0.75 - 0.25 * min(1, line[j][1] / 3)
                tree.face(corners, (tone,) * 3, [on(BARK, 0.05 + 0.9 * u / 7, v) for u, v in ((k, (j % 4) / 4), (k + 1, (j % 4) / 4), (k + 1, (j % 4 + 1) / 4), (k, (j % 4 + 1) / 4))],
                          [c - line[j + (n > 1)] + np.array((0, 0.001, 0)) for n, c in enumerate(corners)])
    for middle, size in (((0.1, 5.1, 0), (1.35, 1.25, 1.3)), ((1.1, 3.7, 0.6), (1.15, 0.95, 1.1)), ((-1.15, 4.1, -0.5), (1.2, 1.0, 1.15)), ((-0.2, 3.5, 1.1), (1.0, 0.8, 0.95)), ((0.35, 4.0, -1.15), (1.1, 0.9, 1.0))):
        tree.lump(middle, np.array(size) * 0.74, 0.22, 0.7, 7, 5, -1.0, rng.uniform(0, 6))
        sprays(tree, rng, middle, size, 26, 1.15, 0.9, -0.85, 0.7, 0.2)
    tree.build('tree', material)

    tuft = Plant()
    for a in (0.2, 1.25, 2.3):
        side = (math.cos(a), 0, math.sin(a))
        tuft.card((0.05 * math.sin(a), -0.02, 0.05 * math.cos(a)), (0, 1, 0), side, 0.6, 0.36, GRASS, 0.5, 1.0, lambda p: (0.3 * p[0], 1, 0.3 * p[2]), 0.25)
    tuft.build('tuft', material)


def ironwork():
    material = plain_material('iron')
    fence = Shape()
    for x in (-1, 1):
        fence.rod((x, 0.3, 0), (x, 1.0, 0), 0.03, IRON, 8)
        lathe_at(fence, (x, 0.42, 0), [(0.06, -0.004), (0.06, 0.012), (0.03, 0.03)], IRON, 8)
        lathe_at(fence, (x, 1.0, 0), [(0.03, 0), (0.042, 0.012), (0.03, 0.03), (0.034, 0.055), (0, 0.095)], IRON, 8)
    for y in (0.5, 0.9):
        fence.block(0, y, 0, 2, 0.032, 0.016, IRON, 1)
    for i in range(1, 12):
        x = -1 + i / 6
        fence.rod((x, 0.46, 0), (x, 0.97, 0), 0.0095, IRON, 5)
        lathe_at(fence, (x, 0.97, 0), [(0.0095, 0), (0.021, 0.02), (0, 0.075)], IRON, 5)
    fence.build('fence', material, 'edges')

    # The board itself, 2.6 by 0.65 with its middle at 2, is drawn by the game.
    post = Shape()
    lathe_at(post, (0, 0, -0.1), [(0.17, -0.02), (0.17, 0.05), (0.13, 0.09), (0.085, 0.11), (0.075, 0.3), (0.05, 0.36), (0.045, 2.42), (0.06, 2.44), (0.06, 2.47), (0.035, 2.5), (0.05, 2.56), (0.035, 2.61), (0, 2.63)], IRON, 14)
    for y in (0.62, 1.55):
        lathe_at(post, (0, y, -0.1), [(0.046, -0.03), (0.06, 0), (0.046, 0.03)], GOLD, 14)
    w, h = 1.3, 0.325
    for y in (2 - h - 0.018, 2 + h + 0.018):
        post.block(0, y, 0, 2 * w + 0.09, 0.045, 0.14, IRON, 0.5)
    for x in (-w - 0.02, w + 0.02):
        post.block(x, 2, 0, 0.045, 2 * h + 0.02, 0.14, IRON, 0.5)
    for y in (1.8, 2.2):
        post.block(0, y, -0.066, 2 * w, 0.05, 0.03, IRON, 0.5)
    for side in (-1, 1):
        # Scrolls that carry the board.
        hose(post, [(side * r, y, -0.1) for r, y in ((.05, 1.3), (.12, 1.47), (.3, 1.58), (.55, 1.63), (.8, 1.645))], [0.014] * 5, IRON, 6)
        hose(post, [(side * (0.26 + 0.075 * math.cos(t)), 1.5 + 0.075 * math.sin(t), -0.1) for t in np.linspace(1.2, 6.6, 9)], [0.009] * 9, GOLD, 5)
    settle(post.build('post', material, 'edges'), 0.2, 0.5, 14)


start()
with tempfile.TemporaryDirectory() as folder:
    plants(pictures(Path(sys.argv[-1]).parent if '--look' in sys.argv else folder))
    ironwork()
    export('garden')
    if '--look' in sys.argv:
        import bpy
        from look import look
        nodes, links = bpy.data.materials['plants'].node_tree.nodes, bpy.data.materials['plants'].node_tree.links
        cut = next(n for n in nodes if n.type == 'TEX_IMAGE' and 'outline' in n.image.name)
        links.new(cut.outputs['Color'], nodes['Principled BSDF'].inputs['Alpha'])
        for l in list(nodes['Principled BSDF'].inputs['Normal'].links):
            links.remove(l)
        for name, x, y in (('tree', 2.6, 3), ('tuft', -1.4, -1.2), ('fence', -2.6, 1), ('post', -3.4, 3.4)):
            bpy.data.objects[name].location = (x, y, 0)
        look(sys.argv[-1], eye=(-1.0, -5.5, 1.9), to=(0, 2, 1.7))
