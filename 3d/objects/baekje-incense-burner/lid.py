"""뚜껑: 다섯 켜로 겹친 산. 켜마다 둘레를 편 그림(가로 둘레, 세로 높이)에 봉우리 선을 긋고, 그 선까지의 거리로 얇은 산잎을 세운다.
길이는 mm, 뚜껑의 아랫면이 y=0, 정면(봉황의 앞)이 +z, 각도는 +z에서 +x 쪽으로 잰다"""
from forge import *
DOME = np.array([(0, 90.5), (15, 90.0), (30, 87.6), (50, 81.5), (70, 72.5), (90, 61), (105, 50.5), (118, 40), (126, 32), (132, 23.5), (139, 16.4), (150, 13.8), (162, 14.6), (175, 17)], float)
def dome(y): return np.interp(y, *spline(DOME, 12).T)
# 켜: 둘레 반지름, 아래와 위의 반지름(높이, 반지름), 골의 높이, 봉우리(각도, 끝 높이, 반너비, 기울기). 이름이 큰/작은
def _tiers():
    r = np.random.default_rng(1993); T = []; j = lambda a: r.uniform(-a, a)
    big, small = 0, 0
    t = [(36 * i + j(2.5), 57 + j(4.5), 9.0 + j(1.2), j(4.5)) for i in range(10)]; s = [(36 * i + 18 + (-1) ** i * (6 + j(1.5)), 33 + j(3.5), 4.6 + j(.5), j(1.6)) for i in range(10)] + [(36 * i + 18 + (1 if i % 2 else -1) * -7.5, 30 + j(2), 3.6, j(1)) for i in (1, 4, 6, 9)]
    T.append(dict(R=91., rad=[(0, 86), (16, 91.2), (30, 92.4), (62, 92.0)], valley=22.5, big=t, small=s)); big += 10; small += 14
    t = [(18 + 72 * i + j(3), 95 + j(4), 8.8 + j(1), j(5)) for i in range(5)]; s = [(54 + 72 * i + j(3), 80 + j(4), 7.2 + j(.8), j(4)) for i in range(5)] + [(36 * i + (-1) ** i * (5 + j(2)), 58 + j(4), 4.6 + j(.5), j(1.5)) for i in range(10)]
    T.append(dict(R=81., rad=[(18, 84), (40, 85.2), (60, 83.2), (100, 77.5)], valley=49., big=t, small=s)); big += 5; small += 15
    t = [(72 * i + j(4), 118 + j(3), 7.6 + j(.8), j(3.5)) for i in range(5)]; s = [(72 * i + 36 + j(5) + 13 * e, 98 + j(5), 5. + j(.6), j(1.6)) for i in range(5) for e in (-1, 1)]
    T.append(dict(R=65., rad=[(50, 76), (75, 72.2), (90, 67), (124, 59)], valley=84., big=t, small=s)); big += 5; small += 10
    t = [(36 + 72 * i + j(2), 143 + j(2), 5.6 + j(.3), j(1.2)) for i in range(5)]; s = [(72 * i + (-1) ** i * 12, 119 + j(2), 3.8, j(.8)) for i in range(5)]
    T.append(dict(R=49., rad=[(85, 58), (100, 54.6), (118, 50.5), (148, 47.5)], valley=109., big=t, small=s)); big += 5; small += 5
    s = [(72 * i + 36, 172.5 + j(1.5), 7.4, j(1)) for i in range(5)]
    T.append(dict(R=17., rad=[(125, 19), (138, 16.6), (152, 16.4), (164, 18.2), (178, 21.6)], valley=149., big=[], small=s)); small += 5
    assert (big, small) == (25, 49), (big, small); return T
