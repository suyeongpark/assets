"""수수호를 감아 오르는 용의 돋을새김을 그려 web/src/dragon.webp(법선)와 dragon_h.webp(높이)로 저장한다.
   python3 dragon.py          (PX=9 python3 dragon.py 미리보기.png 이면 작게 그려 빛을 비춘 그림만 낸다)
원통을 편 면(둘레 117.2 × 높이 231.8cm)에 획과 덩어리를 차례로 얹어 높이를 만든다. numpy, scipy, Pillow가 필요하다.
용의 자세와 짜임은 1536년 창경궁 자격루의 수수호를 따랐고, 모양은 모두 이 스크립트에서 새로 그렸다."""
import math, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); W, H = 117.2, 231.8; PX = float(os.environ.get('PX', 2048 / W)); NX, NY = round(W * PX), round(H * PX); PXY = NY / H
Z = np.zeros((NY, NX), 'f4'); rng = np.random.default_rng(1434)          # 높이(cm). 0행이 맨 위
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def spline(P, step=.12):                                               # 점들을 지나는 매끈한 곡선. 한 점은 (x, y, 반지름)
    P = np.array(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]; n = max(2, int(np.hypot(*(c - b)[:2]) / step)); t = np.linspace(0, 1, n, endpoint=False)[:, None]
        o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.vstack(o + [P[-1:]])
def near(C, out):                                                       # 곡선 둘레의 화소마다: 자리, 곡선을 따라간 길이, 옆으로 벗어난 거리(왼쪽이 +), 그 자리의 반지름
    C = np.asarray(C); r = C[:, 2]; m = r.max() + out; x0, x1 = C[:, 0].min() - m, C[:, 0].max() + m; y0, y1 = max(0, C[:, 1].min() - m), min(H, C[:, 1].max() + m)
    X, Y = np.meshgrid(np.arange(math.floor(x0 * PX), math.ceil(x1 * PX)), np.arange(max(0, int(NY - y1 * PXY)), min(NY, int(NY - y0 * PXY) + 1))); x, y = (X + .5) / PX, H - (Y + .5) / PXY
    co = cKDTree(C[::4, :2]).query(np.stack([x.ravel()[::1], y.ravel()], 1), distance_upper_bound=m * 1.05 + .5)[0] < m; X, Y, x, y = (q.ravel()[co] for q in (X, Y, x, y))
    d, i = cKDTree(C[:, :2]).query(np.stack([x, y], 1)); T = np.gradient(C[:, :2], axis=0); T /= np.hypot(*T.T)[:, None] + 1e-9; S = np.r_[0, np.cumsum(np.hypot(*np.diff(C[:, :2], axis=0).T))]
    dx, dy = x - C[i, 0], y - C[i, 1]; sg = np.where(T[i, 0] * dy - T[i, 1] * dx >= 0, 1, -1); s = S[i] + dx * T[i, 0] + dy * T[i, 1]; k = d < r[i] + out; return X[k] % NX, Y[k], s[k], (d * sg)[k], r[i][k], S[-1]
def put(X, Y, h, m, groove=.22, gap=.35, d=None):                       # 화소에 높이 h를 덮는다. m: 덮는 정도(0~1), d: 가장자리 밖으로 벗어난 거리
    if d is not None: Z[Y, X] -= groove * np.exp(-np.clip(d, 0, 9) / gap) * (d > 0) * np.clip(Z[Y, X] * 2 + .35, 0, 1)
    Z[Y, X] = Z[Y, X] * (1 - m) + h * m
def scales(s, a, p, q):                                                 # 비늘. s: 몸을 따라, a: 몸을 둘러. 끝이 꼬리 쪽을 보고 겹친다
    v = s / p; k = np.floor(v); v -= k; u = a / q + .5 * (k % 2); u = np.abs(u - np.floor(u) - .5) * 2; b = .30 + .68 * np.sqrt(np.clip(1 - u ** 2, 0, 1)); on = v < b; rim = np.exp(-((v - b + .10) / .07) ** 2) * on
    return np.where(on, .34 + .52 * (v / b), .20 + .14 * v) + .20 * rim - .26 * np.exp(-((v - b - .02) / .055) ** 2)
