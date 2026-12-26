"""DDP 배움터의 안: 디자인둘레길, 조형 계단, 둘을 잇는 로비(지하 2층)와 1층, 2층, 4층의 마루. ddp.py가 부른다.
좌표와 단위는 ddp.py와 같다. 공개된 층별 평면도와 단면도에서 읽은 자리를 외피(shape.py) 안쪽에 맞췄다.
둘레길은 전시관을 감싸고 도는 길이다. 길을 따라간 정도 t는 한 바퀴가 1이고 -E0(지하 2층 북서쪽)에서 3(지상 4층)까지 간다."""
import math
import numpy as np
from mathutils.geometry import delaunay_2d_cdt
import shape as S
from shape import ss, lerp, sdf, resample
A = np.array
LEVEL = (-8., 0., 4.2, 13.4)                                   # 지하 2층, 1층, 2층, 4층의 바닥
LEAN = .17; E0 = .172; THICK = .62; WALL = .34; EYE = 1.62      # 벽의 기울기, 첫 바퀴 앞의 평평한 곳, 경사로의 두께, 계단 쪽 벽의 두께
# [바깥쪽 벽, 전시관 쪽 벽]의 짝. 지하 2층 바닥 높이에서 잰 자리, 시계 반대 방향
PAIR = [((-16.6, -9.0), (-10.7, -6.0)), ((-12.8, -14.6), (-8.8, -9.3)), ((-8.9, -19.5), (-6.2, -11.0)), ((-4.4, -18.75), (-3.0, -10.9)), ((.8, -16.2), (-.2, -9.7)), ((10, -11.6), (7.0, -5.8)), ((20, -6.2), (16.8, -.4)), ((30, 1.6), (25.4, 6.4)), ((37.3, 9.6), (31.2, 12.6)), ((41.2, 16.2), (34.2, 16.9)), ((40.8, 21.6), (33.6, 20.4)),
        ((35.8, 26.2), (31.0, 21.8)), ((27.5, 29.2), (25.6, 22.9)), ((17, 31.0), (16.2, 24.6)), ((5, 31.7), (5, 25.2)), ((-7, 30.8), (-5.6, 24.4)), ((-15.2, 28.4), (-11.6, 23.0)), ((-20.8, 23.2), (-15.5, 19.4)), ((-23.4, 17), (-17.2, 14.9)), ((-23.3, 10), (-17.0, 10.6)), ((-20.3, 1.1), (-14.2, 3.3))]
START = 2                                                      # t = 0인 짝: 계단 쪽 벽의 남쪽 끝

def periodic(P, n):                                            # 닫힌 3차 곡선(자연스러운 매듭 간격)
    P = np.asarray(P, float); m = len(P); c = (P[:, :2] + P[:, 2:4]) / 2; d = np.linalg.norm(np.roll(c, -1, 0) - c, axis=1); k = np.r_[0, np.cumsum(d)]; M = np.zeros((m, m)); b = np.zeros_like(P)
    for i in range(m): h0, h1 = d[i - 1], d[i]; M[i, i - 1] = h0; M[i, i] = 2 * (h0 + h1); M[i, (i + 1) % m] = h1; b[i] = 6 * ((P[(i + 1) % m] - P[i]) / h1 - (P[i] - P[i - 1]) / h0)
    q = np.linalg.solve(M, b); s = np.linspace(0, k[-1], n, endpoint=False); i = np.clip(np.searchsorted(k, s, 'right') - 1, 0, m - 1); j = (i + 1) % m; h = d[i][:, None]; u = (s - k[i])[:, None]; v = h - u
    return q[i] * v ** 3 / (6 * h) + q[j] * u ** 3 / (6 * h) + (P[i] / h - q[i] * h / 6) * v + (P[j] / h - q[j] * h / 6) * u
def blur1(a, s, n):                                            # 닫힌 선을 따라 고르게 편다(s: 칸 수)
    f = np.fft.rfftfreq(n) * n; g = np.exp(-.5 * (2 * np.pi * f * s / n) ** 2); return np.fft.irfft(np.fft.rfft(a, axis=0) * g.reshape((-1,) + (1,) * (a.ndim - 1)), n, axis=0)
NR = 2048
def ring():
    P = A([[*o, *c] for o, c in PAIR]); P = np.roll(P, -START, 0); q = periodic(P, NR); q = blur1(q, 9, NR); O, C = q[:, :2], q[:, 2:]; n = norm2(O)
    for _ in range(40):                                        # 외피 안쪽으로 0.75m보다 가까우면 들인다
        f = S.F(np.c_[O, np.full(NR, -8.)]); O = O - n * blur1(np.clip(.80 - f, 0, .3), 12, NR)[:, None]
    n = norm2(O); w = np.ones(NR); u = np.arange(NR) / NR; w = np.where(u > .5, 1 - ss(.70, .79, u), ss(-.012, .035, u)); return O, C, n, w
def norm2(P):                                                  # 시계 반대 방향으로 도는 선의 바깥쪽
    t = np.roll(P, -1, 0) - np.roll(P, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None]; return np.c_[t[:, 1], -t[:, 0]]
RO, RC, RN, RW = ring(); MID = (RO + RC) / 2; RL = np.linalg.norm(np.roll(MID, -1, 0) - MID, axis=1).sum()
def at(T, u): u = np.asarray(u, float) % 1 * NR; i = u.astype(int) % NR; f = (u - np.floor(u)); f = f if T.ndim == 1 else f[..., None]; return T[i] * (1 - f) + T[(i + 1) % NR] * f
UP = .80                                                       # 오르는 구간의 끝. 그 뒤(서쪽)는 평평하다
def climb(u):                                                  # 0~1. 양 끝은 부드럽게, 동쪽 끝에서 잠깐 평평하다
    u = np.asarray(u, float); k = np.linspace(0, 1, 801); g = ss(.004, .035, k) * (1 - ss(UP - .035, UP, k)) * (1 - .92 * np.exp(-((k - .405) / .020) ** 4)); c = np.r_[0, np.cumsum((g[1:] + g[:-1]) / 2)]; return np.interp(u, k, c / c[-1])
def rampz(t): t = np.asarray(t, float); k = np.clip(np.floor(t), 0, 2).astype(int); u = np.clip(t - k, 0, 1); L = A(LEVEL); return np.where(t < 0, L[0], L[k] + (L[k + 1] - L[k]) * climb(u))
def capz(t): u = np.clip(np.asarray(t, float) - 2, 0, 1); return LEVEL[3] - THICK + .0 + (17.35 - LEVEL[3] + THICK) * ss(.10, .74, u)      # 셋째 바퀴의 천장
def topz(t): t = np.asarray(t, float); return np.where(t < 2, rampz(np.minimum(t + 1, 3)) - THICK, capz(t))
def rpos(t, r, z, off=0.):                                     # r: 바깥쪽 벽에서 안쪽으로 잰 비율(0~1). off: 바깥으로 더 나간 거리
    u = np.asarray(t, float) % 1; o, c, n, w = at(RO, u), at(RC, u), at(RN, u), at(RW, u); z = np.asarray(z, float); r = np.asarray(r, float); p = o + (c - o) * r[..., None] + n * (w * LEAN * (z + 8) + off)[..., None]; return np.concatenate([p, np.broadcast_to(z, p.shape[:-1])[..., None]], -1)
def rwid(t): u = np.asarray(t, float) % 1; return np.linalg.norm(at(RO, u) - at(RC, u), axis=-1)
_t = np.linspace(-E0, 3, 4000); LENGTH = np.linalg.norm(np.diff(rpos(_t, np.full(4000, .5), rampz(_t)), axis=0), axis=1).sum()
def gap(t):                                                    # 난간과 바깥벽 사이의 틈. 음수면 난간이 벽 속에 있다
    u = np.asarray(t, float) % 1; g = ss(.045, .14, u) * (1 - ss(.50, .60, u)); g2 = ss(.62, .67, u) * (1 - ss(.71, .755, u)); return np.where(np.asarray(t) < 1, -.26, -.26 + 1.86 * g + .0 * g2)

# ── 계단이 있는 뚫린 공간
def spline(P, n=60, t0=None, t1=None):                         # 점들을 지나는 매끄러운 열린 곡선. t0, t1: 양 끝의 방향
    P = np.asarray(P, float); d = np.linalg.norm(np.diff(P, axis=0), axis=1); k = np.r_[0, np.cumsum(d)]; m = len(P); M = np.zeros((m, m)); b = np.zeros_like(P); D = np.diff(P, axis=0) / d[:, None]
    M[0, 0] = 2 * d[0]; M[0, 1] = d[0]; b[0] = 6 * (D[0] - (D[0] if t0 is None else A(t0, float))); M[-1, -1] = 2 * d[-1]; M[-1, -2] = d[-1]; b[-1] = 6 * ((D[-1] if t1 is None else A(t1, float)) - D[-1])
    for i in range(1, m - 1): M[i, i - 1] = d[i - 1]; M[i, i] = 2 * (d[i - 1] + d[i]); M[i, i + 1] = d[i]; b[i] = 6 * (D[i] - D[i - 1])
    q = np.linalg.solve(M, b); s = np.linspace(0, k[-1], n); i = np.clip(np.searchsorted(k, s, 'right') - 1, 0, m - 2); h = d[i][:, None]; u = (s - k[i])[:, None]; v = h - u
    return q[i] * v ** 3 / (6 * h) + q[i + 1] * u ** 3 / (6 * h) + (P[i] / h - q[i] * h / 6) * v + (P[i + 1] / h - q[i + 1] * h / 6) * u
def even(P, step): return resample(P, step, False)
def tang(P): t = np.gradient(P[:, :2], axis=0); return t / (np.linalg.norm(t, axis=1)[:, None] + 1e-12)
def arc(P): return np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, :2], axis=0), axis=1))]
def shellline():                                               # 뚫린 공간의 바깥벽(지하 2층 높이): 둘레길의 남쪽 벽 뒤에서 시작해 서쪽을 돌아 북쪽 구석까지
    P = A([(3.0, -15.5), (-1.5, -17.7), (-5.5, -19.8), (-10, -21.8), (-15, -23.1), (-19.5, -23.4), (-23.3, -22.2), (-26.2, -20.0), (-27.8, -17), (-28.5, -13), (-28.6, -9), (-28.3, -5.5), (-27.8, -3.2)], float); P = spline(P, 240)
    for _ in range(12):
        t = tang(P); n = np.c_[-t[:, 1], t[:, 0]]; f = S.F(np.c_[P, np.full(len(P), -8.)]); P = P + n * np.convolve(np.pad(np.clip(f - .52, -.4, .4), 6, mode='edge'), np.ones(13) / 13, 'valid')[:, None]
    return even(P, .5)
AW = shellline(); AT = tang(AW); AN = np.c_[-AT[:, 1], AT[:, 0]]   # 바깥쪽 법선
if (S.F(np.r_[AW[40] + AN[40] * .3, -8.][None]) > S.F(np.r_[AW[40], -8.][None]))[0]: AN = -AN
AS = arc(AW)
def apos(s, z, off=0.): p = np.stack([np.interp(s, AS, AW[:, k]) for k in (0, 1)], -1); n = np.stack([np.interp(s, AS, AN[:, k]) for k in (0, 1)], -1); z = np.asarray(z, float); q = p + n * (LEAN * (z + 8) + off)[..., None]; return np.concatenate([q, np.broadcast_to(z, q.shape[:-1])[..., None]], -1)
def beyond(P):                                                 # 바깥벽의 안쪽 면을 넘어 나간 거리(+)
    P = np.asarray(P, float); q = P[:, :2] ; o = np.empty(len(P))
    for i in range(0, len(P), 4000):
        d = q[i:i + 4000, None] - AW[None]; z = P[i:i + 4000, 2]; e = (d * AN[None]).sum(-1) - LEAN * (z[:, None] + 8); k = ((d - AN[None] * (LEAN * (z[:, None, None] + 8))) ** 2).sum(-1).argmin(1); o[i:i + 4000] = e[np.arange(len(k)), k]
    return o
