# The grown-ups of the painted underworld. `ox` and `horse` used to slide out of
# the dark on rails: heads of papier-mache and torn robes over rusty iron. They
# stand on the ground facing south. `judge` stands behind the wire, over a book
# that dummy.ts makes. `upper`, `lower` and `fingers` hang from the shoulder, the
# elbow and the knuckles of his right arm, where dummy.ts turns them. All of it
# our own design, after no temple or shop in particular, without a word on it.
# From the project root:
#   blender --background --factory-startup --python assets/models/warders.py
# Writes game/public/assets/warders.glb. The same seed gives the same file. Add
# `-- --look <folder>` to draw them into that folder instead.
import math
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402
from common import export, pictured, smooth, start  # noqa: E402
from kit import Parts, bake, cushion, field3, loft, occlude, split, tube  # noqa: E402
from wear import GRIME, RUST, STAIN, blend, paint  # noqa: E402

rng = np.random.default_rng(83)
line = lambda d, w: smooth(w, w * 0.35, np.abs(d))


def ball(x, y, z, w, h, d, sides=16, rows=10):
    rings = []
    for u in np.linspace(-1.45, 1.45, rows):
        rings.append([(x + w * math.cos(u) * math.cos(t), y + h * math.sin(u), z + d * math.cos(u) * math.sin(t)) for t in np.arange(sides) * 2 * math.pi / sides])
    return loft(rings)


def oval(x, y, z, wide, deep, sides=24, square=0.9):
    ring = []
    for a in np.arange(sides) * 2 * math.pi / sides:
        c, s = math.cos(a), math.sin(a)
        ring.append((x + wide * math.copysign(abs(c) ** square, c), y, z + deep * math.copysign(abs(s) ** square, s)))
    return ring


def ring(points, r, sides=6):
    """A closed hoop through the points."""
    path, count, verts, faces = np.array(points, float), len(points), [], []
    middle = path.mean(0)
    for i in range(count):
        along = path[(i + 1) % count] - path[i - 1]
        along /= np.linalg.norm(along)
        out = path[i] - middle
        out -= along * out.dot(along)
        out /= np.linalg.norm(out)
        other = np.cross(along, out)
        verts += [path[i] + (out * math.cos(t) + other * math.sin(t)) * r for t in np.arange(sides) * 2 * math.pi / sides]
    for i in range(count):
        for k in range(sides):
            faces.append((i * sides + k, i * sides + (k + 1) % sides, (i + 1) % count * sides + (k + 1) % sides, (i + 1) % count * sides + k))
    return verts, faces


def cloth(parts, at, rows, columns, first, last, kind, lining, thick=0.006, gone=0.0):
    """A ragged sheet: `at(angle, row)` gives the outside and the way out. Its
    lower rows are missing here and there."""
    outer, inner = [], []
    for j in range(rows):
        for i in range(columns):
            t, up = i / (columns - 1), j / (rows - 1)
            if 0 < i < columns - 1:
                t += rng.uniform(-0.2, 0.2) / (columns - 1)
            if j == 0:
                up -= rng.uniform(-0.35, 0.75) / (rows - 1)
            p, out = at(first + (last - first) * t, up)
            outer.append(tuple(p))
            inner.append(tuple(np.array(p) - thick * np.array(out)))
    n, kept = rows * columns, set()
    for j in range(rows - 1):
        for i in range(columns - 1):
            if j > 2 or rng.random() > gone * (1 - j / 3):
                kept.add((j, i))
    faces, inside = [], []
    for j, i in sorted(kept):
        a, b = j * columns + i, (j + 1) * columns + i
        faces.append((a, a + 1, b + 1, b))
        inside.append((n + a, n + b, n + b + 1, n + a + 1))
        for beside, p, q in (((j - 1, i), a, a + 1), ((j, i + 1), a + 1, b + 1), ((j + 1, i), b + 1, b), ((j, i - 1), b, a)):
            if beside not in kept:
                inside.append((p, n + p, n + q, q))
    # Only what something is left of.
    used = {v: i for i, v in enumerate(sorted({v for f in faces + inside for v in f}))}
    everything, start_ = outer + inner, len(parts.points)
    parts.add([everything[v] for v in used], [tuple(used[v] for v in f) for f in faces], kind)
    parts.faces += [tuple(start_ + used[v] for v in f) for f in inside]
    parts.kinds += [lining] * len(inside)


def bow(made, turn, y, z):
    """Leans a shape forward round a place on its neck."""
    points, faces = made
    c, s = math.cos(turn), math.sin(turn)
    return [(px, y + (py - y) * c - (pz - z) * s, z + (py - y) * s + (pz - z) * c) for px, py, pz in points], faces


# ---- The two that were on rails.
HIDE, HORN, EYE, ROBE, LINING, IRON, HAIR, FIST, SASH, WOOD, MOUTH = range(11)
BESIDE = 3.0


