# The octopus: `body` with the origin in the middle on the ground, `head` on top
# of it, `arm` one of the eight, reaching south from the same origin, and one
# cabin in two parts, `cabin` and `tub`. The picture of the tub holds it in four
# colours, two by two, and models.ts moves across to choose one. The origin of a
# cabin is where it hangs from the arm, with its back to the north. From the
# project root:
#   blender --background --factory-startup --python assets/models/octopus.py
# Writes game/public/assets/octopus.glb. The same seed gives the same file. Add
# `-- --look <png>` for a picture of a cabin.
# The line of the arm, the hook and the lap bar follow octopus.ts, where the
# piece is held against the bar.
import math
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from common import DECK, Shape, export, hose, lathe, pictured, smooth, start  # noqa: E402
from kit import Atlas, Parts, aged, bake, base, cells, field3, leaves, line, mix_, occlude, planks, shade, spot, star, tube, turntable, wrap as wrap_  # noqa: E402
from wear import DEEP, GRIME, PRIMER, blend, field, flower, paint, weathered  # noqa: E402

IVORY, GOLD, BLUE, RED, TEAL, GREEN, SKIN, ROSE = map(paint, (0xe2d6b8, 0xb98f45, 0x3a5c86, 0x9a3d30, 0x3c7573, 0x55805a, 0xd9c8a6, 0xb06a58))
IRON = paint(0x4a5054)
# The pale piece of paper is held against the lap bar.
QUIET = PRIMER * 0.5
SKIRT = 7.76
SECTOR = 2 * math.pi * SKIRT / 16
BODY = Atlas({'deck': 512, 'skirt': 180, 'edge': 40, 'post': 240, 'pot': 24})
white = (1.0, 1.0, 1.0)


