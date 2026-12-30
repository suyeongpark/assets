"""동대문디자인플라자(DDP) 모델을 만든다.   python ddp.py [--fast]
외피의 모양과 패널 나눔은 shape.py, 배움터의 안(둘레길, 조형 계단, 로비)은 inside.py, 둘레의 자료는 data.json(make_data.py).
결과: ddp.glb, ddp.usdz, ddp.blend, web/src/site.json(땅과 문의 자리), web/src/nav.bin(실내에서 걸을 수 있는 자리)
x 동쪽, y 북쪽, z 위, 1 단위 = 1m. z 0은 장충단로 쪽 보도, 어울림광장은 -8m."""
import base64, json, math, os, random, sys
import numpy as np, bpy
HERE = os.path.dirname(os.path.abspath(__file__)); sys.dont_write_bytecode = True; sys.path.insert(0, HERE)
import shape as S, inside as I
from inside import fill
from shape import g1, ss, sdf, smooth_ring, resample, lerp, DATA, B2
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
FAST = '--fast' in sys.argv; R = random.Random(7); say = lambda *a: print(*a, flush=True); A = np.array

# ── 재질별로 모으는 그릇
MAT = {  # 색, 거칠기, 금속
    'Skin': ((.62, .635, .65), .34, .9), 'SkinRim': ((.58, .595, .61), .36, .88), 'Grass': ((.115, .20, .045), .95, 0), 'Lawn': ((.16, .28, .06), .95, 0), 'Concrete': ((.43, .41, .385), .82, 0), 'Paving': ((.47, .465, .455), .85, 0), 'Plaza': ((.52, .515, .50), .8, 0), 'Stone': ((.55, .51, .44), .92, 0),
    'StoneFloor': ((.47, .43, .37), .95, 0), 'Soil': ((.27, .225, .165), 1, 0), 'Glass': ((.05, .07, .08), .08, .4), 'Steel': ((.42, .43, .44), .45, .7), 'White': ((.74, .73, .70), .7, 0), 'Granite': ((.58, .555, .51), .85, 0), 'Lamp': ((.95, .93, .86), .4, 0), 'Dark': ((.05, .05, .055), .6, 0), 'Tactile': ((.62, .50, .16), .85, 0)}
