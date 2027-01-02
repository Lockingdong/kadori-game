# The paper children of the haunted house: pasted paper over split bamboo, as
# high as a child, and open at the back. They stand on the ground facing south.
# Our own design, after no temple or shop in particular. There is nothing to read
# on them, not even in the old newspaper they are lined with. From the project root:
#   blender --background --factory-startup --python assets/models/paperfolk.py
# writes paperfolk.glb in pieces that crowd.ts puts together: `frame` of cane on
# its stand, `robe` and `jacket` pasted over it, and, hanging from the neck at
# 0.92 m so that no two need hold it alike, `face`, the `cage` inside it, and the
# hair: one `knot` for a boy, two `buns` for a girl. Everything lies on the same
# places of three pictures: a boy (`frame`), a girl (`buns`) and one that nobody
# has painted yet (`cage`). With `-- --look <folder>` it only draws them into
# that folder. The shell ends where `shell` in crowd.ts says.
import math
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402
from common import export, picture, pictured, smooth, start  # noqa: E402
from kit import Parts, bake, cushion, field3, loft, occlude, tube  # noqa: E402
from wear import GRIME, STAIN, blend, flower, paint  # noqa: E402

FACE, ROBE, JACKET, LINING, BAMBOO, WOOD, BOOT, HAIR, RIBBON, SLEEVE, HAND, STRIP, NECK = range(13)
# What is exported by itself. Added to the number of every part, this many times.
PIECES, APART, NECK_AT = ('frame', 'robe', 'jacket', 'face', 'cage', 'knot', 'buns'), 20, 0.92
SHELL = math.radians(95)
rng = np.random.default_rng(79)


def slab(parts, at, rows, columns, kind, thick=0.005, ragged=0.05, gone=()):
    """A sheet bent round the front: `at(angle, row)` gives the outside and the
    way out. Its two upright edges are torn, and so are the holes where the
    squares named in `gone` (row, column) are missing."""
    left, right = (SHELL + ragged * rng.uniform(-1, 0.6, rows) for _ in range(2))
    frayed = {(j + b, i + a) for j, i in gone for a in (0, 1) for b in (0, 1)}
    outer, inner = [], []
    for j in range(rows):
        for i in range(columns):
            t, up = i / (columns - 1), j / (rows - 1)
            if (j, i) in frayed:
                t += rng.uniform(-0.35, 0.35) / (columns - 1) * (0 < i < columns - 1)
                up += rng.uniform(-0.3, 0.3) / (rows - 1) * (0 < j < rows - 1)
            p, out = at(-left[j] + (left[j] + right[j]) * t, up)
            outer.append(tuple(p))
            inner.append(tuple(np.array(p) - thick * np.array(out)))
    n, faces, lining = rows * columns, [], []
    kept = {(j, i) for j in range(rows - 1) for i in range(columns - 1)} - set(gone)
    for j, i in sorted(kept):
        a, b = j * columns + i, (j + 1) * columns + i
        faces.append((a, a + 1, b + 1, b))
        lining.append((n + a, n + b, n + b + 1, n + a + 1))
        for beside, p, q in (((j - 1, i), a, a + 1), ((j, i + 1), a + 1, b + 1), ((j + 1, i), b + 1, b), ((j, i - 1), b, a)):
            if beside not in kept:
                lining.append((p, n + p, n + q, q))
    first = len(parts.points)
    parts.add(outer + inner, faces, kind)
    parts.faces += [tuple(first + i for i in f) for f in lining]
    parts.kinds += [LINING] * len(lining)


def hoop(points, r, sides=4):
    """A closed ring of cane through the points."""
    path, count = np.array(points, float), len(points)
    verts, faces = [], []
    middle = path.mean(0)
    for i in range(count):
        along = path[(i + 1) % count] - path[i - 1]
        along /= np.linalg.norm(along)
        out = path[i] - middle
        out -= along * out.dot(along)
        out /= np.linalg.norm(out)
        other = np.cross(along, out)
        for t in (np.arange(sides) + 0.5) * 2 * math.pi / sides:
            # Split cane is flat.
            verts.append(path[i] + out * r * 0.6 * math.cos(t) + other * r * 1.3 * math.sin(t))
    for i in range(count):
        for k in range(sides):
            a, b, c, d = i * sides + k, i * sides + (k + 1) % sides, (i + 1) % count * sides + (k + 1) % sides, (i + 1) % count * sides + k
            faces.append((a, b, c, d))
    return verts, faces


