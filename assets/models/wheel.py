# The big wheel on the hill, which also stands behind the title, in the pieces
# wheel.ts puts together. `sector` is a twentieth of the wheel round its
# middle, starting to the east, and `side` the legs in front, on the ground
# below it: turned round they are those behind. `deck` is where one got in.
# One cabin hangs from the middle of its bar: `trim`, `shell` and `door` (which
# take a colour), `glass`, and `shards` for where it is broken. The door turns
# on its left edge. Wear comes from ground.glb in the game.
# From the project root:
#   blender --background --factory-startup --python assets/models/wheel.py
# Writes game/public/assets/wheel.glb. The same seed gives the same file. Add
# `-- --look <png>` for a picture, or `-- --cabin <png>` for one of a cabin.
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402
from mathutils import noise  # noqa: E402
from common import RUST, SEED, Shape, export, hose, linear, mix, plain_material, smooth, start  # noqa: E402
from kit import lathe_at, railing, settle  # noqa: E402

# wheel.ts: 20 cabins on a rim of 13.2, its middle 19.2 up.
HUB, OUTER, INNER, APART, CABINS = 19.2, 13.2, 12.2, 1.32, 20
CREAM, WHITE, TEAL, RED, GOLD, IRON = (linear(c) for c in (0xb5aa90, 0xaab0ab, 0x4f7876, 0x99493b, 0xb08d4c, 0x414b4f))
STONE, DARK, PANE = (linear(c) for c in (0x8a8378, 0x14191b, 0x56646c))


def coat(colour, rust=0.2, scale=0.9):
    """Paint that went patchy, with rust in lumps the size of a hand and more."""
    def tint(p):
        small, broad = noise.noise([v * 2.6 * scale for v in p]), noise.noise([v * 0.5 * scale + 9 for v in p])
        tone = tuple(c * (0.92 + 0.22 * broad + 0.1 * small) for c in colour)
        return mix(tone, tuple(1.25 * c for c in RUST), float(smooth(0.28, 0.62, small + 0.5 * broad + rust)))
    return tint


def around(angle, r, z, up=0.0):
    return np.array((r * math.cos(angle), up + r * math.sin(angle), z))


def sector(shape):
    paint, whole = coat(CREAM, 0.06), 2 * math.pi / CABINS
    arc = lambda r, z, parts: [around(whole * i / parts, r, z) for i in range(parts + 1)]
    for z in (-APART, APART):
        hose(shape, arc(OUTER, z, 6), [0.1] * 7, paint, 6)
        hose(shape, arc(INNER, z, 6), [0.07] * 7, paint, 6)
        # Bracing from one ring to the other.
        for i in range(2):
            a, b, c = (whole * (i + k / 2) / 2 for k in range(3))
            shape.rod(around(a, OUTER, z), around(b, INNER, z), 0.04, paint, 4)
            shape.rod(around(b, INNER, z), around(c, OUTER, z), 0.04, paint, 4)
        # A spoke from the flange, and a crossed pair of ropes as on a bicycle.
        for r0, r1 in ((1.3, 5.0), (5.0, 8.6), (8.6, INNER)):
            shape.rod(around(0, r0, z * 1.02), around(0, r1, z), 0.055, paint, 5)
        for way in (-1, 1):
            shape.rod(around(way * 0.55, 1.34, z * 1.05), around(way * whole / 2, INNER, z), 0.02, coat(IRON), 3)
        for r in (4.9, 8.6):
            shape.rod(around(0, r, z), around(whole, r, z), 0.035, paint, 4)
        # Its share of the flange.
        for side in (-1, 1):
            at = z * 1.03 + side * 0.07
            for a, b in ((0, whole / 2), (whole / 2, whole)):
                corners = [(0, 0, at), around(a, 1.45, at), around(b, 1.45, at)]
                shape.face([tuple(p) for p in (corners if side > 0 else corners[::-1])], coat(CREAM, 0.3))
        for a, b in ((0, whole / 2), (whole / 2, whole)):
            low, high = z * 1.03 - 0.07, z * 1.03 + 0.07
            shape.face([tuple(around(a, 1.45, low)), tuple(around(b, 1.45, low)), tuple(around(b, 1.45, high)), tuple(around(a, 1.45, high))], coat(IRON, 0.2))
    # The bar a cabin hangs from, and what keeps the two rings apart.
    shape.rod(around(0, OUTER, -APART - 0.2), around(0, OUTER, APART + 0.2), 0.07, coat(IRON), 8)
    for z in (-1, 1):
        end = around(0, OUTER, z * (APART + 0.2))
        shape.rod(end, end + np.array((0, 0, z * 0.1)), 0.15, coat(GOLD, 0.3), 8, 0.09)
    shape.rod(around(whole / 2, INNER, -APART), around(whole / 2, INNER, APART), 0.05, paint, 4)
    shape.rod(around(0, INNER, -APART), around(whole / 2, INNER, APART), 0.028, paint, 3)
    shape.rod(around(whole / 2, INNER, APART), around(whole, INNER, -APART), 0.028, paint, 3)


