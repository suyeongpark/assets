"""조각 도구. 거리 함수(속이 음수)를 이어 붙여 형상을 빚고 고운 격자로 뽑는다. 단위 cm.
Field에 덩어리를 더하고(add) 빼고(cut) 겉면을 밀고 당긴다(fold, groove, ridge, relief). 계산은 sdf.c가 하며 처음 부를 때 cc로 옮긴다."""
import ctypes, hashlib, os, subprocess, tempfile
import numpy as np
F4 = np.float32; clip = np.clip; HERE = os.path.dirname(os.path.abspath(__file__))
def ss(a, b, x): t = clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def bell(x, w): return np.exp(-(x / w) ** 2)
def spline(P, n=8, close=False):                                        # 점을 지나는 매끄러운 곡선. 점에 굵기 같은 값이 더 붙어 있으면 함께 잇는다
    P = np.array(P, float); Q = np.vstack([P[-1], P, P[:2]]) if close else np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
    for i in range(1, len(Q) - 2): a, b, c, d = Q[i - 1:i + 3]; t = np.linspace(0, 1, n, endpoint=False)[:, None]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    o = np.vstack(o); return o if close else np.vstack([o, P[-1]])
def table(x, X, *cols):                                                 # 표를 매끄럽게 이어 읽는다(단조 3차)
    X = np.asarray(X, float); s = np.argsort(X); X = X[s]; i = clip(np.searchsorted(X, x) - 1, 0, len(X) - 2); h = X[i + 1] - X[i]; t = clip((x - X[i]) / h, 0, 1); o = []
    for c in cols: c = np.asarray(c, float)[s]; d = np.diff(c) / np.diff(X); p = d[1:] * d[:-1]; m = np.concatenate([[d[0]], np.where(p > 0, 2 * p / np.where(p > 0, d[1:] + d[:-1], 1), 0), [d[-1]]]); o.append(c[i] * (1 + 2 * t) * (1 - t) ** 2 + h * m[i] * t * (1 - t) ** 2 + c[i + 1] * t * t * (3 - 2 * t) + h * m[i + 1] * t * t * (t - 1))
    return o if len(o) > 1 else o[0]
def near2(X, Y, C):                                                     # 평면 곡선에서 가장 가까운 자리: 거리, 옆(진행 방향의 왼쪽이 +), 길이의 비율
    b = np.full(X.shape, 1e18, F4); s = np.zeros(X.shape, F4); u = np.zeros(X.shape, F4); C = np.asarray(C, F4)
    for i in range(len(C) - 1):
        (ax, ay), (bx, by) = C[i][:2], C[i + 1][:2]; ex, ey = bx - ax, by - ay; wx, wy = X - ax, Y - ay; t = clip((wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-12), 0, 1); d = (wx - t * ex) ** 2 + (wy - t * ey) ** 2; m = d < b; b = np.where(m, d, b); s = np.where(m, ex * wy - ey * wx, s); u = np.where(m, i + t, u)
    b = np.sqrt(b); return b, np.where(s > 0, b, -b), u / (len(C) - 1)
def poly2(X, Y, L):                                                     # 닫힌 평면 도형까지의 거리(속이 음수)
    d = near2(X, Y, np.vstack([L, L[:1]]))[0]; s = np.zeros(X.shape, bool); L = np.asarray(L, F4); a = L[-1]
    for b in L: s ^= ((b[1] > Y) != (a[1] > Y)) & (X < (a[0] - b[0]) * (Y - b[1]) / (a[1] - b[1] + 1e-12) + b[0]); a = b
    return np.where(s, -d, d)
def blur(h, r):
    for ax in range(h.ndim):
        for _ in range(2): k = 2 * r + 1; q = np.pad(h, [(r, r) if a == ax else (0, 0) for a in range(h.ndim)], 'edge'); c = np.cumsum(np.concatenate([np.zeros_like(np.take(q, [0], ax)), q], ax), ax, dtype='f8'); h = ((np.take(c, range(k, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - k), ax)) / k).astype(F4)
    return h
def rot(ax, deg): c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg)); R = np.eye(3); i, j = [(1, 2), (2, 0), (0, 1)][ax]; R[i, i] = R[j, j] = c; R[i, j] = -s; R[j, i] = s; return R

