"""백록담 지형. 표고, 능선 길, 암벽의 범위, 호수 윤곽은 data/baengnokdam.npz(출처는 README)이고, 30m 자료에서 뭉개진 능선·절벽·골·호수 바닥은 사진을 보고 세운 값이다. 좌표: x 동쪽, y 북쪽, z 해발 [m]."""
import heapq, os
import numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); D = np.load(HERE+'/data/baengnokdam.npz')
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))
smax = lambda a, b, k: np.maximum(a, b)+np.maximum(k-np.abs(a-b), 0)**2/(4*k)
smin = lambda a, b, k: -smax(-a, -b, k)
# ── 노이즈: 시드가 고정된 값 노이즈
_T = np.random.RandomState(23).rand(1 << 16).astype(np.float32)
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
def bsp(g, x0, y0, h, x, y):       # 격자를 3차 B-스플라인으로 부드럽게 읽는다. g[y][x]
    u, v = np.clip((np.asarray(x, float)-x0)/h, 1, g.shape[1]-2.01), np.clip((np.asarray(y, float)-y0)/h, 1, g.shape[0]-2.01); i, j = u.astype(int), v.astype(int); u, v = u-i, v-j
    W = lambda t: ((1-t)**3/6, (3*t**3-6*t*t+4)/6, (-3*t**3+3*t*t+3*t+1)/6, t**3/6); a, b = W(u), W(v); return sum(b[m]*sum(a[n]*g[j+m-1, i+n-1] for n in range(4)) for m in range(4))
def bil(g, x0, y0, h, x, y):
    u, v = np.clip((np.asarray(x, float)-x0)/h, 0, g.shape[1]-1.001), np.clip((np.asarray(y, float)-y0)/h, 0, g.shape[0]-1.001); i, j = u.astype(int), v.astype(int); u, v = u-i, v-j; return (g[j, i]*(1-u)+g[j, i+1]*u)*(1-v)+(g[j+1, i]*(1-u)+g[j+1, i+1]*u)*v
NEAR = D['near']/10.; dem = lambda x, y: bsp(NEAR, -3600, -3600, 30, x, y)
def jfa(mask, h):       # 마스크까지의 거리 [m]
    ny, nx = mask.shape; Yy, Xx = np.mgrid[0:ny, 0:nx].astype(np.int32); iy, ix = np.where(mask, Yy, -9999), np.where(mask, Xx, -9999); best = (iy-Yy)**2.+(ix-Xx)**2.; st = 1 << int(np.ceil(np.log2(max(nx, ny))))-1
    while st >= 1:
        for a in (-st, 0, st):
            for b in (-st, 0, st):
                if a == b == 0: continue
                y0, y1, x0, x1 = max(0, a), ny+min(0, a), max(0, b), nx+min(0, b)
                if y1 <= y0 or x1 <= x0: continue
                s = (slice(y0-a, y1-a), slice(x0-b, x1-b)); t = (slice(y0, y1), slice(x0, x1)); d = (iy[s]-Yy[t])**2.+(ix[s]-Xx[t])**2.; m = d < best[t]; best[t] = np.where(m, d, best[t]); iy[t] = np.where(m, iy[s], iy[t]); ix[t] = np.where(m, ix[s], ix[t])
        st //= 2
    return np.sqrt(best)*h
def sdf(polys, x0, y0, nx, ny, h):  # 고리 안쪽이 +
    im = Image.new('L', (nx, ny), 0); d = ImageDraw.Draw(im)
    for p in polys: d.polygon([((a-x0)/h, (b-y0)/h) for a, b in p], fill=1)
    m = np.array(im) > 0; return np.where(m, jfa(~m, h), -jfa(m, h))

