"""표고와 지도 원자료를 모델과 화면이 함께 쓰는 자료(web/src/site.bin.gz) 하나로 줄인다. 자료를 새로 받을 때만 쓴다.
  python prepare_data.py <원자료 폴더>
원자료: Copernicus_DSM_COG_10_N34_00_E127_00_DEM.tif (https://copernicus-dem-30m.s3.amazonaws.com),
  near.json, coast.json, roads.json, bld.json, peak.json (Overpass API, out tags geom. near는 북위 34.405~34.465 동경 127.495~127.565, 나머지는 34.36~34.60, 127.38~127.72),
  ne_10m_land, ne_50m_land, ne_10m_minor_islands, ne_10m_urban_areas.geojson (Natural Earth)
좌표: 제2발사대의 가운데가 원점(북위 34.43177, 동경 127.53439도), x 동쪽, y 북쪽 [m]. 높이 0은 발사장 바닥이고 해발은 자료의 asl이다
표고: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
지도: (c) OpenStreetMap contributors, ODbL 1.0   세계의 땅과 도시: Natural Earth, 공유 저작물"""
import gzip, json, math, os, struct, sys
import numpy as np
from PIL import Image, ImageDraw
Image.MAX_IMAGE_PIXELS = None
RAW, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__)); LA, LO = 34.43177, 127.53439; KX, KY = 111320*math.cos(math.radians(LA)), 110940
load = lambda n: json.load(open(f'{RAW}/{n}.json'))['elements']
xy = lambda g: np.array([((p['lon']-LO)*KX, (p['lat']-LA)*KY) for p in g if p])
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
dem = np.array(Image.open(f'{RAW}/Copernicus_DSM_COG_10_N34_00_E127_00_DEM.tif')).astype(float)
def sample(X, Y):
    fx, fy = np.clip((LO+X/KX-127)*3600, 0, 3598.9), np.clip((35-LA-Y/KY)*3600, 0, 3598.9); i, j = fx.astype(int), fy.astype(int); u, v = fx-i, fy-j
    return (dem[j, i]*(1-u)+dem[j, i+1]*u)*(1-v)+(dem[j+1, i]*(1-u)+dem[j+1, i+1]*u)*v
def blur(a, s):
    r = int(3*s+1); k = np.exp(-.5*(np.arange(-r, r+1)/s)**2); k /= k.sum()
    for ax in (0, 1): p = np.pad(a, [(r, r) if i == ax else (0, 0) for i in (0, 1)], 'edge'); a = sum(w*np.take(p, np.arange(q, q+a.shape[ax]), ax) for q, w in enumerate(k))
    return a
def far(m):
    """참인 칸까지의 거리[칸]. 가장 가까운 칸의 자리를 이웃에게 건네며 퍼뜨린다"""
    h, w = m.shape; Y, X = np.mgrid[:h, :w]; ny, nx = np.where(m, Y, -9999), np.where(m, X, -9999); s = 1 << int(math.log2(max(h, w)))
    d = np.where(m, 0., 1e12)
    while s:
        for dy in (-s, 0, s):
            for dx in (-s, 0, s):
                if not dy and not dx: continue
                a, b = np.roll(ny, (dy, dx), (0, 1)), np.roll(nx, (dy, dx), (0, 1)); e = np.where(a > -9999, (a-Y)**2.+(b-X)**2., 1e12); k = e < d; d = np.where(k, e, d); ny, nx = np.where(k, a, ny), np.where(k, b, nx)
        s //= 2
    return np.sqrt(d)
signed = lambda m: far(~m)-far(m)      # 안쪽이 양수
def rings(W):
    W = [np.asarray(w) for w in W if len(w) > 1]; R = []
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
def simp(P, tol):
    P = np.array(P, float); keep = np.zeros(len(P), bool); keep[[0, -1]] = True; st = [(0, len(P)-1)]
    if len(P) > 3 and np.allclose(P[0], P[-1]): k = int(np.argmax(np.hypot(*(P-P[0]).T))); keep[k] = True; st = [(0, k), (k, len(P)-1)]
    while st:
        a, b = st.pop()
        if b-a < 2: continue
        d = P[b]-P[a]; L = np.hypot(*d) or 1e-9; q = P[a+1:b]-P[a]; e = abs(q[:, 0]*d[1]-q[:, 1]*d[0])/L; k = int(np.argmax(e))
        if e[k] > tol: k += a+1; keep[k] = True; st += [(a, k), (k, b)]
    return P[keep]
