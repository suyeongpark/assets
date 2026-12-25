"""숭례문 둘레의 건물, 도로, 녹지, 나무(OpenStreetMap)와 먼 산의 높낮이(Copernicus GLO-30)를 web/src/data.json 하나로 줄인다.
    python prepare_data.py <N37_E126 타일.tif>,<N37_E127 타일.tif> [받아 둔 osm.json ...]
지도 자료 © OpenStreetMap 기여자(ODbL 1.0). 표고의 고지는 README에 있다.
좌표는 미터이고 문에 맞춰 돌려 놓았다: 원점은 석축 한가운데, x는 앞에서 보아 오른쪽(남동), y는 성 안쪽(북동)."""
import json, math, os, sys, urllib.parse, urllib.request, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); LAT, LON = 37.55997, 126.97528; KX, KY = 111320*math.cos(math.radians(LAT)), 110990
CE, CN, UX, UY = 3.9, -1.2, .7438, -.6684      # 석축 중심(동, 북)과 문의 오른쪽 방향. 지도의 성벽 선에서 구했다
BOX, NEAR = '37.5475,126.9590,37.5725,126.9930', '37.5575,126.9715,37.5625,126.9790'
def fetch():
    q = f'[out:json][timeout:200];(way["building"]({BOX});relation["building"]({BOX});way["highway"]({BOX});way["leisure"~"park|garden"]({BOX});way["landuse"~"grass|forest"]({BOX});way["natural"~"wood|water"]({BOX});node["natural"="tree"]({NEAR}););out tags geom;'
    r = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q}).encode(), {'User-Agent': 'osm-extract-script/1.0'}); return json.load(urllib.request.urlopen(r, timeout=300))['elements']
def loc(lon, lat): e, n = (lon-LON)*KX-CE, (lat-LAT)*KY-CN; return (e*UX+n*UY, -e*UY+n*UX)
E = {}
for f in sys.argv[2:]:
    for e in json.load(open(f))['elements']: E[(e['type'], e['id'])] = e
E = list(E.values()) if E else fetch()
def simplify(P, tol):
    if len(P) < 3: return P
    (ax, ay), (bx, by) = P[0], P[-1]; L = math.hypot(bx-ax, by-ay); best = (0, 0)
    for i in range(1, len(P)-1): x, y = P[i]; d = abs((bx-ax)*(y-ay)-(by-ay)*(x-ax))/L if L > 1e-6 else math.hypot(x-ax, y-ay); best = max(best, (d, i))
    return [P[0], P[-1]] if best[0] < tol else simplify(P[:best[1]+1], tol)[:-1]+simplify(P[best[1]:], tol)
def ring(P, tol): P = P[:-1] if P[0] == P[-1] else P; k = max(range(len(P)), key=lambda i: math.dist(P[0], P[i])); return simplify(P[:k+1], tol)[:-1]+simplify(P[k:]+P[:1], tol)[:-1]
area = lambda P: sum(P[i-1][0]*P[i][1]-P[i][0]*P[i-1][1] for i in range(len(P)))/2
flat = lambda P, n=1: [round(v, n) if n else round(v) for p in P for v in p]
CLS = {'trunk': 0, 'primary': 0, 'primary_link': 1, 'secondary': 1, 'secondary_link': 1, 'busway': 1, 'tertiary': 2, 'tertiary_link': 2, 'residential': 3, 'unclassified': 3, 'living_street': 3, 'service': 4, 'footway': 5, 'pedestrian': 5}
SKIP = {767663127, 767663128, 767856632}      # 문과 성벽, 광장 관리동은 gate.py가 따로 만든다
out = dict(build=[], road=[], green=[], cross=[], tree=[], plaza=[])
for e in E:
    t = e.get('tags', {}); i = e['id']
    if e['type'] == 'node':
        if t.get('natural') == 'tree' and math.hypot(*loc(e['lon'], e['lat'])) < 260: out['tree'].append(flat([loc(e['lon'], e['lat'])]))
        continue
    for g in [e['geometry']] if 'geometry' in e else [m['geometry'] for m in e.get('members', []) if m.get('role') != 'inner' and 'geometry' in m]:
        P = [loc(p['lon'], p['lat']) for p in g]
        if len(P) < 2: continue
        d = min(math.hypot(*p) for p in P)
        if 'building' in t:
            if P[0] != P[-1] or i in SKIP or t['building'] == 'roof' or t.get('location') == 'underground': continue
            R = ring(P, .4 if d < 400 else 1.); A = area(R)
            if abs(A) < (12 if d < 400 else 60) or len(R) < 3: continue
            if A < 0: R = R[::-1]
            try: h = float(str(t.get('height', '')).split()[0])
            except (ValueError, IndexError):
                try: h = float(t['building:levels'])*3.6+2
                except (KeyError, ValueError): h = 0      # 0: 높이 자료가 없다. 화면에서 넓이를 보고 정한다
            out['build'].append([i, round(h, 1)]+flat(R, 1 if d < 400 else 0))
        elif t.get('highway') in CLS:
            if t.get('tunnel') == 'yes' or t.get('layer', '0') < '0': continue
            if t.get('area') == 'yes':
                if d < 300: out['plaza'].append(flat(P))
            elif t.get('footway') == 'crossing':
                if d < 260: out['cross'].append(flat(P))
            elif CLS[t['highway']] < 4 or CLS[t['highway']] == 4 and d < 400 or '시장' in t.get('name', ''): out['road'].append([i, CLS[t['highway']], int(t.get('lanes', 0)), int(t.get('oneway') == 'yes')]+flat(simplify(P, .15 if d < 400 else 1.)))
        elif t.get('natural') == 'water' or t.get('leisure') or t.get('landuse') or t.get('natural') == 'wood':
            if P[0] == P[-1] and len(P) > 3 and i not in (223298140,): out['green'].append([i, 1 if t.get('natural') == 'water' else 0]+flat(ring(P, .2 if d < 400 else 1.5)))
# 표고: 건물이 섞인 자료라 작은 값 거르기와 흐리기로 땅에 가깝게 만든다. 문 앞(약 34m)을 0으로 둔다
Image.MAX_IMAGE_PIXELS = None; D = np.concatenate([np.array(Image.open(p)) for p in sys.argv[1].split(',')], 1); N, ST, HALF = 129, 100., 6400.; a = np.zeros((N, N))
low = lambda la, lo: float(np.percentile(D[int((38-la)*3600)-2:int((38-la)*3600)+3, int((lo-126)*3600)-2:int((lo-126)*3600)+3], 30))
for j in range(N):
    for k in range(N): x, y = -HALF+k*ST, -HALF+j*ST; ea, no = x*UX-y*UY+CE, x*UY+y*UX+CN; a[j, k] = low(LAT+no/KY, LON+ea/KX)-34
out['dem'] = dict(n=N, step=ST, half=HALF, h=[int(round(v)) for v in a.ravel()]); json.dump(out, open(HERE+'/web/src/data.json', 'w'), separators=(',', ':'))
print({k: len(v) for k, v in out.items()}, os.path.getsize(HERE+'/web/src/data.json'), 'dem', a.min(), a.max())
