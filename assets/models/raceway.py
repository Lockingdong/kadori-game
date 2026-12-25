# What was left on the raceway, only ever seen from the top of the climb:
# `kart`, nose to the north on the ground, with the `body` that takes a colour;
# `tyres`, a stack of three; and `shelter`, open to the south. raceway.ts
# stands them on the hill. Wear comes from ground.glb in the game.
# From the project root:
#   blender --background --factory-startup --python assets/models/raceway.py
# Writes game/public/assets/raceway.glb. The same seed gives the same file. Add
# `-- --look <png>` for a picture.
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from mathutils import noise  # noqa: E402
from common import RUST, Shape, export, hose, linear, mix, plain_material, smooth, start  # noqa: E402
from kit import cushion, lathe_at, loft, settle  # noqa: E402

CREAM, IRON, STEEL, RUBBER, SEAT = (linear(c) for c in (0xc9bd9c, 0x434c50, 0x7b8078, 0x24272a, 0x3b3431))
WOOD, WALL, TIN, DARK = (linear(c) for c in (0x75644f, 0xa39b88, 0x7d5140, 0x15191b))


def coat(colour, rust=0.15, scale=2.0):
    def tint(p):
        small, broad = noise.noise([v * 2.6 * scale for v in p]), noise.noise([v * 0.6 * scale + 9 for v in p])
        tone = tuple(c * (0.92 + 0.22 * broad + 0.1 * small) for c in colour)
        return mix(tone, tuple(1.2 * c for c in RUST), float(smooth(0.25, 0.6, small + 0.5 * broad + rust)))
    return tint


def solid(shape, made, tint):
    points, faces = made
    for f in faces:
        shape.face([points[i] for i in f], tint)


def tyre(shape, x, y, z, r, wide, sides=12):
    """Upright, rolling north. The rim is a pale dish on both sides."""
    profile = [(r * 0.5, 0.42), (r * 0.86, 0.5), (r, 0.34), (r, -0.34), (r * 0.86, -0.5), (r * 0.5, -0.42)]
    for (r0, a), (r1, b) in zip(profile, profile[1:]):
        for i in range(sides):
            s, t = 2 * math.pi * i / sides, 2 * math.pi * (i + 1) / sides
            at = lambda angle, far, off: (x + off * wide, y + far * math.cos(angle), z + far * math.sin(angle))
            shape.face([at(s, r0, a), at(s, r1, b), at(t, r1, b), at(t, r0, a)][::-1], RUBBER)
    for side in (-1, 1):
        for i in range(sides):
            s, t = 2 * math.pi * i / sides, 2 * math.pi * (i + 1) / sides
            rim = lambda angle: (x + side * 0.42 * wide, y + r * 0.5 * math.cos(angle), z + r * 0.5 * math.sin(angle))
            corners = [(x + side * 0.3 * wide, y, z), rim(s), rim(t)]
            shape.face(corners if side > 0 else corners[::-1], coat(STEEL, 0.3))


def section(z, wide, low, high, power=0.6, count=14):
    ring = []
    for k in range(count):
        a = 2 * math.pi * k / count
        c, s = math.cos(a), math.sin(a)
        ring.append((wide * math.copysign(abs(c) ** power, c), (low + high) / 2 + (high - low) / 2 * math.copysign(abs(s) ** power, s), z))
    return ring


