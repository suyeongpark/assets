"""청계천 상류(청계광장~삼일교, 그 아래는 간단히)를 실제 크기로 만든다. 1단위 = 1m, x 동쪽, y 북쪽, 길 높이가 0.
  python cheonggyecheon.py            모델 파일(.glb, .usdz, .blend)과 web/src/stream.json을 만든다
  SHOT="x,y,z,tx,ty,tz,lens;…"        그 자리에서 찍어 shotN.png로 남긴다.  EXPORT=0  파일을 만들지 않는다"""
import json, math, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Vector
import kit, shape
from kit import mat, group, part, PARTS, ROOT, MAT, OBJ, IMG
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
t0 = time.time(); HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('OUT', HERE); os.makedirs(HERE+'/web/src', exist_ok=True); shape.export()
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; SC.unit_settings.system = 'METRIC'
kit.pictures(); import mural; mural.atlas()
for a in (dict(n='Ashlar', img='ashlar', bump='ashlar_n', rough=.86), dict(n='Granite', img='granite', rough=.78), dict(n='White', c=(.95, .95, .95), img='granite', rough=.75), dict(n='Pave', img='paving', bump='paving_n', rough=.82), dict(n='Flag', img='flag', bump='flag_n', rough=.8), dict(n='Bed', img='bed', bump='bed_n', rough=.7), dict(n='Rock', img='rock', bump='rock_n', rough=.88), dict(n='Old', img='old', bump='old_n', rough=.9), dict(n='OldSlab', c=(.80, .79, .76), img='flag', bump='flag_n', rough=.85),
          dict(n='Dark', c=(.10, .105, .115), img='granite', rough=.35), dict(n='Concrete', c=(.70, .70, .69), img='granite', rough=.9), dict(n='RedEarth', c=(1., .78, .66), img='earth', rough=.95), dict(n='Soil', c=(.32, .30, .20), img='earth', rough=1.), dict(n='Bank', c=(.24, .33, .13), img='earth', rough=1.),
          dict(n='Asphalt', c=(.075, .076, .08), rough=.92), dict(n='Rail', c=(.035, .036, .04), metal=.6, rough=.42), dict(n='Metal', c=(.20, .205, .21), metal=.7, rough=.5), dict(n='Steel', c=(.55, .57, .59), metal=.85, rough=.32), dict(n='Wood', c=(.30, .17, .085), rough=.75), dict(n='Spiral', c=(.80, .79, .74), metal=.1, rough=.42),
          dict(n='Lamp', c=(.95, .9, .8), emit=(1, .80, .50), rough=.4), dict(n='Globe', c=(.92, .88, .80), emit=(1, .80, .50), rough=.4), dict(n='Warm', c=(.95, .8, .6), emit=(1, .48, .12), rough=.4), dict(n='Cool', c=(.9, .92, .95), emit=(.55, .75, 1), rough=.4), dict(n='Tile', img='tiles', rough=.30), dict(n='Figure', img='procession', rough=.35, cut=True), dict(n='Lantern', vcol=True, rough=.6)): mat(**a)
