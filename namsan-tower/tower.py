"""N서울타워(남산타워) 모델. 단위 m, 바닥이 z=0, 꼭대기가 z=236.7.
  python tower.py [출력 폴더]   -> namsan_tower.blend / .glb / .usdz 와 미리보기 그림
높이는 공개 수치(전체 236.7, 탑신 135.7, 안테나 101), 나머지 치수는 사진에서 잰 비율이다."""
import bpy, sys, os, time, numpy as np
from math import pi, cos, sin
from mathutils import Vector
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
def col(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
TOWER, AROUND = col('Tower'), col('Surroundings')
MAT = {}
def mat(n, c, metal=0., rough=.6, emit=None, strength=0.):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    MAT[n] = m
for a in [('Concrete', (.66, .63, .53), 0, .75), ('Cladding', (.40, .37, .29), .30, .45), ('White', (.82, .83, .82), 0, .5), ('Glass', (.018, .030, .036), .1, .08), ('Frame', (.34, .34, .32), .6, .4), ('Dark', (.045, .047, .05), .4, .55), ('Steel', (.40, .42, .43), .8, .42), ('Red', (.62, .035, .03), 0, .45), ('MastWhite', (.85, .85, .83), 0, .45), ('Paving', (.42, .40, .37), 0, .85), ('Lamp', (1, 1, 1), 0, .5, (1, .9, .75), 0.), ('Beacon', (1, .1, .05), 0, .4, (1, .05, .02), 0.)]: mat(*a)
class Part:
    """같은 재질의 조각을 모아 하나의 메시로 만든다."""
    def __init__(s, name, m, c=TOWER, smooth=False): s.n, s.m, s.c, s.sm, s.v, s.f = name, m, c, smooth, [], []
    def add(s, v, f): k = len(s.v); s.v += [tuple(map(float, q)) for q in v]; s.f += [[i+k for i in q] for q in f]
    def lathe(s, prof, seg=128):
        n = len(prof); s.add([(r*cos(a), r*sin(a), z) for a in np.arange(seg)/seg*2*pi for r, z in prof], [[i*n+j, (i+1) % seg*n+j, (i+1) % seg*n+j+1, i*n+j+1] for i in range(seg) for j in range(n-1)]); return s
    def beam(s, p, q, w, h=None, sides=4):
        p, q = Vector(p), Vector(q); d = (q-p).normalized(); u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .95 else Vector((1, 0, 0))).normalized(); t = u.cross(d); h = h or w; o = pi/4 if sides == 4 else 0; k = 2**.5/2 if sides == 4 else .5
        ring = [u*cos(o+i/sides*2*pi)*w*k*1. + t*sin(o+i/sides*2*pi)*h*k for i in range(sides)]; s.add([p+r for r in ring]+[q+r for r in ring], [[i, (i+1) % sides, (i+1) % sides+sides, i+sides] for i in range(sides)]+[list(range(sides))[::-1], list(range(sides, 2*sides))]); return s
    def ring(s, r, z, w, seg=96, h=None): h = h or w; return s.lathe([(r-w/2, z-h/2), (r+w/2, z-h/2), (r+w/2, z+h/2), (r-w/2, z+h/2), (r-w/2, z-h/2)], seg)
    def done(s):
        m = bpy.data.meshes.new(s.n); m.from_pydata(s.v, [], s.f); m.materials.append(MAT[s.m]); o = bpy.data.objects.new(s.n, m); s.c.objects.link(o)
        import bmesh; b = bmesh.new(); b.from_mesh(m); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); b.free()
        if s.sm: m.polygons.foreach_set('use_smooth', [True]*len(m.polygons)); m.set_sharp_from_angle(angle=.5)
        return o
pol = lambda r, a, z: (r*cos(a), r*sin(a), z)
circ = lambda n, o=0.: [(i+o)/n*2*pi for i in range(n)]
P = {k: Part(k, *v) for k, v in dict(Shaft=('Concrete', TOWER, True), PodWall=('Cladding', TOWER, True), PodWhite=('White', TOWER, True), Glass=('Glass', TOWER, True), Frames=('Frame',), Under=('Dark',), Steel=('Steel',), Red=('Red',), MastWhite=('MastWhite',), Plaza=('White', TOWER, True), Paving=('Paving', TOWER, True), Lamps=('Lamp',), Beacons=('Beacon',)).items()}

