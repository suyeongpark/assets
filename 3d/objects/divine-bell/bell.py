"""종의 몸: 겉선과 벽의 두께, 마름꽃 모양으로 굽이치는 종구, 돋을새김을 몸에 휘어 붙이는 셈. 단위 mm, 종의 축이 x=z=0, 종구의 가장 낮은 끝이 y=0.
각 a는 위에서 볼 때 앞(+z)에서 오른쪽(+x)으로 잰다. 앞(0도)에 서, 뒤(180도)에 명, 양옆(90, 270도)에 당좌, 그 사이에 유곽과 공양자상"""
from forge import *
OUT = np.array([(0, 1111), (60, 1113), (200, 1113), (400, 1107), (600, 1108.5), (800, 1110.5), (1000, 1109.5), (1200, 1104.5), (1400, 1087), (1600, 1059), (1800, 1025), (2000, 986.5), (2200, 942.5), (2400, 889), (2600, 822), (2700, 789), (2800, 758), (2880, 741), (2925, 737)], float)   # 겉선(높이, 반지름): 2017년 논문의 실측 단면
THK = np.array([188.5, 172, 165.5, 150, 147, 144.5, 146.5, 142, 139.5, 132.5, 135.5, 126.5, 121.5, 116.5, 112.5, 111.5, 107, 106.5, 101, 101.5, 102, 105, 106.5, 106, 107, 107.5, 109.5, 114])           # 벽의 두께: 높이 50부터 100마다(국립경주박물관 실측 단면에서 읽음)
SHOULDER, CROWN, CEIL = 2925., 3030., 2885.
_y = np.linspace(0, 2925, 586); _c = spline(np.column_stack([OUT[:, 0], OUT[:, 1]]), 12); _r = np.interp(_y, _c[:, 0], _c[:, 1]); _k = np.hanning(31); _k /= _k.sum(); _r = np.convolve(np.pad(_r, 15, 'reflect', reflect_type='odd'), _k, 'valid')
R = lambda y: np.interp(y, _y, _r); dR = lambda y: (R(np.asarray(y) + 6) - R(np.asarray(y) - 6)) / 12.; TK = lambda y: np.interp(y, 50 + 100 * np.arange(len(THK)), THK)
def lip(a):                                                                 # 종구의 물결: 굽(45도마다)에서 0, 사이에서 위로 부푼다
    t = np.abs(((np.degrees(a) / 45 + .5) % 1 - .5) * 2); return 50 * (.55 * (1 - (1 - t) ** 2.6) + .45 * ss(0, .30, t))
def cusp(a): t = np.abs(((np.degrees(a) / 45 + .5) % 1 - .5) * 2); return 9 * np.exp(-(t / .13) ** 2)
fade = lambda q: 1 - ss(330, 470, q)
def surf(a, q, F=0.):                                                        # 겉면의 점: 각, 물결을 편 높이, 돋을새김의 높이
    a, q = np.broadcast_arrays(np.asarray(a, float), np.asarray(q, float)); r = R(q) + cusp(a) * fade(q); y = q + lip(a) * fade(q); s = dR(np.clip(q, 6, 2919)); l = np.sqrt(1 + s * s); r = r + F / l; y = y - F * s / l; return np.stack([np.sin(a) * r, y, np.cos(a) * r], -1)
def basis(a, q, e=.4):                                                       # 겉면의 접선 둘(가로 1mm, 세로 1mm)과 바깥 방향
    r = R(q); u = (surf(a + e / r, q) - surf(a - e / r, q)) / (2 * e); v = (surf(a, q + e) - surf(a, q - e)) / (2 * e); return u, v, unit(np.cross(u, v))
