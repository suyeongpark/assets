"""금동미륵보살반가사유상(옛 국보 83호) 모델. python bangasayusang.py 로 glb, usdz, blend를 만든다.
형상은 sculpt.py가 빚어 web/src/statue.bin.gz에 담아 둔 것을 쓴다. 여기서는 세모 수를 줄이고, 화면의 셰이더와 같은 식으로 색을 구워 그림으로 넣는다. 1 단위 = 1m"""
import bpy, gzip, json, math, os, shutil, struct, subprocess, sys, tempfile, time
import numpy as np
from mathutils import Vector
OUT = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, OUT); sys.dont_write_bytecode = True
from sdf import simplify
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
WANT, PX, F4, T0 = int(os.environ.get('FACES', 235000)), int(os.environ.get('PX', 4096)), np.float32, time.time(); TMP = tempfile.mkdtemp(); clip = np.clip
def ss(a, b, x): t = clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t

# ── 형상 읽기. 담는 방법은 sculpt.py에 있다
raw = gzip.decompress(open(OUT + '/web/src/statue.bin.gz', 'rb').read()); n = struct.unpack('<I', raw[:4])[0]; D = json.loads(raw[4:4 + n]); A = lambda k: np.frombuffer(raw, 'u1', D[k][2], 4 + n + D[k][1])
def planes(k, w): b = A(k).reshape(2, -1).astype('i8'); u = b[0] | b[1] << 8; return np.cumsum(((u >> 1) ^ -(u & 1)).reshape(-1, w), 0)
V = planes('s_v', 3) / 65535 * D['span'] + np.array(D['lo']); q = planes('s_n', 2) / 2047; y = 1 - np.abs(q).sum(1); m = y < 0; N = np.stack([q[:, 0], y, q[:, 1]], 1); N[m, 0] = (1 - np.abs(q[m, 1])) * np.where(q[m, 0] < 0, -1, 1); N[m, 2] = (1 - np.abs(q[m, 0])) * np.where(q[m, 1] < 0, -1, 1); N /= np.linalg.norm(N, axis=1, keepdims=True)
c = A('s_t').reshape(3, -1).astype('i8'); c = c[0] | c[1] << 8 | c[2] << 16; top = np.cumsum(np.concatenate([[0], (c == 0)[:-1]])); T = (top - c).reshape(-1, 3); S = np.stack([np.cumsum(A('s_' + k).astype('i8')) & 255 for k in 'aw'], 1) / 255
w = np.where((V[:, 1] > 71) & (V[:, 2] > -1) & (np.abs(V[:, 0]) < 9), 4.5, np.where((np.abs(V[:, 1] - 39) < 6) & (V[:, 2] > 5) & (np.abs(V[:, 0] - 5) < 8) | (V[:, 1] > 62) & (V[:, 1] < 74) & (V[:, 0] < -2) & (V[:, 2] > 2.5), 2.2, 1)) * (.1 + .9 * ss(0, .1, S[:, 0]))
def nearest(P, Q, K):                                                    # 줄인 뒤의 정점에서 가장 가까운 처음 정점의 값을 가져온다
    best = np.full(len(Q), 1e9); r = np.zeros(len(Q), 'i8')
    for h in (.12, .3, .8, 2.5):                                         # 촘촘한 칸에서 못 찾은 것만 더 큰 칸에서 찾는다
        left = np.flatnonzero(best > (h * .4) ** 2 if h > .12 else best > 0); key = lambda a: (np.floor(a / h).astype('i8') + 1000) @ np.array([1, 4096, 4096 ** 2]); k = key(P); o = np.argsort(k, kind='stable'); k = k[o]
        for d in np.ndindex(3, 3, 3):
            kq = key(Q[left] + (np.array(d) - 1) * h); a = np.searchsorted(k, kq); e = np.searchsorted(k, kq, 'right'); i = np.arange(len(left))
            while len(i): i = i[a[i] < e[i]]; j = o[a[i]]; g = left[i]; s = ((P[j] - Q[g]) ** 2).sum(1); b = s < best[g]; best[g[b]] = s[b]; r[g[b]] = j[b]; a[i] += 1
    return [x[r] for x in K]
