# Procedural Brightwater test scene for Blender (run with the bpy module).
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Matrix, Euler, noise

OUT = os.path.dirname(os.path.abspath(__file__)) + '/out'
os.makedirs(OUT, exist_ok=True)
MODE = sys.argv[1] if len(sys.argv) > 1 else 'all'
bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene

def C(h):
    h = h.lstrip('#'); out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)

MATS = {}
def mat(name, col, col2=None, scale=4, rough=.75, metal=0, bump=0.0, emit=None, emit_str=4):
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    if MODE in ('export', 'assets') and col2:
        c1, c2 = C(col), C(col2); b.inputs['Base Color'].default_value = (*[(x + y) / 2 for x, y in zip(c1, c2)], 1); col2 = None
    else: b.inputs['Base Color'].default_value = (*C(col), 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if col2:
        tc = nt.nodes.new('ShaderNodeTexCoord')
        tex = nt.nodes.new('ShaderNodeTexNoise'); tex.inputs['Scale'].default_value = scale; tex.inputs['Detail'].default_value = 9
        nt.links.new(tc.outputs['Object'], tex.inputs['Vector'])
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].color = (*C(col), 1); ramp.color_ramp.elements[1].color = (*C(col2), 1)
        ramp.color_ramp.elements[0].position = .3; ramp.color_ramp.elements[1].position = .7
        nt.links.new(tex.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
        if bump:
            t2 = nt.nodes.new('ShaderNodeTexNoise'); t2.inputs['Scale'].default_value = scale * 6; t2.inputs['Detail'].default_value = 6
            nt.links.new(tc.outputs['Object'], t2.inputs['Vector'])
            bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump
            nt.links.new(t2.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    if emit:
        b.inputs['Emission Color'].default_value = (*C(emit), 1); b.inputs['Emission Strength'].default_value = emit_str
    MATS[name] = m

mat('plaster', '#ece2c8', '#cdbd9a', 3, .9, bump=.25)
mat('plaster2', '#e6d3b0', '#c9ad84', 3, .9, bump=.25)
mat('timber', '#5b3b24', '#3b2414', 9, .7, bump=.4)
mat('wood', '#9a6b3f', '#74502e', 7, .7, bump=.4)
mat('door', '#6e4526', '#4f3019', 6, .65, bump=.3)
mat('stone', '#9a958c', '#6d6a64', 5, .85, bump=.6)
mat('stone2', '#a8a196', '#7c776f', 5, .85, bump=.6)
mat('cobble', '#8d877d', '#6a655e', 9, .8, bump=.5)
mat('cobble2', '#a09a8f', '#7a756d', 9, .8, bump=.5)
mat('slate', '#43618a', '#2e4566', 6, .55, bump=.3)
mat('slate2', '#4f6f99', '#36507a', 6, .55, bump=.3)
mat('tile', '#9a4530', '#7a3121', 6, .6, bump=.3)
mat('tile2', '#ad5638', '#86392a', 6, .6, bump=.3)
mat('roofdark', '#2a2420')
mat('iron', '#3c3c42', rough=.45, metal=.85)
mat('steel', '#c3c8d0', rough=.28, metal=.95)
mat('gold', '#d8ac4a', rough=.3, metal=1)
mat('glow', '#ffcf7a', emit='#ffb54d', emit_str=6)
mat('water', '#203a52', rough=.04)
mat('leaf', '#3d6b28', '#5d8f35', 1.5, .8, bump=.5)
mat('leaf2', '#4c7a2c', '#6e9a3a', 1.5, .8, bump=.5)
mat('pine', '#2b4f2a', '#3f6a33', 2, .8, bump=.5)
mat('autumn', '#c8742a', '#e09a3a', 1.5, .8, bump=.5)
mat('bark', '#5a4330', '#3c2c1f', 6, .9, bump=.8)
mat('grass', '#4d7a30', '#6c9840', .18, .9, bump=.15)
mat('blade', '#5c8c35', '#7aa848', 3, .8)
mat('dirt', '#8c6c47', '#6f5437', .6, .95, bump=.3)
mat('burlap', '#b9a074', '#94784f', 12, .95, bump=.5)
mat('tabard', '#2c4f92', '#203b70', 4, .7)
mat('banner', '#2c4f92', '#203b70', 4, .7)
mat('red', '#a3282a', '#7d1c1e', 4, .7)
mat('leather', '#4a2f1e', '#33200f', 6, .7)
mat('dark', '#151210', rough=.9)
mat('canvas', '#d2c09a', '#b39f78', 5, .95, bump=.3)
mat('canvasred', '#8e2f25', '#6e2219', 5, .95, bump=.3)
mat('hay', '#d6b85a', '#b8963c', 10, .95, bump=.6)
mat('fire', '#ffb347', emit='#ff7a1a', emit_str=10)
mat('mushcap', '#b8352a', '#8e2219', 3, .7, bump=.2)
mat('mushspot', '#f1e6cf')
mat('mushstem', '#e8dcc0', '#cbbd9c', 4, .9, bump=.3)
mat('crystal', '#9b5cff', emit='#a46bff', emit_str=5)
mat('crystal2', '#5f3bbf', emit='#7d4dff', emit_str=3)
mat('ruinstone', '#8d8778', '#6a6457', 4, .9, bump=.7)
mat('moss', '#4d6b2e', '#3a5222', 3, .9, bump=.4)
mat('cave', '#5a544c', '#3f3a34', 3, .95, bump=.8)
mat('void', '#050404', rough=1)
mat('portal', '#6fb8ff', emit='#5fa8ff', emit_str=4)
mat('webmat', '#e9e6df', rough=.9)

def M(loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    return Matrix.Translation(Vector(loc)) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1))

def frame(loc, X, Y, scale):
    X, Y = Vector(X).normalized(), Vector(Y).normalized(); Z = X.cross(Y)
    m = Matrix((X, Y, Z)).transposed().to_4x4(); m.translation = Vector(loc)
    return m @ Matrix.Diagonal((*scale, 1))

class MB:
    def __init__(s): s.bm = bmesh.new()
    def box(s, loc, scale, rot=(0, 0, 0)): bmesh.ops.create_cube(s.bm, size=1, matrix=M(loc, rot, scale))
    def boxm(s, m): bmesh.ops.create_cube(s.bm, size=1, matrix=m)
    def cyl(s, loc, r1, r2, h, seg=12, rot=(0, 0, 0)):
        bmesh.ops.create_cone(s.bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h, matrix=M(loc, rot))
    def sphere(s, loc, r, scale=(1, 1, 1), seg=16):
        bmesh.ops.create_uvsphere(s.bm, u_segments=seg, v_segments=seg // 2, radius=r, matrix=M(loc, (0, 0, 0), scale))
    def lathe(s, prof, seg=16, m=None):
        m = m or Matrix.Identity(4); bm = s.bm; rings = []
        for r, z in prof:
            rings.append([bm.verts.new(m @ Vector((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z))) for i in range(seg)])
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % seg; bm.faces.new((a[i], a[j], b[j], b[i]))
        if prof[0][0] > 0: bm.faces.new(list(reversed(rings[0])))
        if prof[-1][0] > 0: bm.faces.new(rings[-1])
    def poly(s, verts, faces):
        vs = [s.bm.verts.new(v) for v in verts]
        for f in faces: s.bm.faces.new([vs[i] for i in f])
    def blob(s, loc, r, amp=.3, freq=1.2, seed=0, scale=(1, 1, 1), sub=3, rot=(0, 0, 0)):
        t = bmesh.new(); bmesh.ops.create_icosphere(t, subdivisions=sub, radius=r); t.normal_update()
        off = Vector((seed * 13.1, seed * 7.7, seed * 3.3))
        for v in t.verts:
            p = v.co * freq / r + off
            d = noise.noise(p) + .5 * noise.noise(p * 2.3)
            v.co += v.normal * d * amp * r
        bmesh.ops.transform(t, matrix=M(loc, rot, scale), verts=t.verts)
        me = bpy.data.meshes.new('tmp'); t.to_mesh(me); t.free(); s.bm.from_mesh(me); bpy.data.meshes.remove(me)

BEVEL = {'timber': .025, 'wood': .02, 'stone': .04, 'stone2': .04, 'cobble': .03, 'cobble2': .03, 'door': .015}

class Asset:
    all = []
    def __init__(s, name):
        s.name = name; s.parts = {}
        s.e = bpy.data.objects.new(name, None); SC.collection.objects.link(s.e); Asset.all.append(s)
    def __getitem__(s, k): return s.parts.setdefault(k, MB())
    def done(s, loc=(0, 0, 0), rz=0):
        for k, mb in s.parts.items():
            me = bpy.data.meshes.new(s.name + '-' + k); mb.bm.to_mesh(me); mb.bm.free()
            me.materials.append(MATS[k])
            try:
                me.shade_smooth()
                if k not in ('leaf', 'leaf2', 'autumn', 'burlap', 'red'): me.set_sharp_from_angle(angle=math.radians(38))
            except Exception as ex: print('smooth', ex)
            o = bpy.data.objects.new(s.name + '-' + k, me); SC.collection.objects.link(o); o.parent = s.e
            if k in BEVEL:
                md = o.modifiers.new('bev', 'BEVEL'); md.width = BEVEL[k]; md.segments = 2; md.limit_method = 'ANGLE'
        s.e.location = (*loc, 0) if len(loc) == 2 else loc; s.e.rotation_euler.z = rz
        return s

# ---------- building blocks ----------
def gable_roof(A, zt, w, d, rh, ovx, ovy, mats, rng, tile=.42):
    a = math.atan2(rh, d / 2); hy = d / 2 + ovy; ze = zt - ovy * math.tan(a)
    L = math.hypot(hy, zt + rh - ze); W = w + 2 * ovx
    for side in (1, -1):
        # underlay
        mid = L / 2
        A['roofdark'].box((0, side * (hy - mid * math.cos(a)), ze + mid * math.sin(a) - .03), (W, L, .06), (-side * a, 0, 0))
        s = 0; row = 0
        while s < L - .12:
            n = max(2, round(W / tile)); tw = W / n; off = tw / 2 if row % 2 else 0
            for i in range(n + (1 if row % 2 else 0)):
                x = -W / 2 + tw * (i + .5) - off
                x0, x1 = max(-W / 2, x - tw / 2), min(W / 2, x + tw / 2)
                if x1 - x0 < tw * .3: continue
                sc = min(s + .26, L - .26)
                y = side * (hy - sc * math.cos(a)); z = ze + sc * math.sin(a) + .03
                A[rng.choice(mats)].box(((x0 + x1) / 2, y, z), ((x1 - x0) * .95, .52, .045),
                                        (-side * (a + .07 + rng.uniform(-.03, .03)), rng.uniform(-.02, .02), rng.uniform(-.025, .025)))
            s += .33; row += 1
        # barge boards
        for sx in (1, -1):
            A['timber'].box((sx * (W / 2 + .03), side * (hy - mid * math.cos(a)), ze + mid * math.sin(a) + .02), (.08, L + .05, .2), (-side * a, 0, 0))
    A[mats[0]].cyl((0, 0, zt + rh + .1), .13, .13, W + .1, 10, (0, math.pi / 2, 0))
    return ze

def window(A, x, y, z, face, w=.8, h=.85, shutters=True, rng=None):
    # face: unit normal of the wall (x,y). The window plane lies in the wall.
    nx, ny = face; tx, ty = -ny, nx; rot = math.atan2(ny, nx) - math.pi / 2
    def P(u, v, o): return (x + tx * u + nx * o, y + ty * u + ny * o, z + v)
    A['glow'].box(P(0, 0, .0), (w, .06, h), (0, 0, rot))
    for u, v, sw, sh in ((0, h / 2, w + .2, .12), (0, -h / 2, w + .3, .14), (-w / 2, 0, .12, h), (w / 2, 0, .12, h), (0, 0, .05, h), (0, 0, w, .05)):
        A['timber'].box(P(u, v, .05), (sw, .1, sh), (0, 0, rot))
    if shutters:
        for sgn in (-1, 1):
            ang = sgn * .5
            A['wood'].box(P(sgn * (w / 2 + .3), 0, .18), (w / 2 + .04, .05, h + .02), (0, 0, rot + ang))

def prism(A, k, x0, x1, y0, y1, z0, z1):
    ym = (y0 + y1) / 2
    A[k].poly([(x0, y0, z0), (x0, y1, z0), (x0, ym, z1), (x1, y0, z0), (x1, y1, z0), (x1, ym, z1)],
              [(0, 2, 1), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)])

def house(name, w=6.2, d=4.6, h=2.9, roof=('slate', 'slate2'), plaster='plaster', seed=1, sign=False):
    A = Asset(name); rng = random.Random(seed); fh = .5; zt = fh + h; rh = 2.3
    corners = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    for i in range(4):
        (x0, y0), (x1, y1) = corners[i], corners[(i + 1) % 4]
        L = math.hypot(x1 - x0, y1 - y0); dx, dy = (x1 - x0) / L, (y1 - y0) / L; nx, ny = dy, -dx; ang = math.atan2(dy, dx)
        for row in range(2):
            t = -.25 * row
            while t < L:
                sl = rng.uniform(.42, .78); c = min(max(t + sl / 2, sl / 4), L - sl / 4)
                A[rng.choice(('stone', 'stone2'))].box((x0 + dx * c + nx * .07, y0 + dy * c + ny * .07, .13 + row * .25),
                    (sl - .05, .3, .22 + rng.uniform(-.02, .02)), (0, 0, ang + rng.uniform(-.05, .05)))
                t += sl
    A['stone'].box((0, 0, .25), (w - .1, d - .1, .5))
    A[plaster].box((0, 0, fh + h / 2), (w, d, h))
    prism(A, plaster, -w / 2, w / 2, -d / 2, d / 2, zt, zt + rh)
    for sx in (-1, 1):
        for sy in (-1, 1):
            A['timber'].box((sx * w / 2, sy * d / 2, fh + h / 2), (.24, .24, h + .05))
        A['timber'].box((sx * (w / 2 + .04), 0, zt + rh / 2 - .1), (.14, .14, rh - .2))
        for zz in (fh + .1, zt - .3):
            A['timber'].box((sx * (w / 2 + .03), 0, zz), (.13, d, .18))
    for sy in (-1, 1):
        for zz in (fh + .1, fh + 1.0, zt - .3):
            A['timber'].box((0, sy * (d / 2 + .03), zz), (w, .13, .18))
    # front: door, windows, braces
    A['door'].box((0, -d / 2 - .03, fh + 1.0), (1.05, .1, 2.0))
    for gx in (-.26, 0, .26): A['timber'].box((gx, -d / 2 - .085, fh + 1.0), (.03, .02, 1.95))
    for sx in (-1, 1): A['timber'].box((sx * .62, -d / 2 - .06, fh + 1.05), (.18, .15, 2.15))
    A['timber'].box((0, -d / 2 - .06, fh + 2.15), (1.5, .16, .2))
    A['iron'].cyl((.35, -d / 2 - .1, fh + 1.0), .04, .04, .05, 8, (math.pi / 2, 0, 0))
    A['stone2'].box((0, -d / 2 - .45, .12), (1.5, .7, .24))
    for wx in (-w / 4 - .3, w / 4 + .3):
        window(A, wx, -d / 2 - .02, fh + 1.65, (0, -1))
        for sgn in (-1, 1):
            A['timber'].box((wx, -d / 2 - .06, fh + .55), (1.25, .1, .1), (0, sgn * math.atan2(.85, 1.15), 0))
    for sx in (-1, 1):
        window(A, sx * (w / 2 + .02), 0, fh + 1.65, (sx, 0), w=.7, shutters=False)
        window(A, sx * (w / 2 + .02), 0, zt + .7, (sx, 0), w=.55, h=.6, shutters=False)
    window(A, 0, d / 2 + .02, fh + 1.65, (0, 1))
    gable_roof(A, zt, w, d, rh, .38, .5, roof, rng)
    cx = w / 2 - 1.2
    A['stone'].box((cx, d / 4, zt + (rh + .8) / 2), (.7, .7, rh + .8)); A['stone2'].box((cx, d / 4, zt + rh + .85), (.85, .85, .14))
    A['dark'].box((cx, d / 4, zt + rh + .9), (.4, .4, .05))
    if sign:
        A['iron'].box((-w / 2 - .45, -d / 2 - .05, zt - .45), (.9, .05, .05))
        A['wood'].box((-w / 2 - .6, -d / 2 - .05, zt - 1.0), (.75, .06, .55))
        A['gold'].cyl((-w / 2 - .6, -d / 2 - .1, zt - 1.0), .16, .16, .04, 16, (math.pi / 2, 0, 0))
        for sx in (-.85, -.35): A['iron'].box((-w / 2 + sx, -d / 2 - .05, zt - .6), (.015, .015, .32))
    return A

def tower(name, r=2.0, H=8.6, seed=3):
    A = Asset(name); rng = random.Random(seed)
    A['stone'].lathe([(r - .06, 0), (r - .06, H)], 32)
    z = 0; row = 0
    while z < H:
        n = round(2 * math.pi * r / .78)
        for i in range(n):
            th = 2 * math.pi * (i + (.5 if row % 2 else 0)) / n; rr = r + rng.uniform(-.02, .03)
            A[rng.choice(('stone', 'stone2'))].box((rr * math.cos(th), rr * math.sin(th), z + .2),
                (2 * math.pi * r / n - .05, .3, .38 + rng.uniform(-.02, .02)), (0, 0, th + math.pi / 2 + rng.uniform(-.03, .03)))
        z += .42; row += 1
    # corbels + parapet
    for i in range(22):
        th = 2 * math.pi * i / 22
        A['stone2'].box(((r + .2) * math.cos(th), (r + .2) * math.sin(th), H - .15), (.25, .35, .45), (0, 0, th + math.pi / 2))
    A['stone'].lathe([(r + .45, H + .05), (r + .45, H + .35), (0, H + .35)], 32)
    # door
    fy = -r - .08
    A['door'].box((0, fy, 1.05), (1.0, .12, 2.1)); A['door'].cyl((0, fy, 2.1), .5, .5, .12, 16, (math.pi / 2, 0, 0))
    for i in range(9):
        th = math.pi * i / 8; A['stone2'].box((.68 * math.cos(th), fy - .04, 2.1 + .68 * math.sin(th)), (.3, .2, .24), (0, th - math.pi / 2, 0))
    for sx in (-1, 1): A['stone2'].box((sx * .68, fy - .04, 1.05), (.26, .2, 2.1))
    for zz, th in ((3.6, -math.pi / 2), (5.8, -math.pi / 2 + .9), (5.8, -math.pi / 2 - .9), (7.3, -math.pi / 2)):
        x, y = (r + .02) * math.cos(th), (r + .02) * math.sin(th)
        window(A, x, y, zz, (math.cos(th), math.sin(th)), w=.45, h=.85, shutters=False)
    # conical roof with tiles
    R, Hr, z0 = r + .7, 4.4, H + .3; S = math.hypot(R, Hr)
    A['roofdark'].lathe([(R - .05, z0), (.01, z0 + Hr)], 32)
    s = 0; row = 0
    while s < S - .25:
        sc = s + .25; rad = R * (1 - sc / S); zz = z0 + Hr * sc / S
        n = max(6, round(2 * math.pi * rad / .4))
        for i in range(n):
            th = 2 * math.pi * (i + (.5 if row % 2 else 0)) / n
            t = (-math.sin(th), math.cos(th), 0); v = (-math.cos(th) * R, -math.sin(th) * R, Hr * 1.25)
            nrm = Vector((math.cos(th) * Hr, math.sin(th) * Hr, R)).normalized() * .03
            A[rng.choice(('slate', 'slate2'))].boxm(frame(Vector((rad * math.cos(th), rad * math.sin(th), zz)) + nrm, t, v,
                                                         (2 * math.pi * rad / n * .96, .5, .045)))
        s += .3; row += 1
    A['gold'].lathe([(.16, z0 + Hr - .3), (.2, z0 + Hr), (.06, z0 + Hr + .2), (.03, z0 + Hr + 1.3)], 12)
    A['gold'].sphere((0, 0, z0 + Hr + .55), .14)
    # flag
    A['iron'].cyl((0, 0, z0 + Hr + 1.6), .03, .03, 1.2, 8)
    vs, fs = [], []; cols, rows = 10, 4
    for i in range(cols + 1):
        for j in range(rows + 1):
            u = i / cols; vs.append((u * 1.3, .12 * math.sin(u * 5) * u, z0 + Hr + 2.1 - j * .16 - u * .1))
    for i in range(cols):
        for j in range(rows):
            a = i * (rows + 1) + j; fs.append((a, a + 1, a + rows + 2, a + rows + 1))
    A['banner'].poly(vs, fs)
    return A

def well(name, seed=4):
    A = Asset(name); rng = random.Random(seed)
    for row in range(3):
        n = 12
        for i in range(n):
            th = 2 * math.pi * (i + row * .5) / n
            A[rng.choice(('stone', 'stone2'))].box((.95 * math.cos(th), .95 * math.sin(th), .15 + row * .27), (.5, .36, .25), (0, 0, th + math.pi / 2 + rng.uniform(-.05, .05)))
    A['stone'].lathe([(.78, 0), (.78, .82)], 20)
    A['water'].cyl((0, 0, .55), .78, .78, .04, 24)
    for sx in (-1, 1):
        A['timber'].box((sx * 1.05, 0, 1.15), (.16, .16, 2.3))
    A['wood'].cyl((0, 0, 1.9), .07, .07, 2.3, 10, (0, math.pi / 2, 0))
    A['iron'].box((1.25, 0, 1.75), (.04, .04, .35)); A['iron'].box((1.25, .1, 1.6), (.04, .25, .04))
    A['leather'].cyl((0, 0, 1.55), .015, .015, .7, 6)
    A['wood'].lathe([(.14, 1.0), (.18, 1.25), (.18, 1.27)], 14); A['iron'].lathe([(.185, 1.08), (.185, 1.12)], 14)
    gable_roof(A, 2.25, 1.9, 1.4, .8, .25, .35, ('slate', 'slate2'), rng, .35)
    return A

def crate(A, loc, s=.7, rz=0):
    x, y, z = loc; m = M((x, y, z + s / 2), (0, 0, rz))
    A['wood'].boxm(m @ Matrix.Diagonal((s * .96, s * .96, s * .96, 1)))
    e = .07; h = s / 2
    for a in (-1, 1):
        for b in (-1, 1):
            A['timber'].boxm(m @ M((a * h, b * h, 0), (0, 0, 0), (e, e, s)))
            A['timber'].boxm(m @ M((a * h, 0, b * h), (0, 0, 0), (e, s, e)))
            A['timber'].boxm(m @ M((0, a * h, b * h), (0, 0, 0), (s, e, e)))
    A['timber'].boxm(m @ M((0, -h, 0), (0, math.pi / 4, 0), (s * 1.25, e * .8, e)))

def barrel(A, loc, h=.95, r=.36):
    m = M(loc); prof = [(r * .85, 0)] + [(r * (.85 + .15 * math.sin(math.pi * k / 8)), h * k / 8) for k in range(1, 8)] + [(r * .85, h)]
    A['wood'].lathe(prof, 18, m)
    for zz in (.12, .3, h - .3, h - .12):
        rr = r * (.85 + .15 * math.sin(math.pi * zz / h)) + .012
        A['iron'].lathe([(rr, zz - .03), (rr, zz + .03)], 18, m)
    A['dark'].lathe([(r * .8, h + .005), (0, h + .005)], 18, m)

def sack(A, loc, seed):
    A['burlap'].blob((loc[0], loc[1], loc[2] + .28), .3, .12, 1.5, seed, (1, .85, 1.1), 2)
    A['leather'].cyl((loc[0], loc[1], loc[2] + .62), .06, .08, .1, 8)

def cart(name, seed=5):
    A = Asset(name); rng = random.Random(seed); zb = .82
    for i in range(5): A['wood'].box((-.48 + i * .24, 0, zb), (.22, 2.3, .06))
    for sx in (-1, 1):
        A['timber'].box((sx * .45, 0, zb - .1), (.12, 2.4, .14))
        A['wood'].box((sx * .62, 0, zb + .22), (.05, 2.3, .38))
        for py in (-1.05, 0, 1.05): A['timber'].box((sx * .62, py, zb + .2), (.08, .08, .5))
    for sy in (-1, 1): A['wood'].box((0, sy * 1.15, zb + .22), (1.24, .05, .38))
    A['iron'].cyl((0, -.2, .55), .05, .05, 1.7, 10, (0, math.pi / 2, 0))
    for sx in (-1, 1):
        cx = sx * .8; cz = .55; R = .55
        A['timber'].cyl((cx, -.2, cz), .12, .12, .16, 12, (0, math.pi / 2, 0))
        for k in range(8):
            a = 2 * math.pi * k / 8; A['wood'].box((cx, -.2 + math.sin(a) * R / 2, cz + math.cos(a) * R / 2), (.05, .06, R), (-a, 0, 0))
        for k in range(14):
            a = 2 * math.pi * k / 14; A['timber'].box((cx, -.2 + math.sin(a) * R, cz + math.cos(a) * R), (.1, 2 * math.pi * R / 14 + .02, .09), (-a, 0, 0))
        A['iron'].lathe([(R + .05, -.04), (R + .05, .04)], 28, M((cx, -.2, cz), (0, math.pi / 2, 0)))
        A['timber'].box((sx * .45, -1.9, .55), (.08, 1.7, .08), (-.32, 0, 0))
    crate(A, (-.2, .55, zb + .03), .62, .2); barrel(A, (.25, -.4, zb + .03), .7, .27); sack(A, (-.25, -.55, zb), 2); sack(A, (.25, .55, zb + .1), 3)
    return A

def props(name, seed=6):
    A = Asset(name); rng = random.Random(seed)
    barrel(A, (0, 0, 0)); barrel(A, (.75, .2, 0)); barrel(A, (.35, .85, 0))
    crate(A, (-1.0, .2, 0), .75, .3); crate(A, (-1.0, .2, .75), .6, -.2); crate(A, (-1.7, .6, 0), .65, .1)
    sack(A, (.9, -.55, 0), 7); sack(A, (1.35, -.2, 0), 8)
    return A

def lamp(name):
    A = Asset(name)
    A['stone'].box((0, 0, .15), (.5, .5, .3))
    A['iron'].lathe([(.07, .3), (.06, 2.6), (.09, 2.7), (.05, 2.75)], 10)
    A['iron'].box((.3, 0, 2.6), (.6, .04, .05)); A['iron'].box((.55, 0, 2.48), (.03, .03, .2))
    A['glow'].box((.55, 0, 2.18), (.22, .22, .3))
    for sx in (-1, 1):
        for sy in (-1, 1): A['iron'].box((.55 + sx * .11, sy * .11, 2.18), (.03, .03, .34))
    A['iron'].cyl((.55, 0, 2.4), .19, .02, .14, 4, (0, 0, math.pi / 4)); A['iron'].box((.55, 0, 2.02), (.26, .26, .04))
    return A

def oak(name, seed=7, leaf=('leaf', 'leaf2'), H=2.6, spread=1.0):
    A = Asset(name); rng = random.Random(seed)
    prof = [(.5, 0), (.36, .25), (.3, .8), (.26, H * .7), (.22, H)]
    A['bark'].lathe(prof, 12)
    for k in range(4):
        a = rng.uniform(0, 6.28); tilt = rng.uniform(.6, 1.0)
        A['bark'].cyl((math.cos(a) * .45, math.sin(a) * .45, H * .8 + .35), .13, .06, 1.3, 8, (0, tilt, a))
    for k in range(7):
        a = 2 * math.pi * k / 7 + rng.uniform(-.3, .3); rr = rng.uniform(.6, 1.4) * spread if k else 0
        A[rng.choice(leaf)].blob((math.cos(a) * rr, math.sin(a) * rr, H + .9 + rng.uniform(-.2, .9)), rng.uniform(1.0, 1.5) * spread, .22, 2.2, seed * 10 + k, (1, 1, .8), 4)
    return A

def pine(name, seed=8, H=1.0):
    A = Asset(name); rng = random.Random(seed)
    A['bark'].lathe([(.3, 0), (.2, .6), (.12, 5.5 * H)], 10)
    for k, (R, z0) in enumerate(((1.9, .8), (1.55, 2.0), (1.15, 3.1), (.75, 4.1))):
        t = bmesh.new()
        prof = [(.05, z0 * H), (R, (z0 + .25) * H), (R * .7, (z0 + .45) * H), (.02, (z0 + 1.8) * H)]
        seg = 18; rings = []
        for rr, zz in prof:
            rings.append([t.verts.new((rr * math.cos(2 * math.pi * i / seg) * (1 + (.18 * math.sin(i * 2.7 + k) if rr > .3 else 0)),
                                       rr * math.sin(2 * math.pi * i / seg) * (1 + (.18 * math.sin(i * 2.7 + k) if rr > .3 else 0)),
                                       zz - (.12 if (rr > .3 and i % 2) else 0))) for i in range(seg)])
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % seg; t.faces.new((a[i], a[j], b[j], b[i]))
        t.faces.new(list(reversed(rings[0])))
        me = bpy.data.meshes.new('t'); t.to_mesh(me); t.free(); A['pine'].bm.from_mesh(me); bpy.data.meshes.remove(me)
    return A

def rock(name, seed=9, s=1.0):
    A = Asset(name)
    A[('stone', 'stone2')[seed % 2]].blob((0, 0, .25 * s), .7 * s, .45, 1.1, seed, (1.2, 1, .65), 2, (0, 0, seed))
    A['stone'].blob((.75 * s, .3 * s, .12 * s), .35 * s, .45, 1.1, seed + 1, (1.1, 1, .7), 2)
    return A

def bush(name, seed=10):
    A = Asset(name); rng = random.Random(seed)
    for k in range(4):
        A[rng.choice(('leaf', 'leaf2'))].blob((rng.uniform(-.5, .5), rng.uniform(-.4, .4), .35), rng.uniform(.4, .6), .3, 1.6, seed * 5 + k, (1, 1, .8), 2)
    return A

def fence(name, pts, seed=11):
    A = Asset(name); rng = random.Random(seed); posts = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        L = math.hypot(x1 - x0, y1 - y0); n = max(1, round(L / 1.5))
        for k in range(n): posts.append((x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n))
    posts.append(pts[-1])
    for (x, y) in posts:
        A['timber'].box((x, y, .55), (.13, .13, 1.1), (rng.uniform(-.04, .04), rng.uniform(-.04, .04), 0))
        A['timber'].cyl((x, y, 1.18), .1, 0, .18, 4, (0, 0, math.pi / 4))
    for (x0, y0), (x1, y1) in zip(posts, posts[1:]):
        L = math.hypot(x1 - x0, y1 - y0); a = math.atan2(y1 - y0, x1 - x0)
        for zz in (.45, .85): A['wood'].box(((x0 + x1) / 2, (y0 + y1) / 2, zz + rng.uniform(-.03, .03)), (L + .1, .06, .11), (rng.uniform(-.03, .03), 0, a))
    return A

def knight(name):
    A = Asset(name)
    for sx in (-1, 1):
        m = M((sx * .12, 0, 0))
        A['leather'].lathe([(.1, 0), (.11, .12), (.09, .22)], 12, m); A['leather'].box((sx * .12, -.06, .05), (.18, .18, .1))
        A['steel'].lathe([(.09, .2), (.1, .45), (.09, .5), (.11, .75)], 12, m)
    A['steel'].lathe([(.2, .72), (.26, .95), (.28, 1.2), (.3, 1.38), (.18, 1.5), (.08, 1.52)], 18)
    A['tabard'].box((0, -.2, .85), (.32, .04, .55)); A['gold'].box((0, -.225, .95), (.06, .02, .22)); A['gold'].box((0, -.225, 1.0), (.18, .02, .05))
    A['leather'].lathe([(.27, .9), (.275, .98)], 18); A['gold'].box((0, -.27, .94), (.08, .03, .07))
    A['steel'].sphere((0, 0, 1.7), .18, (1, 1.05, 1.08))
    A['dark'].box((0, -.165, 1.7), (.2, .04, .035)); A['dark'].box((0, -.17, 1.62), (.03, .04, .1))
    A['red'].blob((0, .02, 1.92), .12, .2, 2, 3, (.4, 1.4, .8), 2)
    for sx in (-1, 1):
        A['steel'].sphere((sx * .3, 0, 1.4), .14, (1.1, 1, .8))
        A['steel'].cyl((sx * .33, 0, 1.12), .08, .07, .5, 10, (0, sx * .12, 0))
        A['leather'].sphere((sx * .36, -.02, .85), .075)
    # sword (right hand)
    A['steel'].box((.38, -.45, .78), (.07, .015, .95), (math.pi / 2 - .3, 0, 0))
    A['gold'].box((.38, -.06, .87), (.24, .05, .05), (-.3, 0, 0)); A['leather'].cyl((.38, .02, .9), .025, .025, .14, 8, (math.pi / 2 - .3, 0, 0))
    A['gold'].sphere((.38, .1, .93), .04)
    # kite shield (left)
    out = [(0, .42), (.24, .34), (.26, .05), (0, -.42), (-.26, .05), (-.24, .34)]
    sm = M((-.44, -.06, 1.0), (math.pi / 2, 0, -.25))
    fr = [sm @ Vector((x, y, -.03)) for x, y in out]; bk = [sm @ Vector((x, y, .03)) for x, y in out]
    n = len(out); A['tabard'].poly(fr + bk, [list(range(n))[::-1], list(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
    A['gold'].sphere(tuple(sm @ Vector((0, .06, -.05))), .06)
    for (x0, y0), (x1, y1) in zip(out, out[1:] + out[:1]):
        L = math.hypot(x1 - x0, y1 - y0); a = math.atan2(y1 - y0, x1 - x0)
        A['steel'].boxm(sm @ M(((x0 + x1) / 2, (y0 + y1) / 2, -.02), (0, 0, a), (L + .03, .04, .08)))
    return A

def ground():
    A = Asset('ground'); rng = random.Random(12)
    A['grass'].box((0, 0, -.05), (90, 90, .1))
    # cobbled plaza
    r = 1.5
    while r < 4.6:
        n = round(2 * math.pi * r / .34)
        for i in range(n):
            th = 2 * math.pi * i / n + rng.uniform(-.02, .02) + r
            A[rng.choice(('cobble', 'cobble2'))].box((r * math.cos(th), r * math.sin(th), .03), (.3, .26 + rng.uniform(-.03, .03), .09), (0, 0, th + rng.uniform(-.1, .1)))
        r += .3
    # dirt paths
    def path(pts, w):
        vs, fs = [], []
        for k, (x, y) in enumerate(pts):
            if k + 1 < len(pts): dx, dy = pts[k + 1][0] - x, pts[k + 1][1] - y
            L = math.hypot(dx, dy); nx, ny = -dy / L, dx / L; ww = w * (1 + .2 * math.sin(k * 1.7))
            vs += [(x + nx * ww, y + ny * ww, .012), (x - nx * ww, y - ny * ww, .012)]
            if k: fs.append((2 * k - 2, 2 * k - 1, 2 * k + 1, 2 * k))
        A['dirt'].poly(vs, fs)
    P1 = [(3 + k * 1.2, -3 - k * 1.25 + .6 * math.sin(k * .7)) for k in range(16)]
    P2 = [(-1 - k * .3 + .4 * math.sin(k), 3.5 + k * 1.1) for k in range(8)]
    P3 = [(-3.5 - k * 1.3, -1 + .5 * math.sin(k * .8)) for k in range(10)]
    for P in (P1, P2, P3): path(P, 1.25)
    blocked = [((0, 0), 5)] + [((x, y), 1.6) for P in (P1, P2, P3) for x, y in P] + [((-7, 3), 4.3), ((6.5, 6), 4.3), ((-3, 12), 3), ((3.5, -3.5), 2)]
    for k in range(900):
        x, y = rng.uniform(-30, 30), rng.uniform(-24, 30)
        if any(math.hypot(x - bx, y - by) < br for (bx, by), br in blocked): continue
        for b in range(5):
            a = rng.uniform(0, 6.28); h = rng.uniform(.18, .38)
            A['blade'].cyl((x + math.cos(a) * .08, y + math.sin(a) * .08, h / 2), .025, 0, h, 3, (rng.uniform(-.35, .35), rng.uniform(-.35, .35), a))
    return A.done()

def tent(name, seed=13, red=False):
    A = Asset(name); rng = random.Random(seed); L, W, Hh = 3.6, 3.0, 2.2
    a = math.atan2(Hh, W / 2); s = math.hypot(W / 2, Hh)
    cl = 'canvasred' if red else 'canvas'
    for side in (1, -1):
        A[cl].box((0, side * W / 4, Hh / 2), (L, s, .05), (-side * a, 0, 0))
    # back wall triangle and the front flaps
    A[cl].poly([(L / 2, -W / 2, 0), (L / 2, W / 2, 0), (L / 2, 0, Hh)], [(0, 1, 2)])
    A['dark'].poly([(-L / 2 - .01, -W / 2 + .5, 0), (-L / 2 - .01, W / 2 - .5, 0), (-L / 2 - .01, 0, Hh - .35)], [(0, 2, 1)])
    for sgn in (-1, 1): A[cl].box((-L / 2 - .15, sgn * .62, .85), (.05, .9, 1.7), (sgn * .35, 0, sgn * -.5))
    A['timber'].cyl((0, 0, Hh + .02), .06, .06, L + .5, 8, (0, math.pi / 2, 0))
    for sx in (-1, 1): A['timber'].box((sx * (L / 2 + .2), 0, Hh / 2), (.1, .1, Hh + .1))
    for sx in (-1, 1):
        for sy in (-1, 1): A['wood'].box((sx * L / 2, sy * (W / 2 + .35), .1), (.06, .06, .3), (sy * .4, 0, 0))
    if not red: A['canvasred'].box((0, 0, Hh + .06), (L + .1, .35, .04))
    return A

def campfire(name, seed=14):
    A = Asset(name); rng = random.Random(seed)
    for i in range(9):
        th = 2 * math.pi * i / 9; A['stone'].blob((.62 * math.cos(th), .62 * math.sin(th), .1), .16, .35, 1.2, seed + i, (1.2, 1, .8), 1)
    for k in range(4): A['bark'].cyl((0, 0, .18), .07, .07, 1.0, 8, (math.pi / 2 - .5, 0, k * math.pi / 4))
    A['fire'].lathe([(.32, .05), (.22, .35), (.1, .65), (0, .9)], 8)
    A['dark'].cyl((0, 0, .02), .5, .5, .03, 12)
    return A

def windmill(name, seed=15):
    A = Asset(name); rng = random.Random(seed)
    A['stone'].lathe([(2.3, 0), (2.15, 1.0), (1.75, 6.2), (1.7, 6.4)], 20)
    for k in range(18):
        th = 2 * math.pi * k / 18; z = .5 + (k % 6) * 1.0; r = 2.25 - z * .08
        A['stone2'].box((r * math.cos(th), r * math.sin(th), z), (.7, .2, .4), (0, 0, th + math.pi / 2))
    A['timber'].lathe([(1.95, 6.3), (1.95, 6.55)], 20)
    A['door'].box((0, -2.2, 1.0), (1.0, .2, 2.0)); A['door'].cyl((0, -2.2, 2.0), .5, .5, .2, 14, (math.pi / 2, 0, 0))
    window(A, 0, -1.95, 4.0, (0, -1), w=.55, h=.7, shutters=False)
    window(A, 1.9, 0, 3.0, (1, 0), w=.5, h=.6, shutters=False)
    R, Hr, z0 = 2.25, 2.6, 6.5; S = math.hypot(R, Hr)
    A['roofdark'].lathe([(R - .05, z0), (.01, z0 + Hr)], 24)
    s_ = 0; row = 0
    while s_ < S - .25:
        sc = s_ + .25; rad = R * (1 - sc / S); zz = z0 + Hr * sc / S; n = max(6, round(2 * math.pi * rad / .4))
        for i in range(n):
            th = 2 * math.pi * (i + (.5 if row % 2 else 0)) / n
            t = (-math.sin(th), math.cos(th), 0); v = (-math.cos(th) * R, -math.sin(th) * R, Hr * 1.25)
            nrm = Vector((math.cos(th) * Hr, math.sin(th) * Hr, R)).normalized() * .03
            A[rng.choice(('tile', 'tile2'))].boxm(frame(Vector((rad * math.cos(th), rad * math.sin(th), zz)) + nrm, t, v, (2 * math.pi * rad / n * .96, .5, .045)))
        s_ += .3; row += 1
    A['timber'].cyl((0, -1.9, 6.6), .22, .22, 1.2, 12, (math.pi / 2, 0, 0))
    return A

def windmill_blades(name):
    A = Asset(name)
    A['iron'].cyl((0, 0, 0), .28, .28, .3, 12, (math.pi / 2, 0, 0))
    for k in range(4):
        a = k * math.pi / 2; ca, sa = math.cos(a), math.sin(a)
        A['timber'].box((ca * 2.3, 0, sa * 2.3), (4.6, .14, .14), (0, -a, 0))
        A['canvas'].box((ca * 2.7 - sa * .45, .05, sa * 2.7 + ca * .45), (3.2, .03, .8), (0, -a, 0))
        for j in range(5):
            d = 1.2 + j * .65; A['timber'].box((ca * d - sa * .45, .08, sa * d + ca * .45), (.05, .05, .86), (0, -a, 0))
    return A

def stable(name, seed=16):
    A = Asset(name); rng = random.Random(seed); w, d, h = 5.2, 3.4, 2.6
    for x in (-w / 2, 0, w / 2):
        for y in (-d / 2, d / 2): A['timber'].box((x, y, (h if y > 0 else h - .5) / 2), (.2, .2, h if y > 0 else h - .5))
    for i in range(int(w / .26)): A['wood'].box((-w / 2 + .13 + i * .26, d / 2 - .05, (h - .2) / 2), (.24, .08, h - .2))
    for sx in (-1, 1):
        for i in range(int(d / .26)): A['wood'].box((sx * w / 2, -d / 2 + .13 + i * .26, .8), (.08, .24, 1.6))
    a = math.atan2(.5, d); L = math.hypot(d + .6, .6)
    A['roofdark'].box((0, 0, h - .2), (w + .6, L, .06), (a, 0, 0))
    y = -d / 2 - .3
    for r in range(int(L / .33)):
        q = -L / 2 + (r + .5) * .33; yy = q * math.cos(a); zz = h - .2 + q * math.sin(a) + .06
        for i in range(int((w + .6) / .42)):
            A[rng.choice(('slate', 'slate2'))].box((-(w + .6) / 2 + .21 + i * .42 + (.1 if r % 2 else 0), yy, zz + .02), (.4, .5, .045), (a + .06, 0, rng.uniform(-.02, .02)))
    for k, (x, yy, zz) in enumerate(((-1.6, .6, .35), (-1.0, .7, .35), (-1.3, .65, .95), (1.5, .8, .35))):
        A['hay'].box((x, yy, zz), (.9, .55, .55), (0, 0, rng.uniform(-.1, .1)))
    A['wood'].box((.6, -.4, .35), (1.4, .45, .1)); A['wood'].box((.6, -.4, .2), (1.4, .45, .3)); A['water'].box((.6, -.4, .36), (1.3, .35, .02))
    return A

def single_crate(name):
    A = Asset(name); crate(A, (0, 0, 0), .8, 0); A['gold'].box((0, -.42, .55), (.16, .03, .12)); return A

def plaza(name, seed=12, R=4.6):
    A = Asset(name); rng = random.Random(seed); r = 1.5
    while r < R:
        n = round(2 * math.pi * r / .34)
        for i in range(n):
            th = 2 * math.pi * i / n + rng.uniform(-.02, .02) + r
            A[rng.choice(('cobble', 'cobble2'))].box((r * math.cos(th), r * math.sin(th), .03), (.3, .26 + rng.uniform(-.03, .03), .09), (0, 0, th + rng.uniform(-.1, .1)))
        r += .3
    return A

def palisade(name, seed=21, L=6.0):
    A = Asset(name); rng = random.Random(seed); n = int(L / .32)
    for i in range(n):
        x = -L / 2 + (i + .5) * L / n; h = rng.uniform(2.2, 2.6); r = rng.uniform(.13, .17)
        A['bark'].cyl((x, 0, h / 2), r, r * .9, h, 7, (rng.uniform(-.04, .04), rng.uniform(-.04, .04), rng.uniform(0, 6)))
        A['bark'].cyl((x, 0, h + .18), r * .9, 0, .4, 7)
    for z in (.7, 1.7): A['timber'].box((0, .2, z), (L, .1, .14))
    return A

def ruin_wall(name, seed=22, L=5.0):
    A = Asset(name); rng = random.Random(seed); z = 0; row = 0
    while z < 3.2:
        x = -L / 2 + (rng.uniform(0, .3) if row % 2 else 0)
        top = 3.2 - abs(math.sin(row * 1.7)) * 0.4
        while x < L / 2:
            w = rng.uniform(.5, .9); cx = x + w / 2
            hmax = 3.2 * (1 - .55 * max(0, (cx + L / 2) / L - .35) ** 1.2)  # the wall crumbles away to one side
            if z < hmax and rng.random() > .06:
                A[rng.choice(('ruinstone', 'stone2'))].box((cx, rng.uniform(-.03, .03), z + .2), (w - .04, .55, .38), (0, 0, rng.uniform(-.04, .04)))
            x += w
        z += .4; row += 1
    for k in range(7):
        A['ruinstone'].blob((rng.uniform(-L / 2, L / 2), rng.uniform(-1.2, 1.2), .15), rng.uniform(.18, .35), .4, 1.2, seed + k, (1.2, 1, .7), 1)
    A['moss'].blob((L / 2 - 1.2, 0, 1.1), .5, .4, 1.5, 3, (1.8, .7, .9), 2)
    window(A, -.9, -.29, 1.7, (0, -1), w=.6, h=.9, shutters=False) if False else None
    A['dark'].box((-1.0, -.29, 1.6), (.6, .02, 1.0))
    return A

def ruin_pillar(name, seed=23):
    A = Asset(name); rng = random.Random(seed); h = rng.uniform(2.6, 3.4)
    A['ruinstone'].box((0, 0, .2), (1.1, 1.1, .4)); A['ruinstone'].lathe([(.42, .4), (.38, h * .5), (.4, h)], 12)
    for k in range(8): A['stone2'].box((.41 * math.cos(k * .8), .41 * math.sin(k * .8), .4 + k * h / 9), (.08, .08, .3), (0, 0, k * .8))
    A['ruinstone'].box((.6, .3, .2), (.7, .45, .4), (.2, .1, .5))
    A['moss'].blob((0, 0, h * .3), .35, .4, 1.5, seed, (1.4, 1.4, .6), 2)
    return A

def giant_mushroom(name, seed=24, s=1.0):
    A = Asset(name); rng = random.Random(seed)
    for k, (x, y, h, r) in enumerate(((0, 0, 3.0, 1.6), (1.4, .7, 1.6, .9), (-1.1, .9, 1.1, .6))):
        h *= s; r *= s
        A['mushstem'].lathe([(r * .35, 0), (r * .25, h * .5), (r * .22, h)], 12, M((x, y, 0)))
        A['mushcap'].lathe([(r * .2, h - .1), (r, h + .05), (r * .9, h + r * .35), (r * .5, h + r * .6), (0, h + r * .68)], 18, M((x, y, 0)))
        for j in range(7):
            a = rng.uniform(0, 6.28); rr = rng.uniform(.3, .75) * r
            A['mushspot'].sphere((x + math.cos(a) * rr, y + math.sin(a) * rr, h + r * (.62 - .45 * (rr / r) ** 2)), r * .09, (1, 1, .45), 8)
    return A

def crystal(name, seed=25):
    A = Asset(name); rng = random.Random(seed)
    for k in range(7):
        h = rng.uniform(1.2, 3.2); r = rng.uniform(.18, .38); a = rng.uniform(0, 6.28); d = rng.uniform(0, .7) if k else 0
        tilt = (rng.uniform(-.45, .45), rng.uniform(-.45, .45), 0)
        mt = M((math.cos(a) * d, math.sin(a) * d, 0), tilt)
        A[rng.choice(('crystal', 'crystal2'))].lathe([(r * .8, 0), (r, h * .7), (0, h)], 6, mt)
    A['dark'].blob((0, 0, .05), .9, .3, 1.2, seed, (1.2, 1.2, .25), 1)
    return A

def cave_entrance(name, seed=31):
    A = Asset(name); rng = random.Random(seed)
    for k in range(13):  # a ring of boulders forming an arch
        a = math.pi * k / 12; x = math.cos(a) * 2.2; z = math.sin(a) * 2.6
        A[rng.choice(('cave', 'stone'))].blob((x, 0, z + .2), .8 + rng.uniform(0, .35), .35, 1.1, seed + k, (1.1, 1.3, 1), 2)
    for k in range(8): A['cave'].blob((rng.uniform(-3.5, 3.5), rng.uniform(.6, 1.8), rng.uniform(.2, 1.6)), rng.uniform(.6, 1.1), .4, 1.1, seed + 40 + k, (1.2, 1.2, 1), 2)
    A['void'].poly([(-1.6, -.25, 0), (1.6, -.25, 0), (1.5, -.25, 1.8), (.9, -.25, 2.6), (0, -.25, 2.85), (-.9, -.25, 2.6), (-1.5, -.25, 1.8)], [(0, 1, 2, 3, 4, 5, 6)])
    A['void'].box((0, .6, 1.2), (3.0, 1.4, 2.6))
    for sx in (-1, 1):
        A['timber'].cyl((sx * 2.0, -.9, .8), .06, .06, 1.6, 8); A['iron'].lathe([(.08, 1.55), (.16, 1.7), (.17, 1.8)], 8, M((sx * 2.0, -.9, 0)))
        A['fire'].lathe([(.13, 1.72), (.09, 1.95), (0, 2.2)], 8, M((sx * 2.0, -.9, 0)))
    return A

def dungeon_exit(name, seed=32):
    A = Asset(name); rng = random.Random(seed)
    for sx in (-1, 1): A['ruinstone'].box((sx * 1.25, 0, 1.5), (.55, .6, 3.0))
    A['ruinstone'].box((0, 0, 3.15), (3.2, .7, .5)); A['ruinstone'].box((0, 0, 3.5), (2.2, .6, .3))
    A['portal'].box((0, 0, 1.45), (1.95, .06, 2.9))
    for k in range(5): A['stone'].box((rng.uniform(-1.6, 1.6), rng.uniform(-.8, .8), .08), (.4, .3, .16), (0, 0, rng.uniform(0, 3)))
    return A

def torch(name):
    A = Asset(name)
    A['timber'].cyl((0, 0, .9), .07, .09, 1.8, 8); A['iron'].lathe([(.09, 1.75), (.2, 1.92), (.22, 2.02)], 10)
    A['fire'].lathe([(.18, 1.95), (.12, 2.25), (0, 2.6)], 8)
    A['stone'].blob((0, 0, .08), .28, .3, 1.2, 5, (1.2, 1.2, .5), 1)
    return A

def web(name, seed=33):
    A = Asset(name); R = 1.6
    for k in range(8):  # spokes
        a = 2 * math.pi * k / 8; A['webmat'].box((math.cos(a) * R / 2, 0, 1.6 + math.sin(a) * R / 2), (R, .015, .015), (0, -a, 0))
    for r in (.4, .8, 1.2, 1.55):
        for k in range(8):
            a0, a1 = 2 * math.pi * k / 8, 2 * math.pi * (k + 1) / 8; x0, z0, x1, z1 = math.cos(a0) * r, math.sin(a0) * r, math.cos(a1) * r, math.sin(a1) * r
            A['webmat'].box(((x0 + x1) / 2, 0, 1.6 + (z0 + z1) / 2), (math.hypot(x1 - x0, z1 - z0), .012, .012), (0, -math.atan2(z1 - z0, x1 - x0), 0))
    return A

def cocoon(name, seed=34):
    A = Asset(name)
    A['webmat'].blob((0, 0, .7), .45, .25, 1.6, seed, (.8, .8, 1.6), 2)
    A['webmat'].cyl((0, 0, 1.6), .015, .015, 1.2, 4)
    return A

def build_assets():
    cave_entrance('cave_entrance').done(); dungeon_exit('dungeon_exit').done(); torch('torch').done(); web('web').done(); cocoon('cocoon').done()
    palisade('palisade').done(); ruin_wall('ruin_wall').done(); ruin_pillar('ruin_pillar').done(); giant_mushroom('giant_mushroom').done(); crystal('crystal_cluster').done()
    plaza('plaza').done()
    house('house_blue', seed=1).done(); house('house_inn', w=7.0, d=5.0, roof=('tile', 'tile2'), plaster='plaster2', seed=2, sign=True).done()
    house('house_green', w=5.6, d=4.4, roof=('slate', 'slate2'), plaster='plaster2', seed=9).done()
    tower('mage_tower').done(); well('well').done(); cart('cart').done(); props('props').done()
    lamp('lamp').done(); oak('oak_big', 17, H=3.0, spread=1.2).done(); rock('rock_big', 10, 1.4).done()
    tent('tent', 13).done(); tent('tent_red', 23, True).done(); campfire('campfire').done()
    windmill('windmill').done(); windmill_blades('windmill_blades').done(); stable('stable').done(); single_crate('crate').done()
    fence('fence', [(-3, 0), (3, 0)]).done()

def build_scene():
    ground()
    house('house_blue', seed=1).done((-7, 3), .15)
    house('house_inn', w=7.0, d=5.0, roof=('tile', 'tile2'), plaster='plaster2', seed=2, sign=True).done((6.5, 6.2), -.35)
    tower('mage_tower').done((-3, 12.5), 0)
    well('well').done((0, 0), .4)
    cart('cart').done((3.6, -3.4), -.9)
    props('props').done((-4.1, -.6), .2)
    lamp('lamp1').done((2.2, 2.8), .8); lamp('lamp2').done((-2.6, -3.6), 2.4)
    oak('oak1', 7).done((-14, 6)); oak('oak2', 17, H=3.0, spread=1.2).done((12, 13)); oak('oak3', 27).done((13, -1))
    oak('autumn', 37, ('autumn', 'autumn'), spread=1.1).done((16, -8))
    pine('pine1', 8).done((-12, 14)); pine('pine2', 18, 1.2).done((-17, -2)); pine('pine5', 48, 1.0).done((-15, -9)); oak('oak4', 47, spread=.9).done((-6, -11)); pine('pine3', 28, .9).done((-9, 19)); pine('pine4', 38, 1.1).done((4, 19))
    rock('rock1', 9).done((-9, -6)); rock('rock2', 10, 1.4).done((15, 6)); rock('rock3', 11, .8).done((-1, -8))
    bush('bush1', 10).done((-4, 6.5)); bush('bush2', 20).done((10.5, 2)); bush('bush3', 30).done((-11, 0))
    fence('fence', [(7, -6), (11, -4.5), (15, -5), (18, -8)]).done()
    knight('knight').done((1.6, -2.0), -.5)

def setup_render(samples=int(os.environ.get("SAMPLES", 96))):
    SC.render.engine = 'CYCLES'; SC.cycles.device = 'CPU'; SC.cycles.samples = samples
    SC.cycles.use_denoising = True
    try: SC.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception: pass
    SC.cycles.max_bounces = 6
    w = bpy.data.worlds.new('w'); SC.world = w
    try: w.use_nodes = True
    except Exception: pass
    nt = w.node_tree; bg = nt.nodes['Background']; bg.inputs['Strength'].default_value = .9
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
    ramp.color_ramp.elements[0].position = .5; ramp.color_ramp.elements[0].color = (*C('#dfe7ee'), 1)
    ramp.color_ramp.elements[1].position = .62; ramp.color_ramp.elements[1].color = (*C('#6f9bd0'), 1)
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.2; sun.angle = .12; sun.color = C('#fff1dc')
    so = bpy.data.objects.new('sun', sun); SC.collection.objects.link(so); so.rotation_euler = (math.radians(48), 0, math.radians(35))
    cam = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cam); SC.collection.objects.link(co); SC.camera = co
    SC.view_settings.view_transform = 'AgX'
    try: SC.view_settings.look = 'AgX - Medium High Contrast'
    except Exception as e: print('look', e)
    return co

def aim(co, loc, target):
    co.location = loc; co.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

def render(path, w, h):
    SC.render.resolution_x, SC.render.resolution_y = w, h; SC.render.resolution_percentage = 100
    SC.render.filepath = path; SC.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True); print('wrote', path, flush=True)

build_assets() if MODE == 'assets' else build_scene()
if MODE in ('export', 'assets'):
    for o in SC.objects:
        for md in list(o.modifiers):
            if md.type == 'BEVEL':
                if MODE == 'assets': o.modifiers.remove(md)
                else: md.segments = 1
    bpy.ops.export_scene.gltf(filepath=OUT + ('/assets.glb' if MODE == 'assets' else '/village.glb'), export_format='GLB', export_apply=True, export_yup=True,
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7)
    tris = 0
    dg = bpy.context.evaluated_depsgraph_get()
    for o in SC.objects:
        if o.type == 'MESH':
            me = o.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); tris += len(me.loop_triangles); o.evaluated_get(dg).to_mesh_clear()
    print('TRIS', tris); sys.exit(0)
co = setup_render()
if MODE in ('all', 'hero'):
    co.data.type = 'PERSP'; co.data.lens = 30
    aim(co, (15, -21, 9.5), (0, 2.5, 2.0)); render(OUT + '/hero.png', 1600, 1000)
if MODE in ('all', 'game'):
    co.data.type = 'ORTHO'; co.data.ortho_scale = 24
    d = Vector((0, -math.sin(math.radians(42)), math.cos(math.radians(42)))) * 40
    aim(co, Vector((0, 2, 0)) + d, (0, 2, 0)); render(OUT + '/game.png', 900, 1600)
if MODE in ('all', 'sprites'):
    SC.render.film_transparent = True; SC.cycles.samples = 64
    SC.render.image_settings.color_mode = 'RGBA'
    keep = ['house_blue', 'house_inn', 'mage_tower', 'well', 'cart', 'props', 'lamp1', 'oak2', 'autumn', 'pine1', 'rock2', 'knight']
    for a in Asset.all:
        if a.name not in keep: continue
        for b in Asset.all:
            for o in [b.e] + list(b.e.children): o.hide_render = b is not a
        a.e.location = (0, 0, 0); a.e.rotation_euler.z = 0
        bpy.context.view_layer.update()
        pts = [o.matrix_world @ Vector(c) for o in a.e.children for c in o.bound_box]
        lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        ctr = (lo + hi) / 2; size = max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z)
        co.data.type = 'ORTHO'; co.data.ortho_scale = (hi - lo).length * .92
        d = Vector((math.sin(math.radians(30)), -math.cos(math.radians(30)), 0)) * math.cos(math.radians(35)) + Vector((0, 0, math.sin(math.radians(35))))
        aim(co, ctr + d * 40, ctr); render(OUT + f'/sprite_{a.name}.png', 512, 512)