# ── 탑신: 위로 갈수록 살짝 가늘어지고 1.5m마다 이음 홈이 있다
R = lambda z: 6.7-1.25*min(1, z/97)**.8
prof = [];
for z in np.arange(0, 99, 1.5): prof += [(R(z)-.05, z), (R(z), z+.09), (R(z+1.4), z+1.41), (R(z+1.5)-.05, z+1.5)]
P['Shaft'].lathe(prof, 96)
# ── 중간 구간: 유리로 감싼 부분과 위아래 원형 작업대 (사진에서 z 약 23, 36)
P['Glass'].lathe([(7.0, 24.0), (7.0, 35.6)], 72)
for a in circ(36): P['Frames'].beam(pol(7.06, a, 23.8), pol(7.06, a, 35.8), .14, .22)
for z in (24, 27, 30, 33, 35.7): P['Frames'].ring(7.06, z, .24, 72)
def platform(z, ro, ri):
    s = P['Steel']; n = 40
    for a in circ(n): s.beam(pol(ri, a, z), pol(ro, a, z+.25), .14, .28); s.beam(pol(ri, a, z-1.7), pol(ro-.4, a, z+.1), .11); s.beam(pol(ro, a, z+.2), pol(ro, a, z+1.45), .06)
    for r in np.linspace(ri+.5, ro, 6): s.ring(r, z+.12, .13, 80)
    for h in (.75, 1.1, 1.45): s.ring(ro, z+h, .07, 80)
platform(36.3, 10.3, 6.2); platform(23.0, 10.1, 6.4)
for a in (.4, 2.2, 3.9): p = Vector(pol(8.6, a, 24.7)); P['PodWhite'].beam(p, p+Vector((cos(a), sin(a), .15))*.35, 1.7, sides=20); P['Steel'].beam(p-Vector((0, 0, 1.6)), p, .12)   # 접시 안테나

# ── 전망대
def drum(r0, z0, r1, z1, bands, n, depth=.32):
    """벽(위아래 반지름 r0->r1)에 창 띠를 파고 창살을 세운다. bands: [(아래, 위)]"""
    rr = lambda z: r0+(r1-r0)*(z-z0)/(z1-z0); prof = [(rr(z0), z0)]
    for a, b in bands:
        prof += [(rr(a), a), (rr(a)-depth, a), (rr(b)-depth, b), (rr(b), b)]; g = depth-.05; P['Glass'].lathe([(rr(a)-g, a), (rr(b)-g, b)], 144)
        for q in circ(n): P['Frames'].beam(pol(rr(a)-.12, q, a), pol(rr(b)-.12, q, b), .13, .26)
    P['PodWall'].lathe(prof+[(rr(z1), z1)], 144)
    for z in [z0+.1]+[(b+c)/2 for (_, b), (c, _) in zip(bands, bands[1:])]+[z1-.1]: P['PodWall'].ring(rr(z)+.03, z, .10, 144)
drum(15.05, 101.3, 15.4, 114.2, [(102.5, 104.2), (105.7, 107.4), (108.9, 110.6), (111.9, 113.5)], 72)
P['PodWall'].lathe([(15.4, 114.2), (15.4, 114.6), (14.6, 115.2), (12.3, 116.7), (11.9, 116.7)], 144)
drum(11.9, 116.7, 12.05, 125.4, [(118.0, 119.8), (121.2, 124.4)], 60)
P['PodWall'].lathe([(12.05, 125.4), (13.2, 125.8), (13.3, 126.5), (12.7, 126.7), (9.6, 126.9)], 144)
for h in (127.2, 127.7): P['Steel'].ring(12.6, h, .07, 96)
for a in circ(60): P['Steel'].beam(pol(12.6, a, 126.6), pol(12.6, a, 127.7), .06)
P['PodWhite'].lathe([(9.0, 126.8), (9.0, 129.0), (9.6, 129.4), (9.6, 130.2), (9.0, 130.4), (7.6, 130.5), (7.4, 132.6), (7.7, 132.9), (7.7, 133.4), (5.6, 133.6), (5.4, 135.3), (5.0, 135.7), (.01, 135.7)], 96)
for a in circ(28): P['Glass'].beam(pol(9.02, a, 127.5), pol(9.02, a, 128.6), 1.3, .12)
for a in circ(24): P['Steel'].beam(pol(9.4, a, 130.3), pol(9.4, a, 131.4), .06); P['Steel'].beam(pol(7.5, a, 133.4), pol(7.5, a, 134.5), .06)
P['Steel'].ring(9.4, 131.4, .07, 96); P['Steel'].ring(7.5, 134.5, .07, 96)
for i, a in enumerate(circ(9)): p = Vector(pol(8.3, a, 131.4)); P['PodWhite'].beam(p, p+Vector((cos(a), sin(a), .1))*.3, 1.2+.5*(i % 2), sides=18)
# 외벽 점검용 사다리 궤도
for a, r, z0, z1 in ((.0, 15.75, 100.6, 114.8), (.0, 12.6, 115.2, 126.2)):
    for d in (-.05, .05): P['Steel'].beam(pol(r, a+d*15/r, z0), pol(r, a+d*15/r, z1), .16)
    for z in np.arange(z0, z1, .9): P['Steel'].beam(pol(r, a-.05*15/r, z), pol(r, a+.05*15/r, z), .08)
