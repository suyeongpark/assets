"""대포 해안의 땅. 표고, 해안선, 절벽 선은 data/jusangjeolli.npz(출처는 README)이고, 절벽 가장자리의 높이와 바위 대의 높이는 사진을 보고 정한 점(HIGH_Z, LOW_Z)이다.
좌표: x 동쪽, y 북쪽, z 해발 [m], 원점 북위 33.2375도 동경 126.4255도"""
import os
import numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); D = np.load(HERE+'/data/jusangjeolli.npz')
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x, float)-a)/(b-a), 0, 1))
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
def lines(n): p, c = D[n]/10., D[n+'_n']; return np.split(p, np.cumsum(c)[:-1])
def _bs(g, u, v):       # 3차 B-스플라인
    u, v = np.clip(u, 1, g.shape[1]-2.01), np.clip(v, 1, g.shape[0]-2.01); i, j = u.astype(int), v.astype(int); u, v = u-i, v-j
    W = lambda t: ((1-t)**3/6, (3*t**3-6*t*t+4)/6, (-3*t**3+3*t*t+3*t+1)/6, t**3/6); a, b = W(u), W(v); return sum(b[m]*sum(a[n]*g[j+m-1, np.minimum(i+n-1, g.shape[1]-1)] for n in range(4)) for m in range(4))
dem = lambda x, y: _bs(D['near'], (np.asarray(x, float)+6000)/30, (np.asarray(y, float)+3000)/30)/10.
demfar = lambda x, y: _bs(D['far'], (np.asarray(x, float)+39000)/250, (np.asarray(y, float)+30000)/250)/2.

# ── 해안선 고리와 거리장
def _rings():
    L = [l for l in lines('coast') if len(l) > 1]; out = []
    while L:
        p = L.pop(0); go = True
        while go:
            go = False
            for i, q in enumerate(L):
                if np.hypot(*(p[-1]-q[0])) < 2: p = np.vstack([p, q[1:]])
                elif np.hypot(*(q[-1]-p[0])) < 2: p = np.vstack([q, p[1:]])
                else: continue
                L.pop(i); go = True; break
        out.append(p)
    return out
RINGS = _rings()
def closed():           # 잘린 본섬 해안선은 북쪽 밖으로 닫는다
    for p in RINGS: yield p if np.hypot(*(p[0]-p[-1])) < 5 else np.vstack([p, [(p[-1][0], 60000), (p[0][0], 60000)]]) if np.ptp(p[:, 0]) > 3000 else p
def raster(polys, x0, y0, w, h, s, up=1):
    im = Image.new('L', (w, h), 0); d = ImageDraw.Draw(im)
    for p in polys:
        if len(p) > 2: d.polygon([((a-x0)/s, (b-y0)/s) for a, b in p], fill=1)
    return np.array(im) > 0
def segdist(x, y, ls, cut=1e9):       # 선분까지의 거리
    x, y = np.asarray(x, np.float32).ravel(), np.asarray(y, np.float32).ravel(); best = np.full(len(x), cut**2, np.float32); lo = [x.min()-cut, x.max()+cut, y.min()-cut, y.max()+cut]
    for p in ls:
        for (ax, ay), (bx, by) in zip(p[:-1], p[1:]):
            if max(ax, bx) < lo[0] or min(ax, bx) > lo[1] or max(ay, by) < lo[2] or min(ay, by) > lo[3]: continue
            dx, dy = bx-ax, by-ay; L = dx*dx+dy*dy+1e-9; t = np.clip(((x-ax)*dx+(y-ay)*dy)/L, 0, 1); best = np.minimum(best, (x-ax-t*dx)**2+(y-ay-t*dy)**2)
    return np.sqrt(best)
class Field:            # 격자에 담아 두고 이중 선형으로 읽는 값
    def __init__(s, x0, y0, h, a): s.x0, s.y0, s.h, s.a = x0, y0, h, a.astype(np.float32)
    def __call__(s, x, y):
        u, v = np.clip((np.asarray(x)-s.x0)/s.h, 0, s.a.shape[1]-1.001), np.clip((np.asarray(y)-s.y0)/s.h, 0, s.a.shape[0]-1.001); i, j = u.astype(int), v.astype(int); u, v = u-i, v-j; a = s.a
        return (a[j, i]*(1-u)+a[j, i+1]*u)*(1-v)+(a[j+1, i]*(1-u)+a[j+1, i+1]*u)*v