# Half the width and depth of what it wears, from the hem up.
ROBE_AT = ((0.125, 0.205, 0.145), (0.24, 0.192, 0.137), (0.4, 0.172, 0.125), (0.6, 0.15, 0.108))
JACKET_AT = ((0.47, 0.196, 0.15), (0.56, 0.18, 0.138), (0.68, 0.166, 0.124), (0.79, 0.164, 0.114), (0.845, 0.146, 0.096), (0.88, 0.1, 0.076), (0.905, 0.062, 0.06))
HEAD = np.array((0.0, 1.06, 0.01))
SIZE = np.array((0.138, 0.158, 0.13))


def around(a, y, table, fold=0.0):
    ys, wide, deep = zip(*table)
    w, d = np.interp(y, ys, wide), np.interp(y, ys, deep)
    # Pressed flat in pleats, deeper towards the hem.
    r = 1 + fold * (0.6 * math.sin(9 * a + 1) + 0.4 * math.sin(15 * a + 2.2))
    s, c = math.sin(a), math.cos(a)
    out = np.array((s / w, 0, c / d))
    return np.array((w * r * s, y, d * r * c)), out / np.linalg.norm(out)


def face_at(a, t):
    """The head, from under the chin to over the crown."""
    up = 0.1 + (math.pi - 0.1) * (t * 0.985)
    d = np.array((math.sin(up) * math.sin(a), -math.cos(up), math.sin(up) * math.cos(a)))
    x, y, z = d * SIZE
    front = max(0.0, d[2])
    # Plump cheeks, a small chin, a flat brow and hardly any nose.
    x *= 1 + 0.07 * math.exp(-((y + 0.045) / 0.05) ** 2) - 0.1 * float(smooth(-0.09, -0.16, y))
    bump = lambda cx, cy, wx, wy: math.exp(-((x - cx) / wx) ** 2 - ((y - cy) / wy) ** 2) * (front > 0)
    z -= 0.012 * front * math.exp(-((y - 0.03) / 0.06) ** 2)
    z += 0.016 * bump(0, -0.012, 0.014, 0.018) + 0.008 * (bump(0.06, -0.04, 0.035, 0.03) + bump(-0.06, -0.04, 0.035, 0.03)) + 0.006 * bump(0, -0.062, 0.022, 0.012)
    return HEAD + (x, y, z), d


