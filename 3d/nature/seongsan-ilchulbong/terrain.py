"""성산일출봉 지형. 표고와 해안선은 data/seongsan.npz(자료 출처는 README), 화구 능선·절벽·골은 사진을 보고 세운 값이다. 좌표: x 동쪽, y 북쪽, z 해발 [m]."""
import os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); D = np.load(HERE+'/data/seongsan.npz')
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))
smax = lambda a, b, k: np.maximum(a, b)+np.maximum(k-np.abs(a-b), 0)**2/(4*k)
smin = lambda a, b, k: -smax(-a, -b, k)
# ── 노이즈: 시드가 고정된 값 노이즈
_T = np.random.RandomState(11).rand(1 << 16).astype(np.float32)
def _h(i, j, k=0): return _T[((i*73856093) ^ (j*19349663) ^ (k*83492791)) & 65535]
def noise(x, y, z=None):
    x, y = np.asarray(x, np.float32), np.asarray(y, np.float32); i, j = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64); u, v = x-i, y-j; u, v = u*u*(3-2*u), v*v*(3-2*v)
    lay = lambda k: (_h(i, j, k)*(1-u)+_h(i+1, j, k)*u)*(1-v)+(_h(i, j+1, k)*(1-u)+_h(i+1, j+1, k)*u)*v
    if z is None: return lay(0)
    z = np.asarray(z, np.float32); k = np.floor(z).astype(np.int64); w = z-k; w = w*w*(3-2*w); return lay(k)*(1-w)+lay(k+1)*w
def fbm(x, y, z=None, o=4):
    s = n = 0; a = .5
    for q in range(o): s = s+a*noise(x+q*17.3, y+q*9.1, None if z is None else z+q*5.7); n += a; a *= .5; x, y = x*2.03, y*2.03; z = None if z is None else z*2.03
    return s/n
ridge = lambda *a: 1-np.abs(noise(*a)*2-1)
def lines(n):
    p, c = D[n]/10., D[n+'_n']; return np.split(p, np.cumsum(c)[:-1])
def dem(x, y):       # 30m 표고를 3차 B-스플라인으로 부드럽게 읽는다
    g = D['near']; u, v = np.clip((np.asarray(x, float)+9600)/30, 1, 457.99), np.clip((np.asarray(y, float)+8000)/30, 1, 557.99); i, j = u.astype(int), v.astype(int); u, v = u-i, v-j
    W = lambda t: ((1-t)**3/6, (3*t**3-6*t*t+4)/6, (-3*t**3+3*t*t+3*t+1)/6, t**3/6); a, b = W(u), W(v); return sum(b[m]*sum(a[n]*g[j+m-1, i+n-1] for n in range(4)) for m in range(4))/10.
# ── 화구 능선: 위치는 표고 자료의 능선, 높이는 표고 자료에 사진의 윤곽선을 맞춰 정했다 (x, y, 높이, 바깥 벽의 높이, 바깥 비탈의 기울기[도])
C0 = np.array([80., -30.])
CREST = np.array([
    (344, 30, 93, 5, 62), (316, 108, 102, 6, 60), (248, 172, 113, 8, 58), (165, 204, 123, 8, 46), (85, 220, 137, 10, 38), (15, 222, 158, 14, 34), (-55, 208, 181, 36, 32), (-120, 178, 170, 32, 34), (-160, 122, 158, 16, 40), (-190, 60, 156, 12, 42), (-196, -20, 156, 10, 42),
    (-176, -92, 151, 10, 44), (-134, -165, 143, 8, 44), (-72, -220, 129, 6, 44), (20, -254, 127, 5, 46), (110, -270, 130, 5, 50), (204, -250, 138, 8, 58), (272, -212, 132, 14, 66), (322, -155, 101, 6, 64), (346, -60, 95, 5, 62)], float)
_a = np.arctan2(CREST[:, 1]-C0[1], CREST[:, 0]-C0[0]) % (2*np.pi); _o = np.argsort(_a); _A, _K = _a[_o], np.c_[np.hypot(*(CREST[:, :2]-C0).T), CREST[:, 2:]][_o]
def _peri(col, n=2880):      # 각도에 대한 주기 3차 보간(캣멀롬) 표
    a = np.concatenate([_A[-2:]-2*np.pi, _A, _A[:2]+2*np.pi]); v = np.concatenate([_K[-2:, col], _K[:, col], _K[:2, col]]); t = np.arange(n)/n*2*np.pi; i = np.clip(np.searchsorted(a, t, 'right')-1, 1, len(a)-3); m = lambda k: (v[k+1]-v[k-1])/(a[k+1]-a[k-1]); h = a[i+1]-a[i]; u = (t-a[i])/h
    return (2*u**3-3*u**2+1)*v[i]+(u**3-2*u**2+u)*h*m(i)+(3*u**2-2*u**3)*v[i+1]+(u**3-u**2)*h*m(i+1)
