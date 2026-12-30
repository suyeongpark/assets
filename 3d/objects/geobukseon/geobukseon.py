"""거북선(전라좌수영 귀선과 통제영 귀선)과 판옥선. 모델을 만들고 .glb, .blend, .usdz로 내보낸다.
  python geobukseon.py [출력 폴더] [glb만 만들려면 glb]      (블렌더 4.5의 파이썬 모듈 bpy가 필요하다)
단위 m. 배의 가운데 밑바닥이 원점이고 +x가 뱃머리다. 이름 끝의 A는 전라좌수영 귀선, B는 통제영 귀선에만 있는 것이다."""
import os, sys, json, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); OUT = sys.argv[1] if len(sys.argv) > 1 else HERE; ONLY = sys.argv[2] if len(sys.argv) > 2 else ''
import bpy, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
from kit import *
import hull, upper, carve, gear, panok, skin
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
t0 = time.time(); MAT = {}
def mat(n, img=None, c=(1, 1, 1), rough=.75, metal=0., scale=1., emit=0.):
    m = bpy.data.materials.new(n); m.use_nodes = True; T = m.node_tree; b = T.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; m.use_backface_culling = n not in ('sail', 'flag'); MAT[n] = m; vc = T.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
    mul = T.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1; T.links.new(vc.outputs['Color'], mul.inputs['A']); mul.inputs['B'].default_value = (*c, 1)
    if img: t = T.nodes.new('ShaderNodeTexImage'); t.image = img; T.links.new(t.outputs['Color'], mul.inputs['B'])
    T.links.new(mul.outputs['Result'], b.inputs['Base Color'])
    if emit: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = emit
    return m
W = skin.image('wood', skin.wood()); W2 = skin.image('wood_dark', skin.wood()*[.66, .60, .56]); PN = skin.image('panel', skin.wood()*[1.06, .98, .86])
for n, i, r in (('wood', W, .82), ('wood2', W2, .8), ('grain_end', W2, .9), ('panel', PN, .8), ('oar', W, .7), ('roof', skin.image('roof', skin.hexroof()), .8), ('sail', skin.image('sail', skin.cloth()), .92)): mat(n, i, rough=r)
mat('iron', skin.image('iron', skin.metal((.13, .12, .115), (.20, .085, .035), .50)), rough=.6, metal=.55); mat('bronze', skin.image('bronze', skin.metal((.42, .27, .105), (.10, .22, .16), .62)), rough=.42, metal=.85)
for n, c, r in (('paint', (1, 1, 1), .62), ('flag', (1, 1, 1), .9), ('cloth', (1, 1, 1), .95), ('rope', (.34, .25, .14), .95), ('mat', (.46, .36, .17), .95), ('straw', (.50, .38, .17), .95), ('paper', (.62, .56, .42), .9), ('clay', (.115, .070, .045), .38), ('hide', (.52, .40, .24), .7), ('drum', (.33, .050, .030), .5), ('char', (.02, .017, .015), .95)): mat(n, None, c, r)
mat('lantern', None, (.80, .55, .28), .9, emit=.8)
root = empty('Geobukseon'); sh = empty('Ship', root); A = empty('Ship_A', sh); B = empty('Ship_B', sh); C = empty('Common', sh)
PARTS = hull.build(None)+upper.build()+[upper.spike_mesh(upper.spikes())]+gear.build(); da, ma = carve.dragon(); db, mb = carve.turtle(); PARTS += [da, carve.ghost(), db, carve.tail()]+panok.build(); P = {p.name: p for p in PARTS}; O = {}
def put(n, parent, loc=(0, 0, 0), new=None, rot=0.):
    """같은 메시를 여러 자리에 놓는다"""
    if n not in O: O[n] = bake(P[n], MAT, parent); o = O[n]
    else: o = bpy.data.objects.new(new or n, O[n].data); bpy.context.scene.collection.objects.link(o); o.parent = parent
    o.name = new or n; o.location = to_bpy(loc); o.rotation_euler = (0, 0, rot); return o
