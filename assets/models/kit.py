# What the painted models share: strips of one picture laid round turned and
# bent shapes, and pictures worked out in space for shapes that have no strips.
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from common import SEED, clouds, hose, linear, smooth  # noqa: E402
from wear import DEEP, GRIME, MOSS, PRIMER, RUST, STAIN, blend, field, paint, weathered  # noqa: E402

SIZE = 1024
PAD = 3


class Atlas:
    """A picture in strips, given as rows from the bottom. Each goes once round
    from left to right, and covers some metres upwards."""

    def __init__(self, rows, size=SIZE):
        self.size, self.strips, at = size, {}, 0
        for name, count in rows.items():
            self.strips[name] = (at, count)
            at += count
        assert at <= size, f'{at} rows'
        self.colour, self.height = np.zeros((size, size, 3)), np.zeros((size, size))

    def spread(self, name, tall):
        """The places of one strip: round from 0 to 1, and metres up."""
        rows = self.strips[name][1]
        s = (np.arange(rows) + 0.5 - PAD) / (rows - 2 * PAD) * tall
        u, s = np.meshgrid((np.arange(self.size) + 0.5) / self.size, s)
        return u, s

    def level(self, name, share):
        """Where on the picture a share of a strip's height is."""
        first, rows = self.strips[name]
        return (first + PAD + share * (rows - 2 * PAD)) / self.size

    def put(self, name, made, lift=0):
        first, rows = self.strips[name]
        self.colour[first + lift:first + lift + rows], self.height[first + lift:first + lift + rows] = made


# ---- Drawing on a strip.
def line(s, middle, wide):
    return smooth(wide / 2 + 0.002, wide / 2 - 0.001, np.abs(s - middle))


def cells(u, count, wide, shift=0.0):
    """Metres from the middle of the nearest of `count` places round, and which."""
    along = u * count + shift
    which = np.floor(along).astype(int) % count
    return (along % 1 - 0.5) * wide / count, which


def base(u, colour):
    return np.broadcast_to(colour, (*u.shape, 3)).copy(), np.zeros(u.shape)


def mix_(a, b, t):
    return a + (b - a) * t


def star(x, y, r, points=5, inner=0.42, turn=0.0):
    """1 inside a star, one point up."""
    away, angle = np.hypot(x, y) / r, np.arctan2(x, y) + turn
    half = np.pi / points
    # 0 at a point and `half` at the notch beside it, with a straight edge between.
    off = np.abs((angle / (2 * half) + 0.5) % 1 - 0.5) * 2 * half
    edge = inner * np.sin(half) / (inner * np.sin(half) * np.cos(off) + (1 - inner * np.cos(half)) * np.sin(off))
    return smooth(1.0, 0.94, away / edge)


