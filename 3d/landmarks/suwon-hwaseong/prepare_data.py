"""표고와 지도 원본을 모델이 쓰는 작은 파일(data/hwaseong.npz)로 줄인다. 원본을 다시 받을 때만 필요하다.
  python prepare_data.py <원본 폴더>
원본 폴더: Copernicus_DSM_COG_10_N37_00_E126_00_DEM.tif, ..._E127_00_DEM.tif (https://copernicus-dem-30m.s3.amazonaws.com),
  osm1~osm3.json (Overpass API. 1: 성벽, 유적, 물, 숲, 공원, 봉우리  2: 길  3: 건물. 북위 37.262~37.302도, 동경 126.990~127.040도)
표고: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
지도: (c) OpenStreetMap contributors, ODbL 1.0
좌표: x 동쪽, y 북쪽 [m], 원점 북위 37.2850도 동경 127.0140도, 높이는 해발 [m]"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
Image.MAX_IMAGE_PIXELS = None
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); LAT, LON = 37.2850, 127.0140; KX, KY = 111320*math.cos(math.radians(LAT)), 110980
dem = np.concatenate([np.array(Image.open(f'{SRC}/Copernicus_DSM_COG_10_N37_00_E{k}_00_DEM.tif')) for k in (126, 127)], 1).astype(np.float64)
E = {}
for i in (1, 2, 3):
    for e in json.load(open(f'{SRC}/osm{i}.json'))['elements']: E[(e['type'], e['id'])] = e
P = lambda g: [((q['lon']-LON)*KX, (q['lat']-LAT)*KY) for q in g]
way = lambda i: P(E[('way', i)]['geometry'])

# ── 땅: 표고 자료에는 건물과 나무 꼭대기가 섞여 있다. 평지는 주변의 낮은 곳을 따르고, 나무가 덮인 팔달산은 나무 키만큼 낮춘다
def blur(a, s):
    r = int(3*s+1); k = np.exp(-.5*(np.arange(-r, r+1)/s)**2); k /= k.sum()
    for ax in (0, 1): b = np.pad(a, [(r, r) if i == ax else (0, 0) for i in (0, 1)], 'edge'); a = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), ax, b)
    return a
def rank(a, r, f): b = np.pad(a, r, 'edge'); return f(np.stack([b[r+i:b.shape[0]-r+i, r+j:b.shape[1]-r+j] for i in range(-r, r+1) for j in range(-r, r+1)]), 0)
j0, j1, i0, i1 = 2100, 3100, 3080, 4240; D = dem[j0:j1, i0:i1]      # 원본에서 쓰는 창
low = blur(rank(rank(D, 1, np.min), 1, np.max), 1.1); hill = blur(D, .7); w = np.clip((blur(D, 1.5)-62)/22, 0, 1); w = w*w*(3-2*w); G = low*(1-w)+(hill-9.5)*w
def sample(A, x, y):
    fx = np.clip((LON+x/KX-126)*3600-i0, 1, A.shape[1]-3); fy = np.clip((38-LAT-y/KY)*3600-j0, 1, A.shape[0]-3); i, j = fx.astype(int), fy.astype(int); u, v = fx-i, fy-j; s = 0
    c = lambda t: (-.5*t+t*t-.5*t**3, 1-2.5*t*t+1.5*t**3, .5*t+2*t*t-1.5*t**3, -.5*t*t+.5*t**3)      # 캣멀롬
    for a, wa in enumerate(c(v)):
        for b, wb in enumerate(c(u)): s = s+wa*wb*A[j+a-1, i+b-1]
    return s
ground = lambda x, y: sample(G, np.asarray(x, float), np.asarray(y, float))

# ── 성벽: OpenStreetMap의 선은 치성의 돌출부까지 그려져 있다. 돌출부의 꼭짓점을 빼고 원래 성벽선만 남긴다. 진행 방향의 왼쪽이 성 밖
BUMP = [(31.2, -851.4), (36.9, -851), (-76.2, -867.8), (-70.2, -866.2), (-278, -821.9), (-274.4, -823.9), (-367.3, -669.9), (-366.4, -675.6), (-391.9, -380.1), (-389.1, -384.4), (-464.8, -275.9), (-462.8, -281.7), (-514.9, -133.9), (-515.6, -138.6),
        (-392.6, 96.2), (-398.8, 93.4), (-396, 87.1), (-394.8, 87.6), (-280.3, 154.5), (-287.1, 151.3), (-153.4, 249.3), (-154.2, 250.2), (-158.8, 246.2), (-46.5, 406.5), (-51.3, 403.5), (-47.1, 396.8),
        (78.2, 477.7), (71.6, 472.3), (66.3, 481.1), (60.9, 476.8), (81.1, 472.6), (78.8, 470.3), (219.9, 397.5), (215.3, 401.4), (490.4, 265.6), (483.5, 265.5), (989.2, 433.7), (985.1, 440.3),
        (923.5, 92.1), (926.5, 97.5), (884.2, -49.8), (886.3, -45.2), (804.6, -168.3), (808, -163.2), (722.6, -281.5), (725.5, -277.6), (633.5, -407.9), (642, -394.1), (578.3, -530.9), (580.7, -525.3), (548, -684.6), (551.4, -678.5),
        (485.8, -737.1), (488.6, -737.4), (438.9, -744.6)]
near = lambda p, q: math.hypot(p[0]-q[0], p[1]-q[1]) < .6
def cut(L, a, b):      # 두 점 사이만
    i = min(range(len(L)), key=lambda k: math.dist(L[k], a)); j = min(range(len(L)), key=lambda k: math.dist(L[k], b)); return [p for p in L[i:j+1] if not any(near(p, q) for q in BUMP)]
W1, W2, W3, W4, W5 = way(477619512)[::-1], way(477619509)[::-1], way(477630800)[::-1], way(477630804)[::-1], way(477729484)[::-1]
SEC = [cut(W1, (123, -837.8), (-388.3, 57.4)), cut(W2, (-387.7, 74.5), (-3.8, 418.3)), cut(W3, (32.2, 442.1), (304.3, 284.2)), cut(W4, (334.8, 291.4), (989.1, 317.9)), cut(W5, (989, 301.1), (438.5, -740.9)), cut(W5, (408.6, -742), (391.7, -760.7))]
print('성벽', [(len(s), round(sum(math.dist(a, b) for a, b in zip(s, s[1:])))) for s in SEC])

# ── 길, 물, 숲, 건물
CLS = dict(motorway=22, trunk=20, primary=19, secondary=15, tertiary=11, secondary_link=7, primary_link=7, tertiary_link=6, residential=6, unclassified=6, living_street=5, busway=7, service=4, pedestrian=5, footway=2.2, path=2, steps=2.4, cycleway=2.4, track=3)
roads, rmeta = [], []
def simp(p, eps):
    p = np.array(p); keep = np.zeros(len(p), bool); keep[[0, -1]] = True; st = [(0, len(p)-1)]
    while st:
        a, b = st.pop()
        if b-a < 2: continue
        d = p[b]-p[a]; L = np.hypot(*d); q = p[a+1:b]-p[a]; e = np.abs(q[:, 0]*d[1]-q[:, 1]*d[0])/L if L > 1e-6 else np.hypot(*q.T); k = int(e.argmax())
        if e[k] > eps: keep[a+1+k] = True; st += [(a, a+1+k), (a+1+k, b)]
    return p[keep]
for e in E.values():
    t = e.get('tags', {}); h = t.get('highway')
    if e['type'] != 'way' or h not in CLS or t.get('area') == 'yes': continue
    n = float(str(t.get('lanes', 0)).split(';')[0] or 0); w = max(CLS[h], n*3.2+1) if n and CLS[h] > 5 else CLS[h]
    if t.get('oneway') == 'yes' and h in ('primary', 'secondary', 'tertiary') and not n: w *= .6
    roads.append(simp(P(e['geometry']), .4)); rmeta.append((w, {'footway': 3, 'path': 3, 'steps': 3, 'pedestrian': 2, 'cycleway': 3, 'service': 1}.get(h, 0), t.get('oneway') == 'yes', h in ('primary', 'secondary', 'tertiary')))
riv = []
for i in (892267905, 1026084094, 1026084091, 892267904, 468960856): L = way(i); riv += L[1:] if riv and math.dist(riv[-1], L[0]) < 3 else L
riv = simp(riv, .5); rgs = lambda e: [m['geometry'] for m in e.get('members', []) if m.get('role') == 'outer' and 'geometry' in m]
polys = lambda f: [simp(P(g), .6) for e in E.values() if f(e.get('tags', {})) for g in ([e['geometry']] if 'geometry' in e else rgs(e)) if len(g) > 3]
wood = polys(lambda t: t.get('natural') == 'wood'); water = [p for p in polys(lambda t: t.get('natural') == 'water') if np.ptp(p[:, 0]) > 20 and not (np.ptp(p[:, 1]) > 500)]; park = polys(lambda t: t.get('leisure') in ('park', 'garden')); pitch = polys(lambda t: t.get('leisure') in ('pitch', 'stadium', 'playground') or t.get('landuse') == 'recreation_ground')
SKIP = {477729489, 477729490, 1024546127, 1024546130, 1024546134, 1024546138, 1024560868, 1024560873, 1024567173, 1024567179, 1026075980, 1026075987, 1026075990, 1026075993, 1026075996, 1026075999, 1026076002, 1026076007, 1026076010, 1137849746, 1151414887, 1184619456, 1184619460, 1184806094}
HG = lambda p: -175 < p[0] < 72 and -400 < p[1] < -148      # 화성행궁과 화령전: 기와집으로 만든다
bld, bh, hanok = [], [], []; rg = np.random.default_rng(3)
num = lambda s: float(''.join(c for c in str(s).split(';')[0] if c in '0123456789.') or 0)
for e in E.values():
    t = e.get('tags', {})
    if 'building' not in t or e['id'] in SKIP or t.get('historic') == 'city_gate': continue
    for g in ([e['geometry']] if 'geometry' in e else rgs(e)):
        if len(g) < 4: continue
        p = simp(P(g), .35); p = p[:-1] if np.hypot(*(p[0]-p[-1])) < .1 else p; c = p.mean(0); a = .5*abs(sum(p[i, 0]*p[(i+1) % len(p), 1]-p[(i+1) % len(p), 0]*p[i, 1] for i in range(len(p))))
        if len(p) < 3 or a < 12 or any(math.dist(c, q) < 24 for q in ((984, 310), (14, 430), (-388, 66), (244, -821))): continue
        n, h, k = num(t.get('building:levels')), num(t.get('height')), t['building']; u = rg.random()
        if n: h = n*(2.9 if k == 'apartments' else 3.5)+1
        elif not h: h = (28+30*u if a > 350 else 12+6*u) if k == 'apartments' else 3+u*2 if k == 'roof' else (9+8*u if a > 700 else 7+9*u*u+(4 if a > 180 else 0) if a > 90 else 4+6*u)
        if HG(c) and h < 16 and c[0] < 40 and 'IPark' not in str(t) : hanok.append(p); continue
        inside = -420 < c[0] < 960 and -800 < c[1] < 420 and not n; h = min(h, 13) if inside else h      # 성 안은 높이 제한으로 낮다
        bld.append(p); bh.append(h)
print('길', len(roads), '건물', len(bld), '한옥', len(hanok), '숲', len(wood), '물', len(water), '강', len(riv))

# ── 빈 곳 채우기: 지도에 건물이 빠진 동네는 골목을 따라 집을 놓는다. 2m 격자 그림으로 겹침을 막는다
X0, Y0, S = -2400, -2700, 2; N = (2400, 2350); img = Image.new('L', N, 0); d = ImageDraw.Draw(img); T = lambda p: [((x-X0)/S, (y-Y0)/S) for x, y in p]
for q in wood+water+park+pitch: d.polygon(T(q), fill=1)
for q, m in zip(roads, rmeta): d.line(T(q), fill=1, width=max(1, round((m[0]+2.5)/S)))
for q in bld+hanok: d.polygon(T(q), fill=1); d.line(T(q+[q[0]] if isinstance(q, list) else np.vstack([q, q[:1]])), fill=1, width=2)
d.line(T(riv), fill=1, width=24)
for s in SEC: d.line(T(s), fill=1, width=36)
for x0, y0, x1, y1 in ((700, 220, 1110, 560), (-230, -420, 190, -140), (330, 290, 470, 400), (220, 150, 640, 280)): d.rectangle([*T([(x0, y0)])[0], *T([(x1, y1)])[0]], fill=1)
occ = np.array(img).astype(bool); yy, xx = np.mgrid[0:N[1], 0:N[0]]; gz = ground(X0+xx[::4, ::4]*S, Y0+yy[::4, ::4]*S); high = np.kron(gz > 66, np.ones((4, 4), bool))[:N[1], :N[0]] & (np.hypot(X0+xx*S+300, (Y0+yy*S+560)*.75) < 620); occ |= high
fill = []
order = rg.permutation(len(roads))
for k in order:
    L, m = roads[k], rmeta[k]
    if m[1] not in (0, 1) or m[0] > 24: continue
    for a, b in zip(L, L[1:]):
        v = b-a; l = np.hypot(*v)
        if l < 9: continue
        v /= l; n = np.array([-v[1], v[0]])
        for s in (1, -1):
            for row in (0, 1):
                t = 5+rg.random()*3
                while t < l-4:
                    big = m[0] > 10; fw, fd = rg.uniform(9, 15)*(1.5 if big else 1), rg.uniform(9, 13)*(1.4 if big else 1); c = a+v*t+n*s*(m[0]/2+3+fd/2+row*(fd+4)); i, j = int((c[0]-X0)/S), int((c[1]-Y0)/S); r = int(max(fw, fd)/2/S)+1
                    if r < i < N[0]-r and r < j < N[1]-r and not occ[j-r:j+r+1, i-r:i+r+1].any() and abs(c[0]) < 2250 and -2500 < c[1] < 1850:
                        q = np.array([c+v*x*fw/2+n*y*fd/2 for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); occ[j-r:j+r+1, i-r:i+r+1] = True; h = 6+7*rg.random()+(rg.random()**3*18 if big else 0); bld.append(q); bh.append(min(h, 12) if -420 < c[0] < 960 and -800 < c[1] < 420 else h); fill.append(1)
                    t += fw+rg.uniform(2, 5)
print('채운 건물', len(fill))
# ── 멀리: 산과 아파트 단지
f = np.arange(-15000, 15001, 250.); FX, FY = np.meshgrid(f, f); FAR = np.maximum(sample(blur(D, 1.2), FX, FY), 0)
m = np.arange(-3000, 3001, 30.); MX, MY = np.meshgrid(m, m); MID = ground(MX, MY)
c = np.arange(-1040, 1521, 8.), np.arange(-1600, 961, 8.); CX, CY = np.meshgrid(*c); CORE = ground(CX, CY); print('땅', CORE.min(), CORE.max(), '팔달산', ground(-346, -493))
pack = lambda L: (np.concatenate(L).astype(np.float32), np.array([len(q) for q in L], np.int32))
out = dict(core=CORE.astype(np.float32), mid=MID.astype(np.float32), far=FAR.astype(np.float32), river=np.array(riv, np.float32), rmeta=np.array(rmeta, np.float32), bh=np.array(bh, np.float32), nfill=len(fill), occ=np.packbits(occ), occn=np.array(N))
for n, L in dict(sec=SEC, roads=roads, wood=wood, water=water, park=park, pitch=pitch, bld=bld, hanok=hanok).items(): out[n], out[n+'_n'] = pack([np.array(q) for q in L])
fn = f'{HERE}/data/hwaseong.npz'; np.savez_compressed(fn, **out); print(os.path.getsize(fn))