def machine(parts, x0, horse):
    at = lambda *points: [(x0 + p[0], *p[1:]) for p in points]
    # A truck with four wheels, and what used to pull it.
    parts.add(*cushion(x0, 0.13, -0.02, 0.54, 0.045, 0.42, 0.008, 1), IRON)
    for side in (-1, 1):
        for z in (-0.16, 0.12):
            wheel = [[(x0 + side * (0.2 + o), 0.066 + r * math.sin(t), z + r * math.cos(t)) for t in np.arange(14) * math.pi / 7] for o, r in ((-0.018, 0.05), (-0.018, 0.062), (-0.008, 0.062), (-0.006, 0.05), (0.014, 0.05), (0.014, 0.02))]
            parts.add(*loft(wheel), IRON)
        # Legs of flat iron, with a bolt through each knee.
        parts.add(*tube(at((side * 0.13, 0.14, 0.0, 0.02, 0.02), (side * 0.15, 0.47, 0.05, 0.02, 0.02), (side * 0.12, 0.86, -0.02, 0.022, 0.022)), 7), IRON)
        parts.add(*ball(x0 + side * 0.15, 0.47, 0.05, 0.034, 0.034, 0.034, 8, 5), IRON)
    for gx, gy, r, teeth, turn in ((0.02, 0.27, 0.095, 14, 0.1), (-0.135, 0.255, 0.056, 9, 0.3)):
        gear = []
        for o, grow in ((0.0, 0.9), (0.0, 1), (0.02, 1), (0.02, 0.9)):
            gear.append([(x0 + gx + r * grow * (1.16 if k % 4 < 2 else 0.95) * math.cos(t + turn), gy + r * grow * (1.16 if k % 4 < 2 else 0.95) * math.sin(t + turn), 0.15 + o) for k, t in enumerate(np.arange(teeth * 4) * 2 * math.pi / (teeth * 4))])
        parts.add(*loft(gear), IRON)
        parts.add(*ball(x0 + gx, gy, 0.175, 0.022, 0.022, 0.014, 8, 5), IRON)
    # A spine and hoops where a chest would be.
    parts.add(*tube(at((0, 0.8, -0.05, 0.024, 0.024), (0, 1.2, -0.06, 0.022, 0.022), (0, 1.64, -0.03, 0.02, 0.02)), 8), IRON)
    for y, w, d in ((0.88, 0.17, 0.12), (1.03, 0.19, 0.13), (1.16, 0.2, 0.135), (1.29, 0.21, 0.13), (1.4, 0.2, 0.11)):
        parts.add(*ring([(x0 + w * math.sin(a), y + 0.015 * math.cos(a), -0.04 + d * math.cos(a)) for a in np.arange(18) * math.pi / 9], 0.0075, 5), IRON)
    parts.add(*tube(at((-0.3, 1.44, -0.04, 0.018, 0.018), (0, 1.47, -0.04, 0.02, 0.02), (0.3, 1.44, -0.04, 0.018, 0.018)), 7), IRON)
    # The robe hangs open down the front.
    table = ((0.42, 0.315, 0.235), (0.7, 0.285, 0.21), (0.98, 0.245, 0.17), (1.05, 0.25, 0.175), (1.25, 0.285, 0.18), (1.4, 0.31, 0.16), (1.47, 0.27, 0.13), (1.52, 0.17, 0.11))
    heights = np.array([r[0] for r in table])
    def robe(a, t):
        y = float(np.interp(t, np.linspace(0, 1, 11), (0.42, 0.52, 0.64, 0.78, 0.92, 1.02, 1.14, 1.27, 1.4, 1.47, 1.52))) + min(0, t) * 1.1
        w, d = np.interp(y, heights, [r[1] for r in table]), np.interp(y, heights, [r[2] for r in table])
        fold = 1 + 0.075 * float(smooth(1.1, 0.5, y)) * (math.sin(9 * a + x0) + 0.5 * math.sin(17 * a))
        out = np.array((math.sin(a) / w, 0, math.cos(a) / d))
        return np.array((x0 + w * fold * math.sin(a), y, -0.035 + d * fold * math.cos(a))), out / np.linalg.norm(out)
    cloth(parts, robe, 11, 31, 0.34, 2 * math.pi - 0.34, ROBE, LINING, gone=0.34)
    parts.add(*ring([(x0 + 0.262 * math.sin(a), 1.005 + 0.012 * math.sin(2 * a), -0.035 + 0.19 * math.cos(a)) for a in np.arange(26) * math.pi / 13], 0.021, 6), SASH)
    for dx, long in ((0.03, 0.34), (-0.035, 0.27)):
        end = []
        for t in np.linspace(0, 1, 6):
            px, y, z = x0 + dx + 0.03 * math.sin(3 * t + dx * 50), 1.0 - long * t, 0.17 + 0.02 * math.sin(4 * t)
            end.append([(px - 0.026, y, z), (px + 0.026, y - 0.01 * t, z + 0.004), (px + 0.026, y - 0.01 * t, z + 0.008), (px - 0.026, y, z + 0.005)])
        parts.add(*loft(end), SASH)
    # Sleeves that stop at the elbow, and then only the rods.
    for side in (-1, 1):
        held = side > 0
        hand = (0.4, 1.06, 0.17) if held else (-0.33, 0.96, 0.15)
        elbow = (side * 0.39, 1.16, -0.02)
        def sleeve(a, t, side=side, elbow=elbow):
            k = 1 - t
            c = np.array((x0 + side * 0.26, 1.43, -0.04)) * (1 - k) + np.array((x0 + elbow[0], elbow[1] - 0.03, elbow[2])) * k
            r = 0.07 + 0.035 * k + 0.008 * math.sin(5 * a)
            # A frame across the arm.
            along = np.array((elbow[0] - side * 0.26, elbow[1] - 1.43, 0.0))
            along /= np.linalg.norm(along)
            one = np.array((-along[1], along[0], 0.0))
            out = one * math.cos(a) + np.array((0, 0, 1.0)) * math.sin(a)
            return c + out * r, out
        cloth(parts, sleeve, 6, 13, 0, 2 * math.pi * side, ROBE, LINING, gone=0.3)
        parts.add(*tube(at((side * 0.28, 1.43, -0.04, 0.016, 0.016), (*elbow, 0.016, 0.016)), 7), IRON)
        parts.add(*ball(x0 + elbow[0], elbow[1], elbow[2], 0.032, 0.032, 0.032, 8, 5), IRON)
        for o in (-0.014, 0.014):
            parts.add(*tube(at((elbow[0] + o, elbow[1], elbow[2], 0.008, 0.008), (hand[0] + o, hand[1], hand[2] - 0.03, 0.008, 0.008)), 6), IRON)
        # A fist as big as a child's head, closed round what it holds.
        hx, hy, hz = hand
        parts.add(*ball(x0 + hx, hy, hz - 0.012, 0.047, 0.055, 0.045, 12, 8), FIST)
        for k in range(4):
            y = hy + 0.036 - 0.024 * k
            parts.add(*tube(at((hx + side * 0.04, y, hz - 0.01, 0.014, 0.014), (hx + side * 0.03, y, hz + 0.034, 0.014, 0.014), (hx - side * 0.012, y - 0.002, hz + 0.042, 0.013, 0.013), (hx - side * 0.036, y - 0.004, hz + 0.018, 0.01, 0.01)), 7), FIST)
    if not horse:
        # A fork as tall as he is.
        parts.add(*tube(at((0.395, 0.16, 0.19, 0.0125, 0.0125), (0.405, 1.1, 0.185, 0.0125, 0.0125), (0.41, 1.72, 0.18, 0.0115, 0.0115)), 8), WOOD)
        parts.add(*tube(at((0.41, 1.7, 0.18, 0.017, 0.017), (0.412, 1.78, 0.18, 0.014, 0.014), (0.413, 1.96, 0.18, 0.008, 0.008), (0.413, 2.02, 0.18, 0.002, 0.002)), 7), IRON)
        for s in (-1, 1):
            parts.add(*tube(at((0.412, 1.77, 0.18, 0.011, 0.011), (0.412 + s * 0.05, 1.775, 0.18, 0.011, 0.011), (0.412 + s * 0.076, 1.82, 0.18, 0.01, 0.01), (0.412 + s * 0.07, 1.96, 0.18, 0.002, 0.002)), 7), IRON)
    else:
        # A chain with an open ring, and nobody in it.
        for k in range(22):
            y = 1.02 - 0.026 * k
            link = []
            for a in np.arange(6) * math.pi / 3:
                u, v = 0.0105 * math.cos(a), 0.018 * math.sin(a)
                link.append((x0 + 0.4 + (u if k % 2 else 0) + 0.008 * math.sin(k), y + v, 0.215 + (0 if k % 2 else u)))
            parts.add(*ring(link, 0.0038, 3), IRON)
        parts.add(*tube([(x0 + 0.4 + 0.075 * math.sin(a), 0.37 - 0.075 * math.cos(a), 0.215 + 0.004 * (a - 6), 0.011, 0.011) for a in np.linspace(3.5, 8.9, 15)], 7), IRON)


