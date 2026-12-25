# The haunted house: `mask` in the grass beside its door, `iron` for everything
# painted and `cloth` for the curtains, all in the park's own places, and the
# dummy behind the wire. `dummy` stands on the ground facing south; `upper`, `lower` and
# `fingers` hang from the shoulder, the elbow and the knuckles of its right
# arm, where dummy.ts turns them. `blank` is the head of all the others, on its
# neck, and `shroud` one of them under a sheet. From the project root:
#   blender --background --factory-startup --python assets/models/house.py
# Writes game/public/assets/house.glb. The same seed gives the same file. Add
# `-- --look <png>` for only a picture of the dummy, or of what is named before
# the path: `mask`, `blank` or `shroud`.
# Walls and floors follow route.ts, and the gap in the wire dummy.ts.
import math
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402
from common import Shape, export, hose, linear, pictured, plain_material, smooth, start  # noqa: E402
from kit import Parts, aged, bake, cushion, field3, lamp, lathe_at, loft, occlude, settle, split, tube, valance  # noqa: E402
from wear import GRIME, PRIMER, blend, paint  # noqa: E402

RED, TEAL, IVORY, GOLD, IRON, WOOD, DARK = (linear(c) for c in (0x8e3a30, 0x43706f, 0xd9c8a0, 0xb98f45, 0x39464c, 0x6b5540, 0x3c3029))


def oval(x, y, z, wide, deep, sides=20, square=0.85):
    """An outline seen from above, a little squarer than an ellipse."""
    ring = []
    for k in range(sides):
        a = 2 * math.pi * k / sides
        c, s = math.cos(a), math.sin(a)
        ring.append((x + wide * math.copysign(abs(c) ** square, c), y, z + deep * math.copysign(abs(s) ** square, s)))
    return ring


# ---- The dummy, in an old porter's coat. It never had eyes.
SKIN, COAT, CLOTH, SHOE = range(4)


def head(blank=False):
    points, faces, sides, rows = [], [], 28, 22
    for j in range(1, rows):
        t = math.pi * j / rows
        for k in range(sides):
            a = 2 * math.pi * k / sides
            d = np.array((math.sin(t) * math.sin(a), math.cos(t), math.sin(t) * math.cos(a)))
            x, y, z = d * np.array((0.104, 0.165, 0.128))
            # Narrow at the jaw, flat at the sides, a dent where eyes would be.
            x *= 1 - 0.3 * float(smooth(0.0, -0.17, y))
            front = max(0.0, d[2])
            bump = lambda cx, cy, wx, wy: math.exp(-((x - cx) / wx) ** 2 - ((y - cy) / wy) ** 2) * (front > 0)
            z += 0.034 * bump(0, -0.018, 0.013, 0.026) + 0.018 * bump(0, 0.015, 0.011, 0.03)
            z -= 0.017 * (bump(0.038, 0.022, 0.024, 0.017) + bump(-0.038, 0.022, 0.024, 0.017))
            z += 0.008 * bump(0, 0.05, 0.06, 0.012)
            z += 0.009 * (bump(0, -0.068, 0.026, 0.007) + bump(0, -0.085, 0.022, 0.008)) + 0.012 * bump(0, -0.13, 0.03, 0.022)
            if blank:
                x, y, z = d * np.array((0.106, 0.17, 0.126))
                x *= 1 - 0.24 * float(smooth(0.0, -0.17, y))
                # Only the hollows and the ridge between them are left.
                z += 0.012 * bump(0, -0.01, 0.022, 0.05) - 0.02 * (bump(0.04, 0.02, 0.03, 0.026) + bump(-0.04, 0.02, 0.03, 0.026))
            points.append((x, y + 1.965, z + 0.07))
    points += [(0, 2.13, 0.07), (0, 1.8, 0.07)]
    for j in range(rows - 2):
        for k in range(sides):
            a, b = j * sides + k, j * sides + (k + 1) % sides
            faces.append((a, a + sides, b + sides, b))
    top, low = len(points) - 2, len(points) - 1
    for k in range(sides):
        faces.append((top, k, (k + 1) % sides))
        faces.append((low, (rows - 2) * sides + (k + 1) % sides, (rows - 2) * sides + k))
    return points, faces