# ---- The deck and the post.
def body_picture():
    put, spread = BODY.put, BODY.spread
    u, s = spread('deck', 2.0)
    put('deck', planks(u, s, SECTOR, 2.0, 40, paint(0x51708a)))

    # The skirt: waves under a row of bubbles, then a starfish between two shells.
    u, s = spread('skirt', 0.46)
    blue = np.abs(u - 0.5) < 0.25
    x = np.where(blue, u - 0.5, (u + 0.5) % 1 - 0.5) * SECTOR
    y = s - 0.225
    half = SECTOR / 4
    c = np.where(blue[..., None], BLUE, IVORY)
    h = np.zeros(u.shape)
    sea = c
    for k, (tone, rise) in enumerate(((0x8fb0b4, 0.07), (0x5f8f98, 0.0), (0x2f4f70, -0.075))):
        crest = rise + 0.028 * np.cos((x / (half / 2.5) + 0.33 * k) * 2 * np.pi) + 0.012 * np.cos((x / (half / 5) + 0.6 * k) * 2 * np.pi)
        sea = blend(sea, paint(tone), smooth(0.004, -0.004, y - crest))
        sea = blend(sea, IVORY, smooth(0.012, 0.007, np.abs(y - crest)))
        h += 0.001 * smooth(0.012, 0.004, np.abs(y - crest)) * blue
    bubble, _ = cells(u, 24, SECTOR)
    ring = np.hypot(bubble, y - 0.135 - 0.01 * np.sin(u * 40))
    sea = blend(sea, IVORY, 0.8 * smooth(0.006, 0.003, np.abs(ring - 0.018)))
    shore = blend(c, ROSE, star(x, y, 0.135, 5, 0.46, 0.2))
    shore = blend(shore, GOLD, smooth(0.012, 0.009, np.abs(star(x, y, 0.075, 5, 0.46, 0.2) - 0.5) * 0.03 + 0.004))
    for side in (-1, 1):
        sx, sy = x - side * 0.4, y + 0.09
        r, a = np.hypot(sx, sy), np.arctan2(sx, sy)
        fan = smooth(0.0, 0.006, 0.17 - r) * (np.abs(a) < 1.15)
        ribs = 0.5 + 0.5 * np.cos(a * 22)
        shore = blend(shore, mix_(TEAL, IVORY, 0.25) * (0.72 + 0.4 * ribs)[..., None], fan)
        h += 0.0016 * ribs * fan * ~blue
    c = np.where(blue[..., None], sea, shore)
    frame = np.minimum(half - 0.05 - np.abs(x), 0.185 - np.abs(y))
    c = blend(c, GOLD, line(frame, 0.004, 0.014))
    seam = np.minimum(np.abs(u - 0.25), np.abs(u - 0.75)) * SECTOR
    screw = np.hypot(seam - 0.028, np.minimum(np.abs(s - 0.04), np.abs(s - 0.41)))
    c = blend(c, GRIME, 0.8 * smooth(0.006, 0.002, seam))
    h += 0.003 * smooth(0.012, 0.004, screw) - 0.003 * smooth(0.006, 0.002, seam) + 0.0024 * field(380, u, s, 5, 4, 2)
    knocked = np.maximum(smooth(0.09, 0, s), 0.8 * smooth(0.02, 0.008, screw))
    c, h = weathered(c, h, u, s, 381, edge=0.7 * knocked, chips=0.0, grime=1.2, moss=0.7)
    put('skirt', (blend(c, GRIME, 0.55 * smooth(0.1, 0, s)), h))

    u, s = spread('edge', 0.16)
    c, h = base(u, GOLD)
    c = blend(c, IRON, smooth(0.075, 0.08, s))
    x, _ = cells(u, 8, SECTOR)
    bolt = np.hypot(x, (s - 0.13) * 1.35)
    c = blend(blend(c, GRIME, 0.7 * smooth(0.034, 0.018, bolt)), PRIMER * 0.8, 0.6 * smooth(0.02, 0.016, bolt))
    h += 0.006 * smooth(0.021, 0.01, bolt)
    put('edge', weathered(c, h, u, s, 390, edge=0.35, chips=-0.1, primer=QUIET))

    # The post, once round it for every quarter: stripes like a bathing hut.
    tall = 2.3
    u, s = spread('post', tall)
    wide = 2 * math.pi * 1.08 / 4
    x, n = cells(u, 4, wide)
    c = np.where((n % 2 == 0)[..., None], RED, IVORY)
    batten = wide / 8 - np.abs(x)
    c = blend(c, GOLD, smooth(0.02, 0.016, batten))
    h = 0.004 * smooth(0.02, 0.014, batten)
    for y in (0.12, tall - 0.12):
        c = blend(c, BLUE, line(s, y, 0.16))
        c = blend(c, GOLD, np.maximum(line(s, y - 0.085, 0.02), line(s, y + 0.085, 0.02)))
        dot, _ = cells(u, 12, wide)
        c = blend(c, IVORY, smooth(0.024, 0.02, np.hypot(dot, s - y)))
    put('post', weathered(c, h, u, s, 400, edge=0.4 * smooth(0.35, 0, s), chips=-0.02, grime=1.3, moss=0.4))
    u, s = spread('pot', 0.3)
    put('pot', weathered(*base(u, IVORY), u, s, 410, grime=1.4))
    return BODY.colour, BODY.height


def body(material):
    made, level = Shape(True), BODY.level
    rng = turntable(made, level, SKIRT, [7.64, 5.64, 3.64, 1.64], 1.05, SECTOR, 49)
    wrap = lambda *rest: wrap_(made, level, *rest)
    wrap([(1.7, DECK), (1.69, 0.6), (1.35, 0.64), (1.2, 0.74)], 'edge', shade(0.5, 0.8, 0.6), 32, 4)
    wrap([(1.2, 0.74), (1.15, 0.78), (1.08, 0.8)], 'edge', shade(0.5, 0.8, 0.6), 32, 4)
    wrap([(1.08, 0.8), (1.08, 3.1)], 'post', lambda p: (min(1, 0.6 + 0.4 * float(smooth(0.6, 1.4, p[1]))) * (1 - 0.6 * float(smooth(2.4, 3.1, p[1]))),) * 3, 32, 4)
    # Nothing blown together under the cabins, where the piece may be seen.
    leaves(made, level, rng, 150, lambda rng: (rng.uniform(0, 2 * math.pi), rng.choice([rng.uniform(1.5, 2.4), rng.uniform(1.6, 4.6)])))
    made.build('body', material, 'edges')