def walk(P, step): P = np.asarray(P, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; q = np.linspace(0, s[-1], max(2, int(round(s[-1]/step))+1)); return np.stack([np.interp(q, s, P[:, k]) for k in (0, 1)], 1)
OUT = {}; META = {}
near = {e['id']: e for e in load('near')}; coast = [xy(e['geometry']) for e in {e['id']: e for e in load('coast')}.values()]
# ── 가까운 땅: 5m 칸
S = 5; X0, X1, Y0, Y1 = -2100, 780, -960, 2960; W, H = (X1-X0)//S+1, (Y1-Y0)//S+1; X, Y = np.meshgrid(X0+np.arange(W)*S, Y0+np.arange(H)*S)
def fill(polys, k=2):
    im = Image.new('L', (W*k, H*k)); d = ImageDraw.Draw(im)
    for P in polys: d.polygon([((x-X0)/S*k+k/2, (y-Y0)/S*k+k/2) for x, y in P], fill=255)
    return np.array(im.resize((W, H), Image.BOX)) > 127
land = fill([r for r in rings(coast) if len(r) > 3 and np.allclose(r[0], r[-1], atol=.1)]); sd = signed(land)*S; Z = blur(sample(X, Y), 2.2)
byname = lambda n: next(xy(e['geometry']) for e in near.values() if (e.get('tags') or {}).get('name') == n and 'geometry' in e)
PLAT = next(xy(e['geometry']) for e in near.values() if (e.get('tags') or {}).get('aeroway') == 'spaceport' and 'name' not in e['tags']); m = fill([PLAT]); ASL = float(np.median(Z[m])); print('발사장 해발', ASL)
Z = np.where(land, np.maximum(Z-4*ss(20, 120, sd), 1.2+np.minimum(sd, 40)*.28), 0)-ASL; clear = np.zeros((H, W), np.uint8)
B = []      # 건물 [id, 바닥 높이, 다각형]
def flat(P, z, skirt, code=0, grow=0):
    global Z; d = signed(fill([P]))*S+grow; k = ss(-skirt, 0, d); Z = Z*(1-k)+z*k
    if code: clear[d >= 0] = code
bl = [(e['id'], xy(e['geometry'])[:-1]) for e in near.values() if 'geometry' in e and 'building' in (e.get('tags') or {}) and len(e['geometry']) > 3]
# 가까이 모인 건물은 한 터로 묶어 같은 높이로 고른다
grp = []
for i, P in bl:
    c = P.mean(0); on = fill([PLAT])[int(np.clip((c[1]-Y0)/S, 0, H-1)), int(np.clip((c[0]-X0)/S, 0, W-1))]; g = 'pad' if on else 'mab' if -160 < c[0] < 60 and 940 < c[1] < 1120 else 'mcc' if 1660 < c[1] < 1740 and c[0] < -60 else None; grp.append(g)
MAB = [(-206, 1086), (-180, 1036), (-150, 1012), (-60, 1000), (-20, 940), (62, 955), (85, 1040), (75, 1150), (-58, 1152), (-120, 1124)]; zm = float(np.median(Z[fill([MAB])])); flat(MAB, zm, 30, 1); print('조립동 터', zm)
MCCP = [(-330, 1690), (-330, 1740), (-255, 1745), (-60, 1745), (-55, 1675), (-200, 1660), (-320, 1665)]; zc = float(np.median(Z[fill([MCCP])])); flat(MCCP, zc, 24, 1); print('통제동 터', zc)
for (i, P), g in zip(bl, grp):
    if g: continue
    c = P.mean(0)
    if not (X0+40 < c[0] < X1-40 and Y0+40 < c[1] < Y1-40) or np.hypot(*(P-c).T).max() < 5: continue
    q = fill([P]); z = float(np.median(Z[q])) if q.any() else float(Z[int((c[1]-Y0)/S), int((c[0]-X0)/S)]); flat(P, z, 22, 1, 9)
# 길: 가운데 선의 높이를 길을 따라 고르게 하고, 둘레의 땅을 그 높이로 깎거나 돋운다
ROAD = []; KIND = {'primary': (7.4, 2), 'secondary': (7, 2), 'tertiary': (6.6, 2), 'unclassified': (6, 2), 'residential': (5, 1), 'service': (6.4, 1), 'track': (3, 0)}
at = lambda A, p: A[np.clip(np.round((p[:, 1]-Y0)/S).astype(int), 0, H-1), np.clip(np.round((p[:, 0]-X0)/S).astype(int), 0, W-1)]
def bil(A, p):
    fx, fy = np.clip((p[:, 0]-X0)/S, 0, W-1.01), np.clip((p[:, 1]-Y0)/S, 0, H-1.01); i, j = fx.astype(int), fy.astype(int); u, v = fx-i, fy-j; return (A[j, i]*(1-u)+A[j, i+1]*u)*(1-v)+(A[j+1, i]*(1-u)+A[j+1, i+1]*u)*v
num = np.zeros((H, W)); den = np.zeros((H, W)); best = np.full((H, W), 1e9); plat = fill([PLAT])
for e in near.values():
    t = e.get('tags') or {}; k = t.get('highway')
    if e['type'] != 'way' or k not in KIND or 'geometry' not in e or t.get('name') == '나로터널': continue
    p = xy(e['geometry']); ins = (p[:, 0] > X0+30) & (p[:, 0] < X1-30) & (p[:, 1] > Y0+30) & (p[:, 1] < Y1-30)
    if ins.sum() < 2: continue
    p = p[ins]; p = walk(p, 5)
    if len(p) < 3: continue
    w = KIND[k][0]; z = bil(Z, p); n = len(p); r = min(14, max(2, n//5)); q = np.pad(z, r, 'edge'); q[:r], q[-r:] = 2*z[0]-z[r:0:-1] if n > r else z[0], 2*z[-1]-z[-2:-r-2:-1] if n > r else z[-1]; zz = np.convolve(q, np.hanning(2*r+3)[1:-1]/np.hanning(2*r+3)[1:-1].sum(), 'valid'); on = at(plat, p); zz = np.where(on, 0, zz)
    ROAD.append((e['id'], k, w, KIND[k][1], p, zz))
    for (a, b), za, zb in zip(zip(p[:-1], p[1:]), zz[:-1], zz[1:]):
        i0, i1 = int((min(a[0], b[0])-24-X0)/S), int((max(a[0], b[0])+24-X0)/S)+2; j0, j1 = int((min(a[1], b[1])-24-Y0)/S), int((max(a[1], b[1])+24-Y0)/S)+2; sl = (slice(max(j0, 0), j1), slice(max(i0, 0), i1)); d = b-a; L = d@d or 1e-9
        t_ = np.clip(((X[sl]-a[0])*d[0]+(Y[sl]-a[1])*d[1])/L, 0, 1); q = np.hypot(X[sl]-a[0]-t_*d[0], Y[sl]-a[1]-t_*d[1]); wt = np.exp(-(q/4.5)**2)+1e-9*(q < 24); num[sl] += wt*(za+(zb-za)*t_); den[sl] += wt; best[sl] = np.minimum(best[sl], q-w/2)
zr = np.where(den > 0, num/np.maximum(den, 1e-12), Z); k = np.where(den > 0, ss(19, 3, best), 0); Z = Z*(1-k)+zr*k; clear[best < 3.5] = np.maximum(clear[best < 3.5], 2)
# 발사장은 나중에 고른다: 0m
flat(PLAT, 0, 26, 1); Z[~land] = np.maximum(-34, -2.2+sd[~land]*.22); Z = np.where(land & (sd < 14), np.minimum(Z, -ASL+1.0+sd*.9), Z); Z[~land] = -ASL+np.maximum(-34, sd[~land]*.30)-.4
OUT['h'] = np.round(Z*20).clip(-32000, 32000).astype(np.int16); OUT['clear'] = clear; META['near'] = [X0, Y0, S, W, H]; META['asl'] = round(ASL, 1)
OUT['sd'] = np.clip(128+sd[::2, ::2]/2.5, 0, 255).astype(np.uint8); META['sd'] = [X0, Y0, S*2, *OUT['sd'].shape[::-1]]
# ── 먼 섬들: 80m 칸
FS = 80; fx0, fy0, n = -24000, -20000, 560; FX, FY = np.meshgrid(fx0+np.arange(n)*FS, fy0+np.arange(n)*FS); F = blur(sample(FX, FY), .6); OUT['far'] = np.round(F*4).clip(0, 32000).astype(np.int16); META['far'] = [fx0, fy0, FS, n, n]
# ── 지구 그림에 쓰는 땅: 1도 칸(표고 자료), 한국 둘레, 아시아(자연 지구). r = 바닷가까지의 거리, g = 높이나 도시
M = 1400; D = np.array(Image.fromarray((dem > .6).astype(np.uint8)*255).resize((M, M), Image.BOX)) > 100; hh = np.array(Image.fromarray(dem.astype(np.float32)).resize((M, M), Image.BOX)); OUT['tile'] = np.stack([np.clip(128+signed(D)*9, 0, 255), np.clip(np.sqrt(np.maximum(hh, 0)/1000)*255, 0, 255)], -1).astype(np.uint8); META['tile'] = [127, 34, 1, 1, M, M]
def world(files, lon0, lat0, lon1, lat1, res, gain):
    k = 2; w, h = int((lon1-lon0)/res), int((lat1-lat0)/res); im = Image.new('L', (w*k, h*k)); ur = Image.new('L', (w*k, h*k)); pt = lambda r: [((x-lon0)/res*k, (lat1-y)/res*k) for x, y, *_ in r]
    for f, I in files+[('ne_10m_urban_areas', ur)]:
        d = ImageDraw.Draw(im if I is None else I)
        for ft in json.load(open(f'{RAW}/{f}.geojson'))['features']:
            g = ft['geometry']
            for P in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
                a = np.array([q[:2] for q in P[0]])
                if a[:, 0].max() < lon0 or a[:, 0].min() > lon1 or a[:, 1].max() < lat0 or a[:, 1].min() > lat1: continue
                d.polygon(pt(P[0]), fill=255); [d.polygon(pt(q), fill=0) for q in P[1:]]
    a = np.array(im.resize((w, h), Image.BOX)) > 127; u = blur(np.array(ur.resize((w, h), Image.BOX)).astype(float), 1.1); return np.stack([np.clip(128+signed(a)*gain, 0, 255), np.clip(u, 0, 255)], -1).astype(np.uint8)
OUT['korea'] = world([('ne_10m_land', None), ('ne_10m_minor_islands', None)], 123, 31, 133, 41, .0085, 9); META['korea'] = [123, 31, 10, 10, *OUT['korea'].shape[1::-1]]
OUT['asia'] = world([('ne_50m_land', None)], 90, -40, 170, 60, .08, 14); META['asia'] = [90, -40, 80, 100, *OUT['asia'].shape[1::-1]]
# ── 건물과 선
q1 = lambda P: [[round(float(a), 1), round(float(b), 1)] for a, b in P]
META['bld'] = [[i, round(float(at(Z, P.mean(0)[None])[0]), 2), q1(P), {k: v for k, v in near[i]['tags'].items() if k in ('name', 'man_made', 'tower:type', 'aeroway', 'height')}] for i, P in bl if X0 < P.mean(0)[0] < X1 and Y0 < P.mean(0)[1] < Y1]
META['road'] = [[k, w, c, [[round(float(a), 1), round(float(b), 1), round(float(z), 2)] for (a, b), z in zip(p, zz)]] for i, k, w, c, p, zz in ROAD]
META['line'] = [[t.get('barrier') or t.get('man_made') or t.get('aeroway') or t.get('amenity'), q1(xy(e['geometry']))] for e in near.values() for t in [e.get('tags') or {}] if e['type'] == 'way' and 'geometry' in e and 'building' not in t and ('barrier' in t or t.get('man_made') in ('pipeline', 'pier', 'breakwater') or t.get('aeroway') in ('flame_trench', 'helipad') or t.get('amenity') == 'parking')]
META['plat'] = q1(PLAT)
village = [np.array(xy(e['geometry'])).mean(0) for e in load('bld')]; META['town'] = [[round(float(a)), round(float(b))] for a, b in village if not (X0 < a < X1 and Y0 < b < Y1)]
META['peaks'] = [[(e.get('tags') or {}).get('name'), *[round(float(v)) for v in xy([e])[0]]] for e in load('peak') if e['type'] == 'node' and (e.get('tags') or {}).get('natural') == 'peak']
blob = b''; idx = dict(META)
for k, a in OUT.items():
    if a.dtype == np.int16: a = np.concatenate([a[:, :1], np.diff(a.astype(np.int32), axis=1).astype(np.int16)], 1)      # 옆 칸과의 차이로 적어 두면 잘 줄어든다
    blob += b'\0'*(-len(blob) % 4); idx[k+'_'] = [{'int16': 'i2', 'uint8': 'u1'}[str(a.dtype)], len(blob), a.size]; blob += a.tobytes()
js = json.dumps(idx, ensure_ascii=False, separators=(',', ':')).encode(); js += b' '*(-(len(js)) % 4); f = f'{HERE}/web/src/site.bin.gz'
with open(f, 'wb') as o: o.write(gzip.compress(struct.pack('<I', len(js))+js+blob, 9, mtime=0))
print({k: v.shape for k, v in OUT.items()}, 'json', len(js), os.path.getsize(f))
