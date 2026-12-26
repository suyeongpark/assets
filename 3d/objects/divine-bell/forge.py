"""빚는 도구. 공, 뼈대, 관, 눌러 찍은 판을 매끈하게 이어 붙인 부호거리장을 만들고 forge.c로 그물을 뽑는다. 길이는 mm, y가 위.
다른 모듈은 Clay에 도형을 쌓고(c.cone, c.ball, c.tube, c.plate ...) c.mesh()로 그물을 받는다."""
import ctypes as C, os, subprocess, tempfile, hashlib
import numpy as np
D = os.path.dirname(os.path.abspath(__file__)); f32 = np.float32; pi = np.pi
def _build():
    src = open(D + '/forge.c', 'rb').read(); so = os.path.join(tempfile.gettempdir(), f'forge_{hashlib.md5(src).hexdigest()[:10]}.so')
    if not os.path.exists(so): subprocess.run(['cc', '-O3', '-ffast-math', '-fno-finite-math-only', '-shared', '-fPIC', '-o', so, D + '/forge.c', '-lm', '-lpthread'], check=True)
    return C.CDLL(so)
L = _build(); L.threads(int(os.environ.get('NT', 5)))
class Prim(C.Structure): _fields_ = [('type', C.c_int), ('op', C.c_int), ('off', C.c_int), ('n', C.c_int), ('k', C.c_float), ('c', C.c_float * 3), ('R', C.c_float)]
class Map(C.Structure): _fields_ = [('w', C.c_int), ('h', C.c_int), ('ch', C.c_int), ('wrap', C.c_int), ('x0', C.c_float), ('y0', C.c_float), ('s', C.c_float), ('d', C.c_void_p)]
class Prog(C.Structure): _fields_ = [('n', C.c_int), ('p', C.POINTER(Prim)), ('q', C.c_void_p), ('m', C.POINTER(Map))]
ptr = lambda a: a.ctypes.data_as(C.c_void_p); fl = C.c_float; NOR = C.POINTER(C.c_float)
CONE, ELLI, BOX, TUBE, STAMP, POLAR, REV, NOISE, PUSH, POP = range(10); UNI, SUB, CUT = range(3)
V = lambda *a: np.array(a[0] if len(a) == 1 else a, float); unit = lambda v: (lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12))(np.asarray(v, float))
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)); lerp = lambda a, b, t: a + (b - a) * t
def rot(ax, deg): a = unit(V(ax)); t = np.radians(deg); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def spline(P, n=8, close=False):                                        # 점들을 지나는 매끈한 선. 열이 몇이든 함께 잇는다
    P = np.array(P, float)
    if len(P) == 2 and not close: return P[0] + (P[1] - P[0]) * np.linspace(0, 1, n + 1)[:, None]
    Q = np.vstack([P[-1], P, P[:2]]) if close else np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]; o += [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for t in np.linspace(0, 1, n, endpoint=False)]
    return np.array(o + [o[0]] if close else o + [P[-1]])
def curl(c, r0, r1, a0, a1, n=22, w0=1, w1=1, e=1.): t = np.linspace(0, 1, n); a = np.radians(lerp(a0, a1, t)); r = lerp(r0, r1, t ** e); return np.stack([c[0] + r * np.cos(a), c[1] + r * np.sin(a), lerp(w0, w1, t)], 1)   # 소용돌이 (x, y, 굵기)

# ── 2차원 지도
def outline(loops, s, pad=1.0, box=None):                               # 닫힌 선들 -> 속이 음수인 거리와 선을 따라간 길이
    A = [np.vstack([l, l[:1]]) if np.linalg.norm(np.subtract(l[0], l[-1])) > 1e-9 else np.asarray(l, float) for l in loops]; al = np.vstack(A); x0, y0, x1, y1 = box or (*(al.min(0) - pad), *(al.max(0) + pad)); return lines(A, x0, y0, s, int((x1 - x0) / s) + 2, int((y1 - y0) / s) + 2, False, False)
def lines(A, x0, y0, s, w, h, wrap=False, open=True):
    P, R = [], []; a0 = 0
    for l in A: l = np.asarray(l, float)[:, :2]; P += [l, [[1e9, 1e9]]]; g = np.r_[0, np.cumsum(np.linalg.norm(np.diff(l, axis=0), axis=1))]; R += [a0 + g, [0]]
    P = np.ascontiguousarray(np.vstack(P), f32); R = np.ascontiguousarray(np.concatenate(R), f32); o = np.empty((h, w, 2), f32); L.lines(ptr(P), ptr(R), len(P), fl(x0), fl(y0), fl(s), w, h, int(wrap), int(open), ptr(o)); return dict(d=o[..., 0], arc=o[..., 1], x0=x0, y0=y0, s=s, X=x0 + np.arange(w) * s, Y=y0 + np.arange(h) * s)