for n in ('Shield_A', 'RoofR_A', 'RoofL_A', 'Head_A', 'Ghost', 'Flag_A'): put(n, A, (-9.6, gear.FLAGY+.62, 0) if n[:4] == 'Flag' else (0, 0, 0))
for n in ('Shield_B', 'RoofR_B', 'RoofL_B', 'Head_B', 'Flag_B'): put(n, B, (-9.6, gear.FLAGY+.62, 0) if n[:4] == 'Flag' else (0, 0, 0))
for n in ('Hull', 'Deck', 'Bow', 'Cabins', 'Stores', 'Gear', 'Tail', 'Steps', 'Spikes', 'Deck3'): put(n, C)
FIT = {'Rudder': gear.RUD, 'Anchor': gear.ANCHOR, 'Windlass': gear.WIND}
for n, q in FIT.items(): put(n, C, q)
for i in (0, 1): put(f'Mast{i}', C, (gear.MASTS[i], gear.STEP[i], 0)); put(f'Sail{i}', C, (gear.MASTS[i], gear.STEP[i], 0))
OARS = [hull.OARS_A, hull.OARS_B]; PORT_A = [(hull.BEAMS[i]+hull.BEAMS[i+1])/2 for i in range(2, 12)]; SET = [2, None, 1, 3, 0, None, 2, 1, None, 3]        # 포 구멍 열 가운데 여섯에 포를 놓는다(행록의 좌우 여섯). 나머지는 사수의 자리
for i, q in enumerate(gear.LAMPS): put('Lamp', C, q, f'Lamp{i}')
def fit(par, set_oar, ports, tag, y=None):
    """노와 총통을 제자리에"""
    for s, k in ((1, 'R'), (-1, 'L')):
        for i, x in enumerate(set_oar):
            for n in ('OarBlade', 'OarHandle', 'OarPin'): put(n, par, (x, float(hull.deck(x))+gear.PIV, s*(float(hull.gun(x))+.10)), f'{n}_{tag}{k}{i}', 0 if s > 0 else pi)
        for i, (x, g) in enumerate(ports):
            if g is not None: yaw = np.arctan((hull.half(x+.1)-hull.half(x-.1))/.2); put(f'Gun{g}', par, (x, float(upper.base(x))+upper.PORTY if y is None else y(x), s*(float(hull.half(x))+(.10 if y is None else .30))), f'Gun{g}_{tag}{k}{i}', -s*(pi/2+yaw*0))
fit(A, OARS[0], list(zip(PORT_A, SET)), 'A')
pk = empty('Panokseon', root, (0, 0, -19)); [put(n, pk, new=n+'_P') for n in ('Hull', 'Deck', 'Bow')]; put('Panok', pk); put('Rudder', pk, gear.RUD, 'Rudder_P')
for i in (0, 1): d = .5; put(f'Mast{i}', pk, (gear.MASTS[i], panok.top(gear.MASTS[i])+d, 0), f'Mast{i}_P'); put(f'Sail{i}', pk, (gear.MASTS[i], panok.top(gear.MASTS[i])+d+.3, 0), f'Sail{i}_P')
fit(pk, OARS[0], [((hull.BEAMS[i]+hull.BEAMS[i+1])/2, g) for i, g in ((10, 1), (8, 2), (6, 0), (4, 1), (2, 3))], 'P', lambda x: panok.top(x)+.05+gear.AXIS)
put('Target', root, (4, 0, 30))
# 화면에서 쓰는 수치
json.dump(dict(mouth=[ma.round(3).tolist(), mb.round(3).tolist()], step=[round(v, 4) for v in gear.STEP], mast=gear.MAST, masts=gear.MASTS, sails=[gear.sail_shape(i) for i in (0, 1)], oars=[[round(x, 3) for x in o] for o in OARS], ports=[round(x, 3) for x in PORT_A], set=SET, holesA=upper.HOLES_A, holesB=upper.HOLES_B, lids=upper.LIDS, axis=round(gear.AXIS, 4), porty=upper.PORTY, up=upper.UP, piv=gear.PIV, uph=panok.UPH, rud=np.round(gear.RUD, 3).tolist(), rdir=np.round(gear.RDIR, 4).tolist(), anchor=gear.ANCHOR.tolist(), wind=gear.WIND.tolist(), torch=gear.TORCH, lamps=gear.LAMPS, drum=gear.DRUM[0], flagy=gear.FLAGY, guns=[[*v] for v in gear.GUNS.values()], spikes=upper.spikes().round(3).tolist()), open(f'{HERE}/web/src/ship.json', 'w'), separators=(',', ':'), ensure_ascii=False)
# 조각은 면이 많아 모양이 달라 보이지 않을 만큼 줄인다
bpy.context.view_layer.update()
for n, r in (('Head_A', .21), ('Head_B', .23), ('Ghost', .30)):
    o = O[n]; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = r; bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()), preserve_all_data_layers=True, depsgraph=bpy.context.evaluated_depsgraph_get()); old = o.data; o.modifiers.clear(); o.data = me; bpy.data.meshes.remove(old); me.name = n; me.validate()
