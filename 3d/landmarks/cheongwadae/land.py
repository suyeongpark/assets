"""땅: 표고에 길, 잔디, 마당, 집터, 개울의 자리를 다듬고, 높이가 어긋나는 곳에는 축대와 갓돌을 세운다."""
import bpy, numpy as np      # mathutils 는 bpy 를 부른 뒤에 쓸 수 있다
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from layout import *
import os
T = np.load(os.path.dirname(os.path.abspath(__file__))+'/data/terrain.npz'); NEAR, FAR = T['near']/10., T['far']/2.
def bil(g, x0, y0, s, x, y): fx = np.clip((np.asarray(x, float)-x0)/s, 0, g.shape[1]-1.001); fy = np.clip((np.asarray(y, float)-y0)/s, 0, g.shape[0]-1.001); i, j = fx.astype(int), fy.astype(int); u, v = fx-i, fy-j; return (g[j, i]*(1-u)+g[j, i+1]*u)*(1-v)+(g[j+1, i]*(1-u)+g[j+1, i+1]*u)*v
def blur(g): p = np.pad(g, 1, mode='edge'); return (p[1:-1, 1:-1]*4+(p[:-2, 1:-1]+p[2:, 1:-1]+p[1:-1, :-2]+p[1:-1, 2:])*2+p[:-2, :-2]+p[2:, 2:]+p[:-2, 2:]+p[2:, :-2])/16
NS = blur(NEAR); rng = np.random.default_rng(8); NZ = rng.random((64, 64))
def nz(x, y): i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x-i, y-j; u, v = u*u*(3-2*u), v*v*(3-2*v); f = lambda a, b: NZ[b % 64, a % 64]; return (f(i, j)*(1-u)+f(i+1, j)*u)*(1-v)+(f(i, j+1)*(1-u)+f(i+1, j+1)*u)*v-.5
def town(x, y):      # 시가지인 정도 0~1. 낮고 평평한 곳. 청와대로 북쪽은 경내라 빼고, 산자락도 뺀다
    x, y = np.asarray(x, float), np.asarray(y, float); z = bil(FAR, -18000, -18000, 200, x, y); s = np.hypot(bil(FAR, -18000, -18000, 200, x+150, y)-bil(FAR, -18000, -18000, 200, x-150, y), bil(FAR, -18000, -18000, 200, x, y+150)-bil(FAR, -18000, -18000, 200, x, y-150))/300
    zn = bil(NS, -1800, -2600, 25, x, y); sn = np.hypot(bil(NS, -1800, -2600, 25, x+40, y)-bil(NS, -1800, -2600, 25, x-40, y), bil(NS, -1800, -2600, 25, x, y+40)-bil(NS, -1800, -2600, 25, x, y-40))/80; near = (np.abs(x) < 1700) & (y > -2500) & (y < 900); z, s = np.where(near, zn, z), np.where(near, sn, s)
    south = np.clip((-318-y)/14, 0, 1); west = np.clip((-205-x)/12, 0, 1)*np.clip((330-y)/40, 0, 1); east = np.clip((x-590)/12, 0, 1); side = np.maximum(south, np.maximum(west, east)); return side*np.clip((.17-s)/.04, 0, 1)*np.clip((115-z)/15, 0, 1)
def raw(x, y):      # 숲의 키(표고 자료는 나무 꼭대기를 잰 것)만큼 낮추고, 25m 격자에 없는 잔 굴곡을 더한다
    x, y = np.asarray(x, float), np.asarray(y, float); k = np.clip(np.minimum((1780-np.abs(x))/250, np.minimum((980-y)/250, (y+2580)/250)), 0, 1); z = bil(NS, -1800, -2600, 25, x, y)*k+bil(FAR, -18000, -18000, 200, x, y)*(1-k); e = np.maximum(np.abs(x), np.abs(y)); t = town(x, y); a = np.clip(1.5-e/2600, .0, 1)*(1-t)*np.clip((y+300)/160, .08, 1); return z-8*(1-t)*np.clip(1.2-z/420, .35, 1)+17*np.exp(-((x+91)**2+(y-713)**2)/95**2)+(nz(x/38, y/38)*6+nz(x/15+9, y/15)*2.4+nz(x/6, y/6+4)*.8)*a
