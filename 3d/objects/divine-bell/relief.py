"""돋을새김을 그리는 판. 단위는 mm, y가 위. 획과 꽃잎을 겹쳐 놓으면 높이 그림이 된다.
Board에 stroke(획), petal(꽃잎), dome(둥근 알)을 쌓고, 덩굴과 꽃은 그 위의 함수로 짠다. 뒤에 놓은 것이 위에 온다."""
from forge import *
class Board:
    def __init__(s, x0, y0, x1, y1, res=.6, wrap=False):                  # wrap: 가로로 이어지는 띠
        s.s = res; s.x0, s.y0 = x0, y0; s.w = int(round((x1 - x0) / res)) + (0 if wrap else 1); s.h = int(round((y1 - y0) / res)) + 1; s.F = np.zeros((s.h, s.w), f32); s.wrap = wrap; s.per = s.w * res; s.base = 0.; s.M = np.eye(2); s.o = np.zeros(2); s.k = 1.; s.st = []
    def at(s, p=(0, 0), deg=0, k=1., flip=False):                         # 안에서 그리는 것을 옮기고 돌리고 뒤집는다
        class X:
            def __enter__(_): s.st.append((s.M, s.o, s.k)); a = np.radians(deg); R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]]); s.o = s.o + s.M @ V(p); s.M = s.M @ R @ np.diag([-k if flip else k, k]); s.k *= k; return s
            def __exit__(_, *e): s.M, s.o, s.k = s.st.pop()
        return X()
    def pt(s, P): return np.asarray(P, float) @ s.M.T + s.o
    def rng(s, a, b, m):                                                   # 그 네모를 덮는 칸들. 이어지는 띠면 여러 번 돌려준다
        for o in ((-s.per, 0, s.per) if s.wrap else (0,)):
            i0, i1 = int((a[0] - m + o - s.x0) / s.s), int((b[0] + m + o - s.x0) / s.s) + 2; j0, j1 = int((a[1] - m - s.y0) / s.s), int((b[1] + m - s.y0) / s.s) + 2; i0, j0, i1, j1 = max(i0, 0), max(j0, 0), min(i1, s.w), min(j1, s.h)
            if i1 > i0 and j1 > j0: yield (slice(j0, j1), slice(i0, i1)), s.x0 + i0 * s.s - o, s.y0 + j0 * s.s
    def lay(s, Q, d, f, over=.5, lift=0., notch=.8, nd=.9, r=1.3):         # 거리 d(속이 음수)와 높이 f를 얹는다. over: 밑의 높이를 얼마나 따라가나, notch: 둘레에 파는 골
        e = np.clip(-d / r, 0, 1); round_ = np.sqrt(np.maximum(0, 1 - (1 - e) ** 2)); G = s.F[Q]; U = G if over > .8 else box(G, max(1, int(3.5 / s.s))); g = f * round_ + over * U + lift * round_; ins = d < 0; edge = notch * np.clip(1 - d / nd, 0, 1) * (~ins); s.F[Q] = np.where(ins, np.maximum(g, G * (1 - round_) + g * round_), np.minimum(G, np.maximum(G - edge, np.minimum(G, 0))))
    def stroke(s, L, w, H=5., n=0, dep=.8, over=.35, lift=0., notch=.8, r=None, flat=.55, sq=1.0, dots=None):   # w(t): 반너비, n: 세로 골, flat: 등의 납작함(0이면 둥근 등), dots: 골의 깊이가 끝에서 사라지는 자리
        L = s.pt(np.asarray(L, float)[:, :2]); k = s.k; tt = np.linspace(0, 1, 40); wm = float(np.max(w(tt))) * k
        for Q, x0, y0 in s.rng(L.min(0), L.max(0), wm + 3):
            hh, ww = Q[0].stop - Q[0].start, Q[1].stop - Q[1].start; g = lines([L], x0, y0, s.s, ww, hh); al = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; t = g['arc'] / al[-1]; W = np.maximum(w(t) * k, .15); d = g['d'] - W; X, Y = np.meshgrid(g['X'], g['Y']); T = np.gradient(L, axis=0); tx, ty, px, py = [np.interp(g['arc'], al, v) for v in (T[:, 0], T[:, 1], L[:, 0], L[:, 1])]
            u = np.clip(np.where(tx * (Y - py) - ty * (X - px) > 0, 1, -1) * g['d'] / W, -1, 1); a = np.abs(u); f = H * k ** .5 * np.minimum(1, (W / (wm * .8 + 1e-6)) ** .55) * (flat + (1 - flat) * (1 - a * a))
            if n: b = (u * n / 2 + .5 * (n % 2 == 0)) % 1 * 2 - 1; f = f - dep * k ** .5 * np.maximum(0, 1 - 2.6 * b * b) ** 1.5 * ss(1.02, .7, a) * ss(.9, 2.2, W / k)
            s.lay(Q, d, f.astype(f32), over, lift, notch, r=r or min(max(.42 * wm, .8), 3.2))
        return s
    def petal(s, p, deg, L, W, H=5., lobes=3, cup=.45, tip=.12, vein=.5, over=.35, lift=0., notch=.9, pt=.0, rib=0):   # 밑이 좁고 끝이 물결치는 꽃잎. p: 밑, cup: 속이 파인 정도, pt: 끝을 뾰족하게, rib: 살의 수
        with s.at(p, deg - 90):
            c = s.pt((0, L * .55)); k = s.k; R = max(L * .62, W * 1.2) * k; I = np.linalg.inv(s.M)
            for Q, x0, y0 in s.rng(c - R, c + R, 3):
                X, Y = np.meshgrid(x0 + np.arange(Q[1].stop - Q[1].start) * s.s - s.o[0], y0 + np.arange(Q[0].stop - Q[0].start) * s.s - s.o[1]); u, v = I[0, 0] * X + I[0, 1] * Y, I[1, 0] * X + I[1, 1] * Y - L * .55
                b = np.where(v > 0, L * .45, L * .55); nx, ny = u / W, v / b; q = np.hypot(nx, ny) + 1e-6; a = np.arctan2(nx, ny); base = 1 - .34 * ss(1.7, 3.05, np.abs(a)) + pt * np.exp(-(a / .28) ** 2); wv = tip * (1 - np.abs(np.cos(a * lobes / 2 * 1.0 if lobes % 2 == 0 else a * lobes / 2))) * ss(2.5, 1.7, np.abs(a)); rr = base - wv; d = (q - rr) * np.minimum(W, b) * k * .92
                h = np.clip(q / rr, 0, 1); f = H * k ** .5 * (1 - cup * (1 - h ** 2.2) * ss(-.95, -.2, v / b)); f = f + vein * H * .35 * np.exp(-(u / (W * .10)) ** 2) * ss(1, .5, h) * k ** .5
                if rib: f = f - .16 * H * k ** .5 * np.maximum(0, np.cos(a * rib)) ** 3 * ss(.35, .8, h)
                s.lay(Q, d, f.astype(f32), over, lift, notch, r=min(.32 * min(W, L) * k, 2.6))
        return s
    def dome(s, p, r, H=4., hole=0., over=.35, lift=0., notch=.8, e=.5, el=1., deg=0):   # 둥근 알. hole: 가운데 구멍의 반지름 비율, el: 길쭉한 정도
        c = s.pt(p); k = s.k; R = r * k * max(el, 1); a = np.radians(deg) + np.arctan2(s.M[1, 0], s.M[0, 0])
        for Q, x0, y0 in s.rng(c - R, c + R, 3):
            X, Y = np.meshgrid(x0 + np.arange(Q[1].stop - Q[1].start) * s.s - c[0], y0 + np.arange(Q[0].stop - Q[0].start) * s.s - c[1]); u, v = np.cos(a) * X + np.sin(a) * Y, -np.sin(a) * X + np.cos(a) * Y; q = np.hypot(u / el, v); d = q - r * k; f = H * k ** .5 * np.sqrt(np.maximum(0, 1 - (q / (r * k)) ** 2 * (1 - e * .5)))
            if hole: f = f - H * k ** .5 * .8 * ss(hole, hole * .45, q / (r * k))
            s.lay(Q, d, f.astype(f32), over, lift, notch, r=min(.5 * r * k, 2.4))
        return s
    def ring(s, p, r, w, H=3., over=.3, lift=0.): t = np.linspace(0, 2 * pi, 80); return s.stroke(np.stack([p[0] + r * np.cos(t), p[1] + r * np.sin(t)], 1), lambda q: w + 0 * q, H, over=over, lift=lift)
    def beads(s, L, r, pitch, H=3.2, over=.2, line=0., gap=.6, H2=2.2):     # 연주문: 선 위의 구슬 줄과 두 가장자리 선
        L = np.asarray(L, float); al = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; n = max(1, int(round(al[-1] / pitch)))
        if line:
            T = np.gradient(L, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = np.stack([-T[:, 1], T[:, 0]], 1); [s.stroke(L + N * o * (r + gap + line), lambda q: line + 0 * q, H2, over=over) for o in (1, -1)]
        for i in range(n): q = (i + .5) / n * al[-1]; s.dome((np.interp(q, al, L[:, 0]), np.interp(q, al, L[:, 1])), r, H, over=over)
        return s

tap = lambda a, b, c: (lambda t: np.interp(t, [0, .12, .5, .85, 1], [a * .8, a, b, c, c * .7]))
def turn(p, ang, L, hand, r, turns=.95, bend=.22, n=8):                     # 줄기가 뻗다가 끝이 말리는 선. 끝의 자리도 돌려준다
    p = V(p); a = np.radians(ang); U = V(np.cos(a), np.sin(a)); W = V(-np.sin(a), np.cos(a)) * hand; q = [p, p + U * L * .33 - W * L * bend * .55, p + U * L * .68 - W * L * bend]; c = p + U * L * .90 - W * L * bend + W * r; b = np.linspace(.15, turns * 2 * pi, 15); R = r * (1 - .60 * (b / b[-1]) ** .8); q += [c - W * np.cos(k) * m + U * np.sin(k) * m for k, m in zip(b, R)]; return spline(q, n)
def frond(B, p, ang, L, hand=1, H=6., n=4, w=None, r=None, knob=True, turns=.95, bend=.22, lift=0., spread=1.):   # 아칸서스 잎: 등줄기가 말리고 바깥쪽에 말린 갈래가 겹쳐 돋는다
    r = r or L * .17; w = w or L * .085; X = turn(p, ang, L, hand, r, turns, bend); al = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]; at = lambda t: V(np.interp(t * al[-1], al, X[:, 0]), np.interp(t * al[-1], al, X[:, 1]))
    for i in range(n):
        t = .10 + .44 * i / max(1, n - 1); q = at(t); d = at(t + .03) - q; a = np.degrees(np.arctan2(d[1], d[0])); l = L * (.40 - .05 * i) * spread; Y = turn(q, a - hand * (58 - 7 * i), l, hand, l * .20, .62, .10); B.stroke(Y, lambda t, w=w: w * np.interp(t, [0, .3, .62, .85, 1], [.55, 1.0, .92, .80, .85]), H * .82, n=2, dep=1.0, over=.25, lift=lift, flat=.45)
        if knob: B.dome(Y[-1], w * .62, H * .75, over=.3, lift=lift)
    B.stroke(X, lambda t: w * np.interp(t, [0, .25, .6, .9, 1], [.7, 1.15, .95, .72, .8]), H, n=3, dep=.9, over=.3, lift=lift, flat=.45)
    if knob: B.dome(X[-1], w * .85, H * .9, hole=.4, over=.3, lift=lift)
    return X
