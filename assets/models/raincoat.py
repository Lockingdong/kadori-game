# A child's raincoat thrown over the saddle of one of the horses. It lies open and
# flat on its front with the pole in its armpit, one sleeve round the pole and the
# other down the horse's side, the hood fallen face down on the neck. Coming round
# from behind a horse's head it is a hump with a bowed head for a moment. From the
# side there is nobody in it. It is cut flat and falls the way stiff old plastic
# does. Used by carousel.py. To try it on the horse that is already in the game,
# from the project root:
#   blender --background --factory-startup --python assets/models/raincoat.py -- --look <png>
import math
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from common import OUT, pictured, smooth, start  # noqa: E402
from kit import Parts, bake, field3, occlude  # noqa: E402
from wear import GRIME, blend, paint  # noqa: E402

# The saddle is 1.25 above the horse's origin, and the pole goes through at 0, 0.
POLE = 0.036
CELL = 0.014
FRAMES = 70
# Old and stiff.
BEND, STRETCH, MASS = 0.5, 18, 0.35
# The hood is sewn from several pieces and keeps more of its shape.
STIFF, SLEEVE = 40, 0.06
TRIANGLES = 3600
# The middle of the back, across the horse. Positive is towards whoever pushes.
SPINE = 0.05
# How far the hood still stands up.
DOME = 0.17
# Its middle, and how long and wide it is.
HOOD, LONG, WIDE = (0.28, 0.12), 0.19, 0.19
# Where the cuff on this side is thrown, clear of the stirrup.
CUFF = (0.28, 0.7)
# Half the width across the hem and under the arms, and where the hem is.
HEM, CHEST, END = 0.48, 0.38, -0.7
# From the hem to the peak of the hood, just clear of the horse.
ABOVE = ([-.7, -.42, -.3, -.15, .08, .3, .42, .55], [1.36, 1.42, 1.5, 1.42, 1.43, 1.5, 1.64, 1.8])


def strip(x, z, a, b, wide, end):
    """Whether places are on a sleeve from a to b."""
    a, b = np.array(a), np.array(b)
    along = (b - a) / np.linalg.norm(b - a)
    t = ((x - a[0]) * along[0] + (z - a[1]) * along[1]) / np.linalg.norm(b - a)
    off = np.abs((x - a[0]) * -along[1] + (z - a[1]) * along[0])
    return (t > 0) & (t < 1) & (off < wide + (end - wide) * t)


def cut():
    """The coat undone and spread out over the horse, in game directions, and
    where the snaps down its front edge are."""
    x, z = np.meshgrid(np.arange(-0.8, 0.55, CELL), np.arange(-0.6, 0.85, CELL), indexing='ij')
    side = z - SPINE
    back = (x > END + 0.03 * np.sin(5 * z + 1)) & (x < -0.05) & (np.abs(side) < np.interp(x, [END, -.05], [HEM, CHEST]))
    yoke = (x > -0.07) & (x < 0.11) & (z > POLE + 0.014) & (z < 0.29)
    out = ((x - HOOD[0]) / LONG) ** 2 + ((z - HOOD[1]) / WIDE) ** 2
    hood = out < 1
    collar = (x > 0.08) & (x < 0.2) & (np.abs(z - 0.13) < 0.085)
    keep = back | yoke | hood | collar | strip(x, z, (0.06, 0.22), CUFF, 0.09, 0.08) | strip(x, z, (0.12, 0.12), (0.13, -0.42), 0.07, 0.06)
    # The pole, and what is torn.
    keep &= ~((np.abs(x) < POLE + 0.014) & (z < POLE + 0.014))
    for a, b, wide, long in ((-0.5, -0.16, .03, .05), (END, 0.2, .03, .08), (-0.33, 0.27, .02, .028)):
        keep &= ((x - a) / long) ** 2 + ((z - b) / wide) ** 2 > 1
    round_ = np.clip(1 - out, 0, 1)
    flat = np.stack([x, np.zeros_like(x), z], -1)
    y = np.interp(x, *ABOVE) + DOME * np.sqrt(round_) + 0.006 * field3(399, flat.reshape(-1, 3), 9, 2).reshape(x.shape)
    number = np.cumsum(keep.ravel()).reshape(keep.shape) - 1
    whole = keep[:-1, :-1] & keep[1:, :-1] & keep[1:, 1:] & keep[:-1, 1:]
    faces = [(number[i, k], number[i, k + 1], number[i + 1, k + 1], number[i + 1, k]) for i, k in zip(*np.nonzero(whole))]
    used = sorted({n for f in faces for n in f})
    left = {n: i for i, n in enumerate(used)}
    points = np.stack([x[keep], y[keep], z[keep]], -1)[used]
    points, faces = sewn(points, [tuple(left[n] for n in f) for f in faces])
    snaps = [int(np.hypot(points[:, 0] - a, points[:, 2] - (SPINE + np.interp(a, [END, -.05], [HEM, CHEST]) - 0.045)).argmin()) for a in (-.62, -.49, -.36, -.23, -.1)]
    return points, faces, snaps