# ── 능선: 자리는 지도의 능선 길과 동쪽 데크 계단, 높이는 표고 자료의 능선에 뭉개진 만큼(add)을 더했다. 서쪽 꼭대기가 1,947m
C0 = np.array([-70., -75.]); NT = 2880; TH = np.arange(NT)/NT*2*np.pi
_loop = np.vstack([lines('rim')[0], lines('trail')[1]]); _a = np.arctan2(_loop[:, 1]-C0[1], _loop[:, 0]-C0[0]) % (2*np.pi); _r = np.hypot(*(_loop-C0).T); _o = np.argsort(_a)
def _circ(v, w): k = np.hanning(2*w+1); k /= k.sum(); return np.convolve(np.r_[v[-w:], v, v[:w]], k, 'valid')
RIM_R = _circ(np.interp(TH, _a[_o], _r[_o], period=2*np.pi), 34)
_K = np.array([(0, 8), (30, 7), (60, 4), (90, 3), (120, 4), (150, 9), (172, 22), (182, 25), (200, 21), (225, 17), (250, 14), (270, 12), (300, 8), (330, 7)], float)      # 방위[도], 더할 높이
ADD = np.interp(np.degrees(TH), _K[:, 0], _K[:, 1], period=360)
_z = np.max([dem(C0[0]+(RIM_R+q)*np.cos(TH), C0[1]+(RIM_R+q)*np.sin(TH)) for q in range(-26, 27, 4)], 0); RIM_Z = _circ(_z+ADD, 26); RIM_Z += (1947-RIM_Z.max())*np.exp(-((TH-TH[RIM_Z.argmax()])/.5)**2)
ARC = np.r_[0, np.cumsum(np.hypot(np.diff(RIM_R*np.cos(TH)), np.diff(RIM_R*np.sin(TH))))]
RIM_J = (fbm(ARC/41., 3., o=3)-.5)*7+(ridge(ARC/13.+2*noise(ARC/40., 5.), 9.)-.5)*2.2+(fbm(ARC/4.3, 21., o=2)-.5)*1.8       # 들쭉날쭉한 바위 능선
RIM_J *= .35+.65*np.clip(ss(2.0, 2.8, TH)-ss(4.9, 5.5, TH), 0, 1); RIM_R = RIM_R+(noise(ARC/24., 8.)-.5)*8
def at_rim(th, tab): u = (th % (2*np.pi))/(2*np.pi)*NT; i = u.astype(int) % NT; f = u-np.floor(u); return tab[i]*(1-f)+tab[(i+1) % NT]*f
# ── 암벽: 지도의 bare_rock 범위. 방위마다 바깥 끝의 높이를 절벽 밑동으로 삼는다
CX0, CY0, CH = -640, -640, 2.; CLIFF = sdf(lines('cliff'), CX0, CY0, 460, 490, CH); cliff_d = lambda x, y: bil(CLIFF, CX0, CY0, CH, x, y)
_q = np.arange(0, 380, 4.); _in = np.array([cliff_d(C0[0]+(RIM_R+q)*np.cos(TH), C0[1]+(RIM_R+q)*np.sin(TH)) > 0 for q in _q]); _ou = np.where(_in.any(0), _q[len(_q)-1-_in[::-1].argmax(0)], 0); CL_R = _circ(_ou.astype(float), 60); CL_Z = _circ(dem(C0[0]+(RIM_R+np.maximum(CL_R, 25))*np.cos(TH), C0[1]+(RIM_R+np.maximum(CL_R, 25))*np.sin(TH)), 50); CL_W = _circ(ss(25, 70, CL_R), 90)
# ── 호수: 지도의 윤곽이 평소의 물가(해발 1,839m). 바닥은 큰 웅덩이와 남쪽 꼬리의 작은 웅덩이로 나뉜다
LEVEL = dict(low=1837.95, mid=1839., high=1841.25); LX0, LY0 = -260, -260; LAKE = sdf(lines('lake'), LX0, LY0, 520, 520, 1.); lake_d = lambda x, y: bil(LAKE, LX0, LY0, 1., x, y)
# ── 바깥 비탈의 골: 빗물이 모이는 길을 따라 파낸다(우선순위 채우기로 물길을 찾고, 모인 넓이만큼 깊게)
MX0, MS, MN = -2790., 6., 931
def _erode():
    g = MX0+MS*np.arange(MN); X, Y = np.meshgrid(g, g); Z = dem(X, Y); gy, gx = np.gradient(Z, MS); sl = np.hypot(gx, gy); wx, wy = X+60*(noise(X/190, Y/190)-.5), Y+60*(noise(X/190+9, Y/190)-.5)
    Z = Z+((fbm(wx/110, wy/110, o=5)-.5)*22+(ridge(wx/70, wy/70)-.5)*4)*np.clip(sl*1.15, .10, 1.); n = MN; F = (Z+(np.random.RandomState(3).rand(n, n)*1.5+(fbm(X/26, Y/26, o=3)-.5)*9)*MS*np.clip(sl, .08, .8)).ravel(); done = np.zeros(n*n, bool); par = np.full(n*n, -1, np.int64); lev = F.copy(); h = []; edge = np.zeros((n, n), bool); edge[[0, -1]] = edge[:, [0, -1]] = True
    for i in np.flatnonzero(edge): done[i] = True; h.append((F[i], int(i)))
    heapq.heapify(h); order = []; fl = F.tolist(); dn = bytearray(done.tobytes()); pr = [-1]*(n*n); nb = (-1, 1, -n, n, -n-1, -n+1, n-1, n+1)
    while h:
        z, i = heapq.heappop(h); order.append(i)
        for d in nb:
            j = i+d
            if 0 <= j < n*n and not dn[j]: dn[j] = 1; pr[j] = i; heapq.heappush(h, (fl[j] if fl[j] > z else z, j))
    A = [1.]*(n*n)
    for i in reversed(order):
        if pr[i] >= 0: A[pr[i]] += A[i]
    A = np.array(A).reshape(n, n); dep = np.minimum(.95*np.maximum(A-30, 0)**.32, 13)*ss(.05, .34, sl); Z = Z-dep
    for _ in range(5):          # 골짜기의 양옆을 비탈로 눕힌다
        m = Z.copy()
        for a, b, w in ((0, 1, 1), (0, -1, 1), (1, 0, 1), (-1, 0, 1), (1, 1, 1.41), (-1, 1, 1.41), (1, -1, 1.41), (-1, -1, 1.41)): m = np.minimum(m, np.roll(Z, (a, b), (0, 1))+w*MS*(.62+.9*sl))
        Z = m
    return Z, A