# ---- Boards laid across a deck, painted once.
def planks(u, s, wide_round, deep, seed, coat, tones=(0x7d6d5b, 0x6b5d4f, 0x887966, 0x75695c, 0x5f5347), count=14):
    wide = deep / count
    rng = np.random.default_rng((SEED, 7 + seed))
    board = np.clip(np.floor(s / wide).astype(int), 0, count - 1)
    joint = rng.random(count)[board]
    second = (joint + 0.35 + 0.3 * rng.random(count)[board]) % 1
    part = (((u - joint) % 1) > ((second - joint) % 1)).astype(int)
    plank = board * 2 + part
    tones = np.array([paint(t) for t in tones])
    tone = tones[rng.integers(0, len(tones), count * 2)][plank] * rng.normal(1, 0.05, count * 2)[plank][..., None]
    grain = field(70 + seed, (u * 1 + plank * 0.37) % 1, s, 7, 55, 4)
    long = field(71 + seed, u, s + plank * 0.9, 4, 110, 2)
    c = tone * (0.9 + 0.09 * grain + 0.05 * long)[..., None]
    h = 0.0006 * grain + 0.0004 * long
    # What is left of the paint, mostly away from where people walked.
    left = 0.8 * field(72 + seed, u, s, 9, 4) + 0.35 * grain + 0.25 * field(73 + seed, u, s, 70, 30, 2)
    c = blend(c, coat * (0.92 + 0.05 * grain)[..., None], 0.6 * smooth(0.55, 0.68, left))
    h += 0.0006 * smooth(0.55, 0.62, left)
    # Gaps, with dirt and moss in them.
    gap = np.minimum(s % wide, wide - s % wide)
    end = np.minimum(np.abs((u - joint + 0.5) % 1 - 0.5), np.abs((u - second + 0.5) % 1 - 0.5)) * wide_round
    open_ = np.maximum(smooth(0.007, 0.003, gap), smooth(0.006, 0.002, end))
    c = blend(c, GRIME, 0.5 * smooth(0.03, 0.004, gap))
    c = blend(c, MOSS, 0.7 * smooth(0.034, 0.008, gap) * smooth(0.5, 1.5, field(74 + seed, u, s, 6, 3)))
    c = blend(c, paint(0x1d1a17), 0.9 * open_)
    h -= 0.005 * open_
    nail = np.hypot(end - 0.022, np.abs(s % wide - wide / 2) - 0.04)
    c = blend(blend(c, DEEP, 0.5 * smooth(0.018, 0.004, nail)), DEEP * 0.8, smooth(0.0065, 0.0045, nail))
    puddle = field(75 + seed, u, s, 4, 1.5)
    c = c * (1 - 0.22 * smooth(0.5, 0.9, puddle))[..., None]
    return np.clip(c, 0, 1), h


# ---- Shapes that take strips.
def length(outline):
    return sum(math.dist(a, b) for a, b in zip(outline, outline[1:]))


def spot(t, r, y):
    return (r * math.sin(t), y, r * math.cos(t))


def wrap(shape, level, outline, name, tint, sides=48, times=2, edge=None):
    """Turned on a wheel, with a strip of the picture round it `times` times."""
    whole, done = length(outline), 0
    edge = edge or (lambda t: 1)
    for (r0, y0), (r1, y1) in zip(outline, outline[1:]):
        step = math.dist((r0, y0), (r1, y1))
        low, high = level(name, done / whole), level(name, (done + step) / whole)
        done += step
        for i in range(sides):
            a, b = 2 * math.pi * i / sides, 2 * math.pi * (i + 1) / sides
            at = lambda t, r, y: spot(t, r * edge(t), y)
            across = (i / sides * times, (i + 1) / sides * times)
            corners = [(at(a, r0, y0), (across[0], low)), (at(b, r0, y0), (across[1], low)),
                       (at(b, r1, y1), (across[1], high)), (at(a, r1, y1), (across[0], high))]
            # A point in the middle of a lid or a floor.
            if r1 == 0:
                corners.pop()
            shape.face([p for p, _ in corners], tint, [q for _, q in corners])


def pipe(shape, level, path, radii, name, tint, sides=8, metres=1.5):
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


