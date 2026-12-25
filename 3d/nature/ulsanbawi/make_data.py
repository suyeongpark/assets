"""표고와 지도 원본을 모델이 쓰는 작은 파일(data/ulsanbawi.npz)로 줄인다. 원본을 다시 받을 때만 필요하다.
  python make_data.py <원본 폴더>
원본 폴더: dem.tif (Copernicus_DSM_COG_10_N38_00_E128_00_DEM.tif, https://copernicus-dem-30m.s3.amazonaws.com),
  o1.json(바위 둘레의 길·암반·건물·물길), o2.json(넓은 도로·봉우리·물), o3.json(속초 건물). 뒤의 셋은 Overpass API
표고: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
지도: (c) OpenStreetMap contributors, ODbL 1.0
좌표: x 동쪽, y 북쪽 [m], 원점 북위 38.1965도 동경 128.4705도"""
import json, math, os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); LAT, LON = 38.1965, 128.4705; KX, KY = 111320*math.cos(math.radians(LAT)), 110990
dem = np.array(Image.open(f'{SRC}/dem.tif')); o1, o2, o3 = (json.load(open(f'{SRC}/o{i}.json'))['elements'] for i in (1, 2, 3))
def grid(x0, x1, y0, y1, s):
    X, Y = np.meshgrid(np.arange(x0, x1+1, s), np.arange(y0, y1+1, s)); fx, fy = np.clip((LON+X/KX-128)*3600, 0, 3598.99), np.clip((39-LAT-Y/KY)*3600, 0, 3598.99); i, j = fx.astype(int), fy.astype(int); u, v = fx-i, fy-j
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
L = {k: [] for k in 'rock trail steps minor roads tunnel stream lake foot'.split()}; lev = []; kind = []
for e in o1:
    T = e.get('tags', {})
    if e['type'] != 'way' or 'geometry' not in e: continue
    g = P(e['geometry']); hw = T.get('highway')
    if T.get('natural') == 'bare_rock': L['rock'].append(simp(g, 1))
    elif hw == 'steps': L['steps'].append(simp(g, .2))
    elif hw in ('path', 'footway', 'pedestrian', 'track') and '비법정' not in str(T): L['trail'].append(simp(g, .6))
    elif hw in ('service', 'residential', 'unclassified'): L['minor'].append(simp(g, .8))
    elif T.get('waterway'): L['stream'].append(simp(g, 1.5))
    elif 'building' in T and len(g) > 3: L['foot'].append(simp(g, .4)); lev.append(float(str(T.get('building:levels', 0)).split(';')[0] or 0)); kind.append(1 if 'place_of_worship' in str(T) else 0)
for e in o2:
    T = e.get('tags', {}); hw = T.get('highway')
    if e['type'] == 'way' and hw: L['tunnel' if T.get('tunnel') else 'roads'].append(simp(P(e['geometry']), 2.5))
    elif T.get('natural') == 'water' and T.get('water') != 'river':
        for g in [e['geometry']] if 'geometry' in e else [m['geometry'] for m in e.get('members', []) if m.get('role') == 'outer' and 'geometry' in m]:
            q = P(g)
            if np.ptp(q, 0).max() > 150: L['lake'].append(simp(q, 4))
out = dict(near=np.round(grid(-9000, 12000, -12000, 9000, 30)*10).astype(np.int16), far=np.round(grid(-30000, 45000, -21000, 30000, 200)*2).astype(np.int16), foot_lev=np.array(lev, np.float32), foot_kind=np.array(kind, np.int8))
b = [(*P([{'lon': (e['bounds']['minlon']+e['bounds']['maxlon'])/2, 'lat': (e['bounds']['minlat']+e['bounds']['maxlat'])/2}])[0], (e['bounds']['maxlon']-e['bounds']['minlon'])*KX, (e['bounds']['maxlat']-e['bounds']['minlat'])*KY, float(str(e['tags'].get('building:levels', 0)).split(';')[0] or 0) or (15 if e['tags']['building'] == 'apartments' else 0)) for e in o3 if 'bounds' in e]; out['town'] = np.array(b, np.float32)
for n, l in L.items(): out[n] = np.round(np.concatenate(l)*10).astype(np.int32); out[n+'_n'] = np.array([len(q) for q in l], np.int32); print(n, len(l), len(out[n]))
f = f'{HERE}/data/ulsanbawi.npz'; np.savez_compressed(f, **out); print({k: v.shape for k, v in out.items()}, os.path.getsize(f))
