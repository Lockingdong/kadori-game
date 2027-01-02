# The entrance: pillars, awnings, booth, west wing, shutter and exit walls.
# From the project root:
#   blender --background --factory-startup --python assets/models/entrance.py
# Writes game/public/assets/entrance.glb. The same seed gives the same file.
# `pillar`, `awning` and `torn` are single pieces with the origin at the middle
# of the base. `brick`, `paint` and `glass` are where they stand, measured from
# x 0, z 0 on the paving. Sizes follow the collision walls in entrance.ts, which
# also covers the booth in the shared plaster.
import math
import random
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from mathutils import noise  # noqa: E402
from common import (ACROSS, BRICK, COURSE, SEED, UP, Shape, brick_material, export, hose, linear, mix, plain_material,  # noqa: E402
                    smooth, start, weather, worn)

IVORY, IRON, TEAL, STONE, RED = map(linear, (0xe2cfa6, 0x3a474d, 0x497778, 0x82756e, 0x96392e))
GLASS, DUST = linear(0x1c2529), linear(0x5d625c)
ivory = lambda p: worn(IVORY, p)
iron = lambda p: worn(IRON, p, rust=0.45)
teal = lambda p: worn(TEAL, p)
ribbed = lambda p: worn(TEAL, p, rust=0.08)
stone = lambda p: worn(STONE, p)
red = lambda p: worn(RED, p)
GREEN = linear(0x4d5a34)
moss = lambda p: tuple(c * (0.85 + 0.5 * noise.noise((p[0] * 9, p[1] * 9, p[2] * 9))) for c in GREEN)
# Seen through dirty glass, where little light gets in.
inside = lambda colour, level=0.42: lambda p: tuple(level * c for c in worn(colour, p, damp=False))




def notched(wall, x, z, low, high, side, height):
    """One course of a pillar without the brick at a corner on the south side."""
    cut, deep = BRICK * (0.5 if round(low / COURSE) % 2 else 0.8), 0.07
    corners = [(-x, z), (x, z), (x, -z), (-x, -z)]
    tint = lambda p: weather(p, height)
    broken = lambda p: tuple(0.62 * c for c in weather(p, height))
    places = lambda u0, u1: [(u0 / ACROSS, low / COURSE / UP), (u1 / ACROSS, low / COURSE / UP),
                             (u1 / ACROSS, high / COURSE / UP), (u0 / ACROSS, high / COURSE / UP)]
    def strip(a, b, u0, u1, colour):
        wall.face([(a[0], low, a[1]), (b[0], low, b[1]), (b[0], high, b[1]), (a[0], high, a[1])], colour, places(u0, u1))
    shift = 0.0
    for i in range(4):
        a, b = corners[i], corners[(i + 1) % 4]
        length = math.dist(a, b)
        bricks = round(length / BRICK * 2) / 2
        at = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        # The missing brick lies along the long side, its end on the south face.
        t0, t1 = 0.0, 1.0
        if side > 0:
            if i == 0: t1 = 1 - deep / length
            if i == 1: t0 = cut / length
        else:
            if i == 3: t1 = 1 - cut / length
            if i == 0: t0 = deep / length
        strip(at(t0), at(t1), bricks * t0 + shift, bricks * t1 + shift, tint)
        shift = (shift + bricks + 0.5) % 1
    near, far = side * (x - deep), side * x
    across, along = ((near, z), (near, z - cut)), ((near, z - cut), (far, z - cut))
    for a, b in (across, along):
        if side < 0:
            a, b = b, a
        strip(a, b, 0.2, 0.7, broken)
    # The bed it lay on, and the bottom of the brick above.
    square = [(near, z), (far, z), (far, z - cut), (near, z - cut)]
    if side < 0:
        square.reverse()
    for y, turn in ((low, False), (high, True)):
        ring = [(px, y, pz) for px, pz in square]
        wall.face(ring[::-1] if turn else ring, lambda p: (0.42, 0.4, 0.37), [(0.02, 0.3 / UP)] * 4)