# ── 덩어리. (모양 번호, 값, 상자)를 돌려준다
class Map:                                                              # 높이 그림
    def __init__(s, a): s.a = np.ascontiguousarray(a, F4)
def box_of(C, r): C = np.asarray(C, float)[:, :3]; return C.min(0) - r, C.max(0) + r
def ell(c, r, R=None): c, r = np.array(c, float), np.array(r, float); R = np.eye(3) if R is None else np.array(R, float); e = np.sqrt(R.T ** 2 @ r ** 2); return 0, [*c, *r, *R.ravel()], (c - e, c + e)   # 타원체. R의 줄이 세 축
def box(c, r, R=None, round=.05): c, r = np.array(c, float), np.array(r, float); R = np.eye(3) if R is None else np.array(R, float); e = np.abs(R.T) @ r; return 5, [*c, *r, *R.ravel(), round], (c - e, c + e)
def tube(C, up=(0, 0, 1), n=16, exp=2.0, cap=1.0, spl=True):             # 굵기가 변하는 관. C의 줄: x y z 굵기 [up 쪽 굵기]
    C = np.array(C, float); m = len(C); C = spline(C, n) if spl else C; X = C[:, :3]; ra = np.maximum(C[:, 3], .02); flat = C.shape[1] > 4; rb = np.maximum(C[:, 4], .02) if flat else ra; T = np.gradient(X, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); U = np.array(up, float); U = np.broadcast_to(U, X.shape) if U.ndim == 1 else spline(U, n) if len(U) == m and spl else U
    U = U - (U * T).sum(1, keepdims=True) * T; U = U / (np.linalg.norm(U, axis=1, keepdims=True) + 1e-9); V = np.cross(T, U); return 1, [len(X), exp if flat or exp != 2 else 0, cap, *np.hstack([X, ra[:, None], rb[:, None], V, U, T]).ravel()], box_of(X, max(ra.max(), rb.max()))
def leaf(Mr, Ms, c, th0, dth, y0, dy, k=.12, t=0, pocket=2.):            # 둘레로 말린 천 한 겹. Mr: 반지름 그림, Ms: 테두리까지의 거리 그림, t: 두께(밑단 뒤가 pocket만큼 비어 들린다)
    R = float(Mr.max()); return 7, [Map(Mr), Map(Ms), *c, th0, dth, y0, dy, k, t, pocket], ((c[0] - R, y0 - .5, c[1] - R), (c[0] + R, y0 + dy * Mr.shape[1] + .5, c[1] + R))
def sheet(top, bot, y1, y0, hem, t):                                     # 물결치며 드리운 얇은 천. top, bot: (x, z) 줄, hem: 자리마다의 밑단 높이
    a, b = np.array(top, float), np.array(bot, float); n = len(a); hem = np.broadcast_to(hem, n); t = np.broadcast_to(t, n); X = np.vstack([a, b]); m = t.max(); return 8, [n, y1, y0, *np.stack([a[:, 0], a[:, 1], b[:, 0], b[:, 1], hem, t], 1).ravel()], ((X[:, 0].min() - m, hem.min() - .1, X[:, 1].min() - m), (X[:, 0].max() + m, y1 + .1, X[:, 1].max() + m))

def land(M, c, step, top=3): w, d = (M.shape[0] - 1) / 2, (M.shape[1] - 1) / 2; return 9, [Map(M), *c, step, w, d], ((c[0] - w * step, -.6, c[1] - d * step), (c[0] + w * step, top, c[1] + d * step))   # 바닥에서 솟은 높이 그림

