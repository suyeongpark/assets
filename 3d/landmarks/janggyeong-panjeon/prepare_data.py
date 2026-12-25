"""표고와 지도 원본을 모델이 쓰는 작은 파일(data/haeinsa.npz)로 줄인다. 원본을 다시 받을 때만 필요하다.
  python prepare_data.py <원본 폴더>
원본 폴더: dem.tif (Copernicus_DSM_COG_10_N35_00_E128_00_DEM.tif, https://copernicus-dem-30m.s3.amazonaws.com), osm.json (Overpass API: 북위 35.7935~35.8060, 동경 128.0900~128.1080의 way와 건물 relation)
표고: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
지도: (c) OpenStreetMap contributors, ODbL 1.0
좌표: 두 판전 사이 마당의 가운데가 원점. x는 건물의 긴 쪽(남남동), y는 앞에서 뒤쪽(동북동), 단위 m. 북쪽은 (x, y) = (-.848, .530)"""
import json, math, os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); LAT, LON, ROT = 35.801611, 128.098736, math.radians(-58); KX, KY = 111320*math.cos(math.radians(LAT)), 110940; C, S = math.cos(ROT), math.sin(ROT)
dem = np.array(Image.open(f'{SRC}/dem.tif'))
def grid(r, s, cx=0, cy=0):
    a = np.arange(-r, r+1, s); X, Y = np.meshgrid(a+cx, a+cy); e, n = X*C-Y*S, X*S+Y*C; fx, fy = np.clip((LON+e/KX-128)*3600, 0, 3598.9), np.clip((36-LAT-n/KY)*3600, 0, 3598.9); i, j = fx.astype(int), fy.astype(int); u, v = fx-i, fy-j
    return (dem[j, i]*(1-u)+dem[j, i+1]*u)*(1-v)+(dem[j+1, i]*(1-u)+dem[j+1, i+1]*u)*v
def P(g): e, n = np.array([((q['lon']-LON)*KX, (q['lat']-LAT)*KY) for q in g]).T; return np.stack([e*C+n*S, -e*S+n*C], 1)
bld, names, ways, kinds = [], [], [], []
for e in json.load(open(f'{SRC}/osm.json'))['elements']:
    t = e.get('tags', {})
    if e['type'] != 'way' or 'geometry' not in e: continue
    p = P(e['geometry'])
    if 'building' in t:                                          # 가장 긴 변의 방향에 맞춘 네모. 방향은 -45~45도
        q = p[:-1]; d = np.diff(p, axis=0); L = np.hypot(*d.T); a = math.atan2(*d[L.argmax()][::-1]); a = (a+math.pi/4) % (math.pi/2)-math.pi/4; R = np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]]); u = q@R.T; lo, hi = u.min(0), u.max(0); c = R.T@((lo+hi)/2)
        if np.hypot(*c) < 620: bld.append([*c, *(hi-lo), a]); names.append(t.get('name', ''))
    elif t.get('highway') in ('footway', 'steps', 'service', 'path', 'pedestrian') and np.hypot(*p.T).min() < 330: ways.append(p); kinds.append(['footway', 'steps', 'service', 'path', 'pedestrian'].index(t['highway']))
f = f'{HERE}/data/haeinsa.npz'; np.savez_compressed(f, mid=np.round(grid(1050, 30)*10).astype(np.int16), far=np.round(grid(12000, 100)*2).astype(np.int16), bld=np.array(bld, np.float32), names=np.array(names), way=np.concatenate(ways).astype(np.float32), way_n=np.array([len(w) for w in ways]), way_k=np.array(kinds))
for b, n in zip(bld, names):
    if np.hypot(*b[:2]) < 250: print(n or '-', ' '.join(f'{v:.1f}' for v in b[:4]), f'{math.degrees(b[4]):.0f}')
print(len(bld), len(ways), os.path.getsize(f))
