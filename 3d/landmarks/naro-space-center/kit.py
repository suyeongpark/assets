"""naro_space_center.py, rocket.py, pad.py, center.py가 함께 쓰는 도형과 재질. 단위 m, z가 위."""
import bpy, numpy as np
from math import pi, cos, sin, hypot
A3 = lambda p: np.array(p, float)
def unit(v): v = A3(v); return v/max(1e-9, np.linalg.norm(v))
MAT = {}
def mat(n, c=(.5, .5, .5), metal=0., rough=.6, alpha=1., emit=0.):
    if n in MAT: return MAT[n]
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    if emit: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = emit
    m.use_backface_culling = False; MAT[n] = m; return m
class Part:
    """면을 모아 하나의 메시로 만든다. 면은 바깥에서 볼 때 반시계 방향. f: 점을 옮기는 함수(자리를 바꿔 놓을 때)"""
    def __init__(s, name): s.n, s.v, s.f, s.mi, s.sm, s.uv, s.k, s.f_ = name, [], [], [], [], [], 0, None
    def add(s, m, V, F, smooth=False, uv=None):
        if m not in MAT: raise KeyError(m)
        V = [tuple(map(float, q)) for q in V]
        if s.f_: V = [tuple(map(float, s.f_(*q))) for q in V]
        k = len(s.v); s.v += V; s.uv += list(uv) if uv is not None else [(0., 0.)]*len(V); s.f += [[i+k for i in q] for q in F]; s.mi += [m]*len(F); s.sm += [smooth]*len(F); return s
    def at(s, x, y, z=0., a=0., k=1.):
        """(x, y, z)로 옮기고 a[라디안] 돌린 자리에서 그리게 한다: with p.at(...):"""
        return Put(s, lambda u, v, w: (x+(u*cos(a)-v*sin(a))*k, y+(u*sin(a)+v*cos(a))*k, z+w*k))
    def box(s, m, x0, x1, y0, y1, z0, z1, top=None, bottom=True):
        V = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; s.add(m, V, ([[3, 2, 1, 0]] if bottom else [])+[[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]+([] if top else [[4, 5, 6, 7]]))
        if top: s.add(top, V[4:], [[0, 1, 2, 3]])
        return s
    def quad(s, m, *P, uv=None): return s.add(m, P, [list(range(len(P)))], uv=uv)
    def beam(s, m, a, b, w, h=None, cap=True):
        a, b = A3(a), A3(b); d = unit(b-a); u = unit(np.cross(d, (0, 0, 1) if abs(d[2]) < .97 else (1, 0, 0))); t = np.cross(u, d); h = h or w; c = [u*x*w/2+t*y*h/2 for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        return s.add(m, [a+q for q in c]+[b+q for q in c], [[0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]+([[0, 1, 2, 3], [7, 6, 5, 4]] if cap else []))
    def tube(s, m, a, b, r, n=10, r1=None, cap=True):
        a, b = A3(a), A3(b); d = unit(b-a); u = unit(np.cross(d, (0, 0, 1) if abs(d[2]) < .95 else (1, 0, 0))); t = np.cross(d, u); r1 = r if r1 is None else r1; c = [(cos(i/n*2*pi), sin(i/n*2*pi)) for i in range(n)]
        V = [a+(u*x+t*y)*r for x, y in c]+[b+(u*x+t*y)*r1 for x, y in c]; s.add(m, V, [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)], True)
        if cap: s.add(m, V, [list(range(n))[::-1], list(range(n, 2*n))])
        return s
    def pipe(s, m, P, r, n=6): [s.tube(m, a, b, r, n, cap=False) for a, b in zip(P[:-1], P[1:])]; return s
    def lathe(s, m, o, axis, prof, n=24, smooth=True):
        """(축을 따라간 거리, 반지름) 옆모습을 축 둘레로 돌린다. 바깥 면이 되도록 축 방향으로 늘어놓는다"""
        o, d = A3(o), unit(axis); u = unit(np.cross(d, (0, 0, 1) if abs(d[2]) < .95 else (1, 0, 0))); t = np.cross(d, u); V = [o+d*x+(u*cos(i/n*2*pi)+t*sin(i/n*2*pi))*r for x, r in prof for i in range(n)]
        return s.add(m, V, [[j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i] for j in range(len(prof)-1) for i in range(n)], smooth)
    def grid(s, m, G, smooth=True, flip=False, uv=None, closed=False):
        """점의 격자 G[i][j]를 면으로. 앞면은 di x dj 쪽"""
        a, b = len(G), len(G[0]); f = [[i*b+j, (i+1)*b+j, (i+1)*b+(j+1) % b, i*b+(j+1) % b] for i in range(a-1) for j in range(b if closed else b-1)]; return s.add(m, [q for r in G for q in r], [q[::-1] for q in f] if flip else f, smooth, None if uv is None else [q for r in uv for q in r])
    def slab(s, m, poly, z0, z1, top=None, side=True, bottom=True):
        A = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(poly, list(poly[1:])+[poly[0]])); P = list(poly) if A > 0 else list(poly)[::-1]; n = len(P); V = [(*p[:2], z0) for p in P]+[(*p[:2], z1) for p in P]
        if side: s.add(m, V, [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)])
        if bottom: s.add(m, V[:n], [list(range(n))[::-1]])
        return s.add(top or m, V[n:], [list(range(n))])
    def text(s, m, txt, o, right, up, size, align='c', depth=.01):
        V, F = glyphs(txt); R, U = unit(right), unit(up); N = np.cross(R, U); sc = size/.72; w = V[:, 0].max()+V[:, 0].min(); x = V[:, 0]-(w/2 if align == 'c' else V[:, 0].min() if align == 'l' else V[:, 0].max()); return s.add(m, A3(o)+np.outer(x*sc, R)+np.outer((V[:, 1]-.36)*sc, U)+N*depth, F)
    def mesh(s, angle=.62):
        me = bpy.data.meshes.new(s.n); me.from_pydata(s.v, [], s.f); names = list(dict.fromkeys(s.mi)); ix = {n: i for i, n in enumerate(names)}
        for n in names: me.materials.append(MAT[n])
        me.polygons.foreach_set('material_index', [ix[n] for n in s.mi]); me.polygons.foreach_set('use_smooth', s.sm)
        if any(u != (0., 0.) for u in s.uv): l = me.uv_layers.new(name='UV'); vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); l.data.foreach_set('uv', np.array(s.uv)[vi].ravel())
        if any(s.sm): me.set_sharp_from_angle(angle=angle)
        me.validate(); return me
    def done(s, parent=None, col=None, loc=(0, 0, 0)):
        if not s.f: return None
        V = np.array(s.v)-loc; s.v = V.tolist(); o = bpy.data.objects.new(s.n, s.mesh()); o.location = loc; (col or bpy.context.scene.collection).objects.link(o)
        if parent: o.parent = parent
        return o
