"""지도와 표고 원자료를 화면이 쓰는 자료(web/src/scene.bin.gz) 하나로 줄인다. 자료를 새로 받을 때만 쓴다.
  python prepare_data.py osm.json Copernicus_DSM_COG_10_N37_00_E126_00_DEM.tif Copernicus_DSM_COG_10_N37_00_E127_00_DEM.tif      (bpy가 있는 파이썬. 선을 품은 삼각형 나누기에 mathutils를 쓴다)
osm.json: Overpass API에서 [out:json];(nwr[building](B);way[highway](B);nwr[leisure](B);nwr[landuse](B);nwr[natural](B);way[waterway](B););out geom;  B = 37.5615,126.9640,37.5870,126.9900
지도 자료 (c) OpenStreetMap 기여자(ODbL). 높이나 층수가 적히지 않은 건물의 높이와 한옥인지는 자리와 크기로 어림했다.
표고: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved"""
import bpy, gzip, json, os, sys
import numpy as np
from math import *
from mathutils import Vector, geometry
from PIL import Image
from site_plan import *
Image.MAX_IMAGE_PIXELS = None; HERE = os.path.dirname(os.path.abspath(__file__)); D = [e for e in json.load(open(sys.argv[1]))['elements'] if e.get('tags')]; rg = np.random.default_rng(4); ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1)); OUT = {}
RECT = (-900, 900, -1290, 900)      # 지도 자료로 채우는 범위
def T(g): return np.array([geo(q['lon'], q['lat']) for q in g if q])
def ways(e): return [T(e['geometry'])] if e['type'] == 'way' and 'geometry' in e else [T(m['geometry']) for m in e.get('members', []) if m.get('role') != 'inner' and 'geometry' in m]
num = lambda s: float(''.join(c for c in str(s).split(';')[0] if c in '0123456789.') or 0)
def inside(P, X, Y):
    P = np.asarray(P, float); r = np.zeros(np.shape(X), bool)
    for a, b in zip(P, np.roll(P, 1, 0)): r ^= ((a[1] > Y) != (b[1] > Y)) & (X < (b[0]-a[0])*(Y-a[1])/((b[1]-a[1]) or 1e-9)+a[0])
    return r
def dist(X, Y, P):
    P = np.asarray(P, float); m = np.full(np.shape(X), 1e9)
    for a, b in zip(P[:-1], P[1:]): d = b-a; t = np.clip(((X-a[0])*d[0]+(Y-a[1])*d[1])/(d@d+1e-9), 0, 1); m = np.minimum(m, np.hypot(X-a[0]-t*d[0], Y-a[1]-t*d[1]))
    return m
def simplify(p, e):
    if len(p) < 3: return p
    a, b = p[0], p[-1]; d = b-a; L = hypot(*d); q = np.abs(d[0]*(p[:, 1]-a[1])-d[1]*(p[:, 0]-a[0]))/L if L > 1e-6 else np.hypot(*(p-a).T); i = int(q.argmax()); return np.vstack([simplify(p[:i+1], e)[:-1], simplify(p[i:], e)]) if q[i] > e else np.array([a, b])
area = lambda p: .5*float(np.sum(p[:, 0]*np.roll(p[:, 1], -1)-np.roll(p[:, 0], -1)*p[:, 1]))
def obb(p):      # 넓이가 가장 작은 네모: 중심, 각도, 반너비 둘
    best = None
    for d in np.roll(p, -1, 0)-p:
        a = atan2(d[1], d[0]); c, s = cos(a), sin(a); q = p@np.array([[c, -s], [s, c]]); lo, hi = q.min(0), q.max(0); w = (hi-lo)/2; m = (hi+lo)/2
        if best is None or w[0]*w[1] < best[0]: best = (w[0]*w[1], m[0]*c-m[1]*s, m[0]*s+m[1]*c, a, w[0], w[1])
    _, x, y, a, w, h = best; return (x, y, a, w, h) if w >= h else (x, y, a+pi/2, h, w)