# 전망대 밑: 바닥판과 접시 모양 철골
P['Under'].lathe([(15.05, 101.3), (14.9, 100.9), (5.4, 100.6)], 144)
for a in circ(24):
    P['Under'].beam(pol(5.9, a, 97.4), pol(15.9, a, 100.4), .20, .34); P['Under'].beam(pol(15.9, a, 100.4), pol(15.05, a, 101.4), .16)
for a in circ(72): P['Under'].beam(pol(9, a, 98.33), pol(15.9, a, 100.4), .07)
for r in (7.3, 8.6, 9.9, 11.2, 12.5, 13.8, 15.0, 15.9): P['Under'].ring(r, 97.4+(r-5.9)*.3, .13 if r < 15.5 else .26, 96)
P['PodWhite'].lathe([(5.4, 96.3), (6.3, 96.8), (6.3, 97.6), (5.4, 97.8)], 96)

# ── 안테나 철탑: 빨강과 하양을 번갈아 칠한 사각 트러스 (구간 경계는 사진에서 잼)
SEG = [(135.7, 7.0, 149.8, 5.4, 'Red', 5), (149.8, 5.4, 164.5, 4.3, 'MastWhite', 6), (164.5, 4.3, 174.7, 3.5, 'Red', 5), (174.7, 3.5, 186.0, 3.1, 'MastWhite', 6), (186.0, 2.3, 194.5, 2.1, 'Red', 6), (194.5, 2.1, 202.4, 1.9, 'MastWhite', 6), (202.4, 1.7, 211.0, 1.5, 'Red', 7)]
for z0, w0, z1, w1, m, n in SEG:
    s = P[m]; c = lambda k, t: ((w0+(w1-w0)*t)/2*(1, -1, -1, 1)[k % 4], (w0+(w1-w0)*t)/2*(1, 1, -1, -1)[k % 4], z0+(z1-z0)*t); th = .10+.045*w0
    for k in range(4):
        s.beam(c(k, 0), c(k, 1), th)
        for i in range(n): a, b = i/n, (i+1)/n; s.beam(c(k, a), c(k+1, b), th*.5); s.beam(c(k+1, a), c(k, b), th*.5); s.beam(c(k, b), c(k+1, b), th*.6)
    P['Steel'].beam((0, 0, z0), (0, 0, z1), .35, sides=10)
for z, r in ((149.8, 3.9), (164.5, 3.9), (186.0, 3.1), (202.4, 2.0), (211.0, 1.7)):
    m = P['Red'] if z != 186.0 else P['MastWhite']; m.lathe([(.2, z-.12), (r, z-.12), (r, z+.12), (.2, z+.12)], 32); m.ring(r, z+1.1, .07, 32)
    for a in circ(16): m.beam(pol(r, a, z), pol(r, a, z+1.1), .05)
for z0, z1, w, m, st in ((138, 163, 3.6, 'Steel', 2.6), (166.5, 185, 2.5, 'Steel', 2.6)):       # 네 면에 붙은 방송 안테나 판
    for z in np.arange(z0, z1, st):
        for k in range(4): a = k*pi/2; w1 = w-(z-z0)*.045; P[m].beam(pol(w1-.4, a, z), pol(w1+.9, a, z), .08); P['MastWhite'].beam(pol(w1+.9, a, z-.85), pol(w1+.9, a, z+.85), .10, .5)
