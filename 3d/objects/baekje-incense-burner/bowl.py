"""몸체: 연꽃. 위에서부터 세 켜, 켜마다 여덟 잎. 잎끝은 밖으로 젖혀지고 가장자리에 잔금을 새겼다. 몸체의 윗면이 y=0"""
from forge import *
PROF = np.array([(0, 91.5), (-14, 91.3), (-27, 90.0), (-41, 86.2), (-55, 79.2), (-68, 69.0), (-79.5, 55.6), (-88.5, 39.5), (-94.8, 21), (-97.5, 0)], float)
SP = spline(PROF, 14); SL = np.r_[0, np.cumsum(np.linalg.norm(np.diff(SP, axis=0), axis=1))]
prof = lambda t: np.stack([np.interp(t, SL, SP[:, 0]), np.interp(t, SL, SP[:, 1])], -1)     # 아가리에서 겉면을 따라 내려간 길이 -> (높이, 반지름)
# 켜: 잎의 각도, 끝(내려간 길이), 뿌리, 반각, 젖혀지는 높이
ROWS = [dict(a0=0., top=17.5, bot=78., half=22.5, flare=10.), dict(a0=22.5, top=46., bot=110., half=22.5, flare=10.5), dict(a0=0., top=80., bot=132., half=22.2, flare=8.)]
def petal(r, s=.2):                                                     # 잎 하나의 그림: 가로는 각도, 세로는 내려간 길이. 끝은 둥글고 가운데가 살짝 뾰족하다
    # 잎의 윤곽을 (각도 비율 -1~1, 0~1)로 짓고 실제 길이로 거리를 잰다
    t = np.linspace(0, 1, 60); f = np.clip(1 - (1 - t) ** 2.7, 0, 1) ** .43; L = r['bot'] - r['top']; mid = r['top'] + L * .42; R = prof(np.array(mid))[1] * np.radians(r['half']); x = f * R * (1 - .10 * ss(.5, 1, t)) ; y = -r['top'] - L * t * .98 + 1.1 * np.exp(-(x / (R * .11)) ** 2) - .0; right = np.stack([x, y], 1); return np.vstack([right, right[::-1] * (-1, 1)]), R