def rope(P, top, kind='plain', base=0, out=.9, p=2.0, groove=.22, fin=0, belly=0, flat=2.4, fade=0):
    """굵기가 변하는 줄기 하나. kind: plain, scale(비늘), hair(결), claw"""
    C = spline(P); X, Y, s, d, r, L = near(C, out + (fin and 2.6)); t = d / r; w = 1.2 / PX; m = ss(w, -w, np.abs(d) - r); c = np.sqrt(np.clip(1 - np.abs(t) ** flat, 0, 1)); hh = top * np.clip(r / max(p[2] for p in P), .35, 1)
    if fin: q = s - (np.abs(d) - r) * .8; f = q / fin; f -= np.floor(f); lim = r + .25 + 1.75 * f ** 1.5 * np.clip(r / 6, .3, 1); mf = ss(w, -w, d * fin_side(fin) - lim) * (np.sign(d) == fin_side(fin)) * (s > 2) * (s < L - 1); put(X, Y, base + .30 + .22 * f, mf * (1 - m), groove, .3, None)
    h = base + hh * c
    if kind == 'scale':
        a = np.arcsin(np.clip(t, -1, 1)) * r; z = scales(s, a, p, p * .92); lit = ss(1, .86, np.abs(t))
        if belly: b = ss(-.60, -.66, t * belly); e = s / 1.5; e -= np.floor(e); z = z * (1 - b) + b * (.75 - .75 * np.exp(-(np.minimum(e, 1 - e) / .10) ** 2) + .25 * e); h -= .30 * np.exp(-((t * belly + .63) * r / .16) ** 2)
        h += (.30 * z - .10) * lit * np.clip(p / 2, .5, 1.2)
    if kind == 'hair': h += .07 * np.sin(t * 7 + .6 * np.sin(s * .5)) * c
    if fade: m = m * ss(0, fade, s)
    put(X, Y, h, m, groove, .35, np.abs(d) - r)
fin_side = lambda f: 1 if f > 0 else -1
def blob(P, top, R, base=0, groove=.25, tex=None, smooth=True):          # 닫힌 윤곽 안을 둥글게 돋운다. R: 가장자리에서 이만큼 들어가면 가장 높다
    P = np.array(P, float)
    if smooth: Q = np.vstack([P, P[:3]]); C = spline(np.c_[Q, np.ones(len(Q))])[:, :2]; n = np.argmin(np.hypot(*(C - P[1]).T)); e = len(C) - 1 - np.argmin(np.hypot(*(C[::-1] - P[1]).T)); C = C[n:e]
    else: C = P
    x0, x1, y0, y1 = C[:, 0].min() - 2, C[:, 0].max() + 2, C[:, 1].min() - 2, C[:, 1].max() + 2; cx, cy = int(x0 * PX), int(NY - y1 * PXY); w, h = int((x1 - x0) * PX) + 2, int((y1 - y0) * PXY) + 2
    from PIL import ImageDraw
    I = Image.new('L', (w, h)); ImageDraw.Draw(I).polygon([((x * PX - cx), (NY - y * PXY - cy)) for x, y in C], fill=1); M = np.asarray(I) > 0; di = nd.distance_transform_edt(M) / PX; do = nd.distance_transform_edt(~M) / PX
    yy, xx = np.nonzero((do < 1.6) & (np.arange(h)[:, None] + cy >= 0) & (np.arange(h)[:, None] + cy < NY)); d = np.where(M, -di, do)[yy, xx]; k = np.clip(di[yy, xx] / R, 0, 1); z = base + top * np.sqrt(1 - (1 - k) ** 2)
    x, y = (xx + cx + .5) / PX, H - (yy + cy + .5) / PXY
    if tex: z = z + tex(x, y, di[yy, xx])
    put((xx + cx) % NX, yy + cy, z, ss(.6 / PX, -.6 / PX, d), groove, .3, d)
