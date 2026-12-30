"""명동성당(1898)과 둘레의 언덕을 실제 크기로 만든다. 1단위 = 1m, x 정문에서 제단 쪽, y 제단을 바라볼 때 왼쪽, 앞마당이 높이 0.
  python myeongdong_cathedral.py      모델 파일(.glb, .usdz, .blend)과 화면이 쓰는 web/src/scene.bin.gz, nav.json, 그림들을 만든다
  BAKE=1  안의 간접광(web/src/light.bin.gz)도 다시 셈한다
  SHOT="x,y,z,tx,ty,tz,lens;…"        그 자리에서 찍어 OUT 폴더의 shotN.png로 남긴다.  EXPORT=0  파일을 만들지 않는다.  ONLY=outside,inside  그 부분만 만든다"""
import importlib, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Vector
import kit, glass
from kit import mat, group, PARTS, ROOT, OBJ, FLOOR, WALL
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
t0 = time.time(); HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('OUT', HERE); WEB = HERE+'/web/src'; os.makedirs(WEB, exist_ok=True); N = 'myeongdong_cathedral'
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; SC.unit_settings.system = 'METRIC'; kit.pictures(); kit.save('glass', np.asarray(glass.paint()).astype(float)/255, 86)
warm = (1, .76, .46)
for a in (dict(n='BrickRed', img='red', bump='brick_n', rough=.88), dict(n='BrickGray', img='gray', bump='brick_n', rough=.86), dict(n='BrickIn', img='grayin', bump='brick_n', rough=.84), dict(n='BrickRib', c=(.86, .86, .86), img='grayin', bump='brick_n', rough=.84), dict(n='BrickHall', c=(1.0, .90, .86), img='red', bump='brick_n', rough=.88), dict(n='BrickNew', c=(.86, .74, .68), img='red', bump='brick_n', rough=.9),
          dict(n='Granite', c=(.90, .88, .84), img='granite', rough=.82), dict(n='Marble', c=(.86, .84, .80), rough=.35), dict(n='Pave', img='paving', rough=.86), dict(n='Tile', img='tile', rough=.34), dict(n='Plaster', c=(.86, .835, .78), rough=.92), dict(n='White', c=(.86, .855, .84), rough=.6), dict(n='Dial', c=(.80, .86, .86), rough=.35, emit=(1, .95, .85)), dict(n='Ink', c=(.02, .025, .035), rough=.5),
          dict(n='Copper', c=(.80, .86, .76), img='copper', rough=.72), dict(n='CopperGreen', c=(.115, .22, .175), rough=.6, metal=.2), dict(n='CopperSeam', c=(.19, .285, .21), rough=.7), dict(n='CopperDark', c=(.095, .105, .095), rough=.62, metal=.25), dict(n='Scale', c=(.72, .78, .68), img='scale', rough=.7), dict(n='Slate', c=(.30, .32, .335), img='scale', rough=.75), dict(n='Iron', c=(.035, .038, .04), rough=.5, metal=.5), dict(n='Brass', c=(.66, .44, .15), rough=.28, metal=.9), dict(n='Gold', c=(.80, .56, .18), rough=.3, metal=.85), dict(n='Bronze', c=(.20, .135, .075), rough=.42, metal=.8), dict(n='Steel', c=(.58, .60, .61), rough=.35, metal=.8),
          dict(n='Wood', c=(1, .95, .9), img='wood', rough=.5), dict(n='Pew', c=(.42, .24, .17), img='wood', rough=.32), dict(n='WoodDark', c=(.24, .15, .11), img='wood', rough=.55), dict(n='DoorRed', c=(.17, .035, .028), rough=.45), dict(n='Dark', c=(.012, .012, .013), rough=.9), dict(n='Carpet', c=(.30, .03, .035), rough=.98), dict(n='Cloth', c=(.88, .87, .83), rough=.95), dict(n='Paint', vcol=True, rough=.55), dict(n='Pipe', c=(.70, .71, .70), rough=.24, metal=.92),
          dict(n='Stained', img='glass', rough=.18, both=True), dict(n='PaneWarm', c=(.05, .055, .06), rough=.12, emit=warm), dict(n='Pane', c=(.06, .08, .09), rough=.08, metal=.1), dict(n='Lamp', c=(1, .93, .80), rough=.3, emit=warm), dict(n='Crystal', c=(.84, .82, .76), rough=.08, metal=.35), dict(n='Wax', c=(.93, .89, .78), rough=.5), dict(n='CandleRed', c=(.62, .04, .04), rough=.2, emit=(1, .2, .08)), dict(n='CandleBlue', c=(.08, .16, .62), rough=.2, emit=(.3, .45, 1)), dict(n='Flame', c=(1, .8, .4), rough=.5, emit=(1, .62, .22)),
          dict(n='Concrete', c=(.80, .79, .77), img='concrete', rough=.9), dict(n='Grass', c=(.10, .15, .05), rough=1.), dict(n='Soil', c=(.15, .115, .08), rough=1.), dict(n='Road', c=(.115, .117, .122), rough=.95), dict(n='Leaf', vcol=True, rough=.85, both=True), dict(n='Bark', c=(.16, .12, .09), rough=.95), dict(n='Tint', vcol=True, rough=.7), dict(n='Skin', c=(.62, .42, .30), rough=.7), dict(n='BlueCloth', c=(.12, .24, .50), rough=.95), dict(n='BrownCloth', c=(.28, .17, .10), rough=.95), dict(n='Star', c=(1, .86, .5), rough=.4, emit=(1, .8, .4))): mat(**a)
