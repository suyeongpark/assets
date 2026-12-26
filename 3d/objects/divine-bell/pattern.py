"""종 몸의 띠무늬: 상대, 유곽의 테와 연꽃, 당좌, 하대, 천판의 꽃잎 테. 무늬의 짜임(보상당초, 연주문, 납작한 연꽃 아홉)은 유물을 따르고 덩굴과 잎은 새로 그렸다"""
from relief import *
def vine(B, P, w=3.6, H=5.0, n=2, over=.12): return B.stroke(spline(np.array(P, float), 14), tap(w * .8, w, w * .8), H, n=n, dep=.9, over=over, flat=.5)
def border(B, L, r=3.5, pitch=9.6, line=1.15, H=3.4): return B.beads(L, r, pitch, H, line=line, gap=.7, H2=2.6)
def spray(B, p, ang, L, H=6.):                                              # 한데서 돋은 잎 다발: 좌우의 잎은 밖으로 말리고 가운데 꽃봉오리가 선다
    for q, l in ((66, .70), (30, .92)):
        for g in (1, -1): acan(B, p, ang + g * q, L * l, -g, H * .9, 5, bend=-.15, fat=.82, curl=.9)
    a = np.radians(ang); U = V(np.cos(a), np.sin(a)); B.stroke([V(p), V(p) + U * L * .55], lambda t: L * .022 + 0 * t, H, n=2, over=.1); paeony(B, V(p) + U * L * .72, ang, L * .26, H * 1.15, seed=2)
def leaves(B, sym=False, H=5.6, big=1.0):                                    # 빈 데를 채우는 잎과 송이
    def put(c, R, a, r, k):
        for f in ((1, -1) if sym else (1,)):
            with B.at((0, 0), 0, 1, f < 0):
                q = a + (k % 5 - 2) * 9
                if k % 4 != 3: d = V(np.cos(np.radians(q)), np.sin(np.radians(q))); g = 1 if k % 2 else -1; acan(B, c - d * R * .98, q, R * 2.0 * big, g, H * min(1, .72 + R / 60), 4 if R > 12 else 3, bend=.5)
                else: bud(B, c, q, R * .92, H * .88)
    return put
def paeon(B, p, ang, R, H=8., seed=0):                                       # 보상화 한 송이와 받침잎
    for g in (1, -1): acan(B, V(p) - V(np.cos(np.radians(ang)), np.sin(np.radians(ang))) * R * .35, ang + g * 118, R * 1.0, -g, H * .7, 3, bend=.7)
    paeony(B, p, ang, R, H, seed=seed)
def clear(B, y0, y1): B.F[:int((y0 - B.y0) / B.s)] = 0; B.F[int((y1 - B.y0) / B.s) + 1:] = 0
def sangdae(W, H, res=.6):                                                   # 상대 한 마디(45도). 가운데 꽃을 두고 좌우가 마주 본다. 가로로 이어진다
    B = Board(-W / 2, 0, W / 2, H, res, wrap=True); y0, y1 = 15., H - 7.; m = (y0 + y1) / 2; h = (y1 - y0) / 2
    for s in (1, -1):
        with B.at((0, 0), 0, 1, s < 0):
            vine(B, [(h * .30, m - h * .82), (h * .95, m - h * .86), (h * 1.42, m - h * .25), (h * 1.30, m + h * .42), (h * .92, m + h * .74)], 3.4)
            vine(B, [(W / 2 - 2, m + h * .92), (W / 2 - h * .5, m + h * .84), (h * 1.75, m + h * .55), (h * 1.52, m - h * .08), (h * 1.72, m - h * .62), (h * 2.0, m - h * .80)], 3.4)
            paeon(B, (h * 1.98, m - h * .06), 62, h * .50, 7.2, seed=3)
    spray(B, (W / 2, m - h * .98), 90, h * 1.66, 6.2); paeon(B, (0, m - h * .02), 90, h * .80, 8.4, seed=1)
    Fill(B, 0, y0, W / 2, y1).run(8.2, 26, leaves(B, True), 60, seed=2); clear(B, 13.5, H - 6.5); border(B, [(-W / 2, 6.6), (W / 2, 6.6)], 3.5, W / 66); B.stroke([(-W, H - 3), (W, H - 3)], lambda t: 2.4 + 0 * t, 3.4); return B
def scroll(B, L, h, n, seed=0, H=5.4):                                       # 고리를 이루며 이어지는 덩굴 띠(0..L, 0..h). 고리마다 꽃 하나
    P = L / n; m = h / 2; R = min(P * .46, h * .43); r = np.random.default_rng(seed)
    for i in range(n):
        x = P * (i + .5); s = 1 if i % 2 == 0 else -1; th = np.radians(np.linspace(205, 205 - 372, 26)) * s; arc = np.stack([x + R * np.cos(th), m + R * np.sin(th)], 1); vine(B, arc[:-1], R * .068, H); x2 = x + P
        if i < n - 1: vine(B, [(x + R * .55, m - s * R * .84), (x + P * .5, m - s * R * .70), (x + P - R * .9, m - s * R * .35)], R * .066, H)
        a = 90 * s + r.normal(0, 25); paeony(B, (x, m), a, R * .78, H * 1.3, seed=int(r.integers(99)))
