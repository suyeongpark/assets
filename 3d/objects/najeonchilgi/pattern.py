"""나전국화넝쿨무늬상자의 무늬를 규칙으로 놓아 web/src/pattern.bin.gz에 담는다.
    python pattern.py        (numpy만 쓴다. 결과는 언제나 같다)
길이는 mm, 면마다 왼쪽 아래가 (0, 0)이고 밖에서 본 방향이다. 조각과 금속선 하나가 수 여덟 개짜리 한 줄이다.
  조각:   x, y, 각도, 종류 + 씨앗, 길이(반지름), 너비, 휨, 진주층 판의 두께(nm)
  금속선: x, y, 현의 각도, 종류 + 씨앗, 현의 길이, 활의 높이, 줄기 시작부터의 길이, 줄기의 길이"""
import gzip, json, math, os, random
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); W, D, LID, BODY = 330., 185., 40., 153.4
LEAF, PETAL, STAMEN, BEAD, LOBE, HEART, WIRE, CORD, CORD1 = range(9)          # CORD: 꼬은 선 두 가닥(복연선), CORD1: 한 가닥
# 이름, 너비, 높이, 국화의 수(보고서의 면별 수에 맞춘다: 윗면 136, 앞 200, 뒤 201, 왼쪽 115, 오른쪽 118)
FACES = [('top', W, D, 136), ('lidF', W, LID, 40), ('lidB', W, LID, 40), ('lidL', D, LID, 22), ('lidR', D, LID, 23), ('bodF', W, BODY, 160), ('bodB', W, BODY, 161), ('bodL', D, BODY, 93), ('bodR', D, BODY, 95)]
R = random.Random(1323); rec = []; stat = {}
P2 = [[R.uniform(0, 6.28) for _ in range(3)] for _ in range(8)]
def field(x, y, k):                                                           # 껍데기 한 장마다 두께가 완만하게 다른 것을 흉내 낸 값(-1~1)
    return sum(math.sin(x * a + y * b + P2[(k + i) % 8][i % 3] + 1.3 * math.sin(y * a * .7 + P2[i][1])) for i, (a, b) in enumerate(((.031, .022), (-.047, .055), (.083, .071), (.02, -.09)))) / 3

