# The office: `desk` with its chair, `cabinet`, its top `drawer` and the `frame`
# of the mirror, each round its own origin, and `iron`, everything else painted,
# in the park's own places. From the project root:
#   blender --background --factory-startup --python assets/models/office.py
# Writes game/public/assets/office.glb. The same seed gives the same file. Add
# `-- --look <png>` for a picture of the desk, or `cabinet` before the path.
# The cabinet and the way its drawer runs follow drawer.ts, the frame lantern.ts.
import math
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402
from common import Shape, export, linear, pictured, plain_material, smooth, start  # noqa: E402
from kit import Parts, aged, bake, cushion, field3, lamp, loft, occlude, settle, split, tube  # noqa: E402
from wear import GRIME, PRIMER, blend, paint  # noqa: E402

TEAL, IVORY, IRON, WOOD, DARK, CARD = (linear(c) for c in (0x43706f, 0xd9c8a0, 0x4b5658, 0x6b5540, 0x3c3029, 0x8d7150))


def bar(points, r, sides=8):
    return tube([(x + i * 1e-5, y + i * 1e-5, z, r, r) for i, (x, y, z) in enumerate(points)], sides)


def round_(at, profile, sides=16):
    """A closed turned shape standing on `at`."""
    x, y, z = at
    return loft([[(x + r * math.cos(t), y + h, z + r * math.sin(t)) for t in np.arange(sides) * 2 * math.pi / sides] for r, h in profile])


# ---- A steel cabinet, the drawer that jams, and a gilded frame.
STEEL, DRAWER, METAL, LINING, FOLDER, GILT, LABEL = range(7)
WIDE, HIGH = 1.24, 1.94


