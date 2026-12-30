"""백자 달항아리: 온전한 것과 반으로 자른 것을 만들어 glb, usdz, blend로 내보낸다. bpy 4.5, numpy, Pillow, node가 필요하다.
   python3 moon-jar.py    (FAST=1이면 그림을 작게, EXPORT=0이면 내보내지 않음, SHOT=파일이면 한 장 그려 봄)
모양은 web/src/shape.js, 잔금은 web/src/cracks.webp를 웹페이지와 함께 쓴다. 유약의 색과 요철은 web/src/porcelain.js의 셈을 옮겨 그림으로 굽는다."""
import bpy, json, math, os, subprocess, tempfile
import numpy as np
from PIL import Image
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
import sys; sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.path.dirname(os.path.abspath(__file__)); FAST = os.environ.get('FAST') == '1'; TMP = tempfile.mkdtemp(); TAU = 2 * math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; F = np.float32
NA = 256                                                                # 둘레를 나누는 수
JS = f"""import {{ rows, grid, seamH }} from '{OUT}/web/src/shape.js'; const P = rows(.55), g = grid(P, {NA}, {{ unit: 1 }}), r = a => Array.from(a, v => +v.toFixed(5)); process.stdout.write(JSON.stringify({{ S: P.S, rows: P, seam: Array.from({{ length: 257 }}, (_, i) => seamH(i / 256 * Math.PI * 2)), p: r(g.p), n: r(g.n) }}));"""
open(TMP + '/a.mjs', 'w').write(JS); J = json.loads(subprocess.run(['node', TMP + '/a.mjs'], capture_output=True, check=True, text=True).stdout)
S, R = J['S'], J['rows']; M, W = len(R), NA + 1; P0 = np.array(J['p'], F).reshape(M, W, 3); N0 = np.array(J['n'], F).reshape(M, W, 3); sv = np.array([r['s'] for r in R]); part = np.array([r['part'] for r in R]); ao = np.array([r['ao'] for r in R], F); hv = np.array([r['h'] for r in R]); SEAM = np.array(J['seam']); top = int(np.argmin(abs(sv))); s0 = sv[0]

# ── 무늬: 웹의 GLSL과 같은 셈
def h13(x, y, z):
    with np.errstate(over='ignore'):
        U = np.uint32; n = (x.astype(np.int32).astype(U) * U(1597334673)) ^ (y.astype(np.int32).astype(U) * U(3812015801)) ^ (z.astype(np.int32).astype(U) * U(2798796415)); n = n * U(1597334673); n ^= n >> U(15); n *= U(2246822519); n ^= n >> U(13)
    return n.astype(F) * F(1 / 4294967295)
def vn(x, y, z):
    x, y, z = (np.asarray(v, F) for v in np.broadcast_arrays(x, y, z)); i = [np.floor(v) for v in (x, y, z)]; f = [v - k for v, k in zip((x, y, z), i)]; f = [t * t * t * (t * (t * 6 - 15) + 10) for t in f]; L = lambda a, b, t: a + (b - a) * t; H = lambda a, b, c: h13(i[0] + a, i[1] + b, i[2] + c)
    return L(L(L(H(0, 0, 0), H(1, 0, 0), f[0]), L(H(0, 1, 0), H(1, 1, 0), f[0]), f[1]), L(L(H(0, 0, 1), H(1, 0, 1), f[0]), L(H(0, 1, 1), H(1, 1, 1), f[0]), f[1]), f[2])
v3 = lambda P, k=1., o=0.: vn(P[0] * k + o, P[1] * k + o, P[2] * k + o)
fb = lambda P, k=1., o=0.: vn(P[0] * k + o, P[1] * k + o, P[2] * k + o) * .53 + vn((P[0] * k + o) * 2.03 + 7, (P[1] * k + o) * 2.03 + 7, (P[2] * k + o) * 2.03 + 7) * .27 + vn((P[0] * k + o) * 4.1 + 19, (P[1] * k + o) * 4.1 + 19, (P[2] * k + o) * 4.1 + 19) * .20
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
mix = lambda a, b, t: a + (b - a) * t; col = lambda c, d, t: c + (np.asarray(d, F) - c) * np.asarray(t, F)[..., None]; bell = lambda x, w: np.exp(-(x / w) ** 2)
def spots(P, o, c, r, seed):
    q = [(v + o) / c for v in P]; i = [np.floor(v) for v in q]; h = lambda k: h13(*(np.floor(v + k) for v in i)); z = h(seed); rr = r * (.35 + .65 * h(seed + 5)); d = 0
    for v, k, e in zip(q, i, (11, 17, 23)): d = d + ((v - k - ((h(seed + e) - .5) * (1 - 2 * r / c) + .5)) * c) ** 2
    return np.sqrt(d), rr, z