def frame(W1, H, T, res=.6):                                                 # 유곽의 테(ㄷ자). 너비 W1, 높이 H, 테의 너비 T. 가운데가 x=0. 곧은 네모로 그리고 종에 붙일 때 위를 좁힌다
    b = 13.5; h = T - 2 * b; O = Board(-W1 / 2, 0, W1 / 2, H, res); A = Board(0, 0, W1 - 2 * b, h, res); scroll(A, W1 - 2 * b, h, 7, 4); Fill(A, 0, 0, W1 - 2 * b, h, 2.6).run(7.2, 16, leaves(A, H=5.), 90, seed=1); C = Board(0, 0, H - T + b, h, res); scroll(C, H - T + b, h, 5, 9); Fill(C, 0, 0, H - T + b, h, 2.6).run(7.2, 16, leaves(C, H=5.), 70, seed=5)
    def put(F, x, y): i = int(round((x + W1 / 2) / res)); j = int(round(y / res)); a, c = min(F.shape[0], O.h - j), min(F.shape[1], O.w - i); O.F[j:j + a, i:i + c] = np.maximum(O.F[j:j + a, i:i + c], F[:a, :c])
    put(A.F, -W1 / 2 + b, b); put(C.F.T, -W1 / 2 + b, T - b); put(C.F.T[:, ::-1], W1 / 2 - T + b, T - b); y = 6.5; x = W1 / 2 - T
    for s in (1, -1): border(O, [(s * (W1 / 2 - y), H + 4), (s * (W1 / 2 - y), y)]); border(O, [(s * (x + y), H + 4), (s * (x + y), T - y)])
    border(O, [(-W1 / 2 + y, y), (W1 / 2 - y, y)]); border(O, [(-x - y, T - y), (x + y, T - y)]); return O
def lotus(R=62, res=.5, seed=0):                                             # 유곽 안의 납작한 연꽃: 바깥에 작은 꽃잎 열여섯, 안에 알 박힌 씨방
    m = R + 4; B = Board(-m, -m, m, m, res); n = 16; r = np.random.default_rng(seed); B.dome((0, 0), R * .97, 3.0, over=0, e=.2)
    for i in range(n): a = 2 * pi * i / n; u = V(np.cos(a), np.sin(a)); B.petal(u * R * .52, 360 * i / n, R * .47, R * .185, 5.4, lobes=1, cup=.75, tip=0, vein=.0, over=.35, notch=1.1); B.dome(u * R * .80, R * .045, 1.7, over=.9, el=1.6, deg=360 * i / n)
    B.dome((0, 0), R * .56, 7.2, over=0, e=.3); B.ring((0, 0), R * .50, R * .040, 2.4, over=.93); B.ring((0, 0), R * .40, R * .018, 1.2, over=.93)
    for q, k in ((0, 1), (.21, 7)):
        for i in range(k): a = 2 * pi * i / k + .3; B.dome((R * q * np.cos(a), R * q * np.sin(a)), R * .052, 2.2, hole=.35, over=.93)
    return B
def dangjwa(R=255, res=.8, worn=1., seed=0):                                 # 당좌: 여덟 잎 보상연화. 가운데는 치인 자리라 닳았다
    m = R + 7; B = Board(-m, -m, m, m, res)
    for i in range(8): B.petal((0, 0), 45 * i, R * .98, R * .36, 9, lobes=3, cup=.30, tip=.08, over=0, vein=0)
    for i in range(8): B.petal((0, 0), 45 * (i + .5), R, R * .375, 13, lobes=3, cup=.40, tip=.09, over=0, vein=0)
    for i in range(8):
        d = 45 * (i + .5); a = np.radians(d); U = V(np.cos(a), np.sin(a))
        b = np.radians(45 * i); [acan(B, V(np.cos(b), np.sin(b)) * R * .44, 45 * i - g * 8, R * .34, g, 5, 4, over=.4, lift=1.5, bend=.35, fat=.8) for g in (1, -1)]
        paeony(B, U * R * .70, d, R * .20, 8, over=.4, lift=2, seed=i); bud(B, V(np.cos(b), np.sin(b)) * R * .84, 45 * i, R * .060, 5, lift=3)
    B.dome((0, 0), R * .47, 11, over=0, e=.3); B.ring((0, 0), R * .450, R * .018, 4.0, over=.93); B.ring((0, 0), R * .375, R * .012, 2.6, over=.93)
    for i in range(48): a = 2 * pi * i / 48; B.dome((R * .412 * np.cos(a), R * .412 * np.sin(a)), R * .0135, 3, over=.93)
    for r, n in ((.0, 1), (.13, 6), (.26, 12)):
        for i in range(n): a = 2 * pi * i / n; B.dome((R * r * np.cos(a), R * r * np.sin(a)), R * .034, 4.2, over=.93)
    X, Y = np.meshgrid(B.x0 + np.arange(B.w) * res, B.y0 + np.arange(B.h) * res); q = np.hypot(X, Y * 1.05) / R; f = np.arctan2(Y, X); k = worn * .94 * ss(.50, .16, q + .06 * np.sin(f * 3 + 1 + seed) + .03 * np.sin(f * 7)); sm = box(B.F, int(11 / res)); dent = 5.0 * np.exp(-(q / .22) ** 2) * worn; B.F = (B.F * (1 - k) + (sm - 2.0) * k - dent).astype(f32); k = worn * .55 * ss(1.0, .5, q); B.F = np.maximum(-3, B.F * (1 - k) + box(B.F, int(2.6 / res)) * k).astype(f32); return B
