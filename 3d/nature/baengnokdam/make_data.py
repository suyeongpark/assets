"""표고와 지도 원본을 모델이 쓰는 작은 파일(data/baengnokdam.npz)로 줄인다. 원본을 다시 받을 때만 필요하다.
  python make_data.py <원본 폴더>
원본 폴더: Copernicus_DSM_COG_10_N33_00_E126_00_DEM.tif (https://copernicus-dem-30m.s3.amazonaws.com),
  osm1~osm3.json (Overpass API: 정상부의 길·물·바위·숲·대피소, 섬의 해안선·봉우리·큰길, 섬의 주거지)
표고: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
지도: (c) OpenStreetMap contributors, ODbL 1.0
좌표: x 동쪽, y 북쪽 [m], 원점 북위 33.3620도 동경 126.5334도(분화구 안)"""
import json, math, os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); LAT, LON = 33.3620, 126.5334; KX, KY = 111320*math.cos(math.radians(LAT)), 110920
load = lambda i: json.load(open(f'{SRC}/osm{i}.json'))['elements']
dem = np.array(Image.open(next(f'{d}/Copernicus_DSM_COG_10_N33_00_E126_00_DEM.tif' for d in [SRC, *sys.argv[2:]] if os.path.exists(f'{d}/Copernicus_DSM_COG_10_N33_00_E126_00_DEM.tif'))))
def grid(x0, x1, y0, y1, s):        # 타일 밖(동경 126~127도, 북위 33~34도)은 바다
    x, y = np.arange(x0, x1+1, s), np.arange(y0, y1+1, s); X, Y = np.meshgrid(x, y); fx, fy = (LON+X/KX-126)*3600, (34-LAT-Y/KY)*3600; fx = np.clip(fx, 0, 3598.99); fy = np.clip(fy, 0, 3598.99); i, j = fx.astype(int), fy.astype(int); u, v = fx-i, fy-j
    return ((dem[j, i]*(1-u)+dem[j, i+1]*u)*(1-v)+(dem[j+1, i]*(1-u)+dem[j+1, i+1]*u)*v)
P = lambda g: np.array([((q['lon']-LON)*KX, (q['lat']-LAT)*KY) for q in g])
def simp(p, eps):   # 더글러스-포이커
    p = np.array(p); keep = np.zeros(len(p), bool); keep[[0, -1]] = True; st = [(0, len(p)-1)]
    while st:
        a, b = st.pop()
        if b-a < 2: continue
        d = p[b]-p[a]; L = np.hypot(*d); q = p[a+1:b]-p[a]; e = np.abs(q[:, 0]*d[1]-q[:, 1]*d[0])/L if L > 1e-6 else np.hypot(*q.T); k = int(e.argmax())
        if e[k] > eps: keep[a+1+k] = True; st += [(a, a+1+k), (a+1+k, b)]
    return p[keep]
def pack(ls): return np.concatenate([np.round(l*10) for l in ls]).astype(np.int32) if ls else np.zeros((0, 2), np.int32), np.array([len(l) for l in ls], np.int32)
out = dict(near=np.round(grid(-3600, 3600, -3600, 3600, 30)*10).astype(np.int16), far=np.round(grid(-37000, 43000, -20000, 26000, 100)*2).astype(np.int16)); W = {}
# 정상부: 이름 붙은 길은 번호로 고른다
WAYS = {e['id']: P(e['geometry']) for e in load(1) if e['type'] == 'way' and 'geometry' in e}
def chain(ids):       # 끝이 맞는 순서로 잇는다
    p = WAYS[ids[0]]
    for i in ids[1:]:
        q = WAYS[i]; e = [np.hypot(*(p[-1]-q[0])), np.hypot(*(p[-1]-q[-1])), np.hypot(*(p[0]-q[0])), np.hypot(*(p[0]-q[-1]))]; k = int(np.argmin(e)); assert min(e) < 6, (i, e)
        p = np.vstack([p, q[1:]]) if k == 0 else np.vstack([p, q[::-1][1:]]) if k == 1 else np.vstack([q[::-1][:-1], p]) if k == 2 else np.vstack([q[:-1], p])
    return p
trail = [chain([1204788548, 1204788549, 1204788550, 1204788554]), chain([1204788555, 1204788551]), chain([753013028, 1204788556, 1204788557]), WAYS[370322672], WAYS[254522131][:40], WAYS[246704414][-60:], WAYS[753013031]]
rim = [WAYS[1120713336], WAYS[1120713335]]; W.update(trail=[simp(p, .4) for p in trail], rim=[simp(p, .4) for p in rim], lake=[WAYS[199548046]], cliff=[simp(WAYS[1169787696], .5)])
W['wood'] = [simp(WAYS[i], 2) for i in (1242498458, 1242498459, 1242498460, 1242498461)]; W['hut'] = [P(e['geometry']) for e in load(1) if e['type'] == 'way' and 'building' in e.get('tags', {}) and np.abs(P(e['geometry'])).max() < 2600]
W['stream'] = [simp(P(e['geometry']), 2) for e in load(1) if e['type'] == 'way' and 'waterway' in e.get('tags', {})]
# 섬 전체
el = load(2); W['coast'] = [simp(P(e['geometry']), 12) for e in el if e.get('tags', {}).get('natural') == 'coastline']; W['roads'] = [simp(P(e['geometry']), 12) for e in el if 'highway' in e.get('tags', {})]
W['town'] = [simp(P(e['geometry']), 10) for e in load(3) if 'geometry' in e and len(e['geometry']) > 3]
for n, l in W.items(): out[n], out[n+'_n'] = pack(l); print(n, len(l), len(out[n]))
os.makedirs(HERE+'/data', exist_ok=True); f = f'{HERE}/data/baengnokdam.npz'; np.savez_compressed(f, **out); print({k: v.shape for k, v in out.items()}, os.path.getsize(f))
