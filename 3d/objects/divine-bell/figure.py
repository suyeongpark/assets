"""공양자상. 몸은 찰흙(부호거리장)으로 온전히 빚어 앞에서 본 깊이를 재고, 그 깊이를 얕게 눌러 돋을새김으로 만든다. 천의와 꽃덩굴은 판(Board)에 그린다.
오른쪽을 보는 두 벌(0, 1)을 만들고 하나는 뒤집어 네 자리에 쓴다. 단위 mm, 판의 왼쪽 아래가 (-372, 0)"""
from pattern import *
from bell import bil
def on(c, P, lift=0., it=16):                                                # 점들을 빚은 겉면으로 끌어당긴다
    P = np.array(P, float)
    for _ in range(it): o = c.probe(P); P -= np.clip(o[:, :1], -6, 6) * unit(o[:, 1:4])
    return P + unit(c.probe(P)[:, 1:4]) * lift
def ridge(c, P, r=.8, k=.5, lift=.1, n=7, op=UNI): P = spline(np.asarray(P, float), n); c.tube(on(c, P, lift), np.maximum(.2, r * np.sin(np.linspace(.10, pi - .10, len(P))) ** .6), k=k, raw=True, op=op)
def mark(c, P, o, w, H): c.marks = getattr(c, 'marks', []); c.marks.append((c.pt(np.array(P, float)), c.pt(V(o)), w, H))   # 겉면의 선. 눌러 얕게 만든 뒤 판 위에 새긴다
def shape(P, X, Y, x0, y0, s, n=8):                                          # 닫힌 매끈한 테두리까지의 거리(안이 양수)
    P = np.asarray(P, float); m = len(P); Q = spline(np.vstack([P[-3:], P, P[:4]]), n); k = [int(np.argmin(np.hypot(*(Q - P[0]).T) + 1e3 * w)) for w in (np.arange(len(Q)) > len(Q) // 2, np.arange(len(Q)) <= len(Q) // 2)]; Q = Q[k[0]:k[1] + 1].copy(); Q[-1] = Q[0]
    h, w = X.shape; d = lines([Q], x0, y0, s, w, h)['d']; ins = np.zeros(X.shape, bool)
    for (ax, ay), (bx, by) in zip(Q[:-1], Q[1:]):
        if ay != by: ins ^= ((ay > Y) != (by > Y)) & (X < (bx - ax) * (Y - ay) / (by - ay) + ax)
    return np.where(ins, d, -d)
def visage(B, o, v):                                                         # 옆얼굴. 콧방울 밑이 원점, x 앞, y 위. 정수리에서 턱까지 100mm쯤. 오래 닳은 것처럼 얕고 부드럽게 새긴다
    s = .5; x0, y0 = -72., -74.; X, Y = np.meshgrid(x0 + np.arange(int(132 / s)) * s, y0 + np.arange(int(190 / s)) * s); H, W = X.shape; dome = lambda d, R: np.sqrt(np.maximum(0, 1 - (1 - np.clip(d / R, 0, 1)) ** 2)); G = lambda x, y, a, b, t=0: np.exp(-(((X - x) * np.cos(t) + (Y - y) * np.sin(t)) / a) ** 2 - ((-(X - x) * np.sin(t) + (Y - y) * np.cos(t)) / b) ** 2)
    def line(P, w, h, e=.5): P = spline(np.asarray(P, float), 10); g = lines([P], x0, y0, s, W, H); L = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); return h * np.exp(-(g['d'] / w) ** 2) * np.sin(np.clip(.04 + .92 * g['arc'] / L, 0, 1) * pi) ** e
    soft = lambda d, w: ss(-w, w, d); j = v
    skull = [(27, 47), (31.4, 37), (32, 27.6), (30.8, 20.6), (34.0, 13), (38.6, 5.6), (39.8, 1.8), (36.4, -1.8), (33.4, -3.6), (35.2, -7.2), (34.0, -10.0), (34.4, -13.4), (31.6, -17.4), (33.4, -23.4), (31, -30), (21, -33.4), (8, -29), (-5, -21), (-13, -13), (-22, -11), (-34, -8), (-46, 4), (-51, 24), (-48, 45), (-35, 62), (-14, 70), (6, 68), (20, 59)]
    hair = [(33, 50), (22, 45), (13, 38), (6, 28), (2, 20), (-3, 17), (-10, 18), (-15, 10), (-16, -2), (-19, -22), (-36, -20), (-56, -2), (-64, 24), (-60, 52), (-42, 74), (-14, 84), (12, 80), (32, 66)]
    knot = [(-22, 64), (-28, 78), (-25, 92), (-14, 101), (-3, 95), (2, 80), (-3, 64)]
    neck = [(-22, 4), (14, 0), (13, -26), (12, -40), (18, -56), (24, -72), (-44, -72), (-34, -56), (-28, -40), (-27, -20)]
    ear = [(-3, 15), (-8, 19), (-13.6, 16), (-14.6, 7), (-12.4, -4), (-11.6, -14), (-7.6, -19), (-4.6, -14), (-5.0, -4), (-2.6, 6)]
    ds, dh, dn, de = (shape(P, X, Y, x0, y0, s) for P in (skull, hair, neck, ear)); dk = shape(knot, X, Y, x0, y0, s)
    N = 7 + 9 * dome(dn, 19); F = 9.5 + 7.5 * dome(ds, 13) + 4.0 * dome(ds, 36) + 2.4 * G(14, -6, 14, 13) + 1.2 * G(29, -24, 7, 6) - 1.1 * G(6, -14, 11, 6, .5)      # 목, 그리고 얼굴의 볼과 턱
    F += -1.7 * G(26, 18, 8, 5) + 1.7 * G(20.5, 14.2, 8.4, 4.0, .05) + line([(31.5, 21), (26, 26.6), (17, 28), (7, 23)], 2.4, 1.3)               # 눈두덩과 눈썹
    F += line([(28.6, 12.6 - j * .4), (23, 9.6), (17, 9.8), (10.6, 13.4)], 1.35, -2.4) + line([(27.6, 18.4), (20, 20.0), (11, 17.6)], 1.3, -.8)   # 내리감은 눈
    F += .4 * G(31.6, 1.8, 4.6, 3.6) + line([(30.4, 7.0), (26.8, 3.4), (28.2, -1.4)], 1.5, -1.0)                                              # 콧방울
    F += 1.7 * G(30.2, -6.6, 5, 2.0) + 1.9 * G(29.4, -13.6, 4.6, 2.4) + line([(35, -10.2), (30, -10.0), (23.0, -8.6)], 1.35, -2.5, .4) - .9 * G(28.6, -18.2, 4.2, 2)       # 다문 입
    st = np.full(X.shape, 0.)
    for q in np.linspace(0, 1, 15 + j): e = V(np.interp(q, [0, .28, .5, .62, .8, 1], [27, 13, 3, -12, -20, -46]), np.interp(q, [0, .28, .5, .62, .8, 1], [49, 40, 25, 20, -7, 8])); t = V(-13 + 8 * (1 - 2 * q), 68); c = lerp(e, t, .5) + unit(V(-(t - e)[1], (t - e)[0])) * lerp(-9, 13, q); st += line([e, c, t], 1.25, -1.15, .35)      # 머리 가닥
    F = lerp(F, F + 3.0 + st * soft(dh - 1.5, 1.5), soft(dh, 1.0)); inside = ds; F += line([(26, 47.5), (15, 40.5), (7, 30.5), (3, 21.5), (-2, 18.4)], 1.9, 1.2, .25)      # 이마 위로 도톰한 머리카락 끝
    F = lerp(F, np.maximum(F, 17.0) + 2.6 * dome(de, 5) + 1.2, soft(de, .8)); F += line([(-5.4, 13), (-10.6, 13.6), (-10.2, 5), (-8.4, -5)], 1.4, -1.5) * (de > 0)             # 긴 귀
    K = 8 + 11 * dome(dk, 13) + sum(line(P, 1.3, -1.1) for P in ([(-21, 75), (-20, 86), (-15, 96)], [(-13, 75), (-13, 86), (-13, 98)], [(-5, 75), (-5, 86), (-10, 96)]))               # 상투
    up = Y > 60; T = np.where(inside > -1.5, F, 0); T = np.where(up & (dk > -1.5) & (K > T), K, T); T += line([(-26, 69), (-13, 72), (1, 69)], 2.4, 3.4, .25)         # 묶은 끈
    for x, y, r in ((21, 58, 4.4), (13.5, 64.5, 5.0), (28, 51, 3.4)): T += 3.2 * np.sqrt(np.maximum(0, 1 - ((X - x) ** 2 + (Y - y) ** 2) / r ** 2))      # 앞머리의 꽃 장식
    al = np.maximum(inside, np.where(up, dk, -99)); m1 = soft(al, 1.1); m2 = soft(dn, 3.) * ss(-66, -40, Y); T = box(T.astype(f32), 1)
    # 판으로 옮긴다: 고개를 숙이고 몸 위에 놓는다
    an = np.radians(-13 if v == 0 else -7); k = 1.04; c, n = np.cos(an), np.sin(an); R = 135; i0, i1 = int((o[0] - R - B.x0) / B.s), int((o[0] + R - B.x0) / B.s); j0, j1 = int((o[1] - R - B.y0) / B.s), int((o[1] + R - B.y0) / B.s); x, y = np.meshgrid(B.x0 + np.arange(i0, i1) * B.s - o[0], B.y0 + np.arange(j0, j1) * B.s - o[1]); u, w = (x * c + y * n) / k, (-x * n + y * c) / k
    I = lambda A, z: np.where((u > x0 + 1) & (u < -x0 - 13) & (w > y0 + 1) & (w < y0 + 188), bil(A.astype(f32), ((u - x0) / s).ravel().clip(0, W - 2.01), ((w - y0) / s).ravel().clip(0, H - 2.01)).reshape(u.shape), z)
    for i, (P, t) in enumerate((([(-20, -2), (-28, -20), (-40, -34), (-60, -46), (-74, -64)], 5.4), ([(-17, -4), (-23, -24), (-33, -42), (-47, -56), (-53, -74)], 4.8))): B.stroke(spline(np.array([V(o) + k * V(a * c - b * n, a * n + b * c) for a, b in P]), 10), lambda q: t * np.interp(q, [0, .2, .7, 1], [.9, 1, .8, .25]), 7, n=2, over=.55, notch=.6)     # 어깨로 흘러내린 머리카락
    Q = (slice(j0, j1), slice(i0, i1)); g = B.F[Q]; M1, M2 = I(m1, 0), I(m2, 0); far = I(al, -99); near = ss(-5, -.5, far) * (1 - M1) * (w > -4); g = g * (1 - .75 * near) - .7 * near * (g <= 0); g = np.maximum(g, lerp(g, I(N, 0), M2)) - 2.2 * ss(-9, -.5, far) * (1 - M1) * M2; B.F[Q] = lerp(g, np.maximum(I(T, 0), 4), M1).astype(f32)
def fingers(c, p, d, up, s=1., curl=1.):                                     # 손: 손바닥과 손가락 넷, 엄지
    d = unit(V(d)); up = unit(V(up) - d * (V(up) @ d)); r = np.cross(d, up); p = V(p); c.ball(p + d * 9 * s, (12 * s, 5.6 * s, 10 * s), np.column_stack([d, up, r]), k=3)
    for i in range(4): o = r * (i - 1.5) * 5.2 * s; L = (17, 20, 19, 15)[i] * s; b = p + d * 17 * s + o; c.tube([b, b + d * L * .45 + up * 2.4 * curl * s, b + d * L * .85 - up * 1.6 * curl * s, b + d * L * .95 - up * 8 * curl * s], [3.4 * s, 3.1 * s, 2.8 * s, 2.2 * s], k=1.2)
    c.tube([p + d * 5 * s + r * 8 * s, p + d * 14 * s + r * 13 * s + up * 5 * s, p + d * 23 * s + r * 9 * s + up * 8 * s], [4, 3.6, 2.6], k=2)
def body(v):                                                                 # 앞에서 본 자세 그대로: x 오른쪽, z 보는 사람 쪽. 무릎 밑이 y=0
    c = Clay(3.); lo = rot((0, 1, 0), 60 if v == 0 else 54); up = rot((0, 1, 0), 40 if v == 0 else 47) @ rot((1, 0, 0), 5 if v == 0 else 8); hp = V(-66, 100, 0)
    with c.at(hp, lo):                                                       # 골반과 다리: 허벅지가 앞으로 뻗고 정강이는 접혀 뒤로 돌아온다
        c.ball((0, 12, 4), (50, 38, 42), k=10)
        for s in (1, -1):
            c.tube([(s * 25, 12, 2), (s * 34, 0, 46), (s * 37, -34, 98), (s * 37, -62, 136), (s * 36, -74, 146)], [39, 38, 32, 26.5, 20], k=10); c.tube([(s * 37, -74, 138), (s * 36, -73, 96), (s * 33, -70, 40), (s * 31, -62, -6), (s * 30, -58, -30)], [23, 24, 25, 19, 13], k=6)
            c.tube([(s * 30, -58, -28), (s * 30, -44, -50), (s * 30, -50, -64), (s * 30, -74, -66), (s * 30, -86, -58)], [13, 13.5, 13, 11.5, 9], w=(1, 0, 0), asp=1.25, k=4)         # 세운 발바닥
            for i in range(5): c.ball((s * 30 + (i - 2) * 6.6, -90 - abs(i - 1) * .6, -48), (3.9, 4, 7), k=1)
        # 치마: 허리에서 무릎으로 흐르는 주름과 정강이를 덮은 자락
        for s in (1, -1):
            A = spline([(s * 25, 12, 2), (s * 34, 0, 46), (s * 37, -34, 98), (s * 37, -62, 136)], 6); R = np.interp(np.linspace(0, 1, len(A)), [0, .33, .66, 1], [40, 39, 33, 27.]); T = unit(np.gradient(A, axis=0)); U = unit(np.cross(T, (1, 0, 0))) * -1; X = np.cross(U, T) * -s * np.sign(np.cross(U, T)[0, 0] + 1e-9) * -1
            for i, (a0, a1, t0, t1, w, h) in enumerate([(104, 66, .0, .95, 3.4, 2.6), (92, 50, .04, 1, 3.0, -2.4), (78, 36, .0, .98, 3.6, 2.8), (64, 22, .06, 1, 3.0, -2.6), (48, 8, .0, .98, 3.8, 3.0), (34, -6, .08, 1, 3.0, -2.6), (18, -20, .02, .96, 3.8, 3.0), (4, -32, .10, .98, 3.0, -2.6), (-10, -44, .06, .92, 3.4, 2.8), (-24, -56, .14, .90, 2.8, -2.4)]):
                j = np.linspace(t0, t1, 9); k = j * (len(A) - 1); g = lambda M: np.stack([np.interp(k, np.arange(len(M)), M[:, q]) for q in range(3)], 1); an = np.radians(lerp(a0, a1, (j - t0) / (t1 - t0)) + 5 * np.sin(j * 7 + i)); r = np.interp(k, np.arange(len(R)), R); mark(c, g(A) + r[:, None] * (np.sin(an)[:, None] * g(U) + np.cos(an)[:, None] * V(s, 0, 0)), g(A).mean(0), w, h)
            for i in range(4): mark(c, [(s * 58, -62 - 9 * i, 116 - 10 * i), (s * 60, -60 - 8 * i, 74), (s * 57, -56 - 8 * i, 30), (s * 50, -48 - 8 * i, -8 + 4 * i)], (s * 34, -70, 60), 3.0, 2.4 if i % 2 else -2.2)
        c.tube([(56, -78, -4), (30, -86, -22), (0, -88, -26), (-30, -86, -22), (-56, -78, -4)], [5, 8, 8, 8, 5], w=(0, 0, 1), asp=1.8, k=3, cut=(1.6, .12, 0, 0))
        c.tube([(0, 46, 34), (6, 10, 72), (2, -30, 110), (4, -66, 142), (2, -86, 150)], [5, 8, 8, 8, 9], w=(1, 0, 0), asp=1.7, k=2.4, cut=(1.6, 0, 3, 0))                              # 두 다리 사이로 늘어진 띠
        c.tube([(0, 48, 33), (30, 48, 18), (46, 46, -6), (30, 46, -34), (0, 46, -42), (-30, 46, -34), (-46, 46, -6), (-30, 48, 18), (0, 48, 33)], 5.2, w=(0, 1, 0), asp=1.7, k=1.4, cut=(1.0, 0, 2, 0)); c.ball((0, 46, 37), (9, 8, 6), k=1)     # 허리띠와 매듭
        for s in (1, -1): c.tube([(0, 46, 36), (s * 12, 56, 38), (s * 20, 44, 34), (s * 8, 42, 38)], [2.4, 3.6, 3.4, 2.2], k=.8)
    with c.at(hp + (4, 46, 2), up):                                          # 윗몸: 벗은 가슴, 잘록한 허리
        c.tube([(0, 0, 0), (0, 26, 5), (0, 66, 4), (0, 102, 0), (0, 126, -5)], [33, 29.5, 34, 37, 24], w=(1, 0, 0), asp=[1.22, 1.14, 1.32, 1.42, 1.5], k=6); c.ball((0, 14, 26), (20, 17, 12), k=9)
        for s in (1, -1): c.ball((s * 23, 86, 28), (22, 17, 13), k=7); c.cone((s * 12, 133, -2), (s * 60, 122, -6), 13, 15, k=9)
        ridge(c, [(0, 112, 40), (0, 80, 42), (0, 44, 40), (0, 24, 42)], 2.2, k=3, op=SUB); c.ball((0, 14, 39), (2.4, 3.6, 4), k=1.2, op=SUB)
        for s in (1, -1): ridge(c, [(s * 4, 74, 40), (s * 22, 68, 42), (s * 40, 76, 28)], 2.0, k=3, op=SUB); ridge(c, [(s * 6, 30, 40), (s * 24, 32, 34), (s * 38, 40, 10)], 1.4, k=3, op=SUB)
        c.cone((0, 126, -4), (0, 160, 3), 16.5, 14.5, k=7)
        nk = np.array([(np.sin(a) * (46 - 8 * np.cos(a)), 128 - 34 * max(0, np.cos(a)) ** .8, 4 + 42 * np.cos(a)) for a in np.linspace(-1.6, 1.6, 15)]); mark(c, nk, (0, 110, 0), 3.0, 'beads'); mark(c, nk + (0, 7, 0), (0, 110, 0), 1.8, 1.6); mark(c, nk - (0, 7, -1), (0, 110, 0), 1.6, 1.5)
        for i in (4, 6): mark(c, [nk[i] - (0, 9, -2), nk[i] - (0, 14, -2), nk[i] - (0, 20, -2)], (0, 100, 0), 2.6, 'beads')     # 목걸이와 드리개
        W = V(0, 116, 164) if v == 0 else V(0, 100, 166)                      # 향로를 든 자리
        for s in (1, -1):
            S = V(s * 64, 121, -6); near = s < 0; E = V(s * (76 if near else 66), 46 if v == 0 else 38, 34 if near else 28); H = W + (s * 15, -20 if near else -8, -30 if near else -26); c.ball(S, 18.5, k=9); c.tube([S, lerp(S, E, .5) + (s * 3, 0, 0), E], [17.5, 15.5, 12.4], k=7); c.tube([E, lerp(E, H, .4) + (0, -2, 0), H], [12.6, 12, 7.6], k=5); fingers(c, H, W - H + (0, 4, 14), (0, 1, -.2), .92, 1.1 if near else .8)
            for a, r, w in ((.48, 17.5, 3.2),): p = lerp(S, E, a) + (s * 3, 0, 0); d = unit(E - S); x = unit(np.cross(d, (0, 0, 1))); y = np.cross(d, x); c.tube([p + (x * np.cos(b) + y * np.sin(b)) * r for b in np.linspace(0, 2 * pi, 17)], w, w=d, asp=1.5, k=.6); c.ball(p + unit(V(s * .5, 0, 1)) * (r + 2), 5.4, k=.6)          # 팔찌
            p = lerp(E, H, .86); d = unit(H - E); x = unit(np.cross(d, (0, 0, 1))); y = np.cross(d, x); c.tube([p + (x * np.cos(b) + y * np.sin(b)) * 9.4 for b in np.linspace(0, 2 * pi, 13)], 2.4, k=.5)
        with c.at(W, rot((1, 0, 0), -4)):                                    # 손향로: 연꽃 받침, 잔, 연기 오르는 뚜껑. 자루가 몸 쪽으로 온다
            c.tube([(0, -26, -6), (0, -14, 0), (0, -4, 4)], [4.4, 4, 7], k=1.6); c.tube([(0, -26, -6), (0, -29, -30), (0, -27, -56)], [4.4, 3.8, 4.4], k=1.4); c.ball((0, -29, -6), (21, 5.5, 21), k=1.4); c.ball((0, 12, 4), (23, 18, 23), k=2); c.box((0, 40, 4), (40, 18, 40), k=1, op=SUB)
            for i in range(9): a = 2 * pi * i / 9; d = V(np.sin(a), 0, np.cos(a)); c.tube([(0, -2, 4) + d * 8, (0, 7, 4) + d * 23, (0, 20, 4) + d * 25.5, (0, 28, 4) + d * 26], [3, 7.5, 6.8, 1.6], w=np.cross(d, (0, 1, 0)), asp=1.35, k=.8)
            c.ball((0, 24, 4), (17, 12, 17), k=1); c.ball((0, 38, 4), 6, k=1.4)
        c.cup = c.pt(W)[:2]; c.hd = c.pt(V(0, 172, 6))[:2]                                         # 머리가 놓일 자리
    c.noise(.5, .05, 3 + v); return c
def depth(c, h=1.7, res=.6, lo=(-215, -8, -150), hi=(175, 450, 190)):         # 앞(+z)에서 본 깊이 그림
    P, N, T = c.mesh(h, lo=lo, hi=hi); w, H = int((hi[0] - lo[0]) / res), int((hi[1] - lo[1]) / res); q = np.column_stack([(P[:, 0] - lo[0]) / res, (P[:, 1] - lo[1]) / res, P[:, 2]]); i, b, z = raster(q, T, w, H); return z, lo[0], lo[1], len(T)
def flat(z, res, top=30., cut=-46.):                                         # 깊이를 얕게 누른다. 큰 덩어리는 많이, 옷주름과 이목구비는 덜 눌러 살린다
    m = z > cut; f = np.where(m, z - cut, 0).astype(f32); w = m.astype(f32); f = np.where(m, box(f, 2) / np.maximum(box(w, 2), .05), 0).astype(f32); q = int(9 / res); W = np.maximum(box(w, q), 1e-3); B = box(f, q) / W; q2 = int(2.6 / res); B2 = box(f, q2) / np.maximum(box(w, q2), 1e-3); mx = np.percentile(f[m], 99.5); g = top * (np.clip(B / mx, 0, 1.1)) ** .72 + np.clip(f - B, -22, 22) * .22 + np.clip(f - B2, -4, 4) * .24; return np.where(m, np.maximum(g, 5.), 0), m
def ribbon(B, P, w=6., H=6.5, n=2, curl=0, over=.25, lift=0.):               # 천의 한 자락
    P = spline(np.array(P, float), 14); t = np.linspace(0, 1, len(P)); return B.stroke(P, lambda k: w * np.interp(k, [0, .06, .3, .7, .92, 1], [.7, .95, 1.05, 1, .8, .12]) * (1 + .16 * np.sin(k * 17 + P[0, 0])), H, n=n, dep=1.5, over=over, lift=lift, flat=.45, notch=1.6)
def string(B, P, r=4.2, H=6.): P = spline(np.array(P, float), 14); al = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; B.stroke(P, lambda t: 1.5 + 0 * t, 3.2, over=.2); [B.dome((np.interp(q, al, P[:, 0]), np.interp(q, al, P[:, 1])), r * (1.5 if i % 5 == 4 else 1), H, hole=.35 if i % 5 == 4 else 0, over=.1) for i, q in enumerate(np.arange(10, al[-1], r * 3.1))]
def puff(B, p, ang, R, hand=1, H=8., seed=0):                                # 꽃구름 한 송이: 한쪽으로 쏠린 물결 잎이 겹치고 밑이 소용돌이로 말린다
    r = np.random.default_rng(seed); n = 5 + seed % 3
    with B.at(p, ang, 1, hand < 0):
        for i in range(n): q = i / (n - 1); a = lerp(-150, 118, q) + r.normal(0, 5); l = R * lerp(.66, 1.22, np.sin(pi * (q * .8 + .12)) ** 1.2); B.petal((0, 0), a, l, l * .40, H * (.72 + .12 * q), lobes=3 + i % 2, cup=.28, tip=.13, over=.04, vein=0, notch=1.4); c = np.radians(a); d = V(np.cos(c), np.sin(c)); B.stroke([d * l * .45, d * l * .68 + V(-d[1], d[0]) * l * .05, d * l * .86 + V(-d[1], d[0]) * l * .16], lambda k: R * .035 * (1.3 - k), -H * .16, over=1., notch=0)
        for a, l in ((-62, .66), (20, .74)): B.petal((0, 0), a, R * l, R * l * .44, H * .94, lobes=3, cup=.35, tip=.13, over=.05, vein=0, notch=1.4)
        t = np.linspace(0, 1, 26); b = lerp(-2.6, 4.2, t); rr = R * .40 * (1 - .74 * t ** .8); o = V(-R * .14, R * .04); B.dome(o, R * .42, H * .98, over=.05, notch=1.4, e=.8); B.stroke(o + np.stack([rr * np.cos(b), rr * np.sin(b)], 1), lambda k: R * .060 * np.interp(k, [0, .2, .8, 1], [.4, 1, .9, 1.3]), -H * .24, over=1., notch=0)
def scrolls(B, v):                                                           # 양옆과 아래로 뻗은 꽃구름 덩굴
    r = np.random.default_rng(3 + v)
    LV = [(0, 62), (-104, 30), (-206, 60), (-262, 150), (-240, 262), (-268, 372), (-300, 480), (-262, 590), (-226, 690), (-206, 790), (-176, 880)]; RV = [(0, 62), (92, 28), (190, 44), (250, 120), (246, 226), (290, 318), (292, 420), (258, 512), (276, 604), (300, 690)]
    if v: LV = [(0, 62), (-84, 32), (-190, 40), (-276, 110), (-284, 230), (-246, 340), (-262, 452), (-304, 560), (-284, 670), (-242, 770), (-226, 858)]; RV = [(0, 62), (100, 34), (200, 34), (272, 100), (288, 204), (250, 300), (252, 402), (290, 496), (288, 590), (262, 680)]
    for q, P in enumerate((LV, RV)):
        X = spline(np.array(P, float), 12); al = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]; L = al[-1]; g = 1; at = lambda s: V(np.interp(s, al, X[:, 0]), np.interp(s, al, X[:, 1])); s = 76.; k = 0
        while s < L - 16:
            f = s / L; p = at(s); d = unit(at(s + 3) - at(s - 3)); a = np.degrees(np.arctan2(d[1], d[0])); R = lerp(43, 22, f ** .8) * (.92 + .22 * r.random()); n = V(-d[1], d[0]) * g; c = p + n * R * .92 + d * R * .5; bad = (abs(c[0]) < 178 and 160 < c[1]) or c[1] < 30 or abs(c[0]) > 322; kind = (0, 1, 0, 2, 1)[k % 5]
            if bad: acan(B, p, a + g * 30, R * 1.0, g, 6.4, 3, bend=.4, fat=1.05)
            elif kind == 1: acan(B, p, a + g * 40, R * 2.0, g if k % 3 else -g, 7.2, 5, bend=.55, fat=1.0)
            else:
                acan(B, p, a + g * 26, R * 1.15, -g, 6.2, 3, bend=.7, fat=.9); puff(B, c, a + g * (50 + 40 * r.random()), R * .86, g, 8.4 - 2 * f, k)
                if kind == 2: puff(B, c + n * R * .62 + d * R * .72, a + g * 20, R * .52, -g, 7, k + 3)
            s += R * (1.12 if kind != 1 else 1.02); g = -g; k += 1
        w = 6.4; B.stroke(X, lambda t: w * np.interp(t, [0, .06, .5, 1], [.9, 1.05, .75, .30]), 7.4, n=2, dep=1.2, over=.15, flat=.45, notch=1.4); puff(B, X[-1], np.degrees(np.arctan2(*(X[-1] - X[-6])[::-1])), 17, 1, 6); 
    acan(B, (-14, 66), 158, 96, 1, 7, 5, bend=.7); acan(B, (14, 66), 22, 96, -1, 7, 5, bend=.7); puff(B, (0, 50), -90, 46, 1, 9) 
