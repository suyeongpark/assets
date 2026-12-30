"""백제금동대향로를 glb, usdz, blend로 내보낸다. bpy 4.5, numpy, Pillow와 C 컴파일러(cc)가 필요하다.
   python3 baekje-incense-burner.py    (EXPORT=0이면 내보내지 않음, SHOT=파일이면 한 장 그려 봄)
웹페이지와 같은 조각(web/src/burner.bin.gz)을 읽어 면을 줄이고, 웹의 셰이더가 그리는 금빛, 때, 새김선을 그림으로 굽는다. 조각은 sculpt.py가 만든다."""
import bpy, gzip, json, math, os, struct, tempfile
import numpy as np
from PIL import Image
from mathutils import Vector
from forge import slim, raster, unit, ss
import sys; sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.path.dirname(os.path.abspath(__file__)); NAME = 'baekje-incense-burner'; TMP = tempfile.mkdtemp(); f32 = 'f4'
# 부분: (물체 이름, glb의 면 수, usdz의 면 수, 색 그림 크기)
PARTS = dict(phoenix=('Phoenix', 42000, 26000, 2048), lid=('Lid_Mountains', 126000, 80000, 4096), bowl=('Bowl_Lotus', 46000, 34000, 3072), dragon=('Dragon_Base', 54000, 36000, 2048))
lerp = lambda a, b, t: a + (np.asarray(b, f32) - a) * np.asarray(t, f32)[..., None]; srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-6, 1) ** (1 / 2.4) - .055)

def load():                                                             # sculpt.py의 묶음을 푼다
    raw = gzip.decompress(open(OUT + '/web/src/burner.bin.gz', 'rb').read()); n = struct.unpack('<I', raw[:4])[0]; H = json.loads(raw[4:4 + n]); o = {}
    for h in H['parts']:
        b = np.frombuffer(raw, 'u1', h['len'], 4 + n + h['at']); k = 0; nv = h['nv']
        def rd(by):
            nonlocal k; z = sum(b[k + i * nv:k + (i + 1) * nv].astype('i8') << (8 * i) for i in range(by)); k += by * nv; return np.cumsum(np.where(z & 1, -(z >> 1) - 1, z >> 1)) % (1 << 8 * by)
        q = np.stack([rd(2) for _ in range(3)], 1); P = q / 65535 * (np.array(h['hi']) - h['lo']) + h['lo']; x, y = rd(2) / 2047.5 - 1, rd(2) / 2047.5 - 1; z = 1 - abs(x) - abs(y); t = np.maximum(-z, 0); N = unit(np.stack([x - np.sign(x) * t, y - np.sign(y) * t, z], 1)); ao = (rd(1) / 255) ** (1 / .7); cv = np.stack([rd(1), rd(1)], 1) / 127.5 - 1; E = np.full((nv, 2), -9.)
        if h['eng']: u, v = rd(2), rd(2); E = np.stack([((u + 32768) % 65536 - 32768) / 32, np.where(v > 0, (v - 1) / 512, -9.)], 1)
        m = h['nt'] * 3; c = sum(b[k + i * m:k + (i + 1) * m].astype('i8') << (8 * i) for i in range(4)); T = (np.cumsum(c == 0) - (c == 0) - c).reshape(-1, 3); o[h['name']] = dict(h=h, P=P, N=N, A=np.column_stack([ao, cv, E]), T=T)
    return o
def nearest(P, Q, h):                                                   # 줄인 점마다 원래 그물에서 가장 가까운 점
    key = lambda c: (c[:, 0] * 73856093) ^ (c[:, 1] * 19349663) ^ (c[:, 2] * 83492791); C = np.floor(P / h).astype('i8'); K = key(C); o = np.argsort(K); K = K[o]; best = np.full(len(Q), 1e18); at = np.zeros(len(Q), 'i8'); D = np.floor(Q / h).astype('i8')
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                k = key(D + (dx, dy, dz)); a, b = np.searchsorted(K, k), np.searchsorted(K, k, 'right')
                for j in range(int((b - a).max(initial=0))): m = a + j < b; i = o[(a + j)[m]]; d = ((P[i] - Q[m]) ** 2).sum(1); w = np.flatnonzero(m); g = d < best[w]; best[w[g]] = d[g]; at[w[g]] = i[g]
    return at