def blur(F, r): k = np.hanning(2 * r + 3)[1:-1]; k /= k.sum(); P = np.pad(F, r, 'edge'); P = sum(k[i] * P[i:i + F.shape[0]] for i in range(2 * r + 1)); return sum(k[i] * P[:, i:i + F.shape[1]] for i in range(2 * r + 1)).astype(f32)
def quill(P, w, n=14): return dict(L=spline(np.array(P, float), n), w=w)
def feathers(Q, s=.1, step=.22, rib=.3, barb=(.16, .9, .7), pad=2., lap=1):   # 겹쳐 놓은 깃털들 -> 판의 모양과 돋을새김. Q: quill 목록(뒤의 것이 위), w: 길이 비율(0~1) -> 반너비
    A = np.vstack([q['L'] for q in Q]); m = max(q['w'](np.linspace(0, 1, 30)).max() for q in Q) + pad; x0, y0 = A.min(0) - m; x1, y1 = A.max(0) + m; W, H = int((x1 - x0) / s) + 2, int((y1 - y0) / s) + 2; D = np.full((H, W), 1e3, f32); F = np.zeros((H, W), f32)
    for i, q in enumerate(Q):
        g = lines([q['L']], x0, y0, s, W, H); T = np.linalg.norm(np.diff(q['L'], axis=0), axis=1).sum(); t = g['arc'] / T; w = np.maximum(q['w'](t), .02); d = (g['d'] - w).astype(f32); u = np.clip(g['d'] / w, 0, 1); a = barb[0] * np.maximum(0, 1 - 3.2 * (((g['arc'] * barb[1] - g['d'] * barb[2]) % 1) * 2 - 1) ** 2) ** 2 * ss(0, .12, u) * ss(1, .8, u); f = step * (i % 3 + 1) * lap + rib * (1 - u * u) + .22 * (1 - ss(0, .28, g['d'])) - a; F = np.where(d < 0, f, F); D = np.minimum(D, d)
    F = blur(np.where(D < 0, F, 0), 1); return dict(d=D, front=F.astype(f32), x0=x0, y0=y0, s=s)
def strokes(S, s=.15, pad=2.):                                           # 굵기가 변하는 붓질들을 겹친 판. S: dict(L, w(t), H 높이, n 세로 골, dep). 뒤의 것이 위에 놓인다
    A = np.vstack([q['L'][:, :2] for q in S]); m = 8 + pad; x0, y0 = A.min(0) - m; x1, y1 = A.max(0) + m; W, H = int((x1 - x0) / s) + 2, int((y1 - y0) / s) + 2; D = np.full((H, W), 1e3, f32); F = np.zeros((H, W), f32)
    for q in S:
        L = q['L'][:, :2]; M = 9; a, b = L.min(0) - M, L.max(0) + M; i0, j0 = max(0, int((a[0] - x0) / s)), max(0, int((a[1] - y0) / s)); i1, j1 = min(W, int((b[0] - x0) / s) + 1), min(H, int((b[1] - y0) / s) + 1); g = lines([L], x0 + i0 * s, y0 + j0 * s, s, i1 - i0, j1 - j0); al = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; t = g['arc'] / al[-1]; w = np.maximum(q['w'](t), .05); d = g['d'] - w; X, Y = np.meshgrid(g['X'], g['Y']); T = np.gradient(L, axis=0); tx, ty, px, py = [np.interp(g['arc'], al, v) for v in (T[:, 0], T[:, 1], L[:, 0], L[:, 1])]; u = np.clip(np.where(tx * (Y - py) - ty * (X - px) > 0, 1, -1) * g['d'] / w, -1, 1)
        f = q['H'] * np.sqrt(np.maximum(0, 1 - u * u * .92)) * np.minimum(1, w / q.get('ref', 2.2)); n = q.get('n', 0)
        if n: h = 1 - 3.2 * (((u * n / 2 + .5 * (n % 2 == 0)) % 1) * 2 - 1) ** 2; f = f - q.get('dep', .4) * np.maximum(0, h) ** 2 * ss(1.0, .8, np.abs(u)) * ss(.6, 1.6, w)
        f = f + q.get('lift', 0) * ss(0, .3, t); Q = (slice(j0, j1), slice(i0, i1)); inn = d < 0; F[Q] = np.where(inn, np.maximum(f, F[Q] - q.get('over', .5)), F[Q]); D[Q] = np.minimum(D[Q], d)
    return dict(d=D, front=blur(np.where(D < .3, F, 0).astype(f32), 1), x0=x0, y0=y0, s=s)
