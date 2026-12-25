"""DDP 외피의 모양. numpy만 쓴다.
건물을 '안쪽이면 +'인 매끄러운 함수 F(x, y, z) 하나로 적고, 그 0면을 삼각형으로 뜬 뒤 점마다 0면 위로 다시 옮긴다.
법선도 F의 기울기에서 얻으므로 곡면에 각이 지지 않는다. x 동쪽, y 북쪽, z 위, 1 단위 = 1m, z 0은 장충단로 쪽 보도."""
import json, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); DATA = json.load(open(os.path.join(HERE, 'data.json')))
B2 = -8.0                                                     # 어울림광장(지하 2층) 바닥
X0, X1, Y0, Y1 = -100, 132, -118, 200                         # 평면 격자
lerp = lambda a, b, t: a + (b - a) * t
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
# 공개된 1층 평면도와 배치도에서 읽은 자리를 미터로 바꾼다. 도면의 축척 막대와 OSM 윤곽으로 맞췄다
def g1(P): return np.array([(-77.5 + (x - 465) / 2.975, 178 - (y - 448) / 2.975) for x, y in P])
def gs(P): return np.array([(-77.5 + (x - 487) / 3.1, 178 - (y - 468) / 3.1) for x, y in P])
def smooth_ring(P, n=3, closed=True):                         # Chaikin: 모서리를 깎아 둥글게
    P = np.asarray(P, float)
    for _ in range(n):
        Q = np.roll(P, -1, 0) if closed else P[1:]; A = P if closed else P[:-1]; R = np.stack([A * .75 + Q * .25, A * .25 + Q * .75], 1).reshape(-1, P.shape[1]); P = R if closed else np.vstack([P[:1], R[1:-1], P[-1:]])
    return P
def resample(P, step, closed=True):
    P = np.asarray(P, float); Q = np.vstack([P, P[:1]]) if closed else P; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; n = max(3, int(round(d[-1] / step))); t = np.linspace(0, d[-1], n + 1); R = np.stack([np.interp(t, d, Q[:, k]) for k in range(P.shape[1])], 1); return R[:-1] if closed else R
def sdf(P, x, y):                                             # 다각형까지의 거리. 안쪽이 +
    P = np.asarray(P, float); x = np.asarray(x, float); y = np.asarray(y, float); s = x.shape; x = x.ravel(); y = y.ravel(); d = np.full(x.shape, 1e18); inside = np.zeros(x.shape, bool)
    for (ax, ay), (bx, by) in zip(P, np.roll(P, -1, 0)):
        ex, ey = bx - ax, by - ay; t = np.clip(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey + 1e-12), 0, 1); d = np.minimum(d, (x - ax - t * ex) ** 2 + (y - ay - t * ey) ** 2)
        inside ^= ((ay > y) != (by > y)) & (x < ex * (y - ay) / (ey if ey else 1e-12) + ax)
    return np.where(inside, 1, -1).reshape(s) * np.sqrt(d).reshape(s)
ROOF = np.array(DATA['roof'])
# 1층에서 땅에 닿는 세 덩어리: 아트홀(알림터), 뮤지엄(배움터), 디자인랩(살림터)
FOOT = [smooth_ring(g1(P), 2) for P in (
    [(818, 450), (790, 462), (765, 505), (748, 560), (731, 620), (713, 690), (697, 750), (688, 795), (692, 812), (706, 822), (745, 838), (795, 854), (855, 873), (874, 868), (885, 850), (887, 780), (887, 680), (884, 630), (878, 580), (868, 535), (854, 485), (840, 460)],
    [(635, 887), (680, 874), (730, 876), (790, 886), (822, 903), (832, 925), (815, 952), (770, 995), (700, 1032), (655, 1054), (622, 1054), (604, 1034), (603, 985), (616, 925)],
    [(548, 1180), (545, 1150), (556, 1124), (585, 1108), (640, 1098), (850, 1075), (1040, 1042), (1060, 1052), (1064, 1090), (1040, 1112), (960, 1142), (860, 1182), (740, 1222), (650, 1246), (612, 1245), (580, 1222)])]
