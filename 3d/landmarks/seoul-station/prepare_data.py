"""지도와 표고 원자료를 모델과 화면이 함께 쓰는 자료로 줄인다. 자료를 새로 받을 때만 쓴다.
  python prepare_data.py <지도 폴더> <표고 .tif>
만드는 것: web/src/plan.json(철길, 승강장, 고가 보행길, 열차가 다니는 길), web/src/city.json(둘레의 건물, 골목, 숲, 땅의 높이)
지도 폴더: Overpass 결과(out body geom) all.json(역 둘레의 모든 것), bld.json(건물), road.json(길), rail.json(철길), green.json(공원과 숲)
좌표: 북위 37.5547, 동경 126.9707도가 원점, x 동쪽, y 북쪽 [m]. 높이 0은 서울역 광장(해발 약 27.5m로 어림)
지도: (c) OpenStreetMap contributors, ODbL 1.0
표고: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved"""
import heapq, json, math, os, re, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
RAW, DEM, HERE = sys.argv[1], sys.argv[2], os.path.dirname(os.path.abspath(__file__)); LA, LO, ASL = 37.5547, 126.9707, 27.5; KX, KY = 111320*math.cos(math.radians(LA)), 110985
load = lambda n: json.load(open(f'{RAW}/{n}.json'))['elements']; xy = lambda g: [((p['lon']-LO)*KX, (p['lat']-LA)*KY) for p in g if p]
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def simp(P, tol):
    if len(P) < 3: return P
    A, B = np.array(P[0]), np.array(P[-1]); d = B-A; L = np.hypot(*d); Q = np.array(P[1:-1])-A; e = np.abs(Q[:, 0]*d[1]-Q[:, 1]*d[0])/L if L > .5 else np.hypot(*Q.T); k = int(np.argmax(e))
    return [P[0], P[-1]] if e[k] < tol else simp(P[:k+2], tol)[:-1]+simp(P[k+1:], tol)
def resample(P, step):
    P = np.asarray(P, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; q = np.linspace(0, s[-1], max(2, round(s[-1]/step)+1)); return np.stack([np.interp(q, s, P[:, k]) for k in (0, 1)], 1)
def smooth(P, n):
    P = P.copy()
    for _ in range(n): P[1:-1] = (P[:-2]+2*P[1:-1]+P[2:])/4
    return P
def inside(x, y, P):
    r = np.zeros(np.shape(x), bool)
    for a, b in zip(P, P[1:]+P[:1]):
        if a[1] != b[1]: r ^= ((a[1] > y) != (b[1] > y)) & (x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])
    return r
def segdist(x, y, P):
    d = np.full(np.shape(x), 1e9)
    for a, b in zip(P[:-1], P[1:]):
        u, v = b[0]-a[0], b[1]-a[1]; t = np.clip(((x-a[0])*u+(y-a[1])*v)/(u*u+v*v+1e-9), 0, 1); d = np.minimum(d, np.hypot(x-a[0]-t*u, y-a[1]-t*v))
    return d
R1 = lambda P: [[round(float(v), 1) for v in p] for p in P]

# ── 철길. 남쪽 1km에서 북쪽 염천교까지. 쓰지 않는 유치선은 뺐다
YARD = [[14, 526], [8, 440], [6, 390], [-8, 330], [-26, 280], [-46, 222], [-62, 170], [-64, 120], [-62, -40], [-60, -260], [-60, -400], [-54, -450], [-40, -510], [-26, -570], [-12, -640], [10, -720], [18, -800], [20, -1020], [66, -1020], [66, -640], [70, -520], [76, -440], [88, -380], [95, -310], [98, -240], [98, -70], [63, -70], [62, 212], [58, 340], [54, 420], [48, 526]]
rail = [e for e in load('rail') if e['tags'].get('railway') == 'rail' and e['tags'].get('tunnel') != 'yes' and e['tags'].get('service') != 'yard']; tracks = []
for e in rail:
    P = xy(e['geometry']); q = [p for p in resample(P, 4) if -1015 < p[1] < 524 and inside(p[0], p[1], YARD)]
    if len(q) > 1: tracks.append(R1(simp([tuple(p) for p in q], .06)))
plat = []
for e in load('all'):
    t = e.get('tags', {})
    if e['type'] == 'way' and t.get('railway') == 'platform' and not t.get('level', '').startswith('-'): plat.append([t.get('ref', ''), xy(e['geometry'])])
# 승강장의 왼쪽과 오른쪽 가장자리를 5m마다 읽는다
def edges(P):
    ys = [p[1] for p in P]; y0, y1 = min(ys)+.3, max(ys)-.3; r = []
    for y in np.linspace(y0, y1, max(2, round((y1-y0)/10)+1)):
        X = sorted(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]) for a, b in zip(P, P[1:]) if (a[1] > y) != (b[1] > y)); r.append([round(float(y), 2), round(X[0], 2), round(X[-1], 2)])
    return r