def cabinet(folder):
    parts = Parts()
    box = lambda x, y, z, w, h, d, kind, r=0.006: parts.add(*cushion(x, y, z, w, h, d, r, 1), kind)
    box(0, 0.315, 0.004, 0.56, 0.61, 0.552, STEEL)
    box(0, 0.958, 0, 0.57, 0.05, 0.57, STEEL, 0.012)
    box(0, 0.78, 0.262, 0.556, 0.33, 0.03, STEEL, 0.004)
    for side in (-1, 1):
        box(side * 0.269, 0.777, 0, 0.022, 0.33, 0.55, STEEL, 0.004)
        for z in (-0.24, 0.24):
            box(side * 0.24, 0.006, z, 0.05, 0.02, 0.05, METAL, 0.003)
    def front(x, y, z):
        box(x, y, z, 0.505, 0.272, 0.022, DRAWER, 0.008)
        # A cup to pull it by, and a holder with a blank card.
        parts.add(*bar([(x - .075, y + .03, z - .008), (x - .072, y + .03, z - .034), (x - .055, y + .03, z - .042), (x + .055, y + .03, z - .042), (x + .072, y + .03, z - .034), (x + .075, y + .03, z - .008)], 0.0085), METAL)
        box(x, y + 0.085, z - 0.012, 0.11, 0.05, 0.006, METAL, 0.002)
        box(x, y + 0.085, z - 0.0145, 0.092, 0.034, 0.004, LABEL, 0.001)
    front(0, 0.46, -0.281)
    front(0, 0.17, -0.281)
    parts.add(*round_((0.2, 0.9, -0.29), [(0.001, 0), (0.001, 0.001), (0.001, 0.002)], 4), METAL)
    # The drawer, with its middle in front at y 0.
    front(3, 0, 0)
    box(3, -0.112, 0.25, 0.462, 0.016, 0.48, LINING, 0.003)
    for side in (-1, 1):
        box(3 + side * 0.229, -0.02, 0.25, 0.014, 0.19, 0.48, LINING, 0.003)
    box(3, -0.02, 0.486, 0.45, 0.19, 0.014, LINING, 0.003)
    rng = np.random.default_rng(7)
    for i in range(7):
        y = -0.096 + i * 0.0135
        turn, dx = rng.uniform(-0.045, 0.045), rng.uniform(-0.008, 0.008)
        points, faces = cushion(0, y, 0, 0.4, 0.011, 0.31, 0.003, 1)
        c, s = math.cos(turn), math.sin(turn)
        parts.add([(3 + dx + x * c - z * s, yy, 0.205 + x * s + z * c) for x, yy, z in points], faces, FOLDER)
    # The frame, one moulding run round the glass.
    w, h = WIDE / 2, HIGH / 2
    profile = [(-0.012, 0.03), (-0.012, -0.02), (0.0, -0.028), (0.012, -0.024), (0.03, -0.046), (0.055, -0.054), (0.072, -0.044), (0.082, -0.05), (0.094, -0.04), (0.096, 0.03)]
    points, faces, n = [], [], len(profile)
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        points += [(6 + sx * (w + out), sy * (h + out), z) for out, z in profile]
    for k in range(4):
        # Cut finely enough along each side for the light in the corners.
        for j in range(n):
            a, b = k * n + j, (k + 1) % 4 * n + j
            c, d = (k + 1) % 4 * n + (j + 1) % n, k * n + (j + 1) % n
            faces.append((a, b, c, d))
    parts.add(points, faces, GILT)
    made = parts.build('cabinet', 38, outward=True)
    occlude(made, 0.35, 0.35)

    def painter(p, n, kind):
        x, y, z = p.T
        c = np.broadcast_to(paint(0x5f6b64), p.shape).copy()
        c[kind == DRAWER] = paint(0x6d7972)
        c[kind == METAL] = paint(0x8a8c86) * 0.8
        c[kind == LINING] = paint(0x4a524e)
        c[kind == LABEL] = paint(0xc9bb95)
        fold = np.broadcast_to(paint(0x93805a), p.shape) * (0.9 + 0.1 * field3(700, p, 12, 3) + 0.1 * np.sin(y * 900))[..., None]
        c[kind == FOLDER] = fold[kind == FOLDER]
        h = np.zeros(len(p))
        edge = 0.32 * (kind == STEEL) * smooth(0.05, 0.0, y) + 0.12 * (kind == STEEL) + 0.3 * (kind == METAL)
        # Rust has run out of the drawer that jams.
        jam = np.maximum(smooth(0.03, 0.0, np.abs(np.abs(x - 3 * (x > 1.5)) - 0.25)), smooth(0.03, 0, np.abs(np.where(x > 1.5, y, y - 0.78) - 0.13)))
        edge = edge + 0.42 * jam * ((kind == DRAWER) & (x > 1.5) | (kind == STEEL) & (y > 0.6))
        # Leaves carved along the frame, thin gold over red clay.
        gx, gy = np.abs(x - 6), np.abs(y)
        along = np.where(gx - WIDE / 2 > gy - HIGH / 2, y, x - 6)
        away = np.maximum(gx - WIDE / 2, gy - HIGH / 2)
        leaf = np.cos(along * 2 * np.pi / 0.074 + 9 * np.abs(away - 0.045))
        bead = np.cos(along * 2 * np.pi / 0.0145)
        gold = np.broadcast_to(paint(0x8d7244), p.shape) * (0.8 + 0.2 * smooth(-0.6, 0.6, np.where(away > 0.068, bead, leaf)))[..., None]
        gold = blend(gold, paint(0x4f3529), smooth(0.6, 1.2, field3(701, p, 7, 4)) * 0.65)
        g = kind == GILT
        c[g] = gold[g]
        h = np.where(g, 0.004 * smooth(-0.6, 0.6, leaf) * (away < 0.068) + 0.0016 * bead * (away >= 0.068), h)
        chips = np.where(np.isin(kind, (FOLDER, LABEL)), -9.0, np.where(g, -0.15, np.where(kind == LINING, 0.12, 0.05)))
        return aged(c, h, p, 710, edge, chips, np.where(g, 0.8, 1.2), PRIMER * 0.7, facing=n)
    colour, height, metres = bake(made, painter)
    made.data.materials.append(pictured('cabinet', colour, height, metres, metres, folder, 78))
    split(made, {'cabinet': (-1, 1, (0, 0, 0)), 'drawer': (2, 4, (3, 0, 0)), 'frame': (5, 7, (6, 0, 0))})