P['MastWhite'].lathe([(.01, 211.1), (1.15, 211.1), (1.15, 221.6), (.9, 222.2), (.01, 222.2)], 24)
for z in np.arange(212.4, 221.5, 1.5): P['Steel'].ring(1.17, z, .10, 24)
P['Red'].lathe([(.42, 222.2), (.36, 228.5)], 14); P['MastWhite'].lathe([(.34, 228.5), (.26, 234.6), (.01, 234.7)], 14); P['Steel'].beam((0, 0, 234.6), (0, 0, 236.7), .07, sides=8)
for z in np.arange(223.4, 234, 1.3): P['Steel'].ring(.46, z, .16, 14)
for z, r in ((164.9, 4.0), (186.4, 3.2), (211.4, 1.8)):
    for k in range(4): P['Beacons'].beam(pol(r, k*pi/2+.4, z), pol(r, k*pi/2+.4, z+.5), .35, sides=8)

# ── 서울타워플라자: 탑을 둘러싼 원형 저층부 (사진이 적어 단순화)
P['Plaza'].lathe([(18, 0), (18, .6), (17.7, .6), (17.7, 1.0)], 96); P['Glass'].lathe([(17.4, 1.0), (17.4, 4.1)], 96); P['Plaza'].lathe([(17.7, 4.1), (18.6, 4.1), (18.6, 5.2), (14.2, 5.3)], 96)
P['Glass'].lathe([(13.7, 5.3), (13.7, 8.9)], 96); P['Plaza'].lathe([(14.0, 8.9), (14.7, 8.9), (14.7, 10.4), (14.3, 10.4), (14.3, 9.7), (6, 9.7)], 96)
for r, z0, z1, n in ((17.45, 1, 4.1, 48), (13.75, 5.3, 8.9, 40)):
    for a in circ(n): P['Frames'].beam(pol(r, a, z0), pol(r, a, z1), .14, .24)
    P['Frames'].ring(r, (z0+z1)/2+.6, .12, 96)
for a in circ(56): P['Steel'].beam(pol(18.3, a, 5.2), pol(18.3, a, 6.3), .06)
P['Steel'].ring(18.3, 6.3, .08, 96); P['Paving'].lathe([(33.5, -3), (33.5, -.6), (32.5, -.6), (32.5, -.3), (31.5, -.3), (31.5, 0), (.01, 0)], 96)
for a in circ(64): P['Steel'].beam(pol(31.2, a, 0), pol(31.2, a, 1.15), .07)
for h in (.6, 1.15): P['Steel'].ring(31.2, h, .07, 96)
for a in circ(16, .5): P['Lamps'].beam(pol(9.4, a, 10.0), pol(9.4, a, 10.35), .5, sides=10); P['Lamps'].beam(pol(27, a, 3.6), pol(27, a, 3.95), .42, sides=10); P['Steel'].beam(pol(27, a, 0), pol(27, a, 3.6), .10, sides=8)
objs = [p.done() for p in P.values()]
zs = [(o.matrix_world @ v.co) for o in objs for v in o.data.vertices]; print('top', round(max(v.z for v in zs), 2), 'pod dia', round(2*max((v.x**2+v.y**2)**.5 for v in zs if 101.4 < v.z < 114), 1), 'tris', sum(len(p.vertices)-2 for o in objs for p in o.data.polygons), flush=True)
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]
root = bpy.data.objects.new('NamsanTower', None); TOWER.objects.link(root); [setattr(o, 'parent', root) for o in objs]; root.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT+'/namsan_tower.glb', use_selection=True, export_apply=True); bpy.ops.wm.usd_export(filepath=OUT+'/namsan_tower.usdz', selected_objects_only=True)