LIFT = [(-16.35, -8.6), (-20.4, -10.15), (-24.2, -11.25), (-25.3, -10.6), (-26.0, -7.6), (-26.6, -5.4), (-27.6, -4.7), (-33.2, -4.4)]   # 승강기 쪽 벽: 둘레길 벽에서 서쪽 구석까지
TOPZ = 18.0
# 계단 셋: 아래층, 위층, 지나는 자리, 단의 수와 참의 길이
STAIR = [dict(a=0, b=1, P=[(-16.3, -14.4), (-14.2, -18.4), (-15.4, -21.0), (-18.6, -21.7), (-21.6, -20.3), (-22.5, -16.5)], t0=(.42, -.91), t1=(-.05, 1), n=[17, 14, 17], rest=1.7, wob=(.42, .30)),
         dict(a=1, b=2, P=[(-15.5, -16.4), (-14.7, -18.7), (-16.6, -20.5), (-19.1, -19.3), (-19.7, -15.3)], t0=(.12, -1), t1=(0, 1), n=[13, 12], rest=2.0, wob=(.30, .42)),
         dict(a=2, b=3, P=[(-15.3, -14.2), (-12.75, -18.2), (-13.9, -22.0), (-18.4, -23.9), (-23.1, -22.4), (-24.9, -18.4)], t0=(.50, -.87), t1=(-.20, .98), n=[18, 18, 18], rest=1.9, wob=(.55, .60))]
HW = 1.08                                                      # 디딤판의 반너비
def stair(q):
    C = spline(q['P'], 400, q['t0'], q['t1']); s = arc(C); L = s[-1]; z0, z1 = LEVEL[q['a']], LEVEL[q['b']]; N = sum(q['n']); rise = (z1 - z0) / N; rest = q['rest']; going = (L - rest * (len(q['n']) - 1) - .0) / (N - len(q['n'])); st = []; x = 0; z = z0
    for k, n in enumerate(q['n']):                             # 단: [앞 모서리의 자리, 높이, 뒤끝]
        for i in range(n): z += rise; last = i == n - 1; w = (rest if k < len(q['n']) - 1 else 0) if last else going; st.append((x, z, x + w)); x += w
    kx = A([-3, 0] + [e for a in st for e in (a[0],)] + [L, L + 3.]); kz = A([z0, z0] + [a[1] for a in st] + [z1, z1]); X = np.linspace(-1.5, L + 1.5, 1201); sl = []; Zs = np.interp(X, *slope(st, z0, z1, L, rise)); g = np.exp(-.5 * (np.arange(-100, 101) * (X[1] - X[0]) / .26) ** 2); g /= g.sum(); Zs = np.convolve(np.pad(Zs, 100, mode='edge'), g, 'valid')
    return dict(C=C, s=s, L=L, z=lambda e: np.interp(e, X, Zs), st=st, rise=rise, going=going, z0=z0, z1=z1, wob=q['wob'], at=lambda e: np.stack([np.interp(np.clip(e, 0, L), s, C[:, k]) for k in (0, 1)], -1) + (np.minimum(e, 0) + np.maximum(np.asarray(e) - L, 0))[..., None] * np.where((np.asarray(e) < 0)[..., None], tang(C)[0], tang(C)[-1]), dir=lambda e: (lambda t: t / np.linalg.norm(t, axis=-1)[..., None])(np.stack([np.interp(np.clip(e, 0, L), s, tang(C)[:, k]) for k in (0, 1)], -1)))
def slope(st, z0, z1, L, rise):                                # 단의 모서리를 잇는 선(바닥과 참에서는 평평하다)
    x, z = [-3., 0.], [z0, z0 + rise]
    for a, b, c in st: x += [a + 1e-3, max(c - .28, a + 2e-3) if c - a > .6 else a + 2e-3]; z += [b, b]
    x += [L + 1e-2, L + 3]; z += [z1, z1]; return A(x), A(z) - 0.
ST = [stair(q) for q in STAIR]
def steps(q):                                                  # 사람의 발 높이: 단마다 디딤판에 놓이고 모서리 앞뒤에서만 오른다
    e = np.arange(0, q['L'] + .01, .075); z = q['z0'] + sum(q['rise'] * ss(-.11, .05, e - a) for a, _, _ in q['st']); return np.c_[q['at'](e), z]
side = lambda q, e, r: (lambda p, t: p + np.c_[t[:, 1], -t[:, 0]] * np.reshape(r, (-1, 1)))(q['at'](np.atleast_1d(np.asarray(e, float))), q['dir'](np.atleast_1d(np.asarray(e, float))))   # r > 0: 올라가는 쪽에서 오른쪽
# 마루의 가장자리: 왼쪽(서)에서 오른쪽(동)으로. 계단이 닿는 곳에서 끊긴다
def edgeof(q, end, r):                                         # 계단 끝의 옆선과 방향. 옆선은 계단에서 나와 마루로 이어진다
    e = q['L'] if end else 0.; d = q['dir'](A([e]))[0] * (1 if end else -1); return side(q, e, r)[0], d
def edges():
    L1, L2, L3 = ST; J = lambda P, d: (P, d); E = {1: [], 2: [], 3: []}; out = lambda q, end: (edgeof(q, end, -HW), edgeof(q, end, HW)) if end else (edgeof(q, end, HW), edgeof(q, end, -HW))   # (서쪽 옆선, 동쪽 옆선)
    w, e = out(L1, 1); w2, e2 = out(L2, 0); E[1] = [spline([(-24.9, -26.6), (-25.0, -22.5), w[0] - A([1.35, .2]), w[0]][:0] or [(-23.0, -26.8), (-23.5, -22.8), (-24.45, -19.4), *[tuple(w[0] + (w[0] - e[0]) / HW / 2 * a + w[1] * b) for a, b in ((.70, -.95), (.64, .02), (.32, .36))], tuple(w[0])], 160, (0, 1), tuple(-w[1])), spline([e[0], e[0] + A([1.1, 1.0]), w2[0] + A([-1.2, 1.0]), w2[0]], 60, tuple(e[1]), tuple(-w2[1])), spline([e2[0], e2[0] + A([.55, .75]), (-12.0, -14.6)], 30, tuple(e2[1]))]
    w, e = out(L2, 1); w2, e2 = out(L3, 0); E[2] = [spline([(-32.5, -17.2), (-28, -16.7), w[0] + A([-1.5, .75]), w[0]], 60, None, tuple(-w[1])), spline([e[0], (e[0] + w2[0]) / 2 + A([.05, .95]), w2[0]], 50, tuple(e[1]), tuple(-w2[1])), spline([e2[0], e2[0] + e2[1] * .8 + A([.4, 0])], 12, tuple(e2[1]))]
    w, e = out(L3, 1); E[3] = [spline([(-34.5, -20.4), (-30, -19.3), w[0] + A([-1.4, .9]), w[0]], 60, None, tuple(-w[1])), spline([e[0], e[0] + A([.9, 1.15]), (-19.5, -14.6), (-15.6, -12.2), (-13.0, -10.8)], 70, tuple(e[1]))]
    return E

def fill(outer, holes=(), step=3., z=lambda x, y: x * 0., extra=(), pts=()): # 구멍 있는 다각형을 고른 삼각형으로
    P, E = [], []
    for r in [outer, *holes]: r = np.asarray(r); n0 = len(P); P += [tuple(p) for p in r]; E += [(n0 + i, n0 + (i + 1) % len(r)) for i in range(len(r))]
    for r in extra: n0 = len(P); P += [tuple(p) for p in r]; E += [(n0 + i, n0 + i + 1) for i in range(len(r) - 1)]
    o = np.asarray(outer); gx, gy = [g.ravel() for g in np.meshgrid(np.arange(o[:, 0].min() + step / 2, o[:, 0].max(), step), np.arange(o[:, 1].min() + step / 2, o[:, 1].max(), step))]; gx = gx + (np.arange(len(gx)) * .618 % 1 - .5) * step * .3
    inside = lambda x, y, m: np.minimum.reduce([sdf(outer, x, y)] + [-sdf(h, x, y) for h in holes]) > m; k = inside(gx, gy, step * .45); P += list(zip(gx[k], gy[k])); P += [tuple(p) for p in np.asarray(pts)[inside(*np.asarray(pts).T, .02)]] if len(pts) else []; V, _, T, *_ = delaunay_2d_cdt([tuple(map(float, p)) for p in P], E, [], 0, 1e-4); V = A([tuple(v) for v in V]); T = A(T); c = V[T].mean(1); T = T[inside(c[:, 0], c[:, 1], 0)]
    ar = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T[ar < 0] = T[ar < 0][:, ::-1]; T = T[np.abs(ar) > 1e-7]; u, i = np.unique(T, return_inverse=True); V = V[u]; return np.c_[V, z(V[:, 0], V[:, 1])], i.reshape(-1, 3)

# ── 모으기
PARTS = []
def put(mat, V, F, UV=None, smooth=40, N=None): PARTS.append(dict(mat=mat, V=np.asarray(V, float), F=F, UV=UV, smooth=smooth, N=N))
def rows(P, closed=False, flip=False, keep=None):              # P: (줄, 칸, 3)
    n, m = P.shape[:2]; i = np.arange(n - 1)[:, None] * m; j = np.arange(m if closed else m - 1)[None]; a = i + j; b = i + (j + 1) % m; F = np.stack([a, b, b + m, a + m], -1)
    if keep is not None: F = F[np.broadcast_to(keep, F.shape[:2])]
    F = F.reshape(-1, 4); return P.reshape(-1, P.shape[-1])[:, :3], F[:, ::-1] if flip else F
def uvgrid(s, h): a, b = np.broadcast_arrays(np.asarray(s, float), np.asarray(h, float)); return np.stack([a, b], -1).reshape(-1, 2)
def tris(F): F = np.asarray(F); return np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
def rrect(cx, cy, w, h, r, n=7, foot=False):                   # 모서리가 둥근 창. foot: 바닥까지 트인 들머리
    r = min(r, w / 2, h / 2); P = []
    for k, (x, y) in enumerate([(1, -1), (1, 1), (-1, 1), (-1, -1)]):
        R_ = .001 if foot and y < 0 else r
        for a in np.linspace(-math.pi / 2, 0, n) + k * math.pi / 2: P.append((cx + x * (w / 2 - R_) + R_ * math.cos(a), cy + y * (h / 2 - R_) + R_ * math.sin(a)))
    return A(P)
def outline(o, grow=0.): cx, cy, w, h, r, foot = o[:6]; k = o[6] if len(o) > 6 else 0; P = rrect(cx, cy, w + 2 * grow, h + 2 * grow, r + grow, 3 if w < 1 else 7, foot); P = P if w < 1 else np.vstack([p + (q - p) * np.linspace(0, 1, max(1, math.ceil(np.linalg.norm(q - p) / 1.25)), endpoint=False)[:, None] for p, q in zip(P, np.roll(P, -1, 0))]); P[:, 0] += (P[:, 1] - cy) * k; return P      # 긴 변을 나눠 굽은 벽을 따라가게 한다
def facing(pos, s, h, flip, e=.12):                            # 굽은 벽의 법선: 식에서 바로 얻어 삼각형 나눔과 상관없이 매끄럽다
    n = np.cross(pos(s + e, h) - pos(s - e, h), pos(s, h + .05) - pos(s, h - .05)); return n / np.linalg.norm(n, axis=-1)[..., None] * (-1 if flip else 1)
def cutwall(mat, s0, s1, lo, hi, pos, holes, flip, step=.8, lines=(), e=.12):   # 구멍 난 벽. (벽을 따라간 자리, 높이) 평면에서 삼각형으로 나눈 뒤 굽힌다. lo, hi: 아래와 위(함수나 수)
    f = lambda v: v if callable(v) else (lambda s: np.full(np.shape(s), float(v))); lo, hi = f(lo), f(hi); a = np.linspace(s0, s1, max(3, int((s1 - s0) / .7))); z0, z1 = lo(a), hi(a); m = lambda k: [(a[k], v) for v in np.linspace(z0[k], z1[k], max(2, int((z1[k] - z0[k]) / .9)))[1:-1]]
    poly = np.array([*zip(a, z0), *m(-1), *zip(a[::-1], z1[::-1]), *m(0)[::-1]]); H = [outline(o) for o in holes]; X = [np.c_[b, y] for l in lines for b, y in [(a[1:-1], l(a[1:-1]))]]
    V, T = fill(poly, H, step, lambda x, y: x * 0, X); x, h = V[:, 0], V[:, 1]; put(mat, pos(x, h), T[:, ::-1] if flip else T, V[:, :2], 60, facing(pos, x, h, flip, e))
