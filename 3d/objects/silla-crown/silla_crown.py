"""신라 금관 모델 파일을 만든다: python silla_crown.py  -> silla_crown.glb, silla_crown.usdz, silla_crown.blend
bpy 4.5와 numpy, Pillow가 있는 Python 3.11, Node.js가 필요하다. 도형은 화면과 같은 코드(web/src)를 web/export.mjs가 불러 만들고, 재질은 여기서 그림으로 구워 넣는다.
환경 변수  EXPORT=0: 파일을 쓰지 않음   SHOT=그림.png: 렌더해 보기   CAM=x,y,z,tx,ty,tz: 렌더할 자리   PPM=8: 금판 그림의 1mm당 화소"""
import bpy, json, os, subprocess, tempfile
import numpy as np
from PIL import Image
from mathutils import Matrix, Vector
import sys; sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.path.dirname(os.path.abspath(__file__)); TMP = tempfile.mkdtemp(); EXPORT = os.environ.get('EXPORT') != '0'; PPM = float(os.environ.get('PPM', 8))
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); mix = lambda a, b, t: a + (b - a) * t; L3 = lambda a: a[..., None]
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
GOLD = np.array([1.0, .715, .300])                                                 # 순도 83.5%의 금: 순금보다 조금 옅다

# ── 도형
subprocess.run(['node', 'export.mjs', TMP + '/geo.bin'], cwd=OUT + '/web', check=True)
RAW = open(TMP + '/geo.bin', 'rb').read(); n = int.from_bytes(RAW[:4], 'little'); GEO = json.loads(RAW[4:4 + n]); BUF = memoryview(RAW)[4 + n:]; arr = lambda r, t: np.frombuffer(BUF, t, r[1], r[0])

# ── 그림
def noise(shape, wave, slope=1.8, ax=1.0, seed=0):
    """이어지는 잡음. wave: 가장 긴 물결[화소], ax: 세로로 늘인 정도. 표준편차 1"""
    h, w = shape; r = np.random.default_rng(seed + 77); fy, fx = np.meshgrid(np.fft.fftfreq(h), np.fft.rfftfreq(w), indexing='ij'); f = np.hypot(fx, fy * ax) * wave; a = np.where(f < 1, 0, np.maximum(f, 1e-6) ** -slope); a[0, 0] = 0
    q = np.fft.irfft2(a * np.exp(2j * np.pi * r.random(f.shape)) * r.rayleigh(size=f.shape), (h, w)); return (q - q.mean()) / q.std()
rank = lambda q: q.ravel().argsort().argsort().reshape(q.shape) / q.size            # 고르게 0~1
def normal(h, d):                                                                  # h: 높이, d: 화소 너비(같은 단위). 그림의 위가 +v
    gy, gx = np.gradient(h, d); gy = -gy; l = np.sqrt(gx ** 2 + gy ** 2 + 1); return np.stack([-gx / l, -gy / l, 1 / l], -1) * .5 + .5
def image(name, a, data=False, q=84):
    p = f'{TMP}/{name}.jpg'; Image.fromarray((np.clip(a if data else srgb(np.clip(a, 0, 1)), 0, 1) * 255 + .5).astype('u1')).save(p, quality=q, subsampling=0 if data else 2); i = bpy.data.images.load(p); i.name = name; i.pack(); i.filepath = i.filepath_raw = '//' + name + '.jpg'
    if data: i.colorspace_settings.name = 'Non-Color'
    return i
