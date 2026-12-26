"""OpenStreetMap 원자료를 여의도와 한강의 자료(web/src/city.json) 하나로 줄인다. 자료를 새로 받을 때만 쓴다.
  python prepare_data.py <원자료 폴더>
원자료: Overpass 결과(out geom), 북위 37.505~37.555, 동경 126.885~126.950 - r1.json(건물), r2.json(도로, 물, 공원, 숲, 산책로), r3.json(섬).
좌표: 본관 가운데가 원점, x 정면에서 볼 때 오른쪽, y 한강 쪽(모델과 같다), 0.1m 단위 정수.
자료: © OpenStreetMap 기여자 (ODbL 1.0). 건물이 등록되지 않은 주택가는 골목을 따라 집을 채웠다(추정)."""
import json, sys, os, math, numpy as np
from PIL import Image, ImageDraw
RAW, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__)); rg = np.random.default_rng(7)
LA, LO, AX = 37.5318, 126.9142, math.radians(37.96); C, S_ = math.cos(AX), math.sin(AX)
def xy(g):
    r = []
    for p in g or []:
        if p: e, n = (p['lon']-LO)*88270, (p['lat']-LA)*111000; r.append((e*C+n*S_-3.7, n*C-e*S_-10.8))
    return r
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
area = lambda P: .5*float(np.sum(P[:, 0]*np.roll(P[:, 1], -1)-np.roll(P[:, 0], -1)*P[:, 1]))
dm = lambda P: [int(round(v*10)) for p in P for v in p]; ccw = lambda P: P if area(P) > 0 else P[::-1]
def inside(P, c): Q = np.roll(P, 1, 0); return bool(sum(((a[1] > c[1]) != (b[1] > c[1])) and c[0] < (b[0]-a[0])*(c[1]-a[1])/(b[1]-a[1])+a[0] for a, b in zip(P, Q)) % 2)
def rings(ways):
    """관계의 선 조각을 이어 고리로 만든다"""
    W = [list(w) for w in ways if len(w) > 1]; out = []; same = lambda a, b: math.hypot(a[0]-b[0], a[1]-b[1]) < .3
    while W:
        L = W.pop(0); go = True
        while go and not same(L[0], L[-1]):
            go = False
            for i, w in enumerate(W):
                if same(L[-1], w[0]) or same(L[-1], w[-1]): W.pop(i); L += (w if same(L[-1], w[0]) else w[::-1])[1:]; go = True; break
        if len(L) > 3: out.append(L if same(L[0], L[-1]) else L+[L[0]])
    return out
def rect(P):
    best = None
    for i in range(len(P)):
        d = P[(i+1) % len(P)]-P[i]
        if np.hypot(*d) < .5: continue
        a = math.atan2(d[1], d[0]); u, v = np.array((math.cos(a), math.sin(a))), np.array((-math.sin(a), math.cos(a))); s, t = P@u, P@v; A = np.ptp(s)*np.ptp(t)
        if best is None or A < best[0]: c = u*(s.max()+s.min())/2+v*(t.max()+t.min())/2; best = (A, c[0], c[1], np.ptp(s), np.ptp(t), a)
    return best
R2 = load('r2'); BOX = 5200
# ── 물: 화면 끝에서 자른 바깥 선과 섬
def clip(P, B):
    """네모 B 안만 남긴다(서덜랜드-호지먼)"""
    for ax, lim, sg in ((0, B, 1), (0, -B, -1), (1, B, 1), (1, -B, -1)):
        out = []; n = len(P)
        for i in range(n):
            a, b = P[i-1], P[i]; ia, ib = a[ax]*sg <= lim*sg, b[ax]*sg <= lim*sg
            if ia != ib: t = (lim-a[ax])/(b[ax]-a[ax]); out.append((a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t))
            if ib: out.append(tuple(b))
        P = out
        if not P: return []
    return P