def ball(x, y, r, top, base=0, spiral=0, groove=.25):
    def f(a, b, d): q = np.hypot(a - x, b - y) / r; th = np.arctan2(b - y, a - x); return -.16 * np.exp(-(((q * spiral - th / 6.2832) % 1 - .5) / .13) ** 2) * (q < .93) if spiral else 0
    blob([(x + r * math.cos(t), y + r * math.sin(t)) for t in np.linspace(0, 6.2832, 40, endpoint=False)], top, r, base, groove, f, False)
def lock(x, y, ang, n, L, spread, w=.75, top=.55, curl=1, base=.15):        # 여러 가닥의 털(갈기, 팔꿈치 털, 수염)
    for i in range(n):
        k = (i / max(1, n - 1) - .5) * 2; a = ang + k * spread; l = L * (1 - .28 * k * k) * rng.uniform(.88, 1.08); P = []
        for j in range(7): t = j / 6; b = a + curl * (.45 * math.sin(t * 5.2 + k * 1.1)); P.append((x - math.sin(ang) * k * w * n * .42 + math.cos(b) * l * t, y + math.cos(ang) * k * w * n * .42 + math.sin(b) * l * t, max(.10, w * (1 - t ** 1.6) * (1 + .5 * math.sin(t * 3.1)))))
        rope(P, top, 'hair', base + .10 * (i % 2), .5, groove=.18)
def paw(x, y, ang, S=1, flip=1):                                          # 발. 손목 자리와 뻗은 방향. 발가락 다섯
    for k, l in ((-2.75, 6.6), (-1.25, 8.0), (-.42, 8.8), (.42, 8.6), (1.3, 7.4)):
        a = ang + k * .80 * flip; c, s = math.cos(a), math.sin(a); n = (-s * flip, c * flip); l *= S; q = lambda t, o, r: (x + c * l * t + n[0] * o * S, y + s * l * t + n[1] * o * S, r * S)
        rope([q(.05, 0, 1.0), q(.3, .5, 1.12), q(.52, .75, .95), q(.76, .45, 1.10), q(.9, .15, .95)], .82, 'plain', .12, .6)
        for t in (.36, .5, .64): rope([q(t, -.25, .16), q(t + .01, 1.2, .16)], .05, base=.86, out=.1, groove=0)
        rope([q(.86, .25, .85), q(1.0, .05, .62), q(1.13, -.55, .34), q(1.2, -1.25, .08)], .9, 'plain', .22, .5, groove=.3)
    ball(x, y, 2.1 * S, .85, .18)
def leg(P, ang, S=1, flip=1, tuft=None):
    rope([(x, y, r * S) for x, y, r in P], .98, 'scale', .05, p=2.0, fade=3.5); paw(*P[-1][:2], ang, S, flip)
    if tuft: lock(*tuft, 6, 11 * S, .34, .62)
def cloud(x, y, S=1, flip=1, seed=0):                                       # 여의두 구름: 말린 머리 셋과 흐르는 꼬리
    r = np.random.default_rng(seed); f = flip
    for a, b, l in ((x + 2.2 * f * S, y - 1.4 * S, 9), (x - 2 * f * S, y - 1.8 * S, 6.5), (x + 1.2 * f * S, y + 1.5 * S, 5)):
        g = 1 if a > x else -1; k = r.uniform(.8, 1.15) * S; rope([(a, b, 1.25 * k), (a + 2.4 * g * k, b - .7 * k, 1.2 * k), (a + 4.6 * g * k, b + .5 * k, .95 * k), (a + (l - 2) * g * k, b - .3 * k, .62 * k), (a + l * g * k, b + .9 * k, .10)], .42, base=.05, groove=.14)
    blob([(x + dx * f * S, y + dy * S) for dx, dy in ((-3.4, -1.4), (-3.9, .3), (-2.7, 1.5), (-1.5, 1.6), (-1.0, 2.9), (.5, 3.4), (1.8, 2.6), (1.9, 1.5), (3.2, 1.3), (4.1, .1), (3.4, -1.5), (1.6, -1.9), (0, -1.5), (-1.7, -2.0))], .50, 1.0, .08)
    for dx, dy, q in ((-2.2, -.1, 1), (.3, 1.6, -1), (2.4, -.2, 1)): ball(x + dx * f * S, y + dy * S, 1.25 * S, .30, .42, 1.6 * q * f, .12)
