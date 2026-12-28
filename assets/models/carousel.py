# The carousel: `round` is the deck and all that stands on it, `roof` what it
# carries, both with the origin in the middle on the ground, and `horse` one of
# the twelve, with the origin on its pole at deck height, facing east. `coat` is
# what was left on one of them, from raincoat.py, with the same origin. From the
# project root:
#   blender --background --factory-startup --python assets/models/carousel.py
# Writes game/public/assets/carousel.glb. The same seed gives the same file. Add
# `-- --look <png>` for a picture of a horse, or `-- round --look <png>`.
# Heights and radii follow carousel.ts and the wall in route.ts.
import math
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
from common import DECK, SEED, Shape, export, pictured, smooth, start  # noqa: E402
from kit import (Atlas, Parts, aged, bake, base, bulb, cells, field3, leaves, length, line, mix_, occlude, pipe as pipe_,  # noqa: E402
                 planks, rounded, shade, spot, star, tube, turntable, wrap as wrap_)
from raincoat import raincoat  # noqa: E402
from wear import DEEP, GRIME, PRIMER, blend, field, flower, leaf, paint, weathered  # noqa: E402

CREAM, GOLD, RED, TEAL, BLUE, PINK, LEAF, WOOD = map(paint, (0xe6d9ba, 0xb98f45, 0x9a3d30, 0x3c7573, 0x3f6286, 0xc98d7c, 0x6b8258, 0x7d6248))
IRON = paint(0x4a5054)
# The piece of paper lies on the deck near its edge.
QUIET = PRIMER * 0.5

SKIRT = 7.38
SECTOR = 2 * math.pi * SKIRT / 16
# One picture of the roof goes round two of its twenty-four bays.
EAVE, BAYS = 6.62, 24
PAIR = 2 * math.pi * EAVE / (BAYS / 2)
TALL = 3.18

ROUND = Atlas({'deck': 512, 'skirt': 160, 'edge': 40, 'panel': 240, 'pole': 40, 'pot': 24})
ROOF = Atlas({'cloth': 400, 'board': 236, 'under': 300, 'edge': 32, 'pot': 24, 'sweep': 32})
CLOTH = [(6.62, 4.46), (5.2, 5.0), (3.6, 5.63), (2, 6.3), (0.45, 6.98)]


def scroll(x, y, r, wide):
    """A curl of gold leaf: how far inside its line each place is."""
    away, angle = np.hypot(x, y), np.arctan2(y, x)
    turn = (angle / (2 * np.pi)) % 1
    coil = np.minimum.reduce([np.abs(away - r * (1 - (turn + k) / 2.4)) for k in range(3)])
    return smooth(wide / 2 + 0.002, wide / 2 - 0.002, coil) * (away < r * 1.02)


