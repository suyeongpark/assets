"""OpenStreetMap 원자료를 주변 도시 자료(web/src/city.json) 하나로 줄인다. 자료를 새로 받을 때만 쓴다.
  python prepare_data.py <원자료 폴더>
원자료: Overpass 결과(out geom) - c0~c8.json(건물), roads.json(도로), water.json, rel.json(한강, 탄천, 석촌호수), green.json(공원), olpark.xml(올림픽공원 관계 6185423, OSM API의 full), peak.json(산).
좌표: 타워 중심이 원점, x 동쪽, y 북쪽, 1m. 저장할 때는 0.1m 단위 정수로 바꾼다.
자료: © OpenStreetMap 기여자 (ODbL 1.0). 건물이 등록되지 않은 주택가는 골목을 따라 집을 채웠다(추정)."""
import json, sys, os, math, numpy as np
from collections import defaultdict
from PIL import Image, ImageDraw
RAW, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__)); rg = np.random.default_rng(7)
LA, LO = 37.51255, 127.10255; KX, KY = 111320*math.cos(math.radians(LA)), 110950
xy = lambda g: [((p['lon']-LO)*KX-9.6, (p['lat']-LA)*KY+1) for p in g if p]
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
def inside(P, c): Q = np.roll(P, 1, 0); return bool(sum(((a[1] > c[1]) != (b[1] > c[1])) and c[0] < (b[0]-a[0])*(c[1]-a[1])/(b[1]-a[1])+a[0] for a, b in zip(P, Q)) % 2)
area = lambda P: .5*float(np.sum(P[:, 0]*np.roll(P[:, 1], -1)-np.roll(P[:, 0], -1)*P[:, 1]))
dm = lambda P: [int(round(v*10)) for p in P for v in p]
def rect(P):
    """넓이가 가장 작은 사각형: 중심, 두 변, 각도"""
    best = None
    for i in range(len(P)):
        d = P[(i+1) % len(P)]-P[i]
        if np.hypot(*d) < .5: continue
        a = math.atan2(d[1], d[0]); u, v = np.array((math.cos(a), math.sin(a))), np.array((-math.sin(a), math.cos(a))); s, t = P@u, P@v; A = np.ptp(s)*np.ptp(t)
        if best is None or A < best[0]: c = u*(s.max()+s.min())/2+v*(t.max()+t.min())/2; best = (A, c[0], c[1], np.ptp(s), np.ptp(t), a)
    return best

# ── 물
rel = {e['id']: [(m['role'], xy(m['geometry'])) for m in e['members'] if any(m.get('geometry') or [])] for e in load('rel')}
o = [g for r, g in rel[3769500] if r == 'outer']; o.sort(key=len); han1 = o[1]+o[2][1:]; w = sorted((g for r, g in rel[152336] if r == 'outer'), key=len); han2 = w[1]+w[0][1:]
lake = [g for r, g in rel[9856886]]; mong = [g for r, g in rel[6968154] if r == 'outer']; ring = mong[0]+mong[1][1:]+mong[2][1:]
tan = max((g for r, g in rel[9035438] if r == 'outer'), key=len)
W = {'han': [dm(simp(g, 4)) for g in (han1, han2)], 'lake': dm(simp(lake[0], .6)), 'isle': [dm(simp(g, .6)) for g in lake[1:]], 'pond': [dm(simp(ring, 2))]}
for e in load('water'):
    if e['type'] == 'way' and e['id'] in (222074695,): W['stream'] = dm(simp(xy(e['geometry']), 2))
W['tan'] = dm([p for p in simp(tan, 5)])
# ── 산: 하늘선에 보이는 것만
pk = []
for e in load('peak'):
    try: h = float(e['tags']['ele'].replace('m', ''))
    except ValueError: continue
    x, y = xy([e])[0]
    if h > 90 and 2500 < math.hypot(x, y) < 19000: pk.append((h, x, y))
pk.sort(reverse=True); P2 = []
for h, x, y in pk:
    if all(math.hypot(x-a, y-b) > 420 for _, a, b in P2): P2.append((h, x, y))
# ── 도로
WID = {'motorway': 13, 'trunk': 14, 'primary': 14, 'secondary': 10, 'tertiary': 9, 'residential': 5.5}; MAIN = []; LINES = []
R = load('roads')
def width(t):
    k = t['highway'].replace('_link', ''); one = t.get('oneway') == 'yes'; n = t.get('lanes', ''); n = int(n) if n.isdigit() else None
    if '_link' in t['highway']: return 5.5
    if k == 'residential': return 5.5 if n is None else 3.2*n
    return min(18., 3.25*n+.8) if n else WID[k]*(1 if one else 1.35)
