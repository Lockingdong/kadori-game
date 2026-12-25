# The photograph on the notice: a made-up child of eight, laughing in front of
# the entrance, copied until only coarse dots are left. Modelled on nobody.
# From the project root:
#   blender --background --factory-startup --python assets/models/portrait.py
# Writes game/public/assets/portrait.jpg, 240 by 312 as in sheet.ts. Add
# `-- --look <png>` to keep the photograph before it was copied.
import math
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from common import OUT, SEED, clouds, linear, smooth, start  # noqa: E402

WIDE, HIGH = 240, 312


def add(name, points, faces, colours, rough=0.6, soft=0.0, bend=True):
    """Points in the game's directions: y up, z towards the camera."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x, -z, y) for x, y, z in points], [], faces)
    layer = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    layer.data.foreach_set('color', np.concatenate([np.array(colours, float).reshape(-1, 3) * np.ones((len(points), 1)), np.ones((len(points), 1))], 1).ravel())
    mesh.polygons.foreach_set('use_smooth', [bend] * len(mesh.polygons))
    made = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(made)
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    surface, tint = nodes['Principled BSDF'], nodes.new('ShaderNodeVertexColor')
    material.node_tree.links.new(tint.outputs['Color'], surface.inputs['Base Color'])
    surface.inputs['Roughness'].default_value = rough
    if soft:
        surface.inputs['Subsurface Weight'].default_value = soft
        surface.inputs['Subsurface Scale'].default_value = 0.006
    mesh.materials.append(material)
    return made


def ball(middle, size, shape=lambda d, p: p, rows=140, sides=200):
    """A ball pushed into shape. Returns places, faces and directions."""
    t, a = np.meshgrid(np.linspace(0.0005, np.pi - 0.0005, rows), np.arange(sides) * 2 * np.pi / sides, indexing='ij')
    d = np.stack([np.sin(t) * np.sin(a), np.cos(t), np.sin(t) * np.cos(a)], -1).reshape(-1, 3)
    p = shape(d, d * np.array(size)) + np.array(middle)
    j, k = np.meshgrid(np.arange(rows - 1), np.arange(sides), indexing='ij')
    n = (k + 1) % sides
    return p, np.stack([j * sides + k, (j + 1) * sides + k, (j + 1) * sides + n, j * sides + n], -1).reshape(-1, 4).tolist(), d


bump = lambda p, x, y, wx, wy: np.exp(-((p[:, 0] - x) / wx) ** 2 - ((p[:, 1] - y) / wy) ** 2)
EYE = 0.0315


def grin(p):
    """Height above the line of the mouth, which turns up at both ends."""
    return p[:, 1] + 0.0395 - 0.0085 * (p[:, 0] / 0.022) ** 2


def face():
    def shape(d, p):
        front = np.clip(d[:, 2], 0, 1) ** 0.5
        x, y = p[:, 0].copy(), p[:, 1].copy()
        # Round cheeks and a small chin.
        p[:, 0] *= 1 - 0.2 * smooth(-0.03, -0.1, y) + 0.015 * np.exp(-((y + 0.03) / 0.022) ** 2)
        p[:, 2] *= 1 - 0.06 * smooth(-0.03, -0.095, y)
        q = p.copy()
        z = np.zeros(len(p))
        for s in (-1, 1):
            z -= 0.0125 * bump(q, s * EYE, 0.004, 0.0165, 0.0105)
            z += 0.0045 * bump(q, s * EYE, 0.0215, 0.02, 0.006)
            z += 0.0075 * bump(q, s * 0.036, -0.0225, 0.0165, 0.013)
            z += 0.0055 * bump(q, s * 0.0085, -0.0165, 0.005, 0.0045)
            # The fold a wide smile makes.
            z -= 0.0028 * np.exp(-((q[:, 0] - s * (0.0275 + 0.25 * (-0.022 - q[:, 1]))) / 0.0032) ** 2) * smooth(-0.047, -0.035, q[:, 1]) * smooth(-0.012, -0.022, q[:, 1])
        z += 0.0125 * bump(q, 0, -0.0125, 0.0075, 0.0075) + 0.006 * bump(q, 0, 0.004, 0.006, 0.013)
        m, wide = grin(q), smooth(0.0225, 0.018, np.abs(q[:, 0]))
        z += wide * (0.0042 * np.exp(-((m - 0.0055) / 0.0028) ** 2) + 0.0052 * np.exp(-((m + 0.0085) / 0.0034) ** 2) - 0.006 * np.exp(-((m + 0.0005) / 0.003) ** 4))
        z += 0.0055 * bump(q, 0, -0.077, 0.014, 0.010)
        p[:, 2] += z * front
        return p
    p, faces, d = ball((0, 0, 0), (0.0735, 0.098, 0.085), shape, 260, 360)
    skin, warm = np.array(linear(0xd9a884)), np.array(linear(0xc67a64))
    c = np.tile(skin, (len(p), 1))
    front = (d[:, 2] > 0.2)[:, None]
    for s in (-1, 1):
        c += (warm - c) * 0.5 * (bump(p, s * 0.039, -0.022, 0.017, 0.013)[:, None] * front)
        brow = np.exp(-((p[:, 1] - 0.0255 + 14 * (np.abs(p[:, 0]) - 0.033) ** 2) / 0.0027) ** 2) * smooth(0.0145, 0.018, s * p[:, 0]) * smooth(0.049, 0.044, s * p[:, 0])
        c += (np.array(linear(0x3a2a20)) - c) * (0.85 * brow[:, None] * front)
    m, wide = grin(p), smooth(0.022, 0.0195, np.abs(p[:, 0]))
    lips = wide * smooth(0.0095, 0.0075, m) * smooth(-0.0135, -0.0115, m)
    c += (np.array(linear(0xa8584a)) - c) * (0.6 * lips[:, None] * front)
    # Upper teeth, two of them still coming in.
    open_ = wide * smooth(0.0036, 0.0026, m) * smooth(-0.005, -0.004, m)
    c += (np.array(linear(0x3a1512)) - c) * (open_[:, None] * front)
    x = p[:, 0]
    tooth = np.abs((x / 0.0068 + 0.5) % 1 - 0.5)
    teeth = open_ * smooth(-0.0034, -0.0024, m) * smooth(0.5, 0.46, tooth) * smooth(0.0185, 0.017, np.abs(x))
    c += (np.array(linear(0xe9e2d2)) - c) * (teeth[:, None] * front)
    add('face', p, faces, c, 0.5, 0.25)
    for s in (-1, 1):
        middle = np.array((s * EYE, 0.0035, 0.0625))
        q, f, e = ball(middle, (0.0128, 0.0128, 0.0128), rows=70, sides=90)
        away = np.hypot(e[:, 0], e[:, 1] - 0.03)
        white, iris = np.array(linear(0xe8e4da)), np.array(linear(0x2c1c14))
        tint = np.where((away < 0.57)[:, None] & (e[:, 2] > 0)[:, None], iris, white)
        tint = np.where((away < 0.23)[:, None] & (e[:, 2] > 0)[:, None], 0.004, tint)
        add('eye', q, f, tint, 0.12)
        # Lids, closer together than usual because of the smile.
        for upper, first, last in ((True, 0.46, 1.75), (False, -1.55, -0.34)):
            t, a = np.meshgrid(np.linspace(first, last, 18), np.linspace(-1.45, 1.45, 40), indexing='ij')
            open_at = np.cos(a) ** 0.8
            edge = (first if upper else last) * open_at
            lift = edge + (t - (first if upper else last)) * ((last if upper else first) - edge) / ((last if upper else first) - (first if upper else last))
            r = 0.0139
            lid = np.stack([middle[0] + r * 1.12 * np.sin(a) * np.cos(lift * 0.55), middle[1] + r * np.sin(lift), middle[2] + r * np.cos(lift) * np.cos(a) - 0.0003], -1).reshape(-1, 3)
            faces = [(i * 40 + k, i * 40 + k + 1, i * 40 + 41 + k, i * 40 + 40 + k) for i in range(17) for k in range(39)]
            dark = smooth(0.1, 0.0, np.abs(t - (first if upper else last))) * (0.95 if upper else 0.35)
            add('lid', lid, faces, (skin * 0.95 + (np.array(linear(0x1c1410)) - skin * 0.95) * dark.reshape(-1, 1)), 0.5, 0.2)
        ear, f, e = ball((s * 0.0765, -0.004, -0.006), (0.0075, 0.019, 0.0125), lambda d, p: p - np.array((s, 0, 0)) * (0.004 * np.exp(-(d[:, 1] ** 2 + d[:, 2] ** 2) / 0.25))[:, None], 40, 50)
        add('ear', ear, f, skin * 0.97, 0.5, 0.25)
    return skin


def hair():
    """A short bowl of hair, lock after lock from the crown."""
    rng = np.random.default_rng((SEED, 900))
    p, f, d = ball((0, 0.018, -0.008), (0.0795, 0.0875, 0.0865), rows=60, sides=80)
    keep = [q for q in f if all(p[i][1] > (0.045 if d[i][2] > 0.35 else -0.012 if d[i][2] > -0.1 else -0.055) for i in q)]
    add('cap', p, keep, linear(0x17110e), 0.5)
    points, faces, tints = [], [], []
    crown = np.array((0.012, 0.105, -0.03))
    for i in range(2600):
        a, spread = rng.uniform(0, 2 * np.pi), rng.uniform(0, 0.5)
        way = np.array((math.sin(a), 0, math.cos(a)))
        front = max(0.0, way[2])
        low = 0.043 + 0.009 * math.sin(a * 23 + rng.normal(0, 0.8)) if front > 0.62 else 0.0 - 0.055 * smooth(0.5, -0.7, way[2])
        low = float(low) + rng.normal(0, 0.004)
        line = []
        for t in np.linspace(spread * 0.6, 1, 9):
            # Down over the head from the crown to the edge.
            tilt = t * (math.acos(np.clip((low - 0.018) / 0.0885, -1, 1)) + 0.06)
            r = 1.0 + 0.045 * rng.random() + 0.03 * math.sin(t * 3)
            sway = a + 0.16 * math.sin(3 * t + i) * t
            line.append(np.array((0.082 * math.sin(tilt) * math.sin(sway) * r, 0.018 + 0.09 * math.cos(tilt) * r, -0.008 + 0.0895 * math.sin(tilt) * math.cos(sway) * r)) + (crown - np.array((0, 0.108, -0.008))) * (1 - t) ** 2 * 0.6)
        side = np.cross(way, (0, 1, 0))
        first, tone = len(points), np.array(linear(0x2a1e18)) * rng.uniform(0.6, 1.7)
        for j, q in enumerate(line):
            w = 0.0019 * (1 - (j / 8) ** 3) + 0.0002
            points += [q - side * w, q + side * w]
            tints += [tone, tone]
        faces += [(first + 2 * j, first + 2 * j + 1, first + 2 * j + 3, first + 2 * j + 2) for j in range(8)]
    add('hair', points, faces, np.array(tints), 0.35)


def shirt(skin):
    neck, f, d = ball((0, -0.1, -0.014), (0.029, 0.07, 0.032), rows=50, sides=60)
    add('neck', neck, f, skin * 0.93, 0.5, 0.25)
    def slope(d, p):
        s = np.abs(d[:, 0])
        p[:, 1] -= 0.02 * s ** 2
        p[:, 2] += 0.0025 * np.sin(p[:, 0] * 90 + p[:, 1] * 60) * (d[:, 1] < 0.7)
        return p
    p, f, d = ball((0, -0.292, -0.02), (0.162, 0.172, 0.08), slope)
    # A plain T-shirt with a wide band across.
    band = smooth(0.024, 0.021, np.abs(p[:, 1] + 0.232 + 0.15 * p[:, 0] ** 2 * 6))
    c = np.array(linear(0xc99a45)) + (np.array(linear(0xe6dcc2)) - np.array(linear(0xc99a45))) * band[:, None]
    add('shirt', p, f, c, 0.9)
    t, a = np.meshgrid(np.arange(14) * 2 * np.pi / 14, np.arange(60) * 2 * np.pi / 60, indexing='ij')
    ring = np.stack([(0.043 + 0.006 * np.cos(t)) * np.sin(a), -0.1315 + 0.008 * np.sin(t) - 0.012 * np.cos(a), -0.016 + (0.044 + 0.006 * np.cos(t)) * np.cos(a)], -1).reshape(-1, 3)
    add('collar', ring, [(i * 60 + k, i * 60 + (k + 1) % 60, (i + 1) % 14 * 60 + (k + 1) % 60, (i + 1) % 14 * 60 + k) for i in range(14) for k in range(60)], linear(0x2f4f4c), 0.9)
    for s in (-1, 1):
        arm, f, _ = ball((s * 0.146, -0.35, -0.02), (0.046, 0.16, 0.055), rows=50, sides=60)
        add('sleeve', arm, f, linear(0xc99a45), 0.9)


def place_behind():
    """The awnings and pillars of the entrance, out of focus."""
    def block(x, y, z, w, h, d, colour):
        x, y, w, h = x * 0.55, y * 0.55, w * 0.55, h * 0.55
        corners = [(x + a * w / 2, y + b * h / 2, z + c * d / 2) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
        add('block', corners, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], linear(colour), 0.9, bend=False)
    for i, colour in enumerate((0x985a4d, 0xb39a5c, 0x58806a, 0x985a4d)):
        x = -1.9 + i * 1.25
        a = np.linspace(0, np.pi, 24)
        rim = [(0.55 * (x + 0.62 * math.cos(t)), 0.55 * (0.72 + 0.42 * math.sin(t)), z) for z in (-3.0, -4.2) for t in a]
        add('awning', rim, [(k, k + 1, k + 25, k + 24) for k in range(23)] + [tuple(range(24))], linear(colour), 0.9, bend=False)
        block(x, 0.66, -3.0, 1.25, 0.14, 0.05, 0xe4d9ba)
    for x in (-1.25, 0.62, 1.9):
        block(x, -0.4, -3.4, 0.3, 2.2, 0.6, 0x8a4a3c)
    block(0, -0.6, -4.6, 9, 2, 0.1, 0x7f938c)
    block(0, -1.4, -2.5, 12, 0.05, 9, 0xa79f90)
    for k in range(9):
        block(-0.95 + 0.17 * k, -0.35, -3.5, 0.02, 1.7, 0.02, 0x39464c)


def photograph(path):
    scene = bpy.context.scene
    eye = bpy.data.objects.new('eye', bpy.data.cameras.new('eye'))
    # From a grown-up's height, looking down a little.
    eye.location = (0.03, -1.16, 0.075)
    eye.rotation_euler = (Vector((0.0, 0, -0.045)) - eye.location).to_track_quat('-Z', 'Y').to_euler()
    eye.data.lens, eye.data.sensor_fit = 74, 'VERTICAL'
    eye.data.dof.use_dof, eye.data.dof.focus_distance, eye.data.dof.aperture_fstop = True, 1.09, 3.2
    scene.collection.objects.link(eye)
    for kind, turn, power, size in (('SUN', (0.75, 0.25, 0.65), 2.6, 0.06), ('SUN', (1.1, 0, -0.9), 0.7, 0.5)):
        lamp = bpy.data.objects.new('lamp', bpy.data.lights.new('lamp', kind))
        lamp.rotation_euler, lamp.data.energy, lamp.data.angle = turn, power, size
        scene.collection.objects.link(lamp)
    scene.world = bpy.data.worlds.new('sky')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.62, 0.68, 0.75, 1)
    scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.8
    scene.camera, scene.render.engine = eye, 'CYCLES'
    scene.cycles.samples, scene.cycles.seed, scene.cycles.use_denoising = 48, 1, False
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x, scene.render.resolution_y = WIDE * 2, HIGH * 2
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def copied(path):
    """Grey, with all the light and dark ends gone, then printed in dots."""
    photo = bpy.data.images.load(str(path))
    pixels = np.array(photo.pixels[:]).reshape(HIGH * 2, WIDE * 2, 4)[..., :3]
    grey = (pixels @ (0.35, 0.55, 0.1)).reshape(HIGH, 2, WIDE, 2).mean((1, 3))
    rng = np.random.default_rng((SEED, 901))
    dirt = clouds(rng, 512, 6)[:HIGH, :WIDE]
    grey = np.clip((grey - 0.13) / 0.76, 0, 1) ** 1.05
    grey = 0.08 + 0.84 * smooth(-0.08, 1.05, grey) + 0.05 * (dirt - 0.5) + rng.normal(0, 0.035, grey.shape)
    y, x = np.mgrid[:HIGH, :WIDE]
    # Dots at forty five degrees, a little over four across.
    a, b = (x + y) * math.pi / 4.4, (x - y) * math.pi / 4.4
    dot = 0.5 + 0.25 * (np.cos(a) + np.cos(b))
    ink = smooth(-0.2, 0.2, grey - 0.1 - 0.8 * dot)
    out = 0.13 + 0.66 * (0.52 * ink + 0.48 * grey)
    # A line down it from a scratch on the glass.
    out[:, 171] = out[:, 171] * 0.5 + 0.4
    out = np.clip(out, 0, 1)[..., None] * np.array((1.02, 1.0, 0.93))
    made = bpy.data.images.new('portrait', WIDE, HIGH)
    made.pixels.foreach_set(np.concatenate([np.clip(out, 0, 1), np.ones((HIGH, WIDE, 1))], 2).astype(np.float32).ravel())
    made.file_format = 'JPEG'
    made.save(filepath=str(OUT / 'portrait.jpg'), quality=88)
    print('MODEL portrait.jpg', (OUT / 'portrait.jpg').stat().st_size, 'bytes')


start()
with tempfile.TemporaryDirectory() as folder:
    path = Path(sys.argv[-1]) if '--look' in sys.argv else Path(folder) / 'photo.png'
    tone = face()
    hair()
    shirt(tone)
    place_behind()
    photograph(path)
    copied(path)
