"""태양계 모델. skins/의 그림(상호작용 화면의 셰이더를 구운 것)과 system.json(궤도 계산의 결과)을 읽어 .blend, .glb, .usdz를 만든다.

    python solar_system.py            # bpy 4.5, numpy

1 단위 = 1m, 지구의 반지름 = 5cm. 크기와 거리는 상호작용 화면의 '보기 좋게'와 같은 배치다.
지구보다 큰 천체는 지구 반지름과의 비율의 제곱근(태양은 거기서 다시 절반), 작은 천체는 0.85제곱, 태양까지의 거리는 AU의 0.56제곱에 비례한다.
위성은 서로, 또 고리와 이웃 행성의 위성에 닿지 않게 안쪽부터 틈을 두고 쌓았다. 규칙은 web/src/bodies.js에 있다.
"""
import json, math, os, sys
import bpy, numpy as np
from mathutils import Matrix, Vector
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기

HERE = os.path.dirname(os.path.abspath(__file__)); SKIN = os.path.join(HERE, 'skins'); OUT = os.environ.get('OUT', HERE); E = .05
data = json.load(open(os.path.join(SKIN, 'system.json'), encoding='utf8')); B = {b['n']: b for b in data['bodies']}
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; scene.unit_settings.system = 'METRIC'
rng = np.random.default_rng(4); spread = lambda au: data['scale'] * au ** data['power'] * E   # 태양과의 거리


def group(name, parent=None):
    c = bpy.data.collections.new(name); (parent or scene.collection).children.link(c); return c


def image(name, raw=False):
    im = bpy.data.images.load(os.path.join(SKIN, name)); im.name = name; im.pack()
    for x in ('//' + '_' * 900, '//' + name):   # 만든 컴퓨터의 경로가 파일에 남지 않게 덮어쓴다
        im.filepath_raw = x; im.packed_files[0].filepath = x
    if raw: im.colorspace_settings.name = 'Non-Color'
    return im


def material(name, color=None, tex=None, normal=None, emit=0, rough=.9, alpha=False, line=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; p = t.nodes['Principled BSDF']; p.inputs['Roughness'].default_value = rough; p.inputs['Specular IOR Level'].default_value = .2
    if tex:
        n = t.nodes.new('ShaderNodeTexImage'); n.image = image(tex); n.location = (-500, 200); t.links.new(n.outputs[0], p.inputs['Base Color'])
        if emit: t.links.new(n.outputs[0], p.inputs['Emission Color'])
        if alpha: t.links.new(n.outputs[1], p.inputs['Alpha']); m.use_backface_culling = False; m.surface_render_method = 'BLENDED'
    if color: p.inputs['Base Color'].default_value = (*color, 1); p.inputs['Emission Color'].default_value = (*color, 1)
    if line: p.inputs['Base Color'].default_value = (0, 0, 0, 1); p.inputs['Specular IOR Level'].default_value = 0   # 빛을 받지 않고 스스로 옅게 빛나는 선
    if normal:
        n = t.nodes.new('ShaderNodeTexImage'); n.image = image(normal, True); n.location = (-800, -250); k = t.nodes.new('ShaderNodeNormalMap'); k.location = (-300, -250); t.links.new(n.outputs[0], k.inputs[1]); t.links.new(k.outputs[0], p.inputs['Normal'])
    p.inputs['Emission Strength'].default_value = emit; return m


def mesh(name, V, F, mat, coll, uv=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], [tuple(map(int, f)) for f in F]); me.materials.append(mat)
    if uv is not None: me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.asarray(uv, 'f').ravel())
    if smooth: me.shade_smooth()
    me.update(); o = bpy.data.objects.new(name, me); coll.objects.link(o); return o