def surface(a, s):                                                      # 각과 길이 -> 겉면의 점(cm)
    j = np.clip(np.interp(s, sv, np.arange(M)), 0, M - 1.001); i = (a / TAU * NA) % NA; j0, i0 = j.astype(int), i.astype(int); f, g = (j - j0)[..., None], (i - i0)[..., None]; q = (P0[j0, i0] * (1 - g) + P0[j0, i0 + 1] * g) * (1 - f) + (P0[j0 + 1, i0] * (1 - g) + P0[j0 + 1, i0 + 1] * g) * f; return [q[..., k].astype(F) for k in range(3)], part[np.clip(np.round(j).astype(int), 0, M - 1)]
def runs(P, a, s): rn = vn(P[0] * .75 + 5, P[1] * .055 + 5, P[2] * .75 + 5) * .65 + vn(P[0] * 1.9 + 2, P[1] * .09 + 2, P[2] * 1.9 + 2) * .35; end = mix(43., 50.5, vn(a * 3, 1., 8.)); return ss(.50, .80, rn) * ss(14, 34, s) * (1 + 1.6 * bell(s - end, 1.5)) * (1 - ss(end - .4, end + 1.8, s))
def relief(P, a, s, inner, run):                                        # 높이(mm)
    k = 1. if inner else 0.; h = (vn(a * 1.1, s * 1.9, 3.) - .5) * mix(.060, .40, k) + (vn(a * 2.3 + 4, s * 5.1, 7.) - .5) * mix(.020, .11, k) + (v3(P, .34, 3.) - .5) * .42 + (v3(P, .82, 9.) - .5) * .10 + (v3(P, 4.6) - .5) * .0085
    if not inner: h = h + run * .16
    d, r, z = spots(P, 0, .50, .040, 1); h = h - (1 - ss(r * .35, r * 1.25, d)) * r * 4. * (z < .80); d, r, z = spots(P, 3, 1.9, .105, 40); return h + (1 - ss(0, r * 1.6, d)) * .10 * (z < .5)
