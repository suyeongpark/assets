"""지도와 표고 원본을 이 모델이 쓰는 작은 파일(data.json)로 줄인다. 원본을 다시 받을 때만 필요하다.
  python make_data.py <원본 폴더>
원본 폴더: n37e126.tif (Copernicus DEM GLO-30, https://copernicus-dem-30m.s3.amazonaws.com 의 N37 E126 조각),
  bridge.json(고속도로와 교량), coast.json(해안선, 갯벌, 봉우리), bld.json(송도 건물), misc.json(항만과 영종도 건물), aero.json(활주로) - Overpass API의 out body geom
지도: © OpenStreetMap contributors, ODbL 1.0
표고: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
좌표: x 다리 축(+ 송도, - 영종도), y는 축의 왼쪽(+ 인천항, - 먼바다) [m], 원점은 두 주탑의 한가운데"""
import base64, json, math, os, sys, zlib
import numpy as np
from PIL import Image, ImageDraw
Image.MAX_IMAGE_PIXELS = None
SRC, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__)); J = lambda n: json.load(open(f'{SRC}/{n}.json'))['elements']
LAT, LON = 37.4136667, 126.5668; KX, KY = 111320*math.cos(math.radians(LAT)), 110990
en = lambda g: np.array([((p['lon']-LON)*KX, (p['lat']-LAT)*KY) for p in g])
# 다리 축: 사장교 구간 두 차로의 가운데 선. 원점은 OSM 주탑 기초 두 곳의 가운데
B = {e['id']: e for e in J('bridge')}; a, b = en(B[726084115]['geometry']), en(B[726084116]['geometry']); A0, A1 = (a[0]+b[1])/2, (a[1]+b[0])/2; TH = math.atan2(*(A1-A0)[::-1]); C, S = math.cos(TH), math.sin(TH); O = (A0+A1)/2
def rot(p): d = np.asarray(p, float)-O; return np.stack([d[..., 0]*C+d[..., 1]*S, -d[..., 0]*S+d[..., 1]*C], -1)
py = [rot(en(B[i]['geometry'])[:4]).mean(0) for i in (976877917, 976877918)]; O = O+np.array([C, S])*(py[0][0]+py[1][0])/2; loc = lambda g: rot(en(g)); print('pylons', [rot(en(B[i]['geometry'])[:4]).mean(0).round(1) for i in (976877917, 976877918)], 'axis', round(math.degrees(TH), 2))
def simp(p, eps):   # 더글러스-포이커
    p = np.asarray(p, float); keep = np.zeros(len(p), bool); keep[[0, -1]] = True; st = [(0, len(p)-1)]
    while st:
        a, b = st.pop()
        if b-a < 2: continue
        d = p[b]-p[a]; L = np.hypot(*d); q = p[a+1:b]-p[a]; e = np.abs(q[:, 0]*d[1]-q[:, 1]*d[0])/L if L > 1e-6 else np.hypot(*q.T); k = int(e.argmax())
        if e[k] > eps: keep[a+1+k] = True; st += [(a, a+1+k), (a+1+k, b)]
    return p[keep]
def resample(p, step): L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]); s = np.arange(0, L[-1], step); return np.stack([np.interp(s, L, p[:, k]) for k in (0, 1)], 1)

# ── 노선: 두 방향 차로의 가운데. 지도의 꺾인 선을 부드럽게 한다
def join(ids):
    out = []
    for i in ids: g = loc(B[i]['geometry']); g = g if g[0][0] < g[-1][0] else g[::-1]; out.append(g)
    out.sort(key=lambda g: g[0][0]); return np.concatenate(out)
