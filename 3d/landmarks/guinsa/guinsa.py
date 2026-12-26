"""구인사 전체 풍경: SIGN_FONT=글꼴.otf python guinsa.py [web|model]
필요한 것: bpy 4.5, numpy, Pillow. 만드는 것: guinsa.glb, guinsa.blend, guinsa.usdz, web/src 의 scene.bin.gz, meta.json, tex_*.jpg
좌표: 1 단위 = 1m, x 동쪽, y 북쪽, z 위(해발 400m가 0). 원점 북위 37.0320도 동경 128.4800도"""
import bpy, sys, os, time, json, gzip, struct
OUT = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, OUT)
import layout as Q
from inside import *
import land
MODE = sys.argv[1:] or ['web', 'model']; T0 = time.time(); say = lambda *a: print(*a, round(time.time()-T0, 1), 's', flush=True)
S = Scene()
for b in Q.BUILD: building(S, b)
daebeoptang(S, Q.HALL); daejosajeon(S, Q.DAEJO); cheonwangmun(S, Q.CHEON); iljumun(S, Q.ILJU); jonggak(S, Q.BELL); corridor(S, 'bridge', (46, 41.5), (63.5, 29), 4, 460., 459.4, 447-Z0); corridor(S, 'bridge2', (63.4, 29.4), (61, 18), 3.4, 459.4, 459.2, 447-Z0)
pagoda(S, Q.PAGODA); small_pagoda(S, Q.PAGODA2, S.b['seolseon']['at'][2]+S.b['seolseon']['deck']); stupa(S, Q.STUPA); daejo_in(S); seolbeop_in(S); say('halls')
# ── 땅
tri, reg, walls = land.build(); R = land.R; H, K = land.raster(tri, reg, -170, -350, 500, 1050, 1.); say('land', len(tri), len(walls))
def zat(x, y): j, i = int(round(y+350)), int(round(x+170)); return H[min(1049, max(0, j)), min(499, max(0, i))]-Z0 if 0 <= i < 500 and 0 <= j < 1050 else float(land.natural([(x, y)])[0])-Z0
c = S.chunk('walls', 0, 0, 0, 0); c['r'] = 2000; g = c['body']; LOWK = {'stream', 'stream2'}; NORAIL = {'up1', 'up2', 'up3', 'up4', 'trail', 'stream', 'stream2', 'gatewalk'}
for p, q, lo, hi, up, dn in walls:      # 축대와 길턱. 아래에서 보아 왼쪽이 안쪽
    l0, l1, h0, h1 = lo[0]-Z0, lo[1]-Z0, hi[0]-Z0, hi[1]-Z0; d = max(h0-l0, h1-l1); a, b = (*p, 0.), (*q, 0.); L = hypot(q[0]-p[0], q[1]-p[1])
    if L < .02: continue
    nx, ny = -(q[1]-p[1])/L, (q[0]-p[0])/L; m = 'Block' if d > .7 else 'Stone'; s = 3.0; u0 = (p[0]*abs(ny)+p[1]*abs(nx)); u1 = (q[0]*abs(ny)+q[1]*abs(nx)); bt = .10*min(1, d/3)      # 밑이 조금 나온 축대. 모퉁이에 틈이 없게 밑을 옆으로도 늘린다
    ex, ey = ny*bt, -nx*bt; P = [(p[0]-nx*bt-ex, p[1]-ny*bt-ey, l0-.25), (q[0]-nx*bt+ex, q[1]-ny*bt+ey, l1-.25), (q[0], q[1], h1), (p[0], p[1], h0)]; un = up >= 0 and R[up].kind != 3; g.quad(m, P, [(u0/s, P[0][2]/s), (u1/s, P[1][2]/s), (u1/s, h1/s), (u0/s, h0/s)])
    if d > .5 and (dn < 0 or R[dn].name not in LOWK):      # 갓돌
        t, w = .16, .38; V = [(p[0]-nx*.06, p[1]-ny*.06, h0-.02), (q[0]-nx*.06, q[1]-ny*.06, h1-.02), (q[0]+nx*w, q[1]+ny*w, h1-.02), (p[0]+nx*w, p[1]+ny*w, h0-.02)]; V += [(x, y, z+t) for x, y, z in V]; g.stone('Stone', V, [[0, 1, 5, 4], [4, 5, 6, 7], [2, 3, 7, 6]])
    if up >= 0 and R[up].rail and d > .9 and L > .8 and (dn < 0 or R[dn].name not in NORAIL): n = max(1, round(L/1.6)); rz = atan2(q[1]-p[1], q[0]-p[0]); kind = 'railr' if R[up].name in ('lane', 'side', 'court') else 'railw'; [S.put('walls', kind, p[0]+nx*.16+(q[0]-p[0])*i/n, p[1]+ny*.16+(q[1]-p[1])*i/n, h0+(h1-h0)*i/n+.13, rz, L/n/RAIL) for i in range(n)]
