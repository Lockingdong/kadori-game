# The teacups: `platform` with the origin in the middle on the ground, and one
# cup in two parts, `cup`, and `band` with the painted belt and the saucer. The
# picture holds the band three times, one set of ROWS['band'] above the other,
# and models.ts moves up to choose the colour. A cup stands on the ground under
# the deck, its handle to the south. From the project root:
#   blender --background --factory-startup --python assets/models/cups.py
# Writes game/public/assets/cups.glb. The same seed gives the same file. Add
# `-- --look <png>` for a picture of it.
# The piece in cups.ts sticks out from under the saucer, so that stays 1.04 wide.
import math
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import noise  # noqa: E402
from common import DECK, SEED, Shape, export, pictured, smooth, start  # noqa: E402
from wear import DEEP, GRIME, MOSS, PRIMER, blend, field, flower, leaf, paint, runs, weathered  # noqa: E402

SIZE = 1024
# The pale piece of paper is looked for beside the saucer and the deck's edge.
QUIET = PRIMER * 0.5
CREAM, GOLD, TEAL, RED, YELLOW, BLUE, LEAF, PINK = map(paint, (0xe9dfc4, 0xb98f45, 0x3c7573, 0x9c4030, 0xd9bd78, 0x3f6286, 0x6b8258, 0xc98d7c))
IRON = paint(0x4a5054)

# Metres that one picture goes round: half a cup, or a sixteenth of the deck.
HALF, SECTOR = math.pi, 2 * math.pi * 6.9 / 16
PAD = 3


# ---- Outlines: (radius, height), from the bottom up and over the edge.
FOOT = [(0.6, 0.6), (0.625, 0.625), (0.62, 0.655), (0.585, 0.68), (0.6, 0.715), (0.66, 0.76), (0.735, 0.81), (0.805, 0.88), (0.86, 0.96), (0.9, 1.05)]
BELT = [(0.9, 1.05), (0.912, 1.058), (0.93, 1.12), (0.947, 1.2), (0.96, 1.28), (0.962, 1.31)]
LIP = [(0.962, 1.31), (0.972, 1.39), (0.985, 1.46), (1.005, 1.525), (1.035, 1.58), (1.048, 1.605), (1.042, 1.625), (1.02, 1.63), (0.995, 1.615)]
INSIDE = [(0.995, 1.615), (0.94, 1.45), (0.91, 1.3), (0.88, 1.16)]
SAUCER = [(1.04, DECK - 0.02), (1.04, 0.592), (1.034, 0.622), (1.015, 0.632), (0.985, 0.62), (0.93, 0.603), (0.8, 0.594), (0.6, 0.6)]


def length(line):
    return sum(math.dist(a, b) for a, b in zip(line, line[1:]))


# ---- Pictures: rows from the bottom, each strip with the metres it covers.
ROWS = {'foot': 200, 'lip': 116, 'inside': 32, 'gold': 28, 'iron': 24}
BELT_ROWS, SAUCER_ROWS = 112, 96
ROWS['band'] = BELT_ROWS + SAUCER_ROWS
STRIPS, at = {}, 0
for name, rows in ROWS.items():
    STRIPS[name] = (at, rows)
    at += rows
STRIPS['belt'], STRIPS['saucer'] = (STRIPS['band'][0], BELT_ROWS), (STRIPS['band'][0] + BELT_ROWS, SAUCER_ROWS)
DECKS = {'deck': 608, 'skirt': 160, 'edge': 40, 'post': 128, 'pot': 88}
at = 0
for name, rows in DECKS.items():
    STRIPS[name] = (at, rows)
    at += rows


def spread(name, tall):
    """The places of one strip: round, up, and metres along from its middle."""
    rows = STRIPS[name][1]
    s = (np.arange(rows) + 0.5 - PAD) / (rows - 2 * PAD) * tall
    u, s = np.meshgrid((np.arange(SIZE) + 0.5) / SIZE, s)
    return u, s


def level(name, share):
    """Where on the picture a share of a strip's height is."""
    first, rows = STRIPS[name]
    return (first + PAD + share * (rows - 2 * PAD)) / SIZE


def line(s, middle, wide):
    return smooth(wide / 2 + 0.002, wide / 2 - 0.001, np.abs(s - middle))