def acan(B, p, ang, L, hand=1, H=6., n=4, over=.10, lift=0., bend=1., fat=1., curl=1.):   # 아칸서스 잎: 휘는 등줄기의 바깥쪽에 둥근 갈래가 겹쳐 돋고 끝은 말린다. 등은 납작하고 잎맥은 파였다
    a = np.radians(ang); t = np.linspace(0, 1, 40); th = a + hand * (-.35 + 1.0 * bend * t ** 1.6 + 2.5 * curl * np.maximum(0, t - .62) ** 1.15 / .38); st = L * 1.12 * (1 - .55 * ss(.6, 1, t)) / 39; X = V(p) + np.cumsum(np.stack([np.cos(th), np.sin(th)], 1) * st[:, None], 0); at = lambda q: V(np.interp(q, t, X[:, 0]), np.interp(q, t, X[:, 1])); dr = lambda q: np.degrees(np.interp(q, t, th))
    w = L * .085 * fat / (1 + max(0, L - 30) / 130); O = lambda q, o: at(q) + V(np.sin(np.radians(dr(q))), -np.cos(np.radians(dr(q)))) * hand * o; B.stroke(np.array([O(q, L * .055 * fat) for q in np.linspace(0, .8, 9)]), lambda k: L * .105 * fat * np.interp(k, [0, .25, .7, 1], [.45, 1, .85, .5]), H * .72, over=over, lift=lift, flat=.8)
    for i in range(n)[::-1]:                                                # 바깥 갈래: 끝쪽부터 밑으로 겹친다
        q = .06 + .62 * i / max(1, n - 1); l = L * (.34 + .12 * np.sin(pi * (i + .7) / n)) * fat; u = dr(q) - hand * (50 - 14 * i / n); c = np.radians(u); d = V(np.cos(c), np.sin(c)); o = O(q, L * .02); B.petal(o, u, l, l * .43, H * .80, lobes=3, cup=.22, tip=.17, over=over, lift=lift, vein=0, pt=.08)
        if L > 15: B.stroke([o + d * l * .10, o + d * l * .50 + V(-d[1], d[0]) * hand * l * .03, o + d * l * .80 + V(-d[1], d[0]) * hand * l * .10], lambda k, l=l: l * .040 * (1.25 - k), -H * .20, over=1., notch=0)
    for i in range(2 if n > 3 else 0): q = .20 + .28 * i; l = L * (.22 - .04 * i) * fat; B.petal(O(q, -L * .01), dr(q) + hand * 46, l, l * .46, H * .70, lobes=3, cup=.25, tip=.15, over=over, lift=lift, vein=0)
    B.stroke(X, lambda k: w * np.interp(k, [0, .2, .6, .9, 1], [.6, 1.0, .85, .7, .9]), H, n=2, dep=1.0, over=over, lift=lift, flat=.5); B.dome(X[-1], w * 1.35, H * .92, hole=.42, over=over, lift=lift); return X