def hadae(W, H, res=.6, worn=.5):                                            # 하대 한 마디: 굽이의 모서리(x=0)에 연꽃이 오고 사이를 보상당초가 잇는다. 가로로 이어진다
    B = Board(-W / 2, 0, W / 2, H, res, wrap=True); b0, b1 = 12., 26.; m = (b0 + H - b1) / 2; h = (H - b1 - b0) / 2; R = h * .74; c = W / 2
    for s in (1, -1):
        with B.at((0, 0), 0, 1, s < 0):
            vine(B, [(R * .9, m - h * .62), (c * .40, m - h * .84), (c * .60, m - h * .72), (c * .70, m - h * .18), (c * .66, m + h * .40), (c * .52, m + h * .66), (c * .40, m + h * .46)], 4.); vine(B, [(c * .68, m + h * .1), (c * .78, m + h * .62), (c * .93, m + h * .74)], 3.6); vine(B, [(c * .66, m - h * .5), (c * .76, m - h * .78), (c * .90, m - h * .62)], 3.6)
            paeon(B, (c * .525, m - h * .06), 84, h * .60, 8.2, seed=5); acan(B, (R * .96, m + h * .28), 74, h * .95, -1, 6, 5); acan(B, (R * .98, m - h * .22), -66, h * .8, 1, 6, 4)
    spray(B, (c, m - h * .98), 90, h * 1.72, 6.6); Fill(B, 0, b0 + 1, c, H - b1 - 1).run(8.6, 26, leaves(B, True, 5.8), 60, seed=7)
    with B.at((0, m - h * .08)):
        for i in range(8): B.petal((0, 0), 45 * i + 22.5, R * .97, R * .34, 8, lobes=1, cup=.3, tip=0, over=0, vein=0)
        for i in range(8): B.petal((0, 0), 45 * i, R, R * .37, 11, lobes=3, cup=.5, tip=.05, over=0, vein=0); a = np.radians(45 * i); B.petal((R * .5 * np.cos(a), R * .5 * np.sin(a)), 45 * i, R * .36, R * .17, 3.2, lobes=3, cup=.5, tip=.1, over=.93)
        B.dome((0, 0), R * .56, 10, over=0, e=.3); B.ring((0, 0), R * .535, R * .026, 3.0, over=.93); B.ring((0, 0), R * .415, R * .022, 2.6, over=.93)
        for i in range(44): a = 2 * pi * i / 44; B.stroke([(R * .44 * np.cos(a), R * .44 * np.sin(a)), (R * .505 * np.cos(a), R * .505 * np.sin(a))], lambda t: R * .015 + 0 * t, 2.2, over=.93)
    clear(B, b0 - 1.5, H - b1 + 2); border(B, [(-W / 2, 6.), (W / 2, 6.)], 2.6, W / 100, .9, 2.8); B.beads([(-W / 2, H - 14.5), (W / 2, H - 14.5)], 5.2, W / 58, 5.0, line=1.2, gap=1.0, H2=3.0); B.stroke([(-W, H - 3.6), (W, H - 3.6)], lambda t: 3.2 + 0 * t, 5.5); return B
if __name__ == '__main__':
    import sys, time
    o = sys.argv[1]; T = dict(sangdae=lambda: sangdae(600, 262), frame=lambda: frame(790, 640, 150), lotus=lotus, dangjwa=dangjwa, hadae=lambda: hadae(870, 285))
    for n in (sys.argv[2:] or T): t = time.time(); B = T[n](); print(n, B.F.shape, round(time.time() - t, 2), B.F.min(), B.F.max()); show(B.F, B.s, f'{o}/p_{n}.jpg', 1100 if n in ('lotus', 'dangjwa') else 1700)
