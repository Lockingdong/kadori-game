# The octopus: `body` with the origin in the middle on the ground, `arm` one of
# the eight, reaching south from the same origin, and one cabin in two parts,
# `cabin` and `tub`, white for models.ts to colour. The origin of a cabin is
# where it hangs from the arm, with its back to the north. From the project root:
#   blender --background --factory-startup --python assets/models/octopus.py
# Writes game/public/assets/octopus.glb. The same seed gives the same file.
# The line of the arm, the hook and the lap bar follow octopus.ts, where the
# piece is held against the bar.
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402
from common import DECK, Shape, boards, export, flat, hose, lathe, linear, mix, plain_material, ring, smooth, start, worn  # noqa: E402

IVORY, GOLD, IRON, BLUE, TAN, RED = map(linear, (0xdccda9, 0xb58a45, 0x34424a, 0x35568c, 0xa88d68, 0x98392f))
ivory, gold, iron, blue, tan = flat(IVORY), flat(GOLD, 0.15), flat(IRON, 0.35), flat(BLUE), flat(TAN)
white = flat((0.95, 0.95, 0.95))
HOOK = 2.5


def body(material):
    made = Shape()
    ring(made, 7.8, 0, 7.8, 0.4, None, pick=lambda i: blue if i // 2 % 2 else ivory)
    ring(made, 7.8, 0.4, 7.82, 0.46, gold)
    ring(made, 7.82, 0.46, 7.65, DECK, iron)
    boards(made, 7.65, 5.4, 3.2, 1)
    # The post, behind the sign, and the collar the arms come out of.
    ring(made, 1.15, DECK, 1.15, 0.74, iron, 16)
    ring(made, 1.08, 0.74, 1.08, 3.0, None, 16, lambda i: flat(RED) if i % 2 else ivory)
    lathe(made, [(1.08, 3.0), (1.75, 3.2), (2.04, 3.42), (2.08, 3.8), (2.0, 4.14)], blue, 32)
    lathe(made, [(2.0, 4.14), (2.08, 4.18), (2.08, 4.26), (1.95, 4.3)], gold, 32)
    # The head: a dome with pale spots, dark where the rain runs off it.
    spots = [(0.4, 5.1, 0.34), (1.5, 5.4, 0.26), (2.3, 4.95, 0.3), (3.4, 5.35, 0.36), (4.3, 4.95, 0.24), (5.2, 5.3, 0.32), (5.9, 4.85, 0.2)]
    def skin(p):
        tone = worn(IVORY, p, damp=False)
        for turn, y, r in spots:
            wide = 1.97 * math.sqrt(max(0, 1 - ((y - 4.2) / 1.8) ** 2))
            away = math.dist(p, (wide * math.sin(turn), y, wide * math.cos(turn)))
            tone = mix(tone, TAN, 0.8 * float(smooth(r, r - 0.09, away)))
        return tone
    dome = [(1.95 * math.cos(t), 4.3 + 1.7 * math.sin(t)) for t in np.linspace(0, math.pi / 2, 17)]
    lathe(made, dome, skin, 48)
    made.build('body', material, 'edges')


def bend(points, steps):
    """A smooth line through the points, as THREE.CatmullRomCurve3 draws it."""
    points = [np.array(p, float) for p in points]
    ends = [2 * points[0] - points[1], *points, 2 * points[-1] - points[-2]]
    line = []
    for a, b, c, d in zip(ends, ends[1:], ends[2:], ends[3:]):
        # Knots by the root of the distance, so tight curls do not overshoot.
        k = np.cumsum([0, *(math.sqrt(np.linalg.norm(q - p)) for p, q in ((a, b), (b, c), (c, d)))])
        for t in np.linspace(k[1], k[2], steps, endpoint=False):
            along = lambda p, q, i, j: ((k[j] - t) * p + (t - k[i]) * q) / (k[j] - k[i])
            p, q, r = along(a, b, 0, 1), along(b, c, 1, 2), along(c, d, 2, 3)
            line.append(along(along(p, q, 0, 2), along(q, r, 1, 3), 1, 2))
    return line + [points[-1]]


def arm(material):
    made = Shape()
    line = bend([(0, y, z) for z, y in ((1.5, 3.1), (3, 4.1), (4.7, 3.7), (5.7, 2.5), (6.7, 2.35), (7.1, 3.1), (6.5, 3.6), (6.1, 3.2))], 5)
    share = np.linspace(0, 1, len(line))
    thick = [0.27 - 0.1 * float(smooth(0, 0.6, s)) - 0.1 * float(smooth(0.55, 1, s)) for s in share]
    hose(made, line, thick, ivory, 10)
    # The tip is closed. Everything else ends inside the collar.
    made.rod(line[-1], line[-1] + (line[-1] - line[-2]) * 0.4, thick[-1], ivory, 10, 0.004)
    # Suckers along the side that curls inwards, smaller towards the tip.
    for i in range(3, len(line) - 1):
        along = line[i + 1] - line[i - 1]
        along /= np.linalg.norm(along)
        under = np.cross((1, 0, 0), along)
        for side in (-1, 1):
            out = under * 0.92 + np.array((side * 0.4, 0, 0))
            out /= np.linalg.norm(out)
            base = line[i] + out * thick[i] * 0.9
            size = 0.34 * thick[i]
            made.rod(base, base + out * thick[i] * 0.28, size, tan, 7, size * 0.75)
            tip = base + out * thick[i] * 0.28
            a = np.cross(out, along)
            a /= np.linalg.norm(a)
            b = np.cross(out, a)
            made.face([tuple(tip + size * 0.75 * (a * math.cos(t) + b * math.sin(t))) for t in np.arange(7) * 2 * math.pi / 7], flat(tuple(c * 0.55 for c in TAN)))
    made.build('arm', material, 'edges')


def cabin(material):
    frame, tub = Shape(), Shape()
    # The hook and a yoke down to both sides of the rim.
    lathe(frame, [(0, -0.2), (0.12, -0.16), (0.15, -0.08), (0.12, 0), (0, 0.04)], iron, 10)
    for side in (-1, 1):
        hose(frame, [(side * 0.05, -0.08, 0), (side * 0.6, -0.42, 0), (side * 0.95, -0.8, 0), (side * 1.0, -1.31, 0)], [0.05] * 4, iron, 6)
        # What holds the lap bar.
        frame.rod((side * 0.55, -0.8, 0.64), (side * 0.74, -1.31, 0.68), 0.022, iron, 6)
    frame.block(0, -0.8, 0.64, 1.14, 0.05, 0.05, iron)
    # Low enough that the piece shows over the rim from right underneath.
    lathe(tub, [(0, -1.94), (0.42, -1.93), (0.78, -1.82), (0.97, -1.6), (1.03, -1.34)], white, 24)
    lathe(frame, [(1.03, -1.34), (1.05, -1.3), (1.02, -1.27), (0.98, -1.3)], gold, 24)
    lathe(frame, [(0.98, -1.3), (0.92, -1.58), (0.7, -1.76), (0, -1.78)], flat(IVORY), 24)
    # The bench and the curved back, on the north side.
    count, first, last = 12, 0.62 * math.pi, 1.38 * math.pi
    at = lambda i, r, y: (r * math.sin(first + (last - first) * i / count), y, r * math.cos(first + (last - first) * i / count))
    high = lambda i: -1.18 + 0.68 * math.sin(math.pi * i / count) ** 0.5
    for i in range(count):
        n = i + 1
        frame.face([at(i, 0.92, -1.46), at(n, 0.92, -1.46), at(n, 0.4, -1.48), at(i, 0.4, -1.48)], tan)
        frame.face([at(i, 0.4, -1.48), at(i, 0.4, -1.77), at(n, 0.4, -1.77), at(n, 0.4, -1.48)][::-1], tan)
        tub.face([at(i, 1.0, -1.29), at(n, 1.0, -1.29), at(n, 0.99, high(n)), at(i, 0.99, high(i))], white)
        tub.face([at(n, 0.93, -1.29), at(i, 0.93, -1.29), at(i, 0.93, high(i)), at(n, 0.93, high(n))], white)
        frame.face([at(i, 1.0, high(i)), at(n, 1.0, high(n)), at(n, 0.92, high(n)), at(i, 0.92, high(i))], gold)
    frame.build('cabin', material, 'edges')
    tub.build('tub', material, 'edges')


start()
plain = plain_material()
body(plain)
arm(plain)
cabin(plain)
export('octopus')
