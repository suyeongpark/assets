"""상감 무늬를 붓놀림(양끝의 굵기가 다른 짧은 선)으로 새로 그린다. 단위 cm.
   원 안에서 위로 나는 학 46마리, 원 밖에서 아래로 나는 학 23마리, 구름, 어깨의 여의두 띠, 아래의 연꽃잎 띠.
   사진이나 도안을 옮기지 않고 학 한 마리 한 마리를 난수로 조금씩 다르게 만든다.
   python pattern.py: web/src/pattern.bin.gz를 만든다"""
import gzip
import json
import math
import os
import numpy as np
from pottery import cracks
from shape import POT

RNG = np.random.default_rng(68)
WHITE, BLACK = 0, 1
# 갈래: 0 띠와 그 밖의 줄, 1 원과 원 안의 학, 2 원 밖의 학, 3 구름
BAND, RING, OUT, CLOUD = range(4)
motifs = []                                     # [각, 갈래, 띠인가, 자리 s]
strokes = []                                    # [가로 a, s, 가로 a, s, 반지름, 반지름, 색, 무늬 번호]
u, n_, TAU = RNG.uniform, RNG.normal, 2 * math.pi


class Motif:
    """무늬 하나. 가운데(각 th, 길이 s)에서 본 평면 좌표(가로 x, 위 y)로 그린다"""
    def __init__(self, th, s, kind, band=False):
        self.s, self.id = s, len(motifs)
        self.r = float(POT.r(s))
        motifs.append((th % TAU, kind, int(band), s))
        self.out = []

    def line(self, pts, rad, col=WHITE, wob=0.):
        p = np.asarray(pts, float)
        r = np.interp(np.linspace(0, 1, len(p)), np.linspace(0, 1, len(np.atleast_1d(rad))), np.atleast_1d(rad))
        if wob:
            p = p + np.cumsum(n_(0, wob, p.shape), 0) * .5
        for i in range(max(1, len(p) - 1)):
            q = p[min(i + 1, len(p) - 1)]
            self.out.append((*p[i], *q, r[i], r[min(i + 1, len(p) - 1)], col))
        return self

    def put(self):
        for x0, y0, x1, y1, r0, r1, c in self.out:
            strokes.append((x0, self.s - y0, x1, self.s - y1, max(r0, .004), max(r1, .004), c, self.id))


def bez(*p, n=8):
    p = [np.asarray(q, float) for q in p]
    t = np.linspace(0, 1, n)[:, None]
    while len(p) > 1:
        p = [a * (1 - t) + b * t for a, b in zip(p[:-1], p[1:])]
    return p[0] if p[0].ndim == 2 else np.repeat(p[0][None], n, 0)


def pol(a, r=1.):
    return np.array([math.cos(a), math.sin(a)]) * r


D2R = math.pi / 180


