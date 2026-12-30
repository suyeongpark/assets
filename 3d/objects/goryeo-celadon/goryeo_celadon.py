"""청자 상감운학문 매병을 만들고 .glb, .usdz, .blend로 내보낸다. 1 단위 = 1m.
   무늬(pattern.py)와 유약의 빛깔을 그림으로 구워 넣는다. 사진이나 스캔은 쓰지 않는다.
   python goryeo_celadon.py            FAST=1이면 작은 그림으로 빨리 만든다. OUT=폴더, SHOT=그림.png"""
import math
import os
import sys
import tempfile
import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import pattern                                                     # noqa: E402
from pottery import cracks, fbm                                    # noqa: E402
from shape import POT                                              # noqa: E402
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기

OUT, FAST = os.environ.get('OUT', HERE), bool(os.environ.get('FAST'))
TMP, TAU = tempfile.mkdtemp(), 2 * math.pi
bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene

# ── 그림: 가로는 각, 세로는 입술에서 굽까지 잰 길이
W = 1024 if FAST else 4096
H = int(W * POT.S / (TAU * 12.25))
S = (np.arange(H) + .5) / H * POT.S
RS = np.maximum(POT.r(S), .3)
TH = (np.arange(W) + .5) / W * TAU


def raster(segs, reach):
    """양끝의 굵기가 다른 짧은 선들까지의 거리(cm). segs: [각0, s0, 각1-각0, s1, 반지름0, 반지름1, 덧값]"""
    D = np.full((H, W), reach, 'f4')
    E = np.zeros((H, W), 'f4')
    k = H / POT.S
    for t0, s0, dt, s1, r0, r1, ex in segs:
        m = max(r0, r1) + reach
        y0, y1 = max(0, int((min(s0, s1) - m) * k)), min(H, int((max(s0, s1) + m) * k) + 2)
        if y1 <= y0:
            continue
        r = RS[y0:y1]
        mt = m / r.min()
        x0, x1 = int((min(t0, t0 + dt) - mt) / TAU * W), int((max(t0, t0 + dt) + mt) / TAU * W) + 2
        x1 = min(x1, x0 + W)
        ix = np.arange(x0, x1)
        px = ((ix + .5) / W * TAU - t0)[None] * r[:, None]
        py = (S[y0:y1] - s0)[:, None]
        vx, vy = (dt * r)[:, None], s1 - s0
        h = np.clip((px * vx + py * vy) / (vx * vx + vy * vy + 1e-9), 0, 1)
        d = np.hypot(px - vx * h, py - vy * h) - (r0 + (r1 - r0) * h)
        ix %= W
        old = D[y0:y1, ix]
        b = d < old
        D[y0:y1, ix] = np.where(b, d, old)
        if ex:
            E[y0:y1, ix] = np.where(b, ex, E[y0:y1, ix])
    return D, E


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, k):
    return a + (b - a) * k[..., None]


motifs, strokes = pattern.build()


def on_pot(col):
    for x0, s0, x1, s1, r0, r1, c, m in strokes[strokes[:, 6] == col]:
        th = motifs[int(m), 0]
        a, b = th + x0 / float(POT.r(s0)), th + x1 / float(POT.r(s1))
        yield a, s0, b - a, s1, r0, r1, 0


# 유약: glaze.js와 같은 식. 빛이 유리층을 지나는 만큼 빛깔이 짙어진다
ABSORB, HAZE = np.array([1.46, .90, .98]), np.array([.215, .255, .235])


def glaze(low, thick, white=0., black=0.):
    path = thick * 2.12 * (1 - .64 * white)
    return low * np.exp(-ABSORB * path[..., None]) + HAZE * ((1 - np.exp(-.30 * path)) * (1 - .8 * black))[..., None]


T3, S3 = np.meshgrid(TH, S)
RR = RS[:, None]
XYZ = np.stack([RR * np.sin(T3), POT.h(S)[:, None] * np.ones_like(T3), RR * np.cos(T3)], -1).astype('f4')
big, midn, grain = fbm(XYZ * [.16, .38, .16] + 3), fbm(XYZ * .9 + 11), fbm(XYZ * 9)
a = np.unwrap(np.arctan2(*np.diff(POT.out, axis=0).T[::-1]))
bend = np.interp(S, POT.s[4:-5], (a[8:] - a[:-8]) / (8 * POT.s[1]))[:, None]
thick = .34 * (1 + (big - .5) * .75 + (midn - .5) * .4)
thick *= 1 + 2.6 * ss(.25, 1.6, bend) * (S3 < 4)
thick *= 1 + 1.1 * ss(.12, .7, bend) * (S3 > 20)
thick *= 1 - .72 * ss(.35, 2.2, -bend) * (1 - ss(1.2, 1.9, S3))
thick *= .5 + .5 * ss(0, 1.55, S3)
thick *= 1 + .35 * ss(POT.S - 9, POT.S - 2, S3)
px = POT.S / H
dW, dB = (raster(on_pot(c), .06)[0] for c in (0, 1))
C = cracks(POT, .05, POT.S - .2, seed=5, fine=.42, coarse=1.05, tries=60000)
dC, st = raster([(c[0], c[1], c[2] - c[0], c[3], c[4], c[4], max(c[5], .001)) for c in C], .04)
cov = lambda d, w=px: np.clip(.5 - d / w, 0, 1)
cB = cov(dB)
cW = cov(dW) * (1 - cB)
low = np.array([.465, .455, .425]) * (.90 + .20 * grain)[..., None]
low = mix(low, low * [1.10, .98, .93], ss(.50, .64, big))
low = mix(low, np.array([.90, .865, .765]) * (.95 + .1 * grain)[..., None], cW * .93)
low = mix(low, np.array([.026, .027, .025]), cB * .95)
col = glaze(low, thick, cW, cB)
cr = cov(dC) * (.45 + .55 * np.clip(st, 0, 1))
col = mix(col, col * .62 * .55 + np.array([.21, .15, .09]) * .45, np.clip(cr * .8, 0, .6))
bare = ss(POT.S - .34, POT.S - .10, S3 + (midn - .5) * .34)
col = mix(col, np.array([.43, .36, .28]) * (.8 + .35 * grain)[..., None], bare)