def cells(u, count, wide, shift=0.0):
    """Metres from the middle of the nearest of `count` places round, and which."""
    along = u * count + shift
    which = np.floor(along).astype(int) % count
    return (along % 1 - 0.5) * wide / count, which


def base(u, colour):
    return np.broadcast_to(colour, (*u.shape, 3)).copy(), np.zeros(u.shape)


def cup_picture():
    colour, height = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE))

    def put(name, made, lift=0):
        first, rows = STRIPS[name]
        colour[first + lift:first + lift + rows], height[first + lift:first + lift + rows] = made

    # One height for the whole outside, so chips and streaks cross the belt.
    foot, belt, lip = length(FOOT), length(BELT), length(LIP)

    # Below the belt: petals of a blue line, standing out a little.
    u, s = spread('foot', foot)
    c, h = base(u, CREAM)
    x, _ = cells(u, 14, HALF)
    wide, high = 0.1, foot - 0.07
    t = np.clip((s - 0.13) / (high - 0.13), 0, 1)
    side = wide * np.sqrt(np.clip(1 - t ** 3, 0, 1))
    inside = side - np.abs(x)
    h += 0.004 * smooth(0, 0.05, inside) * (s > 0.13) * (s < high)
    c = blend(c, BLUE, 0.85 * line(inside, 0.006, 0.009) * (s > 0.13) * (s < high + 0.004))
    drop, _ = flower(x, s - 0.33, 0.028, 0.3, 4)
    c = blend(c, GOLD, drop)
    for y in (0.075, 0.1):
        c = blend(c, GOLD, line(s, y, 0.012))
    put('foot', weathered(c, h, u, s, 10, edge=0.75 * smooth(0.09, 0.02, s), chips=-0.35, moss=0.45, ground=0))

    # Above it: a gold thread, small sprigs, and the lip all hands went over.
    u, s = spread('lip', lip)
    c, h = base(u, CREAM)
    x, n = cells(u, 20, HALF)
    for turn in (0.6, math.pi - 0.6, math.pi / 2):
        c = blend(c, BLUE, 0.8 * leaf(x, s - 0.115, 0.042, 0.011, turn))
    c = blend(c, PINK, smooth(0.013, 0.01, np.hypot(x, s - 0.105)))
    c = blend(c, GOLD, line(s, 0.035, 0.012))
    gilt = smooth(lip - 0.145, lip - 0.14, s)
    c = blend(c, GOLD, gilt)
    h += 0.0012 * gilt
    put('lip', weathered(c, h, u, s + foot + belt, 10, edge=0.8 * smooth(lip - 0.14, lip - 0.06, s), chips=-0.3))

    u, s = spread('inside', length(INSIDE))
    put('inside', weathered(*base(u, CREAM * 0.9), u, -s, 30, chips=-0.2, grime=1.8))
    u, s = spread('gold', 0.3)
    # Once round the handle: gilt, with a cream line down either side of it.
    c, h = base(u, GOLD)
    c = blend(c, CREAM, np.maximum(line(s, 0.075, 0.04), line(s, 0.225, 0.04)))
    put('gold', weathered(c, h, u, s * 0.6, 40, chips=0.5, grime=0.9))
    u, s = spread('iron', 0.3)
    put('iron', weathered(*base(u, IRON), u, s, 50, chips=0.35))

    # The belt and the saucer in each colour, in the order of models.ts.
    for i, (ground, ink) in enumerate(((TEAL, CREAM), (YELLOW, BLUE), (RED, CREAM))):
        lift = i * ROWS['band']
        u, s = spread('belt', belt)
        c, h = base(u, ground)
        middle = belt / 2
        if i == 0:
            # Flowers with a leaf to either side.
            x, n = cells(u, 9, HALF)
            for turn in (0.35, -0.35, math.pi - 0.35, math.pi + 0.35):
                c = blend(c, mix_(LEAF, CREAM, 0.35), leaf(x, s - middle, 0.15, 0.022, turn))
            petals, heart = flower(x, s - middle, 0.078, 0.4)
            c = blend(blend(c, CREAM, petals), GOLD, heart)
            h += 0.0008 * petals
        elif i == 1:
            # Diamonds, with a dot between them.
            x, n = cells(u, 14, HALF)
            lozenge = 1 - np.abs(x) / 0.085 - np.abs(s - middle) / 0.085
            c = blend(c, BLUE, smooth(0, 0.05, lozenge))
            c = blend(c, CREAM, smooth(0.42, 0.47, lozenge))
            x, _ = cells(u, 14, HALF, 0.5)
            c = blend(c, RED, smooth(0.019, 0.015, np.hypot(x, s - middle)))
            h += 0.0006 * smooth(0, 0.05, lozenge)
        else:
            # Swags hung from the upper edge, with a flower at every knot.
            x, n = cells(u, 9, HALF)
            hang = belt - 0.055 - 0.11 * np.sqrt(np.clip(1 - (x / (HALF / 18)) ** 2, 0, 1))
            c = blend(c, CREAM, line(s, hang, 0.02))
            c = blend(c, CREAM, smooth(0.02, 0.016, np.hypot(x, s - 0.075)))
            x, _ = cells(u, 9, HALF, 0.5)
            petals, heart = flower(x, s - belt + 0.075, 0.05, 0.2)
            c = blend(blend(c, YELLOW, petals), RED * 0.8, heart)
            h += 0.0006 * petals
        for y in (0.012, belt - 0.012):
            thread = line(s, y, 0.024)
            c = blend(c, GOLD, thread)
            h += 0.002 * thread
        rubbed = 0.55 * np.maximum(smooth(0.05, 0.01, s), smooth(belt - 0.05, belt - 0.01, s))
        put('belt', weathered(c, h, u, s + foot, 10, edge=rubbed, chips=-0.05), lift)

        # The saucer, from its outer edge in to the foot. Rain stands in it.
        tall = length(SAUCER)
        u, s = spread('saucer', tall)
        c, h = base(u, ground)
        c = blend(c, GOLD, smooth(0.15, 0.146, s) * smooth(0.1, 0.104, s))
        c = blend(c, CREAM, line(s, 0.175, 0.02))
        x, _ = cells(u, 26, HALF)
        c = blend(c, ink, smooth(0.018, 0.014, np.hypot(x, s - 0.225)))
        c = blend(c, CREAM, smooth(0.27, 0.275, s))
        c, h = weathered(c, h, u, s, 60 + 10 * i, edge=0.75 * smooth(0.16, 0.07, s), chips=0.05, grime=1.2, fade=0.05, primer=QUIET)
        pool = field(66, u, s, 5, 4)
        c = blend(c, GRIME, 0.5 * smooth(tall - 0.16, tall, s) + 0.35 * line(pool, 0.4, 0.12) + 0.18 * smooth(0.4, 0.6, pool))
        put('saucer', (c, h), lift)
    return colour, height