# ---- A turntable: deck, skirt with a rim over it, bulbs, and leaves on top.
def turntable(made, level, radius, rings, inner, sector, picks=9):
    """Uses the strips deck, skirt, edge and pot, each once round for one of the
    sixteen sectors. `radius` is the skirt's. Returns the dice for `leaves`."""
    from common import DECK
    from mathutils import noise
    turn, d = 2 * math.pi / 16, radius - 6.87
    # Every sector takes the picture from another place, so none looks alike.
    steps = np.random.default_rng((SEED, picks)).random((16, 3))

    def dirt(p):
        r = math.hypot(p[0], p[2])
        lump = noise.noise((p[0] * 0.6, 3, p[2] * 0.6))
        return (float(0.5 + 0.5 * smooth(0.7, 1.7, r)) * (0.93 + 0.22 * lump),) * 3

    for part in range(16):
        for ring, (outer, near) in enumerate(zip(rings, rings[1:])):
            for i in range(4):
                a, b = (part - 0.5 + i / 4) * turn, (part - 0.5 + (i + 1) / 4) * turn
                for k in range(2):
                    r0, r1 = outer + (near - outer) * k / 2, outer + (near - outer) * (k + 1) / 2
                    corners = [(a, r0), (b, r0), (b, r1), (a, r1)]
                    middle = part * turn
                    made.face([spot(t, r, DECK) for t, r in corners], dirt,
                              [((t - middle) * r / sector + steps[part, ring], level('deck', (outer - r) / 2)) for t, r in corners])
        # An iron strip over every joint, bolted down.
        t = (part + 0.5) * turn
        side, out = np.array((math.cos(t), 0, -math.sin(t))), np.array((math.sin(t), 0, math.cos(t)))
        for r0, r1 in zip(rings[:-1], [*rings[1:-1], inner]):
            low, high = level('edge', 0.65), level('edge', 0.98)
            top = [out * r + side * w + np.array((0, DECK + 0.01, 0)) for r, w in ((r0, -0.035), (r0, 0.035), (r1, 0.035), (r1, -0.035))]
            made.face([tuple(p) for p in top], dirt, [(r0 / sector, low), (r0 / sector, high), (r1 / sector, high), (r1 / sector, low)])
            for a, b in ((0, 3), (2, 1)):
                down = np.array((0, 0.012, 0))
                made.face([tuple(top[a] - down), tuple(top[a]), tuple(top[b]), tuple(top[b] - down)], dirt, [(0, low)] * 4)

    # The skirt, once round the picture for every sector.
    phase = lambda i, sides: (i / sides * 16 + 0.5)

    def girdle(outline, name, first, last, tint, sides=64):
        whole, done = length(outline), 0
        for (r0, y0), (r1, y1) in zip(outline, outline[1:]):
            step = math.dist((r0, y0), (r1, y1))
            low, high = (level(name, first + (last - first) * way / whole) for way in (done, done + step))
            done += step
            for i in range(sides):
                a, b = 2 * math.pi * i / sides, 2 * math.pi * (i + 1) / sides
                made.face([spot(a, r0, y0), spot(b, r0, y0), spot(b, r1, y1), spot(a, r1, y1)], tint,
                          [(phase(i, sides), low), (phase(i + 1, sides), low), (phase(i + 1, sides), high), (phase(i, sides), high)])
    out = lambda *line: [(r + d, y) for r, y in line]
    girdle(out((6.87, 0), (6.87, 0.4)), 'skirt', 0, 1, shade(0, 0.25, 0.7))
    girdle(out((6.87, 0.4), (6.905, 0.415), (6.92, 0.44), (6.905, 0.47)), 'edge', 0.02, 0.44, shade(0, 1, 1))
    girdle([*out((6.905, 0.47), (6.885, 0.535), (6.85, 0.552), (6.75, 0.552)), (rings[0], DECK)], 'edge', 0.55, 0.98, shade(0, 1, 1))

    # Light bulbs that went out long ago. Some are gone. Dark with dirt, so
    # that none is taken for a scrap of paper.
    rng = np.random.default_rng((SEED, picks + 2))
    for i in range(64):
        t = 2 * math.pi * (i + 0.5) / 64
        out, side, up = np.array(spot(t, 1, 0)), np.array((math.cos(t), 0, -math.sin(t))), np.array((0, 1, 0))
        bulb(made, level, out * (radius - 0.002) + up * 0.372, out, side, up, i * 0.13, rng)
    return rng


def bulb(made, level, middle, out, side, up, along, rng):
    def knob(profile, name, share, tint, sides=6):
        for (r0, d0), (r1, d1) in zip(profile, profile[1:]):
            for k in range(sides):
                p, q = (side * math.cos(e) + up * math.sin(e) for e in (2 * math.pi * k / sides, 2 * math.pi * (k + 1) / sides))
                corners = [middle + p * r0 + out * d0, middle + q * r0 + out * d0, middle + q * r1 + out * d1, middle + p * r1 + out * d1]
                if not r1:
                    corners.pop()
                made.face([tuple(c) for c in corners], tint, [(along, level(name, share))] * len(corners))
    knob([(0.034, 0), (0.016, 0.022)], 'edge', 0.8, lambda p: (0.8,) * 3)
    if rng.random() < 0.78:
        knob([(0.016, 0.02), (0.027, 0.04), (0, 0.062)], 'pot', rng.random(), lambda p: (0.36, 0.33, 0.27))