def image(name, rgb, data=False, fmt='JPEG', q=90):
    h, w = rgb.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    v = np.clip(rgb, 0, 1)
    if data:
        img.colorspace_settings.name = 'Non-Color'
    else:
        v = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055)
    px_ = np.ones((h, w, 4), 'f4')
    px_[..., :3] = v[::-1]
    img.pixels.foreach_set(px_.ravel())
    img.file_format = fmt
    img.filepath_raw = f"{TMP}/{name}.{'jpg' if fmt == 'JPEG' else 'png'}"
    SC.render.image_settings.quality = q
    img.save(quality=q)
    out = bpy.data.images.load(img.filepath_raw)
    out.name = name
    if data:
        out.colorspace_settings.name = 'Non-Color'
    bpy.data.images.remove(img)
    out.pack()
    return out


def material(name, color, rough, normal=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']

    def tex(img, slot):
        t = n.new('ShaderNodeTexImage')
        t.image = img
        l.new(t.outputs[0], slot)
        return t
    if hasattr(color, 'shape'):
        tex(image(name + '_color', color), b.inputs['Base Color'])
    else:
        b.inputs['Base Color'].default_value = (*color, 1)
    if hasattr(rough, 'shape'):                                    # G 거칠기, R 유약의 윤
        sep = n.new('ShaderNodeSeparateColor')
        t = n.new('ShaderNodeTexImage')
        t.image = image(name + '_orm', rough, True)
        l.new(t.outputs[0], sep.inputs[0])
        l.new(sep.outputs[1], b.inputs['Roughness'])
    else:
        b.inputs['Roughness'].default_value = rough
    b.inputs['IOR'].default_value = 1.5
    if normal is not None:
        k = n.new('ShaderNodeNormalMap')
        tex(image(name + '_normal', normal, True), k.inputs['Color'])
        l.new(k.outputs[0], b.inputs['Normal'])
    return m


# 겉의 일렁임과 잔금의 얕은 골
k = max(1, W // 2048)
hgt = (fbm(XYZ[::k, ::k] * [.9, 2.2, .9] + 5) * .010 + fbm(XYZ[::k, ::k] * 6) * .0010 - cov(dC, px * 2)[::k, ::k] * .0006).astype('f4')
gx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) / (2 * TAU * RR[::k] / (W / k))
gy = np.gradient(hgt, POT.S / (H / k), axis=0)
nn = np.stack([-gx, gy, np.ones_like(gx)], -1)
nn /= np.linalg.norm(nn, axis=-1, keepdims=True)
rough = np.stack([np.ones_like(bare), .17 + .06 * midn + .62 * bare, np.zeros_like(bare)], -1)[::k * 2, ::k * 2]
outer = material('Celadon_Glaze', col, rough, nn * .5 + .5)
# 속과 바닥: 무늬 없이 유약만
n = 256 if FAST else 1024
Y, X = np.meshgrid(np.arange(n) / n, np.arange(n) / n, indexing='ij')
q = np.stack([np.sin(X * TAU) * 6, Y * 40, np.cos(X * TAU) * 6], -1)
plain = np.array([.465, .455, .425]) * (.88 + .24 * fbm(q * 5))[..., None]
inside = material('Celadon_Inside', glaze(plain, .22 * (.8 + .4 * fbm(q * .5))), .30)
f = ss(.10, .135, Y + (fbm(q * .6) - .5) * .03) * (1 - ss(.26, .30, Y))
spur = np.zeros_like(X)
for i in range(3):
    spur = np.maximum(spur, ss(.035, .025, np.hypot((X - .2 - i / 3) * 6, Y - .08)))
under = material('Celadon_Foot', mix(mix(np.array([.43, .36, .28]), np.array([.66, .64, .58]), spur) * (.8 + .35 * fbm(q * 6))[..., None], glaze(plain, .2 * np.ones_like(X)), np.clip(ss(.17, .22, Y), 0, 1)), .62)


# ── 모양: 윤곽을 한 바퀴 돌린다
def thin(p, turn=.022, far=.45):
    """많이 굽은 곳은 촘촘하게, 곧은 곳은 성기게 점을 고른다"""
    d = np.diff(p, axis=0)
    a, l = np.unwrap(np.arctan2(d[:, 1], d[:, 0])), np.hypot(*d.T)
    keep, a0, run = [0], a[0], 0.
    for i in range(1, len(p) - 1):
        run += l[i - 1]
        if abs(a[i] - a0) > turn or run > far:
            keep.append(i)
            a0, run = a[i], 0.
    return [*keep, len(p) - 1]


def lathe(name, p, mat, seg=192):
    ix = thin(p)
    c = p[ix] * .01
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    v = 1 - s[ix] / s[-1]
    t = np.arange(seg) / seg * TAU
    verts = np.stack([np.outer(c[:, 0], np.sin(t)), np.outer(c[:, 0], -np.cos(t)), np.repeat(c[:, 1:], seg, 1)], -1).reshape(-1, 3)
    j, i = np.meshgrid(np.arange(len(ix) - 1), np.arange(seg), indexing='ij')
    i2 = (i + 1) % seg
    F = np.stack([j * seg + i, (j + 1) * seg + i, (j + 1) * seg + i2, j * seg + i2], -1).reshape(-1, 4)
    uv = np.stack([np.stack([i, i, i + 1, i + 1], -1) / seg, np.stack([v[j], v[j + 1], v[j + 1], v[j]], -1)], -1).reshape(-1, 2)
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts.tolist(), [], F.tolist())
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.ravel())
    me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
    me.materials.append(mat)
    me.update()
    o = bpy.data.objects.new(name, me)
    SC.collection.objects.link(o)
    return o