root = group('Cheonggyecheon', 'Cheonggyecheon')
for g in [f'C{i}' for i in range(6)]+['Far', 'Plaza', 'Tower', 'Falls', 'Mojeon', 'Gwangtong', 'Foot', 'Gwanggyo', 'Jangtong', 'Samil', 'Festival']: group(g, 'Cheonggyecheon', 'Cheonggyecheon')
import canyon, bridges, plaza, lantern
st = canyon.build(); bridges.build(); foot = plaza.build(); mural.build(); lantern.build(); [p.done() for p in PARTS.values()]
D = json.load(open(HERE+'/web/src/stream.json')); D['steps'] = [[int(a)]+[round(float(v), 3) for v in q] for a, *q in st]; D['plaza'] = dict(end=round(float(foot), 3), pool=plaza.POOL, tower=plaza.TOWER, yn=[round(float(plaza.YN(x)), 2) for x in range(-42, 79, 2)], ys=[round(float(plaza.YS(x)), 2) for x in range(-42, 79, 2)], yc=[round(float(plaza.yc(x)), 3) for x in range(-4, 64)]); D['lamps'] = [[round(float(s), 1), int(o)] for s, o in canyon.LAMPS]
open(HERE+'/web/src/stream.json', 'w').write(json.dumps(D, separators=(',', ':')))
bpy.context.view_layer.update(); tri = {}
for o in OBJ: tri[o.name.split('.')[0]] = tri.get(o.name.split('.')[0], 0)+sum(len(p.vertices)-2 for p in o.data.polygons)
print('물체', len(OBJ), '삼각형', sum(tri.values()), sorted(tri.items(), key=lambda k: -k[1])[:22], round(time.time()-t0), '초', flush=True)
def save():
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in OBJ+list(ROOT.values())]; bpy.context.view_layer.objects.active = root
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT+'/cheonggyecheon.glb', use_selection=True, export_apply=True, export_vertex_color='MATERIAL'); bpy.ops.wm.usd_export(filepath=OUT+'/cheonggyecheon.usdz', selected_objects_only=True); print('내보냄', [(n, os.path.getsize(f'{OUT}/cheonggyecheon.{n}')) for n in ('glb', 'usdz')], flush=True)
if os.environ.get('EXPORT') != '0': save()
# ── .blend에만 있는 주변: 땅, 물, 가까운 건물, 하늘과 카메라 (모델 파일에는 들어가지 않는다)
from canyon import W, sweep
import json as _j
group('Around', 'Surroundings'); mat('Street', (.16, .16, .165), rough=.95); mat('House', (.52, .50, .47), rough=.8); mat('Glass', (.10, .14, .18), metal=.4, rough=.15); mat('Water', (.02, .05, .045), rough=.05, alpha=.55); ss = np.unique(np.r_[np.arange(0, shape.L, 6.), shape.L]); i = ss.astype(int)
sweep('Around', 'Water', ss, [(shape.TS[i]-1.4, shape.WATER[i]), (shape.TN[i]+1.4, shape.WATER[i])]); sweep('Around', 'Street', ss, [(shape.HN[i]+.36, -.03), (np.maximum(60, shape.HN[i]), -.03), (200, -.03)]); sweep('Around', 'Street', ss, [(-200, -.03), (-60, -.03), (-shape.HS[i]-.36, -.03)]); part('Around', 'Street').box((-161, 1.5, -.08), (478, 400, .1))
for h, known, yr, P, _id in shape.CITY['buildings']:
    P = np.array(P, float).reshape(-1, 2)/10; c = P.mean(0)
    if len(P) > 2 and np.hypot(c[0]-400, c[1]) < 700: part('Around', 'Glass' if h > 600 else 'House').prism(P, 0, h/10, bottom=False)
[p.done() for p in PARTS.values() if p.g == 'Around']; C = ROOT['Around'].users_collection[0]
w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0]); ramp.color_ramp.elements[0].color = (.62, .74, .86, 1); ramp.color_ramp.elements[1].color = (.10, .25, .55, 1); ramp.color_ramp.elements[1].position = .7; bg.inputs[1].default_value = .9
L = bpy.data.lights.new('Sun', 'SUN'); L.angle = .01; L.energy = 3.6; L.color = (1, .93, .82); so = bpy.data.objects.new('Sun', L); C.objects.link(so); so.rotation_euler = Vector((-.35, -.55, .75)).to_track_quat('Z', 'Y').to_euler()
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 6000; cam.data.clip_start = .05
look = lambda p, t, lens: (setattr(cam, 'location', p), setattr(cam, 'rotation_euler', (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler()), setattr(cam.data, 'lens', lens)); V0 = ((120, -4, 3.2), (76, 2, -2), 24)
r = SC.render; r.engine = 'BLENDER_EEVEE_NEXT'; SC.eevee.taa_render_samples = 16; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'; r.resolution_x, r.resolution_y = 1200, 800; look(*V0)
for i, s in enumerate(os.environ.get('SHOT', '').split(';')):
    if s: v = [float(x) for x in s.split(',')]; look(v[:3], v[3:6], v[6]); r.filepath = f'{OUT}/shot{i}.png'; bpy.ops.render.render(write_still=True)
if os.environ.get('EXPORT') != '0': look(*V0); bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/cheonggyecheon.blend', compress=True); print('blend', os.path.getsize(OUT+'/cheonggyecheon.blend'))