def leaves(made, level, rng, count, where):
    """Blown together on the deck. `where` gives an angle and a radius. Keep them
    away from where a piece of paper is looked for."""
    from common import DECK
    for _ in range(count):
        t, r = where(rng)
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


# ---- Pictures worked out in space. Every place on the picture knows where on
# the shape it lies, so paint and wear run across the joints.
def field3(seed, p, scale, octaves=4):
    """Rough noise in space, 0 on average and mostly between -2 and 2. `scale`
    is the lumps to a metre, one number or one for each direction."""
    rng = np.random.default_rng((SEED, 500 + seed))
    total = np.zeros(len(p))
    for i in range(octaves):
        grid = rng.random((61, 61, 61))
        at = p * np.asarray(scale) * 2 ** i + 17.3 * i + 5.1
        low = np.floor(at).astype(int)
        t = smooth(0, 1, at - low)
        low %= 61
        high = (low + 1) % 61
        value = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1):
                    x, y, z = ((high if n else low)[:, k] for k, n in enumerate((a, b, c)))
                    share = np.abs(1 - a - t[:, 0]) * np.abs(1 - b - t[:, 1]) * np.abs(1 - c - t[:, 2])
                    value = value + share * grid[x, y, z]
        total += 0.5 ** i * value
    return (total - total.mean()) / total.std()


def aged(colour, height, p, seed, edge=0, chips=0.0, grime=1.0, primer=PRIMER, under=RUST, facing=None):
    """`weathered` for a shape in space. `under` is what the thing is made of."""
    broad, middle, fine = field3(seed, p, 1.6), field3(seed + 1, p, 7), field3(seed + 2, p, 36, 3)
    grey = colour.mean(-1, keepdims=True)
    colour = blend(colour, grey * 0.5 + 0.38, 0.1 + 0.07 * broad)
    colour = colour * (0.94 + 0.035 * middle + 0.025 * fine)[..., None]
    hair = np.abs(field3(seed + 3, p, 10, 3))
    colour = blend(colour, GRIME, 0.55 * smooth(0.04, 0.008, hair) * smooth(-0.2, 0.9, broad + 0.4 * middle))
    height = height - 0.0004 * smooth(0.03, 0, hair)
    bare = 0.75 * middle + 0.42 * fine + 1.5 * edge + chips
    skin, open_, deep = smooth(1.72, 1.82, bare), smooth(1.85, 1.89, bare), smooth(2.02, 2.2, bare)
    colour = blend(colour, np.minimum(colour * 1.18 + 0.04, 1), 0.7 * primer.mean() / PRIMER.mean() * (skin - open_))
    colour = blend(colour, primer * (0.95 + 0.05 * fine)[..., None], open_)
    colour = blend(colour, blend(np.broadcast_to(under, colour.shape), DEEP, 0.4 + 0.25 * fine), deep)
    height = height + 0.0004 * skin - 0.0012 * open_ - 0.0004 * deep
    # Dirty water ran down it, and lay on whatever faces the sky.
    streak = field3(seed + 5, p, (17, 0.9, 17), 3)
    lying = 0 if facing is None else 0.12 * smooth(0.4, 1, facing[:, 1])
    colour = blend(colour, GRIME, grime * (0.1 + 0.2 * smooth(0.3, 2.4, streak) + 0.1 * smooth(0, 2, broad) + lying))
    return np.clip(colour, 0, 1), height


