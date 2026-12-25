"""공개 자료를 모델이 쓰는 작은 파일(data/suncheonman.npz)로 줄인다. 원자료를 다시 받을 때만 필요하다(numpy, scipy, Pillow).
  python make_data.py <원자료 폴더>
원자료 폴더
  dem.tif, dem35.tif   Copernicus DEM GLO-30, 타일 N34 E127과 N35 E127 (https://copernicus-dem-30m.s3.amazonaws.com)
  stack.npz            Sentinel-2 L2A 45장(2023년 10월 ~ 2026년 12월, 구름 1% 미만)의 10m 창: nw(수분 지수), nd(식생 지수), ids, x0, y1
                       (https://sentinel-cogs.s3.us-west-2.amazonaws.com)
  aug.npz              Sentinel-2 L2A 2024년 8월 31일의 빨강과 초록 띠(칠면초 자리)
  kompsat.jpg, kaff.npy  아리랑 2호 "순천만 습지"(한국항공우주연구원, 공공누리 제1유형)와 그 사진을 UTM에 맞춘 아핀 변환
  osm1.json, osm2.json, osm4.json  Overpass API: 자연과 땅 이용, 길과 건물, 넓은 해안선
표고: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
위성: Contains modified Copernicus Sentinel data 2023-2026
지도: (c) OpenStreetMap contributors, ODbL 1.0
좌표: x 동쪽, y 북쪽 [m], 원점 북위 34.875도 동경 127.513도"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS = None
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); LAT, LON = 34.875, 127.513; KX, KY = 111320*math.cos(math.radians(LAT)), 110930
R = np.random.RandomState(3); ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))

# ── 자리 맞추기: UTM 52N
def utm(lat, lon, lon0=129.):
    a = 6378137.; f = 1/298.257223563; e2 = f*(2-f); ep = e2/(1-e2); p, l = math.radians(lat), math.radians(lon-lon0); N = a/math.sqrt(1-e2*math.sin(p)**2); T = math.tan(p)**2; C = ep*math.cos(p)**2; A = l*math.cos(p)
    M = a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*math.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*math.sin(4*p)-(35*e2**3/3072)*math.sin(6*p))
    return .9996*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep)*A**5/120)+500000, .9996*(M+N*math.tan(p)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep)*A**6/720))
O_ = utm(LAT, LON); a = utm(LAT, LON+.01); b = utm(LAT+.01, LON); JA = [(a[0]-O_[0])/(KX*.01), (b[0]-O_[0])/(KY*.01), (a[1]-O_[1])/(KX*.01), (b[1]-O_[1])/(KY*.01)]
to_utm = lambda x, y: (x*JA[0]+y*JA[1], x*JA[2]+y*JA[3])
def cubic(a, x, y): return nd.map_coordinates(np.asarray(a, np.float32), [y, x], order=3, mode='nearest')
def lin(a, x, y): return nd.map_coordinates(np.asarray(a, np.float32), [y, x], order=1, mode='nearest')
class Grid:
    def __init__(s, x0, y0, h, n): s.x0, s.y0, s.h, s.n = x0, y0, h, n; s.xs = x0+(np.arange(n)+.5)*h; s.ys = y0+(np.arange(n)+.5)*h; s.X, s.Y = np.meshgrid(s.xs, s.ys)      # 행 0 = 남쪽
    def px(s, p): p = np.asarray(p, float); return [((x-s.x0)/s.h-.5, (y-s.y0)/s.h-.5) for x, y in p]
    def poly(s, L): im = Image.new('L', (s.n, s.n)); d = ImageDraw.Draw(im); [d.polygon(s.px(p), fill=1) for p in L if len(p) > 2]; return np.array(im) > 0
    def line(s, L, w=1): im = Image.new('L', (s.n, s.n)); d = ImageDraw.Draw(im); [d.line(s.px(p), fill=1, width=w) for p in L]; return np.array(im) > 0
dist = lambda m, h: nd.distance_transform_edt(~m)*h if m.any() else np.full(m.shape, 1e4)
def blobs(m):
    lb, n = nd.label(m); sz = nd.sum(np.ones_like(lb), lb, np.arange(n+1)); sz[0] = 0; return sz[lb]      # 덩어리마다의 화소 수
sdf = lambda m, h: (nd.distance_transform_edt(m)-nd.distance_transform_edt(~m))*h     # 안쪽이 양수

DEM = np.vstack([np.array(Image.open(f'{SRC}/dem35.tif')), np.array(Image.open(f'{SRC}/dem.tif'))]).astype(np.float32)
def dem(X, Y, o=cubic): return o(DEM, (LON+X/KX-127)*3600, (36-LAT-Y/KY)*3600)
S = np.load(f'{SRC}/stack.npz'); IDS = [str(i) for i in S['ids']]; MO = np.array([int(i.split('_')[2][4:6]) for i in IDS]); SX, SY = float(S['x0']), float(S['y1'])
s2 = lambda a, X, Y, o=cubic: (lambda e, n: o(a, (O_[0]+e-SX)/10-.5, (SY-O_[1]-n)/10-.5))(*to_utm(X, Y))
WET = (S['nw'][1:] > 0).mean(0).astype(np.float32); NW = np.median(S['nd'][(MO == 12) | (MO <= 1)], 0); NS = np.median(S['nd'][(MO >= 8) & (MO <= 9)], 0); NO = np.median(S['nd'][MO == 10], 0)
AUG = np.load(f'{SRC}/aug.npz')      # 2024-08-31의 red, green (칠면초가 붉게 보이는 날)

# ── 지도의 선과 면
EL = {}
for i in (1, 2, 4):
    for e in json.load(open(f'{SRC}/osm{i}.json'))['elements']: EL[e['type'], e['id']] = e
P = lambda g: np.array([((q['lon']-LON)*KX, (q['lat']-LAT)*KY) for q in g if q])
def geo(test):
    out = []
    for e in EL.values():
        t = e.get('tags', {})
        if test(t): out += [P(g) for g in ([e['geometry']] if 'geometry' in e else [m['geometry'] for m in e.get('members', []) if 'geometry' in m and m.get('role') != 'inner'])]
    return [p for p in out if len(p) > 1]
way = lambda i: P(EL['way', i]['geometry'])
def simp(p, eps):   # 더글러스-포이커
    p = np.array(p); keep = np.zeros(len(p), bool); keep[[0, -1]] = True; st = [(0, len(p)-1)]
    while st:
        a, b = st.pop()
        if b-a < 2: continue
        d = p[b]-p[a]; L = np.hypot(*d); q = p[a+1:b]-p[a]; e = np.abs(q[:, 0]*d[1]-q[:, 1]*d[0])/L if L > 1e-6 else np.hypot(*q.T); k = int(e.argmax())
        if e[k] > eps: keep[a+1+k] = True; st += [(a, a+1+k), (a+1+k, b)]
    return p[keep]
COAST = geo(lambda t: t.get('natural') == 'coastline'); WAT = geo(lambda t: t.get('natural') == 'water'); WETL = geo(lambda t: t.get('natural') == 'wetland'); FARM = geo(lambda t: t.get('landuse') == 'farmland')
HW = lambda *k: geo(lambda t: t.get('highway') in k)
MAJOR, MINOR, TRACK = HW('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'trunk_link', 'primary_link', 'secondary_link', 'motorway_link'), HW('residential', 'unclassified', 'tertiary_link', 'living_street', 'service'), HW('track', 'cycleway')
DYKE = [way(1235344284), way(554798887), way(477218987), way(549848843)]

# ── 1. 가까운 땅 (2.25m 격자 2048 x 2048)
G = Grid(-2900., -3100., 2.25, 2048); X, Y, H = G.X, G.Y, G.h
wet = np.clip(nd.gaussian_filter(s2(WET, X, Y), 1.6), 0, 1); nw, ns, no = s2(NW, X, Y), s2(NS, X, Y), s2(NO, X, Y)
bar = G.line(COAST, 2) | G.line([way(1265521088)], 2); lab, n = nd.label(~bar); at = lambda x, y: (int((y-G.y0)/H), int((x-G.x0)/H)); sea = lab == lab[at(-1200, -1500)]; sea |= nd.binary_dilation(sea, iterations=2) & bar; print('바다 비율', sea.mean())
river = nd.binary_opening(wet > .55, iterations=1) & ~sea & (Y > 850) & (X > -200) & (X < 760); water = G.poly(WAT) & ~sea
# 갯벌의 높이: 맑은 날 45장에서 물에 잠긴 비율이 클수록 낮다 (절대 높이는 추정)
zt = np.interp(wet, [0, .03, .10, .22, .45, .70, .90, .97, 1], [1.72, 1.55, 1.28, 1.0, .45, -.25, -.95, -1.5, -1.9]); deep = nd.binary_fill_holes(nd.binary_closing(nd.gaussian_filter(wet, 2) > .95, iterations=4)); zt -= 2.1*ss(0, 26, nd.distance_transform_edt(deep)*H)
# 물골: 아리랑 2호 사진에서 물이 비쳐 밝게 빛나는 가는 줄기
K = np.asarray(Image.open(f'{SRC}/kompsat.jpg').convert('L')).astype(np.float32); C = np.load(f'{SRC}/kaff.npy'); e, n_ = to_utm(X, Y); ko = lin(K, C[0, 0]*e+C[0, 1]*n_+C[0, 2], C[1, 0]*e+C[1, 1]*n_+C[1, 2])
bg = nd.median_filter(ko[::4, ::4], 15); bg = nd.zoom(bg, 4, order=1); cr = nd.gaussian_filter(ko, .7)-bg; cr = (cr > 16) & sea & (Y > -900+.9*np.maximum(0, -1500-X)) & ~((X > -1150) & (X < -80) & (Y < -640)) & (nd.distance_transform_edt(deep) == 0)
cr = blobs(nd.binary_closing(cr, iterations=1)) > 60; cw = nd.distance_transform_edt(cr)*H; creek = nd.gaussian_filter(np.where(cr, np.minimum(1, .45+cw/9), 0).astype(np.float32), .9)
open_ = ss(.97, .75, wet); zt -= creek*(.35+1.1*ss(.05, .5, wet))*open_
# 땅: 표고 자료. 논은 평평하게
roadM, roadm, roadt = G.line(MAJOR), G.line(MINOR), G.line(TRACK); dM, dm, dt = dist(roadM, H), dist(roadm, H), dist(roadt, H)
z0 = dem(X, Y); farm = G.poly(FARM); wood = nw > .40; flat = nd.gaussian_filter(np.minimum(z0, 30), 25); gx, gy = np.gradient(nd.gaussian_filter(z0, 9), H); slope = np.hypot(gx, gy)
low = ~sea & (z0 < 9) & (slope < .05) & ~wood; land = np.where(farm | low, np.minimum(flat, 6), nd.gaussian_filter(z0, 5)); w = nd.gaussian_filter((farm | low).astype(np.float32), 5); land = np.maximum(land*w+nd.gaussian_filter(z0, 4)*(1-w), 1.3)
upwet = G.poly(WETL) & ~sea; upwet |= (dist(river, H) < 230) & ~sea & ~farm & (X > -30) & (X < 640) & (Y > 1010) & ~wood & (nw < .33) & (dm > 9) & (dM > 9); upwet = nd.binary_opening(upwet, iterations=2)
z = np.where(sea, zt, land); z = np.where(upwet & ~river, np.minimum(z, 1.55), z); z = np.where(river, -.4-2.8*ss(0, 26, nd.distance_transform_edt(river)*H), z); z = np.where(water, np.minimum(z, 1.0)-1.4*ss(0, 7, nd.distance_transform_edt(water)*H), z); sm = nd.gaussian_filter(z, 1.3); edge = nd.binary_dilation(sea ^ nd.binary_erosion(sea), iterations=4); z = np.where(edge | river | water, sm, z)
dd = dist(G.line([p for p in DYKE]), H); cd = dist(bar & (X < 700), H); top = 4.1; z = np.maximum(z, np.where((dd < 16) & ~river, top-np.maximum(0, dd-2.6)*.45, -99))      # 둑: 높이는 추정
cd2 = dist(bar & ~wood & (X < 660) & (Y < 400), H); z = np.maximum(z, np.where((cd2 < 12) & (wet < .8), 3.0-np.maximum(0, cd2-2)*.42, -99)); z = np.where((dM < 7) & ~sea, np.maximum(z, nd.gaussian_filter(z, 4)+.5), z)
# 섬(솔섬)
isl = dist(G.poly([way(22786036)]), H); z = np.where(isl < 45, np.maximum(z, 9*ss(26, -20, sdf(~G.poly([way(22786036)]), H)+0)*(.8+.2*np.sin(X*.11))), z)
# 갈대: 겨울에도 마른 줄기가 남아 식생 지수가 갯벌보다 높은 곳
rz = (sea & (wet < .60)) | upwet; rv = nd.gaussian_filter(np.maximum(nw*1.0, no*.55), 1.2); ko2 = nd.gaussian_filter(ko, 2.5); reed = rz & (rv > .118) & (cd2 > 5) & (dd > 9) & ~wood | (upwet & ~river & ~water & (dd > 8) & (wet < .4)); reed &= ~(creek > .35)
KC = np.asarray(Image.open(f'{SRC}/kompsat.jpg').convert('RGB')).astype(np.float32); kc = [nd.gaussian_filter(lin(KC[..., k], C[0, 0]*e+C[0, 1]*n_+C[0, 2], C[1, 0]*e+C[1, 1]*n_+C[1, 2]), 1.3) for k in (0, 1)]; brown = kc[0]/np.maximum(kc[1], 1); KR = brown
reed |= sea & (wet < .62) & (brown > .985) & (kc[1] < 95) & (creek < .3) & (cd2 > 4) & (dd > 9) & (Y > -1150) & (Y < 900) & ~((X < -1700) & (Y < -780))      # 갈대는 갈색, 갯벌은 잿빛 녹색
# 둥근 갈대섬: 2026년 10월 위성 사진에서 읽은 가운데와 반지름. 서로 떨어져 보이도록 이 구역은 문턱을 높인다
DISC = [(-229, -265, 57), (-85, -319, 58), (110, -265, 62), (44, -172, 41), (-127, -184, 34), (-67, -82, 32), (62, -82, 34), (143, -16, 40), (-319, -181, 46), (215, -124, 29), (262, -64, 42), (-1310, -95, 26), (-560, -118, 38), (185, -205, 17), (-160, -98, 20), (-20, -240, 15), (-430, -150, 17), (-1115, -110, 24), (-890, -100, 21)]
box = (X > -385) & (X < 330) & (Y > -400) & (Y < -20); core = np.zeros(X.shape, bool)
for k, (x, y, r) in enumerate(DISC): t = np.arctan2(Y-y, X-x); core |= np.hypot(X-x, Y-y) < r*(1+.05*np.sin(2*t+k)+.035*np.sin(3*t+2.3*k)+.02*np.sin(7*t+k))
gap = nd.binary_dilation(core, iterations=4) & ~core; reed = np.where(box, core | (rz & (rv > .20) & ~gap & (Y > -120)), reed & ~gap) | (core & sea); reed &= ~(creek > .35) | core
reed = nd.binary_opening(reed, iterations=2); reed = blobs(reed) > 40; hole = nd.binary_fill_holes(reed) & ~reed; reed |= hole & (blobs(hole) < 130)
dens = np.clip((nd.gaussian_filter(np.maximum(nw, no*.6), 2)-.10)/.22, 0, 1)
# 칠면초: 2024년 8월 말에 붉게 보인 동쪽 갯벌. 가장자리의 모양은 노이즈로 흩었다
rg = nd.gaussian_filter(s2(AUG['red'].astype(np.float32)-AUG['green'], X, Y), 2); br = nd.gaussian_filter(s2(AUG['red'].astype(np.float32), X, Y), 2)
def fbm(s, seed, o=5):
    r = np.random.RandomState(seed); t = 0; a = .5
    for k in range(o): n = max(3, int(G.n*G.h/s*2**k)+3); q = r.rand(min(n, G.n), min(n, G.n)); t = t+a*nd.zoom(q, G.n/len(q), order=3)[:G.n, :G.n]; a *= .5
    return t/(1-.5**o)
f1 = fbm(130, 5); zone = np.exp(-(((X-200)/370)**2+((Y+720)/290)**2)**1.6); sua = sea & (wet < .42) & ~reed & (zone*1.05+(f1-.5)*1.3 > .50); sua |= sea & (wet < .30) & ~reed & (X > -250) & (X < 520) & (Y > -620) & (Y < -300) & (f1 > .56); sua &= ~box & (X > -260) & (Y > -1050) & (Y < -240); sua = nd.binary_opening(sua, iterations=1) & (creek < .3)
print('갈대 km2', reed.sum()*H*H/1e6, '칠면초', sua.sum()*H*H/1e6, '바다 쪽 z', zt[sea].min(), zt[sea].max())
# 논배미: 길로 나뉜 덩어리를 긴 쪽에 직각으로 자르고, 가을 식생 지수로 벼가 남았는지 정한다
rd = np.minimum(np.minimum(dM-3, dm-1), dt); field = (farm | low) & ~water & ~((X < -1700) & (Y < -780) & (Y > -2150) & (ns < .5)) & ~upwet & ~wood & ~reed & (dd > 9) & ~river & ~(isl < 60); lb, n = nd.label(field & (rd > 2.6)); pid = np.zeros(X.shape, np.uint16); bund = np.zeros(X.shape, bool); cnt = 0; BOX = [None]; ob = nd.find_objects(lb)
for k in range(1, n+1):
    s = ob[k-1]; m = lb[s] == k; A = m.sum()
    if A < 60: continue
    x, y = X[s][m], Y[s][m]; Q = np.cov(x[::7], y[::7]) if A > 200 else np.eye(2); w_, v = np.linalg.eigh(Q); u = v[:, 1]; p = (x-x.mean())*u[0]+(y-y.mean())*u[1]; q = -(x-x.mean())*u[1]+(y-y.mean())*u[0]; Lp, Lq = p.max()-p.min(), q.max()-q.min()
    st = 24+16*R.rand(); np_ = max(1, round(Lp/st)); nq = max(1, round(Lq/110)); ip = np.clip(((p-p.min())/Lp*np_), 0, np_-1e-6); iq = np.clip(((q-q.min())/Lq*nq), 0, nq-1e-6); pid[s][m] = cnt+1+ip.astype(int)*nq+iq.astype(int); cnt += np_*nq
    for a in range(np_):
        for b in range(nq): cp, cq = p.min()+(a+.5)*Lp/np_, q.min()+(b+.5)*Lq/nq; BOX.append((x.mean()+cp*u[0]-cq*u[1], y.mean()+cp*u[1]+cq*u[0], math.atan2(u[1], u[0]), Lp/np_, Lq/nq))
g_ = lambda a: (a[1:, 1:] != a[:-1, 1:]) | (a[1:, 1:] != a[1:, :-1]); bund[1:, 1:] = g_(pid); idx = np.arange(cnt+1); mo = nd.mean(no, pid, idx); mw = nd.mean(nw, pid, idx); red = nd.mean(s2(S['dec_red'], X, Y), pid, idx); ripe = np.clip((mo-.28)/.35, 0, 1); hue = R.rand(cnt+1); house = (red > 1900) & (idx > 0); print('논배미', cnt, '비닐집', house.sum())
VINYL = np.array([BOX[k] for k in np.flatnonzero(house)], np.float32)      # 비닐집이 선 논: 가운데, 방향, 폭, 길이
bd = np.minimum(dist(bund, H), 25)
veg = np.where(wood & ~sea & ~water, np.clip((nw-.36)/.22, 0, 1), 0)*(np.minimum(dM-4, dm-2) > 2)*(dt > 2.5)*(dd > 7); veg = np.where(isl < 40, (sdf(~G.poly([way(22786036)]), H) < -9)*1., veg)
q8 = lambda v: np.clip(np.round(v), 0, 255).astype(np.uint8)
near = dict(h=np.round(z*50).astype(np.int16), reed=q8(128+sdf(reed, H)*6), dens=q8(nd.uniform_filter(dens, 4)[2::4, 2::4]*255), sua=q8(128+sdf(sua, H)*6), road=q8(np.minimum(np.minimum(dM-2.6, dm-.8), dt)*8+40), bund=q8(bd*8), wood=q8(nd.gaussian_filter(veg, 1)[1::2, 1::2]/8*255)*8,
            kind=np.where(pid > 0, np.where(house[pid], 255, 40+np.round(ripe[pid]*180)), 0).astype(np.uint8), hue=np.where(pid > 0, 1+np.round(hue[pid]*254), 0).astype(np.uint8), wet=q8(255*((sea | river | water | upwet))))

# ── 2. 넓은 땅과 먼 땅
def wide(x0, y0, h, n, sat):
    g = Grid(x0, y0, h, n); zz = np.maximum(dem(g.X, g.Y, lin), -1); base = nd.minimum_filter(zz, 3); seaG = (zz < .6); seaG = blobs(seaG) > 60
    out = np.where(seaG, -4., np.maximum(zz, 1.2)); wd = ss(12, 40, zz)*.8+.2*(zz > 25)
    if sat:
        inS = (np.abs(g.X) < 6700) & (g.Y > -8700) & (g.Y < 5700); f = s2(nd.uniform_filter(WET, 3), g.X, g.Y, lin); zz2 = np.interp(f, [0, .03, .1, .22, .45, .7, .9, 1], [1.72, 1.55, 1.28, 1., .45, -.25, -.95, -4]); out = np.where(inS & (f > .04) & (zz < 3), zz2, out); wd = np.where(inS, np.clip((s2(nd.uniform_filter(NW, 3), g.X, g.Y, lin)-.34)/.2, 0, 1), wd); wd = np.where(out < 1.5, 0, wd)
    return g, out, wd
gm, hm, wm = wide(-18000., -24000., 36000/1024, 1024, True); gf, hf, wf = wide(-46000., -62000., 90000/512, 512, False)
# ── 3. 선 자료
clip = lambda L, x0, x1, y0, y1, eps: [simp(p, eps).astype(np.float32) for p in L if p[:, 0].max() > x0 and p[:, 0].min() < x1 and p[:, 1].max() > y0 and p[:, 1].min() < y1]
def pack(L): return dict(xy=np.vstack(L).astype(np.float32), n=np.array([len(p) for p in L], np.int32)) if L else dict(xy=np.zeros((0, 2), np.float32), n=np.zeros(0, np.int32))
BW = [474835200, 474835201, 474835202, 629127641, 1061439497, 1061451569, 1061451570, 1061451571, 1061451572, 1061451573, 1061451574, 629127952, 629127975, 629128049]; TR = [481373136, 1379008365, 1379008366, 1464335492, 1464335493, 1464335494, 1464335495, 1558605770, 1464335496]
B = [];
for e in EL.values():
    if 'building' in e.get('tags', {}) and 'geometry' in e: p = P(e['geometry']); B.append((e['id'], p))
V = dict(board=pack([way(i) for i in BW]), trail=pack([way(i) for i in TR]), bridge=pack([way(568185490)]), major=pack(clip(MAJOR, -2900, 1700, -3100, 1500, 2)), minor=pack(clip(MINOR, -2900, 1700, -3100, 1500, 2)), track=pack(clip(TRACK, -2900, 1700, -3100, 1500, 2)), house=pack([p for i, p in B if len(p) > 3]), river=pack([way(74317855), way(74300502)]), island=pack([way(22786036)]))
V['houseid'] = dict(id=np.array([i for i, p in B if len(p) > 3], np.int64))
os.makedirs(HERE+'/data', exist_ok=True); np.savez_compressed(HERE+'/data/suncheonman.npz', **near, vinyl=VINYL, near_grid=np.array([G.x0, G.y0, G.h, G.n]), mid=np.round(hm*5).astype(np.int16), mid_wood=q8(wm*255), mid_grid=np.array([gm.x0, gm.y0, gm.h, gm.n]), far=np.round(hf*5).astype(np.int16), far_grid=np.array([gf.x0, gf.y0, gf.h, gf.n]), **{f'{k}_{q}': a for k, d in V.items() for q, a in d.items()})
print(os.path.getsize(HERE+'/data/suncheonman.npz')//1024, 'KB')
if len(sys.argv) > 2:
    from PIL import Image as I_; I_.fromarray((np.clip((KR-.8)/.4, 0, 1)[::-1]*255).astype(np.uint8)).save(sys.argv[2][:-4]+'_k.png')      # 확인용 그림
    sh = np.clip(.5+(np.gradient(z, axis=1)-np.gradient(z, axis=0))*1.2, 0, 1); im = np.dstack([sh*.6+.3*(z > 1.6), sh*.6+.35*reed+.3*veg, sh*.6+.4*(z < -.9)]); im[sua] = [.8, .2, .2]; im[creek > .3] = [.2, .4, 1]; im[(pid > 0)] = (np.dstack([ripe[pid], hue[pid], house[pid]])*.6+.3)[pid > 0]; im[bund] = .1; Image.fromarray((np.clip(im, 0, 1)[::-1]*255).astype(np.uint8)).save(sys.argv[2])