BAG = {k: [] for k in MAT}; ALONG = {}
def add(mat, V, F, N=None, UV=None, smooth=40): BAG[mat].append(dict(V=np.asarray(V, float), F=F, N=N, UV=ALONG.get(id(V)) if UV is None else UV, smooth=smooth, keep=V))
def grid(rows, closed=False):                                  # 같은 수의 점을 가진 줄들을 잇는다
    n = len(rows[0]); V = np.vstack(rows); F = []; A_ = np.asarray(rows, float); m = A_[len(A_) // 2]; run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(m, axis=0), axis=1))]; up = np.cumsum(np.r_[0, np.linalg.norm(np.diff(A_, axis=0), axis=2).mean(1)]); ALONG[id(V)] = np.stack([np.tile(run, len(rows)) + 1000, np.repeat(up[-1] - up, n)], 1)   # 벽을 따라간 거리(+1000)와 높이: 거푸집 줄눈과 돌의 켜를 그리는 데 쓴다
    for k in range(len(rows) - 1):
        for i in range(n if closed else n - 1): a, b = k * n + i, k * n + (i + 1) % n; F.append((a, b, b + n, a + n))
    return V, F
def box(mat, c, s, a=0):
    x, y, z = [v / 2 for v in s]; V = A([(i * x, j * y, l * z) for i in (-1, 1) for j in (-1, 1) for l in (-1, 1)]); q, r = math.cos(a), math.sin(a); V = np.c_[V[:, 0] * q - V[:, 1] * r, V[:, 0] * r + V[:, 1] * q, V[:, 2]] + c; add(mat, V, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
def tube(mat, p, q, r0, r1=None, n=10, cap=True):
    p, q = A(p, float), A(q, float); d = q - p; d /= np.linalg.norm(d); u = np.cross(d, [0, 0, 1] if abs(d[2]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); v = np.cross(d, u); t = np.arange(n) * 2 * np.pi / n; o = np.cos(t)[:, None] * u + np.sin(t)[:, None] * v; V, F = grid([p + o * r0, q + o * (r0 if r1 is None else r1)], True); add(mat, V, F + ([tuple(range(n))[::-1], tuple(range(n, 2 * n))] if cap else []))
def beam(mat, p, q, w0, w1, h0, h1):                           # 네모 단면이 굵어지는 다리
    p, q = A(p, float), A(q, float); d = q - p; s = np.cross(d, [0, 0, 1]); s /= np.linalg.norm(s); t = d.copy(); t[2] = 0; t /= np.linalg.norm(t) + 1e-9; rows = []
    for k in np.linspace(0, 1, 5): w, h, c = lerp(w0, w1, k ** 2) / 2, lerp(h0, h1, k ** 2) / 2, p + d * k; rows.append(A([c + s * w * math.copysign(abs(math.cos(a)) ** .28, math.cos(a)) + t * h * math.copysign(abs(math.sin(a)) ** .28, math.sin(a)) for a in np.arange(12) * math.pi / 6 + .26]))
    add(mat, *grid(rows, True), smooth=60)
off = lambda P, d, closed=True: np.asarray(P) + left(P, closed) * d
def left(P, closed=True):                                      # 진행 방향의 왼쪽(반시계면 안쪽)
    P = np.asarray(P, float); t = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    if not closed: t[0] = P[1] - P[0]; t[-1] = P[-1] - P[-2]
    t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; return np.c_[-t[:, 1], t[:, 0]]
ccw = lambda P: P if sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in range(len(P))) > 0 else P[::-1]
co = lambda P, z: np.c_[P, np.full(len(P), z) if np.isscalar(z) else z]

# ── 외피 ───────────────────────────────────────────────
say('외피'); P, T, vol = S.surface(1.6 if FAST else .95); mid = lambda p: (lambda f: (f['T'] + f['L']) / 2)(S.field2(p[:, 0], p[:, 1])); patch = lambda p: np.max([sdf(q, p[:, 0], p[:, 1]) for q in S.PATCH], 0)
P, T = S.clip(P, T, lambda p: p[:, 2] - B2 + .25)
rail = 1.05; hillcut = lambda p: np.maximum(-sdf(S.TERRACE, p[:, 0], p[:, 1]), S.terrace_z(p[:, 0]) + rail - p[:, 2]); P, T = S.clip(P, T, hillcut)
top = lambda p: np.minimum(patch(p), (p[:, 2] - mid(p) - 1) * .5); GP, GT = S.clip(P, T, top); P, T = S.clip(P, T, lambda p: -top(p))
# 들머리: [가운데, 바라보는 방향, 바닥, 너비, 높이]
DOORS = [(g1([(722, 640)])[0], None, 0, 11, 4.2), (g1([(884, 636)])[0], None, 0, 11, 4.2), (g1([(655, 1248)])[0], None, 0, 9, 4.0), (g1([(880, 1176)])[0], None, 0, 9, 3.6), (g1([(860, 1072)])[0], None, 0, 11, 3.6), (g1([(612, 1050)])[0], None, 0, 7, 3.6), (A([-29.5, 14.]), None, B2, 10, 4.4), (A([-31., -14.]), None, B2, 7, 3.8), (A([-50.5, -62.]), None, B2, 10, 4.2), (A([4.5, 37.5]), None, B2, 6, 3.6)]
for k, (c, _, z, w, h) in enumerate(DOORS):
    q = P[(np.abs(P[:, 2] - z - 2) < 1.4)]; c = q[np.linalg.norm(q[:, :2] - c, axis=1).argmin()]; n = S.normal(c[None])[0]; n[2] = 0; n /= np.linalg.norm(n); DOORS[k] = (c[:2], n[:2], z, w, h)
say('배움터 안'); OPEN = (7, 5); EDGES = I.build([DOORS[k] for k in OPEN], say); inmus = lambda p: np.where(sdf(S.FOOT[1], p[:, 0], p[:, 1]) > -9, .25 - S.F(p + [0, 0, .1]), 9)   # 배움터 안으로 든 바깥 바닥은 잘라 낸다
def doors(p):
    o = np.full(len(p), 9.)
    for c, n, z, w, h in DOORS: d = p[:, :2] - c; t = np.abs(d @ [-n[1], n[0]]); q = np.stack([t - w / 2 + 1.1, np.abs(p[:, 2] - z - h / 2 + 1) - h / 2 - 1 + 1.1]); o = np.minimum(o, np.where(np.abs(d @ n) < 5, np.linalg.norm(np.maximum(q, 0), axis=0) + np.minimum(q.max(0), 0) - 1.1, 9))
    return o
P, T = S.clip(P, T, doors); N = S.chunked(S.normal, P)
say('  점', len(P), '삼각형', len(T)); PU, PV = 1.42, 1.18; v, U, seam = S.panels(P, T, N, lambda q: q[:, 2].mean() < 1.5, PU, PV, say)
ar = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) / 2; say('  외피 넓이(보이는 곳)', round(ar[P[T].mean(1)[:, 2] > 0].sum()), 'm2, 가장 높은 곳', round(P[:, 2].max(), 2))
UV = np.stack([U / 8, v[T] / 8], -1).reshape(-1, 2); SKIN = (P, T, N, UV, seam)   # 발밑 바닥까지의 높이를 알아야 하므로 땅을 만든 뒤에 넣는다
def strip(mat, V, rows, i): V2, F = grid(rows, True); add(mat, V2, F, smooth=50)
for L in S.loops(T):
    q = P[L]; n = N[L]; c = q.mean(0)
    if len(L) < 12: continue
    d = np.abs(patch(q)).max()
    if q[:, 2].max() < B2 + .3: continue
    if d < .2: strip('SkinRim', None, [q, q - n * .35 + [0, 0, .02]], 0); continue
    if np.abs(doors(q)).max() < .2:
        k = np.linalg.norm([a[0] - c[:2] for a in DOORS], axis=1).argmin(); dn = np.r_[DOORS[k][1], 0]
        if k in OPEN: b = q; q = np.c_[q[:, :2], np.maximum(q[:, 2], DOORS[k][2] - .06)]; strip('SkinRim', None, [b, q - dn * .01], 0); wall = lambda p: p - dn * (I.beyond(p) - .04)[:, None]; e = wall(q); o = e - np.r_[DOORS[k][0], DOORS[k][2] + 1.6]; o -= dn * (o @ dn)[:, None]; e2 = e + o / np.linalg.norm(o, axis=1)[:, None] * .55; e2[:, 2] = np.maximum(e2[:, 2], DOORS[k][2] - .06); I.put('InWall', *grid([*(lerp(q, e, t) for t in np.linspace(0, 1, 5)), wall(e2)], True), None, 50)   # 들어갈 수 있는 문의 안쪽 벽은 실내의 흰 벽으로, 문턱 아래의 구멍은 판으로 막는다. 끝은 벽 뒤로 넓혀 틈을 가린다
        else: strip('SkinRim', None, [q, q - dn * 1.3], 0)
        continue
    # 잔디언덕 가장자리: 낮은 곳은 난간벽, 높은 곳은 처마와 그 아래 유리벽
    inw = -np.c_[(lambda e: np.stack([(sdf(S.TERRACE, q[:, 0] + e, q[:, 1]) - sdf(S.TERRACE, q[:, 0] - e, q[:, 1])), (sdf(S.TERRACE, q[:, 0], q[:, 1] + e) - sdf(S.TERRACE, q[:, 0], q[:, 1] - e))], 1))(.2), np.zeros(len(q))]; inw = -inw / (np.linalg.norm(inw, axis=1)[:, None] + 1e-9); zf = S.terrace_z(q[:, 0]); hi = ss(1.6, 3.2, q[:, 2] - zf)[:, None]; zl = lerp(q[:, 2] - .1, np.maximum(zf + 2.4, q[:, 2] - 2.2), hi[:, 0])
    # 처마는 안쪽으로 둥글게 말려 유리벽(높이 3m) 위까지 내려온다
    H1 = np.maximum(q[:, 2] - zf, 0); g3 = np.minimum(3.0, H1 * .7); rows = [q]
    for t in np.linspace(.12, 1, 7): o = .3 + 1.0 * math.sin(t * math.pi * .62) * hi[:, 0]; rows.append(np.c_[q[:, :2] + inw[:, :2] * o[:, None], lerp(q[:, 2] - .08 * t, q[:, 2] - (H1 - g3) * t, hi[:, 0])])
    c2 = rows[-1] - inw * .9 * hi; rows.append(c2); e = c2.copy(); e[:, 2] = zf - .3; V2, F = grid(rows, True); u = ALONG[id(V2)]; lp = np.array([(j, (j + 1), (j + 1), j) for k in range(len(rows) - 1) for j in range(len(q))]); al = np.r_[u[:len(q), 0] - 1000, u[len(q) - 1, 0] - 999]; vv = np.array([(k, k, k + 1, k + 1) for k in range(len(rows) - 1) for _ in range(len(q))]); hh = np.stack([r[:, 2] - zf for r in rows]); uv0 = np.stack([al[lp] / 1.42 / 8, u[:, 1].reshape(len(rows), -1)[vv, lp % len(q)] / 1.18 / 8], -1); uv1 = np.stack([np.zeros(lp.shape), np.clip(hh[vv, lp % len(q)] / 40, 0, 1)], -1); k = V2[np.array(F)]; nn = np.cross(k[:, 1] - k[:, 0], k[:, 3] - k[:, 0]); m = np.tile(inw, (len(rows) - 1, 1))
    if (nn * m).sum() - nn[:, 2].sum() * .5 < 0: F = [f[::-1] for f in F]; uv0 = uv0[:, ::-1]; uv1 = uv1[:, ::-1]   # 겉면이 잔디 쪽을 보게
    add('Skin', V2, F, UV=(uv0.reshape(-1, 2), uv1.reshape(-1, 2)), smooth=70)
    if q[:, 2].min() < 3: continue                             # 문이 외피의 밑선과 이어진 고리: 잔디언덕의 벽을 세우지 않는다
    V2, F = grid([c2, e], True); add('Glass', V2, [f for i, f in enumerate(F) if hi[i, 0] > .45], smooth=50); add('Concrete', V2, [f for i, f in enumerate(F) if hi[i, 0] <= .45], smooth=50)
for k, (c, n, z, w, h) in enumerate(DOORS):                    # 유리문. 안으로 들어갈 수 있는 두 문은 inside.py가 만든다
    if k in OPEN: continue
    a = math.atan2(n[1], n[0]); m = np.r_[c - n * 1.15, z + h / 2 - .2]; box('Glass', m, (.08, w + 1.4, h + .9), a)
    for k in range(int(w / 1.5) + 1): t = -w / 2 + k * w / int(w / 1.5); box('Steel', np.r_[c - n * 1.05 + A([-n[1], n[0]]) * t, z + h / 2 - .2], (.12, .09, h + .8), a)
    box('Steel', np.r_[c - n * 1.05, z + 2.5], (.14, w + 1, .12), a)
# 지붕 녹지: 금속 가장자리보다 조금 도톰하게
gn = S.chunked(S.normal, GP); edge = patch(GP); add('Grass', GP + gn * (.34 * ss(0, 1.2, edge) - .1)[:, None], GT, N=gn)
# 잔디언덕
tb = resample(S.TERRACE, 1.6); lawn = smooth_ring(resample(off(ccw(smooth_ring(S.TERRACE[::3], 1)), 3.6), 4), 1); tz = lambda x, y: S.terrace_z(x); V, F = fill(tb, [resample(lawn, 1.6)], 2.4, tz); hold = lambda V: (S.F(np.c_[V[:, :2], V[:, 2] - .8]) > -1.0); keep = hold(V); F = F[keep[F].all(1)]; add('Paving', V, F)
V, F = fill(resample(lawn, 1.6), (), 2.4, lambda x, y: S.terrace_z(x) + .16); add('Lawn', V, F[hold(V)[F].all(1)]); say('잔디언덕')

# ── 땅 ───────────────────────────────────────────────
SITE = smooth_ring(ccw([(30, 213), (44, 212), (60, 203), (95, 184), (130, 162), (158, 145), (178, 127), (195, 107), (205, 86), (207.5, 65), (205, 45), (201, 20), (214, -12), (212, -22), (200, -27), (172, -36), (150, -44.5), (120, -54), (90, -62), (72, -73), (57, -90), (47, -106), (35, -117), (14, -121.5), (-5, -118), (-40, -105.5), (-75, -92), (-100, -81), (-112, -72), (-118, -57), (-118.5, -41), (-112, -22), (-99, 0), (-74, 39), (-49, 79), (-20, 130), (-1, 165), (18, 199)]), 2)
# 어울림광장으로 뚫린 구멍 둘(미래로 다리의 북쪽과 남쪽)
HN0 = [(620, 742), (640, 712), (656, 718), (652, 760), (656, 795), (668, 822), (700, 843), (760, 863), (805, 880), (836, 898), (842, 915), (790, 955), (700, 1000), (650, 1030), (618, 1050), (560, 1067), (500, 1081), (440, 1093), (404, 1100), (402, 1088), (422, 1066), (455, 1015), (487, 945), (555, 855)]
HS0 = [(403, 1143), (450, 1131), (500, 1122), (555, 1113), (600, 1104), (625, 1130), (625, 1200), (606, 1240), (588, 1251), (540, 1238), (470, 1208), (416, 1182), (398, 1160)]
HN, HS = [resample(ccw(smooth_ring(g1(P), 2)), 1.6) for P in (HN0, HS0)]; WALLN, WALLS_ = HN, HS
PIT = resample(ccw(smooth_ring([(58, 192), (68, 193), (84, 186), (96, 175), (99, 163), (104, 145), (113, 124), (127, 107), (131.5, 76), (127, 68), (117, 69), (97, 91), (80, 114), (68, 137), (61, 160), (57.5, 178)], 1)), 2.)
REL = [resample(ccw(smooth_ring(DATA[k], 1)), 1.6) for k in ('relicN', 'relicS')]
MOUND = [(ccw(smooth_ring(P, 2)), h) for P, h in zip(sorted(DATA['garden'], key=len), (2.3, 2.6, 3.0))]
WEDGE = smooth_ring(g1([(418, 1052), (450, 1002), (480, 948), (468, 950), (440, 1000), (398, 1078), (392, 1092), (400, 1090)]), 1)
def mound(x, y):
    z = np.zeros(np.shape(x))
    for P, h in MOUND: d = sdf(P, x, y); z = np.where(d > 0, h * ss(0, 13, d) * (1 + .12 * np.sin(x * .13 + y * .09)) + .22, z)
    return z
def pitz(x, y): d = np.maximum(0, sdf(PIT, x, y)); return -4.6 * ss(96, 163, y) * (1 - .0 * d) + .25 * np.sin(x * .2) * ss(3, 9, d) * (1 - ss(140, 160, y))
def groundz(x, y):                                             # 지도용: 가장 위에 있는 땅
    x, y = np.asarray(x, float), np.asarray(y, float); z = mound(x, y); z = np.where(sdf(PIT, x, y) > 0, pitz(x, y), z)
    for r in REL: z = np.where(sdf(r, x, y) > 0, -1.0, z)
    return np.where((sdf(HN, x, y) > 0) | (sdf(HS, x, y) > 0), B2, z)
say('땅'); mo = [resample(P, 1.6) for P, _ in MOUND]; V, F = fill(resample(SITE, 3), [HN, HS, PIT, *REL, *mo], 3.); add('Paving', *S.clip(V, F, inmus))
for P in mo:                                                   # 풀 언덕과 콘크리트 테두리
    V, F = fill(P, (), 1.9, mound); add('Lawn', V, F); add('Concrete', *grid([co(off(P, -.28), 0), co(off(P, -.24), .34), co(off(P, .1), .36), co(off(P, .12), .1)][::-1], True))
V, F = fill(PIT, (), 2., pitz); c = V[F].mean(1); m = c[:, 1] > 157; add('Lawn', V, F[~m]); add('StoneFloor', V, F[m])
z = pitz(PIT[:, 0], PIT[:, 1]); add('Concrete', *grid([co(off(PIT, -.5), 0), co(off(PIT, -.5), .5), co(off(PIT, -.05), .5), co(PIT, z - .2)][::-1], True))
for P in REL:                                                  # 유구전시장: 낮은 바닥과 드러난 주춧돌
    V, F = fill(P, (), 2.2, lambda x, y: x * 0 - 1.0); add('Soil', V, F); add('Concrete', *grid([co(off(P, -.45), 0), co(off(P, -.45), .42), co(P, .42), co(P, -1.2)][::-1], True)); c = P.mean(0)
    for k in range(9):
        a = .28 + (k % 2) * math.pi / 2; q = c + [R.uniform(-13, 13), R.uniform(-13, 13)]; n = R.randint(4, 11)
        for j in range(n):
            s = q + A([math.cos(a), math.sin(a)]) * (j - n / 2) * 1.15
            if sdf(P, *s) > 1.2: box('Stone', (*s, -.9), (R.uniform(.7, 1.05), R.uniform(.5, .9), R.uniform(.3, .55)), a + R.uniform(-.1, .1))
# 어울림광장 바닥과 벽
PLZ = resample(ccw(smooth_ring(g1([(620, 745), (640, 712), (656, 718), (654, 760), (656, 795), (668, 822), (700, 843), (760, 863), (760, 905), (690, 960), (690, 1130), (650, 1240), (588, 1251), (540, 1238), (470, 1208), (416, 1182), (398, 1160), (394, 1120), (402, 1088), (422, 1066), (455, 1015), (487, 945), (555, 855)]), 2)), 2.)
BED = resample(ccw(smooth_ring([(-34.5, 15), (-32.5, 7), (-49, -17.6), (-57, -23.5), (-68, -22.5), (-71, -16), (-59, -1), (-42, 13)], 2)), 1.); POT = resample(ccw(smooth_ring([(-25, 51), (-14.5, 50), (-28, 27.5)], 3)), .8)
V, F = fill(PLZ, [BED, POT], 2.2, lambda x, y: x * 0 + B2); add('Plaza', *S.clip(V, F, inmus))
for P, m in ((BED, 'Grass'), (POT, 'Grass')): V, F = fill(P, (), 1.5, lambda x, y: B2 + .35 + .35 * ss(0, 3, sdf(P, x, y))); add(m, V, F); add('Concrete', *grid([co(off(P, -.3), B2), co(off(P, -.3), B2 + .5), co(off(P, .05), B2 + .5), co(off(P, .06), B2 + .2)][::-1], True))
def swoop(P):                                                  # 굽이치는 노출콘크리트 난간벽의 높이
    x, y = P[:, 0], P[:, 1]; h = 1.12 + 2.1 * np.exp(-((y + 28) / 17) ** 2) * (x < -60) + 2.5 * np.exp(-((x + 62) / 13) ** 2 - ((y + 76) / 13) ** 2) + .5 * np.exp(-((y - 76) / 16) ** 2); return h
inB = lambda P: (np.min([-sdf(f, P[:, 0], P[:, 1]) for f in S.FOOT], 0) < 1.6) | ((P[:, 0] > 40) & (P[:, 1] > 15))
def runs(m):                                                   # 고리에서 참인 구간들
    n = len(m); s = [i for i in range(n) if m[i] and not m[i - 1]]; return [[(a + k) % n for k in range(next((k for k in range(1, n + 1) if not m[(a + k) % n]), n))] for a in s] if s else ([list(range(n)) + [0]] if m[0] else [])
deckline = {}
for name, H in (('N', HN), ('S', HS)):
    m = ~inB(H); dk = (H[:, 0] > -98) & (H[:, 0] < -25) & ((sdf(H, H[:, 0], H[:, 1] + (-1.2 if name == 'N' else 1.2)) < 0)) & (H[:, 1] < -28) & (H[:, 1] > -66)
    for r in runs(m):
        if len(r) < 3: continue
        Q = H[r]; n = left(Q, False); h = np.where(dk[r], 1.08, swoop(Q)); h = np.convolve(np.pad(h, 4, mode='edge'), np.ones(9) / 9, 'valid'); w = .30 + .55 * (h - 1.0); g = lambda o, z: co(Q + n * np.reshape(o, (-1, 1)), z)
        low = np.where(dk[r], -1.35, np.where((Q[:, 0] > 2) & (Q[:, 1] > 20), np.interp(Q[:, 0], [2, 45], [B2, -.4]) - .3, B2 - .1)); V, F = grid([g(-w - h * .55, 0), g(-w - h * .30, h * .45), g(-w * .9, h * .90), g(-w * .45, h), g(-.02, h * .97), g(.10, h * .8), g(.02, 0), g(0, low * .5), g(0, low)][::-1]); add('Concrete', V, F, smooth=50)
        if dk[r].any(): deckline[name] = Q[dk[r]]
# 미래로 다리: 밑면과 갈라진 다리들
def param(P, n): P = P[np.argsort(P[:, 0])]; return resample(P, np.linalg.norm(np.diff(P, axis=0), axis=1).sum() / n, False)[:n + 1]
n = 36; dn, ds = param(deckline['N'], n), param(deckline['S'], n); m = min(len(dn), len(ds)); dn, ds = dn[:m], ds[:m]; ds = np.stack([np.interp(dn[:, 0], ds[:, 0], ds[:, k]) for k in (0, 1)], 1); add('Concrete', *grid([co(lerp(dn, ds, t), z) for t, z in ((0, 0), (0, -1.35), (.09, -1.45), (.13, -.95), (.5, -.85), (.87, -.95), (.91, -1.45), (1, -1.35), (1, 0))]), smooth=30)
for e, o in ((lerp(dn, ds, .10), 1), (lerp(dn, ds, .90), -1)):
    at = lambda s: A([np.interp(s, np.linspace(0, 1, len(e)), e[:, k]) for k in (0, 1)])
    for b, tops in ((.24, (.12, .36)), (.50, (.38, .62)), (.76, (.64, .90))):
        for t in tops: beam('Concrete', (*at(b), B2 - .2), (*at(t), -1.2), 1.15, 1.9, 1.0, 3.2)
# 어울림광장으로 내려가는 비탈길(장충단로 쪽)과 건물 사이의 계단
rc = resample(smooth_ring(g1([(640, 716), (632, 742), (598, 802), (562, 872), (520, 945), (498, 985)]), 2, False), 2., False); s = np.linspace(0, 1, len(rc)); rz = lerp(0, B2, ss(-.12, 1.12, s) * .9 + .1 * s); rz = lerp(0, B2, np.clip((rz - rz[0]) / (rz[-1] - rz[0]), 0, 1)); L, Rr = off(rc, 5.5, False), off(rc, -6.5, False); add('Plaza', *grid([co(lerp(Rr, L, t), rz) for t in np.linspace(0, 1, 5)]))
add('Concrete', *grid([co(off(rc, 5.95, False), B2), co(off(rc, 5.95, False), rz + 1.0), co(off(rc, 5.75, False), rz + 1.1), co(off(rc, 5.5, False), rz + 1.05), co(off(rc, 5.5, False), rz - .1)]))
sp = g1([(682, 868), (842, 906)]); d = sp[1] - sp[0]; D = np.linalg.norm(d); d /= D; nrm = A([-d[1], d[0]]); K = 50; a = math.atan2(d[1], d[0])
for k in range(K):                                             # 배움터 외피와 만나는 곳까지만 놓는다
    z = B2 + 8 * (k + 1) / K; m = sp[0] + d * D * (k + .5) / K; o = np.linspace(-8.5, 8.5, 69); q = np.c_[m + nrm * o[:, None], np.full(69, z)]; ok = o[inmus(q) > 0]
    if len(ok): lo, hi = ok.min(), ok.max(); box('Paving', (*(m + nrm * (lo + hi) / 2), z - .5), (D / K + .02, hi - lo, 1.0), a)

# ── 성곽과 이간수문 ─────────────────────────────────────
say('성곽'); WL = resample([(76.2, 186.), (77.6, 172.4), (79.4, 162.5), (83., 151.5), (89.4, 134), (97.0, 115.0), (104.8, 102.6), (112.5, 91.)], 1.5, False); W2 = 3.6; topw = lambda y: lerp(2.7, .45, ss(98, 168, y))
gate = A([77.0, 172.6]); gd = A([1.2, -11.6]); gd /= np.linalg.norm(gd); gx = A([-gd[1], gd[0]]) # 성벽을 따라가는 방향과 바깥(동쪽) 방향
def stonewall(rows, flat=False):                                # 돌 벽: 무늬의 좌표를 줄마다 실제로 잰 거리와 높이로 적어 돌이 늘어나지 않게 한다
    V, F = grid(rows); run = [np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.asarray(r)[:, :2], axis=0), axis=1))] for r in rows]; hgt = np.cumsum(np.r_[0, [np.linalg.norm(np.asarray(rows[k + 1]) - rows[k], axis=1).mean() for k in range(len(rows) - 1)]]); add('Stone', V, F, UV=np.c_[np.concatenate(run) + 1000, np.repeat(hgt, len(rows[0])) if flat else V[:, 2]], smooth=30)