class Parts:
    """Meshes in the game's directions, put together as one with a number for
    each part so its paint can be told apart."""

    def __init__(self):
        self.points, self.faces, self.kinds = [], [], []

    def add(self, points, faces, kind):
        first = len(self.points)
        self.points += [tuple(p) for p in points]
        self.faces += [tuple(first + i for i in f) for f in faces]
        self.kinds += [kind] * len(faces)

    def shape(self, shape, kind):
        self.add(shape.points, shape.faces, kind)

    def melt(self, tubes, kind, voxel, faces, soften=5):
        """One skin over closed tubes that run into each other, like carved wood."""
        raw = bpy.data.meshes.new('raw')
        points, sides = [], []
        for more, f in tubes:
            sides += [tuple(len(points) + i for i in face) for face in f]
            points += [tuple(p) for p in more]
        raw.from_pydata([(x, -z, y) for x, y, z in points], [], sides)
        raw.update()
        lump = bpy.data.objects.new('raw', raw)
        bpy.context.collection.objects.link(lump)
        melt = lump.modifiers.new('melt', 'REMESH')
        melt.mode, melt.voxel_size = 'VOXEL', voxel
        even = lump.modifiers.new('soften', 'SMOOTH')
        even.factor, even.iterations = 0.5, soften
        flat = lump.modifiers.new('flat', 'TRIANGULATE')
        flat.quad_method = 'FIXED'
        depsgraph = bpy.context.evaluated_depsgraph_get()
        full = len(lump.evaluated_get(depsgraph).data.polygons)
        thin = lump.modifiers.new('thin', 'DECIMATE')
        thin.ratio = min(1, faces / full)
        depsgraph.update()
        skin = bpy.data.meshes.new_from_object(lump.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(lump)
        self.add([(v.co.x, v.co.z, -v.co.y) for v in skin.vertices], [tuple(f.vertices) for f in skin.polygons], kind)

    def build(self, name, angle=50, gap=0.004, outward=False):
        """A smooth mesh with its places on the picture, not yet painted."""
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(x, -z, y) for x, y, z in self.points], [], self.faces)
        kinds = mesh.attributes.new('kind', 'INT', 'FACE')
        kinds.data.foreach_set('value', self.kinds)
        import bmesh
        joined = bmesh.new()
        joined.from_mesh(mesh)
        bmesh.ops.remove_doubles(joined, verts=joined.verts, dist=1e-5)
        if outward:
            # Only for shapes that are all closed.
            bmesh.ops.recalc_face_normals(joined, faces=joined.faces)
        joined.to_mesh(mesh)
        joined.free()
        mesh.validate()
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        mesh.set_sharp_from_angle(angle=math.radians(angle))
        made = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(made)
        for other in bpy.context.selected_objects:
            other.select_set(False)
        made.select_set(True)
        bpy.context.view_layer.objects.active = made
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=gap, area_weight=0.3, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        return made