def flame(P, w=1.0, top=.45): rope([(x, y, max(.1, w * 1.2 * ((i / (len(P) - 1)) * 3 + .12 if i / (len(P) - 1) < .29 else 1.28 * (1 - (i / (len(P) - 1)) ** 1.8)))) for i, (x, y) in enumerate(P)], top, 'hair', .05, groove=.15)

# ── 바탕: 거푸집에서 나온 쇳물의 결
def noise(p, seed):
    g = np.random.default_rng(seed).random((max(2, round(H / p)), max(2, round(W / p)))); g = np.c_[g, g[:, :3]]; y, x = np.mgrid[0:NY, 0:NX].astype('f4'); return nd.map_coordinates(g, [y / NY * (g.shape[0] - 1), x / NX * (g.shape[1] - 3)], order=2 if p > 1 else 1, mode='nearest').astype('f4') - .5

# ── 구름을 먼저 깔고 용을 얹는다
for i, (x, y, S, f) in enumerate(((91, 197, 1.35, -1), (9, 153.5, 0, -1), (112, 154, 1.25, 1), (11, 187, 1.5, 1), (30, 112, 1.35, 1), (93, 74, 1.4, -1), (7, 62, 1.35, 1), (61, 80, 1.1, -1), (88, 27, 1.45, 1), (31, 24.5, 1.25, -1), (112, 46, 1.2, -1), (60, 25, 1.0, 1), (5, 107, 1.1, -1), (74, 133, 1.0, 1), (108, 97, .9, 1), (8, 29, 1.1, 1), (91, 104, 1.15, -1), (45, 97, .9, 1), (30, 63, .95, -1))):
    if S: cloud(x, y, S, f, i)
# 어깨와 다리에서 뻗는 불꽃
for P in (((38, 160), (30, 165), (24, 172), (15, 171), (8, 177), (-2, 174)), ((32, 163), (26, 172), (29, 181), (22, 189), (25, 199)), ((25, 170), (17, 174), (17, 180), (10, 180)), ((41, 158), (33, 157), (26, 161), (18, 159), (12, 164)), ((84, 158), (91, 161), (98, 157), (105, 163), (112, 161)), ((88, 159), (95, 166), (103, 166)), ((74, 80), (68, 86), (71, 93), (64, 99), (66, 106)), ((70, 84), (62, 86), (58, 92), (50, 92)), ((14, 118), (20, 112), (17, 105), (23, 99))): flame(P, 1.25, .5)
# 몸통. 머리 밑에서 오른쪽 뒤로 돌아 나와 앞을 가로지르고, 아래에서 휘감아 꼬리로 끝난다
B = [(55, 172, 5.4), (50, 163, 6.0), (51, 152, 7.2), (47, 141, 8.0), (35, 137, 8.2), (20, 143, 8.0), (4, 148, 7.9), (-10, 145, 7.8), (-23, 134, 7.8), (-35, 119, 7.9), (-48, 104, 7.9), (-62, 94, 7.7), (-78, 91, 7.4), (-93, 87, 6.9), (-103, 75, 6.4), (-105, 60, 5.9), (-98, 46, 5.4), (-85, 39, 4.9), (-72, 44, 4.3), (-62, 54, 3.7), (-50, 55, 3.1), (-41, 47, 2.5), (-32, 42, 1.8), (-22, 45, 1.0)]
Bk = lambda i, j: [(x, y, r) for x, y, r in B[i:j]]
# 꼬리 끝의 불꽃 털
lock(-22 + W, 45, .35, 7, 11, .6, .8)
leg([(-66, 92, 5.4), (-70, 80, 4.9), (-62, 71, 4.0), (-53, 70, 3.0), (-46, 75, 2.3)], .55, 1, 1, (-63, 68, 3.7))     # 뒷다리(뒤쪽)
leg([(4, 146, 5.2), (-4, 134, 4.6), (4, 126, 3.8), (14, 125, 2.9), (22, 129, 2.2)], .35, .95, 1, (3, 124, 3.6))      # 앞다리(뒤쪽)
rope([(x, y, r * 1.1) for x, y, r in B], 1.15, 'scale', .06, p=3.0, fin=-3.8, belly=-1)
leg([(-83, 91, 5.6), (-92, 78, 5.2), (-86, 66, 4.3), (-77, 62, 3.2), (-69, 57, 2.4)], -.55, 1.05, -1, (-88, 65, 3.4))   # 뒷다리(앞쪽)
leg([(50, 143, 5.6), (62, 142, 5.2), (72, 149, 4.2), (78, 159, 3.1), (82, 168, 2.4)], 1.15, 1.08, 1, (72, 146, -1.1))    # 앞다리. 여의주를 잡으려 뻗는다