def dummy(folder):
    parts = Parts()
    parts.add(*head(), SKIN)
    for side in (-1, 1):
        ear = [[(side * (0.098 + 0.012 * s), 1.97 + 0.032 * r * math.sin(t), 0.055 + 0.018 * r * math.cos(t)) for t in np.arange(10) * math.pi / 5] for s, r in ((0, 1), (1, 0.95), (1.3, 0.6))]
        parts.add(*loft(ear), SKIN)
        leg = [oval(side * 0.125 * (1 - 0.1 * (y > 0.5)), y, z, w, d, 14) for y, z, w, d in ((0.07, 0.0, 0.085, 0.1), (0.1, 0.005, 0.088, 0.102), (0.3, 0.0, 0.082, 0.095), (0.52, 0.015, 0.088, 0.1), (0.75, 0.0, 0.105, 0.118))]
        parts.add(*loft(leg), CLOTH)
        shoe = [[(side * 0.125 + w * math.cos(t), max(0.0, h * math.sin(t) + 0.03), z) for t in np.arange(12) * math.pi / 6] for z, w, h in ((-0.09, 0.03, 0.04), (-0.07, 0.045, 0.06), (0.03, 0.05, 0.065), (0.13, 0.054, 0.042), (0.19, 0.045, 0.036), (0.215, 0.02, 0.022))]
        parts.add(*loft(shoe), SHOE)
    coat = [oval(0, y, z, w, d, 28, sq) for y, z, w, d, sq in (
        (0.5, 0, 0.27, 0.175, 0.8), (0.505, 0, 0.285, 0.19, 0.8), (0.7, 0, 0.272, 0.178, 0.8), (0.95, 0, 0.25, 0.16, 0.8), (1.08, 0, 0.245, 0.155, 0.78),
        (1.25, 0, 0.275, 0.163, 0.74), (1.42, 0, 0.32, 0.162, 0.72), (1.54, 0, 0.36, 0.14, 0.76), (1.61, 0, 0.365, 0.112, 0.86), (1.655, 0, 0.3, 0.09, 0.95), (1.695, 0.005, 0.17, 0.078, 1), (1.72, 0.01, 0.095, 0.075, 1))]
    parts.add(*loft(coat), COAT)
    parts.add(*loft([oval(0, y, z, w, d, 16, 1) for y, z, w, d in ((1.68, 0.015, 0.062, 0.062), (1.76, 0.022, 0.054, 0.058), (1.86, 0.04, 0.056, 0.062))]), SKIN)
    # The collar stands away from the neck, open in front.
    points, faces, count = [], [], 16
    for i in range(count + 1):
        a = 0.42 + (2 * math.pi - 0.84) * i / count
        s, c = math.sin(a), math.cos(a)
        for r, y in ((0.078, 1.7), (0.088, 1.775), (0.1, 1.77), (0.128, 1.69), (0.118, 1.685)):
            points.append((s * r, y - 0.035 * max(0, c), c * r * 0.95 + 0.012))
    for i in range(count):
        for j in range(5):
            a, b = i * 5 + j, i * 5 + (j + 1) % 5
            faces.append((a, a + 5, b + 5, b))
    faces += [tuple(range(5)), tuple(range(count * 5, count * 5 + 5))[::-1]]
    parts.add(points, faces, COAT)
    for y, out in ((0.78, 0.175), (0.96, 0.163), (1.14, 0.162), (1.32, 0.166)):
        parts.add(*loft([[(0.028 + r * math.cos(t), y + r * math.sin(t), z) for t in np.arange(10) * math.pi / 5] for r, z in ((0.012, 0.14), (0.012, out), (0.009, out + 0.003))]), SHOE)
    # The arm in three, each hanging from its own joint, set well apart.
    sleeve = [oval(2, y, 0, w, d, 16, 1) for y, w, d in ((0.055, 0.03, 0.035), (0.045, 0.05, 0.055), (0.015, 0.066, 0.072), (-0.05, 0.066, 0.072), (-0.16, 0.06, 0.066), (-0.3, 0.056, 0.06), (-0.335, 0.05, 0.054), (-0.345, 0.035, 0.036))]
    parts.add(*loft(sleeve), COAT)
    cuff = [oval(3, y, 0, w, d, 16, 1) for y, w, d in ((0.03, 0.03, 0.032), (0.02, 0.046, 0.05), (-0.02, 0.053, 0.056), (-0.12, 0.05, 0.053), (-0.17, 0.05, 0.053), (-0.172, 0.04, 0.043))]
    parts.add(*loft(cuff), COAT)
    palm = [oval(3 + x, y, z, w, d, 14, 0.9) for x, y, z, w, d in ((0, -0.15, 0, 0.03, 0.026), (0, -0.235, 0, 0.026, 0.021), (0, -0.262, 0, 0.034, 0.02), (0, -0.295, 0, 0.041, 0.019), (0, -0.318, 0, 0.041, 0.016), (0, -0.327, 0, 0.034, 0.01))]
    parts.add(*loft(palm), SKIN)
    parts.add(*tube([(2.968, -0.252, 0.004, 0.011, 0.011), (2.956, -0.272, 0.012, 0.0125, 0.0125), (2.952, -0.295, 0.017, 0.0105, 0.0105), (2.951, -0.318, 0.02, 0.0095, 0.0095), (2.951, -0.326, 0.0205, 0.005, 0.005)], 10), SKIN)
    for i in range(4):
        x, long = 3.97 + i * 0.02, (0.074, 0.085, 0.08, 0.064)[i]
        parts.add(*tube([(x, 0.012, 0, 0.0095, 0.0095), (x, -long * 0.45, 0.001, 0.0098, 0.0098), (x, -long * 0.8, 0.003, 0.0085, 0.0085), (x, -long * 0.96, 0.004, 0.0065, 0.0065), (x, -long, 0.0045, 0.003, 0.003)], 9), SKIN)
    # A head without a face, for everyone who only stands there.
    points, faces = head(True)
    parts.add([(x + 5, y, z) for x, y, z in points], faces, SKIN)
    made = parts.build('dummy', 48, outward=True)
    occlude(made, 0.3, 0.35)

    def painter(p, n, kind):
        x, y, z = p.T
        body = x < 1
        skin = np.broadcast_to(paint(0xb5aa8d), p.shape) * (1 + 0.04 * field3(600, p, 9, 3))[..., None]
        # A painted flush, gone patchy.
        lips = np.exp(-(x / 0.024) ** 2 - ((y - 1.889) / 0.011) ** 2) * (z > 0.1) * body
        skin = blend(skin, paint(0x7d4a3f), 0.5 * lips * smooth(-0.4, 0.5, field3(601, p, 30, 2)))
        brow = np.exp(-((np.abs(x) - 0.042) / 0.026) ** 2 - ((y - 2.024 + 0.3 * (np.abs(x) - 0.04) ** 2 / 0.05) / 0.005) ** 2) * (z > 0.1) * body
        skin = blend(skin, paint(0x4a3a2c), 0.55 * brow * smooth(-0.3, 0.4, field3(602, p, 40, 2)))
        # Where the head was cast in two halves.
        seam = np.abs(z - 0.055)
        skin = blend(skin, GRIME, 0.35 * smooth(0.004, 0.001, seam) * body * (y > 1.72))
        weave = np.sin(x * 900) * np.sin(y * 900) + 0.6 * field3(603, p, 60, 2)
        coat = np.broadcast_to(paint(0x4f5748), p.shape) * (0.95 + 0.07 * weave + 0.1 * field3(604, p, 4, 3))[..., None]
        front = z > 0.05
        opening = np.abs(x + 0.004)
        coat = blend(coat, GRIME, 0.8 * smooth(0.006, 0.002, opening) * front * (y < 1.7) * body)
        stitch = np.zeros(len(p))
        for bx in (-0.15, 0.15):
            d = np.maximum(np.abs(x - bx) - 0.068, np.abs(y - 0.86) - 0.085)
            flap = np.maximum(np.abs(x - bx) - 0.072, np.abs(y - 0.93) - 0.026)
            coat = blend(coat, GRIME, 0.6 * smooth(0.006, 0.001, np.abs(d)) * front * body)
            coat = blend(coat, GRIME, 0.7 * smooth(0.005, 0.001, np.abs(flap)) * front * body)
            stitch = np.maximum(stitch, smooth(0.0, -0.01, d) * front * body)
        # Dust lies on whatever faces up, and the hem is dark with damp.
        coat = blend(coat, paint(0x8d8570), 0.55 * smooth(0.25, 0.9, n[:, 1]) * smooth(-0.6, 0.4, field3(605, p, 12, 3)))
        coat = blend(coat, GRIME, 0.5 * smooth(0.75, 0.5, y) * body)
        cloth = np.broadcast_to(paint(0x38393a), p.shape) * (0.95 + 0.1 * field3(606, p, 7, 3))[..., None]
        shoe = np.broadcast_to(paint(0x262220), p.shape) * (1 + 0.2 * field3(607, p, 14, 2))[..., None]
        c = np.where((kind == SKIN)[..., None], skin, np.where((kind == COAT)[..., None], coat, np.where((kind == CLOTH)[..., None], cloth, shoe)))
        fold = field3(608, p * np.array((1, 0.35, 1)), 9, 2)
        h = np.where(kind == SKIN, 0, 0.0035 * fold + 0.0003 * weave) + 0.002 * stitch
        # Only the cast parts chip, down to grey plaster.
        chips = np.where((kind == SKIN) & (x < 4.5), 0.03, -9.0)
        edge = 0.25 * (kind == SKIN) * smooth(0.085, 0.13, np.maximum(z, 0)) * body
        return aged(c, h, p, 610, edge, chips, np.where(kind == SKIN, 1.3, 0.8), paint(0x77716a), paint(0x4d463e), facing=n)
    colour, height, metres = bake(made, painter)
    made.data.materials.append(pictured('dummy', colour, height, metres, metres, folder, 80))
    split(made, {'body': (-1, 1, (0, 0, 0)), 'upper': (1.5, 2.5, (2, 0, 0)), 'lower': (2.5, 3.5, (3, 0, 0)), 'fingers': (3.5, 4.5, (4, 0, 0)), 'blank': (4.5, 5.5, (5, 1.78, 0))})


