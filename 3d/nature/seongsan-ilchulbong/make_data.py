"""표고와 지도 원본을 모델이 쓰는 작은 파일(data/seongsan.npz)로 줄인다. 원본을 다시 받을 때만 필요하다.
  python make_data.py <원본 폴더>
원본 폴더: Copernicus_DSM_COG_10_N33_00_E126_00_DEM.tif (https://copernicus-dem-30m.s3.amazonaws.com),
  osm1~osm4.json (Overpass API: 해안선·바위·길·건물, 넓은 해안선과 봉우리, 넓은 건물, 넓은 도로·밭·물)
표고: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
지도: (c) OpenStreetMap contributors, ODbL 1.0
좌표: x 동쪽, y 북쪽 [m], 원점 북위 33.4585도 동경 126.9415도"""
import json, math, os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); LAT, LON = 33.4585, 126.9415; KX, KY = 111320*math.cos(math.radians(LAT)), 110920
dem = np.array(Image.open(f'{SRC}/Copernicus_DSM_COG_10_N33_00_E126_00_DEM.tif')); el = [e for i in (1, 2, 3, 4) for e in json.load(open(f'{SRC}/osm{i}.json'))['elements']]; el = list({(e['type'], e['id']): {**e} for e in sorted(el, key=lambda e: 'geometry' in e)}.values())
def grid(x0, x1, y0, y1, s):
    x, y = np.arange(x0, x1+1, s), np.arange(y0, y1+1, s); X, Y = np.meshgrid(x, y); fx, fy = (LON+X/KX-126)*3600, (34-LAT-Y/KY)*3600; fx = np.clip(fx, 0, 3598.99); fy = np.clip(fy, 0, 3598.99); i, j = fx.astype(int), fy.astype(int); u, v = fx-i, fy-j
    return ((dem[j, i]*(1-u)+dem[j, i+1]*u)*(1-v)+(dem[j+1, i]*(1-u)+dem[j+1, i+1]*u)*v)
P = lambda g: [((q['lon']-LON)*KX, (q['lat']-LAT)*KY) for q in g]
def simp(p, eps):   # 더글러스-포이커
    p = np.array(p); keep = np.zeros(len(p), bool); keep[[0, -1]] = True; st = [(0, len(p)-1)]
    while st:
        a, b = st.pop()
        if b-a < 2: continue
        d = p[b]-p[a]; L = np.hypot(*d); q = p[a+1:b]-p[a]; e = np.abs(q[:, 0]*d[1]-q[:, 1]*d[0])/L if L > 1e-6 else np.hypot(*q.T); k = int(e.argmax())
        if e[k] > eps: keep[a+1+k] = True; st += [(a, a+1+k), (a+1+k, b)]
    return p[keep]
def pack(ls): return np.concatenate([np.round(l*10) for l in ls]).astype(np.int32) if ls else np.zeros((0, 2), np.int32), np.array([len(l) for l in ls], np.int32)
out = dict(near=np.round(grid(-9600, 4200, -8000, 8800, 30)*10).astype(np.int16), far=np.round(grid(-62000, 4250, -30000, 14000, 250)*2).astype(np.int16))
coast, small, roads, fields, water, piers, paths = [], [], [], [], [], [], []
for e in el:
    T = e.get('tags', {})
    if 'geometry' not in e: continue
    g = np.array(P(e['geometry'])); d = np.hypot(*g.T).min()
    if d > 13500 and T.get('natural') != 'coastline': continue
    if T.get('natural') == 'coastline':
        g = g[(g[:, 0] > -12500)] if g[:, 0].min() > -45000 else g[(g[:, 0] > -12500) & (np.abs(g[:, 1]) < 14000)]
        if len(g) > 1: coast.append(simp(g, .5 if d < 1200 else 4))
    elif T.get('man_made') in ('breakwater', 'pier'): piers.append(simp(g, 1))
    elif T.get('highway') in ('footway', 'path', 'steps', 'pedestrian') and d < 700: paths.append(simp(g, .3))
    elif T.get('highway') and T['highway'] not in ('footway', 'path', 'steps', 'pedestrian', 'service', 'track') and len(g) > 1: roads.append(simp(g, 1.5))
    elif T.get('natural') == 'water': water.append(simp(g, 3))
    elif T.get('landuse') == 'farmland' and len(g) > 3: fields.append(simp(g, 3))
out['bld'] = np.array([[*P([{'lon': (e['bounds']['minlon']+e['bounds']['maxlon'])/2, 'lat': (e['bounds']['minlat']+e['bounds']['maxlat'])/2}])[0], (e['bounds']['maxlon']-e['bounds']['minlon'])*KX, (e['bounds']['maxlat']-e['bounds']['minlat'])*KY, float(e['tags'].get('building:levels', 0) or 0)] for e in json.load(open(f'{SRC}/osm3.json'))['elements'] if 'bounds' in e], np.float32)
foot = [];lev = []
for e in el:
    if 'geometry' in e and 'building' in e.get('tags', {}): foot.append(simp(P(e['geometry']), .3)); lev.append(float(str(e['tags'].get('building:levels', 0)).split(';')[0] or 0))
out['foot_lev'] = np.array(lev, np.float32)
for n, l in dict(coast=coast, roads=roads, fields=fields, water=water, piers=piers, paths=paths, foot=foot).items(): out[n], out[n+'_n'] = pack(l); print(n, len(l), len(out[n]))
out['peaks'] = np.array([[*P([e])[0], float(e['tags']['ele'])] for e in el if e['type'] == 'node' and e.get('tags', {}).get('natural') in ('peak', 'volcano') and str(e['tags'].get('ele', '')).replace('.', '').isdigit()], np.float32)
f = f'{HERE}/data/seongsan.npz'; np.savez_compressed(f, **out); print({k: v.shape for k, v in out.items()}, os.path.getsize(f))