def scarves(B, v, o):                                                        # 머리 둘레를 돌아 하늘로 솟는 천의와 구슬줄. o: 몸의 자리
    T = V(276, 1140) if v == 0 else V(252, 1146); r = np.random.default_rng(7 + v); x, y = o
    S = [((-96, 150), (-150, 260), (-128, 380), (-30, 500), (60, 610), 1.00, 0), ((-70, 210), (-116, 300), (-98, 400), (-4, 516), (92, 630), .94, 0), ((-46, 250), (-84, 330), (-62, 420), (28, 540), (110, 620), .86, 0), ((-20, 300), (-40, 380), (-10, 450), (62, 552), (136, 646), .97, 0), ((30, 260), (30, 390), (54, 470), (104, 566), (160, 660), .90, 0), ((0, 196), (112, 268), (118, 430), (138, 540), (190, 664), .98, 0), ((0, 186), (142, 226), (164, 410), (176, 520), (216, 650), .84, 0)]
    for i, (a, b, c, d, e, L, _) in enumerate(S):
        f = (i - 3) / 3; up = V(x + e[0], y + e[1] - 40); tip = lerp(up, T + V(f * 34, -abs(f) * 40 - 20 * (i % 2)), L); side = V(-(tip - up)[1], (tip - up)[0]); side = side / np.linalg.norm(side); m = [lerp(up, tip, q) + side * 9 * np.sin(q * 8.4 + i * 1.7) * (1 - .4 * q) for q in (.25, .5, .75, 1)]
        ribbon(B, [V(x, y) + V(k) * (1, 1) for k in (a, b, c)] + [V(x + d[0], y + d[1] - 30), up] + m, 8.2 - .5 * (i % 3), 7.0, 2 + i % 2)
        if i in (0, 2, 4, 6): q = m[1]; d2 = unit(m[2] - m[1]); g = 1 if i < 3 else -1; n2 = V(-d2[1], d2[0]) * g; ribbon(B, [q - d2 * 20, q + d2 * 26 + n2 * 10, q + d2 * 58 + n2 * 15, q + d2 * 92 + n2 * 28], 5.6, 6, 2)      # 갈라져 나부끼는 끝
    t = np.linspace(-.35, 2 * pi + .1, 34); q = np.stack([x + 34 + 80 * np.cos(t) - 14 * np.sin(t), y + 368 + 124 * np.sin(t)], 1); B.stroke(q, lambda t: 6.6 + 0 * t, 7.6, n=3, dep=1.4, over=.25, notch=1.6, flat=.45)
    string(B, [(x - 118, y + 190), (x - 142, y + 320), (x - 92, y + 440), (x + 6, y + 560), *[lerp(V(x + 60, y + 640), T - (60, 70), q) + (6 * np.sin(q * 9), 0) for q in (.2, .5, .8, 1)]], 4.6, 6.4); string(B, [(x + 6, y + 180), (x + 96, y + 190), (x + 148, y + 262), (x + 158, y + 400), (x + 168, y + 540), *[lerp(V(x + 214, y + 640), T + (26, -120), q) + (6 * np.sin(q * 8 + 1), 0) for q in (.2, .6, 1)]], 4.2, 6)