# ---- Pictures.
def round_picture():
    put, spread = ROUND.put, ROUND.spread
    u, s = spread('deck', 2.0)
    put('deck', planks(u, s, SECTOR, 2.0, 20, paint(0x7c4a3c)))

    # The skirt: red with a star between two curls, then cream with a garland.
    tall = 0.46
    u, s = spread('skirt', tall)
    red = np.abs(u - 0.5) < 0.25
    c = np.where(red[..., None], RED, CREAM)
    x = np.where(red, u - 0.5, (u + 0.5) % 1 - 0.5) * SECTOR
    y = s - 0.225
    half = SECTOR / 4
    # The frame steps in at its corners.
    ax, ay = half - 0.06 - np.abs(x), 0.165 - np.abs(y)
    frame = np.where((ax < 0.08) & (ay < 0.05), np.minimum(np.abs(ax - 0.08) + 0 * ay, np.abs(ay - 0.05)), np.minimum(np.where(ay > 0.05, np.abs(ax), 9), np.where(ax > 0.08, np.abs(ay), 9)))
    c = blend(c, np.where(red[..., None], GOLD, TEAL), smooth(0.009, 0.005, frame))
    gem = star(x, y, 0.125, 8, 0.5)
    curl = np.maximum(scroll(np.abs(x) - 0.29, y + 0.012, 0.085, 0.02), scroll(0.5 - np.abs(x), y - 0.03, 0.055, 0.016))
    dots = smooth(0.016, 0.012, np.hypot(np.abs(x) - 0.17, y))
    on_red = blend(blend(blend(c, GOLD, np.maximum(curl, dots)), CREAM, gem), GOLD, star(x, y, 0.06, 8, 0.6))
    # Hung between two knots, with a flower in the middle.
    hang = -0.09 + 0.13 * (x / 0.5) ** 2
    rope = smooth(0.022, 0.014, np.abs(y - hang)) * (np.abs(x) < 0.52)
    on_cream = blend(c, LEAF * (0.85 + 0.25 * np.sin(x * 160))[..., None], rope)
    for at in (-0.33, 0.33):
        petals, heart = flower(x - at, y - hang, 0.045, at, 5)
        on_cream = blend(blend(on_cream, PINK, petals), GOLD, heart)
    petals, heart = flower(x, y - hang, 0.075, 0.3, 6)
    on_cream = blend(blend(on_cream, RED, petals), GOLD, heart)
    knot = smooth(0.034, 0.028, np.hypot(np.abs(x) - 0.52, y - 0.05))
    on_cream = blend(on_cream, BLUE, knot)
    c = np.where(red[..., None], on_red, on_cream)
    h = 0.0012 * (gem + curl) * red + 0.001 * (rope + petals) * ~red
    seam = np.minimum(np.abs(u - 0.25), np.abs(u - 0.75)) * SECTOR
    screw = np.hypot(seam - 0.028, np.minimum(np.abs(s - 0.04), np.abs(s - 0.41)))
    c = blend(c, GRIME, 0.8 * smooth(0.006, 0.002, seam))
    h -= 0.003 * smooth(0.006, 0.002, seam)
    h += 0.003 * smooth(0.012, 0.004, screw) + 0.0024 * field(180, u, s, 5, 4, 2)
    knocked = np.maximum(smooth(0.09, 0, s), 0.8 * smooth(0.02, 0.008, screw))
    c, h = weathered(c, h, u, s, 181, edge=0.7 * knocked, chips=-0.02, grime=1.2, moss=0.7)
    put('skirt', (blend(c, GRIME, 0.55 * smooth(0.1, 0, s)), h))

    u, s = spread('edge', 0.16)
    c, h = base(u, GOLD)
    c = blend(c, IRON, smooth(0.075, 0.08, s))
    x, _ = cells(u, 8, SECTOR)
    bolt = np.hypot(x, (s - 0.13) * 1.35)
    c = blend(blend(c, GRIME, 0.7 * smooth(0.034, 0.018, bolt)), PRIMER * 0.8, 0.6 * smooth(0.02, 0.016, bolt))
    h += 0.006 * smooth(0.021, 0.01, bolt)
    put('edge', weathered(c, h, u, s, 190, edge=0.35, chips=-0.1, primer=QUIET))

    # The housing lies on its side: up the panel is along the picture. One
    # kind shows hills under a moon, the other a tall vase of flowers. All of it
    # is paint: nothing here may shine like a mirror.
    rows = ROUND.strips['panel'][1]
    wide = 2 * 0.95 * math.tan(math.pi / 12)
    v, t = np.meshgrid((np.arange(rows) + 0.5) / rows, (np.arange(1024) + 0.5) / 1024 * TALL)
    first = v < 0.5
    x = ((v * 2) % 1 - 0.5) * wide
    c = np.where(first[..., None], TEAL, CREAM)
    side = wide / 2 - np.abs(x)
    c = blend(c, GOLD, smooth(0.03, 0.026, side))
    # Two frames, one over the other, with a round top.
    y = t - 1.25
    arch = np.where(y > 0.42, 0.17 - np.hypot(x, y - 0.42), np.minimum(0.17 - np.abs(x), y + 0.5))
    view = smooth(0, 0.004, arch)
    sky = mix_(paint(0xb9b7a0), paint(0x4f7686), np.clip((y + 0.1) / 0.7, 0, 1)[..., None])
    sky = blend(sky, paint(0xe8dcb4), smooth(0.05, 0.046, np.hypot(x - 0.05, y - 0.36)))
    for k, tone in enumerate((0x6f8784, 0x57705f, 0x3f5546)):
        ridge = 0.12 - 0.14 * k + 0.05 * np.sin(x * (17 + 6 * k) + k * 2) + 0.02 * np.sin(x * 47 + k)
        sky = blend(sky, paint(tone), smooth(0.004, -0.004, y - ridge))
    vase = np.broadcast_to(paint(0xd8c9a2), c.shape).copy()
    bowl = 0.075 * np.sqrt(np.clip(1 - ((y + 0.32) / 0.13) ** 2, 0, 1)) + 0.03 * (np.abs(y + 0.18) < 0.05)
    for a in np.linspace(-1.05, 1.05, 7):
        far = 0.42 - 0.1 * abs(a)
        px, py = far * math.sin(a) * 0.32, -0.15 + far
        stem = np.abs(x - px * np.clip((y + 0.18) / (py + 0.18), 0, 1) ** 1.5)
        vase = blend(vase, LEAF, smooth(0.006, 0.003, stem) * (y > -0.18) * (y < py))
        vase = np.maximum(0, blend(vase, LEAF, leaf(x - px * 0.5, y - (py - 0.18) / 2, 0.09, 0.016, math.pi / 2 - a)))
        petals, heart = flower(x - px, y - py, 0.05, a, 6)
        vase = blend(blend(vase, (RED, PINK, BLUE)[int(abs(a) * 3) % 3], petals), GOLD, heart)
    vase = blend(vase, BLUE, smooth(0, 0.004, bowl - np.abs(x)))
    vase = blend(vase, CREAM, line(y, -0.32, 0.016) * (bowl > np.abs(x)))
    c = blend(c, np.where(first[..., None], sky, vase), view)
    c = blend(c, GOLD, line(arch, -0.008, 0.02))
    h = 0.004 * line(arch, -0.008, 0.02) + 0.003 * smooth(0.03, 0.026, side)
    # Below and above it, a diamond in a box.
    for middle, tall_ in ((0.36, 0.2), (2.25, 0.2), (2.82, 0.22)):
        gem = 1 - np.abs(x) / 0.13 - np.abs(t - middle) / (tall_ * 0.8)
        box = np.minimum(0.17 - np.abs(x), tall_ - np.abs(t - middle))
        c = blend(c, np.where(first[..., None], CREAM, RED), smooth(0, 0.04, gem))
        c = blend(c, GOLD, np.maximum(smooth(0.5, 0.55, gem), line(box, 0, 0.012)))
        h += 0.001 * smooth(0, 0.04, gem)
    c, h = weathered(c, h, v, t, 200, edge=0.45 * smooth(0.3, 0, t) + 0.25 * smooth(0.02, 0.005, side), chips=-0.08, grime=1.3, fade=0.01)
    put('panel', (c.transpose(1, 0, 2), h.T))

    # Brass, wound with a groove: once round goes up the strip.
    u, s = spread('pole', 0.24)
    c, h = base(u, GOLD)
    wound = (u * 1.5 / 0.12 + s / 0.24) % 1
    c = blend(c, DEEP, 0.75 * smooth(0.16, 0.08, np.abs(wound - 0.5)))
    h -= 0.003 * smooth(0.2, 0.05, np.abs(wound - 0.5))
    put('pole', weathered(c, h, u, s, 210, chips=0.1, grime=1.1, primer=QUIET))
    u, s = spread('pot', 0.3)
    put('pot', weathered(*base(u, CREAM), u, s, 220, grime=1.4))
    return ROUND.colour, ROUND.height


