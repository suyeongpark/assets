"""나전국화넝쿨무늬상자를 만들어 glb, usdz, blend로 내보낸다. bpy 4.5, numpy, Pillow, node가 필요하다.
    python najeonchilgi.py       (FAST=1이면 그림을 작게, EXPORT=0이면 내보내지 않음, SHOT=파일이면 한 장 그려 봄)
상자의 모양은 web/src/box.js, 무늬는 pattern.py가 만든 web/src/pattern.bin.gz를 웹페이지와 함께 쓴다.
자개의 빛깔은 보는 각도에 따라 바뀌지 않고, 비스듬히 35도에서 본 색 하나를 조각마다 구워 넣는다."""
import bpy, json, math, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
from mathutils import Vector
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, OUT); import inlay as N
FAST = os.environ.get('FAST') == '1'; TMP = tempfile.mkdtemp(); PX = 3. if FAST else 9.5; bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; ss = N.ss

# ── 모양: 웹의 box.js를 node로 실행해 받는다. three와 잡음은 필요한 만큼만 흉내 낸다
noise = open(OUT + '/../../shared/noise.js').read().split('function texture')[0].split("import * as THREE from 'three';")[1].replace('export ', '')
js = "const THREE={BufferGeometry:class{constructor(){this.a={}}setAttribute(k,v){this.a[k]=v.a}setIndex(i){this.i=i}scale(){return this}},Float32BufferAttribute:class{constructor(a){this.a=a}}};\n" + noise + '\n'.join(l for l in open(OUT + '/web/src/box.js').read().splitlines() if not l.startswith('import')).replace('export { Bag };', '').replace('export ', '') + "\nconst o={};for(const [k,f] of [['Body',buildBody],['Lid',buildLid],['Tray',buildTray]]){const g=f();o[k]={...g.a,i:g.i};}o.y={Body:0,Lid:BODY+GAP,Tray:BODY+LIP+.1};process.stdout.write(JSON.stringify(o));"
open(TMP + '/a.mjs', 'w').write(js); G = json.loads(subprocess.run(['node', TMP + '/a.mjs'], capture_output=True, check=True, text=True).stdout)

