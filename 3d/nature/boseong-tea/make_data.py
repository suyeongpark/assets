"""표고와 지도 원본을 모델이 쓰는 작은 파일(data/boseong.npz)로 줄인다. 원본을 다시 받을 때만 필요하다.
  python make_data.py <원본 폴더>
원본 폴더: N34_E126.tif, N34_E127.tif (Copernicus_DSM_COG_10_N34_00_E126_00_DEM.tif, ..E127.., https://copernicus-dem-30m.s3.amazonaws.com),
  near.json (Overpass API: 북위 34.695~34.735, 동경 127.055~127.105의 way와 이름 붙은 점, out tags geom)
표고: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
지도: (c) OpenStreetMap contributors, ODbL 1.0
좌표: x 동쪽, y 북쪽 [m], 원점 북위 34.7165도 동경 127.0795도(대한다원 차밭의 동쪽 가장자리)"""
import json, math, os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); LAT, LON = 34.7165, 127.0795; KX, KY = 111320*math.cos(math.radians(LAT)), 110930
dem = np.concatenate([np.array(Image.open(f'{SRC}/N34_E{k}.tif')) for k in (126, 127)], 1)
def grid(x0, x1, y0, y1, s):
    X, Y = np.meshgrid(np.arange(x0, x1+1, s), np.arange(y0, y1+1, s)); fx, fy = np.clip((LON+X/KX-126)*3600, 0, 7198.9), np.clip((35-LAT-Y/KY)*3600, 0, 3598.9); i, j = fx.astype(int), fy.astype(int); u, v = fx-i, fy-j
    return (dem[j, i]*(1-u)+dem[j, i+1]*u)*(1-v)+(dem[j+1, i]*(1-u)+dem[j+1, i+1]*u)*v
def simp(p, eps):   # 더글러스-포이커
    p = np.array(p); keep = np.zeros(len(p), bool); keep[[0, -1]] = True; st = [(0, len(p)-1)]
    while st:
        a, b = st.pop()
        if b-a < 2: continue
        d = p[b]-p[a]; L = np.hypot(*d); q = p[a+1:b]-p[a]; e = np.abs(q[:, 0]*d[1]-q[:, 1]*d[0])/L if L > 1e-6 else np.hypot(*q.T); k = int(e.argmax())
        if e[k] > eps: keep[a+1+k] = True; st += [(a, a+1+k), (a+1+k, b)]
    return p[keep]
out = dict(near=np.round(grid(-3600, 3600, -3600, 3600, 30)*10).astype(np.int16), far=np.round(grid(-30000, 34000, -36000, 14000, 200)*2).astype(np.int16))
L = dict(tea=[], wood=[], farm=[], water=[], home=[], road=[], path=[], steps=[], park=[], bld=[]); ID = {k: [] for k in L}
for e in json.load(open(f'{SRC}/near.json'))['elements']:
    t = e.get('tags', {})
    if e['type'] != 'way' or 'geometry' not in e: continue
    p = np.array([((q['lon']-LON)*KX, (q['lat']-LAT)*KY) for q in e['geometry']]); d = np.hypot(*p.T).min(); h = t.get('highway')
    k = 'bld' if 'building' in t else 'tea' if t.get('landuse') == 'orchard' else 'farm' if t.get('landuse') == 'farmland' else 'home' if t.get('landuse') == 'residential' else 'wood' if t.get('natural') == 'wood' else 'water' if t.get('natural') == 'water' else 'park' if t.get('amenity') == 'parking' else 'steps' if h == 'steps' else 'path' if h in ('footway', 'path') else 'road' if h else None
    if k is None or d > 2800 or k in ('path', 'steps') and d > 900: continue
    wide = {'primary': 9, 'primary_link': 6, 'secondary': 8, 'tertiary': 7, 'tertiary_link': 6, 'trunk': 12, 'residential': 5, 'unclassified': 5, 'service': 4.5, 'track': 3}.get(h, 0)
    L[k].append(simp(p, .2 if d < 500 else 2)); ID[k].append((e['id'], wide))
for k, l in L.items(): out[k] = np.round(np.concatenate(l)*10).astype(np.int32); out[k+'_n'] = np.array([len(q) for q in l], np.int32); out[k+'_id'] = np.array([i for i, _ in ID[k]], np.int64); print(k, len(l), len(out[k]))
out['road_w'] = np.array([w for _, w in ID['road']], np.float32)
f = f'{HERE}/data/boseong.npz'; np.savez_compressed(f, **out); print(os.path.getsize(f), out['far'].min(), out['near'].min())