for r in R:      # 돌계단: 비탈이 급한 길에 디딤돌을 얹는다
    if r.kind == 5 and hasattr(r, 'w'):
        P = r.P; run = None
        for a, b in zip(P, P[1:]):
            if abs(b[2]-a[2])/max(.01, hypot(b[0]-a[0], b[1]-a[1])) > .19: stairs(g, (a[0], a[1], a[2]-Z0+.02), (b[0], b[1], b[2]-Z0+.02), r.w-.06, m='Stone', rise=.17)
RR = np.random.default_rng(12); inst = lambda k, x, y, z=None, rz=0., s=1.: S.put('walls', k, x, y, zat(x, y) if z is None else z, rz, s)
# 장독대, 석등, 비석, 길가 등, 볼라드, 꽃담, 계곡의 바위
def jars(x0, y0, ang, nx, ny, st=.98, z=None): c_, s_ = cos(radians(ang)), sin(radians(ang)); [inst('jar', x0+(i*c_-j*s_)*st, y0+(i*s_+j*c_)*st, z, RR.random()*6, .82+.35*RR.random()) for i in range(nx) for j in range(ny) if RR.random() > .06]
jars(34.5, 5.5, 47, 12, 4); jars(24.5, -21, 88, 9, 3); jars(49, -15, -8, 9, 5); jars(25, 7.8, 47, 2, 2)
dj = S.b['daejo']['at']
for u in (-7.2, 7.2): X = place(S.b['daejo'], (u, 17.5, -1.7)); inst('seokdeung', X[0], X[1], 516-Z0, X[3])
for i, u in enumerate((-13.5, -16.8, 13.5, 16.8)): X = place(S.b['daejo'], (u, 11.5+(i % 2)*1.2, -1.7)); inst('stele', X[0], X[1], 516-Z0, X[3])
[inst('seokdeung', x, y, None, 0) for x, y in ((74.2, 58.5), (75, 73.5), (165.6, 356.8), (152.4, 353.2))] if 0 else [inst('seokdeung', x, y) for x, y in ((78.6, 59.5), (79, 72.6))]
def along(P, w, st, off):      # 길을 따라 st 마다, 가운데에서 off 만큼 비킨 자리
    P = np.asarray(P); s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]); u = np.arange(st/2, s[-1], st); X = np.stack([np.interp(u, s, P[:, k]) for k in range(3)], 1); d = np.stack([np.interp(u+.5, s, P[:, k])-np.interp(u-.5, s, P[:, k]) for k in range(2)], 1); d /= np.hypot(*d.T)[:, None]; return [(x-dy*off, y+dx*off, z-Z0, atan2(dy, dx)) for (x, y, z), (dx, dy) in zip(X, d)]
nm = {r.name: r for r in R}; lamps = []
for n, st, off in (('road', 21, 3.4), ('low', 22, 3.4), ('lane', 13, -1.95), ('gatewalk', 14, 1.9)): lamps += [(x, y, z) for x, y, z, _ in along(nm[n].P, 0, st, off)]
lamps += [(x, y, 516-Z0) for x, y in ((-62, -168), (-30, -178), (-31, -205), (-50, -240), (-86, -208), (-74, -250))]+[(x, y, 458-Z0) for x, y in ((51, 12), (47, -24), (62, -20), (26, -11))]+[(66, 556, zat(66, 556)), (100, 556, zat(100, 556)), (102, 492, zat(102, 492))]
[inst('lamp', x, y, z) for x, y, z in lamps]
for x, y, z, rz in along(nm['road'].P[86:104], 0, 2.2, 3.35) if 0 else [q for q in along(nm['road'].P, 0, 2.4, -3.45) if 205 < q[1] < 262]: inst('bollard', x, y, z)
def dam(P, z=None):      # 꽃담: 점을 잇는 선을 따라
    for a, b in zip(P, P[1:]): L = hypot(b[0]-a[0], b[1]-a[1]); n = max(1, round(L/2)); rz = atan2(b[1]-a[1], b[0]-a[0]); [inst('dam', a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n, min(zat(a[0]+(b[0]-a[0])*(i+.5)/n, a[1]+(b[1]-a[1])*(i+.5)/n), 1e9) if z is None else z, rz, L/n/2) for i in range(n)]