P, T = simplify(V, T, WANT, w); P = P.astype('f8'); N, S = nearest(V, P, (N, S)); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); T = T[np.linalg.norm(f, axis=1) > 1e-7]; T = T[np.sort(np.unique(np.sort(T, 1), axis=0, return_index=True)[1])]; print('형상 %.0fs' % (time.time() - T0), len(P), len(T), flush=True)

# ── 블렌더로. y가 위인 좌표를 z가 위인 좌표로 돌린다
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; bpy.context.preferences.filepaths.save_version = 0; turn = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1); col = bpy.data.collections.new('Bangasayusang'); SC.collection.children.link(col)
def mesh(name, p, nn, t, mat, col):
    d = bpy.data.meshes.new(name); d.vertices.add(len(p)); d.vertices.foreach_set('co', turn(p).astype(F4).ravel()); d.loops.add(t.size); d.loops.foreach_set('vertex_index', t.ravel().astype('i4')); d.polygons.add(len(t)); d.polygons.foreach_set('loop_start', np.arange(0, t.size, 3, dtype='i4')); d.update(); d.validate()
    if nn is not None: d.polygons.foreach_set('use_smooth', np.ones(len(d.polygons), bool)); d.normals_split_custom_set_from_vertices(turn(nn).astype(F4))
    d.materials.append(mat); o = bpy.data.objects.new(name, d); col.objects.link(o); return o
def mat(name, color=(1, 1, 1), rough=.5, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
def unwrap(P, T, cell, limit):                                            # 겹치지 않게 펼친다. 앞뒤로 겹친 면이 한 조각에 들지 않도록 칸마다 따로 떼어 놓고 펼친다
    c = np.floor(P[T].mean(1) / cell).astype('i8') + 100; k = np.repeat(c @ np.array([1, 1000, 10 ** 6]), 3) * len(P) + T.ravel(); u, i = np.unique(k, return_inverse=True); o = mesh('t', P[u % len(P)] / 100, None, i.reshape(-1, 3), mat('t'), col); bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(limit), island_margin=.0008, rotate_method='AXIS_ALIGNED', margin_method='FRACTION', area_weight=0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    q = np.zeros(len(T) * 6, F4); assert len(o.data.loops) == len(T) * 3; o.data.uv_layers[0].data.foreach_get('uv', q); d = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(d); return q.reshape(-1, 3, 2)
def crossed(P, T, q):                                                    # 그림의 같은 자리에 1cm 넘게 떨어진 두 면이 놓였는지 센다
    m = np.concatenate([q.mean(1), q[:, 0] * .7 + q.mean(1) * .3, q[:, 1] * .7 + q.mean(1) * .3, q[:, 2] * .7 + q.mean(1) * .3]); C = np.tile(P[T].mean(1), (4, 1)); c = (m * 4096).astype(int); k = c[:, 0] * 4096 + c[:, 1]; s = np.argsort(k); k = k[s]; j = np.flatnonzero(k[1:] == k[:-1]); return int((np.linalg.norm(C[s[j + 1]] - C[s[j]], axis=1) > 1).sum())
q = unwrap(P, T, float(os.environ.get('CELL', 3)), 62); e1, e2 = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]; print('펼침 %.0fs' % (time.time() - T0), '채운 비율 %.2f' % (np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum() / 2), '겹친 자리', crossed(P, T, q), flush=True)
gilt = mat('Gilt_Bronze', metal=1.); o = mesh('Statue', P / 100, N, T, gilt, col); assert len(o.data.polygons) == len(T); o.data.uv_layers.new(name='UVMap').data.foreach_set('uv', q.ravel()); bpy.context.view_layer.objects.active = o; o.select_set(True)
if os.environ.get('UVONLY'): sys.exit()