def ball(ax, nu, nv):
    """경도와 위도로 나눈 공. 극은 삼각형으로 막는다. 그림의 가운데가 경도 0도다."""
    V, F, U = [], [], []; at = lambda i, j: j * (nu + 1) + i; uv = lambda i, j: (i / nu, j / nv)
    for j in range(nv + 1):
        la = (j / nv - .5) * math.pi
        for i in range(nu + 1): lo = (i / nu - .5) * 2 * math.pi; V.append((math.cos(la) * math.cos(lo) * ax[0], math.cos(la) * math.sin(lo) * ax[1], math.sin(la) * ax[2]))
    for j in range(nv):
        for i in range(nu):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if j == 0: q = [q[0], q[2], q[3]]
            elif j == nv - 1: q = q[:3]
            F.append([at(*k) for k in q]); U += [uv(*k) for k in q]
    return V, F, U


def tube(P, r, sides=4, closed=True):
    P = np.asarray(P, float); n = len(P); d = np.roll(P, -1, 0) - np.roll(P, 1, 0); d /= np.linalg.norm(d, axis=1, keepdims=True); up = np.array([0, 0, 1.]); a = np.cross(d, up); a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9); b = np.cross(a, d)
    V = [P[i] + r * (a[i] * math.cos(t) + b[i] * math.sin(t)) for i in range(n) for t in [k / sides * 2 * math.pi for k in range(sides)]]; F = [[i * sides + k, i * sides + (k + 1) % sides, (i + 1) % n * sides + (k + 1) % sides, (i + 1) % n * sides + k] for i in range(n) for k in range(sides)]; return V, F


root = group('태양계'); planets, moons, dwarfs, orbits, belts = (group(n, root) for n in ('태양과 행성', '위성', '왜행성과 소행성', '궤도', '소행성대와 카이퍼대'))
for b in data['bodies']:
    n = b['n']; name = n.capitalize(); big = b['r'] > .9 or n in ('mars', 'venus', 'moon'); coll = moons if b['of'] else dwarfs if n in ('pluto', 'ceres', 'vesta', 'haumea', 'makemake', 'eris') else planets
    rock = os.path.exists(os.path.join(SKIN, n + '_n.jpg')); m = material(name, tex=n + '.jpg', normal=n + '_n.jpg' if rock else None, emit=1.6 if n == 'sun' else 0, rough=.75 if n in ('earth', 'europa', 'enceladus') else .95)
    V, F, U = ball(b['ax'], 96 if big else 48, 48 if big else 24); o = mesh(name, V, F, m, coll, U); X, Y, Z = (Vector(v) for v in b['F'])
    # system.json의 세 축은 화면의 축과 달리 황도 좌표(z가 북쪽)다
    M = Matrix((X, Y, Z)).transposed().to_4x4(); o.matrix_world = Matrix.Translation(Vector(b['pos']) * E) @ M @ Matrix.Scale(b['r'] * E, 4); o['지름_km'] = b['km'] * 2; o.visible_shadow = n != 'sun'
    if b['rings']:
        r0, r1 = b['rings']; N = 128; V = [(r * math.cos(k / N * 2 * math.pi), r * math.sin(k / N * 2 * math.pi), 0) for k in range(N) for r in (r0, r1)]; F = [[k * 2, k * 2 + 1, (k + 1) % N * 2 + 1, (k + 1) % N * 2] for k in range(N)]; U = [(0, .5), (1, .5), (1, .5), (0, .5)] * N
        ring = mesh(name + '_Rings', V, F, material(name + '_Rings', tex=n + '_ring.png', alpha=True), coll, U); ring.matrix_world = o.matrix_world
    if b['orbit'] and coll is not dwarfs or n == 'pluto':
        c = np.array(b['c']) ** 1.6; V, F = tube(np.array(b['orbit']) * E + (np.array(B[b['of']]['pos']) * E if b['of'] else 0), 0.00035 if b['of'] else .0011); mesh('Orbit_' + name, V, F, material('Orbit_' + name, color=tuple(c * (.35 if b['of'] else .6)), emit=.6, line=True), orbits).visible_shadow = False