# ── 무늬 굽기. 아홉 면을 그림 한 장에 늘어놓는다(왼쪽 위에서의 자리, mm)
J, F = N.load(); AT = dict(top=(0, 0), bodL=(332, 0), bodF=(0, 187), bodR=(332, 187), bodB=(0, 342.4), lidL=(332, 342.4), lidR=(332, 384.4), lidF=(0, 497.8), lidB=(0, 539.8)); AW, AH = 517., 580.; W, H = int(AW * PX), int(AH * PX)
def fbm(n, beta, seed): f = np.fft.fftfreq(n)[:, None] ** 2 + np.fft.rfftfreq(n)[None] ** 2; f[0, 0] = 1; r = np.random.default_rng(seed); s = np.fft.irfft2((r.standard_normal(f.shape) + 1j * r.standard_normal(f.shape)) * f ** (-beta / 2), (n, n)); return ((s - s.mean()) / s.std() * .17 + .5).clip(0, 1).astype('f4')
N1, N2 = fbm(1024, 1.3, 1), fbm(1024, .8, 2); tap = lambda T, u, v: T[(v * 1024).astype(int) % 1024, (u * 1024).astype(int) % 1024]
LJ = json.load(open(OUT + '/web/src/nacre.json')); LUT = np.array(LJ['rgb']).reshape(-1, 3)
def irid(t): x = np.clip((t - LJ['lo']) / (LJ['hi'] - LJ['lo']), 0, 1) * (len(LUT) - 1); c = np.stack([np.interp(x, np.arange(len(LUT)), LUT[:, k]) for k in range(3)], -1); return (c @ [.32, .5, .18] * .55 + .30)[..., None] * .70 + c * .30
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-6, 1) ** (1 / 2.4) - .055); mix = lambda a, b, t: a + (np.asarray(b, 'f4') - a) * t[..., None]
COL = np.zeros((H, W, 3), 'f4'); COL[:] = (.010, .006, .0045); ORM = np.ones((H, W, 3), 'f4') * [1, .34, 0]; HT = np.zeros((H, W), 'f4'); rnd = np.random.default_rng(7)
for (name, w, h), a in zip(J['faces'], F):
    D, I, E, U, V = N.raster(a, w, h, PX); hh, ww = min(D.shape[0], H - int(AT[name][1] * PX)), min(D.shape[1], W - int(AT[name][0] * PX)); D, I, E, U, V = (v[:hh, :ww] for v in (D, I, E, U, V)); x, y = np.meshgrid((np.arange(ww) + .5) / PX, (np.arange(hh) + .5) / PX); sh = AT[name][0] * .01; n1, n2 = tap(N1, x / 150 + sh, y / 150), tap(N2, x / 30 + sh, y / 30); edge = np.minimum(np.minimum(x, w - x), np.minimum(y, h - y)); C = mix(np.broadcast_to(np.array([.012, .0078, .006], 'f4'), (hh, ww, 3)), (.034, .015, .0075), ss(.5, .72, n1 * .7 + n2 * .3)); k = np.where(I >= 0, a[I, 3].astype(int), -1); r = .30 + .2 * (n2 - .5)
    C = mix(C, (.048, .026, .013), ss(.16, 0, D) * (D > 0) * ss(.4, .65, n2) * .6); C = mix(C, (.10, .046, .022), np.clip(ss(1.8, .2, edge + n2 * 1.4) * (.3 + .9 * n2), 0, 1) * .8); cov = np.clip(.5 - D * PX, 0, 1); m = np.zeros((hh, ww), 'f4')
    lost = rnd.random(len(a)) < .012; bright = np.clip(rnd.normal(.80, .16, len(a)), .38, 1.05); s = np.modf(a[:, 3])[0]; nac = (k >= 0) & (k <= N.HEART) & (D < .4); q = nac & ~lost[I]; g = s[I[q]] * 57; ln = (x[q] * np.cos(g) + y[q] * np.sin(g)) * 2.6 + n1[q] * 5; rip = np.sin(ln * 2.2) * .6 + np.sin(ln * 5.3) * .4; t = a[I[q], 7] * .965 + rip * 5 + (n1[q] - .5) * 20; c = irid(t) * .95 * bright[I[q]][:, None] * (1 + .16 * rip)[:, None]; cut = 1 - .85 * ss(.055 + .4 / PX, .02, E[q])
    am = ss(.5, .75, n1[q] * .6 + n2[q] * .4)[:, None] * [.10, .30, .55]; c = c * (1 - am); C[q] = C[q] + (c * cut[:, None] + C[q] * (1 - cut[:, None]) - C[q]) * cov[q][:, None]; m[q] = .45 * cov[q]; r[q] += (.30 - r[q]) * cov[q]; B = HT[int(AT[name][1] * PX):, int(AT[name][0] * PX):][:hh, :ww]; B[:] = np.where(q, np.clip(.5 - D * PX * .6, 0, 1) * .028 * np.where(E < .06, .3, 1), 0)
    z = nac & lost[I]; C[z] = C[z] + (np.array([.045, .023, .012]) - C[z]) * cov[z][:, None]; r[z] = .7
    q = k == N.WIRE; tone = ss(.40, .66, n1 * .5 + n2 * .5)[..., None] * [.32, .23, .10] + [.17, .115, .06]; C[q] += (tone[q] - C[q]) * cov[q][:, None]; m[q] = .9 * cov[q]; r[q] = .42; B[q] = np.sqrt(np.clip(1 - (V[q] / .17) ** 2, 0, 1)) * .06
    for kk in (N.CORD, N.CORD1):
        q = k == kk; wd = a[I[q], 5]; rr = wd * (.25 if kk == N.CORD else .5); sd = np.sign(V[q]) if kk == N.CORD else 1.; c = (np.abs(V[q]) - rr) / rr * sd if kk == N.CORD else V[q] / rr; f = np.modf(U[q] / .64 + sd * c * .4 + 50)[0] * 2 - 1; gv = np.clip(ss(.55, 1, np.abs(f)) + ss(.8, 1, np.abs(c)), 0, 1); C[q] += (tone[q] * (1 - .75 * gv)[:, None] - C[q]) * cov[q][:, None]; m[q] = .85 * cov[q]; r[q] = .42; B[q] = (1 - gv) * .05
    i0, j0 = int(AT[name][0] * PX), int(AT[name][1] * PX); COL[j0:j0 + hh, i0:i0 + ww] = C[:hh, :ww]; ORM[j0:j0 + hh, i0:i0 + ww, 1] = np.clip(r, .15, 1)[:hh, :ww]; ORM[j0:j0 + hh, i0:i0 + ww, 2] = m[:hh, :ww]; print(name, flush=True)
