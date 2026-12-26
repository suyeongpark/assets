"""표고와 지도 원자료를 모델과 화면이 함께 쓰는 자료(web/src/scene.bin.gz) 하나로 줄인다. 자료를 새로 받을 때만 쓴다.
  python prepare_data.py <원자료 폴더>
원자료: Copernicus_DSM_COG_10_N37_00_E126_00_DEM.tif 와 E127, Overpass 결과(out tags geom) -
  top.json(정상부의 모든 것), c*.json(북위 37.505~37.592, 동경 126.945~127.035도의 건물), b*.json(그 바깥 한강 둘레의 건물),
  roads.json(북위 37.47~37.61, 동경 126.90~127.075도의 길), roads2.json(한강 전체의 큰길), water.json, green.json, parks.json, peak.json
좌표: 타워 중심이 원점(북위 37.5512, 동경 126.98822도), x 동쪽, y 북쪽 [m]. z=0은 타워와 정상 광장의 바닥이고 해발 250m로 둔다(추정).
표고: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
지도: (c) OpenStreetMap contributors, ODbL 1.0"""
import glob, gzip, json, math, os, re, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
Image.MAX_IMAGE_PIXELS = None
RAW, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__)); rg = np.random.default_rng(11)
LA, LO, ASL = 37.5512, 126.98822, 250.; KX, KY = 111320*math.cos(math.radians(LA)), 110985
xy = lambda g: [((p['lon']-LO)*KX, (p['lat']-LA)*KY) for p in g if p]
load = lambda n: json.load(open(f'{RAW}/{n}.json'))['elements']
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def simp(P, tol):
    """더글러스-포이커 단순화. 닫힌 고리면 끝점을 뺀다."""
    P = np.array(P, float); ring = len(P) > 3 and np.allclose(P[0], P[-1]); keep = np.zeros(len(P), bool); keep[[0, -1]] = True; st = [(0, len(P)-1)]
    if ring: k = int(np.argmax(np.hypot(*(P-P[0]).T))); keep[k] = True; st = [(0, k), (k, len(P)-1)]
    while st:
        a, b = st.pop()
        if b-a < 2: continue
        d = P[b]-P[a]; L = np.hypot(*d) or 1e-9; q = P[a+1:b]-P[a]; e = abs(q[:, 0]*d[1]-q[:, 1]*d[0])/L; k = int(np.argmax(e))
        if e[k] > tol: k += a+1; keep[k] = True; st += [(a, k), (k, b)]
    P = P[keep]; return P[:-1] if ring else P