NT = 2880; RIM_R, RIM_Z, RIM_W, RIM_S = (_peri(k) for k in range(4)); _t = np.arange(NT)/NT*2*np.pi
_arc = np.concatenate([[0], np.cumsum(np.hypot(np.diff(RIM_R*np.cos(_t)), np.diff(RIM_R*np.sin(_t))))]); ARC = _arc
# 능선의 들쭉날쭉한 바위벽: 넓은 덩이와 좁은 틈
_j = lambda s, sd: _T[((np.floor(s).astype(np.int64)*7919)+sd) & 65535]
RIM_J = (fbm(_arc/37., 3., o=3)-.5)*11+(ridge(_arc/12.+2*noise(_arc/40., 5.), 9.)-.5)*2.6+(fbm(_arc/4.3, 21., o=2)-.5)*3.2
RIM_R = RIM_R+(noise(_arc/22., 8.)-.5)*9+(noise(_arc/70., 21.)-.5)*16
RIM_J *= .55+.75*ss(105, 150, RIM_Z)
def at_rim(th, tab): u = (th % (2*np.pi))/(2*np.pi)*NT; i = u.astype(int) % NT; f = u-np.floor(u); return tab[i]*(1-f)+tab[(i+1) % NT]*f
# ── 물가: 지도의 해안선. 북쪽과 동쪽은 표고 자료에 맞춰 15~25m 바깥으로 옮겼다 (x, y, 절벽 밑동까지 거리, 절벽 기울기, 밑동 높이)
SHORE = np.array([
    (-800, 640, 40, 20, 4), (-560, 760, 40, 20, 4), (-488, 640, 14, 62, 3), (-410, 584, 10, 66, 3), (-330, 588, 8, 68, 3), (-303, 580, 6, 66, 3), (-300, 543, 6, 66, 3), (-255, 560, 5, 66, 3), (-224, 534, 5, 66, 3), (-233, 508, 5, 66, 3), (-222, 482, 6, 64, 3), (-258, 472, 14, 60, 3),
    (-262, 436, 27, 68, 5), (-250, 390, 32, 74, 6), (-232, 350, 34, 76, 7), (-200, 326, 36, 76, 8), (-160, 334, 30, 74, 9), (-115, 340, 26, 72, 9), (-75, 330, 20, 73, 8), (-35, 326, 16, 80, 8), (5, 324, 12, 81, 7), (60, 308, 10, 81, 6), (110, 305, 10, 82, 6), (155, 308, 12, 80, 9), (212, 290, 14, 78, 12),
    (272, 254, 14, 78, 12), (302, 208, 10, 82, 6), (318, 172, 8, 84, 5), (356, 140, 10, 82, 6), (376, 108, 9, 83, 5), (362, 60, 7, 84, 4), (372, 0, 7, 84, 4), (358, -55, 7, 84, 4), (374, -118, 8, 83, 5), (400, -152, 9, 74, 5), (440, -166, 6, 72, 4), (478, -174, 5, 70, 4), (497, -184, 5, 68, 4),
    (478, -222, 5, 70, 4), (456, -262, 5, 70, 4), (434, -250, 5, 72, 4), (424, -216, 6, 72, 4), (390, -200, 8, 80, 4), (338, -212, 8, 84, 4), (306, -236, 7, 85, 4), (288, -264, 7, 85, 4), (278, -300, 7, 85, 4), (222, -314, 6, 86, 3), (168, -332, 6, 86, 3), (128, -350, 6, 86, 3), (60, -350, 6, 86, 3), (0, -349, 6, 85, 3),
    (-52, -315, 7, 83, 4), (-95, -304, 8, 75, 4), (-112, -276, 9, 74, 4), (-182, -250, 9, 73, 4), (-240, -196, 10, 72, 5), (-272, -180, 10, 72, 5), (-302, -110, 12, 70, 6), (-318, -50, 13, 68, 6), (-350, -20, 14, 64, 6), (-376, 30, 14, 60, 5), (-455, 80, 15, 56, 4), (-497, 106, 15, 52, 4), (-532, 190, 16, 48, 3),
    (-606, 206, 18, 40, 3), (-622, 250, 18, 36, 3), (-700, 256, 20, 30, 3), (-800, 262, 25, 25, 3)], float)