def bud(B, p, ang, R, H=6., seed=0, lift=0.):                                # 말린 꽃구름 송이: 물결치는 둘레, 둥근 갈래, 가운데 눈
    with B.at(p, ang):
        for i, a in enumerate((-126, 126, -78, 78, -30, 30)): q = V(np.cos(np.radians(a)), np.sin(np.radians(a))) * R * .52; B.dome(q, R * (.44 if abs(a) < 100 else .36), H * .78, over=.05, lift=lift, notch=1.0, e=.8)
        for a in (-78, 78, -30, 30): B.petal((0, 0), a, R * .86, R * .17, H * .20, lobes=1, cup=.5, tip=0, vein=0, over=.93, notch=.8)
        B.dome((-R * .06, 0), R * .33, H * .96, over=.05, lift=lift, notch=1.0); B.ring((-R * .06, 0), R * .19, R * .035, H * .14, over=.95); B.dome((-R * .06, 0), R * .09, H * .22, over=.92)
class Fill:                                                                # 빈 데를 찾아 잎을 채운다: 가장 큰 빈 동그라미에 그 크기의 잎을 놓기를 되풀이한다
    def __init__(s, B, x0, y0, x1, y1, g=3.): s.B = B; s.g = g; s.X, s.Y = np.meshgrid(np.arange(x0, x1, g), np.arange(y0, y1, g)); s.box = (x0, y0, x1, y1); s.D = np.full(s.X.shape, 1e3)
    def scan(s, sym=None):
        B, q = s.B, int(round(s.g / s.B.s)); i = ((s.X - B.x0) / B.s).astype(int).clip(0, B.w - 1); j = ((s.Y - B.y0) / B.s).astype(int).clip(0, B.h - 1); O = B.F[j, i] > .25; E = O.copy(); E[1:-1, 1:-1] = O[1:-1, 1:-1] & ~(O[2:, 1:-1] & O[:-2, 1:-1] & O[1:-1, 2:] & O[1:-1, :-2]); P = np.stack([s.X[E], s.Y[E]], 1); D = np.minimum(np.minimum(s.Y - s.box[1], s.box[3] - s.Y), np.minimum(s.X - s.box[0], s.box[2] - s.X) if sym is not False else 1e3) + 1.5; s.N = np.zeros(s.X.shape + (2,))
        for k in range(0, len(P), 400): R = P[k:k + 400]; d = (s.X[..., None] - R[:, 0]) ** 2 + (s.Y[..., None] - R[:, 1]) ** 2; m = d.argmin(-1); v = np.sqrt(np.take_along_axis(d, m[..., None], -1)[..., 0]); u = v < D; D[u] = v[u]; s.N[u] = R[m[u]]
        D[O] = 0; s.D = D
    def run(s, rmin=9., rmax=30., put=None, n=80, seed=0):
        r = np.random.default_rng(seed); bad = np.zeros(s.D.shape, bool)
        for k in range(n):
            s.scan(); D = np.where(bad, 0, s.D); j, i = np.unravel_index(D.argmax(), D.shape); R = D[j, i]
            if R < rmin: break
            c = V(s.X[j, i], s.Y[j, i]); a = np.degrees(np.arctan2(*(c - s.N[j, i])[::-1])) if s.N[j, i].any() else r.uniform(0, 360); put(c, min(R, rmax), a, r, k); bad |= np.hypot(s.X - c[0], s.Y - c[1]) < s.g * 1.6
        return s
