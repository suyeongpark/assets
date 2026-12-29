"""내려받은 원자료를 모델에 쓰는 작은 자료 파일(hangang_data.npz)로 줄인다. 모델을 다시 만들 때는 필요 없고, 자료를 새로 받을 때만 쓴다.
  python prepare_data.py <원자료 폴더>          모두 다시 만든다
  python prepare_data.py <원자료 폴더> 노들섬   화면에만 쓰는 섬의 자료(web/src/nodeul.json)만 다시 만든다. nodeul.json 하나만 있으면 된다
  python prepare_data.py <원자료 폴더> 섬       선유도, 밤섬, 서래섬, 세빛섬의 자료(web/src/isles.json)도 다시 만든다. isles.json이 있으면 된다
  python prepare_data.py <원자료 폴더> 공원     한강공원의 자료(web/src/banks.json)만 다시 만든다. banks.json이 있으면 된다. 물가의 선은 이 폴더의 hangang_data.npz에서 읽는다
원자료: Copernicus GLO-30 DEM 타일 두 장(N37E126, N37E127)과 OpenStreetMap Overpass 결과(water, line, bridges, roads, parks, nodeul, isles, banks, b??.json).
좌표: 원점 북위 37.54도, 동경 126.985도. x 동쪽, y 북쪽, 1 단위 = 100m. z=0은 잠실수중보 아래 한강 수면(해발 약 3m로 봄).
자료: © OpenStreetMap contributors (ODbL 1.0); Copernicus DEM GLO-30 © DLR e.V. 2010-2014, © Airbus Defence and Space GmbH 2014-2018."""
import json, sys, os, glob, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
Image.MAX_IMAGE_PIXELS = None
RAW, OUT = sys.argv[1], os.path.dirname(os.path.abspath(__file__))
LAT0, LON0 = 37.54, 126.985; KX, KY = 111.320*math.cos(math.radians(LAT0))*10, 110.990*10    # 도 -> 100m
X0, X1, Y0, Y1 = -200., 205., -115., 145.                                                      # 만드는 범위
xy = lambda g: np.array([((p['lon']-LON0)*KX, (p['lat']-LAT0)*KY) for p in g if p])
def load(n):
    E = json.load(open(f'{RAW}/{n}.json'))['elements']; return list({(e['type'], e['id']): e for e in E}.values())
def simp(P, tol):
    """더글러스-포이커 단순화"""
    P = np.asarray(P, float)
    if len(P) < 3: return P
    keep = np.zeros(len(P), bool); keep[[0, -1]] = True; st = [(0, len(P)-1)]
    if np.allclose(P[0], P[-1]): k = int(np.argmax(np.hypot(*(P-P[0]).T))); keep[k] = True; st = [(0, k), (k, len(P)-1)]
    while st:
        a, b = st.pop()
        if b-a < 2: continue
        d = P[b]-P[a]; L = np.hypot(*d) or 1e-9; q = P[a+1:b]-P[a]; e = abs(q[:, 0]*d[1]-q[:, 1]*d[0])/L; k = int(np.argmax(e))
        if e[k] > tol: k += a+1; keep[k] = True; st += [(a, k), (k, b)]
    return P[keep]
def rings(ways):
    """끝점이 맞닿는 선들을 이어 고리로 만든다"""
    W = [np.asarray(w) for w in ways if len(w) > 1]; R = []
    while W:
        c = W.pop()
        while not np.allclose(c[0], c[-1], atol=1e-7):
            for i, w in enumerate(W):
                if np.allclose(w[0], c[-1], atol=1e-7): c = np.concatenate([c, w[1:]]); break
                if np.allclose(w[-1], c[-1], atol=1e-7): c = np.concatenate([c, w[::-1][1:]]); break
            else: break
            W.pop(i)
        R.append(c)
    return R
def poly(e):
    """요소 하나의 바깥 고리와 안쪽 고리"""
    if e['type'] == 'way': return ([xy(e['geometry'])], []) if len(e.get('geometry', [])) > 2 else ([], [])
    m = e.get('members', []); f = lambda r: rings([xy(k['geometry']) for k in m if k.get('role') == r and k.get('geometry')]); return f('outer'), f('inner')
area = lambda P: abs(np.dot(P[:, 0], np.roll(P[:, 1], 1))-np.dot(P[:, 1], np.roll(P[:, 0], 1)))/2
inbox = lambda P, m=0: P[:, 0].max() > X0-m and P[:, 0].min() < X1+m and P[:, 1].max() > Y0-m and P[:, 1].min() < Y1+m
# ── 노들섬: 화면(web/src/nodeul.js)이 짓는 길, 숲, 잔디, 건물의 윤곽. 가운데(NO)에서 잰 m이고, 가로축을 건물의 방향에 맞춰 돌렸다 ─────
def nodeul():
    NO, A = np.array([-23.30, -24.90]), math.radians(-25.5); u = np.array([[math.cos(A), -math.sin(A)], [math.sin(A), math.cos(A)]]); E = {e['id']: e for e in load('nodeul') if e['type'] == 'way'}
    f = lambda i, tol=.4: np.round((simp(xy(E[i]['geometry']), tol/100)-NO)@u*100, 1).tolist()
    G = dict(at=NO.tolist(), turn=round(A, 5), shore=f(270343281, .2), ring=f(989393042), quay=f(989393048), wood=[f(i) for i in (989393020, 1279933076, 1279933077, 1279933078)], lawn=[f(i) for i in range(989393021, 989393031) if i != 989393023],
             path=[f(i) for i in range(989393038, 989393042)], drive=[f(i) for i in (989393034, 1370236428, 989393036, 1370236427, 989393035, 1279933073)], ramp=f(989393037), step=f(1279933079), park=[f(i) for i in (1279933074, 1279933075)],
             hall=f(813097034), south=f(813097036), east=f(813097037), bridge=[f(816969707), f(816969706)], pad=[f(i) for i in (989393031, 989393032, 989393033)])
    json.dump(G, open(OUT+'/web/src/nodeul.json', 'w'), separators=(',', ':')); print('nodeul', {k: len(v) if isinstance(v, list) else v for k, v in G.items()})
