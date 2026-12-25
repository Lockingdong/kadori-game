# Shared by the scripts that build the game's models. Everything is written in
# the game's own directions, in metres: x east, y up, z south.
import math
import sys
import tempfile
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import noise

SEED = 1990
OUT = Path(__file__).resolve().parents[2] / 'game/public/assets'

# The entrance pillars are 0.64 by 3 and hold 3 by 14 whole bricks.
BRICK, COURSE = 3 / 14, 3.52 / 50
# One tile of the wall, in bricks and courses.
ACROSS, UP = 8, 24
JOINT = 0.01


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def clouds(rng, size, cells):
    """Smooth noise from 0 to 1 that repeats at the edges of the tile."""
    grid = rng.random((cells, cells))
    at = np.arange(size) / size * cells
    low = at.astype(int)
    t = at - low
    t = t * t * (3 - 2 * t)
    high = (low + 1) % cells
    rows = grid[low] * (1 - t)[:, None] + grid[high] * t[:, None]
    return rows[:, low] * (1 - t) + rows[:, high] * t


def paint_wall(size=1024):
    """Colour and height of the brick tile, bottom row first."""
    rng = np.random.default_rng(SEED)
    wide, tall = ACROSS * BRICK, UP * COURSE
    x = (np.arange(size) + 0.5) / size * wide
    y = (np.arange(size) + 0.5) / size * tall
    x, y = np.meshgrid(x, y)
    fine, grain = clouds(rng, size, 128), clouds(rng, size, 400)
    broad, middle = clouds(rng, size, 6), clouds(rng, size, 24)

    course = np.floor(y / COURSE).astype(int)
    along = x / BRICK + 0.5 * (course % 2)
    brick = np.floor(along).astype(int) % ACROSS
    # Distance inside the edge of the brick, with worn corners.
    dx = BRICK / 2 - np.abs((along % 1) - 0.5) * BRICK - JOINT / 2
    dy = COURSE / 2 - np.abs((y / COURSE) % 1 - 0.5) * COURSE - JOINT / 2
    r = 0.006
    inside = np.minimum(np.minimum(dx, dy), r - np.hypot(np.maximum(r - dx, 0), np.maximum(r - dy, 0)))
    inside += 0.004 * (fine - 0.5) + 0.0025 * (middle - 0.5)
    face = smooth(-0.001, 0.003, inside)

    tones = np.array([[0.62, 0.27, 0.21], [0.56, 0.23, 0.18], [0.67, 0.32, 0.24], [0.49, 0.21, 0.18], [0.60, 0.30, 0.25]])
    kind = rng.choice(len(tones), size=(UP, ACROSS), p=[0.34, 0.26, 0.2, 0.1, 0.1])
    light = rng.normal(1, 0.06, (UP, ACROSS))
    tone = tones[kind[course, brick]] * light[course, brick][..., None]
    tone = tone * (0.86 + 0.16 * fine + 0.12 * grain)[..., None]
    # Salt that came out with the damp, on some of the bricks only.
    salty = (rng.random((UP, ACROSS)) < 0.16)[course, brick]
    salt = 0.35 * salty * smooth(0.45, 0.8, middle)
    tone = tone * (1 - salt)[..., None] + np.array([0.72, 0.66, 0.6]) * salt[..., None]

    mortar = np.array([0.47, 0.44, 0.40]) * (0.78 + 0.25 * grain + 0.15 * middle)[..., None]
    colour = mortar * (1 - face)[..., None] + tone * face[..., None]
    colour *= (0.9 + 0.16 * broad)[..., None]
    height = 0.006 * face + 0.0012 * fine * face + 0.0006 * grain
    return np.clip(colour, 0, 1), height