def polyarea(l): l = np.asarray(l); return .5 * np.sum(l[:, 0] * np.roll(l[:, 1], -1) - l[:, 1] * np.roll(l[:, 0], -1))

# ── 찰흙
class Clay:
    def __init__(s, k=1.): s.P, s.q, s.nq, s.maps, s.keep, s.k, s.M, s.t, s.sc, s.st, s.warp = [], [], 0, [], [], k, np.eye(3), np.zeros(3), 1., [], None
    # 자리 옮기기: with c.at(옮김, 돌림, 크기): 안에서 쌓는 도형에 겹쳐 적용된다
    def at(s, t=(0, 0, 0), M=None, sc=1.):
        class X:
            def __enter__(_): s.st.append((s.M, s.t, s.sc)); s.t = s.t + s.M @ (V(t) * s.sc); s.M = s.M @ (np.eye(3) if M is None else M); s.sc *= sc; return s
            def __exit__(_, *a): s.M, s.t, s.sc = s.st.pop()
        return X()
    def pt(s, p): q = np.asarray(p, float) @ s.M.T * s.sc + s.t; return q if s.warp is None else s.warp(q)   # warp: 자세를 조금씩 바꾸는 휘기
    def dr(s, v): return np.asarray(v, float) @ s.M.T
    def _add(s, ty, op, k, q, c=(0, 0, 0), R=0., n=0): q = np.asarray(q, float).ravel(); s.P.append((ty, op, s.nq, n, s.k * s.sc if k is None else k * s.sc, *c, R)); s.q.append(q); s.nq += len(q); return s
    def cone(s, a, b, r1, r2=None, k=None, op=UNI): a, b = s.pt(a), s.pt(b); r1 = r1 * s.sc; r2 = r1 if r2 is None else r2 * s.sc; b = b + (1e-4, 0, 0) if np.linalg.norm(a - b) < 1e-4 else b; c = (a + b) / 2; return s._add(CONE, op, k, [*a, *b, r1, r2], c, np.linalg.norm(a - b) / 2 + max(r1, r2))
    def ball(s, c, r, M=None, k=None, op=UNI):                          # r: 하나면 공, 셋이면 타원체(축은 M의 열)
        if np.isscalar(r): c = s.pt(c); r = r * s.sc; return s._add(ELLI, op, k, [*c, r, r, r, 1, 0, 0, 0, 1, 0, 0, 0, 1], c, r)
        c = s.pt(c); r = V(r) * s.sc; W = s.M @ (np.eye(3) if M is None else M); return s._add(ELLI, op, k, [*c, *r, *W.T.ravel()], c, r.max())
    def box(s, c, h, M=None, r=.2, k=None, op=UNI): c = s.pt(c); h = V(h) * s.sc; W = s.M @ (np.eye(3) if M is None else M); return s._add(BOX, op, k, [*c, *h, *W.T.ravel(), r * s.sc], c, np.linalg.norm(h))
    def tube(s, P, r, w=None, asp=1., k=None, op=UNI, n=8, raw=False, cut=(0, 0, 0, 0)):   # 점들을 잇는 관. r: 점마다의 굵기, w와 asp: 넓은 쪽의 방향과 배율(띠). cut: 골의 깊이, 길이 1mm마다의 골, 너비에 걸친 골(양수면 사선이나 세로줄), 좌우 대칭이면 1
        P = np.asarray(P, float); m = len(P); r = np.broadcast_to(np.asarray(r, float), (m,)); asp = np.broadcast_to(np.asarray(asp, float), (m,)); w = np.broadcast_to(np.asarray((0, 0, 1) if w is None else w, float), (m, 3)); Q = np.column_stack([P, r, w, asp]); Q = Q if raw or m < 2 else spline(Q, n); Q[:, 3] = np.maximum(Q[:, 3], .01); Q[:, 7] = np.maximum(Q[:, 7], 1)
        T = unit(np.gradient(Q[:, :3], axis=0)); W = Q[:, 4:7]; W = unit(W - (W * T).sum(1, keepdims=True) * T); Q[:, :3] = s.pt(Q[:, :3]); Q[:, 4:7] = s.dr(W); Q[:, 3] *= s.sc; ch = []
        for i in range(0, len(Q) - 1, 8): q = Q[i:i + 9]; m0 = (q[:, :3].min(0) + q[:, :3].max(0)) / 2; ch += [*m0, (np.linalg.norm(q[:, :3] - m0, axis=1) + q[:, 3] * q[:, 7]).max(), np.linalg.norm(np.diff(q[:, :3], axis=0), axis=1).sum()]
        lo, hi = Q[:, :3].min(0), Q[:, :3].max(0); c = (lo + hi) / 2; return s._add(TUBE, op, k, np.r_[Q.ravel(), cut[0] * s.sc, cut[1] / s.sc, cut[2], cut[3], ch], c, (np.linalg.norm(Q[:, :3] - c, axis=1) + Q[:, 3] * Q[:, 7]).max(), len(Q))
    def plate(s, m, o=(0, 0, 0), U=(1, 0, 0), W=(0, 1, 0), th=.5, r=.2, bu=0., bv=0., tw=0., front=1., back=0., k=None, op=UNI):   # 2차원 모양을 판으로. m: 지도(d, 또는 [d, 앞 돋을새김, 뒤 돋을새김, 두께 배율])
        U = unit(V(U)); W = V(W); W = unit(W - U * (W @ U)); N = np.cross(U, W); i = s.map(m); g = s.maps[i]; h, w = g[0].shape[:2]; ext = max(abs(g[1]), abs(g[1] + w * g[3])), max(abs(g[2]), abs(g[2] + h * g[3])); R = np.hypot(*ext) * (1 + .5 * np.hypot(bu * ext[0], bv * ext[1]) + abs(tw) * min(ext)) + th + 2
        assert abs(s.sc - 1) < 1e-6 or True; q = s.sc; return s._add(STAMP, op, k, [*s.pt(o), *(s.dr(U) / q), *(s.dr(W) / q), *(s.dr(N) / q), i, th, r, bu, bv, tw, front, back, q], s.pt(o), R * q)
    def polar(s, d, rm, th, front, R, y0, sres, rd=.3, k=None, op=UNI):  # 산잎: 둘레를 편 지도(가로 2πR, 세로 높이)
        gy, gx = np.gradient(rm, sres); m = np.stack([d, rm, th, front, 1 / np.sqrt(1 + gx * gx + gy * gy)], -1).astype(f32); i = len(s.maps); s.maps.append((m, -pi * R, y0, sres, 1)); H = m.shape[0] * sres; return s._add(POLAR, op, k, [i, R, rd], (0, y0 + H / 2, 0), np.hypot(rm.max() + 6, H / 2 + 3))
    def lathe(s, loops, res=.12, k=None, op=UNI): i = s.map(outline(loops, res, 3)); g = s.maps[i]; h, w = g[0].shape[:2]; return s._add(REV, op, k, [i], (0, g[2] + h * res / 2, 0), np.hypot(g[1] + w * res, h * res / 2))   # 돌려 깎은 것: 닫힌 단면(반지름, 높이)
    def map(s, m):
        if id(m) in s.keep: return s.keep.index(id(m))
        s.keep += [id(m)] + [None] * 0; s.keep2 = getattr(s, 'keep2', []) + [m]; d = m['d']; H = [d] + [m.get(k, np.zeros_like(d)) for k in ('front', 'back')] + [m.get('thick', np.ones_like(d))] if len(m.keys() & {'front', 'back', 'thick'}) else [d]; s.maps.append((np.stack(H, -1).astype(f32), m['x0'], m['y0'], m['s'], 0)); return len(s.maps) - 1
    def noise(s, amp, freq, seed=0.): return s._add(NOISE, UNI, 0, [amp, freq, seed])
    def push(s): return s._add(PUSH, UNI, 0, [])
    def pop(s, k=None, op=UNI): return s._add(POP, op, k, [])
    def prog(s):
        if len(s.keep) != len(s.maps): s.keep += [None] * (len(s.maps) - len(s.keep))
        q = np.concatenate(s.q).astype(f32); P = (Prim * len(s.P))(*[Prim(t, o, a, n, k, (x, y, z), R) for t, o, a, n, k, x, y, z, R in s.P]); arr = [np.ascontiguousarray(m[0]) for m in s.maps]; M = (Map * max(1, len(arr)))(*[Map(a.shape[1], a.shape[0], a.shape[2], g[4], g[1], g[2], g[3], ptr(a)) for a, g in zip(arr, s.maps)]); g = Prog(len(s.P), P, ptr(q), M); g._k = (q, P, arr, M); return g
    def box3(s):
        A = [p for p in s.P if p[1] == UNI and p[0] < NOISE]; c = np.array([p[5:8] for p in A]); R = np.array([p[8] for p in A])[:, None]; return (c - R).min(0), (c + R).max(0)
    def mesh(s, h, lo=None, hi=None):                                   # 점, 방향, 삼각형
        a, b = s.box3(); lo = np.maximum(a, lo) if lo is not None else a; hi = np.minimum(b, hi) if hi is not None else b; g = s.prog(); vo, to, nt = NOR(), C.POINTER(C.c_int)(), C.c_int(); L.mesh.restype = C.c_int; n = L.mesh(C.byref(g), ptr(lo.astype(f32)), ptr(hi.astype(f32)), fl(h), C.byref(vo), C.byref(to), C.byref(nt))
        if n < 0: print('  틈', L.missed()); n = -n
        W = np.ctypeslib.as_array(vo, (n, 6)).copy() if n else np.zeros((0, 6), f32); T = np.ctypeslib.as_array(to, (nt.value, 3)).copy() if nt.value else np.zeros((0, 3), 'i4'); L.give(vo); L.give(to); return W[:, :3], W[:, 3:], T
    def probe(s, P, h=.12, e1=.35, e2=1.5): P = np.ascontiguousarray(P, f32); o = np.empty((len(P), 6), f32); g = s.prog(); L.probe(C.byref(g), ptr(P), len(P), fl(h), fl(e1), fl(e2), ptr(o)); return o   # 값, 방향, 볼록함 둘
