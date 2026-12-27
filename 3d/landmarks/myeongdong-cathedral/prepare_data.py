"""지도와 표고 원자료를 모델과 화면이 함께 쓰는 자료로 줄인다. 자료를 새로 받을 때만 쓴다.
  python prepare_data.py <지도 폴더> <표고 .tif>
만드는 것: web/src/city.json(둘레의 건물, 길, 골목, 숲, 넓은 땅의 높이), web/src/site.json(언덕 1m 격자의 높이), web/src/site.png(언덕 바닥의 종류)
지도 폴더: Overpass 결과(out body geom) all.json(성당 둘레의 모든 것), bld.json(건물), road.json(길), green.json(공원과 숲)
좌표: 성당 앞마당이 원점(북위 37.56325, 동경 126.98735도에서 옮김), x 정문에서 제단 쪽(방위 150도), y 제단을 바라볼 때 왼쪽(방위 60도) [m]. 높이 0은 앞마당(해발 약 50m로 어림)
지도: (c) OpenStreetMap contributors, ODbL 1.0
표고: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved"""
import json, math, os, re, sys
import numpy as np
from PIL import Image, ImageDraw
Image.MAX_IMAGE_PIXELS = None
RAW, DEM, HERE = sys.argv[1], sys.argv[2], os.path.dirname(os.path.abspath(__file__)); LA, LO, ASL = 37.56325, 126.98735, 50.; KX, KY = 111320*math.cos(math.radians(LA)), 110985; C, S = .5, math.sqrt(3)/2
load = lambda n: json.load(open(f'{RAW}/{n}.json'))['elements']
def f(p): E, N = (p['lon']-LO)*KX, (p['lat']-LA)*KY; return (C*E-S*N+33.5, S*E+C*N)
xy = lambda g: [f(p) for p in g if p]
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def simp(P, tol):
    if len(P) < 3: return P
    A, B = np.array(P[0]), np.array(P[-1]); d = B-A; L = np.hypot(*d); Q = np.array(P[1:-1])-A; e = np.abs(Q[:, 0]*d[1]-Q[:, 1]*d[0])/L if L > .5 else np.hypot(*Q.T); k = int(np.argmax(e))
    return [P[0], P[-1]] if e[k] < tol else simp(P[:k+2], tol)[:-1]+simp(P[k+1:], tol)
def inside(x, y, P):
    r = np.zeros(np.shape(x), bool); P = list(P)
    for a, b in zip(P, P[1:]+P[:1]):
        if a[1] != b[1]: r ^= ((a[1] > y) != (b[1] > y)) & (x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])
    return r
area = lambda P: abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])))/2
flat = lambda P: [round(v*10) for p in P for v in p]
# ── 넓은 땅: 30m 표면 모형에서 건물과 나무의 키를 걷어낸다
dem = np.array(Image.open(DEM)).astype(float)
def rank(a, r, g):
    for ax in (0, 1): b = np.pad(a, [(r, r) if i == ax else (0, 0) for i in (0, 1)], 'edge'); a = g(np.stack([np.take(b, np.arange(k, k+a.shape[ax]), ax) for k in range(2*r+1)]), 0)
    return a
def blur(a, s):
    r = int(3*s)+1; k = np.exp(-np.arange(-r, r+1)**2/2/s/s); k /= k.sum()
    for ax in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, 'edge'), k, 'valid'), ax, a)
    return a
r0, c0 = int((38-LA)*3600)-170, int((LO-126)*3600)-190; D = dem[r0:r0+340, c0:c0+380]; low = blur(rank(rank(D, 3, np.min), 2, np.max), 1.6); hill = blur(D, .8)-9; m = ss(60, 100, low); H30 = low*(1-m)+np.maximum(low, hill)*m-ASL
def wide(x, y):      # up: 가장 낮은 값만 남긴 표고는 언덕 둘레의 길을 너무 낮추므로, 계단의 단수로 어림한 높이에 맞게 올린다
    x, y = np.asarray(x, float)-33.5, np.asarray(y, float); E, N = C*x+S*y, -S*x+C*y; a = (38-(LA+N/KY))*3600-r0; b = (LO+E/KX-126)*3600-c0; a, b = np.clip(a, 0, H30.shape[0]-1.01), np.clip(b, 0, H30.shape[1]-1.01); i, j = np.floor(a).astype(int), np.floor(b).astype(int); u, v = a-i, b-j; up = (6.5-1.6*np.tanh(x/60))*np.exp(-(x*x+(y-20)**2)/330**2); return up+(H30[i, j]*(1-v)+H30[i, j+1]*v)*(1-u)+(H30[i+1, j]*(1-v)+H30[i+1, j+1]*v)*u
