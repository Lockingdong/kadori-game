# The ground: three flat squares, `paving`, `grass` and `wear`, there only for
# the pictures on them. All three repeat without a seam. ground.ts lays the first
# two over the park, and `wear` over whatever has no picture of its own. In that
# one red is paint that came off, green is dirt and blue is rust. From the
# project root:
#   blender --background --factory-startup --python assets/models/ground.py
# Writes game/public/assets/ground.glb. The same seed gives the same file. Add
# `-- --look <folder>` to keep the pictures.
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from common import SEED, Shape, clouds, export, picture, pictured, plain_material, smooth, start  # noqa: E402
from wear import DEEP, GRIME, MOSS, blend, paint  # noqa: E402

SIZE = 1024
# Metres that one square covers.
PAVING, GRASS, WEAR = 4.0, 3.0, 2.0


def rough(seed, cells, octaves=4):
    """Noise that meets itself on every side, 0 on average, mostly -2 to 2."""
    rng = np.random.default_rng((SEED, 900 + seed))
    total = sum(0.5 ** i * clouds(rng, SIZE, cells * 2 ** i) for i in range(octaves))
    return (total - total.mean()) / total.std()


def torn_cells(seed, count, bend):
    """Metres to the nearest crack between `count` slabs of no regular shape."""
    rng = np.random.default_rng((SEED, seed))
    points = rng.random((count, 2))
    x, y = np.meshgrid((np.arange(SIZE) + 0.5) / SIZE, (np.arange(SIZE) + 0.5) / SIZE)
    x, y = x + bend * rough(seed + 1, 6), y + bend * rough(seed + 2, 6)
    first, second = np.full(x.shape, 9.0), np.full(x.shape, 9.0)
    for px, py in points:
        away = np.hypot((x - px + 0.5) % 1 - 0.5, (y - py + 0.5) % 1 - 0.5)
        second = np.where(away < first, first, np.minimum(second, away))
        first = np.minimum(first, away)
    return (second - first) / 2


def scatter(colour, height, rng, count, sizes, tones, metres, thick):
    """Fallen leaves, some curled, lying any way round."""
    for _ in range(count):
        size, turn = rng.uniform(*sizes) / metres * SIZE, rng.uniform(0, 2 * np.pi)
        cx, cy, wide = rng.uniform(0, SIZE), rng.uniform(0, SIZE), rng.uniform(0.32, 0.5)
        r = int(size) + 3
        ax, ay = np.meshgrid(np.arange(-r, r + 1), np.arange(-r, r + 1))
        rows, columns = (int(cy) + ay) % SIZE, (int(cx) + ax) % SIZE
        a, b = (ax * np.cos(turn) + ay * np.sin(turn)) / size, (ay * np.cos(turn) - ax * np.sin(turn)) / size
        b = b + 0.12 * np.sin(a * 2.4)
        edge = wide * np.clip(1 - a ** 2, 0, 1) ** 0.8 * (1 - 0.35 * a) - np.abs(b)
        # A shadow first, thrown to one side.
        near = smooth(-0.22, 0.05, np.roll(edge, 2, (0, 1)))
        colour[rows, columns] *= (1 - 0.4 * near)[..., None]
        inside = smooth(0, 0.07, edge)
        tone = np.array(tones[rng.integers(len(tones))]) * rng.uniform(0.7, 1.1)
        vein = 1 + 0.18 * smooth(0.05, 0.01, np.abs(b)) - 0.1 * (np.sin((a + np.abs(b)) * 22) > 0.4)
        colour[rows, columns] = blend(colour[rows, columns], tone * vein[..., None], inside)
        height[rows, columns] += thick * inside * (0.6 + 0.8 * np.abs(b))


LEAVES = [paint(t) for t in (0x6e4a2c, 0x553823, 0x7d5f38, 0x4a3a2a, 0x68502f)]


