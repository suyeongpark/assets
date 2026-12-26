"""OpenStreetMap 원자료를 청계천 둘레의 자료(web/src/city.json) 하나로 줄인다. 자료를 새로 받을 때만 쓴다.
  python prepare_data.py <원자료 폴더>
원자료: Overpass 결과(out tags geom) - near.json(물길, 옹벽, 다리, 계단. 북위 37.5672~37.5705, 동경 126.976~127.011), bld.json(건물. 북위 37.5615~37.5765, 동경 126.970~127.013)
좌표: 청계광장 가운데(북위 37.56915, 동경 126.97776)가 원점, x 동쪽, y 북쪽[m]. 파일에는 0.1m 단위 정수로 적는다.
자료: © OpenStreetMap 기여자 (ODbL 1.0). 높이가 없는 건물은 층수나 넓이로 어림했다(추정)."""
import json, math, os, sys, numpy as np
RAW, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__)); rg = np.random.default_rng(5)
LA, LO = 37.56915, 126.97776; KX, KY = 111320*math.cos(math.radians(LA)), 110990.
xy = lambda g: [((p['lon']-LO)*KX, (p['lat']-LA)*KY) for p in g or [] if p]
load = lambda n: json.load(open(f'{RAW}/{n}.json'))['elements']
def simp(P, tol):
    """더글러스-포이커 단순화. 닫힌 고리면 끝점을 뺀다."""
    P = np.array(P, float); ring = len(P) > 3 and np.allclose(P[0], P[-1]); keep = np.zeros(len(P), bool); keep[[0, -1]] = True; st = [(0, len(P)-1)]
    if ring: k = int(np.argmax(np.hypot(*(P-P[0]).T))); keep[k] = True; st = [(0, k), (k, len(P)-1)]
    while st:
        a, b = st.pop()
        if b-a < 2: continue
        d = P[b]-P[a]; L = np.hypot(*d) or 1e-9; q = P[a+1:b]-P[a]; e = abs(q[:, 0]*d[1]-q[:, 1]*d[0])/L; k = int(np.argmax(e))
        if e[k] > tol: k += a+1; keep[k] = True; st += [(a, k), (k, b)]
    P = P[keep]; return P[:-1] if ring else P
area = lambda P: abs(.5*float(np.sum(P[:, 0]*np.roll(P[:, 1], -1)-np.roll(P[:, 0], -1)*P[:, 1])))
dm = lambda P: [int(round(v*10)) for p in P for v in p]
near = {e['id']: e for e in load('near')}; W = {k: xy(near[i]['geometry']) for k, i in (('north', 769719698), ('south', 1389696659), ('river', 368276771))}; W['south'].reverse()
mid = np.array([p for p in W['river']]); num = lambda t: float(''.join(c for c in str(t).split(';')[0] if c in '0123456789.') or 0)
def gap(c):
    a, b = mid[:-1], mid[1:]; d = b-a; t = np.clip(((c-a)*d).sum(1)/(d*d).sum(1), 0, 1); return float(np.min(np.hypot(*(a+d*t[:, None]-c).T)))
B, names = [], {}
for e in load('bld'):
    t = e.get('tags', {})
    if 'building' not in t or t['building'] in ('roof', 'no') or t.get('layer', '0').startswith('-') or t.get('location') == 'underground': continue
    for g in [e['geometry']] if 'geometry' in e else [m['geometry'] for m in e.get('members', []) if m.get('role') == 'outer' and 'geometry' in m]:
        P = xy(g)
        if len(P) < 4: continue
        P = simp(P, .45); A = area(P) if len(P) > 2 else 0; c = P.mean(0) if len(P) else 0
        if len(P) < 3 or A < 18: continue
        d = gap(c); lim = 470 if c[0] < 1080 else 300 if c[0] < 1500 else 190
        if d > lim or c[0] > 2760 or c[0] < -330: continue
        h = num(t['height']) if t.get('height') else num(t['building:levels'])*3.6+1.5 if t.get('building:levels') else 0; k = int(h > 0)
        if h < 2.5: h = float(np.clip(5.5+A**.5*.42+rg.normal(0, 2.2), 4, 34)); k = 0
        B.append([round(h*10), k, int(t.get('start_date', '0')[:4] or 0) if t.get('start_date', '0')[:4].isdigit() else 0, dm(P), e['id']])
        if t.get('name'): names[str(e['id'])] = t['name']
D = dict(north=dm(W['north']), south=dm(W['south']), river=dm(W['river']), stairs=[dm(xy(e['geometry'])) for e in near.values() if e['type'] == 'way' and '진출입' in e.get('tags', {}).get('name', '')], buildings=B)
open(f'{HERE}/web/src/city.json', 'w').write(json.dumps(D, separators=(',', ':'), ensure_ascii=False)); print('건물', len(B), '높이 자료 있음', sum(b[1] for b in B), os.path.getsize(f'{HERE}/web/src/city.json')//1000, 'KB')