# ── 자리: 앞에 있는 것이 이긴다. kind: 화면에서 칠하는 바닥
class Strip:
    def __init__(s, name, P, w, kind, step=2.5, dz=0, rail=False, kerb=False): s.name, s.kind, s.w, s.rail, s.kerb = name, kind, w, rail, kerb; s.P = smooth(P, step) if len(P) > 2 else np.array([np.array(P[0])+(np.array(P[1])-np.array(P[0]))*t for t in np.linspace(0, 1, 9)], float); s.P[:, 2] += dz
    def outline(s): d = np.gradient(s.P[:, :2], axis=0); d /= np.hypot(*d.T)[:, None]; q = np.stack([-d[:, 1], d[:, 0]], 1)*s.w/2; return np.vstack([s.P[:, :2]+q, (s.P[:, :2]-q)[::-1]])
    def near(s, X):
        A, D = s.P[:-1], np.diff(s.P, axis=0); L2 = (D[:, :2]**2).sum(1); best = np.full(len(X), 1e9); z = np.zeros(len(X)); over = np.zeros(len(X))
        for i in range(len(A)): t0 = ((X-A[i, :2])@D[i, :2])/L2[i]; t = np.clip(t0, 0, 1); q = A[i, :2]+t[:, None]*D[i, :2]; e = np.hypot(*(X-q).T); m = e < best-1e-9; best[m] = e[m]; z[m] = (A[i, 2]+t*D[i, 2])[m]; end = ((t0 < -1e-6) & (i == 0)) | ((t0 > 1+1e-6) & (i == len(A)-1)); over[m] = end[m]
        return best, z, over.astype(bool)
    def has(s, X): d, _, o = s.near(X); return (d < s.w/2) & ~o
    def z(s, X): return s.near(X)[1]
class Pad:
    def __init__(s, name, P, z, kind, rail=False, kerb=False): s.name, s.P, s.kind, s.rail, s.kerb = name, np.array(P, float), kind, rail, kerb; s.f = z if callable(z) else (lambda X: np.full(len(X), float(z)))
    def outline(s): return s.P
    def has(s, X):
        c = np.zeros(len(X), bool); P = s.P
        for (a, b), (d, e) in zip(P, np.roll(P, 1, 0)): m = (b > X[:, 1]) != (e > X[:, 1]); c ^= m & (X[:, 0] < (d-a)*(X[:, 1]-b)/(e-b+1e-12)+a)
        return c
    def z(s, X): return s.f(X)
ring = lambda x, y, r, n=28: [(x+r*np.cos(a), y+r*np.sin(a)) for a in np.arange(n)/n*2*np.pi]
_z = lambda x, y: float(raw(np.array([x]), np.array([y]))[0])
TR3 = [(x, y, _z(x, y)) for x, y in TRAIL]; _s = np.array([p[2] for p in TR3]); _s = np.convolve(np.pad(_s, 1, 'edge'), np.ones(3)/3, 'valid'); TR3 = [(x, y, z) for (x, y, _), z in zip(TR3, _s)]
OUJ['g'] = TR3[-1][2]+.25; OUJ['z'] = OUJ['g']+.75; BUD['g'] = TR3[2][2]+.5; BUD['z'] = BUD['g']
# 바닥 무늬: 1 아스팔트(붉은 갈색), 2 돌마당, 3 집터, 4 물 바닥, 5 돌계단과 돌길, 6 흙길, 7 시가지, 8 잔디, 9 경내의 산책길
def tilt(b, v0, z0, v1, z1): c, s = -sin(radians(b['rz'])), cos(radians(b['rz'])); return lambda X: np.interp((X[:, 0]-b['x'])*c+(X[:, 1]-b['y'])*s, [v0, v1], [z0, z1])
M, Y = MAIN, YBG
R = [Pad('steps0', box(M, -8.6, 8.6, 28.4, 32.6), M['g'], 3), Pad('main', box(M, -56.5, 56.5, -28, 30.4), M['g'], 3), Pad('wingw', box(M, 30.9, 56.3, 13, 45.4), M['g'], 3), Pad('winge', box(M, -56.3, -30.9, 13, 45.4), M['g'], 3),
     Pad('fore', box(M, -30.8, 30.8, 28.4, 39), M['g']-.02, 1), Pad('stonew', box(M, -4.2, 4.2, 39, 53.5), tilt(M, 39, M['g'], 53.5, 63.0), 5), Pad('lawnstep', box(M, -8.4, 8.4, 57.2, 66.4), 61.9, 5), Pad('pond', pond(), POND['z']-.75, 4), Pad('pondrim', pond(.8), POND['z']+.10, 5)]