# ---- The head, with the collar the arms come out of.
COLLAR, GILT, HEAD, LID = range(4)
# West, towards the path, and a little down.
LOOK = np.array([(-math.cos(a) * 0.93, 0.36, math.sin(a) * 0.93) for a in (-0.42, 0.42)])
DOME = np.array((0, 4.3, 0))
EYES = [DOME + d / np.linalg.norm(d) * np.array((1.93, 1.69, 1.93)) for d in LOOK]


def head(folder):
    parts, dome = Parts(), Shape()
    ring = Shape()
    lathe(ring, [(1.0, 3.02), (1.3, 3.03), (1.72, 3.18), (1.98, 3.36), (2.07, 3.58), (2.08, 3.82), (2.0, 4.14)], white, 40)
    parts.shape(ring, COLLAR)
    ring = Shape()
    lathe(ring, [(2.0, 4.12), (2.09, 4.15), (2.12, 4.2), (2.09, 4.26), (1.93, 4.3)], white, 40)
    parts.shape(ring, GILT)
    lathe(dome, [(1.95 * math.cos(t), 4.3 + 1.7 * math.sin(t)) for t in np.linspace(0, math.pi / 2, 13)[:-1]] + [(0, 6.0)], white, 40)
    parts.shape(dome, HEAD)
    # Eyes that stand out a little, half shut under heavy lids.
    for eye, look in zip(EYES, LOOK):
        out = look / np.linalg.norm(look)
        side = np.cross((0, 1, 0), out)
        side /= np.linalg.norm(side)
        up = np.cross(out, side)
        for grow, kind, first, last in ((1, HEAD, 0, math.pi * 2), (1.07, LID, math.pi * 0.02, math.pi * 0.98)):
            points, faces = [eye + out * 0.17 * grow], []
            count = 20
            for r, lift in ((0.45, 0.88), (0.8, 0.55), (1.0, 0.05), (1.04, -0.35)):
                for k in range(count + 1):
                    a = first + (last - first) * k / count
                    points.append(eye + (side * math.cos(a) * 0.36 + up * math.sin(a) * 0.4) * r * grow + out * 0.17 * lift * grow)
            for k in range(count):
                faces.append((0, 1 + k, 2 + k))
                for j in range(3):
                    a = 1 + j * (count + 1) + k
                    faces.append((a, a + count + 1, a + count + 2, a + 1))
            parts.add(points, faces, kind)
    made = parts.build('head', 40)
    occlude(made, 0.8, 0.4)

    def painter(p, n, kind):
        x, y, z = p.T
        turn = np.arctan2(x, z)
        # Skin: pale, with rings of darker spots that fade towards the top.
        c = np.broadcast_to(SKIN, p.shape) * (1 + 0.03 * field3(420, p, 2, 3))[..., None]
        c = blend(c, ROSE, 0.5 * smooth(5.0, 6.0, y + 0.12 * field3(421, p, 3, 3)))
        rng = np.random.default_rng(422)
        edge, h = np.zeros(len(p)), np.zeros(len(p))
        for _ in range(46):
            a, up = rng.uniform(0, 2 * np.pi), rng.uniform(0.1, 1.45)
            at = DOME + np.array((1.95 * np.cos(up) * np.sin(a), 1.7 * np.sin(up), 1.95 * np.cos(up) * np.cos(a)))
            if min(math.dist(at, e) for e in EYES) < 0.62:
                continue
            r = rng.uniform(0.07, 0.2)
            away = np.linalg.norm(p - at, axis=1) + 0.02 * field3(423, p, 5, 1)
            c = blend(c, ROSE, 0.75 * smooth(r, r - 0.03, away))
            c = blend(c, SKIN, 0.45 * smooth(r * 0.55, r * 0.35, away))
            h += 0.002 * smooth(r, r - 0.05, away)
        for eye, look in zip(EYES, LOOK):
            out = look / np.linalg.norm(look)
            q = p - eye
            q = q - (q @ out)[:, None] * out
            away = np.linalg.norm(q, axis=1)
            bulge = np.linalg.norm(p - eye, axis=1) < 0.46
            c = blend(c, IVORY, bulge * smooth(0.4, 0.38, away))
            low = np.linalg.norm(q - np.array((0, -0.07, 0)), axis=1)
            c = blend(c, TEAL * 0.8, bulge * smooth(0.24, 0.23, low))
            c = blend(c, paint(0x15171a), bulge * smooth(0.155, 0.145, low))
            c = blend(c, SKIN * 0.55, bulge * smooth(0.03, 0.01, np.abs(away - 0.4)))
        lid = kind == LID
        c[lid] = (mix_(SKIN, ROSE, 0.55) * (1 - 0.35 * smooth(0.03, 0.0, np.minimum(np.abs((p - EYES[0])[:, 1]), np.abs((p - EYES[1])[:, 1]))))[..., None])[lid]
        # The collar: blue scallops with a gold edge.
        collar = kind == COLLAR
        part = np.abs((turn / (2 * np.pi) * 16) % 1 - 0.5) * 2
        scale = y - (3.66 + 0.2 * np.sqrt(np.clip(1 - part ** 2, 0, 1)))
        k = blend(np.broadcast_to(BLUE, p.shape), TEAL, smooth(-0.01, 0.01, scale))
        k = blend(k, IVORY, smooth(0.03, 0.022, np.abs(scale)))
        k = blend(k, GOLD, smooth(0.045, 0.038, np.hypot(part * 0.4, y - 3.58)))
        c[collar] = k[collar]
        c[kind == GILT] = GOLD
        edge = 0.2 * (kind == GILT)
        return aged(c, h, p, 430, edge, chips=-0.05, grime=1.3, facing=n)
    colour, height, metres = bake(made, painter)
    made.data.materials.append(pictured('head', colour, height, metres, metres, folder, 78))