PALACE = OUTER+FRONT
kx, ky = np.array(KERB).T
def height(X, Y):      # 찻길 쪽은 0, 궁궐 쪽은 GATE
    return GATE*ss(14, 58, Y-np.interp(X, np.r_[-900, -500, -400, kx, 300, 500, 620, 900], np.r_[-228, -7, -9, ky, 24, 6, 32, 200]))
# ── 건물
rnear = lambda X, Y: np.min([dist(X, Y, r['path'])-half(r) for r in ROADS], 0)
B, H, PH = [], [], []
for e in D:
    t = e['tags']
    if 'building' not in t or t['building'] in ('roof', 'construction') or e['id'] in OWN: continue
    for w in ways(e):
        if len(w) < 4: continue
        p = w[:-1] if np.allclose(w[0], w[-1]) else w; x, y = p.mean(0)
        if not (RECT[0]+8 < p[:, 0].min() and p[:, 0].max() < RECT[1]-8 and RECT[2]+8 < p[:, 1].min() and p[:, 1].max() < RECT[3]-8): continue
        p = simplify(np.vstack([p, p[:1]]), .45)[:-1]
        if len(p) < 3: continue
        A = area(p)
        if A < 0: p = p[::-1]; A = -A
        if A < 14: continue
        o = obb(p); lv, ht = num(t.get('building:levels', 0)), num(t.get('height', 0))
        if inside(PALACE, x, y):
            if y > 20 and A > 24 and A/(4*o[3]*o[4]) > .6 and not (abs(x) < 14 and y < 330 and y > 90) and hypot(x+93.7, y-418) > 14: PH.append((*o, 2.7+min(2.4, o[4]*.16)))
            continue
        if inside(PLAZA, x, y) or rnear(x, y) < 3 or np.min(rnear(p[:, 0], p[:, 1])) < .5 or -70 < x < 62 and -640 < y < -500 and A < 400 and x > -20: continue
        south = y < -60; old = (x > 225 and y > 40) or (x < -300 and y > -40); hanok = t['building'] in ('house', 'yes', 'detached', 'residential') and old and ht == 0 and lv <= 1 and A < 330 and rg.random() < (.8 if x > 0 and y > 120 else .42)      # 북촌과 서촌
        if ht == 0: ht = lv*3.6+1 if lv else (7+rg.random()*6+min(50, A*.02)*(.5+rg.random()) if south else 6+rg.random()*5+min(7, A*.008))
        if hanok and A/(4*o[3]*o[4]) > .8 and o[4] > 1.6: H.append((*o, 2.7+rg.random()*.7))
        else: B.append((p, ht))
print('건물', len(B), '한옥', len(H), '궁궐 전각', len(PH), '높은 것', sorted(round(h) for _, h in B)[-8:])
OUT['bn'] = np.array([len(p) for p, _ in B], 'u1'); OUT['bv'] = np.round(np.concatenate([p for p, _ in B])*10).astype('i2'); OUT['bh'] = np.array([h*10 for _, h in B], 'u2'); OUT['ho'] = np.array(H, 'f4'); OUT['ph'] = np.array(PH, 'f4')
# ── 땅: 찻길과 광장을 오려 낸 삼각형들. 종류 0 보도블록, 1 골목, 2 풀밭, 3 궁궐의 흙마당, 4 물
V, E = [], []
def ring(P, close=True):
    k = len(V); V.extend(tuple(q) for q in P); E.extend((k+i, k+i+1) for i in range(len(P)-1)); E.extend([(k+len(P)-1, k)] if close else [])
def side(P, o):      # 꺾은선을 왼쪽으로 o만큼 옮긴다
    P = np.asarray(P, float); d = np.diff(P, axis=0); d /= np.hypot(*d.T)[:, None]; n = np.stack([-d[:, 1], d[:, 0]], 1); m = np.vstack([n[:1], n[:-1]+n[1:], n[-1:]]); m /= np.maximum((m*np.vstack([n[:1], n[1:], n[-1:]])).sum(1), .3)[:, None]; return P+m*o