gy, gx = np.gradient(HT * PX); nz = 1 / np.sqrt(1 + gx * gx + gy * gy); NRM = np.stack([-gx * nz, gy * nz, nz], -1) * .5 + .5; del gx, gy, nz, HT
def image(name, a, data=False, q=82, half=False):
    p = f'{TMP}/{name}.jpg'; i = Image.fromarray((np.clip(a if data else srgb(a), 0, 1) * 255 + .5).astype('u1'))
    if half: i = i.resize((i.width // 2, i.height // 2), Image.LANCZOS)
    i.save(p, quality=q, subsampling=1); print(name, i.size, os.path.getsize(p)); im = bpy.data.images.load(p); im.name = name; im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; im.pack(); return im
def mat(name, col, orm, nrm=None, coat=.15):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .16; X = []
    for k, im in enumerate((col, orm, nrm)):
        if im: x = t.nodes.new('ShaderNodeTexImage'); x.image = im; x.location = (-800, 300 - 320 * k); X.append(x)
    s = t.nodes.new('ShaderNodeSeparateColor'); s.location = (-450, -20); t.links.new(X[0].outputs[0], b.inputs['Base Color']); t.links.new(X[1].outputs[0], s.inputs[0]); t.links.new(s.outputs[1], b.inputs['Roughness']); t.links.new(s.outputs[2], b.inputs['Metallic'])
    if nrm: n = t.nodes.new('ShaderNodeNormalMap'); n.location = (-450, -340); t.links.new(X[2].outputs[0], n.inputs[1]); t.links.new(n.outputs[0], b.inputs['Normal'])
    return m
inl = mat('Najeon', image('Najeon_color', COL, q=80), image('Najeon_orm', ORM, True, 78, True), image('Najeon_normal', NRM, True, 80, True)); del COL, ORM, NRM
Y, X = np.meshgrid(np.arange(1024) / 1024, np.arange(1024) / 1024, indexing='ij'); n1, n2 = tap(N1, X, Y), tap(N2, X * 2, Y * 2); c = mix(np.broadcast_to(np.array([.012, .0078, .006], 'f4'), (1024, 1024, 3)), (.036, .016, .008), ss(.45, .75, n1 * .7 + n2 * .3)); plain = mat('Lacquer', image('Lacquer_color', c), image('Lacquer_orm', np.stack([np.ones_like(n1), .28 + .22 * n2, np.zeros_like(n1)], -1), True))

# ── 물체. 웹의 (동, 위, 남)을 블렌더의 (동, 북, 위)로
col = bpy.data.collections.new('Najeonchilgi'); SC.collection.children.link(col); FN = [f[0] for f in J['faces']]; FH = [f[2] for f in J['faces']]; objs = []
for name, y in G['y'].items():
    g = G[name]; p, n, f, q = (np.array(g[k], 'f8') for k in ('position', 'normal', 'aF', 'aP')); p, n, q, T = p.reshape(-1, 3), n.reshape(-1, 3), q.reshape(-1, 2), np.array(g['i']).reshape(-1, 3); t = p[T]; T = T[np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) > 1e-6]; uv = q / 200.; f = f.astype(int)
    for i, k in enumerate(FN): m = f == i; uv[m] = np.stack([(q[m, 0] + AT[k][0]) / (W / PX), 1 - (FH[i] - q[m, 1] + AT[k][1]) / (H / PX)], 1)
    B = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1); d = bpy.data.meshes.new(name); d.from_pydata((B(p) * .001).tolist(), [], T.tolist()); sl = [inl, plain] if name != 'Tray' else [plain]; [d.materials.append(x) for x in sl]; l = d.uv_layers.new(name='UVMap'); ids = np.empty(len(d.loops), 'i4'); d.loops.foreach_get('vertex_index', ids); l.data.foreach_set('uv', uv.astype('f4')[ids].ravel()); d.polygons.foreach_set('use_smooth', [True] * len(d.polygons)); d.polygons.foreach_set('material_index', ((f[T[:, 0]] > 8) & (len(sl) > 1)).astype(int).tolist()); d.normals_split_custom_set_from_vertices(B(n).tolist()); o = bpy.data.objects.new(name, d); o.location.z = y * .001; col.objects.link(o); objs.append(o)