# ── 화소마다의 자리, 법선, 가려짐과 볼록함을 32비트 그림으로 굽는다
nt = gilt.node_tree; em = nt.nodes.new('ShaderNodeEmission'); ti = nt.nodes.new('ShaderNodeTexImage'); nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs[0]); nt.nodes.active = ti; SC.render.engine = 'CYCLES'; SC.cycles.samples = 1; SC.cycles.use_denoising = False; SC.render.bake.margin = max(4, PX // 340); B = []
for name, a in (('p', turn(P) / 100), ('n', turn(N) * .5 + .5), ('s', np.column_stack([S, S[:, 0]]))):
    t = o.data.attributes.new('bake_' + name, 'FLOAT_VECTOR', 'POINT'); t.data.foreach_set('vector', a.astype(F4).ravel()); at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'bake_' + name; add = nt.nodes.new('ShaderNodeVectorMath'); add.inputs[1].default_value = (2, 2, 2); nt.links.new(at.outputs['Vector'], add.inputs[0]); nt.links.new(add.outputs[0], em.inputs[0])
    im = bpy.data.images.new('b_' + name, PX, PX, float_buffer=True, alpha=True); im.colorspace_settings.name = 'Non-Color'; ti.image = im; bpy.ops.object.bake(type='EMIT'); g = np.empty(PX * PX * 4, F4); im.pixels.foreach_get(g); B.append(g.reshape(-1, 4)[:, :3] - 2); bpy.data.images.remove(im); nt.nodes.remove(at); nt.nodes.remove(add); o.data.attributes.remove(o.data.attributes['bake_' + name])
nt.nodes.remove(em); nt.links.new(nt.nodes['Principled BSDF'].outputs[0], nt.nodes['Material Output'].inputs[0]); print('굽기 %.0fs' % (time.time() - T0), flush=True)

# ── 화면(web/src/look.js)의 금동과 같은 식. 지금 모습만 굽는다
def field(n=512):                                                        # 이음매 없는 노이즈
    r = np.random.default_rng(7); z = np.zeros((n, n)); a = .5; x = np.arange(n) / n
    for p in (4, 8, 16, 32, 64, 128): g = r.random((p, p)); u = x * p; i = u.astype(int); u = u - i; u = u ** 3 * (u * (u * 6 - 15) + 10); j = (i + 1) % p; X = u[None]; Y = u[:, None]; z += a * (lerp(lerp(g[i][:, i], g[i][:, j], X), lerp(g[j][:, i], g[j][:, j], X), Y)); a *= .55
    return ((z - z.min()) / np.ptp(z)).astype(F4)
Z = field()
def tex(u, v, c, blur=1):                                                # c: 채널. 채널마다 자리를 민 같은 무늬다
    u = u * 512 - .5 - c * 211; v = v * 512 - .5 - c * 149; i, j = np.floor(u), np.floor(v); a, b = u - i, v - j; i, j = i.astype('i8') & 511, j.astype('i8') & 511; k, l = (i + 1) & 511, (j + 1) & 511; return lerp(lerp(Z[j, i], Z[j, k], a), lerp(Z[l, i], Z[l, k], a), b)
def tri(p, w, ch, r=False):
    uv = [(p[2], p[1]), (p[0] + .37, p[2] + .37), (p[0] + .71, p[1] + .71)]
    if r: uv = [(p[2] * .8 - p[1] * .6 + 0, p[2] * .6 + p[1] * .8), (p[0] * .8 - p[2] * .6 + .37, p[0] * .6 + p[2] * .8 + .37), (p[0] * .8 - p[1] * .6 + .71, p[0] * .6 + p[1] * .8 + .71)]
    return [sum(w[k] * tex(*uv[k], c) for k in range(3)) for c in ch]
v3 = lambda *a: np.array(a, F4)[:, None]
def metal(P, N, S):
    p = np.stack([P[:, 0], P[:, 2], -P[:, 1]]).astype(F4); n = np.stack([N[:, 0], N[:, 2], -N[:, 1]]) * 2 - np.array([[1], [1], [-1]]); w = np.abs(n) ** 4 + 1e-9; w /= w.sum(0); py = p[1]; ao, cv = S[:, 0], S[:, 1]
    r1, g1 = tri(p * v3(2.3, 1.5, 2.3), w, (0, 1)); r2, g2, a2 = tri(p * 5.3 + .2, w, (0, 1, 3), True); r3, g3, b3, a3 = tri(p * 13.7 + .4, w, (0, 1, 2, 3)); r4, g4, b4, a4 = tri(p * 41, w, (0, 1, 2, 3), True); r5, g5, b5, a5 = tri(p * 17 + .6, w, (0, 1, 2, 3), True); b1, = tri(p * v3(2.3, 1.5, 2.3), w, (2,))
    wear, pit, shade = ss(.54, .78, cv), 1 - ss(.22, .46, cv), 1 - ss(.10, .60, ao); f = r1 * .26 + g2 * .24 + b3 * .18 + a5 * .16 + r4 * .16; st = tex(p[0] * 4.1 + p[2] * 2.7, py * .9, 1); low = ss(.02, .5, py)
    keep = f + (st - .5) * .14 - wear * .05 - pit * .16 - shade * .12 - (1 - low) * .07; t0 = .36 - .06 * ss(.55, .8, py); film = ss(t0 - .10, t0 + .42, keep); chip = ss(.52, .86, g4 * .62 + b5 * .38); film = film * (1 - chip * .8)
    br = lerp(v3(.070, .043, .025), v3(.150, .096, .050), ss(.28, .74, r2 * .45 + r3 * .35 + b1 * .2)); br = lerp(br, v3(.36, .225, .110), wear * (.3 + .4 * g3)); br = lerp(br, v3(.040, .016, .010), np.maximum(pit * .75, shade * .55) * (1 - .4 * b3)); br = lerp(br, v3(.115, .040, .022), ss(.46, .80, a3 * .5 + g5 * .5) * .5)
    vg = ss(.58, .74, a2 * .3 + r5 * .4 + b4 * .3 + shade * .05 + .05 * (1 - ss(.05, .45, py)) - .08 * ss(.55, .8, py)) * (1 - wear); br = lerp(br, lerp(v3(.055, .066, .046), v3(.110, .128, .088), b4), vg * .42)
    au = v3(.375, .232, .092) * (.86 + .28 * (a4 * .4 + a2 * .6)); au = lerp(au, v3(.30, .13, .045), pit * .4); gold = lerp(.24, .80, film) * (1 - chip * .3); C = lerp(br, au, gold) * lerp(v3(.66, .70, .70), 1, ss(.10, .50, py)); C = C * (.35 + .65 * np.sqrt(clip(ao * 1.06, 0, 1)))
    ro = lerp(.40 + .16 * a3 + .10 * r4 - .08 * wear, .385 + .12 * g3, gold); ro = lerp(ro, .72, np.maximum(pit, shade) * .5); me = lerp(lerp(.92, .35, vg * .62), 1, gold); return C.T, ro, me
C = np.zeros((PX * PX, 3), F4); R = np.zeros((PX * PX, 2), F4); ok = B[0][:, 0] > -1.5; I = np.flatnonzero(ok)
for i in np.array_split(I, 24): a, b, c = metal(*[x[i] for x in B]); C[i] = a; R[i, 0] = b; R[i, 1] = c
C[~ok] = C[ok].mean(0); R[~ok] = R[ok].mean(0); print('색 %.0fs' % (time.time() - T0), flush=True)
def save(name, a, data, q):
    a = a.reshape(PX, PX, 3); a = a if not data else (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4; h = a.shape[0]
    if not data: a = np.where(a < .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-6) ** (1 / 2.4) - .055)
    t = bpy.data.images.new('t', h, h, alpha=False); t.colorspace_settings.name = 'Non-Color'; t.pixels.foreach_set(np.concatenate([clip(a, 0, 1), np.ones((h, h, 1))], 2).astype(F4).ravel()); t.filepath_raw = f'{TMP}/{name}.jpg'; t.file_format = 'JPEG'; SC.render.image_settings.quality = q; t.save(quality=q); bpy.data.images.remove(t)
    g = bpy.data.images.load(f'{TMP}/{name}.jpg'); g.name = name; g.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; g.pack(); return g
ci, oi = save('Gilt_color', C, False, 88), save('Gilt_orm', np.column_stack([np.ones(PX * PX), R]), True, 85); b = nt.nodes['Principled BSDF']; ti.image = ci; nt.links.new(ti.outputs[0], b.inputs['Base Color']); t2 = nt.nodes.new('ShaderNodeTexImage'); t2.image = oi; sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t2.outputs[0], sp.inputs[0]); nt.links.new(sp.outputs[1], b.inputs['Roughness']); nt.links.new(sp.outputs[2], b.inputs['Metallic'])