PATCH = [smooth_ring(gs(P), 3) for P in (
    [(855, 484), (885, 500), (905, 560), (918, 640), (880, 665), (850, 690), (765, 830), (748, 852), (733, 835), (740, 770), (770, 660), (800, 560), (830, 500)],
    [(919, 655), (921, 780), (918, 870), (905, 905), (880, 910), (830, 900), (780, 870), (768, 850), (775, 830), (850, 705), (885, 675)],
    [(660, 940), (720, 933), (790, 937), (840, 955), (862, 985), (855, 1010), (820, 1035), (700, 1100), (640, 1120), (618, 1110), (614, 1085), (640, 1000)])]
TERRACE = smooth_ring(gs([(640, 1150), (690, 1131), (860, 1114), (1020, 1096), (1056, 1100), (1078, 1140), (1070, 1168), (1012, 1194), (985, 1190), (925, 1176), (860, 1190), (750, 1218), (710, 1220), (640, 1195), (624, 1170)]), 2)
def terrace_z(x): return 13.4 - 7.6 * ss(-12, 104, x)         # 잔디언덕 바닥: 동쪽 공원에서 4층까지 오른다

# ── 높이. 공개된 입면도와 단면도에서 읽은 지붕 꼭대기(T), 떠 있는 밑면(L), 모서리가 굽는 폭(R)
HT = [(40, 172, 8.6), (22, 140, 10.8), (52, 140, 10.2), (10, 100, 14.6), (58, 100, 12.6), (5, 65, 17.6), (30, 70, 17.8), (58, 65, 14.8), (28, 40, 17.4), (52, 30, 15.6), (8, 38, 17.6), (-20, 28, 20.6), (-10, 5, 22.6), (22, 8, 19.0), (48, 8, 14.8), (-45, 5, 25.4), (-68, -18, 26.6), (-55, -40, 28.0), (-72, -48, 27.0), (-45, -72, 28.2), (-20, -45, 26.0), (-20, -88, 26.6), (15, -80, 24.4), (8, -45, 17.6), (45, -68, 19.6), (50, -42, 12.2), (18, -33, 13.8), (50, -29, 10.4), (75, -56, 14.0), (85, -34, 10.4), (106, -38, 8.2)]
HL = [(40, 170, 2.0), (10, 110, 2.6), (60, 100, 2.4), (-5, 65, 3.6), (60, 60, 3.4), (30, 32, 8.6), (6, 42, 8.4), (55, 24, 7.0), (-20, 32, 8.0), (-45, 5, 8.8), (-72, -25, 9.6), (-74, -50, 9.8), (-50, -50, 10.4), (-25, -36, 10.6), (-10, -33, 10.2), (40, 0, 5.0), (10, -18, 6.0), (-55, -80, 8.6), (-20, -92, 6.0), (30, -78, 4.6), (80, -52, 3.0), (106, -36, 1.8), (40, -34, 3.6)]
HR = [(40, 172, 8), (10, 110, 8), (60, 110, 7), (0, 60, 9), (62, 50, 8), (10, 42, 6), (-20, 32, 12), (-50, 5, 15), (-74, -30, 17), (-74, -55, 18), (-45, -85, 17), (0, -92, 13), (50, -70, 10), (100, -40, 6), (-10, -33, 4.5), (20, -18, 7), (50, 5, 8), (50, -30, 5)]
def tps(C, x, y):                                             # 얇은 판 보간
    C = np.array(C, float); U = lambda r2: .5 * r2 * np.log(r2 + 1e-9); p = C[:, :2] / 100; n = len(C); K = U(((p[:, None] - p[None]) ** 2).sum(-1)) + np.eye(n) * 2e-4; P = np.c_[np.ones(n), p]; w = np.linalg.solve(np.block([[K, P], [P.T, np.zeros((3, 3))]]), np.r_[C[:, 2], 0, 0, 0]); q = np.stack([x, y], -1) / 100
    o = w[n] + w[n + 1] * q[..., 0] + w[n + 2] * q[..., 1]
    for i in range(n): o = o + w[i] * U(((q - p[i]) ** 2).sum(-1))
    return o
def blur(g, s):
    r = int(3 * s + 1); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); k /= k.sum(); g = np.pad(g, r, mode='edge'); g = np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), 0, g); return np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), 1, g)[r:-r, r:-r]