def sewn(points, faces):
    """Edges as they were sewn, not along the squares it was cut out of."""
    times = {}
    for f in faces:
        for a, b in zip(f, (*f[1:], f[0])):
            times[min(a, b), max(a, b)] = times.get((min(a, b), max(a, b)), 0) + 1
    beside = {}
    for (a, b), n in times.items():
        if n == 1:
            beside.setdefault(a, []).append(b)
            beside.setdefault(b, []).append(a)
    for _ in range(8):
        moved = {i: 0.4 * points[i] + 0.6 * points[near].mean(0) for i, near in beside.items()}
        for i, p in moved.items():
            points[i] = p
    return points, faces


def fall(points, faces, snaps, horse):
    """How it lies on the horse, in fewer faces, and where its snaps end up."""
    mesh = bpy.data.meshes.new('coat')
    mesh.from_pydata([(x, -z, y) for x, y, z in points], [], faces)
    mesh.validate()
    coat = bpy.data.objects.new('coat', mesh)
    bpy.context.collection.objects.link(coat)
    bpy.ops.mesh.primitive_cylinder_add(radius=POLE, depth=4, location=(0, 0, 2), vertices=16)
    pole = bpy.context.object
    for thing in (horse, pole):
        thing.modifiers.new('hit', 'COLLISION')
        thing.collision.thickness_outer = 0.008
        thing.collision.cloth_friction = 60
    cloth = coat.modifiers.new('cloth', 'CLOTH')
    s = cloth.settings
    s.quality, s.mass, s.air_damping = 10, MASS, 4
    s.tension_stiffness = s.compression_stiffness = STRETCH
    s.shear_stiffness, s.bending_stiffness = STRETCH / 2, BEND
    firm = coat.vertex_groups.new(name='firm')
    for i, (x, _, z) in enumerate(points):
        out = math.hypot((x - HOOD[0]) / LONG, (z - HOOD[1]) / WIDE)
        firm.add([i], max(float(smooth(1.15, 0.9, out)), SLEEVE * (x > -0.03 and z > 0.3)), 'REPLACE')
    s.vertex_group_bending, s.bending_stiffness_max = 'firm', STIFF
    c = cloth.collision_settings
    c.collision_quality, c.distance_min = 4, 0.006
    c.use_self_collision, c.self_distance_min = True, 0.005
    cloth.point_cache.frame_end = 200
    scene = bpy.context.scene
    for frame in range(1, FRAMES + 1):
        scene.frame_set(frame)
    # As it lies now, in fewer faces.
    done = coat.evaluated_get(bpy.context.evaluated_depsgraph_get())
    at, faces = [tuple(v.co) for v in done.data.vertices], [tuple(f.vertices) for f in done.data.polygons]
    turn = lambda v: np.array((v.x, v.z, -v.y))
    snaps = [(turn(done.data.vertices[i].co), turn(done.data.vertices[i].normal)) for i in snaps]
    coat.modifiers.clear()
    still = bpy.data.meshes.new('still')
    still.from_pydata(at, [], faces)
    coat.data = still
    even = coat.modifiers.new('even', 'SMOOTH')
    even.factor, even.iterations = 0.5, 2
    thin = coat.modifiers.new('thin', 'DECIMATE')
    thin.ratio = min(1, TRIANGLES / sum(len(f) - 2 for f in faces))
    made = bpy.data.meshes.new_from_object(coat.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    at = [(v.co.x, v.co.z, -v.co.y) for v in made.vertices]
    faces = [tuple(f.vertices) for f in made.polygons]
    for thing in (coat, pole):
        bpy.data.objects.remove(thing)
    horse.modifiers.remove(horse.modifiers['hit'])
    scene.frame_set(1)
    return at, faces, snaps


def snap(at, out):
    """A press stud, a little proud of the cloth."""
    across = np.cross(out, (0, 0, 1) if abs(out[2]) < 0.9 else (1, 0, 0))
    across /= np.linalg.norm(across)
    up = np.cross(out, across)
    ring = lambda r, h: [at + out * h + r * (across * math.cos(t) + up * math.sin(t)) for t in np.arange(8) * math.pi / 4]
    points = [*ring(0.017, 0), *ring(0.014, 0.008), at + out * 0.009]
    return points, [(i, (i + 1) % 8, 8 + (i + 1) % 8, 8 + i) for i in range(8)] + [(8 + i, 8 + (i + 1) % 8, 16) for i in range(8)]


def coat_paint(p, n, kind):
    """A school raincoat's yellow. Bleached where the sun got at it, mouldy where it is folded."""
    x, y, z = p.T
    broad, middle, fine = field3(400, p, 3), field3(401, p, 12), field3(402, p, 60, 2)
    colour = np.broadcast_to(paint(0x977a2c), p.shape) * (1 + 0.05 * middle)[..., None]
    colour = blend(colour, paint(0x9c8b4f), 0.4 * smooth(0.1, 1.1, n[:, 1] + 0.3 * broad))
    colour = blend(colour, paint(0x4c431f), 0.4 * smooth(0.7, 1.9, broad + 0.5 * middle))
    streak = field3(403, p, (20, 1.2, 20), 3)
    colour = blend(colour, GRIME, 0.6 * smooth(0.2, 1.7, streak) + 0.3 * smooth(1.2, 0.8, y))
    # Black spots, in the folds more than elsewhere.
    colour = blend(colour, paint(0x24251e), 0.6 * smooth(2.2, 2.6, fine + 0.6 * broad))
    crack = np.abs(field3(404, p, 14, 3))
    colour = blend(colour, paint(0xb5a56c), 0.3 * smooth(0.05, 0.01, crack) * (middle > 0))
    colour = blend(colour, paint(0x77746a), 1.0 * (kind == 1))
    return np.clip(colour, 0, 1), -0.0006 * smooth(0.05, 0.0, crack) + 0.0003 * fine


def raincoat(horse, folder):
    at, faces, snaps = fall(*cut(), horse)
    parts = Parts()
    parts.add(at, faces, 0)
    for place, out in snaps:
        parts.add(*snap(place, out), 1)
    made = parts.build('coat', 70)
    print('COAT', len(at), len(faces), np.array(at).min(0), np.array(at).max(0))
    occlude(made, 0.4, 0.3)
    colour, height, metres = bake(made, coat_paint, 512)
    made.data.materials.append(pictured('coat', colour, height, metres, metres, folder, 74))
    return made


if __name__ == '__main__':
    start()
    bpy.ops.import_scene.gltf(filepath=str(OUT / 'carousel.glb'))
    for thing in list(bpy.data.objects):
        if thing.name != 'horse':
            bpy.data.objects.remove(thing)
    with tempfile.TemporaryDirectory() as folder:
        raincoat(bpy.data.objects['horse'], folder)
        if '--look' in sys.argv:
            from look import look
            to = (-0.05, 0, 1.5)
            for name, eye in {'side': (0.3, -3.2, 1.6), 'behind': (-2.6, 1.6, 1.5), 'front': (2.2, -2.2, 1.0)}.items():
                look(sys.argv[-1].replace('.png', f'-{name}.png'), eye=eye, to=to)
