"""물레로 빚은 그릇을 만드는 도구. 청자 매병에 쓰지만 다른 도자기에도 그대로 쓸 수 있다.
   Pot(바깥 조절점, 안쪽 조절점)이 윤곽을 매끈한 곡선으로 잇고, cracks()가 유약의 잔금을 키운다. 길이는 모두 cm."""
import math
import numpy as np


def smooth(points, step=.05):
    """조절점을 지나는 매끈한 곡선(구심 Catmull-Rom)을 step 간격으로 다시 나눈다. 점의 셋째 값이 1이면 거기서 꺾인다"""
    pts = np.array([p[:2] for p in points], float)
    corner = [i for i, p in enumerate(points) if len(p) > 2 and p[2]]
    cuts = sorted({0, *corner, len(pts) - 1})
    out = []
    for a, b in zip(cuts[:-1], cuts[1:]):
        q = pts[a:b + 1]
        if len(q) == 2:
            out.append(q)
            continue
        ext = np.vstack([2 * q[0] - q[1], q, 2 * q[-1] - q[-2]])
        for i in range(1, len(ext) - 2):
            p0, p1, p2, p3 = ext[i - 1:i + 3]
            t0 = 0.
            t1 = t0 + math.sqrt(np.hypot(*(p1 - p0)))
            t2 = t1 + math.sqrt(np.hypot(*(p2 - p1)))
            t3 = t2 + math.sqrt(np.hypot(*(p3 - p2)))
            t = np.linspace(t1, t2, 60)[:, None]
            a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
            a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
            a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
            b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
            b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
            out.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    c = np.vstack(out)
    c = c[np.r_[True, np.hypot(*np.diff(c, axis=0).T) > 1e-6]]
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
    n = max(2, int(round(s[-1] / step)) + 1)
    u = np.linspace(0, s[-1], n)
    return np.stack([np.interp(u, s, c[:, 0]), np.interp(u, s, c[:, 1])], 1)


def even(c, s0, s1, sigma):
    """s0~s1 사이의 굽은 정도를 고르게 한다. 윤이 나는 겉면에서는 작은 울퉁불퉁함도 비친 모습에 드러난다"""
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
    step = s[1]
    n = int(sigma * 3 / step)
    g = np.exp(-.5 * (np.arange(-n, n + 1) * step / sigma) ** 2)
    g /= g.sum()
    pad = np.vstack([2 * c[0] - c[n:0:-1], c, 2 * c[-1] - c[-2:-n - 2:-1]])
    f = np.stack([np.convolve(pad[:, k], g, 'valid') for k in (0, 1)], 1)
    w = np.clip(np.minimum(s - s0, s1 - s) / (sigma * 1.5), 0, 1)[:, None]
    w = w * w * (3 - 2 * w)
    return c + (f - c) * w


class Pot:
    """그릇의 윤곽. r(s), h(s)는 바깥면을 따라 잰 길이 s에서의 반지름과 높이"""
    def __init__(self, outer, inner, base, soft=None):
        self.out, self.inn, self.base = smooth(outer), smooth(inner), smooth(base)
        if soft:
            self.out = even(self.out, *soft)
        d = np.hypot(*np.diff(self.out, axis=0).T)
        self.s = np.r_[0, np.cumsum(d)]
        self.S = self.s[-1]

    def r(self, s):
        return np.interp(s, self.s, self.out[:, 0])

    def h(self, s):
        return np.interp(s, self.s, self.out[:, 1])

    def at(self, h, lo=0.):
        """높이 h인 곳의 s"""
        i = self.s >= lo
        return float(np.interp(-h, -self.out[i, 1], self.s[i]))

    def loop(self):
        """안쪽 바닥 가운데 → 입 → 바깥 → 굽 → 바닥 가운데"""
        return np.vstack([self.inn, self.out[1:], self.base[1:]])