def paving():
    """Poured concrete, thirty years old, that nobody has swept for ten."""
    grain, sand, middle, broad = rough(0, 200, 2), rough(1, 90, 3), rough(2, 14), rough(3, 3)
    colour = np.broadcast_to(paint(0x94897a), (SIZE, SIZE, 3)) * (1 + 0.045 * grain + 0.04 * sand + 0.05 * middle)[..., None]
    height = 0.0007 * grain + 0.0010 * sand + 0.0014 * middle
    # Pebbles show where the skin wore off.
    worn = smooth(0.35, 0.9, middle + 0.5 * broad)
    pebble = torn_cells(10, 900, 0.0)
    rng = np.random.default_rng((SEED, 11))
    stone = smooth(0.002, 0.006, pebble)
    colour = blend(colour, np.broadcast_to(paint(0xa79c8b), colour.shape) * (0.9 + 0.1 * sand)[..., None], 0.55 * worn * stone)
    colour = blend(colour, paint(0x5d564c), 0.5 * worn * (1 - stone))
    height = height - 0.0025 * worn * (1 - stone)
    # Damp that never dries, in the low places.
    colour = blend(colour, GRIME, 0.42 * smooth(0.2, 1.6, broad + 0.35 * middle) + 0.12)
    # Slabs of two metres with a joint cut between them.
    x, y = np.meshgrid((np.arange(SIZE) + 0.5) / SIZE * PAVING, (np.arange(SIZE) + 0.5) / SIZE * PAVING)
    joint = np.minimum(np.abs((x + 1) % 2 - 1), np.abs((y + 1) % 2 - 1)) + 0.004 * sand
    # Cracks: a few long ones, and a net of small ones in some places.
    long = torn_cells(20, 7, 0.02) * PAVING
    fine = torn_cells(24, 60, 0.012) * PAVING + 0.05 * smooth(0.6, 0.0, rough(28, 4, 3))
    deep = np.maximum.reduce([smooth(0.016, 0.009, joint), smooth(0.0085, 0.003, long), 0.7 * smooth(0.005, 0.0015, fine)])
    beside = np.minimum(np.minimum(joint, long), fine)
    colour = blend(colour, GRIME, 0.45 * smooth(0.06, 0.005, beside))
    colour = blend(colour, MOSS * 0.72, 0.75 * smooth(0.05, 0.008, beside + 0.012 * sand) * smooth(-0.1, 1.0, rough(30, 5, 3)))
    colour = blend(colour, paint(0x1c1a17), 0.88 * deep)
    height = height - 0.007 * deep
    # Weeds that found a crack.
    tuft = np.random.default_rng((SEED, 31))
    rows, columns = np.nonzero((deep > 0.9) & (rough(30, 5, 3) > 0.3))
    for _ in range(420):
        k = tuft.integers(len(rows))
        blade(colour, height, columns[k], rows[k], tuft.uniform(0, 2 * np.pi), tuft.uniform(8, 26), tuft, (0x4d5a34, 0x5e6a3e, 0x3f4a2e))
    scatter(colour, height, rng, 46, (0.022, 0.05), LEAVES, PAVING, 0.004)
    # Chewing gum trodden flat.
    for _ in range(26):
        gx, gy, r = rng.uniform(0, PAVING), rng.uniform(0, PAVING), rng.uniform(0.008, 0.016)
        away = np.hypot((x - gx + PAVING / 2) % PAVING - PAVING / 2, (y - gy + PAVING / 2) % PAVING - PAVING / 2)
        colour = blend(colour, paint(0x3b3732), 0.6 * smooth(r, r - 0.004, away))
    return np.clip(colour, 0, 1), height


