"""여러 스크립트가 함께 쓰는 도구: 재질, 도형을 모으는 Part, 지도와 표고 자료(web/src/scene.bin.gz) 읽기."""
import gzip, json, os
from math import cos, pi, sin
import bmesh, bpy, numpy as np
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__))
MAT, ROOT, PARTS = {}, {}, {}
def mat(n, c, metal=0., rough=.6, emit=None, alpha=1.):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough; m.diffuse_color = (*c, 1)
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0.
    if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    MAT[n] = m
class Part:
    """같은 재질의 조각을 모아 하나의 메시로 만든다."""
    def __init__(s, name, m, g, smooth=False): s.n, s.m, s.g, s.sm, s.v, s.f = name, m, g, smooth, [], []
    def add(s, v, f): k = len(s.v); s.v += [tuple(map(float, q)) for q in v]; s.f += [[i+k for i in q] for q in f]; return s
    def lathe(s, prof, seg=128, c=(0, 0, 0), a0=0., a1=2*pi, sq=1.):
        """옆모습 [(반지름, 높이)]를 돌린다. a1-a0이 한 바퀴보다 작으면 열린 호"""
        n = len(prof); full = a1-a0 > 2*pi-1e-6; m = seg if full else seg+1; A = a0+np.arange(m)/seg*(a1-a0)
        s.add([(c[0]+r*cos(a), c[1]+r*sin(a)*sq, c[2]+z) for a in A for r, z in prof], [[i*n+j, (i+1) % m*n+j, (i+1) % m*n+j+1, i*n+j+1] for i in range(seg) for j in range(n-1)]); return s
    def beam(s, p, q, w, h=None, sides=4, caps=True):      # 가는 부재는 끝이 이음에 묻히므로 마구리를 만들지 않는다
        p, q = Vector(p), Vector(q); d = q-p
        if d.length < 1e-6: return s
        d.normalize(); u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .95 else Vector((1, 0, 0))).normalized(); t = u.cross(d); h = h or w; caps = caps and (max(w, h) >= .12 or sides != 4); o = pi/4 if sides == 4 else 0; k = 2**.5/2 if sides == 4 else .5
        ring = [u*cos(o+i/sides*2*pi)*w*k + t*sin(o+i/sides*2*pi)*h*k for i in range(sides)]; s.add([p+r for r in ring]+[q+r for r in ring], [[i, (i+1) % sides, (i+1) % sides+sides, i+sides] for i in range(sides)]+([list(range(sides))[::-1], list(range(sides, 2*sides))] if caps else [])); return s
    def ring(s, r, z, w, seg=96, h=None, c=(0, 0, 0), a0=0., a1=2*pi): h = h or w; return s.lathe([(r-w/2, z-h/2), (r+w/2, z-h/2), (r+w/2, z+h/2), (r-w/2, z+h/2), (r-w/2, z-h/2)], seg, c, a0, a1)
    def line(s, P, w, h=None, sides=4):
        for a, b in zip(P[:-1], P[1:]): s.beam(a, b, w, h, sides)
        return s
    def box(s, c, d, a=0.):
        """가운데 c, 크기 d(가로, 세로, 높이), z축으로 a만큼 돌린 상자"""
        x, y, z = d[0]/2, d[1]/2, d[2]/2; C, S = cos(a), sin(a); s.add([(c[0]+i*x*C-j*y*S, c[1]+i*x*S+j*y*C, c[2]+k*z) for k in (-1, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]); return s
    def prism(s, P, z0, z1, bottom=False, top=True):
        """바닥 모양 P를 z0에서 z1까지 세운다. z는 점마다 다를 수도 있다"""
        P = [tuple(p[:2]) for p in P]; A = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])); P = P if A > 0 else P[::-1]; n = len(P)
        s.add([(*p, z0) for p in P]+[(*p, z1) for p in P], [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)]+([list(range(n, 2*n))] if top else [])+([list(range(n))[::-1]] if bottom else [])); return s
    def ball(s, c, r, n=10, m=6, sz=1.): return s.lathe([(max(1e-3, r*sin(pi*i/m)), -r*sz*cos(pi*i/m)) for i in range(m+1)], n, c)
    def done(s):
        if not s.f: return None
        m = bpy.data.meshes.new(s.n); m.from_pydata(s.v, [], s.f); m.materials.append(MAT[s.m]); o = bpy.data.objects.new(s.n, m); ROOT[s.g].users_collection[0].objects.link(o); o.parent = ROOT[s.g]
        b = bmesh.new(); b.from_mesh(m); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4) if s.sm else None; bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); b.free()
        if s.sm: m.polygons.foreach_set('use_smooth', [True]*len(m.polygons)); m.set_sharp_from_angle(angle=.6)
        return o
def group(name, coll, parent=None):
    """묶음(빈 물체)을 만든다. 화면에서는 이 이름으로 보이고 숨긴다"""
    c = bpy.data.collections.get(coll) or bpy.data.collections.new(coll)
    if c.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(c)
    o = bpy.data.objects.new(name, None); c.objects.link(o); ROOT[name] = o
    if parent: o.parent = ROOT[parent]
    return o
def part(g, m, smooth=False):
    """묶음 g에서 재질 m인 조각 모음. 없으면 만든다"""
    k = (g, m, smooth)
    if k not in PARTS: PARTS[k] = Part(f'{g}_{m}'+('_s' if smooth else ''), m, g, smooth)
    return PARTS[k]
pol = lambda r, a, z: (r*cos(a), r*sin(a), z)
circ = lambda n, o=0.: [(i+o)/n*2*pi for i in range(n)]
# ── 자료
_b = gzip.open(HERE+'/web/src/scene.bin.gz').read(); _n = int(np.frombuffer(_b, '<u4', 1)[0]); DATA = json.loads(_b[4:4+_n]); _T = dict(u1='u1', i2='<i2', u2='<u2', f4='<f4', i4='<i4')
arr = lambda k: np.frombuffer(_b, _T[DATA[k][0]], DATA[k][2], 4+_n+DATA[k][1])
def lines(k, c=3): return np.split(arr(k).reshape(-1, c)/np.array([DATA[k+'_s']]*2+[10])[:c], np.cumsum(arr(k+'_n').astype(int))[:-1])
SITE = {int(k): np.array(v) for k, v in DATA['site'].items()}
_H = arr('ground').reshape(DATA['na'], -1)/20-300; _R = arr('rings'); _NA = DATA['na']
def height(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); r = np.hypot(x, y); a = (np.arctan2(y, x)/(2*pi) % 1)*_NA; i = np.floor(a).astype(int) % _NA; u = a-np.floor(a); j = np.clip(np.searchsorted(_R, r, 'right')-1, 0, len(_R)-2); v = np.clip((r-_R[j])/(_R[j+1]-_R[j]), 0, 1); k = (i+1) % _NA
    return (_H[i, j]*(1-u)+_H[k, j]*u)*(1-v)+(_H[i, j+1]*(1-u)+_H[k, j+1]*u)*v
gz = lambda x, y: float(height(x, y))