class Put:
    def __init__(s, p, g): s.p, s.g = p, g
    def __enter__(s): s.old = s.p.f_; o, g = s.old, s.g; s.p.f_ = (lambda *q: o(*g(*q))) if o else g; return s.p
    def __exit__(s, *a): s.p.f_ = s.old
def empty(n, parent=None, loc=(0, 0, 0), col=None):
    o = bpy.data.objects.new(n, None); o.location = loc; (col or bpy.context.scene.collection).objects.link(o); o.parent = parent; return o
_G = {}
def glyphs(t):
    """블렌더에 들어 있는 글꼴(Inter와 Noto Sans CJK, 둘 다 SIL OFL 1.1)의 윤곽을 면으로 바꾼다"""
    if t not in _G:
        c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.resolution_u = 2; c.fill_mode = 'FRONT'; c.offset = .012; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V = np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co', V); _G[t] = (V.reshape(-1, 3)[:, :2].copy(), [list(p.vertices) if p.normal.z > 0 else list(p.vertices)[::-1] for p in me.polygons]); bpy.data.objects.remove(o); bpy.data.curves.remove(c)
    return _G[t]

def wrap(p, m, txt, z, ang, size, r, lift=.012, gap=None):
    """세로로 쓴 글자를 원통(반지름 r, 가운데 z)에 감는다. ang은 바깥에서 본 글자의 자리, gap은 글자 사이의 간격"""
    import bmesh
    for i, ch in enumerate(txt):
        V, F = glyphs(ch); sc = size/.72; w = (V[:, 0].max()+V[:, 0].min())/2; bm = bmesh.new(); vs = [bm.verts.new(((x-w)*sc, (y-.36)*sc, 0)) for x, y in V]
        for f in F:
            try: bm.faces.new([vs[k] for k in f])
            except ValueError: pass
        for k in np.arange(-size, size, .09): bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=(k, 0, 0), plane_no=(1, 0, 0))
        bm.verts.index_update(); zz = z-(i-(len(txt)-1)/2)*(gap or size*1.25); R = r+lift; p.add(m, [(R*cos(ang+v.co.x/R), R*sin(ang+v.co.x/R), zz+v.co.y) for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces]); bm.free()