def crane(m, at, head, size, w1, w2, legs, spread=1., flip=1, bend=1.):
    """학. head: 나아가는 쪽(도), w1/w2: 두 날개가 몸에서 벌어진 각(도), legs: 다리의 각(도), flip: 좌우"""
    at = np.asarray(at, float)
    ca, sa = math.cos(head * D2R), math.sin(head * D2R)

    def P(x, y):
        y *= flip
        return at + size * np.array([x * ca - y * sa, x * sa + y * ca])

    def T(q):
        return np.array([P(*v) for v in q])

    def L(pts, rad, col=WHITE, wob=0.):
        m.line(T(pts), np.atleast_1d(rad) * size, col, wob * size)

    j = lambda v, k=.12: v * u(1 - k, 1 + k)
    # 날개: 앞선을 따라 깃이 부챗살로 난다. 끝의 깃은 길고 사이가 벌어진다
    for wing, (w, len_) in enumerate(((w1, j(.98, .10)), (w2, j(.92, .10)))):
        sg = 1 if wing == 0 else -1
        root = np.array([-.06, .06 * sg])
        tip = root + pol(w * D2R * sg, len_)
        fore = root + pol((w - 36 * bend) * D2R * sg, len_ * .58)
        arm = bez(root, fore, tip, n=9)
        L(arm, [.12, .10, .078, .046, .014])
        k = int(u(11, 15))
        fan = bez(root, fore, tip, n=41)
        for i in range(k):
            t = i / (k - 1)
            q = fan[int(3 + t * 37)]
            a = (172 * sg * (1 - t ** .85) + (w + 12) * sg * t ** .85 + n_(0, 3.5)) * D2R
            ln = (.44 + .34 * math.sin(min(1, .12 + t) * math.pi * .66)) * j(1, .13) * spread
            c, e = q + pol(a + .13 * sg, ln * .55), q + pol(a, ln)
            L(bez(q, c, e, n=5), [.056, .047, .036, .021, .005])
        for i in range(7):                       # 덮깃: 날개 안쪽을 메운다
            t = i / 7
            a = (172 * (1 - t) + (w + 24) * t) * sg * D2R
            q = fan[int(t * 32)]
            L([q, q + pol(a, .26 * (1 - .45 * t))], [.082 * (1 - .45 * t), .03])
    # 몸과 꼬리
    L(bez((.10, 0), (-.18, .02), (-.40, -.01), (-.58, -.03), n=6), [.09, .14, .13, .09, .045])
    for k in range(4):
        a = 180 + (k - 1.5) * 15 + n_(0, 4)
        L([(-.46, -.02), np.array([-.50, -.02]) + pol(a * D2R, j(.32))], [.045, .006])
    # 목과 머리: 가슴에서 한 번 휘어 뻗는다
    dip, up = u(.10, .30), u(-.02, .16)
    hx = j(1.02, .07)
    neck = bez((.0, 0), (.42, -dip), (.62, -dip * .5 + up), (.74, up + .1), (hx, up), n=10)
    L(neck, [.12, .068, .046, .040, .040])
    hd, ha = np.array([hx, up]), math.atan2(*(neck[-1] - neck[-3])[::-1]) * .4
    L([hd - pol(ha, .03), hd + pol(ha, .07)], [.068, .054])
    # 먹빛으로 구워지는 자리: 부리, 눈, 볏, 다리, 꼬리 끝
    L([hd + pol(ha, .09), hd + pol(ha - .03, j(.56, .1))], [.028, .021, .006], BLACK)
    L([hd + pol(ha + .5, .026)], .019, BLACK)
    crest = u(.9, 1.6)
    L(bez(hd + pol(ha + .8, .09), hd + pol(ha + 1.9, .13), hd + pol(ha + 2.7, .15 * crest), hd + pol(ha + 2.3 + u(0, .4), .27 * crest), n=6), [.012, .021, .015, .005], BLACK)
    for k in (0, 1):
        a = (180 + legs + (k - .5) * u(5, 11)) * D2R
        s0 = np.array([-.52, -.05 + .11 * k])
        e = s0 + pol(a, j(.88, .07))
        c = s0 + pol(a + u(-.06, .06), .45)
        L(bez(s0, c, e, n=6), [.022, .018, .021, .016], BLACK, .005)
        for z in (-.6, .02, .55):
            L([e, e + pol(a + z + n_(0, .12), j(.19, .2))], [.018, .006], BLACK)
    for k in range(int(u(3, 6))):
        a = 180 - legs * .25 + (k - 2) * 20 * u(.8, 1.2)
        q = np.array([-.62, -.02]) + pol(a * D2R, .16)
        L(bez(q, q + pol((a + 8) * D2R, .10), q + pol((a - 6) * D2R, j(.24, .2)), n=4), [.014, .018, .005], BLACK)
    # 몸이 차지하는 자리(구름이 피할 점들)
    return np.vstack([T(neck), T([hd + pol(ha, .3), hd + pol(ha, .56)]), T([(0, 0), (-.5, 0), (-1.2, -.02)]), T([pol(w1 * D2R, v) for v in (.4, .8, 1.15)]), T([pol(-w2 * D2R, v) for v in (.4, .8, 1.15)]), T([pol(150 * D2R, .5), pol(-150 * D2R, .5), pol(135 * D2R, .95), pol(-140 * D2R, .85)])])


