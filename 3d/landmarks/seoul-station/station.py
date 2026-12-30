"""서울역 일대(옛 서울역사, 새 역사, 철길과 열차, 서울로7017, 역 광장, 서울스퀘어)를 실제 크기로 만든다. 1단위 = 1m, x 동쪽, y 북쪽, 역 광장이 높이 0.
  python station.py                   모델 파일(.glb, .usdz, .blend)과 web/src/nav.json을 만든다
  SHOT="x,y,z,tx,ty,tz,lens;…"        그 자리에서 찍어 OUT 폴더의 shotN.png로 남긴다.  EXPORT=0  파일을 만들지 않는다.  ONLY=old,new  그 부분만 만든다"""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
from mathutils import Vector
import kit
from kit import mat, group, part, PARTS, ROOT, OBJ, FLOOR, WALL
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
t0 = time.time(); HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('OUT', HERE); os.makedirs(HERE+'/web/src', exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; SC.unit_settings.system = 'METRIC'; kit.pictures()
glow = (1, .78, .48)
for a in (dict(n='Brick', img='brick', bump='brick_n', rough=.88), dict(n='Granite', img='granite', rough=.80), dict(n='GraniteIn', c=(1., .97, .90), img='granite', rough=.62), dict(n='Joint', c=(.36, .33, .29), rough=.9), dict(n='OldFloor', c=(.86, .84, .80), img='granite', rough=.34), dict(n='InlayRed', c=(.34, .10, .075), rough=.32), dict(n='InlayBlack', c=(.055, .055, .06), rough=.30), dict(n='InlayPale', c=(.80, .74, .62), rough=.32),
          dict(n='Slate', img='slate', rough=.72), dict(n='Copper', c=(.17, .33, .285), metal=.25, rough=.62), dict(n='Lead', c=(.30, .32, .33), metal=.3, rough=.6), dict(n='Green', c=(.055, .16, .125), rough=.5), dict(n='Dark', c=(.105, .052, .030), rough=.42), dict(n='Iron', c=(.045, .05, .052), metal=.5, rough=.5), dict(n='Brass', c=(.62, .42, .16), metal=.9, rough=.32), dict(n='Awning', c=(.30, .42, .42), rough=.2, alpha=.45),
          dict(n='Pane', c=(.05, .07, .085), metal=.1, rough=.10), dict(n='PaneWarm', c=(.10, .10, .09), rough=.10, emit=glow), dict(n='PaneArch', c=(.06, .08, .09), rough=.10, emit=glow), dict(n='PaneDome', c=(.08, .09, .10), rough=.12, emit=glow), dict(n='PaneIn', c=(.70, .76, .78), rough=.3, emit=(.9, .95, 1)), dict(n='PaneSky', c=(.74, .82, .90), rough=.3, emit=(.8, .9, 1)), dict(n='Dial', c=(.92, .90, .83), rough=.5, emit=glow), dict(n='Ink', c=(.02, .02, .022), rough=.6), dict(n='Stained', vcol=True, rough=.25),
          dict(n='White', c=(.84, .83, .80), rough=.72), dict(n='Lamp', c=(.95, .92, .84), emit=glow, rough=.35), dict(n='Tube', c=(.93, .95, .97), emit=(.85, .94, 1), rough=.4), dict(n='Hall', img='hall', rough=.26), dict(n='Pave', img='paving', rough=.80), dict(n='Plat', c=(.92, .92, .92), img='paving', rough=.78), dict(n='Concrete', img='concrete', rough=.9), dict(n='Wall', c=(1.06, 1.05, 1.02), img='concrete', rough=.7), dict(n='Panel', c=(.70, .72, .73), metal=.35, rough=.42), dict(n='PanelDark', c=(.115, .125, .135), metal=.3, rough=.45),
          dict(n='Steel', c=(.56, .58, .60), metal=.8, rough=.36), dict(n='Paint', c=(.86, .87, .87), rough=.42), dict(n='Rubber', c=(.03, .031, .034), rough=.7), dict(n='Glass', c=(.10, .15, .17), rough=.06, metal=.1), dict(n='GlassClear', c=(.30, .46, .46), rough=.05, alpha=.26), dict(n='GlassRoof', c=(.45, .58, .62), rough=.08, alpha=.34), dict(n='Frost', c=(.80, .87, .88), rough=.35, alpha=.62), dict(n='Track', img='track', rough=.95), dict(n='Ballast', img='ballast', rough=.96), dict(n='Rail', c=(.42, .38, .34), metal=.85, rough=.34),
          dict(n='Yellow', c=(.86, .62, .06), rough=.7), dict(n='Navy', c=(.028, .065, .16), rough=.5), dict(n='Blue', c=(.045, .20, .52), rough=.45), dict(n='Red', c=(.62, .045, .04), rough=.45), dict(n='Letter', c=(.93, .93, .92), rough=.5, emit=(1, 1, 1)), dict(n='Screen', c=(.02, .022, .028), rough=.25), dict(n='Wood', c=(.42, .25, .13), rough=.55), dict(n='Seat', c=(.10, .125, .15), rough=.55), dict(n='Tint', vcol=True, rough=.6), dict(n='Bronze', c=(.16, .115, .07), metal=.75, rough=.45), dict(n='Tactile', c=(.78, .56, .10), rough=.8),
          dict(n='TBody', vcol=True, metal=.12, rough=.30), dict(n='TGlass', c=(.02, .025, .03), rough=.08), dict(n='TLight', vcol=True, rough=.3, emit=(1, 1, 1)), dict(n='TWin', c=(.05, .06, .07), rough=.1, emit=glow), dict(n='Planter', c=(.70, .70, .68), img='concrete', rough=.75), dict(n='Soil', c=(.13, .10, .065), rough=1.), dict(n='BlueLight', c=(.55, .72, .95), emit=(.10, .32, 1), rough=.4), dict(n='Tower', c=(.42, .235, .165), rough=.55)): mat(**a)
TOP = 'Seoul Station'; root = group(TOP); ONLY = os.environ.get('ONLY', 'old,new,yard,trains,sky,plaza').split(',')
for m, gs in dict(old=('Old', 'OldIn'), new=('New', 'Roof', 'Hall', 'Mart'), yard=('Yard', 'Shed', 'Under'), trains=('Trains',), sky=('Seoullo',), plaza=('Plaza', 'Tower')).items(): [group(g, TOP) for g in gs if m in ONLY]
import importlib
MODS = dict(old='old', new='new', yard='yard', trains='trains', sky='sky7017', plaza='plaza'); EXTRA = {}
for m in ONLY: r = importlib.import_module(MODS[m]).build(); r and EXTRA.update(r)
[p.done() for p in PARTS.values()]
if set(ONLY) >= set(MODS):
    import old, sky7017; EXTRA['clocks'] = old.HANDS; EXTRA['line'] = sky7017.line(EXTRA['deck'], WALL); json.dump(dict(floor=FLOOR, wall=WALL, **EXTRA), open(HERE+'/web/src/nav.json', 'w'), separators=(',', ':')); print('nav', os.path.getsize(HERE+'/web/src/nav.json'), len(FLOOR), len(WALL))
bpy.context.view_layer.update(); tri, seen = {}, {}
for o in OBJ: k = o.name.split('.')[0]; n = seen.setdefault(o.data.name, 0) or sum(len(p.vertices)-2 for p in o.data.polygons); seen[o.data.name] = n; tri[k] = tri.get(k, 0)+n
print('물체', len(OBJ), '삼각형', sum(tri.values()), '저장되는 삼각형', sum(seen.values()), sorted(tri.items(), key=lambda k: -k[1])[:24], round(time.time()-t0), '초', flush=True)
N = 'seoul_station'
if os.environ.get('EXPORT') != '0':
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in OBJ+list(ROOT.values())]; bpy.context.view_layer.objects.active = root
    outward.fix(); bpy.ops.export_scene.gltf(filepath=f'{OUT}/{N}.glb', use_selection=True, export_apply=True, export_vertex_color='MATERIAL'); bpy.ops.wm.usd_export(filepath=f'{OUT}/{N}.usdz', selected_objects_only=True); print('내보냄', [(e, os.path.getsize(f'{OUT}/{N}.{e}')) for e in ('glb', 'usdz')], flush=True)