class Face:
    def __init__(s, i): s.i = i; s.name, s.w, s.h, s.want = FACES[i]; s.out = []; s.grid = {}; s.n = [0] * 9
    def add(s, t, x, y, a, l, w, c, T, seed=None): s.out.append((x, y, a % (2 * math.pi), t + min(.999, R.random() if seed is None else seed), l, w, c, T)); s.n[t] += 1
    # 겹침 검사: 0.8mm 칸마다 점(x, y, 반지름, 주인)을 적어 둔다
    def put(s, x, y, r, own): s.grid.setdefault((int(x // .8), int(y // .8)), []).append((x, y, r, own))
    def hit(s, x, y, r, own=None, first=False):
        i, j = int(x // .8), int(y // .8)
        for a in range(i - 2, i + 3):
            for b in range(j - 2, j + 3):
                for X, Y, q, o in s.grid.get((a, b), ()):
                    if first and o == own: continue
                    if (X - x) ** 2 + (Y - y) ** 2 < (q + r) ** 2: return True
        return False

# ── 금속선: 점들을 매끄럽게 이은 뒤 짧은 활꼴로 나눈다
def spline(P, d0=None):
    P = np.array(P, float); n = len(P); t = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; h = np.diff(t); A = np.zeros((n, n)); B = np.zeros((n, 2))
    A[0, 0], A[0, 1], B[0] = (2, 1, 3 * (P[1] - P[0]) / h[0]) if d0 is None else (1, 0, d0); A[-1, -1], A[-1, -2], B[-1] = 2, 1, 3 * (P[-1] - P[-2]) / h[-1]
    for i in range(1, n - 1): A[i, i - 1:i + 2] = 1 / h[i - 1], 2 * (1 / h[i - 1] + 1 / h[i]), 1 / h[i]; B[i] = 3 * ((P[i] - P[i - 1]) / h[i - 1] ** 2 + (P[i + 1] - P[i]) / h[i] ** 2)
    M = np.linalg.solve(A, B); q = np.linspace(0, t[-1], int(t[-1] / .1)); k = np.clip(np.searchsorted(t, q, 'right') - 1, 0, n - 2); u = ((q - t[k]) / h[k])[:, None]; H = h[k][:, None]
    X = (2 * u ** 3 - 3 * u ** 2 + 1) * P[k] + (u ** 3 - 2 * u ** 2 + u) * H * M[k] + (3 * u ** 2 - 2 * u ** 3) * P[k + 1] + (u ** 3 - u ** 2) * H * M[k + 1]
    return X, np.r_[0, np.cumsum(np.hypot(*np.diff(X, axis=0).T))]
def wire(F, X, S, own, step=1.3, clip=None):
    n = max(1, int(S[-1] / step)); k = [int(round(i * (len(X) - 1) / n)) for i in range(n + 1)]; seed = R.random()
    for a, b in zip(k, k[1:]):
        if b <= a or clip and not (clip(*X[a]) and clip(*X[b])): continue
        p, q = X[a], X[b]; d = q - p; l = math.hypot(*d)
        if l < .02: continue
        m = X[(a + b) // 2] - p; F.add(WIRE, p[0], p[1], math.atan2(d[1], d[0]), l, 4 + (d[0] * m[1] - d[1] * m[0]) / l, S[a], S[-1], seed)
    for i in range(0, len(X), 3): F.put(X[i][0], X[i][1], .16, own)
def cord(F, x0, y0, x1, y1, one=False): F.add(CORD1 if one else CORD, x0, y0, math.atan2(y1 - y0, x1 - x0), math.hypot(x1 - x0, y1 - y0), .42 if one else .78, 0, 0)
def ring(F, i, one=False, sides='lrtb', top=None):
    a, b, c, d = i, F.w - i, i, F.h - (i if top is None else top)
    if 'b' in sides: cord(F, a, c, b, c, one)
    if 't' in sides: cord(F, b, d, a, d, one)
    if 'l' in sides: cord(F, a, d, a, c, one)
    if 'r' in sides: cord(F, b, c, b, d, one)

# ── 국화 넝쿨: 넝쿨 한 줄의 위아래로 꽃이 번갈아 달리고, 앞 꽃을 감은 줄기에서 다음 줄기가 갈라져 나온다
H0, DY = 16.1, 9.2; KEY = [(-.9, -7.7), (3.6, -5.2), (5.75, .5), (3.9, 5.2), (.2, 6.9), (-3.4, 5.2), (-4.9, 1.6), (-4.6, -1.5)]
def leaf_pts(x, y, a, l, w, c):                                               # 잎의 등뼈 위 점과 반지름. 셰이더의 잎과 같은 활꼴
    ca, sa = math.cos(a), math.sin(a); return [(x + ca * l * t - sa * 4 * c * t * (1 - t), y + sa * l * t + ca * 4 * c * t * (1 - t), w / 2 * (.16 + .84 * min(1, t / .72))) for t in (.06, .26, .46, .66, .84, .97)]
tone = lambda: 488 if R.random() < .48 else 392                                  # 잎은 두 종류의 껍데기를 섞어 쓴다
def leaves(F, X, S, own, inside, s0=1., s1=None, gap=1.42, L=3.5, base=None, lean=(.98, .62)):
    n = len(X); s1 = S[-1] - .5 if s1 is None else s1; todo = []
    for side in (1, -1):
        s = s0 + (0 if side > 0 else gap * .5) + R.uniform(-.2, .2)
        while s < s1: todo.append((s, side)); s += gap * R.uniform(.88, 1.12) * (.92 if side == inside else 1.04)
    R.shuffle(todo); batch = (base or tone()) + R.gauss(0, 6)
    for s, side in todo:
        i = min(n - 2, int(np.searchsorted(S, s))); d = X[min(n - 1, i + 2)] - X[max(0, i - 2)]; a = math.atan2(d[1], d[0]); x, y = X[i]; nx, ny = -math.sin(a) * side, math.cos(a) * side
        for k in (1, .88, .76, .64, .52, .42):
            for e in (0, .16, -.2, .34):
                l = L * k * R.uniform(.94, 1.06); w = (.90 if L > 3 else .84) * (.55 + .45 * k) * R.uniform(.88, 1.12); b = a + side * (lean[1 if side == inside else 0] + e + R.gauss(0, .05)); c = side * l * R.uniform(.15, .23) * -1
                x0, y0 = x + nx * .36, y + ny * .36; Q = leaf_pts(x0, y0, b, l, w, c)
                if all(F.ok(p[0], p[1]) for p in Q) and not any(F.hit(p[0], p[1], p[2] + .09, own, j < 1) for j, p in enumerate(Q)):
                    F.add(LEAF, x0, y0, b, l, w, c, (batch if R.random() < .84 else tone()) + 9 * field(x, y, F.i) + R.gauss(0, 6))
                    for p in Q: F.put(*p, None)
                    break
            else: continue
            break
def fill(F, units, box, L=2.9):                                      # 남은 빈자리에 작은 잎을 가까운 줄기의 방향에 맞춰 더 놓는다
    P = np.concatenate([u[0][4:-4:4] for u in units]); G = np.concatenate([np.arctan2(*(u[0][8::4] - u[0][:-8:4]).T[::-1])[:len(u[0][4:-4:4])] for u in units]); P = P[:len(G)]; x0, y0, x1, y1 = box
    for _ in range(int((x1 - x0) * (y1 - y0) * 1.6)):
        x, y = R.uniform(x0, x1), R.uniform(y0, y1)
        if not F.ok(x, y) or F.hit(x, y, .30): continue
        i = int(np.argmin((P[:, 0] - x) ** 2 + (P[:, 1] - y) ** 2)); side = 1 if (y - P[i, 1]) * math.cos(G[i]) - (x - P[i, 0]) * math.sin(G[i]) > 0 else -1
        for k in (1, .85, .7, .58, .48):
            l = L * k * R.uniform(.92, 1.08); w = .84 * (.55 + .45 * k) * R.uniform(.9, 1.1); b = G[i] + side * (.95 + R.gauss(0, .12)); c = -side * l * R.uniform(.15, .23); Q = leaf_pts(x, y, b, l, w, c)
            if all(F.ok(p[0], p[1]) for p in Q) and not any(F.hit(p[0], p[1], p[2] + .10) for p in Q):
                F.add(LEAF, x, y, b, l, w, c, tone() + 9 * field(x, y, F.i) + R.gauss(0, 7))
                for p in Q: F.put(*p, None)
                break
def flower(F, x, y, s=1.):
    rot = R.uniform(0, 6.28); b = 351 + 8 * field(x, y, F.i + 3) + R.gauss(0, 9); n = 0; ok = F.ok
    for i in range(9):
        a = rot + i * 2 * math.pi / 9 + R.gauss(0, .035); l = 2.62 * s * R.uniform(.93, 1.07); r0 = 1.0 * s
        if not (ok(x + math.cos(a) * (r0 + l), y + math.sin(a) * (r0 + l)) and ok(x + math.cos(a) * r0, y + math.sin(a) * r0)): continue
        F.add(PETAL, x + math.cos(a) * r0, y + math.sin(a) * r0, a, l, 1.78 * s * R.uniform(.93, 1.05), 0, b + R.gauss(0, 8)); n += 1
        for t in (.35, .8): F.put(x + math.cos(a) * (r0 + l * t), y + math.sin(a) * (r0 + l * t), .85 * s, None)
    if ok(x, y): F.add(STAMEN, x, y, rot, .85 * s, .85 * s, 0, R.choice((306, 322, 344, 468, 484)) + R.gauss(0, 6)); F.put(x, y, .9, None)
    return n
def lattice(w, h, hx, dy, x0, y0, m=.85):                                     # 꽃자리. (x, y, 위 줄인가)
    r = []
    for j in range(-1, int(h / dy) + 3):
        y = y0 + j * dy
        if not -m < y < h + m: continue
        for i in range(-2, int(w / hx / 2) + 3):
            x = x0 + (2 * i + (j & 1)) * hx
            if -m < x < w + m: r.append((x, y, j & 1))
    return r
def vines(F, u0, v0, u1, v1, want, turn=False):
    w, h = u1 - u0, v1 - v0; w, h = (h, w) if turn else (w, h); best = None                    # turn: 넝쿨이 아래에서 위로 자란다
    if F.name[:3] == 'top': base = (14.9, 8.7)
    elif turn: base = (14.2, 7.9)
    else: base = (H0, DY)
    for a in range(-10, 11):
        for b in range(-11, 12):
            hx, dy = base[0] * (1 + a * .006), base[1] * (1 + b * .008)
            for x0 in np.linspace(.35, 1.2, 5) * hx:
                for y0 in np.linspace(-.1, .9, 11) * dy:
                    k = len(lattice(w, h, hx, dy, x0, y0)); c = abs(k - want) * 100 + abs(a) + abs(b) + abs(x0 - hx * .55) * .1
                    if best is None or c < best[0]: best = (c, hx, dy, x0, y0)
    _, hx, dy, x0, y0 = best; pts = lattice(w, h, hx, dy, x0, y0); J = {}
    to = (lambda x, y: (u1 - y, v0 + x)) if turn else (lambda x, y: (u0 + x, v0 + y)); kx, ky = hx / H0, dy / DY; clip = lambda x, y: u0 - .05 < x < u1 + .05 and v0 - .05 < y < v1 + .05
    F.ok = lambda x, y: u0 < x < u1 and v0 < y < v1; units = []
    for x, y, up in pts: J[round(x / hx * 2), round(y / dy)] = (x + R.gauss(0, .35), y + R.gauss(0, .3), 1 if up else -1)
    sites = set((round((x0 + (2 * i + (j & 1)) * hx) / hx * 2), round((y0 + j * dy) / dy), x0 + (2 * i + (j & 1)) * hx, y0 + j * dy, j & 1) for j in range(-2, int(h / dy) + 4) for i in range(-3, int(w / hx / 2) + 4))
    near = lambda x, y: J.get((round(x / hx * 2), round(y / dy)), (x, y, 0)); made = 0
    for a, b, x, y, up in sorted(sites):
        cx, cy, _ = near(x, y); s = 1 if up else -1; px, py, _ = near(x - hx, y - s * dy); f = .8 + R.gauss(0, .06); key = [(px + 6.3 * math.cos(f), py + s * 6.3 * math.sin(f))] + [(cx + (q[0] + R.gauss(0, .12)) * (kx if q[0] < 0 else 1), cy + s * (q[1] + R.gauss(0, .12))) for q in KEY]
        X, S = spline(key, np.array([math.sin(f), -s * math.cos(f)])); X = np.array([to(*p) for p in X]); units.append((X, S, (a, b), s, 1 if turn else 1))
        if (a, b) in J: made += flower(F, *to(min(max(cx, -.45), w + .45), min(max(cy, -.45), h + .45))) > 0
    for X, S, own, s, _ in units: wire(F, X, S, own, clip=clip)
    for X, S, own, s, _ in units: leaves(F, X, S, own, s)
    fill(F, units, (u0, v0, u1, v1))
    return made, (hx, dy)
def lid_rows(F, u0, v0, u1, v1, want):                                        # 뚜껑 옆면: 두 줄기가 서로 반대쪽으로 흐른다
    w = u1 - u0; ym = (v0 + v1) / 2; F.ok = lambda x, y: u0 < x < u1 and v0 < y < v1; clip = F.ok; units = []; made = 0; nT = want // 2; nB = want - nT
    for n, dr, y in ((nT, 1, ym + 7.15), (nB, -1, ym - 7.15)):
        p = w / (n + .12 * (nT == nB) + (0 if nT != nB else .38)); st = p * (.5 if dr > 0 else .5); pts = [(u0 + st + i * p if dr > 0 else u1 - st - i * p, y) for i in range(-1, n + 1)]; pts = [(x + R.gauss(0, .3), Y + R.gauss(0, .25)) for x, Y in pts]
        for i in range(1, len(pts)):
            (cx, cy), (px, py) = pts[i], pts[i - 1]; j = lambda: R.gauss(0, .12); c = lambda q: (cx + dr * (q[0] + j()), cy + dr * (q[1] + j()))
            key = [(px + dr * 6.2 * math.cos(.75), py - dr * 6.2 * math.sin(.75))] + [c(q) for q in ((-6.4, -6.0), (-1.2, -6.5), (3.6, -5.0), (5.6, .3), (3.7, 5.0), (.0, 6.3), (-3.5, 4.9), (-4.9, 1.4), (-4.5, -1.6))]
            X, S = spline(key, np.array([dr * .55, -dr * .83])); units.append((X, S, (dr, i), dr))
            if i <= n: made += flower(F, cx, cy) > 0
    for X, S, own, s in units: wire(F, X, S, own, clip=clip)
    for X, S, own, s in units: leaves(F, X, S, own, 1)
    fill(F, units, (u0, v0, u1, v1))
    return made

# ── 구슬을 꿴 듯한 연주문
def beads(F, x0, y0, x1, y1, ends=(1, 1), pitch=3.2):
    l = math.hypot(x1 - x0, y1 - y0); n = round(l / pitch)
    for i in range(0 if ends[0] else 1, n + (1 if ends[1] else 0)):
        t = i / n; T = R.choice((316, 330, 340, 350, 358, 366, 392, 472, 490, 502)) + R.gauss(0, 9); F.add(BEAD, x0 + (x1 - x0) * t + R.gauss(0, .06), y0 + (y1 - y0) * t + R.gauss(0, .07), R.uniform(0, 6.28), 1.45 * R.uniform(.93, 1.05), R.uniform(.9, 1), 0, T)
# ── 모란 넝쿨 띠: 시계 방향으로 돈다
def peonies(F, i0, i1, n=30):
    c, r = (i0 + i1) / 2, 5.; a, b, e, f = c, F.w - c, c, F.h - c; seg = [('l', a, e + r, a, f - r), ('c', a + r, f - r, math.pi), ('l', a + r, f, b - r, f), ('c', b - r, f - r, math.pi / 2), ('l', b, f - r, b, e + r), ('c', b - r, e + r, 0), ('l', b - r, e, a + r, e), ('c', a + r, e + r, -math.pi / 2)]
    LN = [math.hypot(q[3] - q[1], q[4] - q[2]) if q[0] == 'l' else r * math.pi / 2 for q in seg]; tot = sum(LN)
    def at(s, o):                                                             # 띠를 따라 s, 바깥쪽으로 o
        s %= tot
        for q, l in zip(seg, LN):
            if s <= l:
                if q[0] == 'l': d = ((q[3] - q[1]) / l, (q[4] - q[2]) / l); return q[1] + d[0] * s - d[1] * o, q[2] + d[1] * s + d[0] * o, math.atan2(d[1], d[0])
                g = q[3] - s / r; return q[1] + math.cos(g) * (r + o), q[2] + math.sin(g) * (r + o), g - math.pi / 2
            s -= l
    F.ok = lambda x, y: i0 < x < F.w - i0 and i0 < y < F.h - i0 and not (i1 < x < F.w - i1 and i1 < y < F.h - i1); L = tot / n; off = LN[0] + LN[1] / 2; units = []; sk = [off + k * L + R.gauss(0, .7) for k in range(n)]
    for k in range(n):
        x, y, a = at(sk[k], R.gauss(0, .3)); b = 350 + R.gauss(0, 12)
        F.add(HEART, x, y, a, 1.75, 1.28, 0, R.choice((322, 338, 470, 490)) + R.gauss(0, 8)); F.put(x, y, 1.6, None)
        for q, l in ((.40, 3.3), (-.45, 3.2), (1.35, 3.5), (-1.4, 3.5), (2.4, 2.5)): q += R.gauss(0, .1); l *= R.uniform(.92, 1.08); u, v = x + math.cos(a + q) * 1.25, y + math.sin(a + q) * 1.05; F.add(LOBE, u, v, a + q, l, l * R.uniform(1.15, 1.35), 0, b + R.gauss(0, 10)); [F.put(u + math.cos(a + q) * l * t, v + math.sin(a + q) * l * t, 1.0, None) for t in (.4, .85)]
    for k in range(n):
        s, o = sk[k], 4.4 * (1 if k % 2 else -1); K = [(-1.62 * L, .72 * o), (-1.42 * L, 1.0 * o), (-1.0 * L, 1.06 * o), (-.62 * L, .98 * o), (-.34 * L, .55 * o), (-3.4, .10 * o)]; X, S = spline([at(s + a, b)[:2] for a, b in K]); units.append((X, S, ('p', k), o))
        for d in (-1, 1): Y, T = spline([at(s + a, b)[:2] for a, b in ((-9.5, .42 * o + .5 * d), (-6, .24 * o + .62 * d), (-3.0, .06 * o + .75 * d))]); units.append((Y, T, ('p', k), 0))
    for X, S, own, o in units: wire(F, X, S, own)
    for X, S, own, o in units:
        if o: leaves(F, X, S, own, 1, L=2.9, gap=1.45, lean=(.95, .95))
    fill(F, units, (i0, i0, F.w - i0, F.h - i0), L=2.6)
    return n

total = {}
for i, (nm, w, h, want) in enumerate(FACES):
    F = Face(i); e = 3.0
    if nm == 'top':
        ring(F, 1.0, True); ring(F, 5.4); beads(F, e, e, w - e, e, (1, 0)); beads(F, w - e, e, w - e, h - e, (1, 0)); beads(F, w - e, h - e, e, h - e, (1, 0)); beads(F, e, h - e, e, e, (1, 0))
        ring(F, 21.2); g = 24.6; beads(F, g, g, w - g, g, (1, 0)); beads(F, w - g, g, w - g, h - g, (1, 0)); beads(F, w - g, h - g, g, h - g, (1, 0)); beads(F, g, h - g, g, g, (1, 0)); ring(F, 28.0)
        p = peonies(F, 6.2, 20.4); n, sp = vines(F, 28.8, 28.8, w - 28.8, h - 28.8, want)
    elif nm[:3] == 'lid':
        beads(F, e, h - e, w - e, h - e); beads(F, e, 1.9, e, h - e, (1, 0)); beads(F, w - e, 1.9, w - e, h - e, (1, 0)); cord(F, 5.4, h - 5.4, 5.4, 2.6); cord(F, w - 5.4, 2.6, w - 5.4, h - 5.4); cord(F, w - 5.4, h - 5.4, 5.4, h - 5.4); cord(F, 5.4, 2.6, w - 5.4, 2.6); box = (6.2, 3.4, w - 6.2, h - 6.2)
        n = vines(F, *box, want, turn=True)[0] if nm == 'lidL' else lid_rows(F, *box, want)
    else:
        beads(F, e, 3.6, w - e, 3.6); beads(F, e, 3.6, e, h - 2.2, (0, 1)); beads(F, w - e, 3.6, w - e, h - 2.2, (0, 1)); cord(F, 5.4, h - 3.6, 5.4, 6.2); cord(F, w - 5.4, 6.2, w - 5.4, h - 3.6); cord(F, w - 5.4, h - 3.6, 5.4, h - 3.6); cord(F, 5.4, 6.2, w - 5.4, 6.2); n = vines(F, 6.2, 7.0, w - 6.2, h - 4.4, want)[0]
    total[nm] = (n, F.n[:]); rec.append(F.out); print(nm, '국화', n, '/', want, '조각', sum(F.n[:6]), dict(zip(('잎', '꽃잎', '꽃술', '구슬', '모란잎', '모란속'), F.n[:6])), '선', F.n[6], flush=True)
N = [sum(t[1][k] for t in total.values()) for k in range(9)]; info = dict(국화=sum(t[0] for t in total.values()), 연주=N[BEAD], 모란=N[HEART], 자개=sum(N[:6]), 잎=N[LEAF], 꽃잎=N[PETAL]); print(info)
Q = np.array([1 / 190, 1 / 190, 2 * math.pi / 65536, 1 / 4096, 1 / 190, 1 / 1000, 1 / 1000, 1 / 100]); out = []; cnt = []
for f in rec:
    a = np.array(f); w = a[:, 3].astype(int); q = np.array([Q] * len(a)); isw = w >= WIRE; a[~isw, 6] += 8; q[isw, 6] = q[isw, 7] = 1 / 190; v = np.rint(a / q); v[:, 3] = np.minimum(v[:, 3], w * 4096 + 4095); assert v.min() >= 0 and v.max() < 65536.5, (v.min(0), v.max(0)); out.append(np.minimum(v, 65535).astype('<u2')); cnt.append(len(a))
b = np.concatenate(out).T.tobytes(); head = json.dumps(dict(faces=[f[:3] for f in FACES], count=cnt, info=info, rec=['u2', 0, len(b) // 2]), ensure_ascii=False, separators=(',', ':')).encode(); head += b' ' * (-(len(head) + 4) % 4)
z = gzip.compress(len(head).to_bytes(4, 'little') + head + b, 9, mtime=0); open(HERE + '/web/src/pattern.bin.gz', 'wb').write(z); print('줄', sum(cnt), '크기', len(z))
