"""청와대 전체 풍경: SIGN_FONT=글꼴.otf python cheongwadae.py [web|model]
필요한 것: bpy 4.5, numpy, Pillow. 만드는 것: cheongwadae.glb, cheongwadae.blend, cheongwadae.usdz, web/src 의 scene.bin.gz, meta.json, tex_*.jpg
좌표: 1 단위 = 1m, x 동쪽, y 북쪽, z 위(해발 50m가 0). 원점 북위 37.5866도 동경 126.9748도"""
import bpy, sys, os, time, json, gzip, struct
OUT = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, OUT)
import land, layout as Q
from inside import *
MODE = sys.argv[1:] or ['web', 'model']; T0 = time.time(); say = lambda *a: print(*a, round(time.time()-T0, 1), 's', flush=True)
CITY = np.load(OUT+'/data/city.npz'); S = Scene()
# ── 땅. 오운정과 석불의 높이는 land 를 부를 때 정해진다
tri, reg, walls = land.build(); R = land.R; NX, NY, GX, GY = 640, 680, -200, -420; H, K = land.raster(tri, reg, GX, GY, NX, NY, 1.); say('land', len(tri), len(walls))
def zat(x, y): j, i = int(round(y-GY)), int(round(x-GX)); return float(H[min(NY-1, max(0, j)), min(NX-1, max(0, i))]-Z0 if 0 <= i < NX and 0 <= j < NY else land.natural([(x, y)])[0]-Z0)
# ── 건물
M = bongwan(S); yeongbin(S); sangchunjae(S); chimnyugak(S); ounjeong(S); chunchu(S); bongwan_in(S); yeongbin_in(S)
maingate(S, 54.0); gatehouse(S, 'yeong', 48.7); gatehouse(S, 'chun', 57.0); fountain(S, Q.PLAZA['x'], Q.PLAZA['y'], Q.PLAZA['z']+.1); seokbul(S); seat(S); sinmumun(S, 65, -342.6, land.natural([(65, -343)])[0], radians(11.5))
g = S.chunk('pal', 0, 0, 0, 0); g['r'] = 900
for x, y, a, h_ in palace(S, CITY): S.b['pal']['body'].merge(h_, x, y, zat(x, y), a)
del S.b['palace']; say('halls')
# ── 축대, 갓돌, 길턱
c = S.chunk('walls', 0, 0, 0, 0); c['r'] = 2000; g = c['body']
for p, q, lo, hi, up, dn in walls:      # 아래에서 보아 왼쪽이 안쪽
    l0, l1, h0, h1 = lo[0]-Z0, lo[1]-Z0, hi[0]-Z0, hi[1]-Z0; d = max(h0-l0, h1-l1); L = hypot(q[0]-p[0], q[1]-p[1])
    if L < .02: continue
    nx, ny = -(q[1]-p[1])/L, (q[0]-p[0])/L; m = 'Block' if d > .7 else 'Stone'; s = 3.0; u0 = (p[0]*abs(ny)+p[1]*abs(nx)); u1 = (q[0]*abs(ny)+q[1]*abs(nx)); bt = .08*min(1, d/3); ex, ey = ny*bt, -nx*bt; P = [(p[0]-nx*bt-ex, p[1]-ny*bt-ey, l0-.25), (q[0]-nx*bt+ex, q[1]-ny*bt+ey, l1-.25), (q[0], q[1], h1), (p[0], p[1], h0)]; g.quad(m, P, [(u0/s, P[0][2]/s), (u1/s, P[1][2]/s), (u1/s, h1/s), (u0/s, h0/s)])
    if d > .5: t, w = .16, .38; V = [(p[0]-nx*.06, p[1]-ny*.06, h0-.02), (q[0]-nx*.06, q[1]-ny*.06, h1-.02), (q[0]+nx*w, q[1]+ny*w, h1-.02), (p[0]+nx*w, p[1]+ny*w, h0-.02)]; V += [(x, y, z+t) for x, y, z in V]; g.stone('Stone', V, [[0, 1, 5, 4], [4, 5, 6, 7], [2, 3, 7, 6]])