def roof_picture():
    put, spread = ROOF.put, ROOF.spread
    # Canvas, sewn from a red and a cream width. Rain has sorted the dirt.
    tall = length(CLOTH)
    u, s = spread('cloth', tall)
    c = np.where((u < 0.5)[..., None], RED, CREAM)
    seam = np.abs((u * 2 + 0.5) % 1 - 0.5) * PAIR / 2
    weave = field(230, u, s, 200, 60, 2)
    c = c * (0.95 + 0.03 * weave)[..., None]
    c = blend(c, GRIME, 0.5 * smooth(0.05, 0.01, seam))
    streak, mould = field(231, u, s, 26, 0.35, 4), field(232, u, s, 5, 1.4, 5)
    c = blend(c, GRIME, 0.16 + 0.24 * smooth(0, 2, streak) + 0.3 * smooth(1.8, 0, s))
    c = blend(c, paint(0x3c4336), 0.6 * smooth(0.5, 1.6, mould + 0.5 * smooth(2, 0, s)))
    # Bleached where the sun reached.
    c = blend(c, paint(0xc9bda4), 0.22 * smooth(0.2, 1.8, field(233, u, s, 3, 0.6, 3)))
    # Patches, sewn on, and small tears.
    for px, py, w, h_ in ((0.2, 1.7, 0.3, 0.22), (0.72, 3.1, 0.24, 0.3), (0.86, 0.9, 0.2, 0.16)):
        inside = np.minimum(w - np.abs(u - px) * PAIR, h_ - np.abs(s - py))
        c = blend(c, paint(0x8f7a62), 0.75 * smooth(0, 0.01, inside))
        c = blend(c, GRIME, 0.7 * line(inside, 0.03, 0.012) * (np.sin((u * PAIR + s) * 90) > 0))
    put('cloth', (np.clip(c, 0, 1), 0.0015 * weave - 0.004 * smooth(0.04, 0, seam) + 0.004 * field(234, u, s, 8, 1.2, 3)))

    # The boards round the edge: a painted shield on every bay.
    tall = 0.66
    u, s = spread('board', tall)
    red = u < 0.5
    x = ((u * 2) % 1 - 0.5) * PAIR / 2
    y = s - 0.36
    c = np.where(red[..., None], RED, CREAM)
    c = blend(c, np.where(red[..., None], RED * 0.72, CREAM * 0.84), smooth(0.7, 0.72, np.abs(x)))
    oval = 1 - np.hypot(x / 0.3, y / 0.18)
    inner = np.where(red[..., None], paint(0xd8cba6), paint(0x4d7476))
    c = blend(c, inner, smooth(0, 0.02, oval))
    c = blend(c, GOLD, smooth(0.07, 0.05, np.abs(oval + 0.04)))
    h = 0.006 * smooth(0.08, 0.03, np.abs(oval + 0.04))
    # A bunch of flowers in one, a star in the other.
    bunch = c
    for px, py, r, tone in ((-0.09, -0.02, 0.055, PINK), (0.09, -0.02, 0.055, BLUE), (0, 0.045, 0.07, RED)):
        for turn in (0.5, 2.6, -1.2):
            bunch = blend(bunch, LEAF, leaf(x - px, y - py, 0.12, 0.022, turn + px * 6))
    for px, py, r, tone in ((-0.09, -0.02, 0.055, PINK), (0.09, -0.02, 0.055, BLUE), (0, 0.045, 0.07, RED)):
        petals, heart = flower(x - px, y - py, r, px * 9, 6)
        bunch = blend(blend(bunch, tone, petals), GOLD, heart)
    c = np.where(red[..., None], bunch, blend(c, GOLD, star(x, y, 0.13, 6, 0.5)))
    curl = np.maximum(scroll(np.abs(x) - 0.47, y - 0.03, 0.12, 0.026), scroll(np.abs(x) - 0.6, y + 0.13, 0.07, 0.02))
    c = blend(c, GOLD, curl)
    h += 0.004 * curl
    c = blend(c, GOLD, np.maximum(smooth(tall - 0.05, tall - 0.045, s), smooth(0.055, 0.05, s)))
    side = PAIR / 4 - np.abs(x)
    c = blend(c, GRIME, 0.7 * smooth(0.012, 0.004, side))
    h -= 0.004 * smooth(0.01, 0.003, side)
    c, h = weathered(c, h, u, s, 240, edge=0.6 * smooth(0.1, 0, s) + 0.3 * smooth(0.05, 0.01, side), chips=0.02, grime=1.3)
    put('board', (c, h))

    # Boards overhead, once white. Water came through here and there.
    tall = 5.7
    u, s = spread('under', tall)
    c, h = base(u, paint(0xb8ab8e))
    x, n = cells(u, 14, PAIR)
    tones = np.random.default_rng((SEED, 31)).normal(1, 0.06, 14)
    c = c * tones[n][..., None] * (0.95 + 0.05 * field(250, u, s * 0.2, 90, 1.5, 3))[..., None]
    gap = PAIR / 28 - np.abs(x)
    c = blend(c, paint(0x2a251f), 0.85 * smooth(0.012, 0.004, gap))
    wet = field(251, u, s, 4, 0.7, 4)
    c = blend(c, paint(0x6b5738), 0.55 * smooth(0.5, 0.75, wet) * (1 - 0.6 * smooth(0.8, 1.3, wet)))
    c = blend(c, paint(0x3a4034), 0.6 * smooth(1.2, 2, wet))
    c, h = weathered(c, h - 0.004 * smooth(0.01, 0.003, gap), u, s, 252, chips=0.12, grime=1.0, primer=WOOD * 0.9)
    put('under', (c, h))
    u, s = spread('edge', 0.16)
    put('edge', weathered(*base(u, GOLD), u, s, 260, edge=0.2, chips=0.05))
    u, s = spread('pot', 0.3)
    put('pot', weathered(*base(u, CREAM), u, s, 265, grime=1.4))
    u, s = spread('sweep', 0.3)
    put('sweep', weathered(*base(u, IRON), u, s, 270, chips=0.3))
    return ROOF.colour, ROOF.height