def paeony(B, p, ang, R, H=8., lift=0., seed=0, over=.10):                            # 옆에서 본 보상화: 뒤, 가운데, 앞의 꽃잎 세 켜와 씨방
    r = np.random.default_rng(seed)
    with B.at(p, ang - 90):
        for i, a in enumerate(np.linspace(-108, 108, 7)): B.petal((0, -R * .15), 90 + a + r.normal(0, 3), R * (1.02 - .10 * abs(a) / 108), R * .30, H * .62, lobes=5, cup=.55, tip=.16, over=over, lift=lift)
        for i, a in enumerate((-84, 84, -46, 46, 0)): B.petal((0, -R * .22), 90 + a + r.normal(0, 3), R * .84, R * .29, H * .84, lobes=5, cup=.6, tip=.16, over=over, lift=lift)
        for a in (-52, 52, 0): B.petal((0, -R * .30), 90 + a, R * .56, R * .21, H * 1.0, lobes=3, cup=.5, tip=.14, over=over, lift=lift)
        for a in (-128, 128): frond(B, (0, -R * .22), 90 + a, R * .62, -np.sign(a), H * .7, n=2, w=R * .07, lift=lift)
        B.dome((0, -R * .32), R * .17, H * 1.12, over=over, lift=lift); [B.dome((x * R, (-.30 + y) * R), R * .035, H * .22, over=.95) for x, y in ((0, .0), (-.07, .04), (.07, .04), (0, .09), (-.05, -.06), (.05, -.06))]