class Field:
    def __init__(s): s.ops = []; s.lo = np.full(3, 1e9); s.hi = np.full(3, -1e9); s._c = None
    def _put(s, kind, p, k, grow=False):
        if isinstance(p, Field): p = (6, [p, 0, 0, 0, *np.eye(3).ravel(), 1], p.box)
        sh, v, (lo, hi) = p; lo, hi = np.array(lo, float), np.array(hi, float); s.ops.append((kind, sh, k, lo, hi, v)); s._c = None
        if grow: s.lo, s.hi = np.minimum(s.lo, lo), np.maximum(s.hi, hi)
        return s
    def add(s, p, k=0): return s._put(0, p, k, True)
    def cut(s, p, k=0): return s._put(1, p, k)
    def keep(s, p, k=0): return s._put(2, p, k)
    def push(s, p): return s._put(3, p, 0)
    @property
    def box(s): return s.lo, s.hi
    def at(s, c, R, k=1.): R = np.array(R, float); c = np.array(c, float); q = np.array([[(s.lo, s.hi)[i >> j & 1][j] for j in range(3)] for i in range(8)]) @ R.T * k + c; return 6, [s, *c, *R.T.ravel(), k], (q.min(0), q.max(0))   # 돌려 앉힌 묶음
    def flat(s):                                                         # sdf.c에 넘길 줄로 편다
        if s._c: return s._c
        P, n, ops, fld, seen, maps = [], [0], [], [], {}, {}
        def put(a): a = np.asarray(a, F4).ravel(); r = (-len(a)) % 16; P.append(a); P.append(np.zeros(r, F4)); o = n[0]; n[0] += len(a) + r; return o
        def field(q):
            if id(q) in seen: return seen[id(q)]
            i = seen[id(q)] = len(fld); fld.append(None); L = []
            for kind, sh, k, lo, hi, v in q.ops:
                w = []
                for x in v:
                    if isinstance(x, Field): x = field(x)
                    elif isinstance(x, Map):
                        if id(x.a) not in maps: maps[id(x.a)] = put(np.concatenate([np.array(x.a.shape if x.a.ndim == 2 else (0, 0), F4), x.a.ravel()]) if x.a.ndim == 2 else x.a) / 16
                        x = maps[id(x.a)]
                    w.append(x)
                L.append((kind, sh, k, lo, hi, put(w)))
            fld[i] = (len(ops), len(ops) + len(L)); ops.extend(L); return i
        field(s); A = np.zeros(len(ops), np.dtype([('kind', 'i4'), ('shape', 'i4'), ('k', 'f4'), ('lo', 'f4', 3), ('hi', 'f4', 3), ('o', 'i8')], align=True))
        for i, (kind, sh, k, lo, hi, o) in enumerate(ops): A[i] = (kind, sh, k, lo, hi, o)
        s._c = (A, np.array(fld, 'i4'), np.concatenate(P)); return s._c
    def __call__(s, P): A, f, p = s.flat(); P = np.ascontiguousarray(P, F4); o = np.empty(len(P), F4); lib().sdf_eval(ptr(A), ptr(f), ptr(p), 0, ptr(P), ctypes.c_int64(len(P)), ptr(o)); return o
_lib = None; ptr = lambda a: a.ctypes.data_as(ctypes.c_void_p)
def lib():
    global _lib
    if _lib is None:
        src = os.path.join(HERE, 'sdf.c'); so = os.path.join(tempfile.gettempdir(), 'sdf-' + hashlib.sha1(open(src, 'rb').read()).hexdigest()[:12] + '.so')
        if not os.path.exists(so): subprocess.run([os.environ.get('CC', 'cc'), '-O3', '-ffast-math', '-fno-finite-math-only', '-shared', '-fPIC', '-o', so, src, '-lm', '-lpthread'], check=True)
        _lib = ctypes.CDLL(so); _lib.sdf_mesh.restype = _lib.simplify.restype = ctypes.c_int64
    return _lib
def grad(f, P, e=.02): P = np.asarray(P, F4); I = np.eye(3, dtype=F4) * e; g = f(np.concatenate([P + I[0], P - I[0], P + I[1], P - I[1], P + I[2], P - I[2]])).reshape(6, -1); return np.stack([g[0] - g[1], g[2] - g[3], g[4] - g[5]], 1) / (2 * e)
def snap(f, P, n=16):                                                   # 점을 가장 가까운 겉면으로 옮긴다
    P = np.array(P, F4)
    for _ in range(n): g = grad(f, P, .03); P -= (clip(f(P), -1.5, 1.5) / np.maximum((g * g).sum(1), .25))[:, None] * g * .8
    return P
def lines(lo, hi, h, fine=()):                                          # 격자 줄. fine의 [a, b, 간격] 구간은 더 촘촘하다
    x = np.arange(lo, hi + .02, .02); d = np.full(len(x), h, float)
    for a, b, k in fine: d = np.minimum(d, k + (h - k) * np.maximum(ss(a, a - 1.5, x), ss(b, b + 1.5, x)))
    c = np.concatenate([[0], np.cumsum(.02 / d[:-1])]); n = int(np.ceil(c[-1] / 8)) * 8; return np.interp(np.arange(n + 1) * c[-1] / n, c, x).astype(F4)