water, isles = [], []
for e in R2:
    t = e.get('tags', {})
    if t.get('natural') != 'water': continue
    for ring in ([xy(e['geometry'])] if e['type'] == 'way' else rings([xy(m.get('geometry')) for m in e['members'] if m['role'] == 'outer'])):
        P = clip(ring, 9000)
        if len(P) < 3 or abs(area(np.array(P))) < 250: continue
        near = min(math.hypot(*p) for p in P) < 2600; P = simp(P+[P[0]], 1. if near else 8)
        if len(P) > 2: water.append(dm(ccw(P)))
    if e['type'] == 'relation':
        for ring in rings([xy(m.get('geometry')) for m in e['members'] if m['role'] == 'inner']):
            P = simp(ring, 1.)
            if len(P) > 2 and abs(area(P)) > 150: isles.append(dm(ccw(P)))
for e in load('r3'):
    for ring in ([xy(e['geometry'])] if e['type'] == 'way' else rings([xy(m.get('geometry')) for m in e['members'] if m['role'] == 'outer'])):
        P = simp(ring, 1.)
        if 1500 < abs(area(P)) < 400000 and e['tags'].get('name') != '여의도': isles.append(dm(ccw(P)))
# ── 도로
WID = {'motorway': 13, 'trunk': 14, 'primary': 14, 'secondary': 10, 'tertiary': 9, 'residential': 5.5, 'unclassified': 6, 'service': 5, 'pedestrian': 5, 'footway': 2.6, 'cycleway': 3}; LINES, MAIN = [], []; ways = [e for e in R2 if 'highway' in e.get('tags', {})]
NAMES = ('의사당대로', '국회대로', '여의대로', '여의서로', '여의동로', '여의대방로', '강변북로', '올림픽대로', '노들로', '서강로', '은행로', '당산로', '양화로', '마포대로')
# 큰길의 차로 수는 이름과 일방통행 여부마다 하나로 맞춘다: 지도에 적힌 차로 수의 가운데 값. 적힌 것이 없으면 아래의 어림값. 국회대로는 서울시 자료의 8~10차로에서 8
GUESS = {'motorway': (4, 8), 'trunk': (4, 8), 'primary': (4, 6), 'secondary': (3, 4), 'tertiary': (2, 2), 'residential': (1, 2)}; FIX = {('국회대로', False): 8, ('여의서로', False): 4, ('의사당대로', True): 4}; seen = {}
one_ = lambda t: t.get('oneway') == 'yes'
for e in ways:
    t = e['tags']
    if t.get('name') in NAMES and '_link' not in t['highway'] and t.get('lanes', '').isdigit(): seen.setdefault((t['name'], one_(t)), []).append(int(t['lanes']))
def lanes(t):
    """큰길의 차로 수. 양방통행이면 양쪽을 더한 짝수"""
    k = (t['name'], one_(t)); n = FIX.get(k) or (int(np.median(seen[k])) if k in seen else GUESS.get(t['highway'], (2, 2))[0 if one_(t) else 1]); return max(1, n) if one_(t) else max(2, n+n % 2)
def width(t):
    if t.get('name') in NAMES and '_link' not in t['highway']: return 3.2*lanes(t)+1
    k = t['highway'].replace('_link', ''); n = t.get('lanes', ''); n = int(n) if n.isdigit() else None
    if '_link' in t['highway']: return 5.5
    if k in ('residential', 'service', 'footway', 'pedestrian', 'cycleway', 'unclassified'): return WID[k] if n is None else 3.*n
    return min(19., 3.25*n+.8) if n else WID[k]*(1 if t.get('oneway') == 'yes' else 1.35)
for e in ways:
    t = e['tags']; k = t['highway'].replace('_link', ''); P = np.array(xy(e['geometry']))
    if t.get('tunnel') == 'yes' or t.get('area') == 'yes' or len(P) < 2: continue
    lv = {'motorway': 0, 'trunk': 0, 'primary': 1, 'secondary': 2, 'tertiary': 2, 'footway': 4, 'cycleway': 4, 'pedestrian': 4}.get(k, 3); LINES.append([lv, int(round(width(t)*10)), (1 if t.get('bridge') else 0)+(0 if one_(t) else 2)]+dm(simp(P, .5)))