MID, FLOW = _erode()
def _land(x, y):
    """높이 H와 재료 구분에 쓸 값들. 배열 x, y는 같은 모양."""
    x, y = np.asarray(x, float), np.asarray(y, float); dx, dy = x-C0[0], y-C0[1]; r, th = np.hypot(dx, dy), np.arctan2(dy, dx); Rc, Zc, J, s, Zb, Wb = (at_rim(th, t) for t in (RIM_R, RIM_Z, RIM_J, ARC, CL_Z, CL_W)); dr = r-Rc; z30 = dem(x, y); far = np.maximum(np.abs(x), np.abs(y)) < 2760
    a, b = np.maximum(-dr, 0), np.maximum(dr, 0); mid = np.where(far, bsp(MID, MX0, MX0, MS, x, y), z30); k = ss(6, 70, b); base = z30*(1-k)+mid*k
    top = Zc+J*np.exp(-np.abs(dr)/8.); west = Wb          # 능선을 다시 세운다: 안팎으로 기울어 내려가 표고 자료와 만난다
    H = np.where(dr < 0, smax(base, top-a*(.74+.22*noise(s/21., 2.)), 5), smax(base, top-b*(.55+.35*west+.2*noise(s/17., 4.)), 5))
    # 안쪽 벽의 빗물 골과 바닥의 잔 굴곡
    wall = ss(3, 26, a)*ss(1843, 1856, z30); wall = wall*(.16+.84*ss(.95, 1.35, th % (2*np.pi))*ss(4.1, 3.6, th % (2*np.pi))); wv = s+26*(noise(x/52, y/52)-.5)+11*(noise(x/19, y/19)-.5); rill = ridge(wv/36., 3.)**7*ss(.25, .55, noise(wv/70., a/60.+3)); rill2 = ridge(wv/13.5, 7.)**6*ss(.35, .6, noise(wv/33., a/40.+8)); H = H-wall*(3.6*rill+1.2*rill2)+(fbm(x/21, y/21)-.5)*np.where(dr < 0, 1.5, .8)+(fbm(x/5.5, y/5.5, o=3)-.5)*.5
    # 절벽: 비탈을 아래쪽 너덜, 가운데 벽, 위쪽 턱으로 나눈다
    zt = Zc-3; t = np.clip((H-Zb)/np.maximum(zt-Zb, 20), 0, 1); f = .34*t+.66*ss(.20+.10*noise(s/47., 6.), .86+.08*noise(s/39., 1.), t); H = np.where(dr > 2, H+(Zb+(zt-Zb)*f-H)*Wb*ss(2, 14, b)*(t > 0)*(t < 1), H)
    # 호수
    d = lake_d(x, y); q = np.maximum(-d, 0); shore = 1839+.078*np.minimum(q, 27)+.17*np.maximum(q-27, 0)+(fbm(x/9, y/9, o=3)-.5)*.5*ss(0, 8, q); deep = np.minimum(.075*np.maximum(d, 0), 1.80); hump = 1.15*np.exp(-(((x-17)*.75+(y+14)*.66)/9.)**2)*ss(0, 6, d); bed = 1839-deep+hump+(fbm(x/7, y/7, o=3)-.5)*.35; near = ss(74, 30, q)*ss(-6, -26, dr); H = np.where((dr < -12) & (d <= 0), smax(H, 1839+np.minimum(.078*q, 2.9), 1.2), H); H = np.where(d > 0, bed, H*(1-near)+smin(np.maximum(H, shore-.4), shore+1.2*ss(8, 40, q)*(H > shore), 1.)*near)
    return H, dict(dr=dr, s=s, th=th, Zc=Zc, z30=z30, cl=cliff_d(x, y)*(np.abs(x+180) < 455)*(np.abs(y+150) < 480)-99*((np.abs(x+180) >= 455) | (np.abs(y+150) >= 480)), cw=Wb, lake=d, rill=rill*wall, rill2=rill2*wall)