CK = np.asarray(Image.open(OUT + '/web/src/cracks.webp').convert('RGB'), F) / 255
def paint(a, s, inner, px):                                             # 색, 거칠기, 유약이 덮인 정도, 높이
    P, pt = surface(a, s); big, mid = fb(P, .13, 3.), v3(P, .55, 11.); run = 0 * s if inner else runs(P, a, s); T = .30 * (1 + (big - .5) * 1.3 + (mid - .5) * .5) + run * .24; bare = 0 * s
    if inner: T = T * .75
    else:
        T = (T + .62 * bell(s - 2.35, .42) + .50 * bell(s - (S - 9.1), .55) * (.6 + .8 * mid)) * mix(.36, 1., ss(0, .55, abs(s))); hs = np.interp(s, sv, hv) - np.interp(a, np.linspace(0, TAU, 257), SEAM); jk = ss(-.30, .80, .50 * np.sin(2 * a + 4.1) + .35 * np.sin(3 * a + .4) + .30 * np.sin(7 * a + .4) + .16 * np.sin(13 * a + 1)); jw = .30 * (1.05 + .30 * np.sin(4 * a + 2.6) + .20 * np.sin(11 * a)); T = T * mix(1., .62, jk * bell(hs - .05, jw)) + .13 * jk * (.5 + mid) * bell(hs + .42, jw); e = (vn(a * 8, s * .8, 2.) - .5) * .36 + (v3(P, 3.7) - .5) * .16
        bare = np.where(pt == 3, ss(S - 7.15, S - 6.98, s + e), np.where(pt == 4, 1., np.where(pt == 5, 1 - ss(S - 5.95, S - 5.72, s + e * .8), 0.))); bare = np.maximum(bare, ss(.70, .76, vn(a * 6, s * 1.3, 5.)) * ss(S - 8.4, S - 7.6, s) * (pt == 3))
    gr = v3(P, 31.) * .55 + v3(P, 73.) * .45; C = np.asarray((.890, .872, .832), F) * (.975 + .05 * gr)[..., None]; C = C * col(np.broadcast_to(np.array((.972, .988, 1.004), F), C.shape), (1.010, .997, .970), ss(.32, .68, big)); C = C * (1 - .055 * ss(.45, .75, fb(P, .31, 20.)))[..., None]
    if inner: C = C * np.asarray((.93, .915, .88), F); st, rim = (1 - ss(2., 18., P[1] + (big - .5) * 22)) * .8, 0 * s
    else:
        st = rim = 0 * s
        for i, (x, y, z, r) in enumerate(((10.5, 11., 12.5, 7.), (-10., 14., -15., 6.), (-13.5, 34., 7.5, 3.8))): d = np.sqrt((P[0] - x) ** 2 + ((P[1] - y) * .72) ** 2 + (P[2] - z) ** 2) - r + (fb(P, .27, i * 5.) - .5) * 9 + (v3(P, 1.7) - .5) * 1.1; k = .55 if i == 2 else 1.; st = np.maximum(st, (1 - ss(-3.5, .8, d)) * k); rim = np.maximum(rim, (1 - ss(.05, .55, abs(d + .25))) * k)
    C = col(C, C * np.asarray((.955, .875, .715), F), np.clip(st * .62 + rim * .20, 0, 1)); d, r, z = spots(P, 1, 1.05, .034, 60); m = z < .42; C = col(C, (.15, .085, .045), (1 - ss(r * .35, r + px * .5, d)) * .85 * m); C = col(C, C * np.asarray((.86, .72, .52), F), (1 - ss(r, r * 4.5, d)) * .30 * m); d, r, z = spots(P, 9, 4.2, .13, 80); C = col(C, (.40, .29, .17), (1 - ss(r * .1, r, d)) * .42 * (z < .5))
    if not inner:
        ck = CK[np.clip((s / S * CK.shape[0]).astype(int), 0, CK.shape[0] - 1), np.clip((a / TAU * CK.shape[1]).astype(int), 0, CK.shape[1] - 1)]; d = ck[..., 0] * .16 - .012; w = px * .8 + .002; cr = np.clip(.5 - d / w, 0, 1) * .75 * (pt < 4); C = C + (C * .80 + (np.asarray((.36, .25, .14), F) - C * .80) * ck[..., 1:2] - C) * (cr * .92)[..., None]; C = col(C, C * np.asarray((.93, .86, .74), F), (1 - ss(0, .16, ck[..., 0] * .16)) * ck[..., 1] * .38)
    path = T * (1 + 1.15); C = C * np.exp(-np.asarray((.066, .040, .054), F) * path[..., None]) + np.asarray((.010, .013, .013), F) * (1 - np.exp(-.8 * path))[..., None]; h = relief(P, a, s, inner, run)
    if not inner:
        c0 = col(np.broadcast_to(np.array((.66, .565, .44), F), C.shape), (.57, .41, .26), ss(.35, .7, fb(P, 1.1, 4.))) * (.86 + .24 * gr)[..., None]; sd = ss(.60, .72, v3(P, 13.) * .7 + v3(P, 29.) * .3) * ss(.35, .6, v3(P, .9, 2.)); g = h13(*(np.floor(v * 15) for v in P)) > .55; c0 = c0 + (np.where(g[..., None], np.asarray((.50, .40, .29), F), np.asarray((.80, .76, .68), F)) - c0) * (sd * .8)[..., None]; C = C + (c0 - C) * bare[..., None]; C = col(C, C * np.asarray((.95, .78, .55), F), 1.2 * bare * (1 - bare)); h = h * (1 - bare) + bare * (.10 * v3(P, 13.) + sd * .12)
    return C, mix(.34, .86, bare), 1 - bare, h, np.hypot(P[0], P[2])