platforms = [dict(ref=r, e=edges(P)) for r, P in plat]; two = [p for p in platforms if p['ref'] in ('1', '2') and p['e'][0][0] < -80]      # 1번과 2번은 한 승강장이다
if len(two) == 2: a, b = sorted(two, key=lambda p: p['e'][0][1]); platforms = [p for p in platforms if p not in two]+[dict(ref='2;1', e=[[y, x0, float(np.interp(y, [q[0] for q in b['e']], [q[2] for q in b['e']]))] for y, x0, _ in a['e']])]

# ── 열차가 다니는 길: 승강장의 선로에서 남쪽 끝까지 이어지는 가장 곧은 길을 찾는다
node, G = {}, {}
for e in rail:
    P = xy(e['geometry']); I = [node.setdefault((round(p[0], 1), round(p[1], 1)), len(node)) for p in P]
    for a, b, p, q in zip(I, I[1:], P, P[1:]): w = math.dist(p, q); G.setdefault(a, []).append((b, w, (q[0]-p[0])/w, (q[1]-p[1])/w)); G.setdefault(b, []).append((a, w, (p[0]-q[0])/w, (p[1]-q[1])/w))
pos = {i: p for p, i in node.items()}
def route(ref, lane):
    """lane: 남쪽 끝에서 탈 본선의 x"""
    W = [e for e in rail if e['tags'].get('railway:track_ref') == ref]; start = max((node[(round(p[0], 1), round(p[1], 1))] for e in W for p in xy(e['geometry'])), key=lambda i: pos[i][1]); Q, seen = [(0, start, 0., -1., None)], {}
    while Q:
        c, i, u, v, pr = heapq.heappop(Q)
        if i in seen: continue
        seen[i] = pr
        if pos[i][1] < -1040 and abs(pos[i][0]-lane) < 3: break
        for j, w, a, b in G[i]:
            k = a*u+b*v
            if k > .94 and b < .1 and j not in seen and pos[j][1] > -1200: heapq.heappush(Q, (c+w+(1-k)*300, j, a, b, i))
    else: return None
    r = [i]
    while seen[r[-1]] is not None: r.append(seen[r[-1]])
    P = resample([pos[i] for i in r], 4); return smooth(P, 8)      # 남쪽에서 북쪽으로
# 열차: 선로, 종류, 차의 길이들, 서는 자리(북쪽 끝의 y), 들어올 때와 나갈 때 타는 본선의 x
CARS = dict(ktx=[22.5, 21.8]+[18.7]*16+[21.8, 22.5], san=[22.7]+[18.9]*8+[22.7], itx=[23.7]*6, mug=[19.5]+[23.5]*6+[19.5], emu=[20.]*10)
TR = [('1', 'emu', -84, 44, 56), ('3', 'itx', -84, 32, 42), ('5', 'mug', 40, 32, 42), ('6', 'ktx', 150, 32, 42), ('8', 'san', 60, 32, 42), ('9', 'ktx', 150, 32, 42), ('11', 'san', 60, 32, 42), ('12', 'mug', 40, 32, 42), ('14', 'ktx', 146, 32, 42)]
trains = []
for r, k, y, a, d in TR:
    A, D_ = route(r, a), route(r, d); st = [float(np.interp(y, P[:, 1], np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))])) for P in (A, D_)]; trains.append(dict(ref=r, kind=k, cars=CARS[k], arr=A, dep=D_, stop=st))
# 시각표: 한 바퀴가 시계로 120분, 1분은 2초로 흐른다. 갈림목에서 두 열차가 만나지 않게 떠나는 분과 머무는 시간을 고른다
V, AC, DE, CYC = 27., .8, .85, 240.
def travel(t, L, a):
    """멈춘 곳에서 떠난 지 t초 뒤 간 거리. 들어올 때는 거꾸로 쓴다"""
    t1 = V/a; return np.where(t < t1, .5*a*t*t, .5*V*t1+V*(t-t1))
T_ = np.arange(0, CYC, .75)
def occupy(tr, side):
    """떠난 뒤(side=1)나 들어오기 전(0) t초의 차 자리들. 끝 밖은 nan"""
    P = tr['dep' if side else 'arr']; s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; L = sum(tr['cars'])+len(tr['cars'])*.6; off = np.arange(0, L, 9.); q = tr['stop'][side]-travel(T_, 0, AC if side else DE)[:, None]-off[None]; q = np.where(q < 0, np.nan, q); return np.stack([np.interp(q, s, P[:, k]) for k in (0, 1)], -1)