def enlarge(made, kind, times):
    """Gives one part more of the picture than its size asks for."""
    import bpy
    mesh = made.data
    layer, kinds = mesh.uv_layers.active.data, mesh.attributes['kind'].data
    for face in mesh.polygons:
        if kinds[face.index].value == kind:
            for i in face.loop_indices:
                layer[i].uv = layer[i].uv * times
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(margin=0.004, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')


def belongs(parts, first, piece):
    parts.kinds[first:] = [kind + APART * PIECES.index(piece) for kind in parts.kinds[first:]]
    return len(parts.kinds)


def child():
    parts = Parts()
    parts.add(*cushion(0, 0.049, 0, 0.42, 0.022, 0.32, 0.005, 1), WOOD)
    for side in (-1, 1):
        parts.add(*cushion(side * 0.15, 0.019, 0, 0.045, 0.038, 0.32, 0.005, 1), WOOD)
    first = len(parts.kinds)
    for side in (-1, 1):
        sole = [[(side * 0.075 + w * math.cos(t), y, z0 + d * math.sin(t)) for t in np.arange(12) * math.pi / 6] for y, w, d, z0 in ((0.058, 0.044, 0.078, 0.065), (0.08, 0.046, 0.08, 0.065), (0.105, 0.04, 0.066, 0.055), (0.16, 0.034, 0.04, 0.03))]
        parts.add(*loft(sole), BOOT)
    columns = 19
    slab(parts, lambda a, t: around(a, 0.125 + 0.475 * t + 0.012 * (t == 0) * math.sin(11 * a) * math.sin(4 * a), ROBE_AT, 0.05 * (1 - t) + 0.015), 7, columns, ROBE,
         gone=((0, 4), (0, 5), (1, 5), (0, 13), (2, 15), (3, 15), (0, 17), (1, 17)))
    first = belongs(parts, first, 'robe')
    rows = np.array((0.47, 0.5, 0.56, 0.63, 0.71, 0.79, 0.845, 0.88, 0.905))
    slab(parts, lambda a, t: around(a, float(np.interp(t * 8, range(9), rows)), JACKET_AT, 0.025 * (1 - t)), 9, columns, JACKET, ragged=0.1,
         gone=((0, 2), (1, 2), (4, 15), (0, 16), (0, 17)))
    parts.add(*loft([[(r * math.cos(t), y, 0.002 + r * math.sin(t)) for t in np.arange(12) * math.pi / 6] for y, r in ((0.87, 0.046), (0.9, 0.044), (0.945, 0.046))]), NECK)
    first = belongs(parts, first, 'jacket')
    slab(parts, face_at, 15, 21, FACE, 0.004, 0.06)
    for side in (-1, 1):
        ear = [[(side * (0.137 + o), 1.045 + 0.03 * s * math.sin(t), -0.004 + 0.018 * s * math.cos(t)) for t in np.arange(8) * math.pi / 4] for o, s in ((-0.004, 0.9), (0.003, 1), (0.007, 0.7))]
        parts.add(*loft(ear), FACE)
    first = belongs(parts, first, 'face')
    # Hair tied up in one knot, with a twist of red paper round it.
    def tuft(x, z, lean, *rolls):
        for r, y, h, kind in rolls:
            rings = [[(x + r * math.cos(u) * math.cos(b) + lean * (y + math.sin(u) * h - 1.2), y + math.sin(u) * h, z + r * math.cos(u) * math.sin(b)) for b in np.arange(12) * math.pi / 6] for u in np.linspace(-1.35, 1.35, 6)]
            parts.add(*loft(rings), kind)
    tuft(0, -0.004, 0, (0.026, 1.21, 0.012, RIBBON), (0.034, 1.226, 0.024, HAIR))
    first = belongs(parts, first, 'knot')
    # Or in two, with the ends of the paper hanging down beside the ears.
    for side in (-1, 1):
        tuft(side * 0.09, -0.008, side * 0.5, (0.03, 1.176, 0.014, RIBBON), (0.043, 1.2, 0.034, HAIR))
        for dz, long in ((0.014, 0.11), (-0.016, 0.085)):
            tail = []
            for t in np.linspace(0, 1, 4):
                x, y, z = side * (0.117 + 0.035 * math.sin(2.2 * t)), 1.176 - long * t, dz - 0.008 + 0.006 * math.sin(5 * t)
                tail.append([(x, y, z - 0.008), (x + 0.002, y, z - 0.008), (x + 0.002, y - 0.002, z + 0.008), (x, y - 0.002, z + 0.008)])
            parts.add(*loft(tail), RIBBON)
    belongs(parts, first, 'buns')
    first = len(parts.kinds)
    for side in (-1, 1):
        # Sleeves rolled out of one sheet, and hands cut out flat.
        parts.add(*tube([(side * x, y, z, r, r * 0.9) for x, y, z, r in ((0.088, 0.846, 0.0, 0.022), (0.128, 0.832, 0.002, 0.038), (0.168, 0.775, 0.008, 0.046), (0.208, 0.66, 0.03, 0.053), (0.226, 0.56, 0.056, 0.064), (0.231, 0.52, 0.067, 0.069))], 12), SLEEVE)
        outline = [(-0.02, 0), (-0.024, -0.035), (-0.037, -0.05), (-0.035, -0.066), (-0.022, -0.06), (-0.02, -0.1), (-0.012, -0.112), (0.0, -0.118), (0.012, -0.113), (0.022, -0.1), (0.024, -0.05), (0.02, 0)]
        parts.add(*loft([[(side * (0.232 - 0.9 * u), 0.535 + v, 0.07 - 0.1 * v + 0.45 * u + o) for u, v in outline] for o in (-0.003, 0.003)]), HAND)
    belongs(parts, first, 'jacket')
    # The frame. Its hoops run all the way round, where the paper does not.
    for y, table in ((0.15, ROBE_AT), (0.33, ROBE_AT), (0.51, JACKET_AT), (0.67, JACKET_AT), (0.82, JACKET_AT)):
        ring = []
        for a in np.arange(14) * 2 * math.pi / 14:
            p, out = around(a, y, table)
            ring.append(p - out * (0.03 if y == 0.51 else 0.013) + (0, 0.008 * math.sin(2 * a + y * 20), 0))
        parts.add(*hoop(ring, 0.0052), BAMBOO)
    for a in np.radians((-152, -97, -48, 0, 48, 97, 152)):
        line = []
        for y in (0.06, 0.15, 0.33, 0.51, 0.67, 0.82, 0.89):
            p, out = around(a, max(y, 0.125), ROBE_AT if y < 0.5 else JACKET_AT)
            p = p - out * (0.036 if y == 0.51 else 0.021)
            line.append((p[0], y, p[2], 0.0045, 0.0045))
        parts.add(*tube(line, 4), BAMBOO)
    parts.add(*tube([(0, 0.05, -0.02, 0.011, 0.011), (0.004, 0.5, -0.022, 0.011, 0.011), (0, 0.93, -0.014, 0.01, 0.01)], 7), BAMBOO)
    first = len(parts.kinds)
    parts.add(*tube([(0, 0.925, -0.014, 0.01, 0.01), (0, 1.19, -0.006, 0.008, 0.008)], 7), BAMBOO)
    for turn in (0, 1, 2):
        ring = []
        for a in np.arange(12) * 2 * math.pi / 12:
            s, c = math.sin(a), math.cos(a)
            d = ((s, 0, c), (s, c, 0), (0, c, s))[turn]
            ring.append(HEAD + np.array(d) * (SIZE - 0.014) + (0, 0, -0.006))
        parts.add(*hoop(ring, 0.0045), BAMBOO)
    belongs(parts, first, 'cage')
    # Strips that came unstuck and hang off the torn edges.
    for a, y, long, kind in ((1.6, 0.74, 0.13, 0), (-1.62, 0.44, 0.16, 1), (1.63, 0.35, 0.1, 1), (-0.72, 0.235, 0.07, 1), (0.95, 0.42, 0.09, 1), (-1.58, 0.66, 0.1, 0)):
        p = around(a, y, (JACKET_AT, ROBE_AT)[kind])[0]
        sections = []
        for k in range(5):
            t = k / 4
            wide, back = 0.022 * (1 - 0.6 * t), 0.006 + long * 0.6 * math.sin(1.4 * t)
            x, yy = p[0] * (1 - 0.14 * t), p[1] - long * t ** 1.3
            sections.append([(x, yy + wide, p[2] - back), (x + 0.0025, yy + wide, p[2] - back), (x + 0.0025, yy - wide, p[2] - back), (x, yy - wide, p[2] - back)])
        first = len(parts.kinds)
        parts.add(*loft(sections), STRIP)
        belongs(parts, first, ('jacket', 'robe')[kind])
    made = parts.build('child', 62, outward=True)
    enlarge(made, FACE + APART * PIECES.index('face'), 2.1)
    occlude(made, 0.3, 0.3)
    return made


def painter(p, n, kind, who='boy'):
    x, y, z = p.T
    kind, girl, bare = kind % APART, who == 'girl', who == 'bare'
    at = lambda k: kind == k
    c, h = np.zeros(p.shape), np.zeros(len(p))
    broad, middle, fine = field3(700, p, 5, 3), field3(701, p, 18, 3), field3(702, p, 70, 2)
    a = np.arctan2(x, z)
    line = lambda d, w: smooth(w, w * 0.35, np.abs(d))

    # Cream paper, the face painted on by hand and bleached by the years.
    face = np.broadcast_to(paint(0xcdbf9f), p.shape) * (1 + 0.03 * middle)[..., None]
    fx, fy, front = np.abs(x), y - HEAD[1], smooth(0.0, 0.03, z)
    cheek = np.hypot((fx - 0.066) / 1.05, fy + 0.042)
    face = blend(face, paint(0xb0574b), 0.72 * smooth(0.03, 0.02, cheek) * front * (0.85 + 0.15 * middle))
    lip = np.minimum(np.hypot((fx - 0.006) / 1.1, fy + 0.0665) - 0.0062, np.hypot(x / 1.5, fy + 0.0715) - 0.0058)
    face = blend(face, paint(0x8a3b32), 0.82 * smooth(0.002, -0.001, lip) * front)
    face = blend(face, paint(0x4e2420), 0.7 * line(fy + 0.0685 - 0.2 * fx ** 1.2, 0.0016) * (fx < 0.012) * front)
    # Long eyes with nothing in them. Nobody may dot them.
    ex, lid = (fx - 0.052) / 0.031, fy - 0.02 - 0.1 * (fx - 0.052)
    upper, lower = 0.0145 * np.sqrt(np.clip(1 - ex ** 2, 0, 1)), -0.0095 * np.sqrt(np.clip(1 - ex ** 2, 0, 1))
    within = (np.abs(ex) < 1) * front
    face = blend(face, paint(0xece6d6), within * smooth(upper + 0.001, upper - 0.001, lid) * smooth(lower - 0.001, lower + 0.001, lid))
    face = blend(face, paint(0x1f1a18), 0.95 * (np.abs(ex) < 0.99) * front * line(lid - upper, 0.003))
    face = blend(face, paint(0x3c302a), 0.6 * (np.abs(ex) < 0.97) * front * line(lid - lower, 0.0013))
    brow = fy - 0.06 + 6 * (fx - 0.05) ** 2
    face = blend(face, paint(0x231d1a), 0.85 * front * line(brow, 0.0062 * np.clip(1.25 - np.abs(fx - 0.046) / 0.032, 0, 1) + 1e-5) * (np.abs(fx - 0.048) < 0.034))
    face = blend(face, paint(0x6d4a3c), 0.5 * front * line(np.hypot(fx - 0.007, fy + 0.026) - 0.002, 0.0016))
    # Ink for hair, with a parted fringe, worn thin in places.
    hairline = 0.1 + 0.004 * smooth(0.0, 0.03, fx) - 0.03 * smooth(0.05, 0.11, fx) - 0.13 * smooth(1.2, 1.38, np.abs(a))
    if girl:
        # Cut straight across, and long in front of the ears.
        hairline = np.where(np.abs(a) < 1.02, 0.078 - 0.002 * np.cos(fx * 90), -0.03 - 0.1 * smooth(1.2, 1.38, np.abs(a)))
    ink = smooth(-0.002, 0.002, fy - hairline - 0.0012 * fine) * (fx < 0.138)
    face = blend(face, paint(0x26221f) * (1 + 0.12 * fine)[..., None], ink * (0.94 - 0.14 * smooth(0.8, 2, middle)))
    if bare:
        # Pasted over in strips, and then nobody came back to paint it.
        over = np.abs((fy * 9 + 0.7 * a + 0.4 * broad) % 1 - 0.5)
        face = blend(np.broadcast_to(paint(0xbfb191), p.shape) * (1 + 0.05 * middle)[..., None], paint(0x7d6c4d), 0.55 * smooth(0.05, 0.0, over))
    c[at(FACE)] = face[at(FACE)]

    gold, red, green = paint(0xa78f54), paint(0x9a4a3f), paint(0x55766b)
    if girl:
        red, green = paint(0x4c7568), paint(0xa55f66)
    # The jacket: a closing down the middle, round flowers and a gilt border.
    jacket = np.broadcast_to(red, p.shape) * (1 + 0.05 * middle)[..., None]
    around_ = a * 0.16
    for cx, cy, r in ((0.075, 0.72, 0.036), (-0.075, 0.72, 0.036), (0.18, 0.6, 0.032), (-0.18, 0.6, 0.032), (0.075, 0.575, 0.03), (-0.075, 0.575, 0.03)):
        petals, heart = flower(around_ - cx, y - cy, r, 0.3)
        ring = line(np.hypot(around_ - cx, y - cy) - r * 1.22, 0.003)
        jacket = blend(jacket, gold, 0.8 * np.maximum(petals, ring) * (kind == JACKET))
        jacket = blend(jacket, red * 0.7, 0.8 * heart * (kind == JACKET))
    body = at(JACKET) & (z > 0)
    jacket = blend(jacket, gold, 0.85 * smooth(0.508, 0.505, y) * (kind == JACKET))
    jacket = blend(jacket, paint(0x4d3b2c), 0.7 * line(y - 0.508, 0.0025) * (kind == JACKET))
    jacket = blend(jacket, gold, 0.85 * smooth(0.872, 0.876, y) * (kind == JACKET))
    jacket = blend(jacket, paint(0x3a2822), 0.8 * line(x, 0.0025) * body)
    for by in (0.55, 0.63, 0.71, 0.79):
        jacket = blend(jacket, gold, 0.9 * np.maximum(line(y - by, 0.005) * (np.abs(x) < 0.026), smooth(0.009, 0.007, np.hypot(x, y - by))) * body)
    # The same cloth on the arms, with a wide pale cuff.
    cuff = smooth(0.575, 0.57, y) * at(SLEEVE)
    jacket = blend(jacket, paint(0xb7a985), 0.9 * cuff)
    jacket = blend(jacket, green, 0.8 * line(y - 0.572, 0.005) * at(SLEEVE))
    down = at(SLEEVE) & (n[:, 1] < -0.75) & (y < 0.55)
    jacket[down] *= 0.25
    c[at(JACKET) | at(SLEEVE)] = jacket[at(JACKET) | at(SLEEVE)]

    # The skirt of the robe: waves along the hem, a strip of plain paper above.
    robe = np.broadcast_to(green, p.shape) * (1 + 0.05 * middle)[..., None]
    wave = np.full(len(p), 9.0)
    for k, row in enumerate((0.15, 0.172, 0.194)):
        u = (a * 0.19 / 0.05 + 0.5 * (k % 2)) % 1 - 0.5
        away = np.hypot(u * 0.05, y - row + 0.012)
        arcs = np.minimum(np.abs(away - 0.024), np.abs(away - 0.015))
        wave = np.where((y > row - 0.013) & (away < 0.027), np.minimum(wave, arcs), wave)
    if girl:
        # Pleats, and a row of small flowers in place of the waves.
        robe = blend(robe, green * 0.62, 0.6 * smooth(0.12, 0.02, np.abs((a * 0.19 / 0.034) % 1 - 0.5)) * (y > 0.255))
        petals, heart = flower((a * 0.19 / 0.056 % 1 - 0.5) * 0.056, y - 0.178, 0.019, 0.5)
        robe = blend(blend(robe, paint(0xc2b58e), 0.8 * petals), gold * 0.7, 0.8 * heart)
    else:
        robe = blend(robe, paint(0xb9ab84), 0.75 * smooth(0.0026, 0.001, wave) * (y < 0.222))
    robe = blend(robe, gold, 0.8 * line(y - 0.232, 0.005))
    robe = blend(robe, red, 0.75 * line(y - 0.25, 0.004))
    c[at(ROBE)] = robe[at(ROBE)]

    if bare:
        sheet = np.broadcast_to(paint(0xb3a481), p.shape) * (1 + 0.06 * middle + 0.05 * broad)[..., None]
        over = np.minimum(np.abs((y * 7.3 + 0.5 * a) % 1 - 0.5), np.abs((a * 1.6 - y * 2.1) % 1 - 0.5))
        sheet = blend(sheet, paint(0x7d6c4d), 0.5 * smooth(0.045, 0.0, over))
        c[at(ROBE) | at(JACKET) | at(SLEEVE)] = sheet[at(ROBE) | at(JACKET) | at(SLEEVE)]
    # Old newspaper: grey rows that only look like print, between blank gutters.
    u, v = a * 0.17, y
    column, along = np.floor(u / 0.0105), v / 0.0085 + 3.7 * np.sin(np.floor(u / 0.0105) * 2.1)
    mark = (np.abs(u / 0.0105 - column - 0.5) < 0.33) * (np.abs(along % 1 - 0.5) < 0.38) * smooth(-0.5, 0.5, field3(703, p, 190, 1))
    block = (np.floor(v / 0.11 + 0.37 * np.floor(u / 0.085)) + np.floor(u / 0.085)) % 3
    gutter = (np.abs((u / 0.085) % 1 - 0.5) < 0.45) * (np.abs((v / 0.11 + 0.37 * np.floor(u / 0.085)) % 1 - 0.5) < 0.44)
    news = np.broadcast_to(paint(0xa3946f), p.shape) * (1 + 0.05 * broad)[..., None]
    news = blend(news, paint(0x4a453b), 0.62 * mark * gutter * (block > 0))
    news = blend(news, paint(0x6b6453), 0.5 * gutter * (block == 0) * smooth(-0.8, 0.8, middle))
    # Flour paste, gone brown, thickest along the cane.
    news = blend(news, STAIN, 0.5 * smooth(0.2, 1.3, broad + 0.4 * middle))
    c[at(LINING)] = news[at(LINING)]
    strip = np.where((x > 0)[..., None], news, blend(news, green, 0.5))
    c[at(STRIP)] = strip[at(STRIP)]

    cane = np.broadcast_to(paint(0x9c8350), p.shape) * (1 + 0.08 * field3(704, p, (60, 8, 60), 2))[..., None]
    cane = blend(cane, paint(0x4f3d24), 0.7 * line((y + 0.4 * np.abs(a)) % 0.21 - 0.1, 0.005))
    c[at(BAMBOO)] = cane[at(BAMBOO)]
    wood = np.broadcast_to(paint(0x66533c), p.shape) * (1 + 0.12 * field3(705, p, (4, 40, 60), 3))[..., None]
    c[at(WOOD)] = wood[at(WOOD)]
    boot = np.where((y < 0.078)[..., None], paint(0xa79c80), paint(0x2a2624))
    c[at(BOOT)] = boot[at(BOOT)]
    c[at(HAIR)] = (paint(0x26221f) * (1 + 0.15 * fine)[..., None])[at(HAIR)]
    c[at(RIBBON)] = ((paint(0x9a4a3f) if girl else red) * (1 + 0.1 * fine)[..., None])[at(RIBBON)]
    hand = np.broadcast_to(paint(0xc9bb9b), p.shape).copy()
    low, across = 0.535 - y, (0.232 - np.abs(x)) / 0.9
    for s in () if bare else (-0.0095, 0.001, 0.0115):
        hand = blend(hand, paint(0x5a4636), 0.75 * line(across - s, 0.0014) * smooth(0.055, 0.06, low))
    c[at(HAND)] = hand[at(HAND)]
    c[at(NECK)] = np.where((z > 0.02)[..., None], paint(0xbfb191), news * 0.8)[at(NECK)]

    paper = at(FACE) | at(JACKET) | at(ROBE) | at(SLEEVE) | at(HAND)
    # Creases, the cane showing through as ridges, and seams where sheets overlap.
    # Hardly any on the face: lines there would look like a beard.
    crease = np.abs(field3(706, p, 9, 2)) + 0.5 * smooth(0.2, -0.9, field3(707, p, 6, 2)) + 9 * at(FACE)
    cloth = at(JACKET) | at(ROBE)
    ribs = sum(line(a - t, 0.03) for t in np.radians((-48, 0, 48))) * cloth
    hoops = sum(line(y - t, 0.006) for t in (0.33, 0.67, 0.82)) * cloth
    h += np.where(paper | at(LINING), -0.0009 * smooth(0.14, 0, crease) + 0.0004 * middle, 0) + 0.0009 * np.clip(ribs + hoops, 0, 1)
    c = blend(c, c * 0.8, smooth(0.06, 0.01, crease) * (paper | at(LINING)))
    c = blend(c, np.minimum(c * 1.14 + 0.02, 1), 0.6 * np.clip(ribs + hoops, 0, 1))
    # The colour went first where the light came in, from above.
    c = blend(c, paint(0xb7aa8a), np.where(at(JACKET) | at(ROBE) | at(SLEEVE), np.clip(0.36 + 0.16 * broad + 0.16 * smooth(0.45, 0.9, y), 0.1, 0.72), 0))
    # Worn through to the lining here and there, never across the face.
    hole = 0.7 * middle + 0.5 * fine + 0.25 * broad + 0.9 * smooth(0.22, 0.13, y)
    h -= 0.0008 * smooth(1.45, 1.55, hole) * (at(JACKET) | at(ROBE) | at(SLEEVE))
    # Damp that rose from the floor and dried with an edge.
    tide = y - 0.3 - 0.05 * broad
    c = blend(c, STAIN, 0.34 * smooth(0.02, -0.14, tide) * (kind != FACE) + 0.35 * line(tide, 0.008) * (paper | at(LINING)))
    for high, wobble, seed in ((0.62, 0.06, 711), (0.8, 0.05, 712)):
        edge = y - high - wobble * field3(seed, p, 7, 2)
        c = blend(c, STAIN, (0.2 * smooth(-0.12, 0, edge) * (edge < 0) + 0.38 * line(edge, 0.006)) * (at(JACKET) | at(SLEEVE) | at(LINING)))
    # On the face a dried pool over one brow, and the top layer gone in flakes.
    pool = np.hypot((x + 0.075) / 1.1, fy - 0.075) - 0.045 - 0.007 * field3(713, p, 22, 2)
    c = blend(c, STAIN, (0.3 * smooth(0.002, -0.03, pool) + 0.5 * line(pool, 0.003)) * at(FACE) * (z > 0))
    clear = smooth(0.03, 0.045, np.hypot((fx - 0.052) / 1.3, fy - 0.02)) * smooth(0.02, 0.03, np.hypot(x, fy + 0.07))
    flake = 0.75 * middle + 0.5 * fine + 0.5 * smooth(0.05, 0.12, np.abs(x))
    c = blend(c, paint(0x9d8f6d), 0.75 * smooth(1.75, 1.82, flake) * clear * at(FACE))
    h -= 0.0007 * smooth(1.75, 1.82, flake) * clear * at(FACE)
    # Pale, so that no hole can pass for a bloodstain.
    c = blend(c, paint(0xb9ad8c), 0.9 * smooth(1.45, 1.55, hole) * (at(JACKET) | at(ROBE) | at(SLEEVE)))
    # Fifteen years of roof water and dust. Paper neither chips nor rusts.
    c = blend(c, c.mean(-1, keepdims=True) * 0.5 + 0.3, 0.24 + 0.08 * broad)
    streak = field3(710, p, (20, 1.1, 20), 3)
    c = blend(c, paint(0x6b5a40), np.where(at(FACE), 0.62, 0.5) * smooth(0.6, 2.0, streak))
    c = blend(c, GRIME, 0.17 + 0.1 * smooth(0, 2, broad) + 0.25 * smooth(0.5, 1, n[:, 1]) + 0.04 * fine.clip(0, 2))
    return np.clip(c, 0, 1), h


def pieces(made, looks):
    """Every piece as an object of its own, those of the head hung from the neck."""
    import bmesh
    import bpy
    for number, name in enumerate(PIECES):
        mesh = made.data.copy()
        mesh.name = name
        cut = bmesh.new()
        cut.from_mesh(mesh)
        layer = cut.faces.layers.int['kind']
        bmesh.ops.delete(cut, geom=[f for f in cut.faces if f[layer] // APART != number], context='FACES')
        bmesh.ops.translate(cut, verts=cut.verts, vec=(0, 0, -NECK_AT * (number > 2)))
        cut.to_mesh(mesh)
        cut.free()
        mesh.materials.append(looks[{'buns': 'girl', 'cage': 'bare'}.get(name, 'boy')])
        mesh.calc_loop_triangles()
        print('MODEL', name, len(mesh.loop_triangles), 'triangles')
        bpy.context.collection.objects.link(bpy.data.objects.new(name, mesh))
    bpy.data.objects.remove(made)


def draw(out, looks):
    """Front, back and face of everyone, as crowd.ts puts them together."""
    import bpy
    from mathutils import Vector
    from look import look
    out.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    everyone = {'boy': ('boy', 'frame robe jacket face cage knot'), 'girl': ('girl', 'frame robe jacket face cage buns'), 'blank': ('bare', 'frame robe jacket face cage'),
                'half': ('bare', 'frame robe cage'), 'bones': ('bare', 'frame cage')}
    for name in PIECES[3:]:
        bpy.data.objects[name].location.z = NECK_AT
    look(str(out / 'setup.png'), only=['frame'])
    (out / 'setup.png').unlink()
    quick = scene.render
    scene.cycles.samples = 24
    quick.resolution_x, quick.resolution_y = 540, 720
    quick.image_settings.file_format = 'JPEG'
    camera = scene.camera
    camera.data.lens = 62
    sun = next(o for o in bpy.data.objects if o.type == 'LIGHT')
    for who, (paint_, worn) in everyone.items():
        for name in PIECES:
            thing = bpy.data.objects[name]
            thing.hide_render = name not in worn.split()
            thing.data.materials[0] = looks[paint_]
        # Blender's directions: the front looks along -y.
        for name, eye, to in (('front', (0.3, -2.4, 1.18), (0, 0, 0.63)), ('back', (0.6, 2.35, 1.18), (0, 0, 0.63)), ('face', (0.1, -1.15, 1.16), (0, 0, 1.03))):
            camera.location = eye
            camera.rotation_euler = (Vector(to) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
            sun.rotation_euler = (0.95, 0.1, 0.45 if name != 'back' else math.pi + 0.15)
            quick.filepath = str(out / f'{who}-{name}.jpg')
            bpy.ops.render.render(write_still=True)


start()
with tempfile.TemporaryDirectory() as folder:
    made = child()
    colour, height, metres = bake(made, painter)
    looks = {'boy': pictured('paper', colour, height, metres, metres, folder, 82)}
    # The same creases in all of them, so only the colours are kept again.
    for who, size, quality in (('girl', 1024, 78), ('bare', 512, 74)):
        looks[who] = looks['boy'].copy()
        looks[who].name = who
        photo = next(node for node in looks[who].node_tree.nodes if node.type == 'TEX_IMAGE' and node.image.name == 'paper')
        photo.image = picture(who, bake(made, lambda p, n, kind, who=who: painter(p, n, kind, who), size)[0], folder, quality)
    pieces(made, looks)
    if '--look' in sys.argv:
        draw(Path(sys.argv[-1]), looks)
    else:
        export('paperfolk')
