"""자격루 모델 파일을 만든다: python jagyeongnu.py  -> jagyeongnu.glb, jagyeongnu.usdz, jagyeongnu.blend
bpy 4.5와 numpy, Pillow가 있는 Python 3.11, Node.js가 필요하다. 도형은 화면과 같은 코드(web/src)를 web/export.mjs가 불러 만들고, 재질은 여기서 그림으로 구워 넣는다.
환경 변수  EXPORT=0: 파일을 쓰지 않음   SHOT=그림.png: 렌더해 보기   LOD=.36: 둥근 면의 잔 정도   T=23.95: 담을 시각"""
import bpy, json, math, os, subprocess, tempfile
import numpy as np
from PIL import Image
import sys; sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.path.dirname(os.path.abspath(__file__)); TMP = tempfile.mkdtemp(); WEB = OUT + '/web'; EXPORT = os.environ.get('EXPORT') != '0'
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; rng = np.random.default_rng(1434); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); mix = lambda a, b, t: a + (b - a) * t
hexc = lambda h: np.array([(lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5)]); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)

# ── 도형
hp = Image.open(WEB + '/src/dragon_h.webp').convert('L'); np.asarray(hp).tofile(TMP + '/h.u8')
subprocess.run(['node', 'export.mjs', TMP + '/h.u8', TMP + '/geo.bin'], cwd=WEB, check=True, env={**os.environ, 'LOD': os.environ.get('LOD', '.36')})
RAW = open(TMP + '/geo.bin', 'rb').read(); n = int.from_bytes(RAW[:4], 'little'); GEO = json.loads(RAW[4:4 + n]); BUF = memoryview(RAW)[4 + n:]; arr = lambda r, t: np.frombuffer(BUF, t, r[1], r[0])

# ── 이음매 없는 잡음. 결이 긴 쪽(ax)을 늘일 수 있다
def noise(n, f0, slope=1.6, ax=1.0, seed=0):
    r = np.random.default_rng(seed + 77); fy, fx = np.meshgrid(np.fft.fftfreq(n) * n, np.fft.rfftfreq(n) * n, indexing='ij'); f = np.hypot(fx * ax, fy); a = np.where(f < f0, 0, (np.maximum(f, 1e-6) / f0) ** -slope); a[0, 0] = 0; q = np.fft.irfft2(a * np.exp(2j * np.pi * r.random(f.shape)) * r.rayleigh(size=f.shape), (n, n)); o = q.ravel().argsort().argsort().reshape(q.shape) / q.size; return o  # 고르게 0~1
def normal(h, size, k=1.0):                                                      # h: 높이[m], size: 한 장이 덮는 너비[m]
    d = size / h.shape[0]; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 / d * k; gy = -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2 / d * k; l = np.sqrt(gx ** 2 + gy ** 2 + 1); return np.stack([-gx / l, -gy / l, 1 / l], -1) * .5 + .5
def image(name, a, data=False, q=82):
    p = f'{TMP}/{name}.jpg'; Image.fromarray((np.clip(a if data else srgb(np.clip(a, 0, 1)), 0, 1) * 255 + .5).astype('u1')).save(p, quality=q, subsampling=0 if data else 2); i = bpy.data.images.load(p); i.name = name; i.pack(); i.filepath = i.filepath_raw = '//' + name + '.jpg'
    if data: i.colorspace_settings.name = 'Non-Color'
    return i
def material(name, col, rough, metal, nor=None, alpha=1, strength=1):
    """col, rough, metal: 그림(배열)이나 한 값"""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; add = lambda im, x: (lambda n: (setattr(n, 'image', im), setattr(n, 'location', (-520, x)), n)[2])(t.nodes.new('ShaderNodeTexImage'))
    if isinstance(col, bpy.types.Image): t.links.new(add(col, 300).outputs[0], b.inputs['Base Color'])
    elif np.ndim(col) == 3: t.links.new(add(image(name + '_color', col), 300).outputs[0], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*col, 1)
    if np.ndim(rough) == 2:
        s = t.nodes.new('ShaderNodeSeparateColor'); s.location = (-230, 0); t.links.new(add(image(name + '_orm', np.stack([np.ones_like(rough), rough, metal * np.ones_like(rough)], -1), True, 70), 0).outputs[0], s.inputs[0]); t.links.new(s.outputs[1], b.inputs['Roughness']); t.links.new(s.outputs[2], b.inputs['Metallic'])
    else: b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if nor is not None: k = t.nodes.new('ShaderNodeNormalMap'); k.location = (-230, -300); k.inputs[0].default_value = strength; t.links.new(add(image(name + '_normal', nor, True, 74), -300).outputs[0], k.inputs[1]); t.links.new(k.outputs[0], b.inputs['Normal'])
    if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    return m