for name in NAMES:
    S = []
    for e in ways:
        t = e['tags']
        if t.get('name') != name or '_link' in t['highway'] or t.get('tunnel') == 'yes': continue
        P = np.array(xy(e['geometry'])); one = t.get('oneway') == 'yes'; k = lambda p: (round(p[0], 1), round(p[1], 1))
        for rv in ((0,) if one else (0, 1)):
            Q = P[::-1] if rv else P; T = np.gradient(Q, axis=0); T /= np.hypot(*T.T)[:, None]+1e-9; m = lanes(t) if one else lanes(t)//2; S.append(dict(a=k(Q[0]), b=k(Q[-1]), d0=Q[1]-Q[0], d1=Q[-1]-Q[-2], n=m, P=Q if one else Q+np.stack([T[:, 1], -T[:, 0]], 1)*m*1.6))
    cosang = lambda p, q: float(np.dot(p, q)/(np.hypot(*p)*np.hypot(*q)+1e-9)); used = set(); ends = {s['b'] for s in S}
    for s0 in sorted(S, key=lambda s: s['a'] in ends):
        if id(s0) in used: continue
        L, s, ns = [], s0, []
        while s: used.add(id(s)); L += list(s['P'] if not L else s['P'][1:]); ns += [s['n']]*len(s['P']); c = [q for q in S if q['a'] == s['b'] and id(q) not in used and cosang(s['d1'], q['d0']) > .3]; s = max(c, key=lambda q: cosang(s['d1'], q['d0'])) if c else None
        L = np.array(L); ln = np.hypot(*np.diff(L, axis=0).T).sum()
        if ln > 250: MAIN.append({'n': name, 'k': int(np.median(ns)), 'p': dm(simp(L, .4))})
# ── 건물. 경내의 건물(OWN)은 이름과 함께 따로 넣고 web/src/campus.js에서 모양을 만든다
OWN = {'국회의원회관': 'office', '국회도서관': 'library', '국회소통관': 'press', '국회의정관': 'annex', '국회박물관': 'museum', '국회한옥(사랑재)': 'hanok', '강변서재': 'small', '국회제1어린이집': 'small', '국회제2어린이집': 'small', '국회제3어린이집': 'small', '경찰청 국회경비대': 'small', '국회의사당': None}
S = 6144; EXT = 3600.; grid = Image.new('L', (S, S)); dr = ImageDraw.Draw(grid); px = lambda P: [((x+EXT)/EXT/2*S, (EXT-y)/EXT/2*S) for x, y in P]; near, far, own, tall = [], [], [], []
isle_y = lambda c: -1500 < c[1] < 300 and c[1] > -2600
for e in load('r1'):
    t = e['tags']; holes = []
    if e['type'] == 'way': g = xy(e['geometry'])
    else:
        o = rings([xy(m.get('geometry')) for m in e['members'] if m['role'] == 'outer']); holes = rings([xy(m.get('geometry')) for m in e['members'] if m['role'] == 'inner'])
        if not o: continue
        g = max(o, key=len)
    if len(g) < 4: continue
    P = simp(g, .4); A = abs(area(P)) if len(P) > 2 else 0
    if A < 14: continue
    dr.polygon(px(g), fill=255); c = P.mean(0); r = float(np.hypot(*c)); nm = t.get('name')
    try: h = float(t['height'].split()[0].replace('m', ''))
    except (KeyError, ValueError):
        n = t.get('building:levels', ''); n = float(n) if n.replace('.', '').isdigit() else None; h = n*(2.95 if n > 5 and t['building'] in ('apartments', 'residential') else 3.7)+2 if n else None
    if nm in OWN:
        if OWN[nm]: own.append({'k': OWN[nm], 'n': nm, 'h': h or 6, 'p': dm(ccw(P)), 'o': [dm(simp(q, .4)) for q in holes]})
        continue
    kind = t['building']; yeouido = -1750 < c[1] < -330 and -400 < c[0] < 2300
    if h is None:
        q = rg.random()
        if yeouido: h = 5+q*3 if A < 160 else 36+rg.integers(0, 5)*3 if kind == 'apartments' else 14+q*20 if A < 500 else 34+q*24 if A < 1800 else 42+q*q*60
        else: h = 40+rg.integers(-3, 7)*2.9 if kind == 'apartments' and A > 350 else 8+q*7 if A < 260 else 11+q*q*24 if A < 900 else 14+q*18
        if kind in ('roof', 'garage', 'service', 'shed'): h = 4
    k = 1 if kind in ('apartments', 'residential') and h > 24 else 2 if h > 44 or A > 1800 and h > 20 else 0
    if k == 1 and h > 30: tall.append(c)
    if r < 1500 or h > 90 or A > 3000: near.append([k, int(round(h*10))]+dm(ccw(P)))
    else: _, x, y, a, b, an = rect(P); f = math.sqrt(A/max(a*b, 1)); far.append([k, x, y, a*f, b*f, an, h])