def blade(colour, height, x, y, turn, long, rng, tones, thick=1.6):
    """One blade of grass, drawn from its root and lighter towards the tip."""
    tone = paint(tones[rng.integers(len(tones))]) * rng.uniform(0.75, 1.2)
    bend = rng.uniform(-0.03, 0.03)
    for i in range(int(long)):
        t = i / long
        x, y, turn = x + np.cos(turn), y + np.sin(turn), turn + bend
        half = thick * (1 - t)
        for k in range(-int(half + 0.5), int(half + 0.5) + 1):
            row, column = int(y + k * np.cos(turn)) % SIZE, int(x - k * np.sin(turn)) % SIZE
            colour[row, column] = tone * (0.55 + 0.6 * t)
            height[row, column] = 0.003 + 0.012 * t


def grass():
    """Weeds over bare earth, with last year's leaves under them."""
    grain, middle, broad = rough(40, 160, 2), rough(41, 16), rough(42, 4)
    earth = np.broadcast_to(paint(0x4a3f31), (SIZE, SIZE, 3)) * (1 + 0.1 * grain + 0.08 * middle)[..., None]
    colour = blend(earth, paint(0x3d4a2c), 0.5 * smooth(-0.8, 0.8, middle + broad))
    height = 0.002 * grain + 0.004 * middle
    rng = np.random.default_rng((SEED, 43))
    scatter(colour, height, rng, 150, (0.03, 0.065), [t * 0.85 for t in LEAVES], GRASS, 0.004)
    thick = smooth(-1.6, 0.6, middle + 0.8 * broad)
    green, dry = (0x4b5c33, 0x55683b, 0x3e4d2c, 0x64733f), (0x7a7147, 0x8a7d52, 0x6a6a40)
    for _ in range(15000):
        x, y = rng.uniform(0, SIZE, 2)
        if rng.random() > thick[int(y), int(x)]:
            continue
        # Clumps lean the same way.
        turn = 2.2 * middle[int(y), int(x)] + rng.normal(0, 0.9)
        blade(colour, height, x, y, turn, rng.uniform(14, 44), rng, dry if rng.random() < 0.16 else green, 1.9)
    scatter(colour, height, rng, 34, (0.03, 0.06), LEAVES, GRASS, 0.005)
    return np.clip(colour, 0, 1), height


def wear():
    """What ten years do to any paint or plaster, kept apart as three masks."""
    middle, fine, broad = rough(60, 12), rough(61, 70, 3), rough(62, 3)
    bare = 0.75 * middle + 0.42 * fine
    chips = smooth(1.62, 1.74, bare)
    rust = smooth(1.9, 2.1, bare) + 0.35 * smooth(0.9, 2.2, rough(63, 7))
    hair = np.abs(rough(64, 9, 3))
    # Water runs down the picture.
    rng = np.random.default_rng((SEED, 65))
    streak = clouds(rng, SIZE, 96) * 0.5 + clouds(rng, SIZE, 48) * 0.5
    streak = np.mean([np.roll(streak, k, 0) for k in range(0, 420, 14)], 0)
    streak = (streak - streak.mean()) / streak.std()
    dirt = 0.3 + 0.16 * broad + 0.12 * middle + 0.07 * fine + 0.2 * smooth(0.2, 2.2, streak) + 0.4 * smooth(0.035, 0.008, hair) * smooth(0, 1, broad)
    return np.clip(np.stack([chips, dirt, rust], -1), 0, 1)


def square(name, material):
    made = Shape(True)
    made.face([(0, 0, 1), (1, 0, 1), (1, 0, 0), (0, 0, 0)], (1, 1, 1), [(0, 0), (1, 0), (1, 1), (0, 1)])
    made.build(name, material)


start()
with tempfile.TemporaryDirectory() as folder:
    folder = sys.argv[-1] if '--look' in sys.argv else folder
    square('paving', pictured('paving', *paving(), PAVING, PAVING, folder, 78))
    square('grass', pictured('grass', *grass(), GRASS, GRASS, folder, 72))
    masks = plain_material('wear')
    photo = masks.node_tree.nodes.new('ShaderNodeTexImage')
    photo.image = picture('wear', wear()[::2, ::2], folder, 84)
    masks.node_tree.links.new(photo.outputs['Color'], masks.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    square('wear', masks)
    export('ground')
