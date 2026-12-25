# What is held up in front of you: `torch`, pointing along -z, and `hand`, the
# right one closed round it with the end of a dark sleeve. The origin is in the
# middle of the barrel, as in flashlight.ts, which adds the glass. The mirror
# has a torch of its own. From the project root:
#   blender --background --factory-startup --python assets/models/hand.py
# Writes game/public/assets/hand.glb. The same seed gives the same file. Add
# `-- --look <png>` for a picture.
import math
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402
from common import export, pictured, smooth, start  # noqa: E402
from kit import Parts, aged, bake, cushion, field3, loft, occlude, split  # noqa: E402
from wear import GRIME, blend, paint  # noqa: E402

SKIN, CLOTH, LINING, BODY, HEAD, KNOB = range(6)
FAR = 2.0


def limb(points, radii, sides=14, flat=1.0, up=(0, 1, 0)):
    """A closed skin along a line in any direction. `flat` squeezes it along `up`."""
    points, rings, side = [np.array(p, float) for p in points], [], None
    for i, p in enumerate(points):
        along = points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]
        along /= np.linalg.norm(along)
        if side is None:
            side = np.cross(up, along)
            if np.linalg.norm(side) < 0.1:
                side = np.cross((0, 0, 1), along)
        side = side - along * side.dot(along)
        side /= np.linalg.norm(side)
        other = np.cross(along, side)
        rings.append([p + radii[i] * (side * math.cos(t) + other * math.sin(t) * flat) for t in np.arange(sides) * 2 * math.pi / sides])
    return loft(rings)


def turned(profile, sides=40):
    """Round the line the torch points along."""
    return loft([[(r * math.cos(t), r * math.sin(t), z) for t in np.arange(sides) * 2 * math.pi / sides] for r, z in profile])


# Where each finger lies along the barrel, how thick it is and where it ends.
FINGERS = [(-0.022, 0.0158, 0.88), (0.0135, 0.0165, 0.85), (0.048, 0.0158, 0.88), (0.0805, 0.0138, 0.95)]
WRAP = 0.0635


def round_(a, z, r=WRAP):
    return np.array((r * math.cos(a * math.pi), r * math.sin(a * math.pi), z))


def hand(parts):
    tubes = []
    for i, (z, thick, tip) in enumerate(FINGERS):
        # From the knuckle on the right, down under the barrel, up on the left.
        turn = np.linspace(2.1, tip, 22)
        share = (2.1 - turn) / (2.1 - tip)
        joint = sum(np.exp(-((share - at) / 0.05) ** 2) for at in (0.36, 0.68))
        radii = thick * (1.13 - 0.2 * share + 0.07 * joint - 0.1 * smooth(0.95, 1.0, share))
        lean = 0.005 * (1.5 - i) * share
        path = [round_(a, z + dz) for a, dz in zip(turn, lean)]
        path.append(path[-1] + (path[-1] - path[-2]) * 0.55)
        tubes.append(limb(path, [*radii, radii[-1] * 0.55], 14, up=(0, 0, 1)))
        # Back to the wrist.
        tubes.append(limb([round_(2.1, z), (0.082, 0.012, 0.065 + 0.5 * (z - 0.03)), (0.083, -0.004, 0.125 + 0.1 * z)], [thick * 1.2, thick * 1.35, thick * 1.3], 12))
    tubes.append(limb([(0.071, 0.004, 0.0), (0.076, 0.002, 0.05), (0.08, -0.006, 0.105), (0.0865, -0.018, 0.145)], [0.026, 0.034, 0.034, 0.029], 18, 1.0))
    # The thumb along the top, bent a little at its joint.
    tubes.append(limb([(0.08, 0.004, 0.118), (0.064, 0.036, 0.09), (0.045, 0.06, 0.055), (0.026, 0.0675, 0.02), (0.012, 0.0665, -0.008), (0.006, 0.065, -0.024), (0.003, 0.063, -0.032)],
                      [0.024, 0.0225, 0.0185, 0.0178, 0.0172, 0.0145, 0.008], 16, 0.94))
    tubes.append(limb([(0.0815, -0.008, 0.11), (0.092, -0.026, 0.165), (0.108, -0.047, 0.22), (0.13, -0.077, 0.29)], [0.032, 0.0275, 0.029, 0.032], 18, 0.9))
    parts.melt(tubes, SKIN, 0.0034, 5200, 4)
    # The sleeve, wider than the arm in it.
    path = [np.array(p) for p in ((0.1005, -0.037, 0.193), (0.106, -0.0445, 0.212), (0.127, -0.073, 0.28), (0.166, -0.124, 0.4), (0.22, -0.195, 0.565), (0.3, -0.3, 0.81))]
    fine = [path[i] + (path[i + 1] - path[i]) * t for i in range(5) for t in np.linspace(0, 1, 7, endpoint=False)] + [path[-1]]
    points, sides = [], 26
    along = (path[-1] - path[0]) / np.linalg.norm(path[-1] - path[0])
    a = np.cross(along, (0, 1, 0)); a /= np.linalg.norm(a)
    b = np.cross(a, along)
    rows = [(0, 0.026), *((i, None) for i in range(len(fine)))]
    for i, inner in rows:
        s = i / (len(fine) - 1)
        r = inner or 0.0425 + 0.004 * float(smooth(0.03, 0.1, s)) + 0.042 * s
        for k in range(sides):
            t = 2 * math.pi * k / sides
            crease = 0 if inner else 0.0036 * math.sin(s * 38 + 2.4 * math.sin(t + 5 * s)) * float(smooth(0.08, 0.25, s)) + 0.002 * math.sin(3 * t + 9 * s)
            points.append(fine[i] + (along * 0.03 if inner else 0) + (a * math.cos(t) + b * math.sin(t)) * (r + crease))
    faces = [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k) for i in range(len(rows) - 1) for k in range(sides)]
    faces += [tuple(range(sides))[::-1], tuple(range((len(rows) - 1) * sides, len(rows) * sides))]
    parts.add(points, faces, CLOTH)