# ---- The face beside the door, sunk into the ground up to its upper teeth.
# Our own design: a bare, horned head of cracked plaster. The stains under its
# eyes are rust and stay brown.
FACE, EYE, TOOTH, HORN = range(4)
face_at = (58.9, 26.95)


def blob(x, y, cx, cy, wx, wy, turn=0.0):
    c, s = math.cos(turn), math.sin(turn)
    return np.exp(-(((x - cx) * c + (y - cy) * s) / wx) ** 2 - ((-(x - cx) * s + (y - cy) * c) / wy) ** 2)


def lip(x):
    """The lower edge of the upper lip, drawn up over the fangs."""
    return 0.86 + 0.2 * blob(x, 0, 0.95, 0, 0.45, 1) + 0.2 * blob(x, 0, -0.95, 0, 0.45, 1) - 0.32 * smooth(1.2, 1.9, np.abs(x))


def skull(x, y):
    high = np.where(y > 2, 2.6, 5.0)
    return 1.5 * np.sqrt(np.clip(1 - np.abs(x / 2.98) ** 2.5 - np.abs((y - 2) / high) ** 2.3, 0, 1))


def relief(x, y):
    z = skull(x, y) + 0.04
    for side in (-1, 1):
        z = z + 0.5 * blob(x, y, side * 1.3, 3.42, 1.0, 0.2, side * 0.46) + 0.34 * blob(x, y, side * 0.42, 2.98, 0.27, 0.24)
        z = z - 0.5 * blob(x, y, side * 1.24, 2.66, 0.72, 0.36, side * 0.26)
        z = z + 0.62 * blob(x, y, side * 1.2, 3.0, 0.8, 0.13, side * 0.36)
        z = z + 0.3 * blob(x, y, side * 1.22, 2.15, 0.72, 0.1, side * 0.1) + 0.17 * blob(x, y, side * 1.3, 1.92, 0.62, 0.08, side * 0.02)
        z = z + 0.42 * blob(x, y, side * 1.72, 1.5, 0.5, 0.42, side * 0.4)
        z = z + 0.36 * blob(x, y, side * 0.42, 1.42, 0.17, 0.2) - 0.3 * blob(x, y, side * 0.21, 1.17, 0.12, 0.06)
        z = z - 0.2 * blob(x, y, side * 0.98, 1.32, 0.52, 0.07, side * -0.75)
        z = z - 0.16 * blob(x, y, side * 0.14, 3.15, 0.05, 0.42)
    z = z + 0.5 * blob(x, y, 0, 2.25, 0.22, 0.6) + 0.8 * blob(x, y, 0, 1.52, 0.25, 0.4)
    # The brow is drawn down in the middle, and so is every fold above it.
    fold = y - 0.42 * np.sqrt(x * x + 0.05)
    z = z + 0.06 * np.sin((fold - 3.3) * 19) * smooth(3.3, 3.5, fold) * smooth(4.2, 3.95, fold) * smooth(2.3, 1.6, np.abs(x))
    z = z + 0.2 * np.exp(-((y - lip(x) - 0.12) / 0.11) ** 2) * smooth(2.0, 1.6, np.abs(x))
    return np.maximum(z - 0.62 * smooth(0.03, -0.05, y - lip(x)) * smooth(1.85, 1.65, np.abs(x)), 0.02)


