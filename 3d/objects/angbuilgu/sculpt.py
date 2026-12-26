"""용 모양 다리와 거북 발을 수식으로 빚어 web/src/parts.bin.gz에 담는다. bpy(면 줄이기), numpy, Pillow가 필요하다.  python sculpt.py [미리보기.png]
다리는 납작한 판을 용의 옆모습으로 오려 낸 꼴이고 두 옆면에 무늬가 도드라진다. 좌표: x 바깥쪽, y 위(윗면이 0), z 두께. 높이를 1로 맞춘다."""
import bpy, gzip, json, math, os, struct, sys
import numpy as np
from PIL import Image, ImageDraw
OUT = os.path.dirname(os.path.abspath(__file__)); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def spline(P, n=12, close=False):
    P = np.array(P, float); Q = np.vstack([P[-1], P, P[:2]]) if close else np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]; o += [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for t in np.linspace(0, 1, n, endpoint=False)]
    return np.array(o if close else o + [P[-1]])
def seg_dist(X, Y, L, R=None):                                          # 꺾은선까지의 거리와 그 자리의 굵기
    b = np.full(X.shape, 1e9); w = np.zeros(X.shape)
    for k in range(len(L) - 1):
        (ax, ay), (bx, by) = L[k][:2], L[k + 1][:2]; u, v = bx - ax, by - ay; t = np.clip(((X - ax) * u + (Y - ay) * v) / (u * u + v * v + 1e-12), 0, 1); d = np.hypot(X - ax - u * t, Y - ay - v * t); m = d < b; b = np.where(m, d, b)
        if R is not None: w = np.where(m, R[k] + (R[k + 1] - R[k]) * t, w)
    return (b, w) if R is not None else b
def inside(X, Y, L): c = np.zeros(X.shape, bool); n = len(L); [c.__ixor__(((L[i][1] > Y) != (L[i - 1][1] > Y)) & (X < (L[i - 1][0] - L[i][0]) * (Y - L[i][1]) / (L[i - 1][1] - L[i][1] + 1e-12) + L[i][0])) for i in range(n)]; return c
def blur(F, r):
    for ax in range(F.ndim):
        for _ in range(3): k = 2 * r + 1; P = np.pad(F, [(r + 1, r) if a == ax else (0, 0) for a in range(F.ndim)], 'edge'); C = np.cumsum(P, ax, dtype='f8'); F = ((np.take(C, range(k, C.shape[ax]), ax) - np.take(C, range(0, C.shape[ax] - k), ax)) / k).astype('f4')
    return F
def nets(F, o, h):                                                      # 표면 그물: F < 0이 속
    s = F < 0; n = np.array(F.shape) - 1; c = sum(s[i:n[0] + i, j:n[1] + j, k:n[2] + k].astype('i1') for i in (0, 1) for j in (0, 1) for k in (0, 1)); act = (c > 0) & (c < 8); ids = np.full(act.shape, -1, 'i4'); I = np.argwhere(act); ids[act] = np.arange(len(I)); S = np.zeros((len(I), 3)); W = np.zeros(len(I)); C = [np.array(q) for q in np.ndindex(2, 2, 2)]
    for a in range(8):
        for b in range(a + 1, 8):
            if abs(C[a] - C[b]).sum() != 1: continue
            fa, fb = F[tuple((I + C[a]).T)], F[tuple((I + C[b]).T)]; m = (fa < 0) != (fb < 0); t = np.where(m, fa / np.where(fa == fb, 1, fa - fb), 0); S += np.where(m[:, None], C[a] + (C[b] - C[a]) * t[:, None], 0); W += m
    V = o + (I + S / W[:, None]) * h; Q = []
    for ax in range(3):
        u, v = [(1, 2), (2, 0), (0, 1)][ax]; E = np.argwhere(np.take(s, range(0, s.shape[ax] - 1), ax) != np.take(s, range(1, s.shape[ax]), ax)); E = E[(E[:, u] > 0) & (E[:, v] > 0) & (E[:, u] < s.shape[u] - 1) & (E[:, v] < s.shape[v] - 1)]; d = [np.zeros(3, int) for _ in range(4)]; d[1][u] = d[2][u] = -1; d[2][v] = d[3][v] = -1; q = np.stack([ids[tuple((E + x).T)] for x in d], 1); f = s[tuple(E.T)]; Q.append(np.where(f[:, None], q, q[:, ::-1]))
    return V, np.concatenate(Q)