def torch(parts):
    move = lambda more: ([(x + FAR, y, z) for x, y, z in more[0]], more[1])
    parts.add(*move(turned([(0.03, 0.222), (0.049, 0.221), (0.0525, 0.214), (0.0525, 0.188), (0.05, 0.184)])), HEAD)
    parts.add(*move(turned([(0.049, 0.186), (0.05, 0.18), (0.05, 0.03), (0.05, -0.12), (0.049, -0.126)])), BODY)
    parts.add(*move(turned([(0.048, -0.122), (0.054, -0.126), (0.055, -0.138), (0.06, -0.15), (0.079, -0.184), (0.083, -0.192), (0.089, -0.196), (0.09, -0.226), (0.087, -0.233), (0.0795, -0.233), (0.0785, -0.2285), (0.05, -0.2205)], 48)), HEAD)
    parts.add(*move(cushion(0, 0.0505, -0.055, 0.026, 0.012, 0.07, 0.004, 1)), HEAD)
    parts.add(*move(cushion(0, 0.057, -0.062, 0.016, 0.008, 0.026, 0.003, 1)), KNOB)


def make(folder):
    parts = Parts()
    hand(parts)
    torch(parts)
    made = parts.build('whole', 40, outward=True)
    occlude(made, 0.09, 0.42)

    def painter(p, n, kind):
        x, y, z = p.T
        turn, away = np.arctan2(y, x) / np.pi, np.hypot(x, y)
        turn = np.where(turn < 0.5, turn + 2, turn)
        c = np.broadcast_to(paint(0xc49272), p.shape) * (1 + 0.035 * field3(900, p, 40, 3))[..., None]
        h = 0.00016 * field3(901, p, 260, 2)
        warm, crease = np.zeros(len(p)), np.zeros(len(p))
        nail, rim = np.zeros(len(p)), np.zeros(len(p))
        reach = np.full(len(p), 9.0)
        for i, (fz, thick, tip) in enumerate(FINGERS):
            share = (2.1 - turn) / (2.1 - tip)
            near = np.abs(z - fz - 0.005 * (1.5 - i) * np.clip(share, 0, 1)) < thick * 1.05
            outer = near & (away > WRAP - 0.004) & (away < WRAP + 0.03)
            for at in (0.0, 0.36, 0.68):
                warm = np.maximum(warm, 0.55 * np.exp(-((share - at) / 0.06) ** 2) * outer)
                for k in (-0.012, 0, 0.012):
                    crease = np.maximum(crease, np.exp(-((share - at - k) / 0.0032) ** 2) * outer * (at > 0))
            warm = np.maximum(warm, 0.6 * smooth(0.88, 1.0, share) * near)
            u, v = (z - fz - 0.005 * (1.5 - i)) / (thick * 0.6), (share - 0.945) / 0.065
            d = np.abs(u) ** 2.6 + np.abs(v) ** 2.6
            nail = np.maximum(nail, smooth(1.05, 0.95, d) * outer * (away > WRAP + thick * 0.35))
            rim = np.maximum(rim, smooth(0.28, 0.05, np.abs(d - 1.1)) * outer * (away > WRAP + thick * 0.35))
        # The thumb, and its nail on top.
        above = (y > 0.055) & (np.abs(x - 0.012) < 0.03) & (z < 0.06)
        for at in (0.018, 0.0225, 0.0135):
            crease = np.maximum(crease, 0.8 * np.exp(-((z - at) / 0.0011) ** 2) * above * (y > 0.07))
        warm = np.maximum(warm, 0.5 * np.exp(-((z - 0.018) / 0.01) ** 2) * above)
        d = np.abs((x - 0.0045 - 0.35 * (z + 0.02)) / 0.0098) ** 2.6 + np.abs((z + 0.0195) / 0.0125) ** 2.6
        nail = np.maximum(nail, smooth(1.05, 0.95, d) * (y > 0.069))
        rim = np.maximum(rim, smooth(0.28, 0.05, np.abs(d - 1.1)) * (y > 0.069))
        c = blend(c, paint(0xb06a55), 0.5 * warm)
        c = blend(c, paint(0x8a5442), 0.55 * crease)
        c = blend(c, paint(0x9b6450), 0.5 * rim)
        c = blend(c, paint(0xd3a390), 0.8 * nail)
        h = h - 0.0005 * crease - 0.0004 * rim + 0.0002 * nail
        # Dirt from everything that was touched tonight.
        c = blend(c, GRIME, 0.2 * smooth(0.4, 1.6, field3(902, p, 30, 3)))

        weave = np.sin((x + z) * 2600) * np.sin((y - z) * 2600)
        cloth = np.broadcast_to(paint(0x2b3038), p.shape) * (0.95 + 0.1 * weave + 0.07 * field3(903, p, 16, 3))[..., None]
        start_, end = np.array((0.1005, -0.037, 0.193)), np.array((0.3, -0.3, 0.81))
        way = (end - start_) / np.linalg.norm(end - start_)
        along = (p - start_) @ way
        for at in (0.021, 0.025):
            stitch = np.exp(-((along - at) / 0.0007) ** 2)
            cloth = blend(cloth, paint(0x565d66), 0.5 * stitch * (np.sin(turn * 260) > -0.3))
            h = h - 0.0006 * stitch * (kind == CLOTH)
        cloth = blend(cloth, paint(0x5a5f64), 0.4 * smooth(0.006, 0.0, along) * smooth(-0.5, 0.6, field3(904, p, 60, 2)))
        cloth = blend(cloth, paint(0x14171b), 0.8 * (along > 0.004) * (n @ way < -0.8))
        c = np.where((kind == CLOTH)[..., None], cloth, c)
        h = np.where(kind == CLOTH, h + 0.0002 * weave, h)

        tx = x - FAR
        spin = np.arctan2(y, tx)
        body = np.broadcast_to(paint(0xb8893a), p.shape).copy()
        ribs = 0.5 + 0.5 * np.cos(z * 2 * np.pi / 0.0085)
        grip = smooth(-0.095, -0.09, z) * smooth(0.165, 0.16, z)
        body = body * (1 - 0.3 * grip * smooth(0.35, 0.0, ribs))[..., None]
        head = np.broadcast_to(paint(0x23282d), p.shape).copy()
        knurl = (np.cos(spin * 40) > 0) * ((z < -0.197) | (z > 0.19))
        t = kind >= BODY
        q = np.where((kind == BODY)[..., None], body, np.where((kind == HEAD)[..., None], head, paint(0x8a3a2e)))
        lift = np.where(kind == BODY, 0.0007 * ribs * grip, 0.0007 * knurl)
        # Dropped more than once: bare metal along the edges.
        edge = 0.4 * smooth(0.004, 0.0, np.abs(z + 0.23)) + 0.3 * smooth(0.004, 0.0, np.abs(z - 0.2185)) + 0.25 * smooth(0.003, 0, np.abs(z + 0.194)) + 0.12 * (kind == BODY)
        q, lift = aged(q, lift, p * 5, 910, edge, -0.05, 0.7, paint(0x8f8d86), paint(0x6b6a66), facing=n)
        inside = (kind == HEAD) & (z < -0.219) & (np.hypot(tx, y) < 0.08)
        q[inside] = paint(0xb8b2a0)
        c = np.where(t[..., None], q, c)
        return c, np.where(t, lift, h)
    colour, height, metres = bake(made, painter, 1024)
    made.data.materials.append(pictured('hand', colour, height, metres, metres, folder, 82))
    split(made, {'hand': (-1, 1, (0, 0, 0)), 'torch': (1, 3, (FAR, 0, 0))})


start()
with tempfile.TemporaryDirectory() as folder:
    make(folder)
    export('hand')
    if '--look' in sys.argv:
        from look import look
        look(sys.argv[-1], eye=(-0.32, -0.95, 0.42), to=(0.05, 0, -0.03))