# ---- One arm.
def bend(points, steps):
    """A smooth line through the points, as THREE.CatmullRomCurve3 draws it."""
    points = [np.array(p, float) for p in points]
    ends = [2 * points[0] - points[1], *points, 2 * points[-1] - points[-2]]
    path = []
    for a, b, c, d in zip(ends, ends[1:], ends[2:], ends[3:]):
        # Knots by the root of the distance, so tight curls do not overshoot.
        k = np.cumsum([0, *(math.sqrt(np.linalg.norm(q - p)) for p, q in ((a, b), (b, c), (c, d)))])
        for t in np.linspace(k[1], k[2], steps, endpoint=False):
            along = lambda p, q, i, j: ((k[j] - t) * p + (t - k[i]) * q) / (k[j] - k[i])
            p, q, r = along(a, b, 0, 1), along(b, c, 1, 2), along(c, d, 2, 3)
            path.append(along(along(p, q, 0, 2), along(q, r, 1, 3), 1, 2))
    return path + [points[-1]]


def arm(folder):
    parts, skin = Parts(), Shape()
    path = bend([(0, y, z) for z, y in ((1.5, 3.1), (3, 4.1), (4.7, 3.7), (5.7, 2.5), (6.7, 2.35), (7.1, 3.1), (6.5, 3.6), (6.1, 3.2))], 6)
    share = np.linspace(0, 1, len(path))
    thick = [0.27 - 0.1 * float(smooth(0, 0.6, s)) - 0.1 * float(smooth(0.55, 1, s)) for s in share]
    # Its root turns up into the collar.
    hose(skin, [(0, 3.42, 0.95), (0, 3.2, 1.22), *path], [0.24, 0.26, *thick], white, 12)
    # The tip is closed. Everything else ends inside the collar.
    skin.rod(path[-1], path[-1] + (path[-1] - path[-2]) * 0.5, thick[-1], white, 12, 0.004)
    parts.shape(skin, 0)
    # Suckers in two rows along the side that curls inwards.
    under = []
    for i in range(1, len(path) - 1):
        along = path[i + 1] - path[i - 1]
        along /= np.linalg.norm(along)
        under.append(np.cross((1, 0, 0), along))
        if i < 4:
            continue
        for side in (-1, 1):
            out = under[-1] * 0.9 + np.array((side * 0.43, 0, 0))
            out /= np.linalg.norm(out)
            size, middle = 0.36 * thick[i], path[i] + out * thick[i] * 0.93 + along * side * 0.02
            a = np.cross(out, along)
            a /= np.linalg.norm(a)
            b = np.cross(out, a)
            rows = [(1.0, 0), (0.95, 0.3), (0.72, 0.36), (0.55, 0.12)]
            points = [middle + (a * math.cos(t) + b * math.sin(t)) * size * r + out * thick[i] * d for r, d in rows for t in np.arange(8) * math.pi / 4]
            points.append(middle + out * thick[i] * 0.05)
            faces = [(j * 8 + k, j * 8 + (k + 1) % 8, j * 8 + 8 + (k + 1) % 8, j * 8 + 8 + k) for j in range(3) for k in range(8)]
            faces += [(24 + k, 24 + (k + 1) % 8, 32) for k in range(8)]
            parts.add(points, faces, 1 + (i % 2))
    made = parts.build('arm', 50)
    occlude(made, 0.35, 0.4)
    turn = np.array([under[0], *under, under[-1]])

    def painter(p, n, kind):
        far, at = np.full(len(p), 9.0), np.zeros(len(p), int)
        for i, q in enumerate(path):
            away = np.linalg.norm(p - q, axis=1)
            at[away < far] = i
            far = np.minimum(far, away)
        off = p - np.array(path)[at]
        belly = (off * turn[at]).sum(1) / np.array(thick)[at]
        c = np.broadcast_to(SKIN, p.shape) * (1 + 0.03 * field3(440, p, 3, 3))[..., None]
        # Rose along the back, breaking up into spots down the sides.
        spots = field3(441, p, 4.5, 2)
        c = blend(c, ROSE, 0.7 * smooth(0.35, 0.6, 0.35 * spots - 0.9 * belly - 0.1))
        c = blend(c, SKIN, 0.5 * smooth(1.3, 1.6, spots) * (belly < 0))
        c = blend(c, IVORY, 0.6 * smooth(0.35, 0.6, belly))
        # Skin folds across, as they do where it bends.
        fold = np.sin(at * 2.1 + 3 * field3(442, p, 6, 2))
        cup = kind > 0
        c[cup] = blend(np.broadcast_to(ROSE, p.shape) * 0.95, IVORY, 0.35 * smooth(-1, 1, spots))[cup]
        return aged(c, 0.0015 * fold * ~cup, p, 450, 0.25 * cup, chips=0.03, grime=1.2, facing=n)
    colour, height, metres = bake(made, painter)
    made.data.materials.append(pictured('arm', colour, height, metres, metres, folder, 76))