def ox(parts):
    parts.melt([tube([(0, 1.44, -0.07, 0.12, 0.1), (0, 1.58, -0.05, 0.115, 0.1), (0, 1.72, -0.03, 0.1, 0.09)]), ball(0, 1.73, 0, 0.135, 0.125, 0.14),
                tube([(0, 1.73, 0.05, 0.11, 0.105), (0, 1.63, 0.19, 0.085, 0.082), (0, 1.57, 0.28, 0.083, 0.07)]), ball(0, 1.555, 0.285, 0.098, 0.062, 0.055),
                tube([(0, 1.63, 0.04, 0.07, 0.07), (0, 1.535, 0.17, 0.055, 0.045), (0, 1.5, 0.26, 0.06, 0.03)]), *[ball(s * 0.075, 1.795, 0.085, 0.055, 0.028, 0.045) for s in (-1, 1)],
                *[ball(s * 0.085, 1.66, 0.09, 0.045, 0.05, 0.06) for s in (-1, 1)], ball(0, 1.845, -0.01, 0.075, 0.04, 0.07)], HIDE, 0.012, 1900, 4)
    for s in (-1, 1):
        parts.add(*tube([(s * 0.085, 1.815, -0.01, 0.045, 0.045), (s * 0.17, 1.84, -0.015, 0.042, 0.042), (s * 0.255, 1.87, 0.0, 0.034, 0.034), (s * 0.305, 1.94, 0.025, 0.024, 0.024), (s * 0.305, 2.03, 0.05, 0.005, 0.005)], 10), HORN)
        parts.add(*tube([(s * 0.11, 1.755, -0.02, 0.022, 0.02), (s * 0.19, 1.745, -0.02, 0.04, 0.014), (s * 0.25, 1.715, -0.01, 0.03, 0.01), (s * 0.28, 1.69, 0.0, 0.006, 0.005)], 9), HIDE)
        parts.add(*ball(s * 0.083, 1.742, 0.108, 0.034, 0.029, 0.03, 14, 9), EYE)
    parts.add(*ring([(0.04 * math.cos(a), 1.515 + 0.045 * math.sin(a), 0.338 + 0.01 * math.sin(a)) for a in np.arange(18) * math.pi / 9], 0.0065, 6), IRON)