def kart():
    frame, body = Shape(), Shape()
    iron, steel = coat(IRON, 0.25), coat(STEEL, 0.25)
    # Pan and side tubes, with a hoop round each end to bump into.
    frame.block(0, 0.13, 0.05, 0.62, 0.03, 1.5, iron, 0.5)
    for x in (-1, 1):
        hose(frame, [(x * 0.3, 0.16, -0.95), (x * 0.33, 0.15, -0.3), (x * 0.36, 0.15, 0.8)], [0.028] * 3, steel, 6)
    hose(frame, [(-0.42, 0.2, -0.86), (-0.36, 0.2, -1.12), (0, 0.2, -1.2), (0.36, 0.2, -1.12), (0.42, 0.2, -0.86)], [0.035] * 5, steel, 6)
    hose(frame, [(-0.56, 0.22, 0.86), (-0.5, 0.22, 1.06), (0, 0.22, 1.1), (0.5, 0.22, 1.06), (0.56, 0.22, 0.86)], [0.035] * 5, steel, 6)
    for x, z, r, wide in ((-0.52, -0.68, 0.16, 0.17), (0.52, -0.68, 0.16, 0.17), (-0.56, 0.62, 0.2, 0.25), (0.56, 0.62, 0.2, 0.25)):
        tyre(frame, x, r, z, r, wide)
    frame.rod((-0.5, 0.17, -0.68), (0.5, 0.17, -0.68), 0.022, iron, 5)
    frame.rod((-0.5, 0.2, 0.62), (0.5, 0.2, 0.62), 0.025, iron, 5)
    # The seat, split and leaking, and the wheel in front of it.
    solid(frame, cushion(0, 0.26, 0.22, 0.42, 0.12, 0.42, 0.05, 2), SEAT)
    points, faces = cushion(0, 0.5, 0.44, 0.42, 0.5, 0.1, 0.045, 2)
    solid(frame, ([(x, y, z + 0.28 * (y - 0.5)) for x, y, z in points], faces), SEAT)
    frame.rod((0, 0.2, -0.5), (0, 0.52, -0.16), 0.018, iron, 5)
    hose(frame, [(0.15 * math.cos(t), 0.53 + 0.1 * math.sin(t), -0.16 + 0.1 * math.sin(t)) for t in [k * math.pi / 6 for k in range(13)]], [0.016] * 13, RUBBER, 5)
    # The engine behind, under a hoop.
    frame.block(0.16, 0.34, 0.78, 0.34, 0.28, 0.3, iron, 0.3)
    lathe_at(frame, (0.16, 0.48, 0.78), [(0.13, 0), (0.13, 0.06), (0.04, 0.08), (0, 0.08)], steel, 10)
    hose(frame, [(-0.28, 0.2, 0.62), (-0.27, 0.74, 0.7), (-0.18, 0.84, 0.72), (0.18, 0.84, 0.72), (0.27, 0.74, 0.7), (0.28, 0.2, 0.62)], [0.024] * 6, steel, 6)
    # A round nose and a pod on each side, with a pale plate for a number.
    fade = lambda p: (0.96 + 0.14 * noise.noise((p[0] * 3, p[1] * 3, p[2] * 3)) - 0.35 * float(smooth(0.22, 0.08, p[1])),) * 3
    solid(body, loft([section(z, w, lo, hi) for z, w, lo, hi in ((-0.4, 0.3, 0.14, 0.5), (-0.62, 0.31, 0.13, 0.44), (-0.9, 0.28, 0.12, 0.34), (-1.08, 0.2, 0.13, 0.27), (-1.13, 0.1, 0.16, 0.22))][::-1]), fade)
    for x in (-1, 1):
        solid(body, loft([[(px + x * 0.5, y, z) for px, y, z in section(z, w, lo, hi)] for z, w, lo, hi in ((-0.42, 0.07, 0.16, 0.26), (-0.32, 0.12, 0.12, 0.34), (0.26, 0.13, 0.12, 0.38), (0.36, 0.08, 0.16, 0.32))]), fade)
    for a, b, c, d in (((-0.15, 0.41, -0.86), (0.15, 0.41, -0.86), (0.15, 0.53, -0.56), (-0.15, 0.53, -0.56)), ((0.17, 0.5, 0.79), (-0.17, 0.5, 0.79), (-0.17, 0.76, 0.76), (0.17, 0.76, 0.76))):
        frame.face([a, d, c, b][::-1], coat(CREAM, 0.0))
        frame.face([a, d, c, b], coat(CREAM, 0.0))
    material = plain_material('kart')
    settle(frame.build('kart', material, 'edges'), 0.3, 0.55, 12, 0)
    settle(body.build('body', material, 'edges'), 0.3, 0.6, 12, 0)