def walk(P, step):
    """선을 고른 간격으로 다시 나눈다"""
    P = np.asarray(P, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; q = np.linspace(0, s[-1], max(2, int(round(s[-1]/step))+1)); return np.stack([np.interp(q, s, P[:, k]) for k in (0, 1)], 1)
def rings(ways):
    """끝점이 맞닿는 선들을 이어 고리로 만든다"""
    W = [np.asarray(w) for w in ways if len(w) > 1]; R = []
    while W:
        c = W.pop()
        while not np.allclose(c[0], c[-1], atol=.05):
            for i, w in enumerate(W):
                if np.allclose(w[0], c[-1], atol=.05): c = np.concatenate([c, w[1:]]); break
                if np.allclose(w[-1], c[-1], atol=.05): c = np.concatenate([c, w[::-1][1:]]); break
            else: break
            W.pop(i)
        R.append(c)
    return R
def poly(e):
    if 'geometry' in e: return ([np.array(xy(e['geometry']))], []) if len(e['geometry']) > 3 else ([], [])
    f = lambda r: rings([xy(m['geometry']) for m in e.get('members', []) if m.get('role') == r and m.get('geometry')]); return f('outer'), f('inner')
area = lambda P: .5*float(np.sum(P[:, 0]*np.roll(P[:, 1], -1)-np.roll(P[:, 0], -1)*P[:, 1]))
def segdist(X, Y, P):
    """점들에서 꺾은선까지의 거리와 가장 가까운 곳의 자리(0부터 꼭짓점 번호)"""
    P = np.asarray(P, float); best = np.full(X.shape, 1e9); at = np.zeros(X.shape)
    for i, (a, b) in enumerate(zip(P[:-1], P[1:])):
        d = b-a; L = d@d or 1e-9; t = np.clip(((X-a[0])*d[0]+(Y-a[1])*d[1])/L, 0, 1); q = np.hypot(X-a[0]-t*d[0], Y-a[1]-t*d[1]); m = q < best; best = np.where(m, q, best); at = np.where(m, i+t, at)
    return best, at
def inside(X, Y, P):
    r = np.zeros(X.shape, bool)
    for a, b in zip(P, np.roll(P, 1, 0)): r ^= ((a[1] > Y) != (b[1] > Y)) & (X < (b[0]-a[0])*(Y-a[1])/((b[1]-a[1]) or 1e-9)+a[0])
    return r
def polydist(X, Y, P): d, _ = segdist(X, Y, np.vstack([P, P[:1]])); return np.where(inside(X, Y, np.asarray(P)), 0, d)
OUT = {}      # 이름 -> 배열
top = load('top'); T1 = {e['id']: np.array(xy(e['geometry'])) for e in top if 'geometry' in e}

# ── 땅: 30m 표면 모형에서 건물과 나무 키를 걷어낸다. 산꼭대기의 모양은 남긴다
dem = np.concatenate([np.array(Image.open(f'{RAW}/Copernicus_DSM_COG_10_N37_00_E{k}_00_DEM.tif')) for k in (126, 127)], 1).astype(np.float64)
j0, j1, i0, i1 = 400, 2820, 2100, 5000; D = dem[j0:j1, i0:i1]
def rank(a, r, f):      # 가로, 세로로 나누어 하는 최소, 최대
    for ax in (0, 1): b = np.pad(a, [(r, r) if i == ax else (0, 0) for i in (0, 1)], 'edge'); a = f(np.stack([np.take(b, np.arange(k, k+a.shape[ax]), ax) for k in range(2*r+1)]), 0)
    return a
def blur(a, s):
    r = int(3*s+1); k = np.exp(-.5*(np.arange(-r, r+1)/s)**2); k /= k.sum()
    for ax in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, 'edge'), k, 'valid'), ax, a)
    return a
low = blur(rank(rank(D, 3, np.min), 3, np.max), 1.3); rel = rank(low, 8, np.max)-rank(low, 8, np.min); m = np.maximum(ss(30, 75, rel), ss(120, 170, low)); G = low*(1-m)+(D-10)*m
G = np.maximum(G, 5)
def sample(A, x, y):
    fx = np.clip((LO+x/KX-126)*3600-i0, 1, A.shape[1]-3); fy = np.clip((38-LA-y/KY)*3600-j0, 1, A.shape[0]-3); i, j = fx.astype(int), fy.astype(int); u, v = fx-i, fy-j; s = 0
    c = lambda t: (-.5*t+t*t-.5*t**3, 1-2.5*t*t+1.5*t**3, .5*t+2*t*t-1.5*t**3, -.5*t*t+.5*t**3)      # 캣멀롬
    for a, wa in enumerate(c(v)):
        for b, wb in enumerate(c(u)): s = s+wa*wb*A[j+a-1, i+b-1]
    return s
