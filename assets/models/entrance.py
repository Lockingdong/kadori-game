# The entrance: pillars, awnings, booth, west wing, shutter and low walls.
# From the project root:
#   blender --background --factory-startup --python assets/models/entrance.py
# Writes game/public/assets/entrance.glb. The same seed gives the same file.
# `pillar` and `awning` are single pieces with the origin at the middle of the
# base. `brick` and `paint` are where they stand, measured from x 0, z 0 on the
# paving. Sizes follow the collision walls in entrance.ts.
import math
import random
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import COURSE, SEED, Shape, brick_material, export, linear, mix, plain_material, start, worn  # noqa: E402

IVORY, IRON, TEAL, STONE, RED = map(linear, (0xe2cfa6, 0x3a474d, 0x497778, 0x82756e, 0x96392e))
GLASS, DUST = linear(0x1c2529), linear(0x5d625c)
ivory = lambda p: worn(IVORY, p)
iron = lambda p: worn(IRON, p, rust=0.45)
teal = lambda p: worn(TEAL, p)
ribbed = lambda p: worn(TEAL, p, rust=0.08)
stone = lambda p: worn(STONE, p)
red = lambda p: worn(RED, p)


def pillar(material):
    wall = Shape(pictured=True)
    x, z, out, height = 0.32, 1.5, 0.025, 50 * COURSE
    foot, head = 3 * COURSE, 46 * COURSE
    wall.walls(-x - out, x + out, -z - out, z + out, 0, foot, height, 0.3)
    wall.step(-x, x, -z, z, foot, out)
    rows = [n * COURSE for n in (3, 5, 7, 10, 14, 19, 25, 31, 37, 42, 46)]
    wall.walls(-x, x, -z, z, foot, head, height, 0.25, rows)
    wall.step(-x, x, -z, z, head, out, up=False)
    wall.walls(-x - out, x + out, -z - out, z + out, head, height, height, 0.3)
    wall.flat(-x - out, x + out, -z - out, z + out, height)
    wall.build('pillar', material)


def awning(material):
    """Cloth over half a barrel. White, so entrance.ts can give each its colour."""
    rng = random.Random(SEED)
    cloth = Shape()
    r, h, deep = 1.36, 0.98, 1.7
    # Brighter where the frame holds it up, dirty where water stands.
    def tint(p):
        low = max(0.0, 1 - max(0.0, p[1]) / h)
        tone = worn((1, 1, 1), (p[0] * 1.3, p[1] + 9, p[2] * 1.3), damp=False)
        return tuple(min(1.0, c * (1.04 - 0.3 * low ** 3)) for c in tone)
    arc, along = 16, 12
    def at(i, j):
        t, z = math.pi * i / arc, deep * (2 * j / along - 1)
        # Four hoops, with the cloth sinking between them.
        sag = 1 - 0.045 * math.sin(math.pi * 1.5 * (z / deep + 1)) ** 2 * math.sin(t)
        return -r * math.cos(t) * (1 if i in (0, arc) else sag), h * math.sin(t) * sag, z
    for i in range(arc):
        for j in range(along):
            cloth.face([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], tint)
    # Both ends: a half round of cloth, then the scalloped edge below it.
    scallops, fine = 9, 6
    for end in (1, -1):
        z = end * deep
        for i in range(arc):
            fan = [(0, 0, z), at(i, along if end > 0 else 0), at(i + 1, along if end > 0 else 0)]
            cloth.face(fan if end < 0 else fan[::-1], tint)
        torn = rng.randrange(8, scallops * fine - 12)
        def hem(n):
            drop = 0.2 + 0.11 * abs(math.sin(math.pi * n / fine))
            if torn <= n <= torn + 7:
                drop *= 0.35 + 0.5 * ((n * 7) % 5) / 5
            return -drop
        count = scallops * fine
        for n in range(count):
            x0, x1 = (-r + 2 * r * k / count for k in (n, n + 1))
            out = z + end * 0.02
            edge = [(x0, hem(n), out), (x1, hem(n + 1), out), (x1, 0.03, out), (x0, 0.03, out)]
            cloth.face(edge if end > 0 else edge[::-1], tint)
    cloth.build('awning', material, smooth_shading=False)


def signs(paint):
    """What holds up the six name tiles, over the awnings."""
    centres = [-16.375 + i * 2.75 for i in range(6)]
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


def booth(brick, paint):
    # In front of the queue. The counter carries one of the two tickets.
    brick.walls(-19.6, -16, 18, 20, 0, 2.67, 2.67, 0.6)
    brick.walls(-19.525, -16.075, 17.68, 18.08, 0, 0.85, 1.6, 0.45)
    paint.block(-17.8, 0.905, 17.86, 3.56, 0.1, 0.5, red, 0.45)
    # Two pairs of sliding panes, thick with dust from the bottom up.
    low, high, front = 0.96, 2.08, 17.965
    def glass(p):
        edge = min(abs(p[0] - x) for x in (-19.4, -18.6, -17.8, -17.0, -16.2))
        dirt = 0.75 * max(0.0, 1 - (p[1] - low) / 0.7) + 0.35 * max(0.0, 1 - edge / 0.15)
        return mix(worn(GLASS, p, damp=False), DUST, min(0.8, dirt))
    paint.sheet((-16.2, low, front), (-19.4, low, front), (-19.4, high, front), (-16.2, high, front), glass, 0.2)
    for i, x in enumerate((-19.42, -18.6, -17.8, -17.0, -16.18)):
        paint.block(x, 1.52, front - 0.02, 0.07 if i % 2 else 0.09, 1.2, 0.06, ivory, 0.4)
    for y in (low, high):
        paint.block(-17.8, y, front - 0.02, 3.33, 0.07, 0.07, ivory, 0.5)
    # The eave, sloping towards the queue, with a lip along its edge.
    back, edge, top = 18.0, 17.12, 2.62
    for lift, flip in ((0, True), (0.07, False)):
        corners = [(-19.65, 2.3 + lift, edge), (-15.95, 2.3 + lift, edge), (-15.95, top + lift, back), (-19.65, top + lift, back)]
        paint.sheet(*(corners if flip else corners[::-1]), iron if flip else red, 0.5)
    paint.block(-17.8, 2.32, edge, 3.7, 0.14, 0.04, red, 0.5)
    for x in (-19.65, -15.95):
        paint.block(x, 2.46, 17.56, 0.04, 0.12, 0.9, red, 0.5)
    paint.block(-17.8, 2.69, 19, 3.72, 0.08, 2.12, stone, 0.7)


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
        paint.block(x, 3.44, 19, 5.44, 0.15, 3.4, ivory, 0.6)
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
    # Painted parapets on both sides of the exit.
    for x in (-6.3, -1.7):
        paint.block(x, 0.535, 18.8, 0.24, 1.07, 3.5, teal, 0.35, skip='b')


start()
with tempfile.TemporaryDirectory() as folder:
    bricks, plain = brick_material(folder), plain_material()
    pillar(bricks)
    awning(plain)
    brick, paint = Shape(pictured=True), Shape()
    signs(paint)
    booth(brick, paint)
    wing(brick, paint)
    canopy(paint)
    shutter(paint)
    low_walls(brick, paint)
    brick.build('brick', bricks)
    paint.build('paint', plain)
    export('entrance')