# ── 재질. 화면의 셰이더와 같은 빛깔과 짜임을 이어지는 그림으로 굽는다. SIZE: 한 장이 덮는 너비[m]
MAT, SIZE = {}, {}; L3 = lambda a: a[..., None]
def metal(key, c, pat, am, size, r0, r1, n=512):
    sd = sum(map(ord, key)); a, b, f = noise(n, 2, 1.7, seed=sd), noise(n, 8, 1.4, seed=sd + 1), noise(n, 40, 1.0, seed=sd + 2); d = a * .55 + b * .30 + f * .15; k = ss(-.05, .06, d - np.quantile(d, 1 - am)); base = hexc(c) * L3(.80 + .35 * b); base = mix(base, base * [.62, .55, .50], L3(ss(.5, .85, 1 - a))); col = mix(base, hexc(pat) * L3((.65 + .75 * f) * (.8 + .4 * b)), L3(k))
    MAT[key] = material('Metal_' + key, col, np.clip(mix(r0, r1, k) + (f - .5) * .16, .05, 1), mix(1, .22, k), normal(f * .00035 + k * .0002 + b * .0004, size)); SIZE[key] = size
def wood(key, a, b, rough, n=1024, size=.8):
    sd = sum(map(ord, key)); w, m, f = noise(n, 3, 1.8, 5, sd), noise(n, 26, 1.2, 13, sd + 1), noise(n, 110, .9, 18, sd + 2); y = np.arange(n)[:, None] / n; r = np.modf(y * 14 + w * 3.2)[0]; r = ss(0, .8, r) * ss(1, .9, r); c = mix(hexc(a), hexc(b), L3(np.clip(.22 + (r - .4) * .36 + (w - .5) * .6 + (m - .5) * .5, 0, 1))) * L3(1 - .34 * ss(.78, .97, f))
    MAT[key] = material('Wood_' + key, c, np.clip(rough + .14 * (m - .5) + .1 * f, 0, 1), 0, normal((m * .4 + f * .6) * .0004, size)); SIZE[key] = size
def lacquer(key, c, rough, n=512, size=.7):
    sd = sum(map(ord, key)); a, b, f = noise(n, 2, 1.7, seed=sd), noise(n, 9, 1.4, seed=sd + 1), noise(n, 50, 1.0, seed=sd + 2); ch = ss(.90, .95, b * .6 + f * .4 + (a - .5) * .1); k = hexc(c) * L3(.82 + .2 * a + .16 * b); k = mix(k, k * .45 + [.05, .032, .018], L3(ch * .75)); MAT[key] = material('Lacquer_' + key, k, np.clip(rough + .14 * (f - .5) + .16 * ch, 0, 1), 0, normal((f * .5 - ch) * .0002, size)); SIZE[key] = size
