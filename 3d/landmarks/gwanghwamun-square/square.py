"""광화문 광장. 1 단위 = 1m, z가 위, y가 북쪽(궁궐 축), 원점은 광화문의 가운데.
  실행: python square.py [내보낼 폴더]    환경 변수: PREVIEW=이름,이름|all  NOEXPORT=1  CACHE=폴더  COARSE=2
  필요: pip install bpy==4.5.*  (외부 모델과 무늬 그림을 쓰지 않는다)"""
import os
for k in ('OPENBLAS', 'VECLIB_MAXIMUM', 'OMP'): os.environ.setdefault(k+('_THREADS' if 'MAX' in k else '_NUM_THREADS'), '1')      # 작은 곱셈이 많아 한 줄기로 도는 편이 훨씬 빠르다
import gate, monuments, plaza, landmarks, cast, slim, garden
from kit import *
from site_plan import *
from gate import lhall
import sys; sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
SQUARE, NEAR = coll('Square'), coll('Landmarks')
def put(g, name, c=SQUARE, at=(0, 0, 0), sc=1.): return place(g.mesh(name), (*sq(at[0], at[1]), at[2]), TILT, sc, c, name)
gate.build_gate()
put(monuments.yi_base(), 'YiBase'); put(monuments.sejong_base(), 'SejongBase', at=(*KING, 0));  put(monuments.instruments(), 'Instruments')
for (a, b), m, F in monuments.pillars():
    l = (*sq(KING[0]+a, KING[1]+b), 0); place(m, l, TILT, c=SQUARE); [place(f, l, TILT+q*pi/2, c=SQUARE) for q, f in enumerate(F)]
def patina(n):      # 동상 재질: 정점 색(움푹한 곳이 어둡다)을 바탕색에 곱한다
    m = MAT[n]; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    if not b.inputs['Base Color'].links:
        c = b.inputs['Base Color'].default_value[:]; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[6].default_value = c; nt.links.new(a.outputs[0], x.inputs[7]); nt.links.new(x.outputs[2], b.inputs['Base Color'])
    return m
for n in ('YiCast', 'SejongCast'): s = 'BronzeDark' if n[0] == 'Y' else 'BronzeGold'; b = MAT[s].node_tree.nodes['Principled BSDF']; mat(n, tuple(b.inputs['Base Color'].default_value)[:3], b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value)
def statue(names, at):
    for n in names: o = cast.cast(n, lambda m: patina('YiCast' if m == 'BronzeDark' else 'SejongCast'), SQUARE); o.location = (*sq(at[0], at[1]), at[2]); o.rotation_euler.z = TILT
if not os.environ.get('NOCAST'): statue(('YiHead', 'YiBody'), (0, 0, 10.5)); statue(('SejongHead', 'SejongBody', 'Book', 'Screen'), (*KING, 3.3))
for f, n in ((plaza.floor, 'Floor'), (plaza.haechi, 'Haechi'), (plaza.pit, 'Pit'), (plaza.subway, 'Subway'), (plaza.furniture, 'Furniture')): put(f(), n)
garden.build(put, place, SQUARE, TILT)
for n in ('sejong', 'government', 'museum', 'embassy', 'kt', 'kyobo', 'ilmin', 'donga', 'towers'): put(getattr(landmarks, n)(), n.capitalize(), NEAR)
u, v = uv(97.6, -601.1); g = lhall(7.6, 7.6, 'h', .7, 3.4); g.box('Granite', (-6, -6, 0), (6, 6, .12)); put(g, 'Bigak', NEAR, (u, v, 0))
print('삼각형', {c.name: tris(c.objects) for c in (PALACE, SQUARE, NEAR)}, round(time.time()-T0, 1), flush=True)
# ── 내보내기
def export():
    for o in SC.objects: o.select_set(o.name in PALACE.objects or o.name in SQUARE.objects or o.name in NEAR.objects)
    outward.fix(); bpy.ops.export_scene.gltf(filepath=f'{OUT}/gwanghwamun_square.glb', use_selection=True, export_image_format='AUTO', export_apply=False, export_extras=False, export_vertex_color='MATERIAL'); slim.slim(f'{OUT}/gwanghwamun_square.glb', lambda n: n.startswith('Win') or n == 'RoofGlass'); bpy.ops.wm.usd_export(filepath=f'{OUT}/gwanghwamun_square.usdz', selected_objects_only=True, use_instancing=True, export_materials=True); slim.slim_usd(f'{OUT}/gwanghwamun_square.usdz', {n for n, m in MAT.items() if not any(x.type == 'TEX_IMAGE' for x in m.node_tree.nodes)}, dict(YiCast=(.13, .108, .083), SejongCast=(.46, .31, .145))); print('내보냄', [(f, os.path.getsize(f'{OUT}/gwanghwamun_square.{f}')) for f in ('glb', 'usdz')], flush=True)
