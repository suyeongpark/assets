"""울산바위 지형. 표고와 지도는 data/ulsanbawi.npz(자료 출처는 README), 바위의 능선 높이와 봉우리는 사진에서 잰 값이다. 좌표: x 동쪽, y 북쪽, z 해발 [m]."""
import os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); D = np.load(HERE+'/data/ulsanbawi.npz')
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))
smax = lambda a, b, k: np.maximum(a, b)+np.maximum(k-np.abs(a-b), 0)**2/(4*k)
# ── 노이즈: 시드가 고정된 값 노이즈
_T = np.random.RandomState(11).rand(1 << 16).astype(np.float32)
def h1(i, j, k=0): return _T[((np.asarray(i, np.int64)*73856093) ^ (np.asarray(j, np.int64)*19349663) ^ (np.asarray(k, np.int64)*83492791)) & 65535]
def noise(x, y, z=None):
    x, y = np.asarray(x, np.float32), np.asarray(y, np.float32); i, j = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64); u, v = x-i, y-j; u, v = u*u*(3-2*u), v*v*(3-2*v)
    lay = lambda k: (h1(i, j, k)*(1-u)+h1(i+1, j, k)*u)*(1-v)+(h1(i, j+1, k)*(1-u)+h1(i+1, j+1, k)*u)*v
    if z is None: return lay(0)
    z = np.asarray(z, np.float32); k = np.floor(z).astype(np.int64); w = z-k; w = w*w*(3-2*w); return lay(k)*(1-w)+lay(k+1)*w
def fbm(x, y, z=None, o=4):
    s = n = 0; a = .5
    for q in range(o): s = s+a*noise(x+q*17.3, y+q*9.1, None if z is None else z+q*5.7); n += a; a *= .5; x, y = x*2.03, y*2.03; z = None if z is None else z*2.03
    return s/n
ridge = lambda *a: 1-np.abs(noise(*a)*2-1)
def lines(n): p, c = D[n]/10., D[n+'_n']; return np.split(p, np.cumsum(c)[:-1])
def bil(G, x0, y0, s, x, y):
    u, v = np.clip((np.asarray(x, float)-x0)/s, 0, G.shape[1]-1.001), np.clip((np.asarray(y, float)-y0)/s, 0, G.shape[0]-1.001); i, j = u.astype(int), v.astype(int); u, v = u-i, v-j; return (G[j, i]*(1-u)+G[j, i+1]*u)*(1-v)+(G[j+1, i]*(1-u)+G[j+1, i+1]*u)*v
def spline(G, x0, y0, s, x, y):       # 성긴 표고를 3차 B-스플라인으로 부드럽게 읽는다
    u, v = np.clip((np.asarray(x, float)-x0)/s, 1, G.shape[1]-2.01), np.clip((np.asarray(y, float)-y0)/s, 1, G.shape[0]-2.01); i, j = u.astype(int), v.astype(int); u, v = u-i, v-j
    W = lambda t: ((1-t)**3/6, (3*t**3-6*t*t+4)/6, (-3*t**3+3*t*t+3*t+1)/6, t**3/6); a, b = W(u), W(v); return sum(b[m]*sum(a[n]*G[j+m-1, i+n-1] for n in range(4)) for m in range(4))
NEAR, FAR = D['near']/10., D['far']/2.
# ── 바위의 좌표: a는 능선을 따라 남동쪽으로, b는 북동쪽(미시령 쪽)으로
UA, UB = np.array([.8043, -.5942]), np.array([.5942, .8043]); ab = lambda x, y: (np.asarray(x)*UA[0]+np.asarray(y)*UA[1], np.asarray(x)*UB[0]+np.asarray(y)*UB[1]); xy = lambda a, b: (np.asarray(a)*UA[0]+np.asarray(b)*UB[0], np.asarray(a)*UA[1]+np.asarray(b)*UB[1])
def inside(P, x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); r = np.zeros(x.shape, bool)
    for (x0, y0), (x1, y1) in zip(P, np.roll(P, -1, 0)):
        c = (y0 > y) != (y1 > y); r ^= c & (x < (x1-x0)*(y-y0)/(y1-y0 if y1 != y0 else 1e-9)+x0)
    return r
def dist(P, x, y, closed=False):
    x, y = np.asarray(x, float), np.asarray(y, float); d = np.full(x.shape, 1e9)
    for p, q in zip(P, np.roll(P, -1, 0)) if closed else zip(P[:-1], P[1:]):
        e = q-p; L = max(e@e, 1e-9); t = np.clip(((x-p[0])*e[0]+(y-p[1])*e[1])/L, 0, 1); d = np.minimum(d, np.hypot(x-p[0]-t*e[0], y-p[1]-t*e[1]))
    return d