# ---- Shapes.
def round_part(material):
    made, level = Shape(True), ROUND.level
    wrap = lambda *rest: wrap_(made, level, *rest)
    rng = turntable(made, level, SKIRT, [7.26, 5.26, 3.26, 1.26], 0.95, SECTOR, 29)
    # The housing in the middle, twelve panels on an iron foot.
    wrap([(1.3, DECK), (1.29, 0.6), (1.14, 0.63), (1.1, 0.7), (1.0, 0.73)], 'edge', shade(0.5, 0.8, 0.6), 24, 4)
    for i in range(12):
        a, b = 2 * math.pi * (i - 0.5) / 12, 2 * math.pi * (i + 0.5) / 12
        low, high = (level('panel', (i % 2 + e) / 2) for e in (0.01, 0.99))
        r = 0.95 / math.cos(math.pi / 12)
        for k in range(3):
            p, q = 0.72 + TALL * k / 3, 0.72 + TALL * (k + 1) / 3
            made.face([spot(a, r, p), spot(b, r, p), spot(b, r, q), spot(a, r, q)], shade(0.6, 1.4, 0.55),
                      [((p - 0.72) / TALL, low), ((p - 0.72) / TALL, high), ((q - 0.72) / TALL, high), ((q - 0.72) / TALL, low)])
        # A batten over every corner.
        t = (i + 0.5) * math.pi / 6
        made.rod(spot(t, r, 0.72), spot(t, r, 3.9), 0.03, lambda p: (0.8, 0.8, 0.8), 6)
        first = len(made.uvs) - 24
        for k in range(6):
            made.uvs[first + k * 4:first + k * 4 + 4] = [(0, level('edge', 0.1 + 0.05 * k)), (0, level('edge', 0.15 + 0.05 * k)), (1.6, level('edge', 0.15 + 0.05 * k)), (1.6, level('edge', 0.1 + 0.05 * k))]
    wrap([(0.99, 2.6), (1.04, 2.63), (1.04, 2.69), (0.99, 2.72)], 'edge', shade(0, 1, 1), 24, 4)
    wrap([(0.98, 3.86), (1.06, 3.9), (1.1, 3.96), (1.35, 4.12), (1.5, 4.24)], 'edge', shade(0, 1, 0.9), 24, 4)
    # A brass pole through every horse, with a knob at either end.
    for i in range(12):
        x, y, z = spot(math.pi * i / 6, 5.4, 0)
        light = lambda p: (0.55 + 0.45 * float(smooth(0.5, 1.0, p[1])),) * 3
        pipe_(made, level, [(x, DECK, z), (x, 1.8, z), (x, 3.0, z), (x, 4.24, z)], [0.036] * 4, 'pole', light, 8, 1.5)
        for y, wide in ((DECK, 0.1), (4.14, 0.09)):
            for (r0, h0), (r1, h1) in zip([(wide, 0), (wide, 0.03), (0.05, 0.07)], [(wide, 0.03), (0.05, 0.07), (0.036, 0.1)]):
                for k in range(8):
                    a, b = k * math.pi / 4, (k + 1) * math.pi / 4
                    at = lambda t, r, h: (x + r * math.sin(t), y + h, z + r * math.cos(t))
                    made.face([at(a, r0, h0), at(b, r0, h0), at(b, r1, h1), at(a, r1, h1)], light, [(k / 8, level('edge', 0.2))] * 4)
    # The piece lies near the edge. Leaves keep to the middle.
    leaves(made, level, rng, 130, lambda rng: (rng.uniform(0, 2 * math.pi), rng.choice([rng.uniform(1.15, 1.9), rng.uniform(1.3, 5.6)])))
    made.build('round', material, 'edges')


def roof_part(material):
    made, level = Shape(True), ROOF.level
    fine = 4
    steps = BAYS * fine

    # Sinking between the ribs, with the edge under the boards.
    def eave(n, r, y):
        sink = math.sin(math.pi * (n % fine) / fine) * 0.014 * r
        return spot(2 * math.pi * n / steps, r, y - sink)
    whole, done = length(CLOTH), 0
    for (r0, y0), (r1, y1) in zip(CLOTH, CLOTH[1:]):
        step = math.dist((r0, y0), (r1, y1))
        low, high = level('cloth', done / whole), level('cloth', (done + step) / whole)
        done += step
        for n in range(steps):
            a, b = n / (2 * fine), (n + 1) / (2 * fine)
            fold = lambda p: (0.82 + 0.18 * abs(math.cos(math.atan2(p[0], p[2]) * BAYS / 2)),) * 3
            made.face([eave(n, r0, y0), eave(n + 1, r0, y0), eave(n + 1, r1, y1), eave(n, r1, y1)], fold, [(a, low), (b, low), (b, high), (a, high)])
    # The shields, scalloped below, with a rim to them.
    top = lambda k: 4.5 + 0.05 * math.cos(2 * math.pi * k / fine)
    foot = lambda k: 3.84 + 0.13 * abs(math.cos(math.pi * k / fine)) ** 1.5
    for n in range(steps):
        t0, t1 = 2 * math.pi * n / steps, 2 * math.pi * (n + 1) / steps
        a, b = n / (2 * fine), (n + 1) / (2 * fine)
        up = lambda y: level('board', min(1, max(0, (y - 3.84) / 0.71)))
        rows = [0, 0.4, 1]
        for r, back in ((6.7, False), (6.62, True)):
            for p, q in zip(rows, rows[1:]):
                y = [foot(n) + (top(n) - foot(n)) * p, foot(n + 1) + (top(n + 1) - foot(n + 1)) * p, foot(n + 1) + (top(n + 1) - foot(n + 1)) * q, foot(n) + (top(n) - foot(n)) * q]
                corners = [spot(t0, r, y[0]), spot(t1, r, y[1]), spot(t1, r, y[2]), spot(t0, r, y[3])]
                places = [(a, up(y[0])), (b, up(y[1])), (b, up(y[2])), (a, up(y[3]))]
                if back:
                    corners.reverse()
                    places = [(u * 0.3, level('under', 0.05 + 0.1 * (h - up(3.84)))) for u, h in reversed(places)]
                made.face(corners, (lambda p: (0.4, 0.4, 0.4)) if back else (lambda p: (1.0,) * 3), places)
        for edge, flip in ((top, False), (foot, True)):
            rim = [spot(t0, 6.7, edge(n)), spot(t1, 6.7, edge(n + 1)), spot(t1, 6.62, edge(n + 1)), spot(t0, 6.62, edge(n))]
            made.face(rim[::-1] if flip else rim, lambda p: (0.8, 0.8, 0.8), [(a, level('edge', 0.4))] * 4)
    rng = np.random.default_rng((SEED, 33))
    for i in range(BAYS * 2):
        t = 2 * math.pi * (i + 0.5) / (BAYS * 2)
        out, side = np.array(spot(t, 1, 0)), np.array((math.cos(t), 0, -math.sin(t)))
        bulb(made, level, out * 6.7 + np.array((0, 4.44, 0)), out, side, np.array((0, 1, 0)), i * 0.13, rng)
    # Overhead, with its sweeps.
    for ring in range(3):
        r0, r1 = 1.0 + 5.62 * ring / 3, 1.0 + 5.62 * (ring + 1) / 3
        for i in range(BAYS):
            a, b = 2 * math.pi * i / BAYS, 2 * math.pi * (i + 1) / BAYS
            low, high = level('under', (6.62 - r0) / 5.7), level('under', (6.62 - r1) / 5.7)
            dim = lambda p: (0.45 + 0.4 * float(smooth(1, 5, math.hypot(p[0], p[2]))),) * 3
            made.face([spot(a, r0, 4.26 + 0.05 * ring), spot(b, r0, 4.26 + 0.05 * ring), spot(b, r1, 4.31 + 0.05 * ring), spot(a, r1, 4.31 + 0.05 * ring)], dim, [(i / 2, low), (i / 2 + 0.5, low), (i / 2 + 0.5, high), (i / 2, high)])
    for i in range(12):
        t = 2 * math.pi * i / 12
        pipe_(made, level, [spot(t, 1.2, 4.18), spot(t, 6.6, 4.24)], [0.055, 0.045], 'sweep', lambda p: (0.7, 0.7, 0.7), 6)
        t += math.pi / 12
        pipe_(made, level, [spot(t, 1.2, 4.2), spot(t, 6.6, 4.27)], [0.035, 0.03], 'sweep', lambda p: (0.6, 0.6, 0.6), 5)
    wrap_(made, level, [(0.5, 6.93), (0.46, 7.02), (0.3, 7.1), (0.24, 7.16), (0.33, 7.24), (0.35, 7.33), (0.28, 7.42), (0.12, 7.5), (0.06, 7.58), (0.05, 7.66), (0, 7.7)], 'edge', shade(0, 1, 1), 16, 2)
    made.build('roof', material, 'edges')