def cloud(m, at, size, turn, flip, tail=1., heads=1):
    """구름: 영지처럼 봉오리가 셋인 머리가 가는 띠로 이어지고, 끝은 물결치며 날린다"""
    at = np.asarray(at, float)
    ca, sa = math.cos(turn), math.sin(turn)

    def T(q):
        q = np.asarray(q, float).reshape(-1, 2)
        x, y = q[:, 0] * flip, q[:, 1]
        return at + size * np.stack([x * ca - y * sa, x * sa + y * ca], 1)

    L = lambda p, r, w=.0: m.line(T(p), np.atleast_1d(r) * size, WHITE, w * size)

    def lobe(c, k, a):
        """영지 머리: 납작한 갓과 안으로 말린 귀. 갓의 한쪽 끝은 붓끝처럼 뾰족하다"""
        c = np.asarray(c, float)
        R = lambda x, y: c + k * np.array([x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)])
        w1, w2 = u(.8, 1.25), u(.8, 1.25)
        L(bez(R(-.52 * w1, -.10), R(-.30, .08), R(0, .10), R(.30, .10), R(.56 * w2, -.04), n=7), [.025, .085, .12, .10, .075, .035])
        L(bez(R(-.14, .10), R(-.10, .26), R(.08, .27), R(.15, .10), n=5), [.085, .10, .10, .08])
        L(bez(R(.34, .06), R(.52, .02), R(.50, -.18), R(.33, -.17), n=6), [.07, .06, .045, .025])
        if u(0, 1) < .6:
            L(bez(R(-.30, .02), R(-.46, -.06), R(-.40, -.22), R(-.26, -.19), n=5), [.06, .05, .04, .02])
    lobe((0, 0), u(.9, 1.15), n_(.05, .22))
    end = np.array([u(.95, 1.25), n_(-.30, .16)])
    L(bez((-.05, .0), (.30, -.30 + n_(0, .12)), (.55, .12 + n_(0, .12)), end, n=9), [.06, .042, .034, .055, .06], .008)
    if heads > 1:
        lobe(end + (.10, .0), u(.72, 1.), n_(-.15, .3))
        start = end + (.18, -.10)
    else:
        L(bez(end - (.16, -.02), end, end + (.24, .03 + n_(0, .08)), n=5), [.05, .085, .07, .02])
        start = end + (.02, -.04)
    # 물결치는 꼬리. 비스듬히 흘러내린다
    k = 3 + int(u(0, 4) * tail)
    drift = u(-2.6, -.35)
    p = [np.array(start)]
    for i in range(k):
        p.append(p[-1] + pol(drift + (1. if i % 2 else -1.) * u(.35, 1.2), .24 * tail * u(.7, 1.4)))
    L(curve(p, 3), [.048, .034, .028, .040, .024, .034, .010])
    return T([(0, 0), (.4, -.1), *([(0.9, -.3)]), end, end + (.3, 0), *p, (-.5, -.05), (0, .3)])


# ── 자리 잡기: 이미 그린 곳을 격자에 표시해 두고 구름이 피해 가게 한다
CELL = .08
GW, GH = int(TAU * 12.3 / CELL), int(POT.S / CELL) + 2
busy = np.zeros((GH, GW), bool)