s = (WL - gate) @ gd; base = lambda q: pitz(q[:, 0], q[:, 1])
for m in (s < -6.2, s > 6.2):
    Q = WL[m]; e = gate + gd * (6.3 if s[m][0] > 0 else -6.3); Q = np.vstack([[e], Q] if s[m][0] > 0 else [Q, [e]]); n = -left(Q, False); b, t = pitz(Q[:, 0], Q[:, 1]) - .4, topw(Q[:, 1]); g = lambda o, z: co(Q + n * o, z); stonewall([g(W2 + .55, b), g(W2 + .3, lerp(b, t, .55)), g(W2, t)]); stonewall([g(W2, t), g(W2 - .5, t + .05), g(-W2 + .5, t + .05), g(-W2, t)], True); stonewall([g(-W2, t), g(-W2 - .45, b)])
    for k in (0, -1): stonewall([A([g(W2 + .55, b)[k], g(-W2 - .45, b)[k]]), A([g(W2, t)[k], g(-W2, t)[k]])])
c = A([116.8, 90.2]); pz = float(pitz(*c)); ch = lambda k, z: co(c + A([(-4.5, -4.2), (4.5, -4.2), (4.5, 4.2), (-4.5, 4.2)]) * k @ A([[math.cos(.52), math.sin(.52)], [-math.sin(.52), math.cos(.52)]]), z)
for k in range(4): stonewall([ch(1.06, -.9)[[k, (k + 1) % 4]], ch(1, 2.7)[[k, (k + 1) % 4]]])
stonewall([ch(1, 2.7)[[0, 1]], ch(1, 2.7)[[3, 2]]], True)  # 치성
gz = float(pitz(*gate)); rA, pier = 1.95, 1.5; ht = topw(gate[1]) - gz; arc = lambda cx, r: [(cx - r, 0)] + [(cx + r * math.cos(t), 1.75 + r * math.sin(t)) for t in np.linspace(math.pi, 0, 17)] + [(cx + r, 0)]; O = [(-6.4, -.4), (6.4, -.4), (6.4, ht), (-6.4, ht)]; cs = (-(rA + pier / 2), rA + pier / 2)
w3 = lambda q, o: np.c_[gate + np.outer(np.asarray(q)[:, 0], gd) + gx * o, gz + np.asarray(q)[:, 1]]
G2 = lambda q: np.c_[q[:, 0] + 1000, q[:, 1] + gz]; V, F = fill(resample(O, .6), [resample(A([(p[0], p[1] - (.4 if p[1] == 0 else 0)) for p in arc(c, rA)]), .35)[::-1] for c in cs], .7)
for o, f in ((W2 + .5, 1), (-W2 - .5, -1)): add('Stone', w3(V[:, :2], o), F[:, ::f], UV=G2(V), smooth=20)
add('Stone', np.vstack([w3([(-6.4, ht), (6.4, ht)], W2 + .5), w3([(6.4, ht), (-6.4, ht)], -W2 - .5)]), [(0, 1, 2, 3)])
for c in cs:
    q = arc(c, rA); add('Stone', *grid([w3(q, o) for o in np.linspace(-W2 - .5, W2 + .5, 6)]), smooth=40)
    side = [(-1, .86), (1, .86)]; side[0 if c > 0 else 1] = (side[0 if c > 0 else 1][0], pier / 2 - .02)      # 두 홍예 사이의 기둥 쪽은 돌이 반씩 맞닿는다
    for o in (W2 + .5, -W2 - .5):                              # 홍예돌: 벽면과 나란하고, 바깥쪽은 계단처럼 벽돌 켜에 물린다
        f_ = math.copysign(1, o); slabs = []
        for k in range(11):
            t0, t1 = [math.pi * (k + e) / 11 for e in (.022, .978)]; r1 = lambda t: rA + (.62 if k % 2 else .78) if abs(math.cos(t)) < .75 else rA + (.55 if k % 2 else .72); p0, p1 = [(c + r1(t) * math.cos(t), 1.75 + r1(t) * math.sin(t)) for t in (t0, t1)]; lim = lambda p: (min(max(p[0], c - rA - (pier / 2 - .02 if c > 0 else 9)), c + rA + (pier / 2 - .02 if c < 0 else 9)), p[1]); p0, p1 = lim(p0), lim(p1); mid_ = [] if k == 5 else [(max(p0[0], p1[0]) if k < 5 else min(p0[0], p1[0]), max(p0[1], p1[1]))]
            slabs.append([(c + rA * math.cos(t0), 1.75 + rA * math.sin(t0)), p0, *mid_, p1, (c + rA * math.cos(t1), 1.75 + rA * math.sin(t1))])
        for sgn, wide in side:                                 # 홍예 아래 옆벽의 귀돌
            for j in range(3): z0, z1 = -.3 + j * .683 + .015, -.3 + (j + 1) * .683 - .015; w_ = wide if wide < .8 else (.95 if j % 2 else .62); x0, x1 = sorted((c + sgn * rA, c + sgn * (rA + w_))); slabs.append([(x0, z0), (x1, z0), (x1, z1), (x0, z1)])
        for q in slabs:
            m = len(q); V2 = np.vstack([w3(q, o - .3 * f_), w3(q, o + .035 * f_)]); tone = R.random(); add('Granite', V2, [tuple(range(m)), tuple(range(m, 2 * m))[::-1]] + [(k, (k + 1) % m, m + (k + 1) % m, m + k) for k in range(m)], UV=np.c_[np.full(2 * m, tone), np.zeros(2 * m)], smooth=10)