Y = 0.98
COAT, HAIR, CLOTH_, SADDLE, STRAP, GILT = range(6)
TRUNK = [(-0.72, Y + .03, .1, .1), (-0.62, Y + .045, .185, .205), (-0.42, Y + .035, .225, .255), (-0.12, Y - .02, .215, .235),
         (0.18, Y - .01, .21, .245), (0.36, Y + .04, .185, .235), (0.5, Y + .09, .11, .15)]
EYE = np.array((0.728, Y + .605, .079))
CREST = rounded([(0.655, Y + .765, 0), (0.56, Y + .7, 0), (0.45, Y + .54, 0), (0.345, Y + .38, 0), (0.22, Y + .24, 0)], 4)


def trunk(x):
    xs = [p[0] for p in TRUNK]
    return tuple(float(np.interp(x, xs, [p[k] for p in TRUNK])) for k in (1, 2, 3))


def carve(parts):
    y = Y
    line_ = lambda *p: tube([(a, y + b, z, w, h) for a, b, z, w, h in p])
    body = [
        tube([(x, up, 0, w, h) for x, up, w, h in TRUNK], 16),
        # Neck, head, jaw and cheeks.
        line_((0.24, .0, 0, .16, .2), (0.38, .13, 0, .145, .195), (0.48, .3, 0, .112, .17), (0.57, .47, 0, .088, .135), (0.625, .61, 0, .078, .1), (0.655, .7, 0, .05, .06)),
        line_((0.57, .665, 0, .066, .075), (0.66, .625, 0, .082, .098), (0.76, .55, 0, .07, .082), (0.86, .465, 0, .052, .06), (0.95, .385, 0, .05, .055), (1.0, .335, 0, .042, .046), (1.015, .315, 0, .026, .03)),
        line_((0.63, .54, 0, .06, .07), (0.72, .5, 0, .056, .05), (0.84, .415, 0, .036, .035), (0.94, .325, 0, .034, .028), (0.965, .3, 0, .02, .018)),
        # Front legs: one folded, one reaching. Shoulder, knee, fetlock, hoof.
        line_((0.3, .0, .1, .09, .15), (0.42, -.13, .115, .078, .1), (0.54, -.25, .115, .055, .066), (0.635, -.335, .115, .047, .053), (0.65, -.4, .115, .035, .04), (0.6, -.5, .115, .03, .033), (0.57, -.555, .115, .04, .042), (0.53, -.6, .115, .034, .036)),
        line_((0.53, -.585, .115, .036, .038), (0.475, -.665, .115, .056, .058)),
        line_((0.28, .0, -.1, .09, .15), (0.4, -.15, -.115, .078, .1), (0.54, -.31, -.115, .055, .064), (0.665, -.42, -.115, .046, .051), (0.74, -.455, -.115, .034, .038), (0.84, -.495, -.115, .03, .033), (0.89, -.52, -.115, .04, .042), (0.935, -.545, -.115, .034, .036)),
        line_((0.92, -.535, -.115, .036, .038), (1.01, -.585, -.115, .056, .058)),
        # Back legs, pushing off. Haunch, stifle, hock, fetlock, hoof.
        line_((-0.42, .06, .09, .13, .19), (-0.5, -.1, .115, .108, .15), (-0.53, -.25, .12, .076, .095), (-0.62, -.35, .12, .052, .062), (-0.73, -.425, .12, .05, .056), (-0.79, -.52, .12, .034, .038), (-0.86, -.62, .12, .04, .042), (-0.91, -.665, .12, .034, .036)),
        line_((-0.895, -.65, .12, .036, .038), (-0.97, -.725, .12, .056, .058)),
        line_((-0.4, .06, -.09, .13, .19), (-0.42, -.12, -.115, .108, .145), (-0.41, -.28, -.12, .074, .092), (-0.485, -.39, -.12, .052, .06), (-0.58, -.475, -.12, .05, .055), (-0.62, -.585, -.12, .034, .037), (-0.66, -.69, -.12, .04, .042), (-0.69, -.74, -.12, .034, .036)),
        line_((-0.68, -.725, -.12, .036, .038), (-0.73, -.8, -.12, .056, .058)),
    ]
    for side in (1, -1):
        body += [line_((0.605, .69, .045 * side, .024, .032), (0.6, .755, .052 * side, .026, .03), (0.61, .82, .056 * side, .016, .02), (0.625, .875, .054 * side, .005, .006)),
                 # Brow, cheek and nostril.
                 line_((0.69, .645, .052 * side, .016, .016), (0.735, .64, .062 * side, .02, .016), (0.775, .605, .056 * side, .012, .012)),
                 line_((0.62, .53, .045 * side, .035, .05), (0.68, .54, .05 * side, .038, .055), (0.74, .52, .042 * side, .028, .035)),
                 line_((0.94, .4, .032 * side, .018, .022), (0.985, .365, .034 * side, .02, .022), (1.0, .34, .03 * side, .012, .014))]
    parts.melt(body, COAT, 0.012, 2500, 6)

    # The mane falls to both sides in carved locks that turn back at the end.
    hair = [tube([(*p, w, w) for p, w in zip(CREST, np.linspace(.03, .045, len(CREST)))])]
    rng = np.random.default_rng((SEED, 40))
    for side in (1, -1):
        for i in range(10):
            at = CREST[round(i / 9.6 * (len(CREST) - 1))]
            w = np.interp(i, [0, 3, 6, 10], [.07, .095, .135, .185])
            long = rng.uniform(0.85, 1.15) * np.interp(i, [0, 10], [0.8, 1.15])
            path = rounded([at + np.array((0, .005, 0)), at + np.array((-.005, -.035 * long, side * w * .72)), at + np.array((-.02, -.12 * long, side * w * 1.05)),
                            at + np.array((-.06, -.195 * long, side * w * 1.16)), at + np.array((-.125, -.225 * long, side * w * 1.2)), at + np.array((-.175, -.195 * long, side * w * 1.18))], 2)
            thick = np.interp(np.linspace(0, 1, len(path)), [0, .25, .6, 1], [.02, .03, .027, .004])
            hair.append(tube([(*p, t * .8, t * .85) for p, t in zip(path, thick)], 8))
    for side in (-.02, .02, 0):
        path = rounded([(0.62, y + .77, side), (0.68, y + .76, side * 1.6), (0.735, y + .69, side * 2), (0.77, y + .62, side * 1.4)], 2)
        hair.append(tube([(*p, t, t) for p, t in zip(path, np.linspace(.028, .006, len(path)))], 8))
    # The tail streams out behind.
    for i, (dy, dz, long) in enumerate(((0, 0, 1), (.05, .035, .86), (-.03, -.035, .92), (.02, -.05, .75), (-.06, .04, .8))):
        path = rounded([(-0.66, y + .13, dz * .3), (-0.78, y + .19 + dy * .5, dz), (-0.78 - .16 * long, y + .12 + dy, dz * 1.3), (-0.78 - .26 * long, y - .08 + dy, dz * 1.5), (-0.78 - .27 * long, y - .3 * long + dy, dz * 1.3), (-0.78 - .33 * long, y - .43 * long + dy, dz)], 2)
        thick = np.interp(np.linspace(0, 1, len(path)), [0, .2, .55, 1], [.03, .05, .046, .006])
        hair.append(tube([(*p, t, t) for p, t in zip(path, thick)], 8))
    parts.melt(hair, HAIR, 0.009, 1900, 1)