def mask(folder):
    parts = Parts()
    def reach(a):
        s, c = math.sin(a), math.cos(a)
        low, high = 0.0, 6.0
        for _ in range(40):
            r = (low + high) / 2
            inside = abs(r * c / 2.98) ** 2.5 + abs(r * s / (2.6 if s > 0 else 5.0)) ** 2.3 < 1 and r * s > -2.35
            low, high = (r, high) if inside else (low, r)
        return low
    count, rings = 112, 40
    points, faces = [(0, 2, float(relief(0.0, 2.0)))], []
    for j in range(1, rings + 1):
        for k in range(count):
            a = 2 * math.pi * k / count
            r = reach(a) * (j / rings) ** 0.9
            x, y = r * math.cos(a), 2 + r * math.sin(a)
            points.append((x, y, float(relief(x, y))))
    first = len(points)
    points += [(x, y, -0.06) for x, y, _ in points[-count:]]
    for k in range(count):
        n = (k + 1) % count
        faces.append((0, 1 + k, 1 + n))
        for j in range(rings - 1):
            a, b = 1 + j * count + k, 1 + j * count + n
            faces.append((a, a + count, b + count, b))
        faces.append((first - count + k, first + k, first + n, first - count + n))
    parts.add(points, faces, FACE)
    eyes = []
    for side in (-1, 1):
        cx, cy = side * 1.22, 2.6
        cz = float(relief(cx, cy)) - 0.13
        eyes.append((cx, cy, cz))
        ball, sides = [], 22
        for t in np.linspace(0.06, math.pi * 0.62, 10):
            ball.append([(cx + 0.66 * math.sin(t) * math.cos(k), cy + 0.46 * math.sin(t) * math.sin(k), cz + 0.44 * math.cos(t)) for k in np.arange(sides) * 2 * math.pi / sides])
        parts.add(*loft(ball[::-1]), EYE)
        # Upper teeth into the soil, one of them gone, and a fang on each side.
        for i in range(5):
            x = side * (0.17 + 0.325 * i)
            if (side, i) == (1, 1) or i == 2:
                continue
            z, low = float(skull(x, 0.6)) - 0.12, 0.07 * math.sin(i * 2.3 + side)
            parts.add(*cushion(x, 0.33 + low, z, 0.3, 1.3, 0.26, 0.07), TOOTH)
        x = side * 0.84
        z = float(skull(x, 0.6))
        fang = [[(x + r * math.cos(k), y, z + out + r * 0.9 * math.sin(k)) for k in np.arange(12) * math.pi / 6] for y, r, out in ((-0.35, 0.04, 0.12), (0.0, 0.1, 0.1), (0.5, 0.16, 0.02), (1.0, 0.18, -0.08), (1.2, 0.17, -0.14))]
        parts.add(*loft(fang), TOOTH)
        # Horns, one of them snapped off.
        line = [(1.5, 4.0, 0.62, 0.34), (1.68, 4.25, 0.72, 0.31), (1.9, 4.48, 0.82, 0.27), (2.14, 4.66, 0.96, 0.22), (2.34, 4.84, 1.14, 0.15), (2.42, 5.02, 1.32, 0.06)]
        parts.add(*tube([(side * x, y, z, r, r) for x, y, z, r in (line[:3] if side < 0 else line)], 16), HORN)
    made = parts.build('mask', 55)
    occlude(made, 0.8, 0.22)

    def painter(p, n, kind):
        x, y, z = p.T
        c = np.broadcast_to(paint(0xb3a88c), p.shape) * (1 + 0.05 * field3(620, p, 1.4, 3))[..., None]
        c = blend(c, paint(0x7d7a66), 0.5 * smooth(-0.2, 0.9, field3(622, p, 0.9, 2)))
        rust = np.zeros(len(p))
        for side in (-1, 1):
            c = blend(c, paint(0x3b3a34), 0.85 * smooth(0.3, 0.85, blob(x, y, side * 1.22, 2.62, 0.95, 0.5, side * 0.2)))
            c = blend(c, paint(0x8a5140), 0.4 * blob(x, y, side * 1.72, 1.5, 0.45, 0.36))
            # Brows are part of the cast, painted over in tar.
            brow = blob(x, y, side * 1.3, 3.42, 1.02, 0.17, side * 0.46) + blob(x, y, side * 0.42, 3.0, 0.25, 0.18)
            c = blend(c, paint(0x241d1b), 0.92 * smooth(0.36, 0.5, brow + 0.06 * field3(623, p, 9, 2)))
            c = blend(c, paint(0x2b1f1a), 0.8 * smooth(0.4, 0.8, blob(x, y, side * 0.21, 1.17, 0.15, 0.08)))
            below = smooth(2.3, 2.1, y) * smooth(0.35, 1.7, y)
            rust = np.maximum(rust, below * smooth(0.62, 0.42, np.abs(x - side * 1.22)))
        run = field3(624, p, (9, 0.35, 0.35), 3)
        c = blend(c, paint(0x5b3a1f), 0.85 * rust * smooth(0.05, 0.9, run))
        c = blend(c, paint(0x6b3a2c), 0.75 * smooth(0.02, 0.06, y - lip(x)) * smooth(0.24, 0.18, y - lip(x)) * smooth(1.95, 1.75, np.abs(x)))
        c = blend(c, paint(0x17100e), smooth(0.03, -0.03, y - lip(x)) * smooth(1.85, 1.7, np.abs(x)))
        # Where the plaster split, deep enough to see from the path.
        split_ = np.abs(field3(625, p, 1.1, 4))
        c = blend(c, paint(0x2a251f), 0.9 * smooth(0.035, 0.012, split_) * smooth(-0.5, 0.5, field3(626, p, 0.6, 2)))
        tooth = blend(np.broadcast_to(paint(0xb8a678), p.shape), paint(0x5a4527), 0.8 * smooth(0.55, 1.0, y) + 0.3 * smooth(0, 1, field3(627, p, 5, 3)))
        horn = blend(np.broadcast_to(paint(0x6f604a), p.shape), paint(0x2f2820), 0.5 + 0.5 * np.sin(y * 34 + 2 * field3(628, p, 3, 2)))
        # Red enamel, the pupils small and turned to whoever comes to the door.
        eye = np.broadcast_to(paint(0xb3170f), p.shape)
        for cx, cy, cz in eyes:
            near = np.hypot((x - cx) / 0.66, (y - cy) / 0.46)
            here = np.abs(x - cx) < 0.8
            eye = blend(eye, paint(0x4a0d0a), 0.85 * smooth(0.5, 0.98, near) * here)
            off = np.hypot(x - cx + 0.17, (y - cy + 0.05) * 1.05)
            eye = blend(eye, paint(0xd8a23a), smooth(0.085, 0.075, off) * here)
            eye = blend(eye, paint(0x0c0908), smooth(0.07, 0.06, off) * here)
        for k, tint in ((EYE, eye), (TOOTH, tooth), (HORN, horn)):
            c = np.where((kind == k)[..., None], tint, c)
        # Damp and soil from below.
        c = blend(c, GRIME, 0.75 * smooth(0.9, 0.1, y + 0.2 * field3(629, p, 2, 3)))
        chips = np.where(kind == FACE, 0.12, np.where(kind == EYE, -0.35, -0.1))
        h = -0.012 * smooth(0.05, 0.0, split_) * (kind == FACE)
        return aged(c, h, p, 630, 0, chips, np.where(kind == EYE, 0.35, 1.5), paint(0x877d6b), paint(0x5a4b3c), facing=n)
    colour, height, metres = bake(made, painter)
    for v in made.data.vertices:
        v.co.x, v.co.y = v.co.x + face_at[0], v.co.y - face_at[1]
    made.data.materials.append(pictured('mask', colour, height, metres, metres, folder, 80))