def dense(P, s):
    r = [np.asarray(P[0], float)]
    for a, b in zip(P, P[1:]): a, b = np.array(a, float), np.array(b, float); n = max(1, ceil(hypot(*(b-a))/s)); r += [a+(b-a)*i/n for i in range(1, n+1)]
    return np.array(r)
CUT = 2.4      # 보도 밑으로 이만큼 들어간 곳에서 땅이 끝난다
ex = lambda P: np.vstack([P[:1]+(P[:1]-P[1:2])/np.hypot(*(P[1]-P[0]))*6, P, P[-1:]+(P[-1:]-P[-2:-1])/np.hypot(*(P[-1]-P[-2]))*6])
x0, x1, y0, y1 = RECT; bx, by = np.arange(x0, x1+1, 100), np.linspace(y0, y1, 22); ring([(x, y0) for x in bx]+[(x1, y) for y in by[1:]]+[(x, y1) for x in bx[::-1][1:]]+[(x0, y) for y in by[::-1][1:-1]])
for r in ROADS: P = ex(np.array(r['path'], float)); h = half(r)+CUT; ring(np.vstack([side(P, h), side(P, -h)[::-1]]))
def shrink(P, o): Q = np.asarray(P, float); return side(np.vstack([Q[-1:], Q, Q[:1]]), o)[1:-1]
hole = shrink(PLAZA, (.2 if area(np.array(PLAZA)) > 0 else -.2)); ring(hole); ring(PALACE)
W = dict(residential=2.8, living_street=2.5, service=1.9, tertiary=3.6, secondary=4.6, primary=5, unclassified=2.6); minor = []
for e in D:
    t = e['tags']; k = t.get('highway', '').replace('_link', '')
    if k not in W or t.get('tunnel') or t.get('service') == 'parking_aisle' or str(t.get('layer', '0')).startswith('-') or '지하' in t.get('name', ''): continue
    for w in ways(e):
        if len(w) < 2: continue
        p = simplify(w, .6); m = dense(p, 12); d = np.min([dist(m[:, 0], m[:, 1], r['path'])-half(r) for r in ROADS], 0)
        if (d < 1.5).mean() > .6 or k == 'primary' and (d < 9).mean() > .5: continue      # 큰길의 다른 차로
        if inside(PLAZA, *m.T).mean() > .3 or inside(PALACE, *m.T).any() or not ((m[:, 0] > x0+4) & (m[:, 0] < x1-4) & (m[:, 1] > y0+4) & (m[:, 1] < y1-4)).all(): continue
        minor.append((p, W[k]+(1.5 if num(t.get('lanes', 0)) > 1 and k in ('tertiary',) else 0)))
for p, h in minor: ring(np.vstack([side(p, h), side(p, -h)[::-1]]))
green = [np.array(PARK, float)]
for e in D:
    t = e['tags']
    if t.get('leisure') in ('park', 'garden') or t.get('landuse') in ('grass', 'forest', 'village_green', 'recreation_ground') or t.get('natural') in ('wood', 'grassland'):
        for w in ways(e):
            if len(w) > 3 and 120 < abs(area(w)) < 60000 and not inside(PLAZA, *w.T).any() and not inside(PALACE, *w.T).any() and x0+5 < w[:, 0].min() and w[:, 0].max() < x1-5 and y0+5 < w[:, 1].min() and w[:, 1].max() < y1-5: green.append(simplify(w, .8)[:-1])
