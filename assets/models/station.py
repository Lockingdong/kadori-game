# The platform: `car`, one of the three of the train, standing on the deck with
# its nose to the east, and `iron`, everything made of painted steel where it
# stands, in the park's own places. The paint on that is worn in the game, by
# the picture in ground.glb. From the project root:
#   blender --background --factory-startup --python assets/models/station.py
# Writes game/public/assets/station.glb. The same seed gives the same file. Add
# `-- --look <png>` for a picture of the car.
# Floors, stairs and collision follow route.ts and coaster.ts.
import math
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402
from common import Shape, export, hose, lathe, linear, pictured, plain_material, smooth, start  # noqa: E402
from kit import Parts, aged, bake, cushion, field3, lamp, lathe_at, loft, occlude, railing, settle, star, tube, valance as valance_  # noqa: E402
from wear import GRIME, PRIMER, blend, paint  # noqa: E402

DECK = 5.5
RED, TEAL, IVORY, GOLD, IRON = (linear(c) for c in (0x9d4334, 0x43706f, 0xd9c8a0, 0xb98f45, 0x39464c))
SHELL, INSIDE, VINYL, STEEL, RUBBER = range(5)
white = (1.0, 1.0, 1.0)


def section(x, wide, low, rim, thick=0.07, floor=0.32):
    """Across the car: up the outside, over the rim and down to the floor."""
    side = [(0.86, low), (0.97, low + 0.1), (1.0, low + 0.3), (0.985, rim - 0.14), (0.965, rim - 0.035), (0.95, rim),
            (0.95 - thick / 2, rim + 0.005), (0.95 - thick, rim - 0.03), (0.93 - thick, floor + 0.12), (0.88 - thick, floor)]
    right = [(x, y, z * wide) for z, y in side]
    return right + [(x, y, -z) for _, y, z in reversed(right)]