def disc(shape, z, facing, r, tint, sides=28):
    for i in range(sides):
        a, b = 2 * math.pi * i / sides, 2 * math.pi * (i + 1) / sides
        corners = [around(0, 0, z, HUB), around(a, r, z, HUB), around(b, r, z, HUB)]
        shape.face([tuple(p) for p in (corners if facing > 0 else corners[::-1])], tint)


def bearing(shape):
    """The near half of the axle, the block it turns in, and a boss that was gold."""
    shape.rod((0, HUB, 0), (0, HUB, 2.5), 0.42, coat(TEAL, 0.24), 16)
    shape.block(0, HUB, 2.05, 1.5, 1.5, 0.5, coat(WHITE, 0.22), 0.5)
    shape.rod((0, HUB, 2.3), (0, HUB, 2.62), 0.62, coat(RED, 0.2), 20, 0.5)
    disc(shape, 2.62, 1, 0.5, coat(GOLD, 0.2), 20)


def lattice(shape, a, b, wide, narrow, tint, steps, across=(1, 0, 0), chord=0.085, web=0.036):
    """Four long bars that draw together towards b, with a zigzag on each side."""
    a, b = np.array(a, float), np.array(b, float)
    along = (b - a) / np.linalg.norm(b - a)
    side = np.array(across, float)
    side -= along * side.dot(along)
    side /= np.linalg.norm(side)
    other = np.cross(along, side)
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    at = lambda t, k: a + (b - a) * t + (side * corners[k % 4][0] + other * corners[k % 4][1]) * (wide + (narrow - wide) * t) / 2
    for k in range(4):
        shape.rod(at(0, k), at(1, k), chord, tint, 5)
        for i in range(steps):
            t, u = i / steps, (i + 1) / steps
            shape.rod(at(t, k + i % 2), at(u, k + 1 - i % 2), web, tint, 3)
            shape.rod(at(u, k), at(u, k + 1), web, tint, 3)


def legs(shape):
    paint = coat(WHITE, 0.2)
    foot = lambda x: np.array((x * 7.7, 0.55, 4.4))
    top = lambda x: np.array((x * 0.5, HUB - 0.6, 2.05))
    way = lambda x, t: foot(x) + (top(x) - foot(x)) * t
    for x in (-1, 1):
        lattice(shape, foot(x), top(x), 1.0, 0.62, paint, 13)
        # Down into concrete that has gone dark at the foot.
        fx, _, fz = foot(x)
        shape.block(fx, 0.1, fz, 2.2, 1.0, 2.2, coat(STONE, -0.2), 0.8, 'b')
        shape.block(fx, 0.7, fz, 1.5, 0.2, 1.5, coat(IRON), 0.8, 'b')
        # Half of the bar to the legs on the other side.
        a = way(x, 0.34)
        shape.rod(a, (a[0], a[1], 0), 0.09, paint, 6)
    for t in (0.34, 0.66):
        a, b = way(-1, t), way(1, t)
        lattice(shape, a, b, 0.5, 0.5, paint, max(3, round(np.linalg.norm(b - a) / 1.2)), (0, 1, 0), 0.055, 0.028)