def edge(P, A): return 1 + 1.2 * ((A[:, 4] > -5) & (A[:, 4] < 1.7)) + 9. * ((abs(P[:, 1]) < 17) & (np.hypot(P[:, 0], P[:, 2]) > 89))   # 산잎과 꽃잎의 테두리, 아가리 띠에 면을 몰아 준다
def inside(p, C, F):                                                    # 뚜껑과 몸체의 속 벽: 높이마다 가장 안쪽 면
    R = np.hypot(p['P'][:, 0], p['P'][:, 2]); k = np.floor(p['P'][:, 1] / 3).astype(int); o = k.min(); m = np.full(np.ptp(k) + 1, 1e9); np.minimum.at(m, k - o, R); r = np.hypot(C[:, 0], C[:, 2]); return (r < m[np.clip(np.floor(C[:, 1] / 3).astype(int) - o, 0, len(m) - 1)] + 1.3) & ((C[:, 0] * F[:, 0] + C[:, 2] * F[:, 2]) < .2 * r)
def reduce(p, goal):                                                    # 인물마다 제 몫의 면을 남긴다
    out = []; n = 0; all_ = p['h']['nt']
    for it in p['h']['items']:
        T = p['T'][it['i'] // 3:(it['i'] + it['n']) // 3]; ids, inv = np.unique(T, return_inverse=True); P, A, N = p['P'][ids], p['A'][ids], p['N'][ids]; g = max(300, int(goal * it['n'] / 3 / all_)); Q, t = slim(P, inv.reshape(-1, 3), g, 9., edge(P, A) if p['h']['name'] in RIM and len(P) > 2e4 else None); i = nearest(P, Q, 1.2 if len(P) > 2e4 else .8); f = np.cross(Q[t[:, 1]] - Q[t[:, 0]], Q[t[:, 2]] - Q[t[:, 0]]); t = t[np.linalg.norm(f, axis=1) > 1e-9]; out.append((Q, N[i], A[i], t + n)); n += len(Q)
    return [np.concatenate(x) for x in zip(*out)]

# ── 무늬. 웹의 metal.js와 같은 짜임
def noise(n, beta, seed): f = np.fft.fftfreq(n)[:, None] ** 2 + np.fft.rfftfreq(n)[None] ** 2; f[0, 0] = 1; r = np.random.default_rng(seed); s = np.fft.irfft2((r.standard_normal(f.shape) + 1j * r.standard_normal(f.shape)) * f ** (-beta / 2) * (f < .2), (n, n)); return ((s - s.mean()) / s.std() * .15 + .5).clip(0, 1).astype(f32)
NZ = [noise(1024, 1.35, 3 + i) for i in range(4)]
def tri(p, w, s, c): N = NZ[c]; n = 1024; t = lambda u, v: N[(v * s * n).astype('i8') % n, (u * s * n).astype('i8') % n]; return t(p[:, 2], p[:, 1]) * w[:, 0] + t(p[:, 0], p[:, 2]) * w[:, 1] + t(p[:, 0], p[:, 1]) * w[:, 2]
line = lambda d, w, px: (1 - ss(0, np.maximum(w, px), np.abs(d))) * w / np.maximum(w, px)
LIM = dict(lid=((1.35, 1.35), (.35, .35)), bowl=((1.35, 1.35), (.35, .35)), phoenix=((11., .75), (1.2, .2)), dragon=((2.3, 5.5), (.5, .7)))   # 새김 자리의 좌표가 거리에 견주어 이보다 빨리 변하면 이음매다
def engrave(part, e, px, mm):                                           # mm: 좌표 1이 겉면에서 몇 mm인가
    u, v = e[:, 0], e[:, 1]
    if part == 'phoenix':
        r = np.floor(v); y = v - r; x = (u * .125 + .5 * (r % 2)) % 1 - .5; w = mm[:, 0] * 8; q = np.sqrt(np.maximum(1 - 4 * x * x, .02)); tip = .34 + .60 * q; d = (y - tip) * 2.5 / np.sqrt(1 + (2.4 * x / q * 2.5 / w) ** 2)
        g = np.maximum(line(d, .17, px), line(x * w, .09, px) * .62 * (y < tip - .10)); return .8 * np.maximum(g, line((((abs(x) * w * 1.15 + y * 2.5) / .62) % 1 - .5) * .62, .07, px) * .34 * ss(-.12, -.3, d) * (abs(x) > .03)) * (v > -.8)
    if part == 'dragon':
        t = (v - 10) * mm[:, 1]; g = np.maximum(line(t, .20, px), line(t - 3.5, .15, px) * .75); g = np.maximum(g, line((((u + t * .8) / 1.95) % 1 - .5) * 1.95, .21, px) * ss(.45, .75, t) * ss(3.1, 2.7, t)); return np.maximum(g, line((((u - v * v * .028) / 3.6) % 1 - .5) * 3.6, .20, px) * .85 * (v < 9.3)) * (v > -.8)
    if part == 'lid': g = np.maximum.reduce([line(((u + v * .42) * .92 % 1 - .5) / .92, .20, px) * ss(1.05, 1.25, v) * ss(3.0, 2.8, v), line(v - 3.35, .20, px), line(v - 4.75, .17, px) * .8])
    else: r = np.sin(np.floor(u * .80) * 12.99) * 43758.5 % 1; l = 3.6 + 1.5 * r; g = line((u * .80 % 1 - .5 + (v - 2) * .02 * (r - .5)) / .80, .19, px) * ss(.55, .95, v) * ss(l, l - 1.2, v)
    return g * (v > -.8) * (v < 10)
def band():                                                             # 아가리 띠의 구름무늬(metal.js의 선을 그대로 읽는다)
    s = open(OUT + '/web/src/metal.js').read().split('const S = [')[1].split('].map(p => spl(p))')[0]; L = json.loads('[' + s.replace('-.', '-0.').replace('[.', '[0.').replace(' .', ' 0.') + ']'); W, H = 1460, 424; Y, X = np.meshgrid((np.arange(H) + .5) / H * 10.6, (np.arange(W) + .5) / W * 36.5, indexing='ij'); D = np.full((H, W), 9., f32)
    from forge import spline
    for l in L:
        q = spline(np.array(l, float), 10)
        for o in (-36.5, 0, 36.5):
            for a, b in zip(q[:-1] + (o, 0), q[1:] + (o, 0)):
                x0, x1 = (int((v) / 36.5 * W) for v in (min(a[0], b[0]) - 1, max(a[0], b[0]) + 1)); x0, x1 = max(0, x0), min(W, x1)
                if x1 <= x0: continue
                x, y = X[:, x0:x1], Y[:, x0:x1]; d = b - a; t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1]) / (d @ d + 1e-9), 0, 1); D[:, x0:x1] = np.minimum(D[:, x0:x1], np.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t))
    return D