def rosette(B, p, R, n=8, H=6., n2=None, core=.34, seeds=True, deg=0, worn=0., inner=True):   # 위에서 본 연꽃: 바깥 꽃잎, 속잎, 씨방
    n2 = n2 or n
    with B.at(p, deg):
        for i in range(n): B.petal((0, 0), 360 * (i + .5) / n, R * .97, R * pi / n * .80, H * .55, lobes=2, cup=.35, tip=.05, vein=0, over=.05)
        for i in range(n): B.petal((0, 0), 360 * i / n, R, R * pi / n * .92, H * .82, lobes=2, cup=.50, tip=.06, vein=.4, over=.08)
        if inner:
            for i in range(n): B.petal((R * .30 * np.cos(2 * pi * i / n), R * .30 * np.sin(2 * pi * i / n)), 360 * i / n, R * .50, R * pi / n * .50, H * .34, lobes=3, cup=.4, tip=.12, vein=.5, over=.85, notch=.7)
        B.dome((0, 0), R * (core + .06), H * .9, over=.0); B.ring((0, 0), R * core, R * .035, H * .30, over=.9)
        if seeds:
            for i in range(9): q = (0, 0) if i == 0 else (R * core * .58 * np.cos(i * pi / 4), R * core * .58 * np.sin(i * pi / 4)); B.dome(q, R * .055, H * .30, over=.92, notch=.6)
def cavity(F, s, rs=(3, 9, 24)):                                             # 가려짐과 볼록함
    o = np.zeros_like(F); c = np.zeros_like(F)
    for r in rs: q = max(1, int(r / s)); b = box(F, q); o += np.maximum(0, b - F) / r; c += (F - b) / r
    return np.exp(-1.9 * o), c / len(rs)
def box(F, q, wrap=False):                                                   # 두 번 고르는 네모 평균(가우스에 가깝다)
    for _ in range(2):
        for ax in (0, 1): P = np.pad(F, [(q + 1, q) if a == ax else (0, 0) for a in (0, 1)], 'wrap' if wrap and ax else 'edge'); C = np.cumsum(P, ax, dtype='f8'); n = F.shape[ax]; F = ((np.take(C, np.arange(2 * q + 1, 2 * q + 1 + n), ax) - np.take(C, np.arange(n), ax)) / (2 * q + 1)).astype(f32)
    return F
def shade(F, s, sun=(-.75, .45, .42), px=None):                             # 미리보기: 옆빛을 받은 모습
    gy, gx = np.gradient(F, s); n = np.stack([-gx, -gy, np.ones_like(F)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); l = unit(V(sun)); ao, c = cavity(F, s); v = unit(l + (0, 0, 1)); I = .16 * ao + .62 * ao ** .6 * np.maximum(0, n @ l) + .5 * np.maximum(0, n @ v) ** 24 + .10 * np.clip(c, -1, 1); return (np.clip(I, 0, 1) ** .6 * 255).astype('u1')[::-1]
def show(F, s, out, w=1600):
    from PIL import Image
    i = Image.fromarray(shade(F, s)); i.resize((w, max(1, round(w * i.height / i.width))), Image.LANCZOS).save(out, quality=92)