def largest(V0, N, T, keep=.002):                                       # 떠 있는 부스러기를 버린다
    p = np.arange(len(V0))
    while True:
        a = p[T]; m = a.min(1); q = p.copy(); [np.minimum.at(q, a[:, i], m) for i in range(3)]; q = q[q]
        if (q == p).all(): break
        p = q
    r, c = np.unique(p[T[:, 0]], return_counts=True); ok = r[c > keep * len(T)]; f = np.isin(p[T[:, 0]], ok); T = T[f]; u, i = np.unique(T, return_inverse=True); return V0[u], N[u], i.reshape(-1, 3), len(ok), len(r)
def slim(P, T, goal, err=.02, w=None): X = np.ascontiguousarray(np.column_stack([P, np.ones(len(P)) if w is None else w]), f32); T = np.ascontiguousarray(T, 'i4').copy(); nt = C.c_int(); L.slim.argtypes = [C.c_void_p, C.c_int, C.c_void_p, C.c_int, C.c_int, C.c_double, C.c_void_p]; n = L.slim(ptr(X), len(X), ptr(T), len(T), int(goal), err * err, C.byref(nt)); return X[:n, :3].copy(), T[:nt.value].copy()
class Dark:                                                             # 가려짐: 부분 전체의 성긴 거리 격자에 빛을 쏘아 잰다
    def __init__(s, lo, hi, h=.8): s.h = h; s.lo = np.asarray(lo, f32) - 6; s.d = np.ceil((np.asarray(hi) + 6 - s.lo) / h).astype('i4') + 1; s.G = np.full((s.d[2], s.d[1], s.d[0]), 1e6, f32)
    def add(s, clay, A=None, t=(0, 0, 0)): A = np.eye(3) if A is None else np.asarray(A); I = np.linalg.inv(A); M = np.column_stack([I, -I @ np.asarray(t, float)]).astype(f32); k = 1 / np.linalg.norm(I, 2); g = clay.prog(); L.grid(C.byref(g), ptr(np.ascontiguousarray(M)), fl(k), ptr(s.lo), ptr(s.d), fl(s.h), ptr(s.G))
    def ao(s, P, N, far=26., rays=72): i = np.arange(rays) + .5; z = 1 - 2 * i / rays; a = pi * (1 + 5 ** .5) * i; r = np.sqrt(1 - z * z); Dd = np.ascontiguousarray(np.stack([r * np.cos(a), r * np.sin(a), z], 1), f32); W = np.ascontiguousarray(np.column_stack([P, N]), f32); o = np.empty(len(P), f32); L.occlude(ptr(s.G), ptr(s.lo), ptr(s.d), fl(s.h), ptr(W), len(W), ptr(Dd), rays, fl(far), ptr(o)); return o
def raster(P, T, w, h): P = np.ascontiguousarray(P, f32); T = np.ascontiguousarray(T, 'i4'); i = np.full((h, w), -1, 'i4'); b = np.zeros((h, w, 2), f32); z = np.full((h, w), -1e9, f32); L.raster(ptr(P), ptr(T), len(T), w, h, ptr(i), ptr(b), ptr(z)); return i, b, z
def order(P, T): T = np.ascontiguousarray(T, 'i4').copy(); i = np.empty(len(P), 'i4'); L.order(ptr(T), len(T), len(P), ptr(i)); o = np.argsort(np.where(i < 0, 1 << 30, i)); return o[:(i >= 0).sum()], T   # 점의 새 차례, 새 삼각형