R += [Strip('loope', LOOPE, 8., 1, kerb=True), Strip('loopw', LOOPW, 8., 1, kerb=True), Strip('cross', CROSS, 6.4, 1, kerb=True), Strip('gate', GATE, 9., 1, kerb=True), Pad('lawn', LAWN, lawnz, 8)]
R += [Pad('fl1', box(M, 4.6, 27, 39.4, 53.2), tilt(M, 39, M['g']+.2, 53.5, 63.2), 8, kerb=True), Pad('fl2', box(M, -27, -4.6, 39.4, 53.2), tilt(M, 39, M['g']+.2, 53.5, 63.2), 8, kerb=True)]
R += [Pad('ybg', box(Y, -28.5, 28.5, -21.5, 21.5), Y['g'], 3), Pad('ybgf', box(Y, -15.4, 15.4, 21.4, 28.5), Y['g'], 3), Pad('ybgc', box(Y, -10.5, 10.5, 28.4, 62), 52.3, 2), Pad('ybgs', box(Y, -10.5, 10.5, 62, 69.5), 49.9, 2), Pad('ybgp', box(Y, -13, 13, 69.5, 82), 49.85, 2), *[Pad(f'ybgl{i}', box(Y, a, a+(-7.5 if a < 0 else 7.5), 30, 61), 52.38, 8) for i, a in enumerate((-10.5, 10.5))], *[Pad(f'ybgq{i}', box(Y, a, a+(-7.5 if a < 0 else 7.5), 61, 70), tilt(Y, 61, 52.3, 70, 50.1), 8) for i, a in enumerate((-10.5, 10.5))], Pad('ybgw', box(Y, -20, 20, 21.4, 69.5), 52.28, 2)]
C_, Q_ = CCG, SCJ
R += [Pad('ccg', box(C_, -45.4, 24, -13, 13), C_['g'], 3), Pad('ccgf', box(C_, -45.4, 24, 13, 20), C_['g']-.1, 2), Pad('scj', box(Q_, -15.6, 15.6, -7.6, 8.6), Q_['g'], 3), Pad('scjw', box(Q_, -15.6, -1, 8.5, 15.6), Q_['g'], 3), Pad('scjy', box(Q_, -1, 15.6, 8.6, 12.4), Q_['g']-.03, 5), Pad('scjs', box(Q_, 2.4, 6.2, 12.4, 20.5), tilt(Q_, 12.4, 62.2, 20.5, 61.0), 5), Pad('slawn', SLAWN, slz, 8), Pad('crg', box(CRG, -8.6, 8.6, -6, 8.6), CRG['g'], 3), Pad('ouj', ring(OUJ['x'], OUJ['y'], 4.2, 20), OUJ['g'], 5), Pad('bud', box(BUD, -4.2, 4.2, -3.6, 5.2), BUD['g'], 5)]
R += [Strip('stream', STREAM, 2.8, 4), Strip('yrd', YRD, 6.6, 1, kerb=True), Strip('soj', SOJ, 6., 1, kerb=True), Strip('sug', SUG, 5., 1, kerb=True), Strip('east', EAST, 7., 1, kerb=True), Strip('chim', CHIM, 3., 9), Strip('chun', CHUN, 7.4, 1, kerb=True), Strip('trail', TR3, 2.2, 6)]
R += [Strip(k, P, 2.6 if k != 'sang' else 3., 9) for k, P in WALKS.items()]+[Pad('sugung', SUGUNG, sugz, 8), Pad('nokji', NOKJI, nokz, 8, kerb=True), Pad('ybgate', ring(-101, -314, 8.5, 20), 48.7, 2), Pad('ccgate', rect(390, -326.5, -6, 24, 13), 57.0, 2), Pad('mgate', rect(53, -306, 8, 30, 11), 54.0, 1)]
R += [Pad('foun', ring(PLAZA['x'], PLAZA['y'], 16.5, 36), PLAZA['z']+.18, 8, kerb=True), Strip('front', FRONT, 21, 7), Strip('hyoja', HYOJA, 19, 7), Pad('plaza', ring(PLAZA['x'], PLAZA['y'], 34, 40), PLAZA['z'], 7)]
S, UPZ = .62, 2.2
def sample(step=1.5):      # 자리들의 가장자리를 훑은 점과 높이. 다른 자리에 덮인 점은 뺀다
    out = []
    for i, r in enumerate(R):
        o = r.outline(); q = []
        for a, b in zip(o, np.roll(o, -1, 0)): n = max(1, int(np.hypot(*(b-a))/step)); q += [a+(b-a)*t/n for t in range(n)]
        q = np.array(q); z = r.z(q); keep = np.ones(len(q), bool)
        for p in R[:i]: keep &= ~p.has(q)
        out.append(np.column_stack([q, z, np.full(len(q), r.kind)])[keep])
    return np.vstack(out)