if os.environ.get('EXPORT') != '0':
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT + '/bangasayusang.glb', use_selection=True, export_image_format='AUTO'); bpy.ops.wm.usd_export(filepath=OUT + '/bangasayusang.usdz', selected_objects_only=True)

# ── .blend에만: 받침대, 바닥, 전시실의 조명, 카메라
col = bpy.data.collections.new('Room'); SC.collection.children.link(col)
def slab(name, x, z0, z1, m): v = np.array([[a * x, h, b * x] for h in (z0, z1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); return mesh(name, v, None, np.array([[4, 7, 6], [4, 6, 5], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]]), m, col)
s = slab('Stand', .36, -.60, -.0005, mat('Stone', (.06, .055, .052), .6)); s.modifiers.new('Bevel', 'BEVEL').width = .006; slab('Floor', 4, -.62, -.60, mat('Floor', (.045, .032, .022), .5))
def spot(name, at, to, e, size, soft, c): l = bpy.data.lights.new(name, 'SPOT'); l.energy = e; l.spot_size = math.radians(size); l.shadow_soft_size = soft; l.color = c; k = bpy.data.objects.new(name, l); k.location = at; k.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); col.objects.link(k)
spot('Key', (-.88, -1.44, 2.46), (0, 0, .47), 520, 34, .05, (1, .885, .74)); spot('Rim', (1.1, 1.7, 1.8), (0, 0, .5), 170, 40, .1, (1, .94, .86)); spot('Fill', (1.8, -1.6, .9), (0, 0, .5), 50, 50, .5, (.95, .95, 1))
wd = bpy.data.worlds.new('World'); SC.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.10, .10, .115, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .35
cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); col.objects.link(cam); cam.location = (.62, -2.18, .62); cam.rotation_euler = (Vector((0, 0, .44)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 58; cam.data.clip_start = .01; SC.camera = cam; SC.cycles.samples = 64; SC.render.resolution_x, SC.render.resolution_y = 900, 1100; SC.render.filepath = '//'; SC.view_settings.view_transform = 'AgX'
if os.environ.get('EXPORT') != '0': outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/bangasayusang.blend', compress=True)
if os.environ.get('SHOT'): SC.cycles.samples = 24; SC.cycles.use_denoising = True; SC.render.filepath = os.environ['SHOT']; bpy.ops.render.render(write_still=True)
shutil.rmtree(TMP); print('%.0fs' % (time.time() - T0), '세모', len(o.data.polygons), [(e, os.path.getsize(f'{OUT}/bangasayusang.{e}')) for e in ('glb', 'usdz', 'blend') if os.path.exists(f'{OUT}/bangasayusang.{e}')])
