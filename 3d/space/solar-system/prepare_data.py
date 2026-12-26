"""공개 측량 자료를 웹페이지와 모델이 쓰는 작은 그림(web/src/data/*.webp)으로 줄인다.
  python prepare_data.py <받은 자료 폴더>          (numpy와 Pillow가 필요하다)

받을 자료. 모두 퍼블릭 도메인이거나 자유롭게 다시 배포할 수 있다. zip은 풀지 않고 둔다.
  https://naciscdn.org/naturalearth/10m/physical/ne_10m_land.zip                         -> land10.zip      바다와 뭍
  https://naciscdn.org/naturalearth/10m/physical/ne_10m_lakes.zip                        -> lakes10.zip     호수
  https://naciscdn.org/naturalearth/10m/physical/ne_10m_antarctic_ice_shelves_polys.zip  -> shelf.zip       빙붕
  https://naciscdn.org/naturalearth/10m/cultural/ne_10m_urban_areas.zip                  -> urban.zip       시가지
  https://naciscdn.org/naturalearth/10m/cultural/ne_10m_populated_places_simple.zip      -> places.zip      도시와 인구
  https://naciscdn.org/naturalearth/10m/cultural/ne_10m_roads.zip                        -> roads.zip       도로
  https://naciscdn.org/naturalearth/50m/raster/NE2_50M_SR.zip                            -> ne2.zip         식생에 따른 땅의 빛깔
  https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo360.nc?altitude[(-90):10:(90)][(0):10:(360)]  -> etopo.nc   지구의 높이(ETOPO1, NOAA)
  https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg016/megt90n000eb.img   -> mars.img   화성의 높이(MOLA, NASA)
  https://imbrium.mit.edu/DATA/LOLA_GDR/CYLINDRICAL/IMG/LDEM_16.IMG                      -> moon.img        달의 높이(LOLA, NASA)

그림은 모두 경도 -180도에서 시작하는 등장방형이다. 기울기는 (동쪽, 북쪽) 두 장을 위아래로 잇고, 부호를 살린 제곱근으로 적는다.
"""
import io, struct, sys, zipfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
Image.MAX_IMAGE_PIXELS = None
RAW, OUT = Path(sys.argv[1]), Path(__file__).resolve().parent/'web/src/data'; OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(3)

# ── 읽기
def shapes(name):
    """셰이프파일의 (종류, [고리나 선의 점들])"""
    z = zipfile.ZipFile(RAW/f'{name}.zip'); b = z.read(next(n for n in z.namelist() if n.endswith('.shp'))); i = 100
    while i < len(b):
        n = struct.unpack('>i', b[i+4:i+8])[0]*2; r = b[i+8:i+8+n]; i += 8+n; t = struct.unpack('<i', r[:4])[0] % 10
        if t == 1: yield 1, [np.frombuffer(r, '<f8', 2, 4).reshape(1, 2)]
        elif t in (3, 5):
            k, m = struct.unpack('<2i', r[36:44]); s = list(np.frombuffer(r, '<i4', k, 44))+[m]; P = np.frombuffer(r, '<f8', m*2, 44+4*k).reshape(-1, 2); yield t, [P[a:c] for a, c in zip(s, s[1:])]
        else: yield 0, []
def table(name, *want):
    z = zipfile.ZipFile(RAW/f'{name}.zip'); b = z.read(next(n for n in z.namelist() if n.endswith('.dbf'))); n, h, w = struct.unpack('<IHH', b[4:12]); F, i, o = {}, 32, 1
    while b[i] != 13: F[b[i:i+11].split(b'\0')[0].decode().lower()] = (o, b[i+16]); o += b[i+16]; i += 32
    return [[b[h+r*w+F[f][0]:h+r*w+F[f][0]+F[f][1]].decode('utf8', 'ignore').strip() for f in want] for r in range(n)]
def draw(d, W, H, P, **k): d.polygon([((x+180)/360*W, (90-y)/180*H) for x, y in P], **k)
def etopo():
    """NetCDF 3 파일에서 높이만 꺼낸다"""
    b = (RAW/'etopo.nc').read_bytes(); ny, nx = 1081, 2161; a = np.frombuffer(b[-(ny*nx*4 if len(b) > ny*nx*4 else ny*nx*2):], '>f4' if len(b) > ny*nx*4 else '>i2').reshape(ny, nx).astype(np.float32); return np.roll(a[::-1, :-1], 1080, 1)