KB = []
def kerb(r, w=.24, h=.13):      # 길과 잔디의 가장자리에 놓은 밝은 화강석. 다른 길과 만나는 곳은 비운다
    o = r.outline(); n = len(o); a = sum(o[i][0]*o[(i+1) % n][1]-o[(i+1) % n][0]*o[i][1] for i in range(n)); sg = 1 if a > 0 else -1; z = r.z(o)-Z0
    for i in range(n):
        p, q = o[i], o[(i+1) % n]; L = hypot(*(q-p))
        if L < .05: continue
        nx, ny = (q[1]-p[1])/L*sg, -(q[0]-p[0])/L*sg; k = max(1, round(L/2.5))
        for t in range(k):
            a_, b_ = p+(q-p)*t/k, p+(q-p)*(t+1)/k; za, zb = z[i]+(z[(i+1) % n]-z[i])*t/k, z[i]+(z[(i+1) % n]-z[i])*(t+1)/k; KB.append((r, w, h, sg, nx, ny, a_, b_, za, zb))
def lay():
    m = [(k[6]+k[7])/2 for k in KB]; EO, EI = land.region([(p[0]+k[4]*.35, p[1]+k[5]*.35) for p, k in zip(m, KB)]), land.region([(p[0]-k[4]*.35, p[1]-k[5]*.35) for p, k in zip(m, KB)])
    for (r, w, h, sg, nx, ny, a_, b_, za, zb), *e in zip(KB, EO, EI):
            if e[1] < 0 or R[e[1]] is not r: continue
            f = R[e[0]] if e[0] >= 0 else None
            if f and (f.kind in (1, 2, 3, 5, 7, 9) or f.kerb and r.kind == 8): continue
            V = [(a_[0]-nx*w/2, a_[1]-ny*w/2, za-.1), (b_[0]-nx*w/2, b_[1]-ny*w/2, zb-.1), (b_[0]+nx*w/2, b_[1]+ny*w/2, zb-.1), (a_[0]+nx*w/2, a_[1]+ny*w/2, za-.1)]; V += [(x, y, z_+.1+h) for x, y, z_ in V]; F = [[0, 1, 5, 4], [4, 5, 6, 7], [2, 3, 7, 6]]; g.stone('Stone', V, F if sg < 0 else [f_[::-1] for f_ in F])
[kerb(r) for r in R if r.kerb]; lay(); say('kerb', g.tris())
nm = {r.name: r for r in R}; RR = np.random.default_rng(12); inst = lambda k, x, y, z=None, rz=0., s=1.: S.put('walls', k, x, y, zat(x, y) if z is None else z, rz, s)
def along(P, st, off, s0=None):      # 길을 따라 st 마다, 가운데에서 왼쪽으로 off 만큼 비킨 자리
    P = np.asarray(P); s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]); u = np.arange(st/2 if s0 is None else s0, s[-1], st); X = np.stack([np.interp(u, s, P[:, k]) for k in range(3)], 1); d = np.stack([np.interp(u+.5, s, P[:, k])-np.interp(u-.5, s, P[:, k]) for k in range(2)], 1); d /= np.hypot(*d.T)[:, None]; return [(x-dy*off, y+dx*off, z-Z0, atan2(dy, dx)) for (x, y, z), (dx, dy) in zip(X, d)]
free = lambda x, y, ok=(-1,): (lambda i: i < 0 or R[i].kind in ok)(land.region([(x, y)])[0])
# ── 등: 큰길은 흰 기둥의 네모 등, 오솔길은 낮은 돌등
lamps, low = [], []
for n, st, off in (('gate', 17, 5.6), ('gate', 17, -5.6), ('loope', 17, -5.1), ('loopw', 17, 5.1), ('soj', 20, 4.0), ('east', 20, -4.5), ('chun', 20, 4.7), ('yrd', 18, 4.3), ('sug', 18, 3.4)):
    for x, y, z, a in along(nm[n].P, st, off):
        if free(x, y, (-1, 8)): lamps.append((x, y, zat(x, y))); inst('lampb' if n in ('yrd',) else 'lamp', x, y, None, a)
for n, off in (('so1', 1.9), ('nok1', -1.9), ('nok2', 1.8), ('sang', -2.0), ('so2', 1.8), ('sang2', 1.8), ('chim', 2.1), ('trail', 1.6)):
    for x, y, z, a in along(nm[n].P, 9, off):
        if free(x, y, (-1, 8)): low.append((x, y, zat(x, y))); inst('lampl', x, y, None, a)