if os.path.exists(RAW+'/nodeul.json') and sys.argv[2:] != ['공원']: nodeul()
if sys.argv[2:] == ['노들섬']: sys.exit()
# ── 선유도, 밤섬, 서래섬, 세빛섬: 섬마다 가운데(at)와 방향(turn)을 정하고 그 안의 m로 적는다 ───────────────────────────
def isles():
    E = {(e['type'][0], e['id']): e for e in load('isles')}
    def frame(x, y, deg): o, a = np.array([x, y]), math.radians(deg); u = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]); return dict(at=[x, y], turn=round(a, 5)), lambda i, tol=.4: np.round((simp(xy(E['w', i]['geometry']), tol/100)-o)@u*100, 1).tolist()
    S, f = frame(-75.3, 4.1, -30.5)
    S.update(shore=f(270316591, .25), wood=[f(i, .8) for i in (892361574, 892361575, 892361579, 892361580, 892361581, 892361582, 892361583, 892361584, 892361585, 892361586)], path=[f(i) for i in (38611959, 73552127, 270320109, 304310853, 304310854, 304310855, 304310856, 304321888, 304321889, 304321891, 304321892, 338579984)], drive=[f(i) for i in (338588818, 539448098)],
             pool=[f(304321885), f(304321893)], ring=f(304321896), play=f(304321898), house=[f(i) for i in (304321884, 304321894, 892361576, 338579979, 892361587, 468231891)], deck=f(304321897), park=[f(892361577), f(892361578)], bridge=f(270322121, .1), foot=f(909082910, .1))
    B, f = frame(-50.6, -1.4, -22); B.update(low=f(270302160, .8), up=f(270302161, .8), wood=[f(i, 1.5) for i in (306241885, 306241886, 306242037)])
    R, f = frame(4.2, -35.5, 26); R.update(shore=f(25979109, .5), path=[f(i) for i in (414267185, 414267183, 414267187, 414267188)], trail=[f(i) for i in (617417296, 617417297, 617417299, 617417300, 617417302, 617417307, 617417308, 617417309, 617417310, 617417311, 617417312)], hut=[f(617417304), f(617417306)], bridge=[f(i) for i in (320797964, 320797974, 320797973)])
    V, f = frame(9.1, -31.2, 0); V.update(raft=[f(i, .3) for i in (305677067, 270550732, 305677071, 305692221)], house=[f(i, .2) for i in (414267182, 320797228, 320797229)], link=[f(i) for i in (305677069, 305677070, 305677072, 305677073, 305677074)], quay=[f(850389024), f(850389028), f(851471280), f(848771871)], jetty=f(824132487), stand=f(1354859718))
    G = dict(seonyu=S, bam=B, seorae=R, sevit=V); json.dump(G, open(OUT+'/web/src/isles.json', 'w'), separators=(',', ':')); print('isles', os.path.getsize(OUT+'/web/src/isles.json'), 'bytes')
if os.path.exists(RAW+'/isles.json') and sys.argv[2:] != ['공원']: isles()
if sys.argv[2:] == ['섬']: sys.exit()
# ── 한강공원: 지도에 있는 길, 운동장, 주차장, 풀밭, 건물, 나무를 공원마다 정한 가운데(at)와 방향(turn) 안의 m로 적는다. 화면(web/src/shore.js)이 읽는다 ──────
#   길 way: [너비, 갈래, 선]. 갈래 f 걷는 길, c 자전거길, r 찻길, p 흙길, s 계단, w 얕은 물길      땅 area: [갈래, 선, (안쪽 고리들), 지도의 번호]      건물 house: [갈래, 높이, 선, 지도의 번호]      점 dot: [갈래, x, y]
BANKS = {   # 이름: (경계, 가운데, 방향, 쓸 자리). 샛강은 여의도와 같은 경계의 남쪽이다
    'yeouido': (['relation/7550666'], (-52., -13.), -29., lambda x, y: y > -260), 'saetgang': (['relation/7550666'], (-52., -13.), -29., lambda x, y: y < -205), 'banpo': (['way/418249072', 'way/769712608'], (6., -34.), 30., None), 'ttukseom': (['way/172203046'], (74., -11.5), -17., None), 'nanji': (['way/474183720'], (-94.5, 29.), -36., None),
    'mangwon': (['way/330666503'], (-73.5, 11.5), -43., None), 'jamsil': (['way/961506477'], (88., -22.5), 9., None), 'ichon': (['way/416763235', 'way/815751336'], (-10., -24.), -10., None), 'jamwon': (['way/981963451'], (36., -15.), 20., None), 'gwangnaru': (['way/954120866'], (112., -1.), 59., None), 'yanghwa': (['way/299177417'], (-75., .5), -41., None), 'gangseo': (['way/618119931'], (-146., 52.), -33., None)}