def slopes(height, wide, tall):
    """Normal map at half the size, green up. The picture covers that many metres."""
    size = len(height)
    across = size / wide / 2
    up = size / tall / 2
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * across
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * up
    normal = np.stack([-dx, -dy, np.ones_like(dx)], -1)
    normal = normal.reshape(size // 2, 2, size // 2, 2, 3).mean((1, 3))
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    return normal * 0.5 + 0.5


def picture(name, pixels, folder, quality, data=False):
    size = len(pixels)
    made = bpy.data.images.new(name + ' raw', size, size, alpha=False)
    made.pixels.foreach_set(np.dstack([pixels, np.ones((size, size))]).astype(np.float32).ravel())
    made.file_format = 'JPEG'
    path = str(Path(folder) / f'{name}.jpg')
    made.save(filepath=path, quality=quality)
    image = bpy.data.images.load(path)
    image.name = name
    if data:
        image.colorspace_settings.name = 'Non-Color'
    return image


def plain_material(name='paint'):
    """Colour comes from the corners alone."""
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    surface = material.node_tree.nodes['Principled BSDF']
    surface.inputs['Roughness'].default_value = 1
    surface.inputs['Metallic'].default_value = 0
    return material


def pictured(name, colour, height, wide, tall, folder, quality=78):
    """A surface with a picture and its relief."""
    material = plain_material(name)
    nodes, links = material.node_tree.nodes, material.node_tree.links
    surface = nodes['Principled BSDF']
    photo = nodes.new('ShaderNodeTexImage')
    photo.image = picture(name, colour, folder, quality)
    links.new(photo.outputs['Color'], surface.inputs['Base Color'])
    relief = nodes.new('ShaderNodeTexImage')
    relief.image = picture(name + '-normal', slopes(height, wide, tall), folder, 82, data=True)
    bend = nodes.new('ShaderNodeNormalMap')
    links.new(relief.outputs['Color'], bend.inputs['Color'])
    links.new(bend.outputs['Normal'], surface.inputs['Normal'])
    return material


def brick_material(folder):
    return pictured('brick', *paint_wall(), ACROSS * BRICK, UP * COURSE, folder)


def linear(colour):
    """0xrrggbb as the renderer counts light."""
    parts = [(colour >> shift & 255) / 255 for shift in (16, 8, 0)]
    return tuple(c / 12.92 if c < 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)


def mix(a, b, t):
    return tuple(p + (q - p) * t for p, q in zip(a, b))


# Brown, not red: nothing here may be taken for blood.
RUST = linear(0x5a4a3a)
MOSS = (0.42, 0.56, 0.34)


def weather(p, tall=3.52):
    """Tint of a brick wall: moss from the ground, soot from the top."""
    x, y, z = p
    here = noise.noise((x * 1.7 + 11, y * 1.3, z * 1.7))
    small = noise.noise((x * 5, y * 4, z * 5 + 7))
    moss = float(smooth(0.75 + 0.45 * here, 0.0, y)) if y < 1.2 else 0.0
    # Streaks: they change along the wall but hardly downwards.
    streak = noise.noise((x * 4.1, y * 0.35, z * 4.1 + 3))
    soot = float(smooth(tall - 2.1, tall, y)) * max(0.0, 0.35 + streak)
    level = (0.95 + 0.12 * small) * (1 - 0.5 * soot)
    return tuple(level * (1 - moss + moss * g) for g in MOSS)


def worn(colour, p, rust=0.0, damp=True):
    """A painted surface after ten years outside."""
    x, y, z = p
    small = noise.noise((x * 3.1, y * 2.3 + 5, z * 3.1))
    streak = noise.noise((x * 5.3 + 2, y * 0.5, z * 5.3))
    tone = tuple(c * (0.92 + 0.16 * small - 0.2 * max(0.0, streak)) for c in colour)
    if rust:
        tone = mix(tone, RUST, float(smooth(0.1, 0.5, small + rust - 0.3)))
    if damp and y < 0.5:
        tone = tuple(c * (1 - 0.45 * float(smooth(0.5, 0.0, y))) for c in tone)
    return tone


class Shape:
    """Faces with a colour at every corner, and places on a picture if it has one."""

    def __init__(self, pictured=False):
        self.pictured = pictured
        self.points, self.faces, self.uvs, self.tints = [], [], [], []

    def face(self, corners, tint, places=None):
        """Corners run anticlockwise seen from outside."""
        first = len(self.points)
        self.points.extend(corners)
        self.tints.extend(tint(p) if callable(tint) else tint for p in corners)
        self.uvs.extend(places or [(0, 0)] * len(corners))
        self.faces.append(tuple(range(first, first + len(corners))))

    def sheet(self, a, b, c, d, tint, cell=0.7):
        """A flat four-sided face cut small enough to carry the tint."""
        a, b, c, d = (np.array(p, float) for p in (a, b, c, d))
        across = max(1, math.ceil(max(np.linalg.norm(b - a), np.linalg.norm(c - d)) / cell))
        up = max(1, math.ceil(max(np.linalg.norm(d - a), np.linalg.norm(c - b)) / cell))
        at = lambda i, j: tuple((a + (b - a) * i / across) * (1 - j / up) + (d + (c - d) * i / across) * (j / up))
        for i in range(across):
            for j in range(up):
                self.face([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], tint)

    def block(self, x, y, z, w, h, d, tint, cell=0.7, skip=''):
        """Centre and size, like box() in greybox.ts. `skip` leaves out sides:
        n, s, e, w, t(op) and b(ottom)."""
        x0, x1, y0, y1, z0, z1 = x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2
        sides = {
            's': ((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)),
            'e': ((x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)),
            'n': ((x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)),
            'w': ((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)),
            't': ((x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)),
            'b': ((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)),
        }
        for name, corners in sides.items():
            if name not in skip:
                self.sheet(*corners, tint, cell)

    def rod(self, a, b, r, tint, sides=6, end=None):
        """A bar between two points, open at both ends. `end` is the far radius."""
        a, b = np.array(a, float), np.array(b, float)
        along = (b - a) / np.linalg.norm(b - a)
        side = np.cross(along, (0, 1, 0) if abs(along[1]) < 0.9 else (1, 0, 0))
        side /= np.linalg.norm(side)
        other = np.cross(along, side)
        end = r if end is None else end
        ring = [side * math.cos(t) + other * math.sin(t) for t in np.arange(sides) * 2 * math.pi / sides]
        for i in range(sides):
            p, q = ring[i], ring[(i + 1) % sides]
            self.face([tuple(a + p * r), tuple(a + q * r), tuple(b + q * end), tuple(b + p * end)], tint)

    def walls(self, x0, x1, z0, z1, y0, y1, tall=None, cell=1.0, rows=None):
        """Four brick walls. Every course turns the corners half a brick on."""
        ring = [((x0, z1), (x1, z1)), ((x1, z1), (x1, z0)), ((x1, z0), (x0, z0)), ((x0, z0), (x0, z1))]
        tint = lambda p: weather(p, tall or y1)
        rows = rows or list(np.linspace(y0, y1, max(1, math.ceil((y1 - y0) / cell)) + 1))
        shift = 0.0
        for (ax, az), (bx, bz) in ring:
            length = math.hypot(bx - ax, bz - az)
            bricks = max(0.5, round(length / BRICK * 2) / 2)
            columns = max(1, math.ceil(length / cell))
            for low, high in zip(rows, rows[1:]):
                for i in range(columns):
                    spots = [(i / columns, low), ((i + 1) / columns, low), ((i + 1) / columns, high), (i / columns, high)]
                    self.face([(ax + (bx - ax) * t, y, az + (bz - az) * t) for t, y in spots], tint,
                              [((bricks * t + shift) / ACROSS, y / COURSE / UP) for t, y in spots])
            shift = (shift + bricks + 0.5) % 1

    def flat(self, x0, x1, z0, z1, y, up=True, tall=3.52):
        """Bricks laid flat: a top, or the underside of a step."""
        corners = [(x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0)]
        if not up:
            corners.reverse()
        self.face(corners, lambda p: weather(p, tall), [(p[2] / BRICK / ACROSS, p[0] / COURSE / UP) for p in corners])

    def step(self, x0, x1, z0, z1, y, out, up=True, tall=3.52):
        """The narrow ledge where a wall steps out."""
        X0, X1, Z0, Z1 = x0 - out, x1 + out, z0 - out, z1 + out
        for a, b, c, d in [((X0, Z1), (X1, Z1), (x1, z1), (x0, z1)), ((X1, Z1), (X1, Z0), (x1, z0), (x1, z1)),
                           ((X1, Z0), (X0, Z0), (x0, z0), (x1, z0)), ((X0, Z0), (X0, Z1), (x0, z1), (x0, z0))]:
            corners = [(p[0], y, p[1]) for p in (a, b, c, d)]
            length = math.dist(a, b) / BRICK / ACROSS
            places = [(0, 0.3 / UP), (length, 0.3 / UP), (length, 0.65 / UP), (0, 0.65 / UP)]
            if not up:
                corners.reverse()
                places.reverse()
            self.face(corners, lambda p: weather(p, tall), places)

    def build(self, name, material, smooth_shading=False):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(x, -z, y) for x, y, z in self.points], [], self.faces)
        if self.pictured:
            layer = mesh.uv_layers.new(name='UVMap')
            layer.data.foreach_set('uv', [c for uv in self.uvs for c in uv])
        paint(mesh, [(*t, 1.0) for t in self.tints])
        mesh.validate()
        return place(name, mesh, material, smooth_shading)


