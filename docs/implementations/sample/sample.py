import bpy, gzip, json, os, sys
import numpy as np
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../3d/shared')); import outward      # 뒤집힌 면 바로잡기
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else HERE)
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene

def mat(name, color, rough=.8, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
def mesh(name, V, F, m): d = bpy.data.meshes.new(name); d.from_pydata(V, [], F); d.materials.append(m); d.update(); return d
def put(name, d, x, y, z, turn=0): o = bpy.data.objects.new(name, d); o.location = (x, y, z); o.rotation_euler[2] = turn; SC.collection.objects.link(o); return o
def box(w, d, h): return [(x*w/2, y*d/2, z*h) for z in (0, 1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]

STONE = mat('Stone', (.52, .50, .46)); post = mesh('Post', *box(.4, .4, 3), STONE)
model = [put('Base', mesh('Base', *box(12, 8, .6), STONE), 0, 0, 0)] + [put(f'Post{i}', post, -5+i*2.5, -3, .6) for i in range(5)]      # 기둥 다섯이 메시 하나를 함께 쓴다

def pack(path, arrays, **info):                 # 화면의 readPack이 읽는 묶음
    T = {'u1': 'uint8', 'i1': 'int8', 'u2': 'uint16', 'i2': 'int16', 'u4': 'uint32', 'i4': 'int32', 'f4': 'float32'}; head, blobs, at = dict(info), [], 0
    for name, (t, a) in arrays.items():
        a = np.asarray(a, T[t]).ravel(); b = a.tobytes(); b += b' '*(-len(b) % 4); head[name] = [t, at, int(a.size)]; blobs.append(b); at += len(b)
    js = json.dumps(head, separators=(',', ':'), ensure_ascii=False).encode(); js += b' '*(-len(js) % 4)
    open(path, 'wb').write(gzip.compress(np.uint32(len(js)).tobytes()+js+b''.join(blobs), 9, mtime=0))
pack(OUT+'/scene.bin.gz', {'posts': ('f4', [o.location for o in model[1:]])}, name='예제')

bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in model]; bpy.context.view_layer.objects.active = model[0]
outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT+'/sample.glb', use_selection=True, export_apply=True)
outward.fix(); bpy.ops.wm.usd_export(filepath=OUT+'/sample.usdz', selected_objects_only=True)
bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/sample.blend', compress=True)