# ── .blend에만 있는 하늘, 해, 땅, 카메라 (모델 파일에는 들어가지 않는다)
C = bpy.data.collections.new('Surroundings'); SC.collection.children.link(C)
w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0]); ramp.color_ramp.elements[0].color = (.62, .74, .86, 1); ramp.color_ramp.elements[1].color = (.10, .25, .55, 1); ramp.color_ramp.elements[1].position = .7; bg.inputs[1].default_value = .9
L = bpy.data.lights.new('Sun', 'SUN'); L.angle = .01; L.energy = 3.6; L.color = (1, .93, .82); so = bpy.data.objects.new('Sun', L); C.objects.link(so); so.rotation_euler = Vector((.55, -.45, .75)).to_track_quat('Z', 'Y').to_euler()
me = bpy.data.meshes.new('Ground'); PL = json.load(open(HERE+'/web/src/plan.json'))['yard']; out = [(-700, -1100), (900, -1100), (900, 900), (-700, 900)]; me.from_pydata([(*p, -.02) for p in out+[tuple(p) for p in PL]], [], kit.tris(out, [PL])); me.materials.append(bpy.data.materials.new('Street')); me.materials[0].diffuse_color = (.2, .2, .2, 1); me.materials[0].use_nodes = True; me.materials[0].node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.16, .16, .165, 1); C.objects.link(bpy.data.objects.new('Ground', me))
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); C.objects.link(cam); SC.camera = cam; cam.data.clip_end = 6000; cam.data.clip_start = .05
if os.environ.get('LIGHT'):      # 안을 찍을 때 잠깐 쓰는 등
    for q in os.environ['LIGHT'].split(';'): v = [float(x) for x in q.split(',')]; l = bpy.data.lights.new('t', 'POINT'); l.energy = v[3]; l.shadow_soft_size = 1; o = bpy.data.objects.new('t', l); o.location = v[:3]; C.objects.link(o)
look = lambda p, t, lens: (setattr(cam, 'location', p), setattr(cam, 'rotation_euler', (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler()), setattr(cam.data, 'lens', lens)); V0 = ((172, 84, 20), (84, 128, 9), 30)
r = SC.render; r.engine = 'BLENDER_EEVEE_NEXT'; SC.eevee.taa_render_samples = 12; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'; r.resolution_x, r.resolution_y = 1200, 800; look(*V0)
for i, s in enumerate(os.environ.get('SHOT', '').split(';')):
    if s: v = [float(x) for x in s.split(',')]; look(v[:3], v[3:6], v[6]); r.filepath = f'{OUT}/shot{i}.png'; bpy.ops.render.render(write_still=True)
if os.environ.get('EXPORT') != '0': look(*V0); bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{N}.blend', compress=True); print('blend', os.path.getsize(f'{OUT}/{N}.blend'))