def finish(name, F, o, h, tris):                                        # 그물을 만들고, 닳은 정도와 가려짐을 재고, 면을 줄인다
    V, Q = nets(F, o, h); m = bpy.data.meshes.new(name); m.from_pydata(V.tolist(), [], Q.tolist()); ob = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; k = ob.modifiers.new('d', 'DECIMATE'); k.ratio = min(1, tris / (2 * len(Q))); bpy.ops.object.modifier_apply(modifier='d'); m = ob.data; m.calc_loop_triangles(); T = np.empty(len(m.loop_triangles) * 3, 'i4'); m.loop_triangles.foreach_get('vertices', T); v = np.empty(len(m.vertices) * 3, 'f4'); m.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    # 법선은 원래 함수의 기울기에서 얻는다
    B = blur(F, 1); g = np.stack(np.gradient(B), -1); sm = lambda A, p: (lambda q: (lambda i, f: sum(A[tuple((i + np.array(c)).T)] * np.prod(np.where(np.array(c), f, 1 - f), 1).reshape(-1, *[1] * (A.ndim - 3)) for c in np.ndindex(2, 2, 2)))(q.astype(int), q - q.astype(int)))(np.clip((p - o) / h, 0, np.array(F.shape) - 1.001))
    n = sm(g, v); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; occ = (F < 0).astype('f4'); c1 = sm(blur(occ, 2), v + n * h * .3); a = sm(blur(occ, 9), v + n * h * 5); cav = np.clip((.46 - c1) * 5.5, -1, 1); ao = np.clip(1.05 - a * 1.9, .1, 1); print(name, 'grid', F.shape, 'verts', len(v), 'tris', len(T) // 3, 'cav', cav.min().round(2), cav.max().round(2)); return v, n, cav, ao, T.reshape(-1, 3)

# ── 다리. 자리는 위에서 아래로 0~1115로 그린 옆모습(오른쪽이 바깥)
K = 1115; SIL = [(92, 0), (150, -3), (205, 2), (252, 18), (286, 50), (300, 92), (312, 112), (326, 104), (347, 108), (356, 130), (350, 156), (326, 172), (301, 168), (304, 196), (314, 224), (330, 254), (318, 266), (292, 260), (304, 274), (326, 298), (336, 340), (335, 386), (320, 432), (302, 456), (298, 490), (275, 520), (246, 528), (238, 556), (222, 600), (211, 640), (212, 662), (228, 658), (252, 672), (264, 698), (252, 726), (234, 734), (236, 750), (224, 770), (198, 780), (178, 776), (172, 815), (168, 895), (166, 975), (182, 984), (214, 980), (242, 1004), (248, 1040), (236, 1070), (216, 1082), (229, 1092), (229, 1115), (118, 1115), (86, 1098), (70, 1056), (62, 975), (60, 895), (45, 875), (36, 835), (20, 775), (15, 715), (20, 635), (36, 565), (52, 527), (76, 505), (96, 476), (120, 455), (111, 426), (115, 386), (96, 356), (92, 322), (110, 306), (145, 310), (156, 286), (159, 236), (150, 210), (112, 204), (90, 180), (101, 164), (125, 156), (112, 126), (82, 120), (66, 104), (80, 70), (78, 28)]
def spiral(x, y, r, a0, turns, s=1, n=26): return [(x + r * (1 - .82 * t) * math.cos(a0 + s * turns * 2 * math.pi * t), y + r * (1 - .82 * t) * math.sin(a0 + s * turns * 2 * math.pi * t)) for t in np.linspace(0, 1, n)]
RIDGE = [(spline([(118, 48), (150, 22), (205, 24), (240, 48), (262, 84), (285, 122), (318, 142), (336, 132)]), 9, 7), (spline([(116, 92), (152, 104), (168, 138), (150, 160)]), 7, 6), (spline([(168, 156), (190, 128), (186, 96), (205, 84)]), 6, 5), (spiral(268, 214, 19, 1.2, 1.2), 7, 7), (spline([(284, 300), (300, 316), (305, 356), (300, 398), (284, 420), (264, 424)]), 8, 8), (spiral(178, 420, 30, -1.6, 1.3), 8, 8), (spiral(258, 482, 36, 2.8, 1.35, -1), 9, 9), (spline([(152, 600), (120, 606), (102, 630), (92, 680), (88, 740), (92, 782), (112, 792), (126, 778)]), 9, 9), (spiral(206, 752, 24, 0, 1.25), 8, 8), (spiral(100, 852, 24, .6, 1.25), 7, 7), (spiral(205, 1032, 36, 2.4, 1.4), 9, 9), (spiral(236, 696, 20, 1.6, 1.2), 7, 7), (spline([(140, 262), (180, 258), (222, 262), (246, 246)]), 5, 5), (spline([(136, 468), (176, 478), (216, 520)]), 6, 6)]
DISC = [(205, 206, 13), (240, 360, 18), (284, 362, 13), (132, 700, 17), (170, 330, 11)]; GROOVE = [spline([(112, 176), (136, 182), (160, 196)]), spline([(74, 545), (104, 520), (150, 500)]), spline([(76, 940), (112, 952), (160, 946)]), spline([(74, 965), (112, 977), (164, 971)])]
h = 2.6; X, Y = np.meshgrid(np.arange(-8, 372, h), np.arange(-14, 1126, h), indexing='ij'); L = spline(SIL, 6, True); e = seg_dist(X, Y, np.vstack([L, L[:1]])); e = np.where(inside(X, Y, L), e, -e); R = np.zeros(X.shape)
rim = ss(3, 10, e) * ss(26, 15, e); R += rim * 5
for l, w, a in RIDGE: R = np.maximum(R, a * np.sqrt(np.clip(1 - (seg_dist(X, Y, np.array(l)) / w) ** 2, 0, 1)))
for x, y, r in DISC: d = np.hypot(X - x, Y - y); R = np.maximum(R, 8 * ss(r, r - 5, d) - 3 * ss(r * .45, r * .2, d))
EYE = np.hypot((X - 178) / 1.55, Y - 62 + (X - 178) * .12); R = np.maximum(R, 8 * ss(17, 13, EYE) * ss(8, 11, EYE)); R = np.maximum(R, 9 * np.sqrt(np.clip(1 - (EYE / 8) ** 2, 0, 1)))
for l in GROOVE: R -= 5 * ss(5, 1, seg_dist(X, Y, np.array(l)))
rng = np.random.default_rng(3); no = blur(rng.standard_normal(X.shape).astype('f4'), 1); R += no / no.std() * .35                    # 주물의 거친 결
r = 13; rd = np.where(e < r, r - np.sqrt(np.clip(r * r - (r - np.clip(e, 0, r)) ** 2, 0, None)), 0); H = 58 - rd + R; H = blur(H.astype('f4'), 1); z = np.arange(-78, 79, h); F = np.maximum(np.abs(z)[None, None] - H[..., None], -e[..., None]).astype('f4')
leg = finish('Leg', F, np.array([X[0, 0], Y[0, 0], z[0]]), h, 34000); v = leg[0] / K; v[:, 0] -= 150 / K; v[:, 1] *= -1; n = leg[1] * [1, -1, 1]; leg = (v, n, leg[2], leg[3], leg[4][:, ::-1])
# ── 거북 발: 받침 끝을 등에 진 거북. x 앞(바깥), y 위(0이 윗면), 단위는 높이의 1/100
h = 1.7; G = [np.arange(-92, 108, h), np.arange(-104, 6, h), np.arange(-78, 79, h)]; X, Y, Z = np.meshgrid(*G, indexing='ij'); sd = lambda x, y, z, a, b, c, X=X, Y=Y, Z=Z: (np.sqrt(((X - x) / a) ** 2 + ((Y - y) / b) ** 2 + ((Z - z) / c) ** 2) - 1) * min(a, b, c)
def su(a, b, k): t = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * t - k * t * (1 - t)
A = np.abs(Z); F = np.maximum(sd(-8, -34, 0, 76, 62, 64), Y + 2); F = su(F, np.maximum(sd(-8, -14, 0, 78, 20, 68), Y), 5); F = su(F, sd(68, -58, 0, 30, 25, 27), 12); F = su(F, sd(86, -64, 0, 16, 15, 20), 9)          # 등, 둘레 턱, 목과 머리
for x, zz, a in ((46, 48, .5), (-52, 46, -.6)): c, s = math.cos(a), math.sin(a); u, w = (X - x) * c + (A - zz) * s, -(X - x) * s + (A - zz) * c; F = su(F, (np.sqrt((u / 27) ** 2 + ((Y + 86) / 17) ** 2 + (w / 17) ** 2) - 1) * 17, 9)
F = np.maximum(F, -(Y + 100)); F = np.maximum(F, -sd(98, -70, 0, 22, 2.2, 30)); F = su(F, sd(80, -50, 0, 6, 6, 60) + 99 * (np.abs(A - 17) > 7), 2); eye = np.sqrt((X - 83) ** 2 + (Y + 53) ** 2 + (A - 18) ** 2) - 5.5; F = np.minimum(F, eye)
th = np.arctan2(Z / 64, (X + 8) / 76); body = ss(2, 14, np.sqrt((X - 78) ** 2 + (Y + 60) ** 2 + Z ** 2) - 30); wave = np.sin(th * 9 + Y * .02) * 5; lay = np.sin((Y + wave) * .46); F = F - 1.5 * lay * body * ss(-22, -30, Y) * ss(-84, -76, Y); lip = np.sin(th * 22); F = F - .9 * lip * ss(-26, -20, Y) * ss(-4, -9, Y) * body            # 옆구리의 물결, 등딱지 둘레의 마디
no = blur(rng.standard_normal(X.shape).astype('f4'), 1); F = (F + no / no.std() * .30).astype('f4'); foot = finish('Foot', F, np.array([g[0] for g in G]), h, 16000); foot = (foot[0] / 100, *foot[1:])

D, B = {}, b''
def put(k, a, t):
    global B
    a = np.asarray(a).astype({'i2': '<i2', 'i1': 'i1', 'u2': '<u2'}[t]); B += b'\0' * (-len(B) % 4); D[k] = [t, len(B), int(a.size)]; B += a.tobytes()
for nm, (v, n, cav, ao, T) in (('leg', leg), ('foot', foot)):
    order = np.unique(T.ravel(), return_index=True)[1]; rk = np.empty(len(v), int); u = T.ravel()[np.sort(order)]; rk[u] = np.arange(len(u)); v, n, cav, ao, T = v[u], n[u], cav[u], ao[u], rk[T]; s = float(np.abs(v).max()); D[nm + '_s'] = s; put(nm + '_v', np.round(v / s * 32767), 'i2'); put(nm + '_n', np.round(n * 127), 'i1'); put(nm + '_c', np.round(np.stack([cav, ao], 1) * 127), 'i1'); put(nm + '_i', T, 'u2')
j = json.dumps(D).encode(); j += b' ' * (-len(j) % 4); open(OUT + '/web/src/parts.bin.gz', 'wb').write(gzip.compress(struct.pack('<I', len(j)) + j + B, 9, mtime=0)); print(os.path.getsize(OUT + '/web/src/parts.bin.gz'), {k: D[k] for k in D if k.endswith(('_i', '_s'))})