def drape(B, a0, q0, Rr, step=2, goal=60000, err=.12, ref=None, wt=None, skirt=8., squeeze=None, name=''):   # 판을 줄인 그물로 바꾸어 종에 휘어 붙인다. a0(라디안), q0: 판의 원점이 놓일 자리, Rr: 가로 1mm가 돌아가는 각의 기준 반지름
    from relief import cavity, box
    s = B.s; F = box(B.F, max(1, int(step * .75 + .5)), B.wrap); h, w = F.shape; iy = np.unique(np.r_[np.arange(0, h, step), h - 1]); ix = np.unique(np.r_[np.arange(0, w, step), w - 1 if not B.wrap else w]); G = np.pad(F, ((0, 0), (0, 1)), 'wrap') if B.wrap else F; Z = G[np.ix_(iy, ix)]; X, Y = np.meshgrid(B.x0 + ix * s, B.y0 + iy * s); hh, ww = Z.shape
    P = np.stack([X, Y, Z], -1).reshape(-1, 3); j = np.arange(hh - 1)[:, None] * ww; i = np.arange(ww - 1)[None]; T = np.concatenate([np.stack([j + i, j + i + 1, j + ww + i + 1], -1).reshape(-1, 3), np.stack([j + i, j + ww + i + 1, j + ww + i], -1).reshape(-1, 3)])
    rim = np.r_[np.arange(ww), (np.arange(1, hh)) * ww + ww - 1, (hh - 1) * ww + np.arange(ww - 2, -1, -1), np.arange(hh - 2, 0, -1) * ww]; n0 = len(P); Pk = P[rim] - (0, 0, skirt); k = len(rim); a = np.arange(k); b = (a + 1) % k; P = np.vstack([P, Pk]); T = np.concatenate([T, np.stack([rim[b], rim[a], n0 + a], 1), np.stack([rim[b], n0 + a, n0 + b], 1)])
    W = np.ones(len(P)) if wt is None else wt(P[:, 0], P[:, 1]); P, T = slim(P.astype(f32), T.astype('i4'), goal, err, W); m = P[:, 2] > -skirt * .4; gy, gx = np.gradient(box(F, 1) * .5 + F * .5, s); ao, cv = cavity(F, s); lowF = F
    for ax in (0, 1):
        for k in (1, 2, 4): lowF = np.minimum(np.minimum(np.roll(lowF, k, ax), np.roll(lowF, -k, ax)), lowF)
    foot = 1 - ss(.25, 1.3, F - lowF); by, bx = np.gradient(box(box(lowF, 5), 5), s); gx = lerp(gx, bx, foot); gy = lerp(gy, by, foot)   # 돋을새김의 발치는 바탕의 방향을 따르게 해 긴 삼각형에 주름이 지지 않게 한다
    at = lambda M: bil(M, (P[:, 0] - B.x0) / s, (P[:, 1] - B.y0) / s, B.wrap)
    n = unit(np.stack([-at(gx), -at(gy), np.ones(len(P))], 1)); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); ar = np.linalg.norm(fn, axis=1) / 2; up = np.abs(fn[:, 2]) > ar * 1.8; sm, mx = np.zeros((len(P), 3)), np.zeros(len(P)); [(np.add.at(sm, T[up, k], fn[up]), np.maximum.at(mx, T[up, k], ar[up])) for k in range(3)]; n = lerp(n, unit(sm + (0, 0, 1e-9)), ss(14, 70, mx)[:, None]); flat = ss(20, 110, mx); q = q0 + P[:, 1]; an = a0 + P[:, 0] / Rr; u, v, o = basis(an, q); u = u * (Rr / R(q))[:, None] if False else u; N = unit(u * n[:, :1] + v * n[:, 1:2] + o * n[:, 2:3]); Q = surf(an, q, P[:, 2]); return dict(name=name, P=Q.astype(f32), N=N.astype(f32), T=T, ao=lerp(np.clip(at(ao), 0, 1), .94, flat), cv=np.clip(at(cv), -1.5, 1.5) * (1 - flat), flat=P, fn=unit(n))
def bil(M, x, y, wrap=False):
    h, w = M.shape; x = np.clip(x, 0, w - (1e-3 if wrap else 1.001)); y = np.clip(y, 0, h - 1.001); i = x.astype(int); j = y.astype(int); f = x - i; g = y - j; i1 = (i + 1) % w; return M[j, i] * (1 - f) * (1 - g) + M[j, i1] * f * (1 - g) + M[j + 1, i] * (1 - f) * g + M[j + 1, i1] * f * g