OC = [(occupy(t, 0), occupy(t, 1)) for t in trains]
def near(i, si, j, sj):
    """i의 움직임 기준 시각 ti와 j의 tj의 차이마다 부딪히는지"""
    A, B = OC[i][si], OC[j][sj]; n = len(T_); bad = np.zeros(2*n, bool); a = A[::2]; b = B
    for x in range(0, len(a)):
        p = a[x]; p = p[~np.isnan(p[:, 0])]
        if not len(p): continue
        d = np.nanmin(np.hypot(b[:, None, :, 0]-p[None, :, None, 0], b[:, None, :, 1]-p[None, :, None, 1]).reshape(n, -1), 1, initial=99.)      # 두 열차가 시간 x, y만큼 떨어져 있을 때
        for y in np.where(d < 3.7)[0]: ta = T_[2*x]*(1 if si else -1); tb = T_[y]*(1 if sj else -1); bad[int(round((ta-tb)/.75)) % (2*n)] = True      # 기준 시각의 차 tj-ti
    return bad
N_ = len(trains); BAD = {(i, si, j, sj): near(i, si, j, sj) for i in range(N_) for j in range(i) for si in (0, 1) for sj in (0, 1)}; rs = np.random.default_rng(3)
def clash(i, j, D, W):
    if i < j: i, j = j, i
    c = 0
    for si in (0, 1):
        for sj in (0, 1):
            ti = D[i]*2-(0 if si else W[i]*2); tj = D[j]*2-(0 if sj else W[j]*2)
            for k in (-1, 0, 1): v = (tj-ti+k*CYC)/.75; c += abs(v) < len(T_) and bool(BAD[i, si, j, sj][int(round(v)) % (2*len(T_))])
    return c
best = None
for trial in range(400):
    D = list((rs.permutation(N_)*13+rs.integers(0, 4, N_)) % 120); W = list(rs.integers(24, 58, N_)); c = [sum(clash(i, j, D, W) for j in range(N_) if j != i) for i in range(N_)]
    for it in range(260):
        if not sum(c): break
        i = int(rs.choice(np.where(np.array(c) > 0)[0])); d, w = int(rs.integers(0, 120)), int(rs.integers(24, 58)); gap = min(min((d-D[j]) % 120, (D[j]-d) % 120) for j in range(N_) if j != i)
        if gap < 8: continue
        o = (D[i], W[i]); D[i], W[i] = d, w; k = sum(clash(i, j, D, W) for j in range(N_) if j != i)
        if k > c[i]: D[i], W[i] = o; continue
        c = [sum(clash(a, b, D, W) for b in range(N_) if b != a) for a in range(N_)]
    if best is None or sum(c) < best[0]: best = (sum(c), D[:], W[:])
    if not best[0]: break
print('시각표', best); assert best[0] == 0
for t, d, w in zip(trains, best[1], best[2]): t.update(arr=R1(t['arr']), dep=R1(t['dep']), stop=[round(v, 1) for v in t['stop']], at=int(d), stay=int(w))

# ── 서울로7017: 가운데 선과 곁길
W = {e['id']: xy(e['geometry']) for e in load('all') if e['type'] == 'way' and 'geometry' in e}
deck = W[550625236][::-1]+W[218926712][::-1][1:]; deck = smooth(resample(deck, 4), 3); west = smooth(resample(W[183272683], 3), 2); south = [[-109.4, 208.9], [-108.8, 180.3]]
plan = dict(yard=YARD, tracks=tracks, platforms=platforms, trains=trains, run=[V, AC, DE], deck=R1(deck), west=R1(west), south=south); open(HERE+'/web/src/plan.json', 'w').write(json.dumps(plan, separators=(',', ':'))); print('plan', os.path.getsize(HERE+'/web/src/plan.json'), '철길', len(tracks), '승강장', [(p['ref'], len(p['e'])) for p in platforms], '고가', len(deck))

# ── 땅의 높이: 30m 표면 모형에서 건물과 나무 키를 걷어내고, 역 둘레는 평평하게 둔다
dem = np.array(Image.open(DEM)).astype(float)
def rank(a, r, f):
    for ax in (0, 1): b = np.pad(a, [(r, r) if i == ax else (0, 0) for i in (0, 1)], 'edge'); a = f(np.stack([np.take(b, np.arange(k, k+a.shape[ax]), ax) for k in range(2*r+1)]), 0)
    return a
def blur(a, s):
    r = int(3*s+1); k = np.exp(-.5*(np.arange(-r, r+1)/s)**2); k /= k.sum()
    for ax in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, 'edge'), k, 'valid'), ax, a)
    return a