def seat(B, o):                                                              # 꽃방석: 겹겹이 물결치는 연잎과 술이 달린 깔개
    x, y = o; E = lambda a, rx, ry, cy=0: V(x + rx * np.cos(a), y + cy + ry * np.sin(a)); A = np.linspace(-.12, pi + .12, 11)
    for i, a in enumerate(-np.r_[A[:5], A[6:][::-1], A[5]]): p = E(a, 118, 26, 0); q = E(a, 196, 82, 4); puff(B, lerp(p, q, .72), np.degrees(np.arctan2(*(q - p)[::-1])), 34, 1 if i % 2 else -1, 9, i) if False else None; d = np.degrees(np.arctan2(*(q - p)[::-1])); B.petal(p, d, np.linalg.norm(q - p) * 1.05, 34, 10, lobes=3, cup=.45, tip=.13, over=.05, vein=0, notch=1.6); B.petal(lerp(p, q, .36), d, np.linalg.norm(q - p) * .5, 17, 4, lobes=3, cup=.5, tip=.13, over=.85, vein=.4)
    for i, a in enumerate(-np.linspace(.12, pi - .12, 10)): p = E(a, 100, 14, 6); q = E(a, 158, 52, 6); d = np.degrees(np.arctan2(*(q - p)[::-1])); B.petal(p, d, np.linalg.norm(q - p) * 1.1, 27, 10, lobes=3, cup=.4, tip=.13, over=.12, vein=0, notch=1.6); B.dome(lerp(p, q, .8), 5, 3, over=.9)
    t = np.linspace(0, 2 * pi, 70); B.stroke(np.stack([x + 74 * np.cos(t), y + 4 + 14 * np.sin(t)], 1), lambda q: 18 + 0 * q, 9, over=.1, flat=.8, r=3); al = np.linspace(-pi, 0, 74); B.stroke(np.stack([x + 116 * np.cos(al), y + 4 + 27 * np.sin(al)], 1), lambda q: 9 + 0 * q, 11, over=.15, flat=.6, notch=1.6)
    for a in np.linspace(-pi + .05, -.05, 58): B.stroke([E(a, 109, 21, 4), E(a, 124, 34, 4)], lambda t: 1.25 + 0 * t, -2.4, over=1., notch=0)