def banks():
    E = {f"{e['type']}/{e['id']}": e for e in load('banks')}; HAN = np.load(OUT+'/hangang_data.npz'); i = np.r_[0, np.cumsum(HAN['han_n'])]; han = [HAN['han'][a:b].astype(float) for a, b in zip(i[:-1], i[1:])]; ALL = {}
    def inside(P, q):
        q = np.atleast_2d(q); r = np.zeros(len(q), bool); a, b = P, np.roll(P, -1, 0)
        for (x0, y0), (x1, y1) in zip(a, b):
            if y0 != y1: r ^= ((y1 > q[:, 1]) != (y0 > q[:, 1])) & (q[:, 0] < (x0-x1)*(q[:, 1]-y1)/(y0-y1)+x1)
        return r
    def clip(P, box):   # 네모로 자른다(물의 윤곽)
        for k, v, sg in ((0, box[0], 1), (0, box[1], -1), (1, box[2], 1), (1, box[3], -1)):
            Q = []
            for a, b in zip(P, np.roll(P, -1, 0)):
                da, db = (a[k]-v)*sg, (b[k]-v)*sg
                if da >= 0: Q.append(a)
                if (da >= 0) != (db >= 0): Q.append(a+(b-a)*da/(da-db))
            P = np.array(Q)
            if len(P) < 3: return None
        return P
    for name, (ids, at, deg, keep) in BANKS.items():
        o, t = np.array(at), math.radians(deg); u = np.array([[math.cos(t), -math.sin(t)], [math.sin(t), math.cos(t)]]); loc = lambda g: (xy(g)-o)@u*100; r1 = lambda P: np.round(P, 1).tolist(); f = lambda g, tol=.35: r1(simp(loc(g), tol))
        def ring(e):
            if e['type'] == 'way': return [loc(e['geometry'])], []
            m = e.get('members', []); k = lambda r: [(q-o)@u*100 for q in rings([xy(w['geometry']) for w in m if w.get('role') == r and w.get('geometry')])]; return k('outer'), k('inner')
        R, H = [], []
        for i in ids: a, b = ring(E[i]); R += a; H += b
        zone = lambda q: np.any([inside(P, q) for P in R], 0) & ~np.any([inside(P, q) for P in H]+[np.zeros(len(np.atleast_2d(q)), bool)], 0) & (keep(np.atleast_2d(q)[:, 0], np.atleast_2d(q)[:, 1]) if keep else True)
        A = np.concatenate(R); A = A[keep(A[:, 0], A[:, 1])] if keep else A; bx = [A[:, 0].min(), A[:, 0].max(), A[:, 1].min(), A[:, 1].max()]
        W, S, B, D, T = [], [], [], [], []
        for e in E.values():
            t = e.get('tags') or {}; hw = t.get('highway')
            if not t or t.get('boundary') or t.get('type') == 'route': continue
            if e['type'] == 'node':
                q = loc([e])[0]
                if q[0] < bx[0] or q[0] > bx[1] or not zone(q)[0]: continue
                k = {'street_lamp': 'l'}.get(hw) or {'toilets': 't', 'bench': 'b', 'shelter': 's', 'drinking_water': 'w', 'bicycle_rental': 'c', 'bicycle_parking': 'c'}.get(t.get('amenity')) or {'picnic_table': 'p', 'playground': 'g', 'fitness_station': 'f'}.get(t.get('leisure')) or {'tree': 'a'}.get(t.get('natural')) or {'convenience': 'm'}.get(t.get('shop'))
                if k: D.append([k, *np.round(q, 1).tolist()])
                continue
            O, I = ring(e) if e['type'] == 'relation' or 'geometry' in e else ([], [])
            if not O: continue
            if t.get('waterway') in ('stream', 'canal', 'drain', 'ditch') and e['type'] == 'way' and not t.get('tunnel'): hw = 'water'   # 샛강과 습지의 얕은 물길
            if hw and t.get('area') != 'yes' and e['type'] == 'way':
                if t.get('tunnel') in ('yes', 'covered') or hw in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary') or t.get('indoor') or (t.get('bridge') and hw not in ('footway', 'cycleway', 'path', 'service')): continue
                k = {'cycleway': 'c', 'path': 'p', 'track': 'p', 'steps': 's', 'footway': 'f', 'pedestrian': 'f', 'corridor': '', 'water': 'w'}.get(hw, 'r'); w = {'w': 7, 'c': 3, 'p': 1.8, 's': 3, 'f': 2.6, 'r': 5.5}.get(k)
                if not k or t.get('service') == 'parking_aisle': continue
                if t.get('footway') == 'crossing': k = 'x'; w = 3
                elif hw == 'pedestrian': w = 4
                if '_link' in hw: w = 6.5
                try: w = float(t['width'])
                except (KeyError, ValueError): pass
                q = O[0]; n = [np.linspace(a, b, max(2, int(np.hypot(*(b-a))/8)+1))[:-1] for a, b in zip(q[:-1], q[1:])]; d = np.concatenate(n+[q[-1:]]); m = zone(d); run = []
                for p, ok in zip(d, m):   # 공원 밖으로 나간 토막은 버린다
                    if ok: run.append(p)
                    if (not ok or p is d[-1]) and len(run) > 1: W.append([w, k+('b' if t.get('bridge') else ''), r1(simp(np.array(run), .3))]); run = []
                    elif not ok: run = []
                if len(run) > 1 and (not W or W[-1][2][-1] != r1(np.array(run)[-1:])[0]): W.append([w, k+('b' if t.get('bridge') else ''), r1(simp(np.array(run), .3))])
                continue
            P = O[0]; c = P.mean(0)
            if t.get('natural') == 'tree_row':
                if zone(P).mean() > .5: T.append(r1(P))
                continue
            if len(P) < 4 or not np.allclose(P[0], P[-1], atol=.01) or zone(P[:-1]).mean() < .6: continue
            P = P[:-1]; q = r1(simp(np.concatenate([P, P[:1]]), .3))[:-1]
            if len(q) < 3: continue
            if t.get('amenity') == 'bench': B.append(['e', .5, q, e['id'] % 100000]); continue
            if t.get('building') or (t.get('amenity') in ('toilets', 'shower', 'shelter') and area(P) > 8):
                h = t.get('height') or (float(t['building:levels'])*3.6+.6 if t.get('building:levels') else None); k = 't' if t.get('amenity') in ('toilets', 'shower') else 's' if t.get('amenity') == 'shelter' or t.get('building') == 'roof' else 'm' if t.get('shop') else 'b'; B.append([k, round(float(h or {'t': 3.4, 's': 3.2, 'm': 4.6}.get(k, 5)), 1), q, e['id'] % 100000]); continue
            le, na, sp = t.get('leisure'), t.get('natural'), t.get('sport', ''); k = None
            if le == 'pitch' or le == 'track': k = {'soccer': 'soccer', 'basketball': 'basket', 'tennis': 'tennis', 'baseball': 'baseball', 'skateboard': 'skate', 'roller_skating': 'roller', 'climbing': 'climb', 'cycling': 'velo'}.get(sp.split(';')[0], 'field')
            elif le == 'playground': k = 'play'
            elif le == 'swimming_pool' or t.get('water') == 'pool' or t.get('amenity') == 'fountain': k = 'pool'
            elif na == 'water' or t.get('landuse') == 'reservoir': k = 'pond'
            elif na == 'wetland': k = 'marsh'
            elif t.get('amenity') == 'parking': k = 'park'
            elif t.get('landuse') == 'forest' or na in ('wood', 'scrub'): k = 'wood'
            elif le == 'garden' or t.get('landuse') == 'flowerbed': k = 'garden'
            elif t.get('surface') == 'sand' or na in ('sand', 'beach'): k = 'sand'
            elif t.get('landuse') in ('grass', 'recreation_ground', 'meadow') or na in ('grassland', 'heath') or t.get('surface') == 'grass': k = 'grass'
            elif t.get('area') == 'yes' or hw == 'pedestrian' or t.get('place') == 'square' or le == 'bandstand' or (le == 'sports_centre' and sp == 'swimming'): k = 'plaza'
            elif t.get('tourism') == 'camp_site': k = 'camp'
            if not k: continue
            S.append([k, q]+([[r1(simp(i, .3))[:-1] for i in I]] if I else [])+([e['id'] % 100000] if not I else []))
        pad = 260; rect = [bx[0]-pad, bx[1]+pad, bx[2]-pad, bx[3]+pad]; water = [r1(simp(clip((h[:-1]-o)@u*100, rect), .3)) for h in han if clip((h[:-1]-o)@u*100, rect) is not None]; big = {'plaza': 0, 'camp': 0, 'grass': 1}; S.sort(key=lambda s: (big.get(s[0], 2), -area(np.array(s[1]))))
        ALL[name] = dict(at=list(at), turn=round(math.radians(deg), 5), box=[round(float(v)) for v in bx], ring=[r1(simp(P, 1))[:-1] for P in R], hole=[r1(simp(P, 1))[:-1] for P in H], water=water, way=W, area=S, house=B, dot=D, row=T); import collections; print(name, bx, collections.Counter(w[1] for w in W), collections.Counter(s[0] for s in S), len(B), collections.Counter(d[0] for d in D), len(T))
    json.dump(ALL, open(OUT+'/web/src/banks.json', 'w'), separators=(',', ':')); print('banks', os.path.getsize(OUT+'/web/src/banks.json'), 'bytes')