def material(name, col, rough, metal, nor, coat=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    def add(im, y): k = t.nodes.new('ShaderNodeTexImage'); k.image = im; k.location = (-520, y); return k.outputs[0]
    t.links.new(add(col if isinstance(col, bpy.types.Image) else image(name + '_color', col), 300), b.inputs['Base Color']); s = t.nodes.new('ShaderNodeSeparateColor'); s.location = (-230, 0)
    t.links.new(add(rough if isinstance(rough, bpy.types.Image) else image(name + '_orm', np.stack([np.ones_like(rough), rough, np.full_like(rough, metal)], -1), True, 76), 0), s.inputs[0]); t.links.new(s.outputs[1], b.inputs['Roughness']); t.links.new(s.outputs[2], b.inputs['Metallic'])
    k = t.nodes.new('ShaderNodeNormalMap'); k.location = (-230, -300); t.links.new(add(image(name + '_normal', nor, True, 86), -300), k.inputs[1]); t.links.new(k.outputs[0], b.inputs['Normal']); b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .13
    return m
MAT, BOX = {}, {}

# 금판: 화면의 셰이더와 같은 식으로 점, 혹, 구멍, 동그라미의 높이[mm]를 그려 법선으로 바꾼다. 뒷면은 오목하므로 기울기를 뒤집은 그림을 따로 쓴다
def plate(i, p):
    x0, y0, x1, y1 = p['box']; W, H = round((x1 - x0) * PPM), round((y1 - y0) * PPM); d = 1 / PPM; h, cav, hole = np.zeros((H, W)), np.zeros((H, W)), np.zeros((H, W))
    def patch(x, y, r):                                                            # 둘레 r[mm] 안의 화소와 거기서 잰 거리
        a, b = max(0, int((x - r - x0) * PPM)), min(W, int((x + r - x0) * PPM) + 2); c, e = max(0, int((y1 - y - r) * PPM)), min(H, int((y1 - y + r) * PPM) + 2); u, v = np.meshgrid(x0 + (np.arange(a, b) + .5) * d - x, y1 - (np.arange(c, e) + .5) * d - y); return np.s_[c:e, a:b], np.hypot(u, v)
    for x, y, r, k in p['bosses']: s, l = patch(x, y, r * 1.4); q = l / r; h[s] += k * np.clip(1 - q * q, 0, 1) ** 2; cav[s] += .16 * ss(.75, 1, q) * ss(1.35, 1, q)
    for x, y, r, o in p['dots']: r *= 1.12; s, l = patch(x, y, r * 1.7); q = (l / r) ** 2; h[s] += .172 * np.clip(1 - q, 0, 1) ** 2; cav[s] += np.where(q > 1, .22 * ss(2.6, 1, q), 0)
    for x, y in p['rings']: s, l = patch(x, y, 3); h[s] += .24 * np.exp(-((l - 1.75) / .42) ** 2 * 1.4); cav[s] += .35 * ss(1.7, 1.2, l)
    for x, y in p['holes'][:]: s, l = patch(x, y, 1.2); hole[s] = np.maximum(hole[s], ss(.66, .42, l)); h[s] -= .20 * ss(1.0, .5, l)
    S = (H, W); sd = p['seed'] * 10; h += noise(S, 38 * PPM, 2.6, seed=sd) * .16 + noise(S, 9 * PPM, 2.8, seed=sd + 1) * .018 + noise(S, 1.2 * PPM, 1.4, 14, sd + 2) * .0012   # 망치 자국, 다듬은 줄
    a, b, c = (rank(noise(S, w * PPM, 1.7, seed=sd + 3 + j)) for j, w in enumerate((40, 14, 4))); st = ss(.56, .80, a * .55 + b * .30 + c * .15)
    rough = .25 + (b - .5) * .08 + (c - .5) * .05 + st * .12 + cav * .12 + hole * .3; col = GOLD * mix(np.ones(3), np.array([.90, .66, .47]), L3(st * .55)) * L3(1 - .45 * np.minimum(cav, 1)) * L3(1 - .97 * hole)
    nm = normal(h, d); key = 'plate' + str(i); name = ['Gold_Band', 'Gold_Tree_Front', 'Gold_Tree_Right', 'Gold_Tree_Left', 'Gold_Antler_Right', 'Gold_Antler_Left'][i]; ci, ri = image(name + '_color', col, q=82), image(name + '_orm', np.stack([np.ones(S), np.clip(rough, .1, .8), np.ones(S)], -1), True, 74)
    MAT[key] = material(name, ci, ri, 1, nm); bk = nm.copy(); bk[..., :2] = 1 - bk[..., :2]; bk = np.asarray(Image.fromarray((bk * 255).astype('u1')).resize((W // 2, H // 2), Image.LANCZOS), float) / 255; MAT[key + 'B'] = material(name + '_Back', ci, ri, 1, bk); BOX[key] = (x0, y0, x1 - x0, y1 - y0)
for i, p in enumerate(GEO['plates']): plate(i, p)
# 달개와 금실: 이어지는 그림 한 장(16mm)
N = 512; a, b, c = (noise((N, N), w * N / 16, s, seed=900 + j) for j, (w, s) in enumerate(((9, 2.8), (3.5, 2.6), (.6, 1.2)))); st = ss(.7, .95, rank(a + b * .5)); MAT['leaf'] = material('Gold_Leaf', GOLD * mix(np.ones(3), np.array([.93, .74, .55]), L3(st * .5)), .20 + .03 * b.clip(-2, 2) + st * .10, 1, normal(a * .032 + b * .003 + c * .0003, 16 / N))
a, b, c = (rank(noise((256, 256), w, 1.6, seed=930 + w)) for w in (128, 50, 12)); MAT['wire'] = material('Gold_Wire', GOLD * mix(np.ones(3), np.array([.88, .66, .46]), L3(ss(.6, .9, b) * .45)), .30 + (a - .5) * .12, 1, normal(noise((256, 256), 60, 2.4, seed=940) * .02, 16 / 256)); SIZE = {'leaf': 16, 'wire': 16, 'jade': 44}
# 비취: 초록, 갈색 때, 바탕의 밝기가 다른 여덟 가지. 옥마다 가까운 것을 쓴다
JADE = [(.92, .10, .35), (.62, .10, .70), (.52, .22, .60), (.28, .45, .85), (.18, .65, .85), (.14, .45, .95), (.10, .85, .65), (.10, .70, .85)]
def jade(i, g, br, li):
    S = (N, N); a, b, c, d, e, f = (rank(noise(S, w * N / 44, 1.8, seed=1000 + i * 10 + j)) for j, w in enumerate((30, 14, 5, 22, 9, 1.6)))
    base = mix(np.array([.62, .70, .60]), np.array([.80, .82, .74]), li); q = mix(base, np.array([.40, .62, .47]), L3(ss(.70 - g * .62, 1.05 - g * .50, a * .55 + b * .30 + c * .15) * .8)); q = mix(q, np.array([.055, .33, .150]), L3(ss(.80 - g * .42, 1.02 - g * .34, d * .5 + e * .35 + f * .15) * (.2 + .7 * g))); q = mix(q, np.array([.92, .93, .88]), L3(ss(.62, .9, e * .6 + c * .4) * .4))
    s = ss(.86 - br * .42, 1.05 - br * .40, b * .5 + d * .35 + f * .15); q = mix(q, q * [.86, .62, .36], L3(s * .75)); v = np.abs(a * .6 + e * .4 - .5); vein = ss(.012, .002, v) * ss(.4, .7, c); q = mix(q, np.array([.30, .20, .10]), L3(vein * (.15 + .5 * br))); pit = ss(.965, .99, f); q = q * L3((.95 + .1 * f) * (1 - .22 * pit))
    MAT['jade%d' % i] = material('Jade_%d' % (i + 1), q, np.clip(.26 + .18 * s + .2 * pit + (c - .5) * .1, .1, .8), 0, normal(noise(S, 9 * N / 44, 2.4, seed=1100 + i) * .05 + noise(S, 2 * N / 44, 1.6, seed=1120 + i) * .003, 44 / N), .5)
for i, k in enumerate(JADE): jade(i, *k)

# ── 물체. 화면은 y가 위, Blender는 z가 위
AX = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float); A4 = np.eye(4); A4[:3, :3] = AX
def make(i, key):
    m = GEO['meshes'][i]; P, Nn, F = arr(m['pos'], 'f4').reshape(-1, 3).astype(float), arr(m['nor'], 'f4').reshape(-1, 3).astype(float), arr(m['idx'], 'u4').reshape(-1, 3).astype(np.int64); q = P[F]; F = F[np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) > 1e-14]; me = bpy.data.meshes.new(key)
    if key in BOX: x, y, w, h = BOX[key]; uv = (arr(m['uv'], 'f4').reshape(-1, 2) - [x, y]) / [w, h]
    elif key.startswith('jade'): uv = np.stack([P[:, 0] + .6 * P[:, 2], P[:, 1] + .35 * P[:, 2]], -1) * 1e3 / SIZE['jade'] + .5
    else: uv = np.stack([P[:, 0] + .5 * P[:, 2], P[:, 1] + .5 * P[:, 2]], -1) * 1e3 / 16 + i * .37
    me.vertices.add(len(P)); me.vertices.foreach_set('co', (P @ AX.T).astype('f4').ravel()); me.loops.add(len(F) * 3); me.loops.foreach_set('vertex_index', F.ravel().astype('i4')); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, len(F) * 3, 3, dtype='i4')); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv[F.ravel()].astype('f4').ravel()); me.materials.append(MAT[key])
    if key in BOX: me.materials.append(MAT[key + 'B']); me.polygons.foreach_set('material_index', (arr(m['e'], 'f4')[F].max(1) < -.5).astype('i4'))
    me.update(); me.validate(clean_customdata=False)
    if len(me.vertices) == len(Nn): me.normals_split_custom_set_from_vertices((Nn @ AX.T).astype('f4'))
    return me