# ── 머리. 오른쪽을 본다
hx, hy, K = 60, 181, 1.18; q = lambda *P: [(hx + x * K, hy + y * K, *(v * K for v in r)) for x, y, *r in P]
lock(*q((-6, 3))[0], 2.2, 12, 27, .40, .80, .62, .55); lock(*q((-6, -1))[0], 2.85, 9, 20, .34, .85, .6, .6); lock(*q((-5, -5))[0], 3.5, 7, 13, .36, .8, .55, .7); lock(*q((-1.5, -9))[0], -1.9, 6, 10, .5, .7, .5, .7)
rope(q((-7, 5, .95), (-12, 7.6, 1.0), (-17, 7.0, .85), (-21.5, 9.6, .6), (-24, 13.6, .15)), .75, 'hair', .35)                              # 뿔
rope(q((-5.5, 7, 1.0), (-9.5, 11, 1.0), (-14.5, 12.4, .85), (-18, 16.5, .6), (-19, 21, .15)), .85, 'hair', .4)
blob(q((-9, 4), (-10, -2), (-8, -7.5), (-3, -10), (2, -9.4), (5, -6.4), (3, -2), (-2, 3)), .95, 3.4, .30)                                       # 뺨과 목
blob(q((-1, -6.4), (3, -9.6), (9, -9.6), (14, -6.6), (15.4, -3.6), (13.6, -2.9), (10, -4.9), (5, -4.6), (1, -2.6)), .80, 1.5, .45)                      # 아래턱
blob(q((1, -2.8), (5, -4.2), (10, -4.4), (13.6, -2.6), (14.5, .8), (9, 1.0), (3, 1.2)), .10, .8, .30, .1)                                              # 벌린 입속
rope(q((3, -2.6, 1.0), (7, -3.4, 1.0), (10.5, -2.6, .85), (13, -.8, .6), (14.6, -1.2, .15)), .5, base=.36)                                               # 혀
for i, x in enumerate((8.4, 10.2, 11.9, 13.4)): rope(q((x, -5.0 + i * .5, .52), (x + .1, -3.8 + i * .5, .38), (x + .25, -2.7 + i * .5 + (i == 3) * .9, .08)), .55, base=.62, groove=.2)
blob(q((-8, 6), (-5.5, 9.4), (-.5, 9.6), (3, 7.4), (7, 6.0), (11, 6.6), (14.6, 9.4), (18.2, 8.8), (19, 5.6), (17, 3.0), (14.6, 1.0), (10, .8), (5, 1.4), (1, .2), (-2, -2.4), (-6, -1.0)), 1.05, 3.0, .50)  # 위턱과 이마
rope(q((1, -.6, .55), (5, .7, .6), (10, .2, .62), (14.4, .6, .62), (17.6, 2.8, .5), (18.8, 5.0, .2)), .45, base=1.0, groove=.2)                                # 입술
for x, y, l in ((16.2, 1.2, 4.4), (13.4, .3, 2.2), (11.4, .1, 2.0), (9.4, .2, 1.9), (7.4, .6, 1.7)): rope(q((x, y, .62), (x + .25, y - l * .5, .46), (x - .1, y - l, .08)), .6, base=.72, groove=.22)
ball(*q((16.4, 6.6))[0], 2.1 * K, .60, 1.0, 1.7); ball(*q((13.6, 7.6))[0], 1.35 * K, .5, .95, -1.4)                                                          # 콧방울
for x in (4.6, 7.2, 9.6): rope(q((x, 2.4, .3), (x + 1.4, 3.9, .34), (x + 2.0, 5.6, .2)), .25, base=1.32, out=.3, groove=.12)                               # 콧잔등의 주름
rope(q((-3.4, 4.4, .5), (-.8, 6.9, .62), (2.4, 6.6, .62), (4.6, 4.2, .4)), .5, base=1.25); ball(*q((.8, 4.1))[0], 2.0 * K, .85, 1.18)                               # 눈
ball(*q((1.35, 4.2))[0], .72 * K, .12, 1.98, 0, .55); rope(q((-2.4, 2.8, .3), (.6, 1.7, .42), (3.6, 2.7, .3)), .35, base=1.28)
for i in range(6): a = 2.5 - i * .32; rope(q((-1.6 + i * 1.05, 7.0 - abs(i - 2.5) * .28, .72), (-1.6 + i * 1.05 + math.cos(a) * 2.6, 7 + math.sin(a) * 2.6, .6), (-1.6 + i * 1.05 + math.cos(a + .5) * 4.6, 7 + math.sin(a + .5) * 4.6, .1)), .5, 'hair', 1.05)   # 눈썹
for i in range(8): a = -2.55 + i * .235; ball(*q((-1.0 + math.cos(a) * 7.6, .6 + math.sin(a) * 7.4))[0], 1.18 * K, .48, .92, 1.2, .2)                          # 뺨의 둥근 비늘
rope(q((-4.5, .8, 1.2), (-8.0, 1.9, 1.5), (-11.5, .6, 1.1), (-14, 1.8, .15)), .62, 'hair', .85)                                                                 # 귀
lock(*q((12.5, -7.6))[0], -1.35, 6, 9.5, .34, .6, .5, .9, .4)                                                                                               # 턱수염
rope(q((17.2, 8.4, .42), (20.4, 12.4, .42), (18.4, 16.4, .36), (21.6, 20.0, .28), (19.6, 24, .1)), .55, base=.12); rope(q((14.8, 9.2, .4), (15.4, 13, .4), (12.0, 16.4, .34), (13.6, 20.6, .26), (10.8, 24, .1)), .55, base=.12)   # 수염
# 여의주
ball(98, 181, 4.3, 1.0, .1, 2.6)
for P in (((94, 179), (90, 176), (88, 179), (85, 177)), ((95, 184), (91, 188), (93, 192), (89, 196)), ((102, 183), (107, 188), (105, 193), (111, 197)), ((102, 179), (108, 178), (111, 182), (117, 180)), ((98, 176), (99, 171), (103, 169), (102, 164))): flame(P, .85)