if os.path.exists(RAW+'/banks.json'): banks()
if sys.argv[2:] == ['공원']: sys.exit()
D = {}
def put(name, L, dt=np.float32): D[name] = np.concatenate(L).astype(dt) if L else np.zeros((0, 2), dt); D[name+'_n'] = np.array([len(p) for p in L], np.int32)

# ── 물: 한강과 지류, 섬 ─────────────────────────────────────
W = load('water'); han, st, isl = [], [], []; HAN = {152336, 3769500}
for e in W:
    t = e.get('tags', {})
    if t.get('water') == 'river' or t.get('waterway') == 'riverbank':
        o, i = poly(e); main = e['id'] in HAN
        for P in o:
            if inbox(P) and (main or area(P) > .4): (han if main else st).append(simp(P, .035 if main else .05))
        for P in i:
            if inbox(P) and area(P) > .02: (isl if main else st).append(simp(P, .03))
put('han', han); put('isl', isl); put('stream', st)
L = load('line'); put('axis', [simp(xy(e['geometry']), .05) for e in L if e.get('tags', {}).get('name') == '한강' and e['tags'].get('waterway') == 'river'])
bus = [simp(xy(e['geometry']), .03) for e in L if e.get('tags', {}).get('route') == 'ferry' and '급행' in e['tags'].get('name', '')]; put('bus', bus)
pier = [(e['tags']['name'].split()[-1].replace('선착장', ''), xy(e['geometry']).mean(0) if e['type'] == 'way' else xy([e])[0]) for e in L if '선착장' in e.get('tags', {}).get('name', '')]; D['pier'] = np.array([p[1] for p in pier], np.float32); D['pier_name'] = np.array([p[0] for p in pier])
WE = {1081745498: '잠실수중보', 1219244406: '신곡수중보'}; we = [(WE[e['id']], xy(e['geometry'])) for e in W if e['id'] in WE]; D['weir'] = np.array([p[1] for p in we], np.float32); D['weir_name'] = np.array([p[0] for p in we])