# The top of every turntable.
DECK = 0.54
SIDES = 48
BOARDS = [linear(c) for c in (0x7b6552, 0x6d5847, 0x857060)]


def flat(colour, rust=0.0):
    return lambda p: worn(colour, p, rust=rust, damp=False)


def ring(shape, r0, y0, r1, y1, tint, sides=SIDES, pick=None):
    """A band round the middle. Left to right seen from outside, or from above."""
    for i in range(sides):
        a, b = 2 * math.pi * i / sides, 2 * math.pi * (i + 1) / sides
        at = lambda t, r, y: (r * math.sin(t), y, r * math.cos(t))
        shape.face([at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), at(a, r1, y1)], pick(i) if pick else tint)


def boards(shape, *radii):
    """The deck of a turntable, laid in rings of boards from the rim inwards."""
    for outer, inner in zip(radii, radii[1:]):
        ring(shape, outer, DECK, inner, DECK, None, pick=lambda i: flat(BOARDS[(i * 7) % 5 % 3]))


def lathe(shape, profile, tint, sides=24):
    """Turned on a wheel: (radius, height) up the outside, then down the inside."""
    for (r0, y0), (r1, y1) in zip(profile, profile[1:]):
        ring(shape, r0, y0, r1, y1, tint, sides)


def hose(shape, line, radii, tint, sides=8):
    """A bent pipe through every point of the line, open at both ends."""
    line = [np.array(p, float) for p in line]
    rings = []
    side = None
    for i, p in enumerate(line):
        along = line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]
        along /= np.linalg.norm(along)
        if side is None:
            side = np.cross(along, (0, 1, 0) if abs(along[1]) < 0.9 else (1, 0, 0))
        # Carried along, so the skin never twists.
        side = side - along * side.dot(along)
        side /= np.linalg.norm(side)
        other = np.cross(along, side)
        rings.append([tuple(p + radii[i] * (side * math.cos(t) + other * math.sin(t))) for t in np.arange(sides) * 2 * math.pi / sides])
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            n = (k + 1) % sides
            shape.face([a[k], a[n], b[n], b[k]], tint)