def reveal(mat, o, pos, d0, d1, flip, lip=.035, round_=.05, back=True):   # 구멍의 옆면. 벽 겉의 테까지 한 번에 둥글린다. pos(s, h, 벽에서 물러난 거리)
    R = []; sg = 1 if d1 > d0 else -1
    for g, d in ((lip, d0 + .002 * sg), (.0, d0 - .012 * sg), (-.018, d0 + .010 * sg), (-.022, d0 + round_ * sg), (-.022, d1 - round_ * sg), (-.018, d1 - .010 * sg), (.0, d1 + .012 * sg), (lip, d1 - .002 * sg)): q = outline(o, g); R.append(pos(q[:, 0], q[:, 1], d))
    if not back: R = R[:5] + [pos(q[:, 0], q[:, 1], d1 + .03 * sg)]
    P = np.stack(R); V, F = rows(P, True, flip); q = outline(o); put(mat, V, F, None, 55)
def bar(mat, P, w, d, up=None, loop=False):                    # 네모 막대. P를 따라간다. loop: 처음과 끝이 이어진 고리
    P = np.asarray(P, float); P = P[np.r_[True, np.linalg.norm(np.diff(P, axis=0), axis=1) > 1e-3]] if loop else P; t = np.roll(P, -1, 0) - np.roll(P, 1, 0) if loop else np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; u = np.cross(t, up if up is not None else [0, 0, 1.]); u /= np.linalg.norm(u, axis=1)[:, None] + 1e-9; v = np.cross(u, t); R = np.stack([P + u * a * w / 2 + v * b * d / 2 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 1); V, F = rows(np.concatenate([R, R[:1]]) if loop else R, True); n = len(V); put(mat, V, [tuple(f) for f in F] + [] if loop else [tuple(f) for f in F] + [(3, 2, 1, 0), (n - 4, n - 3, n - 2, n - 1)], None, 20)
def pipe(mat, P, r, n=10, caps=True, smooth=60):
    P = np.asarray(P, float); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; u = np.cross(t, [0, 0, 1.]); bad = np.linalg.norm(u, axis=1) < .05; u[bad] = np.cross(t[bad], [1., 0, 0]); u /= np.linalg.norm(u, axis=1)[:, None]
    for i in range(1, len(u)): u[i] = u[i - 1] - t[i] * (u[i - 1] @ t[i]); u[i] /= np.linalg.norm(u[i])      # 꼬이지 않게 앞의 방향을 이어받는다
    v = np.cross(t, u); a = np.arange(n) * 2 * np.pi / n; R = P[:, None] + (np.cos(a)[None, :, None] * u[:, None] + np.sin(a)[None, :, None] * v[:, None]) * np.reshape(r, (-1, 1, 1)); V, F = rows(R, True); F = [tuple(f) for f in F]; m = len(V); put(mat, V, F + ([tuple(range(n))[::-1], tuple(range(m - n, m))] if caps else []), None, smooth)
def lathe(mat, c, prof, n=28, sq=(1, 1), yaw=0., lob=0, amp=0., twist=0., tone=.5, smooth=50): # 돌려 깎은 전시품
    a = np.arange(n) * 2 * np.pi / n; R = []
    for r, z in prof: k = r * (1 + amp * np.cos(lob * a + twist * z)); x, y = k * np.cos(a) * sq[0], k * np.sin(a) * sq[1]; R.append(np.c_[c[0] + x * math.cos(yaw) - y * math.sin(yaw), c[1] + x * math.sin(yaw) + y * math.cos(yaw), np.full(n, c[2] + z)])
    V, F = rows(np.stack(R), True); put(mat, V, F, np.tile([tone, 0.], (len(V), 1)), smooth)

# ── 둘레길
WINS, PASS = [], []                                            # 바깥벽의 창과 계단 쪽 벽의 들머리: (t, 높이, 너비, 높이, 모서리, 바닥까지)
NAVB = []                                                      # 걷지 못하는 자리: (x, y, 반지름, 바닥, 높이)
def ramp():
    fine = lambda c, w: np.arange(c - w, c + w, .16)
    SK = lambda t: (t + 2) * RL                                # 바깥벽을 따라간 자리[m]
    # 계단 쪽 벽: 층마다 들머리 하나와 큰 창. 평면도처럼 벽의 북쪽에 들머리가 있다
    HO = []                                                    # 구멍: (자리, 가운데 높이, 너비, 높이, 모서리, 바닥까지, 층의 t)
    for k, (t, c) in enumerate(((0, 6.5), (1, 3.4), (2, 5.6), (3, 3.55))):
        h = min(c, 2.9 if k == 1 else 3.1); PASS.append((t - .056, k)); HO.append((SK(t - .056), h / 2 - .05, 3.3, h + .1, .55, True)); HO.append((SK(t - .0195), 1.95 if k != 1 else 1.75, 4.9, 2.5 if k != 1 else 2.1, .42, False))
        if k in (0, 2): HO.append((SK(t - .030), 5.3 if k == 0 else 6.2, 6.6, 1.9, .42, False))
    WI = []                                                    # 바깥벽의 창. 땅 위로 올라온 곳에만 낸다
    for t in (1.135, 1.195, 1.255, 1.315, 2.075, 2.135, 2.195, 2.255, 2.315): WI.append((SK(t), 1.95 if t < 2 else 2.6, 6.4, 1.7 if t < 2 else 2.9, .5, False, .22))
    for t in (1.56, 1.615, 1.67, 1.725, 2.56, 2.615, 2.67, 2.725): WI.append((SK(t), 1.9, 5.4, 1.75, .5, False, -.18))
    NI = []                                                    # 전시관 쪽 벽의 진열 구멍: 물결처럼 늘어선 비스듬한 칸
    for a, b in ((.08, .17), (.24, .33), (.50, .60), (1.09, 1.18), (1.27, 1.36), (1.53, 1.62), (2.07, 2.16), (2.24, 2.33), (2.52, 2.61)):
        m = int((b - a) * RL / 1.15)
        for i in range(m): v = i / (m - 1); env = math.sin(math.pi * v) ** .6; NI.append((SK(a + (b - a) * v), 1.62 + .26 * math.sin(v * 9 + a * 7), .62, .34 + .92 * env * (.75 + .25 * math.sin(i * 2.4)), .10, False, .30))
    s = np.arange(-E0 * RL, 3 * RL + .3, .75) + 2 * RL; s = np.r_[s, 2 * RL, 3 * RL, 4 * RL, 5 * RL - 1e-6, (2 - E0) * RL]
    s = np.unique(np.round(s, 3)); s = s[(s >= (2 - E0) * RL - 1e-3) & (s <= 5 * RL)]; T = lambda s: np.asarray(s) / RL - 2; S0, S1 = float(s[0]), float(s[-1]); HH = lambda s: topz(T(s)) - rampz(T(s)); near = [lambda s: 0 * s + .06, lambda s: 0 * s + .30, lambda s: HH(s) - .30, lambda s: HH(s) - .06]
    # 틈이 난 곳의 바깥벽은 아래 바퀴에서 위 바퀴로 이어진다. 위 바퀴의 벽이 바닥 두께만큼 아래로 내려온다
    # 전시관 쪽 벽
    cutwall('InWall', S0, S1, -.12, lambda s: HH(s) + .24, lambda s, h: rpos(T(s), np.full(np.shape(s), 1.), rampz(T(s)) + h), NI, True, .95, near)
    for o in NI: reveal('InNiche', o, lambda s, h, d: rpos(T(s), 1 + d / rwid(T(s)), rampz(T(s)) + h), 0, .42, True, .012, .02, False); q = outline(o, .01); V = rpos(T(q[:, 0]), 1 + .40 / rwid(T(q[:, 0])), rampz(T(q[:, 0])) + q[:, 1]); put('InNiche', V, [tuple(range(len(V)))[::-1]], np.tile([0., 0.], (len(V), 1)))
    # 바깥벽: 창이 있는 벽, 계단 쪽은 두 겹
    wall = lambda s, h, off=0.: rpos(T(s), np.zeros(np.shape(s)), rampz(T(s)) + h, off); cutwall('InWall', S0, S1, -.12, lambda s: HH(s) + np.where(T(s) < 2, .53, .24), wall, HO + WI, False, .95, near)
    for o in WI:
        reveal('InWall', o, wall, 0, .26, True); pane(wall, o, .25)
    for o in HO:
        reveal('InWall', o, wall, 0, WALL, True)
        if not o[5]: pane(wall, o, WALL / 2, True)
    # 계단 쪽 겉면
    for k in range(0, 4):
        base = LEVEL[k]; zt = [LEVEL[1] - .1, LEVEL[2] - .1, LEVEL[3] - .1, TOPZ][k]; cutwall('InWall', (2 + k - .125) * RL, (2 + k + .04) * RL if k < 3 else 5 * RL, -.1, zt - base + .12, lambda s, h, H=zt - base: rpos(T(s), np.zeros(np.shape(s)), base + h, WALL - .05 * np.clip((h - H) / .12, 0, 1)), [o for o in HO if abs(o[0] / RL - 2 - k + .04) < .09], True, .8, [lambda s: 0 * s + .06, lambda s, H=zt - base: 0 * s + H])      # 위층 벽과 겹치는 윗단은 뒤로 물린다
        if k == 3: q2 = np.linspace(5 * RL, 5.04 * RL, 14); V, F = rows(np.stack([rpos(T(q2) % 1, np.zeros(14), np.full(14, v), WALL) for v in np.r_[base - .1, np.arange(base + .3, TOPZ, .5), TOPZ + .1]], 1), flip=True); put('InWall', V, F, None, 60)
    # 바닥
    t = T(s); w = rwid(t); g = gap(t); door = np.abs((t + .5) % 1 - .5 + .056) < .016; st = np.where(door, -WALL * .6, np.maximum(g + .20, -.05)); r = np.linspace(0, 1, 6); X = st[:, None] + (w - st + .10)[:, None] * r; P = rpos(np.repeat(t[:, None], 6, 1), X / w[:, None], np.repeat(rampz(t)[:, None], 6, 1)); V, F = rows(P); put('InFloor', V, F, uvgrid(s[:, None] - 2 * RL, X), 30)
    # 난간과 밑면: 둘째 바퀴부터
    m = t >= UP - .06; t, w, g, sm = t[m], w[m], g[m], s[m]; h = 1.12 + .22 * np.sin(t * 2 * np.pi * 3 + 1) * ss(0, .8, g); prof = []
    fil = (1 - ss(-.2, .4, g)) * .42
    for i in range(len(t)):
        a, W = g[i], w[i]; q = [(a + .24, 0), (a + .235, .10), (a + .20, h[i] * .5), (a + .13, h[i] - .10)] + [(a + .03 + .10 * math.cos(v), h[i] - .10 + .10 * math.sin(v)) for v in np.linspace(.0, math.pi, 7)[1:]] + [(a - .055, h[i] * .5), (a - .03, .10), (a - .03, .10), (a - .03, .045), (a - .03, .045), (a + .01, -.12), (a + .10, -.30), (a + .28, -.46), (a + .60, -.57), (a + 1.1, -THICK)]
        q = [(x, y - (fil[i] * math.exp(-((max(x, 0)) / .5) ** 1.4) if y < -.1 else 0)) for x, y in q]; q += [(a + 1.1 + (W - .42 - a - 1.1) * v, -THICK) for v in (.33, .66, 1)] + [(W - .42, -THICK), (W - .42, -THICK + .24), (W - .40, -THICK + .27), (W + .06, -THICK + .27)]; prof.append(q)
    prof = A(prof); n = prof.shape[1]; keepP = (np.arange(n - 1) != 12)[None]; keepP = keepP & (np.arange(n - 1) < n - 2)[None]; P = rpos(np.repeat(t[:, None], n, 1), prof[..., 0] / w[:, None], rampz(t)[:, None] + prof[..., 1]); U = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof[len(prof) // 2], axis=0), axis=1))]
    gok = (g[:-1] > -.255) | (g[1:] > -.255); par = np.arange(n - 1) < 18; keep = keepP & (gok[:, None] | ~par[None]); V, F = rows(P, flip=False, keep=keep); put('InWall', V, F, uvgrid(sm[:, None], U[None] + 20), 55)
    V, F = rows(P[:, 12:14], keep=(gok & (g[:-1] > -.02))[:, None]); put('InLight', V, F, None, 60); V, F = rows(P[:, -2:]); put('InCove', V, F, None, 60)       # 난간 밖의 빛띠, 전시관 쪽 천장 홈의 등
    # 셋째 바퀴의 천장
    t = T(s[s >= 4 * RL - 1e-3]); w = rwid(t); q = [(-.3, -.9), (.0, -.86), (.10, -.50), (.36, -.20), (.8, -.05), (1.4, 0)]; prof = A([q + [(1.4 + (W - 2.2) * v, 0) for v in (.33, .66, 1)] + [(W - .42, 0), (W - .42, .24), (W - .40, .27), (W + .06, .27)] for W in w]); n = prof.shape[1]; P = rpos(np.repeat(t[:, None], n, 1), prof[..., 0] / w[:, None], capz(t)[:, None] + prof[..., 1]); V, F = rows(P[:, :-1]); put('InWall', V, F, None, 50); V, F = rows(P[:, -2:]); put('InCove', V, F, None, 60)
    # 양 끝의 막힌 벽과 셋째 바퀴 끝
    for t0, zl, zh in ((-E0, -8.1, topz(-E0) + .3), (3 - 1e-6, LEVEL[3] - .1, 17.7)): rr_ = np.linspace(-.04, 1.04, 12); zz = np.linspace(zl, zh, 14); P = np.stack([rpos(np.full(12, t0), rr_, np.full(12, z)) for z in zz]); V, F = rows(P, flip=t0 < 0); put('InWall', V, F, None, 60)
    # 천장의 둥근 등과 가로지르는 빛띠
    for t0 in np.arange(-E0 + .012, 2.995, .0175):
        W = float(rwid(t0)); g0 = max(0, float(gap(min(t0 + 1, 2.99))) if t0 < 2 else 0); zc = float(topz(t0)) - .012; k = np.linspace(0, 1, 9); r0, r1 = g0 + 1.5, W - 1.5
        if r1 - r0 < 1.5: continue
        P = np.stack([rpos(t0 + d / RL + .55 * (k - .5) / RL, (r0 + (r1 - r0) * k) / W, np.full(9, zc)) for d in (-.045, .045)]); V, F = rows(P, flip=False); put('InLight', V, F, None, 60)
def pane(pos, o, d, glass=False):                              # 창: 유리판과 검은 살
    cx, cy, w, h = o[:4]; k = o[6] if len(o) > 6 else 0; a = np.linspace(-w / 2 - .1, w / 2 + .1, max(3, int(w / .6))); b = np.linspace(-h / 2 - .1, h / 2 + .1, 5); s = cx + a[:, None] + b[None] * k; y = np.broadcast_to(cy + b[None], s.shape); V, F = rows(pos(s, y, np.full(s.shape, d))); put('InGlass' if glass else 'InPane', V, F, uvgrid(s, y), 60)
    n = max(2, round(w / 1.25)); m = 1 if h < 2.2 else 2; e = d - .05
    for i in range(1, n): b2 = np.linspace(-h / 2 - .02, h / 2 + .02, 6); bar('InDark', pos(cx - w / 2 + w * i / n + b2 * k, cy + b2, np.full(6, e)), .055, .07, None)
    for j in range(1, m + 1): a2 = np.linspace(-w / 2 - .02, w / 2 + .02, max(3, int(w / .5))); y2 = cy - h / 2 + h * j / (m + 1); bar('InDark', pos(cx + a2 + (y2 - cy) * k, np.full(len(a2), y2), np.full(len(a2), e)), .055, .07)
    q = outline(o, -.02); bar('InDark', pos(*q.T, np.full(len(q), e)), .05, .07, loop=True)

# ── 조형 계단
def tray(q, mat='InStair'):                                    # 두 난간과 배를 한 껍질로 뜬다
    L = q['L']; e = np.unique(np.r_[np.arange(-.02, L, .29), L + .02]); n = len(e); z = q['z'](e); t = e / L; p, d = q['at'](e), q['dir'](e); R = np.c_[d[:, 1], -d[:, 0]]; k = ss(0, .16, t) * (1 - ss(.84, 1, t)); D = .60 + .62 * k                       # 배의 깊이
    turn = np.gradient(np.unwrap(np.arctan2(d[:, 1], d[:, 0])), e); g = np.exp(-.5 * (np.arange(-17, 18) * .29 / .8) ** 2); g /= g.sum(); turn = np.convolve(np.pad(turn, 17, mode='edge'), g, 'valid'); a0, a1 = q['wob']
    # 난간 높이: 굽이마다 솟고 곧은 곳에서 가라앉는다. 안쪽과 바깥쪽이 엇갈린다
    hp = {1: 1.08 + k * a0 * (.5 + .5 * np.sin(t * 2 * np.pi * 2.0 - 1.2)) + k * .25 * ss(.15, .5, np.abs(turn)), -1: 1.08 + k * a1 * (.5 + .5 * np.sin(t * 2 * np.pi * 1.6 + 1.5))}; lean = {1: .12 + .10 * k, -1: .12 + .20 * k * (.6 + .4 * np.sin(t * 9))}
    half = []
    for sg in (1, -1):
        H, le = hp[sg], lean[sg]; th = .105; C = []
        prof = [(HW + 0 * H, -.30 + 0 * H), (HW + 0 * H, .0 * H), (HW + .02 + le * .06, .16 + 0 * H), (HW + .035 + le * .32, H * .42), (HW + .035 + le * .70, H * .76), (HW + .03 + le * .95, H - th * 1.35)]
        cx, cy = HW + .03 + le + th, H - th
        prof += [(cx + th * np.cos(v), cy + th * np.sin(v)) for v in np.linspace(math.pi * .92, 0, 8)]
        b = HW + .27 + le * .72; prof += [(b + le * .30 - .02, H * .72), (b + le * .10, H * .42), (b, .20 + 0 * H), (b - .004, .115 + 0 * H), (b - .012, .115 + 0 * H), (b - .012, .060 + 0 * H), (b - .004, .060 + 0 * H), (b - .02, -.02 + 0 * H)]
        for v in np.linspace(0, 1, 11)[1:]: P0, P1, P2 = (b - .02, -.02), (b * .86, -.44 - .16 * k), (0., -D); w0, w1, w2 = (1 - v) ** 2, 2 * v * (1 - v), v * v; prof.append((w0 * P0[0] + w1 * P1[0] + w2 * P2[0], w0 * P0[1] + w1 * P1[1] + w2 * P2[1]))
        half.append(np.stack([np.stack([np.broadcast_to(x, (n,)), np.broadcast_to(y, (n,))], -1) for x, y in prof], 1) * A([sg, 1]))
    m = half[0].shape[1]; led = m - 10 - 4; prof = np.concatenate([half[0], half[1][:, ::-1][:, 1:]], 1); M = prof.shape[1]; P = np.concatenate([p[:, None] + R[:, None] * prof[..., :1], (z[:, None] + prof[..., 1])[..., None]], -1); U = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof[n // 2], axis=0), axis=1))]; i = np.arange(M - 1); hot = (i == led) | (i == M - 2 - led); V, F = rows(P, keep=~hot[None]); put(mat, V, F, uvgrid(e[:, None], U[None]), 50); V, F = rows(P, keep=(hot & True)[None]); put('InLight', V, F, None, 60); caps(mat, P); q.update(hp=hp, e=e, lean=lean, prof=prof, half=half)
def caps(mat, P):                                              # 껍질의 양 끝을 막는다
    for X in (P[0], P[-1]): put(mat, X.copy(), [tuple(range(len(X)))], None, 20)
def treads(q):
    X, Z, U = [], [], []; z = q['z0']; L = q['L']
    for a, b, c in q['st']: X += [a, a - .0, a - .022, a - .022, a, c]; Z += [z, b - .040, b - .040, b - .003, b, b]; U += [0, .17, .18, .22, .24, .24 + c - a]; z = b
    # 단마다 앞면, 코, 윗면
    X, Z, U = A(X), A(Z), A(U); r = np.linspace(-HW - .03, HW + .03, 5); p, d = q['at'](X), q['dir'](X); R = np.c_[d[:, 1], -d[:, 0]]; P = np.concatenate([p[:, None] + R[:, None] * r[None, :, None], np.broadcast_to(Z[:, None, None], (len(X), 5, 1))], -1); V, F = rows(P); sid = np.repeat(np.arange(len(q['st'])), 6); keep = np.repeat(np.linalg.norm(np.diff(P[:, 2], axis=0), axis=1) > 1e-4, 4); put('InWood', V, F[keep], uvgrid(r[None], (U + sid * 1.37)[:, None]), 25)
    long_ = [(a, b, c) for a, b, c in q['st'] if c - a > .9]      # 참은 안쪽까지 촘촘히
def handrail(q):
    for sg in (1, -1):
        dx = .22; e = np.arange(-.32, q['L'] + .33, dx); h = .90; p, d = q['at'](e), q['dir'](e); R = np.c_[d[:, 1], -d[:, 0]]; z = q['z'](e); r = HW - .055; P = np.c_[p + R * r * sg, z + h]; ends = lambda P, o: np.vstack([P[0] + (P[0] - P[1]) / dx * A([.06, .06, 0]) * 1 - [0, 0, .16], P[0] + (P[0] - P[1]) / dx * .075 - [0, 0, .09], P[0] + (P[0] - P[1]) / dx * .05 - [0, 0, .02]]); P = np.vstack([ends(P, 0), P, ends(P[::-1], 0)[::-1]]); pipe('InSteel', P, .021, 8)
        for x in np.arange(.5, q['L'] - .2, 1.45): p, d = q['at'](A([x]))[0], q['dir'](A([x]))[0]; R = np.r_[A([d[1], -d[0]]) * sg, 0]; b = np.r_[p, float(q['z'](x)) + h]; pipe('InSteel', [b + R * r - [0, 0, .02], b + R * (r - .0) - [0, 0, .075], b + R * (r + .03) - [0, 0, .10], b + R * (HW + .16) - [0, 0, .10]], .009, 5)
def decks():
    E = edges(); lift = A(LIFT, float); out = {}
    for k in (1, 2, 3):
        z = LEVEL[k]; B = []
        for P in E[k]:
            P = even(P, .14); P = P[beyond(np.c_[P, np.full(len(P), z + .5)]) < .12]; B.append(P); t = tang(P); R = np.c_[t[:, 1], -t[:, 0]]; n = len(P); s = arc(P); L = s[-1]; fade = 0
            h = 1.08 + .10 * np.sin(s * .9 + k) * ss(0, 1.2, s) * (1 - ss(L - 1.2, L, s)) * (L > 3); le = .12; th = .105; b = .27 + le * .72; prof = [(0 * h, -.05 + 0 * h), (0 * h, 0 * h), (.02 + le * .06, .16), (.035 + le * .32, h * .42), (.035 + le * .70, h * .76), (.03 + le * .95, h - th * 1.35)] + [(.03 + le + th + th * math.cos(v), h - th + th * math.sin(v)) for v in np.linspace(math.pi * .92, 0, 8)] + [(b + le * .30 - .02, h * .72), (b + le * .10, h * .42), (b, .20), (b - .004, .115), (b - .012, .115), (b - .012, .060), (b - .004, .060), (b - .02, -.02)]
            prof = np.stack([np.stack([np.broadcast_to(x, (n,)), np.broadcast_to(y, (n,))], -1) for x, y in prof], 1); M = prof.shape[1]; X = np.concatenate([P[:, None] + R[:, None] * prof[..., :1], (z + prof[..., 1])[..., None]], -1); i = np.arange(M - 1); hot = i == 18; U = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof[n // 2], axis=0), axis=1))]; V, F = rows(X, keep=~hot[None]); put('InStair', V, F, uvgrid(s[:, None], U[None]), 50); V, F = rows(X, keep=hot[None]); put('InLight', V, F, None, 60); caps('InStair', X)
        front = np.vstack(B); wl = apos(np.arange(0, AS[-1], .8), np.full(len(np.arange(0, AS[-1], .8)), z), .15)[:, :2]
        # 마루의 둘레: 가장자리를 따라 동쪽으로, 둘레길 벽을 따라 북쪽으로, 승강기 벽을 따라 서쪽으로, 바깥벽을 따라 남쪽으로
        u = np.linspace(0, .16, 40); pw = rpos(1 - u, np.zeros(40), np.full(40, z), WALL * .5)[:, :2]; j0 = np.linalg.norm(pw - front[-1], axis=1).argmin(); j1 = np.linalg.norm(pw - lift[0], axis=1).argmin(); w = wl[::-1]; i1 = np.linalg.norm(w - front[0], axis=1).argmin(); i0 = np.linalg.norm(w - (lift[-1] + [2.0, 0]), axis=1).argmin(); poly = np.vstack([front, pw[j0:j1 + 3], lift[1:-1] + A([.0, .3]), w[i0:i1 + 1]]); out[k] = poly
        V, T = fill(clean(poly), (), .8, lambda x, y: x * 0 + z); put('InFloor', V, T, V[:, :2] + 500, 30)
        soffit(k, z, B, poly[len(front):], clean(poly))
    return E, out
def soffit(k, z, B, tail, deck):                               # 가장자리(난간 겉의 아래 끝)에서 둥글게 내려가 판이 된다. 계단이 닿는 곳에서는 계단의 배와 깊이를 맞춘다
    q0 = .27 + .12 * .72 - .02; RT = lambda P: (lambda t: np.c_[t[:, 1], -t[:, 0]])(tang(P)); O = [P + RT(P) * q0 for P in B]; O = [o[segdist(P, o) > q0 - .012] for P, o in zip(B, O)]; J = [(ST[k - 1], 1)] + ([(ST[k], 0)] if k < 3 else []); L_, W = [], HW + q0 * .92; rim = [O[0]]
    for (q, end), o in zip(J, O[1:]): sg = -1 if end else 1; e = q['L'] - .3 if end else .04; rim += [np.vstack([side(q, e, sg * W), side(q, e, -sg * W)]), o]; e = q['L'] if end else 0.; L_.append((np.vstack([side(q, e, W), side(q, e, -W)]), float(q['z'](e)) - z))
    def depth(x, y):
        x = np.c_[x, y]; D_ = [segside(P, x) for P in B]; i = np.argmin([d for d, _ in D_], 0); d, left = (np.stack([q[k] for q in D_])[i, np.arange(len(x))] for k in (0, 1)); d = np.maximum(q0 + np.where((left > 0) | (d > q0 + .05), d, -d), 0); h = np.interp(d, [0, .03, .08, .16, .34, .52, .70, 1.08, 1.45], [.02, .15, .27, .38, .52, .575, .61, .652, .665])
        for g, up in L_: h = h - (.065 + up) * (1 - ss(0, 1.2, segdist(g, x))) * np.minimum(1, h / .6)
        return z - np.maximum(h, .02)
    pts = np.vstack([P + RT(P) * (q0 - d) for P in B for d in (.03, .08, .16, .34, .52, .70, 1.08, 1.45)]); d = np.min([segdist(P, pts) for P in B], 0); want = np.concatenate([np.full(len(P), abs(q0 - d_)) for P in B for d_ in (.03, .08, .16, .34, .52, .70, 1.08, 1.45)]); V, T = fill(clean(np.vstack([*rim, tail])), (), .7, depth, pts=pts[d > want - .02]); put('InStair', V, T[:, ::-1], None, 70)
def segside(P, x):                                             # 꺾은선까지의 거리와, 선의 왼쪽(마루 쪽)이면 양수인 값
    a, b = P[:-1], P[1:]; e = b - a; r = x[:, None] - a[None]; t = np.clip((r * e).sum(-1) / ((e * e).sum(-1) + 1e-12), 0, 1); d = np.linalg.norm(r - t[..., None] * e, axis=-1); i = d.argmin(1); k = np.arange(len(x)); return d[k, i], e[i, 0] * r[k, i, 1] - e[i, 1] * r[k, i, 0]
def segdist(P, x): d = np.full(len(x), 1e9); a, b = P[:-1], P[1:]; return np.min([np.linalg.norm(x - (p + np.clip(((x - p) @ (q - p)) / ((q - p) @ (q - p) + 1e-12), 0, 1)[:, None] * (q - p)), axis=1) for p, q in zip(a, b)], 0)
def clean(P):
    P = np.asarray(P, float); k = [0]
    for i in range(1, len(P)):
        if np.linalg.norm(P[i] - P[k[-1]]) > .05: k.append(i)
    P = P[k]; P = P[:-1] if np.linalg.norm(P[0] - P[-1]) < .05 else P; return P if (np.cross(P, np.roll(P, -1, 0))).sum() > 0 else P[::-1]
DOOR = []
def hall(doors):
    """바깥벽, 승강기 벽, 천장, 지하 2층 바닥. doors: [가운데, 바깥 방향, 바닥, 너비, 높이]"""
    H = []
    for c, n, z, w, h in doors:                                # 외피의 문이 벽의 어디에 닿는지
        s = np.linspace(0, AS[-1], 900); p = apos(s, np.full(900, z + 1.5))[:, :2]; q = p - c; along = q @ A([-n[1], n[0]]); depth = -(q @ n); k = np.where((np.abs(along) < 1.2) & (depth < 4) & (depth > -1), np.abs(along), 99).argmin(); k = k if abs(along[k]) < 1.2 else np.linalg.norm(q, axis=1).argmin(); H.append((s[k], z + h / 2 - .04, w - .5, h + .06, .9, True)); DOOR.append(dict(c=c, n=n, z=z, w=w, h=h, s=s[k], depth=float(depth[k])))
    WI = [(s0, z0, w0, h0, .5, False, k0) for s0, z0, w0, h0, k0 in ((8.6, 3.0, 3.6, 2.3, .16), (13.0, 3.0, 3.6, 2.3, .16), (9.6, 8.6, 3.8, 3.0, .16), (14.4, 8.6, 3.8, 3.0, .16), (19.4, 8.6, 3.8, 3.0, .16))]
    s = np.r_[np.arange(0, AS[-1], .6), AS[-1]]; zc = TOPZ - 1.2; cutwall('InWall', 0, AS[-1], -8.15, zc, lambda s, z: apos(s, z), H + WI, True, 1.0, [(lambda s, v=v: 0 * s + v) for v in (-7.94, -.02, 4.18, 13.38)], .6)
    for o in WI: reveal('InWall', o, lambda s, z, d: apos(s, z, np.full(np.shape(s), d)), 0, .26, False); pane(lambda s, z, d: apos(s, z, d), o, .25)
    for o in H: reveal('InWall', o, lambda s, z, d: apos(s, z, np.full(np.shape(s), d)), 0, .40, False, .06, .08)
    # 벽에서 천장으로 둥글게 넘어간다
    v = np.linspace(0, math.pi / 2, 9); R_ = TOPZ - zc; X = np.stack([apos(s, np.full(len(s), zc + R_ * math.sin(a)), 0 * s) - np.c_[np.stack([np.interp(s, AS, AN[:, k]) for k in (0, 1)], -1), 0 * s] * (R_ * 1.25 * (1 - math.cos(a)) + LEAN * R_ * math.sin(a)) for a in v], 1); V, F = rows(X, flip=True); put('InWall', V, F, None, 60)
    ring_ = X[:, -1, :2]; lift = A(LIFT, float); u = np.linspace(0, .16, 40); pw = rpos(1 - u, np.zeros(40), np.full(40, TOPZ), WALL * .5)[:, :2]; a = ring_[::-1]; i0 = np.linalg.norm(a - (lift[-1] + [2.6, 0]), axis=1).argmin(); i1 = np.where(np.arange(len(a)) > i0, np.linalg.norm(a - pw[0], axis=1), 99).argmin(); j1 = np.linalg.norm(pw - lift[0], axis=1).argmin(); poly = clean(np.vstack([pw[:j1 + 1], lift[:-1] + [0, .2], a[i0:i1 + 1]])); V, T = fill(poly, (), .8, lambda x, y: x * 0 + TOPZ); put('InWall', V, T[:, ::-1], V[:, :2], 30)
    V, T = fill(A([(-15., -15.5), (2., -11.), (2., -31.), (-15., -31.)]), (), .5, lambda x, y: x * 0 + TOPZ + .012); V, T = S.clip(V, T, lambda p: np.minimum(.30 - beyond(p), S.F(p) - .12)); put('InWall', V, T[:, ::-1], None, 30)   # 천장과 좁은 끝 사이의 틈을 덮는다
    # 쐐기처럼 좁아지는 남동쪽 끝을 막는다
    zz = np.linspace(-8.1, TOPZ + .1, 40); P = np.stack([np.stack([apos(A([.3]), A([v]), A([.1]))[0], rpos(A([.052]), A([.0]), A([v]))[0]]) for v in zz]); V, F = rows(P); put('InWall', V, np.vstack([F, F[:, ::-1]])[:len(F)], None, 60)
    # 승강기 쪽 벽: 층마다 승강기 문 둘과 검은 안내 띠
    Lp = even(np.vstack([[lift[0] + A([1.2, .5])], lift]), .25); Lp = even(np.vstack([Lp[:1], *(Lp[i:i + 1] for i in range(1, len(Lp)))]), .25); q = Lp.copy()
    for _ in range(3): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    s = arc(q); fr = [0, 1, 2, 3]; t = tang(q); n = np.c_[t[:, 1], -t[:, 0]]; n = n * np.sign((n[len(n) // 3] @ A([.2, -1])))
    ls = lambda p: float(s[np.linalg.norm(q - p, axis=1).argmin()]); doorsE = [(ls(A(e)), LEVEL[k] + 1.12, 1.35, 2.28, .16, False) for k in fr for e in ((-18.6, -9.45), (-21.6, -10.5))]; pos = lambda a, z, off=0.: np.concatenate([np.stack([np.interp(a, s, q[:, k]) - np.interp(a, s, n[:, k]) * off for k in (0, 1)], -1), np.broadcast_to(np.asarray(z, float), np.shape(a))[..., None]], -1); cutwall('InWall', 0, s[-1], -8.1, TOPZ + .05, pos, doorsE, True, .9, [(lambda s, v=v: 0 * s + v) for v in (-7.94, .06, 4.26, 13.46)], .3)
    m = PARTS[-1]; m['UV'] = None; m['N'] = None; m['V'], m['F'] = S.clip(m['V'], np.asarray(m['F']), lambda p: .16 - beyond(p))
    for o in doorsE:
        reveal('InWall', o, lambda a, z, d: pos(a, z, d), 0, .22, False, .03, .03)
        for e in (-1, 1): a = A([.006, .22, .44, o[2] / 2 - .06, o[2] / 2 + .05]) * e + o[0]; h = A([-1.2, -1.06, -.35, .35, 1.06, 1.2]); P = np.stack([pos(a, np.full(5, o[1] + zv), .20) for zv in h], 0); V, F = rows(P, flip=e < 0); put('InDoor', V, F, uvgrid(np.tile(a, (6, 1)), h[:, None] + 1.2), 30)   # 빛은 점에 굽는다. 점이 벽 뒤에만 있으면 까맣게 되므로 안쪽에도 둔다
        a = o[0] + A([-.09, .09]); V, F = rows(np.stack([pos(a, np.full(2, o[1] + v), .212) for v in (-1.2, 0, 1.2)])); put('InDark', V, F, None, 30)      # 두 짝 사이로 바깥이 보이지 않게 뒤를 막는다
        P = pos(np.full(2, o[0] + 1.05), A([o[1] - .10, o[1] + .10]), -.012); bar('InDark', P, .09, .02, [0, 0, 1.] if False else [1., 0, 0])
    # 지하 2층 바닥
    w = apos(np.arange(0, AS[-1], .5), np.full(len(np.arange(0, AS[-1], .5)), -8.), .30)[:, :2][::-1]; pw = rpos(1 - u, np.zeros(40), np.full(40, -8.), WALL * .5)[:, :2]; j1 = np.linalg.norm(pw - lift[0], axis=1).argmin(); i0 = np.linalg.norm(w - (lift[-1] + [4.8, 0]), axis=1).argmin(); e = rpos(np.linspace(.05, 0, 10), np.zeros(10), np.full(10, -8.), WALL * .5)[:, :2]; poly = clean(np.vstack([e, pw[1:j1 + 3], lift[1:-2] + [0, .3], w[i0:]])); V, T = fill(poly, (), .8, lambda x, y: x * 0 - 8.); put('InFloor', V, T, V[:, :2] + 500, 30)
    # 천장의 등: 굽은 빛띠 셋과 둥근 등
    c0 = A([-20.5, -17.]); inc = lambda p: sdf(poly, p[:, 0], p[:, 1])
    for a, P in enumerate(([(-28.0, -12), (-23.5, -14.6), (-17.8, -13.4), (-14.8, -11.6)], [(-29.0, -17.5), (-23.0, -19.6), (-17.0, -18.4), (-12.4, -16.6)], [(-26.8, -22.0), (-21.0, -24.2), (-14.5, -23.0), (-9.6, -21.2)])): P = even(spline(P, 60), .4); t = tang(P); n = np.c_[t[:, 1], -t[:, 0]]; w_ = .075; X = np.stack([np.c_[P + n * o, np.full(len(P), TOPZ - .015)] for o in (-w_, w_)], 0); V, F = rows(X); put('InLight', V, F, None, 60)
    for k in (1, 2, 3):
        for x, y in ((-19, -12.4), (-22.5, -13.2), (-26.4, -14.4), (-27.2, -18.6)):
            if sdf(DECK[k], x, y) > .9: disc((x, y, LEVEL[k] - .675), .16)
def disc(c, r, mat='InSpot'): a = np.arange(18) * math.pi / 9; V = np.c_[c[0] + r * np.cos(a), c[1] + r * np.sin(a), np.full(18, c[2])]; put(mat, V, [tuple(range(18))[::-1]]);
DECK = {}

# ── 전시: 굽은 받침과 그 위의 물건, 벽에 건 그림판, 긴 의자. 모두 새로 만든 추상 모양이다
def item_chair(c, yaw, tone, sc=1.):                           # 얇은 판을 접은 의자
    x, y, z = c; pr = A([(-.30, 0), (-.24, .02), (-.20, .22), (-.24, .40), (-.18, .45), (.10, .42), (.20, .44), (.28, .62), (.36, .92), (.34, .95)]) * sc; pr = spline(pr, 40); w = .24 * sc; X = np.stack([np.c_[x + pr[:, 0] * math.cos(yaw) - o * math.sin(yaw), y + pr[:, 0] * math.sin(yaw) + o * math.cos(yaw), z + pr[:, 1]] for o in np.linspace(-w, w, 7)]); V, F = rows(X); put('InObj', V, F, np.tile([tone, 0.], (len(V), 1)), 60)
def shows():
    R = np.random.default_rng(11); lath = [([(.001, 0), (.16, 0), (.20, .08), (.24, .30), (.20, .52), (.09, .70), (.07, .86), (.12, .95), (.10, .96), (.001, .96)], 0, 0, 0), ([(.001, 0), (.22, 0), (.27, .14), (.17, .34), (.27, .56), (.15, .78), (.20, .92), (.001, .93)], 0, 0, 0), ([(.001, 0), (.20, 0), (.21, .3), (.19, .7), (.15, 1.1), (.12, 1.35), (.001, 1.36)], 3, .22, 3.4), ([(.001, 0), (.24, 0), (.24, .3), (.20, .8), (.13, 1.2), (.001, 1.22)], 5, .12, 4.2), ([(.001, 0), (.30, .02), (.36, .18), (.33, .36), (.16, .47), (.05, .50), (.001, .50)], 0, 0, 0), ([(.001, 0), (.10, 0), (.05, .06), (.035, .5), (.06, .56), (.30, .66), (.36, .80), (.34, .81), (.001, .70)], 0, 0, 0)]
    def item(x, y, z, k, yaw, tone, sc=1.):
        if k < 6: p, lob, amp, tw = lath[k]; lathe('InObj', (x, y, z), [(r * sc, h * sc) for r, h in p], 22, (1, 1 if lob else .92), yaw, lob, amp, tw, tone)
        elif k == 6:                                           # 뒤집힌 고리(뫼비우스 띠)
            a = np.linspace(0, 2 * np.pi, 73); c, w = .34 * sc, .13 * sc; X = []
            for v in np.linspace(-1, 1, 5): q = v * w; X.append(np.c_[x + (c + q * np.cos(a / 2)) * np.cos(a) * math.cos(yaw), y + (c + q * np.cos(a / 2)) * np.cos(a) * math.sin(yaw), z + .50 * sc + (c + q * np.cos(a / 2)) * np.sin(a) + 0 * q]); X[-1][:, 0] += q * np.sin(a / 2) * -math.sin(yaw); X[-1][:, 1] += q * np.sin(a / 2) * math.cos(yaw)
            V, F = rows(np.stack(X)); put('InObj', V, F, np.tile([tone, 0.], (len(V), 1)), 60)
        else: item_chair((x, y, z), yaw, tone, sc)
    def plinth(t0, r0, L, W, h, n):                            # 물방울 모양의 받침. 길을 따라 굽는다
        a = np.arange(56) * 2 * np.pi / 56; z = float(rampz(t0)); X = []; shp = lambda k: (np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .8 * (L / 2 - k), np.sin(a) * (W / 2 - k) * (1 + .22 * np.cos(a)))
        for k, hh in ((.0, -.25), (.0, .06), (-.02, h - .06), (.0, h - .012), (.03, h), (.10, h)): dx, dr = shp(k); t = t0 + dx / RL; X.append(rpos(t, (r0 + dr) / rwid(t0), np.maximum(rampz(t), 0 * t - 99) * 0 + (z + hh if hh > .1 else rampz(t) + hh)))
        X = np.stack(X); V, F = rows(X, True); m = len(V); put('InPlinth', V, [tuple(f) for f in F] + [tuple(range(m - 56, m))], None, 50); c = rpos(A([t0]), A([r0 / float(rwid(t0))]), A([z]))[0]
        for i in range(n):
            x = (i - (n - 1) / 2) * (L - 1.1) / max(1, n - 1) if n > 1 else 0; t = t0 + x / RL; p = rpos(A([t]), A([(r0 + .10 * (-1) ** i) / float(rwid(t0))]), A([z + h]))[0]; item(*p, int(R.integers(0, 8)), R.uniform(0, 6.3), R.random(), R.uniform(.85, 1.15))
        for x in np.linspace(-L / 2 + .3, L / 2 - .3, max(2, int(L / .5))): t = t0 + x / RL; p = rpos(A([t]), A([r0 / float(rwid(t0))]), A([0.]))[0]; k = math.sqrt(max(0, 1 - (x / L * 2) ** 2)); NAVB.append((p[0], p[1], W / 2 * (.35 + .65 * k), z))
    for t0, n in ((-.20, 3), (-.135, 2), (.205, 3), (.445, 3), (.655, 3), (.865, 2), (1.225, 3), (1.45, 3), (1.665, 3), (1.86, 3), (2.20, 3), (2.45, 3), (2.655, 3), (2.86, 2)): W = float(rwid(t0)); plinth(t0, W - 2.0, 2.0 + n * .95, 1.25, .30 if n != 2 else .48, n)
    # 그림판: 벽에서 4cm 띄운 얇은 상자
    for t0 in (.385, .41, .435, .46, .485, .705, .735, .765, 1.39, 1.415, 1.44, 1.47, 1.495, 1.66, 1.69, 1.72, 1.75, 2.36, 2.385, 2.41, 2.435, 2.47, 2.495, 2.66, 2.69, 2.72, 2.75, -.24, -.21, -.18):
        w, h = R.choice([1.5, 2.1, 2.6]), R.choice([1.35, 1.7]); s = np.linspace(-w / 2, w / 2, 7); X = []; tone = R.random(); zt = float(rampz(t0))
        for d, k in ((-.0, 0), (.05, 0), (.05, 1)):
            for v in ((-1, 1) if d or True else ()): X.append(rpos(t0 + s / RL, 1 - d / rwid(t0 + s / RL), np.full(7, zt + 1.62 + v * h / 2)))
        P = np.stack([X[2], X[3]]); V, F = rows(P); put('InPrint', V, F, np.c_[np.tile(np.linspace(0, 1, 7), 2) * w + 10 * np.floor(tone * 90), np.repeat([0., h], 7)], 30)
        lo, hi = np.stack([X[0], X[2]]), np.stack([X[3], X[1]]); [put('InDark', *rows(q), None, 30) for q in (lo, hi)]; P = np.stack([X[k][[0, 0]] if False else X[k][:1] for k in (0, 2, 3, 1)], 1); V = np.vstack([X[0][0], X[2][0], X[3][0], X[1][0], X[0][-1], X[2][-1], X[3][-1], X[1][-1]]); put('InDark', V, [(0, 3, 2, 1), (4, 5, 6, 7)], None, 20)
    # 긴 의자: 바깥벽 쪽의 굽은 흰 덩어리
    for t0 in (-.165, .30, .56, .89, 1.63, 1.89, 2.71):
        if t0 % 1 > .1 and t0 % 1 < .5 and t0 > 1: continue
        r0 = .62; s = np.linspace(-1.3, 1.3, 27); q = [(-.24, -.2), (-.27, .10), (-.31, .34), (-.28, .42), (-.20, .445), (.20, .445), (.28, .42), (.30, .34), (.20, .10), (.16, -.2)]; k = np.sqrt(np.maximum(0, 1 - (np.abs(s) / 1.302) ** 6)); X = np.stack([rpos(t0 + s / RL, (r0 + x * (k * .7 + .3)) / rwid(t0 + s / RL), rampz(t0 + s / RL) + y * np.where(y > .05, .25 + .75 * k, 1)) for x, y in q], 1); V, F = rows(X, flip=True); n = len(q); m = len(V); put('InPlinth', V, [tuple(f) for f in F] + [tuple(range(n)), tuple(range(m - n, m))[::-1]], None, 50)
        for x in (-1.0, -.5, 0, .5, 1.0): p = rpos(A([t0 + x / RL]), A([r0 / float(rwid(t0))]), A([0.]))[0]; NAVB.append((p[0], p[1], .32, float(rampz(t0))))
    lobby()
def sweep(mat, P, q, flip=False, UV=None, ends=True):          # 단면 q(옆으로, 높이)를 평면의 선 P를 따라 민다
    t = tang(P); R = np.c_[t[:, 1], -t[:, 0]]; X = np.stack([np.c_[P + R * a, np.full(len(P), -8. + h)] for a, h in q], 1); V, F = rows(X, flip=flip); m = len(V); n = len(q); put(mat, V, [tuple(f) for f in F] + ([tuple(range(n)), tuple(range(m - n, m))[::-1]] if ends else []), UV, 45); return X
def box(mat, c, size, yaw, UV=None):                           # 바닥의 가운데 c, 크기(앞뒤, 옆, 높이)
    a, b = math.cos(yaw), math.sin(yaw); V = A([(c[0] + x * size[0] / 2 * a - y * size[1] / 2 * b, c[1] + x * size[0] / 2 * b + y * size[1] / 2 * a, c[2] + z * size[2]) for z in (0, 1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); put(mat, V, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], None, 20)
DESK = (-26.9, -18.2); DONUT = (-20.4, -17.3); TOTEM = (-19.95, -11.0)
def lobby():
    # 안내대: 앞은 나무 살, 위는 흰 판. 남서쪽 벽을 등지고 문과 계단 쪽을 본다
    c = A(DESK); a = np.linspace(-.92, .92, 44) + .50; arc_ = np.c_[c[0] + np.cos(a), c[1] + np.sin(a)]; P = c + (arc_ - c) * 2.4; q = [(.10, -.05), (.10, .10), (.20, .10), (.32, .965), (.39, .97), (.405, 1.0), (.39, 1.035), (.35, 1.045), (-.30, 1.045), (-.335, 1.03), (-.335, .98), (-.26, .97), (-.26, -.05)]
    sweep('InPlinth', P, q); s = arc(P) * 1.1; sweep('InWood', P, [(.206, .115), (.247, .40), (.288, .69), (.325, .955)], UV=uvgrid(A([[0., .29, .58, .85]]), s[:, None]), ends=False); sweep('InLight', P, [(.106, .03), (.106, .075)], ends=False)
    for b in np.linspace(-.92, .92, 14) + .50: NAVB.append((c[0] + 2.43 * math.cos(b), c[1] + 2.43 * math.sin(b), .36, -8.))
    for b in np.linspace(-.7, .7, 5) + .50: NAVB.append((c[0] + 1.3 * math.cos(b), c[1] + 1.3 * math.sin(b), .75, -8.))
    for b in (-.45, .42): b += .50; x = c + A([math.cos(b), math.sin(b)]) * 2.30; box('InDark', (*x, -6.955), (.16, .22, .012), b); box('InDark', (*x, -6.95), (.03, .05, .12), b); box('InDark', (*x, -6.85), (.028, .56, .33), b)
    # 안내대 뒤의 벽: 나무 살 벽판과 그 위의 빛띠, 그림판 둘
    s0 = AS[np.linalg.norm(AW - (c - A([1.4, .8])), axis=1).argmin()] - 1.3; on = lambda s, z, d: apos(np.asarray(s, float), np.asarray(z, float), np.full(np.shape(s), -d)); u = np.linspace(-2.9, 2.9, 25); zz = np.linspace(-7.9, -4.75, 7); S_, Z_ = np.meshgrid(s0 + u, zz); V, F = rows(on(S_, Z_, .09)); put('InWood', V, F, np.stack([Z_, S_], -1).reshape(-1, 2), 40)
    e = np.r_[[(v, -7.9) for v in u], [(2.9, v) for v in zz[1:]], [(v, -4.75) for v in u[::-1][1:]], [(-2.9, v) for v in zz[::-1][1:]]]; V, F = rows(np.stack([on(s0 + e[:, 0], e[:, 1], d) for d in (.09, -.02)])); put('InDark', V, F, None, 30); S_, Z_ = np.meshgrid(s0 + u, [-4.72, -4.64]); V, F = rows(on(S_, Z_, .075)); put('InLight', V, F, None, 40)
    def panel(s1, z1, w, h, d, tone):                          # 벽에서 d만큼 띄운 그림판과 검은 테두리
        u = np.linspace(-w / 2, w / 2, 7); V, F = rows(np.stack([on(s1 + u, np.full(7, z1 + v * h / 2), d) for v in (-1, 1)])); put('InPrint', V, F, np.c_[np.tile(u + w / 2, 2) + 10 * tone, np.repeat([0., h], 7)], 30); q = A([*[(x, -h / 2) for x in u], *[(x, h / 2) for x in u[::-1]]]); V, F = rows(np.stack([on(s1 + q[:, 0] * k, z1 + q[:, 1] * k, np.full(14, e)) for k, e in ((1., d), (1.02, d - .004), (1.02, .0))]), True); put('InDark', V, F, None, 30)
    for i, x in enumerate((-1.4, 1.4)): panel(s0 + x, -6.0, 2.2, 1.3, .13, (23, 61)[i])
    s1 = AS[np.linalg.norm(AW - A([-20.6, -23.4]), axis=1).argmin()]
    for i, x in enumerate((-1.9, 0, 1.9)): panel(s1 + x, -6.25, 1.35, 1.9, .05, (12, 44, 78)[i])
    # 둥근 의자(가운데가 등받이)와 승강기 쪽 벽을 두른 긴 의자, 구석의 접은 의자 셋
    x, y = DONUT; lathe('InPlinth', (x, y, -8.), [(.98, -.05), (1.04, .08), (1.14, .30), (1.13, .36)], 48); lathe('InObj', (x, y, -8.), [(1.13, .355), (1.165, .385), (1.16, .43), (1.10, .455), (.50, .455)], 48, tone=.3); lathe('InPlinth', (x, y, -8.), [(.51, .44), (.44, .52), (.33, .86), (.26, .95), (.14, .98), (.001, .985)], 36); NAVB.append((x, y, 1.12, -8.))
    P = even(spline([(-23.3, -11.75), (-24.5, -12.0), (-25.75, -11.5), (-26.35, -10.3)], 60), .12); s = arc(P); sweep('InPlinth', P, [(.20, -.05), (.24, .10), (.27, .34), (.25, .39), (-.25, .39), (-.27, .34), (-.24, .10), (-.20, -.05)][::-1]); sweep('InWood', P, [(-.262, .385), (-.255, .435), (-.23, .445), (.23, .445), (.255, .435), (.262, .385)], UV=uvgrid(A([[0, .05, .08, .54, .57, .62]]), s[:, None])[:, ::-1], ends=True); [NAVB.append((*p, .30, -8.)) for p in P[::3]]
    for (x, y), yaw, tone in zip(((-27.6, -8.7), (-28.7, -9.6), (-28.9, -8.0)), (-2.4, .5, -.3), (.32, .5, .9)): item_chair((x, y, -8.), yaw, tone); NAVB.append((x, y, .40, -8.))
    # 층 안내판: 검은 판의 앞뒤에 층 표시를 그린다(그림은 inside.js)
    x, y = TOTEM; yaw = -.75; box('InDark', (x, y, -8.), (.07, 1.0, 2.1), yaw); NAVB.extend([(x - math.sin(yaw) * o, y + math.cos(yaw) * o, .25, -8.) for o in (-.35, 0, .35)])
    for sg in (1, -1): n = A([math.cos(yaw), math.sin(yaw)]) * sg; t = A([-n[1], n[0]]); V = A([[*(A([x, y]) + n * .039 + t * a), -8 + h] for h in (.12, 2.02) for a in (-.45, .45)]); put('InPrint', V, [(0, 1, 3, 2)], A([(9500, 0), (9500.9, 0), (9500, 1.9), (9500.9, 1.9)]), 20)
    # 낮은 천장에 흐르는 빛띠
    for P in ([(-27.9, -12.6), (-24.6, -13.4), (-20.4, -12.9), (-17.2, -11.2)], [(-28.0, -14.6), (-26.9, -16.2), (-26.6, -18.4), (-25.9, -21.0)], [(-26.9, -9.0), (-26.6, -10.8), (-24.6, -12.2), (-20.6, -11.8), (-17.6, -10.4)]):
        P = even(spline(P, 80), .3); t = tang(P); n = np.c_[t[:, 1], -t[:, 0]]; X = np.stack([np.c_[P + n * o, np.full(len(P), LEVEL[1] - .673)] for o in (-.04, .04)]); V, F = rows(X); put('InCove', V, F, None, 60)

# ── 걸을 수 있는 자리: 0.25m 칸마다 바닥 높이를 아래부터 네 겹까지 적는다
NAV = (-37., -31., .25, 340, 280)
def nav(E):
    X = []; m = .36
    for a, b in ((-E0 + .003, 3 - .002),):
        t = np.arange(a, b, .10 / RL); W = rwid(t); lo = np.where(gap(t) > -.02, gap(t) + .24, 0) + m; k = np.linspace(0, 1, 90); T_ = np.repeat(t[:, None], 90, 1); r = lo[:, None] + (W - m - lo)[:, None] * k; X.append(rpos(T_, r / W[:, None], np.repeat(rampz(t)[:, None], 90, 1)).reshape(-1, 3))
    for q in ST: e = np.arange(-.3, q['L'] + .3, .08); r = np.linspace(-HW + .22, HW - .22, 30); X.append(np.c_[side(q, np.repeat(e, 30), np.tile(r, len(e))), np.repeat(q['z'](e), 30)])
    e = np.arange(-2.6, -.36, .08); r = np.linspace(-1.6, 1.6, 40); X.append(np.c_[side(ST[0], np.repeat(e, 40), np.tile(r, len(e))), np.full(len(e) * 40, LEVEL[0])])      # 첫 계단의 앞
    gx, gy = [g.ravel() for g in np.meshgrid(np.arange(-34, -5, .1), np.arange(-29, 0, .1), indexing='ij')]; lift = clean(np.vstack([LIFT, [(-33, 5), (-10, 5)]]))
    for k in range(4):
        z = LEVEL[k]; pw = rpos(1 - np.linspace(-.05, .16, 60), np.zeros(60), np.full(60, z), WALL)[:, :2]; aw = apos(np.arange(0, AS[-1], .5), np.full(len(np.arange(0, AS[-1], .5)), z))[:, :2]; poly = DECK[k] if k else HALL[0]; ok = (sdf(poly, gx, gy) > (.05 if k else m)); q = np.c_[gx, gy]; ok[ok] = (segdist(pw, q[ok]) > m) & (segdist(aw, q[ok]) > m) & (segdist(A(LIFT), q[ok]) > m)
        if k:
            for P in E[k]: ok[ok] = segdist(P, q[ok]) > m
        else:                                                  # 첫 계단의 옆과 밑: 머리가 닿는 곳은 막는다
            L1 = ST[0]; e = np.arange(-.05, L1['L'], .15); p = L1['at'](e); zb = L1['z'](e) - .9 + 8; low = zb < 2.05; idx = np.where(ok)[0]; d = np.linalg.norm(q[idx][:, None] - p[None, low], axis=2) if low.any() else np.full((len(idx), 1), 9.); ok[idx] = d.min(1) > HW + .62
        X.append(np.c_[q[ok], np.full(ok.sum(), z)])
    for (t0, k) in PASS: s = np.linspace(-1.25, 1.25, 26); o = np.linspace(-.7, WALL + .7, 24); S_, O_ = [v.ravel() for v in np.meshgrid(s, o)]; X.append(rpos(t0 + S_ / RL, np.zeros(len(S_)), np.full(len(S_), LEVEL[k]), O_))
    for d in DOOR: s = np.linspace(-1.05, 1.05, 24); o = np.linspace(-d['depth'] - 1.4, 3.0, 80); S_, O_ = [v.ravel() for v in np.meshgrid(s, o)]; X.append(np.c_[d['c'] + np.outer(S_, [-d['n'][1], d['n'][0]]) + np.outer(O_, d['n']), np.full(len(S_), d['z'])])
    X = np.vstack(X); ok = np.ones(len(X), bool)
    for x, y, r, z in NAVB: ok &= ~((np.hypot(X[:, 0] - x, X[:, 1] - y) < r + m) & (np.abs(X[:, 2] - z) < 1.2))
    X = X[ok]; x0, y0, st, nx, ny = NAV; i = np.round((X[:, 0] - x0) / st).astype(int); j = np.round((X[:, 1] - y0) / st).astype(int); g = (i >= 0) & (j >= 0) & (i < nx) & (j < ny); c = (i * ny + j)[g]; z = X[g, 2]; o = np.lexsort((z, c)); c, z = c[o], z[o]; new = np.r_[True, (c[1:] != c[:-1]) | (z[1:] - z[:-1] > 1.3)]; g = np.cumsum(new) - 1; zm = np.bincount(g, z) / np.bincount(g); cc = c[new]; cnt = np.bincount(g); keep = cnt >= 2; zm, cc = zm[keep], cc[keep]; lay = np.zeros(len(cc), int)
    for a in range(1, len(cc)): lay[a] = lay[a - 1] + 1 if cc[a] == cc[a - 1] else 0
    out = np.zeros((4, nx * ny), np.uint16); k = lay < 4; out[lay[k], cc[k]] = np.round((zm[k] + 10) * 1000 / 1).astype(int).clip(1, 65535); return out
HALL = {}
def build(doors, say=print):
    PARTS.clear(); NAVB.clear(); PASS.clear(); DOOR.clear()
    u = np.linspace(0, .16, 40); w = apos(np.arange(0, AS[-1], .5), np.full(len(np.arange(0, AS[-1], .5)), -8.), .0)[:, :2][::-1]; pw = rpos(1 - u, np.zeros(40), np.full(40, -8.), WALL)[:, :2]; lift = A(LIFT); j1 = np.linalg.norm(pw - lift[0], axis=1).argmin(); i0 = np.linalg.norm(w - (lift[-1] + [4.8, 0]), axis=1).argmin(); HALL[0] = clean(np.vstack([rpos(np.linspace(.05, 0, 10), np.zeros(10), np.full(10, -8.), WALL)[:, :2], pw[1:j1 + 1], lift[:-2], w[i0:]]))
    ramp(); E, dk = decks(); DECK.update(dk); hall(doors)
    for q in ST: tray(q); treads(q); handrail(q)
    shows(); say('  둘레길', round(float(LENGTH), 1), 'm, 단', [(len(q['st']), round(q['rise'], 3), round(q['going'], 3)) for q in ST], '점', sum(len(p['V']) for p in PARTS)); return E

# ── 빛을 구워 bpy 물체로 만든다. 낮의 창빛과 등빛을 따로 구워 UVMap에 (창빛, 등빛)으로 적고, 웹은 시각에 맞춰 둘을 섞는다
INTO = dict(InNiche='InWall', InPlinth='InWall', InDoor='InSteel', InCove='InLight', InSpot='InLight')
LOOK = dict(InWall=(.82, .82, .81), InStair=(.84, .84, .83), InFloor=(.52, .52, .515), InWood=(.46, .30, .16), InSteel=(.50, .50, .50), InDark=(.05, .05, .052), InLight=(1., .96, .90), InPane=(.80, .88, .95), InGlass=(.25, .30, .32), InObj=(.62, .52, .44), InPrint=(.45, .50, .52))
def gates():                                                   # 로비와 1층의 유리문: 가운데 두 짝이 열려 있다
    for d in DOOR:
        c, n, z, w, h = (d[k] for k in ('c', 'n', 'z', 'w', 'h')); t = A([-n[1], n[0]]); q = lambda a, zz, o=-.45: np.r_[c + t * a + n * o, z + zz]; W = w / 2 - .22; op = 1.3
        for a in (-W, W, -op, op, -(W + op) / 2, (W + op) / 2): bar('InDark', [q(a, 0), q(a, h - .02)], .06, .12, np.r_[t, 0])
        for zz in (2.45, h - .06): bar('InDark', [q(-W, zz), q(W, zz)], .12, .07)
        for a, b, lo, hi, o in ((-W, -op, .02, 2.45, -.45), (op, W, .02, 2.45, -.45), (-W, W, 2.45, h - .05, -.45), (-op - 1.25, -op - .02, .02, 2.40, -.53), (op + .02, op + 1.25, .02, 2.40, -.53)): V = np.array([q(a, lo, o), q(b, lo, o), q(b, hi, o), q(a, hi, o)]); put('InGlass', V, [(0, 1, 2, 3)], None, 20)
def mesh(name, qs, bpy, bmesh):
    obs = []
    for q in qs:
        F = [tuple(int(i) for i in f) for f in q['F']]; me = bpy.data.meshes.new(name); me.from_pydata(q['V'].tolist(), [], F); lv = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', lv); uv = q['UV']; u = me.uv_layers.new(name='UVMap'); u = me.uv_layers.new(name='Extra')
        if uv is not None: u.data.foreach_set('uv', np.asarray(uv, float)[lv].ravel())
        me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); a = me.attributes.new('n0', 'FLOAT_VECTOR', 'POINT'); N = q['N'] if q['N'] is not None else np.zeros((len(q['V']), 3)); a.data.foreach_set('vector', np.asarray(N, float).ravel())
        if q['N'] is None: me.set_sharp_from_angle(angle=math.radians(q['smooth']))
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); obs.append(o)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; me = o.data; o.name = me.name = name; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.split_edges(bm, edges=[e for e in bm.edges if not e.smooth]); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(me); bm.free(); n = len(me.vertices)
    N = np.empty(n * 3); me.attributes['n0'].data.foreach_get('vector', N); N = N.reshape(-1, 3); M = np.empty(n * 3); me.vertices.foreach_get('normal', M); M = M.reshape(-1, 3); bad = np.linalg.norm(N, axis=1) < .1; flip = ((N * M).sum(1) < -.2) & ~bad; N[bad] = M[bad]; me.attributes.remove(me.attributes['n0']); me.normals_split_custom_set_from_vertices(N.tolist()); return o, int(flip.sum())
def unhide(me, val, hid):                                      # 테두리 뒤에 숨어 등빛을 전혀 못 받은 점은 가까운 밝은 점에서 차례로 채운다
    e = np.empty(len(me.edges) * 2, int); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); n = len(val); i, j = np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]]; val, hid = val.copy(), hid.copy()
    for _ in range(30):
        w = (~hid[j]).astype(float); c = np.bincount(i, w, n); ok = hid & (c > 0)
        if not ok.any(): break
        val[ok] = (np.bincount(i, val[j] * w, n) / np.maximum(c, 1))[ok]; hid &= ~ok
    return val
def smoothlight(me, val, V, times=3):                                   # 벽 속에 묻혀 까맣게 구워진 점을 옆의 값으로 채우고 잡티를 편다
    e = np.empty(len(me.edges) * 2, int); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); n = len(val); i, j = np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]]
    for k in range(8):
        m = np.zeros(n); np.maximum.at(m, i, val[j]); bad = val < .10 * m; w = (~bad[j]).astype(float); s = np.bincount(i, val[j] * w, n); c = np.bincount(i, w, n); ok = bad & (c > 0)
        if not ok.any(): break
        val = np.where(ok, np.maximum(val, .85 * s / np.maximum(c, 1)), val)
    w = 1 / (np.linalg.norm(V[i] - V[j], axis=1) + .05)
    for k in range(times): s = np.bincount(i, val[j] * w, n); c = np.bincount(i, w, n); val = np.where(c > 0, .5 * val + .5 * s / np.maximum(c, 1e-9), val)
    return val