def horse(parts):
    x = BESIDE
    parts.melt([tube([(x, 1.42, -0.08, 0.105, 0.1), (x, 1.58, -0.07, 0.088, 0.1), (x, 1.74, -0.04, 0.078, 0.09)]), ball(x, 1.76, 0, 0.095, 0.11, 0.125),
                tube([(x, 1.76, 0.04, 0.086, 0.095), (x, 1.63, 0.19, 0.063, 0.07), (x, 1.5, 0.3, 0.052, 0.052)]), ball(x, 1.485, 0.315, 0.06, 0.05, 0.045),
                tube([(x, 1.67, 0.03, 0.065, 0.075), (x, 1.54, 0.16, 0.045, 0.045), (x, 1.44, 0.265, 0.045, 0.028)]), *[ball(x + s * 0.06, 1.805, 0.07, 0.035, 0.022, 0.05) for s in (-1, 1)],
                *[ball(x + s * 0.06, 1.68, 0.075, 0.035, 0.05, 0.06) for s in (-1, 1)]], HIDE, 0.011, 1800, 4)
    for s in (-1, 1):
        parts.add(*tube([(x + s * 0.05, 1.845, -0.03, 0.026, 0.02), (x + s * 0.066, 1.91, -0.025, 0.032, 0.016), (x + s * 0.07, 1.97, -0.012, 0.018, 0.01), (x + s * 0.066, 2.005, 0.0, 0.003, 0.003)], 9), HIDE)
        parts.add(*ball(x + s * 0.068, 1.752, 0.093, 0.026, 0.024, 0.027, 14, 9), EYE)
    # A mane of old rope, what is left of it.
    for k in range(40):
        t = rng.uniform(0, 1)
        y, z = 1.88 - 0.46 * t, 0.045 - 0.2 * t ** 0.6 - 0.02 * math.sin(3 * t)
        s, long = rng.choice((-1, 1)), rng.uniform(0.11, 0.22)
        out = rng.uniform(0.05, 0.1) + 0.03 * t
        parts.add(*tube([(x + s * 0.008, y, z, 0.008, 0.008), (x + s * out * 0.75, y + 0.012, z - 0.012, 0.009, 0.009), (x + s * out, y - long * 0.45, z + rng.uniform(-0.02, 0.01), 0.008, 0.008), (x + s * (out + rng.uniform(-0.015, 0.02)), y - long, z + rng.uniform(-0.03, 0.02), 0.003, 0.003)], 5), HAIR)
    for k in range(7):
        dx = (k - 3) * 0.011
        parts.add(*tube([(x + dx * 0.5, 1.88, 0.02, 0.008, 0.008), (x + dx, 1.87, 0.075, 0.009, 0.009), (x + dx * 1.6, 1.81, 0.118 + 0.004 * (k % 2), 0.008, 0.008), (x + dx * 2, 1.755 - 0.02 * (k % 3), 0.145, 0.003, 0.003)], 5), HAIR)


def warder_paint(p, n, kind):
    x, y, z = p.T
    second = x > BESIDE / 2
    x = x - BESIDE * second
    at = lambda k: kind == k
    c, h = np.zeros(p.shape), np.zeros(len(p))
    broad, middle, fine = field3(820, p, 5, 3), field3(821, p, 18, 3), field3(822, p, 75, 2)
    fx = np.abs(x)
    # Painted papier-mache. Dark round the eyes, pale along the nose.
    hide = np.where(second[:, None], paint(0x8a7c68), paint(0x4b3c33)) * (1 + 0.09 * middle + 0.05 * fine)[..., None]
    ex, ey, ez = np.where(second, 0.068, 0.083), np.where(second, 1.752, 1.742), np.where(second, 0.093, 0.108)
    socket = np.sqrt(((fx - ex) / 1.15) ** 2 + (y - ey) ** 2 + ((z - ez) * 0.7) ** 2)
    hide = blend(hide, paint(0x1e1714), 0.85 * smooth(0.062, 0.034, socket))
    hide = blend(hide, paint(0x8d3b30), 0.55 * line(socket - 0.056, 0.008))
    blaze = smooth(0.03, 0.012, fx + 0.004 * middle) * smooth(0.06, 0.11, z) * (n[:, 1] > 0)
    hide = blend(hide, np.where(second[:, None], paint(0xb9ac90), paint(0x7d6a55)), 0.6 * blaze)
    tip = np.where(second, smooth(0.25, 0.31, z), smooth(0.2, 0.27, z))
    hide = blend(hide, np.where(second[:, None], paint(0x574740), paint(0x8b7462)), 0.65 * tip)
    ny, nz = np.where(second, 1.505, 1.575), np.where(second, 0.345, 0.325)
    hole = np.sqrt(((fx - np.where(second, 0.029, 0.042)) / 1.2) ** 2 + (y - ny) ** 2 + ((z - nz) * 0.45) ** 2)
    hide = blend(hide, paint(0x120d0b), 0.95 * smooth(0.02, 0.012, hole))
    # The mouth is one long painted line with teeth in it.
    my = np.where(second, 1.455 + 0.42 * (0.34 - z), 1.525 + 0.25 * (0.33 - z))
    mouth = (z > np.where(second, 0.17, 0.15)) * 1.0
    hide = blend(hide, paint(0xb5a684), 0.85 * line(y - my, 0.013) * mouth * (np.abs((z * 52 + fx * 34) % 1 - 0.5) < 0.38))
    hide = blend(hide, paint(0x1a100d), 0.9 * np.maximum(line(y - my, 0.003), line(np.abs(y - my) - 0.014, 0.004)) * mouth)
    c[at(HIDE)] = hide[at(HIDE)]
    horn = blend(np.broadcast_to(paint(0x9b8a68), p.shape), paint(0x2e251d), np.clip(smooth(0.2, 0.31, fx) + 0.35 * line((fx * 1.3 + y) % 0.05 - 0.025, 0.006), 0, 1))
    c[at(HORN)] = horn[at(HORN)]
    # Bare white, like everyone's here.
    eye = np.broadcast_to(paint(0xd8d0bb), p.shape) * (1 + 0.03 * fine)[..., None]
    eye = blend(eye, paint(0x6c5a44), 0.5 * smooth(0.6, 1.8, middle + 0.5 * fine))
    c[at(EYE)] = eye[at(EYE)]
    a = np.arctan2(x, z + 0.035)
    weave = np.sin(a * 190) * np.sin(y * 620)
    robe = np.where(second[:, None], paint(0x6f3a30), paint(0x34474c)) * (1 + 0.08 * middle + 0.05 * weave)[..., None]
    # A wide band of cloud scrolls above the hem and down both edges.
    gold = paint(0x93804f)
    u, v = a * 0.28 / 0.1, (y - 0.63) / 0.1
    cell = np.hypot((u % 1 - 0.5) * 0.1, (y - 0.63))
    scroll = line((cell * 90 + 1.4 * np.arctan2(y - 0.63, (u % 1 - 0.5) * 0.1) / math.pi) % 1 - 0.5, 0.2) * (cell < 0.046)
    robe = blend(robe, gold, 0.6 * scroll)
    robe = blend(robe, gold, 0.65 * np.maximum(line(np.abs(y - 0.63) - 0.058, 0.005), line(np.abs(a) - 0.42, 0.022) * (y > 0.69)))
    robe = blend(robe, paint(0x9a8c6e), np.clip(0.28 + 0.2 * broad + 0.35 * smooth(0.3, 0.95, n[:, 1]), 0, 0.75))
    robe = blend(robe, GRIME, 0.65 * smooth(0.85, 0.45, y))
    c[at(ROBE)] = robe[at(ROBE)]
    c[at(LINING)] = (paint(0x4d4536) * (1 + 0.12 * middle + 0.1 * weave)[..., None])[at(LINING)]
    c[at(SASH)] = (np.where(second[:, None], paint(0x3c4a3f), paint(0x7b3a30)) * (1 + 0.1 * middle)[..., None])[at(SASH)]
    c[at(FIST)] = (np.where(second[:, None], paint(0x84735c), paint(0x574538)) * (1 + 0.08 * middle)[..., None])[at(FIST)]
    c[at(HAIR)] = (paint(0x2a231c) * (1 + 0.25 * middle)[..., None])[at(HAIR)]
    c[at(WOOD)] = (paint(0x5d4a35) * (1 + 0.15 * field3(824, p, (60, 4, 60), 2))[..., None])[at(WOOD)]
    iron = blend(np.broadcast_to(paint(0x3a3833), p.shape), RUST, np.clip(0.55 + 0.35 * middle + 0.2 * broad, 0, 1))
    iron = blend(iron, paint(0x4a3020), 0.6 * smooth(0.2, 1.3, fine + middle))
    c[at(IRON)] = iron[at(IRON)]
    # Where the paint came off there is newspaper, and the sheets come unstuck.
    paste = at(HIDE) | at(FIST)
    flake = 0.8 * middle + 0.45 * fine + 0.3 * broad
    bare = smooth(1.15, 1.22, flake) * smooth(0.045, 0.06, socket)
    print_ = paint(0xa29471) * (1 - 0.35 * (np.abs((y * 130) % 1 - 0.5) < 0.24) * (field3(825, p, 190, 1) > -0.4))[..., None]
    c = blend(c, print_, 0.92 * bare * paste)
    h += -0.0012 * bare * paste + 0.0006 * middle * paste + 0.0006 * weave * at(ROBE) + 0.0005 * fine * at(IRON)
    crease = np.abs(field3(826, p, 11, 2))
    h -= 0.0009 * smooth(0.1, 0, crease) * paste
    c = blend(c, c * 0.55, smooth(0.05, 0.01, crease) * paste)
    streak = field3(827, p, (18, 1.2, 18), 3)
    c = blend(c, paint(0x6b5a40), 0.4 * smooth(0.5, 1.9, streak) * ~at(EYE))
    c = blend(c, GRIME, 0.16 + 0.12 * smooth(0, 2, broad) - 0.1 * at(EYE))
    c = blend(c, paint(0x8d8570), 0.3 * smooth(0.5, 1, n[:, 1]) * ~at(EYE))
    return np.clip(c, 0, 1), h