# ── 다리: 상판 외곽선에서 가운데 선과 너비를 잰다 ───────────────────
B = load('bridges'); NAMES = '미사대교 강동대교 고덕토평대교 구리암사대교 광진교 천호대교 올림픽대교 잠실철교 잠실대교 청담대교 영동대교 성수대교 동호대교 한남대교 반포대교 잠수교 동작대교 한강대교 한강철교 원효대교 마포대교 서강대교 당산철교 양화대교 성산대교 월드컵대교 가양대교 마곡대교 방화대교 행주대교 김포대교'.split()
def axis_of(R, n=33):
    P = np.concatenate(R); d = np.linalg.norm(P[:, None]-P[None], axis=2); a, b = np.unravel_index(np.argmax(d), d.shape); a, b = P[a], P[b]
    if a[1] < b[1]: a, b = b, a                                                            # 북쪽 끝에서 남쪽 끝으로
    u = (b-a)/np.linalg.norm(b-a); v = np.array([-u[1], u[0]]); T = np.linalg.norm(b-a); S = [(np.stack([(r-a)@u, (r-a)@v], 1)) for r in R]; out = []
    for t in np.linspace(.004, .996, n)*T:
        x = []
        for q in S:
            p, r = q, np.roll(q, -1, 0); k = (p[:, 0] > t) != (r[:, 0] > t); x += list(p[k, 1]+(t-p[k, 0])*(r[k, 1]-p[k, 1])/(r[k, 0]-p[k, 0]))
        if len(x) > 1: c = (min(x)+max(x))/2; out.append((*(a+u*t+v*c), max(x)-min(x)))
    out = np.array(out); s = np.r_[0, np.cumsum(np.hypot(*np.diff(out[:, :2], axis=0).T))]; q = np.linspace(0, s[-1], n); return np.stack([np.interp(q, s, out[:, k]) for k in range(3)], 1)
br = []
for n in NAMES:
    e = [e for e in B if e.get('tags', {}).get('man_made') == 'bridge' and e['tags'].get('name') == n]; o, _ = poly(e[0]); A = axis_of(o); br.append(A); print(n, 'len', round(float(np.hypot(*np.diff(A[:, :2], axis=0).T).sum()*100)), 'width med', round(float(np.median(A[:, 2])*100), 1))
D['bridge'] = np.array(br, np.float32); D['bridge_name'] = np.array(NAMES)

# ── 도로: 같은 이름, 같은 등급의 선을 이어 붙인다 ────────────────────
def chains(ways):
    W = [w for w in ways if len(w) > 1]; key = lambda p: (round(p[0], 4), round(p[1], 4)); S, E = {}, {}
    for i, w in enumerate(W): S.setdefault(key(w[0]), []).append(i); E.setdefault(key(w[-1]), []).append(i)
    used, R = set(), []
    for i in range(len(W)):
        if i in used: continue
        used.add(i); c = [W[i]]
        while True:
            k = [j for j in S.get(key(c[-1][-1]), []) if j not in used]
            if not k: break
            used.add(k[0]); c.append(W[k[0]][1:])
        while True:
            k = [j for j in E.get(key(c[0][0]), []) if j not in used]
            if not k: break
            used.add(k[0]); c.insert(0, W[k[0]][:-1])
        R.append(np.concatenate(c))
    return R
R = load('roads'); ex, pr = {}, {}
for e in R:
    t = e['tags']; P = xy(e['geometry'])
    if not inbox(P) or t.get('tunnel') == 'yes': continue
    n = t.get('name', '?'); (ex if t['highway'] in ('motorway', 'trunk') else pr).setdefault(n, []).append(P)