def patch(p, m, r, a0, a1, z0, z1, n=8, k=1, r1=None, lift=0.):
    """원통(원뿔)의 일부를 덮는 면"""
    r1 = r if r1 is None else r1; G = [[((r+(r1-r)*j/k+lift)*cos(a0+(a1-a0)*i/n), (r+(r1-r)*j/k+lift)*sin(a0+(a1-a0)*i/n), z0+(z1-z0)*j/k) for i in range(n+1)] for j in range(k+1)]; return p.grid(m, G, flip=True)
def ribs(p, m, r, z0, z1, n, w=.05, h=.035, a0=0., a1=2*pi, r1=None):
    """세로 보강대: 겉면에 도드라진 가는 띠"""
    r1 = r if r1 is None else r1
    for i in range(n):
        a = a0+(a1-a0)*(i+.5)/n; c, s = cos(a), sin(a); V = []
        for z, q in ((z0, r), (z1, r1)):
            for t, d in ((-w/2, 0), (-w/3, h), (w/3, h), (w/2, 0)): V.append((c*(q+d)-s*t, s*(q+d)+c*t, z))
        p.add(m, V, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 2, 1, 0], [4, 5, 6, 7]])
def ring(p, m, r, z, w=.05, h=.03, n=64): return p.lathe(m, (0, 0, 0), (0, 0, 1), [(z-w/2, r), (z-w/2, r+h), (z+w/2, r+h), (z+w/2, r)], n, False)
def pod(p, m, r, ang, z0, z1, w, h, n=8, r1=None):
    """겉에 붙은 캡슐 모양 덮개(가속 모터, 배관 끝)"""
    r1 = r if r1 is None else r1; k = 10; G = []
    for j in range(k+1):
        t = j/k; e = (1-abs(2*t-1)**4)**.5 if 0 < j < k else .0; z = z0+(z1-z0)*t; q = r+(r1-r)*t; row = []
        for i in range(n+1): b = pi*i/n; u, v = cos(b)*w/2*max(e, .02), sin(b)*h*max(e, .02); a = ang+u/q; row.append(((q+v-.01)*cos(a), (q+v-.01)*sin(a), z))
        G.append(row)
    return p.grid(m, G)
def bars(p, m, P, w=.06, h=None): [p.beam(m, a, b, w, h) for a, b in zip(P[:-1], P[1:])]
def rail(p, m, P, z, h=1.1, step=1.6, w=.045):
    """난간: 기둥과 가로대 둘"""
    for a, b in zip(P[:-1], P[1:]):
        a, b = A3((*a[:2], z)), A3((*b[:2], z)); L = np.linalg.norm(b-a); n = max(1, round(L/step))
        for k in range(n+1): q = a+(b-a)*k/n; p.beam(m, q, q+(0, 0, h), w, cap=False)
        for t in (.55, 1.): p.beam(m, a+(0, 0, h*t), b+(0, 0, h*t), w, cap=False)