def plan():      # 화면(web)이 함께 쓰는 자리: 화분과 분수 구멍, 물길
    import json
    f = lambda L: [[round(float(c), 2) if not isinstance(c, str) else c for c in p] for p in L]
    json.dump(dict(planters=f(plaza.planters()), myeong=f(plaza.myeong()), tunnel=f(plaza.tunnel()), hangul=f(plaza.hangul()), han=plaza.HAN28, tun=plaza.TUNNEL, chan=plaza.CHAN, chw=plaza.CHW, strip=plaza.STRIP, circle=plaza.CIRCLE, decks=plaza.DECKS, pit=[*PIT_C, 7.4], subway=[[*map(lambda c: round(c, 1), uv(x, y))] for n, x, y, a in SUBWAY if n != '9'], big=[round(c, 1) for c in uv(97.6, -601.1)], row=ROW, core=CORE, stair=STAIR, deep=[DEEP, GSTEP, GTREAD], hall=HALLBOX, tri=garden.TRI, names=[n[:2] for n in garden.NATIONS]), open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'web/src/plan.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
plan()
if not NOEXPORT: export()
# ── 둘레의 땅과 집, 산: 화면 자료(prepare_data.py)를 읽어 .blend에만 넣는다
def around():
    import gzip, json
    raw = gzip.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'web/src/scene.bin.gz')).read(); n = int.from_bytes(raw[:4], 'little'); h = json.loads(raw[4:4+n]); A = lambda k: np.frombuffer(raw, h[k][0], h[k][2], 4+n+h[k][1])
    def mesh(name, v, f, m): me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.materials.append(MAT[m]); me.uv_layers.new(name='UVMap'); place(me, (0, 0, 0), c=AROUND)
    v = A('gv').reshape(-1, 2)*.05; k = A('gk'); t = A('gi').reshape(-1, 3); road = k[t[:, 0]]; zs = lambda x, y: GATE*(lambda q: q*q*(3-2*q))(np.clip((y-np.interp(x, [p[0] for p in KERB], [p[1] for p in KERB])-14)/44, 0, 1)) if -240 < x < 240 and y < 60 else (GATE if y >= 60 and -300 < x < 256 and y < 850 else 0)
    Z = [zs(x, y)-.015 for x, y in v]; V = [(x, y, z) for (x, y), z in zip(v.tolist(), Z)]
    for i, m in enumerate(('Slab', 'Asphalt', 'Lawn', 'Soil', 'Water')): q = t[road == i]; mesh('Ground_'+m, V, q.tolist(), m) if len(q) else None
    for r in ROADS:      # 찻길
        P = np.array(r['path'], float); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; n_ = np.stack([-d[:, 1], d[:, 0]], 1); w = half(r)+2.6; k_ = len(P); mesh('Road', [(*p, -.10) for p in np.concatenate([P-n_*w, P+n_*w]).tolist()], [[i, i+1, k_+i+1, k_+i] for i in range(k_-1)], 'Asphalt')
    nb, bv, bh = A('bn'), A('bv').reshape(-1, 2)*.1, A('bh')*.1; V, F, a = [], [], 0
    for c, H in zip(nb.tolist(), bh.tolist()): P = bv[a:a+c].tolist(); a += c; b = len(V); V += [(*p, z) for z in (-1, H) for p in P]; F += [[b+i, b+(i+1) % c, b+c+(i+1) % c, b+c+i] for i in range(c)]+[list(range(b+c, b+2*c))]
    mesh('Buildings', V, F, 'LightPanel'); X, Y, T = A('tx'), A('ty'), A('tz')*.1; w = len(X); mesh('Mountains', [(x, y, T[j*w+i]-(6 if T[j*w+i] < 2 else 0)) for j, y in enumerate(Y.tolist()) for i, x in enumerate(X.tolist())], [[j*w+i, j*w+i+1, j*w+w+i+1, j*w+w+i] for j in range(len(Y)-1) for i in range(w-1)], 'Hill')