for u in (-7.5, 7.5):
    for v in (33, 47): x, y = loc(MAIN, u*1.0, v+9) if v == 47 else loc(MAIN, u*2.2, v); lamps.append((x, y, zat(x, y))); inst('lamp', x, y, None, radians(MAIN['rz']))
for u in (-16.5, 16.5):
    for v in (33, 52): x, y = loc(YBG, u, v); lamps.append((x, y, zat(x, y))); inst('lampb', x, y, None, radians(YBG['rz']))
# ── 담
for P in Q.WALL:
    for a, b in zip(P, P[1:]): L = hypot(b[0]-a[0], b[1]-a[1]); n = max(1, round(L/2)); rz = atan2(b[1]-a[1], b[0]-a[0]); [inst('dam', a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n, zat(a[0]+(b[0]-a[0])*(i+.5)/n, a[1]+(b[1]-a[1])*(i+.5)/n)+.05, rz, L/n/2) for i in range(n)]; S.solid.append(('walls@', *[round(v, 2) for v in (*a, *b)]))
W = CITY['wall']; pw = S.chunk('pwall', 0, 0, 0, 0); pw['r'] = 900; q = pw['body']      # 경복궁 북쪽의 궁장
for a, b in zip(W, W[1:]):
    if min(a[1], b[1]) < -760: continue
    L = hypot(*(b-a)); n = max(1, round(L/9))
    for i in range(n):
        p, e = a+(b-a)*i/n, a+(b-a)*(i+1)/n; m = (p+e)/2
        if hypot(m[0]-65, m[1]+342.6) < 9.6: continue
        d = (e-p)/hypot(*(e-p)); o = A(-d[1], d[0]); z = (zat(*p)+zat(*e))/2; V = lambda t, k, h: (*(p+(e-p)*t+o*k), z+h)
        for s in (1, -1): O = lambda l: l[::s]; q.quad('Sago', O([V(1, .42*s, -1.5), V(0, .42*s, -1.5), V(0, .36*s, 3.6), V(1, .36*s, 3.6)]), O([(L/n/2, -1.5/3), (0, -1.5/3), (0, 1.2), (L/n/2, 1.2)])); q.quad('Tile', O([V(1, .85*s, 3.55), V(0, .85*s, 3.55), V(0, 0, 4.35), V(1, 0, 4.35)]), O([(L/n/.34, 0), (0, 0), (0, .8), (L/n/.34, .8)]))
        q.c('tiled', [V(0, .16, 4.2), V(1, .16, 4.2), V(1, -.16, 4.2), V(0, -.16, 4.2), V(0, .13, 4.62), V(1, .13, 4.62), V(1, -.13, 4.62), V(0, -.13, 4.62)], [[1, 0, 4, 5], [5, 4, 7, 6], [3, 2, 6, 7]])
# ── 대정원 북쪽 끝의 계단과 돌난간, 개울의 돌다리, 긴 의자, 표지석, 바위
m_ = S.b['main']; zb = lambda z: z-MAIN['z']; a, b = (0, 60.4, zb(61.9)), (0, 57.3, zb(62.98)); g2 = m_['body']; stairs(g2, a, b, 9.0, rise=.155); cheeks(g2, a, b, 9.0, .42, .45); S.flat_floor.append(('stair', *place(m_, (0, 58.85, 0)), 4.6, 1.55, zb(61.9), zb(62.98)))
for s in (-1, 1): d = Side(m_, S, 'main', -s*pi/2, 9.0, 8.45, (0, 61.8)); d.rail('railw', -4.5, 4.5, 0, zb(61.95)); d.done(); [inst('lampl', *loc(MAIN, s*7.6, v)) for v in (61.5, 65.6)]; low += [(*loc(MAIN, s*7.6, v), zat(*loc(MAIN, s*7.6, v))) for v in (61.5, 65.6)]
def bridge(id, x, y, rz, L, w):      # 난간이 낮은 돌다리. 가운데가 조금 솟았다
    e = [(x+s*cos(rz)*(L/2+.9), y+s*sin(rz)*(L/2+.9)) for s in (-1, 1)]; z = max(zat(*q) for q in e)+.03; c = S.chunk(id, x, y, z, rz); c['r'] = L; g = c['body']; n = 10; f = lambda t: .42*(1-(2*t-1)**2); X = [(-L/2+L*i/n, f(i/n)) for i in range(n+1)]
    for (x0, z0), (x1, z1) in zip(X, X[1:]): V = [(x0, -w/2, z0), (x1, -w/2, z1), (x1, w/2, z1), (x0, w/2, z0)]; V += [(p, q, r-.34) for p, q, r in V]; g.stone('Stone', V, [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [6, 7, 3, 2]]); [g.bar((x0, s*(w/2-.12), z0+.42), (x1, s*(w/2-.12), z1+.42), .15, .12, 'granl') for s in (-1, 1)]
    for s in (-1, 1): g.box((s*L/2-.35 if s > 0 else -L/2-1.0, -w/2, -1.4), (L/2+1.0 if s > 0 else -L/2+.35, w/2, .02), m='Block', skip='-z'); [g.box((p-.10, s*(w/2-.12)-.10, z_-.05), (p+.10, s*(w/2-.12)+.10, z_+.58), m='Stone', skip='-z') for p, z_ in X[::2]]
    S.flat_floor += [(id, L/2+1, w/2, .02), *[(id, (x0, x1), w/2, (z0+z1)/2) for (x0, z0), (x1, z1) in zip(X, X[1:])]]