RV = ('강변북로', '올림픽대로'); clen = lambda P: np.hypot(*np.diff(P, axis=0).T).sum()
river = [simp(c, .02) for n in RV for c in chains(ex.get(n, [])+pr.get(n, [])) if clen(c) > 4]; exw = [simp(c, .04) for n in ex if n not in RV for c in chains(ex[n]) if clen(c) > 6]; prm = [simp(c, .05) for n in pr if n not in RV for c in chains(pr[n]) if clen(c) > 6]
put('riverside', river); put('express', exw); put('primary', prm); ONE = {tuple(np.round(p, 3)) for e in R if e['tags'].get('oneway') == 'yes' or e['tags'].get('highway') == 'motorway' for p in xy(e['geometry'])}
for n, L_ in (('riverside', river), ('express', exw), ('primary', prm)): D[n+'_one'] = np.array([np.mean([tuple(np.round(p, 3)) in ONE for p in c]) > .6 for c in L_])   # 일방통행이면 선의 방향이 차가 가는 방향이다
print('roads', [(len(a), sum(map(len, a)), round(sum(map(clen, a)))) for a in (river, exw, prm)])

# ── 다리 위 찻길: 상·하행 찻길(철교는 두 선로)의 한가운데를 다리의 가운데 선으로 삼고, 양 끝은 이어지는 길을 따라 300m 더 뺀다 ───────
WAY = {e['id']: e for e in R+[e for e in B if e['type'] == 'way'] if e['tags'].get('highway') or e['tags'].get('railway')}; GEO = {i: xy(e['geometry']) for i, e in WAY.items()}
SKIP = {453494431, 623373664, 453494428, 204257221, 204257222, 1144245461, 204021438, 841577051, 919393794, 931397909}; PICK = {'반포대교': (1091571409, 674432572, 1091571410, 37928409), '잠수교': (1091571409, 674432572, 1091571410, 37928409)}
def resamp(P, st=.12): s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; q = np.linspace(0, s[-1], max(2, int(round(s[-1]/st))+1)); return np.stack([np.interp(q, s, P[:, k]) for k in (0, 1)], 1)
def gauss(P, r):
    k = np.exp(-(np.arange(-3*r, 3*r+1)/r)**2/2); k /= k.sum(); n = 3*r; E = np.concatenate([2*P[0]-P[n:0:-1], P, 2*P[-1]-P[-2:-n-2:-1]]); return np.stack([np.convolve(E[:, c], k, 'valid') for c in (0, 1)], 1)
def follow(P, L, rail):   # 선의 끝에서 가장 곧게 이어지는 길을 따라간다
    P = [*P]; got = 0
    while got < L:
        d = P[-1]-P[-2]; d /= np.linalg.norm(d); best = None
        for i, g in GEO.items():
            if ('railway' in WAY[i]['tags']) != rail or '_link' in WAY[i]['tags'].get('highway', ''): continue
            for q in (g, g[::-1]) if WAY[i]['tags'].get('oneway') != 'yes' else ((g,) if FW else (g[::-1],)):
                m = np.hypot(*(q-P[-1]).T); k = int(m.argmin())
                if m[k] < .004 and k < len(q)-1: v = q[k+1]-q[k]; c = v@d/np.linalg.norm(v); best = max(best or (.8, None), (c, q[k+1:].tolist()), key=lambda t: t[0])
        if not best or not best[1]: break
        for p in best[1]:
            got += np.hypot(*(np.array(p)-P[-1])); P.append(np.array(p))
            if got > L: break
    return np.array(P)
road, rs, rsep = [], [], []
for n, A in zip(NAMES, br):
    rail = n.endswith('철교') or n == '마곡대교'; C = resamp(A[:, :2], .1); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; W_ = max(.35, float(np.median(A[:, 2]))*.8); go = {1: [], -1: []}
    for i, g in GEO.items():
        t = WAY[i]['tags']
        if i in SKIP or (n in PICK and i not in PICK[n]) or not (t.get('railway') in ('rail', 'subway') if rail else t.get('highway') in ('motorway', 'trunk', 'primary', 'secondary')): continue
        q = resamp(g, .3); d = np.hypot(q[:, None, 0]-C[None, :, 0], q[:, None, 1]-C[None, :, 1]); j = d.argmin(1); v = q[-1]-q[0]; L_ = np.linalg.norm(v)
        if (n not in PICK and (d.min(1) < W_).mean() < .5) or clen(g) < .8: continue
        al = (v/L_)@(C[-1]-C[0])/np.linalg.norm(C[-1]-C[0])
        if abs(al) < .75: continue
        k = 1 if al > 0 else -1; go[k].append(g if k > 0 else g[::-1])
        if t.get('oneway') != 'yes': go[-k].append(g if k > 0 else g[::-1])
    u = (C[-1]-C[0])/np.linalg.norm(C[-1]-C[0]); E_ = {}
    for k, L_ in go.items():   # 북쪽에서 남쪽으로 차례로 잇는다
        L_.sort(key=lambda g: (g[0]-C[0])@u); P = [L_[0]]
        for g in L_[1:]:
            e = (P[-1][-1]-C[0])@u; g = g[(g-C[0])@u > e+.02]
            if len(g) > 1: P.append(g)
        FW = k > 0; P = follow(np.concatenate(P), 3.6, rail); FW = k < 0; E_[k] = resamp(follow(P[::-1], 3.6, rail)[::-1], .06)
    F, G_ = E_[1], E_[-1]; d = np.hypot(F[:, None, 0]-G_[None, :, 0], F[:, None, 1]-G_[None, :, 1]); j = d.argmin(1); m = d.min(1); ok = (m < .62) & (j > 0) & (j < len(G_)-1); i0, i1 = np.flatnonzero(ok)[[0, -1]]; M_ = (F+G_[j])/2; k = np.arange(len(F)); off = np.stack([np.interp(k, k[ok], (M_-F)[ok, c]) for c in (0, 1)], 1); M_ = gauss(resamp((F+off)[i0:i1+1]), 4)
    # 이 선 위에서 다리가 시작하고 끝나는 자리
    a = (M_-C[0])@u; at = [int(np.hypot(*(M_-A[i, :2]).T).argmin()) for i in (0, -1)]
    if n == '반포대교': at = [int(np.hypot(*(M_-GEO[1091571409][0]).T).argmin()), int(np.hypot(*(M_-GEO[674432572][-1]).T).argmin())]
    lo, hi = max(0, at[0]-25), min(len(M_), at[1]+26); road.append(M_[lo:hi]); rs.append((at[0]-lo, at[1]-lo)); rsep.append(float(np.median(m[ok]))); t = np.degrees(np.unwrap(np.arctan2(*np.diff(road[-1], axis=0).T[::-1]))); print(n, 'L', round((at[1]-at[0])*.12, 1), 'ext', at[0]-lo, hi-1-at[1], 'sep', round(rsep[-1], 3), 'maxturn/12m', round(float(abs(np.diff(t)).max()), 2))