EDGE = sample()
def natural(X):      # 자리 가까이는 자리의 높이를 이어 완만하게, 멀어지면 산으로
    X = np.asarray(X, float).reshape(-1, 2); z = raw(X[:, 0], X[:, 1]); E = EDGE
    for i in range(0, len(X), 3000):
        x = X[i:i+3000]; near = (np.abs(x[:, 0]-130) < 420) & (np.abs(x[:, 1]+80) < 420)
        if not near.any(): continue
        q = x[near]; d = np.hypot(q[:, None, 0]-E[None, :, 0], q[:, None, 1]-E[None, :, 1]); m = d.min(1); w = 1/(d*d+.05)**1.6; h = (w*(E[None, :, 2]-np.where(E[:, 3] == 4, 0, .0))).sum(1)/w.sum(1); s = z[i:i+3000][near]
        up = (s > h); L = np.where(up, 17., 26.); k = np.exp(-(m/L)**2); c = s*(1-k)+h*k; lo = (E[None, :, 2]-.1-S*d).max(1); hi = (E[None, :, 2]+np.where(E[:, 3] == 4, 1.2, .1)+S*d).min(1); c = np.where(lo <= hi, np.clip(c, lo, np.maximum(lo, hi)), h); g = z[i:i+3000]; g[near] = c; z[i:i+3000] = g
    return z
def region(X):
    X = np.asarray(X, float).reshape(-1, 2); r = np.full(len(X), -1)
    for i, q in enumerate(R):
        m = r < 0
        if m.any(): h = q.has(X[m]); k = np.where(m)[0][h]; r[k] = i
    return r