# ---- The desk, its chair and what was not worth taking.
TOP, SIDE, KNOB, PAD, SHADE, LEATHER = range(6)


def desk(folder):
    parts = Parts()
    box = lambda x, y, z, w, h, d, kind, r=0.008: parts.add(*cushion(x, y, z, w, h, d, r, 1), kind)
    box(0, 0.745, 0, 2.4, 0.05, 1.1, TOP, 0.014)
    for side in (-1, 1):
        box(side * 0.88, 0.4, 0, 0.52, 0.64, 1.0, SIDE)
        box(side * 0.88, 0.045, 0, 0.48, 0.09, 0.94, KNOB)
        for y, h in ((0.61, 0.17), (0.41, 0.19), (0.2, 0.19)):
            box(side * 0.88, y, -0.505, 0.45, h, 0.022, SIDE)
            parts.add(*bar([(side * .88 - .05, y, -.512), (side * .88 - .048, y, -.538), (side * .88 + .048, y, -.538), (side * .88 + .05, y, -.512)], 0.007, 6), KNOB)
        # Panels on the side that faces the room.
        box(side * 0.88, 0.4, 0.503, 0.4, 0.48, 0.018, SIDE)
    box(0, 0.44, 0.42, 1.25, 0.56, 0.03, SIDE)
    box(0.1, 0.774, -0.2, 0.72, 0.008, 0.46, PAD, 0.003)
    # A lamp whose arm has dropped, a pot with one pencil and a wire tray.
    parts.add(*round_((-0.86, 0.77, -0.05), [(0.1, 0), (0.1, 0.018), (0.07, 0.03), (0.02, 0.04), (0.016, 0.07)]), SHADE)
    parts.add(*bar([(-.86, .83, -.05), (-.88, .98, -.06), (-.84, 1.12, -.04), (-.74, 1.17, .02), (-.66, 1.12, .06)], 0.009), KNOB)
    hood = []
    way, side_ = np.array((0.5, -0.8, 0.33)), None
    way /= np.linalg.norm(way)
    a = np.cross(way, (0, 1, 0)); a /= np.linalg.norm(a)
    b = np.cross(way, a)
    for d, r in ((0, 0.02), (0.01, 0.034), (0.05, 0.045), (0.09, 0.088), (0.12, 0.098), (0.118, 0.092), (0.085, 0.078), (0.05, 0.03)):
        hood.append([tuple(np.array((-.67, 1.13, .055)) + way * d + (a * math.cos(t) + b * math.sin(t)) * r) for t in np.arange(16) * math.pi / 8])
    parts.add(*loft(hood), SHADE)
    parts.add(*round_((0.75, 0.77, -0.3), [(0.036, 0), (0.038, 0.09), (0.034, 0.09), (0.032, 0.01)], 14), SHADE)
    parts.add(*bar([(.76, .785, -.3), (.79, .93, -.31)], 0.0037, 6), PAD)
    for y in (0.79, 0.83):
        loop = [(0.92, y, 0.05), (1.1, y, 0.05), (1.1, y, 0.38), (0.92, y, 0.38)]
        for i in range(4):
            u, v = np.array(loop[i]), np.array(loop[(i + 1) % 4])
            w = np.abs(v - u) + 0.008
            box(*((u + v) / 2), *w, KNOB, 0.003)
    for k in range(6):
        box(0.92 + 0.036 * k, 0.786, 0.215, 0.005, 0.005, 0.33, KNOB, 0.002)
    # The chair, turned a little, as it was left.
    chair = Parts()
    add = lambda more, kind: chair.add(*more, kind)
    add(cushion(0, 0.45, 0, 0.44, 0.07, 0.43, 0.03, 2), LEATHER)
    back = cushion(0, 0.8, -0.2, 0.42, 0.3, 0.055, 0.025, 2)
    add(([(x, y, z - 0.14 * (y - 0.65)) for x, y, z in back[0]], back[1]), LEATHER)
    for s in (-1, 1):
        add(cushion(s * 0.19, 0.21, 0.18, 0.04, 0.42, 0.04, 0.008, 1), SIDE)
        add(cushion(s * 0.19, 0.4, -0.2, 0.04, 0.8, 0.035, 0.008, 1), SIDE)
        add(cushion(s * 0.19, 0.2, -0.01, 0.025, 0.03, 0.36, 0.006, 1), SIDE)
    add(cushion(0, 0.25, 0.18, 0.36, 0.03, 0.025, 0.006, 1), SIDE)
    c, s = math.cos(0.32), math.sin(0.32)
    parts.add([(0.12 + x * c + z * s, y, -0.62 - x * s + z * c) for x, y, z in chair.points], chair.faces, 0)
    parts.kinds[-len(chair.kinds):] = chair.kinds
    made = parts.build('desk', 40, outward=True)
    occlude(made, 0.5, 0.3, floor=0)

    def painter(p, n, kind):
        x, y, z = p.T
        grain = field3(720, p * np.array((0.6, 6, 6)), 5, 3)
        c = np.broadcast_to(paint(0x6f543a), p.shape) * (0.9 + 0.13 * grain)[..., None]
        upright = np.broadcast_to(paint(0x634a35), p.shape) * (0.9 + 0.13 * field3(721, p * np.array((6, 0.6, 6)), 5, 3))[..., None]
        c[kind == SIDE] = upright[kind == SIDE]
        # Varnish worn through where arms have lain, and rings from cups.
        worn = smooth(0.25, 1.0, field3(722, p, 2.2, 3) + 0.9 * np.exp(-((x - 0.1) / 0.6) ** 2 - ((z + 0.5) / 0.14) ** 2))
        c = blend(c, paint(0x9b8262), 0.6 * worn * (kind == TOP))
        for a, b in ((0.62, 0.1), (0.68, 0.13), (-0.45, 0.28)):
            c = blend(c, paint(0x3a2c20), 0.55 * smooth(0.006, 0.002, np.abs(np.hypot(x - a, z - b) - 0.041)) * (kind == TOP) * smooth(-0.8, 0.3, field3(723, p, 14, 2)))
        c[kind == KNOB] = paint(0x4b4a46)
        pad = np.broadcast_to(paint(0x33473d), p.shape) * (0.95 + 0.08 * field3(724, p, 30, 2))[..., None]
        c[kind == PAD] = pad[kind == PAD]
        c[kind == SHADE] = paint(0x43706f)
        hide = np.broadcast_to(paint(0x4c3a30), p.shape) * (0.95 + 0.1 * field3(725, p, 20, 3))[..., None]
        crack = smooth(0.12, 0.02, np.abs(field3(726, p, 9, 3)))
        hide = blend(hide, paint(0x8b7552), 0.5 * crack * smooth(0.0, 0.7, field3(727, p, 3, 2)))
        c[kind == LEATHER] = hide[kind == LEATHER]
        dust = 0.4 * smooth(0.6, 0.95, n[:, 1]) * smooth(-0.5, 0.6, field3(728, p, 5, 3))
        edge = 0.3 * (kind == KNOB) + 0.22 * (kind == SHADE)
        chips = np.where(np.isin(kind, (KNOB, SHADE)), 0.06, -9.0)
        c, h = aged(c, 0.0012 * grain * (kind < 2) - 0.002 * crack * (kind == LEATHER), p, 730, edge, chips, 1.1, PRIMER * 0.7, facing=n)
        return blend(c, paint(0x8b8271), dust), h
    colour, height, metres = bake(made, painter)
    made.data.materials.append(pictured('desk', colour, height, metres, metres, folder, 78))