def signed(polys, x0, x1, y0, y1, h, cut):
    w, n = int(round((x1-x0)/h))+1, int(round((y1-y0)/h))+1; X, Y = np.meshgrid(x0+np.arange(w)*h, y0+np.arange(n)*h); m = raster(polys, x0, y0, w, n, h); d = segdist(X, Y, [np.vstack([p, p[:1]]) for p in polys], cut).reshape(X.shape); return Field(x0, y0, h, np.where(m, d, -d))
LAND = list(closed()); B0 = (-200, 200, -170, 110)          # 자세히 만드는 둘레
SD = signed(LAND, *B0, .5, 80); SDW = signed(LAND, -1000, 1200, -600, 1400, 4, 300)
def sdc(x, y): x, y = np.asarray(x, float), np.asarray(y, float); q = (x > B0[0]+1) & (x < B0[1]-1) & (y > B0[2]+1) & (y < B0[3]-1); return np.where(q, SD(x, y), SDW(x, y))

# ── 절벽 위의 땅(HIGH)과 그 아래 바위 대. 윤곽은 OpenStreetMap의 절벽 선과 해안선, 사진에서 보이는 벽의 방향을 맞춘 것
HIGH = np.array([(-172, 74), (-164, 58), (-160, 30), (-151, 14), (-141, -6), (-126, -20), (-108, -25), (-93, -23), (-83, -13), (-72, -5), (-62, -5), (-54.5, -13), (-52.5, -36), (-51, -57), (-46, -57.5), (-38, -51), (-32, -45), (-28, -37), (-23.5, -47), (-20, -61), (-17, -76), (-9, -83.5), (-1, -83), (5, -78), (13, -81), (20, -89), (28, -90), (38, -90), (47, -86), (55, -76), (60, -63), (66, -52), (80, -46), (113, -45), (132, -60), (140, -80), (145, -103), (143, -118), (134, -126), (124, -130), (114, -157), (114, -176), (300, -200), (300, 300), (-172, 300)], float)
SH = signed([HIGH], *B0, .5, 80)
HIGH_Z = np.array([(-172, 74, 8), (-160, 30, 11), (-145, 5, 13), (-120, -17, 14), (-100, -20, 14.5), (-80, -10, 15), (-62, -3, 16), (-50, -22, 17), (-49, -48, 16.4), (-38, -44, 16.4), (-27, -32, 17.2), (-19, -52, 16.4), (-18, -64, 16.6), (-8, -76, 18.0), (4, -72, 18.6), (16, -74, 17.4), (28, -80, 14), (38, -84, 12), (48, -78, 11.5), (58, -62, 12), (75, -47, 13), (100, -43, 12), (130, -57, 9.5), (142, -100, 7), (122, -135, 7), (116, -170, 7), (-60, 22, 21), (-100, 14, 20), (-138, 35, 19), (-30, 0, 21.5), (0, -36, 22), (20, -32, 22.6), (45, -22, 21.5), (60, -32, 19), (85, -22, 18), (112, -14, 17), (150, -25, 15), (165, -70, 12), (170, -130, 10), (0, 12, 24), (-60, 40, 24), (60, 10, 23)], float)
LOW_Z = np.array([(-61, -76, 2.9), (-57, -70, 3.0), (-52, -66, 3.3), (-56, -60, 4.0), (-50, -62, 4.4), (-45, -61, 4.2), (-40, -58, 3.2), (-35, -50, 3), (-54, -50, 5.2), (-52, -40, 4), (-55, -20, 4), (-66, -14, 3), (-76, -30, 3.4),
    (-145, -64, 2.8), (-132, -65, 2.9), (-118, -59, 3), (-104, -48, 3.1), (-88, -49, 3), (-130, -50, 5.6), (-135, -35, 8.6), (-110, -40, 6.4), (-115, -32, 9.5), (-95, -38, 5), (-92, -30, 8), (-150, -25, 5.6), (-160, -15, 3.4), (-150, -10, 9), (-80, -25, 5.6), (-160, 20, 6),
    (-28, -103, 2.1), (-20, -110, 1.9), (-2, -112, 2.1), (7, -104, 2.4), (-25, -85, 3.2), (-10, -101, 4.4), (-10, -92, 5.8), (-16, -84, 6.4), (3, -93, 4.4), (-2, -87, 6), (-22, -66, 3), (-24, -50, 4), (-28, -42, 3), (9, -84, 3.6),
    (34, -137, 4.6), (41, -134, 5.2), (38, -120, 5.8), (30, -112, 4.8), (50, -112, 4.6), (45, -105, 5.6), (36, -100, 5.4), (28, -96, 6), (56, -98, 4), (48, -94, 7.4), (61, -78, 4), (20, -92, 4)], float)
