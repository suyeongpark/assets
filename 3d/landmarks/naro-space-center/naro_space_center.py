"""나로우주센터와 누리호. 모델을 만들고 .glb, .blend, .usdz로 내보낸다.
  python naro_space_center.py [출력 폴더] [glb만 만들려면 glb]      (블렌더 4.5의 파이썬 모듈 bpy가 필요하다)
단위 m, x 동쪽, y 북쪽, z 위. 원점은 제2발사대 가운데의 바닥(해발 약 111m)이다. 땅, 길, 건물의 자리는 web/src/site.bin.gz(prepare_data.py가 만든다)를 읽는다."""
import os, sys, gzip, json, struct
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); OUT = sys.argv[1] if len(sys.argv) > 1 else HERE; ONLY = sys.argv[2] if len(sys.argv) > 2 else ''
import bpy, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
from kit import *
import rocket, pad, center
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
raw = gzip.open(f'{HERE}/web/src/site.bin.gz').read(); n0 = struct.unpack('<I', raw[:4])[0]; D = json.loads(raw[4:4+n0])
def arr(k): t, o, c = D[k+'_']; a = np.frombuffer(raw, {'i2': np.int16, 'u1': np.uint8}[t], c, 4+n0+o); m = D[{'clear': 'near', 'h': 'near'}.get(k, k)]; a = a.reshape(m[-1], m[-2]); return np.cumsum(a.astype(int), 1) if t == 'i2' else a
root = empty('NaroSpaceCenter'); liq = [mat('liq_ker', (.75, .42, .06), 0, .15, .72), mat('liq_lox', (.18, .52, .85), 0, .1, .62)]
R = empty('Rocket', root, (0, 0, pad.BASE)); E = rocket.build(R); pad.build(root, D); center.build(root, D, arr, E)
if ONLY != 'none':
    outward.fix(); bpy.ops.export_scene.gltf(filepath=f'{OUT}/naro_space_center.glb', export_apply=True, export_animations=False, export_yup=True)
if not ONLY:
    outward.fix(); bpy.ops.wm.usd_export(filepath=f'{OUT}/naro_space_center.usdz', export_materials=True, export_animation=False)
    outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/naro_space_center.blend', compress=True)
print({f: os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT) if f.startswith('naro_space_center.') and not f.endswith('.py')}); print('면', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