# ---- The judge. Bent over his book, he looks at nobody.
FACE, HAT, BEARD, GOWN, BELT, BOOT, INNER, PALM = range(8)
NECK = (1.74, -0.06)
LEAN = 0.34


def face():
    points, faces, sides, rows = [], [], 30, 24
    for j in range(1, rows):
        t = math.pi * j / rows
        for k in range(sides):
            a = 2 * math.pi * k / sides
            d = np.array((math.sin(t) * math.sin(a), math.cos(t), math.sin(t) * math.cos(a)))
            x, y, z = d * np.array((0.108, 0.15, 0.118))
            x *= 1 - 0.3 * float(smooth(-0.01, -0.15, y)) + 0.08 * math.exp(-((y + 0.012) / 0.03) ** 2)
            front = max(0.0, d[2])
            bump = lambda cx, cy, wx, wy: math.exp(-((x - cx) / wx) ** 2 - ((y - cy) / wy) ** 2) * (front > 0)
            z += 0.04 * bump(0, -0.022, 0.016, 0.024) + 0.02 * bump(0, 0.015, 0.012, 0.03)
            z += 0.02 * (bump(0.043, 0.047, 0.03, 0.013) + bump(-0.043, 0.047, 0.03, 0.013)) + 0.012 * (bump(0.062, -0.018, 0.026, 0.018) + bump(-0.062, -0.018, 0.026, 0.018))
            z -= 0.012 * (bump(0.042, 0.02, 0.024, 0.014) + bump(-0.042, 0.02, 0.024, 0.014)) + 0.008 * (bump(0.05, -0.06, 0.02, 0.025) + bump(-0.05, -0.06, 0.02, 0.025))
            points.append((x, y + 1.86, z))
    points += [(0, 2.01, 0), (0, 1.71, 0)]
    for j in range(rows - 2):
        for k in range(sides):
            a, b = j * sides + k, j * sides + (k + 1) % sides
            faces.append((a, a + sides, b + sides, b))
    top, low = len(points) - 2, len(points) - 1
    for k in range(sides):
        faces += [(top, k, (k + 1) % sides), (low, (rows - 2) * sides + (k + 1) % sides, (rows - 2) * sides + k)]
    return points, faces