BAND = band(); RIM = dict(lid=(1.7, 13.1, 0), bowl=(-13.2, -2.4, .37))
def metal(part, p, n, A, px, mm):                                           # 점마다의 색, 거칠기, 금속성
    ao, c1, c2 = np.clip(A[:, 0], 0, 1), A[:, 1], A[:, 2]; w = np.abs(n) ** 4; w /= w.sum(1, keepdims=True); T = lambda s, c, o=0: tri(p + o, w, s, c); gro = engrave(part, A[:, 3:5], px, mm)
    if part in RIM: a, b, o = RIM[part]; m = (p[:, 1] > a) & (p[:, 1] < b) & (np.hypot(p[:, 0], p[:, 2]) > 91.2); H, W = BAND.shape; x = ((np.arctan2(p[:, 0], p[:, 2]) / 2 / np.pi * 16 + o) % 1 * W).astype(int) % W; y = np.clip((p[:, 1] - a) / (b - a) * H, 0, H - 1).astype(int); gro = np.where(m, np.maximum(gro, line(BAND[y, x], .24, px)), gro)
    n0r, n0g, n0b = (T(.0067, i) for i in (0, 1, 2)); n1r, n1g, n1b = (T(.036, i, 7) for i in (0, 1, 2)); n2r, n2g, n2b = (T(.21, i) for i in (0, 1, 2)); n3 = T(1.27, 1)
    dirt = np.maximum(ss(.70, .20, ao + (n1r - .5) * .45 + c1 * .35 + (n2g - .5) * .18), gro * .92); wear = ss(.10, .55, c1 + (n2r - .5) * .5 + c2 * .3); bare = ss(.57, .68, n1b * .55 + n0g * .45 + c2 * .10 - (ao - .7) * .05); rust = ss(.55, .70, n0b * .6 + n2b * .25 + n1r * .15 - c2 * .12); green = ss(.60, .74, n0r * .55 + n1g * .45 + (1 - ao) * .10)
    C = lerp(np.broadcast_to(np.array((.93, .62, .24), f32), (len(p), 3)), (1., .74, .36), n1g); C = lerp(C, (.78, .46, .17), ss(.45, .62, n0g * .5 + n2r * .5) * .5); C = lerp(C, (.52, .31, .15), bare * .62); C = lerp(C, (1., .80, .46), wear * .55 * (1 - bare * .6)); C = lerp(C, (.36, .155, .060), rust * .55); C = lerp(C, (.135, .165, .115), green * .45 * (1 - wear)); C = lerp(C, (.030, .021, .013), dirt * .94) * (.86 + .26 * n3)[:, None] * (.55 + .45 * ao)[:, None]
    g = np.clip(dirt + rust * .30 + green * .40 * (1 - wear), 0, 1); r = .26 + .22 * n2g; r = r + (.86 - r) * g; r = r + (.21 - r) * wear * .6 * (1 - g); return C, r, 1 - g * .80