r0, c0 = int((38-LA)*3600)-150, int((LO-126)*3600)-170; D = dem[r0:r0+300, c0:c0+340]; low = blur(rank(rank(D, 3, np.min), 2, np.max), 1.6); hill = blur(D, .8)-9; m = ss(55, 95, low); H = low*(1-m)+np.maximum(low, hill)*m-ASL
def at(A, x, y):
    f, g = (LO+x/KX-126)*3600-c0, (38-LA-y/KY)*3600-r0; i, j = np.clip(np.floor(f).astype(int), 0, A.shape[1]-2), np.clip(np.floor(g).astype(int), 0, A.shape[0]-2); u, v = f-i, g-j; return (A[j, i]*(1-u)+A[j, i+1]*u)*(1-v)+(A[j+1, i]*(1-u)+A[j+1, i+1]*u)*v
CORE = [[-205, 600], [-205, 40], [-190, -200], [-160, -480], [-110, -1080], [150, -1080], [165, -560], [235, -250], [330, -80], [335, 230], [350, 420], [420, 680], [120, 720], [-120, 680]]
def height(x, y): d = np.where(inside(x, y, CORE), 0, segdist(x, y, CORE+CORE[:1])); return np.maximum(-3, at(H, x, y))*ss(0, 260, d)
N0, N1, ST = -2100, 3000, 30; gx = np.arange(N0, N1+1, ST); gy = np.arange(-2400, 2401, ST); X, Y = np.meshgrid(gx, gy); Z = height(X, Y); print('땅', Z.shape, Z.min().round(1), Z.max().round(1), 'y=0:', Z[80, ::8].round())

# ── 건물, 골목, 숲
def area(P): return abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])))/2
def hgt(t, A, q):
    m = re.match(r'[\d.]+', t.get('height', '')); l = re.match(r'\d+', t.get('building:levels', ''))
    if m: return float(m[0])
    if l: return int(l[0])*3.5+1.5
    return (7+7*q if A < 220 else 11+9*q if A < 700 else 15+14*q)
SKIP = {759569673, 1103628080, 7307085, 405672564, 1117075229, 843574964, 1103338146, 216477743, 782906488}; rg = np.random.default_rng(4); B = []; seen = set()
for e in load('bld'):
    t = e.get('tags', {}); P = xy(e['geometry']) if 'geometry' in e else next((xy(m['geometry']) for m in e.get('members', []) if m.get('role') == 'outer' and m.get('geometry')), [])
    if e['id'] in SKIP or e['id'] in seen or len(P) < 4: continue
    seen.add(e['id']); P = simp(P, .5)[:-1] if math.dist(P[0], P[-1]) < .1 else P; c = np.mean(P, 0); r = math.hypot(*c); A = area(P)
    if len(P) < 3 or A < (28 if r < 700 else 70) or r > 1150 or t.get('building') in ('roof', 'train_station') or any(inside(p[0], p[1], YARD) for p in P): continue
    if 60 < c[0] < 128 and -60 < c[1] < 275: continue      # 광장에는 따로 만든다
    B.append([e['id'], round(hgt(t, A, float(rg.random()))*10), {'apartments': 1, 'church': 2, 'parking': 3}.get(t.get('building'), 0), [round(v*10) for p in P for v in p]])
alley = []
for e in load('road'):
    h = e['tags']['highway']; P = xy(e['geometry'])
    if h in ('residential', 'service', 'unclassified', 'living_street') and min(math.hypot(*p) for p in P) < 750 and e['tags'].get('tunnel') != 'yes' and not (e['tags'].get('layer', '0')).startswith('-') and not any(-60 < x < 212 and -330 < y < 330 for x, y in P): alley.append([28 if h == 'service' else 44]+[round(v*10) for p in simp(P, .8) for v in p])
green = []
for e in load('green'):
    t = e.get('tags', {}); k = 0 if t.get('natural') == 'wood' or t.get('landuse') == 'forest' else 1 if t.get('leisure') in ('park', 'garden', 'playground') or t.get('landuse') == 'grass' else None
    if k is None: continue
    for P in ([xy(e['geometry'])] if 'geometry' in e else [xy(m['geometry']) for m in e.get('members', []) if m.get('role') == 'outer' and m.get('geometry')]):
        if len(P) > 3 and area(P) > 150: green.append([k]+[round(v*10) for p in simp(P, 1.5) for v in p])
city = dict(b=B, alley=alley, green=green, grid=dict(x0=N0, y0=-2400, st=ST, w=len(gx), h=[int(v) for v in np.round(Z*10).ravel()])); open(HERE+'/web/src/city.json', 'w').write(json.dumps(city, separators=(',', ':'))); print('city', os.path.getsize(HERE+'/web/src/city.json'), '건물', len(B), '골목', len(alley), '숲', len(green))