for o in (1, -1):                                              # 물가름돌
    q = A([(-.75, 0), (.75, 0), (.6, 1.3), (0, 2.3), (-.6, 1.3)]); r = gate + gx * o * (W2 + .4); B = np.c_[r + np.outer(q[:, 0], gd) + np.outer(q[:, 1], gx * o), np.full(5, gz - .3)]; T_ = B.copy(); T_[:, 2] = gz + 1.75; [stonewall([B[[k, (k + 1) % 5]], T_[[k, (k + 1) % 5]]]) for k in range(5)]; add('Granite', T_, [tuple(range(5))], UV=np.full((5, 2), .5))
    for _ in range(26): q = gate + gx * o * R.uniform(5, 15) + gd * R.uniform(-7, 7); box('Stone', (*q, float(pitz(*q)) + .02), (R.uniform(.6, 1.5), R.uniform(.5, 1.1), R.uniform(.12, .4)), R.uniform(0, 3))
# 사라진 성벽의 자리: 밝은 돌띠
tr = resample(A(DATA['wallLine'])[21:], 1.5, False); tz_ = np.maximum(mound(tr[:, 0], tr[:, 1]), 0); tz_ = np.convolve(np.pad(tz_, 3, mode='edge'), np.ones(7) / 7, 'valid'); n = left(tr, False); V, F = grid([co(tr + n * o, tz_ + z) for o, z in ((-2.1, -.8), (-2.1, .32), (-1.0, .34), (0, .35), (1.0, .34), (2.1, .32), (2.1, -.8))]); add('Granite', V, F, smooth=30)