def mix_(a, b, t):
    return a + (b - a) * t


def platform_picture():
    colour, height = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE))

    def put(name, made):
        first, rows = STRIPS[name]
        colour[first:first + rows], height[first:first + rows] = made

    # Boards laid across, painted once. Two metres deep.
    u, s = spread('deck', 2.0)
    count, wide = 14, 2.0 / 14
    rng = np.random.default_rng((SEED, 7))
    board = np.clip(np.floor(s / wide).astype(int), 0, count - 1)
    joint = rng.random(count)[board]
    second = (joint + 0.35 + 0.3 * rng.random(count)[board]) % 1
    part = (((u - joint) % 1) > ((second - joint) % 1)).astype(int)
    plank = board * 2 + part
    tones = np.array([paint(t) for t in (0x7d6d5b, 0x6b5d4f, 0x887966, 0x75695c, 0x5f5347)])
    tone = tones[rng.integers(0, len(tones), count * 2)][plank] * rng.normal(1, 0.05, count * 2)[plank][..., None]
    grain = field(70, (u * 1 + plank * 0.37) % 1, s, 7, 55, 4)
    long = field(71, u, s + plank * 0.9, 4, 110, 2)
    c = tone * (0.9 + 0.09 * grain + 0.05 * long)[..., None]
    h = 0.0006 * grain + 0.0004 * long
    # What is left of the paint, mostly away from where people walked.
    left = 0.8 * field(72, u, s, 9, 4) + 0.35 * grain + 0.25 * field(73, u, s, 70, 30, 2)
    c = blend(c, paint(0x6f8078) * (0.92 + 0.05 * grain)[..., None], 0.6 * smooth(0.55, 0.68, left))
    h += 0.0006 * smooth(0.55, 0.62, left)
    # Gaps, with dirt and moss in them.
    gap = np.minimum(s % wide, wide - s % wide)
    end = np.minimum(np.abs((u - joint + 0.5) % 1 - 0.5), np.abs((u - second + 0.5) % 1 - 0.5)) * SECTOR
    open_ = np.maximum(smooth(0.007, 0.003, gap), smooth(0.006, 0.002, end))
    c = blend(c, GRIME, 0.5 * smooth(0.03, 0.004, gap))
    c = blend(c, MOSS, 0.7 * smooth(0.034, 0.008, gap) * smooth(0.5, 1.5, field(74, u, s, 6, 3)))
    c = blend(c, paint(0x1d1a17), 0.9 * open_)
    h -= 0.005 * open_
    nail = np.hypot(end - 0.022, np.abs(s % wide - wide / 2) - 0.04)
    c = blend(blend(c, DEEP, 0.5 * smooth(0.018, 0.004, nail)), DEEP * 0.8, smooth(0.0065, 0.0045, nail))
    puddle = field(75, u, s, 4, 1.5)
    c = c * (1 - 0.22 * smooth(0.5, 0.9, puddle))[..., None]
    put('deck', (np.clip(c, 0, 1), h))

    # The skirt: a cream panel with a wreath, a blue one with a diamond.
    tall = 0.46
    u, s = spread('skirt', tall)
    cream = np.abs(u - 0.5) < 0.25
    c = np.where(cream[..., None], CREAM, BLUE)
    h = np.zeros(u.shape)
    x = np.where(cream, u - 0.5, (u + 0.5) % 1 - 0.5) * SECTOR
    y = s - 0.225
    half = SECTOR / 4
    frame = np.minimum(half - 0.07 - np.abs(x), 0.155 - np.abs(y))
    c = blend(c, np.where(cream[..., None], TEAL, GOLD), line(frame, 0.008, 0.013))
    petals, heart = flower(x, y, 0.1, 0.3)
    sprig = sum(leaf(np.abs(x) - 0.08, y, 0.2, 0.026, t) for t in (0.0, 0.5, -0.5))
    bud = smooth(0.026, 0.022, np.hypot(np.abs(x) - 0.33, y)) + smooth(0.016, 0.012, np.hypot(np.abs(x) - 0.42, y))
    c = np.where(cream[..., None], blend(blend(blend(blend(c, LEAF, sprig), RED, petals), GOLD, heart), RED, bud), c)
    gem = 1 - np.abs(x) / 0.36 - np.abs(y) / 0.12
    c = np.where(cream[..., None], c, blend(blend(c, CREAM, smooth(0, 0.05, gem)), RED, smooth(0.45, 0.5, gem)))
    # Sheets of metal, screwed on, bent by feet.
    seam = np.minimum(np.abs(u - 0.25), np.abs(u - 0.75)) * SECTOR
    screw = np.hypot(seam - 0.03, np.minimum(np.abs(s - 0.045), np.abs(s - 0.405)))
    c = blend(c, GRIME, 0.8 * smooth(0.006, 0.002, seam))
    h -= 0.003 * smooth(0.006, 0.002, seam)
    h += 0.003 * smooth(0.012, 0.004, screw) + 0.006 * field(80, u, s, 5, 4, 2) * 0.4
    knocked = np.maximum(smooth(0.09, 0, s), 0.8 * smooth(0.02, 0.008, screw))
    c, h = weathered(c, h, u, s, 81, edge=0.7 * knocked, chips=0.0, grime=1.2, moss=0.7, ground=0.0)
    put('skirt', (blend(c, GRIME, 0.55 * smooth(0.1, 0, s)), h))

    u, s = spread('edge', 0.16)
    c, h = base(u, GOLD)
    c = blend(c, IRON, smooth(0.075, 0.08, s))
    # Bolts along the middle of the iron.
    x, _ = cells(u, 8, SECTOR)
    bolt = np.hypot(x, (s - 0.13) * 1.35)
    c = blend(blend(c, GRIME, 0.7 * smooth(0.034, 0.018, bolt)), PRIMER * 0.8, 0.6 * smooth(0.02, 0.016, bolt))
    h += 0.006 * smooth(0.021, 0.01, bolt)
    put('edge', weathered(c, h, u, s, 90, edge=0.35, chips=-0.1, primer=QUIET))

    # The post lies on its side: up the post is along the picture.
    rows = STRIPS['post'][1]
    v, t = np.meshgrid((np.arange(rows) + 0.5) / rows, (np.arange(SIZE) + 0.5) / SIZE * 3.14)
    c = np.where(((v > 0.5))[..., None], CREAM, TEAL)
    c = blend(c, GOLD, smooth(0.035, 0.025, np.minimum(np.abs(v - 0.5), np.minimum(v, 1 - v))))
    c, h = weathered(c, np.zeros(v.shape), v, t, 100, edge=0.5 * smooth(0.3, 0, t), chips=-0.05, grime=1.3, fade=0.01)
    put('post', (c.transpose(1, 0, 2), h.T))

    u, s = spread('pot', 1.0)
    c, h = base(u, CREAM)
    put('pot', weathered(c, h, u, s, 110, chips=0.0, grime=1.4))
    return colour, height