parts = [lathe('Maebyeong_Outside', POT.out, outer), lathe('Maebyeong_Inside', POT.inn, inside, 128), lathe('Maebyeong_Foot', POT.base, under, 128)]
bpy.context.view_layer.update()
root = bpy.data.objects.new('Goryeo_Celadon_Maebyeong', None)
SC.collection.objects.link(root)
for o in parts:
    o.parent = root
for o in bpy.data.objects:
    o.select_set(True)
if os.environ.get('EXPORT') != '0':
    for m in bpy.data.materials:                                   # 유약의 윤: glb에는 겉유리(clearcoat)로 나간다
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Coat Weight'].default_value = .5 if m.name != 'Celadon_Foot' else 0
        b.inputs['Coat Roughness'].default_value = .06
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT + '/goryeo-celadon.glb', use_selection=True, export_image_format='AUTO')
    outward.fix(); bpy.ops.wm.usd_export(filepath=OUT + '/goryeo-celadon.usdz', selected_objects_only=True)

# ── .blend에만: 탁자, 부드러운 조명, 카메라
stage = bpy.data.collections.new('Stage')
SC.collection.children.link(stage)
me = bpy.data.meshes.new('Table')
me.from_pydata([(-1.2, -.6, 0), (1.2, -.6, 0), (1.2, .6, 0), (-1.2, .6, 0)], [], [(0, 1, 2, 3)])
me.materials.append(material('Table', (.035, .022, .015), .45))
stage.objects.link(bpy.data.objects.new('Table', me))


def area(name, at, size, power, color):
    li = bpy.data.lights.new(name, 'AREA')
    li.shape, li.size, li.size_y, li.energy, li.color = 'RECTANGLE', size[0], size[1], power, color
    o = bpy.data.objects.new(name, li)
    o.location = at
    o.rotation_euler = (Vector((0, 0, .2)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    stage.objects.link(o)


area('Key', (-1.1, -1.1, 1.05), (.4, 1.0), 16, (1, .97, .93))
area('Fill', (1.4, -.8, .75), (.3, .9), 5, (.9, .95, 1))
area('Top', (0, .3, 1.7), (.8, .4), 7, (1, .95, .88))
world = bpy.data.worlds.new('World')
SC.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (.02, .021, .023, 1)
cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera'))
stage.objects.link(cam)
cam.location = (0, -1.25, .33)
cam.rotation_euler = (Vector((0, 0, .205)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.lens, cam.data.clip_start = 62, .01
SC.camera = cam
SC.render.engine = 'CYCLES'
SC.cycles.samples = 64
SC.render.resolution_x, SC.render.resolution_y = 1280, 960
SC.render.filepath = '//'
SC.view_settings.view_transform = 'AgX'
bpy.context.preferences.filepaths.save_version = 0
if os.environ.get('EXPORT') != '0':
    outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/goryeo-celadon.blend', compress=True)
if os.environ.get('SHOT'):
    SC.cycles.samples = 24
    SC.render.filepath = os.environ['SHOT']
    bpy.ops.render.render(write_still=True)
print('삼각형', sum(len(o.data.polygons) * 2 for o in parts), [(e, os.path.getsize(f'{OUT}/goryeo-celadon.{e}')) for e in ('glb', 'usdz', 'blend') if os.path.exists(f'{OUT}/goryeo-celadon.{e}')])
