"""땅: 표고에 길, 마당, 집터, 계곡물의 자리를 파고, 높이가 어긋나는 곳에는 축대를 세운다."""
import bpy, numpy as np      # mathutils 는 bpy 를 부른 뒤에 쓸 수 있다
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from layout import *
import os
T = np.load(os.path.dirname(os.path.abspath(__file__))+'/data/terrain.npz'); NEAR, FAR = T['near']/10., T['far']/2.
def bil(g, x0, s, x, y): fx = np.clip((np.asarray(x, float)-x0)/s, 0, g.shape[1]-1.001); fy = np.clip((np.asarray(y, float)-x0)/s, 0, g.shape[0]-1.001); i, j = fx.astype(int), fy.astype(int); u, v = fx-i, fy-j; return (g[j, i]*(1-u)+g[j, i+1]*u)*(1-v)+(g[j+1, i]*(1-u)+g[j+1, i+1]*u)*v
def blur(g): p = np.pad(g, 1, mode='edge'); return (p[1:-1, 1:-1]*4+(p[:-2, 1:-1]+p[2:, 1:-1]+p[1:-1, :-2]+p[1:-1, 2:])*2+p[:-2, :-2]+p[2:, 2:]+p[:-2, 2:]+p[2:, :-2])/16
NS = blur(NEAR); rng = np.random.default_rng(8); NZ = rng.random((64, 64))
def nz(x, y): i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x-i, y-j; u, v = u*u*(3-2*u), v*v*(3-2*v); f = lambda a, b: NZ[b % 64, a % 64]; return (f(i, j)*(1-u)+f(i+1, j)*u)*(1-v)+(f(i, j+1)*(1-u)+f(i+1, j+1)*u)*v-.5
def raw(x, y):      # 숲의 키(표고 자료는 나무 꼭대기를 잰 것)만큼 낮추고, 25m 격자에 없는 잔 굴곡을 더한다
    x, y = np.asarray(x, float), np.asarray(y, float); e = np.maximum(np.abs(x), np.abs(y)); k = np.clip((1750-e)/250, 0, 1); z = bil(NS, -1800, 25, x, y)*k+bil(FAR, -18000, 200, x, y)*(1-k); a = np.clip(1.6-e/2600, .0, 1); return z-6+(nz(x/38, y/38)*7+nz(x/15+9, y/15)*3+nz(x/6, y/6+4)*1.1)*a
# ── 자리: 앞에 있는 것이 이긴다. kind: 화면에서 칠하는 바닥
class Strip:
    def __init__(s, name, P, w, kind, step=2.5, dz=0, rail=False): s.name, s.kind, s.w, s.rail = name, kind, w, rail; s.P = smooth(P, step) if len(P) > 2 else np.array([np.array(P[0])+(np.array(P[1])-np.array(P[0]))*t for t in np.linspace(0, 1, 9)], float); s.P[:, 2] += dz
    def outline(s): d = np.gradient(s.P[:, :2], axis=0); d /= np.hypot(*d.T)[:, None]; q = np.stack([-d[:, 1], d[:, 0]], 1)*s.w/2; return np.vstack([s.P[:, :2]+q, (s.P[:, :2]-q)[::-1]])
    def near(s, X):
        A, D = s.P[:-1], np.diff(s.P, axis=0); L2 = (D[:, :2]**2).sum(1); best = np.full(len(X), 1e9); z = np.zeros(len(X)); over = np.zeros(len(X))
        for i in range(len(A)): t0 = ((X-A[i, :2])@D[i, :2])/L2[i]; t = np.clip(t0, 0, 1); q = A[i, :2]+t[:, None]*D[i, :2]; e = np.hypot(*(X-q).T); m = e < best-1e-9; best[m] = e[m]; z[m] = (A[i, 2]+t*D[i, 2])[m]; end = ((t0 < -1e-6) & (i == 0)) | ((t0 > 1+1e-6) & (i == len(A)-1)); over[m] = end[m]
        return best, z, over.astype(bool)
    def has(s, X): d, _, o = s.near(X); return (d < s.w/2) & ~o
    def z(s, X): return s.near(X)[1]