# ── 그림으로 굽기. 겉: 위에서 아래로 입술부터 굽 안쪽 바닥까지, 속: 위가 입술
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-6, 1) ** (1 / 2.4) - .055)
def save(name, a, data=False, q=88, half=False):
    p = f'{TMP}/{name}.jpg'; i = Image.fromarray((np.clip(a if data else srgb(a), 0, 1) * 255 + .5).astype('u1')); i = i.resize((i.width // 2, i.height // 2), Image.LANCZOS) if half else i; i.save(p, quality=q, subsampling=0 if q > 85 else 2); i = bpy.data.images.load(p); i.name = name; i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; i.pack(); return i
def bake(name, inner, w, h):
    if FAST: w, h = w // 4, h // 4
    lo, hi = (s0, 0.) if inner else (0., S); u = (np.arange(w) + .5) / w * TAU; u = u if inner else TAU - u; px = (hi - lo) / h; o = [[] for _ in range(6)]
    for y in range(0, h, 128):
        s = (hi if inner else lo) + (np.arange(y, min(h, y + 128)) + .5) / h * (hi - lo) * (-1 if inner else 1); A, B = np.meshgrid(u.astype(F), s.astype(F)); c, r, g, z, rad = paint(A, B, inner, px); a = np.interp(B, sv, ao)
        for l, v in zip(o, (c, r, g, z, rad, a)): l.append(np.asarray(v, F))
    c, r, g, z, rad, a = (np.concatenate(l) for l in o); du = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * TAU * np.maximum(rad, 1.5) / w) * .1; dv = np.gradient(z, axis=0) / px * -.1; n = np.stack([-du, -dv, np.ones_like(du)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)     # 그림의 위쪽이 +v
    return save(name + '_color', c, q=90), save(name + '_orm', np.stack([a, r, r * 0], -1), True, 82, True), save(name + '_normal', n * .5 + .5, True, 90), save(name + '_coat', np.stack([g] * 3, -1), True, 82, True)
def mat(name, tex, coat=True):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Metallic'].default_value = 0; b.inputs['IOR'].default_value = 1.5; t = []
    for k, i in enumerate(tex): x = nt.nodes.new('ShaderNodeTexImage'); x.image = i; x.location = (-900, 500 - k * 300); t.append(x)
    nt.links.new(t[0].outputs[0], b.inputs['Base Color']); q = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t[1].outputs[0], q.inputs[0]); nt.links.new(q.outputs[1], b.inputs['Roughness']); nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t[2].outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    if coat: b.inputs['Coat Roughness'].default_value = .08; nt.links.new(nm.outputs[0], b.inputs['Coat Normal']); q2 = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t[3].outputs[0], q2.inputs[0]); nt.links.new(q2.outputs[0], b.inputs['Coat Weight'])
    return m
glaze, inside = mat('Glaze', bake('Glaze', False, 4096, 2048)), mat('Glaze_Inside', bake('Inside', True, 2048, 1024))
def clay():                                                             # 자른 면: 흙의 속살과 기공
    n = 256 if FAST else 1024; X, Y = np.meshgrid(np.arange(n, dtype=F) / n * 24, np.arange(n, dtype=F) / n * 24); P = [X, Y, X * 0]; g = v3(P, 11.) * .6 + v3(P, 27.) * .4; C = np.asarray((.760, .735, .680), F) * (.93 + .12 * g)[..., None]; d, r, z = spots(P, 7, .9, .10, 9); C = col(C, (.46, .34, .22), (1 - ss(r * .4, r, d)) * .55 * (z < .22)); m = bpy.data.materials.new('Clay'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = save('Clay_color', C); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .82; m.node_tree.links.new(t.outputs[0], b.inputs['Base Color']); return m
clay = clay()

# ── 형상. 웹의 (오른쪽, 위, 앞) -> 블렌더의 (오른쪽, 뒤, 위)
B3 = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1).reshape(-1, 3)
def mesh(name, i0, n, mats, coll, cap=False):                           # i0부터 n칸
    I = [(i0 + k) % NA if n < NA else i0 + k for k in range(n + 1)]; w = n + 1; p, nn = P0[:, I] * .01, N0[:, I]; V, Q = [B3(p)], [B3(nn)]; T, uv, mi = [], [], []; U = np.array([(i0 + k) / NA for k in range(n + 1)]); vi, vo = (sv - s0) / -s0, 1 - sv / S
    for j in range(M - 1):
        ins = j < top; f = vi if ins else vo; u = U if ins else 1 - U
        for i in range(n):
            a, b, d, e = j * w + i, j * w + i + 1, (j + 1) * w + i, (j + 1) * w + i + 1; ta, tb, td, te = (u[i], f[j]), (u[i + 1], f[j]), (u[i], f[j + 1]), (u[i + 1], f[j + 1])
            if R[j]['r'] > 0: T.append((a, b, d)); uv += [ta, tb, td]; mi.append(int(ins))
            if R[j + 1]['r'] > 0: T.append((b, e, d)); uv += [tb, te, td]; mi.append(int(ins))
    k0 = M * w
    if cap:
        for i in (0, n):
            q = p[:, i]; a = TAU * I[i] / NA; r = q[:, 0] * math.cos(a) + q[:, 2] * math.sin(a); nrm = np.array([math.sin(a), 0, -math.cos(a)]) * (1 if i == 0 else -1); t = tessellate_polygon([[Vector((x, y, 0)) for x, y in zip(r, q[:, 1])]]); V.append(B3(q)); Q.append(B3(np.tile(nrm, (M, 1))))
            for x in t:
                A = q[list(x)]; x = x if np.dot(np.cross(A[1] - A[0], A[2] - A[0]), nrm) > 0 else x[::-1]; T.append(tuple(k0 + v for v in x)); uv += [(r[v] / .24, q[v, 1] / .24) for v in x]; mi.append(2)
            k0 += M
    d = bpy.data.meshes.new(name); d.from_pydata(np.concatenate(V).tolist(), [], T); [d.materials.append(m) for m in mats]; d.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(uv, F).ravel()); d.polygons.foreach_set('material_index', mi); d.polygons.foreach_set('use_smooth', [True] * len(T)); d.normals_split_custom_set_from_vertices(np.concatenate(Q).tolist()); o = bpy.data.objects.new(name, d); coll.objects.link(o); return o