def mark(th, s, x, y, rad):
    s1 = s - y
    r = float(POT.r(s1))
    t = th + x / r
    iy, m = int(s1 / CELL), int(rad / CELL) + 1
    for yy in range(max(0, iy - m), min(GH, iy + m + 1)):
        ry = float(POT.r(yy * CELL))
        w = rad * rad - (yy * CELL - s1) ** 2
        if w <= 0:
            continue
        h = min(GW // 2, int(math.sqrt(w) / ry / TAU * GW))
        busy[yy, (int(t / TAU * GW) + np.arange(-h, h + 1)) % GW] = True


def free(th, s, pts):
    for x, y in pts:
        s1 = s - y
        if not S_TOP < s1 < S_BOT or busy[int(s1 / CELL), int((th + x / float(POT.r(s1))) / TAU * GW) % GW]:
            return False
    return True


def ring(m, rad, w, col, wob=.02):
    a0, k = u(0, TAU), 72
    f = [(u(.3, 1) * wob, z, u(0, TAU)) for z in (2, 3, 5)]
    a = a0 + np.arange(k + 1) / k * TAU
    rr = rad + sum(c * np.sin(z * (a) + p) for c, z, p in f)
    ww = w * (1 + .16 * np.sin(3 * a + u(0, 6)) + .10 * np.sin(11 * a + u(0, 6)))
    m.line(np.stack([np.cos(a) * rr, np.sin(a) * rr], 1), ww, col)


# ── 원과 학. [높이, 한 줄의 수, 바깥 원의 반지름]. 위에서부터 여섯 줄, 8+8+8+8+7+7 = 46
ROWS = [(38.35, 8, 2.52), (32.75, 8, 2.88), (27.0, 8, 2.52), (21.2, 8, 2.46), (15.0, 7, 2.26), (9.75, 7, 2.38)]
S_TOP, S_BOT = POT.at(39.5, 2.3), POT.at(6.95)


def rings():
    turn, spots = 0., []
    for k, (h, n, rad) in enumerate(ROWS):
        s = POT.at(h, 2.3)
        for i in range(n):
            th = turn + i * TAU / n + n_(0, .018)
            m = Motif(th, s + n_(0, .10), RING)
            R = rad * u(.985, 1.015)
            ring(m, R, .062, WHITE)
            ring(m, R - .235, .037, BLACK, .014)
            up = u(30, 48)
            body = crane(m, (u(-.22, .0), u(-.18, .05)), up, R * .455 * u(.95, 1.05), u(70, 98), u(104, 134), u(-26, -4), u(.9, 1.12), 1, u(.6, 1.35))
            inside(m, R - .36, body)
            m.put()
            mark(th, m.s, 0, 0, R + .20)
            spots.append((k, th, m.s, R))
        turn += TAU / n / 2 if k != 3 else TAU / 7 / 2 + .07
    return spots


def inside(m, R, body):
    """원 안의 구름 여섯에서 여덟"""
    done = []
    for t in range(900):
        if len(done) > 7:
            break
        size, a, r = u(.50, .72) if t < 500 else u(.34, .5), u(0, TAU), R * math.sqrt(u(.1, .9))
        sub = Motif.__new__(Motif)
        sub.out = []
        p = cloud(sub, pol(a, r), size, u(-.7, .7), 1 if u(0, 1) < .5 else -1, .8, 1 + (u(0, 1) < .25))
        if np.hypot(*p.T).max() > R or any(np.hypot(*(p[:, None] - body[None]).reshape(-1, 2).T).min() < .24 for _ in (0,)):
            continue
        if done and min(np.hypot(*(p[:, None] - q[None]).reshape(-1, 2).T).min() for q in done) < .23:
            continue
        done.append(p)
        m.out += sub.out


def outside(spots):
    """원 밖의 학. 2, 3, 4째 줄의 원 사이마다 한 마리씩, 한 자리만 구름으로 채워 23마리"""
    total = 0
    for k in (1, 2, 3):
        row = sorted((q for q in spots if q[0] == k), key=lambda q: q[1])
        for i, (_, th, s, R) in enumerate(row):
            if k == 3 and i == 5:
                continue
            t2 = row[(i + 1) % len(row)][1] + (TAU if i == len(row) - 1 else 0)
            size, mid = (1.30, 1.22, 1.08)[k - 1] * u(.95, 1.05), (th + t2) / 2
            m = Motif(mid, s + (.1, -.25, -1.0)[k - 1] + n_(0, .12), OUT)
            for t in range(400):                 # 날개가 둘레의 원에 닿지 않는 몸짓을 찾는다
                m.out = []
                right = 1 if u(0, 1) < .72 else -1
                a = -u(36, 70) if right > 0 else -180 + u(38, 66)
                q = size * (1 - t * .0006)
                crane(m, (-.12 * right + n_(0, .12), .15 + n_(0, .2)), a, q, u(84, 116), u(84, 116), u(-22, 22), u(.92, 1.15), right, u(.4, 1.1))
                e = np.array([(x1, m.s - y1) for _, _, x1, y1, *_ in m.out])
                if all(np.hypot(((mid + e[:, 0] / POT.r(e[:, 1]) - g + math.pi) % TAU - math.pi) * POT.r(e[:, 1]), e[:, 1] - gs).min() > gr + .13 for _, g, gs, gr in spots):
                    break
            m.put()
            for x0, y0, x1, y1, *_ in m.out:
                mark(m_th(m), m.s, (x0 + x1) / 2, (y0 + y1) / 2, .20)
                mark(m_th(m), m.s, x1, y1, .20)
            total += 1
    return total


def m_th(m):
    return motifs[m.id][0]


def clouds():
    count = 0
    for size0, size1, tries, gap in ((1.2, 1.5, 12000, .16), (.85, 1.15, 20000, .14), (.58, .8, 26000, .13), (.42, .56, 26000, .12)):
        for t in range(tries):
            s = u(S_TOP, S_BOT)
            r = float(POT.r(s))
            if u(0, 12.3) > r:
                continue
            th = u(0, TAU)
            if not free(th, s, [(0, 0)]):
                continue
            size = u(size0, size1)
            m = Motif.__new__(Motif)
            m.out, m.s, m.id = [], s, len(motifs)
            p = cloud(m, (0, 0), size, n_(-.10, .5), 1 if u(0, 1) < .6 else -1, u(.8, 1.25), 1 + (u(0, 1) < .55 and size > .6))
            if not free(th, s, p):
                continue
            mid = [((a + c) / 2, (b + d) / 2) for a, b, c, d, *_ in m.out]
            if not free(th, s, mid):
                continue
            motifs.append((th, CLOUD, 0, s))
            m.put()
            for x, y in [*mid, *p]:
                mark(th, s, x, y, gap)
            count += 1
    return count


# ── 어깨: 두 줄 테 아래로 여의두 여덟이 드리운다. 안은 물결처럼 겹친 줄로 채운다
def ruyi(n=8):
    s0 = POT.at(40.66, 2.0)
    for rad, w, c in ((.18, .036, WHITE), (.46, .036, WHITE), (.32, .02, BLACK)):
        circle(s0 + rad, w, c)
    top = s0 + .56
    for i in range(n):
        th = i * TAU / n + .13
        m = Motif(th, top, BAND, True)
        a = lambda x, d: (x * math.pi / n * float(POT.r(top + d)), -d)   # x: -1~1은 여의두 하나의 너비
        half = [(0, 4.35), (.10, 3.95), (.34, 3.62), (.66, 3.42), (.90, 2.95), (.96, 2.35), (.86, 1.85), (.70, 1.62)]
        for sx in (-1, 1):
            j = lambda k: [a(sx * x * k, d) for x, d in half]
            m.line(curve(j(1.)), .040, WHITE, .004)
            m.line(curve([a(sx * x * .90, 1.62 + (d - 1.62) * .93) for x, d in half]), .020, WHITE, .003)
            m.line(curve([a(sx * v, d) for v, d in ((.70, 1.62), (.82, 1.30), (1.0, 1.05))]), .034)
            m.line(curve([a(sx * v, d) for v, d in ((.62, 1.70), (.72, 2.02), (.60, 2.22), (.48, 2.02), (.54, 1.82))]), [.030, .026, .012])
        for k in range(7):                       # 안쪽의 겹친 물결 줄
            d = 1.0 + k * .36
            wide = [.94, .60, .42, .74, .78, .60, .33][k]
            x = np.linspace(-wide, wide, 13)
            m.line([a(v, d + .30 * (1 - (v / wide) ** 2)) for v in x], [.010, .020, .020, .010], WHITE, .004)
            m.line([a(v * .9, d + .17 + .28 * (1 - (v / wide) ** 2)) for v in x], [.008, .015, .008], WHITE, .004)
        m.put()
        m = Motif(th + math.pi / n, top, BAND, True)       # 여의두 사이의 작은 잎
        b = lambda x, d: (x, -d)
        for sx in (-1, 1):
            m.line(curve([b(0, 3.55), b(sx * .16, 3.2), b(sx * .13, 2.85), b(0, 2.62)]), [.012, .028, .012])
        m.put()
        for x in np.linspace(-1, 1, 25):
            d = 4.45 - 1.0 * min(1, abs(x) ** .8) if abs(x) < .92 else 3.5
            mark(th, top, a(x, d)[0], -d, .24)


def curve(pts, k=5):
    """점들을 지나는 매끈한 선"""
    p = np.asarray(pts, float)
    e = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = [p[0]]
    for i in range(1, len(e) - 2):
        a, b, c, d = e[i - 1:i + 3]
        for t in np.linspace(0, 1, k + 1)[1:]:
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)