def idw(P, x, y, p=3.2):
    x, y = np.asarray(x, float), np.asarray(y, float); a = b = 0
    for px, py, z in P: w = 1/((x-px)**2+(y-py)**2+4)**(p/2); a = a+w*z; b = b+w
    return a/b
def _grid(f, b=B0, h=1.): X, Y = np.meshgrid(np.arange(b[0], b[1]+h, h), np.arange(b[2], b[3]+h, h)); return Field(b[0], b[2], h, f(X, Y))
_in = lambda x, y: ss(0, 25, x-B0[0]-8)*ss(0, 25, B0[1]-8-x)*ss(0, 25, y-B0[2]-4)*ss(0, 25, B0[3]-8-y)
def _far(x, y):         # 30m 표고는 절벽에서 뭉개지므로 물가를 해안선에 맞춰 세운다
    sd = SDW(x, y); h = np.maximum(dem(x, y), 1.2); rough = (ridge(x/9., y/9.)-.5)*2.6+(ridge(x/3.9+3, y/3.9)-.5)*1.3; H = np.maximum(h*ss(-6, 24, sd), np.minimum(h+4, 7.5)*ss(-1, 11, sd)); return np.where(sd > -1, H+rough*ss(34, 8, sd)*ss(-1, 4, sd), -1.5+.12*np.maximum(sd, -60))
HZ = _grid(lambda x, y: idw(HIGH_Z, x, y)*(1-ss(22, 60, SH(x, y)))+dem(x, y)*ss(22, 60, SH(x, y)))
LZ = _grid(lambda x, y: idw(LOW_Z, x, y, 3.6))
COLX = lambda x, y: ss(-166, -160, x)*ss(66, 58, x)*ss(24, 10, y)        # 기둥이 드러난 구간
def top(x, y):          # 절벽 위 땅의 높이 (잔 바위 요철 앞)
    return np.where(_in(x, y) > 0, HZ(x, y)*_in(x, y)+_far(x, y)*(1-_in(x, y)), _far(x, y))
def height(x, y):       # 풀밭과 바위 턱까지 포함한 윗면
    x, y = np.asarray(x, float), np.asarray(y, float); k = _in(x, y); sh = SH(x, y); sd = SD(x, y); c = COLX(x, y); band = ss(16, 3, sh)
    r = (ridge(x/6.1, y/6.1)-.45)*2.3+(ridge(x/2.4+5, y/2.4)-.5)*1.3+(fbm(x/14, y/14, o=2)-.5)*2.4
    H = HZ(x, y)+r*band*(.75+.25*c); slope = np.clip(sd/12., 0, 1)**.6*HZ(x, y)+(ridge(x/5.3+9, y/5.3)-.35)*3.2*ss(-.5, 3, sd)*ss(26, 9, sd)+(ridge(x/2.1, y/2.1+4)-.5)*1.2*ss(18, 8, sd); H = np.where(sd > 0, H*c+slope*(1-c), -2.5)
    H = np.where(H > 18.2, 18.2+(H-18.2)*ss(8, 17, np.hypot(x+1, (y+72)*1.1)), H)          # 전망대 자리는 고르다
    return np.where(k > 0, H*k+_far(x, y)*(1-k), _far(x, y))