def turn(bpy, say=print):                                      # 조각마다 앞뒤를 맞춘다: 면의 양쪽에 작은 삼각형을 띄워 등빛을 재고, 밝은 쪽(방 쪽)을 앞으로 삼는다. 창빛은 벽 뒤로도 새므로 거의 끈다
    sc = bpy.context.scene; tmp = []; glow_ = dict(InLight=5, InCove=3.4, InSpot=16, InPane=.02); r = np.random.default_rng(1); pv, pf, who = [], [], []
    def mat(e): m = bpy.data.materials.new('turn'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.8, .8, .8, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Emission Color'].default_value = (1, 1, 1, 1); b.inputs['Emission Strength'].default_value = e; return m
    grey = mat(0); lit = {k: mat(v) for k, v in glow_.items()}
    for i, q in enumerate(PARTS):
        if q['mat'] == 'InGlass': continue
        F = [tuple(int(v) for v in f) for f in q['F']]; me = bpy.data.meshes.new('turn'); me.from_pydata(q['V'].tolist(), [], F); me.materials.append(lit.get(q['mat'], grey)); o = bpy.data.objects.new('turn', me); sc.collection.objects.link(o); tmp.append(o); n = len(F); N, C, a = np.empty(n * 3), np.empty(n * 3), np.empty(n); me.polygons.foreach_get('normal', N); me.polygons.foreach_get('center', C); me.polygons.foreach_get('area', a); N, C = N.reshape(-1, 3), C.reshape(-1, 3)
        if q['mat'] == 'InFloor':
            if (N[:, 2] * a).sum() < 0: q['F'] = [f[::-1] for f in F]
            continue
        w = np.where(a > 1e-5)[0]
        if q['mat'] in glow_ or not len(w): continue
        for sg in (1, -1):
            for j in r.choice(w, min(40, len(w)), replace=False): n_ = N[j] * sg; u = np.cross(n_, [.3, .5, .8]); u /= np.linalg.norm(u) + 1e-9; v = np.cross(n_, u); c = C[j] + n_ * .006; h = len(pv); pv += [c + u * .002, c - u * .001 + v * .002, c - u * .001 - v * .002]; pf.append((h, h + 1, h + 2)); who.append((i, sg))
    me = bpy.data.meshes.new('probe'); me.from_pydata(np.array(pv).tolist(), [], pf); me.materials.append(grey); p = bpy.data.objects.new('probe', me); sc.collection.objects.link(p); tmp.append(p); a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = a; bpy.ops.object.select_all(action='DESELECT'); p.select_set(True); bpy.context.view_layer.objects.active = p; sc.cycles.samples = 24; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}); c = np.empty(len(pv) * 4); me.color_attributes['c'].data.foreach_get('color', c); c = c.reshape(-1, 12)[:, [0, 4, 8]].mean(1); who = np.array(who); k = 0
    for i in np.unique(who[:, 0]):
        m = who[:, 0] == i; f, b = c[m & (who[:, 1] == 1)].mean(), c[m & (who[:, 1] == -1)].mean(); q = PARTS[i]
        if b > f * 1.15 and not (q['mat'] == 'InStair' and b < .06): q['F'] = [tuple(f_)[::-1] for f_ in q['F']]; q['N'] = None if q['N'] is None else -np.asarray(q['N']); k += 1
    for o in tmp: bpy.data.objects.remove(o)
    say('  앞뒤를 바꾼 조각', k, '/', len(PARTS))