BX = (-200, 430, -430, 240)      # 잘게 나누는 범위
def build():
    """삼각형으로 나눈 땅. 돌려주는 값: tri = (삼각형 수, 3, 3) 점, reg = 삼각형마다 자리 번호(-1은 산과 시가지), walls = [(p0, p1, 아래 높이 둘, 위 높이 둘, 위 자리, 아래 자리)]"""
    pts, edges = [], []
    for r in R:
        o = r.outline(); Q = []
        for a, b in zip(o, np.roll(o, -1, 0)): n = max(1, int(np.hypot(*(b-a))/3)); Q += [a+(b-a)*t/n for t in range(n)]
        k = len(pts); pts += [tuple(q) for q in Q]; edges += [(k+i, k+(i+1) % len(Q)) for i in range(len(Q))]
    base = np.array(pts); g = []; prev = 0
    for s, lim in ((3, 9), (5.5, 40), (12, 160), (30, 900), (100, 3600), (420, 1e9)):
        b = 17600 if s > 200 else lim*1.15+20; xs = np.arange(BX[0]-b*(s > 3), BX[1]+b*(s > 3)+1, s); ys = np.arange(BX[2]-b*(s > 3), BX[3]+b*(s > 3)+1, s); X, Y_ = np.meshgrid(xs, ys); X = X+(np.arange(len(ys)) % 2)[:, None]*s/2; q = np.column_stack([X.ravel(), Y_.ravel()]); q += (rng.random(q.shape)-.5)*s*.25; q = q[(np.abs(q) < 17900).all(1)]; d = np.full(len(q), 1e9)
        for i in range(0, len(q), 6000): x = q[i:i+6000]; d[i:i+6000] = np.sqrt(((x[:, None]-base[None, ::2])**2).sum(2).min(1))
        m = (d > prev) & (d <= lim) & (d > s*.42); g.append(q[m]); prev = lim
    allp = np.vstack([base]+g); V, _, F, _, _, _ = delaunay_2d_cdt([Vector(p) for p in allp], edges, [], 0, 1e-4); V = np.array([tuple(v) for v in V]); F = np.array(F); c = V[F].mean(1); reg = region(c); a = V[F]; ar = np.cross(a[:, 1]-a[:, 0], a[:, 2]-a[:, 0]); F[ar < 0] = F[ar < 0][:, ::-1]; keep = np.abs(ar) > 1e-4; F, reg = F[keep], reg[keep]
    nat = natural(V); tri = np.zeros((len(F), 3, 3)); tri[:, :, :2] = V[F]; tri[:, :, 2] = nat[F]
    for i, r in enumerate(R):
        m = reg == i
        if m.any(): ids = np.unique(F[m]); z = np.zeros(len(V)); z[ids] = r.z(V[ids]); tri[m, :, 2] = z[F[m]]
    E = {}; walls = []
    for t, f in enumerate(F):
        for k in range(3): a, b = f[k], f[(k+1) % 3]; E.setdefault((min(a, b), max(a, b)), []).append((t, k))
    for (a, b), l in E.items():
        if len(l) != 2 or reg[l[0][0]] == reg[l[1][0]]: continue
        (t, k), (u, j) = l; z = lambda t, v: tri[t, list(F[t]).index(v), 2]; za, zb = (z(t, a), z(t, b)), (z(u, a), z(u, b))
        if max(abs(za[0]-zb[0]), abs(za[1]-zb[1])) < .012: continue
        hi, lo = (t, u) if sum(za) > sum(zb) else (u, t); h, w = (za, zb) if hi == t else (zb, za); i = list(F[lo]).index(a); fw = F[lo][(i+1) % 3] == b; p, q = (a, b) if fw else (b, a); o = (0, 1) if fw else (1, 0); walls.append((V[p], V[q], (w[o[0]], w[o[1]]), (h[o[0]], h[o[1]]), reg[hi], reg[lo]))      # 아래쪽 삼각형에서 보아 왼쪽이 안쪽
    return tri, reg, walls
def raster(tri, reg, x0, y0, nx, ny, s):      # 삼각형 땅을 네모 격자의 높이와 자리로 옮긴다(화면에서 걸을 때 쓴다)
    H = np.full((ny, nx), np.nan); K = np.full((ny, nx), -1, np.int16); X0, Y0 = tri[:, :, 0].min(1), tri[:, :, 1].min(1); X1, Y1 = tri[:, :, 0].max(1), tri[:, :, 1].max(1); m = (X1 >= x0) & (Y1 >= y0) & (X0 <= x0+nx*s) & (Y0 <= y0+ny*s)
    for t, r in zip(tri[m], reg[m]):
        i0, i1 = max(0, int(np.ceil((t[:, 0].min()-x0)/s))), min(nx-1, int((t[:, 0].max()-x0)/s)); j0, j1 = max(0, int(np.ceil((t[:, 1].min()-y0)/s))), min(ny-1, int((t[:, 1].max()-y0)/s))
        if i1 < i0 or j1 < j0: continue
        X, Y = np.meshgrid(x0+np.arange(i0, i1+1)*s, y0+np.arange(j0, j1+1)*s); (a, b, c) = t; D = (b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(D) < 1e-9: continue
        u = ((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/D; v = ((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/D; k = (u > -1e-6) & (v > -1e-6) & (u+v < 1+1e-6); z = a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]); h = H[j0:j1+1, i0:i1+1]; h[k] = z[k]; q = K[j0:j1+1, i0:i1+1]; q[k] = r
    return H, K