TIERS = _tiers(); HOLES_UP = [(12, 105.5, 2.55), (62, 106, 2.32), (131, 104, 4.2), (224, 104, 4.38), (301, 106.5, 2.33)]; HOLES_LOW = [(35, 67, 4.2), (107, 69, 3.6), (180, 66, 4.47), (253, 69, 2.6), (325, 67, 3.9)]   # 구멍: 각도, 높이, 반지름(실측 지름에 맞춤)
def ridge(t, n=2600):                                                   # 켜의 봉우리 선 (둘레 mm, 높이)
    R = t['R']; u = np.linspace(-pi * R, pi * R, n, endpoint=False); y = np.full(n, t['valley']); lean = np.zeros(n); W = 2 * pi * R; rr = np.random.default_rng(int(R)); ph = rr.uniform(0, 6.28, 4); y = y + 1.6 * np.sin(u / R * 7 + ph[0]) + 1.1 * np.sin(u / R * 11 + ph[1])
    top = np.zeros(n)
    for (a, h, w, l) in t['big'] + t['small']: x = (u - np.radians((a + 180) % 360 - 180) * R + W / 2) % W - W / 2; g = np.abs(x) / w; b = (1 + g ** 2.35) ** -1.12; H = (h - t['valley']) * b; k = 4.; m = np.maximum(top, H) + np.maximum(k - np.abs(top - H), 0) ** 2 / (4 * k) * (np.minimum(top, H) > .3); lean += l * b ** 1.5 * (h > 0); top = m
    y = y + top; return u + lean + .7 * np.sin(y * .28 + ph[2]) * ss(t['valley'], t['valley'] + 14, y), y, top
def tier(i, s=.2):
    t = TIERS[i]; R = t['R']; u, y, top = ridge(t); W = 2 * pi * R; w = int(round(W / s)); s = W / w; y0 = t['rad'][0][0] - 4; h = int((y.max() + 6 - y0) / s) + 2; P = np.column_stack([u, y]); P = np.vstack([P, P[:1] + (W, 0)]); g = lines([P], -pi * R, y0, s, w, h, wrap=True, open=True); U, Yy = np.meshgrid(g['X'], g['Y'])
    o = np.argsort(u); e = np.interp(g['X'], u[o], y[o], period=W); ins = np.zeros((h, w), bool); q = np.round((P[:, 0] + pi * R) / s).astype(int)
    # 선 아래인지: 세로로 훑으며 만나는 횟수를 센다(봉우리가 기울어 선이 되돌아갈 수 있다)
    cnt = np.zeros((h + 1, w), int)
    for k in range(len(P) - 1):
        a, b = (P[k, 0] + pi * R) / s, (P[k + 1, 0] + pi * R) / s; sg = 1 if b > a else -1; lo, hi = (a, b) if b > a else (b, a)
        for c in range(int(np.ceil(lo)), int(np.ceil(hi))): f = (c - a) / (b - a); yy = P[k, 1] + (P[k + 1, 1] - P[k, 1]) * f; cnt[np.clip(int(np.ceil((yy - y0) / s)), 0, h), c % w] += sg
    ins = (np.cumsum(cnt, 0)[:h] <= 0); d = np.maximum(np.where(ins, -g['d'], g['d']), (t['rad'][0][0] + (3 if i == 0 else 0) - Yy)).astype(f32); rad = np.interp(g['Y'], *spline(t['rad'], 10).T); v = -d; pk = np.interp(g['X'], u[o], top[o], period=W); small = i == 4
    rm = np.repeat(rad[:, None], w, 1) + (1.7 * ss(0, 26, pk) * ss(t['rad'][1][0], t['valley'] + 8, g['Y'])[:, None] + .5 * np.sin(np.round(R / 9) * U / R + 1.3 * i) * np.sin(Yy / 11)) * (0 if small else 1) - 1.1 * ss(0, 10, v) * ss(34, 10, v) * (0 if small else 1)
    th = (.62 + (1.5 if small else 1.9) * ss(0, 15, v)); lip = .62 * np.exp(-((v - .75) / .62) ** 4) - .10 * np.exp(-((v - 1.9) / .45) ** 2) + .16 * np.exp(-((v - 3.6) / .5) ** 2); lip = lip * (.8 if small else 1); t.update(d=d, arc=g['arc'], rm=rm.astype(f32), th=th.astype(f32), front=lip.astype(f32), y0=y0, s=s, w=w, h=h); return t
def build(): [tier(i) for i in range(5)]
def surf(a, y, i=None):                                                 # 각도와 높이에서 가장 바깥 겉면의 반지름과 켜
    a = np.radians(a); best = (float(dome(y)), -1)
    for k, t in enumerate(TIERS):
        if i is not None and k != i: continue
        x = ((a + pi) % (2 * pi)) * t['R'] / t['s']; j = (y - t['y0']) / t['s']
        if 0 <= j < t['h'] - 1: d, r = t['d'][int(j), int(x) % t['w']], t['rm'][int(j), int(x) % t['w']] + t['th'][int(j), int(x) % t['w']]; best = (float(r), k) if d < 0 and (r > best[0] or i is not None) else best
    return best