def pillar(material):
    wall = Shape(pictured=True)
    x, z, out, height = 0.32, 1.5, 0.025, 50 * COURSE
    foot, head = 3 * COURSE, 46 * COURSE
    wall.walls(-x - out, x + out, -z - out, z + out, 0, foot, height, 0.3)
    wall.step(-x, x, -z, z, foot, out)
    rows = [n * COURSE for n in (3, 5, 7, 10, 14, 19, 25, 31, 37, 42, 46)]
    # Bricks knocked off two corners: course and which corner.
    lost = {8: 1, 9: 1, 23: 1, 15: -1, 16: -1, 17: -1, 34: -1}
    edges = sorted({n * COURSE for n in lost} | {(n + 1) * COURSE for n in lost} | set(rows))
    for low, high in zip(edges, edges[1:]):
        side = lost.get(round(low / COURSE))
        if side is None:
            wall.walls(-x, x, -z, z, low, high, height, 0.25)
        else:
            notched(wall, x, z, low, high, side, height)
    wall.step(-x, x, -z, z, head, out, up=False)
    wall.walls(-x - out, x + out, -z - out, z + out, head, height, height, 0.3)
    wall.flat(-x - out, x + out, -z - out, z + out, height)
    wall.build('pillar', material)


# Red, yellow, green and blue, as they were painted once and bleached since.
STRIPES = [linear(c) for c in (0xa65a50, 0xb89f5c, 0x58806a, 0x56758f)]