def cross(P, Q_):      # 두 꺾은선이 만나는 자리와 첫 선의 방향
    for a, b in zip(P, P[1:]):
        for c, d in zip(Q_, Q_[1:]):
            u, v = b[:2]-a[:2], d[:2]-c[:2]; D = u[0]*v[1]-u[1]*v[0]
            if abs(D) < 1e-9: continue
            t = ((c[0]-a[0])*v[1]-(c[1]-a[1])*v[0])/D; s = ((c[0]-a[0])*u[1]-(c[1]-a[1])*u[0])/D
            if 0 <= t <= 1 and 0 <= s <= 1: return a[0]+u[0]*t, a[1]+u[1]*t, atan2(u[1], u[0])
BR = []
for i, n in enumerate(('sang2', 'nok2', 'nok1', 'so1')):
    X = cross(nm[n].P, nm['stream'].P)
    if X: bridge(f'br{i}', *X, 5.0, 2.7); BR.append(X)
say('bridges', [tuple(round(v, 1) for v in b) for b in BR])
for x, y, a in ((86.5, -111, 1.9), (88.6, -137.5, 1.7), (118.5, -116, -1.4), (214, -137, .5), (247, -190.2, 1.75), (199, -196.6, 1.7), (170, -146.4, .7), (263.4, -160, -1.6), (233, 184.6, .3), (147, -106, 0), (189, -57, 1.6)): inst('bench', x, y, None, a)
for k, (x, y, rz) in enumerate(((210.5, -190.4, radians(190)), (163, -56, radians(200)), (252, -141.5, radians(170)))): marker(S, f'mk{k}', x, y, zat(x, y), rz)
w = nm['stream'].w/2
for x, y, z, a in along(nm['stream'].P, .9, 0): u = RR.random()*2-1; o = u*w*.9; s = .22+.5*RR.random()**2; min(hypot(x-b[0], y-b[1]) for b in BR) > 2.6 and inst(f'rock{RR.integers(4)}', x-sin(a)*o, y+cos(a)*o, z+.05+.1*s, RR.random()*6, s)
for sd in (-1, 1):
    for x, y, z, a in along(nm['stream'].P, 1.0, 0): o = sd*(w+.1+.5*RR.random()**2); s = .45+.65*RR.random()**2; min(hypot(x-b[0], y-b[1]) for b in BR) > 3.4 and inst(f'rock{RR.integers(4)}', x-sin(a)*o, y+cos(a)*o, zat(x-sin(a)*o*1.2, y+cos(a)*o*1.2)+.05*s, RR.random()*6, s)