raw = lambda x, y: sample(G, np.asarray(x, float), np.asarray(y, float))-ASL
# 정상부의 높이: 평평한 곳(다각형, 높이)과 길(선, 폭, 높이)을 정하고, 둘레의 땅이 비탈로 이어지게 한다
hull = lambda ids: [T1[i] for i in ids]
PADS = [(T1[1214950319], 0), (T1[1214950316], 0), (T1[1214950315], 0), (T1[1214950313], -7), (T1[238866254], .4), (T1[1214950318], 0), (T1[378371654], 3.2), (T1[468254355], -1.), (T1[304260844], -4.), (T1[1555991263], 0), (T1[379943264], -9.5)]
def profile(P, step, ends=(None, None), sm=6):
    """길의 높이: 땅을 따라가되 울퉁불퉁하지 않게 고른다"""
    q = walk(P, step); z = raw(*q.T); n = len(z); k = min(sm, n//2)
    for a, i in zip(ends, (0, -1)):
        if a is not None: z += (a-z[i])*np.exp(-(np.arange(n) if i == 0 else np.arange(n)[::-1])*step/70)
    for _ in range(k*6): z[1:-1] = (z[:-2]+2*z[1:-1]+z[2:])/4
    return np.column_stack([q, z])
LOOP = profile(T1[379943267], 8, sm=9); d_, a_ = segdist(np.array([115.]), np.array([22.]), T1[379943295])
road = lambda i: T1[i]
up = np.vstack([T1[379943292]]) if np.hypot(*(T1[379943292][0]-(50, 28))) < np.hypot(*(T1[379943292][-1]-(50, 28))) else T1[379943292][::-1]
R2 = T1[379943295]; R2 = R2 if np.hypot(*(R2[0]-up[-1])) < np.hypot(*(R2[-1]-up[-1])) else R2[::-1]
SPUR = profile(np.vstack([up, R2[1:]]), 6, (0, None)); k = int(np.hypot(*(LOOP[:, :2]-SPUR[-1, :2]).T).argmin()); LOOP[:, 2] += (SPUR[-1, 2]-LOOP[k, 2])*np.exp(-np.abs(np.arange(len(LOOP))-k)*8/90)
print('정상 순환로', len(LOOP), LOOP[:, 2].min().round(), LOOP[:, 2].max().round(), '진입로 끝', SPUR[-1].round(1))
L_ = walk(T1[1291318530], 4); L_ = L_ if L_[0, 0] < L_[-1, 0] else L_[::-1]; PATHS = [profile(L_[np.argmax(L_[:, 0] > 41):], 4, (0, None), 3)]
TRAILS = [(LOOP, 7.4), (SPUR, 5.4), (PATHS[0], 3.)]
def land(x, y):
    """만든 높이. 평평한 곳과 길 둘레는 정한 비탈까지만 남긴다"""
    x, y = np.asarray(x, float), np.asarray(y, float); z = raw(x, y); r = np.hypot(x, y); m = r < 1100
    if not m.any(): return z
    X, Y, Z = x[m], y[m], z[m]; Z = Z+(np.sin(X*.13+1)*np.cos(Y*.11)+np.sin(X*.05-Y*.07))*.5*ss(60, 200, r[m])
    F = [(d := polydist(X, Y, P), np.full(X.shape, float(h))) for P, h in PADS]
    for L, w in TRAILS: d, t = segdist(X, Y, L[:, :2]); F.append((np.maximum(d-w/2-1.2, 0), np.interp(t, np.arange(len(L)), L[:, 2])))
    n = len(PADS); lo = np.max([h-(1.05 if i < n else .7)*d for i, (d, h) in enumerate(F)], 0); hi = np.min([h+.5*d for d, h in F], 0); near = np.argmin([d for d, _ in F], 0); dn = np.min([d for d, _ in F], 0); hn = np.choose(near, [h for _, h in F])
    Q = np.clip(Z, lo, np.maximum(lo, hi)); Q = np.where(dn <= 0, hn, Q); z[m] = Q; return z
RR = np.concatenate([np.arange(0, 300, 2.5), np.arange(300, 1000, 9.), 1000*1.021**np.arange(0, 169)]); NA = 720
A, R = np.meshgrid(np.arange(NA)/NA*2*math.pi, RR, indexing='ij'); H = land(R*np.cos(A), R*np.sin(A)); far = R > 25000; H = np.where(far, H*(1-ss(25000, 32500, R))+(-ASL+20)*ss(25000, 32500, R), H)
def height(x, y):
    """화면과 똑같이 극좌표 눈금에서 읽은 높이"""
    x, y = np.asarray(x, float), np.asarray(y, float); r = np.hypot(x, y); a = (np.arctan2(y, x)/(2*math.pi) % 1)*NA; i = np.floor(a).astype(int) % NA; u = a-np.floor(a); j = np.clip(np.searchsorted(RR, r, 'right')-1, 0, len(RR)-2); v = np.clip((r-RR[j])/(RR[j+1]-RR[j]), 0, 1); k = (i+1) % NA
    return (H[i, j]*(1-u)+H[k, j]*u)*(1-v)+(H[i, j+1]*(1-u)+H[k, j+1]*u)*v
OUT['ground'] = np.round((H+300)*20).astype(np.uint16); OUT['rings'] = RR.astype(np.float32); print('땅', H.shape, H.min().round(), H.max().round())

# ── 물: 한강과 지류, 섬
han, isl, small = [], [], []
for e in load('water'):
    t = e.get('tags', {})
    if t.get('water') == 'river' or t.get('waterway') == 'riverbank' or e['type'] == 'relation':
        o, i = poly(e); main = e['id'] in (152336, 3769500)
        for P in o:
            if main: han.append(simp(P, 5))
            elif abs(area(P)) > 5000 and np.hypot(*P.T).min() < 11000: small.append(simp(P, 4))
        for P in i:
            if main and abs(area(P)) > 400: isl.append(simp(P, 4))
OUT['han'] = han; OUT['isl'] = isl; OUT['stream'] = small; print('물', len(han), len(isl), len(small))
M = 4096; EXT = 10000.; px = lambda P: [((x+EXT)/EXT/2*M, (EXT-y)/EXT/2*M) for x, y in P]
def mask(polys, holes=()):
    im = Image.new('L', (M, M)); d = ImageDraw.Draw(im); [d.polygon(px(P), fill=255) for P in polys if len(P) > 2]; [d.polygon(px(P), fill=0) for P in holes if len(P) > 2]; return im
wet = mask(han+small, isl); WET = np.array(wet) > 0; at = lambda A, x, y: A[np.clip(((EXT-np.asarray(y))/EXT/2*M).astype(int), 0, M-1), np.clip(((np.asarray(x)+EXT)/EXT/2*M).astype(int), 0, M-1)]

# ── 숲과 공원
wood, park, seen = [], [], set()
for e in load('green')+load('parks')+[e for e in top if e.get('tags', {}).get('natural') == 'wood']:
    if (e['type'], e['id']) in seen: continue
    seen.add((e['type'], e['id'])); t = e.get('tags', {}); k = t.get('natural') == 'wood' or t.get('landuse') == 'forest'
    if not k and t.get('leisure') not in ('park', 'garden', 'golf_course') and t.get('landuse') not in ('grass', 'cemetery'): continue
    for P in poly(e)[0]:
        r = np.hypot(*P.T).min()
        if r < 13000 and abs(area(P)) > (300 if r < 3500 else 4000): (wood if k else park).append(simp(P, 2 if r < 3500 else 8))
WOOD = np.array(mask(wood)) > 0; OUT['park'] = [P for P in park if np.hypot(*P.T).min() < 9000 and abs(area(P)) > 1500]; OUT['wood'] = [P for P in wood if np.hypot(*P.T).min() < 9000 and abs(area(P)) > 3000]; print('숲', len(OUT['wood']), '공원', len(OUT['park']))

# ── 길: [등급, 폭] + 점. 등급 0 고속·간선, 1 주간선, 2 보조·집산, 3 골목
WID = dict(motorway=13, trunk=15, primary=15, secondary=11, tertiary=9, residential=5.5, unclassified=6); seen = set(); RO, RM = [], []; onroad = Image.new('L', (M, M)); dr = ImageDraw.Draw(onroad); fine = Image.new('L', (M, M)); df = ImageDraw.Draw(fine); pf = lambda P: [((x+2600)/5200*M, (2600-y)/5200*M) for x, y in P]
def width(t):
    k = t['highway'].replace('_link', ''); one = t.get('oneway') == 'yes'; n = t.get('lanes', ''); n = int(n) if n.isdigit() else None
    return 5.5 if '_link' in t['highway'] else min(26., 3.2*n+.8) if n else WID[k]*(1 if not one else .75)
for e in load('roads')+load('roads2'):
    if e['id'] in seen or 'geometry' not in e: continue
    seen.add(e['id']); t = e['tags']; k = t['highway'].replace('_link', ''); P = np.array(xy(e['geometry'])); r = np.hypot(*P.T).min()
    if k not in WID or t.get('tunnel') == 'yes' or r > dict(residential=3200, unclassified=3200, tertiary=5500, secondary=8500).get(k, 13000): continue
    lv = 0 if k in ('motorway', 'trunk') else 1 if k == 'primary' else 2 if k in ('secondary', 'tertiary') else 3; w = width(t); dr.line(px(P), fill=255, width=max(1, int((w+3)/EXT/2*M))); df.line(pf(P), fill=255, width=max(1, int((w+4)/5200*M)))
    if lv == 3 and np.hypot(*(P[-1]-P[0])) < 25: continue
    if lv == 3 and r < 420: continue
    P = simp(P, 1. if r < 2500 else 4.); 
    if len(P) > 2 and np.allclose(P[0], P[-1]) is False: pass
    if lv < 3: P = np.vstack([walk(np.array([a, b]), 45 if r < 4000 else 120)[:-1] for a, b in zip(P[:-1], P[1:])]+[P[-1:]])
    z = height(*P.T); br = t.get('bridge') == 'yes'
    if lv < 3:
        w8 = at(WET, *P.T)      # 한강 위는 수면에서 약 15m, 강가에서 천천히 내려온다
        if w8.any(): z = np.maximum(z, -ASL+18)
        for _ in range(4): z[1:-1] = (z[:-2]+2*z[1:-1]+z[2:])/4
    RO.append(np.column_stack([P, z])); RM.append((lv, int(round(w*4)), (t.get('oneway') == 'yes' or k == 'motorway')+2*br, 0))
OUT['road'] = RO; OUT['roadk'] = np.array(RM, np.uint8); print('길', len(RO), sum(map(len, RO)), [sum(1 for m in RM if m[0] == i) for i in range(4)])
ROADM, FINE = np.array(onroad) > 0, np.array(fine) > 0

# ── 건물
num = lambda s: float(re.match(r'[\d.]+', s.strip()).group()) if s and re.match(r'[\d.]+', s.strip()) else None
def rect(P):
    """넓이가 가장 작은 사각형: 넓이, 중심, 두 변, 각도"""
    best = None
    for i in range(len(P)):
        d = P[(i+1) % len(P)]-P[i]
        if np.hypot(*d) < .5: continue
        a = math.atan2(d[1], d[0]); u, v = np.array((math.cos(a), math.sin(a))), np.array((-math.sin(a), math.cos(a))); s, t = P@u, P@v; S = np.ptp(s)*np.ptp(t)
        if best is None or S < best[0]: c = u*(s.max()+s.min())/2+v*(t.max()+t.min())/2; best = (S, c[0], c[1], np.ptp(s), np.ptp(t), a)
    return best
OLD = [((-1250, 2900), (1450, 5200)), ((950, 3650), (2700, 4800))]      # 북촌, 궁궐, 종묘: 기와지붕이 많은 곳(남서, 북동 모서리)
hanok = lambda c, A, kind: kind in ('palace', 'temple', 'shrine', 'historic', 'gate') or any(a[0] < c[0] < b[0] and a[1] < c[1] < b[1] for a, b in OLD) and A < 330 and rg.random() < .62
shop = lambda c: -900 < c[0] < 900 and 1050 < c[1] < 2100 or np.hypot(c[0]-560, c[1]+1800) < 420 or np.hypot(c[0]-900, c[1]-2150) < 700      # 명동, 이태원, 충무로와 동대문 쪽의 상가
near, nk, box, seen, MADE = [], [], [], set(), {238866254, 1214950311, 1214950312, 1214950318, 1554014025, 1555991263, 378371654, 1554015589, 1554015590, 1573887524, 1573887525, 468254355, 304260844, 383097725, 1554012455, 244387320, 304260843}
files = sorted(glob.glob(f'{RAW}/c*.json'))+sorted(glob.glob(f'{RAW}/b*.json')); occ = np.zeros((M, M), bool); tall = {}
for f in files:
    inner = os.path.basename(f)[0] == 'c'
    for e in json.load(open(f))['elements']:
        if e['id'] in seen or e['id'] in MADE: continue
        seen.add(e['id']); t = e['tags']
        for P in poly(e)[0]:
            c = P.mean(0); r = float(np.hypot(*c))
            if r > 13500 or r < 170: continue
            A0 = abs(area(P)); lv = num(t.get('building:levels', '')); h = num(t.get('height', '')); kind = t.get('building', 'yes'); apt = kind == 'apartments' or kind == 'residential' and (lv or 0) > 6
            if A0 < (25 if r < 1800 else 45 if r < 3200 else 110 if r < 5000 else 420) or r > 5200 and A0 < 1100 and not (apt and A0 > 380 or (lv or 0) > 9 or (h or 0) > 30): continue
            P = simp(P, .6 if r < 1500 else 1.5)
            if len(P) < 3: continue
            if h is None:
                q = rg.random(); h = lv*(2.9 if apt else 3.6)+2 if lv else 46+rg.integers(-4, 5)*2.9 if apt and A0 > 330 else 6.5+q*6 if A0 < 160 else 10+q*8 if A0 < 420 else 13+q*q*26 if A0 < 1100 else 16+q*24 if A0 < 4500 else 14+q*10
                if kind in ('roof', 'garage', 'service', 'shed', 'greenhouse'): h = 4
            if h > 340: h = 555 if h > 500 else h
            hk = hanok(c, A0, kind); k = 3 if hk else 1 if apt and h > 15 else 2 if h > 42 or A0 > 1500 else 4 if shop(c) and h < 42 else 0
            if hk: h = min(h, 5.5+rg.random()*1.5+(5 if A0 > 300 else 0))
            if h > 150: tall[t.get('name', '?')] = (round(h), round(r))
            z = height(*P.T)
            if r < 1500 or (A0 > 5000 or h > 90) and r < 5000: near.append(P if area(P) > 0 else P[::-1]); nk.append((k, round(h*10), round(float(z.min())*10)))
            else: _, x, y, a, b, an = rect(P); g = math.sqrt(min(1, A0/max(a*b, 1))); box.append((x, y, a*g, b*g, math.degrees(an) % 180, h, k, float(z.min())))
            if r < 9900: occ[int((EXT-c[1])/EXT/2*M), int((c[0]+EXT)/EXT/2*M)] = True
reg = len(box)
# 건물이 등록되지 않은 시가지: 등록된 건물이 없는 400m 칸을 골라 길 방향에 맞춰 다세대 주택과 아파트를 채운다
cnt = np.zeros((70, 70)); [cnt.__setitem__((int((b[1]+14000)/400), int((b[0]+14000)/400)), cnt[int((b[1]+14000)/400), int((b[0]+14000)/400)]+b[2]*b[3]) for b in box]
GW = np.array(Image.fromarray((WOOD*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))) > 0; PK = np.array(mask(park)) > 0; gz = lambda x, y: float(height(x, y))
for gy in range(70):
    for gx in range(70):
        cx, cy = gx*400-13800, gy*400-13800; r = math.hypot(cx, cy)
        if not 3000 < r < 12500 or cnt[gy, gx] > 9000: continue
        z0 = gz(cx, cy); sl = max(abs(gz(cx+150, cy)-z0), abs(gz(cx, cy+150)-z0))
        if sl > 14 or z0 > -165: continue
        a = rg.random()*90; u, v = np.array((math.cos(math.radians(a)), math.sin(math.radians(a)))), np.array((-math.sin(math.radians(a)), math.cos(math.radians(a)))); apt = rg.random() < .35; st = (62, 34) if apt else (22, 17) if r < 6500 else (40, 34)
        for p in np.arange(-190, 190, st[0]):
            for q in np.arange(-190, 190, st[1]):
                c = np.array((cx, cy))+u*(p+rg.random()*3)+v*(q+rg.random()*3)
                if max(abs(c-(cx, cy))) > 196 or int(p/st[0]) % 5 == 4 and not apt or rg.random() < .07: continue
                if np.hypot(*c) < 9900 and (at(WET, *c) or at(GW, *c) or at(PK, *c) or at(ROADM, *c)): continue
                if apt: box.append((*c, 46, 12, a, 40+rg.integers(0, 6)*4, 1, gz(*c)-.5))
                else: s = st[0]/22; box.append((*c, 13*s+rg.random()*5, 11*s+rg.random()*3, a, 8+rg.integers(0, 5)*2.8, 0, gz(*c)-.5))
OUT['near'] = near; OUT['neark'] = np.array(nk, np.int16)
B = np.array(box); B = B[np.argsort(np.hypot(B[:, 0], B[:, 1]))]; OUT['bxy'] = np.round(B[:, :2]).astype(np.int16); OUT['bs'] = np.clip(np.round(np.column_stack([B[:, 2], B[:, 3], B[:, 4], B[:, 6]])), 1, 255).astype(np.uint8); OUT['bs'][:, 3] = B[:, 6]; OUT['bh'] = np.column_stack([np.round(B[:, 5]), np.round(B[:, 7])]).astype(np.int16)
print('건물 외곽선', len(near), sum(map(len, near)), '상자', reg, '채움', len(box)-reg, '높은 것', sorted(tall.items(), key=lambda q: -q[1][0])[:14])

# ── 나무: 숲의 다각형 안에 흩어 심는다. 길, 건물, 광장, 성벽, 케이블카 밑은 비운다
WALLS = {i: T1[i] for i in (764899029, 764899030, 764899031, 1279010529, 764899033, 771695711, 771695712)}; cable = T1[61855801]
F2 = Image.new('L', (M, M)); d2 = ImageDraw.Draw(F2); [d2.polygon(pf(P), fill=255) for P in wood if len(P) > 2]
for P in near: d2.polygon(pf(P), fill=0); d2.line(pf(np.vstack([P, P[:1]])), fill=0, width=7)
for b in box:
    if math.hypot(b[0], b[1]) < 2600: a = math.radians(b[4]); u, v = np.array((math.cos(a), math.sin(a)))*(b[2]/2+3), np.array((-math.sin(a), math.cos(a)))*(b[3]/2+3); c = np.array(b[:2]); d2.polygon(pf([c+u+v, c-u+v, c-u-v, c+u-v]), fill=0)
OK = (np.array(F2) > 0) & ~FINE; tr = []
g = np.arange(-2550, 2550, 7.6); X, Y = [q.ravel() for q in np.meshgrid(g, g)]; Y = Y+3.8*(np.round((X+2550)/7.6) % 2); X = X+rg.uniform(-2.9, 2.9, X.shape); Y = Y+rg.uniform(-2.9, 2.9, Y.shape); r = np.hypot(X, Y)
keep = OK[np.clip(((2600-Y)/5200*M).astype(int), 0, M-1), np.clip(((X+2600)/5200*M).astype(int), 0, M-1)]; core = (r < 330) & (raw(X, Y) > -75); keep |= core      # 정상 둘레는 지도에 숲으로 그려지지 않은 비탈도 나무로 덮는다
thin = rg.random(X.shape) < np.where(r < 420, 1, np.where(r < 1300, .86, .62)); keep &= thin; X, Y = X[keep], Y[keep]
hit = np.zeros(X.shape, bool)
for P, _ in PADS: hit |= polydist(X, Y, P) < 2.8
for L, w in TRAILS: hit |= segdist(X, Y, L[:, :2])[0] < w/2+2.4
for i in (1532071135, 1574127610, 1383093518, 1383093522, 1383093509, 1383093512, 1383093515, 1383093516, 1383093513, 1555991257, 1554647130): hit |= segdist(X, Y, T1[i])[0] < 2.6
for i in (244387320, 304260843, 1573887524, 1573887525, 1554012455, 383097725): hit |= polydist(X, Y, T1[i]) < 4
for P in WALLS.values(): hit |= segdist(X, Y, P)[0] < 3.6
hit |= segdist(X, Y, cable)[0] < 9; X, Y = X[~hit], Y[~hit]; n = len(X)
nz = lambda s: np.sin(X/s+1.3)*np.cos(Y/s*1.1-.7)+np.sin(X/s*.43-Y/s*.61)
kind = np.where(nz(70)+rg.normal(0, .55, n) > 1.0, 0, np.where(rg.random(n) < .12, 2, 1)); size = np.where(kind == 0, .95, 1.)*(.72+.5*rg.random(n))      # 0 소나무, 1 참나무 같은 넓은잎나무, 2 벚나무
o = np.argsort(np.hypot(X, Y)); OUT['tree'] = np.round(np.column_stack([X, Y])[o]*10).astype(np.int16); OUT['treek'] = np.column_stack([kind, np.round(size*100)])[o].astype(np.uint8); print('나무', n, np.bincount(kind))

# ── 산 이름과 정상부의 선들
pk = []
for e in load('peak'):
    h = num(e['tags'].get('ele', '')); n = e['tags'].get('name', '')
    if h and n in ('북악산', '인왕산', '북한산', '백운대', '보현봉', '문수봉', '관악산', '청계산', '안산', '도봉산', '자운봉', '수락산', '불암산', '아차산', '용마산', '남한산', '우면산', '구룡산', '대모산', '만경대', '인수봉'): pk.append((n, *[round(v) for v in xy([e])[0]], round(h)))
line = lambda i, st=3: np.column_stack([(q := walk(T1[i], st)), height(*q.T)])
# 케이블카의 줄: 두 승강장과 두 지주 사이가 조금씩 처진다. 지주의 높이와 처짐은 추정
Cz = [1.6, float(height(*cable[1]))+17, float(height(*cable[2]))+21, float(height(*cable[3]))+9.5]; CB = []
for i in range(3):
    a, b = cable[i], cable[i+1]; L = np.hypot(*(b-a)); t = np.linspace(0, 1, max(2, int(L/6)))[(1 if i else 0):]; CB += list(np.column_stack([a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, Cz[i]+(Cz[i+1]-Cz[i])*t-.03*L*4*t*(1-t)]))
CB = np.array(CB); OUT['cable'] = CB.astype(np.float32); print('케이블', np.round(Cz, 1), '가장 낮은 틈', (CB[:, 2]-height(*CB[:, :2].T))[4:-4].min().round(1), '길이', np.sqrt((np.diff(CB, axis=0)**2).sum(1)).sum().round())
OUT['loop'], OUT['spur'], OUT['path'] = LOOP.astype(np.float32), SPUR.astype(np.float32), PATHS[0].astype(np.float32); OUT['wall'] = [line(i) for i in WALLS]; OUT['stairs'] = [line(i, 2.5) for i in (1532071135, 1574127610, 1383093518, 1383093522, 1383093509, 1383093512, 1383093515, 1383093516, 1383093513, 1554647130, 244396458)]
SITE = {str(i): T1[i] for i in (1214950319, 1214950316, 1214950315, 1214950314, 1214950320, 1214950313, 1214950318, 1214950311, 1214950312, 238866254, 378371654, 468254355, 304260844, 383097725, 1555991263, 1554014025, 1554015589, 1554015590, 1573887524, 1573887525, 1554012455, 244387320, 304260843, 379943264, 61855801)}
def pack(D, meta):
    """앞의 4바이트는 목록(JSON)의 길이. 목록의 [형, 자리, 개수]가 뒤에 이어진 배열을 가리킨다 (3d/shared/stage.js의 readPack)"""
    B, L, o = [], dict(meta), 0; T = {'uint8': 'u1', 'int16': 'i2', 'uint16': 'u2', 'float32': 'f4', 'int32': 'i4'}
    def put(n, a):
        nonlocal o; a = np.ascontiguousarray(a); b = a.tobytes(); b += b'\0'*(-len(b) % 4); L[n] = [T[a.dtype.name], o, int(a.size)]; B.append(b); o += len(b)
    for n, a in D.items():
        if not isinstance(a, list): put(n, a); continue
        q = np.concatenate(a); s = 1 if np.abs(q[:, :2]).max() > 3200 else 10; q = q*[s, s, 10][:q.shape[1]]; L[n+'_s'] = s; put(n, np.round(q).astype(np.int16)); put(n+'_n', np.array([len(p) for p in a], np.uint16))
    j = json.dumps(L, ensure_ascii=False, separators=(',', ':')).encode(); j += b' '*(-len(j) % 4); return np.uint32(len(j)).tobytes()+j+b''.join(B)
f = HERE+'/web/src/scene.bin.gz'; raw_ = pack(OUT, {'asl': ASL, 'na': NA, 'peaks': pk, 'pylon': [[round(float(v), 2) for v in (*cable[i], height(*cable[i]), Cz[i])] for i in (1, 2)], 'site': {k: np.round(v, 2).tolist() for k, v in SITE.items()}}); open(f, 'wb').write(gzip.compress(raw_, 9, mtime=0)); print('scene', len(raw_), os.path.getsize(f)); print([p for p in pk])