def carve(B, o, k):                                                          # 표시해 둔 선 가운데 앞에서 보이는 만큼을 새긴다. 단면은 부드러운 골이나 마루
    P, c, w, H = k; P = spline(P, 4); m = P[:, 2] > c[2] + 2
    if m.sum() < 5: return
    i = np.flatnonzero(m); P = P[i[0]:i[-1] + 1][:, :2] + o; I = (P - (B.x0, B.y0)) / B.s; ok = B.F[I[:, 1].astype(int).clip(0, B.h - 1), I[:, 0].astype(int).clip(0, B.w - 1)] > 6; P = P[ok]
    if len(P) < 5: return
    if H == 'beads':
        al = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; [B.dome((np.interp(q, al, P[:, 0]), np.interp(q, al, P[:, 1])), w, w * .62, over=1., notch=1.) for q in np.arange(w, al[-1], w * 2.25)]; return
    for Q, x0, y0 in B.rng(P.min(0), P.max(0), 3 * w): g = lines([P], x0, y0, B.s, Q[1].stop - Q[1].start, Q[0].stop - Q[0].start); L = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); t = g['arc'] / L; G = B.F[Q]; f = H * np.exp(-(g['d'] / w) ** 2) * np.maximum(0, np.sin(np.clip(t, 0, 1) * pi)) ** .7 * ss(5, 8, G); B.F[Q] = G + f.astype(f32)