pz = Q.POND['z']-Z0; 
for x, y in Q.pond(.45, 56): s = .30+.55*RR.random()**2; RR.random() < .86 and inst(f'rock{RR.integers(4)}', x+RR.normal()*.15, y+RR.normal()*.15, pz+.05, RR.random()*6, s)
RK = np.random.default_rng(58); q = np.stack([RK.uniform(-190, 420, 1500), RK.uniform(20, 330, 1500)], 1); q = q[np.repeat(np.arange(500), 3)]+RK.normal(size=(1500, 2))*2.2; q = q[(land.region(q) < 0) & (land.town(q[:, 0], q[:, 1]) < .1)]      # 산비탈에 드러난 바위
for (x, y), z in zip(q, land.natural(q)-Z0): s = .5+1.7*RK.random()**2.6; inst(f'rock{RK.integers(4)}', x, y, z-.12*s, RK.random()*6, s)
say('yard', {k: len(v) for k, v in S.inst.items()})
# ── 나무 자리: 길, 마당, 집, 물길을 비킨다. 경내는 드문드문한 정원, 둘레와 산은 숲
BIG = (229., -162., 16.)      # 녹지원 한가운데의 큰 반송
def trees():
    P, BAN = [], [BIG]; E = land.EDGE; r = np.random.default_rng(31); step = 6.0; X, Y = np.meshgrid(np.arange(-560, 900, step), np.arange(-300, 900, step)); q = np.stack([X.ravel(), Y.ravel()], 1)+(r.random((X.size, 2))-.5)*step*.95
    q = q[(land.region(q) < 0) & (land.town(q[:, 0], q[:, 1]) < .12)]; d = np.full(len(q), 99.)
    for i in range(0, len(q), 4000): d[i:i+4000] = np.min(np.hypot(q[i:i+4000, None, 0]-E[None, ::2, 0], q[i:i+4000, None, 1]-E[None, ::2, 1]), 1)
    garden = (q[:, 1] < -28) & (q[:, 0] > -30) & (q[:, 0] < 285) & (d < 22); far = np.hypot((q[:, 0]-130)/1.15, q[:, 1]+60); wal = np.full(len(q), 99.)
    for L in Q.WALL:
        for a, b in zip(L, L[1:]): a, b = A(*a), A(*b); t = np.clip(((q-a)@(b-a))/((b-a)@(b-a)), 0, 1); wal = np.minimum(wal, np.hypot(*(q-a-t[:, None]*(b-a)).T))
    keep = (d > np.where(garden, 2.6, 3.4)) & (wal > 2.2) & (r.random(len(q)) < np.where(garden, .42, np.clip(1.2-(far-420)/420, .30, 1))); q, d, garden = q[keep], d[keep], garden[keep]; z = land.natural(q)-Z0; n1 = land.nz(q[:, 0]/46, q[:, 1]/46)+.5; k = r.random(len(q))
    for (x, y), zz, dd, nn, kk, gd in zip(q, z, d, n1, k, garden):
        if gd: kind = 'pine' if kk < .40 else 'maple' if kk < .60 else 'cherry' if kk < .74 else 'zelkova' if kk < .86 else 'ginkgo' if kk < .92 else 'oak'; h = {'pine': 8.5, 'maple': 5.5, 'cherry': 6.5, 'zelkova': 10, 'ginkgo': 11, 'oak': 9}[kind]*(.75+.45*r.random()); h = min(h, 3.5+dd*1.0)
        else: pine = nn > .47 or zz > 120 and nn > .36; kind = 'pine' if pine and kk < .84 else 'maple' if kk < (.18 if dd > 25 else .34) else 'zelkova' if kk < .44 else 'cherry' if kk < .52 and dd < 40 else 'oak'; h = (8.5+3.6*r.random()+5*r.random()**2)*(1 if dd > 9 else .6+.045*dd); h = min(h, 5.5+dd*.9)*(1-.42*np.clip((zz-150)/140, 0, 1))
        P.append((kind, x, y, zz, h))
    put = lambda k, x, y, h: P.append((k, x, y, zat(x, y), h))
    for sd in (-1, 1):      # 정문에서 올라오는 길 양옆의 반송 줄과 그 뒤의 소나무
        for x, y, z0, a in along(nm['gate'].P, 8.6, sd*9.6):
            if -296 < y < -170 and free(x, y): BAN.append((x, y, 3.6+.9*r.random()))
        for x, y, z0, a in along(nm['gate'].P, 11.5, sd*17):
            if -290 < y < -170 and free(x, y): put('pine', x+r.normal(), y+r.normal(), 8+4*r.random())
    for u, v, h in ((-34, 50, 3.4), (34, 50, 3.4), (-41, 52, 4.2), (41, 52, 4.2), (-48, 50, 3.6), (48, 50, 3.6), (-22, 47, 2.4), (22, 47, 2.4), (-13, 45, 2.0), (13, 45, 2.0)): x, y = loc(MAIN, u, v); BAN.append((x, y, h))
    for u, v, h in ((-26, 33, 2.8), (26, 33, 2.8), (-24, 45, 3.), (24, 45, 3.), (-24, 56, 3.), (24, 56, 3.)): x, y = loc(YBG, u, v); free(x, y) and BAN.append((x, y, h))
    for x, y, h in ((188, -152, 3.2), (256.5, -166, 3.6), (184, -178, 3.0), (243, -186.6, 2.8), (122, -110, 2.6), (84, -128, 2.4), (268, -116, 2.6)): BAN.append((x, y, h))
    for x, y, h, k in ((181, -187, 9, 'maple'), (254, -152, 12, 'zelkova'), (196, -160, 7, 'maple'), (174, -172, 8, 'pine'), (257, -178, 10, 'pine'), (171, -62, 11, 'zelkova'), (147, -70, 7, 'cherry'), (155, -88, 6.5, 'maple'), (178, -58, 8, 'pine'), (148, -100, 7.5, 'cherry')): put(k, x, y, h)
    ST = [q_ for off in (8.6, -8.6) for q_ in along(nm['front'].P, 10, off)]; HY = [q_ for off in (8.2, -8.2) for q_ in along(nm['hyoja'].P, 9.5, off)]
    for L, kd in ((ST, 'zelkova'), (HY, 'ginkgo')):
        for x, y, z0, a in L:
            if min(hypot(x-Q.PLAZA['x'], y-Q.PLAZA['y'])-34, *(hypot(x-g_[0], y-g_[1]-(-14))-13 for g_ in Q.GATES.values())) > 0 and hypot(x-62, y+330) > 14 and hypot(x+103, y+331) > 16: put(kd, x, y, 8+2.5*r.random())
    ph = CITY['halls'][:, :2]; W = CITY['wall']; n = 0      # 경복궁 안의 나무
    while n < 900:
        x, y = r.uniform(-70, 450), r.uniform(-1050, -352)
        if x < -30+(-y-400)*.05*0 or x > 440: continue
        if np.min(np.hypot(ph[:, 0]-x, ph[:, 1]-y)) < 17 or y < -700 and 60 < x < 330 or 160 < x < 256 and -524 < y < -426: continue
        P.append((('pine', 'zelkova', 'maple', 'ginkgo', 'cherry')[int(r.integers(5))], x, y, zat(x, y), 7+5*r.random())); n += 1
    # 길가의 관목과 철쭉: 길턱을 따라 무리 짓는다
    e = E[(E[:, 1] < 40) & (E[:, 1] > -300) & (E[:, 3] != 7)]; q = (e[r.integers(len(e), size=1500), :2]+r.normal(size=(1500, 2))*3.2)[:, None]+r.normal(size=(1500, 4, 2))*.8; q = q.reshape(-1, 2); d = np.concatenate([np.min(np.hypot(q[i:i+3000, None, 0]-E[None, ::2, 0], q[i:i+3000, None, 1]-E[None, ::2, 1]), 1) for i in range(0, len(q), 3000)]); ok = (land.region(q) < 0) & (d > 1.0) & (land.town(q[:, 0], q[:, 1]) < .1); q = q[ok]; z = land.natural(q)-Z0
    P += [('azalea' if k < .42 else 'shrub', x, y, zz-.06, .4+.95*k2**1.6) for (x, y), zz, k, k2 in zip(q, z, r.random(len(q)), r.random(len(q)))]
    hedge = [(x, y) for u in np.arange(-27, 27.1, 1.05) if abs(u) > 5.4 for v in (40.2, 52.4) for x, y in (loc(MAIN, u, v),)]; P += [('shrub', x, y, zat(x, y), .8+.12*r.random()) for x, y in hedge]; P += [('azalea', *loc(MAIN, u+r.normal()*.2, v+r.normal()*.2), zat(*loc(MAIN, u, v)), .7+.3*r.random()) for u in np.arange(-25, 25.1, 1.5) if abs(u) > 6.4 for v in (42.4, 50.4)]
    BAN = [(x, y, zat(x, y), h) for x, y, h in BAN]; B = np.array([(b[0], b[1], b[3]) for b in BAN]); keep = [t for t in P if np.min(np.hypot(B[:, 0]-t[1], B[:, 1]-t[2])-B[:, 2]*.62) > (.4 if t[4] > 2 else 0)]; return keep, BAN