def judge():
    parts = Parts()
    up = lambda made, kind: parts.add(*bow(made, LEAN, *NECK), kind)
    up(face(), FACE)
    for side in (-1, 1):
        up(loft([[(side * (0.104 + 0.012 * s), 1.85 + 0.036 * r * math.sin(t), -0.01 + 0.019 * r * math.cos(t)) for t in np.arange(10) * math.pi / 5] for s, r in ((0, 1), (1, 0.95), (1.3, 0.6))]), FACE)
    # A hat of black gauze: a band, a higher back and a flat wing on each side.
    up(loft([oval(0, y, z, w, d, 28, 1) for y, z, w, d in ((1.915, -0.006, 0.114, 0.122), (1.917, -0.006, 0.12, 0.128), (1.975, -0.008, 0.12, 0.127), (2.01, -0.012, 0.113, 0.118), (2.024, -0.014, 0.08, 0.085))]), HAT)
    up(loft([oval(0, y, z, w, d, 24, 0.9) for y, z, w, d in ((1.98, -0.062, 0.092, 0.06), (2.03, -0.066, 0.094, 0.06), (2.068, -0.07, 0.082, 0.05), (2.083, -0.072, 0.05, 0.03))]), HAT)
    for side in (-1, 1):
        wing = []
        for t in np.linspace(0, 1, 9):
            x, tall = side * (0.1 + 0.25 * t), 0.006 + 0.03 * float(smooth(0.15, 0.6, t)) * float(math.sqrt(max(0.02, 1 - max(0, t - 0.8) ** 2 * 24)))
            y, z = 1.95 - 0.02 * t * t + 0.008 * side * t, -0.105
            wing.append([(x, y - tall, z - 0.003), (x, y - tall, z + 0.003), (x, y + tall, z + 0.003), (x, y + tall, z - 0.003)])
        up(loft(wing), HAT)
    # Five thin beards of horsehair: lip, cheeks and chin.
    for dx, y0, z0, long, wide in ((-0.03, 1.795, 0.125, 0.2, 0.013), (0.03, 1.795, 0.125, 0.185, 0.013), (-0.078, 1.8, 0.07, 0.24, 0.016), (0.078, 1.8, 0.07, 0.25, 0.016), (0, 1.735, 0.1, 0.3, 0.03)):
        x1, y1, z1 = bow(([(dx, y0, z0)], []), LEAN, *NECK)[0][0]
        for k in range(3 if dx else 5):
            o = (k - (1 if dx else 2)) * wide * 0.5
            strand = []
            for t in np.linspace(0, 1, 6):
                strand.append((x1 + o * (1 + 0.5 * math.sin(2.4 * t)) + 0.1 * dx * t + 0.006 * math.sin(7 * t + k), y1 - long * t * (1 - 0.07 * (k % 2)), z1 + 0.012 * math.sin(2.2 * t) + 0.004 * (k % 2), wide * 0.36 * (1 - 0.85 * t) + 0.0006, 0.005 * (1 - 0.8 * t) + 0.0006))
            parts.add(*tube(strand, 6), BEARD)
    # A wide round collar, white under it, and the gown down to the floor.
    gown = [oval(0, y, z, w, d, 40, sq) for y, z, w, d, sq in (
        (0.045, -0.08, 0.3, 0.185, 0.9), (0.05, -0.08, 0.31, 0.195, 0.9), (0.3, -0.08, 0.292, 0.185, 0.9), (0.6, -0.08, 0.272, 0.172, 0.88), (0.94, -0.08, 0.25, 0.155, 0.86), (1.02, -0.08, 0.25, 0.155, 0.84),
        (1.2, -0.08, 0.28, 0.158, 0.8), (1.4, -0.075, 0.325, 0.152, 0.76), (1.54, -0.06, 0.36, 0.135, 0.78), (1.61, -0.045, 0.36, 0.112, 0.86), (1.655, -0.045, 0.3, 0.092, 0.95), (1.69, -0.05, 0.18, 0.085, 1), (1.715, -0.055, 0.105, 0.082, 1))]
    for j, row in enumerate(gown[:5]):
        for k, (x, y, z) in enumerate(row):
            a = 2 * math.pi * k / 40
            s = 1 + 0.05 * (1 - y / 0.95) * (math.sin(8 * a + 1) + 0.5 * math.sin(13 * a))
            row[k] = (x * s, y, -0.08 + (z + 0.08) * s)
    parts.add(*loft(gown), GOWN)
    parts.add(*loft([oval(0, y, z, w, d, 18, 1) for y, z, w, d in ((1.68, -0.05, 0.07, 0.066), (1.735, -0.05, 0.078, 0.07), (1.745, -0.05, 0.07, 0.062), (1.8, -0.03, 0.05, 0.05))]), INNER)
    parts.add(*ring([(0.285 * math.cos(a), 1.0 - 0.022 * max(0, math.sin(a)), -0.08 + 0.178 * math.sin(a)) for a in np.arange(32) * math.pi / 16], 0.014, 6), BELT)
    for a in np.radians((40, 62, 90, 118, 140)):
        parts.add(*cushion(0.285 * math.cos(a), 1.0 - 0.022 * math.sin(a), -0.08 + 0.184 * math.sin(a), 0.044, 0.04, 0.02, 0.005, 1), BELT)
    for side in (-1, 1):
        parts.add(*cushion(side * 0.11, 0.035, 0.08, 0.1, 0.07, 0.2, 0.02, 2), BOOT)
    # The arm in three, each hanging from its own joint, set well apart.
    parts.add(*loft([oval(2, y, 0, w, d, 18, 1) for y, w, d in ((0.06, 0.03, 0.035), (0.048, 0.054, 0.058), (0.015, 0.07, 0.076), (-0.06, 0.07, 0.077), (-0.18, 0.066, 0.072), (-0.3, 0.064, 0.068), (-0.335, 0.056, 0.06), (-0.345, 0.035, 0.036))]), GOWN)
    parts.add(*loft([oval(3, y, z, w, d, 18, 1) for y, z, w, d in ((0.035, 0, 0.03, 0.032), (0.022, 0, 0.054, 0.058), (-0.03, 0, 0.061, 0.064), (-0.11, -0.005, 0.066, 0.074), (-0.185, -0.016, 0.072, 0.09), (-0.19, -0.016, 0.068, 0.086), (-0.15, -0.01, 0.045, 0.05))]), GOWN)
    parts.add(*loft([oval(3, y, z, w, d, 14, 1) for y, z, w, d in ((-0.13, 0, 0.032, 0.034), (-0.2, 0, 0.036, 0.036), (-0.205, 0, 0.032, 0.032), (-0.18, 0, 0.02, 0.02))]), INNER)
    parts.add(*loft([oval(3, y, 0, w, d, 14, 0.9) for y, w, d in ((-0.17, 0.026, 0.022), (-0.235, 0.025, 0.02), (-0.262, 0.033, 0.019), (-0.295, 0.04, 0.018), (-0.318, 0.04, 0.015), (-0.327, 0.033, 0.01))]), PALM)
    parts.add(*tube([(2.968, -0.252, 0.004, 0.011, 0.011), (2.956, -0.272, 0.012, 0.0125, 0.0125), (2.952, -0.295, 0.017, 0.0105, 0.0105), (2.951, -0.318, 0.02, 0.0095, 0.0095), (2.951, -0.326, 0.0205, 0.005, 0.005)], 10), PALM)
    for i in range(4):
        x, long = 3.97 + i * 0.02, (0.078, 0.089, 0.084, 0.068)[i]
        parts.add(*tube([(x, 0.012, 0, 0.0092, 0.0092), (x, -long * 0.45, 0.001, 0.0096, 0.0096), (x, -long * 0.8, 0.003, 0.008, 0.008), (x, -long * 0.96, 0.004, 0.006, 0.006), (x, -long, 0.0045, 0.003, 0.003)], 9), PALM)
    made = parts.build('judge', 50, outward=True)
    occlude(made, 0.3, 0.32)
    return made


