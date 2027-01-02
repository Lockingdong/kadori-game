# What the buildings are covered with: `concrete`, `plaster`, `boards`, `sheet`,
# `tiles` and `quarry`, and `leaves` for trees far off. Each is a flat square, there only for its two pictures, and all
# repeat without a seam. cladding.ts lays them over the plain blocks, which
# keep their own paint: red is how light it is, green where the paint is gone
# and blue is dirt. From the project root:
#   blender --background --factory-startup --python assets/models/surfaces.py
# Writes game/public/assets/surfaces.glb. The same seed gives the same file.
# Add `-- --look <folder>` to keep the pictures.
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402
from common import SEED, Shape, clouds, export, pictured, smooth, start  # noqa: E402
from kit import leafy, rough, torn_cells  # noqa: E402

SIZE = 1024
# Metres that one square covers, as in cladding.ts.
METRES = {'concrete': 3.0, 'plaster': 2.5, 'boards': 2.0, 'sheet': 2.0, 'tiles': 2.4, 'quarry': 1.2, 'leaves': 2.6}
U, V = np.meshgrid((np.arange(SIZE) + 0.5) / SIZE, (np.arange(SIZE) + 0.5) / SIZE)


def drips(seed, wide=80, long=420):
    """Water that ran down, the same at the top as at the bottom."""
    rng = np.random.default_rng((SEED, 700 + seed))
    streak = clouds(rng, SIZE, wide) * 0.6 + clouds(rng, SIZE, wide // 2) * 0.4
    streak = np.mean([np.roll(streak, k, 0) for k in range(0, long, 14)], 0)
    return (streak - streak.mean()) / streak.std()


def drawn(mask, long, fade=0.012):
    """What washes out of a spot and down the wall."""
    out, now = np.zeros_like(mask), np.zeros(SIZE)
    for row in list(range(SIZE - 1, -1, -1)) * 2:
        now = np.maximum(now * (1 - fade * long), mask[row])
        out[row] = now
    return out


def made(light, gone, dirt, height):
    return np.clip(np.stack([light, gone, dirt], -1), 0, 1), height


def concrete():
    """Cast between boards, with the marks of them still on it."""
    wide = METRES['concrete']
    grain, middle, broad = rough(100, 220, 2), rough(101, 18), rough(102, 4)
    x, y = U * wide, V * wide
    lift = np.floor(y / 0.25).astype(int)
    rng = np.random.default_rng((SEED, 701))
    tone = rng.normal(0, 0.035, 12)[lift]
    seam = np.minimum(y % 0.25, 0.25 - y % 0.25)
    wood = rough(103, 6, 5)
    light = 0.62 + tone + 0.03 * grain + 0.035 * middle + 0.04 * broad + 0.012 * wood
    height = 0.0006 * grain + 0.0010 * middle + 0.0012 * smooth(0.012, 0.002, seam + 0.003 * middle)
    # Holes where the forms were tied, and air that never got out.
    tie = np.hypot((x % 1.0) - 0.5, (y % 1.0) - 0.375)
    light = light * (1 - 0.6 * smooth(0.017, 0.012, tie))
    height = height - 0.008 * smooth(0.017, 0.013, tie)
    bubble = smooth(0.0032, 0.0018, np.abs(rough(104, 90, 2)) * 0.02 + 0.004 * (rough(105, 40, 2) < 1.6))
    light, height = light * (1 - 0.35 * bubble), height - 0.002 * bubble
    crack = torn_cells(111, 5, 0.012) * wide + 0.05 * smooth(0.4, -0.4, rough(106, 5, 3))
    line = smooth(0.005, 0.0015, crack)
    light, height = light * (1 - 0.7 * line), height - 0.004 * line
    # Whole corners have come away, down to the stones in it.
    lost = smooth(1.75, 1.9, 0.8 * middle + 0.6 * broad + 0.2 * grain)
    height = height - 0.006 * lost + 0.002 * lost * rough(107, 60, 2)
    light = light * (1 - 0.18 * lost) + 0.05 * lost * rough(107, 60, 2)
    dirt = 0.1 + 0.2 * smooth(0.1, 2.0, drips(1)) + 0.14 * smooth(-0.3, 1.8, broad) + 0.35 * smooth(0.03, 0.004, crack) + 0.12 * smooth(0.02, 0.003, seam)
    return made(light, 0.0 * light + 0.5 * lost, dirt, height)


def plaster():
    """Painted render that lets go of the wall."""
    grain, middle, broad = rough(120, 240, 2), rough(121, 14), rough(122, 4)
    light = 0.64 + 0.012 * grain + 0.02 * middle + 0.03 * broad
    height = 0.0003 * grain + 0.0005 * middle
    bare = 0.7 * rough(123, 5, 5) + 0.3 * rough(124, 26, 4)
    lip, gone = smooth(1.0, 1.1, bare), smooth(1.12, 1.16, bare)
    # The edge curls out before it falls.
    light = light * (1 + 0.1 * (lip - gone)) * (1 - 0.16 * gone) + 0.05 * gone * grain
    height = height + 0.0022 * lip - 0.0048 * gone + 0.0008 * gone * rough(125, 70, 2)
    crack = torn_cells(126, 9, 0.012) * METRES['plaster'] + 0.03 * smooth(0.5, -0.5, rough(127, 6, 3))
    line = smooth(0.0035, 0.001, crack) * (1 - gone)
    light, height = light * (1 - 0.6 * line), height - 0.002 * line
    # Damp leaves a brown edge where it dried, and mould in the middle.
    tide = np.abs(rough(128, 3, 3) - 0.7)
    dirt = 0.08 + 0.26 * smooth(0.1, 0.0, tide) + 0.22 * smooth(0.7, 1.9, rough(128, 3, 3)) * (0.6 + 0.4 * smooth(0, 1, rough(129, 60, 3)))
    dirt = dirt + 0.16 * smooth(0.3, 2.2, drips(2)) + 0.3 * smooth(0.02, 0.003, crack)
    return made(light, gone, dirt, height)


def boards():
    """Upright boards, painted long ago."""
    wide, count = METRES['boards'], 14
    rng = np.random.default_rng((SEED, 702))
    each = wide / count
    x, y = U * wide, V * wide
    board = np.floor(x / each).astype(int) % count
    joint = rng.random(count)[board]
    away = np.abs((V - joint + 0.5) % 1 - 0.5) * wide
    tone = rng.normal(0, 0.045, count)[board]
    # Grain runs along: noise stretched upwards, moved for every board.
    fine = np.stack([np.roll(clouds(np.random.default_rng((SEED, 703, k)), SIZE, 256), 97 * k, 0) for k in range(3)])
    grain = np.mean([np.roll(fine[k % 3], 11 * k, 0) for k in range(40)], 0)
    grain = (grain - grain.mean()) / grain.std()
    middle, small = rough(130, 16), rough(131, 80, 3)
    light = 0.6 + tone + 0.05 * grain + 0.02 * small
    height = 0.0007 * grain
    bare = 0.62 * middle + 0.4 * small + 0.4 * grain
    gone = smooth(1.05, 1.2, bare)
    light = light * (1 - 0.12 * gone) + 0.05 * gone * grain
    height = height - 0.0008 * gone
    gap = np.minimum(x % each, each - x % each)
    open_ = np.maximum(smooth(0.0055, 0.002, gap), smooth(0.004, 0.0015, away))
    light, height = light * (1 - 0.82 * open_), height - 0.006 * open_
    nail = np.hypot(np.abs(x % each - each / 2) - 0.04, away - 0.03)
    head = smooth(0.0065, 0.0045, nail)
    light = light * (1 - 0.4 * head)
    dirt = 0.1 + 0.2 * smooth(0.025, 0.003, gap) + 0.25 * smooth(0.2, 2.2, drips(3)) + 0.5 * drawn(head, 1.0 + 0 * U[0], 0.02) + 0.1 * smooth(0, 1.6, rough(132, 4))
    return made(light, gone, dirt, height)


def sheet():
    """Corrugated iron, lapped at every metre and screwed through the crests."""
    wide = METRES['sheet']
    x, y = U * wide, V * wide
    ribs = 26
    wave = np.cos(U * ribs * 2 * np.pi)
    grain, middle, broad = rough(140, 200, 2), rough(141, 14), rough(142, 4)
    lap = np.minimum(np.abs(x % 1.0), 1.0 - x % 1.0)
    fold = np.abs((y + 0.02) % 1.0 - 0.02)
    light = 0.6 + 0.07 * wave + 0.015 * grain + 0.03 * broad
    height = 0.009 * wave + 0.0002 * grain
    edge = smooth(0.006, 0.001, lap) + smooth(0.008, 0.002, fold)
    light, height = light * (1 - 0.35 * np.clip(edge, 0, 1)), height - 0.002 * edge
    bare = 0.7 * middle + 0.45 * rough(143, 70, 3) + 0.9 * smooth(0.07, 0.0, fold) + 0.5 * smooth(0.04, 0, lap)
    gone = smooth(1.45, 1.7, bare)
    light = light * (1 - 0.2 * gone)
    crest = np.round(U * ribs) / ribs * wide
    screw = np.hypot(x - crest, (y + 0.5) % 1.0 - 0.5 - 0.06) + 0.03 * (np.round(U * ribs) % 4 > 0.5)
    head = smooth(0.011, 0.008, screw)
    height, light = height + 0.004 * head, light * (1 - 0.25 * head)
    seep = drawn(np.maximum(0.9 * head, 0.8 * gone), np.clip(1.2 + 0.4 * rough(144, 30, 2)[0], 0.4, 2.5), 0.014)
    dirt = 0.06 + 0.5 * seep + 0.16 * smooth(0.2, 2.2, drips(4)) + 0.12 * smooth(0, 1.8, broad)
    return made(light, gone, dirt, height)


def tiles():
    """A hard floor in thirty centimetre squares, some lifted or gone."""
    wide, count = METRES['tiles'], 8
    each = wide / count
    x, y = U * wide, V * wide
    i, k = (np.floor(x / each).astype(int) % count, np.floor(y / each).astype(int) % count)
    rng = np.random.default_rng((SEED, 704))
    grain, middle, broad = rough(150, 200, 2), rough(151, 16), rough(152, 4)
    swirl = rough(153, 26, 4)
    light = 0.67 - 0.17 * ((i + k) % 2) + rng.normal(0, 0.025, (count, count))[k, i] + 0.022 * swirl + 0.01 * grain
    gap = np.minimum(np.minimum(x % each, each - x % each), np.minimum(y % each, each - y % each))
    corner = 0.7 * middle + 0.5 * swirl + 1.2 * smooth(0.05, 0, gap) * smooth(0.3, 1.2, broad)
    gone = np.maximum(smooth(1.75, 1.8, corner), (rng.random((count, count)) < 0.05)[k, i] * smooth(0.002, 0.006, gap + 0.004 * middle))
    tilt = rng.normal(0, 0.006, (2, count, count))
    height = (x % each - each / 2) * tilt[0][k, i] + (y % each - each / 2) * tilt[1][k, i] - 0.003 * gone + 0.0006 * gone * grain
    open_ = smooth(0.004, 0.0012, gap)
    light, height = light * (1 - 0.6 * open_) * (1 - 0.2 * gone), height - 0.002 * open_
    crack = torn_cells(154, 14, 0.008) * wide + 0.05 * smooth(0.6, 0.0, rough(155, 5, 3))
    line = smooth(0.003, 0.001, crack)
    light, height = light * (1 - 0.6 * line), height - 0.002 * line
    # Dust in the corners, and where nobody walked.
    dirt = 0.14 + 0.22 * smooth(0.04, 0.0, gap) + 0.22 * smooth(-0.4, 1.8, broad) + 0.1 * smooth(0, 2, middle)
    return made(light, gone, dirt, height)


def quarry():
    """Baked clay, a foot across, each row half a tile along from the last."""
    wide, count = METRES['quarry'], 4
    each = wide / count
    k = np.floor(V * count).astype(int) % count
    x, y = (U * wide + 0.5 * each * (k % 2)) % wide, V * wide
    i = np.floor(x / each).astype(int) % count
    rng = np.random.default_rng((SEED, 706))
    grain, middle, broad = rough(170, 200, 2), rough(171, 16), rough(172, 5)
    gap = np.minimum(np.minimum(x % each, each - x % each), np.minimum(y % each, each - y % each)) + 0.0006 * middle
    chip = 0.9 * middle + 0.5 * rough(173, 40, 2) + 1.5 * smooth(0.03, 0, gap)
    gone = smooth(2.5, 2.65, chip)
    grout = smooth(0.0052, 0.003, gap)
    light = 0.6 + rng.normal(0, 0.04, (count, count))[k, i] + 0.018 * middle + 0.022 * grain + 0.02 * broad
    # Pits where the clay had stones in it, and a worn, rounded edge.
    pit = smooth(1.7, 2.1, rough(174, 110, 2))
    tilt = rng.normal(0, 0.005, (2, count, count))
    height = (x % each - each / 2) * tilt[0][k, i] + (y % each - each / 2) * tilt[1][k, i]
    height = height - 0.0022 * smooth(0.014, 0.003, gap) - 0.0012 * pit - 0.003 * gone + 0.0004 * grain
    crack = torn_cells(175, 4, 0.01) * wide + 0.03 * smooth(0.5, -0.3, rough(176, 4, 2))
    line = smooth(0.0026, 0.0009, crack) * (1 - grout)
    light = light * (1 - 0.3 * grout) * (1 - 0.3 * pit) * (1 - 0.55 * line) * (1 - 0.12 * gone)
    dirt = 0.1 + 0.34 * grout + 0.2 * smooth(0.035, 0.0, gap) + 0.16 * smooth(-0.3, 1.8, broad) + 0.15 * pit
    return made(light, np.maximum(0.75 * grout, gone), dirt, height - 0.0018 * line)


def half(picture):
    return (picture[::2, ::2] + picture[1::2, ::2] + picture[::2, 1::2] + picture[1::2, 1::2]) / 4


def leaves():
    """The outside of a tree, thick in some places and open in others."""
    light, tall = leafy(SIZE, 2600, 46, 705)
    hollow = smooth(0.2, 1.4, rough(160, 7, 3))
    return made(light * (1.12 - 0.6 * hollow), 0 * light, 0.05 + 0 * light, tall * METRES['leaves'] / SIZE - 0.05 * hollow)


start()
with tempfile.TemporaryDirectory() as folder:
    folder = sys.argv[-1] if '--look' in sys.argv else folder
    for name, wide in METRES.items():
        square = Shape(True)
        square.face([(0, 0, 1), (1, 0, 1), (1, 0, 0), (0, 0, 0)], (1, 1, 1), [(0, 0), (1, 0), (1, 1), (0, 1)])
        pictures = globals()[name]()
        # Half as wide as the others, so half the picture is as sharp.
        if name == 'quarry':
            pictures = [half(picture) for picture in pictures]
        square.build(name, pictured(name, *pictures, wide, wide, folder, 80))
    export('surfaces')