def cracks(pot, s0, s1, seed=1, fine=.62, coarse=1.7, tries=26000):
    """유약의 잔금. 금은 이미 있는 금에서 멀리 떨어진 곳에서 나서, 다른 금을 만나면 직각에 가깝게 멈춘다.
       돌려주는 값: [각, s, 각, s, 굵기, 물든 정도]의 짧은 선분들"""
    rng = np.random.default_rng(seed)
    cell = .06
    R0 = pot.out[:, 0].max()
    W, H = int(2 * math.pi * R0 / cell), int((s1 - s0) / cell) + 2
    grid = np.zeros((H, W), np.int32)
    ang = np.zeros((H, W), np.float32)
    dist = np.full((H, W), 99., np.float32)
    rs = pot.r(s0 + np.arange(H) * cell)
    segs = []
    noise = [(rng.uniform(1, 4), rng.uniform(.1, .5), rng.uniform(0, 6.28)) for _ in range(5)]

    def size(th, s):
        v = sum(math.sin(round(a) * th + b * s + c) for a, b, c in noise) / 5
        return coarse * (1 - .5 * (.5 + v)) if v < .5 else fine

    def stamp(th, s, a, k):
        """가까운 금까지의 거리와 그 방향을 둘레에 적어 둔다"""
        iy, m = int((s - s0) / cell), int(2.2 / cell)
        y0, y1 = max(0, iy - m), min(H, iy + m + 1)
        ys = np.arange(y0, y1)
        for y in ys[::1]:
            half = int(min(W / 2 - 1, 2.2 / (rs[y] * 2 * math.pi / W)))
            xs = np.arange(-half, half + 1)
            ix = (int(th / (2 * math.pi) * W) + xs) % W
            d = np.hypot(xs * rs[y] * 2 * math.pi / W, (y - iy) * cell)
            old = dist[y, ix]
            b = d < old
            dist[y, ix[b]] = d[b]
            ang[y, ix[b]] = a

    k = 0
    for t in range(tries):
        th, s = rng.uniform(0, 2 * math.pi), rng.uniform(s0 + .1, s1 - .1)
        iy, ix = int((s - s0) / cell), int(th / (2 * math.pi) * W) % W
        d = dist[iy, ix]
        if d < size(th, s) * rng.uniform(.75, 1.2):
            continue
        k += 1
        first = d > 90
        a0 = rng.normal(math.pi / 2, .75) if first else ang[iy, ix] + math.pi / 2 + rng.normal(0, .3)
        width = rng.uniform(.0035, .0065) * (1.35 if first or rng.random() < .12 else 1)
        stain = max(0, rng.normal(.1, .35))
        for side in (0, math.pi):
            a, x, y, bend = a0 + side, th, s, rng.normal(0, .06)
            length = rng.uniform(4, 16) if first or rng.random() < .2 else rng.uniform(1.5, 7)
            run, last = 0., None
            while run < length:
                bend = bend * .82 + rng.normal(0, .045)
                a += bend
                st = .14
                r = max(.5, float(pot.r(y)))
                x2, y2 = x + math.cos(a) * st / r, y + math.sin(a) * st
                if not s0 < y2 < s1:
                    break
                hit = False
                for f in (.5, 1.):
                    gy, gx = int((y + (y2 - y) * f - s0) / cell), int((x + (x2 - x) * f) / (2 * math.pi) * W) % W
                    if grid[gy, gx] not in (0, k):
                        hit = True
                w = width * min(1, (length - run) / 1.2 + .25)
                segs.append((x, y, x2, y2, w, stain))
                for f in (.0, .5, 1.):
                    gy, gx = int((y + (y2 - y) * f - s0) / cell), int((x + (x2 - x) * f) / (2 * math.pi) * W) % W
                    if grid[gy, gx] == 0:
                        grid[gy, gx] = k
                if last is None or run - last > .4:
                    stamp(x2 % (2 * math.pi), y2, a, k)
                    last = run
                x, y, run = x2, y2, run + st
                if hit:
                    break
    return np.array(segs)


def _hash(i, j, k):
    n = (i.astype(np.int64) * 374761393 + j.astype(np.int64) * 668265263 + k.astype(np.int64) * 2147483647) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff).astype('f4') / 65535


def noise(p):
    """부드러운 값 노이즈. p: [..., 3]"""
    i = np.floor(p).astype(np.int64)
    f = (p - i).astype('f4')
    f = f * f * (3 - 2 * f)
    out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
                out = out + w * _hash(i[..., 0] + a, i[..., 1] + b, i[..., 2] + c)
    return out


def fbm(p):
    return noise(p) * .5 + noise(p * 2.03 + 7) * .27 + noise(p * 4.1 + 19) * .15 + noise(p * 8.3 + 31) * .08