OUTLINE = max(lines('rock'), key=lambda g: np.ptp(g, 0).max() if abs(g.mean(0)).max() < 700 else 0)       # 지도의 바위 범위
# ── 바위를 걷어 낸 바탕 땅: 바위 둘레 35m 안쪽을 둘레의 높이로 부드럽게 메운다
BX, BY, BS = -1400., -1300., 10.; _x, _y = np.meshgrid(BX+BS*np.arange(281), BY+BS*np.arange(281)); BASE = spline(NEAR, -9000, -12000, 30, _x, _y); IN = inside(OUTLINE, _x, _y) | (dist(OUTLINE, _x, _y, True) < 35)
_z = BASE.copy(); _z[IN] = 640
for w in (8, 4, 2, 1):
    s = _z[::w, ::w].copy(); m = IN[::w, ::w]
    for _ in range(700): s[1:-1, 1:-1] = np.where(m[1:-1, 1:-1], (s[2:, 1:-1]+s[:-2, 1:-1]+s[1:-1, 2:]+s[1:-1, :-2])/4, s[1:-1, 1:-1])
    k = bil(s, 0, 0, w, *np.meshgrid(np.arange(281), np.arange(281))); _z[IN] = k[IN]
BASE = _z
def _ground(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); e = np.minimum(np.minimum(x-BX, BX+2800-x), np.minimum(y-BY, BY+2800-y)); w = ss(0, 60, e); z = spline(NEAR, -9000, -12000, 30, x, y); r = np.where(w > 0, z*(1-w)+bil(BASE, BX, BY, BS, x, y)*w, z)
    sl = np.hypot(spline(NEAR, -9000, -12000, 30, x+30, y)-z, spline(NEAR, -9000, -12000, 30, x, y+30)-z)/30; return r+(fbm(x/46, y/46, o=3)-.5)*9*ss(.08, .5, sl)
# 절터와 불상, 흔들바위 앞은 땅을 고른 자리: 가운데, 평평한 반지름, 높이
PADS = [(float(p[:, 0].mean()), float(p[:, 1].mean()), float(np.ptp(p, 0).max())*.5+2) for p, k in zip(lines('foot'), D['foot_kind']) if k == 1 and p[:, 1].mean() < -1000]+[(1444., -2457., 11.), (402., -753., 7.), (412., -737., 5.)]; PADS = [(x, y, r, float(_ground(np.array([x]), np.array([y]))[0])) for x, y, r in PADS]
def ground(x, y):
    z = _ground(x, y); x, y = np.asarray(x, float), np.asarray(y, float); s = w = 0.
    for px, py, r, pz in PADS: k = ss(r+13, r, np.hypot(x-px, y-py)); s, w = s+k*k*pz, w+k*k; m = k if px == PADS[0][0] and py == PADS[0][1] else np.maximum(m, k)
    return z*(1-m)+m*s/np.maximum(w, 1e-9)