# ---- One cabin.
METAL, TRIM, FLOOR, SEAT, FOAM = range(5)


def cabin(folder):
    frame, tub = Parts(), Parts()
    def add(kind, build):
        shape = Shape()
        build(shape)
        frame.shape(shape, kind)
    # The hook and a yoke down to both sides of the rim, with a bolt each side.
    add(METAL, lambda s: lathe(s, [(0, -0.2), (0.12, -0.16), (0.15, -0.08), (0.12, 0), (0, 0.04)], white, 12))
    for side in (-1, 1):
        bow = [(side * .05, -.08, 0), (side * .34, -.21, 0), (side * .62, -.42, 0), (side * .84, -.62, 0), (side * .97, -.86, 0), (side * 1.005, -1.1, 0), (side * 1.005, -1.33, 0)]
        add(METAL, lambda s: hose(s, bow, [0.05] * len(bow), white, 8))
        points, faces = tube([(side * .96, -1.24, 0, .07, .07), (side * 1.06, -1.241, 0, .07, .07), (side * 1.075, -1.242, 0, .045, .045)], 8)
        frame.add(points, faces, METAL)
        # What holds the lap bar.
        add(METAL, lambda s: s.rod((side * 0.55, -0.8, 0.64), (side * 0.74, -1.31, 0.68), 0.024, white, 8))
    # The bar itself, wrapped in the middle.
    ends = np.linspace(-0.57, 0.57, 9)
    bar = [(x, -0.8 + 0.0002 * i, 0.64, r, r) for i, (x, r) in enumerate(zip(ends, (.024, .024, .031, .031, .031, .031, .031, .024, .024)))]
    points, faces = tube(bar, 10)
    frame.add(points, faces[:-2], FOAM)
    frame.add(*tube([(-.58, -.8, .64, .03, .03), (-.555, -.7999, .64, .03, .03)], 8), METAL)
    frame.add(*tube([(.555, -.8, .64, .03, .03), (.58, -.7999, .64, .03, .03)], 8), METAL)

    # Low enough that the piece shows over the rim from right underneath.
    bowl = Shape()
    lathe(bowl, [(0, -1.94), (0.42, -1.93), (0.64, -1.88), (0.79, -1.8), (0.9, -1.7), (0.98, -1.58), (1.02, -1.45), (1.03, -1.34)], white, 28)
    tub.shape(bowl, 0)
    add(TRIM, lambda s: lathe(s, [(1.03, -1.35), (1.055, -1.325), (1.055, -1.295), (1.03, -1.275), (0.99, -1.275), (0.97, -1.3)], white, 28))
    add(FLOOR, lambda s: lathe(s, [(0.97, -1.3), (0.94, -1.5), (0.86, -1.66), (0.7, -1.76), (0, -1.78)], white, 28))
    # The bench and the curved back, on the north side.
    count, first, last = 14, 0.62 * math.pi, 1.38 * math.pi
    at = lambda i, r, y: (r * math.sin(first + (last - first) * i / count), y, r * math.cos(first + (last - first) * i / count))
    high = lambda i: -1.18 + 0.68 * math.sin(math.pi * i / count) ** 0.5
    seat, back, rim, pad = Shape(), Shape(), Shape(), Shape()
    for i in range(count):
        n = i + 1
        # A cushion, round in front.
        for (r0, y0), (r1, y1) in zip([(0.4, -1.77), (0.4, -1.52), (0.43, -1.465), (0.5, -1.445), (0.8, -1.455)], [(0.4, -1.52), (0.43, -1.465), (0.5, -1.445), (0.8, -1.455), (0.94, -1.47)]):
            seat.face([at(i, r0, y0), at(i, r1, y1), at(n, r1, y1), at(n, r0, y0)][::-1], white)
        for j in range(3):
            low = lambda k, r, share: at(k, r, -1.29 + (high(k) + 1.29) * share)
            back.face([low(i, 1.0, j / 3), low(n, 1.0, j / 3), low(n, 1.0, (j + 1) / 3), low(i, 1.0, (j + 1) / 3)], white)
            pad.face([low(n, 0.93, j / 3), low(i, 0.93, j / 3), low(i, 0.93, (j + 1) / 3), low(n, 0.93, (j + 1) / 3)], white)
        rim.face([at(i, 1.012, high(i) - .01), at(n, 1.012, high(n) - .01), at(n, 1.0, high(n) + .018), at(i, 1.0, high(i) + .018)], white)
        rim.face([at(i, 1.0, high(i) + .018), at(n, 1.0, high(n) + .018), at(n, 0.93, high(n) + .018), at(i, 0.93, high(i) + .018)], white)
        rim.face([at(i, 0.93, high(i) + .018), at(n, 0.93, high(n) + .018), at(n, 0.92, high(n) - .01), at(i, 0.92, high(i) - .01)], white)
    # Both ends of the bench and of the back are closed.
    for i, turned in ((0, 1), (count, -1)):
        seat.face([at(i, r, y) for r, y in ((0.4, -1.77), (0.94, -1.6), (0.94, -1.47), (0.8, -1.455), (0.5, -1.445), (0.43, -1.465), (0.4, -1.52))][::turned], white)
        rim.face([at(i, r, y) for r, y in ((1.0, -1.29), (1.012, high(i) - .01), (1.0, high(i) + .018), (0.93, high(i) + .018), (0.92, high(i) - .01), (0.93, -1.29))][::-turned], white)
    tub.shape(back, 1)
    for shape, kind in ((seat, SEAT), (pad, SEAT), (rim, TRIM)):
        frame.shape(shape, kind)
    whole, shell = frame.build('cabin', 45), tub.build('tub', 45)
    # Seen together: each keeps the light from the other.
    occlude(whole, 0.5, 0.35)
    occlude(shell, 0.4, 0.5)

    def fittings(p, n, kind):
        x, y, z = p.T
        c = np.broadcast_to(IRON, p.shape).copy()
        c[kind == TRIM] = GOLD
        c[kind == FLOOR] = paint(0x6f6a5c)
        # Red vinyl in pleats, split along some of the seams.
        turn = np.arctan2(x, -z)
        pleat = np.abs((turn / 0.21) % 1 - 0.5)
        vinyl = np.broadcast_to(paint(0x74302a), p.shape) * (0.8 + 0.3 * smooth(0.5, 0.25, pleat))[..., None]
        split = smooth(0.475, 0.49, pleat) * smooth(0.2, 0.7, field3(460, p, 3, 2))
        vinyl = blend(vinyl, paint(0x8a7a58) * 0.75, split)
        c[kind == SEAT] = vinyl[kind == SEAT]
        c[kind == FOAM] = blend(np.broadcast_to(paint(0x24282a), p.shape), IRON, (np.abs(x) > 0.43).astype(float))[kind == FOAM]
        h = -0.006 * smooth(0.36, 0.5, pleat) * (kind == SEAT) + 0.0008 * np.sin(x * 260) * (kind == FOAM)
        edge = 0.35 * (kind == METAL) + 0.4 * (kind == TRIM) + 0.1 * (kind == FLOOR)
        return aged(c, h, p, 470, edge, chips=-0.05 - 0.4 * (kind == SEAT), grime=1.4 + 0.8 * (kind == FLOOR), primer=QUIET, facing=n)
    colour, height, metres = bake(whole, fittings)
    whole.data.materials.append(pictured('cabin', colour, height, metres, metres, folder, 76))

    # The same tub in every colour, two by two.
    half = 768
    sheet, relief = np.zeros((2 * half, 2 * half, 3)), np.zeros((2 * half, 2 * half))
    for i, (ground, ink) in enumerate(((BLUE, IVORY), (paint(0xc79a48), RED), (IVORY, BLUE), (GREEN, IVORY))):
        def outside(p, n, kind):
            x, y, z = p.T
            turn, r = np.arctan2(x, z), np.hypot(x, z)
            c = np.broadcast_to(ground, p.shape).copy()
            # Flutes like a shell, a white wave under the rim, and a starfish
            # on the back and the front.
            flute = np.cos(turn * 18)
            c = c * (0.93 + 0.09 * flute)[..., None]
            wave = -1.5 + 0.035 * np.sin(turn * 9)
            c = blend(c, ink, smooth(0.03, 0.024, np.abs(y - wave)) * (kind == 0))
            c = blend(c, ink, smooth(0.012, 0.007, np.abs(y - wave + 0.075)) * (kind == 0))
            c = blend(c, GOLD, smooth(-1.385, -1.38, y) * (kind == 0))
            for a, middle, size in ((np.pi, -0.86, 0.23), (0, -1.68, 0.0)):
                if size:
                    s = star(((turn - a + np.pi) % (2 * np.pi) - np.pi) * r, y - middle, size, 5, 0.46)
                    c = blend(c, ink, s * (kind == 1))
                    s = star(((turn - a + np.pi) % (2 * np.pi) - np.pi) * r, y - middle, size * 0.62, 5, 0.46)
                    c = blend(c, ground * 0.85, s * (kind == 1))
            low = 0.45 * smooth(-1.78, -1.9, y) + 0.2 * smooth(-1.42, -1.36, y) * (kind == 0)
            return aged(c, 0.003 * flute * (kind == 0) * smooth(0.3, 0.7, r), p, 480, low, chips=0.05, grime=1.2, facing=n)
        colour, height, metres = bake(shell, outside, half)
        row, column = i // 2 * half, i % 2 * half
        sheet[row:row + half, column:column + half], relief[row:row + half, column:column + half] = colour, height
    places = shell.data.uv_layers.active.data
    for place in places:
        place.uv = place.uv / 2
    shell.data.materials.append(pictured('tub', sheet, relief, metres * 2, metres * 2, folder, 76))


start()
with tempfile.TemporaryDirectory() as folder:
    body(pictured('body', *body_picture(), SECTOR, 4, folder, 76))
    head(folder)
    arm(folder)
    cabin(folder)
    export('octopus')
    if '--look' in sys.argv:
        from look import look
        if 'head' in sys.argv:
            look(sys.argv[-1], eye=(-9, -3, 1.6), to=(0, 0, 3.6), only=['head', 'body', 'arm'])
        else:
            look(sys.argv[-1], eye=(1.6, -3.4, -0.6), to=(0, 0, -1.0), only=['cabin', 'tub'])