def circle(s, w, col, wob=.012):
    """병을 한 바퀴 도는 줄"""
    k = 96
    for i in range(12):
        m = Motif((i + .5) * TAU / 12, s, BAND, True)
        x = np.linspace(-1, 1, k // 12 + 1) * math.pi / 12
        t = motifs[m.id][0] + x
        m.line(np.stack([x * m.r, wob * (np.sin(3 * t) + np.sin(7 * t + 1) + .6 * np.sin(17 * t))], 1), w * u(.9, 1.1), col)
        m.put()


# ── 아래: 연꽃잎 띠. 앞잎 스물과 그 사이로 끝만 보이는 뒷잎, 꽃잎 안의 구슬 줄
def lotus(n=20):
    st, sb = POT.at(6.55), POT.at(1.42)
    H = sb - st
    rt, rb = float(POT.r(st)), float(POT.r(sb))
    for i in range(n):
        th = i * TAU / n + n_(0, .006)
        m = Motif(th, sb, BAND, True)
        w = lambda y, inset=0.: math.pi / n * float(POT.r(sb - y)) - inset
        side = lambda y, inset: (w(y, inset) * (1 - max(0, (y / H - .30) / .70) ** 2.3) if y < H else 0)
        for sx in (-1, 1):
            for inset, top, rad, col in ((.085, 0., .058, WHITE), (.245, .34, .030, BLACK)):
                ys = np.linspace(0, H - top, 15)
                m.line([(sx * max(0, side(min(H, y * H / (H - top)), inset)), y) for y in ys], np.array([rad, rad, rad * .95, rad * .85]), col, .003)
        # 뒷잎: 두 앞잎의 어깨 사이를 흰 흙으로 메우고 먹빛 꺾쇠를 넣는다
        W = w(H)
        for sx in (-1, 1):
            for y in np.linspace(H, H - .46, 9):
                x0 = side(min(y, H - 1e-6), .06)
                xw = w(y)
                if x0 < xw - .02:
                    m.line([(sx * x0, y), (sx * (xw + .07), y - .03)], .042)
            m.line([(sx * w(H - .58), H - .60), (sx * (w(H) - .22), H - .77), (sx * (side(H - 1.02, 0) + .05), H - 1.03)], [.036, .034, .014], BLACK)
        # 구슬: 위로 한 줄, 아래는 셋씩 무더기
        k = int(u(4, 6.4))
        dots = [(n_(0, .03), .95 + .305 * z) for z in range(k)] + [(-.15, .66), (.16, .68), (-.31, .36), (.0, .37), (.32, .38)][:int(u(4, 5.9))] + ([(-.18, .12)] if u(0, 1) < .3 else [])
        for x, y in dots:
            c = (x * rb / 8.2 + n_(0, .02), y + n_(0, .02))
            R = u(.098, .118)
            a = np.arange(9) / 8 * TAU
            m.line(np.stack([c[0] + np.cos(a) * R, c[1] + np.sin(a) * R], 1), .030)
            m.line([c], R * .52, BLACK)
        m.put()
    for d, rad, c in ((.10, .05, WHITE), (.30, .024, BLACK)):
        circle(sb + d, rad, c)
    circle(st + .0, .045, WHITE)


def build():
    ruyi()
    lotus()
    spots = rings()
    out = outside(spots)
    c = clouds()
    print('원 안의 학', len(spots), '원 밖의 학', out, '구름', c, '무늬', len(motifs), '붓놀림', len(strokes))
    return np.array(motifs), np.array(strokes)


def pack(path, meta, arrays):
    """shared/stage.js의 readPack이 읽는 묶음"""
    blob, head = b'', dict(meta)
    for k, (t, a) in arrays.items():
        a = np.asarray(a).astype(dict(u1='u1', i2='<i2', u2='<u2', f4='<f4')[t])
        blob += b'\0' * (-len(blob) % 4)
        head[k] = [t, len(blob), int(a.size)]
        blob += a.tobytes()
    j = json.dumps(head, separators=(',', ':'), ensure_ascii=False).encode()
    j += b' ' * (-len(j) % 4)
    raw = len(j).to_bytes(4, 'little') + j + blob
    with open(path, 'wb') as f:
        f.write(gzip.compress(raw, 9, mtime=0))
    print(path.split('/')[-1], os.path.getsize(path))


if __name__ == '__main__':
    M, K = build()
    C = cracks(POT, 0.05, POT.S - .2, seed=5, fine=.42, coarse=1.05, tries=60000)
    print('잔금', len(C))
    here = os.path.dirname(os.path.abspath(__file__))
    L = POT.loop()
    C[:, 0], C[:, 2] = C[:, 0] % TAU, C[:, 2] % TAU
    pack(here + '/web/src/pattern.bin.gz', {'S': POT.S, 'nInner': len(POT.inn), 'nOuter': len(POT.out), 'rings': 46, 'out': 23}, {
        'loop': ('f4', L), 'motif': ('f4', M),
        'pos': ('i2', np.round(K[:, :4] / .002)), 'rad': ('u1', np.clip(np.round(K[:, 4:6] / .001), 1, 255)), 'col': ('u1', K[:, 6]), 'mot': ('u2', K[:, 7]),
        'crack': ('u2', np.round(np.stack([C[:, 0] / TAU * 65535, C[:, 1] / POT.S * 65535, C[:, 2] / TAU * 65535, C[:, 3] / POT.S * 65535], 1))),
        'crackw': ('u1', np.stack([np.clip(C[:, 4] / .00005, 1, 255), np.clip(C[:, 5] * 255, 0, 255)], 1))})