TOP = 'Myeongdong Cathedral'; root = group(TOP); MODS = dict(outside=('Out', 'Glass', 'Hands'), inside=('In', 'InOrgan'), yard=('Yard', 'Bishop', 'Hall', 'Around', 'Ground', 'Belfry', 'Xmas')); ONLY = os.environ.get('ONLY', ','.join(MODS)).split(','); EXTRA = {}
for m in ONLY: [group(g, TOP) for g in MODS[m]]
for m in ONLY: r = importlib.import_module(m).build(); r and EXTRA.update(r); print(m, round(time.time()-t0), '초', flush=True)
[p.done() for p in PARTS.values()]; bpy.context.view_layer.update(); tri, seen = {}, {}
for o in OBJ: k = o.name.split('.')[0]; n = seen.setdefault(o.data.name, 0) or sum(len(p.vertices)-2 for p in o.data.polygons); seen[o.data.name] = n; tri[k] = tri.get(k, 0)+n
print('물체', len(OBJ), '삼각형', sum(tri.values()), '저장되는 삼각형', sum(seen.values()), sorted(tri.items(), key=lambda k: -k[1])[:22], round(time.time()-t0), '초', flush=True)
if os.environ.get('PACK') != '0' and set(ONLY) >= set(MODS): import pack; outward.fix(); pack.save(WEB, OBJ, EXTRA)
if os.environ.get('BAKE'): import light; light.bake(WEB, OBJ, EXTRA['lamps'], EXTRA['rings'])      # 안의 간접광. 안의 모양을 바꾸었을 때만 다시 셈한다
if os.environ.get('EXPORT') != '0':      # 둘레의 단순한 건물(Around)은 용량이 커서 화면과 .blend에만 둔다
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in [*OBJ, *ROOT.values()] if 'Around' not in (o.name, o.parent and o.parent.name)]; bpy.context.view_layer.objects.active = root
    outward.fix(); bpy.ops.export_scene.gltf(filepath=f'{OUT}/{N}.glb', use_selection=True, export_apply=True, export_vertex_color='MATERIAL'); bpy.ops.wm.usd_export(filepath=f'{OUT}/{N}.usdz', selected_objects_only=True); print('내보냄', [(e, os.path.getsize(f'{OUT}/{N}.{e}')) for e in ('glb', 'usdz')], flush=True)
# ── .blend에만 있는 하늘, 해, 땅, 카메라 (모델 파일에는 들어가지 않는다)
C = bpy.data.collections.new('Surroundings'); SC.collection.children.link(C)
w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0]); ramp.color_ramp.elements[0].color = (.62, .74, .86, 1); ramp.color_ramp.elements[1].color = (.10, .25, .55, 1); ramp.color_ramp.elements[1].position = .7; bg.inputs[1].default_value = .9
L = bpy.data.lights.new('Sun', 'SUN'); L.angle = .01; L.energy = 3.6; L.color = (1, .93, .82); so = bpy.data.objects.new('Sun', L); C.objects.link(so); so.rotation_euler = Vector([float(v) for v in os.environ.get('SUN', '-.45,-.62,.66').split(',')]).to_track_quat('Z', 'Y').to_euler()
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); C.objects.link(cam); SC.camera = cam; cam.data.clip_end = 6000; cam.data.clip_start = .05
if os.environ.get('LIGHT'):      # 안을 찍을 때 잠깐 쓰는 등
    for q in os.environ['LIGHT'].split(';'): v = [float(x) for x in q.split(',')]; l = bpy.data.lights.new('t', 'POINT'); l.energy = v[3]; l.shadow_soft_size = 1; o = bpy.data.objects.new('t', l); o.location = v[:3]; C.objects.link(o)
look = lambda p, t, lens: (setattr(cam, 'location', p), setattr(cam, 'rotation_euler', (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler()), setattr(cam.data, 'lens', lens)); V0 = ((-34, -30, 7), (18, 0, 17), 26)
r = SC.render; r.engine = 'BLENDER_EEVEE_NEXT'; SC.eevee.taa_render_samples = 12; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'; r.resolution_x, r.resolution_y = [int(v) for v in os.environ.get('SIZE', '1200,800').split(',')]; look(*V0)
for i, s in enumerate(os.environ.get('SHOT', '').split(';')):
    if s: v = [float(x) for x in s.split(',')]; look(v[:3], v[3:6], v[6]); r.filepath = f'{OUT}/shot{i}.png'; bpy.ops.render.render(write_still=True)
if os.environ.get('EXPORT') != '0': look(*V0); bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{N}.blend', compress=True); print('blend', os.path.getsize(f'{OUT}/{N}.blend'))