def awning(material, name, ragged):
    """Striped cloth over half a barrel. entrance.ts makes each a little lighter
    or darker. `ragged` has lost a piece at one end, down to the hoops."""
    cloth = Shape()
    r, h, deep = 1.36, 0.98, 1.7
    arc, along, wide = 16, 14, 2
    # Brighter where the frame holds it up, dirty where water stands.
    def tint(stripe, level=1.0):
        def at(p):
            low = max(0.0, 1 - max(0.0, p[1]) / h)
            bleached = mix(STRIPES[stripe % 4], (0.62, 0.58, 0.5), 0.12 + 0.3 * float(smooth(0.0, 0.5, noise.noise((p[0] * 2.3, p[1] * 2 + 4, p[2] * 1.6)))))
            tone = worn(bleached, (p[0] * 1.3, p[1] + 9, p[2] * 1.3), damp=False)
            return tuple(level * c * (1.08 - 0.42 * low ** 3) for c in tone)
        return at
    def at(i, j):
        t, z = math.pi * i / arc, deep * (2 * j / along - 1)
        # Four hoops, with the cloth sinking between them.
        sag = 1 - 0.045 * math.sin(math.pi * 1.5 * (z / deep + 1)) ** 2 * math.sin(t)
        return -r * math.cos(t) * (1 if i in (0, arc) else sag), h * math.sin(t) * sag, z
    # Columns gone from the south end, and how many squares deep.
    gone = {6: 2, 7: 4, 8: 5, 9: 3, 10: 1} if ragged else {}
    flat_to = lambda i: along - gone.get(i, 0)
    for i in range(arc):
        for j in range(flat_to(i)):
            a, b, c, d = at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)
            if gone.get(i) and j == flat_to(i) - 1:
                # Torn off at a slant.
                lean = 0.5 + 0.5 * noise.noise((i * 3.7, 1.3, 0))
                b = tuple(p + (q - p) * lean for p, q in zip(a, b))
            cloth.face([a, b, c, d], tint(i // wide))
            if ragged:
                # Its underside shows through the hole.
                cloth.face([d, c, b, a], tint(i // wide, 0.4))
    # Both ends: upright strips of cloth, then the scalloped edge below them.
    fine, scallops = 6, 8
    for end in (1, -1):
        row, z = along if end > 0 else 0, end * deep
        for i in range(arc):
            if end > 0 and i in gone:
                continue
            (x0, y0, _), (x1, y1, _) = at(i, row), at(i + 1, row)
            quad = [(x0, 0, z), (x1, 0, z), (x1, y1, z), (x0, y0, z)]
            quad = [p for n, p in enumerate(quad) if n < 2 or p[1] > 1e-6]
            cloth.face(quad if end > 0 else quad[::-1], tint(i // wide))
            if ragged:
                cloth.face(quad[::-1] if end > 0 else quad, tint(i // wide, 0.4))
        def hem(n):
            drop = 0.2 + 0.11 * abs(math.sin(math.pi * n / fine))
            if 19 <= n <= 24:
                drop *= 0.35 + 0.5 * ((n * 7) % 5) / 5
            return -drop
        count, out = scallops * fine, z + end * 0.02
        for n in range(count):
            x0, x1 = (-r + 2 * r * k / count for k in (n, n + 1))
            stripe = int(math.acos(max(-1, min(1, -(x0 + x1) / 2 / r))) / math.pi * arc) // wide
            edge = [(x0, hem(n), out), (x1, hem(n + 1), out), (x1, 0.03, out), (x0, 0.03, out)]
            cloth.face(edge if end > 0 else edge[::-1], tint(stripe))
    if ragged:
        # What is left of it hangs over the edge, twisted.
        for x, wide_, long, lean, stripe in ((-0.42, 0.3, 0.62, 0.1, 3), (0.1, 0.16, 0.42, -0.05, 0), (0.44, 0.24, 0.72, -0.12, 1)):
            steps = 6
            line = []
            for k in range(steps + 1):
                t = k / steps
                half = wide_ / 2 * (1 - 0.75 * t ** 2)
                turn = 0.9 * t
                mid = x + lean * t
                line.append([(mid + s * half * math.cos(turn), 0.05 - long * t, deep + 0.05 + s * half * math.sin(turn)) for s in (-1, 1)])
            for (a, b), (c, d) in zip(line, line[1:]):
                cloth.face([c, d, b, a], tint(stripe))
                cloth.face([a, b, d, c], tint(stripe, 0.5))
        # The frame.
        bar = lambda p: worn(IRON, (p[0], p[1] + 9, p[2]), rust=0.45)
        for z in (0.57, deep - 0.02):
            ring = [(-0.97 * r * math.cos(math.pi * k / 12), 0.955 * h * math.sin(math.pi * k / 12), z) for k in range(13)]
            for a, b in zip(ring, ring[1:]):
                cloth.rod(a, b, 0.018, bar, 4)
        for i in (6, 8, 10):
            t = math.pi * i / arc
            x, y = -0.96 * r * math.cos(t), 0.945 * h * math.sin(t)
            cloth.rod((x, y, 0.3), (x, y, deep), 0.014, bar, 4)
    cloth.build(name, material, smooth_shading=False)


def signs(paint):
    """What holds up the five name tiles, between the awnings."""
    centres = [-15 + i * 2.75 for i in range(5)]
    z = 19
    for x in centres:
        paint.block(x, 5.77, z, 1.4, 1.4, 0.1, iron, 0.75)
        # The rim of the case stands a little proud of the printed faces.
        for side in (-1, 1):
            paint.block(x + side * 0.71, 5.77, z, 0.06, 1.48, 0.2, iron, 0.75)
            paint.block(x, 5.77 + side * 0.71, z, 1.36, 0.06, 0.2, iron, 0.75)
            paint.block(x + side * 0.4, 4.62, z, 0.07, 0.9, 0.07, iron, 0.5, skip='tb')
            paint.rod((x + side * 0.4, 5.0, z), (x + side * 1.2, 4.62, z), 0.022, iron, 4)
    for y in (4.62, 4.98):
        paint.block(-9.5, y, z, 16.2, 0.05, 0.05, iron, 0.9)


# The booth, outside: entrance.ts has the same.
LOW, HIGH, WINDOW = 0.96, 2.08, (-19.4, -18.6, -17.8, -17.0, -16.2)
# Where tickets were sold, and how wide the gap under the glass is.
SALE, GAP = -17.4, 0.16


def counter(paint):
    """A cement slab with red paint coming off it and a bitten front edge."""
    front, steps, x0, x1 = 17.6, 60, -19.58, -16.02
    CEMENT, PRIMER = linear(0x7d776b), linear(0xa89c86)
    rng = random.Random(SEED)
    bite = lambda x: 0.045 * float(smooth(0.25, 0.5, noise.noise((x * 2.7, 4.2, 0)) + 0.3 * noise.noise((x * 17, 1, 0))))
    def profile(x):
        b = bite(x)
        return [(0.955, 18.0), (0.955, front + 0.05 + b), (0.95 - b, front + 0.006 + b), (0.855, front), (0.855, 17.72)]
    rows = []
    for k in range(steps + 1):
        x = x0 + (x1 - x0) * k / steps
        rows.append([(x, y, z) for y, z in profile(x)])
    for a, b in zip(rows, rows[1:]):
        broken = bite(a[0][0]) + bite(b[0][0]) > 0.02
        for n in range(len(a) - 1):
            # Bare cement where the edge broke off.
            paint.face([a[n], b[n], b[n + 1], a[n + 1]], (lambda p: worn(CEMENT, p, damp=False)) if broken and n == 1 else lambda p: worn(RED, p, damp=False))
    for row, turn in ((rows[0], True), (rows[-1], False)):
        ring = row + [(row[0][0], 0.855, 18.0)]
        paint.face(ring if turn else ring[::-1], red)
    # Flakes of paint gone, each with a hard edge: primer round bare cement.
    def flake(x, t, r, top):
        corners = [(2 * math.pi * k / 8, r * rng.uniform(0.55, 1.15)) for k in range(8)]
        for share, colour, lift in ((1, PRIMER, 0.0012), (0.72, CEMENT, 0.002)):
            line = []
            for turn, far in corners:
                px = max(x0 + 0.01, min(x1 - 0.01, x + 1.5 * share * far * math.cos(turn)))
                at = t + share * far * math.sin(turn)
                if top:
                    line.append((px, 0.955 + lift, max(front + 0.052 + bite(px), min(17.93, at))))
                else:
                    y = max(0.858, min(0.948 - bite(px), at))
                    share_up = (y - 0.855) / (0.095 - bite(px))
                    line.append((px, y, front + (0.006 + bite(px)) * share_up - lift - 0.001))
            paint.face(line[::-1], lambda p, c=colour: worn(c, p, damp=False))
    for _ in range(30):
        # Most where the edge is, and where the money went over.
        x = rng.gauss(SALE, 0.35) if rng.random() < 0.35 else rng.uniform(x0, x1)
        flake(x, front + 0.05 + 0.27 * rng.random() ** 2, 0.012 + 0.05 * rng.random() ** 2, True)
    for _ in range(26):
        flake(rng.uniform(x0, x1), rng.uniform(0.86, 0.95), 0.01 + 0.035 * rng.random() ** 2, False)
    # A dished plate for the money, worn bright along the rim.
    steel = lambda p: worn(linear(0x8b8d86), p, rust=0.12, damp=False)
    paint.block(SALE, 0.959, 17.79, 0.34, 0.006, 0.2, inside(linear(0x6a6c68), 0.7), 0.2, skip='b')
    for dx in (-0.17, 0.17):
        paint.block(SALE + dx, 0.965, 17.79, 0.016, 0.02, 0.216, steel, 0.2, skip='b')
    for dz in (-0.1, 0.1):
        paint.block(SALE, 0.965, 17.79 + dz, 0.34, 0.02, 0.016, steel, 0.2, skip='b')


def window(paint, glass):
    alloy = lambda p: worn(linear(0xa7a596), p, rust=0.1, damp=False)
    # The frame in the wall, and two rails one behind the other.
    for x in (-19.43, -16.17):
        paint.block(x, 1.52, 17.99, 0.08, 1.26, 0.13, ivory, 0.3)
    for y in (LOW - 0.02, HIGH + 0.02):
        paint.block(-17.8, y, 17.99, 3.34, 0.06, 0.13, ivory, 0.4)
    for y, h in ((LOW + 0.02, 0.025), (HIGH - 0.02, 0.025)):
        for z in (17.965, 17.995, 18.035):
            paint.block(-17.8, y, z, 3.18, h, 0.008, alloy, 0.6)
    def dirty(p):
        edge = min(abs(p[0] - x) for x in WINDOW)
        dirt = 0.85 * max(0.0, 1 - (p[1] - LOW) / 0.75) + 0.45 * max(0.0, 1 - edge / 0.16)
        dirt += 0.35 * max(0.0, noise.noise((p[0] * 2.6, p[1] * 1.1, 3)))
        return mix(worn(GLASS, p, damp=False), DUST, min(0.9, dirt))
    for i, (x0, x1) in enumerate(zip(WINDOW, WINDOW[1:])):
        z = 17.98 if i % 2 == 0 else 18.02
        x0, x1 = x0 - 0.02, x1 + 0.02
        mid = (x0 + x1) / 2
        # The ticket pane is glazed above the gap.
        low = LOW + 0.04
        for x in (x0 + 0.022, x1 - 0.022):
            paint.block(x, 1.52, z, 0.044, 1.06, 0.026, alloy, 0.3)
        for y in (low + 0.02, HIGH - 0.05):
            if i == 2 and y < 1.5:
                for side in (-1, 1):
                    paint.block(mid + side * 0.29, y, z, 0.26, 0.045, 0.026, alloy, 0.3)
            else:
                paint.block(mid, y, z, x1 - x0 - 0.08, 0.045, 0.026, alloy, 0.3)
        # A pull sunk into the frame.
        pull = x0 + 0.022 if i % 2 else x1 - 0.022
        paint.block(pull, 1.45, z - 0.015, 0.024, 0.13, 0.008, iron, 0.2)
        a, b, top = x0 + 0.04, x1 - 0.04, HIGH - 0.06
        if i == 2:
            gap = low + 0.17
            for p, q, r, s in ((a, mid - GAP, low + 0.02, top), (mid - GAP, mid + GAP, gap, top), (mid + GAP, b, low + 0.02, top)):
                glass.sheet((q, r, z), (p, r, z), (p, s, z), (q, s, z), dirty, 0.14)
            # A bent strip round the gap, and the ring he spoke through.
            arch = [(mid - GAP, low - 0.02, z), (mid - GAP, gap - 0.05, z), (mid - GAP + 0.05, gap, z), (mid + GAP - 0.05, gap, z), (mid + GAP, gap - 0.05, z), (mid + GAP, low - 0.02, z)]
            hose(paint, arch, [0.011] * 6, alloy, 5)
            ring = [(mid + 0.085 * math.cos(t), 1.52 + 0.085 * math.sin(t), z - 0.006) for t in (k * math.pi / 8 for k in range(17))]
            hose(paint, ring, [0.012] * 17, alloy, 5)
            paint.face([p for p in ring[:-1]][::-1], lambda p: (0.006, 0.006, 0.007))
            for k in range(-2, 3):
                half = math.sqrt(0.075 ** 2 - (0.028 * k) ** 2)
                paint.block(mid + 0.028 * k, 1.52, z - 0.012, 0.006, 2 * half, 0.006, alloy, 0.3)
        else:
            glass.sheet((b, low + 0.02, z), (a, low + 0.02, z), (a, top, z), (b, top, z), dirty, 0.14)
    # Cracked from a corner of the last pane.
    crack = lambda p: (0.24, 0.26, 0.25)
    for line in ([(-18.66, 1.98), (-18.8, 1.8), (-18.84, 1.62), (-18.99, 1.47), (-19.03, 1.24)], [(-18.8, 1.8), (-19.02, 1.76), (-19.2, 1.84)], [(-18.84, 1.62), (-18.7, 1.5)]):
        for (ax, ay), (bx, by) in zip(line, line[1:]):
            nx, ny = ay - by, bx - ax
            far = 0.0022 / math.hypot(nx, ny)
            quad = [(ax + nx * far, ay + ny * far, 17.974), (bx + nx * far, by + ny * far, 17.974), (bx - nx * far, by - ny * far, 17.974), (ax - nx * far, ay - ny * far, 17.974)]
            paint.face(quad, crack)


def office(paint):
    """What can be made out behind the glass. Nobody has been in since."""
    x0, x1, z0, z1, top = -19.54, -16.06, 18.05, 19.94, 2.6
    WALL, WOOD, PAPER, CLOTH = map(linear, (0x8d9a86, 0x77583c, 0xc2b48e, 0xa08a52))
    wall, wood, paper = inside(WALL), inside(WOOD, 0.5), inside(PAPER, 0.55)
    paint.sheet((x1, 0, z1), (x0, 0, z1), (x0, top, z1), (x1, top, z1), wall, 0.5)
    paint.sheet((x0, 0, z1), (x0, 0, z0), (x0, top, z0), (x0, top, z1), wall, 0.6)
    paint.sheet((x1, 0, z0), (x1, 0, z1), (x1, top, z1), (x1, top, z0), wall, 0.6)
    paint.sheet((x0, 0.01, z1), (x1, 0.01, z1), (x1, 0.01, z0), (x0, 0.01, z0), inside(STONE, 0.3), 0.9)
    paint.sheet((x0, top, z0), (x1, top, z0), (x1, top, z1), (x0, top, z1), inside(IVORY, 0.3), 0.9)
    # The desk below the window, with two rolls of tickets, a ledger and a stamp.
    paint.block(-17.8, 0.84, 18.34, 3.4, 0.05, 0.52, wood, 0.6)
    for x, r in ((-17.05, 0.07), (-16.88, 0.05)):
        ring = [(x + r * math.cos(t), 0.865, 18.3 + r * math.sin(t)) for t in (k * math.pi / 6 for k in range(12))]
        for p, q in zip(ring, ring[1:] + ring[:1]):
            paint.face([q, p, (p[0], 0.94, p[2]), (q[0], 0.94, q[2])], paper)
        paint.face([(px, 0.94, pz) for px, _, pz in ring[::-1]], paper)
    paint.block(-17.75, 0.885, 18.36, 0.3, 0.035, 0.22, inside(TEAL, 0.5), 0.3)
    paint.block(-17.32, 0.9, 18.42, 0.05, 0.07, 0.05, wood, 0.3)
    # A chair pushed back and turned aside.
    for dx, dz in ((-0.2, -0.18), (0.2, -0.1), (-0.24, 0.2), (0.16, 0.27)):
        paint.rod((-17.3 + dx, 0.01, 19.15 + dz), (-17.3 + dx, 0.46, 19.15 + dz), 0.014, inside(IRON, 0.7), 4)
    paint.block(-17.32, 0.48, 19.19, 0.42, 0.04, 0.42, inside(RED, 0.5), 0.3)
    for dx in (-0.22, 0.17):
        paint.rod((-17.3 + dx, 0.48, 19.38), (-17.3 + dx, 1.05, 19.46), 0.014, inside(IRON, 0.7), 4)
    paint.block(-17.325, 0.98, 19.445, 0.38, 0.2, 0.03, inside(RED, 0.5), 0.3)
    # Pigeonholes on the back wall, a few with something left in them.
    for y in (1.42, 1.66, 1.9, 2.14):
        paint.block(-17.0, y, 19.82, 1.3, 0.025, 0.24, wood, 0.7)
    for k in range(5):
        paint.block(-17.65 + 0.325 * k, 1.78, 19.82, 0.025, 0.74, 0.24, wood, 0.7)
    for x, y, w, h in ((-17.5, 1.5, 0.2, 0.11), (-16.84, 1.48, 0.24, 0.07), (-17.16, 1.73, 0.18, 0.1), (-16.52, 1.98, 0.2, 0.12)):
        paint.block(x, y, 19.8, w, h, 0.16, paper, 0.3)
    # A calendar nobody tore the last leaves from.
    paint.block(-18.2, 1.72, 19.925, 0.34, 0.46, 0.02, paper, 0.3)
    paint.block(-18.2, 1.9, 19.91, 0.34, 0.1, 0.02, inside(RED, 0.5), 0.3)
    # Half a curtain, off its hooks at one end.
    rail = lambda p: inside(IRON, 0.8)(p)
    paint.rod((x0, 2.12, 18.12), (x1, 2.12, 18.12), 0.01, rail, 5)
    steps, drops = 40, 6
    def fold(k, n):
        u, v = k / steps, n / drops
        x = -19.5 + 1.16 * u * (1 - 0.1 * v)
        fall = 0.16 * float(smooth(0.72, 1, u))
        return x, 2.1 - fall - (1.02 - 0.12 * u) * v, 18.14 + 0.03 * math.sin(u * 44) * (0.6 + 0.5 * v)
    cloth = lambda p: tuple(c * (0.75 + 8 * (18.15 - p[2])) for c in inside(CLOTH, 0.62)(p))
    for k in range(steps):
        for n in range(drops):
            paint.face([fold(k + 1, n + 1), fold(k, n + 1), fold(k, n), fold(k + 1, n)], cloth)


def booth(brick, paint, glass):
    # In front of the queue. The counter carries one of the two tickets. Above
    # the plinth entrance.ts lays painted plaster.
    for x0, x1, z0, z1 in ((-19.66, -15.94, 17.94, 20.06), (-19.57, -16.03, 17.635, 17.94)):
        brick.walls(x0, x1, z0, z1, 0, 2 * COURSE, 1.6, 0.6)
        brick.flat(x0, x1, z0, z1, 2 * COURSE, tall=1.6)
    counter(paint)
    window(paint, glass)
    office(paint)
    # The eave, sloping towards the queue, with a lip along its edge.
    back, edge, top = 18.0, 17.12, 2.62
    for lift, flip in ((0, True), (0.07, False)):
        corners = [(-19.65, 2.3 + lift, edge), (-15.95, 2.3 + lift, edge), (-15.95, top + lift, back), (-19.65, top + lift, back)]
        paint.sheet(*(corners if flip else corners[::-1]), iron if flip else red, 0.5)
    paint.block(-17.8, 2.32, edge, 3.7, 0.14, 0.04, red, 0.5)
    for x in (-19.65, -15.95):
        paint.block(x, 2.46, 17.56, 0.04, 0.12, 0.9, red, 0.5)
    paint.block(-17.8, 2.69, 19, 3.72, 0.08, 2.12, stone, 0.7)
    # An enamel lamp under it, long dead, and the wire that fed it.
    shade, wire = lambda p: worn(TEAL, p, rust=0.3, damp=False), lambda p: (0.012, 0.012, 0.013)
    x, z = -16.75, 17.5
    paint.rod((x, 2.45, z), (x, 2.33, z), 0.016, iron, 6)
    paint.rod((x, 2.33, z), (x, 2.27, z), 0.035, shade, 12, end=0.05)
    paint.rod((x, 2.27, z), (x, 2.2, z), 0.05, shade, 12, end=0.15)
    paint.rod((x, 2.201, z), (x, 2.27, z), 0.147, lambda p: worn(IVORY, p, damp=False), 12, end=0.048)
    paint.rod((x, 2.27, z), (x, 2.215, z), 0.03, iron, 6, end=0.026)
    line = [(x, 2.44, z), (-16.45, 2.36, 17.68), (-16.1, 2.4, 17.9), (-15.93, 2.42, 17.97), (-15.94, 2.38, 18.3), (-15.94, 2.44, 18.8), (-15.94, 2.5, 19.3)]
    hose(paint, line, [0.008] * len(line), wire, 4)
    paint.block(-15.93, 2.48, 19.38, 0.06, 0.2, 0.16, iron, 0.3)
    paint.rod((-15.94, 2.56, 19.38), (-15.94, 3.36, 19.38), 0.014, iron, 5)


def wing(brick, paint):
    # The tall building beside the gate, its lower neighbour and the tower.
    for x0, x1, z0, z1, top in ((-30, -20, 7.5, 22.5, 8), (-40, -30, 11, 17, 7)):
        brick.walls(x0, x1, z0, z1, 0, top, top, 1.25)
        paint.block((x0 + x1) / 2, top + 0.06, (z0 + z1) / 2, x1 - x0 + 0.24, 0.16, z1 - z0 + 0.24, stone, 1.8)
    brick.walls(-28.3, -20.7, 18.4, 19.6, 8.1, 14, 14, 1.25)
    paint.block(-24.5, 14.06, 19, 7.8, 0.14, 1.4, stone, 1.5)
    paint.block(-24.5, 11.05, 19, 6.8, 5.3, 1.26, ivory, 0.9, skip='tb')
    # A band of windows towards the street.
    pane = lambda p: mix(worn(GLASS, p, damp=False), DUST, 0.25)
    paint.block(-35, 3.7, 17.04, 8, 2, 0.08, pane, 1)
    for i in range(6):
        paint.block(-39 + 1.6 * i, 3.7, 17.07, 0.09, 2.1, 0.1, iron, 1)
    # A rain pipe on the side towards the park.
    paint.rod((-19.9, 0, 9.2), (-19.9, 7.9, 9.2), 0.055, iron, 8)
    for y in (1.2, 3.4, 5.6, 7.6):
        paint.block(-19.93, y, 9.2, 0.12, 0.06, 0.18, iron, 0.5)


def canopy(paint):
    # The ceiling the awnings stand on, one slab to a bay.
    for x in (-15, -9.5, -4):
        paint.block(x, 3.44, 19, 5.44, 0.15, 3.4, ivory, 0.9)
        for z in (17.9, 19, 20.1):
            paint.block(x, 3.35, z, 5.1, 0.07, 0.08, iron, 0.9, skip='tew')


def shutter(paint):
    # The closed middle bay, ribbed on both sides.
    half, thick, step = 2.75, 0.14, 0.1
    rib = [0, 0.035]
    for side in (1, -1):
        for n in range(33):
            for k in range(2):
                y0, y1 = 0.08 + (n + k / 2) * step, 0.08 + (n + (k + 1) / 2) * step
                z0, z1 = 19 + side * (thick + rib[k]), 19 + side * (thick + rib[1 - k])
                a, b = (-9.5 - half, -9.5 + half) if side > 0 else (-9.5 + half, -9.5 - half)
                paint.sheet((a, y0, z0), (b, y0, z0), (b, y1, z1), (a, y1, z1), ribbed, 1.1)
    paint.block(-9.5, 0.04, 19, 5.5, 0.1, 0.4, iron, 0.7)
    for x in (-12.2, -6.8):
        paint.block(x + (0.05 if x < -9 else -0.05), 1.7, 19, 0.12, 3.4, 0.42, iron, 0.8, skip='tb')


def low_walls(brick, paint):
    for z, length in ((16.2, 2.4), (22.15, 3.2)):
        brick.walls(-1.95, -1.35, z - length / 2, z + length / 2, 0, 0.44, 1.6, 0.4)
        paint.block(-1.65, 0.48, z, 0.68, 0.08, length + 0.06, stone, 0.35)
    # What the leaves of the exit hang on.
    for x, side in ((-6.37, 1), (-1.63, -1)):
        paint.block(x, 1.5, 19, 0.1, 3.0, 0.1, iron, 0.4, skip='b')
        for y in (0.45, 1.5, 2.6):
            paint.rod((x + side * 0.06, y - 0.07, 19), (x + side * 0.06, y + 0.07, 19), 0.024, iron, 6)
            paint.block(x - side * 0.03, y, 19, 0.08, 0.09, 0.13, iron, 0.3)


# Every post between the bays, and whether it is brick.
POSTS = ((-12.25, True), (-6.75, False), (-1.25, False))


def heads(paint):
    """A cement head on every post, moss along the foot, and a lamp at each end."""
    def growth(x, z, half, long):
        # A low wedge against each side, where it stays damp.
        for (ax, az), (bx, bz), (ox, oz) in (((-half, long), (half, long), (0, 1)), ((half, long), (half, -long), (1, 0)),
                                             ((half, -long), (-half, -long), (0, -1)), ((-half, -long), (-half, long), (-1, 0))):
            count = math.ceil(math.hypot(bx - ax, bz - az) / 0.1)
            spot = []
            for k in range(count + 1):
                px, pz = x + ax + (bx - ax) * k / count, z + az + (bz - az) * k / count
                thick = max(0.0, 0.12 + noise.noise((px * 1.9, 7, pz * 1.9)) + 0.4 * noise.noise((px * 11, 2, pz * 11)))
                spot.append((px, pz, min(0.07, 0.13 * thick), min(0.1, 0.2 * thick)))
            for (px, pz, h, o), (qx, qz, g, n) in zip(spot, spot[1:]):
                if h + g:
                    a, b = (px + ox * o, 0.005, pz + oz * o), (qx + ox * n, 0.005, qz + oz * n)
                    c, d = (qx + ox * n * 0.55, g * 0.7, qz + oz * n * 0.55), (px + ox * o * 0.55, h * 0.7, pz + oz * o * 0.55)
                    paint.face([a, b, c, d], moss)
                    paint.face([d, c, (qx, g, qz), (px, h, pz)], moss)
    globe = lambda p: worn(linear(0xb9b49a), (p[0] * 2, p[1] * 3, p[2] * 2), damp=False)
    for x, brick in POSTS:
        for y, h, out in ((3.16, 0.07, 0.03), (3.245, 0.1, 0.07), (3.33, 0.07, 0.11)):
            paint.block(x, y, 19, 0.64 + 2 * out, h, 3 + 2 * out, stone, 0.9)
        growth(x, 19, 0.35, 1.53)
        for side in (-1, 1):
            face = 19 + side * 1.5
            at = lambda out, y: (x, y, face + side * out)
            paint.block(x, 2.42, face + side * 0.012, 0.13, 0.26, 0.024, iron, 0.2)
            hose(paint, [at(0.02, 2.36), at(0.12, 2.33), at(0.2, 2.36), at(0.21, 2.43)], [0.014] * 4, iron, 4)
            paint.rod(at(0.21, 2.42), at(0.21, 2.47), 0.05, iron, 10, end=0.06)
            # Only the foot of the glass is left on the post nearest the way out.
            broken = x == -6.75 and side < 0
            r, last, sides = 0.115, 3 if broken else 6, 9
            for n in range(last):
                low, high = (math.pi * (0.16 + 0.84 * k / 6) for k in (n, n + 1))
                for k in range(sides):
                    a, b = 2 * math.pi * k / sides, 2 * math.pi * (k + 1) / sides
                    def on(t, turn):
                        if broken and n == last - 1 and t == high:
                            t = low + (high - low) * (0.5 + 0.5 * math.sin(turn * 5 + 1))
                        return x + r * math.sin(t) * math.sin(turn), 2.57 - r * math.cos(t), face + side * 0.21 + r * math.sin(t) * math.cos(turn)
                    quad = [on(low, a), on(low, b), on(high, b), on(high, a)]
                    if n == 5:
                        quad = quad[:3]
                    paint.face(quad, globe)
                    if broken:
                        paint.face(quad[::-1], lambda p: tuple(0.5 * c for c in globe(p)))


start()
with tempfile.TemporaryDirectory() as folder:
    bricks, plain = brick_material(folder), plain_material()
    pillar(bricks)
    awning(plain, 'awning', False)
    awning(plain, 'torn', True)
    brick, paint, glass = Shape(pictured=True), Shape(), Shape()
    signs(paint)
    booth(brick, paint, glass)
    wing(brick, paint)
    canopy(paint)
    shutter(paint)
    low_walls(brick, paint)
    heads(paint)
    brick.build('brick', bricks)
    paint.build('paint', plain)
    glass.build('glass', plain)
    export('entrance')