def dress(parts, tree):
    """Everything put on the horse after it was carved."""
    def snap(p, off):
        near, normal = tree.find_nearest(Vector((p[0], -p[2], p[1])))[:2]
        near = near + normal * off
        return np.array((near.x, near.z, -near.y)), np.array((normal.x, normal.z, -normal.y))

    def strap(path, wide, kind=STRAP, off=0.009, steps=3, closed=False):
        path = rounded([*path, path[0]] if closed else path, steps)
        rows = []
        for i, p in enumerate(path):
            along = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]
            middle, n = snap(p, off)
            side = np.cross(n, along)
            side *= wide / 2 / np.linalg.norm(side)
            rows.append([snap(middle + side, -0.002)[0], snap(middle + side * .8, off)[0], snap(middle - side * .8, off)[0], snap(middle - side, -0.002)[0]])
        points = [p for row in rows for p in row]
        faces = [(i * 4 + k, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k + 4) for i in range(len(rows) - 1) for k in range(3)]
        parts.add(points, faces, kind)

    def rosette(p, r):
        middle, n = snap(p, 0.008)
        side = np.cross(n, (0, 1, 0.1))
        side /= np.linalg.norm(side)
        other = np.cross(n, side)
        points = [middle + (side * math.cos(t) + other * math.sin(t)) * r * a + n * r * b for a, b in ((1, -.3), (1, .12), (.62, .3), (.5, .22), (.3, .5)) for t in np.arange(10) * math.pi / 5]
        points.append(middle + n * r * .62)
        faces = [(j * 10 + k, j * 10 + (k + 1) % 10, j * 10 + 10 + (k + 1) % 10, j * 10 + 10 + k) for j in range(4) for k in range(10)]
        parts.add(points, faces + [(40 + k, 40 + (k + 1) % 10, 50) for k in range(10)], GILT)

    def over(x0, x1, low, off, kind, nx, nt, thick, edge=lambda x: 0):
        """A sheet laid over the back, from one side to the other."""
        def at(i, j, lift):
            x = x0 + (x1 - x0) * i / nx
            first = low(x)
            t = first + (math.pi - 2 * first) * j / nt
            cy, w, h = trunk(x)
            up = off(x, t) + lift
            return (x, cy + (h + up) * math.sin(t), (w + up) * math.cos(t))
        points = [at(i, j, 0) for i in range(nx + 1) for j in range(nt + 1)]
        faces = [(i * (nt + 1) + j, (i + 1) * (nt + 1) + j, (i + 1) * (nt + 1) + j + 1, i * (nt + 1) + j + 1) for i in range(nx) for j in range(nt)]
        rim = [(i, 0) for i in range(nx + 1)] + [(nx, j) for j in range(1, nt + 1)] + [(i, nt) for i in range(nx - 1, -1, -1)] + [(0, j) for j in range(nt - 1, 0, -1)]
        first = len(points)
        for i, j in rim:
            points.append(at(i, j, 0))
            points.append(at(i, j, -thick))
        for k in range(len(rim)):
            a, b = first + 2 * k, first + 2 * ((k + 1) % len(rim))
            faces.append((a, a + 1, b + 1, b))
        parts.add(points, faces, kind)
    hem = lambda x: -0.5 - 0.09 * abs(math.sin((x + 0.44) / 0.66 * 4 * math.pi))
    over(-0.44, 0.22, hem, lambda x, t: 0.02, CLOTH_, 16, 16, 0.03)
    # The seat: high behind, a horn in front, cut away towards the girth.
    def seat(x, t):
        high = max(0.0, math.sin(t)) ** 1.5
        return 0.036 + high * (0.012 + 0.13 * float(smooth(-0.17, -0.31, x)) + 0.085 * float(smooth(0.03, 0.115, x)))
    over(-0.32, 0.12, lambda x: 0.2 + 0.75 * abs((x + 0.1) / 0.22) ** 3, seat, SADDLE, 16, 14, 0.04)
    ring = lambda x, r=1.0: [(x, trunk(x)[0] + r * trunk(x)[2] * math.sin(t), r * trunk(x)[1] * math.cos(t)) for t in np.arange(12) * math.pi / 6]
    # The girth, round what is worn already.
    x, wide = -0.1, 0.05
    cy, w, h = trunk(x)
    turn = np.arange(25) * 2 * math.pi / 24
    points = [(x + dx, cy + (h + up) * math.sin(t), (w + up) * math.cos(t)) for t in turn for dx, up in ((-wide / 2, 0.018), (-wide / 2, 0.028), (wide / 2, 0.028), (wide / 2, 0.018))]
    # Over the ribs only: the seat hides the rest.
    parts.add(points, [(i * 4 + k, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k + 4)[::-1] for i in range(24) for k in range(3) if not 3 <= i <= 8], STRAP)
    for side in (1, -1):
        strap([(0.2, Y + .06, .24 * side), (0.32, Y + .05, .24 * side), (0.44, Y + .04, .16 * side), (0.53, Y + .03, .06 * side), (0.55, Y + .03, 0)], 0.045)
        strap([(-0.42, Y + .1, .24 * side), (-0.55, Y + .11, .24 * side), (-0.66, Y + .12, .15 * side), (-0.73, Y + .12, .04 * side)], 0.035)
        rosette((0.3, Y + .05, .26 * side), 0.036)
        rosette((-0.53, Y + .11, .26 * side), 0.03)
        # Bridle: cheek pieces down to the band over the nose, and the reins.
        strap([(0.6, Y + .72, .03 * side), (0.665, Y + .665, .09 * side), (0.7, Y + .56, .1 * side), (0.8, Y + .46, .08 * side), (0.87, Y + .43, .07 * side)], 0.022, off=0.006)
        rosette((0.672, Y + .66, .1 * side), 0.022)
        rosette((0.86, Y + .435, .08 * side), 0.02)
        rein = rounded([(0.86, Y + .43, .066 * side), (0.74, Y + .36, .1 * side), (0.58, Y + .27, .155 * side), (0.42, Y + .25, .2 * side), (0.26, Y + .3, .2 * side), (0.1, Y + .34, .08 * side)], 3)
        points, faces = tube([(*p, .007, .011) for p in rein], 5)
        parts.add(points, faces, STRAP)
        # Tassels along the hem.
        for k in range(5):
            # At the low point of a scallop, and at either end.
            x = -0.43 + 0.64 * k / 4
            t = hem(x) + 0.03
            cy, w, h = trunk(x)
            z, up = (w + 0.022) * math.cos(t), cy + (h + 0.022) * math.sin(t)
            points, faces = tube([(x, up + .01, z * side, .008, .008), (x, up - .012, z * side, .012, .012), (x + .002, up - .055, z * side, .015, .015)], 6)
            parts.add(points, faces, GILT)
    lean = np.array((0.62, 0.79, 0))
    for middle, r, wide in (((0.86, Y + .455, 0), .085, .024), ((0.655, Y + .64, 0), .12, .022)):
        strap([np.array(middle) + r * (lean * math.sin(t) + np.array((0, 0, math.cos(t)))) for t in np.arange(10) * math.pi / 5], wide, off=0.007, steps=2, closed=True)
    rosette((0.6, Y + .04, 0), 0.045)