def bevel(F, s, k=4., n=6, up=False):                                                # 벼랑을 비스듬히 깎는다. 가파른 자리의 그물이 톱니처럼 서지 않게 한다
    for _ in range(n):
        for d, (a, b) in ((1., (1, 0)), (1., (0, 1)), (2 ** .5, (1, 1)), (2 ** .5, (1, -1))):
            for g in (1, -1): S = np.roll(np.roll(F, a * g, 0), b * g, 1); F = np.maximum(F, S - k * s * d) if up else np.minimum(F, S + k * s * d)
    return F
def gongyang(v=0, res=.6, h=1.7):
    B = Board(-372, 0, 372, 1165, res); o = V(-16, 226) if v == 0 else V(-6, 226); scrolls(B, v); scarves(B, v, o); seat(B, o); c = body(v); z, x0, y0, n = depth(c, h, res); H, m = flat(z, res); j, i = int(round((o[1] + y0) / res)), int(round((o[0] + x0 + 372) / res)); Q = (slice(j, j + H.shape[0]), slice(i, i + H.shape[1])); G = B.F[Q]; soft = box(m.astype(f32), int(2.4 / res)); near = np.clip(soft * 2, 0, 1) * (~m); U = box(G, int(7 / res)); B.F[Q] = np.where(m, np.maximum(H + .30 * U, 3), G * (1 - .75 * near) - .8 * near * (G <= 0)); B.body = (n, o); [carve(B, o, k) for k in c.marks]; visage(B, o + c.hd, v); F = np.maximum(B.F, -1.2); X, Y = np.meshgrid(B.x0 + np.arange(B.w) * res, B.y0 + np.arange(B.h) * res); w = ss(62, 48, np.hypot(X - o[0] - c.cup[0], Y - o[1] - c.cup[1] + 4)).astype(f32); B.F = box(lerp(bevel(F, res), bevel(F, res, 5., 8, True), w), 1).astype(f32); return B      # 향로는 꽃잎이 깎이지 않게 둘레를 메운다
if __name__ == '__main__':
    import sys, time
    from PIL import Image
    o = sys.argv[1]
    for v in map(int, sys.argv[2:]): t = time.time(); B = gongyang(v, .6, 2.2); print(v, B.F.shape, B.body, B.F.max(), round(time.time() - t, 1)); show(B.F, B.s, f'{o}/f{v}.jpg', 1100); I = Image.fromarray(shade(B.F, B.s)); W, H = I.size; k = 1 / B.s; x, y = B.body[1]; I.crop((int((x - 190 + 372) * k), H - int((y + 430) * k), int((x + 190 + 372) * k), H - int((y - 70) * k))).resize((1216, 1600), Image.LANCZOS).save(f'{o}/f{v}b.jpg', quality=92)