# 바꿔 볼 부재(통제영 귀선의 윗몸, 3층설의 윗갑판)는 다른 장면에 담는다. 첫 장면을 열면 전라좌수영 귀선(2층설)과 판옥선만 보인다
main = bpy.context.scene; main.name = 'Geobukseon'; alt = bpy.data.scenes.new('Variants'); B.parent = O['Deck3'].parent = None
for o in [B, *B.children, O['Deck3']]: main.collection.objects.unlink(o); alt.collection.objects.link(o)
bpy.context.view_layer.update(); print('만들기', round(time.time()-t0), '초, 면', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), '메시', len(bpy.data.meshes))
outward.fix(); bpy.ops.export_scene.gltf(filepath=f'{OUT}/geobukseon.glb', export_apply=False, export_animations=False, export_yup=True, export_image_format='JPEG', export_jpeg_quality=86, export_vertex_color='ACTIVE', export_all_vertex_colors=False, use_active_scene=False)
def pack(path):
    """점의 빛깔을 32비트 실수에서 16비트 정수로 바꿔 파일을 줄인다"""
    import struct
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+n]); raw = b[28+n:]; col = {p['attributes']['COLOR_0'] for m in j['meshes'] for p in m['primitives'] if 'COLOR_0' in p['attributes']}; swap = {}
    for i in col:
        a = j['accessors'][i]
        if a['componentType'] != 5126: continue
        v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0)+a.get('byteOffset', 0); k = int(a['type'][3]); c = np.frombuffer(raw, np.float32, a['count']*k, o).reshape(-1, k)[:, :3]; swap[a['bufferView']] = (np.round(np.clip(np.c_[c, np.ones(len(c))], 0, 1)*65535)).astype('<u2').tobytes(); a.update(componentType=5123, normalized=True, type='VEC4'); a.pop('min', None); a.pop('max', None); a.pop('byteOffset', None)
    out = bytearray()
    for i, v in enumerate(j['bufferViews']): d = swap.get(i) or raw[v.get('byteOffset', 0):v.get('byteOffset', 0)+v['byteLength']]; v['byteOffset'] = len(out); v['byteLength'] = len(d); out += d; out += b'\0'*(-len(out) % 4)
    j['buffers'] = [{'byteLength': len(out)}]; t = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); t += b' '*(-len(t) % 4); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28+len(t)+len(out))+struct.pack('<I4s', len(t), b'JSON')+t+struct.pack('<I4s', len(out), b'BIN\0')+bytes(out))
pack(f'{OUT}/geobukseon.glb')