C = bpy.data.collections.new('Moon_Jar'); SC.collection.children.link(C); jar = mesh('Moon_Jar', 0, NA, [glaze, inside], C); half = mesh('Moon_Jar_Section', NA // 2, NA // 2, [glaze, inside, clay], C, True); half.location = (.58, 0, 0)
for o in bpy.data.objects: o.select_set(True)
if os.environ.get('EXPORT') != '0':
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT + '/moon-jar.glb', use_selection=True, export_image_format='AUTO'); bpy.ops.wm.usd_export(filepath=OUT + '/moon-jar.usdz', selected_objects_only=True)

# ── .blend에만: 받침, 부드러운 창빛, 카메라
Y = bpy.data.collections.new('Studio'); SC.collection.children.link(Y)
def plain(name, c, r): m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; return m
def quads(name, v, f, m): d = bpy.data.meshes.new(name); d.from_pydata(v, [], f); d.materials.append(m); o = bpy.data.objects.new(name, d); Y.objects.link(o); return o
quads('Table', [(x, y, z) for z in (-.04, 0) for x, y in ((-.5, -.36), (1.08, -.36), (1.08, .36), (-.5, .36))], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], plain('Table', (.11, .055, .03), .42)); quads('Backdrop', [(-4, 1.1, -1), (5, 1.1, -1), (5, 1.1, 3), (-4, 1.1, 3)], [(0, 1, 2, 3)], plain('Backdrop', (.42, .39, .34), .95))
for n, at, sz, e, c in (('Window', (-1.5, -.9, 1.1), 1.1, 42, (1, .95, .88)), ('Fill', (2.2, -1.6, 1.0), 1.6, 9, (.80, .88, 1))): l = bpy.data.lights.new(n, 'AREA'); l.energy = e; l.size = sz; l.color = c; o = bpy.data.objects.new(n, l); o.location = at; o.rotation_euler = (Vector((.25, 0, .2)) - o.location).to_track_quat('-Z', 'Y').to_euler(); Y.objects.link(o)
wd = bpy.data.worlds.new('World'); SC.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.60, .62, .66, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .16; cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); Y.objects.link(cam); cam.location = (.28, -2.1, .50); cam.rotation_euler = (Vector((.28, 0, .205)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 58; cam.data.clip_start = .01
SC.camera = cam; SC.render.engine = 'CYCLES'; SC.cycles.samples = 64; SC.render.resolution_x, SC.render.resolution_y = 1280, 800; SC.render.filepath = '//'; SC.view_settings.view_transform = 'AgX'; bpy.context.preferences.filepaths.save_version = 0
if os.environ.get('EXPORT') != '0': outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/moon-jar.blend', compress=True)
if os.environ.get('SHOT'): SC.cycles.samples = 32; SC.render.filepath = os.environ['SHOT']; bpy.ops.render.render(write_still=True)
print('폴리곤', {o.name: len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'}, [(e, os.path.getsize(f'{OUT}/moon-jar.{e}')) for e in ('glb', 'usdz', 'blend') if os.path.exists(f'{OUT}/moon-jar.{e}')])