ISLET = np.array([(552, -136), (562, -128), (582, -130), (597, -140), (586, -151), (560, -150)], float)
def shore_dist(x, y, P=SHORE, val=True):       # 물가까지의 부호 있는 거리(뭍이 +)와 그 자리의 절벽 값
    sh = x.shape; x, y = x.ravel(), y.ravel(); best = np.full(len(x), 1e18); par = np.zeros((len(x), P.shape[1]-2)); inside = np.zeros(len(x), bool); w = np.zeros(len(x))
    for a, b in zip(P, np.roll(P, -1, 0)):
        d = b[:2]-a[:2]; t = np.clip(((x-a[0])*d[0]+(y-a[1])*d[1])/(d@d), 0, 1); e = (x-a[0]-t*d[0])**2+(y-a[1]-t*d[1])**2; m = e < best; best[m] = e[m]
        if val: par[m] = a[2:]+t[m, None]*(b[2:]-a[2:])
        c = ((a[1] > y) != (b[1] > y)); inside ^= c & (x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1]+1e-12)+a[0])
    return (np.sqrt(best)*np.where(inside, 1, -1)).reshape(sh), par.reshape(sh+(-1,))
STACK = [(398, -180, 57, 24, 20, .3), (436, -212, 67, 36, 22, 1.15), (470, -188, 36, 22, 14, .2)]      # 새끼청산 쪽 돌출 바위: x, y, 높이, 반지름 둘, 방향
GULLY = [(-196, -42, -352, -8, 14, 34), (-186, 20, -300, 14, 9, 10), (-172, -100, -312, -92, 10, 13), (-128, -178, -205, -236, 11, 12), (-92, 214, -112, 306, 11, 13), (52, 226, 62, 312, 11, 14), (190, 196, 236, 286, 12, 14), (318, 100, 372, 122, 10, 12), (344, -20, 372, -26, 10, 10)]     # 사진에서 뚜렷한 큰 골: 위 끝, 아래 끝, 폭, 깊이
def _land(x, y):
    """높이 H와 재료 구분에 쓸 값들. 배열 x, y는 같은 모양."""
    x, y = np.asarray(x, float), np.asarray(y, float); dx, dy = x-C0[0], y-C0[1]; r, th = np.hypot(dx, dy), np.arctan2(dy, dx); Rc, Zc, W, Sl, J, s = (at_rim(th, t) for t in (RIM_R, RIM_Z, RIM_W, RIM_S, RIM_J, ARC)); dr = r-Rc
    z30 = dem(x, y); top = Zc+J*np.exp(-np.abs(dr)/7.)
    # 안쪽: 능선에서 가파르게 내려가다 표고 자료의 바닥과 만난다
    a = np.maximum(-dr, 0); fl = z30+(fbm(x/45, y/45)-.5)*5; fl = np.where(a < 60, np.minimum(fl, Zc-4-a*.10), fl); fl = fl*ss(0, 30, a)+(Zc-14)*(1-ss(0, 30, a)); hin = smax(fl, top-a*(.70+.24*noise(s/16., 2.))-3*ss(0, 4, a), 12)
    # 바깥쪽: 꼭대기의 바위벽, 그 아래 비탈, 다시 들판
    b = np.maximum(dr, 0); g = ridge(s/62., b/260.+3)**2; g2 = ridge(s/23., b/120.+9)
    hout = top-W*ss(-1, 7, b-2*noise(s/9., 5.))-np.tan(np.radians(Sl))*b-(g*9+g2*4)*ss(4, 45, b)
    gul = (g*15+g2*5)*ss(6, 45, b)*ss(300, 160, b)*ss(25, 60, z30); west = ss(-140, -260, x)*ss(-150, 0, y); f = z30+(fbm(x/60, y/60)-.5)*2.5-gul*(1-west)+3*(1-west)
    hout = smax(hout, f, 9)
    H = np.where(dr < 0, hin, hout); sd, p = shore_dist(x, y)
    for X, Y, Z, A, B, an in STACK:
        u, v = (x-X)*np.cos(an)+(y-Y)*np.sin(an), -(x-X)*np.sin(an)+(y-Y)*np.cos(an); q = np.hypot(u/A, v/B); H = np.maximum(H, Z*(1-.42*q**1.1)-60*np.maximum(q-1, 0)+(fbm(x/7, y/7)-.5)*14)
    for x0, y0, x1, y1, gw, gd in GULLY:
        L = np.hypot(x1-x0, y1-y0); t = ((x-x0)*(x1-x0)+(y-y0)*(y1-y0))/L; v = (-(x-x0)*(y1-y0)+(y-y0)*(x1-x0))/L+(noise(t/19., x0)-.5)*10; H = H-gd*np.exp(-np.abs(v/gw)**1.7*2)*ss(2, 40, t)*ss(L+30, L, t)
    # 파도가 깎은 절벽: 물가에서 밑동까지는 바위턱과 너덜, 그 위로 선다
    wob = (fbm(x/28., y/28., o=3)-.5)*12*ss(20, 60, z30); d = sd-p[..., 0]-wob*.8; foot = p[..., 2]; tal = foot+np.maximum(d, -12)*.62; cl = foot+np.tan(np.radians(p[..., 1]))*(d-2)
    cut = np.where(d < 0, foot*np.clip(sd/np.maximum(p[..., 0]+wob*.8, 1), 0, 1)**1.3, np.maximum(cl, np.minimum(tal, foot+9*noise(x/33, y/33)))); H = smin(H, cut, 3) if H.ndim else H
    H = np.where(sd < 0, np.maximum(sd*.16, -9), H); si, _ = shore_dist(x, y, ISLET, False); H = np.maximum(H, np.where(si > -6, np.minimum(si*2.6+.4, 13+(x-560)*.24+(fbm(x/6, y/6)-.5)*9), -99))
    return H, dict(dr=dr, s=s, sd=np.maximum(sd, si), z30=z30, Zc=Zc, west=west, g=g, th=th)