root = bpy.data.objects.new('Silla_Crown', None); SC.collection.objects.link(root); GROUP = ['Band', 'Tree_Front', 'Tree_Right', 'Tree_Left', 'Antler_Right', 'Antler_Left', 'Pendants']; tops, MESH, count = [], {}, {}
for g in GROUP: e = bpy.data.objects.new(g + '_Group', None); SC.collection.objects.link(e); e.parent = root; tops.append(e)
for o in GEO['nodes']:
    k = o['mat']
    if k == 'jade': j = o['j']; k = 'jade%d' % min(range(8), key=lambda i: sum(w * (x - y) ** 2 for x, y, w in zip(JADE[i], j, (3, 1, 1))) + .02 * ((j[3] * 97 + i * .37) % 1))
    t = (o['mesh'], k); MESH[t] = MESH.get(t) or make(*t); b = bpy.data.objects.new(o['name'], MESH[t]); SC.collection.objects.link(b); b.parent = tops[min(o['b'], 6)]; b.matrix_local = Matrix((A4 @ np.array(o['m'], float).reshape(4, 4).T @ np.linalg.inv(A4)).tolist()); count[k] = count.get(k, 0) + 1
bpy.context.view_layer.update(); print('도형', len(MESH), '재질마다', count)

def usdz():                                                                        # 모서리마다 적힌 법선과 자리표를 꼭짓점으로 묶어 용량을 줄인다
    bpy.utils.expose_bundled_modules(); from pxr import Usd, UsdGeom, UsdUtils, Vt, Sdf
    d = TMP + '/usd'; os.makedirs(d); f = d + '/silla_crown.usdc'; outward.fix(); bpy.ops.wm.usd_export(filepath=f, selected_objects_only=True, use_instancing=True, export_textures_mode='NEW', relative_paths=True); st = Usd.Stage.Open(f)
    for p in st.TraverseAll():
        if not p.IsA(UsdGeom.Mesh): continue
        g = UsdGeom.Mesh(p); uv = UsdGeom.PrimvarsAPI(p).GetPrimvar('st') or UsdGeom.PrimvarsAPI(p).GetPrimvar('UVMap'); P = np.array(g.GetPointsAttr().Get(), 'f4'); F = np.array(g.GetFaceVertexIndicesAttr().Get()); Q = np.array(g.GetNormalsAttr().Get(), 'f4'); T = np.array(uv.ComputeFlattened(), 'f4')
        if len(Q) != len(F) or len(T) != len(F): print('그대로', p.GetPath(), len(Q), len(T), len(F)); continue
        k = np.concatenate([F[:, None], np.round(Q * 500), np.round(T * 8192)], 1).astype('i8'); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); g.GetPointsAttr().Set(Vt.Vec3fArray.FromNumpy(P[F[i]])); g.GetFaceVertexIndicesAttr().Set(Vt.IntArray.FromNumpy(inv.ravel().astype('i4'))); g.GetNormalsAttr().Set(Vt.Vec3fArray.FromNumpy(Q[i])); g.SetNormalsInterpolation('vertex'); uv.GetAttr().Clear(); uv.Set(Vt.Vec2fArray.FromNumpy(T[i])); uv.SetInterpolation('vertex'); uv.BlockIndices() if uv.IsIndexed() else None
    st.GetRootLayer().Export(d + '/a.usdc'); os.replace(d + '/a.usdc', f); st = None; UsdUtils.CreateNewUsdzPackage(Sdf.AssetPath(f), OUT + '/silla_crown.usdz')