for o in objs: o.select_set(True)
if os.environ.get('EXPORT') != '0':
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT + '/najeonchilgi.glb', use_selection=True, export_image_format='AUTO'); bpy.ops.wm.usd_export(filepath=OUT + '/najeonchilgi.usdz', selected_objects_only=True)

# ── .blend에만: 받침, 조명, 카메라
st = bpy.data.collections.new('Stage'); SC.collection.children.link(st); d = bpy.data.meshes.new('Plinth'); d.from_pydata([(x, y, z) for z in (-.1, 0) for x, y in ((-.65, -.42), (.65, -.42), (.65, .42), (-.65, .42))], [], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); m = bpy.data.materials.new('Felt'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.045, .041, .040, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .95; d.materials.append(m); st.objects.link(bpy.data.objects.new('Plinth', d))
look = lambda o, t: setattr(o, 'rotation_euler', (Vector(t) - o.location).to_track_quat('-Z', 'Y').to_euler())
for nm, loc, e, s, c in (('Key', (-.55, -.65, .95), 16, .35, (1, .93, .84)), ('Fill', (.9, -.3, .55), 5, .5, (.75, .85, 1)), ('Back', (-.5, .75, 1.1), 7, .4, (1, .9, .8))): li = bpy.data.lights.new(nm, 'AREA'); li.energy = e; li.size = s; li.color = c; o = bpy.data.objects.new(nm, li); o.location = loc; look(o, (0, 0, .09)); st.objects.link(o)
wd = bpy.data.worlds.new('World'); SC.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.03, .028, .028, 1); cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); st.objects.link(cam); cam.location = (-.40, -.78, .46); cam.data.lens = 55; cam.data.clip_start = .01; look(cam, (0, 0, .088))
SC.camera = cam; SC.render.engine = 'CYCLES'; SC.cycles.samples = 64; SC.render.resolution_x, SC.render.resolution_y = 1280, 800; SC.render.filepath = '//'; SC.view_settings.view_transform = 'AgX'; bpy.context.preferences.filepaths.save_version = 0
if os.environ.get('EXPORT') != '0': outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/najeonchilgi.blend', compress=True)
if os.environ.get('SHOT'): SC.cycles.samples = 24; SC.render.filepath = os.environ['SHOT']; bpy.ops.render.render(write_still=True)
print('폴리곤', sum(len(o.data.polygons) for o in objs), [(e, os.path.getsize(f'{OUT}/najeonchilgi.{e}')) for e in ('glb', 'usdz', 'blend') if os.path.exists(f'{OUT}/najeonchilgi.{e}')])