E1, E2 = join([227535441, 726084115, 726084118, 833765256, 1434606484]), join([233962740, 726084116, 833765255, 726084117]); E1, E2 = resample(E1, 8), resample(E2, 8); M = []
for p in E1: d = np.hypot(*(E2-p).T); k = d.argmin(); M.append((p+E2[k])/2) if 0 < k < len(E2)-1 else None
M = resample(np.array(M), 10); mid = np.abs(M[:, 0]) < 900; M[mid, 1] = M[mid, 1]*0; k = np.exp(-.5*(np.arange(-30, 31)/9)**2); k /= k.sum(); ext = np.concatenate([2*M[0]-M[30:0:-1], M, 2*M[-1]-M[-2:-32:-1]]); M = np.stack([np.convolve(ext[:, i], k, 'valid') for i in (0, 1)], 1); M[np.abs(M[:, 0]) < 750, 1] = 0; M = resample(M, 20)
z = np.abs(M[:, 0]).argmin(); print('route', len(M), M[0].round(), M[-1].round(), 'west', z*20, 'east', (len(M)-1-z)*20)

# ── 해안선: 이어 붙이고 네모 안에서 닫힌 땅 다각형으로 만든다(진행 방향의 왼쪽이 뭍)
el = J('coast'); W, Ea, So, No = (126.362-LON)*KX, (126.717-LON)*KX, (37.343-LAT)*KY, (37.517-LAT)*KY
seg = [en(e['geometry']) for e in el if e.get('tags', {}).get('natural') == 'coastline' and 'geometry' in e]; ch = []
while seg:
    c = seg.pop(); ok = True
    while ok and not np.allclose(c[0], c[-1]):
        ok = False
        for i, s in enumerate(seg):
            if np.allclose(s[0], c[-1]): c = np.concatenate([c, s[1:]]); seg.pop(i); ok = True; break
            if np.allclose(s[-1], c[0]): c = np.concatenate([s[:-1], c]); seg.pop(i); ok = True; break
    ch.append(c)
ins = lambda p: W < p[0] < Ea and So < p[1] < No
def cut(p, q):   # p는 안, q는 밖: 경계와 만나는 점
    t = 1.
    for k, lo, hi in ((0, W, Ea), (1, So, No)):
        for v in (lo, hi):
            if (p[k]-v)*(q[k]-v) < 0: t = min(t, (v-p[k])/(q[k]-p[k]))
    return p+(q-p)*t
rings, opened = [], []
for c in ch:
    f = [ins(p) for p in c]
    if all(f) and np.allclose(c[0], c[-1]): rings.append(c[:-1]); continue
    if np.allclose(c[0], c[-1]) and any(f): k = f.index(False); c = np.concatenate([c[k:-1], c[:k+1]]); f = [ins(p) for p in c]
    cur = []
    for i in range(len(c)):
        if f[i]:
            if not cur and i: cur = [cut(c[i], c[i-1])]
            cur.append(c[i])
        elif cur: cur.append(cut(c[i-1], c[i])); opened.append(np.array(cur)); cur = []
    if cur: opened.append(np.array(cur)); print('open end inside', cur[0], cur[-1])
P4 = 2*((Ea-W)+(No-So))
def per(p):   # 네모 둘레를 반시계로 잰 거리
    x, y = p; w, h = Ea-W, No-So; d = [abs(y-So), abs(x-Ea), abs(y-No), abs(x-W)]; k = int(np.argmin(d)); return [x-W, w+y-So, w+h+Ea-x, 2*w+h+No-y][k]
def corner(s): w, h = Ea-W, No-So; s %= P4; return [W+s, So] if s < w else [Ea, So+s-w] if s < w+h else [Ea-(s-w-h), No] if s < 2*w+h else [W, No-(s-2*w-h)]
cs = [0, Ea-W, Ea-W+No-So, 2*(Ea-W)+No-So]; left = list(opened)
while left:
    c = left.pop(0); poly = list(c); start = per(c[0]); end = per(c[-1])
    while True:
        cand = [((per(o[0])-end) % P4, i) for i, o in enumerate(left)]+[((start-end) % P4, -1)]; d, i = min(cand); poly += [corner(s) for s in sorted(((k-end) % P4+end for k in cs)) if 0 < s-end < d]
        if i < 0: break
        o = left.pop(i); poly += list(o); end = per(o[-1])
    rings.append(np.array(poly))
area = lambda p: .5*np.sum(p[:, 0]*np.roll(p[:, 1], -1)-np.roll(p[:, 0], -1)*p[:, 1])
land = [simp(np.concatenate([rot(r), rot(r[:1])]), 5)[:-1] for r in rings if abs(area(r)) > 4000]; land = [p for p in land if len(p) > 2]; land.sort(key=lambda p: -abs(area(p))); print('land', [(len(p), round(area(p)/1e6, 2)) for p in land[:14]], len(land), sum(map(len, land)))