# ── 미리보기용 주변: 숲이 덮인 산과 하늘 (모델 파일에는 들어가지 않음)
rg = np.random.default_rng(2); mat('Hill', (.045, .065, .022), 0, 1.); mat('Leaf', (.050, .095, .022), 0, .9); mat('Leaf2', (.10, .125, .03), 0, .9)
hz = lambda x, y: -.7-(np.maximum(np.hypot(x, y)-32, 0)**1.25)*.17+4*np.sin(x*.021+1)*np.cos(y*.017)*np.clip((np.hypot(x, y)-40)/120, 0, 1)
g = Part('Hill', 'Hill', AROUND, True); n = 90; X = np.sign(np.linspace(-1, 1, n))*np.abs(np.linspace(-1, 1, n))**1.6*900; g.add([(x, y, hz(x, y)) for x in X for y in X], [[i*n+j, (i+1)*n+j, (i+1)*n+j+1, i*n+j+1] for i in range(n-1) for j in range(n-1)]); g.done()
import bmesh; blobs = []
for k in range(4):
    b = bmesh.new()
    for _ in range(14): c = rg.normal(size=3)*[1.5, 1.5, 1.0]+[0, 0, 5.2]; q = bmesh.ops.create_icosphere(b, subdivisions=2, radius=1.5+rg.random()*.8); [setattr(v, 'co', v.co*(.90+.2*rg.random())+Vector(c)) for v in q['verts']]
    m = bpy.data.meshes.new(f'Tree{k}'); b.to_mesh(m); b.free(); m.polygons.foreach_set('use_smooth', [True]*len(m.polygons)); m.materials.append(MAT['Leaf' if k % 2 else 'Leaf2']); blobs.append(m)
for _ in range(2600):
    a, r = rg.random()*2*pi, 37+rg.random()**1.5*330; x, y = r*cos(a), r*sin(a); o = bpy.data.objects.new('Tree', blobs[rg.integers(4)]); s = .8+rg.random()*.7; o.location = (x, y, hz(x, y)-1.2); o.scale = (s, s, s*(.9+.3*rg.random())); o.rotation_euler.z = rg.random()*6; AROUND.objects.link(o)
w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
def sky(a, b): ramp.color_ramp.elements[0].color = (*a, 1); ramp.color_ramp.elements[1].color = (*b, 1); ramp.color_ramp.elements[1].position = .7
L = bpy.data.lights.new('Sun', 'SUN'); L.angle = .01; so = bpy.data.objects.new('Sun', L); AROUND.objects.link(so); so.rotation_euler = Vector((.55, -.62, .56)).to_track_quat('Z', 'Y').to_euler()
spots = []
for a in circ(6): l = bpy.data.lights.new('Up', 'SPOT'); l.spot_size = .9; l.spot_blend = .8; l.color = (.05, 1., .42); o = bpy.data.objects.new('UpLight', l); AROUND.objects.link(o); o.location = pol(9.4, a, 38.2); o.rotation_euler = (Vector(pol(5, a, 72))-o.location).to_track_quat('-Z', 'Y').to_euler(); spots.append(l)
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 5000
r = SC.render; r.engine = 'BLENDER_EEVEE_NEXT'; SC.eevee.taa_render_samples = 32; SC.eevee.use_raytracing = True; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'
def mood(night):
    sky(*(((.05, .035, .06), (.004, .008, .03)) if night else ((.62, .74, .86), (.10, .25, .55)))); L.energy = .10 if night else 3.6; L.color = (.5, .6, 1) if night else (1, .93, .82); bg.inputs[1].default_value = .7 if night else .9
    for l in spots: l.energy = 60000 if night else 0
    MAT['Lamp'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 25 if night else 0; MAT['Beacon'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 40 if night else 0
    b = MAT['Glass'].node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (1, .70, .36, 1); b.inputs['Emission Strength'].default_value = 0.8 if night else 0
def shot(n, p, t, lens, w, h): t0 = time.time(); cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; r.resolution_x, r.resolution_y = w, h; r.filepath = f'{OUT}/{n}.png'; bpy.ops.render.render(write_still=True); print(n, round(time.time()-t0, 1), flush=True)
mood(True); shot('preview_night', (140, -308, 14), (0, 0, 112), 46, 900, 1350)
mood(False); shot('preview_pod', (62, -48, 84), (0, 0, 115), 50, 1200, 1000); shot('preview_base', (62, -42, 20), (0, 0, 17), 35, 1200, 800); shot('preview_day', (140, -308, 14), (0, 0, 112), 46, 900, 1350)
bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=OUT+'/namsan_tower.blend', compress=True)