put('road', road); D['road_at'] = np.array(rs, np.int32); D['road_sep'] = np.array(rsep, np.float32)

# ── 높이: 30m DSM에서 건물과 다리를 걷어내고, 산은 그대로 둔다 ────────────
a = [np.array(Image.open(f'{RAW}/Copernicus_DSM_COG_10_N37_00_E{k}_00_DEM.tif')) for k in (126, 127)]; dem = np.concatenate(a, 1)
STEP = .6; gx, gy = np.arange(X0, X1+.01, STEP), np.arange(Y0, Y1+.01, STEP)
r0, r1 = int((38-(LAT0+(Y1+3)/KY))*3600), int((38-(LAT0+(Y0-3)/KY))*3600)+1; c0, c1 = int((LON0+(X0-3)/KX-126)*3600), int((LON0+(X1+3)/KX-126)*3600)+1
Z = dem[r0:r1, c0:c1].copy()
def filt(A, n, f):
    r = n//2; p = np.pad(A, r, mode='edge'); s = np.stack([p[r:-r or None, i:i+A.shape[1]] for i in range(n)]); A2 = f(s, 0); p = np.pad(A2, ((r, r), (0, 0)), mode='edge'); return f(np.stack([p[i:i+A.shape[0]] for i in range(n)]), 0)
low = filt(filt(filt(Z, 9, np.min), 9, np.max), 9, np.mean); rel = filt(filt(Z, 31, np.mean), 15, np.mean); rough = filt(low, 21, np.max)-filt(low, 21, np.min)
m = np.clip((rough-28)/45, 0, 1); m = filt(m*m*(3-2*m), 9, np.mean); Z = low*(1-m)+filt(Z, 3, np.mean)*m
def sample(A, X, Y):
    c, r = (LON0+X/KX-126)*3600-c0, (38-(LAT0+Y/KY))*3600-r0; i, j = np.clip(r.astype(int), 0, A.shape[0]-2), np.clip(c.astype(int), 0, A.shape[1]-2); u, v = r-i, c-j; return (A[i, j]*(1-v)+A[i, j+1]*v)*(1-u)+(A[i+1, j]*(1-v)+A[i+1, j+1]*v)*u
GX, GY = np.meshgrid(gx, gy); H = sample(Z, GX, GY)-3; D['dem'] = np.round(H*4).astype(np.int16); D['dem_meta'] = np.array([X0, Y0, STEP]); print('dem', H.shape, H.min(), H.max(), 'bukhansan', H[GY > 125].max())

# ── 땅의 쓰임: 건물 밀도, 풀밭과 공원, 숲 (한 칸 16m) ───────────────────
PX = .16; w, h = int((X1-X0)/PX), int((Y1-Y0)/PX); tp = lambda P: [((x-X0)/PX, (Y1-y)/PX) for x, y in P]
gr, fo = Image.new('L', (w, h)), Image.new('L', (w, h)); dg, df = ImageDraw.Draw(gr), ImageDraw.Draw(fo); inner = []
for e in load('parks'):
    t = e['tags']; k = t.get('leisure') or t.get('natural') or t.get('landuse')
    if k in ('sand', 'pitch', 'dog_park', 'water_park', 'tree_row'): continue
    o, i = poly(e)
    o = [P for P in o if len(P) > 2 and inbox(P)]
    if not o: continue
    big = k in ('forest', 'wood'); T = Image.new('L', (w, h)) if i else None; d = ImageDraw.Draw(T) if i else df if big else dg   # 구멍이 있는 것은 따로 그려서 합친다
    for P in o: d.polygon(tp(P), fill=255)
    if i:
        for P in i: d.polygon(tp(P), fill=0)
        (fo if big else gr).paste(255, (0, 0), T)
for e in W:   # 밤섬은 버드나무 숲, 선유도와 노들섬은 공원
    if e.get('tags', {}).get('name') in ('밤섬', '선유도', '노들섬'):
        for P in poly(e)[0]: (df if e['tags']['name'] == '밤섬' else dg).polygon(tp(P), fill=255)