# ── 탐방로: 지도의 길. 오르는 길과 내려오는 길이 정상 전망대에서 만난다
DECK = (-161, 117, 153.)
PATHS = dict(up=[(-385, 412), (-355, 350), (-325, 295), (-312, 250), (-300, 200), (-286, 180), (-252, 166), (-240, 170), (-228, 163), (-200, 163), (-190, 155), (-180, 147), (-174, 134), (-168, 126)],
    down=[(-172, 112), (-184, 92), (-200, 62), (-206, 44), (-217, 58), (-235, 57), (-245, 66), (-268, 62), (-272, 80), (-298, 96), (-310, 140), (-332, 178), (-328, 215), (-316, 235), (-312, 250)],
    gate=[(-385, 412), (-450, 432), (-490, 442), (-545, 456)], cove=[(-385, 412), (-345, 448), (-318, 482), (-300, 486), (-291, 474), (-281, 462), (-272, 452)], view=[(-318, 482), (-325, 502), (-300, 512), (-272, 520)])
def _rs(p, st=1.5):
    p = np.array(p, float)
    for _ in range(2): p = np.vstack([p[:1], np.stack([.75*p[:-1]+.25*p[1:], .25*p[:-1]+.75*p[1:]], 1).reshape(-1, 2), p[-1:]])
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; k = d > np.r_[-1, d[:-1]]; p, d = p[k], d[k]; t = np.linspace(0, d[-1], int(d[-1]/st)+1); return np.c_[np.interp(t, d, p[:, 0]), np.interp(t, d, p[:, 1])]
WAY = {}
for _n, _p in PATHS.items():
    q = _rs(_p); z = _land(q[:, 0], q[:, 1])[0]; w = 12; z = np.convolve(np.pad(z, w, mode='edge'), np.hanning(2*w+1)/np.hanning(2*w+1).sum(), 'valid')
    if _n == 'up': z[-12:] = z[-12]+(DECK[2]-z[-12])*np.linspace(0, 1, 12)
    if _n == 'down': z[:12] = DECK[2]+(z[12]-DECK[2])*np.linspace(0, 1, 12)
    if _n == 'down': z[-9:] = z[-9]+(WAY['up'][np.argmin(np.hypot(*(WAY['up'][:, :2]-q[-1]).T)), 2]-z[-9])*np.linspace(0, 1, 9)
    if _n in ('gate', 'cove'): z[:9] = WAY['up'][0, 2]+(z[9]-WAY['up'][0, 2])*np.linspace(0, 1, 9)
    if _n == 'cove': z = np.minimum.accumulate(z); z[-1] = max(z[-1], 3.4)
    WAY[_n] = np.c_[q, z]
def land(x, y):
    H, I = _land(x, y); x, y = np.asarray(x, float), np.asarray(y, float); d2 = np.full(x.shape, 1e9); zp = np.zeros(x.shape); m = (x > -560) & (x < -150) & (y > 25) & (y < 540)
    if m.any():
        X, Y = x[m], y[m]; b = np.full(len(X), 1e9); zz = np.zeros(len(X))
        for w in WAY.values():
            for q in w[::1]: e = (X-q[0])**2+(Y-q[1])**2; k = e < b; b[k] = e[k]; zz[k] = q[2]
        d2[m] = b; zp[m] = zz
    d = np.sqrt(d2); H = np.where(d < 8, zp-.15+(H-zp+.15)*ss(2.2, 8, d), H); e = np.hypot(x-DECK[0], y-DECK[1]); H = np.where(e < 15, DECK[2]-.6+(H-DECK[2]+.6)*ss(8, 15, e), H); I['path'] = d; return H, I