class Pad:
    def __init__(s, name, P, z, kind, rail=False): s.name, s.P, s.kind, s.rail = name, np.array(P, float), kind, rail; s.f = z if callable(z) else (lambda X: np.full(len(X), float(z)))
    def outline(s): return s.P
    def has(s, X):
        c = np.zeros(len(X), bool); P = s.P
        for (a, b), (d, e) in zip(P, np.roll(P, 1, 0)): m = (b > X[:, 1]) != (e > X[:, 1]); c ^= m & (X[:, 0] < (d-a)*(X[:, 1]-b)/(e-b+1e-12)+a)
        return c
    def z(s, X): return s.f(X)
parkz = lambda X: 349.6-(X[:, 1]-486)*.0342
# 바닥 무늬: 1 찻길, 2 마당(화강석), 3 집터, 4 물길, 5 돌계단과 골목, 6 산길, 7 주차장
def foot(b, m=1.5): return rect(b['x'], b['y'], b['ang'], b['l'], b['w'], m+(1.2 if b.get('rail') else .4))
R = [Strip('gatewalk', GATEWALK, 4.4, 5), Pad('gatepad', rect(ILJU['x']-3.6*.891, ILJU['y']-3.6*.454, ILJU['ang'], 20, 9.5), ILJU['z'], 2), Pad('land1', LAND1, 488.4, 2, True), Pad('land2', LAND2, 509.7, 2, True)]
hx0, hx1, hy0, hy1 = HALL['pod']; R += [Pad('hall', [(hx0, hy0), (hx1, hy0), (hx1, hy1), (hx0, hy1)], HALL['base'], 3), Pad('belldeck', [(18, 84.5), (39, 84.5), (39, 105), (18, 105)], BELL['z'], 2, True)]
R += [Pad(b['id'], foot(b), b['z'], 3) for b in BUILD if b['id'] not in ('pav1', 'pav2')]
R += [Pad('pagoda', [(77, 58), (90, 58), (91, 74), (78, 74)], PAGODA['z'], 2), Pad('front', [(-15.5, -86), (-20.5, -87), (-29.5, -134), (-23.5, -136), (-19.5, -120)], lambda X: 483+(np.clip(-86-X[:, 1], 0, 50)*.1), 2)]
R += [Strip('up1', UP1, 9, 5), Strip('up2', UP2, 5, 5), Strip('up3', UP3, 4.2, 5), Strip('up4', UP4, 5, 5), Strip('road', ROAD, 7.6, 1, rail=True), Strip('lane', LANE, 4.6, 5, rail=True), Strip('side', SIDE, 3, 5, rail=True), Strip('low', LOW, 7.6, 1, rail=True)]
R += [Pad('park', PARK, parkz, 7, True), Pad('court', COURT, 458, 2, True), Pad('terrace', TERRACE, 500, 2, True), Pad('plaza', PLAZA, 516, 2, True), Pad('shed', [(52, 520), (62, 519), (82, 560), (76, 566)], 348.4, 7), Strip('stream', STREAM, 4.4, 4), Strip('stream2', STREAM2, 5, 4), Strip('trail', TRAIL, 2, 6)]
S, UPZ = .8, 3.4
def sample(step=1.5):      # 자리들의 가장자리를 훑은 점과 높이
    out = []
    for r in R:
        o = r.outline(); q = []
        for a, b in zip(o, np.roll(o, -1, 0)): n = max(1, int(np.hypot(*(b-a))/step)); q += [a+(b-a)*t/n for t in range(n)]
        q = np.array(q); out.append(np.column_stack([q, r.z(q), np.full(len(q), r.kind)]))
    return np.vstack(out)