def grid(a, w, h): return np.asarray(Image.fromarray(a.astype(np.float32)).resize((w, h), Image.BOX if a.shape[1] >= w else Image.BICUBIC))
def blur(a, r): return np.asarray(Image.fromarray(np.uint8(np.clip(a, 0, 1)*255)).filter(ImageFilter.GaussianBlur(r)), np.float32)/255
def save(name, a, **k): im = Image.fromarray(np.uint8(np.clip(a, 0, 255)+.5) if a.dtype != np.uint8 else a); im.save(OUT/name, method=6, **k); print(name, im.size, im.mode, (OUT/name).stat().st_size)
def slopes(h, R, top):
    """높이[m]의 동쪽과 북쪽 기울기. top은 가장 큰 값"""
    H, W = h.shape; la = (90-(np.arange(H)+.5)/H*180)*np.pi/180; dx = 2*np.pi*R/W*np.maximum(np.cos(la), .02)[:, None]; dy = np.pi*R/H
    e = (np.roll(h, -1, 1)-np.roll(h, 1, 1))/(2*dx); n = -np.gradient(h, axis=0)/dy; e *= np.clip(np.cos(la)/.06, 0, 1)[:, None]
    return [128+127*np.sign(s)*np.sqrt(np.clip(np.abs(s)/top, 0, 1)) for s in (e, n)]