# ---- Shapes.
def wrap(shape, outline, name, tint, sides=48, times=2, edge=None):
    """Turned on a wheel, with a strip of the picture round it `times` times."""
    whole, done = length(outline), 0
    edge = edge or (lambda t: 1)
    for (r0, y0), (r1, y1) in zip(outline, outline[1:]):
        step = math.dist((r0, y0), (r1, y1))
        low, high = level(name, done / whole), level(name, (done + step) / whole)
        done += step
        for i in range(sides):
            a, b = 2 * math.pi * i / sides, 2 * math.pi * (i + 1) / sides
            spot = lambda t, r, y: (r * edge(t) * math.sin(t), y, r * edge(t) * math.cos(t))
            across = (i / sides * times, (i + 1) / sides * times)
            corners = [(spot(a, r0, y0), (across[0], low)), (spot(b, r0, y0), (across[1], low)),
                       (spot(b, r1, y1), (across[1], high)), (spot(a, r1, y1), (across[0], high))]
            # A point in the middle of a lid or a floor.
            if r1 == 0:
                corners.pop()
            shape.face([p for p, _ in corners], tint, [q for _, q in corners])


def pipe(shape, path, radii, name, tint, sides=8, metres=1.5):
    """A bent pipe through every point of the path."""
    path = [np.array(p, float) for p in path]
    rings, side, done = [], None, 0
    for i, p in enumerate(path):
        along = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]
        along /= np.linalg.norm(along)
        if side is None:
            side = np.cross(along, (1, 0, 0) if abs(along[0]) < 0.9 else (0, 1, 0))
        side = side - along * side.dot(along)
        side /= np.linalg.norm(side)
        other = np.cross(along, side)
        done += np.linalg.norm(p - path[i - 1]) if i else 0
        rings.append((done / metres, [tuple(p + radii[i] * (side * math.cos(t) + other * math.sin(t))) for t in np.arange(sides) * 2 * math.pi / sides]))
    for (ua, a), (ub, b) in zip(rings, rings[1:]):
        for k in range(sides):
            n = (k + 1) % sides
            low, high = level(name, k / sides), level(name, (k + 1) / sides)
            shape.face([a[k], a[n], b[n], b[k]], tint, [(ua, low), (ua, high), (ub, high), (ub, low)])