bpy.ops.object.select_all(action='DESELECT'); live = list(bpy.data.objects); [o.select_set(True) for o in live]
if EXPORT: outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT + '/silla_crown.glb', use_selection=True, export_image_format='AUTO', export_apply=False); usdz()

# ── .blend에만: 받침대, 조명, 카메라
c = bpy.data.collections.new('Room'); SC.collection.children.link(c); H = .31; f = noise((512, 512), 6, .8, seed=5); cloth = material('Cloth', np.array([.035, .032, .034]) * L3(1 + .18 * f.clip(-2, 2)), np.full((512, 512), .95), 0, normal(f * .02, .2))
prof = [(0, -H), (.1024, -H), (.0915, -.005), (.0885, -.0006), (.080, .0015), (0, .0015)]; K = 96; v = [(r * np.cos(2 * np.pi * i / K), r * np.sin(2 * np.pi * i / K), z) for r, z in prof for i in range(K)]; me = bpy.data.meshes.new('Stand'); me.from_pydata(v, [], [(j * K + i, j * K + (i + 1) % K, (j + 1) * K + (i + 1) % K, (j + 1) * K + i) for j in range(len(prof) - 1) for i in range(K)]); me.uv_layers.new().data.foreach_set('uv', [x for l in me.loops for x in (np.arctan2(v[l.vertex_index][1], v[l.vertex_index][0]) * 6, v[l.vertex_index][2] * 60)]); me.materials.append(cloth); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); o = bpy.data.objects.new('Stand', me); c.objects.link(o)
me = bpy.data.meshes.new('Table'); me.from_pydata([(-3, -3, -H), (3, -3, -H), (3, 3, -H), (-3, 3, -H)], [], [(0, 1, 2, 3)]); me.uv_layers.new().data.foreach_set('uv', [0, 0, 60, 0, 60, 60, 0, 60]); me.materials.append(cloth); o = bpy.data.objects.new('Table', me); c.objects.link(o)
def area(name, e, p, col, size, sy=None):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = e; l.color = col; l.size = size
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = bpy.data.objects.new(name, l); o.location = p; o.rotation_euler = (Vector((0, 0, .1)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); c.objects.link(o)
area('Key', 40, (-1.0, -1.0, 1.7), (1, .93, .82), .25); area('Window_Left', 34, (-1.7, -1.3, .8), (1, .95, .87), .9, 1.4); area('Strip_Right', 22, (1.5, -1.1, .4), (1, .90, .76), .3, 1.6); area('Back', 20, (.3, 1.7, 1.2), (.8, .88, 1), 1.4, .5); w = bpy.data.worlds.new('World'); SC.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.10, .078, .058, 1)
cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); c.objects.link(cam); cam.location = (.33, -1.28, .30); cam.rotation_euler = (Vector((0, 0, .045)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 62; cam.data.clip_start = .01; SC.camera = cam; SC.render.engine = 'CYCLES'; SC.cycles.samples = 64; SC.render.resolution_x, SC.render.resolution_y = 1000, 1000; SC.render.filepath = '//'; SC.view_settings.view_transform = 'Khronos PBR Neutral'; bpy.context.preferences.filepaths.save_version = 0; bpy.ops.object.select_all(action='DESELECT')
if EXPORT: outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/silla_crown.blend', compress=True)
if os.environ.get('CAM'): q = [float(x) for x in os.environ['CAM'].split(',')]; cam.location = q[:3]; cam.rotation_euler = (Vector(q[3:]) - Vector(q[:3])).to_track_quat('-Z', 'Y').to_euler()
if os.environ.get('SHOT'): SC.cycles.samples = 48; SC.cycles.use_denoising = False; SC.render.filepath = os.environ['SHOT']; bpy.ops.render.render(write_still=True)
print('삼각형', sum(len(o.data.polygons) for o in live if o.type == 'MESH'), {e: os.path.getsize(f'{OUT}/silla_crown.{e}') for e in ('glb', 'usdz', 'blend') if os.path.exists(f'{OUT}/silla_crown.{e}')})