if ONLY == 'glb': sys.exit()
# ── .blend: 해와 카메라를 더해 담는다
from mathutils import Vector
bpy.ops.outliner.orphans_purge(do_recursive=True); w = bpy.data.worlds.new('하늘'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (.45, .62, .85, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = .7
l = bpy.data.lights.new('해', 'SUN'); l.energy = 3.2; l.angle = .01; so = bpy.data.objects.new('해', l); so.rotation_euler = (.75, .15, .6); c = bpy.data.cameras.new('카메라'); c.lens = 40; c.clip_end = 2000; co = bpy.data.objects.new('카메라', c); co.location = to_bpy((27, 10, 34)); co.rotation_euler = (Vector(to_bpy((0, 4.5, 0)))-co.location).to_track_quat('-Z', 'Y').to_euler()
for q in (main, alt): q.world = w; q.camera = co; q.collection.objects.link(so); q.collection.objects.link(co); q.render.resolution_x, q.render.resolution_y = 1600, 1000
bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/geobukseon.blend', compress=True)
# ── .usdz: 전라좌수영 귀선 한 척만 담는다. usdz의 재질은 점의 빛깔을 곱하지 못하므로, 나무는 짙고 옅은 세 가지 그림으로 나누고 칠한 조각은 색표 그림에서 빛깔을 읽는다
for o in [so, co, pk, *pk.children, O['Target']]: main.collection.objects.unlink(o)
LEV = (.62, .82, 1.02); N8 = 12; TINT = ('wood', 'wood2', 'grain_end', 'panel', 'oar'); PAL = ('paint', 'flag', 'cloth')
g = (np.arange(N8)+.5)/N8; pal = np.zeros((N8*4, N8*N8*4, 3))
for r in range(N8):
    for q in range(N8):
        for b in range(N8): pal[b*4:b*4+4, (r*N8+q)*4:(r*N8+q)*4+4] = g[r]**2, g[q]**2, g[b]**2
def usd_mat(n, img, rough, metal, c=None):
    m = bpy.data.materials.new('U_'+n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; m.use_backface_culling = False
    if img: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    elif c: b.inputs['Base Color'].default_value = (*c, 1)
    return m
P1 = skin.image('palette', pal); NEW = {}
SRC = {'wood': skin.wood(), 'wood2': skin.wood()*[.66, .60, .56], 'panel': skin.wood()*[1.06, .98, .86]}
for n, m in MAT.items():
    b = m.node_tree.nodes['Principled BSDF']; r, k = b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value
    if n in TINT: a = SRC[{'oar': 'wood', 'grain_end': 'wood2'}.get(n, n)]; NEW[n] = [usd_mat(f'{n}{i}', skin.image(f'{n}{i}', a*v), r, k) for i, v in enumerate(LEV)]
    elif n in PAL: NEW[n] = [usd_mat(n, P1, r, k)]
    else: t = [q for q in m.node_tree.nodes if q.type == 'TEX_IMAGE']; mx = [q for q in m.node_tree.nodes if q.type == 'MIX'][0]; NEW[n] = [usd_mat(n, t[0].image if t else None, r, k, tuple(mx.inputs['B'].default_value[:3]))]
for me in {o.data for o in main.collection.objects if o.type == 'MESH'}:
    nl, nf = len(me.loops), len(me.polygons); vi = np.empty(nl, int); me.loops.foreach_get('vertex_index', vi); col = np.empty(len(me.vertices)*4, np.float32); me.color_attributes['Col'].data.foreach_get('color', col); col = col.reshape(-1, 4)[:, :3]; st = np.empty(nf, int); me.polygons.foreach_get('loop_start', st); mi = np.empty(nf, int); me.polygons.foreach_get('material_index', mi); fc = np.add.reduceat(col[vi], st)/np.diff(np.r_[st, nl])[:, None]; uv = np.empty(nl*2, np.float32); me.uv_layers['UVMap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); fi = np.repeat(np.arange(nf), np.diff(np.r_[st, nl])); out = np.zeros(nf, int); names = [m.name for m in me.materials]; me.materials.clear(); base_ = 0
    for i, n in enumerate(names):
        s = mi == i; L = NEW[n]
        for m in L: me.materials.append(m)
        if len(L) > 1: lum = fc[:, 0]; out[s] = base_+np.abs(lum[s, None]-np.array(LEV)).argmin(1)
        else: out[s] = base_
        if n in PAL: q = np.clip((np.sqrt(np.clip(fc, 0, 1))*N8).astype(int), 0, N8-1); u = np.c_[((q[:, 0]*N8+q[:, 1])*4+2)/(N8*N8*4), (q[:, 2]*4+2)/(N8*4)]; e = s[fi]; uv[e] = u[fi][e]
        base_ += len(L)
    me.polygons.foreach_set('material_index', out); me.uv_layers['UVMap'].data.foreach_set('uv', uv.ravel()); me.uv_layers.remove(me.uv_layers['Edge']); me.color_attributes.remove(me.color_attributes['Col'])
bpy.context.view_layer.update(); outward.fix(); bpy.ops.wm.usd_export(filepath=f'{OUT}/geobukseon.usdz', export_materials=True, export_animation=False, export_custom_properties=False, convert_world_material=False)
print({e: os.path.getsize(f'{OUT}/geobukseon.{e}') for e in ('glb', 'blend', 'usdz')})