def bowl():
    c = Clay(1.6); wall = 3.0; out = SP[:, ::-1]; inn = np.array([(max(r - wall, 0), y + (0 if y > -60 else wall * .75 * ss(-60, -97, y))) for y, r in SP]); inn[-1, 0] = 0
    c.lathe([np.vstack([out, [[0, -97.5]], [[0, -94.6]], inn[::-1]])], .15, k=.1)
    c.lathe([np.array([[84, 0], [92.2, 0], [93.2, -.7], [93.2, -1.8], [92.4, -2.4], [92.3, -13.2], [93.2, -13.8], [93.2, -15], [92.2, -15.6], [86, -15.6]])], .12, k=.25)
    for r in ROWS[::-1]:
        o, R = petal(r); m = outline([o], .18, 3); X, Y = np.meshgrid(m['X'], m['Y']); v = -m['d']; r.update(m=m, R=R)
        # 켜마다 여덟 잎을 둘레를 편 그림 하나에 담는다
        Rm = R / np.radians(r['half']); W = 2 * pi * Rm; w = int(round(W / .2)); s = W / w; h = int((r['bot'] - r['top'] + 8) / s) + 2; y0 = -r['bot'] - 3; U = (np.arange(w) * s - pi * Rm); Yy = y0 + np.arange(h) * s; a = np.degrees(U / Rm) - r['a0']; loc = (a + 22.5) % 45 - 22.5; lx = np.radians(loc) * Rm
        ix = np.clip((lx - m['x0']) / m['s'], 0, m['d'].shape[1] - 1.01); iy = np.clip((Yy - m['y0']) / m['s'], 0, m['d'].shape[0] - 1.01); g = lambda F: (lambda i, j, p, q: (F[j][:, i] * (1 - p) + F[j][:, i + 1] * p) * (1 - q) + (F[j + 1][:, i] * (1 - p) + F[j + 1][:, i + 1] * p) * q)(ix.astype(int), iy.astype(int), (ix % 1)[None], (iy % 1)[:, None]); d = g(m['d']); arc = g(m['arc']); r.update(P=dict(d=d, arc=arc, y0=y0, s=s, w=w, h=h, Rm=Rm, loc=loc))
    # 높이가 아니라 겉면을 따라간 길이로 그린 잎을 실제 높이의 그림으로 옮긴다
    for r in ROWS[::-1]:
        q = r['P']; s = .2; ytop = float(prof(np.array(r['top'] - 4.))[0]) + 2; ybot = float(prof(np.array(r['bot']))[0]) - .5; H = int((ytop - ybot) / s) + 2; ys = ybot + np.arange(H) * s; t = np.interp(-ys, -SP[:, 0], SL); rad = np.interp(-ys, -SP[:, 0], SP[:, 1]); jj = np.clip((-t - q['y0']) / q['s'], 0, q['h'] - 1.01); j = jj.astype(int); f = (jj % 1)[:, None]; G = lambda F: F[j] * (1 - f) + F[j + 1] * f; d, arc = G(q['d']), G(q['arc']); v = -d; up = (r['bot'] - t) / (r['bot'] - r['top']); x = np.abs(q['loc']) / r['half']
        fl = r['flare'] * np.maximum(0, up[:, None] - .60) ** 2.2 / .40 ** 2.2 * (1 - .42 * x[None] ** 2); belly = 1.5 * ss(-.1, .5, up)[:, None] * (1 - x[None] ** 2); rm = rad[:, None] + .4 + fl + belly - 1.7 * ss(.30, .02, up)[:, None]; slope = 1 / np.sqrt(1 + np.gradient(rad, s) ** 2)
        th = .55 + 1.0 * ss(0, 14, v); lip = .30 * np.exp(-((v - .7) / .6) ** 4); r['M'] = dict(d=d.astype(f32), arc=arc.astype(f32), rm=blur(rm.astype(f32), 3), th=th.astype(f32), front=lip.astype(f32), y0=ybot, s=s, w=q['w'], h=H, R=q['Rm'] * s / q['s'])
    for r in ROWS: m = r['M']; m['R'] = m['w'] * m['s'] / (2 * pi); c.polar(m['d'], m['rm'], m['th'], m['front'], m['R'], m['y0'], m['s'], rd=.3, k=.9)
    # 맨 아래: 잎 밑동의 둥근 고리 무늬가 놓이는 매끈한 바닥, 받침의 촉이 드는 구멍
    c.lathe([np.array([[0, -99.2], [13.5, -99.2], [15.5, -97.6], [17, -94], [0, -93]])], .12, k=.8)
    c.lathe([np.vstack([[[0, 6]], [[86.9, 6]], [[86.9, -7]], [[inn[20, 0], -7.4]], inn[22:], [[0, -94.6]]])], .15, k=.4, op=SUB)
    c.cone((0, -110, 0), (0, -80, 0), 4.6, 4.6, k=.3, op=SUB); c.noise(.12, .2, 3); return c
def engrave(P):
    a = np.degrees(np.arctan2(P[:, 0], P[:, 2])); r = np.hypot(P[:, 0], P[:, 2]); o = np.zeros((len(P), 3), f32); best = np.full(len(P), 1.1)
    for q in ROWS:
        m = q['M']; x = ((np.radians(a) + pi) * m['R'] / m['s']).astype(int) % m['w']; j = ((P[:, 1] - m['y0']) / m['s']).astype(int); ok = (j >= 0) & (j < m['h']); j = np.clip(j, 0, m['h'] - 1); e = np.abs(r - m['rm'][j, x] - m['th'][j, x] - m['front'][j, x]); k = ok & (e < best) & (m['d'][j, x] < .3); best = np.where(k, e, best); o[k, 0] = m['arc'][j, x][k]; o[k, 1] = -m['d'][j, x][k]; o[k, 2] = 1
    return o
def surf(a, t): y, r = prof(np.array(float(t))); return float(y), float(r)
def on(a, y):                                                           # 각도와 높이에서 가장 바깥 겉면
    b = float(np.interp(-y, -SP[:, 0], SP[:, 1]))
    for q in ROWS:
        m = q['M']; x = int((np.radians((a + 180) % 360)) * m['R'] / m['s']) % m['w']; j = int((y - m['y0']) / m['s'])
        if 0 <= j < m['h'] and m['d'][j, x] < 0: b = max(b, m['rm'][j, x] + m['th'][j, x])
    return b
def frame(a, y, lift=0.):
    R = np.radians(a); f = lambda da, dy: (lambda q, r: V(np.sin(q) * r, y + dy, np.cos(q) * r))(R + np.radians(da), on(a + da, y + dy)); p = f(0, 0); up = unit(f(0, 3) - f(0, -3)); xv = V(np.cos(R), 0, -np.sin(R)); zv = np.cross(xv, up); return p + zv * lift, np.column_stack([xv, up, zv])