GX, GY = np.meshgrid(np.arange(X0, X1 + 1.), np.arange(Y0, Y1 + 1.), indexing='ij')
GRID = {'D': blur(sdf(ROOF, GX, GY), 1.6), **{f'F{i}': blur(sdf(P, GX, GY), 1.6) for i, P in enumerate(FOOT)}, 'T': blur(tps(HT, GX, GY), 3), 'L': blur(tps(HL, GX, GY), 3), 'R': blur(np.clip(tps(HR, GX, GY), 4, 19), 3)}
NAMES = list(GRID); STACK = np.stack([GRID[k] for k in NAMES], -1)
def field2(x, y):                                             # 3차 B-스플라인: 두 번 미분해도 이어진다
    u = np.clip(x - X0, 1, STACK.shape[0] - 3 - 1e-6); v = np.clip(y - Y0, 1, STACK.shape[1] - 3 - 1e-6); i = u.astype(int); j = v.astype(int); w = lambda t: ((1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6); a, b = w(u - i), w(v - j); o = 0
    for p in range(4):
        for q in range(4): o = o + (a[p] * b[q])[..., None] * STACK[i + p - 1, j + q - 1]
    return {k: o[..., n] for n, k in enumerate(NAMES)}
LEAN = (.13, .17, .12); smax = lambda a, b, k: .5 * (a + b + np.sqrt((a - b) ** 2 + k * k))
def F(p):
    f = field2(p[..., 0], p[..., 1]); z = p[..., 2]; H = np.maximum(1.5, (f['T'] - f['L']) / 2); m = (f['T'] + f['L']) / 2; q = f['R'] - f['D']; q = .5 * (q + np.sqrt(q * q + 2.)); o = H - np.sqrt((H / f['R'] * q) ** 2 + (z - m) ** 2 + 1e-3)
    for i, l in enumerate(LEAN): o = smax(o, -smax((.6 - f[f'F{i}'] - l * z) / (1 + l * l) ** .5, z - m, 5.), (3.2, 6.5, 6.0)[i])  # 기둥 덩어리는 가장 넓은 높이(m)까지만
    return o
def grad(p, e=.08): return np.stack([F(p + d) - F(p - d) for d in np.eye(3) * e], -1) / (2 * e)
def normal(p): g = -grad(p); return g / np.linalg.norm(g, axis=-1, keepdims=True)
def project(p, n=3):
    for _ in range(n): g = grad(p); p = p - g * (np.clip(F(p), -1, 1) / (g * g).sum(-1))[:, None]
    return p
chunked = lambda fn, p, n=200000: np.concatenate([fn(p[i:i + n]) for i in range(0, len(p), n)])

# ── 0면을 삼각형으로 뜨기(surface nets)
Z0, Z1 = -10., 32.
def volume(h):
    xs, ys, zs = np.arange(-84, 116, h), np.arange(-104, 186, h), np.arange(Z0, Z1, h); return xs, ys, zs, np.stack([F(np.stack(np.meshgrid([x], ys, zs, indexing='ij'), -1))[0] for x in xs]).astype(np.float32)
def surface(h=1.0):
    xs, ys, zs, V = volume(h); S = V > 0; C = np.zeros([n - 1 for n in S.shape], np.int32); cnt = np.zeros(C.shape, np.float32); acc = np.zeros(C.shape + (3,), np.float32); cor = [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]; sl = lambda A, o: A[tuple(slice(k, n - 1 + k) for k, n in zip(o, A.shape))]
    for a in cor:
        for ax in range(3):
            if a[ax]: continue
            b = tuple(v + (k == ax) for k, v in enumerate(a)); va, vb = sl(V, a), sl(V, b); x = (va > 0) != (vb > 0); t = np.where(x, va / np.where(x, va - vb, 1), 0); cnt += x
            for k in range(3): acc[..., k] += np.where(x, a[k] + (t if k == ax else 0), 0)
    on = cnt > 0; ids = np.full(C.shape, -1); ids[on] = np.arange(on.sum()); idx = np.argwhere(on); P = (idx + acc[on] / cnt[on][:, None]) * h + [xs[0], ys[0], zs[0]]; Q = []
    for ax in range(3):
        a = [slice(None)] * 3; b = [slice(None)] * 3; a[ax] = slice(0, -1); b[ax] = slice(1, None); s0, s1 = S[tuple(a)], S[tuple(b)]; u, v = [k for k in range(3) if k != ax]; e = np.argwhere(s0 != s1); e = e[(e[:, u] > 0) & (e[:, v] > 0) & (e[:, u] < S.shape[u] - 1) & (e[:, v] < S.shape[v] - 1)]; f = s0[tuple(e.T)] ^ (ax == 1); q = []
        for du, dv in ((1, 1), (0, 1), (0, 0), (1, 0)): c = e.copy(); c[:, u] -= du; c[:, v] -= dv; q.append(ids[tuple(c.T)])
        q = np.stack(q, 1); q[~f] = q[~f][:, ::-1]; Q.append(q)
    Q = np.vstack(Q); Q = Q[(Q >= 0).all(1)]; d = np.linalg.norm(P[Q[:, 0]] - P[Q[:, 2]], axis=1) <= np.linalg.norm(P[Q[:, 1]] - P[Q[:, 3]], axis=1); T = np.vstack([np.where(d[:, None], Q[:, [0, 1, 2]], Q[:, [0, 1, 3]]), np.where(d[:, None], Q[:, [0, 2, 3]], Q[:, [1, 2, 3]])])
    E = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); deg = np.bincount(E.ravel(), minlength=len(P))
    for _ in range(6):                                         # 점을 고르게 편 뒤 0면으로 되돌린다
        s = np.stack([np.bincount(E[:, 0], P[E[:, 1], k], len(P)) + np.bincount(E[:, 1], P[E[:, 0], k], len(P)) for k in range(3)], 1) / deg[:, None]; P = chunked(lambda p: project(p, 2), P * .4 + s * .6)
    return P, T, (xs, ys, zs, V)