def car(folder):
    parts = Parts()
    # Wide open behind, drawn in and up to a cowl at the nose.
    stations = [(-1.52, 1.1, 0.12, 0.92), (-1.5, 1.14, 0.07, 0.97), (-1.2, 1.16, 0.06, 1.0), (-0.75, 1.17, 0.06, 0.9), (-0.2, 1.17, 0.06, 0.86),
                (0.35, 1.17, 0.06, 0.88), (0.8, 1.15, 0.06, 0.95), (1.1, 1.1, 0.07, 1.04)]
    parts.add(*loft([section(*s) for s in stations]), SHELL)
    # The cowl, a rounded box that closes the front.
    nose = []
    for x, wide, low, top in ((1.02, 1.07, 0.07, 1.1), (1.2, 1.05, 0.08, 1.06), (1.36, 0.98, 0.11, 0.95), (1.48, 0.86, 0.17, 0.78), (1.55, 0.68, 0.27, 0.6), (1.57, 0.4, 0.36, 0.48)):
        middle, half = (low + top) / 2, (top - low) / 2
        ring = []
        for k in range(24):
            a = 2 * math.pi * k / 24
            c, s = math.cos(a), math.sin(a)
            ring.append((x, middle + half * math.copysign(abs(s) ** 0.55, s), wide * math.copysign(abs(c) ** 0.55, c)))
        nose.append(ring)
    parts.add(*loft(nose), SHELL)
    parts.add(*cushion(-1.42, 0.62, 0, 0.12, 0.72, 2.0, 0.04, 2), SHELL)
    # Two benches, each with a high back in two halves and a bar over the knees.
    for x in (-0.92, 0.28):
        parts.add(*cushion(x + 0.1, 0.46, 0, 0.56, 0.26, 1.82, 0.07), VINYL)
        for z in (-0.47, 0.47):
            back = [(px - 0.18 * (py - 0.5), py, pz) for px, py, pz in cushion(x - 0.2, 0.88, z, 0.17, 0.86, 0.84, 0.07)[0]]
            parts.add(back, cushion(x - 0.2, 0.88, z, 0.17, 0.86, 0.84, 0.07)[1], VINYL)
            head = cushion(x - 0.36, 1.41, z, 0.13, 0.2, 0.46, 0.055)
            parts.add(*head, VINYL)
        bar = [(x + 0.5, 0.36 + 0.0, 0.97, .024, .024), (x + 0.46, 0.7, 0.975, .024, .024), (x + 0.4, 0.8, 0.94, .024, .024), (x + 0.39, 0.82, 0.86, .024, .024)]
        for side in (1, -1):
            points, faces = tube([(px, py, pz * side, a, b) for px, py, pz, a, b in bar], 8)
            parts.add(points, faces, STEEL)
        pad = [(x + 0.39 + 0.0002 * i, 0.82, zz, r, r) for i, (zz, r) in enumerate(zip((-0.88, -0.8, -0.78, 0.78, 0.8, 0.88), (.024, .024, .042, .042, .024, .024)))]
        points = []
        # tube() cannot run along z, so this one is turned by hand.
        rings = [[(px + r * math.cos(t), py + r * math.sin(t), pz) for t in np.arange(10) * math.pi / 5] for px, py, pz, r, _ in pad]
        parts.add(*loft(rings), RUBBER)
    # Bumper and coupling.
    for x in (-1.62, 1.6):
        parts.add(*cushion(x, 0.26, 0, 0.14, 0.12, 0.6, 0.04, 2), STEEL)
    for x in (-0.95, 0.85):
        for z in (-1.06, 1.06):
            wheel = [[(x + r * math.cos(t), 0.12 + r * math.sin(t), z + dz) for t in np.arange(16) * math.pi / 8] for r, dz in ((0.06, -0.05), (0.13, -0.05), (0.14, 0), (0.13, 0.05), (0.06, 0.05))]
            parts.add(*loft(wheel), STEEL)
    # A row of lamps along each side, all dead.
    made = parts.build('car', 42, outward=True)
    occlude(made, 0.7, 0.3, floor=0)

    def painter(p, n, kind):
        x, y, z = p.T
        side = np.abs(z)
        inner = (kind == SHELL) & (((n[:, 2] * np.sign(z) < -0.3) & (x < 1.0)) | ((y < 0.36) & (n[:, 1] > 0.6)))
        red, cream, gold, blue = paint(0xa43c2e), paint(0xe0d0a6), paint(0xc4933f), paint(0x2f5058)
        c = np.broadcast_to(red, p.shape).copy()
        h = np.zeros(len(p))
        # A cream flash that narrows towards the back, edged in gold.
        middle = 0.5 + 0.05 * np.sin(x * 2.0)
        half = 0.035 + 0.1 * smooth(-1.6, 1.3, x)
        flash = np.abs(y - middle) - half
        c = blend(c, cream, smooth(0.004, -0.004, flash))
        c = blend(c, gold, smooth(0.012, 0.006, np.abs(flash - 0.02)))
        c = blend(c, blue, smooth(0.22, 0.21, y))
        c = blend(c, gold, smooth(0.01, 0.005, np.abs(y - 0.225)))
        # A star on both cheeks of the nose, and one in front.
        c = blend(c, red, star(x - 0.62, y - middle, 0.1) * (side > 0.9))
        c = blend(c, red, star(z, y - middle, 0.13) * (x > 1.4))
        seam = np.minimum(np.abs(x + 0.35), np.abs(x - 0.98))
        c = blend(c, GRIME, 0.7 * smooth(0.007, 0.002, seam) * (side > 0.9))
        h = h - 0.002 * smooth(0.007, 0.002, seam)
        c[inner] = (paint(0x4b4f4c) * (1 + 0.05 * field3(500, p, 5, 2))[..., None])[inner]
        pleat = np.abs((z / 0.13) % 1 - 0.5)
        vinyl = np.broadcast_to(paint(0x3c3532), p.shape) * (0.82 + 0.3 * smooth(0.5, 0.3, pleat))[..., None]
        torn = smooth(0.9, 1.05, field3(501, p, 5, 3)) * (field3(502, p, 1.4, 1) > 0.1)
        vinyl = blend(vinyl, paint(0x857349) * (0.9 + 0.1 * field3(503, p, 40, 2))[..., None], torn)
        c[kind == VINYL] = vinyl[kind == VINYL]
        h = np.where(kind == VINYL, -0.006 * smooth(0.36, 0.5, pleat) - 0.006 * torn, h)
        c[kind == STEEL] = paint(0x4a4f50)
        c[kind == RUBBER] = paint(0x24272a)
        edge = 0.42 * smooth(0.05, 0.0, np.abs(y - 0.93)) * (kind == SHELL) + 0.35 * smooth(0.18, 0.05, y) + 0.2 * (kind == STEEL)
        chips = np.where(kind == VINYL, -9.0, np.where(kind == RUBBER, -0.6, 0.02))
        return aged(c, h, p, 510, edge, chips, 1.4, PRIMER * 0.75, facing=n)
    colour, height, metres = bake(made, painter)
    made.data.materials.append(pictured('car', colour, height, metres, metres, folder, 78))


