"""표고와 지도 원본을 모델이 쓰는 작은 파일(data/jusangjeolli.npz)로 줄인다. 원본을 다시 받을 때만 필요하다.
  python make_data.py <원본 폴더>
원본 폴더: Copernicus_DSM_COG_10_N33_00_E126_00_DEM.tif (https://copernicus-dem-30m.s3.amazonaws.com),
  osm1.json, osm2.json (Overpass API: 북위 33.225~33.255도 동경 126.405~126.450도의 모든 길과 면, 제주 남서쪽 해안선)
표고: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
지도: (c) OpenStreetMap contributors, ODbL 1.0
좌표: x 동쪽, y 북쪽 [m], 원점 북위 33.2375도 동경 126.4255도"""
import json, math, os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); LAT, LON = 33.2375, 126.4255; KX, KY = 111320*math.cos(math.radians(LAT)), 110900
dem = np.array(Image.open(f'{SRC}/Copernicus_DSM_COG_10_N33_00_E126_00_DEM.tif'))
def grid(x0, x1, y0, y1, s):
    X, Y = np.meshgrid(np.arange(x0, x1+1, s), np.arange(y0, y1+1, s)); fx = np.clip((LON+X/KX-126)*3600, 0, 3598.99); fy = np.clip((34-LAT-Y/KY)*3600, 0, 3598.99); i, j = fx.astype(int), fy.astype(int); u, v = fx-i, fy-j
    return (dem[j, i]*(1-u)+dem[j, i+1]*u)*(1-v)+(dem[j+1, i]*(1-u)+dem[j+1, i+1]*u)*v
P = lambda g: np.array([((q['lon']-LON)*KX, (q['lat']-LAT)*KY) for q in g])
def simp(p, eps):   # 더글러스-포이커
    keep = np.zeros(len(p), bool); keep[[0, -1]] = True; st = [(0, len(p)-1)]
    while st:
        a, b = st.pop()
        if b-a < 2: continue
        d = p[b]-p[a]; L = np.hypot(*d); q = p[a+1:b]-p[a]; e = np.abs(q[:, 0]*d[1]-q[:, 1]*d[0])/L if L > 1e-6 else np.hypot(*q.T); k = int(e.argmax())
        if e[k] > eps: keep[a+1+k] = True; st += [(a, a+1+k), (a+1+k, b)]
    return p[keep]
def pack(ls): return np.concatenate([np.round(l*10) for l in ls]).astype(np.int32), np.array([len(l) for l in ls], np.int32)
out = dict(near=np.round(grid(-6000, 6000, -3000, 9000, 30)*10).astype(np.int16), far=np.round(grid(-39000, 40500, -30000, 40000, 250)*2).astype(np.int16))
LEV = {'호텔신라': 7, '롯데호텔제주': 8, '파르나스호텔': 9, '제주부영호텔앤리조트': 9, '켄싱턴': 6, '스위트호텔': 7, '한국콘도': 8, 'ICC제주국제컨벤션센터': 8, '제주중문대포해안': 2}        # 층수(사진을 보고 어림)
L = {k: [] for k in 'coast road path steps park wood water foot lawn palm'.split()}; lev, kind = [], []; seen = set()
for f in ('osm1', 'osm2'):
    for e in json.load(open(f'{SRC}/{f}.json'))['elements']:
        if e['type'] == 'relation':          # 건물 관계: 바깥 선 가운데 가장 긴 고리
            w = [m['geometry'] for m in e.get('members', []) if m.get('role') == 'outer' and 'geometry' in m]
            while len(w) > 1:
                for i in range(1, len(w)):
                    a, b = w[0], w[i]; j = a+b[1:] if a[-1] == b[0] else a+b[::-1][1:] if a[-1] == b[-1] else b+a[1:] if b[-1] == a[0] else b[::-1]+a[1:] if b[0] == a[0] else None
                    if j: w[0] = j; w.pop(i); break
                else: w = [max(w, key=len)]
            if w: e['geometry'] = w[0]
        if (e['type'], e['id']) in seen or 'geometry' not in e: continue
        seen.add((e['type'], e['id'])); T = e.get('tags', {}); g = P(e['geometry'])
        if T.get('natural') == 'coastline': L['coast'].append(simp(g, .2 if np.hypot(*g.T).min() < 1500 else 8))
        elif 'building' in T: L['foot'].append(simp(g, .3)); lev.append(LEV.get(T.get('name', '').split(' ')[0].split('(')[0], float(str(T.get('building:levels', 0)).split(';')[0] or 0))); kind.append(1 if T.get('tourism') or T['building'] == 'hotel' or 'name' in T else 0)
        elif T.get('highway') == 'steps': L['steps'].append(g)
        elif T.get('highway') in ('footway', 'path', 'pedestrian', 'track'): L['path'].append(g)
        elif 'highway' in T: L['road'].append(simp(g, .5))
        elif T.get('amenity') == 'parking': L['park'].append(g)
        elif T.get('natural') == 'wood': L['wood'].append(simp(g, 2))
        elif T.get('natural') == 'water': L['water'].append(simp(g, 2))
        elif T.get('natural') == 'tree_row': L['palm'].append(g)
        elif T.get('golf') in ('fairway', 'green') or T.get('landuse') == 'grass' or T.get('leisure') == 'park': L['lawn'].append(simp(g, 2))
for n, l in L.items(): out[n], out[n+'_n'] = pack(l) if l else (np.zeros((0, 2), np.int32), np.zeros(0, np.int32)); print(n, len(l), len(out[n]))
out['foot_lev'] = np.array(lev, np.float32); out['foot_kind'] = np.array(kind, np.int8)
f = f'{HERE}/data/jusangjeolli.npz'; np.savez_compressed(f, **out); print(os.path.getsize(f))