dam([(-86.5, -252.5), (-59, -256.5)], 516-Z0); dam([(-125, -246), (-113, -211.5), (-95, -205.2)], 516-Z0) if 0 else None; dam([(68, -13), (87, -28)], None)
for n in ('stream', 'stream2'):      # 물길 가운데의 작은 바위와 양쪽 기슭의 큰 바위
    w = nm[n].w/2
    for x, y, z, a in along(nm[n].P, 0, .8, 0): u = RR.random()*2-1; o = u*w*.95; s = .35+.65*RR.random()**2; inst(f'rock{RR.integers(4)}', x-sin(a)*o, y+cos(a)*o, z+.10+.1*s, RR.random()*6, s)
    for sd in (-1, 1):
        for x, y, z, a in along(nm[n].P, 0, 1.0, 0): o = sd*(w+.15+.8*RR.random()**2); s = .75+.95*RR.random()**2; inst(f'rock{RR.integers(4)}', x-sin(a)*o, y+cos(a)*o, z+.15+.45*RR.random()+max(0, abs(o)-w-.4)*.5, RR.random()*6, s)
# 비탈에 드러난 바위: 물길과 길 가까이에 몇 개씩 무리 지어 반쯤 묻는다
RK = np.random.default_rng(58); e = land.EDGE; q = e[RK.integers(len(e), size=260), :2]+RK.normal(size=(260, 2))*8; q = (q[:, None]+RK.normal(size=(260, 4, 2))*1.5).reshape(-1, 2); dd = np.min(np.stack([np.hypot(q[:, 0]-a[0], q[:, 1]-a[1]) for a in e[::2]]), 0); q = q[(land.region(q) < 0) & (dd > 1.6)]
for (x, y), z in zip(q, land.natural(q)-Z0): s = .35+1.15*RK.random()**2.6; inst(f'rock{RK.integers(4)}', x, y, z-.10*s, RK.random()*6, s)
say('yard', {k: len(v) for k, v in S.inst.items()})
# ── 나무 자리: 길, 마당, 집, 물길을 비킨다
def trees():
    P = []; E = land.EDGE; r = np.random.default_rng(31); step = 5.7; X, Y = np.meshgrid(np.arange(-300, 440, step), np.arange(-430, 760, step)); q = np.stack([X.ravel(), Y.ravel()], 1)+(r.random((X.size, 2))-.5)*step*.95
    d = np.min(np.stack([np.hypot(q[:, 0]-e[0], q[:, 1]-e[1]) for e in E[::2]]), 0); inside = land.region(q) >= 0; far = np.hypot(q[:, 0]-90, (q[:, 1]-120)*.62); keep = ~inside & (d > 3.4) & (r.random(len(q)) < np.clip(1.25-(far-260)/300, .34, 1)); q, d = q[keep], d[keep]; z = land.natural(q)-Z0; al = z+400
    n1 = land.nz(q[:, 0]/46, q[:, 1]/46)+.5; k = r.random(len(q))
    for (x, y), zz, dd, nn, kk, aa in zip(q, z, d, n1, k, al): pine = nn > .56 or aa > 540 and nn > .42; kind = 'pine' if pine and kk < .82 else 'maple' if kk < (.24 if dd > 25 else .42) else 'zelkova' if kk < .52 else 'cherry' if kk < .56 and dd < 40 else 'oak'; h = (8.5+4*r.random()+6*r.random()**2)*(1 if dd > 9 else .55+.05*dd); P.append((kind, x, y, zz, min(h, 5.5+dd*.9)))
    for x, y, h, k in ((56, -16, 6.5, 'pine'), (59, -19, 5, 'pine'), (64, -22, 6, 'maple'), (-36, -205, 5, 'pine'), (-42, -222, 5.5, 'pine'), (-60, -254, 4.5, 'pine'), (-75, -178, 4.5, 'pine'), (81, 77, 6, 'cherry'), (84, 55, 5, 'maple'), (103, 520, 6, 'zelkova'), (103, 505, 6.5, 'zelkova'), (103.5, 535, 6, 'zelkova'), (70, 480.5, 6, 'ginkgo'), (165, 372, 9, 'pine'), (145, 366, 8, 'pine'), (176, 300, 6, 'maple')): P.append((k, x, y, zat(x, y), h))
    # 길가의 관목(수국 자리)과 철쭉
    fl = []
    for n, off, st in (('road', 4.9, 2.6), ('road', -4.9, 3.4), ('lane', 3.3, 1.9), ('gatewalk', 3.0, 1.8), ('gatewalk', -3., 2.0), ('up1', 5.4, 2.)):
        for x, y, z0, _ in along(nm[n].P, 0, st, off):
            x += r.normal()*.5; y += r.normal()*.5; z = zat(x, y)
            if land.region([(x, y)])[0] < 0 and abs(z-z0) < 3.4: fl.append((x, y, z, .8+.5*r.random())) if r.random() < .62 else P.append(('azalea' if r.random() < .6 else 'shrub', x, y, z, .8+.7*r.random()))
    # 길가 비탈의 덤불
    e = E[(E[:, 3] != 3)]; q = (e[r.integers(len(e), size=1300), :2]+r.normal(size=(1300, 2))*5.5)[:, None]+r.normal(size=(1300, 4, 2))*.85; q = q.reshape(-1, 2);      # 네 포기씩 크기가 다르게 무리 짓는다
    d = np.min(np.stack([np.hypot(q[:, 0]-a[0], q[:, 1]-a[1]) for a in E[::2]]), 0); ok = (land.region(q) < 0) & (d > 1.3); q = q[ok]; z = land.natural(q)-Z0
    P += [('azalea' if k < .22 else 'shrub', x, y, zz-.08, .35+1.25*k2**1.8) for (x, y), zz, k, k2 in zip(q, z, r.random(len(q)), r.random(len(q)))]
    return P, fl