metal('bronze', '#6a5234', '#33443a', .46, .7, .42, .74, 768); metal('copper', '#95593a', '#3f5146', .22, .5, .30, .6); metal('plate', '#865639', '#3f4f45', .24, .5, .36, .62); metal('iron', '#57524d', '#3b241a', .36, .4, .42, .8); metal('gold', '#d9a441', '#6a4418', .18, .3, .30, .55); metal('brass', '#b98b45', '#5a4a26', .26, .5, .26, .5); metal('ballS', '#c9803f', '#5a3a22', .12, .1, .18, .4, 256); metal('ballB', '#6d6a68', '#4a2c1e', .28, .15, .28, .7, 256)
wood('wood', '#6d4526', '#a9784a', .50); wood('dark', '#2c1a10', '#5a3a22', .46); MAT['woodC'], SIZE['woodC'] = MAT['wood'], SIZE['wood']; MAT['plank'], SIZE['plank'] = MAT['wood'], SIZE['wood']
lacquer('red', '#66241a', .40, 1024); lacquer('green', '#285245', .50); lacquer('navy', '#1c2f4c', .48); lacquer('black', '#15120f', .34, 256); lacquer('cloth', '#d8c49a', .92, 256)
a, b, f = noise(512, 2, seed=5), noise(512, 12, 1.2, seed=6), noise(512, 60, .8, seed=7); MAT['stone'] = material('Stone', hexc('#8d8880') * L3((.62 + .35 * a + .22 * b) * (.78 + .45 * f)), .9 + .1 * (f - .5), 0, normal((f + b) * .0007, .8)); SIZE['stone'] = .8
MAT['hole'] = material('Hole', (.006, .004, .003), 1, 0); MAT['water'] = material('Water_Surface', (.011, .023, .019), .045, 0, alpha=.86); MAT['waterIn'] = material('Water_Body', (.044, .159, .171), .06, 0, alpha=.35)
for k in ('red', 'green', 'navy', 'gold', 'dark'): MAT[k + 'P'], SIZE[k + 'P'] = MAT[k], SIZE[k]
# 용의 돋을새김: 높이 그림으로 드러난 곳과 녹이 앉은 곳을 가르고, 기울기 그림을 법선으로 바꾼다. 두 항아리는 같은 그림을 거울로 뒤집어 쓴다
W, H = 1024, 2048; h = np.asarray(hp.resize((W, H), Image.BICUBIC), float) / 255; box = lambda x, r: (lambda c: c)(np.asarray(Image.fromarray((np.clip(np.concatenate([x[:, -4 * r:], x, x[:, :4 * r]], 1), 0, 1) * 255).astype('u1')).resize(((W + 8 * r) // r, H // r), Image.BOX).resize((W + 8 * r, H), Image.BICUBIC), float)[:, 4 * r:-4 * r] / 255)
def flat(k, s): return np.asarray(Image.fromarray((noise(1024, k, 1.5, seed=s) * 255).astype('u1')).resize((W, W)), float) / 255
tl = lambda x: np.concatenate([x, x], 0)
cv = (h - box(h, 8)) * 5.0 + (h - box(h, 32)) * 2.2; a, b, c = (.5 + (tl(flat(*q)) - .5) * .5 for q in ((2, 1), (9, 2), (48, 3))); y = np.linspace(2.3, 0, H)[:, None]; k = ss(.30, .66, (a * .45 + b * .35 + c * .2) * .62 + .20 - cv * .95 + ss(.4, 0, y) * .12); wear = ss(.10, .55, cv + (b - .5) * .25); base = hexc('#8c6a40'); col = mix(base * [.62, .60, .56] * L3(.8 + .35 * b), base * [1.0, .93, .80], L3(wear)); col = mix(col, mix(np.array([.030, .040, .034]), np.array([.085, .140, .112]), L3(ss(.35, .75, c * .5 + b * .5))) * L3(.75 + .5 * a), L3(k * .92)) * L3(np.clip(1 + cv * .9, .45, 1))
g = np.asarray(Image.open(WEB + '/src/dragon.webp').convert('L'), float) / 255 * 2 - 1; hw = g.shape[1] // 2; e = [np.asarray(Image.fromarray(q.astype('f4')).resize((W, H), Image.BOX), float) for q in (g[:, :hw], g[:, hw:])]; gx, gy = (q / (1.02 - abs(q)) for q in e)
rough = np.clip(mix(mix(.47, .33, wear), .74, k) + (c - .5) * .14, 0, 1); l = np.sqrt(gx ** 2 + gy ** 2 + 1); DN = np.stack([gx / l, gy / l, 1 / l], -1) * .5 + .5
MAT['dragon0'] = MAT['dragon1'] = material('Dragon_Bronze', col, rough, mix(1, .30, k), DN)
a, b = noise(512, 3, seed=8), noise(512, 14, 1.3, seed=9); MAT['inner0'] = MAT['inner1'] = material('Pot_Inside', mix(hexc('#4d4030') * L3(.7 + .5 * b), np.array([.10, .17, .135]) * L3(.6 + .8 * a), L3(ss(.4, .65, a * .6 + b * .4))), np.clip(.55 + .3 * a, 0, 1), .55); SIZE['inner0'] = SIZE['inner1'] = .8
# 칠한 인형과 무늬: 쓰인 빛깔을 모두 한 장의 팔레트로 모은다
cols = {}; pal = lambda c: [cols.setdefault(int(v), len(cols)) for v in c]
def quant(c): q = (srgb(np.clip(c, 0, 1)) * 63 + .5).astype(int); return q[:, 0] << 12 | q[:, 1] << 6 | q[:, 2]
for m in GEO['meshes']: m['paint'] = False
for o in GEO['nodes']:
    if o['mat'] in ('paint', 'paintP'): GEO['meshes'][o['mesh']]['paint'] = True
for m in GEO['meshes']:
    if m['paint']: c = arr(m['col'], 'f4').reshape(-1, 3)[arr(m['idx'], 'u4')].reshape(-1, 3, 3).mean(1); u, inv = np.unique(quant(c), return_inverse=True); m['cell'] = np.array(pal(u))[inv.ravel()]
NP = 2 ** math.ceil(math.log2(math.sqrt(len(cols)))); P = np.zeros((NP * NP, 3)); ks = np.array(list(cols)); P[:len(ks)] = np.stack([ks >> 12, ks >> 6 & 63, ks & 63], -1) / 63; p = TMP + '/palette.png'; Image.fromarray((P.reshape(NP, NP, 3) * 255 + .5).astype('u1')).resize((NP * 8, NP * 8), 0).save(p); im = bpy.data.images.load(p); im.name = 'Paint_Palette'; im.pack(); im.filepath = im.filepath_raw = '//palette.png'
MAT['paint'] = MAT['paintP'] = material('Paint', im, .56, 0)

# ── 물체
def usdz():                                                                       # 모서리마다 적힌 법선과 자리표를 꼭짓점으로 묶어 용량을 줄인다
    bpy.utils.expose_bundled_modules(); from pxr import Usd, UsdGeom, UsdUtils, Vt, Sdf
    d = TMP + '/usd'; os.makedirs(d); f = d + '/jagyeongnu.usdc'; outward.fix(); bpy.ops.wm.usd_export(filepath=f, selected_objects_only=True, use_instancing=True, export_textures_mode='NEW', relative_paths=True); st = Usd.Stage.Open(f)
    for p in st.TraverseAll():
        if not p.IsA(UsdGeom.Mesh): continue
        g = UsdGeom.Mesh(p); uv = UsdGeom.PrimvarsAPI(p).GetPrimvar('st') or UsdGeom.PrimvarsAPI(p).GetPrimvar('UVMap'); P = np.array(g.GetPointsAttr().Get(), 'f4'); F = np.array(g.GetFaceVertexIndicesAttr().Get()); N = np.array(g.GetNormalsAttr().Get(), 'f4'); T = np.array(uv.ComputeFlattened(), 'f4')
        if len(N) != len(F) or len(T) != len(F): print('그대로', p.GetPath(), len(N), len(T), len(F)); continue
        k = np.concatenate([F[:, None], np.round(N * 500), np.round(T * 8192)], 1).astype('i8'); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); g.GetPointsAttr().Set(Vt.Vec3fArray.FromNumpy(P[F[i]])); g.GetFaceVertexIndicesAttr().Set(Vt.IntArray.FromNumpy(inv.ravel().astype('i4'))); g.GetNormalsAttr().Set(Vt.Vec3fArray.FromNumpy(N[i])); g.SetNormalsInterpolation('vertex'); uv.GetAttr().Clear(); q = uv; q.Set(Vt.Vec2fArray.FromNumpy(T[i])); q.SetInterpolation('vertex'); q.BlockIndices() if q.IsIndexed() else None
    st.GetRootLayer().Export(d + '/a.usdc'); os.replace(d + '/a.usdc', f); st = None; UsdUtils.CreateNewUsdzPackage(Sdf.AssetPath(f), OUT + '/jagyeongnu.usdz')
AX = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float); A4 = np.eye(4); A4[:3, :3] = AX                                # 화면은 y가 위, Blender는 z가 위
def make(i, key):
    m = GEO['meshes'][i]; P, N, F = arr(m['pos'], 'f4').reshape(-1, 3).astype(float), arr(m['nor'], 'f4').reshape(-1, 3).astype(float), arr(m['idx'], 'u4').reshape(-1, 3).astype(np.int64); q = P[F]; fn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); keep = np.linalg.norm(fn, axis=1) > 1e-13; F, fn, q = F[keep], fn[keep], q[keep]; me = bpy.data.meshes.new(key)
    if 'uv' in m and key.startswith('dragon'): uv = arr(m['uv'], 'f4').reshape(-1, 2)[F].reshape(-1, 2)
    elif m['paint']: c = m['cell'][keep]; uv = np.stack([(c % NP + .5) / NP, 1 - (c // NP + .5) / NP], -1).repeat(3, 0)
    else:
        a = abs(fn).argmax(1); s = SIZE.get(key, .7); g = np.floor(arr(m['gr'], 'f4')[F[:, 0]]).astype(int) if 'gr' in m else np.zeros(len(F), int); fr = (arr(m['gr'], 'f4')[F[:, 0]] % 1) if 'gr' in m else np.zeros(len(F)); rest = np.array([[1, 2], [0, 2], [0, 1]])[a]; w = key.startswith(('wood', 'dark', 'plank')); along = np.where(rest[:, 0] == g, 0, np.where(rest[:, 1] == g, 1, 0)); U, V = np.take_along_axis(rest, along[:, None], 1)[:, 0], np.take_along_axis(rest, 1 - along[:, None], 1)[:, 0]
        if not w: U, V = rest[:, 0], rest[:, 1]
        r = np.arange(len(F)); uv = np.stack([q[r, :, U], q[r, :, V]], -1) / s + (np.stack([fr * 7.3, fr * 3.1], -1)[:, None] if w else 0); uv = uv.reshape(-1, 2)
    me.vertices.add(len(P)); me.vertices.foreach_set('co', (P @ AX.T).astype('f4').ravel()); me.loops.add(len(F) * 3); me.loops.foreach_set('vertex_index', F.ravel().astype('i4')); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, len(F) * 3, 3, dtype='i4')); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.astype('f4').ravel()); me.materials.append(MAT[key]); me.update(); me.validate(clean_customdata=False)
    if len(me.vertices) == len(N): me.normals_split_custom_set_from_vertices((N @ AX.T).astype('f4'))
    return me
from mathutils import Matrix
NAME = {'dae': 'Pot_Large', 'jung': 'Pot_Middle', 'so': 'Pot_Small', 'su': 'Pot_Receiving'}; MESH, tops = {}, {}; root = bpy.data.objects.new('Jagyeongnu', None); SC.collection.objects.link(root)
def group(name, parent):
    if name not in tops: e = bpy.data.objects.new(name, None); SC.collection.objects.link(e); e.parent = parent; tops[name] = e
    return tops[name]
GROUP = {'Water_Pots': ('dae', 'jung', 'so', 'su', 'water', 'feed', 'overflow', 'tower', 'ladder'), 'Float_Rods': ('rod', 'box', 'latch', 'small', 'cup', 'tube', 'tray'), 'Ball_Chute': ('board', 'big', 'spoon', 'lever', 'axle'), 'Bell_Drum_Gong': ('god3', 'bell', 'drum', 'gong', 'stand', 'push'), 'Hour_Wheel': ('god12', 'wheel', 'beam', 'gate', 'flap', 'bellway'), 'Night_Columns': ('colL', 'colR', 'cross', 'bars', 'cage'), 'Seat': ('seat',), 'Seat_Panels': ('panel',)}
where = {p: g for g, L in GROUP.items() for p in L}
for o in GEO['nodes']:
    k = (o['mesh'], o['mat']); MESH.setdefault(k, None); MESH[k] = MESH[k] or make(*k); b = bpy.data.objects.new((NAME.get(o['part'], o['part'] or o['name']) + '_' + o['mat']) if not o['up'] else '_'.join(o['up'] + [o['mat']]), MESH[k]); SC.collection.objects.link(b); b.parent = group(where.get(o['part'], 'Fittings'), root); b.matrix_local = Matrix((A4 @ np.array(o['m'], float).reshape(4, 4).T @ np.linalg.inv(A4)).tolist())
bpy.context.view_layer.update(); print('무리', {k: len(v.children) for k, v in tops.items()}, '팔레트', len(cols)); panels = tops.get('Seat_Panels')
bpy.ops.object.select_all(action='DESELECT'); live = [o for o in bpy.data.objects if o is not panels and o.parent is not panels]
for o in live: o.select_set(True)
if EXPORT:
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT + '/jagyeongnu.glb', use_selection=True, export_image_format='AUTO', export_apply=False); usdz()