def paint(mesh, tints):
    colours = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    colours.data.foreach_set('color', [c for t in tints for c in t])
    mesh.color_attributes.active_color = colours


def place(name, mesh, material, smooth_shading=False):
    mesh.materials.append(material)
    # Join the squares of each face. Colours stay with their own corner.
    joined = bmesh.new()
    joined.from_mesh(mesh)
    bmesh.ops.remove_doubles(joined, verts=joined.verts, dist=1e-5)
    joined.to_mesh(mesh)
    joined.free()
    mesh.polygons.foreach_set('use_smooth', [bool(smooth_shading)] * len(mesh.polygons))
    if smooth_shading == 'edges':
        # Round where it is round, sharp where two faces really meet.
        mesh.set_sharp_from_angle(angle=math.radians(38))
    made = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(made)
    return made


def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    noise.seed_set(SEED)


def export(name):
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f'{name}.glb'
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format='GLB', export_yup=True, export_apply=True,
        export_image_format='AUTO', export_vertex_color='ACTIVE', export_all_vertex_colors=False,
        export_animations=False, export_skins=False, export_morph=False, export_cameras=False,
        export_lights=False, export_extras=False)
    for made in bpy.data.objects:
        made.data.calc_loop_triangles()
        size = made.dimensions
        print('MODEL', name, made.name, [round(v, 2) for v in (size.x, size.z, size.y)], len(made.data.loop_triangles), 'triangles')
    print('MODEL', path.name, path.stat().st_size, 'bytes')