def mesh(f, lo, hi, h, fit=1, fine=((), (), ())):                       # 표면 그물: 정점, 세모 면
    A, d, p = f.flat(); V, T, n = ctypes.c_void_p(), ctypes.c_void_p(), ctypes.c_int64(); X = [lines(lo[k], hi[k], h, fine[k]) for k in range(3)]; L = lib(); nv = L.sdf_mesh(ptr(A), ptr(d), ptr(p), 0, ptr(np.concatenate(X)), ptr(np.array([len(x) for x in X], 'i4')), fit, ctypes.byref(V), ctypes.byref(T), ctypes.byref(n))
    v = np.ctypeslib.as_array(ctypes.cast(V, ctypes.POINTER(ctypes.c_float)), (nv, 3)).copy(); t = np.ctypeslib.as_array(ctypes.cast(T, ctypes.POINTER(ctypes.c_int)), (n.value, 3)).copy(); L.sdf_free(V); L.sdf_free(T); return v, t
def simplify(V, T, want, w=None): V = np.array(V, F4, order='C'); T = np.array(T, 'i4', order='C'); w = np.ones(len(V), F4) if w is None else np.array(w, F4); r = lib().simplify(ptr(V), ptr(w), ctypes.c_int64(len(V)), ptr(T), ctypes.c_int64(len(T)), ctypes.c_int64(want)); return V[:r & 0xffffffff].copy(), T[:r >> 32].copy()

def sheltered(G, o, h, V, N, rays=64): r = np.empty(len(V), F4); V, N, G = [np.ascontiguousarray(a, F4) for a in (V, N, G)]; lib().sdf_ao(ptr(G), ptr(np.array(G.shape, 'i4')), ptr(np.array(o, F4)), ctypes.c_float(h), ptr(V), ptr(N), len(V), rays, ptr(r)); return r   # 하늘이 보이는 비율(0~1)

# ── 겉면에 긋는 선. pts는 대충 적은 자리이고 덩어리 on의 겉면에 붙여서 쓴다
def _line(F, sh, on, pts, h, w, e, a, b, n):
    C = snap(on, spline(pts, n)); shut = np.abs(C[0] - C[-1]).max() < .01; N = grad(on, C, .06); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    def soft(q, k):                                                      # 겉면이 꺾이는 데서 선이 뾰족하게 꺾이지 않게 고른다
        for _ in range(k): q = q.copy(); q[1:-1] = q[1:-1] * .5 + (q[:-2] + q[2:]) * .25; q[[0, -1]] = (q[0] * .5 + (q[1] + q[-2]) * .25) if shut else q[[0, -1]]
        return q
    if sh == 2: C = soft(C, 6); N = soft(N, 8); N /= np.linalg.norm(N, axis=1, keepdims=True)
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; S = np.cross(N, T); return F.push((sh, [len(C), h, w, e, a, b, *np.hstack([C, S]).ravel()], box_of(C, w * (2.6 if sh == 0 else 4.2))))
def groove(F, on, pts, h, w, a=.12, b=.25, n=6): return _line(F, 0, on, pts, h, w, 0, a, b, n)           # 둥근 홈
def ridge(F, on, pts, h, w, a=.12, b=.25, n=6): return _line(F, 1, on, pts, h, w, 0, a, b, n)            # 날 선 두둑
def fold(F, on, pts, h, w=1.2, e=.10, a=.12, b=.25, n=6): return _line(F, 2, on, pts, h, w, e, a, b, n)  # 천이 겹친 줄. 진행 방향의 왼쪽(겉에서 볼 때)이 칼같이 떨어지고 오른쪽은 완만하게 가라앉는다
def relief(F, M, c, u, v, z, step, z0, z1, lo, hi): return F.push((3, [Map(M), *c, *u, *v, *z, step, (M.shape[0] - 1) / 2, (M.shape[1] - 1) / 2, z0, z1], (lo, hi)))   # 평평한 높이 그림을 찍는다
def wrap(F, M, c, th0, dth, y0, dy, lo, hi): return F.push((4, [Map(M), *c, th0, dth, y0, dy], (lo, hi)))   # 둘레로 만 높이 그림