# ── 자르기: f > 0인 쪽을 남긴다. 잘린 가장자리가 매끈하도록 변 위에 새 점을 둔다
def clip(P, T, fn, refine=6):
    f = fn(P); f = np.where(np.abs(f) < 1e-6, 1e-6, f); s = f > 0; n = s[T].sum(1); keep = [T[n == 3]]; E, new = {}, []
    def cut(a, b):
        k = (min(a, b), max(a, b))
        if k not in E: E[k] = len(P) + len(new); new.append(k)
        return E[k]
    out = []
    for t in T[(n == 1) | (n == 2)]:
        k = [i for i in range(3) if s[t[i]] == (s[t].sum() == 1)][0]; a, b, c = t[k], t[(k + 1) % 3], t[(k + 2) % 3]; p, q = cut(a, b), cut(a, c); out += [[a, p, q]] if s[a] else [[p, b, c], [p, c, q]]
    if new:
        K = np.array(new); a, b = P[K[:, 0]], P[K[:, 1]]; fa, fb = f[K[:, 0]], f[K[:, 1]]; lo, hi = np.zeros(len(K)), np.ones(len(K)); t = fa / (fa - fb)
        for _ in range(refine): v = fn(a + (b - a) * t[:, None]); same = (v > 0) == (fa > 0); lo = np.where(same, t, lo); hi = np.where(same, hi, t); t = (lo + hi) / 2
        P = np.vstack([P, a + (b - a) * t[:, None]])
    T = np.vstack(keep + ([np.array(out)] if out else [])); u, inv = np.unique(T, return_inverse=True); return P[u], inv.reshape(-1, 3)
def loops(T):                                                  # 열린 가장자리를 차례대로 이은 고리들
    e = {(a, b) for t in T for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))}; nx = {}; [nx.setdefault(a, []).append(b) for a, b in e if (b, a) not in e]; L = []
    while nx:
        a = next(iter(nx)); r = [a]
        while True:
            b = nx[r[-1]].pop(); nx.pop(r[-1]) if not nx[r[-1]] else None
            if b == a or b not in nx: break
            r.append(b)
        L.append(np.array(r))
    return L

# ── 패널: 땅과 닿는 선에서 지붕 가장자리로 가는 방향(v)과 그 직각(u)을 곡면 위에서 푼다
def cg(A, b, x, D, tol=1e-6, it=3000):
    r = b - A(x); z = r / D; p = z.copy(); rz = np.vdot(r, z).real; n0 = np.linalg.norm(b) + 1e-30
    for k in range(it):
        q = A(p); a = rz / np.vdot(p, q).real; x = x + a * p; r = r - a * q
        if np.linalg.norm(r) < tol * n0: break
        z = r / D; r2 = np.vdot(r, z).real; p = z + p * (r2 / rz); rz = r2
    return x
