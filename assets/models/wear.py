# Paint, and what ten years outside do to it, for the pictures on the models.
# A picture is an array, bottom row first. `u` runs round the thing once per
# picture, from 0 to 1, and always meets itself; `s` is the metres up its side.
import numpy as np
from common import SEED, smooth


def paint(colour):
    return np.array([(colour >> shift & 255) / 255 for shift in (16, 8, 0)])


def blend(under, over, share):
    return under + (over - under) * np.clip(share, 0, 1)[..., None]


def field(seed, u, s, across, up, octaves=4):
    """Rough noise, 0 on average and mostly between -2 and 2. `across` lumps go
    round once, and `up` to every metre."""
    rng = np.random.default_rng((SEED, seed))
    total = np.zeros(np.broadcast(u, s).shape)
    for i in range(octaves):
        cells, rows = across * 2 ** i, 97
        grid = rng.random((rows, cells))
        x, y = u * cells, s * up * 2 ** i + 13.7 * i
        x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
        tx, ty = smooth(0, 1, x - x0), smooth(0, 1, y - y0)
        at = lambda a, b: grid[(y0 + b) % rows, (x0 + a) % cells]
        total += 0.5 ** i * ((at(0, 0) * (1 - tx) + at(1, 0) * tx) * (1 - ty) + (at(0, 1) * (1 - tx) + at(1, 1) * tx) * ty)
    return (total - total.mean()) / total.std()


def runs(mask, u, fade, seed):
    """Drawn downwards by the rain from wherever the mask is."""
    long = np.clip(0.55 + 0.5 * field(seed, u, 0 * u, 90, 1, 2), 0, 1)
    out = np.zeros_like(mask)
    now = np.zeros(mask.shape[1])
    for row in range(len(mask) - 1, -1, -1):
        now = np.maximum(now * (1 - fade * (1.6 - long[row])), mask[row])
        out[row] = now
    return out


# Brown, never red: nothing in the park may be taken for blood.
PRIMER, RUST, DEEP, STAIN, GRIME, MOSS = map(paint, (0xa39b88, 0x74573c, 0x44342a, 0x86694a, 0x4a4438, 0x55603f))


def weathered(colour, height, u, s, seed, edge=0, chips=0.0, grime=1.0, moss=0.0, ground=0.0, fade=0.02, primer=PRIMER):
    """Fades, chips, cracks and stains a painted picture. `edge` from 0 to 1 is
    where it is knocked most, `ground` the height that moss climbs from. A darker
    `primer` keeps the chips quiet where a piece of paper has to stand out."""
    broad, middle, fine = field(seed, u, s, 3, 1), field(seed + 1, u, s, 14, 5), field(seed + 2, u, s, 90, 28, 3)
    # Bleached unevenly, and never quite clean.
    grey = colour.mean(-1, keepdims=True)
    colour = blend(colour, grey * 0.5 + 0.38, 0.1 + 0.07 * broad)
    colour = colour * (0.94 + 0.035 * middle + 0.025 * fine)[..., None]
    # Hairs in the glaze, in some places only.
    hair = np.abs(field(seed + 3, u, s, 22, 7, 3))
    colour = blend(colour, GRIME, 0.55 * smooth(0.035, 0.008, hair) * smooth(-0.2, 0.9, broad + 0.4 * middle))
    height = height - 0.0004 * smooth(0.03, 0, hair)
    # Down to the primer, and in the middle of the larger ones down to the metal.
    bare = 0.75 * middle + 0.42 * fine + 1.5 * edge + chips
    skin, open_, metal = smooth(1.72, 1.82, bare), smooth(1.85, 1.89, bare), smooth(2.02, 2.2, bare)
    colour = blend(colour, np.minimum(colour * 1.18 + 0.04, 1), 0.7 * primer.mean() / PRIMER.mean() * (skin - open_))
    colour = blend(colour, primer * (0.95 + 0.05 * fine)[..., None], open_)
    rusty = blend(np.broadcast_to(RUST, colour.shape), DEEP, 0.45 + 0.28 * fine)
    colour = blend(colour, rusty, metal)
    height = height + 0.0004 * skin - 0.0012 * open_ - 0.0004 * metal + 0.00025 * metal * fine
    colour = blend(colour, STAIN, 0.6 * runs(metal, u, fade, seed + 4) * (1 - metal))
    # Dirty water, in streaks.
    streak = field(seed + 5, u, s, 60, 0.8, 3)
    colour = blend(colour, GRIME, grime * (0.12 + 0.17 * smooth(0.3, 2.4, streak) + 0.1 * smooth(0, 2, broad)))
    if moss:
        low = smooth(0.28, 0, s - ground + 0.05 * middle)
        colour = blend(colour, MOSS, moss * low * (0.6 + 0.25 * fine))
    return np.clip(colour, 0, 1), height


def flower(x, y, r, turn=0.0, petals=5):
    """How far inside a flower each place is: petals from 0 to 1, and its heart."""
    away, angle = np.hypot(x, y) / r, np.arctan2(y, x) + turn
    edge = 0.62 + 0.38 * np.abs(np.cos(angle * petals / 2)) ** 0.7
    return smooth(1.0, 0.93, away / edge), smooth(0.27, 0.22, away)


def leaf(x, y, long, wide, turn):
    a, b = x * np.cos(turn) + y * np.sin(turn), y * np.cos(turn) - x * np.sin(turn)
    along = np.clip(a / long, 0, 1)
    return smooth(0, 0.004, wide * np.sin(np.pi * along) ** 0.8 - np.abs(b)) * (a > 0) * (a < long)