TR, BAN = trees(); say('trees', len(TR), 'bansong', len(BAN))
LIB = library(); LIB['chair'] = (chair(), None)
# ── 본채 지붕의 기와 자리: 4분의 1에서 처마부터 용마루까지. (자리, 비탈 방향, 줄 방향)
def tiles(Rf, l=.62):
    T = []; s = Rf.step
    for i in range(int(Rf.XK/s)):
        x = (i+.5)*s; y0, y1 = Rf.front0(x), Rf.ey(x); n = int((y1-y0)/l)
        for j in range(n): y = y1-(j+.5)*l; dz = (Rf.F(x, y-l/2)-Rf.F(x, y+l/2))/l; T.append((x, y, Rf.F(x, y), dz, 0, j))
    for i in range(int(Rf.YK/s)):
        y = (i+.5)*s; x0, x1 = Rf.side0(y), Rf.ex(y); n = int((x1-x0)/l)
        for j in range(n): x = x1-(j+.5)*l; dz = (Rf.G(x-l/2, y)-Rf.G(x+l/2, y))/l; T.append((x, y, Rf.G(x, y), dz, 1, j))
    return np.array(T)
TILES = tiles(S.main_roof); say('tiles', len(TILES)*4)
# ═══ 화면용 묶음
class Pack:
    def __init__(s): s.D, s.b, s.n = {}, [], 0
    def add(s, name, a, t): a = np.ascontiguousarray(np.asarray(a).astype({'f4': '<f4', 'u4': '<u4', 'u2': '<u2', 'i2': '<i2', 'i1': 'i1', 'u1': 'u1'}[t])).tobytes(); s.D[name] = [t, s.n, len(a)//int(t[1])]; a += b'\0'*(-len(a) % 4); s.b.append(a); s.n += len(a)
    def geo(s, name, g):
        out = []
        for m, (P, N, U, F) in flat(g).items():
            k = f'{name}|{m}'; sc = max(1e-3, np.abs(P).max())/32700; us = max(1e-3, np.abs(U).max())/32700; s.add(k+'|p', np.round(P/sc), 'i2'); n = N/np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True)); s.add(k+'|n', np.round(n*127), 'i1'); s.add(k+'|u', np.round(U/us), 'i2'); s.add(k+'|i', F.ravel(), 'u4' if len(P) > 65535 else 'u2'); out.append([m, float(sc), float(us)])
        return out
    def save(s, f): h = json.dumps(s.D, separators=(',', ':')).encode(); h += b' '*(-len(h) % 4); open(f, 'wb').write(gzip.compress(struct.pack('<I', len(h))+h+b''.join(s.b), 9, mtime=0)); say(os.path.basename(f), round(os.path.getsize(f)/1e6, 2), 'MB')