def panels(P, T, N, low, pu=1.5, pv=1.2, say=print):
    """점마다 v, 삼각형 꼭짓점마다 u(패널 수로 센 값)와, 번호가 어긋나는 이음 근처인지를 돌려준다"""
    n = len(P); E = np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); E, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.ravel(); w = np.zeros(len(E))
    for k in range(3): a, b, c = P[T[:, k]], P[T[:, (k + 1) % 3]], P[T[:, (k + 2) % 3]]; cot = ((a - c) * (b - c)).sum(1) / np.linalg.norm(np.cross(a - c, b - c), axis=1); np.add.at(w, inv[k * len(T):(k + 1) * len(T)], np.clip(cot, .05, 5) / 2)
    i, j = E.T; add = lambda a, b: (np.bincount(i, a.real, n) + np.bincount(j, b.real, n)) + (1j * (np.bincount(i, a.imag, n) + np.bincount(j, b.imag, n)) if np.iscomplexobj(a) else 0); deg = add(w, w)
    L = lambda x: deg * x - add(w * x[j], w * x[i]); B = np.zeros(n, bool); h = np.zeros(n); lp = loops(T)
    for r in lp:
        if len(r) < 25: continue
        B[r] = True; h[r] = 0 if low(P[r]) else 1
    f = (~B).astype(float); x = cg(lambda x: f * L(f * x) + (1 - f) * x, -f * L(h * (1 - f)), np.zeros(n), deg); h = x * f + h * (1 - f)
    e1, e2 = P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]; fn = np.cross(e1, e2); A2 = np.linalg.norm(fn, axis=1); fn /= A2[:, None]; g = (np.cross(fn, e2) * -(h[T[:, 1]] - h[T[:, 0]])[:, None] + np.cross(fn, e1) * (h[T[:, 2]] - h[T[:, 0]])[:, None]) / A2[:, None]
    def tangent(d): d = d - N * (d * N).sum(1)[:, None]; return d / (np.linalg.norm(d, axis=1)[:, None] + 1e-9)
    gn = g / (np.linalg.norm(g, axis=1)[:, None] + 1e-9); d = np.stack([np.bincount(T.ravel(), np.repeat(gn[:, k] * A2, 3), n) for k in range(3)], 1); d = tangent(d)
    for _ in range(12): d = tangent(d * 2 + np.stack([add(d[j, k], d[i, k]) / 6 for k in range(3)], 1) * 2)
    ev = P[j] - P[i]; al = ((d[i] + d[j]) / 2 * ev).sum(1) / pv; v = cg(L, add(-w * al, w * al), np.zeros(n), deg); c = np.cross(N, d); au = ((c[i] + c[j]) / 2 * ev).sum(1) / (2 * pu) * 2 * np.pi
    # 간격을 끝까지 고르게 하면 갈라지는 줄이 많아진다. 한 함수의 기울기로 쓸 수 없는 몫을 줄여 폭이 조금씩 달라지게 두고 갈라짐을 줄인다
    pot = cg(L, add(-w * au, w * au), np.zeros(n), deg); ex = pot[j] - pot[i]; say('  옆 폭의 어긋남', round(float(np.sqrt((w * (au - ex) ** 2).sum() / (w * au ** 2).sum())), 3)); au = ex + (au - ex) * .72
    # 줄무늬(Knöppel 외 2015의 생각): 위상 e^{iu}의 가장 매끄러운 해. 간격이 고르고, 폭이 달라지는 곳에서는 줄이 갈라진다
    ph = np.exp(1j * au); M = lambda x: deg * x - add(w * np.conj(ph) * x[j], w * ph * x[i]); mass = np.bincount(T.ravel(), np.repeat(A2 / 6, 3), n); seen = np.zeros(n, bool); th = np.zeros(n); nb = [[] for _ in range(n)]
    for k, (a, b) in enumerate(E): nb[a].append((b, au[k])); nb[b].append((a, -au[k]))
    for s in range(n):
        if seen[s]: continue
        seen[s] = True; q = [s]
        for a in q:
            for b, t in nb[a]:
                if not seen[b]: seen[b] = True; th[b] = th[a] + t; q.append(b)
    x = np.exp(1j * th)
    for k in range(14): y = cg(M, mass * x, x, deg, 2e-3, 500); x = y / np.sqrt((np.abs(y) ** 2 * mass).sum()); 
    x = x / (np.abs(x) + 1e-12)                                # 크기를 1로 맞춰 가며 고르면 짝지은 갈라짐이 서로 지워지고 줄이 곧아진다
    for k in range(160): x = x + .9 * (add(w * np.conj(ph) * x[j], w * ph * x[i]) / deg - x); x = x / (np.abs(x) + 1e-12)
    say('  줄무늬 에너지', round(float(np.vdot(x, M(x)).real), 5))
    res = lambda a, b, s: s + np.angle(x[b] * np.conj(x[a]) * np.exp(-1j * s)); ek = np.where(T.ravel() == E[np.r_[inv].reshape(3, -1).T.ravel(), 0], 1, -1).reshape(-1, 3); al3 = au[inv.reshape(3, -1).T] * ek; t0 = np.angle(x[T[:, 0]]); t1 = t0 + res(T[:, 0], T[:, 1], al3[:, 0]); t2 = t1 + res(T[:, 1], T[:, 2], al3[:, 1]); back = t2 + res(T[:, 2], T[:, 0], al3[:, 2]) - t0; sing = np.abs(back) > 1; U = np.stack([t0, t1, t2], 1) / (2 * np.pi)
    own = {}; adj = [[] for _ in T]
    for f_, t in enumerate(T):
        for k in range(3):
            a, b = t[k], t[(k + 1) % 3]; o = own.pop((b, a), None)
            if o is None: own[(a, b)] = (f_, k)
            else: adj[f_].append((o[0], k, (o[1] + 1) % 3)); adj[o[0]].append((f_, o[1], (k + 1) % 3))
    mid = P[T].mean(1); order = np.argsort(-mid[:, 2] - (mid[:, 0] < -20) * 50); seen = np.zeros(len(T), bool)
    for s in order:
        if seen[s]: continue
        seen[s] = True; q = [s]
        for a in q:
            if sing[a] and a != s: continue
            for b, ka, kb in adj[a]:
                if not seen[b]: seen[b] = True; U[b] += round(U[a, ka] - U[b, kb]); q.append(b)
    bad = np.zeros(n, bool)
    for a in range(len(T)):
        for b, ka, kb in adj[a]:
            if abs(U[a, ka] - U[b, kb]) > .3: bad[T[a, ka]] = bad[T[a, (ka + 1) % 3]] = True
    bad[T[sing].ravel()] = True; m = bad.astype(float)
    for _ in range(2): m = np.maximum(m, add(m[j], m[i]) / 3 > .15)
    say('  갈라지는 곳', int(sing.sum()), '이음 점', int(bad.sum())); return v, U * 2, m