def tyres():
    stack = Shape()
    for k in range(3):
        y = 0.19 * k
        tone = tuple(1.0 - 0.12 * k + 0.0 * c for c in RUBBER)
        lathe_at(stack, (0.02 * (k % 2), y, 0.015 * k), [(0.17, 0.02), (0.29, 0.0), (0.33, 0.05), (0.33, 0.14), (0.29, 0.19), (0.17, 0.17), (0.17, 0.02)], tone, 10)
    stack.build('tyres', plain_material('tyres'), 'edges')


def shelter():
    """A roof over a bench, a half wall behind, and nothing else."""
    made = Shape()
    wall, tin, wood, iron = coat(WALL, -0.05, 0.6), coat(TIN, 0.2, 0.8), coat(WOOD, 0, 0.8), coat(IRON, 0.2, 0.8)
    long, deep, back, front = 9.0, 3.4, 2.5, 3.05
    made.block(0, 0.02, 0, long + 0.6, 0.5, deep + 0.4, wall, 1.2, 'b')
    made.block(0, 0.85, -deep / 2 + 0.08, long, 1.2, 0.14, wall, 0.9)
    for i in range(5):
        x = -long / 2 + 0.1 + (long - 0.2) * i / 4
        made.rod((x, 0.2, -deep / 2 + 0.1), (x, back + 0.05, -deep / 2 + 0.1), 0.06, iron, 6)
        made.rod((x, 0.2, deep / 2 - 0.1), (x, front + 0.0, deep / 2 - 0.1), 0.06, iron, 6)
        made.rod((x, back, -deep / 2 - 0.1), (x, front, deep / 2 + 0.3), 0.05, iron, 4)
    # Ribs of tin. One sheet has slipped and one is gone.
    count = 30
    for i in range(count):
        if i in (21, 22):
            continue
        x0, x1 = -long / 2 - 0.3 + (long + 0.6) * i / count, -long / 2 - 0.3 + (long + 0.6) * (i + 1) / count
        slip = 0.35 if i in (8, 9) else 0
        z0, z1, y0, y1 = -deep / 2 - 0.4 + slip, deep / 2 + 0.6 + slip, back - 0.02 + 0.05 * slip, front + 0.1 + 0.05 * slip
        for (a, ay), (b, by) in (((x0, 0.05), ((x0 + x1) / 2, 0.1)), (((x0 + x1) / 2, 0.1), (x1, 0.05))):
            made.sheet((a, y1 + ay, z1), (b, y1 + by, z1), (b, y0 + by, z0), (a, y0 + ay, z0), tin, 1.2)
            made.sheet((b, y1 + by - 0.02, z1), (a, y1 + ay - 0.02, z1), (a, y0 + ay - 0.02, z0), (b, y0 + by - 0.02, z0), DARK, 5)
    made.block(-0.6, 0.72, -0.9, 6.4, 0.06, 0.42, wood, 1)
    for x in (-3.4, -0.6, 2.2):
        made.block(x, 0.48, -0.9, 0.08, 0.44, 0.36, iron, 1)
    settle(made.build('shelter', plain_material('shelter'), 'edges'), 1.2, 0.35, 16)


start()
kart()
tyres()
shelter()
if '--look' not in sys.argv:
    export('raceway')
else:
    import bpy
    from look import look
    bpy.data.objects['tyres'].location = (1.6, 0.4, 0)
    bpy.data.objects['shelter'].location = (0, 6, 0)
    look(sys.argv[-1], eye=(2.6, -3.6, 2.2), to=(0.3, 0.6, 0.5))