# ---- A dummy under a dust sheet: `shroud` stands on the ground, facing south.
def shroud(s):
    rng = np.random.default_rng(41)
    sheet, dirt = linear(0x716a59), linear(0x2f2a22)
    around, rows = 56, [(2.165, 0.03), (2.15, 0.075), (2.09, 0.12), (1.99, 0.147), (1.89, 0.15), (1.81, 0.168), (1.73, 0.235), (1.64, 0.355), (1.5, 0.41), (1.2, 0.415), (0.9, 0.43), (0.6, 0.45), (0.34, 0.47)]
    turn = rng.uniform(0, 6, 4)
    def at(i, j):
        a = 2 * math.pi * i / around
        y, wide = rows[j]
        head = smooth(1.62, 1.86, y)
        deep = wide * (0.62 + 0.42 * head)
        # Heavy folds from the shoulders down, none over the head.
        fold = (0.6 * math.sin(7 * a + turn[0]) + 0.4 * math.sin(12 * a + turn[1] + 2 * y) + 0.3 * math.sin(19 * a + turn[2])) * float(smooth(1.75, 0.7, y))
        r = 1 + 0.12 * fold
        lift = 0.05 * math.sin(3 * a + turn[3]) + 0.02 * math.sin(9 * a) if j == len(rows) - 1 else 0
        return (wide * r * math.sin(a), y + lift, deep * r * math.cos(a) + 0.07 * float(head)), fold
    def tint(place, fold):
        t = 0.8 + 0.2 * max(-1, min(1, fold))
        d = 0.75 * float(smooth(0.75, 0.3, place[1])) + 0.12 * math.sin(place[0] * 23 + place[1] * 9)
        d = max(0, min(1, d))
        return tuple((sheet[k] + (dirt[k] - sheet[k]) * d) * t for k in range(3))
    for j in range(len(rows) - 1):
        for i in range(around):
            corners = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]
            spots = [c[0] for c in corners]
            lookup = {c[0]: tint(*c) for c in corners}
            shade = lambda p, lookup=lookup: lookup[min(lookup, key=lambda q: math.dist(p, q))]
            s.face(spots, shade)
            s.face(spots[::-1], lambda p, shade=shade: tuple(c * 0.4 for c in shade(p)))
    s.face([at(i, 0)[0] for i in range(around)], sheet)