# ── 공원 건물: 노출콘크리트 곡면
def pavilion(P, h, glass, slope=0.):
    P = resample(ccw(smooth_ring(P, 2)), 1.2); c = P.mean(0); z = lambda f: h * f * (1 + slope * (P[:, 1] - c[1]) / 20); rows = [co(off(P, -.5), 0), co(off(P, -.1), z(.16)), co(off(P, .2), z(.24)), co(off(P, .25), z(.66)), co(off(P, -.7), z(.74)), co(off(P, -.95), z(.86)), co(off(P, -.5), z(.97)), co(off(P, .8), z(1.0))]; V, F = grid(rows[::-1], True); n = len(P); r = [set(range(k * n, k * n + n)) for k in (4,)]; g = [f for f in F if 4 * n <= f[0] < 5 * n]; g2 = [f for i, f in enumerate(g) if (math.sin(i * .11 + h) > -.15) == glass or glass and i % 5]; add('Glass', V, g2, smooth=45); sel = set(g2); add('Concrete', V, [f for f in F if f not in sel], smooth=45)
    V, F = fill(off(P, .8), (), 2.4); V[:, 2] = h * (1 + slope * (V[:, 1] - c[1]) / 20); add('Concrete', V, F)
pavilion(DATA['gallery'], 5.6, True, -.12); pavilion(DATA['stadium'], 4.6, True); h_ = A(DATA['history']); pavilion([(163, 51), (168, 49), (166.5, 41), (161, 31.5), (156, 26.5), (157, 20.5), (163, 23), (171, 26), (177, 26.4), (183.5, 21.5), (190, 10), (198.5, -5), (201, -4.5), (193, 17), (191.8, 30), (195, 44.5), (199, 62), (196.5, 61.5), (192, 52.5), (181, 48.6), (172, 49)], 4.4, True)
# 야구장 조명탑 둘과 성화대. 높이 44m와 자리는 공개된 입면도에서 잰 값
def tower(x, y, yaw, H=44.):
    f, s = A([math.cos(yaw), math.sin(yaw)]), A([-math.sin(yaw), math.cos(yaw)]); p = lambda a, b, z: (*(A([x, y]) + f * a + s * b), z)
    for b in (-2.0, 2.0): tube('White', p(0, b, 0), p(0, b, H - 9), .78, .62, 14); box('Concrete', p(0, b, .35), (2.4, 2.4, .8), yaw)
    for z in (9, 18, 27): box('White', p(0, 0, z), (.8, 4.2, 1.0), yaw)
    box('White', p(0, 0, H - 9.6), (1.3, 7, .8), yaw)
    for b in np.linspace(-4.6, 4.6, 6): tube('Steel', p(-.6, b, H - 10), p(-.6, b, H), .09, n=6)
    for r in range(9):
        z = H - 9.2 + r * 1.08; tube('Steel', p(-.5, -4.9, z), p(-.5, 4.9, z), .07, n=6)
        for c in range(9): b = -4.4 + c * 1.1; tube('Steel', p(-.35, b, z), p(.25, b, z - .12), .2, .42, 10, False); q = p(.24, b, z - .118); tube('Lamp', q, tuple(A(q) + np.r_[f * .03, 0]), .37, .37, 10)
    box('Steel', p(-.9, 0, H - 10), (1.2, 9.6, .1), yaw); [tube('Steel', p(-1.4, b, H - 10), p(-1.4, b, H - 8.9), .04, n=5) for b in np.linspace(-4.7, 4.7, 7)]