def platform(shape):
    """Where one got in: a deck under the lowest cabin, stairs, and a hut."""
    top, west, east, back, front = 3.1, -4.4, 4.4, 1.55, 4.9
    boards, steel = coat(linear(0x7b6b58), -0.1), coat(TEAL, 0.18)
    for i in range(12):
        z = back + (front - back) * (i + 0.5) / 12
        shape.block((west + east) / 2, top - 0.04, z, east - west, 0.08, (front - back) / 12 - 0.03, boards, 1.4)
    for z in (back + 0.1, front - 0.1):
        shape.block((west + east) / 2, top - 0.2, z, east - west, 0.22, 0.12, steel, 1.2)
        for x in (west + 0.15, 0, east - 0.15):
            shape.rod((x, -0.4, z), (x, top - 0.1, z), 0.09, steel, 8)
        for a, b in ((west + 0.15, 0), (0, east - 0.15)):
            shape.rod((a, 0.1, z), (b, top - 0.3, z), 0.03, steel, 4)
            shape.rod((b, 0.1, z), (a, top - 0.3, z), 0.03, steel, 4)
    red = coat(RED, 0.12)
    rail = lambda a, b, posts: railing(shape, a, b, posts, red, (0.3, 0.62), 1.05)
    rail((west, top, front), (1.4, top, front), 5)
    rail((3.6, top, front), (east, top, front), 2)
    rail((west, top, back + 0.1), (west, top, front), 3)
    rail((east, top, back + 0.1), (east, top, front), 3)
    # Down towards the visitors.
    steps, foot = 14, front + 5
    for i in range(steps):
        t = (i + 0.5) / steps
        shape.block(2.5, top * (1 - t), front + 5 * t, 2.1, 0.05, 0.34, boards, 1.1)
    for x in (1.4, 3.6):
        shape.rod((x, top - 0.1, front), (x, -0.1, foot), 0.08, steel, 4)
        rail((x, top, front), (x, 0, foot), 4)
    # The hut the wheel was run from. Its window is only a dark hole now.
    x, z, w, d, h = -3.1, 3.7, 1.8, 1.7, 2.2
    wall = coat(CREAM, 0.05)
    shape.block(x, top + 0.45, z, w, 0.9, d, wall, 0.45, 'b')
    for sx in (-1, 1):
        for sz in (-1, 1):
            shape.block(x + sx * (w / 2 - 0.07), top + 1.5, z + sz * (d / 2 - 0.07), 0.14, 1.4, 0.14, wall, 0.7)
    shape.block(x, top + 1.45, z, w - 0.24, 1.2, d - 0.24, DARK, 0.7)
    shape.block(x, top + 2.1, z, w, 0.22, d, wall, 0.6)
    peak = (x, top + h + 0.85, z)
    eave = [(x - w * 0.68, top + h, z + d * 0.7), (x + w * 0.68, top + h, z + d * 0.7), (x + w * 0.68, top + h, z - d * 0.7), (x - w * 0.68, top + h, z - d * 0.7)]
    for i in range(4):
        shape.face([eave[i], eave[(i + 1) % 4], peak], coat(RED, 0.2))
    shape.face(eave[::-1], DARK)


# ---- One cabin. Heights are below the bar.
def outline(wide, deep, y, r=0.34, corner=4):
    """A square with round corners, anticlockwise from above, starting in front."""
    ring = []
    for cx, cz, first in ((1, 1, 0), (1, -1, 1), (-1, -1, 2), (-1, 1, 3)):
        for k in range(corner + 1):
            a = (first + k / corner) * math.pi / 2
            ring.append((cx * (wide - r) + r * math.sin(a), y, cz * (deep - r) + r * math.cos(a)))
    return ring


def skin(shape, sections, tint, inward=False):
    for a, b in zip(sections, sections[1:]):
        for k in range(len(a)):
            n = (k + 1) % len(a)
            face = [a[k], a[n], b[n], b[k]]
            shape.face(face[::-1] if inward else face, tint)