# 소행성대와 카이퍼대: 이십면체를 찌그러뜨린 바위. 크기와 자리는 난수
P5 = (1 + 5 ** .5) / 2; ICO = np.array([(-1, P5, 0), (1, P5, 0), (-1, -P5, 0), (1, -P5, 0), (0, -1, P5), (0, 1, P5), (0, -1, -P5), (0, 1, -P5), (P5, 0, -1), (P5, 0, 1), (-P5, 0, -1), (-P5, 0, 1)]) / math.hypot(1, P5)
IF = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)])
for name, n, a0, a1, tilt, size, color in (('Asteroid_Belt', 1500, 2.1, 3.3, .09, .0042, (.34, .28, .22)), ('Kuiper_Belt', 900, 41, 48, .10, .0060, (.42, .46, .55))):
    V, F = [], []
    for k in range(n):
        a = rng.uniform(a0, a1); r = spread(a); t = rng.uniform(0, 2 * math.pi); z = rng.normal(0, tilt) * r * .8; s = size * (.5 + 1.6 * rng.random() ** 4); q = ICO * rng.uniform(.65, 1.25, (12, 1)) * rng.uniform(.7, 1.2, 3) * s; F += (IF + len(V)).tolist(); V += (q + [math.cos(t) * r, math.sin(t) * r, z]).tolist()
    mesh(name, V, F, material(name, color=color, rough=1), belts, smooth=False).visible_shadow = False

# 조명과 카메라(.blend에만)
# 멀리 있는 행성도 같은 밝기로 보이도록, 태양 자리의 빛을 행성마다 하나씩 두고 그 식구만 비추게 한다
stage = group('무대'); fam = {}
for o in scene.objects:
    if o.type != 'MESH' or o.name.startswith('Orbit') or o.name == 'Sun': continue
    b = B.get(o.name.split('_')[0].lower()); fam.setdefault((b['of'] or b['n']) if b else o.name, []).append(o)
for k, v in fam.items():
    d = np.linalg.norm(B[k]['pos']) * E if k in B else spread(2.7 if k[0] == 'A' else 44)
    L = bpy.data.lights.new('햇빛_' + k, 'POINT'); L.energy = 4 * math.pi ** 2 * d * d * 1.05; L.shadow_soft_size = .02; lo = bpy.data.objects.new(L.name, L); stage.objects.link(lo); c = bpy.data.collections.new('비추는 곳_' + k); lo.light_linking.receiver_collection = c
    for o in v: c.objects.link(o)
C = bpy.data.cameras.new('카메라'); C.lens = 40; C.clip_end = 200; co = bpy.data.objects.new('카메라', C); stage.objects.link(co); co.location = (2.6, -7.4, 3.6); co.rotation_euler = (Vector((0, 0, -.3)) - co.location).to_track_quat('-Z', 'Y').to_euler(); scene.camera = co
W = bpy.data.worlds.new('우주'); W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.002, .0025, .005, 1); scene.world = W
scene.view_settings.view_transform = 'Standard'; scene.render.resolution_x, scene.render.resolution_y = 1300, 800; scene.render.filepath = '//'

bpy.context.view_layer.update(); objs = [o for o in scene.objects if o.type == 'MESH']; print('삼각형', sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons), '물체', len(objs))
if '--render' in sys.argv: scene.render.engine = 'BLENDER_EEVEE_NEXT'; scene.render.filepath = os.path.join(OUT, 'render.png'); bpy.ops.render.render(write_still=True); scene.render.filepath = '//'
bpy.context.preferences.filepaths.save_version = 0
for o in scene.objects: o.select_set(o.type == 'MESH')
outward.fix(); bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'solar_system.glb'), use_selection=True, export_format='GLB', export_image_format='AUTO', export_yup=True)
outward.fix(); bpy.ops.wm.usd_export(filepath=os.path.join(OUT, 'solar_system.usdz'), selected_objects_only=True, export_materials=True, generate_preview_surface=True, export_textures_mode='NEW', convert_orientation=True, export_global_forward_selection='NEGATIVE_Z', export_global_up_selection='Y', root_prim_path='/SolarSystem', export_lights=False, export_cameras=False)
outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'solar_system.blend'), compress=True)
for x in ('glb', 'usdz', 'blend'): print(x, os.path.getsize(os.path.join(OUT, 'solar_system.' + x)))