TOW = [(147.5, 153.5, -2.25), (196.5, 100.5, -2.5)]; [tower(*t) for t in TOW]
for z0, z1, a, b in ((0, 1.0, 2.6, 2.3), (1.0, 7.0, .85, .6), (7.0, 8.2, .6, 1.7), (8.2, 8.6, 1.75, 1.75)): tube('Concrete' if z1 < 8 else 'Steel', (168, 128, z0), (168, 128, z1), a, b, 20)
# 지하철 들머리와 깃대, 환기구
for x, y, a in ((-28, -106, -.36), (81, -58.5, .34)):
    box('Concrete', (x, y, .5), (7.5, 3.2, 1.0), a); box('Glass', (x, y, 1.6), (7.3, 3.0, 1.3), a); box('Steel', (x, y, 2.75), (8.2, 3.8, .16), a)
POLES = [tuple(p) for p in resample([(-55, 58), (-14, 122)], 6.2, False)]; [tube('Steel', (*p, 0), (*p, 9.5), .07, .045, 8) for p in POLES]
for V, F in (fill(WEDGE, (), 3, lambda x, y: x * 0 + .02),): pass

# ── 둘레의 나무와 등(웹과 .blend가 함께 쓴다)
def scatter(P, n, gap, seed, inset=1.6):
    r = random.Random(seed); P = A(P); o = []; lo, hi = P.min(0), P.max(0)
    for _ in range(n * 60):
        q = (r.uniform(lo[0], hi[0]), r.uniform(lo[1], hi[1]))
        if len(o) < n and sdf(P, *q) > inset and all(math.dist(q, p) > gap for p in o): o.append(q)
    return o
TREES = []  # [x, y, z, 크기, 종류(0 넓은잎, 1 소나무, 2 작은 나무)]
for (P, _), n, k in zip(MOUND, (9, 10, 26), (1, 0, 1)): TREES += [(*q, float(mound(*q)), R.uniform(.7, 1.1), k if R.random() < .75 else 1 - k) for q in scatter(P, n, 5.5, len(P))]
TREES += [(*q, float(pitz(*q)), R.uniform(.7, 1.), 1) for q in scatter([(108, 118), (125, 104), (129, 76), (120, 92), (112, 104)], 3, 6, 5, .5)]
TREES += [(*q, B2 + .6, R.uniform(.45, .6), 2) for q in scatter(POT, 4, 3.4, 9, .8)]
for a, b, n in (((-62, 47), (-22, 114), 6), ((130, -45.5), (200, -24), 9), ((72, 196), (150, 146), 11), ((-60, -94), (8, -115), 8), ((203, 98), (203.5, 40), 7)): TREES += [(lerp(a[0], b[0], t), lerp(a[1], b[1], t), 0, R.uniform(.75, .95), 0) for t in np.linspace(.03, .97, n)]
spot = []                                                      # 외벽을 비추는 바닥등
for f in S.FOOT:
    for p in off(resample(ccw(f), 3.1), -2.6): spot.append((p[0], p[1], float(groundz(*p))))
dots = [(*p, B2) for p in scatter(PLZ, 130, 2.3, 4, 1.5) if max(sdf(f, *p) for f in S.FOOT) < -1 and sdf(BED, *p) < -1]