# ── 큰길의 가운데 선(지도의 두 방향 차로를 하나로 합쳤다)
ways = {e['id']: xy(e['geometry']) for e in load('road') if e['type'] == 'way' and 'geometry' in e}
gil = simp(ways[198691077], .6); ROADS = [dict(id='samil', lanes=3, two=True, path=[(-620, 412), (-540, 367), (-430, 300), (-300, 215), (-237, 185), (-165, 143), (-92, 106), (0, 98), (100, 87), (190, 60), (296, 20), (365, -2), (452, 14)]), dict(id='eulji', lanes=3, two=True, path=[(-600, -493), (-485, -295), (-440, -205), (-386, -95), (-298, 43), (-237, 177), (-150, 335), (-35, 577)]), dict(id='toegye', lanes=3, two=True, path=[(80, -535), (180, -285), (253, -109), (293, 0), (340, 78), (395, 150), (440, 205), (500, 322)]), dict(id='namdaemun', lanes=3, two=True, path=[(-700, -44), (-545, -137), (-436, -210), (-390, -234), (-226, -389), (-125, -510)]), dict(id='mareun', lanes=2, two=True, path=[(-58, 116), (-42, 170), (91, 377), (223, 572)]), dict(id='gil', lanes=1, two=False, lw=4.2, walk=2.6, speed=6, path=[(round(a), round(b)) for a, b in gil])]
# ── 언덕: 1m 격자. 마당, 계단, 비탈길의 높이를 정해 두고 그 사이는 매끄럽게 잇는다(라플라스 방정식)
X0, Y0, W, HT = -135, -125, 266, 246; gx, gy = np.meshgrid(np.arange(X0, X0+W), np.arange(Y0, Y0+HT)); Z = wide(gx, gy); fix = np.zeros(Z.shape, bool); fix[[0, -1]] = True; fix[:, [0, -1]] = True
def put(mask, z): Z[mask] = (np.broadcast_to(z, Z.shape))[mask]; fix[mask] = True
def near(P, w):
    d = np.full(Z.shape, 1e9); T = np.zeros(Z.shape); s = 0
    for a, b in zip(P, P[1:]): v = np.subtract(b, a); L = np.hypot(*v); t = np.clip(((gx-a[0])*v[0]+(gy-a[1])*v[1])/L**2, 0, 1); e = np.hypot(gx-a[0]-t*v[0], gy-a[1]-t*v[1]); k = e < d; d[k] = e[k]; T[k] = (s+t*L)[k]; s += L
    return d < w, T, s
GZ = lambda y: np.interp(y, [-125, -60, 0, 60, 112], [-10.6, -9.6, -9., -8.8, -8.4]); SZ = lambda x: np.interp(x, [-135, -60, 0, 60, 131], [-8.6, -8., -7.2, -6., -4.4]); k, _, _ = near(gil, 6); put(k, GZ(gy)); k, _, _ = near(ROADS[0]['path'], 14); put(k, SZ(gx))
PLAZA = [(-37, 5), (-36, -13), (-31, -18.5), (-27, -30), (-16, -31), (-15.5, -37), (45, -36), (46, -60), (62, -62), (96, -46), (98, 10), (62, 24), (50, 46), (6, 46), (4, 38), (-13, 13), (-25, 20)]; put(inside(gx, gy, PLAZA), 0.)
put(inside(gx, gy, [(-13, 13), (4, 38), (6, 46), (0, 53), (-22, 21), (-25, 20)]), 0.)
def AX(x): return np.interp(x, [-92, -87.5, -75, -70, -62, -58, -53, -47.3, -45.7, -41.5, -39.9, -35.7], [-9, -7.4, -7.4, -5.4, -5.2, -4.6, -4.6, -3.0, -3.0, -1.45, -1.45, 0])
low_ = [(-100, 36), (-77, 19), (-70, 6), (-76, 4), (-76, -11), (-87, -10.5), (-87, 10), (-100, 14)]; put(inside(gx, gy, [(-88, 15), (-80, 18), (-75.5, 6), (-75.5, -11), (-88, -10.5)]), -7.4); put(inside(gx, gy, [(-100, 36), (-77, 19), (-80, 13), (-89, 14)]), -7.8)
put((gx >= -92) & (gx <= -35) & (gy >= -7) & (gy <= 1), AX(gx)-.45*((gx > -93) & (gx < -36)))
ramp = [(-101, -25), (-68, -30.5), (-37, -35.5), (-22, -34)]; k, T, L = near(ramp, 3.4); put(k & (gx > -97), -9+9*ss(0, 1, T/L)**1.0)
put(inside(gx, gy, [(-46, -72), (-22.5, -72), (-22.5, -80), (-46, -80)]), -4.); put(inside(gx, gy, [(-37, -36.5), (-21.5, -40), (-22, -43), (-36.5, -40)]), -1.1); put(inside(gx, gy, [(-76, -42), (-44, -40), (-52, -80), (-72, -76)]), -5.6)
put(inside(gx, gy, [(-60, 34), (-44, 14), (-30, 21), (-10, 52), (-28, 62), (-46, 60)]), -5.2); put(inside(gx, gy, [(-56, 9.5), (-39, 9), (-41, 4), (-56, 4)]), np.minimum(0, AX(gx)+1.0))
for it in range(6000):
    n = Z.copy(); n[1:-1, 1:-1] = (Z[:-2, 1:-1]+Z[2:, 1:-1]+Z[1:-1, :-2]+Z[1:-1, 2:])/4; n[fix] = Z[fix]; Z = n
