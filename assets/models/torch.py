# The flashlight that lies at the door of the haunted house: `torch`, pointing
# along -z. The origin is in the middle of the barrel, as in flashlight.ts, which
# adds the glass. Nobody is ever seen holding it. From the project root:
#   blender --background --factory-startup --python assets/models/torch.py
# Writes game/public/assets/torch.glb. The same seed gives the same file. Add
# `-- --look <png>` for a picture.
import math
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np  # noqa: E402
from common import export, pictured, smooth, start  # noqa: E402
from kit import Parts, aged, bake, cushion, loft, occlude  # noqa: E402
from wear import paint  # noqa: E402

BODY, HEAD, KNOB = range(3)


def turned(profile, sides=40):
    """Round the line the torch points along."""
    return loft([[(r * math.cos(t), r * math.sin(t), z) for t in np.arange(sides) * 2 * math.pi / sides] for r, z in profile])


def torch(parts):
    parts.add(*turned([(0.03, 0.222), (0.049, 0.221), (0.0525, 0.214), (0.0525, 0.188), (0.05, 0.184)]), HEAD)
    parts.add(*turned([(0.049, 0.186), (0.05, 0.18), (0.05, 0.03), (0.05, -0.12), (0.049, -0.126)]), BODY)
    parts.add(*turned([(0.048, -0.122), (0.054, -0.126), (0.055, -0.138), (0.06, -0.15), (0.079, -0.184), (0.083, -0.192), (0.089, -0.196), (0.09, -0.226), (0.087, -0.233), (0.0795, -0.233), (0.0785, -0.2285), (0.05, -0.2205)], 48), HEAD)
    parts.add(*cushion(0, 0.0505, -0.055, 0.026, 0.012, 0.07, 0.004, 1), HEAD)
    parts.add(*cushion(0, 0.057, -0.062, 0.016, 0.008, 0.026, 0.003, 1), KNOB)


def make(folder):
    parts = Parts()
    torch(parts)
    made = parts.build('torch', 40, outward=True)
    occlude(made, 0.09, 0.42)

    def painter(p, n, kind):
        x, y, z = p.T
        spin = np.arctan2(y, x)
        body = np.broadcast_to(paint(0xb8893a), p.shape).copy()
        ribs = 0.5 + 0.5 * np.cos(z * 2 * np.pi / 0.0085)
        grip = smooth(-0.095, -0.09, z) * smooth(0.165, 0.16, z)
        body = body * (1 - 0.3 * grip * smooth(0.35, 0.0, ribs))[..., None]
        head = np.broadcast_to(paint(0x23282d), p.shape).copy()
        knurl = (np.cos(spin * 40) > 0) * ((z < -0.197) | (z > 0.19))
        c = np.where((kind == BODY)[..., None], body, np.where((kind == HEAD)[..., None], head, paint(0x8a3a2e)))
        lift = np.where(kind == BODY, 0.0007 * ribs * grip, 0.0007 * knurl)
        # Dropped more than once: bare metal along the edges.
        edge = 0.4 * smooth(0.004, 0.0, np.abs(z + 0.23)) + 0.3 * smooth(0.004, 0.0, np.abs(z - 0.2185)) + 0.25 * smooth(0.003, 0, np.abs(z + 0.194)) + 0.12 * (kind == BODY)
        c, h = aged(c, lift, p * 5, 910, edge, -0.05, 0.7, paint(0x8f8d86), paint(0x6b6a66), facing=n)
        inside = (kind == HEAD) & (z < -0.219) & (np.hypot(x, y) < 0.08)
        c[inside] = paint(0xb8b2a0)
        return c, h
    colour, height, metres = bake(made, painter, 512)
    made.data.materials.append(pictured('torch', colour, height, metres, metres, folder, 82))


start()
with tempfile.TemporaryDirectory() as folder:
    make(folder)
    export('torch')
    if '--look' in sys.argv:
        from look import look
        look(sys.argv[-1], eye=(-0.32, -0.95, 0.42), to=(0.05, 0, -0.03))