TR, FL = trees(); say('trees', len(TR), 'flowers', len(FL))
LIB = library(); LIB['cushion0'], LIB['cushion1'] = (cushion(0), None), (cushion(1), None)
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
    W = OUT+'/web/src/'; p = Pack(); M = dict(chunks=[], lib={}, inst={})
    for id, c in S.b.items():
        q = dict(id=id, at=[round(v, 4) for v in c['at']], r=c['r'], parts={})
        for k in ('body', 'lo', 'hi'):
            if c[k].b: q['parts'][k] = p.geo(f'{id}|{k}', c[k])
        M['chunks'].append(q)
    for k, (hi, lo) in LIB.items(): M['lib'][k] = [p.geo(f'lib|{k}|hi', hi), p.geo(f'lib|{k}|lo', lo) if lo else None]
    ids = list(S.b)
    for k, L in S.inst.items(): p.add('inst|'+k, [v for i, *q in L for v in (ids.index(i), *q)], 'f4'); M['inst'][k] = len(L)
    # 땅: 같은 자리의 같은 높이인 점을 합친다
    key = np.concatenate([np.round(tri.reshape(-1, 3)*100), np.repeat(reg, 3)[:, None]], 1).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); V = tri.reshape(-1, 3)[first]; V[:, 2] -= Z0; F = inv.reshape(-1, 3); n = np.zeros_like(V); fn = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); [np.add.at(n, F[:, k], fn) for k in range(3)]; n /= np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True)); kd = np.array([r.kind for r in R]+[0])[np.repeat(reg, 3)[first]]
    p.add('land|p', V, 'f4'); p.add('land|n', np.round(n*127), 'i1'); p.add('land|k', kd, 'u1'); p.add('land|i', F.ravel(), 'u4'); h = np.round((H-Z0+100)*100); p.add('walk|h', h, 'u2'); p.add('walk|k', np.where(K >= 0, np.array([r.kind for r in R]+[0])[K], 0), 'u1'); M['walk'] = [-170, -350, 500, 1050]
    kinds = sorted({t[0] for t in TR}); M['trees'] = kinds; p.add('trees|k', [kinds.index(t[0]) for t in TR], 'u1'); p.add('trees|p', [v for t in TR for v in (t[1]*20, t[2]*20, t[3]*20, t[4]*20)], 'i2'); p.add('flowers', [v for f in FL for v in f], 'f4')
    M['path'] = {n: np.round(np.c_[nm[n].P[:, :2], nm[n].P[:, 2]-Z0], 2).tolist() for n in ('low', 'road', 'gatewalk', 'up1', 'lane', 'up2', 'up3', 'up4', 'side', 'stream', 'stream2', 'trail')}; M['lamps'] = [[round(float(v), 2) for v in l] for l in lamps]; M['glow'] = [[round(float(v), 2) for v in l] for l in S.lamps]
    fix = lambda v: [round(float(x), 3) for x in v] if isinstance(v, (tuple, list)) else round(float(v), 3)
    M['floors'] = [[f[0], *[fix(v) for v in f[1:]]] for f in S.flat_floor]; M['solid'] = [[f[0], *[fix(v) for v in f[1:]]] for f in S.solid]; M['reg'] = {n: REG[n] for n in ('win', 'win2', 'win3', 'winl', 'glassdoor')}; M['names'] = {b['id']: b['name'] for b in Q.BUILD}
    json.dump(M, open(W+'meta.json', 'w'), separators=(',', ':'), ensure_ascii=False); p.save(W+'scene.bin.gz')
    for n, im in TEX.items(): im.save(W+f'tex_{n}.jpg', quality=88 if n == 'Deco' else 84, optimize=True, progressive=True)
    say('tex', sum(os.path.getsize(W+f'tex_{n}.jpg') for n in TEX)//1000, 'KB meta', os.path.getsize(W+'meta.json')//1000)
if 'web' in MODE: web()
if {'model', 'glb', 'usdz', 'blend'} & set(MODE): import export; export.run(globals())