P, T, N, UV, seam = SKIN; q = P + N * [3, 3, 0]; hgt = np.clip((P[:, 2] - groundz(q[:, 0], q[:, 1])) / 40, 0, 1); add('Skin', P, T, N=N, UV=(UV, np.stack([seam[T], hgt[T]], -1).reshape(-1, 2)))
# ── 모아서 bpy로 ──────────────────────────────────────
say('간접광'); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.unit_settings.system = 'METRIC'
def floorz(x, y): return groundz(x, y)
def panel_image(n=1280, k=8):                                  # 외피의 패널 무늬(여덟 칸씩 되풀이): glb와 usdz에서 쓴다
    y, x = (np.mgrid[0:n, 0:n] + .5) / n * k; r = np.random.default_rng(5); i, j = x.astype(int), y.astype(int); fx, fy = x % 1, y % 1; sub = (r.random((k, k)) < .3)[j, i]; fx, fy = np.where(sub, fx * 2 % 1, fx), np.where(sub, fy * 2 % 1, fy); w = np.where(sub, 2, 1); sx = np.minimum(fx, 1 - fx) / w * 1.42; sy = np.minimum(fy, 1 - fy) / w * 1.18; line = 1 - np.clip((np.minimum(sx, sy) - .006) / .007, 0, 1); tone = (.93 + .1 * r.random((k * 2, k * 2)))[(y * 2).astype(int), (x * 2).astype(int)]; perf = (r.random((k, k)) < .22)[j, i]; m = 24; hole = perf & (np.hypot(x * m % 1 - .5, y * m % 1 - .5) < .27) & (np.minimum(sx, sy) > .05); c = tone * (1 - .82 * line) * np.where(hole, .22, 1); im = bpy.data.images.new('panels', n, n); im.colorspace_settings.name = 'sRGB'; px = np.ones((n, n, 4), np.float32); px[..., :3] = np.clip(c, 0, 1)[..., None] * A([.93, .95, .97]); im.pixels.foreach_set(px.ravel()); im.pack(); return im
def material(name):
    (r, g, b), ro, me = MAT[name]; m = bpy.data.materials.new(name); m.use_nodes = True; m.diffuse_color = (r, g, b, 1); t = m.node_tree; s = t.nodes['Principled BSDF']; s.inputs['Base Color'].default_value = (r, g, b, 1); s.inputs['Roughness'].default_value = ro; s.inputs['Metallic'].default_value = me
    if name == 'Skin': i = t.nodes.new('ShaderNodeTexImage'); i.image = panel_image(); u = t.nodes.new('ShaderNodeUVMap'); u.uv_map = 'UVMap'; t.links.new(u.outputs[0], i.inputs[0]); src = i.outputs[0]
    else: src = None
    c = t.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Color'; x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[6].default_value = (r, g, b, 1); t.links.new(c.outputs[0], x.inputs[7])
    if src: t.links.new(src, x.inputs[6])
    t.links.new(x.outputs[2], s.inputs['Base Color']); return m
site = bpy.data.collections.new('DDP'); sc.collection.children.link(site); tris = 0; MAT.update({k: (c, {'InSteel': .3, 'InFloor': .35, 'InGlass': .05, 'InDark': .4}.get(k, .6), .9 if k == 'InSteel' else 0) for k, c in I.LOOK.items()})
for o in I.make(site, 32 if FAST else 160, say):               # 실내: 빛을 구워 넣는다
    k = o.name; o.data.materials.append(material(k)); t = len(o.data.polygons); tris += t
    if k in ('InLight', 'InPane'): b = o.data.materials[0].node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (*I.LOOK[k], 1); b.inputs['Emission Strength'].default_value = 1
for name, parts in BAG.items():
    if not parts: continue
    ob = []
    for q in parts:
        V = q['V']; F = [tuple(map(int, f)) for f in q['F']]
        if not F: continue
        me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], F); me.validate(clean_customdata=False); me.update(); nv = len(me.vertices); no = np.empty(nv * 3); me.vertices.foreach_get('normal', no); no = no.reshape(-1, 3) if q['N'] is None else q['N']
        a = S.sky(vol, V, no, floorz, 12 if FAST else 22) if len(V) == nv else np.ones(nv); a = np.clip(.12 + .88 * a ** .85, 0, 1); lv = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', lv); col = me.color_attributes.new('Color', 'BYTE_COLOR', 'POINT'); col.data.foreach_set('color', np.c_[a, a, a, np.ones(nv)].ravel())
        u0 = me.uv_layers.new(name='UVMap'); uv = q['UV']; u1 = me.uv_layers.new(name='Extra')
        if isinstance(uv, tuple): u0.data.foreach_set('uv', uv[0].ravel()); u1.data.foreach_set('uv', uv[1].ravel())
        else: u0.data.foreach_set('uv', (V[lv][:, :2] if uv is None else np.asarray(uv)[lv]).ravel())
        me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
        if q['N'] is None: me.set_sharp_from_angle(angle=math.radians(q['smooth']))
        else: me.normals_split_custom_set_from_vertices(no.tolist())
        o = bpy.data.objects.new(name, me); site.objects.link(o); ob.append(o)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in ob]; bpy.context.view_layer.objects.active = ob[0]
    if len(ob) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = name; o.data.materials.clear(); o.data.materials.append(material(name))
    if name != 'Skin': [o.data.uv_layers.remove(o.data.uv_layers['Extra'])]
    t = sum(len(p.vertices) - 2 for p in o.data.polygons); tris += t; say('  ', name, len(o.data.vertices), t)