mat('Hill', (.065, .10, .042), .95); around()
w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0]); e = ramp.color_ramp.elements; e[0].color = (.60, .72, .86, 1); e[1].color = (.10, .25, .56, 1); e[1].position = .7; bg.inputs[1].default_value = .85
L = bpy.data.lights.new('Sun', 'SUN'); L.energy = 3.6; L.angle = .01; L.color = (1, .94, .85); o = bpy.data.objects.new('Sun', L); AROUND.objects.link(o); o.rotation_euler = Vector((-.55, .55, -.75)).to_track_quat('-Z', 'Y').to_euler()
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 20000; cam.data.clip_start = .3
r = SC.render; r.engine = 'BLENDER_EEVEE_NEXT'; SC.eevee.taa_render_samples = 12; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'
# 이름: (카메라 u v z, 바라보는 곳 u v z, 렌즈)
SHOTS = dict(day=((-26, -92, 24), (2, 30, 9), 28), yi=((7, -13, 3.0), (0, 0, 9.2), 24), ship=((-4.4, -9.4, 3.6), (0, -2.4, 2.2), 32), sejong=((-6, 194, 3), (0, 213, 5.6), 32), tools=((-4, 180, 2.6), (1.5, 192, 1.6), 30), haechi=((3, 128, 14), (-3, 70, -2), 26), pit=((-14, 300, 5), (-32, 320, 1), 26), hall=((5, 128, 8), (-70, 180, 15), 22), gov=((-20, 330, 6), (-130, 430, 34), 24), east=((-30, 20, 30), (80, 40, 34), 20), kt=((-20, 60, 20), (80, 180, 24), 20), ilmin=((22, -80, 5), (56, -128, 12), 28), west=((20, -70, 20), (-80, -40, 38), 22), top=((60, -160, 190), (0, 130, 0), 28), gate=((-6, 440, 4), (-2, 552, 9), 30), stair=((-30, 124, 3), (-80, 128, 8), 24), floor=((-14, 30, 16), (-24, 66, 0), 24), pillar=((-9, 240, 3), (0, 222, 3), 26), relief=((-34, 140, 6), (-54, 149, 9.5), 34), side=((9, -4, 4.5), (0, 0, 3.6), 30), garden=((-17, 226, 3), (-37, 243, 2.6), 24), stones=((-34, 224, 1.8), (-39, 232, 2.4), 26), stairs=((-39.7, 280, 2.2), (-39.7, 262, -1.6), 24), hall2=((-41, 254, -3.5), (-31, 232, -3.6), 20), gtop=((-30, 215, 30), (-34, 245, 0), 24))
def shot(n):
    a, b, lens = SHOTS[n]; a, b = Vector((*sq(a[0], a[1]), a[2])), Vector((*sq(b[0], b[1]), b[2])); cam.location = a; cam.rotation_euler = (b-a).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens
if PREVIEW:
    for n in (SHOTS if PREVIEW == 'all' else PREVIEW.split(',')): shot(n); r.resolution_x, r.resolution_y = 1000, 640; r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 85; r.filepath = f'{os.environ["PDIR"]}/b_{n}.jpg'; bpy.ops.render.render(write_still=True)
else:      # 내 컴퓨터의 경로를 .blend에 남기지 않는다. 앞의 긴 값은 버퍼에 남은 글자를 덮는다
    shot('day'); r.filepath = '//'
    for im in bpy.data.images:
        for o in [im, *im.packed_files]:
            for v in ('/'*1000, '//'+im.name+'.jpg'): o.filepath = v
    for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'
    bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/gwanghwamun_square.blend', compress=True)
print('끝', round(time.time()-T0, 1), flush=True)