def make(coll, samples=256, say=print):
    import bpy, bmesh; gates(); sc = bpy.context.scene; by = {}; ob = {}; tmp = []
    sc.render.engine = 'CYCLES'; sc.render.bake.target = 'VERTEX_COLORS'; w = bpy.data.worlds.new('none'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0; sc.world = w; turn(bpy, say)
    for q in PARTS: by.setdefault(q['mat'], []).append(q)
    G = {}
    for k in by: ob[k], f = mesh(k, by[k], bpy, bmesh); say('  ', k, len(ob[k].data.vertices), len(ob[k].data.polygons), '뒤집힘', f)
    for d in DOOR: t = A([-d['n'][1], d['n'][0]]); c = d['c'] + d['n'] * .5; w, h, z = d['w'] / 2 + .6, d['h'], d['z']; me = bpy.data.meshes.new('sky'); me.from_pydata([tuple(np.r_[c + t * a, z + b]) for a, b in ((-w, 0), (w, 0), (w, h + .5), (-w, h + .5))], [], [(0, 1, 2, 3)]); o = bpy.data.objects.new('InSky', me); sc.collection.objects.link(o); ob['InSky'] = ob.get('InSky') or o; tmp.append(o)
    mats = {}
    for k in {**ob}:
        m = bpy.data.materials.new('bake'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c = LOOK.get(INTO.get(k, k), (.8, .8, .8)); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; mats[k] = b
        for o in (tmp if k == 'InSky' else [ob[k]]): o.data.materials.clear(); o.data.materials.append(m)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.max_bounces = 10; sc.cycles.diffuse_bounces = 10; sc.cycles.use_denoising = False; sc.render.bake.target = 'VERTEX_COLORS'; sc.render.bake.use_clear = True; w = bpy.data.worlds.new('none'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0; sc.world = w; res = {}
    try: p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; sc.cycles.device = 'GPU'
    except Exception: pass
    ob['InGlass'].hide_render = True; targets = [k for k in ob if k not in ('InLight', 'InCove', 'InSpot', 'InPane', 'InGlass', 'InSky')]
    for name, em in (('day', dict(InPane=3.0, InSky=3.6)), ('lamp', dict(InLight=5.2, InCove=3.4, InSpot=16.))):
        for k, b in mats.items(): b.inputs['Emission Strength'].default_value = em.get(k, 0); b.inputs['Emission Color'].default_value = (1, 1, 1, 1)
        for k in targets:
            me = ob[k].data; a = me.color_attributes.new(name, 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = a; bpy.ops.object.select_all(action='DESELECT'); ob[k].select_set(True); bpy.context.view_layer.objects.active = ob[k]; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}); n = len(me.vertices); v = np.empty(n * 4); me.color_attributes[name].data.foreach_get('color', v); V = np.empty(n * 3); me.vertices.foreach_get('co', V); res[k, name] = v.reshape(-1, 4)[:, 0]
        if name == 'lamp':
            for k in targets: me = ob[k].data; V = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', V); hid = res[k, 'lamp'] < .06 * np.median(res[k, 'lamp']); [res.update({(k, a): smoothlight(me, unhide(me, res[k, a], hid), V.reshape(-1, 3), 12 if k == 'InStair' else 4)}) for a in ('day', 'lamp')]
        say('  구움', name, {k: round(float(np.median(res[k, name])), 3) for k in targets})
    for o in tmp: bpy.data.objects.remove(o)
    ob['InGlass'].hide_render = False; ob.pop('InSky', None); done = {}      # 숨긴 물체는 usdz로 나가지 않는다
    for k, o in ob.items():
        me = o.data; [me.color_attributes.remove(me.color_attributes[a]) for a in ('day', 'lamp') if a in me.color_attributes]; n = len(me.vertices); d, l = res.get((k, 'day'), np.ones(n)), res.get((k, 'lamp'), np.ones(n)); c = np.clip(((d * .55 + l * .75) / 1.0) ** .8, .05, 1) if (k, 'day') in res else np.ones(n); a = me.color_attributes.new('Color', 'BYTE_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[c, c, c, np.ones(n)].ravel()); me.color_attributes.active_color = a; lv = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', lv); kind = dict(InCove=.5, InSpot=1., InPlinth=1.).get(k, 0.)
        me.uv_layers['UVMap'].data.foreach_set('uv', np.stack([d, l], 1)[lv].ravel() if k not in ('InCove', 'InSpot', 'InLight') else np.tile([kind, 0.], (len(lv), 1)).ravel()); done.setdefault(INTO.get(k, k), []).append(o)
    out = []
    for k, os_ in done.items():
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active = os_[0]
        if len(os_) > 1: bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active; o.name = o.data.name = k; sc.collection.objects.unlink(o); coll.objects.link(o); o.data.materials.clear()
        if k not in ('InFloor', 'InWood', 'InObj', 'InPrint'): o.data.uv_layers.remove(o.data.uv_layers['Extra'])
        out.append(o)
    return out