for e in R:
    P = np.array(xy(e['geometry'])); t = e['tags']; k = t['highway'].replace('_link', ''); d = np.hypot(*P.T).min()
    if t.get('tunnel') == 'yes' or d > {'residential': 3600, 'tertiary': 5200}.get(k, 9000): continue
    lv = 0 if k in ('motorway', 'trunk') else 1 if k == 'primary' else 2 if k in ('secondary', 'tertiary') else 3
    LINES.append([lv, int(round(width(t)*10))]+dm(simp(P, .5 if d < 1200 else 2)))
# 차가 다니는 큰길: 이름이 같은 일방통행 길을 차례로 잇는다
for name in ('송파대로', '올림픽로', '잠실로', '석촌호수로', '올림픽대로', '강변북로', '백제고분로', '오금로', '강동대로', '위례성대로'):
    S = []
    for e in R:
        t = e['tags']; n = t.get('lanes', ''); n = int(n) if n.isdigit() else 0
        if t.get('name') != name or '_link' in t['highway'] or t.get('tunnel') == 'yes': continue
        P = np.array(xy(e['geometry'])); one = t.get('oneway') == 'yes'; k = lambda p: (round(p[0], 1), round(p[1], 1))
        for rv in ((0,) if one else (0, 1)):      # 양방향 길은 오른쪽으로 비켜 두 줄로 나눈다
            Q = P[::-1] if rv else P; T = np.gradient(Q, axis=0); T /= np.hypot(*T.T)[:, None]+1e-9; S.append(dict(a=k(Q[0]), b=k(Q[-1]), d0=Q[1]-Q[0], d1=Q[-1]-Q[-2], n=(n if one else n//2) or (3 if one else 1), P=Q if one else Q+np.stack([T[:, 1], -T[:, 0]], 1)*width(t)/4))
    cosang = lambda p, q: float(np.dot(p, q)/(np.hypot(*p)*np.hypot(*q)+1e-9)); used = set(); ends = {s['b'] for s in S}
    for s0 in sorted(S, key=lambda s: s['a'] in ends):
        if id(s0) in used: continue
        L, s, ns = [], s0, []
        while s:
            used.add(id(s)); L += list(s['P'] if not L else s['P'][1:]); ns += [s['n']]*len(s['P']); c = [q for q in S if q['a'] == s['b'] and id(q) not in used and cosang(s['d1'], q['d0']) > .3]; s = max(c, key=lambda q: cosang(s['d1'], q['d0'])) if c else None
        L = np.array(L); ok = np.where(np.hypot(*L.T) < 4300)[0]
        if len(ok) < 2: continue
        L = L[ok[0]:ok[-1]+1]; ln = np.hypot(*np.diff(L, axis=0).T).sum()
        if ln > 350: MAIN.append({'n': name, 'k': int(np.median(ns)), 'p': dm(simp(L, .4)), 'l': int(ln)})
# ── 건물
SKIP = {357630219, 357630220, 914963586, 878620802, 1173555916}      # 타워와 몰은 tower.py에서 만든다
S = 8192; EXT = 5600.; grid = Image.new('L', (S, S)); dr = ImageDraw.Draw(grid); px = lambda P: [((x+EXT)/EXT/2*S, (EXT-y)/EXT/2*S) for x, y in P]
near, far, seen, tall, isleb = [], [], set(), [], []; isle = np.array(W['isle'][0], float).reshape(-1, 2)/10
for i in range(9):
    for e in load(f'c{i}'):
        if e['type'] != 'way' or e['id'] in seen or len(e['geometry']) < 4: continue
        seen.add(e['id']); t = e['tags']; g = xy(e['geometry']); P = simp(g, .5); A = abs(area(P)); dr.polygon(px(g), fill=255)
        if e['id'] in SKIP or len(P) < 3 or A < 12: continue
        c = P.mean(0); r = float(np.hypot(*c))
        if inside(isle, c) or inside(np.array(W['isle'][1], float).reshape(-1, 2)/10, c): isleb.append(dm(P if area(P) > 0 else P[::-1])); continue                      # 매직아일랜드의 건물은 tower.py에서 만든다
        try: h = float(t['height'].split()[0].replace('m', ''))
        except (KeyError, ValueError):
            n = t.get('building:levels', ''); n = float(n) if n.replace('.', '').isdigit() else None; h = n*(2.95 if n > 5 and t.get('building') in ('apartments', 'residential') else 3.5)+2 if n else None
        kind = t.get('building', 'yes')
        if h is None:
            q = rg.random(); h = 46+rg.integers(-3, 4)*2.9 if kind == 'apartments' and A > 350 else 8+q*7 if A < 260 else 11+q*q*20 if A < 900 else 14+q*14
            if kind in ('roof', 'garage', 'service', 'shed') or (r < 460 and A < 420): h = 4       # 지하철 출입구와 공원의 작은 건물
        apt = kind in ('apartments', 'residential') or (h > 38 and A < 1500 and r > 500 and rg.random() < .75); k = 1 if apt and h > 24 else 2 if h > 48 or A > 1800 else 0
        if k == 1 and h > 30: tall.append(c)
        if r < 1700 or (A > 4500 and r < 3500): near.append([k, int(round(h*10))]+dm(P if area(P) > 0 else P[::-1]))
        else: _, x, y, a, b, an = rect(P); f = math.sqrt(A/max(a*b, 1)); far.append([k, x, y, a*f, b*f, an, h])
# 등록된 건물이 없는 주택가: 골목 양쪽에 다세대 주택을 세운다
for L in LINES: q = np.array(L[2:], float).reshape(-1, 2)/10; dr.line(px(q), fill=128, width=max(1, int(L[1]/10*S/EXT/2)))
for g in [han1, han2, lake[0], ring, tan]: dr.polygon(px(g), fill=200)
parks = []
def full(name):
    """OSM API가 준 관계 하나의 바깥 선을 이어 붙인다"""
    import xml.etree.ElementTree as ET
    r = ET.parse(f'{RAW}/{name}.xml').getroot(); N = {n.get('id'): dict(lat=float(n.get('lat')), lon=float(n.get('lon'))) for n in r.iter('node')}; W = {w.get('id'): [n.get('ref') for n in w.iter('nd')] for w in r.iter('way')}
    todo = [W[m.get('ref')] for m in r.iter('member') if m.get('role') == 'outer' and m.get('ref') in W]; line = todo.pop(0)
    while todo and line[0] != line[-1]:
        i = next(i for i, w in enumerate(todo) if line[-1] in (w[0], w[-1])); w = todo.pop(i); line = line+(w if w[0] == line[-1] else w[::-1])[1:]
    return {'geometry': [N[i] for i in line], 'tags': {'leisure': 'park'}}
for e in [full('olpark')]+load('green'):
    if 'geometry' not in e or len(e['geometry']) < 4: continue
    P = simp(xy(e['geometry']), 1.); t = e['tags']; A = abs(area(P)) if len(P) > 2 else 0
    if A < 250: continue
    k = 1 if t.get('leisure') == 'pitch' else 2 if t.get('natural') == 'wood' or t.get('landuse') == 'forest' else 0; dr.polygon(px(P), fill=90)
    if np.hypot(*P.mean(0)) < 3600: parks.append([k]+dm(P))
occ = np.array(grid) > 0; occ[S//2-180:S//2+180, S//2-220:S//2+220] = True; free = lambda x, y: 0 <= int((EXT-y)/EXT/2*S) < S and 0 <= int((x+EXT)/EXT/2*S) < S and not occ[int((EXT-y)/EXT/2*S), int((x+EXT)/EXT/2*S)]
fill = 0; tall = np.array(tall)      # 아파트 단지 안의 길에는 집을 세우지 않는다
for L in LINES:
    if L[0] != 3: continue
    q = np.array(L[2:], float).reshape(-1, 2)/10
    for a, b in zip(q[:-1], q[1:]):
        d = b-a; n = np.hypot(*d)
        if n < 14: continue
        u = d/n; v = np.array((-u[1], u[0])); s = 8.
        while s < n-6:
            w0 = 9.5+rg.random()*4
            for side, row in ((-1, 0), (1, 0), (-1, 13), (1, 13)):
                dp = 9+rg.random()*2.5; c = a+u*s+v*side*(L[1]/20+2.+dp/2+row)
                if np.hypot(*c) < 3200 and np.hypot(*(tall-c).T).min() > 85 and all(free(*(c+u*i*w0*.5+v*j*dp*.5)) for i in (-1, 0, 1) for j in (-1, 0, 1)):
                    far.append([0, c[0], c[1], w0, dp, math.atan2(u[1], u[0]), 9.5+rg.integers(0, 4)*2.8]); fill += 1; dr.polygon(px([c+u*i*w0*.5+v*j*dp*.5 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]), fill=255); occ[int((EXT-c[1])/EXT/2*S)-2:int((EXT-c[1])/EXT/2*S)+3, int((c[0]+EXT)/EXT/2*S)-2:int((c[0]+EXT)/EXT/2*S)+3] = True
            s += w0+1.4
box = [v for k, x, y, a, b, an, h in far for v in (k, round(x), round(y), round(a), round(b), round(math.degrees(an)) % 180, round(h))]
out = {'water': W, 'peaks': [[round(v) for v in p] for p in P2], 'roads': LINES, 'main': MAIN, 'parks': parks, 'isleb': isleb, 'near': near, 'box': box}
f = HERE+'/web/src/city.json'; json.dump(out, open(f, 'w'), separators=(',', ':')); print('near', len(near), 'box', len(far), '(채운 집', fill, ') roads', len(LINES), 'main', [(m['n'], m['k'], m['l']) for m in MAIN], 'parks', len(parks), 'peaks', len(P2), os.path.getsize(f))