def frame(a, y, lift=0., i=None):                                       # 겉면 위의 자리: 옮김과 축(오른쪽, 면을 따라 위, 바깥)
    R = np.radians(a); f = lambda da, dy: (lambda q, r: V(np.sin(q) * r, y + dy, np.cos(q) * r))(R + np.radians(da), surf(a + da, y + dy, i)[0]); p = f(0, 0); up = V(0, 1, 0); q = f(0, 3.) - f(0, -3.) ; q = q if np.linalg.norm(q) < 11 else up * 6; yv = unit(unit(q) + up * .8); xv = V(np.cos(R), 0, -np.sin(R)); zv = np.cross(xv, yv); return p + zv * lift, np.column_stack([xv, yv, zv])
def lid():
    c = Clay(2.); D = spline(DOME, 12); wall = 2.9; inn = np.array([(y, max(r - wall - (.8 if y < 60 else 0), 9.1 if y > 158 else 7.2)) for y, r in D if y > .2]); prof = np.vstack([[[90.6, 0]], D[:, ::-1][1:], [[13, 176]], [[9.1, 176]], inn[::-1, ::-1], [[86.6, 0]], [[86.4, -5]], [[88.2, -5]], [[88.4, 0]]]); prof = prof[np.r_[True, np.linalg.norm(np.diff(prof, axis=0), axis=1) > 1e-6]]
    hollow = np.vstack([[[0, -12]], [[86.6, -12]], [[86.6, 0]], inn[:, ::-1], [[9.1, 180]], [[0, 180]]])
    c.lathe([prof], .15, k=.1)
    for t, k in zip(TIERS, (2.2, 2.4, 2.2, 1.8, 1.2)): c.polar(t['d'], t['rm'], t['th'], t['front'], t['R'], t['y0'], t['s'], rd=.35, k=k)
    band = lambda y0, y1, r, q: np.array([[r - 6, y0], [r, y0], [r + .0, y1], [r - 6, y1]]); c.lathe([np.array([[84, 0], [92.6, 0], [93.4, .5], [93.4, 1.5], [92.5, 2.1], [92.4, 12.4], [93.2, 13.0], [93.2, 14.2], [92.2, 14.9], [84, 14.9]])], .12, k=.25)   # 아가리 띠: 위아래 도드라진 줄 사이에 덩굴무늬
    c.lathe([hollow], .15, k=.3, op=SUB)
    for a, y, r in HOLES_UP + HOLES_LOW:                                # 연기 구멍. 넓힌 것은 끌로 쪼아 둥글지 않다
        A = np.radians(a); p = V(np.sin(A), 0, np.cos(A)); s0 = float(dome(y)); q = np.random.default_rng(a); c.cone(p * (s0 - 9) + (0, y - 1, 0), p * (s0 + 18) + (0, y + 1.5, 0), r, r, k=.5, op=SUB)
        if r > 2.7: [c.cone(p * (s0 - 7) + (0, y, 0) + e, p * (s0 + 12) + (0, y + 1, 0) + e, r * .45, r * .55, k=.3, op=SUB) for e in (np.cross(p, (0, 1, 0)) * np.cos(b) * r * .62 + V(0, np.sin(b) * r * .62, 0) for b in q.uniform(0, 6.28, 5))]
    c.noise(.14, .22, 7); return c
def engrave(P):                                                         # 점마다 새김 좌표: 봉우리 선을 따라간 길이, 선에서 안쪽으로의 거리, 세기
    a = np.arctan2(P[:, 0], P[:, 2]); r = np.hypot(P[:, 0], P[:, 2]); o = np.zeros((len(P), 3), f32); best = np.full(len(P), .9)
    for t in TIERS:
        x = ((a + pi) * t['R'] / t['s']).astype(int) % t['w']; j = ((P[:, 1] - t['y0']) / t['s']).astype(int); ok = (j >= 0) & (j < t['h']); j = np.clip(j, 0, t['h'] - 1); e = np.abs(r - t['rm'][j, x] - t['th'][j, x] - t['front'][j, x]); m = ok & (e < best) & (t['d'][j, x] < .3); best = np.where(m, e, best); o[m, 0] = t['arc'][j, x][m]; o[m, 1] = -t['d'][j, x][m]; o[m, 2] = 1
    return o