def web():
    W_ = OUT+'/web/src/'; p = Pack(); M = dict(chunks=[], lib={}, inst={}); r2 = lambda L: [[round(float(v), 2) for v in l] for l in L]
    for id, c in S.b.items():
        q = dict(id=id, at=[round(float(v), 4) for v in c['at']], r=c['r'], parts={})
        for k in ('body', 'lo', 'hi'):
            if c[k].b: q['parts'][k] = p.geo(f'{id}|{k}', c[k])
        M['chunks'].append(q)
    for k, (hi, lo) in LIB.items(): M['lib'][k] = [p.geo(f'lib|{k}|hi', hi), p.geo(f'lib|{k}|lo', lo) if lo else None]
    ids = list(S.b)
    for k, L in S.inst.items(): p.add('inst|'+k, [v for i, *q in L for v in (ids.index(i), *q)], 'f4'); M['inst'][k] = len(L)
    # 땅: 같은 자리의 같은 높이인 점을 합친다
    key = np.concatenate([np.round(tri.reshape(-1, 3)*100), np.repeat(reg, 3)[:, None]], 1).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); V = tri.reshape(-1, 3)[first]; V[:, 2] -= Z0; F = inv.reshape(-1, 3); n = np.zeros_like(V); fn = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); [np.add.at(n, F[:, k], fn) for k in range(3)]; n /= np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True)); rv = np.repeat(reg, 3)[first]; kd = np.array([r.kind for r in R]+[0])[rv]
    p.add('land|p', V, 'f4'); p.add('land|n', np.round(n*127), 'i1'); p.add('land|k', kd, 'u1'); p.add('land|t', np.where(rv < 0, land.town(V[:, 0], V[:, 1]), 0)*255, 'u1'); p.add('land|i', F.ravel(), 'u4'); p.add('walk|h', np.round((H-Z0+100)*100), 'u2'); p.add('walk|k', np.where(K >= 0, np.array([r.kind for r in R]+[0])[K], 0), 'u1'); M['walk'] = [GX, GY, NX, NY]
    kinds = sorted({t[0] for t in TR}); M['trees'] = kinds; p.add('trees|k', [kinds.index(t[0]) for t in TR], 'u1'); p.add('trees|p', [v for t in TR for v in (t[1]*20, t[2]*20, t[3]*20, t[4]*20)], 'i2'); M['ban'] = r2(BAN)
    M['path'] = {n: r2(np.c_[nm[n].P[:, :2], nm[n].P[:, 2]-Z0]) for n in ('gate', 'loope', 'loopw', 'cross', 'soj', 'sug', 'east', 'chim', 'chun', 'yrd', 'stream', 'trail', 'front', 'hyoja', *Q.WALKS)}; M['lamps'] = r2(lamps); M['low'] = r2(low); M['glow'] = r2(S.lamps)
    pr = lambda v: [round(float(x), 3) for x in v] if isinstance(v, tuple) else [-round(float(v), 3), round(float(v), 3)]
    M['floors'] = [['stair', *[round(float(v), 3) for v in f[1:]]] if f[0] in ('stair', 'ramp') else [f[0], *pr(f[1]), *([f[4], f[2]] if len(f) > 4 else pr(f[2])), round(float(f[3]), 3)] for f in S.flat_floor]; M['solid'] = [[f[0], *pr(f[1]), *pr(f[2]), f[3], f[4]] for f in S.solid if f[0] != 'walls@']; M['fence'] = [list(f[1:]) for f in S.solid if f[0] == 'walls@']
    M['reg'] = {n: REG[n] for n in ('bit', 'bitt', 'bitw', 'ddi', 'kyo', 'ddid', 'kyod', 'ddig', 'gdoor', 'ybwin')}; M['pond'] = Q.POND; M['shore'] = r2(Q.pond(.1, 80)); M['z0'] = Z0; M['big'] = [BIG[0], BIG[1], round(zat(*BIG[:2]), 2), BIG[2]]; M['br'] = r2(BR)
    M['tile'] = p.geo('tile', tile_piece()); p.add('tiles', TILES, 'f4'); M['tiles'] = len(TILES)
    p.add('bn', CITY['bn'], 'u1'); p.add('bv', CITY['bv'], 'i2'); p.add('bh', CITY['bh'], 'u2'); ho = CITY['ho']; bz = []; i = 0
    for n_ in CITY['bn']: v = CITY['bv'][i:i+n_]/10.; i += n_; bz.append(zat(*v.mean(0)))
    p.add('bz', bz, 'f4'); p.add('ho', np.c_[ho, [zat(x, y) for x, y in ho[:, :2]]], 'f4'); M['wall'] = r2(W); M['ppond'] = r2(CITY['pond']); M['pz'] = round(float(np.mean([zat(*q) for q in CITY['pond']])+.5), 2)
    # 서쪽과 동쪽 기슭의 집들은 지도를 옮기지 않고 임의로 세운다
    r = np.random.default_rng(77); HS = []
    for x in np.arange(-560, 1000, 15.5):
        for y in np.arange(-300, 300, 17.):
            x_, y_ = x+r.normal()*1.6, y+r.normal()*1.6
            if (x < -222 or x > 606) and land.town(x_, y_) > .55 and r.random() < .84: HS.append((x_, y_, zat(x_, y_), 9+4*r.random(), 8+3*r.random(), 5.5+5*r.random()**2, round(r.integers(4))*pi/2+.1))
    p.add('hs', HS, 'f4'); json.dump(M, open(W_+'meta.json', 'w'), separators=(',', ':'), ensure_ascii=False); p.save(W_+'scene.bin.gz')
    for n, im in TEX.items(): im.save(W_+f'tex_{n}.jpg', quality=88 if n == 'Deco' else 84, optimize=True, progressive=True)
    say('houses', len(HS), 'tex', sum(os.path.getsize(W_+f'tex_{n}.jpg') for n in TEX)//1000, 'KB meta', os.path.getsize(W_+'meta.json')//1000)
if 'web' in MODE: web()
if {'model', 'glb', 'usdz', 'blend'} & set(MODE): import export; export.run(globals())
