"""OpenStreetMap에서 DDP 둘레의 건물, 도로, 성벽, 녹지를 받아 data.json으로 줄인다. 자료 © OpenStreetMap 기여자(ODbL 1.0).
    python make_data.py            Overpass에서 받는다
    python make_data.py osm.json   받아 둔 파일을 쓴다
좌표는 미터: x 동쪽, y 북쪽, 원점은 북위 37.5667도, 동경 127.0095도(건물 한가운데쯤)."""
import json, math, os, sys, urllib.parse, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); LAT, LON = 37.5667, 127.0095; BOX = '37.5595,126.9995,37.5745,127.0195'
Q = f'[out:json][timeout:120];(' + ''.join(f'{t}({BOX}){k};' for k in ('[building]', '[highway]', '[waterway]', '[natural=water]', '[leisure]', '[historic]', '[landuse=grass]', '[barrier]') for t in ('way', 'relation')) + ');out body geom;'
def load():
    if len(sys.argv) > 1: return json.load(open(sys.argv[1]))
    r = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': Q}).encode(), {'User-Agent': 'osm-extract-script/1.0'}); return json.load(urllib.request.urlopen(r, timeout=200))
xy = lambda p: ((p['lon'] - LON) * 111320 * math.cos(math.radians(LAT)), (p['lat'] - LAT) * 110990)
def simplify(P, tol):
    if len(P) < 3: return P
    (ax, ay), (bx, by) = P[0], P[-1]; L = math.hypot(bx - ax, by - ay); best = (0, 0)
    for i in range(1, len(P) - 1):
        x, y = P[i]; d = abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / L if L > 1e-6 else math.hypot(x - ax, y - ay); best = max(best, (d, i))
    return [P[0], P[-1]] if best[0] < tol else simplify(P[:best[1] + 1], tol)[:-1] + simplify(P[best[1]:], tol)
def ring(P, tol): # 닫힌 선: 가장 먼 점에서 둘로 나눠 줄인다
    P = P[:-1] if P[0] == P[-1] else P; k = max(range(len(P)), key=lambda i: math.dist(P[0], P[i])); return simplify(P[:k + 1], tol)[:-1] + simplify(P[k:] + P[:1], tol)[:-1]
area = lambda P: sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in range(len(P))) / 2
r1 = lambda P: [[round(x, 1), round(y, 1)] for x, y in P]
NAMED = {10647068: 'roof', 759409649: 'gallery', 759409648: 'stadium', 759409650: 'history', 759409652: 'relicN', 759409651: 'relicS', 754311137: 'wall', 759409657: 'grassE', 759409656: 'grassW', 759409658: 'grassS', 1279010559: 'wallLine', 607996000: 'traceLine'}
W = {'primary': 0, 'primary_link': 1, 'secondary': 2, 'tertiary': 3, 'unclassified': 4, 'residential': 4, 'service': 5, 'living_street': 5}
out = {'buildings': [], 'roads': [], 'stream': [], 'garden': [], 'cross': []}
for e in load()['elements']:
    if e['type'] == 'node': continue
    t = e.get('tags', {}); i = e['id']; G = [e['geometry']] if 'geometry' in e else [m['geometry'] for m in e.get('members', []) if m.get('role') != 'inner' and 'geometry' in m]
    for g in G:
        P = [xy(p) for p in g]
        if i in NAMED: out[NAMED[i]] = r1(P if 'Line' in NAMED[i] else ring(P, .02 if i == 10647068 else .15)); continue
        if i == 10647083: out['garden'].append(r1(ring(P, .2))); continue
        cx, cy = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)
        if 'building' in t and len(P) > 3 and P[0] == P[-1]:
            if i in (754311138, 910463555, 607077066) or t['building'] == 'roof': continue
            R = ring(P, .5); A = abs(area(R))
            if A < 12 or len(R) < 3: continue
            if area(R) < 0: R = R[::-1]
            try: h = float(str(t.get('height', '')).split()[0])
            except (ValueError, IndexError):
                try: h = float(t['building:levels']) * 3.5 + 1
                except (KeyError, ValueError): h = 0          # 0: 높이 자료가 없다. 쓰는 쪽에서 넓이를 보고 정한다
            out['buildings'].append([round(h, 1), [v for p in R for v in (round(p[0], 1), round(p[1], 1))]])
        elif t.get('highway') in W and t.get('area') != 'yes' and t.get('layer', '0') >= '0' and t.get('tunnel') != 'yes':
            k = W[t['highway']]; n = int(t.get('lanes', '0')) or [4, 1, 2, 2, 1, 1][k]
            out['roads'].append([k, n, 1 if t.get('oneway') == 'yes' else 0, {'장충단로': 1, '을지로': 2}.get(t.get('name'), 0), [v for p in simplify(P, .15) for v in (round(p[0], 1), round(p[1], 1))]])
        elif t.get('footway') == 'crossing' and math.hypot(cx, cy) < 420: out['cross'].append(r1(simplify(P, .5)))
        elif t.get('waterway') == 'river' and t.get('name') == '청계천' and P[0][0] < 1200 and P[-1][0] > -1400: out['stream'].append(r1(simplify(P, .5)))
# 두산타워 옆 밀리오레 호텔동은 상가 건물 위에 겹쳐 있어 따로 적는다
out['buildings'].append([91, [-112, 122, -86, 116, -64, 150, -62, 166, -104, 172]])
json.dump(out, open(os.path.join(HERE, 'data.json'), 'w'), separators=(',', ':'), ensure_ascii=False); print({k: len(v) for k, v in out.items()}, os.path.getsize(os.path.join(HERE, 'data.json')))