def shell(holes, sink=5., ramp=10.):                                        # 몸통: 겉면, 어깨, 천판, 안벽, 종구. holes: 돋을새김 판이 덮는 자리(a0, a1, q0, q1)는 조금 가라앉힌다
    A = [np.radians(np.arange(0, 360, 2.))]; Qs = [np.arange(0, 2926, 75.), [2, 8, 330, 350, 380, 410, 440, 470, 2885]]
    for a0, a1, q0, q1 in holes: d = ramp / R((q0 + q1) / 2); A += [[a0, a1, a0 + d, a1 - d]]; Qs += [[q0, q1, q0 + ramp, q1 - ramp]]
    for k in range(8): A += [np.radians(45 * k + np.array([-9, -6.7, -5, -3.5, -2.3, -1.2, -.5, 0, .5, 1.2, 2.3, 3.5, 5, 6.7, 9]))]
    A = np.unique(np.round(np.concatenate(A) % (2 * pi), 5)); A = A[np.r_[True, np.diff(A) > 2e-4]]; Q = np.unique(np.round(np.clip(np.concatenate(Qs), 0, 2925), 2)); Q = Q[np.r_[True, np.diff(Q) > .5]]; na = len(A); a, q = np.meshgrid(A, Q); F = np.zeros_like(a)
    for a0, a1, q0, q1 in holes: d = ramp / R((q0 + q1) / 2); x = (a - a0 + pi) % (2 * pi) - pi; W = a1 - a0; F = np.minimum(F, -sink * np.clip(np.minimum(np.minimum(x, W - x) / d, np.minimum(q - q0, q1 - q) / ramp), 0, 1))
    outer = surf(a, q, F); u, v, o = basis(a, np.clip(q, 1, 2924)); rows = [outer]; nor = [o]; kind = [np.zeros_like(a)]; hgt = [q]
    # 어깨: 두 줄의 테를 돌리고 천판으로 넘어간다. 천판은 가운데가 솟았다
    pr = [(737, 2925), (739, 2931), (746, 2936), (752, 2943), (752, 2951), (746, 2957), (737, 2958), (733, 2961), (735, 2967), (733, 2973), (724, 2976), (712, 2975)] + [(r, 2973 + (CROWN - 2973) * (1 - (r / 712) ** 2)) for r in np.r_[np.linspace(690, 340, 9), np.linspace(300, 0, 6)]]
    # 안벽: 종구에서 올라가 천장에서 둥글게 닫힌다
    yi = np.r_[0, 14, 40, 90, 160, np.arange(250, 2700, 100.), 2700, 2750, 2790]; ri = R(yi) - TK(yi); ri[0] += 14; ri[1] += 4; top = [(ri[-1] - 4, 2806), (ri[-1] - 16, 2826), (ri[-1] - 44, 2850), (ri[-1] - 90, 2868), (ri[-1] - 170, 2879), (300, 2884), (200, CEIL), (100, CEIL), (0, CEIL)]; inn = [*zip(ri, yi)] + top
    def lathe(P, sgn, kd, wave):
        P = np.array(P, float); T = np.gradient(P, axis=0); n = unit(np.stack([T[:, 1], -T[:, 0]], 1)) * sgn; r = P[:, :1] + 0 * A; y = P[:, 1:] + 0 * A
        if wave: y = y + lip(A) * fade(P[:, 1:]); r = r + cusp(A) * .6 * np.exp(-P[:, 1:] / 60)
        rows.append(np.stack([np.sin(A) * r, y, np.cos(A) * r], -1)); nor.append(np.stack([np.sin(A) * n[:, :1], n[:, 1:] + 0 * A, np.cos(A) * n[:, :1]], -1)); kind.append(np.full(r.shape, kd)); hgt.append(P[:, 1:] + 0 * A)
    lathe(pr, 1, 1., False); lathe(inn, -1, 2., True); L = [(R(0), 0.), (R(0) - 5, -5.), (R(0) - 40, -8.), (R(0) - 120, -8.), (ri[0] + 6, -5.), (ri[0], 0.)]; lathe([(r, y) for r, y in L][::-1], 1, 3., True)
    P, N, K, T, H, nv = [], [], [], [], [], 0
    for X, M, k, h in zip(rows, nor, kind, hgt):
        m = X.shape[0]; i = np.arange(na)[None]; i1 = (i + 1) % na; j = np.arange(m - 1)[:, None] * na + nv; a_, b_, c_, d_ = j + i, j + i1, j + na + i1, j + na + i; t = np.concatenate([np.stack([a_, b_, c_], -1).reshape(-1, 3), np.stack([a_, c_, d_], -1).reshape(-1, 3)]); Xf = X.reshape(-1, 3); q0 = t - nv; f = np.cross(Xf[q0[:, 1]] - Xf[q0[:, 0]], Xf[q0[:, 2]] - Xf[q0[:, 0]]); ok = np.linalg.norm(f, axis=1) > 1e-3; g = (f * M.reshape(-1, 3)[q0[:, 0]]).sum(1); t = np.where((g < 0)[:, None], t[:, ::-1], t)[ok]; P.append(Xf); N.append(unit(M.reshape(-1, 3))); K.append(k.ravel()); H.append(h.ravel()); T.append(t); nv += len(Xf)
    P, N, K, H, T = map(np.concatenate, (P, N, K, H, T)); ao = np.ones(len(P)); ao = np.where(K == 2, lerp(.72, .34, ss(100, 2700, H)), ao); return dict(name='몸통', P=P.astype(f32), N=N.astype(f32), T=T.astype('i4'), ao=ao, cv=np.where(K == 3, .5, 0.), kind=K)
def weigh(rho=8.55):                                                        # 부피로 어림한 몸통의 무게(kg)
    y = np.linspace(0, 2790, 2000); o = R(y) ** 2 - (R(y) - TK(y)) ** 2; v = pi * np.trapz(o, y) + pi * 640 ** 2 * 0 + pi * np.trapz([R(t) ** 2 for t in np.linspace(2790, 2925, 50)], np.linspace(2790, 2925, 50)) - pi * 560 ** 2 * 62 + pi * 737 ** 2 * 60; return v * 1e-9 * rho * 1e0 * 1000
if __name__ == '__main__': print('무게 어림', weigh(), [float(np.round(R(y), 1)) for y in (0, 200, 900, 2000, 2610, 2925)])