EDGE = sample()
def natural(X):
    X = np.asarray(X, float).reshape(-1, 2); z = raw(X[:, 0], X[:, 1])
    for i in range(0, len(X), 4000):
        x = X[i:i+4000]; near = (np.abs(x[:, 0]-20) < 300) & (np.abs(x[:, 1]-200) < 620)
        if not near.any(): continue
        q = x[near]; d = np.hypot(q[:, None, 0]-EDGE[None, :, 0], q[:, None, 1]-EDGE[None, :, 1]); k = d.argmin(1); st = EDGE[:, 3] == 4; lo = (EDGE[None, :, 2]-np.where(st, 0, 2.2)-S*d); hi = (EDGE[None, :, 2]+np.where(st, 1.2, UPZ)+S*d); lo_, hi_ = lo.max(1), hi.min(1); w = z[i:i+4000][near]
        c = np.where(lo_ <= hi_, np.clip(w, lo_, np.maximum(lo_, hi_)), np.clip((lo_+hi_)/2, EDGE[k, 2]-2.2-d.min(1), EDGE[k, 2]+UPZ+d.min(1))); w[:] = c; zz = z[i:i+4000]; zz[near] = c; z[i:i+4000] = zz
    return z
def region(X):
    X = np.asarray(X, float).reshape(-1, 2); r = np.full(len(X), -1)
    for i, q in enumerate(R):
        m = r < 0
        if m.any(): h = q.has(X[m]); k = np.where(m)[0][h]; r[k] = i
    return r
def build():
    """삼각형으로 나눈 땅. 돌려주는 값: tri = (삼각형 수, 3, 3) 점, reg = 삼각형마다 자리 번호(-1은 산), walls = [(p0, p1, 아래 높이 둘, 위 높이 둘, 위 자리, 아래 자리)]"""
    pts, edges = [], []
    for r in R:
        o = r.outline(); Q = []
        for a, b in zip(o, np.roll(o, -1, 0)): n = max(1, int(np.hypot(*(b-a))/3)); Q += [a+(b-a)*t/n for t in range(n)]
        k = len(pts); pts += [tuple(q) for q in Q]; edges += [(k+i, k+(i+1) % len(Q)) for i in range(len(Q))]
    base = np.array(pts); g = []; prev = 0
    for s, lim, box in ((2.5, 11, 160), (5, 45, 420), (12, 170, 800), (32, 700, 1700), (100, 3400, 5200), (420, 1e9, 17600)):
        xs = np.arange(-box, box+1, s)+20; ys = np.arange(-box-60*(box > 170), box+400*(box < 1000)+60, s)+(180 if box < 500 else 0); X, Y = np.meshgrid(xs, ys); X = X+(np.arange(len(ys)) % 2)[:, None]*s/2; q = np.column_stack([X.ravel(), Y.ravel()]); q += (rng.random(q.shape)-.5)*s*.25
        if s == 2.5: ys = np.arange(-300, 680, s); X, Y = np.meshgrid(np.arange(-170, 240, s), ys); q = np.column_stack([(X+(np.arange(len(ys)) % 2)[:, None]*s/2).ravel(), Y.ravel()]); q += (rng.random(q.shape)-.5)*s*.25
        d = np.full(len(q), 1e9)
        for i in range(0, len(q), 6000): x = q[i:i+6000]; d[i:i+6000] = np.sqrt(((x[:, None]-base[None, ::2])**2).sum(2).min(1))
        m = (d > prev) & (d <= lim) & (d > s*.42); g.append(q[m]); prev = lim
    allp = np.vstack([base]+g); allp = allp[(np.abs(allp) < 17900).all(1)]; V, _, F, _, _, _ = delaunay_2d_cdt([Vector(p) for p in allp], edges, [], 0, 1e-4); V = np.array([tuple(v) for v in V]); F = np.array(F); c = V[F].mean(1); reg = region(c); a = V[F]; ar = np.cross(a[:, 1]-a[:, 0], a[:, 2]-a[:, 0]); F[ar < 0] = F[ar < 0][:, ::-1]; keep = np.abs(ar) > 1e-4; F, reg = F[keep], reg[keep]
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
        if max(abs(za[0]-zb[0]), abs(za[1]-zb[1])) < .04: continue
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