def judge_paint(p, n, kind):
    x, y, z = p.T
    body = x < 1
    at = lambda k: kind == k
    c, h = np.zeros(p.shape), np.zeros(len(p))
    broad, middle, fine = field3(840, p, 5, 3), field3(841, p, 18, 3), field3(842, p, 75, 2)
    # Back to where the face was before it was bent down.
    cs, sn = math.cos(LEAN), math.sin(LEAN)
    fy = (y - NECK[0]) * cs + (z - NECK[1]) * sn + NECK[0] - 1.86
    fz = -(y - NECK[0]) * sn + (z - NECK[1]) * cs + NECK[1]
    fx = np.abs(x)
    front = smooth(0.02, 0.05, fz)
    skin = np.broadcast_to(paint(0x9a8468), p.shape) * (1 + 0.05 * middle + 0.03 * fine)[..., None]
    skin = blend(skin, paint(0x6c4a38), 0.5 * front * (smooth(0.05, 0.02, np.hypot(fx - 0.06, fy + 0.035)) + smooth(0.03, 0.0, np.abs(fy - 0.085)) * 0.5))
    ex, lid = (fx - 0.043) / 0.027, fy - 0.017 - 0.16 * (fx - 0.043)
    high, low = 0.0115 * np.sqrt(np.clip(1 - ex ** 2, 0, 1)), -0.009 * np.sqrt(np.clip(1 - ex ** 2, 0, 1))
    within = (np.abs(ex) < 1) * front
    skin = blend(skin, paint(0x2b1d17), 0.6 * front * smooth(0.034, 0.016, np.hypot(fx - 0.043, fy - 0.018)))
    skin = blend(skin, paint(0xe2dac5), within * smooth(high + 0.001, high - 0.001, lid) * smooth(low - 0.001, low + 0.001, lid))
    skin = blend(skin, paint(0x15100e), 0.95 * (np.abs(ex) < 1) * front * line(lid - high, 0.003))
    skin = blend(skin, paint(0x15100e), 0.7 * (np.abs(ex) < 1) * front * line(lid - low, 0.0016))
    brow = fy - 0.047 - 0.55 * (fx - 0.03) + 3.5 * (fx - 0.045) ** 2
    skin = blend(skin, paint(0x17110f), 0.95 * front * line(brow, 0.0105 * np.clip(1.3 - np.abs(fx - 0.05) / 0.036, 0, 1) + 1e-5) * (np.abs(fx - 0.05) < 0.042))
    skin = blend(skin, paint(0x3b2419), 0.7 * front * (line(fx - 0.008 - 0.1 * np.abs(fy - 0.07), 0.0025) * (np.abs(fy - 0.072) < 0.022) + line(np.hypot(fx - 0.03, fy + 0.03) - 0.035, 0.003) * (fx > 0.03) * (fy < -0.02)))
    skin = blend(skin, paint(0x5c2a22), 0.8 * front * smooth(0.007, 0.004, np.hypot(fx * 0.28, fy + 0.073)))
    c[at(FACE) | at(PALM)] = skin[at(FACE) | at(PALM)]
    c[at(PALM)] = (paint(0xa18b6e) * (1 + 0.05 * middle)[..., None])[at(PALM)]
    gauze = np.sin(x * 1500) * np.sin(y * 1500)
    c[at(HAT)] = (paint(0x1d1a18) * (1 + 0.2 * gauze + 0.15 * middle)[..., None])[at(HAT)]
    c[at(HAT)] = blend(c, paint(0x8e7a45), 0.7 * line(fy - 0.061, 0.005))[at(HAT)]
    c[at(BEARD)] = (paint(0x2c2622) * (1 + 0.3 * middle)[..., None])[at(BEARD)]
    c[at(BOOT)] = (np.where((y < 0.025)[:, None], paint(0x9a8f75), paint(0x1f1c1b)))[at(BOOT)]
    c[at(INNER)] = (paint(0xa99d80) * (1 + 0.08 * middle)[..., None])[at(INNER)]
    gold = paint(0x95803f) * 1.06
    c[at(BELT)] = np.where((np.abs(fine) < 0.9)[:, None], gold * 0.9, paint(0x3c2c20))[at(BELT)]
    weave = np.sin(x * 800) * np.sin(y * 800) + 0.5 * field3(843, p, 60, 2)
    gown = np.broadcast_to(paint(0x6a2f29), p.shape) * (0.97 + 0.05 * weave + 0.08 * middle)[..., None]
    ahead = (z > -0.05) * body
    # A square of clouds over waves on the chest. No animal and no word in it.
    sx, sy = x / 0.105, (y - 1.33) / 0.105
    square = np.maximum(np.abs(sx), np.abs(sy))
    patch = np.broadcast_to(paint(0x2d4046), p.shape).copy()
    for k, row in enumerate((-0.85, -0.6, -0.35)):
        away = np.hypot(((sx * 2.5 + 0.5 * (k % 2)) % 1 - 0.5) * 0.8, (sy - row) * 2)
        patch = blend(patch, gold, 0.75 * (line(away - 0.42, 0.07) + line(away - 0.24, 0.06)).clip(0, 1) * (sy > row) * (sy < row + 0.26))
    for cx, cy, r in ((-0.5, 0.35, 0.24), (0.42, 0.5, 0.26), (0.0, 0.12, 0.2), (0.7, 0.0, 0.16), (-0.15, 0.72, 0.17)):
        d = np.hypot(sx - cx, (sy - cy) * 1.25)
        patch = blend(patch, paint(0xa79a78), 0.65 * (d < r) * line((d / r * 2.1 + np.arctan2(sy - cy, sx - cx) / 6.283) % 1 - 0.5, 0.22))
    patch = blend(patch, gold, line(square - 0.93, 0.07))
    gown = np.where(((square < 1) & ahead)[:, None], patch, gown)
    # Scrolls round the hem and on the wide cuffs.
    hem = (body & (np.abs(y - 0.2) < 0.06)) | (at(GOWN) & (x > 2.5) & (np.abs(y + 0.15) < 0.026))
    a = np.arctan2(x - 3 * (x > 2.5), z)
    gown = blend(gown, paint(0x2f3c40), 0.8 * hem)
    gown = blend(gown, gold, 0.6 * hem * line(np.sin(a * 14) * 0.5 - (y - 0.2) * 14 * body - (y + 0.15) * 26 * ~body, 0.28))
    gown = blend(gown, paint(0x8d8068), np.clip(0.2 + 0.18 * broad + 0.45 * smooth(0.3, 0.9, n[:, 1]), 0, 0.72))
    gown = blend(gown, GRIME, 0.5 * smooth(0.6, 0.1, y) * body)
    c[at(GOWN)] = gown[at(GOWN)]
    # Paint off the pasted parts, damp through the cloth and dust on all of it.
    paste = at(FACE) | at(PALM)
    clear = smooth(0.026, 0.036, np.hypot(fx - 0.043, fy - 0.017))
    flake = 0.8 * middle + 0.45 * fine + 0.3 * broad
    bare = smooth(1.25, 1.32, flake) * clear * paste
    c = blend(c, paint(0xa5977a), 0.85 * bare)
    crease = np.abs(field3(846, p, 12, 2))
    c = blend(c, c * 0.5, smooth(0.045, 0.01, crease) * clear * paste)
    h += -0.0009 * bare - 0.0008 * smooth(0.08, 0, crease) * paste + (0.0025 * field3(844, p * np.array((1, 0.3, 1)), 9, 2) + 0.0003 * weave) * at(GOWN)
    c = blend(c, STAIN, 0.35 * smooth(0.5, 1.8, field3(845, p, (16, 1.2, 16), 3)))
    c = blend(c, paint(0x8d8570), 0.35 * smooth(0.45, 1, n[:, 1]) * ~paste)
    c = blend(c, GRIME, 0.12 + 0.1 * smooth(0, 2, broad))
    return np.clip(c, 0, 1), h