# ── 하늘이 보이는 정도(0~1). 건물 F의 3차원 격자를 따라 여러 방향으로 살핀다
def sky(vol, P, N, floor, rays=22, seed=3):
    xs, ys, zs, V = vol; h = xs[1] - xs[0]; r = np.random.default_rng(seed); k = np.arange(rays) + .5; ph = k * 2.39996; ct = 1 - k / rays; st = np.sqrt(1 - ct * ct); D = np.stack([st * np.cos(ph), st * np.sin(ph), ct], 1); o = np.zeros(len(P)); W = np.zeros(len(P))
    def at(p):
        q = (p - [xs[0], ys[0], zs[0]]) / h; ok = (q > 0).all(1) & (q < np.array(V.shape) - 1.001).all(1); i = np.clip(q, 0, np.array(V.shape) - 2).astype(int); f = np.clip(q - i, 0, 1); s = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1): s = s + V[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c] * np.abs(1 - a - f[:, 0]) * np.abs(1 - b - f[:, 1]) * np.abs(1 - c - f[:, 2])
        return np.where(ok, s, -30)
    up = np.array([0, 0, 1.]); fl = floor(P[:, 0], P[:, 1])
    for d in D:
        for sgn in (1, -1):                                    # 위쪽 하늘과 아래쪽 바닥(빛을 되비춘다)
            q = d * sgn; c = np.maximum(0, N @ q); vis = np.ones(len(P)); m = c > .02
            if not m.any(): continue
            p, nn = P[m] + N[m] * .5, N[m]; vv = np.ones(m.sum())
            for t in (.8, 1.8, 3.2, 5, 8, 12, 18, 27, 40): vv = np.minimum(vv, np.clip(.5 - at(p + q * t) * 2.2 / t ** .8, 0, 1))
            vis[m] = vv; o += c * vis * (1 if sgn > 0 else .34); W += c * (1 if sgn > 0 else .34)
    return o / np.maximum(W, 1e-6)