# ---- Painted steel, where it stands.
def shelter(iron):
    roof, west, east, north, south = DECK + 4.12, 20.3, 35.7, -72.5, -61.5
    for x in (23, 33):
        for z in (-71, -62.2):
            lathe_at(iron, (x, DECK, z), [(0.2, 0), (0.2, 0.03), (0.14, 0.05), (0.13, 0.22), (0.095, 0.3), (0.085, 0.36)], TEAL, 14)
            iron.rod((x, DECK + 0.36, z), (x, roof - 0.12, z), 0.078, TEAL, 14)
            for y in (1.1, 3.0):
                lathe_at(iron, (x, DECK + y, z), [(0.079, -0.05), (0.1, -0.02), (0.1, 0.02), (0.079, 0.05)], GOLD, 14)
            # Curled brackets out to the beams.
            for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                line = [(x + dx * r, roof - d, z + dz * r) for r, d in ((0.07, 1.0), (0.12, 0.72), (0.27, 0.45), (0.5, 0.26), (0.85, 0.15))]
                hose(iron, line, [0.026] * 5, TEAL, 6)
                curl = [(x + dx * (0.24 + 0.11 * math.cos(t)), roof - 0.27 + 0.11 * math.sin(t), z + dz * (0.24 + 0.11 * math.cos(t))) for t in np.linspace(0, 1.75 * math.pi, 10)]
                hose(iron, curl, [0.014] * 10, GOLD, 5)
    # Beams, and lighter ones across them.
    for z in (-71, -66.6, -62.2):
        iron.block((west + east) / 2, roof - 0.05, z, east - west - 0.3, 0.16, 0.09, TEAL, 2)
    for x in np.arange(west + 0.7, east, 1.4):
        iron.block(x, roof + 0.07, (north + south) / 2, 0.06, 0.08, south - north - 0.2, IRON, 3)
    # A cut-out valance all round, in the colours of the roof.
    valance = lambda ax, az, bx, bz, out: valance_(iron, (ax, az), (bx, bz), roof, out, (RED, IVORY), GOLD)
    valance(west, south, east, south, (0, 1))
    valance(east, north, west, north, (0, -1))
    valance(east, south, east, north, (1, 0))
    valance(west, north, west, south, (-1, 0))
    for x in (22.6, 27.3, 31.9):
        lamp(iron, x, roof - 0.05, -65, 0.75, TEAL, IVORY, IRON)
    # What the signs hang from.
    for x, z in ((21.8, -66.3), (21.8, -63.7), (28.0, -62.2), (29.0, -62.2)):
        iron.rod((x, roof, z), (x, DECK + 2.8, z), 0.016, IRON, 6)
    for z in (-65.8, -64.2):
        iron.rod((33.86, DECK + 1.5, z), (33.86, DECK + 0.9, z), 0.022, IRON, 6)