def rounded(points, steps=4):
    """A smooth line through the points."""
    p = [np.array(q, float) for q in points]
    p = [2 * p[0] - p[1], *p, 2 * p[-1] - p[-2]]
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for t in np.arange(steps) / steps:
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [p[-2]]


def shade(low, high, dark):
    """Darker towards the height `low`, where little light gets in."""
    return lambda p: (dark + (1 - dark) * float(smooth(low, high, p[1])),) * 3


def cup(material):
    shell, band = Shape(True), Shape(True)
    under = shade(0.62, 0.95, 0.42)
    wrap(shell, FOOT, 'foot', under)
    wrap(band, BELT, 'belt', shade(0, 1, 1))
    wrap(shell, LIP, 'lip', shade(0, 1, 1))
    wrap(shell, INSIDE, 'inside', shade(1.1, 1.6, 0.35))
    dim = shade(0.8, 1.7, 0.3)
    wrap(shell, [(0.88, 1.16), (0.56, 1.14), (0.54, 0.86), (0, 0.86)], 'iron', dim, 24)
    # What everyone holds on to while it spins.
    wrap(shell, [(0.07, 0.86), (0.05, 1.36)], 'iron', dim, 8)
    wrap(shell, [(0.05, 1.34), (0.33, 1.36), (0.34, 1.39), (0.3, 1.41), (0, 1.41)], 'gold', dim, 24)
    # In the shade of the cup, close to the foot. The edge is scalloped.
    wave = lambda t: 1 - 0.028 * (1 - abs(math.cos(6 * t)))
    wrap(band, SAUCER[:4], 'saucer_', lambda p: (0.42 if p[1] < 0.6 else 0.8,) * 3, 72, edge=wave)
    wrap(band, SAUCER[3:], '_saucer', lambda p: (0.4 + 0.6 * float(smooth(0.62, 0.95, math.hypot(p[0], p[2]))),) * 3, 72, edge=wave)
    # The handle, with a thumb rest and a curl at the bottom.
    loop = rounded([(0.9, 1.37), (1.0, 1.43), (1.11, 1.465), (1.21, 1.42), (1.25, 1.31), (1.22, 1.18), (1.13, 1.07), (0.99, 0.99), (0.8, 0.93)], 3)
    # Wider where it grows out of the cup.
    thick = [0.034 + 0.026 * abs(2 * i / (len(loop) - 1) - 1) ** 3 for i in range(len(loop))]
    pipe(shell, [(0, y, z) for z, y in loop], thick, 'gold', shade(0.85, 1.3, 0.6), 10)
    curl = rounded([(1.14, 1.09), (1.19, 1.05), (1.225, 1.0), (1.215, 0.955), (1.18, 0.95), (1.17, 0.98)], 3)
    pipe(shell, [(0, y, z) for z, y in curl], list(np.linspace(0.03, 0.008, len(curl))), 'gold', shade(0.85, 1.3, 0.6), 7)
    rest = rounded([(1.13, 1.45), (1.18, 1.49), (1.23, 1.525), (1.255, 1.56)], 3)
    pipe(shell, [(0, y, z) for z, y in rest], list(np.linspace(0.03, 0.004, len(rest))), 'gold', shade(0, 1, 1), 7)
    shell.build('cup', material, 'edges')
    band.build('band', material, 'edges')


