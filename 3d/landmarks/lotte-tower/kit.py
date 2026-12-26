"""tower.py와 그 조각(deck.py, street.py, isle.py)이 함께 쓰는 도형: 상자, 원기둥, 돌림 도형, 글자.
글자는 블렌더에 들어 있는 글꼴(Inter와 Noto Sans CJK, 둘 다 SIL OFL 1.1)의 윤곽을 면으로 바꾼 것이다."""
import bpy, numpy as np
from math import pi, cos, sin, hypot
A3 = lambda p: np.array(p, float)
def unit(v): v = A3(v); return v/max(1e-9, np.linalg.norm(v))
class Kit:
    """점을 옮기는 함수 f(u, v, z)를 정해 두고 그 자리에 부재를 놓는다. 방향도 f에서 구한다"""
    def __init__(s, part, f=lambda u, v, z: (u, v, z)): s.p, s.f = part, f
    def at(s, x, y, a=0., z=0., sc=1.):
        """(x, y)를 원점으로, a[라디안]만큼 돌린 새 자리"""
        c, d, g = cos(a)*sc, sin(a)*sc, s.f; return Kit(s.p, lambda u, v, w: g(x+u*c-v*d, y+u*d+v*c, z+w*sc))
    def V(s, *q): return A3(s.f(*q))
    def hexa(s, m, P, smooth=False):
        """아래 넷, 위 넷 점으로 된 육면체"""
        return s.p.add(m, [s.V(*q) for q in P], [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], smooth)
    def box(s, m, u0, u1, v0, v1, z0, z1, top=None):
        P = [(a, b, z) for z in (z0, z1) for a, b in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
        if top is None: return s.hexa(m, P)
        V = [s.V(*q) for q in P]; s.p.add(m, V, [[3, 2, 1, 0], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]); return s.p.add(top, V[4:], [[0, 1, 2, 3]])
    def beam(s, m, a, b, w, h=None): return s.p.beam(m, s.V(*a), s.V(*b), w, h)
    def path(s, m, P, w, h=None): [s.beam(m, a, b, w, h) for a, b in zip(P[:-1], P[1:])]
    def tube(s, m, a, b, r, n=8, r1=None, cap=True):
        """두 점을 잇는 둥근 막대"""
        a, b = s.V(*a), s.V(*b); d = unit(b-a); u = unit(np.cross(d, (0, 0, 1) if abs(d[2]) < .95 else (1, 0, 0))); t = np.cross(d, u); r1 = r if r1 is None else r1
        c = [(cos(i/n*2*pi), sin(i/n*2*pi)) for i in range(n)]; V = [a+(u*x+t*y)*r for x, y in c]+[b+(u*x+t*y)*r1 for x, y in c]; s.p.add(m, V, [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)], True)
        if cap: s.p.add(m, V, [list(range(n))[::-1], list(range(n, 2*n))])
        return s
    def pipe(s, m, P, r, n=6): [s.tube(m, a, b, r, n, cap=False) for a, b in zip(P[:-1], P[1:])]; return s
    def lathe(s, m, u, v, prof, n=16, smooth=True, a0=0., a1=2*pi):
        """(반지름, 높이) 옆모습을 세로축 둘레로 돌린다. 옆모습은 아래에서 위로"""
        full = abs(a1-a0-2*pi) < 1e-6; k = n if full else n+1; V = [s.V(u+r*cos(a0+(a1-a0)*i/n), v+r*sin(a0+(a1-a0)*i/n), z) for r, z in prof for i in range(k)]
        return s.p.add(m, V, [[j*k+i, j*k+(i+1) % k, (j+1)*k+(i+1) % k, (j+1)*k+i] for j in range(len(prof)-1) for i in range(k if full else n)], smooth)
    def ball(s, m, u, v, z, r, n=10, sz=1.): return s.lathe(m, u, v, [(r*max(.001, sin(t)), z-r*sz*cos(t)) for t in np.linspace(0, pi, n//2+1)], n)
    def quad(s, m, *P): return s.p.add(m, [s.V(*q) for q in P], [list(range(len(P)))])
    def slab(s, m, poly, z0, z1, top=None):
        """평면 다각형(어느 방향이든)을 두께 있는 판으로"""
        A = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(poly, list(poly[1:])+[poly[0]])); P = list(poly) if A > 0 else list(poly)[::-1]; n = len(P); V = [s.V(*p, z0) for p in P]+[s.V(*p, z1) for p in P]
        s.p.add(m, V, [list(range(n))[::-1]]+[[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)]); return s.p.add(top or m, V[n:], [list(range(n))])
    def ring(s, m, A, B, z0, z1):
        """안쪽 선 A와 바깥 선 B 사이의 띠(열린 선)"""
        n = len(A); V = [s.V(*p, z) for z in (z0, z1) for L in (A, B) for p in L]; F = []
        for i in range(n-1): F += [[2*n+i, 2*n+i+1, 3*n+i+1, 3*n+i][::-1], [i, i+1, n+i+1, n+i], [n+i, n+i+1, 3*n+i+1, 3*n+i], [i+1, i, 2*n+i, 2*n+i+1]]
        return s.p.add(m, V, F)
    def text(s, m, txt, o, right, up, size, align='c', depth=0.):
        """o에 글자를 놓는다. right, up은 이 자리의 방향(u, v, z). size는 글자 높이"""
        o0 = s.V(*o); R, U = unit(s.V(*(A3(o)+A3(right)))-o0), unit(s.V(*(A3(o)+A3(up)))-o0); V, F = glyphs(txt); sc = size/.72; w = V[:, 0].max()+V[:, 0].min(); x = V[:, 0]-(w/2 if align == 'c' else V[:, 0].min() if align == 'l' else V[:, 0].max()); y = V[:, 1]-.36
        N = np.cross(R, U); P = o0+np.outer(x*sc, R)+np.outer(y*sc, U)+N*depth; s.p.add(m, P, F); return s
def lean(Part):
    """보이지 않는 면을 뺀 부재 묶음: 막대의 양 끝"""
    class Lean(Part):
        def beam(s, *a): Part.beam(s, *a); del s.f[-2:], s.mi[-2:], s.sm[-2:]; return s
    return Lean
class Lined(Kit):
    """벽(v=0)에 붙는 상자는 벽 쪽 면을 빼고 만든다"""
    def at(s, *a): k = Kit.at(s, *a); return Lined(k.p, k.f)
    def box(s, m, u0, u1, v0, v1, *z):
        p = Kit.box(s, m, u0, u1, v0, v1, *z)
        if 0 <= v0 < .11:
            i = len(p.f)-4 if len(z) < 3 else len(p.f)-5; del p.f[i], p.mi[i], p.sm[i]
        return p
CACHE = {}
def glyphs(t):
    if t not in CACHE:
        c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.resolution_u = 2; c.fill_mode = 'FRONT'; c.offset = .014; c.space_line = 1.25; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V = np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co', V); CACHE[t] = (V.reshape(-1, 3)[:, :2].copy(), [list(p.vertices) if p.normal.z > 0 else list(p.vertices)[::-1] for p in me.polygons]); bpy.data.objects.remove(o); bpy.data.curves.remove(c)
    return CACHE[t]