print('언덕', Z.min().round(1), Z.max().round(1)); json.dump(dict(x0=X0, y0=Y0, w=W, h=HT, z=[int(v) for v in np.round(Z*100).ravel()]), open(HERE+'/web/src/site.json', 'w'), separators=(',', ':'))
# 넓은 격자의 가장자리가 언덕 격자와 이어지게 한다
N0, N1, M0, M1, ST = -1500, 2300, -1700, 1500, 25; Gx, Gy = np.meshgrid(np.arange(N0, N1+1, ST), np.arange(M0, M1+1, ST)); G = wide(Gx, Gy); print('둘레', [wide(x, y).round(1).tolist() for x, y in ((-103, 0), (-135, 0), (-135, -125), (131, 0), (0, 121), (131, 121), (131, -125), (0, -125), (20, 0))]); print('넓은 땅', G.shape, G.min().round(1), G.max().round(1), '남산', wide(1229, -603).round(1), '을지로', wide(-300, 43).round(1), '명동길', wide(-102, [-60, 0, 60]).round(1), '삼일대로', wide([-60, 0, 100], [100, 98, 87]).round(1))
# ── 바닥의 종류: 빨강 = 잔디와 화단, 초록 = 돌 포장, 파랑 = 아스팔트
Q = 4; im = Image.new('RGB', (W*Q, HT*Q), (0, 0, 0)); d = ImageDraw.Draw(im); p2 = lambda P: [((x-X0)*Q, (HT-1-(y-Y0))*Q) for x, y in P]; poly = lambda P, c: d.polygon(p2(P), fill=c); GR, PV, AS = (255, 0, 0), (0, 255, 0), (0, 0, 255)
poly([(-93, 24), (-76, 13), (-60, 36), (-44, 13), (-36, 14), (-36, -14), (-28, -30), (-97, -21), (-97, -11), (-93, -11)], GR); poly([(-26, -38), (-18, -38), (-17, -84), (-60, -90), (-47, -37)], GR); poly([(46, -60), (96, -46), (101, 12), (104, 30), (118, 28), (118, -60)], GR); poly([(50, 24), (98, 12), (104, 60), (50, 62)], GR); poly([(-25, 20), (6, 46), (50, 46), (50, 60), (-6, 60)], GR)
poly(PLAZA, PV); poly([(-100, 36), (-77, 19), (-75, 7), (-75, -11.5), (-93, -11), (-100, -11)], PV); poly([(-93, -7), (-35, -7), (-35, 1), (-93, 1)], PV); poly([(-13, 13), (4, 38), (6, 46), (-25, 20)], PV); poly([(-37, -36), (-21, -40), (-21.6, -44), (-37, -41)], PV); poly([(-58, 34), (-43.5, 13.5), (-36, 17), (-48, 38)], PV)
d.line(p2(ramp), fill=AS, width=int(6.2*Q)); poly([(-76, -40), (-46, -36.5), (-52, -80), (-74, -76)], AS); poly([(-16, -31), (-15.5, -37), (-8, -37), (-8, -31)], PV)
for P in ([(-10, 12.3), (62, 12.3), (62, 14.6), (9, 14.6)],): pass
poly([(9, 13.2), (40, 13.2), (40, 15.2), (9, 15.2)], GR); poly([(9, -15.2), (32, -15.2), (32, -13.2), (9, -13.2)], GR); poly([(70, -30), (93, -26), (95, 6), (84, 13), (72, 9), (70, -8)], GR); poly([(73, -4.6), (84, -4.6), (84, 4.6), (73, 4.6)], PV); poly([(62, 26), (50, 44), (62, 44), (80, 28)], GR); poly([(-24, 5), (-33, 6.5), (-33, 12), (-25, 17), (-16, 13)], GR)
im.save(HERE+'/web/src/site.png', optimize=True)
# ── 둘레의 건물
OURS = {574634965, 472847008, 335697, 745172}; B = []; seen = set()
for e in load('bld'):
    if e['id'] in seen: continue
    seen.add(e['id']); g = e.get('geometry') or next((v['geometry'] for v in e.get('members', []) if v['role'] == 'outer' and 'geometry' in v), None)
    if not g or e['id'] in OURS or str(e['id']).endswith(('335697', '745172', '007030')): continue
    P = xy(g)[:-1]
    if len(P) < 3: continue
    P = simp(P+[P[0]], .5)[:-1]; c = np.mean(P, 0); r = math.hypot(c[0]-20, c[1])
    if len(P) < 3 or area(P) < 26 or r > 900 or r > 560 and area(P) < 260 or r > 380 and area(P) < 110: continue
    if inside(c[0], c[1], [(8, -15), (64, -15), (64, 15), (8, 15)]): continue
    t = e.get('tags', {}); lv = t.get('building:levels'); h = t.get('height')
    try: h = float(re.sub('[^0-9.]', '', h)) if h else float(lv)*3.7+1 if lv else 0
    except ValueError: h = 0
    a = area(P); q = (int(e['id'])*7919 % 1000)/1000; h = h or (5+5*q if a < 110 else 9+9*q if a < 260 else 13+17*q if a < 700 else 20+34*q if a < 2200 else 30+40*q); k = 1 if t.get('building') in ('apartments',) else 3 if t.get('building') in ('retail', 'mall') and a > 2500 else 0
    brick = 404201562 == e['id'] and 9 or e['id'] in (404201558, 404201561, 574634963, 404201565, 355630942, 574634952) and 8 or e['id'] == 355630940 and 7 or 0; B.append([brick or k, round(h*10), flat(P)])