def fill(I, m, k=6):                                                    # 조각 둘레로 색을 번지게 해 이음매를 막는다
    for _ in range(k):
        S = np.zeros_like(I); c = np.zeros(m.shape, f32)
        for d, a in ((1, 0), (-1, 0), (1, 1), (-1, 1)): mm = np.roll(m, d, a); S += np.roll(I, d, a) * mm[..., None]; c += mm
        g = ~m & (c > 0); I[g] = S[g] / c[g][:, None]; m = m | g
    I[~m] = I[m].mean(0); return I
def save(name, a, q):
    p = f'{TMP}/{name}.jpg'; Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).save(p, quality=q, subsampling=2); i = bpy.data.images.load(p); i.name = name; i.pack(); return i
def material(name, col, orm):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; t, o = (nt.nodes.new('ShaderNodeTexImage') for _ in range(2)); t.image, o.image = col, orm; orm.colorspace_settings.name = 'Non-Color'; t.location, o.location = (-600, 250), (-800, -100); s = nt.nodes.new('ShaderNodeSeparateColor'); s.location = (-400, -100); nt.links.new(t.outputs[0], b.inputs['Base Color']); nt.links.new(o.outputs[0], s.inputs[0]); nt.links.new(s.outputs[1], b.inputs['Roughness']); nt.links.new(s.outputs[2], b.inputs['Metallic']); return m
B3 = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)
def build(which, coll):                                                 # which: 1이면 glb와 blend, 2이면 usdz
    for part, spec in PARTS.items():
        p = DATA[part]; P, N, A, T = reduce(p, spec[which]); S = spec[3] if which == 1 else spec[3] * 3 // 4; W = B3((P + (0, p['h']['y'], 0)) * .001); d = bpy.data.meshes.new(spec[0]); d.vertices.add(len(W)); d.vertices.foreach_set('co', W.astype(f32).ravel()); d.loops.add(len(T) * 3); d.loops.foreach_set('vertex_index', T.astype('i4').ravel()); d.polygons.add(len(T)); d.polygons.foreach_set('loop_start', np.arange(len(T), dtype='i4') * 3); d.update(calc_edges=True); d.validate(); T = np.empty(len(d.loops), 'i4'); d.loops.foreach_get('vertex_index', T); T = T.reshape(-1, 3); o = bpy.data.objects.new(spec[0], d); coll.objects.link(o)
        bpy.context.view_layer.objects.active = o; [x.select_set(x is o) for x in bpy.data.objects]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=.0004, area_weight=.4); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT'); FN = unit(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])); inn = inside(p, P[T].mean(1), FN) if part in RIM else np.zeros(len(T), bool)
        uv = np.empty(len(T) * 6, f32); d.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2); uv[inn] *= .3; d.uv_layers.active.data.foreach_set('uv', uv.ravel()); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='ADD', margin=.0002, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
        n = len(d.loops); uv = np.empty(n * 2, f32); d.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); vi = np.empty(n, 'i4'); d.loops.foreach_get('vertex_index', vi); L = np.arange(n, dtype='i4').reshape(-1, 3); i, b, _ = raster(np.column_stack([uv[:, 0] * S, (1 - uv[:, 1]) * S, np.zeros(n)]), L, S, S)
        a = np.abs(np.cross(uv[L[:, 1]] - uv[L[:, 0]], uv[L[:, 2]] - uv[L[:, 0]]))[~inn]; m = i >= 0; V = vi.reshape(-1, 3)[i[m]]; q = np.column_stack([1 - b[m].sum(1), b[m]]).astype(f32); mix = lambda X: (X[V].astype(f32) * q[..., None]).sum(1); area = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1)[~inn].sum(); px = math.sqrt(area / max(a.sum(), 1e-9)) / S; Am = mix(A); ea = A[T][:, :, 3:]; l = np.linalg.norm(P[T] - P[T][:, (1, 2, 0)], axis=2); g = abs(ea - ea[:, (1, 2, 0)]); bad = (ea[:, :, 1].min(1) < -5) | (g > l[..., None] * LIM[part][0] + LIM[part][1]).any((1, 2)) | inn; Am[bad[i[m]], 3:] = -9.   # 새김 자리가 거리와 맞지 않는 면에는 새기지 않는다
        e1, e2 = P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]; aa, ab, bb = (e1 * e1).sum(1)[:, None], (e1 * e2).sum(1)[:, None], (e2 * e2).sum(1)[:, None]; d1, d2 = ea[:, 1] - ea[:, 0], ea[:, 2] - ea[:, 0]; mm = 1 / np.maximum(np.sqrt(np.maximum((bb * d1 * d1 - 2 * ab * d1 * d2 + aa * d2 * d2) / np.maximum(aa * bb - ab * ab, 1e-12), 0)), 1e-3)
        C, r, mt = metal(part, mix(P), unit(mix(N)), Am, px * .7, mm[i[m]]); I = np.zeros((S, S, 3), f32); I[m] = srgb(C); O = np.ones((S, S, 3), f32); O[m] = np.column_stack([np.ones(len(r)), r, mt]); O = fill(O, m.copy()); I = fill(I, m.copy()); O = np.asarray(Image.fromarray((O.clip(0, 1) * 255).astype('u1')).resize((S // 2, S // 2), Image.BOX)) / 255.
        sfx = '' if which == 1 else '_usd'; d.materials.append(material(spec[0] + sfx, save(spec[0] + '_color' + sfx, I, 78), save(spec[0] + '_orm' + sfx, O, 70))); d.polygons.foreach_set('use_smooth', [True] * len(d.polygons)); d.normals_split_custom_set_from_vertices(B3(N).tolist()); print(part, 'faces', len(T), 'used %.2f' % m.mean(), 'mm/px %.3f' % px, flush=True)
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; bpy.context.preferences.filepaths.save_version = 0; DATA = load(); exp = os.environ.get('EXPORT') != '0'
    if exp:
        c = bpy.data.collections.new('USD'); SC.collection.children.link(c); build(2, c); [o.select_set(o.name in c.objects) for o in bpy.data.objects]; outward.fix(); bpy.ops.wm.usd_export(filepath=f'{OUT}/{NAME}.usdz', selected_objects_only=True); bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
    c = bpy.data.collections.new('Baekje_Incense_Burner'); SC.collection.children.link(c); build(1, c); [o.select_set(True) for o in c.objects]
    if exp: outward.fix(); bpy.ops.export_scene.gltf(filepath=f'{OUT}/{NAME}.glb', use_selection=True, export_image_format='AUTO')
    # ── .blend에만: 받침대, 빛 셋, 카메라
    k = bpy.data.collections.new('Display'); SC.collection.children.link(k); m = bpy.data.materials.new('Plinth'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.055, .016, .013, 1); b.inputs['Roughness'].default_value = .8; bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=.3, depth=.04, location=(0, 0, -.0201)); o = bpy.context.object; o.name = o.data.name = 'Plinth'; o.data.materials.append(m); [x.objects.unlink(o) for x in o.users_collection]; k.objects.link(o)
    for n, p, e, s, col in (('Key', (.62, -1.05, 1.55), 26, .35, (1, .88, .72)), ('Rim_Warm', (-1.0, .75, 1.0), 16, .4, (1, .80, .60)), ('Rim_Cool', (1.05, .85, .55), 8, .4, (.82, .88, 1))): l = bpy.data.lights.new(n, 'AREA'); l.energy = e; l.size = s; l.color = col; o = bpy.data.objects.new(n, l); o.location = p; o.rotation_euler = (Vector((0, 0, .32)) - o.location).to_track_quat('-Z', 'Y').to_euler(); k.objects.link(o)
    wd = bpy.data.worlds.new('World'); SC.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.10, .085, .07, 1); cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); k.objects.link(cam); cam.location = (.38, -1.32, .46); cam.rotation_euler = (Vector((0, 0, .305)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 62; cam.data.clip_start = .01
    SC.camera = cam; SC.render.engine = 'CYCLES'; SC.cycles.samples = 64; SC.render.resolution_x, SC.render.resolution_y = 900, 1200; SC.render.filepath = '//'; SC.view_settings.view_transform = 'AgX'
    if exp: bpy.ops.outliner.orphans_purge(do_recursive=True); outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{NAME}.blend', compress=True)
    if os.environ.get('SHOT'): SC.cycles.samples = 24; SC.render.filepath = os.environ['SHOT']; bpy.ops.render.render(write_still=True)
    print('폴리곤', sum(len(o.data.polygons) for o in c.objects), [(e, os.path.getsize(f'{OUT}/{NAME}.{e}')) for e in ('glb', 'usdz', 'blend') if os.path.exists(f'{OUT}/{NAME}.{e}')])