# ── 능선: a, 능선의 b, 높이, 남쪽 벽 폭, 북쪽 벽 폭. 높이는 북동쪽 사진(Commons 'Ulsanbawi3')의 하늘선을 표고와 맞춘 카메라로 되짚은 값,
#    가장 높은 봉우리는 공개 수치 873m, 동쪽 정상 전망대는 사진 속 먼 산의 하늘선으로 확인한 약 785m
CREST = np.array([(-1005, 165, 652, 30, 34), (-960, 150, 700, 34, 46), (-925, 132, 752, 40, 62), (-905, 122, 786, 50, 80), (-880, 112, 820, 62, 104), (-850, 104, 845, 70, 120), (-820, 98, 849, 78, 145), (-790, 92, 851, 80, 158), (-760, 84, 862, 76, 165), (-738, 76, 862, 72, 170), (-712, 66, 873, 66, 180), (-690, 58, 873, 60, 186), (-668, 50, 873, 56, 190), (-648, 40, 842, 58, 195), (-628, 28, 849, 64, 195), (-606, 14, 871, 72, 192), (-584, 0, 873, 78, 192), (-560, -10, 873, 84, 188), (-532, -12, 866, 92, 186), (-505, -16, 830, 98, 182), (-480, -20, 844, 102, 178), (-455, -20, 834, 106, 176), (-430, -22, 842, 108, 172), (-405, -24, 829, 100, 164), (-380, -26, 857, 90, 158), (-358, -28, 869, 80, 146), (-335, -30, 852, 78, 136), (-312, -32, 832, 78, 140), (-290, -32, 839, 76, 136), (-268, -32, 846, 78, 124), (-245, -32, 815, 84, 112), (-222, -30, 808, 86, 112), (-200, -30, 794, 86, 118), (-180, -30, 796, 84, 124), (-160, -28, 795, 82, 122), (-144, -26, 806, 86, 112), (-128, -24, 788, 90, 96), (-112, -22, 773, 96, 80), (-90, -20, 802, 102, 70), (-66, -18, 823, 110, 66), (-44, -16, 822, 118, 62), (-20, -14, 802, 122, 64), (0, -14, 795, 122, 72), (20, -16, 799, 118, 90), (42, -18, 807, 106, 108), (60, -20, 799, 88, 122), (82, -24, 777, 66, 132), (104, -26, 783, 54, 134), (126, -28, 780, 50, 128), (146, -30, 775, 50, 122), (166, -30, 787, 52, 116), (184, -28, 768, 56, 112), (206, -26, 767, 66, 108), (228, -24, 770, 84, 104), (246, -20, 761, 96, 100), (262, -14, 749, 100, 92), (278, -6, 749, 104, 84), (296, 2, 737, 108, 76), (314, 8, 758, 114, 68), (334, 12, 754, 122, 62), (354, 14, 763, 128, 58), (374, 16, 764, 132, 56), (396, 18, 776, 136, 54), (418, 18, 799, 138, 54), (440, 18, 796, 138, 58), (464, 18, 782, 138, 66), (488, 20, 773, 140, 76), (512, 22, 731, 140, 88), (540, 22, 743, 136, 96), (566, 22, 740, 130, 106), (592, 20, 736, 120, 116), (620, 16, 708, 104, 122), (650, 10, 686, 84, 126), (680, 6, 660, 72, 130), (710, 10, 640, 72, 128), (740, 20, 622, 72, 112), (770, 40, 606, 74, 90), (800, 52, 588, 66, 76), (830, 52, 566, 50, 68), (860, 48, 548, 34, 54), (890, 50, 532, 24, 40), (930, 54, 518, 16, 28), (970, 60, 500, 10, 20)], float)
_a = np.arange(-1040, 1000, 2.); _k = np.ones(7)/7; _C = [np.convolve(np.pad(np.interp(_a, CREST[:, 0], CREST[:, i]), 3, 'edge'), _k if i == 2 else np.ones(7)/7, 'valid') for i in range(1, 5)]
crest = lambda a: [np.interp(a, _a, c) for c in _C]
def lean(a, b): return np.tanh((b-crest(a)[0])/30)
def envelope(a, b):
    """잔갈래를 빼고 본 바위의 겉모양. 높이와 벽 안의 자리(0 능선, 1 벽 밑), 바탕 땅의 높이"""
    bc, H, S, N = crest(a); x, y = xy(a, b); B = ground(x, y); n = b > bc; w = np.where(n, N, S); t0 = np.abs(b-bc)/w
    q = (ridge(a/88.+np.where(n, 3.1, 9.7), b/900.)-.5)*.85+(ridge(a/41.+np.where(n, 7.3, 1.9), b/160.)-.5)*.62; q = np.maximum(q, -.24); t = t0*(1+q*ss(.06, .5, t0)); g = np.where(n, np.maximum(1-np.maximum(t, 1e-6)**1.28, 0)**.80, np.maximum(1-np.maximum(t, 1e-6)**1.5, 0)**.72)      # 큰 버팀벽과 그 사이의 골
    led = ss(.36, .50, noise(a/64.+5, b/50.+np.where(n, 0, 40)))*ss(.10, .3, t)*ss(1.05, .7, t)*np.where(n, 1, .35); g = g-.17*led; return B+(H-B)*g-6*ss(.9, 1.25, t), t, B
# ── 탐방로: 신흥사에서 계조암을 지나 정상까지. 바위 위의 구간은 철계단
_way = np.array([(325.2, -737.5), (328.2, -710.3), (325.4, -694.4), (307.3, -680.3), (276.5, -647.2), (261.4, -616.9), (250.1, -588.4), (216.7, -512.9), (213.2, -489.1), (217.1, -471.0), (233.3, -449.2), (232.6, -438.0), (243.7, -428.2), (252.4, -421.6), (249.7, -410.7), (264.0, -390.3), (262.0, -364.8), (240.6, -339.3), (211.1, -323.6), (181.7, -304.9), (167.6, -279.4), (164.0, -270.8), (199.8, -259.3), (213.8, -260.2), (225.5, -247.9), (249.5, -241.5), (271.6, -248.1), (302.5, -244.9), (343.3, -259.7), (349.7, -263.1), (363.8, -268.7), (372, -260.)])
def resample(p, s): L = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; t = np.linspace(0, L[-1], max(2, int(round(L[-1]/s))+1)); return np.stack([np.interp(t, L, p[:, i]) for i in range(p.shape[1])], 1)
TOPZ = 785.; TOP = np.array([372., -260.])
def _climb():
    p = resample(_way, 1.); L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; g = ground(*p.T); a, b = ab(*p.T); E = np.maximum(envelope(a, b)[0], g); k = np.argmin(np.hypot(p[:, 0]-181.7, p[:, 1]+304.9)); z = g.copy()          # 여기부터 바위 위
    up = np.interp(L[k:], [L[k], L[-1]-9, L[-1]], [g[k], TOPZ, TOPZ]); e = np.convolve(np.pad(E[k:], 20, 'edge'), np.ones(41)/41, 'valid'); z[k:] = up*.62+np.clip(e, up-16, up+16)*.38; z = np.maximum.accumulate(np.convolve(np.pad(z, 6, 'edge'), np.ones(13)/13, 'valid')); z[-9:] = TOPZ; return np.c_[p, np.minimum(z, TOPZ)], k
CLIMB, KROCK = _climb()
STONE = np.array([402., -753.])          # 흔들바위 (OpenStreetMap)