# ---- Everything painted.
def rod(s, a, b, r, tint, sides=6):
    s.rod(a, b, r, tint, sides)


def marquee(s):
    rise = math.sin(0.18) * 1.9
    line = lambda side, x: 3.12 + rise - math.tan(0.18) * x + 0.12
    for side in (-1, 1):
        # Striped boards, one plank after another down the slope.
        count = 12
        for i in range(count):
            a, b = 3.72 * i / count, 3.72 * (i + 0.965) / count
            tint = RED if i // 2 % 2 else IVORY
            y0, y1 = line(side, a), line(side, b)
            at = lambda x, y, z: (52 + side * x, y, z)
            top, low = [at(a, y0, 26.98), at(a, y0, 29.62), at(b, y1, 29.62), at(b, y1, 26.98)], []
            for face, shade in ((top, 1), ([at(b, y1 - .05, 26.98), at(b, y1 - .05, 29.62), at(a, y0 - .05, 29.62), at(a, y0 - .05, 26.98)], .7),
                                ([at(a, y0, 29.62), at(a, y0 - .05, 29.62), at(b, y1 - .05, 29.62), at(b, y1, 29.62)], .9)):
                s.face(face if side > 0 else face[::-1], tuple(c * shade for c in tint))
        # A board along the front with dead bulbs, and rafters under it.
        for z, deep in ((29.66, 0.26), (27.1, 0.16)):
            a, b = 0.0, 3.76
            y0, y1 = line(side, a) + 0.05, line(side, b) + 0.05
            for face in ([at(a, y0, z + .03), at(a, y0 - deep, z + .03), at(b, y1 - deep, z + .03), at(b, y1, z + .03)],
                         [at(b, y1, z - .03), at(b, y1 - deep, z - .03), at(a, y0 - deep, z - .03), at(a, y0, z - .03)],
                         [at(a, y0, z - .03), at(a, y0, z + .03), at(b, y1, z + .03), at(b, y1, z - .03)],
                         [at(b, y1 - deep, z - .03), at(b, y1 - deep, z + .03), at(a, y0 - deep, z + .03), at(a, y0 - deep, z - .03)]):
                s.face(face if side > 0 else face[::-1], GOLD)
        for i in range(12):
            x = 0.2 + 3.45 * i / 11
            y = line(side, x) - 0.08
            if (i * 7 + side) % 5 == 0:
                continue
            px = 52 + side * x
            for r0, d0, r1, d1, tint in ((.026, .0, .026, .02, IRON), (.02, .02, .03, .045, IVORY), (.03, .045, .022, .07, IVORY), (.022, .07, .0, .08, IVORY)):
                for k in range(8):
                    t0, t1 = 2 * math.pi * k / 8, 2 * math.pi * (k + 1) / 8
                    q = lambda r, d, t: (px + r * math.cos(t), y + r * math.sin(t), 29.69 + d)
                    s.face([q(r0, d0, t0), q(r0, d0, t1), q(r1, d1, t1), q(r1, d1, t0)] if r1 else [q(r0, d0, t0), q(r0, d0, t1), q(0, d1, 0)], tint)
        x = 52 + side * 3.4
        lathe_at(s, (x, 0, 29.2), [(0.17, 0), (0.17, 0.04), (0.11, 0.07), (0.1, 0.3), (0.075, 0.38), (0.068, 2.3), (0.1, 2.36), (0.1, 2.42), (0.068, 2.48), (0.068, 2.78)], IRON, 14)
        for dx, dz in ((-side, 0), (0, -1)):
            hose(s, [(x + dx * r, 2.36 + h, 29.2 + dz * r) for r, h in ((.07, -.2), (.12, .02), (.27, .24), (.52, .4))], [0.022] * 4, IRON, 6)
    # The edge of the roof, all along the front.
    valance(s, (40, 27.06), (49.6, 27.06), 5.36, (0, 1), (RED, IVORY), GOLD)
    valance(s, (54.4, 27.06), (68, 27.06), 5.36, (0, 1), (RED, IVORY), GOLD)