# ── 표고: 다리 축에 맞춘 격자로 옮긴다. 건물과 나무가 섞인 표면이라 낮은 값으로 고른다
dem = np.array(Image.open(f'{SRC}/n37e126.tif')).astype(np.float32); h, w = dem.shape; m = dem.copy()
for _ in range(2): q = np.pad(m, 1, mode='edge'); m = np.min([q[1+i:h+1+i, 1+j:w+1+j] for i in (-1, 0, 1) for j in (-1, 0, 1)], 0)
def sample(X, Y, m):
    E, N = O[0]+X*C-Y*S, O[1]+X*S+Y*C; fx, fy = (LON+E/KX-126)*3600*w/3600, (38-LAT-N/KY)*3600; ok = (fx > 0) & (fx < w-2) & (fy > 0) & (fy < h-2); fx, fy = np.clip(fx, 0, w-2.01), np.clip(fy, 0, h-2.01); i, j = fx.astype(int), fy.astype(int); u, v = fx-i, fy-j; return np.where(ok, (m[j, i]*(1-u)+m[j, i+1]*u)*(1-v)+(m[j+1, i]*(1-u)+m[j+1, i+1]*u)*v, 0)
HX, HY, HS, HN, HM = -21000, -17000, 120, 351, 285; X, Y = np.meshgrid(HX+np.arange(HN)*HS, HY+np.arange(HM)*HS); H = sample(X, Y, m); H = np.where(H < 22, 0, H)
im = Image.new('L', (HN, HM), 0); d = ImageDraw.Draw(im); [d.polygon([((x-HX)/HS, (y-HY)/HS) for x, y in p], fill=1) for p in land if abs(area(p)) < 5e6]; isl = np.array(im) > 0   # 작은 섬은 좁아서 고르면 사라지므로 원래 값을 쓴다
H = np.where(isl, np.maximum(H, sample(X, Y, dem)), H); H = np.where(H < 9, 0, H); print('hill', H.max(), 'islands', isl.sum())

# ── 갯벌과 바닥: 갯벌 가장자리(간조선)에서 뭍으로 갈수록 높아진다. 50m 격자, 0.1m 단위(-12.8 ~ +12.7)
BX, BY, BS, BN, BM = -10500, -8000, 50, 381, 321
def mask(polys): im = Image.new('L', (BN, BM), 0); d = ImageDraw.Draw(im); [d.polygon([((x-BX)/BS, (y-BY)/BS) for x, y in p], fill=1) for p in polys if len(p) > 2]; return np.array(im) > 0
flat = []
for e in el:
    if e.get('tags', {}).get('natural') != 'wetland': continue
    if e['type'] == 'way': flat.append(loc(e['geometry'])); continue
    mem = [en(m_['geometry']) for m_ in e['members'] if m_.get('role') != 'inner' and 'geometry' in m_]
    while mem:
        c = mem.pop(0); go = True
        while go:
            go = False
            for i, s in enumerate(mem):
                for t in (s, s[::-1]):
                    if np.allclose(t[0], c[-1]): c = np.concatenate([c, t[1:]]); mem.pop(i); go = True; break
                if go: break
        flat.append(rot(c))
L, F = mask(land), mask(flat)
def dist(M_):   # 참인 칸까지의 거리 [m]
    D = np.where(M_, 0, 1e6).astype(np.float32)
    for _ in range(2):
        for sl in (slice(None), slice(None, None, -1)):
            for ax in (0, 1):
                V = np.moveaxis(D, ax, 0)[sl]
                for i in range(1, len(V)): V[i] = np.minimum(V[i], V[i-1]+BS)
            V = D[sl]
            for i in range(1, len(V)): V[i, 1:] = np.minimum(V[i, 1:], V[i-1, :-1]+BS*1.414); V[i, :-1] = np.minimum(V[i, :-1], V[i-1, 1:]+BS*1.414)
    return D