say('삼각형', tris)
# 웹에서 쓰는 자리: 땅 높이, 건물 안팎(카메라가 들어가지 않게), 나무, 등
gx_, gy_ = np.meshgrid(np.arange(-120, 220, 2.), np.arange(-124, 216, 2.), indexing='ij'); f = S.field2(np.clip(gx_, S.X0 + 2, S.X1 - 3), np.clip(gy_, S.Y0 + 2, S.Y1 - 3)); rf = sdf(S.ROOF, gx_, gy_) > -.8; zz = np.arange(-8, 32, .5); col = np.stack([S.F(np.stack([np.clip(gx_, -98, 128), np.clip(gy_, -115, 195), np.full_like(gx_, z)], -1)) > -.3 for z in zz], -1) & rf[..., None]
hi = np.where(col.any(-1), zz[col.shape[-1] - 1 - col[..., ::-1].argmax(-1)], -9); lo = np.where(col.any(-1), zz[col.argmax(-1)], 99); tr_ = (sdf(S.TERRACE, gx_, gy_) > 0) & (S.terrace_z(gx_) < hi + 1.5); hi = np.where(tr_, S.terrace_z(gx_), hi); enc = lambda a, k, o: base64.b64encode(np.clip(np.round((a + o) * k), 0, 255).astype(np.uint8).ravel().tobytes()).decode(); r1 = lambda P: [[round(float(v), 2) for v in p] for p in P]
NAV = I.nav(EDGES); NAV.tofile(os.path.join(HERE, 'web/src/nav.bin')); say('걸을 수 있는 칸', [int((n > 0).sum()) for n in NAV]); t_ = np.arange(-I.E0 + .004, 2.996, .01); ring = np.c_[I.rpos(t_, np.maximum(I.gap(t_), 0) / I.rwid(t_), I.rampz(t_))[:, :2], I.rpos(t_, np.ones(len(t_)), I.rampz(t_))]   # 둘레길: 바깥 가장자리 x y, 안쪽 가장자리 x y, 높이
json.dump({'nav': I.NAV, 'ringFrom': round(I.E0 - .004, 4), 'ring': r1(ring), 'stairs': [r1(np.c_[q['at'](e), q['z'](e)]) for q in I.ST for e in [np.linspace(0, q['L'], 24)]], 'steps': [r1(I.steps(q)) for q in I.ST], 'blocks': r1(I.NAVB), 'grid': [-120, -124, 2, *gx_.shape], 'ground': enc(groundz(gx_, gy_), 16, 9), 'top': enc(hi, 6, 9), 'low': enc(np.minimum(lo, 32), 6, 9), 'trees': r1(TREES), 'spots': r1(spot), 'dots': r1(dots), 'poles': r1(POLES), 'towers': r1(TOW), 'site': r1(SITE[::2]), 'holes': [r1(HN), r1(HS)], 'pit': r1(PIT), 'bed': r1(BED), 'plaza': r1(PLZ), 'terrace': r1(S.TERRACE), 'deck': [r1(dn), r1(ds)], 'ramp': r1(np.c_[rc, rz]), 'doors': [[round(float(v), 2) for v in (*c, *n, z, w, h)] for c, n, z, w, h in DOORS], 'wall': r1(WL)}, open(os.path.join(HERE, 'web/src/site.json'), 'w'), separators=(',', ':'))
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in site.objects]; out = lambda e: os.path.join(HERE, 'ddp.' + e)
outward.fix(); bpy.ops.export_scene.gltf(filepath=out('glb'), use_selection=True, export_format='GLB', export_yup=True, export_image_format='JPEG', export_jpeg_quality=82, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_tangents=False, export_animations=False, export_cameras=False, export_lights=False)
say('glb', os.path.getsize(out('glb')))
if FAST: sys.exit()
for o in site.objects:                                         # 웹에서만 쓰는 값(이음, 구운 빛)이라 usdz와 .blend에서는 뺀다
    q = o.data.uv_layers
    for u in [u.name for u in q if o.name != 'Skin' or u.name == 'Extra']: q.remove(q[u])

# ── .blend에만 넣는 둘레: 도로, 건물, 나무, 빛, 카메라
ar_ = bpy.data.collections.new('Around'); sc.collection.children.link(ar_)
def raw(name, V, F, rgb, ro=.85):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in V], [], F); m = bpy.data.materials.new(name); m.use_nodes = True; m.diffuse_color = (*rgb, 1); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = ro; me.materials.append(m); o = bpy.data.objects.new(name, me); ar_.objects.link(o); return o
V, F = [], []
for h, p in DATA['buildings']:
    p = A(p).reshape(-1, 2); c = p.mean(0)
    if sdf(SITE, *c) > 0: continue
    h = h or 7 + (abs(int(c[0] * 7 + c[1] * 13)) % 9); n = len(p); k = len(V); V += [(*q, z) for z in (-1, h) for q in p]; F += [(k + i, k + (i + 1) % n, k + n + (i + 1) % n, k + n + i) for i in range(n)] + [tuple(range(k + n, k + 2 * n))]
raw('City', V, F, (.42, .41, .39)); V, F = [], []
for kls, lanes, one, nm, p in sorted(DATA['roads'], key=lambda r: -r[0]):
    p = A(p).reshape(-1, 2); p = p[np.r_[True, np.linalg.norm(np.diff(p, axis=0), axis=1) > .05]]
    if len(p) < 2: continue
    w = (lanes * 3.2 + (3 if kls < 3 else 0)) / 2; l = left(p, False) * w; k = len(V); n = len(p); z = -.12 + .02 * (5 - kls); V += [(*q, z) for q in p + l] + [(*q, z) for q in p - l]; F += [(k + i, k + n + i, k + n + i + 1, k + i + 1) for i in range(n - 1)]
raw('Roads', V, F, (.07, .07, .075)); V, F = fill([(-900, -900), (900, -900), (900, 900), (-900, 900)], [resample(SITE, 3)], 60); V[:, 2] = -.15; raw('Ground', V, [tuple(map(int, f)) for f in F], (.27, .265, .255))
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=2.6); src = bpy.context.object; src.name = 'Tree'; tm = bpy.data.materials.new('Leaf'); tm.use_nodes = True; tm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.06, .12, .03, 1); src.data.materials.append(tm); [setattr(v, 'co', v.co * (.8 + .4 * R.random())) for v in src.data.vertices]
for x, y, z, k, _ in TREES: o = bpy.data.objects.new('Tree', src.data); o.location = (x, y, z + 4.6 * k); o.scale = (k, k, k * 1.15); o.rotation_euler[2] = R.uniform(0, 6); ar_.objects.link(o)
bpy.data.objects.remove(src); w = bpy.data.worlds.new('Sky'); sc.world = w; w.use_nodes = True; sk = w.node_tree.nodes.new('ShaderNodeTexSky'); sk.sun_elevation = math.radians(38); sk.sun_rotation = math.radians(215); sk.sun_intensity = .3; w.node_tree.links.new(sk.outputs[0], w.node_tree.nodes['Background'].inputs[0]); w.node_tree.nodes['Background'].inputs[1].default_value = .16
l = bpy.data.lights.new('Sun', 'SUN'); l.energy = 3; l.angle = .01; o = bpy.data.objects.new('Sun', l); o.rotation_euler = (math.radians(50), 0, math.radians(-35)); sc.collection.objects.link(o); c = bpy.data.cameras.new('Camera'); c.lens = 32; c.clip_end = 5000; o = bpy.data.objects.new('Camera', c); o.location = (-215, -165, 82); o.rotation_euler = (math.radians(70.5), 0, math.radians(-49)); sc.collection.objects.link(o); sc.camera = o
sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.render.filepath = '//'; bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=out('blend'), compress=True); say('blend', os.path.getsize(out('blend')))

# ── usdz: 법선을 면의 모서리마다 적는 형식이라 파일이 크다. 촘촘한 곡면의 점을 조금 줄이고 삼각형 둘을 사각형 하나로 합친다
import bmesh
for o in site.objects:
    me = o.data; k = {'Skin': .60, 'InWall': .72, 'InStair': .75, 'InObj': .7, 'Grass': .7}.get(o.name)
    if k:
        if 'custom_normal' in me.attributes: me.attributes.remove(me.attributes['custom_normal'])
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = k; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.join_triangles(bm, faces=[f for f in bm.faces if len(f.verts) == 3], cmp_sharp=True, cmp_uvs=o.name == 'Skin', angle_face_threshold=math.radians(12), angle_shape_threshold=math.radians(60)); bm.to_mesh(o.data); bm.free()
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in site.objects]
outward.fix(); bpy.ops.wm.usd_export(filepath=out('usdz'), selected_objects_only=True, export_materials=True, generate_preview_surface=True, export_textures_mode='NEW', convert_world_material=False, root_prim_path='/DDP'); say('usdz', os.path.getsize(out('usdz')))