start()
with tempfile.TemporaryDirectory() as folder:
    parts = Parts()
    ox(parts)
    horse(parts)
    machine(parts, 0.0, False)
    machine(parts, BESIDE, True)
    pair = parts.build('pair', 50, outward=True)
    occlude(pair, 0.35, 0.3, 32)
    colour, height, metres = bake(pair, warder_paint)
    pair.data.materials.append(pictured('warders', colour, height, metres, metres, folder, 78))
    split(pair, {'ox': (-1, 1.5, (0, 0, 0)), 'horse': (1.5, 4.5, (BESIDE, 0, 0))})
    made = judge()
    colour, height, metres = bake(made, judge_paint)
    made.data.materials.append(pictured('judge', colour, height, metres, metres, folder, 80))
    split(made, {'judge': (-1, 1, (0, 0, 0)), 'upper': (1.5, 2.5, (2, 0, 0)), 'lower': (2.5, 3.5, (3, 0, 0)), 'fingers': (3.5, 4.5, (4, 0, 0))})
    import bpy
    for thing in bpy.data.objects:
        if thing.type == 'MESH':
            thing.data.calc_loop_triangles()
            spots = [v.co for v in thing.data.vertices]
            print('MODEL', thing.name, len(thing.data.loop_triangles), [round(min(v[i] for v in spots), 3) for i in range(3)], [round(max(v[i] for v in spots), 3) for i in range(3)])
    if '--look' not in sys.argv:
        export('warders')
    else:
        from mathutils import Vector
        from look import look
        out = Path(sys.argv[-1])
        out.mkdir(parents=True, exist_ok=True)
        scene = bpy.context.scene
        look(str(out / 'setup.png'), only=['ox'])
        (out / 'setup.png').unlink()
        quick, camera = scene.render, scene.camera
        scene.cycles.samples, camera.data.lens = 24, 62
        quick.resolution_x, quick.resolution_y = 600, 900
        quick.image_settings.file_format = 'JPEG'
        for who in ('ox', 'horse', 'judge'):
            for thing in bpy.data.objects:
                if thing.type == 'MESH':
                    thing.hide_render = thing.name != who
            for view, eye, to in (('whole', (0.9, -4.2, 1.25), (0, 0, 1.02)), ('face', (0.25, -1.35, 1.45), (0, 0, 1.72))):
                camera.location = eye
                camera.rotation_euler = (Vector(to) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
                quick.filepath = str(out / f'{who}-{view}.jpg')
                bpy.ops.render.render(write_still=True)
