"""표고와 시가지 자료를 모델이 쓰는 작은 파일(data/terrain.npz, data/city.npz)로 줄인다. 원본을 다시 받을 때만 필요하다.
  python prepare_data.py <표고 폴더>
표고 폴더: Copernicus_DSM_COG_10_N37_00_E126_00_DEM.tif 와 E127 (https://copernicus-dem-30m.s3.amazonaws.com)
표고: produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
시가지: 이웃 폴더 ../gyeongbokgung 이 OpenStreetMap 에서 뽑아 둔 자료(ODbL)를 좌표만 바꿔 쓴다. 청와대로 북쪽의 건물은 모두 뺀다. 경내 건물의 자리는 관람 안내도에 나온 것만 layout.py 에 적었다.
좌표: x 동쪽, y 북쪽 [m], 원점 북위 37.5866도 동경 126.9748도. 필요한 것: numpy, Pillow"""
import gzip, json, math, os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; HERE = os.path.dirname(os.path.abspath(__file__))
LAT, LON = 37.5866, 126.9748; KX, KY = 111320*math.cos(math.radians(LAT)), 110990; dem = np.hstack([np.array(Image.open(f'{sys.argv[1]}/Copernicus_DSM_COG_10_N37_00_E{e}_00_DEM.tif')) for e in (126, 127)])
def grid(x0, x1, y0, y1, s):
    X, Y = np.meshgrid(np.arange(x0, x1+1, s), np.arange(y0, y1+1, s)); fx, fy = (LON+X/KX-126)*3600, (38-LAT-Y/KY)*3600; i, j = np.floor(fx).astype(int), np.floor(fy).astype(int); u, v = fx-i, fy-j
    return (dem[j, i]*(1-u)+dem[j, i+1]*u)*(1-v)+(dem[j+1, i]*(1-u)+dem[j+1, i+1]*u)*v, X, Y
def low(z, k):      # 둘레에서 낮은 값: 건물 높이가 섞인 시가지를 땅 높이로 낮춘다
    p = np.pad(z, k, mode='edge'); q = np.sort(np.stack([p[k+a:p.shape[0]-k+a, k+b:p.shape[1]-k+b] for a in range(-k, k+1) for b in range(-k, k+1)]), 0); q = q[len(q)//8]; p = np.pad(q, 1, mode='edge'); return sum(p[1+a:p.shape[0]-1+a, 1+b:p.shape[1]-1+b] for a in (-1, 0, 1) for b in (-1, 0, 1))/9
near, X, Y = grid(-1800, 1800, -2600, 1000, 25); far, FX, FY = grid(-18000, 18000, -18000, 18000, 200)
steep = lambda z, s: np.hypot(*np.gradient(low(z, 2), s)); w = np.clip((-250-Y)/90, 0, 1)*np.clip((.22-steep(near, 25))/.08, 0, 1); west = np.clip((-190-X)/60, 0, 1)*np.clip((85-near)/10, 0, 1); east = np.clip((X-560)/60, 0, 1)*np.clip((95-near)/12, 0, 1); w = np.maximum(w, np.maximum(west, east)); near = near*(1-w)+low(near, 2)*w
wf = np.clip((.10-steep(far, 200))/.05, 0, 1)*np.clip((120-far)/40, 0, 1); far = far*(1-wf)+low(far, 1)*wf
f = HERE+'/data/terrain.npz'; np.savez_compressed(f, near=np.round(near*10).astype(np.int16), far=np.round(far*2).astype(np.int16)); print(os.path.getsize(f))
# ── 시가지: 경복궁 폴더의 좌표(광화문이 원점, 축이 3도 남짓 돌아감)를 이쪽으로 옮긴다
G = HERE+'/../gyeongbokgung/'; b = gzip.decompress(open(G+'web/src/data/city.bin.gz', 'rb').read()); n = int.from_bytes(b[:4], 'little'); D = json.loads(b[4:4+n]); T = dict(u1='u1', u2='<u2', i2='<i2', f4='<f4')
A = lambda k: np.frombuffer(b, T[D[k][0]], D[k][2], 4+n+D[k][1])
R = math.radians(3.00627)+.0071; O = np.array([(126.9768176-LON)*KX, (37.5759283-LAT)*KY])
def out(p): p = np.asarray(p, float).reshape(-1, 2)/1.00249; c, s = math.cos(R), math.sin(R); return np.stack([p[:, 0]*c+p[:, 1]*s, -p[:, 0]*s+p[:, 1]*c], 1)+O
v = out(A('bv')/10.); o = 0; bn, bv, bh = [], [], []
for m, h in zip(A('bn'), A('bh')):
    p = v[o:o+m]; o += m
    if p[:, 1].max() < -352: bn.append(m); bv.append(p); bh.append(h)
H = A('ho').reshape(-1, 6).astype(float); c = out(H[:, :2]); H = np.column_stack([c, H[:, 2]-R, H[:, 3:]]); H = H[H[:, 1] < -352]
src = open(G+'palace.py').read(); g = {}
def take(name):      # palace.py 의 자리 목록만 읽는다
    i = src.index('\n'+name+' = ')+1; d = 0
    for j in range(i+len(name)+3, len(src)):
        d += (src[j] in '[{(')-(src[j] in ']})')
        if d == 0 and src[j] in ']})': break
    exec(src[i:j+1], g); return g[name]
L = [h[:5]+(h[5], h[6], h[7]) for k, q in take('LITE').items() for h in q if h[5] != 'b']+[h[:5]+(h[5], h[6], h[7]) for _, h, _ in take('HALLS')]
L += [(-1.5, 285, 34, 22, 0, 'p', 2.6, 11.5), (0, 168, 26, 12, 0, 'p', 1.4, 8.), (-101, 305, 35, 29, 0, 'p', 2., 10.), (0, 0, 30, 13, 0, 'p', 9., 9.), (0, 425, 29, 14, 0, 'p', 1.4, 4.2), (-1.5, 466, 28, 15, 0, 'p', 1.3, 4.)]      # 근정전, 근정문, 경회루, 광화문, 강녕전, 교태전
c = out([h[:2] for h in L]); halls = np.array([(x, y, -math.degrees(R)+(90 if h[3] > h[2] else 0), max(h[2:4]), min(h[2:4]), h[6], h[7]) for (x, y), h in zip(c, L)]); wall = out(take('OUTER')); pond = out(g.get('HYANG') or take('HYANG'))
np.savez_compressed(HERE+'/data/city.npz', bn=np.array(bn, 'u1'), bv=np.round(np.vstack(bv)*10).astype('i2'), bh=np.array(bh, 'u2'), ho=H.astype('f4'), halls=halls.astype('f4'), wall=wall.astype('f4'), pond=pond.astype('f4')); print(len(bn), len(H), len(halls), os.path.getsize(HERE+'/data/city.npz')); print(np.round(wall[8:32]).tolist())