us = Image.new('L', (w, h)); du = ImageDraw.Draw(us)   # 시가지로 표시된 땅: 건물 자료를 받지 않은 바깥쪽까지 도시임을 나타낸다
for e in (load('use') if os.path.exists(RAW+'/use.json') else []):
    for P in poly(e)[0]:
        if len(P) > 2 and inbox(P): du.polygon(tp(P), fill=255)
# ── 건물 ───────────────────────────────────────────────
import re
num = lambda s: float(re.match(r'[\d.]+', s.strip()).group()) if s and re.match(r'[\d.]+', s.strip()) else None
hm = Image.new('L', (w, h)); 
for i, P in enumerate(han): ImageDraw.Draw(hm).polygon(tp(P), fill=255)
for P in isl: ImageDraw.Draw(hm).polygon(tp(P), fill=0)
near = np.array(hm.resize((w//4, h//4)).filter(ImageFilter.GaussianBlur(1))) > 60; DD = np.where(near, 0., 1e9)
for _ in range(200):   # 강까지의 거리(근사)
    n = DD.copy()
    for ax in (0, 1):
        for s in (1, -1): q = np.roll(DD, s, ax)+PX*4; n = np.minimum(n, q)
    if (n == DD).all(): break
    DD = n
bd = Image.new('L', (w, h)); db = ImageDraw.Draw(bd); BL, seen, cnt = [], set(), [0, 0, 0]
def rect(P):
    """넓이가 가장 작은 둘레 직사각형"""
    best = None
    for d in np.diff(P, axis=0):
        L = np.hypot(*d)
        if L < .03: continue
        u = d/L; a, b = P@u, P@np.array([-u[1], u[0]]); s = (np.ptp(a), np.ptp(b)); k = s[0]*s[1]
        if best is None or k < best[0]: ca, cb = (a.max()+a.min())/2, (b.max()+b.min())/2; best = (k, ca*u[0]-cb*u[1], ca*u[1]+cb*u[0], *s, math.atan2(u[1], u[0]))
    return best
for f in sorted(glob.glob(f'{RAW}/b[0-9][0-9].json')):
    try: E = json.load(open(f))['elements']
    except ValueError: print('받다 만 타일', f); continue
    for e in E:
        if e['id'] in seen or len(e.get('geometry', [])) < 4: continue
        seen.add(e['id']); t = e.get('tags', {}); P = xy(e['geometry'])
        if not inbox(P): continue
        A = area(P)*1e4; db.polygon(tp(P), fill=255); c = P.mean(0); d = DD[min(h//4-1, max(0, int((Y1-c[1])/PX/4))), min(w//4-1, max(0, int((c[0]-X0)/PX/4)))]
        H_, lv, k = num(t.get('height')), num(t.get('building:levels')), t.get('building'); src = 0 if H_ else 1 if lv else 2
        if not H_: H_ = lv*(2.9 if k == 'apartments' else 3.6)+2 if lv else 0
        r = rect(P)
        if r is None: continue
        ln, wd = max(r[3], r[4])*100, min(r[3], r[4])*100
        if not H_:   # 높이 자료가 없는 건물: 용도와 크기로 짐작한다
            q = (e['id']*2654435761 % 2**32)/2**32
            H_ = (38+16*q if (wd < 24 and ln > 34) else 22+30*q) if k == 'apartments' and A > 330 else 8+7*q if A < 260 else 11+12*q if A < 900 else 14+16*q
        keep = H_ > 42 or A > 1300 or (A > 420 and d < 70) or (A > 170 and d < 32) or (A > 70 and d < 17)
        if keep: cnt[src] += 1; BL.append((r[1], r[2], r[3]*100, r[4]*100, r[5] % math.pi, min(H_, 560), A/(ln*wd+1e-6), 1 if k == 'apartments' else 0))
BL = np.array(BL); print('buildings', len(seen), 'kept', len(BL), 'height tag/levels/guess', cnt, 'tall', (BL[:, 5] > 100).sum())
f = np.clip(BL[:, 6], .45, 1)**.5; q = np.zeros((len(BL), 8), np.uint8); xx = np.round((BL[:, 0]-X0)/(X1-X0)*65535).astype(np.uint16); yy = np.round((BL[:, 1]-Y0)/(Y1-Y0)*65535).astype(np.uint16)
D['bxy'] = np.stack([xx, yy], 1); D['bdim'] = np.stack([np.clip(BL[:, 2]*f/1.0, 5, 255), np.clip(BL[:, 3]*f/1.0, 5, 255), BL[:, 4]/math.pi*255, np.clip(BL[:, 5]/2.4, 3, 255), BL[:, 7]], 1).round().astype(np.uint8)
ub = np.array(us.filter(ImageFilter.GaussianBlur(1.5))).astype(int); D['cover'] = np.stack([(np.maximum(np.array(bd.filter(ImageFilter.GaussianBlur(.6))).astype(int), ub*72//255)//8*8).astype(np.uint8), np.array(gr.filter(ImageFilter.GaussianBlur(.7)))//16*16, np.array(fo.filter(ImageFilter.GaussianBlur(1.2)))//16*16], -1)
D['box'] = np.array([X0, X1, Y0, Y1])
np.savez_compressed(OUT+'/hangang_data.npz', **D); print('size', os.path.getsize(OUT+'/hangang_data.npz')//1024, 'KB', {k: v.nbytes//1024 for k, v in D.items() if v.nbytes > 30000})
Image.fromarray(D['cover']).save(RAW+'/../cover.png')