def cage(s):
    z, r = 17.0, 0.0085
    gap = lambda x, y: 60.23 < x < 60.57 and 0.93 < y < 1.66
    for i in range(21):
        x = 57 + i * 0.2
        off = r * (1 if i % 2 else -1)
        runs = [(0, 2.2)] if i != 17 else [(0, 0.93), (1.66, 2.2)]
        for a, b in runs:
            rod(s, (x, a, z + off), (x, b, z + off), r, IRON, 5)
        if i == 17:
            # Bent aside where it was cut.
            hose(s, [(x, 0.92, z + off), (x + .02, .98, z + .03), (x + .07, 1.0, z + .09)], [r, r, r * .8], IRON, 5)
            hose(s, [(x, 1.67, z + off), (x - .02, 1.61, z + .04), (x - .05, 1.6, z + .1)], [r, r, r * .8], IRON, 5)
    for i in range(12):
        y = 0.1 + i * 0.2
        runs = [(57, 61)] if i < 5 or i > 7 else [(57, 60.23), (60.57, 61)]
        for a, b in runs:
            rod(s, (a, y, z), (b, y, z), r, IRON, 5)
        if len(runs) > 1:
            hose(s, [(60.225, y, z), (60.27, y - .012, z + .02), (60.29, y - .03, z + .065)], [r, r, r * .8], IRON, 5)
            hose(s, [(60.575, y, z), (60.53, y + .01, z + .02), (60.515, y + .02, z + .07)], [r, r, r * .8], IRON, 5)
    for x in (57, 61):
        for zz in (16.16, 17.0):
            s.block(x, 1.12, zz, 0.06, 2.24, 0.06, IRON, 0.8)
            s.block(x, 0.015, zz, 0.14, 0.03, 0.14, IRON, 1)
        for y in (0.06, 1.1, 2.2):
            rod(s, (x, y, 16.16), (x, y, 17.0), 0.016, IRON, 6)
        for k in range(1, 5):
            rod(s, (x, 0, 16.16 + 0.168 * k), (x, 2.2, 16.16 + 0.168 * k), r, IRON, 5)
    s.block(59, 2.21, 17.0, 4.05, 0.06, 0.06, IRON, 0.8)
    s.block(59, 2.21, 16.16, 4.05, 0.06, 0.06, IRON, 0.8)
    s.block(59, 0.03, 17.0, 4.0, 0.05, 0.05, IRON, 0.8)
    # The stand that keeps the dummy up.
    lathe_at(s, (60, 0, 16.42), [(0.2, 0), (0.2, 0.02), (0.05, 0.04), (0.02, 0.06), (0.018, 1.3)], IRON, 16)