print('건물', len(B), '경내', [b[0] for b in B if b[0] > 6])
alley = []
for e in load('road'):
    if e['type'] != 'way' or 'geometry' not in e: continue
    t = e['tags']; h = t.get('highway')
    if h in ('residential', 'service', 'unclassified', 'living_street', 'pedestrian', 'tertiary') and t.get('tunnel') != 'yes' and e['id'] != 198691077 and not t.get('layer', '0').startswith('-') and t.get('area') != 'yes':
        P = xy(e['geometry'])
        if min(math.hypot(*p) for p in P) < 560 and not any(-100 < x < 96 and -84 < y < 60 for x, y in P): alley.append([28 if h == 'service' else 50]+flat(simp(P, .8)))
green = []
for e in load('green'):
    t = e.get('tags', {}); k = 0 if t.get('landuse') == 'forest' or t.get('natural') == 'wood' else 1 if t.get('leisure') in ('park', 'garden', 'playground') or t.get('landuse') in ('grass', 'recreation_ground') or t.get('natural') in ('scrub', 'grassland') else None
    if k is None: continue
    for g in ([e['geometry']] if 'geometry' in e else [v['geometry'] for v in e.get('members', []) if v['role'] == 'outer' and 'geometry' in v]):
        P = xy(g)
        if len(P) > 3 and area(P) > 150 and not inside(0, 0, P): green.append([k]+flat(simp(P, 1.5)))
city = dict(roads=ROADS, b=B, alley=alley, green=green, grid=dict(x0=N0, y0=M0, st=ST, w=Gx.shape[1], h=[int(v) for v in np.round(G*10).ravel()])); open(HERE+'/web/src/city.json', 'w').write(json.dumps(city, separators=(',', ':'))); print('city', os.path.getsize(HERE+'/web/src/city.json'), '골목', len(alley), '숲', len(green), 'site', os.path.getsize(HERE+'/web/src/site.json'), os.path.getsize(HERE+'/web/src/site.png'))