# ── 위아래 띠
y = H - (np.arange(NY) + .5) / PXY; x = (np.arange(NX) + .5) / PX; X, Y = np.meshgrid(x, y); keep = ss(18.2, 18.8, Y) * ss(206.8, 206.2, Y); Z *= keep
ring = lambda c, w, h: h * np.sqrt(np.clip(1 - ((Y - c) / w) ** 2, 0, 1))
Z += ring(18, .9, .55) + ring(16.4, .45, .25) + ring(207, .9, .55) + ring(220.2, .5, .28) + ring(230.4, 1.4, .75) + ring(228.2, .4, .2)
n = 24; p = W / n; u = (X / p) % 1 - .5; bar = np.maximum(np.abs(u) * p - 1.62, np.abs(Y - 213.6) - 4.9); Z += .30 * ss(.10, -.10, np.abs(bar) - .22) + .10 * ss(0, -.5, bar)                    # 칸
u2 = ((X / p + .5) % 1 - .5) * p; k = (218.4 - Y) / 6.6; wv = .62 * np.sqrt(np.clip(1 - (2 * k - 1) ** 2, 0, 1)) * (1 - .5 * k) * (1 + .35 * np.cos(k * 19)); Z += .42 * np.sqrt(np.clip(1 - (u2 / np.maximum(wv, .05)) ** 2, 0, 1)) * (k > 0) * (k < 1)  # 드리운 구슬 꾸미개
b = ((X / (W / 96)) % 1 - .5) * W / 96; Z += .30 * np.sqrt(np.clip(1 - (b ** 2 + (Y - 219.0 - .0) ** 2 * 1.6) / .30, 0, 1)) * (np.abs(Y - 219) < .7)
m = 16; p = W / m
for i in range(m):                                                            # 여의두와 구름이 이어진 띠
    cx = (i + .5) * p
    for g in (-1, 1): rope([(cx + g * .2, 222.2, .30), (cx + g * 2.4, 222.6, .36), (cx + g * 3.4, 224.6, .36), (cx + g * 2.4, 226.6, .34), (cx + g * .9, 226.0, .30), (cx + g * 1.0, 224.6, .24), (cx + g * 1.9, 224.6, .16)], .36, base=.02, out=.3, groove=.05)
    ball(cx, 224.4, .62, .32, .02, 0, .05); ball(cx + p / 2, 224.4, .85, .3, .02, 1.3, .05)