# ── .blend에만: 앞판(숨겨 둠), 마루와 벽, 조명, 카메라
if panels: c = bpy.data.collections.new('Seat_Panels (hidden)'); SC.collection.children.link(c); [(SC.collection.objects.unlink(o), c.objects.link(o)) for o in [panels, *panels.children]]; c.hide_render = True; bpy.context.view_layer.layer_collection.children[c.name].hide_viewport = True
c = bpy.data.collections.new('Room'); SC.collection.children.link(c); a, f = noise(512, 2, seed=21), noise(512, 30, 1.1, seed=22); wall = material('Plaster', hexc('#b9ab8e') * L3(.7 + .25 * a + .1 * f), .95, 0)
def plane(name, v, uv, m): me = bpy.data.meshes.new(name); me.from_pydata(v, [], [(0, 1, 2, 3)]); me.uv_layers.new().data.foreach_set('uv', [x for p in uv for x in p]); me.materials.append(m); o = bpy.data.objects.new(name, me); c.objects.link(o); return o
plane('Floor', [(-5.4, -5.2, 0), (5.3, -5.2, 0), (5.3, 2.75, 0), (-5.4, 2.75, 0)], [(0, 0), (9, 0), (9, 7), (0, 7)], MAT['dark']); plane('Wall', [(-5.4, 2.75, 0), (5.3, 2.75, 0), (5.3, 2.75, 5.9), (-5.4, 2.75, 5.9)], [(0, 0), (3, 0), (3, 1.6), (0, 1.6)], wall)
def area(name, e, p, to, col, size): from mathutils import Vector; l = bpy.data.lights.new(name, 'AREA'); l.energy = e; l.color = col; l.size = size; o = bpy.data.objects.new(name, l); o.location = p; o.rotation_euler = (Vector(to) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); c.objects.link(o)
area('Window', 520, (-4.4, -5.4, 5.6), (.5, .8, 1.4), (1, .90, .74), 1.2); area('Fill', 160, (4.6, -4.6, 3.2), (.8, .6, 1.5), (1, .84, .66), 3); w = bpy.data.worlds.new('World'); SC.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.10, .09, .075, 1)
from mathutils import Vector
cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); c.objects.link(cam); cam.location = (-.55, -9.2, 3.1); cam.rotation_euler = (Vector((.38, .7, 2.05)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 38; SC.camera = cam; SC.render.engine = 'CYCLES'; SC.cycles.samples = 64; SC.render.resolution_x, SC.render.resolution_y = 1280, 800; SC.render.filepath = '//'; SC.view_settings.view_transform = 'AgX'; bpy.context.preferences.filepaths.save_version = 0; bpy.ops.object.select_all(action='DESELECT')
if EXPORT: outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/jagyeongnu.blend', compress=True)
if os.environ.get('SHOT'): SC.cycles.samples = 20; SC.cycles.use_denoising = False; SC.render.filepath = os.environ['SHOT']; bpy.ops.render.render(write_still=True)
print('삼각형', sum(len(o.data.polygons) for o in live if o.type == 'MESH'), {e: os.path.getsize(f'{OUT}/jagyeongnu.{e}') for e in ('glb', 'usdz', 'blend') if os.path.exists(f'{OUT}/jagyeongnu.{e}')})