dl, df, dw = dist(L), dist(F | L), dist(~(F | L)); t = dw/(dw+dl+1); bed = np.where(F | L, -4.3+7.0*np.clip(t, 0, 1)**.75, -4.3-np.minimum(8, df/110)); bed = np.where(~F & (dl < 500) & ~L, np.maximum(bed, -2.6-dl/55), bed); bed = np.where(L, 3.2, bed)
q = np.pad(bed, 2, mode='edge'); bed = sum(q[2+i:BM+2+i, 2+j:BN+2+j] for i in range(-2, 3) for j in range(-2, 3))/25; bed = np.where(L, np.maximum(bed, 1.5), bed)

# ── 건물: 네모로 줄인다 [x, y, 너비, 깊이, 높이, 방향]. 높이가 없으면 0
def rect(p):
    best = None
    for i in range(len(p)-1):
        d = p[i+1]-p[i]; n = np.hypot(*d)
        if n < 3: continue
        u = d/n; v = np.array([-u[1], u[0]]); a, b = p@u, p@v; A = np.ptp(a)*np.ptp(b)
        if best is None or A < best[0]: c = u*(a.max()+a.min())/2+v*(b.max()+b.min())/2; best = (A, c[0], c[1], np.ptp(a), np.ptp(b), math.atan2(u[1], u[0]) % math.pi)
    return best
def num(t, k):
    try: return float(t.get(k, '0').split(';')[0].split()[0].replace('m', ''))
    except (ValueError, IndexError): return 0.
bl, seen = [], set()
for e in J('bld')+J('misc'):
    t = e.get('tags', {})
    if e['type'] != 'way' or 'building' not in t or e['id'] in seen or 'geometry' not in e: continue
    seen.add(e['id']); g = loc(e['geometry'])
    if len(g) < 4: continue
    r = rect(g); ht = num(t, 'height') or num(t, 'building:levels')*3.3
    if r is None or r[0] < (260 if ht < 40 else 80): continue
    bl.append([round(r[1]), round(r[2]), round(r[3]), round(r[4]), round(ht), round(r[5], 2)]+([1] if t.get('name', '').startswith('포스코타워') else []))
bl.sort(key=lambda b: -b[4]); print('buildings', len(bl), bl[:3])
rw = [[*loc(e['geometry'])[0].round().tolist(), *loc(e['geometry'])[-1].round().tolist()] for e in J('aero') if e.get('tags', {}).get('aeroway') == 'runway' and float(e['tags'].get('length', 0)) > 3000]
z8 = lambda a: base64.b64encode(zlib.compress(a.astype(np.uint8).tobytes(), 9)).decode(); r0 = lambda p: np.round(p).astype(int).tolist()
out = dict(axis=round(math.degrees(TH), 3), route=np.round(M, 2).tolist(), land=[r0(p) for p in land], hill=dict(x=HX, y=HY, s=HS, n=HN, m=HM, k=2, d=z8(np.clip(H/2, 0, 255))), bed=dict(x=BX, y=BY, s=BS, n=BN, m=BM, d=z8(np.clip(np.round(bed*10+128), 0, 255))), bld=bl, runway=rw)
json.dump(out, open(f'{HERE}/data.json', 'w'), separators=(',', ':')); print({k: len(json.dumps(v)) for k, v in out.items()}, os.path.getsize(f'{HERE}/data.json'))
if os.environ.get('CHECK'):
    im = np.stack([np.clip((bed+13)/17*255, 0, 255)]*3, -1).astype(np.uint8); im[L] = (90, 120, 70); hh = np.array(Image.fromarray(H).resize((BN, BM))); d = Image.fromarray(im); dr = ImageDraw.Draw(d); f = lambda x, y: ((x-BX)/BS, (y-BY)/BS); dr.line([f(*p) for p in M], fill=(255, 0, 0)); [dr.point(f(b[0], b[1]), fill=(255, 200, 0)) for b in bl]; [dr.line([f(*r[:2]), f(*r[2:])], fill=(0, 0, 255)) for r in rw]; d.transpose(Image.FLIP_TOP_BOTTOM).resize((BN*3, BM*3)).save(os.environ['CHECK'])
