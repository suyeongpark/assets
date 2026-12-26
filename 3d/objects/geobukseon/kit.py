"""geobukseon.py, hull.py, upper.py, carve.py, gear.py, panok.py가 함께 쓰는 도형 도구.
배의 좌표: x 앞(뱃머리), y 위, z 오른쪽 뱃전. 단위 m, y = 0은 배 밑판의 아랫면이다. 블렌더로 넘길 때 z가 위가 되게 돌린다.
점마다 세 가지를 함께 적는다. uv: 나뭇결을 따라간 길이와 가로 [m], uv1: 판자 가운데에서 잰 가로 자리와 반너비 [m](이음새의 그늘과 닳은 모서리), col: 판자마다 조금씩 다른 빛깔."""
import numpy as np
from math import pi, cos, sin, hypot
CHOK = .303                                     # 1척[m]. 박재광(2007)이 귀선도설을 옮길 때 쓴 값
R = np.random.default_rng(1592)
A3 = lambda p: np.asarray(p, float)
def unit(v): v = A3(v); return v/np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
def ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def tint(lo=.82, hi=1.08): return float(R.uniform(lo, hi))

class Part:
    """면을 모아 재질마다 하나의 메시로 만든다. 면은 바깥에서 볼 때 반시계 방향"""
    def __init__(s, name): s.name, s.D, s.n = name, {}, 0
    def add(s, m, V, F, uv=None, uv1=None, col=1., smooth=False):
        V = A3(V).reshape(-1, 3); n = len(V); d = s.D.setdefault(m, dict(V=[], F=[], U=[], W=[], C=[], S=[], n=0)); F = np.asarray(F, int); F = np.c_[F, F[:, -1:]] if F.shape[1] == 3 else F
        d['V'].append(V); d['F'].append(F+d['n']); d['U'].append(np.zeros((n, 2)) if uv is None else A3(uv).reshape(-1, 2)); d['W'].append(np.tile([0., 9.], (n, 1)) if uv1 is None else A3(uv1).reshape(-1, 2))
        c = A3(col); d['C'].append(np.broadcast_to(c if c.ndim else c[None].repeat(3), (n, 3)).copy()); d['S'].append(np.full(len(F), smooth)); d['n'] += n; return s
    def poly(s, m, V, uv=None, col=1.):
        """볼록한 다각형 하나"""
        n = len(V); return s.add(m, V, [[0, i, i+1] for i in range(1, n-1)], uv, None, col)
    # ── 네모난 단면을 이은 부재. C: (n, 4, 3) 바깥 아래, 바깥 위, 안 위, 안 아래. 모든 부재는 속이 막혀 있어 잘라도 단면이 보인다
    def sweep(s, m, C, col=None, cap=True, uv0=None, uvs=None):
        C = A3(C); n = len(C); T = C[1].mean(0)-C[0].mean(0)
        if np.cross(T, C[0, 1]-C[0, 0])@(C[0, 0]-C[0, 3]) < 0: C = C[::-1]; uvs = None if uvs is None else uvs[::-1]        # 겉이 바깥을 보게 한다
        c = tint() if col is None else col; mid = C.mean(1); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(mid, axis=0), axis=1))]; o = R.uniform(0, 40, 2) if uv0 is None else uv0
        for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)):
            P, Q = C[:, a], C[:, b]; w = np.linalg.norm(Q-P, axis=1); V = np.stack([P, Q], 1).reshape(-1, 3); k = o[1]+a*1.7; U = np.stack([np.c_[o[0]+L, np.full(n, k)], np.c_[o[0]+L, k+w]], 1).reshape(-1, 2); W = np.stack([np.c_[-w/2, w/2], np.c_[w/2, w/2]], 1).reshape(-1, 2)
            if uvs is not None and a in (0, 2): U = uvs.reshape(-1, 2) if a == 0 else uvs[:, ::-1].reshape(-1, 2)
            i = np.arange(n-1)*2; s.add(m, V, np.c_[i, i+2, i+3, i+1], U, W, c)
        if cap:
            for j, f in ((0, [0, 1, 2, 3]), (-1, [3, 2, 1, 0])): q = C[j]; d = unit(q[1]-q[0]); e = unit(q[3]-q[0]); s.add('grain_end' if m in ENDS else m, q, [f], np.c_[(q-q[0])@d, (q-q[0])@e]+o, None, c)
        return s
    def bar(s, m, a, b, w, h, up=(0, 1, 0), col=None, k=1):
        """a에서 b까지 너비 w, 두께 h의 각재"""
        a, b = A3(a), A3(b); d = unit(b-a); r = np.cross(d, up); r = unit(r if np.linalg.norm(r) > 1e-4 else np.cross(d, (1, 0, 0))); u = np.cross(r, d); q = np.array([r*w/2-u*h/2, r*w/2+u*h/2, -r*w/2+u*h/2, -r*w/2-u*h/2]); return s.sweep(m, np.array([a+(b-a)*t+q for t in np.linspace(0, 1, k+1)]), col)
    def box(s, m, x0, x1, y0, y1, z0, z1, col=None):
        """가장 긴 쪽으로 결이 흐르는 상자"""
        d = [x1-x0, y1-y0, z1-z0]; c = A3([(x0+x1)/2, (y0+y1)/2, (z0+z1)/2]); k = int(np.argmax(d)); e = np.zeros(3); e[k] = d[k]/2; up = (0, 1, 0) if k != 1 else (1, 0, 0); w, h = {0: (d[2], d[1]), 1: (d[2], d[0]), 2: (d[0], d[1])}[k]; return s.bar(m, c-e, c+e, w, h, up, col)
    # ── 둥근 부재
    def tube(s, m, P, r, n=10, col=None, cap=True, uvk=1., flat=None):
        """점 P를 따라가는 둥근 관. r은 수 또는 점마다의 반지름. flat: 둘째 방향의 반지름 비율"""
        P = A3(P); k = len(P); r = np.broadcast_to(A3(r), (k,)); T = unit(np.gradient(P, axis=0)); u = np.cross(T[0], (0, 1, 0)); u = unit(u if np.linalg.norm(u) > .05 else np.cross(T[0], (0, 0, 1))); U = [u]
        for i in range(1, k): u = U[-1]-T[i]*(U[-1]@T[i]); U.append(unit(u))
        U = np.array(U); B = np.cross(T, U); a = np.linspace(0, 2*pi, n+1); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; o = R.uniform(0, 40, 2); c = tint() if col is None else col; f = 1. if flat is None else flat
        V = P[:, None]+(U[:, None]*np.cos(a)[None, :, None]+B[:, None]*np.sin(a)[None, :, None]*f)*r[:, None, None]; UV = np.stack([np.repeat(L[:, None], n+1, 1)*uvk+o[0], np.outer(np.ones(k), a)*max(r.mean(), .004)+o[1]], -1); i = (np.arange(k-1)[:, None]*(n+1)+np.arange(n)).ravel(); s.add(m, V, np.c_[i, i+1, i+n+2, i+n+1], UV, None, c, True)
        if cap:
            for j, sg in ((0, 1), (-1, -1)):
                if r[j] > 1e-3: q = V[j][:-1][::-sg] if sg > 0 else V[j][:-1]; s.poly('grain_end' if m in ENDS else m, q, np.c_[(q-P[j])@U[j], (q-P[j])@B[j]]+o, c)
        return s
    def lathe(s, m, o, axis, prof, n=20, col=1., smooth=True):
        """(축을 따라간 거리, 반지름)의 옆모습을 돌린다"""
        o, d = A3(o), unit(axis); u = np.cross(d, (0, 1, 0)); u = unit(u if np.linalg.norm(u) > .05 else np.cross(d, (1, 0, 0))); t = np.cross(d, u); a = np.linspace(0, 2*pi, n+1); pr = A3(prof); V = o+d*pr[:, :1, None].transpose(0, 2, 1)+(u*np.cos(a)[:, None]+t*np.sin(a)[:, None])[None]*pr[:, 1][:, None, None]; k = len(pr); L = np.r_[0, np.cumsum(np.hypot(*np.diff(pr, axis=0).T))]; i = (np.arange(k-1)[:, None]*(n+1)+np.arange(n)).ravel()
        return s.add(m, V, np.c_[i, i+1, i+n+2, i+n+1], np.stack([np.outer(np.ones(k), a)*.2, np.repeat(L[:, None], n+1, 1)], -1), None, col, smooth)
    def ball(s, m, c, r, n=10, col=1.): a = np.linspace(-pi/2, pi/2, n//2+2); r = A3(r) if np.ndim(r) else np.full(3, r); q = Part('t'); q.lathe(m, (0, 0, 0), (0, 1, 0), np.c_[np.sin(a), np.cos(a)], n, col); d = q.D[m]; return s.add(m, d['V'][0]*r+A3(c), d['F'][0], d['U'][0], None, col, True)
    # ── 굽은 면에 붙인 판. f(u, v, w): 면 위의 자리와 바깥으로 나간 거리 w. hole: (가운데 u, v, 모양(각도) -> (du, dv))
    def plate(s, m, f, u0, u1, v0, v1, th, hole=None, out=0., col=None, uvf=None, n=24, rim=None, nu=4):
        c = tint() if col is None else col; o = R.uniform(0, 40, 2); uvf = uvf or (lambda u, v: (u+o[0], v+o[1]))
        if hole is None: g = np.linspace(u0, u1, nu+1); C = [[f(u, v0, out), f(u, v1, out), f(u, v1, out-th), f(u, v0, out-th)] for u in g]; return s.sweep(m, C, c, uvs=np.array([[uvf(u, v0), uvf(u, v1)] for u in g]))
        hu, hv, sh = hole; a = np.linspace(0, 2*pi, n, endpoint=False)+pi/n; In = np.array([(hu+sh(t)[0], hv+sh(t)[1]) for t in a]); Ou = []
        for t in a: du, dv = cos(t), sin(t); k = min((u1-hu)/du if du > 1e-9 else (u0-hu)/du if du < -1e-9 else 9e9, (v1-hv)/dv if dv > 1e-9 else (v0-hv)/dv if dv < -1e-9 else 9e9); Ou.append([hu+du*k, hv+dv*k])
        Ou = np.array(Ou)
        for q in ((u0, v0), (u1, v0), (u1, v1), (u0, v1)): Ou[np.argmin(np.hypot(*(Ou-q).T))] = q       # 네 모서리를 지킨다
        i = np.arange(n); j = (i+1) % n; UV = np.array([uvf(*q) for q in np.r_[Ou, In]]); W = np.r_[np.c_[np.zeros(n), np.zeros(n)+.004], np.tile([0., .2], (n, 1))]
        for w, fl in ((out, 0), (out-th, 1)): V = [f(q[0], q[1], w) for q in np.r_[Ou, In]]; F = np.c_[i, j, j+n, i+n]; s.add(m, V, F[:, ::-1] if fl else F, UV, W, c)
        for K, mm, fl in ((In, rim or m, 1), (Ou, m, 0)): V = np.array([f(q[0], q[1], out) for q in K]+[f(q[0], q[1], out-th) for q in K]); F = np.c_[i, i+n, j+n, j]; s.add(mm, V, F[:, ::-1] if fl else F, np.r_[np.c_[i*.05, i*0.], np.c_[i*.05, i*0.+th]], None, c*np.array([.72, .70, .68]))
        return s
ENDS = {'wood', 'wood2', 'roof', 'panel'}       # 끝을 자르면 나이테가 보이는 나무

# ── 블렌더로 넘기기
def to_bpy(V): V = A3(V); return np.stack([V[..., 0], -V[..., 2], V[..., 1]], -1)
def bake(part, MAT, parent=None, loc=(0, 0, 0), scale_uv=True):
    """재질을 모두 담은 오브젝트 하나로 만든다. loc: 돌리거나 옮길 때의 축이 되는 자리"""
    import bpy
    names = list(part.D); V = []; F = []; U = []; W = []; C = []; S = []; mi = []; k = 0
    for i, m in enumerate(names):
        d = part.D[m]; V += d['V']; f = np.concatenate(d['F'])+k; F.append(f); U.append(np.concatenate(d['U'])/(1, 1) if m == 'roof' else np.concatenate(d['U'])/(2., 1.)); W += d['W']; C += d['C']; S += d['S']; mi.append(np.full(len(f), i)); k += d['n']
    V = np.concatenate(V)-A3(loc); F = np.concatenate(F); U = np.concatenate(U); W = np.concatenate(W); C = np.concatenate(C); me = bpy.data.meshes.new(part.name); me.from_pydata(to_bpy(V).tolist(), [], [q[:3].tolist() if q[2] == q[3] else q.tolist() for q in F])
    for m in names: me.materials.append(MAT[m])
    me.polygons.foreach_set('material_index', np.concatenate(mi)); me.polygons.foreach_set('use_smooth', np.concatenate(S)); vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi)
    for n, a in (('UVMap', U), ('Edge', W)): me.uv_layers.new(name=n).data.foreach_set('uv', a[vi].ravel())
    ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); ca.data.foreach_set('color', np.c_[np.clip(C, 0, 1), np.ones(len(C))].ravel()); me.color_attributes.active_color = ca
    o = bpy.data.objects.new(part.name, me); o.location = to_bpy(loc); bpy.context.scene.collection.objects.link(o); o.parent = parent; return o
def empty(n, parent=None, loc=(0, 0, 0)):
    import bpy
    o = bpy.data.objects.new(n, None); o.location = to_bpy(loc); bpy.context.scene.collection.objects.link(o); o.parent = parent; return o
