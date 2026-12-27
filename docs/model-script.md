# 모델 스크립트

모델은 파이썬 스크립트가 `bpy`(Blender의 파이썬 모듈)로 만듭니다. 손으로 고친 `.blend`는 다시 만들 수 없으므로, 고칠 것은 언제나 스크립트에서 고칩니다.

## 산출물

| 파일 | 담는 것 | 한도 |
|---|---|---|
| `.glb` | 주인공과 바로 둘레. three.js, Unity, Godot용 | 20,000,000바이트 |
| `.usdz` | 위와 같음. 맥과 아이폰에서 바로 보기 | 20,000,000바이트 |
| `.blend` | 전체와 조명, 카메라 | 20,000,000바이트 |
| `web/src/`의 자료 | 화면에서만 쓰는 배치, 지형, 작은 모델 | 페이지 용량에 포함 |

사람, 자동차, 자세한 나무, 하늘처럼 공용 모듈이 그리는 것은 모델 파일에 넣지 않습니다. 화면에만 있는 것은 README에 적습니다.

## 가장 작은 예

받침 하나와 기둥 다섯을 만들고, 모델 셋과 화면용 자료를 내보냅니다. 그대로 실행됩니다.

```python
import bpy, gzip, json, os, sys
import numpy as np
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
bpy.ops.export_scene.gltf(filepath=OUT+'/sample.glb', use_selection=True, export_apply=True)
bpy.ops.wm.usd_export(filepath=OUT+'/sample.usdz', selected_objects_only=True)
bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=OUT+'/sample.blend', compress=True)
```

실행은 `python sample.py` 또는 `python sample.py 출력폴더`입니다.

## 화면으로 넘기는 두 가지 방법

**1. `.glb`를 그대로 넣기.** 모델 하나가 주인공인 작은 페이지에 맞습니다.

```js
import glb from '../../sample.glb?gz';
import { loadGlb } from '../../../../shared/stage.js';
const model = (await loadGlb(glb, true)).scene;
```

이때는 빌드에 `.glb`가 필요하므로 `package.json`에 내려받는 명령을 둡니다. → [`get-model.js`](shared/stage-and-controls.md#빌드-설정)

**2. 배열을 묶어 넣기(`scene.bin.gz`).** 자리 목록, 지형 격자, 정점처럼 숫자가 많은 페이지에 맞습니다. 정점을 `u2`나 `i2`로 줄여 담을 수 있어 용량이 작고, Releases의 파일 없이도 빌드됩니다. 위 예의 `pack`이 묶고 `readPack`이 풉니다.

```js
import raw from './scene.bin.gz?b64';
import { readPack } from '../../../../shared/stage.js';
const { D, A, rows } = await readPack(raw);
D.name;                       // '예제'
A('posts');                   // Float32Array
rows('posts', 3).map(([x, y, z]) => [x, z, -y]);      // 화면 좌표로
```

형은 `u1` `i1` `u2` `i2` `u4` `i4` `f4`입니다. 배열은 4바이트 경계에 맞춰 넣어야 합니다.

## 용량 줄이기

효과가 큰 순서입니다.

1. 되풀이되는 부재를 메시 하나로 만들고 여러 번 놓습니다. 기와, 난간, 창, 기둥이 여기에 듭니다.
2. 보이지 않는 면을 만들지 않습니다. 땅에 묻힌 밑면, 붙어 있는 두 물체의 맞닿은 면입니다.
3. 둥근 것의 분할 수를 크기에 맞춥니다. 멀리서만 보는 것은 8각이면 됩니다.
4. 텍스처를 1024 이하로 하고 JPEG로 담습니다.
5. 정점 색으로 되는 것은 텍스처를 만들지 않습니다.

## 내보내기 전에

- 면의 방향(법선)이 바깥을 향하는지 봅니다. 뒤집히면 화면에서 뚫려 보입니다.
- 거의 겹친 두 면은 멀리서 깜박입니다. 5mm 넘게 띄우거나 하나로 합칩니다. 큰 모델일수록 더 띄웁니다.
- 음의 배율로 뒤집은 물체는 엔진에 따라 면이 뒤집혀 보입니다. 되도록 메시를 뒤집어 새로 만듭니다.
- 셰이더로만 만든 재질은 `.glb`와 `.usdz`에 담기지 않습니다. 이미지로 굽거나 정점 색으로 넣습니다.
- 내보낸 `.glb`와 `.usdz`를 빈 Blender에 다시 불러와 봅니다.
- `.blend`에 컴퓨터 안의 경로가 남지 않았는지 봅니다. → [검수 목록](checklist.md#파일)

## 바깥 자료 다듬기

지도나 지형 자료는 따로 `prepare_data.py`에서 다듬어 `data/`에 작은 파일로 저장하고, 모델 스크립트는 그것만 읽게 합니다. 그러면 인터넷 없이도 모델을 다시 만들 수 있습니다. 원자료는 저장소에 넣지 않고, 받는 방법을 README에 적습니다.