LON, LAT = lambda W: (np.arange(W)+.5)/W*360-180, lambda H: 90-(np.arange(H)+.5)/H*180
def fbm(W, H, f, o=5, seed=1):
    """이음매 없는 무늬. 극에서는 조금 늘어난다"""
    r, s, a = np.random.default_rng(seed), np.zeros((H, W), np.float32), .5
    for i in range(o): n = r.random((f*2**i//2+1, f*2**i)).astype(np.float32); n = np.concatenate([n[:, -3:], n, n[:, :3]], 1); s += a*np.asarray(Image.fromarray(n).resize((W, H), Image.BICUBIC, box=(3, 0, 3+f*2**i, n.shape[0]))); a *= .5
    return s/s.std()*.18+.5-s.mean()/s.std()*.18
def spot(lon, lat, rx, ry, X, Y, soft=.5):
    """(lon, lat)을 가운데로 하는 타원. 가장자리에서 0이 된다. X, Y는 흔들어 둔 경도와 위도"""
    d = np.hypot(((X-lon+180) % 360-180)*np.cos(np.radians(Y))/rx, (Y-lat)/ry); return np.clip((1+soft-d)/(2*soft), 0, 1)

# ── 지구
def earth():
    W, H = 4096, 2048; S = 3; m = Image.new('L', (W*S, H*S)); d = ImageDraw.Draw(m)
    for n in ('land10', 'shelf'):
        for _, R in shapes(n):
            for r in R: a = np.dot(r[:-1, 0], r[1:, 1])-np.dot(r[1:, 0], r[:-1, 1]); draw(d, W*S, H*S, r, fill=255 if a <= 0 else 0)
    for (_, R), (k,) in zip(shapes('lakes10'), table('lakes10', 'scalerank')):
        if float(k or 9) <= 5:
            for r in R: a = np.dot(r[:-1, 0], r[1:, 1])-np.dot(r[1:, 0], r[:-1, 1]); draw(d, W*S, H*S, r, fill=0 if a <= 0 else 255)
    land = m.resize((W, H), Image.BOX); cover = np.asarray(land.filter(ImageFilter.GaussianBlur(.8)), np.float32); save('earth_land.webp', cover, quality=88)
    # 땅의 빛깔. 바다 쪽은 가까운 땅의 빛깔로 채워 해안에 바다색이 배지 않게 한다
    z = zipfile.ZipFile(RAW/'ne2.zip'); c = Image.open(io.BytesIO(z.read(next(n for n in z.namelist() if n.endswith('.tif'))))).convert('RGB').resize((2048, 1024), Image.BOX); a = np.asarray(c, np.float32); k = (np.asarray(land.resize((2048, 1024), Image.BOX), np.float32)/255 > .97).astype(np.float32); acc, w = a*k[..., None], k.copy()
    for r in (1.5, 4, 12, 40):
        g = np.stack([np.asarray(Image.fromarray(acc[..., i]*1).filter(ImageFilter.BoxBlur(r)) if False else Image.fromarray(np.uint8(np.clip(acc[..., i], 0, 255))).filter(ImageFilter.GaussianBlur(r)), np.float32) for i in range(3)], -1); gw = blur(w, r); q = gw > .06; new = np.where(q[..., None], g/np.maximum(gw, .06)[..., None], 0); hole = (w < .5) & q; acc[hole] = new[hole]; w[hole] = 1
    save('earth_color.webp', acc, quality=82)
    h = grid(etopo(), 2048, 1024); up = np.maximum(h, 0); s = slopes(up, 6371e3, .05); height = np.where(h > 0, 128+127*np.sqrt(np.clip(h/6500, 0, 1)), 128-127*np.sqrt(np.clip(-h/7000, 0, 1))); save('earth_relief.webp', np.concatenate(s+[height]), quality=80)
    # 밤의 불빛: 인구에 따라 번지는 도시, 시가지, 큰길. 밝기는 추정이다
    m = Image.new('L', (W*2, H*2)); d = ImageDraw.Draw(m)
    for (t, R), (k,) in zip(shapes('roads'), table('roads', 'scalerank')):
        if float(k or 9) <= 6:
            for r in R: d.line([((x+180)/360*W*2, (90-y)/180*H*2) for x, y in r], fill=5 if float(k) > 4 else 12)
    for _, R in shapes('urban'):
        for r in R: draw(d, W*2, H*2, r, fill=190)
    L = np.asarray(m.resize((W, H), Image.BOX), np.float32)/255*.42; G = np.zeros((H, W), np.float32); X, Y = LON(W)[None], LAT(H)[:, None]
    dim = np.ones((H, W), np.float32); poor = blur(((X > -18) & (X < 50) & (Y < 16) & (Y > -23)).astype(float)*np.ones((H, W)), 30); dim -= .55*poor
    nk = Image.new('L', (W, H)); draw(ImageDraw.Draw(nk), W, H, [(124.2, 39.8), (125.2, 40.6), (126.9, 41.7), (128.2, 41.4), (128.1, 42), (129.7, 42.4), (130.6, 42.3), (129.7, 40.9), (127.6, 39.7), (128.35, 38.6), (127.1, 38.3), (126.7, 37.95), (124.8, 37.9)], fill=255); dim *= 1-.93*np.asarray(nk, np.float32)/255
    for (_, R), (p,) in zip(shapes('places'), table('places', 'pop_max')):
        p = float(p or 0); x, y = R[0][0]
        if p < 2e4: continue
        s = .55+(p/1e6)**.42*.75; b = min(1.6, .30+(p/1e6)**.38*.55); kx = 1/max(.2, np.cos(np.radians(y))); i, j = (x+180)/360*W, (90-y)/180*H; r = int(9*s*kx)+3; ii, jj = np.arange(int(i)-r, int(i)+r+1), np.arange(max(0, int(j)-r), min(H, int(j)+r+1)); dd = ((ii[None]+.5-i)/kx)**2+(jj[:, None]+.5-j)**2; G[jj[:, None], ii[None] % W] += b*np.exp(-dd/(2*s*s))+.10*b*np.exp(-np.sqrt(dd)/(2.2*s))
    L = (L+G)*dim*np.clip(.25+1.5*rng.random((H, W))**1.4, 0, 2)*(cover/255 > .35); save('earth_night.webp', 255*np.sqrt(np.clip(L/1.5, 0, 1)), quality=78)

# ── 달과 화성. 밝기(tone)는 알려진 자리에 타원을 놓고 높이 자료의 거친 정도로 다듬은 것이다
def shift(a): return np.roll(a, a.shape[1]//2, 1)
# 바다 [경도, 위도, 가로와 세로 반지름, 빛깔의 차이(+면 밝다)]
SEAS = [(-16, 34, 22, 19, .1), (17.5, 28, 13, 12, .1), (30, 9, 17, 13, -.7), (25, 1, 9, 7, -.3), (59, 17, 9, 7, -.1), (51, -5, 10, 15, .1), (35, -15, 8, 8, 0), (-58, 22, 18, 30, -.3), (-60, 0, 15, 13, -.3), (-42, 3, 20, 16, 0), (-17, -20, 15, 12, .2), (-39, -24, 9, 9, -.3), (-24, -10, 12, 10, .2), (-30, 57, 25, 6, .3), (10, 57, 29, 5, .4), (4, 13, 5, 5, -.2), (-28, 8, 13, 9, .2), (148, 27, 5, 5, 0), (-93, -19, 6, 6, .1), (164, -34, 6, 5, .1), (81, 57, 6, 5, .2), (87, -1, 5, 5, .2), (85, 14, 6, 4, .5), (1, 2, 7, 4, -.2), (-9, 11, 5, 5, 0), (45, 33, 10, 8, .3), (62, 4, 6, 6, .1), (68, -2, 6, 5, .1), (93, -45, 15, 11, .5), (-150, 22, 4, 4, .4), (156, -20, 4, 4, .2)]
RAYS = [(-11.4, -43.3, 62, 1.), (-20.1, 9.6, 23, .8), (-38, 8.1, 16, .8), (-47.5, 23.7, 9, .9), (46.8, 16.1, 12, .6), (103, 36, 20, .7), (-163, 22.4, 25, .7), (-65, -24.7, 14, .6), (-10, 73.4, 16, .6), (-113.5, 18.4, 18, .6), (61, -9, 11, .5), (-1, -31, 5, .3), (-36, 23.6, 5, .5), (15.9, 16.3, 5, .4), (16.8, 37.8, 5, .3), (33, -4, 7, .35)]
def step(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def moon():
    W, H = 4096, 2048; raw = shift(np.fromfile(RAW/'moon.img', '<i2').reshape(2880, 5760).astype(np.float32)*.5); h = grid(raw, W, H); s = slopes(h, 1737.4e3, .5)
    # 거친 정도를 두 크기로 잰다. 바다는 매끈하고 낮은 땅이라, 알려진 자리 안에서 그런 곳을 고르면 해안선이 높이 자료에서 저절로 나온다
    grade = lambda a: np.hypot(*[np.sign(q-128)*((q-128)/127)**2*.5 for q in slopes(a, 1737.4e3, .5)]); w, k = 2048, 1024; lo = grid(raw, w, k); up = lambda a: grid(a, W, H); g2 = np.clip(grade(lo)*7, 0, 1)
    fine, mid, wide = blur(g2, 1.3), blur(g2, 3.2), blur(g2, 8); X, Y = np.meshgrid(LON(w), LAT(k)); X = X+(fbm(w, k, 20, 7)-.5)*16; Y = Y+(fbm(w, k, 20, 7, 2)-.5)*12
    zone, tint, wsum = np.zeros((k, w)), np.zeros((k, w)), np.full((k, w), 1e-3)
    for *q, c in SEAS:
        z = spot(*q, X, Y, .5); zone = np.maximum(zone, z); tint += z*c; wsum += z
    low = np.clip((400-blur(np.clip((lo+9000)/18000, 0, 1), 3)*18000+9000)/1600, -.4, 1)
    v = up(zone*1.15+.50*low+.9*(.50-wide)+.55*(.45-mid))+up(.55*(.42-fine)); n1, n2 = fbm(W, H, 40, 7, 9)-.5, fbm(W, H, 260, 4, 19)-.5; Z = up(zone)
    m = step(.92, 1.62, v+.55*n1+.42*n2)*step(.03, .22, Z); deep = step(1.35, 2.0, v+.25*n1); T = up(tint/wsum)
    # 바다 안: 용암이 흐른 때가 달라 생긴 얼룩, 흐름을 따라 난 옅은 줄, 가장자리의 어두운 띠
    wx, wy = fbm(W, H, 10, 5, 31), fbm(W, H, 10, 5, 32); ph = LON(W)[None]*.9+(wx-.5)*95+(LAT(H)[:, None]*1.7+(wy-.5)*80); vein = 1-np.abs(np.sin(np.radians(ph*9))); vein2 = np.clip(1-np.abs(fbm(W, H, 26, 4, 41)-.5)*16, 0, 1)
    pool = step(.36, .60, fbm(W, H, 16, 6, 33))-.5; mare = .205+.062*T+.080*pool+.110*(fbm(W, H, 50, 6, 34)-.5)+.022*vein**3*step(.3, .7, wx)+.026*vein2-.022*step(.75, .3, deep)*m
    high = .405+.26*(fbm(W, H, 12, 7, 5)-.5)+.17*(fbm(W, H, 110, 5, 6)-.5)-.035*(up(mid)-.4)+.075*(up(fine)-up(mid)); high -= .10*up(step(1.0, 0, np.hypot(((X+172+180) % 360-180)*np.cos(np.radians(Y))/26, (Y+52)/22)))*(.6+.8*n1)
    alb = mare+(high-mare)*(1-m); lat, lon = np.radians(LAT(H))[:, None], np.radians(LON(W))[None]; P = np.stack([np.cos(lat)*np.cos(lon), np.cos(lat)*np.sin(lon), np.broadcast_to(np.sin(lat), (H, W))], -1).astype(np.float32); f1, f2 = fbm(W, H, 90, 5, 8), fbm(W, H, 300, 4, 18)
    for i, (lo_, la, r, b) in enumerate(RAYS):
        a, c = np.radians(lo_), np.radians(la); C = np.array([np.cos(c)*np.cos(a), np.cos(c)*np.sin(a), np.sin(c)], np.float32); E = np.array([-np.sin(a), np.cos(a), 0], np.float32); d = P@C; I = np.nonzero(d > np.cos(np.radians(min(r*1.25, 90)))); Q = P[I]; q = np.degrees(np.arccos(np.clip(d[I], -1, 1)))/r; th = np.arctan2(Q@np.cross(C, E), Q@E); rr = np.random.default_rng(i+20); t = np.zeros_like(q); g1, g2_ = f1[I], f2[I]; th = th+(g1-.5)*.10
        for _ in range(34): t0, wd, ln = rr.uniform(-np.pi, np.pi), rr.uniform(.010, .045), rr.uniform(.30, 1.2)**1.5; da = np.abs((th-t0+np.pi) % (2*np.pi)-np.pi); t = np.maximum(t, np.exp(-(da/wd)**2)*np.clip(1-q/ln, 0, 1)**.8*np.clip(q/.05, 0, 1)*rr.uniform(.5, 1))
        alb[I] += b*(.30*t*np.clip(3.*g1-.75, 0, 1.5)*(.6+.8*g2_)+.13*np.exp(-(q/.11)**2)+.10*np.exp(-(q/.30)**2)*np.clip(2.4*g1-.4, 0, 1.4)-.05*np.exp(-((q-.055)/.018)**2)*(r > 15))
    save('moon.webp', np.concatenate(s+[255*np.sqrt(np.clip(alb, .03, .66)/.66)]), quality=74)
# 화성의 어두운 땅. 망원경 지도에서 이름난 곳의 윤곽을 어림한 것이다 [어두운 정도, (동경, 위도)...]
DARK = [(.42, (-40, -12), (-10, -14), (10, -14), (45, -18), (58, -14), (52, -30), (40, -42), (15, -45), (-10, -42), (-35, -40)), (.40, (90, -36), (130, -36), (180, -44), (230, -42), (250, -48), (200, -56), (130, -54), (95, -48)),   # 남쪽 고원의 옅은 그늘
  (1.25, (56, -5), (66, -8), (78, -6), (83, 2), (80, 9), (76, 15), (72, 24), (66, 24), (63, 14), (57, 10), (52, 3)),   # 시르티스
 (1.1, (0, 1), (-7, 3), (-12, -3), (-8, -10), (3, -11), (12, -17), (25, -21), (40, -21), (50, -17), (60, -12), (62, -2), (52, -4), (40, -6), (25, -5), (10, -1), (5, 0)),   # 메리디아니와 사바이우스
 (.85, (62, -8), (75, -8), (85, -6), (95, -10), (108, -14), (122, -12), (128, -20), (125, -30), (110, -34), (98, -30), (88, -24), (76, -20), (66, -16)),   # 티레눔
 (.95, (122, -10), (132, -12), (145, -20), (158, -26), (170, -31), (180, -35), (184, -44), (170, -46), (155, -42), (140, -36), (128, -28), (122, -18)),   # 킴메리움
 (.9, (184, -32), (196, -26), (210, -25), (225, -30), (233, -36), (222, -42), (205, -42), (190, -44)),   # 시레눔
 (.85, (345, -2), (338, -1), (333, -8), (325, -10), (315, -7), (305, -7), (298, -13), (308, -18), (305, -28), (312, -36), (325, -38), (340, -34), (348, -26), (345, -16)),   # 에리트라이움
 (1., (312, 34), (322, 29), (335, 31), (348, 36), (352, 48), (345, 60), (325, 62), (308, 56), (306, 44)), (.6, (318, 24), (335, 24), (338, 31), (320, 31)),   # 아키달리움
 (.65, (25, -40), (40, -34), (52, -42), (55, -56), (40, -62), (28, -54)), (.6, (70, 38), (85, 42), (110, 42), (125, 48), (118, 58), (95, 58), (78, 50)), (.75, (265, -23), (278, -23), (279, -30), (266, -31)), (.45, (225, 48), (262, 50), (265, 62), (228, 62)),
 (.55, (-180, -58), (180, -58), (180, -70), (-180, -70)), (.8, (-180, 73), (180, 73), (180, 79), (-180, 79))]
PALE = [(70, -43, 17, 10, .9), (317, -50, 9, 7, .7), (22, 25, 22, 15, .6), (250, 8, 30, 22, .5), (200, 14, 20, 16, .6), (147, 25, 14, 11, .6), (285, 22, 14, 11, .4), (88, 13, 7, 7, .6), (110, 12, 12, 12, .3), (290, -38, 12, 8, .4)]
def mars():
    W, H = 4096, 2048; raw = shift(np.fromfile(RAW/'mars.img', '>i2').reshape(2880, 5760).astype(np.float32)); h = grid(raw, W, H); s = slopes(h, 3389.5e3, .35); w, k = 2048, 1024
    dark = np.zeros((k, w), np.float32)
    for b, *Q in DARK:
        im = Image.new('L', (w, k)); d = ImageDraw.Draw(im); [draw(d, w, k, [(x+o, y) for x, y in Q], fill=255) for o in (-360, 0, 360)]; dark = np.maximum(dark, b*blur(np.pad(np.asarray(im, np.float32)/255, ((0, 0), (60, 60)), 'wrap'), 14)[:, 60:-60])
    # 윤곽을 크고 작은 무늬로 흔들고, 바람에 날린 먼지처럼 가장자리를 푼다
    I, K = np.meshgrid(np.arange(w), np.arange(k)); wob = lambda f, n, seed: (fbm(w, k, f, n, seed)-.5); dx, dy = wob(14, 7, 2)*85+wob(70, 5, 4)*26, wob(14, 7, 3)*60+wob(70, 5, 5)*20; dark = dark[np.clip(K+dy, 0, k-1).astype(int), (I+dx).astype(int) % w]
    dark = grid(dark, W, H); f1, f2, f3 = fbm(W, H, 30, 7, 6)-.5, fbm(W, H, 160, 5, 7)-.5, fbm(W, H, 9, 7, 8)-.5; f4 = fbm(W, H, 18, 7, 9)-.5; core = step(.14, 1.12, dark+.80*f4+.42*f1+.30*f2); halo = grid(blur(np.pad(grid(dark, w, k), ((0, 0), (90, 90)), 'wrap'), 26)[:, 90:-90], W, H); dark = (.74*core+.34*step(.05, .95, halo+.5*f1+.25*f4))*(.90+.8*f1+.6*f2+.4*f4)
    X, Y = np.meshgrid(LON(w), LAT(k)); X = X+wob(18, 6, 12)*26; Y = Y+wob(18, 6, 13)*16; pale = np.zeros((k, w)); [np.maximum(pale, b*spot(*q, X, Y, .8), out=pale) for *q, b in PALE]
    t = .54+.42*f3+.24*f1+.14*f2+.20*grid(pale, W, H); t = np.clip(t, .30, .92); t = t+(.05-t)*np.clip(dark, 0, 1)*.95; t = t+np.clip(dark, 0, 1)*(.25*f1+.22*f2+.18*f4-.01)
    save('mars.webp', np.concatenate(s+[np.clip(t, .03, .97)*255]), quality=74); save('mars_height.webp', np.clip((grid(raw, 1024, 512)+8200)/29500*255, 0, 255), quality=80)
for f in (earth, moon, mars):
    if len(sys.argv) < 3 or f.__name__ in sys.argv[2:]: f()