for L in LINES: dr.line(px(np.array(L[3:], float).reshape(-1, 2)/10), fill=128, width=max(1, int(L[1]/10*S/EXT/2)))
for w in water: dr.polygon(px(np.array(w, float).reshape(-1, 2)/10), fill=200)
parks = []
for e in R2:
    t = e.get('tags', {})
    if e['type'] != 'way' or len(e.get('geometry', [])) < 4 or 'highway' in t or t.get('natural') == 'water' or 'railway' in t: continue
    if not (t.get('leisure') in ('park', 'pitch', 'garden') or t.get('natural') in ('wood', 'scrub') or t.get('landuse') in ('grass', 'forest')): continue
    P = simp(xy(e['geometry']), 1.); A = abs(area(P)) if len(P) > 2 else 0
    if A < 250: continue
    k = 1 if t.get('leisure') == 'pitch' else 2 if t.get('natural') in ('wood', 'scrub') or t.get('landuse') == 'forest' else 3 if t.get('landuse') == 'grass' else 0; dr.polygon(px(P), fill=90); parks.append([k]+dm(P))
parks.sort(key=lambda p: (p[0] == 1, -abs(area(np.array(p[1:], float).reshape(-1, 2)))))
# 등록된 건물이 없는 주택가: 골목 양쪽에 다세대 주택을 세운다
occ = np.array(grid) > 0; free = lambda x, y: 0 <= int((EXT-y)/EXT/2*S) < S and 0 <= int((x+EXT)/EXT/2*S) < S and not occ[int((EXT-y)/EXT/2*S), int((x+EXT)/EXT/2*S)]; fill = 0; tall = np.array(tall)
for L in LINES:
    if L[0] != 3 or L[2]: continue
    q = np.array(L[3:], float).reshape(-1, 2)/10
    for a, b in zip(q[:-1], q[1:]):
        d = b-a; n = np.hypot(*d)
        if n < 14: continue
        u = d/n; v = np.array((-u[1], u[0])); s = 8.
        while s < n-6:
            w0 = 9.5+rg.random()*4
            for side, row in ((-1, 0), (1, 0), (-1, 13), (1, 13)):
                dp = 9+rg.random()*2.5; c = a+u*s+v*side*(L[1]/20+2.+dp/2+row)
                if np.hypot(*c) > 700 and np.hypot(*(tall-c).T).min() > 70 and all(free(*(c+u*i*w0*.5+v*j*dp*.5)) for i in (-1, 0, 1) for j in (-1, 0, 1)):
                    far.append([0, c[0], c[1], w0, dp, math.atan2(u[1], u[0]), 7+rg.random()*8]); fill += 1
                    X, Y = int((c[0]+EXT)/EXT/2*S), int((EXT-c[1])/EXT/2*S); occ[Y-4:Y+5, X-4:X+5] = True
            s += w0+1.6+rg.random()*2
box = [v for k, x, y, a, b, an, h in far for v in (k, round(x), round(y), round(a, 1), round(b, 1), round(math.degrees(an) % 180), round(h, 1))]
out = dict(near=near, own=own, box=box, roads=LINES, main=MAIN, parks=parks, water=water, isles=isles); f = HERE+'/web/src/city.json'; json.dump(out, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
print('가까운 건물', len(near), '상자', len(far), '채운 집', fill, '도로', len(LINES), '큰길', [(m['n'], m['k']) for m in MAIN], '공원', len(parks), '물', len(water), '섬', len(isles), '경내', [(o['n'], o['h'], len(o['o'])) for o in own], os.path.getsize(f))