def edges(iron):
    # A capping rail on the sheet walls round the platform.
    top = DECK + 1.02
    for (ax, az), (bx, bz) in (((22, -72), (34, -72)), ((22, -72), (22, -67)), ((22, -63), (22, -62)), ((34, -72), (34, -69.8)),
                               ((34, -68.2), (34, -62)), ((22, -62), (26, -62)), ((31, -62), (34, -62))):
        iron.rod((ax, top, az), (bx, top, bz), 0.055, TEAL, 8)
        for x, z in ((ax, az), (bx, bz)):
            lathe_at(iron, (x, top - 1.0, z), [(0.07, 0), (0.07, 1.0), (0.09, 1.03), (0.07, 1.09), (0, 1.12)], TEAL, 10)
    # Where to stand behind.
    iron.block(28, DECK + 0.004, -67.35, 11.6, 0.008, 0.1, GOLD, 1.5)
    # Stairs and ramp.
    for x in (26, 31):
        railing(iron, (x, 0, -42), (x, DECK, -62), 11, RED, (0.22, 0.6), 1.0, 0.25)
    for z in (-67, -63):
        railing(iron, (-4, 0, z), (22, DECK, z), 12, TEAL, (0.3, 0.65))
    # The last rail of the climb, bent a little by whoever leaned on it.
    from_, to = -69.8, -68.2
    # climbHeight(climbEnd) in coaster.ts.
    share = (56.4 - 34) / (57.4 - 34)
    high = DECK + (15.1 - DECK) * share * share * (3 - 2 * share)
    # Kept straight: the piece hangs from it.
    iron.rod((56.45, high + 0.95, from_), (56.45, high + 0.95, to), 0.03, IRON, 10)
    iron.rod((56.45, high + 0.5, from_), (56.45, high + 0.5, to), 0.02, IRON, 8)
    for z in (from_, to):
        lathe_at(iron, (56.45, high, z), [(0.08, 0), (0.08, 0.015), (0.034, 0.03), (0.034, 0.93), (0.045, 0.95), (0.034, 0.985), (0, 1.0)], IRON, 10)


def controls(iron):
    """The switch box for the train, on the pillar by the way down."""
    x, y, z = 23, DECK + 1.35, -62.2
    iron.block(x, y, z - 0.17, 0.34, 0.5, 0.16, IVORY, 0.3)
    iron.block(x, y + 0.02, z - 0.262, 0.26, 0.38, 0.02, IRON, 0.3)
    for k, tint in enumerate((RED, TEAL, IVORY)):
        cx, cy = x - 0.07 + 0.07 * k, y + 0.12
        for t in range(10):
            a, b = 2 * math.pi * t / 10, 2 * math.pi * (t + 1) / 10
            ring = lambda r, d, a: (cx + r * math.cos(a), cy + r * math.sin(a), z - 0.27 - d)
            iron.face([ring(0.026, 0, b), ring(0.026, 0, a), ring(0.022, 0.025, a), ring(0.022, 0.025, b)][::-1], tint)
            iron.face([ring(0.022, 0.025, b), ring(0.022, 0.025, a), (cx, cy, z - 0.3)][::-1], tint)
    iron.rod((x, y - 0.08, z - 0.27), (x + 0.03, y - 0.02, z - 0.4), 0.012, IRON, 6)
    lathe_at(iron, (x + 0.03, y - 0.02, z - 0.4), [(0, -0.026), (0.022, -0.016), (0.026, 0), (0.022, 0.016), (0, 0.026)], RED, 10)
    hose(iron, [(x, y + 0.25, z - 0.17), (x, y + 0.6, z - 0.14), (x, DECK + 4.0, z - 0.1)], [0.014] * 3, IRON, 6)


start()
with tempfile.TemporaryDirectory() as folder:
    car(folder)
    iron = Shape()
    shelter(iron)
    edges(iron)
    controls(iron)
    settle(iron.build('iron', plain_material('iron'), 'edges'), 0.3, 0.5, 16)
    export('station')
    if '--look' in sys.argv:
        from look import look
        look(sys.argv[-1], eye=(3.4, -3.6, 2.4), to=(0, 0, 0.6), only=['car'])