# ── 탐방로: 지도의 길. 데크와 계단은 땅에 맞춰 고르게 놓는다
def _rs(p, st=1.5):
    p = np.array(p, float); p = np.vstack([p[:1], np.stack([.75*p[:-1]+.25*p[1:], .25*p[:-1]+.75*p[1:]], 1).reshape(-1, 2), p[-1:]]); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; k = d > np.r_[-1, d[:-1]]; p, d = p[k], d[k]; t = np.linspace(0, d[-1], int(d[-1]/st)+1); return np.c_[np.interp(t, d, p[:, 0]), np.interp(t, d, p[:, 1])]
WAY = {}; TOP = (212., -118.)       # 동릉 정상 (지도의 자리)
for _n, _p in zip(('east', 'rim', 'north', 'south', 'west', 'yeong', 'top'), lines('trail')):
    if _n == 'top': continue
    q = _rs(_p); q = q[(np.abs(q) < 2650).all(1)]; z = _land(q[:, 0], q[:, 1])[0]; w = 6; z = np.convolve(np.pad(z, w, mode='edge'), np.hanning(2*w+1)/np.hanning(2*w+1).sum(), 'valid'); WAY[_n] = np.c_[q, z]
_e = WAY['east']; _e = _e if np.hypot(*(_e[-1, :2]-TOP)) < np.hypot(*(_e[0, :2]-TOP)) else _e[::-1]; WAY['east'] = _e; _r_ = WAY['rim']; WAY['rim'] = _r_ = _r_ if np.hypot(*(_r_[0, :2]-TOP)) < np.hypot(*(_r_[-1, :2]-TOP)) else _r_[::-1]
DECK = (float(_r_[0, 0]), float(_r_[0, 1]), float(_land(*np.array(_r_[0, :2])[:, None])[0][0])+.5)
_r_[:9, 2] = DECK[2]+(_r_[9, 2]-DECK[2])*np.linspace(0, 1, 9); _e[-9:, 2] = _e[-9, 2]+(DECK[2]-_e[-9, 2])*np.linspace(0, 1, 9)
WP = np.vstack(list(WAY.values())); WN = np.concatenate([np.full(len(w), i) for i, w in enumerate(WAY.values())]); _PG = np.full((2720, 2720), -1, np.int32); _pd = np.full(_PG.shape, 1e9, np.float32); _o9 = np.arange(-5, 6)
for _i, (px, py, _) in enumerate(WP):       # 2m 칸마다 가장 가까운 길의 점
    cx, cy = int((px+2720)/2), int((py+2720)/2); jj, ii = np.clip(cy+_o9, 0, 2719)[:, None], np.clip(cx+_o9, 0, 2719)[None]; dd = (ii*2-2719-px)**2+(jj*2-2719-py)**2; m = dd < _pd[jj, ii]; jj, ii = np.broadcast_arrays(jj, ii); _pd[jj[m], ii[m]] = dd[m]; _PG[jj[m], ii[m]] = _i
def path(x, y):       # 길까지의 거리와 그 자리의 길 높이
    x, y = np.asarray(x, float), np.asarray(y, float); i = _PG[np.clip(((y+2720)/2).astype(int), 0, 2719), np.clip(((x+2720)/2).astype(int), 0, 2719)]; d = np.full(x.shape, 99.); z = np.zeros(x.shape); ok = i >= 0
    if ok.any():
        k, X, Y = i[ok], x[ok], y[ok]; b, zz = np.full(len(k), 1e9), np.zeros(len(k))
        for a, c in ((-1, 0), (0, 1)): A, B = WP[np.maximum(k+a, 0)], WP[np.minimum(k+c, len(WP)-1)]; e = B-A; L = np.maximum(e[:, 0]**2+e[:, 1]**2, 1e-9); same = WN[np.maximum(k+a, 0)] == WN[np.minimum(k+c, len(WP)-1)]; t = np.clip(((X-A[:, 0])*e[:, 0]+(Y-A[:, 1])*e[:, 1])/L, 0, 1); q = np.hypot(X-A[:, 0]-t*e[:, 0], Y-A[:, 1]-t*e[:, 1]); q = np.where(same, q, 1e9); m = q < b; b[m] = q[m]; zz[m] = (A[:, 2]+t*e[:, 2])[m]
        d[ok] = b; z[ok] = zz
    return d, z
def land(x, y):
    H, I = _land(x, y); d, z = path(x, y); H = np.where(d < 7, z-.35+(H-z+.35)*ss(1.9, 7, d), H); e = np.hypot(np.asarray(x, float)-DECK[0], np.asarray(y, float)-DECK[1]); H = np.where(e < 17, DECK[2]-.8+(H-DECK[2]+.8)*ss(9, 17, e), H); I['path'] = d; I['deck'] = e; return H, I