[ring(g) for g in green]; stream = np.array([(208, -742), (330, -744), (430, -747), (570, -750), (690, -754), (780, -776), (898, -800)], float); sw = np.vstack([side(stream, 7), side(stream, -7)[::-1]]); ring(sw)
gx, gy = np.meshgrid(np.arange(-236, 240, 9.), np.arange(-72, 60, 7.)); V.extend(zip(gx.ravel(), gy.ravel()))
gx, gy = np.meshgrid(np.arange(-880, 890, 60.), np.arange(-230, 260, 20.)); q = np.abs(gx) > 240; V.extend(zip(gx[q], gy[q]))
v, _, f, *_ = geometry.delaunay_2d_cdt([Vector(map(float, p)) for p in V], E, [], 0, 1e-3); v = np.array([tuple(p) for p in v]); f = np.array([t for t in f if len(t) == 3]); c = v[f].mean(1); X, Y = c.T
keep = (X > x0) & (X < x1) & (Y > y0) & (Y < y1) & ~inside(hole, X, Y)
for r in ROADS: P = ex(np.array(r['path'], float)); h = half(r)+CUT; keep &= ~inside(np.vstack([side(P, h), side(P, -h)[::-1]]), X, Y)
k = np.zeros(len(f), int); pal = inside(PALACE, X, Y)
for g in green: k[inside(g, X, Y)] = 2
for p, h in minor: k[dist(X, Y, p) < h+.01] = 1
k[inside(sw, X, Y)] = 4; k[pal] = 3; f, k = f[keep], k[keep]; a = v[f]; s = np.cross(a[:, 1]-a[:, 0], a[:, 2]-a[:, 0]); ok = np.abs(s) > .02; f, k, s = f[ok], k[ok], s[ok]; f[s < 0] = f[s < 0][:, ::-1]
key, idx = np.unique(f.ravel()*8+np.repeat(k, 3), return_inverse=True); gv = v[key//8]; print('땅 삼각형', len(f), '점', len(gv), '골목', len(minor), '풀밭', len(green))
OUT['gv'] = np.round(gv*20).astype('i2'); OUT['gk'] = (key % 8).astype('u1'); OUT['gi'] = idx.astype('u2' if len(gv) < 65536 else 'u4')
OUT['pn'] = np.array([len(g) for g in green], 'u1'); OUT['pv'] = np.round(np.concatenate(green)*10).astype('i2')
# ── 산과 먼 땅
j0, j1, i0, i1 = 900, 2300, 2300, 4400
G0 = np.concatenate([np.array(Image.open(p).crop((0, j0, 3600, j1))) for p in sys.argv[2:4]], 1)[:, i0:i1].astype(float)
def rank(a, r, fn):
    for ax in (0, 1): b = np.pad(a, [(r, r) if i == ax else (0, 0) for i in (0, 1)], 'edge'); a = fn(np.stack([np.take(b, np.arange(q, q+a.shape[ax]), ax) for q in range(2*r+1)]), 0)
    return a
def blur(a, s):
    r = int(3*s+1); w = np.exp(-.5*(np.arange(-r, r+1)/s)**2); w /= w.sum()
    for ax in (0, 1): a = np.apply_along_axis(lambda q: np.convolve(np.pad(q, r, 'edge'), w, 'valid'), ax, a)
    return a
low = blur(rank(rank(G0, 3, np.min), 3, np.max), 1.3); rel = rank(low, 8, np.max)-rank(low, 8, np.min); m = np.maximum(ss(30, 75, rel), ss(110, 160, low)); G = low*(1-m)+(G0-8)*m
def sample(A, X, Y):      # 모델 좌표 -> 경위도 -> 30m 격자
    c, s = cos(R), sin(R); e, n = X*c+Y*s, -X*s+Y*c; fx = np.clip((O[0]+e/KX/K-126)*3600-i0, 1, A.shape[1]-3); fy = np.clip((38-O[1]-n/KY/K)*3600-j0, 1, A.shape[0]-3); i, j = fx.astype(int), fy.astype(int); u, w = fx-i, fy-j; t = 0; q = lambda t: (-.5*t+t*t-.5*t**3, 1-2.5*t*t+1.5*t**3, .5*t+2*t*t-1.5*t**3, -.5*t*t+.5*t**3)
    for a, wa in enumerate(q(w)):
        for b, wb in enumerate(q(u)): t = t+wa*wb*A[j+a-1, i+b-1]
    return t
z0 = float(sample(low, np.array([0.]), np.array([-30.]))[0]); print('광화문 앞 표고', round(z0, 1), 'm')
def lines(a, b, lo, hi, fine, far): 
    r = list(np.arange(a, b+1, fine)); s = fine
    while r[-1] < hi: s = min(far, s*1.18); r.append(r[-1]+s)
    s = fine
    while r[0] > lo: s = min(far, s*1.18); r.insert(0, r[0]-s)
    return np.array(r)
tx = np.unique(np.r_[lines(-2580, 2580, -8000, 8000, 40, 420), -900, 900]); ty = np.unique(np.r_[lines(-1290, 900, -7000, 900, 36.5*2, 420), np.arange(940, 3700, 40), lines(3700, 3701, 3700, 11500, 40, 300)]); tx = np.unique(np.round(tx, 1)); ty = np.unique(np.round(ty, 1)); X, Y = np.meshgrid(tx, ty)
def far_h(X, Y): o = np.hypot(np.maximum(0, np.maximum(x0-X, X-x1)), np.maximum(0, np.maximum(y0-Y, Y-y1))); return height(X, Y)+(sample(G, X, Y)-z0-GATE)*ss(0, 520, o)
Z = far_h(X, Y); print('먼 땅', Z.shape, '높은 곳', round(Z.max())); OUT['tx'] = tx.astype('f4'); OUT['ty'] = ty.astype('f4'); OUT['tz'] = np.round(Z*10).astype('i2')
gz = np.hypot(*np.gradient(sample(low, X, Y), ty, tx)); F = []      # 지도 밖의 집들
for _ in range(26000):
    a, r = rg.random()*2*pi, 900+5200*rg.random()**.8; x, y = r*cos(a), -200+r*sin(a)
    if x0-14 < x < x1+14 and y0-14 < y < y1+14: continue
    i, j = min(len(tx)-1, np.searchsorted(tx, x)), min(len(ty)-1, np.searchsorted(ty, y)); z = float(far_h(np.array([x]), np.array([y]))[0])
    if z > 62 or gz[j, i] > .13: continue
    n = .5+.5*sin(x*.0031+2*sin(y*.0017))*cos(y*.0027+x*.0011); tall = rg.random() < (.05+.22*n**3)*(y < 0); w = rg.uniform(7, 14)*(1.9 if tall else 1); F.append((x, y, z, w, w*rg.uniform(.7, 1.6), rg.uniform(30, 95) if tall else rg.uniform(6, 17), (.2*sin(x*.002)+.3*cos(y*.0016))+pi/2*rg.integers(2)))
print('먼 집', len(F)); OUT['fb'] = np.array(F, 'f4')
head, buf = dict(site=dict(roads=ROADS, cross=CROSS, plaza=PLAZA, haechi=HAECHI, pit=PIT, beds=BEDS, lawn=LAWN, park=PARK, outer=OUTER, front=FRONT, kerb=KERB, subway=SUBWAY, ramp=[RAMP_V, RAMP_W, RAMP_E, NSTEP, RISE, TREAD], pitz=PIT_Z, p0=P0, tilt=TILT, king=KING, gate=GATE)), b''
for n, a in OUT.items(): buf += b'\0'*(-len(buf) % 4); t = {'uint8': 'u1', 'int8': 'i1', 'uint16': 'u2', 'int16': 'i2', 'uint32': 'u4', 'int32': 'i4', 'float32': 'f4'}[str(a.dtype)]; head[n] = [t, len(buf), int(a.size)]; buf += a.tobytes()
j = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode(); j += b' '*(-len(j) % 4); raw = np.array([len(j)], '<u4').tobytes()+j+buf
os.makedirs(HERE+'/web/src', exist_ok=True); open(HERE+'/web/src/scene.bin.gz', 'wb').write(gzip.compress(raw, 9, mtime=0)); print('scene.bin.gz', os.path.getsize(HERE+'/web/src/scene.bin.gz'))