def tube(points, sides=12):
    """A closed skin round a line of (x, y, z, across, high)."""
    verts, faces = [], []
    path = np.array([p[:3] for p in points], float)
    for i, (_, _, _, wide, high) in enumerate(points):
        along = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]
        along /= np.linalg.norm(along)
        side = np.cross(along, (0, 0, 1))
        side /= np.linalg.norm(side)
        out = np.cross(side, along)
        for t in np.arange(sides) * 2 * math.pi / sides:
            verts.append(path[i] + out * wide * math.cos(t) + side * high * math.sin(t))
    for i in range(len(points) - 1):
        for k in range(sides):
            a, b = i * sides + k, i * sides + (k + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces += [tuple(range(sides))[::-1], tuple(range(len(verts) - sides, len(verts)))]
    return verts, faces


def openness(made, reach, dark, rays, floor):
    """How much light reaches every point, held back where the shape shuts it out."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    mesh = made.data
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], [tuple(f.vertices) for f in mesh.polygons])
    # Even directions over a half ball.
    golden = math.pi * (3 - math.sqrt(5))
    around = [(math.sqrt(1 - (h := (i + 0.5) / rays) ** 2) * math.cos(i * golden), math.sqrt(1 - h ** 2) * math.sin(i * golden), h) for i in range(rays)]
    open_ = []
    for v in mesh.vertices:
        n = v.normal
        side = n.orthogonal().normalized()
        other = n.cross(side)
        free = total = 0.0
        for a, b, c in around:
            way = side * a + other * b + n * c
            total += c
            start = v.co + n * 0.004
            hit = tree.ray_cast(start, way, reach)[3]
            if hit is None and floor is not None and way.z < 0 and (start.z - floor) / -way.z < reach:
                hit = (start.z - floor) / -way.z
            free += c * (1 if hit is None else hit / reach * 0.6)
        open_.append(dark + (1 - dark) * free / total)
    return open_


def occlude(made, reach=0.5, dark=0.35, rays=48, floor=None):
    """Corner colours that are only that light."""
    mesh, open_ = made.data, openness(made, reach, dark, rays, floor)
    colours = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    colours.data.foreach_set('color', [c for l in mesh.loops for c in (*(open_[l.vertex_index],) * 3, 1.0)])
    mesh.color_attributes.active_color = colours


def settle(made, reach=0.4, dark=0.4, rays=32, floor=None):
    """Holds the same light back from the colours a shape already has."""
    mesh, open_ = made.data, openness(made, reach, dark, rays, floor)
    layer = mesh.color_attributes['Color']
    tints = np.empty(len(mesh.loops) * 4, np.float32)
    layer.data.foreach_get('color', tints)
    tints = tints.reshape(-1, 4)
    tints[:, :3] *= np.array([open_[l.vertex_index] for l in mesh.loops])[:, None]
    layer.data.foreach_set('color', tints.ravel())
    return made


def loft(sections):
    """A closed skin through closed outlines with the same number of points."""
    points, faces, n = [p for s in sections for p in s], [], len(sections[0])
    for i in range(len(sections) - 1):
        for k in range(n):
            a, b = i * n + k, i * n + (k + 1) % n
            faces.append((a, b, b + n, a + n))
    faces += [tuple(range(n))[::-1], tuple(range(len(points) - n, len(points)))]
    return points, faces


def cushion(x, y, z, w, h, d, r=0.05, steps=3):
    """A box with rounded edges, closed."""
    sections = []
    for t in [*np.linspace(0, math.pi / 2, steps + 1), *np.linspace(math.pi / 2, math.pi, steps + 1)]:
        out, back = r * (1 - math.sin(t)), -math.cos(t) * r + math.copysign(h / 2 - r, -math.cos(t) if abs(math.cos(t)) > 1e-9 else (-1 if len(sections) <= steps else 1))
        ring = []
        for cx, cz, first in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
            for k in range(steps + 1):
                a = (first + k / steps) * math.pi / 2
                e = r - out
                ring.append((x + cx * (w / 2 - r) + e * math.cos(a), y + back, z + cz * (d / 2 - r) + e * math.sin(a)))
        sections.append(ring)
    return loft(sections)


def bake(made, painter, size=SIZE, lift=(0.0, 0.0), share=1.0):
    """Paints the picture: `painter(places, facing, kinds)` gives colours and
    heights. Returns both pictures and the metres one of them covers."""
    mesh = made.data
    mesh.calc_loop_triangles()
    uv = np.empty(len(mesh.loops) * 2)
    mesh.uv_layers.active.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    co = np.array([(v.co.x, v.co.z, -v.co.y) for v in mesh.vertices])
    normal = np.array([(n.vector.x, n.vector.z, -n.vector.y) for n in mesh.corner_normals])
    kinds = np.empty(len(mesh.polygons), int)
    mesh.attributes['kind'].data.foreach_get('value', kinds)
    place, facing = np.zeros((size, size, 3)), np.zeros((size, size, 3))
    kind = np.full((size, size), -1)
    flat = round_ = 0.0
    for tri in mesh.loop_triangles:
        a, b, c = uv[list(tri.loops)] * size
        pa, pb, pc = co[list(tri.vertices)]
        double = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        flat += abs(double)
        round_ += np.linalg.norm(np.cross(pb - pa, pc - pa))
        if abs(double) < 1e-9:
            continue
        x0, y0 = np.maximum(np.floor(np.minimum(np.minimum(a, b), c) - 1).astype(int), 0)
        x1, y1 = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c) + 1).astype(int), size)
        x, y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
        v = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / double
        w = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / double
        # A little over the edge, so no gap shows between two triangles.
        slack = 0.8 * max(np.ptp([a[0], b[0], c[0]]), np.ptp([a[1], b[1], c[1]]), 1) / abs(double)
        inside = (v > -slack) & (w > -slack) & (v + w < 1 + slack)
        sure = (v >= 0) & (w >= 0) & (v + w <= 1)
        here = kind[y0:y1, x0:x1]
        inside &= sure | (here < 0)
        u = 1 - v - w
        for grid, (p, q, r) in ((place, (pa, pb, pc)), (facing, normal[list(tri.loops)])):
            grid[y0:y1, x0:x1][inside] = (u[..., None] * p + v[..., None] * q + w[..., None] * r)[inside]
        here[inside] = kinds[tri.polygon_index]
    seen = kind >= 0
    n = facing[seen]
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    colour, height = np.zeros((size, size, 3)), np.zeros((size, size))
    colour[seen], height[seen] = painter(place[seen], n, kind[seen])
    # Spread the paint past the edges of every patch.
    for _ in range(10):
        total, more, tall = np.zeros((size, size)), np.zeros((size, size, 3)), np.zeros((size, size))
        for axis, way in ((0, 1), (0, -1), (1, 1), (1, -1)):
            near = np.roll(seen, way, axis)
            total += near
            more += np.roll(colour * seen[..., None], way, axis)
            tall += np.roll(height * seen, way, axis)
        new = ~seen & (total > 0)
        colour[new] = more[new] / total[new][:, None]
        height[new] = tall[new] / total[new]
        seen = seen | new
    colour[~seen], height[~seen] = colour[seen].mean(0), height[seen].mean()
    return colour, height, size * math.sqrt(round_ / flat)


# ---- Painted steel, where it stands.
def lathe_at(shape, at, profile, tint, sides=12):
    ox, oy, oz = at
    for (r0, y0), (r1, y1) in zip(profile, profile[1:]):
        for i in range(sides):
            t0, t1 = 2 * math.pi * i / sides, 2 * math.pi * (i + 1) / sides
            spots = [(ox + r * math.sin(t), oy + y, oz + r * math.cos(t)) for t, r, y in ((t0, r0, y0), (t1, r0, y0), (t1, r1, y1), (t0, r1, y1))]
            if not r1:
                spots.pop()
            shape.face(spots, tint)


def railing(iron, a, b, posts, colour, lower=(0.52,), high=1.0, infill=0.0):
    """A handrail on round posts, from foot a to foot b, with a foot plate each."""
    a, b = np.array(a, float), np.array(b, float)
    up = np.array((0, 1, 0))
    run = [a + (b - a) * t for t in np.linspace(0, 1, 9)]
    hose(iron, [p + up * high for p in run], [0.034] * 9, colour, 8)
    for y in lower:
        hose(iron, [p + up * y for p in run[::4]], [0.02] * 3, colour, 6)
    for t in np.linspace(0, 1, posts):
        p = a + (b - a) * t
        iron.rod(p, p + up * high, 0.026, colour, 8)
        lathe_at(iron, p, [(0.075, 0), (0.075, 0.014), (0.045, 0.02), (0.034, 0.05)], colour, 8)
        lathe_at(iron, p + up * high, [(0.036, -0.03), (0.046, 0), (0.036, 0.03), (0, 0.042)], colour, 8)
    if infill:
        far = np.linalg.norm(b - a)
        for t in np.arange(infill, far, infill) / far:
            p = a + (b - a) * t
            iron.rod(p + up * lower[-1], p + up * high, 0.009, colour, 4)


def lamp(iron, x, top, z, drop, coat, inside, metal):
    """An enamel shade on a pipe. The bulb is gone."""
    iron.rod((x, top, z), (x, top - drop, z), 0.014, metal, 6)
    y = top - drop
    lathe_at(iron, (x, y, z), [(0.05, 0.05), (0.06, 0.0), (0.09, -0.05), (0.24, -0.15), (0.26, -0.165)][::-1], coat, 20)
    lathe_at(iron, (x, y, z), [(0.0, -0.02), (0.05, -0.02), (0.085, -0.06), (0.255, -0.165)], tuple(0.55 * c for c in inside), 20)


def valance(iron, a, b, y, out, tints, rim, step=0.367):
    """A cut-out edge below height y from a to b, facing out, on both sides."""
    (ax, az), (bx, bz) = a, b
    count = round(math.hypot(bx - ax, bz - az) / step)
    at = lambda t, d, o=0.0: (ax + (bx - ax) * t + out[0] * o, y + d, az + (bz - az) * t + out[1] * o)
    for i in range(count):
        tint, t0, t1 = tints[i % 2], i / count, (i + 1) / count
        low = [(t0 + (t1 - t0) * k / 6, -0.13 - 0.12 * math.sin(math.pi * k / 6) ** 0.7) for k in range(7)]
        face = [at(t0, 0.24, 0.03), *[at(t, d, 0.03) for t, d in low], at(t1, 0.24, 0.03)]
        iron.face(face, tint)
        iron.face([at(t0, 0.24), *[at(t, d) for t, d in low], at(t1, 0.24)][::-1], tuple(0.6 * c for c in tint))
    iron.rod(at(0, 0.24, 0.03), at(1, 0.24, 0.03), 0.03, rim, 6)


def split(made, parts):
    """Cuts one painted object into several that share its picture. Each part
    is (first x, last x, origin) in the game's directions."""
    import bmesh
    made.name = made.data.name = 'whole'
    for name, (first, last, origin) in parts.items():
        mesh = made.data.copy()
        mesh.name = name
        cut = bmesh.new()
        cut.from_mesh(mesh)
        bmesh.ops.delete(cut, geom=[f for f in cut.faces if not first < f.calc_center_median().x < last], context='FACES')
        bmesh.ops.translate(cut, verts=cut.verts, vec=(-origin[0], origin[2], -origin[1]))
        cut.to_mesh(mesh)
        cut.free()
        bpy.context.collection.objects.link(bpy.data.objects.new(name, mesh))
    bpy.data.objects.remove(made)


# ---- Squares that repeat without a seam.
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


# ---- Leaves.
def leaf_at(light, tall, mask, x, y, long, wide, turn, tone, lift):
    """One leaf in pixels from its stalk at (x, y), over whatever is there. It
    comes back in on the other side where it runs off the picture."""
    rows, columns = light.shape
    reach = int(long + wide) + 2
    j, i = np.mgrid[int(y) - reach:int(y) + reach, int(x) - reach:int(x) + reach]
    a = (i - x) * math.cos(turn) + (j - y) * math.sin(turn)
    b = (j - y) * math.cos(turn) - (i - x) * math.sin(turn)
    along = np.clip(a / long, 0, 1)
    half = wide * np.sin(np.pi * along ** 0.8) ** 0.85
    cover = np.clip(half - np.abs(b) + 0.5, 0, 1) * (a > 0) * (a < long)
    across = np.abs(b) / np.maximum(half, 1)
    vein = np.clip(1.4 - np.abs(b), 0, 1) + 0.35 * (np.abs((a - 0.7 * np.abs(b)) / long * 9 % 1 - 0.5) < 0.09)
    shade = tone * (0.82 + 0.3 * along - 0.16 * across * (b > 0)) * (1 + 0.16 * vein)
    j, i = j % rows, i % columns
    light[j, i] += (shade - light[j, i]) * cover
    tall[j, i] += (lift + 0.35 * long * (0.12 * np.sin(np.pi * along) - 0.1 * across ** 2) - tall[j, i]) * cover
    mask[j, i] = np.maximum(mask[j, i], cover)


def leafy(size, count, long, seed):
    """A square covered in leaves, dark between them. Heights are in pixels."""
    rng = np.random.default_rng((SEED, seed))
    light, tall, mask = np.full((size, size), 0.12), np.zeros((size, size)), np.zeros((size, size))
    for k in range(count):
        far = k / count
        r = long * rng.uniform(0.7, 1.25)
        leaf_at(light, tall, mask, rng.uniform(0, size), rng.uniform(0, size), r, r * rng.uniform(0.2, 0.28), rng.uniform(0, 6.28),
                (0.2 + 0.5 * far) * rng.uniform(0.8, 1.2), far * long * 0.5)
    return light, tall