def fittings(s):
    lamp(s, 60, 3.17, 16.9, 0.6, TEAL, IVORY, IRON)
    for x, z, drop in ((52, 25.4, 0.32), (52, 18.4, 0.4), (55.4, 18.3, 0.55), (64.6, 18.2, 0.4), (60.5, 14, 0.4), (46.5, 14, 0.4), (36, 14.4, 0.35), (28.5, 14.4, 0.35)):
        lamp(s, x, 3.18, z, drop, TEAL, IVORY, IRON)
    # Lost property: a worn top, a kick board and a flap to walk through.
    s.block(59, 0.875, 19.44, 3.32, 0.06, 1.26, WOOD, 0.4)
    s.block(59, 0.83, 18.86, 3.24, 0.04, 0.05, GOLD, 0.6)
    s.block(59, 0.07, 18.88, 3.22, 0.14, 0.03, DARK, 0.6)
    for x in (57.42, 58.2, 59, 59.8, 60.58):
        s.block(x, 0.46, 18.885, 0.09, 0.7, 0.03, TEAL, 0.5)
    # Skirting and a rail along the walls of the two rooms and the hall.
    for (ax, az), (bx, bz), (ox, oz) in (((50.05, 20), (50.05, 26.9), (1, 0)), ((53.95, 20), (53.95, 26.9), (-1, 0)), ((40, 16.04), (50, 16.04), (0, 0)),
                                        ((61, 19.93), (67.8, 19.93), (0, -1)), ((54, 19.93), (57.3, 19.93), (0, -1)), ((40, 15.84), (63.9, 15.84), (0, -1)), ((41, 12.19), (64.6, 12.19), (0, 1))):
        x, z, w, d = (ax + bx) / 2, (az + bz) / 2, abs(bx - ax) or 0.035, abs(bz - az) or 0.035
        for y, h in ((0.09, 0.18), (1.02, 0.07)):
            s.block(x, y, z, max(w, .035), h, max(d, .035), DARK, 0.8)
    # The loose flat, held up from behind.
    for y in (0.15, 1.25, 2.35):
        s.block(62.36, y, 19.3, 0.05, 0.09, 1.4, WOOD, 0.5)
    for z in (18.62, 19.98):
        s.block(62.36, 1.25, z, 0.05, 2.4, 0.08, WOOD, 0.5)
    # The rail the curtains hang from.
    rod(s, (63.9, 2.93, 16), (68, 2.93, 16), 0.022, GOLD, 8)
    for x in np.arange(64.02, 65.2, 0.09).tolist() + np.arange(67.1, 68.0, 0.1).tolist():
        lathe_at(s, (x, 2.93, 16), [(0.03, -0.008), (0.03, 0.008)], IRON, 8)


def curtains(s):
    red, dust, deep = linear(0x7e2b2b), linear(0x7d6152), linear(0x34161a)
    def drape(x0, x1, folds, swing, top, low, seed):
        rng = np.random.default_rng(seed)
        turn, across, down = rng.uniform(0, 6), folds * 8, 9
        def at(i, j, side):
            u, v = i / across, j / down
            # Full at the hem, gathered at the rail.
            fold = math.sin(2 * math.pi * folds * u + turn + 0.5 * math.sin(3 * v + turn)) * swing * (0.55 + 0.45 * v)
            x = x0 + (x1 - x0) * u + 0.02 * math.sin(5 * v + 9 * u)
            return (x, top + (low + 0.03 * math.sin(u * 13 + turn) - top) * v, 16 + fold + side * 0.012), fold / swing
        for i in range(across):
            for j in range(down):
                corners = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
                for side in (1, -1):
                    spots, tints = [], []
                    for a, b in corners:
                        p, fold = at(a, b, side)
                        spots.append(p)
                        v = b / down
                        t = 0.45 + 0.55 * (0.5 + 0.5 * fold * side)
                        c = [red[k] * t + (dust[k] - red[k]) * 0.35 * max(0, (v - 0.72) / 0.28) * t for k in range(3)]
                        c = [c[k] + (deep[k] - c[k]) * 0.6 * max(0, 1 - v * 7) for k in range(3)]
                        tints.append(tuple(c))
                    order = slice(None) if side > 0 else slice(None, None, -1)
                    lookup = dict(zip(spots, tints))
                    s.face(spots[order], lambda p, lookup=lookup: lookup[min(lookup, key=lambda q: math.dist(p, q))])
    drape(63.94, 64.95, 5, 0.09, 2.92, 0.06, 1)
    drape(64.9, 65.22, 4, 0.1, 2.92, 0.05, 2)
    drape(67.05, 68.0, 5, 0.09, 2.92, 0.06, 3)


start()
with tempfile.TemporaryDirectory() as folder:
    dummy(folder)
    mask(folder)
    iron, cloth = Shape(), Shape()
    marquee(iron)
    cage(iron)
    fittings(iron)
    curtains(cloth)
    settle(iron.build('iron', plain_material('iron'), 'edges'), 0.25, 0.5, 14)
    cloth.build('cloth', plain_material('cloth'), True)
    sheet = Shape()
    shroud(sheet)
    settle(sheet.build('shroud', plain_material('shroud'), True), 0.3, 0.4, 14)
    if '--look' not in sys.argv:
        export('house')
    else:
        from look import look
        if 'mask' in sys.argv:
            look(sys.argv[-1], eye=(55.5, -36, 1.4), to=(58.6, -27, 2.4), only=['mask'])
        elif 'blank' in sys.argv:
            look(sys.argv[-1], eye=(0.5, -1.0, 0.25), to=(0, 0, 0.18), only=['blank'])
        elif 'shroud' in sys.argv:
            look(sys.argv[-1], eye=(0.9, -3.6, 1.2), to=(0, 0, 1.1), only=['shroud'])
        else:
            look(sys.argv[-1], eye=(0.9, -2.2, 1.75), to=(0, 0, 1.45), only=['body'])