Z += noise(9, 1) * .10 + noise(2.2, 2) * .035 + noise(.35, 3) * .016
Z = nd.gaussian_filter(Z, .035 * PX, mode=('nearest', 'wrap')).astype('f4'); Z = np.maximum(Z, -.25)
gy, gx = np.gradient(np.pad(Z, ((0, 0), (1, 1)), 'wrap')); nx, ny = -gx[:, 1:-1] * PX, gy[:, 1:-1] * PXY                                      # 기울기(오른쪽, 위쪽)

if len(sys.argv) > 1:
    L = np.array([-.55, .6, .58]); L /= np.linalg.norm(L); l = np.sqrt(1 + nx ** 2 + ny ** 2); s = np.clip((nx * L[0] + ny * L[1] + L[2]) / l, 0, 1); cav = np.clip(1 + (Z - nd.gaussian_filter(Z, .8 * PX)) * .8, .4, 1.4); Image.fromarray((np.clip((.10 + .95 * s) * cav, 0, 1) * 255).astype('u1')).save(sys.argv[1]); print(Z.min(), Z.max()); sys.exit()
enc = lambda a: (np.clip(a / (1 + np.abs(a)) * .5 + .5, 0, 1) * 255 + .5).astype('u1')                                                              # 기울기 g를 g/(1+|g|)로 눌러 담는다
big = lambda a: np.asarray(Image.fromarray(a).resize((2048, 4096), Image.BICUBIC)); I = Image.fromarray(np.hstack([big(enc(nx)), big(enc(ny))])); I.convert('RGB').save(HERE + '/web/src/dragon.webp', quality=90, method=6)
lo, hi = -.3, 2.4; h = Image.fromarray(((np.clip((nd.gaussian_filter(Z, .16 * PX) - lo) / (hi - lo), 0, 1)) * 255 + .5).astype('u1')).resize((512, 1024), Image.LANCZOS); h.convert('RGB').save(HERE + '/web/src/dragon_h.webp', quality=95, method=6)
print('높이', Z.min(), Z.max(), [os.path.getsize(f'{HERE}/web/src/{n}.webp') for n in ('dragon', 'dragon_h')])