def platform(material):
    made = Shape(True)
    turn = 2 * math.pi / 16
    # Every sector takes the picture from another place, so none looks alike.
    steps = np.random.default_rng((SEED, 9)).random((16, 3))

    def spot(t, r, y):
        return (r * math.sin(t), y, r * math.cos(t))

    def dirt(p):
        r = math.hypot(p[0], p[2])
        lump = noise.noise((p[0] * 0.6, 3, p[2] * 0.6))
        return (float(0.5 + 0.5 * smooth(0.7, 1.7, r)) * (0.93 + 0.22 * lump),) * 3

    rings = [6.75, 4.75, 2.75, 0.75]
    for sector in range(16):
        for ring, (outer, inner) in enumerate(zip(rings, rings[1:])):
            for i in range(4):
                a, b = (sector - 0.5 + i / 4) * turn, (sector - 0.5 + (i + 1) / 4) * turn
                for k in range(2):
                    r0, r1 = outer + (inner - outer) * k / 2, outer + (inner - outer) * (k + 1) / 2
                    corners = [(a, r0), (b, r0), (b, r1), (a, r1)]
                    middle = sector * turn
                    made.face([spot(t, r, DECK) for t, r in corners], dirt,
                              [((t - middle) * r / SECTOR + steps[sector, ring], level('deck', (outer - r) / 2)) for t, r in corners])
        # An iron strip over every joint, bolted down.
        t = (sector + 0.5) * turn
        side, out = np.array((math.cos(t), 0, -math.sin(t))), np.array((math.sin(t), 0, math.cos(t)))
        for r0, r1 in zip((6.75, 4.75, 2.75), (4.75, 2.75, 1.05)):
            low, high = level('edge', 0.65), level('edge', 0.98)
            top = [out * r + side * w + np.array((0, DECK + 0.01, 0)) for r, w in ((r0, -0.035), (r0, 0.035), (r1, 0.035), (r1, -0.035))]
            made.face([tuple(p) for p in top], dirt, [(r0 / SECTOR, low), (r0 / SECTOR, high), (r1 / SECTOR, high), (r1 / SECTOR, low)])
            for a, b in ((0, 3), (2, 1)):
                down = np.array((0, 0.012, 0))
                made.face([tuple(top[a] - down), tuple(top[a]), tuple(top[b]), tuple(top[b] - down)], dirt, [(0, low)] * 4)

    # The skirt, once round the picture for every sector.
    phase = lambda i, sides: (i / sides * 16 + 0.5)
    def girdle(outline, name, first, last, tint, sides=64):
        whole, done = length(outline), 0
        for (r0, y0), (r1, y1) in zip(outline, outline[1:]):
            step = math.dist((r0, y0), (r1, y1))
            low, high = (level(name, first + (last - first) * d / whole) for d in (done, done + step))
            done += step
            for i in range(sides):
                a, b = 2 * math.pi * i / sides, 2 * math.pi * (i + 1) / sides
                made.face([spot(a, r0, y0), spot(b, r0, y0), spot(b, r1, y1), spot(a, r1, y1)], tint,
                          [(phase(i, sides), low), (phase(i + 1, sides), low), (phase(i + 1, sides), high), (phase(i, sides), high)])
    girdle([(6.87, 0), (6.87, 0.4)], 'skirt', 0, 1, shade(0, 0.25, 0.7))
    girdle([(6.87, 0.4), (6.905, 0.415), (6.92, 0.44), (6.905, 0.47)], 'edge', 0.02, 0.44, shade(0, 1, 1))
    girdle([(6.905, 0.47), (6.885, 0.535), (6.85, 0.552), (6.75, 0.552), (6.75, DECK)], 'edge', 0.55, 0.98, shade(0, 1, 1))

    # Light bulbs that went out long ago. Some are gone. Dark with dirt, so
    # that none is taken for a scrap of paper.
    rng = np.random.default_rng((SEED, 11))
    for i in range(64):
        t = 2 * math.pi * (i + 0.5) / 64
        out, side, up = np.array(spot(t, 1, 0)), np.array((math.cos(t), 0, -math.sin(t))), np.array((0, 1, 0))
        middle = out * 6.868 + up * 0.372
        def knob(profile, name, share, tint, sides=6):
            for (r0, d0), (r1, d1) in zip(profile, profile[1:]):
                for k in range(sides):
                    p, q = (side * math.cos(e) + up * math.sin(e) for e in (2 * math.pi * k / sides, 2 * math.pi * (k + 1) / sides))
                    corners = [middle + p * r0 + out * d0, middle + q * r0 + out * d0, middle + q * r1 + out * d1, middle + p * r1 + out * d1]
                    if not r1:
                        corners.pop()
                    made.face([tuple(c) for c in corners], tint, [(i * 0.13, level(name, share))] * len(corners))
        knob([(0.034, 0), (0.016, 0.022)], 'edge', 0.8, lambda p: (0.8,) * 3)
        if rng.random() < 0.78:
            knob([(0.016, 0.02), (0.027, 0.04), (0, 0.062)], 'pot', rng.random(), lambda p: (0.36, 0.33, 0.27))

    # The post, twelve boards with a batten on every corner.
    def post(r, y0, y1, sides=12):
        for i in range(sides):
            a, b = 2 * math.pi * (i - 0.5) / sides, 2 * math.pi * (i + 0.5) / sides
            low, high = (level('post', (i % 2 + e) / 2) for e in (0.02, 0.98))
            for k in range(2):
                p, q = y0 + (y1 - y0) * k / 2, y0 + (y1 - y0) * (k + 1) / 2
                made.face([spot(a, r, p), spot(b, r, p), spot(b, r, q), spot(a, r, q)], shade(0.6, 1.2, 0.55),
                          [((p - y0) / 3.14, low), ((p - y0) / 3.14, high), ((q - y0) / 3.14, high), ((q - y0) / 3.14, low)])
    wrap(made, [(1.0, DECK), (1.0, 0.66), (0.97, 0.7), (0.9, 0.72), (0.86, 0.74)], 'edge', shade(0.5, 0.8, 0.6), 24, 4)
    post(0.87, 0.72, 2.6)
    wrap(made, [(0.84, 2.58), (0.93, 2.62), (0.96, 2.67), (1.02, 2.69), (1.02, 2.77), (0.95, 2.8), (0.5, 2.85)], 'edge', shade(0, 1, 1), 24, 4)

    # A teapot on top of it.
    bright = shade(2.8, 3.1, 0.6)
    wrap(made, [(0.31, 2.83), (0.33, 2.87), (0.3, 2.9), (0.42, 2.95), (0.52, 3.02), (0.575, 3.12), (0.58, 3.22), (0.54, 3.33), (0.45, 3.42), (0.33, 3.48), (0.31, 3.5)], 'pot', bright, 32)
    blue = lambda p: tuple(float(c) for c in (0.13, 0.27, 0.5))
    wrap(made, [(0.578, 3.13), (0.592, 3.15), (0.592, 3.2), (0.578, 3.22)], 'pot', blue, 32)
    wrap(made, [(0.345, 3.485), (0.35, 3.515), (0.3, 3.56), (0.2, 3.605), (0.07, 3.63), (0.045, 3.655), (0.075, 3.69), (0.08, 3.72), (0.05, 3.765), (0, 3.78)], 'pot', blue, 20)
    spout = rounded([(0.45, 3.02, 0), (0.64, 3.06, 0), (0.75, 3.2, 0), (0.82, 3.37, 0), (0.95, 3.46, 0)])
    pipe(made, spout, list(np.linspace(0.135, 0.05, len(spout))), 'pot', bright, 10)
    grip = rounded([(-0.4, 3.4, 0), (-0.6, 3.48, 0), (-0.8, 3.42, 0), (-0.86, 3.25, 0), (-0.74, 3.08, 0), (-0.5, 3.0, 0)])
    pipe(made, grip, [0.042] * len(grip), 'pot', blue, 8)

    # Leaves blown together round the post and behind the cups. None lies near
    # the path, where a piece of paper is looked for.
    for _ in range(120):
        t, r = rng.uniform(0.5, 2 * math.pi - 0.5), rng.choice([rng.uniform(1.05, 1.7), rng.uniform(1.2, 6.6)])
        middle, spin, size = np.array(spot(t, r, DECK + 0.006)), rng.uniform(0, 6.28), rng.uniform(0.035, 0.07)
        along, over = np.array((math.cos(spin), 0, math.sin(spin))) * size, np.array((-math.sin(spin), 0, math.cos(spin))) * size * 0.5
        lift = np.array((0, rng.uniform(0.006, 0.02), 0))
        tone = np.array(((0.3, 0.17, 0.07), (0.2, 0.13, 0.06), (0.36, 0.25, 0.1))[rng.integers(3)]) * rng.uniform(0.7, 1.1)
        for turned in (1, -1):
            corners = [middle - along, middle + over * turned + lift, middle + along]
            if turned > 0:
                corners.reverse()
            if np.cross(corners[1] - corners[0], corners[2] - corners[0])[1] < 0:
                corners.reverse()
            made.face([tuple(p) for p in corners], lambda p: tuple(tone), [(0.5, level('pot', 0.5))] * 3)
    made.build('platform', material, 'edges')


# The two halves of the saucer share one strip.
first, rows = STRIPS['saucer']
outside = length(SAUCER[:4]) / length(SAUCER)
real_level = level


def level(name, share):  # noqa: F811
    if name == 'saucer_':
        return real_level('saucer', share * outside)
    if name == '_saucer':
        return real_level('saucer', outside + share * (1 - outside))
    return real_level(name, share)


start()
with tempfile.TemporaryDirectory() as folder:
    # Metres that the whole picture would cover upwards, for the relief.
    platform(pictured('platform', *platform_picture(), SECTOR, 3.2, folder, 76))
    cup(pictured('cup', *cup_picture(), HALF, 2.6, folder, 80))
    export('cups')
    if '--look' in sys.argv:
        from look import look
        if 'platform' in sys.argv:
            look(sys.argv[-1], eye=(1.5, -11, 1.7), to=(0.3, -5, 0.6), only=['platform'])
        else:
            look(sys.argv[-1], eye=(1.3, -3, 1.9), only=['cup', 'band'])