def horse_paint(p, n, kind):
    x, y, z = p.T
    side = np.abs(z)
    colour = np.empty_like(p)
    height, edge = np.zeros(len(p)), np.zeros(len(p))
    soft = field3(300, p, 5, 3)

    # The coat: cream, with pale rings over the hindquarters.
    coat = np.broadcast_to(CREAM, p.shape) * (1 + 0.02 * soft)[..., None]
    net = field3(301, p, 13, 1)
    coat = blend(coat, paint(0xb9ad97), 0.55 * smooth(0.25, 0.0, np.abs(net)) * smooth(-0.15, -0.5, x) * (y > Y - 0.3))
    # A blush on the muzzle, dark nostrils and a line for the mouth.
    snout = (x - 0.86) * 0.79 - (y - (Y + 0.45)) * 0.62
    head = (x > 0.55) & (y > Y + 0.2)
    coat = blend(coat, paint(0xb08a78), 0.8 * smooth(0.0, 0.12, snout + 0.01 * soft) * head)
    hole = np.hypot((x - 0.997) * 1.0, (y - (Y + .362)) * 1.4, (side - .046) * 0 + 0)
    coat = blend(coat, paint(0x2b1d19), smooth(0.02, 0.012, hole) * (side > 0.022) * head)
    lip = np.abs((x - 0.9) * 0.62 + (y - (Y + .358)) * 0.79 + 0.006 * np.sin(x * 60))
    coat = blend(coat, paint(0x3a2622), smooth(0.0065, 0.003, lip) * (x > 0.875) * head)
    height -= 0.003 * smooth(0.012, 0, lip) * (x > 0.875) * head
    # Eyes of dark glass with a painted lid.
    away = np.hypot((x - EYE[0]) * 0.95, (y - EYE[1]) * 1.35) * (1 + 9 * (side < 0.03))
    coat = blend(coat, paint(0x4a332a), smooth(0.031, 0.026, away) * head)
    coat = blend(coat, paint(0xd8ccb2), smooth(0.023, 0.02, away) * head)
    coat = blend(coat, paint(0x15100e), smooth(0.0185, 0.016, away) * head)
    shine = np.hypot(x - EYE[0] - 0.005, y - EYE[1] - 0.006)
    coat = blend(coat, paint(0xc7c2b6), smooth(0.0045, 0.003, shine) * (away < 0.03) * head)
    # The inside of the ears, the hooves and what is left of their gilding.
    coat = blend(coat, paint(0xa27a6a), 0.8 * smooth(0.0, 0.5, n[:, 0]) * (y > Y + 0.735) * head)
    hooves = ((0.475, -.665), (1.01, -.585), (-0.97, -.725), (-0.73, -.8))
    near = np.minimum.reduce([np.hypot(x - a, y - Y - b) for a, b in hooves])
    coat = blend(coat, paint(0x3b2f2a), smooth(0.088, 0.08, near))
    coat = blend(coat, GOLD, smooth(0.102, 0.098, near) * smooth(0.082, 0.086, near))
    edge += 0.35 * smooth(0.12, 0.05, near)
    # Hands have held the neck and the muzzle.
    edge += 0.3 * smooth(0.02, 0.15, snout) * head + 0.12 * (n[:, 1] > 0.6)
    colour[:] = coat

    hair = kind == HAIR
    # Grooves follow the locks: down the neck, and along the tail.
    along = np.where(x > 0, x * 0.35 + y * 0.94, y * 0.7 - x * 0.7)
    across = np.where(x > 0, x * 0.94 - y * 0.35, y * 0.7 + x * 0.7)
    groove = np.sin(across * 260 + 5 * np.sin(along * 14) + 2 * soft)
    colour[hair] = (paint(0x5b4232) * (1 + 0.22 * groove)[..., None])[hair]
    height[hair] = (0.0022 * groove)[hair]

    # The cloth under the saddle: blue, with a gold hem and stars.
    cy = np.interp(x, [q[0] for q in TRUNK], [q[1] for q in TRUNK])
    around = np.arctan2(y - cy, side)
    down = (np.pi / 2 - around) * 0.25
    hem = 0.25 * (np.pi / 2 + 0.5 + 0.09 * np.abs(np.sin((x + 0.44) / 0.66 * 4 * np.pi))) - down
    border = np.minimum(np.minimum(x + 0.44, 0.22 - x), hem)
    c = np.broadcast_to(paint(0x35586f), p.shape).copy()
    c = blend(c, RED, smooth(0.062, 0.058, border))
    c = blend(c, GOLD, np.maximum(smooth(0.016, 0.013, border), line(border, 0.062, 0.01)))
    c = blend(c, CREAM, smooth(0.011, 0.008, np.hypot(((x + 0.44) % 0.055) - 0.0275, hem - 0.038)) * (hem < 0.06))
    sx, sy = ((x + 0.44 + 0.055) % 0.11) - 0.055, ((down + 0.02) % 0.1) - 0.05
    c = blend(c, GOLD, star(sx, sy, 0.028, 5, 0.45) * (border > 0.085))
    cloth = kind == CLOTH_
    colour[cloth] = c[cloth]
    height[cloth] = (0.0012 * np.sin(x * 700) * np.sin(down * 700) + 0.002 * smooth(0.02, 0.012, border))[cloth]
    edge[cloth] = (0.45 * smooth(0.03, 0.0, border))[cloth]

    # The saddle: red leather, tooled, with nails along its rim.
    c = np.broadcast_to(paint(0x7f3429), p.shape) * (1 + 0.05 * soft)[..., None]
    middle = np.hypot((x + 0.1) / 0.17, (np.abs(around - np.pi / 2)) / 0.95)
    c = blend(c, paint(0x4f2219), 0.7 * line(middle, 0.86, 0.05))
    vine = np.abs(np.sin(x * 55 + 3 * np.sin(down * 40)) * 0.03 - ((down * 6) % 0.18 - 0.09) * 0.4)
    c = blend(c, GOLD * 0.8, 0.4 * smooth(0.006, 0.002, vine) * (middle > 0.95))
    rubbed = 0.35 * smooth(0.6, 0.1, middle)
    seat = kind == SADDLE
    colour[seat], edge[seat] = c[seat], rubbed[seat]
    height[seat] = (-0.0015 * line(middle, 0.86, 0.05) + 0.0004 * field3(303, p, 160, 2))[seat]

    # Straps with a jewel every so often, and gilded fittings.
    strap = kind == STRAP
    beat = np.abs(((x * 0.8 + y * 0.6 + side * 0.5) / 0.05) % 1 - 0.5)
    c = np.broadcast_to(paint(0x6d2a22), p.shape)
    c = blend(c, GOLD, smooth(0.16, 0.12, beat))
    colour[strap], height[strap], edge[strap] = c[strap], (0.001 * smooth(0.2, 0.05, beat))[strap], 0.15
    gilt = kind == GILT
    colour[gilt], height[gilt], edge[gilt] = GOLD, 0, 0.3
    return aged(colour, height, p * 1.5, 310, edge, chips=0.02, grime=1.15, under=WOOD, facing=n, primer=paint(0xb5a88e))


def horse(folder):
    parts = Parts()
    carve(parts)
    tree = BVHTree.FromPolygons([Vector((x, -z, y)) for x, y, z in parts.points], [f for f, k in zip(parts.faces, parts.kinds) if k == COAT])
    dress(parts, tree)
    made = parts.build('horse', 60)
    occlude(made, 0.45, 0.32)
    colour, height, metres = bake(made, horse_paint)
    made.data.materials.append(pictured('horse', colour, height, metres, metres, folder, 80))
    return made


start()
with tempfile.TemporaryDirectory() as folder:
    round_part(pictured('round', *round_picture(), SECTOR, 4, folder, 76))
    roof_part(pictured('roof', *roof_picture(), PAIR, 8, folder, 74))
    raincoat(horse(folder), folder)
    export('carousel')
    if '--look' in sys.argv:
        from look import look
        if 'round' in sys.argv:
            look(sys.argv[-1], eye=(2, -12.5, 1.6), to=(0.5, 0, 2.3), only=['round', 'roof'])
        else:
            look(sys.argv[-1], eye=(1.0, -3.6, 1.3), to=(0, 0, 1.15), only=['horse', 'coat'])