# ---- Frames, shelves and pipes, where they stand.
def fittings(s):
    # The window to the west: a frame and a sill, the panes long gone.
    for z in (17.53, 21.97):
        s.block(20, 1.485, z, 0.26, 1.43, 0.06, WOOD, 0.5)
    s.block(20, 2.18, 19.75, 0.26, 0.06, 4.5, WOOD, 0.6)
    s.block(20.03, 0.785, 19.75, 0.36, 0.04, 4.6, WOOD, 0.6)
    for z in (17.58, 21.92):
        s.block(20.08, 1.485, z, 0.03, 1.36, 0.04, IVORY, 0.5)
    # Door frames: the side door, and the way in from the back passage.
    for z in (22.52, 24.48):
        s.block(20, 1.25, z, 0.27, 2.5, 0.07, WOOD, 0.5)
    s.block(20, 2.52, 23.5, 0.27, 0.07, 2.03, WOOD, 0.5)
    for x in (24.53, 27.47):
        s.block(x, 1.45, 17, 0.07, 2.9, 0.27, WOOD, 0.5)
    s.block(26, 2.92, 17, 3.0, 0.07, 0.27, WOOD, 0.5)
    # Skirting.
    for x, z, w, d in ((24.5, 24.885, 8.9, 0.025), (28.885, 21, 0.025, 7.8), (22.3, 17.115, 4.4, 0.025), (28.2, 17.115, 1.4, 0.025), (20.115, 20, 0.025, 5)):
        s.block(x, 0.08, z, w, 0.16, d, DARK, 0.8)
    lamp(s, 24.6, 3.46, 20.8, 0.55, TEAL, IVORY, IRON)
    # An empty steel rack.
    for z in (18.9, 21.3):
        for x in (28.5, 28.84):
            for dx, dz, w, d in ((0, 0, .035, .004), (0, 0, .004, .035)):
                s.block(x + (w / 2 if w > d else 0) * (1 if x < 28.6 else -1), 0.95, z + (d / 2 if d > w else 0) * (1 if z < 20 else -1), w, 1.9, d, IRON, 0.5)
    for y in (0.12, 0.7, 1.28, 1.86):
        s.block(28.67, y, 20.1, 0.36, 0.012, 2.4, IRON, 0.4)
        for x in (28.49, 28.85):
            s.block(x, y - 0.015, 20.1, 0.008, 0.04, 2.4, IRON, 0.6)
    for (y0, z0), (y1, z1) in (((0.12, 18.9), (1.86, 21.3)), ((1.86, 18.9), (0.12, 21.3))):
        s.rod((28.86, y0, z0), (28.86, y1, z1), 0.007, IRON, 5)
    # Cartons folded flat, left on the bottom shelf.
    for k in range(4):
        s.block(28.66 + 0.01 * (k % 2), 0.135 + 0.016 * k, 19.6 + 0.03 * k, 0.32, 0.014, 0.7 - 0.05 * k, CARD, 0.4)
    # A conduit from the switch by the door up to the lamp.
    s.block(24.3, 1.25, 17.13, 0.08, 0.12, 0.03, IVORY, 0.5)
    s.rod((24.3, 1.3, 17.12), (24.3, 3.42, 17.12), 0.011, IRON, 6)
    s.rod((24.3, 3.42, 17.12), (24.6, 3.42, 20.8), 0.011, IRON, 6)


start()
with tempfile.TemporaryDirectory() as folder:
    cabinet(folder)
    desk(folder)
    iron = Shape()
    fittings(iron)
    settle(iron.build('iron', plain_material('iron'), 'edges'), 0.25, 0.5, 14)
    export('office')
    if '--look' in sys.argv:
        from look import look
        if 'cabinet' in sys.argv:
            import bpy
            bpy.data.objects['drawer'].location = (0, 0.55, 0.78)
            bpy.data.objects['frame'].location = (1.1, -0.1, 1.1)
            look(sys.argv[-1], eye=(0.1, 2.6, 1.7), to=(0.45, 0, 0.85), only=['cabinet', 'drawer', 'frame'])
        else:
            look(sys.argv[-1], eye=(-1.6, 2.6, 1.8), to=(0, 0, 0.6), only=['desk'])