W, D = 1.0, 1.06
SILL, HEAD, FLOOR, ROOF = -1.62, -0.86, -2.5, -0.33
DOOR = 0.37


def seams(p):
    """What the colour is multiplied with: brown along the joints and below."""
    x, y, z = p
    small = noise.noise((x * 4, y * 4, z * 4 + 3))
    low = float(smooth(FLOOR + 0.5, FLOOR, y)) + 0.7 * float(smooth(0.12, 0.0, abs(y - SILL))) + 0.6 * float(smooth(0.1, 0.0, abs(y - HEAD - 0.05)))
    return mix((0.95 + 0.12 * small,) * 3, (0.42, 0.33, 0.25), float(smooth(0.35, 0.95, low + small)) * 0.85)


def cabin():
    shell, trim, door, glass, shards = (Shape() for _ in range(5))
    iron, cream = coat(IRON, 0.1, 2), coat(CREAM, 0.05, 2)
    tub = [outline(W * k, D * k, y, 0.34 * k) for k, y in ((0.55, FLOOR - 0.08), (0.84, FLOOR), (0.95, FLOOR + 0.2), (0.985, FLOOR + 0.5), (1, SILL))]
    skin(shell, tub, seams)
    shell.face(tub[0][::-1], (0.3, 0.27, 0.22))
    skin(trim, [outline(W - 0.09, D - 0.09, FLOOR + 0.5, 0.3), outline(W - 0.05, D - 0.05, SILL, 0.3)], DARK, True)
    trim.face(outline(W - 0.09, D - 0.09, FLOOR + 0.5, 0.3), DARK)
    # A round roof, with a seam over every rib and a lip all round.
    dome = [outline((W + 0.1) * k, (D + 0.1) * k, y, 0.38 * k) for k, y in ((1, HEAD + 0.02), (0.97, HEAD + 0.16), (0.82, HEAD + 0.34), (0.55, HEAD + 0.46), (0.2, ROOF))]
    skin(shell, dome, seams)
    shell.face(dome[-1], (0.8,) * 3)
    skin(trim, [outline(W + 0.13, D + 0.13, HEAD - 0.05, 0.4), outline(W + 0.15, D + 0.15, HEAD + 0.0, 0.4), outline(W + 0.09, D + 0.09, HEAD + 0.05, 0.38)], cream)
    trim.face(outline(W + 0.13, D + 0.13, HEAD - 0.05, 0.4)[::-1], DARK)
    # Belts under the windows and over the floor.
    for y, out in ((SILL, 0.035), (FLOOR + 0.5, 0.02)):
        skin(trim, [outline(W + 0.0, D + 0.0, y - 0.05, 0.34), outline(W + out, D + out, y - 0.03, 0.35), outline(W + out, D + out, y + 0.03, 0.35), outline(W - 0.03, D - 0.03, y + 0.05, 0.32)], cream)
    # Window posts: at every corner, and one in the middle of the long sides.
    posts = [(sx * (W - 0.1), sz * (D - 0.1)) for sx in (-1, 1) for sz in (-1, 1)] + [(sx * W * 0.97, 0) for sx in (-1, 1)] + [(DOOR * s, sz * D * 0.97) for s in (-1, 1) for sz in (-1, 1)]
    for x, z in posts:
        trim.rod((x, SILL, z), (x, HEAD, z), 0.045, cream, 5)
    # Dirt has crept up the panes from below.
    def dirty(p):
        lump = noise.noise((p[0] * 3, p[1] * 3, p[2] * 3))
        return mix(PANE, linear(0x6b675a), float(smooth(SILL + 0.45, SILL, p[1] + 0.25 * lump)) * 0.8)
    levels = np.linspace(SILL + 0.02, HEAD - 0.02, 4)
    skin(glass, [outline(W - 0.07, D - 0.07, y, 0.3) for y in levels], dirty)
    # What is left in the frames where it broke.
    rng = np.random.default_rng((SEED, 31))
    ring = outline(W - 0.07, D - 0.07, 0, 0.3)
    for k in range(len(ring)):
        a, b = np.array(ring[k]), np.array(ring[(k + 1) % len(ring)])
        count = max(1, round(np.linalg.norm(b - a) / 0.22))
        for i in range(count):
            p, q = a + (b - a) * i / count, a + (b - a) * (i + 1) / count
            for foot, way in ((SILL, 1), (HEAD, -1)):
                if rng.random() < 0.3:
                    continue
                tip = p + (q - p) * rng.uniform(0.1, 0.9)
                corners = [(p[0], foot, p[2]), (q[0], foot, q[2]), (tip[0], foot + way * rng.uniform(0.06, 0.34), tip[2])]
                shards.face(corners, PANE)
                shards.face(corners[::-1], PANE)
    # Two benches, seen where the glass is gone.
    for side in (-1, 1):
        trim.block(side * 0.62, -2.02, 0, 0.4, 0.08, 1.6, coat(linear(0x5b4a3a), 0, 2), 0.8)
    # The door stands in a dark hole, on hinges.
    z = D + 0.042
    trim.sheet((-DOOR, FLOOR + 0.16, z), (DOOR, FLOOR + 0.16, z), (DOOR, HEAD - 0.03, z), (-DOOR, HEAD - 0.03, z), DARK, 1)
    w, low, high = 2 * DOOR - 0.03, FLOOR + 0.18, HEAD - 0.06
    for a, b in ((low, SILL + 0.04), (high - 0.07, high)):
        door.block(w / 2, (a + b) / 2, 0.025, w, b - a, 0.05, seams, 0.4)
    for x in (0.035, w - 0.035):
        door.block(x, (SILL + high) / 2, 0.025, 0.07, high - SILL, 0.05, seams, 0.5)
    door.block(w / 2, (SILL + high) / 2, 0.02, w - 0.1, high - SILL - 0.1, 0.012, (0.35, 0.42, 0.45), 0.5)
    door.rod((w - 0.1, SILL - 0.2, 0.05), (w - 0.1, SILL + 0.0, 0.1), 0.016, (0.3, 0.3, 0.3), 5)
    # What it hangs by.
    for side in (-1, 1):
        for x in (-0.62, 0.62):
            hose(trim, [(0, 0, side * 0.5), (x * 0.55, -0.2, side * 0.52), (x, HEAD + 0.2, side * 0.6)], [0.045, 0.04, 0.035], iron, 6)
    trim.rod((0, 0, -0.85), (0, 0, 0.85), 0.12, iron, 8)
    for side in (-1, 1):
        for i in range(8):
            a, b = 2 * math.pi * i / 8, 2 * math.pi * (i + 1) / 8
            corners = [(0, 0, side * 0.85), (0.12 * math.cos(a), 0.12 * math.sin(a), side * 0.85), (0.12 * math.cos(b), 0.12 * math.sin(b), side * 0.85)]
            trim.face(corners if side > 0 else corners[::-1], iron)
    material = plain_material('cabin')
    for name, shape in (('shell', shell), ('trim', trim), ('glass', glass), ('door', door), ('shards', shards)):
        shape.build(name, material, 'edges')


start()
steel = plain_material('steel')
part = Shape()
sector(part)
part.build('sector', steel, 'edges')
part = Shape()
legs(part)
bearing(part)
settle(part.build('side', steel, 'edges'), 0.5, 0.55, 12)
part = Shape()
platform(part)
settle(part.build('deck', steel, 'edges'), 0.6, 0.45, 12)
cabin()
if '--look' not in sys.argv and '--cabin' not in sys.argv:
    export('wheel')
else:
    import bpy
    from look import look
    if '--cabin' in sys.argv:
        bpy.data.objects['door'].location = (-DOOR + 0.015, -D - 0.045, 0)
        bpy.data.objects['door'].rotation_euler = (0, 0, -0.9)
        bpy.data.materials['cabin'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.8
        look(sys.argv[-1], eye=(2.6, -5.2, -0.6), to=(0, 0, -1.3), only=['shell', 'trim', 'glass', 'door'])
    else:
        look(sys.argv[-1], eye=(9, -26, 7), to=(0, 0, 5), only=['side', 'deck'])
